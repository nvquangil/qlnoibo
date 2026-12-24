const express = require('express');
const { sql } = require('../db');
const { buildCrudRouter } = require('../utils/crudFactory');
const { requireAuth, requirePermission } = require('../middleware/auth');
const { getPool } = require('../db');

const router = express.Router();

// --- Bo phan ---
router.use('/bophan', buildCrudRouter({
  table: 'BoPhan', idCol: 'BoPhanID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'TenBoPhan', sqlType: sql.NVarChar, required: true },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

/* --- Loai vai ---
   v7.36: `duyNhat` cho TenLoaiVai. UNIQUE cua SQL Server bo qua khoang trang CUOI nhung khong chan
   khoang trang DAU / DOI, nen da co that hai ban ghi cung ten "Thô karo Thắng Liên 6111"
   (LoaiVaiID 2144 va 2153): cay vai nhap vao 2144, Chi dinh vai SX tro 2153 => phep loc cay cho phep
   xuat (ghep bang LoaiVaiID) truot sach => "co ton dung loai dung mau ma khong xuat duoc". */
router.use('/loaivai', buildCrudRouter({
  table: 'LoaiVai', idCol: 'LoaiVaiID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'TenLoaiVai', sqlType: sql.NVarChar, required: true, duyNhat: true },
    { name: 'MaLoai', sqlType: sql.NVarChar, trim: true }
  ]
}));

/* --- Mau sac ---
   `MauSac.TenMau` KHONG co UNIQUE (chi MaMau co) nen con de trung hon ca LoaiVai — thuc te dang co
   3 mau Lami trung ten khac ID. Chan ca hai cot. */
router.use('/mausac', buildCrudRouter({
  table: 'MauSac', idCol: 'MauSacID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'MaMau', sqlType: sql.NVarChar, required: true, duyNhat: true },
    { name: 'TenMau', sqlType: sql.NVarChar, required: true, duyNhat: true },
    /* v8.94: anh mau vai (migration_v881). `tuyChon`: CSDL chua chay migration thi bo qua cot nay
       luc ghi — khong lam hong nut Luu cua ca danh muc. Gia tri la duong dan /uploads/<file>
       (frontend upload truoc qua /api/upload roi gui URL), hoac null = xoa anh. */
    { name: 'AnhMau', sqlType: sql.NVarChar(500), tuyChon: true, khongGuiThiGiu: true }
  ]
}));

// --- Danh muc vai (ma vai = loai vai + mau) ---
router.use('/vai', buildCrudRouter({
  table: 'DanhMucVai', idCol: 'VaiID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'MaVai', sqlType: sql.NVarChar, required: true },
    { name: 'LoaiVaiID', sqlType: sql.Int, required: true },
    { name: 'MauSacID', sqlType: sql.Int, required: true },
    { name: 'KhoVai', sqlType: sql.Decimal(10, 2) },
    { name: 'GSM', sqlType: sql.Decimal(10, 2) },
    { name: 'ViTriKho', sqlType: sql.NVarChar },
    { name: 'TonToiThieuKG', sqlType: sql.Decimal(10, 2) },
    { name: 'MaPM', sqlType: sql.NVarChar },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- Phu lieu (the bai, mac, chun, tui bong) ---
router.use('/phulieu', buildCrudRouter({
  table: 'PhuLieu', idCol: 'PhuLieuID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'LoaiPhuLieu', sqlType: sql.NVarChar, required: true },
    { name: 'MaPhuLieu', sqlType: sql.NVarChar, required: true },
    { name: 'TenPhuLieu', sqlType: sql.NVarChar, required: true },
    { name: 'DonViTinh', sqlType: sql.NVarChar },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- Nha gia cong / In theu ---
router.use('/nhagiacong', buildCrudRouter({
  table: 'NhaGiaCong', idCol: 'NhaGiaCongID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'TenNha', sqlType: sql.NVarChar, required: true },
    { name: 'LoaiHinh', sqlType: sql.NVarChar, required: true },
    { name: 'DiaChi', sqlType: sql.NVarChar },
    { name: 'SDT', sqlType: sql.NVarChar },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

/* --- v9.70: Cong tac vien THIET KE (migration_v896) — Nguyen 16/11: "luong CTV, don gia, danh muc CTV".
   DonGiaThietKe = dong / 1 lenh SX; tab Luong CTV (payroll.js /luongctv) dem lenh co CongTacVienID theo thang NgayDat. --- */
router.use('/congtacvien', buildCrudRouter({
  table: 'CongTacVien', idCol: 'CongTacVienID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'TenCTV', sqlType: sql.NVarChar, required: true },
    { name: 'SDT', sqlType: sql.NVarChar },
    { name: 'Email', sqlType: sql.NVarChar },
    { name: 'DonGiaThietKe', sqlType: sql.Decimal(14, 2) },
    { name: 'NganHang', sqlType: sql.NVarChar },
    { name: 'TrangThai', sqlType: sql.NVarChar },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- Nha cung cap ---
router.use('/nhacungcap', buildCrudRouter({
  table: 'NhaCungCap', idCol: 'NCC_ID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'TenNCC', sqlType: sql.NVarChar, required: true },
    { name: 'DiaChi', sqlType: sql.NVarChar },
    { name: 'SDT', sqlType: sql.NVarChar },
    { name: 'MaSoThue', sqlType: sql.NVarChar },
    /* v7.81: đối tác vừa mua vừa bán — trỏ tới đúng dòng trong Danh mục khách hàng để xem công nợ
       2 chiều. Để trống = nhà cung cấp thuần tuý. Xem migration_v696.sql. */
    { name: 'KhachHangID', sqlType: sql.Int, tuyChon: true },
    /* ============================================================================================
       v9.36 — ĐƠN GIÁ VẬN CHUYỂN CỦA NHÀ CUNG CẤP (migration_v888).

       Nguyen 2026-11-09: *"mỗi NCC giá vận chuyển khác nhau"* — khai MỘT LẦN ở đây, lập phiếu nhập
       vải thì hệ thống tự áp cho từng cây (vẫn sửa tay được trên phiếu).

       🔴 Đây CHỈ là giá trị MẶC ĐỊNH để tự điền. Số thật dùng cho giá thành là bản chụp ở
       `VaiCay.PhiVanChuyenDonGia`. Sửa đơn giá ở đây KHÔNG hồi tố những cây đã nhập — cố ý, kế toán
       không chấp nhận hồi tố giá vốn.
       🔴 Phí này KHÔNG vào công nợ NCC (tiền cước trả nhà xe, không phải nợ NCC). Xem khối ghi chú
       v9.36 ở utils/tienVaiNhap.js.
       `PhiVanChuyenDVT` chỉ nhận 'Kg' / 'Met' / NULL (CK_NhaCungCap_PhiVCDVT) — phải TRÙNG
       `DonViTinhGia` của phiếu thì mới tự áp được, lệch đơn vị thì form báo và để nhập tay.

       🔴 `khongGuiThiGiu` BẮT BUỘC (rà chéo bắt được): máy nào còn `module.danhmuc.js` bản cũ trong
       cache sẽ PUT lên body KHÔNG có hai khóa này ⇒ crudFactory ghi NULL ⇒ đơn giá vận chuyển của
       NCC đó mất sạch, im lặng, và từ đó mọi phiếu nhập mới không còn tự áp phí. Đúng bài học
       AnhMau ở v8.94 ngay đầu file này.
       🔴 `rongThanhNull` cho cột DVT: ô chọn có mục "— chưa khai —" với value rỗng, mà chuỗi rỗng
       vi phạm CK_NhaCungCap_PhiVCDVT ⇒ bấm Lưu là lỗi ràng buộc ⇒ chết cả màn danh mục NCC.
       ============================================================================================ */
    { name: 'PhiVanChuyenDonGia', sqlType: sql.Decimal(14, 2), tuyChon: true, khongGuiThiGiu: true },
    { name: 'PhiVanChuyenDVT', sqlType: sql.NVarChar(10), tuyChon: true, khongGuiThiGiu: true, rongThanhNull: true },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

/* ================================================================================================
   v6.69 — ĐỔI TÊN KHÁCH TRONG DANH MỤC THÌ ĐỔI LUÔN TRÊN CÁC PHIẾU ĐÃ LƯU.

   NGUYÊN NHÂN LỖI "danh mục và công nợ không đúng tên khách":
   Các phiếu KHÔNG đọc tên từ danh mục lúc hiển thị — chúng lưu MỘT BẢN SAO chuỗi tên tại thời điểm
   lập (PhieuBanHang.TenKhach, PhieuThu/PhieuChi/CongNoDieuChinh.TenDoiTuong, DonKhachDatHang.TenKhach,
   PhieuNhapLai.TenKhach). Công nợ khách hàng lại GOM THEO CHÍNH CHUỖI ĐÓ (congno.js: GROUP BY
   LTRIM(RTRIM(TenKhach))) chứ không theo KhachHangID.
   => Sửa tên trong Danh mục chỉ đụng đúng bảng KhachHang. Màn Danh mục hiện tên mới, màn Công nợ vẫn
      hiện tên cũ. Tệ hơn: lập phiếu mới sau đó thì cùng một khách bị TÁCH THÀNH HAI DÒNG công nợ.

   VÌ SAO KHÔNG ĐỔI SANG GOM THEO KhachHangID:
   `DonKhachDatHang` KHÔNG có cột KhachHangID (schema.sql) và dữ liệu cũ nhiều phiếu để trống ID vì
   trước đây tên gõ tự do. Chuyển khóa gom sẽ làm rơi mất phần công nợ của những phiếu đó — im lặng.
   Đổi tên đồng loạt là cách giữ nguyên khóa nghiệp vụ hiện hành mà vẫn hết lệch.

   Cùng một việc mà làm bằng tay được thì đã có CLI `utils/gop_ten_khach.js` (gộp các tên viết lệch
   nhau) — chỗ này chỉ lo trường hợp SỬA TÊN trong danh mục.
   ================================================================================================ */
const BANG_TEN_KHACH = [
  { ten: 'DonKhachDatHang', cot: 'TenKhach', dieuKien: '' },
  { ten: 'PhieuBanHang', cot: 'TenKhach', dieuKien: '' },
  { ten: 'PhieuNhapLai', cot: 'TenKhach', dieuKien: '' },
  { ten: 'PhieuThu', cot: 'TenDoiTuong', dieuKien: " AND LoaiDoiTuong = N'KhachHang'" },
  { ten: 'PhieuChi', cot: 'TenDoiTuong', dieuKien: " AND LoaiDoiTuong = N'KhachHang'" },
  { ten: 'CongNoDieuChinh', cot: 'TenDoiTuong', dieuKien: " AND LoaiDoiTuong = N'KhachHang'" }
];
router.put('/khachhang/:id', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res, next) => {
  const tenMoi = String((req.body || {}).TenKhachHang || '').trim();
  if (!tenMoi) return next();                       // thiếu tên -> để CRUD chung báo lỗi như cũ
  const pool = await getPool();
  const cu = (await pool.request().input('id', sql.Int, req.params.id)
    .query('SELECT TenKhachHang FROM KhachHang WHERE KhachHangID=@id')).recordset[0];
  if (!cu) return next();                           // không tìm thấy -> để CRUD chung trả 404
  const tenCu = String(cu.TenKhachHang || '').trim();
  if (tenCu === tenMoi) return next();              // không đổi tên -> đi đường CRUD chung

  /* Đổi tên ở BẢNG DANH MỤC + MỌI BẢNG PHIẾU trong CÙNG MỘT transaction. Hỏng giữa chừng mà không
     quay lui thì nửa bảng tên mới nửa bảng tên cũ — công nợ còn lệch hơn trước khi sửa. */
  const tran = new sql.Transaction(pool);
  await tran.begin();
  try {
    await new sql.Request(tran)
      .input('id', sql.Int, req.params.id)
      .input('ten', sql.NVarChar, tenMoi)
      .input('diaChi', sql.NVarChar, (req.body.DiaChi || null))
      .input('sdt', sql.NVarChar, (req.body.SDT || null))
      .input('email', sql.NVarChar, (req.body.Email || null))
      .input('ghiChu', sql.NVarChar, (req.body.GhiChu || null))
      /* ⚠️ v7.45: DANH SACH COT O DAY PHAI KHOP voi buildCrudRouter('/khachhang') ben duoi.
         Day la duong luu THU HAI cua cung mot form (chi chay khi NGUOI DUNG DOI TEN khach). Thieu
         cot nao la sua ten kem thong tin hoa don thi thong tin hoa don bi xoa trang — im lang.
         Them cot moi vao danh muc khach hang => phai them o CA HAI cho. */
      .input('tenHD', sql.NVarChar, (req.body.TenHoaDon || null))
      .input('mst', sql.NVarChar, (req.body.MaSoThue || null))
      .input('diaChiHD', sql.NVarChar, (req.body.DiaChiHoaDon || null))
      .input('emailHD', sql.NVarChar, (req.body.EmailHoaDon || null))
      .query(`UPDATE KhachHang SET TenKhachHang=@ten, DiaChi=@diaChi, SDT=@sdt, Email=@email, GhiChu=@ghiChu,
                     TenHoaDon=@tenHD, MaSoThue=@mst, DiaChiHoaDon=@diaChiHD, EmailHoaDon=@emailHD
              WHERE KhachHangID=@id`);
    let tongDong = 0;
    const chiTiet = [];
    for (const b of BANG_TEN_KHACH) {
      // Bảng có thể chưa tồn tại (PhieuNhapLai cần migration_v676) -> bỏ qua, không làm hỏng cả lệnh.
      const co = (await new sql.Request(tran).query(`SELECT OBJECT_ID('${b.ten}') AS c`)).recordset[0];
      if (!co || co.c == null) continue;
      const kq = await new sql.Request(tran)
        .input('cu', sql.NVarChar, tenCu)
        .input('moi', sql.NVarChar, tenMoi)
        .query(`UPDATE ${b.ten} SET ${b.cot}=@moi WHERE LTRIM(RTRIM(${b.cot}))=@cu${b.dieuKien}`);
      const n = kq.rowsAffected[0] || 0;
      if (n) chiTiet.push(`${b.ten}: ${n}`);
      tongDong += n;
    }
    await tran.commit();
    console.log('[danhmuc doi ten khach] "%s" -> "%s": %d dong (%s)', tenCu, tenMoi, tongDong, chiTiet.join(', ') || 'không có phiếu nào');
    res.json({
      success: true,
      data: { KhachHangID: Number(req.params.id), TenKhachHang: tenMoi },
      message: tongDong
        ? `Đã đổi tên và cập nhật ${tongDong} dòng trên các phiếu đã lưu (${chiTiet.join(', ')}).`
        : 'Đã đổi tên. Khách này chưa có phiếu nào nên không cần cập nhật thêm.'
    });
  } catch (err) {
    try { await tran.rollback(); } catch (e) { /* transaction có thể đã kết thúc */ }
    console.error('[danhmuc PUT /khachhang/:id] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi đổi tên khách hàng (đã quay lui, dữ liệu giữ nguyên): ' + err.message });
  }
});

// --- Khach hang ---
/* v10.39: tách cấu hình ra hằng + export để màn ZALO BÁN HÀNG (routes/zalocanhan.js) dựng ĐÚNG bộ CRUD
   này dưới quyền KHOHANG (sale gắn/tạo khách ngay trong cuộc chat mà không cần quyền DANHMUC). Một cấu
   hình, một bộ cột, một kiểm trùng — không có "form tạo khách thứ hai" (bài học v9.92). */
const KHACH_HANG_CRUD = {
  table: 'KhachHang', idCol: 'KhachHangID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'TenKhachHang', sqlType: sql.NVarChar, required: true },
    { name: 'DiaChi', sqlType: sql.NVarChar },
    { name: 'SDT', sqlType: sql.NVarChar },
    { name: 'Email', sqlType: sql.NVarChar },
    { name: 'GhiChu', sqlType: sql.NVarChar },
    /* v7.45 (migration_v689): thong tin XUAT HOA DON — hoa don GTGT doc tu day.
       CHUA CHAY migration_v689 thi them/sua khach hang se loi "Invalid column name" (crudFactory
       khong do cot), nen migration phai chay TRUOC khi restart pm2. */
    { name: 'TenHoaDon', sqlType: sql.NVarChar },
    { name: 'MaSoThue', sqlType: sql.NVarChar },
    { name: 'DiaChiHoaDon', sqlType: sql.NVarChar },
    { name: 'EmailHoaDon', sqlType: sql.NVarChar },
    /* v9.75 (migration_v901): % chiết khấu HÀNG KÝ GỬI của khách — phiếu báo bán tự áp làm CK NPP.
       `tuyChon` ⇒ chưa chạy migration thì bỏ qua cột, KHÔNG làm hỏng nút Lưu của cả danh mục khách. */
    { name: 'PhanTramCKKyGui', sqlType: sql.Decimal(5, 2), tuyChon: true },
    /* v9.77 (migration_v903): NHÓM khách hàng — chọn ngay khi tạo/sửa khách (hoặc gán hàng loạt ở tab Nhóm khách hàng).
       Dashboard kinh doanh gom theo nhóm này. NULL = chưa gán nhóm. */
    { name: 'NhomKhachHangID', sqlType: sql.Int, tuyChon: true }
  ]
};
router.use('/khachhang', buildCrudRouter(KHACH_HANG_CRUD));

/* ================================================================================================
   v9.77 — NHÓM KHÁCH HÀNG (migration_v903). Danh mục đơn giản + một route GÁN HÀNG LOẠT.
   Nguyen 19/11: "danh mục nhóm khách hàng, tự thêm khách hàng vào nhóm hoặc khi tạo khách hàng thì chọn nhóm".
   Một khách thuộc TỐI ĐA một nhóm (cột trên KhachHang) — gán ở hai nơi nhưng chỉ một chỗ lưu, không thể lệch.
   ================================================================================================ */
/* 🔴 HAI route riêng PHẢI đứng TRƯỚC router.use('/nhomkhachhang', ...) — router.use bắt mọi đường con
   (bài học route literal trước :param, v5.59). danhmuc.js KHÔNG có lưới bắt lỗi async ⇒ try/catch tại chỗ. */
async function coCotNhomKH(pool) {
  return (await pool.request().query("SELECT COL_LENGTH('KhachHang','NhomKhachHangID') AS c")).recordset[0].c != null;
}
const LOI_V903 = 'Chưa chạy database/migration_v903.sql — chưa có nhóm khách hàng. Chạy migration rồi pm2 restart.';
/* Toàn bộ khách hàng + đang thuộc nhóm nào, để màn "Khách hàng trong nhóm" tích chọn. */
router.get('/nhomkhachhang/:id/khachhang', requireAuth, requirePermission('DANHMUC', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coCotNhomKH(pool))) return res.status(400).json({ success: false, message: LOI_V903 });
    const id = parseInt(req.params.id, 10) || 0;
    const rows = (await pool.request().input('id', sql.Int, id).query(`
      SELECT k.KhachHangID, k.TenKhachHang, k.SDT, k.NhomKhachHangID, n.TenNhom,
             CASE WHEN ISNULL(k.NhomKhachHangID, 0) = @id THEN 1 ELSE 0 END AS TrongNhom
      FROM KhachHang k LEFT JOIN NhomKhachHang n ON n.NhomKhachHangID = k.NhomKhachHangID
      ORDER BY k.TenKhachHang`)).recordset;
    res.json({ success: true, data: rows });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
/* Gán hàng loạt: body { khachHangIds: [...] } = DANH SÁCH ĐẦY ĐỦ khách thuộc nhóm này sau khi lưu.
   Khách bị bỏ tích ⇒ gỡ khỏi nhóm (NULL); khách đang thuộc nhóm KHÁC thì chuyển sang nhóm này (một khách một nhóm). */
router.put('/nhomkhachhang/:id/khachhang', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coCotNhomKH(pool))) return res.status(400).json({ success: false, message: LOI_V903 });
    const id = parseInt(req.params.id, 10) || 0;
    if (!id) return res.status(400).json({ success: false, message: 'Thiếu nhóm.' });
    const ids = [...new Set((Array.isArray(req.body && req.body.khachHangIds) ? req.body.khachHangIds : [])
      .map(x => parseInt(x, 10)).filter(x => x > 0))];
    const tran = new sql.Transaction(pool);
    await tran.begin();
    try {
      await new sql.Request(tran).input('id', sql.Int, id)
        .query('UPDATE KhachHang SET NhomKhachHangID = NULL WHERE NhomKhachHangID = @id');
      if (ids.length) {
        await new sql.Request(tran).input('id', sql.Int, id)
          .query(`UPDATE KhachHang SET NhomKhachHangID = @id WHERE KhachHangID IN (${ids.join(',')})`);
      }
      await tran.commit();
    } catch (e) { try { await tran.rollback(); } catch (_) { /* đã kết thúc */ } throw e; }
    res.json({ success: true, data: { soKhach: ids.length } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.use('/nhomkhachhang', buildCrudRouter({
  table: 'NhomKhachHang', idCol: 'NhomKhachHangID', moduleCode: 'DANHMUC', orderBy: 'ThuTu, TenNhom',
  columns: [
    { name: 'TenNhom', sqlType: sql.NVarChar, required: true, trim: true, duyNhat: true },
    { name: 'MoTa', sqlType: sql.NVarChar },
    { name: 'ThuTu', sqlType: sql.Int },
    /* v11.09 (Nguyen 22/12/2026) — GIÁ BÁN THEO NHÓM KHÁCH, khai MỘT LẦN ở đây rồi áp cho mọi lệnh.
       `tuyChon: true` (v7.81): máy chủ chưa chạy migration_v934 thì ba cột này bị BỎ QUA lúc ghi,
       màn Nhóm khách hàng vẫn lưu được như cũ. Thiếu cờ đó là nút Lưu của cả danh mục chết bằng
       "Invalid column name" dù người dùng không hề đụng tới giá. */
    { name: 'PhanTramGiaBan', sqlType: sql.Decimal(9, 2), tuyChon: true },
    { name: 'HienCotGiaBan', sqlType: sql.Bit, tuyChon: true },
    { name: 'LamTronGiaBan', sqlType: sql.Int, tuyChon: true }
  ]
}));

// --- The kho danh muc (nhom the kho hang hoa, vd "Hang he 2026") ---
// v5.62: + CONG KHAI tung danh muc (link rieng gui khach xem) - xem migration_v656.sql va
// backend/routes/public.js (GET /api/public/catalogue-danhmuc?dm=<slug>).
router.use('/thekhodanhmuc', buildCrudRouter({
  table: 'TheKhoDanhMuc', idCol: 'TheKhoDanhMucID', moduleCode: 'DANHMUC',
  columns: [
    { name: 'TenTheKho', sqlType: sql.NVarChar, required: true },
    { name: 'CongKhai', sqlType: sql.Bit },
    { name: 'Slug', sqlType: sql.NVarChar },
    { name: 'TieuDeCongKhai', sqlType: sql.NVarChar },
    { name: 'MoTaCongKhai', sqlType: sql.NVarChar }
  ]
}));

// --- Nhom san pham (v5.4 - "Loai hang" cua The kho hang hoa, vd Quan be trai/gai - KHAC voi
// TheKhoHangHoa.LoaiHang la NguonHang NhaSanXuat/DatNgoai, xem ghi chu o migration_v54.sql) ---
router.use('/nhomsanpham', buildCrudRouter({
  table: 'DanhMucNhomSanPham', idCol: 'NhomSanPhamID', moduleCode: 'DANHMUC', orderBy: 'TenNhom',
  columns: [
    { name: 'TenNhom', sqlType: sql.NVarChar, required: true }
  ]
}));

// --- Don vi tinh (v4.0 - dung cho dropdown DVT trong don hang san xuat) ---
/* v6.31: DanhMucDonViTinh la NGUON DUY NHAT cho moi o chon don vi trong phan mem.
   + LaDonViGop: danh dau don vi GOM nhieu don vi goc (Ri, Tá, Thùng...) — dung de GOI Y/CANH BAO
     tren giao dien; phep tinh ton kho KHONG dua vao co nay ma dua vao DonViQuyDoi cua tung ma hang.
   + ThuTu: xep don vi goc len truoc don vi gop cho de chon (khong khai thi xep cuoi theo ten). */
router.use('/donvitinh', buildCrudRouter({
  table: 'DanhMucDonViTinh', idCol: 'DonViTinhID', moduleCode: 'DANHMUC',
  orderBy: 'ISNULL(ThuTu, 999), TenDonVi',
  columns: [
    { name: 'TenDonVi', sqlType: sql.NVarChar, required: true },
    { name: 'LaDonViGop', sqlType: sql.Bit },
    { name: 'ThuTu', sqlType: sql.Int },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- Don vi quy doi (v5.21 muc 1, yeu cau "Tạo thêm danh mục đơn vị quy đổi: đvt chính nhân hoặc chia
// hệ số để ra đơn vị quy đổi. Tạo nhiều danh mục đơn vị quy đổi."): moi dong la 1 CAP don vi (vd Ri ->
// Cai, x5) - dung cho Ra lenh san xuat chon 1 cap de dinh dang dong "Tong cong" o Cau truc vai theo dung
// PhepTinh ('Nhan'/'Chia') cua dong do, thay cho fmtDualUnit() cu (luon CHIA, vay tu The kho hang hoa -
// xem migration_v521.sql + module.qlsx.js recalcCvTongCong()/recalcCvTongCongEdit()/printLenhSanXuat()).
router.use('/donviquydoi', buildCrudRouter({
  table: 'DanhMucDonViQuyDoi', idCol: 'ID', moduleCode: 'DANHMUC', orderBy: 'DonViChinh',
  columns: [
    { name: 'DonViChinh', sqlType: sql.NVarChar, required: true },
    { name: 'DonViQuyDoi', sqlType: sql.NVarChar, required: true },
    { name: 'HeSo', sqlType: sql.Decimal(14, 4), required: true },
    { name: 'PhepTinh', sqlType: sql.NVarChar, required: true },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- Cong doan may (v4.0 - khac Cong doan san xuat; dung cho giao viec May + nen bang luong/cham cong) ---
router.use('/congdoanmay', buildCrudRouter({
  table: 'CongDoanMay', idCol: 'CongDoanMayID', moduleCode: 'DANHMUC', orderBy: 'TenCongDoan',
  columns: [
    { name: 'TenCongDoan', sqlType: sql.NVarChar, required: true },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- May san xuat (v5.2 - vd "1 kim", "Vat so" - gan theo Nhan vien de biet ho ngoi may nao, phuc vu tinh luong) ---
router.use('/maysanxuat', buildCrudRouter({
  table: 'MaySanXuat', idCol: 'MaySanXuatID', moduleCode: 'DANHMUC', orderBy: 'TenMay',
  columns: [
    { name: 'TenMay', sqlType: sql.NVarChar, required: true },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- Nhan vien (v4.0 - danh sach cong nhan theo bo phan, dung de giao viec Cat/May + nen bang luong/cham cong) ---
// v5.2: bo sung MaySanXuatID (may san xuat ho dang ngoi, phuc vu tinh luong theo may).
router.use('/nhanvien', buildCrudRouter({
  table: 'NhanVien', idCol: 'NhanVienID', moduleCode: 'DANHMUC', orderBy: 'HoTen',
  columns: [
    { name: 'HoTen', sqlType: sql.NVarChar, required: true },
    { name: 'MaNhanVien', sqlType: sql.NVarChar },
    { name: 'BoPhanID', sqlType: sql.Int },
    { name: 'MaySanXuatID', sqlType: sql.Int },
    { name: 'SDT', sqlType: sql.NVarChar },
    { name: 'NgayVao', sqlType: sql.Date },
    { name: 'TrangThai', sqlType: sql.NVarChar },
    { name: 'GhiChu', sqlType: sql.NVarChar }
  ]
}));

// --- Cong doan san xuat (co thu tu, dung rieng logic khong qua factory) ---
router.get('/congdoan', requireAuth, requirePermission('DANHMUC', 'view'), async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query('SELECT * FROM CongDoanSanXuat ORDER BY ThuTu');
  res.json({ success: true, data: result.recordset });
});
// v5.7: bo sung MaCongDoan (yeu cau v5.7 "Danh mục Công đoạn sản xuất – thêm mã công đoạn" - de cac noi
// trong QLSX co the tham chieu cong doan theo MA on dinh thay vi TEN de bi doi). Xem migration_v57.sql.
// v5.9: MaCongDoan gio THAT SU duoc dung cho logic (qlsx.js, khohang.js, middleware/auth.js - xem
// migration_v59.sql) - vi vay them cot LaHeThong (BIT) danh dau 8 cong doan he thong, va CHAN sua/xoa
// MaCongDoan cua cac dong nay qua PUT/DELETE ben duoi, tranh chi CHUYEN fragility tu TenCongDoan sang
// MaCongDoan (neu MaCongDoan van tu do sua duoc nhu TenCongDoan truoc day thi coi nhu chua fix duoc gi).
// TenCongDoan/ThuTu VAN sua tu do duoc ke ca voi dong he thong - doi TEN hien thi gio an toan.
router.post('/congdoan', requireAuth, requirePermission('DANHMUC', 'create'), async (req, res) => {
  const pool = await getPool();
  const { TenCongDoan, ThuTu, MaCongDoan } = req.body;
  // LaHeThong KHONG nhan tu client - chi duoc gan qua migration cho 8 cong doan he thong goc, cong
  // doan tao moi qua Danh muc luon la LaHeThong=0 (mac dinh cua cot, khong can gui trong INSERT).
  try {
    const result = await pool.request()
      .input('TenCongDoan', sql.NVarChar, TenCongDoan)
      .input('ThuTu', sql.Int, ThuTu)
      .input('MaCongDoan', sql.NVarChar, MaCongDoan || null)
      .query('INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan) OUTPUT INSERTED.* VALUES (@TenCongDoan, @ThuTu, @MaCongDoan)');
    res.json({ success: true, data: result.recordset[0] });
  } catch (err) {
    console.error(err);
    // v5.9: migration_v59.sql them unique index tren MaCongDoan - truoc day nhap trung ma se duoc
    // chap nhan (khong khoa), gio se nem loi tai day. Bat rieng de tra thong bao de hieu thay vi
    // de rot thanh unhandled rejection (Express 4 khong tu wrap async route).
    const msg = /UQ_CongDoanSanXuat_MaCongDoan/.test(err.message)
      ? 'Mã công đoạn này đã được dùng cho công đoạn khác - vui lòng chọn mã khác.'
      : ('Lỗi khi tạo công đoạn: ' + err.message);
    res.status(400).json({ success: false, message: msg });
  }
});
router.put('/congdoan/:id', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res) => {
  const pool = await getPool();
  const { TenCongDoan, ThuTu, MaCongDoan } = req.body;
  try {
    const cur = (await pool.request().input('id', sql.Int, req.params.id)
      .query('SELECT MaCongDoan, LaHeThong FROM CongDoanSanXuat WHERE StageID=@id')).recordset[0];
    if (!cur) return res.status(404).json({ success: false, message: 'Không tìm thấy công đoạn.' });
    // v5.9: cong doan HE THONG (LaHeThong=1) khoa Ma cong doan - nhieu noi trong qlsx.js/khohang.js dung
    // ma nay de nhan dien dung logic (vd 'CAT'/'MAY'/'KN'), sua se lam gian doan giong het van de TenCongDoan
    // truoc day (dinh chan o day - frontend cung khoa o giao dien, xem module.danhmuc.js, nhung backend moi
    // la lop chan THAT SU). TenCongDoan/ThuTu khong bi chan - doi ten hien thi van an toan.
    const newMa = MaCongDoan || null;
    if (cur.LaHeThong && newMa !== cur.MaCongDoan) {
      return res.status(400).json({ success: false, message: 'Đây là công đoạn hệ thống - không thể đổi Mã công đoạn (dùng để hệ thống nhận diện đúng luồng chuyển công đoạn). Vẫn đổi được Tên công đoạn/Thứ tự.' });
    }
    const result = await pool.request()
      .input('id', sql.Int, req.params.id)
      .input('TenCongDoan', sql.NVarChar, TenCongDoan)
      .input('ThuTu', sql.Int, ThuTu)
      .input('MaCongDoan', sql.NVarChar, newMa)
      .query('UPDATE CongDoanSanXuat SET TenCongDoan=@TenCongDoan, ThuTu=@ThuTu, MaCongDoan=@MaCongDoan OUTPUT INSERTED.* WHERE StageID=@id');
    res.json({ success: true, data: result.recordset[0] });
  } catch (err) {
    console.error(err);
    const msg = /UQ_CongDoanSanXuat_MaCongDoan/.test(err.message)
      ? 'Mã công đoạn này đã được dùng cho công đoạn khác - vui lòng chọn mã khác.'
      : ('Lỗi khi cập nhật công đoạn: ' + err.message);
    res.status(400).json({ success: false, message: msg });
  }
});
router.delete('/congdoan/:id', requireAuth, requirePermission('DANHMUC', 'delete'), async (req, res) => {
  const pool = await getPool();
  try {
    // v5.9: chan xoa cong doan HE THONG (LaHeThong=1) - xoa 1 trong 8 cong doan nay se pha vo luong
    // chuyen cong doan cho MOI don hang tu do tro di (khong chi don dang o dung cong doan bi xoa).
    const cur = (await pool.request().input('id', sql.Int, req.params.id)
      .query('SELECT LaHeThong FROM CongDoanSanXuat WHERE StageID=@id')).recordset[0];
    if (!cur) return res.status(404).json({ success: false, message: 'Không tìm thấy công đoạn.' });
    if (cur.LaHeThong) {
      return res.status(400).json({ success: false, message: 'Đây là công đoạn hệ thống - không thể xóa (sẽ phá vỡ luồng chuyển công đoạn của toàn bộ đơn hàng).' });
    }
    await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM CongDoanSanXuat WHERE StageID=@id');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xóa công đoạn: ' + err.message });
  }
});

// --- Cau hinh he thong (email canh bao, so ngay canh bao) ---
router.get('/cauhinh', requireAuth, requirePermission('DANHMUC', 'view'), async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query('SELECT * FROM CauHinhHeThong');
  const map = {};
  result.recordset.forEach(r => { map[r.ConfigKey] = r.ConfigValue; });
  res.json({ success: true, data: map });
});
router.put('/cauhinh', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res) => {
  const pool = await getPool();
  const entries = Object.entries(req.body || {});
  for (const [key, value] of entries) {
    await pool.request()
      .input('k', sql.NVarChar, key)
      .input('v', sql.NVarChar, String(value))
      .query(`MERGE CauHinhHeThong AS t USING (SELECT @k AS ConfigKey) AS s ON t.ConfigKey = s.ConfigKey
              WHEN MATCHED THEN UPDATE SET ConfigValue = @v
              WHEN NOT MATCHED THEN INSERT (ConfigKey, ConfigValue) VALUES (@k, @v);`);
  }
  res.json({ success: true });
});

/* ================================================================================================
   DANH MUC HANG HOA (MA HANG)  — v6.94

   ⚠️ KHONG tao bang moi. `TheKhoHangHoa` DA LA danh muc hang hoa; truoc day chi thieu MOT MAN HINH de
   sua ma / ten, nen nguoi dung go sai la khong sua duoc. Tao bang `DanhMucHangHoa` rieng se thanh hai
   nguon su that cho cung mot thu — chac chan lech nhau.

   Man hinh nay chi quan cac truong CAP MA HANG: MaHang, TenHang, 2 DVT, ty le quy doi, gia ban.
   Mau / anh / danh muc the kho / cong khai van thuoc form The kho hang hoa.

   ⚠️ DOI MA HANG AN TOAN: moi bang khac tro vao ma hang bang MaHangID (khoa so), khong luu chuoi
   MaHang. Doi MaHang khong lam dut lien ket nao. (Khac han voi ten khach — cho do la ban sao chuoi
   dong bang tren tung phieu, doi phai cascade tay; xem utils/gop_ten_khach.js.)

   ⚠️ KHONG dung buildCrudRouter: PUT cua factory ghi TAT CA cot duoc liet ke theo req.body, thieu
   truong la ghi NULL. O day con phai chuan hoa MaHang, kiem trung, va chan xoa co giai thich.
   ================================================================================================ */
const { noiDangDungMaHang } = require('../utils/maHangThamChieu');
const { capNhatMaHang, coCotTenHoaDon } = require('../utils/maHangCapNhat');
/* v7.88: giá nhập dùng CHUNG với báo cáo Tồn kho hàng hóa — xem utils/giaNhapHangHoa.js.
   `donViChinhLaGop` lấy từ banHangCommon (bản định nghĩa dùng chung), không tự viết lại. */
const { mapGiaNhap, giaTheoDvChinh } = require('../utils/giaNhapHangHoa');
const { donViChinhLaGop } = require('../utils/banHangCommon');

const chuanMaHang = (x) => String(x == null ? '' : x).trim().toUpperCase();

router.get('/hanghoa', requireAuth, requirePermission('DANHMUC', 'view'), async (req, res) => {
  const pool = await getPool();
  /* v7.46: TenHoaDon den tu migration_v690 — chua chay thi tra NULL de man hinh chay nhu cu. */
  const cotTenHD = (await coCotTenHoaDon(pool)) ? 'h.TenHoaDon' : 'CAST(NULL AS NVARCHAR(255)) AS TenHoaDon';
  const rows = (await pool.request().query(`
    SELECT h.MaHangID, h.MaHang, h.TenHang, ${cotTenHD}, h.DonViCoBan, h.DonViQuyDoi, h.LoaiRi, h.GiaBan,
           ${/* v7.86: tra ve CA ID — form Sua can ID de chon san dung danh muc, bang thi hien TenTheKho. */''}
           h.TheKhoDanhMucID, nsp.TenNhom, tk.TenTheKho,
           -- de man hinh biet ma nao dang duoc dung (khong xoa duoc) ma khong phai bam thu
           (SELECT COUNT(*) FROM PhieuNhapKhoHangChiTiet ct WHERE ct.MaHangID = h.MaHangID) AS SoDongNhapKho
    FROM TheKhoHangHoa h
    LEFT JOIN DanhMucNhomSanPham nsp ON nsp.NhomSanPhamID = h.NhomSanPhamID
    LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
    ORDER BY h.MaHang`)).recordset;
  /* ================================================================================================
     v7.88 — COT GIA NHAP (chi de XEM, khong khai tay, khong them cot CSDL).
     Nguyen: "danh muc hang hoa (ma hang) them cot gia nhap" + "nhap tu san xuat lay tu gia thanh
     1 cai". Dung LAI dung cong thuc cua bao cao Ton kho hang hoa (utils/giaNhapHangHoa.js):
       - hang mua ngoai -> binh quan gia quyen tu phieu nhap NCC, da theo DVT CHINH
       - hang tu san xuat -> gia thanh 1 cai da chot o GiaVonHangHoa, phai NHAN he so neu don vi
         chinh la don vi GOP thi moi cung don vi voi cot Gia ban
     ⚠️ Viet cong thuc rieng o day la Danh muc va Bao cao cung goi "gia nhap" ma ra hai so khac nhau.
     ================================================================================================ */
  const gnMap = await mapGiaNhap(pool);
  rows.forEach(r => {
    const gn = gnMap.get(r.MaHangID);
    const gia = giaTheoDvChinh(gn, r, donViChinhLaGop);
    r.GiaNhap = gia == null ? null : Math.round(gia * 100) / 100;
    r.NguonGiaNhap = gn ? gn.nguon : null;
  });
  res.json({ success: true, data: rows });
});

router.post('/hanghoa', requireAuth, requirePermission('DANHMUC', 'create'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  const ma = chuanMaHang(b.MaHang);
  const ten = String(b.TenHang || '').trim();
  if (!ma || !ten) return res.status(400).json({ success: false, message: 'Phải có Mã hàng và Tên hàng.' });
  const trung = (await pool.request().input('m', sql.NVarChar, ma)
    .query('SELECT MaHangID FROM TheKhoHangHoa WHERE MaHang = @m')).recordset[0];
  if (trung) return res.status(400).json({ success: false, message: `Mã hàng "${ma}" đã có trong danh mục.` });
  const he = Math.max(1, parseInt(b.LoaiRi, 10) || 1);
  const coTenHD = await coCotTenHoaDon(pool);   // v7.46 (migration_v690)
  const r = await pool.request()
    .input('MaHang', sql.NVarChar, ma)
    .input('TenHang', sql.NVarChar, ten)
    .input('TenHoaDon', sql.NVarChar, String(b.TenHoaDon || '').trim() || null)
    .input('DonViCoBan', sql.NVarChar, String(b.DonViCoBan || '').trim() || null)
    .input('DonViQuyDoi', sql.NVarChar, String(b.DonViQuyDoi || '').trim() || null)
    .input('LoaiRi', sql.Int, he)
    .input('GiaBan', sql.Decimal(14, 2), b.GiaBan === '' || b.GiaBan == null ? 0 : b.GiaBan)
    /* v7.86: THEM MOI cung phai luu duoc danh muc. Truoc day chi PUT nhan TheKhoDanhMucID, nen tao ma
       o day xong van phai mo lai form Sua de chon danh muc — cung mot o ma hai duong xu ly khac nhau. */
    .input('TheKhoDanhMucID', sql.Int, b.TheKhoDanhMucID || null)
    .query(`INSERT INTO TheKhoHangHoa (MaHang, TenHang, DonViCoBan, DonViQuyDoi, LoaiRi, GiaBan, LoaiHang, TheKhoDanhMucID${coTenHD ? ', TenHoaDon' : ''})
            OUTPUT INSERTED.MaHangID, INSERTED.MaHang, INSERTED.TenHang
            VALUES (@MaHang, @TenHang, @DonViCoBan, @DonViQuyDoi, @LoaiRi, @GiaBan, N'DatNgoai', @TheKhoDanhMucID${coTenHD ? ', @TenHoaDon' : ''})`);
  res.json({ success: true, data: r.recordset[0] });
});

router.put('/hanghoa/:id', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  /* v6.98: dung CHUNG capNhatMaHang() voi phieu nhap kho (dong khai) — mot bo truong, mot duong ghi.
     Truoc day moi ben tu viet UPDATE rieng; hai ban sao la som muon lech (mot ben quen ISNULL la xoa
     trang du lieu). Field name gui len theo kieu camelCase cua util. */
  try {
    const kq = await capNhatMaHang(pool, null, parseInt(req.params.id, 10), {
      maHang: b.MaHang, tenHang: b.TenHang,
      donViCoBan: b.DonViCoBan, donViQuyDoi: b.DonViQuyDoi, loaiRi: b.LoaiRi,
      giaBan: b.GiaBan, nhomSanPhamId: b.NhomSanPhamID,
      maBarcode: b.MaBarcode,
      /* v7.46: chi truyen khoa `tenHoaDon` khi form CO gui — util phan biet "gui rong = xoa" voi
         "khong gui = giu nguyen" bang hasOwnProperty, nen dat san undefined la thanh "xoa". */
      ...(Object.prototype.hasOwnProperty.call(b, 'TenHoaDon') ? { tenHoaDon: b.TenHoaDon } : {}),
      /* v7.86: y het nhu tren cho DANH MUC THE KHO — o chon co muc "— khong —" nen phai xoa duoc,
         nhung client nao khong gui truong nay thi tuyet doi khong duoc coi la xoa. */
      ...(Object.prototype.hasOwnProperty.call(b, 'TheKhoDanhMucID') ? { theKhoDanhMucId: b.TheKhoDanhMucID } : {})
    });
    const tin = [];
    if (kq.doiMa) {
      tin.push(`Đã đổi mã ${kq.doiMa.tu} → ${kq.doiMa.den}. Mọi phiếu cũ vẫn liên kết đúng (các bảng lưu theo ID, không lưu chuỗi mã).`);
    }
    /* v7.02: BAO RO khi doi DVT/ty le — so trong kho khong doi nhung Y NGHIA doi, moi cho hien thi
       (the kho, phieu ban hang, bao cao ton) se doc lai theo ty le moi. Doi im lang la nguoi dung
       thay "2 Ri5" bien thanh "5" ma khong hieu vi sao. */
    if (kq.doiDonVi && kq.doiDonVi.length) {
      tin.push('⚠️ Đã đổi ' + kq.doiDonVi.join(', ')
        + '. Số lượng trong kho KHÔNG đổi, nhưng mọi chỗ hiển thị sẽ đọc lại theo tỷ lệ mới — kiểm tra lại tồn kho và các phiếu bán hàng của mã này.');
    }
    res.json({ success: true, message: tin.length ? tin.join(' ') : 'Đã lưu.' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete('/hanghoa/:id', requireAuth, requirePermission('DANHMUC', 'delete'), async (req, res) => {
  const pool = await getPool();
  const id = parseInt(req.params.id, 10);
  const h = (await pool.request().input('id', sql.Int, id)
    .query('SELECT MaHang FROM TheKhoHangHoa WHERE MaHangID = @id')).recordset[0];
  if (!h) return res.status(404).json({ success: false, message: 'Không tìm thấy mã hàng.' });
  // Chan co GIAI THICH: cau "có thể đang được tham chiếu ở nơi khác" cua factory khong giup gi.
  const vuong = await noiDangDungMaHang(pool, id);
  if (vuong.length) {
    return res.status(400).json({
      success: false,
      message: `Không xóa được mã ${h.MaHang} — đang dùng ở: ${vuong.join(', ')}. Phải xóa/hủy các chứng từ đó trước.`
    });
  }
  // Thẻ kho (TheKhoChiTietMau) va gia von mat theo ON DELETE CASCADE.
  await pool.request().input('id', sql.Int, id).query('DELETE FROM TheKhoHangHoa WHERE MaHangID = @id');
  res.json({ success: true, message: `Đã xóa mã ${h.MaHang} khỏi danh mục.` });
});

module.exports = router;
module.exports.KHACH_HANG_CRUD = KHACH_HANG_CRUD;   // v10.39: routes/zalocanhan.js dùng lại
