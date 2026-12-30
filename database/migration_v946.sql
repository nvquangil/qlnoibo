-- ==================================================================================================
-- migration_v946.sql  (v11.78)  --  DonHangMauVai: MOT mau thanh pham noi NHIEU mau vai cat (bang noi, thay cot v945)
--
-- Nguyen 31/12/2026: "1 mau co the noi duoc 2 hoac 3 mau vai cat" (vd mau thanh pham Den cat tu vai Den + Den 02).
-- v945 (cung ngay) moi cho MOT mau vai: cot DonHangAnhMau.MauVaiID. Nay: bang DonHangMauVai, moi dong = mot cap
-- (mau thanh pham, mau vai) cua mot lenh. Mot mau thanh pham nhieu dong; mot mau vai cung co the thuoc nhieu mau thanh pham.
-- Moi noi da khai o cot v945 duoc CHEP sang bang (chi dong chua co). KHONG xoa cot cu — khong dung nua, giu de lui duoc.
-- Can bang DonHangAnhMau (migration_v918). Chay lai an toan. Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v946.sql
-- Khong can pm2 restart rieng: anhMauLenh.js chi cache ket qua do bang khi DA CO bang.
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v946: bang DonHangMauVai (1 mau thanh pham - nhieu mau vai) ---';
GO

IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang DonHangAnhMau - chay database\migration_v918.sql TRUOC (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF OBJECT_ID('dbo.DonHangMauVai', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DonHangMauVai (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID INT NOT NULL CONSTRAINT FK_DonHangMauVai_Don REFERENCES dbo.DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        MauSacID  INT NOT NULL CONSTRAINT FK_DonHangMauVai_Mau REFERENCES dbo.MauSac(MauSacID),   -- mau THANH PHAM (dong cua DonHangAnhMau)
        MauVaiID  INT NOT NULL CONSTRAINT FK_DonHangMauVai_Vai REFERENCES dbo.MauSac(MauSacID),   -- mau VAI o so Cat / dong vai Chinh
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_DonHangMauVai_CreatedAt DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_DonHangMauVai UNIQUE (DonHangID, MauSacID, MauVaiID)
    );
    CREATE INDEX IX_DonHangMauVai_Don ON dbo.DonHangMauVai(DonHangID);
    PRINT '  + bang DonHangMauVai';
END
ELSE PRINT '  = bang DonHangMauVai da co';
GO

-- Chep moi noi don (cot v945) sang bang — chi dong chua co, chay lai khong nhan doi.
IF COL_LENGTH('dbo.DonHangAnhMau', 'MauVaiID') IS NOT NULL
BEGIN
    INSERT INTO dbo.DonHangMauVai (DonHangID, MauSacID, MauVaiID)
    SELECT a.DonHangID, a.MauSacID, a.MauVaiID
    FROM dbo.DonHangAnhMau a
    WHERE a.MauVaiID IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.DonHangMauVai v
                      WHERE v.DonHangID = a.DonHangID AND v.MauSacID = a.MauSacID AND v.MauVaiID = a.MauVaiID);
    PRINT '  + chep ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' moi noi tu cot DonHangAnhMau.MauVaiID (v945)';
END
ELSE PRINT '  = khong co cot v945 de chep (binh thuong neu chua tung chay v945)';
GO

PRINT '--- migration_v946 xong ---';
GO
