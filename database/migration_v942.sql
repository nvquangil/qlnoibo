-- ==================================================================================================
-- migration_v942.sql  (v11.58)  --  PHAN HE "SO QUY": tach phieu thu / phieu chi / so quy / khoan vay ra khoi Quan ly cong no
--
-- Nguyen 25/12/2026: "them phan he So Quy chuyen chuc nang phieu thu, phieu chi, so quy, khoan vay ngan hang trong quan ly
-- cong no sang".
--
-- 1. Modules: them SOQUY (ThuTu 11, dung canh CONGNO trong ma tran phan quyen).
-- 2. Quyen NHOM (Permissions) va quyen RIENG tung user (UserPermissions): SAO CHEP tu CONGNO sang SOQUY — ai dang lap duoc
--    phieu thu / phieu chi hom nay thi ngay mai van lap duoc, khong phai cap lai quyen cho tung nhom. Chi them dong chua co.
-- 3. ChucNang: 4 dong phieuthu / phieuchi / soquy / khoanvay DOI ModuleCode CONGNO -> SOQUY. GIU NGUYEN ChucNangID nen quyen
--    chi tiet (ChucNangPermissions / UserChucNangPermissions) di theo, khong mat. Chay lai: dong SOQUY da co thi xoa dong
--    CONGNO thua (UNIQUE ModuleCode + MaChucNang). CSDL cai thieu dong nao thi MERGE them.
-- Ma nguon (routes/congno.js, routes/khoanvay.js) tu v11.58 gate 4 chuc nang nay bang quyen SOQUY. Chua chay file nay thi
-- loadUserContext.js tu lay quyen CONGNO lam quyen SOQUY (duong lui) — nhung menu "So quy" chi hien sau khi chay va DANG NHAP LAI.
--
-- Chay lai an toan. Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v942.sql
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v942: phan he SOQUY (Modules + sao chep quyen + doi 4 dong ChucNang) ---';
GO

IF OBJECT_ID('dbo.Modules', 'U') IS NULL OR OBJECT_ID('dbo.Permissions', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong thay bang Modules / Permissions - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

-- 1. Module
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'SOQUY')
BEGIN
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'SOQUY', N'Sổ quỹ', 11);
    PRINT '  + Module SOQUY';
END
ELSE PRINT '  = Module SOQUY da co';
GO

-- 2a. Quyen NHOM: sao chep tu CONGNO, chi them nhom chua co dong SOQUY
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT p.GroupID, ms.ModuleID, p.CanView, p.CanCreate, p.CanEdit, p.CanDelete
FROM Permissions p
JOIN Modules mc ON mc.ModuleID = p.ModuleID AND mc.ModuleCode = N'CONGNO'
CROSS JOIN (SELECT ModuleID FROM Modules WHERE ModuleCode = N'SOQUY') ms
WHERE NOT EXISTS (SELECT 1 FROM Permissions x WHERE x.GroupID = p.GroupID AND x.ModuleID = ms.ModuleID);
PRINT '  + quyen nhom SOQUY sao chep tu CONGNO: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' nhom';
GO

-- 2b. Quyen RIENG tung user (bang co tu v5.x; gac neu CSDL cu khong co)
IF OBJECT_ID('dbo.UserPermissions', 'U') IS NOT NULL
BEGIN
    INSERT INTO UserPermissions (UserID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
    SELECT p.UserID, ms.ModuleID, p.CanView, p.CanCreate, p.CanEdit, p.CanDelete
    FROM UserPermissions p
    JOIN Modules mc ON mc.ModuleID = p.ModuleID AND mc.ModuleCode = N'CONGNO'
    CROSS JOIN (SELECT ModuleID FROM Modules WHERE ModuleCode = N'SOQUY') ms
    WHERE NOT EXISTS (SELECT 1 FROM UserPermissions x WHERE x.UserID = p.UserID AND x.ModuleID = ms.ModuleID);
    PRINT '  + quyen rieng user SOQUY sao chep tu CONGNO: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' dong';
END
ELSE PRINT '  = khong co bang UserPermissions, bo qua';
GO

-- 3. ChucNang: doi 4 dong sang SOQUY (giu ChucNangID)
IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL
BEGIN
    DELETE c FROM ChucNang c
    WHERE c.ModuleCode = N'CONGNO' AND c.MaChucNang IN (N'phieuthu', N'phieuchi', N'soquy', N'khoanvay')
      AND EXISTS (SELECT 1 FROM ChucNang s WHERE s.ModuleCode = N'SOQUY' AND s.MaChucNang = c.MaChucNang);
    IF @@ROWCOUNT > 0 PRINT '  - xoa dong ChucNang CONGNO thua (SOQUY da co)';

    UPDATE ChucNang
    SET ModuleCode = N'SOQUY',
        ThuTu = CASE MaChucNang WHEN N'phieuthu' THEN 1 WHEN N'phieuchi' THEN 2 WHEN N'soquy' THEN 3 ELSE 4 END
    WHERE ModuleCode = N'CONGNO' AND MaChucNang IN (N'phieuthu', N'phieuchi', N'soquy', N'khoanvay');
    PRINT '  ~ ChucNang CONGNO -> SOQUY: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' dong';

    MERGE ChucNang AS t
    USING (VALUES
        (N'SOQUY', N'phieuthu', N'Phiếu thu', 1),
        (N'SOQUY', N'phieuchi', N'Phiếu chi', 2),
        (N'SOQUY', N'soquy',    N'Sổ quỹ tiền mặt / ngân hàng', 3),
        (N'SOQUY', N'khoanvay', N'Khoản vay ngân hàng', 4)
    ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  = ChucNang SOQUY du 4 dong';
END
ELSE PRINT '  = khong co bang ChucNang, bo qua';
GO

PRINT '--- migration_v942 xong. pm2 restart qlnoibo roi DANG NHAP LAI de thay menu "So quy" (quyen nap luc dang nhap). ---';
GO
