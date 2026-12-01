/* ================================================================================================
   migration_v919.sql  (v10.45)  —  ZALO BÁN HÀNG: ĐỒNG BỘ TRẠNG THÁI NGUYÊN BẢN TỪ ZALO ĐIỆN THOẠI

   Nguyen 1/12: *"Nên đồng bộ các trạng thái nguyên bản từ Zalo mobile như tắt thông báo, tên, phân loại
   ưu tiên hay khác. Khi Zalo mobile như nào đồng bộ sang như thế."*

   Tên (biệt danh) đã làm ở v10.44 (migration_v917). Bản này thêm BỐN trạng thái còn lại mà Zalo cho đọc
   qua zca-js (đã tra src/apis.ts 1/12 — có thật, không đoán):
     · api.getMute()              → tắt thông báo (chatEntries / groupChatEntries: {id, duration, startTime,
                                     systemTime, currentTime, muteMode})
     · api.getPinConversations()  → hội thoại ghim ({conversations: [threadId]})
     · api.getLabels()            → PHÂN LOẠI của Zalo ({labelData: [{id, text, color, emoji, conversations[]}]})
     · api.getArchivedChatList()  → hội thoại đã lưu trữ

   🔴 MỘT CHIỀU: Zalo điện thoại → QLNoiBo. QLNoiBo KHÔNG ghi ngược (setMute/setPinnedConversations/
   updateLabels có trong thư viện nhưng cố ý KHÔNG dùng) — tài khoản là Zalo cá nhân thật của sale, mọi
   lệnh ghi đều là rủi ro khoá tài khoản mà không đổi lại được gì. Sale đổi trên điện thoại, máy chủ chép sang.

   Chạy SAU migration_v917. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v919: Zalo dong bo trang thai nguyen ban (tat thong bao / ghim / nhan / luu tru) ---';
GO

IF OBJECT_ID('dbo.UserZaloThreads', 'U') IS NULL
BEGIN
  RAISERROR('Chua chay migration_v914 (thieu bang UserZaloThreads) — chay v914 truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TatThongBao') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TatThongBao BIT NOT NULL CONSTRAINT DF_UZT_TatThongBao DEFAULT 0;
  PRINT '  + UserZaloThreads.TatThongBao';
END
ELSE PRINT '  = UserZaloThreads.TatThongBao da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TatTBDen') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TatTBDen BIGINT NULL;   -- ms epoch het han tat; NULL = tat VINH VIEN
  PRINT '  + UserZaloThreads.TatTBDen (ms epoch; NULL khi TatThongBao=1 = tat vinh vien)';
END
ELSE PRINT '  = UserZaloThreads.TatTBDen da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'DaGhim') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD DaGhim BIT NOT NULL CONSTRAINT DF_UZT_DaGhim DEFAULT 0;
  PRINT '  + UserZaloThreads.DaGhim (ghim tren Zalo dien thoai)';
END
ELSE PRINT '  = UserZaloThreads.DaGhim da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'NhanZalo') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD NhanZalo NVARCHAR(400) NULL;   -- JSON: [{id, ten, mau, emoji}]
  PRINT '  + UserZaloThreads.NhanZalo (JSON nhan "Phan loai" cua Zalo)';
END
ELSE PRINT '  = UserZaloThreads.NhanZalo da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'LuuTru') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD LuuTru BIT NOT NULL CONSTRAINT DF_UZT_LuuTru DEFAULT 0;
  PRINT '  + UserZaloThreads.LuuTru (da luu tru tren Zalo)';
END
ELSE PRINT '  = UserZaloThreads.LuuTru da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TrangThaiLuc') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TrangThaiLuc DATETIME2 NULL;   -- lan dong bo trang thai gan nhat
  PRINT '  + UserZaloThreads.TrangThaiLuc';
END
ELSE PRINT '  = UserZaloThreads.TrangThaiLuc da co';
GO

PRINT '';
PRINT '>>> Kiem tra (ca sau cot phai KHAC NULL):';
SELECT COL_LENGTH('dbo.UserZaloThreads', 'TatThongBao') AS CoTatThongBao, COL_LENGTH('dbo.UserZaloThreads', 'TatTBDen') AS CoTatTBDen,
       COL_LENGTH('dbo.UserZaloThreads', 'DaGhim') AS CoDaGhim, COL_LENGTH('dbo.UserZaloThreads', 'NhanZalo') AS CoNhanZalo,
       COL_LENGTH('dbo.UserZaloThreads', 'LuuTru') AS CoLuuTru, COL_LENGTH('dbo.UserZaloThreads', 'TrangThaiLuc') AS CoTrangThaiLuc;
PRINT '--- migration_v919 XONG. Copy backend\utils\zaloCaNhan.js + routes\zalocanhan.js + frontend\js\module.zalo.js, pm2 restart; trang thai tu dong bo sau ~20 giay hoac bam "Dong bo ten + trang thai" ---';
GO
