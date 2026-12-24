/* ==================================================================================================
   migration_v935 — KHOẢN VAY GẮN VÀO PHIẾU THU / PHIẾU CHI   (Nguyen 22/12/2026)

   Nguyen: *"ở phiếu thu thêm 1 lựa chọn vay ngân hàng có ngày vay, hạn trả, lãi suất rồi chọn vào
   quỹ tiền mặt hay ngân hàng hay trả ncc"* và *"phiếu chi thì trả khoản vay nào, trả lãi suất
   tháng mấy cho khoản vay nào thêm dấu tích lựa chọn"*.

   ------------------------------------------------------------------------------------------------
   1. PhieuThu.KhoanVayID — phiếu thu "THU TỪ VAY".
      Tiền vay về quỹ (tiền mặt / chuyển khoản) thì phiếu thu là chứng từ DUY NHẤT của lần giải
      ngân đó; không có cột này thì không biết tiền ấy của khoản vay nào. Với giải ngân "chuyển
      thẳng NCC" thì vế chi đã có PhieuChi.KhoanVayID (migration_v933), cột này đặt ở vế thu cho đủ
      hai đầu.
   2. KhoanVayKyTra: TÁCH LÃI VÀ GỐC. Nguyen trả lãi hằng tháng, gốc trả theo lịch khác hoặc cuối
      kỳ — một kỳ có thể đã trả lãi mà chưa trả gốc. Cột DaTra (v933) nay nghĩa là "CẢ HAI đã trả",
      do mã đặt, không gõ tay.
   ------------------------------------------------------------------------------------------------
   Chạy SAU migration_v933 (bảng KhoanVay) và migration_v675 (cặp thu-chi). Gác COL_LENGTH — chạy lại
   an toàn. Chỉ dùng chú thích "--" ở phần chạy (bài học v10.82).
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v935: khoan vay gan vao phieu thu / phieu chi ---';
GO

IF OBJECT_ID('dbo.KhoanVay', 'U') IS NULL
BEGIN
  RAISERROR('Chua co bang KhoanVay — chay migration_v933.sql truoc.', 16, 1);
END
GO

-- 1. Phieu thu "thu tu vay"
IF OBJECT_ID('dbo.PhieuThu', 'U') IS NOT NULL AND COL_LENGTH('dbo.PhieuThu', 'KhoanVayID') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuThu ADD KhoanVayID INT NULL;
    PRINT '  + PhieuThu.KhoanVayID';
END
ELSE PRINT '  = PhieuThu.KhoanVayID da co, bo qua';
GO
IF COL_LENGTH('dbo.PhieuThu', 'KhoanVayID') IS NOT NULL
   AND OBJECT_ID('dbo.FK_PhieuThu_KhoanVay', 'F') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuThu ADD CONSTRAINT FK_PhieuThu_KhoanVay
        FOREIGN KEY (KhoanVayID) REFERENCES dbo.KhoanVay(KhoanVayID);
    PRINT '  + FK_PhieuThu_KhoanVay';
END
ELSE PRINT '  = FK_PhieuThu_KhoanVay da co hoac chua du dieu kien, bo qua';
GO

-- 2. Tach lai / goc tren tung ky
IF COL_LENGTH('dbo.KhoanVayKyTra', 'DaTraLai') IS NULL
BEGIN
    ALTER TABLE dbo.KhoanVayKyTra ADD DaTraLai BIT NOT NULL CONSTRAINT DF_KyTra_DaTraLai DEFAULT 0;
    PRINT '  + KhoanVayKyTra.DaTraLai';
END
ELSE PRINT '  = KhoanVayKyTra.DaTraLai da co';
GO
IF COL_LENGTH('dbo.KhoanVayKyTra', 'DaTraGoc') IS NULL
BEGIN
    ALTER TABLE dbo.KhoanVayKyTra ADD DaTraGoc BIT NOT NULL CONSTRAINT DF_KyTra_DaTraGoc DEFAULT 0;
    PRINT '  + KhoanVayKyTra.DaTraGoc';
END
ELSE PRINT '  = KhoanVayKyTra.DaTraGoc da co';
GO
IF COL_LENGTH('dbo.KhoanVayKyTra', 'PhieuChiLaiID') IS NULL
BEGIN
    ALTER TABLE dbo.KhoanVayKyTra ADD PhieuChiLaiID INT NULL;
    PRINT '  + KhoanVayKyTra.PhieuChiLaiID';
END
ELSE PRINT '  = KhoanVayKyTra.PhieuChiLaiID da co';
GO
IF COL_LENGTH('dbo.KhoanVayKyTra', 'PhieuChiGocID') IS NULL
BEGIN
    ALTER TABLE dbo.KhoanVayKyTra ADD PhieuChiGocID INT NULL;
    PRINT '  + KhoanVayKyTra.PhieuChiGocID';
END
ELSE PRINT '  = KhoanVayKyTra.PhieuChiGocID da co';
GO

-- Du lieu v933 cu (neu co): ky da danh dau DaTra=1 bang mot phieu chi chung => coi la da tra ca hai
IF COL_LENGTH('dbo.KhoanVayKyTra', 'DaTraLai') IS NOT NULL AND COL_LENGTH('dbo.KhoanVayKyTra', 'PhieuChiID') IS NOT NULL
BEGIN
    UPDATE dbo.KhoanVayKyTra SET DaTraLai = 1, DaTraGoc = 1,
        PhieuChiLaiID = ISNULL(PhieuChiLaiID, PhieuChiID), PhieuChiGocID = ISNULL(PhieuChiGocID, PhieuChiID)
    WHERE DaTra = 1 AND DaTraLai = 0 AND DaTraGoc = 0;
    PRINT '  * Da chuyen ky DaTra=1 cu sang DaTraLai/DaTraGoc (so dong: ' + CAST(@@ROWCOUNT AS varchar(10)) + ')';
END
GO

IF COL_LENGTH('dbo.PhieuThu', 'KhoanVayID') IS NOT NULL
   AND COL_LENGTH('dbo.KhoanVayKyTra', 'DaTraLai') IS NOT NULL
   AND COL_LENGTH('dbo.KhoanVayKyTra', 'DaTraGoc') IS NOT NULL
   AND COL_LENGTH('dbo.KhoanVayKyTra', 'PhieuChiLaiID') IS NOT NULL
   AND COL_LENGTH('dbo.KhoanVayKyTra', 'PhieuChiGocID') IS NOT NULL
    PRINT '--- migration_v935: XONG. Nho pm2 restart all. ---';
ELSE
    PRINT '--- migration_v935: THAT BAI - xem loi o tren. ---';
GO
