// Phan he THE KHO HANG HOA (thanh pham)
window.ModuleKhoHang = (function () {
  let activeTab = 'items';
  let container, currentUser, dm = null;
  let sauKhiLuuPhieu = null;   // v10.36: callback sau khi lưu phiếu BH mở từ màn Zalo (xem moPhieuTuDon)
  // v5.49: giữ bộ lọc Đơn khách đặt hàng qua các lần re-render (thao tác trạng thái/xóa không reset về Tất cả).
  let ordFilterKhach = '';
  /* v6.74.2: chuẩn hoá tên khách để SO KHỚP (bỏ khoảng trắng thừa, không phân biệt hoa/thường).
     Dùng chung cho bộ lọc đơn khách đặt và modal chọn đơn lên phiếu bán hàng — hai chỗ mà so tên
     bằng hai luật khác nhau thì cùng một khách sẽ ra hai kết quả khác nhau.
     KHÔNG bỏ dấu: "An Bình" và "An Binh" là hai tên thật sự khác, gộp ở đây là gộp nhầm. */
  const chuanTenKhach = (x) => String(x == null ? '' : x)
    /* v6.74.6: normalize('NFC') BẮT BUỘC. Tiếng Việt có hai cách lưu cùng một chữ: "ắ" là một ký tự
       U+1EAF, hoặc "a" + hai dấu rời U+0306 U+0301. Hai chuỗi HIỆN LÊN Y HỆT NHAU nhưng JavaScript
       so là KHÁC — đó là lý do danh sách khách ra hai dòng trông giống hệt nhau mà không ai hiểu vì sao.
       Excel/Word/macOS hay sinh ra dạng rời khi copy-dán. */
    .normalize('NFC')
    .trim().replace(/\s+/g, ' ').toLowerCase();
  let ordFilterMaHang = '';
  let ordFilterTrangThai = '';   // v5.53: lọc theo trạng thái đơn khách
  let ordFilterMau = '';         // v5.81: lọc theo màu
  let ordFilterThoiGian = '';    // v5.81: lọc theo thời gian (khớp chuỗi ngày đang hiện, vd "28/07")
  /* v8.07: mặc định CHỈ tải đơn Chờ xác nhận/Chờ xử lý (xem GET /orders ở backend) — 6216 đơn cộng
     dồn kéo hết về mỗi lần mở tab là nguyên nhân chính khiến màn hình chậm. Tích "Xem tất cả" mới
     gọi lại API với ?tatCa=1. Biến module-scope để giữ trạng thái tích qua các lần re-render, giống
     các ordFilter* khác. */
  let ordXemTatCa = false;

  /* v6.21: GIÁ SAU CHIẾT KHẤU — MỘT TỶ LỆ DÙNG CHUNG cho mọi mã hàng (v6.20 từng khai theo từng mã
     hàng, người dùng yêu cầu đánh chung). Tỷ lệ lưu ở CauHinhHeThong: CK_SHOP (mặc định 33), CK_NPP (17).
       Giá shop = Giá bán × (1 − CK_SHOP/100)
       Giá NPP  = Giá SHOP × (1 − CK_NPP/100)     ← chiết khấu CHỒNG, KHÔNG tính lại trên giá bán
     VD giá bán 100.000, 33%/17% → shop 67.000 → NPP 55.610.
     Giá KHÔNG lưu trong CSDL, luôn tính tại chỗ ⇒ sửa Giá bán hoặc tỷ lệ là mọi nơi tự đúng theo. */
  let tyLeCK = { shop: 33, npp: 17 };   // nạp lại từ API mỗi lần render
  /* v8.70.2 — KHUYẾN MÃI trên màn ĐƠN KHÁCH ĐẶT HÀNG. Backend GET /donhang trả map
     MaHangID -> { PhanTramCK, ChuongTrinhID, TenChuongTrinh }, tra SỐNG theo HÔM NAY.
     ⚠️ Chỉ là NHÃN BÁO HIỆU. Đơn khách đặt KHÔNG lưu giá/%CK — con số chỉ chốt khi lập Phiếu bán
     hàng (theo NGÀY BÁN của phiếu, có thể khác hôm nay). Đừng cộng tiền từ nhãn này. */
  let kmDonKhach = {};
  function nhanKMDonHtml(maHangId) {
    const k = maHangId ? kmDonKhach[String(maHangId)] : null;
    if (!k) return '';
    return `<div style="font-size:11px;font-weight:600;color:#c0392b;line-height:1.25;margin-top:2px;"
      title="Đang có chương trình khuyến mãi — giá chốt khi lập phiếu bán hàng">🎁 ${escapeHtml(k.TenChuongTrinh)} · CK ${fmtNumber(k.PhanTramCK)}%</div>`;
  }
  function giaShopSauCK(giaBan) {
    return Math.round((Number(giaBan) || 0) * (1 - (Number(tyLeCK.shop) || 0) / 100) * 100) / 100;
  }
  function giaNPPSauCK(giaBan) {
    return Math.round(giaShopSauCK(giaBan) * (1 - (Number(tyLeCK.npp) || 0) / 100) * 100) / 100;
  }
  /* v6.21.1: GIÁ LÀ GIÁ 1 CÁI ⇒ bảng kê in và Excel phải quy SL về Cái (đơn đặt theo Ri mà lấy thẳng
     SL thì thiếu đúng <LoaiRi> lần). Bản sao của slSangCai() ở backend/routes/khohang.js — sửa 1 chỗ
     phải sửa cả 2. Khác fmtDualUnit(): ở đây chỉ cần CON SỐ Cái, không cần chuỗi hiển thị kép. */
  function slSangCai(soLuong, donVi, loaiRi, mh) {   // v6.31: mh = { DonViCoBan, DonViQuyDoi } của mã hàng
    const n = Number(soLuong) || 0, he = Number(loaiRi) || 1;
    return Math.round(laDonViGop(donVi, mh) ? n * he : n);
  }

  /* ================================================================================================
     v9.50 — QUÉT MÃ VẠCH BẰNG CAMERA MÁY TÍNH BẢNG ĐỂ THÊM HÀNG VÀO PHIẾU BÁN HÀNG THEO SỐ RI
     (Nguyen 13/11/2026: "Lập phiếu bán hàng thêm chức năng quét mã vạch qua camera máy tính bảng để
      thêm hàng theo số lượng ri. Đối chiếu tên khách và mã hàng ở khách đặt hàng nếu có thì chuyển
      trạng thái bên khách đặt hàng đã xuất hàng luôn.")
     ------------------------------------------------------------------------------------------------
     · Tem in MÃ VẠCH THEO MÃ HÀNG (TheKhoHangHoa.MaBarcode, nhập tay — xem utils/traCuuHangCongKhai.js),
       KHÔNG theo màu. Mỗi lần quét = +1 Ri = +LoaiRi đơn vị trên dòng (cột "Quy đổi" của form vốn đã
       hiện Ri = SL ÷ LoaiRi, nên đây là cùng một hệ số, không bày thêm hệ số thứ hai).
     · Màu: mã vạch không nói màu ⇒ tự chọn khi KHÔNG THỂ nhầm (mã chỉ còn 1 màu, hoặc đơn khách khớp
       chỉ đặt 1 màu); còn lại để trống, người lập chọn trên dòng — dòng không màu thì form vốn đã chặn lưu.
     · Khớp đơn khách đặt: cùng KHÁCH (tên chuẩn hoá chuanTenKhach — cùng luật với modal Chọn đơn — hoặc
       khách danh mục liên kết theo ID) + cùng MÃ HÀNG (+ cùng màu khi dòng đã có màu). Đơn khớp được gắn
       vào `donIDs` của dòng ⇒ lúc lưu, backend (ghiChiTietPhieu, v7.22) chuyển đơn sang "Đã xuất hàng"
       y như dòng lấy từ nút "Chọn đơn". KHÔNG có đường ghi mới ở máy chủ.
     · Lưới an toàn: SL quét NHỎ HƠN SL khách đặt ⇒ hỏi trước khi lưu (đơn vẫn đóng với SL đặt giữ
       nguyên, phiếu chỉ trừ tồn theo số trên phiếu).
     Các hàm dưới đây là HÀM THUẦN (không đụng DOM) để bộ tự kiểm chạy thẳng — cắt theo hai dấu mốc.
     ================================================================================================ */
  /* === v9.50 QUET MA VACH — BAT DAU === */
  /* Chuẩn hoá để SO KHỚP mã camera đọc với MaBarcode/MaHang: bỏ dấu, hoa hết, bỏ mọi ký tự không phải
     chữ/số — bản sao của chuanHoa() ở backend/utils/traCuuHangCongKhai.js (sửa một bên phải sửa bên kia).
     Dấu tổ hợp viết bằng RegExp('\\u0300-\\u036f'), không gõ ký tự tổ hợp vào mã nguồn. */
  const DAU_TO_HOP_QUET = new RegExp('[\\u0300-\\u036f]', 'g');
  function chuanMaQuet(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(DAU_TO_HOP_QUET, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  /* Tìm mã hàng theo chuỗi camera đọc được. Thứ tự: MÃ VẠCH (MaBarcode) → MÃ HÀNG (MaHang, phòng tem in
     thẳng mã hàng) → mã vạch bỏ số 0 đầu (tem UPC-A 12 số, máy đọc ra EAN-13 có số 0 đứng trước).
     Trả { kieu: 'mot' | 'nhieu' | 'khong', ds, theo, ma }. 'nhieu' = MaBarcode nhập tay bị trùng giữa
     nhiều mã hàng ⇒ KHÔNG chọn bừa (cùng luật "cấm đoán" với traCuuHangCongKhai). */
  function timHangTheoMaQuet(items, text) {
    const c = chuanMaQuet(text);
    const khong = { kieu: 'khong', ds: [], theo: '', ma: c };
    if (!c) return khong;
    const thu = (lay, khoa, theo) => {
      const ds = (items || []).filter(it => lay(it) === khoa);
      return ds.length ? { kieu: ds.length === 1 ? 'mot' : 'nhieu', ds, theo, ma: c } : null;
    };
    const c0 = c.replace(/^0+/, '');
    return thu(it => chuanMaQuet(it.MaBarcode), c, 'ma-vach')
      || thu(it => chuanMaQuet(it.MaHang), c, 'ma-hang')
      || (c0 && c0 !== c ? thu(it => chuanMaQuet(it.MaBarcode), c0, 'ma-vach') : null)
      || khong;
  }
  /* 1 Ri = bao nhiêu đơn vị trên dòng phiếu. Form ghi SL theo ĐVT CHÍNH của mã (Cái/Bộ…) và cột
     "Quy đổi" hiện Ri = SL ÷ LoaiRi ⇒ +1 Ri = +LoaiRi. Mã chưa khai hệ số (LoaiRi ≤ 1): mỗi lần quét
     = +1 đơn vị, kèm cờ `khongCoRi` để màn hình nói thẳng thay vì im lặng đếm sai. */
  function heSoRiQuet(it) {
    const he = Number(it && it.LoaiRi) || 1;
    return he > 1 ? { he, khongCoRi: false } : { he: 1, khongCoRi: true };
  }
  /* Đơn khách đặt KHỚP một dòng quét. `dsDon` = kết quả GET /api/banhang/donchoxuat (đơn đang chờ,
     chưa gắn phiếu). dk = { tenKhach, khachHangId, maHangId, mauSacId }.
     · Đơn Đi tuyến (ShopID) KHÔNG tự khớp: phiếu của đơn đó phải ghi cho NPP + gắn shop/nhân viên
       (v7.26) — chỉ nút "Chọn đơn" làm đúng việc đó.
     · Lọc lại trạng thái + PhieuBHID ở đây dù backend đã lọc: hàm thuần phải tự đứng được. */
  function donKhopDongQuet(dsDon, dk) {
    const ten = chuanTenKhach(dk && dk.tenKhach);
    const id = dk && dk.khachHangId != null && dk.khachHangId !== '' ? String(dk.khachHangId) : '';
    return (dsDon || []).filter(d => {
      if (!d || String(d.MaHangID) !== String(dk.maHangId)) return false;
      if (d.ShopID || d.PhieuBHID) return false;
      if (['Chờ xác nhận', 'Chờ xử lý'].indexOf(d.TrangThai) === -1) return false;
      const khopTen = !!ten && (chuanTenKhach(d.TenKhach) === ten || chuanTenKhach(d.TenKhachDanhMuc) === ten);
      const khopId = !!id && d.KhachHangIDLienKet != null && String(d.KhachHangIDLienKet) === id;
      if (!khopTen && !khopId) return false;
      if (dk.mauSacId) return String(d.MauSacID) === String(dk.mauSacId);
      return true;
    });
  }
  /* Màu TỰ CHỌN cho tem vừa quét (mã vạch chỉ theo MÃ HÀNG, các màu dùng chung một mã vạch — Nguyen
     xác nhận 13/11): CHỈ khi mã có đúng MỘT màu. Mã nhiều màu LUÔN hiện nút màu để người quét bấm —
     không đoán theo đơn khách (khách đặt Đen nhưng tem trong tay có thể là Trắng), và cũng KHÔNG đoán
     theo "màu duy nhất còn khả dụng": khả dụng = tồn − đang giữ, mà "đang giữ" gồm chính đơn của khách
     này ⇒ khách đặt Đen đúng bằng tồn thì Đen khả dụng 0, máy sẽ tự chọn Trắng cho tem Đen trong tay —
     sai im lặng (rà chéo lần 2 bắt). `dsMau` = các dòng chiTiet (vw_TonTheoMau) của mã. */
  function mauChoDongQuet(dsMau) {
    const ds = dsMau || [];
    return ds.length === 1 ? String(ds[0].MauSacID) : '';
  }
  /* Màu KHÁCH ĐẶT (đơn khớp chỉ đặt đúng 1 màu) — chỉ để ĐÁNH DẤU ★ trên nút màu, không tự chọn. */
  function mauKhachDat(dsDonKhop) {
    const mauDon = [...new Set((dsDonKhop || []).map(d => (d && d.MauSacID != null ? String(d.MauSacID) : '')).filter(Boolean))];
    return mauDon.length === 1 ? mauDon[0] : '';
  }
  /* === v9.50 QUET MA VACH — KET THUC === */

  /* v8.97 — Nguyen: "thẻ kho hàng hóa, cột Nguồn hàng nếu là nhà SX điền thêm lệnh SX và có thể click
     vào xem được lệnh đó".
     Danh sách lệnh do backend gộp sẵn (r.LenhSX[]: thẻ tạo tay có chọn lệnh + mọi phiếu nhập kho loại
     SX không hủy có mã này; nhập kho gần nhất trước — cùng công thức với giá vốn, xem
     layNguonHangTheoMaHang ở routes/khohang.js). Một mã có thể ra từ NHIỀU lệnh (lệnh lặp lại cùng sản
     phẩm) → hiện tối đa SO_LENH_HIEN, phần còn lại gom vào "+N lệnh" bấm để xổ hết — không để một ô
     cao 10 dòng. Rê chuột vào mã lệnh: tên SP · trạng thái · nhập gần nhất · số phiếu.
     Backend cũ (chưa deploy) không có LenhSX ⇒ lùi về MaDH của view như v6.x, vẫn bấm được.
     Bấm mã lệnh → modal chi tiết lệnh của module QLSX (có nút In). Cần quyền xem QLSX: không có thì
     backend trả lỗi quyền, toast báo đúng câu của máy chủ.
     Nguyen 2026-10-23: "cột nguồn hàng thêm số phiếu nhập kho, có thể mở xem luôn" ⇒ dòng thứ hai
     "Phiếu: NK…" (r.PhieuNhap[], không hủy, mới nhất trước; cả phiếu SX lẫn phiếu NCC — mã Đặt ngoài
     thì nguồn chính là phiếu NCC). Bấm số phiếu → window.ModuleNhapKho.xemPhieu(id), đúng đường form
     Sửa thẻ kho đã dùng từ v6.83. Cùng quy tắc gọn: tối đa SO_LENH_HIEN + "+N phiếu nữa". */
  const SO_LENH_HIEN = 3;
  function dsLenhSXCuaDong(r) {
    if (Array.isArray(r.LenhSX)) return r.LenhSX.filter(l => l && l.MaDH);
    return r.MaDH ? [{ MaDH: r.MaDH }] : [];
  }
  function dsPhieuNhapCuaDong(r) {
    return Array.isArray(r.PhieuNhap) ? r.PhieuNhap.filter(p => p && p.PhieuNKID && p.SoPhieu) : [];
  }
  /* Vẽ một danh sách link gọn: `ve(x)` vẽ từng link, quá SO_LENH_HIEN thì phần dư giấu trong
     .kh-them + nút .act-them "+N <donVi> nữa" — một hàm cho cả lệnh lẫn phiếu để hai dòng cư xử y hệt. */
  function dsLinkGonHtml(ds, ve, donVi) {
    if (!ds.length) return '';
    const dau = ds.slice(0, SO_LENH_HIEN).map(ve).join(', ');
    const con = ds.slice(SO_LENH_HIEN);
    if (!con.length) return dau;
    return `${dau}<span class="kh-them" style="display:none;">, ${con.map(ve).join(', ')}</span> <a href="javascript:void(0)" class="act-them" style="font-size:11px;white-space:nowrap;">+${con.length} ${donVi} nữa</a>`;
  }
  function oLenhSXHtml(ds) {
    const moTa = (l) => [
      l.TenSanPham, l.TrangThai,
      l.NgayNhapGanNhat ? 'nhập gần nhất ' + fmtDate(l.NgayNhapGanNhat) : '',
      Number(l.SoPhieu) ? Number(l.SoPhieu) + ' phiếu nhập' : ''
    ].filter(Boolean).join(' · ') || 'Lệnh sản xuất';
    return dsLinkGonHtml(ds, (l) => `<a href="javascript:void(0)" class="act-xem-lenh" data-madh="${escapeHtml(l.MaDH)}"
      title="${escapeHtml(moTa(l))} — bấm để xem lệnh">${escapeHtml(l.MaDH)}</a>`, 'lệnh');
  }
  function oPhieuNhapHtml(ds) {
    const moTa = (p) => [
      p.NgayNhap ? fmtDate(p.NgayNhap) : '',
      p.LoaiNhap === 'SanXuat' ? ('từ sản xuất' + (p.MaDH ? ' · ' + p.MaDH : '')) : ('từ NCC' + (p.TenNCC ? ' ' + p.TenNCC : ''))
    ].filter(Boolean).join(' · ') || 'Phiếu nhập kho';
    return dsLinkGonHtml(ds, (p) => `<a href="javascript:void(0)" class="act-xem-phieu" data-id="${escapeHtml(p.PhieuNKID)}"
      title="${escapeHtml(moTa(p))} — bấm để xem phiếu">${escapeHtml(p.SoPhieu)}</a>`, 'phiếu');
  }
  function oNguonHangHtml(r) {
    const nhan = r.LoaiHang === 'NhaSanXuat' ? '<span class="badge info">Nhà SX</span>' : '<span class="badge warn">Đặt ngoài</span>';
    const lenh = oLenhSXHtml(dsLenhSXCuaDong(r));
    const phieu = oPhieuNhapHtml(dsPhieuNhapCuaDong(r));
    /* Có lệnh thì hiện dù nhãn là gì: mã "Đặt ngoài" mà có phiếu nhập từ lệnh SX là dữ liệu đang
       mâu thuẫn — hiện ra để người dùng thấy, không giấu đi cho "đẹp". */
    const dong = (ten, nd) => nd ? `<div style="font-size:12px;margin-top:3px;line-height:1.4;">${ten}: ${nd}</div>` : '';
    return nhan + dong('Lệnh', lenh) + dong('Phiếu', phieu);
  }
  function moPhieuNhap(id) {
    const m = window.ModuleNhapKho;
    if (!m || typeof m.xemPhieu !== 'function') { toast('Chưa nạp module.nhapkho.js — bấm Ctrl+F5 tải lại trang.', 'error'); return; }
    Promise.resolve().then(() => m.xemPhieu(id)).catch(err => toast(err && err.message ? err.message : 'Không mở được phiếu nhập kho.', 'error'));
  }
  function moLenhSX(maDH) {
    const q = window.ModuleQLSX;
    let fn = q && typeof q.openOrderDetail === 'function' ? q.openOrderDetail : null;
    if (!fn && q && typeof q.printLenhSanXuat === 'function') {
      /* module.qlsx.js trên máy chủ còn bản cũ (chưa export openOrderDetail — v8.92 đã từng quên copy
         đúng file này). Vẫn mở được bản in cho người dùng, nhưng NÓI RÕ là đang chạy tạm — im lặng
         thì ai cũng tưởng "tính năng là mở cửa sổ in". */
      toast('module.qlsx.js trên máy chủ chưa cập nhật v8.97 — tạm mở bản in lệnh ' + maDH + '.', 'error', 7000);
      fn = q.printLenhSanXuat;
    }
    if (!fn) { toast('Chưa tải được module Quản lý sản xuất — bấm Ctrl+F5 tải lại trang.', 'error'); return; }
    Promise.resolve().then(() => fn(maDH)).catch(err => toast(err && err.message ? err.message : 'Không mở được lệnh ' + maDH, 'error'));
  }

  function getTabs() {
    return [
      { key: 'items', label: 'Thẻ kho / Tồn kho' },
      { key: 'orders', label: 'Đơn khách đặt hàng' },
      // v6.23: bán hàng nằm TRONG phân hệ Thẻ kho hàng hóa (theo yêu cầu), quyền riêng KHOHANG/banhang.
      { key: 'banhang', label: 'Phiếu bán hàng' },
    // v6.66: hàng khách TRẢ LẠI - hoàn tồn + giảm công nợ. Code nằm ở module.nhaplai.js cho gọn file này.
    { key: 'nhaplai', label: 'Phiếu nhập lại' },
    // v6.78: phiếu nhập kho (từ NCC / từ sản xuất). Code ở module.nhapkho.js cho gọn file này.
    { key: 'nhapkho', label: 'Phiếu nhập kho' },
    // v7.59: theo dõi hàng GỬI MẪU / CHO KHÁCH MƯỢN. Phiếu bán hàng vẫn là luồng duy nhất để giao và
    // ghi công nợ; tab này chỉ ĐỌC ra "còn ở khách bao nhiêu, bao lâu rồi".
    { key: 'hangmau', label: 'Hàng mẫu ở khách' },
    // v9.75: HÀNG KÝ GỬI — xuất ký gửi (không công nợ, không trừ tồn), báo bán kỳ ⇒ phiếu bán hàng thật, trả về.
    // Code ở module.kygui.js; quyền KHOHANG/kygui (migration_v901).
    { key: 'kygui', label: 'Hàng ký gửi' },
    // v10.36: ZALO BÁN HÀNG — chat Zalo cá nhân của sale với khách + tra tồn + lên đơn đặt ngay trong
    // cuộc chat. Code ở module.zalo.js; quyền KHOHANG/zalo (migration_v914). Lên đơn đi qua ĐÚNG
    // POST /api/khohang/orders và phiếu BH đi qua ĐÚNG openChonDonModal() của file này — không có
    // luồng ghi thứ hai (bài học v9.08 / v7.25).
    { key: 'zalo', label: 'Zalo bán hàng' },
      // v5.17 (muc 1.2): 1 tab duy nhat gom ca "Tạo báo giá" (muc 1.2.1) va "Danh sách báo giá"
      // (muc 1.2.2) - dung 1 chuc nang ChucNang('KHOHANG','baogiaaloha') duy nhat cho ca 2, giong
      // dung cach nguoi dung mo ta chung la 2 "chuc nang con" cua CUNG 1 chuc nang cha "Báo giá Aloha".
      { key: 'baogiaaloha', label: 'Báo giá Aloha' },
      // v8.70: chương trình khuyến mãi — THAY THẾ %CK Shop cho mã được gán, trong khoảng thời gian
      // của chương trình. Hết hạn tự về lại CK dùng chung, không phải làm gì thêm.
      { key: 'khuyenmai', label: 'Chương trình khuyến mãi' },
      // v5.63: tài khoản để KHÁCH đăng nhập đặt hàng trên trang công khai (nhân viên tạo, không tự đăng ký).
      { key: 'taikhoankhach', label: 'Tài khoản khách' },
      // v11.34: phân bổ khách VIP / thân thiết theo mốc doanh thu nhà phân phối. Code ở module.phanbovip.js;
      // quyền KHOHANG/phanbovip (migration_v938). Doanh thu cùng định nghĩa Dashboard (sau CK NPP, chưa VAT).
      { key: 'phanbovip', label: 'Phân bổ khách VIP' }
    ];
  }

  async function render(el, user, tabKey) {
    container = el; currentUser = user;
    if (tabKey) activeTab = tabKey;
    /* v10.36: đổi tab là bỏ callback của màn Zalo — kẻo huỷ dở phiếu mở từ Zalo rồi sang tab Phiếu
       bán hàng lưu một phiếu thường lại bị gọi nhầm "quay về cuộc chat" thay vì nhảy tab + in. */
    sauKhiLuuPhieu = null;
    // v5.3: giao voi quyen rieng theo chuc nang (tab dang mo) - xem effectivePerm() trong common.js.
    const rawPerm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.KHOHANG || {});
    const perm = effectivePerm(user, 'KHOHANG', activeTab, rawPerm);
    // v5.6: bo cache "chi tai 1 lan" (truoc day "if (!dm)") - danh muc "Loại hàng" (DanhMucNhomSanPham,
    // v5.4) la bang MOI hay duoc them dong ngay trong luc dang thao tac (qua Danh mục → Loại hàng); giu
    // cache vinh vien khien tab nay van hien danh sach CU cho toi khi F5 lai ca trang, de nham la loi
    // "không hiển thị được dữ liệu" (xem HUONG_DAN_CAI_DAT.md Bước 2.10). Chi phi goi lai API nay khong
    // dang ke (bang danh muc nho) nen doi lay du lieu luon moi la hop ly hon giu cache.
    dm = (await apiGet('/api/khohang/danhmuc')).data;

    container.innerHTML = `<div id="khBody"></div>`;

    if (activeTab === 'items') return renderItems(perm);
    if (activeTab === 'baogiaaloha') return renderBaoGiaAloha(perm);
    if (activeTab === 'khuyenmai') return renderKhuyenMai(perm);           // v8.70
    if (activeTab === 'taikhoankhach') return renderTaiKhoanKhach(perm);   // v5.63
    if (activeTab === 'banhang') return renderBanHang(perm);               // v6.23
    if (activeTab === 'hangmau') return renderHangMau(perm);               // v7.59
    // v6.66: tab Phiếu nhập lại nằm ở file riêng (module.nhaplai.js) cho file này khỏi phình.
    // Quên nạp script thì báo rõ thay vì để trang trắng không hiểu vì sao.
    if (activeTab === 'nhapkho') {
      if (!window.ModuleNhapKho) {
        document.getElementById('khBody').innerHTML =
          '<div class="empty-hint">Chưa nạp module.nhapkho.js — copy file này lên rồi Ctrl+F5.</div>';
        return;
      }
      return window.ModuleNhapKho.render(container, user, activeTab);
    }
    if (activeTab === 'kygui') {   // v9.75
      if (!window.ModuleKyGui) {
        document.getElementById('khBody').innerHTML =
          '<div class="empty-hint">Chưa nạp module.kygui.js — copy file này lên rồi Ctrl+F5.</div>';
        return;
      }
      return window.ModuleKyGui.render(container, user, activeTab);
    }
    if (activeTab === 'zalo') {   // v10.36
      if (!window.ModuleZalo) {
        document.getElementById('khBody').innerHTML =
          '<div class="empty-hint">Chưa nạp module.zalo.js — copy file này lên, thêm &lt;script&gt; vào index.html + m.html (TRƯỚC app.js) rồi Ctrl+F5.</div>';
        return;
      }
      return window.ModuleZalo.render(container, user, activeTab);
    }
    if (activeTab === 'phanbovip') {   // v11.34
      if (!window.ModulePhanBoVip) {
        document.getElementById('khBody').innerHTML =
          '<div class="empty-hint">Chưa nạp module.phanbovip.js — copy file này lên, thêm &lt;script&gt; vào index.html + m.html (TRƯỚC app.js) rồi Ctrl+F5.</div>';
        return;
      }
      return window.ModulePhanBoVip.render(container, user, activeTab);
    }
    if (activeTab === 'nhaplai') {
      if (!window.ModuleNhapLai) {
        document.getElementById('khBody').innerHTML =
          '<div class="empty-hint">Chưa nạp module.nhaplai.js — copy file này lên rồi Ctrl+F5.</div>';
        return;
      }
      return window.ModuleNhapLai.render(container, user, activeTab);
    }
    return renderOrders(perm);
  }

  /* ================================================================================================
     v5.63: TÀI KHOẢN KHÁCH — nhân viên tạo tài khoản rồi gửi khách (tên đăng nhập + mật khẩu) để
     khách vào LINK DANH MỤC CÔNG KHAI đăng nhập và đặt hàng. Khách KHÔNG tự đăng ký được.
     Đơn khách đặt sẽ vào "Đơn khách đặt hàng" ở trạng thái "Chờ xác nhận" (chưa trừ tồn).
     ================================================================================================ */
  async function renderTaiKhoanKhach(perm) {
    const body = document.getElementById('khBody');
    body.innerHTML = '<div class="empty-hint">Đang tải...</div>';
    let rows = [];
    try { rows = (await apiGet('/api/khohang/taikhoankhach')).data || []; }
    catch (e) { body.innerHTML = `<div class="empty-hint">Không tải được danh sách: ${escapeHtml(e.message)}</div>`; return; }
    body.innerHTML = `
      <div class="toolbar">${perm.canCreate ? '<button class="btn" id="btnAddTKK">+ Tạo tài khoản khách</button>' : ''}</div>
      <p class="empty-hint" style="text-align:left;padding:0 0 8px;">Tạo tài khoản rồi gửi khách <b>tên đăng nhập + mật khẩu</b> kèm <b>link danh mục công khai</b> (Danh mục → Danh mục thẻ kho → Copy link). Khách đăng nhập ngay trên link đó để đặt hàng; đơn về mục <b>Đơn khách đặt hàng</b> với trạng thái <b>Chờ xác nhận</b> và <b>chưa trừ tồn kho</b>.</p>
      <table><thead><tr><th>Tên đăng nhập</th><th>Tên khách</th><th>SĐT</th><th>Khách hàng (danh mục)</th><th>Trạng thái</th><th>Số đơn</th><th>Đăng nhập cuối</th><th style="width:170px">Thao tác</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td><b>${escapeHtml(r.TenDangNhap)}</b></td><td>${escapeHtml(r.TenKhach)}</td><td>${escapeHtml(r.SDT || '')}</td>
        <td>${r.TenKhachHang ? escapeHtml(r.TenKhachHang) : '<span class="empty-hint">— chưa liên kết —</span>'}</td>
        <td>${r.TrangThai === 'Tạm dừng' ? '<span class="badge danger">Tạm dừng</span>' : '<span class="badge ok">Hoạt động</span>'}</td>
        <td style="text-align:right;">${fmtNumber(r.SoDon || 0)}</td>
        <td>${r.LanDangNhapCuoi ? fmtDate(r.LanDangNhapCuoi) : '—'}</td>
        <td>${perm.canEdit ? `<button class="btn small secondary act-tkk-edit" data-id="${r.TaiKhoanKhachID}">Sửa / Đổi mật khẩu</button> ` : ''}${perm.canDelete ? `<button class="btn small danger act-tkk-del" data-id="${r.TaiKhoanKhachID}">Xóa</button>` : ''}</td>
      </tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Chưa có tài khoản khách nào</td></tr>'}</tbody></table>`;
    const bAdd = document.getElementById('btnAddTKK');
    // v8.07: openTaiKhoanKhachForm nay là async (phải tải Danh mục khách hàng trước khi mở modal)
    // -> .catch() để lỗi tải danh mục hiện toast thay vì rơi thành unhandled rejection im lặng.
    if (bAdd) bAdd.addEventListener('click', () => openTaiKhoanKhachForm(null, perm).catch(err => toast(err.message, 'error')));
    themOTimTuDong(body);   // v9.05: ô tìm Tên đăng nhập / Tên khách / SĐT / Khách hàng / Trạng thái
    body.querySelectorAll('.act-tkk-edit').forEach(b => b.addEventListener('click', () =>
      openTaiKhoanKhachForm(rows.find(x => String(x.TaiKhoanKhachID) === String(b.dataset.id)), perm).catch(err => toast(err.message, 'error'))));
    body.querySelectorAll('.act-tkk-del').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Xóa tài khoản khách này? Các đơn đã đặt vẫn được giữ lại.')) return;
      try { await apiDelete('/api/khohang/taikhoankhach/' + b.dataset.id); toast('Đã xóa.', 'success'); renderTaiKhoanKhach(perm); }
      catch (e) { toast(e.message, 'error'); }
    }));
  }
  // v8.07: async — cần tải Danh mục khách hàng TRƯỚC khi dựng modal, để ô chọn liên kết có sẵn
  // danh sách (không lazy-load sau khi mở, tránh modal "trống rồi mới hiện" giật cục).
  // Nguyen: "tài khoản khách thêm trường danh mục khách hàng lấy từ danh mục khách để khi khách
  // đặt sẽ khớp với khách hàng trong danh mục có sẵn." Mẫu field-chọn-từ-danh-mục này lấy theo
  // đúng API/cột đã dùng ở liên kết NCC↔Khách hàng trong module.danhmuc.js (optionsApi kiểu cũ),
  // viết tay ở đây vì openTaiKhoanKhachForm không đi qua bộ field-descriptor chung.
  async function openTaiKhoanKhachForm(row, perm) {
    const isEdit = !!row;
    /* v9.11: `.catch` cho khớp các chỗ khác trong chính file này (đều đã có). Người bán hàng không
       được cấp phân hệ Danh mục thì form này ném lỗi giữa chừng; suy biến êm hơn: ô liên kết khách
       hàng rỗng, phần còn lại của form vẫn dùng được. Cùng bệnh "mượn route phân hệ khác" (v9.11). */
    const dsKhachHang = (await apiGet('/api/danhmuc/khachhang').catch(() => ({ data: [] }))).data || [];
    const khOptions = ['<option value="">— Không liên kết —</option>']
      .concat(dsKhachHang.map(k => `<option value="${k.KhachHangID}" ${row && String(row.KhachHangID) === String(k.KhachHangID) ? 'selected' : ''}>${escapeHtml(k.TenKhachHang)}</option>`))
      .join('');
    const modal = openModal(`
      <h3>${isEdit ? 'Sửa tài khoản khách' : 'Tạo tài khoản khách'}</h3>
      <form id="tkkForm">
        <div class="form-grid">
          <div class="form-row"><label>Tên đăng nhập *</label><input id="tkk_u" value="${escapeHtml(row ? row.TenDangNhap : '')}" ${isEdit ? 'disabled' : 'required'} placeholder="vd: shopanh"></div>
          <div class="form-row"><label>${isEdit ? 'Mật khẩu mới (để trống = giữ nguyên)' : 'Mật khẩu *'}</label><input type="text" id="tkk_p" placeholder="${isEdit ? 'Để trống nếu không đổi' : 'Tối thiểu 4 ký tự'}"></div>
          <div class="form-row"><label>Tên khách (hiện trên đơn) *</label><input id="tkk_ten" value="${escapeHtml(row ? row.TenKhach : '')}" required></div>
          <div class="form-row"><label>SĐT</label><input id="tkk_sdt" value="${escapeHtml(row ? (row.SDT || '') : '')}"></div>
          <div class="form-row"><label>Email</label><input id="tkk_em" value="${escapeHtml(row ? (row.Email || '') : '')}"></div>
          <div class="form-row"><label>Trạng thái</label><select id="tkk_tt" data-nosearch><option ${row && row.TrangThai === 'Tạm dừng' ? '' : 'selected'}>Hoạt động</option><option ${row && row.TrangThai === 'Tạm dừng' ? 'selected' : ''}>Tạm dừng</option></select></div>
          <div class="form-row"><label>Khách hàng (danh mục)</label><select id="tkk_khid">${khOptions}</select></div>
        </div>
        <div class="form-row"><label>Địa chỉ</label><input id="tkk_dc" value="${escapeHtml(row ? (row.DiaChi || '') : '')}"></div>
        <div class="form-row"><label>Ghi chú</label><input id="tkk_gc" value="${escapeHtml(row ? (row.GhiChu || '') : '')}"></div>
        <p class="empty-hint" style="text-align:left;">Mật khẩu được mã hóa khi lưu — sau này không xem lại được, chỉ đặt lại mật khẩu mới. Hãy gửi khách ngay sau khi tạo.</p>
        <p class="empty-hint" style="text-align:left;">Liên kết "Khách hàng (danh mục)" để đơn khách đặt qua tài khoản này khớp thẳng vào đúng khách trong Danh mục khách hàng (xem công nợ, lịch sử...). Chưa có trong danh mục thì để "— Không liên kết —", tạo bổ sung sau.</p>
        <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancel">Hủy</button><button type="submit" class="btn">Lưu</button></div>
      </form>`);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    modal.querySelector('#tkkForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        tenDangNhap: (modal.querySelector('#tkk_u').value || '').trim(),
        matKhau: modal.querySelector('#tkk_p').value || '',
        tenKhach: (modal.querySelector('#tkk_ten').value || '').trim(),
        sdt: (modal.querySelector('#tkk_sdt').value || '').trim() || null,
        email: (modal.querySelector('#tkk_em').value || '').trim() || null,
        diaChi: (modal.querySelector('#tkk_dc').value || '').trim() || null,
        trangThai: modal.querySelector('#tkk_tt').value,
        ghiChu: (modal.querySelector('#tkk_gc').value || '').trim() || null,
        khachHangId: modal.querySelector('#tkk_khid').value || null
      };
      if (!isEdit && payload.matKhau.length < 4) { toast('Mật khẩu tối thiểu 4 ký tự.', 'error'); return; }
      try {
        if (isEdit) await apiPut('/api/khohang/taikhoankhach/' + row.TaiKhoanKhachID, payload);
        else await apiPost('/api/khohang/taikhoankhach', payload);
        closeModal(); toast('Đã lưu tài khoản khách.', 'success'); renderTaiKhoanKhach(perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // v5.41.4: 2 cột đơn vị hiện tồn ở ĐÚNG cột đơn vị của mặt hàng (cột kia để trống), không quy đổi chéo.
  // (Đã bỏ helper tonQuyDoiHtml — logic đặt cột nằm ngay trong renderItems bên dưới.)

  /* v8.17 — Nguyen test bản v8.16 (tải TỪNG ảnh một, xem ghi chú cũ đã xóa) thấy trên điện thoại:
     Safari không tự lưu (phải bấm Lưu thủ công từng cái, chậm) VÀ mở ảnh = điều hướng cả trang nên
     vòng lặp chỉ chạy được đúng 1 ảnh đầu rồi dừng. Đổi hẳn sang tải 1 file NÉN (.zip) DUY NHẤT —
     server đóng gói (xem route /api/khohang/items/anh-ton-kho.zip) — không còn mở/điều hướng ảnh nào
     giữa chừng nên cả 2 vấn đề trên biến mất, và không cần "nút thoát" nào vì không có ảnh nào tự mở.
     Kích hoạt tải bằng <a> ẩn (giống hệt cách nút "⬇️ Xuất Excel" đã dùng — Content-Disposition:
     attachment ở response khiến trình duyệt tải file thay vì điều hướng trang). */
  function taiFileVeMay(url) {
    const a = document.createElement('a');
    a.href = url;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* v8.19: Nguyen xác nhận v8.17 (.zip) ĐÃ deploy + đã thử thật, nhưng mở app kiểu "Thêm vào màn
       hình chính" (PWA standalone, không có thanh địa chỉ/nút Back của trình duyệt) trên Chrome mobile
       thì bấm tải .zip ra một "màn tải file" không có nút thoát. taiFileVeMay() ở trên tải .zip bằng
       ĐIỀU HƯỚNG (a.click() không có thuộc tính download, dựa vào Content-Disposition) — nghi vấn CHÍNH
       là kiểu điều hướng này, trong khung standalone không có chrome trình duyệt bao quanh, mở ra một
       màn hình tải file không có gì để đóng ngoài nút Back vật lý/cử chỉ của Android (không phải lỗi
       code, mà do PWA standalone không có UI điều hướng — trang web không chèn được nút vào đó).
     Nguyen tự đề xuất: mobile tải TỪNG ảnh về album, máy tính vẫn tải .zip. Hàm dưới đây tải từng ảnh
     bằng thuộc tính download (KHÔNG điều hướng trang — khác hẳn cách taiFileVeMay() tải .zip ở trên),
     nên về lý thuyết không rơi vào tình huống "điều hướng vào màn hình standalone không lối thoát" nói
     trên. GIẢ ĐỊNH CHƯA KIỂM CHỨNG được trên máy thật (phiên này không có thiết bị/bash để thử): Android
     Chrome thường tôn trọng thuộc tính download và tự lưu ngầm, không mở/điều hướng ảnh ra màn hình nào.
     Nếu Nguyen thử vẫn thấy y hệt vấn đề cũ của v8.16 (Safari không tự lưu, chỉ tải được ảnh đầu) thì
     đây không phải do "toàn màn hình .zip" như nghi vấn, mà do chính thuộc tính download cũng không
     được tôn trọng trên máy đó — cần báo lại, ĐỪNG tự đoán sửa tiếp lần 3 mà không có thêm thông tin cụ
     thể (loại máy, phiên bản Chrome, ảnh chụp màn hình lúc lỗi). */
  function tenFileTaiVe(ten, linkAnh) {
    const m = String(linkAnh || '').match(/\.[a-zA-Z0-9]+($|\?)/);
    return ten + (m ? m[0].replace(/\?$/, '') : '.jpg');
  }
  async function taiTungAnhVeMay(ds) {
    for (const c of ds) {
      const a = document.createElement('a');
      a.href = c.linkAnh;
      a.download = tenFileTaiVe(c.ten, c.linkAnh);
      document.body.appendChild(a);
      a.click();
      a.remove();
      await new Promise(res => setTimeout(res, 400));   // giãn cách để trình duyệt không chặn "tải nhiều file"
    }
  }

  /* v8.20: taiTungAnhVeMay() (thuộc tính download, v8.19) Nguyen test lại vẫn lỗi Y HỆT v8.16 — hoá ra
     Nguyen dùng "iOS Chrome", mà iOS BẮT BUỘC mọi trình duyệt (kể cả Chrome) dùng chung engine WebKit
     của chính Safari (quy định của Apple) — nên "đổi tên trình duyệt" không đổi được hành vi tải file
     trên iOS, y hệt Safari ở v8.16 (xem [[reference_qlnoibo_ios_webkit_dung_chung_engine]] trong bộ
     nhớ làm việc). Đây là lượt thất bại thứ 2 CÙNG 1 gốc — KHÔNG đoán vá thêm bằng cùng kỹ thuật, đã
     hỏi Nguyen chọn hướng khác hẳn: đổi sang Web Share API.
     Cách này KHÔNG dùng `download`/điều hướng nữa — fetch từng ảnh thành Blob/File rồi giao thẳng cho
     HỘP THOẠI CHIA SẺ GỐC của hệ điều hành (navigator.share), người dùng tự chọn đích lưu (Photos trên
     iOS, Google Photos/Thư viện trên Android) — cùng 1 cơ chế trên cả 2 nền tảng vì đây là API chuẩn
     của trình duyệt giao tiếp với hệ điều hành, không phải hành vi tự chế của web app.
     v8.23: BẢN ĐẦU chia nhỏ từng lô 20 ảnh, gọi navigator.share() NHIỀU LẦN (mỗi lô 1 lần) — Nguyen
     test với >20 ảnh: lô đầu chia sẻ được, nhưng lô 2 lại rơi về hộp thoại tải file của trình duyệt
     (taiTungAnhVeMay() fallback). ĐÚNG rủi ro đã cảnh báo trước (mục 2 cũ): sau khi hộp thoại chia sẻ
     của lô 1 đóng lại, "user activation" của cú bấm nút gốc đã hết hạn — gọi navigator.share() LẦN 2
     trong CÙNG một hàm (không phải do bấm nút mới) bị trình duyệt từ chối, ném lỗi, rơi vào catch ở
     handler và lùi về tải-từng-ảnh cho TOÀN BỘ danh sách (giải thích đúng hiện tượng "tải 20 xong lại
     ra hộp thoại tải file"). Nguyen yêu cầu: không giới hạn số lượng, tải hết một lần. SỬA: bỏ hẳn việc
     chia lô — dựng TẤT CẢ ảnh thành File rồi gọi navigator.share() ĐÚNG 1 LẦN DUY NHẤT cho cả danh sách,
     tránh hẳn tình huống gọi share() lần 2 mất user-activation. Đánh đổi: danh sách rất lớn (hàng trăm
     ảnh) dựng cùng lúc thành Blob có thể chậm/nặng bộ nhớ hơn — chưa có giới hạn cứng nào khác ngoài hộp
     thoại xác nhận đã có sẵn khi ds.length > 150 (báo trước, không tự chặn). CHƯA test lại trên thiết bị
     thật lần sửa này. */
  async function anhThanhFile(c) {
    const res = await fetch(c.linkAnh);
    if (!res.ok) throw new Error('Không tải được ảnh: ' + c.ten);
    const blob = await res.blob();
    return new File([blob], tenFileTaiVe(c.ten, c.linkAnh), { type: blob.type || 'image/jpeg' });
  }
  async function chiaSeAnhVeMay(ds) {
    const files = await Promise.all(ds.map(anhThanhFile));
    if (!navigator.canShare({ files })) throw new Error('Trình duyệt không hỗ trợ chia sẻ nhiều ảnh cùng lúc.');
    try {
      await navigator.share({ files, title: 'Ảnh màu còn tồn kho' });
    } catch (err) {
      if (err && err.name === 'AbortError') return;   // người dùng tự bấm Hủy — dừng hẳn, không phải lỗi
      throw err;
    }
  }

  /* v11.73 (Nguyen 30/12: "thẻ kho hàng hóa thêm cột vị trí dãy hàng. tôi sẽ đưa sơ đồ lên để đánh dấu vị trí"): cột
     TheKhoHangHoa.ViTriKho (migration_v944). Cờ: null = chưa hỏi máy chủ (form mở từ màn khác), false = chưa có cột (khoá ô
     + nhắc chạy migration — §0.1-3), true = có. Danh sách vị trí đã dùng để gợi ý gõ THỐNG NHẤT (sơ đồ kho bước 2 gắn theo chuỗi). */
  let coCotViTriKho = null, dsViTriKhoDaDung = [];
  async function renderItems(perm) {
    const body = document.getElementById('khBody');
    // v8.97: ?nguon=1 — chỉ tab này cần danh sách lệnh SX + phiếu nhập theo mã; các màn khác gọi
    // /items không có cờ để không gánh thêm dữ liệu. Backend cũ bỏ qua cờ ⇒ cột lùi về MaDH của view.
    const res = await apiGet('/api/khohang/items?nguon=1');
    const { chiTiet } = res.data;
    /* ⚠️ v7.85 — CHỖ DUY NHẤT lọc bỏ mã đã ẩn (migration_v697, cờ TheKhoHangHoa.AnTheKho).
       Nguyen: bỏ tích "Tạo thẻ kho" khi sửa phiếu nhập ⇒ mã đó không nằm trong danh sách Thẻ kho
       nữa, nhưng MÃ HÀNG VÀ TỒN KHO GIỮ NGUYÊN. Nên lọc ở đây chứ KHÔNG lọc ở backend: cùng một
       endpoint `/api/khohang/items` đang nuôi cả Bán hàng, Đơn khách, Báo giá, Hàng mẫu — lọc ở
       backend là hàng vừa nhập biến mất khỏi màn Bán hàng.
       Muốn hiện lại: sửa phiếu nhập kho, tích lại ô "Tạo thẻ kho luôn khi lưu". */
    const tatCaMa = res.data.tongHop || [];
    const tongHop = tatCaMa.filter(r => !Number(r.AnTheKho));
    const soMaAn = tatCaMa.length - tongHop.length;
    if (res.data.tyLeCK) tyLeCK = res.data.tyLeCK;   // v6.21: tỷ lệ CK dùng chung
    // v5.4 (muc 1): "Loai hang" (NhaSanXuat/DatNgoai) doi ten hien thi thanh "Nguon hang" de nhuong lai
    // nhan "Loai hang" cho truong nhom san pham MOI (TenNhom, vd Quan be trai/gai) - xem migration_v54.sql.
    // Dong het hang (TongTon<=0) to mau do + ghi chu "Het hang"/"Am kho" - CHI danh sach noi bo nay,
    // KHONG ap dung Catalogue (theo xac nhan cua nguoi dung, xem public.js/catalogue.js khong doi).
    const loaiList = [...new Set(tongHop.map(r => r.TenNhom).filter(Boolean))].sort();
    const dmList = [...new Set(tongHop.map(r => r.TenTheKho).filter(Boolean))].sort();
    /* v11.73: vị trí kho — cờ cột + danh sách vị trí đã dùng (lọc + gợi ý). */
    coCotViTriKho = res.data.coViTriKho === undefined ? null : !!res.data.coViTriKho;
    const dsViTri = [...new Set(tongHop.map(r => r.ViTriKho).filter(Boolean))].sort();
    dsViTriKhoDaDung = dsViTri;
    const oViTriHtml = (v) => `<span class="kh-vitri-text">${v ? escapeHtml(v) : '<span style="color:#bbb;">' + (coCotViTriKho === false ? '— chưa có cột —' : '— chưa có —') + '</span>'}</span>`
      + (perm.canEdit && coCotViTriKho !== false ? ' <button type="button" class="btn small secondary act-vitri" title="Sửa vị trí trong kho (dãy / kệ)" style="padding:1px 6px;margin-left:4px;">✎</button>' : '');
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <input type="text" id="khSearch" placeholder="Tìm mã hàng / tên hàng / mã vạch / lệnh SX / số phiếu nhập...">
        ${/* v9.51: quét tem bằng camera để TÌM mã hàng trong danh sách (điền chuỗi đọc được vào ô tìm). */''}
        <button type="button" class="btn small secondary" id="khQuetTim" title="Quét mã vạch trên tem bằng camera để tìm mã hàng">📷</button>
        <select id="khLoai"><option value="">-- Loại hàng --</option>${loaiList.map(x => `<option>${escapeHtml(x)}</option>`).join('')}</select>
        <select id="khDanhMuc"><option value="">-- Danh mục --</option>${dmList.map(x => `<option>${escapeHtml(x)}</option>`).join('')}</select>
        ${/* v11.73: lọc theo vị trí kho (dãy / kệ) + datalist gợi ý cho ô sửa tại dòng. */''}
        <select id="khViTri"><option value="">-- Vị trí kho --</option>${dsViTri.map(x => `<option>${escapeHtml(x)}</option>`).join('')}</select>
        <datalist id="dlViTriKho">${dsViTri.map(x => `<option value="${escapeHtml(x)}">`).join('')}</datalist>
        <a class="btn small secondary" href="/api/khohang/items/export">⬇️ Xuất Excel</a>
        ${/* v8.16: tải ảnh các màu CÒN TỒN KHO khớp đúng bộ lọc Loại hàng/Danh mục đang chọn ở 2 ô
             #khLoai/#khDanhMuc ngay bên trái nút này (không cần thêm ô ngày — tồn kho luôn tính tại
             thời điểm bấm tải, xem ghi chú ở route /api/khohang/items/anh-ton-kho). */''}
        <button type="button" class="btn small secondary" id="btnTaiAnhTon">📷 Tải ảnh màu còn tồn</button>
        ${/* v8.24: Nguyen — "danh sách thẻ kho hàng hóa thêm chức năng chuyển danh mục kho". Tick
             checkbox ở đầu mỗi dòng (có thêm ô "chọn tất cả dòng đang hiển thị" ở đầu bảng, tôn trọng
             bộ lọc Loại hàng/Danh mục/Tìm kiếm đang áp dụng), rồi bấm nút này để đổi Danh mục thẻ kho
             cho TẤT CẢ mã đã tick trong 1 lần — atomic ở backend (PUT /items/bulk-danhmuc), không lặp
             gọi API sửa từng mã. Nút disabled khi chưa tick dòng nào, tự cập nhật số lượng trong nhãn. */''}
        ${perm.canEdit ? '<button type="button" class="btn small secondary" id="btnChuyenDanhMuc" disabled>🔀 Chuyển danh mục</button>' : ''}
        ${perm.canCreate ? '<button type="button" class="btn small" id="btnAddNew" style="margin-left:auto;">+ Tạo thẻ kho mới</button>' : ''}
      </div>
      ${/* v7.85: nói rõ có bao nhiêu mã đang bị ẩn + chỉ đúng đường lấy lại — không thì người dùng
           đếm thiếu mã mà không biết vì sao, và cũng không biết mở lại ở đâu. */''}
      ${soMaAn ? `<div class="empty-hint" style="text-align:left;background:#fff8e1;border:1px solid #ffe0b2;border-radius:6px;padding:6px 10px;">
        Đang <b>ẩn ${fmtNumber(soMaAn)} mã</b> khỏi danh sách này (đã bỏ tích "Tạo thẻ kho" trên phiếu nhập).
        Mã hàng và tồn kho vẫn còn nguyên, bán hàng vẫn dùng được.
        Muốn hiện lại: vào tab <b>Phiếu nhập kho</b> → Sửa phiếu → tích lại <b>"Tạo thẻ kho luôn khi lưu"</b>.
      </div>` : ''}
      ${/* v6.21: tỷ lệ CK ĐÁNH CHUNG cho mọi mã hàng — sửa 1 chỗ, cả bảng + bảng kê in + Excel đổi theo. */''}
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#f8f9fa;">
        <b style="font-size:13px;">Tỷ lệ chiết khấu dùng chung:</b>
        <label style="font-size:13px;">CK shop <input type="number" id="ckShop" step="0.01" min="0" max="100" value="${tyLeCK.shop}" style="width:74px;"> %</label>
        <label style="font-size:13px;">CK NPP <input type="number" id="ckNPP" step="0.01" min="0" max="100" value="${tyLeCK.npp}" style="width:74px;"> %</label>
        ${perm.canEdit ? '<button type="button" class="btn small" id="btnLuuCK">💾 Lưu tỷ lệ</button>' : ''}
        <span class="empty-hint" style="padding:0;">Giá shop = Giá bán − CK shop. <b>Giá NPP = giá shop − CK NPP</b> (chiết khấu chồng, không tính lại trên giá bán).</span>
      </div>
      <table><thead><tr>${perm.canEdit ? `<th style="width:28px;"><input type="checkbox" id="khChonTatCa" title="Chọn tất cả dòng đang hiển thị"></th>` : ''}<th>Ảnh</th><th>Mã hàng</th><th>Tên hàng</th><th style="width:150px;">Mã vạch<div style="font-weight:400;font-size:11px;">(tem — dùng để quét)</div></th><th>Nguồn hàng</th><th>Loại hàng</th><th>Giá bán</th><th>Giá sau CK shop<div style="font-weight:400;font-size:11px;">(${fmtNumber(tyLeCK.shop)}%)</div></th><th>Giá sau CK NPP<div style="font-weight:400;font-size:11px;">(${fmtNumber(tyLeCK.npp)}% trên giá shop)</div></th><th>Giá vốn<div style="font-weight:400;font-size:11px;">(1 Cái)</div></th><th>Danh mục</th><th style="width:120px;">Vị trí kho<div style="font-weight:400;font-size:11px;">(dãy / kệ)</div></th><th>Tổng nhập<div style="font-weight:400;font-size:11px;">(theo Ri)</div></th><th>Tổng xuất<div style="font-weight:400;font-size:11px;">(theo Ri)</div></th><th>Tồn quy ra Cái</th><th>Tồn (Ri)</th><th>Khả dụng<div style="font-weight:400;font-size:11px;">(theo Ri, trừ đơn đang chờ)</div></th><th style="width:130px">Thao tác</th></tr></thead>
      <tbody>${tongHop.map(r => {
        const hetHang = Number(r.TongTon) <= 0;
        // v5.41.5: CẢ 2 cột đều hiện tồn quy đổi. ĐVT (Cái) = số cái; ĐVT (Ri) = số ri kèm hệ số "Ri{hệ số}".
        // Tồn lưu theo đơn vị chính (DonViCoBan): chính=Cái -> cái=tồn, ri=tồn÷hệ số (lẻ ghi "dư N Cái");
        // chính=Ri -> ri=tồn, cái=tồn×hệ số. Hệ số <=1 (không quy đổi ri) -> cột Ri hiện "—".
        const tonKho = Number(r.TongTon) || 0, heRi = Number(r.LoaiRi) || 1;
        const dvLaRi = donViChinhLaGop(r);   // v6.31: theo ĐVT quy đổi của mã hàng, không theo tên "Ri"

        const dvChinh = r.DonViCoBan || 'Cái';   // v6.23.1: đơn vị THẬT của Tổng nhập/xuất/khả dụng
        const tonBadge = tonKho < 0 ? '<span class="badge danger">Âm kho</span>' : (tonKho === 0 ? '<span class="badge danger">Hết hàng</span>' : '');
        const soCaiVal = dvLaRi ? tonKho * heRi : tonKho;
        let soRiHtml;
        if (heRi <= 1) soRiHtml = '—';
        else if (dvLaRi) soRiHtml = `${fmtNumber(tonKho)} Ri${heRi}`;
        // v6.27: nhãn phần dư lấy theo ĐVT chính thật (Cái / Bộ), không ghi cứng "Cái".
        else { const _ri = Math.trunc(tonKho / heRi), _du = tonKho - _ri * heRi; soRiHtml = `${fmtNumber(_ri)} Ri${heRi}${_du ? ` dư ${fmtNumber(_du)} ${escapeHtml(dvChinh)}` : ''}`; }
        const tdDvtCai = `${fmtNumber(soCaiVal)}${tonBadge ? ' ' + tonBadge : ''}`;
        const tdDvtRi = soRiHtml;
        // v8.97: ô tìm kiếm khớp MỌI lệnh đã nhập mã này (trước chỉ MaDH của thẻ tạo tay — hầu hết trống)
        // và MỌI số phiếu nhập kho — gõ "NK2600" là ra các mã của phiếu đó.
        const chuoiLenh = dsLenhSXCuaDong(r).map(l => l.MaDH).concat(dsPhieuNhapCuaDong(r).map(p => p.SoPhieu)).join(' ');
        return `<tr data-loai="${escapeHtml(r.TenNhom || '')}" data-dm="${escapeHtml(r.TenTheKho || '')}" data-vitri="${escapeHtml(r.ViTriKho || '')}" data-search="${escapeHtml(((r.MaHang || '') + ' ' + (r.TenHang || '') + ' ' + (r.MaBarcode || '') + ' ' + (r.ViTriKho || '') + ' ' + chuoiLenh).toLowerCase())}" ${hetHang ? 'style="background:#fdecea;"' : ''}>
        ${/* v8.24: checkbox chuyển danh mục hàng loạt — chỉ hiện khi có quyền Sửa (khớp điều kiện nút
             Chuyển danh mục và điều kiện quyền của backend PUT /items/bulk-danhmuc). */''}
        ${perm.canEdit ? `<td><input type="checkbox" class="kh-chon" data-id="${r.MaHangID}"></td>` : ''}
        ${/* v6.07: ô ảnh nhỏ dùng ẢNH XEM TRƯỚC 160px + loading="lazy" (trước tải đúng file gốc, có ảnh
             vài MB cho 1 ô 40px -> danh sách vài trăm dòng là tải hàng trăm MB). Bấm phóng to vẫn ảnh GỐC
             qua data-src. */''}
        <td>${r.AnhDaiDien ? `<img class="thumb act-zoom-main" loading="lazy" decoding="async" data-src="${escapeHtml(r.AnhDaiDien)}" data-title="${escapeHtml(r.MaHang)}" src="${escapeHtml(anhNho(r.AnhDaiDien, 160))}" style="cursor:pointer;" title="Bấm để phóng to">` : ''}</td>
        ${/* v7.08: BỎ dòng "+ N <ĐVT> từ phiếu nhập" dưới mã hàng. Mã đã có thẻ kho thì cột Tổng nhập
             và Tồn đã gồm sẵn phần của phiếu, ghi thêm chỉ làm rối bảng.
             GIỮ dòng "⏳ chưa tạo thẻ kho": lúc đó 3 cột số đều bằng 0 nên không nói rõ là người dùng
             tưởng hàng chưa vào kho. */''}
        <td><a href="javascript:void(0)" class="act-open-hist" data-mahang="${escapeHtml(r.MaHang)}" title="Xem lịch sử &amp; chi tiết theo màu">${escapeHtml(r.MaHang)}</a>${
          Number(r.TongNhapTuPhieu) && Number(r.TongTon) === 0
            ? `<div style="font-size:11px;color:#8a6d3b;">⏳ chưa tạo thẻ kho · phiếu nhập ${fmtNumber(r.TongNhapTuPhieu)} ${escapeHtml(r.DonViCoBan || 'Cái')}</div>`
            : ''
        }</td>
        <td>${escapeHtml(r.TenHang)}</td>
        ${/* v9.51: MÃ VẠCH sửa ngay tại dòng (✎ → ô nhập + 📷 quét tem + 💾). Chỉ ghi đúng cột MaBarcode qua
             PUT /items/:id/mavach, không đi qua PUT /items/:id (xem ghi chú ở backend). */''}
        <td class="kh-mavach" data-id="${r.MaHangID}" data-mahang="${escapeHtml(r.MaHang)}" data-mavach="${escapeHtml(r.MaBarcode || '')}">
          <span class="kh-mavach-text" style="font-family:monospace;">${r.MaBarcode ? escapeHtml(r.MaBarcode) : '<span style="color:#bbb;">— chưa có —</span>'}</span>
          ${perm.canEdit ? `<button type="button" class="btn small secondary act-mavach" title="Sửa / quét mã vạch của tem" style="padding:1px 6px;margin-left:4px;">✎</button>` : ''}
        </td>
        ${/* v8.97: nhãn + danh sách lệnh SX bấm được (xem oNguonHangHtml). */''}
        <td>${oNguonHangHtml(r)}</td>
        <td>${escapeHtml(r.TenNhom || '')}</td>
        <td>${fmtNumber(r.GiaBan)}</td>
        <td><b>${fmtNumber(giaShopSauCK(r.GiaBan))}</b></td>
        <td><b>${fmtNumber(giaNPPSauCK(r.GiaBan))}</b></td>
        ${/* v10.49 — GIÁ VỐN (Nguyen 3/12). Nguồn: bảng GiaVonHangHoa (nạp từ phiếu nhập NCC / lệnh
             SX / khai tay) — cùng nguồn với màn Báo cáo › Giá vốn, KHÔNG tính lại ở đây.
             🔴 `null` = CHƯA KHAI, khác hẳn khai đúng bằng 0 ⇒ hiện "— chưa khai —", không in "0"
             (luật của baocao.js — in 0 là kế toán tưởng hàng không có giá vốn).
             🔴 Ghi rõ "1 Cái" ở tiêu đề: GiaVonHangHoa lưu giá của MỘT ĐƠN VỊ GỐC; mã bán theo Ri mà
             để trần là người đọc nhân nhầm hệ số. Muốn sửa giá vốn thì vào Báo cáo › Giá vốn. */''}
        <td style="text-align:right;">${r.GiaVon == null
          ? '<span style="color:#9aa0a6;font-size:12px;">— chưa khai —</span>'
          : fmtNumber(r.GiaVon) + (r.GiaVonNguon ? `<div style="font-weight:400;font-size:11px;color:#5f6368;">${escapeHtml(r.GiaVonNguon)}</div>` : '')}</td>
        ${/* v6.23.1: GHI RÕ ĐƠN VỊ cạnh Tổng nhập / Tổng xuất / Khả dụng. 3 số này lưu theo ĐƠN VỊ
             CHÍNH của TỪNG mã hàng (Cái hoặc Ri) — trước đây để trần nên mã khai đơn vị chính = Ri mà
             số liệu thực chất là Cái sẽ bị đọc nhầm (và 2 cột ĐVT quy đổi cũng nhân sai theo). */''}
        <td>${escapeHtml(r.TenTheKho)}</td>
        ${/* v11.73: VỊ TRÍ TRONG KHO (dãy / kệ) sửa ngay tại dòng như Mã vạch — PUT /items/:id/vitri (một cột). Chưa chạy
             migration_v944 thì ghi "— chưa có cột —" và không có nút ✎. */''}
        <td class="kh-vitri" data-id="${r.MaHangID}" data-mahang="${escapeHtml(r.MaHang)}" data-vitri="${escapeHtml(r.ViTriKho || '')}">${oViTriHtml(r.ViTriKho)}</td>
        <td>${oSoRi(r.TongNhap, r)}</td>
        <td>${oSoRi(r.TongXuat, r)}</td>
        <td>${tdDvtCai}</td>
        <td>${tdDvtRi}</td>
        ${/* v6.23: KHẢ DỤNG = tồn − đang giữ cho các đơn khách đặt chưa xuất phiếu bán hàng. */''}
        <td>${oSoRi(r.TonKhaDung, r, true)}${Number(r.DangGiu) ? `<div style="font-size:11px;color:#e37400;">đang giữ ${soTheoRi(dvLaRi ? Number(r.DangGiu) * heRi : Number(r.DangGiu), heRi).chinh}</div>` : ''}</td>
        <td>
          ${/* v6.71: NÚT BẬT/TẮT NGAY TẠI DÒNG — không phải mở form Sửa chỉ để giấu một mã.
               Trạng thái đọc thẳng từ dữ liệu (CongKhai), bấm là gọi PUT rồi vẽ lại theo kết quả thật,
               KHÔNG tự lật màu ở client trước — lật trước mà lưu hỏng thì màn hình nói dối. */''}
          ${perm.canEdit ? `<button type="button" class="btn small ${Number(r.CongKhai) ? '' : 'secondary'} act-public"
              data-id="${r.MaHangID}" data-mahang="${escapeHtml(r.MaHang)}" data-dang="${Number(r.CongKhai) ? 1 : 0}"
              title="${Number(r.CongKhai) ? 'Đang hiện trên catalogue — bấm để ẩn' : 'Đang ẩn khỏi catalogue — bấm để hiện'}"
              >${Number(r.CongKhai) ? '🌐 Public' : '🔒 Ẩn'}</button>` : ''}
          ${perm.canEdit ? `<button class="btn small secondary act-edit" data-id="${r.MaHangID}">Sửa</button>` : ''}
          ${perm.canDelete ? `<button type="button" class="btn small danger act-del" data-id="${r.MaHangID}" data-mahang="${escapeHtml(r.MaHang)}">Xóa</button>` : ''}
        </td>
      </tr>`;
      /* v10.49: +1 cột Giá vốn ⇒ colspan 17/16 → 18/17; v11.73: +1 cột Vị trí kho ⇒ 19/18. Lệch số này thì dòng
         "Chưa có thẻ kho nào" không trải hết bảng. (Comment THƯỜNG — chỗ này đang ở trong BIỂU THỨC JS, không phải ở cấp
         template literal, nên tuyệt đối không dùng dollar-ngoặc.) */
      }).join('') || `<tr><td colspan="${perm.canEdit ? 19 : 18}" class="empty-hint">Chưa có thẻ kho nào</td></tr>`}</tbody></table>`;

    // Luu y: truyen null (KHONG phai chiTiet) khi tao moi - chiTiet la mang mau CUA TAT CA ma hang,
    // truyen nham vao day se lam form "Tao the kho moi" hien sot mau cua nhung ma hang khac (bug cu).
    // v6.21: lưu tỷ lệ CK dùng chung (MERGE ở backend nên không cần migration).
    const btnLuuCK = body.querySelector('#btnLuuCK');
    if (btnLuuCK) btnLuuCK.addEventListener('click', async () => {
      const shop = body.querySelector('#ckShop').value, npp = body.querySelector('#ckNPP').value;
      try {
        const r = await apiPut('/api/khohang/cauhinh-ck', { shop, npp });
        tyLeCK = r.data || tyLeCK;
        toast('Đã lưu tỷ lệ chiết khấu — áp cho TẤT CẢ mã hàng.', 'success');
        renderItems(perm);
      } catch (err) { toast(err.message, 'error'); }
    });
    /* v8.16/8.17 — Nguyen: "tải ảnh các màu còn của các mã hàng còn trong kho về máy theo lựa chọn
       loại hàng, danh mục hàng". Dùng ĐÚNG giá trị đang chọn ở #khLoai/#khDanhMuc (2 ô lọc có sẵn của
       chính bảng này): gọi API JSON trước để biết có bao nhiêu ảnh (báo lỗi nếu rỗng, hỏi lại nếu quá
       nhiều), rồi tải 1 file .zip DUY NHẤT chứa hết ảnh (route /anh-ton-kho.zip, server đóng gói).
       v8.17: đã BỎ cách tải từng ảnh một của v8.16 — Nguyen test trên điện thoại thấy Safari không tự
       lưu (phải bấm Lưu thủ công từng cái) và chỉ tải được đúng 1 ảnh đầu rồi dừng (mở ảnh = điều
       hướng cả trang, vòng lặp JS bị ngắt giữa chừng). 1 file zip duy nhất tránh được cả 2 vấn đề. */
    const btnTaiAnhTon = body.querySelector('#btnTaiAnhTon');
    if (btnTaiAnhTon) btnTaiAnhTon.addEventListener('click', async () => {
      const loaiHang = body.querySelector('#khLoai').value;
      const danhMuc = body.querySelector('#khDanhMuc').value;
      const nhanGoc = btnTaiAnhTon.textContent;
      btnTaiAnhTon.disabled = true;
      btnTaiAnhTon.textContent = 'Đang tìm ảnh...';
      try {
        const qs = new URLSearchParams();
        if (loaiHang) qs.set('loaiHang', loaiHang);
        if (danhMuc) qs.set('danhMuc', danhMuc);
        const qsStr = qs.toString();
        const r = await apiGet('/api/khohang/items/anh-ton-kho' + (qsStr ? '?' + qsStr : ''));
        const ds = r.data || [];
        if (!ds.length) { toast('Không có màu nào còn tồn kho VÀ có sẵn ảnh khớp bộ lọc đang chọn.', 'error'); return; }
        // v8.19: mốc ≤900px dùng LẠI đúng ngưỡng "mobile" chung của toàn hệ thống (xem __gioTheoDoiStt/
        // heHep trong common.js) — không tự đặt ngưỡng riêng cho mỗi tính năng.
        const laDienThoai = (window.innerWidth || document.documentElement.clientWidth || 0) <= 900;
        if (laDienThoai) {
          if (ds.length > 150 && !confirm(`Có ${ds.length} ảnh khớp bộ lọc — có thể mất thời gian.\n\nNên thu hẹp bộ lọc (chọn Loại hàng/Danh mục) trước.\n\nVẫn tải hết ${ds.length} ảnh?`)) return;
          // v8.20: ưu tiên Web Share API (xem comment đầy đủ ở chỗ khai báo chiaSeAnhVeMay) — chỉ lùi
          // về cách tải bằng <a download> (v8.19, biết có thể không ổn định trên iOS) khi trình duyệt
          // không có navigator.share/canShare, hoặc khi share() tự báo lỗi giữa chừng.
          if (navigator.share && navigator.canShare) {
            try {
              toast(`Đang chuẩn bị ${ds.length} ảnh...`, 'success');
              await chiaSeAnhVeMay(ds);
              toast('Xong — kiểm tra trong Ảnh/Photos (hoặc nơi bạn vừa chọn lưu).', 'success');
            } catch (err) {
              toast('Chia sẻ ảnh không thành công (' + err.message + ') — thử lại bằng cách tải từng ảnh...', 'error');
              await taiTungAnhVeMay(ds);
              toast('Đã tải xong.', 'success');
            }
          } else {
            toast(`Trình duyệt này chưa hỗ trợ chia sẻ nhiều ảnh — đang tải từng ảnh (có thể không ổn định trên iOS).`, 'success');
            await taiTungAnhVeMay(ds);
            toast('Đã tải xong.', 'success');
          }
        } else {
          if (ds.length > 150 && !confirm(`Có ${ds.length} ảnh khớp bộ lọc — file nén tải về sẽ khá nặng, có thể mất thời gian.\n\nNên thu hẹp bộ lọc (chọn Loại hàng/Danh mục) trước.\n\nVẫn tải hết ${ds.length} ảnh?`)) return;
          toast(`Đang đóng gói ${ds.length} ảnh — chờ trình duyệt tải file .zip xuống.`, 'success');
          taiFileVeMay('/api/khohang/items/anh-ton-kho.zip' + (qsStr ? '?' + qsStr : ''));
        }
      } catch (err) { toast(err.message, 'error'); }
      finally { btnTaiAnhTon.disabled = false; btnTaiAnhTon.textContent = nhanGoc; }
    });
    /* v8.24: checkbox chuyển danh mục hàng loạt — cập nhật nhãn/disable nút theo số dòng đang tick,
       và ô "chọn tất cả" chỉ tác động các dòng ĐANG HIỂN THỊ (tôn trọng bộ lọc Loại hàng/Danh mục/Tìm
       kiếm hiện tại — applyKhFilter() chỉ ẩn bằng style.display, không gỡ khỏi DOM). Dòng đã tick rồi
       bị lọc ẩn đi vẫn GIỮ NGUYÊN trạng thái tick (không tự bỏ tick) — người dùng lọc qua lọc lại để
       gom nhiều nhóm mã khác nhau vẫn cộng dồn được lựa chọn. */
    const btnChuyenDanhMuc = body.querySelector('#btnChuyenDanhMuc');
    function capNhatNutChuyenDanhMuc() {
      if (!btnChuyenDanhMuc) return;
      const soChon = body.querySelectorAll('.kh-chon:checked').length;
      btnChuyenDanhMuc.disabled = !soChon;
      btnChuyenDanhMuc.textContent = soChon ? `🔀 Chuyển danh mục (${soChon})` : '🔀 Chuyển danh mục';
    }
    body.querySelectorAll('.kh-chon').forEach(chk => chk.addEventListener('change', capNhatNutChuyenDanhMuc));
    const khChonTatCa = body.querySelector('#khChonTatCa');
    if (khChonTatCa) khChonTatCa.addEventListener('change', () => {
      body.querySelectorAll('table tbody tr').forEach(tr => {
        if (tr.style.display === 'none') return;   // dòng đang bị bộ lọc ẩn -> không đụng tới
        const chk = tr.querySelector('.kh-chon');
        if (chk) chk.checked = khChonTatCa.checked;
      });
      capNhatNutChuyenDanhMuc();
    });
    if (btnChuyenDanhMuc) btnChuyenDanhMuc.addEventListener('click', () => {
      const idsChon = [...body.querySelectorAll('.kh-chon:checked')].map(chk => Number(chk.dataset.id));
      if (!idsChon.length) return;
      openChuyenDanhMucModal(idsChon, perm);
    });
    /* v6.71: bật/tắt công khai ngay tại dòng. Chỉ gửi đúng trường `congKhai` — backend giữ nguyên
       mọi trường khác (ISNULL), nên không có chuyện bấm nút này lại làm rơi dữ liệu ô nào khác. */
    body.querySelectorAll('.act-public').forEach(btn => btn.addEventListener('click', async () => {
      const bat = btn.dataset.dang !== '1';
      btn.disabled = true;
      try {
        await apiPut('/api/khohang/items/' + btn.dataset.id + '/congkhai', { congKhai: bat });
        toast(`${btn.dataset.mahang}: ${bat ? 'đã HIỆN trên catalogue' : 'đã ẨN khỏi catalogue'}.`, 'success');
        renderItems(perm);
      } catch (err) { btn.disabled = false; toast(err.message, 'error'); }
    }));
    /* ============================================================================================
       v9.51 — MÃ VẠCH NGAY TẠI DÒNG: bấm ✎ → ô nhập thay chỗ chữ, kèm 📷 (quét tem bằng camera, một
       lần là điền) · 💾 lưu · ✕ bỏ. Lưu qua PUT /items/:id/mavach (chỉ một cột). Không vẽ lại cả bảng
       sau khi lưu — chỉ đổi chữ + data-mavach + data-search của dòng đó (bảng vài trăm dòng, đang lọc).
       Trùng mã vạch với mã khác → máy chủ trả 409, ô nhập giữ nguyên để sửa.
       ============================================================================================ */
    function moSuaMaVach(td) {
      if (td.querySelector('.kh-mavach-input')) return;   // đang mở rồi
      const cu = td.dataset.mavach || '';
      const goc = td.innerHTML;
      td.innerHTML = `<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
          <input type="text" class="kh-mavach-input" value="${escapeHtml(cu)}" maxlength="50" placeholder="mã vạch trên tem" style="width:120px;font-family:monospace;">
          <button type="button" class="btn small secondary kh-mavach-quet" title="Quét tem bằng camera">📷</button>
          <button type="button" class="btn small kh-mavach-luu" title="Lưu">💾</button>
          <button type="button" class="btn small secondary kh-mavach-huy" title="Bỏ">✕</button>
        </div>`;
      const inp = td.querySelector('.kh-mavach-input');
      const dong = () => { td.innerHTML = goc; noiNutMaVach(td); };
      td.querySelector('.kh-mavach-huy').addEventListener('click', dong);
      td.querySelector('.kh-mavach-quet').addEventListener('click', () => {
        openQrScanner((text) => { inp.value = String(text || '').trim(); inp.focus(); }, {
          maVach: true, tieuDe: 'Quét mã vạch trên tem — ' + td.dataset.mahang,
          huongDan: 'Đưa <b>mã vạch trên tem</b> của mã <b>' + escapeHtml(td.dataset.mahang) + '</b> vào khung ngang. Đọc được là tự điền vào ô, bấm 💾 để lưu.'
        });
      });
      const luu = async () => {
        const moi = inp.value.trim();
        const nutLuu = td.querySelector('.kh-mavach-luu');
        nutLuu.disabled = true;
        try {
          const r = await apiPut('/api/khohang/items/' + td.dataset.id + '/mavach', { maBarcode: moi });
          const daLuu = (r.data && r.data.MaBarcode) || '';
          td.dataset.mavach = daLuu;
          const tr = td.closest('tr');
          if (tr) tr.dataset.search = ((tr.dataset.search || '').replace(' ' + cu.toLowerCase() + ' ', ' ') + ' ' + daLuu.toLowerCase()).trim();
          const it = tongHop.find(x => String(x.MaHangID) === td.dataset.id);
          if (it) it.MaBarcode = daLuu || null;
          td.innerHTML = `<span class="kh-mavach-text" style="font-family:monospace;">${daLuu ? escapeHtml(daLuu) : '<span style="color:#bbb;">— chưa có —</span>'}</span>`
            + ` <button type="button" class="btn small secondary act-mavach" title="Sửa / quét mã vạch của tem" style="padding:1px 6px;margin-left:4px;">✎</button>`;
          noiNutMaVach(td);
          toast(`${td.dataset.mahang}: ${daLuu ? 'mã vạch = ' + daLuu : 'đã xóa mã vạch'}.`, 'success');
        } catch (err) { nutLuu.disabled = false; toast(err.message, 'error'); inp.focus(); }
      };
      td.querySelector('.kh-mavach-luu').addEventListener('click', luu);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); luu(); } else if (e.key === 'Escape') { e.preventDefault(); dong(); } });
      inp.focus(); inp.select();
    }
    function noiNutMaVach(td) {
      const b = td.querySelector('.act-mavach');
      if (b) b.addEventListener('click', () => moSuaMaVach(td));
    }
    body.querySelectorAll('td.kh-mavach').forEach(noiNutMaVach);
    /* ============================================================================================
       v11.73 — VỊ TRÍ KHO ngay tại dòng: ✎ → ô nhập (datalist các vị trí đã có để gõ THỐNG NHẤT — sơ đồ kho bước 2 gắn
       theo đúng chuỗi này) · 💾 · ✕. Lưu qua PUT /items/:id/vitri (một cột). Không vẽ lại cả bảng — chỉ đổi chữ +
       data-vitri + data-search của dòng đó, y như Mã vạch ở trên.
       ============================================================================================ */
    function moSuaViTri(td) {
      if (td.querySelector('.kh-vitri-input')) return;   // đang mở rồi
      const cu = td.dataset.vitri || '';
      const goc = td.innerHTML;
      td.innerHTML = `<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
          <input type="text" class="kh-vitri-input" list="dlViTriKho" value="${escapeHtml(cu)}" maxlength="100" placeholder="VD: Dãy A - Kệ 3" style="width:130px;">
          <button type="button" class="btn small kh-vitri-luu" title="Lưu">💾</button>
          <button type="button" class="btn small secondary kh-vitri-huy" title="Bỏ">✕</button>
        </div>`;
      const inp = td.querySelector('.kh-vitri-input');
      const dong = () => { td.innerHTML = goc; noiNutViTri(td); };
      td.querySelector('.kh-vitri-huy').addEventListener('click', dong);
      const luu = async () => {
        const nutLuu = td.querySelector('.kh-vitri-luu');
        nutLuu.disabled = true;
        try {
          const r = await apiPut('/api/khohang/items/' + td.dataset.id + '/vitri', { viTriKho: inp.value });
          const daLuu = (r.data && r.data.ViTriKho) || '';
          td.dataset.vitri = daLuu;
          const tr = td.closest('tr');
          if (tr) { tr.dataset.vitri = daLuu; tr.dataset.search = ((tr.dataset.search || '').replace(' ' + cu.toLowerCase() + ' ', ' ') + ' ' + daLuu.toLowerCase()).trim(); }
          const it = tongHop.find(x => String(x.MaHangID) === td.dataset.id);
          if (it) it.ViTriKho = daLuu || null;
          const dl = body.querySelector('#dlViTriKho');
          if (dl && daLuu && ![...dl.options].some(o => o.value === daLuu)) dl.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(daLuu)}">`);
          td.innerHTML = oViTriHtml(daLuu);
          noiNutViTri(td);
          toast(`${td.dataset.mahang}: ${daLuu ? 'vị trí = ' + daLuu : 'đã xóa vị trí'}.`, 'success');
        } catch (err) { nutLuu.disabled = false; toast(err.message, 'error'); inp.focus(); }
      };
      td.querySelector('.kh-vitri-luu').addEventListener('click', luu);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); luu(); } else if (e.key === 'Escape') { e.preventDefault(); dong(); } });
      inp.focus(); inp.select();
    }
    function noiNutViTri(td) {
      const b = td.querySelector('.act-vitri');
      if (b) b.addEventListener('click', () => moSuaViTri(td));
    }
    body.querySelectorAll('td.kh-vitri').forEach(noiNutViTri);
    /* v9.51: quét tem để TÌM — điền chuỗi đọc được vào ô tìm (data-search của dòng có cả mã vạch). */
    const btnQuetTim = body.querySelector('#khQuetTim');
    if (btnQuetTim) btnQuetTim.addEventListener('click', () => {
      openQrScanner((text) => {
        const o = body.querySelector('#khSearch');
        if (!o) return;
        o.value = String(text || '').trim();
        applyKhFilter();
        const conHien = [...body.querySelectorAll('table tbody tr')].filter(tr => tr.dataset.search !== undefined && tr.style.display !== 'none').length;
        toast(conHien ? `Tìm "${o.value}": ${conHien} mã hàng.` : `Không có mã hàng nào mang mã vạch "${o.value}" — bấm ✎ ở cột Mã vạch để gán cho mã hàng.`, conHien ? 'success' : 'error');
      }, { maVach: true, tieuDe: 'Quét mã vạch để tìm mã hàng', huongDan: 'Đưa mã vạch trên tem vào khung ngang — đọc được là lọc danh sách theo mã đó.' });
    });
    body.querySelectorAll('.act-edit').forEach(btn => btn.addEventListener('click', () => {
      const row = tongHop.find(r => String(r.MaHangID) === btn.dataset.id);
      /* v6.89: BỎ các dòng chỉ tồn tại trên PHIẾU NHẬP KHO (ID = null, chưa có trong thẻ kho).
         Form Sửa mà nhận chúng thì bấm Lưu sẽ INSERT thành dòng màu thật của thẻ kho — tức là phiếu
         nhập lại "chui" vào thẻ kho, đúng cái phải tránh. */
      openItemForm(row, perm, chiTiet.filter(c => c.MaHangID === row.MaHangID && c.ID != null))
        .catch(err => toast(err.message, 'error'));
    }));
    // v5.40: nút "+ Tạo thẻ kho mới" nằm ngay trong toolbar tab Thẻ kho / Tồn kho (đã bỏ tab tạo riêng).
    const btnAddNew = body.querySelector('#btnAddNew');
    if (btnAddNew) btnAddNew.addEventListener('click', () => openItemForm(null, perm, null).catch(err => toast(err.message, 'error')));
    // v5.3 (muc 2): xoa ma hang theo phan quyen - backend chan neu da co don dat hang lien ket.
    body.querySelectorAll('.act-del').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm(`Xóa thẻ kho "${btn.dataset.mahang}"? Chỉ xóa được nếu chưa có đơn khách đặt hàng nào liên kết.`)) return;
      try { await apiDelete('/api/khohang/items/' + btn.dataset.id); toast('Đã xóa.', 'success'); render(container, currentUser); }
      catch (err) { toast(err.message, 'error'); }
    }));
    // Bam vao Ma hang cung mo duoc lich su (gop chung voi nut "Lich su" cu cho gon giao dien)
    body.querySelectorAll('.act-open-hist').forEach(a => a.addEventListener('click', () => openHistory(a.dataset.mahang, perm)));
    // v8.97: cột Nguồn hàng — bấm mã lệnh → modal chi tiết lệnh SX; bấm số phiếu → modal phiếu nhập kho;
    // "+N lệnh/phiếu nữa" → xổ phần đang giấu của ĐÚNG dòng đó (lệnh và phiếu là hai div riêng).
    body.querySelectorAll('.act-xem-lenh').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); moLenhSX(a.dataset.madh); }));
    body.querySelectorAll('.act-xem-phieu').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); moPhieuNhap(a.dataset.id); }));
    body.querySelectorAll('.act-them').forEach(a => a.addEventListener('click', (e) => {
      e.preventDefault();
      const an = a.parentElement && a.parentElement.querySelector('.kh-them');
      if (an) an.style.display = '';
      a.remove();
    }));
    // v5.4 (muc 1): anh dai dien trong danh sach - bam de phong to. Trang danh sach KHONG phai modal
    // nen dong khong can onClose rieng (dong lightbox se tu quay lai trang danh sach nhu binh thuong).
    body.querySelectorAll('.act-zoom-main').forEach(img => img.addEventListener('click', () => {
      openImageLightbox(img.dataset.src, img.dataset.title);
    }));
    // v5.36: tìm ký tự bất kỳ + lọc Loại hàng / Danh mục (ẩn/hiện dòng, không re-render).
    function applyKhFilter() {
      const q = (body.querySelector('#khSearch').value || '').trim().toLowerCase();
      const loai = body.querySelector('#khLoai').value;
      const dmv = body.querySelector('#khDanhMuc').value;
      const vt = body.querySelector('#khViTri') ? body.querySelector('#khViTri').value : '';   // v11.73
      body.querySelectorAll('table tbody tr').forEach(tr => {
        if (tr.dataset.search === undefined && !tr.hasAttribute('data-loai')) return; // bỏ qua dòng "empty-hint"
        const ok = (!loai || tr.dataset.loai === loai) && (!dmv || tr.dataset.dm === dmv) && (!vt || tr.dataset.vitri === vt) && (!q || (tr.dataset.search || '').includes(q));
        tr.style.display = ok ? '' : 'none';
      });
    }
    ['#khSearch', '#khLoai', '#khDanhMuc', '#khViTri'].forEach(sel => { const el = body.querySelector(sel); if (el) el.addEventListener(sel === '#khSearch' ? 'input' : 'change', applyKhFilter); });
  }

  /* v8.24: modal xác nhận + chọn danh mục đích cho nút "Chuyển danh mục" (chuyển hàng loạt) trong
     renderItems() — tách hàm riêng cho gọn, renderItems() đã khá dài.
     LƯU Ý NGHIỆP VỤ (đã xác nhận với Nguyen 2026-09-21): Danh mục thẻ kho (TheKhoDanhMuc) CŨNG LÀ danh
     mục hiển thị trên Catalogue công khai cho khách xem online (xem backend/routes/public.js) — chuyển
     mã hàng sang danh mục khác = chuyển luôn nơi khách nhìn thấy nó, kể cả khi danh mục đích đang bị ẩn
     khỏi Catalogue. Đây là hành vi CHỦ ĐỊNH, không cảnh báo/chặn riêng — chỉ nhắc 1 dòng trong modal. */
  async function openChuyenDanhMucModal(ids, perm) {
    const html = `
      <h3>Chuyển danh mục thẻ kho</h3>
      <div class="form-grid">
        <div class="form-row"><b>${ids.length}</b> mã hàng đã chọn.</div>
        <div class="form-row"><label>Chuyển sang danh mục</label>
          <select id="cdmDanhMuc"><option value="">-- Chọn danh mục --</option>${opt(dm.theKhoDanhMuc, 'TheKhoDanhMucID', 'TenTheKho', '')}</select>
        </div>
        <div class="empty-hint">Danh mục thẻ kho cũng là danh mục hiển thị trên Catalogue công khai —
          đổi ở đây tức là đổi luôn mục khách xem online nhìn thấy các mã hàng này.</div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnCdmHuy">Hủy</button>
        <button type="button" class="btn" id="btnCdmXacNhan">Xác nhận</button>
      </div>`;
    const modal = openModal(html);
    modal.querySelector('#btnCdmHuy').addEventListener('click', closeModal);
    modal.querySelector('#btnCdmXacNhan').addEventListener('click', async () => {
      const sel = modal.querySelector('#cdmDanhMuc');
      const dmId = sel.value;
      if (!dmId) { toast('Chưa chọn danh mục đích.', 'error'); return; }
      const tenDm = sel.options[sel.selectedIndex].textContent;
      if (!confirm(`Chuyển ${ids.length} mã hàng đã chọn sang danh mục "${tenDm}"?`)) return;
      const btn = modal.querySelector('#btnCdmXacNhan');
      const nhanGoc = btn.textContent;
      btn.disabled = true; btn.textContent = 'Đang lưu...';
      try {
        const r = await apiPut('/api/khohang/items/bulk-danhmuc', { ids, theKhoDanhMucId: dmId });
        closeModal();
        toast(`Đã chuyển ${r.data.soDaCapNhat} mã hàng sang danh mục "${r.data.tenDanhMuc}".`, 'success');
        renderItems(perm);   // vẽ lại bảng — cột Danh mục + 2 ô lọc Loại hàng/Danh mục cập nhật theo dữ liệu mới
      } catch (err) {
        btn.disabled = false; btn.textContent = nhanGoc;
        toast(err.message, 'error');
      }
    });
  }

  // v5.40: "Tạo thẻ kho mới" đã gộp vào toolbar tab "Thẻ kho / Tồn kho" (renderItems) — bỏ tab tạo riêng.

  // Moi dong mau co anh rieng: hien thumbnail anh hien tai (neu co) + input chon anh moi.
  // data-existing-anh giu link anh cu de neu nguoi dung khong chon anh moi thi giu nguyen.
  // v5.0 (muc 4a): khi tao The kho loai "Nha san xuat", opts.colorOptions gioi han danh sach mau
  // duoc chon (chi con mau da chon o cong doan ra lenh san xuat) va opts.soCatReadonly + opts.soCat
  // dien san so luong so cat thuc te, khong cho sua tay.
  let cMauSeq = 0;   // v5.36: id duy nhất cho ô màu searchable ở từng dòng màu
  /* ===== v6.24.2: HIỂN THỊ & NHẬP THEO RI =====
     Kho LƯU theo Cái (bắt buộc, để bán lẻ được — xem v6.24.1), nhưng xưởng NGHĨ VÀ NHẬP THEO RI.
     2 hàm dưới đây là chỗ duy nhất quy đổi cho màn hình Thẻ kho:
       - `heSoRiHienTai` : hệ số quy đổi của mã hàng ĐANG mở form (đặt trước khi vẽ dòng màu).
       - `oNhapRi()`     : ô nhập [số Ri] + [cái lẻ] + ô ẩn giữ TỔNG SỐ CÁI (giá trị thật khi lưu).
       - `soTheoRi()`    : chuỗi hiển thị "23 Ri6 dư 2" từ một số CÁI. */
  let heSoRiHienTai = 1;
  /* v6.34: TÊN đơn vị của mã hàng ĐANG mở form — trước đây ô nhập ghi cứng "Ri"/"Cái" nên mã đã đổi
     ĐVT chính sang Cái/Bộ vẫn hiện nhãn cũ, người dùng không biết con số đang là đơn vị nào. */
  let dvChinhHienTai = 'Cái', dvQuyDoiHienTai = 'Ri';
  /* v6.38: người dùng CHỌN nhập theo đơn vị nào — 'chinh' (Cái/Bộ) hoặc 'quydoi' (Ri).
     Dù chọn gì, ô ẩn `.c-nhap` / `.c-socat` LUÔN giữ số theo ĐVT CHÍNH — đó mới là số ghi vào CSDL. */
  let cheDoNhap = 'chinh';
  /* Ô hiển thị của bảng Thẻ kho: SỐ CHÍNH là RI (đúng cách xưởng nghĩ), số Cái để nhỏ bên dưới.
     `n` là số theo ĐƠN VỊ CHÍNH của mã (Cái hoặc Ri) -> quy về Cái trước rồi mới chia ra Ri. */
  function oSoRi(n, r, damNhat) {
    const he = Number(r.LoaiRi) || 1;
    const laRi = donViChinhLaGop(r);   // v6.31
    const cai = laRi ? (Number(n) || 0) * he : (Number(n) || 0);
    // v6.27: đơn vị gốc có thể là Cái HOẶC Bộ — truyền nhãn thật xuống thay vì ghi cứng "Cái".
    const q = soTheoRi(cai, he, laRi ? 'Cái' : (r.DonViCoBan || 'Cái'));
    const mau = damNhat ? (cai <= 0 ? '#c0392b' : '#137333') : '';
    return `<b${mau ? ` style="color:${mau};"` : ''}>${q.chinh}</b>${q.phu ? `<div style="font-size:11px;color:#5f6368;">${q.phu}</div>` : ''}`;
  }
  function soTheoRi(soCai, heSo, nhanGoc) {
    const n = Number(soCai) || 0, he = Number(heSo) || 1;
    const nhan = nhanGoc || 'Cái';   // v6.27: đơn vị gốc (Cái / Bộ)
    if (he <= 1) return { chinh: fmtNumber(n), phu: '', cai: n };
    const ri = Math.trunc(n / he), du = n - ri * he;
    return { chinh: `${fmtNumber(ri)} Ri${he}${du ? ' dư ' + fmtNumber(du) : ''}`, phu: `${fmtNumber(n)} ${nhan}`, cai: n };
  }
  /* v6.34: MỖI Ô NHẬP CÓ 2 CÁCH GÕ, luôn đồng bộ với nhau — hết cảnh "không biết số này là ri hay cái":
        · ô trái  : theo ĐƠN VỊ TÍNH CHÍNH (đơn vị KHO THẬT SỰ LƯU — Cái / Bộ …)
        · ô phải  : theo ĐƠN VỊ QUY ĐỔI  ([số ri] + [lẻ]), chỉ hiện khi mã có tỷ lệ > 1
     Ô ẩn `.${cls}` giữ giá trị theo ĐVT CHÍNH — đó mới là con số ghi vào CSDL. */
  /* v6.38: MỘT ô nhập duy nhất, gõ theo ĐƠN VỊ ĐANG CHỌN ở đầu form (Cái/Bộ hoặc Ri).
     Ô ẩn `.${cls}` giữ số theo ĐVT CHÍNH — đó mới là số lưu xuống CSDL. */
  function oNhapRi(cls, nhan, giaTriCai, readonly, titleRO) {
    const he = Number(heSoRiHienTai) || 1;
    const chinh = Number(giaTriCai) || 0;
    const ro = readonly ? `readonly title="${titleRO}"` : '';
    const dvC = escapeHtml(dvChinhHienTai || 'Cái'), dvQ = escapeHtml(dvQuyDoiHienTai || 'Ri');
    if (he <= 1) {
      return `<label>${nhan} <span style="font-weight:400;color:#5f6368;">(${dvC})</span></label>
        <input class="${cls}" type="number" value="${chinh}" ${ro}>`;
    }
    const theoQuyDoi = cheDoNhap === 'quydoi';
    const hien = theoQuyDoi ? (chinh / he) : chinh;
    const nhanDV = theoQuyDoi ? dvQ + he : dvC;
    return `<label>${nhan} <span style="font-weight:400;color:#5f6368;">(${nhanDV})</span></label>
      <input class="${cls}-o" type="number" min="0" step="${theoQuyDoi ? 'any' : '1'}" value="${hien}" ${ro}>
      <div class="${cls}-tong" style="font-size:11px;color:#5f6368;">= ${fmtNumber(chinh)} ${dvC}</div>
      <input type="hidden" class="${cls}" value="${chinh}">`;
  }
  // Nối dây các ô Ri/lẻ -> tính tổng số Cái vào ô ẩn (ô ẩn mới là giá trị được lưu).
  /* Gõ ô hiển thị -> quy về ĐVT CHÍNH rồi ghi vào ô ẩn (số thật sự được lưu). */
  function wireNhapRi(root) {
    const he = Number(heSoRiHienTai) || 1;
    if (he <= 1) return;
    const dvC = dvChinhHienTai || 'Cái';
    const theoQuyDoi = cheDoNhap === 'quydoi';
    ['c-socat', 'c-nhap'].forEach(cls => {
      root.querySelectorAll('.' + cls + '-o').forEach(oHien => {
        const boc = oHien.closest('[data-onhap]') || oHien.parentElement;
        const oAn = boc.querySelector('.' + cls);
        const oTong = boc.querySelector('.' + cls + '-tong');
        if (!oAn) return;
        oHien.addEventListener('input', () => {
          const n = Math.round((Number(oHien.value) || 0) * (theoQuyDoi ? he : 1));
          oAn.value = n;
          if (oTong) oTong.textContent = `= ${fmtNumber(n)} ${dvC}`;
        });
      });
    });
  }

  function colorRowTemplate(c, opts) {
    opts = opts || {};
    const existingAnh = c && c.LinkAnh ? c.LinkAnh : '';
    const mauList = opts.colorOptions || dm.mauSac;
    const soCatVal = opts.soCat != null ? opts.soCat : (c ? c.SoCatCai : 0);
    // v5.4 (muc 1): "Nhap" cung dien san + khoa sua giong "So cat", khi tao moi tu don hang da co tien
    // do "Kho nhap" (xem opts.nhapReadonly/opts.nhap tu soNhapTheoMau) - yeu cau "Hiển thị số lượng sổ
    // cắt, số lượng nhập, không được sửa các trường này". Sua tay (+ Them mau / che do Sua) van binh thuong.
    const nhapVal = opts.nhap != null ? opts.nhap : (c ? c.NhapCai : 0);
    return `<div class="form-grid" style="grid-template-columns:1fr .8fr .8fr 1fr 1fr auto;gap:8px;align-items:end;margin-bottom:8px;" data-crow data-existing-anh="${escapeHtml(existingAnh)}">
      <div>${(function () {
        // v5.36: chế độ THỦ CÔNG (danh sách màu đầy đủ) → ô màu tìm ký tự bất kỳ (searchable);
        // chế độ ràng buộc (Nhà SX, opts.colorOptions) → giữ <select> như cũ.
        if (opts.colorOptions) return `<label>Màu</label><select class="c-mau">${opt(mauList, 'MauSacID', 'TenMau', c ? c.MauSacID : '')}</select>`;
        // v5.46: Màu ĐÁNH TỰ DO hoặc chọn màu sẵn có (input + datalist). Lưu theo TÊN; backend tự tạo màu mới nếu chưa có.
        return `<label>Màu</label><input class="c-mau-free" list="dlMauSac" value="${c ? escapeHtml(c.TenMau || '') : ''}" placeholder="Gõ tên màu mới hoặc chọn màu có sẵn" autocomplete="off">`;
      })()}</div>
      ${/* v6.24.2: NHẬP THEO RI. Kho lưu theo Cái (để bán lẻ được), nhưng người dùng nghĩ và nhập theo
           RI — nên mỗi ô tách thành [số Ri] + [số cái lẻ], ô ẩn giữ TỔNG SỐ CÁI thật để lưu.
           Hệ số ≤ 1 (mã không có ri) thì vẫn 1 ô như cũ. */''}
      ${/* v6.34: bọc bằng div CÓ DẤU (data-onhap) — chỗ vẽ lại khi đổi tỷ lệ/đơn vị phải thay đúng khối
           này. Trước dùng closest('div') nên với markup mới sẽ trỏ nhầm vào ô flex bên trong. */''}
      <div data-onhap="c-socat">${oNhapRi('c-socat', 'Số cắt', soCatVal, opts.soCatReadonly, 'Lấy tự động từ công đoạn Cắt của đơn hàng, không sửa được ở đây')}</div>
      ${/* v6.95: TẠO THẺ KHO MỚI thì ô "Nhập" KHOÁ LẠI (=0). Số lượng vào kho chỉ đến từ PHIẾU NHẬP
           KHO — phiếu đã có cột Màu nên nó khai đủ (mã + màu + số lượng); thẻ kho chỉ thêm màu/ảnh/giá.
           Gõ số ở đây là tạo nguồn tồn thứ hai cho cùng lô hàng = đếm hai lần.
           Vẫn cho sửa khi SỬA thẻ kho cũ: dữ liệu trước v6.89 nằm ở chính ô này, khoá lại là không
           chỉnh được số cũ nữa. */''}
      <div data-onhap="c-nhap">${oNhapRi('c-nhap', 'Nhập', nhapVal,
        opts.nhapReadonly || opts.taoMoi,
        opts.taoMoi ? 'Số lượng nhập kho lấy từ PHIẾU NHẬP KHO (phiếu có cột Màu). Thẻ kho chỉ khai màu / ảnh / giá bán.'
                    : 'Lấy tự động từ công đoạn Kho nhập của đơn hàng, không sửa được ở đây')}</div>
      <div><label>Ảnh màu</label>
        <div style="display:flex;align-items:center;gap:6px;">
          ${existingAnh ? `<img class="thumb c-thumb" src="${existingAnh}" style="width:32px;height:32px;object-fit:cover;border-radius:4px;">` : `<span class="c-thumb-placeholder" style="width:32px;height:32px;border:1px dashed #dcdfe3;border-radius:4px;display:inline-block;"></span>`}
          <input type="file" class="c-anhfile" accept="image/*" style="flex:1;max-width:140px;font-size:12px;">
        </div>
      </div>
      <div><label>Ghi chú</label><input class="c-ghichu" value="${c && c.GhiChu != null ? escapeHtml(c.GhiChu) : ''}" placeholder="Ghi chú màu..."></div>
      <div><button type="button" class="btn small danger c-remove">X</button></div>
    </div>`;
  }

  function wireColorThumbPreview(modal) {
    modal.querySelectorAll('.c-anhfile').forEach(input => {
      input.onchange = () => {
        const file = input.files && input.files[0];
        if (!file) return;
        const row = input.closest('[data-crow]');
        const url = URL.createObjectURL(file);
        let img = row.querySelector('.c-thumb');
        if (!img) {
          img = document.createElement('img');
          img.className = 'thumb c-thumb';
          img.style.cssText = 'width:32px;height:32px;object-fit:cover;border-radius:4px;';
          const placeholder = row.querySelector('.c-thumb-placeholder');
          if (placeholder) placeholder.replaceWith(img); else row.querySelector('div > div').prepend(img);
        }
        img.src = url;
      };
    });
  }

  // Loai hang: NhaSanXuat (lien ket 1 don hang san xuat, goi y ma hang/ten hang/mau chinh) hoac
  // DatNgoai (khai bao tay don vi tinh). Moi lan mo form deu dung bien LOCAL (khong global) nen
  // khong bao gio sot du lieu/dong mau cua lan mo truoc - xem ghi chu o cho goi openItemForm().
  /* v6.93: danh sách mã hàng ĐANG CÓ trong danh mục — để form hỏi xác nhận khi người dùng khai một mã
     đã tồn tại. Dựng ở đây (module-level) để CẢ HAI lối vào form đều dùng chung một dữ liệu, không
     mỗi nơi tự tải một kiểu. */
  let dsMaTrongDanhMuc = new Set();
  let dsHangHoa = [];   // v6.94: danh mục hàng hóa đầy đủ (mã, tên, ĐVT, tỷ lệ) để form chọn + tự điền
  const chuanMa = (x) => String(x == null ? '' : x).normalize('NFC').trim().toUpperCase();
  async function napDsMaHang() {
    try {
      /* Đọc từ DANH MỤC HÀNG HÓA (/api/danhmuc/hanghoa) — cùng một nguồn với tab Danh mục → Hàng hóa,
         nên sửa mã/tên ở đó là form này thấy ngay. */
      dsHangHoa = await apiGet('/api/danhmuc/hanghoa').then(r => r.data || []).catch(() => []);
      if (!dsHangHoa.length) {
        // Chưa cấp quyền DANHMUC hoặc lỗi mạng -> lui về danh sách của chính phân hệ thẻ kho.
        const res = await apiGet('/api/khohang/items');
        dsHangHoa = ((res.data || {}).tongHop || []);
      }
      dsMaTrongDanhMuc = new Set(dsHangHoa.map(r => chuanMa(r.MaHang)));
    } catch (e) { /* không chặn mở form chỉ vì không tải được danh sách */ }
  }
  const timMaHang = (ma) => dsHangHoa.find(r => chuanMa(r.MaHang) === chuanMa(ma));

  async function openItemForm(row, perm, colors, tuPhieuNhap) {
    if (!row) await napDsMaHang();   // chỉ cần khi TẠO MỚI (để biết mã có trùng không)
    /* v6.84: `tuPhieuNhap` = { PhieuNKID, SoPhieu, dong: [...] } — mở form TẠO MỚI với mã hàng lấy
       từ một phiếu nhập kho. Dùng cho nút "Tạo thẻ kho" ở tab Phiếu nhập kho và cho ô chọn phiếu
       nhập ngay trong form này. */
    await taiDonViTinh();   // v6.31: 2 ô đơn vị lấy từ Danh mục → Đơn vị tính
    const isEdit = !!row;
    const loaiHangInit = (isEdit && row.LoaiHang === 'NhaSanXuat') || (!isEdit && tuPhieuNhap)
      ? 'NhaSanXuat' : 'DatNgoai';
    // v6.24.2: hệ số quy đổi của CHÍNH mã đang mở -> các ô nhập theo Ri dùng chung hệ số này.
    heSoRiHienTai = isEdit ? (Number(row.LoaiRi) || 1) : 1;
    dvChinhHienTai = (isEdit && row.DonViCoBan) ? row.DonViCoBan : 'Cái';
    dvQuyDoiHienTai = (isEdit && row.DonViQuyDoi) ? row.DonViQuyDoi : 'Ri';
    cheDoNhap = 'chinh';   // v6.38: mở form luôn bắt đầu ở ĐVT chính (đơn vị kho lưu)
    const html = `
      <h3>${isEdit ? 'Sửa thẻ kho: ' + escapeHtml(row.MaHang) : 'Tạo thẻ kho mới'}</h3>
      <form id="iForm">
        <div class="form-grid">
          <div class="form-row"><label>Nguồn hàng</label>
            <select name="loaiHang" id="selLoaiHang">
              <option value="DatNgoai" ${loaiHangInit === 'DatNgoai' ? 'selected' : ''}>Hàng đặt ngoài</option>
              <option value="NhaSanXuat" ${loaiHangInit === 'NhaSanXuat' ? 'selected' : ''}>Hàng nhà sản xuất</option>
            </select>
          </div>
          ${/* v6.82: HÀNG NHÀ SẢN XUẤT KHÔNG CÒN GẮN LỆNH SX Ở ĐÂY NỮA.
               Trước đây chọn "Hàng nhà sản xuất" là bắt chọn một lệnh SX, rồi tự điền mã/tên/màu từ
               lệnh đó — tức thẻ kho phải sinh ra TỪ lệnh sản xuất. Nay hàng do xưởng làm ra vào kho
               bằng PHIẾU NHẬP KHO (tab Phiếu nhập kho), và mã hàng mới cũng tạo ngay trên phiếu đó.
               Ô chọn lệnh SX giữ lại nhưng ẨN HẲN, không gỡ khỏi HTML: dữ liệu cũ vẫn có DonHangID,
               gỡ ô đi thì lúc Sửa thẻ kho cũ sẽ gửi thiếu và xóa mất liên kết đã lưu. */''}
          ${/* v6.83: CHỌN "Hàng nhà sản xuất" -> hiện DANH SÁCH PHIẾU NHẬP KHO của mã hàng này, bấm
               sang xem được. CHỈ ĐỂ XEM, không điền ngược gì vào thẻ kho: phiếu nhập lưu xong LÀ ĐÃ
               CỘNG TỒN, điền thêm số lượng vào đây nữa là tồn bị đếm hai lần.
               Thực tế dùng: lập phiếu nhập kho trước (mã hàng sinh ra ở đó), vào thẻ kho sau chỉ để
               bổ sung giá bán / ảnh / danh mục. */''}
          <div class="form-row" id="blockPhieuNhap" style="${loaiHangInit === 'NhaSanXuat' ? '' : 'display:none;'}">
            <label>${isEdit ? 'Phiếu nhập kho của mã hàng này' : 'Tạo từ phiếu nhập kho'}</label>
            ${isEdit ? '' : `<select id="selPhieuNhap" style="margin-bottom:6px;"><option value="">-- Đang tải danh sách phiếu nhập... --</option></select>`}
            <div id="dsPhieuNhap" class="empty-hint">—</div>
          </div>
          <div class="form-row" id="blockNhaSanXuat" style="display:none;">
            <label>Đơn hàng sản xuất (không dùng nữa)</label>
            ${/* Ô ẩn PHẢI mang sẵn giá trị đang lưu và ĐANG ĐƯỢC CHỌN. Nếu chỉ để mỗi option rỗng thì
                 mở form Sửa một mã hàng cũ rồi bấm Lưu là DonHangID bị ghi đè thành rỗng — mất liên
                 kết lệnh SX của dữ liệu cũ mà không ai biết. */''}
            <select name="donHangId" id="selDonHang">
              <option value="">--</option>
              ${row && row.DonHangID ? `<option value="${row.DonHangID}" selected>${escapeHtml(row.MaDH || ('Đơn #' + row.DonHangID))}</option>` : ''}
            </select>
          </div>
          <div class="form-row" id="blockDonViCoBan">
            <label>Đơn vị tính chính</label>
            ${/* v6.31: lấy từ Danh mục → Đơn vị tính. optDonVi() LUÔN giữ giá trị đang lưu kể cả khi
                 nó không còn trong danh mục — nếu để mất, mở form sửa rồi bấm Lưu là đơn vị bị đổi
                 âm thầm, kéo theo tồn kho bị diễn giải lại sai gấp <tỷ lệ> lần. */''}
            ${/* v7.02: rộng 1/2 — tên ĐVT chỉ vài ký tự (Cái, Ri, Kg, Mét). Giữ ĐÚNG cỡ với ô cùng
                 loại trên phiếu nhập kho để hai form nhìn như một. */''}
            <select name="donViCoBan" style="max-width:50%;">${optDonVi(dsDonViTinh, (row && row.DonViCoBan) || 'Cái')}</select>
          </div>
          <div class="form-row" id="blockDonViQuyDoi">
            <label>Đơn vị quy đổi</label>
            <select name="donViQuyDoi" style="max-width:50%;">${optDonVi(dsDonViTinh, (row && row.DonViQuyDoi) || 'Ri')}</select>
            <div class="empty-hint" style="margin-top:2px;">Đơn vị GỘP của mã hàng (1 &lt;ĐVT quy đổi&gt; = &lt;tỷ lệ&gt; &lt;ĐVT chính&gt;).
              Hệ thống nhân/chia tỷ lệ theo <b>chính ô này</b>, không theo tên "Ri" nữa.</div>
          </div>
          ${/* v6.94: MÃ HÀNG CHỌN TỪ DANH MỤC HÀNG HÓA, không gõ tự do nữa.
               Mã hàng sinh ra ở 2 chỗ: phiếu nhập kho, và Danh mục → Hàng hóa. Thẻ kho chỉ khai thêm
               màu / ảnh / giá bán cho mã ĐÃ CÓ. Để gõ tự do ở đây là sinh mã trùng/sai chính tả mà
               không sửa lại được — đúng việc người dùng vừa gặp.
               Tên hàng + tỷ lệ chỉ HIỆN (readonly): sửa ở Danh mục → Hàng hóa để cả hệ thống thấy,
               chứ không phải sửa 2 nơi rồi lệch nhau. */''}
          ${/* v6.95: Ô mã hàng dùng ĐÚNG KIỂU của dòng phiếu nhập kho — input + datalist. Vừa chọn được
               mã có trong danh mục, vừa GÕ ĐƯỢC MÃ MỚI (lưu là tạo luôn), y như phiếu nhập kho.
               v6.94 tôi ép thành <select> chỉ-chọn: chặn mất đường tạo mã mới, và làm hai lối vào cùng
               một việc lại có hai kiểu nhập khác nhau. */''}
          <div class="form-row"><label>Mã hàng *</label>
            <input name="maHang" id="inpMaHang" list="dlMaHangDanhMuc" autocomplete="off"
                   value="${escapeHtml(row ? row.MaHang : '')}" required ${isEdit ? 'readonly style="background:#f5f6f8;"' : 'placeholder="Gõ mã mới hoặc chọn mã có sẵn"'}>
            <datalist id="dlMaHangDanhMuc">${dsHangHoa.map(x =>
              `<option value="${escapeHtml(x.MaHang)}">${escapeHtml(x.TenHang || '')}</option>`).join('')}</datalist>
            <div class="empty-hint" id="ttMaHang" style="margin-top:2px;">
              ${isEdit ? 'Đổi mã hàng ở <b>Danh mục → Hàng hóa (mã hàng)</b>.'
                       : 'Mã có sẵn → tự điền tên/ĐVT. Mã chưa có → khai Tên hàng + ĐVT + tỷ lệ, lưu là tạo luôn vào danh mục.'}
            </div>
          </div>
          <div class="form-row"><label>Tên hàng *</label>
            <input name="tenHang" id="inpTenHang" value="${escapeHtml(row ? row.TenHang : '')}" required>
            <div class="empty-hint" style="margin-top:2px;">Mã đã có trong danh mục thì ô này tự điền — sửa tên ở <b>Danh mục → Hàng hóa (mã hàng)</b> để cả hệ thống thấy.</div>
          </div>
          ${/* v7.46 (migration_v690): TÊN VIẾT HÓA ĐƠN. Tách khỏi "Tên hàng" vì tên hàng là tên NỘI BỘ
               (thường kèm mã hàng, viết tắt) hiện khắp thẻ kho/phiếu/catalogue — đổi cho đẹp hóa đơn
               là làm khó người trong xưởng tìm hàng. Để trống thì hóa đơn lấy Tên hàng như cũ. */''}
          <div class="form-row"><label>Tên viết hóa đơn</label>
            <input name="tenHoaDon" id="inpTenHoaDon" value="${escapeHtml(row && row.TenHoaDon ? row.TenHoaDon : '')}"
                   placeholder="Để trống = hóa đơn lấy Tên hàng ở trên">
            <div class="empty-hint" style="margin-top:2px;">Tên ghi trên <b>hóa đơn GTGT</b> (file xuất từ phiếu bán hàng). Hóa đơn gộp các màu thành 1 dòng nên tên này <b>không kèm màu</b>.</div>
          </div>
          <div class="form-row"><label>Giá bán</label><input name="giaBan" id="inpGiaBan" type="number" value="${row ? row.GiaBan : 0}">
            ${/* v6.21: KHÔNG nhập % ở đây nữa (tỷ lệ đánh chung ở đầu tab Thẻ kho) — chỉ hiện giá tính ra. */''}
            <div class="empty-hint" id="ttGiaCK" style="margin-top:2px;"></div>
          </div>
          <!-- v5.17 (muc 1.1): 2 truong moi phuc vu chuc nang "Báo giá Aloha" - xem migration_v517.sql -->
          ${/* v6.61: BỎ ô "Giá Aloha" — Báo giá Aloha nay lấy thẳng Giá bán ở trên. Hai ô giá song
               song luôn lệch nhau: sửa giá bán mà quên sửa giá Aloha là báo giá gửi khách sai giá.
               Cột GiaAloha trong CSDL vẫn giữ (dữ liệu cũ không mất), chỉ là không nhập nữa; backend
               đã bọc ISNULL nên không gửi lên là giữ nguyên giá trị cũ. */''}
          <div class="form-row"><label>Mã Barcode</label><input name="maBarcode" value="${escapeHtml(row && row.MaBarcode ? row.MaBarcode : '')}"></div>
          ${/* v11.73 (Nguyen 30/12: "thẻ kho hàng hóa thêm cột vị trí dãy hàng. tôi sẽ đưa sơ đồ lên để đánh dấu vị trí"):
               VỊ TRÍ TRONG KHO — chữ tự do (dãy / kệ / ô), gợi ý các vị trí đã dùng để gõ thống nhất. Gửi cả khi rỗng (xoá được).
               Chưa chạy migration_v944 (coCotViTriKho === false) thì khoá ô + nói rõ file phải chạy; chưa biết (null — form mở từ
               màn khác, chưa gọi /items) thì để gõ, máy chủ sẽ báo trong message nếu không lưu được. */''}
          <div class="form-row"><label>Vị trí trong kho (dãy / kệ)</label>
            <input name="viTriKho" list="dlViTriKhoForm" maxlength="100" placeholder="VD: Dãy A - Kệ 3" value="${escapeHtml(row && row.ViTriKho ? row.ViTriKho : '')}" ${coCotViTriKho === false ? 'readonly style="background:#f5f6f8;"' : ''}>
            <datalist id="dlViTriKhoForm">${dsViTriKhoDaDung.map(x => `<option value="${escapeHtml(x)}">`).join('')}</datalist>
            <div class="empty-hint" style="margin-top:2px;">${coCotViTriKho === false
              ? '<span style="color:#b06000;">Chưa có cột Vị trí kho trên máy chủ — chạy <code>sqlcmd -S . -E -d QLNoiBo -i database\\migration_v944.sql</code> rồi F5.</span>'
              : 'Cùng một chỗ thì gõ CÙNG MỘT TÊN (chọn từ gợi ý) — sơ đồ kho sắp tới đánh dấu theo tên này.'}</div>
          </div>
          ${/* v6.71: CÔNG TẮC HIỆN MÃ NÀY TRÊN CATALOGUE CÔNG KHAI.
               Trước đây chỉ bật/tắt được theo CẢ DANH MỤC (TheKhoDanhMuc.CongKhai) — muốn giấu 1 mã
               (hàng mẫu, hàng để riêng cho một khách, hàng lỗi) thì không có cách nào.
               Mặc định TÍCH SẴN để giữ đúng thói quen cũ; muốn giấu thì bỏ tích. */''}
          <div class="form-row">
            <label style="display:flex;gap:6px;align-items:center;">
              <input type="checkbox" name="congKhai" id="tkCongKhai" ${!row || row.CongKhai === undefined || Number(row.CongKhai) ? 'checked' : ''}>
              Hiện mã này trên catalogue công khai
            </label>
            <div class="empty-hint" style="margin-top:2px;">Vẫn phải bật công khai cho cả danh mục (Danh mục → Thẻ kho) thì khách mới xem được.</div>
          </div>
          <div class="form-row"><label>Tỷ lệ quy đổi (VD: 5 Cái = 1 Ri)</label><input name="loaiRi" id="inpLoaiRi" type="number" value="${row ? row.LoaiRi : 1}" style="max-width:50%;">
            <div class="empty-hint" style="margin-top:2px;">Đổi hệ số xong, các ô Số cắt / Nhập bên dưới sẽ tính lại theo Ri mới.</div></div>
          <!-- v5.4 (muc 1): "Loai hang" MOI (nhom san pham, vd Quan be trai/gai) - KHAC voi "Nguon hang"
               o tren (NhaSanXuat/DatNgoai) - xem migration_v54.sql ve ly do dat ten cot noi bo khac nhau. -->
          <div class="form-row"><label>Loại hàng</label><select name="nhomSanPhamId"><option value="">--</option>${opt(dm.nhomSanPham, 'NhomSanPhamID', 'TenNhom', row ? row.NhomSanPhamID : '')}</select>
            ${!dm.nhomSanPham.length ? '<div class="empty-hint" style="margin-top:4px;">Chưa có danh mục "Loại hàng" nào — vào Danh mục → Loại hàng để thêm mới, rồi quay lại đây (tự tải lại, không cần F5).</div>' : ''}</div>
          <div class="form-row"><label>Danh mục thẻ kho</label><select name="theKhoDanhMucId"><option value="">--</option>${opt(dm.theKhoDanhMuc, 'TheKhoDanhMucID', 'TenTheKho', row ? row.TheKhoDanhMucID : '')}</select></div>
          <div class="form-row"><label>Ảnh đại diện chung</label>
            <div style="display:flex;align-items:center;gap:8px;">
              ${row && row.AnhDaiDien
                ? `<img id="anhDaiDienPreview" class="thumb" src="${escapeHtml(row.AnhDaiDien)}" style="width:48px;height:48px;object-fit:cover;border-radius:4px;">`
                : `<span id="anhDaiDienPreview" class="c-thumb-placeholder" style="width:48px;height:48px;border:1px dashed #dcdfe3;border-radius:4px;display:inline-block;"></span>`}
              <input type="file" name="anhFile" id="inpAnhFile" accept="image/*" style="flex:1;">
            </div>
            ${row && row.AnhDaiDien ? '<div class="empty-hint" style="margin-top:2px;">Đã có ảnh (xem trên) — để trống ô chọn file để giữ nguyên, chỉ chọn ảnh mới nếu muốn thay.</div>' : ''}
          </div>
        </div>
        <div class="form-row">
          <label>Chi tiết theo màu (mỗi màu có thể có ảnh riêng)</label>
          ${/* v6.38: CHỌN gõ Số cắt/Nhập theo đơn vị nào. Đổi ô này chỉ đổi CÁCH GÕ và cách hiển thị —
               con số lưu xuống luôn theo ĐVT chính, nên chọn nhầm không làm sai tồn kho. */''}
          <div id="cDonViNhap" style="margin:2px 0 8px;font-size:13px;${(Number(row && row.LoaiRi) || 1) > 1 ? '' : 'display:none;'}">
            Nhập Số cắt / Nhập theo:
            <select id="selDonViNhap" style="width:auto;padding:4px 8px;">
              <option value="chinh">${escapeHtml((row && row.DonViCoBan) || 'Cái')}</option>
              <option value="quydoi">${escapeHtml((row && row.DonViQuyDoi) || 'Ri')}</option>
            </select>
            <span class="empty-hint" style="padding:0;margin-left:6px;">Kho luôn lưu theo <b>${escapeHtml((row && row.DonViCoBan) || 'Cái')}</b> — dòng dưới mỗi ô hiện số đã quy đổi.</span>
          </div>
          ${/* v6.93: nhắc này hiện cho MỌI lần tạo thẻ kho mới, không riêng lối vào từ phiếu nhập —
               form phải giống nhau ở cả hai lối vào. Số lượng vào kho luôn đến từ phiếu nhập kho, gõ
               lại vào ô Nhập là tồn ĐẾM HAI LẦN (nguồn thứ hai, xem migration_v682). */''}
          ${!isEdit ? `<div class="empty-hint" style="margin:2px 0 8px;border-left:3px solid #f0ad4e;padding-left:8px;">
            Hàng vào kho bằng <b>phiếu nhập kho</b> — số lượng đã tính vào tồn.
            Để ô <b>Nhập</b> = 0, chỉ khai <b>màu / ảnh / giá bán</b>. Gõ số lượng vào đây là tồn bị đếm hai lần.
          </div>` : ''}
          <div id="cRows">${(colors && colors.length
            ? colors.map(c => colorRowTemplate(c, { taoMoi: !isEdit }))
            : [colorRowTemplate(null, { taoMoi: !isEdit })]).join('')}</div>
          <button type="button" class="btn small secondary" id="btnAddColor">+ Thêm màu</button>
          <datalist id="dlMauSac">${dm.mauSac.map(m => `<option value="${escapeHtml(m.TenMau)}"></option>`).join('')}</datalist>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Lưu</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    // v6.21: xem trước 2 giá sau CK ngay khi gõ Giá bán — dùng CHÍNH 2 hàm của danh sách nên không lệch.
    function veGiaSauCK() {
      const gb = modal.querySelector('#inpGiaBan'), out = modal.querySelector('#ttGiaCK');
      if (!gb || !out) return;
      out.innerHTML = `Giá shop (CK ${fmtNumber(tyLeCK.shop)}%): <b>${fmtNumber(giaShopSauCK(gb.value))}</b>
        &nbsp;·&nbsp; Giá NPP (CK ${fmtNumber(tyLeCK.npp)}% trên giá shop): <b>${fmtNumber(giaNPPSauCK(gb.value))}</b>`;
    }
    const inpGiaBan = modal.querySelector('#inpGiaBan');
    if (inpGiaBan) inpGiaBan.addEventListener('input', veGiaSauCK);
    veGiaSauCK();
    function wireRemove() {
      modal.querySelectorAll('.c-remove').forEach(btn => btn.onclick = () => {
        if (modal.querySelectorAll('#cRows > div').length > 1) btn.closest('[data-crow]').remove();
      });
    }
    wireRemove();
    wireColorThumbPreview(modal);
    wireNhapRi(modal);   // v6.24.2
    /* Đổi "Tỷ lệ quy đổi" -> vẽ lại các ô Số cắt/Nhập theo hệ số mới (giữ nguyên TỔNG SỐ CÁI đang có). */
    /* Vẽ lại 2 ô Số cắt/Nhập của MỌI dòng màu — giữ nguyên con số theo ĐVT chính đang có,
       chỉ đổi cách chia ri/lẻ và nhãn đơn vị. Dùng cho cả đổi TỶ LỆ lẫn đổi ĐƠN VỊ. */
    /* Cập nhật 2 lựa chọn trong ô "Nhập theo" cho khớp ĐVT hiện tại của form, và ẩn đi khi tỷ lệ ≤ 1
       (mã không có quy đổi thì chỉ có 1 đơn vị, hiện ô chọn chỉ tổ rối). */
    function capNhatOChonDonVi() {
      const box = modal.querySelector('#cDonViNhap');
      const sel = modal.querySelector('#selDonViNhap');
      if (!box || !sel) return;
      const he = Number(heSoRiHienTai) || 1;
      box.style.display = he > 1 ? '' : 'none';
      sel.options[0].textContent = dvChinhHienTai || 'Cái';
      sel.options[1].textContent = dvQuyDoiHienTai || 'Ri';
      if (he <= 1) { cheDoNhap = 'chinh'; sel.value = 'chinh'; }
      const ghi = box.querySelector('b');
      if (ghi) ghi.textContent = dvChinhHienTai || 'Cái';
    }

    function veLaiONhap() {
      modal.querySelectorAll('[data-crow]').forEach(row => {
        ['c-socat', 'c-nhap'].forEach(cls => {
          const oChinh = row.querySelector('.' + cls);
          const boc = row.querySelector(`[data-onhap="${cls}"]`);
          if (!oChinh || !boc) return;
          const giaTri = Number(oChinh.value) || 0;
          const ro = oChinh.hasAttribute('readonly');
          boc.innerHTML = oNhapRi(cls, cls === 'c-socat' ? 'Số cắt' : 'Nhập', giaTri, ro, '');
        });
      });
      wireNhapRi(modal);
    }
    const inpLoaiRi = modal.querySelector('#inpLoaiRi');
    if (inpLoaiRi) inpLoaiRi.addEventListener('change', () => {
      const heMoi = Number(inpLoaiRi.value) || 1;
      heSoRiHienTai = heMoi;
      capNhatOChonDonVi();
      veLaiONhap();
    });
    /* v6.38: đổi ô "Nhập theo" -> vẽ lại các ô Số cắt/Nhập theo đơn vị vừa chọn (số lưu KHÔNG đổi). */
    const selDVN = modal.querySelector('#selDonViNhap');
    if (selDVN) selDVN.addEventListener('change', () => { cheDoNhap = selDVN.value || 'chinh'; veLaiONhap(); });

    /* v6.34: đổi ĐVT chính / ĐVT quy đổi trên form -> nhãn ô nhập đổi theo ngay, khỏi phải lưu rồi mở lại.
       v6.36: ĐỔI ĐVT CHÍNH GIỮA "đơn vị GỘP" ↔ "đơn vị GỐC" thì PHẢI HỎI có quy đổi số liệu không.
       Trước đây đổi ô này chỉ đổi CÁI NHÃN, số trong kho giữ nguyên — mã tỷ lệ 6 nhập 45 ri vẫn lưu 45
       nhưng nhãn thành "Bộ" nên đọc ra 45 bộ, xuất/tồn sai theo (ca BD26C042). */
    ['donViCoBan', 'donViQuyDoi'].forEach(ten => {
      const o = modal.querySelector(`[name="${ten}"]`);
      if (!o) return;
      let cu = o.value;
      o.addEventListener('change', () => {
        if (ten === 'donViQuyDoi') { dvQuyDoiHienTai = o.value || 'Ri'; cu = o.value; capNhatOChonDonVi(); veLaiONhap(); return; }

        const moi = o.value || 'Cái';
        const he = Number(heSoRiHienTai) || 1;
        const qd = String(dvQuyDoiHienTai || 'Ri').trim().toLowerCase();
        const cuGop = String(cu || '').trim().toLowerCase() === qd;    // đang quản theo đơn vị GỘP
        const moiGop = String(moi).trim().toLowerCase() === qd;
        const coSo = [...modal.querySelectorAll('.c-nhap, .c-socat')].some(x => Number(x.value) > 0);

        if (he > 1 && coSo && cuGop !== moiGop) {
          const huong = cuGop ? `NHÂN ${he}` : `CHIA ${he}`;
          const hoi = `Mã này đang có số liệu và bạn vừa đổi đơn vị tính chính từ "${cu}" sang "${moi}".\n\n`
            + `• BẤM OK  → quy đổi luôn số liệu (${huong}). Ví dụ 45 ${cu} thành ${cuGop ? 45 * he : 45 / he} ${moi}.\n`
            + `• BẤM CANCEL → chỉ đổi nhãn, GIỮ NGUYÊN con số.\n\n`
            + `Chọn sai là tồn kho lệch đúng ${he} lần. Nếu trước giờ nhập theo "${cu}" thì chọn OK.`;
          if (confirm(hoi)) {
            let loiChia = false;
            modal.querySelectorAll('[data-crow]').forEach(row => {
              ['c-socat', 'c-nhap'].forEach(cls => {
                const oS = row.querySelector('.' + cls);
                if (!oS) return;
                const n = Number(oS.value) || 0;
                if (cuGop) oS.value = n * he;
                else { if (n % he !== 0) loiChia = true; oS.value = Math.round(n / he); }
              });
            });
            if (loiChia) toast(`Có dòng không chia hết cho ${he} nên đã làm tròn — kiểm lại số trước khi lưu.`, 'error');
          }
        }
        cu = moi;
        dvChinhHienTai = moi;
        capNhatOChonDonVi();
        veLaiONhap();
      });
    });
    // v5.36: ô màu searchable (gõ ký tự bất kỳ) cho các dòng màu chế độ thủ công.
    function wireColorMau() {
      document.querySelectorAll('#cRows [data-ssid]').forEach(el => {
        if (el.dataset.wired) return; el.dataset.wired = '1';
        wireSearchableSelect(el.dataset.ssid, dm.mauSac, 'MauSacID', x => x.TenMau, () => {});
      });
    }
    wireColorMau();
    // v5.11 (phản hồi trực tiếp "sửa thẻ kho phần ảnh Ảnh đại diện chung vẫn bị mất mặc dù không sửa"):
    // đã rà soát kỹ toàn bộ luồng lưu (PUT /khohang/items/:id dùng AnhDaiDien=ISNULL(@AnhDaiDien,
    // AnhDaiDien) - CHỈ ghi đè khi thực sự chọn file mới, giữ nguyên nếu không chọn gì - logic lưu đã
    // đúng). Vấn đề thực sự nằm ở CHỖ NÀY: trước đây ô "Ảnh đại diện chung" khi Sửa KHÔNG hiện ảnh đang
    // lưu (khác hẳn "Ảnh màu" từng dòng, vốn đã hiện thumbnail cũ) - người dùng mở Sửa thấy ô chọn file
    // trống trơn, tưởng nhầm là ảnh đã mất dù dữ liệu vẫn còn nguyên trong CSDL. Nay thêm thumbnail hiện
    // đúng ảnh đang lưu (nếu có) + dòng chú thích, và cập nhật xem trước ngay khi chọn ảnh mới - để việc
    // giữ nguyên/thay ảnh nhìn thấy rõ ràng thay vì phải tin suông vào logic phía sau.
    const inpAnhFile = modal.querySelector('#inpAnhFile');
    if (inpAnhFile) {
      inpAnhFile.addEventListener('change', () => {
        const file = inpAnhFile.files && inpAnhFile.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        const cur = modal.querySelector('#anhDaiDienPreview');
        if (cur && cur.tagName === 'IMG') {
          cur.src = url;
        } else if (cur) {
          const img = document.createElement('img');
          img.id = 'anhDaiDienPreview'; img.className = 'thumb';
          img.style.cssText = 'width:48px;height:48px;object-fit:cover;border-radius:4px;';
          img.src = url;
          cur.replaceWith(img);
        }
      });
    }
    modal.querySelector('#btnAddColor').addEventListener('click', () => {
      document.getElementById('cRows').insertAdjacentHTML('beforeend', colorRowTemplate(null, { taoMoi: !isEdit })); wireRemove(); wireColorThumbPreview(modal); wireColorMau(); wireNhapRi(modal);
    });

    // Danh sach don hang san xuat - bien LOCAL cua lan mo form nay, nap 1 lan khi can (khong global).
    let donHangList = null;
    async function ensureDonHangList() {
      if (donHangList) return donHangList;
      const r = await apiGet('/api/khohang/donhang');
      donHangList = r.data;
      const mapped = donHangList.map(d => ({ DonHangID: d.DonHangID, Label: d.MaDH + ' - ' + d.TenSanPham }));
      const sel = modal.querySelector('#selDonHang');
      sel.innerHTML = '<option value="">-- Chọn đơn hàng --</option>' + opt(mapped, 'DonHangID', 'Label', isEdit ? row.DonHangID : '');
      return donHangList;
    }

    // v5.0 (muc 4a): hang "Nha san xuat" - CHI luc TAO MOI (isEdit=false) - khong cho bam "+ Them mau"
    // (mau bi khoa theo mau chinh cua don hang ra lenh san xuat, xem selDonHang change ben duoi).
    /* v6.82: nút "+ Thêm màu" LUÔN dùng được.
       Trước đây tạo mới mà chọn "Hàng nhà sản xuất" thì khóa nút này, vì màu được chép tự động từ
       lệnh SX. Nay không còn gắn lệnh SX nên khóa lại là bít đường khai màu. */
    function toggleAddColorBtn() {
      modal.querySelector('#btnAddColor').style.display = '';
    }

    /* Nguồn hàng giờ CHỈ còn là nhãn phân loại (Nhà SX / Đặt ngoài) — không đổi bố cục form nữa.
       Đơn vị tính phải khai cho CẢ HAI loại: trước đây hàng nhà SX bị ẩn 2 ô ĐVT vì lấy theo lệnh SX,
       nay không có lệnh SX thì không ẩn được, ẩn là lưu ra mã hàng không có đơn vị. */
    /* Nạp danh sách phiếu nhập kho của mã hàng đang sửa. Tạo mới thì chưa có mã hàng nên chưa có gì
       để tra — hiện dòng nhắc thay vì để trống khó hiểu. */
    let daNapPhieuNhap = false;

    /* Điền các ô của form theo MỘT DÒNG hàng của phiếu nhập. CHỈ điền mã/tên/ĐVT — KHÔNG điền số
       lượng: phiếu nhập lưu xong là đã cộng tồn, điền vào đây nữa là tồn đếm hai lần. */
    async function dienTheoDongPhieu(d2, soPhieu) {
      /* v6.89: điền mã/tên/ĐVT từ dòng phiếu vào form TẠO MỚI. Mã đã có trong danh mục là bình thường
         (phiếu nhập sinh ra); backend bổ sung thẻ kho cho mã đó — cùng một đường lưu với nút
         "+ Tạo thẻ kho mới", và form sẽ HỎI xác nhận trước khi gửi.
         KHÔNG điền số lượng: tồn của dòng phiếu này đã nằm trong tồn kho qua nguồn phiếu
         (vw_TonTheoMau, migration_v682). Điền vào ô "Nhập" nữa là ĐẾM HAI LẦN. */
      const dat = (sel, v) => { const el = modal.querySelector(sel); if (el && v != null && v !== '') el.value = v; };
      /* v6.94: #inpMaHang giờ là <select> (chọn từ danh mục hàng hóa). Gán value mà không có option
         khớp thì trình duyệt IM LẶNG về rỗng — phải tự chèn option rồi mới gán, và bắn 'change' để
         nhánh tự-điền tên/ĐVT/tỷ lệ chạy. */
      const oMaHang = modal.querySelector('#inpMaHang');
      if (oMaHang && d2.MaHang) {
        if (oMaHang.tagName === 'SELECT'
            && ![...oMaHang.options].some(o => o.value === String(d2.MaHang))) {
          oMaHang.add(new Option(String(d2.MaHang) + ' · ' + (d2.TenHang || ''), String(d2.MaHang)));
        }
        oMaHang.value = String(d2.MaHang);
        if (oMaHang.tagName === 'SELECT') oMaHang.dispatchEvent(new Event('change'));
      }
      dat('#inpTenHang', d2.TenHang);
      dat('#inpTenHoaDon', d2.TenHoaDon);   // v7.46: mã có sẵn thì điền luôn tên viết hóa đơn đã khai
      const oDvcb = modal.querySelector('[name="donViCoBan"]');
      if (oDvcb && d2.DonViCoBan) oDvcb.value = d2.DonViCoBan;
      const oDvqd = modal.querySelector('[name="donViQuyDoi"]');
      if (oDvqd && d2.DonViQuyDoi) oDvqd.value = d2.DonViQuyDoi;
      dat('#inpLoaiRi', d2.LoaiRi);
      toast(`Đã điền mã ${d2.MaHang} từ phiếu ${soPhieu}. Khai màu / ảnh / giá bán rồi bấm Lưu. Ô "Nhập" để 0 — số lượng của phiếu đã nằm trong tồn kho.`, 'success');
    }

    /* TẠO MỚI: nạp danh sách phiếu nhập loại SẢN XUẤT, chọn phiếu -> hiện các mã hàng trong phiếu
       để bấm "Dùng mã này". */
    async function napChonPhieuNhap() {
      const sel = modal.querySelector('#selPhieuNhap');
      const o = modal.querySelector('#dsPhieuNhap');
      if (!sel || !o) return;
      try {
        /* v6.88: KHÔNG lọc theo loại nhập nữa. Mã hàng mới có thể đến từ nhà cung cấp chứ không riêng
           gì hàng xưởng làm ra; lọc loaiNhap=SanXuat như bản trước là bỏ sót hẳn nhóm hàng mua ngoài. */
        const ds = (await apiGet('/api/nhapkho/phieu')).data || [];
        const con = ds.filter(p => p.TrangThai !== 'Đã hủy');
        if (!con.length) {
          sel.innerHTML = '<option value="">-- Chưa có phiếu nhập kho nào --</option>';
          o.innerHTML = 'Chưa có phiếu nhập kho nào. Lập ở <b>tab Phiếu nhập kho</b> trước — mã hàng mới sinh ra ở đó rồi quay lại đây bổ sung ảnh / giá bán / màu.';
          return;
        }
        sel.innerHTML = '<option value="">-- Chọn phiếu nhập kho --</option>'
          + con.map(p => `<option value="${p.PhieuNKID}">${escapeHtml(p.SoPhieu)} — ${fmtDate(p.NgayNhap)}${p.MaDH ? ' — ' + escapeHtml(p.MaDH) : ''} (${p.SoDong} dòng)</option>`).join('');
        o.innerHTML = 'Chọn một phiếu nhập ở trên để lấy mã hàng.';
        sel.onchange = async () => {
          if (!sel.value) { o.innerHTML = 'Chọn một phiếu nhập ở trên để lấy mã hàng.'; return; }
          o.textContent = 'Đang tải...';
          try {
            const kq = await apiGet('/api/nhapkho/phieu/' + sel.value);
            const dong = (kq.data && kq.data.chiTiet) || [];
            const sp = (kq.data && kq.data.header && kq.data.header.SoPhieu) || '';
            if (!dong.length) { o.innerHTML = 'Phiếu này không có dòng hàng nào.'; return; }
            o.classList.remove('empty-hint');
            o.innerHTML = `<div class="table-wrap" style="max-height:180px;overflow:auto;">
              <table class="data-table phieu-ke"><thead><tr>
                <th>Mã hàng</th><th>Tên hàng</th><th class="num">SL</th><th>ĐVT</th><th style="width:120px;"></th>
              </tr></thead><tbody>
                ${dong.map((d2, i) => `<tr>
                  <td><b>${escapeHtml(d2.MaHang || '')}</b></td>
                  <td>${escapeHtml(d2.TenHang || '')}</td>
                  <td class="num">${fmtNumber(d2.SoLuong)}</td>
                  <td>${escapeHtml(d2.DonVi || '')}</td>
                  <td><button type="button" class="btn small pn-dung" data-i="${i}">Mở thẻ kho</button></td>
                </tr>`).join('')}
              </tbody></table></div>`;
            o.querySelectorAll('.pn-dung').forEach(b2 => b2.onclick = () =>
              dienTheoDongPhieu(dong[Number(b2.dataset.i)], sp).catch(err => toast(err.message, 'error')));
            // Chỉ 1 dòng thì điền luôn, khỏi bắt bấm thêm một nút vô nghĩa.
            if (dong.length === 1) await dienTheoDongPhieu(dong[0], sp);
          } catch (err) { o.innerHTML = 'Không tải được phiếu: ' + escapeHtml(err.message); }
        };
        // Mở form từ nút "Tạo thẻ kho" ở tab Phiếu nhập kho -> chọn sẵn đúng phiếu đó.
        if (tuPhieuNhap && tuPhieuNhap.PhieuNKID) {
          sel.value = String(tuPhieuNhap.PhieuNKID);
          await sel.onchange();
          /* Phiếu nhiều mã mà bên gọi đã chỉ rõ mã nào thì điền đúng mã đó, khỏi bắt bấm lại. */
          if (tuPhieuNhap.maHang) {
            const nut = [...o.querySelectorAll('.pn-dung')].find((b2, i2) => {
              const tr = b2.closest('tr');
              return tr && tr.querySelector('b') && tr.querySelector('b').textContent.trim() === String(tuPhieuNhap.maHang).trim();
            });
            if (nut) nut.click();
          }
        }
      } catch (err) {
        o.innerHTML = 'Không tải được danh sách phiếu nhập: ' + escapeHtml(err.message);
      }
    }

    async function napPhieuNhap() {
      const o = modal.querySelector('#dsPhieuNhap');
      if (!o || daNapPhieuNhap) return;
      if (!isEdit) { daNapPhieuNhap = true; await napChonPhieuNhap(); return; }
      if (!row || !row.MaHangID) {
        o.innerHTML = 'Mã hàng mới chưa có phiếu nhập nào.';
        daNapPhieuNhap = true;
        return;
      }
      o.textContent = 'Đang tải...';
      try {
        const ds = (await apiGet('/api/nhapkho/theo-mahang/' + row.MaHangID)).data || [];
        daNapPhieuNhap = true;
        if (!ds.length) { o.innerHTML = 'Chưa có phiếu nhập kho nào cho mã hàng này.'; return; }
        o.classList.remove('empty-hint');
        o.innerHTML = `<div class="table-wrap" style="max-height:180px;overflow:auto;">
          <table class="data-table phieu-ke"><thead><tr>
            <th>Số phiếu</th><th>Ngày</th><th>Nguồn</th><th class="num">SL</th><th>ĐVT</th><th>Trạng thái</th>
          </tr></thead><tbody>
            ${ds.map(p => `<tr>
              <td><a href="#" class="pn-xem" data-id="${p.PhieuNKID}"><b>${escapeHtml(p.SoPhieu)}</b></a></td>
              <td>${fmtDate(p.NgayNhap)}</td>
              <td>${escapeHtml(p.LoaiNhap === 'SanXuat' ? ('SX' + (p.MaDH ? ' · ' + p.MaDH : '')) : (p.TenNCC || 'NCC'))}</td>
              <td class="num">${fmtNumber(p.SoLuong)}</td>
              <td>${escapeHtml(p.DonVi || '')}</td>
              <td>${p.TrangThai === 'Đã hủy' ? '<span class="badge red">Đã hủy</span>' : '<span class="badge green">Hoàn thành</span>'}</td>
            </tr>`).join('')}
          </tbody></table></div>`;
        o.querySelectorAll('.pn-xem').forEach(a2 => a2.onclick = (e) => {
          e.preventDefault();
          /* Mở ĐÈ LÊN form thẻ kho (ngăn xếp modal v5.97) — đóng phiếu là quay lại đúng form đang
             nhập dở, không mất dữ liệu người dùng đã gõ. */
          if (window.ModuleNhapKho) window.ModuleNhapKho.xemPhieu(a2.dataset.id);
          else toast('Chưa nạp module.nhapkho.js — copy file này rồi Ctrl+F5.', 'error');
        });
      } catch (err) {
        o.innerHTML = 'Không tải được danh sách phiếu nhập: ' + escapeHtml(err.message);
      }
    }

    function toggleLoaiHangBlocks() {
      const laNhaSanXuat = modal.querySelector('#selLoaiHang').value === 'NhaSanXuat';
      modal.querySelector('#blockPhieuNhap').style.display = laNhaSanXuat ? '' : 'none';
      if (laNhaSanXuat) napPhieuNhap();
      toggleAddColorBtn();
    }
    /* v6.94: chọn mã hàng -> TỰ ĐIỀN tên / 2 ĐVT / tỷ lệ / giá bán theo DANH MỤC HÀNG HÓA.
       Không tự điền thì người dùng phải khai lại bằng tay và chắc chắn có ngày lệch với danh mục —
       mà tỷ lệ quy đổi lệch là tồn kho sai gấp <tỷ lệ> lần. */
    const oMa = modal.querySelector('#inpMaHang');
    if (!isEdit && oMa && oMa.tagName === 'SELECT') {
      oMa.addEventListener('change', () => {
        const mh = timMaHang(oMa.value);
        if (!mh) return;
        const dat = (sel, v) => { const el = modal.querySelector(sel); if (el && v != null && v !== '') el.value = v; };
        dat('#inpTenHang', mh.TenHang);
        dat('#inpTenHoaDon', mh.TenHoaDon);   // v7.46
        const oCb = modal.querySelector('[name="donViCoBan"]');
        const oQd = modal.querySelector('[name="donViQuyDoi"]');
        /* ⚠️ Gán vào <select> mà giá trị không khớp option nào thì trình duyệt IM LẶNG về rỗng.
           optDonVi() đã luôn chèn giá trị đang lưu, nhưng giá trị đến từ danh mục hàng hóa lại có thể
           chưa có trong option -> tự chèn rồi mới gán. */
        const ganSelect = (el, v) => {
          if (!el || v == null || v === '') return;
          if (![...el.options].some(o => o.value === String(v))) el.add(new Option(String(v), String(v)));
          el.value = String(v);
        };
        ganSelect(oCb, mh.DonViCoBan);
        ganSelect(oQd, mh.DonViQuyDoi);
        dat('#inpLoaiRi', mh.LoaiRi);
        if (mh.GiaBan != null) dat('#inpGiaBan', mh.GiaBan);
        // Tỷ lệ vừa đổi -> các ô Số cắt/Nhập theo Ri phải tính lại theo hệ số mới.
        if (inpLoaiRi) inpLoaiRi.dispatchEvent(new Event('change'));
      });
    }

    modal.querySelector('#selLoaiHang').addEventListener('change', toggleLoaiHangBlocks);
    if (loaiHangInit === 'NhaSanXuat') napPhieuNhap();
    toggleAddColorBtn();

    // Goi y tu dong dien ten hang/ma hang/mau chinh khi chon 1 don hang san xuat - CHI ap dung luc
    // TAO MOI (isEdit=false) de tranh xoa mat mau/anh nguoi dung da nhap san khi Sua.
    // v5.0 (muc 4a): danh sach mau GIOI HAN dung mau chinh cua don hang (khong con hien tat ca mau
    // trong danh muc), va "So cat" dien tu dong tu SL luy ke cong doan Cat, KHONG cho sua tay.
    /* v10.44 (Nguyen 1/12): ảnh đại diện gợi ý từ lệnh (ảnh màu đầu tiên) — dùng khi TẠO MỚI mà không chọn file. */
    let anhDaiDienGoiY = null;
    modal.querySelector('#selDonHang').addEventListener('change', async (e) => {
      const donHangId = e.target.value;
      if (!donHangId || isEdit) return;
      try {
        const r = await apiGet(`/api/khohang/donhang/${donHangId}/goiy`);
        const { tenHangGoiY, maHangGoiY, mauChinh, soCatTheoMau, soNhapTheoMau, maHangTuLenh } = r.data;
        anhDaiDienGoiY = r.data.anhDaiDienGoiY || null;
        modal.querySelector('#inpTenHang').value = tenHangGoiY || '';
        modal.querySelector('#inpMaHang').value = maHangGoiY || '';
        /* v10.44b: tên viết hóa đơn (VAT) khai ở Đơn giá công đoạn may — chỉ điền khi lệnh có, không xoá ô người dùng đã gõ. */
        const oHD = modal.querySelector('#inpTenHoaDon');
        if (oHD && r.data.tenHoaDonGoiY) oHD.value = r.data.tenHoaDonGoiY;
        if (Array.isArray(mauChinh) && mauChinh.length) {
          /* v10.44: LinkAnh = ảnh theo màu của lệnh (DonHangAnhMau / dòng vải) → data-existing-anh → lưu vào TheKhoChiTietMau.LinkAnh. */
          modal.querySelector('#cRows').innerHTML = mauChinh
            .map(m => colorRowTemplate({ MauSacID: m.MauSacID, SoCatCai: 0, NhapCai: 0, LinkAnh: m.LinkAnh || '' }, {
              colorOptions: mauChinh, soCatReadonly: true, soCat: (soCatTheoMau && soCatTheoMau[m.MauSacID]) || 0,
              nhapReadonly: true, nhap: (soNhapTheoMau && soNhapTheoMau[m.MauSacID]) || 0
            })).join('');
          wireRemove(); wireColorThumbPreview(modal); wireNhapRi(modal);
        }
        toggleAddColorBtn();
        const soAnh = (mauChinh || []).filter(m => m.LinkAnh).length;
        toast('Đã tự động điền theo đơn hàng sản xuất' + (maHangTuLenh ? ' (mã = Mã sản phẩm của lệnh)' : '') + (soAnh ? `, ${soAnh} ảnh màu lấy từ lệnh` : '') + ', kiểm tra lại trước khi lưu.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });

    modal.querySelector('#iForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const submitBtn = modal.querySelector('button[type="submit"]');
      submitBtn.disabled = true; submitBtn.textContent = 'Đang lưu...';
      try {
        // v5.41.2: khi SỬA mà KHÔNG chọn ảnh mới -> gửi thẳng ảnh cũ (row.AnhDaiDien) thay vì null,
        // giống cách ảnh màu dùng data-existing-anh. Không phụ thuộc ISNULL phía backend nên ảnh đại
        // diện chung KHÔNG bị mất dù không đụng vào (đây là nguyên nhân ảnh vẫn mất ở các bản trước).
        let anhDaiDien = isEdit ? (row.AnhDaiDien || null) : (anhDaiDienGoiY || null);   // v10.44: tạo mới từ lệnh ⇒ ảnh màu đầu tiên của lệnh làm ảnh đại diện nếu không chọn file
        const file = fd.get('anhFile');
        if (file && file.size) anhDaiDien = await uploadFile(file, fd.get('maHang'));

        const colorRows = Array.from(modal.querySelectorAll('#cRows > div'));
        const colorsPayload = [];
        for (const r of colorRows) {
          const mauSelEl = r.querySelector('.c-mau');           // dropdown ràng buộc (Nhà SX)
          const freeEl = r.querySelector('.c-mau-free');        // v5.46: ô màu tự do/chọn sẵn
          const mauSacId = mauSelEl ? mauSelEl.value : '';
          const tenMau = freeEl ? freeEl.value.trim() : '';
          if (!mauSacId && !tenMau) continue;                   // bỏ dòng chưa chọn/nhập màu
          const colorFile = r.querySelector('.c-anhfile').files[0];
          let linkAnh = r.dataset.existingAnh || null;
          if (colorFile && colorFile.size) {
            linkAnh = await uploadFile(colorFile, fd.get('maHang') + '_mau' + (mauSacId || tenMau));
          }
          colorsPayload.push({
            mauSacId, tenMau, soCat: r.querySelector('.c-socat').value, nhap: r.querySelector('.c-nhap').value, linkAnh,
            ghiChu: r.querySelector('.c-ghichu') ? r.querySelector('.c-ghichu').value : null   // v5.52
          });
        }
        const loaiHangVal = fd.get('loaiHang');
        const body = {
          maHang: fd.get('maHang'), tenHang: fd.get('tenHang'), giaBan: fd.get('giaBan'),
          /* v7.46: GỬI CẢ KHI RỖNG — backend phân biệt "gửi rỗng = xóa" với "không gửi = giữ nguyên",
             nên form này (form CÓ ô đó) phải luôn gửi, kẻo xóa trắng ô rồi lưu mà không xóa được. */
          tenHoaDon: fd.get('tenHoaDon') || '',
          loaiRi: fd.get('loaiRi'), theKhoDanhMucId: fd.get('theKhoDanhMucId') || null,
          anhDaiDien, colors: colorsPayload,
          loaiHang: loaiHangVal,
          donHangId: loaiHangVal === 'NhaSanXuat' ? (fd.get('donHangId') || null) : null,
          donViCoBan: fd.get('donViCoBan') || 'Cái',
          donViQuyDoi: fd.get('donViQuyDoi') || 'Ri',
          nhomSanPhamId: fd.get('nhomSanPhamId') || null,
          // v6.61: không gửi giaAloha nữa — backend ISNULL nên giá trị cũ trong CSDL giữ nguyên.
          maBarcode: fd.get('maBarcode') || null,
          viTriKho: fd.get('viTriKho') || '',   // v11.73: gửi cả khi rỗng — xoá được (như tenHoaDon)
          congKhai: !!modal.querySelector('#tkCongKhai').checked   // v6.71
          /* v6.93: BỎ cờ `tuPhieuNKID`. Backend xử lý "mã đã tồn tại" GIỐNG NHAU cho mọi lối vào —
             một nghiệp vụ thì một luồng dữ liệu. Việc hỏi xác nhận nằm ngay dưới đây, dùng chung cho
             cả nút "+ Tạo thẻ kho mới" và nút "Tạo thẻ kho" ở phiếu nhập kho. */
        };
        /* Mã đã có trong danh mục -> HỎI trước khi gửi. Không hỏi thì gõ trùng mã do vô ý sẽ bị gộp
           màu/ảnh/giá vào một mã khác mà người dùng không hay. */
        if (!isEdit) {
          const daCo = dsMaTrongDanhMuc.has(chuanMa(body.maHang));
          if (daCo && !confirm('Mã ' + body.maHang + ' ĐÃ CÓ trong danh mục.\n\n'
            + 'Bấm OK để BỔ SUNG thẻ kho (màu / ảnh / giá bán / danh mục) cho mã này.\n'
            + 'Số lượng tồn KHÔNG thay đổi. Bấm Cancel nếu anh gõ trùng mã do nhầm.')) {
            submitBtn.disabled = false; submitBtn.textContent = 'Lưu';
            return;
          }
        }
        let kq = null;
        if (isEdit) kq = await apiPut('/api/khohang/items/' + row.MaHangID, body);   // v11.73: giữ kq — máy chủ báo nếu vị trí chưa lưu được
        else kq = await apiPost('/api/khohang/items', body);

        closeModal();
        toast((kq && kq.message) ? kq.message : 'Đã lưu thẻ kho.', 'success');
        // Tao moi tu tab "Tao the kho moi" (v5.3) -> chuyen sang tab danh sach de thay ngay ket qua.
        if (!isEdit) activeTab = 'items';
        render(container, currentUser);
      } catch (err) {
        toast(err.message, 'error');
        submitBtn.disabled = false; submitBtn.textContent = 'Lưu';
      }
    });
  }

  // v5.19: fmtDualUnit(cai, loaiRi, donViCoBan, donViQuyDoi) chuyen sang common.js (dung CHUNG voi
  // module.qlsx.js cho Cau truc vai/In lenh san xuat - xem ghi chu tai common.js) - giu nguyen cach
  // goi/hanh vi, chi khong con dinh nghia rieng o day.

  // Xem anh phong to - dung chung cho anh dai dien va anh tung mau (muc 4b, mo rong muc 1 v5.4).
  // v5.4: them tham so onCloseCb TUY CHON - khi zoom duoc mo TU BEN TRONG 1 modal khac (vd "chi tiet
  // ma hang" openHistory), modal do se bi THAY THE (openModal khong stack), nen phai truyen callback
  // de dong lightbox quay lai dung modal cu thay vi mat het (giong pattern onClose cua openQuickOrderModal).
  /* v7.77: dùng lớp xem ảnh DÙNG CHUNG của common.js — có nút ✕ to, bấm nền/Esc/nút Back điện thoại
     đều đóng được (xem ghi chú ở xemAnh()).
     `onCloseCb` không còn cần: bản cũ dựng bằng openModal nên MỞ ĐÈ THAY THẾ modal "chi tiết mã
     hàng" đang xem, phải có callback để dựng lại modal đó. Lớp mới nằm ĐỘC LẬP, phủ lên trên, nên
     đóng ra là modal cũ vẫn còn nguyên — đúng ý "về màn hình gần nhất". Vẫn nhận tham số để các
     chỗ gọi cũ không phải sửa. */
  function openImageLightbox(src, title, onCloseCb) {
    xemAnh(src, title || 'Ảnh');
  }

  // Dat hang nhanh tu man hinh chi tiet mau (muc 4b): co dinh 1 ma hang + 1 mau, cho phep them NHIEU
  // khach cung luc - moi khach 1 dong, gui tuan tu tung don POST /orders (khong gop chung) de doi
  // chieu ton kho chinh xac giua cac khach (khach sau se thay ton da tru cho khach truoc do).
  /* v6.44: chuyển RA NGOÀI openOrderForm để "Đặt hàng nhanh" dùng CHUNG — trước đây chỉ form "Lên đơn
     đặt hàng" có, còn Đặt hàng nhanh gõ cứng Cái/Ri nên hai form ra kết quả khác nhau.

     Đơn vị GỐC của 1 mã hàng: mã quản theo đơn vị GỘP (ĐVT chính trùng ĐVT quy đổi) thì đơn vị gốc
     không được lưu ở đâu cả -> lùi về 'Cái'. Mã bình thường thì ĐVT chính CHÍNH LÀ đơn vị gốc.
     2 lựa chọn = ĐVT gốc + ĐVT quy đổi; mặc định chọn ĐVT quy đổi khi tỷ lệ > 1 vì xưởng đặt theo
     đơn vị gộp (v6.24.4). */
  function dvGocCua(item) {
    const dv = String((item && item.DonViCoBan) || 'Cái').trim();
    return donViChinhLaGop(item) ? 'Cái' : dv;
  }
  function dsDonViCua(item) {
    const he = Number(item && item.LoaiRi) || 1;
    const goc = dvGocCua(item);
    const gop = String((item && item.DonViQuyDoi) || '').trim();
    const ds = [{ giaTri: goc, nhan: goc, macDinh: !(gop && he > 1) }];
    if (gop && gop !== goc) ds.push({ giaTri: gop, nhan: gop + (he > 1 ? he : ''), macDinh: he > 1 });
    return ds;
  }
  function optDonViCua(item) {
    return dsDonViCua(item).map(dv =>
      `<option value="${escapeHtml(dv.giaTri)}" ${dv.macDinh ? 'selected' : ''}>${escapeHtml(dv.nhan)}</option>`).join('');
  }
  /* v8.27: BẢN SAO PHÍA CLIENT của `orderQtyToBase()` ở backend/routes/khohang.js (route POST /orders) —
     quy số lượng người dùng gõ (theo đơn vị họ đang chọn ở ô "Đơn vị") về ĐƠN VỊ CHÍNH của mã hàng (đơn
     vị lưu tồn kho thật, TonCai/DangGiu đều theo đơn vị này). Dùng để so sánh SỐNG với "Khả dụng" ngay
     trong form Lên đơn đặt hàng (xem `veKhaDung()` trong `openOrderForm`) — TRƯỚC ĐÂY chỉ backend kiểm
     lúc bấm Lưu. ⚠️ SỬA CÔNG THỨC Ở ĐÂY THÌ PHẢI SỬA CẢ `orderQtyToBase()` bên backend — 2 nơi PHẢI khớp
     nhau tuyệt đối, lệch 1 trong 2 là cảnh báo phía trước và điều kiện chặn lúc Lưu nói khác nhau. Dùng
     lại ĐÚNG 2 hàm `laDonViGop`/`donViChinhLaGop` (đã có sẵn trong common.js, backend cũng dùng cùng tên
     — xem ghi chú ở common.js) nên công thức tự động khớp logic, chỉ khác chỗ gọi. */
  function orderQtyToBaseClient(soLuong, orderDonVi, donViCoBan, loaiRi, donViQuyDoi) {
    const n = Number(soLuong) || 0, he = Number(loaiRi) || 1;
    const mh = { DonViCoBan: donViCoBan, DonViQuyDoi: donViQuyDoi };
    const cai = laDonViGop(orderDonVi, mh) ? n * he : n;
    const base = donViChinhLaGop(mh) ? cai / he : cai;
    return Math.round(base);
  }

  /* v6.44: ĐỒNG BỘ với form "Lên đơn đặt hàng". Hai chỗ trước đây lệch nhau, đều sai âm thầm:
       1) Ô Đơn vị gõ cứng "Cái"/"Ri". Mã hàng khai ĐVT quy đổi là "Bộ"/"Tá"/... thì chọn "Ri" xong
          backend KHÔNG nhân hệ số -> giữ hàng thiếu đúng <tỷ lệ> lần, không báo lỗi gì.
          Nay lấy đúng ĐVT chính + ĐVT quy đổi CỦA CHÍNH mã hàng đó (v6.31), kèm dòng quy đổi.
       2) Ô Khách gõ tự do. Tên khách là KHÓA GOM CÔNG NỢ — gõ lệch một dấu là tách thành khách khác.
          Form đầy đủ đã bỏ gõ tự do từ v6.23.2, chỗ này còn sót. Nay cũng chọn từ danh mục. */
  async function openQuickOrderModal(hangInfo, mauSacId, tenMau, perm) {
    const dsKhach = await apiGet('/api/danhmuc/khachhang').then(r => r.data || []).catch(() => []);
    const optKhach = (dsKhach || []).map(k =>
      `<option value="${escapeHtml(k.TenKhachHang)}">${escapeHtml(k.TenKhachHang)}${k.SDT ? ' · ' + escapeHtml(k.SDT) : ''}</option>`).join('');
    const heSo = Number(hangInfo && hangInfo.LoaiRi) || 1;
    let rowCount = 0;
    function rowTemplate() {
      rowCount++;
      return `<div class="form-grid" style="grid-template-columns:1.3fr .8fr .9fr auto;gap:8px;align-items:end;margin-bottom:8px;" data-qrow>
        <div><label>Khách hàng *</label><select class="q-khach" required><option value="">-- chọn khách --</option>${optKhach}</select></div>
        <div><label>Số lượng</label><input class="q-sl" type="number" min="1" value="1">
          <div class="q-quydoi" style="font-size:11px;color:#5f6368;"></div></div>
        <div><label>Đơn vị</label><select class="q-donvi">${optDonViCua(hangInfo)}</select></div>
        <div><button type="button" class="btn small danger q-remove">X</button></div>
      </div>`;
    }
    // Dòng quy đổi: đặt theo đơn vị gộp thì hiện ra bằng bao nhiêu đơn vị chính, để nhìn là biết ngay.
    function capNhatQuyDoi(rowEl) {
      const o = rowEl.querySelector('.q-quydoi');
      if (!o) return;
      const sl = Number(rowEl.querySelector('.q-sl').value) || 0;
      const dv = rowEl.querySelector('.q-donvi').value;
      const goc = dvGocCua(hangInfo);
      o.textContent = (laDonViGop(dv, hangInfo) && heSo > 1 && sl)
        ? `= ${fmtNumber(sl * heSo)} ${goc}` : '';
    }
    // v5.3 (muc 2): thoat khoi "Dat hang nhanh" (Huy / phim Esc / nut ✕) quay lai "Chi tiet ma hang"
    // (openHistory) thay vi mat het luon - dung opts.onClose cua openModal() (xem common.js).
    const backToHistory = () => openHistory(hangInfo.MaHang, perm);
    const modal = openModal(`
      <h3>Đặt hàng nhanh — ${escapeHtml(hangInfo.MaHang)} · ${escapeHtml(tenMau)}</h3>
      <p style="font-size:13px;color:#5f6368;margin-top:-6px;">Có thể thêm nhiều khách cùng lúc, cho đúng 1 mã hàng + 1 màu này.</p>
      <form id="qForm">
        <div id="qRows">${rowTemplate()}</div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn small secondary" id="btnAddQ">+ Thêm khách</button>
          ${/* v6.44: giống form đầy đủ — khách chưa có trong danh mục thì thêm ngay tại đây. */''}
          <button type="button" class="btn small secondary" id="btnQThemKhach">+ Khách mới</button>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancelQ">Hủy</button>
          <button type="submit" class="btn">Lưu đặt hàng</button>
        </div>
      </form>`, { onClose: backToHistory });
    modal.querySelector('#btnCancelQ').addEventListener('click', backToHistory);
    function wireRow(rowEl) {
      const btn = rowEl.querySelector('.q-remove');
      if (btn) btn.onclick = () => {
        if (modal.querySelectorAll('#qRows > div').length > 1) rowEl.remove();
      };
      rowEl.querySelector('.q-sl').addEventListener('input', () => capNhatQuyDoi(rowEl));
      rowEl.querySelector('.q-donvi').addEventListener('change', () => capNhatQuyDoi(rowEl));
      capNhatQuyDoi(rowEl);
    }
    modal.querySelectorAll('[data-qrow]').forEach(wireRow);
    modal.querySelector('#btnAddQ').addEventListener('click', () => {
      const box = modal.querySelector('#qRows');
      box.insertAdjacentHTML('beforeend', rowTemplate());
      wireRow(box.lastElementChild);
    });
    // v6.44: thêm khách vào danh mục rồi chọn luôn cho MỌI dòng đang để trống.
    modal.querySelector('#btnQThemKhach').addEventListener('click', async () => {
      const kh = await themKhachNhanh('');
      if (!kh) return;
      dsKhach.push(kh);
      modal.querySelectorAll('.q-khach').forEach(sel => {
        const o = document.createElement('option');
        o.value = kh.TenKhachHang; o.textContent = kh.TenKhachHang + (kh.SDT ? ' · ' + kh.SDT : '');
        sel.appendChild(o);
        if (!sel.value) sel.value = kh.TenKhachHang;
      });
    });
    modal.querySelector('#qForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const rows = Array.from(modal.querySelectorAll('#qRows > div'));
      const submitBtn = modal.querySelector('button[type="submit"]');
      submitBtn.disabled = true; submitBtn.textContent = 'Đang lưu...';
      const errors = [];
      let okCount = 0;
      for (const r of rows) {
        const tenKhach = r.querySelector('.q-khach').value.trim();
        const soLuong = r.querySelector('.q-sl').value;
        const donVi = r.querySelector('.q-donvi').value;
        if (!tenKhach) { errors.push('Chưa chọn khách hàng ở một dòng.'); continue; }
        try {
          await apiPost('/api/khohang/orders', { tenKhach, items: [{ maHangId: hangInfo.MaHangID, mauSacId, soLuong, donVi }] });
          okCount++;
        } catch (err) { errors.push(tenKhach + ': ' + err.message); }
      }
      if (okCount) toast(`Đã lên đơn cho ${okCount} khách.`, 'success');
      if (errors.length) toast(errors.join('\n'), 'error');
      submitBtn.disabled = false; submitBtn.textContent = 'Lưu đặt hàng';
      if (!errors.length) { closeModal(); openHistory(hangInfo.MaHang, perm); }
    });
  }

  // Trang lich su mo rong: chi tiet ton theo tung mau (nhap/xuat/ton, hien song song 2 don vi, +
  // anh theo tung mau va nut "Dat hang" nhanh - muc 4b) + giu nguyen bang lich su ben duoi.
  async function openHistory(maHang, perm) {
    const res = await apiGet(`/api/khohang/items/${encodeURIComponent(maHang)}/history`);
    const { hangInfo, colorDetail, orders } = res.data;
    const loaiRi = hangInfo.LoaiRi;
    const donViCoBan = hangInfo.DonViCoBan;
    const donViQuyDoi = hangInfo.DonViQuyDoi;
    // v5.51: dữ liệu để Sửa đơn + nút thao tác NGAY trong Lịch sử mã hàng (giống màn Đơn khách đặt hàng).
    const itemsRes = await apiGet('/api/khohang/items');
    const allItems = itemsRes.data.tongHop, chiTiet = itemsRes.data.chiTiet;
    const khachList = [...new Set(orders.map(o => o.TenKhach).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    const histStatusButtons = (o) => ['Chờ xử lý', 'Đã giao', 'Đã hủy'].filter(s => s !== o.TrangThai).map(s => `<button class="btn small secondary act-h-status" data-id="${o.DonID}" data-status="${s}">${s}</button>`).join(' ');
    const histActions = !!(perm && (perm.canEdit || perm.canDelete));
    /* v7.59: mã này đang có MẪU ở những khách nào (gửi qua phiếu bán hàng có tích "Gửi mẫu", chưa
       nhận lại bằng Phiếu nhập lại). Hữu ích khi cần tìm mẫu để đòi về.
       ⚠️ Bọc try/catch: đây là API PHỤ. Nó lỗi/403 mà để ném ra thì cả popup Lịch sử không mở được —
       đúng kiểu "bấm vào không có gì xảy ra" đã gặp nhiều lần. */
    let mauOKhach = [];
    try {
      mauOKhach = (await apiGet('/api/banhang/hangmau/nhac?maHangID=' + hangInfo.MaHangID)).data || [];
    } catch (e) { console.warn('[hàng mẫu] không lấy được mẫu đang ở khách của mã này:', e.message); }
    const modal = openModal(`
      <h3>Lịch sử &amp; chi tiết theo màu — ${escapeHtml(hangInfo.MaHang)} (${escapeHtml(hangInfo.TenHang)})</h3>
      ${hangInfo.AnhDaiDien ? `<img class="thumb hist-main-thumb" loading="lazy" decoding="async" src="${escapeHtml(anhNho(hangInfo.AnhDaiDien, 160))}" style="width:72px;height:72px;object-fit:cover;border-radius:6px;cursor:pointer;margin-bottom:10px;" title="Bấm để phóng to ảnh đại diện">` : ''}

      <h4 style="margin:0 0 8px;">Chi tiết theo màu</h4>
      ${/* v7.38: THÊM cột "Nhập lại" (hàng khách trả). Nhập lại KHÔNG tạo bản ghi nhập — nó GIẢM
           `TheKhoChiTietMau.XuatCai` (xem đầu backend/utils/nhapLaiHangHoa.js). Nên trước đây cột
           "Nhập" không đổi và cột "Xuất" tự thấp đi mà không dòng nào giải thích ⇒ "tồn đã cộng mà
           chi tiết không thể hiện ra". Đặt cạnh Xuất vì nó là phần ĐIỀU CHỈNH của Xuất.
           8 cột: Ảnh · Ghi chú · Màu · Nhập · Xuất · Nhập lại · Tồn · Thao tác (colspan dưới = 8). */''}
      <table><thead><tr><th>Ảnh</th><th>Ghi chú</th><th>Màu</th><th>Nhập</th><th>Xuất</th><th>Nhập lại</th><th>Tồn</th><th style="width:180px">Thao tác</th></tr></thead>
      <tbody>${colorDetail.map((c, idx) => `<tr>
        <td>${c.LinkAnh ? `<img class="thumb hist-thumb" data-idx="${idx}" loading="lazy" decoding="async" src="${escapeHtml(anhNho(c.LinkAnh, 80))}" style="width:36px;height:36px;object-fit:cover;border-radius:4px;cursor:pointer;">` : ''}</td>
        <td style="white-space:pre-wrap;">${escapeHtml(c.GhiChu || '')}</td>
        <td>${escapeHtml(c.TenMau)}</td>
        ${/* v6.89: cột "Nhập" của lịch sử phải là TỔNG cả 2 nguồn (thẻ kho + phiếu nhập kho), khác
             với ô Nhập của form Sửa (chỉ phần thẻ kho). Endpoint trả cả 2 trường riêng.
             v6.95: TÁCH RÕ số nào đến từ phiếu nhập kho — trước đây chỉ thấy một con số gộp nên khi
             số nằm hết ở màu "(Không phân màu)" thì không hiểu vì sao màu thật lại tồn 0. */''}
        <td>${fmtDualUnit(c.TongNhapCai != null ? c.TongNhapCai : c.NhapCai, loaiRi, donViCoBan, donViQuyDoi)}
          ${Number(c.NhapTuPhieu) ? `<div style="font-size:11px;color:#5f6368;">trong đó ${fmtNumber(c.NhapTuPhieu)} từ phiếu nhập kho</div>` : ''}
          ${String(c.TenMau || '') === '(Không phân màu)' && Number(c.TonCai) > 0
            ? `<div style="font-size:11px;color:#c62828;">⚠️ hàng chưa gán màu — không đặt/bán được theo màu. Sửa phiếu nhập kho để chọn màu.</div>` : ''}</td>
        <td>${fmtDualUnit(c.XuatCai, loaiRi, donViCoBan, donViQuyDoi)}
          ${Number(c.NhapLai) ? `<div style="font-size:11px;color:#5f6368;">đã trừ ${fmtNumber(c.NhapLai)} trả lại</div>` : ''}</td>
        <td>${Number(c.NhapLai) ? fmtDualUnit(c.NhapLai, loaiRi, donViCoBan, donViQuyDoi) : ''}</td>
        <td>${fmtDualUnit(c.TonCai, loaiRi, donViCoBan, donViQuyDoi)} ${Number(c.TonCai) < 0 ? '<span class="badge danger">Âm kho</span>' : ''}</td>
        <td>${perm && perm.canCreate ? `<button type="button" class="btn small secondary act-quick-order" data-idx="${idx}">Đặt hàng</button>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Chưa có chi tiết theo màu</td></tr>'}</tbody></table>

      ${/* v7.59: HÀNG MẪU ĐANG Ở KHÁCH — chỉ hiện khi thật sự có, để không làm dài popup vô ích.
           Số ở đây = SL trên phiếu bán hàng có tích "Gửi mẫu" TRỪ phần đã nhận lại qua Phiếu nhập
           lại; cùng công thức với ô "còn trả được" bên Phiếu nhập lại nên không thể lệch. */''}
      ${mauOKhach.length ? `
      <h4 style="margin:18px 0 8px;">Hàng mẫu đang ở khách</h4>
      <table><thead><tr><th>Khách hàng</th><th>Màu</th><th>Còn ở khách</th><th>Số ngày mượn</th><th>Phiếu gửi</th></tr></thead>
      <tbody>${mauOKhach.map(r => `<tr>
        <td>${escapeHtml(r.TenKhach || '')}</td>
        <td>${escapeHtml(r.TenMau || '')}</td>
        <td style="text-align:right;"><b style="color:#c0392b;">${fmtNumber(r.ConOKhachCai)}</b> ${escapeHtml(r.DonViCoBan || 'Cái')}</td>
        <td style="text-align:right;">${fmtNumber(r.SoNgayMuon)}</td>
        <td>${escapeHtml((r.SoPhieu || []).join(', '))}</td></tr>`).join('')}</tbody></table>
      <div class="empty-hint" style="text-align:left;">Khách trả mẫu thì lập <b>Phiếu nhập lại</b> (hoàn tồn + trừ công nợ), không phải Phiếu nhập kho.</div>` : ''}

      ${/* v7.14: BỎ bảng "Lịch sử nhập / xuất theo chứng từ" (v7.12) — dồn 3 bảng vào một modal làm
           rối, và bảng đó trùng việc với Báo cáo tồn kho hàng hóa (bấm mã hàng để xem chi tiết chứng
           từ). Thay vào đó bảng "Lịch sử đặt hàng" ngay dưới có bộ lọc riêng trên chính dòng tiêu đề. */''}
      <h4 style="margin:18px 0 8px;">Lịch sử đặt hàng</h4>
      <table><thead>
        ${/* v7.20: cột PHIẾU BÁN HÀNG — biết ngay màu đó đã được lập cho phiếu nào. Số phiếu lấy từ
             chứng từ THẬT (dòng phiếu chưa hủy đang chứa đơn), không lấy theo cờ trên đơn. */''}
        ${/* v7.39.1: cột Thao tác 320px → 160px (một nửa) và khai bề rộng cho các cột còn lại để
             chỗ dư dồn sang Khách / Màu / Phiếu — ba cột hay bị cắt chữ nhất. Nút trong ô Thao tác
             tự xuống dòng nhờ white-space:normal (mặc định của td), không bị tràn. */''}
        <tr><th style="width:92px">Thời gian</th><th>Khách</th><th>Màu</th><th style="width:64px">SL</th>
          <th style="width:64px">Đơn vị</th><th style="width:110px">Trạng thái</th><th style="width:150px">Phiếu bán hàng</th>${histActions ? '<th style="width:160px">Thao tác</th>' : ''}</tr>
        ${/* Dòng LỌC nằm ngay trong <thead> — cùng kiểu với ô lọc của màn "Đơn khách đặt hàng",
             lọc NGAY trên dữ liệu đã tải (không gọi lại API) nên đổi ô nào là thấy ngay. */''}
        <tr id="histLocRow">
          <th><input type="date" id="hlTu" style="width:100%;" title="Từ ngày"><input type="date" id="hlDen" style="width:100%;margin-top:3px;" title="Đến ngày"></th>
          ${/* v7.15: cột Khách LẤY TỪ DANH SÁCH khách đã đặt CHÍNH mã hàng này (khachList) thay vì ô gõ
               tay — gõ tay dễ sai chính tả/thiếu dấu là ra 0 dòng mà không hiểu vì sao. Select vẫn gõ
               tìm được nhờ enhanceSelects (common.js). */''}
          <th><select id="hlKhach" style="width:100%;"><option value="">— Tất cả —</option>${khachList.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('')}</select></th>
          <th><select id="hlMau" style="width:100%;"><option value="">— Tất cả —</option>${colorDetail.map(c => `<option value="${c.MauSacID}">${escapeHtml(c.TenMau)}</option>`).join('')}</select></th>
          <th></th>
          <th><select id="hlDonVi" style="width:100%;"><option value="">— Tất cả —</option>${[...new Set(orders.map(o => o.DonVi).filter(Boolean))].map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}</select></th>
          ${/* v7.39: thêm 'Hoàn thành' — trạng thái THẬT của phiếu nhập lại (migration_v676:
               'Hoàn thành' / 'Đã hủy'), để lọc riêng xem/ẩn các dòng khách trả hàng. */''}
          <th><select id="hlTrangThai" style="width:100%;"><option value="">— Tất cả —</option>${['Chờ xác nhận', 'Chờ xử lý', 'Đã xuất hàng', 'Đã giao', 'Đã hủy', 'Hoàn thành'].map(s => `<option value="${s}">${s}</option>`).join('')}</select></th>
          <th><select id="hlPhieu" style="width:100%;"><option value="">— Tất cả —</option><option value="__chua">(chưa có phiếu)</option>${[...new Set(orders.map(o => o.SoPhieuBH).filter(Boolean))].sort().map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}</select></th>
          ${histActions ? '<th><button type="button" class="btn small secondary" id="hlReset">Bỏ lọc</button></th>' : ''}
        </tr>
      </thead>
      <tbody id="histOrdBody"></tbody>
      <tfoot><tr><th colspan="${histActions ? 8 : 7}" style="text-align:right;" id="histOrdTong"></th></tr></tfoot></table>
      <div class="modal-actions">${histActions ? '' : '<button class="btn small secondary" id="hlReset">Bỏ lọc</button>'}<button class="btn secondary" id="btnClose">Đóng</button></div>`);
    // Mo rong modal cho vua 2 bang (min() de tren mobile van gioi han theo 96vw nhu CSS mac dinh)
    modal.querySelector('.modal').style.maxWidth = 'min(960px, 96vw)';
    modal.querySelector('#btnClose').addEventListener('click', closeModal);
    // v5.4 (muc 1): dong lightbox (anh dai dien HOAC anh theo mau) phai quay lai dung man hinh
    // "chi tiet ma hang" nay (openHistory), khong duoc mat het - truyen onClose = mo lai openHistory.
    const backToDetail = () => openHistory(maHang, perm);
    const mainThumb = modal.querySelector('.hist-main-thumb');
    if (mainThumb) mainThumb.addEventListener('click', () => openImageLightbox(hangInfo.AnhDaiDien, hangInfo.MaHang + ' · Ảnh đại diện', backToDetail));
    modal.querySelectorAll('.hist-thumb').forEach(img => img.addEventListener('click', () => {
      const c = colorDetail[Number(img.dataset.idx)];
      openImageLightbox(c.LinkAnh, hangInfo.MaHang + ' · ' + c.TenMau, backToDetail);
    }));
    modal.querySelectorAll('.act-quick-order').forEach(btn => btn.addEventListener('click', () => {
      const c = colorDetail[Number(btn.dataset.idx)];
      // v6.44: hàm nay là async (phải tải danh mục khách) -> bắt lỗi, tránh nút "im lặng" khi API hỏng.
      openQuickOrderModal(hangInfo, c.MauSacID, c.TenMau, perm)
        .catch(err => toast('Không mở được Đặt hàng nhanh: ' + err.message, 'error'));
    }));
    /* ===== v7.14: BẢNG "LỊCH SỬ ĐẶT HÀNG" CÓ BỘ LỌC =====
       Vẽ lại RIÊNG <tbody> mỗi lần đổi ô lọc (không vẽ lại cả modal, không gọi lại API). Vì tbody
       bị thay nên các nút Sửa/In/Trạng thái/Xóa phải gắn sự kiện LẠI sau mỗi lần vẽ — dùng UỶ QUYỀN
       trên chính tbody (gắn 1 lần, đúng cho mọi dòng vẽ sau) thay vì gắn từng nút. */
    const histBody = modal.querySelector('#histOrdBody');
    const histTong = modal.querySelector('#histOrdTong');
    const oLoc = (id) => modal.querySelector('#' + id);
    const giaTri = (id) => { const e = oLoc(id); return e ? String(e.value || '').trim() : ''; };

    function locDonHist() {
      const tu = giaTri('hlTu'), den = giaTri('hlDen');
      const khach = giaTri('hlKhach');   // v7.15: chọn từ danh sách -> so KHỚP ĐÚNG, không so gần đúng
      const mau = giaTri('hlMau'), dv = giaTri('hlDonVi'), tt = giaTri('hlTrangThai');
      const phieu = giaTri('hlPhieu');   // v7.20: '' = tất cả, '__chua' = đơn chưa có phiếu bán hàng
      return orders.filter(o => {
        // So ngày theo chuỗi 'YYYY-MM-DD' của CHÍNH ô date — tránh lệch múi giờ khi new Date().
        const ngay = o.ThoiGian ? new Date(o.ThoiGian) : null;
        const ngayISO = ngay && !isNaN(ngay)
          ? `${ngay.getFullYear()}-${String(ngay.getMonth() + 1).padStart(2, '0')}-${String(ngay.getDate()).padStart(2, '0')}` : '';
        if (tu && (!ngayISO || ngayISO < tu)) return false;
        if (den && (!ngayISO || ngayISO > den)) return false;
        if (khach && String(o.TenKhach || '') !== khach) return false;
        if (mau && String(o.MauSacID) !== mau) return false;
        if (dv && String(o.DonVi || '') !== dv) return false;
        if (tt && String(o.TrangThai || '') !== tt) return false;
        if (phieu === '__chua' && o.SoPhieuBH) return false;
        if (phieu && phieu !== '__chua' && String(o.SoPhieuBH || '') !== phieu) return false;
        return true;
      });
    }

    function veDonHist() {
      const ds = locDonHist();
      /* v7.20: ô "Phiếu bán hàng" — số phiếu THẬT + cảnh báo khi lệch với cờ trên đơn:
           · có phiếu thật            -> hiện số phiếu + ngày
           · cờ nói có mà không phiếu -> ĐƠN MỒ CÔI (dòng đã bị xóa khỏi phiếu) — chỉ rõ để đi xử lý
           · 'Đã xuất hàng' mà trắng   -> cũng là mồ côi
           · còn lại                   -> chưa lên phiếu (đang giữ hàng) */
      const oPhieu = (r) => {
        /* v7.39: dòng NHẬP LẠI (hàng khách trả) — cột này hiện số PHIẾU NHẬP LẠI, không phải phiếu
           bán hàng, nên phải rẽ nhánh TRƯỚC mọi logic "đơn mồ côi" bên dưới (dòng này không có đơn
           khách nên mọi cảnh báo mồ côi đều vô nghĩa với nó). */
        if (r.LaNhapLai) {
          /* v7.39.1: bấm số phiếu -> mở CHI TIẾT PHIẾU NHẬP LẠI. Dùng lại window.ModuleNhapLai.xemPhieu
             thay vì tự vẽ lại bảng chi tiết (một nghiệp vụ một luồng). Hàm đó KHÔNG gọi closeModal()
             ở đầu nên nhờ ngăn xếp modal (v5.97), đóng phiếu sẽ tự quay về đúng popup thẻ kho này. */
          return `<a href="javascript:void(0)" class="act-h-phieunl" data-id="${r.PhieuNLID || ''}" title="Xem chi tiết phiếu nhập lại"><b>${escapeHtml(r.SoPhieuBH || '')}</b></a>`
            + (r.GhiChu ? `<div style="font-size:11px;color:#5f6368;">${escapeHtml(r.GhiChu)}</div>` : '');
        }
        if (r.SoPhieuBH) {
          // v7.21: bấm số phiếu -> mở CHI TIẾT PHIẾU BÁN HÀNG (đóng lại quay về đúng bảng này).
          return `<a href="javascript:void(0)" class="act-h-phieu" data-id="${r.PhieuBHIDThuc || ''}" title="Xem chi tiết phiếu bán hàng"><b>${escapeHtml(r.SoPhieuBH)}</b></a>`
            + (r.NgayPhieuBH ? `<div style="font-size:11px;color:#5f6368;">${fmtDate(r.NgayPhieuBH)}</div>` : '');
        }
        if (r.SoPhieuTheoCo || r.TrangThai === 'Đã xuất hàng') {
          return `<span style="color:#a50e0e;">⚠️ không còn trong phiếu nào</span>`
            + (r.SoPhieuTheoCo ? `<div style="font-size:11px;color:#a50e0e;">cờ trên đơn: ${escapeHtml(r.SoPhieuTheoCo)}${String(r.TrangThaiPhieuTheoCo || '') === 'Đã hủy' ? ' (đã hủy)' : ' (đã bỏ dòng khỏi phiếu)'}</div>` : '')
            + `<div style="font-size:11px;color:#5f6368;">bấm "Đã hủy" nếu khách không lấy nữa</div>`;
        }
        return '<span class="empty-hint" style="padding:0;">chưa lên phiếu</span>';
      };
      /* v7.39: ô THAO TÁC. Dòng nhập lại KHÔNG phải đơn khách (DonID null) nên phải ẩn hết nút —
         để nguyên thì bấm Sửa/Xóa sẽ gọi API với id rỗng, đúng kiểu "bấm nút không có gì xảy ra". */
      const oThaoTac = (r) => {
        /* v8.04: dòng BÁN THẲNG (phiếu bán hàng không qua đơn khách) cũng có DonID null — phải ẩn
           nút y như dòng nhập lại, kẻo bấm Sửa/Xóa là gọi API với id rỗng. */
        if (r.LaNhapLai || r.LaBanThang) return '<span class="empty-hint" style="padding:0;">—</span>';
        return `${perm.canEdit ? `<button class="btn small secondary act-h-edit" data-id="${r.DonID}">Sửa</button> ` : ''}`
          + `${perm.canEdit ? `<button class="btn small secondary act-h-inphieu" data-id="${r.DonID}" title="Chỉ in giấy — không trừ tồn, không đổi trạng thái">🖨️ In</button> ` : ''}`
          + `${perm.canEdit && r.TrangThai !== 'Đã hủy' ? histStatusButtons(r) + ' ' : ''}`
          + `${perm.canDelete ? `<button class="btn small danger act-h-del" data-id="${r.DonID}">Xóa</button>` : ''}`;
      };
      /* v8.04: dòng bán thẳng tô nền xanh nhạt để phân biệt ngay với đơn khách — cột Thao tác của
         nó là "—" nên không có dấu hiệu nào khác cho biết vì sao không sửa được. */
      histBody.innerHTML = ds.map(r => `<tr${r.LaNhapLai ? ' style="background:#fdf3f2;"' : (r.LaBanThang ? ' style="background:#f2f8f4;"' : '')}><td>${fmtDate(r.ThoiGian)}</td><td>${escapeHtml(r.TenKhach)}</td><td>${escapeHtml(r.TenMau)}</td>
        <td${r.LaNhapLai ? ' style="color:#c0392b;font-weight:700;"' : ''}>${fmtNumber(r.SoLuongDat)}</td><td>${escapeHtml(r.DonVi)}</td><td>${statusBadge(r.TrangThai)}</td><td>${oPhieu(r)}</td>${histActions ? `<td>${oThaoTac(r)}</td>` : ''}</tr>`).join('')
        || `<tr><td colspan="${histActions ? 8 : 7}" class="empty-hint">${orders.length ? 'Không có đơn nào khớp bộ lọc' : 'Chưa có lịch sử'}</td></tr>`;
      /* v7.15: TỔNG CỘNG TÁCH BA NHÓM — đã xuất / đã hủy / đang chờ. Trộn cả ba vào một con số là
         sai nghiệp vụ: hàng của đơn đã hủy không đi đâu cả, đơn đang chờ thì chỉ mới GIỮ chỗ, chỉ
         nhóm "đã xuất" là hàng thật sự ra khỏi kho.
         ⚠️ CỘNG THEO TỪNG ĐƠN VỊ (Cái / Ri...): "5 Cái + 2 Ri" không thể thành 7 vì LoaiRi mỗi mã
         một khác — nên mỗi nhóm in ra dạng "12 Cái, 2 Ri". */
      /* v7.39: THÊM NHÓM RIÊNG cho dòng nhập lại. Bắt buộc phải tách: nhóm mặc định của hàm này là
         'cho' (đang chờ), nên nếu để dòng nhập lại rơi vào đó thì số ÂM sẽ TRỪ vào "Đang chờ" và làm
         con số đó sai. Nhận diện bằng cờ `LaNhapLai`, không dựa vào chuỗi trạng thái. */
      /* v8.04: NHÓM RIÊNG cho dòng BÁN THẲNG (phiếu bán hàng không qua đơn khách). Bắt buộc tách,
         cùng lý do với nhập lại: trạng thái của PHIẾU BÁN HÀNG không trùng bộ trạng thái của ĐƠN
         KHÁCH ('Đã xuất hàng'/'Đã giao'), nên để nguyên là nó rơi vào nhánh mặc định 'cho' (Đang
         chờ) — mà đây là hàng ĐÃ RA KHỎI KHO, đếm vào "đang chờ" là sai hẳn nghĩa.
         Nhận diện bằng cờ `LaBanThang`, không dựa vào chuỗi trạng thái. */
      const nhomCua = (r) => (r.LaNhapLai ? 'nhapLai'
        : r.TrangThai === 'Đã hủy' ? 'huy'
        : r.LaBanThang ? 'banThang'
        : (r.TrangThai === 'Đã xuất hàng' || r.TrangThai === 'Đã giao') ? 'xuat' : 'cho');
      const tong = { xuat: new Map(), huy: new Map(), cho: new Map(), nhapLai: new Map(), banThang: new Map() };
      const demDon = { xuat: 0, huy: 0, cho: 0, nhapLai: 0, banThang: 0 };
      ds.forEach(r => {
        const n = nhomCua(r);
        const dv = String(r.DonVi || donViCoBan || 'Cái');
        tong[n].set(dv, (tong[n].get(dv) || 0) + (Number(r.SoLuongDat) || 0));
        demDon[n]++;
      });
      const inTong = (m) => [...m.entries()].map(([dv, sl]) => `${fmtNumber(sl)} ${escapeHtml(dv)}`).join(', ');
      const phan = [];
      if (demDon.xuat) phan.push(`<span style="color:#137333;">Đã xuất: ${inTong(tong.xuat)} (${demDon.xuat} đơn)</span>`);
      if (demDon.cho) phan.push(`<span style="color:#b06000;">Đang chờ: ${inTong(tong.cho)} (${demDon.cho} đơn)</span>`);
      if (demDon.huy) phan.push(`<span style="color:#a50e0e;">Đã hủy: ${inTong(tong.huy)} (${demDon.huy} đơn)</span>`);
      if (demDon.banThang) phan.push(`<span style="color:#137333;">Bán thẳng (không qua đơn): ${inTong(tong.banThang)} (${demDon.banThang} phiếu)</span>`);
      if (demDon.nhapLai) phan.push(`<span style="color:#c0392b;">Khách trả lại: ${inTong(tong.nhapLai)} (${demDon.nhapLai} phiếu)</span>`);
      /* Đếm "đơn" chỉ tính đơn khách thật; dòng nhập lại và bán thẳng đếm riêng là "phiếu". */
      const soDon = ds.length - demDon.nhapLai - demDon.banThang;
      const soDonGoc = orders.length - orders.filter(o => o.LaNhapLai || o.LaBanThang).length;
      histTong.innerHTML = `<b>${soDon} đơn${soDon !== soDonGoc ? ` / ${soDonGoc}` : ''}</b>`
        + (phan.length ? ' &nbsp;·&nbsp; ' + phan.join(' &nbsp;·&nbsp; ') : '');
    }

    const locRow = modal.querySelector('#histLocRow');
    if (locRow) {
      locRow.addEventListener('change', veDonHist);
      locRow.addEventListener('input', veDonHist);
    }
    modal.querySelectorAll('#hlReset').forEach(b => b.addEventListener('click', () => {
      ['hlTu', 'hlDen', 'hlKhach', 'hlMau', 'hlDonVi', 'hlTrangThai', 'hlPhieu'].forEach(id => { const e = oLoc(id); if (e) e.value = ''; });
      veDonHist();
    }));

    // v5.51: thao tác đơn ngay trong Lịch sử — làm xong tự mở lại Lịch sử mã hàng này.
    // v6.42.1: nút In chỉ IN GIẤY — không chuyển đơn sang "Đã giao", không đụng tồn kho.
    histBody.addEventListener('click', async (e) => {
      // v7.21: cột Phiếu bán hàng là thẻ <a> nên phải bắt cả anchor, không chỉ <button>.
      const lnk = e.target.closest('a.act-h-phieu');
      if (lnk) {
        if (!lnk.dataset.id) return toast('Không xác định được phiếu bán hàng của đơn này.', 'error');
        try { await xemPhieuBanHang(lnk.dataset.id, perm); }
        catch (err) { toast('Không mở được phiếu: ' + err.message, 'error'); }
        return;
      }
      /* v7.39.1: bấm số PHIẾU NHẬP LẠI -> mở chi tiết phiếu đó. Gọi qua window.ModuleNhapLai vì hàm
         xemPhieu là biến CỤC BỘ của module.nhaplai.js — gọi trực tiếp `xemPhieu(...)` ở đây sẽ là
         ReferenceError (đúng lỗi từng mắc với openImageLightbox khi gọi từ module.dms.js).
         Kiểm sự tồn tại trước: nếu người dùng chưa được cấp quyền/chưa nạp module thì báo rõ chứ
         không để nút "im lặng". */
      const lnkNL = e.target.closest('a.act-h-phieunl');
      if (lnkNL) {
        if (!lnkNL.dataset.id) return toast('Không xác định được phiếu nhập lại.', 'error');
        if (!(window.ModuleNhapLai && typeof window.ModuleNhapLai.xemPhieu === 'function')) {
          return toast('Chưa mở được phân hệ Nhập lại — vào Kho hàng hóa → Nhập lại một lần rồi thử lại.', 'error');
        }
        try { await window.ModuleNhapLai.xemPhieu(lnkNL.dataset.id); }
        catch (err) { toast('Không mở được phiếu nhập lại: ' + err.message, 'error'); }
        return;
      }
      const btn = e.target.closest('button');
      if (!btn) return;
      const id = btn.dataset.id;
      const o = orders.find(x => String(x.DonID) === String(id));
      if (btn.classList.contains('act-h-edit')) {
        if (o) openOrderEditModal(o, allItems, chiTiet, khachList, perm, () => openHistory(maHang, perm));
      } else if (btn.classList.contains('act-h-inphieu')) {
        if (o) printPhieuDatHang(o.TenKhach, [o], false);
      } else if (btn.classList.contains('act-h-status')) {
        try { await apiPut(`/api/khohang/orders/${id}/status`, { newStatus: btn.dataset.status }); toast('Đã cập nhật.', 'success'); openHistory(maHang, perm); }
        catch (err) { toast(err.message, 'error'); }
      } else if (btn.classList.contains('act-h-del')) {
        if (!confirm('Xóa đơn đặt hàng này? Tồn kho sẽ được hoàn lại nếu đơn đang trừ tồn.')) return;
        try { await apiDelete('/api/khohang/orders/' + id); toast('Đã xóa đơn.', 'success'); openHistory(maHang, perm); }
        catch (err) { toast(err.message, 'error'); }
      }
    });
    veDonHist();
  }

  /* ===== v6.21: GỘP ĐƠN KHÁCH ĐẶT =====
     "1 mã hàng cùng màu khách đặt trong 1 ngày thì tính gộp vào" → khóa gộp =
       NGÀY + KHÁCH + MÃ HÀNG + MÀU + ĐƠN VỊ.
     ⚠️ Có ĐƠN VỊ trong khóa vì "10 Cái" và "10 Ri" KHÔNG được cộng thành 20 (LoaiRi mỗi mã một khác).
     Mỗi nhóm giữ nguyên danh sách đơn con (`dons`) để vẫn Sửa/Xóa/đổi trạng thái/in từng đơn được.
     Dùng CHUNG cho danh sách trên màn hình VÀ bảng kê in — backend xuất Excel gộp theo cùng khóa này. */
  function gopDonKhach(rows) {
    const map = new Map();
    (rows || []).forEach(o => {
      const ngay = fmtDate(o.ThoiGian) || '';
      const key = [ngay, o.TenKhach || '', o.MaHangID, o.MauSacID, o.DonVi || ''].join('|');
      if (!map.has(key)) {
        map.set(key, {
          key, Ngay: ngay, ts: new Date(o.ThoiGian).getTime() || 0,
          TenKhach: o.TenKhach, MaHangID: o.MaHangID, MaHang: o.MaHang, TenHang: o.TenHang,
          MauSacID: o.MauSacID, TenMau: o.TenMau, DonVi: o.DonVi, GiaBan: o.GiaBan,
          LoaiRi: o.LoaiRi, DonViCoBan: o.DonViCoBan, DonViQuyDoi: o.DonViQuyDoi,   // v6.21.1: để quy SL ra Cái (giá là giá 1 Cái); v6.31: + ĐVT quy đổi để nhận diện đơn vị gộp
          AnhDaiDien: o.AnhDaiDien, SoLuongDat: 0, dons: []
        });
      }
      const g = map.get(key);
      g.SoLuongDat += Number(o.SoLuongDat) || 0;
      g.dons.push(o);
    });
    const ds = [...map.values()];
    /* v6.76: ĐƠN CHƯA XỬ LÝ XONG LUÔN NẰM TRÊN CÙNG.
       Trước đây chỉ đẩy "Chờ xác nhận" lên đầu, còn "Chờ xử lý" (đơn đã xác nhận, đang chờ lên phiếu
       bán hàng) bị trộn lẫn theo ngày — đơn cũ vài tuần chưa xuất hàng trôi xuống tận đáy, đúng cái
       cần làm thì lại khuất nhất.
       Mức ưu tiên: 0 = Chờ xác nhận (cần bấm duyệt) → 1 = Chờ xử lý (cần lên phiếu) → 2 = xong.
       Trong cùng một mức thì mới nhất lên trước. */
    const uuTien = (g) => {
      if (g.dons.some(o => o.TrangThai === 'Chờ xác nhận')) return 0;
      if (g.dons.some(o => o.TrangThai === 'Chờ xử lý')) return 1;
      return 2;
    };
    ds.forEach(g => { g.uuTien = uuTien(g); g.coChoXacNhan = g.uuTien === 0; });
    ds.sort((a, b) => (a.uuTien !== b.uuTien ? a.uuTien - b.uuTien : b.ts - a.ts));
    return ds;
  }

  // v6.21: chuyển ra ngoài renderOrders để nhomRowHtml() dùng chung (trước là hàm lồng trong renderOrders).
  function statusButtons(o) {
    // v5.63: đơn 'Chờ xác nhận' chỉ cho Xác nhận (nút riêng) hoặc Hủy — không cho nhảy thẳng sang
    // 'Đã giao' vì lúc đó tồn kho CHƯA bị trừ.
    /* v6.23: đơn 'Đã xuất hàng' (đã có phiếu bán hàng, đã trừ tồn) KHÔNG cho đổi trạng thái tay —
       muốn quay lại thì HỦY phiếu bán hàng để hệ thống hoàn tồn đúng. */
    /* v7.19: đơn 'Đã xuất hàng' VẪN hiện nút Hủy. Trước đây chỉ hiện dòng chữ nên ĐƠN MỒ CÔI (dòng đã
       bị xóa khỏi phiếu nhưng cờ trên đơn còn) không còn đường nào xử lý từ giao diện — đúng ca "đã
       xóa màu khỏi phiếu mà Thẻ kho vẫn còn màu đó cho khách". Backend mới kiểm bằng dữ liệu: đơn nào
       thật sự còn nằm trong phiếu chưa hủy thì báo rõ số phiếu và chặn, đơn mồ côi thì cho hủy. */
    if (o.TrangThai === 'Đã xuất hàng') {
      return `<button class="btn small secondary act-status" data-id="${o.DonID}" data-status="Đã hủy" title="Đơn đã lên phiếu bán hàng thì hệ thống sẽ chặn và chỉ ra số phiếu; chỉ hủy được đơn không còn nằm trong phiếu nào">Đã hủy</button>`;
    }
    const options = (o.TrangThai === 'Chờ xác nhận' ? ['Đã hủy'] : ['Chờ xử lý', 'Đã giao', 'Đã hủy']).filter(s => s !== o.TrangThai);
    return options.map(s => `<button class="btn small secondary act-status" data-id="${o.DonID}" data-status="${s}">${s}</button>`).join(' ');
  }
  // Các nút thao tác của MỘT đơn (dùng cho cả dòng nhóm 1 đơn và dòng đơn con).
  function donThaoTacHtml(o, perm) {
    /* v6.42: IN LÀ IN — nút in KHÔNG còn đổi trạng thái sang "Đã giao" nữa, nên hiện cho MỌI trạng
       thái (kể cả "Đã xuất hàng"). Trước v6.23 chưa có phiếu bán hàng nên việc trừ tồn phải bám vào
       thao tác in; nay phiếu bán hàng lo trừ tồn + công nợ, in chỉ còn là in giấy. */
    return `${/* v5.63: đơn khách đặt web ở trạng thái "Chờ xác nhận" CHƯA trừ tồn -> nút Xác nhận trừ tồn */''}${perm.canEdit && o.TrangThai === 'Chờ xác nhận' ? `<button class="btn small act-xacnhan" data-id="${o.DonID}" title="Xác nhận đơn và TRỪ TỒN KHO">✔ Xác nhận</button> ` : ''}${perm.canEdit ? `<button class="btn small secondary act-edit-order" data-id="${o.DonID}">Sửa</button> ` : ''}${perm.canEdit ? `<button class="btn small secondary act-inphieu" data-id="${o.DonID}" title="Chỉ in giấy — không trừ tồn, không đổi trạng thái">🖨️ In phiếu</button> ` : ''}${perm.canEdit && o.TrangThai !== 'Đã hủy' ? statusButtons(o) + ' ' : ''}${perm.canDelete ? `<button class="btn small danger act-delete-order" data-id="${o.DonID}">Xóa</button>` : ''}`;
  }
  // 1 nhóm = 1 dòng chính (+ các dòng đơn con ẩn nếu nhóm có nhiều đơn).
  function nhomRowHtml(g, perm) {
    const ids = g.dons.map(d => d.DonID).join(',');
    const nhieu = g.dons.length > 1;
    const tts = [...new Set(g.dons.map(d => d.TrangThai))];
    const coWeb = g.dons.some(d => d.NguonDat === 'Web');
    const ghiChu = g.dons.map(d => d.GhiChuKhach).filter(Boolean);
    // data-trangthai kẹp | ở 2 đầu để lọc bằng includes('|Đã giao|') — nhóm có thể MANG NHIỀU trạng thái.
    // v6.42: data-sl/data-dv để dòng TỔNG CỘNG cộng được ngay trên DOM theo đúng bộ lọc đang áp,
    // không phải chạy lại gopDonKhach() mỗi lần đổi ô lọc.
    const dong = `<tr data-key="${ids}" data-ids="${ids}" data-sl="${Number(g.SoLuongDat) || 0}" data-dv="${escapeHtml(g.DonVi || '')}" data-khach="${escapeHtml(g.TenKhach || '')}" data-mahang="${escapeHtml(g.MaHang || '')}" data-mau="${escapeHtml(g.TenMau || '')}" data-trangthai="|${tts.map(t => escapeHtml(t || '')).join('|')}|" data-tg="${escapeHtml(g.Ngay || '')}">
      <td><input type="checkbox" class="ord-chon" data-ids="${ids}"></td>
      ${/* v5.65: cột Ảnh = ảnh đại diện chung của mã hàng */''}
      <td>${g.AnhDaiDien ? `<img class="thumb act-zoom-main" loading="lazy" decoding="async" data-src="${escapeHtml(g.AnhDaiDien)}" data-title="${escapeHtml((g.MaHang || '') + ' · ' + (g.TenHang || ''))}" src="${escapeHtml(anhNho(g.AnhDaiDien, 160))}" style="cursor:pointer;" title="Bấm để phóng to">` : ''}</td>
      <td>${escapeHtml(g.Ngay)}</td><td>${escapeHtml(g.TenKhach)}</td>
      <td>${escapeHtml(g.MaHang)}${nhanKMDonHtml(g.MaHangID)}</td>
      <td>${escapeHtml(g.TenMau)}</td>
      <td><b>${fmtNumber(g.SoLuongDat)}</b>${nhieu ? `<div style="font-size:11px;color:#5f6368;">gộp ${g.dons.length} đơn</div>` : ''}</td>
      <td>${escapeHtml(g.DonVi)}</td>
      <td>${tts.map(t => statusBadge(t)).join(' ')}${coWeb ? ' <span class="badge info" title="Khách tự đặt trên web">Web</span>' : ''}${ghiChu.length ? `<div style="font-size:11px;color:#5f6368;">Ghi chú: ${escapeHtml(ghiChu.join(' | '))}</div>` : ''}</td>
      <td>${nhieu ? `<button type="button" class="btn small secondary act-mo-nhom" data-key="${ids}">▾ ${g.dons.length} đơn</button>` : donThaoTacHtml(g.dons[0], perm)}</td>
    </tr>`;
    if (!nhieu) return dong;
    const con = g.dons.map(o => `<tr class="ord-sub" data-sub="${ids}" data-id="${o.DonID}" style="display:none;background:#f8f9fa;">
      <td></td><td></td>
      <td style="font-size:12px;color:#5f6368;">${escapeHtml(fmtDate(o.ThoiGian) || '')}</td>
      <td colspan="3" style="font-size:12px;color:#5f6368;">↳ Đơn #${o.DonID}${o.NguonDat === 'Web' ? ' (Web)' : ''}</td>
      <td>${fmtNumber(o.SoLuongDat)}</td><td>${escapeHtml(o.DonVi)}</td>
      <td>${statusBadge(o.TrangThai)}</td>
      <td>${donThaoTacHtml(o, perm)}</td></tr>`).join('');
    return dong + con;
  }

  async function renderOrders(perm) {
    const body = document.getElementById('khBody');
    // v5.64.1: KHÔNG để lỗi tải dữ liệu làm TRẮNG tab — hiện thông báo lỗi cụ thể để biết đường xử lý.
    /* v8.07: BỎ eager-fetch '/api/khohang/items' ở đây — đây là truy vấn NẶNG NHẤT module (gộp 2 view
       vw_TonKhoHangHoa/vw_TonTheoMau + layHangDangGiu, dùng chung 8 màn hình) nhưng renderOrders CHỈ
       cần nó khi bấm "+ Lên đơn đặt hàng" hoặc "Sửa" — xem/lọc/in/xuất Excel/xác nhận/đổi trạng thái
       không đụng tới items/chiTiet. Tải lười qua layItemsChoDon() bên dưới, đúng lúc cần. */
    let ordersRes;
    try {
      body.innerHTML = '<div class="empty-hint">Đang tải...</div>';
      ordersRes = await apiGet('/api/khohang/orders' + (ordXemTatCa ? '?tatCa=1' : ''));
    } catch (e) {
      body.innerHTML = `<div class="empty-hint">Không tải được danh sách đơn đặt hàng.<br><b>${escapeHtml(e.message)}</b><br><br>
        Nếu báo thiếu cột (Invalid column name): hãy chạy <code>database/migration_v657.sql</code> rồi <code>pm2 restart qlnoibo</code>.</div>`;
      return;
    }
    // v8.07: tải '/items' MỘT LẦN, chỉ khi thật sự cần (Thêm/Sửa đơn), rồi nhớ lại trong đúng lần
    // render này — bấm "+ Lên đơn" rồi "Sửa" một đơn khác trong cùng lần xem không tải lại lần 2.
    let itemsCache = null;
    async function layItemsChoDon() {
      if (!itemsCache) {
        const r = await apiGet('/api/khohang/items');
        itemsCache = { items: r.data.tongHop, chiTiet: r.data.chiTiet };
      }
      return itemsCache;
    }
    const orders = ordersRes.data;
    /* v8.07: đơn khách đặt từ WEB có liên kết Danh mục khách hàng (qua TaiKhoanKhach.KhachHangID,
       xem GET /orders) -> DÙNG THẲNG tên danh mục làm TenKhach HIỆU LỰC cho đơn đó, áp dụng cho MỌI
       chỗ đọc o.TenKhach bên dưới (gộp nhóm gopDonKhach, danh sách khachList, bộ lọc, in phiếu/bảng
       kê, xuất Excel) — không cần sửa riêng từng nơi. Đơn tạo nội bộ (không qua tài khoản khách) thì
       TenKhachDanhMuc rỗng -> giữ nguyên TenKhach như trước giờ.
       Nguyen: "đơn khách đặt từ web ở đơn khách đặt hàng và lên phiếu bán hàng hiển thị theo tên danh
       mục." Không đổi cách công nợ GỘP theo tên (xem đầu file backend/routes/congno.js) — chỉ giúp
       tên được gộp ĐÚNG hơn (khớp chính xác chuỗi danh mục thay vì chuỗi khách tự gõ trên web).
       v8.10: GIỮ LẠI tên gốc ở o.TenKhachGoc trước khi ghi đè o.TenKhach — nút "Chuyển sang phiếu bán
       hàng" (bên dưới, biến `khach`) phải lọc GET /donchoxuat theo tên GỐC đang lưu trong
       DonKhachDatHang (backend so khớp TUYỆT ĐỐI `o.TenKhach = @k`), không phải tên danh mục vừa gán
       ở đây — nếu không, đơn NÀO có tên danh mục khác tên tự gõ sẽ luôn báo rỗng "Không còn đơn khách
       đặt nào đang chờ xuất hàng" dù đơn vẫn còn (lỗi thật đã gặp 2026-09-16, xem
       project_qlnoibo_v807_khach_ncc_theo_id.md). */
    orders.forEach(o => { if (o.TenKhachDanhMuc) { o.TenKhachGoc = o.TenKhach; o.TenKhach = o.TenKhachDanhMuc; } });
    if (ordersRes.tyLeCK) tyLeCK = ordersRes.tyLeCK;   // v6.21: để bảng kê in tính giá sau CK
    kmDonKhach = ordersRes.khuyenMai || {};            // v8.70.2: nhãn chương trình khuyến mãi
    if (ordersRes.canhBao) toast(ordersRes.canhBao, 'info');   // vd chưa chạy migration_v657
    // v6.21: GỘP các đơn cùng (ngày + khách + mã hàng + màu + đơn vị) — xem gopDonKhach().
    const nhomDon = gopDonKhach(orders);
    // v5.44: lọc theo khách + xuất phiếu (theo khách / theo từng đơn); xuất phiếu chuyển đơn sang "Đã giao".
    /* v6.74.2: GỘP KHÁCH Ở BỘ LỌC. Cùng một khách viết lệch nhau ("Cty An Bình", "CTY AN BÌNH ",
       "Cty  An  Bình") trước đây ra 3 dòng lọc riêng — chọn dòng nào cũng chỉ thấy một phần đơn.
       Gộp theo tên đã chuẩn hoá, tên đại diện là bản xuất hiện nhiều nhất (cùng quy tắc với CLI
       utils/gop_ten_khach.js). Việc SO KHỚP khi lọc cũng phải dùng chung chuẩn đó, xem applyOrderFilters().
       ⚠️ Chỉ gộp KHI HIỂN THỊ — dữ liệu vẫn lệch. Gộp hẳn: node utils/gop_ten_khach.js --liet-ke */
    const nhomKh = new Map();
    orders.forEach(o => {
      const k = chuanTenKhach(o.TenKhach);
      if (!k) return;
      if (!nhomKh.has(k)) nhomKh.set(k, new Map());
      const m = nhomKh.get(k);
      m.set(o.TenKhach, (m.get(o.TenKhach) || 0) + 1);
    });
    /* v6.76: XẾP KHÁCH THEO LẦN ĐẶT GẦN NHẤT, không xếp A→Z nữa.
       Danh sách khách dài, khách vừa đặt hàng nằm lẫn đâu đó giữa bảng chữ cái thì phải kéo đi tìm.
       Khách mới đặt là khách đang cần xử lý -> đưa lên đầu. */
    const lanCuoiKhach = new Map();
    orders.forEach(o => {
      const k = chuanTenKhach(o.TenKhach);
      if (!k) return;
      const ts = new Date(o.ThoiGian).getTime() || 0;
      if (ts > (lanCuoiKhach.get(k) || 0)) lanCuoiKhach.set(k, ts);
    });
    const khachList = [...nhomKh.entries()]
      .map(([k, m]) => ({ ten: [...m.entries()].sort((x, y) => y[1] - x[1])[0][0], ts: lanCuoiKhach.get(k) || 0 }))
      .sort((a, b) => (b.ts - a.ts) || a.ten.localeCompare(b.ten, 'vi'))
      .map(x => x.ten);
    const maHangList = [...new Set(orders.map(o => o.MaHang).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    // v5.49: nếu giá trị đang lọc không còn đơn nào (vd vừa xóa đơn cuối của khách đó) -> bỏ lọc để UI khớp.
    if (ordFilterKhach && !khachList.some(t => chuanTenKhach(t) === chuanTenKhach(ordFilterKhach))) ordFilterKhach = '';
    if (ordFilterMaHang && !maHangList.includes(ordFilterMaHang)) ordFilterMaHang = '';
    /* v5.81: LỌC NGAY TẠI TIÊU ĐỀ TỪNG CỘT + CHỌN DÒNG ĐỂ IN.
       - Hàng tiêu đề thứ 2 chứa ô lọc: Thời gian (v5.82: DANH SÁCH chọn tháng/ngày), Khách, Mã hàng, Màu, Trạng thái.
       - Cột đầu là ô tích; tích ở tiêu đề = chọn/bỏ chọn TẤT CẢ dòng ĐANG HIỆN (không chọn dòng bị lọc ẩn).
       - 2 nút in: "In các dòng đang hiện" (theo đúng bộ lọc) và "In dòng đã chọn". */
    const mauList = [...new Set(orders.map(o => o.TenMau).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    if (ordFilterMau && !mauList.includes(ordFilterMau)) ordFilterMau = '';
    /* v5.82: lọc NGÀY bằng DANH SÁCH CHỌN (không gõ tay) — gom các ngày CÓ THẬT trong dữ liệu,
       mới nhất lên đầu. Kèm "Tháng" phía trước để chọn nhanh cả tháng. */
    const ngayMap = new Map();   // 'dd/mm/yyyy' -> mốc thời gian (để sắp xếp giảm dần)
    orders.forEach(o => {
      const s = fmtDate(o.ThoiGian);
      if (!s) return;
      const ts = new Date(o.ThoiGian).getTime() || 0;
      if (!ngayMap.has(s) || ts > ngayMap.get(s)) ngayMap.set(s, ts);
    });
    const ngayList = [...ngayMap.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]);
    const thangList = [...new Set(ngayList.map(s => s.slice(3)))];   // mm/yyyy, giữ nguyên thứ tự mới→cũ
    if (ordFilterThoiGian && !ngayList.includes(ordFilterThoiGian) && !thangList.includes(ordFilterThoiGian)) ordFilterThoiGian = '';
    const optLoc = (ds, dangChon) => ds.map(v => `<option value="${escapeHtml(v)}"${dangChon === v ? ' selected' : ''}>${escapeHtml(v)}</option>`).join('');
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${perm.canCreate ? '<button class="btn" id="btnAdd">+ Lên đơn đặt hàng</button>' : ''}
        ${/* v8.07: mặc định server chỉ trả đơn Chờ xác nhận/Chờ xử lý (xem GET /orders) — tích ô này
             mới gọi lại API với ?tatCa=1 để tải cả đơn Đã giao/Đã hủy/Đã xuất hàng. Đổi ô này PHẢI
             render lại (gọi API mới) — khác các ô lọc khác chỉ ẩn/hiện dòng đã tải sẵn. */''}
        <label style="display:flex;align-items:center;gap:4px;font-size:13px;cursor:pointer;" title="Mặc định chỉ tải đơn đang chờ xử lý để mở nhanh hơn — tích để xem cả đơn đã xong">
          <input type="checkbox" id="ordXemTatCa"${ordXemTatCa ? ' checked' : ''}> Xem tất cả (kể cả đã xong)
        </label>
        ${/* v6.42: 2 nút in này CHỈ IN GIẤY — không trừ tồn, không đổi trạng thái, không lọc bỏ đơn
             theo trạng thái. Việc trừ tồn/công nợ do PHIẾU BÁN HÀNG (v6.23) đảm nhiệm. */''}
        ${perm.canEdit ? '<button class="btn small secondary" id="btnInHien" title="Chỉ in giấy — không trừ tồn, không đổi trạng thái">🖨️ In các dòng đang hiện</button>' : ''}
        ${perm.canEdit ? '<button class="btn small secondary" id="btnInChon" title="Chỉ in giấy — không trừ tồn, không đổi trạng thái">🖨️ In các dòng tích chọn (<span id="ordSoChon">0</span>)</button>' : ''}
        ${/* v6.23: chuyển các dòng đang chọn/đang hiện sang PHIẾU BÁN HÀNG (trừ tồn + ghi công nợ). */''}
        ${perm.canEdit ? '<button class="btn" id="btnSangPhieuBH">🧾 Chuyển sang phiếu bán hàng</button>' : ''}
        ${/* v6.21: xuất Excel THEO ĐÚNG bộ lọc đang áp, dữ liệu đã gộp như trên màn hình */''}
        <button class="btn small secondary" id="btnXuatExcelDon">⬇️ Xuất Excel</button>
        <button class="btn small secondary" id="btnXoaLoc">✖ Bỏ lọc</button>
        <span class="empty-hint" style="padding:0;" id="ordDemDong"></span>
      </div>
      <table><thead>
      <tr><th style="width:34px"><input type="checkbox" id="ordChonTatCa" title="Chọn tất cả dòng đang hiện"></th>
        <th style="width:56px">Ảnh</th><th>Thời gian</th><th>Khách</th><th>Mã hàng</th><th>Màu</th><th>SL</th><th>Đơn vị</th><th>Trạng thái</th><th style="width:340px">Thao tác</th></tr>
      <tr class="hang-loc"><th></th><th></th>
        <th><select id="locThoiGian" title="Chọn tháng hoặc ngày"><option value="">— Tất cả —</option>${thangList.length ? `<optgroup label="Theo tháng">${optLoc(thangList, ordFilterThoiGian)}</optgroup>` : ''}${ngayList.length ? `<optgroup label="Theo ngày">${optLoc(ngayList, ordFilterThoiGian)}</optgroup>` : ''}</select></th>
        <th><select id="locKhach"><option value="">— Tất cả —</option>${optLoc(khachList, ordFilterKhach)}</select></th>
        <th><select id="locMaHang"><option value="">— Tất cả —</option>${optLoc(maHangList, ordFilterMaHang)}</select></th>
        <th><select id="locMau"><option value="">— Tất cả —</option>${optLoc(mauList, ordFilterMau)}</select></th>
        <th></th><th></th>
        <th><select id="locTrangThai"><option value="">— Tất cả —</option>${optLoc(['Chờ xác nhận', 'Chờ xử lý', 'Đã xuất hàng', 'Đã giao', 'Đã hủy'], ordFilterTrangThai)}</select></th>
        <th></th></tr>
      </thead>
      ${/* v6.21: 1 DÒNG = 1 NHÓM (ngày + khách + mã hàng + màu + đơn vị), SL đã cộng dồn. Nhóm có nhiều
           đơn thì bấm "▾ N đơn" để mở các đơn con — thao tác Sửa/Xóa/trạng thái/in vẫn theo TỪNG đơn. */''}
      ${/* v6.42: dòng TỔNG CỘNG nằm NGAY ĐẦU tbody và dính khi cuộn (dùng lại .row-tong của v6.28).
           Số lượng KHÔNG cộng gộp giữa các đơn vị khác nhau — Ri, Cái, Bộ là 3 thứ khác nhau, cộng
           chung ra một con số vô nghĩa — nên tách từng đơn vị một dòng. */''}
      <tbody>
        <tr class="row-tong" data-tong id="ordDongTong">
          <td></td><td></td>
          <td colspan="4" id="ordTongNhan">TỔNG CỘNG</td>
          <td id="ordTongSL" style="text-align:right;"></td>
          <td id="ordTongDV"></td>
          <td colspan="2"></td>
        </tr>
        ${nhomDon.map(g => nhomRowHtml(g, perm)).join('') || `<tr><td colspan="10" class="empty-hint">${ordXemTatCa ? 'Chưa có đơn đặt hàng' : 'Không có đơn nào đang chờ xử lý — tích "Xem tất cả" ở trên để xem cả đơn đã xong'}</td></tr>`}</tbody></table>`;

    /* v5.49/v5.81: áp bộ lọc — biến module-scope để GIỮ bộ lọc khi re-render sau mỗi thao tác.
       v6.21: "dòng" nay là DÒNG NHÓM (`tr[data-key]`); dòng đơn con (`tr[data-sub]`) chỉ hiện khi mở
       nhóm và luôn theo trạng thái ẩn/hiện của nhóm cha. */
    function dongDangHien() {
      return Array.from(body.querySelectorAll('table tbody tr[data-key]')).filter(tr => tr.style.display !== 'none');
    }
    function idsCuaDong(tr) {
      return (tr.dataset.ids || '').split(',').filter(Boolean);
    }
    function capNhatDem() {
      const hienTr = dongDangHien();
      const hien = hienTr.length;
      const soDonHien = hienTr.reduce((s, tr) => s + idsCuaDong(tr).length, 0);
      const chonTr = Array.from(body.querySelectorAll('.ord-chon:checked'));
      const el = body.querySelector('#ordDemDong');
      if (el) el.textContent = `Đang hiện ${hien} / ${nhomDon.length} dòng gộp (${soDonHien} / ${orders.length} đơn)`;
      const sc = body.querySelector('#ordSoChon');
      if (sc) sc.textContent = String(chonTr.length);
      const all = body.querySelector('#ordChonTatCa');
      if (all) all.checked = hien > 0 && chonTr.length >= hien;
      capNhatTong(hienTr, chonTr.length);
    }
    /* v6.42: dòng TỔNG CỘNG — cộng theo ĐÚNG các dòng ĐANG HIỆN (khớp bộ lọc), tách riêng từng
       đơn vị tính. Nếu có dòng đang tích thì hiện thêm tổng của riêng phần đã tích. */
    function capNhatTong(hienTr, soChon) {
      const oSL = body.querySelector('#ordTongSL');
      const oDV = body.querySelector('#ordTongDV');
      const oNhan = body.querySelector('#ordTongNhan');
      if (!oSL || !oDV) return;
      const cong = trs => {
        const m = new Map();
        trs.forEach(tr => {
          const dv = tr.dataset.dv || '(không ghi)';
          m.set(dv, (m.get(dv) || 0) + (Number(tr.dataset.sl) || 0));
        });
        return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'vi'));
      };
      const veCot = ds => ({
        sl: ds.map(([, v]) => `<div>${fmtNumber(v)}</div>`).join('') || '<div>0</div>',
        dv: ds.map(([k]) => `<div>${escapeHtml(k)}</div>`).join('') || '<div></div>',
      });
      const tongHien = cong(hienTr);
      const chonTr = soChon ? Array.from(body.querySelectorAll('.ord-chon:checked'))
        .map(cb => cb.closest('tr[data-key]')).filter(Boolean) : [];
      const a = veCot(tongHien);
      if (chonTr.length) {
        const b = veCot(cong(chonTr));
        oNhan.innerHTML = `TỔNG CỘNG — đang hiện (${hienTr.length} dòng)<div style="font-weight:normal;color:#1a73e8;">trong đó đã tích: ${chonTr.length} dòng</div>`;
        oSL.innerHTML = a.sl + '<div style="color:#1a73e8;border-top:1px dashed var(--border);">' + b.sl + '</div>';
        oDV.innerHTML = a.dv + '<div style="color:#1a73e8;border-top:1px dashed var(--border);">' + b.dv + '</div>';
      } else {
        oNhan.innerHTML = `TỔNG CỘNG — đang hiện (${hienTr.length} dòng)`;
        oSL.innerHTML = a.sl;
        oDV.innerHTML = a.dv;
      }
      dinhDongTong();
      /* v8.10: đo LẦN HAI sau 80ms. `dinhDongTong()` đọc --bar-h/--tabs-h (do common.js
         `capNhatThanhCongCuDinh` gán) NGAY LÚC NÀY, nhưng hàm đó chạy qua MutationObserver debounce
         60ms trên #content — nếu thanh công cụ VỪA đổi chiều cao (vd thêm nút/checkbox, số đếm đổi
         độ dài) đúng lúc bảng này render, lần đo đầu có thể đọc --bar-h CŨ (chưa cập nhật), dòng Tổng
         bị "đóng đinh" sai vị trí và không tự sửa lại — nhìn như dòng Tổng "vỡ/không dính" khi cuộn
         qua đúng chỗ đó. Đo lại sau 80ms (qua khỏi mốc debounce 60ms) để bắt đúng giá trị đã ổn định;
         gọi lại `dinhDongTong()` khi giá trị không đổi là vô hại (chỉ ghi đè cùng 1 số). */
      setTimeout(dinhDongTong, 80);
    }
    /* Dòng tổng phải dính NGAY DƯỚI <thead> (thead ở màn hình này có 2 hàng: tiêu đề + ô lọc, và bản
       thân nó đã dính cách đỉnh một đoạn = thanh tab + thanh công cụ). Đo thật thay vì đoán hằng số:
       lấy `top` mà trình duyệt đang áp cho hàng tiêu đề đầu + chiều cao thật của cả thead. */
    // Tra cứu qua document (không bắt vào biến `body` của lần render này) để listener resize gắn 1 lần
    // vẫn chạy đúng sau mọi lần vẽ lại bảng.
    function dinhDongTong() {
      const tr = document.querySelector('#ordDongTong');
      if (!tr) return;
      const thead = tr.closest('table').querySelector('thead');
      if (!thead) return;
      const th = thead.querySelector('tr:first-child th');
      const base = th ? (parseFloat(getComputedStyle(th).top) || 0) : 0;
      const cao = thead.getBoundingClientRect().height;
      tr.querySelectorAll('td').forEach(td => { td.style.top = (base + cao) + 'px'; });
    }
    if (!window.__ordTongResize) {
      window.addEventListener('resize', dinhDongTong);
      window.__ordTongResize = true;
    }
    function applyOrderFilters() {
      const tg = (ordFilterThoiGian || '').trim().toLowerCase();
      body.querySelectorAll('table tbody tr[data-key]').forEach(tr => {
        // v6.74.2: so tên khách theo CHUẨN HOÁ, không so thô — nếu không thì chọn "Cty An Bình" sẽ
        // bỏ sót các dòng lưu là "CTY AN BÌNH " dù chúng đã được gộp chung một mục trong ô lọc.
        const ok = (!ordFilterKhach || chuanTenKhach(tr.dataset.khach) === chuanTenKhach(ordFilterKhach))
          && (!ordFilterMaHang || tr.dataset.mahang === ordFilterMaHang)
          && (!ordFilterMau || tr.dataset.mau === ordFilterMau)
          // Nhóm có thể mang NHIỀU trạng thái -> khớp 1 trong số đó là đạt.
          && (!ordFilterTrangThai || (tr.dataset.trangthai || '').includes('|' + ordFilterTrangThai + '|'))
          && (!tg || (tr.dataset.tg || '').toLowerCase().includes(tg));
        tr.style.display = ok ? '' : 'none';
        // Dòng bị lọc ẩn thì BỎ TÍCH — tránh in nhầm dòng không nhìn thấy — và ĐÓNG các đơn con.
        if (!ok) {
          const cb = tr.querySelector('.ord-chon'); if (cb) cb.checked = false;
          body.querySelectorAll(`tr[data-sub="${tr.dataset.key}"]`).forEach(s => { s.style.display = 'none'; });
          const btn = tr.querySelector('.act-mo-nhom'); if (btn) btn.textContent = btn.textContent.replace('▴', '▾');
        }
      });
      capNhatDem();
    }
    // v6.21: mở/đóng danh sách đơn con của 1 nhóm.
    /* v9.05 — CỐ Ý KHÔNG GẮN Ô TÌM CHUNG Ở MÀN NÀY, dù nó nằm trong danh sách "chưa có tìm kiếm".
       Rà chéo chỉ ra ba thứ đánh nhau nếu gắn:
         1. applyOrderFilters() của chính màn cũng ghi tr.style.display theo 5 ô chọn — hai bộ lọc
            tranh nhau cùng một thuộc tính, gõ một chữ là MỞ LẠI các dòng dropdown đang ẩn;
         2. dòng đơn con tr[data-sub] mặc định ẩn, chỉ mở khi bấm "▾ N đơn" — bộ lọc chung coi
            chúng là dòng thường nên gõ tìm là chúng tự bung ra;
         3. #ordDemDong và dòng TỔNG CỘNG do capNhatDem()/capNhatTong() tính, không được gọi lại
            ⇒ số đang hiện và số tổng nói dối.
       Muốn có ô tìm ở đây phải nhập nó VÀO applyOrderFilters (một bộ lọc duy nhất), không phải
       chồng thêm bộ thứ hai. Việc riêng, chưa làm. */
    body.querySelectorAll('.act-mo-nhom').forEach(btn => btn.addEventListener('click', () => {
      const con = body.querySelectorAll(`tr[data-sub="${btn.dataset.key}"]`);
      const dangMo = con.length && con[0].style.display !== 'none';
      con.forEach(s => { s.style.display = dangMo ? 'none' : ''; });
      btn.textContent = (dangMo ? '▾ ' : '▴ ') + con.length + ' đơn';
    }));
    // v5.65: ảnh đại diện ở cột Ảnh — bấm để phóng to (dùng chung lightbox với tab Thẻ kho).
    body.querySelectorAll('.act-zoom-main').forEach(img => img.addEventListener('click', () => {
      openImageLightbox(img.dataset.src, img.dataset.title);
    }));
    // v5.63: XÁC NHẬN đơn khách đặt web -> trừ tồn kho tại thời điểm này (backend kiểm tra đủ tồn).
    body.querySelectorAll('.act-xacnhan').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Xác nhận đơn này? Tồn kho sẽ bị TRỪ ngay sau khi xác nhận.')) return;
      try { await apiPut(`/api/khohang/orders/${btn.dataset.id}/xacnhan`, {}); toast('Đã xác nhận đơn và trừ tồn kho.', 'success'); renderOrders(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
    body.querySelectorAll('.act-status').forEach(btn => btn.addEventListener('click', async () => {
      try { await apiPut(`/api/khohang/orders/${btn.dataset.id}/status`, { newStatus: btn.dataset.status }); toast('Đã cập nhật.', 'success'); renderOrders(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));

    /* v5.81: ô lọc nằm NGAY DƯỚI tiêu đề từng cột. `data-nosearch` để enhanceSelects (v5.51) KHÔNG
       biến chúng thành combobox gõ-tìm — trong ô tiêu đề chật, dropdown tự dựng sẽ tràn ra ngoài. */
    const gan = (id, xuLy, suKien) => {
      const el = body.querySelector('#' + id);
      if (el) { el.setAttribute('data-nosearch', '1'); el.addEventListener(suKien || 'change', xuLy); }
    };
    gan('locKhach', (e) => { ordFilterKhach = e.target.value; applyOrderFilters(); });
    gan('locMaHang', (e) => { ordFilterMaHang = e.target.value; applyOrderFilters(); });
    gan('locMau', (e) => { ordFilterMau = e.target.value; applyOrderFilters(); });
    gan('locTrangThai', (e) => { ordFilterTrangThai = e.target.value; applyOrderFilters(); });
    // v5.82: lọc ngày là DANH SÁCH CHỌN (tháng mm/yyyy hoặc ngày dd/mm/yyyy) -> nghe 'change'.
    // Giá trị tháng "07/2026" vẫn khớp vì bộ lọc so bằng includes() trên chuỗi "28/07/2026".
    gan('locThoiGian', (e) => { ordFilterThoiGian = e.target.value; applyOrderFilters(); });
    // v8.07: đổi ô "Xem tất cả" PHẢI gọi lại API (server quyết định lọc, không phải ẩn/hiện DOM như
    // các ô lọc ở trên) — renderOrders() sẽ tự thêm/bớt ?tatCa=1 dựa theo ordXemTatCa.
    const cbXemTatCa = body.querySelector('#ordXemTatCa');
    if (cbXemTatCa) cbXemTatCa.addEventListener('change', (e) => { ordXemTatCa = e.target.checked; renderOrders(perm); });
    const btnXoaLoc = body.querySelector('#btnXoaLoc');
    if (btnXoaLoc) btnXoaLoc.addEventListener('click', () => {
      ordFilterKhach = ordFilterMaHang = ordFilterMau = ordFilterTrangThai = ordFilterThoiGian = '';
      renderOrders(perm);
    });

    // Ô tích từng dòng + chọn tất cả dòng ĐANG HIỆN.
    body.querySelectorAll('.ord-chon').forEach(cb => cb.addEventListener('change', capNhatDem));
    const chonTatCa = body.querySelector('#ordChonTatCa');
    if (chonTatCa) chonTatCa.addEventListener('change', () => {
      dongDangHien().forEach(tr => { const cb = tr.querySelector('.ord-chon'); if (cb) cb.checked = chonTatCa.checked; });
      capNhatDem();
    });

    /* v6.42: IN TỰ DO — bỏ hẳn việc "in xong thì chuyển sang Đã giao".
       Lịch sử: v5.44 gắn thao tác in với chuyển trạng thái vì lúc đó CHƯA có phiếu bán hàng, in phiếu
       giao hàng là mốc duy nhất đánh dấu hàng đã ra khỏi kho. Từ v6.23 phiếu bán hàng mới là chỗ DUY
       NHẤT trừ tồn (`banhang.js` ghi XuatCai) và ghi công nợ, nên nút in ở đây chỉ còn là in giấy:
         - không lọc bỏ đơn theo trạng thái (in được cả Chờ xác nhận / Đã xuất hàng / Đã hủy),
         - không gọi API đổi trạng thái,
         - không đụng gì tới tồn kho.
       Vì vậy KHÔNG cần re-render sau khi in — dữ liệu không đổi. */
    function inTheoDanhSach(rows, nhan) {
      if (!rows.length) { toast(`${nhan}: không có dòng nào để in.`, 'error'); return; }
      /* v6.42.1: BÁO RÕ ĐANG IN CÁI GÌ. Trước đây in xong không biết phiếu đã nuốt mất dòng nào —
         phải mở từng trang ra đếm tay. Nay hiện luôn: bao nhiêu đơn, mấy khách, mỗi trạng thái mấy
         đơn. Số này lấy NGAY TRƯỚC khi dựng phiếu nên nếu phiếu in ra ít hơn thì lỗi nằm ở khâu
         dựng phiếu, còn nếu số này đã ít rồi thì lỗi ở khâu chọn dòng. */
      const soKhach = new Set(rows.map(o => o.TenKhach || '(không tên)')).size;
      const theoTT = new Map();
      rows.forEach(o => theoTT.set(o.TrangThai || '(trống)', (theoTT.get(o.TrangThai || '(trống)') || 0) + 1));
      const moTa = [...theoTT.entries()].map(([t, n]) => `${t}: ${n}`).join(', ');
      console.log(`[IN PHIẾU] ${nhan} — ${rows.length} đơn / ${soKhach} khách — ${moTa}`, rows);
      /* Dòng tóm tắt IN LÊN CHÍNH TỜ PHIẾU, không dùng toast: window.print() chặn luồng vẽ nên toast
         chưa kịp hiện đã bị hộp thoại in che — báo bằng toast ở đây là báo cho không ai đọc được. */
      const tomTat = `${nhan}: ${rows.length} đơn · ${soKhach} khách · ${moTa}`;
      /* v6.42.2: IN RA MỘT BẢNG KÊ DUY NHẤT, không xé theo khách nữa.
         Trước đây 2 nút này gọi printPhieuNhieuKhach() -> mỗi khách MỘT PHIẾU GIAO HÀNG, ngắt trang
         giữa các phiếu. Chọn 14 dòng của 14 khách thì ra 14 tờ, mỗi tờ đúng 1 dòng, và trên màn hình
         xem trước chỉ thấy trang 1 -> trông y như "in thiếu, chỉ ra 1 khách".
         Lý do cũ (phiếu giao hàng phải của MỘT khách vì khách ký nhận) chỉ đúng với phiếu giao hàng.
         Hai nút này nay là IN DANH SÁCH: in đúng những gì đang thấy trên màn hình, một bảng, có cột
         Khách, có tổng cuối bảng. Muốn phiếu giao hàng từng khách thì dùng nút "In phiếu" ở mỗi dòng. */
      printBangKeDon(rows, tomTat);
    }
    // v6.21: 1 dòng nhóm có thể chứa NHIỀU đơn -> lấy tất cả DonID trong data-ids.
    const btnInHien = body.querySelector('#btnInHien');
    if (btnInHien) btnInHien.addEventListener('click', () => {
      const ids = dongDangHien().flatMap(idsCuaDong);
      inTheoDanhSach(orders.filter(o => ids.includes(String(o.DonID))), 'Các dòng đang hiện');
    });
    const btnInChon = body.querySelector('#btnInChon');
    if (btnInChon) btnInChon.addEventListener('click', () => {
      const ids = Array.from(body.querySelectorAll('.ord-chon:checked')).flatMap(cb => (cb.dataset.ids || '').split(',').filter(Boolean));
      if (!ids.length) { toast('Chưa tích dòng nào. Tích ô đầu dòng, hoặc tích ở tiêu đề để chọn tất cả.', 'error'); return; }
      inTheoDanhSach(orders.filter(o => ids.includes(String(o.DonID))), 'Dòng đã chọn');
    });
    /* v6.21: XUẤT EXCEL — gửi ĐÚNG bộ lọc đang áp sang backend (backend gộp theo cùng khóa với màn hình).
       URL phải dựng LÚC BẤM, không dựng sẵn lúc render: bộ lọc chạy ở phía trình duyệt, link cũ sẽ xuất sai.
       v6.21.1 (sửa "xuất excel đang lỗi"): tải bằng fetch + Blob thay cho <a download="">.
         - <a download=""> để tên rỗng nên trình duyệt hay lưu thành file "export" KHÔNG có .xlsx -> Excel
           mở không được, trông y như lỗi xuất file. Nay ĐẶT THẲNG tên file.
         - Quan trọng hơn: nếu backend trả JSON lỗi thì trước đây nó cũng bị lưu thành .xlsx rỗng/hỏng,
           không ai thấy nguyên nhân. Nay kiểm tra content-type: JSON -> đọc message và toast ra đúng lỗi. */
    const btnXuatExcelDon = body.querySelector('#btnXuatExcelDon');
    if (btnXuatExcelDon) btnXuatExcelDon.addEventListener('click', async () => {
      const p = new URLSearchParams();
      if (ordFilterKhach) p.set('khach', ordFilterKhach);
      if (ordFilterMaHang) p.set('maHang', ordFilterMaHang);
      if (ordFilterMau) p.set('mau', ordFilterMau);
      if (ordFilterTrangThai) p.set('trangThai', ordFilterTrangThai);
      if (ordFilterThoiGian) p.set('tg', ordFilterThoiGian);
      const url = '/api/khohang/orders/export' + (p.toString() ? '?' + p.toString() : '');
      btnXuatExcelDon.disabled = true;
      const nhanCu = btnXuatExcelDon.textContent;
      btnXuatExcelDon.textContent = 'Đang xuất...';
      try {
        const res = await fetch(url, { credentials: 'same-origin' });
        const kieu = res.headers.get('content-type') || '';
        if (!res.ok || kieu.includes('application/json')) {
          let msg = 'HTTP ' + res.status;
          try { const j = await res.json(); if (j && j.message) msg = j.message; } catch (e) { /* không phải JSON */ }
          throw new Error(msg);
        }
        const blob = await res.blob();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'don_khach_dat_hang.xlsx';
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        toast('Đã xuất Excel (theo bộ lọc đang áp).', 'success');
      } catch (err) {
        toast('Xuất Excel lỗi: ' + err.message, 'error');
      } finally {
        btnXuatExcelDon.disabled = false; btnXuatExcelDon.textContent = nhanCu;
      }
    });
    // In 1 đơn. v6.42: cũng chỉ in giấy — không đổi trạng thái, không đụng tồn kho.
    body.querySelectorAll('.act-inphieu').forEach(btn => btn.addEventListener('click', () => {
      const o = orders.find(x => String(x.DonID) === btn.dataset.id);
      if (!o) return;
      printPhieuDatHang(o.TenKhach, [o], false);
    }));
    // v5.46: xóa hẳn 1 đơn (hoàn tồn nếu đơn đang trừ tồn).
    body.querySelectorAll('.act-delete-order').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Xóa đơn đặt hàng này? Tồn kho sẽ được hoàn lại nếu đơn đang trừ tồn.')) return;
      try { await apiDelete('/api/khohang/orders/' + btn.dataset.id); toast('Đã xóa đơn.', 'success'); renderOrders(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
    // v5.49: sửa 1 đơn. v8.07: items/chiTiet nay tải LƯỜI qua layItemsChoDon() — xem đầu hàm.
    body.querySelectorAll('.act-edit-order').forEach(btn => btn.addEventListener('click', async () => {
      const o = orders.find(x => String(x.DonID) === btn.dataset.id);
      if (!o) return;
      try {
        const { items, chiTiet } = await layItemsChoDon();
        openOrderEditModal(o, items, chiTiet, khachList, perm);
      } catch (err) { toast(err.message, 'error'); }
    }));

    /* v6.23: "Chuyển sang phiếu bán hàng" — lấy các đơn ĐANG TÍCH (nếu không tích thì lấy các dòng
       đang hiện), yêu cầu cùng MỘT khách vì 1 phiếu bán hàng chỉ của 1 khách (khách ký nhận trên phiếu). */
    const btnSangPhieuBH = body.querySelector('#btnSangPhieuBH');
    if (btnSangPhieuBH) btnSangPhieuBH.addEventListener('click', async () => {
      const chon = Array.from(body.querySelectorAll('.ord-chon:checked')).flatMap(cb => (cb.dataset.ids || '').split(',').filter(Boolean));
      const ids = (chon.length ? chon : dongDangHien().flatMap(idsCuaDong)).map(Number);
      const ds = orders.filter(o => ids.includes(Number(o.DonID)));
      const duocXuat = ds.filter(o => (o.TrangThai === 'Chờ xử lý' || o.TrangThai === 'Chờ xác nhận') && !o.PhieuBHID);
      if (!duocXuat.length) {
        toast('Không có đơn nào ở trạng thái "Chờ xử lý"/"Chờ xác nhận" để lên phiếu (đơn đã xuất hàng/đã hủy thì không).', 'error');
        return;
      }
      // v8.10: dùng TenKhachGoc (tên gốc, lưu trong DB) chứ không dùng TenKhach đã bị đổi sang tên
      // danh mục ở renderOrders() — donchoxuat so khớp TUYỆT ĐỐI với tên GỐC, sai tên -> lọc rỗng.
      const khach = [...new Set(duocXuat.map(o => o.TenKhachGoc || o.TenKhach))];
      if (khach.length > 1) {
        toast(`Đang chọn ${khach.length} khách khác nhau. Một phiếu bán hàng chỉ của MỘT khách — hãy lọc theo 1 khách rồi làm lại.`, 'error');
        return;
      }
      if (duocXuat.length < ds.length) toast(`Bỏ qua ${ds.length - duocXuat.length} đơn không ở trạng thái chờ.`, 'info');
      openChonDonModal(perm, khach[0]).catch(err => toast(err.message, 'error'));
    });

    applyOrderFilters();
    // openOrderForm nay là async (nạp danh mục khách) -> phải bắt lỗi kẻo lỗi làm "bấm nút không có
    // gì xảy ra". v8.07: + tải items/chiTiet LƯỜI qua layItemsChoDon() (xem đầu hàm renderOrders).
    if (perm.canCreate) document.getElementById('btnAdd').addEventListener('click', async () => {
      try {
        const { items, chiTiet } = await layItemsChoDon();
        await openOrderForm(items, chiTiet, khachList);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // v5.65: dòng ghi chú "BẢN IN LẠI" cho phiếu của đơn ĐÃ GIAO (in lại không đổi trạng thái).
  const ghiChuInLai = (inLai) => inLai
    ? '<div style="text-align:center;font-size:12px;color:#a00;margin-bottom:8px;">(BẢN IN LẠI — đơn đã giao)</div>' : '';

  /* v5.81: in NHIỀU dòng có thể thuộc NHIỀU KHÁCH — gom theo khách, mỗi khách 1 phiếu riêng, ngắt
     trang giữa các phiếu. Một phiếu giao hàng chỉ được của MỘT khách (khách ký nhận trên phiếu). */
  /* v6.42.1: `tomTat` = dòng nhỏ ghi rõ lần in này gồm bao nhiêu đơn / mấy khách / mỗi trạng thái mấy
     đơn. In thẳng lên phiếu để đối chiếu ngay với số dòng đã tích trên màn hình — thiếu dòng nào là
     thấy liền, khỏi phải đếm tay từng trang. */
  const dongTomTat = (tomTat) => tomTat
    ? `<div style="text-align:center;font-size:11px;color:#5f6368;margin-bottom:8px;">${escapeHtml(tomTat)}</div>` : '';

  /* v6.42.2: BẢNG KÊ ĐƠN ĐẶT HÀNG — in NGUYÊN danh sách đang xem thành MỘT bảng (khổ ngang).
     Gộp bằng gopDonKhach() nên số dòng và số lượng khớp đúng màn hình + file Excel.
     Tổng số lượng tách theo TỪNG ĐƠN VỊ (Ri/Cái/Bộ không cộng chung được), kèm tổng quy ra Cái và
     tổng tiền — quy ra Cái mới cộng chung được vì giá lưu theo Cái. */
  function printBangKeDon(rows, tomTat) {
    const ds = gopDonKhach(rows);
    const cai = r => slSangCai(r.SoLuongDat, r.DonVi, r.LoaiRi, r);
    const tongCai = ds.reduce((s, r) => s + cai(r), 0);
    const tongTien = ds.reduce((s, r) => s + cai(r) * (Number(r.GiaBan) || 0), 0);
    const theoDV = new Map();
    ds.forEach(r => theoDV.set(r.DonVi || '(không ghi)', (theoDV.get(r.DonVi || '(không ghi)') || 0) + (Number(r.SoLuongDat) || 0)));
    const dongTongDV = [...theoDV.entries()].map(([dv, sl]) => `${fmtNumber(sl)} ${dv}`).join(' · ');
    const bang = `<table><thead><tr>
        <th>STT</th><th>Thời gian</th><th>Khách</th><th>Mã hàng</th><th>Màu</th>
        <th style="text-align:right;">SL</th><th>Đơn vị</th><th style="text-align:right;">SL (Cái)</th>
        <th style="text-align:right;">Giá bán<div style="font-weight:400;font-size:10px;">(đ/Cái)</div></th>
        <th style="text-align:right;">Thành tiền</th><th>Trạng thái</th></tr></thead>
      <tbody>${ds.map((r, i) => `<tr>
        <td>${i + 1}</td><td>${escapeHtml(r.Ngay || '')}</td><td>${escapeHtml(r.TenKhach || '')}</td>
        <td>${escapeHtml(r.MaHang || '')}</td><td>${escapeHtml(r.TenMau || '')}</td>
        <td style="text-align:right;">${fmtNumber(r.SoLuongDat)}</td><td>${escapeHtml(r.DonVi || '')}</td>
        <td style="text-align:right;">${fmtNumber(cai(r))}</td>
        <td style="text-align:right;">${fmtNumber(r.GiaBan)}</td>
        <td style="text-align:right;">${fmtNumber(cai(r) * (Number(r.GiaBan) || 0))}</td>
        <td>${escapeHtml([...new Set(r.dons.map(d => d.TrangThai))].join(', '))}</td></tr>`).join('')}
        <tr data-tong><td colspan="5" style="text-align:right;"><b>TỔNG CỘNG (${ds.length} dòng)</b></td>
          <td colspan="2"><b>${escapeHtml(dongTongDV)}</b></td>
          <td style="text-align:right;"><b>${fmtNumber(tongCai)}</b></td>
          <td></td><td style="text-align:right;"><b>${fmtNumber(tongTien)}</b></td><td></td></tr>
      </tbody></table>`;
    printHtml('Bảng kê đơn đặt hàng', `
      <h2 style="text-align:center;margin:0 0 4px;">BẢNG KÊ ĐƠN ĐẶT HÀNG</h2>
      <div style="text-align:center;margin-bottom:10px;">${fmtNgayThangNam(new Date())}</div>
      ${dongTomTat(tomTat)}
      ${bang}`, {
        /* v11.29: A4 NGANG đi qua khoGiay/chieuGiay (v11.03) để printHtml dùng CÙNG một khổ cho ba chỗ: khổ
           tờ giấy, bề ngang đo và chiều cao cắt trang. Trước đây tự khai khổ ngang trong extraStyle nhưng
           printHtml vẫn cắt trang theo A4 DỌC (277mm) ⇒ mỗi "trang" dài hơn tờ giấy ngang (190mm) ⇒ tràn
           sang tờ sau, số trang sai — cùng họ với lỗi tem vải tràn 2 trang (§104). */
        khoGiay: 'A4', chieuGiay: 'ngang',
        extraStyle: 'th,td{font-size:11.5px;padding:4px 6px;}' });
  }

  function printPhieuNhieuKhach(rows, inLai, tomTat) {
    const theoKhach = new Map();
    rows.forEach(r => {
      const k = r.TenKhach || '(không tên)';
      if (!theoKhach.has(k)) theoKhach.set(k, []);
      theoKhach.get(k).push(r);
    });
    if (theoKhach.size === 1) {
      const [k, ds] = [...theoKhach.entries()][0];
      printPhieuDatHang(k, ds, inLai, tomTat);
      return;
    }
    const khoi = [...theoKhach.entries()].map(([k, ds], i) => `
      <div style="${i ? 'page-break-before:always;' : ''}">
        <h2 style="text-align:center;margin:0 0 4px;">PHIẾU GIAO HÀNG</h2>
        <div style="text-align:center;margin-bottom:10px;">${fmtNgayThangNam(new Date())}</div>
        ${dongTomTat(tomTat ? `${tomTat} — phiếu ${i + 1}/${theoKhach.size}` : '')}
        ${ghiChuInLai(inLai)}
        <p><b>Khách hàng:</b> ${escapeHtml(k)}</p>
        ${bangKeHtml(ds, 'MaHang', 'Mã hàng')}
        <div class="p-sign"><div><div class="line">Người giao hàng</div></div><div><div class="line">Người nhận hàng</div></div></div>
      </div>`).join('');
    printHtml(`Phiếu giao hàng (${theoKhach.size} khách)`, khoi);
  }

  /* v6.21: BẢNG KÊ dùng chung cho mọi phiếu giao hàng.
     - GỘP các đơn cùng (ngày + khách + mã hàng + màu + đơn vị) qua gopDonKhach() — ĐÚNG cách gộp của
       danh sách trên màn hình và của file Excel, nên 3 nơi không thể lệch số.
     - Thêm 3 cột giá: Giá bán, Giá sau CK shop, Giá sau CK NPP (tính từ Giá bán + tỷ lệ dùng chung).
     `cotDau` = 'MaHang' (phiếu theo khách) hoặc 'TenKhach' (phiếu theo mã hàng). */
  function bangKeHtml(rows, cotDau, nhanCotDau) {
    const ds = gopDonKhach(rows);
    const tong = ds.reduce((s, r) => s + slSangCai(r.SoLuongDat, r.DonVi, r.LoaiRi, r), 0);
    return `<table><thead><tr><th>STT</th><th>${escapeHtml(nhanCotDau)}</th><th>Màu</th><th>SL</th><th>Đơn vị</th>
        <th>SL (Cái)</th>
        <th>Giá bán<div style="font-weight:400;font-size:10px;">(đ/Cái)</div></th>
        <th>Giá sau CK shop<div style="font-weight:400;font-size:10px;">(đ/Cái · CK dùng chung ${fmtNumber(tyLeCK.shop)}%)</div></th>
        <th>Giá sau CK NPP<div style="font-weight:400;font-size:10px;">(đ/Cái · CK ${fmtNumber(tyLeCK.npp)}% trên giá shop)</div></th></tr></thead>
      ${/* v8.70.2: mã đang có CHƯƠNG TRÌNH KHUYẾN MÃI thì giá ở đây phải tính theo %CK của chương
           trình, không phải CK dùng chung — nếu không, giấy giao hàng ghi một giá mà phiếu bán hàng
           tính một giá khác, khách cầm hai tờ đối chiếu là ra chuyện. Ghi rõ tên chương trình ngay
           dưới con số để người cầm phiếu biết vì sao lệch với mức dùng chung ghi trên đầu cột. */''}
      <tbody>${ds.map((r, i) => {
        const km = kmDonKhach[String(r.MaHangID)];
        const ckShop = km ? Number(km.PhanTramCK) : Number(tyLeCK.shop) || 0;
        const giaShop = Math.round((Number(r.GiaBan) || 0) * (1 - ckShop / 100) * 100) / 100;
        const giaNPP = Math.round(giaShop * (1 - (Number(tyLeCK.npp) || 0) / 100) * 100) / 100;
        return `<tr><td>${i + 1}</td><td>${escapeHtml(r[cotDau] || '')}</td><td>${escapeHtml(r.TenMau)}</td>
        <td>${fmtNumber(r.SoLuongDat)}</td><td>${escapeHtml(r.DonVi)}</td>
        <td>${fmtNumber(slSangCai(r.SoLuongDat, r.DonVi, r.LoaiRi, r))}</td>
        <td>${fmtNumber(r.GiaBan)}</td>
        <td>${fmtNumber(giaShop)}${km ? `<div style="font-size:10px;font-weight:600;">🎁 ${escapeHtml(km.TenChuongTrinh)} · CK ${fmtNumber(ckShop)}%</div>` : ''}</td>
        <td>${fmtNumber(giaNPP)}</td></tr>`;
      }).join('')}
        <tr><td colspan="5" style="text-align:right;"><b>Tổng SL (Cái)</b></td><td><b>${fmtNumber(tong)}</b></td><td colspan="3"></td></tr></tbody></table>`;
  }

  // v5.44: in "Phiếu giao hàng" cho 1 khách (1 hoặc nhiều dòng đơn). Dùng printHtml chung (có letterhead).
  function printPhieuDatHang(tenKhach, rows, inLai, tomTat) {
    printHtml('Phiếu giao hàng - ' + (tenKhach || ''), `
      <h2 style="text-align:center;margin:0 0 4px;">PHIẾU GIAO HÀNG</h2>
      <div style="text-align:center;margin-bottom:10px;">${fmtNgayThangNam(new Date())}</div>
      ${dongTomTat(tomTat)}
      ${ghiChuInLai(inLai)}
      <p><b>Khách hàng:</b> ${escapeHtml(tenKhach || '')}</p>
      ${bangKeHtml(rows, 'MaHang', 'Mã hàng')}
      <div class="p-sign"><div><div class="line">Người giao hàng</div></div><div><div class="line">Người nhận hàng</div></div></div>`);
  }

  // v5.51: in "Phiếu giao hàng" theo MÃ HÀNG (nhiều khách) — cột Khách thay cho Mã hàng.
  function printPhieuDatHangByMaHang(maHang, rows, inLai) {
    printHtml('Phiếu giao hàng - ' + (maHang || ''), `
      <h2 style="text-align:center;margin:0 0 4px;">PHIẾU GIAO HÀNG</h2>
      <div style="text-align:center;margin-bottom:10px;">${fmtNgayThangNam(new Date())}</div>
      ${ghiChuInLai(inLai)}
      <p><b>Mã hàng:</b> ${escapeHtml(maHang || '')}</p>
      ${bangKeHtml(rows, 'TenKhach', 'Khách')}
      <div class="p-sign"><div><div class="line">Người giao hàng</div></div><div><div class="line">Người nhận hàng</div></div></div>`);
  }

  // v5.0 (muc 4c): chi hien nhung ma hang CON TON (TongTon > 0) trong danh sach chon, va khi chon 1
  // ma hang thi danh sach mau chi con nhung mau THUOC ma hang do (truoc day hien tat ca mau trong
  // danh muc, de nham lan chon mau khong ton tai o ma hang).
  /* v6.23.2: THÊM NHANH KHÁCH HÀNG vào danh mục ngay trong lúc lên đơn / lên phiếu bán hàng.
     Trả về bản ghi khách vừa tạo (hoặc null nếu hủy). Dùng modal RIÊNG chồng lên form đang mở —
     app này KHÔNG chồng modal được (openModal thay thế modal cũ), nên dựng hộp thoại nhỏ tự quản lý. */
  function themKhachNhanh(tenGoiY) {
    return new Promise(resolve => {
      const bg = document.createElement('div');
      bg.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px;';
      bg.innerHTML = `<div style="background:#fff;border-radius:8px;padding:16px;max-width:460px;width:100%;box-shadow:0 8px 30px rgba(0,0,0,.3);">
        <h3 style="margin:0 0 10px;">Thêm khách hàng mới</h3>
        <form id="fKhachNhanh">
          <div class="form-row"><label>Tên khách hàng *</label><input id="knTen" required value="${escapeHtml(tenGoiY || '')}"></div>
          <div class="form-row"><label>Số điện thoại</label><input id="knSDT"></div>
          <div class="form-row"><label>Địa chỉ</label><input id="knDiaChi"></div>
          <div class="form-row"><label>Email</label><input id="knEmail"></div>
          <div class="modal-actions" style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
            <button type="button" class="btn secondary" id="knHuy">Hủy</button>
            <button type="submit" class="btn">Lưu khách</button>
          </div>
        </form></div>`;
      document.body.appendChild(bg);
      const dong = kq => { bg.remove(); resolve(kq); };
      bg.querySelector('#knHuy').addEventListener('click', () => dong(null));
      bg.addEventListener('click', e => { if (e.target === bg) dong(null); });
      bg.querySelector('#knTen').focus();
      bg.querySelector('#fKhachNhanh').addEventListener('submit', async e => {
        e.preventDefault();
        const ten = bg.querySelector('#knTen').value.trim();
        if (!ten) { toast('Chưa nhập tên khách.', 'error'); return; }
        const body = {
          TenKhachHang: ten, SDT: bg.querySelector('#knSDT').value.trim() || null,
          DiaChi: bg.querySelector('#knDiaChi').value.trim() || null,
          Email: bg.querySelector('#knEmail').value.trim() || null
        };
        try {
          await apiPost('/api/danhmuc/khachhang', body);
          // API tạo không trả ID -> đọc lại danh mục để lấy đúng bản ghi vừa tạo.
          const ds = (await apiGet('/api/danhmuc/khachhang')).data || [];
          const k = ds.filter(x => x.TenKhachHang === ten).sort((a, b) => b.KhachHangID - a.KhachHangID)[0];
          toast('Đã thêm khách hàng vào danh mục.', 'success');
          dong(k || { KhachHangID: '', TenKhachHang: ten, SDT: body.SDT, DiaChi: body.DiaChi });
        } catch (err) { toast(err.message, 'error'); }
      });
    });
  }

  /* v7.25: `opts` cho phep DUNG LAI form nay tu phan he khac (Di tuyen thi truong) — chi truyen san
     shop + nhan vien, KHONG viet form thu hai. `opts = { shop, nhanVienId, gheThamID, onDone }`.
     Co shop  -> khoi "Khach hang" thay bang dong SHOP co dinh (ten khach = ten shop).
     Khong co -> y nguyen man hinh cu, khong ai thay khac gi. */
  async function openOrderForm(allItems, chiTiet, khachList, opts) {
    opts = opts || {};
    const shop = opts.shop || null;
    /* v6.89: lọc theo TỒN THỰC (gồm phiếu nhập kho), KHÔNG theo TongTon (chỉ phần thẻ kho) — nếu
       không thì hàng vừa nhập bằng phiếu sẽ không có trong danh sách chọn để đặt/bán. */
    const items = allItems.filter(i => Number(i.TongTonThuc != null ? i.TongTonThuc : i.TongTon) > 0);
    let rowCount = 0;
    // v5.57: options CÓ chọn sẵn (để nút "+ Thêm màu" giữ nguyên mã hàng của dòng đang đứng).
    function optionsSel(list, valKey, textKey, sel) {
      return (list || []).map(o => `<option value="${escapeHtml(String(o[valKey]))}"${String(o[valKey]) === String(sel) ? ' selected' : ''}>${escapeHtml(o[textKey] != null ? String(o[textKey]) : '')}</option>`).join('');
    }
    function colorOptionsFor(maHangId, sel) {
      const colors = chiTiet.filter(c => String(c.MaHangID) === String(maHangId));
      return colors.length ? optionsSel(colors, 'MauSacID', 'TenMau', sel) : '<option value="">-- Chưa có màu --</option>';
    }
    // v5.7: hien Anh dai dien (theo Ma hang) + Anh rieng theo mau (yeu cau v5.7 "Thẻ kho hàng hóa - Lên
    // đơn đặt hàng hiển thị ảnh sản phẩm + ảnh theo từng màu") - du lieu AnhDaiDien/LinkAnh DA CO SAN
    // tren items/chiTiet duoc truyen vao (cung du lieu da dung o renderItems()/openHistory() trong file
    // nay), day CHI la thieu render <img>, khong thieu du lieu.
    function findItem(maHangId) { return items.find(i => String(i.MaHangID) === String(maHangId)); }
    function findColor(maHangId, mauSacId) { return chiTiet.find(c => String(c.MaHangID) === String(maHangId) && String(c.MauSacID) === String(mauSacId)); }
    // v6.07: ô 40px -> dùng ảnh xem trước 80px, không tải file gốc.
    function imgTag(src) { return src ? `<img loading="lazy" decoding="async" src="${escapeHtml(anhNho(src, 80))}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;">` : ''; }
    // v5.57 (yêu cầu "1 mã hàng thêm được nhiều màu"): rowTemplate nhận sẵn mã hàng + màu để nút
    // "+ Màu" nhân dòng NGAY DƯỚI dòng đang đứng, GIỮ NGUYÊN mã hàng, chỉ đổi màu. Mỗi dòng vẫn là
    // 1 (mã hàng, màu, SL) khi gửi lên -> KHÔNG đổi API/backend.
    function rowTemplate(preMaHang, preMau) {
      rowCount++;
      const itemId = (preMaHang !== undefined && preMaHang !== null && preMaHang !== '') ? preMaHang : (items.length ? items[0].MaHangID : '');
      const item = findItem(itemId);
      const colors = chiTiet.filter(c => String(c.MaHangID) === String(itemId));
      const colorId = (preMau !== undefined && preMau !== null && preMau !== '') ? preMau : (colors[0] ? colors[0].MauSacID : '');
      const color = findColor(itemId, colorId);
      return `<div class="form-grid" style="grid-template-columns:44px 1.3fr 44px 1fr .8fr .8fr auto auto;gap:8px;align-items:end;margin-bottom:8px;" data-orow>
        <div class="o-img-mahang">${imgTag(item && item.AnhDaiDien)}</div>
        <div><label>Mã hàng</label><select class="o-mahang">${items.length ? optionsSel(items, 'MaHangID', 'MaHang', itemId) : '<option value="">-- Không còn mã hàng nào tồn kho --</option>'}</select></div>
        <div class="o-img-mau">${imgTag(color && color.LinkAnh)}</div>
        ${/* v8.27: Nguyen — "khi chọn mã hàng chọn mầu phải hiện ra Khả dụng(theo Ri, trừ đơn đang chờ)
             chứ ko phải khi lưu mới check". Ô `.o-khadung` hiện NGAY dưới ô Màu (đọc từ `chiTiet` đã tải
             sẵn khi mở form, công thức TonCai-DangGiu Y HỆT backend layHangDangGiu — không gọi thêm API
             nào). Format bằng oSoRi() — dùng CHUNG với cột "Khả dụng" ở bảng Thẻ kho hàng hóa. */''}
        <div><label>Màu</label><select class="o-mau">${colorOptionsFor(itemId, colorId)}</select>
          <div class="o-khadung" style="font-size:11px;"></div></div>
        ${/* v6.24.4: ĐƠN VỊ mặc định là RI khi mã hàng có hệ số quy đổi > 1 — xưởng đặt hàng theo ri,
             trước đây mặc định "Cái" nên gõ 12 (ý là 12 ri) lại thành 12 cái, phiếu xuất & tồn sai theo.
             Kèm dòng QUY ĐỔI ngay dưới để nhìn là biết đang đặt bao nhiêu cái. */''}
        ${/* v8.27: Nguyen — "nếu số lượng đặt lớn hơn số khả dụng cảnh báo không đủ". `.o-canhbao` chỉ
             hiện khi SL đã quy đổi về ĐVT chính (orderQtyToBaseClient) VƯỢT khả dụng — CẢNH BÁO SỐNG,
             không chặn gõ/không chặn Lưu (backend POST /orders vẫn là nơi CHẶN THẬT, giữ nguyên logic
             cũ) — tránh 2 nơi tính "đủ/thiếu" theo 2 công thức khác nhau mà kết luận khác nhau. */''}
        <div><label>Số lượng</label><input class="o-sl" type="number" min="1" value="1">
          <div class="o-quydoi" style="font-size:11px;color:#5f6368;"></div>
          <div class="o-canhbao" style="font-size:11px;color:#c0392b;font-weight:600;display:none;"></div></div>
        ${/* v6.31: 2 lựa chọn = ĐVT chính + ĐVT quy đổi CỦA CHÍNH mã hàng (trước gõ cứng "Ri" —
             mã khai ĐVT quy đổi khác "Ri" thì backend không nhân hệ số, giữ hàng thiếu <tỷ lệ> lần). */''}
        <div><label>Đơn vị</label><select class="o-donvi">${dsDonViCua(item).map(dv =>
          `<option value="${escapeHtml(dv.giaTri)}" ${dv.macDinh ? 'selected' : ''}>${escapeHtml(dv.nhan)}</option>`).join('')}</select></div>
        <div><button type="button" class="btn small secondary o-addmau" title="Thêm 1 màu nữa cho ĐÚNG mã hàng này">+ Màu</button></div>
        <div><button type="button" class="btn small danger o-remove">X</button></div>
      </div>`;
    }
    /* v6.23.2: khách LẤY TỪ DANH MỤC KHÁCH HÀNG (không gõ tự do nữa) — chưa có thì "+ Khách mới"
       ngay tại đây, nhập đủ Tên / SĐT / Địa chỉ. Tên khách là khóa nhóm công nợ nên phải thống nhất. */
    const dsKhach = await apiGet('/api/danhmuc/khachhang').then(r => r.data || []).catch(() => []);
    const html = `
      <h3>Lên đơn đặt hàng</h3>
      <form id="ordForm">
        ${shop ? `<div class="form-row"><label>Shop bán lẻ</label>
          <input name="tenKhach" id="ordKhachTen" required readonly value="${escapeHtml(shop.TenShop)}" style="background:#f8f9fa;">
          <div class="empty-hint" style="margin-top:2px;text-align:left;">
            <b>${escapeHtml(shop.MaShop)}</b>${shop.TenNPP ? ' · NPP: ' + escapeHtml(shop.TenNPP) : ''}${shop.DiaChi ? ' · ' + escapeHtml(shop.DiaChi) : ''}
            <br>Đơn này được ghi cho <b>shop</b> và <b>nhân viên đi tuyến</b> — tồn kho chỉ giảm khi văn phòng xuất phiếu bán hàng.</div>
        </div>` : `<div class="form-row"><label>Khách hàng *</label>
          <div style="display:flex;gap:6px;">
            <select id="ordKhachSel" style="flex:1;"><option value="">-- chọn khách trong danh mục --</option>${dsKhach.map(k => `<option value="${k.KhachHangID}">${escapeHtml(k.TenKhachHang)}${k.SDT ? ' · ' + escapeHtml(k.SDT) : ''}</option>`).join('')}</select>
            <button type="button" class="btn small secondary" id="ordThemKhach">+ Khách mới</button>
          </div>
          <input name="tenKhach" id="ordKhachTen" required readonly placeholder="Chọn khách ở trên" style="margin-top:4px;background:#f8f9fa;">
          <div class="empty-hint" id="ordKhachTT" style="margin-top:2px;"></div>
        </div>`}
        <div id="oRows">${rowTemplate()}</div>
        <div class="empty-hint" style="${items.length ? 'display:none;' : ''}">Không còn mã hàng nào còn tồn kho để lên đơn.</div>
        <button type="button" class="btn small secondary" id="btnAddO" style="${items.length ? '' : 'display:none;'}">+ Thêm sản phẩm</button>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn" ${items.length ? '' : 'disabled'}>Lưu đơn</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    // v6.23.2: chọn / thêm nhanh khách hàng
    const oSel = modal.querySelector('#ordKhachSel');
    function apKhachOrder(k) {
      if (!oSel) return;   // v7.25: che do SHOP khong co khoi chon khach
      modal.querySelector('#ordKhachTen').value = k ? k.TenKhachHang : '';
      modal.querySelector('#ordKhachTT').innerHTML = k
        ? `SĐT: ${escapeHtml(k.SDT || '—')} · Địa chỉ: ${escapeHtml(k.DiaChi || '—')}`
        : 'Chưa có trong danh mục? Bấm <b>+ Khách mới</b>.';
    }
    if (oSel) oSel.addEventListener('change', () => apKhachOrder(dsKhach.find(x => String(x.KhachHangID) === oSel.value)));
    apKhachOrder(null);
    if (oSel) modal.querySelector('#ordThemKhach').addEventListener('click', async () => {
      const k = await themKhachNhanh('');
      if (!k) return;
      dsKhach.push(k);
      oSel.insertAdjacentHTML('beforeend', `<option value="${k.KhachHangID}">${escapeHtml(k.TenKhachHang)}</option>`);
      oSel.value = String(k.KhachHangID);
      apKhachOrder(k);
    });
    function wireRow(rowEl) {
      const mahangSel = rowEl.querySelector('.o-mahang');
      const mauSel = rowEl.querySelector('.o-mau');
      const slInp = rowEl.querySelector('.o-sl');
      const dvSel = rowEl.querySelector('.o-donvi');
      const quyDoi = rowEl.querySelector('.o-quydoi');
      const khaDungBox = rowEl.querySelector('.o-khadung');
      const canhBao = rowEl.querySelector('.o-canhbao');
      function refreshMauImg() {
        const color = findColor(mahangSel.value, mauSel.value);
        rowEl.querySelector('.o-img-mau').innerHTML = imgTag(color && color.LinkAnh);
      }
      /* v6.24.4: luôn cho thấy đang đặt bao nhiêu CÁI (và ngược lại) để không nhầm đơn vị. */
      function veQuyDoi() {
        const item = findItem(mahangSel.value) || {};
        const he = Number(item.LoaiRi) || 1;
        const n = Number(slInp.value) || 0;
        if (he <= 1 || !n) { quyDoi.textContent = ''; return; }
        const dvG = dvGocCua(findItem(rowEl.querySelector('.o-mahang').value));
        quyDoi.innerHTML = laDonViGop(dvSel.value, findItem(rowEl.querySelector('.o-mahang').value))
          ? `= <b>${fmtNumber(n * he)}</b> ${escapeHtml(dvG)}`
          : `= <b>${fmtNumber(Math.floor(n / he))}</b> Ri${he}${n % he ? ' dư ' + fmtNumber(n % he) : ''}`;
      }
      /* v8.27: Nguyen — "khi chọn mã hàng chọn mầu phải hiện ra Khả dụng ... chứ ko phải khi lưu mới
         check" + "nếu số lượng đặt lớn hơn số khả dụng cảnh báo không đủ". Đọc thẳng `chiTiet` (đã tải
         sẵn lúc mở form, CÙNG NGUỒN `layHangDangGiu` mà backend POST /orders dùng để validate) — không
         gọi thêm API. Khả dụng = TonCai - DangGiu (đơn vị CHÍNH, y hệt cách renderItems() tính cột "Khả
         dụng" ở bảng Thẻ kho hàng hóa: TongTon - DangGiu). CHỈ mang tính tham khảo SỐNG — backend vẫn
         là nơi CHẶN THẬT lúc bấm Lưu (đối chiếu lại tồn+đang giữ tại đúng thời điểm lưu, tránh dữ liệu
         cũ do 2 người cùng lên đơn 1 lúc). */
      function veKhaDung() {
        const item = findItem(mahangSel.value);
        const color = findColor(mahangSel.value, mauSel.value);
        if (!item || !color) { khaDungBox.innerHTML = ''; canhBao.style.display = 'none'; return; }
        const khaDungCai = (Number(color.TonCai) || 0) - (Number(color.DangGiu) || 0);
        khaDungBox.innerHTML = `Khả dụng: ${oSoRi(khaDungCai, item, true)}`;
        const slCanCai = orderQtyToBaseClient(slInp.value, dvSel.value, item.DonViCoBan, item.LoaiRi, item.DonViQuyDoi);
        if (slCanCai > khaDungCai) {
          canhBao.textContent = `⚠️ Không đủ — đang đặt ${fmtNumber(slCanCai)} ${escapeHtml(item.DonViCoBan || 'Cái')}, chỉ còn khả dụng ${fmtNumber(khaDungCai)} ${escapeHtml(item.DonViCoBan || 'Cái')}.`;
          canhBao.style.display = '';
        } else {
          canhBao.style.display = 'none';
        }
      }
      mahangSel.addEventListener('change', () => {
        rowEl.querySelector('.o-mau').innerHTML = colorOptionsFor(mahangSel.value);
        const item = findItem(mahangSel.value);
        rowEl.querySelector('.o-img-mahang').innerHTML = imgTag(item && item.AnhDaiDien);
        // Đổi mã hàng -> đặt lại đơn vị mặc định + nhãn Ri theo hệ số của mã MỚI.
        // v6.31: đổi mã hàng -> vẽ lại CẢ 2 option theo đơn vị của mã mới (số option có thể khác).
        const ds = dsDonViCua(item);
        dvSel.innerHTML = ds.map(dv => `<option value="${escapeHtml(dv.giaTri)}">${escapeHtml(dv.nhan)}</option>`).join('');
        const mac = ds.find(x => x.macDinh) || ds[0];
        dvSel.value = mac.giaTri;
        refreshMauImg(); veQuyDoi(); veKhaDung();
      });
      mauSel.addEventListener('change', () => { refreshMauImg(); veKhaDung(); });
      slInp.addEventListener('input', () => { veQuyDoi(); veKhaDung(); });
      dvSel.addEventListener('change', () => { veQuyDoi(); veKhaDung(); });
      veQuyDoi(); veKhaDung();
    }
    function wireRemove() {
      modal.querySelectorAll('.o-remove').forEach(btn => btn.onclick = () => {
        if (modal.querySelectorAll('#oRows > div').length > 1) btn.closest('[data-orow]').remove();
      });
    }
    // v5.57: "+ Màu" — chèn dòng mới NGAY DƯỚI, cùng mã hàng, tự chọn màu CHƯA dùng của mã hàng đó.
    function wireAddMau() {
      modal.querySelectorAll('.o-addmau').forEach(btn => btn.onclick = () => {
        const rowEl = btn.closest('[data-orow]');
        const maHangId = rowEl.querySelector('.o-mahang').value;
        const daDung = Array.from(modal.querySelectorAll('#oRows [data-orow]'))
          .filter(r => String(r.querySelector('.o-mahang').value) === String(maHangId))
          .map(r => String(r.querySelector('.o-mau').value));
        const colors = chiTiet.filter(c => String(c.MaHangID) === String(maHangId));
        const conLai = colors.find(c => daDung.indexOf(String(c.MauSacID)) === -1);
        if (!colors.length) { toast('Mã hàng này chưa có màu nào trong thẻ kho.', 'error'); return; }
        if (!conLai) { toast('Đã thêm hết các màu của mã hàng này.', 'error'); return; }
        rowEl.insertAdjacentHTML('afterend', rowTemplate(maHangId, conLai.MauSacID));
        wireAllRows();
      });
    }
    function wireAllRows() {
      modal.querySelectorAll('#oRows [data-orow]').forEach(wireRow);
      wireRemove();
      wireAddMau();
    }
    wireAllRows();
    modal.querySelector('#btnAddO').addEventListener('click', () => {
      modal.querySelector('#oRows').insertAdjacentHTML('beforeend', rowTemplate());
      wireAllRows();
    });

    modal.querySelector('#ordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const orderItems = Array.from(modal.querySelectorAll('#oRows > div')).map(r => ({
        maHangId: r.querySelector('.o-mahang').value, mauSacId: r.querySelector('.o-mau').value,
        soLuong: r.querySelector('.o-sl').value, donVi: r.querySelector('.o-donvi').value
      }));
      // v5.57: chặn trùng (mã hàng + màu) — 1 mã hàng nhiều màu là ĐÚNG, nhưng cùng 1 màu 2 dòng thì sai.
      const key = it => String(it.maHangId) + '|' + String(it.mauSacId);
      const seen = {};
      for (const it of orderItems) {
        if (seen[key(it)]) { toast('Có 2 dòng trùng cùng mã hàng + cùng màu. Hãy gộp số lượng hoặc đổi màu.', 'error'); return; }
        seen[key(it)] = true;
      }
      if (orderItems.some(it => !it.mauSacId)) { toast('Có dòng chưa chọn màu.', 'error'); return; }
      try {
        await apiPost('/api/khohang/orders', {
          tenKhach: fd.get('tenKhach'), items: orderItems,
          /* v7.25: cung MOT route /api/khohang/orders cho ca hai loi vao — chi khac 3 tham so nay. */
          shopId: shop ? shop.ShopID : undefined,
          nhanVienId: opts.nhanVienId || undefined,
          gheThamID: opts.gheThamID || undefined
        });
        closeModal();
        toast(shop ? `Đã lên đơn cho ${shop.TenShop} — hàng được giữ, văn phòng xuất phiếu bán hàng để trừ kho.` : 'Đã lên đơn.', 'success');
        if (opts.onDone) opts.onDone(); else render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // v5.49: SỬA 1 đơn đặt hàng — khách gõ tự do/chọn list; mã hàng/màu/SL/đơn vị; backend tính lại tồn.
  function openOrderEditModal(order, allItems, chiTiet, khachList, perm, onDone) {
    function colorOptionsFor(maHangId, selMau) {
      const colors = chiTiet.filter(c => String(c.MaHangID) === String(maHangId));
      return colors.length ? opt(colors, 'MauSacID', 'TenMau', selMau) : '<option value="">-- Chưa có màu --</option>';
    }
    /* v6.31: 2 lựa chọn đơn vị của form Sửa đơn = ĐVT chính + ĐVT quy đổi CỦA CHÍNH mã hàng đó.
       `order` đến từ danh sách đơn (đã kèm DonViCoBan/DonViQuyDoi/LoaiRi); thiếu thì lùi về mã hàng
       trong `allItems`, thiếu nữa thì mới lấy mặc định Cái/Ri. */
    const mhCuaDon = (allItems || []).find(x => String(x.MaHangID) === String(order.MaHangID)) || {};
    const dvChinhDon = order.DonViCoBan || mhCuaDon.DonViCoBan || 'Cái';
    const dvQuyDoiDon = order.DonViQuyDoi || mhCuaDon.DonViQuyDoi || 'Ri';
    const dsDonViDon = [...new Set([dvChinhDon, dvQuyDoiDon, order.DonVi].filter(Boolean))];

    const modal = openModal(`
      <h3>Sửa đơn đặt hàng #${order.DonID}</h3>
      <form id="ordEditForm">
        <div class="form-row"><label>Tên khách *</label><input name="tenKhach" list="dlKhachEdit" value="${escapeHtml(order.TenKhach || '')}" required autocomplete="off" placeholder="Gõ tự do hoặc chọn khách có sẵn"><datalist id="dlKhachEdit">${(khachList || []).map(k => `<option value="${escapeHtml(k)}"></option>`).join('')}</datalist></div>
        <div class="form-grid" style="grid-template-columns:1.3fr 1fr .7fr .7fr;gap:8px;align-items:end;">
          <div><label>Mã hàng</label><select class="oe-mahang">${opt(allItems, 'MaHangID', 'MaHang', order.MaHangID)}</select></div>
          <div><label>Màu</label><select class="oe-mau">${colorOptionsFor(order.MaHangID, order.MauSacID)}</select></div>
          <div><label>Số lượng</label><input class="oe-sl" type="number" min="1" value="${order.SoLuongDat}">
            <div class="oe-quydoi" style="font-size:11px;color:#5f6368;"></div></div>
          ${/* v6.31: 2 lựa chọn = ĐVT chính và ĐVT quy đổi CỦA CHÍNH mã hàng đó (không gõ cứng Cái/Ri). */''}
          <div><label>Đơn vị</label><select class="oe-donvi">${
            dsDonViDon.map(dv => `<option value="${escapeHtml(dv)}" ${String(order.DonVi) === String(dv) ? 'selected' : ''}>${escapeHtml(dv)}</option>`).join('')
          }</select></div>
        </div>
        <p class="empty-hint">Sửa xong tồn kho được tính lại (hoàn số cũ, trừ số mới). Đơn "Đã hủy" chỉ sửa thông tin, không đụng tồn.</p>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="oeCancel">Hủy</button>
          <button type="submit" class="btn">💾 Lưu</button>
        </div>
      </form>`);
    modal.querySelector('#oeCancel').addEventListener('click', closeModal);
    const mh = modal.querySelector('.oe-mahang'), mau = modal.querySelector('.oe-mau');
    // v6.24.4: hiện quy đổi Ri <-> Cái ngay khi sửa, để không lưu nhầm đơn vị.
    const oeSl = modal.querySelector('.oe-sl'), oeDv = modal.querySelector('.oe-donvi'), oeQd = modal.querySelector('.oe-quydoi');
    function veQuyDoiSua() {
      const it = (allItems || []).find(x => String(x.MaHangID) === String(mh.value)) || {};
      const he = Number(it.LoaiRi) || 1, n = Number(oeSl.value) || 0;
      if (he <= 1 || !n) { oeQd.textContent = ''; return; }
      oeQd.innerHTML = laDonViGop(oeDv.value, { DonViCoBan: dvChinhDon, DonViQuyDoi: dvQuyDoiDon })
        ? `= <b>${fmtNumber(n * he)}</b> Cái`
        : `= <b>${fmtNumber(Math.floor(n / he))}</b> Ri${he}${n % he ? ' dư ' + fmtNumber(n % he) : ''}`;
    }
    mh.addEventListener('change', () => { mau.innerHTML = colorOptionsFor(mh.value, ''); veQuyDoiSua(); });
    oeSl.addEventListener('input', veQuyDoiSua);
    oeDv.addEventListener('change', veQuyDoiSua);
    veQuyDoiSua();
    modal.querySelector('#ordEditForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiPut('/api/khohang/orders/' + order.DonID, {
          tenKhach: fd.get('tenKhach'), maHangId: mh.value, mauSacId: mau.value,
          soLuong: modal.querySelector('.oe-sl').value, donVi: modal.querySelector('.oe-donvi').value
        });
        closeModal(); toast('Đã sửa đơn.', 'success'); if (onDone) onDone(); else renderOrders(perm);   // v5.51: onDone để mở lại Lịch sử mã hàng
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // ============ BAO GIA ALOHA (v5.17, muc 1.2) ============
  /* ================================================================================================
     v8.70 — CHƯƠNG TRÌNH KHUYẾN MÃI.
     Chương trình THAY THẾ %CK Shop cho các mã được gán, trong khoảng thời gian của nó. Hết hạn thì
     tự về lại CK dùng chung — không có nút nào phải bấm.

     ⚠️ Ô "% CK" ở đây là TỔNG %CK thay thế, KHÔNG phải phần cộng thêm. Ví dụ CK dùng chung 33%,
     muốn khuyến mãi thì gõ 35 (không gõ 2). Nhãn trên form nói rõ điều này — gõ nhầm là bán sai giá.
     ================================================================================================ */
  async function renderKhuyenMai(perm) {
    const body = document.getElementById('khBody');
    const res = await apiGet('/api/khuyenmai');
    const rows = res.data || [];
    const mauHieuLuc = { 'Đang chạy': 'ok', 'Chưa tới': 'info', 'Đã hết': 'warn', 'Tạm dừng': 'danger' };
    body.innerHTML = `
      <div class="toolbar">
        ${perm.canCreate ? '<button class="btn" id="btnThemKM">+ Tạo chương trình</button>' : ''}
        <span class="empty-hint" style="padding:0;">% khai trong chương trình là <b>TỔNG % CK</b> thay thế CK dùng chung — hết hạn tự quay về CK dùng chung.</span>
      </div>
      <table><thead><tr><th>Tên chương trình</th><th>Từ ngày</th><th>Đến ngày</th><th>Tổng % CK</th>
        <th>Số mã</th><th>Hiệu lực</th><th>Ghi chú</th><th style="width:170px">Thao tác</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td><b>${escapeHtml(r.TenChuongTrinh)}</b></td>
        <td>${fmtDate(r.TuNgay)}</td><td>${fmtDate(r.DenNgay)}</td>
        <td style="text-align:right;"><b>${fmtNumber(r.PhanTramCK)}%</b></td>
        <td style="text-align:right;">${fmtNumber(r.SoMaHang)}</td>
        <td><span class="badge ${mauHieuLuc[r.HieuLuc] || 'info'}">${escapeHtml(r.HieuLuc)}</span></td>
        <td>${escapeHtml(r.GhiChu || '')}</td>
        <td>${perm.canEdit ? `<button class="btn small secondary km-sua" data-id="${r.ID}">Sửa</button>` : ''}
            ${perm.canDelete ? `<button class="btn small danger km-xoa" data-id="${r.ID}">Xóa</button>` : ''}</td>
      </tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Chưa có chương trình khuyến mãi nào</td></tr>'}</tbody></table>`;

    const bThem = body.querySelector('#btnThemKM');
    if (bThem) bThem.addEventListener('click', () => openKhuyenMaiForm(null, perm));
    themOTimTuDong(body);   // v9.05: ô tìm Tên chương trình / Hiệu lực / Ghi chú
    body.querySelectorAll('.km-sua').forEach(b => b.addEventListener('click', () => openKhuyenMaiForm(b.dataset.id, perm)));
    body.querySelectorAll('.km-xoa').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Xóa chương trình khuyến mãi này?')) return;
      try { await apiDelete('/api/khuyenmai/' + b.dataset.id); toast('Đã xóa.', 'success'); renderKhuyenMai(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  async function openKhuyenMaiForm(id, perm) {
    let d = { TenChuongTrinh: '', TuNgay: '', DenNgay: '', PhanTramCK: '', TrangThai: 'Hoạt động', GhiChu: '', chiTiet: [] };
    if (id) d = (await apiGet('/api/khuyenmai/' + id)).data;
    let ct = (d.chiTiet || []).map(x => ({ maHangId: x.MaHangID, maHang: x.MaHang, tenHang: x.TenHang, giaBan: x.GiaBan, phanTramCK: x.PhanTramCK != null ? x.PhanTramCK : '' }));
    const ngay = v => (v ? String(v).slice(0, 10) : '');

    const modal = openModal(`<h3>${id ? 'Sửa' : 'Tạo'} chương trình khuyến mãi</h3>
      <form id="kmForm"><div class="form-grid">
        <div class="form-row"><label>Tên chương trình <span class="bat-buoc">*</span></label><input name="ten" value="${escapeHtml(d.TenChuongTrinh || '')}" required></div>
        <div class="form-row"><label>Trạng thái</label><select name="trangThai">
          <option value="Hoạt động" ${d.TrangThai !== 'Tạm dừng' ? 'selected' : ''}>Hoạt động</option>
          <option value="Tạm dừng" ${d.TrangThai === 'Tạm dừng' ? 'selected' : ''}>Tạm dừng</option></select></div>
        <div class="form-row"><label>Từ ngày <span class="bat-buoc">*</span></label><input type="date" name="tuNgay" value="${ngay(d.TuNgay)}" required></div>
        <div class="form-row"><label>Đến ngày <span class="bat-buoc">*</span></label><input type="date" name="denNgay" value="${ngay(d.DenNgay)}" required></div>
        <div class="form-row"><label>TỔNG % CK của chương trình <span class="bat-buoc">*</span></label>
          <input type="number" step="0.01" min="0" max="100" name="phanTramCK" value="${d.PhanTramCK != null ? d.PhanTramCK : ''}" required>
          <div class="empty-hint" style="text-align:left;">Đây là <b>tổng</b> % CK thay thế, không phải phần cộng thêm. CK dùng chung 33% → muốn khuyến mãi thì gõ <b>35</b>.</div></div>
        <div class="form-row"><label>Ghi chú</label><input name="ghiChu" value="${escapeHtml(d.GhiChu || '')}"></div>
      </div>
      <div class="form-row"><label>Mã hàng tham gia</label>
        <div style="margin-bottom:6px;">
          <button type="button" class="btn small" id="btnChonMaKM">📋 Chọn mã hàng (hàng còn tồn)</button>
        </div>
        <div id="kmCtBox"></div>
      </div>
      <div id="kmCanhBao"></div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnHuyKM">${perm.canEdit ? 'Hủy' : 'Đóng'}</button>
        ${perm.canEdit ? '<button type="submit" class="btn">💾 Lưu</button>' : ''}
      </div></form>`);
    modal.querySelector('#btnHuyKM').addEventListener('click', closeModal);
    const box = modal.querySelector('#kmCtBox');

    function syncCt() {
      box.querySelectorAll('[data-kmrow]').forEach(el => {
        const r = ct[Number(el.dataset.i)]; if (!r) return;
        r.phanTramCK = el.querySelector('.km-pt').value;
      });
    }
    function veCt() {
      box.innerHTML = `<table border="1" cellpadding="4" style="border-collapse:collapse;width:100%;">
        <thead><tr><th style="width:38px;">STT</th><th>Mã hàng</th><th>Tên hàng</th><th>Giá bán lẻ</th>
          <th style="width:150px;">% CK riêng</th><th style="width:40px;"></th></tr></thead>
        <tbody>${ct.map((r, i) => `<tr data-kmrow data-i="${i}">
          <td style="text-align:center;">${i + 1}</td>
          <td><b>${escapeHtml(r.maHang || '')}</b></td><td>${escapeHtml(r.tenHang || '')}</td>
          <td style="text-align:right;">${fmtNumber(r.giaBan || 0)}</td>
          <td><input type="number" step="0.01" min="0" max="100" class="km-pt" value="${r.phanTramCK}" placeholder="theo chương trình" style="width:100%;"></td>
          <td><button type="button" class="btn small danger km-del" data-i="${i}">X</button></td></tr>`).join('')
          || '<tr><td colspan="6" class="empty-hint">Chưa chọn mã hàng nào — chương trình chưa áp cho mã nào cả.</td></tr>'}</tbody></table>
        <div class="empty-hint" style="text-align:left;margin-top:4px;">Để trống cột <b>% CK riêng</b> thì mã đó dùng tổng % của chương trình.</div>`;
      box.querySelectorAll('.km-del').forEach(b => b.addEventListener('click', () => { syncCt(); ct.splice(Number(b.dataset.i), 1); veCt(); }));
    }
    veCt();

    modal.querySelector('#btnChonMaKM').addEventListener('click', () => {
      syncCt();
      openChonMaHangKM(ct.map(x => x.maHangId), (daChon) => {
        /* Giữ lại %CK riêng của mã đã có; mã mới thì để trống (theo % chương trình). */
        const cu = new Map(ct.map(x => [String(x.maHangId), x.phanTramCK]));
        ct = daChon.map(h => ({
          maHangId: h.MaHangID, maHang: h.MaHang, tenHang: h.TenHang, giaBan: h.GiaBan,
          phanTramCK: cu.has(String(h.MaHangID)) ? cu.get(String(h.MaHangID)) : ''
        }));
        veCt();
      });
    });

    modal.querySelector('#kmForm').addEventListener('submit', async (e) => {
      e.preventDefault(); if (!perm.canEdit) return; syncCt();
      const fd = new FormData(e.target);
      const payload = {
        id: id || 0,
        tenChuongTrinh: fd.get('ten'), tuNgay: fd.get('tuNgay'), denNgay: fd.get('denNgay'),
        phanTramCK: fd.get('phanTramCK'), trangThai: fd.get('trangThai'), ghiChu: fd.get('ghiChu'),
        chiTiet: ct.map(x => ({ maHangId: x.maHangId, phanTramCK: x.phanTramCK }))
      };
      /* v8.70: CẢNH BÁO (không chặn) mã nào đang nằm trong chương trình khác chồng thời gian.
         Lúc áp giá, hệ thống lấy %CK CAO NHẤT — nên người khai phải nhìn thấy trước là có chồng. */
      try {
        const kq = await apiPost('/api/khuyenmai/kiem-trung', payload);
        const trung = kq.data || [];
        if (trung.length) {
          const mo = trung.map(t => `• ${t.MaHang} — đang ở "${t.TenChuongTrinh}" (${fmtNumber(t.PhanTramCK)}%, ${fmtDate(t.TuNgay)}–${fmtDate(t.DenNgay)})`).join('\n');
          if (!confirm(`Có ${trung.length} mã đã nằm trong chương trình khác CHỒNG THỜI GIAN:\n\n${mo}\n\n`
            + 'Khi bán, hệ thống lấy % CK CAO NHẤT trong số các chương trình còn hiệu lực. Vẫn lưu?')) return;
        }
      } catch (err) { /* kiểm trùng lỗi thì vẫn cho lưu — không chặn người dùng vì một bước phụ */ }
      try {
        if (id) await apiPut('/api/khuyenmai/' + id, payload);
        else await apiPost('/api/khuyenmai', payload);
        closeModal(); toast('Đã lưu chương trình khuyến mãi.', 'success');
        renderKhuyenMai(perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ================================================================================================
     v8.70.1 — BẢNG CHỌN MÃ HÀNG cho chương trình khuyến mãi (Nguyen: "list hàng hóa còn tồn trong
     kho, có lọc theo danh mục thẻ kho, loại hàng, chọn từng mã hoặc chọn tất cả").

     ⚠️ "Chọn tất cả" tích đúng những dòng ĐANG HIỆN sau bộ lọc, KHÔNG phải toàn bộ kho. Lọc còn
     3 mã rồi bấm "chọn tất cả" mà hệ thống tích cả 800 mã là tai nạn, và người dùng chỉ phát hiện
     khi hóa đơn đã bán sai giá.
     Mã đã tích ở lần lọc trước vẫn giữ nguyên khi đổi bộ lọc — trạng thái tích nằm ở biến daTich,
     không phải ở DOM.
     ================================================================================================ */
  async function openChonMaHangKM(dangCo, onXong) {
    let ds = [];
    try { ds = (await apiGet('/api/khuyenmai/chon-ma-hang')).data || []; }
    catch (err) { toast(err.message, 'error'); return; }
    const daTich = new Set((dangCo || []).map(String));
    const dsDanhMuc = [...new Set(ds.map(h => h.TenTheKho))].sort();
    const dsLoai = [...new Set(ds.map(h => h.TenNhom))].sort();

    const modal = openModal(`<h3>Chọn mã hàng tham gia khuyến mãi</h3>
      <p class="empty-hint" style="text-align:left;">Chỉ hiện mã <b>còn tồn trong kho</b> (tồn &gt; 0).</p>
      <div class="form-grid" style="grid-template-columns:1fr 1fr 2fr;gap:8px;">
        <div class="form-row"><label>Danh mục thẻ kho</label><select id="cmDanhMuc"><option value="">-- Tất cả --</option>${dsDanhMuc.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('')}</select></div>
        <div class="form-row"><label>Loại hàng</label><select id="cmLoai"><option value="">-- Tất cả --</option>${dsLoai.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('')}</select></div>
        <div class="form-row"><label>Tìm</label><input id="cmTim" placeholder="🔍 Gõ mã hoặc tên hàng..." autocomplete="off"></div>
      </div>
      <div class="toolbar" style="gap:8px;">
        <button type="button" class="btn small secondary" id="cmChonHet">☑️ Chọn tất cả (dòng đang hiện)</button>
        <button type="button" class="btn small secondary" id="cmBoHet">☐ Bỏ chọn (dòng đang hiện)</button>
        <span class="empty-hint" style="padding:0;" id="cmDem"></span>
      </div>
      <div class="bang-cuon" style="max-height:46vh;"><div id="cmBox"></div></div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="cmHuy">Hủy</button>
        <button type="button" class="btn" id="cmXong">✅ Dùng các mã đã chọn</button>
      </div>`);
    modal.querySelector('#cmHuy').addEventListener('click', closeModal);
    const box = modal.querySelector('#cmBox');

    const locHienTai = () => {
      const dm1 = modal.querySelector('#cmDanhMuc').value;
      const lh = modal.querySelector('#cmLoai').value;
      const tu = boDau(modal.querySelector('#cmTim').value).split(/\s+/).filter(Boolean);
      return ds.filter(h => (!dm1 || h.TenTheKho === dm1) && (!lh || h.TenNhom === lh)
        && (!tu.length || tu.every(t => boDau(`${h.MaHang} ${h.TenHang || ''}`).indexOf(t) !== -1)));
    };
    function ve() {
      const rows = locHienTai();
      box.innerHTML = `<table><thead><tr><th style="width:38px;"></th><th>Mã hàng</th><th>Tên hàng</th>
          <th>Danh mục thẻ kho</th><th>Loại hàng</th><th>Tồn</th><th>Giá bán lẻ</th></tr></thead>
        <tbody>${rows.map(h => `<tr>
          <td style="text-align:center;"><input type="checkbox" class="cm-ck" data-id="${h.MaHangID}" ${daTich.has(String(h.MaHangID)) ? 'checked' : ''}></td>
          <td><b>${escapeHtml(h.MaHang)}</b></td><td>${escapeHtml(h.TenHang || '')}</td>
          <td>${escapeHtml(h.TenTheKho)}</td><td>${escapeHtml(h.TenNhom)}</td>
          <td style="text-align:right;">${fmtNumber(h.TongTon)}</td>
          <td style="text-align:right;">${fmtNumber(h.GiaBan || 0)}</td></tr>`).join('')
          || '<tr><td colspan="7" class="empty-hint">Không có mã nào khớp bộ lọc.</td></tr>'}</tbody></table>`;
      box.querySelectorAll('.cm-ck').forEach(c => c.addEventListener('change', () => {
        if (c.checked) daTich.add(c.dataset.id); else daTich.delete(c.dataset.id);
        demLai();
      }));
      demLai();
    }
    function demLai() {
      const el = modal.querySelector('#cmDem');
      if (el) el.innerHTML = `Đang hiện <b>${fmtNumber(locHienTai().length)}</b> mã · đã chọn <b>${fmtNumber(daTich.size)}</b>`;
    }
    ['#cmDanhMuc', '#cmLoai'].forEach(s => modal.querySelector(s).addEventListener('change', ve));
    modal.querySelector('#cmTim').addEventListener('input', ve);
    modal.querySelector('#cmChonHet').addEventListener('click', () => { locHienTai().forEach(h => daTich.add(String(h.MaHangID))); ve(); });
    modal.querySelector('#cmBoHet').addEventListener('click', () => { locHienTai().forEach(h => daTich.delete(String(h.MaHangID))); ve(); });
    modal.querySelector('#cmXong').addEventListener('click', () => {
      closeModal();
      onXong(ds.filter(h => daTich.has(String(h.MaHangID))));
    });
    ve();
  }

  // Danh sach bao gia da tao (muc 1.2.2) + nut mo form tao moi (muc 1.2.1). Xuat Excel dung the <a
  // href> thang toi route backend (giong dung tien le "⬇️ Tải file mẫu Excel" o module.qlsx.js) -
  // trinh duyet tu tai file qua session cookie hien co, khong can goi fetch/blob rieng.
  async function renderBaoGiaAloha(perm) {
    const body = document.getElementById('khBody');
    const res = await apiGet('/api/khohang/baogia');
    const list = res.data;
    body.innerHTML = `
      <div class="card" style="margin-bottom:12px;">
        <p style="margin-top:0;color:#5f6368;">Chọn mã hàng từ Thẻ kho hàng hóa để lập báo giá gửi Aloha. Mỗi mã hàng chỉ được đưa vào ĐÚNG 1 báo giá trong toàn hệ thống — mã đã có trong 1 báo giá sẽ không hiện ra khi tạo báo giá mới nữa.</p>
        ${perm.canCreate ? '<button class="btn" id="btnNewBaoGia">+ Tạo báo giá mới</button>' : ''}
      </div>
      <table><thead><tr><th>Tên báo giá</th><th>Ngày tạo</th><th>Tên NCC</th><th>Số mã hàng</th><th>Người tạo</th><th style="width:190px">Thao tác</th></tr></thead>
      <tbody>${list.map(b => `
        <tr>
          <td>${escapeHtml(b.TenBaoGia || '(không tên)')}</td>
          <td>${fmtDate(b.NgayTao)}</td>
          <td>${escapeHtml(b.TenNCC || '')}</td>
          <td>${b.SoLuongMaHang}</td>
          <td>${escapeHtml(b.NguoiTao || '')}</td>
          <td>
            <button type="button" class="btn small secondary act-view-baogia" data-id="${b.ID}">Xem/In</button>
            ${perm.canEdit ? `<button type="button" class="btn small secondary act-edit-baogia" data-id="${b.ID}">Sửa</button>` : ''}
            <a class="btn small secondary" href="/api/khohang/baogia/${b.ID}/export">⬇️ Xuất Excel</a>
            ${perm.canDelete ? `<button type="button" class="btn small danger act-del-baogia" data-id="${b.ID}" data-ten="${escapeHtml(b.TenBaoGia || 'báo giá #' + b.ID)}">Xóa</button>` : ''}
          </td>
        </tr>`).join('') || '<tr><td colspan="6" class="empty-hint">Chưa có báo giá nào.</td></tr>'}</tbody></table>`;

    const btnNew = document.getElementById('btnNewBaoGia');
    if (btnNew) btnNew.addEventListener('click', async () => {
      try {
        const candRes = await apiGet('/api/khohang/baogia/candidates');
        openBaoGiaForm(candRes.data);
      } catch (err) { toast(err.message, 'error'); }
    });

    // v5.18 (muc 2.1.1, yeu cau "Bảng danh sách báo giá thêm chức năng xem, in"): dung LAI dung pattern
    // "Xem/In" da co san o module.khovai.js/module.phukien.js (Phieu nhap/xuat kho vai/phu kien) - 1 nut
    // mo modal xem chi tiet TREN MAN HINH, ben trong modal co them nut "In phieu" rieng (printHtml() dung
    // chung, khong phai xuat Excel) - xem openBaoGiaDetailModal()/printBaoGiaFromData() o duoi.
    themOTimTuDong(body);   // v9.05: ô tìm Tên báo giá / Tên NCC / Người tạo
    body.querySelectorAll('.act-view-baogia').forEach(btn => btn.addEventListener('click', () => openBaoGiaDetailModal(btn.dataset.id)));

    // v5.19 (muc 2.1, yeu cau "Tạo báo giá Aloha: thêm chức năng sửa"): lay CA chi tiet bao gia hien co
    // (header + items - de biet ma hang nao DA chon + %VAT dang dung) VA danh sach candidates VOI
    // excludeBaoGiaId=id (de cac ma hang DANG thuoc chinh bao gia nay van hien ra, chon san) - roi mo
    // LAI form Tao (openBaoGiaForm) nhung truyen them existingBaoGia de chuyen sang che do Sua (PUT).
    body.querySelectorAll('.act-edit-baogia').forEach(btn => btn.addEventListener('click', async () => {
      try {
        const [detailRes, candRes] = await Promise.all([
          apiGet('/api/khohang/baogia/' + btn.dataset.id),
          apiGet('/api/khohang/baogia/candidates?excludeBaoGiaId=' + btn.dataset.id)
        ]);
        openBaoGiaForm(candRes.data, detailRes.data);
      } catch (err) { toast(err.message, 'error'); }
    }));

    // Xoa bao gia -> cascade xoa cac dong chi tiet (BaoGiaAlohaChiTiet.BaoGiaAlohaID ON DELETE CASCADE)
    // -> cac ma hang do "duoc tra lai", co the chon lai o bao gia sau (dung y muc dich cua nut Xoa nay).
    body.querySelectorAll('.act-del-baogia').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm(`Xóa báo giá "${btn.dataset.ten}"? Các mã hàng trong báo giá này sẽ có thể được chọn lại ở báo giá khác.`)) return;
      try { await apiDelete('/api/khohang/baogia/' + btn.dataset.id); toast('Đã xóa báo giá.', 'success'); render(container, currentUser); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  /* v9.16: GỐC TÍNH là GIÁ BÁN của thẻ kho (backend trả về dưới tên GiaAloha, nay = h.GiaBan),
     và Giá bán là giá ĐÃ GỒM THUẾ. Nguyen 2026-11-04: "lấy cột giá bán đưa vào cột giá sau thuế,
     tự chia giá trước thuế" — chốt qua hỏi đáp ví dụ số: "Giá bán 100.000 (bỏ CK shop)":
       Sau VAT   = GiaAloha              (100.000)
       Trước VAT = GiaAloha ÷ (1+%VAT)   (92.593 với VAT 8%)
     CK shop 33% KHÔNG còn trong báo giá (bỏ cách tính v8.37).

     🔴 LỊCH SỬ BA LẦN ĐỔI CHIỀU — đừng tự ý "sửa lại cho giống" bản nào:
       v6.62 gốc Giá bán (đã gồm thuế)        → CHIA xuống
       v8.37 gốc giá sau CK shop (chưa thuế)  → NHÂN lên  (ví dụ 67.000/72.360)
       v9.16 gốc Giá bán (đã gồm thuế)        → CHIA xuống (ví dụ 100.000/92.593)
     Mỗi lần đều là yêu cầu tường minh của Nguyen kèm ví dụ số; muốn đổi tiếp phải có ví dụ số mới.
     PhanTramVAT lưu dạng PHÂN SỐ (0.08 = 8%) — khác Thẻ kho lưu 20 = 20%, đừng chép công thức qua lại.
     Dùng chung cho modal xem + bản in; cột Excel tính ở backend /baogia/:id/export — PHẢI KHỚP nhau. */
  function baoGiaSauVat(it) {
    const gia = it.GiaAloha != null ? Number(it.GiaAloha) : null;
    return gia;   // v9.16: Giá bán CHÍNH LÀ giá sau thuế
  }
  function baoGiaTruocVat(it) {
    const vat = Number(it.PhanTramVAT) || 0;
    const gia = it.GiaAloha != null ? Number(it.GiaAloha) : null;
    return gia != null ? gia / (1 + vat) : null;   // v9.16: CHIA ngược ra giá trước thuế
  }

  // v5.18 (muc 2.1.1): modal "Xem" 1 bao gia - header (Ten bao gia/Ngay tao/Ten Cty SX-NK/Ma+Ten NCC/Ghi
  // chu, dung CHUNG cho ca bao gia - xem chu thich merge o backend/routes/khohang.js) + bang cac ma hang
  // (KHONG lam lai toan bo 28 cot cua file Excel xuat - chi cac cot co du lieu that, du de doi chieu
  // nhanh tren man hinh truoc khi quyet dinh Xuat Excel/In).
  async function openBaoGiaDetailModal(id) {
    const res = await apiGet('/api/khohang/baogia/' + id);
    const { header, items } = res.data;
    function itemsTableHtml() {
      return `<table><thead><tr><th>Mã hàng</th><th>Tên hàng</th><th>Mã Barcode</th><th>Giá trước VAT</th><th>% VAT</th><th>Sau VAT</th><th>Số mầu</th><th>Số cái/1 ri</th></tr></thead>
        <tbody>${items.map(it => `<tr>
          ${/* v7.54: tên trên báo giá = tenBaoGia() (Tên viết hóa đơn, lùi về Tên hàng). */''}
          <td>${escapeHtml(it.MaHang)}</td><td>${escapeHtml(tenBaoGia(it))}</td><td>${escapeHtml(it.MaBarcode || '')}</td>
          ${/* v6.62: cột "Giá trước VAT" = giá bán CHIA cho (1+VAT), không phải chính giá bán. */''}
          <td>${baoGiaTruocVat(it) != null ? fmtNumber(Math.round(baoGiaTruocVat(it))) : ''}</td><td>${it.PhanTramVAT != null ? fmtNumber(Number(it.PhanTramVAT) * 100) + '%' : ''}</td>
          <td>${baoGiaSauVat(it) != null ? fmtNumber(Math.round(baoGiaSauVat(it))) : ''}</td>
          <td>${it.SoMau}</td><td>${fmtNumber(it.LoaiRi)}</td>
        </tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Báo giá chưa có mã hàng nào.</td></tr>'}</tbody></table>`;
    }
    const modal = openModal(`
      <h3>Báo giá Aloha — ${escapeHtml(header.TenBaoGia || '(không tên)')}</h3>
      <p class="p-meta"><b>Ngày tạo:</b> ${fmtDate(header.NgayTao)} &nbsp; <b>Người tạo:</b> ${escapeHtml(header.NguoiTao || '')}</p>
      <p class="p-meta"><b>Tên Công ty SX/NK:</b> ${escapeHtml(header.TenCongTySanXuatNhapKhau || '')} &nbsp; <b>Mã NCC:</b> ${escapeHtml(header.MaNCC || '')} &nbsp; <b>Tên NCC:</b> ${escapeHtml(header.TenNCC || '')}</p>
      ${header.GhiChu ? `<p class="p-meta"><b>Ghi chú:</b> ${escapeHtml(header.GhiChu)}</p>` : ''}
      ${itemsTableHtml()}
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnCloseBaoGiaView">Đóng</button>
        <a class="btn secondary" href="/api/khohang/baogia/${header.ID}/export">⬇️ Xuất Excel</a>
        <button type="button" class="btn" id="btnPrintBaoGiaView">🖨️ In</button>
      </div>`);
    modal.querySelector('#btnCloseBaoGiaView').addEventListener('click', closeModal);
    modal.querySelector('#btnPrintBaoGiaView').addEventListener('click', () => printBaoGiaFromData(header, items));
  }

  // v5.18 (muc 2.1.1): ban in nhanh (khong phai file Excel dung template - xem "Xuất Excel" rieng) - dung
  // chung printHtml() (xem common.js, cung ho tro in Phieu nhap/xuat kho vai/phu kien) danh cho truong
  // hop can 1 ban giay/PDF nhanh de doi chieu, khong can mo Excel.
  function printBaoGiaFromData(header, items) {
    printHtml('Báo giá Aloha — ' + (header.TenBaoGia || ('#' + header.ID)), `
      <h2>DANH SÁCH CÁC MẶT HÀNG MỞ MÃ MỚI</h2>
      <p class="p-meta">${fmtNgayThangNam(header.NgayTao)}</p>
      <p class="p-meta"><b>Tên Công ty SX/NK:</b> ${escapeHtml(header.TenCongTySanXuatNhapKhau || '')}</p>
      <p class="p-meta"><b>Mã NCC:</b> ${escapeHtml(header.MaNCC || '')} &nbsp; <b>Tên NCC:</b> ${escapeHtml(header.TenNCC || '')}</p>
      ${header.GhiChu ? `<p class="p-meta"><b>Ghi chú:</b> ${escapeHtml(header.GhiChu)}</p>` : ''}
      <table><thead><tr><th>STT</th><th>Mã hàng</th><th>Tên hàng</th><th>Mã Barcode</th><th>Giá trước VAT</th><th>% VAT</th><th>Sau VAT</th><th>Số mầu</th><th>Số cái/1 ri</th></tr></thead>
      <tbody>${items.map((it, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(it.MaHang)}</td><td>${escapeHtml(tenBaoGia(it))}</td><td>${escapeHtml(it.MaBarcode || '')}</td>
        ${/* v6.62: xem ghi chú ở baoGiaTruocVat(). */''}
        <td>${baoGiaTruocVat(it) != null ? fmtNumber(Math.round(baoGiaTruocVat(it))) : ''}</td><td>${it.PhanTramVAT != null ? fmtNumber(Number(it.PhanTramVAT) * 100) + '%' : ''}</td>
        <td>${baoGiaSauVat(it) != null ? fmtNumber(Math.round(baoGiaSauVat(it))) : ''}</td><td>${it.SoMau}</td><td>${fmtNumber(it.LoaiRi)}</td></tr>`).join('')}</tbody></table>
      <div class="p-sign"><div><div class="line">Người đề nghị</div></div></div>`);
  }

  // v5.19 (muc 2.1): them tham so tuy chon prefill (đã chọn san - dung khi Sua, tu items cua bao gia
  // dang sua) - checkbox mac dinh CHECKED va %VAT lay tu du lieu cu thay vi mac dinh 8/disabled.
  /* v7.54: TÊN dùng cho báo giá = TÊN VIẾT HÓA ĐƠN của mã hàng (v7.46), lùi về Tên hàng nếu chưa
     khai. Báo giá gửi ra ngoài phải ghi tên thương mại, không ghi tên nội bộ (tên nội bộ thường kèm
     cả mã hàng). MỘT hàm để form chọn mã, bảng chi tiết và bản in không ghi ba tên khác nhau. */
  function tenBaoGia(c) {
    return String((c && (c.TenHoaDon || c.TenHang)) || '').trim();
  }
  /* v7.55: dựng <option> cho ô lọc TỪ CHÍNH danh sách mã đang có (không lấy toàn bộ danh mục) — chọn
     một giá trị là chắc chắn còn mã. Bỏ trùng, bỏ rỗng, xếp theo tiếng Việt. */
  function optLoc(ds, truong) {
    const gt = [...new Set((ds || []).map(x => String(x[truong] || '').trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'vi'));
    return gt.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
  }
  function candRowHtml(c, prefill) {
    /* v9.16: GiaAloha = GIÁ BÁN của thẻ kho (xem SQL_GIA_ALOHA trong khohang.js) và là giá SAU
       thuế trên báo giá — nhãn nói rõ để không ai tưởng còn là giá sau CK của v8.37. */
    const gia = c.GiaAloha != null
      ? `<span style="color:#5f6368;" title="Giá bán của thẻ kho — là giá SAU thuế trên báo giá; giá trước thuế = chia (1+VAT)">(giá bán: ${fmtNumber(c.GiaAloha)}đ)</span>`
      : '<span style="color:#c0392b;">(chưa có Giá bán)</span>';
    const checked = !!prefill;
    const vatValue = prefill && prefill.PhanTramVAT != null ? Math.round(Number(prefill.PhanTramVAT) * 10000) / 100 : 8;
    /* v7.54: hiện TỒN KHO ngay cạnh mã — người lập báo giá không phải sang màn Thẻ kho tra lại.
       Backend đã CHỈ trả mã còn tồn, nên ô này luôn > 0; hiện số để biết còn NHIỀU hay chỉ vài cái. */
    const ton = `<span style="white-space:nowrap;color:#137333;font-weight:600;">tồn ${fmtNumber(c.TongTon)} ${escapeHtml(c.DonViCoBan || 'Cái')}</span>`;
    const ten = tenBaoGia(c);
    /* v7.55: mang DANH MUC + LOAI HANG theo dong de loc — dat vao data-* chu khong doc lai tu mang
       `candidates` luc loc: dong da dung ra HTML roi, doc tu DOM la mot nguon su that duy nhat. */
    return `<label class="bg-cand-row" data-search="${escapeHtml((c.MaHang + ' ' + ten + ' ' + (c.TenHang || '')).toLowerCase())}" data-dm="${escapeHtml(c.TenTheKho || '')}" data-loai="${escapeHtml(c.TenNhom || '')}" style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid #eee;">
      <input type="checkbox" class="bg-chk" value="${c.MaHangID}" ${checked ? 'checked' : ''}>
      <span style="flex:1;">${escapeHtml(c.MaHang)} — ${escapeHtml(ten)} ${gia} ${ton}</span>
      <span style="white-space:nowrap;">VAT % <input type="number" class="bg-vat" value="${vatValue}" min="0" max="100" step="0.01" style="width:70px;" ${checked ? '' : 'disabled'}></span>
    </label>`;
  }

  // Form tao/sua 1 bao gia (muc 1.2.1 + v5.19 muc 2.1): header (Ten cong ty SX/NK, Ma NCC, Ten NCC -
  // dung CHUNG cho toan bo bao gia, xem chu thich merge o backend/routes/khohang.js) + danh sach chon
  // mã hang. "candidates" khi Sua PHAI duoc goi kem excludeBaoGiaId (xem act-edit-baogia o tren) de cac
  // ma hang dang thuoc CHINH bao gia nay van hien ra (chon san) thay vi bi "an" nham nhu da o bao gia
  // khac. "existingBaoGia" (tuy chon) = { header, items } cua bao gia dang sua -> chuyen form sang che
  // do Sua (tieu de + nut + goi PUT thay vi POST), prefill header + cac dong da chon.
  function openBaoGiaForm(candidates, existingBaoGia) {
    const isEdit = !!existingBaoGia;
    const header = isEdit ? existingBaoGia.header : null;
    const existingItemsByMaHangId = isEdit ? new Map(existingBaoGia.items.map(it => [String(it.MaHangID), it])) : new Map();
    const html = `
      <h3>${isEdit ? 'Sửa báo giá Aloha' : 'Tạo báo giá Aloha mới'}</h3>
      <form id="bgForm">
        <div class="form-grid">
          <div class="form-row"><label>Tên báo giá</label><input name="tenBaoGia" placeholder="VD: Báo giá đợt 1 - Tháng 7/2026" autocomplete="off" value="${escapeHtml((header && header.TenBaoGia) || '')}"></div>
          <div class="form-row"><label>Tên Công ty Sản Xuất/ Nhập Khẩu</label><input name="tenCongTySanXuatNhapKhau" autocomplete="off" value="${escapeHtml((header && header.TenCongTySanXuatNhapKhau) || '')}"></div>
          <div class="form-row"><label>Mã NCC</label><input name="maNCC" autocomplete="off" value="${escapeHtml((header && header.MaNCC) || '')}"></div>
          <div class="form-row"><label>Tên NCC</label><input name="tenNCC" autocomplete="off" value="${escapeHtml((header && header.TenNCC) || '')}"></div>
          <div class="form-row" style="grid-column:1/-1;"><label>Ghi chú</label><input name="ghiChu" autocomplete="off" value="${escapeHtml((header && header.GhiChu) || '')}"></div>
        </div>
        <hr>
        <div class="form-row">
          <label>Chọn mã hàng (${candidates.length} mã hàng có thể báo giá — chỉ mã CÒN TỒN)</label>
          <input type="text" id="bgSearch" placeholder="Tìm theo mã hàng hoặc tên hàng..." autocomplete="off" style="margin-bottom:8px;">
        </div>
        ${/* v7.55: LỌC theo Danh mục thẻ kho + Loại hàng. Danh sách chọn dựng TỪ CHÍNH các mã đang có
             trong danh sách (không lấy toàn bộ danh mục) — chọn một giá trị là chắc chắn còn mã, không
             bao giờ lọc ra bảng rỗng. Lọc ở phía giao diện như ô tìm kiếm sẵn có, không gọi lại API. */''}
        <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div class="form-row" style="margin-bottom:0;"><label>Danh mục thẻ kho</label>
            <select id="bgLocDM"><option value="">-- Tất cả danh mục --</option>${optLoc(candidates, 'TenTheKho')}</select></div>
          <div class="form-row" style="margin-bottom:0;"><label>Loại hàng</label>
            <select id="bgLocLoai"><option value="">-- Tất cả loại hàng --</option>${optLoc(candidates, 'TenNhom')}</select></div>
        </div>
        ${/* v9.16 — Nguyen: "thêm chức năng chọn tất cả khi tạo báo giá". Tác động CHỈ các dòng
             ĐANG HIỆN sau bộ lọc (cùng luật với cmChonHet của màn Chuyển danh mục v8.24 — lọc còn
             3 mã mà tích cả 800 mã là tai nạn). type="button" BẮT BUỘC: nút trần trong <form> mặc
             định là submit, bấm "chọn tất cả" mà lưu luôn báo giá là hỏng. Kèm nút bỏ chọn — tích
             nhầm hàng trăm mã mà phải bỏ tay từng ô thì coi như không có tính năng. */''}
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
          <button type="button" class="btn small secondary" id="bgChonHet">☑️ Chọn tất cả (dòng đang hiện)</button>
          <button type="button" class="btn small secondary" id="bgBoChonHet">☐ Bỏ chọn (dòng đang hiện)</button>
        </div>
        <div class="empty-hint" id="bgDemHien" style="margin-bottom:6px;"></div>
        <div id="bgCandList" style="max-height:320px;overflow:auto;border:1px solid #dcdfe3;border-radius:4px;">
          ${candidates.map(c => candRowHtml(c, existingItemsByMaHangId.get(String(c.MaHangID)))).join('') || '<div class="empty-hint" style="padding:10px;">Không còn mã hàng nào để báo giá — tất cả đã có trong báo giá khác.</div>'}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancelBg">Hủy</button>
          <button type="submit" class="btn" ${candidates.length ? '' : 'disabled'}>${isEdit ? 'Lưu thay đổi' : 'Lưu báo giá'}</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancelBg').addEventListener('click', closeModal);

    modal.querySelectorAll('.bg-chk').forEach(chk => chk.addEventListener('change', () => {
      chk.closest('.bg-cand-row').querySelector('.bg-vat').disabled = !chk.checked;
    }));

    /* v7.55: BA bộ lọc (tìm chữ + danh mục + loại hàng) cùng chạy qua MỘT hàm — ba handler riêng thì
       chọn danh mục xong gõ tìm là mất luôn bộ lọc danh mục (mỗi handler tự đặt display của mọi dòng).
       Hiện luôn số dòng đang thấy: lọc ra 0 dòng mà bảng trống trơn thì người dùng tưởng hỏng. */
    const searchInput = modal.querySelector('#bgSearch');
    const selDM = modal.querySelector('#bgLocDM');
    const selLoai = modal.querySelector('#bgLocLoai');
    const oDem = modal.querySelector('#bgDemHien');
    function apDungLoc() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const dm = selDM ? selDM.value : '';
      const loai = selLoai ? selLoai.value : '';
      let hien = 0, chonMaAn = 0;
      modal.querySelectorAll('.bg-cand-row').forEach(row => {
        const khop = (!q || row.dataset.search.includes(q))
          && (!dm || row.dataset.dm === dm)
          && (!loai || row.dataset.loai === loai);
        row.style.display = khop ? 'flex' : 'none';
        if (khop) hien++;
        else if (row.querySelector('.bg-chk').checked) chonMaAn++;
      });
      if (!oDem) return;
      /* ⚠️ Dòng bị ẩn VẪN được lưu nếu đang tích (submit đọc .bg-chk:checked trên cả bảng) — nói rõ,
         không thì người dùng lọc lại rồi bấm Lưu và không hiểu vì sao báo giá có mã mình không thấy. */
      oDem.innerHTML = `Đang hiện <b>${hien}</b> mã`
        + (chonMaAn ? ` · <b style="color:#e65100;">${chonMaAn} mã đã tích đang bị ẩn bởi bộ lọc — vẫn được lưu</b>` : '');
    }
    if (searchInput) searchInput.addEventListener('input', apDungLoc);
    if (selDM) selDM.addEventListener('change', apDungLoc);
    if (selLoai) selLoai.addEventListener('change', apDungLoc);
    modal.querySelectorAll('.bg-chk').forEach(chk => chk.addEventListener('change', apDungLoc));
    apDungLoc();

    /* v9.16: chọn/bỏ chọn hàng loạt — CHỈ dòng đang hiện (tôn trọng cả ba bộ lọc). Phải tự bật/tắt
       ô %VAT theo đúng luật của handler từng ô (ô VAT chỉ sửa được khi dòng đã tích); gọi lại
       apDungLoc() để dòng đếm "đã tích đang bị ẩn" cập nhật. Giá trị %VAT của từng dòng GIỮ NGUYÊN
       (mặc định 8 hoặc số đã nhập) — chọn tất cả không được xóa số người dùng đã gõ. */
    function datChonDongDangHien(chon) {
      modal.querySelectorAll('.bg-cand-row').forEach(row => {
        if (row.style.display === 'none') return;
        row.querySelector('.bg-chk').checked = chon;
        row.querySelector('.bg-vat').disabled = !chon;
      });
      apDungLoc();
    }
    modal.querySelector('#bgChonHet').addEventListener('click', () => datChonDongDangHien(true));
    modal.querySelector('#bgBoChonHet').addEventListener('click', () => datChonDongDangHien(false));

    modal.querySelector('#bgForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const items = Array.from(modal.querySelectorAll('.bg-chk:checked')).map(chk => ({
        maHangId: chk.value,
        // Nhap % (VD 8) tren giao dien -> luu duoi dang phan so (0.08) khop PhanTramVAT DECIMAL(5,4).
        phanTramVAT: (Number(chk.closest('.bg-cand-row').querySelector('.bg-vat').value) || 0) / 100
      }));
      if (!items.length) { toast('Chưa chọn mã hàng nào.', 'error'); return; }
      const payload = {
        tenBaoGia: fd.get('tenBaoGia') || null,
        tenCongTySanXuatNhapKhau: fd.get('tenCongTySanXuatNhapKhau') || 'Công ty TNHH thời trang MOYN',
        maNCC: fd.get('maNCC') || null,
        tenNCC: fd.get('tenNCC') || 'Công ty TNHH thời trang MOYN',
        ghiChu: fd.get('ghiChu') || 'Công ty TNHH thời trang MOYN',
        items
      };
      const submitBtn = modal.querySelector('button[type="submit"]');
      submitBtn.disabled = true; submitBtn.textContent = 'Đang lưu...';
      try {
        if (isEdit) await apiPut('/api/khohang/baogia/' + header.ID, payload);
        else await apiPost('/api/khohang/baogia', payload);
        closeModal(); toast('Đã lưu báo giá.', 'success'); render(container, currentUser);
      } catch (err) {
        toast(err.message, 'error');
        submitBtn.disabled = false; submitBtn.textContent = isEdit ? 'Lưu thay đổi' : 'Lưu báo giá';
      }
    });
  }

  /* ================================================================================================
     v6.23 — PHIẾU BÁN HÀNG (= "PHIẾU XUẤT KHO KIÊM BIÊN BẢN BÀN GIAO" theo mẫu Word của công ty)
     ------------------------------------------------------------------------------------------------
     Đây là chứng từ DUY NHẤT trừ tồn thành phẩm (từ v6.23 đơn khách đặt chỉ GIỮ hàng).
     Công thức đúng thứ tự mẫu Word:
       dòng:  Giá bán = Giá bán lẻ − Giá bán lẻ × %CK shop     ·  Thành tiền = Giá bán × SL
       phiếu: Tổng cộng → CK NPP (%×tổng) → Tổng tiền TT → VAT (%×TT) → Tổng tiền sau VAT
     v6.27: giá là giá 1 ĐƠN VỊ TÍNH CHÍNH của mã hàng (Cái hoặc Bộ). slSangCai()/SoLuongCai quy về
     đúng đơn vị đó nên PHÉP TÍNH KHÔNG ĐỔI — chỉ đổi cái NHÃN hiện ra trên form và bản in (xem dvGoc()).
     Mã quản theo 'Ri' (đơn vị GỘP) thì SoLuongCai vẫn là số cái, nên nhãn vẫn là "Cái".
     ================================================================================================ */
  let bhTyLe = { shop: 33, npp: 17, vat: 0 };
  /* v6.31: DANH MUC ĐƠN VỊ TÍNH là nguồn duy nhất cho mọi ô chọn đơn vị (Danh mục → Đơn vị tính).
     Tải 1 lần mỗi phiên; lỗi thì để rỗng — optDonVi() vẫn giữ giá trị đang lưu nên form không vỡ. */
  let dsDonViTinh = [];
  async function taiDonViTinh() {
    if (dsDonViTinh.length) return dsDonViTinh;
    try { dsDonViTinh = (await apiGet('/api/danhmuc/donvitinh')).data || []; }
    catch (e) {
      dsDonViTinh = [];
      /* v6.31: KHONG nuot loi. Khong co quyen xem Danh muc -> o don vi chi con dung gia tri dang luu,
         nguoi dung khong doi duoc ma khong hieu tai sao. Bao ro mot lan. */
      toast('Không tải được Danh mục đơn vị tính (' + e.message + ') — ô đơn vị chỉ hiện giá trị đang lưu. Cần quyền xem phân hệ Danh mục.', 'info');
    }
    return dsDonViTinh;
  }

  /* ================================================================================================
     v7.59 — HÀNG MẪU Ở KHÁCH
     ------------------------------------------------------------------------------------------------
     Trả lời đúng một câu: "mẫu nào đang ở khách nào, gửi bao lâu rồi, còn bao nhiêu chưa trả".
     KHÔNG có luồng chứng từ riêng: hàng mẫu đi bằng CHÍNH phiếu bán hàng (tích ô "Gửi mẫu"), trả về
     bằng CHÍNH phiếu nhập lại. Tab này chỉ ĐỌC — không tạo/sửa/xóa gì.
     Số liệu lấy từ /api/banhang/hangmau, dùng chung công thức với ô "còn trả được" ở Phiếu nhập lại
     (backend: utils/dongDaBanChoKhach.js) nên hai màn không thể ra hai con số.
     ================================================================================================ */
  let hmLoc = { tenKhach: '', maHang: '', tatCa: false };
  async function renderHangMau(perm) {
    const body = document.getElementById('khBody');
    body.innerHTML = '<div class="empty-hint">Đang tải...</div>';
    let rows = [], coCot = true;
    try {
      const p = new URLSearchParams();
      if (hmLoc.tenKhach) p.set('tenKhach', hmLoc.tenKhach);
      if (hmLoc.tatCa) p.set('tatCa', '1');
      const r = await apiGet('/api/banhang/hangmau' + (p.toString() ? '?' + p.toString() : ''));
      rows = r.data || [];
      coCot = r.coCot !== false;
    } catch (e) {
      body.innerHTML = `<div class="empty-hint">Không tải được: ${escapeHtml(e.message)}</div>`;
      return;
    }
    /* v9.05 — BỎ TIỀN LỌC Ở ĐÂY. Việc lọc nay do wireTableSearch(body, 'hmMa') lo trọn (bỏ dấu,
       tách từ, mọi cột). Giữ lại tiền lọc là HAI LUẬT KHÁC NHAU trên cùng một ô: lọc trước thì
       có dấu, chỉ 2 cột, so nguyên chuỗi. Gõ "ao thun" rồi đổi ô Khách là vẽ lại qua tiền lọc và
       ra "không có hàng mẫu nào" dù có dòng khớp — và dòng TỔNG cũng cộng trên tập đã bị cắt. */
    const ds = rows;
    const dsKhach = [...new Set(rows.map(r => String(r.TenKhach || '').trim()).filter(Boolean))].sort();
    const tong = ds.reduce((a, r) => ({
      gui: a.gui + Number(r.SoLuongCai || 0), tra: a.tra + Number(r.DaTraCai || 0),
      chot: a.chot + Number(r.MauDaChotCai || 0),   // v9.08
      con: a.con + Number(r.ConOKhachCai || 0)
    }), { gui: 0, tra: 0, chot: 0, con: 0 });

    body.innerHTML = `
      ${!coCot ? '<div class="empty-hint" style="text-align:left;color:#a8071a;">Chưa chạy <b>migration_v693</b> — chưa có cột đánh dấu hàng mẫu nên bảng này còn trống. Chạy migration rồi Ctrl+F5.</div>' : ''}
      <p class="empty-hint" style="text-align:left;padding:0 0 8px;">Hàng mẫu đi bằng <b>chính phiếu bán hàng</b> (tích ô “Gửi mẫu / cho khách mượn” ở đầu phiếu) — vẫn trừ tồn, vẫn ghi công nợ. Khách trả thì lập <b>Phiếu nhập lại</b> để hoàn tồn và <b>trừ công nợ</b>; <b>không dùng Phiếu nhập kho</b> vì phiếu đó không chạm tới công nợ khách.</p>
      <div class="toolbar" style="flex-wrap:wrap;gap:8px;">
        <label>Khách: <select id="hmKhach"><option value="">— tất cả —</option>${dsKhach.map(k => `<option value="${escapeHtml(k)}" ${k === hmLoc.tenKhach ? 'selected' : ''}>${escapeHtml(k)}</option>`).join('')}</select></label>
        <label>Mã hàng: <input id="hmMa" value="${escapeHtml(hmLoc.maHang)}" placeholder="gõ mã hoặc tên hàng" style="width:170px;"></label>
        <label style="display:flex;align-items:center;gap:4px;"><input type="checkbox" id="hmTatCa" ${hmLoc.tatCa ? 'checked' : ''} style="width:auto;margin:0;"> Hiện cả mẫu đã trả xong / đã chốt bán</label>
        <button class="btn small secondary" id="hmXuat">⬇️ Xuất Excel</button>
        <span class="empty-hint" style="padding:0;margin-left:auto;">Còn ở khách: <b style="color:#c0392b;">${fmtNumber(tong.con)}</b> · đã gửi ${fmtNumber(tong.gui)} · đã trả ${fmtNumber(tong.tra)} · khách mua luôn ${fmtNumber(tong.chot)}</span>
      </div>
      ${/* v9.08: + cột "Khách mua luôn" và cột Thao tác. Cột Thao tác gắn data-notim — chữ trên nút
           giống hệt mọi dòng, để lọt vào chuỗi tìm là gõ "mua" ra nguyên bảng (luật v9.05). */''}
      <table><thead><tr>
        <th>Ngày gửi</th><th>Số phiếu</th><th>Khách hàng</th><th>Mã hàng</th><th>Tên hàng</th><th>Màu</th>
        <th>SL gửi</th><th>Đã trả</th><th>Khách mua luôn</th><th>Còn ở khách</th><th>ĐVT</th><th>Số ngày mượn</th>
        ${perm.canEdit ? '<th style="width:130px">Thao tác</th>' : ''}
      </tr></thead><tbody>
        ${ds.map(r => {
          const con = Number(r.ConOKhachCai || 0);
          const ngay = Number(r.SoNgayMuon || 0);
          const chot = Number(r.MauDaChotCai || 0);
          const daTra = Number(r.DaTraCai || 0);
          const toiDa = Math.max(0, Number(r.SoLuongCai || 0) - daTra);   // chốt + đã trả <= đã gửi
          return `<tr ${con <= 0 ? 'style="background:#f6ffed;color:#5f6368;"' : ''}>
            <td>${fmtDate(r.NgayBan)}</td>
            <td><a href="javascript:void(0)" class="hm-xem" data-id="${r.PhieuBHID}"><b>${escapeHtml(r.SoPhieu || '')}</b></a></td>
            <td>${escapeHtml(r.TenKhach || '')}</td>
            <td><b>${escapeHtml(r.MaHang || '')}</b></td>
            <td>${escapeHtml(r.TenHang || '')}</td>
            <td>${escapeHtml(r.TenMau || '')}</td>
            <td style="text-align:right;">${fmtNumber(r.SoLuongCai)}</td>
            <td style="text-align:right;">${fmtNumber(daTra)}</td>
            <td style="text-align:right;">${chot > 0
              ? `<b style="color:#137333;">${fmtNumber(chot)}</b>${r.MauChotNgay ? `<div style="font-size:11px;color:#5f6368;">${fmtDate(r.MauChotNgay)}</div>` : ''}${r.MauChotGhiChu ? `<div style="font-size:11px;color:#5f6368;" title="${escapeHtml(r.MauChotGhiChu)}">${escapeHtml(String(r.MauChotGhiChu).slice(0, 24))}</div>` : ''}`
              : ''}</td>
            <td style="text-align:right;"><b ${con > 0 ? 'style="color:#c0392b;"' : ''}>${fmtNumber(con)}</b></td>
            <td>${escapeHtml(r.DonViCoBan || 'Cái')}</td>
            <td style="text-align:right;">${con > 0 ? fmtNumber(ngay)
              : (chot > 0 ? '<span class="badge" style="background:#e6f4ea;color:#137333;border:1px solid #ceead6;">khách mua luôn</span>'
                          : '<span class="badge success">đã trả đủ</span>')}</td>
            ${perm.canEdit ? `<td data-notim>${toiDa > 0
              ? `<button type="button" class="btn small secondary hm-chot" data-id="${r.PhieuBHChiTietID}" data-chot="${chot}" data-toida="${toiDa}" data-gc="${escapeHtml(r.MauChotGhiChu || '')}" data-ma="${escapeHtml((r.MaHang || '') + (r.TenMau ? ' - ' + r.TenMau : ''))}" title="Khách giữ luôn, không trả về — ghi nhận để dòng này rời sổ. Tiền và tồn KHÔNG đổi.">🛒 Khách mua luôn</button>`
              : '<span class="empty-hint" style="padding:0;">—</span>'}</td>` : ''}
          </tr>`;
        }).join('') || `<tr><td colspan="${perm.canEdit ? 13 : 12}" class="empty-hint">${coCot ? 'Không có hàng mẫu nào đang ở khách.' : 'Chưa chạy migration_v693.'}</td></tr>`}
      </tbody>
      ${ds.length ? `<tfoot><tr data-tong style="font-weight:bold;">
        <td colspan="6" style="text-align:right;">TỔNG CỘNG</td>
        <td style="text-align:right;">${fmtNumber(tong.gui)}</td>
        <td style="text-align:right;">${fmtNumber(tong.tra)}</td>
        <td style="text-align:right;color:#137333;">${fmtNumber(tong.chot)}</td>
        <td style="text-align:right;color:#c0392b;">${fmtNumber(tong.con)}</td>
        <td colspan="${perm.canEdit ? 3 : 2}"></td></tr></tfoot>` : ''}
      </table>`;
    /* v9.05 — SỬA LỖI CŨ: ở đây vốn gọi wireTableSearch(body) KHÔNG tham số, tức đi tìm ô
       dmSearchBox — màn này không có ô đó, nên lời gọi CHẾT TỪ ĐẦU, không ai biết. Ô tìm thật
       của màn là hmMa, trước lọc bằng tay theo textContent: phân biệt dấu, không tách từ, và
       tính cả chữ trên nút vào chuỗi tìm. Nay trỏ wireTableSearch vào đúng ô đó để dùng chung
       một luật với toàn hệ thống. */
    wireTableSearch(body, 'hmMa');
    /* v9.08: bảng vẽ lại (đổi khách / bấm chốt) thì ô tìm GIỮ NGUYÊN chữ đang gõ nhưng
       wireTableSearch chỉ gắn listener, không lọc lần đầu ⇒ chữ còn đó mà bảng hiện đủ dòng,
       người dùng tưởng ô tìm hỏng. Bắn một sự kiện input để nó lọc lại ngay. */
    if (hmLoc.maHang) { const o0 = body.querySelector('#hmMa'); if (o0) o0.dispatchEvent(new Event('input')); }
    const veLai = () => renderHangMau(perm).catch(err => toast(err.message, 'error'));
    body.querySelector('#hmKhach').addEventListener('change', (e) => { hmLoc.tenKhach = e.target.value; veLai(); });
    body.querySelector('#hmTatCa').addEventListener('change', (e) => { hmLoc.tatCa = e.target.checked; veLai(); });
    /* Chỉ GHI LẠI giá trị để lần vẽ lại còn giữ chữ đang gõ — việc ẩn/hiện dòng đã do
       wireTableSearch ở trên lo. Đừng lọc thêm lần nữa ở đây, hai bộ lọc tranh nhau cùng một
       thuộc tính style.display là màn hình nhấp nháy và sai kết quả. */
    const oMa = body.querySelector('#hmMa');
    oMa.addEventListener('input', () => { hmLoc.maHang = oMa.value; });
    body.querySelectorAll('.hm-xem').forEach(a =>
      a.addEventListener('click', () => xemPhieuBanHang(a.dataset.id, perm).catch(err => toast(err.message, 'error'))));
    /* ================================================================================================
       v9.08 — 🛒 KHÁCH MUA LUÔN. Chỉ ghi một con số trạng thái để dòng rời sổ; KHÔNG lập phiếu,
       KHÔNG đụng tiền/tồn (phiếu gửi mẫu vốn đã trừ tồn + ghi công nợ đủ giá ngay lúc lập).
       Gửi SỐ TUYỆT ĐỐI nên sửa lại được, gõ 0 là bỏ đánh dấu. */
    body.querySelectorAll('.hm-chot').forEach(b => b.addEventListener('click', async () => {
      const dangChot = Number(b.dataset.chot) || 0;
      const toiDa = Number(b.dataset.toida) || 0;
      const g = prompt(
        `KHÁCH MUA LUÔN — ${b.dataset.ma}\n\n`
        + `Nhập số lượng khách giữ luôn, theo ĐVT ở cột ĐVT (tối đa ${toiDa}; gõ 0 để bỏ đánh dấu).\n\n`
        + `Lưu ý: tiền và tồn kho KHÔNG đổi — phiếu gửi mẫu vốn đã trừ tồn và ghi công nợ đủ giá.\n`
        + `Việc này chỉ cho dòng rời khỏi sổ "đang ở khách", và dòng đã chốt sẽ KHÔNG trả lại được nữa.`,
        String(dangChot > 0 ? dangChot : toiDa));
      if (g === null) return;                      // bấm Hủy
      const soCai = Math.round(Number(String(g).trim().replace(',', '.')) || 0);
      if (!isFinite(soCai) || soCai < 0) return toast('Số lượng không hợp lệ.', 'error');
      if (soCai > toiDa) return toast(`Tối đa chốt được ${toiDa} (phần còn lại đã được khách trả về).`, 'error');
      /* Mồi sẵn ghi chú ĐANG CÓ — không thì sửa số lượng (5→3) là bấm OK một cái xóa trắng ghi chú
         cũ, im lặng (rà chéo v9.08 bắt được). */
      const ghiChu = soCai > 0 ? (prompt('Ghi chú (tùy chọn) — ví dụ: khách chốt qua Zalo 27/10, NV Hà:', b.dataset.gc || '') || '') : '';
      b.disabled = true;
      try {
        const kq = await apiPut('/api/banhang/hangmau/chot/' + b.dataset.id, { soCai, ghiChu });
        toast(kq.message || 'Đã ghi nhận.', 'success', 8000);
        veLai();
      } catch (err) { toast(err.message, 'error', 8000); }
      finally { b.disabled = false; }
    }));
    const bx = body.querySelector('#hmXuat');
    bx.addEventListener('click', async () => {
      const p = new URLSearchParams();
      if (hmLoc.tenKhach) p.set('tenKhach', hmLoc.tenKhach);
      if (hmLoc.tatCa) p.set('tatCa', '1');
      const nhanCu = bx.textContent;
      bx.textContent = 'Đang xuất...';
      /* Chữ ký thật: taiFileXlsx(btn, url, tenDuPhong, nhanLoi) — hàm tự bật/tắt nút và tự toast lỗi. */
      await taiFileXlsx(bx, '/api/banhang/hangmau/export' + (p.toString() ? '?' + p.toString() : ''),
        'Hang_mau_o_khach_', 'Không xuất được Excel: ');
      bx.textContent = nhanCu;
    });
  }

  /* ================================================================================================
     v9.04 — "CÓ QUYỀN SỬA MÀ KHÔNG SỬA ĐƯỢC" (Nguyen báo 2026-10-26, ví dụ PX26609)

     Backend chặn CẢ Sửa LẪN Hủy khi phiếu đã có PHIẾU THU gắn vào (banhang.js: PUT /phieu/:id và
     PUT /phieu/:id/huy, cùng một câu thông báo rõ ràng). Nhưng màn danh sách trước đây chỉ ẩn LUÔN
     nút Sửa, còn nút Hủy vẫn hiện — nên người dùng thấy mình có quyền, có nút Hủy, mà nút Sửa biến
     mất KHÔNG MỘT LỜI GIẢI THÍCH. Đúng loại lỗi "bấm nút không có gì xảy ra" của dự án, chỉ tệ hơn:
     còn chẳng có nút để bấm.

     Từ v9.04: nút vẫn hiện, ở trạng thái KHÓA, bấm vào thì nói rõ lý do + liệt kê phiếu thu nào đang
     chặn + chỉ đường xử lý.

     ⚠️ Điều kiện phải là "lớn hơn 0" cho KHỚP ĐÚNG backend (so(daThu) > 0). Bản cũ viết
     !Number(r.DaThu) nên còn khóa oan phiếu có tổng thu ÂM (phiếu thu điều chỉnh, hoàn tiền) —
     backend lại cho sửa. KHÔNG dùng dấu nháy ngược trong comment: file này đầy template literal,
     đặt nhầm chỗ là đóng chuỗi sớm và sập máy chạy thật (đã trả giá ở v7.98 và v8.73). */
  const bhBiKhoa = (r) => Number(r.DaThu) > 0;
  const btnKhoaHtml = (r, viec) => `<button class="btn small secondary act-khoa" data-id="${r.PhieuBHID}"
      data-viec="${escapeHtml(viec)}" data-dathu="${Number(r.DaThu) || 0}"
      style="opacity:.55;border-style:dashed;"
      title="Phiếu đã có phiếu thu ${fmtTien(r.DaThu)} đ nên không ${escapeHtml(viec)} được — bấm để xem phiếu thu nào đang chặn">🔒 ${escapeHtml(viec === 'sửa' ? 'Sửa' : 'Hủy')}</button>`;

  async function renderBanHang(perm) {
    const body = document.getElementById('khBody');
    body.innerHTML = '<div class="empty-hint">Đang tải...</div>';
    let res;
    try { res = await apiGet('/api/banhang/phieu'); }
    catch (e) {
      body.innerHTML = `<div class="empty-hint">Không tải được danh sách phiếu bán hàng.<br><b>${escapeHtml(e.message)}</b><br><br>
        Nếu báo thiếu bảng/cột: hãy chạy <code>database/migration_v668.sql</code> rồi <code>pm2 restart qlnoibo</code>.
        Nếu báo không có quyền: cấp chức năng <b>Phiếu bán hàng</b> của phân hệ Thẻ kho hàng hóa trong Ma trận phân quyền.</div>`;
      return;
    }
    const rows = res.data || [];
    if (res.tyLe) bhTyLe = res.tyLe;
    const tongTT = rows.filter(r => r.TrangThai !== 'Đã hủy').reduce((s, r) => s + (Number(r.TongThanhToan) || 0), 0);
    const tongThu = rows.filter(r => r.TrangThai !== 'Đã hủy').reduce((s, r) => s + (Number(r.DaThu) || 0), 0);
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${searchBoxHtml()}
        ${perm.canCreate ? '<button class="btn" id="btnPhieuMoi">+ Lập phiếu bán hàng</button>' : ''}
        ${perm.canCreate ? '<button class="btn secondary" id="btnTuDon">📋 Lấy từ đơn khách đặt</button>' : ''}
        ${/* v6.46: xuất Excel — lọc theo KHOẢNG NGÀY + trạng thái, để trống là lấy tất cả. */''}
        <span style="display:flex;gap:4px;align-items:center;">
          <label style="font-size:12px;color:#5f6368;">Từ</label><input type="date" id="bhTuNgay" style="width:140px;">
          <label style="font-size:12px;color:#5f6368;">đến</label><input type="date" id="bhDenNgay" style="width:140px;">
          <select id="bhTrangThai" data-nosearch style="width:130px;"><option value="">— Mọi trạng thái —</option><option value="Hoàn thành">Hoàn thành</option><option value="Đã hủy">Đã hủy</option></select>
          <button class="btn small secondary" id="btnXuatExcelBH">⬇️ Xuất Excel</button>
        </span>
        <span class="empty-hint" style="padding:0;margin-left:auto;">Tổng doanh thu (phiếu chưa hủy): <b>${fmtTien(tongTT)}</b> đ · đã thu <b>${fmtTien(tongThu)}</b> đ · còn phải thu <b style="color:#c0392b;">${fmtTien(tongTT - tongThu)}</b> đ</span>
      </div>
      ${/* v6.27: mỗi phiếu có thể gồm nhiều ĐVT chính khác nhau (Cái/Bộ) nên tiêu đề để trung tính. */''}
      <table><thead><tr><th>Số phiếu</th><th>Ngày</th><th>Khách hàng</th><th>Số dòng</th><th>Tổng SL</th>
        <th>Tiền hàng</th><th>CK NPP</th><th>Thuế GTGT</th><th>Tổng thanh toán</th><th>Đã thu</th><th>Trạng thái</th>
        ${/* v6.75: cột GHI CHÚ — thông tin giao hàng nằm ngay trên danh sách, khỏi mở từng phiếu ra xem. */''}
        <th>Ghi chú</th><th style="width:240px">Thao tác</th></tr></thead>
      <tbody>${rows.map(r => `<tr ${r.TrangThai === 'Đã hủy' ? 'style="background:#fdecea;"' : ''}>
        <td><a href="javascript:void(0)" class="act-xem" data-id="${r.PhieuBHID}"><b>${escapeHtml(r.SoPhieu)}</b></a>
          ${/* v7.59: phiếu GỬI MẪU vẫn là phiếu bán hàng bình thường về tiền/tồn — nhãn chỉ để nhìn
               ra ngay giữa danh sách, khỏi phải mở từng phiếu. */''}
          ${Number(r.LaHangMau) === 1 ? '<div><span class="badge" style="background:#fff7e6;color:#ad6800;border:1px solid #ffd591;">Gửi mẫu</span></div>' : ''}</td>
        <td>${fmtDate(r.NgayBan)}</td><td>${escapeHtml(r.TenKhach)}</td>
        <td style="text-align:center;">${r.SoDong}</td><td style="text-align:right;">${fmtNumber(r.TongSLCai)}</td>
        <td style="text-align:right;">${fmtTien(r.TongTienHang)}</td>
        <td style="text-align:right;">${Number(r.TienCKNPP) ? fmtTien(r.TienCKNPP) + `<div style="font-size:11px;color:#5f6368;">${fmtNumber(r.PhanTramCKNPP)}%</div>` : ''}</td>
        <td style="text-align:right;">${Number(r.TienVAT) ? fmtTien(r.TienVAT) + `<div style="font-size:11px;color:#5f6368;">${fmtNumber(r.PhanTramVAT)}%</div>` : ''}</td>
        <td style="text-align:right;"><b>${fmtTien(r.TongThanhToan)}</b></td>
        <td style="text-align:right;">${fmtTien(r.DaThu)}${Number(r.DaThu) < Number(r.TongThanhToan) && r.TrangThai !== 'Đã hủy' ? `<div style="font-size:11px;color:#c0392b;">còn ${fmtTien(Number(r.TongThanhToan) - Number(r.DaThu))}</div>` : ''}</td>
        <td>${r.TrangThai === 'Đã hủy' ? '<span class="badge danger">Đã hủy</span>' : '<span class="badge success">Hoàn thành</span>'}</td>
        ${/* Ghi chú dài thì cắt bớt cho khỏi kéo giãn bảng, rê chuột xem đủ (title). */''}
        <td title="${escapeHtml(r.GhiChu || '')}" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(r.GhiChu || '')}</td>
        ${/* v6.47: xuất riêng 1 phiếu ra Excel (bố cục giống bản in). */''}
        ${/* v9.04: data-notim — chữ trên nút KHÔNG được vào chuỗi tìm kiếm. Trước đây cột này thiếu
             nên gõ "sua" đã lọc nhầm; từ v9.04 MỌI phiếu chưa hủy đều có chữ "Sửa"/"Hủy" (nút khóa
             cũng mang chữ đó) nên gõ "sua"/"huy" sẽ ra nguyên bảng nếu không gắn. */''}
        <td data-notim><button class="btn small secondary act-in" data-id="${r.PhieuBHID}">🖨️ In</button>
          <button class="btn small secondary act-xls" data-id="${r.PhieuBHID}" data-sp="${escapeHtml(r.SoPhieu || '')}" title="Xuất phiếu này ra Excel">⬇️ Excel</button>
          ${/* v7.43: xuất file hóa đơn GTGT để nạp vào VietInvoice. Giá trên phiếu là giá ĐÃ gồm
               thuế nên backend bóc 1.08 ra giá trước thuế. Phiếu đã hủy thì không cho xuất. */''}
          ${String(r.TrangThai || '') !== 'Đã hủy' ? `<button class="btn small secondary act-hoadon" data-id="${r.PhieuBHID}" data-sp="${escapeHtml(r.SoPhieu || '')}" title="Xuất file hóa đơn GTGT (nạp vào VietInvoice) — giá trước thuế 8%">🧾 Hóa đơn</button>` : ''}
          ${perm.canEdit && r.TrangThai !== 'Đã hủy' ? (bhBiKhoa(r)
              ? btnKhoaHtml(r, 'sửa')
              : `<button class="btn small secondary act-sua" data-id="${r.PhieuBHID}" title="Sửa phiếu (hoàn tồn cũ, trừ lại theo số mới)">Sửa</button>`) : ''}
          ${perm.canEdit && r.TrangThai !== 'Đã hủy' ? (bhBiKhoa(r)
              ? btnKhoaHtml(r, 'hủy')
              : `<button class="btn small secondary act-huy" data-id="${r.PhieuBHID}" title="Hủy phiếu và HOÀN TỒN KHO">Hủy</button>`) : ''}
          ${perm.canDelete ? `<button class="btn small danger act-xoa" data-id="${r.PhieuBHID}">Xóa</button>` : ''}</td>
      </tr>`).join('') || '<tr><td colspan="13" class="empty-hint">Chưa có phiếu bán hàng nào</td></tr>'}</tbody></table>`;
    wireTableSearch(body);
    /* v6.23: 2 nút này gọi API bên trong hàm async — PHẢI .catch, kẻo lỗi (vd 403 vì chưa cấp quyền
       chức năng "Thẻ kho / Tồn kho") làm "bấm nút không có gì xảy ra" (bài học cũ của dự án). */
    const b1 = body.querySelector('#btnPhieuMoi');
    if (b1) b1.addEventListener('click', () => moPhieuBanHangNhieuTab(perm, []).catch(err => toast(err.message, 'error')));   // v9.91
    const b2 = body.querySelector('#btnTuDon');
    if (b2) b2.addEventListener('click', () => openChonDonModal(perm).catch(err => toast(err.message, 'error')));
    /* v6.46: tải bằng fetch + Blob (không dùng <a download>) — backend có thể trả JSON lỗi (hết quyền,
       thiếu bảng); <a download> sẽ lưu cục JSON đó thành .xlsx hỏng, mở lên không hiểu vì sao.
       Dò content-type để đọc đúng thông báo lỗi ra toast. Cùng cách với Xuất Excel đơn khách (v6.21.1). */
    const bx = body.querySelector('#btnXuatExcelBH');
    if (bx) bx.addEventListener('click', async () => {
      const p = new URLSearchParams();
      const tu = body.querySelector('#bhTuNgay').value;
      const den = body.querySelector('#bhDenNgay').value;
      const tt = body.querySelector('#bhTrangThai').value;
      if (tu && den && tu > den) { toast('Khoảng ngày không hợp lệ: ngày "Từ" đang sau ngày "đến".', 'error'); return; }
      if (tu) p.set('tuNgay', tu);
      if (den) p.set('denNgay', den);
      if (tt) p.set('trangThai', tt);
      bx.disabled = true;
      const nhanCu = bx.textContent;
      bx.textContent = 'Đang xuất...';
      try {
        const r = await fetch('/api/banhang/phieu/export' + (p.toString() ? '?' + p.toString() : ''), { credentials: 'same-origin' });
        const kieu = r.headers.get('content-type') || '';
        if (!r.ok || kieu.includes('application/json')) {
          let msg = 'HTTP ' + r.status;
          try { const j = await r.json(); if (j && j.message) msg = j.message; } catch (e) { /* không phải JSON */ }
          throw new Error(msg);
        }
        const blob = await r.blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'phieu_ban_hang.xlsx';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        toast('Đã xuất Excel (2 sheet: Phiếu bán hàng + Chi tiết).', 'success');
      } catch (err) {
        toast('Xuất Excel lỗi: ' + err.message, 'error');
      } finally {
        bx.disabled = false; bx.textContent = nhanCu;
      }
    });
    body.querySelectorAll('.act-xem').forEach(a => a.addEventListener('click', () => xemPhieuBanHang(a.dataset.id, perm)));
    body.querySelectorAll('.act-in').forEach(b => b.addEventListener('click', async () => {
      const d = (await apiGet('/api/banhang/phieu/' + b.dataset.id)).data;
      printPhieuBanHang(d.header, d.chiTiet);
    }));
    // v6.47: xuất 1 phiếu ra Excel — cùng cách tải (fetch + Blob, dò content-type) với nút xuất danh sách.
    // v7.43: đường tải gom vào taiFileXlsx() để nút Hóa đơn dùng CHUNG, không copy lần hai.
    body.querySelectorAll('.act-xls').forEach(b => b.addEventListener('click',
      () => taiFileXlsx(b, '/api/banhang/phieu/' + b.dataset.id + '/export', 'PhieuBanHang_', 'Xuất Excel lỗi: ')));
    /* v7.43: XUẤT HÓA ĐƠN GTGT (file nạp vào VietInvoice). Backend bóc thuế 8% khỏi giá đã gồm thuế
       và trả cảnh báo qua header `X-Canh-Bao` nếu số liệu phiếu có chỗ đáng ngờ. */
    body.querySelectorAll('.act-hoadon').forEach(b => b.addEventListener('click',
      () => taiFileXlsx(b, '/api/banhang/phieu/' + b.dataset.id + '/hoadon', 'HoaDon_', 'Xuất hóa đơn lỗi: ')));
    body.querySelectorAll('.act-sua').forEach(b => b.addEventListener('click', async () => {
      try {
        const d = (await apiGet('/api/banhang/phieu/' + b.dataset.id)).data;
        /* v9.08: chặn NGAY tại đây, không để người dùng điền xong cả form rồi mới ăn 400 lúc Lưu.
           Lý do do backend tính (GET /phieu/:id trả LyDoKhongSua) nên hai đầu không thể lệch. */
        if (d.header && d.header.LyDoKhongSua) return toast(d.header.LyDoKhongSua, 'error', 10000);
        await moPhieuBanHangNhieuTab(perm, [], d);   // v9.91: mở trong khung tab, sửa xong vẫn ⊕ thêm phiếu mới được
      } catch (err) { toast(err.message, 'error'); }
    }));
    body.querySelectorAll('.act-huy').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('HỦY phiếu bán hàng này?\n\n• Tồn kho sẽ được HOÀN LẠI đúng số đã xuất.\n• Các đơn khách đặt gắn với phiếu trở về "Chờ xử lý".\n• Công nợ khách hàng giảm tương ứng.')) return;
      try { await apiPut('/api/banhang/phieu/' + b.dataset.id + '/huy', {}); toast('Đã hủy phiếu và hoàn tồn kho.', 'success'); renderBanHang(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
    /* v9.04: nút KHÓA — nói rõ vì sao không sửa/hủy được và phiếu thu nào đang chặn.
       Gọi route của CHÍNH màn bán hàng (/api/banhang/phieu/:id/phieuthu), không gọi /api/congno/...
       vì người bán hàng thường không có quyền Công nợ => 403 => lại thành nút câm. */
    body.querySelectorAll('.act-khoa').forEach(b => b.addEventListener('click', async () => {
      /* Bọc CẢ THÂN hàm, không chỉ lời gọi API: handler async mà ném ra ngoài thì trình duyệt nuốt
         im lặng, lại đúng thành "bấm nút không có gì xảy ra" — cái mà v9.04 sinh ra để chữa. */
      try {
        const viec = b.dataset.viec || 'sửa';
        /* data-dathu là ẢNH CHỤP lúc vẽ bảng. tongDaThu của API mới là số TƯƠI — bắt buộc phải
           dùng số tươi để phân biệt hai tình huống khác hẳn nhau khi danh sách rỗng:
             • kế toán vừa xóa phiếu thu xong (tươi = 0)  -> chỉ cần tải lại danh sách;
             • số liệu thật sự lệch (tươi khác 0)         -> mới báo người quản trị.
           Lẫn hai cái này là vu oan cho CSDL đúng lúc người dùng vừa làm đúng. */
        const daThuCu = Number(b.dataset.dathu) || 0;
        let ds, daThu;
        try {
          const kq = await apiGet('/api/banhang/phieu/' + b.dataset.id + '/phieuthu');
          ds = kq.data || [];
          daThu = Number(kq.tongDaThu) || 0;
        } catch (err) {
          toast(`Phiếu đã có phiếu thu ${fmtTien(daThuCu)} đ nên không ${viec} được. `
            + `Vào Công nợ → Phiếu thu để xóa phiếu thu trước. (Không đọc được danh sách: ${err.message})`, 'error');
          return;
        }
        if (!ds.length && daThu === 0) {
          toast(`Phiếu thu đã được xóa rồi — phiếu này ${viec} được bình thường. Đang tải lại danh sách...`, 'success');
          renderBanHang(perm);
          return;
        }
        const bang = ds.length
          ? `<table><thead><tr><th>Số phiếu thu</th><th>Ngày thu</th><th>Số tiền</th><th>Hình thức</th><th>Diễn giải</th></tr></thead>
             <tbody>${ds.map(t => `<tr>
               <td><b>${escapeHtml(t.SoPhieu || '')}</b></td>
               <td>${fmtDate(t.NgayThu)}</td>
               <td style="text-align:right;">${fmtTien(t.SoTien)}</td>
               <td>${escapeHtml(t.HinhThuc || '')}</td>
               <td>${escapeHtml(t.DienGiai || '')}</td></tr>`).join('')}</tbody></table>`
          : `<div class="empty-hint">Không đọc thấy phiếu thu nào gắn vào phiếu này, nhưng tổng đã thu đang là
               <b>${fmtTien(daThu)}</b> đ. Số liệu không khớp — báo người quản trị kiểm tra bảng PhieuThu.</div>`;
        const m = openModal(`
          <h3>Không ${escapeHtml(viec)} được phiếu bán hàng này</h3>
          <p style="margin:6px 0;">Phiếu đã có <b>phiếu thu ${fmtTien(daThu)} đ</b> gắn vào. Sửa hoặc hủy phiếu bán hàng
             sẽ làm số tiền đã thu lệch với công nợ khách, nên hệ thống chặn —
             <b>đây không phải vấn đề quyền</b>, tài khoản của anh/chị vẫn có quyền sửa.</p>
          <p style="margin:6px 0;"><b>Muốn ${escapeHtml(viec)} phiếu thì làm theo thứ tự:</b></p>
          <ol style="margin:4px 0 10px 18px;padding:0;">
            <li>Vào <b>Công nợ → Phiếu thu</b>, xóa các phiếu thu dưới đây.</li>
            <li>Quay lại đây, bấm <b>Tải lại danh sách</b> rồi ${escapeHtml(viec)} phiếu bán hàng.</li>
            <li>Lập lại phiếu thu theo số tiền mới.</li>
          </ol>
          <div style="max-height:40vh;overflow:auto;">${bang}</div>
          <div class="modal-actions">
            <button type="button" class="btn secondary" id="bhKhoaDong">Đóng</button>
            <button type="button" class="btn" id="bhKhoaTaiLai">🔄 Tải lại danh sách</button>
          </div>`);
        m.querySelector('#bhKhoaDong').addEventListener('click', closeModal);
        m.querySelector('#bhKhoaTaiLai').addEventListener('click', () => { closeModal(); renderBanHang(perm); });
      } catch (err) { toast('Lỗi: ' + err.message, 'error'); }
    }));
    body.querySelectorAll('.act-xoa').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('XÓA HẲN phiếu bán hàng này? Tồn kho được hoàn lại (nếu phiếu còn hiệu lực). Không hoàn lại được.')) return;
      try { await apiDelete('/api/banhang/phieu/' + b.dataset.id); toast('Đã xóa phiếu.', 'success'); renderBanHang(perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }

  async function xemPhieuBanHang(id, perm) {
    const d = (await apiGet('/api/banhang/phieu/' + id)).data;
    const h = d.header;
    const modal = openModal(`
      <h3>Phiếu bán hàng ${escapeHtml(h.SoPhieu)} ${h.TrangThai === 'Đã hủy' ? '<span class="badge danger">Đã hủy</span>' : ''}</h3>
      <div class="form-grid">
        <div><b>Ngày:</b> ${fmtDate(h.NgayBan)}</div>
        <div><b>Khách hàng:</b> ${escapeHtml(h.TenKhach)}</div>
        <div><b>SĐT:</b> ${escapeHtml(h.SDT || '')}</div>
        <div><b>Địa chỉ:</b> ${escapeHtml(h.DiaChi || '')}</div>
        ${/* v9.46: ai lập, lúc nào; nếu đã sửa/hủy thì ai sửa, lúc nào (NguoiSua/SuaLuc = NULL khi chưa). */''}
        <div><b>Người lập:</b> ${escapeHtml(h.NguoiTao || '')}${h.TaoLuc ? ` <span style="color:#5f6368;">(${fmtLucPhieu(h.TaoLuc)})</span>` : ''}</div>
        <div><b>Đã thu:</b> ${fmtTien(h.DaThu)} / ${fmtTien(h.TongThanhToan)} đ</div>
        ${h.SuaLuc ? `<div style="grid-column:1/-1;color:#b06000;"><b>Sửa lần cuối:</b> ${escapeHtml(h.NguoiSua || '')} (${fmtLucPhieu(h.SuaLuc)})</div>` : ''}
      </div>
      <div style="max-height:50vh;overflow:auto;margin-top:8px;">${bangChiTietBanHangHtml(d.chiTiet, h)}
        <div style="margin-top:6px;">Số tiền bằng chữ: <i>${escapeHtml(docSoTienBangChu(h.TongThanhToan))}</i></div>
        ${khoiCongNoHtml(h)}</div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnDong">Đóng</button>
        ${/* v7.43: xuất hóa đơn GTGT ngay trong popup xem phiếu — không phải đóng ra danh sách. */''}
        ${String(h.TrangThai || '') !== 'Đã hủy' ? `<button type="button" class="btn small secondary" id="btnHoaDon" data-id="${h.PhieuBHID}" data-sp="${escapeHtml(h.SoPhieu || '')}" title="Xuất file hóa đơn GTGT (nạp vào VietInvoice) — giá trước thuế 8%">🧾 Hóa đơn</button>` : ''}
        <button type="button" class="btn" id="btnIn">🖨️ In phiếu</button>
      </div>`);
    modal.querySelector('#btnDong').addEventListener('click', closeModal);
    const btnHD = modal.querySelector('#btnHoaDon');
    if (btnHD) btnHD.addEventListener('click',
      () => taiFileXlsx(btnHD, '/api/banhang/phieu/' + h.PhieuBHID + '/hoadon', 'HoaDon_', 'Xuất hóa đơn lỗi: '));
    modal.querySelector('#btnIn').addEventListener('click', () => inPhieuBanHangDayDu(h, d.chiTiet)
      .catch(err => toast('Không in được: ' + err.message, 'error')));
  }

  // Bảng dòng hàng + chân phiếu (dùng cho cả modal xem và bản in)
  /* ================================================================================================
     v6.27: PHIEU BAN HANG GHI THEO DON VI TINH CHINH cua tung ma hang (Cái / Bộ), khong ghi cung "Cái".
     `SoLuongCai` (ten cot cu) thuc chat la SO LUONG THEO DON VI GOC — voi ma DVT chinh = Bộ thi do
     chinh la SO BỘ, va GiaBanLe la gia 1 BỘ. Chi doi NHAN hien thi, KHONG doi phep tinh nao.
     'Ri' la don vi GOP (SoLuongCai van la so cai) nen ma quan theo Ri van ghi nhan 'Cái'.
     ================================================================================================ */
  function dvGoc(donViCoBan, donViQuyDoi) {
    const dv = String(donViCoBan || 'Cái').trim();
    // v6.31: mã quản theo đơn vị GỘP thì đơn vị gốc không được lưu ở đâu -> lùi về 'Cái'.
    return donViChinhLaGop({ DonViCoBan: donViCoBan, DonViQuyDoi: donViQuyDoi }) ? 'Cái' : dv;
  }
  // Nhan don vi chung cho ca phieu: moi dong cung 1 DVT -> lay DVT do; lan lon -> de trong.
  function dvChungCuaPhieu(ct) {
    const ds = [...new Set((ct || []).map(r => dvGoc(r.DonViCoBan, r.DonViQuyDoi)))];
    return ds.length === 1 ? ds[0] : '';
  }

  /* ================================================================================================
     v6.72 — GỘP CÁC MÀU CỦA CÙNG MỘT MÃ HÀNG VÀO MỘT DÒNG.
     Trước đây mỗi màu một dòng nên phiếu 1 mã 6 màu đã dài 6 dòng, in ra tốn giấy và khó soát.
     Nay mỗi mã một dòng, chi tiết từng màu dồn sang cột ĐVT QUY ĐỔI: "5 Ri6: tím 2, đen 2, hồng 1".

     ⚠️ KHÓA GỘP KHÔNG CHỈ LÀ MÃ HÀNG. Phải gộp theo (mã hàng + ĐVT + giá bán lẻ + %CK shop), vì:
       - Cùng một mã bán hai giá khác nhau trên cùng phiếu (hàng cũ/hàng mới, khách quen/khách lạ)
         mà gộp chung thì phải bịa ra "giá chung" -> thành tiền sẽ không khớp tổng phiếu.
       - Gộp theo giá thì Thành tiền của dòng gộp = ĐÚNG tổng các dòng con, không phải tính lại.
     Nên nếu một mã có hai mức giá, nó vẫn tách làm hai dòng — đúng bản chất, không phải lỗi.
     ================================================================================================ */
  function gopTheoMaHang(ct) {
    const map = new Map();
    (ct || []).forEach(r => {
      /* v8.70: gộp thêm theo CHƯƠNG TRÌNH KHUYẾN MÃI. Hai dòng cùng %CK nhưng khác chương trình thì
         không được gộp — gộp xong chỉ in ra được MỘT tên chương trình, tên kia biến mất im lặng. */
      const khoa = [r.MaHangID, r.DonVi || '', Number(r.GiaBanLe) || 0, Number(r.PhanTramCKShop) || 0, r.ChuongTrinhID || ''].join('|');
      let g = map.get(khoa);
      if (!g) {
        // Sao chép dòng đầu làm khung, rồi cộng dồn phần số vào — giữ nguyên mọi trường hiển thị khác.
        g = Object.assign({}, r, { SoLuongCai: 0, SoLuong: 0, ThanhTien: 0, mau: [] });
        map.set(khoa, g);
      }
      g.SoLuongCai += Number(r.SoLuongCai) || 0;
      g.SoLuong += Number(r.SoLuong) || 0;
      g.ThanhTien += Number(r.ThanhTien) || 0;
      if (!g.AnhDaiDien && r.AnhDaiDien) g.AnhDaiDien = r.AnhDaiDien;   // dòng đầu thiếu ảnh thì lấy dòng sau
      if (r.TenMau) g.mau.push({ ten: r.TenMau, cai: Number(r.SoLuongCai) || 0 });
    });
    return [...map.values()];
  }

  /* Cột ĐVT QUY ĐỔI (v6.72.1 — xếp theo DÒNG cho dễ soát):
         5 Ri6        <- dòng đầu: TỔNG quy đổi, IN ĐẬM
         Tím 2        <- mỗi màu một dòng, IN NGHIÊNG
         Đen 2
         Hồng 1
     Trước đó dồn tất cả vào một dòng ngăn bằng dấu phẩy: mã nhiều màu là ô đó dài ngoẵng, bảng phải
     co các cột khác lại và chữ bị xuống dòng lung tung.
     Số của từng màu ghi CÙNG ĐƠN VỊ với số tổng ở trên (Ri thì tất cả theo Ri) — trộn Ri với Cái
     trong cùng một ô là người đọc cộng lại không ra tổng.
     Mã không quản theo Ri (hệ số = 1) thì vẫn liệt kê màu, đơn vị là Cái. */
  function moTaQuyDoiVaMau(g) {
    const he = Number(g.LoaiRi) || 1;
    const cai = Number(g.SoLuongCai) || 0;
    if (!cai) return '';
    const soGon = (n) => fmtNumber(Math.round(n * 100) / 100);
    const dsMau = (g.mau || []).filter(m => m.cai > 0);
    const dongMau = dsMau.map(m =>
      `<div style="font-style:italic;">${escapeHtml(m.ten)} ${soGon(he > 1 ? m.cai / he : m.cai)}</div>`).join('');
    if (he <= 1) return dongMau;
    const ri = Math.floor(cai / he), du = cai - ri * he;
    return `<div style="font-weight:bold;">${fmtNumber(ri)} Ri${he}${du ? ` dư ${fmtNumber(du)}` : ''}</div>${dongMau}`;
  }

  function bangChiTietBanHangHtml(ct, h, choIn) {
    const dvChung = dvChungCuaPhieu(ct);
    const oAnh = r => r.AnhDaiDien
      ? `<img src="${escapeHtml(choIn ? r.AnhDaiDien : anhNho(r.AnhDaiDien, 160))}" style="width:44px;height:44px;object-fit:cover;border-radius:4px;">` : '';
    // v6.24: tiêu đề cột CĂN GIỮA cho dễ đọc (mẫu Word cũng căn giữa).
    return `<table style="width:100%;border-collapse:collapse;" border="1" cellpadding="4">
      ${/* v6.24.3: ĐVT QUY ĐỔI đứng NGAY CẠNH SỐ LƯỢNG (trước ở cuối bảng, nhìn rời rạc);
           cột TÊN HÀNG cho rộng gấp đôi các cột số. */''}
      ${/* CĂN GIỮA phải đặt INLINE trên TỪNG <th>: bản in có CSS "th,td{text-align:left}" nên đặt ở
           <tr> sẽ bị đè (kế thừa thua chọn theo thẻ). */''}
      <thead><tr style="background:#f1f3f4;">
        <th style="width:4%;text-align:center;">STT</th><th style="width:11%;text-align:center;">MÃ + ẢNH</th>
        ${/* v6.72.1: bớt TÊN HÀNG 24%->20%, dồn cho ĐVT QUY ĐỔI 10%->14% vì cột này nay chứa cả danh
             sách màu. Tổng các cột vẫn đúng 100%, đổi lệch tổng là bảng in bị tràn mất cột phải. */''}
        <th style="width:20%;text-align:center;">TÊN HÀNG</th><th style="width:5%;text-align:center;">ĐVT</th>
        <th style="width:7%;text-align:center;">SỐ LƯỢNG</th><th style="width:14%;text-align:center;">ĐVT QUY ĐỔI</th>
        <th style="width:10%;text-align:center;">GIÁ BÁN LẺ<div style="font-weight:400;font-size:10px;">(đ/${escapeHtml(dvChung || 'ĐVT')})</div></th>
        <th style="width:6%;text-align:center;">CK SHOP</th><th style="width:10%;text-align:center;">GIÁ BÁN</th>
        <th style="width:13%;text-align:center;">THÀNH TIỀN</th></tr></thead>
      <tbody>
        ${gopTheoMaHang(ct).map((g, i) => `<tr>
          <td style="text-align:center;">${i + 1}</td>
          <td>${escapeHtml(g.MaHang)}<br>${oAnh(g)}</td>
          ${/* v6.23.2: SỐ LƯỢNG luôn in theo CÁI, cột "ĐVT QUY ĐỔI" in theo RI (yêu cầu).
               v6.72: MÀU không còn nằm dưới tên hàng nữa — đã dồn sang cột ĐVT QUY ĐỔI. */''}
          <td>${escapeHtml(g.TenHang)}</td>
          <td style="text-align:center;">${escapeHtml(dvGoc(g.DonViCoBan, g.DonViQuyDoi))}</td>
          <td style="text-align:right;">${fmtNumber(g.SoLuongCai)}</td>
          ${/* v6.72.1: nowrap — mỗi dòng trong ô đã ngắn ("Hồng 1") nên không cần cho xuống dòng nữa;
               để nó tự xuống dòng là tên màu bị cắt làm đôi, đọc rất khó. */''}
          <td style="text-align:right;white-space:nowrap;">${moTaQuyDoiVaMau(g)}</td>
          <td style="text-align:right;">${fmtTien(g.GiaBanLe)}</td>
          ${/* v8.70 (Nguyen chốt): dưới % CK ghi thêm TÊN CHƯƠNG TRÌNH KHUYẾN MÃI của dòng đó.
               Trống = bán theo CK dùng chung, không hiện gì — phiếu cũ nhìn y hệt trước. */''}
          <td style="text-align:center;">${fmtNumber(g.PhanTramCKShop)}%${g.TenChuongTrinh
            ? `<div style="font-size:11px;font-weight:600;color:#c0392b;line-height:1.25;margin-top:2px;">🎁 ${escapeHtml(g.TenChuongTrinh)}</div>` : ''}</td>
          <td style="text-align:right;">${fmtTien(g.GiaBan)}</td>
          <td style="text-align:right;"><b>${fmtTien(g.ThanhTien)}</b></td></tr>`).join('')}
        <tr data-tong style="font-weight:bold;background:#f1f3f4;">
          <td colspan="4" style="text-align:center;">TỔNG CỘNG</td>
          ${/* Phiếu nhiều ĐVT khác nhau thì KHÔNG ghi đơn vị ở dòng tổng — cộng Cái với Bộ là vô nghĩa. */''}
          <td style="text-align:right;">${fmtNumber(h.TongSLCai)}${dvChung ? ' ' + escapeHtml(dvChung) : ''}</td>
          <td style="text-align:right;">${(() => {
            // Tổng số RI = cộng số ri của từng dòng (mỗi mã một hệ số nên phải cộng theo dòng).
            const tong = ct.reduce((s, r) => {
              const he = Number(r.LoaiRi) || 1;
              return s + (he > 1 ? Math.floor((Number(r.SoLuongCai) || 0) / he) : 0);
            }, 0);
            return tong ? fmtNumber(tong) + ' Ri' : '';
          })()}</td>
          <td colspan="3"></td>
          <td style="text-align:right;">${fmtTien(h.TongTienHang)}</td></tr>
        <tr data-tong><td colspan="9" style="text-align:right;"><b>CK NPP</b> (${fmtNumber(h.PhanTramCKNPP)}% × tổng cộng)</td>
          <td style="text-align:right;">${fmtTien(h.TienCKNPP)}</td></tr>
        <tr data-tong><td colspan="9" style="text-align:right;"><b>TỔNG TIỀN HÀNG</b></td>
          <td style="text-align:right;">${fmtTien(h.TienTruocVAT)}</td></tr>
        <tr data-tong><td colspan="9" style="text-align:right;"><b>THUẾ GTGT</b> (${fmtNumber(h.PhanTramVAT)}%)</td>
          <td style="text-align:right;">${fmtTien(h.TienVAT)}</td></tr>
        <tr data-tong style="font-weight:bold;background:#e8f0fe;"><td colspan="9" style="text-align:right;">TỔNG TIỀN SAU THUẾ GTGT</td>
          <td style="text-align:right;font-size:15px;">${fmtTien(h.TongThanhToan)}</td></tr>

      </tbody></table>`;
  }

  /* v6.24.5: 2 dòng công nợ đặt DƯỚI dòng "Số tiền bằng chữ" (theo yêu cầu), không nằm trong bảng. */
  /* ================================================================================================
     v7.43 — TẢI FILE .xlsx TỪ API (dùng chung cho nút ⬇️ Excel và 🧾 Hóa đơn)
     Vì sao không dùng `taiFile()` của common.js: đường này cần (a) dò content-type để biến lỗi JSON
     thành thông báo đọc được thay vì tải về một file rác, (b) lấy TÊN FILE do server đặt (đã gồm số
     phiếu + tên khách), (c) đọc header `X-Canh-Bao` để hiện cảnh báo của backend.
     ================================================================================================ */
  async function taiFileXlsx(btn, url, tenDuPhong, nhanLoi) {
    if (btn) btn.disabled = true;
    try {
      const r = await fetch(url, { credentials: 'same-origin' });
      const kieu = r.headers.get('content-type') || '';
      if (!r.ok || kieu.includes('application/json')) {
        let msg = 'HTTP ' + r.status;
        try { const j = await r.json(); if (j && j.message) msg = j.message; } catch (e) { /* không phải JSON */ }
        throw new Error(msg);
      }
      const blob = await r.blob();
      /* v6.64: LẤY TÊN FILE DO SERVER ĐẶT (đã gồm số phiếu + tên khách). Trước đây gán đè ở đây
         nên tên khách server đặt bị vứt đi. Không đọc được header thì mới tự dựng. */
      const cd = r.headers.get('content-disposition') || '';
      const khop = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = khop ? decodeURIComponent(khop[1])
        : tenDuPhong + String((btn && btn.dataset.sp) || (btn && btn.dataset.id) || '').replace(/[^A-Za-z0-9_-]+/g, '_') + '.xlsx';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      /* Cảnh báo của backend đi qua header (body là file nên không nhét được vào JSON). Hiện lâu hơn
         toast thường vì đây là thứ người dùng cần đọc trước khi nạp vào phần mềm hóa đơn. */
      const cb = r.headers.get('X-Canh-Bao');
      if (cb) toast('Đã tải file — CẦN KIỂM: ' + cb, 'info');
    } catch (err) {
      toast(nhanLoi + err.message, 'error');
    } finally { if (btn) btn.disabled = false; }
  }

  function khoiCongNoHtml(h) {
    /* v7.29 — TRUOC DAY: thieu `CongNoTruoc` thi IM LANG bo ca khoi cong no. Ket qua: phieu PX26093
       in ra KHONG co dong "Công nợ trước phiếu" trong khi phieu khac co — khach doi chieu khong hieu,
       ma nguoi in cung khong biet la thieu.
       Nay: `printPhieuBanHang` bao dam luon co du lieu (tu goi API neu thieu). Neu VAN thieu thi in
       dong canh bao RO RANG thay vi bo mat — mot dong bao thieu con hon mot phieu sai im lang. */
    if (h.CongNoTruoc == null) {
      console.warn('[phieu ban hang] THIEU CongNoTruoc khi in phieu', h.SoPhieu, '- goi /api/banhang/phieu/:id de lay du header.');
      return `<table style="width:56%;margin-left:auto;margin-top:6px;">
        <tr><td style="text-align:right;color:#a00;">Công nợ trước phiếu ${escapeHtml(h.SoPhieu || '')}</td>
          <td style="text-align:right;width:38%;color:#a00;">(không lấy được)</td></tr></table>`;
    }
    /* v7.30: công nợ trước = 0 (khách mới, hoặc đã thanh toán hết) VẪN IN RA DÒNG, ghi rõ "chưa phát
       sinh" — mọi phiếu có cùng một bố cục thì khách đối chiếu không phải thắc mắc "sao phiếu tôi
       thiếu dòng này". Bản cũ ẩn dòng khi số bằng 0 nên nhìn như phiếu bị lỗi. */
    const khong = Number(h.CongNoTruoc) === 0;
    return `<table style="width:56%;margin-left:auto;margin-top:6px;">
      <tr><td style="text-align:right;">Công nợ trước phiếu ${escapeHtml(h.SoPhieu || '')}${khong ? ' <span style="font-weight:normal;">(chưa phát sinh)</span>' : ''}</td>
        <td style="text-align:right;width:38%;">${fmtTien(h.CongNoTruoc)}</td></tr>
      <tr style="font-weight:bold;background:#fff3e0;"><td style="text-align:right;">TỔNG CÔNG NỢ</td>
        <td style="text-align:right;font-size:15px;">${fmtTien(h.TongCongNo)}</td></tr></table>`;
  }

  /* v7.29: BAO DAM du lieu truoc khi in. Moi duong in phai co `CongNoTruoc`/`TongCongNo` — hai truong
     nay CHI co o GET /api/banhang/phieu/:id (backend tinh tai thoi diem doc), khong nam trong bang.
     Duong nao truyen header lay tu danh sach phieu (thieu 2 truong do) thi tu goi API bo sung.
     Async: moi cho goi phai `.catch` de khong thanh "bam In khong thay gi xay ra". */
  async function inPhieuBanHangDayDu(h, ct) {
    if (h && h.CongNoTruoc == null && h.PhieuBHID) {
      try {
        const d = (await apiGet('/api/banhang/phieu/' + h.PhieuBHID)).data;
        return printPhieuBanHang(d.header, d.chiTiet || ct);
      } catch (e) {
        toast('Không lấy được công nợ của phiếu: ' + e.message, 'error');
      }
    }
    return printPhieuBanHang(h, ct);
  }

  // In ĐÚNG khuôn mẫu Word: đầu phiếu công ty, tiêu đề, ngày + số, khách/SĐT/địa chỉ, bảng, tiền bằng chữ, 3 ô ký.
  /* v6.24.5: phiếu 10 cột hay bị TRÀN MẤT CỘT PHẢI khi in. Ép table-layout:fixed (chia cột đúng %
     đã khai), cho xuống dòng trong ô, thu nhỏ chữ/đệm — vừa khít khổ A4 lề 10mm.
     v10.36: đưa ra ngoài hàm để màn Zalo dựng ẢNH phiếu dùng chung đúng bộ kiểu này. */
  const STYLE_IN_PHIEU_BH = `
      table{table-layout:fixed;width:100%;}
      th,td{padding:3px 4px;font-size:11.5px;word-wrap:break-word;overflow-wrap:anywhere;}
      h2{font-size:17px;}`;
  function printPhieuBanHang(h, ct) {
    /* v6.64: TIÊU ĐỀ TRANG IN = số phiếu + tên khách. Khi người dùng chọn "Lưu thành PDF",
       trình duyệt lấy CHÍNH <title> làm tên file mặc định — nên đặt tiêu đề là đặt luôn tên file
       PDF, không cần thêm gì khác. Dùng dấu '-' thay '/' vì '/' không hợp lệ trong tên file. */
    printHtml(`PhieuBanHang ${h.SoPhieu || ''}${h.TenKhach ? ' - ' + String(h.TenKhach).replace(/[\\/:*?"<>|]/g, '-') : ''}`,
      htmlPhieuBanHang(h, ct), { extraStyle: STYLE_IN_PHIEU_BH, logo: true });
  }
  /* v10.36: THÂN phiếu tách riêng để màn Zalo bán hàng dựng ẢNH phiếu gửi cho khách (html2canvas) —
     CÙNG MỘT HTML với bản in, không có bản thứ hai để sau này sửa phiếu mà quên một bên. */
  function htmlPhieuBanHang(h, ct) {
    const d = new Date(h.NgayBan);
    return `
      <h2 style="text-align:center;margin:0 0 2px;">PHIẾU XUẤT KHO KIÊM BIÊN BẢN BÀN GIAO</h2>
      ${/* v6.24.3: ngày tháng CĂN GIỮA (dưới tiêu đề), số phiếu CĂN PHẢI ở dòng riêng. */''}
      <div style="text-align:center;margin-bottom:2px;">Ngày ${isNaN(d) ? '.....' : d.getDate()} tháng ${isNaN(d) ? '.....' : (d.getMonth() + 1)} năm ${isNaN(d) ? '.....' : d.getFullYear()}</div>
      <div style="text-align:right;margin-bottom:8px;"><b>Số: ${escapeHtml(h.SoPhieu || '')}</b></div>
      ${h.TrangThai === 'Đã hủy' ? '<div style="text-align:center;color:#a00;">(PHIẾU ĐÃ HỦY)</div>' : ''}
      ${/* v7.59: bản in phải nói rõ đây là hàng GỬI MẪU / CHO MƯỢN — khách ký vào phiếu này là ký
           nhận giữ mẫu, khác hẳn mua đứt, dù số tiền vẫn ghi công nợ y như phiếu bán. */''}
      ${Number(h.LaHangMau) === 1 ? '<div style="text-align:center;margin:2px 0 6px;"><span style="font-weight:bold;border:1px solid #000;padding:2px 8px;">HÀNG GỬI MẪU / CHO MƯỢN — khách trả lại sẽ lập Phiếu nhập lại để trừ công nợ</span></div>' : ''}
      <p style="margin:2px 0;"><b>Khách hàng:</b> ${escapeHtml(h.TenKhach || '')} &nbsp;&nbsp;&nbsp; <b>SĐT:</b> ${escapeHtml(h.SDT || '')}</p>
      ${/* v7.09: GHI CHÚ lên CÙNG HÀNG với Địa chỉ, thay vì nằm dưới khối công nợ ở cuối phiếu.
           Ghi chú thường là thông tin giao hàng (giao giờ nào, gọi trước, hàng dễ vỡ...) nên phải
           nằm cạnh địa chỉ để người giao đọc một lượt, không phải tìm ở cuối trang. */''}
      <p style="margin:2px 0 8px;"><b>Địa chỉ:</b> ${escapeHtml(h.DiaChi || '')}${
        h.GhiChu ? ` &nbsp;&nbsp;&nbsp; <b>Ghi chú:</b> ${escapeHtml(h.GhiChu)}` : ''}</p>
      ${bangChiTietBanHangHtml(ct, h, true)}
      <p style="margin:8px 0;"><b>Số tiền bằng chữ:</b> ${escapeHtml(docSoTienBangChu(h.TongThanhToan))}</p>
      ${khoiCongNoHtml(h)}
      ${/* v9.46 (Nguyen 11/11): dưới ô "Người làm phiếu" in TÊN người lập (user đăng nhập lúc lập) và
           GIỜ + NGÀY lập đầu tiên; phiếu đã sửa/hủy thì thêm dòng "Sửa lần cuối: ai, lúc nào" ở chân
           phiếu — người cầm bản in biết đây là bản sau sửa, không phải bản ký ban đầu. */''}
      <div class="p-sign" style="display:flex;justify-content:space-between;margin-top:26px;text-align:center;">
        <div style="flex:1;"><div class="line">Khách hàng</div></div>
        <div style="flex:1;"><div class="line">Thủ kho</div></div>
        <div style="flex:1;"><div class="line">Người làm phiếu</div>
          ${/* .p-sign .line = 60px trống phía TRÊN gạch (chỗ ký) rồi mới tới nhãn — nên tên + giờ nằm
               ngay DƯỚI nhãn, không cần chừa thêm chỗ ký. */''}
          ${h.NguoiTao || h.TaoLuc ? `<div style="font-size:11px;margin-top:2px;">${escapeHtml(h.NguoiTao || '')}${h.TaoLuc ? `<br><span style="color:#444;">Lập lúc ${escapeHtml(fmtLucPhieu(h.TaoLuc))}</span>` : ''}</div>` : ''}
        </div>
      </div>
      ${h.SuaLuc ? `<div style="font-size:11px;color:#444;margin-top:10px;text-align:right;"><i>Sửa lần cuối: ${escapeHtml(h.NguoiSua || '')} — ${escapeHtml(fmtLucPhieu(h.SuaLuc))}</i></div>` : ''}`;
  }
  /* 'yyyy-mm-dd hh:mi' (CONVERT 120 từ máy chủ, giờ VN đúng, không qua Date) -> 'hh:mi ngày dd/mm/yyyy'. */
  function fmtLucPhieu(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
    return m ? `${m[4]}:${m[5]} ngày ${m[3]}/${m[2]}/${m[1]}` : String(s || '');
  }

  /* ---------- Chọn đơn khách đặt để chuyển sang phiếu bán hàng ---------- */
  async function openChonDonModal(perm, khachSan) {
    const res = await apiGet('/api/banhang/donchoxuat' + (khachSan ? '?khach=' + encodeURIComponent(khachSan) : ''));
    const don = res.data || [];
    // v8.07: cùng quy tắc với renderOrders() — đơn web có TenKhachDanhMuc thì dùng luôn làm TenKhach
    // hiệu lực, để ô chọn khách + gộp nhóm trong modal này khớp đúng danh mục (xem GET /donchoxuat).
    // v8.10: giữ lại tên gốc ở TenKhachGoc — cần để dò lại option đúng khi khachSan là tên gốc (xem dưới).
    don.forEach(d => { if (d.TenKhachDanhMuc) { d.TenKhachGoc = d.TenKhach; d.TenKhach = d.TenKhachDanhMuc; } });
    if (res.tyLe) bhTyLe = res.tyLe;
    if (!don.length) { toast('Không còn đơn khách đặt nào đang chờ xuất hàng.', 'info'); return; }
    /* ================================================================================================
       v6.74.1 — SỬA LỖI "không hiện mã hàng, báo chưa tích dòng nào".
       SQL Server so chuỗi KHÔNG phân biệt hoa/thường và BỎ QUA khoảng trắng cuối, còn JavaScript so
       TUYỆT ĐỐI CHÍNH XÁC. Nên `WHERE o.TenKhach = @k` ở máy chủ vẫn trả về đơn của "Cty An Bình ",
       nhưng ở đây `d.TenKhach === khachSan` lại trượt -> bảng rỗng -> bấm Tiếp tục báo "chưa tích đơn nào".
       Cùng một cái tên mà hai tầng hiểu khác nhau thì tầng nào cũng "đúng", chỉ người dùng chịu.
       => Từ đây so tên bằng chuanTen() ở CẢ hai chỗ: lọc bảng và chọn sẵn khách. */
    const chuanTen = chuanTenKhach;   // dùng chung một chuẩn với bộ lọc đơn khách đặt

    /* v6.74.2: GỘP KHÁCH TRONG DANH SÁCH.
       Trước đây ô chọn khách liệt kê nguyên chuỗi tên như đã lưu, nên cùng một khách viết lệch nhau
       ("Cty An Bình", "CTY AN BÌNH ", "Cty  An  Bình") hiện thành 3 dòng riêng — chọn dòng nào cũng
       chỉ thấy một phần đơn của khách đó, rất dễ lên thiếu phiếu mà không ai biết.
       Nay gộp theo tên đã chuẩn hoá; bảng bên dưới cũng lọc theo cùng khoá nên chọn một lần là ra
       ĐỦ đơn của khách, kể cả các bản viết lệch.
       Tên đại diện = bản xuất hiện ở NHIỀU ĐƠN NHẤT — cùng quy tắc với CLI utils/gop_ten_khach.js,
       để hai chỗ không hiểu khác nhau về "tên chuẩn của khách này là gì".
       ⚠️ Đây chỉ là gộp KHI HIỂN THỊ, dữ liệu vẫn còn lệch. Gộp hẳn thì chạy:
            cd D:\QLSX\backend && node utils/gop_ten_khach.js --liet-ke */
    const nhomKhach = new Map();
    don.forEach(d => {
      const k = chuanTen(d.TenKhach);
      if (!k) return;
      if (!nhomKhach.has(k)) nhomKhach.set(k, { dem: new Map(), soDon: 0 });
      const g = nhomKhach.get(k);
      g.soDon++;
      g.dem.set(d.TenKhach, (g.dem.get(d.TenKhach) || 0) + 1);
    });
    const khachList = [...nhomKhach.values()].map(g => {
      const bien = [...g.dem.entries()].sort((a, b) => b[1] - a[1]);
      return { ten: bien[0][0], soDon: g.soDon, soBien: bien.length };
    }).sort((a, b) => a.ten.localeCompare(b.ten, 'vi'));
    const modal = openModal(`
      <h3>Chọn đơn khách đặt để lên phiếu bán hàng</h3>
      <div class="empty-hint" style="text-align:left;">Một phiếu bán hàng chỉ của <b>MỘT khách</b>. Chọn khách rồi tích các đơn cần xuất.
        Đơn đã lên phiếu sẽ chuyển sang <b>"Đã xuất hàng"</b> và <b>trừ tồn kho</b>.
        ${don.some(d => d.ShopID) ? '<br>Đơn lấy từ <b>Đi tuyến</b> hiện tên <b>shop</b> ở cột Khách — khi lên phiếu, hóa đơn/công nợ tự ghi cho <b>nhà phân phối</b> quản lý shop đó.' : ''}</div>
      <div class="form-row"><label>Khách hàng</label>
        <select id="dcxKhach">${khachList.map(k =>
          `<option value="${escapeHtml(k.ten)}">${escapeHtml(k.ten)} — ${k.soDon} đơn${k.soBien > 1 ? ` (gộp ${k.soBien} cách viết tên)` : ''}</option>`).join('')}</select></div>
      <div style="max-height:46vh;overflow:auto;" id="dcxBang"></div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancel">Hủy</button>
        <button type="button" class="btn" id="btnTiep">Tiếp tục →</button></div>`);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    const veBang = () => {
      const k = modal.querySelector('#dcxKhach').value;
      const ds = don.filter(d => chuanTen(d.TenKhach) === chuanTen(k));
      modal.querySelector('#dcxBang').innerHTML = `
        <table><thead><tr><th style="width:34px"><input type="checkbox" id="dcxAll" checked></th><th>Ngày</th><th>Mã hàng</th><th>Màu</th>
          <th>SL đặt</th><th>ĐVT</th><th>Tồn kho</th><th>Trạng thái</th></tr></thead>
        <tbody>${ds.map(d => {
          const cai = slSangCai(d.SoLuongDat, d.DonVi, d.LoaiRi, d);
          const du = Number(d.TonCai) >= cai;
          return `<tr ${du ? '' : 'style="background:#fdecea;"'}>
            <td><input type="checkbox" class="dcx-chon" data-id="${d.DonID}" ${du ? 'checked' : ''} ${du ? '' : 'disabled title="Không đủ tồn kho"'}></td>
            <td>${fmtDate(d.ThoiGian)}</td><td>${escapeHtml(d.MaHang)}</td><td>${escapeHtml(d.TenMau || '')}</td>
            <td style="text-align:right;">${fmtNumber(d.SoLuongDat)}${cai !== Number(d.SoLuongDat) ? `<div style="font-size:11px;">= ${fmtNumber(cai)} ${escapeHtml(dvGoc(d.DonViCoBan, d.DonViQuyDoi))}</div>` : ''}</td>
            <td>${escapeHtml(d.DonVi || '')}</td>
            <td style="text-align:right;${du ? '' : 'color:#c0392b;font-weight:bold;'}">${fmtNumber(d.TonCai)} <span style="font-size:11px;color:#5f6368;">${escapeHtml(dvGoc(d.DonViCoBan, d.DonViQuyDoi))}</span></td>
            <td>${statusBadge(d.TrangThai)}${du ? '' : ' <span class="badge danger">Thiếu tồn</span>'}</td></tr>`;
        }).join('')}</tbody></table>`;
      const all = modal.querySelector('#dcxAll');
      all.addEventListener('change', () => modal.querySelectorAll('.dcx-chon:not([disabled])').forEach(c => { c.checked = all.checked; }));
    };
    modal.querySelector('#dcxKhach').addEventListener('change', veBang);
    /* Chọn sẵn khách: dò theo tên ĐÃ CHUẨN HOÁ chứ không gán thẳng .value.
       Gán .value một chuỗi không khớp option nào thì <select> im lặng nhảy về rỗng — đó chính là lúc
       bảng trống mà không có lời cảnh báo nào. Không dò ra thì giữ option đầu để còn dùng được. */
    if (khachSan) {
      const sel = modal.querySelector('#dcxKhach');
      /* v8.10: khachSan la TEN GOC (renderOrders truyen TenKhachGoc — xem ghi chu o do), nhung option
         trong <select> nay dung TEN DANH MUC lam value (vi da doi o dong tren). Do tim don co
         TenKhachGoc khop khachSan roi lay TenKhach (da doi) cua CHINH don do lam ten dai dien; khong
         tim duoc (don noi bo, ten goc = ten hien thi) thi dung thang khachSan nhu cu. */
      const dKhop = don.find(d => chuanTen(d.TenKhachGoc || d.TenKhach) === chuanTen(khachSan));
      const tenDaiDien = dKhop ? dKhop.TenKhach : khachSan;
      const op = Array.from(sel.options).find(o => chuanTen(o.value) === chuanTen(tenDaiDien));
      if (op) sel.value = op.value;
      else toast(`Khách "${khachSan}" không có đơn nào đang chờ xuất — đang hiện đơn của "${sel.value}".`, 'info');
    }
    veBang();
    modal.querySelector('#btnTiep').addEventListener('click', () => {
      const ids = Array.from(modal.querySelectorAll('.dcx-chon:checked')).map(c => Number(c.dataset.id));
      if (!ids.length) { toast('Chưa tích đơn nào.', 'error'); return; }
      const chon = don.filter(d => ids.includes(d.DonID));
      /* v7.26: CHẶN trộn nhiều nhà phân phối trong một phiếu. Đơn từ Đi tuyến ghi hóa đơn cho NPP của
         shop; tích lẫn shop của hai NPP thì phiếu chỉ lấy được MỘT NPP -> phần còn lại ghi sai công nợ
         mà không ai thấy. Thà chặn ngay, tách hai phiếu. */
      const nppSet = [...new Set(chon.filter(d => d.ShopID).map(d => String(d.NhaPhanPhoiID || 'kh_le')))];
      if (nppSet.length > 1) {
        toast('Các đơn đang tích thuộc NHIỀU nhà phân phối khác nhau — một phiếu bán hàng chỉ ghi cho một khách. Hãy tách thành nhiều phiếu.', 'error');
        return;
      }
      moPhieuBanHangNhieuTab(perm, chon);   // v9.91
    });
  }

  /* ---------- Form lên phiếu bán hàng (mới hoặc từ đơn đặt) ---------- */
  /* `phieuSua` = { header, chiTiet } khi SỬA phiếu đã có (v6.25.5); bỏ trống = lập phiếu mới. */
  /* ================================================================================================
     🔴 v9.91 — NHIỀU HOÁ ĐƠN CÙNG LÚC (Nguyen 23/11: "Thêm đc tab khác khi đang làm phiếu")

     Giống thanh "Hoá đơn 1 ✕ ⊕" của KiotViet: đang nhập dở một phiếu, bấm ⊕ mở phiếu thứ hai, nhảy
     qua nhảy lại, lưu từng cái một. Dùng cho khách đứng chờ mà có người khác chen ngang.

     CÁCH LÀM — giữ nguyên DOM của từng tab, chỉ ẩn/hiện:
       · MỘT modal, trong đó có thanh tab + nhiều <div class="bh-pane">, mỗi pane là MỘT lần gọi
         openPhieuBanHangForm() đầy đủ.
       · Đổi tab = đổi display, KHÔNG vẽ lại. Nhờ vậy mọi state (mảng dòng hàng, ô đang gõ, vị trí
         con trỏ, đơn khách đã gắn) nằm nguyên trong closure của lần gọi đó — không phải nghĩ ra
         cách lưu/khôi phục trạng thái, và không có đường nào làm lẫn số giữa hai phiếu.
       · id trong các pane trùng nhau là CHẤP NHẬN ĐƯỢC vì mọi tra cứu đều `pane.querySelector(...)`
         (đã grep cả file: không chỗ nào dùng document.getElementById trong form bán hàng).

     🔴 KHÔNG đụng gì tới lúc LƯU: mỗi tab gọi đúng API cũ với payload cũ. Nhiều tab chỉ là chuyện
     màn hình — không có khái niệm "lưu hàng loạt", không gom phiếu, không giữ nháp sau khi đóng.
     ================================================================================================ */
  async function moPhieuBanHangNhieuTab(perm, donChon, phieuSua) {
    const modal = openModal(`
      <div class="bh-tabbar" id="bhTabBar"></div>
      <div id="bhPanes"></div>`, { rong: true });
    /* v10.04: nới cửa sổ cho RIÊNG phiếu bán hàng (xem khối .modal-backdrop.bh-rong trong style.css).
       openModal trả về chính BACKDROP nên gắn class ở đây là sửa được cả đệm lẫn bề rộng modal. */
    modal.classList.add('bh-rong');
    const oTab = modal.querySelector('#bhTabBar');
    const oPanes = modal.querySelector('#bhPanes');
    const tabs = [];   // { id, nhan, pane, nut }
    let dem = 0;

    function veThanhTab() {
      oTab.innerHTML = tabs.map(t => `<button type="button" class="bh-tab${t.hien ? ' dang-xem' : ''}" data-tab="${t.id}">
          <span>${escapeHtml(t.nhan)}</span><span class="bh-tab-x" data-dong="${t.id}" title="Đóng hoá đơn này">✕</span>
        </button>`).join('')
        + `<button type="button" class="bh-tab-them" id="bhTabThem" title="Mở thêm một hoá đơn nữa (đang nhập dở vẫn giữ nguyên)">＋</button>`;
      oTab.querySelectorAll('.bh-tab').forEach(b => b.addEventListener('click', (e) => {
        if (e.target.classList.contains('bh-tab-x')) return;   // bấm ✕ thì để handler kia lo
        chon(b.dataset.tab);
      }));
      oTab.querySelectorAll('.bh-tab-x').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); dong(b.dataset.dong); }));
      oTab.querySelector('#bhTabThem').addEventListener('click', () => { themTab().catch(err => toast(err.message, 'error')); });
    }
    function chon(id) {
      tabs.forEach(t => { t.hien = String(t.id) === String(id); t.pane.style.display = t.hien ? '' : 'none'; });
      veThanhTab();
    }
    function dong(id) {
      const t = tabs.find(x => String(x.id) === String(id));
      if (!t) return;
      /* Có dòng hàng mà đóng = mất công nhập — phải hỏi. Đếm .bh-row trong CHÍNH pane đó. */
      if (t.pane.querySelectorAll('.bh-row').length && !confirm(`Đóng "${t.nhan}"? Các dòng hàng đang nhập dở sẽ mất.`)) return;
      t.pane.remove();
      tabs.splice(tabs.indexOf(t), 1);
      if (!tabs.length) { closeModal(); return; }   // đóng tab cuối = đóng cả cửa sổ
      chon(tabs[tabs.length - 1].id);
    }
    async function themTab(phieuSuaRieng, donChonRieng) {
      const id = ++dem;
      const pane = document.createElement('div');
      pane.className = 'bh-pane';
      oPanes.appendChild(pane);
      const t = {
        id,
        nhan: phieuSuaRieng ? ('Sửa ' + (phieuSuaRieng.header.SoPhieu || '')) : ('Hoá đơn ' + id),
        pane, hien: true
      };
      tabs.push(t);
      chon(id);
      try {
        await openPhieuBanHangForm(perm, donChonRieng || [], phieuSuaRieng || null, {
          veVao: (html) => { pane.innerHTML = html; return pane; },
          dongTab: () => {
            /* Gọi từ nút Hủy hoặc sau khi lưu xong. Không hỏi lại (lưu rồi thì còn gì mà mất). */
            t.pane.remove();
            tabs.splice(tabs.indexOf(t), 1);
            if (!tabs.length) closeModal(); else chon(tabs[tabs.length - 1].id);
          }
        });
      } catch (err) {
        // Dựng form hỏng (mất mạng giữa chừng...) thì gỡ tab rỗng đi, đừng để lại cái vỏ trắng.
        t.pane.remove(); tabs.splice(tabs.indexOf(t), 1);
        if (!tabs.length) closeModal(); else chon(tabs[tabs.length - 1].id);
        throw err;
      }
    }
    await themTab(phieuSua, donChon);
  }

  async function openPhieuBanHangForm(perm, donChon, phieuSua, khung) {
    // Số phiếu xem trước + tỷ lệ mặc định
    try {
      const r = (await apiGet('/api/banhang/next-sophieu')).data;
      if (r && r.tyLe) bhTyLe = r.tyLe;
      var soPhieuXem = r ? r.soPhieu : '';
    } catch (e) { var soPhieuXem = ''; }
    // Danh sách mã hàng + màu để thêm dòng thủ công (1 lần gọi, dùng cả 2 nhánh dữ liệu)
    const dItems = (await apiGet('/api/khohang/items')).data;
    const items = dItems.tongHop || [];
    const chiTietMau = dItems.chiTiet || [];
    /* v7.26 — ĐƠN LẤY TỪ ĐI TUYẾN: khách hàng của phiếu là NHÀ PHÂN PHỐI quản lý shop, không phải
       tên shop. Lý do nghiệp vụ: shop mua qua NPP nên công nợ + hóa đơn thuộc NPP; shop chỉ là điểm
       giao hàng (hiện riêng ở ô "Shop bán lẻ" và ghi vào phiếu). Nhân viên lấy đơn cũng tự điền.
       Shop KHÔNG thuộc NPP nào (bán lẻ trực tiếp) thì giữ nguyên tên shop làm khách. */
    const donDMS = (donChon || []).find(d => d.ShopID);
    const khachNPP = donDMS && donDMS.NhaPhanPhoiID ? {
      id: donDMS.NhaPhanPhoiID, ten: donDMS.TenNPP, sdt: donDMS.SDTNPP, diaChi: donDMS.DiaChiNPP
    } : null;
    const shopGiao = donDMS ? {
      id: donDMS.ShopID, ma: donDMS.MaShop, ten: donDMS.TenShop, diaChi: donDMS.DiaChiShop
    } : null;
    const nvkdTuDon = donDMS && donDMS.NhanVienID ? { id: donDMS.NhanVienID, ten: donDMS.TenNhanVien } : null;
    const khach0 = khachNPP ? khachNPP.ten : (donChon && donChon.length ? donChon[0].TenKhach : '');
    /* v8.07: đơn từ WEB có sẵn KhachHangIDLienKet (qua TaiKhoanKhach.KhachHangID — xem GET
       /donchoxuat) -> chọn sẵn khách trong danh mục THEO ID (chắc chắn), không so `TenKhachHang ===
       khach0` như trước (so chuỗi TUYỆT ĐỐI, một dấu cách/chữ hoa lệch với danh mục là chọn trượt,
       hiện "-- chọn khách trong danh mục --", KhachHangID rỗng — đúng lỗi Nguyen báo). Đơn nội bộ hoặc
       đơn NPP (Đi tuyến) không có cột này/đã có khachNPP riêng -> giữ hành vi cũ. */
    const khachHangId0 = khachNPP ? khachNPP.id
      : (donChon && donChon.length ? donChon[0].KhachHangIDLienKet : null);
    // v6.23.2: khách hàng chọn từ DANH MỤC (không gõ tự do) — kèm SĐT/địa chỉ để in thẳng lên phiếu.
    const dsKhach = await apiGet('/api/danhmuc/khachhang').then(r => r.data || []).catch(() => []);
    /* v7.24: SHOP BÁN LẺ + NHÂN VIÊN KINH DOANH (phân hệ Đi tuyến) để tính doanh số nhân viên.
       Chưa chạy migration_v686/v687 hoặc tài khoản chưa có quyền DMS thì .catch trả rỗng -> hai ô này
       ẩn đi, form phiếu bán hàng chạy y như trước (không được để một phân hệ mới làm vỡ phiếu bán). */
    const dmsShop = await apiGet('/api/dms/shop').then(r => r.data || []).catch(() => []);
    const dmsNV = await apiGet('/api/dms/danhmuc').then(r => (r.data || {}).nhanVien || []).catch(() => []);
    /* ================================================================================================
       v8.70.2 — CHƯƠNG TRÌNH KHUYẾN MÃI điền sẵn %CK shop theo NGÀY BÁN.

       ⚠️ Backend chỉ lấy %KM khi ô %CK gửi lên TRỐNG — mà form này LUÔN gửi một con số. Nếu đây
       không điền sẵn thì chương trình khuyến mãi coi như không tồn tại ở màn lập phiếu: vẫn bán
       33%, ChuongTrinhID luôn NULL, và người lập phiếu không hề thấy có khuyến mãi.
       Người dùng GÕ ĐÈ lên ô %CK = cố ý đặt giá khác ⇒ dòng đó KHÔNG gắn chương trình nữa
       (backend chỉ ghi ChuongTrinhID khi con số gửi lên khớp đúng %KM).
       ================================================================================================ */
    let kmMap = {};
    const ngayBan0 = phieuSua ? String(phieuSua.header.NgayBan).slice(0, 10) : homNayISO();
    try { kmMap = (await apiGet('/api/khuyenmai/ap-dung?ngay=' + ngayBan0)).data || {}; } catch (e) { kmMap = {}; }
    const kmCua = (maHangId) => (maHangId ? kmMap[String(maHangId)] : null) || null;
    /* %CK mặc định của một mã: có khuyến mãi thì lấy %KM, không thì CK dùng chung. */
    const ckMacDinh = (maHangId) => { const k = kmCua(maHangId); return k ? k.PhanTramCK : bhTyLe.shop; };
    const nhanKMHtml = (r) => {
      const k = kmCua(r.maHangId);
      if (!k || Number(r.ckShop) !== Number(k.PhanTramCK)) return '';
      return `<div style="font-size:10px;font-weight:600;color:#c0392b;line-height:1.2;margin-top:2px;">🎁 ${escapeHtml(k.TenChuongTrinh)}</div>`;
    };
    let idx = 0;
    /* v6.23.2: mọi dòng nhập theo CÁI, cột quy đổi hiện RI (yêu cầu: "Số lượng thể hiện cái, đơn vị
       quy đổi là ri") — kể cả dòng lấy từ đơn đặt ghi đơn vị Ri thì cũng quy về Cái ở đây.
       v6.25.4: CÙNG mã hàng + CÙNG màu (của cùng 1 khách) mà khách đặt NHIỀU LẦN thì GỘP thành 1 DÒNG,
       cộng số lượng; giữ danh sách đơn (`donIDs`) để lưu phiếu và khi hủy phiếu trả đúng tất cả đơn đó. */
    const gopDon = new Map();
    (donChon || []).forEach(d => {
      const k = d.MaHangID + '|' + d.MauSacID;
      const cai = slSangCai(d.SoLuongDat, d.DonVi, d.LoaiRi, d);
      if (!gopDon.has(k)) {
        gopDon.set(k, {
          idx: ++idx, maHangId: d.MaHangID, mauSacId: d.MauSacID, maHang: d.MaHang, tenHang: d.TenHang,
          tenMau: d.TenMau, soLuong: 0, donVi: 'Cái', loaiRi: d.LoaiRi, donViCoBan: d.DonViCoBan, donViQuyDoi: d.DonViQuyDoi,
          giaBanLe: d.GiaBan, ckShop: ckMacDinh(d.MaHangID), donIDs: [], moTaDon: [],
          slDatCai: 0   // v9.50: tổng SL khách đặt (ĐVT chính) — mốc cho lưới "giao thiếu" khi quét mã vạch
        });
      }
      const g = gopDon.get(k);
      g.soLuong += cai;
      g.slDatCai += cai;
      g.donIDs.push(d.DonID);
      g.moTaDon.push(`#${d.DonID} ${fmtNumber(d.SoLuongDat)} ${d.DonVi}`);
    });
    let dongBanDau = [...gopDon.values()].map(g => ({
      ...g,
      slDonGoc: g.donIDs.length > 1 ? `gộp ${g.donIDs.length} đơn: ${g.moTaDon.join(' + ')}` : g.moTaDon[0]
    }));
    /* v6.25.5: khi SỬA, cộng bù phần tồn mà chính phiếu này đang giữ vào con số "khả dụng" hiển thị —
       nếu không, người dùng thấy "khả dụng 0" dù thực tế sửa tăng vẫn được (backend hoàn tồn trước). */
    const buTon = new Map();
    if (phieuSua) {
      (phieuSua.chiTiet || []).forEach(c => {
        const k = c.MaHangID + '|' + c.MauSacID;
        const heSo = Number(c.LoaiRi) || 1;
        const laRi = donViChinhLaGop(c);   // v6.31
        const slChinh = laRi ? Math.round((Number(c.SoLuongCai) || 0) / heSo) : (Number(c.SoLuongCai) || 0);
        buTon.set(k, (buTon.get(k) || 0) + slChinh);
        buTon.set('mh' + c.MaHangID, (buTon.get('mh' + c.MaHangID) || 0) + slChinh);
      });
    }
    // v6.25.5: SỬA phiếu -> nạp lại các dòng đã lưu (SL luôn theo CÁI như lúc lập phiếu).
    if (phieuSua) {
      dongBanDau = (phieuSua.chiTiet || []).map(c => {
        /* v7.58: ưu tiên `DonIDsThat` — CHỈ đơn thật của khách. Đơn PHẢN CHIẾU (do chính phiếu này
           sinh ra cho dòng bán thẳng) không phải đơn khách đặt: để nó vào đây thì dòng bị khóa mã
           hàng, hiện nhãn "từ 1 đơn: #456" sai sự thật, và id đó bị gửi ngược lên lúc lưu (backend
           đã gỡ đơn đó ra rồi ⇒ lỗi khóa ngoại). Backend cũ chưa trả trường này thì lùi về cách cũ. */
        const ids = String(c.DonIDsThat != null ? c.DonIDsThat : (c.DonIDs || c.DonID || ''))
          .split(',').map(x => parseInt(x, 10)).filter(x => x > 0);
        return {
          idx: ++idx, maHangId: c.MaHangID, mauSacId: c.MauSacID, maHang: c.MaHang, tenHang: c.TenHang,
          tenMau: c.TenMau, soLuong: Number(c.SoLuongCai) || 0, donVi: 'Cái', loaiRi: c.LoaiRi, donViCoBan: c.DonViCoBan, donViQuyDoi: c.DonViQuyDoi,
          /* v8.70.2: SỬA phiếu đã lưu -> giữ NGUYÊN %CK đã chốt lúc bán (đánh dấu `ckTuTay`), không
             để chương trình khuyến mãi hiện hành ghi đè làm đổi tiền của một phiếu đã phát hành. */
          giaBanLe: c.GiaBanLe, ckShop: c.PhanTramCKShop, ckTuTay: true, donIDs: ids,
          slDonGoc: ids.length ? `từ ${ids.length} đơn: ${ids.map(x => '#' + x).join(', ')}` : ''
        };
      });
    }
    let dong = dongBanDau.slice();
    // v7.17: các đơn khách người dùng chọn HỦY LUÔN khi xóa dòng khỏi phiếu (gửi kèm lúc lưu).
    const donHuyList = [];

    const noiDungForm = `
      <h3>${phieuSua ? 'Sửa phiếu bán hàng ' + escapeHtml(phieuSua.header.SoPhieu)
        : 'Lập phiếu bán hàng ' + (soPhieuXem ? '<span style="font-size:13px;color:#5f6368;">(số phiếu dự kiến: ' + escapeHtml(soPhieuXem) + ')</span>' : '')}</h3>
      ${phieuSua ? '<div class="empty-hint" style="text-align:left;">Lưu xong hệ thống sẽ <b>hoàn tồn theo phiếu cũ rồi trừ lại theo số mới</b>, các đơn khách đặt gắn phiếu cũng được gắn lại — số phiếu giữ nguyên.</div>' : ''}
      <form id="fBH">
        ${/* 🔴 v9.89 (Nguyen 23/11, theo giao diện KiotViet): BỐ CỤC 2 CỘT — bảng dòng hàng chiếm
             hết bên TRÁI, thông tin khách + tổng tiền + nút Lưu dồn sang CỘT PHẢI.

             Thay đổi THẬT SỰ duy nhất về cấu trúc: chân phiếu (TỔNG CỘNG → CK NPP → TỔNG TIỀN HÀNG
             → THUẾ GTGT → TỔNG SAU THUẾ → bằng chữ) rời khỏi <tbody> của bảng dòng hàng để sang cột
             phải, vì <tr> không đặt ngoài <table> được. Đã kiểm trước khi làm:
               · chanPhieuHtml() CHỈ được veDong() dùng — bản in (inPhieuBanHangDayDu, printPhieuBanHang)
                 dựng HTML riêng, KHÔNG gọi hàm này ⇒ mẫu in Word không đụng tới.
               · grep backend/utils/kiem_*.js: KHÔNG bộ kiểm nào bám vào .bh-chan / chanPhieuHtml /
                 #bhTongHang / #bhDong. Bộ kiểm quét mã vạch chỉ ràng "#bhThem đứng ngay trước #bhQuet"
                 và dòng nối sự kiện #bhQuet — cả hai vẫn nằm nguyên trong bảng.
             MỌI id/class/name/payload giữ nguyên, tinhTong() không sửa một dòng. */''}
        ${/* v9.91: thêm class "co-dinh" — LUÔN 2 cột, cột phải KHÔNG BAO GIỜ xuống dưới, mỗi cột cuộn
             riêng (Nguyen 23/11). Màn hẹp thì cuộn NGANG chứ không xếp chồng — đó là hệ quả cố ý của
             yêu cầu "cố định bất kể độ phân giải nào". Phiếu nhập kho KHÔNG có class này, vẫn tự
             xuống 1 cột khi hẹp như v9.89. */''}
        <div class="phieu-2cot co-dinh">
        <div class="p2-trai">
          <div class="form-row" style="margin:0;"><label>Dòng hàng</label>
            <div id="bhDong"></div>
          </div>
          ${/* 🔴 v9.92 (Nguyen 23/11: "Ghi chú cho 1 hàng cuối cùng cố định ở bên cột chọn hàng hóa"):
               ô Ghi chú nằm ở ĐÁY cột trái và GHIM lại (position:sticky, lớp .p2-ghichu) — cuộn bảng
               hàng dài đến đâu nó vẫn thấy. Ghi chú thường là lời dặn giao hàng, gõ lúc nào cũng được
               nên phải luôn trong tầm tay.
               Đây là ô name="ghiChu" DUY NHẤT của form — ô cũ bên cột phải đã gỡ. */''}
          <div class="form-row p2-ghichu"><label>Ghi chú</label>
            <input name="ghiChu" autocomplete="off" placeholder="VD: giao thứ 5, gọi trước khi đến..." value="${escapeHtml(phieuSua ? (phieuSua.header.GhiChu || '') : '')}"></div>
        </div>
        <aside class="p2-phai">
        <div class="form-grid">
          <div class="form-row"><label>Ngày bán *</label><input type="date" name="ngayBan" required value="${phieuSua ? String(phieuSua.header.NgayBan).slice(0, 10) : homNayISO()}"></div>
          <div class="form-row"><label>Khách hàng *</label>
            <div style="display:flex;gap:6px;">
              ${/* v6.25.5: khi SỬA phải chọn sẵn đúng khách của phiếu, kẻo lưu lại làm mất KhachHangID. */''}
              <select id="bhKhachSel" style="flex:1;"><option value="">-- chọn khách trong danh mục --</option>${dsKhach.map(k => `<option value="${k.KhachHangID}" ${(phieuSua ? String(k.KhachHangID) === String(phieuSua.header.KhachHangID) : (khachHangId0 ? String(k.KhachHangID) === String(khachHangId0) : k.TenKhachHang === khach0)) ? 'selected' : ''}>${escapeHtml(k.TenKhachHang)}${k.SDT ? ' · ' + escapeHtml(k.SDT) : ''}</option>`).join('')}</select>
              <button type="button" class="btn small secondary" id="bhThemKhach">+ Khách mới</button>
            </div>
            <input type="hidden" name="khachHangId" id="bhKhachId" value="${phieuSua ? (phieuSua.header.KhachHangID || '') : (khachNPP ? khachNPP.id : '')}">
            <input name="tenKhach" id="bhKhach" required readonly value="${escapeHtml(phieuSua ? phieuSua.header.TenKhach : khach0)}" placeholder="Chọn khách ở trên" style="margin-top:4px;">
            ${/* v6.69: KHÓA ô tên (readonly) — trước đây gõ sửa được sau khi đã chọn ở dropdown, lệch
                 một khoảng trắng hay một chữ hoa là công nợ tách khách đó thành hai dòng. Ô cùng vai
                 trò ở "Lên đơn đặt hàng" vốn đã readonly, đây là chỗ duy nhất còn hở.
                 Cần tên khác danh mục thì thêm khách mới ở Danh mục rồi chọn lại.
                 v9.92: dòng chú thích "Công nợ nhóm theo TÊN KHÁCH" ĐÃ GỠ theo yêu cầu Nguyen 23/11
                 ("bỏ hết dòng chú thích") — luật vẫn y nguyên, chỉ thôi nhắc trên màn. */''}
          </div>
          ${/* 🔴 v9.92 (Nguyen 23/11: "Sđt và địa chỉ khi chọn khách mới hiện ra, ko nhập"):
               hai ô này nay CHỈ ĐỌC và CHỈ HIỆN khi đã chọn khách — số liệu lấy thẳng từ danh mục.
               Vẫn là input (readonly) chứ không phải chữ thường, để FormData vẫn gửi sdt/diaChi
               đúng như trước; đổi sang thẻ span là payload mất hai trường, phiếu in trống địa chỉ.
               Sửa SĐT/địa chỉ thì sửa ở Danh mục khách hàng — một nguồn, không lệch giữa các phiếu. */''}
          <div class="form-row" id="bhKhachTT" style="display:none;">
            <label>SĐT · Địa chỉ <span style="font-weight:400;color:#5f6368;">(theo danh mục)</span></label>
            <input name="sdt" id="bhSDT" readonly value="${escapeHtml(phieuSua ? (phieuSua.header.SDT || '') : (khachNPP ? (khachNPP.sdt || '') : ''))}">
            <input name="diaChi" id="bhDiaChi" readonly style="margin-top:4px;" value="${escapeHtml(phieuSua ? (phieuSua.header.DiaChi || '') : (khachNPP ? (khachNPP.diaChi || '') : ''))}">
          </div>
          ${/* 🔴 v9.91 (Nguyen 23/11: "Tạm thời ẩn trường shop bán lẻ và nhân viên kinh doanh đi").
               ẨN KHỎI MẮT, KHÔNG BỎ KHỎI PHIẾU: đổi hai thẻ select thành input type=hidden, giữ
               nguyên name + giá trị đang có.
               VÌ SAO KHÔNG XÓA HẲN: payload v7.24 đọc kiểu "có trường thì gửi, không có thì gửi
               undefined" — trường biến mất thì máy chủ hiểu là "giữ nguyên". Nghe thì an toàn, nhưng
               hai giá trị ĐƯỢC ĐIỀN SẴN cho phiếu MỚI (shop của đơn lấy tại shop, NVKD từ Đi tuyến)
               sẽ mất trắng — doanh số NVKD hụt mà không ai thấy. Giữ hidden thì cả phiếu mới lẫn
               phiếu sửa đều đi đúng như trước, chỉ là người dùng không còn thấy ô.
               Bỏ ẩn: đổi lại thành thẻ select như trước v9.91 (git log file này).
               (Khối này nằm TRONG template literal nên tuyệt đối không có dấu backtick — bài học
               v7.98 / v8.73: backtick trong comment kiểu này cắt đứt template, sập cả phân hệ.) */''}
          ${dmsShop.length ? `<input type="hidden" name="shopId" value="${escapeHtml(String(phieuSua ? (phieuSua.header.ShopID || '') : (shopGiao ? shopGiao.id : '')))}">` : ''}
          ${dmsNV.length ? `<input type="hidden" name="nhanVienId" value="${escapeHtml(String(phieuSua ? (phieuSua.header.NhanVienID || '') : (nvkdTuDon ? nvkdTuDon.id : '')))}">` : ''}
          ${shopGiao ? `<div class="form-row" style="grid-column:1/-1;"><div class="empty-hint" style="text-align:left;">Đơn lấy tại shop <b>${escapeHtml(shopGiao.ma + ' · ' + shopGiao.ten)}</b>${shopGiao.diaChi ? ' — ' + escapeHtml(shopGiao.diaChi) : ''}. Hóa đơn/công nợ ghi cho <b>${escapeHtml(khachNPP ? khachNPP.ten : 'chính shop')}</b>.</div></div>` : ''}
          ${/* v7.59: GỬI MẪU / CHO KHÁCH MƯỢN.
               Chỉ là CỜ ĐÁNH DẤU — phiếu vẫn trừ tồn và vẫn vào công nợ y hệt phiếu bán bình thường,
               không một phép tính tiền nào đổi. Nhờ cờ này mà trả lời được "mẫu này đã gửi cho khách
               đó chưa, còn bao nhiêu chưa trả". Khách trả mẫu thì làm PHIẾU NHẬP LẠI (hoàn tồn + TRỪ
               công nợ), KHÔNG phải phiếu nhập kho — phiếu nhập kho không chạm tới công nợ khách.
               v9.92: dòng chú thích dài dưới ô tích ĐÃ GỠ (Nguyen: "bỏ hết dòng chú thích"). Nghiệp
               vụ không đổi một ly; nội dung đó vẫn nằm ở TRIEN_KHAI và trong chính ghi chú này. */''}
          <div class="form-row" style="grid-column:1/-1;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" name="laHangMau" id="bhLaHangMau" style="width:auto;margin:0;"
                ${phieuSua && Number(phieuSua.header.LaHangMau) === 1 ? 'checked' : ''}>
              <span>Gửi mẫu / cho khách mượn</span>
            </label>
          </div>
          ${/* Khối NHẮC "khách này đang giữ mẫu" KHÔNG phải chú thích tĩnh — nó là cảnh báo theo dữ
               liệu thật, giữ lại. */''}
          <div class="form-row" id="bhNhacMauBox" style="grid-column:1/-1;display:none;"></div>
          ${/* v9.92: ô GHI CHÚ đã chuyển sang CỘT TRÁI, ghim dưới đáy bảng hàng (Nguyen 23/11:
               "Ghi chú cho 1 hàng cuối cùng cố định ở bên cột chọn hàng hóa"). Xem .p2-trai ở trên.
               ⚠️ ĐỪNG để lại một ô name="ghiChu" thứ hai ở đây — FormData lấy ô ĐẦU TIÊN, người dùng
               gõ vào ô kia sẽ mất trắng (đúng lỗi v6.75 đã vấp). */''}
          ${/* v6.24: ô %CK NPP và %VAT đã CHUYỂN XUỐNG chân bảng dòng hàng (đúng khuôn mẫu Word) —
               đừng để 2 nơi cùng id, form sẽ lấy nhầm ô. CK NPP mặc định 0 (khách shop); khách NPP
               bấm nút "Áp 17%" ngay tại chân bảng. */''}
        </div>
        ${/* v9.89: chân phiếu dời từ trong <tbody> ra đây. GIỮ NGUYÊN từng id một — tinhTong() chỉ
             ghi textContent vào các id này nên không phải sửa gì; thứ tự dòng cũng giữ y như mẫu
             Word cũ (TỔNG CỘNG → CK NPP → TỔNG TIỀN HÀNG → THUẾ GTGT → TỔNG SAU THUẾ → bằng chữ). */''}
        <div class="p2-tien"><span>Tổng số lượng</span><span id="bhTongSL"></span></div>
        <div class="p2-tien"><span>TỔNG CỘNG</span><span id="bhTongHang"></span></div>
        <div class="p2-tien"><span>CK NPP
            <input type="number" name="ckNPP" id="bhCKNPP" step="0.01" min="0" max="100" value="${phieuSua ? phieuSua.header.PhanTramCKNPP : 0}" style="width:60px;">%
            <button type="button" class="btn small secondary" id="bhApNPP" style="padding:2px 6px;">Áp ${fmtNumber(bhTyLe.npp)}%</button>
          </span><span id="bhTienCK"></span></div>
        <div class="p2-tien"><span><b>TỔNG TIỀN HÀNG</b></span><span id="bhTruocVAT"></span></div>
        <div class="p2-tien"><span>THUẾ GTGT
            <input type="number" name="vat" id="bhVAT" step="0.01" min="0" max="100" value="${phieuSua ? phieuSua.header.PhanTramVAT : bhTyLe.vat}" style="width:60px;">%
          </span><span id="bhTienVAT"></span></div>
        <div class="p2-tien p2-chot"><span>TỔNG TIỀN SAU THUẾ</span><span id="bhTongTT"></span></div>
        <div id="bhBangChu" style="font-style:italic;color:#5f6368;font-size:12px;padding-top:4px;"></div>
        ${/* v6.75: ô Ghi chú CŨ ở dưới bảng đã GỠ — đã chuyển lên sau Địa chỉ. Để hai ô cùng
             name="ghiChu" thì FormData lấy ô ĐẦU TIÊN, người dùng gõ vào ô dưới sẽ mất trắng. */''}
        <button type="submit" class="btn p2-luu">${phieuSua ? 'Lưu thay đổi & tính lại tồn kho' : 'Lưu phiếu & trừ tồn kho'}</button>
        </aside>
        </div>
        <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancel">Hủy</button></div>
      </form>`;
    /* 🔴 v9.91 (Nguyen 23/11: "Thêm đc tab khác khi đang làm phiếu"): form này nay vẽ được ở HAI nơi —
         · `khung` rỗng  → mở modal riêng y như trước (đường cũ, không ai phải đổi).
         · có `khung`    → vẽ vào MỘT PANE của khung nhiều tab (moPhieuBanHangNhieuTab bên dưới).
       Mẹo giữ diff nhỏ: vẫn đặt tên biến là `modal`, chỉ đổi thứ nó trỏ tới. Đã grep cả file: MỌI chỗ
       dùng `modal.` đều là querySelector/querySelectorAll — không chỗ nào cần nó phải là backdrop.
       Nhờ vậy ~900 dòng phía dưới KHÔNG phải sửa một ký tự, và id trùng nhau giữa các pane cũng vô
       hại vì mọi tra cứu đều bị giới hạn trong pane của chính nó. */
    /* { rong: true } — 2 cột cố định cần ~820px, modal cỡ thường bóp mất cột phải. */
    const modal = khung ? khung.veVao(noiDungForm) : openModal(noiDungForm, { rong: true });
    /* v10.04: đường MỘT PHIẾU (không qua khung nhiều tab) cũng phải rộng như nhau — nếu chỉ gắn ở
       moPhieuBanHangNhieuTab thì mở phiếu lẻ lại về 1240px, hai đường cùng một form mà khác bề ngang.
       Ở nhánh này biến modal CHÍNH LÀ backdrop (openModal trả về backdrop); nhánh có khung thì
       backdrop đã được moPhieuBanHangNhieuTab gắn class rồi, nên không cần tra DOM. */
    if (!khung) modal.classList.add('bh-rong');
    /* Hủy: ở chế độ nhiều tab là ĐÓNG TAB NÀY (các tab khác còn nguyên), không phải đóng cả cửa sổ. */
    const dongChoNay = () => { if (khung) khung.dongTab(); else closeModal(); };
    modal.querySelector('#btnCancel').addEventListener('click', dongChoNay);

    /* v6.23.2: KẺ BẢNG khi nhập (trước là các ô xếp hàng ngang, nhìn không biết ô nào là gì). */
    function dongHtml(r, i) {
      const tuDon = !!(r.donIDs && r.donIDs.length);
      /* 🔴 v10.14 (Nguyen 26/11: *"giao diện ở mobile phần lập phiếu bán hàng để hiển thị hết được
         các trường thông tin"*): mỗi <td> mang `data-nhan` = TÊN CỘT. Màn rộng không dùng tới (nhãn
         nằm ở <thead>); màn ≤ 860px thì style.css ẩn <thead>, đổi mỗi dòng thành MỘT THẺ và in nhãn
         này bằng `content: attr(data-nhan)` — hết cuộn ngang 940px trên điện thoại.
         ⚠️ Thêm cột mới thì NHỚ gắn `data-nhan` cho nó, không thì trên điện thoại ô đó không có tên. */
      return `<tr class="bh-row" data-idx="${r.idx}" ${tuDon ? 'style="background:#f1f8f1;"' : ''}>
        <td data-nhan="Dòng" style="text-align:center;">${i + 1}</td>
        <td data-nhan="Mã hàng">${tuDon
          ? `<b>${escapeHtml(r.maHang)}</b><div style="font-size:11px;color:#137333;">${escapeHtml(r.slDonGoc || '')}</div>`
          : `<select class="bh-mahang" style="width:100%;"><option value="">-- chọn mã hàng --</option>${items.map(it => `<option value="${it.MaHangID}" ${String(r.maHangId) === String(it.MaHangID) ? 'selected' : ''}>${escapeHtml(it.MaHang + ' · ' + it.TenHang)} (khả dụng ${fmtNumber(Number(it.TonKhaDungThuc != null ? it.TonKhaDungThuc : it.TonKhaDung) + (buTon.get('mh' + it.MaHangID) || 0))} ${escapeHtml(it.DonViCoBan || 'Cái')})</option>`).join('')}</select>`}</td>
        ${/* v7.16: dòng LẤY TỪ ĐƠN KHÁCH giờ VẪN ĐỔI ĐƯỢC MÀU (trước là chữ, không sửa được).
             Nghiệp vụ thật: khách đặt màu xanh, hết xanh nên giao màu đen — phải sửa được màu NGAY
             trên phiếu và GIỮ liên kết đơn. Trước đây phải xóa dòng rồi thêm lại thủ công: mất liên
             kết đơn, đơn treo ở màu cũ, mà vào sửa đơn thì bị chặn "đã có phiếu bán hàng" = bế tắc.
             MÃ HÀNG vẫn để chữ: đổi mã hàng là đơn khác hẳn, phải hủy phiếu/lập đơn mới. */''}
        <td class="bh-o-mau" data-nhan="Màu">${`<select class="bh-mau" style="width:100%;"><option value="">-- màu --</option></select>`}${tuDon ? `<div style="font-size:11px;color:#137333;">khách đặt: ${escapeHtml(r.tenMau || '')}</div>` : ''}</td>
        <td data-nhan="Số lượng" style="white-space:nowrap;"><input type="number" class="bh-sl" step="1" min="0" style="width:66px;" value="${r.soLuong != null ? r.soLuong : ''}">
          <span class="bh-dvt" style="font-size:11px;color:#5f6368;">${escapeHtml(dvGoc(r.donViCoBan, r.donViQuyDoi))}</span></td>
        <td class="bh-ri" data-nhan="Quy đổi" style="text-align:right;font-size:12px;color:#5f6368;"></td>
        <td data-nhan="Giá bán lẻ"><input type="number" class="bh-gia" step="0.01" min="0" style="width:105px;" value="${r.giaBanLe != null ? r.giaBanLe : ''}"></td>
        <td data-nhan="% CK shop"><input type="number" class="bh-ck" step="0.01" min="0" max="100" style="width:64px;" value="${r.ckShop != null ? r.ckShop : bhTyLe.shop}">
          <span class="bh-km">${nhanKMHtml(r)}</span></td>
        <td class="bh-giaban" data-nhan="Giá bán" style="text-align:right;"></td>
        <td class="bh-tt" data-nhan="Thành tiền" style="text-align:right;font-weight:bold;"></td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn small secondary bh-them-duoi" title="Thêm 1 dòng ngay dưới dòng này" style="padding:2px 6px;">+</button>
          <button type="button" class="btn small danger bh-xoa" style="padding:2px 6px;">✕</button></td>
      </tr>`;
    }
    /* v6.24: chân phiếu (Tổng cộng → CK NPP → Tổng tiền TT → VAT → Tổng sau VAT) từng nằm NGAY
       TRONG bảng nhập, đúng khuôn mẫu Word — nhìn một mạch từ dòng hàng xuống tổng tiền.
       🔴 v9.89: đã DỜI RA CỘT PHẢI (xem khối ghi chú đầu openModal). Lý do kỹ thuật: <tr> không đặt
       ngoài <table> được. Hàm chanPhieuHtml() vì vậy BỎ HẲN — không để lại hàm chết, kẻo lần sau
       có người gọi lại và sinh ra HAI chỗ cùng id. Bản in không liên quan (dựng HTML riêng).
       v8.06 cũ: data-tong từng dùng để cột STT tự đánh số không nhầm vào các dòng tổng — ra khỏi
       bảng rồi thì không còn chuyện đó nữa. */
    function veDong() {
      /* v9.56 (Nguyen 14/11: "cột mã hàng để thể hiện dài ô theo chữ cái của mã hàng — hiện đang ngắn quá"):
         mọi cột khác ghim px, nên trên màn hẹp (máy tính bảng) cột Mã hàng là cột DUY NHẤT bị bóp — ô chọn
         chỉ còn vài ký tự. Nay cột rộng tối thiểu theo MÃ DÀI NHẤT trong danh mục (≈9,5px/ký tự + chỗ
         cho mũi tên), bảng cuộn ngang thay vì bóp. */
      const maDaiNhat = items.reduce((m, it) => Math.max(m, String(it.MaHang || '').length), 0);
      const rongMaHang = Math.min(420, Math.max(150, Math.round(maDaiNhat * 9.5) + 48));
      /* 🔴 v10.05 (Nguyen 24/11: *"Cột mầu ko hiện ra. Cho rộng theo tên hoặc xuống dòng"*):
         `width:` trên <th> chỉ là GỢI Ý MỀM. Khi tổng bề ngang các cột vượt chỗ trống, trình duyệt bóp
         đúng ô nào CO ĐƯỢC NHẤT — ô Màu chứa <select style="width:100%"> nên co về gần 0 (đúng ảnh gửi:
         chỉ còn chữ "N"). Các cột số không bị vì bên trong là <input> có bề ngang px cứng.
         ⇒ Đổi sang `min-width` = SÀN CỨNG: thiếu chỗ thì bảng CUỘN NGANG (#bhDong đã có overflow-x)
         chứ không bóp cột nào về 0. Rộng theo TÊN MÀU DÀI NHẤT trong danh mục màu của phiếu, kẹp
         130…260px — cùng cách làm với cột Mã hàng (v9.56), và ô Màu cho XUỐNG DÒNG (xem style.css
         .bh-o-mau) nên tên dài vẫn đọc được mà không cần nới cột thêm nữa. */
      const mauDaiNhat = (chiTietMau || []).reduce((m, c) => Math.max(m, String(c.TenMau || '').length), 0);
      const rongMau = Math.min(260, Math.max(130, Math.round(mauDaiNhat * 8.5) + 42));
      modal.querySelector('#bhDong').style.overflowX = 'auto';
      modal.querySelector('#bhDong').innerHTML = `<table style="width:100%;">
          <thead><tr style="text-align:center;">
            <th style="width:34px;">STT</th><th style="min-width:${rongMaHang}px;">Mã hàng</th><th style="min-width:${rongMau}px;">Màu</th>
            ${/* v6.27: mỗi dòng một mã hàng nên ĐVT khác nhau — hiện ĐVT ngay cạnh ô số lượng. */''}
            <th style="width:104px;">Số lượng</th><th style="width:80px;">Quy đổi</th>
            <th style="width:115px;">Giá bán lẻ<div style="font-weight:400;font-size:10px;">(đ/ĐVT chính)</div></th>
            <th style="width:74px;">% CK shop</th><th style="width:100px;">Giá bán</th>
            <th style="width:110px;">Thành tiền</th><th style="width:40px;"></th></tr></thead>
          <tbody id="bhTbody">${dong.map(dongHtml).join('')
            || '<tr class="bh-trong"><td colspan="10" class="empty-hint">Chưa có dòng nào — bấm "+ Thêm dòng hàng".</td></tr>'}
            ${/* v6.25.3: nút thêm dòng nằm NGAY DƯỚI dòng cuối (trong bảng), không phải dưới chân phiếu
                 — thêm xong là gõ tiếp được ngay, không phải cuộn tìm nút. */''}
            <tr class="bh-them-row"><td colspan="10" style="padding:4px;">
              <button type="button" class="btn small secondary" id="bhThem">+ Thêm dòng hàng</button>
              ${/* v9.50: quét mã vạch trên tem bằng camera máy tính bảng — mỗi lần quét +1 Ri. */''}
              <button type="button" class="btn small secondary" id="bhQuet" title="Quét mã vạch trên tem bằng camera — mỗi lần quét cộng 1 Ri vào dòng của mã đó">📷 Quét mã vạch (+1 Ri/lần)</button></td></tr>
            </tbody></table>`;
      modal.querySelectorAll('.bh-row').forEach(noiDayDong);
      // Nút thêm dòng nằm TRONG bảng -> phải nối dây lại mỗi lần vẽ lại bảng.
      modal.querySelector('#bhThem').addEventListener('click', () => themDongMoi());
      modal.querySelector('#bhQuet').addEventListener('click', () => { quetMaVachThemHang().catch(err => toast(err.message, 'error')); });
      tinhTong();
    }
    /* 🔴 v9.89: ba ô này giờ ở CỘT PHẢI (ngoài bảng) nên vẽ ĐÚNG MỘT LẦN cùng modal ⇒ nối dây MỘT
       LẦN ở đây, KHÔNG để trong veDong(). Để nguyên trong veDong() thì mỗi lần vẽ lại bảng là chồng
       thêm một handler lên cùng phần tử — gõ 1 ký tự chạy tinhTong() nhiều lần, càng lúc càng chậm. */
    modal.querySelector('#bhCKNPP').addEventListener('input', tinhTong);
    modal.querySelector('#bhVAT').addEventListener('input', tinhTong);
    modal.querySelector('#bhApNPP').addEventListener('click', () => {
      modal.querySelector('#bhCKNPP').value = bhTyLe.npp; tinhTong();
    });
    /* v6.24: THÊM DÒNG = chèn 1 <tr> vào bảng đang có (không vẽ lại cả bảng) -> giữ nguyên số đang gõ,
       không mất vị trí con trỏ, và chân phiếu vẫn nằm dưới cùng. */
    /* `sauIdx` = chèn NGAY DƯỚI dòng có idx đó (nút "+" trên từng dòng); bỏ trống = thêm vào cuối. */
    function themDongMoi(sauIdx) {
      // Dòng mới chưa chọn mã -> chưa biết có khuyến mãi không; %CK được điền lại khi chọn mã hàng.
      const r = { idx: ++idx, maHangId: '', mauSacId: '', soLuong: '', donVi: 'Cái', donViCoBan: '', ckShop: bhTyLe.shop };
      const viTri = sauIdx != null ? dong.findIndex(x => String(x.idx) === String(sauIdx)) : -1;
      if (viTri >= 0) dong.splice(viTri + 1, 0, r); else dong.push(r);
      const trong = modal.querySelector('.bh-trong');
      if (trong) trong.remove();
      const truoc = viTri >= 0
        ? modal.querySelector(`.bh-row[data-idx="${sauIdx}"]`)
        : modal.querySelector('.bh-them-row');
      if (viTri >= 0) truoc.insertAdjacentHTML('afterend', dongHtml(r, 0));
      else truoc.insertAdjacentHTML('beforebegin', dongHtml(r, 0));
      const trMoi = modal.querySelector(`.bh-row[data-idx="${r.idx}"]`);
      noiDayDong(trMoi);
      danhSoLaiSTT();
      tinhTong();
      const oDau = trMoi.querySelector('.bh-mahang') || trMoi.querySelector('.bh-sl');
      if (oDau) oDau.focus();
    }
    function danhSoLaiSTT() {
      modal.querySelectorAll('.bh-row').forEach((el, i) => { el.querySelector('td').textContent = i + 1; });
    }
    function noiDayDong(el) {
      {
        const r = dong.find(x => String(x.idx) === el.dataset.idx);
        if (!r) return;
        const selMau = el.querySelector('.bh-mau');
        if (selMau) {
          const nap = () => {
            const ds = chiTietMau.filter(c => String(c.MaHangID) === String(r.maHangId));
            selMau.innerHTML = '<option value="">-- màu --</option>' + ds.map(c => {
              /* v6.89: PHẢI dùng c.TonCai (đã gồm nguồn PHIẾU NHẬP KHO và đã trừ XuatCai), KHÔNG
                 dùng (NhapCai − XuatCai): NhapCai là số THÔ của thẻ kho, hàng vào kho bằng phiếu
                 nhập có NhapCai = 0 nên dropdown màu sẽ hiện "khả dụng 0" cho hàng thực có. */
              const ton = Number(c.TonCai || 0) - (Number(c.DangGiu) || 0)
                + (buTon.get(c.MaHangID + '|' + c.MauSacID) || 0);
              return `<option value="${c.MauSacID}" ${String(r.mauSacId) === String(c.MauSacID) ? 'selected' : ''}>${escapeHtml(c.TenMau)} (khả dụng ${fmtNumber(ton)})</option>`;
            }).join('');
            /* v7.16: màu đang lưu KHÔNG có trong danh sách (mã/màu chưa có dòng thẻ kho) thì <select>
               âm thầm nhảy về "-- màu --" trong khi `r.mauSacId` vẫn giữ giá trị cũ ⇒ lưu ra một màu
               người dùng KHÔNG hề thấy trên màn hình. Xóa luôn để bắt buộc chọn lại. */
            if (r.mauSacId && !ds.some(c => String(c.MauSacID) === String(r.mauSacId))) r.mauSacId = '';
          };
          nap();
          selMau.addEventListener('change', e => {
            r.mauSacId = e.target.value;
            /* v9.50: dòng do QUÉT MÃ VẠCH tạo ra — đơn khách gắn vào là đơn TỰ KHỚP theo (khách, mã, màu),
               không phải người dùng chọn. Đổi màu thì khớp lại từ đầu theo màu mới (gỡ đơn màu cũ, gắn
               đơn màu mới nếu có) rồi vẽ lại dòng — nhãn "khớp N đơn" phải nói đúng màu đang chọn. */
            if (r.quet && !r.donChonTay) { ganDonChoDongQuet(r); veLaiDong(r); return; }
            tinhTong();
          });
          /* v7.16: dòng từ đơn khách CÓ ô màu nhưng KHÔNG có ô mã hàng -> phải kiểm tra null.
             Không kiểm là `selMH.addEventListener` nổ giữa hàm, các ô SL/giá/CK phía dưới KHÔNG được
             nối sự kiện nữa = "gõ số mà không thấy tổng đổi" (kiểu lỗi im lặng cũ của dự án). */
          const selMH = el.querySelector('.bh-mahang');
          if (selMH) selMH.addEventListener('change', e => {
            r.maHangId = e.target.value;
            const it = items.find(x => String(x.MaHangID) === String(r.maHangId)) || {};
            r.loaiRi = it.LoaiRi; r.giaBanLe = it.GiaBan; r.mauSacId = '';
            // v6.27: đổi mã hàng -> đổi luôn nhãn ĐVT chính cạnh ô số lượng (Cái / Bộ).
            r.donViCoBan = it.DonViCoBan || ''; r.donViQuyDoi = it.DonViQuyDoi || '';
            const oDVT = el.querySelector('.bh-dvt');
            if (oDVT) oDVT.textContent = dvGoc(r.donViCoBan, r.donViQuyDoi);
            el.querySelector('.bh-gia').value = it.GiaBan != null ? it.GiaBan : '';
            /* v8.70.2: đổi mã hàng = đổi hẳn mặt hàng -> %CK phải tính LẠI theo mã mới (có khuyến
               mãi thì lấy %KM). Kể cả dòng người dùng đã gõ tay %CK: con số cũ là của mã CŨ, giữ lại
               là bán mã mới bằng chiết khấu của mã khác. */
            r.ckShop = ckMacDinh(r.maHangId); r.ckTuTay = false;
            el.querySelector('.bh-ck').value = r.ckShop;
            el.querySelector('.bh-km').innerHTML = nhanKMHtml(r);
            nap(); tinhTong();
          });
        }
        el.querySelector('.bh-sl').addEventListener('input', e => { r.soLuong = e.target.value; tinhTong(); });
        el.querySelector('.bh-gia').addEventListener('input', e => { r.giaBanLe = e.target.value; tinhTong(); });
        el.querySelector('.bh-ck').addEventListener('input', e => {
          r.ckShop = e.target.value; r.ckTuTay = true;
          // Gõ lệch %KM thì nhãn chương trình TẮT ngay — nhãn còn hiện mà số đã khác là nói dối.
          el.querySelector('.bh-km').innerHTML = nhanKMHtml(r);
          tinhTong();
        });
        el.querySelector('.bh-them-duoi').addEventListener('click', () => themDongMoi(r.idx));
        el.querySelector('.bh-xoa').addEventListener('click', () => {
          /* v7.17: dòng lấy TỪ ĐƠN KHÁCH — xóa khỏi phiếu thì đơn quay về "Chờ xử lý" và VẪN GIỮ tồn.
             Trước đây im lặng nên người dùng tưởng đã xóa hẳn ("xóa màu đó rồi mà chi tiết đặt hàng
             vẫn còn"). Nay hỏi rõ: hủy luôn đơn, hay để đơn chờ giao lần sau. */
          if (r.donIDs && r.donIDs.length) {
            const ds = r.donIDs.map(x => '#' + x).join(', ');
            const huy = confirm(`Dòng này ${r.quet && !r.donChonTay ? 'tự khớp (khi quét mã vạch)' : 'lấy từ'} ${r.donIDs.length} đơn khách đặt (${ds}).\n\n`
              + `• OK  = HỦY LUÔN các đơn đó (nhả tồn, đơn chuyển "Đã hủy").\n`
              + `• Cancel = chỉ bỏ khỏi phiếu, đơn quay về "Chờ xử lý" và VẪN GIỮ hàng để giao lần sau.`);
            if (huy) r.donIDs.forEach(id => { if (donHuyList.indexOf(id) === -1) donHuyList.push(id); });
          }
          dong = dong.filter(x => x.idx !== r.idx);
          el.remove();
          /* 🔴 v9.89: trước đây chèn dòng "Chưa có dòng nào" NGAY TRƯỚC .bh-chan. Chân phiếu đã dời
             ra cột phải nên .bh-chan không còn tồn tại trong bảng — neo vào .bh-them-row (hàng chứa
             nút "+ Thêm dòng hàng"), là hàng cuối cùng còn lại của bảng. */
          if (!dong.length) modal.querySelector('.bh-them-row').insertAdjacentHTML('beforebegin',
            '<tr class="bh-trong"><td colspan="10" class="empty-hint">Chưa có dòng nào — bấm "+ Thêm dòng hàng".</td></tr>');
          danhSoLaiSTT(); tinhTong();
        });
      }
    }
    function tinhTong() {
      let tongHang = 0, tongCai = 0;
      dong.forEach(r => {
        const cai = slSangCai(r.soLuong, r.donVi, r.loaiRi, { DonViCoBan: r.donViCoBan, DonViQuyDoi: r.donViQuyDoi });   // r.donVi luôn 'Cái' ở form này
        const gia = Math.round((Number(r.giaBanLe) || 0) * (1 - (Number(r.ckShop) || 0) / 100) * 100) / 100;
        const tt = Math.round(gia * cai * 100) / 100;
        r.__tt = tt;
        tongHang += tt; tongCai += cai;
        const tr = modal.querySelector(`.bh-row[data-idx="${r.idx}"]`);
        if (!tr) return;
        tr.querySelector('.bh-tt').textContent = fmtTien(tt);
        tr.querySelector('.bh-giaban').textContent = fmtTien(gia);
        // Cột "Quy đổi": số RI tương ứng (yêu cầu: SL theo Cái, đơn vị quy đổi là Ri)
        const he = Number(r.loaiRi) || 1;
        tr.querySelector('.bh-ri').textContent = he > 1 && cai
          ? `${fmtNumber(Math.floor(cai / he))} Ri${cai % he ? ' dư ' + fmtNumber(cai % he) : ''}` : '';
      });
      const ckNPP = Number(modal.querySelector('#bhCKNPP').value) || 0;
      const vat = Number(modal.querySelector('#bhVAT').value) || 0;
      const tienCK = Math.round(tongHang * ckNPP / 100 * 100) / 100;
      const truocVAT = Math.round((tongHang - tienCK) * 100) / 100;
      const tienVAT = Math.round(truocVAT * vat / 100 * 100) / 100;
      const tong = Math.round((truocVAT + tienVAT) * 100) / 100;
      const dat = (id, v) => { const el = modal.querySelector(id); if (el) el.textContent = v; };
      // v6.27: dòng tổng chỉ ghi đơn vị khi CẢ PHIẾU cùng 1 ĐVT (cộng Cái với Bộ là vô nghĩa).
      const dvT = [...new Set(dong.filter(r => r.maHangId).map(r => dvGoc(r.donViCoBan, r.donViQuyDoi)))];
      dat('#bhTongSL', fmtNumber(tongCai) + (dvT.length === 1 ? ' ' + dvT[0] : ''));
      dat('#bhTongHang', fmtTien(tongHang));
      dat('#bhTienCK', tienCK ? '− ' + fmtTien(tienCK) : '0');
      dat('#bhTruocVAT', fmtTien(truocVAT));
      dat('#bhTienVAT', fmtTien(tienVAT));
      dat('#bhTongTT', fmtTien(tong) + ' đ');
      dat('#bhBangChu', 'Bằng chữ: ' + docSoTienBangChu(tong));
    }
    /* v6.23.2: chọn khách từ danh mục -> tự điền tên + SĐT + địa chỉ; chưa có thì thêm mới ngay tại đây. */
    const selKhach = modal.querySelector('#bhKhachSel');
    function apKhach(k) {
      if (!k) return;
      modal.querySelector('#bhKhachId').value = k.KhachHangID;
      modal.querySelector('#bhKhach').value = k.TenKhachHang;
      modal.querySelector('#bhSDT').value = k.SDT || '';
      modal.querySelector('#bhDiaChi').value = k.DiaChi || '';
      hienKhachTT();   // v9.92
    }
    /* v9.92: khối SĐT · Địa chỉ chỉ HIỆN khi đã có khách (và khách đó có ít nhất một trong hai).
       Chưa chọn khách mà bày hai ô rỗng chỉ-đọc thì nhìn như hỏng. Gọi lúc dựng form (cho phiếu SỬA
       và phiếu lấy từ đơn — hai trường hợp đã có sẵn khách) và mỗi lần đổi khách. */
    function hienKhachTT() {
      const o = modal.querySelector('#bhKhachTT');
      if (!o) return;
      const coGi = String(modal.querySelector('#bhSDT').value || '').trim()
                || String(modal.querySelector('#bhDiaChi').value || '').trim()
                || String(modal.querySelector('#bhKhachId').value || '').trim();
      o.style.display = coGi ? '' : 'none';
    }
    hienKhachTT();
    /* ============================================================================================
       v7.59 — NHẮC "KHÁCH NÀY ĐANG GIỮ MẪU" NGAY TRÊN FORM.
       Đây là câu trả lời trực tiếp cho "làm thế nào để biết mẫu đó đã gửi cho khách đó rồi".
       Số liệu lấy từ CÙNG công thức với Phiếu nhập lại (utils/dongDaBanChoKhach.js) nên không thể
       lệch với ô "còn trả được" bên đó.
       ⚠️ Lỗi ở đây KHÔNG được chặn việc lập phiếu: nếu route hỏng/403 thì chỉ im lặng bỏ khối nhắc.
       Một API PHỤ ném lỗi giữa handler async là đúng kiểu bug "bấm nút không có gì xảy ra". */
    /* 🔴 v9.96 (Nguyen 23/11: "phần thông báo hàng mẫu đang ở khách làm POPUP NỔI LÊN khi chọn khách
       đó, không hiện ở phần khách hàng như hiện tại"): nội dung y nguyên, chỗ hiện thì đổi.
       · Hộp inline #bhNhacMauBox GIỮ LẠI nhưng chỉ còn MỘT DÒNG tóm tắt bấm được ("⚠️ Khách này đang
         giữ N mẫu — bấm xem") — để sau khi đóng popup vẫn còn dấu vết, không mất hẳn thông tin.
       · Popup chỉ bật khi ĐỔI KHÁCH (hoặc mở form đã có sẵn khách), KHÔNG bật lại mỗi lần vẽ lại
         dòng hàng — nhảy popup liên tục lúc đang nhập là không ai chịu được. */
    let dsNhacMau = [];
    const hopNhacMau = modal.querySelector('#bhNhacMauBox');
    function noiDungNhacMau() {
      const maTrenPhieu = new Set();
      modal.querySelectorAll('.bh-row .bh-mahang').forEach(s2 => { if (s2.value) maTrenPhieu.add(String(s2.value)); });
      modal.querySelectorAll('.bh-row').forEach(el => {
        const r = dong.find(x => String(x.idx) === el.dataset.idx);
        if (r && r.maHangId) maTrenPhieu.add(String(r.maHangId));
      });
      const dv = (r) => escapeHtml(r.DonViCoBan || 'Cái');
      return `<div style="display:flex;flex-direction:column;gap:3px;">
          ${dsNhacMau.map(r => {
            const trung = maTrenPhieu.has(String(r.MaHangID));
            return `<div style="font-size:13.5px;${trung ? 'font-weight:bold;color:#a8071a;' : ''}">
              ${trung ? '● ' : '· '}<b>${escapeHtml(r.MaHang)}</b>${r.TenMau ? ' · ' + escapeHtml(r.TenMau) : ''}
              — còn <b>${fmtNumber(r.ConOKhachCai)}</b> ${dv(r)}, gửi ${r.SoNgayMuon != null ? '<b>' + fmtNumber(r.SoNgayMuon) + '</b> ngày trước' : ''}
              <span style="color:#5f6368;">(phiếu ${escapeHtml(r.SoPhieu.join(', '))})</span>
              ${trung ? ' <span style="color:#a8071a;">— mã này đang có trên phiếu đang lập</span>' : ''}
            </div>`;
          }).join('')}
        </div>
        <div class="empty-hint" style="margin-top:6px;text-align:left;">Khách trả mẫu thì lập <b>Phiếu nhập lại</b> (hoàn tồn + trừ công nợ). Số ở đây và ô "còn trả được" bên Phiếu nhập lại là cùng một phép tính.</div>`;
    }
    function moPopupNhacMau() {
      if (!dsNhacMau.length) return;
      const ten = String((modal.querySelector('#bhKhach') || {}).value || '').trim();
      const m2 = openModal(`<h3 style="color:#a8071a;">⚠️ Khách này đang giữ hàng mẫu chưa trả</h3>
        <div class="empty-hint" style="text-align:left;">Khách: <b>${escapeHtml(ten)}</b> — ${dsNhacMau.length} mã chưa trả.</div>
        ${noiDungNhacMau()}
        <div class="modal-actions"><button type="button" class="btn" id="nhacMauDong">Đã rõ, tiếp tục lập phiếu</button></div>`);
      m2.querySelector('#nhacMauDong').addEventListener('click', closeModal);
    }
    function veNhacMau() {
      if (!hopNhacMau) return;
      if (!dsNhacMau.length) { hopNhacMau.style.display = 'none'; hopNhacMau.innerHTML = ''; return; }
      hopNhacMau.innerHTML = `<a href="#" id="bhXemNhacMau" style="color:#a8071a;font-weight:600;">⚠️ Khách này đang giữ ${dsNhacMau.length} hàng mẫu chưa trả — bấm xem</a>`;
      hopNhacMau.style.display = '';
      const a = hopNhacMau.querySelector('#bhXemNhacMau');
      if (a) a.addEventListener('click', (e) => { e.preventDefault(); moPopupNhacMau(); });
    }
    async function taiNhacMau(baoPopup) {
      const ten = String((modal.querySelector('#bhKhach') || {}).value || '').trim();
      if (!ten) { dsNhacMau = []; veNhacMau(); return; }
      try {
        const r = await apiGet('/api/banhang/hangmau/nhac?tenKhach=' + encodeURIComponent(ten));
        dsNhacMau = (r && r.data) || [];
      } catch (err) {
        dsNhacMau = [];
        console.warn('[hàng mẫu] không lấy được danh sách mẫu đang ở khách:', err.message);
      }
      veNhacMau();
      if (baoPopup) moPopupNhacMau();   // v9.96: chỉ bật popup khi VỪA CHỌN khách, không bật lúc vẽ lại
    }
    selKhach.addEventListener('change', () => {
      apKhach(dsKhach.find(x => String(x.KhachHangID) === selKhach.value));
      taiNhacMau(true);                 // v9.96: đổi khách ⇒ popup nổi lên ngay
      /* v9.50: đổi khách ⇒ các dòng QUÉT phải khớp lại đơn theo khách MỚI — giữ đơn của khách cũ trên
         phiếu khách mới là đóng nhầm đơn của người khác lúc lưu. */
      khopLaiDongQuetTheoKhach();
    });
    if (selKhach.value) apKhach(dsKhach.find(x => String(x.KhachHangID) === selKhach.value));
    /* Mở form mà đã có sẵn khách (sửa phiếu / lấy từ đơn) cũng phải báo — đó cũng là lúc "chọn khách". */
    taiNhacMau(!!selKhach.value);
    // Đổi mã hàng ở bảng dòng -> vẽ lại phần tô đậm (không gọi lại API, dữ liệu theo khách không đổi).
    const hopDong = modal.querySelector('#bhDong');
    if (hopDong) hopDong.addEventListener('change', veNhacMau);
    /* 🔴 v9.92 (Nguyen 23/11: "khách mới lưu danh mục đầy đủ trường như thêm ở danh mục — gọi luôn
       form nhập ở danh mục khách hàng"): bấm "+ Khách mới" nay mở ĐÚNG form của Danh mục › Khách
       hàng (đủ Tên viết hóa đơn, MST, địa chỉ/email hóa đơn, % CK ký gửi, Nhóm khách hàng...), thay
       cho hộp "thêm nhanh" 4 ô cũ. Thêm trường vào danh mục là phiếu bán hàng có ngay.

       Vẫn giữ themKhachNhanh() làm ĐƯỜNG LÙI: PWA có thể còn giữ bản module.danhmuc.js cũ trong
       cache (chưa có moFormKhachHang) — lúc đó nút vẫn phải bấm được chứ không "bấm không có gì
       xảy ra". themKhachNhanh() còn được "Lên đơn đặt hàng" dùng nên không xóa. */
    modal.querySelector('#bhThemKhach').addEventListener('click', async () => {
      const nhanKhachMoi = (k) => {
        if (!k) return;
        dsKhach.push(k);
        selKhach.insertAdjacentHTML('beforeend', `<option value="${k.KhachHangID}">${escapeHtml(k.TenKhachHang)}</option>`);
        selKhach.value = String(k.KhachHangID);
        apKhach(k);
        khopLaiDongQuetTheoKhach();   // v9.50: khách vừa tạo chưa có đơn nào — gỡ đơn tự khớp của khách cũ
      };
      const dm = window.ModuleDanhMuc;
      if (dm && typeof dm.moFormKhachHang === 'function') {
        await dm.moFormKhachHang(modal.querySelector('#bhKhach').value, nhanKhachMoi);
        return;
      }
      nhanKhachMoi(await themKhachNhanh(modal.querySelector('#bhKhach').value));
    });
    veDong();

    /* ============================================================================================
       v9.50 — QUÉT MÃ VẠCH (xem ghi chú ở các hàm thuần timHangTheoMaQuet/donKhopDongQuet/
       mauChoDongQuet đầu module). Phần này là phần nối với form: tạo/cộng dòng, gắn đơn, vẽ lại.
       ============================================================================================ */
    /* Đơn đang chờ xuất của MỌI khách, nạp một lần mỗi lượt mở camera (lọc khách ở phía này bằng
       chuanTenKhach + ID liên kết — GET ?khach= so chuỗi tuyệt đối ở SQL, trượt với tên viết lệch và
       đơn web, đúng lỗi v6.74.1/v8.07 đã gặp). Lỗi API ⇒ [] + console.warn: KHÔNG được chặn việc quét. */
    let dsDonCho = [];
    async function taiDonChoXuat() {
      try { dsDonCho = (await apiGet('/api/banhang/donchoxuat')).data || []; }
      catch (err) { dsDonCho = []; console.warn('[quét mã vạch] không tải được đơn khách đang chờ:', err.message); }
    }
    const khachTrenPhieu = () => ({
      tenKhach: String((modal.querySelector('#bhKhach') || {}).value || ''),
      khachHangId: String((modal.querySelector('#bhKhachId') || {}).value || '')
    });
    /* Trạng thái MỘT LƯỢT mở camera (đặt lại mỗi lần bấm nút — xem quetMaVachThemHang):
       mauDangQuet      : MaHangID -> MauSacID đang đếm cho mã đó. Chọn MỘT lần bằng nút màu ngay dưới
                          camera, các tem sau cùng mã cộng thẳng vào màu đó; sang màu khác = bấm nút màu
                          khác TRƯỚC khi quét tem màu mới.
       dongQuetTheoKhoa : "MaHangID|MauSacID" -> idx dòng mà lượt này đã cộng vào.
       choChonMau       : tem (hoặc N tem cùng mã) đã quét nhưng mã có nhiều màu, chưa bấm màu — giữ lại,
                          bấm màu là cộng cả N tem. Quét sang mã khác thì bỏ.
       lanCuoi          : lần cộng gần nhất — nút "↶ Trừ lại" khi bấm nhầm màu / quét nhầm tem. */
    const mauDangQuet = new Map();
    const dongQuetTheoKhoa = new Map();
    let choChonMau = null;
    let lanCuoi = null;
    function itemCua(r) { return items.find(x => String(x.MaHangID) === String(r.maHangId)) || {}; }
    function tenMauCua(r) {
      const c = chiTietMau.find(x => String(x.MaHangID) === String(r.maHangId) && String(x.MauSacID) === String(r.mauSacId));
      return c ? c.TenMau : '';
    }
    /* Gắn đơn khách khớp vào dòng quét: donIDs + nhãn + tổng SL đặt (theo ĐVT chính) để lúc lưu so với
       SL quét. Không khớp gì ⇒ dòng là dòng bán thẳng bình thường (backend tự sinh đơn phản chiếu). */
    function ganDonChoDongQuet(r) {
      /* Đơn ĐÃ nằm ở dòng khác của phiếu (vd dòng Chọn-đơn đổi màu bằng dropdown vẫn giữ donIDs) thì không
         gắn lại — hai dòng cùng DonID là backend ném "đã được lên phiếu bán hàng khác" (sai nghĩa). */
      const daGan = new Set();
      dong.forEach(x => { if (x !== r) (x.donIDs || []).forEach(id => daGan.add(Number(id))); });
      const ds = donKhopDongQuet(dsDonCho, { ...khachTrenPhieu(), maHangId: r.maHangId, mauSacId: r.mauSacId })
        .filter(d => !daGan.has(Number(d.DonID)));
      r.donIDs = ds.map(d => d.DonID);
      r.slDatCai = ds.length ? ds.reduce((s, d) => s + slSangCai(d.SoLuongDat, d.DonVi, d.LoaiRi, d), 0) : null;
      r.tenMau = ds.length ? [...new Set(ds.map(d => d.TenMau).filter(Boolean))].join(', ') : tenMauCua(r);
      r.slDonGoc = !ds.length ? '' : (ds.length === 1
        ? `khớp đơn #${ds[0].DonID} ${fmtNumber(ds[0].SoLuongDat)} ${ds[0].DonVi || ''}`
        : `khớp ${ds.length} đơn: ${ds.map(d => `#${d.DonID} ${fmtNumber(d.SoLuongDat)} ${d.DonVi || ''}`).join(' + ')}`);
      return ds;
    }
    /* Vẽ lại MỘT dòng tại chỗ (dòng có đơn gắn vào hiện mã hàng dạng chữ + nhãn đơn, không còn ô chọn). */
    function veLaiDong(r) {
      const cu = modal.querySelector(`.bh-row[data-idx="${r.idx}"]`);
      if (!cu) return;
      cu.insertAdjacentHTML('afterend', dongHtml(r, 0));
      const moi = cu.nextElementSibling;
      cu.remove();
      noiDayDong(moi);
      danhSoLaiSTT();
      tinhTong();
    }
    function khopLaiDongQuetTheoKhach() {
      dong.filter(r => r.quet && !r.donChonTay).forEach(r => { ganDonChoDongQuet(r); veLaiDong(r); });
    }
    function tomTatDongQuetHtml() {
      const ds = dong.filter(r => r.quet && r.maHangId);
      if (!ds.length) return 'Chưa có dòng nào từ quét.';
      return 'Đang có trên phiếu (từ quét): ' + ds.map(r => {
        const { he } = heSoRiQuet(itemCua(r));
        const sl = Number(r.soLuong) || 0;
        return `<b>${escapeHtml(r.maHang || '')}</b> ${r.mauSacId ? escapeHtml(tenMauCua(r)) : '<span style="color:#c0392b;">chưa chọn màu</span>'} ${Math.floor(sl / he)} Ri${sl % he ? ' dư ' + fmtNumber(sl % he) : ''}${r.donIDs && r.donIDs.length ? ' ✓đơn' : ''}`;
      }).join(' · ');
    }
    function quetMaVachThemHang() {
      /* Mở camera NGAY TRONG cú bấm (không await trước): iOS/Chrome chỉ cho tạo AudioContext (bíp) và dễ
         cấp quyền camera khi còn trong cử chỉ người dùng. Đơn khách nạp SONG SONG; lỡ quét xong trước khi
         nạp xong thì khớp lại mọi dòng quét ngay khi dữ liệu về. */
      dsDonCho = [];
      const taiXong = taiDonChoXuat().then(() => { if (dong.some(r => r.quet)) khopLaiDongQuetTheoKhach(); });
      /* Mỗi LƯỢT mở camera đếm từ đầu: màu đã chọn và dòng đã cộng của lượt trước không mang sang —
         gặp lại mã + màu đã có trên phiếu thì hỏi một lần (xem congRiVaoDong). */
      mauDangQuet.clear(); dongQuetTheoKhoa.clear(); choChonMau = null; lanCuoi = null;
      let soLanQuet = 0;
      let ctxQuet = null;   // ctx của openQrScanner — giữ lại để nút màu / nút hoàn lại (bấm sau) vẫn báo được
      const baoCao = (html, loai) => { if (ctxQuet) ctxQuet.baoCao(html, loai); };
      const keu = (ok) => { if (ctxQuet) ctxQuet.keu(ok); };
      const tomTat = () => {
        if (!ctxQuet) return;
        ctxQuet.datTomTat((choChonMau ? `<b style="color:#c0392b;">⚠ Đang giữ ${choChonMau.soTem} tem ${escapeHtml(choChonMau.it.MaHang)} chưa bấm màu — CHƯA cộng vào phiếu.</b><br>` : '')
          + `Đã quét ${soLanQuet} lần. ` + tomTatDongQuetHtml());
      };
      /* Lỗi ném ra trong callback camera bị html5-qrcode NUỐT (vào .catch của vòng quét rồi gọi callback
         lỗi), lỗi trong handler nút bấm thì trình duyệt nuốt — người quét chỉ thấy "không có gì xảy ra".
         Mọi đường vào đều bọc bằng anToan() để lỗi hiện thành dòng đỏ dưới camera. */
      const anToan = (fn) => {
        try { fn(); }
        catch (err) { console.error('[quét mã vạch]', err); keu(false); baoCao('✕ Lỗi khi xử lý: ' + escapeHtml(err && err.message ? err.message : String(err)), 'loi'); }
      };
      openQrScanner((text, ctx) => {
        ctxQuet = ctx || null;
        anToan(() => xuLyMaQuet(text));
      }, {
        continuous: true, quetLai: true, maVach: true, amThanh: true,
        /* Đóng camera khi còn tem chưa bấm màu = mất tem im lặng ⇒ hỏi trước. */
        truocKhiDong: () => !choChonMau || confirm(`Đang giữ ${choChonMau.soTem} tem ${choChonMau.it.MaHang} CHƯA bấm màu — đóng camera là bỏ số tem này.\n\nOK = đóng (bỏ tem) · Cancel = quay lại bấm màu.`),
        tieuDe: 'Quét mã vạch — mỗi lần quét +1 Ri',
        huongDan: 'Đưa <b>mã vạch trên tem</b> vào khung ngang. Mỗi lần quét = <b>+1 Ri</b> (theo hệ số Ri của mã hàng). '
          + 'Các màu dùng chung một mã vạch: mã có nhiều màu thì lần đầu quét <b>bấm màu của tem</b> ngay dưới camera (chưa bấm là tem chưa được cộng) — các tem sau cùng mã cộng thẳng vào màu đó; sang màu khác thì <b>bấm màu khác TRƯỚC khi quét</b>. Bấm nhầm / quét nhầm: <b>↶ Hoàn lại</b>. '
          + 'Quét nhiều ri cùng mã: <b>đưa camera ra khỏi tem</b> (≈1–2 giây) rồi quét tem tiếp theo — tem còn trong khung thì không bị đếm trùng. '
          + 'Đơn khách đặt cùng khách + cùng mã + cùng màu được tự khớp và sẽ chuyển "Đã xuất hàng" khi lưu phiếu.'
      });
      return taiXong;

      function dsMauCua(maHangId) { return chiTietMau.filter(c => String(c.MaHangID) === String(maHangId)); }

      function xuLyMaQuet(text) {
        const kq = timHangTheoMaQuet(items, text);
        if (kq.kieu === 'khong') {
          keu(false);
          baoCao(`✕ Không có mã hàng nào mang mã vạch/mã hàng "<b>${escapeHtml(text)}</b>" — xem lại tem, hoặc khai Mã barcode cho mã hàng ở Thẻ kho.`, 'loi');
          return;
        }
        if (kq.kieu === 'nhieu') {
          keu(false);
          baoCao(`✕ Mã "<b>${escapeHtml(text)}</b>" đang gắn cho ${kq.ds.length} mã hàng (${kq.ds.map(x => escapeHtml(x.MaHang)).join(', ')}) — không tự chọn. Thêm dòng bằng tay, rồi sửa lại Mã barcode ở Thẻ kho cho khỏi trùng.`, 'loi');
          return;
        }
        const it = kq.ds[0];
        const id = String(it.MaHangID);
        const dsMau = dsMauCua(id);
        /* Đang giữ tem của MÃ KHÁC chưa bấm màu mà đã quét sang mã này ⇒ bỏ tem đó, nhưng phải NÓI ở ngay
           câu báo của lần quét này (báo riêng một câu rồi câu ✓ kế tiếp đè lên trong cùng tick thì người
           quét không bao giờ thấy — rà chéo lần 2 bắt). */
        let tienTo = '';
        if (choChonMau && choChonMau.id !== id) {
          tienTo = `⚠ Bỏ ${choChonMau.soTem} tem <b>${escapeHtml(choChonMau.it.MaHang)}</b> chưa bấm màu. `;
          choChonMau = null;
        }
        /* Màu của tem: (1) màu đã bấm cho mã này trong lượt quét; (2) mã chỉ có đúng 1 màu (không thể
           nhầm); (3) còn lại GIỮ TEM LẠI, hiện nút màu — không đoán theo đơn khách hay theo khả dụng. */
        const mau = mauDangQuet.get(id) || mauChoDongQuet(dsMau);
        if (!mau && dsMau.length >= 2) {
          if (choChonMau) choChonMau.soTem++;   // tới đây choChonMau chỉ có thể là null hoặc cùng mã
          else choChonMau = { it, id, soTem: 1 };
          keu(true);
          const donKhop = donKhopDongQuet(dsDonCho, { ...khachTrenPhieu(), maHangId: it.MaHangID, mauSacId: '' });
          veNutMau(it, '', mauKhachDat(donKhop));
          baoCao(tienTo + `<b>${escapeHtml(it.MaHang)}</b> có ${dsMau.length} màu — <b>bấm màu của tem</b> ở dưới${choChonMau.soTem > 1 ? ` (đang giữ ${choChonMau.soTem} tem, bấm màu là cộng cả ${choChonMau.soTem} Ri)` : ''}.`, tienTo ? 'loi' : 'info');
          tomTat();
          return;
        }
        congRiVaoDong(it, mau, 1, tienTo);
      }

      /* Nút màu ngay dưới camera cho mã vừa quét. mauHien = màu đang đếm (tô đậm); mauGoiY = màu khách
         đặt (★). Bấm nút: đang giữ tem chờ màu ⇒ cộng cả số tem đó; không thì chỉ đổi màu cho các lần
         quét sau. Kèm nút "↶ Hoàn lại" cho lần quét gần nhất. */
      function veNutMau(it, mauHien, mauGoiY) {
        if (!ctxQuet) return;
        const ds = dsMauCua(it.MaHangID);
        const nut = ds.map(c => {
          const idM = String(c.MauSacID);
          const khaDung = (Number(c.TonCai) || 0) - (Number(c.DangGiu) || 0);
          const dang = idM === String(mauHien || '');
          return `<button type="button" class="btn small${dang ? '' : ' secondary'}" data-mau="${idM}" style="margin:2px 4px 2px 0;${dang ? 'font-weight:700;' : ''}">${escapeHtml(c.TenMau)}${idM === String(mauGoiY || '') ? ' ★' : ''} <span style="font-size:10px;opacity:.75;">(${fmtNumber(khaDung)})</span></button>`;
        }).join('');
        const o = ctxQuet.datKhuChon(`<div style="margin:4px 0;">`
          + (ds.length ? `<span style="font-size:12px;color:#5f6368;">Màu cho <b>${escapeHtml(it.MaHang)}</b> (số trong ngoặc = khả dụng${mauGoiY ? ', ★ = màu khách đặt' : ''}):</span><br>${nut}` : '')
          + (lanCuoi ? `<button type="button" class="btn small secondary" data-tru="1" style="margin:2px 0 2px 8px;">↶ Hoàn lại lần quét vừa rồi (${lanCuoi.soRi} Ri)</button>` : '')
          + '</div>');
        if (!o) return;
        o.querySelectorAll('button[data-mau]').forEach(b => b.addEventListener('click', () => anToan(() => {
          const m = b.dataset.mau;
          mauDangQuet.set(String(it.MaHangID), m);
          if (choChonMau && choChonMau.id === String(it.MaHangID)) {
            /* Gỡ tem đang giữ TRƯỚC khi cộng (tomTat() trong congRiVaoDong đọc choChonMau), nhưng cộng
               lỗi thì trả lại — không để lỗi làm mất tem. */
            const giu = choChonMau;
            choChonMau = null;
            try { congRiVaoDong(it, m, giu.soTem, ''); }
            catch (err) { choChonMau = giu; throw err; }
          } else {
            veNutMau(it, m, mauGoiY);
            const c = ds.find(x => String(x.MauSacID) === m);
            baoCao(`Từ giờ tem <b>${escapeHtml(it.MaHang)}</b> cộng vào màu <b>${escapeHtml(c ? c.TenMau : m)}</b> — quét tiếp.`, 'info');
          }
        })));
        const bTru = o.querySelector('button[data-tru]');
        if (bTru) bTru.addEventListener('click', () => anToan(hoanLaiLanCuoi));
      }

      /* Hoàn lại TOÀN BỘ lần quét gần nhất: SL dòng về đúng số TRƯỚC lần quét đó (kể cả khi lần đó đã
         "đếm lại từ đầu" làm dòng về 0 rồi mới cộng — hoàn là về số cũ, không phải về 0). */
      function hoanLaiLanCuoi() {
        if (!lanCuoi) return;
        const { r, soRi, slTruoc } = lanCuoi;
        lanCuoi = null;
        const { he } = heSoRiQuet(itemCua(r));
        r.soLuong = slTruoc;
        const el = modal.querySelector(`.bh-row[data-idx="${r.idx}"]`);
        if (el) { const oSL = el.querySelector('.bh-sl'); if (oSL) oSL.value = r.soLuong; }
        tinhTong();
        soLanQuet = Math.max(0, soLanQuet - soRi);
        const stt = dong.indexOf(r) + 1;
        baoCao(`↶ Đã hoàn lại ${soRi} Ri ở dòng ${stt} (${escapeHtml(r.maHang || '')}${r.mauSacId ? ' · ' + escapeHtml(tenMauCua(r)) : ''}) — dòng về ${Math.floor(r.soLuong / he)} Ri${r.soLuong ? '' : ' (0: xóa dòng trên phiếu nếu không cần)'}.`, 'info');
        /* Đang giữ tem chưa bấm màu thì nút màu phải vẫn là của MÃ ĐANG GIỮ, kẻo không còn nút để bấm. */
        if (choChonMau) veNutMau(choChonMau.it, '', '');
        else veNutMau(itemCua(r), mauDangQuet.get(String(r.maHangId)) || '', '');
        tomTat();
      }

      /* Cộng `soRi` Ri của mã `it`, màu `mau` ('' = mã chưa có màu nào trong thẻ kho) vào dòng (mã, màu).
         `tienTo` = câu cảnh báo ghép vào đầu dòng báo (vd vừa bỏ tem của mã khác). */
      function congRiVaoDong(it, mau, soRi, tienTo) {
        const { he, khongCoRi } = heSoRiQuet(it);
        const dv = dvGoc(it.DonViCoBan, it.DonViQuyDoi);
        const id = String(it.MaHangID);
        const khoa = id + '|' + (mau || '');
        let r = null;
        let nhanMauMoi = false;   // dòng nhập tay chưa màu vừa nhận màu ⇒ vẽ lại dòng để ô màu hiện đúng
        let slTruoc = 0;          // SL dòng TRƯỚC lần quét này — để "hoàn lại" về đúng số cũ
        const idxCu = dongQuetTheoKhoa.get(khoa);
        if (idxCu != null) r = dong.find(x => String(x.idx) === String(idxCu)) || null;
        if (r) slTruoc = Number(r.soLuong) || 0;
        if (!r) {
          /* Dòng CÓ SẴN cùng mã + cùng màu (lấy từ đơn, nhập tay, hoặc lượt quét trước) mà lượt này chưa
             đụng tới: hỏi MỘT LẦN — đếm lại từ đầu theo quét (đang kiểm hàng thật để giao) hay cộng thêm
             vào số đang có. Hỏi xong dòng đó thành dòng quét, các lần sau cộng thẳng. Dòng nhập tay cùng
             mã CHƯA chọn màu thì nhận luôn màu vừa bấm (người dùng thêm dòng trước rồi mới quét). */
          const cungMa = dong.filter(x => String(x.maHangId) === id);
          const coSan = cungMa.find(x => String(x.mauSacId || '') === String(mau || ''))
            || (mau ? cungMa.find(x => !x.mauSacId) : null) || null;
          if (coSan) {
            if (!coSan.mauSacId && mau) { coSan.mauSacId = mau; nhanMauMoi = true; }   // ô màu trên dòng phải vẽ lại mới hiện
            const stt = dong.indexOf(coSan) + 1;
            const slCu = Number(coSan.soLuong) || 0;
            const demLai = slCu > 0 && confirm(`Phiếu đã có dòng ${stt}: ${it.MaHang}${coSan.mauSacId ? ' · ' + tenMauCua(coSan) : ''} = ${fmtNumber(slCu)} ${dv} (${Math.floor(slCu / he)} Ri).\n\n`
              + `• OK = ĐẾM LẠI từ đầu theo quét (dòng về ${soRi} Ri, quét tiếp sẽ cộng dần).\n`
              + `• Cancel = CỘNG THÊM ${soRi} Ri vào số đang có.`);
            const daLaDongQuet = !!coSan.quet;   // dòng do lượt quét TRƯỚC tạo: đơn trên đó là đơn tự khớp, giữ nguyên cách khớp
            slTruoc = slCu;                      // hoàn lại = về số này, kể cả khi "đếm lại" đưa dòng về 0 ngay dưới đây
            if (demLai) coSan.soLuong = 0;
            coSan.quet = true;
            r = coSan;
            // Dòng nhập tay chưa chọn mã lần nào có thể còn thiếu tên/hệ số — điền từ chính mã vừa quét.
            r.maHang = it.MaHang; r.tenHang = it.TenHang; r.loaiRi = it.LoaiRi;
            r.donViCoBan = it.DonViCoBan || ''; r.donViQuyDoi = it.DonViQuyDoi || '';
            /* Dòng CHƯA TỪNG quét mà đã có đơn gắn sẵn ⇒ đơn do người dùng TỰ TÍCH ở "Chọn đơn" (hoặc của
               phiếu đang sửa) — giữ nguyên, đánh dấu donChonTay để các lượt khớp lại tự động (đổi màu/đổi
               khách) KHÔNG ghi đè lựa chọn của người dùng. Dòng nhập tay không có đơn thì thử khớp. */
            if (!daLaDongQuet) { if (r.donIDs && r.donIDs.length) r.donChonTay = true; else ganDonChoDongQuet(r); }
          }
        }
        if (!r) {
          r = {
            idx: ++idx, maHangId: it.MaHangID, mauSacId: mau || '', maHang: it.MaHang, tenHang: it.TenHang,
            soLuong: 0, donVi: 'Cái', loaiRi: it.LoaiRi, donViCoBan: it.DonViCoBan || '', donViQuyDoi: it.DonViQuyDoi || '',
            giaBanLe: it.GiaBan, ckShop: ckMacDinh(it.MaHangID), donIDs: [], quet: true
          };
          dong.push(r);
          ganDonChoDongQuet(r);
          const trong = modal.querySelector('.bh-trong');
          if (trong) trong.remove();
          modal.querySelector('.bh-them-row').insertAdjacentHTML('beforebegin', dongHtml(r, 0));
          noiDayDong(modal.querySelector(`.bh-row[data-idx="${r.idx}"]`));
          danhSoLaiSTT();
        }
        dongQuetTheoKhoa.set(khoa, r.idx);
        if (mau) mauDangQuet.set(id, mau);
        const cai = he * soRi;
        r.soLuong = (Number(r.soLuong) || 0) + cai;
        lanCuoi = { r, cai, soRi, slTruoc };
        const el = modal.querySelector(`.bh-row[data-idx="${r.idx}"]`);
        if (el) { const oSL = el.querySelector('.bh-sl'); if (oSL) oSL.value = r.soLuong; }
        /* Dòng nhập tay vừa được GẮN đơn (hoặc vừa nhận màu) thì hình dạng dòng đổi — vẽ lại.
           Dòng có đơn: KHÔNG có ô .bh-mahang; dòng thường: có. Khớp nhau rồi thì chỉ cần tính lại tổng. */
        const coDon = !!(r.donIDs && r.donIDs.length);
        const dangVeKieuDon = !!el && !el.querySelector('.bh-mahang');
        if (el && (nhanMauMoi || coDon !== dangVeKieuDon)) veLaiDong(r); else tinhTong();
        soLanQuet += soRi;
        keu(true);
        const stt = dong.indexOf(r) + 1;
        baoCao((tienTo || '') + `✓ <b>${escapeHtml(it.MaHang)}</b> · ${r.mauSacId ? escapeHtml(tenMauCua(r)) : '<span style="color:#c0392b;">mã chưa có màu nào trong thẻ kho — thêm màu ở Thẻ kho rồi chọn trên dòng ' + stt + '</span>'}`
          + ` — dòng ${stt}: <b>${Math.floor(r.soLuong / he)} Ri</b> = ${fmtNumber(r.soLuong)} ${escapeHtml(dv)}`
          + (khongCoRi ? ` <span style="color:#c0392b;">(mã chưa khai hệ số Ri: mỗi lần quét = +1 ${escapeHtml(dv)})</span>` : '')
          + (r.donIDs && r.donIDs.length ? ` · khớp ${r.donIDs.length} đơn khách đặt (${r.donIDs.map(x => '#' + x).join(', ')}) → lưu phiếu là chuyển "Đã xuất hàng"` : ''), tienTo ? 'loi' : 'ok');
        /* Giữ dấu ★ (màu khách đặt) trên nút màu cả sau khi đã cộng — người quét đối chiếu được ngay. */
        veNutMau(it, mau || '', mauKhachDat(donKhopDongQuet(dsDonCho, { ...khachTrenPhieu(), maHangId: it.MaHangID, mauSacId: '' })));
        tomTat();
      }
    }

    /* v8.70.2: ĐỔI NGÀY BÁN -> nạp lại bảng khuyến mãi của ngày đó rồi điền lại %CK cho những dòng
       người dùng CHƯA gõ tay. Lập phiếu lùi ngày (hoặc đẩy sang ngày mai) phải ra đúng giá của ngày
       ghi trên phiếu — backend xét hiệu lực theo NgayBan, nên nếu màn hình không nạp lại thì số trên
       phiếu và số backend chấp nhận sẽ lệch nhau mà không ai báo. */
    const oNgayBan = modal.querySelector('[name="ngayBan"]');
    if (oNgayBan) oNgayBan.addEventListener('change', async () => {
      try { kmMap = (await apiGet('/api/khuyenmai/ap-dung?ngay=' + oNgayBan.value)).data || {}; }
      catch (e2) { return; }
      modal.querySelectorAll('.bh-row').forEach(el => {
        const r = dong.find(x => String(x.idx) === el.dataset.idx);
        if (!r || r.ckTuTay || !r.maHangId) return;
        r.ckShop = ckMacDinh(r.maHangId);
        el.querySelector('.bh-ck').value = r.ckShop;
        el.querySelector('.bh-km').innerHTML = nhanKMHtml(r);
      });
      tinhTong();
    });

    modal.querySelector('#fBH').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      /* v6.51: LƯU THEO ĐÚNG SỐ ĐANG HIỆN TRÊN Ô NHẬP.
         Trước đây payload lấy từ mảng `dong` trong bộ nhớ, mảng này chỉ khớp với màn hình khi mọi sự
         kiện 'input' đều bắn đúng. Chỉ cần MỘT đường vẽ lại dòng mà quên nối lại sự kiện là ô CK gõ
         30 nhưng `r.ckShop` vẫn 33 -> lưu ra 33, không báo lỗi gì.
         Đọc thẳng từ DOM ngay trước khi gửi thì không còn phụ thuộc vào khâu đồng bộ đó nữa: cái gì
         đang hiện trên màn hình là cái được lưu. */
      modal.querySelectorAll('.bh-row').forEach(el => {
        const r = dong.find(x => String(x.idx) === el.dataset.idx);
        if (!r) return;
        const oSL = el.querySelector('.bh-sl');
        const oGia = el.querySelector('.bh-gia');
        const oCK = el.querySelector('.bh-ck');
        if (oSL) r.soLuong = oSL.value;
        if (oGia) r.giaBanLe = oGia.value;
        if (oCK) r.ckShop = oCK.value;
        /* v7.18: ĐỌC CẢ MÃ HÀNG VÀ MÀU TỪ DOM — trước đây hai trường này CHỈ được cập nhật trong
           handler 'change' của <select>. Handler không kịp bắn (gõ tìm rồi Enter, hoặc một đường vẽ
           lại dòng nào quên nối dây) là `r.maHangId` rỗng ⇒ dòng bị `dongGui.filter` LOẠI ÂM THẦM:
           phiếu lưu thiếu dòng, tồn kho không đổi, mà không có một câu báo lỗi nào.
           Nguyên tắc của v6.51 áp cho nốt 2 ô này: CÁI GÌ ĐANG HIỆN TRÊN MÀN HÌNH LÀ CÁI ĐƯỢC LƯU. */
        const oMH = el.querySelector('.bh-mahang');
        const oMau = el.querySelector('.bh-mau');
        if (oMH && oMH.value) r.maHangId = oMH.value;
        if (oMau) r.mauSacId = oMau.value;
      });
      const dongGui = dong.filter(r => r.maHangId && Number(r.soLuong) > 0).map(r => ({
        maHangId: r.maHangId, mauSacId: r.mauSacId || null, soLuong: r.soLuong, donVi: r.donVi,
        giaBanLe: r.giaBanLe, phanTramCKShop: r.ckShop, donIDs: r.donIDs || []
      }));
      // Ghi lại đúng thứ gửi đi — nếu phiếu lưu ra vẫn khác, mở F12 Console là biết ngay lỗi nằm ở
      // frontend gửi sai hay backend ghi sai, khỏi phải đoán.
      console.log('[PHIẾU BÁN HÀNG] gửi lên:', dongGui.map(d => ({ maHangId: d.maHangId, giaBanLe: d.giaBanLe, ckShop: d.phanTramCKShop })));
      if (!dongGui.length) { toast('Chưa có dòng hàng hợp lệ (cần mã hàng + số lượng).', 'error'); return; }
      /* v7.18 — CHỐT AN TOÀN: số dòng GỬI ĐI phải bằng số dòng ĐANG HIỆN trên bảng.
         Lệch nghĩa là có dòng bị `filter` loại (thiếu mã hàng hoặc SL ≤ 0). Trước đây loại âm thầm:
         người dùng thấy dòng trên màn hình, bấm Lưu, phiếu lưu THIẾU dòng đó mà không báo gì — rồi
         kết luận "sửa phiếu mà tồn kho không đổi". Nay chặn lại và chỉ rõ dòng số mấy. */
      const soDongHien = modal.querySelectorAll('.bh-row').length;
      if (dongGui.length < soDongHien) {
        const thieu = [];
        modal.querySelectorAll('.bh-row').forEach((el, i) => {
          const r = dong.find(x => String(x.idx) === el.dataset.idx);
          if (!r || !r.maHangId) thieu.push(`dòng ${i + 1}: chưa chọn mã hàng`);
          else if (!(Number(r.soLuong) > 0)) thieu.push(`dòng ${i + 1}: số lượng phải > 0`);
        });
        toast('Chưa lưu — còn dòng chưa hợp lệ:\n• ' + thieu.join('\n• '), 'error');
        return;
      }
      // Bắt buộc chọn màu: thẻ kho quản theo màu, không có màu thì không biết trừ tồn ở đâu.
      const thieuMau = dongGui.filter(d => !d.mauSacId);
      if (thieuMau.length) { toast(`${thieuMau.length} dòng chưa chọn MÀU — phải chọn màu để trừ đúng tồn kho.`, 'error'); return; }
      /* v9.50: dòng QUÉT có đơn khách TỰ KHỚP mà SL trên phiếu NHỎ HƠN SL khách đặt ⇒ hỏi trước khi lưu.
         Backend chuyển đơn sang "Đã xuất hàng" với SL ĐẶT giữ nguyên (một dòng có thể gộp nhiều đơn,
         không chia lại — xem ghiChiTietPhieu v7.16); phiếu chỉ trừ tồn theo số trên phiếu. Giao thiếu
         mà đơn đã đóng thì phần còn lại không còn ai nhớ giao. */
      const giaoThieu = [];
      modal.querySelectorAll('.bh-row').forEach((el, i) => {
        const r = dong.find(x => String(x.idx) === el.dataset.idx);
        if (!r || !r.quet || !(r.donIDs && r.donIDs.length) || r.slDatCai == null) return;
        const cai = slSangCai(r.soLuong, r.donVi, r.loaiRi, { DonViCoBan: r.donViCoBan, DonViQuyDoi: r.donViQuyDoi });
        if (cai < r.slDatCai) {
          giaoThieu.push(`dòng ${i + 1} ${r.maHang || ''}${r.mauSacId ? ' · ' + tenMauCua(r) : ''}: phiếu ${fmtNumber(cai)} — khách đặt ${fmtNumber(r.slDatCai)} ${dvGoc(r.donViCoBan, r.donViQuyDoi)} (đơn ${r.donIDs.map(x => '#' + x).join(', ')})`);
        }
      });
      if (giaoThieu.length && !confirm(`Số lượng trên phiếu NHỎ HƠN số khách đặt:\n• ${giaoThieu.join('\n• ')}\n\n`
        + `Lưu thì các đơn đó vẫn chuyển "Đã xuất hàng" (số đặt giữ nguyên, phiếu trừ tồn theo số trên phiếu).\n`
        + `OK = vẫn lưu · Cancel = sửa lại số lượng.`)) return;
      const btn = e.target.querySelector('button[type="submit"]');
      const nhanCu = btn.textContent;
      btn.disabled = true; btn.textContent = 'Đang lưu...';
      try {
        const payload = {
          ngayBan: fd.get('ngayBan'), tenKhach: fd.get('tenKhach'), sdt: fd.get('sdt'), diaChi: fd.get('diaChi'),
          khachHangId: fd.get('khachHangId') || null,
          shopId: fd.get('shopId') != null ? (fd.get('shopId') || null) : undefined,          // v7.24
          nhanVienId: fd.get('nhanVienId') != null ? (fd.get('nhanVienId') || null) : undefined,
          phanTramCKNPP: fd.get('ckNPP'), phanTramVAT: fd.get('vat'), ghiChu: fd.get('ghiChu'), dong: dongGui,
          laHangMau: !!fd.get('laHangMau'),   // v7.59: chỉ là cờ đánh dấu, KHÔNG đổi tiền/tồn
          donHuy: donHuyList   // v7.17: đơn khách chọn hủy luôn khi bỏ dòng khỏi phiếu
        };
        const r = phieuSua
          ? await apiPut('/api/banhang/phieu/' + phieuSua.header.PhieuBHID, payload)
          : await apiPost('/api/banhang/phieu', payload);
        dongChoNay();   // v9.91: nhiều tab ⇒ chỉ đóng TAB vừa lưu, tab khác đang nhập dở giữ nguyên
        toast(`Đã lưu phiếu ${r.data.soPhieu} — tồn kho và công nợ đã tính lại (${fmtTien(r.data.tongThanhToan)} đ).`, 'success');
        /* v7.17: NÓI RÕ số phận các đơn khách bị bỏ ra khỏi phiếu — không để người dùng tự phát hiện
           là đơn vẫn còn treo và vẫn đang giữ tồn. */
        if (r.data.donDaHuy && r.data.donDaHuy.length) {
          toast(`Đã hủy ${r.data.donDaHuy.length} đơn khách (${r.data.donDaHuy.map(x => '#' + x).join(', ')}) — tồn đã nhả ra.`, 'info');
        }
        if (r.data.donTreo && r.data.donTreo.length) {
          toast(`⚠️ ${r.data.donTreo.length} đơn khách (${r.data.donTreo.map(x => '#' + x).join(', ')}) đã bị bỏ khỏi phiếu, quay về "Chờ xử lý" và VẪN GIỮ hàng. Vào Đơn khách đặt hàng để sửa hoặc hủy nếu khách không lấy nữa.`, 'error');
        }
        /* v10.36: phiếu mở từ màn ZALO BÁN HÀNG thì quay về đúng cuộc chat đang dở (để sale gửi phiếu
           cho khách qua Zalo), KHÔNG nhảy sang tab Phiếu bán hàng và KHÔNG bật hộp in — khách ở xa,
           không có ai ký. Mọi đường khác giữ y nguyên hành vi cũ. */
        if (typeof sauKhiLuuPhieu === 'function') {
          const cb = sauKhiLuuPhieu; sauKhiLuuPhieu = null;
          try { cb(r.data); } catch (e) { console.warn('[khohang] sauKhiLuuPhieu:', e); }
        } else {
          activeTab = 'banhang';
          render(container, currentUser);
          // In luôn cho khách ký
          const d = (await apiGet('/api/banhang/phieu/' + r.data.phieuBHID)).data;
          printPhieuBanHang(d.header, d.chiTiet);
        }
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false; btn.textContent = nhanCu;
      }
    });
  }

  /* ================================================================================================
     v6.86: MỞ THẺ KHO CỦA MÃ HÀNG TỪ MỘT PHIẾU NHẬP KHO.
     ⚠️ SỬA LỖI v6.84 "Mã hàng đã tồn tại, dùng chức năng Sửa":
     Phiếu nhập kho lưu xong LÀ ĐÃ SINH mã hàng trong danh mục (nhapkho.js timHoacTaoMaHang) — hàng
     xuất/bán được ngay. Nút "Tạo thẻ kho" của v6.84 lại mở form TẠO MỚI ⇒ lần nào cũng trùng mã,
     không bao giờ lưu được.
     Nay tự dò: mã ĐÃ CÓ thì mở form SỬA đúng mã đó (để bổ sung ảnh / giá bán / màu / danh mục — đúng
     việc còn lại ở thẻ kho); CHƯA CÓ (mã đã bị xóa sau đó) thì mới mở form tạo mới.
     Phiếu nhiều mã hàng thì hỏi chọn mã nào, không tự đoán.

     Không nhận `perm` từ bên gọi: quyền phải lấy theo CHÍNH người đang đăng nhập, tin theo tham số
     bên ngoài truyền vào là mở đường lách quyền.
     ================================================================================================ */
  function quyenTheKho() {
    const rawPerm = currentUser && currentUser.isAdmin
      ? { canView: true, canCreate: true, canEdit: true, canDelete: true }
      : ((currentUser && currentUser.permissions && currentUser.permissions.KHOHANG) || {});
    return effectivePerm(currentUser, 'KHOHANG', 'items', rawPerm);
  }

  async function moTheKhoTheoMa(maHang, phieuNKID) {
    const p = quyenTheKho();
    if (!p.canCreate) { toast('Bạn không có quyền tạo thẻ kho.', 'error'); return; }
    const res = await apiGet('/api/khohang/items');
    if (res.data && res.data.tyLeCK) tyLeCK = res.data.tyLeCK;
    /* v6.93: mở ĐÚNG cái form mà nút "+ Tạo thẻ kho mới" ở tab Thẻ kho mở ra — cùng bố cục, cùng
       đường lưu (POST /api/khohang/items). `tuPhieuNhap` chỉ để CHỌN SẴN phiếu trong ô "Tạo từ phiếu
       nhập kho" của chính form đó, đúng luồng cũ; không bật thêm nhánh xử lý riêng nào.
       Trước v6.93 lối vào này gửi kèm cờ `tuPhieuNKID` và backend rẽ sang một hàm ghi khác — cùng một
       việc mà hai luồng, bấm ở hai chỗ ra hai kết quả khác nhau. Đã gộp về một. */

    /* ⚠️ v7.06: ĐIỀN SẴN CÁC DÒNG MÀU (kèm ẢNH MÀU) của mã này vào form.
       Trước đây truyền `colors = null` nên form mở ra chỉ có MỘT dòng màu TRỐNG — mất hết màu và ảnh
       màu vừa khai ở phiếu nhập kho, phải gõ lại từ đầu. Đúng chỗ Nguyen chỉ ra: form "Tạo thẻ kho
       mới" thì mỗi dòng màu có ô ảnh đã điền, mở từ phiếu nhập kho thì không có.
       Lưu phiếu (có tích "Tạo thẻ kho") đã tạo sẵn dòng màu + ghi ảnh vào TheKhoChiTietMau, nên ở đây
       chỉ cần đọc lại và đưa vào form.
       Lọc `c.ID != null`: bỏ các cặp mã/màu chỉ tồn tại trên phiếu nhập mà chưa có dòng thẻ kho. */
    const chuanX = (x) => String(x == null ? '' : x).normalize('NFC').trim().toUpperCase();
    const rowMa = ((res.data || {}).tongHop || []).find(r => chuanX(r.MaHang) === chuanX(maHang));
    const mauCuaMa = rowMa
      ? ((res.data || {}).chiTiet || []).filter(c => c.MaHangID === rowMa.MaHangID && c.ID != null)
      : [];
    if (mauCuaMa.length) {
      toast(`Đã điền sẵn ${mauCuaMa.length} dòng màu (kèm ảnh) của mã ${maHang} — chỉ cần bổ sung giá bán / danh mục.`, 'info');
    }
    /* ⚠️ v7.60 — MÃ ĐÃ CÓ THÌ MỞ FORM **SỬA**, KHÔNG PHẢI TẠO MỚI.
       Ghi chú v6.86 ngay trên đã nói đúng ("mã ĐÃ CÓ thì mở form SỬA đúng mã đó") nhưng code vẫn
       truyền `null` = TẠO MỚI. Form tạo mới không có `row` nên KHÔNG đọc được `AnhDaiDien` đang lưu:
       ô ảnh đại diện hiện ra TRỐNG dù trong database mã đó đã có ảnh — đúng triệu chứng "vào thẻ kho
       không thấy ảnh". Các ô khác (giá bán, danh mục, ĐVT, barcode) cũng trống y như vậy.
       `rowMa` lấy từ CÙNG nguồn `tongHop` mà nút "Sửa" ở tab Thẻ kho đang dùng, nên hình dạng dữ liệu
       giống hệt — không phải một đường thứ hai. */
    await openItemForm(rowMa || null, p, mauCuaMa.length ? mauCuaMa : null,
      rowMa ? undefined : { PhieuNKID: phieuNKID, maHang });
  }

  async function taoTheKhoTuPhieu(phieuNKID) {
    let dong = [];
    try {
      const kq = await apiGet('/api/nhapkho/phieu/' + phieuNKID);
      dong = (kq.data && kq.data.chiTiet) || [];
    } catch (err) { toast('Không đọc được phiếu nhập: ' + err.message, 'error'); return; }
    if (!dong.length) { toast('Phiếu nhập này không có dòng hàng nào.', 'error'); return; }

    // Gộp theo mã hàng: một mã nhập nhiều dòng (nhiều đợt) thì chỉ hỏi một lần.
    const ma = [...new Set(dong.map(d => d.MaHang).filter(Boolean))];
    if (ma.length === 1) { await moTheKhoTheoMa(ma[0], phieuNKID); return; }

    const modal = openModal(`
      <div class="modal-head"><h3>Phiếu này có ${ma.length} mã hàng — chọn mã cần mở thẻ kho</h3></div>
      <div class="modal-body">
        <div class="table-wrap" style="max-height:320px;overflow:auto;">
        <table class="data-table phieu-ke"><thead><tr>
          <th style="width:50px;">STT</th><th>Mã hàng</th><th>Tên hàng</th><th style="width:130px;"></th>
        </tr></thead><tbody>
          ${ma.map((m, i) => {
            const d = dong.find(x => x.MaHang === m) || {};
            return `<tr><td>${i + 1}</td><td><b>${escapeHtml(m)}</b></td><td>${escapeHtml(d.TenHang || '')}</td>
              <td><button type="button" class="btn small tk-chon" data-ma="${escapeHtml(m)}">Mở thẻ kho</button></td></tr>`;
          }).join('')}
        </tbody></table></div>
      </div>
      <div class="modal-foot"><button class="btn secondary" id="tkcDong">Đóng</button></div>`, { rong: true });
    modal.querySelector('#tkcDong').onclick = () => closeModal();
    modal.querySelectorAll('.tk-chon').forEach(b => b.onclick = async () => {
      closeModal();
      await moTheKhoTheoMa(b.dataset.ma, phieuNKID);
    });
  }

  /* v7.25: mo form "Len don dat hang" TU PHAN HE KHAC (Di tuyen). Tu tai san danh muc mat hang de
     ben goi khong phai biet cau truc du lieu cua The kho. */
  async function moFormDatHang(opts) {
    const d = (await apiGet('/api/khohang/items')).data;
    return openOrderForm(d.tongHop, d.chiTiet, [], opts);
  }

  /* v10.36: màn ZALO BÁN HÀNG bấm "Kết thúc đơn đặt → lên phiếu bán hàng" → mở ĐÚNG luồng có sẵn
     (chọn đơn chờ xuất của khách → phiếu BH nhiều tab) với khách chọn sẵn. `sauKhiLuu(r.data)` được
     gọi thay cho việc nhảy tab + in (xem chỗ lưu phiếu). KHÔNG viết luồng phiếu thứ hai. */
  async function moPhieuTuDon(tenKhach, sauKhiLuu) {
    if (!currentUser) throw new Error('Phân hệ Thẻ kho chưa nạp — mở tab Zalo bán hàng từ menu Thẻ kho hàng hóa.');
    const rawPerm = currentUser.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (currentUser.permissions.KHOHANG || {});
    const perm = effectivePerm(currentUser, 'KHOHANG', 'banhang', rawPerm);
    if (!perm.canCreate) throw new Error('Tài khoản này chưa được cấp quyền TẠO phiếu bán hàng (Phân quyền › KHOHANG › Phiếu bán hàng › Thêm).');
    sauKhiLuuPhieu = typeof sauKhiLuu === 'function' ? sauKhiLuu : null;
    return openChonDonModal(perm, tenKhach || null);
  }

  /* v10.36: màn Zalo bán hàng — bấm #SốPhiếu trong chat → xem phiếu; "Gửi ảnh phiếu" → dựng ảnh từ
     ĐÚNG HTML bản in (htmlPhieuBanHang + STYLE_IN_PHIEU_BH), không có bản thứ hai. */
  /* ================================================================================================
     v10.96 — MỞ MÀN SỬA PHIẾU BÁN HÀNG TỪ MÀN KHÁC (Nguyen 21/12/2026: "quản lý công nợ, khi click
     vào phiếu bán hàng ra màn hình để sửa phiếu").

     VÌ SAO ĐẶT Ở ĐÂY chứ không để phân hệ Công nợ tự dựng: "ai được sửa phiếu bán hàng" là luật của
     phân hệ Thẻ kho. Viết bản thứ hai bên Công nợ là hai nơi giữ một luật, lệch nhau lúc nào không
     ai biết (CLAUDE.md §0.2). Nơi gọi chỉ hỏi `quyenSuaPhieuBanHang()` để biết có vẽ nút hay không.

     `user` TRUYỀN TỪ NƠI GỌI, không đọc `currentUser` của module này: `currentUser` chỉ có sau khi
     render() của Thẻ kho đã chạy — người vào thẳng Công nợ (hoặc Dashboard) thì nó còn null, mà
     chính đó là đường gọi mới này. Vẫn lùi về `currentUser` nếu nơi gọi không đưa.
     ================================================================================================ */
  function quyenSuaPhieuBanHang(user) {
    const u = user || currentUser;
    if (!u) return null;
    const rawPerm = u.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true }
                              : ((u.permissions && u.permissions.KHOHANG) || {});
    // 'banhang' — ĐÚNG mã chức năng mà moPhieuTuDon() đang dùng, không tự đặt mã mới.
    return effectivePerm(u, 'KHOHANG', 'banhang', rawPerm);
  }
  async function moSuaPhieuBanHang(user, phieuBHID) {
    const perm = quyenSuaPhieuBanHang(user);
    if (!perm || !perm.canEdit) throw new Error('Bạn không có quyền sửa phiếu bán hàng (Thẻ kho hàng hoá › Phiếu bán hàng).');
    const d = (await apiGet('/api/banhang/phieu/' + phieuBHID)).data;
    if (!d || !d.header) throw new Error('Không đọc được phiếu bán hàng.');
    if (String(d.header.TrangThai || '') === 'Đã hủy') throw new Error('Phiếu ' + (d.header.SoPhieu || '') + ' đã huỷ — không sửa được.');
    // Đi ĐÚNG đường mà nút Sửa của màn Thẻ kho đang đi (xem chỗ gọi ở renderBanHang) — không có
    // đường mở form thứ hai, nên luật "lưu xong hoàn tồn theo phiếu cũ rồi trừ lại" vẫn y nguyên.
    await moPhieuBanHangNhieuTab(perm, [], d);
  }

  async function moXemPhieuBanHang(id) { return xemPhieuBanHang(id, {}); }
  function htmlPhieuBanHangDayDu(h, ct) { return { than: htmlPhieuBanHang(h, ct), kieu: STYLE_IN_PHIEU_BH }; }

  return { render, getTabs, taoTheKhoTuPhieu, moFormDatHang, moPhieuTuDon, moXemPhieuBanHang, htmlPhieuBanHangDayDu,
           quyenSuaPhieuBanHang, moSuaPhieuBanHang };
})();
