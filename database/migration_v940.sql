-- ==================================================================================================
-- migration_v940.sql  (v11.48)  --  KIEM VAI BANG CAMERA: phat hien rut soi / soc / ban tren cay vai dang chay
--
-- Nguyen 24/12/2026: "quan ly kho vai: them chuc nang kiem vai: ket noi nhieu camera de soi vao cay vai dang chay qua
-- phat hien khac thuong nhu rut soi, soc, ban de canh bao. tim kiem du lieu vai loi de so sanh hoac hoc dan de so.
-- ket hop API AI de soi bao".
--
-- DUNG CHUNG, KHONG DE BANG CAMERA THU HAI: camera kiem vai nam trong CameraPCCC voi cot moi MucDich = 'kiemvai'
-- (NULL/'pccc' = camera chay). Lay anh, them tu dau ghi, thu ket noi deu dung lai ma PCCC v10.90.
-- HAI BANG MOI:
--   PhienKiemVai  mot lan kiem mot cay vai (cay nao, camera nao, toc do, bat dau/ket thuc, so khung, so loi)
--   VaiLoi        tung loi phat hien (loai, do tin cay, nguon nen/yolo/ai, anh, hop, ma bam anh de so sanh,
--                 ket luan AI, xac nhan cua nguoi: loi that / bao gia + loai dung) -> du lieu "hoc dan"
-- + ChucNang KHOVAI/kiemvai (Quan ly user bat/tat cho tung nhom; thieu dong thi requireChucNang mac dinh cho phep)
-- + CauHinh KIEMVAI (JSON: nguong, luoi, huong vai, AI...). Anh loi ghi o backend\kiemvai_anh (KHONG phai uploads).
--
-- Chay lai an toan (gac OBJECT_ID / COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v940.sql
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v940: KIEM VAI (CameraPCCC.MucDich, PhienKiemVai, VaiLoi, ChucNang KHOVAI/kiemvai, CauHinh KIEMVAI) ---';
GO

IF OBJECT_ID('dbo.VaiCay', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang VaiCay - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

IF OBJECT_ID('dbo.CameraPCCC', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang CameraPCCC - chay database\migration_v930.sql TRUOC roi chay lai file nay.', 16, 1);
END
GO

-- 1. CameraPCCC.MucDich: NULL/'pccc' = camera chay (giam sat PCCC), 'kiemvai' = camera soi vai
IF COL_LENGTH('dbo.CameraPCCC', 'MucDich') IS NULL
BEGIN
    ALTER TABLE dbo.CameraPCCC ADD MucDich VARCHAR(10) NULL;
    PRINT '  + CameraPCCC.MucDich';
END
ELSE PRINT '  = CameraPCCC.MucDich da co';
GO

-- 2. PhienKiemVai
IF OBJECT_ID('dbo.PhienKiemVai', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PhienKiemVai (
        Id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_PhienKiemVai PRIMARY KEY,
        CayID         INT            NULL,            -- VaiCay.CayID (NULL khi kiem cay chua nhap kho)
        MaCay         NVARCHAR(60)   NULL,
        TenVai        NVARCHAR(200)  NULL,            -- loai vai / mau tai thoi diem kiem (de doc lich su)
        CameraIds     NVARCHAR(200)  NOT NULL,        -- "3,5,7"
        TocDoMetPhut  FLOAT          NULL,            -- de quy vi tri loi ra met (thoi gian x toc do)
        BatDau        DATETIME2      NOT NULL CONSTRAINT DF_PhienKiemVai_BatDau DEFAULT SYSDATETIME(),
        KetThuc       DATETIME2      NULL,
        SoKhung       INT            NOT NULL CONSTRAINT DF_PhienKiemVai_SoKhung DEFAULT 0,
        SoLoi         INT            NOT NULL CONSTRAINT DF_PhienKiemVai_SoLoi DEFAULT 0,
        NguoiTao      INT            NULL,            -- Users.UserID
        GhiChu        NVARCHAR(500)  NULL
    );
    PRINT '  + bang PhienKiemVai';
END
ELSE PRINT '  = PhienKiemVai da co';
GO

-- 3. VaiLoi
IF OBJECT_ID('dbo.VaiLoi', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.VaiLoi (
        Id              INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_VaiLoi PRIMARY KEY,
        PhienId         INT            NULL,
        CayID           INT            NULL,
        MaCay           NVARCHAR(60)   NULL,
        CameraId        INT            NULL,
        LoaiLoi         VARCHAR(20)    NOT NULL,      -- RUT_SOI | SOC | BAN | LO | KHAC (may doan)
        DoTinCay        FLOAT          NOT NULL CONSTRAINT DF_VaiLoi_DoTinCay DEFAULT 0,
        Nguon           VARCHAR(10)    NOT NULL CONSTRAINT DF_VaiLoi_Nguon DEFAULT 'nen',   -- nen | yolo | ai | tay
        MoTa            NVARCHAR(400)  NULL,
        DuongDanAnh     NVARCHAR(260)  NULL,          -- ten file trong backend\kiemvai_anh\
        Hop             NVARCHAR(200)  NULL,          -- JSON [x, y, w, h] ty le 0..1 cua khung hinh
        PHash           CHAR(16)       NULL,          -- ma bam anh 64 bit (hex) cua vung loi, de tim loi giong
        ViTriMet        FLOAT          NULL,          -- met tinh tu dau phien (thoi gian x toc do)
        ThoiGian        DATETIME2      NOT NULL CONSTRAINT DF_VaiLoi_ThoiGian DEFAULT SYSDATETIME(),
        AIKetLuan       NVARCHAR(600)  NULL,          -- cau tra loi cua AI (neu co hoi)
        DaXacNhan       BIT            NOT NULL CONSTRAINT DF_VaiLoi_DaXacNhan DEFAULT 0,
        LaLoiThat       BIT            NULL,          -- 1 loi that, 0 bao gia, NULL chua xac nhan
        LoaiXacNhan     VARCHAR(20)    NULL,          -- loai do nguoi chot (co the khac LoaiLoi may doan)
        NguoiXacNhan    INT            NULL,
        ThoiGianXacNhan DATETIME2      NULL,
        GhiChuXuLy      NVARCHAR(500)  NULL,
        CONSTRAINT CK_VaiLoi_Loai CHECK (LoaiLoi IN ('RUT_SOI', 'SOC', 'BAN', 'LO', 'KHAC'))
    );
    CREATE INDEX IX_VaiLoi_Phien ON dbo.VaiLoi (PhienId);
    CREATE INDEX IX_VaiLoi_ThoiGian ON dbo.VaiLoi (ThoiGian);
    CREATE INDEX IX_VaiLoi_Cay ON dbo.VaiLoi (CayID);
    PRINT '  + bang VaiLoi';
END
ELSE PRINT '  = VaiLoi da co';
GO

-- 4. ChucNang KHOVAI/kiemvai
IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'KHOVAI' AND MaChucNang = N'kiemvai')
BEGIN
    DECLARE @tt INT = (SELECT ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = N'KHOVAI');
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (N'KHOVAI', N'kiemvai', N'Kiểm vải bằng camera', @tt);
    PRINT '  + ChucNang KHOVAI/kiemvai';
END
ELSE PRINT '  = ChucNang KHOVAI/kiemvai da co (hoac chua co bang ChucNang)';
GO

-- 5. CauHinh KIEMVAI
IF OBJECT_ID('dbo.CauHinh', 'U') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.CauHinh WHERE Khoa = N'KIEMVAI')
BEGIN
    INSERT INTO dbo.CauHinh (Khoa, GiaTri) VALUES (N'KIEMVAI', N'{}');
    PRINT '  + CauHinh KIEMVAI';
END
ELSE PRINT '  = CauHinh KIEMVAI da co (hoac chua co bang CauHinh)';
GO

IF OBJECT_ID('dbo.VaiLoi', 'U') IS NOT NULL AND COL_LENGTH('dbo.CameraPCCC', 'MucDich') IS NOT NULL
    PRINT '--- migration_v940: XONG. pm2 restart all roi Ctrl+F5. ---';
ELSE
    PRINT '--- migration_v940: THAT BAI - xem loi o tren. ---';
GO
