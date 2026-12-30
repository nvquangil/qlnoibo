-- ==================================================================================================
-- migration_v944.sql  (v11.73)  --  THE KHO HANG HOA: THEM COT VI TRI TRONG KHO (day / ke / o)
--
-- Nguyen 30/12/2026: "the kho hang hoa them cot vi tri day hang. toi se dua so do len de danh dau vi tri".
-- v11.74 (cung ngay): "vi tri theo ma hang, vi tri nhap khi cong doan kho nhap o ghi tien do nhap vao".
-- HAI cot chu tu do (khong de bang moi - CLAUDE.md 0.2):
--   TheKhoHangHoa.ViTriKho   NVARCHAR(100) NULL  -- vi tri HIEN TAI cua ma hang; vi du N'Day A - Ke 3'; NULL = chua khai.
--   DonHangSanXuat.ViTriKho  NVARCHAR(100) NULL  -- vi tri ghi o cong doan Kho nhap cua LENH: luc ghi Kho nhap, ma hang
--                                                   co the CHUA co the kho (phieu nhap kho lap sau moi sinh ma) => giu o lenh,
--                                                   phieu nhap kho sinh the kho xong thi chep sang (utils/viTriKho.js).
-- Da chay ban v11.73 roi thi CHAY LAI file nay: chi them cot con thieu, cot da co thi bao "da co".
-- Cung mot cho thi go CUNG MOT TEN: buoc 2 (so do kho, khi Nguyen dua anh so do len) gan toa do theo DUNG chuoi nay.
-- Chay lai an toan (gac COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v944.sql
-- Khong can pm2 restart RIENG cho migration: khohang.js chi cache ket qua do cot khi DA CO cot (chua co thi hoi lai moi lan).
-- (pm2 restart van can mot lan vi ban v11.73 doi file backend\routes\khohang.js.)
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v944: TheKhoHangHoa.ViTriKho (vi tri trong kho) ---';
GO

IF OBJECT_ID('dbo.TheKhoHangHoa', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang TheKhoHangHoa - dang noi nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

IF COL_LENGTH('dbo.TheKhoHangHoa', 'ViTriKho') IS NULL
BEGIN
    ALTER TABLE dbo.TheKhoHangHoa ADD ViTriKho NVARCHAR(100) NULL;
    PRINT '  + TheKhoHangHoa.ViTriKho';
END
ELSE PRINT '  = TheKhoHangHoa.ViTriKho da co';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang DonHangSanXuat - dang noi nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'ViTriKho') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat ADD ViTriKho NVARCHAR(100) NULL;
    PRINT '  + DonHangSanXuat.ViTriKho';
END
ELSE PRINT '  = DonHangSanXuat.ViTriKho da co';
GO

PRINT '--- migration_v944 xong ---';
GO
