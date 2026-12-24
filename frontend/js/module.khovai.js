// Phan he QUAN LY KHO VAI (theo cay vai)
window.ModuleKhoVai = (function () {
  let activeTab = 'dashboard';
  let container, currentUser, dm = null;
  // Cay vai duoc chon tu tab "Ton theo cay" (nut "Xuat kho") de tu dong dien san dong dau tien
  // khi renderXuat() chay - doc xong thi xoa ngay, chi ap dung 1 lan.
  let pendingXuatCayId = null;
  // Cache danh sach tat ca cay vai (available=false) da tai o tab "Ton theo cay", dung lai cho
  // chuc nang tim + in lai tem theo ma cay o tab "In tem" de khong phai goi lai API nhieu lan.
  let rollsAllCache = null;

  /* v7.36 — "CÒN HÀNG" của một cây vải: CÒN KG **HOẶC** CÒN MÉT.
     Trước đây 3 chỗ ở file này (và 5 chỗ ở backend) tự viết `Number(r.KGCon) > 0`. Nhưng
     `KGCon = KGNhap − KG đã xuất`, và form nhập kho CHO PHÉP KG = 0 khi vải quản theo MÉT/CÂY
     (khovai.js: `const kg = Number(roll.kgNhap) || 0`). Cây như vậy có KGCon = 0 ngay từ lúc nhập,
     nên bị coi là "hết" ở mọi màn xuất kho ⇒ vải có thật trong kho mà không ai xuất được.
     Bản backend dùng chung là `backend/utils/tonVai.js` — sửa quy tắc thì phải sửa CẢ HAI nơi. */
  function conHangVai(r) {
    if (!r) return false;
    return (Number(r.KGCon) || 0) > 0 || (Number(r.MetCon) || 0) > 0;
  }

  function getTabs(user) {
    const perm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.KHOVAI || {});
    const tabs = [
      { key: 'dashboard', label: 'Tồn kho' },
      { key: 'rolls', label: 'Tồn theo cây' }
    ];
    if (perm.canCreate) tabs.push({ key: 'nhap', label: 'Nhập kho' });
    if (perm.canEdit) tabs.push({ key: 'xuat', label: 'Xuất kho' });
    /* v6.04: tab "Định mức & Hao hụt" ĐÃ CHUYỂN sang phân hệ Quản lý sản xuất (khai theo LỆNH SX + theo
       LOẠI VẢI, SL hoàn thành lấy từ SL nhập kho). Bỏ hẳn ở đây để không có 2 nơi cho ra 2 con số khác
       nhau. renderDinhMuc/openDinhMucForm bên dưới + các route /api/khovai/dinhmuc|haohut giữ lại (mồ
       côi) cho dữ liệu cũ, KHÔNG còn lối vào từ menu. */
    if (perm.canCreate) tabs.push({ key: 'kiemke', label: 'Kiểm kê' });
    tabs.push({ key: 'tem', label: 'In tem theo ngày nhập' });
    tabs.push({ key: 'kiemvai', label: '🔍 Kiểm vải' });   // v11.48: kiểm vải bằng camera (module.kiemvai.js)
    return tabs;
  }

  async function render(el, user, tabKey) {
    container = el; currentUser = user;
    if (tabKey) activeTab = tabKey;
    // v5.3: giao voi quyen rieng theo chuc nang (tab dang mo) - xem effectivePerm() trong common.js.
    const rawPerm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.KHOVAI || {});
    const perm = effectivePerm(user, 'KHOVAI', activeTab, rawPerm);
    /* v8.13: TỪNG chỉ nạp `dm` (Loại vải/Màu/NCC cho các <select>) MỘT LẦN mỗi lần tải trang
       (`if (!dm)`) — nhưng `render()` này chạy lại MỖI LẦN chuyển vào tab "Kho vải" (xem
       switchModule() trong app.js), không chỉ lúc tải trang. Thêm Màu/Loại vải mới ở phân hệ
       Danh mục rồi quay lại Kho vải (không F5) vẫn dùng bản `dm` CŨ — mã màu mới KHÔNG hiện trong
       list "Tạo phiếu nhập kho vải". Nguyen báo: "danh mục màu sắc có màu Trắng nhưng nhập kho
       không có Trắng để chọn". Nạp lại MỖI LẦN vào tab, bỏ cờ `if (!dm)`. */
    dm = (await apiGet('/api/khovai/danhmuc')).data;

    container.innerHTML = `<div id="kvBody"></div>`;

    /* v11.48: Kiểm vải bằng camera — uỷ quyền sang module.kiemvai.js (khuôn ModulePhanBoVip ở Kho hàng). */
    if (activeTab === 'kiemvai') {
      if (!window.ModuleKiemVai) { container.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Chưa copy frontend\\js\\module.kiemvai.js lên máy chủ (hoặc chưa thêm thẻ script vào index.html / m.html).</div>'; return; }
      return window.ModuleKiemVai.render(container, user, activeTab);
    }
    if (activeTab === 'dashboard') return renderDashboard();
    if (activeTab === 'rolls') return renderRolls(perm);
    if (activeTab === 'nhap') return renderNhap(perm);
    if (activeTab === 'xuat') return renderXuat(perm);
    if (activeTab === 'dinhmuc') return renderDinhMuc(perm);
    if (activeTab === 'kiemke') return renderKiemKe(perm);
    if (activeTab === 'tem') return renderTem(perm);
  }

  // v5.4 (muc 2): popup dung chung hien danh sach cay vai (STT + day du cot) cho ca 2 kieu drilldown -
  // bam Ma vai/Loai vai/Mau (renderDashboard + renderRolls) hoac bam Trang thai (renderRolls).
  function showCayListPopup(filteredRows, label) {
    const modal = openModal(`
      <h3>Danh sách cây vải — ${escapeHtml(label || '')}</h3>
      <table><thead><tr><th>STT</th><th>Mã cây</th><th>Mã vải</th><th>Loại vải</th><th>Màu</th><th>KG nhập</th><th>KG còn</th><th>Trạng thái</th><th>Ngày nhập</th></tr></thead>
      <tbody>${filteredRows.map((r, i) => `<tr><td>${i + 1}</td><td>${maCayLinkHtml(r)}</td><td>${escapeHtml(r.MaVai)}</td>
        <td>${escapeHtml(r.TenLoaiVai)}</td><td>${escapeHtml(r.TenMau)}</td><td>${fmtNumber(r.KGNhap)}</td><td>${fmtNumber(r.KGCon)}</td>
        <td>${statusBadge(r.TrangThai)}</td><td>${fmtDate(r.NgayNhap)}</td></tr>`).join('') || '<tr><td colspan="9" class="empty-hint">Không có cây vải nào</td></tr>'}</tbody></table>
      <div class="modal-actions"><button class="btn secondary" id="btnCloseCayPopup">Đóng</button></div>`);
    modal.querySelector('.modal').style.maxWidth = 'min(900px, 96vw)';
    wireMaCayLink(modal);   // v6.13
    modal.querySelector('#btnCloseCayPopup').addEventListener('click', closeModal);
  }

  /* ================================================================================================
     v6.13 — LỊCH SỬ NHẬP / XUẤT CỦA TỪNG CÂY VẢI
     Mọi chỗ hiện MÃ CÂY đều bấm được: mở popup lịch sử của cây đó (phiếu nhập + các phiếu xuất + xuất
     vật tư + kiểm kê + sổ cắt). Trong popup bấm tiếp SỐ PHIẾU là mở đúng phiếu ra xem/in/sửa — nhờ ngăn
     xếp modal (v5.97), đóng phiếu sẽ quay lại đúng popup lịch sử chứ không thoát hẳn.
     maCayLinkHtml(r) cần r.CayID; hàng nào không có CayID thì in chữ thường, không bấm được.
     ================================================================================================ */
  // Quyền sửa phiếu (chỉ để ẩn/hiện nút — máy chủ vẫn kiểm tra lại khi lưu).
  function coQuyenSuaKhoVai() {
    if (!currentUser) return false;
    return !!currentUser.isAdmin || !!((currentUser.permissions || {}).KHOVAI || {}).canEdit;
  }
  function maCayLinkHtml(r) {
    const ma = escapeHtml(r.MaCay || '');
    if (!r || r.CayID == null) return ma;
    return `<a href="javascript:void(0)" class="act-cay-ls" data-cayid="${r.CayID}" title="Xem lịch sử nhập/xuất của cây này">${ma}</a>`;
  }
  function wireMaCayLink(root) {
    (root || document).querySelectorAll('.act-cay-ls').forEach(a =>
      a.addEventListener('click', () => openCayLichSuModal(a.dataset.cayid)));
  }
  async function openCayLichSuModal(cayId) {
    let d;
    try { d = (await apiGet('/api/khovai/cay/' + encodeURIComponent(cayId) + '/lichsu')).data; }
    catch (err) { toast('Không tải được lịch sử cây vải: ' + err.message, 'error'); return; }
    const c = d.cay || {};
    const bang = (tieuDe, cot, dong) => `<h4 style="margin:10px 0 4px;">${tieuDe}</h4>
      <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
        <thead><tr>${cot.map(x => `<th>${x}</th>`).join('')}</tr></thead>
        <tbody>${dong || `<tr><td colspan="${cot.length}" style="text-align:center;color:#5f6368;">(không có)</td></tr>`}</tbody></table>`;

    const dongNhap = d.nhap ? `<tr>
        <td><a href="javascript:void(0)" class="act-mo-pn" data-id="${d.nhap.PhieuNhapID}" title="Mở phiếu nhập">#${d.nhap.PhieuNhapID}</a></td>
        <td>${fmtDate(d.nhap.NgayNhap)}</td><td>${escapeHtml(d.nhap.TenNCC || '')}</td><td>${escapeHtml(d.nhap.SoHoaDon || '')}</td>
        <td style="text-align:right;">${fmtNumber(c.KGNhap)}</td><td style="text-align:right;">${c.SoMet != null ? fmtNumber(c.SoMet) : ''}</td>
        <td>${escapeHtml(d.nhap.NguoiTao || '')}</td></tr>` : '';
    const dongXuat = (d.xuat || []).map(x => `<tr>
        <td><a href="javascript:void(0)" class="act-mo-px" data-id="${x.PhieuXuatID}" title="Mở phiếu xuất">#${x.PhieuXuatID}</a></td>
        <td>${fmtDate(x.NgayXuat)}</td><td>${escapeHtml(x.MaDH || x.MaDon || '')}</td><td>${escapeHtml(x.KieuVai || '')}</td>
        <td style="text-align:right;">${fmtNumber(x.KGXuat)}</td><td style="text-align:right;">${x.SoMet != null ? fmtNumber(x.SoMet) : ''}</td>
        <td>${escapeHtml(x.NguoiNhan || x.NguoiTao || '')}</td></tr>`).join('');
    const dongVatTu = (d.xuatVatTu || []).map(x => `<tr><td>#${x.PhieuVatTuID}</td><td>${fmtDate(x.NgayXuat)}</td>
        <td>${escapeHtml(x.MaDon || '')}</td><td style="text-align:right;">${fmtNumber(x.KGXuat)}</td>
        <td style="text-align:right;">${x.SoMet != null ? fmtNumber(x.SoMet) : ''}</td></tr>`).join('');
    const dongCat = (d.soCat || []).map(x => `<tr><td>${fmtDate(x.NgayGhiNhan)}</td><td>${escapeHtml(x.MaDH || '')}</td>
        <td>${escapeHtml(x.SttCay || '')}</td><td style="text-align:right;">${fmtNumber(x.SoLuongLop)}</td>
        <td style="text-align:right;">${x.SoKgMetSuDung != null ? fmtNumber(x.SoKgMetSuDung) : ''}</td></tr>`).join('');
    const dongKK = (d.kiemKe || []).map(x => `<tr><td>${fmtDate(x.NgayKiem)}</td><td style="text-align:right;">${fmtNumber(x.KGHeThong)}</td>
        <td style="text-align:right;">${fmtNumber(x.KGThucTe)}</td><td>${escapeHtml(x.GhiChu || '')}</td></tr>`).join('');

    const modal = openModal(`
      <h3>Lịch sử cây vải — ${escapeHtml(c.MaCay || '')}</h3>
      <p class="empty-hint">${escapeHtml(c.MaVai || '')} · ${escapeHtml(c.TenLoaiVai || '')} ${escapeHtml(c.TenMau || '')}
        ${c.KhoVaiThucTe != null ? ' · khổ ' + fmtNumber(c.KhoVaiThucTe) : ''}
        — Nhập <b>${fmtNumber(c.KGNhap)}</b> KG${c.SoMet != null ? ' / ' + fmtNumber(c.SoMet) + ' m' : ''}
        · CÒN <b>${fmtNumber(c.KGCon != null ? c.KGCon : 0)}</b> KG · ${statusBadge(c.TrangThai)}
        <br>Bấm vào <b>số phiếu</b> để mở phiếu ra xem / in / sửa.</p>
      <div style="max-height:62vh;overflow:auto;">
        ${bang('Phiếu nhập', ['Số phiếu', 'Ngày nhập', 'Nhà cung cấp', 'Số hóa đơn', 'KG nhập', 'Số mét', 'Người tạo'], dongNhap)}
        ${bang('Phiếu xuất kho vải', ['Số phiếu', 'Ngày xuất', 'Đơn hàng', 'Kiểu vải', 'KG xuất', 'Số mét', 'Người nhận'], dongXuat)}
        ${(d.xuatVatTu || []).length ? bang('Xuất vật tư (phần vải)', ['Số phiếu', 'Ngày xuất', 'Mã đơn', 'KG xuất', 'Số mét'], dongVatTu) : ''}
        ${(d.soCat || []).length ? bang('Đã đưa vào sổ cắt', ['Ngày cắt', 'Lệnh SX', 'STT cây', 'Số lớp', 'KG/mét dùng'], dongCat) : ''}
        ${(d.kiemKe || []).length ? bang('Kiểm kê', ['Ngày kiểm', 'KG hệ thống', 'KG thực tế', 'Ghi chú'], dongKK) : ''}
      </div>
      <div class="modal-actions"><button type="button" class="btn" id="clsDong">Đóng</button></div>`);
    modal.querySelector('.modal').style.maxWidth = 'min(980px, 96vw)';
    modal.querySelectorAll('.act-mo-pn').forEach(a => a.addEventListener('click', () => openNhapDetailModal(a.dataset.id)));
    modal.querySelectorAll('.act-mo-px').forEach(a => a.addEventListener('click', () => openXuatDetailModal(a.dataset.id)));
    modal.querySelector('#clsDong').addEventListener('click', closeModal);
  }

  /* ================================================================================================
     v9.07 — TAI ANH THEO LOC DANG HIEN (tab Ton kho) — Nguyen: "giong nut tai anh mau con ton cua
     the kho hang hoa".

     4 ham duoi la BAN SAO CO CHU DICH tu module.khohang.js (chuoi v8.17→v8.23, da chay on tren iOS
     that): tenFileTaiVe / taiTungAnhVeMay / anhThanhFile / chiaSeAnhVeMay. Hai module la IIFE rieng
     khong goi cheo duoc; KHONG refactor khoi khohang vi luong do DA XAC NHAN chay tot tren may that
     — sua CONG THUC o day thi phai sua doi xung ben khohang.js (cung quy uoc voi banHangCommon).

     Khac biet DUY NHAT so voi nut cua the kho hang hoa: bo loc cua man nay la O TIM chay o trinh
     duyet (an/hien dong) nen danh sach anh lay TU CAC DONG DANG HIEN tren man hinh, va ban .zip
     gui len bang POST (danh sach dai, khong nhet vao query duoc) — xem route
     POST /api/khovai/dashboard/anh-ton.zip. */
  function kvTenFileTaiVe(ten, linkAnh) {
    const m = String(linkAnh || '').match(/\.[a-zA-Z0-9]+($|\?)/);
    return ten + (m ? m[0].replace(/\?$/, '') : '.jpg');
  }
  async function kvTaiTungAnhVeMay(ds) {
    for (const c of ds) {
      const a = document.createElement('a');
      a.href = c.linkAnh;
      a.download = kvTenFileTaiVe(c.ten, c.linkAnh);
      document.body.appendChild(a);
      a.click();
      a.remove();
      await new Promise(res => setTimeout(res, 400));   // giãn cách để trình duyệt không chặn "tải nhiều file"
    }
  }
  async function kvAnhThanhFile(c) {
    const res = await fetch(c.linkAnh);
    if (!res.ok) throw new Error('Không tải được ảnh: ' + c.ten);
    const blob = await res.blob();
    return new File([blob], kvTenFileTaiVe(c.ten, c.linkAnh), { type: blob.type || 'image/jpeg' });
  }
  async function kvChiaSeAnhVeMay(ds) {
    // Dung TAT CA anh roi share DUNG 1 LAN — goi share() lan 2 la mat user-activation (bai hoc v8.23).
    const files = await Promise.all(ds.map(kvAnhThanhFile));
    if (!navigator.canShare({ files })) throw new Error('Trình duyệt không hỗ trợ chia sẻ nhiều ảnh cùng lúc.');
    try {
      await navigator.share({ files, title: 'Ảnh tồn kho vải' });
    } catch (err) {
      if (err && err.name === 'AbortError') return;   // người dùng tự bấm Hủy — dừng hẳn, không phải lỗi
      throw err;
    }
  }
  /* Tai .zip qua POST: khac taiFileVeMay cua khohang (GET + dieu huong) — o day phai POST vi mang
     danh sach dai. fetch -> blob -> the <a download> tren chinh trang (desktop; mobile khong di
     duong nay nen khong dinh han che download cua iOS). Loi tu server (JSON 400/500) duoc doc ra
     va nem len cho handler toast — khong de nut cam (bai hoc v9.06). */
  async function kvTaiZipVeMay(ds) {
    const res = await fetch('/api/khovai/rolls/anh.zip', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ds })
    });
    if (!res.ok) {
      let msg = 'Lỗi ' + res.status;
      try { const j = await res.json(); if (j && j.message) msg = j.message; } catch (e) {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'anh_ton_theo_cay.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* v11.02 — POST danh sách mã cây ĐANG HIỆN, máy chủ trả .xlsx. Cùng khuôn kvTaiZipVeMay() ngay
     trên — một kiểu tải tệp cho cả tab, không đẻ cách thứ hai. */
  async function kvXuatExcelTheoLoc(ds) {
    const res = await fetch('/api/khovai/rolls/export?available=false', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ds })
    });
    if (!res.ok) {
      let msg = 'Lỗi ' + res.status;
      try { const j = await res.json(); if (j && j.message) msg = j.message; } catch (e) {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ton_theo_cay.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* Bản in dựng TỪ CHÍNH `dangHien` — không gọi lại máy chủ, nên giấy in ra đúng bằng cái người
     dùng đang nhìn. Bỏ cột Ảnh / QR / Thao tác: giấy không bấm được, và ảnh làm vỡ bố cục.
     Mặc định GIẤY NGANG vì bảng 14 cột — dọc là chữ chen nhau không đọc nổi. */
  function kvInTonTheoCay(ds, tim) {
    const n = (v) => (v == null || v === '' ? '' : fmtNumber(v));
    const tong = (k) => ds.reduce((t, r) => t + (Number(r[k]) || 0), 0);
    const than = `
      <h2>TỒN KHO VẢI THEO CÂY</h2>
      <div class="p-meta">Ngày in: ${fmtDate(new Date())} · Số cây: <b>${fmtNumber(ds.length)}</b>${
        tim ? ` · Lọc theo: <b>${escapeHtml(tim)}</b>` : ' · Toàn bộ danh sách'}</div>
      <table><thead><tr>
        <th>STT</th><th>Mã cây</th><th>Mã vải</th><th>Mã PM</th><th>Mã loại</th><th>Loại vải</th><th>Màu</th>
        <th>KG nhập</th><th>KG đã xuất</th><th>KG còn</th><th>Khổ vải</th><th>Số mét</th><th>Mét còn</th>
        <th>Trạng thái</th><th>Ngày nhập</th></tr></thead><tbody>
        ${ds.map((r, i) => `<tr>
          <td>${i + 1}</td><td>${escapeHtml(r.MaCay || '')}</td><td>${escapeHtml(r.MaVai || '')}</td>
          <td>${escapeHtml(r.MaPM || '')}</td><td>${escapeHtml(r.MaLoai || '')}</td>
          <td>${escapeHtml(r.TenLoaiVai || '')}</td><td>${escapeHtml(r.TenMau || '')}</td>
          <td style="text-align:right;">${n(r.KGNhap)}</td><td style="text-align:right;">${n(r.KGDaXuat)}</td>
          <td style="text-align:right;"><b>${n(r.KGCon)}</b></td>
          <td style="text-align:right;">${n(r.KhoVai)}</td><td style="text-align:right;">${n(r.SoMet)}</td>
          <td style="text-align:right;">${n(r.MetCon)}</td>
          <td>${escapeHtml(r.TrangThai || '')}</td><td>${fmtDate(r.NgayNhap)}</td></tr>`).join('')}
        <tr style="font-weight:700;background:#f1f3f4;">
          <td colspan="7" style="text-align:right;">TỔNG ${fmtNumber(ds.length)} cây</td>
          <td style="text-align:right;">${fmtNumber(tong('KGNhap'))}</td>
          <td style="text-align:right;">${fmtNumber(tong('KGDaXuat'))}</td>
          <td style="text-align:right;">${fmtNumber(tong('KGCon'))}</td>
          <td></td><td style="text-align:right;">${fmtNumber(tong('SoMet'))}</td>
          <td style="text-align:right;">${fmtNumber(tong('MetCon'))}</td><td></td><td></td></tr>
      </tbody></table>`;
    /* v11.03 — khổ + chiều lấy từ ô chọn cạnh nút In (mặc định A4 NGANG cho bảng 15 cột).
       printHtml nay dùng cùng một kích thước cho @page, bề ngang đo và chiều cao cắt trang, nên
       xoay giấy là số "Trang k / n" vẫn đúng. */
    const kg = docChonKhoGiay('kvTonCay', 'A4', 'ngang');
    printHtml('Ton theo cay', than, { khoGiay: kg.kho, chieuGiay: kg.chieu,
      extraStyle: 'th,td{font-size:10px;padding:2px 4px;}' });
  }

  async function renderDashboard() {
    const body = document.getElementById('kvBody');
    const res = await apiGet('/api/khovai/dashboard');
    const { stats, tonKho } = res.data;
    // v5.4 (muc 2): them cot STT + bam Ma vai/Loai vai/Mau mo popup cac cay thuoc ma vai do. Man hinh
    // nay khong san co danh sach cay (chi co so lieu tong hop) nen phai tu tai/dung lai rollsAllCache.
    body.innerHTML = `
      <div class="stat-row">
        <div class="stat-box"><div class="num">${stats.soMaVai}</div><div class="label">Số mã vải</div></div>
        <div class="stat-box green"><div class="num">${fmtNumber(stats.tongTonKG.toFixed(2))}</div><div class="label">Tổng tồn (KG)</div></div>
        <div class="stat-box red"><div class="num">${stats.soMaCanhBao}</div><div class="label">Mã dưới tồn tối thiểu</div></div>
        <div class="stat-box purple"><div class="num">${stats.tongCayConTon}</div><div class="label">Số cây còn tồn</div></div>
      </div>
      <div class="toolbar"><a class="btn small secondary" href="/api/khovai/dashboard/export">⬇️ Xuất Excel</a></div>
      ${/* v8.94: + cột Ảnh (MauSac.AnhMau, gắn theo VaiID ở backend). Không có ảnh -> ô trống. */''}
      <table><thead><tr><th>STT</th><th>Mã vải</th><th>Mã PM</th><th>Mã loại</th><th>Loại vải</th><th>Màu</th><th>Ảnh</th><th>Tồn (KG)</th><th>Tồn tối thiểu</th><th>Cây còn tồn</th><th>Trạng thái</th><th>Vị trí kho</th></tr></thead>
      <tbody>${tonKho.map((r, idx) => `<tr>
        <td>${idx + 1}</td>
        <td class="act-drill-vai" data-mavai="${escapeHtml(r.MaVai)}" style="cursor:pointer;text-decoration:underline;" title="Xem các cây vải thuộc mã này">${escapeHtml(r.MaVai)}</td>
        <td>${escapeHtml(r.MaPM)}</td><td>${escapeHtml(r.MaLoai)}</td>
        <td class="act-drill-vai" data-mavai="${escapeHtml(r.MaVai)}" style="cursor:pointer;" title="Xem các cây vải thuộc mã này">${escapeHtml(r.TenLoaiVai)}</td>
        <td class="act-drill-vai" data-mavai="${escapeHtml(r.MaVai)}" style="cursor:pointer;" title="Xem các cây vải thuộc mã này">${escapeHtml(r.TenMau)}</td>
        <td>${anhMauThuNhoHtml(r.AnhMau, 40)}</td>
        <td>${fmtNumber(Number(r.TonKG).toFixed(2))} ${r.TonToiThieuKG != null && Number(r.TonKG) < Number(r.TonToiThieuKG) ? '<span class="badge danger">Thấp</span>' : ''}</td>
        <td>${fmtNumber(r.TonToiThieuKG)}</td><td>${r.CayConTon}</td>
        <td>${['Nguyên cây', 'Cây lẻ', 'Hết'].map(st => {
          const n = st === 'Nguyên cây' ? r.SoCayNguyenCay : st === 'Cây lẻ' ? r.SoCayLe : r.SoCayHet;
          if (!n) return '';
          return `<span class="act-drill-status-agg" data-mavai="${escapeHtml(r.MaVai)}" data-status="${st}" style="cursor:pointer;text-decoration:underline;margin-right:8px;${st === 'Hết' ? 'color:#c0392b;' : ''}" title="Xem các cây ${st}">${st}: ${n}</span>`;
        }).join('') || '<span class="empty-hint">-</span>'}</td>
        <td>${escapeHtml(r.ViTriKho)}</td>
      </tr>`).join('') || '<tr><td colspan="12" class="empty-hint">Chưa có dữ liệu tồn kho</td></tr>'}</tbody></table>`;

    themOTimTuDong(body);   // v9.05: ô tìm Mã vải / Mã PM / Mã loại / Loại vải / Màu / Vị trí kho
    body.querySelectorAll('.act-drill-vai').forEach(td => td.addEventListener('click', async () => {
      const maVai = td.dataset.mavai;
      if (!rollsAllCache) rollsAllCache = await apiGet('/api/khovai/rolls?available=false').then(r => r.data);
      showCayListPopup(rollsAllCache.filter(r => r.MaVai === maVai), maVai);
    }));
    // v5.6: bam vao 1 trong 3 nhan Trang thai (Nguyen cay/Cay le/Het) o tab Ton kho tong hop -> popup
    // danh sach cay CUA DUNG ma vai do VA dung trang thai do (yeu cau v5.6 "kích vào trạng thái hiện ra
    // danh sách các cây vải thuộc trạng thái đó" - tab nay truoc day CHUA co cot Trang thai/drilldown
    // nay, chi co o tab "Tồn theo cây"; xem SoCayNguyenCay/SoCayLe/SoCayHet moi trong vw_TonKhoVai).
    body.querySelectorAll('.act-drill-status-agg').forEach(el => el.addEventListener('click', async () => {
      const maVai = el.dataset.mavai, status = el.dataset.status;
      if (!rollsAllCache) rollsAllCache = await apiGet('/api/khovai/rolls?available=false').then(r => r.data);
      showCayListPopup(rollsAllCache.filter(r => r.MaVai === maVai && r.TrangThai === status), maVai + ' — ' + status);
    }));
  }

  async function renderRolls(perm) {
    const body = document.getElementById('kvBody');
    const res = await apiGet('/api/khovai/rolls?available=false');
    const rows = res.data;
    rollsAllCache = rows; // cache lai cho tab "In tem" dung ham tim theo ma cay (GIU DU ca cay het)
    // v5.36: "tồn cây" chỉ hiện cây CÒN TỒN, tự ẩn cây Hết. (rollsAllCache van du cho In tem.)
    const shownRows = rows.filter(conHangVai);
    /* v9.07: danh sách ĐANG HIỆN theo ô tìm — ô #fSearch của màn này VẼ LẠI tbody từ mảng đã lọc
       (không ẩn/hiện dòng như themOTimTuDong), nên nút Tải ảnh đọc từ biến này chứ không đọc DOM.
       Handler của fSearch bên dưới PHẢI gán lại dangHien mỗi lần lọc. */
    let dangHien = shownRows;
    const colCount = perm.canEdit ? 19 : 18;   // v5.53: +Khổ vải/Số mét đã xuất/Số mét còn · v8.94: +Ảnh
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <input type="text" id="fSearch" placeholder="Tìm theo mã cây / mã vải...">
        <button type="button" class="btn small secondary" id="btnQrRolls">📷 Quét QR tìm cây</button>
        ${/* v11.02 (Nguyen 21/12/2026: "tồn cây thêm chức năng in xuất exel theo lọc"): link cũ
             xuất TOÀN BỘ kho, bỏ qua ô tìm — người dùng lọc xong bấm xuất lại ra cả nghìn dòng.
             Nay cả hai nút đều đi theo `dangHien`, đúng cái đang nhìn thấy. */''}
        <button type="button" class="btn small secondary" id="kvXuatExcelCay" title="Xuất Excel ĐÚNG những cây đang hiện theo ô tìm">⬇️ Xuất Excel theo lọc</button>
        <button type="button" class="btn small secondary" id="kvInCay" title="In danh sách cây đang hiện theo ô tìm">🖨️ In theo lọc</button>
        ${/* v11.03 — ô chọn khổ + chiều giấy ngay cạnh nút In (Nguyen chốt "mỗi màn đặt sẵn + nút
             đổi khi cần"). Màn này mặc định NGANG vì bảng 15 cột; đổi một lần là nhớ cho lần sau. */''}
        ${oChonKhoGiayHtml('kvTonCay', 'A4', 'ngang')}
        <button type="button" class="btn small secondary" id="kvTaiAnhCay" title="Tải ảnh các cây ĐANG HIỆN theo ô tìm — máy tính ra 1 file .zip, điện thoại qua hộp thoại chia sẻ">📥 Tải ảnh theo lọc</button>
      </div>
      <table id="rollsTable"><thead><tr><th>STT</th><th>Mã cây</th><th>Mã vải</th><th>Mã PM</th><th>Mã loại</th><th>Loại vải</th><th>Màu</th><th>Ảnh</th><th>KG nhập</th><th>KG đã xuất</th><th>KG còn</th><th>Khổ vải</th><th>Số mét</th><th>Số mét đã xuất</th><th>Số mét còn</th><th>Trạng thái</th><th>Ngày nhập</th><th>QR</th>${perm.canEdit ? '<th>Thao tác</th>' : ''}</tr></thead>
      <tbody>${shownRows.map((r, i) => rowHtml(r, i)).join('') || `<tr><td colspan="${colCount}" class="empty-hint">Chưa có cây vải nào còn tồn</td></tr>`}</tbody></table>`;
    // v5.4 (muc 2): them STT (danh lai theo thu tu dang hien thi, ke ca sau khi loc) + bam Trang thai
    // (xem cac cay CUNG trang thai) hoac Ma vai/Loai vai/Mau (xem cac cay CUNG ma vai) de mo popup -
    // loc HOAN TOAN CLIENT-SIDE tu `rows` da tai san (khac renderDashboard phai tu tai/dung cache).
    function rowHtml(r, i) {
      return `<tr><td>${i + 1}</td><td>${maCayLinkHtml(r)}</td>
        <td class="act-drill-vai" data-mavai="${escapeHtml(r.MaVai)}" style="cursor:pointer;text-decoration:underline;" title="Xem các cây vải cùng mã">${escapeHtml(r.MaVai)}</td>
        <td>${escapeHtml(r.MaPM)}</td><td>${escapeHtml(r.MaLoai)}</td>
        <td class="act-drill-vai" data-mavai="${escapeHtml(r.MaVai)}" style="cursor:pointer;" title="Xem các cây vải cùng mã">${escapeHtml(r.TenLoaiVai)}</td>
        <td class="act-drill-vai" data-mavai="${escapeHtml(r.MaVai)}" style="cursor:pointer;" title="Xem các cây vải cùng mã">${escapeHtml(r.TenMau)}</td>
        ${/* v8.96: ảnh CÂY (lùi về ảnh màu) + nút 📷 bổ sung ảnh cho cây có sẵn (quyền edit).
             Chọn file là upload ngay rồi PUT /cay/:id/anh — một thao tác, không cần nút Lưu. */''}
        <td style="white-space:nowrap;">${anhMauThuNhoHtml(r.AnhMau, 40)}${perm.canEdit
          ? ` <label class="btn small secondary" style="padding:2px 6px;cursor:pointer;" title="Chụp / tải ảnh cho cây ${escapeHtml(r.MaCay)}">📷<input type="file" accept="image/*" class="act-anh-cay" data-cayid="${r.CayID}" style="display:none;"></label>` : ''}</td>
        <td>${fmtNumber(r.KGNhap)}</td><td>${fmtNumber(r.KGDaXuat)}</td><td>${fmtNumber(r.KGCon)}</td><td>${r.KhoVai != null ? fmtNumber(r.KhoVai) : ''}</td><td>${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td><td>${r.MetDaXuat != null ? fmtNumber(r.MetDaXuat) : ''}</td><td>${r.MetCon != null ? fmtNumber(r.MetCon) : ''}</td>
        <td class="act-drill-status" data-status="${escapeHtml(r.TrangThai)}" style="cursor:pointer;" title="Xem các cây vải cùng trạng thái">${statusBadge(r.TrangThai)}</td><td>${fmtDate(r.NgayNhap)}</td>
        <td>${r.QRCode ? `<a href="${r.QRCode}" target="_blank">Xem QR</a>` : ''}</td>
        ${perm.canEdit ? `<td>${conHangVai(r) ? `<button type="button" class="btn small secondary act-xuat-cay" data-cayid="${r.CayID}">Xuất kho</button>` : ''}</td>` : ''}</tr>`;
    }
    function wireRowActions() {
      body.querySelectorAll('.act-xuat-cay').forEach(btn => btn.onclick = () => {
        pendingXuatCayId = btn.dataset.cayid;
        activeTab = 'xuat';
        render(container, currentUser);
      });
      body.querySelectorAll('.act-drill-vai').forEach(td => td.addEventListener('click', () => {
        showCayListPopup(shownRows.filter(r => r.MaVai === td.dataset.mavai), td.dataset.mavai);
      }));
      body.querySelectorAll('.act-drill-status').forEach(td => td.addEventListener('click', () => {
        showCayListPopup(shownRows.filter(r => r.TrangThai === td.dataset.status), 'Trạng thái: ' + td.dataset.status);
      }));
      wireMaCayLink(body);   // v6.13: bấm Mã cây -> lịch sử nhập/xuất của cây
      /* v8.96: bổ sung ảnh cho cây có sẵn — upload rồi PUT ngay; xong thì cập nhật `rows` tại chỗ
         (cả rowsAllCache nếu có) và vẽ lại ô, không tải lại cả trang. */
      body.querySelectorAll('.act-anh-cay').forEach(inp => inp.addEventListener('change', async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const cayId = inp.dataset.cayid;
        try {
          const url = await uploadFile(f, 'cay');
          await apiPut('/api/khovai/cay/' + cayId + '/anh', { anhCay: url });
          const r = rows.find(x => String(x.CayID) === String(cayId));
          if (r) r.AnhMau = url;
          const td = inp.closest('td');
          if (td) { const a = td.querySelector('a'); if (a) a.remove(); td.insertAdjacentHTML('afterbegin', anhMauThuNhoHtml(url, 40)); }
          toast('Đã lưu ảnh cây.', 'success');
        } catch (err) { toast('Không lưu được ảnh: ' + err.message, 'error'); }
        inp.value = '';
      }));
    }
    wireRowActions();
    // Go bat ky ky tu nao de loc - quet TOAN BO cac cot dang co trong du lieu (khong chi Ma cay/Ma vai
    // nhu truoc), vd go ten mau, ten loai vai, vi tri kho, trang thai... deu loc duoc.
    document.getElementById('fSearch').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      // v8.94: bỏ AnhMau (đường dẫn /uploads/mau_….jpg) khỏi chuỗi tìm — không thì gõ "mau"/"jpg" khớp mọi cây có ảnh.
      const filtered = shownRows.filter(r => Object.keys(r).filter(k => k !== 'AnhMau' && k !== 'QRCode').map(k => r[k]).join(' ').toLowerCase().includes(q));
      dangHien = filtered;   // v9.07: nút Tải ảnh đọc đúng danh sách đang hiện này
      document.querySelector('#rollsTable tbody').innerHTML = filtered.map((r, i) => rowHtml(r, i)).join('') || `<tr><td colspan="${colCount}" class="empty-hint">Không tìm thấy</td></tr>`;
      wireRowActions();
    });
    /* ================================================================================================
       v9.07 — 📥 TẢI ẢNH THEO LỌC ĐANG HIỆN (Nguyen: "tồn kho vải thêm nút tải ảnh về theo lọc hiện
       trên màn hình — giống nút tải ảnh màu còn tồn của thẻ kho hàng hóa", chốt lại: đặt ở TAB TỒN
       THEO CÂY). Ảnh là ảnh TỪNG CÂY (AnhCay, lùi về ảnh màu — v8.96), tên file theo Mã cây.
       Desktop: POST danh sách lên /api/khovai/rolls/anh.zip nhận 1 file zip. Mobile: Web Share
       (một lần share cho cả danh sách — bài học v8.23). */
    /* v11.02 — cả hai nút đọc `dangHien` LÚC BẤM (biến này được gán lại mỗi lần gõ ô tìm),
       nên luôn đúng cái đang hiện chứ không phải danh sách lúc mở tab. */
    const kvBtnXls = document.getElementById('kvXuatExcelCay');
    if (kvBtnXls) kvBtnXls.addEventListener('click', async () => {
      if (!dangHien.length) { toast('Không có cây nào đang hiện để xuất.', 'error'); return; }
      const nhan = kvBtnXls.textContent;
      kvBtnXls.disabled = true; kvBtnXls.textContent = 'Đang xuất...';
      try { await kvXuatExcelTheoLoc(dangHien.map(r => r.MaCay)); }
      catch (e) { toast(e.message, 'error', 7000); }
      finally { kvBtnXls.disabled = false; kvBtnXls.textContent = nhan; }
    });
    const kvBtnIn = document.getElementById('kvInCay');
    if (kvBtnIn) kvBtnIn.addEventListener('click', () => {
      if (!dangHien.length) { toast('Không có cây nào đang hiện để in.', 'error'); return; }
      const o = document.getElementById('fSearch');
      kvInTonTheoCay(dangHien, o ? o.value.trim() : '');
    });
    const kvBtnAnh = document.getElementById('kvTaiAnhCay');
    if (kvBtnAnh) kvBtnAnh.addEventListener('click', async () => {
      const nhanGoc = kvBtnAnh.textContent;
      kvBtnAnh.disabled = true;
      kvBtnAnh.textContent = 'Đang gom ảnh...';
      try {
        const daCo = new Set();
        const ds = [];
        dangHien.forEach(r => {
          const link = String(r.AnhMau || '');
          if (link.indexOf('/uploads/') !== 0) return;       // bài học v8.22: link rác kiểu "/" phải loại
          const ten = String(r.MaCay || 'cay').replace(/[\\/:*?"<>|]+/g, '_');
          /* Khử trùng theo CẢ tên LẪN link: hai cây khác nhau lùi về cùng một ảnh màu thì vẫn mỗi
             cây một file mang tên mã cây đó — khử theo link trần là cây sau biến mất khỏi zip. */
          const khoa = ten + '|' + link;
          if (daCo.has(khoa)) return;
          daCo.add(khoa);
          ds.push({ ten, linkAnh: link });
        });
        if (!ds.length) { toast('Các cây đang hiện không có ảnh nào để tải (cột Ảnh trống hết).', 'error'); return; }
        /* Trần CỨNG khớp đúng trần server (800) — nhận câu chặn ngay tại chỗ thay vì gửi lên rồi 400. */
        if (ds.length > 800) { toast(`Danh sách quá dài (${ds.length} ảnh) — gõ thêm chữ vào ô tìm để thu hẹp rồi tải lại.`, 'error', 8000); return; }
        const laDienThoai = (window.innerWidth || document.documentElement.clientWidth || 0) <= 900;
        if (ds.length > 150 && !confirm(`Có ${ds.length} ảnh theo lọc đang hiện — ${laDienThoai ? 'chuẩn bị trên điện thoại' : 'file nén'} sẽ khá nặng, có thể mất thời gian.\n\nNên gõ thêm chữ vào ô tìm để thu hẹp trước.\n\nVẫn tải hết ${ds.length} ảnh?`)) return;
        if (laDienThoai) {
          // Ưu tiên Web Share (đã chạy ổn trên iOS thật từ v8.20/v8.23 bên thẻ kho hàng hóa).
          if (navigator.share && navigator.canShare) {
            try {
              toast(`Đang chuẩn bị ${ds.length} ảnh...`, 'success');
              await kvChiaSeAnhVeMay(ds);
              toast('Xong — kiểm tra trong Ảnh/Photos (hoặc nơi bạn vừa chọn lưu).', 'success');
            } catch (err) {
              toast('Chia sẻ ảnh không thành công (' + err.message + ') — thử lại bằng cách tải từng ảnh...', 'error');
              await kvTaiTungAnhVeMay(ds);
              toast('Đã tải xong.', 'success');
            }
          } else {
            toast('Trình duyệt này chưa hỗ trợ chia sẻ nhiều ảnh — đang tải từng ảnh (có thể không ổn định trên iOS).', 'success');
            await kvTaiTungAnhVeMay(ds);
            toast('Đã tải xong.', 'success');
          }
        } else {
          /* Nói ĐÚNG việc đang xảy ra: fetch-blob không hiện gì ở thanh tải của trình duyệt cho tới
             khi nhận xong byte cuối — không nói trước thì nhiều ảnh trông như nút bị treo. */
          toast(`Đang nén ${ds.length} ảnh trên máy chủ — nhiều ảnh có thể mất 1–2 phút, CHƯA thấy gì ở thanh tải là bình thường.`, 'success', 8000);
          await kvTaiZipVeMay(ds);
          toast('Đã tải xong file anh_ton_theo_cay.zip.', 'success');
        }
      } catch (err) { toast(err.message, 'error', 8000); }
      finally { kvBtnAnh.disabled = false; kvBtnAnh.textContent = nhanGoc; }
    });
    /* v5.73: QUÉT TEM CÓ SẴN ĐỂ TRA CỨU NGAY — dùng được với MỌI tem (tem cũ chỉ có mã cây cũng
       được, không cần in lại). Quét xong: lọc danh sách về đúng cây đó + hiện luôn thông tin chính
       (loại vải, màu, khổ, còn bao nhiêu, vị trí) và cột Thao tác có nút "Xuất kho" cho cây đó. */
    document.getElementById('btnQrRolls').addEventListener('click', () => {
      openQrScanner(text => {
        const c = timCayTheoMa(rollsAllCache, text);        // v5.76: so khớp đã chuẩn hoá
        const ma = (c && c.MaCay) || maCayTuQR(text) || String(text || '').trim();
        const input = document.getElementById('fSearch');
        input.value = ma;
        input.dispatchEvent(new Event('input'));
        if (!c) { toast(`Không tìm thấy mã cây "${ma}" trong kho vải.`, 'error'); return; }
        toast(`${c.MaCay}\n${c.TenLoaiVai || ''} ${c.TenMau || ''}` +
          `${c.KhoVai != null ? ' · khổ ' + fmtNumber(c.KhoVai) : ''}\n` +
          `Nhập ${fmtNumber(c.KGNhap)} KG${c.SoMet != null ? ' / ' + fmtNumber(c.SoMet) + ' m' : ''}` +
          ` · đã xuất ${fmtNumber(c.KGDaXuat)} · CÒN ${fmtNumber(c.KGCon)} KG` +
          `${c.MetCon != null ? ' / ' + fmtNumber(c.MetCon) + ' m' : ''}` +
          `${c.ViTriKho ? '\nVị trí ' + c.ViTriKho : ''}${c.NgayNhap ? ' · nhập ' + fmtDate(c.NgayNhap) : ''}`,
          conHangVai(c) ? 'success' : 'info');
      });
    });
  }

  // v5.0: tab Nhap kho gio la MAN HINH DANH SACH cac phieu da tao (xem/in/sua/xoa theo quyen), nut
  // "+ Tao phieu" mo form nhieu cay nhu truoc nhung trong 1 modal - thay vi form la toan bo noi dung
  // tab nhu phien ban cu (khong xem lai duoc phieu cu, khong in lai duoc sau khi roi khoi man hinh).
  async function renderNhap(perm) {
    const body = document.getElementById('kvBody');
    const rows = await apiGet('/api/khovai/nhap').then(r => r.data);
    body.innerHTML = `
      ${/* v9.01 (Nguyen 2026-10-24): ô tìm ký tự bất kỳ dùng chung wireTableSearch — lọc trong bảng đã
           tải, tách từ khớp hết. Cột Thao tác gắn data-notim để chữ trên nút không lọt vào chuỗi tìm.
           Dòng TỔNG ở tfoot: không bị ẩn, vẫn là tổng của cả danh sách. */''}
      <div class="toolbar">${searchBoxHtml('kvNhapTim', '🔍 Gõ để tìm trong bảng (số phiếu, NCC, số HĐ, người tạo, ghi chú...)')}<span id="kvNhapTimInfo" class="empty-hint" style="padding:0;"></span>${/* v10.06: rà cây chưa có đơn giá — xuất Excel, điền, tải lên ghi lại */''}<button type="button" class="btn small secondary" id="kvBtnCayChuaGia" title="Liệt kê cây vải chưa có đơn giá nhập; xuất Excel để điền giá rồi tải lên cập nhật lại">💰 Cây chưa có giá</button>${perm.canCreate ? '<button class="btn" id="btnAddNhap" style="margin-left:auto;">+ Tạo phiếu nhập kho</button>' : ''}</div>
      ${/* v7.61: + cột TỔNG TIỀN. Số này = ĐÚNG số mà công nợ nhà cung cấp ghi nợ cho phiếu đó
           (cùng biểu thức, backend/utils/tienVaiNhap.js) — mở sổ công nợ đối chiếu phải khớp. */''}
      <table><thead><tr><th>Số phiếu</th><th>Ngày nhập</th><th>Nhà cung cấp</th><th>Số hóa đơn</th><th>Số cây</th><th>Tổng KG</th><th>Tổng mét</th><th>Tổng tiền</th><th>Người tạo</th><th>Ghi chú</th><th style="width:190px">Thao tác</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        ${/* v6.57: NK- -> NKV- (Nhập Kho Vải). Phụ kiện đang là NPK-/XPK-, vải để NK-/XK- thì nhìn
             hai loại phiếu na ná nhau, đối chiếu dễ lẫn. */''}
        <td>NKV-${String(r.PhieuNhapID).padStart(5, '0')}</td>
        <td>${fmtDate(r.NgayNhap)}</td><td>${escapeHtml(r.TenNCC)}</td><td>${escapeHtml(r.SoHoaDon)}</td>
        <td>${r.SoLuongCay}</td><td>${fmtNumber(r.TongKGNhap)}</td><td>${fmtNumber(r.TongMet)}</td>
        <td style="text-align:right;"><b>${fmtTien(r.TongTien)}</b>
          <div style="font-size:11px;color:#5f6368;">đơn giá /${escapeHtml(nhanDonViGia(r.DonViTinhGia))}</div>
          ${Number(r.SoCayThieuSoLuong)
            ? `<div style="font-size:11px;color:#c62828;" title="Cây đã khai đơn giá nhưng số lượng dùng để tính tiền = 0, trong khi đơn vị kia lại có số — nhiều khả năng phiếu chọn nhầm 'Đơn giá tính theo'. Công nợ NCC cũng đang ghi theo con số này.">⚠️ ${fmtNumber(r.SoCayThieuSoLuong)} cây có giá nhưng ${laTinhTheoMet(r.DonViTinhGia) ? 'số mét' : 'KG'} = 0</div>` : ''}</td>
        <td>${escapeHtml(r.NguoiTao)}</td><td>${escapeHtml(r.GhiChu)}</td>
        <td data-notim>
          <button type="button" class="btn small secondary act-view" data-id="${r.PhieuNhapID}">Xem/In</button>
          ${perm.canEdit ? `<button type="button" class="btn small secondary act-edit" data-id="${r.PhieuNhapID}">Sửa</button>` : ''}
          ${perm.canDelete ? `<button type="button" class="btn small danger act-del" data-id="${r.PhieuNhapID}">Xóa</button>` : ''}
        </td></tr>`).join('') || '<tr><td colspan="11" class="empty-hint">Chưa có phiếu nhập kho nào</td></tr>'}</tbody>
      ${rows.length ? `<tfoot><tr data-tong style="font-weight:700;background:#f1f3f4;">
        <td colspan="4" style="text-align:right;">TỔNG CỘNG (${rows.length} phiếu)</td>
        <td>${fmtNumber(rows.reduce((s, r) => s + (Number(r.SoLuongCay) || 0), 0))}</td>
        <td>${fmtNumber(Math.round(rows.reduce((s, r) => s + (Number(r.TongKGNhap) || 0), 0) * 100) / 100)}</td>
        <td>${fmtNumber(Math.round(rows.reduce((s, r) => s + (Number(r.TongMet) || 0), 0) * 100) / 100)}</td>
        <td style="text-align:right;">${fmtTien(rows.reduce((s, r) => s + (Number(r.TongTien) || 0), 0))}</td>
        <td colspan="3"></td></tr></tfoot>` : ''}
      </table>`;

    if (perm.canCreate) document.getElementById('btnAddNhap').addEventListener('click', () => openNhapCreateModal());
    const btnCayChuaGia = document.getElementById('kvBtnCayChuaGia');   // v10.06
    if (btnCayChuaGia) btnCayChuaGia.addEventListener('click', () => moCayChuaGia(perm));
    wireTableSearch(body, 'kvNhapTim', { infoId: 'kvNhapTimInfo' });   // v9.01
    body.querySelectorAll('.act-view').forEach(btn => btn.addEventListener('click', () => openNhapDetailModal(btn.dataset.id)));
    ganBamDongXemChiTiet(body);   // v6.66.1: bấm cả dòng cũng mở chi tiết
    body.querySelectorAll('.act-edit').forEach(btn => btn.addEventListener('click', () => {
      const row = rows.find(r => String(r.PhieuNhapID) === btn.dataset.id);
      openNhapEditModal(row);
    }));
    body.querySelectorAll('.act-del').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Xóa phiếu nhập này? Chỉ xóa được nếu các cây vải trong phiếu CHƯA phát sinh xuất kho/giao vải sản xuất/kiểm kê.')) return;
      try { await apiDelete('/api/khovai/nhap/' + btn.dataset.id); toast('Đã xóa.', 'success'); render(container, currentUser); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  /* ================================================================================================
     v10.06 — CÂY VẢI CHƯA CÓ ĐƠN GIÁ (Nguyen 24/11: "Rà soát các cây vải còn chưa có giá tiền để
     xuất ra excel xong cập nhật lại").
     Ba bước trong MỘT cửa sổ: (1) danh sách + Xuất Excel theo lọc; (2) tải file đã điền lên → máy
     chủ XEM TRƯỚC, chưa ghi gì; (3) bấm Ghi — hỏi lại kèm số tiền công nợ NCC sẽ tăng.
     Luật (không ghi đè, chặn giá thấp, công nợ theo NCC) nằm ở backend/utils/giaCayVaiExcel.js;
     màn hình chỉ hiện đúng những gì máy chủ trả về, không tự tính lại. Khối tiêu đề + nút bọc
     .toolbar để đứng yên khi cuộn trong cửa sổ (luật 23/11). Bước Ghi gửi lại CHÍNH file đã xem
     trước — máy chủ không giữ trạng thái giữa hai bước.
     ================================================================================================ */
  async function moCayChuaGia(perm) {
    let nhom = 'tatca';
    let fileDaChon = null;
    const modal = openModal(`
      <div class="toolbar" style="display:block;">
        <h3 style="margin:0 0 4px;">💰 Cây vải chưa có đơn giá</h3>
        <div id="kvCgTomTat" class="empty-hint" style="padding:0;">Đang tải…</div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
          <label style="display:flex;align-items:center;gap:4px;margin:0;">Lọc
            <select id="kvCgNhom" data-nosearch>
              <option value="tatca">Tất cả cây chưa có giá</option>
              <option value="conton">Chỉ cây còn tồn</option>
              <option value="concc">Chỉ cây thuộc phiếu CÓ nhà cung cấp</option>
              <option value="khongncc">Chỉ cây thuộc phiếu KHÔNG gắn NCC</option>
            </select></label>
          <a class="btn small secondary" id="kvCgXuat" href="/api/khovai/cay/chuagia/excel?nhom=tatca">⬇️ Xuất Excel (theo lọc)</a>
          <span style="flex:1;"></span>
          <label class="btn small" style="cursor:pointer;margin:0;" title="Chọn file Excel đã điền cột 'Đơn giá điền vào' — phần mềm xem trước trước, chưa ghi gì">⬆️ Tải file đã điền giá lên<input type="file" id="kvCgFile" accept=".xlsx,.xls" style="display:none;"></label>
          <label style="font-size:12px;display:flex;align-items:center;gap:4px;margin:0;" title="Giá dưới 10.000 bị chặn vì nghi gõ thiếu số 0 — tick nếu giá đó đúng thật (vải lót rẻ tính theo mét...)"><input type="checkbox" id="kvCgGiaThap"> Cho phép giá dưới 10.000</label>
        </div>
      </div>
      <div id="kvCgKetQua"></div>
      <div id="kvCgBang" class="empty-hint">Đang tải danh sách…</div>`);
    modal.querySelector('.modal').style.maxWidth = 'min(1240px, 96vw)';
    const oTomTat = modal.querySelector('#kvCgTomTat');
    const oBang = modal.querySelector('#kvCgBang');
    const oKetQua = modal.querySelector('#kvCgKetQua');
    const oNhom = modal.querySelector('#kvCgNhom');
    const oXuat = modal.querySelector('#kvCgXuat');
    const oFile = modal.querySelector('#kvCgFile');
    const oGiaThap = modal.querySelector('#kvCgGiaThap');
    const TOI_DA_HIEN = 400;

    async function taiDanhSach() {
      oBang.className = 'empty-hint';
      oBang.textContent = 'Đang tải danh sách…';
      oXuat.href = '/api/khovai/cay/chuagia/excel?nhom=' + encodeURIComponent(nhom);
      let d;
      try { d = (await apiGet('/api/khovai/cay/chuagia?nhom=' + encodeURIComponent(nhom))).data; }
      catch (err) { oBang.textContent = 'Không tải được: ' + err.message; return; }
      const t = d.tongHop || {};
      oTomTat.innerHTML = `<b>${fmtNumber(t.tong)}</b> cây chưa có đơn giá`
        + ` — <span style="color:#c62828;">${fmtNumber(t.coNCC)} cây thuộc phiếu CÓ nhà cung cấp</span> (điền giá là công nợ phải trả NCC <b>tăng</b> ngay)`
        + `, ${fmtNumber(t.khongNCC)} cây thuộc phiếu không gắn NCC (tồn đầu kỳ — không đụng công nợ)`
        + `, ${fmtNumber(t.conTon)} cây còn tồn.`
        + (t.theoNCC && t.theoNCC.length ? ` Theo NCC: ${t.theoNCC.slice(0, 6).map(x => escapeHtml(x.TenNCC) + ' ' + fmtNumber(x.soCay)).join(' · ')}${t.theoNCC.length > 6 ? ' · …' : ''}` : '');
      const rows = d.rows || [];
      if (!rows.length) { oBang.textContent = 'Không có cây nào theo lọc này — mọi cây đều đã có đơn giá.'; return; }
      oBang.className = '';
      const hien = rows.slice(0, TOI_DA_HIEN);
      oBang.innerHTML = `
        ${rows.length > TOI_DA_HIEN ? `<div class="empty-hint" style="padding:4px 0;">Hiện ${TOI_DA_HIEN}/${fmtNumber(rows.length)} cây đầu — danh sách đủ nằm trong file Excel xuất ra.</div>` : ''}
        <table><thead><tr><th>STT</th><th>Mã cây</th><th>Mã vải</th><th>Loại vải</th><th>Màu</th><th>Phiếu nhập</th><th>Ngày nhập</th><th>Nhà cung cấp</th><th>Giá theo</th><th>KG nhập</th><th>Số mét</th><th>Trạng thái</th><th>Giá gần nhất cùng mã vải</th></tr></thead>
        <tbody>${hien.map((r, i) => `<tr>
          <td>${i + 1}</td><td>${maCayLinkHtml(r)}</td><td>${escapeHtml(r.MaVai)}</td><td>${escapeHtml(r.TenLoaiVai)}</td><td>${escapeHtml(r.TenMau)}</td>
          <td>NKV-${String(r.PhieuNhapID || '').padStart(5, '0')}</td><td>${fmtDate(r.NgayNhap)}</td>
          <td>${r.NCC_ID == null ? '<span class="empty-hint" style="padding:0;">(không gắn NCC)</span>' : escapeHtml(r.TenNCC)}</td>
          <td>đ/${escapeHtml(nhanDonViGia(r.DonViTinhGia))}</td><td>${fmtNumber(r.KGNhap)}</td><td>${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td>
          <td>${statusBadge(r.TrangThai)}</td>
          <td>${Number(r.GiaThamKhao) > 0 ? fmtTien(r.GiaThamKhao) + ' đ/' + escapeHtml(nhanDonViGia(r.DVTThamKhao)) + (r.NgayThamKhao ? ' <span class="empty-hint" style="padding:0;">(' + fmtDate(r.NgayThamKhao) + ')</span>' : '') : ''}</td>
        </tr>`).join('')}</tbody></table>`;
      wireMaCayLink(oBang);   // v6.13: bấm Mã cây -> lịch sử cây
    }

    function bangDongLoi(ds) {
      if (!ds.length) return '';
      return `<table style="margin-top:6px;"><thead><tr><th>Dòng Excel</th><th>Mã cây</th><th>Lý do</th></tr></thead>
        <tbody>${ds.slice(0, 300).map(x => `<tr><td>${x.dong}</td><td>${escapeHtml(x.maCay)}</td><td>${escapeHtml(x.lyDo)}</td></tr>`).join('')}</tbody></table>
        ${ds.length > 300 ? `<div class="empty-hint" style="padding:4px 0;">… và ${ds.length - 300} dòng nữa</div>` : ''}`;
    }

    function veXemTruoc(kq, daGhi) {
      const t = kq.tongHop;
      const daCoGia = kq.boQua.filter(x => x.loai === 'daCoGia');
      const trung = kq.boQua.filter(x => x.loai === 'trung');
      oKetQua.innerHTML = `
        <div style="border:1px solid ${daGhi ? '#2e7d32' : '#dadce0'};border-radius:8px;padding:10px 12px;margin:10px 0;background:${daGhi ? '#f1f8e9' : '#fafafa'};">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <b>${daGhi ? '✅ ĐÃ GHI' : 'Xem trước'} file "${escapeHtml(kq.file.ten)}"</b>
            <span class="empty-hint" style="padding:0;">sheet "${escapeHtml(kq.file.sheet)}", tiêu đề ở dòng ${kq.file.dongTieuDe}, cột mã "${escapeHtml(kq.file.tenCot.maCay)}", cột giá "${escapeHtml(kq.file.tenCot.donGia)}"</span>
            <span style="flex:1;"></span>
            ${daGhi ? '' : `<button type="button" class="btn secondary small" id="kvCgHuyXemTruoc">Bỏ file này</button>`}
          </div>
          ${daGhi ? `<div style="margin-top:6px;font-size:15px;"><b>Đã cập nhật đơn giá cho ${fmtNumber(daGhi.daGhi)} cây.</b>${daGhi.lech ? ` <span style="color:#c62828;">(xem trước là ${fmtNumber(t.soGhi)} — có cây vừa được người khác điền giá trong lúc đó, không ghi đè)</span>` : ''}
              ${daGhi.backup ? `<div class="empty-hint" style="padding:2px 0 0;">Hoàn tác nếu sai: chạy file <code>${escapeHtml(daGhi.backup.sql)}</code> trên máy chủ.</div>` : ''}</div>`
            : `<div style="margin-top:6px;font-size:15px;">Sẽ ghi giá cho <b>${fmtNumber(t.soGhi)}</b> cây.
              Bỏ qua: ${fmtNumber(t.soChuaDien)} dòng chưa điền giá, <b>${fmtNumber(t.soDaCoGia)}</b> cây đã có giá (không ghi đè), ${fmtNumber(t.soTrung)} dòng trùng.
              ${t.soLoi ? `<span style="color:#c62828;"><b>${fmtNumber(t.soLoi)} dòng lỗi</b> — không ghi, xem bảng dưới.</span>` : ''}</div>`}
          ${t.soCayCoNCC ? `<div style="margin-top:6px;color:#c62828;"><b>🔴 Công nợ phải trả nhà cung cấp ${daGhi ? 'đã' : 'sẽ'} TĂNG ${fmtTien(t.tienTangCongNo)} đ</b> (${fmtNumber(t.soCayCoNCC)} cây thuộc phiếu có NCC — nợ phát sinh theo ngày của phiếu nhập):
              ${t.theoNCC.map(x => escapeHtml(x.TenNCC || '?') + ': ' + fmtNumber(x.soCay) + ' cây, +' + fmtTien(x.tien) + ' đ').join(' · ')}</div>` : ''}
          ${t.soCayKhongNCC ? `<div style="margin-top:4px;">✓ ${fmtNumber(t.soCayKhongNCC)} cây thuộc phiếu không gắn NCC (${fmtTien(t.tienKhongNCC)} đ) — không đụng công nợ, chỉ vào giá thành / giá trị tồn.</div>` : ''}
          ${t.soCanhBao ? `<div style="margin-top:4px;color:#b26a00;">⚠️ ${fmtNumber(t.soCanhBao)} cây có số lượng ở đơn vị tính giá = 0 ⇒ thành tiền 0 — xem cột Cảnh báo.</div>` : ''}
          ${!daGhi && t.soGhi ? `<div style="margin-top:10px;">
              ${perm.canEdit ? `<button type="button" class="btn" id="kvCgGhi">Ghi giá cho ${fmtNumber(t.soGhi)} cây</button>`
                : '<span class="empty-hint" style="padding:0;">Tài khoản của bạn chỉ xem được — cần quyền SỬA Kho vải để ghi.</span>'}
            </div>` : ''}
          ${kq.loi.length ? `<details style="margin-top:8px;" open><summary style="cursor:pointer;color:#c62828;">Dòng lỗi (${kq.loi.length}) — sửa file rồi tải lại</summary>${bangDongLoi(kq.loi)}</details>` : ''}
          ${kq.seGhi.length ? `<details style="margin-top:8px;"><summary style="cursor:pointer;">Cây ${daGhi ? 'đã' : 'sẽ'} ghi (${kq.seGhi.length})</summary>
            <table style="margin-top:6px;"><thead><tr><th>Dòng</th><th>Mã cây</th><th>Mã vải</th><th>Màu</th><th>NCC</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th><th>Cảnh báo</th></tr></thead>
            <tbody>${kq.seGhi.slice(0, 300).map(x => `<tr><td>${x.dong}</td><td>${escapeHtml(x.MaCay)}</td><td>${escapeHtml(x.MaVai)}</td><td>${escapeHtml(x.TenMau)}</td>
              <td>${x.NCC_ID == null ? '<span class="empty-hint" style="padding:0;">(không NCC)</span>' : escapeHtml(x.TenNCC)}</td>
              <td>${fmtNumber(x.soLuong)} ${escapeHtml(x.donVi)}</td><td style="text-align:right;">${fmtTien(x.gia)} đ/${escapeHtml(x.donVi)}</td><td style="text-align:right;">${fmtTien(x.thanhTien)}</td>
              <td style="color:#b26a00;">${escapeHtml(x.canhBao)}</td></tr>`).join('')}</tbody></table>
            ${kq.seGhi.length > 300 ? `<div class="empty-hint" style="padding:4px 0;">… và ${kq.seGhi.length - 300} cây nữa</div>` : ''}</details>` : ''}
          ${daCoGia.length ? `<details style="margin-top:8px;"><summary style="cursor:pointer;">Cây đã có giá, không ghi đè (${daCoGia.length})</summary>${bangDongLoi(daCoGia)}</details>` : ''}
          ${trung.length ? `<details style="margin-top:8px;"><summary style="cursor:pointer;">Dòng trùng (${trung.length})</summary>${bangDongLoi(trung)}</details>` : ''}
        </div>`;
      const btnHuy = oKetQua.querySelector('#kvCgHuyXemTruoc');
      if (btnHuy) btnHuy.addEventListener('click', () => { fileDaChon = null; oKetQua.innerHTML = ''; });
      const btnGhi = oKetQua.querySelector('#kvCgGhi');
      if (btnGhi) btnGhi.addEventListener('click', () => ghiGia(kq));
    }

    async function guiFile(duongDan) {
      const fd = new FormData();
      fd.append('file', fileDaChon);
      fd.append('choGiaThap', oGiaThap.checked ? '1' : '0');
      return apiFetch(duongDan, { method: 'POST', body: fd });
    }

    oFile.addEventListener('change', async () => {
      const f = oFile.files && oFile.files[0];
      oFile.value = '';
      if (!f) return;
      fileDaChon = f;
      oKetQua.innerHTML = '<div class="empty-hint">Đang đọc file và đối chiếu với kho…</div>';
      try {
        const res = await guiFile('/api/khovai/cay/chuagia/xemtruoc');
        veXemTruoc(res.data, null);
      } catch (err) {
        fileDaChon = null;
        oKetQua.innerHTML = `<div style="color:#c62828;margin:10px 0;">❌ ${escapeHtml(err.message)}</div>`;
      }
    });

    async function ghiGia(kq) {
      if (!fileDaChon) { toast('Chọn lại file — bản xem trước đã bị bỏ.', 'error'); return; }
      const t = kq.tongHop;
      const cau = `Ghi đơn giá cho ${t.soGhi} cây vải?\n\n`
        + (t.soCayCoNCC ? `🔴 CÔNG NỢ PHẢI TRẢ NHÀ CUNG CẤP SẼ TĂNG ${fmtTien(t.tienTangCongNo)} đ (${t.soCayCoNCC} cây thuộc phiếu có NCC).\n` : 'Không cây nào thuộc phiếu có NCC — công nợ không đổi.\n')
        + (t.soLoi ? `${t.soLoi} dòng lỗi sẽ KHÔNG được ghi.\n` : '')
        + `\nGiá thành các lệnh đã dùng những cây này và giá trị tồn kho sẽ tính lại theo giá mới. Có file hoàn tác trên máy chủ.`;
      if (!confirm(cau)) return;
      const btn = oKetQua.querySelector('#kvCgGhi');
      if (btn) { btn.disabled = true; btn.textContent = 'Đang ghi…'; }
      try {
        const res = await guiFile('/api/khovai/cay/chuagia/ghi');
        fileDaChon = null;
        veXemTruoc(res.data, { daGhi: res.data.daGhi, lech: res.data.lech, backup: res.data.backup });
        toast(`Đã cập nhật đơn giá cho ${res.data.daGhi} cây vải.`, 'success');
        await taiDanhSach();
        if (activeTab === 'nhap') renderNhap(perm);   // cột Tổng tiền của danh sách phiếu nhập đổi theo
      } catch (err) {
        if (btn) { btn.disabled = false; btn.textContent = `Ghi giá cho ${fmtNumber(t.soGhi)} cây`; }
        toast('Không ghi được: ' + err.message, 'error', 8000);
      }
    }

    oNhom.addEventListener('change', () => { nhom = oNhom.value; taiDanhSach(); });
    await taiDanhSach();
  }

  // v5.4: rebuild dung theo mau_phieu.docx - tach dong Ngay/So/Don vi ban hang/Ngay hoa don rieng
  // tung dong (thay vi gop 1 dong nhu truoc), cot bang dung thu tu Ma vai|Loai vai|Mau|Kho vai|Gia
  // nhap|KG nhap|Ma cay, va 3 vai ky: Nguoi lap, QC Vai, Thu kho (truoc chi co 2 vai).
  function printPhieuNhapFromData(header, lines) {
    printHtml('Phiếu nhập kho vải', `
      ${phieuHeaderHtml('PHIẾU NHẬP KHO VẢI', header.NgayNhap, header.PhieuNhapID)}
      <p class="p-meta"><b>Đơn vị bán hàng:</b> ${escapeHtml(header.TenNCC || '')}</p>
      <p class="p-meta"><b>Ngày hóa đơn:</b> ${header.NgayHoaDon ? fmtDate(header.NgayHoaDon) : ''}${header.SoHoaDon ? ' &nbsp; <b>Số hóa đơn:</b> ' + escapeHtml(header.SoHoaDon) : ''}</p>
      ${header.GhiChu ? `<p class="p-meta"><b>Ghi chú:</b> ${escapeHtml(header.GhiChu)}</p>` : ''}
      ${/* v7.61: bản in có ĐƠN GIÁ (đã có sẵn, cột "Giá nhập") và thêm THÀNH TIỀN + TỔNG TIỀN.
           Thành tiền lấy từ backend (cùng biểu thức với công nợ NCC) — phiếu in đưa cho kế toán phải
           khớp đúng số đã ghi nợ cho nhà cung cấp.
           ⚠️ Bảng nay 10 cột: STT, Mã vải, Loại vải, Mầu, Khổ vải, Giá nhập, KG nhập, Số mét,
           Thành tiền, Mã cây. dongTongKgMet(…, 6, 2): 6 + 2 (kg/mét) + 2 = 10 — đổi cột là phải sửa
           hai số này, lệch là bảng vỡ mà trình duyệt không báo gì. */''}
      <table><thead><tr><th style="width:38px;">STT</th><th>Mã vải</th><th>Loại vải</th><th>Mầu</th><th>Khổ vải</th><th>Giá nhập (đ/${escapeHtml(nhanDonViGia(header.DonViTinhGia))})</th><th>KG nhập</th><th>Số mét</th><th>Thành tiền</th><th>Mã cây tự sinh</th></tr></thead>
      ${/* v5.93: + dòng TỔNG CỘNG kg / mét ở cuối bảng */''}
      <tbody>${lines.map((r, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(r.MaVai)}</td><td>${escapeHtml(r.TenLoaiVai)}</td><td>${escapeHtml(r.TenMau)}</td><td>${fmtNumber(r.KhoVaiThucTe)}</td><td style="text-align:right;">${fmtNumber(r.DonGiaNhap)}</td><td>${fmtNumber(r.KGNhap)}</td><td>${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td><td style="text-align:right;">${fmtTien(tienCuaCay(r, header.DonViTinhGia))}</td><td>${escapeHtml(r.MaCay)}</td></tr>`).join('')}
        ${dongTongKgMet(lines, 'KGNhap', 'SoMet', 6, 2)}
        ${khoiTongTienHtml(lines, 8, 1, header.DonViTinhGia)}</tbody></table>
      <p class="p-meta" style="margin-top:6px;"><b>Tổng tiền bằng chữ:</b> ${escapeHtml(docSoTienBangChu(tongTienCay(lines, header.DonViTinhGia)))}</p>
      <div class="p-sign"><div><div class="line">Người lập</div></div><div><div class="line">QC Vải</div></div><div><div class="line">Thủ kho</div></div></div>`);
  }

  async function openNhapDetailModal(phieuNhapId) {
    const res = await apiGet('/api/khovai/nhap/' + phieuNhapId);
    const { header, lines } = res.data;
    const modal = openModal(`
      <h3>Phiếu nhập kho #${header.PhieuNhapID}</h3>
      <p class="p-meta"><b>Ngày nhập:</b> ${fmtDate(header.NgayNhap)} &nbsp; <b>Nhà cung cấp:</b> ${escapeHtml(header.TenNCC || '')} &nbsp; <b>Số hóa đơn:</b> ${escapeHtml(header.SoHoaDon || '')}</p>
      ${header.GhiChu ? `<p class="p-meta"><b>Ghi chú:</b> ${escapeHtml(header.GhiChu)}</p>` : ''}
      ${/* v7.61: + cột Thành tiền + dòng TỔNG TIỀN. Thành tiền do BACKEND tính (cùng biểu thức với
           công nợ NCC) nên phiếu, bản in và sổ công nợ không thể ra ba con số khác nhau. */''}
      ${/* v8.96: + cột Ảnh (ảnh cây, lùi về ảnh màu) sau Màu ⇒ 12 cột. Dòng tổng: 5 + 2 + 5 = 12;
            tổng tiền: 10 + 1 + 1 = 12. */''}
      <table><thead><tr><th style="width:38px;">STT</th><th>Mã cây</th><th>Loại vải</th><th>Màu</th><th style="width:44px;">Ảnh</th><th>KG nhập</th><th>Số mét</th><th>Khổ TT</th><th>GSM</th><th>Đơn giá</th><th>Thành tiền</th><th>Trạng thái</th></tr></thead>
      ${/* v6.13: Mã cây bấm được -> xem lịch sử nhập/xuất của chính cây đó (modal xếp chồng). */''}
      <tbody>${lines.map((r, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${maCayLinkHtml(r)}</td><td>${escapeHtml(r.TenLoaiVai)}</td><td>${escapeHtml(r.TenMau)}</td>
        <td style="text-align:center;">${anhMauThuNhoHtml(r.AnhMau, 36)}</td>
        <td>${fmtNumber(r.KGNhap)}</td><td>${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td><td>${fmtNumber(r.KhoVaiThucTe)}</td><td>${fmtNumber(r.GSM)}</td><td style="text-align:right;">${fmtNumber(r.DonGiaNhap)}<span style="font-size:11px;color:#5f6368;">/${escapeHtml(nhanDonViGia(header.DonViTinhGia))}</span></td>
        <td style="text-align:right;">${fmtTien(tienCuaCay(r, header.DonViTinhGia))}${laTienNghiNgoVai(r, header.DonViTinhGia)
          ? `<div style="font-size:11px;color:#c62828;" title="Phiếu này tính tiền theo ${laTinhTheoMet(header.DonViTinhGia) ? 'MÉT' : 'KG'} — cây này bỏ trống ô đó nên ra 0.">⚠️ ${laTinhTheoMet(header.DonViTinhGia) ? 'số mét' : 'KG'} = 0</div>` : ''}</td>
        <td>${statusBadge(r.TrangThai)}</td></tr>`).join('')}
        ${dongTongKgMet(lines, 'KGNhap', 'SoMet', 5, 5)}
        ${khoiTongTienHtml(lines, 10, 1, header.DonViTinhGia)}</tbody></table>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnCloseNhapView">Đóng</button>
        ${/* v6.13: sửa được NGAY trong cửa sổ xem — mở từ lịch sử cây vải không phải quay ra tab Nhập kho. */''}
        ${coQuyenSuaKhoVai() ? '<button type="button" class="btn secondary" id="btnSuaNhapView">✏️ Sửa phiếu</button>' : ''}
        <button type="button" class="btn secondary" id="btnPrintTemNhapView">🏷️ In tem (máy tính)</button>
        <button type="button" class="btn secondary" id="btnPrintTemNhapMang">🖨️ In tem qua máy in mạng</button>
        <button type="button" class="btn" id="btnPrintNhapView">🖨️ In phiếu</button>
      </div>`);
    modal.querySelector('#btnCloseNhapView').addEventListener('click', closeModal);
    wireMaCayLink(modal);   // v6.13
    const bSuaN = modal.querySelector('#btnSuaNhapView');
    if (bSuaN) bSuaN.addEventListener('click', () => openNhapEditModal(header));
    modal.querySelector('#btnPrintNhapView').addEventListener('click', () => printPhieuNhapFromData(header, lines));
    // v5.12: khoi phuc nut in tem bi mat (yeu cau v5.12 "lúc trước có phần in tem các cây mới nhập, hiện
    // tại không thấy") - dung lai NGUYEN VEN printTemHangLoat() cua tab "In tem theo ngày nhập" (khong
    // tao ham/HTML rieng) de luon nhat quan neu tab do doi mau tem sau nay. printTemHangLoat can QRCode/
    // MaCay/TenLoaiVai/TenMau/KGNhap/NgayNhap tren MOI dong - GET /nhap/:id da co du tat ca TRU NgayNhap
    // (chi co tren header, khong lap lai tren tung dong) nen bo sung thu cong truoc khi in. Mac dinh kho
    // "doc" (giong lua chon mac dinh cua tab "In tem") - khong them lua chon doc/ngang o day de giu modal
    // don gian, nguoi dung can kho "ngang" van dung duoc tab "In tem theo ngày nhập" rieng (khong doi).
    modal.querySelector('#btnPrintTemNhapView').addEventListener('click', () => {
      printTemHangLoat(lines.map(l => ({ ...l, NgayNhap: header.NgayNhap })), 'doc');
    });
    // v5.45.3: in tem các cây vừa nhập qua MÁY IN MẠNG (dùng chung printTemMang; server lấy dữ liệu theo MaCay).
    modal.querySelector('#btnPrintTemNhapMang').addEventListener('click', () => printTemMang(lines));
  }

  /* ============================================================================================
     v8.96 — Ô ẢNH TỪNG CÂY trên form nhập (tạo + sửa) và nút ảnh ở Tồn theo cây.
     Nguyen 2026-10-22: "phiếu nhập kho vải thêm cột tải ảnh lên thay vì ảnh ở danh mục màu sắc".
     Một ô = xem trước + <input type=file accept=image/*> (KHÔNG đặt capture="environment": iOS/Android
     gặp capture là mở thẳng camera, mất lựa chọn Thư viện — kho chụp sẵn rồi nhập sau sẽ không chọn
     được; bỏ capture thì điện thoại hiện cả Camera lẫn Thư viện)
     + ô ẩn `.r-anh` giữ URL /uploads/… Chọn file chỉ xem trước; upload thật lúc bấm Lưu
     (uploadAnhCayRows) — upload hỏng thì form KHÔNG lưu, không để phiếu lưu rồi mà ảnh mất.
     Nháp (localStorage) chỉ giữ được URL đã upload, không giữ được file đang chọn.
     ============================================================================================ */
  function oAnhCayHtml(url) {
    const u = String(url == null ? '' : url).trim();
    return `<td class="col-anh" style="text-align:center;white-space:nowrap;">
      <span class="r-anh-xem">${anhMauThuNhoHtml(u, 32)}</span>
      <input type="hidden" class="r-anh" value="${escapeHtml(u)}">
      <label class="btn small secondary" style="padding:2px 6px;cursor:pointer;" title="Chụp / chọn ảnh cây này">📷<input type="file" accept="image/*" class="r-anh-file" style="display:none;"></label>
      <button type="button" class="btn small secondary r-anh-bo" style="padding:2px 6px;${u ? '' : 'display:none;'}" title="Bỏ ảnh">✕</button>
    </td>`;
  }
  function wireAnhCayRows(root) {
    root.querySelectorAll('[data-row]').forEach(tr => {
      if (tr.dataset.anhWired) return;
      tr.dataset.anhWired = '1';
      const oFile = tr.querySelector('.r-anh-file'), oXem = tr.querySelector('.r-anh-xem');
      const oAn = tr.querySelector('.r-anh'), oBo = tr.querySelector('.r-anh-bo');
      if (!oFile || !oAn) return;
      oFile.addEventListener('change', () => {
        const f = oFile.files && oFile.files[0];
        if (!f) return;
        if (oXem) oXem.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="" style="width:32px;height:32px;object-fit:cover;border-radius:4px;border:1px solid #dce3ea;vertical-align:middle;">`;
        if (oBo) oBo.style.display = '';
      });
      if (oBo) oBo.addEventListener('click', () => {
        oAn.value = ''; oFile.value = '';
        if (oXem) oXem.innerHTML = '';
        oBo.style.display = 'none';
      });
    });
  }
  async function uploadAnhCayRows(root) {
    for (const tr of root.querySelectorAll('[data-row]')) {
      const oFile = tr.querySelector('.r-anh-file'), oAn = tr.querySelector('.r-anh');
      const f = oFile && oFile.files && oFile.files[0];
      if (!f || !oAn) continue;
      oAn.value = await uploadFile(f, 'cay');
      oFile.value = '';   // đã upload — không upload lại nếu người dùng bấm Lưu lần nữa sau lỗi khác
    }
  }

  // v5.3 (muc 3): sua DAY DU phieu nhap - dong da phat sinh giao dich khac (CoPhatSinh) chi cho sua
  // KG nhap (khong duoc thap hon DaXuat)/kho TT/GSM/vi tri/don gia, khoa doi Loai vai/Mau; dong CHUA
  // phat sinh gi thi sua het; co the them dong moi hoac xoa dong (dong xoa cung phai chua phat sinh gi).
  async function openNhapEditModal(row) {
    const detail = await apiGet('/api/khovai/nhap/' + row.PhieuNhapID);
    const { lines } = detail.data;
    let rowCount = 0;
    // v5.80: bảng thật, cùng bố cục với form Tạo phiếu nhập + thêm cột Mã cây (chỉ xem).
    // v8.96: + cột Ảnh. v9.36: + cột Phí VC (11 cột).
    // 🔴 Số <col> PHẢI bằng số <th> của HEAD_SUA. Thiếu một cái là cột cuối ăn nhầm width của nút X
    //    (42px) — ô nhập phí bị bóp còn 42px. Rà chéo bắt được.
    const COLS_SUA = `<colgroup>
      <col style="width:14%"><col style="width:19%"><col style="width:19%"><col style="width:96px"><col style="width:7%"><col style="width:6%">
      <col style="width:8%"><col style="width:7%"><col style="width:8%"><col style="width:8%"><col style="width:42px">
    </colgroup>`;
    const HEAD_SUA = `<thead><tr>
      <th>Mã cây</th><th>Loại vải *</th><th>Màu *</th><th>Ảnh</th><th>Khổ vải</th><th>GSM</th><th>KG nhập</th><th>Số mét</th><th>Đơn giá</th><th title="Chỉ cộng vào GIÁ THÀNH sản phẩm, KHÔNG vào công nợ nhà cung cấp. Bỏ trống thì lấy đơn giá đã khai ở Danh mục nhà cung cấp.">Phí VC</th><th></th>
    </tr></thead>`;
    function rowTemplate(line) {
      rowCount++;
      const idx = rowCount;
      const locked = !!(line && line.CoPhatSinh);
      const cayId = line ? line.CayID : '';
      const maCay = line ? line.MaCay : '';
      return `<tr data-row data-idx="${idx}" data-cayid="${cayId}" data-macay="${escapeHtml(maCay)}">
        <td>${maCay ? `<input value="${escapeHtml(maCay)}" readonly title="Mã cây không đổi được">` : '<span style="font-size:12px;color:#5f6368;">Cây mới</span>'}</td>
        ${/* v6.59: PHẢI CÓ option rỗng. opt() không tự sinh option rỗng, nên nếu LoaiVaiID/MauSacID
             đã lưu KHÔNG còn trong danh mục (loại vải bị xóa hoặc gộp — xem utils/doi_ma_loai_vai.js)
             thì <select> rơi về mục ĐẦU TIÊN. Bấm Lưu là đổi im lặng loại vải/màu của dòng đó, không
             báo gì. Có option rỗng + `required` thì trình duyệt chặn ngay và người dùng thấy ô trống
             để tự chọn lại. */''}
        <td><select class="r-loai" ${locked ? 'disabled' : ''} required><option value="">-- chọn loại vải --</option>${opt(dm.loaiVai, 'LoaiVaiID', 'TenLoaiVai', line ? line.LoaiVaiID : '')}</select></td>
        <td><select class="r-mau" ${locked ? 'disabled' : ''} required><option value="">-- chọn màu --</option>${opt(dm.mauSac, 'MauSacID', 'TenMau', line ? line.MauSacID : '')}</select></td>
        ${oAnhCayHtml(line ? line.AnhCay : '')}
        <td class="col-so"><input class="r-kho" type="number" step="0.01" value="${line && line.KhoVaiThucTe != null ? line.KhoVaiThucTe : ''}"></td>
        <td class="col-so"><input class="r-gsm" type="number" step="0.01" value="${line && line.GSM != null ? line.GSM : ''}"></td>
        ${/* v5.89: KG KHÔNG bắt buộc nữa — nhập theo KG hoặc theo MÉT hoặc cả hai (kiểm tra khi Lưu). */''}
        <td class="col-so"><input class="r-kg" type="number" step="0.01" min="${locked ? line.DaXuat : 0}" value="${line ? line.KGNhap : ''}"${locked ? ` title="Không giảm dưới số đã dùng: ${fmtNumber(line.DaXuat)}"` : ''}></td>
        <td class="col-so"><input class="r-met" type="number" step="0.01" min="0" value="${line && line.SoMet != null ? line.SoMet : ''}"></td>
        <td class="col-so col-gia"><input class="r-gia" type="number" step="0.01" min="0" value="${line && line.DonGiaNhap != null ? line.DonGiaNhap : ''}"></td>
        ${/* v9.36: PHẢI điền sẵn giá trị cũ. Để trống là mỗi lần sửa phiếu phí bị coi như "không khai"
             rồi ghi đè bằng đơn giá của NCC — đổi giá thành của cây đã nhập mà không ai bấm gì. */''}
        <td class="col-so col-gia"><input class="r-phivc" type="number" step="0.01" min="0" value="${line && line.PhiVanChuyenDonGia != null ? line.PhiVanChuyenDonGia : ''}" placeholder="theo NCC"></td>
        <td class="col-nut"><button type="button" class="btn small danger r-remove" ${locked ? 'disabled title="Đã phát sinh giao dịch khác, không xóa được dòng này"' : ''}>X</button></td>
      </tr>`;
    }
    const html = `
      <h3>Sửa phiếu nhập #${row.PhieuNhapID}</h3>
      <p style="font-size:13px;color:#5f6368;margin-top:-6px;">Dòng có khóa (🔒) là cây đã phát sinh xuất kho/giao vải sản xuất/kiểm kê - chỉ sửa được KG nhập (không giảm dưới số đã dùng), khổ vải, GSM, đơn giá; không đổi được loại vải/màu hay xóa dòng đó.</p>
      <form id="nEditForm">
        <div class="form-grid">
          <div class="form-row"><label>Ngày nhập *</label><input type="date" name="ngayNhap" value="${new Date(row.NgayNhap).toISOString().slice(0, 10)}" required></div>
          <div class="form-row"><label>Nhà cung cấp</label><select name="nccId"><option value="">-- Không có (tồn đầu kỳ / nhập khác — không vào công nợ) --</option>${opt(dm.nhaCungCap, 'NCC_ID', 'TenNCC', row.NCC_ID)}</select>
            ${/* v10.80: nói rõ cước đang lấy theo NCC nào, bao nhiêu, hay vì sao không áp được.
                 ⚠️ Form SỬA: chỉ điền vào ô TRỐNG — phí của cây đã nhập là BẢN CHỤP, không đè. */''}
            <div class="empty-hint" id="phivcGhiChu" style="text-align:left;margin-top:2px;"></div></div>
          <div class="form-row"><label>Số hóa đơn</label><input name="soHoaDon" value="${escapeHtml(row.SoHoaDon || '')}"></div>
          <div class="form-row"><label>Ngày hóa đơn</label><input type="date" name="ngayHoaDon" value="${row.NgayHoaDon ? new Date(row.NgayHoaDon).toISOString().slice(0, 10) : ''}"></div>
          ${oDonViTinhGiaHtml(row.DonViTinhGia)}
          <div class="form-row"><label>Ghi chú</label><input name="ghiChu" value="${escapeHtml(row.GhiChu || '')}"></div>
        </div>
        <div class="lap-wrap"><table class="lap-table">${COLS_SUA}${HEAD_SUA}
          <tbody id="rollRows">${lines.map(rowTemplate).join('') || rowTemplate(null)}</tbody></table></div>
        <button type="button" class="btn small secondary" id="btnAddRoll">+ Thêm cây vải</button>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Lưu</button>
        </div>
      </form>`;
    const modal = openModal(html);
    function wireRemove() {
      modal.querySelectorAll('.r-remove').forEach(btn => btn.onclick = () => {
        if (modal.querySelectorAll('#rollRows > [data-row]').length > 1) btn.closest('[data-row]').remove();
        else toast('Phiếu phải còn ít nhất 1 dòng.', 'error');
      });
      wireAnhCayRows(modal.querySelector('#rollRows'));   // v8.96
    }
    wireRemove();
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    modal.querySelector('#btnAddRoll').addEventListener('click', () => {
      modal.querySelector('#rollRows').insertAdjacentHTML('beforeend', rowTemplate(null));
      wireRemove();
      dienPhiVCTheoNCC(modal);   // v10.80: dòng mới cũng được điền sẵn phí theo NCC
      focusODauDong(modal.querySelector('#rollRows > [data-row]:last-child'));   // v5.80
    });
    /* v10.80 — đổi NCC hoặc đổi "Đơn giá tính theo" là đổi đơn giá phí áp được (luật lệch đơn vị). */
    ['[name="nccId"]', '[name="donViTinhGia"]'].forEach(s => {
      const o = modal.querySelector(s); if (o) o.addEventListener('change', () => dienPhiVCTheoNCC(modal));
    });
    dienPhiVCTheoNCC(modal);
    modal.querySelector('#nEditForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      /* v8.96: upload ảnh TRƯỚC khi gom dòng — hỏng thì dừng, phiếu chưa bị đụng. */
      try { await uploadAnhCayRows(modal.querySelector('#rollRows')); }
      catch (err) { toast('Tải ảnh lên thất bại: ' + err.message, 'error'); return; }
      const editLines = Array.from(modal.querySelectorAll('#rollRows > [data-row]')).map(r => ({
        cayId: r.dataset.cayid || null, maCay: r.dataset.macay || null,
        loaiVaiId: r.querySelector('.r-loai').value, mauSacId: r.querySelector('.r-mau').value,
        khoVaiThucTe: r.querySelector('.r-kho').value || null, gsm: r.querySelector('.r-gsm').value || null,
        kgNhap: r.querySelector('.r-kg').value, soMet: r.querySelector('.r-met').value || null, donGiaNhap: r.querySelector('.r-gia').value || null,
        // v9.36: gửi NGUYÊN giá trị ô (kể cả '' và '0'). `|| null` ở đây sẽ biến số 0 thành null —
        // mà 0 là "cố ý không có cước", khác hẳn "bỏ trống để lấy theo NCC".
        phiVanChuyenDonGia: r.querySelector('.r-phivc').value,
        anhCay: (r.querySelector('.r-anh') || {}).value || ''   // v8.96: '' = cố ý xóa ảnh (backend: không gửi khóa thì mới giữ)
      }));
      if (canhBaoThieuSoLuong(editLines, 'kgNhap', 'soMet', 'KG nhập')) return;   // v5.89
      try {
        const kq = await apiPut('/api/khovai/nhap/' + row.PhieuNhapID, {
          ngayNhap: fd.get('ngayNhap'), nccId: fd.get('nccId') || null, soHoaDon: fd.get('soHoaDon'),
          ngayHoaDon: fd.get('ngayHoaDon') || null, ghiChu: fd.get('ghiChu'),
          donViTinhGia: fd.get('donViTinhGia') || 'Kg',   // v7.62: đổi ô này là đổi luôn số nợ NCC của phiếu

          lines: editLines
        });
        closeModal(); toast('Đã lưu.', 'success');
        if (kq && kq.phiVCLyDo) toast('Phí vận chuyển: ' + kq.phiVCLyDo, 'error');   // v9.36
        render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  function openNhapCreateModal() {
    if (!dm.loaiVai.length || !dm.mauSac.length) {
      toast('Vui lòng khai báo danh mục Loại vải và Màu sắc trước (phân hệ Danh mục).', 'error');
      return;
    }
    let rowCount = 0;
    /* v5.80: BẢNG THẬT — 1 hàng tiêu đề + các dòng chỉ có ô nhập. Bề rộng cột do <colgroup> quyết
       định: Loại vải + Màu rộng nhất (tên dài), các cột SỐ hẹp. */
    // v8.96: + cột Ảnh. v9.36: + cột Phí VC (10 cột).
    // 🔴 Số <col> PHẢI bằng số <th> của HEAD_NHAP — xem ghi chú ở COLS_SUA.
    const COLS_NHAP = `<colgroup>
      <col style="width:22%"><col style="width:22%"><col style="width:96px"><col style="width:8%"><col style="width:7%">
      <col style="width:9%"><col style="width:8%"><col style="width:9%"><col style="width:9%"><col style="width:42px">
    </colgroup>`;
    const HEAD_NHAP = `<thead><tr>
      <th>Loại vải *</th><th>Màu *</th><th>Ảnh</th><th>Khổ vải</th><th>GSM</th><th>KG nhập</th><th>Số mét</th><th>Đơn giá</th><th title="Chỉ cộng vào GIÁ THÀNH sản phẩm, KHÔNG vào công nợ nhà cung cấp. Bỏ trống thì lấy đơn giá đã khai ở Danh mục nhà cung cấp.">Phí VC</th><th></th>
    </tr></thead>`;
    function rowTemplate() {
      rowCount++;
      const idx = rowCount;
      // v5.78: KHÔNG còn ô "Mã cây (QR)" — mã cây do hệ thống tự sinh khi lưu.
      return `<tr data-row data-idx="${idx}">
        <td><select class="r-loai" required>${opt(dm.loaiVai, 'LoaiVaiID', 'TenLoaiVai')}</select></td>
        <td><select class="r-mau" required>${opt(dm.mauSac, 'MauSacID', 'TenMau')}</select></td>
        ${oAnhCayHtml('')}
        <td class="col-so"><input class="r-kho" type="number" step="0.01"></td>
        <td class="col-so"><input class="r-gsm" type="number" step="0.01"></td>
        ${/* v5.89: KG KHÔNG bắt buộc — có thể nhập theo KG, theo MÉT, hoặc cả hai (kiểm tra khi Lưu). */''}
        <td class="col-so"><input class="r-kg" type="number" step="0.01" min="0"></td>
        <td class="col-so"><input class="r-met" type="number" step="0.01" min="0"></td>
        <td class="col-so col-gia"><input class="r-gia" type="number" step="0.01" min="0"></td>
        ${/* v9.36: bỏ trống = lấy đơn giá vận chuyển đã khai ở Danh mục NCC (chỉ khi ĐƠN VỊ khớp
             "Đơn giá tính theo" của phiếu). Gõ 0 = cố ý không có cước, backend tôn trọng số 0. */''}
        <td class="col-so col-gia"><input class="r-phivc" type="number" step="0.01" min="0" placeholder="theo NCC"></td>
        <td class="col-nut"><button type="button" class="btn small danger r-remove" title="Xóa dòng">X</button></td>
      </tr>`;
    }
    const modal = openModal(`
      <h3>Tạo phiếu nhập kho vải (nhiều cây 1 lần)</h3>
      <p style="font-size:13px;color:#5f6368;margin-top:-6px;">Chọn Loại vải + Màu — hệ thống tự tìm hoặc tự tạo mã vải tương ứng, không cần nhớ mã. Mã cây do hệ thống tự sinh khi lưu.</p>
      <form id="nForm">
        <div class="form-grid">
          <div class="form-row"><label>Ngày nhập *</label><input type="date" name="ngayNhap" value="${homNayISO()}" required></div>
          ${/* v9.66: nói rõ "để trống = không công nợ" — kế toán từng tạo NCC giả "Nhập tồn kho vải đầu kỳ" để có chỗ chọn, thành nợ NCC đó. */''}
          <div class="form-row"><label>Nhà cung cấp</label><select name="nccId"><option value="">-- Không có (tồn đầu kỳ / nhập khác — không vào công nợ) --</option>${opt(dm.nhaCungCap, 'NCC_ID', 'TenNCC')}</select>
            ${/* v10.80: nói rõ cước đang lấy theo NCC nào, bao nhiêu, hay vì sao không áp được. */''}
            <div class="empty-hint" id="phivcGhiChu" style="text-align:left;margin-top:2px;"></div></div>
          <div class="form-row"><label>Số hóa đơn</label><input name="soHoaDon"></div>
          <div class="form-row"><label>Ngày hóa đơn</label><input type="date" name="ngayHoaDon"></div>
          ${oDonViTinhGiaHtml(null)}
          <div class="form-row"><label>Ghi chú</label><input name="ghiChu"></div>
        </div>
        <div class="lap-wrap"><table class="lap-table">${COLS_NHAP}${HEAD_NHAP}
          <tbody id="rollRows">${rowTemplate()}</tbody></table></div>
        <button type="button" class="btn small secondary" id="btnAddRoll">+ Thêm cây vải</button>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancelNhap">Hủy</button>
          <button type="submit" class="btn">Lưu nhập kho</button>
        </div>
      </form>`);

    function wireRemove() {
      modal.querySelectorAll('.r-remove').forEach(btn => btn.onclick = () => {
        if (modal.querySelectorAll('#rollRows > [data-row]').length > 1) btn.closest('[data-row]').remove();
      });
      wireAnhCayRows(modal.querySelector('#rollRows'));   // v8.96
    }
    wireRemove();

    /* v5.78: ĐÃ BỎ toàn bộ phần "nhập kho bằng quét QR" (thêm ở v5.70–v5.73) theo yêu cầu — mã cây
       trở lại CHỈ do hệ thống tự sinh. Quét QR để TRA CỨU cây vẫn còn ở tab "Tồn theo cây" và ở 2
       form Xuất kho (dùng maCayTuQR/timCayTheoMa ở cấp module, KHÔNG xoá mấy hàm đó).
       Route backend `/api/khovai/tracuu-macay` và khả năng nhận `roll.maCay` ở POST /nhap vẫn giữ
       (không còn ai gọi từ form này, nhưng là lớp chặn trùng mã cây — vô hại). */

    // v5.3 (muc 3): luu nhap dang do vao localStorage - khoi phuc lai neu tat/bat lai trinh duyet
    // truoc khi bam Luu (xem saveDraft/loadDraft/clearDraft trong common.js).
    const DRAFT_KEY = 'khovai_nhap';
    function collectDraftNhap() {
      const fd = new FormData(modal.querySelector('#nForm'));
      const rolls = Array.from(modal.querySelectorAll('#rollRows > [data-row]')).map(r => ({
        loaiVaiId: r.querySelector('.r-loai').value, mauSacId: r.querySelector('.r-mau').value,
        khoVaiThucTe: r.querySelector('.r-kho').value, gsm: r.querySelector('.r-gsm').value,
        kgNhap: r.querySelector('.r-kg').value, soMet: r.querySelector('.r-met').value, donGiaNhap: r.querySelector('.r-gia').value,
        phiVanChuyenDonGia: r.querySelector('.r-phivc').value,   // v9.36
        anhCay: (r.querySelector('.r-anh') || {}).value || ''   // v8.96: chỉ URL đã upload; file đang chọn không lưu nháp được
      }));
      return { ngayNhap: fd.get('ngayNhap'), nccId: fd.get('nccId'), soHoaDon: fd.get('soHoaDon'), ngayHoaDon: fd.get('ngayHoaDon'), ghiChu: fd.get('ghiChu'),
        donViTinhGia: fd.get('donViTinhGia') || 'Kg', rolls };
    }
    modal.querySelector('#nForm').addEventListener('input', () => saveDraft(DRAFT_KEY, collectDraftNhap()));

    const draft = loadDraft(DRAFT_KEY);
    if (draft && Array.isArray(draft.rolls) && draft.rolls.length) {
      modal.querySelector('[name="nccId"]').value = draft.nccId || '';
      modal.querySelector('[name="soHoaDon"]').value = draft.soHoaDon || '';
      modal.querySelector('[name="ngayHoaDon"]').value = draft.ngayHoaDon || '';
      modal.querySelector('[name="ghiChu"]').value = draft.ghiChu || '';
      /* v7.62: khôi phục cả ô "Đơn giá tính theo" — bỏ sót thì bản nháp của phiếu mua theo mét mở
         lại thành Kg, lưu xong ra tiền 0 mà không ai để ý. */
      const oDvt = modal.querySelector('[name="donViTinhGia"]');
      if (oDvt) oDvt.value = draft.donViTinhGia || 'Kg';
      modal.querySelector('#rollRows').innerHTML = draft.rolls.map(() => rowTemplate()).join('');
      modal.querySelectorAll('#rollRows > [data-row]').forEach((r, i) => {
        const d = draft.rolls[i];
        r.querySelector('.r-loai').value = d.loaiVaiId || '';
        r.querySelector('.r-mau').value = d.mauSacId || '';
        r.querySelector('.r-kho').value = d.khoVaiThucTe || '';
        r.querySelector('.r-gsm').value = d.gsm || '';
        r.querySelector('.r-kg').value = d.kgNhap || '';
        r.querySelector('.r-met').value = d.soMet || '';
        r.querySelector('.r-gia').value = d.donGiaNhap || '';
        r.querySelector('.r-phivc').value = d.phiVanChuyenDonGia == null ? '' : d.phiVanChuyenDonGia;   // v9.36
        if (d.anhCay) {   // v8.96
          r.querySelector('.r-anh').value = d.anhCay;
          r.querySelector('.r-anh-xem').innerHTML = anhMauThuNhoHtml(d.anhCay, 32);
          r.querySelector('.r-anh-bo').style.display = '';
        }
      });
      wireRemove();
      toast('Đã khôi phục dữ liệu nhập kho đang dở từ lần trước (chưa lưu).', 'success');
    }

    modal.querySelector('#btnCancelNhap').addEventListener('click', () => { clearDraft(DRAFT_KEY); closeModal(); });
    modal.querySelector('#btnAddRoll').addEventListener('click', () => {
      modal.querySelector('#rollRows').insertAdjacentHTML('beforeend', rowTemplate());
      wireRemove();
      dienPhiVCTheoNCC(modal);   // v10.80: dòng mới cũng được điền sẵn phí theo NCC
      // v5.80: con trỏ nhảy vào ô ĐẦU TIÊN (Loại vải) của dòng mới — không phải bấm chuột lại.
      focusODauDong(modal.querySelector('#rollRows > [data-row]:last-child'));
    });
    /* v10.80 — đổi NCC hoặc đổi "Đơn giá tính theo" là đổi đơn giá phí áp được (luật lệch đơn vị).
       Gọi một lần ngay khi mở form, SAU khi đã khôi phục bản nháp — ô nháp đã có số thì không bị đè. */
    ['[name="nccId"]', '[name="donViTinhGia"]'].forEach(s => {
      const o = modal.querySelector(s); if (o) o.addEventListener('change', () => dienPhiVCTheoNCC(modal));
    });
    dienPhiVCTheoNCC(modal);

    modal.querySelector('#nForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      // v5.82 FIX: từ v5.80 mỗi cây vải là 1 <tr data-row>, KHÔNG còn <div>. Chỗ này còn sót
      // '#rollRows > div' nên gom được 0 dòng -> gửi rolls=[] -> backend trả
      // "Thiếu ngày nhập hoặc danh sách cây vải." dù form đã điền đủ.
      /* v8.96: upload ảnh TRƯỚC — hỏng thì dừng, chưa tạo phiếu. */
      try { await uploadAnhCayRows(modal.querySelector('#rollRows')); }
      catch (err) { toast('Tải ảnh lên thất bại: ' + err.message, 'error'); return; }
      const rolls = Array.from(modal.querySelectorAll('#rollRows > [data-row]')).map(r => ({
        // v5.78: không gửi maCay nữa -> backend tự sinh mã như trước v5.70.
        loaiVaiId: r.querySelector('.r-loai').value, mauSacId: r.querySelector('.r-mau').value,
        khoVaiThucTe: r.querySelector('.r-kho').value || null,
        gsm: r.querySelector('.r-gsm').value || null, kgNhap: r.querySelector('.r-kg').value,
        soMet: r.querySelector('.r-met').value || null,
        donGiaNhap: r.querySelector('.r-gia').value || null,
        phiVanChuyenDonGia: r.querySelector('.r-phivc').value,   // v9.36: gửi nguyên ô, KHÔNG `|| null`
        anhCay: (r.querySelector('.r-anh') || {}).value || null   // v8.96
      }));
      if (canhBaoThieuSoLuong(rolls, 'kgNhap', 'soMet', 'KG nhập')) return;   // v5.89
      try {
        const res = await apiPost('/api/khovai/nhap', { ngayNhap: fd.get('ngayNhap'), nccId: fd.get('nccId') || null, soHoaDon: fd.get('soHoaDon'), ngayHoaDon: fd.get('ngayHoaDon') || null, ghiChu: fd.get('ghiChu'),
          donViTinhGia: fd.get('donViTinhGia') || 'Kg',   // v7.62: quyết định tiền của phiếu VÀ số ghi nợ NCC
          rolls });
        clearDraft(DRAFT_KEY);
        toast('Đã nhập kho.', 'success');
        // v9.36: không tự áp được phí của NCC (lệch đơn vị / NCC chưa khai) thì PHẢI nói ra —
        // im lặng là người dùng tưởng đã có phí mà cây thật ra = 0, giá thành thiếu cước.
        if (res && res.data && res.data.phiVCLyDo) toast('Phí vận chuyển: ' + res.data.phiVCLyDo, 'error');
        closeModal();
        await render(container, currentUser); // ve lai danh sach phieu
        openNhapDetailModal(res.data.phieuNhapId); // mo luon phieu vua tao de xem/in
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // v5.0: tab Xuat kho gio la MAN HINH DANH SACH cac phieu da tao (xem/in/sua/xoa theo quyen), nut
  // "+ Tao phieu" mo form nhieu cay nhu truoc nhung trong 1 modal.
  async function renderXuat(perm) {
    const body = document.getElementById('kvBody');
    const rows = await apiGet('/api/khovai/xuat').then(r => r.data);
    body.innerHTML = `
      ${/* v9.01: ô tìm ký tự bất kỳ (xem ghi chú ở renderNhap). */''}
      <div class="toolbar">${searchBoxHtml('kvXuatTim', '🔍 Gõ để tìm trong bảng (số phiếu, mã đơn/lệnh, người nhận, người tạo...)')}<span id="kvXuatTimInfo" class="empty-hint" style="padding:0;"></span>${perm.canEdit ? '<button class="btn" id="btnAddXuat" style="margin-left:auto;">+ Tạo phiếu xuất kho</button>' : ''}</div>
      <table><thead><tr><th>Số phiếu</th><th>Ngày xuất</th><th>Mã đơn</th><th>Người nhận</th><th>Số cây</th><th>Tổng KG</th><th>Tổng mét</th><th>Người tạo</th><th style="width:190px">Thao tác</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        ${/* v6.57: XK- -> XKV- (Xuất Kho Vải). */''}
        <td>XKV-${String(r.PhieuXuatID).padStart(5, '0')}</td>
        <td>${fmtDate(r.NgayXuat)}</td><td>${escapeHtml(r.MaDH || r.MaDon)}</td><td>${escapeHtml(r.NguoiNhan)}</td>
        <td>${r.SoLuongCay}</td><td>${fmtNumber(r.TongKGXuat)}</td><td>${fmtNumber(r.TongMet)}</td><td>${escapeHtml(r.NguoiTao)}</td>
        <td data-notim>
          <button type="button" class="btn small secondary act-view" data-id="${r.PhieuXuatID}">Xem/In</button>
          ${perm.canEdit ? `<button type="button" class="btn small secondary act-edit" data-id="${r.PhieuXuatID}">Sửa</button>` : ''}
          ${perm.canDelete ? `<button type="button" class="btn small danger act-del" data-id="${r.PhieuXuatID}">Xóa</button>` : ''}
        </td></tr>`).join('') || '<tr><td colspan="9" class="empty-hint">Chưa có phiếu xuất kho nào</td></tr>'}</tbody></table>`;

    if (perm.canEdit) document.getElementById('btnAddXuat').addEventListener('click', () => openXuatCreateModal());
    wireTableSearch(body, 'kvXuatTim', { infoId: 'kvXuatTimInfo' });   // v9.01
    body.querySelectorAll('.act-view').forEach(btn => btn.addEventListener('click', () => openXuatDetailModal(btn.dataset.id)));
    ganBamDongXemChiTiet(body);   // v6.66.1: bấm cả dòng cũng mở chi tiết
    body.querySelectorAll('.act-edit').forEach(btn => btn.addEventListener('click', () => {
      const row = rows.find(r => String(r.PhieuXuatID) === btn.dataset.id);
      openXuatEditModal(row);
    }));
    body.querySelectorAll('.act-del').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Xóa phiếu xuất này? KG đã xuất trên các cây liên quan sẽ được hoàn lại vào tồn kho.')) return;
      try { await apiDelete('/api/khovai/xuat/' + btn.dataset.id); toast('Đã xóa.', 'success'); render(container, currentUser); }
      catch (err) { toast(err.message, 'error'); }
    }));

    // Cay vai duoc chi dinh san tu tab "Ton theo cay" (nut "Xuat kho") - neu co, mo luon modal tao
    // phieu voi cay do da chon san (giu nguyen trai nghiem cu, du tab Xuat kho gio la man hinh list).
    if (pendingXuatCayId) {
      const cayId = pendingXuatCayId;
      pendingXuatCayId = null;
      if (perm.canEdit) openXuatCreateModal(cayId);
    }
  }

  // v5.4: rebuild dung theo mau_phieu.docx - cot bang them "SL theo chi dinh" (r.SLTheoChiDinh, xem
  // backend GET /xuat/:id) va cot "Ghi chu" (de TRONG - phieu giay danh cho ghi chu tay sau khi in,
  // khong co truong luu rieng trong CSDL), 4 vai ky: Nguoi lap, Bo phan cat, NV chi dinh NPL, Thu kho.
  /* ================================================================================================
     v7.49 — KHỐI "TRẢ NHÀ CUNG CẤP" trên phiếu xuất kho vải (bản in + popup xem).
     Chỉ hiện khi phiếu có tích "Trả nhà cung cấp". Hai dòng:
         Trả nhà cung cấp : <tên NCC>
         Theo phiếu nhập  : NKV-00012 (12/08/2026) · NKV-00015 (20/08/2026)
     Từ v7.48 một phiếu trả GỘP ĐƯỢC cây của NHIỀU phiếu nhập, nên phải liệt kê TẤT CẢ phiếu nhập có
     mặt trong phiếu (gộp trùng, giữ thứ tự xuất hiện) — ghi một phiếu là bản in nói sai.
     Dùng CHUNG cho bản in và popup xem: hai bản riêng thì sớm muộn lệch nhau.
     ================================================================================================ */
  /* v7.50: MỘT chỗ dựng nhãn phiếu nhập của MỘT dòng — dùng cho cả cột Ghi chú từng cây (bản in) và
     dòng tóm tắt trên đầu phiếu (popup xem). Hai chỗ định dạng riêng thì sớm muộn lệch nhau. */
  /* `kemHoaDon = false` khi bảng ĐÃ CÓ cột "Số HĐ NCC" riêng (bản in phiếu trả, v7.51) — nhắc lại số
     hóa đơn trong ô Ghi chú là lặp. Dòng tóm tắt ở popup xem thì truyền true (không có cột nào). */
  function nhanPhieuNhapCuaDong(r, kemHoaDon) {
    if (!r || r.PhieuNhapID == null) return '';
    const so = 'NKV-' + String(r.PhieuNhapID).padStart(5, '0');
    const ngay = r.NgayPhieuNhap ? fmtDate(r.NgayPhieuNhap) : '';
    const hd = (kemHoaDon !== false && r.SoHoaDonNhap) ? ` HĐ ${r.SoHoaDonNhap}` : '';
    return so + (ngay ? ` (${ngay}${hd})` : (hd ? ` (${hd.trim()})` : ''));
  }
  function dsPhieuNhapCuaPhieuXuat(lines) {
    const map = new Map();   // PhieuNhapID -> nhãn (Map giữ đúng thứ tự chèn)
    (lines || []).forEach(r => {
      if (r.PhieuNhapID == null || map.has(r.PhieuNhapID)) return;
      map.set(r.PhieuNhapID, nhanPhieuNhapCuaDong(r));
    });
    return [...map.values()];
  }
  function laTraNCC(header) {
    // Cột LaTraNCC có từ migration v6.66; phiếu cũ / CSDL chưa chạy migration -> coi như không phải.
    return !!header && (header.LaTraNCC === true || Number(header.LaTraNCC) === 1);
  }
  /* v8.91: ĐƠN GIÁ và TIỀN của MỘT dòng trả NCC — một bản duy nhất cho popup xem và bản in.
     Phải là ẢNH PHẢN CHIẾU của biểu thức SQL mà công nợ dùng (backend/utils/tienVaiNhap.js ·
     bieuThucTienTraVai): COALESCE(DonGiaTra, DonGiaNhap). Viết riêng ở hai chỗ thì sớm muộn một
     chỗ quên DonGiaTra và tờ phiếu in ra một giá, sổ công nợ ghi một giá khác. */
  function giaTraCuaDong(r) {
    if (!r) return 0;
    const dg = (r.DonGiaTra != null && r.DonGiaTra !== '') ? Number(r.DonGiaTra) : null;
    if (dg != null && isFinite(dg) && dg > 0) return dg;
    return Number(r.DonGiaNhap) || 0;
  }
  function tienTraCuaDong(r) {
    return (Number(r && r.KGXuat) || 0) * giaTraCuaDong(r);
  }
  /* `keDanhSach` = có in dòng tóm tắt "Theo phiếu nhập: ..." hay không.
     BẢN IN truyền false: mỗi dòng hàng đã mang phiếu nhập của CHÍNH cây đó ở cột Ghi chú (v7.50, theo
     yêu cầu), in lại danh sách gộp ở đầu phiếu là nói hai lần cùng một thứ trên tờ giấy chật.
     POPUP XEM truyền true: bảng trên màn hình KHÔNG có cột Ghi chú, nên vẫn cần dòng tóm tắt. */
  function khoiTraNCCHtml(header, lines, keDanhSach) {
    if (!laTraNCC(header)) return '';
    const ds = keDanhSach === false ? [] : dsPhieuNhapCuaPhieuXuat(lines);
    return `
      <p class="p-meta"><b>Trả nhà cung cấp:</b> ${escapeHtml(header.TenNCC || '(chưa khai nhà cung cấp)')}</p>
      ${ds.length ? `<p class="p-meta"><b>Theo phiếu nhập:</b> ${escapeHtml(ds.join(' · '))}</p>` : ''}`;
  }

  function printPhieuXuatFromData(header, lines) {
    // v5.7: them Anh san pham (header.AnhSanPham - backend da bo sung join, xem GET /xuat/:id trong
    // khovai.js) - yeu cau v5.7 "thêm Ảnh sản phẩm vào các bản in".
    const anhSpHtml = header.AnhSanPham ? `<img src="${escapeHtml(header.AnhSanPham)}" style="width:80px;height:80px;object-fit:cover;border-radius:4px;float:right;">` : '';
    printHtml('Phiếu xuất kho vải', `
      ${phieuHeaderHtml('PHIẾU XUẤT KHO VẢI', header.NgayXuat, header.PhieuXuatID)}
      ${anhSpHtml}
      ${/* v5.94: + Mã rập (gộp từ sơ đồ của đơn hàng gắn kèm) trên bản in */''}
      ${khoiTraNCCHtml(header, lines, false)}
      ${/* Phiếu trả NCC thường KHÔNG gắn đơn hàng — dòng "Đơn hàng" trống thì bỏ hẳn cho gọn. */''}
      ${(header.MaDH || header.MaDon || header.MaRap || header.TenSanPham)
        ? `<p class="p-meta"><b>Đơn hàng:</b> ${escapeHtml(header.MaDH || header.MaDon || '')}${header.MaRap ? ` &nbsp; <b>Mã rập:</b> ${escapeHtml(header.MaRap)}` : ''}${header.TenSanPham ? ` &nbsp; <b>Tên SP:</b> ${escapeHtml(header.TenSanPham)}` : ''}</p>` : ''}
      ${header.Chuyen ? `<p class="p-meta"><b>Chuyền:</b> ${escapeHtml(header.Chuyen)}</p>` : ''}
      ${header.NguoiNhan ? `<p class="p-meta"><b>Người nhận:</b> ${escapeHtml(header.NguoiNhan)}</p>` : ''}
      ${header.MucDich ? `<p class="p-meta"><b>Mục đích:</b> ${escapeHtml(header.MucDich)}</p>` : ''}
      ${header.GhiChu ? `<p class="p-meta"><b>Ghi chú:</b> ${escapeHtml(header.GhiChu)}</p>` : ''}
      ${/* ==========================================================================================
             v7.51 — BẢNG CÓ HAI DẠNG, vì đây thực chất là HAI CHỨNG TỪ khác nhau:
               · Xuất cho SẢN XUẤT : ... | Kg chỉ định | SL xuất | Số mét | Ghi chú
                 "Kg chỉ định" là số bộ phận cắt đối chiếu với SL xuất thực tế -> GIỮ.
               · TRẢ NHÀ CUNG CẤP  : ... | SL xuất | Số mét | Đơn giá | Số HĐ NCC | Ngày HĐ | Ghi chú
                 BỎ "Kg chỉ định" (phiếu trả không gắn đơn hàng nên cột này LUÔN rỗng), thêm 3 cột lấy
                 từ phiếu nhập gốc: VaiCay.DonGiaNhap + PhieuNhapVai.SoHoaDon/NgayHoaDon.
             Cột "SL xuất thực tế" và "Số mét" phải là HAI CỘT CUỐI TRƯỚC phần đuôi, vì dòng TỔNG CỘNG
             (dongTongKgMet) đặt 2 ô tổng ngay sau `soCotTruoc` — đổi thứ tự cột mà quên 2 tham số
             đếm cột là dòng tổng rơi lệch sang cột khác, Excel/giấy không báo gì.
             ========================================================================================== */''}
      ${(() => {
        const laTra = laTraNCC(header);
        /* v8.91: bản in TRẢ NCC bỏ cột "Kiểu" và "Số mét" — Nguyen 2026-10-15: *"trả nhà cung cấp:
           bỏ cột Kiểu, chỉ cần cột Mã cây và Số kg"*. Bản in xuất cho sản xuất GIỮ NGUYÊN cả hai.
           ⚠️ Đổi số cột thì phải đổi cả `dauTT`/`soCotSau` — hai số đó định vị dòng TỔNG CỘNG; lệch
           là dòng tổng rơi nhầm cột, số vẫn ra nên không ai thấy ngay (bài học v8.12). */
        /* Đếm lại cho rõ, đừng sửa bằng cảm tính (v8.94: + cột Ảnh ngay sau Mầu, cả hai dạng):
           TRẢ NCC   : STT · Mã vải · Loại vải · Mầu · Ảnh · Mã cây · Khổ vải || SL xuất || Đơn giá · Số HĐ · Ngày HĐ · Ghi chú
                       => trước = 7, ô tổng = 1 (không có Số mét), sau = 4  ⇒ tổng 12 cột
           XUẤT SX   : STT · Mã vải · Loại vải · Mầu · Ảnh · Kiểu · Mã cây · Khổ vải · Kg chỉ định || SL xuất · Số mét || Ghi chú
                       => trước = 9, ô tổng = 2, sau = 1                     ⇒ tổng 12 cột */
        const soCotTruoc = laTra ? 7 : 9;
        const soCotSau = laTra ? 4 : 1;
        const tieuDe = ['STT', 'Mã vải', 'Loại vải', 'Mầu', 'Ảnh']
          .concat(laTra ? [] : ['Kiểu'])
          .concat(['Mã cây', 'Khổ vải'])
          .concat(laTra ? [] : ['Kg chỉ định'])
          .concat(['SL xuất thực tế'])
          .concat(laTra ? [] : ['Số mét'])
          .concat(laTra ? ['Đơn giá', 'Số HĐ NCC', 'Ngày HĐ'] : [])
          .concat(['Ghi chú']);
        const oDau = (t, i) => `<th${i === 0 ? ' style="width:38px;"' : ''}>${t}</th>`;
        /* v7.50: cột Ghi chú của TỪNG DÒNG mang phiếu nhập của CHÍNH cây đó ("NKV-09136 (17/08/2026)") —
           mỗi cây có thể thuộc một phiếu nhập khác nhau. Phiếu xuất SX để TRỐNG như cũ (ghi tay). */
        const oDong = (r, i) => `<tr>
          <td style="text-align:center;">${i + 1}</td>
          <td>${escapeHtml(r.MaVai)}</td><td>${escapeHtml(r.TenLoaiVai)}</td><td>${escapeHtml(r.TenMau)}</td>
          ${/* v8.94: ảnh màu in 32px — đủ nhận màu, không phá bố cục A4 ngang 12 cột. */''}
          <td style="text-align:center;">${r.AnhMau ? `<img src="${escapeHtml(anhNho(r.AnhMau, 80))}" alt="" style="width:32px;height:32px;object-fit:cover;">` : ''}</td>
          ${laTra ? '' : `<td>${escapeHtml(r.KieuVai || 'Chính')}</td>`}
          <td>${escapeHtml(r.MaCay)}</td>
          <td>${fmtNumber(r.KhoVaiThucTe)}</td>
          ${laTra ? '' : `<td>${r.SLTheoChiDinh != null ? fmtNumber(r.SLTheoChiDinh) : ''}</td>`}
          <td>${fmtNumber(r.KGXuat)}</td>
          ${laTra ? '' : `<td>${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td>`}
          ${/* v8.91: in ĐÚNG đơn giá công nợ dùng — DonGiaTra gõ tay nếu có, không thì giá nhập.
               In một giá mà công nợ ghi giá khác là nguồn cãi nhau với nhà cung cấp. */''}
          ${laTra ? `<td style="text-align:right;">${giaTraCuaDong(r) ? fmtTien(giaTraCuaDong(r)) : ''}</td>
          <td>${escapeHtml(r.SoHoaDonNhap || '')}</td>
          <td>${r.NgayHoaDonNhap ? fmtDate(r.NgayHoaDonNhap) : ''}</td>` : ''}
          <td>${laTra ? escapeHtml(nhanPhieuNhapCuaDong(r, false)) : ''}</td></tr>`;
        return `<table><thead><tr>${tieuDe.map(oDau).join('')}</tr></thead>
          ${/* v5.93: + dòng TỔNG CỘNG (kg xuất thực tế / số mét) ở cuối bảng.
               v8.91: trả NCC không có cột Số mét -> chỉ một ô tổng. */''}
          <tbody>${lines.map(oDong).join('')}
            ${dongTongKgMet(lines, 'KGXuat', 'SoMet', soCotTruoc, soCotSau, !laTra)}</tbody></table>`;
      })()}
      <div class="p-sign"><div><div class="line">Người lập</div></div><div><div class="line">Bộ phận cắt</div></div><div><div class="line">NV chỉ định NPL</div></div><div><div class="line">Thủ kho</div></div></div>`);
  }

  async function openXuatDetailModal(phieuXuatId) {
    const res = await apiGet('/api/khovai/xuat/' + phieuXuatId);
    const { header, lines } = res.data;
    const modal = openModal(`
      <h3>Phiếu xuất kho #${header.PhieuXuatID}</h3>
      <p class="p-meta"><b>Ngày xuất:</b> ${fmtDate(header.NgayXuat)} &nbsp; <b>Mã đơn:</b> ${escapeHtml(header.MaDH || header.MaDon || '')}${header.MaRap ? ` &nbsp; <b>Mã rập:</b> ${escapeHtml(header.MaRap)}` : ''} &nbsp; <b>Chuyền:</b> ${escapeHtml(header.Chuyen || '')}</p>
      <p class="p-meta"><b>Người nhận:</b> ${escapeHtml(header.NguoiNhan || '')} &nbsp; <b>Mục đích:</b> ${escapeHtml(header.MucDich || '')}</p>
      ${/* true: bảng trên màn hình không có cột Ghi chú nên vẫn cần dòng tóm tắt. */''}
      ${khoiTraNCCHtml(header, lines, true)}
      ${header.GhiChu ? `<p class="p-meta"><b>Ghi chú:</b> ${escapeHtml(header.GhiChu)}</p>` : ''}
      ${/* v8.91: popup xem phải cùng bộ cột với BẢN IN. Để lệch thì người dùng mở phiếu trả ra xem
            không thấy Đơn giá đâu (phải bấm In mới thấy) — mà đơn giá mới là thứ quyết định số
            giảm công nợ. Đếm cột: trả NCC 4+1+2 = 7, xuất SX 5+2+0 = 7.
            v8.94: + cột Ảnh sau Màu ⇒ trả NCC 5+1+2 = 8, xuất SX 6+2+0 = 8. */''}
      <table><thead><tr><th style="width:38px;">STT</th>${laTraNCC(header) ? '' : '<th>Kiểu</th>'}<th>Mã cây</th><th>Loại vải</th><th>Màu</th><th style="width:44px;">Ảnh</th><th>KG xuất</th>${laTraNCC(header) ? '<th>Đơn giá</th><th>Thành tiền</th>' : '<th>Số mét</th>'}</tr></thead>
      ${/* v6.13: Mã cây bấm được -> xem lịch sử nhập/xuất của chính cây đó (modal xếp chồng). */''}
      <tbody>${lines.map((r, __i) => `<tr><td style="text-align:center;">${__i + 1}</td>${laTraNCC(header) ? '' : `<td>${escapeHtml(r.KieuVai || 'Chính')}</td>`}<td>${maCayLinkHtml(r)}</td><td>${escapeHtml(r.TenLoaiVai)}</td><td>${escapeHtml(r.TenMau)}</td><td style="text-align:center;">${anhMauThuNhoHtml(r.AnhMau, 36)}</td><td>${fmtNumber(r.KGXuat)}</td>${laTraNCC(header) ? `<td style="text-align:right;">${giaTraCuaDong(r) ? fmtNumber(giaTraCuaDong(r)) : ''}</td><td style="text-align:right;">${tienTraCuaDong(r) ? fmtNumber(Math.round(tienTraCuaDong(r))) : ''}</td>` : `<td>${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td>`}</tr>`).join('')}
        ${/* v8.91: phiếu trả NCC cộng thêm ô TỔNG TIỀN — đây chính là con số mà sổ công nợ NCC ghi
              giảm nợ, có nó ở đây thì mở phiếu ra là đối chiếu được ngay, không phải tính tay.
              Đếm cột dòng tổng (v8.94): 5 (STT→Ảnh) + 1 (KG) + 1 (Đơn giá để trống) + 1 (Tổng tiền)
              = 8, bằng đúng 8 cột tiêu đề. */''}
        ${laTraNCC(header)
          ? `<tr data-tong style="font-weight:700;background:#f1f3f4;">
               <td colspan="5" style="text-align:right;">TỔNG CỘNG</td>
               <td style="text-align:right;">${fmtNumber(Math.round(lines.reduce((t, r) => t + (Number(r.KGXuat) || 0), 0) * 100) / 100)}</td>
               <td></td>
               <td style="text-align:right;">${fmtNumber(Math.round(lines.reduce((t, r) => t + tienTraCuaDong(r), 0)))}</td></tr>`
          : dongTongKgMet(lines, 'KGXuat', 'SoMet', 6, 0)}</tbody></table>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnCloseXuatView">Đóng</button>
        ${coQuyenSuaKhoVai() ? '<button type="button" class="btn secondary" id="btnSuaXuatView">✏️ Sửa phiếu</button>' : ''}
        <button type="button" class="btn" id="btnPrintXuatView">🖨️ In phiếu</button>
      </div>`);
    modal.querySelector('#btnCloseXuatView').addEventListener('click', closeModal);
    wireMaCayLink(modal);   // v6.13
    const bSuaX = modal.querySelector('#btnSuaXuatView');
    if (bSuaX) bSuaX.addEventListener('click', () => openXuatEditModal(header));
    modal.querySelector('#btnPrintXuatView').addEventListener('click', () => printPhieuXuatFromData(header, lines));
  }

  // v5.3 (muc 3): sua DAY DU phieu xuat (truoc chi sua dau phieu). Danh sach cay chon = cay con ton
  // (KGCon>0 noi chung) HOP VOI chinh cac cay dang dung trong phieu nay (tinh lai "con lai NEU BO QUA
  // phieu nay" = KGNhap-OtherXuat, vi vw_TonCayVai da tru ca xuat cua chinh phieu dang sua, se thap
  // hon thuc te neu dung thang so lieu do). Backend se kiem tra lai chinh xac truoc khi ghi.
  async function openXuatEditModal(row) {
    const detailRes = await apiGet('/api/khovai/xuat/' + row.PhieuXuatID);
    /* v8.91: PHIẾU TRẢ NCC thì danh sách cây để chọn phải GIỚI HẠN trong cây của CHÍNH nhà cung cấp
       đó — giống form Tạo đã làm từ v6.66.4. Trước đây form Sửa nạp toàn kho, nên mở một phiếu trả
       ra sửa là có thể thay vào cây của NCC khác: phiếu vẫn mang NCC cũ nên công nợ GIẢM NỢ NHẦM
       nhà cung cấp, mà không màn nào báo gì. Lỗ này có từ v5.3; v8.91 cho gõ đơn giá nên nó đắt hơn.
       Lỗi tải danh sách theo NCC KHÔNG được chặn việc sửa phiếu — lùi về toàn kho như cũ. */
    const nccCuaPhieu = detailRes.data.header && detailRes.data.header.NCC_ID;
    const laTraCuaPhieu = laTraNCC(detailRes.data.header);
    let rollsRes;
    if (laTraCuaPhieu && nccCuaPhieu) {
      try { rollsRes = await apiGet('/api/khovai/ncc/' + nccCuaPhieu + '/cay'); }
      catch (e) { rollsRes = await apiGet('/api/khovai/rolls?available=true'); }
    } else {
      rollsRes = await apiGet('/api/khovai/rolls?available=true');
    }
    /* v8.91: chế độ phiếu đọc từ `header` của API, KHÔNG từ `row` truyền vào — `row` có thể là DÒNG
       DANH SÁCH (bấm nút Sửa ngay ở bảng) và dòng đó không mang cờ `LaTraNCC`. */
    const { lines } = detailRes.data;
    const laTraSua = laTraCuaPhieu;
    const rollMap = {};
    rollsRes.data.forEach(r => { rollMap[r.CayID] = r; });
    lines.forEach(l => {
      // v5.7: giu lai (...existing) cac truong da co tu rollsRes (vd ViTriKho, NgayNhap - xem
      // labelForRoll ben duoi) truoc khi de dong nay GHI DE - truoc day ghi de bang 1 object RUT GON
      // (chi CayID/MaCay/TenLoaiVai/TenMau/KGCon) lam MAT cac truong khac cho NHUNG cay DA CO trong
      // phieu (cay khong con "available" o noi khac van co the da ton tai tu rollsRes truoc do). Neu
      // cay nay KHONG co san trong rollsRes (vd da het o noi khac), existing rong - labelForRoll ben
      // duoi van an toan vi cac truong ViTriKho/NgayNhap la tuy chon (optional chaining ngam qua ||'').
      const existing = rollMap[l.CayID] || {};
      rollMap[l.CayID] = {
        ...existing,
        CayID: l.CayID, MaCay: l.MaCay, TenLoaiVai: l.TenLoaiVai, TenMau: l.TenMau,
        ViTriKho: l.ViTriKho ?? existing.ViTriKho, NgayNhap: l.NgayNhap ?? existing.NgayNhap,
        KGCon: Math.round((Number(l.KGNhap) - Number(l.OtherXuat)) * 100) / 100
      };
    });
    const currentRolls = Object.values(rollMap);
    // v5.7: bo sung Vi tri kho + Ngay nhap vao nhan hien thi - yeu cau v5.7 "ô tìm kiếm mã cây... hiển
    // thị đầy đủ thông tin cây vải".
    // v5.8: danh sach goi y gio la dropdown TU DUNG (.ss-dropdown, xem common.js/style.css) thay cho
    // <datalist> nguyen sinh - hien THAY DAY DU nhan nay (tu xuong dong neu dai, khong con bi trinh
    // duyet tu cat bot chu) dung yeu cau v5.8 "mã cây search dropdown hiển thị đầy đủ thông tin" (xem
    // xuatvai.png). Ham labelForRoll() ban than khong doi.
    function labelForRoll(r) {
      const kho = (r.KhoVai != null && r.KhoVai !== '') ? `, khổ ${fmtNumber(r.KhoVai)}` : '';
      const met = (r.SoMet != null && r.SoMet !== '') ? `, ${fmtNumber(r.SoMet)} m` : '';
      const viTri = r.ViTriKho ? `, vị trí ${r.ViTriKho}` : '';
      const ngay = r.NgayNhap ? `, nhập ${new Date(r.NgayNhap).toLocaleDateString('vi-VN')}` : '';
      return `${r.MaCay} — ${r.TenLoaiVai || ''} ${r.TenMau || ''} — còn ${fmtNumber(r.KGCon)} KG${kho}${met}${viTri}${ngay}`;
    }

    let rowCount = 0;
    // v5.80: bảng thật, cùng bố cục với form Tạo phiếu xuất.
    /* ============================================================================================
       v8.91 — FORM SỬA PHIẾU CŨNG PHẢI ĐỔI BỘ CỘT THEO CHẾ ĐỘ, và quan trọng hơn: PHẢI GỬI ĐƠN GIÁ.

       🔴 Bản nháp đầu của v8.91 chỉ sửa form TẠO phiếu. Hậu quả: lập phiếu trả với giá thỏa thuận
       50.000 (giá nhập 85.000), sau đó chỉ cần mở ra sửa NGÀY XUẤT rồi Lưu là backend nhận
       `donGiaTra = undefined` cho mọi dòng và ghi đè NULL lên giá đã gõ ⇒ công nợ nhảy từ
       KG×50.000 sang KG×85.000. Trên 500 kg là lệch 17,5 triệu, không log, không ai thấy.
       Nay backend chỉ ghi khi CÓ khóa `donGiaTra` (xem routes/khovai.js), còn form này thì gửi.

       Khác form Tạo: chế độ ở đây CỐ ĐỊNH lúc mở (phiếu đã lập rồi, không có checkbox để bật/tắt),
       nên dựng thẳng đúng bộ cột — không cần mẹo ẩn/hiện bằng CSS.
       Kiểu và Số mét ở chế độ trả NCC: GIỮ LẠI dưới dạng input ẩn mang đúng giá trị đang có trong
       CSDL. Bỏ hẳn thì lưu xong `KieuVai` về 'Chính' và `SoMet` về NULL — sửa ngày xuất mà lặng lẽ
       đổi dữ liệu khác là đúng cái bẫy vừa nêu ở trên, chỉ khác là ở cột khác.
       ============================================================================================ */
    const COLS_XUAT_SUA = '';   // bề rộng đặt thẳng lên <th> — xem ghi chú ở form Tạo
    const HEAD_XUAT_SUA = `<thead><tr>
      ${laTraSua ? '' : '<th style="width:11%">Kiểu</th>'}
      <th style="width:${laTraSua ? '55' : '52'}%">Mã cây</th>
      <th style="width:11%">KG xuất</th>
      ${laTraSua ? '<th style="width:14%">Đơn giá</th>' : '<th style="width:11%">Số mét</th>'}
      <th style="width:90px"></th><th style="width:42px"></th>
    </tr></thead>`;
    function rowTemplate(line) {
      rowCount++;
      const idx = rowCount;
      const preselect = line ? line.CayID : null;
      const kieu = line && line.KieuVai === 'Phối' ? 'Phối' : 'Chính';   // v5.31
      const met = (line && line.SoMet != null) ? line.SoMet : '';
      const dg = (line && line.DonGiaTra != null) ? line.DonGiaTra : '';
      return `<tr data-row data-idx="${idx}" data-lineid="${line ? line.ID : ''}">
        ${laTraSua ? '' : `<td><select class="xe-kieu"><option value="Chính"${kieu === 'Chính' ? ' selected' : ''}>Chính</option><option value="Phối"${kieu === 'Phối' ? ' selected' : ''}>Phối</option></select></td>`}
        <td>${searchableSelectHtml('xecay_' + idx, currentRolls, 'CayID', labelForRoll, preselect)}${laTraSua ? `<input type="hidden" class="xe-kieu" value="${kieu}"><input type="hidden" class="xe-met" value="${met}">` : ''}</td>
        ${/* v5.89: KG KHÔNG bắt buộc — xuất theo KG hoặc theo MÉT hoặc cả hai (kiểm tra khi Lưu). */''}
        <td class="col-so"><input class="xe-kg" type="number" step="0.01" min="0" value="${line ? line.KGXuat : ''}"></td>
        ${laTraSua
          ? `<td class="col-so"><input class="xe-dg" type="number" step="0.01" min="1" placeholder="giá nhập" value="${dg}"></td>`
          : `<td class="col-so"><input class="xe-met" type="number" step="0.01" min="0" value="${met}"></td>`}
        <td class="col-nut"><button type="button" class="btn small secondary xe-qr" title="Quét QR chọn cây">📷 QR</button></td>
        <td class="col-nut"><button type="button" class="btn small danger xe-remove" title="Xóa dòng">X</button></td>
      </tr>`;
    }

    /* v5.64: CHO PHÉP GÁN / ĐỔI / GỠ LỆNH SẢN XUẤT ngay trong form Sửa phiếu xuất.
       Trước đây phiếu xuất tự do (không gắn đơn) lỡ tạo rồi thì phải XÓA phiếu và xuất lại mới gắn
       được đơn — nay chọn thẳng ở đây. Danh sách lệnh SX lấy từ QLSX; lỗi tải danh sách KHÔNG được
       chặn việc sửa phiếu (vẫn sửa được các phần khác). */
    // Dùng /api/khovai/orders (KHÔNG dùng /api/qlsx/orders): cùng quyền KHOVAI với màn này — người
    // làm kho vải thường KHÔNG có quyền QLSX, gọi nhầm sẽ bị 403 và danh sách rỗng.
    let dsDonHang = [];
    try { dsDonHang = (await apiGet('/api/khovai/orders')).data || []; } catch (e) { dsDonHang = []; }
    const donHienTai = row.DonHangID != null ? String(row.DonHangID) : '';
    const optDon = ['<option value="">— Không gắn đơn (xuất tự do) —</option>']
      .concat(dsDonHang.map(d => `<option value="${d.DonHangID}"${String(d.DonHangID) === donHienTai ? ' selected' : ''}>${escapeHtml(d.MaDH)}${d.TenSanPham ? ' — ' + escapeHtml(d.TenSanPham) : ''}</option>`))
      .join('');
    // Đơn hiện tại có thể KHÔNG nằm trong danh sách trả về (vd đơn đã hoàn thành/bị lọc) -> thêm thủ công để không bị mất liên kết khi lưu.
    const thieuDonHienTai = donHienTai && !dsDonHang.some(d => String(d.DonHangID) === donHienTai);

    const html = `
      <h3>Sửa phiếu xuất #${row.PhieuXuatID}</h3>
      <p style="font-size:13px;color:#5f6368;margin-top:-6px;">Hệ thống sẽ kiểm tra lại tồn kho trước khi lưu.</p>
      <form id="xEditForm">
        <div class="form-grid">
          <div class="form-row"><label>Ngày xuất *</label><input type="date" name="ngayXuat" value="${new Date(row.NgayXuat).toISOString().slice(0, 10)}" required></div>
          <div class="form-row"><label>Người nhận</label><input name="nguoiNhan" value="${escapeHtml(row.NguoiNhan || '')}"></div>
          <div class="form-row"><label>Ghi chú</label><input name="ghiChu" value="${escapeHtml(row.GhiChu || '')}"></div>
        </div>
        <div class="form-row"><label>Lệnh sản xuất (gắn đơn cho phiếu xuất tự do)</label>
          <select id="xeDonHang">${thieuDonHienTai ? `<option value="${escapeHtml(donHienTai)}" selected>${escapeHtml(row.MaDH || row.MaDon || ('Đơn #' + donHienTai))} (đang gắn)</option>` : ''}${optDon}</select>
          <div style="font-size:11px;color:#5f6368;">Chọn để gắn đơn cho phiếu đã xuất tự do; chọn "Không gắn đơn" để gỡ. Sau khi gắn, các cây vải của phiếu này sẽ hiện ở công đoạn Cắt của đơn đó.</div>
        </div>
        <div class="lap-wrap"><table class="lap-table">${COLS_XUAT_SUA}${HEAD_XUAT_SUA}
          <tbody id="xeRows">${lines.map(rowTemplate).join('') || rowTemplate(null)}</tbody></table></div>
        <button type="button" class="btn small secondary" id="btnAddXe">+ Thêm cây vải</button>
        <button type="button" class="btn small secondary" id="btnQrXe">📷 Quét QR liên tục</button>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Lưu</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);

    function wireRow(rowEl) {
      const idx = rowEl.dataset.idx;
      wireSearchableSelect('xecay_' + idx, currentRolls, 'CayID', labelForRoll);
      rowEl.querySelector('.xe-remove').onclick = () => {
        if (modal.querySelectorAll('#xeRows > [data-row]').length > 1) rowEl.remove();
        else toast('Phiếu phải còn ít nhất 1 dòng.', 'error');
      };
      rowEl.querySelector('.xe-qr').onclick = () => {
        openQrScanner(text => {
          const found = timCayTheoMa(currentRolls, text);   // v5.76
          if (!found) { baoLoiQuetCay(text); return; }
          modal.querySelector('#xecay_' + idx + '_text').value = labelForRoll(found);
          modal.querySelector('#xecay_' + idx + '_val').value = found.CayID;
        });
      };
    }
    modal.querySelectorAll('#xeRows [data-row]').forEach(wireRow);
    modal.querySelector('#btnAddXe').addEventListener('click', () => {
      modal.querySelector('#xeRows').insertAdjacentHTML('beforeend', rowTemplate(null));
      const moi = modal.querySelector('#xeRows [data-row]:last-child');
      wireRow(moi);
      focusODauDong(moi);   // v5.80
    });
    // v5.12 (yeu cau "quét QR liên tục tự thêm cây tìm thấy"): quet lien tuc TU DONG THEM 1 dong moi cho
    // MOI cay tim thay - khac nut "Quét QR" tren tung dong (.xe-qr trong wireRow() o tren, giu nguyen
    // khong doi) CHI dien vao dong DANG co san, dung de sua/dien 1 dong don le. Bo qua neu cay do DA co
    // san trong danh sach (so getSearchableValue() cua het cac dong hien tai) de tranh them trung 1 cay
    // nhieu lan neu vo tinh quet lai (vd giu QR lau trong khung hinh, dua ra roi dua vao lai).
    modal.querySelector('#btnQrXe').addEventListener('click', () => {
      openQrScanner((text) => {
        const found = timCayTheoMa(currentRolls, text);   // v5.76
        if (!found) { baoLoiQuetCay(text); return; }
        const usedIds = Array.from(modal.querySelectorAll('#xeRows > [data-row]')).map(r => getSearchableValue('xecay_' + r.dataset.idx));
        if (usedIds.includes(String(found.CayID))) { toast('Cây ' + found.MaCay + ' đã có trong danh sách.', 'error'); return; }
        modal.querySelector('#xeRows').insertAdjacentHTML('beforeend', rowTemplate({ CayID: found.CayID, ID: '', KGXuat: '' }));
        wireRow(modal.querySelector('#xeRows [data-row]:last-child'));
        toast('Đã thêm cây ' + found.MaCay + '.', 'success');
      }, { continuous: true });
    });

    modal.querySelector('#xEditForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const editLines = Array.from(modal.querySelectorAll('#xeRows > [data-row]')).map(r => {
        const oMet = r.querySelector('.xe-met');
        const oDg = r.querySelector('.xe-dg');
        const l = {
          id: r.dataset.lineid || null,
          cayId: getSearchableValue('xecay_' + r.dataset.idx),
          kgXuat: r.querySelector('.xe-kg').value,
          soMet: (oMet && oMet.value) ? oMet.value : null,
          kieuVai: r.querySelector('.xe-kieu') ? r.querySelector('.xe-kieu').value : 'Chính'   // v5.31
        };
        /* v8.91: CHỈ gắn khóa `donGiaTra` ở phiếu trả NCC. Phiếu xuất cho sản xuất không có cột này
           — gửi khóa rỗng lên thì backend sẽ coi là "người dùng xóa giá" và ghi NULL (vô hại vì
           dòng xuất SX vốn không có giá, nhưng ghi thừa một cột là mời gọi lỗi sau này). */
        if (laTraSua) l.donGiaTra = oDg ? oDg.value : '';
        return l;
      });
      if (canhBaoThieuSoLuong(editLines.filter(l => l.cayId), 'kgXuat', 'soMet', 'KG xuất')) return;   // v5.89
      try {
        const selDon = modal.querySelector('#xeDonHang');
        await apiPut('/api/khovai/xuat/' + row.PhieuXuatID, {
          ngayXuat: fd.get('ngayXuat'), chuyen: fd.get('chuyen'), nguoiNhan: fd.get('nguoiNhan'),
          mucDich: fd.get('mucDich'), ghiChu: fd.get('ghiChu'), lines: editLines,
          donHangId: selDon ? (selDon.value || null) : undefined   // v5.64: gán/đổi/gỡ lệnh SX
        });
        closeModal(); toast('Đã lưu.', 'success'); render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* v5.69: `preselectMaDH` — mở form với ĐƠN HÀNG chọn sẵn. Dùng cho nút "📦 Xuất kho theo chỉ định"
     ở Quản lý sản xuất > Chỉ định vải SX (thủ kho không phải tự tìm lại đơn trong danh sách dài). */
  async function openXuatCreateModal(preselectCayId, preselectMaDH) {
    const [rollsRes, ordersRes] = await Promise.all([apiGet('/api/khovai/rolls?available=true'), apiGet('/api/khovai/orders')]);
    const availableRolls = rollsRes.data;
    const orders = ordersRes.data;
    let currentRolls = availableRolls; // danh sach cay dang cho phep chon trong cac dong (doi khi chon/bo don hang)
    let rowCount = 0;

    // v5.0: khi xuat gan don hang, danh sach cay chi gom nhung cay da duoc "Giao vai san xuat" cho don
    // do (xem backend /orders/:id/vaichophep) - KGGiaoTam la so KG da giao tam truoc do, hien kem de
    // thu kho doi chieu voi so thuc te dinh xuat.
    // v5.3 (muc 3): them Loai vai + Mau vao nhan hien thi (truoc chi co Ma cay + KG con) - ap dung ca
    // vai chinh lan vai phoi vi danh sach cay khong loc theo Kieu (Chinh/Phoi) khi khong gan don hang.
    // v5.7: bo sung Vi tri kho + Ngay nhap (da co san tren object tu vw_TonCayVai, xem GET /rolls va
    // /orders/:id/vaichophep o backend - chi chua dung trong nhan hien thi) - yeu cau v5.7 "ô tìm kiếm
    // mã cây... hiển thị đầy đủ thông tin cây vải".
    // v5.8: day chinh la o "Tạo phiếu xuất kho vải" bi cat bot chu trong anh chup nguoi dung gui kem yeu
    // cau v5.8 (xuatvai.png) - goc do la <datalist> nguyen sinh cua trinh duyet tu cat chu, KHONG phai do
    // labelForRoll() thieu thong tin (nhan o day da day du tu v5.7). Da fix bang dropdown tu dung
    // (.ss-dropdown, xem common.js/style.css) thay cho <datalist> - khong doi gi o labelForRoll() nay.
    function labelForRoll(r) {
      const giaoTam = r.KGGiaoTam != null ? ` (đã giao tạm ${fmtNumber(r.KGGiaoTam)} KG)` : '';
      const kho = (r.KhoVai != null && r.KhoVai !== '') ? `, khổ ${fmtNumber(r.KhoVai)}` : '';
      const met = (r.SoMet != null && r.SoMet !== '') ? `, ${fmtNumber(r.SoMet)} m` : '';
      const viTri = r.ViTriKho ? `, vị trí ${r.ViTriKho}` : '';
      const ngay = r.NgayNhap ? `, nhập ${new Date(r.NgayNhap).toLocaleDateString('vi-VN')}` : '';
      return `${r.MaCay} — ${r.TenLoaiVai || ''} ${r.TenMau || ''} — còn ${fmtNumber(r.KGCon)} KG${kho}${met}${viTri}${ngay}${giaoTam}`;
    }

    /* ============================================================================================
       v8.91 — BẢNG DÒNG CÓ HAI BỘ CỘT, ĐỔI THEO CHẾ ĐỘ

       Nguyen 2026-10-15: *"Phiếu xuất kho vải, trả nhà cung cấp: bỏ cột Kiểu, chỉ cần cột Mã cây và
       Số kg, thêm cột Đơn giá."*

       | Chế độ            | Cột hiện                                      |
       |-------------------|-----------------------------------------------|
       | Xuất cho sản xuất | Kiểu · Mã cây · KG xuất · Số mét              |
       | Trả nhà cung cấp  | Mã cây · KG xuất · Đơn giá · Thành tiền       |

       🔴 ẨN bằng CSS, KHÔNG XÓA `.x-kieu` khỏi DOM. `rowTemplate()` dùng chung cho cả hai chế độ và
       không biết checkbox "Trả NCC" đang bật hay tắt. Xóa hẳn ô Kiểu thì mọi dòng xuất cho sản xuất
       sẽ gửi lên thiếu `kieuVai` ⇒ backend mặc định ghi `'Chính'` (vaiXuatService.js) ⇒ cây vải
       PHỐI bị tính thành CHÍNH ⇒ sản lượng cắt theo màu cộng dư. Đúng con bug DH2608064 mà v8.71
       vừa sửa (2400 → 600). Ô vẫn nằm đó, chỉ không nhìn thấy khi trả NCC.
       ============================================================================================ */
    /* ⚠️ KHÔNG dùng <colgroup> cho bảng này. `display:none` KHÔNG phải cách hợp lệ để bỏ một <col>
       khỏi bảng — trình duyệt vẫn đếm đủ 8 <col> rồi gán lần lượt cho 6 ô còn nhìn thấy, nên ở chế độ
       trả NCC cột "Mã cây" lĩnh 11% thay vì 40% còn hai nút lĩnh 12%. Dữ liệu không lệch (ô ẩn biến
       mất hẳn khỏi dòng) nhưng bảng méo. Đặt bề rộng thẳng lên <th> thì tự đúng ở cả hai chế độ. */
    const COLS_XUAT = '';
    const HEAD_XUAT = `<thead><tr>
      <th class="c-kieu" style="width:11%">Kiểu</th><th style="width:36%">Mã cây</th>
      ${/* v8.94: ảnh màu của cây vừa chọn (MauSac.AnhMau qua /rolls). Chỉ để nhìn, không gửi gì. */''}
      <th style="width:48px">Ảnh</th>
      <th style="width:11%">KG xuất</th><th class="c-met" style="width:11%">Số mét</th>
      <th class="c-dg" style="width:12%">Đơn giá</th><th class="c-tt" style="width:12%">Thành tiền</th>
      <th style="width:90px"></th><th style="width:42px"></th>
    </tr></thead>`;
    /* Ẩn/hiện theo class trên chính thẻ <table>. Dùng CSS thay vì sửa style từng ô: dòng được vẽ
       lại nhiều lần (veLaiDongTheoRolls, thêm dòng, khôi phục nháp) nên sửa từng ô là sớm muộn có
       một đường vẽ lại quên áp. */
    const CSS_XUAT = `<style>
      table.bang-xuat .c-dg, table.bang-xuat .c-tt { display:none; }
      table.bang-xuat.tra-ncc .c-kieu, table.bang-xuat.tra-ncc .c-met { display:none; }
      table.bang-xuat.tra-ncc .c-dg, table.bang-xuat.tra-ncc .c-tt { display:table-cell; }
    </style>`;
    function rowTemplate(preselect) {
      rowCount++;
      const idx = rowCount;
      return `<tr data-row data-idx="${idx}">
        <td class="c-kieu"><select class="x-kieu"><option value="Chính">Chính</option><option value="Phối">Phối</option></select></td>
        <td>${searchableSelectHtml('xcay_' + idx, currentRolls, 'CayID', labelForRoll, preselect)}</td>
        <td class="x-anh" style="text-align:center;">${anhMauThuNhoHtml((currentRolls.find(r => String(r.CayID) === String(preselect)) || {}).AnhMau, 36)}</td>
        ${/* v5.89: KG KHÔNG bắt buộc — xuất theo KG hoặc theo MÉT hoặc cả hai (kiểm tra khi Lưu). */''}
        <td class="col-so"><input class="x-kg" type="number" step="0.01" min="0"></td>
        <td class="col-so c-met"><input class="x-met" type="number" step="0.01" min="0"></td>
        ${/* v8.91: chọn cây xong tự điền giá nhập của CHÍNH cây đó; sửa được khi thỏa thuận giá khác.
             Xóa trắng ô này = quay về giá nhập (backend ghi NULL).
             `min="1"`, KHÔNG phải min="0": gõ 0 là phiếu trả giảm nợ 0 đồng, tức công nợ phải trả
             phình lên nguyên giá trị lô hàng một cách im lặng. Backend cũng quy 0 về NULL cho chắc
             (utils/tienVaiNhap.js · chuanDonGiaTra) — đây chỉ là lớp chặn ở bàn phím. */''}
        <td class="col-so c-dg"><input class="x-dg" type="number" step="0.01" min="1" placeholder="giá nhập"></td>
        <td class="col-so c-tt" style="text-align:right;"><span class="x-tt" style="color:#5f6368;"></span></td>
        <td class="col-nut"><button type="button" class="btn small secondary x-qr" title="Quét QR chọn cây">📷 QR</button></td>
        <td class="col-nut"><button type="button" class="btn small danger x-remove" title="Xóa dòng">X</button></td>
      </tr>`;   // v5.31: them cot Kiểu (Chính/Phối)
    }

    function rowsBodyHtml(usePreselect) {
      if (!currentRolls.length) return '';
      return rowTemplate(usePreselect ? preselectCayId : null);
    }

    const modal = openModal(`
      <h3>Tạo phiếu xuất kho vải (nhiều cây 1 lần)</h3>
      <form id="xForm">
        <div class="form-grid">
          <div class="form-row"><label>Ngày xuất *</label><input type="date" name="ngayXuat" value="${homNayISO()}" required></div>
          <div class="form-row"><label>Đơn hàng sản xuất</label>
            <select name="donHangId" id="xOrderSelect">
              <option value="">-- Xuất tự do (không gắn đơn hàng) --</option>
              ${orders.map(o => `<option value="${o.DonHangID}">${escapeHtml(o.MaDH + ' - ' + o.TenSanPham)}</option>`).join('')}
            </select>
          </div>
          ${/* v5.76: đổi "Mã đơn hàng" -> "MÃ RẬP" (tự điền theo đơn đã chọn, chỉ xem). Mã đơn hàng đã
                hiện ở ô trên nên không cần nhập lại; mã rập mới là thứ bộ phận cắt cần đối chiếu.
                Cột PhieuXuatVai.MaDon vẫn LƯU mã đơn hàng như cũ (không đổi ý nghĩa dữ liệu cũ) — xem
                lúc submit ở dưới. */''}
          <div class="form-row"><label>Mã rập</label><input id="xMaRap" readonly placeholder="tự điền theo đơn hàng"></div>
          <div class="form-row"><label>Người nhận</label><input name="nguoiNhan"></div>
          <div class="form-row"><label>Ghi chú</label><input name="ghiChu"></div>
          ${/* v6.66: TRẢ HÀNG VỀ NHÀ CUNG CẤP. Tích ô này thì phiếu xuất GIẢM công nợ phải trả cho NCC
                (congno.js: congNoNCC + soChiTietNCC).
                v8.91: đơn giá GÕ ĐƯỢC. Để trống thì vẫn lấy đúng VaiCay.DonGiaNhap của từng cây như
                trước — ghi NULL xuống CSDL, nên mọi phiếu trả lập trước v8.91 giữ nguyên số tiền. */''}
          <div class="form-row">
            <label style="display:flex;gap:6px;align-items:center;">
              <input type="checkbox" id="xTraNCC" name="laTraNCC"> Trả nhà cung cấp
            </label>
          </div>
          <div class="form-row" id="xNccWrap" style="display:none;">
            <label>Nhà cung cấp nhận lại <span style="color:#c62828;">*</span></label>
            <select name="nccId" id="xNccId"><option value="">-- Chọn nhà cung cấp --</option>${opt(dm.nhaCungCap, 'NCC_ID', 'TenNCC')}</select>
          </div>
          ${/* v6.66.4: chọn NCC -> chỉ ra PHIẾU NHẬP của chính NCC đó.
                v7.48: ô này KHÔNG CÒN BẮT BUỘC — một lần trả có thể gồm cây của NHIỀU phiếu nhập khác
                nhau, bắt chọn đúng một phiếu thì phải lập 2 phiếu trả cho cùng một lần trả.
                Bỏ trống = hiện MỌI cây còn tồn của NCC đó; chọn một phiếu = lọc hẹp lại cho dễ tìm. */''}
          <div class="form-row" id="xNhapWrap" style="display:none;">
            <label>Phiếu nhập của NCC <span class="empty-hint" style="padding:0;">(không bắt buộc)</span></label>
            <select id="xPhieuNhapId"><option value="">-- Chọn nhà cung cấp trước --</option></select>
          </div>
        </div>
        <div class="empty-hint" id="xTraNCCHint" style="display:none;color:#e65100;">
          Chỉ chọn được cây vải <b>của nhà cung cấp đã chọn</b> (mọi phiếu nhập). Muốn thu hẹp cho dễ tìm
          thì chọn thêm một phiếu nhập — không bắt buộc, một phiếu trả gộp được cây của nhiều phiếu nhập.
          Phiếu này sẽ <b>giảm công nợ phải trả</b>. Cột <b>Đơn giá</b> tự điền giá nhập của từng cây và
          <b>sửa được</b> khi thỏa thuận giá khác; <b>để trống là dùng giá nhập</b>.
        </div>
        <!-- v5.19 (muc 3.1, yeu cau "nếu theo đơn hàng thì hiển thị tổng số lượng theo chỉ định vải SX
             để tham khảo xuất hàng"): chi THAM KHAO (khong chan/khoa gi) - xem applyOrderFilter(). -->
        <div id="xChiDinhInfo"></div>
        ${CSS_XUAT}
        <div class="lap-wrap"><table class="lap-table bang-xuat" id="xBang">${COLS_XUAT}${HEAD_XUAT}
          <tbody id="xRows">${rowsBodyHtml(true)}</tbody></table></div>
        <div class="empty-hint" id="xEmptyHint" style="${currentRolls.length ? 'display:none;' : ''}">Không còn cây vải nào trong kho để xuất</div>
        <button type="button" class="btn small secondary" id="btnAddX" style="${currentRolls.length ? '' : 'display:none;'}">+ Thêm cây vải</button>
        <button type="button" class="btn small secondary" id="btnQrX" style="${currentRolls.length ? '' : 'display:none;'}">📷 Quét QR liên tục</button>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancelXuat">Hủy</button>
          <button type="submit" class="btn" id="btnSubmitX" style="${currentRolls.length ? '' : 'display:none;'}">Lưu xuất kho</button>
        </div>
      </form>`);
    modal.querySelector('#btnCancelXuat').addEventListener('click', closeModal);

    /* v8.91: cột "Thành tiền" chỉ để NHÌN cho đỡ gõ nhầm — số ghi giảm công nợ là do SQL tính
       (utils/tienVaiNhap.js · bieuThucTienTraVai). Ô trống = dùng giá nhập, nên xem trước cũng
       phải lùi về giá nhập, không thì để trống lại hiện 0 đồng và người dùng tưởng mất tiền.
       Làm tròn ở đây là của RIÊNG phần hiển thị (SQL không làm tròn) — lệch tối đa 0,5đ/dòng. */
    function veThanhTienCuaDong(rowEl, idx) {
      const cay = currentRolls.find(r => String(r.CayID) === String(getSearchableValue('xcay_' + idx)));
      /* v8.94: ô Ảnh đi cùng mọi lần "cây của dòng đổi" — chọn tay, quét QR, khôi phục nháp đều đã gọi
         hàm này, nên đặt ở đây là một chỗ, không phải rải ba nơi. */
      const oAnh = rowEl.querySelector('.x-anh');
      if (oAnh) oAnh.innerHTML = anhMauThuNhoHtml(cay && cay.AnhMau, 36);
      const oTt = rowEl.querySelector('.x-tt');
      if (!oTt) return;
      const oDg = rowEl.querySelector('.x-dg');
      const oKg = rowEl.querySelector('.x-kg');
      const kg = Number(oKg && oKg.value) || 0;
      const giaGo = (oDg && oDg.value !== '') ? Number(oDg.value) : 0;
      const gia = giaGo > 0 ? giaGo : (Number(cay && cay.DonGiaNhap) || 0);
      oTt.textContent = (kg > 0 && gia > 0) ? fmtNumber(Math.round(kg * gia)) : '';
    }

    function wireRow(rowEl) {
      const idx = rowEl.dataset.idx;
      /* v8.91: truyền `onResolve` (tham số thứ 5) để biết NGAY khi người dùng chọn xong cây.
         🔴 KHÔNG nghe sự kiện 'change' của `#xcay_<idx>`: id đó KHÔNG TỒN TẠI. searchableSelectHtml
         chỉ sinh `xcay_<idx>_text` (ô gõ) và `xcay_<idx>_val` (ô ẩn) — bản nháp đầu của v8.91 gắn
         listener vào `#xcay_<idx>` nên querySelector trả null và ô Đơn giá không bao giờ tự điền. */
      wireSearchableSelect('xcay_' + idx, currentRolls, 'CayID', labelForRoll, (cay) => {
        const o = rowEl.querySelector('.x-dg');
        if (o && o.value === '' && cay && Number(cay.DonGiaNhap) > 0) o.value = Number(cay.DonGiaNhap);
        veThanhTienCuaDong(rowEl, idx);
      });
      const removeBtn = rowEl.querySelector('.x-remove');
      if (removeBtn) removeBtn.onclick = () => {
        if (modal.querySelectorAll('#xRows > [data-row]').length > 1) rowEl.remove();
      };
      /* ========================================================================================
         v8.91 — ĐƠN GIÁ TRẢ NCC
         Chọn cây xong tự điền `DonGiaNhap` của CHÍNH cây đó (currentRolls có sẵn cột này khi nạp
         theo NCC — xem GET /api/khovai/ncc/:id/cay). Người dùng sửa được khi thỏa thuận giá khác;
         XÓA TRẮNG ô này là quay về giá nhập (backend ghi NULL, công nợ dùng DonGiaNhap).
         ⚠️ Chỉ điền khi ô đang TRỐNG — đổi cây sau khi đã gõ giá tay thì giữ giá người dùng gõ,
         không im lặng đè lên con số họ vừa nhập.
         ======================================================================================== */
      const oDg = rowEl.querySelector('.x-dg');
      const oKg = rowEl.querySelector('.x-kg');
      const veThanhTien = () => veThanhTienCuaDong(rowEl, idx);
      if (oDg) oDg.addEventListener('input', veThanhTien);
      if (oKg) oKg.addEventListener('input', veThanhTien);

      const qrBtn = rowEl.querySelector('.x-qr');
      if (qrBtn) qrBtn.onclick = () => {
        openQrScanner(text => {
          const found = timCayTheoMa(currentRolls, text);   // v5.76: so khớp đã chuẩn hoá
          if (!found) { baoLoiQuetCay(text); return; }      // tra cứu để báo ĐÚNG nguyên nhân
          modal.querySelector('#xcay_' + idx + '_text').value = labelForRoll(found);
          modal.querySelector('#xcay_' + idx + '_val').value = found.CayID;
          /* v8.91: gán thẳng vào ô ẩn thì KHÔNG kích hoạt `onResolve` của wireSearchableSelect,
             nên phải tự điền giá + vẽ lại Thành tiền. Bỏ qua thì quét QR xong ô Đơn giá vẫn trống
             (số vẫn đúng — trống = giá nhập — nhưng người dùng không thấy giá để đối chiếu). */
          const oDgQr = rowEl.querySelector('.x-dg');
          if (oDgQr && oDgQr.value === '' && Number(found.DonGiaNhap) > 0) oDgQr.value = Number(found.DonGiaNhap);
          veThanhTienCuaDong(rowEl, idx);
        });
      };
    }
    function wireAllRows() {
      modal.querySelectorAll('#xRows [data-row]').forEach(wireRow);
    }
    wireAllRows();

    modal.querySelector('#btnAddX').addEventListener('click', () => {
      modal.querySelector('#xRows').insertAdjacentHTML('beforeend', rowTemplate());
      const moi = modal.querySelector('#xRows [data-row]:last-child');
      wireRow(moi);
      focusODauDong(moi);   // v5.80: con trỏ vào ô đầu tiên của dòng mới
    });
    // v5.12 (yeu cau "quét QR liên tục tự thêm cây tìm thấy"): giong het logic o openXuatEditModal - xem
    // ghi chu chi tiet o do. Tim trong currentRolls (DA loc dung theo don hang dang chon, neu co) nen tu
    // dong gioi han dung pham vi cho phep giong nut "Quét QR" tung dong (.x-qr trong wireRow(), khong doi).
    modal.querySelector('#btnQrX').addEventListener('click', () => {
      openQrScanner((text) => {
        const found = timCayTheoMa(currentRolls, text);   // v5.76
        if (!found) { baoLoiQuetCay(text); return; }
        const usedIds = Array.from(modal.querySelectorAll('#xRows > [data-row]')).map(r => getSearchableValue('xcay_' + r.dataset.idx));
        if (usedIds.includes(String(found.CayID))) { toast('Cây ' + found.MaCay + ' đã có trong danh sách.', 'error'); return; }
        modal.querySelector('#xRows').insertAdjacentHTML('beforeend', rowTemplate(found.CayID));
        wireRow(modal.querySelector('#xRows [data-row]:last-child'));
        toast('Đã thêm cây ' + found.MaCay + '.', 'success');
      }, { continuous: true });
    });

    // Tach rieng thanh ham dat ten de dung lai duoc khi KHOI PHUC DRAFT (muc duoi) - giu nguyen y
    // het logic cu cua listener 'change', chi khac la co the goi truc tiep voi 1 gia tri donHangId cho san.
    async function applyOrderFilter(donHangId, keepRows) {
      const maRapInput = modal.querySelector('#xMaRap');       // v5.76: trước là #xMaDon (Mã đơn hàng)
      const chiDinhInfoEl = modal.querySelector('#xChiDinhInfo');
      if (donHangId) {
        const order = orders.find(o => String(o.DonHangID) === donHangId);
        maRapInput.value = (order && order.MaRap) ? order.MaRap : '';   // đơn chưa có sơ đồ -> để trống
        try {
          const res = await apiGet('/api/khovai/orders/' + donHangId + '/vaichophep');
          currentRolls = res.data.cayChoPhep;
          const cd = res.data.chiDinhVaiSX || {};
          const theoMau = res.data.chiDinhTheoMau || [];
          /* ⚠️ v7.98: PHẢI cộng cả kiểu 'Phụ'. Cờ này quyết định có hiện cả khối "Chỉ định vải SX
             (tham khảo)" hay không — đơn nào chỉ định TOÀN vải phụ mà thiếu vế này thì thủ kho thấy
             "chưa có chỉ định" trong khi chỉ định có thật, và mất luôn cả bảng chi tiết từng màu. */
          const coChiDinh = (Number(cd.TongKGYeuCauChinh) || 0) > 0
            || (Number(cd.TongKGYeuCauPhu) || 0) > 0
            || (Number(cd.TongKGYeuCauPhoi) || 0) > 0;
          // v5.21 (yeu cau muc 6, "Hiển thị số lượng chỉ định từng mầu trong phần tạo phiếu xuất kho"):
          // bo sung bang chi tiet TUNG MAU (LoaiVai+MauSac) ben duoi dong tong Chinh/Phoi cu - lay tu
          // GET /orders/:donHangId/vaichophep (chiDinhTheoMau, xem backend/routes/khovai.js).
          const theoMauRows = theoMau.map(r => {
            const con = (Number(r.SoKGYeuCau) || 0) - (Number(r.KGDaXuat) || 0);
            return `<tr>
              <td>${escapeHtml(r.Kieu || '')}</td>
              <td>${escapeHtml(r.TenLoaiVai || '')}</td>
              <td>${escapeHtml(r.TenMau || '')}</td>
              <td style="text-align:right;">${fmtNumber(r.SoKGYeuCau)} (${escapeHtml(r.DVTVaiYeuCau || 'kg')})</td>
              <td style="text-align:right;">${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td>
              <td style="text-align:right;">${fmtNumber(r.KGDaXuat)}</td>
              <td style="text-align:right;${con < 0 ? 'color:#c0392b;font-weight:600;' : ''}">${fmtNumber(con)}</td>
            </tr>`;
          }).join('');
          chiDinhInfoEl.innerHTML = coChiDinh ? `
            <div class="form-row" style="background:#f4f7fb;border:1px solid #dce3ea;border-radius:4px;padding:8px 10px;margin-bottom:8px;font-size:13px;">
              <b>Chỉ định vải SX (tham khảo):</b>
              ${/* v7.98: 3 kiểu. Vải phụ chỉ hiện khi CÓ số — đơn không dùng vải phụ thì dòng này
                   giữ nguyên như trước, không thêm chữ "0 kg" vô nghĩa vào chỗ thủ kho đang đọc nhanh. */''}
              Vải chính yêu cầu ${fmtNumber(cd.TongKGYeuCauChinh)} kg${(Number(cd.TongMetChinh) || 0) ? ' / ' + fmtNumber(cd.TongMetChinh) + ' m' : ''}${(Number(cd.TongKGYeuCauPhu) || 0) || (Number(cd.TongMetPhu) || 0) ? ` &nbsp;|&nbsp; Vải phụ yêu cầu ${fmtNumber(cd.TongKGYeuCauPhu)} kg${(Number(cd.TongMetPhu) || 0) ? ' / ' + fmtNumber(cd.TongMetPhu) + ' m' : ''}` : ''} &nbsp;|&nbsp; Vải phối yêu cầu ${fmtNumber(cd.TongKGYeuCauPhoi)} kg${(Number(cd.TongMetPhoi) || 0) ? ' / ' + fmtNumber(cd.TongMetPhoi) + ' m' : ''}
              &nbsp;|&nbsp; Đã xuất cho đơn này: ${fmtNumber(cd.TongKGDaXuat)} kg
              ${theoMauRows ? `
              <table style="width:100%;margin-top:6px;border-collapse:collapse;">
                <thead><tr style="border-bottom:1px solid #dce3ea;">
                  <th style="text-align:left;padding:2px 4px;">Kiểu</th>
                  <th style="text-align:left;padding:2px 4px;">Loại vải</th>
                  <th style="text-align:left;padding:2px 4px;">Màu</th>
                  <th style="text-align:right;padding:2px 4px;">SL chỉ định</th>
                  <th style="text-align:right;padding:2px 4px;">Mét chỉ định</th>
                  <th style="text-align:right;padding:2px 4px;">KG đã xuất</th>
                  <th style="text-align:right;padding:2px 4px;">Còn lại</th>
                </tr></thead>
                <tbody>${theoMauRows}</tbody>
              </table>` : ''}
            </div>` : '';
        } catch (err) { toast(err.message, 'error'); currentRolls = []; chiDinhInfoEl.innerHTML = ''; }
      } else {
        maRapInput.value = '';
        currentRolls = availableRolls;
        chiDinhInfoEl.innerHTML = '';
      }
      if (!keepRows) modal.querySelector('#xRows').innerHTML = rowsBodyHtml(false);
      const emptyHint = modal.querySelector('#xEmptyHint');
      // v5.20 (muc 4/4.1, "Bỏ hẳn công đoạn giao vải, Lấy thông tin vải từ Chỉ định vải sx"): cong doan
      // "Giao vải" (GV) da bi loai khoi luong Ghi nhan tien do tu v5.18 va nay khong con la nguon du
      // lieu cho man hinh nay nua (xem GET /orders/:donHangId/vaichophep trong khovai.js) - thong bao cu
      // nhac den cong doan do da LOI THOI, doi sang huong dan dung "Chỉ định vải SX"/Cấu trúc vải.
      emptyHint.textContent = donHangId
        ? 'Không tìm thấy cây vải tồn kho phù hợp với Cấu trúc vải (Loại vải/Màu) đã khai báo cho đơn hàng này — kiểm tra lại Cấu trúc vải ở Ra lệnh sản xuất (Quản lý sản xuất) hoặc tồn kho vải hiện tại, sau đó thử lại.'
        : 'Không còn cây vải nào trong kho để xuất';
      emptyHint.style.display = currentRolls.length ? 'none' : '';
      modal.querySelector('#btnAddX').style.display = currentRolls.length ? '' : 'none';
      modal.querySelector('#btnQrX').style.display = currentRolls.length ? '' : 'none';
      modal.querySelector('#btnSubmitX').style.display = currentRolls.length ? '' : 'none';
      if (!keepRows) wireAllRows();
    }
    modal.querySelector('#xOrderSelect').addEventListener('change', (e) => applyOrderFilter(e.target.value, false));

    /* v6.66.4: vẽ lại các dòng chọn cây theo `currentRolls` hiện tại — dùng khi lọc theo PHIẾU NHẬP
       của NCC (trả hàng). Tách hàm riêng thay vì gọi applyOrderFilter(): hàm đó gắn với ĐƠN HÀNG
       SẢN XUẤT, mượn nó sẽ kéo theo cả phần chỉ định vải và thông báo không liên quan. */
    function veLaiDongTheoRolls() {
      const rowsEl = modal.querySelector('#xRows');
      if (!rowsEl) return;
      rowCount = 0;
      rowsEl.innerHTML = rowsBodyHtml(false);
      const co = currentRolls.length > 0;
      const hint = modal.querySelector('#xEmptyHint');
      if (hint) {
        hint.textContent = modal.querySelector('#xTraNCC') && modal.querySelector('#xTraNCC').checked
          ? 'Chọn nhà cung cấp và phiếu nhập để hiện các cây vải trả lại được.'
          : 'Không còn cây vải nào trong kho để xuất';
        hint.style.display = co ? 'none' : '';
      }
      ['#btnAddX', '#btnQrX', '#btnSubmitX'].forEach(s => {
        const e = modal.querySelector(s); if (e) e.style.display = co ? '' : 'none';
      });
      wireAllRows();
    }

    // v5.3 (muc 3): luu nhap dang do vao localStorage - khoi phuc lai neu tat/bat lai trinh duyet
    // truoc khi bam Luu (xem saveDraft/loadDraft/clearDraft trong common.js). Rieng man hinh nay lay
    // ca "text" hien thi cua o tim cay (khong chi ID) de dien lai dung nhu nguoi dung da go.
    const DRAFT_KEY = 'khovai_xuat';
    function collectDraftXuat() {
      const fd = new FormData(modal.querySelector('#xForm'));
      const rows = Array.from(modal.querySelectorAll('#xRows > [data-row]')).map(r => ({
        cayText: modal.querySelector('#xcay_' + r.dataset.idx + '_text').value,
        cayId: getSearchableValue('xcay_' + r.dataset.idx),
        kgXuat: r.querySelector('.x-kg').value,
        soMet: r.querySelector('.x-met').value,
        /* v8.91: nháp trước đây KHÔNG lưu `kieuVai` — người dùng chọn "Phối", tắt trình duyệt,
           khôi phục nháp thì lặng lẽ về "Chính" rồi cây phối bị tính thành chính. Vá luôn. */
        kieuVai: (r.querySelector('.x-kieu') || {}).value || 'Chính',
        donGiaTra: (r.querySelector('.x-dg') || {}).value || ''
      }));
      return {
        ngayXuat: fd.get('ngayXuat'), donHangId: fd.get('donHangId'),   // v5.76: bỏ maDon (ô đó nay là Mã rập, chỉ xem)
        chuyen: fd.get('chuyen'), nguoiNhan: fd.get('nguoiNhan'), mucDich: fd.get('mucDich'), ghiChu: fd.get('ghiChu'),
        rows
      };
    }
    modal.querySelector('#xForm').addEventListener('input', () => saveDraft(DRAFT_KEY, collectDraftXuat()));

    (async () => {
      /* v5.69: mở từ "Chỉ định vải SX" -> chọn sẵn đơn hàng và BỎ QUA khôi phục nháp.
         (Nháp cũ có thể của đơn KHÁC — khôi phục vào đây sẽ ghi nhầm đơn.) */
      if (preselectMaDH) {
        const od = orders.find(o => String(o.MaDH) === String(preselectMaDH));
        if (!od) {
          toast(`Đơn ${preselectMaDH} chưa lập được phiếu xuất (kiểm tra lại Chỉ định vải SX của đơn).`, 'error');
          return;
        }
        const sel = modal.querySelector('#xOrderSelect');
        sel.value = String(od.DonHangID);
        /* v5.76 SỬA: phải BẮN sự kiện 'change' — mọi <select> trong modal đã bị enhanceSelects (v5.51)
           thay bằng ô gõ-tìm, ô đó chỉ đồng bộ chữ hiển thị khi select phát 'change'. Trước đây chỉ
           gán .value rồi gọi applyOrderFilter() nên dữ liệu ĐÚNG mà ô "Đơn hàng sản xuất" TRÔNG NHƯ
           TRỐNG. Sự kiện change cũng tự chạy applyOrderFilter (listener bên dưới) nên không gọi lại. */
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
      /* v6.66: ô "Trả nhà cung cấp" — chỉ hiện dropdown NCC khi có tích, để form xuất cho sản xuất
         (đại đa số trường hợp) không bị thêm một ô lạ. Đặt ngay ở đây để chạy dù có draft hay không. */
      const oTra = modal.querySelector('#xTraNCC');
      if (oTra) {
        const selNcc = modal.querySelector('#xNccId');
        const selNhap = modal.querySelector('#xPhieuNhapId');
        /* v7.48: nạp cây của CẢ NCC (mọi phiếu nhập). Dùng chung cho 3 lối: vừa chọn NCC, bỏ chọn
           phiếu nhập về "-- Tất cả phiếu nhập --", và tích lại ô Trả NCC khi đã chọn NCC.
           Khai TRƯỚC doiHien() vì doiHien gọi nó — `const` không được hoisted, đảo thứ tự là văng
           ReferenceError giữa handler (đúng kiểu lỗi "bấm mà không có gì xảy ra"). */
        const napCayCuaNCC = async () => {
          if (!selNcc.value) { currentRolls = []; veLaiDongTheoRolls(); return; }
          const ds = (await apiGet(`/api/khovai/ncc/${selNcc.value}/cay`)).data || [];
          currentRolls = ds;
          if (!ds.length) toast('Nhà cung cấp này không còn cây vải nào tồn để trả.', 'error');
          veLaiDongTheoRolls();
        };
        const doiHien = () => {
          const b = oTra.checked;
          modal.querySelector('#xNccWrap').style.display = b ? '' : 'none';
          modal.querySelector('#xNhapWrap').style.display = b ? '' : 'none';
          modal.querySelector('#xTraNCCHint').style.display = b ? '' : 'none';
          // v8.91: đổi bộ cột của bảng dòng — xem CSS_XUAT. Chỉ ẩn/hiện, không xóa ô nào.
          modal.querySelector('#xBang').classList.toggle('tra-ncc', b);
          /* Cột Thành tiền vừa hiện ra phải có số ngay, không đợi người dùng gõ lại. */
          modal.querySelectorAll('#xRows [data-row]').forEach(r => veThanhTienCuaDong(r, r.dataset.idx));
          if (!b) {
            selNcc.value = '';
            selNhap.innerHTML = '<option value="">-- Chọn nhà cung cấp trước --</option>';
            currentRolls = availableRolls;          // bỏ tích -> quay lại toàn kho như cũ
            veLaiDongTheoRolls();
          }
          /* v7.48: tích lại mà ĐÃ chọn NCC từ trước -> nạp lại cây của NCC đó, không để trống. */
          if (b && selNcc.value) napCayCuaNCC();
        };
        oTra.addEventListener('change', doiHien);
        /* Chọn NCC -> nạp danh sách phiếu nhập CỦA CHÍNH NCC ĐÓ. Đổi NCC thì xóa luôn phiếu đang chọn,
           không thì còn sót phiếu của NCC cũ trong ô mà nhìn như đã đổi. */
        selNcc.addEventListener('change', async () => {
          selNhap.innerHTML = '<option value="">-- Tất cả phiếu nhập --</option>';
          if (!selNcc.value) {
            selNhap.innerHTML = '<option value="">-- Chọn nhà cung cấp trước --</option>';
            currentRolls = []; veLaiDongTheoRolls();
            return;
          }
          /* Nạp cây TRƯỚC danh sách phiếu nhập: chọn NCC là đã chọn được cây ngay, không phải đợi
             bấm thêm ô nào. Danh sách phiếu nhập chỉ là bộ lọc thu hẹp. */
          await napCayCuaNCC();
          const ds = (await apiGet(`/api/khovai/ncc/${selNcc.value}/phieunhap`)).data || [];
          if (!ds.length) { toast('Nhà cung cấp này chưa có phiếu nhập vải nào.', 'error'); return; }
          selNhap.innerHTML = '<option value="">-- Tất cả phiếu nhập --</option>' + ds.map(p =>
            `<option value="${p.PhieuNhapID}">NKV-${String(p.PhieuNhapID).padStart(5, '0')} — ${fmtDate(p.NgayNhap)}`
            + `${p.SoHoaDon ? ' — HĐ ' + escapeHtml(p.SoHoaDon) : ''} — ${p.SoCay} cây / ${fmtNumber(p.TongKGNhap)} KG</option>`).join('');
        });
        selNhap.addEventListener('change', async () => {
          // Bỏ chọn phiếu nhập -> QUAY LẠI toàn bộ cây của NCC, không để danh sách trống.
          if (!selNhap.value) return napCayCuaNCC();
          const ds = (await apiGet(`/api/khovai/phieunhap/${selNhap.value}/cay`)).data || [];
          currentRolls = ds;
          if (!ds.length) toast('Phiếu nhập này không còn cây vải nào tồn để trả.', 'error');
          veLaiDongTheoRolls();
        });
        doiHien();
      }
      const draft = loadDraft(DRAFT_KEY);
      if (!draft || !Array.isArray(draft.rows) || !draft.rows.length) return;
      modal.querySelector('[name="nguoiNhan"]').value = draft.nguoiNhan || '';
      modal.querySelector('[name="ghiChu"]').value = draft.ghiChu || '';
      if (draft.donHangId) {
        modal.querySelector('#xOrderSelect').value = draft.donHangId;
        await applyOrderFilter(draft.donHangId, true);
      }
      modal.querySelector('#xRows').innerHTML = draft.rows.map(() => rowTemplate()).join('');
      modal.querySelectorAll('#xRows [data-row]').forEach((r, i) => { wireRow(r); });
      modal.querySelectorAll('#xRows [data-row]').forEach((r, i) => {
        const d = draft.rows[i];
        modal.querySelector('#xcay_' + r.dataset.idx + '_text').value = d.cayText || '';
        modal.querySelector('#xcay_' + r.dataset.idx + '_val').value = d.cayId || '';
        r.querySelector('.x-kg').value = d.kgXuat || '';
        r.querySelector('.x-met').value = d.soMet || '';
        // v8.91: khôi phục cả Kiểu và Đơn giá — xem ghi chú ở collectDraftXuat().
        if (d.kieuVai) r.querySelector('.x-kieu').value = d.kieuVai;
        if (d.donGiaTra) r.querySelector('.x-dg').value = d.donGiaTra;
        veThanhTienCuaDong(r, r.dataset.idx);   // v8.91: vẽ lại cột Thành tiền sau khi đổ giá trị
      });
      toast('Đã khôi phục dữ liệu xuất kho đang dở từ lần trước (chưa lưu).', 'success');
    })();

    modal.querySelector('#btnCancelXuat').addEventListener('click', () => { clearDraft(DRAFT_KEY); closeModal(); });

    modal.querySelector('#xForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const rolls = Array.from(modal.querySelectorAll('#xRows > [data-row]')).map(r => ({
        cayId: getSearchableValue('xcay_' + r.dataset.idx), kgXuat: r.querySelector('.x-kg').value, soMet: r.querySelector('.x-met').value || null,
        kieuVai: r.querySelector('.x-kieu') ? r.querySelector('.x-kieu').value : 'Chính',   // v5.31
        /* v8.91: đơn giá trả NCC. Ô này chỉ hiện ở chế độ trả NCC; chế độ xuất SX luôn trống nên
           gửi null, backend ghi NULL và không ảnh hưởng gì. Để trống = dùng giá nhập của cây. */
        donGiaTra: (r.querySelector('.x-dg') || {}).value || null
      }));
      if (!rolls.length) {
        toast('Không có cây vải nào để xuất.', 'error');
        return;
      }
      if (rolls.some(r => !r.cayId)) {
        toast('Vui lòng gõ và chọn đúng cây vải (từ danh sách gợi ý) cho tất cả các dòng.', 'error');
        return;
      }
      if (canhBaoThieuSoLuong(rolls, 'kgXuat', 'soMet', 'KG xuất')) return;   // v5.89
      try {
        /* v5.76: ô "Mã đơn hàng" đã đổi thành "Mã rập" (chỉ xem) nên không còn input name="maDon".
           Cột PhieuXuatVai.MaDon vẫn ghi MÃ ĐƠN HÀNG như trước để không đổi ý nghĩa dữ liệu/bản in cũ —
           lấy từ đơn đang chọn trong ô "Đơn hàng sản xuất". */
        const donHangIdChon = fd.get('donHangId') || null;
        const donChon = donHangIdChon ? orders.find(o => String(o.DonHangID) === String(donHangIdChon)) : null;
        // v6.66: trả NCC — chặn ngay ở form cho người dùng thấy lỗi tại chỗ (backend cũng chặn lần nữa).
        const traNCC = !!(modal.querySelector('#xTraNCC') || {}).checked;
        const nccIdChon = traNCC ? ((modal.querySelector('#xNccId') || {}).value || '') : '';
        if (traNCC && !nccIdChon) return toast('Đã tích "Trả nhà cung cấp" — hãy chọn nhà cung cấp nhận lại.', 'error');
        const res = await apiPost('/api/khovai/xuat', {
          ngayXuat: fd.get('ngayXuat'), maDon: donChon ? donChon.MaDH : null, donHangId: donHangIdChon, chuyen: fd.get('chuyen'),
          nguoiNhan: fd.get('nguoiNhan'), mucDich: fd.get('mucDich'), ghiChu: fd.get('ghiChu'), rolls,
          laTraNCC: traNCC, nccId: nccIdChon || null
        });
        clearDraft(DRAFT_KEY);
        toast('Đã xuất kho.', 'success');
        closeModal();
        await render(container, currentUser); // ve lai danh sach phieu
        openXuatDetailModal(res.data.phieuXuatId); // mo luon phieu vua tao de xem/in
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // ---- Dinh muc vai & bao cao hao hut ----
  async function renderDinhMuc(perm) {
    const body = document.getElementById('kvBody');
    const [dmResRaw, haoHutRes] = await Promise.all([apiGet('/api/khovai/dinhmuc'), apiGet('/api/khovai/haohut')]);
    const dinhMucRows = dmResRaw.data;
    const haoHutRows = haoHutRes.data;

    body.innerHTML = `
      <div class="card">
        <h3 style="margin-top:0;">Định mức vải theo mẫu hàng</h3>
        <div class="toolbar">${perm.canCreate ? '<button class="btn" id="btnAddDinhMuc">+ Thêm định mức</button>' : ''}</div>
        <table><thead><tr><th>Mẫu hàng</th><th>Mã vải</th><th>Định mức (KG/SP)</th><th>Tỷ lệ hao hụt cho phép (%)</th><th>Ghi chú</th><th style="width:120px">Thao tác</th></tr></thead>
        <tbody>${dinhMucRows.map(d => `<tr><td>${escapeHtml(d.MauHang)}</td><td>${escapeHtml(d.MaVai)}</td><td>${fmtNumber(d.DinhMucKGTrenSP)}</td>
          <td>${fmtNumber(d.TyLeHaoHut)}</td><td>${escapeHtml(d.GhiChu)}</td>
          <td>${perm.canEdit ? `<button class="btn small secondary act-edit-dm" data-id="${d.ID}">Sửa</button>` : ''} ${perm.canDelete ? `<button class="btn small danger act-del-dm" data-id="${d.ID}">Xóa</button>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="6" class="empty-hint">Chưa có định mức nào</td></tr>'}</tbody></table>
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Báo cáo hao hụt theo đơn hàng</h3>
        <table><thead><tr><th>Mã ĐH</th><th>Sản phẩm</th><th>SL hoàn thành</th><th>KG đã cấp</th><th>Định mức KG/SP</th><th>KG lý thuyết</th><th>Hao hụt KG</th><th>Hao hụt %</th><th>So định mức</th></tr></thead>
        <tbody>${haoHutRows.map(r => `<tr><td>${escapeHtml(r.maDH)}</td><td>${escapeHtml(r.tenSanPham)}</td><td>${fmtNumber(r.slHoanThanh)}</td>
          <td>${fmtNumber(r.kgCap)}</td><td>${r.dinhMucKG != null ? fmtNumber(r.dinhMucKG) : '<span class="empty-hint">Chưa khai báo</span>'}</td>
          <td>${r.kgLyThuyet != null ? fmtNumber(r.kgLyThuyet) : ''}</td><td>${r.haoHutKG != null ? fmtNumber(r.haoHutKG) : ''}</td>
          <td>${r.haoHutPhanTram != null ? r.haoHutPhanTram + '%' : ''}</td>
          <td>${r.vuotDinhMuc ? '<span class="badge danger">Vượt định mức</span>' : (r.haoHutPhanTram != null ? '<span class="badge ok">Đạt</span>' : '')}</td>
        </tr>`).join('') || '<tr><td colspan="9" class="empty-hint">Chưa có đơn hàng nào cấp vải hoặc có định mức để so sánh</td></tr>'}</tbody></table>
      </div>`;

    if (perm.canCreate) document.getElementById('btnAddDinhMuc').addEventListener('click', () => openDinhMucForm(null, perm));
    body.querySelectorAll('.act-edit-dm').forEach(btn => btn.addEventListener('click', () => {
      const row = dinhMucRows.find(d => String(d.ID) === btn.dataset.id);
      openDinhMucForm(row, perm);
    }));
    body.querySelectorAll('.act-del-dm').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Xóa định mức này?')) return;
      try { await apiDelete('/api/khovai/dinhmuc/' + btn.dataset.id); toast('Đã xóa.', 'success'); render(container, currentUser); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  function openDinhMucForm(row, perm) {
    const isEdit = !!row;
    const html = `
      <h3>${isEdit ? 'Sửa định mức' : 'Thêm định mức'}</h3>
      <form id="dmVaiForm">
        <div class="form-row"><label>Tên mẫu hàng * (phải khớp đúng "Tên sản phẩm" trong đơn hàng sản xuất)</label>
          <input name="mauHang" value="${escapeHtml(row ? row.MauHang : '')}" required></div>
        <div class="form-row"><label>Mã vải</label><select name="vaiId"><option value="">--</option>${opt(dm.vai, 'VaiID', 'MaVai', row ? row.VaiID : '')}</select></div>
        <div class="form-grid">
          <div class="form-row"><label>Định mức (KG/sản phẩm)</label><input name="dinhMucKgTrenSp" type="number" step="0.0001" value="${row ? row.DinhMucKGTrenSP : ''}"></div>
          <div class="form-row"><label>Tỷ lệ hao hụt cho phép (%)</label><input name="tyLeHaoHut" type="number" step="0.01" value="${row ? row.TyLeHaoHut : ''}"></div>
        </div>
        <div class="form-row"><label>Ghi chú</label><input name="ghiChu" value="${escapeHtml(row ? row.GhiChu : '')}"></div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Lưu</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    modal.querySelector('#dmVaiForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = {
        mauHang: fd.get('mauHang'), vaiId: fd.get('vaiId') || null,
        dinhMucKgTrenSp: fd.get('dinhMucKgTrenSp') || null, tyLeHaoHut: fd.get('tyLeHaoHut') || null,
        ghiChu: fd.get('ghiChu')
      };
      try {
        if (isEdit) await apiPut('/api/khovai/dinhmuc/' + row.ID, body);
        else await apiPost('/api/khovai/dinhmuc', body);
        closeModal(); toast('Đã lưu.', 'success'); render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // ---- Kiem ke kho vai ----
  async function renderKiemKe(perm) {
    const body = document.getElementById('kvBody');
    const [rollsRes, historyRes] = await Promise.all([apiGet('/api/khovai/rolls?available=true'), apiGet('/api/khovai/kiemke')]);
    const rolls = rollsRes.data;
    const history = historyRes.data;

    let rowCount = 0;
    function rowTemplate() {
      rowCount++;
      return `<div class="form-grid" style="grid-template-columns:2fr 1fr 1.5fr auto;gap:8px;align-items:end;margin-bottom:8px;" data-krow>
        <div><label>Mã cây (hệ thống: ... KG)</label><select class="k-cay">${opt(rolls.map(r => ({ id: r.CayID, label: `${r.MaCay} — hệ thống ${fmtNumber(r.KGCon)} KG` })), 'id', 'label')}</select></div>
        <div><label>KG thực tế *</label><input class="k-kg" type="number" step="0.01" min="0" required></div>
        <div><label>Ghi chú</label><input class="k-ghichu"></div>
        <div><button type="button" class="btn small danger k-remove">X</button></div>
      </div>`;
    }

    body.innerHTML = `
      <div class="card" style="max-width:900px;">
        <h3 style="margin-top:0;">Kiểm kê kho vải</h3>
        ${perm.canCreate && rolls.length ? `
        <form id="kkForm">
          <div class="form-row"><label>Ngày kiểm *</label><input type="date" name="ngayKiem" value="${homNayISO()}" required style="max-width:200px;"></div>
          <div id="kkRows">${rowTemplate()}</div>
          <button type="button" class="btn small secondary" id="btnAddK">+ Thêm cây vải</button>
          <div style="margin-top:14px;"><button type="submit" class="btn">Lưu kiểm kê</button></div>
        </form>` : '<div class="empty-hint">Không có cây vải nào để kiểm kê hoặc bạn không có quyền tạo mới.</div>'}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Lịch sử kiểm kê</h3>
        <table><thead><tr><th>Ngày kiểm</th><th>Mã cây</th><th>Mã vải</th><th>KG hệ thống</th><th>KG thực tế</th><th>Chênh lệch</th><th>Người kiểm</th><th>Ghi chú</th></tr></thead>
        <tbody>${history.map(h => `<tr><td>${fmtDate(h.NgayKiem)}</td><td>${escapeHtml(h.MaCay)}</td><td>${escapeHtml(h.MaVai)}</td>
          <td>${fmtNumber(h.KGHeThong)}</td><td>${fmtNumber(h.KGThucTe)}</td>
          <td>${Number(h.ChenhLech) !== 0 ? `<span class="badge ${Number(h.ChenhLech) < 0 ? 'danger' : 'warn'}">${fmtNumber(h.ChenhLech)}</span>` : '<span class="badge ok">0</span>'}</td>
          <td>${escapeHtml(h.NguoiKiem)}</td><td>${escapeHtml(h.GhiChu)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Chưa có lần kiểm kê nào</td></tr>'}</tbody></table>
      </div>`;

    themOTimTuDong(body);   // v9.05: ô tìm Mã cây / Mã vải / Người kiểm / Ghi chú ở Lịch sử kiểm kê
    function wireRemove() {
      body.querySelectorAll('.k-remove').forEach(btn => btn.onclick = () => {
        if (body.querySelectorAll('#kkRows > div').length > 1) btn.closest('[data-krow]').remove();
      });
    }
    const addBtn = document.getElementById('btnAddK');
    if (addBtn) { wireRemove(); addBtn.addEventListener('click', () => { document.getElementById('kkRows').insertAdjacentHTML('beforeend', rowTemplate()); wireRemove(); }); }

    const form = document.getElementById('kkForm');
    if (form) form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const items = Array.from(document.querySelectorAll('#kkRows > div')).map(r => ({
        cayId: r.querySelector('.k-cay').value, kgThucTe: r.querySelector('.k-kg').value, ghiChu: r.querySelector('.k-ghichu').value
      }));
      try {
        await apiPost('/api/khovai/kiemke', { ngayKiem: fd.get('ngayKiem'), items });
        toast('Đã lưu kiểm kê.', 'success'); render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // ---- In tem QR hang loat theo ngay nhap + in lai theo ma cay ----
  // v5.45: gửi tem tới máy in mạng (raw socket 9100, cấu hình ở "Cài đặt máy in mạng").
  async function printTemMang(rows) {
    const maCays = (rows || []).map(r => r.MaCay).filter(Boolean);
    if (!maCays.length) { toast('Không có cây vải để in.', 'error'); return; }
    try {
      const res = await apiPost('/api/khovai/print-tem', { maCays });
      toast('Đã gửi ' + ((res.data && res.data.printed) || maCays.length) + ' tem tới máy in mạng.', 'success');
    } catch (err) { toast(err.message, 'error'); }
  }
  async function openPrinterConfig() {
    let cfg = {};
    try { cfg = (await apiGet('/api/khovai/printer-config')).data || {}; } catch (e) { /* dùng mặc định */ }
    const modal = openModal(`
      <h3>Cài đặt máy in tem (qua mạng)</h3>
      <form id="pcForm">
        <div class="form-row"><label>Địa chỉ IP máy in</label><input name="ip" value="${escapeHtml(cfg.ip || '')}" placeholder="VD: 192.168.1.50"></div>
        <div class="form-row"><label>Cổng</label><input name="port" type="number" value="${cfg.port || 9100}"></div>
        <div class="form-row"><label>Khổ tem</label><select name="kho"><option value="doc" ${cfg.kho !== 'ngang' ? 'selected' : ''}>A6 dọc</option><option value="ngang" ${cfg.kho === 'ngang' ? 'selected' : ''}>A6 ngang</option></select></div>
        <div class="form-row"><label>Loại lệnh in</label><select name="loaiLenh"><option value="TSPL" ${cfg.loaiLenh !== 'ZPL' ? 'selected' : ''}>TSPL (TSC / Godex / Xprinter)</option><option value="ZPL" ${cfg.loaiLenh === 'ZPL' ? 'selected' : ''}>ZPL (Zebra)</option></select></div>
        <div class="form-row"><label>Độ phân giải (DPI)</label><select name="dpi"><option value="203" ${String(cfg.dpi) !== '300' ? 'selected' : ''}>203 dpi (phổ biến)</option><option value="300" ${String(cfg.dpi) === '300' ? 'selected' : ''}>300 dpi</option></select></div>
        <div class="form-row"><label style="font-weight:normal;"><input type="checkbox" name="enabled" ${cfg.enabled ? 'checked' : ''}> Bật in qua máy in mạng</label></div>
        <p style="font-size:12px;color:#888;">Máy in tem kết nối mạng LAN, cổng raw 9100. Chữ trên tem sẽ bỏ dấu tiếng Việt để in rõ.</p>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="pcCancel">Đóng</button>
          <button type="button" class="btn secondary" id="pcTest">🔌 Kiểm tra kết nối</button>
          <button type="submit" class="btn">💾 Lưu</button>
        </div>
      </form>`);
    modal.querySelector('#pcCancel').addEventListener('click', closeModal);
    modal.querySelector('#pcTest').addEventListener('click', async () => {
      const fd = new FormData(modal.querySelector('#pcForm'));
      try {
        const res = await apiPost('/api/khovai/printer-test', { ip: fd.get('ip'), port: fd.get('port') });
        toast(res.message || 'Kết nối được máy in.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });
    modal.querySelector('#pcForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiPost('/api/khovai/printer-config', { ip: fd.get('ip'), port: fd.get('port'), kho: fd.get('kho'), loaiLenh: fd.get('loaiLenh'), dpi: fd.get('dpi'), enabled: fd.get('enabled') === 'on' });
        toast('Đã lưu cấu hình máy in.', 'success'); closeModal();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  async function renderTem(perm) {
    const body = document.getElementById('kvBody');
    body.innerHTML = `
      ${perm.canEdit ? '<div style="margin-bottom:10px;"><button class="btn small secondary" id="btnPrinterCfg">⚙️ Cài đặt máy in mạng</button></div>' : ''}
      <div class="card" style="max-width:560px;">
        <h3 style="margin-top:0;">In tem QR theo ngày nhập</h3>
        <div class="form-row"><label>Chọn ngày nhập</label><input type="date" id="temDate" value="${homNayISO()}"></div>
        <div class="form-row"><label>Khổ tem (A6)</label>
          <label style="margin-right:16px;font-weight:normal;"><input type="radio" name="temKho" value="doc" checked> Khổ dọc</label>
          <label style="font-weight:normal;"><input type="radio" name="temKho" value="ngang"> Khổ ngang</label>
        </div>
        <button class="btn" id="btnLoadTem">Tải danh sách</button>
        <div id="temResult" style="margin-top:14px;"></div>
      </div>
      <div class="card" style="max-width:560px;">
        <h3 style="margin-top:0;">In lại tem theo mã cây</h3>
        <div class="form-row"><label>Gõ mã cây cần in lại</label><input type="text" id="temCaySearch" placeholder="VD: VAI010726001"></div>
        <div id="temCayResult" style="margin-top:10px;"></div>
      </div>`;

    function khoInDaChon() {
      const el = body.querySelector('input[name="temKho"]:checked');
      return el ? el.value : 'doc';
    }

    const cfgBtn = document.getElementById('btnPrinterCfg');
    if (cfgBtn) cfgBtn.addEventListener('click', openPrinterConfig);

    document.getElementById('btnLoadTem').addEventListener('click', async () => {
      const ngay = document.getElementById('temDate').value;
      if (!ngay) return;
      const res = await apiGet('/api/khovai/rolls?available=false&ngayNhap=' + ngay);
      const rows = res.data;
      const resultEl = document.getElementById('temResult');
      if (!rows.length) { resultEl.innerHTML = '<div class="empty-hint">Không có cây vải nào nhập ngày này</div>'; return; }
      resultEl.innerHTML = `<p>Tìm thấy <b>${rows.length}</b> tem. <button class="btn" id="btnPrintTem">In tem (máy tính)</button> <button class="btn secondary" id="btnPrintTemMang">🖨️ In qua máy in mạng</button></p>`;
      document.getElementById('btnPrintTem').addEventListener('click', () => printTemHangLoat(rows, khoInDaChon()));
      document.getElementById('btnPrintTemMang').addEventListener('click', () => printTemMang(rows));
    });

    // In lai theo ma cay: dung lai cache tu tab "Ton theo cay" neu con, khong thi tai lai tu API
    document.getElementById('temCaySearch').addEventListener('input', async (e) => {
      const q = e.target.value.trim().toLowerCase();
      const resultEl = document.getElementById('temCayResult');
      if (!q) { resultEl.innerHTML = ''; return; }
      if (!rollsAllCache) rollsAllCache = (await apiGet('/api/khovai/rolls?available=false')).data;
      const found = rollsAllCache.filter(r => r.MaCay.toLowerCase().includes(q));
      if (!found.length) { resultEl.innerHTML = '<div class="empty-hint">Không tìm thấy cây vải phù hợp</div>'; return; }
      if (found.length > 1) {
        resultEl.innerHTML = `<div class="empty-hint">Tìm thấy ${found.length} cây phù hợp, vui lòng gõ chính xác hơn để còn đúng 1 kết quả</div>`;
        return;
      }
      const r = found[0];
      resultEl.innerHTML = `<p>${escapeHtml(r.MaCay)} — ${escapeHtml(r.TenLoaiVai)} - ${escapeHtml(r.TenMau)} (còn ${fmtNumber(r.KGCon)} KG)
        <button class="btn small" id="btnPrintOne">In tem (máy tính)</button> <button class="btn small secondary" id="btnPrintOneMang">🖨️ Máy in mạng</button></p>`;
      document.getElementById('btnPrintOne').addEventListener('click', () => printTemHangLoat([r], khoInDaChon()));
      document.getElementById('btnPrintOneMang').addEventListener('click', () => printTemMang([r]));
    });
  }

  // In tem kho A6 (105mm x 148mm), moi tem 1 trang. khoIn = 'doc' (mac dinh, anh QR tren - info duoi)
  // hoac 'ngang' (anh QR va info nam ngang, @page doi chieu 148mm x 105mm).
  /* v5.73: NỘI DUNG MÃ QR TRÊN TEM — trước đây QR chỉ chứa MÃ CÂY, nên quét vào phiếu nhập không có
     thông tin gì để điền. Nay QR mang thêm khổ vải / KG / số mét theo dạng key=value mà form nhập đọc
     được (xem docNoiDungQR trong openNhapCreateModal).
     CỐ Ý KHÔNG nhét Loại vải/Màu vào QR: tên có DẤU tiếng Việt, máy quét cầm tay (kiểu bàn phím) hay
     gõ sai dấu. Loại vải/Màu được máy chủ suy ra từ tiền tố mã cây (route /tracuu-macay) nên vẫn đủ.
     Tem in TỪ BẢN NÀY TRỞ ĐI có thông tin đầy đủ; tem in trước đó vẫn quét được (chỉ có mã cây). */
  /* ==============================================================================================
     v5.73 — ĐỌC NỘI DUNG MÃ QR TRÊN TEM CÂY VẢI (dùng CHUNG cho mọi chỗ quét)
     Tem in từ v5.73 mang chuỗi "MaCay=..;Kho=..;KG=..;Met=.." — tem in TRƯỚC đó chỉ có mã cây trơn.
     BẤT KỲ nơi nào quét QR cũng phải đi qua maCayTuQR() trước khi so với MaCay; nếu so trực tiếp
     với cả chuỗi payload thì tem mới sẽ "không tìm thấy cây nào".
     ============================================================================================== */
  function docNoiDungQRVai(text) {
    const s = String(text || '').trim();
    if (!s) return {};
    if (s.startsWith('{')) { try { return JSON.parse(s); } catch (e) { /* không phải JSON */ } }
    /* v5.76 SỬA: trước đây đòi PHẢI có dấu ; | hoặc xuống dòng mới coi là key=value. Tem của cây
       KHÔNG khai khổ/KG/mét chỉ có đúng 1 cặp "MaCay=XXX" (không có dấu ;) nên bị coi là chữ trơn
       => mã cây thành cả chuỗi "MaCay=XXX" => quét không khớp cây nào. Nay chỉ cần có dấu = hoặc :
       và tách được ít nhất 1 cặp thì hiểu là key=value. */
    if (/[=:]/.test(s)) {
      const o = {};
      s.split(/[;|\n]+/).forEach(p => {
        const m = p.split(/[=:]/);
        if (m.length >= 2 && m[0].trim()) o[m[0].trim().toLowerCase()] = m.slice(1).join('=').trim();
      });
      if (Object.keys(o).length) return o;
    }
    return { macay: s };
  }
  /* v5.76: tìm cây theo mã QUÉT ĐƯỢC — so sánh đã CHUẨN HOÁ (bỏ khoảng trắng đầu/cuối + không phân
     biệt hoa thường). Đây là gốc của lỗi "quét báo không có nhưng gõ tìm vẫn ra": ô gõ-tìm so khớp
     kiểu "chứa" và không phân biệt hoa thường, còn code quét cũ so === tuyệt đối nên lệch 1 khoảng
     trắng hay 1 chữ hoa là trượt. Bước cuối thử khớp kiểu "chứa" cho tem in bị cắt mất ký tự. */
  function timCayTheoMa(danhSach, text) {
    const ma = String(maCayTuQR(text) || text || '').trim().toUpperCase();
    if (!ma) return null;
    const chuan = (v) => String(v == null ? '' : v).trim().toUpperCase();
    return (danhSach || []).find(r => chuan(r.MaCay) === ma)
      || (danhSach || []).find(r => chuan(r.MaCay).includes(ma) || ma.includes(chuan(r.MaCay)))
      || null;
  }
  /* Quét không thấy trong danh sách cho phép -> tra cứu để nói ĐÚNG nguyên nhân, thay vì gộp 3 lý do
     ("hết hàng / không đúng loại vải / không có mã") vào 1 câu như trước. */
  async function baoLoiQuetCay(text) {
    const ma = String(maCayTuQR(text) || text || '').trim();
    if (!ma) { toast('Không đọc được mã từ QR.', 'error'); return; }
    let tra = null;
    try { tra = (await apiGet('/api/khovai/tracuu-macay?maCay=' + encodeURIComponent(ma))).data; } catch (e) { }
    if (!tra || !tra.daTonTai) { toast(`Không có mã cây "${ma}" trong kho vải.`, 'error'); return; }
    const c = tra.cay || {};
    if (Number(c.KGCon) <= 0) {
      toast(`Cây "${ma}" ĐÃ HẾT (${c.TenLoaiVai || ''} ${c.TenMau || ''} — nhập ${fmtNumber(c.KGNhap)}, đã xuất ${fmtNumber(c.KGDaXuat)}).`, 'error');
      return;
    }
    toast(`Cây "${ma}" còn ${fmtNumber(c.KGCon)} KG nhưng là ${c.TenLoaiVai || ''} ${c.TenMau || ''} — ` +
      `KHÔNG khớp Loại vải/Màu đã khai trong Cấu trúc vải của đơn hàng đang chọn.\n` +
      `Muốn xuất cây này: bỏ chọn đơn hàng (xuất tự do), hoặc sửa Cấu trúc vải ở Ra lệnh sản xuất.`, 'error');
  }
  function layTruongQR(o, ...tenList) {
    for (const t of tenList) {
      for (const k of Object.keys(o)) {
        if (k.toLowerCase().replace(/[\s_-]/g, '') === t) {
          const v = o[k];
          if (v !== '' && v != null) return v;
        }
      }
    }
    return null;
  }
  function maCayTuQR(text) {
    return String(layTruongQR(docNoiDungQRVai(text), 'macay', 'ma', 'code', 'id') || '').trim();
  }

  /* v5.80: sau khi thêm dòng mới -> đưa con trỏ vào Ô ĐẦU TIÊN của dòng đó.
     Phải chờ 1 nhịp: mọi <select> trong modal được enhanceSelects (v5.51) thay bằng ô gõ-tìm qua
     MutationObserver (chạy sau, không đồng bộ) — focus ngay lập tức sẽ bắt được <select> đã bị ẩn. */
  /* v5.89 — KG KHÔNG CÒN BẮT BUỘC ở phiếu nhập/xuất vải (có nhà cung cấp giao theo mét, có nơi theo kg,
     có nơi ghi cả hai). Đổi lại phải kiểm tra khi Lưu: MỖI DÒNG ít nhất có KG hoặc Số mét > 0 —
     nếu không, dòng đó vô nghĩa (và ở phiếu xuất backend sẽ bỏ qua im lặng).
     Trả về CHỈ SỐ dòng đầu tiên bị thiếu (0-based), -1 nếu mọi dòng đều hợp lệ. */
  function dongThieuSoLuong(ds, fKg, fMet) {
    return (ds || []).findIndex(d => !(Number(d[fKg]) > 0) && !(Number(d[fMet]) > 0));
  }
  function canhBaoThieuSoLuong(ds, fKg, fMet, tenKg) {
    const i = dongThieuSoLuong(ds, fKg, fMet);
    if (i < 0) return false;
    toast(`Dòng ${i + 1}: phải nhập ${tenKg} hoặc Số mét (ít nhất một trong hai).`, 'error');
    return true;
  }

  /* v5.93: DÒNG TỔNG CỘNG (số kg + số mét) cho phiếu nhập/xuất vải — dùng chung cho cả cửa sổ xem
     chi tiết lẫn bản in, để 4 chỗ luôn cộng giống hệt nhau. `soCotTruoc` = số cột đứng trước cột KG
     (dùng cho colspan của ô chữ "TỔNG CỘNG"), `soCotSau` = số cột trống phía sau cột Số mét. */
  function congKgMet(lines, fKg, fMet) {
    return (lines || []).reduce((t, r) => ({
      kg: t.kg + (Number(r[fKg]) || 0),
      met: t.met + (Number(r[fMet]) || 0)
    }), { kg: 0, met: 0 });
  }
  /* `coCotMet` (v8.91): bảng in phiếu TRẢ NCC không còn cột "Số mét", nên dòng tổng chỉ đặt MỘT ô.
     Bất biến phải giữ: soCotTruoc + (số ô tổng) + soCotSau === tổng số cột của tiêu đề. Lệch là
     dòng TỔNG rơi nhầm cột — số vẫn ra nên không ai thấy ngay (bài học v8.12 tfoot lệch cột). */
  function dongTongKgMet(lines, fKg, fMet, soCotTruoc, soCotSau, coCotMet) {
    const t = congKgMet(lines, fKg, fMet);
    const hienMet = coCotMet !== false;
    return `<tr data-tong style="font-weight:700;background:#f1f3f4;">
      <td colspan="${soCotTruoc}" style="text-align:right;">TỔNG CỘNG</td>
      <td style="text-align:right;">${fmtNumber(Math.round(t.kg * 100) / 100)}</td>
      ${hienMet ? `<td style="text-align:right;">${t.met ? fmtNumber(Math.round(t.met * 100) / 100) : ''}</td>` : ''}
      ${soCotSau > 0 ? `<td colspan="${soCotSau}"></td>` : ''}</tr>`;
  }

  /* ================================================================================================
     v7.61 — TIỀN CỦA CÂY VẢI. MỘT bản duy nhất cho cả màn xem lẫn bản in.
     Ưu tiên `ThanhTien` do BACKEND trả về (backend/utils/tienVaiNhap.js — cùng biểu thức mà công nợ
     nhà cung cấp dùng để ghi nợ). Chỉ tự nhân khi backend chưa trả trường đó, để màn hình vẫn chạy
     với bản backend cũ.
     ⚠️ Công thức là KG × đơn giá. `SoMet` KHÔNG tham gia — cây chỉ khai mét thì ra 0, và công nợ NCC
     cũng đang ghi 0 cho cây đó. Giữ nguyên để hai bên khớp; nhưng phải NÊU RA chứ không hiện số 0
     trơ trọi, nên có laTienNghiNgoVai(). */
  /* v7.62: đơn giá tính theo Kg hay Mét là của CẢ PHIẾU (PhieuNhapVai.DonViTinhGia).
     Vải mua theo mét khai số mét, bỏ trống KG — trước v7.62 chỉ có công thức KG × giá nên loại vải
     này ra tiền 0 ở CẢ phiếu LẪN công nợ NCC. */
  function laTinhTheoMet(dvt) { return String(dvt || '').trim().toLowerCase() === 'met'; }
  function nhanDonViGia(dvt) { return laTinhTheoMet(dvt) ? 'm' : 'kg'; }
  function soLuongTinhTien(r, dvt) {
    return laTinhTheoMet(dvt) ? (Number(r && r.SoMet) || 0) : (Number(r && r.KGNhap) || 0);
  }
  function tienCuaCay(r, dvt) {
    if (!r) return 0;
    if (r.ThanhTien != null) return Number(r.ThanhTien) || 0;
    return soLuongTinhTien(r, dvt) * (Number(r.DonGiaNhap) || 0);
  }
  /* Đã khai đơn giá mà số lượng dùng để tính tiền = 0, TRONG KHI đơn vị kia lại có số -> gần như
     chắc chắn khai nhầm đơn vị (hoặc quên nhập), không phải hàng cho không. */
  function laTienNghiNgoVai(r, dvt) {
    if (!r || (Number(r.DonGiaNhap) || 0) <= 0) return false;
    if (soLuongTinhTien(r, dvt) > 0) return false;
    return laTinhTheoMet(dvt) ? (Number(r.KGNhap) || 0) > 0 : (Number(r.SoMet) || 0) > 0;
  }
  function tongTienCay(lines, dvt) {
    return (lines || []).reduce((s, r) => s + tienCuaCay(r, dvt), 0);
  }
  /* ================================================================================================
     🔴 v10.80 (Nguyen 8/12/2026: *"chỗ cước vận chuyển nếu danh mục NCC đã điền cước vận chuyển thì
     hiển thị ra luôn, có thể sửa được hoặc đánh tay"*).

     Phần NGHIỆP VỤ đã có từ v9.36: ô phí để TRỐNG ⇒ máy chủ tự áp đơn giá của NCC. Đây chỉ là phần
     NHÌN THẤY — điền sẵn con số vào ô để sửa được ngay.

     Con số lấy từ route `/api/khovai/ncc/:id/phivc`, mà route đó gọi LẠI `tienVaiNhap.phiVCTheoNCC`
     — nên số hiện trên màn LUÔN bằng số máy chủ sẽ ghi, kể cả luật "lệch đơn vị thì không áp".
     KHÔNG chép công thức sang JS (CLAUDE.md §0.2).

     🔴 BA THỨ KHÔNG ĐƯỢC ĐÈ:
       · ô người dùng đã GÕ TAY (kể cả số 0 — 0 nghĩa là "chuyến này không mất cước");
       · bản chụp phí của cây ĐÃ NHẬP khi mở form Sửa phiếu (v9.36: sửa giá ở danh mục NCC không hồi tố);
       · ô của phiếu đang khôi phục từ bản nháp.
     Chỉ điền ô TRỐNG, và đánh dấu `data-tu-ncc` để lần đổi NCC/đơn vị sau còn biết ô nào của mình.
     ============================================================================================== */
  async function dienPhiVCTheoNCC(modal) {
    if (!modal) return;
    const oNcc = modal.querySelector('[name="nccId"]');
    if (!oNcc) return;
    const oDvt = modal.querySelector('[name="donViTinhGia"]');
    const oGc = modal.querySelector('#phivcGhiChu');
    let d = { donGia: 0, lyDo: '', coCot: true };
    if (oNcc.value) {
      try {
        d = (await apiGet(`/api/khovai/ncc/${encodeURIComponent(oNcc.value)}/phivc`
          + `?donViTinhGia=${encodeURIComponent((oDvt && oDvt.value) || 'Kg')}`)).data || d;
      } catch (e) { d = { donGia: 0, lyDo: '', coCot: true }; }   // lỗi mạng: giữ hành vi cũ, KHÔNG chặn nhập kho
    }
    const so = Number(d.donGia) || 0;
    modal.querySelectorAll('.r-phivc').forEach(o => {
      if (so > 0) {
        if (o.value === '' || o.dataset.tuNcc === '1') { o.value = so; o.dataset.tuNcc = '1'; }
      } else if (o.dataset.tuNcc === '1') { o.value = ''; delete o.dataset.tuNcc; }
      o.placeholder = so > 0 ? `${so} (theo NCC)` : 'theo NCC';
    });
    if (oGc) {
      oGc.innerHTML = !oNcc.value ? ''
        : so > 0 ? `Phí vận chuyển theo danh mục NCC: <b>${fmtTien(so)} đ/${escapeHtml(nhanDonViGia((oDvt && oDvt.value) || 'Kg'))}</b> — đã điền sẵn vào cột <b>Phí VC</b>, sửa tay được từng cây.`
        : (d.lyDo ? `<span style="color:#b06000;">${escapeHtml(d.lyDo)}.</span>`
                  : 'NCC này chưa khai cước vận chuyển ở Danh mục → Nhà cung cấp.');
    }
  }

  /* Ô chọn "Đơn giá tính theo" ở đầu form Tạo / Sửa phiếu. Một ô cho CẢ phiếu (người dùng đã chốt),
     nên phiếu trộn cả vải mua theo Kg lẫn theo mét thì phải tách thành hai phiếu. */
  function oDonViTinhGiaHtml(dvtHienTai) {
    const met = laTinhTheoMet(dvtHienTai);
    return `<div class="form-row"><label>Đơn giá tính theo</label>
      <select name="donViTinhGia" id="nhDonViTinhGia">
        <option value="Kg"${met ? '' : ' selected'}>Kg — tiền = KG nhập × đơn giá</option>
        <option value="Met"${met ? ' selected' : ''}>Mét — tiền = số mét × đơn giá</option>
      </select>
      <div class="empty-hint" style="margin-top:2px;text-align:left;">Áp cho <b>cả phiếu</b>. Đây cũng là số mà <b>công nợ nhà cung cấp</b> ghi nợ — đổi ở đây là đổi luôn số nợ của phiếu này.</div></div>`;
  }
  /* Dòng TỔNG TIỀN của bảng. `soCotTruoc` + 1 + `soCotSau` PHẢI bằng số cột tiêu đề — cùng ràng buộc
     với dongTongKgMet(), sai là bảng lệch cột mà trình duyệt không báo gì. */
  function khoiTongTienHtml(lines, soCotTruoc, soCotSau, dvt) {
    const t = tongTienCay(lines, dvt);
    const nghiNgo = (lines || []).filter(r => laTienNghiNgoVai(r, dvt)).length;
    return `<tr data-tong style="font-weight:700;background:#fff7e6;">
      <td colspan="${soCotTruoc}" style="text-align:right;">TỔNG TIỀN <span style="font-weight:400;font-size:11px;">(đơn giá theo ${escapeHtml(nhanDonViGia(dvt))})</span></td>
      <td style="text-align:right;">${fmtTien(t)} đ</td>
      ${soCotSau > 0 ? `<td colspan="${soCotSau}">${nghiNgo
        ? `<span style="font-weight:400;font-size:11px;color:#c62828;">${nghiNgo} cây có đơn giá nhưng ${laTinhTheoMet(dvt) ? 'số mét' : 'KG'} = 0</span>` : ''}</td>` : ''}</tr>`;
  }

  function focusODauDong(row) {
    if (!row) return;
    setTimeout(() => {
      const el = row.querySelector('.ss-input, input:not([type=hidden]):not([readonly]), select');
      if (el) { el.focus(); try { el.select(); } catch (e) { } }
    }, 30);
  }

  function noiDungTemQR(r) {
    const kho = (r.KhoVai != null && r.KhoVai !== '') ? r.KhoVai : r.KhoVaiThucTe;
    const p = ['MaCay=' + String(r.MaCay || '')];
    if (kho != null && kho !== '') p.push('Kho=' + kho);
    if (r.KGNhap != null && r.KGNhap !== '') p.push('KG=' + r.KGNhap);
    if (r.SoMet != null && r.SoMet !== '') p.push('Met=' + r.SoMet);
    return p.join(';');
  }
  function anhQRTem(r) {
    return 'https://quickchart.io/qr?text=' + encodeURIComponent(noiDungTemQR(r));
  }

  function printTemHangLoat(rows, khoIn) {
    const ngang = khoIn === 'ngang';
    const pageSize = ngang ? '148mm 105mm' : '105mm 148mm';
    const cards = rows.map(r => `
      <div class="tem-card ${ngang ? 'ngang' : 'doc'}">
        <div class="tem-qr-wrap"><img src="${anhQRTem(r)}" class="tem-qr"></div>
        <div class="tem-info-wrap">
          <div class="tem-ma">${escapeHtml(r.MaCay)}</div>
          <div class="tem-info">${escapeHtml(r.TenLoaiVai)} - ${escapeHtml(r.TenMau)}</div>
          ${/* v5.75: BỎ dòng trống, khớp đúng tem in qua máy in mạng (temInfoVN ở backend/routes/khovai.js).
                Sửa danh sách dòng ở đây thì phải sửa cả bên đó, nếu không 2 tem lại lệch nhau. */''}
          ${(r.KhoVai != null && r.KhoVai !== '') || (r.KhoVaiThucTe != null && r.KhoVaiThucTe !== '') ? `<div class="tem-info">Khổ vải: ${fmtNumber((r.KhoVai != null && r.KhoVai !== '') ? r.KhoVai : r.KhoVaiThucTe)} cm</div>` : ''}
          ${r.KGNhap != null && r.KGNhap !== '' ? `<div class="tem-info">KG nhập: ${fmtNumber(r.KGNhap)}</div>` : ''}
          ${r.SoMet != null && r.SoMet !== '' ? `<div class="tem-info">Số mét: ${fmtNumber(r.SoMet)}</div>` : ''}
          <div class="tem-info">Ngày nhập: ${fmtDate(r.NgayNhap)}</div>
        </div>
      </div>`).join('');
    // v5.8: doi tu window.open('', '_blank') + document.write + <script>window.print()</script> (KHONG
    // co null-check - se loi neu bi popup blocker chan - VA la 1 nguyen nhan gay "treo/chuyen qua tab in,
    // khong thao tac duoc tab chinh" - xem ghi chu chi tiet tren printHtml() trong common.js) sang
    // printHtml() dung <iframe> an: khong tao tab/window moi nen khong bi trinh duyet tu chuyen tab, va
    // khong bi popup blocker can thiep.
    printHtml('In tem QR', cards, {
      noLetterhead: true,
      /* v11.29 (Nguyen 23/12: "tem vải bị tràn 2 trang giấy"): PHẢI có khongSoTrang — cùng luật đã ghi ở
         module.temnhan.js. Thiếu nó thì printHtml rót tem vào khối .p-page cao theo A4 (277mm trừ dải số
         trang ≈ 1021px) để in "Trang 1 / 1"; trên giấy A6 vùng in chỉ 136mm (≈ 514px) nên khối đó tràn
         sang tờ thứ hai: tờ 2 trắng, chỉ có dòng số trang. Tem là giấy MỘT trang, mỗi tem một tờ. */
      khongSoTrang: true,
      extraStyle: `
        @page { size: ${pageSize}; margin: 6mm; }
        * { box-sizing: border-box; }
        body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
        /* v5.45.2: dùng CHIỀU CAO CỐ ĐỊNH theo mm (bằng vùng in A6 trừ lề 6mm) thay cho min-height:100vh —
           trên iPad/mobile Safari 'vh' tính theo viewport màn hình (không phải trang A6) làm tem bị lệch/tràn
           sang trang khác; dùng mm cố định thì in trên điện thoại KHỚP với máy tính. */
        html, body { height: auto; }
        .tem-card { width: 100%; height: ${ngang ? '92mm' : '135mm'}; display: flex; align-items: center; justify-content: center; text-align: center; page-break-after: always; overflow: hidden; }
        .tem-card:last-child { page-break-after: auto; }
        .tem-card.doc { flex-direction: column; gap: 2mm; justify-content: center; }
        .tem-card.ngang { flex-direction: row; gap: 6mm; align-items: center; padding: 0 4mm; }
        .tem-qr-wrap { flex-shrink: 0; }
        /* v5.0: tem phu khoang 80% kho giay A6 - kho giay 105x148mm (hoac 148x105mm khi ngang), tru
           6mm le moi ben con lai 93x136mm (hoac 136x93mm) vung in duoc; 75mm ~ 80% canh ngan cua vung
           do, nen QR + chu chiem phan lon to giay thay vi 140px (~37mm) nho nhu truoc.
           v5.3 (muc 3): khổ NGANG rieng QR nho hon (55mm thay vi 75mm dung chung voi kho doc) vi
           chieu rong con lai cho chu qua hep (136mm - 75mm QR - gap = chi ~51mm), lam chu bi tran/mat
           chu; giam QR + rieng font nho hon + .tem-info-wrap co lai duoc (min-width:0 + break-word) de
           chu LUON XUONG DONG gon trong phan con lai thay vi bi cat/tran ra ngoai trang. */
        /* v5.45.3: phóng CÂN ĐỐI cho ĐẦY khổ A6 (giữ đủ thông tin) — QR to hơn + chữ lớn hơn. Đơn vị mm/pt
           cố định để in trên điện thoại KHỚP máy tính. */
        /* v5.51: QR 74mm cả dọc & ngang.
           v5.74 (theo yêu cầu): GIẢM 50% -> 37mm. Dùng đơn vị mm cố định nên in từ ĐIỆN THOẠI và
           từ MÁY TÍNH ra kích thước GIỐNG NHAU (không dùng px/vh vì phụ thuộc màn hình thiết bị). */
        .tem-card.doc .tem-qr { width: 37mm; height: 37mm; }
        .tem-card.ngang .tem-qr { width: 37mm; height: 37mm; }
        .tem-info-wrap { text-align: left; min-width: 0; overflow-wrap: break-word; word-break: break-word; }
        .tem-card.doc .tem-info-wrap { text-align: center; }
        .tem-card.ngang .tem-info-wrap { flex: 1; }
        .tem-ma { font-weight: bold; margin-bottom: 8px; }
        .tem-card.doc .tem-ma { font-size: 16pt; }
        .tem-card.ngang .tem-ma { font-size: 22pt; }
        .tem-info { margin-top: 6px; }
        .tem-card.doc .tem-info { font-size: 10pt; }
        .tem-card.ngang .tem-info { font-size: 12pt; line-height: 1.4; }
      `
    });
  }

  /* v5.69: cho phân hệ khác gọi sang — mở form "Tạo phiếu xuất kho vải" với đơn hàng chọn sẵn.
     Dùng ở Quản lý sản xuất > Chỉ định vải SX (nút "📦 Xuất kho theo chỉ định"). */
  async function openXuatFormChoDon(maDH) {
    await openXuatCreateModal(null, maDH);
  }

  return { render, getTabs, openXuatFormChoDon };
})();
