-- =================================================================================================
--  soi_marap_v931.sql  -  CONG CU SOI, CHI DOC. KHONG sua, KHONG xoa bat cu thu gi.
--
--  Tra loi hai cau hoi cua Nguyen 16/12/2026:
--    PHAN 1: vi sao lenh giao gia cong dong goi KHONG hien "co may so do can cat"
--    PHAN 2: vi sao lan toa ma rap bao "0 ban ghi doi theo / 5 giu ma rieng"
--
--  Chay:  sqlcmd -S server -d QLNoiBo -i "D:\QLSX\database\soi_marap_v931.sql"
--
--  🔴 VI SAO LA FILE CHU KHONG PHAI sqlcmd -Q "...": nhoi SQL vao dong lenh thi shell an mat dau
--  nhay, SQL Server nhan ca cap " nen coi ca cau lenh la MOT TEN DINH DANH => "Incorrect syntax
--  near 'S'" + "identifier ... is too long". Da vap that 16/12/2026. Luat nay da ghi o CLAUDE.md §5
--  (hang v10.82) tu truoc do.
--
--  Chi dung chu thich --, TUYET DOI khong dung chu thich khoi: sqlcmd va trinh soan thao khong cho
--  long nhau, cat som mot cai la nhung dong chu thich ben duoi bien thanh ma (vap that o v10.82).
-- =================================================================================================
SET NOCOUNT ON;

-- Doi ba dong nay neu muon soi lenh khac.
DECLARE @don1  NVARCHAR(50) = N'DH2612208';
DECLARE @don2  NVARCHAR(50) = N'DH2612207';
DECLARE @marap NVARCHAR(50) = N'QH7G021N%';

PRINT '';
PRINT '=== PHAN 1: vi sao khong hien "co may so do can cat" ===';
PRINT '    Phai qua CA BA cong: CatONha <> 0  VA  SoSoDo >= 2  VA  SoSoDoDaCat < SoSoDo';
PRINT '';

SELECT d.MaDH,
       SoSoDo = (SELECT COUNT(*) FROM DonHangChiTietSoDo sd WHERE sd.DonHangID = d.DonHangID),
       SoSoDoDaCat = (SELECT COUNT(DISTINCT td.SoDoID)
                        FROM TienDoSanXuat td
                        JOIN CongDoanSanXuat cc ON cc.StageID = td.StageID
                       WHERE td.DonHangID = d.DonHangID
                         AND cc.MaCongDoan = 'CAT'
                         AND td.SoDoID IS NOT NULL
                         AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID))
  FROM DonHangSanXuat d
 WHERE d.MaDH IN (@don1, @don2);

-- Cot CatONha chi co sau migration_v929. Chua co thi ma coi MOI lenh la cat o nha, nen cong 1 luon dat.
IF COL_LENGTH('DonHangSanXuat', 'CatONha') IS NULL
    PRINT '    >> CHUA co cot CatONha (chua chay migration_v929). Ma dang coi MOI lenh la CAT O NHA.';
ELSE
    EXEC sp_executesql
         N'SELECT MaDH, CatONha FROM DonHangSanXuat WHERE MaDH IN (@a, @b);',
         N'@a NVARCHAR(50), @b NVARCHAR(50)', @don1, @don2;

PRINT '';
PRINT '=== PHAN 2: nam ban ghi "giu ma rieng" dang giu chuoi gi ===';
PRINT '';

DECLARE @id INT = (SELECT TOP 1 DonHangID FROM DonHangChiTietSoDo WHERE MaRap LIKE @marap);

IF @id IS NULL
    PRINT '    >> Khong tim thay lenh nao co ma rap khop @marap. Sua @marap o dau file roi chay lai.';
ELSE
BEGIN
    SELECT MaDH, DonHangID, TenSanPham FROM DonHangSanXuat WHERE DonHangID = @id;

    -- Dung bang nao CO THAT va CO cot MaHang. Ban cai thieu bang thi bo qua bang do, khong gay ca file.
    DECLARE @ds TABLE (thutu INT, bang SYSNAME, cot SYSNAME, nhan NVARCHAR(60));
    INSERT @ds (thutu, bang, cot, nhan) VALUES
      (1, 'DonHangChiTietSoDo',    'MaRap',  'SO DO cua lenh (ban SONG)'),
      (2, 'TienDoSanXuat',         'MaRap',  'GHI TIEN DO ky thuat (ban SONG)'),
      (3, 'TaiLieuKyThuatChung',   'MaHang', 'Tai lieu ky thuat chung'),
      (4, 'TaiLieuThongSoDo',      'MaHang', 'Thong so ky thuat'),
      (5, 'TaiLieuThongKeChiTiet', 'MaHang', 'Thong ke chi tiet'),
      (6, 'TaiLieuMoTaSanPham',    'MaHang', 'Mo ta SP / dong goi / in theu'),
      (7, 'BangKeBanThanhPham',    'MaHang', 'Bang ke ban thanh pham');

    DECLARE @sql NVARCHAR(MAX) = N'';
    SELECT @sql = @sql
                + CASE WHEN @sql = N'' THEN N'' ELSE N' UNION ALL ' END
                + N'SELECT ' + CAST(thutu AS NVARCHAR(2)) + N' AS STT'
                + N', N''' + nhan + N''' AS Cho'
                + N', ' + QUOTENAME(bang, '''') + N' AS Bang'
                + N', CAST(' + QUOTENAME(cot) + N' AS NVARCHAR(255)) AS GiaTri'
                + N' FROM ' + QUOTENAME(bang) + N' WHERE DonHangID = @id'
                + CASE WHEN cot = 'MaRap' THEN N' AND ' + QUOTENAME(cot) + N' IS NOT NULL' ELSE N'' END
      FROM @ds
     WHERE OBJECT_ID(bang, 'U') IS NOT NULL
       AND COL_LENGTH(bang, cot) IS NOT NULL
     ORDER BY thutu;

    IF @sql = N''
        PRINT '    >> Khong co bang nao du dieu kien de soi.';
    ELSE
    BEGIN
        SET @sql = @sql + N' ORDER BY STT;';
        EXEC sp_executesql @sql, N'@id INT', @id;
    END

    -- Lich su sua so do - chi co sau migration_v931.
    IF OBJECT_ID('DonHangSoDoNhatKy', 'U') IS NULL
        PRINT '    >> CHUA chay migration_v931 nen khong co bang lich su DonHangSoDoNhatKy.';
    ELSE
        EXEC sp_executesql
             N'SELECT TOP 20 ThoiGian, HanhDong, TruongDuLieu, GiaTriCu, GiaTriMoi,
                      SoBanGhiLanToa, SoBanGhiGiuNguyen
                 FROM DonHangSoDoNhatKy WHERE DonHangID = @id ORDER BY ID DESC;',
             N'@id INT', @id;
END

PRINT '';
PRINT '=== HET. File nay chi DOC, khong sua gi. ===';
