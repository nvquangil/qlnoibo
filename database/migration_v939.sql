/* ==================================================================================================
   migration_v939 — KHOÁ TÀI KHOẢN TẠM THỜI KHI SAI MẬT KHẨU NHIỀU LẦN   (Nguyen 23/12/2026, v11.40)

   Bối cảnh: bỏ lớp OTP của Cloudflare Access ⇒ trang đăng nhập qlnb.thoitrangmoyn.id.vn nhìn thẳng ra
   internet. Lớp chống dò theo IP (utils/chongDoMatKhau.js, v5.66.1) nằm trong RAM và tính theo IP — kẻ dò
   đổi IP là qua. Lớp này khoá THEO TÀI KHOẢN, ghi trong CSDL ⇒ đổi IP hay pm2 restart đều không thoát.

   Thêm 2 cột vào bảng Users hiện có (không đổi tên bảng/cột nào):
     FailedLoginAttempts INT NOT NULL DEFAULT 0   — số lần sai liên tiếp
     LockoutUntil        DATETIME2 NULL           — khoá đến lúc này (NULL = không khoá). DATETIME2 + SYSDATETIME()
                                                     theo quy ước mọi cột thời gian của dự án.
   Luật (routes/auth.js + utils/khoaTaiKhoan.js): sai ⇒ +1; đủ 5 lần ⇒ khoá 15 phút + báo Telegram; đúng ⇒ về 0.
   Chưa chạy file này phần mềm VẪN đăng nhập được (route dò cột trước khi dùng) — chỉ thiếu lớp khoá theo tài khoản.
   Chạy lại an toàn (gác COL_LENGTH). Chỉ chú thích "--" ở phần chạy (bài học v10.82).

   Chạy:  sqlcmd -S server -d QLNoiBo -i "database\migration_v939.sql"   rồi   pm2 restart all
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v939: Users.FailedLoginAttempts + Users.LockoutUntil ---';
GO

IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang Users - chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF COL_LENGTH('dbo.Users', 'FailedLoginAttempts') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD FailedLoginAttempts INT NOT NULL CONSTRAINT DF_Users_FailedLoginAttempts DEFAULT 0;
    PRINT '  + Users.FailedLoginAttempts';
END
ELSE PRINT '  = Users.FailedLoginAttempts da co';
GO

IF COL_LENGTH('dbo.Users', 'LockoutUntil') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD LockoutUntil DATETIME2 NULL;
    PRINT '  + Users.LockoutUntil';
END
ELSE PRINT '  = Users.LockoutUntil da co';
GO

IF COL_LENGTH('dbo.Users', 'FailedLoginAttempts') IS NOT NULL AND COL_LENGTH('dbo.Users', 'LockoutUntil') IS NOT NULL
    PRINT '--- migration_v939: XONG. pm2 restart all. ---';
ELSE
    PRINT '--- migration_v939: THAT BAI - xem loi o tren. ---';
GO
