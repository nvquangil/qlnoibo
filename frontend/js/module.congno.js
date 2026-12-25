// Phan he QUAN LY CONG NO (v6.23): Phieu thu / Phieu chi / Cong no khach hang / Cong no NCC / Dieu chinh
/* v11.58 (Nguyen 25/12/2026: "thêm phân hệ Sổ Quỹ chuyển chức năng phiếu thu, phiếu chi, sổ quỹ, khoản vay ngân hàng trong quản lý
   công nợ sang"): CÙNG FILE NÀY phục vụ HAI phân hệ — SOQUY (phieuthu, phieuchi, soquy, khoanvay) và CONGNO (congnokh, congnoncc,
   congnogiacong, dieuchinh). Không tách file: mã dùng chung (danh mục dm, in phiếu, sổ chi tiết, chứng từ) sẽ thành hai bản (§0.2).
   window.ModuleSoQuy = ModuleCongNo.soQuy (app.js đăng ký mã SOQUY). Quyền đọc theo phân hệ ĐANG MỞ (maPhanHe trong render). */
window.ModuleCongNo = (function () {
  let activeTab = 'phieuthu';
  const TAB_SOQUY = ['phieuthu', 'phieuchi', 'soquy', 'khoanvay'];   // v11.58: bốn tab thuộc phân hệ Sổ quỹ
  let container, currentUser;
  let dm = { khachHang: [], ncc: [], nhaGiaCong: [], taiKhoan: [], nganHang: [], nhanVien: [] };

  /* v11.58: tab của phân hệ CONGNO — phiếu thu/chi, sổ quỹ, khoản vay đã sang SOQUY (getTabsSoQuy). */
  function getTabs() {
    return [
      { key: 'congnokh', label: 'Công nợ khách hàng' },
      { key: 'congnoncc', label: 'Công nợ nhà cung cấp' },
      // v7.53 (migration_v691): phải trả lấy từ chính Bảng lương gia công / in thêu (SL NHẬN × đơn giá).
      { key: 'congnogiacong', label: 'Công nợ nhà gia công / in thêu' },
      { key: 'dieuchinh', label: 'Điều chỉnh công nợ' }
    ];
  }
  /* v11.58: tab của phân hệ SOQUY (mã chức năng giữ nguyên — migration_v942 chỉ đổi ModuleCode của 4 dòng ChucNang). */
  function getTabsSoQuy() {
    return [
      { key: 'phieuthu', label: 'Phiếu thu' },
      { key: 'phieuchi', label: 'Phiếu chi' },
      { key: 'soquy', label: 'Sổ quỹ' },
      // v11.21 (Nguyen: "vậy theo dõi các khoản vay ở đâu"): danh sách + lịch trả từng khoản vay.
      { key: 'khoanvay', label: '🏦 Khoản vay ngân hàng' }
    ];
  }

  async function render(el, user, tabKey, maPhanHe) {
    container = el; currentUser = user;
    if (tabKey) activeTab = tabKey;
    /* v11.58: quyền đọc theo phân hệ đang mở — SOQUY cho 4 tab quỹ, CONGNO cho phần công nợ; không truyền thì suy từ tab.
       Mở CONGNO với tab quỹ (bookmark cũ #CONGNO/phieuthu) ⇒ về Công nợ khách hàng; mở SOQUY với tab công nợ ⇒ về Phiếu thu. */
    const ma = maPhanHe || (TAB_SOQUY.includes(activeTab) ? 'SOQUY' : 'CONGNO');
    if (ma === 'CONGNO' && TAB_SOQUY.includes(activeTab)) activeTab = 'congnokh';
    if (ma === 'SOQUY' && !TAB_SOQUY.includes(activeTab)) activeTab = 'phieuthu';
    const rawPerm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions[ma] || {});
    const perm = effectivePerm(user, ma, activeTab, rawPerm);
    container.innerHTML = '<div id="cnBody"><div class="empty-hint">Đang tải...</div></div>';

    // Danh mục dùng chung cho mọi tab (tải lại mỗi lần render để không hiện danh mục cũ).
    try {
      const [kh, ncc, ngc, tk, nh, nv] = await Promise.all([
        apiGet('/api/danhmuc/khachhang').catch(() => ({ data: [] })),
        apiGet('/api/danhmuc/nhacungcap').catch(() => ({ data: [] })),
        apiGet('/api/danhmuc/nhagiacong').catch(() => ({ data: [] })),
        apiGet('/api/congno/taikhoan').catch(() => ({ data: [] })),
        apiGet('/api/congno/taikhoannganhang').catch(() => ({ data: [] })),   // v6.24
        /* v9.32: lấy qua CHÍNH phân hệ Công nợ, KHÔNG qua /api/danhmuc/nhanvien — endpoint đó gác
           bằng quyền DANHMUC mà người lập phiếu chi thường không có ⇒ danh sách rỗng, không chọn
           được ai và chẳng báo gì (bài học v9.27). */
        apiGet('/api/congno/nhanvien').catch(() => ({ data: [] }))
      ]);
      dm = { khachHang: kh.data || [], ncc: ncc.data || [], nhaGiaCong: ngc.data || [],
             taiKhoan: tk.data || [], nganHang: nh.data || [], nhanVien: nv.data || [] };
    } catch (e) { /* vẫn render được, chỉ thiếu dropdown */ }

    if (activeTab === 'phieuthu') return renderPhieuThu(perm);
    if (activeTab === 'phieuchi') return renderPhieuChi(perm);
    if (activeTab === 'congnokh') return renderCongNoKH(perm);
    if (activeTab === 'congnoncc') return renderCongNoNCC(perm);
    if (activeTab === 'congnogiacong') return renderCongNoGiaCong(perm);   // v7.53
    if (activeTab === 'soquy') return renderSoQuy(perm);
    if (activeTab === 'khoanvay') return renderKhoanVay(perm);   // v11.21
    return renderDieuChinh(perm);
  }

  const HINH_THUC = ['Tiền mặt', 'Chuyển khoản'];
  // v6.54: chỉ PHIẾU THU có thêm hình thức này (phiếu chi không tự chuyển thẳng cho ai được).
  const HT_CHUYEN_THANG = 'Chuyển thẳng';
  /* ---- v11.58: CHUYỂN QUỸ NỘI BỘ nằm NGAY TRONG phiếu thu (Loại đối tượng) và phiếu chi (Chi cho) — không còn nút riêng.
     Nguyen 25/12: "phần chuyển quỹ nội bộ không làm chức năng riêng mà làm cả 2 trong phiếu thu và phiếu chi".
     Vẫn đi ĐÚNG route POST /api/congno/chuyenquy (v7.95: backend sinh CẶP phiếu chi + thu buộc nhau, kiểm tài khoản thật, chặn cùng quỹ)
     — form chỉ gom tham số. Ở phiếu THU: phiếu này là quỹ ĐÍCH (Hình thức + số TK), ô thêm = quỹ NGUỒN. Ở phiếu CHI: phiếu này là
     quỹ NGUỒN, ô thêm = quỹ ĐÍCH. thamSoChuyenQuy là hàm THUẦN (bộ kiểm chạy thật). */
  const NHAN_CHUYEN_QUY = 'Chuyển quỹ nội bộ';
  const LOI_SUA_CQ = 'Cặp phiếu chuyển quỹ nội bộ không sửa trực tiếp được — xoá PHIẾU THU của cặp (phiếu chi đi kèm tự mất) rồi lập lại.';
  function oQuyHtml(pre, loaiMacDinh, nh) {
    const ds = nh || dm.nganHang || [];
    const optNH = ds.map(t => `<option value="${t.TaiKhoanNHID}"${t.MacDinh ? ' selected' : ''}>${escapeHtml(t.TenNganHang + ' — ' + t.SoTaiKhoan + (t.ChuTaiKhoan ? ' (' + t.ChuTaiKhoan + ')' : ''))}</option>`).join('');
    return `<select name="${pre}Loai" id="${pre}Loai">
        <option value="TienMat"${loaiMacDinh === 'TienMat' ? ' selected' : ''}>Quỹ tiền mặt (két)</option>
        <option value="NganHang"${loaiMacDinh === 'NganHang' ? ' selected' : ''}>Tài khoản ngân hàng</option>
      </select>
      <div id="${pre}ONH" style="margin-top:6px;"><select name="${pre}TaiKhoanNHID" id="${pre}NH"><option value="">-- chọn tài khoản ngân hàng --</option>${optNH}</select></div>`;
  }
  /* Ô số tài khoản chỉ có nghĩa khi quỹ là NGÂN HÀNG — ẩn/hiện theo ô loại (pattern v6.24).
     🔴 Bật/tắt display trên DIV BỌC (#preONH), KHÔNG trên chính <select>: trang thay <select> bằng ô gõ tìm (.ss-combo) và giấu select
     gốc bằng display:none — đặt display='' lên select là nó hiện ra lần thứ hai cạnh ô gõ (bẫy đã ghi: qlnoibo-select-bi-thay-bang-input). */
  function ganDongBoQuy(modal, pre) {
    const oL = modal.querySelector('#' + pre + 'Loai'), oN = modal.querySelector('#' + pre + 'NH'), oHop = modal.querySelector('#' + pre + 'ONH');
    if (!oL || !oN || !oHop) return;
    const dongBo = () => { const hien = oL.value === 'NganHang'; oHop.style.display = hien ? '' : 'none'; if (!hien) oN.value = ''; };
    oL.addEventListener('change', dongBo);
    dongBo();
  }
  /* THUẦN: gom tham số cho POST /chuyenquy. nguon / dich = { loai: 'TienMat'|'NganHang', tknh }. Trả { loi } khi thiếu số TK ngân hàng,
     hai quỹ là một, hay số tiền ≤ 0 (backend chặn lại lần nữa — đây để người dùng thấy ngay). */
  function thamSoChuyenQuy(chung, nguon, dich) {
    const q = (o, nhan) => {
      const loai = o && o.loai === 'NganHang' ? 'NganHang' : 'TienMat';
      const tknh = loai === 'NganHang' ? String((o && o.tknh) || '') : '';
      if (loai === 'NganHang' && !tknh) return { loi: 'Chọn NGÂN HÀNG cho ' + nhan + ' thì phải chọn số tài khoản.' };
      return { loai, tknh };
    };
    const n = q(nguon, 'quỹ nguồn'); if (n.loi) return { loi: n.loi };
    const d = q(dich, 'quỹ đích'); if (d.loi) return { loi: d.loi };
    if (n.loai === d.loai && n.tknh === d.tknh) return { loi: 'Quỹ nguồn và quỹ đích đang là cùng một quỹ — chọn hai quỹ khác nhau.' };
    if (!(Number(chung && chung.soTien) > 0)) return { loi: 'Số tiền phải lớn hơn 0.' };
    return { ngay: chung.ngay, soTien: chung.soTien, tuLoai: n.loai, tuTaiKhoanNHID: n.tknh || null,
      denLoai: d.loai, denTaiKhoanNHID: d.tknh || null, dienGiai: String((chung && chung.dienGiai) || '').trim() };
  }
  async function guiChuyenQuy(b) {
    const kq = await apiPost('/api/congno/chuyenquy', b);
    const d = (kq && kq.data) || {};
    toast(`Đã lập cặp phiếu chuyển quỹ: ${d.soPhieuChi || ''} (trừ ${d.tuQuy || ''}) và ${d.soPhieuThu || ''} (cộng ${d.denQuy || ''}).`, 'success', 6000);
    return d;
  }
  /* v6.25: PHIẾU THU chỉ hiện tài khoản thuộc loại "Thu", PHIẾU CHI chỉ hiện loại "Chi"
     (loại khai "Cả hai" thì hiện ở cả 2). Khai ở Danh mục → Loại tài khoản, cột "Dùng cho phiếu".
     Backend cũng chặn lại khi lưu, không chỉ ẩn trên form. */
  /* v6.53: chỉ CHẶN khi khai rõ ràng là 'Thu' hoặc 'Chi'. Mọi giá trị khác — 'Cả hai', 'Cả 2',
     rỗng, NULL của dữ liệu cũ, hay chữ gõ khác đi — đều coi là DÙNG CHO CẢ HAI.
     Trước đây so khớp đúng chuỗi 'Cả hai', nên loại tài khoản khai lệch một chữ là biến mất khỏi cả
     hai form mà không có cách nào biết vì sao. */
  const tkTheoPhieu = loai => dm.taiKhoan.filter(t => {
    const lp = String(t.LoaiPhieu || '').trim();
    return (lp !== 'Thu' && lp !== 'Chi') || lp === loai;
  });
  function oTaiKhoanHtml(loaiPhieu, dangChon) {
    const ds = tkTheoPhieu(loaiPhieu);
    return `<select name="taiKhoanId"><option value="">-- không chọn --</option>${ds.map(t =>
      `<option value="${t.TaiKhoanID}" ${String(dangChon || '') === String(t.TaiKhoanID) ? 'selected' : ''}>${escapeHtml(t.MaTK + ' - ' + t.TenTK)}${t.TinhChiPhiKD ? ' (tính CPKD)' : ''}</option>`).join('')}</select>
      <div class="empty-hint" style="margin-top:2px;">${ds.length ? `Chỉ hiện tài khoản dùng cho <b>phiếu ${loaiPhieu.toLowerCase()}</b>.`
        : `Chưa có loại tài khoản nào khai "dùng cho phiếu ${loaiPhieu.toLowerCase()}" — vào <b>Danh mục → Loại tài khoản</b>.`}</div>`;
  }
  const tenTK = id => { const t = dm.taiKhoan.find(x => String(x.TaiKhoanID) === String(id)); return t ? t.MaTK + ' - ' + t.TenTK : ''; };
  function taiFile(url, ten) {
    fetch(url, { credentials: 'same-origin' }).then(async res => {
      const kieu = res.headers.get('content-type') || '';
      if (!res.ok || kieu.includes('application/json')) {
        let m = 'HTTP ' + res.status;
        try { const j = await res.json(); if (j && j.message) m = j.message; } catch (e) { /* không phải JSON */ }
        throw new Error(m);
      }
      const blob = await res.blob();
      /* v6.52: ƯU TIÊN TÊN FILE DO SERVER ĐẶT (Content-Disposition) — server mới là chỗ biết tên
         khách/NCC, còn `ten` truyền vào đây chỉ là tên chung chung ("cong_no_khach.xlsx"). Trước đây
         gán đè `a.download = ten` nên tên khách server đặt bị vứt đi. Không đọc được header (proxy
         cắt mất, khác miền...) thì mới lùi về `ten`. */
      const cd = res.headers.get('content-disposition') || '';
      const khop = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
      const tenFile = khop ? decodeURIComponent(khop[1]) : ten;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = tenFile;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }).catch(err => toast('Xuất Excel lỗi: ' + err.message, 'error'));
  }

  /* ================================================================================================
     v9.17 — KỲ NHANH dùng chung cho CẢ phân hệ Công nợ (Nguyen 2026-11-04: "các chức năng ở trong
     tạo thêm lọc theo ngày đến ngày, chọn tháng, quý năm").
     Một ô <select> liệt kê 12 tháng + 8 quý + 4 năm gần nhất; chọn một kỳ là HAI Ô từ ngày / đến
     ngày tự điền rồi áp dụng luôn (bấm hộ nút Lọc/Xem nếu màn có). Không thay hai ô ngày — ai cần
     khoảng lẻ vẫn gõ tay như cũ.
     ⚠️ Ngày dựng bằng số LOCAL (giờ VN), KHÔNG toISOString() — bài học cũ: toISOString lùi 1 ngày
     với giờ VN. dsKyNhanh() là hàm THUẦN (nhận Date) để bộ tự kiểm chạy ca thật được. */
  function dsKyNhanh(nay) {
    const d2 = n => String(n).padStart(2, '0');
    const iso = (y, m, d) => `${y}-${d2(m)}-${d2(d)}`;
    const cuoiThang = (y, m) => new Date(y, m, 0).getDate();   // m 1-based: new Date(y, m, 0) = ngày cuối tháng m
    const ds = { thang: [], quy: [], nam: [] };
    const y0 = nay.getFullYear(), m0 = nay.getMonth() + 1;
    for (let i = 0; i < 12; i++) {
      let m = m0 - i, y = y0;
      while (m <= 0) { m += 12; y--; }
      ds.thang.push({ nhan: `Tháng ${m}/${y}`, tu: iso(y, m, 1), den: iso(y, m, cuoiThang(y, m)) });
    }
    const q0 = Math.floor((m0 - 1) / 3);
    for (let i = 0; i < 8; i++) {
      let q = q0 - i, y = y0;
      while (q < 0) { q += 4; y--; }
      const mDau = q * 3 + 1;
      ds.quy.push({ nhan: `Quý ${q + 1}/${y}`, tu: iso(y, mDau, 1), den: iso(y, mDau + 2, cuoiThang(y, mDau + 2)) });
    }
    // v9.65: ghi rõ "năm nay / năm trước" để người dùng thấy ngay là có xem năm trước
    for (let i = 0; i < 4; i++) ds.nam.push({ nhan: `Năm ${y0 - i}${i === 0 ? ' (năm nay)' : (i === 1 ? ' (năm trước)' : '')}`, tu: iso(y0 - i, 1, 1), den: iso(y0 - i, 12, 31) });
    return ds;
  }
  function oKyNhanhHtml(id) {
    const ds = dsKyNhanh(new Date());
    const op = x => `<option value="${x.tu}|${x.den}">${x.nhan}</option>`;
    /* v11.11: width:auto o day KHONG kem !important nen THUA quy tac @media 900px
       (.toolbar select { width:100% }) — man hep la o nay gian het dong. Lop .o-ky moi co
       !important. Giu ca hai: inline la ban du phong khi style.css tren may chu chua duoc copy
       (§0.1-4 — thieu file thi lui ve hanh vi cu, khong de vo man). */
    return `<select id="${id}" class="o-ky" style="width:auto;" title="Chọn tháng / quý / năm — hai ô từ ngày, đến ngày tự điền theo kỳ đã chọn">
      <option value="">⏱ Tháng/Quý/Năm…</option>
      <optgroup label="Tháng">${ds.thang.map(op).join('')}</optgroup>
      <optgroup label="Quý">${ds.quy.map(op).join('')}</optgroup>
      <optgroup label="Năm">${ds.nam.map(op).join('')}</optgroup>
    </select>`;
  }
  /* goc = modal hoặc body chứa các ô; apDung(tu, den) tùy chọn — màn có nút Lọc/Xem thì truyền hàm
     bấm hộ, khối chỉ-điền-ô (Sổ chi tiết xuất file) thì bỏ trống. */
  function ganKyNhanh(goc, selId, tuId, denId, apDung) {
    const sel = goc.querySelector('#' + selId);
    if (!sel) return;
    sel.addEventListener('change', () => {
      if (!sel.value) return;
      const [tu, den] = sel.value.split('|');
      const oTu = goc.querySelector('#' + tuId), oDen = goc.querySelector('#' + denId);
      if (oTu) oTu.value = tu;
      if (oDen) oDen.value = den;
      if (apDung) apDung(tu, den);
    });
  }
  /* Lọc một dòng theo kỳ. Ngày từ API là chuỗi ISO — lấy 10 ký tự đầu, ĐÚNG quy ước sẵn có của file
     này (form sửa phiếu vẫn làm String(row.NgayThu).slice(0, 10)). Hàm THUẦN cho bộ kiểm.
     Dòng không có ngày: coi là NGOÀI kỳ khi đang lọc (phiếu nào cũng bắt buộc có ngày nên thực tế
     không gặp; chọn ẩn để tổng-theo-lọc không cộng thứ không thuộc kỳ nào). */
  function trongKy(ngay, ky) {
    if (!ky || (!ky.tu && !ky.den)) return true;
    const n = String(ngay || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n)) return false;
    if (ky.tu && n < ky.tu) return false;
    if (ky.den && n > ky.den) return false;
    return true;
  }
  /* v9.65 (Nguyen 16/11: "công nợ chưa có xem năm trước") — BẢNG TỔNG HỢP công nợ (KH / NCC / gia công)
     thêm mốc "Tính đến ngày": chọn kỳ nhanh (tháng/quý/năm, có 4 năm gần nhất) hay gõ ngày → máy chủ cộng
     chứng từ đến hết ngày đó (?denNgay=) → "Còn nợ" = số dư tại ngày đó (vd 31/12 năm trước). Để trống =
     lũy kế đến hiện tại như cũ. Nhớ theo phiên, mỗi bảng một mốc. */
  const denNgayTH = { kh: '', ncc: '', gc: '' };
  function khoiDenNgayHtml(pre, den) {
    return `<span style="font-size:12px;color:#5f6368;">Tính đến ngày:</span>
      ${oKyNhanhHtml(pre + 'DenKyNhanh')}
      <input type="date" id="${pre}DenNgay" value="${den}" style="width:auto;" title="Số dư tính đến hết ngày này — để trống = đến hiện tại">
      ${den ? `<button class="btn small secondary" id="${pre}BoDen" title="Về số dư hiện tại">✖</button>` : ''}`;
  }
  function ganDenNgay(body, pre, khoa, veLai) {
    const apDung = (den) => { denNgayTH[khoa] = den || ''; veLai(); };
    ganKyNhanh(body, pre + 'DenKyNhanh', null, pre + 'DenNgay', (tu, den) => apDung(den));   // chỉ lấy ĐẾN ngày của kỳ
    const o = body.querySelector('#' + pre + 'DenNgay');
    if (o) o.addEventListener('change', () => apDung(o.value || ''));
    const nutBo = body.querySelector('#' + pre + 'BoDen');
    if (nutBo) nutBo.addEventListener('click', () => apDung(''));
  }
  const nhanDenNgay = (den) => den ? ` <span style="color:#1a73e8;">(tính đến ${fmtDate(den)})</span>` : '';
  /* Kỳ đang lọc của BA danh sách chứng từ — nhớ theo phiên (đổi tab rồi quay lại vẫn giữ, CRUD xong
     render lại vẫn giữ). Số TỔNG trên toolbar tính từ đúng các dòng lọc ra — yêu cầu "số tổng biến
     động theo lọc". */
  const kyLocDS = { thu: { tu: '', den: '' }, chi: { tu: '', den: '' }, dc: { tu: '', den: '' } };
  function khoiLocNgayHtml(pre, ky) {
    return `${oKyNhanhHtml(pre + 'KyNhanh')}
      <input type="date" id="${pre}Tu" value="${ky.tu}" style="width:auto;" title="Lọc từ ngày">
      <span style="font-size:12px;color:#5f6368;">đến</span>
      <input type="date" id="${pre}Den" value="${ky.den}" style="width:auto;" title="Lọc đến ngày">
      ${(ky.tu || ky.den) ? `<button class="btn small secondary" id="${pre}BoLoc" title="Bỏ lọc ngày">✖</button>` : ''}`;
  }
  /* Nối dây cho một danh sách: đổi ô ngày / chọn kỳ nhanh / bấm ✖ là ghi vào kyLocDS rồi VẼ LẠI TAB
     (vẽ lại chứ không ẩn dòng — ô tìm của common.js cũng ẩn/hiện dòng, hai bộ lọc cùng sờ
     style.display là giẫm nhau; vẽ lại thì tổng toolbar, ô tìm, sắp xếp đều sạch từ đầu). */
  function ganLocNgay(body, pre, khoa, veLai) {
    const apDung = (tu, den) => {
      if (tu && den && tu > den) { toast('Từ ngày phải nhỏ hơn hoặc bằng đến ngày.', 'error'); return; }
      kyLocDS[khoa] = { tu: tu || '', den: den || '' };
      veLai();
    };
    ganKyNhanh(body, pre + 'KyNhanh', pre + 'Tu', pre + 'Den', apDung);
    const oTu = body.querySelector('#' + pre + 'Tu'), oDen = body.querySelector('#' + pre + 'Den');
    const doiTay = () => apDung(oTu.value || '', oDen.value || '');
    if (oTu) oTu.addEventListener('change', doiTay);
    if (oDen) oDen.addEventListener('change', doiTay);
    const nutBo = body.querySelector('#' + pre + 'BoLoc');
    if (nutBo) nutBo.addEventListener('click', () => apDung('', ''));
  }

  /* v6.47: BẤM TIÊU ĐỀ CỘT ĐỂ SẮP XẾP.
     Sắp xếp ngay trên DOM của bảng đã dựng, nên không phải sửa hàm render nào — bấm lần nữa thì đảo
     chiều. Dòng TỔNG đánh dấu `data-tong` luôn bị đẩy xuống cuối, không tham gia sắp xếp (nếu để nó
     lẫn vào thì cứ sắp theo cột tiền là dòng tổng nhảy lên đầu).
     Mũi tên chiều sắp xếp gắn vào <span> riêng, KHÔNG ghi đè textContent của <th> — nhiều tiêu đề có
     thẻ con bên trong, ghi đè là mất sạch. */
  function wireTableSort(box) {
    const soHoa = s => {
      const t = String(s).replace(/\s/g, '');
      // Phải khớp TOÀN BỘ ô mới coi là số — "Cty ABC 123" mà nhặt ra 123 thì sắp xếp tên ra loạn.
      if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
      const n = Number(t.replace(/\./g, '').replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    };
    const ngayHoa = s => {
      const m = String(s).trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : null;
    };
    box.querySelectorAll('table').forEach(table => {
      const thead = table.tHead, tbody = table.tBodies[0];
      if (!thead || !thead.rows.length || !tbody) return;
      const ths = Array.from(thead.rows[0].cells);
      ths.forEach((th, idx) => {
        if (th.hasAttribute('data-nosort')) return;
        th.style.cursor = 'pointer';
        th.title = 'Bấm để sắp xếp theo cột này';
        th.addEventListener('click', () => {
          const tang = th.dataset.sort !== 'asc';
          ths.forEach(x => {
            delete x.dataset.sort;
            const s = x.querySelector('.sort-ar'); if (s) s.remove();
          });
          th.dataset.sort = tang ? 'asc' : 'desc';
          const ar = document.createElement('span');
          ar.className = 'sort-ar'; ar.textContent = tang ? ' ▲' : ' ▼';
          ar.style.cssText = 'font-size:10px;color:#1a73e8;';
          th.appendChild(ar);

          /* ⚠️ v7.84: lấy chỉ số cột TẠI LÚC BẤM (`th.cellIndex`), KHÔNG dùng `idx` chụp lúc gắn tay.
             Cột STT tự động (common.js) chèn thêm một <th> SAU khi wireTableSort đã gắn, nên mọi chỉ
             số chụp trước đó lệch đi 1 — bấm "Ngày" mà sắp theo "Loại". `cellIndex` là số sống nên
             thêm/bớt cột bao nhiêu lần cũng đúng. */
          const cot = th.cellIndex >= 0 ? th.cellIndex : idx;
          const tong = Array.from(tbody.rows).filter(tr => tr.hasAttribute('data-tong'));
          const ds = Array.from(tbody.rows).filter(tr => !tr.hasAttribute('data-tong') && !tr.querySelector('.empty-hint'));
          const lay = tr => (tr.cells[cot] ? tr.cells[cot].innerText.trim() : '');
          ds.sort((a, b) => {
            const x = lay(a), y = lay(b);
            const nx = ngayHoa(x), ny = ngayHoa(y);
            if (nx !== null && ny !== null) return tang ? nx - ny : ny - nx;
            const sx = soHoa(x), sy = soHoa(y);
            if (sx !== null && sy !== null) return tang ? sx - sy : sy - sx;
            return tang ? x.localeCompare(y, 'vi') : y.localeCompare(x, 'vi');
          });
          ds.forEach(tr => tbody.appendChild(tr));
          tong.forEach(tr => tbody.appendChild(tr));   // dòng TỔNG luôn xuống cuối
        });
      });
    });
  }

  /* v6.24: chọn "Chuyển khoản" thì hiện ô SỐ TÀI KHOẢN (danh mục Tài khoản ngân hàng); chọn "Tiền mặt"
     thì ẩn VÀ xóa giá trị — nếu chỉ ẩn, FormData vẫn gửi id cũ và sổ quỹ ngân hàng sẽ cộng nhầm. */
  function wireHinhThuc(modal, tienTo) {
    const sel = modal.querySelector('#' + tienTo + 'HT');
    const o = modal.querySelector('#' + tienTo + 'ONH');
    if (!sel || !o) return;
    const dongBo = () => {
      const ck = sel.value === 'Chuyển khoản';
      o.style.display = ck ? '' : 'none';
      if (!ck) { const s = o.querySelector('select'); if (s) s.value = ''; }
    };
    sel.addEventListener('change', dongBo);
    dongBo();
  }

  /* ============================== IN PHIẾU THU / PHIẾU CHI (v6.25.2) ==============================
     Một hàm dựng cho cả 2 loại — chỉ khác nhãn (thu/chi, nộp/nhận) nên tách 2 hàm sẽ lệch nhau dần.
     Theo khuôn chứng từ kế toán VN: ngày tháng, số phiếu, người nộp/nhận, lý do, số tiền + bằng chữ,
     hình thức (kèm STK nếu chuyển khoản), rồi hàng chữ ký. */
  /* v9.52 (Nguyen 14/11: "Phiếu chi Tạm ứng — TRỪ vào lương tháng thì khi in phiếu chi ghi rõ Tạm ứng trừ
     lương tháng chọn"): câu in đậm trên bản in + nhãn ở danh sách/popup. Tháng = TruLuongThang/Nam đã
     khai trên phiếu; phiếu cũ (trước v9.32) chưa khai thì = tháng của ngày chi — ĐÚNG luật trừ lương
     của utils/tamUngNhanVien.js (ISNULL(TruLuongThang, MONTH(NgayChi))), bản in không được nói khác
     bảng lương. Không phải tạm ứng ⇒ chuỗi rỗng (không in gì). Hàm thuần, bộ tự kiểm cắt ra chạy. */
  function dongTamUngTruLuong(r) {
    if (!r || String(r.LoaiChiNV || '') !== 'TamUng') return '';
    const ngay = new Date(r.NgayChi);
    const coNgay = !isNaN(ngay.getTime());
    const thang = Number(r.TruLuongThang) || (coNgay ? ngay.getMonth() + 1 : 0);
    const nam = Number(r.TruLuongNam) || (coNgay ? ngay.getFullYear() : 0);
    return thang && nam ? `TẠM ỨNG — TRỪ VÀO LƯƠNG THÁNG ${thang}/${nam}` : 'TẠM ỨNG — TRỪ VÀO LƯƠNG';
  }
  function inPhieuThuChi(r, loai) {
    const laThu = loai === 'Thu';
    const ngay = new Date(laThu ? r.NgayThu : r.NgayChi);
    const soTien = Number(r.SoTien) || 0;
    const doiTuong = laThu ? (r.TenDoiTuong || '') : (r.TenNCC || r.TenNhaGiaCong || r.TenDoiTuong || '');
    const dong = (nhan, giaTri) => giaTri
      ? `<p style="margin:4px 0;"><b>${nhan}:</b> ${escapeHtml(String(giaTri))}</p>` : '';
    const tamUng = laThu ? '' : dongTamUngTruLuong(r);
    printHtml(`${laThu ? 'Phiếu thu' : 'Phiếu chi'} ${r.SoPhieu || ''}`, `
      <h2 style="text-align:center;margin:0 0 2px;">${laThu ? 'PHIẾU THU' : 'PHIẾU CHI'}</h2>
      <div style="text-align:center;margin-bottom:2px;">Ngày ${ngay.getDate()} tháng ${ngay.getMonth() + 1} năm ${ngay.getFullYear()}</div>
      <div style="text-align:right;margin-bottom:10px;"><b>Số: ${escapeHtml(r.SoPhieu || '')}</b></div>
      ${dong(laThu ? 'Họ tên người nộp tiền' : 'Họ tên người nhận tiền', doiTuong)}
      ${dong(laThu ? 'Lý do nộp' : 'Lý do chi', r.DienGiai)}
      ${tamUng ? `<p style="margin:6px 0;"><span style="display:inline-block;border:1.5px solid #000;padding:3px 10px;font-size:14px;"><b>${escapeHtml(tamUng)}</b></span></p>` : ''}
      ${dong('Tài khoản', (r.MaTK ? r.MaTK + ' - ' : '') + (r.TenTK || ''))}
      ${dong('Hình thức thanh toán', (r.HinhThuc || '') + (r.SoTaiKhoan ? ` — ${r.TenNganHang || ''} ${r.SoTaiKhoan}` : ''))}
      ${laThu && r.SoPhieuBH ? dong('Thu cho phiếu xuất kho', r.SoPhieuBH) : ''}
      <p style="margin:10px 0 2px;font-size:15px;"><b>Số tiền: ${fmtTien(soTien)} đ</b></p>
      <p style="margin:0 0 4px;"><i>Bằng chữ: ${escapeHtml(docSoTienBangChu(soTien))}</i></p>
      <p style="margin:4px 0;">Kèm theo: ............ chứng từ gốc.</p>
      <div class="p-sign" style="display:flex;justify-content:space-between;margin-top:30px;text-align:center;font-size:13px;">
        <div style="flex:1;"><div class="line">Giám đốc</div></div>
        <div style="flex:1;"><div class="line">Kế toán</div></div>
        <div style="flex:1;"><div class="line">Thủ quỹ</div></div>
        <div style="flex:1;"><div class="line">${laThu ? 'Người nộp tiền' : 'Người nhận tiền'}</div></div>
        <div style="flex:1;"><div class="line">Người lập phiếu</div></div>
      </div>`, { logo: true });
  }

  /* v7.83: một ô "chứng từ đi kèm" dùng chung cho CẢ HAI chiều của cặp chuyển thẳng
     (phiếu thu ↔ phiếu chi). Hai màn hình đối xứng nhau nên chỉ có một bản dựng ô này — làm hai
     bản là sớm muộn hai màn hiện hai kiểu khác nhau rồi lại phải đi so.
     Không có chứng từ kèm thì trả về CHUỖI RỖNG, không phải dấu "—": cột này trống ở gần hết các
     dòng (chỉ phiếu chuyển thẳng mới có), rải dấu gạch khắp bảng chỉ làm rối mắt. */
  function oPhieuKem(id, soPhieu, loai, tenDoiTuong) {
    if (!id || !soPhieu) return '';
    const nhan = loai === 'PC' ? 'Chuyển thẳng cho' : 'Thu từ';
    return `<a href="javascript:void(0)" class="act-ct-xem" data-loai="${loai}" data-id="${id}"
              title="Xem chứng từ đi kèm"><b>${escapeHtml(soPhieu)}</b></a>`
      + (tenDoiTuong ? `<div style="font-size:11px;color:#5f6368;">${nhan}: ${escapeHtml(tenDoiTuong)}</div>` : '');
  }

  /* ============================== 1. PHIẾU THU ============================== */
  async function renderPhieuThu(perm) {
    const body = document.getElementById('cnBody');
    const res = await apiGet('/api/congno/phieuthu');
    const rows = res.data || [];
    /* v9.17: lọc ngày + kỳ nhanh. TỔNG và số phiếu tính từ ĐÚNG các dòng lọc ra (yêu cầu "số tổng
       biến động theo lọc"); bảng cũng chỉ vẽ các dòng đó. Bộ lọc nhớ trong kyLocDS — xóa/sửa phiếu
       xong render lại vẫn giữ kỳ đang xem. */
    const kyThu = kyLocDS.thu;
    const coLocThu = !!(kyThu.tu || kyThu.den);
    const rowsLoc = rows.filter(r => trongKy(r.NgayThu, kyThu));
    const tong = rowsLoc.reduce((s, r) => s + (Number(r.SoTien) || 0), 0);
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        ${khoiLocNgayHtml('pt', kyThu)}
        ${perm.canCreate ? '<button class="btn" id="btnAddThu">+ Tạo phiếu thu</button>' : ''}
        ${/* v11.58: nút "Chuyển quỹ nội bộ" riêng (v7.95) đã bỏ — chọn ngay trong form phiếu thu (Loại đối tượng) hoặc phiếu chi (Chi cho). */''}
        ${/* v7.32: xuất chi tiết PHIẾU THU ra Excel. Dùng CHUNG route /api/congno/export của công nợ
             (chỉ khác tham số) nên định dạng file, đầu trang, kẻ bảng đồng nhất với các file kia. */''}
        <button class="btn small secondary" id="btnXuatThu">⬇️ Xuất Excel</button>
        <span class="empty-hint" style="padding:0;margin-left:auto;">Tổng đã thu${coLocThu ? ' <b style="color:#e65100;">(đang lọc ngày)</b>' : ''}: <b>${fmtTien(tong)}</b> đ · ${rowsLoc.length}${coLocThu ? '/' + rows.length : ''} phiếu · Số phiếu tiếp theo: <b>${escapeHtml(res.soPhieuTiepTheo || '')}</b></span>
      </div>
      ${/* v7.83: cột PHIẾU CHI KÈM — chỉ có giá trị với phiếu thu hình thức "Chuyển thẳng" (v6.54:
           khách trả tiền nhưng chuyển thẳng cho NCC / trả hộ chi phí, backend tự sinh phiếu chi
           cùng số tiền). Phiếu thu bình thường thì ô này trống, KHÔNG hiện gạch ngang giả cho có. */''}
      <table><thead><tr><th>Số phiếu</th><th>Ngày</th><th>Người/Khách nộp</th><th>Phiếu bán hàng</th><th>Tài khoản</th>
        <th>Số tiền</th><th>Hình thức</th><th>Phiếu chi kèm</th><th>Diễn giải</th><th>Người tạo</th><th style="width:160px">Thao tác</th></tr></thead>
      <tbody>${rowsLoc.map(r => `<tr>
        ${/* v6.56: bấm số phiếu -> popup chi tiết (có nút In luôn). */''}
        <td><a href="javascript:void(0)" class="act-ct-xem" data-loai="PT" data-id="${r.PhieuThuID}"><b>${escapeHtml(r.SoPhieu)}</b></a></td><td>${fmtDate(r.NgayThu)}</td>
        ${/* v7.95: phiếu của cặp chuyển quỹ nhìn giống phiếu thu "Khác" bình thường — phải có nhãn
             riêng, kẻo người dùng tưởng đây là tiền THU ĐƯỢC và đi tìm xem thu của ai. */''}
        ${/* v8.78: thêm nhãn NCC — khoản thu của NCC đi NGƯỢC chiều khoản thu của khách (nó làm TĂNG
             nợ phải trả), không có nhãn thì nhìn y hệt nhau trên cùng một bảng. */''}
        <td>${escapeHtml(r.TenDoiTuong || '')}${Number(r.LaChuyenQuy) === 1 ? ' <span class="badge" style="background:#e8f0fe;color:#1a73e8;">🔄 Chuyển quỹ</span>' : (r.LoaiDoiTuong === 'NhaCungCap' ? ' <span class="badge" style="background:#fce8e6;color:#c0392b;">NCC hoàn tiền</span>' : (r.LoaiDoiTuong === 'Khac' ? ' <span class="badge">Khác</span>' : ''))}</td>
        <td>${escapeHtml(r.SoPhieuBH || '')}</td><td>${escapeHtml((r.MaTK ? r.MaTK + ' - ' : '') + (r.TenTK || ''))}</td>
        <td style="text-align:right;"><b>${fmtTien(r.SoTien)}</b></td>
        <td>${escapeHtml(r.HinhThuc || '')}${r.SoTaiKhoan ? `<div style="font-size:11px;color:#5f6368;">${escapeHtml(r.TenNganHang || '')} — ${escapeHtml(r.SoTaiKhoan)}</div>` : ''}</td>
        <td>${oPhieuKem(r.PhieuChiKemID, r.SoPhieuChiKem, 'PC', r.TenNhanChuyenThang)}</td>
        <td>${escapeHtml(r.DienGiai || '')}</td><td>${escapeHtml(r.NguoiTao || '')}</td>
        <td><button class="btn small secondary act-in" data-id="${r.PhieuThuID}" title="In phiếu thu">🖨️</button>
          ${perm.canEdit ? `<button class="btn small secondary act-sua" data-id="${r.PhieuThuID}">Sửa</button> ` : ''}${perm.canDelete ? `<button class="btn small danger act-xoa" data-id="${r.PhieuThuID}">Xóa</button>` : ''}</td>
      </tr>`).join('') || `<tr><td colspan="11" class="empty-hint">${coLocThu ? 'Không có phiếu thu nào trong kỳ đang lọc' : 'Chưa có phiếu thu nào'}</td></tr>`}</tbody></table>`;
    wireTableSearch(body);
    ganLocNgay(body, 'pt', 'thu', () => renderPhieuThu(perm));   // v9.17
    body.querySelector('#btnXuatThu').addEventListener('click', () =>
      taiFile('/api/congno/export?loai=phieuthu', 'phieu_thu.xlsx'));
    // v9.17: file xuất là TOÀN BỘ phiếu (route /export chưa nhận kỳ) — nói rõ khi đang lọc.
    if (coLocThu) body.querySelector('#btnXuatThu').title = 'Xuất TOÀN BỘ phiếu thu — KHÔNG áp lọc ngày đang chọn';
    const btn = body.querySelector('#btnAddThu');
    if (btn) btn.addEventListener('click', () => formPhieuThu(null, perm));
    /* v11.58: không còn nút chuyển quỹ riêng — xem formPhieuThu / formPhieuChi (loại "Chuyển quỹ nội bộ"). */
    body.querySelectorAll('.act-in').forEach(b => b.addEventListener('click', () =>
      inPhieuThuChi(rows.find(r => String(r.PhieuThuID) === b.dataset.id), 'Thu')));
    noiDaySoPhieu(body, () => renderPhieuThu(perm));   // v6.56: bấm số phiếu xem chi tiết
    body.querySelectorAll('.act-sua').forEach(b => b.addEventListener('click', () =>
      formPhieuThu(rows.find(r => String(r.PhieuThuID) === b.dataset.id), perm)));
    body.querySelectorAll('.act-xoa').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Xóa phiếu thu này? Công nợ khách hàng sẽ tăng lại tương ứng.')) return;
      try { await apiDelete('/api/congno/phieuthu/' + b.dataset.id); toast('Đã xóa.', 'success'); renderPhieuThu(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  /* v11.58: hộp "Chuyển quỹ nội bộ" riêng của v7.95 đã bỏ (Nguyen 25/12: "không làm chức năng riêng mà làm cả 2 trong phiếu thu và
     phiếu chi"). Phần dựng ô chọn quỹ + gom tham số nay là oQuyHtml / ganDongBoQuy / thamSoChuyenQuy / guiChuyenQuy ở đầu file,
     dùng chung cho formPhieuThu và formPhieuChi; route POST /chuyenquy giữ nguyên. */

  /* ==============================================================================================
     v11.19 — KHOẢN VAY NGÂN HÀNG gắn vào phiếu thu / phiếu chi (Nguyen 22/12/2026).
       · Phiếu thu loại "Vay ngân hàng" = THU TỪ VAY (giải ngân): tiền về két / tài khoản / hoặc
         "Chuyển thẳng" cho NCC (v6.54 tự sinh vế chi). Khoản vay chọn sẵn hoặc tạo mới ngay trên form.
       · Phiếu chi loại "Trả nợ vay" = tích các kỳ (lãi / gốc) → MỘT phiếu chi, backend tự tính tiền.
     Hai helper dưới đây dùng chung cho cả hai form. Mọi con số do máy chủ tính — form chỉ vẽ.
     ============================================================================================== */
  let __dsVay = null;
  async function dsKhoanVay(lamMoi) {
    if (__dsVay && !lamMoi) return __dsVay;
    try { __dsVay = (await apiGet('/api/khoanvay')).data || []; }
    catch (e) { __dsVay = []; toast(e.message, 'error'); }
    return __dsVay;
  }
  const optVay = (ds, chon) => '<option value="">-- chọn khoản vay --</option>' + ds
    .filter(v => v.TrangThai === 'Đang vay' || String(v.KhoanVayID) === String(chon || ''))
    .map(v => `<option value="${v.KhoanVayID}" ${String(v.KhoanVayID) === String(chon || '') ? 'selected' : ''}>${escapeHtml(v.TenKhoanVay)} · vay ${fmtNumber(v.SoTienVay)} · đáo hạn ${fmtDate(v.NgayDaoHan)}${v.kyToiHan ? ' · kỳ tới ' + fmtDate(v.kyToiHan.NgayDenHan) : ''}</option>`).join('');
  /* Khối khai KHOẢN VAY MỚI (trong phiếu thu). Ngày vay mặc định = ngày thu; số vay mặc định = số
     tiền phiếu (một lần giải ngân trọn gói) — hợp đồng giải ngân nhiều lần thì gõ số vay riêng. */
  function khoiVayMoiHtml() {
    return `<div id="thuVayMoi" style="display:none;border:1px dashed #a5d6a7;border-radius:8px;padding:8px 10px;margin-top:6px;background:#f6fbf6;">
      <div class="form-grid">
        <div class="form-row"><label>Tên khoản vay *</label><input name="vm_ten" placeholder="VD: HĐ 01/2027 BIDV — vốn lưu động"></div>
        <div class="form-row"><label>Số hợp đồng</label><input name="vm_sohd"></div>
        <div class="form-row"><label>Số tiền vay (trống = bằng số tiền phiếu)</label><input type="number" name="vm_sotien" step="0.01" min="0" placeholder="để trống nếu giải ngân một lần"></div>
        <div class="form-row"><label>Ngày vay (trống = ngày thu)</label><input type="date" name="vm_ngayvay"></div>
        <div class="form-row"><label>Hạn trả (đáo hạn) *</label><input type="date" name="vm_daohan"></div>
        <div class="form-row"><label>Lãi suất %/năm *</label><input type="number" name="vm_laisuat" step="0.01" min="0" placeholder="VD: 9.5"></div>
        <div class="form-row"><label>Trả lãi mỗi … tháng</label><input type="number" name="vm_kythang" min="1" value="1"></div>
        <div class="form-row"><label>Ngày trả trong tháng</label><input type="number" name="vm_ngaytrong" min="1" max="31" placeholder="trống = theo ngày vay"></div>
        <div class="form-row"><label>Trả gốc</label><select name="vm_kieugoc"><option value="cuoiky">Cuối kỳ (đáo hạn)</option><option value="chiadeu">Chia đều các kỳ</option></select></div>
        <div class="form-row"><label>Nhắc trước (ngày)</label><input type="number" name="vm_nhac" min="0" value="5"></div>
      </div>
      <div class="form-row"><label>Công thức lãi (trống = <code>DuNo * LaiSuat / 100 / 365 * SoNgay</code>)</label>
        <input name="vm_congthuc" placeholder="Biến: DuNo, SoTienVay, LaiSuat, SoNgay, SoThang"></div>
      <div class="empty-hint" style="margin-top:4px;">Lưu phiếu thu xong là khoản vay + lịch trả lãi/gốc được sinh ngay. Lãi tính theo công thức đã gõ, <b>số ngân hàng báo</b> gõ lúc trả nợ sẽ thắng số ước.</div>
    </div>`;
  }
  /* Bảng KỲ CHƯA TRẢ của một khoản vay (trong phiếu chi) — tích kỳ, chọn phần trả, gõ số NH báo. */
  async function veKyVay(modal, vayId) {
    const hop = modal.querySelector('#chiKyVay');
    if (!hop) return;
    if (!vayId) { hop.innerHTML = '<div class="empty-hint">Chọn khoản vay để hiện các kỳ chưa trả.</div>'; tinhTongTraVay(modal); return; }
    hop.innerHTML = '<div class="empty-hint">Đang tải lịch trả…</div>';
    let d;
    try { d = (await apiGet('/api/khoanvay/' + vayId)).data; }
    catch (e) { hop.innerHTML = `<div class="empty-hint" style="color:#c62828;">${escapeHtml(e.message)}</div>`; return; }
    const ky = (d.ky || []).filter(k => !Number(k.KyXong));   // v11.24: cờ máy chủ, gốc = 0 không tính là nợ
    const homNay = homNayISO();
    hop.innerHTML = `
      <div class="empty-hint" style="margin-bottom:4px;">Dư nợ gốc <b>${fmtNumber(d.tomTat.duNoGoc)}</b> · đã trả lãi <b>${fmtNumber(d.tomTat.laiDaTra)}</b>, gốc <b>${fmtNumber(d.tomTat.gocDaTra)}</b>${d.tachLaiGoc ? '' : ' · <span style="color:#b06000;">chưa chạy migration_v935 — chỉ trả được cả lãi + gốc</span>'}</div>
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:4px;">
        <label style="font-weight:600;">Trả phần:</label>
        <label><input type="radio" name="chiPhanVay" value="cahai" checked> Cả lãi + gốc</label>
        <label><input type="radio" name="chiPhanVay" value="lai" ${d.tachLaiGoc ? '' : 'disabled'}> Chỉ lãi</label>
        <label><input type="radio" name="chiPhanVay" value="goc" ${d.tachLaiGoc ? '' : 'disabled'}> Chỉ gốc</label>
      </div>
      <div style="overflow:auto;max-height:260px;"><table style="font-size:12.5px;" data-khongtim><thead><tr>
        <th style="width:30px;"></th><th>Kỳ</th><th>Đến hạn</th><th>Số ngày</th><th>Dư nợ đầu kỳ</th>
        <th>Lãi dự tính</th><th>Lãi NH báo</th><th>Gốc dự tính</th><th>Gốc NH báo</th></tr></thead>
      ${/* 🔴 v11.26: SỐ TIỀN gắn thẳng lên data- của hàng. Bản trước đọc tds[5]/tds[7] theo CHỈ SỐ CỘT —
           common.js tự chèn cột STT vào đầu bảng ⇒ lệch 1 ⇒ "Lãi dự tính" đọc nhầm sang "Dư nợ đầu kỳ"
           (Nguyen thấy lãi 2 kỳ = 2 tỷ). Đọc theo data- thì chèn/bỏ cột gì cũng không lệch. */''}
      <tbody>${ky.map(k => `<tr data-ky="${k.KyTraID}" data-lai="${Number(k.LaiXong) ? 1 : 0}" data-goc="${Number(k.GocXong) ? 1 : 0}" data-laidt="${Math.round(Number(k.LaiDuTinh) || 0)}" data-gocdt="${Math.round(Number(k.GocPhaiTra) || 0)}" style="${k.NgayDenHan < homNay ? 'background:#fff3e0;' : ''}">
          <td style="text-align:center;"><input type="checkbox" class="ky-tick"></td>
          <td>${k.Ky}</td><td>${fmtDate(k.NgayDenHan)}${k.NgayDenHan < homNay ? ' <span style="color:#c62828;font-size:11px;">quá hạn</span>' : ''}</td>
          <td style="text-align:right;">${k.SoNgay}</td><td style="text-align:right;">${fmtTien(k.DuNoDauKy)}</td>
          <td style="text-align:right;${Number(k.DaTraLai) === 1 ? 'color:#9aa0a6;text-decoration:line-through;' : ''}">${fmtTien(k.LaiDuTinh)}${Number(k.DaTraLai) === 1 ? ' <span style="font-size:11px;">đã trả</span>' : ''}</td>
          <td><input type="number" class="ky-laithuc" step="0.01" min="0" value="${k.LaiThucTe == null ? '' : k.LaiThucTe}" placeholder="trống = dự tính" style="width:110px;padding:2px 4px;" ${Number(k.DaTraLai) === 1 ? 'disabled' : ''}></td>
          <td style="text-align:right;${Number(k.DaTraGoc) === 1 ? 'color:#9aa0a6;text-decoration:line-through;' : ''}">${fmtTien(k.GocPhaiTra)}${Number(k.DaTraGoc) === 1 ? ' <span style="font-size:11px;">đã trả</span>' : ''}</td>
          <td><input type="number" class="ky-gocthuc" step="0.01" min="0" value="${k.GocThucTe == null ? '' : k.GocThucTe}" placeholder="trống = dự tính" style="width:110px;padding:2px 4px;" ${Number(k.DaTraGoc) === 1 ? 'disabled' : ''}></td>
        </tr>`).join('') || '<tr><td colspan="9" class="empty-hint">Khoản vay này đã trả hết mọi kỳ.</td></tr>'}</tbody></table></div>
      <div class="empty-hint" style="margin-top:4px;">Tích kỳ là ô <b>NH báo</b> tự điền <b>số dự tính</b>; ngân hàng thu khác thì sửa đè — số đó <b>thắng</b> và là số ghi vào phiếu chi. Dòng cam = quá hạn.</div>`;
    /* v11.27: tích kỳ ⇒ điền sẵn số dự tính vào ô NH báo (xem dienDuTinh). Gắn TRƯỚC handler tính tổng
       để tổng đọc được số vừa điền trong cùng lượt. */
    hop.querySelectorAll('.ky-tick').forEach(el => el.addEventListener('change', () => dienDuTinh(el.closest('tr'), el.checked)));
    hop.querySelectorAll('.ky-tick, .ky-laithuc, .ky-gocthuc, [name="chiPhanVay"]').forEach(el => {
      el.addEventListener('change', () => tinhTongTraVay(modal));
      el.addEventListener('input', () => tinhTongTraVay(modal));
    });
    tinhTongTraVay(modal);
  }
  /* v11.27 (Nguyen: "kích vào trả gốc lãi, nếu ko gõ số tiền lấy luôn số tiền dự tính"): TÍCH một kỳ
     ⇒ ô NH báo đang TRỐNG tự điền số dự tính (data-laidt / data-gocdt), người dùng nhìn thấy số và
     chỉ sửa khi ngân hàng báo khác. Ô đã có số (NH báo lưu trước, hoặc vừa gõ) thì KHÔNG đè.
     Bỏ tích ⇒ chỉ xoá số do máy điền (bằng dự tính), số người gõ giữ nguyên. Hàm thuần để bộ kiểm chạy. */
  function dienDuTinh(tr, tick) {
    const oL = tr.querySelector('.ky-laithuc'), oG = tr.querySelector('.ky-gocthuc');
    const dtL = String(Math.round(Number(tr.dataset.laidt) || 0)), dtG = String(Math.round(Number(tr.dataset.gocdt) || 0));
    if (tick) {
      if (oL && !oL.disabled && oL.value === '' && tr.dataset.lai !== '1' && Number(dtL) > 0) oL.value = dtL;
      if (oG && !oG.disabled && oG.value === '' && tr.dataset.goc !== '1' && Number(dtG) > 0) oG.value = dtG;
    } else {
      if (oL && oL.value === dtL) oL.value = '';
      if (oG && oG.value === dtG) oG.value = '';
    }
  }
  /* Số gửi lên máy chủ: chỉ gửi khi KHÁC dự tính. Bằng dự tính ⇒ gửi rỗng ⇒ CSDL giữ NULL = "dự
     tính" (laiPhaiTra vẫn ra đúng số đó). Không thế thì số máy điền hộ bị ghi thành "ngân hàng báo". */
  const soKhacDuTinh = (v, dt) => (v !== '' && Math.round(Number(v)) !== Math.round(Number(dt) || 0)) ? v : '';
  /* Tổng tiền phiếu chi = cộng các kỳ đã tích theo phần đã chọn. Số NH báo thắng số dự tính — đúng
     luật laiPhaiTra()/gocPhaiTra() ở máy chủ; ở đây chỉ để NGƯỜI DÙNG NHÌN TRƯỚC, backend tính lại
     và ghi theo số của nó. */
  function tinhTongTraVay(modal) {
    const hop = modal.querySelector('#chiKyVay'); if (!hop) return;
    const phan = (modal.querySelector('[name="chiPhanVay"]:checked') || {}).value || 'cahai';
    let lai = 0, goc = 0, soKy = 0;
    hop.querySelectorAll('tr[data-ky]').forEach(tr => {
      if (!tr.querySelector('.ky-tick').checked) return;
      soKy++;
      /* v11.26: số dự tính đọc từ data-laidt / data-gocdt của hàng — KHÔNG đếm cột (cột STT tự chèn
         làm lệch chỉ số), KHÔNG bóc chữ "8.383.562" ra số. Số NH báo gõ tay thì thắng. */
      if (phan !== 'goc' && tr.dataset.lai !== '1') {
        const t = tr.querySelector('.ky-laithuc').value;
        lai += Math.round(t !== '' ? Number(t) : Number(tr.dataset.laidt || 0));
      }
      if (phan !== 'lai' && tr.dataset.goc !== '1') {
        const t = tr.querySelector('.ky-gocthuc').value;
        goc += Math.round(t !== '' ? Number(t) : Number(tr.dataset.gocdt || 0));
      }
    });
    const o = modal.querySelector('#chiTongVay');
    if (o) o.innerHTML = soKy ? `Đã tích <b>${soKy}</b> kỳ · lãi <b>${fmtNumber(Math.round(lai))}</b> + gốc <b>${fmtNumber(Math.round(goc))}</b> = <b style="color:#1a73e8;">${fmtNumber(Math.round(lai + goc))}</b> đ` : 'Chưa tích kỳ nào.';
    const oTien = modal.querySelector('[name="soTien"]');
    if (oTien && modal.querySelector('#chiLoai').value === 'TraNoVay') oTien.value = Math.round((lai + goc) * 100) / 100;
  }

  async function formPhieuThu(row, perm) {
    const isEdit = !!row;
    // Danh sách phiếu bán hàng để gán phiếu thu vào 1 phiếu bán hàng (không bắt buộc).
    let phieuBH = [];
    try { phieuBH = (await apiGet('/api/banhang/phieu')).data || []; } catch (e) { /* không có quyền bán hàng */ }
    const modal = openModal(`
      <h3>${isEdit ? 'Sửa phiếu thu ' + escapeHtml(row.SoPhieu) : 'Tạo phiếu thu'}</h3>
      <form id="fThu">
        <div class="form-grid">
          <div class="form-row"><label>Ngày thu *</label><input type="date" name="ngay" required value="${isEdit ? String(row.NgayThu).slice(0, 10) : homNayISO()}"></div>
          ${/* v8.78: thêm "Nhà cung cấp" — NCC hoàn lại tiền (tiền thừa / hàng lỗi / chiết khấu trả
               sau). Khác hẳn hai loại kia: nó LÀM TĂNG số còn nợ NCC, vì mình đã trả ít đi. */''}
          <div class="form-row"><label>Loại đối tượng</label>
            <select name="loaiDoiTuong" id="thuLoai">
              <option value="KhachHang" ${!isEdit || !['Khac', 'NhaCungCap'].includes(row.LoaiDoiTuong) ? 'selected' : ''}>Khách hàng (giảm công nợ phải thu)</option>
              <option value="NhaCungCap" ${isEdit && row.LoaiDoiTuong === 'NhaCungCap' ? 'selected' : ''}>Nhà cung cấp hoàn tiền (tăng nợ phải trả)</option>
              <option value="Khac" ${isEdit && row.LoaiDoiTuong === 'Khac' ? 'selected' : ''}>Khác (không vào công nợ)</option>
              ${/* v11.19: THU TỪ VAY. Hình thức quyết tiền về đâu: Tiền mặt → két, Chuyển khoản → TK,
                   Chuyển thẳng + NCC → trả thẳng nhà cung cấp (không qua quỹ). */''}
              <option value="VayNganHang" ${isEdit && row.LoaiDoiTuong === 'VayNganHang' ? 'selected' : ''}>🏦 Vay ngân hàng (thu từ vay / giải ngân)</option>
              ${/* v11.58: CHUYỂN QUỸ NỘI BỘ — tiền từ quỹ khác của mình chuyển VÀO quỹ của phiếu này (rút ngân hàng về két…).
                   Đứng CUỐI để khi sửa phiếu cặp (LaChuyenQuy, LoaiDoiTuong = 'Khac') nó thắng option "Khác" cũng đang selected. */''}
              <option value="ChuyenQuy" ${isEdit && Number(row.LaChuyenQuy) === 1 ? 'selected' : ''}>🔄 Chuyển quỹ nội bộ (tiền từ quỹ khác chuyển vào)</option>
            </select></div>
          ${/* v11.20 (Nguyen: "sao ko làm hàng ngang, 1 bên trống 1 bên kéo mãi"): ô này TRÙM CẢ HAI CỘT
               của .form-grid — không thì khối "tạo khoản vay mới" (có lưới 2 cột riêng) bị nhét vào
               nửa trái, cột phải bỏ trống. dongBoVay() đặt display='' giữ nguyên grid-column. */''}
          <div class="form-row" id="thuOVay" style="display:none;grid-column:1 / -1;"><label>Khoản vay</label>
            <select name="khoanVayId" id="thuVayCo" ${isEdit ? 'disabled' : ''}><option value="">-- đang tải --</option></select>
            ${isEdit ? '<div class="empty-hint" style="margin-top:2px;">Phiếu đã lưu — không đổi khoản vay ở đây.</div>'
              : `<label style="font-weight:400;margin-top:4px;display:block;"><input type="checkbox" id="thuVayTaoMoi"> Tạo khoản vay <b>mới</b> ngay trên phiếu này</label>${khoiVayMoiHtml()}`}
          </div>
          <div class="form-row" id="thuOKH"><label>Khách hàng (chọn từ danh mục)</label>
            <select name="khachHangId" id="thuKH"><option value="">-- không chọn --</option>${opt(dm.khachHang, 'KhachHangID', 'TenKhachHang', isEdit ? row.KhachHangID : '')}</select></div>
          <div class="form-row" id="thuONcc" style="display:none;"><label>Nhà cung cấp *</label>
            <select name="nccId" id="thuNcc"><option value="">-- chọn nhà cung cấp --</option>${opt(dm.ncc, 'NCC_ID', 'TenNCC', isEdit ? (row.NCC_ID || '') : '')}</select>
            <div class="empty-hint" style="margin-top:2px;">Công nợ NCC nhóm theo <b>nhà cung cấp đã chọn</b> (không theo tên gõ tay) — bắt buộc chọn.</div></div>
          ${/* v11.58: ô quỹ NGUỒN khi chọn "Chuyển quỹ nội bộ" (quỹ ĐÍCH = Hình thức + số TK của chính phiếu này). */''}
          <div class="form-row" id="thuOCQ" style="display:none;grid-column:1 / -1;"><label>TỪ quỹ (bị trừ) *</label>${oQuyHtml('cqTu', 'NganHang')}
            <div class="empty-hint" style="margin-top:2px;">Tiền <b>đổi chỗ giữa hai quỹ của mình</b>, không phải thu của công ty. Quỹ <b>nhận</b> = Hình thức bên dưới (Tiền mặt → két, Chuyển khoản → tài khoản đã chọn).
              Lưu xong hệ thống sinh <b>1 phiếu chi</b> (trừ quỹ nguồn) + <b>1 phiếu thu</b> (cộng quỹ đích) buộc vào nhau; cặp này không sửa trực tiếp — xoá phiếu thu rồi lập lại.</div></div>
          <div class="form-row" id="thuOTen"><label>Tên khách / người nộp *</label>
            <input name="tenDoiTuong" id="thuTen" required value="${escapeHtml(isEdit ? (row.TenDoiTuong || '') : '')}" placeholder="Gõ đúng tên khách như trên phiếu bán hàng">
            <div class="empty-hint" id="thuTenTT" style="margin-top:2px;">Công nợ khách hàng nhóm theo <b>TÊN KHÁCH</b> — phải gõ giống tên trên phiếu bán hàng mới trừ đúng nợ.</div></div>
          ${/* v6.24.5: chỉ hiện PHIẾU XUẤT CỦA CHÍNH KHÁCH ĐANG CHỌN (trước liệt kê tất cả, rất dễ
               gán nhầm phiếu của khách khác). Danh sách cập nhật ngay khi đổi khách. */''}
          <div class="form-row"><label>Phiếu xuất kho của khách này (nếu thu cho 1 phiếu)</label>
            <select name="phieuBHID" id="thuPhieuBH"></select>
            <div class="empty-hint" id="thuPhieuBHTT" style="margin-top:2px;"></div></div>
          <div class="form-row" id="thuOTK"><label>Tài khoản thu</label>
            ${oTaiKhoanHtml('Thu', isEdit ? row.TaiKhoanID : '')}</div>
          <div class="form-row"><label>Số tiền *</label><input type="number" name="soTien" step="0.01" min="0" required value="${isEdit ? row.SoTien : ''}"></div>
          <div class="form-row"><label>Hình thức</label><select name="hinhThuc" id="thuHT">${/* value đặt rõ ràng: nhãn có thêm chữ "(không qua quỹ)" nên KHÔNG được để trình duyệt lấy nhãn làm giá trị */''}${[...HINH_THUC, HT_CHUYEN_THANG].map(h => `<option value="${escapeHtml(h)}" ${isEdit && row.HinhThuc === h ? 'selected' : ''}>${h}${h === HT_CHUYEN_THANG ? ' (không qua quỹ)' : ''}</option>`).join('')}</select></div>
          ${/* v6.54: CHUYỂN THẲNG — khách trả tiền nhưng chuyển thẳng cho NCC / trả hộ chi phí,
               tiền không qua quỹ mình. Chọn xong hiện 2 ô dưới; lưu xong hệ thống tự sinh phiếu chi
               đi kèm nên công nợ hai đầu đều đúng và sổ quỹ triệt tiêu, số dư không đổi. */''}
          <div class="form-row" id="thuOCT" style="display:none;">
            <label>Tiền chuyển thẳng cho</label>
            <select name="ctNccId" id="thuCTNcc"><option value="">-- Nhà cung cấp (giảm nợ phải trả) --</option>${opt(dm.ncc, 'NCC_ID', 'TenNCC', isEdit ? '' : '')}</select>
            <select name="ctTaiKhoanChiId" id="thuCTTK" style="margin-top:4px;"><option value="">-- hoặc Loại chi phí --</option>${tkTheoPhieu('Chi').map(t => `<option value="${t.TaiKhoanID}">${escapeHtml(t.MaTK + ' - ' + t.TenTK)}</option>`).join('')}</select>
            <div class="empty-hint" style="margin-top:2px;">Chọn <b>một trong hai</b>. Lưu xong hệ thống tự tạo <b>phiếu chi</b> cùng ngày, cùng số tiền — sổ quỹ cộng rồi trừ nên số dư không đổi.</div>
          </div>
          <div class="form-row" id="thuONH"><label>Số tài khoản nhận/chi *</label>
            <select name="taiKhoanNHID" id="thuNH"><option value="">-- chọn tài khoản ngân hàng --</option>${dm.nganHang.map(t => `<option value="${t.TaiKhoanNHID}" ${isEdit && String(row.TaiKhoanNHID) === String(t.TaiKhoanNHID) ? 'selected' : (!isEdit && t.MacDinh ? 'selected' : '')}>${escapeHtml(t.TenNganHang + ' — ' + t.SoTaiKhoan + (t.ChuTaiKhoan ? ' (' + t.ChuTaiKhoan + ')' : ''))}</option>`).join('')}</select>
            ${dm.nganHang.length ? '' : '<div class="empty-hint" style="margin-top:2px;color:#c0392b;">Chưa khai tài khoản ngân hàng nào — vào <b>Danh mục → Tài khoản ngân hàng</b>.</div>'}</div>
        </div>
        <div class="form-row"><label>Diễn giải</label><input name="dienGiai" value="${escapeHtml(isEdit ? (row.DienGiai || '') : '')}"></div>
        <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancel">Hủy</button><button type="submit" class="btn">Lưu</button></div>
      </form>`);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    wireHinhThuc(modal, 'thu');
    /* v6.54: chọn "Chuyển thẳng" -> hiện ô đối tượng nhận, ẩn ô số tài khoản ngân hàng (tiền không
       vào tài khoản nào của mình). Đổi sang hình thức khác thì XÓA giá trị 2 ô kia — chỉ ẩn thôi thì
       FormData vẫn gửi lên và backend lại đi tạo phiếu chi không ai muốn. */
    const oCT = modal.querySelector('#thuOCT');
    const selHT = modal.querySelector('#thuHT');
    const dongBoCT = () => {
      const la = selHT.value === HT_CHUYEN_THANG;
      oCT.style.display = la ? '' : 'none';
      const oNH = modal.querySelector('#thuONH');
      if (la && oNH) oNH.style.display = 'none';
      if (!la) {
        modal.querySelector('#thuCTNcc').value = '';
        modal.querySelector('#thuCTTK').value = '';
      }
    };
    selHT.addEventListener('change', dongBoCT);
    dongBoCT();
    // Chọn một trong hai: chọn bên này thì bỏ bên kia, tránh gửi lên cả hai rồi backend phải đoán.
    modal.querySelector('#thuCTNcc').addEventListener('change', e => { if (e.target.value) modal.querySelector('#thuCTTK').value = ''; });
    modal.querySelector('#thuCTTK').addEventListener('change', e => { if (e.target.value) modal.querySelector('#thuCTNcc').value = ''; });
    /* Lọc danh sách phiếu xuất theo TÊN KHÁCH đang nhập (so sánh bỏ khoảng trắng thừa, không phân
       biệt hoa/thường) — cùng khóa nhóm với công nợ khách hàng. */
    const selPhieu = modal.querySelector('#thuPhieuBH');
    const ttPhieu = modal.querySelector('#thuPhieuBHTT');
    function veDsPhieu() {
      const ten = (modal.querySelector('#thuTen').value || '').trim().toLowerCase();
      const ds = ten ? phieuBH.filter(p => String(p.TenKhach || '').trim().toLowerCase() === ten && p.TrangThai !== 'Đã hủy') : [];
      const dangChon = isEdit ? String(row.PhieuBHID || '') : '';
      selPhieu.innerHTML = '<option value="">-- không gán --</option>'
        + ds.map(p => `<option value="${p.PhieuBHID}" ${dangChon === String(p.PhieuBHID) ? 'selected' : ''}>${escapeHtml(p.SoPhieu)} · ${fmtDate(p.NgayBan)} · ${fmtNumber(p.TongThanhToan)}đ (đã thu ${fmtNumber(p.DaThu)}, còn ${fmtNumber(Number(p.TongThanhToan) - Number(p.DaThu))})</option>`).join('');
      ttPhieu.textContent = !ten ? 'Chọn/nhập tên khách ở trên để hiện phiếu xuất của khách đó.'
        : (ds.length ? `${ds.length} phiếu xuất của khách này.` : 'Khách này chưa có phiếu xuất kho nào.');
    }
    // Chọn khách từ danh mục -> tự điền tên (tên mới là khóa nhóm công nợ).
    modal.querySelector('#thuKH').addEventListener('change', (e) => {
      const k = dm.khachHang.find(x => String(x.KhachHangID) === e.target.value);
      if (k) modal.querySelector('#thuTen').value = k.TenKhachHang;
      veDsPhieu();
    });
    modal.querySelector('#thuTen').addEventListener('input', veDsPhieu);
    veDsPhieu();

    /* v8.78 — ĐỔI LOẠI ĐỐI TƯỢNG: hiện đúng ô cần, và XÓA GIÁ TRỊ ô bị ẩn.
       ⚠️ Chỉ `display:none` thôi thì FormData VẪN gửi id cũ lên — backend NULL hóa chéo nên không
       hỏng dữ liệu, nhưng người dùng đổi loại rồi lưu sẽ thấy mất liên kết một cách khó hiểu.
       Cùng cách làm với dongBoO() của form phiếu chi. */
    const selLoai = modal.querySelector('#thuLoai');
    const oKH = modal.querySelector('#thuOKH');
    const oNcc = modal.querySelector('#thuONcc');
    const oPhieuBH = modal.querySelector('#thuPhieuBH').closest('.form-row');
    const tenTT = modal.querySelector('#thuTenTT');
    /* v11.19: nhánh VAY NGÂN HÀNG — ẩn khách/NCC/phiếu BH, hiện ô khoản vay; tên đối tượng = tên
       khoản vay (tự điền khi chọn). Danh sách khoản vay tải LƯỜI — chỉ khi chọn loại này. */
    const oVay = modal.querySelector('#thuOVay');
    const selVay = modal.querySelector('#thuVayCo');
    const chkVayMoi = modal.querySelector('#thuVayTaoMoi');
    const khoiVayMoi = modal.querySelector('#thuVayMoi');
    let daTaiVay = false;
    async function dongBoVay() {
      const la = selLoai.value === 'VayNganHang';
      oVay.style.display = la ? '' : 'none';
      if (!la) { selVay.value = ''; if (chkVayMoi) { chkVayMoi.checked = false; } if (khoiVayMoi) khoiVayMoi.style.display = 'none'; return; }
      if (!daTaiVay) {
        daTaiVay = true;
        const ds = await dsKhoanVay(true);
        selVay.innerHTML = optVay(ds, isEdit ? row.KhoanVayID : '');
        if (!ds.length && chkVayMoi) { chkVayMoi.checked = true; khoiVayMoi.style.display = ''; }
      }
    }
    if (chkVayMoi) chkVayMoi.addEventListener('change', () => {
      khoiVayMoi.style.display = chkVayMoi.checked ? '' : 'none';
      if (chkVayMoi.checked) selVay.value = '';
    });
    selVay.addEventListener('change', () => {
      const v = (__dsVay || []).find(x => String(x.KhoanVayID) === selVay.value);
      if (v) { modal.querySelector('#thuTen').value = v.TenKhoanVay; if (chkVayMoi) { chkVayMoi.checked = false; khoiVayMoi.style.display = 'none'; } }
    });
    /* v11.58: ô quỹ nguồn của nhánh chuyển quỹ. */
    const oCQ = modal.querySelector('#thuOCQ'), oTenThu = modal.querySelector('#thuOTen'), oTKThu = modal.querySelector('#thuOTK');
    ganDongBoQuy(modal, 'cqTu');
    function dongBoLoaiThu() {
      const l = selLoai.value;
      const laNcc = l === 'NhaCungCap';
      const laVay = l === 'VayNganHang';
      const laCQ = l === 'ChuyenQuy';
      /* v11.58: chuyển quỹ — ẩn khách / NCC / phiếu BH / tài khoản thu / tên; tên = nhãn cố định (ô bị ẩn vẫn required);
         không cho "Chuyển thẳng" (chuyển quỹ phải vào một quỹ của mình). */
      if (oCQ) oCQ.style.display = laCQ ? '' : 'none';
      if (oTenThu) oTenThu.style.display = laCQ ? 'none' : '';
      if (oTKThu) oTKThu.style.display = laCQ ? 'none' : '';
      const oTenInp = modal.querySelector('#thuTen');
      if (laCQ) oTenInp.value = NHAN_CHUYEN_QUY; else if (oTenInp.value === NHAN_CHUYEN_QUY) oTenInp.value = '';
      Array.from(selHT.options).forEach(o => { if (o.value === HT_CHUYEN_THANG) o.disabled = laCQ; });
      oKH.style.display = (laNcc || laVay || laCQ) ? 'none' : '';
      oNcc.style.display = laNcc ? '' : 'none';
      // Gán phiếu bán hàng chỉ có nghĩa với khoản thu CỦA KHÁCH.
      if (oPhieuBH) oPhieuBH.style.display = (laNcc || laVay || laCQ) ? 'none' : '';
      dongBoVay();
      if (laCQ) {
        modal.querySelector('#thuKH').value = '';
        modal.querySelector('#thuPhieuBH').value = '';
        modal.querySelector('#thuNcc').value = '';
        const sTK = modal.querySelector('[name="taiKhoanId"]'); if (sTK) sTK.value = '';
        if (selHT.value === HT_CHUYEN_THANG) { selHT.value = HINH_THUC[0]; dongBoCT(); }
        return;
      }
      if (laVay) {
        modal.querySelector('#thuKH').value = '';
        modal.querySelector('#thuPhieuBH').value = '';
        modal.querySelector('#thuNcc').value = '';
        tenTT.innerHTML = 'Tên đối tượng = <b>tên khoản vay</b> (tự điền khi chọn / tạo mới). Tiền về đâu do <b>Hình thức</b> quyết: '
          + '<b>Tiền mặt</b> → két · <b>Chuyển khoản</b> → tài khoản đã chọn · <b>Chuyển thẳng</b> → trả thẳng NCC, không qua quỹ.';
        return;
      }
      if (laNcc) {
        modal.querySelector('#thuKH').value = '';
        modal.querySelector('#thuPhieuBH').value = '';
        /* "Chuyển thẳng" là KHÁCH trả tiền rồi chuyển thẳng cho NCC — không áp được cho khoản NCC
           hoàn tiền (tiền này về quỹ mình). Backend cũng chặn lần nữa. */
        if (selHT.value === HT_CHUYEN_THANG) { selHT.value = HINH_THUC[0]; dongBoCT(); }
        tenTT.innerHTML = 'Thu của NCC thì công nợ nhóm theo <b>nhà cung cấp đã chọn</b>; ô tên chỉ để ghi chú. '
          + 'Khoản này <b>làm tăng</b> số còn nợ NCC (mình đã trả ít đi).';
      } else {
        modal.querySelector('#thuNcc').value = '';
        tenTT.innerHTML = 'Công nợ khách hàng nhóm theo <b>TÊN KHÁCH</b> — phải gõ giống tên trên phiếu bán hàng mới trừ đúng nợ.';
      }
    }
    selLoai.addEventListener('change', dongBoLoaiThu);
    // Chọn NCC -> tự điền tên vào ô tên (để sổ quỹ / bảng danh sách đọc được ngay).
    modal.querySelector('#thuNcc').addEventListener('change', (e) => {
      const n = dm.ncc.find(x => String(x.NCC_ID) === e.target.value);
      if (n) modal.querySelector('#thuTen').value = n.TenNCC;
    });
    dongBoLoaiThu();
    modal.querySelector('#fThu').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        ngay: fd.get('ngay'), loaiDoiTuong: fd.get('loaiDoiTuong'),
        khachHangId: fd.get('khachHangId') || null, tenDoiTuong: fd.get('tenDoiTuong'),
        nccId: fd.get('nccId') || null,                     // v8.78: thu lại từ NCC
        taiKhoanId: fd.get('taiKhoanId') || null, phieuBHID: fd.get('phieuBHID') || null,
        soTien: fd.get('soTien'), hinhThuc: fd.get('hinhThuc'), dienGiai: fd.get('dienGiai') || null,
        taiKhoanNHID: fd.get('taiKhoanNHID') || null,
        // v6.54: đối tượng nhận tiền khi chuyển thẳng (backend tự sinh phiếu chi tương ứng)
        ctNccId: fd.get('ctNccId') || null, ctTaiKhoanChiId: fd.get('ctTaiKhoanChiId') || null
      };
      /* v11.58: CHUYỂN QUỸ NỘI BỘ — vế THU (phiếu này) là quỹ ĐÍCH, ô "TỪ quỹ" là quỹ NGUỒN. Đi ĐÚNG route /chuyenquy, không POST /phieuthu. */
      if (payload.loaiDoiTuong === 'ChuyenQuy') {
        if (isEdit) { toast(LOI_SUA_CQ, 'error'); return; }
        const b = thamSoChuyenQuy({ ngay: payload.ngay, soTien: payload.soTien, dienGiai: payload.dienGiai || '' },
          { loai: fd.get('cqTuLoai'), tknh: fd.get('cqTuTaiKhoanNHID') },
          { loai: payload.hinhThuc === 'Chuyển khoản' ? 'NganHang' : 'TienMat', tknh: payload.taiKhoanNHID });
        if (b.loi) { toast(b.loi, 'error'); return; }
        try { await guiChuyenQuy(b); closeModal(); renderPhieuThu(perm); } catch (err) { toast(err.message, 'error'); }
        return;
      }
      /* v11.19: thu từ vay — chọn khoản có sẵn HOẶC khai khoản mới (backend tạo + sinh lịch). */
      if (payload.loaiDoiTuong === 'VayNganHang' && !isEdit) {
        const taoMoi = !!(chkVayMoi && chkVayMoi.checked);
        if (!taoMoi && !fd.get('khoanVayId')) { toast('Thu từ vay thì phải chọn khoản vay, hoặc tích "Tạo khoản vay mới".', 'error'); return; }
        if (taoMoi) {
          const ten = String(fd.get('vm_ten') || '').trim();
          if (!ten) { toast('Khoản vay mới phải có tên.', 'error'); return; }
          if (!fd.get('vm_daohan')) { toast('Khoản vay mới phải có hạn trả (ngày đáo hạn).', 'error'); return; }
          if (String(fd.get('vm_laisuat') || '').trim() === '') { toast('Khoản vay mới phải có lãi suất %/năm.', 'error'); return; }
          payload.vayMoi = {
            tenKhoanVay: ten, soHopDong: fd.get('vm_sohd') || null,
            soTienVay: fd.get('vm_sotien') || null, ngayGiaiNgan: fd.get('vm_ngayvay') || payload.ngay,
            ngayDaoHan: fd.get('vm_daohan'), laiSuatNam: fd.get('vm_laisuat'),
            kyTraLaiThang: fd.get('vm_kythang') || 1, ngayTraTrongThang: fd.get('vm_ngaytrong') || null,
            kieuTraGoc: fd.get('vm_kieugoc') || 'cuoiky', nhacTruocNgay: fd.get('vm_nhac') || 5,
            congThucLai: fd.get('vm_congthuc') || null
          };
          if (!payload.tenDoiTuong) payload.tenDoiTuong = ten;
        } else {
          payload.khoanVayId = fd.get('khoanVayId');
        }
      }
      if (payload.hinhThuc === HT_CHUYEN_THANG && !payload.ctNccId && !payload.ctTaiKhoanChiId) {
        toast('Chọn "Chuyển thẳng" thì phải chọn Nhà cung cấp hoặc Loại chi phí nhận tiền.', 'error');
        return;
      }
      // v8.78: chặn ngay ở form cho rõ lỗi — backend cũng chặn lần nữa (chuanHoaPhieuThu).
      if (payload.loaiDoiTuong === 'NhaCungCap' && !payload.nccId) {
        toast('Thu của nhà cung cấp thì phải CHỌN nhà cung cấp từ danh mục.', 'error');
        return;
      }
      try {
        let kq;
        if (isEdit) kq = await apiPut('/api/congno/phieuthu/' + row.PhieuThuID, payload);
        else kq = await apiPost('/api/congno/phieuthu', payload);
        closeModal();
        // v6.54: báo rõ đã sinh kèm phiếu chi nào — để người dùng biết mà đối chiếu, không thấy tự dưng có phiếu chi lạ.
        const spc = kq && kq.data && kq.data.soPhieuChi;
        toast(spc ? `Đã lưu phiếu thu + tự tạo phiếu chi ${spc} (chuyển thẳng).` : 'Đã lưu phiếu thu.', 'success');
        renderPhieuThu(perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ============================== 2. PHIẾU CHI ============================== */
  async function renderPhieuChi(perm) {
    const body = document.getElementById('cnBody');
    const res = await apiGet('/api/congno/phieuchi');
    const rows = res.data || [];
    // v9.17: lọc ngày + kỳ nhanh — TỔNG và tổng CPKD tính từ đúng các dòng lọc ra. Xem renderPhieuThu.
    const kyChi = kyLocDS.chi;
    const coLocChi = !!(kyChi.tu || kyChi.den);
    const rowsLoc = rows.filter(r => trongKy(r.NgayChi, kyChi));
    const tong = rowsLoc.reduce((s, r) => s + (Number(r.SoTien) || 0), 0);
    const tongCPKD = rowsLoc.filter(r => r.TinhChiPhiKD).reduce((s, r) => s + (Number(r.SoTien) || 0), 0);
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        ${khoiLocNgayHtml('pc', kyChi)}
        ${perm.canCreate ? '<button class="btn" id="btnAddChi">+ Tạo phiếu chi</button>' : ''}
        <button class="btn small secondary" id="btnXuatChi">⬇️ Xuất Excel</button>
        <span class="empty-hint" style="padding:0;margin-left:auto;">Tổng đã chi${coLocChi ? ' <b style="color:#e65100;">(đang lọc ngày)</b>' : ''}: <b>${fmtTien(tong)}</b> đ (trong đó tính chi phí KD: <b>${fmtTien(tongCPKD)}</b> đ) · ${rowsLoc.length}${coLocChi ? '/' + rows.length : ''} phiếu · Số phiếu tiếp theo: <b>${escapeHtml(res.soPhieuTiepTheo || '')}</b></span>
      </div>
      <table><thead><tr><th>Số phiếu</th><th>Ngày</th><th>Đối tượng nhận</th><th>Tài khoản</th><th>Tính CPKD</th>
        <th>Số tiền</th><th>Hình thức</th><th>Phiếu thu kèm</th><th>Diễn giải</th><th>Người tạo</th><th style="width:160px">Thao tác</th></tr></thead>
      <tbody>${rowsLoc.map(r => `<tr>
        ${/* v6.56: bấm số phiếu -> popup chi tiết (có nút In luôn). */''}
        <td><a href="javascript:void(0)" class="act-ct-xem" data-loai="PC" data-id="${r.PhieuChiID}"><b>${escapeHtml(r.SoPhieu)}</b></a></td><td>${fmtDate(r.NgayChi)}</td>
        <td>${escapeHtml(r.TenNCC || r.TenNhaGiaCong || r.TenDoiTuong || '')}<div style="font-size:11px;color:#5f6368;">${escapeHtml(r.LoaiDoiTuong || '')}</div></td>
        <td>${escapeHtml((r.MaTK ? r.MaTK + ' - ' : '') + (r.TenTK || ''))}</td>
        <td>${r.TinhChiPhiKD ? '<span class="badge warn">Có</span>' : '<span class="badge">Không</span>'}</td>
        <td style="text-align:right;"><b>${fmtTien(r.SoTien)}</b></td>
        <td>${escapeHtml(r.HinhThuc || '')}${r.SoTaiKhoan ? `<div style="font-size:11px;color:#5f6368;">${escapeHtml(r.TenNganHang || '')} — ${escapeHtml(r.SoTaiKhoan)}</div>` : ''}</td>
        ${/* v7.83: chiều ngược của "phiếu chi kèm". Phiếu chi sinh từ chuyển thẳng KHÔNG sửa/xóa được
             ở đây (v6.54) nên chỉ rõ nó thuộc phiếu thu nào để người dùng biết sang đó mà sửa. */''}
        <td>${oPhieuKem(r.PhieuThuKemID, r.SoPhieuThuKem, 'PT', r.TenNguoiNopKem)}</td>
        ${/* v9.52: phiếu tạm ứng nói rõ trừ lương tháng nào ngay trên danh sách (cùng chữ với bản in). */''}
        <td>${escapeHtml(r.DienGiai || '')}${dongTamUngTruLuong(r) ? `<div style="font-size:11px;color:#b06000;font-weight:600;">${escapeHtml(dongTamUngTruLuong(r))}</div>` : ''}</td><td>${escapeHtml(r.NguoiTao || '')}</td>
        <td><button class="btn small secondary act-in" data-id="${r.PhieuChiID}" title="In phiếu chi">🖨️</button>
          ${perm.canEdit ? `<button class="btn small secondary act-sua" data-id="${r.PhieuChiID}">Sửa</button> ` : ''}${perm.canDelete ? `<button class="btn small danger act-xoa" data-id="${r.PhieuChiID}">Xóa</button>` : ''}</td>
      </tr>`).join('') || `<tr><td colspan="11" class="empty-hint">${coLocChi ? 'Không có phiếu chi nào trong kỳ đang lọc' : 'Chưa có phiếu chi nào'}</td></tr>`}</tbody></table>`;
    wireTableSearch(body);
    ganLocNgay(body, 'pc', 'chi', () => renderPhieuChi(perm));   // v9.17
    body.querySelector('#btnXuatChi').addEventListener('click', () =>
      taiFile('/api/congno/export?loai=phieuchi', 'phieu_chi.xlsx'));
    if (coLocChi) body.querySelector('#btnXuatChi').title = 'Xuất TOÀN BỘ phiếu chi — KHÔNG áp lọc ngày đang chọn';
    const btn = body.querySelector('#btnAddChi');
    if (btn) btn.addEventListener('click', () => formPhieuChi(null, perm));
    body.querySelectorAll('.act-in').forEach(b => b.addEventListener('click', () =>
      inPhieuThuChi(rows.find(r => String(r.PhieuChiID) === b.dataset.id), 'Chi')));
    noiDaySoPhieu(body, () => renderPhieuChi(perm));   // v6.56
    body.querySelectorAll('.act-sua').forEach(b => b.addEventListener('click', () =>
      formPhieuChi(rows.find(r => String(r.PhieuChiID) === b.dataset.id), perm)));
    body.querySelectorAll('.act-xoa').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Xóa phiếu chi này? Công nợ nhà cung cấp sẽ tăng lại tương ứng.')) return;
      try { await apiDelete('/api/congno/phieuchi/' + b.dataset.id); toast('Đã xóa.', 'success'); renderPhieuChi(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  function formPhieuChi(row, perm) {
    const isEdit = !!row;
    const loai = isEdit ? (Number(row.LaChuyenQuy) === 1 ? 'ChuyenQuy' : (row.LoaiDoiTuong || 'NhaCungCap')) : 'NhaCungCap';   // v11.58: cặp chuyển quỹ hiện đúng loại
    const modal = openModal(`
      <h3>${isEdit ? 'Sửa phiếu chi ' + escapeHtml(row.SoPhieu) : 'Tạo phiếu chi'}</h3>
      <form id="fChi">
        <div class="form-grid">
          <div class="form-row"><label>Ngày chi *</label><input type="date" name="ngay" required value="${isEdit ? String(row.NgayChi).slice(0, 10) : homNayISO()}"></div>
          <div class="form-row"><label>Chi cho</label>
            <select name="loaiDoiTuong" id="chiLoai">
              <option value="NhaCungCap" ${loai === 'NhaCungCap' ? 'selected' : ''}>Nhà cung cấp (giảm công nợ NCC)</option>
              <option value="NhaGiaCong" ${loai === 'NhaGiaCong' ? 'selected' : ''}>Nhà gia công / in thêu</option>
              <option value="NhanVien" ${loai === 'NhanVien' ? 'selected' : ''}>Nhân viên</option>
              <option value="Khac" ${loai === 'Khac' ? 'selected' : ''}>Khác</option>
              ${/* v11.58: CHUYỂN QUỸ NỘI BỘ — tiền từ quỹ của phiếu chi này chuyển SANG quỹ khác của mình (két → ngân hàng, TK này → TK kia). */''}
              <option value="ChuyenQuy" ${loai === 'ChuyenQuy' ? 'selected' : ''}>🔄 Chuyển quỹ nội bộ (chuyển sang quỹ khác của mình)</option>
              ${/* v11.19: TRẢ NỢ VAY — tích kỳ lãi/gốc, backend sinh MỘT phiếu chi cho các kỳ đã tích. */''}
              <option value="TraNoVay" ${loai === 'TraNoVay' ? 'selected' : ''}>🏦 Trả nợ vay ngân hàng (lãi / gốc theo kỳ)</option>
            </select></div>
          ${/* v11.20: trùm cả hai cột — bảng kỳ 9 cột cần trọn bề ngang form, cùng lý do với #thuOVay. */''}
          <div class="form-row" id="oVayChi" style="display:none;grid-column:1 / -1;"><label>Khoản vay</label>
            <select name="khoanVayId" id="chiVay" ${isEdit ? 'disabled' : ''}><option value="">-- đang tải --</option></select>
            ${isEdit ? '<div class="empty-hint" style="margin-top:2px;color:#b06000;">Phiếu trả nợ vay <b>không sửa ở đây</b> — vào khoản vay bấm "Bỏ đánh dấu đã trả" rồi lập lại.</div>' : ''}
            <div id="chiKyVay" style="margin-top:6px;"></div>
            <div id="chiTongVay" class="empty-hint" style="margin-top:4px;font-size:13px;"></div>
            ${/* v11.25: LÃI và GỐC là hai phiếu chi riêng. Ô "Tài khoản chi" ở trên áp cho phiếu LÃI
                 (chi phí); phần GỐC chọn riêng ở đây — để trống = không vào chi phí KD. */''}
            <div style="margin-top:6px;"><label style="font-size:12.5px;">Tài khoản chi cho phần <b>GỐC</b> (tuỳ chọn — gốc không phải chi phí)</label>
              <select name="taiKhoanGocId" class="o-ky"><option value="">-- không vào chi phí --</option>${tkTheoPhieu('Chi').map(t => `<option value="${t.TaiKhoanID}">${escapeHtml(t.MaTK + ' - ' + t.TenTK)}</option>`).join('')}</select>
              <div class="empty-hint" style="margin-top:2px;">Lưu xong hệ thống lập <b>hai phiếu chi</b>: phiếu <b>lãi</b> theo ô "Tài khoản chi" ở trên (chi phí lãi vay), phiếu <b>gốc</b> theo ô này. Chọn "Chỉ lãi" hoặc "Chỉ gốc" thì một phiếu.</div></div>
          </div>
          ${/* v11.58: ô quỹ ĐÍCH khi chọn "Chuyển quỹ nội bộ" (quỹ NGUỒN = Hình thức + số TK của chính phiếu chi này). */''}
          <div class="form-row" id="chiOCQ" style="display:none;grid-column:1 / -1;"><label>ĐẾN quỹ (được cộng) *</label>${oQuyHtml('cqDen', 'TienMat')}
            <div class="empty-hint" style="margin-top:2px;">Tiền <b>đổi chỗ giữa hai quỹ của mình</b>, không phải chi của công ty. Quỹ <b>bị trừ</b> = Hình thức bên dưới (Tiền mặt → két, Chuyển khoản → tài khoản đã chọn).
              Lưu xong hệ thống sinh <b>1 phiếu chi</b> (trừ quỹ nguồn) + <b>1 phiếu thu</b> (cộng quỹ đích) buộc vào nhau; cặp này không sửa trực tiếp — xoá phiếu thu của cặp rồi lập lại.</div></div>
          <div class="form-row" id="oNCC"><label>Nhà cung cấp</label>
            <select name="nccId" id="chiNCC"><option value="">-- không chọn --</option>${opt(dm.ncc, 'NCC_ID', 'TenNCC', isEdit ? row.NCC_ID : '')}</select>
            <div class="empty-hint" style="margin-top:2px;">Chọn NCC thì tiền này mới trừ vào <b>công nợ nhà cung cấp</b>.</div></div>
          <div class="form-row" id="oNGC"><label>Nhà gia công / in thêu</label>
            <select name="nhaGiaCongId"><option value="">-- không chọn --</option>${opt(dm.nhaGiaCong, 'NhaGiaCongID', 'TenNha', isEdit ? row.NhaGiaCongID : '')}</select></div>
          ${/* v9.32 (Nguyen): chi cho nhân viên -> chọn đúng người, và nếu là TẠM ỨNG thì tự trừ vào
                bảng lương. Tháng trừ mặc định theo ngày chi nhưng sửa được (ứng cuối tháng 11 có thể
                muốn trừ lương tháng 12). */''}
          <div class="form-row" id="oNV"><label>Nhân viên *</label>
            <select name="nhanVienId" id="chiNV"><option value="">-- chọn nhân viên --</option>${
              (dm.nhanVien || []).map(n => `<option value="${n.NhanVienID}" ${isEdit && String(row.NhanVienID) === String(n.NhanVienID) ? 'selected' : ''}>${escapeHtml((n.MaNhanVien ? n.MaNhanVien + ' — ' : '') + n.HoTen + (n.BoPhan ? ' (' + n.BoPhan + ')' : ''))}</option>`).join('')
            }</select>
            ${(dm.nhanVien || []).length ? '' : '<div class="empty-hint" style="margin-top:2px;color:#c0392b;">Không tải được danh sách nhân viên — thiếu quyền hoặc máy chủ chưa chạy migration_v886.</div>'}</div>
          <div class="form-row" id="oLoaiNV"><label>Loại chi</label>
            <select name="loaiChiNV" id="chiLoaiNV">
              ${/* 🔴 "Khác" đứng ĐẦU để nó là mặc định khi tạo mới. Lựa chọn duy nhất động tới tiền
                    lương không được là lựa chọn mặc định — gõ nhanh rồi bấm Lưu là trừ oan lương
                    người ta. Khớp luôn với fail-safe của backend (giá trị lạ ⇒ 'Khac'). */''}
              ${[['Khac', 'Khác (không trừ lương)'], ['TamUng', '⚠️ Tạm ứng — TRỪ vào lương tháng'],
                 ['HoanUng', 'Hoàn ứng / trả lại tiền NV đã bỏ ra'],
                 ['CongTacPhi', 'Công tác phí'], ['ThuongTienMat', 'Thưởng tiền mặt']]
                .map(([v, t]) => `<option value="${v}" ${(isEdit ? (row.LoaiChiNV || 'Khac') : 'Khac') === v ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
            <div class="empty-hint" style="margin-top:2px;">Chỉ <b>Tạm ứng</b> mới bị trừ vào lương. Các loại khác là chi phí bình thường.</div></div>
          <div class="form-row" id="oTruLuong"><label>Trừ vào lương tháng</label>
            <div style="display:flex;gap:6px;">
              <select name="truLuongThang" id="chiTLThang" style="flex:1;">${
                Array.from({ length: 12 }, (_, i) => i + 1).map(m => `<option value="${m}">Tháng ${m}</option>`).join('')
              }</select>
              <input type="number" name="truLuongNam" id="chiTLNam" min="2000" max="2100" style="width:90px;">
            </div>
            <div class="empty-hint" style="margin-top:2px;">Mặc định theo ngày chi. Bảng lương tháng này sẽ tự cộng số tạm ứng — <b>không phải gõ tay</b>.</div></div>
          <div class="form-row" id="chiOTen"><label>Tên đối tượng nhận</label><input name="tenDoiTuong" id="chiTen" value="${escapeHtml(isEdit ? (row.TenDoiTuong || '') : '')}"></div>
          <div class="form-row" id="chiOTK"><label>Tài khoản chi (quyết định có tính chi phí KD)</label>
            ${oTaiKhoanHtml('Chi', isEdit ? row.TaiKhoanID : '')}</div>
          <div class="form-row"><label>Số tiền *</label><input type="number" name="soTien" step="0.01" min="0" required value="${isEdit ? row.SoTien : ''}"></div>
          <div class="form-row"><label>Hình thức</label><select name="hinhThuc" id="chiHT">${HINH_THUC.map(h => `<option ${isEdit && row.HinhThuc === h ? 'selected' : ''}>${h}</option>`).join('')}</select></div>
          <div class="form-row" id="chiONH"><label>Số tài khoản nhận/chi *</label>
            <select name="taiKhoanNHID" id="chiNH"><option value="">-- chọn tài khoản ngân hàng --</option>${dm.nganHang.map(t => `<option value="${t.TaiKhoanNHID}" ${isEdit && String(row.TaiKhoanNHID) === String(t.TaiKhoanNHID) ? 'selected' : (!isEdit && t.MacDinh ? 'selected' : '')}>${escapeHtml(t.TenNganHang + ' — ' + t.SoTaiKhoan + (t.ChuTaiKhoan ? ' (' + t.ChuTaiKhoan + ')' : ''))}</option>`).join('')}</select>
            ${dm.nganHang.length ? '' : '<div class="empty-hint" style="margin-top:2px;color:#c0392b;">Chưa khai tài khoản ngân hàng nào — vào <b>Danh mục → Tài khoản ngân hàng</b>.</div>'}</div>
        </div>
        <div class="form-row"><label>Diễn giải</label><input name="dienGiai" value="${escapeHtml(isEdit ? (row.DienGiai || '') : '')}"></div>
        <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancel">Hủy</button><button type="submit" class="btn">Lưu</button></div>
      </form>`);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    wireHinhThuc(modal, 'chi');
    /* Ẩn ô nào thì XÓA giá trị ô đó — nếu chỉ display:none, FormData vẫn gửi id đã chọn trước đó và
       tiền trả nhà gia công lại bị trừ vào công nợ NCC (backend cũng đã NULL hóa theo loại, đây là
       lớp chặn thứ 2 để người dùng thấy đúng ngay trên form). */
    /* v11.19: nhánh TRẢ NỢ VAY — danh sách khoản vay tải LƯỜI, số tiền do bảng kỳ tính (khoá ô). */
    const oVayChi = modal.querySelector('#oVayChi');
    const selVayChi = modal.querySelector('#chiVay');
    let daTaiVayChi = false;
    async function dongBoVayChi(la) {
      oVayChi.style.display = la ? '' : 'none';
      const oTien = modal.querySelector('[name="soTien"]');
      if (oTien) oTien.readOnly = !!la;
      if (!la) { selVayChi.value = ''; return; }
      if (!daTaiVayChi) {
        daTaiVayChi = true;
        selVayChi.innerHTML = optVay(await dsKhoanVay(true), '');
        if (isEdit) { modal.querySelector('#chiKyVay').innerHTML = ''; }
      }
    }
    selVayChi.addEventListener('change', () => {
      const v = (__dsVay || []).find(x => String(x.KhoanVayID) === selVayChi.value);
      if (v) {
        modal.querySelector('#chiTen').value = v.TenKhoanVay;
        /* v11.26: trả nợ ngân hàng gần như luôn là CHUYỂN KHOẢN từ đúng tài khoản đã khai cho khoản
           vay — mặc định sẵn, khỏi để "Tiền mặt" rồi trừ nhầm két. Người dùng vẫn đổi được. */
        const selHT = modal.querySelector('#chiHT');
        if (selHT && v.TaiKhoanNHID) {
          selHT.value = 'Chuyển khoản';
          selHT.dispatchEvent(new Event('change'));
          const selNH = modal.querySelector('#chiNH');
          if (selNH) selNH.value = String(v.TaiKhoanNHID);
        }
      }
      veKyVay(modal, selVayChi.value);
    });
    ganDongBoQuy(modal, 'cqDen');   // v11.58
    const dongBoO = () => {
      const l = modal.querySelector('#chiLoai').value;
      const oNCC = modal.querySelector('#oNCC'), oNGC = modal.querySelector('#oNGC');
      const oNV = modal.querySelector('#oNV'), oLoaiNV = modal.querySelector('#oLoaiNV'), oTL = modal.querySelector('#oTruLuong');
      /* v11.58: chuyển quỹ — hiện ô quỹ đích, ẩn tên người nhận + tài khoản chi (cặp phiếu không vào chi phí, không vào công nợ). */
      const laCQ = l === 'ChuyenQuy';
      const oCQ = modal.querySelector('#chiOCQ'), oTenChi = modal.querySelector('#chiOTen'), oTKChi = modal.querySelector('#chiOTK');
      if (oCQ) oCQ.style.display = laCQ ? '' : 'none';
      if (oTenChi) oTenChi.style.display = laCQ ? 'none' : '';
      if (oTKChi) oTKChi.style.display = laCQ ? 'none' : '';
      const oTenInp = modal.querySelector('#chiTen');
      if (laCQ) { oTenInp.value = NHAN_CHUYEN_QUY; const sTK = modal.querySelector('[name="taiKhoanId"]'); if (sTK) sTK.value = ''; }
      else if (oTenInp.value === NHAN_CHUYEN_QUY) oTenInp.value = '';
      dongBoVayChi(l === 'TraNoVay');
      oNCC.style.display = l === 'NhaCungCap' ? '' : 'none';
      oNGC.style.display = l === 'NhaGiaCong' ? '' : 'none';
      if (l !== 'NhaCungCap') oNCC.querySelector('select').value = '';
      if (l !== 'NhaGiaCong') oNGC.querySelector('select').value = '';
      // v9.32: ba ô của nhánh nhân viên
      const laNV = l === 'NhanVien';
      oNV.style.display = laNV ? '' : 'none';
      oLoaiNV.style.display = laNV ? '' : 'none';
      if (!laNV) modal.querySelector('#chiNV').value = '';
      /* Ô "trừ vào lương tháng" CHỈ có nghĩa với tạm ứng — hiện lúc khác là mời người ta hiểu nhầm
         rằng công tác phí cũng bị trừ lương. */
      oTL.style.display = (laNV && modal.querySelector('#chiLoaiNV').value === 'TamUng') ? '' : 'none';
    };
    modal.querySelector('#chiLoai').addEventListener('change', dongBoO);
    modal.querySelector('#chiLoaiNV').addEventListener('change', dongBoO);
    /* Tháng trừ lương mặc định = tháng của NGÀY CHI, và đổi theo khi người dùng đổi ngày — chừng nào
       họ chưa tự chọn tháng khác (chạm vào rồi thì tôn trọng lựa chọn của họ). */
    let nguoiDungTuChonThang = isEdit && row.TruLuongThang != null;
    const datThangTheoNgay = () => {
      if (nguoiDungTuChonThang) return;
      const d = new Date(modal.querySelector('[name="ngay"]').value || Date.now());
      if (isNaN(d.getTime())) return;
      modal.querySelector('#chiTLThang').value = String(d.getMonth() + 1);
      modal.querySelector('#chiTLNam').value = String(d.getFullYear());
    };
    if (isEdit && row.TruLuongThang != null) {
      modal.querySelector('#chiTLThang').value = String(row.TruLuongThang);
      modal.querySelector('#chiTLNam').value = String(row.TruLuongNam || new Date().getFullYear());
    } else datThangTheoNgay();
    modal.querySelector('[name="ngay"]').addEventListener('change', datThangTheoNgay);
    modal.querySelector('#chiTLThang').addEventListener('change', () => { nguoiDungTuChonThang = true; });
    modal.querySelector('#chiTLNam').addEventListener('change', () => { nguoiDungTuChonThang = true; });
    dongBoO();
    modal.querySelector('#chiNCC').addEventListener('change', (e) => {
      const n = dm.ncc.find(x => String(x.NCC_ID) === e.target.value);
      if (n) modal.querySelector('#chiTen').value = n.TenNCC;
    });
    // Chọn nhân viên thì điền luôn "Tên đối tượng nhận" — phiếu in ra phải có tên người nhận tiền.
    modal.querySelector('#chiNV').addEventListener('change', (e) => {
      const n = (dm.nhanVien || []).find(x => String(x.NhanVienID) === e.target.value);
      if (n) modal.querySelector('#chiTen').value = n.HoTen;
    });
    modal.querySelector('#fChi').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        ngay: fd.get('ngay'), loaiDoiTuong: fd.get('loaiDoiTuong'),
        nccId: fd.get('nccId') || null, nhaGiaCongId: fd.get('nhaGiaCongId') || null,
        tenDoiTuong: fd.get('tenDoiTuong'), taiKhoanId: fd.get('taiKhoanId') || null,
        soTien: fd.get('soTien'), hinhThuc: fd.get('hinhThuc'), dienGiai: fd.get('dienGiai') || null,
        taiKhoanNHID: fd.get('taiKhoanNHID') || null,
        // v9.32: backend tự NULL hóa khi không phải chi cho nhân viên, đây chỉ là lớp gửi đi.
        nhanVienId: fd.get('nhanVienId') || null, loaiChiNV: fd.get('loaiChiNV') || null,
        truLuongThang: fd.get('truLuongThang') || null, truLuongNam: fd.get('truLuongNam') || null
      };
      /* v11.58: CHUYỂN QUỸ NỘI BỘ — vế CHI (phiếu này) là quỹ NGUỒN, ô "ĐẾN quỹ" là quỹ ĐÍCH. Đi ĐÚNG route /chuyenquy, không POST /phieuchi. */
      if (payload.loaiDoiTuong === 'ChuyenQuy') {
        if (isEdit) { toast(LOI_SUA_CQ, 'error'); return; }
        const b = thamSoChuyenQuy({ ngay: payload.ngay, soTien: payload.soTien, dienGiai: payload.dienGiai || '' },
          { loai: payload.hinhThuc === 'Chuyển khoản' ? 'NganHang' : 'TienMat', tknh: payload.taiKhoanNHID },
          { loai: fd.get('cqDenLoai'), tknh: fd.get('cqDenTaiKhoanNHID') });
        if (b.loi) { toast(b.loi, 'error'); return; }
        try { await guiChuyenQuy(b); closeModal(); renderPhieuChi(perm); } catch (err) { toast(err.message, 'error'); }
        return;
      }
      if (payload.loaiDoiTuong === 'NhanVien' && !payload.nhanVienId) {
        toast('Chi cho nhân viên thì phải chọn nhân viên.', 'error'); return;
      }
      /* Nói TRƯỚC khi lưu, không phải sau: tạm ứng là trừ vào tiền người ta nhận. */
      if (payload.loaiDoiTuong === 'NhanVien' && payload.loaiChiNV === 'TamUng') {
        const nv = (dm.nhanVien || []).find(x => String(x.NhanVienID) === String(payload.nhanVienId));
        if (!confirm(`Tạm ứng ${fmtNumber(Number(payload.soTien) || 0)}đ cho ${nv ? nv.HoTen : 'nhân viên này'}.\n\n`
          + `Số này sẽ TRỪ vào bảng lương tháng ${payload.truLuongThang}/${payload.truLuongNam}. Đồng ý?`)) return;
      }
      /* v11.19: TRẢ NỢ VAY đi route riêng — backend tính tiền từ các kỳ đã tích (số NH báo thắng
         số ước), sinh MỘT phiếu chi và đánh dấu kỳ trong một giao dịch. Không POST /phieuchi. */
      if (payload.loaiDoiTuong === 'TraNoVay') {
        if (isEdit) { toast('Phiếu trả nợ vay không sửa ở đây — vào khoản vay bấm "Bỏ đánh dấu đã trả" rồi lập lại.', 'error'); return; }
        const vayId = fd.get('khoanVayId');
        if (!vayId) { toast('Chọn khoản vay.', 'error'); return; }
        const kyIds = [], laiThucTe = {}, gocThucTe = {};
        modal.querySelectorAll('#chiKyVay tr[data-ky]').forEach(tr => {
          if (!tr.querySelector('.ky-tick').checked) return;
          kyIds.push(tr.dataset.ky);
          /* v11.27: số BẰNG dự tính (máy điền hộ) không gửi — giữ nghĩa "NH báo" cho số thật sự khác. */
          const l = soKhacDuTinh(tr.querySelector('.ky-laithuc').value, tr.dataset.laidt);
          const g = soKhacDuTinh(tr.querySelector('.ky-gocthuc').value, tr.dataset.gocdt);
          if (l !== '') laiThucTe[tr.dataset.ky] = l;
          if (g !== '') gocThucTe[tr.dataset.ky] = g;
        });
        if (!kyIds.length) { toast('Tích ít nhất một kỳ để trả.', 'error'); return; }
        const phan = (modal.querySelector('[name="chiPhanVay"]:checked') || {}).value || 'cahai';
        try {
          const kq = await apiPost(`/api/khoanvay/${vayId}/tra`, {
            kyIds, phan, hinhThuc: payload.hinhThuc, taiKhoanNHID: payload.taiKhoanNHID,
            taiKhoanId: payload.taiKhoanId, taiKhoanGocId: fd.get('taiKhoanGocId') || null,   // v11.25: phiếu gốc riêng
            ngayTra: payload.ngay, dienGiai: payload.dienGiai, laiThucTe, gocThucTe
          });
          closeModal();
          const d = (kq && kq.data) || {};
          const dsPhieu = Array.isArray(d.phieu) && d.phieu.length
            ? d.phieu.map(p => `${p.soPhieu} (${p.phan === 'lai' ? 'lãi' : p.phan === 'goc' ? 'gốc' : 'lãi+gốc'} ${fmtTien(p.soTien)})`).join(' + ')
            : `${d.soPhieu || ''} ${fmtTien(d.soTien || 0)} đ`;
          toast(`Đã lập ${(d.phieu || []).length > 1 ? 'HAI phiếu chi' : 'phiếu chi'} ${dsPhieu} cho ${d.soKy || kyIds.length} kỳ.`
            + (d.trangThai === 'Đã tất toán' ? ' 🎉 Khoản vay đã TẤT TOÁN.' : ''), 'success', 6000);
          renderPhieuChi(perm);
        } catch (err) { toast(err.message, 'error'); }
        return;
      }
      try {
        if (isEdit) await apiPut('/api/congno/phieuchi/' + row.PhieuChiID, payload);
        else await apiPost('/api/congno/phieuchi', payload);
        closeModal(); toast('Đã lưu phiếu chi.', 'success'); renderPhieuChi(perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ============================== 3. CÔNG NỢ KHÁCH HÀNG ============================== */
  async function renderCongNoKH(perm) {
    const body = document.getElementById('cnBody');
    const den = denNgayTH.kh;   // v9.65
    const rows = (await apiGet('/api/congno/congnokh' + (den ? '?denNgay=' + den : ''))).data || [];
    const dt2c = await mapDoiTac2Chieu();   // v7.81: khách nào đồng thời là nhà cung cấp
    const t = rows.reduce((a, r) => ({
      PhaiThu: a.PhaiThu + Number(r.PhaiThu || 0), DaThu: a.DaThu + Number(r.DaThu || 0),
      DieuChinh: a.DieuChinh + Number(r.DieuChinh || 0), ConNo: a.ConNo + Number(r.ConNo || 0)
    }), { PhaiThu: 0, DaThu: 0, DieuChinh: 0, ConNo: 0 });
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        ${/* v7.34: ghi rõ "tổng hợp" — sổ chi tiết theo mẫu kế toán nằm trong popup từng khách. */''}
        <button class="btn small secondary" id="btnXuat" title="Bảng tổng hợp công nợ + sổ chi tiết của tất cả khách + các sheet chứng từ">⬇️ Xuất tổng hợp (Excel)</button>
        ${khoiDenNgayHtml('kh', den) /* v9.65 */}
        ${/* v8.89: dòng này phải đổi theo kết quả lọc — xem opts.tomTat bên dưới. Để cố định thì
             màn hình có hai con số tiền mâu thuẫn: trong bảng "TỔNG (đang lọc)" một kiểu, ở đây
             một kiểu. */''}
        <span class="empty-hint" style="padding:0;margin-left:auto;" id="cnTomTatKH">Tổng còn phải thu: <b style="color:#c0392b;">${fmtNumber(t.ConNo)}</b> đ / ${rows.length} khách${nhanDenNgay(den)}</span>
      </div>
      <div class="empty-hint" style="text-align:left;">Phải thu = tổng <b>phiếu bán hàng</b> (chưa hủy) + điều chỉnh · Đã thu = tổng <b>phiếu thu</b> · Bấm tên khách để xem sổ chi tiết.${den ? ` <b>Đang xem số dư tính đến hết ${fmtDate(den)}</b> — chứng từ sau ngày đó không tính.` : ''}</div>
      <table><thead><tr><th>Khách hàng</th><th>Phải thu (phiếu BH)</th><th>Điều chỉnh</th><th>Đã thu</th><th>Còn nợ</th><th>Số phiếu BH</th><th>Số phiếu thu</th><th>Bán gần nhất</th></tr></thead>
      ${/* v7.81: khách nào đồng thời là NHÀ CUNG CẤP thì có thêm nút mở bảng công nợ 2 chiều —
           gom cả phiếu bán hàng, phiếu nhập kho, phiếu thu, phiếu chi vào một bảng. */''}
      <tbody>${rows.map(r => {
        const cap = dt2c.get(String(r.TenKhach || '').trim().toLowerCase());
        return `<tr>
        <td><a href="javascript:void(0)" class="act-ct" data-khach="${escapeHtml(r.TenKhach)}"><b>${escapeHtml(r.TenKhach)}</b></a>
          ${cap ? `<button type="button" class="btn small secondary act-2c" data-kh="${cap.khachHangID}"
              title="Đối tác này vừa là khách vừa là nhà cung cấp — xem cả hai chiều trong một bảng"
              style="margin-left:6px;padding:0 6px;">↔ 2 chiều</button>` : ''}</td>
        ${/* v8.89: data-cot + data-so để dòng TỔNG cộng lại được theo kết quả đang lọc. Khớp theo
             TÊN cột, cộng theo số thô — xem wireTableSearch() ở common.js. */''}
        <td style="text-align:right;" data-cot="PhaiThu" data-so="${Number(r.PhaiThu) || 0}">${fmtNumber(r.PhaiThu)}</td>
        <td style="text-align:right;" data-cot="DieuChinh" data-so="${Number(r.DieuChinh) || 0}">${r.DieuChinh ? fmtNumber(r.DieuChinh) : ''}</td>
        <td style="text-align:right;" data-cot="DaThu" data-so="${Number(r.DaThu) || 0}">${fmtNumber(r.DaThu)}</td>
        <td style="text-align:right;" data-cot="ConNo" data-so="${Number(r.ConNo) || 0}"><b style="color:${Number(r.ConNo) > 0 ? '#c0392b' : '#137333'};">${fmtNumber(r.ConNo)}</b></td>
        <td style="text-align:center;">${r.SoPhieu || 0}</td><td style="text-align:center;">${r.SoPhieuThu || 0}</td>
        <td>${r.LanCuoi ? fmtDate(r.LanCuoi) : ''}</td></tr>`;
      }).join('') || '<tr><td colspan="8" class="empty-hint">Chưa có công nợ khách hàng nào</td></tr>'}
        ${/* v6.47: data-tong để wireTableSort() luôn giữ dòng này ở cuối bảng. */''}
        ${rows.length ? `<tr data-tong style="font-weight:bold;background:#f1f3f4;">
          <td><span data-nhan-tong>TỔNG</span></td>
          <td style="text-align:right;" data-cot="PhaiThu" data-so="${t.PhaiThu}">${fmtNumber(t.PhaiThu)}</td>
          <td style="text-align:right;" data-cot="DieuChinh" data-so="${t.DieuChinh}">${fmtNumber(t.DieuChinh)}</td>
          <td style="text-align:right;" data-cot="DaThu" data-so="${t.DaThu}">${fmtNumber(t.DaThu)}</td>
          ${/* bọc <b> để dòng TỔNG cũng có màu như dòng dữ liệu, và để congLaiTong() thay đúng phần số */''}
          <td style="text-align:right;" data-cot="ConNo" data-so="${t.ConNo}"><b style="color:#c0392b;">${fmtNumber(t.ConNo)}</b></td><td colspan="3"></td></tr>` : ''}</tbody></table>`;
    wireTableSearch(body, null, {   // v8.89
      tongTheoLoc: true,
      tomTat: tt => {
        const o = body.querySelector('#cnTomTatKH');
        if (o) o.innerHTML = `Tổng còn phải thu: <b style="color:#c0392b;">${fmtNumber(tt.tong.ConNo || 0)}</b> đ / ${tt.hien} khách${tt.dangLoc ? ' (đang lọc)' : ''}${nhanDenNgay(den)}`;
      }
    });
    wireTableSort(body);   // v6.47: bấm tiêu đề cột để sắp xếp
    ganDenNgay(body, 'kh', 'kh', () => renderCongNoKH(perm));   // v9.65
    body.querySelector('#btnXuat').addEventListener('click', () => taiFile('/api/congno/export?loai=kh' + (den ? '&denNgay=' + den : ''), 'cong_no_khach_hang' + (den ? '_den_' + den : '') + '.xlsx'));
    /* v9.65: đang xem số dư đến ngày D thì sổ chi tiết mở ra cũng cắt đến D (từ đầu → D) để "Dư cuối kỳ" = "Còn nợ" trên bảng. */
    body.querySelectorAll('.act-ct').forEach(a => a.addEventListener('click', () => soChiTietKH(a.dataset.khach, den ? { tu: '', den } : undefined)));
    /* v7.81: nút "↔ 2 chiều". stopPropagation để bấm nút không kích hoạt luôn link tên khách bên cạnh. */
    body.querySelectorAll('.act-2c').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      soDoiTac2Chieu(b.dataset.kh);
    }));
  }

  /* Mở SỔ CHI TIẾT công nợ của MỘT khách. Gọi từ 2 chỗ: bảng "Công nợ khách hàng" ở đây và
     Dashboard kinh doanh (bấm tên khách) — xem `window.ModuleCongNo.soChiTietKH` ở cuối file.
     v7.44: BỌC try/catch. Route /congnokh/chitiet còn chặn thêm requireChucNang('CONGNO','congnokh'),
     nên tài khoản có quyền xem phân hệ Công nợ mà KHÔNG được cấp chức năng này sẽ bị 403; không bắt
     lỗi thì apiGet throw giữa hàm và người dùng thấy "bấm mà không có gì xảy ra". */
  /* `dongTruoc`: v8.87 — khi đổi kỳ, modal sổ cũ phải đóng NGAY TRƯỚC khi mở modal mới.
     ⚠️ Đừng closeModal() rồi mới gọi hàm này: giữa hai việc còn một lần await apiGet. Cơ chế "thay
     thế modal" của common.js chỉ áp dụng trong 600ms sau khi đóng — API chậm hơn là sổ cũ bị đẩy
     vào ngăn xếp, sổ mới mở chồng lên, đóng sổ mới lại lòi ra sổ cũ với kỳ cũ. Bấm Lọc vài lần là
     chạm trần 8 modal. */
  /* ================================================================================================
     v11.05 — MỘT HÀM DỰNG BẢNG CÔNG NỢ, HAI NƠI DÙNG.

     Nguyen 21/12/2026: *"ảnh phiếu bán hàng có sẵn rồi sao phải dựng lại ảnh cno. dùng chức năng
     chụp màn hình bảng thể hiện công nợ rồi gửi"*.

     🔴 ANH NÓI ĐÚNG, VÀ ĐÂY LÀ LỖI CỦA v10.96. Ảnh phiếu bán hàng gửi Zalo KHÔNG dựng lại gì — nó
     gọi `ModuleKhoHang.htmlPhieuBanHangDayDu()` rồi chụp. Còn ảnh công nợ thì v10.96 dựng một bảng
     HTML THỨ HAI nằm trong module.zalo.js. Hậu quả thấy ngay trong vòng một ngày: màn này tô nền
     vàng dòng gửi mẫu và có câu chú thích, bảng kia thì không — phải đi vá riêng ở v11.04. Đó đúng
     là cái §0.2 cấm: "một nghiệp vụ = một luồng".

     Nay bảng nằm ở ĐÂY (nơi nó vốn thuộc về). Modal sổ công nợ gọi nó, ảnh gửi Zalo gọi nó. Sửa một
     chỗ là cả hai cùng đổi — không bao giờ lệch nữa.

     `opt.choAnh = true` ⇒ dựng cho ẢNH:
       · bỏ khung cuộn (ảnh không cuộn được — cuộn là mất phần dưới),
       · số phiếu in CHỮ THƯỜNG chứ không phải link xanh (ảnh tĩnh, link xanh gạch chân trong ảnh
         gửi khách đọc như một liên kết hỏng).
     ================================================================================================ */
  function bangCongNoHtml(d, khach, opt) {
    const o = opt || {};
    const coKy = !!(d.tuNgay || d.denNgay);
    /* v11.05 — "KỲ THẬT" = có mốc BẮT ĐẦU. Bản ẢNH chỉ có "đến ngày" nên không có dư đầu kỳ để
       nói: hiện "Dư cuối kỳ" cạnh "Còn nợ hiện tại" với HAI SỐ GIỐNG HỆT NHAU, cộng dòng
       "DƯ ĐẦU KỲ 0" ô ngày trống, chỉ làm tờ gửi khách rối. MÀN HÌNH giữ nguyên: ở đó lọc được
       từ-ngày thật, và v8.87 cố ý hiện cả hai số vì khi đó chúng KHÁC nhau. */
    const coKyThat = coKy && !(o.choAnh && !d.tuNgay);
    const rows = d.rows || [];
    const dongSo = coKyThat
      ? `Dư cuối kỳ: <b style="color:#c0392b;font-size:16px;">${fmtNumber(d.duCuoiKy)}</b> đ
         <span style="color:#5f6368;margin-left:14px;">Còn nợ hiện tại: <b>${fmtNumber(d.conNo)}</b> đ</span>`
      /* v11.59: ảnh "đến ngày" (không có từ ngày) in số CÒN NỢ ĐẾN NGÀY ĐÓ = duCuoiKy (soLieuCongNoKhach nay trả conNo = hôm nay);
         không chọn ngày thì duCuoiKy = conNo nên màn hình không đổi. */
      : `Còn nợ: <b style="color:#c0392b;font-size:16px;">${fmtNumber(d.duCuoiKy != null ? d.duCuoiKy : d.conNo)}</b> đ`;
    const oSo = (r) => (o.choAnh ? `<b>${escapeHtml(r.SoPhieu || '')}</b>` : oSoPhieu(r));
    const bang = `
      <table><thead><tr><th>Ngày</th><th>Loại</th><th>Số phiếu</th><th>Phát sinh</th><th>Thanh toán</th><th>Còn nợ lũy kế</th><th>Diễn giải</th></tr></thead>
      ${/* v7.59: dòng phiếu GỬI MẪU được đánh dấu — lúc đối chiếu nợ với khách, đây thường là khoản
           khách nói "cái này là mẫu anh mượn". Tiền KHÔNG đổi: phiếu gửi mẫu vẫn ghi nợ đủ, khách
           trả mẫu thì Phiếu nhập lại ghi âm để triệt tiêu.
           v11.05: `print-color-adjust` để nền vàng còn sống khi KHÁCH IN ảnh ra giấy — nhãn
           `nhanGuiMau` là chữ có viền nên dù nền rớt vẫn đọc được (bài học v9.10). */''}
      <tbody>${rows.map(r => `<tr ${Number(r.LaHangMau) === 1 ? 'style="background:#fffbe6;-webkit-print-color-adjust:exact;print-color-adjust:exact;"' : ''}>
        <td>${fmtDate(r.Ngay)}</td>
        <td>${escapeHtml(r.Loai)}${nhanGuiMau(r)}</td>
        <td>${oSo(r)}</td>
        <td style="text-align:right;">${Number(r.PhatSinh) ? fmtNumber(r.PhatSinh) : ''}</td>
        <td style="text-align:right;">${Number(r.ThanhToan) ? fmtNumber(r.ThanhToan) : ''}</td>
        <td style="text-align:right;"><b>${fmtNumber(r.LuyKe)}</b></td><td>${escapeHtml(r.DienGiai || '')}</td></tr>`).join('')
        || `<tr><td colspan="7" class="empty-hint">${coKy ? 'Không có phát sinh nào trong kỳ' : 'Chưa có phát sinh nào'}</td></tr>`}
        ${/* v8.87: DƯ ĐẦU KỲ nằm DƯỚI CÙNG vì bảng xếp mới-nhất-trên-đầu. Đặt nó lên đầu bảng cho
             "giống sổ kế toán" là sai thứ tự đọc: cột lũy kế ở đây chạy từ dưới lên.
             data-tong BẮT BUỘC: không có nó, themCotStt() của common.js đánh số thứ tự cho
             "DƯ ĐẦU KỲ" như một chứng từ. */''}
        ${/* v11.05: bản ẢNH chỉ có "đến ngày", KHÔNG có mốc bắt đầu ⇒ dòng "DƯ ĐẦU KỲ 0" với ô
             ngày trống chỉ là nhiễu trên tờ gửi khách. Màn hình GIỮ NGUYÊN: ở đó người dùng lọc
             được từ-ngày thật, và v8.87 cố ý hiện cả dư đầu kỳ lẫn còn nợ hiện tại. */''}
        ${coKyThat ? `<tr data-tong style="font-weight:700;background:#f1f3f4;">
          <td>${d.tuNgay ? fmtDate(d.tuNgay) : ''}</td><td colspan="4">DƯ ĐẦU KỲ</td>
          <td style="text-align:right;">${fmtNumber(d.duDauKy)}</td><td></td></tr>` : ''}
        </tbody></table>`;
    return `
      ${o.choAnh ? `<div style="font-weight:700;font-size:16px;margin-bottom:4px;">Sổ công nợ: ${escapeHtml(khach || '')}</div>` : ''}
      ${o.choAnh ? `<div style="margin-bottom:8px;">${dongSo}</div>` : ''}
      ${o.choAnh ? bang : `<div style="max-height:60vh;overflow:auto;">${bang}</div>`}
      ${coKyThat ? `<div class="empty-hint" style="text-align:left;">Cột <b>Còn nợ lũy kế</b> đọc <b>từ dưới lên</b>: bắt đầu từ dòng <b>DƯ ĐẦU KỲ</b> ở cuối bảng, cộng dần lên đến dòng trên cùng là <b>dư cuối kỳ (${fmtNumber(d.duCuoiKy)} đ)</b>.</div>` : ''}
      ${rows.some(r => Number(r.LaHangMau) === 1)
        ? '<div class="empty-hint" style="text-align:left;">Dòng nền vàng là <b>phiếu gửi mẫu / cho mượn</b> — vẫn ghi nợ đủ như bán. Khách trả mẫu thì lập <b>Phiếu nhập lại</b> để trừ lại khoản này (Phiếu nhập kho không trừ công nợ).</div>' : ''}`;
  }

  async function soChiTietKH(khach, ky, dongTruoc) {
    ky = ky || {};
    let d;
    const q = '/api/congno/congnokh/chitiet?khach=' + encodeURIComponent(khach)
      + (ky.tu ? '&tuNgay=' + ky.tu : '') + (ky.den ? '&denNgay=' + ky.den : '');
    try { d = (await apiGet(q)).data; }
    catch (err) { toast('Không mở được sổ công nợ của "' + khach + '": ' + err.message, 'error'); return; }
    if (dongTruoc) closeModal();
    const coKy = !!(d.tuNgay || d.denNgay);
    const moTaKy = coKy
      ? `Kỳ ${d.tuNgay ? fmtDate(d.tuNgay) : '...'} → ${d.denNgay ? fmtDate(d.denNgay) : '...'}`
      : 'Toàn bộ phát sinh';
    /* v8.87: khi Đến ngày lùi về quá khứ thì DƯ CUỐI KỲ ≠ CÒN NỢ HIỆN TẠI. Hiện CẢ HAI — để một số
       duy nhất là người đọc tự hiểu thành số kia, rồi mang đi đòi nợ sai. */
    const dongSo = coKy
      ? `Dư cuối kỳ: <b style="color:#c0392b;font-size:16px;">${fmtNumber(d.duCuoiKy)}</b> đ
         <span style="color:#5f6368;margin-left:14px;">Còn nợ hiện tại: <b>${fmtNumber(d.conNo)}</b> đ</span>`
      : `Còn nợ: <b style="color:#c0392b;font-size:16px;">${fmtNumber(d.conNo)}</b> đ`;
    const modal = openModal(`
      <h3>Sổ công nợ: ${escapeHtml(khach)}</h3>
      <div style="margin-bottom:8px;">${dongSo}</div>
      ${/* v8.87: khối chọn kỳ nằm TRÊN bảng. Trước đây nó nằm dưới cùng, cạnh hai nút xuất file, nên
           người dùng chọn kỳ rồi chờ bảng đổi — mà bảng không liên quan gì tới nó (Nguyen 2026-10-12). */''}
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;padding:8px 10px;background:#f8f9fa;border-radius:6px;">
        <span style="font-size:12px;color:#5f6368;">Lọc kỳ:</span>
        ${oKyNhanhHtml('ctKyNhanh') /* v9.17: chọn tháng/quý/năm là lọc luôn */}
        <input type="date" id="ctTuNgay" value="${d.tuNgay || ''}" style="width:auto;">
        <span style="font-size:12px;color:#5f6368;">đến</span>
        <input type="date" id="ctDenNgay" value="${d.denNgay || ''}" style="width:auto;">
        <button type="button" class="btn small" id="btnLocKy">🔍 Lọc</button>
        ${coKy ? '<button type="button" class="btn small secondary" id="btnBoKy">✖ Bỏ lọc</button>' : ''}
        <span style="font-size:12px;color:#5f6368;margin-left:6px;">${escapeHtml(moTaKy)}</span>
      </div>
      ${/* v11.05: bảng + hai dòng chú thích nay do bangCongNoHtml() dựng — ẢNH gửi Zalo gọi
           CHÍNH hàm này, nên màn và ảnh không bao giờ lệch nhau nữa (§0.2). */''}
      ${bangCongNoHtml(d, khach)}
      ${/* v6.47: xuất riêng sổ của khách này. v7.34: thêm khối kỳ + nút xuất mẫu sổ kế toán.
           v8.87: truyền kỳ đang lọc xuống để hai khối ngày trong cửa sổ này không lệch nhau. */''}
      ${khoiXuatSoHtml({ tu: d.tuNgay || '', den: d.denNgay || '' })}
      <div class="modal-actions">
        <button type="button" class="btn small secondary" id="btnInSo" title="In bảng đang xem ở trên — liệt kê theo chứng từ">🖨️ In sổ tổng hợp</button>
        ${/* v8.87: nói rõ file này KHÔNG theo kỳ. Route /export dựng nhiều sheet chứng từ và chưa
             nhận kỳ; để nhãn cũ thì người dùng đang lọc tháng 10, bấm xuất, ra file toàn bộ lịch sử
             mà không biết — bản in và file Excel từ cùng một cửa sổ lại lệch nhau. Muốn Excel theo
             kỳ thì dùng nút ⬇️ Xuất Excel ở khối "Sổ chi tiết" ngay dưới. */''}
        <button type="button" class="btn small secondary" id="btnXuatCT" title="TOÀN BỘ lịch sử, không áp kỳ đang lọc. File gồm: sổ chi tiết + từng dòng hàng của phiếu bán hàng + danh sách phiếu thu">⬇️ Xuất Excel toàn bộ (kèm chứng từ)</button>
        <button type="button" class="btn secondary" id="btnDong">Đóng</button></div>`);
    modal.querySelector('#btnDong').addEventListener('click', closeModal);

    /* v8.87: Lọc = mở lại chính sổ này với kỳ mới. Không lọc tại chỗ trên mảng đang có, vì còn phải
       lấy DƯ ĐẦU KỲ — số đó nằm ở các dòng TRƯỚC kỳ, tức là những dòng không có trong mảng này. */
    const locKy = (tu, den) => soChiTietKH(khach, { tu, den }, true);
    ganKyNhanh(modal, 'ctKyNhanh', 'ctTuNgay', 'ctDenNgay', locKy);   // v9.17
    modal.querySelector('#btnLocKy').addEventListener('click', () => {
      const tu = modal.querySelector('#ctTuNgay').value || '';
      const den = modal.querySelector('#ctDenNgay').value || '';
      if (tu && den && tu > den) { toast('Từ ngày phải nhỏ hơn hoặc bằng đến ngày.', 'error'); return; }
      if (!tu && !den) { toast('Chọn ít nhất một mốc ngày, hoặc bấm "Bỏ lọc".', 'error'); return; }
      locKy(tu, den);
    });
    const nutBoKy = modal.querySelector('#btnBoKy');
    if (nutBoKy) nutBoKy.addEventListener('click', () => locKy('', ''));

    /* v7.82: in đúng những dòng đang xem.
       v8.87: ĐỔI TÊN thành "SỔ TỔNG HỢP". Bảng này liệt kê theo CHỨNG TỪ; sổ 10 cột của nút "Xem sổ"
       mới là sổ chi tiết (có dòng hàng thụt lề). Để hai bản in cùng một tên thì người nhận không
       phân biệt được đang cầm cái nào. */
    modal.querySelector('#btnInSo').addEventListener('click', () => inSoCongNo({
      tieuDe: 'SỔ TỔNG HỢP CÔNG NỢ KHÁCH HÀNG', doiTuong: khach,
      dongTom: coKy
        ? [moTaKy, `<b>Dư đầu kỳ:</b> ${fmtNumber(d.duDauKy)} đ`,
           `<b>Dư cuối kỳ:</b> ${fmtNumber(d.duCuoiKy)} đ`,
           `<b>Còn nợ hiện tại:</b> ${fmtNumber(d.conNo)} đ`]
        : [`<b>Còn nợ:</b> ${fmtNumber(d.conNo)} đ`],
      cot: COT_SO_1CHIEU(d.rows || []), rows: d.rows || [],
      tenFile: 'So tong hop cong no - ' + khach
    }));
    modal.querySelector('#btnXuatCT').addEventListener('click', () =>
      taiFile('/api/congno/export?loai=kh&khach=' + encodeURIComponent(khach), 'cong_no_khach.xlsx'));
    noiDayXuatSo(modal, 'loai=kh&khach=' + encodeURIComponent(khach), 'so_chi_tiet_cong_no.xlsx');   // v7.34
    // v6.55 — đóng/mở lại sổ sau khi xem chứng từ: giữ nguyên kỳ đang lọc, đừng nhảy về toàn bộ.
    noiDaySoPhieu(modal, () => soChiTietKH(khach, { tu: d.tuNgay || '', den: d.denNgay || '' }));
  }

  /* ================================================================================================
     v7.82 — IN SỔ CÔNG NỢ. Một bộ dựng bản in dùng CHUNG cho cả ba sổ (khách hàng / nhà cung cấp /
     đối tác 2 chiều) — ba sổ khác nhau ở TÊN CỘT và cách lấy giá trị, phần còn lại (đầu phiếu, kẻ
     bảng, dòng tổng, chỗ ký) giống hệt nhau nên không có lý do viết ba lần.

     ⚠️ In ĐÚNG những dòng đang xem trên màn hình (mảng `rows` đã nhận về), KHÔNG gọi lại API với
     tham số khác — in ra một tập dữ liệu khác với cái người dùng vừa đối chiếu là nguồn cãi nhau.
     Thứ tự giữ nguyên mới-nhất-trên-đầu như màn hình; có ghi chú để người đọc biết cột lũy kế phải
     đọc từ dưới lên (giống file Excel).
     ================================================================================================ */
  /* ================================================================================================
     v9.10 — NHÃN "GỬI MẪU" DÙNG CHUNG cho MỌI nơi hiện dòng chứng từ công nợ.

     Nguyen 2026-10-30: *"sổ công nợ và chi tiết công nợ những phiếu mẫu thêm cờ gửi mẫu"*.
     Từ v7.59 chỉ BẢNG TRÊN MÀN HÌNH có nhãn; bản IN (thứ khách ký) và bản Excel thì không — vì mọi
     chỗ "map lại từng field" ở backend đều làm rớt `LaHangMau`. Nay một hàm, bốn nơi gọi.

     🔴 BẢN IN KHÔNG ĐƯỢC CHỈ DỰA VÀO MÀU NỀN — trình duyệt mặc định TẮT in nền (background graphics),
     nên dòng nền vàng `#fffbe6` của màn hình in ra là TRẮNG TRƠN. Nhãn phải là CHỮ CÓ VIỀN để đọc
     được cả khi in đen trắng. Viền dùng `#ad6800` (đậm) thay cho `#ffd591` của bản cũ chính vì thế.
     `print-color-adjust:exact` chỉ là lớp tăng cường — máy nào cho in nền thì đẹp hơn, không có thì
     vẫn đọc được chữ.
     ================================================================================================ */
  const nhanGuiMau = (r) => (Number(r && r.LaHangMau) === 1
    ? '<div><span style="display:inline-block;padding:0 5px;border-radius:3px;font-size:10px;'
      + 'font-weight:700;line-height:1.5;background:#fff7e6;color:#ad6800;border:1px solid #ad6800;'
      + '-webkit-print-color-adjust:exact;print-color-adjust:exact;">Gửi mẫu</span></div>'
    : '');

  function inSoCongNo(opt) {
    const cot = opt.cot || [];
    const rows = opt.rows || [];
    const soCot = cot.length;
    const oTong = (c) => (typeof c.tong === 'function' ? c.tong() : '');
    printHtml(opt.tenFile || 'So cong no', `
      <h2 style="text-align:center;margin:0 0 4px;">${escapeHtml(opt.tieuDe || 'SỔ CÔNG NỢ')}</h2>
      <table style="margin-top:8px;">
        <tr><td style="width:50%;"><b>Đối tượng:</b> ${escapeHtml(opt.doiTuong || '')}</td>
            <td><b>Ngày in:</b> ${fmtDate(new Date())}</td></tr>
        ${(opt.dongTom || []).map(d => `<tr><td colspan="2">${d}</td></tr>`).join('')}
      </table>
      <div style="font-style:italic;font-size:11px;color:#5f6368;margin-top:6px;">
        Xếp theo ngày mới nhất lên trên. Cột lũy kế là số dư sau từng chứng từ — đọc từ dưới lên.</div>
      <table style="margin-top:6px;width:100%;border-collapse:collapse;" border="1" cellpadding="4">
        <thead><tr><th style="width:34px;">TT</th>
          ${cot.map(c => `<th${c.rong ? ` style="width:${c.rong};"` : ''}>${escapeHtml(c.nhan)}</th>`).join('')}
        </tr></thead>
        <tbody>
          ${rows.map((r, i) => `<tr>
            <td style="text-align:center;">${i + 1}</td>
            ${cot.map(c => `<td${c.phai ? ' style="text-align:right;"' : ''}>${c.o(r)}</td>`).join('')}
          </tr>`).join('') || `<tr><td colspan="${soCot + 1}" style="text-align:center;">Chưa có phát sinh nào</td></tr>`}
          ${rows.length ? `<tr data-tong style="font-weight:700;background:#f1f3f4;">
            <td colspan="${1 + cot.findIndex(c => c.tong)}" style="text-align:right;">TỔNG</td>
            ${cot.filter((c, i) => i >= cot.findIndex(x => x.tong)).map(c => `<td style="text-align:right;">${oTong(c)}</td>`).join('')}
          </tr>` : ''}
        </tbody>
      </table>
      ${/* Dùng CLASS .p-sign của printHtml, không tự khai style — mọi phiếu trong hệ thống có cùng
           một khối chỗ ký, sửa 1 chỗ là đổi hết. */''}
      <div class="p-sign">
        <div><div class="line">Người lập</div></div>
        <div><div class="line">Kế toán</div></div>
        <div><div class="line">Đối tượng xác nhận</div></div>
      </div>`, { extraStyle: 'th,td{font-size:11.5px;padding:3px 5px;} h2{font-size:17px;}' });
  }

  /* Hai bộ cột — chỉ khác nhau ở đây. `tong` đánh dấu cột nào bắt đầu có dòng tổng ở cuối.

     Sổ MỘT CHIỀU dùng cho 3 màn (khách hàng / nhà cung cấp / nhà gia công): cùng một cấu trúc dữ liệu
     (Ngay, Loai, SoPhieu, PhatSinh, ThanhToan, LuyKe, DienGiai) nhưng TÊN CỘT trên màn hình khác nhau
     ("Số phiếu" vs "Số phiếu / HĐ" vs "Lệnh SX / Số phiếu"; "Thanh toán" vs "Đã trả") — bản in phải
     ghi ĐÚNG tên người dùng đang thấy, nên nhận `nhan` để đổi nhãn thay vì nhân bản cả bộ cột.
     ⚠️ Dòng TỔNG của cột lũy kế lấy `rows[0].LuyKe` — số dư của chứng từ MỚI NHẤT, vì sổ xếp
     mới-nhất-trên-đầu (v7.79). Cộng dồn cả cột lũy kế là vô nghĩa. */
  const COT_SO_1CHIEU = (rows, nhan) => [
    { nhan: 'Ngày', rong: '78px', o: r => fmtDate(r.Ngay) },
    { nhan: 'Loại', o: r => escapeHtml(r.Loai || '') + nhanGuiMau(r) },
    { nhan: (nhan && nhan.soPhieu) || 'Số phiếu', o: r => escapeHtml(r.SoPhieu || '') },
    { nhan: 'Phát sinh', phai: true, o: r => (Number(r.PhatSinh) ? fmtNumber(r.PhatSinh) : ''),
      tong: () => fmtNumber(rows.reduce((s, r) => s + (Number(r.PhatSinh) || 0), 0)) },
    { nhan: (nhan && nhan.thanhToan) || 'Thanh toán', phai: true, o: r => (Number(r.ThanhToan) ? fmtNumber(r.ThanhToan) : ''),
      tong: () => fmtNumber(rows.reduce((s, r) => s + (Number(r.ThanhToan) || 0), 0)) },
    { nhan: 'Còn nợ lũy kế', phai: true, o: r => `<b>${fmtNumber(r.LuyKe)}</b>`,
      tong: () => fmtNumber((rows[0] || {}).LuyKe || 0) },
    { nhan: 'Diễn giải', o: r => escapeHtml(r.DienGiai || '') }
  ];
  const COT_SO_2CHIEU = (d) => [
    { nhan: 'Ngày', rong: '78px', o: r => fmtDate(r.Ngay) },
    { nhan: 'Chiều', rong: '72px', o: r => (r.Ben === 'ThuVe' ? 'Bán / thu' : 'Mua / chi') },
    { nhan: 'Loại chứng từ', o: r => escapeHtml(r.Loai || '') + nhanGuiMau(r) },
    { nhan: 'Số phiếu', o: r => escapeHtml(r.SoPhieu || '') },
    { nhan: 'Phải thu', phai: true, o: r => (Number(r.PhaiThu) ? fmtNumber(r.PhaiThu) : ''),
      tong: () => fmtNumber(d.phaiThu) },
    { nhan: 'Phải trả', phai: true, o: r => (Number(r.PhaiTra) ? fmtNumber(r.PhaiTra) : ''),
      tong: () => fmtNumber(d.phaiTra) },
    { nhan: 'Chênh lệch lũy kế', phai: true, o: r => `<b>${fmtNumber(r.ChenhLech)}</b>`,
      tong: () => fmtNumber(d.chenhLech) },
    { nhan: 'Diễn giải', o: r => escapeHtml(r.DienGiai || '') }
  ];

  /* ================================================================================================
     v7.81 — SỔ CÔNG NỢ 2 CHIỀU: khách hàng ĐỒNG THỜI là nhà cung cấp.
     Một bảng duy nhất gom đủ 4 loại chứng từ của đối tác đó — phiếu bán hàng, phiếu nhập kho (vải /
     phụ kiện / hàng hoá), phiếu thu, phiếu chi — kèm 3 số: phải thu, phải trả, chênh lệch.

     ⚠️ HAI CỘT TIỀN RIÊNG, KHÔNG GỘP: bên bán làm tăng PHẢI THU, bên mua làm tăng PHẢI TRẢ. Gộp vào
     một cột lũy kế là lấy tiền bán trừ tiền mua — sai hoàn toàn. Xem soDoiTac2Chieu() ở backend.
     Đây chỉ là cách XEM: hai sổ một chiều và bản in Sổ kế toán giữ nguyên, không sinh chứng từ bù trừ.
     ================================================================================================ */
  async function soDoiTac2Chieu(khachHangId, quayLai) {
    let d;
    try { d = (await apiGet('/api/congno/doitac/chitiet?khachHangId=' + encodeURIComponent(khachHangId))).data; }
    catch (err) { toast('Không mở được sổ công nợ 2 chiều: ' + err.message, 'error'); return; }
    const cl = Number(d.chenhLech) || 0;
    const modal = openModal(`
      <h3>Công nợ 2 chiều: ${escapeHtml(d.tenKhachHang || '')}</h3>
      <p class="empty-hint" style="text-align:left;">Đối tác này vừa là <b>khách hàng</b> vừa là <b>nhà cung cấp</b>${d.tenNCC ? ` (NCC: ${escapeHtml(d.tenNCC)})` : ''}. Bảng dưới gom cả hai chiều.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div style="flex:1;min-width:170px;border:1px solid #cfd8dc;border-radius:6px;padding:8px 10px;background:#fff;">
          <div style="font-size:12px;color:#5f6368;">Họ nợ mình (phải thu)</div>
          <div style="font-size:19px;font-weight:700;color:#c0392b;">${fmtNumber(d.phaiThu)} đ</div></div>
        <div style="flex:1;min-width:170px;border:1px solid #cfd8dc;border-radius:6px;padding:8px 10px;background:#fff;">
          <div style="font-size:12px;color:#5f6368;">Mình nợ họ (phải trả)</div>
          <div style="font-size:19px;font-weight:700;color:#1565c0;">${fmtNumber(d.phaiTra)} đ</div></div>
        <div style="flex:1;min-width:190px;border:1px solid #cfd8dc;border-radius:6px;padding:8px 10px;background:#f1f8e9;">
          <div style="font-size:12px;color:#5f6368;">Chênh lệch</div>
          <div style="font-size:19px;font-weight:700;color:${cl < 0 ? '#1565c0' : '#c0392b'};">${fmtNumber(Math.abs(cl))} đ</div>
          <div style="font-size:12px;color:#5f6368;">${cl === 0 ? 'hai bên cân nhau' : (cl > 0 ? 'họ còn nợ mình' : 'mình còn nợ họ')}</div></div>
      </div>
      <div style="max-height:56vh;overflow:auto;">
      <table><thead><tr><th>Ngày</th><th>Chiều</th><th>Loại</th><th>Số phiếu</th>
        <th class="num">Phải thu</th><th class="num">Phải trả</th><th class="num">Chênh lệch lũy kế</th><th>Diễn giải</th></tr></thead>
      <tbody>${(d.rows || []).map(r => `<tr>
        <td>${fmtDate(r.Ngay)}</td>
        <td>${r.Ben === 'ThuVe'
          ? '<span class="badge" style="background:#fdecea;color:#c0392b;">Bán / thu</span>'
          : '<span class="badge" style="background:#e8f0fe;color:#1565c0;">Mua / chi</span>'}</td>
        ${/* v9.10: sổ 2 chiều cũng phải có cờ Gửi mẫu — bản in đã có, thiếu ở đây là người duyệt
             số trên màn không thấy cờ mà in ra lại thấy, đúng kiểu hai bản đọc lệch nhau. */''}
        <td>${escapeHtml(r.Loai || '')}${nhanGuiMau(r)}</td>
        <td>${oSoPhieu(r)}</td>
        <td style="text-align:right;">${Number(r.PhaiThu) ? fmtNumber(r.PhaiThu) : ''}</td>
        <td style="text-align:right;">${Number(r.PhaiTra) ? fmtNumber(r.PhaiTra) : ''}</td>
        <td style="text-align:right;"><b>${fmtNumber(r.ChenhLech)}</b></td>
        <td>${escapeHtml(r.DienGiai || '')}</td></tr>`).join('')
        || '<tr><td colspan="8" class="empty-hint">Chưa có phát sinh nào ở cả hai chiều</td></tr>'}</tbody></table></div>
      <div class="empty-hint" style="text-align:left;">Đây là bảng để <b>xem và đối chiếu</b>. Muốn cấn trừ thật thì vẫn lập phiếu thu / phiếu chi như bình thường — hệ thống không tự sinh chứng từ bù trừ.</div>
      <div class="modal-actions">
        ${/* v7.82: file gồm sheet sổ 2 chiều của đối tác này + sheet tổng hợp mọi đối tác đã ghép. */''}
        <button type="button" class="btn small secondary" id="btnIn2c">🖨️ In</button>
        <button type="button" class="btn small secondary" id="btnXuat2c"
          title="File gồm: sổ 2 chiều của đối tác này + bảng tổng hợp tất cả đối tác đã ghép">⬇️ Xuất Excel</button>
        <button type="button" class="btn secondary" id="btnDong2c">Đóng</button></div>`);
    modal.querySelector('#btnIn2c').addEventListener('click', () => inSoCongNo({
      tieuDe: 'SỔ CÔNG NỢ 2 CHIỀU',
      doiTuong: (d.tenKhachHang || '') + (d.tenNCC ? '  ·  NCC: ' + d.tenNCC : ''),
      dongTom: [`<b>Phải thu:</b> ${fmtNumber(d.phaiThu)} đ &nbsp;·&nbsp; <b>Phải trả:</b> ${fmtNumber(d.phaiTra)} đ`
        + ` &nbsp;·&nbsp; <b>Chênh lệch:</b> ${fmtNumber(Math.abs(cl))} đ (${cl === 0 ? 'cân nhau' : (cl > 0 ? 'họ còn nợ mình' : 'mình còn nợ họ')})`],
      cot: COT_SO_2CHIEU(d), rows: d.rows || [],
      tenFile: 'So cong no 2 chieu - ' + (d.tenKhachHang || '')
    }));
    modal.querySelector('#btnDong2c').addEventListener('click', quayLai || closeModal);
    modal.querySelector('#btnXuat2c').addEventListener('click', () => taiFile(
      '/api/congno/doitac/export?khachHangId=' + encodeURIComponent(khachHangId),
      'cong_no_2_chieu.xlsx'));
    noiDaySoPhieu(modal, () => soDoiTac2Chieu(khachHangId, quayLai));
  }

  /* Danh sách đối tác đã ghép — nạp MỘT lần cho mỗi lần vẽ bảng công nợ, để biết dòng nào có nút
     "2 chiều". Lỗi / chưa chạy migration thì trả map rỗng: bảng công nợ vẫn chạy y như cũ. */
  async function mapDoiTac2Chieu() {
    try {
      const ds = (await apiGet('/api/congno/doitac')).data || [];
      const m = new Map();
      ds.forEach(x => m.set(String(x.tenKhachHang || '').trim().toLowerCase(), x));
      return m;
    } catch (e) { return new Map(); }
  }

  /* ================================================================================================
     v7.34 — KHỐI XUẤT EXCEL trong popup sổ công nợ (dùng CHUNG cho khách hàng và nhà cung cấp).
     Hai nút, hai mục đích khác nhau — đặt cạnh nhau để không ai phải đoán:
       • "Xuất sổ chi tiết"  -> ?kieu=so  : mẫu SỔ KẾ TOÁN 9 cột (Mã / Ngày / Số / Diễn giải / Số lượng
                                /Đơn giá / Thành tiền / 2 cột tiền), có Dư đầu kỳ – Phát sinh trong kỳ
                                – Dư cuối kỳ và các dòng hàng thụt lề dưới từng chứng từ. Theo KỲ.
       • "Xuất tổng hợp"     -> không kèm kieu : giữ ĐÚNG file như trước (bảng tổng hợp + sổ chi tiết
                                của tất cả đối tượng + các sheet chứng từ).
     Kỳ mặc định: 01/01 năm nay -> hôm nay. Để trống cả hai ô = lấy toàn bộ phát sinh từ đầu.
     ================================================================================================ */
  function ngayISO(d) {
    const h = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${h(d.getMonth() + 1)}-${h(d.getDate())}`;
  }
  /* v8.87: `ky` tùy chọn — khi sổ bên trên đang lọc kỳ thì khối này lấy ĐÚNG kỳ đó làm mặc định.
     Hai khối ngày trong cùng một cửa sổ mà mặc định khác nhau là người dùng bấm "Xem sổ" rồi thấy
     số khác bảng đang xem, tưởng phần mềm tính sai. */
  function khoiXuatSoHtml(ky) {
    const nay = new Date();
    const tu = (ky && ky.tu) || ngayISO(new Date(nay.getFullYear(), 0, 1));
    const den = (ky && ky.den) || ngayISO(nay);
    return `
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0 0;padding-top:8px;border-top:1px solid #e0e0e0;">
        <span style="font-size:12px;color:#5f6368;">Sổ chi tiết (có dòng hàng) — kỳ:</span>
        ${oKyNhanhHtml('soKyNhanh') /* v9.17: chỉ ĐIỀN hai ô — khối này có hai nút hành động (Xem/Xuất), không tự bấm hộ */}
        <input type="date" id="soTuNgay" value="${tu}" style="width:auto;">
        <span style="font-size:12px;color:#5f6368;">đến</span>
        <input type="date" id="soDenNgay" value="${den}" style="width:auto;">
        ${/* v8.72: "Xem sổ" nay DỰNG BẢNG RA MÀN HÌNH (modal), nút In/PDF và Excel nằm NGAY TRONG
             modal đó — duyệt số xong mới xuất. Nút Excel ở đây giữ lại cho ai muốn tải thẳng. */''}
        <button type="button" class="btn small" id="btnXemSo"
          title="Dựng sổ theo kỳ đã chọn và hiện ngay trên màn hình. Xem xong, bấm In/PDF hoặc Xuất Excel ngay trong cửa sổ đó.">👁️ Xem sổ</button>
        <button type="button" class="btn small secondary" id="btnXuatSo"
          title="Tải thẳng file Excel, không xem trước. Mẫu sổ kế toán 10 cột: Dư đầu kỳ – phát sinh từng chứng từ (kèm dòng hàng) – Dư cuối kỳ">⬇️ Xuất Excel</button>
      </div>`;
  }
  /* `duong` là phần query xác định đối tượng, vd 'loai=kh&khach=...' hoặc 'loai=ncc&nccId=12'.
     CÙNG một chuỗi này dùng cho cả hai nút: route /export và route /so-ke-toan đọc y hệt bộ tham số
     (loai / khach / nccId), nên không có chuyện hai nút ra hai đối tượng khác nhau. */
  function kyDangChon(modal) {
    const tu = (modal.querySelector('#soTuNgay') || {}).value || '';
    const den = (modal.querySelector('#soDenNgay') || {}).value || '';
    if (tu && den && tu > den) { toast('Từ ngày phải nhỏ hơn hoặc bằng đến ngày.', 'error'); return null; }
    return { tu, den };
  }
  function noiDayXuatSo(modal, duong, tenFile) {
    ganKyNhanh(modal, 'soKyNhanh', 'soTuNgay', 'soDenNgay', null);   // v9.17: điền ô, người dùng tự bấm Xem/Xuất
    const nutXuat = modal.querySelector('#btnXuatSo');
    if (nutXuat) nutXuat.addEventListener('click', () => {
      const k = kyDangChon(modal);
      if (!k) return;
      taiFile(`/api/congno/export?${duong}&kieu=so&tuNgay=${k.tu}&denNgay=${k.den}`, tenFile);
    });
    const nutXem = modal.querySelector('#btnXemSo');   // v8.05, v8.72: vẽ ra màn thay vì nhảy vào hộp in
    if (nutXem) nutXem.addEventListener('click', () => {
      const k = kyDangChon(modal);
      if (k) xemSoKeToan(duong, k.tu, k.den, tenFile);
    });
  }

  /* ================================================================================================
     v8.05 — XEM SỔ CHI TIẾT CÔNG NỢ NGAY TRÊN MÀN HÌNH (thay cho việc bắt buộc tải file Excel).

     Nguyên (yêu cầu): "đổi xuất ra excel thành xuất ra file pdf luôn, mở ra xem chi tiết không cần
     lưu file". Bản in dựng bằng printHtml() -> hiện hộp in của trình duyệt; chọn máy in
     "Save as PDF" / "Microsoft Print to PDF" là ra file PDF, không chọn thì chỉ xem rồi đóng.
     Không có file nào rơi vào thư mục Downloads.

     ⚠️ KHÔNG tự tính lại số ở đây. Chia kỳ, dư đầu kỳ, lật thứ tự cũ->mới là chỗ rất dễ sai; route
     /api/congno/so-ke-toan trả DỮ LIỆU ĐÃ TÍNH, dùng chung nguồn với file Excel nên hai bản không
     thể lệch nhau. Hàm này chỉ vẽ.

     ⚠️ Bảng khai data-nostt: cột STT tự động sẽ đánh số cả dòng "Dư đầu kỳ", dòng hàng thụt lề và
     dòng tổng — vô nghĩa với sổ kế toán, mà ô nhãn gộp cột lại nằm đúng chỗ cột STT (đã từng nuốt
     mất nhãn dòng TỔNG ở v7.91). Sổ này đã có cột "Mã" riêng nên không cần STT.
     ================================================================================================ */
  /* ================================================================================================
     v8.72 — TÁCH PHẦN DỰNG HTML RA KHỎI printHtml().

     Nguyen (2026-10-07): "thêm nút xem khi chọn kỳ từ ngày đến ngày hiển thị ra màn hình xong mới
     xuất pdf, excel". Bản v8.05 nhảy THẲNG vào hộp in của trình duyệt — không xem được trên trang,
     muốn đổi kỳ phải đóng hộp in rồi làm lại từ đầu.

     Nay một hàm dựng, HAI nơi dùng: vẽ vào modal để xem, và đưa vào printHtml() để in.
     Viết hai bản là sớm muộn bản in khác bản đang xem — mà người dùng đã duyệt số trên màn rồi mới
     bấm in, lệch nhau là lệch đúng chỗ không ai ngờ.
     ================================================================================================ */
  function soKeToanHtml(d) {
    /* tien(): 0 để TRỐNG — dòng chứng từ chỉ có một trong hai cột tiền, in số 0 ở cột kia làm rối mắt.
       oPhai(): luôn in số, kể cả 0 — dùng cho 3 dòng tổng kết, ở đó "trống" và "bằng 0" khác nghĩa. */
    const tien = v => (Number(v) ? fmtNumber(v) : '');
    const oPhai = v => `<td style="text-align:right;">${fmtNumber(Number(v) || 0)}</td>`;
    /* Số dư DƯƠNG = còn nợ -> cột "hàng" (cột tăng nợ). Số dư ÂM = trả thừa -> cột tiền. Giống hệt
       oDu() của bản Excel, để hai bản đọc như nhau. */
    const oDu = (g) => (Number(g) >= 0 ? oPhai(Math.abs(Number(g) || 0)) + '<td></td>'
                                       : '<td></td>' + oPhai(Math.abs(Number(g) || 0)));
    const dongNhan = (nhan, hai) => `<tr style="font-weight:700;background:#f1f3f4;">
      <td></td><td></td><td></td><td>${nhan}</td><td></td><td></td><td></td><td></td>${hai}</tr>`;

    const ky = (d.tuNgay || d.denNgay)
      ? `Từ ngày ${d.tuNgay ? fmtDate(d.tuNgay) : '...'} đến ngày ${d.denNgay ? fmtDate(d.denNgay) : '...'}`
      : 'Toàn bộ phát sinh (không giới hạn kỳ)';
    const tenDT = escapeHtml(d.tenDoiTuong || '');

    const thanDong = (d.dong || []).map(r => {
      // v9.10: nhãn Gửi mẫu đặt ở cột DIỄN GIẢI — cột rộng nhất, badge không bị vỡ dòng như ở cột
      // "Số" (rộng 74px). Hàm soKeToanHtml dùng chung cho CẢ xem trên màn hình LẪN bản in/PDF nên
      // sửa một chỗ là cả hai cùng có.
      // ⚠️ Chỗ này là THÂN hàm map, KHÔNG phải bên trong template literal — comment kiểu chèn vào
      // chuỗi (dấu đô la + ngoặc nhọn) đặt ở đây là SyntaxError, đã làm sập máy thật ở v8.06.
      const cha = `<tr>
        <td style="text-align:center;">${escapeHtml(r.Ma || '')}</td>
        <td>${fmtDate(r.Ngay)}</td>
        <td>${escapeHtml(r.SoPhieu || '')}</td>
        <td>${escapeHtml(r.DienGiai || '')}${nhanGuiMau(r)}</td>
        <td></td><td></td><td></td><td></td>
        <td style="text-align:right;">${tien(r.No)}</td>
        <td style="text-align:right;">${tien(r.Co)}</td></tr>`;
      const con = (r.hang || []).map(h => `<tr style="color:#3c4043;">
        <td></td><td></td><td></td>
        <td style="padding-left:18px;">${escapeHtml(h.Ten || '')}</td>
        <td>${escapeHtml(h.MaHang || '')}</td>
        <td style="text-align:right;">${h.SoLuong ? fmtNumber(h.SoLuong) : ''}${h.DonVi ? ' ' + escapeHtml(h.DonVi) : ''}</td>
        <td style="text-align:right;">${tien(h.DonGia)}</td>
        <td style="text-align:right;">${tien(h.ThanhTien)}</td>
        <td></td><td></td></tr>`).join('');
      return cha + con;
    }).join('') || '<tr><td colspan="10" style="text-align:center;font-style:italic;">(không có phát sinh nào trong kỳ)</td></tr>';

    return `
      <h2 style="text-align:center;margin:0 0 4px;">SỔ CHI TIẾT CÔNG NỢ</h2>
      <div class="p-meta" style="text-align:center;">${escapeHtml(d.nhanDoiTuong || (d.laKH ? 'Khách hàng' : 'Nhà cung cấp'))}: ${tenDT}</div>
      <div class="p-meta" style="text-align:center;">${escapeHtml(ky)}</div>
      <div style="font-style:italic;font-size:11px;color:#5f6368;margin-top:6px;">${escapeHtml(d.chuGiaiMa || '')}</div>
      <table data-nostt style="margin-top:6px;width:100%;border-collapse:collapse;" border="1" cellpadding="4">
        <colgroup>
          <col style="width:34px;"><col style="width:62px;"><col style="width:74px;"><col>
          <col style="width:76px;"><col style="width:56px;"><col style="width:62px;"><col style="width:74px;">
          <col style="width:82px;"><col style="width:82px;">
        </colgroup>
        <thead><tr>
          <th>Mã</th><th>Ngày</th><th>Số</th><th>Diễn giải</th><th>Mã hàng</th>
          <th style="text-align:right;">Số lượng</th><th style="text-align:right;">Đơn giá</th>
          <th style="text-align:right;">Thành tiền</th>
          <th style="text-align:right;">${escapeHtml(d.nhanNo || '')}</th>
          <th style="text-align:right;">${escapeHtml(d.nhanCo || '')}</th>
        </tr></thead>
        <tbody>
          ${dongNhan('Dư đầu kỳ', oDu(d.duDau))}
          ${thanDong}
          ${dongNhan('Phát sinh trong kỳ', oPhai(d.tongNo) + oPhai(d.tongCo))}
          ${dongNhan('Dư cuối kỳ', oDu(d.duCuoi))}
          ${d.lech ? `<tr><td colspan="10" style="color:#c0392b;font-weight:700;font-size:11px;">
            ⚠️ Lệch ${fmtNumber(d.lech.theoLuyKe - d.lech.theoCong)}: dư cuối theo lũy kế = ${fmtNumber(d.lech.theoLuyKe)},
            còn dư đầu + phát sinh nợ − phát sinh có = ${fmtNumber(d.lech.theoCong)}. Kiểm tra lại chứng từ trong kỳ.</td></tr>` : ''}
        </tbody>
      </table>
      <div class="p-sign">
        <div><div class="line">Người lập</div></div>
        <div><div class="line">Kế toán</div></div>
        <div><div class="line">Đối tượng xác nhận</div></div>
      </div>`;
  }

  // Kiểu in dùng chung cho mọi bản in sổ kế toán — để bản in luôn khít khổ A4 như nhau.
  const KIEU_IN_SO = { extraStyle: 'th,td{font-size:10.5px;padding:2px 4px;} h2{font-size:17px;} table{table-layout:fixed;} td{word-wrap:break-word;}' };

  /* ================================================================================================
     v8.72 — XEM SỔ TRÊN MÀN HÌNH TRƯỚC, XONG MỚI IN / XUẤT EXCEL.

     Luồng mới: chọn kỳ → 👁️ Xem sổ → bảng hiện ngay trong modal → duyệt số → mới bấm 🖨️ In/PDF
     hoặc ⬇️ Xuất Excel. Sai kỳ thì đóng modal, sửa ngày, xem lại — không phải đi qua hộp in.

     ⚠️ KHÔNG tự tính lại số ở đây. Chia kỳ, dư đầu kỳ, lật thứ tự cũ->mới là chỗ rất dễ sai; route
     /api/congno/so-ke-toan trả DỮ LIỆU ĐÃ TÍNH, dùng chung nguồn với file Excel nên hai bản không
     thể lệch nhau. Hàm này chỉ vẽ.

     ⚠️ Nút Excel trong modal này phải dùng ĐÚNG tham số duong + ĐÚNG kỳ vừa xem. Dựng lại query từ
     ô ngày ở modal CHA là sai: người dùng có thể đã đổi ngày ở modal cha sau khi bấm Xem.
     ================================================================================================ */
  async function xemSoKeToan(duong, tu, den, tenFileExcel) {
    let d;
    try { d = (await apiGet(`/api/congno/so-ke-toan?${duong}&tuNgay=${tu}&denNgay=${den}`)).data; }
    catch (err) { toast('Không dựng được sổ chi tiết: ' + err.message, 'error'); return; }

    const than = soKeToanHtml(d);
    const modal = openModal(`
      <div class="bang-cuon" style="max-height:62vh;">${than}</div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnDongSo">Đóng</button>
        <button type="button" class="btn secondary" id="btnInSoXem" title="Mở hộp in của trình duyệt. Chọn máy in &quot;Save as PDF&quot; để ra file PDF.">🖨️ In / PDF</button>
        <button type="button" class="btn" id="btnExcelSoXem">⬇️ Xuất Excel</button>
      </div>`);
    modal.querySelector('#btnDongSo').addEventListener('click', closeModal);
    modal.querySelector('#btnInSoXem').addEventListener('click', () => {
      printHtml(`So chi tiet cong no - ${d.tenDoiTuong || ''}`, than, KIEU_IN_SO);
    });
    modal.querySelector('#btnExcelSoXem').addEventListener('click', () => {
      taiFile(`/api/congno/export?${duong}&kieu=so&tuNgay=${tu}&denNgay=${den}`,
        tenFileExcel || 'so_chi_tiet_cong_no.xlsx');
    });
  }

  /* v6.55: ô SỐ PHIẾU trong sổ công nợ — bấm được với mọi chứng từ có màn chi tiết.
     Backend trả kèm CtLoai ('PBH'|'PT'|'PC'|'PNV'|'PNPK') + CtID; dòng Điều chỉnh không có nên để
     chữ thường. Gom vào 1 hàm để hai sổ (khách hàng / nhà cung cấp) dùng chung, không trôi khỏi nhau. */
  function oSoPhieu(r) {
    const nhan = escapeHtml(r.SoPhieu || '');
    if (!r.CtLoai || !r.CtID) return nhan || '';
    return `<a href="javascript:void(0)" class="act-ct-xem" data-loai="${r.CtLoai}" data-id="${r.CtID}"><b>${nhan || '(xem)'}</b></a>`;
  }
  /* Popup chi tiết chứng từ. Phiếu bán hàng vẫn dùng hàm riêng vì có khối chiết khấu/VAT/đã thu
     theo mẫu Word; 4 loại còn lại chung một khuôn header + bảng dòng.

     ⚠️ v8.77 — ĐÂY LÀ LỰA CHỌN CÓ CHỦ ĐÍCH, KHÔNG PHẢI QUÊN DỌN.
     utils/chungTu.js nay ĐÃ có nhánh PBH, nên về kỹ thuật có thể bỏ dòng rẽ dưới đây để đi chung
     một đường. Cố tình KHÔNG làm, vì modal chung chỉ có mã / tên / SL / ĐVT / đơn giá / thành tiền
     — bỏ mất khối CK NPP, VAT, đã thu mà người xem sổ công nợ cần.
     CÁI GIÁ phải trả: xemPhieuBanHangTuCongNo() gọi /api/banhang/phieu/:id, route đó gate
     KHOHANG/view ⇒ người CHỈ có quyền Công nợ bấm vào dòng Phiếu bán hàng vẫn nhận 403.
     Muốn sửa đúng thì phải thêm một route ở congno.js trả đủ CK/VAT/đã thu và gate CONGNO/view —
     việc riêng, chưa làm. Đừng "dọn dẹp" bằng cách xóa dòng rẽ: như vậy là đổi lỗi 403 lấy việc
     mất thông tin. */
  async function xemChungTu(loai, id, quayLai) {
    if (loai === 'PBH') return xemPhieuBanHangTuCongNo(id, quayLai);
    let d;
    try { d = (await apiGet(`/api/congno/chungtu?loai=${encodeURIComponent(loai)}&id=${encodeURIComponent(id)}`)).data; }
    catch (err) { toast('Không mở được chứng từ: ' + err.message, 'error'); return; }
    const h = d.header || {};
    const dong = d.dong || [];
    /* v8.77: thêm NgayXuat / NgayBan — thiếu hai cái này thì mở phiếu xuất vải (PXV) từ sổ công nợ
       ra ô "Ngày" trống, trong khi mở đúng phiếu đó từ Báo cáo lại hiện. Giữ ĐỒNG BỘ với
       module.baocao.js (hàm xemChungTu ở đó). */
    const ngay = h.NgayThu || h.NgayChi || h.NgayNhap || h.NgayXuat || h.NgayBan || h.Ngay;
    const doiTuong = h.TenDoiTuong || h.TenNCC || '';
    const tong = dong.reduce((s, x) => s + (Number(x.ThanhTien) || 0), 0);
    const m = openModal(`
      <h3>${escapeHtml(d.tieuDe || 'Chứng từ')}</h3>
      <div style="font-size:13px;margin-bottom:8px;">
        <b>Ngày:</b> ${fmtDate(ngay)}${doiTuong ? ` · <b>Đối tượng:</b> ${escapeHtml(doiTuong)}` : ''}
        ${h.MaTK ? ` · <b>Tài khoản:</b> ${escapeHtml(h.MaTK + ' - ' + (h.TenTK || ''))}` : ''}
        ${h.HinhThuc ? ` · <b>Hình thức:</b> ${escapeHtml(h.HinhThuc)}` : ''}
        ${h.SoTien != null ? `<div style="font-size:15px;margin-top:4px;">Số tiền: <b style="color:#c0392b;">${fmtNumber(h.SoTien)}</b> đ</div>` : ''}
        ${h.DienGiai || h.GhiChu ? `<div style="color:#5f6368;">Diễn giải: ${escapeHtml(h.DienGiai || h.GhiChu)}</div>` : ''}
        ${loai === 'PC' && dongTamUngTruLuong(h) ? `<div style="color:#b06000;font-weight:600;">${escapeHtml(dongTamUngTruLuong(h))}</div>` : ''}
        ${h.NguoiTao ? `<div style="color:#5f6368;">Người tạo: ${escapeHtml(h.NguoiTao)}</div>` : ''}
      </div>
      ${dong.length ? `<div style="max-height:50vh;overflow:auto;">
        <table><thead><tr><th>STT</th><th>Mã</th><th>Tên</th><th>SL</th><th>ĐVT</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
        <tbody>${dong.map((x, i) => `<tr>
          <td>${i + 1}</td><td>${escapeHtml(x.MaCay || '')}</td><td>${escapeHtml(x.Ten || '')}</td>
          <td style="text-align:right;">${fmtNumber(x.SoLuong)}</td><td>${escapeHtml(x.DonVi || '')}</td>
          <td style="text-align:right;">${fmtNumber(x.DonGia)}</td>
          <td style="text-align:right;"><b>${fmtNumber(x.ThanhTien)}</b></td></tr>`).join('')}
          <tr data-tong style="font-weight:bold;background:#f1f3f4;"><td colspan="6" style="text-align:right;">TỔNG</td>
            <td style="text-align:right;">${fmtNumber(tong)}</td></tr></tbody></table></div>` : ''}
      <div class="modal-actions">
        ${/* v6.56: phiếu thu/chi in được ngay trong popup — dùng lại inPhieuThuChi() của danh sách,
             header trả về từ /chungtu có đủ các trường mẫu phiếu cần. */''}
        ${(loai === 'PT' || loai === 'PC') ? '<button type="button" class="btn small secondary" id="btnInCT">🖨️ In phiếu</button>' : ''}
        <button type="button" class="btn secondary" id="btnDongCT">Đóng</button></div>`);
    const bIn = m.querySelector('#btnInCT');
    if (bIn) bIn.addEventListener('click', () => inPhieuThuChi(h, loai === 'PT' ? 'Thu' : 'Chi'));
    m.querySelector('#btnDongCT').addEventListener('click', () => { closeModal(); if (quayLai) quayLai(); });
  }
  // Gắn sự kiện cho mọi ô số phiếu bấm được trong 1 popup sổ.
  function noiDaySoPhieu(modal, quayLai) {
    modal.querySelectorAll('.act-ct-xem').forEach(a => a.addEventListener('click',
      () => xemChungTu(a.dataset.loai, a.dataset.id, quayLai)));
  }

  /* v6.52: XEM CHI TIẾT 1 PHIẾU BÁN HÀNG ngay từ sổ công nợ.
     Tự dựng bảng ở đây thay vì gọi sang module Thẻ kho: hàm xem bên đó gắn với `perm` và bộ nút
     Sửa/Hủy/Xóa của chính màn hình nó — gọi chéo sang là kéo theo cả mớ nút mà người xem sổ công nợ
     có thể không có quyền dùng. Ở đây chỉ cần XEM.
     `quayLai` để đóng popup phiếu thì về lại đúng sổ đang xem (app chỉ cho 1 modal cùng lúc). */
  /* v10.96 (Nguyen 21/12/2026: "quản lý công nợ, khi click vào phiếu bán hàng ra màn hình để sửa phiếu").

     GIỮ popup XEM ở trên và THÊM nút sang màn sửa — không thay hẳn. Lý do: popup này có khối
     CK NPP / VAT / đã thu theo mẫu Word mà màn sửa KHÔNG hiện (xem ghi chú v8.77 ngay trên).
     Bấm thẳng vào màn sửa là mất đúng mấy số mà người xem sổ công nợ cần nhìn.

     Luật "ai được sửa" hỏi thẳng ModuleKhoHang.quyenSuaPhieuBanHang() — KHÔNG chép sang đây, vì
     chép là hai nơi giữ một luật (§0.2). Người chỉ có quyền Công nợ không thấy nút: route sửa phiếu
     gác quyền KHOHANG nên có hiện cũng chỉ ra 403 (đúng cái bẫy v8.77 đã ghi).

     Máy chủ/trình duyệt còn bản module.khohang.js CŨ (chưa có hàm) ⇒ KHÔNG hiện nút, popup y như
     trước, không ném lỗi, không để trắng màn (§0.1-4).
     Phiếu "Đã hủy" cũng không hiện nút — sửa phiếu đã huỷ là vô nghĩa. */
  function nutSuaPhieuBH(h) {
    const mk = window.ModuleKhoHang;
    if (!mk || typeof mk.moSuaPhieuBanHang !== 'function' || typeof mk.quyenSuaPhieuBanHang !== 'function') return '';
    if (String((h && h.TrangThai) || '') === 'Đã hủy') return '';
    let q = null;
    try { q = mk.quyenSuaPhieuBanHang(currentUser); } catch (e) { q = null; }
    if (!q || !q.canEdit) return '';
    return '<button type="button" class="btn" id="btnSuaPBH" title="Mở màn sửa phiếu bán hàng">✏️ Sửa phiếu</button>';
  }

  async function xemPhieuBanHangTuCongNo(phieuId, quayLai) {
    let d;
    /* v8.77 — ĐỔI NGUỒN: trước đây gọi /api/banhang/phieu/:id, route đó gate KHOHANG/view nên người
       CHỈ có quyền Công nợ bấm vào dòng Phiếu bán hàng là nhận 403 (lỗi có sẵn, không ai báo vì
       người dùng thường có cả hai quyền). Nay đọc qua /api/congno/chungtu?loai=PBH — cùng route với
       4 loại chứng từ kia, gate CONGNO/view.
       GIỮ NGUYÊN modal riêng này (không dùng modal chung) vì nó có khối CK NPP / VAT / đã thu theo
       mẫu Word mà modal chung không có. Chỉ đổi đường lấy dữ liệu, không đổi giao diện. */
    try {
      d = (await apiGet('/api/congno/chungtu?loai=PBH&id=' + encodeURIComponent(phieuId))).data;
    } catch (err) { toast('Không mở được phiếu: ' + err.message, 'error'); return; }
    const h = d.header || {};
    // docChungTu() trả dòng ở khóa `dong` (khuôn chung), không phải `chiTiet` như route cũ của bán hàng.
    const ct = d.dong || [];
    const so = v => Number(v) || 0;
    const m = openModal(`
      <h3>Phiếu bán hàng ${escapeHtml(h.SoPhieu || '')} ${h.TrangThai === 'Đã hủy' ? '<span class="badge danger">Đã hủy</span>' : ''}</h3>
      <div style="font-size:13px;margin-bottom:8px;">
        <b>Ngày:</b> ${fmtDate(h.NgayBan)} · <b>Khách:</b> ${escapeHtml(h.TenKhach || '')}
        ${h.GhiChu ? `<div style="color:#5f6368;">Ghi chú: ${escapeHtml(h.GhiChu)}</div>` : ''}
      </div>
      <div style="max-height:52vh;overflow:auto;">
      <table><thead><tr><th>STT</th><th>Mã hàng</th><th>Tên hàng</th><th>Màu</th><th>SL</th><th>ĐVT</th>
        <th>Giá bán lẻ</th><th>% CK shop</th><th>Giá bán</th><th>Thành tiền</th></tr></thead>
      <tbody>${ct.map((c, i) => `<tr>
        <td>${i + 1}</td><td>${escapeHtml(c.MaHang || '')}</td><td>${escapeHtml(c.TenHang || '')}</td>
        <td>${escapeHtml(c.TenMau || '')}</td>
        <td style="text-align:right;">${fmtNumber(c.SoLuong)}</td><td>${escapeHtml(c.DonVi || '')}</td>
        <td style="text-align:right;">${fmtNumber(c.GiaBanLe)}</td>
        <td style="text-align:right;">${fmtNumber(c.PhanTramCKShop)}%</td>
        <td style="text-align:right;">${fmtNumber(c.GiaBan)}</td>
        <td style="text-align:right;"><b>${fmtNumber(c.ThanhTien)}</b></td></tr>`).join('')
        || '<tr><td colspan="10" class="empty-hint">Phiếu không có dòng hàng</td></tr>'}</tbody></table></div>
      <div style="margin-top:8px;font-size:13px;text-align:right;">
        Tiền hàng: <b>${fmtNumber(h.TongTienHang)}</b>
        ${so(h.TienCKNPP) ? ` · CK NPP (${fmtNumber(h.PhanTramCKNPP)}%): <b>−${fmtNumber(h.TienCKNPP)}</b>` : ''}
        ${so(h.TienVAT) ? ` · GTGT (${fmtNumber(h.PhanTramVAT)}%): <b>${fmtNumber(h.TienVAT)}</b>` : ''}
        <div style="font-size:15px;margin-top:4px;">Tổng thanh toán: <b style="color:#c0392b;">${fmtNumber(h.TongThanhToan)}</b> đ
          · Đã thu: <b>${fmtNumber(h.DaThu)}</b> đ</div>
      </div>
      <div class="modal-actions">
        ${nutSuaPhieuBH(h)}
        <button type="button" class="btn secondary" id="btnDongPBH">Đóng</button></div>`);
    m.querySelector('#btnDongPBH').addEventListener('click', () => { closeModal(); if (quayLai) quayLai(); });
    /* v10.96: sang màn SỬA. App chỉ cho MỘT modal cùng lúc nên phải đóng popup này trước — nghĩa là
       sửa xong KHÔNG tự về lại sổ đang xem (`quayLai` bỏ qua có chủ đích, không phải quên). */
    const bSua = m.querySelector('#btnSuaPBH');
    if (bSua) bSua.addEventListener('click', async () => {
      try { closeModal(); await window.ModuleKhoHang.moSuaPhieuBanHang(currentUser, phieuId); }
      catch (e) { toast(e.message, 'error'); }
    });
  }

  /* ============================== 4. CÔNG NỢ NHÀ CUNG CẤP ============================== */
  async function renderCongNoNCC(perm) {
    const body = document.getElementById('cnBody');
    const den = denNgayTH.ncc;   // v9.65
    const res = await apiGet('/api/congno/congnoncc' + (den ? '?denNgay=' + den : ''));
    const rows = res.data || [];
    if (res.canhBao) toast(res.canhBao, 'info');
    const t = rows.reduce((a, r) => ({
      TienVai: a.TienVai + Number(r.TienVai || 0), TienPhuKien: a.TienPhuKien + Number(r.TienPhuKien || 0),
      DieuChinh: a.DieuChinh + Number(r.DieuChinh || 0), PhaiTra: a.PhaiTra + Number(r.PhaiTra || 0),
      DaTra: a.DaTra + Number(r.DaTra || 0), ConNo: a.ConNo + Number(r.ConNo || 0)
    }), { TienVai: 0, TienPhuKien: 0, DieuChinh: 0, PhaiTra: 0, DaTra: 0, ConNo: 0 });
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        <button class="btn small secondary" id="btnXuat" title="Bảng tổng hợp công nợ + sổ chi tiết của tất cả NCC + sheet phiếu chi">⬇️ Xuất tổng hợp (Excel)</button>
        ${khoiDenNgayHtml('ncc', den) /* v9.65 */}
        <span class="empty-hint" style="padding:0;margin-left:auto;" id="cnTomTatNCC">Tổng còn phải trả: <b style="color:#c0392b;">${fmtNumber(t.ConNo)}</b> đ / ${rows.length} NCC${nhanDenNgay(den)}</span>
      </div>
      <div class="empty-hint" style="text-align:left;">Phải trả tự tính từ <b>phiếu nhập vải</b> (KG × đơn giá từng cây) + <b>phiếu nhập phụ kiện</b> (SL × đơn giá) + điều chỉnh nhập tay (gia công, in thêu, nợ đầu kỳ). Đã trả = tổng <b>phiếu chi</b> có chọn NCC. Bấm tên NCC để xem sổ chi tiết.${den ? ` <b>Đang xem số dư tính đến hết ${fmtDate(den)}</b> — chứng từ sau ngày đó không tính.` : ''}</div>
      <table><thead><tr><th>Nhà cung cấp</th><th>Tiền nhập vải</th><th>Tiền nhập phụ kiện</th><th>Điều chỉnh</th><th>Phải trả</th><th>Đã trả</th><th>Còn nợ</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td><a href="javascript:void(0)" class="act-ct" data-id="${r.NCC_ID}"><b>${escapeHtml(r.TenNCC)}</b></a>
          <div style="font-size:11px;color:#5f6368;">${r.SoPhieuNhapVai || 0} PN vải · ${r.SoPhieuNhapPK || 0} PN phụ kiện · ${r.SoPhieuChi || 0} phiếu chi</div></td>
        ${/* v8.89: data-cot + data-so để dòng TỔNG cộng lại theo kết quả đang lọc. */''}
        <td style="text-align:right;" data-cot="TienVai" data-so="${Number(r.TienVai) || 0}">${fmtNumber(r.TienVai)}</td>
        <td style="text-align:right;" data-cot="TienPhuKien" data-so="${Number(r.TienPhuKien) || 0}">${fmtNumber(r.TienPhuKien)}</td>
        <td style="text-align:right;" data-cot="DieuChinh" data-so="${Number(r.DieuChinh) || 0}">${r.DieuChinh ? fmtNumber(r.DieuChinh) : ''}</td>
        <td style="text-align:right;" data-cot="PhaiTra" data-so="${Number(r.PhaiTra) || 0}">${fmtNumber(r.PhaiTra)}</td>
        <td style="text-align:right;" data-cot="DaTra" data-so="${Number(r.DaTra) || 0}">${fmtNumber(r.DaTra)}</td>
        <td style="text-align:right;" data-cot="ConNo" data-so="${Number(r.ConNo) || 0}"><b style="color:${Number(r.ConNo) > 0 ? '#c0392b' : '#137333'};">${fmtNumber(r.ConNo)}</b></td></tr>`).join('')
        || '<tr><td colspan="7" class="empty-hint">Chưa có nhà cung cấp nào</td></tr>'}
        ${rows.length ? `<tr data-tong style="font-weight:bold;background:#f1f3f4;">
          <td><span data-nhan-tong>TỔNG</span></td>
          <td style="text-align:right;" data-cot="TienVai" data-so="${t.TienVai}">${fmtNumber(t.TienVai)}</td>
          <td style="text-align:right;" data-cot="TienPhuKien" data-so="${t.TienPhuKien}">${fmtNumber(t.TienPhuKien)}</td>
          <td style="text-align:right;" data-cot="DieuChinh" data-so="${t.DieuChinh}">${fmtNumber(t.DieuChinh)}</td>
          <td style="text-align:right;" data-cot="PhaiTra" data-so="${t.PhaiTra}">${fmtNumber(t.PhaiTra)}</td>
          <td style="text-align:right;" data-cot="DaTra" data-so="${t.DaTra}">${fmtNumber(t.DaTra)}</td>
          <td style="text-align:right;" data-cot="ConNo" data-so="${t.ConNo}"><b style="color:#c0392b;">${fmtNumber(t.ConNo)}</b></td></tr>` : ''}</tbody></table>`;
    wireTableSearch(body, null, {   // v8.89
      tongTheoLoc: true,
      tomTat: tt => {
        const o = body.querySelector('#cnTomTatNCC');
        if (o) o.innerHTML = `Tổng còn phải trả: <b style="color:#c0392b;">${fmtNumber(tt.tong.ConNo || 0)}</b> đ / ${tt.hien} NCC${tt.dangLoc ? ' (đang lọc)' : ''}${nhanDenNgay(den)}`;
      }
    });
    wireTableSort(body);   // v6.47
    ganDenNgay(body, 'ncc', 'ncc', () => renderCongNoNCC(perm));   // v9.65
    body.querySelector('#btnXuat').addEventListener('click', () => taiFile('/api/congno/export?loai=ncc' + (den ? '&denNgay=' + den : ''), 'cong_no_nha_cung_cap' + (den ? '_den_' + den : '') + '.xlsx'));
    body.querySelectorAll('.act-ct').forEach(a => a.addEventListener('click', () => soChiTietNCC(a.dataset.id, den ? { tu: '', den } : undefined)));   // v9.65: cắt sổ đến cùng mốc
  }

  /* v8.89 — GIỐNG HỆT sổ khách hàng: lọc kỳ + dòng Dư đầu kỳ + đổi tiêu đề in thành "SỔ TỔNG HỢP".
     Xem ghi chú đầy đủ ở soChiTietKH() — lý do đóng modal SAU khi có dữ liệu, lý do dòng Dư đầu kỳ
     nằm dưới cùng, lý do phải hiện cả Dư cuối kỳ lẫn Còn nợ hiện tại. */
  async function soChiTietNCC(nccId, ky, dongTruoc) {
    ky = ky || {};
    let d;
    const q = '/api/congno/congnoncc/chitiet?nccId=' + encodeURIComponent(nccId)
      + (ky.tu ? '&tuNgay=' + ky.tu : '') + (ky.den ? '&denNgay=' + ky.den : '');
    try { d = (await apiGet(q)).data; }
    catch (err) { toast('Không mở được sổ công nợ NCC: ' + err.message, 'error'); return; }
    if (dongTruoc) closeModal();
    const coKy = !!(d.tuNgay || d.denNgay);
    const moTaKy = coKy
      ? `Kỳ ${d.tuNgay ? fmtDate(d.tuNgay) : '...'} → ${d.denNgay ? fmtDate(d.denNgay) : '...'}`
      : 'Toàn bộ phát sinh';
    const dongSo = coKy
      ? `Dư cuối kỳ: <b style="color:#c0392b;font-size:16px;">${fmtNumber(d.duCuoiKy)}</b> đ
         <span style="color:#5f6368;margin-left:14px;">Còn nợ hiện tại: <b>${fmtNumber(d.conNo)}</b> đ</span>`
      : `Còn nợ: <b style="color:#c0392b;font-size:16px;">${fmtNumber(d.conNo)}</b> đ`;
    const modal = openModal(`
      <h3>Sổ công nợ NCC: ${escapeHtml(d.tenNCC || '')}</h3>
      <div style="margin-bottom:8px;">${dongSo}</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;padding:8px 10px;background:#f8f9fa;border-radius:6px;">
        <span style="font-size:12px;color:#5f6368;">Lọc kỳ:</span>
        ${oKyNhanhHtml('ctKyNhanh') /* v9.17 */}
        <input type="date" id="ctTuNgay" value="${d.tuNgay || ''}" style="width:auto;">
        <span style="font-size:12px;color:#5f6368;">đến</span>
        <input type="date" id="ctDenNgay" value="${d.denNgay || ''}" style="width:auto;">
        <button type="button" class="btn small" id="btnLocKy">🔍 Lọc</button>
        ${coKy ? '<button type="button" class="btn small secondary" id="btnBoKy">✖ Bỏ lọc</button>' : ''}
        <span style="font-size:12px;color:#5f6368;margin-left:6px;">${escapeHtml(moTaKy)}</span>
      </div>
      <div style="max-height:60vh;overflow:auto;">
      <table><thead><tr><th>Ngày</th><th>Loại</th><th>Số phiếu / HĐ</th><th>Phát sinh</th><th>Đã trả</th><th>Còn nợ lũy kế</th><th>Diễn giải</th></tr></thead>
      ${/* v6.55: số phiếu bấm được — nhập vải / nhập phụ kiện / phiếu chi đều có màn chi tiết. */''}
      <tbody>${(d.rows || []).map(r => `<tr>
        <td>${fmtDate(r.Ngay)}</td><td>${escapeHtml(r.Loai)}</td><td>${oSoPhieu(r)}</td>
        <td style="text-align:right;">${Number(r.PhatSinh) ? fmtNumber(r.PhatSinh) : ''}</td>
        <td style="text-align:right;">${Number(r.ThanhToan) ? fmtNumber(r.ThanhToan) : ''}</td>
        <td style="text-align:right;"><b>${fmtNumber(r.LuyKe)}</b></td><td>${escapeHtml(r.DienGiai || '')}</td></tr>`).join('')
        || `<tr><td colspan="7" class="empty-hint">${coKy ? 'Không có phát sinh nào trong kỳ' : 'Chưa có phát sinh nào'}</td></tr>`}
        ${coKy ? `<tr data-tong style="font-weight:700;background:#f1f3f4;">
          <td>${d.tuNgay ? fmtDate(d.tuNgay) : ''}</td><td colspan="4">DƯ ĐẦU KỲ</td>
          <td style="text-align:right;">${fmtNumber(d.duDauKy)}</td><td></td></tr>` : ''}
        </tbody></table></div>
      ${coKy ? `<div class="empty-hint" style="text-align:left;">Cột <b>Còn nợ lũy kế</b> đọc <b>từ dưới lên</b>: bắt đầu từ dòng <b>DƯ ĐẦU KỲ</b> ở cuối bảng, cộng dần lên đến dòng trên cùng là <b>dư cuối kỳ (${fmtNumber(d.duCuoiKy)} đ)</b>.</div>` : ''}
      ${khoiXuatSoHtml({ tu: d.tuNgay || '', den: d.denNgay || '' }) /* v7.34, v8.89 */}
      <div class="modal-actions">
        <button type="button" class="btn small secondary" id="btnInSoNCC" title="In bảng đang xem ở trên — liệt kê theo chứng từ">🖨️ In sổ tổng hợp</button>
        <button type="button" class="btn small secondary" id="btnXuatCT" title="TOÀN BỘ lịch sử, không áp kỳ đang lọc">⬇️ Xuất Excel toàn bộ</button>
        <button type="button" class="btn secondary" id="btnDong">Đóng</button></div>`);
    modal.querySelector('#btnDong').addEventListener('click', closeModal);

    const locKy = (tu, den) => soChiTietNCC(nccId, { tu, den }, true);
    ganKyNhanh(modal, 'ctKyNhanh', 'ctTuNgay', 'ctDenNgay', locKy);   // v9.17
    modal.querySelector('#btnLocKy').addEventListener('click', () => {
      const tu = modal.querySelector('#ctTuNgay').value || '';
      const den = modal.querySelector('#ctDenNgay').value || '';
      if (tu && den && tu > den) { toast('Từ ngày phải nhỏ hơn hoặc bằng đến ngày.', 'error'); return; }
      if (!tu && !den) { toast('Chọn ít nhất một mốc ngày, hoặc bấm "Bỏ lọc".', 'error'); return; }
      locKy(tu, den);
    });
    const nutBoKy = modal.querySelector('#btnBoKy');
    if (nutBoKy) nutBoKy.addEventListener('click', () => locKy('', ''));

    /* v7.82: in đúng những dòng đang xem, giữ đúng nhãn cột của màn NCC. */
    modal.querySelector('#btnInSoNCC').addEventListener('click', () => inSoCongNo({
      tieuDe: 'SỔ TỔNG HỢP CÔNG NỢ NHÀ CUNG CẤP', doiTuong: d.tenNCC || '',
      dongTom: coKy
        ? [moTaKy, `<b>Dư đầu kỳ:</b> ${fmtNumber(d.duDauKy)} đ`,
           `<b>Dư cuối kỳ:</b> ${fmtNumber(d.duCuoiKy)} đ`,
           `<b>Còn nợ hiện tại:</b> ${fmtNumber(d.conNo)} đ`]
        : [`<b>Còn nợ:</b> ${fmtNumber(d.conNo)} đ`],
      cot: COT_SO_1CHIEU(d.rows || [], { soPhieu: 'Số phiếu / HĐ', thanhToan: 'Đã trả' }),
      rows: d.rows || [], tenFile: 'So tong hop cong no NCC - ' + (d.tenNCC || '')
    }));
    modal.querySelector('#btnXuatCT').addEventListener('click', () =>
      taiFile('/api/congno/export?loai=ncc&nccId=' + encodeURIComponent(nccId), 'cong_no_ncc.xlsx'));
    noiDayXuatSo(modal, 'loai=ncc&nccId=' + encodeURIComponent(nccId), 'so_chi_tiet_cong_no_ncc.xlsx');   // v7.34
    // v6.55 — giữ nguyên kỳ đang lọc khi quay lại từ màn chứng từ.
    noiDaySoPhieu(modal, () => soChiTietNCC(nccId, { tu: d.tuNgay || '', den: d.denNgay || '' }));
  }

  /* ============================== 4b. CÔNG NỢ NHÀ GIA CÔNG / IN THÊU (v7.53) ==============================
     Một nhà có thể làm CẢ gia công VÀ in thêu (dùng chung danh mục NhaGiaCong, và phiếu chi cũng chỉ
     có một loại đối tượng 'Nhà gia công / in thêu') → GỘP THEO NHÀ, tách 2 cột tiền để vẫn thấy rõ
     phần nào là gia công, phần nào là in thêu.
     ⚠️ Số ở đây LẤY TỪ CHÍNH Bảng lương gia công / in thêu (SL NHẬN × đơn giá hạng mục) — nếu thấy
     lệch với bảng lương thì là LỖI, không phải "hai cách tính". Xem utils/luongGiaCongInThe.js. */
  async function renderCongNoGiaCong(perm) {
    const body = document.getElementById('cnBody');
    const den = denNgayTH.gc;   // v9.65
    const rows = (await apiGet('/api/congno/congnogiacong' + (den ? '?denNgay=' + den : ''))).data || [];
    const t = rows.reduce((a, r) => ({
      TienGiaCong: a.TienGiaCong + Number(r.TienGiaCong || 0), TienInThe: a.TienInThe + Number(r.TienInThe || 0),
      DieuChinh: a.DieuChinh + Number(r.DieuChinh || 0), PhaiTra: a.PhaiTra + Number(r.PhaiTra || 0),
      DaTra: a.DaTra + Number(r.DaTra || 0), ConNo: a.ConNo + Number(r.ConNo || 0)
    }), { TienGiaCong: 0, TienInThe: 0, DieuChinh: 0, PhaiTra: 0, DaTra: 0, ConNo: 0 });
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        ${/* v7.54: xuất Excel — dùng CHUNG route /congno/export (loai=gc) với 2 tab cũ. */''}
        <button class="btn small secondary" id="btnXuatGC" title="Bảng tổng hợp + sổ chi tiết của tất cả nhà + sheet phiếu chi">⬇️ Xuất tổng hợp (Excel)</button>
        ${khoiDenNgayHtml('gc', den) /* v9.65 */}
        <span class="empty-hint" style="padding:0;margin-left:auto;">Tổng còn phải trả: <b style="color:#c0392b;">${fmtNumber(t.ConNo)}</b> đ / ${rows.length} nhà${nhanDenNgay(den)}</span>
      </div>
      <div class="empty-hint" style="text-align:left;">
        Phải trả = <b>tiền gia công + tiền in thêu</b> (đúng số của <b>Bảng lương gia công / in thêu</b>:
        SL <b>đã nhận</b> × đơn giá hạng mục) + điều chỉnh · Đã trả = tổng <b>phiếu chi</b> có loại đối tượng
        <b>Nhà gia công / in thêu</b> · Bấm tên nhà để xem sổ chi tiết.
      </div>
      <table><thead><tr><th>Nhà gia công / in thêu</th><th>Tiền gia công</th><th>Tiền in thêu</th><th>Điều chỉnh</th>
        <th>Phải trả</th><th>Đã trả</th><th>Còn nợ</th><th>Số phiếu chi</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td><a href="javascript:void(0)" class="act-ct-gc" data-id="${r.NhaGiaCongID}"><b>${escapeHtml(r.TenNha || '(chưa có tên)')}</b></a></td>
        <td style="text-align:right;">${r.TienGiaCong ? fmtNumber(r.TienGiaCong) : ''}</td>
        <td style="text-align:right;">${r.TienInThe ? fmtNumber(r.TienInThe) : ''}</td>
        <td style="text-align:right;">${r.DieuChinh ? fmtNumber(r.DieuChinh) : ''}</td>
        <td style="text-align:right;">${fmtNumber(r.PhaiTra)}</td>
        <td style="text-align:right;">${fmtNumber(r.DaTra)}</td>
        <td style="text-align:right;"><b style="color:${Number(r.ConNo) > 0 ? '#c0392b' : '#137333'};">${fmtNumber(r.ConNo)}</b></td>
        <td style="text-align:center;">${r.SoPhieuChi || 0}</td></tr>`).join('')
        || '<tr><td colspan="8" class="empty-hint">Chưa có phát sinh gia công / in thêu nào</td></tr>'}
        ${rows.length ? `<tr data-tong style="font-weight:bold;background:#f1f3f4;"><td>TỔNG</td>
          <td style="text-align:right;">${fmtNumber(t.TienGiaCong)}</td><td style="text-align:right;">${fmtNumber(t.TienInThe)}</td>
          <td style="text-align:right;">${fmtNumber(t.DieuChinh)}</td><td style="text-align:right;">${fmtNumber(t.PhaiTra)}</td>
          <td style="text-align:right;">${fmtNumber(t.DaTra)}</td><td style="text-align:right;">${fmtNumber(t.ConNo)}</td>
          <td></td></tr>` : ''}</tbody></table>`;
    wireTableSearch(body);
    wireTableSort(body);
    ganDenNgay(body, 'gc', 'gc', () => renderCongNoGiaCong(perm));   // v9.65
    body.querySelector('#btnXuatGC').addEventListener('click', () =>
      taiFile('/api/congno/export?loai=gc' + (den ? '&denNgay=' + den : ''), 'cong_no_gia_cong_in_theu' + (den ? '_den_' + den : '') + '.xlsx'));
    body.querySelectorAll('.act-ct-gc').forEach(a => a.addEventListener('click', () => soChiTietGiaCong(a.dataset.id, den ? { tu: '', den } : undefined)));   // v9.65
  }

  /* ================================================================================================
     v8.72 — SỔ CÔNG NỢ GIA CÔNG / IN THÊU: LỌC KỲ + XEM TRƯỚC RỒI MỚI XUẤT.
     Nguyen chốt 2026-10-07: lọc kỳ theo **kiểu sổ kế toán** (dư đầu kỳ + phát sinh + dư cuối kỳ).

     🔴 CÔNG NỢ LÀ LŨY KẾ. Chỉ lấy phát sinh trong kỳ là cột "còn nợ" thiếu phần nợ từ trước kỳ —
     con số nhìn vẫn hợp lý nên sai mà không ai phát hiện. Dư đầu kỳ do BACKEND cộng dồn mọi dòng
     trước `tuNgay`; đừng tính lại ở đây.

     Không chọn kỳ -> backend trả toàn bộ lũy kế, y hệt hành vi trước v8.72 (dư đầu kỳ = 0).
     ================================================================================================ */
  async function soChiTietGiaCong(nhaId, ky) {
    ky = ky || {};
    let d;
    const qs = 'nhaGiaCongId=' + encodeURIComponent(nhaId)
      + (ky.tu ? '&tuNgay=' + ky.tu : '') + (ky.den ? '&denNgay=' + ky.den : '');
    try { d = (await apiGet('/api/congno/congnogiacong/chitiet?' + qs)).data; }
    catch (err) { toast('Không mở được sổ công nợ: ' + err.message, 'error'); return; }
    const coKy = !!(d.tuNgay || d.denNgay);
    // Cùng lưới an toàn với sổ quỹ — xem ghi chú ở soChiTietQuy().
    const bkCu = (ky.tu || ky.den) && !coKy;
    if (bkCu) toast('Máy chủ chưa nhận bộ lọc kỳ — nhiều khả năng backend chưa được cập nhật. Cần copy backend\\routes\\congno.js sang D:\\QLSX rồi pm2 restart qlnoibo.', 'error');
    const moTaKy = coKy
      ? `Kỳ ${d.tuNgay ? fmtDate(d.tuNgay) : '...'} → ${d.denNgay ? fmtDate(d.denNgay) : '...'}`
      : (bkCu ? '⚠️ Máy chủ bỏ qua kỳ đã chọn (backend cũ)' : 'Toàn bộ phát sinh (chưa lọc kỳ)');

    const bangHtml = `
      <table data-nostt style="width:100%;border-collapse:collapse;" border="1" cellpadding="4">
        <thead><tr><th>Ngày</th><th>Loại</th><th>Lệnh SX / Số phiếu</th>
          <th style="text-align:right;">Phát sinh</th><th style="text-align:right;">Đã trả</th>
          <th style="text-align:right;">Còn nợ lũy kế</th><th>Diễn giải</th></tr></thead>
      ${/* Dòng gia công / in thêu KHÔNG phải chứng từ riêng (nó là ghi nhận trên lệnh SX) nên backend
             để CtLoai = null -> oSoPhieu() hiện chữ thường, không giả vờ bấm được. */''}
      <tbody>${coKy ? `<tr data-tong style="background:#f1f3f4;font-weight:600;">
          <td colspan="5"><i>Dư đầu kỳ</i></td>
          <td style="text-align:right;">${fmtNumber(d.duDau)}</td><td></td></tr>` : ''}
        ${(d.rows || []).map(r => `<tr>
        <td>${fmtDate(r.Ngay)}</td><td>${escapeHtml(r.Loai)}</td><td>${oSoPhieu(r)}</td>
        <td style="text-align:right;">${Number(r.PhatSinh) ? fmtNumber(r.PhatSinh) : ''}</td>
        <td style="text-align:right;">${Number(r.ThanhToan) ? fmtNumber(r.ThanhToan) : ''}</td>
        <td style="text-align:right;"><b>${fmtNumber(r.LuyKe)}</b></td><td>${escapeHtml(r.DienGiai || '')}</td></tr>`).join('')
        || `<tr><td colspan="7" class="empty-hint">${coKy ? 'Không có phát sinh nào trong kỳ' : 'Chưa có phát sinh nào'}</td></tr>`}
        ${coKy ? `<tr data-tong style="background:#f1f3f4;font-weight:600;">
          <td colspan="3" style="text-align:right;">Phát sinh trong kỳ</td>
          <td style="text-align:right;">${fmtNumber(d.tongPhatSinh)}</td>
          <td style="text-align:right;">${fmtNumber(d.tongThanhToan)}</td><td colspan="2"></td></tr>` : ''}
        <tr data-tong style="background:#e8f0fe;font-weight:700;">
          <td colspan="5" style="text-align:right;">${coKy ? 'Dư cuối kỳ' : 'CÒN NỢ'}</td>
          <td style="text-align:right;">${fmtNumber(d.conNo)}</td><td></td></tr>
        </tbody></table>`;

    const modal = openModal(`
      <h3>Sổ công nợ nhà gia công / in thêu: ${escapeHtml(d.tenNha || '')}</h3>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:12px;color:#5f6368;">Kỳ:</span>
        ${oKyNhanhHtml('gcKyNhanh') /* v9.17 */}
        <input type="date" id="gcTuNgay" value="${ky.tu || ''}" style="width:auto;">
        <span style="font-size:12px;color:#5f6368;">đến</span>
        <input type="date" id="gcDenNgay" value="${ky.den || ''}" style="width:auto;">
        <button type="button" class="btn small" id="btnXemGC" title="Dựng lại sổ theo kỳ đã chọn">👁️ Xem</button>
        <button type="button" class="btn small secondary" id="btnGCCaKy" title="Bỏ lọc kỳ, xem toàn bộ lũy kế">Toàn bộ</button>
        <span class="empty-hint" style="padding:0;">${escapeHtml(moTaKy)}</span>
      </div>
      <div style="margin-bottom:8px;">${coKy ? `Dư đầu kỳ: <b>${fmtNumber(d.duDau)}</b> đ &nbsp;·&nbsp; Dư cuối kỳ: ` : 'Còn nợ: '}
        <b style="color:#c0392b;font-size:16px;">${fmtNumber(d.conNo)}</b> đ</div>
      <div class="bang-cuon" style="max-height:56vh;">${bangHtml}</div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnDong">Đóng</button>
        <button type="button" class="btn secondary" id="btnInSoGC" title="Mở hộp in của trình duyệt. Chọn máy in &quot;Save as PDF&quot; để ra file PDF.">🖨️ In / PDF</button>
        <button type="button" class="btn" id="btnXuatCTGC" title="Sổ chi tiết của nhà này + sheet phiếu chi">⬇️ Xuất Excel</button>
      </div>`, { thayThe: true });
    modal.querySelector('#btnDong').addEventListener('click', closeModal);

    const kyMoi = () => {
      const tu = modal.querySelector('#gcTuNgay').value || '';
      const den = modal.querySelector('#gcDenNgay').value || '';
      if (tu && den && tu > den) { toast('Từ ngày phải nhỏ hơn hoặc bằng đến ngày.', 'error'); return null; }
      return { tu, den };
    };
    modal.querySelector('#btnXemGC').addEventListener('click', () => {
      const k = kyMoi();
      if (k) soChiTietGiaCong(nhaId, k);
    });
    ganKyNhanh(modal, 'gcKyNhanh', 'gcTuNgay', 'gcDenNgay', (tu, den) => soChiTietGiaCong(nhaId, { tu, den }));   // v9.17
    modal.querySelector('#btnGCCaKy').addEventListener('click', () => soChiTietGiaCong(nhaId, {}));

    /* In ĐÚNG bảng đang xem (gỡ thẻ <a> để bản in không có link xanh gạch chân). */
    modal.querySelector('#btnInSoGC').addEventListener('click', () => printHtml(
      `So cong no gia cong - ${d.tenNha || ''}`,
      `<h2 style="text-align:center;margin:0 0 4px;">SỔ CHI TIẾT CÔNG NỢ NHÀ GIA CÔNG / IN THÊU</h2>
       <div class="p-meta" style="text-align:center;">Nhà: ${escapeHtml(d.tenNha || '')}</div>
       <div class="p-meta" style="text-align:center;">${escapeHtml(moTaKy)}</div>
       ${bangHtml.replace(/<a [^>]*>|<\/a>/g, '')}
       <div class="p-sign"><div><div class="line">Người lập</div></div>
         <div><div class="line">Kế toán</div></div>
         <div><div class="line">Nhà gia công xác nhận</div></div></div>`, KIEU_IN_SO));

    modal.querySelector('#btnXuatCTGC').addEventListener('click', () =>
      taiFile('/api/congno/export?loai=gc&nhaGiaCongId=' + encodeURIComponent(nhaId)
        + (d.tuNgay ? '&tuNgay=' + d.tuNgay : '') + (d.denNgay ? '&denNgay=' + d.denNgay : ''),
        'cong_no_gia_cong.xlsx'));
    noiDaySoPhieu(modal, () => soChiTietGiaCong(nhaId, ky));   // phiếu chi bấm được, quay lại ĐÚNG kỳ
  }

  /* ============================== 5. ĐIỀU CHỈNH CÔNG NỢ ============================== */
  async function renderDieuChinh(perm) {
    const body = document.getElementById('cnBody');
    const rows = (await apiGet('/api/congno/dieuchinh')).data || [];
    /* v9.17: lọc ngày + kỳ nhanh. Màn này trước không có số tổng — thêm luôn (tính từ dòng đang
       lọc): dương = tăng nợ, âm = giảm nợ nên tổng là CỘNG GỘP có dấu. */
    const kyDC = kyLocDS.dc;
    const coLocDC = !!(kyDC.tu || kyDC.den);
    const rowsLoc = rows.filter(r => trongKy(r.Ngay, kyDC));
    const tongDC = rowsLoc.reduce((s, r) => s + (Number(r.SoTien) || 0), 0);
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        ${khoiLocNgayHtml('dc', kyDC)}
        ${perm.canCreate ? '<button class="btn" id="btnAdd">+ Thêm điều chỉnh</button>' : ''}
        <span class="empty-hint" style="padding:0;margin-left:auto;">Cộng gộp${coLocDC ? ' <b style="color:#e65100;">(đang lọc ngày)</b>' : ''}: <b style="color:${tongDC < 0 ? '#137333' : '#c0392b'};">${fmtNumber(tongDC)}</b> đ · ${rowsLoc.length}${coLocDC ? '/' + rows.length : ''} dòng</span>
      </div>
      <div class="empty-hint" style="text-align:left;">Dùng cho các khoản KHÔNG tự tính được: <b>nợ đầu kỳ</b>, tiền <b>gia công / in thêu</b>, giảm giá, bù trừ...
        Số tiền <b>dương = tăng nợ</b>, <b>âm = giảm nợ</b>.</div>
      <table><thead><tr><th>Ngày</th><th>Loại</th><th>Đối tượng</th><th>Số tiền</th><th>Diễn giải</th><th>Người tạo</th><th style="width:80px">Thao tác</th></tr></thead>
      <tbody>${rowsLoc.map(r => `<tr>
        ${/* v7.53: 3 loại — tra bảng thay vì if/else lồng, thêm loại thứ tư sau này chỉ sửa 1 chỗ. */''}
        <td>${fmtDate(r.Ngay)}</td><td>${({ KhachHang: 'Khách hàng', NhaCungCap: 'Nhà cung cấp', NhaGiaCong: 'Nhà gia công / in thêu' })[r.LoaiDoiTuong] || escapeHtml(r.LoaiDoiTuong || '')}</td>
        ${/* v6.69: KHÁCH HÀNG phải hiện ĐÚNG CHUỖI TenDoiTuong đã lưu trên bút toán.
             Trước đây ưu tiên r.TenKhachHang (tên HIỆN TẠI trong danh mục, join theo KhachHangID) —
             trong khi màn Công nợ khách hàng lại gom theo TenDoiTuong (tên LÚC LẬP). Cùng một bút
             toán mà hai tab hiện hai tên khác nhau, đối chiếu là loạn ngay.
             NCC thì giữ TenNCC vì công nợ NCC gom theo NCC_ID, không theo tên. */''}
        ${/* v7.53: nhà gia công gom theo NhaGiaCongID (không theo tên) nên ưu tiên tên danh mục,
             giống cách xử lý NCC. */''}
        <td>${escapeHtml(r.LoaiDoiTuong === 'KhachHang'
              ? (r.TenDoiTuong || r.TenKhachHang || '')
              : (r.TenNCC || r.TenNhaGiaCong || r.TenDoiTuong || ''))}</td>
        <td style="text-align:right;"><b style="color:${Number(r.SoTien) < 0 ? '#137333' : '#c0392b'};">${fmtNumber(r.SoTien)}</b></td>
        <td>${escapeHtml(r.DienGiai || '')}</td><td>${escapeHtml(r.NguoiTao || '')}</td>
        ${/* v6.45: thêm nút Sửa — trước chỉ có Xóa, gõ sai 1 con số là phải xóa rồi nhập lại. */''}
        <td>${perm.canEdit ? `<button class="btn small secondary act-sua" data-id="${r.ID}">Sửa</button> ` : ''}${perm.canDelete ? `<button class="btn small danger act-xoa" data-id="${r.ID}">Xóa</button>` : ''}</td></tr>`).join('')
        || `<tr><td colspan="7" class="empty-hint">${coLocDC ? 'Không có điều chỉnh nào trong kỳ đang lọc' : 'Chưa có điều chỉnh nào'}</td></tr>`}</tbody></table>`;
    wireTableSearch(body);
    ganLocNgay(body, 'dc', 'dc', () => renderDieuChinh(perm));   // v9.17
    const btn = body.querySelector('#btnAdd');
    if (btn) btn.addEventListener('click', () => formDieuChinh(perm));
    body.querySelectorAll('.act-sua').forEach(b => b.addEventListener('click', () => {
      const row = rows.find(x => String(x.ID) === b.dataset.id);
      if (row) formDieuChinh(perm, row);
    }));
    body.querySelectorAll('.act-xoa').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Xóa điều chỉnh này?')) return;
      try { await apiDelete('/api/congno/dieuchinh/' + b.dataset.id); toast('Đã xóa.', 'success'); renderDieuChinh(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  /* v6.45: dùng CHUNG cho Thêm và Sửa — truyền `row` là vào chế độ sửa. Một form duy nhất để hai
     đường không trôi khỏi nhau như đã xảy ra với "Đặt hàng nhanh" (v6.44). */
  function formDieuChinh(perm, row) {
    const sua = !!row;
    const loaiHT = row ? row.LoaiDoiTuong : 'NhaCungCap';
    const modal = openModal(`
      <h3>${sua ? 'Sửa' : 'Thêm'} điều chỉnh công nợ</h3>
      <form id="fDC">
        <div class="form-grid">
          <div class="form-row"><label>Ngày *</label><input type="date" name="ngay" required value="${row && row.Ngay ? String(row.Ngay).slice(0, 10) : homNayISO()}"></div>
          <div class="form-row"><label>Loại *</label>
            <select name="loaiDoiTuong" id="dcLoai">
              <option value="NhaCungCap" ${loaiHT === 'NhaCungCap' ? 'selected' : ''}>Nhà cung cấp (nợ phải trả)</option>
              <option value="KhachHang" ${loaiHT === 'KhachHang' ? 'selected' : ''}>Khách hàng (nợ phải thu)</option>
              ${/* v7.53: loại thứ ba — nhà gia công / in thêu (nợ phải trả). */''}
              <option value="NhaGiaCong" ${loaiHT === 'NhaGiaCong' ? 'selected' : ''}>Nhà gia công / in thêu (nợ phải trả)</option>
            </select></div>
          <div class="form-row" id="oNCC" style="${loaiHT === 'NhaCungCap' ? '' : 'display:none;'}"><label>Nhà cung cấp</label>
            <select name="nccId" id="dcNCC"><option value="">-- không chọn --</option>${opt(dm.ncc, 'NCC_ID', 'TenNCC', row ? (row.NCC_ID || '') : '')}</select></div>
          <div class="form-row" id="oKH" style="${loaiHT === 'KhachHang' ? '' : 'display:none;'}"><label>Khách hàng</label>
            <select name="khachHangId" id="dcKH"><option value="">-- không chọn --</option>${opt(dm.khachHang, 'KhachHangID', 'TenKhachHang', row ? (row.KhachHangID || '') : '')}</select></div>
          <div class="form-row" id="oNGC" style="${loaiHT === 'NhaGiaCong' ? '' : 'display:none;'}"><label>Nhà gia công / in thêu</label>
            <select name="nhaGiaCongId" id="dcNGC"><option value="">-- không chọn --</option>${opt(dm.nhaGiaCong, 'NhaGiaCongID', 'TenNha', row ? (row.NhaGiaCongID || '') : '')}</select></div>
          <div class="form-row"><label>Tên đối tượng *</label><input name="tenDoiTuong" id="dcTen" required value="${row ? escapeHtml(row.TenDoiTuong || '') : ''}">
            <div class="empty-hint" style="margin-top:2px;">Với khách hàng: phải gõ <b>đúng tên</b> như trên phiếu bán hàng (công nợ nhóm theo tên).</div></div>
          <div class="form-row"><label>Số tiền * (âm = giảm nợ)</label><input type="number" name="soTien" step="0.01" required placeholder="VD: 5000000 hoặc -200000" value="${row && row.SoTien != null ? escapeHtml(String(row.SoTien)) : ''}"></div>
        </div>
        <div class="form-row"><label>Diễn giải</label><input name="dienGiai" placeholder="VD: Nợ đầu kỳ 01/01, tiền gia công tháng 7..." value="${row ? escapeHtml(row.DienGiai || '') : ''}"></div>
        <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancel">Hủy</button><button type="submit" class="btn">${sua ? 'Lưu thay đổi' : 'Lưu'}</button></div>
      </form>`);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    const dongBo = () => {
      const l = modal.querySelector('#dcLoai').value;
      const oNCC = modal.querySelector('#oNCC'), oKH = modal.querySelector('#oKH');
      const oNGC = modal.querySelector('#oNGC');
      oNCC.style.display = l === 'NhaCungCap' ? '' : 'none';
      oKH.style.display = l === 'KhachHang' ? '' : 'none';
      oNGC.style.display = l === 'NhaGiaCong' ? '' : 'none';
      /* Dọn khóa nối của loại KHÔNG được chọn: đổi loại mà còn dính đối tượng cũ thì dòng điều chỉnh
         sẽ hiện ở CẢ HAI sổ công nợ. */
      if (l !== 'NhaCungCap') oNCC.querySelector('select').value = '';
      if (l !== 'KhachHang') oKH.querySelector('select').value = '';
      if (l !== 'NhaGiaCong') oNGC.querySelector('select').value = '';
    };
    modal.querySelector('#dcLoai').addEventListener('change', dongBo);
    modal.querySelector('#dcNCC').addEventListener('change', (e) => {
      const n = dm.ncc.find(x => String(x.NCC_ID) === e.target.value);
      if (n) modal.querySelector('#dcTen').value = n.TenNCC;
    });
    modal.querySelector('#dcKH').addEventListener('change', (e) => {
      const k = dm.khachHang.find(x => String(x.KhachHangID) === e.target.value);
      if (k) modal.querySelector('#dcTen').value = k.TenKhachHang;
    });
    modal.querySelector('#dcNGC').addEventListener('change', (e) => {
      const n = dm.nhaGiaCong.find(x => String(x.NhaGiaCongID) === e.target.value);
      if (n) modal.querySelector('#dcTen').value = n.TenNha;
    });
    modal.querySelector('#fDC').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        ngay: fd.get('ngay'), loaiDoiTuong: fd.get('loaiDoiTuong'),
        nccId: fd.get('nccId') || null, khachHangId: fd.get('khachHangId') || null,
        nhaGiaCongId: fd.get('nhaGiaCongId') || null,   // v7.53
        tenDoiTuong: fd.get('tenDoiTuong'), soTien: fd.get('soTien'), dienGiai: fd.get('dienGiai') || null
      };
      try {
        if (sua) await apiPut('/api/congno/dieuchinh/' + row.ID, payload);
        else await apiPost('/api/congno/dieuchinh', payload);
        closeModal(); toast(sua ? 'Đã cập nhật điều chỉnh.' : 'Đã lưu điều chỉnh.', 'success'); renderDieuChinh(perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ============================== 6. SỔ QUỸ (v6.24) ==============================
     Số dư = số dư đầu kỳ + tổng THU − tổng CHI, tách riêng quỹ TIỀN MẶT và TỪNG TÀI KHOẢN NGÂN HÀNG.
     Không có bảng sổ quỹ riêng: luôn tính lại từ phiếu thu/chi nên không bao giờ lệch với chứng từ. */
  async function renderSoQuy(perm) {
    const body = document.getElementById('cnBody');
    const res = await apiGet('/api/congno/soquy');
    const quy = res.data || [];
    if (res.canhBao) toast(res.canhBao, 'info');
    /* 🔴 v10.13 (Nguyen 25/11: "chuyển khoản thẳng không qua quỹ, nhưng hiện tại đang vào quỹ tiền
       mặt"): dòng "Chuyển thẳng (không qua quỹ)" mang cờ `khongVaoTong` — tiền đó khách trả THẲNG
       cho nhà cung cấp, chưa bao giờ vào két hay tài khoản nào của mình, nên KHÔNG được cộng vào
       "Tổng tiền đang có". Vẫn hiện thành một dòng riêng để còn bấm xem và đối chiếu. */
    const tongDu = quy.reduce((s, q) => s + (q.khongVaoTong ? 0 : (Number(q.soDu) || 0)), 0);
    const bieuTuong = q => q.loai === 'TienMat' ? '💵'
      : (q.loai === 'ChuaGan' ? '❓' : (q.loai === 'ChuyenThang' ? '↪️' : '🏦'));
    const nenQuy = q => q.loai === 'TienMat' ? '#fff8e1'
      : (q.loai === 'ChuaGan' ? '#fdecea' : (q.loai === 'ChuyenThang' ? '#f1f3f4' : '#e8f0fe'));
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <b style="font-size:14px;">Tổng tiền đang có: <span style="color:#1a73e8;">${fmtNumber(tongDu)}</span> đ</b>
        <span class="empty-hint" style="padding:0;margin-left:auto;">Đầu kỳ tiền mặt khai ở <b>Danh mục → Cấu hình hệ thống → QUY_TIEN_MAT_DAU_KY</b>; đầu kỳ từng ngân hàng khai ở <b>Danh mục → Tài khoản ngân hàng</b>.</span>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        ${quy.map(q => `<div class="act-quy" data-loai="${q.loai}" data-id="${q.taiKhoanNHID || ''}"
            style="flex:1;min-width:230px;cursor:pointer;border:1px solid var(--border);border-radius:8px;padding:10px 12px;background:${nenQuy(q)};">
          <div style="font-size:13px;">${bieuTuong(q)} <b>${escapeHtml(q.ten)}</b></div>
          ${q.soTaiKhoan ? `<div style="font-size:12px;color:#5f6368;">STK: ${escapeHtml(q.soTaiKhoan)}${q.chuTaiKhoan ? ' · ' + escapeHtml(q.chuTaiKhoan) : ''}</div>` : ''}
          ${q.khongVaoTong
            ? `<div style="font-size:20px;font-weight:bold;margin:4px 0;color:#5f6368;">${fmtNumber(q.thu)} đ</div>
               <div style="font-size:12px;color:#5f6368;">Khách trả thẳng cho nhà cung cấp — <b>không vào két, không vào tài khoản</b>, nên KHÔNG cộng vào tổng.</div>
               ${Number(q.soDu) ? `<div style="font-size:12px;color:#c0392b;">⚠️ Lệch ${fmtNumber(q.soDu)} đ giữa vế thu và vế chi — có phiếu thu chưa có phiếu chi đi kèm, cần rà lại.</div>` : ''}`
            : `<div style="font-size:20px;font-weight:bold;margin:4px 0;color:${Number(q.soDu) < 0 ? '#c0392b' : '#137333'};">${fmtNumber(q.soDu)} đ</div>
               <div style="font-size:12px;color:#5f6368;">Đầu kỳ ${fmtNumber(q.dauKy)} + thu ${fmtNumber(q.thu)} − chi ${fmtNumber(q.chi)}</div>`}
          <div style="font-size:11px;color:#5f6368;">${q.soPhieuThu} phiếu thu · ${q.soPhieuChi} phiếu chi — bấm để xem sổ</div>
        </div>`).join('') || '<div class="empty-hint">Chưa có quỹ nào.</div>'}
      </div>
      <table><thead><tr><th>Quỹ</th><th>Số tài khoản</th><th>Đầu kỳ</th><th>Tổng thu</th><th>Tổng chi</th><th>Số dư hiện tại</th></tr></thead>
      ${/* v6.81: BẢNG DƯỚI cũng bấm được. Trước đây chỉ mấy THẺ ở trên có class .act-quy; bảng này
           trông y hệt một danh sách bấm được nhưng lại trơ ra — người dùng bấm mãi không thấy gì.
           Dùng ĐÚNG class .act-quy + data-loai/data-id như thẻ, nên phần gắn sự kiện bên dưới
           (body.querySelectorAll('.act-quy')) tự nhận, không phải viết thêm đường xử lý thứ hai. */''}
      <tbody>${quy.map(q => `<tr class="act-quy dong-bam-duoc" data-loai="${q.loai}" data-id="${q.taiKhoanNHID || ''}" title="Bấm để xem sổ quỹ chi tiết">
        <td>${bieuTuong(q)} ${escapeHtml(q.ten)}</td><td>${escapeHtml(q.soTaiKhoan || '')}</td>
        <td style="text-align:right;">${q.khongVaoTong ? '' : fmtNumber(q.dauKy)}</td>
        <td style="text-align:right;color:#137333;">${fmtNumber(q.thu)}</td>
        <td style="text-align:right;color:#c0392b;">${fmtNumber(q.chi)}</td>
        <td style="text-align:right;">${q.khongVaoTong
          ? `<span style="color:#5f6368;" title="Tiền không qua quỹ nên không có số dư; con số này chỉ là phần lệch giữa vế thu và vế chi">${Number(q.soDu) ? '⚠️ lệch ' + fmtNumber(q.soDu) : 'không vào tổng'}</span>`
          : `<b>${fmtNumber(q.soDu)}</b>`}</td></tr>`).join('')}
        ${quy.length ? `<tr data-tong style="font-weight:bold;background:#f1f3f4;"><td colspan="5" style="text-align:right;">TỔNG TIỀN ĐANG CÓ</td>
          <td style="text-align:right;">${fmtNumber(tongDu)}</td></tr>` : ''}</tbody></table>
      ${quy.some(q => q.khongVaoTong) ? `<p style="color:#5f6368;font-size:12px;margin-top:8px;">↪️ <b>Chuyển thẳng (không qua quỹ)</b>: khách trả thẳng cho nhà cung cấp hoặc trả hộ chi phí — tiền <b>không</b> vào két và <b>không</b> vào tài khoản ngân hàng nào của công ty, nên dòng này <b>không cộng</b> vào "Tổng tiền đang có" (trước v10.13 khoản này bị cộng nhầm vào Quỹ tiền mặt). Bấm vào dòng để xem từng phiếu.</p>` : ''}`;
    themOTimTuDong(body);   // v9.05: ô tìm Quỹ / Số tài khoản
    body.querySelectorAll('.act-quy').forEach(el => el.addEventListener('click', () =>
      soChiTietQuy(el.dataset.loai, el.dataset.id).catch(err => toast(err.message, 'error'))));
  }

  /* ================================================================================================
     v8.72 — SỔ QUỸ CÓ KỲ + XEM TRƯỚC RỒI MỚI XUẤT.
     Nguyen chốt 2026-10-07: "chi tiết sổ quỹ có lọc theo kỳ từ ngày đến ngày. Khi chọn ngày có nút
     xem hiển thị màn hình, xong mới xuất pdf excel" — và "đủ cả Excel + In/PDF".

     🔴 SỐ DƯ ĐẦU KỲ do BACKEND tính (dư gốc + phát sinh TRƯỚC kỳ). Đừng bao giờ tính lại ở đây:
     lấy thẳng số dư cấu hình làm dư đầu của một kỳ bất kỳ là cả cột "Số dư" sai từ dòng đầu tới
     dòng cuối, mà nhìn bảng vẫn thấy hợp lý.

     Mở lại chính hàm này sau khi đổi kỳ (thay vì vẽ đè) để dùng đúng một đường dựng bảng — truyền
     `thayThe: true` cho openModal nên không chồng thêm lớp modal mỗi lần bấm Xem.
     ================================================================================================ */
  async function soChiTietQuy(loai, id, ky) {
    ky = ky || {};
    const qs = `loai=${encodeURIComponent(loai)}${id ? '&taiKhoanNHID=' + id : ''}`
      + (ky.tu ? '&tuNgay=' + ky.tu : '') + (ky.den ? '&denNgay=' + ky.den : '');
    const d = (await apiGet('/api/congno/soquy/chitiet?' + qs)).data;
    const vTu = ky.tu || '';
    const vDen = ky.den || '';
    /* ⚠️ LƯỚI AN TOÀN: gửi kỳ lên mà máy chủ KHÔNG trả kỳ về = backend đang chạy bản CŨ (chưa copy
       hoặc chưa pm2 restart). Không có cảnh báo này thì bảng hiện y nguyên số cũ và người dùng chỉ
       thấy "bấm Xem không có gì xảy ra" — mất hàng giờ đi tìm lỗi ở nhầm chỗ. */
    const bkCu = (ky.tu || ky.den) && !d.tuNgay && !d.denNgay;
    if (bkCu) toast('Máy chủ chưa nhận bộ lọc kỳ — nhiều khả năng backend chưa được cập nhật. Cần copy backend\\routes\\congno.js sang D:\\QLSX rồi pm2 restart qlnoibo.', 'error');
    const moTaKy = (d.tuNgay || d.denNgay)
      ? `Kỳ ${d.tuNgay ? fmtDate(d.tuNgay) : '...'} → ${d.denNgay ? fmtDate(d.denNgay) : '...'}`
      : (bkCu ? '⚠️ Máy chủ bỏ qua kỳ đã chọn (backend cũ)' : 'Toàn bộ phát sinh (chưa lọc kỳ)');

    const banAn = `
      <h2 style="text-align:center;margin:0 0 4px;">SỔ QUỸ</h2>
      <div class="p-meta" style="text-align:center;">${escapeHtml(d.ten || '')}</div>
      <div class="p-meta" style="text-align:center;">${escapeHtml(moTaKy)}</div>`;
    const bangHtml = `
      <table data-nostt style="width:100%;border-collapse:collapse;" border="1" cellpadding="4">
        <thead><tr><th>Ngày</th><th>Loại</th><th>Số phiếu</th><th>Đối tượng</th>
          <th style="text-align:right;">Thu</th><th style="text-align:right;">Chi</th>
          <th style="text-align:right;">Số dư</th><th>Diễn giải</th></tr></thead>
        <tbody><tr data-tong style="background:#f1f3f4;font-weight:600;"><td colspan="6"><i>Số dư đầu kỳ</i></td>
          <td style="text-align:right;">${fmtNumber(d.dauKy)}</td><td></td></tr>
        ${(d.rows || []).map(r => `<tr>
        ${/* v6.79: số phiếu BẤM ĐƯỢC — dùng chung oSoPhieu() với sổ công nợ, để hai màn không có
             hai kiểu hiển thị/mở phiếu khác nhau. */''}
        <td>${fmtDate(r.Ngay)}</td><td>${escapeHtml(r.Loai)}</td><td>${oSoPhieu(r)}</td>
        <td>${escapeHtml(r.DoiTuong || '')}</td>
        <td style="text-align:right;color:#137333;">${Number(r.Thu) ? fmtNumber(r.Thu) : ''}</td>
        <td style="text-align:right;color:#c0392b;">${Number(r.Chi) ? fmtNumber(r.Chi) : ''}</td>
        <td style="text-align:right;"><b>${fmtNumber(r.SoDu)}</b></td><td>${escapeHtml(r.DienGiai || '')}</td></tr>`).join('')
        || '<tr><td colspan="8" class="empty-hint">Không có phiếu thu/chi nào trong kỳ</td></tr>'}
        <tr data-tong style="background:#f1f3f4;font-weight:600;"><td colspan="4" style="text-align:right;">Phát sinh trong kỳ</td>
          <td style="text-align:right;">${fmtNumber(d.tongThu)}</td><td style="text-align:right;">${fmtNumber(d.tongChi)}</td><td colspan="2"></td></tr>
        <tr data-tong style="background:#e8f0fe;font-weight:700;"><td colspan="6" style="text-align:right;">Số dư cuối kỳ</td>
          <td style="text-align:right;">${fmtNumber(d.soDu)}</td><td></td></tr>
        </tbody></table>`;

    const modal = openModal(`
      <h3>Sổ quỹ: ${escapeHtml(d.ten)}</h3>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:12px;color:#5f6368;">Kỳ:</span>
        ${oKyNhanhHtml('qKyNhanh') /* v9.17 */}
        <input type="date" id="qTuNgay" value="${vTu}" style="width:auto;">
        <span style="font-size:12px;color:#5f6368;">đến</span>
        <input type="date" id="qDenNgay" value="${vDen}" style="width:auto;">
        <button type="button" class="btn small" id="btnXemQuy" title="Dựng lại sổ theo kỳ đã chọn">👁️ Xem</button>
        <button type="button" class="btn small secondary" id="btnQuyCaKy" title="Bỏ lọc kỳ, xem toàn bộ phát sinh">Toàn bộ</button>
        <span class="empty-hint" style="padding:0;">${escapeHtml(moTaKy)}</span>
      </div>
      <div style="margin-bottom:8px;">Số dư đầu kỳ: <b>${fmtNumber(d.dauKy)}</b> đ &nbsp;·&nbsp; Số dư cuối kỳ:
        <b style="font-size:16px;color:${Number(d.soDu) < 0 ? '#c0392b' : '#137333'};">${fmtNumber(d.soDu)}</b> đ</div>
      <div class="bang-cuon" style="max-height:56vh;">${bangHtml}</div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnDong">Đóng</button>
        <button type="button" class="btn secondary" id="btnInQuy" title="Mở hộp in của trình duyệt. Chọn máy in &quot;Save as PDF&quot; để ra file PDF.">🖨️ In / PDF</button>
        <button type="button" class="btn" id="btnExcelQuy">⬇️ Xuất Excel</button>
      </div>`, { thayThe: true });
    modal.querySelector('#btnDong').addEventListener('click', closeModal);

    const kyMoi = () => {
      const tu = modal.querySelector('#qTuNgay').value || '';
      const den = modal.querySelector('#qDenNgay').value || '';
      if (tu && den && tu > den) { toast('Từ ngày phải nhỏ hơn hoặc bằng đến ngày.', 'error'); return null; }
      return { tu, den };
    };
    modal.querySelector('#btnXemQuy').addEventListener('click', () => {
      const k = kyMoi();
      if (k) soChiTietQuy(loai, id, k).catch(err => toast(err.message, 'error'));
    });
    ganKyNhanh(modal, 'qKyNhanh', 'qTuNgay', 'qDenNgay',
      (tu, den) => soChiTietQuy(loai, id, { tu, den }).catch(err => toast(err.message, 'error')));   // v9.17
    modal.querySelector('#btnQuyCaKy').addEventListener('click', () =>
      soChiTietQuy(loai, id, {}).catch(err => toast(err.message, 'error')));
    modal.querySelector('#btnInQuy').addEventListener('click', () => {
      /* In ĐÚNG bảng đang xem. Dựng lại từ d (không đọc DOM) để bản in không dính nút/link. */
      printHtml(`So quy - ${d.ten || ''}`, banAn + bangHtml.replace(/<a [^>]*>|<\/a>/g, ''), KIEU_IN_SO);
    });
    modal.querySelector('#btnExcelQuy').addEventListener('click', () => {
      taiFile(`/api/congno/export?loai=soquy&quy=${encodeURIComponent(loai)}`
        + (id ? '&taiKhoanNHID=' + id : '')
        + (d.tuNgay ? '&tuNgay=' + d.tuNgay : '') + (d.denNgay ? '&denNgay=' + d.denNgay : ''),
        'so_quy.xlsx');
    });
    /* v6.79: bấm số phiếu -> mở chi tiết phiếu thu/chi ĐÈ LÊN sổ quỹ. Đóng nó thì QUAY VỀ sổ quỹ,
       không phải mở lại từ đầu — nhờ ngăn xếp modal của v5.97 (openModal không đóng cái trước nữa).
       KHÔNG truyền `quayLai`: truyền vào là nó tự đóng rồi mở lại sổ quỹ, tức mất chỗ đang cuộn và
       nháy màn hình một cái. Để ngăn xếp tự lo thì sổ quỹ vẫn nằm nguyên bên dưới. */
    noiDaySoPhieu(modal);
  }

  /* v7.44: MỞ RA cho module khác gọi lại ĐÚNG popup sổ chi tiết này (Dashboard kinh doanh bấm tên
     khách). Một nghiệp vụ = một form: không dựng lại bảng sổ ở dashboard, cũng không nhảy sang tab
     "Công nợ khách hàng" rồi để người dùng tự tìm lại tên khách.
     Chuỗi hàm này (soChiTietKH -> oSoPhieu/noiDaySoPhieu -> xemChungTu) KHÔNG dùng `dm`, `container`
     hay `currentUser`, nên gọi được khi render() của phân hệ Công nợ chưa từng chạy. Thêm gì vào
     popup mà cần `dm` thì phải nạp danh mục trước, kẻo dashboard gọi ra popup rỗng. */
  /* v11.04: `nhanGuiMau` nay là NĂM nơi gọi — thêm ảnh công nợ gửi Zalo (module.zalo.js).
     Nhãn "Gửi mẫu" là thứ khách hay cãi nhất khi đối chiếu nợ; ảnh gửi khách mà thiếu nhãn trong
     khi sổ trên màn có là hai bên nhìn hai thứ khác nhau. */
  /* v11.05: `bangCongNoHtml` export để màn Zalo CHỤP ĐÚNG BẢNG NÀY, không dựng bản thứ hai. */
  /* ==============================================================================================
     v11.21 — TAB "KHOẢN VAY NGÂN HÀNG" (Nguyen 22/12/2026: "vậy theo dõi các khoản vay ở đâu").

     Màn này CHỈ ĐỌC + sửa thông tin phụ. Tiền KHÔNG lập ở đây:
       · giải ngân  → Phiếu thu, loại "Vay ngân hàng"   (v11.19)
       · trả nợ     → Phiếu chi, loại "Trả nợ vay"      (v11.19)
     Ở đây xem được: dư nợ gốc, lãi đã trả / còn phải trả, kỳ tới hạn, lịch từng kỳ, các lần giải
     ngân (bấm số phiếu là mở chứng từ), gõ SỐ NGÂN HÀNG BÁO cho kỳ chưa trả, bỏ đánh dấu đã trả
     (xoá luôn phiếu chi đi kèm), in lịch. Mọi con số do máy chủ tính (routes/khoanvay.js) — form chỉ vẽ.
     ============================================================================================== */
  const quaHan = (iso) => iso && String(iso).slice(0, 10) < homNayISO();
  function oKyToiHan(v) {
    const k = v.kyToiHan;
    if (!k) return v.TrangThai === 'Đang vay' ? '<span class="badge ok">đã trả hết</span>' : '<span class="empty-hint" style="padding:0;">—</span>';
    const qh = quaHan(k.NgayDenHan);
    return `<div style="${qh ? 'color:#c62828;font-weight:700;' : ''}">${fmtDate(k.NgayDenHan)}${qh ? ' ⚠ quá hạn' : ''}</div>
      <div style="font-size:11.5px;color:#5f6368;">kỳ ${k.Ky}: lãi ${fmtTien(k.Lai)}${Number(k.Goc) > 0 ? ' + gốc ' + fmtTien(k.Goc) : ''}</div>`;
  }
  async function renderKhoanVay(perm) {
    const body = document.getElementById('cnBody');
    let res;
    try { res = await apiGet('/api/khoanvay'); }
    catch (e) { body.innerHTML = `<div class="empty-hint" style="color:#c62828;">${escapeHtml(e.message)}</div>`; return; }
    const ds = res.data || [];
    const dangVay = ds.filter(v => v.TrangThai === 'Đang vay');
    const tongDuNo = dangVay.reduce((s, v) => s + (Number(v.duNoGoc) || 0), 0);
    const laiCon = dangVay.reduce((s, v) => s + (Number(v.laiPhaiTra) || 0) - (Number(v.laiDaTra) || 0), 0);
    const soQuaHan = dangVay.filter(v => v.kyToiHan && quaHan(v.kyToiHan.NgayDenHan)).length;
    /* v11.23 (Nguyen: "khi click vào các ô ra chi tiết"): thẻ nào cũng bấm được — mở bảng liệt kê
       khoản nào góp vào con số đó (cùng kiểu thẻ sổ quỹ .act-quy). */
    const the = (khoa, nhan, so, mau, phu) => `<div class="act-the" data-the="${khoa}" title="Bấm để xem từng khoản" style="flex:1;min-width:200px;cursor:pointer;border:1px solid var(--border);border-radius:8px;padding:10px 12px;background:${mau};">
      <div style="font-size:12px;color:#5f6368;">${nhan}</div><div style="font-size:20px;font-weight:700;">${so}</div>${phu ? `<div style="font-size:11.5px;color:#5f6368;">${phu}</div>` : ''}</div>`;
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        ${perm.canCreate ? '<button class="btn" id="btnThemVay" title="Khai khoản vay ĐÃ giải ngân từ trước khi có phần mềm. Vay mới thì lập ở Phiếu thu → Vay ngân hàng, khoản vay tự sinh.">+ Khai khoản vay cũ</button>' : ''}
        <span class="empty-hint" style="padding:0;margin-left:auto;">Giải ngân: <b>Phiếu thu → 🏦 Vay ngân hàng</b> · Trả nợ: <b>Phiếu chi → 🏦 Trả nợ vay</b>. Nhắc hẹn tự vào chuông 🔔 trước ngày đến hạn.</span>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        ${the('dangvay', 'Đang vay', dangVay.length + ' khoản', '#e8f0fe', ds.length - dangVay.length ? (ds.length - dangVay.length) + ' khoản đã tất toán / huỷ' : '')}
        ${the('duno', 'Dư nợ gốc', fmtTien(tongDuNo) + ' đ', '#fff8e1', 'số vay − gốc đã trả')}
        ${the('laicon', 'Lãi còn phải trả', fmtTien(laiCon) + ' đ', '#f1f3f4', 'theo lịch, số NH báo thắng số ước')}
        ${the('quahan', 'Kỳ quá hạn', soQuaHan ? soQuaHan + ' khoản' : 'không', soQuaHan ? '#fdecea' : '#e6f4ea', soQuaHan ? 'cần lập phiếu chi trả nợ' : '')}
      </div>
      <table><thead><tr><th>Khoản vay</th><th>Ngân hàng / TK</th><th>Số vay</th><th>Đã giải ngân</th><th>Dư nợ gốc</th>
        <th>Lãi đã trả / phải trả</th><th>Kỳ tới hạn</th><th>Lãi suất · kỳ</th><th>Đáo hạn</th><th>Trạng thái</th><th style="width:110px">Thao tác</th></tr></thead>
      <tbody>${ds.map(v => `<tr class="act-hang-vay" data-id="${v.KhoanVayID}" style="cursor:pointer;" title="Bấm để xem chi tiết">
        <td><a href="javascript:void(0)" class="act-xem-vay" data-id="${v.KhoanVayID}"><b>${escapeHtml(v.TenKhoanVay)}</b></a>${v.SoHopDong ? `<div style="font-size:11px;color:#5f6368;">HĐ ${escapeHtml(v.SoHopDong)}</div>` : ''}</td>
        <td>${escapeHtml(v.TenNganHang || '')}${v.SoTaiKhoan ? `<div style="font-size:11px;color:#5f6368;">${escapeHtml(v.SoTaiKhoan)}</div>` : ''}</td>
        <td style="text-align:right;">${fmtTien(v.SoTienVay)}</td>
        <td style="text-align:right;${Number(v.daGiaiNgan) < Number(v.SoTienVay) ? 'color:#b06000;' : ''}">${fmtTien(v.daGiaiNgan)}${Number(v.daGiaiNgan) < Number(v.SoTienVay) ? `<div style="font-size:11px;">còn ${fmtTien(Number(v.SoTienVay) - Number(v.daGiaiNgan))}</div>` : ''}</td>
        <td style="text-align:right;"><b>${fmtTien(v.duNoGoc)}</b></td>
        <td style="text-align:right;">${fmtTien(v.laiDaTra)} / ${fmtTien(v.laiPhaiTra)}</td>
        <td>${oKyToiHan(v)}</td>
        <td>${Number(v.LaiSuatNam)}%/năm · ${v.KyTraLaiThang} th${v.KieuTraGoc === 'chiadeu' ? ' · gốc chia đều' : ' · gốc cuối kỳ'}</td>
        <td>${fmtDate(v.NgayDaoHan)}</td>
        <td>${v.TrangThai === 'Đang vay' ? '<span class="badge warn">Đang vay</span>' : `<span class="badge">${escapeHtml(v.TrangThai)}</span>`}</td>
        <td><button class="btn small secondary act-xem-vay" data-id="${v.KhoanVayID}">Xem lịch</button></td>
      </tr>`).join('') || '<tr><td colspan="11" class="empty-hint">Chưa có khoản vay nào. Lập <b>Phiếu thu → 🏦 Vay ngân hàng</b> (tự tạo khoản vay), hoặc bấm "+ Khai khoản vay cũ".</td></tr>'}</tbody></table>`;
    wireTableSearch(body);
    body.querySelectorAll('.act-xem-vay').forEach(a => a.addEventListener('click', (e) => { e.stopPropagation(); xemKhoanVay(a.dataset.id, perm); }));
    /* v11.23: bấm BẤT KỲ ô nào trên hàng cũng mở chi tiết (không chỉ tên). Nút/link trong hàng đã
       stopPropagation ở trên nên không mở hai lần. */
    body.querySelectorAll('tr.act-hang-vay').forEach(tr => tr.addEventListener('click', () => xemKhoanVay(tr.dataset.id, perm)));
    body.querySelectorAll('.act-the').forEach(t => t.addEventListener('click', () => xemTheKhoanVay(t.dataset.the, ds, perm)));
    const bt = body.querySelector('#btnThemVay');
    if (bt) bt.addEventListener('click', () => formKhoanVayCu(perm));
  }

  /* v11.23 — bấm một THẺ tóm tắt: liệt kê khoản nào góp vào con số đó, bấm tiếp là vào chi tiết khoản. */
  function xemTheKhoanVay(khoa, ds, perm) {
    const dangVay = ds.filter(v => v.TrangThai === 'Đang vay');
    let tieuDe = '', cot = [], dong = [], tong = null;
    const lk = (v) => `<a href="javascript:void(0)" class="act-xem-vay" data-id="${v.KhoanVayID}"><b>${escapeHtml(v.TenKhoanVay)}</b></a>${v.TenNganHang ? `<div style="font-size:11px;color:#5f6368;">${escapeHtml(v.TenNganHang)}</div>` : ''}`;
    if (khoa === 'dangvay') {
      tieuDe = 'Các khoản đang vay'; cot = ['Khoản vay', 'Số vay', 'Dư nợ gốc', 'Đáo hạn', 'Kỳ tới hạn'];
      dong = dangVay.map(v => [lk(v), fmtTien(v.SoTienVay), fmtTien(v.duNoGoc), fmtDate(v.NgayDaoHan), oKyToiHan(v)]);
      const khac = ds.filter(v => v.TrangThai !== 'Đang vay');
      if (khac.length) dong.push(...khac.map(v => [lk(v) + ` <span class="badge">${escapeHtml(v.TrangThai)}</span>`, fmtTien(v.SoTienVay), fmtTien(v.duNoGoc), fmtDate(v.NgayDaoHan), '—']));
    } else if (khoa === 'duno') {
      tieuDe = 'Dư nợ gốc theo khoản'; cot = ['Khoản vay', 'Số vay', 'Gốc đã trả', 'Dư nợ gốc'];
      dong = dangVay.map(v => [lk(v), fmtTien(v.SoTienVay), fmtTien(v.gocDaTra), `<b>${fmtTien(v.duNoGoc)}</b>`]);
      tong = ['TỔNG', fmtTien(dangVay.reduce((s, v) => s + Number(v.SoTienVay || 0), 0)), fmtTien(dangVay.reduce((s, v) => s + Number(v.gocDaTra || 0), 0)), `<b>${fmtTien(dangVay.reduce((s, v) => s + Number(v.duNoGoc || 0), 0))}</b>`];
    } else if (khoa === 'laicon') {
      tieuDe = 'Lãi còn phải trả theo khoản'; cot = ['Khoản vay', 'Lãi phải trả (cả lịch)', 'Lãi đã trả', 'Còn phải trả'];
      dong = dangVay.map(v => [lk(v), fmtTien(v.laiPhaiTra), fmtTien(v.laiDaTra), `<b>${fmtTien(Number(v.laiPhaiTra || 0) - Number(v.laiDaTra || 0))}</b>`]);
      tong = ['TỔNG', fmtTien(dangVay.reduce((s, v) => s + Number(v.laiPhaiTra || 0), 0)), fmtTien(dangVay.reduce((s, v) => s + Number(v.laiDaTra || 0), 0)), `<b>${fmtTien(dangVay.reduce((s, v) => s + Number(v.laiPhaiTra || 0) - Number(v.laiDaTra || 0), 0))}</b>`];
    } else {
      tieuDe = 'Kỳ đã quá hạn'; cot = ['Khoản vay', 'Kỳ', 'Đến hạn', 'Quá', 'Lãi', 'Gốc'];
      dong = dangVay.filter(v => v.kyToiHan && quaHan(v.kyToiHan.NgayDenHan)).map(v => {
        const k = v.kyToiHan, ngay = Math.round((new Date(homNayISO()) - new Date(k.NgayDenHan)) / 86400000);
        return [lk(v), 'kỳ ' + k.Ky, fmtDate(k.NgayDenHan), `<b style="color:#c62828;">${ngay} ngày</b>`, fmtTien(k.Lai), fmtTien(k.Goc)];
      });
    }
    const modal = openModal(`<h3>${tieuDe}</h3>
      <table data-khongtim><thead><tr>${cot.map(c => `<th>${c}</th>`).join('')}</tr></thead>
      <tbody>${dong.map(r => `<tr>${r.map((c, i) => `<td${i > 0 && /^[\d.,<b>—]/.test(String(c)) ? ' style="text-align:right;"' : ''}>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cot.length}" class="empty-hint">Không có khoản nào.</td></tr>`}</tbody>
      ${tong ? `<tfoot><tr style="font-weight:700;background:#f1f3f4;">${tong.map((c, i) => `<td${i > 0 ? ' style="text-align:right;"' : ''}>${c}</td>`).join('')}</tr></tfoot>` : ''}</table>
      ${khoa === 'quahan' ? '<div class="empty-hint" style="margin-top:6px;">Lập <b>Phiếu chi → 🏦 Trả nợ vay</b>, chọn khoản, tích đúng kỳ này.</div>' : ''}
      <div class="modal-actions"><button type="button" class="btn secondary" id="theDong">Đóng</button></div>`);
    modal.querySelector('#theDong').addEventListener('click', closeModal);
    modal.querySelectorAll('.act-xem-vay').forEach(a => a.addEventListener('click', () => xemKhoanVay(a.dataset.id, perm)));
  }

  /* Chi tiết một khoản vay: thông tin, các lần giải ngân, lịch từng kỳ (gõ số NH báo), in. */
  async function xemKhoanVay(id, perm) {
    let d;
    try { d = (await apiGet('/api/khoanvay/' + id)).data; } catch (e) { toast(e.message, 'error'); return; }
    const v = d.vay, t = d.tomTat;
    const suaDuoc = perm.canEdit, xoaDuoc = perm.canDelete;
    /* v11.24: đọc cờ LaiXong/GocXong/KyXong máy chủ gắn (congThucLai.kyXong) — "xong" = đã trả HOẶC
       không có gì phải trả. Kỳ gốc = 0 hiện "– gốc" xám, không phải "✗ gốc" như còn nợ. */
    const ttLai = (k) => Number(k.DaTraLai) === 1 ? '<span style="color:#137333;">✓ lãi</span>'
      : (k.LaiXong ? '<span style="color:#9aa0a6;" title="Kỳ này không có lãi phải trả">– lãi</span>' : '<span style="color:#c62828;">✗ lãi</span>');
    const ttGoc = (k) => Number(k.DaTraGoc) === 1 ? ' <span style="color:#137333;">✓ gốc</span>'
      : (k.GocXong ? ' <span style="color:#9aa0a6;" title="Kỳ này không có gốc phải trả">– gốc</span>' : ' <span style="color:#c62828;">✗ gốc</span>');
    const pcKy = (k) => {
      const ids = [...new Set([k.PhieuChiLaiID, k.PhieuChiGocID, k.PhieuChiID].filter(Boolean))];
      return ids.map(pc => `<a href="javascript:void(0)" class="act-ct-xem" data-loai="PC" data-id="${pc}">PC#${pc}</a>`
        + (xoaDuoc ? ` <button class="btn small danger act-bo-tra" data-pc="${pc}" title="Bỏ đánh dấu đã trả — xoá luôn phiếu chi này">↩</button>` : '')).join(' ');
    };
    const xong = (k) => !!Number(k.KyXong);
    const bangLich = `<table style="font-size:12.5px;" data-khongtim><thead><tr><th>Kỳ</th><th>Đến hạn</th><th>Ngày</th><th>Dư nợ đầu kỳ</th>
        <th>Lãi dự tính</th><th>Lãi NH báo</th><th>Gốc</th><th>Gốc NH báo</th><th>Đã trả</th><th>Phiếu chi</th>${suaDuoc ? '<th></th>' : ''}</tr></thead>
      <tbody>${(d.ky || []).map(k => `<tr data-ky="${k.KyTraID}" style="${xong(k) ? 'color:#5f6368;' : (quaHan(k.NgayDenHan) ? 'background:#fff3e0;' : '')}">
        <td>${k.Ky}</td><td>${fmtDate(k.NgayDenHan)}${!xong(k) && quaHan(k.NgayDenHan) ? ' <span style="color:#c62828;font-size:11px;">quá hạn</span>' : ''}</td>
        <td style="text-align:right;">${k.SoNgay}</td><td style="text-align:right;">${fmtTien(k.DuNoDauKy)}</td>
        <td style="text-align:right;">${fmtTien(k.LaiDuTinh)}</td>
        <td>${suaDuoc && Number(k.DaTraLai) !== 1 ? `<input type="number" class="ky-lai" step="0.01" min="0" value="${k.LaiThucTe == null ? '' : k.LaiThucTe}" placeholder="trống = dự tính" style="width:115px;padding:2px 4px;">` : (k.LaiThucTe == null ? '<span class="empty-hint" style="padding:0;">—</span>' : fmtTien(k.LaiThucTe))}</td>
        <td style="text-align:right;">${fmtTien(k.GocPhaiTra)}</td>
        <td>${suaDuoc && Number(k.DaTraGoc) !== 1 ? `<input type="number" class="ky-goc" step="0.01" min="0" value="${k.GocThucTe == null ? '' : k.GocThucTe}" placeholder="trống = dự tính" style="width:115px;padding:2px 4px;">` : (k.GocThucTe == null ? '<span class="empty-hint" style="padding:0;">—</span>' : fmtTien(k.GocThucTe))}</td>
        <td>${ttLai(k)}${ttGoc(k)}${k.NgayTra ? `<div style="font-size:11px;">${fmtDate(k.NgayTra)}</div>` : ''}</td>
        <td>${pcKy(k) || '<span class="empty-hint" style="padding:0;">—</span>'}</td>
        ${suaDuoc ? `<td>${!xong(k) ? '<button class="btn small secondary act-luu-ky" title="Lưu số ngân hàng báo cho kỳ này">💾</button>' : ''}</td>` : ''}
      </tr>`).join('') || '<tr><td colspan="11" class="empty-hint">Chưa có lịch.</td></tr>'}</tbody></table>`;
    const bangGN = (d.giaiNgan || []).length ? `<table style="font-size:12.5px;" data-khongtim><thead><tr><th>Ngày</th><th>Phiếu thu</th><th>Số tiền</th><th>Hình thức</th><th>Phiếu chi kèm → NCC</th><th>Diễn giải</th></tr></thead>
      <tbody>${d.giaiNgan.map(g => `<tr><td>${fmtDate(g.Ngay)}</td>
        <td>${g.PhieuThuID ? `<a href="javascript:void(0)" class="act-ct-xem" data-loai="PT" data-id="${g.PhieuThuID}"><b>${escapeHtml(g.SoPhieu || '')}</b></a>` : '<span class="empty-hint" style="padding:0;">(phiếu chi đơn, bản cũ)</span>'}</td>
        <td style="text-align:right;">${fmtTien(g.SoTien)}</td><td>${escapeHtml(g.HinhThuc || '')}</td>
        <td>${g.SoPhieuChi ? `${escapeHtml(g.SoPhieuChi)} → ${escapeHtml(g.TenNhan || '')}` : '<span class="empty-hint" style="padding:0;">— (tiền về quỹ)</span>'}</td>
        <td>${escapeHtml(g.DienGiai || '')}</td></tr>`).join('')}</tbody></table>`
      : '<div class="empty-hint">Chưa có lần giải ngân nào. Lập ở <b>Phiếu thu → 🏦 Vay ngân hàng</b>, chọn đúng khoản vay này.</div>';
    const modal = openModal(`
      <h3>🏦 ${escapeHtml(v.TenKhoanVay)} <span style="font-weight:400;font-size:13px;color:#5f6368;">${v.SoHopDong ? 'HĐ ' + escapeHtml(v.SoHopDong) + ' · ' : ''}${v.TrangThai === 'Đang vay' ? '<span class="badge warn">Đang vay</span>' : '<span class="badge">' + escapeHtml(v.TrangThai) + '</span>'}</span></h3>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <div><b>Số vay</b> ${fmtTien(v.SoTienVay)} đ · đã giải ngân <b>${fmtTien(d.daGiaiNgan)}</b></div>
        <div><b>Dư nợ gốc</b> <span style="color:#1a73e8;font-weight:700;">${fmtTien(t.duNoGoc)} đ</span></div>
        <div><b>Lãi</b> đã trả ${fmtTien(t.laiDaTra)} / phải trả ${fmtTien(t.laiPhaiTra)}</div>
        <div><b>Gốc</b> đã trả ${fmtTien(t.gocDaTra)} / ${fmtTien(t.gocPhaiTra)}</div>
      </div>
      <div class="empty-hint" style="margin-bottom:8px;">Vay ${fmtDate(v.NgayGiaiNgan)} → đáo hạn <b>${fmtDate(v.NgayDaoHan)}</b> · ${Number(v.LaiSuatNam)}%/năm · trả lãi mỗi ${v.KyTraLaiThang} tháng, ngày ${v.NgayTraTrongThang} · gốc ${v.KieuTraGoc === 'chiadeu' ? 'chia đều' : 'cuối kỳ'} · nhắc trước ${v.NhacTruocNgay} ngày
        · công thức <code>${escapeHtml(v.CongThucLai || d.congThucMacDinh)}</code>${v.GhiChu ? '<br>' + escapeHtml(v.GhiChu) : ''}</div>
      <div class="toolbar" style="display:flex;gap:6px;flex-wrap:wrap;">
        ${suaDuoc ? '<button class="btn small secondary" id="kvSua">✏️ Sửa thông tin</button>' : ''}
        <button class="btn small secondary" id="kvIn">🖨️ In lịch</button>
        ${xoaDuoc ? '<button class="btn small danger" id="kvXoa">🗑 Xoá khoản vay</button>' : ''}
        <span class="empty-hint" style="padding:0;margin-left:auto;">Ô <b>NH báo</b>: ngân hàng thu bao nhiêu gõ bấy nhiêu, bấm 💾 — số đó thắng số dự tính và là số đi vào phiếu chi.</span>
      </div>
      <h4 style="margin:10px 0 4px;">Các lần giải ngân</h4>${bangGN}
      <h4 style="margin:12px 0 4px;">Lịch trả lãi / gốc</h4><div style="overflow:auto;max-height:46vh;" id="kvLich">${bangLich}</div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="kvDong">Đóng</button></div>`);
    const quayLai = () => xemKhoanVay(id, perm);
    modal.querySelector('#kvDong').addEventListener('click', closeModal);
    noiDaySoPhieu(modal, quayLai);
    modal.querySelectorAll('.act-luu-ky').forEach(b => b.addEventListener('click', async () => {
      const tr = b.closest('tr');
      const lai = tr.querySelector('.ky-lai'), goc = tr.querySelector('.ky-goc');
      try {
        await apiPut(`/api/khoanvay/${id}/ky/${tr.dataset.ky}`, { laiThucTe: lai ? lai.value : '', gocThucTe: goc ? goc.value : '' });
        toast('Đã lưu số ngân hàng báo.', 'success'); quayLai();
      } catch (e) { toast(e.message, 'error'); }
    }));
    modal.querySelectorAll('.act-bo-tra').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Bỏ đánh dấu đã trả và XOÁ phiếu chi PC#' + b.dataset.pc + '? Quỹ sẽ cộng lại số tiền đó.')) return;
      try { const kq = await apiDelete(`/api/khoanvay/${id}/tra/${b.dataset.pc}`); toast(`Đã gỡ ${kq.data ? kq.data.soKyGo : ''} kỳ và xoá phiếu chi.` + (kq.data && kq.data.trangThai === 'Đang vay' && v.TrangThai !== 'Đang vay' ? ' Khoản vay quay về ĐANG VAY.' : ''), 'success'); quayLai(); }
      catch (e) { toast(e.message, 'error'); }
    }));
    modal.querySelector('#kvIn').addEventListener('click', () => printHtml(`Lich tra no - ${v.TenKhoanVay}`,
      `<h2 style="text-align:center;">LỊCH TRẢ NỢ VAY</h2><p><b>${escapeHtml(v.TenKhoanVay)}</b>${v.SoHopDong ? ' — HĐ ' + escapeHtml(v.SoHopDong) : ''} · số vay ${fmtTien(v.SoTienVay)} đ · ${Number(v.LaiSuatNam)}%/năm · vay ${fmtDate(v.NgayGiaiNgan)} → ${fmtDate(v.NgayDaoHan)}</p>
       <table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;width:100%;font-size:12px;"><thead><tr><th>Kỳ</th><th>Đến hạn</th><th>Ngày</th><th>Dư nợ đầu kỳ</th><th>Lãi phải trả</th><th>Gốc phải trả</th><th>Đã trả</th></tr></thead>
       <tbody>${(d.ky || []).map(k => `<tr><td>${k.Ky}</td><td>${fmtDate(k.NgayDenHan)}</td><td style="text-align:right;">${k.SoNgay}</td><td style="text-align:right;">${fmtTien(k.DuNoDauKy)}</td>
         <td style="text-align:right;">${fmtTien(k.LaiThucTe != null ? k.LaiThucTe : k.LaiDuTinh)}</td><td style="text-align:right;">${fmtTien(k.GocThucTe != null ? k.GocThucTe : k.GocPhaiTra)}</td>
         <td>${Number(k.DaTraLai) === 1 ? 'lãi ✓ ' : ''}${Number(k.DaTraGoc) === 1 ? 'gốc ✓' : ''}</td></tr>`).join('')}</tbody>
       <tfoot><tr style="font-weight:700;"><td colspan="4" style="text-align:right;">TỔNG</td><td style="text-align:right;">${fmtTien(t.laiPhaiTra)}</td><td style="text-align:right;">${fmtTien(t.gocPhaiTra)}</td><td></td></tr></tfoot></table>`,
      { khoGiay: 'A4', chieuGiay: 'doc' }));
    const bSua = modal.querySelector('#kvSua');
    if (bSua) bSua.addEventListener('click', () => formSuaKhoanVay(v, perm, quayLai));
    const bXoa = modal.querySelector('#kvXoa');
    if (bXoa) bXoa.addEventListener('click', async () => {
      if (!confirm(`Xoá khoản vay "${v.TenKhoanVay}"? Chỉ xoá được khi chưa có phiếu thu/chi nào nối vào.`)) return;
      try { await apiDelete('/api/khoanvay/' + id); closeModal(); toast('Đã xoá.', 'success'); renderKhoanVay(perm); }
      catch (e) { toast(e.message, 'error'); }
    });
  }

  /* Sửa phần KHÔNG ảnh hưởng số (tên, HĐ, tài khoản, nhắc, trạng thái, ghi chú). Số tiền / ngày /
     lãi suất chỉ đổi được khi chưa trả kỳ nào — backend chặn và nói rõ. */
  function formSuaKhoanVay(v, perm, quayLai) {
    const modal = openModal(`
      <h3>Sửa khoản vay</h3><form id="fSuaVay"><div class="form-grid">
        <div class="form-row"><label>Tên khoản vay *</label><input name="tenKhoanVay" required value="${escapeHtml(v.TenKhoanVay)}"></div>
        <div class="form-row"><label>Số hợp đồng</label><input name="soHopDong" value="${escapeHtml(v.SoHopDong || '')}"></div>
        <div class="form-row"><label>Tài khoản ngân hàng bị trừ khi trả nợ</label><select name="taiKhoanNHID"><option value="">-- chọn --</option>${dm.nganHang.map(t => `<option value="${t.TaiKhoanNHID}" ${String(v.TaiKhoanNHID) === String(t.TaiKhoanNHID) ? 'selected' : ''}>${escapeHtml(t.TenNganHang + ' — ' + t.SoTaiKhoan)}</option>`).join('')}</select></div>
        <div class="form-row"><label>Nhắc trước (ngày)</label><input type="number" name="nhacTruocNgay" min="0" value="${v.NhacTruocNgay}"></div>
        <div class="form-row"><label>Trạng thái</label><select name="trangThai">${['Đang vay', 'Đã tất toán', 'Đã huỷ'].map(s => `<option ${v.TrangThai === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="form-row"><label>Số tiền vay</label><input type="number" name="soTienVay" step="0.01" value="${v.SoTienVay}"></div>
        <div class="form-row"><label>Ngày vay</label><input type="date" name="ngayGiaiNgan" value="${v.NgayGiaiNgan}"></div>
        <div class="form-row"><label>Đáo hạn</label><input type="date" name="ngayDaoHan" value="${v.NgayDaoHan}"></div>
        <div class="form-row"><label>Lãi suất %/năm</label><input type="number" name="laiSuatNam" step="0.01" value="${v.LaiSuatNam}"></div>
        <div class="form-row"><label>Trả lãi mỗi … tháng</label><input type="number" name="kyTraLaiThang" min="1" value="${v.KyTraLaiThang}"></div>
        <div class="form-row"><label>Ngày trả trong tháng</label><input type="number" name="ngayTraTrongThang" min="1" max="31" value="${v.NgayTraTrongThang}"></div>
        <div class="form-row"><label>Trả gốc</label><select name="kieuTraGoc"><option value="cuoiky" ${v.KieuTraGoc !== 'chiadeu' ? 'selected' : ''}>Cuối kỳ</option><option value="chiadeu" ${v.KieuTraGoc === 'chiadeu' ? 'selected' : ''}>Chia đều</option></select></div>
      </div>
      <div class="form-row"><label>Công thức lãi</label><input name="congThucLai" value="${escapeHtml(v.CongThucLai || '')}" placeholder="trống = mặc định"></div>
      <div class="form-row"><label>Ghi chú</label><input name="ghiChu" value="${escapeHtml(v.GhiChu || '')}"></div>
      <div class="empty-hint">Đổi số tiền / ngày / lãi suất / công thức sẽ <b>sinh lại lịch</b> — chỉ được khi chưa trả kỳ nào.</div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="svHuy">Hủy</button><button type="submit" class="btn">Lưu</button></div></form>`);
    modal.querySelector('#svHuy').addEventListener('click', () => quayLai());
    modal.querySelector('#fSuaVay').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), p = {};
      fd.forEach((val, k) => { p[k] = val; });
      try { const kq = await apiPut('/api/khoanvay/' + v.KhoanVayID, p); toast(kq.data && kq.data.sinhLaiLich ? `Đã lưu và sinh lại lịch (${kq.data.soKy} kỳ).` : 'Đã lưu.', 'success'); quayLai(); }
      catch (err) { toast(err.message, 'error'); }
    });
  }

  /* Khai khoản vay CŨ (đã giải ngân trước khi có phần mềm) — có nút "Xem thử lịch" trước khi lưu. */
  function formKhoanVayCu(perm) {
    const modal = openModal(`
      <h3>Khai khoản vay cũ</h3>
      <div class="empty-hint" style="margin-bottom:6px;">Dành cho khoản <b>đã giải ngân từ trước</b>. Vay mới thì lập ở <b>Phiếu thu → 🏦 Vay ngân hàng</b> để có chứng từ tiền vào.</div>
      <form id="fVayCu"><div class="form-grid">
        <div class="form-row"><label>Tên khoản vay *</label><input name="tenKhoanVay" required></div>
        <div class="form-row"><label>Số hợp đồng</label><input name="soHopDong"></div>
        <div class="form-row"><label>Số tiền vay *</label><input type="number" name="soTienVay" step="0.01" min="0" required></div>
        <div class="form-row"><label>Tài khoản ngân hàng</label><select name="taiKhoanNHID"><option value="">-- chọn --</option>${dm.nganHang.map(t => `<option value="${t.TaiKhoanNHID}">${escapeHtml(t.TenNganHang + ' — ' + t.SoTaiKhoan)}</option>`).join('')}</select></div>
        <div class="form-row"><label>Ngày vay *</label><input type="date" name="ngayGiaiNgan" required></div>
        <div class="form-row"><label>Đáo hạn *</label><input type="date" name="ngayDaoHan" required></div>
        <div class="form-row"><label>Lãi suất %/năm *</label><input type="number" name="laiSuatNam" step="0.01" min="0" required></div>
        <div class="form-row"><label>Trả lãi mỗi … tháng</label><input type="number" name="kyTraLaiThang" min="1" value="1"></div>
        <div class="form-row"><label>Ngày trả trong tháng</label><input type="number" name="ngayTraTrongThang" min="1" max="31" placeholder="trống = theo ngày vay"></div>
        <div class="form-row"><label>Trả gốc</label><select name="kieuTraGoc"><option value="cuoiky">Cuối kỳ</option><option value="chiadeu">Chia đều</option></select></div>
        <div class="form-row"><label>Nhắc trước (ngày)</label><input type="number" name="nhacTruocNgay" min="0" value="5"></div>
      </div>
      <div class="form-row"><label>Công thức lãi (trống = <code>DuNo * LaiSuat / 100 / 365 * SoNgay</code>)</label><input name="congThucLai" placeholder="Biến: DuNo, SoTienVay, LaiSuat, SoNgay, SoThang"></div>
      <div class="form-row"><label>Ghi chú</label><input name="ghiChu"></div>
      <div id="vcThu" class="empty-hint"></div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="vcHuy">Hủy</button><button type="button" class="btn secondary" id="vcXemThu">👁 Xem thử lịch</button><button type="submit" class="btn">Lưu</button></div></form>`);
    modal.querySelector('#vcHuy').addEventListener('click', closeModal);
    const doc = () => { const fd = new FormData(modal.querySelector('#fVayCu')), p = {}; fd.forEach((val, k) => { p[k] = val; }); return p; };
    modal.querySelector('#vcXemThu').addEventListener('click', async () => {
      try {
        const kq = (await apiPost('/api/khoanvay/thu-cong-thuc', doc())).data;
        modal.querySelector('#vcThu').innerHTML = `<b>${kq.lich.length} kỳ</b> · tổng lãi <b>${fmtTien(kq.tongLai)}</b> · tổng gốc <b>${fmtTien(kq.tongGoc)}</b><br>`
          + kq.lich.slice(0, 6).map(k => `kỳ ${k.Ky} ${fmtDate(k.NgayDenHan)}: lãi ${fmtTien(k.LaiDuTinh)}${Number(k.GocPhaiTra) > 0 ? ' + gốc ' + fmtTien(k.GocPhaiTra) : ''}`).join(' · ')
          + (kq.lich.length > 6 ? ' · …' : '');
      } catch (e) { modal.querySelector('#vcThu').innerHTML = `<span style="color:#c62828;">${escapeHtml(e.message)}</span>`; }
    });
    modal.querySelector('#fVayCu').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { const kq = await apiPost('/api/khoanvay', doc()); closeModal(); toast(`Đã tạo khoản vay (${kq.data.soKy} kỳ).`, 'success'); renderKhoanVay(perm); }
      catch (err) { toast(err.message, 'error'); }
    });
  }

  /* v11.58: hai "mặt" của cùng một file. render của ModuleCongNo ép phân hệ CONGNO; soQuy.render ép SOQUY (app.js đăng ký
     window.ModuleSoQuy = ModuleCongNo.soQuy). __kiem: hàm thuần cho bộ kiểm. */
  const renderCongNo = (el, user, tabKey) => render(el, user, tabKey, 'CONGNO');
  const __kiem = { thamSoChuyenQuy, TAB_SOQUY };
  const soQuy = { render: (el, user, tabKey) => render(el, user, tabKey, 'SOQUY'), getTabs: getTabsSoQuy, __kiem };
  /* Dòng return giữ PHẲNG (không ngoặc lồng) và kết bằng soChiTietQuy — ba bộ kiểm cũ canh hình dạng này. */
  return { render: renderCongNo, getTabs, getTabsSoQuy, soQuy, __kiem, nhanGuiMau, bangCongNoHtml, soChiTietKH, soChiTietQuy };   // v11.38: Dashboard bấm thẻ quỹ ⇒ sổ quỹ
})();
/* v11.58: phân hệ Sổ quỹ dùng chung mã với Công nợ — app.js đăng ký { code: 'SOQUY', mod: window.ModuleSoQuy }. */
window.ModuleSoQuy = window.ModuleCongNo.soQuy;
