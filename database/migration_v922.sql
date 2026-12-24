/* ================================================================================================
   migration_v922.sql  (v10.48)  —  TEM NHÃN ĐỢT 2: DẤU VẾT "ĐÃ IN TEM" trên lệnh sản xuất

   Nguyen 3/12/2026: *"Lệnh sản xuất list từ danh sách lệnh SX, cái nào in rồi tự đánh dấu đã in,
   vẫn có thể in lại. Thêm dải size nếu cần đưa vào. Copy mẫu tem. Mã vạch sinh ra check với mã
   hiện tại mã hàng trong tồn kho hàng hóa không được trùng. Ảnh dấu hợp quy tải ảnh lên."*

   File này CHỈ thêm dấu vết đã in. Bốn việc còn lại không cần đụng CSDL:
     · dải size   — đọc từ bảng `DonHangDaiSize` đã có từ migration_v859;
     · copy mẫu   — chỉ là lưu mẫu hiện tại thành bản mới (không cột nào);
     · chống trùng mã vạch — chỉ mục UNIQUE đã dựng ở migration_v921, bản này thêm bước ĐỐI CHIẾU
       trước khi cấp ở `utils/temNhan.js` (không phải việc của CSDL);
     · ảnh dấu hợp quy — lưu đường dẫn ảnh ngay trong JSON mẫu tem (`LabelTemplates.DuLieuJson`).

   🔴 "Đã in" là DẤU VẾT, KHÔNG phải khoá: in lại bao nhiêu lần cũng được, chỉ ghi thêm một lần vào
   số lần in. Khoá lại là xưởng in thiếu tem rồi không in bù được.

   Chạy SAU migration_v921. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v922: dau vet DA IN TEM tren lenh san xuat ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang DonHangSanXuat — chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'TemInLuc') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD TemInLuc DATETIME2 NULL;
  PRINT '  + DonHangSanXuat.TemInLuc (lan in tem GAN NHAT)';
END
ELSE PRINT '  = DonHangSanXuat.TemInLuc da co';
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'TemInSoLan') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD TemInSoLan INT NULL;
  PRINT '  + DonHangSanXuat.TemInSoLan (so LAN da in — in lai van duoc, chi cong them)';
END
ELSE PRINT '  = DonHangSanXuat.TemInSoLan da co';
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'TemInBoi') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD TemInBoi INT NULL;
  PRINT '  + DonHangSanXuat.TemInBoi (UserID nguoi in lan gan nhat)';
END
ELSE PRINT '  = DonHangSanXuat.TemInBoi da co';
GO

PRINT '';
PRINT '>>> Kiem tra (ba cot phai KHAC NULL):';
SELECT COL_LENGTH('dbo.DonHangSanXuat', 'TemInLuc') AS CoTemInLuc,
       COL_LENGTH('dbo.DonHangSanXuat', 'TemInSoLan') AS CoTemInSoLan,
       COL_LENGTH('dbo.DonHangSanXuat', 'TemInBoi') AS CoTemInBoi,
       /* Dò bằng OBJECT_ID chứ KHÔNG đếm thẳng: máy chưa chạy migration_v859 thì
          SELECT COUNT(*) FROM dbo.DonHangDaiSize ném Msg 208 và dòng PRINT cuối file không
          bao giờ chạy — ba cột đã thêm xong mà người cài lại tưởng migration hỏng. */
       OBJECT_ID('dbo.DonHangDaiSize', 'U') AS CoBangDaiSize,
       COL_LENGTH('dbo.DonHangDaiSize', 'LoaiTach') AS CoCotLoaiTach;
PRINT '--- migration_v922 XONG. Copy backend\utils\temNhan.js + backend\routes\temnhan.js + frontend\js\module.temnhan.js (?v=10.48 ca index.html va m.html), pm2 restart ---';
GO
