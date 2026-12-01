/* ================================================================================================
   migration_v915.sql  (v10.37)  —  ZALO BÁN HÀNG: THU HỒI / XOÁ TIN + bong bóng + đồng bộ lại

   Nguyen 27/11 (sau khi chạy thử v10.36 thành công): "Thêm chức năng thu hồi, xóa tin nhắn".
   Thu hồi trên Zalo cần CẢ HAI mã: msgId (máy chủ cấp) và cliMsgId (máy khách cấp lúc gửi).
   v10.36 mới lưu MsgID → thêm cột CliMsgID. Xoá "phía tôi" thì đánh dấu DaXoa, không xoá dòng
   (giống chat nội bộ v913: số chưa đọc / tin cuối còn tham chiếu).

   Chạy SAU migration_v914. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v915: Zalo thu hoi / xoa tin ---';
GO

IF OBJECT_ID('dbo.UserZaloMessages', 'U') IS NULL
BEGIN
  RAISERROR('Chua chay migration_v914 (thieu bang UserZaloMessages) — chay v914 truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.UserZaloMessages', 'CliMsgID') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloMessages ADD CliMsgID VARCHAR(40) NULL;
  PRINT '  + UserZaloMessages.CliMsgID';
END
ELSE PRINT '  = UserZaloMessages.CliMsgID da co';
GO

IF COL_LENGTH('dbo.UserZaloMessages', 'DaXoa') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloMessages ADD DaXoa BIT NOT NULL CONSTRAINT DF_UZM_DaXoa DEFAULT 0;
  PRINT '  + UserZaloMessages.DaXoa';
END
ELSE PRINT '  = UserZaloMessages.DaXoa da co';
GO

PRINT '';
PRINT '>>> Kiem tra:';
SELECT COL_LENGTH('dbo.UserZaloMessages', 'CliMsgID') AS CoCliMsgID, COL_LENGTH('dbo.UserZaloMessages', 'DaXoa') AS CoDaXoa;
PRINT '--- migration_v915 XONG (ca hai cot phai KHAC NULL). Copy backend\utils\zaloCaNhan.js + routes\zalocanhan.js + frontend, pm2 restart ---';
GO
