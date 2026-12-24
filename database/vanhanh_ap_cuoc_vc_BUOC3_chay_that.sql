-- ================================================================================================
-- vanhanh_ap_cuoc_vc_BUOC3_chay_that.sql   —   v10.82 (Nguyen 10/12/2026)
--
-- BUOC 3 cua quy trinh ap cuoc van chuyen cho cay vai da nhap. TACH RA FILE RIENG de khong phai
-- bo chu thich bang tay nua — hai lan truoc deu vap dung cho do (sot mot dau dong chu thich =>
-- "Incorrect syntax near '*'").
--
-- 🔴 TOAN BO FILE NAY CHI DUNG CHU THICH HAI GACH NGANG. KHONG dung chu thich khoi o day, ke ca
--    trong van ban — mot dau dong lot vao la phan con lai thanh ma va bao loi kho hieu.
--
-- DIEU KIEN: phai chay database\vanhanh_ap_cuoc_vc_cho_cay_da_nhap.sql truoc (BUOC 0-1-2) de co
-- bang sao luu dbo.VaiCay_PhiVC_SaoLuu. File nay TU CHOI CHAY neu chua co ban sao luu.
--
-- CHAY (tu dau nhac C:\...> cua Windows, KHONG phai tu dau nhac 1> cua sqlcmd):
--     sqlcmd -S . -E -d QLNoiBo -b -i database\vanhanh_ap_cuoc_vc_BUOC3_chay_that.sql
-- ================================================================================================
SET NOCOUNT ON;
USE QLNoiBo;
GO

-- ------------------------------------------------------------------------------------------------
-- GAC 1: du cot chua?
-- ------------------------------------------------------------------------------------------------
IF COL_LENGTH('VaiCay', 'PhiVanChuyenDonGia') IS NULL
   OR COL_LENGTH('NhaCungCap', 'PhiVanChuyenDonGia') IS NULL
   OR COL_LENGTH('NhaCungCap', 'PhiVanChuyenDVT') IS NULL
   OR COL_LENGTH('PhieuNhapVai', 'DonViTinhGia') IS NULL
    RAISERROR(N'DUNG: thieu cot. Chay migration_v888 va migration_v694 truoc.', 16, 1);
GO

-- ------------------------------------------------------------------------------------------------
-- GAC 2: co ban sao luu chua? Khong co duong lui thi KHONG sua tien.
-- ------------------------------------------------------------------------------------------------
IF OBJECT_ID('dbo.VaiCay_PhiVC_SaoLuu', 'U') IS NULL
    RAISERROR(N'DUNG: chua co bang dbo.VaiCay_PhiVC_SaoLuu. Chay file BUOC 0-1-2 truoc.', 16, 1);
GO

DECLARE @soSaoLuu INT = (SELECT COUNT(*) FROM dbo.VaiCay_PhiVC_SaoLuu);
PRINT N'Ban sao luu dang co ' + CAST(@soSaoLuu AS NVARCHAR(20)) + N' cay.';
IF @soSaoLuu = 0
    RAISERROR(N'DUNG: ban sao luu RONG. Xoa bang do roi chay lai file BUOC 0-1-2.', 16, 1);
GO

-- ================================================================================================
-- CAP NHAT THAT
-- Chi cham cay: (a) CO trong ban sao luu, (b) van CHUA co phi, (c) NCC khai cuoc > 0,
-- (d) don vi cua NCC KHOP don vi tinh tien cua phieu.
-- Dieu kien (a) bao dam moi dong bi sua deu hoan tac duoc 100%.
-- ================================================================================================
PRINT N'';
PRINT N'===== CAP NHAT =====';
BEGIN TRY
    BEGIN TRAN;

    UPDATE  vc
       SET  vc.PhiVanChuyenDonGia = n.PhiVanChuyenDonGia
    FROM    VaiCay vc
    JOIN    dbo.VaiCay_PhiVC_SaoLuu s ON s.CayID       = vc.CayID
    JOIN    PhieuNhapVai p            ON p.PhieuNhapID = vc.PhieuNhapID
    JOIN    NhaCungCap  n             ON n.NCC_ID      = p.NCC_ID
    WHERE   ISNULL(n.PhiVanChuyenDonGia, 0) > 0
      AND   ISNULL(vc.PhiVanChuyenDonGia, 0) = 0
      AND   CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(n.PhiVanChuyenDVT, N'')))) = N'met' THEN N'Met' ELSE N'Kg' END
          = CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(p.DonViTinhGia,    N'')))) = N'met' THEN N'Met' ELSE N'Kg' END;

    PRINT N'  + Da cap nhat ' + CAST(@@ROWCOUNT AS NVARCHAR(20)) + N' cay vai';
    COMMIT;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    PRINT N'  ! LOI: ' + ERROR_MESSAGE() + N' --> da ROLLBACK, du lieu nguyen ven.';
END CATCH
GO

-- ================================================================================================
-- DOI CHIEU NGAY SAU KHI CHAY
--   DaSaoLuu          : so cay co duong lui
--   DaCoPhiSauKhiChay : so cay trong do gio DA co phi  (phai bang DaSaoLuu)
--   ConSotChuaCoPhi   : phai bang 0
-- ================================================================================================
PRINT N'';
PRINT N'===== DOI CHIEU =====';
SELECT  COUNT(*)                                                          AS DaSaoLuu,
        SUM(CASE WHEN ISNULL(v.PhiVanChuyenDonGia, 0) > 0 THEN 1 ELSE 0 END) AS DaCoPhiSauKhiChay,
        SUM(CASE WHEN ISNULL(v.PhiVanChuyenDonGia, 0) = 0 THEN 1 ELSE 0 END) AS ConSotChuaCoPhi
FROM    dbo.VaiCay_PhiVC_SaoLuu s
JOIN    VaiCay v ON v.CayID = s.CayID;
GO

-- ================================================================================================
-- BUOC TIEP THEO — LAM TREN PHAN MEM, KHONG PHAI SQL
--   QLSX  >  mo Gia thanh mot lenh bat ky  >  Ctrl + bam "Nap lai gia von ngay"  >  xac nhan
-- Cau UPDATE o tren di thang vao CSDL nen KHONG qua hang doi tu nap gia von (v10.77).
-- Khong lam buoc nay thi gia von trong kho van la so cu.
-- ================================================================================================

-- ================================================================================================
-- HOAN TAC (chi chay khi thay sai) — tra moi cay ve dung gia tri truoc khi chay:
--
--   BEGIN TRAN;
--   UPDATE v SET v.PhiVanChuyenDonGia = s.PhiVC_Cu
--   FROM VaiCay v JOIN dbo.VaiCay_PhiVC_SaoLuu s ON s.CayID = v.CayID;
--   COMMIT;
--
-- Hoan tac xong nho bam lai "Nap lai gia von ngay" de gia von tro ve so cu.
-- ================================================================================================
