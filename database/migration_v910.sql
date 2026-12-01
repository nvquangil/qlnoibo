/* ================================================================================================
   migration_v910.sql  (v10.10)  —  BẢNG LƯƠNG TỔNG HỢP + FILE CHUYỂN KHOẢN MẪU TECHCOMBANK

   Nguyen 24/11/2026: *"Thêm bảng lương tổng hợp của cả công ty bỏ qua GC/in thêu, CTV thiết kế.
   Xuất ra file CK theo mẫu của Techcombank (tên người thụ hưởng không dấu)."*

   An toàn chạy lại nhiều lần (IF NOT EXISTS / COL_LENGTH / MERGE). KHÔNG sửa dữ liệu đang có.

   Gồm ba phần:
     1. Bảng `DanhMucMaNganHang` — MÃ NGÂN HÀNG 8 SỐ mà Techcombank bắt buộc có ở cột G.
        🔴 VÌ SAO PHẢI CÓ BẢNG NÀY: hồ sơ nhân viên chỉ lưu `NhanVien.TenNganHang` là CHỮ TỰ GÕ
        ("MB", "Quân đội", "MBBank"...). File ngân hàng đòi mã 8 số (01311003...). Không có bảng ánh
        xạ thì hoặc phải gõ tay 47 dòng mỗi tháng, hoặc phần mềm phải ĐOÁN mã — đoán sai là tiền
        chuyển sang ngân hàng khác. Bảng này để kế toán khai MỘT LẦN, dùng mãi.
        ⛔ CỐ Ý KHÔNG nạp sẵn mã nào: mã Citad là dữ liệu của ngân hàng, tôi không tự điền vào CSDL
        thật. Kế toán bấm "Nhập từ file CK cũ" (đọc đúng 2 cột G+H của chính file mẫu) hoặc gõ tay.
     2. Ba cột cấu hình chuyển khoản trên `CauHinhLuong` (số tài khoản công ty, số tham chiếu, diễn giải).
     3. Dòng `ChucNang` cho tab mới PAYROLL/luongtonghop (MacDinhCho = 1 — xem ghi chú ở cuối).
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v910: Luong tong hop + file CK Techcombank ---';
GO

/* ---------------- 1. Danh mục MÃ NGÂN HÀNG ---------------- */
IF OBJECT_ID('DanhMucMaNganHang', 'U') IS NULL
BEGIN
  CREATE TABLE DanhMucMaNganHang (
    ID            INT IDENTITY(1,1) PRIMARY KEY,
    /* Tên ngân hàng NHƯ ĐANG GÕ TRONG HỒ SƠ NHÂN VIÊN (NhanVien.TenNganHang). Khớp theo bản đã
       chuẩn hoá (bỏ dấu, thường hoá, bỏ khoảng trắng/ký tự lạ) nên "MB", "mb bank", "MBBank" khai
       một dòng là đủ; muốn chắc thì khai thêm dòng cho từng cách gõ. */
    TenNganHang   NVARCHAR(200) NOT NULL,
    /* Mã ngân hàng hưởng — cột G của mẫu Techcombank, "Nhập 8 ký tự số".
       VARCHAR chứ KHÔNG phải INT: mã bắt đầu bằng số 0 (01202001) — để kiểu số là mất số 0 đầu,
       ngân hàng từ chối cả file. */
    MaNganHang    VARCHAR(20)   NOT NULL,
    /* Tên ngân hàng VIẾT THEO CÁCH NGÂN HÀNG MUỐN (cột H, "Không bắt buộc nhập"):
       vd "DAU TU VA PHAT TRIEN VN ( BIDV)". Để trống thì cột H trong file để trống. */
    TenNganHangCK NVARCHAR(200) NULL,
    GhiChu        NVARCHAR(255) NULL,
    CreatedAt     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
  );
  /* Một tên ngân hàng chỉ được trỏ tới MỘT mã — trùng là lúc xuất file không biết chọn mã nào. */
  CREATE UNIQUE INDEX UX_DanhMucMaNganHang_Ten ON DanhMucMaNganHang(TenNganHang);
  PRINT '  + Da tao bang DanhMucMaNganHang';
END
ELSE PRINT '  = DanhMucMaNganHang da co, bo qua';
GO

/* ---------------- 2. Cấu hình chuyển khoản (CauHinhLuong ID=1) ---------------- */
IF COL_LENGTH('CauHinhLuong', 'CKTaiKhoanCongTy') IS NULL
BEGIN
  /* Cột B "From Account / Tài khoản chuyển tiền (Nhập tối đa 14 ký tự số)" — tài khoản công ty
     đứng ra chi lương. VARCHAR vì có thể bắt đầu bằng 0. */
  ALTER TABLE CauHinhLuong ADD CKTaiKhoanCongTy VARCHAR(20) NULL;
  PRINT '  + CauHinhLuong.CKTaiKhoanCongTy';
END
ELSE PRINT '  = CauHinhLuong.CKTaiKhoanCongTy da co';
GO
IF COL_LENGTH('CauHinhLuong', 'CKSoThamChieu') IS NULL
BEGIN
  /* Cột A "Reference number / Số tham chiếu" — trong file mẫu mọi dòng đều là "AX04" (mã lô của
     doanh nghiệp tại Techcombank), nên để một ô cấu hình chứ không sinh tự động. */
  ALTER TABLE CauHinhLuong ADD CKSoThamChieu NVARCHAR(50) NULL;
  PRINT '  + CauHinhLuong.CKSoThamChieu';
END
ELSE PRINT '  = CauHinhLuong.CKSoThamChieu da co';
GO
IF COL_LENGTH('CauHinhLuong', 'CKDienGiai') IS NULL
BEGIN
  /* Cột F "Description / Diễn giải" — file mẫu ghi "T9". Để trống thì phần mềm tự dùng "T<tháng>".
     Có {thang} / {nam} trong chuỗi thì thay bằng tháng / năm của kỳ lương đang xuất. */
  ALTER TABLE CauHinhLuong ADD CKDienGiai NVARCHAR(100) NULL;
  PRINT '  + CauHinhLuong.CKDienGiai';
END
ELSE PRINT '  = CauHinhLuong.CKDienGiai da co';
GO

/* ---------------- 3. Chức năng cho tab "Lương tổng hợp" ----------------
   MacDinhCho = 1: đây là tab NGHIỆP VỤ bình thường của phân hệ Tính lương, không phải quyền đặc
   biệt — ai đã được cấp Tính lương thì thấy luôn, khỏi phải đi tick thêm sau khi deploy (đúng cách
   làm của PAYROLL/nghiphepnam v909). Ai không được xem lương thì đã bị chặn ở cấp phân hệ rồi.
   ⚠️ Vẫn phải có DÒNG này: thiếu nó thì ma trận phân quyền không có chỗ để BỎ tick cho người
   không được xem bảng tổng hợp (bài học "TAB MỚI ⇒ INSERT dòng ChucNang cùng migration"). */
IF OBJECT_ID('ChucNang', 'U') IS NOT NULL
BEGIN
  IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NOT NULL
  BEGIN
    MERGE ChucNang AS t
    USING (SELECT N'PAYROLL' AS ModuleCode, N'luongtonghop' AS MaChucNang,
                  N'Lương tổng hợp — cả công ty + xuất file CK' AS TenChucNang, 12 AS ThuTu, 1 AS MacDinhCho) AS s
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN MATCHED THEN UPDATE SET TenChucNang = s.TenChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
         VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang PAYROLL/luongtonghop (MacDinhCho = 1)';
  END
  ELSE PRINT '  ! ChucNang chua co cot MacDinhCho — bo qua (chay migration cu truoc)';
END
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra:';
SELECT 'DanhMucMaNganHang' AS Bang, COUNT(*) AS SoDong FROM DanhMucMaNganHang;
SELECT CKTaiKhoanCongTy, CKSoThamChieu, CKDienGiai FROM CauHinhLuong WHERE ID = 1;
SELECT ModuleCode, MaChucNang, TenChucNang, MacDinhCho
  FROM ChucNang WHERE ModuleCode = N'PAYROLL' AND MaChucNang = N'luongtonghop';
PRINT '--- migration_v910 XONG ---';
PRINT 'Buoc tiep: pm2 restart, roi vao Tinh luong > Luong tong hop > "Ma ngan hang" de khai ma 8 so';
PRINT '(nut "Nhap tu file CK cu" doc dung 2 cot G+H cua chinh file mau Techcombank).';
GO
