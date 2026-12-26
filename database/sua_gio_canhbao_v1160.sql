-- ==================================================================================================
-- sua_gio_canhbao_v1160.sql  (v11.60, 26/12/2026)  --  SUA GIO CanhBaoChay.ThoiGianPhatHien BI GHI THEO UTC (LECH -7 GIO)
--
-- Nguyen 26/12: "thoi gian khong khop voi thoi gian camera" — danh sach ghi 06:20:16, anh/camera ghi 13:20:16.
-- Nguyen nhan: tu v11.54 (chep 24/12 ~17:00) den truoc v11.60, ma dua gio dang Date vao tham so @luc kieu DATETIME2; driver mssql
-- (useUTC mac dinh) ghi Date ra UTC => luu som 7 gio. v11.60 da sua ma (dua chuoi gio may, CONVERT trong SQL). File nay sua DU LIEU cu.
--
-- NHAN BIET DONG HONG — khong doan theo khoang ngay: ten file anh "alert_<cam>_<YYYYMMDDHHmmss>.jpg" do worker dat bang toISOString()
-- (luon UTC). Dong ghi dung (SYSDATETIME) co gio luu LECH ten file dung 7 gio; dong ghi sai co gio luu TRUNG ten file (±2 giay).
-- => chi sua dong TRUNG. Sua xong (+7h) thi het trung => chay lai file nay KHONG cong them 7 gio nua.
--
-- AN TOAN (CLAUDE.md §5): sao luu gio cu vao bang CanhBaoChay_GioCu_v1160 TRUOC, roi UPDATE JOIN dung bang sao luu
-- (tap bi sua ⊆ tap da sao luu). Hoan tac: UPDATE c SET ThoiGianPhatHien = b.ThoiGianPhatHienCu FROM CanhBaoChay c JOIN CanhBaoChay_GioCu_v1160 b ON b.Id = c.Id
--
-- CHAY MOT LAN, SAU KHI da chep v11.60 (de dong moi khong con ghi sai). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\sua_gio_canhbao_v1160.sql
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- sua_gio_canhbao_v1160: sua ThoiGianPhatHien bi ghi theo UTC ---';
GO

IF OBJECT_ID('dbo.CanhBaoChay', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong thay bang CanhBaoChay - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

IF OBJECT_ID('dbo.CanhBaoChay_GioCu_v1160', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CanhBaoChay_GioCu_v1160 (
        Id                 INT       NOT NULL PRIMARY KEY,
        ThoiGianPhatHienCu DATETIME2 NOT NULL,
        SuaLuc             DATETIME2 NOT NULL CONSTRAINT DF_CanhBaoChay_GioCu_v1160 DEFAULT SYSDATETIME()
    );
    PRINT '  + bang sao luu CanhBaoChay_GioCu_v1160';
END
GO

-- 1. Tim dong hong: gio luu trung gio UTC trong ten file anh (±2 giay); sao luu gio cu (chi them dong chua co)
;WITH x AS (
    SELECT Id, ThoiGianPhatHien, s = SUBSTRING(DuongDanAnh, CHARINDEX('_', DuongDanAnh, 7) + 1, 14)
    FROM dbo.CanhBaoChay
    WHERE DuongDanAnh LIKE 'alert[_]%[_]______________.jpg'
), y AS (
    SELECT Id, ThoiGianPhatHien,
           GioTenFile = TRY_CONVERT(DATETIME2, STUFF(STUFF(STUFF(STUFF(STUFF(s, 13, 0, ':'), 11, 0, ':'), 9, 0, ' '), 7, 0, '-'), 5, 0, '-'), 120)
    FROM x WHERE LEN(s) = 14 AND s NOT LIKE '%[^0-9]%'
)
INSERT INTO dbo.CanhBaoChay_GioCu_v1160 (Id, ThoiGianPhatHienCu)
SELECT y.Id, y.ThoiGianPhatHien
FROM y
WHERE y.GioTenFile IS NOT NULL
  AND ABS(DATEDIFF(SECOND, y.GioTenFile, y.ThoiGianPhatHien)) <= 2
  AND NOT EXISTS (SELECT 1 FROM dbo.CanhBaoChay_GioCu_v1160 b WHERE b.Id = y.Id);
PRINT '  + sao luu them: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' dong';
GO

-- 2. Sua: +7 gio, CHI dong con nguyen gio cu (chay lai khong cong chong)
UPDATE c
SET c.ThoiGianPhatHien = DATEADD(HOUR, 7, b.ThoiGianPhatHienCu)
FROM dbo.CanhBaoChay c
JOIN dbo.CanhBaoChay_GioCu_v1160 b ON b.Id = c.Id
WHERE c.ThoiGianPhatHien = b.ThoiGianPhatHienCu;
PRINT '  ~ da sua: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' dong (+7 gio)';
GO

-- 3. Doi chieu: con dong nao gio luu van trung gio ten file khong (phai = 0)
;WITH x AS (
    SELECT Id, ThoiGianPhatHien, s = SUBSTRING(DuongDanAnh, CHARINDEX('_', DuongDanAnh, 7) + 1, 14)
    FROM dbo.CanhBaoChay WHERE DuongDanAnh LIKE 'alert[_]%[_]______________.jpg'
), y AS (
    SELECT Id, ThoiGianPhatHien,
           GioTenFile = TRY_CONVERT(DATETIME2, STUFF(STUFF(STUFF(STUFF(STUFF(s, 13, 0, ':'), 11, 0, ':'), 9, 0, ' '), 7, 0, '-'), 5, 0, '-'), 120)
    FROM x WHERE LEN(s) = 14 AND s NOT LIKE '%[^0-9]%'
)
SELECT ConTrungUTC = COUNT(*) FROM y WHERE GioTenFile IS NOT NULL AND ABS(DATEDIFF(SECOND, GioTenFile, ThoiGianPhatHien)) <= 2;
PRINT '--- sua_gio_canhbao_v1160 xong (ConTrungUTC phai = 0) ---';
GO
