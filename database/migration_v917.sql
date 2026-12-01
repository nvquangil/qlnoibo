/* ================================================================================================
   migration_v917.sql  (v10.44)  —  ZALO BÁN HÀNG: tên như trên điện thoại · tab Ưu tiên / Khác ·
                                     nhóm "không nhận ảnh" · dọn tin "chat.undo" lưu nhầm

   Nguyen 1/12:
     · "Tên đang không đồng bộ với zalo trên điện thoại" — điện thoại hiện BIỆT DANH (tên gợi nhớ) sale
       tự đặt cho khách; QLNoiBo hiện tên Zalo của khách. Nay TenHienThi = biệt danh (api.getAliasList),
       tên Zalo gốc giữ ở cột mới TenZalo (để tìm được theo cả hai tên, và để trả lại khi bỏ biệt danh).
     · "thêm tab ưu tiên, khác đang phân loại như ở zalo mobile" — Zalo điện thoại chia Ưu tiên (bạn bè,
       nhóm) / Khác (người lạ). LaBanBe đồng bộ từ danh bạ Zalo; PhanLoai = sale tự chuyển tay
       ('uutien' | 'khac', NULL = theo máy).
     · "thêm lựa chọn cho nhóm: mặc định là nhận ảnh, có lựa chọn không nhận ảnh" — NhanAnh = 0: ảnh/video
       trong nhóm đó KHÔNG tải về máy chủ, khung chat chỉ hiện dòng "[Ảnh]" bấm mới xem (link CDN).
     · Tin "chat.undo" (thông báo thu hồi) từng bị lưu như một tin thường "[chat.undo]" — đánh dấu DaXoa
       để không hiện nữa (từ v10.44 máy chủ không lưu loại này, chỉ đánh dấu tin bị thu hồi).

   Chạy SAU migration_v915. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v917: Zalo ten nhu dien thoai / tab uu tien / nhom khong nhan anh ---';
GO

IF OBJECT_ID('dbo.UserZaloThreads', 'U') IS NULL
BEGIN
  RAISERROR('Chua chay migration_v914 (thieu bang UserZaloThreads) — chay v914 truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TenZalo') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TenZalo NVARCHAR(150) NULL;
  PRINT '  + UserZaloThreads.TenZalo (ten Zalo goc; TenHienThi = biet danh neu co)';
END
ELSE PRINT '  = UserZaloThreads.TenZalo da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'LaBanBe') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD LaBanBe BIT NULL;
  PRINT '  + UserZaloThreads.LaBanBe (1 ban be / 0 nguoi la / NULL chua biet — dong bo tu danh ba)';
END
ELSE PRINT '  = UserZaloThreads.LaBanBe da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'PhanLoai') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD PhanLoai VARCHAR(10) NULL;
  PRINT '  + UserZaloThreads.PhanLoai (uutien | khac | NULL = theo may)';
END
ELSE PRINT '  = UserZaloThreads.PhanLoai da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'NhanAnh') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD NhanAnh BIT NOT NULL CONSTRAINT DF_UZT_NhanAnh DEFAULT 1;
  PRINT '  + UserZaloThreads.NhanAnh (mac dinh 1 = nhan anh)';
END
ELSE PRINT '  = UserZaloThreads.NhanAnh da co';
GO

/* Dọn tin "chat.undo" lưu nhầm như tin thường (chỉ khi đã có cột DaXoa của v915). */
IF COL_LENGTH('dbo.UserZaloMessages', 'DaXoa') IS NOT NULL
BEGIN
  UPDATE dbo.UserZaloMessages SET DaXoa = 1 WHERE LoaiTin = 'chat.undo' AND DaXoa = 0;
  PRINT '  ~ da an ' + CAST(@@ROWCOUNT AS VARCHAR(10)) + ' tin "chat.undo" luu nham';
END
ELSE PRINT '  ! Chua chay migration_v915 (thieu DaXoa) — khong don duoc tin chat.undo; chay v915 roi chay lai file nay';
GO

PRINT '';
PRINT '>>> Kiem tra (ca bon cot phai KHAC NULL):';
SELECT COL_LENGTH('dbo.UserZaloThreads', 'TenZalo') AS CoTenZalo, COL_LENGTH('dbo.UserZaloThreads', 'LaBanBe') AS CoLaBanBe,
       COL_LENGTH('dbo.UserZaloThreads', 'PhanLoai') AS CoPhanLoai, COL_LENGTH('dbo.UserZaloThreads', 'NhanAnh') AS CoNhanAnh;
PRINT '--- migration_v917 XONG. Copy backend\utils\zaloCaNhan.js + routes\zalocanhan.js + frontend, pm2 restart; ten/biet danh tu dong bo sau khi noi Zalo ---';
GO
