/* ================================================================================================
   PHIẾU NHẬP KHO HÀNG HÓA  (v6.78)
   Tab trong phân hệ "Thẻ kho hàng hóa", quyền KHOHANG/nhapkho.

   HAI LOẠI NHẬP:
     - Từ NHÀ CUNG CẤP : hàng mua ngoài, có đơn giá → TĂNG công nợ phải trả cho NCC.
     - Từ SẢN XUẤT     : hàng xưởng mình làm ra, gắn lệnh SX, KHÔNG sinh công nợ.

   MÃ HÀNG CHƯA CÓ thì SINH MÃ LUÔN khi lưu phiếu — hàng nhập về phải xuất/bán được ngay, mà phiếu
   xuất/bán hàng chỉ chọn được mã đã có trong danh mục.
   Dòng mang mã mới phải khai đủ: Tên hàng + ĐVT chính + ĐVT quy đổi + tỷ lệ quy đổi. Bản v6.78 mặc
   định ngầm 'Cái'/'Ri'/tỷ lệ 1 — mã thực tế quản theo Ri mà bị gán tỷ lệ 1 thì MỌI phép quy đổi tồn
   kho về sau sai gấp <tỷ lệ> lần và không có gì báo lỗi.
   ⚠️ v6.95 — DÒNG HÀNG PHẢI CÓ MÀU. Tồn kho quản theo cặp (mã hàng + MÀU) và mọi đường xuống dưới
   (đơn khách đặt, phiếu bán hàng, catalogue) đều kiểm tồn THEO MÀU. Bản v6.80 bỏ cột Màu đi và dồn
   hết vào màu kỹ thuật "(Không phân màu)" ⇒ màu thật tồn 0 ⇒ "Không đủ tồn khả dụng để lên đơn" dù
   kho có hàng. Đã trả lại cột Màu; hàng thật sự không phân màu thì phải CHỌN mục "(Không phân màu)".

   ⚠️ v6.96 — PHIẾU NHẬP KHO LÀ MỘT CỬA DUY NHẤT. Dòng hàng khai luôn: mã + màu + số lượng + ẢNH MÀU,
   và mã mới khai thêm ẢNH ĐẠI DIỆN. Tích "Tạo thẻ kho luôn khi lưu" (mặc định bật) thì lưu phiếu là
   thẻ kho có sẵn dòng màu + ảnh — không phải sang màn khác khai lại màu lần nữa.
   ⚠️ Tạo thẻ kho ở đây CHỈ tạo dòng màu + ghi ảnh, TUYỆT ĐỐI không ghi số lượng vào ô "Nhập" của thẻ
   kho: tồn đã đến từ chính phiếu này (vw_TonTheoMau). Ghi vào đó là đếm hai lần.
   Nút "Tạo thẻ kho" ở danh sách vẫn giữ — dùng cho phiếu cũ hoặc phiếu lưu lúc bỏ tích.

   Form và bản in đều KẺ BẢNG theo bộ lớp .phieu-form / .phieu-ke / .phieu-tong (style.css) — cùng
   một kiểu với phiếu nhập lại, để mọi phiếu trong hệ thống nhìn như nhau.
   ================================================================================================ */
(function () {
  let container = null, currentUser = null, perm = {}, dm = null, dsPhieu = [];
  /* v6.95: PHẢI trùng đúng chuỗi MAU_MAC_DINH ở backend/routes/nhapkho.js — nó là tên màu kỹ thuật
     dùng cho hàng không phân màu (thẻ kho bắt buộc có màu vì khóa là MaHangID + MauSacID).
     Lệch một ký tự là sinh ra hai màu "không phân màu" khác nhau, tồn tách đôi. */
  const MAU_KHONG_PHAN = '(Không phân màu)';

  function getTabs() { return [{ key: 'nhapkho', label: 'Phiếu nhập kho' }]; }

  async function render(el, user) {
    container = el; currentUser = user;
    perm = user.isAdmin ? { canView: 1, canCreate: 1, canEdit: 1, canDelete: 1 }
      : effectivePerm(user, 'KHOHANG', 'nhapkho', user.permissions.KHOHANG || {});
    dm = (await apiGet('/api/nhapkho/danhmuc')).data;
    await veKhung();
  }

  async function veKhung() {
    const body = document.getElementById('khBody') || container;
    body.innerHTML = `
      <div class="toolbar" style="gap:8px;flex-wrap:wrap;align-items:flex-end;">
        <div><label>Từ ngày</label><input type="date" id="nkTu"></div>
        <div><label>Đến ngày</label><input type="date" id="nkDen"></div>
        <div><label>Loại nhập</label>
          <select id="nkLoai"><option value="">— Tất cả —</option>
            <option value="NhaCungCap">Từ nhà cung cấp</option>
            <option value="SanXuat">Từ sản xuất</option>
            <option value="TonDauKy">Tồn đầu kỳ / khác</option></select></div>
        <div><label>Số phiếu</label><input type="text" id="nkSoPhieu" placeholder="NK26..."></div>
        <button class="btn secondary" id="nkLoc">Lọc</button>
        <div style="flex:1"></div>
        ${perm.canCreate ? '<button class="btn" id="nkThem">+ Lập phiếu nhập kho</button>' : ''}
        <button class="btn secondary" id="nkExcel">Xuất Excel</button>
      </div>
      <div id="nkBang"><div class="empty-hint">Đang tải...</div></div>`;
    const n = (id, fn) => { const e = document.getElementById(id); if (e) e.onclick = fn; };
    n('nkLoc', taiBang);
    n('nkThem', () => openForm(null));
    n('nkExcel', () => taiFile('/api/nhapkho/phieu/export?' + thamSo().toString(), 'PhieuNhapKho_DanhSach.xlsx'));
    await taiBang();
  }

  function thamSo() {
    const g = (id) => (document.getElementById(id) || {}).value || '';
    const p = new URLSearchParams();
    if (g('nkTu')) p.set('tuNgay', g('nkTu'));
    if (g('nkDen')) p.set('denNgay', g('nkDen'));
    if (g('nkLoai')) p.set('loaiNhap', g('nkLoai'));
    if (g('nkSoPhieu')) p.set('soPhieu', g('nkSoPhieu'));
    return p;
  }

  /* Tải file theo tên SERVER đặt (Content-Disposition) — cùng một kiểu với các phiếu khác. */
  async function taiFile(url, tenDuPhong) {
    const r = await fetch(url, { credentials: 'include' });
    if (!r.ok) { toast('Không tải được file: ' + r.status, 'error'); return; }
    const cd = r.headers.get('content-disposition') || '';
    const khop = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = khop ? decodeURIComponent(khop[1]) : tenDuPhong;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  const nhanLoai = (l) => l === 'SanXuat' ? 'Từ sản xuất' : (l === 'TonDauKy' ? 'Tồn đầu kỳ / khác' : 'Từ nhà cung cấp');   // v9.66

  async function taiBang() {
    const hop = document.getElementById('nkBang');
    if (!hop) return;
    hop.innerHTML = '<div class="empty-hint">Đang tải...</div>';
    dsPhieu = (await apiGet('/api/nhapkho/phieu?' + thamSo().toString())).data || [];
    if (!dsPhieu.length) { hop.innerHTML = '<div class="empty-hint">Chưa có phiếu nhập kho nào.</div>'; return; }
    const con = dsPhieu.filter(r => r.TrangThai !== 'Đã hủy');
    /* v9.01 (Nguyen 2026-10-24: "phiếu nhập thêm tìm kiếm ký tự bất kỳ"): ô tìm dùng chung
       wireTableSearch (common.js) — lọc ẩn/hiện dòng trong bảng ĐÃ tải, tách từ khớp hết, không gọi
       lại API. Khác bộ lọc Từ ngày/Đến ngày/Loại/Số phiếu phía trên (gọi API). Cột Thao tác gắn
       data-notim để chữ trên nút ("Xem", "Sửa") không lọt vào chuỗi tìm. Dòng TỔNG ở tfoot nên
       không bị ẩn (và không cộng lại theo lọc — là tổng của cả danh sách đã tải). */
    hop.innerHTML = `
      <div class="toolbar" style="margin-bottom:6px;">${searchBoxHtml('nkTim', '🔍 Gõ để tìm trong bảng (số phiếu, NCC/lệnh, số HĐ, trạng thái...)')}<span id="nkTimInfo" class="empty-hint" style="padding:0;"></span></div>
      <div class="table-wrap">
      <table class="data-table"><thead><tr>
        <th style="width:50px;">STT</th><th>Số phiếu</th><th>Ngày</th><th>Loại nhập</th>
        <th>Nhà cung cấp / Lệnh SX</th><th>Số HĐ</th><th class="num">Số dòng</th>
        <th class="num">SL (Cái)</th><th class="num">Tổng tiền</th><th>Trạng thái</th>
        <th style="width:200px;">Thao tác</th>
      </tr></thead><tbody>
        ${dsPhieu.map((r, i) => `
          <tr data-id="${r.PhieuNKID}" ${r.TrangThai === 'Đã hủy' ? 'style="opacity:.55;"' : ''}>
            <td>${i + 1}</td>
            <td><a href="#" class="act-view" data-id="${r.PhieuNKID}"><b>${escapeHtml(r.SoPhieu)}</b></a></td>
            <td>${fmtDate(r.NgayNhap)}</td>
            <td>${nhanLoai(r.LoaiNhap)}</td>
            <td>${escapeHtml(r.LoaiNhap === 'SanXuat' ? (r.MaDH || '') : (r.TenNCC || ''))}</td>
            <td>${escapeHtml(r.SoHoaDon || '')}</td>
            <td class="num">${fmtNumber(r.SoDong)}</td>
            <td class="num">${fmtNumber(r.TongSLCai)}</td>
            <td class="num">${r.LoaiNhap === 'SanXuat' ? '' : fmtTien(r.TongTien)}</td>
            <td>${r.TrangThai === 'Đã hủy' ? '<span class="badge red">Đã hủy</span>' : '<span class="badge green">Hoàn thành</span>'}</td>
            <td data-notim>
              <button class="btn small secondary act-view" data-id="${r.PhieuNKID}">Xem</button>
              ${perm.canEdit && r.TrangThai !== 'Đã hủy' ? `<button class="btn small secondary nk-sua" data-id="${r.PhieuNKID}">Sửa</button>` : ''}
              ${perm.canEdit && r.TrangThai !== 'Đã hủy' ? `<button class="btn small warn nk-huy" data-id="${r.PhieuNKID}">Hủy</button>` : ''}
              ${/* v6.88: ĐỔI TÊN "Tạo thẻ kho" -> "MỞ thẻ kho". Lưu phiếu là mã đã sinh ra rồi, nên
                   việc còn lại là MỞ thẻ kho của mã đó để bổ sung ảnh / giá bán / màu / danh mục.
                   Tên cũ khiến người dùng tưởng phải bấm mới có mã, rồi nhận "mã đã tồn tại". */''}
              ${r.TrangThai !== 'Đã hủy' ? `<button class="btn small secondary nk-tao-the" data-id="${r.PhieuNKID}">Tạo thẻ kho</button>` : ''}
              ${perm.canDelete ? `<button class="btn small danger nk-xoa" data-id="${r.PhieuNKID}">Xóa</button>` : ''}
            </td>
          </tr>`).join('')}
      </tbody>
      <tfoot><tr data-tong style="font-weight:700;background:#f4f6f8;">
        <td colspan="7">TỔNG CỘNG (không tính phiếu đã hủy)</td>
        <td class="num">${fmtNumber(con.reduce((s, r) => s + (Number(r.TongSLCai) || 0), 0))}</td>
        <td class="num">${fmtTien(con.reduce((s, r) => s + (Number(r.TongTien) || 0), 0))}</td>
        <td colspan="2"></td>
      </tr></tfoot></table></div>`;

    wireTableSearch(hop, 'nkTim', { infoId: 'nkTimInfo' });   // v9.01
    hop.querySelectorAll('.act-view').forEach(b => b.onclick = (e) => { e.preventDefault(); xemPhieu(b.dataset.id); });
    hop.querySelectorAll('.nk-sua').forEach(b => b.onclick = () => openForm(b.dataset.id));
    hop.querySelectorAll('.nk-huy').forEach(b => b.onclick = async () => {
      if (!confirm('Hủy phiếu nhập kho này? Số lượng đã nhập sẽ bị trừ lại khỏi tồn kho.')) return;
      const kq = await apiPut(`/api/nhapkho/phieu/${b.dataset.id}/huy`, {});
      toast(kq.message || 'Đã hủy.', kq.success ? 'success' : 'error');
      if (kq.success) taiBang();
    });
    hop.querySelectorAll('.nk-xoa').forEach(b => b.onclick = async () => {
      /* v6.92: nói RÕ là mã hàng cũng bị xóa. Người dùng tưởng chỉ xóa phiếu rồi mất luôn mã hàng
         trong danh mục là chuyện không thể hoàn tác — phải cảnh báo trước khi bấm, không phải báo sau. */
      /* v9.15: đổi câu theo luật mới của backend — không còn "mã đã xuất bán là khóa" nữa;
         chỉ chặn khi xóa xong tồn (mã, màu) bị ÂM. Câu cũ để lại là người dùng tưởng vẫn luật cũ. */
      if (!confirm('XÓA HẲN phiếu nhập kho này? Không khôi phục được.\n\n'
        + 'Mã hàng trên phiếu cũng bị XÓA KHỎI DANH MỤC nếu chưa phát sinh gì khác.\n'
        + 'Nếu xóa xong mà tồn của mã/màu nào bị ÂM (đã bán/xuất vượt phần nhập còn lại) thì máy sẽ chặn và nói rõ.')) return;
      /* ⚠️ try/catch: apiDelete NÉM LỖI khi máy chủ trả 4xx (vd câu chặn tồn âm),
         không trả {success:false}. Thiếu chỗ này là handler văng, người dùng bấm Xóa không thấy gì. */
      try {
        const kq = await apiDelete(`/api/nhapkho/phieu/${b.dataset.id}`);
        toast(kq.message || 'Đã xóa.', kq.success ? 'success' : 'error');
        if (kq.success) { dm = (await apiGet('/api/nhapkho/danhmuc')).data; await taiBang(); }
      } catch (err) {
        // Câu chặn có nhiều dòng (liệt kê số phiếu bán hàng) -> hiện alert để đọc được hết.
        const m = err.message || 'Lỗi khi xóa phiếu.';
        if (m.indexOf('\n') >= 0) alert(m); else toast(m, 'error');
      }
    });
    hop.querySelectorAll('.nk-tao-the').forEach(b => b.onclick = () => sangTaoTheKho(b.dataset.id));
    // v6.66.1: bấm cả dòng cũng mở chi tiết (dùng chung hàm ở common.js)
    if (typeof ganBamDongXemChiTiet === 'function') ganBamDongXemChiTiet(hop);
  }

  /* ================================================================================================
     FORM LẬP / SỬA PHIẾU — kẻ bảng
     ================================================================================================ */
  let dongForm = [];   // các dòng hàng đang nhập trên form

  async function openForm(id) {
    const sua = id ? (await apiGet('/api/nhapkho/phieu/' + id)).data : null;
    /* v6.89: danh sách lệnh SX đã BỎ các lệnh đã gán vào phiếu khác. Mở form SỬA thì phải nạp lại
       kèm ?phieuNKID để lệnh của CHÍNH phiếu này còn trong danh sách — không thì ô lệnh SX rỗng, bấm
       Lưu là mất liên kết mà không báo gì. */
    /* Nạp lại CẢ KHI tạo mới: nếu chỉ nạp khi Sửa thì mở Sửa rồi bấm Hủy sẽ để lại danh sách đã lọc
       theo phiếu đó, và lần "+ Lập phiếu" tiếp theo lại thấy lệnh SX đã gán = gán trùng được. */
    dm = (await apiGet('/api/nhapkho/danhmuc' + (id ? '?phieuNKID=' + id : ''))).data;
    const h = sua ? sua.header : null;
    /* v7.85: phiếu đang SỬA có mã nào bị ẩn khỏi Thẻ kho không? MỌI dòng đều ẩn thì coi như phiếu
       này đã bỏ tích — bỏ tích ô cho khớp. Còn một dòng đang hiện thì vẫn để tích, kẻo lưu một cái
       là ẩn luôn cả mã đang dùng bình thường. */
    const dsAn = sua ? (sua.chiTiet || []).filter(x => x.MaHangID) : [];
    const dangAnTheKho = !!(dsAn.length && dsAn.every(x => Number(x.AnTheKho) === 1));
    const soPhieu = h ? h.SoPhieu : ((await apiGet('/api/nhapkho/next-sophieu')).data || '');
    const homNay = homNayISO();
    /* v7.87: trạng thái ô tích "Nhập bổ sung". Mở form là LUÔN bắt đầu ở trạng thái mặc định (không
       kể lệnh đã nhập) — nhớ lựa chọn của lần trước thì lần lập phiếu sau vô tình thấy cả lệnh đã
       nhập mà không để ý, đúng cái mà v6.89 đã chặn. */
    let keDaNhap = false;
    /* v11.74 (Nguyen 30/12: "phiếu nhập thêm cột sl kho nhập ở từng mầu, lấy số liệu từ công đoạn kho nhập để đối chiếu"):
       doiChieu.khoNhap[MauSacID] = lũy kế công đoạn Kho nhập của lệnh (CÁI, cùng số form Ghi tiến độ);
       doiChieu.phieuKhac[MauSacID] = { SLCai } các phiếu KHÁC chưa huỷ của lệnh. Sửa phiếu: máy chủ trả sẵn; lập mới: nạp khi
       chọn lệnh (apLenhVaoDong). null = không vẽ cột (phiếu NCC / máy chủ cũ). */
    let doiChieu = (sua && sua.doiChieu) ? sua.doiChieu : null;
    /* Dòng này quy CÁI theo đúng nghĩa QUY_VE_CAI của máy chủ: chọn ĐVT quy đổi (Ri) ⇒ × tỷ lệ, chọn ĐVT chính ⇒ giữ nguyên. */
    function caiCuaDong(d) {
      const c = (x) => String(x == null ? '' : x).trim().toLowerCase();
      const sl = Number(d.soLuong) || 0;
      return d.donViQuyDoi && c(d.donVi) === c(d.donViQuyDoi) ? sl * (Number(d.loaiRi) || 1) : sl;
    }
    /* v11.77 (Nguyen 31/12): mối nối màu thành phẩm ↔ màu vải khai ở Tem nhãn › Thông tin sản phẩm › 🎨 Màu. v11.78 ("1 mầu có thể nối
       được 2 hoặc 3 mầu vải cắt"): đơn vị so là NHÓM (máy chủ gom: doiChieu.nhomTP[màu thành phẩm] → nhóm; nhomDs = { id, ten, knTong }).
       Không đoán theo tên (§5). */
    function nhomCua(mauSacId) {
      if (!doiChieu || !mauSacId) return null;
      const n = (doiChieu.nhomTP || {})[mauSacId] || null;
      return n ? ((doiChieu.nhomDs || []).find(x => x.id === n) || null) : null;
    }
    function oDoiChieuHtml(d) {
      if (!doiChieu || !d.mauSacId) return '<span style="color:#bbb;">—</span>';
      const nh = nhomCua(d.mauSacId);
      const kn = nh && nh.knTong != null ? nh.knTong : null;
      /* v11.76: Kho nhập ghi theo màu VẢI (Cắt), phiếu dùng màu THÀNH PHẨM — chỉ nói đúng tình trạng, chỉ xuống dòng tóm tắt.
         Chữ "chưa ghi Kho nhập" chỉ khi lệnh thật sự chưa ghi. v11.77: chưa nối thì chỉ chỗ nối. */
      if (kn == null) return (doiChieu.khoNhapDs && doiChieu.khoNhapDs.length)
        ? (nh == null
          ? '<span style="color:#8a6d3b;" title="Kho nhập ghi theo màu VẢI ở công đoạn Cắt; phiếu dùng màu THÀNH PHẨM. Nối hai màu ở Tem nhãn › Thông tin sản phẩm › 🎨 Màu (ô Màu vải) là so được theo dòng">— chưa nối màu vải, xem tóm tắt —</span>'
          : '<span style="color:#8a6d3b;" title="Đã nối màu vải nhưng Kho nhập chưa ghi màu vải đó">— Kho nhập chưa ghi màu vải này —</span>')
        : '<span style="color:#bbb;" title="Lệnh chưa ghi công đoạn Kho nhập ở Ghi tiến độ">— lệnh chưa ghi Kho nhập —</span>';
      /* Gộp MỌI dòng cùng nhóm (màu thành phẩm cắt từ 2–3 màu vải) rồi so với Kho nhập của nhóm. */
      const khac = Number((doiChieu.phieuKhacTheoNhom || {})[nh.id]) || 0;
      const cungNhom = dongForm.filter(x => x.mauSacId && nhomCua(x.mauSacId) === nh);
      const dongNay = cungNhom.reduce((s, x) => s + caiCuaDong(x), 0);
      const con = kn - khac - dongNay;
      const mau = con < 0 ? '#c0392b' : (con > 0 ? '#e37400' : '#137333');
      const tenNhom = nh.ten && (nh.vai.length > 1 || Number(nh.vai[0]) !== Number(d.mauSacId)) ? nh.ten : '';
      return `<b>${fmtNumber(kn)}</b> cái${tenNhom ? ` <span style="color:#5f6368;">(${escapeHtml(tenNhom)})</span>` : ''}`
        + `<div style="color:#5f6368;">phiếu khác ${fmtNumber(khac)} · ${cungNhom.length > 1 ? cungNhom.length + ' dòng cùng nhóm màu vải' : 'dòng này'} ≈ ${fmtNumber(dongNay)}</div>`
        + `<div style="color:${mau};font-weight:600;">${con < 0 ? 'THỪA ' + fmtNumber(-con) : (con > 0 ? 'còn ' + fmtNumber(con) : 'đủ')}</div>`;
    }

    dongForm = sua ? sua.chiTiet.map((r, i) => ({
      idx: i, maHangId: r.MaHangID, maHang: r.MaHang, tenHang: r.TenHang, mauSacId: r.MauSacID,
      tenMau: r.TenMau, soLuong: r.SoLuong, donVi: r.DonVi, donGia: r.DonGia, ghiChu: r.GhiChu,
      loaiRi: r.LoaiRi, donViCoBan: r.DonViCoBan, donViQuyDoi: r.DonViQuyDoi,
      // v6.98: điền sẵn thông tin cấp mã hàng để dòng khai sửa được ngay khi Sửa phiếu
      giaBan: r.GiaBan, nhomSanPhamId: r.NhomSanPhamID,
      theKhoDanhMucId: r.TheKhoDanhMucID, maBarcode: r.MaBarcode,
      tenHoaDon: r.TenHoaDon || '',   // v7.46
      /* v9.03: ẢNH ĐANG LƯU trong thẻ kho (backend trả AnhMauDangLuu / AnhDaiDienDangLuu).
         Trước đây mở Sửa phiếu là ô ảnh LUÔN trống dù thẻ kho đã có ảnh — người dùng tưởng mất ảnh,
         tải lên lại, file cũ thành mồ côi. Điền sẵn ở đây nên nhìn là biết đã có hay chưa; không
         đụng vào thì gửi lên nguyên giá trị cũ (backend ISNULL giữ nguyên, không ghi đè gì). */
      anhMau: r.AnhMauDangLuu || null, anhDaiDien: r.AnhDaiDienDangLuu || null
    })) : [{ idx: 0 }];

    const modal = openModal(`
      <div class="modal-head"><h3>${sua ? 'Sửa' : 'Lập'} phiếu nhập kho hàng hóa</h3></div>
      <div class="modal-body">
        ${/* 🔴 v9.89 (Nguyen 23/11, theo giao diện KiotViet): BỐ CỤC 2 CỘT — dòng hàng bên TRÁI,
             thông tin phiếu (số phiếu, ngày, loại nhập, nguồn, hoá đơn, ghi chú) + tổng tiền dồn
             sang CỘT PHẢI, y chỗ KiotViet đặt. Hai nút Hủy/Lưu GIỮ NGUYÊN ở .modal-foot.

             Chỉ BỌC THÊM div và xếp lại bảng đầu phiếu từ 4 cột (th/td/th/td) xuống 2 cột cho vừa
             bề ngang — KHÔNG đổi một id/class/hàm/payload nào: màn này có 13 bộ tự kiểm bám vào
             (#nkfLoai, #nkfONguon, #nkfBang, #nkfTong, loaiNhap/nccId...). apLoai(), veDong(),
             tinhTong() không phải sửa một dòng. Luật CSS ở style.css mục v9.89 (.phieu-2cot). */''}
        <div class="phieu-2cot">
        <div class="p2-trai">
        <div class="phieu-thanh-muc">
          <b>Dòng hàng nhập kho</b>
          <div style="flex:1"></div>
          ${/* v6.96: LƯU PHIẾU LÀ TẠO XONG THẺ KHO. Phiếu đã khai đủ mã + màu + ảnh, nên không phải
               sang màn khác khai lại. Vẫn để tích được bỏ, cho ai chỉ muốn ghi nhận nhập kho. */''}
          ${/* v7.02: tô ĐỎ cho nổi — đây là ô quyết định có tạo thẻ kho hay không, bỏ tích mà không
               để ý thì lưu xong lại phải bấm "Tạo thẻ kho" thủ công. */''}
          <label style="display:flex;gap:5px;align-items:center;font-size:13px;white-space:nowrap;color:#c62828;font-weight:600;"
                 title="Tạo dòng màu + ghi ảnh vào Thẻ kho hàng hóa. KHÔNG ghi số lượng — tồn kho lấy từ chính phiếu này.">
            ${/* v7.85: mở form SỬA thì ô tích phải theo ĐÚNG trạng thái hiện tại. Trước đây luôn
                 `checked` cứng, nên mở lại một phiếu đang bị ẩn rồi bấm Lưu là mã hiện lại trong
                 Thẻ kho mà người dùng không hề bấm gì — thay đổi im lặng, khó lần ra.
                 Bỏ tích = ẩn mã khỏi danh sách Thẻ kho (mã hàng + tồn kho giữ nguyên). */''}
            <input type="checkbox" id="nkfTaoThe" ${dangAnTheKho ? '' : 'checked'}> Tạo thẻ kho luôn khi lưu
          </label>
        </div>
        ${/* v7.86: DANH MỤC ÁP CHO CẢ PHIẾU. Một phiếu nhập thường toàn hàng cùng một danh mục, mà
             mỗi mã mới lại phải chọn lại ở dòng khai của nó — chọn sót một dòng là mã đó rơi ra
             ngoài danh mục, không ai để ý cho tới lúc mở catalogue.
             ⚠️ CHỈ áp cho MÃ MỚI. Mã đã có trong danh mục thì thông tin cấp mã hàng sửa ở
             Danh mục → Hàng hóa (quy tắc v6.99) — áp bừa ở đây là lưu phiếu một cái đổi luôn danh
             mục của hàng đang bán. Vẫn đổi lại được từng dòng ở ô "Danh mục thẻ kho" của dòng khai. */''}
        <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 6px;">
          <label style="font-size:13px;white-space:nowrap;">Danh mục thẻ kho cho <b>mã mới</b>:</label>
          <select id="nkfDmChung" style="min-width:200px;">
            <option value="">— chọn để áp cho cả phiếu —</option>
            ${(dm.theKho || []).map(x => `<option value="${x.TheKhoDanhMucID}">${escapeHtml(x.TenTheKho)}</option>`).join('')}
          </select>
          <span class="empty-hint" style="padding:0;">Chọn một lần, áp cho mọi mã mới của phiếu.
            Mã <b>đã có</b> trong danh mục không bị đổi. Muốn khác nhau thì sửa lại ở từng dòng khai.</span>
        </div>
        <div class="empty-hint" style="margin:0 0 6px;">
          Mã <b>chưa có</b> trong danh mục → gõ vào rồi khai <b>Tên hàng + ĐVT chính + ĐVT quy đổi +
          tỷ lệ</b> ở dòng phụ; lưu phiếu là <b>sinh mã luôn</b>, xuất/bán được ngay.
          Ảnh, giá bán, màu bổ sung sau bằng nút <b>Mở thẻ kho</b>.
        </div>
        ${/* v10.07: bỏ max-height 340px ghim cứng — chiều cao bảng do style.css quyết (#nkfBang),
             cửa sổ rộng hết màn thì bảng ăn phần dọc còn dư. Không ghi inline để CSS ghi đè được. */''}
        <div id="nkfBang" class="table-wrap"></div>
        </div>

        ${/* ===== CỘT PHẢI: thông tin phiếu + tổng tiền (KiotViet để y chỗ này) ===== */''}
        <aside class="p2-phai">
          <table class="phieu-form">
            <tr><th>Số phiếu</th><td><input type="text" value="${escapeHtml(soPhieu)}" readonly style="font-weight:700;"></td></tr>
            <tr><th>Ngày nhập <span class="bat-buoc">*</span></th>
              <td><input type="date" id="nkfNgay" value="${h ? String(h.NgayNhap).slice(0, 10) : homNay}"></td></tr>
            <tr><th>Loại nhập <span class="bat-buoc">*</span></th>
              <td><select id="nkfLoai">
                <option value="NhaCungCap"${h && h.LoaiNhap === 'NhaCungCap' ? ' selected' : ''}>Từ nhà cung cấp (có công nợ)</option>
                <option value="SanXuat"${h && h.LoaiNhap === 'SanXuat' ? ' selected' : ''}>Từ sản xuất (không công nợ)</option>
                ${/* v9.66: tồn đầu kỳ / nhập khác — có đơn giá (giá vốn) nhưng KHÔNG NCC, KHÔNG công nợ. */''}
                <option value="TonDauKy"${h && h.LoaiNhap === 'TonDauKy' ? ' selected' : ''}>Tồn đầu kỳ / nhập khác (có giá vốn, không công nợ)</option>
              </select></td></tr>
            ${/* v6.80: chỉ vẽ ĐÚNG MỘT ô nguồn. Bản trước nhét cả 2 select rồi ẩn bớt bằng display:none
                 — ô ẩn vẫn chiếm chỗ trong luồng của ô cha nên nhìn như thừa một dòng trống.
                 v9.89: hai ô này GIỮ NGUYÊN id — apLoai() vẫn ghi vào đúng chúng, không sửa gì. */''}
            <tr><th id="nkfNhanNguon"></th><td id="nkfONguon"></td></tr>
            <tr><th>Số hóa đơn</th><td><input type="text" id="nkfSoHD" value="${escapeHtml(h ? (h.SoHoaDon || '') : '')}"></td></tr>
            <tr><th>Ngày hóa đơn</th><td><input type="date" id="nkfNgayHD" value="${h && h.NgayHoaDon ? String(h.NgayHoaDon).slice(0, 10) : ''}"></td></tr>
            <tr><th>Ghi chú</th><td><input type="text" id="nkfGhiChu" value="${escapeHtml(h ? (h.GhiChu || '') : '')}"></td></tr>
          </table>
          <div id="nkfTong" style="margin-top:4px;text-align:right;font-weight:700;"></div>
        </aside>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn secondary" id="nkfHuy">Hủy</button>
        <button class="btn" id="nkfLuu">${sua ? 'Lưu thay đổi & tính lại tồn kho' : 'Lưu phiếu & cộng tồn kho'}</button>
      </div>`, { rong: true });
    /* v10.07 (Nguyen 24/11: "Phiếu nhập hàng hóa cũng cho kích thước bằng phiếu bán hàng"): dùng lại
       ĐÚNG class bh-rong của phiếu bán hàng (v10.04/v10.05) trên BACKDROP — bề ngang 100vw − 16px, đệm
       8px, bảng dòng hàng ăn phần dọc còn dư (style.css #nkfBang). Không đặt class mới để hai phiếu không
       bao giờ lệch kích thước nhau. Bố cục 2 cột thường (tự về 1 cột khi hẹp) GIỮ NGUYÊN. */
    modal.classList.add('bh-rong');

    const $ = (s) => modal.querySelector(s);
    // Nhớ lựa chọn nguồn để đổi qua đổi lại loại nhập không mất cái đã chọn.
    let nhoNcc = h ? (h.NCC_ID || '') : '';
    let nhoDon = h ? (h.DonHangID || '') : '';

    /* Đổi loại nhập thì đổi luôn ô nguồn. Ẩn/hiện chứ không xóa khỏi DOM — để sửa phiếu chọn nhầm
       loại rồi chọn lại vẫn còn nguyên lựa chọn cũ. */
    function apLoai() {
      const sx = $('#nkfLoai').value === 'SanXuat';
      const tdk = $('#nkfLoai').value === 'TonDauKy';   // v9.66
      if (tdk) {
        $('#nkfNhanNguon').innerHTML = 'Nguồn';
        $('#nkfONguon').innerHTML = '<div class="empty-hint" style="padding:4px 0;">Không gắn nhà cung cấp, không gắn lệnh SX — số tiền <b>không vào công nợ</b>. Đơn giá nhập = giá vốn để tính lãi (bình quân với các phiếu NCC). Mã hàng mới sinh từ phiếu này được đặt <b>Nguồn hàng = Đặt ngoài</b>; hàng tự may thì sửa lại ở Danh mục → Hàng hóa.</div>';
        veDong();
        return;
      }
      $('#nkfNhanNguon').innerHTML = sx
        ? 'Lệnh sản xuất <span class="bat-buoc">*</span>'
        : 'Nhà cung cấp <span class="bat-buoc">*</span>';
      /* Dựng lại ô nguồn theo loại. Giữ lại lựa chọn cũ nếu người dùng đổi loại rồi đổi về:
         `nhoNcc`/`nhoDon` nhớ giá trị trước đó. */
      /* v9.09: lệnh SX Ở LẠI trong ô chọn cho tới khi NHẬP XONG (lệnh Hoàn thành + đã lập phiếu đủ
         số luỹ kế công đoạn Kho nhập), thay vì biến mất ngay sau phiếu đầu tiên như v6.89–v9.08.
         Nhập theo nhiều đợt giờ không phải tích gì cả. Ô tích "Nhập bổ sung" đổi nghĩa: nay chỉ để
         lôi lại những lệnh ĐÃ NHẬP XONG (sửa/xem lại), không còn là đường sống của việc nhập đợt 2. */
      const nhan = (d2) => {
        const can = Number(d2.CanNhapCai) || 0, da = Number(d2.DaNhapCai) || 0;
        const thieu = Number(d2.ConThieuCai) || 0;
        if (Number(d2.NhapXong)) return '  ✓ đã nhập xong' + (d2.SoPhieuGanNhat ? ' (' + d2.SoPhieuGanNhat + ')' : '');
        if (!Number(d2.SoPhieuDaNhap)) return '';
        /* Đã có phiếu mà vẫn hiện ⇒ PHẢI nói ra vì sao, không thì người dùng tưởng lệnh nhập trùng.
           Lệnh cũ không có luỹ kế KN (can = 0) thì không bịa ra con số "còn thiếu". */
        return '  ⚠️ đã nhập ' + d2.SoPhieuDaNhap + ' phiếu'
             + (can > 0 ? ' · ' + da + '/' + can + ' cái' + (thieu > 0 ? ' · còn thiếu ' + thieu : '') : '')
             + (d2.SoPhieuGanNhat ? ' (' + d2.SoPhieuGanNhat + ')' : '');
      };
      $('#nkfONguon').innerHTML = sx
        /* v8.47: điều kiện hiện lệnh đã NỚI ra — lệnh chỉ cần ghi nhận ít nhất 1 lần ở công đoạn
           Kho nhập là chọn được, không phải đợi trạng thái "Hoàn thành". Nhãn dưới đây sửa theo,
           nếu không người dùng nhìn thấy lệnh đang sản xuất trong ô "đã hoàn thành" rồi tưởng lỗi. */
        ? `<select id="nkfDon" style="width:100%;"><option value="">-- Chọn lệnh SX đã ghi nhận Kho nhập --</option>
             ${(dm.donHang || []).map(d2 => `<option value="${d2.DonHangID}">${escapeHtml(d2.MaDH)}${d2.TenSanPham ? ' — ' + escapeHtml(d2.TenSanPham) : ''}${escapeHtml(nhan(d2))}</option>`).join('')}
           </select>
           <label style="display:flex;gap:5px;align-items:center;font-size:12px;margin-top:4px;white-space:nowrap;">
             <input type="checkbox" id="nkfKeDaNhap" ${keDaNhap ? 'checked' : ''}> Hiện cả lệnh SX đã nhập xong
           </label>
           <div class="empty-hint" style="margin-top:2px;">${(dm.donHang || []).length
               ? 'Lệnh nhập nhiều đợt vẫn ở lại danh sách cho tới khi lệnh Hoàn thành và nhập đủ số.'
               : (keDaNhap ? 'Chưa có lệnh SX nào ghi nhận công đoạn Kho nhập.' : 'Mọi lệnh SX đều đã nhập xong — tích ô trên để chọn lại lệnh đã nhập xong.')}</div>`
        : `<select id="nkfNcc" style="width:100%;"><option value="">-- Chọn nhà cung cấp --</option>
             ${opt(dm.ncc, 'NCC_ID', 'TenNCC', '')}</select>`;
      const oN = $('#nkfNcc'), oD = $('#nkfDon');
      if (oN) { oN.value = nhoNcc || ''; oN.onchange = () => { nhoNcc = oN.value; }; }
      /* v10.44 (Nguyen 1/12: "gắn với lệnh sẽ tự nhảy tên SP, mã SP và ảnh sang theo màu, không phải tìm ảnh tải lên
         nữa; nếu thẻ kho chưa có mã vẫn tạo mã mới như luồng cũ"): chọn lệnh ⇒ GET /donhang/:id/goiy ⇒ mỗi màu của lệnh
         một dòng: mã = MaSanPham (đặt ở Đơn giá công đoạn may), tên = tên trên tem, ảnh màu + ảnh đại diện từ lệnh,
         SỐ LƯỢNG ĐỂ TRỐNG (Nguyen chọn: người nhập tự gõ). Chỉ khi LẬP MỚI; đang có dòng đã gõ thì hỏi trước. Mã chưa
         có thẻ kho ⇒ dòng khai (ĐVT/tỷ lệ) mở như cũ, lưu phiếu sinh mã như cũ. */
      if (oD) { oD.value = nhoDon || ''; oD.onchange = () => { nhoDon = oD.value; if (!sua) apLenhVaoDong(oD.value).catch(e => toast(e.message, 'error')); }; }
      const oKe = $('#nkfKeDaNhap');
      if (oKe) oKe.onchange = async () => {
        keDaNhap = oKe.checked;
        /* Nạp LẠI đúng route danh mục cũ, chỉ thêm tham số — một nghiệp vụ một luồng, không viết
           endpoint thứ hai chỉ để lấy thêm mấy lệnh. */
        try {
          dm = (await apiGet('/api/nhapkho/danhmuc'
            + (id ? '?phieuNKID=' + id : '?x=1') + (keDaNhap ? '&keCaDaNhap=1' : ''))).data;
        } catch (e) { toast('Không nạp lại được danh sách lệnh SX: ' + e.message, 'error'); return; }
        apLoai();
      };
      veDong();   // vẽ lại để ẩn/hiện cột Đơn giá
    }
    $('#nkfLoai').onchange = apLoai;
    $('#nkfHuy').onclick = () => closeModal();

    /* v7.86: DANH MỤC ÁP CHO CẢ PHIẾU (chỉ mã MỚI — xem ghi chú ở chỗ dựng ô).
       Nhớ lại lựa chọn để dòng thêm sau cũng theo, nhưng CHỈ ĐIỀN KHI Ô CÒN TRỐNG: người dùng đã
       chỉnh riêng một dòng thì lần vẽ sau không được ghi đè lại. */
    let dmChungPhieu = '';
    const apDmChoMaMoi = (ghiDe) => {
      if (!ghiDe && !dmChungPhieu) return;            // chưa chọn gì thì đừng đụng vào dòng nào
      dongForm.forEach(d => {
        if (d.maHangId) return;                       // mã ĐÃ CÓ -> không đụng
        if (!ghiDe && d.theKhoDanhMucId) return;      // dòng đã chọn riêng -> giữ nguyên
        d.theKhoDanhMucId = dmChungPhieu || null;
      });
    };
    const oDmChung = $('#nkfDmChung');
    if (oDmChung) oDmChung.onchange = () => {
      dmChungPhieu = oDmChung.value || '';
      apDmChoMaMoi(true);      // bấm chọn là một hành động rõ ràng -> ghi đè cả các dòng đã chọn
      veDong();
      const n = dongForm.filter(d => !d.maHangId).length;
      toast(dmChungPhieu ? `Đã áp danh mục cho ${n} dòng mã mới.` : 'Đã bỏ danh mục ở các dòng mã mới.', 'success');
    };

    const themDong = () => {
      /* v6.97: dòng mới THỪA HƯỞNG mã hàng của dòng cuối — nhập nhiều màu của cùng một mã là việc hay
         làm nhất ở đây, nên chỉ cần đổi Màu + Số lượng. KHÔNG copy màu / số lượng / ảnh màu: đó là
         phần riêng của từng dòng, copy sang là dễ lưu trùng màu mà không để ý. */
      const cuoi = dongForm[dongForm.length - 1] || {};
      dongForm.push({
        idx: Math.max(0, ...dongForm.map(d => d.idx)) + 1,
        maHangId: cuoi.maHangId || null, maHang: cuoi.maHang || '', tenHang: cuoi.tenHang || '',
        donViCoBan: cuoi.donViCoBan, donViQuyDoi: cuoi.donViQuyDoi, loaiRi: cuoi.loaiRi,
        donVi: cuoi.donVi, anhDaiDien: cuoi.anhDaiDien || null,
        giaBan: cuoi.giaBan, nhomSanPhamId: cuoi.nhomSanPhamId,
        theKhoDanhMucId: cuoi.theKhoDanhMucId, maBarcode: cuoi.maBarcode,
        tenHoaDon: cuoi.tenHoaDon || ''   // v7.46
      });
      veDong();
    };

    /* v10.44: điền dòng hàng theo LỆNH vừa chọn (xem ghi chú ở oD.onchange). Hàm khai báo (hoisted) — gọi lúc bấm,
       khi mọi const bên dưới (dvGoiY, veDong…) đã có. */
    let dongTuLenh = null;   // DonHangID mà các dòng hiện tại được điền từ
    async function apLenhVaoDong(donHangId) {
      if (!donHangId) return;
      const coGoTay = dongForm.some(d => Number(d.soLuong) > 0 || (dongTuLenh === null && d.maHang && String(d.maHang).trim()));
      if (coGoTay && !confirm('Thay các dòng đang nhập bằng dòng theo lệnh vừa chọn (mỗi màu một dòng, số lượng để trống)?')) return;
      const g = (await apiGet('/api/nhapkho/donhang/' + encodeURIComponent(donHangId) + '/goiy')).data || {};
      doiChieu = g.doiChieu || null;   // v11.74: số đối chiếu theo màu của lệnh vừa chọn
      const mh = g.maHang ? (dm.hang || []).find(x => String(x.MaHang).toUpperCase() === String(g.maHang).toUpperCase()) : null;
      const goc = {
        maHangId: mh ? mh.MaHangID : null, maHang: g.maHang || '', tenHang: mh ? mh.TenHang : (g.tenHang || ''),
        loaiRi: mh ? mh.LoaiRi : 1, donViCoBan: mh ? mh.DonViCoBan : dvGoiY('Cái'), donViQuyDoi: mh ? mh.DonViQuyDoi : null,
        /* v10.44b: tên viết hóa đơn (VAT). Thứ tự ƯU TIÊN đã do MÁY CHỦ quyết (goiYTheKhoTuLenh: thẻ kho khai rồi thì
           thắng, chưa khai thì lấy của lệnh) — ở đây KHÔNG tự xét lại. ⚠️ `dm.hang` LUÔN có khoá TenHoaDon (route trả
           CAST(NULL…) khi chưa chạy v690) nên `mh.TenHoaDon !== undefined` luôn đúng: xét lại là mã đã có thẻ kho mà
           TenHoaDon còn NULL (đúng ca "làm lại mã cũ") sẽ nuốt mất tên VAT của lệnh — rà chéo 1/12 bắt. */
        tenHoaDon: g.tenHoaDon || (mh ? (mh.TenHoaDon || '') : ''), anhDaiDien: g.anhDaiDien || null
      };
      if (!goc.donViQuyDoi) goc.donViQuyDoi = dvGoiY('Ri', goc.donViCoBan);
      goc.donVi = goc.donViCoBan;
      const mau = Array.isArray(g.mau) ? g.mau : [];
      dongForm = (mau.length ? mau : [{}]).map((c, i) => Object.assign({ idx: i, mauSacId: c.MauSacID || null, tenMau: null, anhMau: c.LinkAnh || null, soLuong: '', ghiChu: '' }, goc));
      dongTuLenh = donHangId;
      apDmChoMaMoi(false);
      veDong();
      const soAnh = mau.filter(c => c.LinkAnh).length;
      if (!g.maHang) toast(`Lệnh ${g.maDH || ''} chưa có Mã sản phẩm (đặt ở Tài liệu KT › Đơn giá công đoạn may) — gõ mã hàng vào dòng đầu, các dòng cùng mã tự theo.`, 'error', 9000);
      else toast(`Đã điền ${dongForm.length} dòng theo lệnh ${g.maDH || ''}: mã ${g.maHang}${g.daCoTheKho ? ' (thẻ kho đã có)' : ' (mã mới — lưu phiếu sẽ tạo thẻ kho)'}, ${mau.length} màu, ${soAnh} ảnh màu. Điền số lượng rồi Lưu.`, 'success', 7000);
    }

    /* v6.93: DANH SÁCH ĐƠN VỊ TÍNH — nguồn duy nhất là DANH MỤC (dm.donVi ← DanhMucDonViTinh).
       Dựng một lần cho cả form, mọi ô ĐVT (số lượng, ĐVT chính, ĐVT quy đổi) đều dùng chung. */
    const dsDVAll = (dm.donVi || []).map(x => x.TenDonVi).filter(Boolean);
    /* Mặc định cho mã MỚI: ưu tiên đơn vị có tên khớp gợi ý NẾU nó thật sự nằm trong danh mục.
       ⚠️ v7.02: KHÔNG được lùi về `dsDVAll[0]` cho ô "ĐVT quy đổi". Danh mục không có "Ri" thì bản cũ
       trả về đúng dòng đầu — thường là chính đơn vị của ô "ĐVT chính" — nên hai ô bằng nhau. Khi đó
       donViChinhLaGop() = true, hệ thống hiểu tồn đang tính theo ĐƠN VỊ GỘP và hiện "100 Cái (= 500
       Cái)" vô nghĩa; đây chính là lý do thẻ kho của mã nhập từ phiếu mất đơn vị quy đổi.
       Nay: ô quy đổi ưu tiên đơn vị được đánh dấu LÀ ĐƠN VỊ GỘP trong danh mục, và luôn KHÁC ô chính. */
    const dvLaGop = (dm.donVi || []).filter(x => x.LaDonViGop === true || x.LaDonViGop === 1)
      .map(x => x.TenDonVi).filter(Boolean);
    const dvGoiY = (ten, tru) => {
      const c = (x) => String(x == null ? '' : x).trim().toLowerCase();
      const khac = (x) => x && c(x) !== c(tru);
      return dsDVAll.find(x => c(x) === c(ten) && khac(x))
          || dvLaGop.find(khac)
          || dsDVAll.find(khac)
          || '';
    };

    /* ================================================================================================
       v6.97 — MÃ MỚI CHỈ KHAI MỘT LẦN.
       Một mã hàng thường nhập NHIỀU MÀU = nhiều dòng. Khai lại Tên hàng / ĐVT / tỷ lệ / ảnh đại diện ở
       từng dòng là làm cùng một việc nhiều lần, và tệ hơn: hai dòng khai lệch nhau thì dòng nào thắng
       phụ thuộc thứ tự xử lý — tồn kho quy đổi sai mà không ai biết.
       => Dòng ĐẦU TIÊN của mỗi mã mới là dòng khai; các dòng sau THỪA HƯỞNG y nguyên.
       ================================================================================================ */
    const chuanMa = (x) => String(x == null ? '' : x).normalize('NFC').trim().toUpperCase();
    /* v6.99: idx của DÒNG KHAI = dòng ĐẦU TIÊN mang MÃ MỚI đó. Mã ĐÃ CÓ trong danh mục thì KHÔNG có
       dòng khai — sửa thông tin mã hàng ở Danh mục → Hàng hóa.
       ⚠️ v6.98 tôi mở dòng khai cho cả mã đã có. Ngoài việc rườm rà, nó còn nguy hiểm: 2 ô ĐVT và tỷ
       lệ luôn có giá trị mặc định, nên chỉ cần lưu phiếu là ĐVT của một mã đang có tồn bị ghi đè —
       tồn kho lập tức bị diễn giải lại sai gấp <tỷ lệ> lần mà không có thông báo nào. */
    function idxKhaiMoi(d) {
      if (d.maHangId || !d.maHang) return null;
      const dau = dongForm.find(x => !x.maHangId && chuanMa(x.maHang) === chuanMa(d.maHang));
      return dau ? dau.idx : null;
    }
    // Giữ tên cũ cho các chỗ đang gọi (đồng bộ / kiểm thiếu) — cùng một định nghĩa.
    const dongKhaiCua = idxKhaiMoi;
    /* Đồng bộ các trường CẤP MÃ HÀNG từ dòng khai sang mọi dòng cùng mã. Gọi TRƯỚC khi vẽ và TRƯỚC
       khi gửi lưu — nhờ vậy payload của mọi dòng cùng mã luôn giống nhau, backend xử lý thứ tự nào
       cũng ra một kết quả. */
    function dongBoMaMoi() {
      dongForm.forEach(d => {
        const idxKhai = dongKhaiCua(d);
        if (idxKhai == null || idxKhai === d.idx) return;
        const g = dongForm.find(x => x.idx === idxKhai);
        if (!g) return;
        d.tenHang = g.tenHang;
        d.donViCoBan = g.donViCoBan;
        d.donViQuyDoi = g.donViQuyDoi;
        d.loaiRi = g.loaiRi;
        d.anhDaiDien = g.anhDaiDien;   // ảnh đại diện là của MÃ HÀNG, không phải của màu
        d.giaBan = g.giaBan;
        d.nhomSanPhamId = g.nhomSanPhamId;
        d.theKhoDanhMucId = g.theKhoDanhMucId;
        d.maBarcode = g.maBarcode;
        d.tenHoaDon = g.tenHoaDon;   // v7.46: tên viết hóa đơn là của MÃ HÀNG, không phải của màu
      });
    }

    /* ================================================================================================
       v9.03 — ĐANG TẢI ẢNH THÌ CHƯA ĐƯỢC LƯU.

       Nguyen 2026-10-25: ảnh có trong thư mục /uploads của máy chủ nhưng thẻ kho / catalogue không
       hiện. Một trong ba nguyên nhân: `onchange` của ô ảnh là **async** — chọn ảnh xong bấm Lưu ngay
       (hoặc mạng chậm, ảnh điện thoại 20 MB nén mất vài giây) là phiếu được gửi đi khi `d.anhMau` còn
       `undefined`. File vẫn lên tới máy chủ (nên thấy trong /uploads) nhưng đường dẫn KHÔNG kịp vào
       payload ⇒ `TheKhoChiTietMau.LinkAnh` rỗng. Không có một dấu hiệu nào trên màn hình.

       Nay: đếm số ảnh đang tải; còn > 0 thì nút Lưu khóa lại và đổi chữ. Đây là cách DUY NHẤT chặn
       được — không thể "đợi" trong handler Lưu vì file có thể còn chưa bắt đầu đọc.
       ================================================================================================ */
    let soAnhDangTai = 0;
    function capNhatNutLuuTheoAnh() {
      const b = $('#nkfLuu');
      if (!b) return;
      if (soAnhDangTai > 0) {
        b.disabled = true;
        b.dataset.chuGoc = b.dataset.chuGoc || b.textContent;
        b.textContent = `⏳ Đang tải ${soAnhDangTai} ảnh...`;
      } else {
        b.disabled = false;
        if (b.dataset.chuGoc) b.textContent = b.dataset.chuGoc;
      }
    }
    function batDauTaiAnh() { soAnhDangTai++; capNhatNutLuuTheoAnh(); }
    function xongTaiAnh() { soAnhDangTai = Math.max(0, soAnhDangTai - 1); capNhatNutLuuTheoAnh(); }

    function veDong() {
      /* v7.86: mã mới GÕ SAU khi đã chọn danh mục chung cũng phải được áp — chạy trước dongBoMaMoi()
         để dòng khai có giá trị rồi mới toả sang các dòng cùng mã. */
      apDmChoMaMoi(false);
      dongBoMaMoi();
      const sx = $('#nkfLoai').value === 'SanXuat';
      $('#nkfBang').innerHTML = `
        ${/* ⚠️ v7.01: PHAI co table-layout:fixed. `.phieu-ke` trong style.css KHONG khai thuoc tinh
             nay, nen truoc do moi `width` tôi đặt ở <th> chỉ là GỢI Ý — trình duyệt dùng thuật toán
             auto và tự giãn cột theo nội dung, đúng lý do "kích thước các ô vẫn như cũ".
             Đặt inline cho RIÊNG bảng này, không sửa .phieu-ke chung để khỏi ảnh hưởng phiếu khác. */''}
        <table class="data-table phieu-ke" style="table-layout:fixed;"><thead><tr>
          ${/* v6.95: TRẢ LẠI cột Màu (v6.80 đã bỏ đi — sai).
               Tồn kho hàng hóa quản theo cặp (mã hàng + MÀU), và MỌI đường xuống dưới đều kiểm tồn
               THEO MÀU: đơn khách đặt, phiếu bán hàng, catalogue công khai. Nhập kho không khai màu
               thì số lượng dồn vào màu kỹ thuật "(Không phân màu)" ⇒ màu thật vĩnh viễn tồn 0 và
               KHÔNG ĐẶT HÀNG ĐƯỢC dù kho có hàng — đúng lỗi "không đủ tồn khả dụng để lên đơn". */''}
          ${/* ⚠️ v7.04: BỀ RỘNG CỘT KHAI BẰNG %, KHÔNG BẰNG px — TỔNG ĐÚNG 100%.
               Bản trước khai px: 46+150+350+130+60+100+90+120+130+150+44 = 1370px, vượt bề rộng modal
               nên bảng sinh thanh cuộn ngang, phải kéo mới thấy hết cột.
               Với table-layout:fixed + width:100%, khai % là bảng LUÔN vừa khung dù màn to hay nhỏ.
               Tên hàng và Ghi chú lấy phần rộng nhất vì nội dung dài nhất; hai bộ % riêng cho 2 loại
               nhập (từ NCC có thêm Đơn giá + Thành tiền). */''}
          <th style="width:${sx ? '4%' : '4%'};">STT</th>
          <th style="width:${sx ? '13%' : '12%'};">Mã hàng</th>
          <th style="width:${sx ? (doiChieu ? '19%' : '30%') : '22%'};">Tên hàng</th>
          <th style="width:${sx ? '13%' : '11%'};">Màu</th>
          ${/* v6.96: ảnh khai LUÔN ở phiếu — lưu phiếu là tạo xong thẻ kho, không phải khai màu lại. */''}
          <th style="width:6%;">Ảnh màu</th>
          <th style="width:${sx ? '9%' : '8%'};">Số lượng</th>
          ${sx && doiChieu ? '<th style="width:11%;" title="Lũy kế công đoạn Kho nhập của lệnh (CÁI), cùng số với form Ghi tiến độ">SL kho nhập<div style="font-weight:400;font-size:11px;">(CÁI, đối chiếu)</div></th>' : ''}
          <th style="width:${sx ? '9%' : '8%'};">ĐVT</th>
          ${sx ? '' : '<th style="width:10%;">Đơn giá</th><th style="width:10%;" class="num">Thành tiền</th>'}
          <th style="width:${sx ? '13%' : '6%'};">Ghi chú</th>
          <th style="width:3%;"></th>
        </tr></thead><tbody>
          ${dongForm.map((d, i) => dongHtml(d, i, sx)).join('')}
        </tbody>
        ${/* v6.98: nút "+ Thêm dòng" NẰM NGAY DƯỚI DÒNG CUỐI. Trước đây nó ở thanh tiêu đề phía trên —
             nhập tới dòng thứ mười phải cuộn ngược lên đầu bảng mới bấm được. */''}
        <tfoot><tr><td colspan="${sx ? (doiChieu ? 10 : 9) : 11}" style="padding:6px;background:#fafbfc;">
          <button type="button" class="btn small secondary" id="nkfThemDong">+ Thêm dòng (kế thừa mã hàng dòng trên)</button>
        </td></tr></tfoot></table>
        ${sx && doiChieu ? '<div id="nkfDoiChieu"></div>' : ''}`;
      ganDong(sx);
      tinhTong(sx);
      capNhatTomTat();
    }
    /* v11.76: dòng tóm tắt đối chiếu cả lệnh (không phụ thuộc hệ màu) — tính lại mỗi lần gõ số lượng. */
    function capNhatTomTat() {
      const o = $('#nkfDoiChieu');
      if (!o) return;
      /* v11.77/v11.78: + theo từng NHÓM màu vải (các dòng đã nối) để tóm tắt so được từng nhóm. */
      const theoNhom = {};
      dongForm.forEach(d => { const nh = nhomCua(d.mauSacId); if (nh) theoNhom[nh.id] = (theoNhom[nh.id] || 0) + caiCuaDong(d); });
      o.innerHTML = tomTatDoiChieuHtml(doiChieu, dongForm.reduce((s, d) => s + caiCuaDong(d), 0), dongForm.some(d => d.mauSacId && nhomCua(d.mauSacId) == null), theoNhom);
    }

    function dongHtml(d, i, sx) {
      /* v6.88: dòng mang mã CHƯA CÓ trong danh mục thì mở thêm MỘT DÒNG PHỤ để khai 2 ĐVT + tỷ lệ.
         Không nhồi 3 ô này thành 3 cột: bảng đã 8–9 cột, thêm nữa là chữ xuống dòng hết.
         ĐVT của mã ĐÃ CÓ chỉ được chọn trong 2 đơn vị của CHÍNH mã đó — chọn đơn vị lạ là tồn kho quy
         đổi sai. Mã mới thì chưa biết 2 đơn vị đó nên lấy cả danh mục ĐVT. */
      const moi = !d.maHangId;
      /* v6.97: chỉ DÒNG KHAI (dòng đầu tiên của mã mới) mới mở dòng phụ; dòng sau thừa hưởng. */
      const idxKhai = dongKhaiCua(d);
      /* v6.99: DÒNG KHAI chỉ cho MÃ MỚI, và chỉ ở dòng đầu tiên của mã đó. Mã đã có / các dòng màu
         tiếp theo: không hiện gì thêm. */
      const laDongKhai = moi && idxKhaiMoi(d) === d.idx;
      const thuaHuong = moi && idxKhaiMoi(d) != null && idxKhaiMoi(d) !== d.idx;
      /* ⚠️ v7.60 — MÃ ĐÃ CÓ TRONG DANH MỤC CŨNG PHẢI TẢI ĐƯỢC ẢNH ĐẠI DIỆN.
         Ô "Ảnh đại diện mã hàng" trước đây nằm TRONG dòng khai, mà dòng khai chỉ hiện cho mã MỚI
         (v6.99). Hệ quả: nhập hàng cho một mã đã có thì trên phiếu KHÔNG có chỗ nào tải ảnh đại diện
         — người dùng tải được mỗi ảnh màu rồi kết luận "ảnh không lên thẻ kho".
         Chỉ mở ĐÚNG Ô ẢNH, KHÔNG mở lại các ô cấp mã hàng khác (ĐVT / tỷ lệ / giá bán): v6.99 chặn
         chúng vì 2 ô ĐVT luôn có giá trị mặc định nên lưu phiếu là ghi đè âm thầm, tồn quy đổi sai
         gấp <tỷ lệ> lần. Ảnh không tham gia phép tính nào, và backend ghi bằng ISNULL nên bỏ trống
         KHÔNG xóa mất ảnh cũ. */
      const dongDauCuaMa = !moi && d.maHangId
        && dongForm.find(x => String(x.maHangId) === String(d.maHangId)) === d;
      /* v6.93: MỌI ô ĐVT ở đây lấy từ DANH MỤC ĐƠN VỊ TÍNH (DanhMucDonViTinh) — không gõ cứng
         'Cái'/'Ri'. Nguyên tắc chung: trường nào đã có danh mục thì phải đọc từ danh mục, để thêm một
         đơn vị trong Danh mục là mọi form thấy ngay.
         ⚠️ Đánh đổi đã biết: danh mục có thể chứa đơn vị KHÔNG thuộc mã hàng đang chọn. Hệ thống chỉ
         biết quy đổi theo ĐVT quy đổi của mã; đơn vị lạ sẽ bị coi như ĐVT CHÍNH (tỷ lệ 1). Nên có
         cảnh báo ngay tại dòng bên dưới thay vì để sai âm thầm. */
      const dsDV = dsDVAll.length ? dsDVAll : [d.donViCoBan, d.donViQuyDoi].filter(Boolean);
      /* ⚠️ LUÔN chèn giá trị ĐANG LƯU vào danh sách nếu danh mục không còn nó (dữ liệu cũ, hoặc ai đó
         xóa dòng trong Danh mục → Đơn vị tính). Thiếu bước này thì <select> không tìm thấy option
         khớp và tự nhảy về dòng đầu — người dùng bấm Lưu là ĐƠN VỊ BỊ ĐỔI ÂM THẦM, kéo theo tồn kho
         quy đổi sai mà không có thông báo nào. Đây là lỗi đã gặp ở các form khác. */
      const optDV = (chon) => {
        /* ⚠️ So khớp và đánh `selected` PHẢI cùng một cách so. Bản đầu tôi dò trùng theo kiểu bỏ
           hoa/thường nhưng lại đánh selected bằng `===` — danh mục ghi "cái" mà dữ liệu ghi "Cái" thì
           không chèn thêm mà cũng không option nào được chọn ⇒ vẫn nhảy về dòng đầu. */
        const c = (x) => String(x == null ? '' : x).trim().toLowerCase();
        const ds = (chon && !dsDV.some(x => c(x) === c(chon))) ? [chon, ...dsDV] : dsDV;
        return ds.map(x => `<option${c(x) === c(chon) ? ' selected' : ''}>${escapeHtml(x)}</option>`).join('');
      };
      // Đơn vị đang chọn có khớp ĐVT chính / quy đổi của mã không? (chỉ xét khi mã đã có trong danh mục)
      const chuanDv = (x) => String(x == null ? '' : x).trim().toLowerCase();
      const dvLech = !moi && d.donVi
        && chuanDv(d.donVi) !== chuanDv(d.donViCoBan) && chuanDv(d.donVi) !== chuanDv(d.donViQuyDoi);
      const soCot = sx ? (doiChieu ? 10 : 9) : 11;   // v6.95 +1 cột Màu, v6.96 +1 cột Ảnh màu, v11.74 +1 cột SL kho nhập (phiếu SX có đối chiếu)
      /* Màu lấy từ DANH MỤC MÀU SẮC. Thêm sẵn lựa chọn "(Không phân màu)" để hàng thật sự không phân
         màu vẫn nhập được — nhưng phải là CHỌN CÓ Ý THỨC, không phải mặc định âm thầm như v6.80. */
      const tenMauHienTai = d.tenMau || (d.mauSacId
        ? (((dm.mauSac || []).find(m => String(m.MauSacID) === String(d.mauSacId)) || {}).TenMau || '') : '');
      const laKhongPhanMau = String(tenMauHienTai || '') === MAU_KHONG_PHAN;
      return `<tr data-idx="${d.idx}">
        <td>${i + 1}</td>
        <td>
          <input type="text" class="nk-ma" list="nkDlMaHang" value="${escapeHtml(d.maHang || '')}" placeholder="Gõ hoặc chọn" style="width:100%;">
          ${d.maHang && laDongKhai
            ? '<div style="font-size:11px;color:#8a6d3b;margin-top:2px;">✨ mã mới — sẽ sinh khi lưu</div>'
            : (thuaHuong
                ? '<div style="font-size:11px;color:#5f6368;margin-top:2px;">↳ dùng mã mới đã khai ở dòng trên</div>'
                : (d.maHangId ? '<div style="font-size:11px;color:#2e7d32;margin-top:2px;">✔ đã có trong danh mục</div>' : ''))}
        </td>
        <td><input type="text" class="nk-ten" value="${escapeHtml(d.tenHang || '')}"
          placeholder="${laDongKhai ? 'BẮT BUỘC khai cho mã mới' : 'tự điền khi chọn mã'}"
          ${thuaHuong ? 'readonly title="Sửa ở dòng đầu tiên của mã này" style="width:100%;background:#f5f6f8;"' : 'style="width:100%;"'}></td>
        ${/* v6.98: MÀU ĐÁNH TAY TỰ DO (input + datalist), giống ô màu ở form thẻ kho. Lưu theo TÊN;
             backend tìm theo tên, chưa có thì tạo màu mới với MaMau = chính tên đó (không sinh mã
             kiểu "DODAM2" nữa — những mã ấy không ai gõ, chỉ làm bẩn danh mục màu). */''}
        <td>
          <input type="text" class="nk-mau" list="nkDlMauSac" autocomplete="off" style="width:100%;"
                 value="${escapeHtml(tenMauHienTai || '')}" placeholder="Gõ tên màu hoặc chọn">
          ${laKhongPhanMau ? `<div style="font-size:11px;color:#c62828;margin-top:2px;">
            ⚠️ Không phân màu ⇒ <b>không đặt/bán được theo màu</b>
          </div>` : ''}
        </td>
        <td style="overflow:hidden;">
          ${/* Ảnh đã có thì hiện thumbnail thay cho ô trống; input file thu về đúng bề rộng cột. */''}
          ${d.anhMau
            ? `<img src="${escapeHtml(anhNho(d.anhMau, 80))}" style="width:26px;height:26px;object-fit:cover;border-radius:4px;vertical-align:middle;" title="Đã có ảnh">`
            : ''}
          ${/* input file co be rong toi thieu tu than no; cot chi 6% nen phai cat padding va chan tran. */''}
          <input type="file" class="nk-anhmau" accept="image/*" style="width:100%;font-size:10px;padding:2px;">
        </td>
        <td><input type="number" class="nk-sl" min="0" step="0.01" value="${d.soLuong != null ? d.soLuong : ''}" style="width:100%;"></td>
        ${sx && doiChieu ? `<td class="nk-kn" style="font-size:12px;">${oDoiChieuHtml(d)}</td>` : ''}
        <td><select class="nk-dv" style="width:100%;">${optDV(d.donVi)}</select>
          ${dvLech ? `<div style="font-size:11px;color:#c62828;margin-top:2px;" title="Hệ thống chỉ quy đổi được theo ĐVT quy đổi của mã hàng">
            ⚠️ ${escapeHtml(d.donVi)} không phải ĐVT của mã này (${escapeHtml(d.donViCoBan || '?')} / ${escapeHtml(d.donViQuyDoi || '?')}) — sẽ tính như ${escapeHtml(d.donViCoBan || 'ĐVT chính')}
          </div>` : ''}</td>
        ${sx ? '' : `<td><input type="number" class="nk-gia" min="0" step="1" value="${d.donGia != null ? d.donGia : ''}" style="width:100%;"></td>
        <td class="num nk-tt">${fmtTien((Number(d.soLuong) || 0) * (Number(d.donGia) || 0))}</td>`}
        <td><input type="text" class="nk-gc" value="${escapeHtml(d.ghiChu || '')}" style="width:100%;"></td>
        <td><button type="button" class="btn small danger nk-bo">✕</button></td>
      </tr>
      ${d.maHang && laDongKhai ? `<tr data-idx="${d.idx}" class="nk-dong-moi" style="background:#fffdf5;">
        <td colspan="${soCot}" style="padding:8px 10px;">
          ${/* v7.01: dùng ĐÚNG bố cục của form Thẻ kho (.form-grid — nhãn trên, ô nhập dưới) thay vì
               nhồi tất cả trên một dòng chữ. Cùng một việc "khai thông tin mã hàng" thì phải nhìn
               giống nhau ở cả hai màn; và grid tự chia bề rộng nên không phải đấu với bảng nữa. */''}
          <div style="font-weight:600;color:#8a6d3b;margin-bottom:6px;">Khai cho mã mới: ${escapeHtml(d.maHang)}</div>
          ${/* v7.02: align-items:START — nhãn của mọi ô đều bắt đầu ở cùng một mép trên.
               Trước dùng `end` (căn đáy): nhãn "Tỷ lệ (1 Ri = ? Cái)" dài, xuống 2 dòng, làm ô Giá bán
               bên cạnh bị đẩy tụt xuống và chữ không thẳng hàng với các ô khác.
               Nhãn tỷ lệ rút về 1 dòng, phần "1 Ri = ? Cái" chuyển xuống dòng gợi ý nhỏ.
               3 ô ĐVT/tỷ lệ chỉ chứa vài ký tự -> max-width 50% cho khỏi thừa nửa ô. */''}
          ${/* ⚠️ v7.03: MỖI Ô PHẢI CÓ class="form-row". `.form-row label` mới được `display:block` để
               nhãn nằm TRÊN ô nhập (style.css dòng 218). Dùng <div> trơn thì <label> là inline nên
               nhãn nằm CẠNH ô — đúng lỗi "tên tỷ lệ / giá bán / barcode chưa lên hàng trên".
               ĐVT chính & quy đổi trước đó nhìn có vẻ đúng chỉ vì select bị đẩy xuống do hết chỗ.
               `margin-bottom:0` vì khoảng cách dòng đã do `gap` của grid lo. */''}
          <div class="form-grid" style="grid-template-columns:repeat(4, 1fr);gap:6px 10px;align-items:start;">
            <div class="form-row" style="margin-bottom:0;"><label>ĐVT chính</label><select class="nk-dvcb" style="max-width:50%;">${optDV(d.donViCoBan)}</select></div>
            <div class="form-row" style="margin-bottom:0;"><label>ĐVT quy đổi</label><select class="nk-dvqd" style="max-width:50%;">${optDV(d.donViQuyDoi)}</select></div>
            <div class="form-row" style="margin-bottom:0;"><label>Tỷ lệ quy đổi</label>
              <input type="number" class="nk-ri" min="1" step="1" value="${d.loaiRi != null ? d.loaiRi : 1}" style="max-width:50%;">
              <div class="empty-hint" style="margin-top:2px;">1 ${escapeHtml(d.donViQuyDoi || 'ĐVT quy đổi')} = ? ${escapeHtml(d.donViCoBan || 'ĐVT chính')}</div></div>
            <div class="form-row" style="margin-bottom:0;"><label>Giá bán</label><input type="number" class="nk-giaban" min="0" step="1" value="${d.giaBan != null ? d.giaBan : ''}" style="max-width:50%;"></div>
            <div class="form-row" style="margin-bottom:0;"><label>Loại hàng</label><select class="nk-nhom"><option value="">--</option>
              ${(dm.nhom || []).map(x => `<option value="${x.NhomSanPhamID}"${String(d.nhomSanPhamId) === String(x.NhomSanPhamID) ? ' selected' : ''}>${escapeHtml(x.TenNhom)}</option>`).join('')}
            </select></div>
            <div class="form-row" style="margin-bottom:0;"><label>Danh mục thẻ kho</label><select class="nk-dmthekho"><option value="">--</option>
              ${(dm.theKho || []).map(x => `<option value="${x.TheKhoDanhMucID}"${String(d.theKhoDanhMucId) === String(x.TheKhoDanhMucID) ? ' selected' : ''}>${escapeHtml(x.TenTheKho)}</option>`).join('')}
            </select></div>
            <div class="form-row" style="margin-bottom:0;"><label>Mã Barcode</label><input type="text" class="nk-barcode" value="${escapeHtml(d.maBarcode || '')}" style="max-width:70%;"></div>
            ${/* v7.46: TÊN VIẾT HÓA ĐƠN khai luôn tại đây, khỏi phải sang Danh mục sửa lại.
                 Để trống = hóa đơn lấy Tên hàng. Ô này KHÔNG dùng để xóa: gõ tay mã đã có thì form
                 không biết tên đang lưu, coi "trống = xóa" là mỗi lần nhập kho lại xóa mất tên đã khai
                 (xóa ở Danh mục → Hàng hóa, form ở đó điền sẵn giá trị cũ). */''}
            <div class="form-row" style="margin-bottom:0;grid-column:span 2;"><label>Tên viết hóa đơn</label>
              <input type="text" class="nk-tenhd" value="${escapeHtml(d.tenHoaDon || '')}"
                     placeholder="Để trống = hóa đơn lấy Tên hàng">
              <div class="empty-hint" style="margin-top:2px;">Tên ghi trên <b>hóa đơn GTGT</b>, không kèm màu.</div></div>
            <div class="form-row" style="margin-bottom:0;"><label>Ảnh đại diện mã hàng</label>
              <div style="display:flex;align-items:center;gap:6px;">
                ${d.anhDaiDien
                  ? `<img class="thumb" src="${escapeHtml(anhNho(d.anhDaiDien, 80))}" style="width:32px;height:32px;object-fit:cover;border-radius:4px;">`
                  : '<span style="width:32px;height:32px;border:1px dashed #dcdfe3;border-radius:4px;display:inline-block;"></span>'}
                <input type="file" class="nk-anhdd" accept="image/*" style="flex:1;max-width:140px;font-size:12px;">
              </div>
            </div>
          </div>
          <div class="empty-hint" style="margin:6px 0 0;">Hàng không quản theo lô/ri thì để tỷ lệ 1. Các dòng màu tiếp theo của mã này tự dùng lại thông tin ở đây.</div>
        </td>
      </tr>` : ''}
      ${/* v7.60: mã ĐÃ CÓ -> dải mỏng chỉ có ô Ảnh đại diện. Dùng CHUNG class .nk-dong-moi để
           ganDong() gắn sự kiện .nk-anhdd sẵn có, không phải nối dây lần hai. */''}
      ${(!laDongKhai && dongDauCuaMa) ? `<tr data-idx="${d.idx}" class="nk-dong-moi" style="background:#f7fbff;">
        <td colspan="${soCot}" style="padding:6px 10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12px;color:#5f6368;">Ảnh đại diện mã <b>${escapeHtml(d.maHang || '')}</b>:</span>
            ${d.anhDaiDien
              ? `<img class="thumb" src="${escapeHtml(anhNho(d.anhDaiDien, 80))}" style="width:32px;height:32px;object-fit:cover;border-radius:4px;">`
              : '<span style="width:32px;height:32px;border:1px dashed #dcdfe3;border-radius:4px;display:inline-block;"></span>'}
            <input type="file" class="nk-anhdd" accept="image/*" style="max-width:170px;font-size:12px;">
            <span class="empty-hint" style="padding:0;">Bỏ trống = giữ nguyên ảnh đang lưu. Chỉ ô này được sửa; ĐVT / tỷ lệ / giá bán của mã đã có sửa ở <b>Danh mục → Hàng hóa</b>.</span>
          </div>
        </td>
      </tr>` : ''}`;
    }

    function ganDong(sx) {
      const lay = (tr) => dongForm.find(x => String(x.idx) === tr.dataset.idx);

      /* v6.88: DÒNG PHỤ (.nk-dong-moi) mang CÙNG data-idx với dòng chính. Phải gắn riêng và phải loại
         nó khỏi vòng lặp dòng chính, không thì tr.querySelector('.nk-ma') trả null -> văng giữa chừng
         và cả bảng mất hết sự kiện (nút bấm không phản ứng, không báo lỗi gì). */
      // Nút "+ Thêm dòng" nằm TRONG bảng nên bị vẽ lại mỗi lần -> phải gắn lại sự kiện ở đây.
      const bThem = $('#nkfThemDong');
      if (bThem) bThem.onclick = themDong;

      $('#nkfBang').querySelectorAll('tr.nk-dong-moi').forEach(tr => {
        const d = lay(tr);
        if (!d) return;
        const oCb = tr.querySelector('.nk-dvcb'), oQd = tr.querySelector('.nk-dvqd'), oRi = tr.querySelector('.nk-ri');
        // Đổi ĐVT thì vẽ lại cả dòng: ô ĐVT của số lượng phải đổi theo 2 đơn vị mới.
        if (oCb) oCb.onchange = () => { d.donViCoBan = oCb.value; d.donVi = oCb.value; veDong(); };
        if (oQd) oQd.onchange = () => { d.donViQuyDoi = oQd.value; veDong(); };
        if (oRi) oRi.oninput = () => { d.loaiRi = oRi.value; };
        const g = (cls) => tr.querySelector(cls);
        if (g('.nk-giaban')) g('.nk-giaban').oninput = (e) => { d.giaBan = e.target.value; };
        if (g('.nk-nhom')) g('.nk-nhom').onchange = (e) => { d.nhomSanPhamId = e.target.value || null; };
        if (g('.nk-dmthekho')) g('.nk-dmthekho').onchange = (e) => { d.theKhoDanhMucId = e.target.value || null; };
        if (g('.nk-barcode')) g('.nk-barcode').oninput = (e) => { d.maBarcode = e.target.value; };
        if (g('.nk-tenhd')) g('.nk-tenhd').oninput = (e) => { d.tenHoaDon = e.target.value; };   // v7.46
        /* Ảnh đại diện của MÃ HÀNG. Tải lên ngay khi chọn file (không đợi bấm Lưu) để nếu upload lỗi
           thì người dùng biết luôn, chứ không phải mất cả phiếu đã gõ. */
        const oAdd = tr.querySelector('.nk-anhdd');
        if (oAdd) oAdd.onchange = async () => {
          const f = oAdd.files[0]; if (!f || !f.size) return;
          batDauTaiAnh();
          try { d.anhDaiDien = await uploadFile(f, (d.maHang || 'mahang') + '_dd'); veDong(); }
          catch (err) { toast('Không tải được ảnh đại diện: ' + err.message, 'error'); }
          finally { xongTaiAnh(); }
        };
      });

      $('#nkfBang').querySelectorAll('tr[data-idx]:not(.nk-dong-moi)').forEach(tr => {
        const d = lay(tr);
        const oMa = tr.querySelector('.nk-ma');
        oMa.onchange = () => {
          d.maHang = oMa.value.trim();
          /* Gõ xong mã: dò trong danh mục để tự điền tên + ĐVT. Không dò ra thì để nguyên cho người
             dùng tự khai và tích "Tạo mã mới" — không tự tích hộ, tránh tạo nhầm mã do gõ sai. */
          const mh = (dm.hang || []).find(x => String(x.MaHang).toUpperCase() === d.maHang.toUpperCase());
          if (mh) {
            d.maHangId = mh.MaHangID; d.tenHang = mh.TenHang; d.loaiRi = mh.LoaiRi;
            d.donViCoBan = mh.DonViCoBan; d.donViQuyDoi = mh.DonViQuyDoi;
            /* v7.46: điền lại tên viết hóa đơn ĐÃ KHAI của mã này. `dm.hang` chưa có trường (bản
               frontend cũ trong cache) thì giữ nguyên chứ không xóa trắng. */
            if (mh.TenHoaDon !== undefined) d.tenHoaDon = mh.TenHoaDon || '';
            /* v7.00: ĐVT của SỐ LƯỢNG cũng NHẢY THEO mã hàng vừa chọn.
               Ô ĐVT chỉ liệt kê 2 đơn vị của mã; nếu `d.donVi` còn giữ đơn vị của mã TRƯỚC ĐÓ (hoặc
               mặc định cũ) thì nó không khớp option nào và <select> âm thầm nhảy về option đầu —
               người dùng tưởng đang nhập theo Ri mà thực ra hệ thống hiểu là Cái. */
            const c = (x) => String(x == null ? '' : x).trim().toLowerCase();
            if (c(d.donVi) !== c(mh.DonViCoBan) && c(d.donVi) !== c(mh.DonViQuyDoi)) {
              d.donVi = mh.DonViCoBan || mh.DonViQuyDoi || '';
            }
          } else {
            /* Không dò ra = mã mới. Mở dòng phụ để khai 2 ĐVT + tỷ lệ, KHÔNG xóa tên hàng người dùng
               đã gõ. Mặc định LẤY TỪ DANH MỤC (dvGoiY), không gõ cứng 'Cái'/'Ri'. */
            d.maHangId = null;
            d.donViCoBan = d.donViCoBan || dvGoiY('Cái');
            // Ô quy đổi phải KHÁC ô chính — truyền ô chính vào để loại trừ.
            d.donViQuyDoi = d.donViQuyDoi || dvGoiY('Ri', d.donViCoBan);
            if (d.loaiRi == null) d.loaiRi = 1;
            if (!d.donVi) d.donVi = d.donViCoBan;
          }
          /* v10.44: dòng điền từ LỆNH chưa có Mã sản phẩm (mã trống) — gõ mã ở một dòng thì các dòng mã-trống còn lại
             (cùng lệnh, chỉ khác màu) nhận cùng mã + thông tin cấp mã; không thì Lưu báo "Dòng hàng chưa có mã hàng". */
          if (dongTuLenh !== null && d.maHang) {
            dongForm.forEach(x => {
              if (x === d || (x.maHang && String(x.maHang).trim())) return;
              x.maHang = d.maHang; x.maHangId = d.maHangId; x.tenHang = x.tenHang || d.tenHang;
              x.loaiRi = d.loaiRi; x.donViCoBan = d.donViCoBan; x.donViQuyDoi = d.donViQuyDoi; x.donVi = x.donVi || d.donVi;
            });
          }
          veDong();
        };
        tr.querySelector('.nk-ten').oninput = (e) => { d.tenHang = e.target.value; };
        const oMau = tr.querySelector('.nk-mau');
        if (oMau) oMau.onchange = () => {
          const ten = String(oMau.value || '').trim();
          /* Gõ đúng tên một màu đã có -> dùng luôn ID của nó (khỏi tạo màu trùng tên). Gõ tên mới ->
             gửi theo TÊN, backend tự tạo. So khớp bỏ hoa/thường + bỏ khoảng trắng thừa. */
          const c = (x) => String(x == null ? '' : x).trim().toLowerCase();
          const co = (dm.mauSac || []).find(m => c(m.TenMau) === c(ten));
          /* 🔴 v9.03: ĐỔI MÀU THÌ BỎ ẢNH MÀU ĐANG GIỮ. Từ v9.03 form Sửa phiếu điền sẵn `anhMau` =
             ảnh ĐANG LƯU của (mã, màu CŨ). Không xóa ở đây thì đổi màu xong bấm Lưu là ảnh của màu cũ
             bị chép sang màu mới — sai ảnh, im lặng. Đổi về đúng màu cũ thì tải lại ảnh, hoặc ảnh cũ
             vẫn còn nguyên trong thẻ kho (backend ISNULL giữ nguyên khi gửi null). */
          const truoc = String(d.mauSacId || d.tenMau || '');
          d.mauSacId = co ? co.MauSacID : null;
          d.tenMau = co ? null : (ten || null);
          if (String(d.mauSacId || d.tenMau || '') !== truoc) d.anhMau = null;
          veDong();   // vẽ lại để bật/tắt dòng cảnh báo "không phân màu"
        };
        tr.querySelector('.nk-sl').oninput = (e) => { d.soLuong = e.target.value; capNhatDong(tr, d, sx); };
        tr.querySelector('.nk-dv').onchange = (e) => { d.donVi = e.target.value; };
        tr.querySelector('.nk-gc').oninput = (e) => { d.ghiChu = e.target.value; };
        // v6.96: ảnh của MÀU trên dòng này -> vào đúng dòng màu của thẻ kho.
        const oAnhMau = tr.querySelector('.nk-anhmau');
        if (oAnhMau) oAnhMau.onchange = async () => {
          const f = oAnhMau.files[0]; if (!f || !f.size) return;
          batDauTaiAnh();
          try {
            d.anhMau = await uploadFile(f, (d.maHang || 'mahang') + '_mau' + (d.mauSacId || d.tenMau || ''));
            veDong();
          } catch (err) { toast('Không tải được ảnh màu: ' + err.message, 'error'); }
          finally { xongTaiAnh(); }
        };
        const oGia = tr.querySelector('.nk-gia');
        if (oGia) oGia.oninput = (e) => { d.donGia = e.target.value; capNhatDong(tr, d, sx); };
        tr.querySelector('.nk-bo').onclick = () => {
          if (dongForm.length <= 1) { toast('Phiếu phải có ít nhất 1 dòng.', 'error'); return; }
          dongForm = dongForm.filter(x => x.idx !== d.idx);
          veDong();
        };
      });
    }

    function capNhatDong(tr, d, sx) {
      if (!sx) {
        const o = tr.querySelector('.nk-tt');
        if (o) o.textContent = fmtTien((Number(d.soLuong) || 0) * (Number(d.donGia) || 0));
      }
      const oKn = tr.querySelector('.nk-kn'); if (oKn) oKn.innerHTML = oDoiChieuHtml(d);   // v11.74: gõ số là đối chiếu lại ngay
      capNhatTomTat();   // v11.76
      tinhTong(sx);
    }

    function tinhTong(sx) {
      const tong = dongForm.reduce((s, d) => s + (Number(d.soLuong) || 0) * (Number(d.donGia) || 0), 0);
      $('#nkfTong').innerHTML = sx
        ? '<span style="color:#5f6368;">Nhập từ sản xuất — không phát sinh công nợ.</span>'
        : `<span style="font-size:16px;color:#c62828;">TỔNG TIỀN PHẢI TRẢ NCC: ${fmtTien(tong)} đ</span>`;
    }

    // Danh sách gợi ý dùng chung cho mọi dòng
    modal.insertAdjacentHTML('beforeend', `
      <datalist id="nkDlMauSac">${(dm.mauSac || []).map(m => `<option value="${escapeHtml(m.TenMau)}"></option>`).join('')}</datalist>
      <datalist id="nkDlMaHang">${(dm.hang || []).map(x => `<option value="${escapeHtml(x.MaHang)}">${escapeHtml(x.TenHang || '')}</option>`).join('')}</datalist>
`);

    apLoai();

    $('#nkfLuu').onclick = async () => {
      /* v9.03: lưới thứ hai cho cái bẫy "ảnh chưa tải xong đã Lưu" — nút đã bị khóa ở
         capNhatNutLuuTheoAnh(), nhưng Enter trong ô nhập / script khác vẫn có thể kích onclick. */
      if (soAnhDangTai > 0) {
        return toast(`Còn ${soAnhDangTai} ảnh đang tải lên — đợi nút Lưu sáng lại rồi bấm, không thì ảnh sẽ KHÔNG vào thẻ kho.`, 'error');
      }
      const sx = $('#nkfLoai').value === 'SanXuat';
      /* v6.97: đồng bộ lại TRƯỚC KHI GỬI. Người dùng có thể sửa ô ở dòng khai rồi bấm Lưu ngay mà
         chưa có lần vẽ lại nào — không gọi ở đây thì các dòng sau vẫn mang giá trị cũ, và mã hàng sẽ
         được tạo theo dòng nào xử lý trước. */
      dongBoMaMoi();
      const dong = dongForm.filter(d => Number(d.soLuong) > 0).map(d => ({
        maHangId: d.maHangId || null, maHang: d.maHang, tenHang: d.tenHang,
        // v6.95: có cột Màu trở lại. tenMau = '(Không phân màu)' khi người dùng CHỌN mục đó.
        mauSacId: d.mauSacId || null, tenMau: d.tenMau || null,
        // v6.96: ảnh gửi kèm để backend tạo luôn thẻ kho (đường dẫn, đã upload xong từ trước)
        anhMau: d.anhMau || null, anhDaiDien: d.anhDaiDien || null,
        soLuong: d.soLuong, donVi: d.donVi, donGia: sx ? 0 : d.donGia,
        loaiRi: d.loaiRi, donViCoBan: d.donViCoBan, donViQuyDoi: d.donViQuyDoi, ghiChu: d.ghiChu,
        /* v6.98: chỉ DÒNG KHAI được sửa thông tin cấp mã hàng — backend dùng cờ này để biết dòng nào
           mới có quyền ghi vào TheKhoHangHoa (các dòng sau chỉ là màu khác của cùng mã). */
        laDongKhai: idxKhaiMoi(d) === d.idx,
        giaBan: d.giaBan, nhomSanPhamId: d.nhomSanPhamId,
        theKhoDanhMucId: d.theKhoDanhMucId, maBarcode: d.maBarcode,
        tenHoaDon: d.tenHoaDon || ''   // v7.46
      }));
      if (!dong.length) return toast('Chưa có dòng nào có số lượng > 0.', 'error');
      const loaiChon = $('#nkfLoai').value;   // v9.66: NhaCungCap | SanXuat | TonDauKy
      if (loaiChon === 'NhaCungCap' && !($('#nkfNcc') && $('#nkfNcc').value)) return toast('Nhập từ nhà cung cấp thì phải chọn nhà cung cấp. Tồn đầu kỳ (không nợ ai) thì chọn loại "Tồn đầu kỳ / nhập khác".', 'error');
      /* v6.88: chặn ngay ở đây cho mã MỚI thiếu thông tin — backend cũng chặn, nhưng báo tại form thì
         người dùng thấy đúng dòng nào thiếu chứ không phải đọc một câu lỗi chung.
         v6.97: chỉ soi MỘT LẦN cho mỗi mã mới (theo dòng khai) — các dòng sau đã thừa hưởng, kể tên
         chúng ra nữa là báo lỗi trùng lặp cùng một mã. */
      const maMoiDaSoi = new Set();
      const thieu = dong.filter(d => !d.maHangId).filter(d => {
        const k = chuanMa(d.maHang);
        if (maMoiDaSoi.has(k)) return false;
        maMoiDaSoi.add(k);
        return !String(d.tenHang || '').trim() || !d.donViCoBan || !d.donViQuyDoi || !(parseInt(d.loaiRi, 10) >= 1);
      });
      if (thieu.length) {
        return toast(`Mã mới ${thieu.map(d => d.maHang).join(', ')} còn thiếu Tên hàng / ĐVT / tỷ lệ quy đổi — khai đủ ở dòng phụ màu vàng.`, 'error');
      }
      /* v7.02: CHẶN cấu hình ĐVT tự mâu thuẫn của mã mới: 2 ĐVT giống nhau mà tỷ lệ > 1.
         Khi 2 ĐVT bằng nhau, hệ thống hiểu ĐVT chính CHÍNH LÀ đơn vị gộp (donViChinhLaGop = true) và
         quy đổi theo chiều NHÂN — ra "100 Cái (= 500 Cái)" vô nghĩa, tồn kho diễn giải sai gấp tỷ lệ
         lần. Phải chặn ở đây kẻo lưu xong mới phát hiện thì mã đã vào danh mục. */
      const c2 = (x) => String(x == null ? '' : x).trim().toLowerCase();
      const dvSai = dong.filter(d => !d.maHangId)
        .filter(d => c2(d.donViCoBan) === c2(d.donViQuyDoi) && (parseInt(d.loaiRi, 10) || 1) > 1);
      if (dvSai.length) {
        return toast(`Mã mới ${dvSai.map(d => d.maHang).join(', ')}: ĐVT chính và ĐVT quy đổi đang GIỐNG NHAU `
          + `("${dvSai[0].donViCoBan}") mà tỷ lệ > 1. Chọn ĐVT quy đổi khác (vd Ri, Tá, Thùng), `
          + 'hoặc để tỷ lệ = 1 nếu hàng không quản theo lô.', 'error');
      }
      /* v6.95: BẮT chọn màu. Để trống thì backend tự dồn vào "(Không phân màu)" — âm thầm, và hậu quả
         chỉ lộ ra lúc đặt hàng ("không đủ tồn khả dụng" dù kho có hàng). Không phân màu thật thì phải
         CHỌN đúng mục đó, để người khai biết mình đang làm gì. */
      const thieuMau = dong.filter(d => !d.mauSacId && !d.tenMau);
      if (thieuMau.length) {
        return toast(`Chưa chọn MÀU cho ${thieuMau.length} dòng (${thieuMau.map(d => d.maHang || '?').join(', ')}). `
          + 'Tồn kho quản theo màu — thiếu màu là sau này không đặt/bán được. Hàng không phân màu thì chọn mục "(Không phân màu)".', 'error');
      }
      const body = {
        ngayNhap: $('#nkfNgay').value, loaiNhap: loaiChon,
        nccId: loaiChon === 'NhaCungCap' ? ($('#nkfNcc').value || null) : null,
        donHangId: sx ? ($('#nkfDon').value || null) : null,
        soHoaDon: $('#nkfSoHD').value || null, ngayHoaDon: $('#nkfNgayHD').value || null,
        ghiChu: $('#nkfGhiChu').value || null, dong,
        // v6.96: bỏ tích -> chỉ ghi nhận nhập kho, không tạo dòng màu/ảnh trong thẻ kho.
        taoTheKho: !!($('#nkfTaoThe') && $('#nkfTaoThe').checked)
      };
      /* ⚠️ BẮT BUỘC try/catch: apiFetch NÉM LỖI khi máy chủ trả 4xx/5xx chứ không trả {success:false}.
         Bản trước thiếu chỗ này nên chỉ cần máy chủ báo lỗi là handler văng giữa chừng, dòng
         `disabled = false` không bao giờ chạy -> nút Lưu kẹt cứng, bấm không thấy gì xảy ra và
         cũng không có thông báo lỗi nào. Đây đúng là lỗi vừa gặp. */
      $('#nkfLuu').disabled = true;
      try {
        const kq = id ? await apiPut('/api/nhapkho/phieu/' + id, body) : await apiPost('/api/nhapkho/phieu', body);
        if (!kq.success) { toast(kq.message || 'Lỗi khi lưu phiếu.', 'error'); return; }
        toast(kq.message || 'Đã lưu phiếu.', 'success');
        closeModal();
        dm = (await apiGet('/api/nhapkho/danhmuc')).data;   // nạp lại: có thể vừa tạo mã hàng mới
        await taiBang();
        xemPhieu(id || kq.data.phieuNKID);
      } catch (err) {
        toast(err.message || 'Lỗi khi lưu phiếu.', 'error');
      } finally {
        // v9.03: mở khóa QUA capNhatNutLuuTheoAnh — nếu đang có ảnh tải dở thì vẫn phải khóa tiếp.
        capNhatNutLuuTheoAnh();
      }
    };
  }

  /* ================================================================================================
     SANG TAB THẺ KHO ĐỂ MỞ THẺ KHO CỦA MÃ TRONG PHIẾU NÀY.
     v6.88: mã đã được sinh lúc lưu phiếu ⇒ bên kia sẽ mở form SỬA (bổ sung ảnh / giá bán / màu /
     danh mục), không mở form tạo mới.
     Phải ĐỔI TAB TRƯỚC rồi mới mở form: form thẻ kho gắn vào #khBody của tab Thẻ kho — mở khi đang
     ở tab Phiếu nhập kho thì đóng form ra là thấy màn hình sai, và các ô của form không tìm thấy
     phần tử cha để bám.
     switchModule là hàm toàn cục của app.js; dò trước rồi mới gọi để nếu app.js đổi cách làm thì
     báo lỗi rõ ràng chứ không im lặng không có gì xảy ra.
     ================================================================================================ */
  async function sangTaoTheKho(phieuNKID) {
    if (typeof switchModule !== 'function' || !window.ModuleKhoHang || !window.ModuleKhoHang.taoTheKhoTuPhieu) {
      toast('Chưa nạp đủ module — copy module.khohang.js rồi Ctrl+F5.', 'error');
      return;
    }
    closeAllModals();                       // đang mở popup xem phiếu thì đóng hết trước khi đổi tab
    await switchModule('KHOHANG', 'items');
    await window.ModuleKhoHang.taoTheKhoTuPhieu(phieuNKID);
  }

  /* ================================================================================================
     XEM CHI TIẾT + IN — kẻ bảng, dùng CHUNG một hàm cho cả màn xem và bản in
     ================================================================================================ */
  function dauPhieuHtml(h) {
    const sx = h.LoaiNhap === 'SanXuat', tdk = h.LoaiNhap === 'TonDauKy';   // v9.66
    return `
      <table class="phieu-form phieu-xem">
        <tr><th>Số phiếu</th><td><b>${escapeHtml(h.SoPhieu || '')}</b></td>
            <th>Ngày nhập</th><td>${fmtDate(h.NgayNhap)}</td></tr>
        <tr><th>Loại nhập</th><td>${nhanLoai(h.LoaiNhap)}</td>
            <th>${sx ? 'Lệnh sản xuất' : (tdk ? 'Nguồn' : 'Nhà cung cấp')}</th>
            <td><b>${tdk ? 'Không gắn NCC — không vào công nợ' : escapeHtml(sx ? (h.MaDH || '') : (h.TenNCC || ''))}</b></td></tr>
        ${(sx || tdk) ? '' : `<tr><th>Địa chỉ NCC</th><td colspan="3">${escapeHtml(h.DiaChiNCC || '')}</td></tr>`}
        <tr><th>Số hóa đơn</th><td>${escapeHtml(h.SoHoaDon || '')}</td>
            <th>Ngày hóa đơn</th><td>${h.NgayHoaDon ? fmtDate(h.NgayHoaDon) : ''}</td></tr>
        <tr><th>Ghi chú</th><td>${escapeHtml(h.GhiChu || '')}</td>
            <th>Người lập</th><td>${escapeHtml(h.NguoiTao || '')}</td></tr>
      </table>`;
  }

  /* v11.76 (Nguyen 30/12: *"công đoạn nhập cho lệnh 145 đã có"* mà cột ghi "chưa ghi KN"): TÓM TẮT ĐỐI CHIẾU CẢ LỆNH, dùng chung
     form Lập/Sửa và màn Xem. Kho nhập ghi theo màu VẢI ở Cắt (Chì 109, Đỏ 40…), phiếu dùng màu THÀNH PHẨM (Kem Chì, Kem đỏ…) —
     không đoán khớp theo tên (§5), nên so theo TỔNG: KN (từng màu vải + tổng) · phiếu khác · phiếu này ⇒ còn / đủ / THỪA.
     `khacHe` = có dòng phiếu không cùng MauSacID với Kho nhập ⇒ nói rõ vì sao cột từng dòng không so được. */
  function tomTatDoiChieuHtml(dc, phieuNayCai, khacHe, theoNhomNay) {
    if (!dc || !dc.khoNhapDs || !dc.khoNhapDs.length) return '';
    const kn = Number(dc.khoNhapTong) || 0, khac = Number(dc.phieuKhacTong) || 0, nay = Number(phieuNayCai) || 0, con = kn - khac - nay;
    const mau = con < 0 ? '#c0392b' : (con > 0 ? '#e37400' : '#137333');
    const nhan = (c) => `<b style="color:${c < 0 ? '#c0392b' : (c > 0 ? '#e37400' : '#137333')};">${c < 0 ? 'THỪA ' + fmtNumber(-c) : (c > 0 ? 'còn ' + fmtNumber(c) : 'đủ')}</b>`;
    /* v11.77/v11.78: liệt kê theo NHÓM màu vải (một màu thành phẩm = 2–3 màu vải thì nhóm ghi "Đen + Đen 02"); nhóm có dòng phiếu nối tới
       ⇒ ghi luôn "phiếu N ⇒ còn/đủ/THỪA". Máy chủ cũ không trả nhomDs ⇒ liệt kê từng màu Kho nhập như v11.76. */
    const dsNhom = (dc.nhomDs && dc.nhomDs.length) ? dc.nhomDs : dc.khoNhapDs.map(x => ({ id: 'n' + x.MauSacID, ten: x.TenMau, knTong: x.cai }));
    const dongMau = dsNhom.map(x => {
      const p = (Number((dc.phieuKhacTheoNhom || {})[x.id]) || 0) + (Number((theoNhomNay || {})[x.id]) || 0);
      const knX = Number(x.knTong) || 0;
      return escapeHtml(x.ten) + ' <b>' + fmtNumber(knX) + '</b>' + (p > 0 ? ' (phiếu ' + fmtNumber(p) + ' ⇒ ' + nhan(knX - p) + ')' : '');
    }).join(' · ');
    return `<div class="empty-hint" style="text-align:left;margin:6px 0 0;line-height:1.6;">
      <b>Kho nhập đã ghi</b> (lũy kế, theo màu ở công đoạn Cắt): ${dongMau}
      = <b>${fmtNumber(kn)} cái</b> · phiếu khác đã lập <b>${fmtNumber(khac)}</b> · phiếu này <b>${fmtNumber(nay)}</b>
      ⇒ <b style="color:${mau};">${con < 0 ? 'THỪA ' + fmtNumber(-con) : (con > 0 ? 'còn ' + fmtNumber(con) : 'đủ')}</b>.
      ${khacHe ? '<br>Có màu trên phiếu <b>chưa nối</b> với màu vải — nối ở <b>Tem nhãn › Thông tin sản phẩm › 🎨 Màu</b> (ô Màu vải) để so được từng màu; chưa nối thì so theo tổng ở đây.' : ''}
    </div>`;
  }
  function bangChiTietHtml(ct, h, choIn, doiChieuXem) {
    const sx = h.LoaiNhap === 'SanXuat';
    const P = 'text-align:right;', G = 'text-align:center;';
    const tongTien = ct.reduce((s, r) => s + (Number(r.ThanhTien) || 0), 0);
    const soCot = sx ? 7 : 9;
    /* v11.74: cột SL KHO NHẬP (lũy kế công đoạn Kho nhập của lệnh, CÁI + các phiếu khác) CHỈ trên màn hình để đối chiếu —
       bản in (choIn) giữ nguyên khuôn phiếu. Có khi máy chủ trả SLKhoNhapCai (phiếu gắn lệnh đã ghi KN). */
    const coKN = sx && !choIn && ct.some(r => r.SLKhoNhapCai != null);
    return `<table style="width:100%;border-collapse:collapse;table-layout:fixed;" border="1" cellpadding="4">
      <thead><tr style="background:#f1f3f4;">
        <th style="width:5%;${G}">STT</th><th style="width:15%;${G}">MÃ HÀNG</th>
        <th style="width:${sx ? (coKN ? '24' : '38') : '26'}%;${G}">TÊN HÀNG</th><th style="width:13%;${G}">MÀU</th>
        <th style="width:10%;${G}">SỐ LƯỢNG</th>${coKN ? `<th style="width:14%;${G}">SL KHO NHẬP<div style="font-weight:400;font-size:10px;">(cái, lũy kế lệnh · phiếu khác)</div></th>` : ''}<th style="width:7%;${G}">ĐVT</th>
        ${sx ? '' : `<th style="width:11%;${G}">ĐƠN GIÁ</th><th style="width:13%;${G}">THÀNH TIỀN</th>`}
        <th style="width:12%;${G}">GHI CHÚ</th></tr></thead>
      <tbody>
        ${ct.map((r, i) => `<tr>
          <td style="${G}">${i + 1}</td>
          <td>${escapeHtml(r.MaHang || '')}</td>
          <td>${escapeHtml(r.TenHang || '')}</td>
          <td>${escapeHtml(r.TenMau || '')}</td>
          <td style="${P}">${fmtNumber(r.SoLuong)}</td>
          ${coKN ? `<td style="${P}">${r.SLKhoNhapCai == null ? '<span style="color:#bbb;">—</span>' : fmtNumber(r.SLKhoNhapCai)}${r.TenNhomVai && r.TenNhomVai !== (r.TenMau || '') ? `<div style="font-size:10px;color:#5f6368;">${escapeHtml(r.TenNhomVai)}</div>` : ''}${r.SLPhieuKhacCai ? `<div style="font-size:10px;color:#5f6368;">phiếu khác ${fmtNumber(r.SLPhieuKhacCai)}</div>` : ''}</td>` : ''}
          <td style="${G}">${escapeHtml(r.DonVi || '')}</td>
          ${sx ? '' : `<td style="${P}">${fmtTien(r.DonGia)}</td><td style="${P}"><b>${fmtTien(r.ThanhTien)}</b></td>`}
          <td>${escapeHtml(r.GhiChu || '')}</td></tr>`).join('')}
        ${sx ? `<tr data-tong style="font-weight:bold;background:#f1f3f4;">
          <td colspan="4" style="${G}">TỔNG CỘNG</td>
          <td style="${P}">${fmtNumber(ct.reduce((s, r) => s + (Number(r.SoLuong) || 0), 0))}</td>
          ${coKN ? `<td style="${P}">${fmtNumber(ct.reduce((s, r) => s + (Number(r.SLKhoNhapCai) || 0), 0))}</td>` : ''}
          <td colspan="2"></td></tr>`
        : `<tr data-tong style="font-weight:bold;background:#f1f3f4;">
          <td colspan="4" style="${G}">TỔNG CỘNG</td>
          <td style="${P}">${fmtNumber(ct.reduce((s, r) => s + (Number(r.SoLuong) || 0), 0))}</td>
          <td colspan="2"></td>
          <td style="${P}">${fmtTien(tongTien)}</td><td></td></tr>`}
      </tbody></table>
      ${sx ? '' : `<p style="margin-top:6px;"><i>Bằng chữ: ${escapeHtml(docSoTienBangChu(tongTien))}</i></p>`}
      ${sx && !choIn && doiChieuXem ? tomTatDoiChieuHtml(doiChieuXem, doiChieuXem.phieuNayTong, ct.some(r => r.SLKhoNhapCai == null), doiChieuXem.phieuNayTheoNhom) : ''}`;
  }

  async function xemPhieu(id) {
    const kq = await apiGet('/api/nhapkho/phieu/' + id);
    if (!kq.success) return toast(kq.message || 'Không mở được phiếu.', 'error');
    const h = kq.data.header, ct = kq.data.chiTiet || [];
    const modal = openModal(`
      <div class="modal-head"><h3>Phiếu nhập kho ${escapeHtml(h.SoPhieu)}
        ${h.TrangThai === 'Đã hủy' ? '<span class="badge red">Đã hủy</span>' : ''}</h3></div>
      <div class="modal-body">
        ${dauPhieuHtml(h)}
        ${bangChiTietHtml(ct, h, false, kq.data.doiChieu)}
      </div>
      <div class="modal-foot">
        <button class="btn secondary" id="nkvDong">Đóng</button>
        ${perm.canEdit && h.TrangThai !== 'Đã hủy' ? '<button class="btn secondary" id="nkvSua">Sửa</button>' : ''}
        ${h.TrangThai !== 'Đã hủy' ? '<button class="btn secondary" id="nkvTaoThe">Tạo thẻ kho</button>' : ''}
        <button class="btn secondary" id="nkvXls">Xuất Excel</button>
        <button class="btn" id="nkvIn">In phiếu</button>
      </div>`, { rong: true });
    modal.querySelector('#nkvDong').onclick = () => closeModal();
    modal.querySelector('#nkvXls').onclick = () => taiFile(`/api/nhapkho/phieu/${id}/export`, 'PhieuNhapKho.xlsx');
    modal.querySelector('#nkvIn').onclick = () => inPhieu(h, ct);
    const bSua = modal.querySelector('#nkvSua');
    if (bSua) bSua.onclick = () => { closeModal(); openForm(id); };
    const bThe = modal.querySelector('#nkvTaoThe');
    if (bThe) bThe.onclick = () => sangTaoTheKho(id);
  }

  function inPhieu(h, ct) {
    const nguon = h.LoaiNhap === 'SanXuat' ? (h.MaDH || '') : (h.TenNCC || '');
    const tieuDe = `PhieuNhapKho ${h.SoPhieu || ''}${nguon ? ' - ' + String(nguon).replace(/[\\/:*?"<>|]/g, '-') : ''}`;
    printHtml(tieuDe, `
      ${phieuHeaderHtml('PHIẾU NHẬP KHO HÀNG HÓA', h.NgayNhap, h.SoPhieu)}
      ${dauPhieuHtml(h)}
      ${bangChiTietHtml(ct, h, true)}
      <table style="width:100%;margin-top:28px;text-align:center;">
        <tr><td><b>NGƯỜI GIAO HÀNG</b><br><i>(Ký, ghi rõ họ tên)</i></td>
            <td><b>THỦ KHO</b><br><i>(Ký, ghi rõ họ tên)</i></td>
            <td><b>NGƯỜI LẬP PHIẾU</b><br><i>(Ký, ghi rõ họ tên)</i></td></tr>
      </table>`);
  }

  window.ModuleNhapKho = { getTabs, render, xemPhieu, taiBang };
})();
