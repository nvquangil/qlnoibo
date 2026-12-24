/* ==================================================================================================
   migration_v936 — CHỨC NĂNG "KHOẢN VAY NGÂN HÀNG" TRONG MODULE CÔNG NỢ   (Nguyen 22/12/2026)

   Nguyen: *"vậy theo dõi các khoản vay ở đâu"* → tab "Khoản vay ngân hàng" trong Quản lý công nợ.

   Chỉ THÊM MỘT DÒNG ChucNang (CONGNO/khoanvay) để Quản lý user bật/tắt được cho từng nhóm — y như
   các chức năng con khác của CONGNO (phieuthu, phieuchi, soquy…). KHÔNG có dòng này phần mềm VẪN
   chạy: requireChucNang() mặc định CHO PHÉP khi thiếu cấu hình; dòng này chỉ để hạn chế được khi cần.
   Chạy lại an toàn (gác IF NOT EXISTS). Chỉ chú thích "--" ở phần chạy (bài học v10.82).
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v936: ChucNang CONGNO/khoanvay ---';
GO

IF OBJECT_ID('dbo.ChucNang', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang ChucNang — chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'CONGNO' AND MaChucNang = N'khoanvay')
BEGIN
    DECLARE @tt INT = (SELECT ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = N'CONGNO');
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (N'CONGNO', N'khoanvay', N'Khoản vay ngân hàng', @tt);
    PRINT '  + ChucNang CONGNO/khoanvay';
END
ELSE PRINT '  = ChucNang CONGNO/khoanvay da co';
GO

IF EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'CONGNO' AND MaChucNang = N'khoanvay')
    PRINT '--- migration_v936: XONG. Dang nhap lai de tab hien ra (quyen nap luc dang nhap). ---';
ELSE
    PRINT '--- migration_v936: THAT BAI - xem loi o tren. ---';
GO
