/* ==================================================================================================
   migration_v931 — NHẬT KÝ SỬA SƠ ĐỒ CỦA LỆNH SX  (Nguyen 16/12/2026)

   Nguyen: *"khi công đoạn kỹ thuật thao tác sửa sơ đồ đã lưu ví dụ sửa mã rập thì các bản ghi sau
   liên quan đến lệnh đó cũng thay đổi theo ví dụ như thông số kỹ thuật, mô tả bản in, btp…
   và lịch sử ghi từ mã rập nào sang mã rập nào hoặc sửa cái gì"*

   Bảng này KHÔNG giữ dữ liệu nghiệp vụ — chỉ ghi VẾT: ai sửa, lúc nào, trường nào, từ giá trị nào
   sang giá trị nào, và lần sửa đó kéo theo bao nhiêu bản ghi phía sau.

   Vì sao cần bảng mới (CLAUDE.md §0.2 "không đẻ bảng khi bảng cũ dùng được"): đã rà, trong CSDL chỉ
   có MauVanBanHRM_LichSu / MauHopDongMB_LichSu / HopDongMBNhatKy — đều gắn chặt phân hệ khác, cột
   hoàn toàn khác. Không có bảng vết chung nào cho lệnh SX để dùng lại.

   Chạy:  sqlcmd -S <máy chủ> -d QLNoiBo -i migration_v931.sql
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v931: DonHangSoDoNhatKy (vet sua so do cua lenh SX) ---';

IF OBJECT_ID('dbo.DonHangSoDoNhatKy', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DonHangSoDoNhatKy (
        ID            INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID     INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        SoDoID        INT NULL,                    -- dong so do bi dung toi (NULL khi khong xac dinh)
        HanhDong      NVARCHAR(20)  NOT NULL,      -- 'them' | 'sua' | 'xoa'
        TruongDuLieu  NVARCHAR(50)  NULL,          -- 'MaRap' | 'MetSoDoDai' | 'KhoVaiSoDo' | 'Kieu' | 'GhiChu'
        GiaTriCu      NVARCHAR(255) NULL,
        GiaTriMoi     NVARCHAR(255) NULL,
        /* So ban ghi PHIA SAU (Tai lieu KT, Thong so do, Thong ke chi tiet, Mo ta SP, Bang ke BTP)
           da duoc cap nhat theo lan sua nay. NULL = lan sua khong keo theo gi (vd sua Ghi chu). */
        SoBanGhiLanToa INT NULL,
        /* Ban ghi KHONG cap nhat duoc vi nguoi dung da tu go ma khac - de man hinh noi ro, khong im lang. */
        SoBanGhiGiuNguyen INT NULL,
        NguoiSuaID    INT NULL FOREIGN KEY REFERENCES Users(UserID),
        ThoiGian      DATETIME2(0) NOT NULL CONSTRAINT DF_DonHangSoDoNhatKy_ThoiGian DEFAULT SYSDATETIME()
    );
    PRINT N'Da tao bang DonHangSoDoNhatKy.';
END
ELSE
    PRINT N'Bang DonHangSoDoNhatKy da ton tai - bo qua.';
GO

/* Doc nhat ky luon loc theo lenh roi sap xep moi nhat truoc. */
IF OBJECT_ID('dbo.DonHangSoDoNhatKy', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_DonHangSoDoNhatKy_DonHang')
BEGIN
    CREATE INDEX IX_DonHangSoDoNhatKy_DonHang
        ON dbo.DonHangSoDoNhatKy (DonHangID, ID DESC);
    PRINT N'Da tao index IX_DonHangSoDoNhatKy_DonHang.';
END
GO

PRINT '--- migration_v931: XONG ---';
