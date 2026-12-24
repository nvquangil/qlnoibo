-- ==================================================================================================
-- migration_v941.sql  (v11.54)  --  PCCC: HOC BAO GIA THEO HINH ANH + AI XAC MINH TRUOC KHI BAO
--
-- Nguyen 24/12/2026: "PCCC A+C nho bao gia nhung chi theo hinh anh, ko theo cho vi co the di chuyen nhieu cho,
-- anh gui AI de xac minh chinh xac".
--
-- KHONG BANG MOI (CLAUDE.md 0.2): "mau bao gia" = chinh dong CanhBaoChay ma NGUOI bam "Bao gia" (co AnhHash, BoMau = 0,
-- xac nhan trong N ngay). Them 7 cot vao CanhBaoChay:
--   AnhHash      ma bam aHash 64 bit (16 hex) cua VUNG phat hien tren anh GOC (khong khung do) - so "giong bao gia", khong theo cho
--   Hop          JSON [x1,y1,x2,y2] TY LE 0..1 cua hop phat hien tot nhat (cung quy uoc voi IgnoreZones)
--   AnhGoc       ten file anh goc (goc_*.jpg trong backend\pccc_alerts) - AI xem anh nay; sau nay huan luyen lai cung tu day
--   TuLoc        ly do tu ha cap (giong bao gia #id / AI khong thay lua-khoi) - NULL = bao to nhu thuong
--   TuLocTheoId  Id dong mau da khop (bam "Chay that" tren dong bi tu loc => mau do bi bo)
--   AIKetLuan    ket luan AI (ghi ca khi AI noi CO chay)
--   BoMau        1 = dong nay KHONG dung lam mau nua (mau tung lam bo sot chay that)
--
-- Chay lai an toan (gac COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v941.sql
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v941: PCCC hoc bao gia theo hinh + AI xac minh (7 cot CanhBaoChay) ---';
GO

IF OBJECT_ID('dbo.CanhBaoChay', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang CanhBaoChay - chay database\migration_v930.sql TRUOC roi chay lai file nay (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'AnhHash') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD AnhHash CHAR(16) NULL;
    PRINT '  + CanhBaoChay.AnhHash';
END
ELSE PRINT '  = CanhBaoChay.AnhHash da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'Hop') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD Hop NVARCHAR(100) NULL;
    PRINT '  + CanhBaoChay.Hop';
END
ELSE PRINT '  = CanhBaoChay.Hop da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'AnhGoc') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD AnhGoc NVARCHAR(260) NULL;
    PRINT '  + CanhBaoChay.AnhGoc';
END
ELSE PRINT '  = CanhBaoChay.AnhGoc da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLoc') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLoc NVARCHAR(200) NULL;
    PRINT '  + CanhBaoChay.TuLoc';
END
ELSE PRINT '  = CanhBaoChay.TuLoc da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLocTheoId') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLocTheoId INT NULL;
    PRINT '  + CanhBaoChay.TuLocTheoId';
END
ELSE PRINT '  = CanhBaoChay.TuLocTheoId da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'AIKetLuan') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD AIKetLuan NVARCHAR(500) NULL;
    PRINT '  + CanhBaoChay.AIKetLuan';
END
ELSE PRINT '  = CanhBaoChay.AIKetLuan da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'BoMau') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD BoMau BIT NOT NULL CONSTRAINT DF_CanhBaoChay_BoMau DEFAULT 0;
    PRINT '  + CanhBaoChay.BoMau';
END
ELSE PRINT '  = CanhBaoChay.BoMau da co';
GO

PRINT '--- migration_v941 xong. Khong can pm2 restart: giam sat tu nhan cot moi o lan canh bao ke tiep. ---';
GO
