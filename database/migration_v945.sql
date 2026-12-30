-- ==================================================================================================
-- migration_v945.sql  (v11.77)  --  DonHangAnhMau.MauVaiID: MOI NOI "mau thanh pham <-> mau vai" cua tung lenh
--
-- Nguyen 31/12/2026: "can mot moi noi mau vai <-> mau thanh pham khai o Tem nhan > Thong tin san pham (mot o chon canh moi mau)".
-- Vi sao: cong doan Kho nhap ghi so luong theo MAU VAI o so Cat (Chi 109, Do 40...), con phieu nhap kho / tem dung MAU THANH PHAM
-- khai tay (Kem Chi, Kem do...) - hai bo MauSacID khac nhau, khong duoc doan theo ten (CLAUDE.md 5). Co cot nay thi phieu nhap
-- kho doi chieu duoc so Kho nhap theo TUNG mau; chua noi thi van doi chieu theo tong ca lenh (v11.76).
--   DonHangAnhMau.MauVaiID  INT NULL  -- MauSac.MauSacID cua mau vai; NULL = chua noi. Mau chep tu vai (cung MauSacID) noi ngam, khong can ghi.
-- Can bang DonHangAnhMau (migration_v918). Chay lai an toan (gac COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v945.sql
-- Khong can pm2 restart rieng: anhMauLenh.js chi cache ket qua do cot khi DA CO cot.
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v945: DonHangAnhMau.MauVaiID (noi mau thanh pham <-> mau vai) ---';
GO

IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang DonHangAnhMau - chay database\migration_v918.sql TRUOC (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangAnhMau', 'MauVaiID') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangAnhMau ADD MauVaiID INT NULL;
    PRINT '  + DonHangAnhMau.MauVaiID';
END
ELSE PRINT '  = DonHangAnhMau.MauVaiID da co';
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_DonHangAnhMau_MauVai')
BEGIN
    ALTER TABLE dbo.DonHangAnhMau ADD CONSTRAINT FK_DonHangAnhMau_MauVai FOREIGN KEY (MauVaiID) REFERENCES dbo.MauSac(MauSacID);
    PRINT '  + FK_DonHangAnhMau_MauVai';
END
ELSE PRINT '  = FK_DonHangAnhMau_MauVai da co';
GO

PRINT '--- migration_v945 xong ---';
GO
