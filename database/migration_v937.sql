/* ==================================================================================================
   migration_v937 — DANH MỤC MÃ RẬP (tab "Danh mục mã rập" trong Quản lý sản xuất)   (Nguyen 23/12/2026)

   Nguyen: *"Quản lý sản xuất thêm chức năng: danh mục mã rập gồm các trường: Loại hàng (list từ danh mục
   loại hàng), Cột thẻ kho (list lấy từ danh mục thẻ kho), Mã rập, ảnh có thể kéo thả ảnh vào hoặc dán,
   tải ảnh lên. Chi tiết, ghi chú. Có chức năng lọc theo từng cột"*.

   · DanhMucMaRap     — một dòng = một mã rập. Loại hàng = DanhMucNhomSanPham (danh mục "Loại hàng" ở
                        Danh mục), Thẻ kho = TheKhoDanhMuc (danh mục "Danh mục thẻ kho"). Xoá dòng danh mục
                        cha ⇒ cột về NULL, KHÔNG mất mã rập.
   · DanhMucMaRapAnh  — nhiều ảnh cho một mã rập. File nằm ở backend\marap_files (KHÔNG phải /uploads công
                        khai — CLAUDE.md §7), xem qua GET /api/marap/anh/:ten có đăng nhập.
   · ChucNang QLSX/marap — để Quản lý user bật/tắt cho từng nhóm (thiếu dòng = mặc định cho phép).
   Mã rập của LỆNH (TienDoSanXuat.MaRap) giữ nguyên — danh mục này là sổ tra cứu, chưa ràng buộc vào lệnh.
   Chạy lại an toàn (gác IF OBJECT_ID / IF NOT EXISTS). Chỉ chú thích "--" ở phần chạy (bài học v10.82).

   Chạy:  sqlcmd -S server -d QLNoiBo -i "database\migration_v937.sql"   rồi   pm2 restart all
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v937: Danh muc ma rap ---';
GO

IF OBJECT_ID('dbo.DanhMucNhomSanPham', 'U') IS NULL OR OBJECT_ID('dbo.TheKhoDanhMuc', 'U') IS NULL
BEGIN
  RAISERROR('Thieu bang DanhMucNhomSanPham / TheKhoDanhMuc - chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF OBJECT_ID('dbo.DanhMucMaRap', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DanhMucMaRap (
        MaRapID          INT IDENTITY(1,1) PRIMARY KEY,
        MaRap            NVARCHAR(50)  NOT NULL,
        NhomSanPhamID    INT NULL,                  -- Loai hang (DanhMucNhomSanPham)
        TheKhoDanhMucID  INT NULL,                  -- The kho (TheKhoDanhMuc)
        ChiTiet          NVARCHAR(MAX) NULL,
        GhiChu           NVARCHAR(500) NULL,
        NguoiTaoID       INT NULL,
        CreatedAt        DATETIME2 NOT NULL CONSTRAINT DF_DanhMucMaRap_CreatedAt DEFAULT SYSDATETIME(),
        UpdatedAt        DATETIME2 NULL,
        CONSTRAINT UQ_DanhMucMaRap_MaRap UNIQUE (MaRap),
        CONSTRAINT FK_DanhMucMaRap_Nhom FOREIGN KEY (NhomSanPhamID)
            REFERENCES dbo.DanhMucNhomSanPham(NhomSanPhamID) ON DELETE SET NULL,
        CONSTRAINT FK_DanhMucMaRap_TheKho FOREIGN KEY (TheKhoDanhMucID)
            REFERENCES dbo.TheKhoDanhMuc(TheKhoDanhMucID) ON DELETE SET NULL
    );
    PRINT '  + bang DanhMucMaRap';
END
ELSE PRINT '  = bang DanhMucMaRap da co';
GO

IF OBJECT_ID('dbo.DanhMucMaRapAnh', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DanhMucMaRapAnh (
        AnhID      INT IDENTITY(1,1) PRIMARY KEY,
        MaRapID    INT NOT NULL,
        TenFile    NVARCHAR(200) NOT NULL,   -- ten file trong backend\marap_files (ban to); ban nho = them _nho truoc duoi
        TenGoc     NVARCHAR(255) NULL,       -- ten file nguoi dung tai len (hien o tooltip)
        ThuTu      INT NOT NULL CONSTRAINT DF_DanhMucMaRapAnh_ThuTu DEFAULT 0,
        CreatedAt  DATETIME2 NOT NULL CONSTRAINT DF_DanhMucMaRapAnh_CreatedAt DEFAULT SYSDATETIME(),
        CONSTRAINT FK_DanhMucMaRapAnh_MaRap FOREIGN KEY (MaRapID)
            REFERENCES dbo.DanhMucMaRap(MaRapID) ON DELETE CASCADE
    );
    CREATE INDEX IX_DanhMucMaRapAnh_MaRap ON dbo.DanhMucMaRapAnh (MaRapID, ThuTu);
    PRINT '  + bang DanhMucMaRapAnh';
END
ELSE PRINT '  = bang DanhMucMaRapAnh da co';
GO

IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'QLSX' AND MaChucNang = N'marap')
BEGIN
    DECLARE @tt INT = (SELECT ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = N'QLSX');
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (N'QLSX', N'marap', N'Danh mục mã rập', @tt);
    PRINT '  + ChucNang QLSX/marap';
END
ELSE PRINT '  = ChucNang QLSX/marap da co (hoac chua co bang ChucNang)';
GO

IF OBJECT_ID('dbo.DanhMucMaRap', 'U') IS NOT NULL AND OBJECT_ID('dbo.DanhMucMaRapAnh', 'U') IS NOT NULL
    PRINT '--- migration_v937: XONG. pm2 restart all roi Ctrl+F5. ---';
ELSE
    PRINT '--- migration_v937: THAT BAI - xem loi o tren. ---';
GO
