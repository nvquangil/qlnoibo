-- ==================================================================================================
-- migration_v943.sql  (v11.60)  --  PCCC: GOM CAC LAN TU LOC TRUNG (cung camera + cung mau bao gia) VAO MOT DONG
--
-- Nguyen 26/12/2026: "mot diem nay da bao chay gia rat nhieu lan nhung van canh bao" — 471 dong, moi phut (het cooldown) lai mot dong
-- "Tu loc: giong bao gia #421" + mot toast. Nay: trong cua so hoc.gomPhut (mac dinh 60 phut) cung camera + cung mau chi ghi MOT dong,
-- cac lan sau chi cong dem vao dong do (khong anh, khong toast). Hai cot moi tren CanhBaoChay:
--   TuLocSoLan    so lan tu loc da gom vao dong nay (NULL/1 = mot lan)
--   TuLocLanCuoi  luc tu loc gan nhat duoc gom vao dong nay (SYSDATETIME — gio may chu)
-- Chay lai an toan (gac COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v943.sql
-- Khong can pm2 restart: giam sat do cot o lan canh bao ke tiep. Du lieu gio bi lech (v11.54..v11.59) sua bang database\sua_gio_canhbao_v1160.sql.
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v943: CanhBaoChay.TuLocSoLan / TuLocLanCuoi (gom lan loc trung) ---';
GO

IF OBJECT_ID('dbo.CanhBaoChay', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang CanhBaoChay - chay database\migration_v930.sql TRUOC (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLocSoLan') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLocSoLan INT NULL;
    PRINT '  + CanhBaoChay.TuLocSoLan';
END
ELSE PRINT '  = CanhBaoChay.TuLocSoLan da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLocLanCuoi') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLocLanCuoi DATETIME2 NULL;
    PRINT '  + CanhBaoChay.TuLocLanCuoi';
END
ELSE PRINT '  = CanhBaoChay.TuLocLanCuoi da co';
GO

PRINT '--- migration_v943 xong ---';
GO
