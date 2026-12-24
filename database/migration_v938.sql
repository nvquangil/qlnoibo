/* ==================================================================================================
   migration_v938 — CHỨC NĂNG "PHÂN BỔ KHÁCH VIP / THÂN THIẾT" TRONG THẺ KHO HÀNG HOÁ   (Nguyen 23/12/2026)

   Nguyen: *"Thẻ kho hàng hóa thêm chức năng phân bổ khách hàng vip, thân thiết tính theo mốc doanh thu của
   các nhà phân phối. thêm các khách được áp dụng theo chương trình này. Tính tổng doanh thu và phân chia.
   Có các mốc số tiền tự điền"* (kèm ảnh quy chế: VIP 220.000.000 / thân thiết 130.000.000, tính sau CK 33%).

   KHÔNG có bảng mới: mốc tiền, cách chia và danh sách khách áp dụng nằm trong CauHinh (Khoa =
   'PHAN_BO_KHACH_VIP', GiaTri = JSON) — cùng cách bảng mẫu tem lưu dải GS1 (v10.47). Doanh thu lấy từ
   PhieuBanHang / PhieuNhapLai sẵn có, cùng định nghĩa với Dashboard (SUM(TienTruocVAT) = sau CK NPP, chưa VAT).
   Chỉ THÊM MỘT DÒNG ChucNang (KHOHANG/phanbovip) để Quản lý user bật/tắt cho từng nhóm. Thiếu dòng này
   phần mềm VẪN chạy (requireChucNang mặc định cho phép). Chạy lại an toàn. Chỉ chú thích "--" ở phần chạy.
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v938: ChucNang KHOHANG/phanbovip ---';
GO

IF OBJECT_ID('dbo.ChucNang', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang ChucNang - chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF OBJECT_ID('dbo.CauHinh', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CauHinh (
        Khoa       NVARCHAR(80)  NOT NULL PRIMARY KEY,
        GiaTri     NVARCHAR(MAX) NULL,
        UpdatedAt  DATETIME2     NULL
    );
    PRINT '  + bang CauHinh (may chu cai tu ban rat cu)';
END
GO

IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'KHOHANG' AND MaChucNang = N'phanbovip')
BEGIN
    DECLARE @tt INT = (SELECT ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = N'KHOHANG');
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (N'KHOHANG', N'phanbovip', N'Phân bổ khách VIP / thân thiết', @tt);
    PRINT '  + ChucNang KHOHANG/phanbovip';
END
ELSE PRINT '  = ChucNang KHOHANG/phanbovip da co';
GO

IF EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'KHOHANG' AND MaChucNang = N'phanbovip')
    PRINT '--- migration_v938: XONG. pm2 restart all roi Ctrl+F5. ---';
ELSE
    PRINT '--- migration_v938: THAT BAI - xem loi o tren. ---';
GO
