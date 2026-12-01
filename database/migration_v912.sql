/* ================================================================================================
   migration_v912.sql  (v10.12)  —  ĐỦ TRƯỜNG CỦA MỘT TÀI KHOẢN NHẬN LƯƠNG

   Nguyen 24/11/2026: *"Cột STK nếu thiếu có thể click vào để bổ sung luôn và lưu vào danh mục của
   họ. Lưu đủ các trường yêu cầu của tài khoản."*

   Hồ sơ nhân viên tới trước v10.12 chỉ có BA ô ngân hàng: `SoTaiKhoanNH`, `TenNganHang`,
   `ChiNhanhNH`. Thiếu đúng những thứ ngân hàng ĐÒI để chuyển được tiền:

     1. `TenChuTaiKhoan` — 🔴 QUAN TRỌNG NHẤT. File CK cột D "Tên người thụ hưởng" tới nay lấy
        `HoTen` bỏ dấu. Nhưng tên trên TÀI KHOẢN có thể KHÁC tên trong hồ sơ: người lấy chồng đổi
        tên, hồ sơ ghi tên gọi khác giấy tờ, hoặc lương nhận qua tài khoản người thân. Sai tên thụ
        hưởng là ngân hàng TRẢ VỀ dòng đó. Để trống thì vẫn lấy HoTen như cũ.
     2. `TinhThanhNH` — cột "Province / Địa bàn" của mẫu CK cũ (`/bangluong/ck`), từ trước tới nay
        xuất ra TRỐNG vì không có chỗ nào khai.
     3. `MaNganHangNV` — mã ngân hàng 8 số khai RIÊNG cho người này, đè lên mã tra theo tên ngân
        hàng ở `DanhMucMaNganHang`. Cần vì tên ngân hàng mỗi người gõ một kiểu: ai gõ lạ quá thì
        khai thẳng mã cho người đó, khỏi phải đi sửa danh mục ("không ràng buộc").

   ⛔ Cả ba đều NULL được, KHÔNG DEFAULT, KHÔNG CHECK — không ép ai khai, đúng chốt "không ràng
   buộc". Thiếu thì phần mềm lùi về cách cũ (tên = HoTen, mã = tra danh mục, địa bàn = trống).

   An toàn chạy lại nhiều lần. KHÔNG sửa dữ liệu đang có.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v912: Du truong cua mot tai khoan nhan luong ---';
GO

IF COL_LENGTH('NhanVien', 'TenChuTaiKhoan') IS NULL
BEGIN
  /* Tên ĐÚNG NHƯ ĐĂNG KÝ Ở NGÂN HÀNG. Vẫn lưu CÓ DẤU cho dễ đọc / dễ đối chiếu; lúc xuất file CK
     phần mềm mới bỏ dấu + viết thường (ngân hàng yêu cầu), không bắt kế toán gõ sẵn không dấu. */
  ALTER TABLE NhanVien ADD TenChuTaiKhoan NVARCHAR(200) NULL;
  PRINT '  + NhanVien.TenChuTaiKhoan';
END
ELSE PRINT '  = NhanVien.TenChuTaiKhoan da co';
GO

IF COL_LENGTH('NhanVien', 'TinhThanhNH') IS NULL
BEGIN
  /* Cột "Province / Địa bàn" của mẫu CK cũ. Techcombank 8 cột KHÔNG dùng, nhưng mẫu cũ có và đang
     xuất ra trống — khai ở đây là hai mẫu cùng dùng được một chỗ dữ liệu. */
  ALTER TABLE NhanVien ADD TinhThanhNH NVARCHAR(200) NULL;
  PRINT '  + NhanVien.TinhThanhNH';
END
ELSE PRINT '  = NhanVien.TinhThanhNH da co';
GO

IF COL_LENGTH('NhanVien', 'MaNganHangNV') IS NULL
BEGIN
  /* VARCHAR chứ KHÔNG INT: mã bắt đầu bằng số 0 (01311003) — để kiểu số là mất số 0 đầu, ngân hàng
     từ chối cả file. Cùng lý do với DanhMucMaNganHang.MaNganHang (migration_v910). */
  ALTER TABLE NhanVien ADD MaNganHangNV VARCHAR(20) NULL;
  PRINT '  + NhanVien.MaNganHangNV';
END
ELSE PRINT '  = NhanVien.MaNganHangNV da co';
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra — nhan vien dang lam viec, thieu gi de chuyen khoan duoc:';
SELECT COUNT(*) AS TongNVDangLam,
       SUM(CASE WHEN ISNULL(LTRIM(RTRIM(SoTaiKhoanNH)), N'') = N'' THEN 1 ELSE 0 END) AS ThieuSoTaiKhoan,
       SUM(CASE WHEN ISNULL(LTRIM(RTRIM(TenNganHang)), N'') = N'' THEN 1 ELSE 0 END) AS ThieuTenNganHang,
       SUM(CASE WHEN ISNULL(LTRIM(RTRIM(TenChuTaiKhoan)), N'') = N'' THEN 1 ELSE 0 END) AS ChuaKhaiTenChuTK
  FROM NhanVien
  WHERE ISNULL(TrangThaiLaoDong, N'') <> N'Đã nghỉ việc';
PRINT '--- migration_v912 XONG ---';
PRINT 'Buoc tiep: pm2 restart, roi vao Tinh luong > Luong tong hop > bam o "So tai khoan" cua mot dong';
PRINT '(ChuaKhaiTenChuTK khong phai loi: de trong thi file CK van lay Ho ten nhu cu).';
GO
