/* ================================================================================================
   QLNoiBo - FILE CAI DAT DAY DU
   Sinh tu dong luc 2026-12-31 01:06:18 boi: node database\tao_file_cai_dat.js
   Gom: schema.sql + 177 file migration, theo dung thu tu chay.

   ⚠️ KHONG SUA TAY FILE NAY. Sua thi lan sinh sau se mat. Sua o file goc roi sinh lai.

   CACH DUNG - MAY MOI:
     1. Trong SSMS chay truoc:   CREATE DATABASE QLNoiBo;
     2. Mo file nay, chon dung database QLNoiBo o thanh cong cu, bam Execute (F5).
     3. Doc ket qua o tab Messages - moi buoc deu in ra da tao gi / da co san gi.

   ⚠️ TUYET DOI KHONG chay file nay len CSDL DANG CHAY THAT.
      Cac lenh deu viet kieu "IF chua co THI tao" nen phan lon vo hai, nhung "phan lon" khong phai
      "chac chan". May dang chay muon nang cap thi dung:  node chay_migration.js
   ================================================================================================ */


--------------------------------------------------------------------------------------------------
/* [  1/178]  schema.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [1/178] schema.sql';
GO

/* ================================================================
   HE THONG QUAN LY NOI BO - UNIFIED DATABASE (MICROSOFT SQL SERVER)
   Gop 4 he thong rieng le: Quan ly san xuat, Kho vai, The kho hang hoa, Phu kien
   Phien ban schema: 4.0 (bo sung: danh muc Don vi tinh / Cong doan may / Nhan
   vien; Thong bao trong he thong; chi tiet mau phu + nhan vien trai vai/cat
   cho cong doan Cat; giao viec may noi bo cho cong doan May; don gia nhap
   theo cay vai; phan loai The kho hang hoa Nha san xuat/Dat ngoai + lien ket
   don hang; Phieu phu kien Nhap gan Nha cung cap/So hoa don.
   Neu nang cap tu ban cu: chay migration_v2.sql -> migration_v3.sql ->
   migration_v4.sql theo thu tu, xem HUONG_DAN_CAI_DAT.md Buoc 2.1 / 2.2 / 2.3)
   ================================================================ */

IF DB_ID('QLNoiBo') IS NULL
BEGIN
    CREATE DATABASE QLNoiBo;
END
GO

USE QLNoiBo;
GO

/* ============================================================
   1. BO PHAN / PHONG BAN
   ============================================================ */
CREATE TABLE BoPhan (
    BoPhanID    INT IDENTITY(1,1) PRIMARY KEY,
    TenBoPhan   NVARCHAR(100) NOT NULL UNIQUE,
    GhiChu      NVARCHAR(255) NULL
);
GO

/* ============================================================
   2. NHOM QUYEN (GROUPS) + PHAN QUYEN THEO PHAN HE (MODULE)
   ============================================================ */
CREATE TABLE Groups (
    GroupID     INT IDENTITY(1,1) PRIMARY KEY,
    TenNhom     NVARCHAR(100) NOT NULL UNIQUE,
    MoTa        NVARCHAR(255) NULL,
    IsAdmin     BIT NOT NULL DEFAULT 0      -- IsAdmin = 1 => toan quyen tren moi phan he, bo qua bang Permissions
);
GO

CREATE TABLE Modules (
    ModuleID    INT IDENTITY(1,1) PRIMARY KEY,
    ModuleCode  NVARCHAR(30) NOT NULL UNIQUE,   -- DANHMUC, USERS, QLSX, KHOVAI, KHOHANG, PHUKIEN
    TenModule   NVARCHAR(100) NOT NULL,
    ThuTu       INT NOT NULL DEFAULT 0
);
GO

CREATE TABLE Permissions (
    PermissionID INT IDENTITY(1,1) PRIMARY KEY,
    GroupID      INT NOT NULL FOREIGN KEY REFERENCES Groups(GroupID) ON DELETE CASCADE,
    ModuleID     INT NOT NULL FOREIGN KEY REFERENCES Modules(ModuleID) ON DELETE CASCADE,
    CanView      BIT NOT NULL DEFAULT 0,
    CanCreate    BIT NOT NULL DEFAULT 0,
    CanEdit      BIT NOT NULL DEFAULT 0,
    CanDelete    BIT NOT NULL DEFAULT 0,
    CONSTRAINT UQ_Permissions UNIQUE (GroupID, ModuleID)
);
GO

/* ============================================================
   3. NGUOI DUNG (USERS) - thay the 3 sheet TaiKhoan/Phan Quyen/USERS rieng le
   ============================================================ */
CREATE TABLE Users (
    UserID        INT IDENTITY(1,1) PRIMARY KEY,
    Username      NVARCHAR(50) NOT NULL UNIQUE,
    PasswordHash  NVARCHAR(255) NOT NULL,
    HoTen         NVARCHAR(100) NOT NULL,
    Email         NVARCHAR(100) NULL,
    BoPhanID      INT NULL FOREIGN KEY REFERENCES BoPhan(BoPhanID),
    IsActive      BIT NOT NULL DEFAULT 1,
    CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

CREATE TABLE UserGroups (
    UserID   INT NOT NULL FOREIGN KEY REFERENCES Users(UserID) ON DELETE CASCADE,
    GroupID  INT NOT NULL FOREIGN KEY REFERENCES Groups(GroupID) ON DELETE CASCADE,
    PRIMARY KEY (UserID, GroupID)
);
GO

/* ============================================================
   4. CONG DOAN SAN XUAT (thu tu co dinh) + PHAN QUYEN CONG DOAN THEO USER
   ============================================================ */
CREATE TABLE CongDoanSanXuat (
    StageID       INT IDENTITY(1,1) PRIMARY KEY,
    TenCongDoan   NVARCHAR(100) NOT NULL UNIQUE,
    ThuTu         INT NOT NULL
);
GO

CREATE TABLE UserCongDoan (
    UserID   INT NOT NULL FOREIGN KEY REFERENCES Users(UserID) ON DELETE CASCADE,
    StageID  INT NOT NULL FOREIGN KEY REFERENCES CongDoanSanXuat(StageID) ON DELETE CASCADE,
    PRIMARY KEY (UserID, StageID)
);
GO

/* ============================================================
   5. DANH MUC DUNG CHUNG
   ============================================================ */
CREATE TABLE LoaiVai (
    LoaiVaiID    INT IDENTITY(1,1) PRIMARY KEY,
    TenLoaiVai   NVARCHAR(100) NOT NULL UNIQUE,
    MaLoai       NVARCHAR(50) NULL
);
GO

CREATE TABLE MauSac (
    MauSacID  INT IDENTITY(1,1) PRIMARY KEY,
    MaMau     NVARCHAR(30) NOT NULL UNIQUE,
    TenMau    NVARCHAR(100) NOT NULL
);
GO

CREATE TABLE DanhMucVai (
    VaiID          INT IDENTITY(1,1) PRIMARY KEY,
    MaVai          NVARCHAR(50) NOT NULL UNIQUE,
    LoaiVaiID      INT NOT NULL FOREIGN KEY REFERENCES LoaiVai(LoaiVaiID),
    MauSacID       INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
    KhoVai         DECIMAL(10,2) NULL,
    GSM            DECIMAL(10,2) NULL,
    ViTriKho       NVARCHAR(50) NULL,
    TonToiThieuKG  DECIMAL(10,2) NULL,
    MaPM           NVARCHAR(50) NULL,   -- Ma phan mem: ma tham chieu noi bo/he thong khac (v4.0)
    GhiChu         NVARCHAR(255) NULL
);
GO

CREATE TABLE PhuLieu (
    PhuLieuID     INT IDENTITY(1,1) PRIMARY KEY,
    LoaiPhuLieu   NVARCHAR(30) NOT NULL CHECK (LoaiPhuLieu IN (N'The bai', N'Mac', N'Chun', N'Tui bong', N'Khac')),
    MaPhuLieu     NVARCHAR(50) NOT NULL UNIQUE,
    TenPhuLieu    NVARCHAR(150) NOT NULL,
    DonViTinh     NVARCHAR(30) NULL,
    GhiChu        NVARCHAR(255) NULL
);
GO

CREATE TABLE NhaGiaCong (
    NhaGiaCongID  INT IDENTITY(1,1) PRIMARY KEY,
    TenNha        NVARCHAR(150) NOT NULL,
    LoaiHinh      NVARCHAR(20) NOT NULL CHECK (LoaiHinh IN (N'GiaCong', N'InTheu')),
    DiaChi        NVARCHAR(255) NULL,
    SDT           NVARCHAR(30) NULL,
    GhiChu        NVARCHAR(255) NULL
);
GO

CREATE TABLE NhaCungCap (
    NCC_ID    INT IDENTITY(1,1) PRIMARY KEY,
    TenNCC    NVARCHAR(150) NOT NULL,
    DiaChi    NVARCHAR(255) NULL,
    SDT       NVARCHAR(30) NULL,
    MaSoThue  NVARCHAR(30) NULL,
    GhiChu    NVARCHAR(255) NULL
);
GO

CREATE TABLE KhachHang (
    KhachHangID    INT IDENTITY(1,1) PRIMARY KEY,
    TenKhachHang   NVARCHAR(150) NOT NULL,
    DiaChi         NVARCHAR(255) NULL,
    SDT            NVARCHAR(30) NULL,
    Email          NVARCHAR(100) NULL,
    GhiChu         NVARCHAR(255) NULL
);
GO

CREATE TABLE TheKhoDanhMuc (
    TheKhoDanhMucID  INT IDENTITY(1,1) PRIMARY KEY,
    TenTheKho        NVARCHAR(100) NOT NULL UNIQUE
);
GO

/* ============================================================
   5b. DANH MUC MOI (v4.0): Don vi tinh / Cong doan may / Nhan vien
   Dung cho dropdown don vi tinh trong don hang, giao viec cong doan May,
   va lam nen cho bang luong/cham cong sau nay (chua tinh don gia/luong o
   ban 4.0 nay - chi co danh muc + ghi nhan giao viec).
   ============================================================ */
CREATE TABLE DanhMucDonViTinh (
    DonViTinhID  INT IDENTITY(1,1) PRIMARY KEY,
    TenDonVi     NVARCHAR(30) NOT NULL UNIQUE,
    GhiChu       NVARCHAR(255) NULL
);
GO

CREATE TABLE CongDoanMay (
    CongDoanMayID  INT IDENTITY(1,1) PRIMARY KEY,
    TenCongDoan    NVARCHAR(100) NOT NULL UNIQUE,
    GhiChu         NVARCHAR(255) NULL
);
GO

CREATE TABLE NhanVien (
    NhanVienID   INT IDENTITY(1,1) PRIMARY KEY,
    HoTen        NVARCHAR(100) NOT NULL,
    MaNhanVien   NVARCHAR(30) NULL UNIQUE,
    BoPhanID     INT NULL FOREIGN KEY REFERENCES BoPhan(BoPhanID),
    SDT          NVARCHAR(30) NULL,
    NgayVao      DATE NULL,
    TrangThai    NVARCHAR(20) NOT NULL DEFAULT N'Đang làm' CHECK (TrangThai IN (N'Đang làm', N'Đã nghỉ')),
    GhiChu       NVARCHAR(255) NULL
);
GO

/* ============================================================
   6. QUAN LY SAN XUAT
   ============================================================ */
CREATE TABLE DonHangSanXuat (
    DonHangID          INT IDENTITY(1,1) PRIMARY KEY,
    MaDH               NVARCHAR(30) NOT NULL UNIQUE,
    TenSanPham         NVARCHAR(150) NOT NULL,
    KhachHangID        INT NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),
    NgayDat            DATE NULL,
    NgayGiaoDuKien     DATE NULL,
    TongSoLuong        INT NOT NULL DEFAULT 0,
    CongDoanHienTaiID  INT NULL FOREIGN KEY REFERENCES CongDoanSanXuat(StageID),
    PhanTramHoanThanh  INT NOT NULL DEFAULT 0,
    TrangThai          NVARCHAR(30) NOT NULL DEFAULT N'Chưa bắt đầu',
    AnhSanPham         NVARCHAR(500) NULL,
    NhaGiaCongID       INT NULL FOREIGN KEY REFERENCES NhaGiaCong(NhaGiaCongID),
    NgayGiaoGC         DATE NULL,
    NgayNhanGC         DATE NULL,
    NhaInID            INT NULL FOREIGN KEY REFERENCES NhaGiaCong(NhaGiaCongID),
    NgayGiaoIn         DATE NULL,
    NgayNhanIn         DATE NULL,
    CreatedAt          DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt          DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO
ALTER TABLE DonHangSanXuat ADD SoNgayGC AS (CASE WHEN NgayGiaoGC IS NOT NULL AND NgayNhanGC IS NOT NULL THEN DATEDIFF(DAY, NgayGiaoGC, NgayNhanGC) ELSE NULL END);
ALTER TABLE DonHangSanXuat ADD SoNgayIn AS (CASE WHEN NgayGiaoIn IS NOT NULL AND NgayNhanIn IS NOT NULL THEN DATEDIFF(DAY, NgayGiaoIn, NgayNhanIn) ELSE NULL END);
GO

CREATE TABLE DonHangChiTietVai (
    ID          INT IDENTITY(1,1) PRIMARY KEY,
    DonHangID   INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
    LoaiVaiID   INT NULL FOREIGN KEY REFERENCES LoaiVai(LoaiVaiID),    -- loai vai ke hoach (vd "Cotton SG"), doc lap voi ma vai cu the trong kho
    Kieu        NVARCHAR(20) NOT NULL DEFAULT N'Chính',    -- Chính / Phối
    MauSacID    INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
    DonViTinh   NVARCHAR(30) NULL,
    SoLuong     INT NOT NULL DEFAULT 0
);
GO

CREATE TABLE TienDoSanXuat (
    TienDoID        INT IDENTITY(1,1) PRIMARY KEY,
    DonHangID       INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
    NgayGhiNhan     DATE NOT NULL,
    ThoiGianNhap    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    StageID         INT NOT NULL FOREIGN KEY REFERENCES CongDoanSanXuat(StageID),
    NguoiCapNhatID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
    GhiChu          NVARCHAR(255) NULL,
    MetSoDoDai      DECIMAL(10,2) NULL,
    KhoVaiSoDo      DECIMAL(10,2) NULL,
    MaRap           NVARCHAR(50) NULL,
    SttSoCat        INT NULL,
    NhanVienTraiVaiID  INT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
    NhanVienCatID      INT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID)
);
GO

CREATE TABLE TienDoChiTietMau (
    ID             INT IDENTITY(1,1) PRIMARY KEY,
    TienDoID       INT NOT NULL FOREIGN KEY REFERENCES TienDoSanXuat(TienDoID) ON DELETE CASCADE,
    MauSacID       INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
    SoLuongLuyKe   INT NOT NULL DEFAULT 0
);
GO

-- Chi tiet mau phu theo mau chinh, rieng cong doan Cat (vd mau chinh Do, mau phu A/B/C)
-- SoLuongLuyKe cua TienDoChiTietMau (mau chinh) = tong cac dong phu ben duoi, tinh tu frontend truoc khi gui.
CREATE TABLE TienDoChiTietMauPhu (
    ID                    INT IDENTITY(1,1) PRIMARY KEY,
    TienDoChiTietMauID    INT NOT NULL FOREIGN KEY REFERENCES TienDoChiTietMau(ID) ON DELETE CASCADE,
    TenMauPhu             NVARCHAR(50) NULL,
    SoLuong               INT NOT NULL DEFAULT 0
);
GO

-- Giao viec may noi bo khi Nha gia cong cua don hang la "Nha Lam": 1 mau trong 1 cong doan may
-- co the giao cho nhieu nhan vien voi SL khac nhau (nhieu dong PhanCongMay cung TienDoID).
CREATE TABLE PhanCongMay (
    ID             INT IDENTITY(1,1) PRIMARY KEY,
    TienDoID       INT NOT NULL FOREIGN KEY REFERENCES TienDoSanXuat(TienDoID) ON DELETE CASCADE,
    NhanVienID     INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
    CongDoanMayID  INT NULL FOREIGN KEY REFERENCES CongDoanMay(CongDoanMayID),
    MauSacID       INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
    SoLuong        INT NOT NULL DEFAULT 0
);
GO

-- Thong bao trong he thong: bao cho tung user khi don hang chuyen sang cong doan
-- thuoc pham vi UserCongDoan cua ho (xem routes/qlsx.js -> notifyStageUsers()).
CREATE TABLE ThongBao (
    NotificationID  INT IDENTITY(1,1) PRIMARY KEY,
    UserID          INT NOT NULL FOREIGN KEY REFERENCES Users(UserID) ON DELETE CASCADE,
    DonHangID       INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),
    NoiDung         NVARCHAR(500) NOT NULL,
    DaDoc           BIT NOT NULL DEFAULT 0,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO
CREATE INDEX IX_ThongBao_UserID ON ThongBao(UserID, DaDoc);
GO

/* ============================================================
   7. KHO VAI (quan ly theo cay vai, nhap/xuat theo phieu)
   ============================================================ */
CREATE TABLE PhieuNhapVai (
    PhieuNhapID  INT IDENTITY(1,1) PRIMARY KEY,
    NgayNhap     DATE NOT NULL,
    NCC_ID       INT NULL FOREIGN KEY REFERENCES NhaCungCap(NCC_ID),
    SoHoaDon     NVARCHAR(50) NULL,
    GhiChu       NVARCHAR(255) NULL,
    NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
    CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

CREATE TABLE VaiCay (
    CayID           INT IDENTITY(1,1) PRIMARY KEY,
    MaCay           NVARCHAR(50) NOT NULL UNIQUE,
    PhieuNhapID     INT NOT NULL FOREIGN KEY REFERENCES PhieuNhapVai(PhieuNhapID),
    VaiID           INT NOT NULL FOREIGN KEY REFERENCES DanhMucVai(VaiID),
    KhoVaiThucTe    DECIMAL(10,2) NULL,
    GSM             DECIMAL(10,2) NULL,
    KGNhap          DECIMAL(10,2) NOT NULL,
    QRCode          NVARCHAR(255) NULL,
    ViTriKho        NVARCHAR(50) NULL,
    NgayNhap        DATE NOT NULL,
    TrangThai       NVARCHAR(20) NOT NULL DEFAULT N'Nguyên cây',   -- Nguyên cây / Cây lẻ / Hết
    DonGiaNhap      DECIMAL(14,2) NULL   -- don gia nhap theo cay/lo (v4.0)
);
GO

CREATE TABLE PhieuXuatVai (
    PhieuXuatID  INT IDENTITY(1,1) PRIMARY KEY,
    NgayXuat     DATE NOT NULL,
    MaDon        NVARCHAR(30) NULL,                                          -- giu de hien thi/tuong thich nguoc; DonHangID moi la khoa lien ket that su
    DonHangID    INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),   -- lien ket cap vai truc tiep voi don hang san xuat (cap vai tu phan he QLSX)
    Chuyen       NVARCHAR(50) NULL,
    NguoiNhan    NVARCHAR(100) NULL,
    MucDich      NVARCHAR(100) NULL,
    GhiChu       NVARCHAR(255) NULL,
    NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
    CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

CREATE TABLE PhieuXuatVaiChiTiet (
    ID            INT IDENTITY(1,1) PRIMARY KEY,
    PhieuXuatID   INT NOT NULL FOREIGN KEY REFERENCES PhieuXuatVai(PhieuXuatID) ON DELETE CASCADE,
    CayID         INT NOT NULL FOREIGN KEY REFERENCES VaiCay(CayID),
    KGXuat        DECIMAL(10,2) NOT NULL
);
GO

-- Dinh muc vai theo mau hang + ty le hao hut cho phep (dung de tinh bao cao hao hut, xem routes/khovai.js -> /haohut)
CREATE TABLE DinhMucVai (
    ID               INT IDENTITY(1,1) PRIMARY KEY,
    MauHang          NVARCHAR(100) NULL,
    VaiID            INT NULL FOREIGN KEY REFERENCES DanhMucVai(VaiID),
    DinhMucKGTrenSP  DECIMAL(10,4) NULL,
    TyLeHaoHut       DECIMAL(5,2) NULL,
    GhiChu           NVARCHAR(255) NULL
);
GO

CREATE TABLE KiemKeVai (
    ID           INT IDENTITY(1,1) PRIMARY KEY,
    NgayKiem     DATE NOT NULL,
    CayID        INT NOT NULL FOREIGN KEY REFERENCES VaiCay(CayID),
    KGHeThong    DECIMAL(10,2) NULL,
    KGThucTe     DECIMAL(10,2) NULL,
    NguoiKiemID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
    GhiChu       NVARCHAR(255) NULL
);
GO

/* ============================================================
   8. THE KHO HANG HOA (THANH PHAM)
   ============================================================ */
CREATE TABLE TheKhoHangHoa (
    MaHangID          INT IDENTITY(1,1) PRIMARY KEY,
    MaHang            NVARCHAR(50) NOT NULL UNIQUE,
    TenHang           NVARCHAR(150) NOT NULL,
    GiaBan            DECIMAL(14,2) NULL,
    LoaiRi            INT NOT NULL DEFAULT 1,        -- ty le quy doi DonViCoBan -> DonViQuyDoi (vd 5 Cai = 1 Ri); cong thuc SoCatCai/NhapCai/XuatCai KHONG doi, chi doi nhan hien thi
    TheKhoDanhMucID   INT NULL FOREIGN KEY REFERENCES TheKhoDanhMuc(TheKhoDanhMucID),
    AnhDaiDien        NVARCHAR(500) NULL,
    GhiChu            NVARCHAR(255) NULL,
    LoaiHang          NVARCHAR(20) NOT NULL DEFAULT N'DatNgoai' CHECK (LoaiHang IN (N'NhaSanXuat', N'DatNgoai')),  -- v4.0
    DonHangID         INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),   -- v4.0: lien ket don hang san xuat khi LoaiHang = NhaSanXuat
    DonViCoBan        NVARCHAR(30) NOT NULL DEFAULT N'Cái',   -- v4.0: nhan don vi tinh chinh (thay the gia dinh cung "Cái")
    DonViQuyDoi       NVARCHAR(30) NOT NULL DEFAULT N'Ri',    -- v4.0: nhan don vi quy doi (thay the gia dinh cung "Ri")
    GiaAloha          DECIMAL(14,2) NULL,      -- v5.17: gia truoc VAT dung cho "Báo giá Aloha" (khac GiaBan noi bo)
    MaBarcode         NVARCHAR(50) NULL,       -- v5.17: ma vach rieng, dung trong "Báo giá Aloha"
    CreatedAt         DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

CREATE TABLE TheKhoChiTietMau (
    ID          INT IDENTITY(1,1) PRIMARY KEY,
    MaHangID    INT NOT NULL FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID) ON DELETE CASCADE,
    MauSacID    INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
    LinkAnh     NVARCHAR(500) NULL,
    SoCatCai    INT NOT NULL DEFAULT 0,
    NhapCai     INT NOT NULL DEFAULT 0,
    XuatCai     INT NOT NULL DEFAULT 0,
    CONSTRAINT UQ_TheKhoChiTietMau UNIQUE (MaHangID, MauSacID)
);
GO
ALTER TABLE TheKhoChiTietMau ADD TonCai AS (NhapCai - XuatCai) PERSISTED;
GO

-- v5.17 (muc 1.2): "Báo giá Aloha". Header = 1 lan tao bao gia; TenCongTySanXuatNhapKhau/
-- MaNCC/TenNCC ap dung 1 LAN cho ca bao gia (file mau merge cac o nay xuyen suot moi dong hang).
CREATE TABLE BaoGiaAloha (
    ID                          INT IDENTITY(1,1) PRIMARY KEY,
    TenBaoGia                  NVARCHAR(255) NULL,
    NgayTao                    DATE NOT NULL DEFAULT CAST(SYSDATETIME() AS DATE),
    TenCongTySanXuatNhapKhau   NVARCHAR(255) NULL,
    MaNCC                      NVARCHAR(50) NULL,
    TenNCC                     NVARCHAR(255) NULL,
    GhiChu                     NVARCHAR(255) NULL,
    NguoiTaoID                 INT NULL FOREIGN KEY REFERENCES Users(UserID),
    CreatedAt                  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

-- UNIQUE tren MaHangID (khong phai UNIQUE(BaoGiaAlohaID,MaHangID)): 1 ma hang chi duoc
-- bao gia DUNG 1 LAN trong toan bo lich su he thong - dung yeu cau "mã hàng đã chọn ở
-- báo giá trước thì không hiện ra nữa", ep o tang du lieu chu khong chi loc o frontend.
CREATE TABLE BaoGiaAlohaChiTiet (
    ID              INT IDENTITY(1,1) PRIMARY KEY,
    BaoGiaAlohaID   INT NOT NULL FOREIGN KEY REFERENCES BaoGiaAloha(ID) ON DELETE CASCADE,
    MaHangID        INT NOT NULL UNIQUE FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID),
    PhanTramVAT     DECIMAL(5,4) NOT NULL DEFAULT 0.08,
    ThuTu           INT NOT NULL DEFAULT 0,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO
CREATE INDEX IX_BaoGiaAlohaChiTiet_BaoGiaAlohaID ON BaoGiaAlohaChiTiet(BaoGiaAlohaID);
GO

CREATE TABLE DonKhachDatHang (
    DonID         INT IDENTITY(1,1) PRIMARY KEY,
    ThoiGian      DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    TenKhach      NVARCHAR(150) NOT NULL,
    MaHangID      INT NOT NULL FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID),
    MauSacID      INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
    SoLuongDat    INT NOT NULL,
    DonVi         NVARCHAR(10) NOT NULL DEFAULT N'Cái',   -- Cái / Ri
    TrangThai     NVARCHAR(30) NOT NULL DEFAULT N'Chờ xử lý',
    NguoiTaoID    INT NULL FOREIGN KEY REFERENCES Users(UserID)
);
GO

/* ============================================================
   9. PHU KIEN (mac, the bai, chun, day rut, day co...) - moi tu v3.0
   Ledger theo phieu Nhap/Xuat (giong Kho vai), khac voi ban goc Apps Script
   luu 1 dong phang cho moi (dau phieu + chi tiet) trong 1 sheet Data_Nhap_Xuat.
   Phieu Xuat co the gan DonHangID de bao cao "SL phu kien xuat kem theo don hang"
   trong phan he QLSX (xem routes/qlsx.js -> /orders/:maDH/print).
   ============================================================ */
CREATE TABLE LoaiPhuKien (
    LoaiPhuKienID  INT IDENTITY(1,1) PRIMARY KEY,
    TenLoai        NVARCHAR(100) NOT NULL UNIQUE
);
GO

CREATE TABLE DanhMucPhuKien (
    PhuKienID      INT IDENTITY(1,1) PRIMARY KEY,
    MaPhuKien      NVARCHAR(50) NOT NULL UNIQUE,
    TenPhuKien     NVARCHAR(150) NOT NULL,
    LoaiPhuKienID  INT NULL FOREIGN KEY REFERENCES LoaiPhuKien(LoaiPhuKienID),
    Size           NVARCHAR(30) NULL,
    DonViCoBan     NVARCHAR(30) NOT NULL,
    DonViQuyDoi    NVARCHAR(30) NULL,
    TyLeQuyDoi     DECIMAL(12,4) NULL,      -- vd 1 DonViQuyDoi (Bó) = TyLeQuyDoi x DonViCoBan (Kg), theo dung logic ban goc
    GhiChu         NVARCHAR(255) NULL
);
GO

CREATE TABLE PhieuPhuKien (
    PhieuID      INT IDENTITY(1,1) PRIMARY KEY,
    Ngay         DATE NOT NULL,
    LoaiPhieu    NVARCHAR(10) NOT NULL CHECK (LoaiPhieu IN (N'Nhập', N'Xuất')),
    MaDon        NVARCHAR(30) NULL,                                          -- giu de hien thi/tuong thich nguoc; DonHangID moi la khoa lien ket that su
    DonHangID    INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),   -- xuat phu kien kem theo don hang san xuat
    NCC_ID       INT NULL FOREIGN KEY REFERENCES NhaCungCap(NCC_ID),          -- v4.0: nha cung cap (chu yeu dung cho phieu Nhap)
    SoHoaDon     NVARCHAR(50) NULL,                                          -- v4.0: so hoa don (chu yeu dung cho phieu Nhap, khong bat buoc gan don hang)
    GhiChu       NVARCHAR(255) NULL,
    NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
    CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

CREATE TABLE PhieuPhuKienChiTiet (
    ID           INT IDENTITY(1,1) PRIMARY KEY,
    PhieuID      INT NOT NULL FOREIGN KEY REFERENCES PhieuPhuKien(PhieuID) ON DELETE CASCADE,
    PhuKienID    INT NOT NULL FOREIGN KEY REFERENCES DanhMucPhuKien(PhuKienID),
    SoLuong      DECIMAL(14,2) NOT NULL,
    DonVi        NVARCHAR(30) NULL,
    GhiChu       NVARCHAR(255) NULL
);
GO

/* ============================================================
   10. CAU HINH HE THONG (thay the sheet CauHinh: email canh bao, so ngay canh bao...)
   ============================================================ */
CREATE TABLE CauHinhHeThong (
    ConfigKey    NVARCHAR(50) PRIMARY KEY,
    ConfigValue  NVARCHAR(500) NULL
);
GO

/* ============================================================
   VIEWS BAO CAO
   ============================================================ */
CREATE VIEW vw_TonKhoVai AS
SELECT
    v.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau,
    v.KhoVai, v.GSM, v.ViTriKho, v.TonToiThieuKG,
    ISNULL(SUM(c.KGNhap), 0) AS TongKGNhap,
    ISNULL(SUM(x.KGXuatTong), 0) AS TongKGXuat,
    ISNULL(SUM(c.KGNhap), 0) - ISNULL(SUM(x.KGXuatTong), 0) AS TonKG,
    COUNT(DISTINCT c.CayID) AS TongCayNhap,
    SUM(CASE WHEN c.TrangThai <> N'Hết' THEN 1 ELSE 0 END) AS CayConTon
FROM DanhMucVai v
LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
LEFT JOIN VaiCay c ON c.VaiID = v.VaiID
LEFT JOIN (
    SELECT CayID, SUM(KGXuat) AS KGXuatTong FROM PhieuXuatVaiChiTiet GROUP BY CayID
) x ON x.CayID = c.CayID
GROUP BY v.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau, v.KhoVai, v.GSM, v.ViTriKho, v.TonToiThieuKG;
GO

CREATE VIEW vw_TonCayVai AS
SELECT
    c.CayID, c.MaCay, c.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau,
    c.KGNhap, ISNULL(x.KGXuatTong, 0) AS KGDaXuat,
    c.KGNhap - ISNULL(x.KGXuatTong, 0) AS KGCon,
    c.TrangThai, c.NgayNhap, c.ViTriKho, c.QRCode
FROM VaiCay c
JOIN DanhMucVai v ON v.VaiID = c.VaiID
LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
LEFT JOIN (
    SELECT CayID, SUM(KGXuat) AS KGXuatTong FROM PhieuXuatVaiChiTiet GROUP BY CayID
) x ON x.CayID = c.CayID;
GO

CREATE VIEW vw_TonKhoHangHoa AS
SELECT
    h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien, tk.TenTheKho,
    h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH,
    h.GiaAloha, h.MaBarcode,
    ISNULL(SUM(ct.SoCatCai), 0) AS TongSoCat,
    ISNULL(SUM(ct.NhapCai), 0) AS TongNhap,
    ISNULL(SUM(ct.XuatCai), 0) AS TongXuat,
    ISNULL(SUM(ct.NhapCai - ct.XuatCai), 0) AS TongTon
FROM TheKhoHangHoa h
LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
LEFT JOIN TheKhoChiTietMau ct ON ct.MaHangID = h.MaHangID
LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID
GROUP BY h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien, tk.TenTheKho,
         h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH, h.GiaAloha, h.MaBarcode;
GO

CREATE VIEW vw_TonKhoPhuKien AS
SELECT
    dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.Size, dm.DonViCoBan,
    ISNULL(SUM(CASE WHEN p.LoaiPhieu = N'Nhập' THEN ct.SoLuong ELSE 0 END), 0) AS TongNhap,
    ISNULL(SUM(CASE WHEN p.LoaiPhieu = N'Xuất' THEN ct.SoLuong ELSE 0 END), 0) AS TongXuat,
    ISNULL(SUM(CASE WHEN p.LoaiPhieu = N'Nhập' THEN ct.SoLuong ELSE -ct.SoLuong END), 0) AS TonKho
FROM DanhMucPhuKien dm
LEFT JOIN LoaiPhuKien lpk ON lpk.LoaiPhuKienID = dm.LoaiPhuKienID
LEFT JOIN PhieuPhuKienChiTiet ct ON ct.PhuKienID = dm.PhuKienID
LEFT JOIN PhieuPhuKien p ON p.PhieuID = ct.PhieuID
GROUP BY dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.Size, dm.DonViCoBan;
GO

/* ============================================================
   DU LIEU KHOI TAO (SEED DATA)
   ============================================================ */

-- Modules
INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES
(N'DANHMUC', N'Danh mục', 1),
(N'USERS',   N'Quản lý User', 2),
(N'QLSX',    N'Quản lý sản xuất', 3),
(N'KHOVAI',  N'Quản lý kho vải', 4),
(N'KHOHANG', N'Thẻ kho hàng hóa', 5),
(N'PHUKIEN', N'Quản lý phụ kiện', 6);
GO

-- Groups
INSERT INTO Groups (TenNhom, MoTa, IsAdmin) VALUES
(N'Admin', N'Toàn quyền hệ thống', 1),
(N'Kỹ thuật', N'Bộ phận kỹ thuật', 0),
(N'Cắt', N'Tổ cắt', 0),
(N'May', N'Tổ may', 0),
(N'Kho', N'Thủ kho (vải + hàng hóa + phụ kiện)', 0),
(N'Giao nhận', N'Giao nhận nhà gia công / nhà in', 0),
(N'Kinh doanh', N'Tạo đơn / chăm sóc khách hàng', 0);
GO

-- Phan quyen mac dinh cho tung nhom (Admin bo qua vi IsAdmin=1)
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 1, 0, 0, 0
FROM Groups g CROSS JOIN Modules m WHERE g.TenNhom <> N'Admin';
GO
-- Vi du: nhom 'Kho' duoc them quyen tao/sua tren module KHOVAI, KHOHANG va PHUKIEN
UPDATE p SET CanCreate = 1, CanEdit = 1
FROM Permissions p
JOIN Groups g ON g.GroupID = p.GroupID
JOIN Modules m ON m.ModuleID = p.ModuleID
WHERE g.TenNhom = N'Kho' AND m.ModuleCode IN (N'KHOVAI', N'KHOHANG', N'PHUKIEN');

UPDATE p SET CanCreate = 1, CanEdit = 1
FROM Permissions p
JOIN Groups g ON g.GroupID = p.GroupID
JOIN Modules m ON m.ModuleID = p.ModuleID
WHERE g.TenNhom = N'Kinh doanh' AND m.ModuleCode = N'QLSX';

UPDATE p SET CanEdit = 1
FROM Permissions p
JOIN Groups g ON g.GroupID = p.GroupID
JOIN Modules m ON m.ModuleID = p.ModuleID
WHERE g.TenNhom IN (N'Kỹ thuật', N'Cắt', N'May') AND m.ModuleCode = N'QLSX';

-- v4.0: nhom 'Kho' cung duoc CanEdit tren QLSX (de cap nhat cong doan "Kho nhập")
UPDATE p SET CanEdit = 1
FROM Permissions p
JOIN Groups g ON g.GroupID = p.GroupID
JOIN Modules m ON m.ModuleID = p.ModuleID
WHERE g.TenNhom = N'Kho' AND m.ModuleCode = N'QLSX';
GO

-- Bo phan
INSERT INTO BoPhan (TenBoPhan) VALUES (N'Quản lý'), (N'Kinh doanh'), (N'Kỹ thuật'), (N'Cắt'), (N'May'), (N'Hoàn thiện'), (N'Kho'), (N'Giao nhận');
GO

-- Cong doan san xuat mac dinh
INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu) VALUES
(N'Kỹ thuật', 1), (N'Cắt', 2), (N'May', 3), (N'Hoàn thiện', 4), (N'Kho nhập', 5), (N'Đóng gói', 6);
GO

-- Mau sac mau
INSERT INTO MauSac (MaMau, TenMau) VALUES
(N'DEN', N'Đen'), (N'TRANG', N'Trắng'), (N'NAVY', N'Xanh navy'), (N'DO', N'Đỏ');
GO

-- Loai vai mau
INSERT INTO LoaiVai (TenLoaiVai) VALUES (N'Vải Gió Tráng PU'), (N'Vải Khaki'), (N'Vải Thun Cotton'), (N'Vải Nỉ');
GO

-- Nha gia cong / in theu mau
INSERT INTO NhaGiaCong (TenNha, LoaiHinh) VALUES
(N'Nhà Làm', N'GiaCong'), (N'Thu Vân Côn', N'GiaCong'), (N'Thúy Thanh Hóa', N'GiaCong'), (N'Loan Thạch Thất', N'GiaCong'),
(N'A Hoàng Trôi', N'InTheu'), (N'Đông Đại Tự', N'InTheu');
GO

-- The kho danh muc mau
INSERT INTO TheKhoDanhMuc (TenTheKho) VALUES (N'Hàng hè 2026'), (N'Hàng thu 2026');
GO

-- Loai phu kien mau (theo danh sach thuc te trong file goc "data phu kien.xlsx")
INSERT INTO LoaiPhuKien (TenLoai) VALUES (N'Dây cổ'), (N'Mác Áo'), (N'Mác Quần'), (N'Chun'), (N'Thẻ bài');
GO

-- Don vi tinh mau (v4.0)
INSERT INTO DanhMucDonViTinh (TenDonVi) VALUES (N'Cái'), (N'Bộ'), (N'Mét'), (N'Kg'), (N'Cuộn'), (N'Ri'), (N'Chiếc');
GO

-- Cong doan may mau (v4.0)
INSERT INTO CongDoanMay (TenCongDoan) VALUES
(N'May cổ'), (N'May tay'), (N'May thân'), (N'Vắt sổ'), (N'Tra khóa'), (N'Đính nút'), (N'May lai'), (N'Ủi hoàn thiện');
GO

-- Cau hinh he thong mau
INSERT INTO CauHinhHeThong (ConfigKey, ConfigValue) VALUES
(N'EmailCanhBao', N'nhap-email-cua-ban@gmail.com'),
(N'SoNgayCanhBaoTruocHan', N'2');
GO

-- Tai khoan admin mac dinh: username=admin / password=admin123
-- (mat khau duoc bam bang bcrypt trong lan chay seed_admin.js dau tien, xem HUONG_DAN_CAI_DAT.md)

GO


--------------------------------------------------------------------------------------------------
/* [  2/178]  migration_v2.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [2/178] migration_v2.sql';
GO

/* ================================================================
   MIGRATION v1.0 -> v2.0
   Chi can chay file nay neu ban DA cai dat va co du lieu tu schema.sql v1.0.
   Neu ban dang cai dat lan dau, KHONG can chay file nay — schema.sql (v2.0)
   da bao gom san thay doi duoi day.

   Noi dung: them cot DonHangID vao PhieuXuatVai de lien ket "cap vai" tu
   phan he Quan ly san xuat voi phieu xuat kho vai (nghiep vu Cap phat vai
   theo don hang). Khong dung/xoa du lieu da co.
   ================================================================ */

USE QLNoiBo;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID('PhieuXuatVai') AND name = 'DonHangID'
)
BEGIN
    ALTER TABLE PhieuXuatVai ADD DonHangID INT NULL;
    ALTER TABLE PhieuXuatVai ADD CONSTRAINT FK_PhieuXuatVai_DonHang
        FOREIGN KEY (DonHangID) REFERENCES DonHangSanXuat(DonHangID);
    PRINT 'Da them cot PhieuXuatVai.DonHangID.';
END
ELSE
BEGIN
    PRINT 'Cot PhieuXuatVai.DonHangID da ton tai, bo qua.';
END
GO


--------------------------------------------------------------------------------------------------
/* [  3/178]  migration_v3.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [3/178] migration_v3.sql';
GO

/* ================================================================
   MIGRATION v2.0 -> v3.0
   Chi can chay file nay neu ban DA cai dat schema.sql v1.0 hoac v2.0 va co du
   lieu that. Neu dang cai dat lan dau, KHONG can chay file nay va migration_v2.sql
   — schema.sql (v3.0) da bao gom san toan bo thay doi duoi day.

   Neu ban dang nang cap tu v1.0 (chua tung chay migration_v2.sql): chay
   migration_v2.sql TRUOC, roi chay file nay.

   Noi dung: them phan he Phu kien (bang LoaiPhuKien, DanhMucPhuKien,
   PhieuPhuKien, PhieuPhuKienChiTiet, view vw_TonKhoPhuKien), dang ky module
   PHUKIEN va cap quyen mac dinh cho cac nhom da co. Khong dung/xoa du lieu da co.
   ================================================================ */

USE QLNoiBo;
GO

IF OBJECT_ID('LoaiPhuKien') IS NULL
BEGIN
    CREATE TABLE LoaiPhuKien (
        LoaiPhuKienID  INT IDENTITY(1,1) PRIMARY KEY,
        TenLoai        NVARCHAR(100) NOT NULL UNIQUE
    );
    PRINT 'Da tao bang LoaiPhuKien.';
END
ELSE PRINT 'Bang LoaiPhuKien da ton tai, bo qua.';
GO

IF OBJECT_ID('DanhMucPhuKien') IS NULL
BEGIN
    CREATE TABLE DanhMucPhuKien (
        PhuKienID      INT IDENTITY(1,1) PRIMARY KEY,
        MaPhuKien      NVARCHAR(50) NOT NULL UNIQUE,
        TenPhuKien     NVARCHAR(150) NOT NULL,
        LoaiPhuKienID  INT NULL FOREIGN KEY REFERENCES LoaiPhuKien(LoaiPhuKienID),
        Size           NVARCHAR(30) NULL,
        DonViCoBan     NVARCHAR(30) NOT NULL,
        DonViQuyDoi    NVARCHAR(30) NULL,
        TyLeQuyDoi     DECIMAL(12,4) NULL,
        GhiChu         NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang DanhMucPhuKien.';
END
ELSE PRINT 'Bang DanhMucPhuKien da ton tai, bo qua.';
GO

IF OBJECT_ID('PhieuPhuKien') IS NULL
BEGIN
    CREATE TABLE PhieuPhuKien (
        PhieuID      INT IDENTITY(1,1) PRIMARY KEY,
        Ngay         DATE NOT NULL,
        LoaiPhieu    NVARCHAR(10) NOT NULL CHECK (LoaiPhieu IN (N'Nhập', N'Xuất')),
        MaDon        NVARCHAR(30) NULL,
        DonHangID    INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),
        GhiChu       NVARCHAR(255) NULL,
        NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang PhieuPhuKien.';
END
ELSE PRINT 'Bang PhieuPhuKien da ton tai, bo qua.';
GO

IF OBJECT_ID('PhieuPhuKienChiTiet') IS NULL
BEGIN
    CREATE TABLE PhieuPhuKienChiTiet (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        PhieuID      INT NOT NULL FOREIGN KEY REFERENCES PhieuPhuKien(PhieuID) ON DELETE CASCADE,
        PhuKienID    INT NOT NULL FOREIGN KEY REFERENCES DanhMucPhuKien(PhuKienID),
        SoLuong      DECIMAL(14,2) NOT NULL,
        DonVi        NVARCHAR(30) NULL,
        GhiChu       NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang PhieuPhuKienChiTiet.';
END
ELSE PRINT 'Bang PhieuPhuKienChiTiet da ton tai, bo qua.';
GO

IF OBJECT_ID('vw_TonKhoPhuKien') IS NULL
BEGIN
    EXEC('CREATE VIEW vw_TonKhoPhuKien AS
    SELECT
        dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.Size, dm.DonViCoBan,
        ISNULL(SUM(CASE WHEN p.LoaiPhieu = N''Nhập'' THEN ct.SoLuong ELSE 0 END), 0) AS TongNhap,
        ISNULL(SUM(CASE WHEN p.LoaiPhieu = N''Xuất'' THEN ct.SoLuong ELSE 0 END), 0) AS TongXuat,
        ISNULL(SUM(CASE WHEN p.LoaiPhieu = N''Nhập'' THEN ct.SoLuong ELSE -ct.SoLuong END), 0) AS TonKho
    FROM DanhMucPhuKien dm
    LEFT JOIN LoaiPhuKien lpk ON lpk.LoaiPhuKienID = dm.LoaiPhuKienID
    LEFT JOIN PhieuPhuKienChiTiet ct ON ct.PhuKienID = dm.PhuKienID
    LEFT JOIN PhieuPhuKien p ON p.PhieuID = ct.PhieuID
    GROUP BY dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.Size, dm.DonViCoBan');
    PRINT 'Da tao view vw_TonKhoPhuKien.';
END
ELSE PRINT 'View vw_TonKhoPhuKien da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = 'PHUKIEN')
BEGIN
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'PHUKIEN', N'Quản lý phụ kiện', 6);
    PRINT 'Da dang ky module PHUKIEN.';

    -- Cap quyen Xem mac dinh cho toan bo nhom hien co (tru Admin, vi Admin da toan quyen)
    INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
    SELECT g.GroupID, m.ModuleID, 1, 0, 0, 0
    FROM Groups g CROSS JOIN Modules m
    WHERE g.TenNhom <> N'Admin' AND m.ModuleCode = 'PHUKIEN';

    -- Neu co san nhom 'Kho', cap them quyen Them/Sua (giong quyen nhom nay dang co tren KHOVAI/KHOHANG)
    UPDATE p SET CanCreate = 1, CanEdit = 1
    FROM Permissions p
    JOIN Groups g ON g.GroupID = p.GroupID
    JOIN Modules m ON m.ModuleID = p.ModuleID
    WHERE g.TenNhom = N'Kho' AND m.ModuleCode = 'PHUKIEN';

    PRINT 'Da cap quyen Xem mac dinh cho cac nhom hien co tren module PHUKIEN (nhom Kho duoc them quyen Them/Sua). Vao Quan ly User -> Ma tran phan quyen de dieu chinh lai neu can.';
END
ELSE PRINT 'Module PHUKIEN da duoc dang ky, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM LoaiPhuKien)
BEGIN
    INSERT INTO LoaiPhuKien (TenLoai) VALUES (N'Dây cổ'), (N'Mác Áo'), (N'Mác Quần'), (N'Chun'), (N'Thẻ bài');
    PRINT 'Da them du lieu mau cho LoaiPhuKien.';
END
ELSE PRINT 'LoaiPhuKien da co du lieu, bo qua du lieu mau.';
GO


--------------------------------------------------------------------------------------------------
/* [  4/178]  migration_v4.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [4/178] migration_v4.sql';
GO

/* ================================================================
   MIGRATION v3.0 -> v4.0
   Chi can chay file nay neu ban DA cai dat schema.sql v1.0/v2.0/v3.0 va co du
   lieu that. Neu dang cai dat lan dau, KHONG can chay file nay va cac migration
   truoc do — schema.sql (v4.0) da bao gom san toan bo thay doi duoi day.

   Neu ban dang nang cap tu ban cu hon: chay migration_v2.sql -> migration_v3.sql
   -> file nay theo dung thu tu.

   Noi dung v4.0:
   - Danh muc moi: DanhMucDonViTinh, CongDoanMay, NhanVien (dung cho form nhap
     lieu chon theo danh muc va cho bang luong/cham cong sau nay).
   - Thong bao trong he thong (ThongBao): bao cho nhan vien khi don hang chuyen
     sang cong doan thuoc pham vi phu trach cua ho.
   - Cong doan Cat: chi tiet mau phu theo mau chinh (TienDoChiTietMauPhu) +
     nhan vien trai vai / nhan vien cat (them cot tren TienDoSanXuat).
   - Cong doan May: giao viec noi bo theo nhan vien - cong doan may - mau - SL
     khi nha gia cong la "Nha Lam" (PhanCongMay).
   - Kho vai: don gia nhap theo cay (VaiCay.DonGiaNhap).
   - The kho hang hoa: phan loai Nha san xuat / Dat ngoai, lien ket don hang
     san xuat, nhan lai don vi tinh chinh/quy doi cho tong quat hoa (khong doi
     cong thuc LoaiRi dang dung).
   - Phu kien: phieu Nhap co the gan Nha cung cap + So hoa don.
   - Phan quyen: nhom "Kho" duoc them CanEdit tren module QLSX (de cap nhat
     duoc cong doan "Kho nhap").
   Idempotent — chay lai nhieu lan khong loi, khong dung/xoa du lieu cu.
   ================================================================ */

USE QLNoiBo;
GO

/* ---------- 1. Danh muc Don vi tinh (dung cho dropdown DVT trong don hang) ---------- */
IF OBJECT_ID('DanhMucDonViTinh') IS NULL
BEGIN
    CREATE TABLE DanhMucDonViTinh (
        DonViTinhID  INT IDENTITY(1,1) PRIMARY KEY,
        TenDonVi     NVARCHAR(30) NOT NULL UNIQUE,
        GhiChu       NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang DanhMucDonViTinh.';
END ELSE PRINT 'Bang DanhMucDonViTinh da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM DanhMucDonViTinh)
BEGIN
    INSERT INTO DanhMucDonViTinh (TenDonVi) VALUES (N'Cái'), (N'Bộ'), (N'Mét'), (N'Kg'), (N'Cuộn'), (N'Ri'), (N'Chiếc');
    PRINT 'Da them du lieu mau cho DanhMucDonViTinh.';
END ELSE PRINT 'DanhMucDonViTinh da co du lieu, bo qua du lieu mau.';
GO

/* ---------- 2. Danh muc Cong doan may (khac Cong doan san xuat: dung cho giao viec/luong) ---------- */
IF OBJECT_ID('CongDoanMay') IS NULL
BEGIN
    CREATE TABLE CongDoanMay (
        CongDoanMayID  INT IDENTITY(1,1) PRIMARY KEY,
        TenCongDoan    NVARCHAR(100) NOT NULL UNIQUE,
        GhiChu         NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang CongDoanMay.';
END ELSE PRINT 'Bang CongDoanMay da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM CongDoanMay)
BEGIN
    INSERT INTO CongDoanMay (TenCongDoan) VALUES
    (N'May cổ'), (N'May tay'), (N'May thân'), (N'Vắt sổ'), (N'Tra khóa'), (N'Đính nút'), (N'May lai'), (N'Ủi hoàn thiện');
    PRINT 'Da them du lieu mau cho CongDoanMay.';
END ELSE PRINT 'CongDoanMay da co du lieu, bo qua du lieu mau.';
GO

/* ---------- 3. Danh muc Nhan vien (danh sach cong nhan theo bo phan, dung cho giao viec + luong/cham cong) ---------- */
IF OBJECT_ID('NhanVien') IS NULL
BEGIN
    CREATE TABLE NhanVien (
        NhanVienID   INT IDENTITY(1,1) PRIMARY KEY,
        HoTen        NVARCHAR(100) NOT NULL,
        MaNhanVien   NVARCHAR(30) NULL UNIQUE,
        BoPhanID     INT NULL FOREIGN KEY REFERENCES BoPhan(BoPhanID),
        SDT          NVARCHAR(30) NULL,
        NgayVao      DATE NULL,
        TrangThai    NVARCHAR(20) NOT NULL DEFAULT N'Đang làm' CHECK (TrangThai IN (N'Đang làm', N'Đã nghỉ')),
        GhiChu       NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang NhanVien.';
END ELSE PRINT 'Bang NhanVien da ton tai, bo qua.';
GO

/* ---------- 4. Thong bao he thong (bao tien do don hang moi cho dung bo phan) ---------- */
IF OBJECT_ID('ThongBao') IS NULL
BEGIN
    CREATE TABLE ThongBao (
        NotificationID  INT IDENTITY(1,1) PRIMARY KEY,
        UserID          INT NOT NULL FOREIGN KEY REFERENCES Users(UserID) ON DELETE CASCADE,
        DonHangID       INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),
        NoiDung         NVARCHAR(500) NOT NULL,
        DaDoc           BIT NOT NULL DEFAULT 0,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_ThongBao_UserID ON ThongBao(UserID, DaDoc);
    PRINT 'Da tao bang ThongBao.';
END ELSE PRINT 'Bang ThongBao da ton tai, bo qua.';
GO

/* ---------- 5. Cong doan Cat: nhan vien trai vai / nhan vien cat ---------- */
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TienDoSanXuat') AND name = 'NhanVienTraiVaiID')
BEGIN
    ALTER TABLE TienDoSanXuat ADD NhanVienTraiVaiID INT NULL;
    ALTER TABLE TienDoSanXuat ADD CONSTRAINT FK_TienDo_NVTraiVai FOREIGN KEY (NhanVienTraiVaiID) REFERENCES NhanVien(NhanVienID);
    PRINT 'Da them cot TienDoSanXuat.NhanVienTraiVaiID.';
END ELSE PRINT 'Cot TienDoSanXuat.NhanVienTraiVaiID da ton tai, bo qua.';
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TienDoSanXuat') AND name = 'NhanVienCatID')
BEGIN
    ALTER TABLE TienDoSanXuat ADD NhanVienCatID INT NULL;
    ALTER TABLE TienDoSanXuat ADD CONSTRAINT FK_TienDo_NVCat FOREIGN KEY (NhanVienCatID) REFERENCES NhanVien(NhanVienID);
    PRINT 'Da them cot TienDoSanXuat.NhanVienCatID.';
END ELSE PRINT 'Cot TienDoSanXuat.NhanVienCatID da ton tai, bo qua.';
GO

/* ---------- 6. Chi tiet mau phu theo mau chinh (rieng cong doan Cat) ---------- */
IF OBJECT_ID('TienDoChiTietMauPhu') IS NULL
BEGIN
    CREATE TABLE TienDoChiTietMauPhu (
        ID                    INT IDENTITY(1,1) PRIMARY KEY,
        TienDoChiTietMauID    INT NOT NULL FOREIGN KEY REFERENCES TienDoChiTietMau(ID) ON DELETE CASCADE,
        TenMauPhu             NVARCHAR(50) NULL,
        SoLuong               INT NOT NULL DEFAULT 0
    );
    PRINT 'Da tao bang TienDoChiTietMauPhu.';
END ELSE PRINT 'Bang TienDoChiTietMauPhu da ton tai, bo qua.';
GO

/* ---------- 7. Giao viec may noi bo (khi Nha gia cong = "Nha Lam") ---------- */
IF OBJECT_ID('PhanCongMay') IS NULL
BEGIN
    CREATE TABLE PhanCongMay (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        TienDoID       INT NOT NULL FOREIGN KEY REFERENCES TienDoSanXuat(TienDoID) ON DELETE CASCADE,
        NhanVienID     INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
        CongDoanMayID  INT NULL FOREIGN KEY REFERENCES CongDoanMay(CongDoanMayID),
        MauSacID       INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
        SoLuong        INT NOT NULL DEFAULT 0
    );
    PRINT 'Da tao bang PhanCongMay.';
END ELSE PRINT 'Bang PhanCongMay da ton tai, bo qua.';
GO

/* ---------- 8. Kho vai: don gia nhap theo cay ---------- */
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('VaiCay') AND name = 'DonGiaNhap')
BEGIN
    ALTER TABLE VaiCay ADD DonGiaNhap DECIMAL(14,2) NULL;
    PRINT 'Da them cot VaiCay.DonGiaNhap.';
END ELSE PRINT 'Cot VaiCay.DonGiaNhap da ton tai, bo qua.';
GO

/* ---------- 9. The kho hang hoa: loai hang (Nha san xuat / Dat ngoai) + lien ket don hang + nhan don vi ---------- */
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TheKhoHangHoa') AND name = 'LoaiHang')
BEGIN
    ALTER TABLE TheKhoHangHoa ADD LoaiHang NVARCHAR(20) NOT NULL
        CONSTRAINT DF_TheKho_LoaiHang DEFAULT N'DatNgoai'
        CONSTRAINT CK_TheKho_LoaiHang CHECK (LoaiHang IN (N'NhaSanXuat', N'DatNgoai'));
    PRINT 'Da them cot TheKhoHangHoa.LoaiHang.';
END ELSE PRINT 'Cot TheKhoHangHoa.LoaiHang da ton tai, bo qua.';
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TheKhoHangHoa') AND name = 'DonHangID')
BEGIN
    ALTER TABLE TheKhoHangHoa ADD DonHangID INT NULL;
    ALTER TABLE TheKhoHangHoa ADD CONSTRAINT FK_TheKho_DonHang FOREIGN KEY (DonHangID) REFERENCES DonHangSanXuat(DonHangID);
    PRINT 'Da them cot TheKhoHangHoa.DonHangID.';
END ELSE PRINT 'Cot TheKhoHangHoa.DonHangID da ton tai, bo qua.';
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TheKhoHangHoa') AND name = 'DonViCoBan')
BEGIN
    ALTER TABLE TheKhoHangHoa ADD DonViCoBan NVARCHAR(30) NOT NULL CONSTRAINT DF_TheKho_DonViCoBan DEFAULT N'Cái';
    PRINT 'Da them cot TheKhoHangHoa.DonViCoBan.';
END ELSE PRINT 'Cot TheKhoHangHoa.DonViCoBan da ton tai, bo qua.';
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TheKhoHangHoa') AND name = 'DonViQuyDoi')
BEGIN
    ALTER TABLE TheKhoHangHoa ADD DonViQuyDoi NVARCHAR(30) NOT NULL CONSTRAINT DF_TheKho_DonViQuyDoi DEFAULT N'Ri';
    PRINT 'Da them cot TheKhoHangHoa.DonViQuyDoi.';
END ELSE PRINT 'Cot TheKhoHangHoa.DonViQuyDoi da ton tai, bo qua.';
GO

/* ---------- 10. Phu kien: phieu Nhap gan Nha cung cap + So hoa don ---------- */
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('PhieuPhuKien') AND name = 'NCC_ID')
BEGIN
    ALTER TABLE PhieuPhuKien ADD NCC_ID INT NULL;
    ALTER TABLE PhieuPhuKien ADD CONSTRAINT FK_PhieuPhuKien_NCC FOREIGN KEY (NCC_ID) REFERENCES NhaCungCap(NCC_ID);
    PRINT 'Da them cot PhieuPhuKien.NCC_ID.';
END ELSE PRINT 'Cot PhieuPhuKien.NCC_ID da ton tai, bo qua.';
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('PhieuPhuKien') AND name = 'SoHoaDon')
BEGIN
    ALTER TABLE PhieuPhuKien ADD SoHoaDon NVARCHAR(50) NULL;
    PRINT 'Da them cot PhieuPhuKien.SoHoaDon.';
END ELSE PRINT 'Cot PhieuPhuKien.SoHoaDon da ton tai, bo qua.';
GO

/* ---------- 11. Phan quyen: nhom Kho duoc CanEdit tren QLSX (de cap nhat cong doan "Kho nhap") ---------- */
UPDATE p SET CanEdit = 1
FROM Permissions p
JOIN Groups g ON g.GroupID = p.GroupID
JOIN Modules m ON m.ModuleID = p.ModuleID
WHERE g.TenNhom = N'Kho' AND m.ModuleCode = N'QLSX' AND p.CanEdit = 0;
GO

PRINT 'Hoan tat migration_v4.sql.';
GO


--------------------------------------------------------------------------------------------------
/* [  5/178]  migration_v5_chucnang.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [5/178] migration_v5_chucnang.sql';
GO

/* ================================================================
   MIGRATION v5.0 — Phan quyen chi tiet theo tung CHUC NANG (tab/man hinh con trong 1 phan he).
   Bo sung, KHONG thay doi logic phan quyen theo PHAN HE (Modules/Permissions) da co - 2 lop nay
   hoat dong song song:
     - Permissions (cu)        : co duoc VAO phan he nay khong, co duoc Them/Sua/Xoa trong do khong.
     - ChucNangPermissions (moi): trong phan he da duoc vao, co duoc THAY man hinh con (tab) cu the
                                  nay trong menu khong. Mac dinh (chua co dong nao) = duoc thay (an toan,
                                  khong lam mat quyen cua nhom da cau hinh tu truoc khi chay migration nay).
   Chay 1 lan. Idempotent - chay lai khong tao trung du lieu.
   ================================================================ */

USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    CREATE TABLE ChucNang (
        ChucNangID INT IDENTITY(1,1) PRIMARY KEY,
        ModuleCode NVARCHAR(30) NOT NULL,
        MaChucNang NVARCHAR(30) NOT NULL,     -- khop dung voi "key" tra ve tu getTabs() o frontend
        TenChucNang NVARCHAR(100) NOT NULL,
        ThuTu INT NOT NULL DEFAULT 0,
        CONSTRAINT UQ_ChucNang_Module_Ma UNIQUE (ModuleCode, MaChucNang)
    );
    PRINT 'Da tao bang ChucNang.';
END ELSE PRINT 'Bang ChucNang da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNangPermissions')
BEGIN
    CREATE TABLE ChucNangPermissions (
        GroupID INT NOT NULL REFERENCES Groups(GroupID) ON DELETE CASCADE,
        ChucNangID INT NOT NULL REFERENCES ChucNang(ChucNangID) ON DELETE CASCADE,
        CanView BIT NOT NULL DEFAULT 1,
        PRIMARY KEY (GroupID, ChucNangID)
    );
    PRINT 'Da tao bang ChucNangPermissions.';
END ELSE PRINT 'Bang ChucNangPermissions da ton tai, bo qua.';
GO

-- Seed danh muc chuc nang (khop dung key/label trong getTabs() cua tung module.*.js frontend).
-- Dung MERGE de idempotent - chay lai nhieu lan khong tao trung, khong xoa/doi ThuTu cua dong da co.
-- (Phase 4 patch: bo sung 2 dong QLSX 'ralenh'/'dongiamay' bi thieu tu Phase 2 - khien 2 tab nay
--  khong the bi an/chan qua man hinh Ma tran phan quyen du middleware requireChucNang da co san.)
MERGE ChucNang AS t
USING (VALUES
    ('DANHMUC','bophan',N'Bộ phận',1),
    ('DANHMUC','loaivai',N'Loại vải',2),
    ('DANHMUC','mausac',N'Màu sắc',3),
    ('DANHMUC','vai',N'Danh mục vải (mã vải)',4),
    ('DANHMUC','phulieu',N'Phụ liệu',5),
    ('DANHMUC','nhagiacong',N'Nhà gia công / In thêu',6),
    ('DANHMUC','nhacungcap',N'Nhà cung cấp',7),
    ('DANHMUC','khachhang',N'Khách hàng',8),
    ('DANHMUC','thekhodanhmuc',N'Danh mục thẻ kho',9),
    ('DANHMUC','congdoan',N'Công đoạn sản xuất',10),
    ('DANHMUC','donvitinh',N'Đơn vị tính',11),
    ('DANHMUC','congdoanmay',N'Công đoạn may',12),
    ('DANHMUC','nhanvien',N'Nhân viên',13),
    ('DANHMUC','cauhinh',N'Cấu hình hệ thống',14),
    ('USERS','users',N'Tài khoản',1),
    ('USERS','groups',N'Nhóm quyền',2),
    ('USERS','perm',N'Ma trận phân quyền',3),
    ('QLSX','dashboard',N'Dashboard',1),
    ('QLSX','ralenh',N'Ra lệnh sản xuất',2),
    ('QLSX','orders',N'Danh sách đơn hàng',3),
    ('QLSX','dongiamay',N'Đơn giá công đoạn may',4),
    ('KHOVAI','dashboard',N'Tồn kho',1),
    ('KHOVAI','rolls',N'Tồn theo cây',2),
    ('KHOVAI','nhap',N'Nhập kho',3),
    ('KHOVAI','xuat',N'Xuất kho',4),
    ('KHOVAI','dinhmuc',N'Định mức & Hao hụt',5),
    ('KHOVAI','kiemke',N'Kiểm kê',6),
    ('KHOVAI','tem',N'In tem theo ngày nhập',7),
    ('KHOHANG','items',N'Thẻ kho / Tồn kho',1),
    ('KHOHANG','orders',N'Đơn khách đặt hàng',2),
    ('PHUKIEN','phieunhap',N'Phiếu Nhập',1),
    ('PHUKIEN','phieuxuat',N'Phiếu Xuất',2),
    ('PHUKIEN','thekho',N'Thẻ kho / Tồn kho',3),
    ('PHUKIEN','danhmuc',N'Danh mục phụ kiện',4),
    ('PHUKIEN','loai',N'Loại phụ kiện',5)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO
PRINT 'Da seed danh muc ChucNang (idempotent).';
GO


--------------------------------------------------------------------------------------------------
/* [  6/178]  migration_v5_qlsx.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [6/178] migration_v5_qlsx.sql';
GO

/* ================================================================
   MIGRATION v5.0 — PHASE 2: Quan ly san xuat (Ra lenh san xuat, dinh gia cong doan may,
   giao vai san xuat tam, chi tiet cat theo cay, nha gia cong branching).
   Additive - KHONG xoa/doi cot cu. Idempotent (dung IF NOT EXISTS / MERGE) - chay lai an toan.
   Chay SAU migration_v4.sql va migration_v5_chucnang.sql.
   ================================================================ */

USE QLNoiBo;
GO

/* ---- 1. Bo sung truong cho "Ra lenh san xuat" (tach rieng khoi "Them don hang" cu) ---- */
IF COL_LENGTH('DonHangSanXuat', 'MaSanPham') IS NULL
    ALTER TABLE DonHangSanXuat ADD MaSanPham NVARCHAR(50) NULL;
GO
IF COL_LENGTH('DonHangSanXuat', 'Size') IS NULL
    ALTER TABLE DonHangSanXuat ADD Size NVARCHAR(50) NULL;
GO
IF COL_LENGTH('DonHangSanXuat', 'ThietKeVien') IS NULL
    ALTER TABLE DonHangSanXuat ADD ThietKeVien NVARCHAR(100) NULL;
GO
IF COL_LENGTH('DonHangSanXuat', 'KyThuatRap') IS NULL
    ALTER TABLE DonHangSanXuat ADD KyThuatRap NVARCHAR(100) NULL;
GO
IF COL_LENGTH('DonHangSanXuat', 'DongHinhIn') IS NULL
    ALTER TABLE DonHangSanXuat ADD DongHinhIn NVARCHAR(255) NULL;
GO
IF COL_LENGTH('DonHangSanXuat', 'GhiChuLenh') IS NULL
    ALTER TABLE DonHangSanXuat ADD GhiChuLenh NVARCHAR(500) NULL;
GO

/* ---- 2. Mau phoi nam TRONG mau chinh (thay vi 2 dong roi nhau nhu truoc) ----
   Voi dong Kieu = 'Phoi', MauChinhLienKetID tro ve dong Kieu = 'Chinh' cung DonHangID.
   Dong Kieu = 'Chinh' luon co MauChinhLienKetID = NULL. */
IF COL_LENGTH('DonHangChiTietVai', 'MauChinhLienKetID') IS NULL
    ALTER TABLE DonHangChiTietVai ADD MauChinhLienKetID INT NULL FOREIGN KEY REFERENCES DonHangChiTietVai(ID);
GO

/* ---- 3. Phu kien can dung cho don hang (chi dinh NPL khi Ra lenh san xuat) ----
   Day la BAN GHI CHI DINH/KE HOACH (chua tru kho) - khac voi PhieuPhuKien (giao dich xuat kho thuc te). */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DonHangChiTietPhuKien')
BEGIN
    CREATE TABLE DonHangChiTietPhuKien (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID   INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        PhuKienID   INT NOT NULL FOREIGN KEY REFERENCES DanhMucPhuKien(PhuKienID),
        SoLuong     DECIMAL(14,2) NOT NULL DEFAULT 0,
        DonVi       NVARCHAR(30) NULL,
        GhiChu      NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang DonHangChiTietPhuKien.';
END ELSE PRINT 'Bang DonHangChiTietPhuKien da ton tai, bo qua.';
GO

/* ---- 4. Ma cong doan (may) chi tiet hon: bo sung Ma cong doan + Bo phan (1 kim/vat so/tu danh) ---- */
IF COL_LENGTH('CongDoanMay', 'MaCongDoan') IS NULL
    ALTER TABLE CongDoanMay ADD MaCongDoan NVARCHAR(30) NULL;
GO
IF COL_LENGTH('CongDoanMay', 'BoPhanMay') IS NULL
    ALTER TABLE CongDoanMay ADD BoPhanMay NVARCHAR(50) NULL;
GO

/* ---- 5. Don gia cong doan may (dung tinh luong cong nhan sau nay) ---- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DonGiaCongDoanMay')
BEGIN
    CREATE TABLE DonGiaCongDoanMay (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        CongDoanMayID  INT NOT NULL UNIQUE FOREIGN KEY REFERENCES CongDoanMay(CongDoanMayID) ON DELETE CASCADE,
        DonGia         DECIMAL(14,2) NOT NULL DEFAULT 0,
        HeSo           DECIMAL(10,4) NOT NULL DEFAULT 1,
        UpdatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang DonGiaCongDoanMay.';
END ELSE PRINT 'Bang DonGiaCongDoanMay da ton tai, bo qua.';
GO

/* ---- 6. Giao vai san xuat TAM (chua tru The kho vai - chi la du kien cap cho don hang) ----
   Kho vai (phan he Kho vai) van la noi TRU KHO THUC (PhieuXuatVai) - xem migration Phase 3.
   Bang nay dung de: (a) QLSX chon truoc cac cay se cap cho don hang; (b) cong doan Cat lay danh
   sach cay nay de ghi SL lop/he so quy doi theo tung cay; (c) Phase 3: Kho vai xuat kho gan don
   hang se chi cho chon trong danh sach cay da "giao tam" o day. */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'GiaoVaiSanXuat')
BEGIN
    CREATE TABLE GiaoVaiSanXuat (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID   INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        CayID       INT NOT NULL FOREIGN KEY REFERENCES VaiCay(CayID),
        KGGiao      DECIMAL(10,2) NOT NULL DEFAULT 0,
        NgayGiao    DATE NOT NULL,
        GhiChu      NVARCHAR(255) NULL,
        NguoiTaoID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang GiaoVaiSanXuat.';
END ELSE PRINT 'Bang GiaoVaiSanXuat da ton tai, bo qua.';
GO

/* ---- 7. Chi tiet cong doan Cat theo TUNG CAY vai (STT cay A/B/C, SL lop, he so quy doi) ----
   SoLuongCai tinh tu = SoLuongLop * HeSoQuyDoi. Mau cua cay lay qua VaiCay -> DanhMucVai.MauSacID,
   dung de cong don ve TienDoChiTietMau (theo mau chinh) nhu truoc - khong pha vo pipeline bao cao
   nang suat / "SL tong tu Cat" dang dung o cong doan Kho nhap (xem routes/qlsx.js). */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'TienDoCatChiTietCay')
BEGIN
    CREATE TABLE TienDoCatChiTietCay (
        ID              INT IDENTITY(1,1) PRIMARY KEY,
        TienDoID        INT NOT NULL FOREIGN KEY REFERENCES TienDoSanXuat(TienDoID) ON DELETE CASCADE,
        CayID           INT NOT NULL FOREIGN KEY REFERENCES VaiCay(CayID),
        SttCay          NVARCHAR(10) NULL,
        SoLuongLop      INT NOT NULL DEFAULT 0,
        HeSoQuyDoi      DECIMAL(10,3) NOT NULL DEFAULT 1
    );
    ALTER TABLE TienDoCatChiTietCay ADD SoLuongCai AS (SoLuongLop * HeSoQuyDoi) PERSISTED;
    PRINT 'Da tao bang TienDoCatChiTietCay.';
END ELSE PRINT 'Bang TienDoCatChiTietCay da ton tai, bo qua.';
GO

/* ---- 8. Seed ChucNang moi cho QLSX (Ra lenh san xuat / Don gia cong doan may) ----
   Idempotent - neu chua chay migration_v5_chucnang.sql thi bang ChucNang chua ton tai, bo qua an toan. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES
        ('QLSX','ralenh',N'Ra lệnh sản xuất',3),
        ('QLSX','dongiamay',N'Đơn giá công đoạn may',4)
    ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
        INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT 'Da seed ChucNang moi cho QLSX (ralenh, dongiamay).';
END ELSE PRINT 'Bang ChucNang chua ton tai (chua chay migration_v5_chucnang.sql) - bo qua buoc seed nay, khong anh huong gi.';
GO

PRINT '=== Migration v5.0 Phase 2 (QLSX) hoan tat. ===';
GO


--------------------------------------------------------------------------------------------------
/* [  7/178]  migration_v5_userperm.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [7/178] migration_v5_userperm.sql';
GO

/* ================================================================
   MIGRATION v5.0 — Phan quyen chi tiet theo TUNG USER (bo sung, KHONG thay the phan quyen theo NHOM
   da co). Yeu cau: "Phan quyen can chi tiet hon - chon tung user do va tick vao o phan quyen."

   Nguyen tac OVERRIDE (giong het tinh than cua ChucNangPermissions o migration_v5_chucnang.sql):
     - UserPermissions        : neu co dong (UserID, ModuleID) -> DUNG HAN GIA TRI cua dong nay cho
                                dung module do (bo qua hoan toan gia tri tinh tu nhom). Neu KHONG co
                                dong nao -> giu nguyen cach tinh theo nhom nhu truoc (an toan, khong
                                lam mat quyen ai ca khi vua chay migration nay xong).
     - UserChucNangPermissions: tuong tu, nhung theo tung CHUC NANG (tab con) thay vi ca phan he.
   2 bang nay la lop OVERRIDE cao nhat: User > Nhom. Xem loadUserContext.js de biet thu tu ap dung.
   Chay 1 lan. Idempotent - chay lai khong tao trung du lieu, khong xoa du lieu da co.
   ================================================================ */

USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'UserPermissions')
BEGIN
    CREATE TABLE UserPermissions (
        UserPermissionID INT IDENTITY(1,1) PRIMARY KEY,
        UserID INT NOT NULL REFERENCES Users(UserID) ON DELETE CASCADE,
        ModuleID INT NOT NULL REFERENCES Modules(ModuleID) ON DELETE CASCADE,
        CanView BIT NOT NULL DEFAULT 0,
        CanCreate BIT NOT NULL DEFAULT 0,
        CanEdit BIT NOT NULL DEFAULT 0,
        CanDelete BIT NOT NULL DEFAULT 0,
        CONSTRAINT UQ_UserPermissions_User_Module UNIQUE (UserID, ModuleID)
    );
    PRINT 'Da tao bang UserPermissions.';
END ELSE PRINT 'Bang UserPermissions da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'UserChucNangPermissions')
BEGIN
    CREATE TABLE UserChucNangPermissions (
        UserChucNangPermissionID INT IDENTITY(1,1) PRIMARY KEY,
        UserID INT NOT NULL REFERENCES Users(UserID) ON DELETE CASCADE,
        ChucNangID INT NOT NULL REFERENCES ChucNang(ChucNangID) ON DELETE CASCADE,
        CanView BIT NOT NULL DEFAULT 0,
        CONSTRAINT UQ_UserChucNangPermissions_User_ChucNang UNIQUE (UserID, ChucNangID)
    );
    PRINT 'Da tao bang UserChucNangPermissions.';
END ELSE PRINT 'Bang UserChucNangPermissions da ton tai, bo qua.';
GO

PRINT 'Hoan tat migration_v5_userperm.sql.';
GO


--------------------------------------------------------------------------------------------------
/* [  8/178]  migration_v52_qlsx.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [8/178] migration_v52_qlsx.sql';
GO

/* ================================================================
   MIGRATION v5.2 — Quan ly san xuat (dot 2): danh muc May san xuat gan vao
   Nhan vien, don gia cong doan may RIENG THEO DON HANG (chon o cong doan
   "Ky thuat"), anh theo TUNG mau chinh, 2 cong doan moi "Giao vai" / "Phu
   kien" chen vao luong Ghi tien do (truoc "Cat"), cong doan Cat bo sung
   KG/met da su dung + nhieu nhan vien trai vai (toi da 2 nguoi).
   Additive - KHONG xoa/doi cot cu. Idempotent (IF NOT EXISTS / COL_LENGTH) -
   chay lai an toan. Chay SAU migration_v5_qlsx.sql (va migration_v5_chucnang.sql
   neu co dung phan quyen theo chuc nang).
   ================================================================ */

USE QLNoiBo;
GO

/* ---- 1. Danh muc May san xuat (vd "1 kim", "Vat so") + gan vao Nhan vien ----
   Yeu cau v5.2 muc 2: "gan theo nhan vien de the hien ho ngoi may san xuat nao de tinh luong". */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'MaySanXuat')
BEGIN
    CREATE TABLE MaySanXuat (
        MaySanXuatID  INT IDENTITY(1,1) PRIMARY KEY,
        TenMay        NVARCHAR(50) NOT NULL UNIQUE,
        GhiChu        NVARCHAR(255) NULL
    );
    INSERT INTO MaySanXuat (TenMay) VALUES (N'1 kim'), (N'Vắt sổ');
    PRINT 'Da tao bang MaySanXuat + du lieu mau (1 kim, Vắt sổ).';
END ELSE PRINT 'Bang MaySanXuat da ton tai, bo qua.';
GO

IF COL_LENGTH('NhanVien', 'MaySanXuatID') IS NULL
BEGIN
    ALTER TABLE NhanVien ADD MaySanXuatID INT NULL FOREIGN KEY REFERENCES MaySanXuat(MaySanXuatID);
    PRINT 'Da them cot NhanVien.MaySanXuatID.';
END ELSE PRINT 'Cot NhanVien.MaySanXuatID da ton tai, bo qua.';
GO

/* ---- 2. Don gia cong doan may RIENG THEO DON HANG (khac DonGiaCongDoanMay - gia mac dinh toan he
   thong) - chon o cong doan "Ky thuat", dung tinh luong theo dung do phuc tap cua tung don hang. ---- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DonHangCongDoanMay')
BEGIN
    CREATE TABLE DonHangCongDoanMay (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID      INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        CongDoanMayID  INT NOT NULL FOREIGN KEY REFERENCES CongDoanMay(CongDoanMayID),
        DonGia         DECIMAL(14,2) NOT NULL DEFAULT 0,
        HeSo           DECIMAL(10,4) NOT NULL DEFAULT 1,
        CONSTRAINT UQ_DonHangCongDoanMay UNIQUE (DonHangID, CongDoanMayID)
    );
    PRINT 'Da tao bang DonHangCongDoanMay.';
END ELSE PRINT 'Bang DonHangCongDoanMay da ton tai, bo qua.';
GO

/* ---- 3. Anh theo TUNG mau CHINH trong cau truc vai (moi vai chinh 1 anh) ---- */
IF COL_LENGTH('DonHangChiTietVai', 'AnhMau') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietVai ADD AnhMau NVARCHAR(500) NULL;
    PRINT 'Da them cot DonHangChiTietVai.AnhMau.';
END ELSE PRINT 'Cot DonHangChiTietVai.AnhMau da ton tai, bo qua.';
GO

/* ---- 4. Cong doan moi: "Giao vải" va "Phụ kiện" - chen giua "Kỹ thuật" va "Cắt" ----
   Khong anh huong don hang dang chay o cong doan khac: CongDoanHienTaiID luon tro theo StageID (khong
   doi), chi ThuTu cua CAC CONG DOAN TU "Cắt" tro di duoc +2 de nhuong cho 2 cong doan moi chen vao giua. */
IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE TenCongDoan = N'Giao vải')
   AND EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE TenCongDoan = N'Cắt')
BEGIN
    DECLARE @thuTuCat INT = (SELECT ThuTu FROM CongDoanSanXuat WHERE TenCongDoan = N'Cắt');
    UPDATE CongDoanSanXuat SET ThuTu = ThuTu + 2 WHERE ThuTu >= @thuTuCat;
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu) VALUES (N'Giao vải', @thuTuCat), (N'Phụ kiện', @thuTuCat + 1);
    PRINT 'Da them cong doan "Giao vải" va "Phụ kiện" (chen truoc "Cắt").';
END ELSE PRINT 'Cong doan "Giao vải" da ton tai hoac khong tim thay "Cắt" trong CongDoanSanXuat - bo qua (kiem tra lai thu tu cong doan neu can).';
GO

/* ---- 5. Cong doan Cat: cot KG/met da su dung theo tung cay + nhieu nhan vien trai vai (toi da 2 nguoi) ---- */
IF COL_LENGTH('TienDoCatChiTietCay', 'SoKgMetSuDung') IS NULL
BEGIN
    ALTER TABLE TienDoCatChiTietCay ADD SoKgMetSuDung DECIMAL(10,2) NULL;
    PRINT 'Da them cot TienDoCatChiTietCay.SoKgMetSuDung.';
END ELSE PRINT 'Cot TienDoCatChiTietCay.SoKgMetSuDung da ton tai, bo qua.';
GO

-- TienDoSanXuat.NhanVienTraiVaiID (cot don, tu ban v4.0) VAN GIU LAI de tuong thich nguoc (luu nguoi
-- dau tien) - bang duoi day luu DAY DU danh sach (frontend gioi han toi da 2 dong).
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'TienDoTraiVai')
BEGIN
    CREATE TABLE TienDoTraiVai (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        TienDoID    INT NOT NULL FOREIGN KEY REFERENCES TienDoSanXuat(TienDoID) ON DELETE CASCADE,
        NhanVienID  INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID)
    );
    PRINT 'Da tao bang TienDoTraiVai (nhieu nhan vien trai vai / 1 lan ghi tien do).';
END ELSE PRINT 'Bang TienDoTraiVai da ton tai, bo qua.';
GO

/* ---- 6. Seed ChucNang moi (neu da chay migration_v5_chucnang.sql) ---- */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('DANHMUC','maysanxuat',N'Máy sản xuất',6)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT 'Da seed ChucNang moi (DANHMUC:maysanxuat).';
END ELSE PRINT 'Bang ChucNang chua ton tai (chua chay migration_v5_chucnang.sql) - bo qua buoc seed, khong anh huong gi.';
GO

PRINT '=== Migration v5.2 (QLSX dot 2) hoan tat. ===';
GO


--------------------------------------------------------------------------------------------------
/* [  9/178]  migration_v53.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [9/178] migration_v53.sql';
GO

/* ================================================================
   MIGRATION v5.3 — Dot refinement da phan he: phan quyen Sua/Xoa RIENG theo
   tung CHUC NANG (khong chi An/Hien nhu truoc), tach "Tao the kho moi" thanh
   1 chuc nang rieng trong KHOHANG.
   Additive - KHONG xoa/doi cot cu. Idempotent (COL_LENGTH / MERGE) - chay lai an toan.
   Chay SAU migration_v5_chucnang.sql (bang ChucNang/ChucNangPermissions phai da ton tai)
   va migration_v5_userperm.sql (bang UserChucNangPermissions phai da ton tai).
   ================================================================ */

USE QLNoiBo;
GO

/* ---- 1. Them CanEdit/CanDelete vao ChucNangPermissions (theo NHOM) ----
   Truoc day bang nay chi co CanView (An/Hien tab). Gio them 2 co Sua/Xoa RIENG
   cho tung chuc nang - vd 1 nhom co the duoc XEM tab "Xuat kho" nhung khong
   duoc SUA/XOA phieu trong do, du van co quyen Sua/Xoa o cap PHAN HE (Permissions).
   Nguyen tac AND: phai duoc ca 2 cap (Phan he VA Chuc nang) moi thuc su lam duoc.
   Mac dinh = 1 (duoc phep) de KHONG lam mat quyen cua ai dang dung truoc khi chay
   migration nay - giong dung tinh than CanView mac dinh 1 da co. */
IF COL_LENGTH('ChucNangPermissions', 'CanEdit') IS NULL
BEGIN
    ALTER TABLE ChucNangPermissions ADD CanEdit BIT NOT NULL DEFAULT 1;
    PRINT 'Da them cot ChucNangPermissions.CanEdit.';
END ELSE PRINT 'Cot ChucNangPermissions.CanEdit da ton tai, bo qua.';
GO

IF COL_LENGTH('ChucNangPermissions', 'CanDelete') IS NULL
BEGIN
    ALTER TABLE ChucNangPermissions ADD CanDelete BIT NOT NULL DEFAULT 1;
    PRINT 'Da them cot ChucNangPermissions.CanDelete.';
END ELSE PRINT 'Cot ChucNangPermissions.CanDelete da ton tai, bo qua.';
GO

/* ---- 2. Them CanEdit/CanDelete vao UserChucNangPermissions (rieng TUNG USER) ---- */
IF COL_LENGTH('UserChucNangPermissions', 'CanEdit') IS NULL
BEGIN
    ALTER TABLE UserChucNangPermissions ADD CanEdit BIT NOT NULL DEFAULT 1;
    PRINT 'Da them cot UserChucNangPermissions.CanEdit.';
END ELSE PRINT 'Cot UserChucNangPermissions.CanEdit da ton tai, bo qua.';
GO

IF COL_LENGTH('UserChucNangPermissions', 'CanDelete') IS NULL
BEGIN
    ALTER TABLE UserChucNangPermissions ADD CanDelete BIT NOT NULL DEFAULT 1;
    PRINT 'Da them cot UserChucNangPermissions.CanDelete.';
END ELSE PRINT 'Cot UserChucNangPermissions.CanDelete da ton tai, bo qua.';
GO

/* ---- 3. Chuc nang moi: "Tao the kho moi" tach rieng khoi list "The kho hang hoa" ---- */
MERGE ChucNang AS t
USING (VALUES
    ('KHOHANG','taomoi',N'Tạo thẻ kho mới',3)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO
PRINT 'Da seed chuc nang KHOHANG:taomoi (idempotent).';
GO


--------------------------------------------------------------------------------------------------
/* [ 10/178]  migration_v54.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [10/178] migration_v54.sql';
GO

/* ================================================================
   MIGRATION v5.4 — Danh muc "Loai hang" (nhom san pham, vd Quan be trai/gai)
   cho The kho hang hoa; tach doc lap voi cot TheKhoHangHoa.LoaiHang da co tu
   truoc (NhaSanXuat/DatNgoai - phan biet NGUON hang, khong phai NHOM san pham).
   Additive - KHONG xoa/doi cot cu. Idempotent - chay lai an toan, khong mat du lieu.
   ================================================================ */

USE QLNoiBo;
GO

/* ---- 1. Danh muc Nhom san pham (vd: Quan be trai, Quan be gai, Ao thun...) ----
   LUU Y DAT TEN: yeu cau goi la "Loai hang" nhung TheKhoHangHoa.LoaiHang da dung cho
   2 gia tri NhaSanXuat/DatNgoai (phan biet NGUON goc: tu san xuat hay dat mua ngoai).
   De tranh trung ten cot/bang gay nham lan khi doc code sau nay, dat ten BANG/COT noi
   bo la "NhomSanPham" - giao dien nguoi dung van hien dung nhan "Loai hang" nhu yeu cau. */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DanhMucNhomSanPham')
BEGIN
    CREATE TABLE DanhMucNhomSanPham (
        NhomSanPhamID  INT IDENTITY(1,1) PRIMARY KEY,
        TenNhom        NVARCHAR(100) NOT NULL UNIQUE
    );
    PRINT 'Da tao bang DanhMucNhomSanPham.';
END ELSE PRINT 'Bang DanhMucNhomSanPham da ton tai, bo qua.';
GO

/* ---- 2. Gan Nhom san pham (tuy chon) cho tung the kho ---- */
IF COL_LENGTH('TheKhoHangHoa', 'NhomSanPhamID') IS NULL
BEGIN
    ALTER TABLE TheKhoHangHoa ADD NhomSanPhamID INT NULL FOREIGN KEY REFERENCES DanhMucNhomSanPham(NhomSanPhamID);
    PRINT 'Da them cot TheKhoHangHoa.NhomSanPhamID.';
END ELSE PRINT 'Cot TheKhoHangHoa.NhomSanPhamID da ton tai, bo qua.';
GO

/* ---- 3. Cap nhat view vw_TonKhoHangHoa: them TenNhom (dung cho loc Catalogue + hien thi Kho hang) ----
   CREATE OR ALTER de idempotent - chay lai nhieu lan an toan, khong mat du lieu (view khong luu du lieu). */
CREATE OR ALTER VIEW vw_TonKhoHangHoa AS
SELECT
    h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien, tk.TenTheKho,
    h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH,
    h.NhomSanPhamID, nsp.TenNhom,
    ISNULL(SUM(ct.SoCatCai), 0) AS TongSoCat,
    ISNULL(SUM(ct.NhapCai), 0) AS TongNhap,
    ISNULL(SUM(ct.XuatCai), 0) AS TongXuat,
    ISNULL(SUM(ct.NhapCai - ct.XuatCai), 0) AS TongTon
FROM TheKhoHangHoa h
LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
LEFT JOIN DanhMucNhomSanPham nsp ON nsp.NhomSanPhamID = h.NhomSanPhamID
LEFT JOIN TheKhoChiTietMau ct ON ct.MaHangID = h.MaHangID
LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID
GROUP BY h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien, tk.TenTheKho,
         h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH, h.NhomSanPhamID, nsp.TenNhom;
GO
PRINT 'Da cap nhat view vw_TonKhoHangHoa (them TenNhom).';
GO

/* ---- 4. Khop mau in mau_phieu.docx: cac phieu Nhap co dong "Ngay hoa don" rieng (nhap tay,
   khac Ngay nhap/Ngay cua phieu) - bo sung cho ca Nhap kho vai va Nhap kho phu kien. Additive,
   NULL duoc, khong anh huong du lieu cu (cac phieu da tao truoc se co gia tri NULL). ---- */
IF COL_LENGTH('PhieuNhapVai', 'NgayHoaDon') IS NULL
BEGIN
    ALTER TABLE PhieuNhapVai ADD NgayHoaDon DATE NULL;
    PRINT 'Da them cot PhieuNhapVai.NgayHoaDon.';
END ELSE PRINT 'Cot PhieuNhapVai.NgayHoaDon da ton tai, bo qua.';
GO

IF COL_LENGTH('PhieuPhuKien', 'NgayHoaDon') IS NULL
BEGIN
    ALTER TABLE PhieuPhuKien ADD NgayHoaDon DATE NULL;
    PRINT 'Da them cot PhieuPhuKien.NgayHoaDon.';
END ELSE PRINT 'Cot PhieuPhuKien.NgayHoaDon da ton tai, bo qua.';
GO

/* ---- 5. Khop mau in: Phieu Nhap kho phu kien co cot "Don gia" tren tung dong (mau_phieu.docx) -
   dat o PhieuPhuKienChiTiet (theo dung dong, gia co the khac nhau giua cac lan nhap - giong cach
   VaiCay.DonGiaNhap luu theo tung cay thay vi mot gia co dinh tren DanhMucVai). ---- */
IF COL_LENGTH('PhieuPhuKienChiTiet', 'DonGia') IS NULL
BEGIN
    ALTER TABLE PhieuPhuKienChiTiet ADD DonGia DECIMAL(14,2) NULL;
    PRINT 'Da them cot PhieuPhuKienChiTiet.DonGia.';
END ELSE PRINT 'Cot PhieuPhuKienChiTiet.DonGia da ton tai, bo qua.';
GO
PRINT 'Hoan tat migration v5.4.';
GO


--------------------------------------------------------------------------------------------------
/* [ 11/178]  migration_v55.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [11/178] migration_v55.sql';
GO

/* ================================================================
   MIGRATION v5.5 — QLSX: anh "Hinh in", don gia gia cong ngoai chon
   ngay o cong doan Ky thuat. Additive - KHONG xoa/doi cot cu. Idempotent -
   chay lai an toan, khong mat du lieu. Khong dung migration rieng cho
   Dashboard/In phieu/Giao viec noi bo (PhanCongMay) - cac thay doi do
   dung lai dung bang/cot da co (xem HUONG_DAN_CAI_DAT.md muc v5.5).
   ================================================================ */

USE QLNoiBo;
GO

/* ---- 1. "Hinh in" gio co THEM anh tai len (giu nguyen cot chu DongHinhIn da co tu v5.0 - yeu
   cau la "THEM chuc nang tai anh len", khong phai thay the dong chu mo ta) ---- */
IF COL_LENGTH('DonHangSanXuat', 'AnhHinhIn') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD AnhHinhIn NVARCHAR(500) NULL;
    PRINT 'Da them cot DonHangSanXuat.AnhHinhIn.';
END ELSE PRINT 'Cot DonHangSanXuat.AnhHinhIn da ton tai, bo qua.';
GO

/* ---- 2. Don gia gia cong NGOAI (khi giao cho 1 nha gia cong KHAC "Nha Lam"), chon/nhap ngay o
   cong doan "Ky thuat" trong Ghi tien do - dat CUNG cap voi NhaGiaCongID (da co tu truoc, cot don
   nay o muc DON HANG, khong phai theo tung cong doan may nhu DonHangCongDoanMay, vi gia cong ngoai
   thuong tra theo 1 don gia/don hang chu khong tach tung cong doan may noi bo). Chua dung o dau -
   se phuc vu phan he tinh luong/thanh toan nha gia cong lam sau, hien tai chi luu de xem lai. ---- */
IF COL_LENGTH('DonHangSanXuat', 'DonGiaGiaCongNgoai') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD DonGiaGiaCongNgoai DECIMAL(14,2) NULL;
    PRINT 'Da them cot DonHangSanXuat.DonGiaGiaCongNgoai.';
END ELSE PRINT 'Cot DonHangSanXuat.DonGiaGiaCongNgoai da ton tai, bo qua.';
GO

PRINT 'Hoan tat migration v5.5.';
GO


--------------------------------------------------------------------------------------------------
/* [ 12/178]  migration_v56.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [12/178] migration_v56.sql';
GO

/* ================================================================
   MIGRATION v5.6 — QLSX: mau khong con bat buoc o Giao viec may (PhanCongMay.
   MauSacID -> NULL-able), tach chuc nang "Ghi nhan tien do" rieng khoi "Xem/
   Sua lenh san xuat" (yeu cau v5.6 phan phan quyen); Kho vai: Ton kho tong hop
   bo sung dem cay theo trang thai (view vw_TonKhoVai). Additive - KHONG xoa
   bang/cot cu. Idempotent - chay lai an toan, khong mat du lieu.
   ================================================================ */

USE QLNoiBo;
GO

/* ---- 1. PhanCongMay.MauSacID -> cho phep NULL (yeu cau v5.6 "không cần chọn mầu" o cong doan May) -
   SL cat theo mau da hien san (mauQtyRowsHtml, tu du lieu TienDoChiTietMau) de doi chieu, khong can bat
   nguoi dung chon lai mau moi lan giao viec. FK toi MauSac van giu nguyen (NULL van hop le voi FK). ---- */
IF EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'PhanCongMay' AND COLUMN_NAME = 'MauSacID' AND IS_NULLABLE = 'NO'
)
BEGIN
    ALTER TABLE PhanCongMay ALTER COLUMN MauSacID INT NULL;
    PRINT 'Da doi PhanCongMay.MauSacID sang cho phep NULL.';
END ELSE PRINT 'PhanCongMay.MauSacID da cho phep NULL (hoac khong ton tai), bo qua.';
GO

/* ---- 2. Cap nhat view vw_TonKhoVai: them 3 cot dem cay theo TUNG trang thai (Nguyen cay/Cay le/Het) -
   dung cho drilldown "kích vào trạng thái" o tab Ton kho TONG HOP (yeu cau v5.6 - truoc day drilldown
   nay CHI co o tab "Tồn theo cây", vi tab tong hop gop nhieu cay/nhieu trang thai chung 1 dong theo Ma
   vai, khong co san 1 cot Trang thai don le de bam vao). CREATE OR ALTER de idempotent - view khong
   luu du lieu nen chay lai an toan. */
CREATE OR ALTER VIEW vw_TonKhoVai AS
SELECT
    v.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau,
    v.KhoVai, v.GSM, v.ViTriKho, v.TonToiThieuKG,
    ISNULL(SUM(c.KGNhap), 0) AS TongKGNhap,
    ISNULL(SUM(x.KGXuatTong), 0) AS TongKGXuat,
    ISNULL(SUM(c.KGNhap), 0) - ISNULL(SUM(x.KGXuatTong), 0) AS TonKG,
    COUNT(DISTINCT c.CayID) AS TongCayNhap,
    SUM(CASE WHEN c.TrangThai <> N'Hết' THEN 1 ELSE 0 END) AS CayConTon,
    SUM(CASE WHEN c.TrangThai = N'Nguyên cây' THEN 1 ELSE 0 END) AS SoCayNguyenCay,
    SUM(CASE WHEN c.TrangThai = N'Cây lẻ' THEN 1 ELSE 0 END) AS SoCayLe,
    SUM(CASE WHEN c.TrangThai = N'Hết' THEN 1 ELSE 0 END) AS SoCayHet
FROM DanhMucVai v
LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
LEFT JOIN VaiCay c ON c.VaiID = v.VaiID
LEFT JOIN (
    SELECT CayID, SUM(KGXuat) AS KGXuatTong FROM PhieuXuatVaiChiTiet GROUP BY CayID
) x ON x.CayID = c.CayID
GROUP BY v.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau, v.KhoVai, v.GSM, v.ViTriKho, v.TonToiThieuKG;
GO
PRINT 'Da cap nhat view vw_TonKhoVai (them SoCayNguyenCay/SoCayLe/SoCayHet).';
GO

/* ---- 3. Chuc nang moi QLSX.'tiendo' ("Ghi nhận tiến độ") - tach rieng khoi QLSX.'orders' ("Xem/Sửa
   lệnh sản xuất") - yeu cau v5.6 "nếu cho user sửa thì sửa được cả lệnh sản xuất... thêm chi tiết là
   được ghi nhận tiến độ, xem sửa lệnh sản xuất". Truoc day 1 chuc nang 'orders' duy nhat gate CA hai
   viec (sua thong tin lenh VA ghi nhan tien do/giao vai/phu kien/giao viec may/vendor/forcestage), nen
   khong the giao rieng "chi ghi tien do, khong sua duoc lenh" cho 1 nhom/user. Xem backend qlsx.js:
   cac route lien quan da doi sang requireChucNang('QLSX','tiendo'), CHI con GET/PUT/DELETE lenh + in
   phieu la con dung 'orders'. */
IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = 'QLSX' AND MaChucNang = 'tiendo')
BEGIN
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    SELECT 'QLSX', 'tiendo', N'Ghi nhận tiến độ', ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = 'QLSX';
    PRINT 'Da them chuc nang QLSX.tiendo (Ghi nhan tien do).';
END ELSE PRINT 'Chuc nang QLSX.tiendo da ton tai, bo qua.';
GO

/* ---- 4. Sao chep quyen HIEN CO cua 'orders' sang 'tiendo' cho TUNG NHOM (ChucNangPermissions) - giu
   nguyen hanh vi cho MOI nguoi dung ngay sau khi nang cap (ai dang sua/ghi tien do duoc thi van tiep
   tuc lam duoc ca 2 cho toi khi Admin chu dong vao "Ma trận phân quyền" tach rieng ra). Chi copy neu
   nhom do CHUA co dong rieng cho 'tiendo' (idempotent - chay lai khong ghi de tuy chinh da lam sau nay). */
INSERT INTO ChucNangPermissions (GroupID, ChucNangID, CanView, CanEdit, CanDelete)
SELECT gcp.GroupID, cnMoi.ChucNangID, gcp.CanView, gcp.CanEdit, gcp.CanDelete
FROM ChucNangPermissions gcp
JOIN ChucNang cnCu ON cnCu.ChucNangID = gcp.ChucNangID AND cnCu.ModuleCode = 'QLSX' AND cnCu.MaChucNang = 'orders'
JOIN ChucNang cnMoi ON cnMoi.ModuleCode = 'QLSX' AND cnMoi.MaChucNang = 'tiendo'
WHERE NOT EXISTS (
    SELECT 1 FROM ChucNangPermissions x WHERE x.GroupID = gcp.GroupID AND x.ChucNangID = cnMoi.ChucNangID
);
PRINT 'Da sao chep quyen theo NHOM tu QLSX.orders sang QLSX.tiendo (neu chua co).';
GO

/* ---- 5. Sao chep quyen ghi de RIENG TUNG USER (UserChucNangPermissions) - cung nguyen tac nhu muc 4,
   ap dung cho cac user co ghi de rieng (khac voi quyen mac dinh cua nhom). ---- */
INSERT INTO UserChucNangPermissions (UserID, ChucNangID, CanView, CanEdit, CanDelete)
SELECT ucp.UserID, cnMoi.ChucNangID, ucp.CanView, ucp.CanEdit, ucp.CanDelete
FROM UserChucNangPermissions ucp
JOIN ChucNang cnCu ON cnCu.ChucNangID = ucp.ChucNangID AND cnCu.ModuleCode = 'QLSX' AND cnCu.MaChucNang = 'orders'
JOIN ChucNang cnMoi ON cnMoi.ModuleCode = 'QLSX' AND cnMoi.MaChucNang = 'tiendo'
WHERE NOT EXISTS (
    SELECT 1 FROM UserChucNangPermissions x WHERE x.UserID = ucp.UserID AND x.ChucNangID = cnMoi.ChucNangID
);
PRINT 'Da sao chep quyen ghi de RIENG USER tu QLSX.orders sang QLSX.tiendo (neu chua co).';
GO

PRINT 'Hoan tat migration v5.6.';
GO


--------------------------------------------------------------------------------------------------
/* [ 13/178]  migration_v57.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [13/178] migration_v57.sql';
GO

/* ================================================================
   MIGRATION v5.7 — QLSX: them "Ma cong doan" cho danh muc Cong doan
   san xuat (Cat/May/Ky thuat...), luu VET SU KIEN don vi tinh da chon
   luc "Kho nhap" va ten nha gia cong TAI THOI DIEM ghi nhan "May" (de
   hien thi day du hon o Lich su cap nhat tien do / phieu in). Additive
   - KHONG xoa bang/cot cu, chi ALTER TABLE ADD cot moi NULL-able.
   Idempotent - chay lai an toan, khong mat du lieu.
   ================================================================ */

USE QLNoiBo;
GO

/* ---- 1. CongDoanSanXuat.MaCongDoan - yeu cau v5.7 "Danh mục Công đoạn sản xuất – thêm mã công đoạn,
   để công đoạn Ghi nhận tiến độ liên kết theo mã, không bị đứt khi đổi tên công đoạn". Chi them COT,
   KHONG doi cac cho dang so sanh truc tiep theo TenCongDoan trong code (qlsx.js) sang so sanh theo
   StageID/MaCongDoan - pham vi v5.7 dung o muc "them truong + hien thi trong danh muc" (xem
   HUONG_DAN_CAI_DAT.md - phan quyet dinh v5.7 - de biet ly do khong lam full refactor ngay). Cung
   pattern da dung cho CongDoanMay.MaCongDoan (migration_v5_qlsx.sql). */
IF COL_LENGTH('CongDoanSanXuat', 'MaCongDoan') IS NULL
    ALTER TABLE CongDoanSanXuat ADD MaCongDoan NVARCHAR(30) NULL;
GO

/* ---- 2. TienDoChiTietMau.DonViDaChon - yeu cau v5.7 "Lịch sử cập nhật tiến độ - Kho nhập hiển thị đơn
   vị tính". Truoc day don vi chon o cong doan "Kho nhap" (Cai/Ri) CHI dung TAM THOI de tinh delta cho
   The kho hang hoa (xem POST /orders/:maDH/tiendo) roi bi bo, khong luu lai lam ban ghi lich su - day
   la CHUA co du lieu de hien (khac loi hien thi/truy van don thuan), can them cot moi. Chi ap dung cho
   dong Kho nhap tu sau khi nang cap; du lieu Kho nhap TRUOC do se hien trong (khong bia them lich su
   khong co that). */
IF COL_LENGTH('TienDoChiTietMau', 'DonViDaChon') IS NULL
    ALTER TABLE TienDoChiTietMau ADD DonViDaChon NVARCHAR(30) NULL;
GO

/* ---- 3. TienDoSanXuat.TenNhaGiaCongTaiThoiDiem - yeu cau v5.7 "Lịch sử cập nhật tiến độ - May hiển thị
   tên nhà gia công". NhaGiaCongID tren DonHangSanXuat la 1 GIA TRI DUY NHAT bi GHI DE moi lan doi (xem
   openVendorForm/POST .../tiendo nhanh "Ky thuat"), khong co lich su rieng theo tung lan cap nhat "May".
   Chup lai (snapshot) ten nha gia cong HIEN TAI ngay luc ghi nhan tien do "May" vao cot moi nay - CHINH
   XAC cho tung lan ghi nhan tu sau khi nang cap, khong hoi to lai duoc cho du lieu "May" da co TRUOC do
   (se hien trong - phieu in van con hien 1 dong "Nha gia cong hien tai" rieng ngoai bang lich su, xem
   openPrint() trong module.qlsx.js, nen thong tin khong bi mat hoan toan). */
IF COL_LENGTH('TienDoSanXuat', 'TenNhaGiaCongTaiThoiDiem') IS NULL
    ALTER TABLE TienDoSanXuat ADD TenNhaGiaCongTaiThoiDiem NVARCHAR(200) NULL;
GO

PRINT 'Hoan tat migration v5.7.';
GO


--------------------------------------------------------------------------------------------------
/* [ 14/178]  migration_v58.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [14/178] migration_v58.sql';
GO

/* MIGRATION v5.8 — QLSX: them NhaGiaCong.LaNoiBo (BIT) de xac dinh CHINH XAC dong "Nha Lam" trong danh
   muc Nha gia cong, thay cho so sanh CHUOI TenNha = N'Nhà Làm' mong manh (doi ten/thua khoang trang o
   Danh muc se lam sai logic bo qua cong doan May / hien khoi "Giao viec noi bo"). Additive, idempotent -
   an toan chay lai nhieu lan va khong anh huong du lieu hien co. */
USE QLNoiBo;
GO

IF COL_LENGTH('NhaGiaCong', 'LaNoiBo') IS NULL
BEGIN
    ALTER TABLE NhaGiaCong ADD LaNoiBo BIT NOT NULL DEFAULT 0;
END
GO

-- Danh dau dong "Nha Lam" hien co (seed tu schema.sql) la LaNoiBo = 1. Idempotent: chi set lai neu
-- dang la 0, khong gay loi/thay doi gi neu chay lai lan nua.
UPDATE NhaGiaCong SET LaNoiBo = 1 WHERE TenNha = N'Nhà Làm' AND LaNoiBo = 0;
GO

PRINT 'Hoan tat migration v5.8.';
GO


--------------------------------------------------------------------------------------------------
/* [ 15/178]  migration_v59.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [15/178] migration_v59.sql';
GO

/* ================================================================
   migration_v59.sql - Nang cap tu v5.8 len v5.9

   Yeu cau: "Mã công đoạn" cho Công đoạn sản xuất — mở rộng thành sửa lại
   TOÀN BỘ các chỗ trong qlsx.js (và các file liên quan) đang so sánh trực
   tiếp theo TÊN công đoạn (renderStageFields, hằng số TEN_CONG_DOAN_MAY,
   các câu lệnh WHERE TenCongDoan=N'...') sang so sánh theo mã/StageID.

   v5.7 da them cot CongDoanSanXuat.MaCongDoan nhung CHI dung de hien
   thi/tra cuu trong Danh muc - chua khoa, chua duoc code dung cho logic
   that su (van con nguyen rui ro: doi TEN cong doan trong Danh muc lam
   gian doan luong Ghi nhan tien do, bao cao nang suat, phan quyen theo
   cong doan...).

   Dot nay (code da doi xong o backend/frontend, xem HUONG_DAN_CAI_DAT.md
   Buoc 2.13):
   1. Them CongDoanSanXuat.LaHeThong (BIT) - danh dau 8 cong doan HE THONG
      goc (Ky thuat/Giao vai/Phu kien/Cat/May/Hoan thien/Kho nhap/Dong goi).
      Cot nay la CHOT AN TOAN: neu MaCongDoan van tu do sua duoc nhu
      TenCongDoan truoc day thi coi nhu chi CHUYEN fragility sang cho khac,
      khong that su fix duoc gi - LaHeThong=1 se bi backend (xem
      backend/routes/danhmuc.js, PUT/DELETE /congdoan/:id) CHAN sua/xoa
      MaCongDoan cua chinh dong do.
   2. Backfill MaCongDoan canonical (KT/GV/PK/CAT/MAY/HT/KN/DG) + LaHeThong=1
      cho 8 cong doan he thong, khop theo TenCongDoan HIEN TAI. Neu 1 trong
      8 ten nay da bi doi TRUOC khi chay migration nay (vd ai do da sua
      "Cắt" thanh ten khac o ban v5.8 tro ve truoc), script se KHONG khop
      duoc dong do va se PRINT canh bao - can tu gan MaCongDoan/LaHeThong
      thu cong qua SSMS cho dung dong tuong ung (xem Buoc 2.13).
   3. Filtered unique index tren MaCongDoan (cho phep nhieu dong NULL - cac
      cong doan tuy chinh nguoi dung tu them sau nay chua chac co ma - nhung
      khong cho 2 dong CUNG 1 ma khac NULL, tranh nham lan).

   LUU Y PHAM VI: day la bang CongDoanSanXuat (cac CONG DOAN SAN XUAT /
   STAGE - Ky thuat, Cat, May...), KHAC voi bang CongDoanMay (danh muc CAC
   THAO TAC MAY - vd "Ráp cổ", "Vắt sổ" - da dung CongDoanMayID lam FK moi
   noi tu truoc, khong can sua gi them o dot nay).
   ================================================================ */

IF COL_LENGTH('CongDoanSanXuat', 'LaHeThong') IS NULL
BEGIN
    ALTER TABLE CongDoanSanXuat ADD LaHeThong BIT NOT NULL DEFAULT 0;
    PRINT 'Da them cot CongDoanSanXuat.LaHeThong.';
END ELSE PRINT 'Cot CongDoanSanXuat.LaHeThong da ton tai, bo qua.';
GO

-- Backfill ma cong doan canonical + khoa (LaHeThong=1) cho 8 cong doan he thong,
-- khop theo TEN HIEN TAI (dung nguyen ban tu schema.sql + migration_v52_qlsx.sql).
-- An toan chay lai nhieu lan (cung dieu kien, cung gia tri gan lai).
UPDATE CongDoanSanXuat SET MaCongDoan = 'KT',  LaHeThong = 1 WHERE TenCongDoan = N'Kỹ thuật';
UPDATE CongDoanSanXuat SET MaCongDoan = 'GV',  LaHeThong = 1 WHERE TenCongDoan = N'Giao vải';
UPDATE CongDoanSanXuat SET MaCongDoan = 'PK',  LaHeThong = 1 WHERE TenCongDoan = N'Phụ kiện';
UPDATE CongDoanSanXuat SET MaCongDoan = 'CAT', LaHeThong = 1 WHERE TenCongDoan = N'Cắt';
UPDATE CongDoanSanXuat SET MaCongDoan = 'MAY', LaHeThong = 1 WHERE TenCongDoan = N'May';
UPDATE CongDoanSanXuat SET MaCongDoan = 'HT',  LaHeThong = 1 WHERE TenCongDoan = N'Hoàn thiện';
UPDATE CongDoanSanXuat SET MaCongDoan = 'KN',  LaHeThong = 1 WHERE TenCongDoan = N'Kho nhập';
UPDATE CongDoanSanXuat SET MaCongDoan = 'DG',  LaHeThong = 1 WHERE TenCongDoan = N'Đóng gói';
GO

-- Canh bao neu khong du 8 dong duoc khoa (vd 1 ten da bi doi truoc khi nang cap) - KHONG chan migration,
-- chi in canh bao de nguoi trien khai tu kiem tra lai thu cong qua SSMS truoc khi coi nhu xong.
DECLARE @locked INT = (SELECT COUNT(*) FROM CongDoanSanXuat WHERE LaHeThong = 1);
IF @locked < 8
    PRINT 'CANH BAO: chi khoa duoc ' + CAST(@locked AS NVARCHAR) + '/8 cong doan he thong - kiem tra lai TenCongDoan cua Ky thuat/Giao vai/Phu kien/Cat/May/Hoan thien/Kho nhap/Dong goi co bi doi ten truoc khi nang cap khong (xem HUONG_DAN_CAI_DAT.md Buoc 2.13) va tu gan MaCongDoan + LaHeThong=1 thu cong cho dung dong qua SSMS neu can.';
ELSE
    PRINT 'Da khoa du 8/8 cong doan he thong voi ma tuong ung (KT/GV/PK/CAT/MAY/HT/KN/DG).';
GO

-- Filtered unique index: cho phep nhieu dong MaCongDoan = NULL (cong doan tuy chinh chua gan ma),
-- nhung khong cho 2 dong CUNG 1 ma khac NULL (tranh nham lan neu sau nay ai do vo tinh dat trung ma).
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_CongDoanSanXuat_MaCongDoan')
BEGIN
    CREATE UNIQUE INDEX UQ_CongDoanSanXuat_MaCongDoan ON CongDoanSanXuat(MaCongDoan) WHERE MaCongDoan IS NOT NULL;
    PRINT 'Da them unique index UQ_CongDoanSanXuat_MaCongDoan.';
END ELSE PRINT 'Index UQ_CongDoanSanXuat_MaCongDoan da ton tai, bo qua.';
GO


--------------------------------------------------------------------------------------------------
/* [ 16/178]  migration_v513.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [16/178] migration_v513.sql';
GO

/* ================================================================
   migration_v513.sql - Nang cap tu v5.12 len v5.13

   Yeu cau (Quan ly san xuat, 1 dot lon gom nhieu muc - xem HUONG_DAN_CAI_DAT.md
   Buoc 2.18 de biet chi tiet tung muc va ly do chon giai phap):

   1.1 Ra lenh san xuat:
       - Bo "Tong so luong" nhap tay - tu tinh tu tong SL cac dong mau CHINH
         trong Cau truc vai (xem POST/PUT /orders trong qlsx.js).
       - Them "He so quy doi" (Cai/Ri) O DON HANG - dung CHUNG cho cong doan
         Cat thay vi phai nhap lai o TUNG cay vai moi lan Ghi tien do.
       - Cau truc vai: them hang "Tong cong" (SL + SL sau quy doi), them Loai
         vai/Mau moi ngay tai cho (goi lai /api/danhmuc/loaivai,mausac da co
         san), o chon go tim duoc (searchableSelectHtml da co san).

   1.2 Ghi nhan tien do:
       - Ky thuat: "Met so do"/"Kho vai so do" tu 1 bo gia tri DUY NHAT tren
         TienDoSanXuat (khong doi duoc, khong ghi chu rieng) sang NHIEU "so
         do" moi don hang (bang moi DonHangChiTietSoDo, dung CHUNG mo hinh
         voi Giao vai/Phu kien - danh sach rieng, luu ngay qua nut "Luu",
         doc lap voi lan "Gui" chinh cua form Ghi tien do).
       - Ky thuat: "Giao nha gia cong" gio co THEM 1 danh sach chi tiet
         (DonHangChiTietNhaGiaCong) cho phep nhieu nha gia cong + ghi chu -
         DAY LA BO SUNG, KHONG thay the o chon don-nha-gia-cong hien co
         (DonHangSanXuat.NhaGiaCongID) - o do van la nguon du lieu DUY NHAT
         quyet dinh co bo qua cong doan May hay khong (tinhNextStage() trong
         qlsx.js) va hien thi o Dashboard/bao cao vendor; doi thanh nhieu gia
         tri se pha vo logic dieu huong 1-doi-1 do. Xem ghi chu chi tiet
         ngay tren khai bao route /nhagiacongchitiet trong qlsx.js.
       - Cat: them lua chon "So do" (chi hien khi don hang co > 1 dong trong
         DonHangChiTietSoDo) va bo o nhap "He so" tren tung cay - gio lay
         thang tu DonHangSanXuat.HeSoQuyDoi (server tinh, khong con tin theo
         gia tri client gui).

   Bang moi: DonHangChiTietSoDo, DonHangChiTietNhaGiaCong.
   Cot moi: DonHangSanXuat.HeSoQuyDoi, TienDoSanXuat.SoDoID (FK toi dong so
   do DA DUNG cho lan Ghi tien do Cat nay - NULL cho cac cong doan khac hoac
   don hang chua khai bao so do nao).

   An toan chay lai nhieu lan (idempotent) - dung IF COL_LENGTH/OBJECT_ID
   giong cac migration truoc.
   ================================================================ */

IF COL_LENGTH('DonHangSanXuat', 'HeSoQuyDoi') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD HeSoQuyDoi DECIMAL(10,3) NOT NULL DEFAULT 1;
    PRINT 'Da them cot DonHangSanXuat.HeSoQuyDoi.';
END ELSE PRINT 'Cot DonHangSanXuat.HeSoQuyDoi da ton tai, bo qua.';
GO

IF OBJECT_ID('DonHangChiTietSoDo') IS NULL
BEGIN
    CREATE TABLE DonHangChiTietSoDo (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID    INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        MetSoDoDai   DECIMAL(10,2) NULL,
        KhoVaiSoDo   DECIMAL(10,2) NULL,
        MaRap        NVARCHAR(50) NULL,
        GhiChu       NVARCHAR(255) NULL,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang DonHangChiTietSoDo.';
END ELSE PRINT 'Bang DonHangChiTietSoDo da ton tai, bo qua.';
GO

IF COL_LENGTH('TienDoSanXuat', 'SoDoID') IS NULL
BEGIN
    ALTER TABLE TienDoSanXuat ADD SoDoID INT NULL FOREIGN KEY REFERENCES DonHangChiTietSoDo(ID);
    PRINT 'Da them cot TienDoSanXuat.SoDoID.';
END ELSE PRINT 'Cot TienDoSanXuat.SoDoID da ton tai, bo qua.';
GO

IF OBJECT_ID('DonHangChiTietNhaGiaCong') IS NULL
BEGIN
    CREATE TABLE DonHangChiTietNhaGiaCong (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID    INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        NhaGiaCongID INT NOT NULL FOREIGN KEY REFERENCES NhaGiaCong(NhaGiaCongID),
        GhiChu       NVARCHAR(255) NULL,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang DonHangChiTietNhaGiaCong.';
END ELSE PRINT 'Bang DonHangChiTietNhaGiaCong da ton tai, bo qua.';
GO

-- Backfill HeSoQuyDoi cho don hang DA CO tu truoc nang cap, tu he so Cat GAN NHAT
-- da tung nhap tay cho don do (neu da co Ghi tien do Cat) - tranh SL cai tinh sai
-- lech nếu ho quay lai Sua/xem sau nang cap. Don chua tung ghi nhan Cat -> giu
-- mac dinh 1 (DEFAULT o cau ALTER TABLE tren).
UPDATE d
SET d.HeSoQuyDoi = t.HeSo
FROM DonHangSanXuat d
CROSS APPLY (
    SELECT TOP 1 c.HeSoQuyDoi AS HeSo
    FROM TienDoCatChiTietCay c
    JOIN TienDoSanXuat td ON td.TienDoID = c.TienDoID
    WHERE td.DonHangID = d.DonHangID
    ORDER BY td.TienDoID DESC
) t
WHERE t.HeSo IS NOT NULL;
PRINT 'Da backfill HeSoQuyDoi cho don hang da co tien do Cat truoc do (neu co).';
GO


--------------------------------------------------------------------------------------------------
/* [ 17/178]  migration_v514.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [17/178] migration_v514.sql';
GO

/* ================================================================
   migration_v514.sql - Nang cap tu v5.13 len v5.14

   Yeu cau: bo sung chuc nang moi "Tai lieu ky thuat" trong phan he Quan ly
   san xuat (xem HUONG_DAN_CAI_DAT.md Buoc 2.19 de biet chi tiet tung muc va
   ly do chon giai phap), gom 4 chuc nang con:

     1. Tai lieu ky thuat chung - form nhap lieu theo mau
        tieuchuankythuatchung.docx (cac "muc" danh so, moi muc co 1 tieu de +
        nhieu dong noi dung - them duoc CA muc lan dong). Co "tai lieu mau"
        dung chung nhieu lan (LaMau=1, khong gan don hang cu the), khi tao
        tai lieu cho 1 don hang co the chon "lay tu tai lieu mau".
     2. Thong so do - form nhap lieu theo mau thongsodo.docx (bang Size x Vi
        tri do), them duoc CA dong (size) LAN cot (vi tri do moi).
     3. Chi dinh NPL - RUT RA khoi cong doan "Phu kien" trong Ghi nhan tien do
        thanh 1 man hinh doc lap - KHONG tao bang moi, dung lai NGUYEN VEN
        DonHangChiTietPhuKien + 3 route CRUD da co san
        (GET/POST/DELETE /api/qlsx/orders/:maDH/phukien, van gate theo
        chuc nang QLSX/tiendo nhu cu - xem qlsx.js, KHONG doi).
     4. Mo ta san pham - form nhap lieu theo mau motasanpham.docx (luoi cac o
        "Khoang trong" de dan/tai anh, them duoc dong lan cot), co truong
        "Chu y" tu do.

   QUYET DINH THIET KE quan trong (Chi dinh NPL, khong doi schema o day):
   Cong doan "Phu kien" (CongDoanSanXuat.MaCongDoan='PK', LaHeThong=1) VAN
   GIU NGUYEN 100% trong chuoi tien do san xuat - khong doi ThuTu, khong xoa,
   khong doi LaHeThong, khong dong toi tinhNextStage()/lich su TienDoSanXuat/
   phan quyen theo cong doan. Cai DUY NHAT thay doi la GIAO DIEN nhap lieu -
   xem module.qlsx.js (da bo renderPhuKienBox khoi renderStageFields('PK'),
   thay bang 1 dong thong bao + nut dan sang man hinh moi) va
   module.tailieukythuat.js (man hinh "Chi dinh NPL" moi, goi lai DUNG 3
   route cu). Moi noi dang doc DonHangChiTietPhuKien (Phieu xuat phu kien,
   Bao cao don hang...) khong bi anh huong vi bang/route khong doi.

   Bang moi: TaiLieuKyThuatChung(+Muc,+Dong), TaiLieuThongSoDo(+Cot,+Dong,
   +GiaTri), TaiLieuMoTaSanPham(+O). Them 1 chuc nang QLSX/tailieukythuat.

   An toan chay lai nhieu lan (idempotent) - dung IF OBJECT_ID/COL_LENGTH/
   sys.indexes giong cac migration truoc.
   ================================================================ */

-- ============ 1. TAI LIEU KY THUAT CHUNG ============
-- LaMau=1 -> "tai lieu mau" dung chung nhieu lan (DonHangID phai NULL).
-- LaMau=0 -> gan DUNG 1 don hang cu the (DonHangID bat buoc, unique loc theo
-- LaMau=0 nen 1 don hang chi co toi da 1 ban "khong phai mau").
IF OBJECT_ID('TaiLieuKyThuatChung') IS NULL
BEGIN
    CREATE TABLE TaiLieuKyThuatChung (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID    INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        LaMau        BIT NOT NULL DEFAULT 0,
        TenMau       NVARCHAR(255) NULL,
        MaHang       NVARCHAR(50) NULL,
        DienGiai     NVARCHAR(255) NULL,
        NgayCapNhat  DATE NULL,
        NguoiLapID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang TaiLieuKyThuatChung.';
END ELSE PRINT 'Bang TaiLieuKyThuatChung da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_TLKTC_DonHang')
    CREATE UNIQUE INDEX UQ_TLKTC_DonHang ON TaiLieuKyThuatChung(DonHangID) WHERE LaMau = 0;
GO

IF OBJECT_ID('TaiLieuKyThuatChungMuc') IS NULL
BEGIN
    CREATE TABLE TaiLieuKyThuatChungMuc (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        TaiLieuID INT NOT NULL FOREIGN KEY REFERENCES TaiLieuKyThuatChung(ID) ON DELETE CASCADE,
        ThuTu     INT NOT NULL DEFAULT 0,
        TieuDe    NVARCHAR(500) NULL
    );
    PRINT 'Da tao bang TaiLieuKyThuatChungMuc.';
END ELSE PRINT 'Bang TaiLieuKyThuatChungMuc da ton tai, bo qua.';
GO

IF OBJECT_ID('TaiLieuKyThuatChungDong') IS NULL
BEGIN
    CREATE TABLE TaiLieuKyThuatChungDong (
        ID      INT IDENTITY(1,1) PRIMARY KEY,
        MucID   INT NOT NULL FOREIGN KEY REFERENCES TaiLieuKyThuatChungMuc(ID) ON DELETE CASCADE,
        NoiDung NVARCHAR(MAX) NULL,
        ThuTu   INT NOT NULL DEFAULT 0
    );
    PRINT 'Da tao bang TaiLieuKyThuatChungDong.';
END ELSE PRINT 'Bang TaiLieuKyThuatChungDong da ton tai, bo qua.';
GO

-- ============ 2. THONG SO DO ============
IF OBJECT_ID('TaiLieuThongSoDo') IS NULL
BEGIN
    CREATE TABLE TaiLieuThongSoDo (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID    INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        MaHang       NVARCHAR(50) NULL,
        DienGiai     NVARCHAR(255) NULL,
        NgayCapNhat  DATE NULL,
        NguoiLapID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang TaiLieuThongSoDo.';
END ELSE PRINT 'Bang TaiLieuThongSoDo da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_TLTSD_DonHang')
    CREATE UNIQUE INDEX UQ_TLTSD_DonHang ON TaiLieuThongSoDo(DonHangID);
GO

IF OBJECT_ID('TaiLieuThongSoDoCot') IS NULL
BEGIN
    CREATE TABLE TaiLieuThongSoDoCot (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        TaiLieuID INT NOT NULL FOREIGN KEY REFERENCES TaiLieuThongSoDo(ID) ON DELETE CASCADE,
        TenCot    NVARCHAR(255) NOT NULL,
        ThuTu     INT NOT NULL DEFAULT 0
    );
    PRINT 'Da tao bang TaiLieuThongSoDoCot.';
END ELSE PRINT 'Bang TaiLieuThongSoDoCot da ton tai, bo qua.';
GO

IF OBJECT_ID('TaiLieuThongSoDoDong') IS NULL
BEGIN
    CREATE TABLE TaiLieuThongSoDoDong (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        TaiLieuID INT NOT NULL FOREIGN KEY REFERENCES TaiLieuThongSoDo(ID) ON DELETE CASCADE,
        TenDong   NVARCHAR(100) NOT NULL,
        ThuTu     INT NOT NULL DEFAULT 0
    );
    PRINT 'Da tao bang TaiLieuThongSoDoDong.';
END ELSE PRINT 'Bang TaiLieuThongSoDoDong da ton tai, bo qua.';
GO

IF OBJECT_ID('TaiLieuThongSoDoGiaTri') IS NULL
BEGIN
    CREATE TABLE TaiLieuThongSoDoGiaTri (
        ID     INT IDENTITY(1,1) PRIMARY KEY,
        DongID INT NOT NULL FOREIGN KEY REFERENCES TaiLieuThongSoDoDong(ID) ON DELETE CASCADE,
        CotID  INT NOT NULL FOREIGN KEY REFERENCES TaiLieuThongSoDoCot(ID),
        GiaTri NVARCHAR(50) NULL
    );
    PRINT 'Da tao bang TaiLieuThongSoDoGiaTri.';
END ELSE PRINT 'Bang TaiLieuThongSoDoGiaTri da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_TLTSDGT_Dong_Cot')
    CREATE UNIQUE INDEX UQ_TLTSDGT_Dong_Cot ON TaiLieuThongSoDoGiaTri(DongID, CotID);
GO

-- ============ 4. MO TA SAN PHAM ============
IF OBJECT_ID('TaiLieuMoTaSanPham') IS NULL
BEGIN
    CREATE TABLE TaiLieuMoTaSanPham (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID    INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        MaHang       NVARCHAR(50) NULL,
        DienGiai     NVARCHAR(255) NULL,
        NgayCapNhat  DATE NULL,
        NguoiLapID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        ChuY         NVARCHAR(MAX) NULL,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang TaiLieuMoTaSanPham.';
END ELSE PRINT 'Bang TaiLieuMoTaSanPham da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_TLMTSP_DonHang')
    CREATE UNIQUE INDEX UQ_TLMTSP_DonHang ON TaiLieuMoTaSanPham(DonHangID);
GO

IF OBJECT_ID('TaiLieuMoTaSanPhamO') IS NULL
BEGIN
    CREATE TABLE TaiLieuMoTaSanPhamO (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        TaiLieuID INT NOT NULL FOREIGN KEY REFERENCES TaiLieuMoTaSanPham(ID) ON DELETE CASCADE,
        Dong      INT NOT NULL DEFAULT 0,
        Cot       INT NOT NULL DEFAULT 0,
        AnhUrl    NVARCHAR(500) NULL,
        ChuThich  NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang TaiLieuMoTaSanPhamO.';
END ELSE PRINT 'Bang TaiLieuMoTaSanPhamO da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_TLMTSPO_Dong_Cot')
    CREATE UNIQUE INDEX UQ_TLMTSPO_Dong_Cot ON TaiLieuMoTaSanPhamO(TaiLieuID, Dong, Cot);
GO

-- ============ 5. CHUC NANG (phan quyen) ============
-- 1 ma chuc nang DUY NHAT cho ca 4 man hinh con (giong cach 'tiendo' gom nhieu
-- man hinh con cua Ghi nhan tien do) - rieng thao tac Luu/Xoa cua "Chi dinh
-- NPL" van tiep tuc gate theo QLSX/tiendo nhu truoc (dung lai route cu), CHI
-- rieng viec HIEN/AN muc "Chi dinh NPL" trong danh sach 4 chuc nang con la
-- theo QLSX/tailieukythuat - xem ghi chu trong module.tailieukythuat.js.
IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = 'QLSX' AND MaChucNang = 'tailieukythuat')
BEGIN
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    SELECT 'QLSX', 'tailieukythuat', N'Tài liệu kỹ thuật', ISNULL(MAX(ThuTu), 0) + 1
    FROM ChucNang WHERE ModuleCode = 'QLSX';
    PRINT 'Da them chuc nang QLSX/tailieukythuat.';
END ELSE PRINT 'Chuc nang QLSX/tailieukythuat da ton tai, bo qua.';
GO


--------------------------------------------------------------------------------------------------
/* [ 18/178]  migration_v516.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [18/178] migration_v516.sql';
GO

/* ================================================================
   migration_v516.sql - Nang cap tu v5.15 len v5.16

   Yeu cau lien quan schema (xem HUONG_DAN_CAI_DAT.md Buoc 2.21 cho toan bo
   9 muc cua dot nay, phan lon la thay doi frontend/backend logic thuan tuy,
   khong dong schema):

     Muc 2.2.1/2.2.2 - Cong doan "Cắt": khi don hang khai bao >= 2 dong "sơ đồ"
     (DonHangChiTietSoDo, xem migration_v513.sql), man hinh Ghi nhan tien do
     Cat gio tach thanh N form RIENG (1 form/so do) thay vi 1 form phang dung
     chung 1 o chon so do nhu truoc (v5.13). Nop 1 lan (1 nut "Gửi" duy nhat)
     se tao NHIEU ban ghi TienDoSanXuat - 1 ban ghi/so do CO du lieu nhap -
     thay vi CHI 1 ban ghi nhu truoc gio. De "Tổng số bàn cắt" (tham khao, xem
     getStageCayCount() trong qlsx.js) cong don DUNG qua ca N ban ghi nay (thay
     vi chi tinh rieng 1 ban ghi "moi nhat" nhu quy uoc cu, se bi thieu neu chi
     tinh 1/N ban ghi), can 1 cot MOI de "danh dau" cac ban ghi nay thuoc CUNG
     1 lan nop - xem TienDoSanXuat.NhomTienDoID duoi day.

   An toan chay lai nhieu lan (idempotent) - dung IF COL_LENGTH/sys.indexes
   giong cac migration truoc (vd migration_v58.sql, migration_v513.sql).
   ================================================================ */

-- ============ TienDoSanXuat.NhomTienDoID ============
-- NULL cho MOI ban ghi tu truoc gio (submission "1-form-1-ban-ghi" nhu cu,
-- van la truong hop pho bien nhat - don hang chi co 0/1 so do). CHI duoc set
-- (bang chinh TienDoID cua ban ghi DAU TIEN trong lan nop) khi 1 lan Gửi tao
-- ra >= 2 ban ghi cung luc (don hang co >= 2 so do) - xem POST
-- /orders/:maDH/tiendo trong qlsx.js. Tu tham chieu (self-FK) vi luon tro toi
-- 1 TienDoID KHAC (hoac chinh no) DA TON TAI trong CUNG bang, dam bao toan
-- ven du lieu ma khong can bang phu.
IF COL_LENGTH('TienDoSanXuat', 'NhomTienDoID') IS NULL
BEGIN
    ALTER TABLE TienDoSanXuat ADD NhomTienDoID INT NULL FOREIGN KEY REFERENCES TienDoSanXuat(TienDoID);
    PRINT 'Da them cot TienDoSanXuat.NhomTienDoID.';
END ELSE PRINT 'Cot TienDoSanXuat.NhomTienDoID da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_TienDoSanXuat_NhomTienDoID')
    CREATE INDEX IX_TienDoSanXuat_NhomTienDoID ON TienDoSanXuat(NhomTienDoID) WHERE NhomTienDoID IS NOT NULL;
GO


--------------------------------------------------------------------------------------------------
/* [ 19/178]  migration_v517.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [19/178] migration_v517.sql';
GO

/* ================================================================
   migration_v517.sql - Nang cap tu v5.16 len v5.17

   Yeu cau: phan he "Thẻ kho hàng hóa" bo sung:
     1.1 - 2 truong moi trong Tao/Sua the kho: Gia Aloha, Ma Barcode.
     1.2 - chuc nang moi "Báo giá Aloha" (thiet ke theo file mau nguoi dung
           cung cap - "Danh sách các mặt hàng mở mã mới" cua CTY TNHH Thai
           Hung, phong mua hang) - 2 chuc nang con:
       1.2.1 Tao bao gia: chon nhieu ma hang tu The kho hang hoa (CHI hien
             ma hang CHUA tung xuat hien o bat ky bao gia nao truoc do - moi
             ma hang chi duoc bao gia DUNG 1 LAN trong toan he thong, ep bang
             UNIQUE tren BaoGiaAlohaChiTiet.MaHangID ben duoi), luu + xuat
             Excel.
       1.2.2 Danh sach bao gia: liet ke cac bao gia da tao, xuat Excel tung
             bao gia rieng.

   Gia Aloha (TheKhoHangHoa.GiaAloha) anh xa vao cot "Giá trước VAT" cua file
   xuat; Ma Barcode (TheKhoHangHoa.MaBarcode) anh xa vao cot "Mã Barcode" -
   dung theo dung chu thich trong file mau nguoi dung gui ("lấy từ trường giá
   Aloha trong Tạo thẻ kho hàng hóa" / "lấy từ trường Mã Bardcode trong tạo
   thẻ kho mới").

   An toan chay lai nhieu lan (idempotent) - dung COL_LENGTH/OBJECT_ID/
   sys.indexes giong cac migration truoc.
   ================================================================ */

-- ============ 1.1. TheKhoHangHoa.GiaAloha + MaBarcode ============
IF COL_LENGTH('TheKhoHangHoa', 'GiaAloha') IS NULL
BEGIN
    ALTER TABLE TheKhoHangHoa ADD GiaAloha DECIMAL(14,2) NULL;
    PRINT 'Da them cot TheKhoHangHoa.GiaAloha.';
END ELSE PRINT 'Cot TheKhoHangHoa.GiaAloha da ton tai, bo qua.';
GO

IF COL_LENGTH('TheKhoHangHoa', 'MaBarcode') IS NULL
BEGIN
    ALTER TABLE TheKhoHangHoa ADD MaBarcode NVARCHAR(50) NULL;
    PRINT 'Da them cot TheKhoHangHoa.MaBarcode.';
END ELSE PRINT 'Cot TheKhoHangHoa.MaBarcode da ton tai, bo qua.';
GO

-- vw_TonKhoHangHoa liet ke cot tuong minh (khong SELECT *) nen phai cap nhat lai
-- de GiaAloha/MaBarcode duoc tra ve cho man hinh Danh sach/Sua the kho. Dung
-- CREATE OR ALTER VIEW theo dung tien le migration_v54.sql (an toan chay lai).
CREATE OR ALTER VIEW vw_TonKhoHangHoa AS
SELECT
    h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien, tk.TenTheKho,
    h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH,
    h.GiaAloha, h.MaBarcode,
    ISNULL(SUM(ct.SoCatCai), 0) AS TongSoCat,
    ISNULL(SUM(ct.NhapCai), 0) AS TongNhap,
    ISNULL(SUM(ct.XuatCai), 0) AS TongXuat,
    ISNULL(SUM(ct.NhapCai - ct.XuatCai), 0) AS TongTon
FROM TheKhoHangHoa h
LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
LEFT JOIN TheKhoChiTietMau ct ON ct.MaHangID = h.MaHangID
LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID
GROUP BY h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien, tk.TenTheKho,
         h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH, h.GiaAloha, h.MaBarcode;
PRINT 'Da cap nhat view vw_TonKhoHangHoa (them GiaAloha, MaBarcode).';
GO

-- ============ 1.2. BAO GIA ALOHA ============
-- Header - 1 dong = 1 lan tao bao gia. TenCongTySanXuatNhapKhau/MaNCC/TenNCC
-- khai bao 1 LAN cho ca bao gia (khop voi file mau: o "Tên Công ty Sản Xuất/
-- Nhập Khẩu" va "Tên NCC" gop o (merge) xuyen suot moi dong hang trong CUNG
-- 1 bao gia - nghia la 1 gia tri DUY NHAT ap dung cho ca lo hang dang de nghi
-- mo ma, khong doi tung dong).
IF OBJECT_ID('BaoGiaAloha') IS NULL
BEGIN
    CREATE TABLE BaoGiaAloha (
        ID                          INT IDENTITY(1,1) PRIMARY KEY,
        TenBaoGia                  NVARCHAR(255) NULL,
        NgayTao                    DATE NOT NULL DEFAULT CAST(SYSDATETIME() AS DATE),
        TenCongTySanXuatNhapKhau   NVARCHAR(255) NULL,
        MaNCC                      NVARCHAR(50) NULL,
        TenNCC                     NVARCHAR(255) NULL,
        GhiChu                     NVARCHAR(255) NULL,
        NguoiTaoID                 INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt                  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang BaoGiaAloha.';
END ELSE PRINT 'Bang BaoGiaAloha da ton tai, bo qua.';
GO

-- Chi tiet (dong hang) - UNIQUE tren MaHangID (KHONG phai UNIQUE(BaoGiaAlohaID,
-- MaHangID)) la co y: yeu cau nguoi dung "mã hàng đã chọn ở báo giá trước thì
-- không hiện ra nữa" khi tao bao gia MOI - nghia la 1 ma hang chi duoc xuat
-- hien o DUNG 1 bao gia trong toan bo lich su, khong phai chi loai tru khoi
-- bao gia GAN NHAT. Rang buoc nay ep dung ngay o tang du lieu (khong chi loc
-- o frontend), tranh truong hop 2 nguoi cung tao bao gia dong thoi chon trung
-- 1 ma hang.
IF OBJECT_ID('BaoGiaAlohaChiTiet') IS NULL
BEGIN
    CREATE TABLE BaoGiaAlohaChiTiet (
        ID              INT IDENTITY(1,1) PRIMARY KEY,
        BaoGiaAlohaID   INT NOT NULL FOREIGN KEY REFERENCES BaoGiaAloha(ID) ON DELETE CASCADE,
        MaHangID        INT NOT NULL UNIQUE FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID),
        PhanTramVAT     DECIMAL(5,4) NOT NULL DEFAULT 0.08,
        ThuTu           INT NOT NULL DEFAULT 0,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang BaoGiaAlohaChiTiet.';
END ELSE PRINT 'Bang BaoGiaAlohaChiTiet da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_BaoGiaAlohaChiTiet_BaoGiaAlohaID')
    CREATE INDEX IX_BaoGiaAlohaChiTiet_BaoGiaAlohaID ON BaoGiaAlohaChiTiet(BaoGiaAlohaID);
GO

-- ============ CHUC NANG (phan quyen) ============
IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = 'KHOHANG' AND MaChucNang = 'baogiaaloha')
BEGIN
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    SELECT 'KHOHANG', 'baogiaaloha', N'Báo giá Aloha', ISNULL(MAX(ThuTu), 0) + 1
    FROM ChucNang WHERE ModuleCode = 'KHOHANG';
    PRINT 'Da them chuc nang KHOHANG/baogiaaloha.';
END ELSE PRINT 'Chuc nang KHOHANG/baogiaaloha da ton tai, bo qua.';
GO


--------------------------------------------------------------------------------------------------
/* [ 20/178]  migration_v518.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [20/178] migration_v518.sql';
GO

/* ================================================================
   migration_v518.sql - Nang cap tu v5.17 len v5.18

   Yeu cau (Quan ly san xuat, muc 1.1 + 1.2):
     1.1   - Danh sach lenh san xuat: user chi duoc phan quyen "Xem" (khong
             gan cong doan nao) van phai thay danh sach don hang (sua o
             backend/routes/qlsx.js GET /orders - KHONG can migration).
     1.2.1 - Bo cong doan "Chỉ định phụ kiện" (PK) ra khoi luong Ghi nhan
             tien do.
     1.2.2 - Bo cong doan "Giao vải" (GV) ra khoi luong Ghi nhan tien do;
             dieu kien cap nhat cong doan "Cắt" la don hang phai da co
             Phieu xuat kho vai (PhieuXuatVai/PhieuXuatVaiChiTiet).
     1.2.3 - Cong doan Cat: cho CHON cay vai (trong so cay DA XUAT that cho
             don hang) vao tung so do, thay vi hien san toan bo danh sach.

   GV/PK KHONG bi xoa khoi CongDoanSanXuat (van la 2 dong LaHeThong=1, giu
   nguyen StageID cho du lieu lich su TienDoSanXuat/bao cao cu doi chieu
   dung) - CHUNG chi khong con la diem dung tren duong di cua don hang MOI
   nua (xem tinhNextStage() trong backend/routes/qlsx.js, da sua de LUON bo
   qua GV/PK khi tinh cong doan ke tiep - truoc day chi bo qua May co dieu
   kien).

   Migration nay CHI can xu ly DU LIEU: don hang nao dang "dung" (tai
   DonHangSanXuat.CongDoanHienTaiID) o GV hoac PK tai thoi diem nang cap se
   duoc CHUYEN THANG toi CAT (cong doan tiep theo ma tinhNextStage() moi se
   cho ra, neu ho ghi nhan tien do "tu day tro di"). KHONG dong den lich su
   TienDoSanXuat da co (cac dong da ghi nhan GV/PK tu truoc GIU NGUYEN,
   khong xoa/sua) - chi doi CON TRO "dang o dau" cua don hang. PhanTramHoanThanh
   duoc tinh lai theo vi tri THAT cua CAT trong ThuTu (khop voi cong thuc
   backend dang dung: (vi tri + 1) / tong so cong doan) de thanh % hien thi
   dung ngay, khong doi cho toi lan ghi tien do ke tiep moi tu cap nhat lai.

   YEU CAU TIEN QUYET: da chay migration_v59.sql (them MaCongDoan/LaHeThong)
   va migration_v52_qlsx.sql (them GV/PK) tu truoc - neu chua, script se bao
   loi va dung lai (khong lam gi ca), xem RAISERROR ben duoi.

   An toan chay lai nhieu lan (idempotent) - lan chay thu 2 tro di se
   khong con don nao dang o GV/PK nua nen @@ROWCOUNT = 0, khong gay hai gi.
   ================================================================ */

USE QLNoiBo;
GO

DECLARE @GVStageID INT = (SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan = N'GV');
DECLARE @PKStageID INT = (SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan = N'PK');
DECLARE @CATStageID INT = (SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan = N'CAT');

IF @GVStageID IS NULL OR @PKStageID IS NULL OR @CATStageID IS NULL
BEGIN
    RAISERROR(N'Khong tim thay du 3 cong doan GV/PK/CAT (MaCongDoan) trong CongDoanSanXuat - kiem tra lai migration_v59.sql va migration_v52_qlsx.sql da chay chua truoc khi chay migration nay.', 16, 1);
    RETURN;
END

DECLARE @TotalStages INT = (SELECT COUNT(*) FROM CongDoanSanXuat);
DECLARE @CatThuTu INT = (SELECT ThuTu FROM CongDoanSanXuat WHERE StageID = @CATStageID);
DECLARE @CatViTri INT = (SELECT COUNT(*) FROM CongDoanSanXuat WHERE ThuTu <= @CatThuTu);
DECLARE @CatPercent INT = CASE WHEN @TotalStages > 0 THEN ROUND((CAST(@CatViTri AS FLOAT) / @TotalStages) * 100, 0) ELSE 0 END;

UPDATE DonHangSanXuat
SET CongDoanHienTaiID = @CATStageID,
    PhanTramHoanThanh = @CatPercent,
    UpdatedAt = SYSDATETIME()
WHERE CongDoanHienTaiID IN (@GVStageID, @PKStageID);

PRINT N'Da chuyen ' + CAST(@@ROWCOUNT AS NVARCHAR(20)) + N' don hang dang dung o "Giao vải"/"Chỉ định phụ kiện" sang "Cắt" (% hoàn thành cập nhật lại theo vị trí Cắt).';
GO


--------------------------------------------------------------------------------------------------
/* [ 21/178]  migration_v519.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [21/178] migration_v519.sql';
GO

/* ================================================================
   migration_v519.sql - Nang cap tu v5.18 len v5.19

   Yeu cau (dot lon nhieu muc - xem HUONG_DAN_CAI_DAT.md Buoc 2.25 de biet
   chi tiet tung muc va ly do chon giai phap):

   1.1.1 - Nha gia cong chi tiet (Ky thuat): them don gia rieng cho tung nha
           gia cong (khi khac "Nha Lam") - dung de tinh luong sau nay.
   1.1.2 - "Giao/nhan nha gia cong": tach thanh 2 chuc nang con MOI trong
           Quan ly san xuat - "Giao nha gia cong" / "Nhan nha gia cong".
           MOI chuc nang la 1 SO GHI CHEP (ledger) rieng, gan voi TUNG dong
           trong DonHangChiTietNhaGiaCong (nha gia cong chi tiet cua don) -
           KHONG dung/doi DonHangSanXuat.NhaGiaCongID/NgayGiaoGC/NgayNhanGC
           (van la nguon DUY NHAT quyet dinh bo qua cong doan May, xem
           tinhNextStage() trong qlsx.js va ghi chu tai migration_v513.sql
           dong 22-29) - man hinh "Giao/nhan nha gia cong" cu (openVendorForm,
           nut trong Danh sach lenh san xuat) VAN GIU NGUYEN de khong pha vo
           logic do; 2 chuc nang MOI la BO SUNG, phuc vu rieng viec theo doi
           SL/don gia/ghi chu THEO TUNG nha gia cong (khi 1 don co nhieu nha
           gia cong chi tiet) de tinh luong - dung SoLuong/DonGia rieng cho
           TUNG lan giao/nhan (co the giao/nhan nhieu dot).
   1.4   - "Chi dinh vai SX" (chuc nang con MOI): tai su dung CHINH DonHang
           ChiTietVai (loai vai/mau/kieu Chinh-Phoi da khai bao o Ra lenh san
           xuat) - THEM 2 cot moi (DVTVaiYeuCau/SoKGYeuCau) thay vi tao bang
           rieng, vi day la "chi dinh THEM" cho CUNG cac dong Loai vai/Mau da
           co, khong phai danh muc doc lap. KHONG dung lai cot DonViTinh co
           san (dang dung cho don vi SO LUONG SAN PHAM vd "Cai" o Ra lenh SX -
           neu dung chung se xung dot 2 y nghia tren CUNG 1 dong).

   Bang moi: GiaoNhaGiaCongChiTiet, NhanNhaGiaCongChiTiet.
   Cot moi: DonHangChiTietNhaGiaCong.DonGia; DonHangChiTietVai.DVTVaiYeuCau,
   DonHangChiTietVai.SoKGYeuCau.
   ChucNang moi (QLSX): giaonhagiacong, nhannhagiacong, chidinhvaisx.

   YEU CAU TIEN QUYET: da chay migration_v513.sql (tao DonHangChiTietNhaGiaCong)
   va migration_v5_chucnang.sql (tao bang ChucNang/ChucNangPermissions) tu
   truoc - neu chua, script se bao loi va dung lai.

   An toan chay lai nhieu lan (idempotent) - dung IF COL_LENGTH/OBJECT_ID/
   MERGE giong cac migration truoc.
   ================================================================ */

USE QLNoiBo;
GO

IF OBJECT_ID('DonHangChiTietNhaGiaCong') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangChiTietNhaGiaCong - can chay migration_v513.sql truoc khi chay migration nay.', 16, 1);
    RETURN;
END
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    RAISERROR(N'Khong tim thay bang ChucNang - can chay migration_v5_chucnang.sql truoc khi chay migration nay.', 16, 1);
    RETURN;
END
GO

/* ---------- 1.1.1: Don gia tren Nha gia cong chi tiet ---------- */
IF COL_LENGTH('DonHangChiTietNhaGiaCong', 'DonGia') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietNhaGiaCong ADD DonGia DECIMAL(14,2) NULL;
    PRINT N'Da them cot DonHangChiTietNhaGiaCong.DonGia.';
END ELSE PRINT N'Cot DonHangChiTietNhaGiaCong.DonGia da ton tai, bo qua.';
GO

/* ---------- 1.1.2: So ghi chep Giao / Nhan nha gia cong (theo tung dong chi tiet) ---------- */
IF OBJECT_ID('GiaoNhaGiaCongChiTiet') IS NULL
BEGIN
    CREATE TABLE GiaoNhaGiaCongChiTiet (
        ID                    INT IDENTITY(1,1) PRIMARY KEY,
        ChiTietNhaGiaCongID   INT NOT NULL FOREIGN KEY REFERENCES DonHangChiTietNhaGiaCong(ID) ON DELETE CASCADE,
        NgayGiao              DATE NOT NULL,
        SoLuong               INT NOT NULL DEFAULT 0,
        DonGia                DECIMAL(14,2) NULL,
        GhiChu                NVARCHAR(255) NULL,
        NguoiTaoID            INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt             DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT N'Da tao bang GiaoNhaGiaCongChiTiet.';
END ELSE PRINT N'Bang GiaoNhaGiaCongChiTiet da ton tai, bo qua.';
GO

IF OBJECT_ID('NhanNhaGiaCongChiTiet') IS NULL
BEGIN
    CREATE TABLE NhanNhaGiaCongChiTiet (
        ID                    INT IDENTITY(1,1) PRIMARY KEY,
        ChiTietNhaGiaCongID   INT NOT NULL FOREIGN KEY REFERENCES DonHangChiTietNhaGiaCong(ID) ON DELETE CASCADE,
        NgayNhan              DATE NOT NULL,
        SoLuong               INT NOT NULL DEFAULT 0,
        DonGia                DECIMAL(14,2) NULL,
        GhiChu                NVARCHAR(255) NULL,
        NguoiTaoID            INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt             DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT N'Da tao bang NhanNhaGiaCongChiTiet.';
END ELSE PRINT N'Bang NhanNhaGiaCongChiTiet da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_GiaoNhaGiaCongChiTiet_ChiTiet')
    CREATE INDEX IX_GiaoNhaGiaCongChiTiet_ChiTiet ON GiaoNhaGiaCongChiTiet(ChiTietNhaGiaCongID);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_NhanNhaGiaCongChiTiet_ChiTiet')
    CREATE INDEX IX_NhanNhaGiaCongChiTiet_ChiTiet ON NhanNhaGiaCongChiTiet(ChiTietNhaGiaCongID);
GO

/* ---------- 1.4: Chi dinh vai SX (tai su dung DonHangChiTietVai) ---------- */
IF COL_LENGTH('DonHangChiTietVai', 'DVTVaiYeuCau') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietVai ADD DVTVaiYeuCau NVARCHAR(30) NULL DEFAULT N'Kg';
    PRINT N'Da them cot DonHangChiTietVai.DVTVaiYeuCau.';
END ELSE PRINT N'Cot DonHangChiTietVai.DVTVaiYeuCau da ton tai, bo qua.';
GO

IF COL_LENGTH('DonHangChiTietVai', 'SoKGYeuCau') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietVai ADD SoKGYeuCau DECIMAL(10,2) NULL;
    PRINT N'Da them cot DonHangChiTietVai.SoKGYeuCau.';
END ELSE PRINT N'Cot DonHangChiTietVai.SoKGYeuCau da ton tai, bo qua.';
GO

/* ---------- ChucNang moi (QLSX): giaonhagiacong / nhannhagiacong / chidinhvaisx ---------- */
MERGE ChucNang AS t
USING (VALUES
    ('QLSX','giaonhagiacong',N'Giao nhà gia công',5),
    ('QLSX','nhannhagiacong',N'Nhận nhà gia công',6),
    ('QLSX','chidinhvaisx',N'Chỉ định vải SX',7)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO
PRINT N'Da seed ChucNang moi cho QLSX (giaonhagiacong/nhannhagiacong/chidinhvaisx).';
GO


--------------------------------------------------------------------------------------------------
/* [ 22/178]  migration_v520.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [22/178] migration_v520.sql';
GO

/* ================================================================
   migration_v520.sql - Nang cap tu v5.19 len v5.20

   Yeu cau (dot lon - "xac dinh lai luong ghi tien do san xuat"):

   1   - Dinh nghia lai toan bo trinh tu cong doan san xuat (CongDoanSanXuat)
         theo luong moi:
         Ra lenh SX -> Tai lieu KT -> Ky thuat -> Chi dinh vai SX -> Xuat vai
         -> Cat -> Chi dinh phu kien -> Xuat phu kien -> Giao nha in theu ->
         Nhan nha in theu -> Giao nha gia cong -> Nhan nha gia cong -> May ->
         Nhat chi -> QC -> La -> Dong goi -> Kho nhap.
         Cac buoc KHONG phai 1 "cong doan" thuc su trong CongDoanSanXuat (vi
         da co san man hinh/co che rieng, khong can them 1 diem dung Ghi nhan
         tien do nua):
           - "Ra lenh SX": diem bat dau, khong phai cong doan.
           - "Tai lieu KT": chuc nang rieng tu v5.14 (module.tailieukythuat.js).
           - "Chi dinh vai SX": chuc nang rieng tu v5.19 (DonHangChiTietVai.
             SoKGYeuCau), nay LA NGUON DU LIEU cho "Xuat vai" (xem muc 4/4.1
             duoi day) thay vi 1 cong doan can bam "Gui" rieng.
           - "Xuat vai": chinh la Phieu xuat kho vai (KHOVAI - da la dieu
             kien CUNG cho cong doan "Cat" tu v5.18, khong doi).
           - "Chi dinh phu kien": chinh la khoi "Phu kien can dung (NPL)" da
             co san trong Ra lenh san xuat (DonHangChiTietPhuKien).
           - "Xuat phu kien": Phieu xuat phu kien (module PHUKIEN, da co san).
         2 cong doan DU DINH ban dau (GNIT/NNIT, SUA LAI o v5.21, xem duoi)
         va 2 cong doan khac (GNGC/NNGC, SUA LAI o v5.22, xem duoi) KHONG con
         duoc them vao CongDoanSanXuat nua - ca 4 deu da bi rut khoi ke hoach
         ban dau cua migration nay truoc khi tung duoc trien khai (an toan
         sua truc tiep, khong can migration "undo" rieng).
         SUA LAI o v5.21 (yeu cau muc 8, "Tách Giao nhà in thêu, nhận nhà in
         thêu ra thành chức năng riêng... không phải trong ghi nhận tiến
         độ"): "Giao nha in theu"/"Nhan nha in theu" (GNIT/NNIT) KHONG con
         duoc them vao CongDoanSanXuat nua (migration nay CHUA tung duoc
         trien khai nen sua truc tiep an toan, khong can 1 migration "undo"
         rieng) - thay bang 2 chuc nang doc lap (xem migration_v521.sql +
         backend/routes/qlsx.js GET/POST /giaonhaintheu, /nhannhaintheu).
         SUA LAI TIEP o v5.22 (muc 1.1, "xóa bỏ Giao nhà in thêu, nhận nhà in
         thêu, giao nhà gia công, nhận nhà gia công ở trong tiến độ sản
         xuất"): "Giao nha gia cong"/"Nhan nha gia cong" (GNGC/NNGC) CUNG bi
         rut khoi CongDoanSanXuat theo DUNG cach v5.21 da lam cho GNIT/NNIT -
         thay bang 2 tab doc lap /giaonhagiacong, /nhannhagiacong (ChucNang
         da co san tu v5.19, xem migration_v519.sql - KHONG can them dong
         ChucNang moi), nay xay lai theo mo hinh danh-sach-don-hang-truoc
         (xem migration_v522.sql neu co + backend/routes/qlsx.js).
         3 cong doan MOI khac, don gian (dung chung form "SL luy ke theo
         mau" nhu Hoan thien cu, KHONG can sua renderStageFields): "Nhat chi"
         (NCH), "QC", "La" (LA) - chen giua May va Dong goi.
         "Hoan thien" (HT) - KHONG con trong luong moi (khong nam trong danh
         sach cong doan nguoi dung liet ke) - them vao danh sach BO QUA
         KHONG DIEU KIEN (MA_CONG_DOAN_BO_QUA trong qlsx.js), CUNG canh voi
         GV/PK (da bo qua tu v5.18) - GIU NGUYEN dong nay trong danh muc,
         KHONG xoa, de khong pha vo du lieu lich su TienDoSanXuat cu.
         "Dong goi" (DG) chuyen ra SAU "Kho nhap" (KN) trong ThuTu hien tai
         (KT=1,GV=2,PK=3,CAT=4,MAY=5,HT=6,KN=7,DG=8) - doi thanh KN o SAU DG
         (dung thu tu nguoi dung yeu cau "...Đóng gói → Kho Nhập").

   2/3 - Xem ghi chu tai frontend/js/module.qlsx.js (openVendorForm da bi
         XOA) va backend/routes/qlsx.js (POST /orders/:maDH/vendor da bi
         XOA). "Giao/nhan nha gia cong" VA "Giao/nhan nha in theu" deu dung
         2 tab doc lap co san (khong con la cong doan trong CongDoanSanXuat,
         xem SUA LAI o muc 1 phia tren) - nha gia cong dung ChucNang
         giaonhagiacong/nhannhagiacong (co san tu v5.19), nha in/theu dung
         ChucNang giaonhaintheu/nhannhaintheu (them moi o migration_v521.sql).

   4/4.1 - Xem ghi chu tai backend/routes/khovai.js (GET /orders VA GET
         /orders/:donHangId/vaichophep) - co che "Giao vai" (GiaoVaiSanXuat)
         KHONG con duoc dung lam nguon "cay vai cho phep xuat" nua; thay
         bang JOIN truc tiep DonHangChiTietVai (Chi dinh vai SX/Cau truc
         vai) -> DanhMucVai -> vw_TonCayVai theo Loai vai + Mau. Bang
         GiaoVaiSanXuat KHONG bi xoa (van con du lieu lich su, van duoc cac
         kiem tra "da phat sinh giao dich" o Nhap kho vai/1.3.x tham chieu -
         xem khovai.js PUT /nhap/:id) - chi khong con la co che gating cho
         Xuat kho vai nua.

   Bang moi: KHONG co (chi them dong CongDoanSanXuat + doi ThuTu, dung lai
   100% cot da co san tren DonHangSanXuat: NhaInID/NgayGiaoIn/NgayNhanIn/
   NhaGiaCongID/NgayGiaoGC/NgayNhanGC).

   YEU CAU TIEN QUYET: da chay migration_v59.sql (MaCongDoan/LaHeThong) va
   migration_v518.sql (GV/PK bo qua khong dieu kien) tu truoc.

   An toan chay lai nhieu lan (idempotent) - dung IF NOT EXISTS/IF EXISTS
   truoc moi INSERT/UPDATE dinh danh theo MaCongDoan (UNIQUE khi khac NULL,
   xem migration_v59.sql).
   ================================================================ */

USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'KT')
BEGIN
    RAISERROR(N'Khong tim thay cong doan he thong (MaCongDoan) trong CongDoanSanXuat - can chay migration_v59.sql va migration_v518.sql truoc khi chay migration nay.', 16, 1);
    RETURN;
END
GO

/* ---------- 1a: danh so lai (renumber) cac cong doan HE THONG hien co theo
   khoang cach 10 don vi - de lai khoang trong cho cac cong doan MOI chen
   vao giua ma KHONG can dich chuyen (shift) hang loat nhu cac migration
   truoc (v5.2). Khong doi StageID (identity) cua bat ky dong nao nen KHONG
   anh huong don hang dang o giua chung (CongDoanHienTaiID tham chieu StageID,
   khong tham chieu ThuTu). ---------- */
UPDATE CongDoanSanXuat SET ThuTu = 10  WHERE MaCongDoan = N'KT';
UPDATE CongDoanSanXuat SET ThuTu = 20  WHERE MaCongDoan = N'CAT';
UPDATE CongDoanSanXuat SET ThuTu = 70  WHERE MaCongDoan = N'MAY';
UPDATE CongDoanSanXuat SET ThuTu = 110 WHERE MaCongDoan = N'DG';
UPDATE CongDoanSanXuat SET ThuTu = 120 WHERE MaCongDoan = N'KN';
-- Cac cong doan da/dang bi loai khoi luong Ghi nhan tien do (GV/PK tu v5.18,
-- HT tu migration nay) - day ve cuoi danh sach, GIU NGUYEN LaHeThong=1/du
-- lieu lich su, chi khong con anh huong gi den tinhNextStage() (van luon bi
-- bo qua qua MA_CONG_DOAN_BO_QUA, xem qlsx.js).
UPDATE CongDoanSanXuat SET ThuTu = 900 WHERE MaCongDoan = N'GV';
UPDATE CongDoanSanXuat SET ThuTu = 910 WHERE MaCongDoan = N'PK';
UPDATE CongDoanSanXuat SET ThuTu = 920 WHERE MaCongDoan = N'HT';
PRINT N'Da danh so lai ThuTu cac cong doan he thong hien co.';
GO

/* ---------- 1b: them 3 cong doan MOI ---------- */
/* v5.21 (muc 8): BO 2 dong GNIT/NNIT (Giao/Nhan nha in theu) khoi day - da doi thanh 2 chuc nang doc
   lap ngoai CongDoanSanXuat, xem migration_v521.sql.
   v5.22 (muc 1.1): BO TIEP 2 dong GNGC/NNGC (Giao/Nhan nha gia cong) khoi day - cung ly do, cung doi
   thanh 2 tab doc lap (ChucNang giaonhagiacong/nhannhagiacong da co san tu v5.19). Chi con lai 3 cong
   doan don gian (Nhat chi/QC/La) thuc su can them vao CongDoanSanXuat. */
IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'NCH')
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan, LaHeThong) VALUES (N'Nhặt chỉ', 80, N'NCH', 1);
IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'QC')
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan, LaHeThong) VALUES (N'QC', 90, N'QC', 1);
IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'LA')
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan, LaHeThong) VALUES (N'Là', 100, N'LA', 1);
PRINT N'Da them (neu chua co) 3 cong doan moi: NCH/QC/LA.';
GO

/* ---------- 1c: chuyen don hang dang "dung" o Hoan thien (HT) - cong doan
   nay khong con trong luong moi - sang "Nhat chi" (NCH), cong doan ke tiep
   thuc su trong danh muc moi ngay sau May. Mirror dung cach lam cua
   migration_v518.sql cho GV/PK -> Cat (StageID khong doi voi don KHONG o
   HT nen an toan chay lai nhieu lan - @@ROWCOUNT = 0 tu lan thu 2). ---------- */
DECLARE @HTStageID INT = (SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan = N'HT');
DECLARE @NCHStageID INT = (SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan = N'NCH');

IF @HTStageID IS NOT NULL AND @NCHStageID IS NOT NULL
BEGIN
    DECLARE @TotalStages INT = (SELECT COUNT(*) FROM CongDoanSanXuat);
    DECLARE @NCHThuTu INT = (SELECT ThuTu FROM CongDoanSanXuat WHERE StageID = @NCHStageID);
    DECLARE @NCHViTri INT = (SELECT COUNT(*) FROM CongDoanSanXuat WHERE ThuTu <= @NCHThuTu);
    DECLARE @NCHPercent INT = CASE WHEN @TotalStages > 0 THEN ROUND((CAST(@NCHViTri AS FLOAT) / @TotalStages) * 100, 0) ELSE 0 END;

    UPDATE DonHangSanXuat
    SET CongDoanHienTaiID = @NCHStageID,
        PhanTramHoanThanh = @NCHPercent,
        UpdatedAt = SYSDATETIME()
    WHERE CongDoanHienTaiID = @HTStageID;

    PRINT N'Da chuyen ' + CAST(@@ROWCOUNT AS NVARCHAR(20)) + N' đơn hàng đang đứng ở "Hoàn thiện" sang "Nhặt chỉ" (% hoàn thành cập nhật lại theo vị trí mới).';
END
GO

PRINT N'migration_v520.sql hoan tat.';
GO


--------------------------------------------------------------------------------------------------
/* [ 23/178]  migration_v521.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [23/178] migration_v521.sql';
GO

/* ================================================================
   migration_v521.sql - Nang cap tu v5.20 len v5.21

   Yeu cau (dot 8 muc, sua/tinh chinh lai mot phan cua v5.20 - xem
   HUONG_DAN_CAI_DAT.md Buoc 2.27 de biet chi tiet tung muc va ly do chon
   giai phap):

   1   - Danh muc MOI "Đơn vị quy đổi" (DanhMucDonViQuyDoi): moi dong la 1
         CAP don vi (Don vi chinh -> Don vi quy doi, Phep tinh Nhan/Chia,
         He so) - cho phep khai bao NHIEU cap (yeu cau "Tạo nhiều danh mục
         đơn vị quy đổi"). Quan ly qua Danh muc (module DANHMUC, tab moi
         "Đơn vị quy đổi") dung chung buildCrudRouter() - xem danhmuc.js.

   2   - Cau truc vai (Ra lenh san xuat): dong "Tổng cộng" doi tu CHIA lay
         thuong/du (fmtDualUnit() - vay tu The kho hang hoa, sai ban chat -
         xem v5.19 muc 1.2/1.3) sang NHAN theo dung dong "Đơn vị quy đổi"
         da chon cho don hang (fmtQuyDoi() moi trong common.js). Them cot
         DonHangSanXuat.DonViQuyDoiID (FK toi DanhMucDonViQuyDoi) - CHI
         dung de dinh dang hien thi; DonHangSanXuat.HeSoQuyDoi (da co tu
         v5.13) VAN la con so THAT SU dung cho tinh toan o cong doan Cat,
         khong doi - chon 1 dong danh muc chi AUTO-DIEN lai o "He so quy
         đổi" (van sua tay duoc rieng sau do).

   3   - Ky thuat: them toggle TUONG MINH "Giao nhà làm"/"Giao gia công"
         (radio, cot moi DonHangSanXuat.KenhSanXuat NVARCHAR(20) NULL) -
         TACH KHOI viec chon nha gia cong CU THE (ktNhaGiaCong/Nhà gia
         công chi tiết van con, nay chi la THAM KHAO/dai dien). tinhNextStage()
         (GNGC/NNGC/May) va frontend showGiaoViec doc KenhSanXuat truoc
         tien, fallback ve suy luan CU (NhaGiaCongID/LaNoiBoNhaGiaCong)
         cho don hang CU chua tung mo lai Ky thuat sau nang cap (KenhSanXuat
         con NULL) - xem backend qlsx.js tinhNextStage()/module.qlsx.js
         showGiaoViec. Man hinh con "Giao nhà gia công" (chon tung nha +
         gia + so luong, nhieu nha) da co san tu v5.19 - khong doi.

   5   - "Nhận nhà gia công" (GET /nhannhagiacong): CHI liet ke dong "Nha
         gia cong chi tiet" DA co it nhat 1 lan Giao (TongDaGiao > 0) -
         truoc day hien TAT CA dong da khai bao o Ky thuat, ke ca chua
         tung duoc giao lan nao.

   6   - Phieu xuat kho vai (KHOVAI, khong doi schema, xem backend/routes/
         khovai.js):
           a) GET /orders (dropdown chon don hang o Tao phieu xuat): PHAI
              co Chi dinh vai SX (SUM SoKGYeuCau > 0) moi hien - dao nguoc
              lai quyet dinh "cho hien ca don CHUA khai" cua v5.20.
           b) GET /orders/:donHangId/vaichophep: them chiTietTheoMau (KG
              yeu cau + KG da xuat rieng TUNG Loai vai/Mau) thay vi chi co
              tong Chinh/Phoi gop lai.
           c) In phieu: cot "Kg chỉ định" doi nguon tu DonHangChiTietVai.
              SoKGYeuCau (Chi dinh vai SX) thay vi .SoLuong (Ra lenh SX,
              sai don vi).

   7   - getStageActualQty()/getStageActualQtyByColor() (backend qlsx.js):
         sua bug cong SAI cho don hang >= 2 so do (chi lay 1 ban thay vi
         tat ca) - dong nhat cach gop nhom NhomTienDoID voi getStageCayCount()
         da dung tu v5.16. Sua ca "Tổng SL cắt" o cong doan May LAN "SL cắt
         thực tế" o bao cao in phieu (dung chung 1 ham).

   8   - "Giao/Nhận nhà in thêu": DAO NGUOC lai phan tuong ung cua v5.20 -
         KHONG con la 2 cong doan (GNIT/NNIT) trong CongDoanSanXuat/Ghi
         nhan tien do nua (2 dong nay CHUA tung duoc them vao CSDL that su
         - migration_v520.sql da duoc sua truc tiep de KHONG con tao 2 dong
         nay, an toan vi CHUA deploy) - thay bang 2 chuc nang DOC LAP
         (ChucNang moi 'giaonhaintheu'/'nhannhaintheu', tab rieng trong
         Quan ly san xuat) khong gate/chan luong Ghi nhan tien do, dung
         LAI dung 3 cot DonHangSanXuat.NhaInID/NgayGiaoIn/NgayNhanIn (khong
         doi schema). "Giao": chon nha in/theu + ngay giao, cho doi lai bat
         ky luc nao. "Nhan": CHI hien don DA duoc giao, chi ghi ngay nhan -
         KHONG can so luong. Lich su "Ghi nhận tiến độ" (GET /orders/:maDH/
         print) van chen 2 dong tong hop "Giao/Nhận nhà in thêu" (tu chinh
         NgayGiaoIn/NgayNhanIn cua don hang) de van phan anh du 2 su kien
         nay nhu yeu cau, du KHONG con la cong doan that.

   Bang moi: DanhMucDonViQuyDoi.
   Cot moi: DonHangSanXuat.DonViQuyDoiID, DonHangSanXuat.KenhSanXuat.
   ChucNang moi (QLSX): giaonhaintheu, nhannhaintheu.

   YEU CAU TIEN QUYET: da chay migration_v520.sql (ban da SUA - khong con
   tao GNIT/NNIT nua), migration_v519.sql, migration_v5_chucnang.sql tu truoc.

   An toan chay lai nhieu lan (idempotent) - dung IF COL_LENGTH/OBJECT_ID/
   MERGE giong cac migration truoc.
   ================================================================ */

USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    RAISERROR(N'Khong tim thay bang ChucNang - can chay migration_v5_chucnang.sql truoc khi chay migration nay.', 16, 1);
    RETURN;
END
IF OBJECT_ID('DonHangSanXuat') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangSanXuat - kiem tra lai schema.sql da chay chua.', 16, 1);
    RETURN;
END
GO

/* ---------- 1/2: Danh muc Don vi quy doi + cot FK tren DonHangSanXuat ---------- */
IF OBJECT_ID('DanhMucDonViQuyDoi') IS NULL
BEGIN
    CREATE TABLE DanhMucDonViQuyDoi (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonViChinh   NVARCHAR(30) NOT NULL,
        DonViQuyDoi  NVARCHAR(30) NOT NULL,
        HeSo         DECIMAL(14,4) NOT NULL DEFAULT 1,
        PhepTinh     NVARCHAR(10) NOT NULL DEFAULT N'Nhan',   -- 'Nhan' hoac 'Chia'
        GhiChu       NVARCHAR(255) NULL
    );
    PRINT N'Da tao bang DanhMucDonViQuyDoi.';
END ELSE PRINT N'Bang DanhMucDonViQuyDoi da ton tai, bo qua.';
GO

-- Seed 1 dong vi du pho bien nhat (Ri -> Cai, x5) - khop dung dong dan trong yeu cau
-- ("ví dụ đơn vị tính chính là ri thì đơn vị quy đổi sẽ là ri x hệ số quy đổi (cái)").
-- Chi seed neu bang dang RONG (tranh tao trung lap moi lan chay lai migration).
IF NOT EXISTS (SELECT 1 FROM DanhMucDonViQuyDoi)
BEGIN
    INSERT INTO DanhMucDonViQuyDoi (DonViChinh, DonViQuyDoi, HeSo, PhepTinh, GhiChu)
    VALUES (N'Ri', N'Cái', 5, N'Nhan', N'Mặc định — chỉnh sửa hệ số cho đúng thực tế nếu khác 5.');
    PRINT N'Da seed 1 dong vi du (Ri -> Cái, x5) vao DanhMucDonViQuyDoi.';
END
GO

IF COL_LENGTH('DonHangSanXuat', 'DonViQuyDoiID') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD DonViQuyDoiID INT NULL FOREIGN KEY REFERENCES DanhMucDonViQuyDoi(ID);
    PRINT N'Da them cot DonHangSanXuat.DonViQuyDoiID.';
END ELSE PRINT N'Cot DonHangSanXuat.DonViQuyDoiID da ton tai, bo qua.';
GO

/* ---------- 3: Kenh san xuat (Nha Lam / Gia cong) - toggle tuong minh o Ky thuat ---------- */
IF COL_LENGTH('DonHangSanXuat', 'KenhSanXuat') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD KenhSanXuat NVARCHAR(20) NULL;
    PRINT N'Da them cot DonHangSanXuat.KenhSanXuat.';
END ELSE PRINT N'Cot DonHangSanXuat.KenhSanXuat da ton tai, bo qua.';
GO

-- Backfill KenhSanXuat cho don hang DA CO tu truoc nang cap, tu chinh cach suy luan CU
-- (NhaGiaCongID/LaNoiBoNhaGiaCong) - tranh doi kenh cua don dang chay so voi ngay hom truoc
-- khi ho quay lai Ky thuat sau nang cap (form se hien dung radio da duoc backfill, khong bi
-- mac dinh nham ve "Giao nhà làm"). Chi backfill dong con NULL (chua tung ghi qua form moi).
UPDATE d
SET d.KenhSanXuat = CASE
    WHEN d.NhaGiaCongID IS NOT NULL AND ncc.LaNoiBo = 0 THEN N'GiaCong'
    ELSE N'NhaLam'
END
FROM DonHangSanXuat d
LEFT JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = d.NhaGiaCongID
WHERE d.KenhSanXuat IS NULL;
PRINT N'Da backfill KenhSanXuat cho don hang da co tu truoc (tu NhaGiaCongID/LaNoiBoNhaGiaCong).';
GO

/* ---------- 8: ChucNang moi (QLSX) - Giao/Nhan nha in theu (chuc nang doc lap) ---------- */
MERGE ChucNang AS t
USING (VALUES
    ('QLSX','giaonhaintheu',N'Giao nhà in thêu',8),
    ('QLSX','nhannhaintheu',N'Nhận nhà in thêu',9)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO
PRINT N'Da seed ChucNang moi cho QLSX (giaonhaintheu/nhannhaintheu).';
GO

PRINT N'migration_v521.sql hoan tat.';
GO


--------------------------------------------------------------------------------------------------
/* [ 24/178]  migration_v523.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [24/178] migration_v523.sql';
GO

/* ================================================================
   migration_v523.sql - Nang cap tu v5.22 len v5.23

   Sua sai kien truc v5.21 (muc 3) theo phan hoi truc tiep cua nguoi dung:

   "Sau công đoạn cắt có công đoạn giao gia công. khi đó sẽ chọn giao nhà
   làm hay giao gia công. Nếu giao gia công bên chức năng Giao gia công sẽ
   hiển thị lệnh sx như hiện tại. Nếu giao nhà làm thì chuyển sang công
   đoạn may trong ghi nhận tiến độ. Trong công đoạn may ở các công đoạn chi
   tiết có chọn giao cho nhân viên (1 công đoạn chọn nhiều nhân viên) số
   lượng. hiển thị đơn giá từ công đoạn kỹ thuật đã nhập"

   v5.21 (muc 3) dat toggle "Kenh san xuat" (NhaLam/GiaCong, cot
   DonHangSanXuat.KenhSanXuat) NGAY TAI Ky thuat (KT) - SAI vi tri theo dung
   yeu cau nay: toggle phai la 1 CONG DOAN THAT rieng, dung NGAY SAU Cat,
   TRUOC May - KHONG con o Ky thuat nua.

   1 - Them 1 CongDoanSanXuat MOI: MaCongDoan='GC', TenCongDoan='Giao gia
       công', ThuTu=30 (giua CAT=20 va MAY=70 - dung khoang trong da bo lai
       tu khi GNGC bi rut khoi day o v5.22, xem migration_v520.sql), LaHeThong=1.
       Day KHONG phai hoi sinh lai GNGC/NNGC day du (ledger nhieu nha gia
       cong/nhieu lan giao-nhan cua v5.19 VAN o nguyen, KHONG doi, van qua 2
       tab doc lap /giaonhagiacong, /nhannhagiacong) - 'GC' o day CHI la 1
       diem QUYET DINH kenh (NhaLam/GiaCong) + 1 nha gia cong dai dien/don
       gia tham khao, dung dung vai tro ma 'KT' tung lam o v5.21, chi doi
       VI TRI trong luong (tu KT chuyen sang sau CAT).

   2 - KHONG can doi schema DonHangSanXuat - KenhSanXuat/NhaGiaCongID/
       DonGiaGiaCongNgoai (da co tu migration_v521.sql/v55) dung nguyen,
       chi doi CONG DOAN nao ghi vao chung (xem backend/routes/qlsx.js POST
       /orders/:maDH/tiendo, nhanh doi tu stage.MaCongDoan==='KT' sang
       ==='GC'). Don hang DA tung mo Ky thuat va chon kenh truoc khi nang
       cap nay (KenhSanXuat da co gia tri) KHONG bi anh huong - gia tri cu
       van dung, chi lan SUA/chon LAI tiep theo moi thuc hien o 'GC' thay
       vi 'KT'.

   3 - Don hang dang o dung STAGEID cua 'KT' KHONG can chuyen di dau (KT
       van la 1 cong doan hop le, chi khong con giu vai tro quyet dinh kenh
       nua) - luong Ghi nhan tien do se tu nhien dua don di qua 'GC' (dong
       StageID MOI nay) ngay sau khi hoan tat 'Cat', truoc khi den 'May'.

   YEU CAU TIEN QUYET: da chay migration_v59.sql, migration_v520.sql,
   migration_v521.sql, migration_v522.sql (neu co) tu truoc.

   An toan chay lai nhieu lan (idempotent) - IF NOT EXISTS truoc INSERT.
   ================================================================ */

USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'CAT')
BEGIN
    RAISERROR(N'Khong tim thay cong doan he thong CAT trong CongDoanSanXuat - can chay migration_v520.sql truoc khi chay migration nay.', 16, 1);
    RETURN;
END
GO

IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'GC')
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan, LaHeThong) VALUES (N'Giao gia công', 30, N'GC', 1);
PRINT N'Da them (neu chua co) cong doan moi: Giao gia công (GC), ThuTu=30 - giua Cắt (20) va May (70).';
GO

PRINT N'migration_v523.sql hoan tat.';
GO


--------------------------------------------------------------------------------------------------
/* [ 25/178]  migration_v524.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [25/178] migration_v524.sql';
GO

/* ================================================================
   migration_v524.sql - Nang cap tu v5.23 len v5.24

   Dot sua tiep theo tren cong doan "Giao gia cong", theo phan hoi truc tiep
   cua nguoi dung ve viec v5.21-v5.23 tao ra NHIEU noi trung nhau cho CUNG 1
   nghiep vu (chon kenh san xuat, giao nha gia cong):

   1.1.1 - Ky thuat: them "Don gia Giao gia cong" (nhieu dong, giong het co
           che "Don gia cong doan may" - danh muc HangMucGiaCong + bang
           DonHangHangMucGiaCong luu rieng cho tung don hang).
   1.3   - Cong doan "Giao gia cong": tu RADIO (chon 1 trong 2) doi thanh 2
           CHECKBOX doc lap "Giao nha lam"/"Giao gia cong" - co the tick CA
           HAI (don hang chia mot phan lam noi bo, mot phan thue ngoai) hoac
           chi 1 trong 2.
         - Neu tick "Giao gia cong": BO o "Nha gia cong (dai dien)" (chi con
           1 co che DUY NHAT - "Nha gia cong chi tiet", them cot So luong
           (dung tinh luong sau nay) - KHONG con o "Don gia gia cong" rieng
           (moi dong nha gia cong da co don gia rieng).
         - Bo tab "Giao nha gia cong" (chuc nang con rieng trong Quan ly san
           xuat) - viec giao nha gia cong gio HOAN TOAN lam ngay tai cong
           doan "Giao gia cong" trong Ghi nhan tien do, khong con 2 noi song
           song lam CUNG 1 viec nua.
         - Neu tick "Giao nha lam": hien bang cong doan may DA nhap o Ky
           thuat de THAM KHAO (ten/don gia/he so) - viec chon NHAN VIEN + SL
           van CHI lam o cong doan May nhu tu truoc (KHONG doi - xac nhan
           qua cau hoi lam ro voi nguoi dung, tranh trung lap them 1 lan
           nua o ca 2 noi).
         - "Nhan nha gia cong": con lai CHI la man hinh XEM (khong con nut
           "Ghi nhan" rieng, khong con cot "Tong da nhan" o danh sach) - hien
           dung nha gia cong + so luong da duoc gan o "Giao gia cong".

   Doi mo hinh du lieu: DonHangSanXuat.KenhSanXuat (chuoi don, 'NhaLam'/
   'GiaCong', them o migration_v521.sql) THAY BANG 2 cot BIT doc lap
   DaGiaoNhaLam/DaGiaoGiaCong (ho tro tick CA HAI). KenhSanXuat GIU NGUYEN
   (khong xoa cot - "mo coi", dung backfill 1 lan cho du lieu cu, khong con
   noi nao ghi/doc nua tu sau migration nay).

   Bang moi: HangMucGiaCong (danh muc), DonHangHangMucGiaCong (rieng tung
   don hang - mirror dung cap CongDoanMay/DonHangCongDoanMay da co san).
   Cot moi: DonHangSanXuat.DaGiaoNhaLam, DonHangSanXuat.DaGiaoGiaCong;
   DonHangChiTietNhaGiaCong.SoLuong.

   SUA LAI o v5.25 (CHUA TUNG deploy nen sua truc tiep file nay, khong tao
   file moi): BO ChucNang 'dongiagiacong' - man hinh danh muc rieng "Đơn giá
   gia công" bi xoa theo phan hoi nguoi dung ("không cần thêm chức năng đơn
   giá gia công"), hang muc gia cong MOI them truc tiep qua nut "+ Mới" ngay
   tai Ky thuat, gate lai theo ChucNang 'tiendo' co san (xem qlsx.js).

   YEU CAU TIEN QUYET: da chay migration_v513.sql (DonHangChiTietNhaGiaCong),
   migration_v521.sql (KenhSanXuat), migration_v523.sql (cong doan GC) tu
   truoc.

   An toan chay lai nhieu lan (idempotent).
   ================================================================ */

USE QLNoiBo;
GO

IF OBJECT_ID('DonHangChiTietNhaGiaCong') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangChiTietNhaGiaCong - can chay migration_v513.sql truoc khi chay migration nay.', 16, 1);
    RETURN;
END
IF COL_LENGTH('DonHangSanXuat', 'KenhSanXuat') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay cot DonHangSanXuat.KenhSanXuat - can chay migration_v521.sql truoc khi chay migration nay.', 16, 1);
    RETURN;
END
GO

/* ---------- 1: DaGiaoNhaLam / DaGiaoGiaCong - thay the KenhSanXuat (don gia tri) bang 2 co doc lap ---------- */
IF COL_LENGTH('DonHangSanXuat', 'DaGiaoNhaLam') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD DaGiaoNhaLam BIT NOT NULL DEFAULT 0;
    PRINT N'Da them cot DonHangSanXuat.DaGiaoNhaLam.';
END ELSE PRINT N'Cot DonHangSanXuat.DaGiaoNhaLam da ton tai, bo qua.';
GO
IF COL_LENGTH('DonHangSanXuat', 'DaGiaoGiaCong') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD DaGiaoGiaCong BIT NOT NULL DEFAULT 0;
    PRINT N'Da them cot DonHangSanXuat.DaGiaoGiaCong.';
END ELSE PRINT N'Cot DonHangSanXuat.DaGiaoGiaCong da ton tai, bo qua.';
GO

-- Backfill 1 lan tu KenhSanXuat (don da tung mo "Giao gia cong"/'KT' truoc day) va tu suy luan
-- NhaGiaCongID/LaNoiBoNhaGiaCong cho don CU HON nua (truoc ca v5.21, KenhSanXuat con NULL). Mac dinh
-- "chua ro" -> DaGiaoNhaLam=1 (giu dung quy uoc cu "chua giao ai thi coi nhu Nha Lam" tu v5.0).
UPDATE DonHangSanXuat SET DaGiaoNhaLam = 1
WHERE DaGiaoNhaLam = 0 AND DaGiaoGiaCong = 0
  AND (KenhSanXuat = N'NhaLam' OR (KenhSanXuat IS NULL AND NOT (NhaGiaCongID IS NOT NULL AND LaNoiBoNhaGiaCong = 0)));
UPDATE DonHangSanXuat SET DaGiaoGiaCong = 1
WHERE KenhSanXuat = N'GiaCong' OR (KenhSanXuat IS NULL AND NhaGiaCongID IS NOT NULL AND LaNoiBoNhaGiaCong = 0);
PRINT N'Da backfill DaGiaoNhaLam/DaGiaoGiaCong tu KenhSanXuat (cot nay tu nay khong con noi nao ghi/doc nua - "mo coi", khong xoa).';
GO

/* ---------- 2: So luong tren Nha gia cong chi tiet (dung tinh luong, nhap ngay tai Giao gia cong) ---------- */
IF COL_LENGTH('DonHangChiTietNhaGiaCong', 'SoLuong') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietNhaGiaCong ADD SoLuong INT NULL;
    PRINT N'Da them cot DonHangChiTietNhaGiaCong.SoLuong.';
END ELSE PRINT N'Cot DonHangChiTietNhaGiaCong.SoLuong da ton tai, bo qua.';
GO

/* ---------- 3: Danh muc "Hang muc gia cong" + bang rieng tung don hang - mirror dung cap
   CongDoanMay/DonHangCongDoanMay da co san cho "cong doan may" ---------- */
IF OBJECT_ID('HangMucGiaCong') IS NULL
BEGIN
    CREATE TABLE HangMucGiaCong (
        HangMucGiaCongID INT IDENTITY(1,1) PRIMARY KEY,
        TenHangMuc       NVARCHAR(200) NOT NULL,
        DonGiaMacDinh     DECIMAL(14,2) NULL,
        HeSoMacDinh       DECIMAL(10,4) NOT NULL DEFAULT 1,
        GhiChu            NVARCHAR(255) NULL,
        CreatedAt         DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_HangMucGiaCong_Ten UNIQUE (TenHangMuc)
    );
    PRINT N'Da tao bang HangMucGiaCong.';
END ELSE PRINT N'Bang HangMucGiaCong da ton tai, bo qua.';
GO

IF OBJECT_ID('DonHangHangMucGiaCong') IS NULL
BEGIN
    CREATE TABLE DonHangHangMucGiaCong (
        ID                INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID         INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        HangMucGiaCongID  INT NOT NULL FOREIGN KEY REFERENCES HangMucGiaCong(HangMucGiaCongID),
        DonGia            DECIMAL(14,2) NULL,
        HeSo              DECIMAL(10,4) NOT NULL DEFAULT 1,
        CreatedAt         DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_DonHangHangMucGiaCong UNIQUE (DonHangID, HangMucGiaCongID)
    );
    PRINT N'Da tao bang DonHangHangMucGiaCong.';
END ELSE PRINT N'Bang DonHangHangMucGiaCong da ton tai, bo qua.';
GO

/* ---------- 4: (v5.25 - da BO, xem ghi chu dau file) ChucNang 'dongiagiacong' KHONG con can nua - man
   hinh danh muc rieng "Đơn giá gia công" bi xoa (chua bao gio co ham render, tab se loi ReferenceError
   neu bam vao) theo phan hoi nguoi dung "không cần thêm chức năng đơn giá gia công". Hang muc gia cong
   MOI gio them truc tiep qua nut "+ Mới" ngay tai Ky thuat (POST /hangmucgiacong, gate lai theo ChucNang
   'tiendo' co san - xem qlsx.js), khong can ChucNang rieng nao ca. ---------- */

PRINT N'migration_v524.sql hoan tat.';
GO


--------------------------------------------------------------------------------------------------
/* [ 26/178]  migration_v527.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [26/178] migration_v527.sql';
GO

/* ================================================================
   MIGRATION v5.27 — Ra lenh SX: loai vai GO TU DO + bo Chi dinh vai SX/NPL
   ----------------------------------------------------------------
   - Cau truc vai: "Loai vai" chuyen tu chon-tu-danh-muc (LoaiVaiID) sang GO TU DO
     (cot moi TenLoaiVaiTuDo). Muc dich: khong rang buoc buoc xuat vai theo lenh SX
     (truoc day Phieu xuat kho vai match cay vai theo LoaiVaiID+MauSacID). LoaiVaiID
     GIU LAI (nullable) cho don CU; don MOI dung TenLoaiVaiTuDo.
   - "Mau" v5.27.1 CUNG go tu do (cot moi TenMauTuDo) - chi la thong tin THAM KHAO tren Ra lenh SX,
     KHONG con dieu khien theo doi tien do (yeu cau: "mau chi de tham khao, khong anh huong cong doan
     khac"). Per-mau tracking o May/Kho nhap gio lay danh sach mau tu KET QUA CAT (cay vai da xuat,
     DanhMucVai.MauSacID that) chu khong tu DonHangChiTietVai - xem getStageActualQtyByColor +
     openProgressForm (Option 4). DonHangChiTietVai.MauSacID doi sang NULLABLE.
   - Chuc nang "Chi dinh vai SX" (chidinhvaisx) + "Chi dinh NPL" (chidinhnpl) bi BO
     khoi giao dien. KHONG xoa cot/ChucNang - de "mo coi" theo dung quy uoc (giong
     giaonhagiacong/nhannhagiacong). Cong DonHangChiTietVai.DVTVaiYeuCau/SoKGYeuCau
     (v5.19) tu nay khong con noi nhap - de trong, khong xoa.

   Chay 1 lan. IDEMPOTENT. YEU CAU TIEN QUYET: schema.sql + migration_v519.sql.
   ================================================================ */

USE QLNoiBo;
GO

IF COL_LENGTH('dbo.DonHangChiTietVai','TenLoaiVaiTuDo') IS NULL
    ALTER TABLE DonHangChiTietVai ADD TenLoaiVaiTuDo NVARCHAR(150) NULL;
-- v5.27.1 (yeu cau bo sung): mau CUNG go tu do (chi la thong tin tham khao, khong anh huong cong doan
-- khac) + moi dong mau chinh them 1 o Ghi chu.
IF COL_LENGTH('dbo.DonHangChiTietVai','TenMauTuDo') IS NULL
    ALTER TABLE DonHangChiTietVai ADD TenMauTuDo NVARCHAR(100) NULL;
IF COL_LENGTH('dbo.DonHangChiTietVai','GhiChu') IS NULL
    ALTER TABLE DonHangChiTietVai ADD GhiChu NVARCHAR(255) NULL;
GO

-- v5.27.1: mau go tu do -> DonHangChiTietVai.MauSacID doi sang NULLABLE (don moi co the khong gan mau
-- catalog). Idempotent (chi doi khi dang NOT NULL). Theo doi per-mau tien do KHONG dung cot nay nua.
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.DonHangChiTietVai') AND name = 'MauSacID' AND is_nullable = 0)
    ALTER TABLE DonHangChiTietVai ALTER COLUMN MauSacID INT NULL;
GO

PRINT '=== migration_v527.sql (Ra lenh SX - loai vai + mau tu do) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 27/178]  migration_v528.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [27/178] migration_v528.sql';
GO

/* ================================================================
   MIGRATION v5.28 (item 2) — PHIEU XUAT VAT TU (gop Phieu xuat Vai + Phieu xuat NPL)
   ----------------------------------------------------------------
   Nguoi dung chon Option 1 (gop THAT bang bang moi). 1 "Phieu xuat Vat tu" xuat CHUNG:
     - Vai CHINH + vai PHOI (theo tung CAY vai, KG) - rut ton VaiCay (qua vw_TonCayVai).
     - Phu kien / NPL (theo So luong) - rut ton phu kien (qua vw_TonKhoPhuKien).
   Mau cua vai CHINH tren phieu nay la mau THAT (tu DanhMucVai qua cay vai) -> chinh la khoa
   theo doi tien do Cat/May/Kho nhap theo mau (yeu cau nguoi dung: "MauSacID theo doi tien do se
   phu thuoc mau vai chinh theo phieu xuat vat tu"). Cong doan Cat lay cay vai da xuat cho don tu
   CA 2 nguon: PhieuXuatVaiChiTiet (cu) + PhieuXuatVatTuVai (moi) - se sua getVaiCayDaXuatChoDon()
   trong qlsx.js o buoc backend.

   Cach gop (Option 1) KHONG pha du lieu cu: 2 view ton kho (vw_TonCayVai, vw_TonKhoPhuKien) duoc
   TAO LAI de UNION them nguon xuat moi -> phieu cu (PhieuXuatVai/PhieuPhuKien) VAN tru ton nhu
   truoc, phieu moi cung tru ton. Cac man hinh "Phieu xuat kho vai" + "Phieu xuat phu kien" cu se
   duoc AN o buoc frontend (khong xoa route/bang - de doi soat lich su).

   Chay 1 lan. IDEMPOTENT. YEU CAU TIEN QUYET: schema.sql goc (co VaiCay/PhieuXuatVaiChiTiet/
   DanhMucPhuKien/PhieuPhuKien + 2 view tren) + migration_v5_chucnang.sql.
   ================================================================ */

USE QLNoiBo;
GO

/* ---------------- 1. PHIEU XUAT VAT TU (header + 2 bang chi tiet) ---------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'PhieuXuatVatTu')
BEGIN
    CREATE TABLE PhieuXuatVatTu (
        PhieuVatTuID INT IDENTITY(1,1) PRIMARY KEY,
        NgayXuat     DATE NOT NULL,
        MaDon        NVARCHAR(30) NULL,                                   -- so tham chieu tu do (tuy chon)
        DonHangID    INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),  -- gan don (tuy chon)
        NguoiNhan    NVARCHAR(100) NULL,
        MucDich      NVARCHAR(150) NULL,
        GhiChu       NVARCHAR(255) NULL,
        NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao PhieuXuatVatTu.';
END ELSE PRINT 'PhieuXuatVatTu da ton tai, bo qua.';
GO

-- Chi tiet VAI: moi dong = 1 cay vai (VaiCay) xuat, KieuVai = Chính/Phối, KGXuat.
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'PhieuXuatVatTuVai')
BEGIN
    CREATE TABLE PhieuXuatVatTuVai (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        PhieuVatTuID INT NOT NULL FOREIGN KEY REFERENCES PhieuXuatVatTu(PhieuVatTuID) ON DELETE CASCADE,
        CayID        INT NOT NULL FOREIGN KEY REFERENCES VaiCay(CayID),
        KieuVai      NVARCHAR(10) NOT NULL DEFAULT N'Chính',  -- Chính / Phối
        KGXuat       DECIMAL(10,2) NOT NULL
    );
    CREATE INDEX IX_PXVTVai_Phieu ON PhieuXuatVatTuVai(PhieuVatTuID);
    CREATE INDEX IX_PXVTVai_Cay ON PhieuXuatVatTuVai(CayID);
    PRINT 'Da tao PhieuXuatVatTuVai.';
END ELSE PRINT 'PhieuXuatVatTuVai da ton tai, bo qua.';
GO

-- Chi tiet PHU KIEN / NPL: moi dong = 1 phu kien, SoLuong + DonVi.
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'PhieuXuatVatTuPhuKien')
BEGIN
    CREATE TABLE PhieuXuatVatTuPhuKien (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        PhieuVatTuID INT NOT NULL FOREIGN KEY REFERENCES PhieuXuatVatTu(PhieuVatTuID) ON DELETE CASCADE,
        PhuKienID    INT NOT NULL FOREIGN KEY REFERENCES DanhMucPhuKien(PhuKienID),
        SoLuong      DECIMAL(14,2) NOT NULL,
        DonVi        NVARCHAR(30) NULL,
        GhiChu       NVARCHAR(255) NULL
    );
    CREATE INDEX IX_PXVTPk_Phieu ON PhieuXuatVatTuPhuKien(PhieuVatTuID);
    PRINT 'Da tao PhieuXuatVatTuPhuKien.';
END ELSE PRINT 'PhieuXuatVatTuPhuKien da ton tai, bo qua.';
GO

/* ---------------- 2. TAO LAI vw_TonCayVai - UNION them PhieuXuatVatTuVai ---------------- */
-- Ton cay vai = KGNhap - TONG KG da xuat qua CA 2 loai phieu (cu + moi). Phieu cu van tru ton nhu truoc.
IF OBJECT_ID('dbo.vw_TonCayVai', 'V') IS NOT NULL DROP VIEW dbo.vw_TonCayVai;
GO
CREATE VIEW vw_TonCayVai AS
SELECT
    c.CayID, c.MaCay, c.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau,
    c.KGNhap, ISNULL(x.KGXuatTong, 0) AS KGDaXuat,
    c.KGNhap - ISNULL(x.KGXuatTong, 0) AS KGCon,
    c.TrangThai, c.NgayNhap, c.ViTriKho, c.QRCode
FROM VaiCay c
JOIN DanhMucVai v ON v.VaiID = c.VaiID
LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
LEFT JOIN (
    SELECT CayID, SUM(KGXuat) AS KGXuatTong FROM (
        SELECT CayID, KGXuat FROM PhieuXuatVaiChiTiet
        UNION ALL
        SELECT CayID, KGXuat FROM PhieuXuatVatTuVai
    ) z GROUP BY CayID
) x ON x.CayID = c.CayID;
GO

/* ---------------- 3. TAO LAI vw_TonKhoPhuKien - UNION them PhieuXuatVatTuPhuKien (luon la Xuat) ---------------- */
IF OBJECT_ID('dbo.vw_TonKhoPhuKien', 'V') IS NOT NULL DROP VIEW dbo.vw_TonKhoPhuKien;
GO
CREATE VIEW vw_TonKhoPhuKien AS
SELECT
    dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.Size, dm.DonViCoBan,
    ISNULL(SUM(CASE WHEN m.Loai = N'Nhập' THEN m.SoLuong ELSE 0 END), 0) AS TongNhap,
    ISNULL(SUM(CASE WHEN m.Loai = N'Xuất' THEN m.SoLuong ELSE 0 END), 0) AS TongXuat,
    ISNULL(SUM(CASE WHEN m.Loai = N'Nhập' THEN m.SoLuong ELSE -m.SoLuong END), 0) AS TonKho
FROM DanhMucPhuKien dm
LEFT JOIN LoaiPhuKien lpk ON lpk.LoaiPhuKienID = dm.LoaiPhuKienID
LEFT JOIN (
    -- Nguon cu: phieu phu kien (Nhap/Xuat)
    SELECT ct.PhuKienID, p.LoaiPhieu AS Loai, ct.SoLuong
    FROM PhieuPhuKienChiTiet ct JOIN PhieuPhuKien p ON p.PhieuID = ct.PhieuID
    UNION ALL
    -- Nguon moi: phieu xuat vat tu (luon la Xuat)
    SELECT PhuKienID, N'Xuất' AS Loai, SoLuong FROM PhieuXuatVatTuPhuKien
) m ON m.PhuKienID = dm.PhuKienID
GROUP BY dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.Size, dm.DonViCoBan;
GO

/* ---------------- 4. Module VATTU + ChucNang + Permissions ---------------- */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'VATTU')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'VATTU', N'Xuất vật tư', 10);
GO
-- Cap quyen day du cho nhom 'Kho' (von quan ly xuat vai + phu kien); nhom khac = 0 (Admin bypass).
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID,
       CASE WHEN g.TenNhom = N'Kho' THEN 1 ELSE 0 END,
       CASE WHEN g.TenNhom = N'Kho' THEN 1 ELSE 0 END,
       CASE WHEN g.TenNhom = N'Kho' THEN 1 ELSE 0 END,
       CASE WHEN g.TenNhom = N'Kho' THEN 1 ELSE 0 END
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'VATTU' AND g.TenNhom <> N'Admin'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO
MERGE ChucNang AS t
USING (VALUES ('VATTU','xuatvattu', N'Phiếu xuất vật tư', 1)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v528.sql (Phieu xuat Vat tu) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 28/178]  migration_v530.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [28/178] migration_v530.sql';
GO

/* ================================================================
   MIGRATION v5.30 — Gia cong: hang muc + nhieu nha + SL nhan; cong doan "Nhan gia cong" (NGC)
   ----------------------------------------------------------------
   Theo yeu cau (Ghi nhan tien do):
   - Cong doan "Giao gia cong" (GC): tick giao gia cong -> chon HANG MUC gia cong (don gia lay tu Ky
     thuat, BO he so), duoi moi hang muc them NHIEU nha gia cong + so luong tung nha. => them cot
     HangMucGiaCongID vao DonHangChiTietNhaGiaCong (moi dong = 1 nha thuoc 1 hang muc, don gia dung
     chung cua hang muc do lay tu DonHangHangMucGiaCong - chi xem).
   - Cong doan MOI "Nhan gia cong" (NGC) sau GC: hien cac nha da giao + SL giao, nhap SL NHAN.
     => them cot SoLuongNhan vao DonHangChiTietNhaGiaCong + them cong doan NGC vao CongDoanSanXuat.
   - He so o "Don gia Giao gia cong" (HangMucGiaCong.HeSoMacDinh / DonHangHangMucGiaCong.HeSo) chi bo
     KHOI GIAO DIEN, cot DB giu nguyen (mo coi) de khong mat du lieu / khong can migration pha.

   Chay 1 lan. IDEMPOTENT. YEU CAU: da co DonHangChiTietNhaGiaCong (migration_v513/v519/v524) +
   HangMucGiaCong/DonHangHangMucGiaCong (migration_v524) + CongDoanSanXuat.
   ================================================================ */
USE QLNoiBo;
GO

/* ---------------- 1. DonHangChiTietNhaGiaCong: + HangMucGiaCongID, + SoLuongNhan ---------------- */
IF COL_LENGTH('DonHangChiTietNhaGiaCong', 'HangMucGiaCongID') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietNhaGiaCong ADD HangMucGiaCongID INT NULL
        FOREIGN KEY REFERENCES HangMucGiaCong(HangMucGiaCongID);
    PRINT 'Da them cot DonHangChiTietNhaGiaCong.HangMucGiaCongID.';
END ELSE PRINT 'Cot HangMucGiaCongID da ton tai, bo qua.';
GO

IF COL_LENGTH('DonHangChiTietNhaGiaCong', 'SoLuongNhan') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietNhaGiaCong ADD SoLuongNhan INT NULL;
    PRINT 'Da them cot DonHangChiTietNhaGiaCong.SoLuongNhan.';
END ELSE PRINT 'Cot SoLuongNhan da ton tai, bo qua.';
GO

/* ---------------- 2. Cong doan moi 'NGC' (Nhan gia cong) - ThuTu 40, ngay sau GC(30), truoc MAY(70) --------- */
IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'NGC')
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan, LaHeThong) VALUES (N'Nhận gia công', 40, N'NGC', 1);
GO

PRINT '=== migration_v530.sql hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 29/178]  migration_v531.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [29/178] migration_v531.sql';
GO

/* ================================================================
   MIGRATION v5.31 — Fix cot DonHangChiTietVai (loi tao don hang) + Kieu vai o Phieu xuat kho + bo GNGC/NNGC
   ----------------------------------------------------------------
   1. FIX LOI "Invalid column name 'GhiChu'" khi tao/luu lenh san xuat: dam bao DonHangChiTietVai co du
      cac cot v5.27.1 (TenLoaiVaiTuDo / TenMauTuDo / GhiChu, MauSacID nullable). Loi xay ra khi da deploy
      code v5.27.1 nhung DB moi chi chay migration_v527 ban CU (chi co TenLoaiVaiTuDo). Doan nay lap lai
      y het migration_v527 (idempotent) - chay v531 la du de het loi, khong can tim lai v527.
   2. Phieu xuat kho vai: them cot KieuVai (Chính/Phối) cho tung cay tren phieu xuat.
   3. (Cong doan GNGC/NNGC cu - neu con trong CongDoanSanXuat cua DB - se duoc AN o tang code, khong xoa
      dong DB de tranh loi khoa ngoai/lich su; xem MA_CONG_DOAN_BO_QUA trong qlsx.js + loc dropdown.)

   Chay 1 lan. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

/* ---------------- 1. FIX cot DonHangChiTietVai (v5.27.1) ---------------- */
IF COL_LENGTH('dbo.DonHangChiTietVai','TenLoaiVaiTuDo') IS NULL
    ALTER TABLE DonHangChiTietVai ADD TenLoaiVaiTuDo NVARCHAR(150) NULL;
IF COL_LENGTH('dbo.DonHangChiTietVai','TenMauTuDo') IS NULL
    ALTER TABLE DonHangChiTietVai ADD TenMauTuDo NVARCHAR(100) NULL;
IF COL_LENGTH('dbo.DonHangChiTietVai','GhiChu') IS NULL
    ALTER TABLE DonHangChiTietVai ADD GhiChu NVARCHAR(255) NULL;
GO
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.DonHangChiTietVai') AND name = 'MauSacID' AND is_nullable = 0)
    ALTER TABLE DonHangChiTietVai ALTER COLUMN MauSacID INT NULL;
GO

/* ---------------- 2. Phieu xuat kho vai: cot KieuVai (Chính/Phối) ---------------- */
IF COL_LENGTH('dbo.PhieuXuatVaiChiTiet','KieuVai') IS NULL
    ALTER TABLE PhieuXuatVaiChiTiet ADD KieuVai NVARCHAR(10) NULL;   -- Chính / Phối (NULL = coi nhu Chính)
GO

PRINT '=== migration_v531.sql hoan tat (fix DonHangChiTietVai + KieuVai phieu xuat kho) ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 30/178]  migration_v532.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [30/178] migration_v532.sql';
GO

/* ================================================================
   MIGRATION v5.32 — In thêu thành 2 công đoạn (Giao/Nhận nhà in thêu), chèn sau Cắt trước Giao gia công
   ----------------------------------------------------------------
   Theo yeu cau: "Giao nha in theu" + "Nhan nha in theu" tro thanh 2 CONG DOAN trong Ghi nhan tien do
   (thay cho 2 tab rieng cu, se bo o frontend). Moi don CHON DUOC NHIEU nha in theu, moi nha co SL giao
   (cong doan Giao) + SL nhan (cong doan Nhan). Hien tong SL ban cat mau chinh o cong doan Giao (tham khao).

   - Bang moi DonHangNhaInTheu: nhieu dong/don (1 dong = 1 nha in theu + SL giao + SL nhan).
   - 2 cong doan moi: GIT (Giao in theu, ThuTu 22) + NIT (Nhan in theu, ThuTu 24) - nam GIUA Cat(20) va
     Giao gia cong GC(30). Luong: ... Cat -> Giao in theu -> Nhan in theu -> Giao gia cong -> ...
   - Cot cu DonHangSanXuat.NhaInID/NgayGiaoIn/NgayNhanIn GIU LAI (mo coi) cho lich su don cu + bao cao in.

   Chay 1 lan. IDEMPOTENT. YEU CAU: schema.sql (co NhaGiaCong, DonHangSanXuat, CongDoanSanXuat).
   ================================================================ */
USE QLNoiBo;
GO

/* ---------------- 1. Bang DonHangNhaInTheu (nhieu nha in theu / don) ---------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DonHangNhaInTheu')
BEGIN
    CREATE TABLE DonHangNhaInTheu (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID   INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        NhaInID     INT NOT NULL FOREIGN KEY REFERENCES NhaGiaCong(NhaGiaCongID),
        SoLuongGiao INT NULL,
        SoLuongNhan INT NULL,
        GhiChu      NVARCHAR(255) NULL,
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_DHNhaInTheu_Don ON DonHangNhaInTheu(DonHangID);
    PRINT 'Da tao DonHangNhaInTheu.';
END ELSE PRINT 'DonHangNhaInTheu da ton tai, bo qua.';
GO

/* ---------------- 2. 2 cong doan moi GIT + NIT (giua Cat 20 va GC 30) ---------------- */
IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'GIT')
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan, LaHeThong) VALUES (N'Giao in thêu', 22, N'GIT', 1);
IF NOT EXISTS (SELECT 1 FROM CongDoanSanXuat WHERE MaCongDoan = N'NIT')
    INSERT INTO CongDoanSanXuat (TenCongDoan, ThuTu, MaCongDoan, LaHeThong) VALUES (N'Nhận in thêu', 24, N'NIT', 1);
GO

PRINT '=== migration_v532.sql hoan tat (in theu 2 cong doan + DonHangNhaInTheu) ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 31/178]  migration_v533.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [31/178] migration_v533.sql';
GO

/* ================================================================
   MIGRATION v5.33 — Cờ "Có in thêu" cho đơn hàng (bỏ qua công đoạn GIT/NIT nếu không in thêu)
   ----------------------------------------------------------------
   Theo yeu cau: don KHONG in theu thi bo qua 2 cong doan Giao/Nhan in theu (GIT/NIT), chuyen thang tu
   Cat sang Giao gia cong. Them cot bit CoInTheu tren DonHangSanXuat (mac dinh 0 = khong in theu).
   tinhNextStage() (qlsx.js) se bo qua GIT/NIT khi CoInTheu = 0; dropdown Ghi nhan tien do cung an GIT/NIT
   khi don khong in theu. Khai bao CoInTheu o "Ra lenh san xuat" (tao/sua don).

   Chay 1 lan. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'CoInTheu') IS NULL
    ALTER TABLE DonHangSanXuat ADD CoInTheu BIT NOT NULL DEFAULT 0;
GO

PRINT '=== migration_v533.sql hoan tat (them DonHangSanXuat.CoInTheu) ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 32/178]  migration_v534.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [32/178] migration_v534.sql';
GO

/* ================================================================
   MIGRATION v5.34 (Giai doan A) — Bang ke ban thanh pham (BTP)
   ----------------------------------------------------------------
   Chuc nang moi "Bang ke ban thanh pham" theo BANGKEBANTHANHPHAM.xlsx: bang luoi
     - Cot Size (them tu do, giong Thong so do).
     - Hang = MAU VAI CHINH lay tu cong doan Cat (cay vai Chinh -> DanhMucVai.MauSacID -> mau).
     - So lop dien san TU CONG DOAN CAT: tong TienDoCatChiTietCay.SoLuongLop cua cac cay CHINH cung mau
       (cay Chinh xac dinh qua PhieuXuatVaiChiTiet.KieuVai = N'Chính'; 1 mau nhieu ma cay -> cong don).
     - Moi o = so lop (sua duoc). Tong cong theo hang = tong cac o. Co Xem/In + Tao/Ap mau.

   Luu luoi dang JSON (ColsJson/RowsJson) cho don gian - bang la phieu in, khong truy van theo o.
   Chay 1 lan. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'BangKeBanThanhPham')
BEGIN
    CREATE TABLE BangKeBanThanhPham (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID   INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,  -- NULL = tai lieu mau
        MaHang      NVARCHAR(100) NULL,
        NgayCapNhat DATE NULL,
        GhiChu      NVARCHAR(255) NULL,
        LaMau       BIT NOT NULL DEFAULT 0,
        TenMau      NVARCHAR(150) NULL,
        ColsJson    NVARCHAR(MAX) NULL,   -- ["2","3",...] danh sach ten cot size
        RowsJson    NVARCHAR(MAX) NULL,   -- [{mauSacId, tenMau, ghiChu, values:["54",...]}]
        NguoiLapID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt   DATETIME2 NULL
    );
    -- Moi don hang chi 1 bang ke (mau thi DonHangID NULL, khong ap rang buoc).
    CREATE UNIQUE INDEX UX_BangKeBTP_Don ON BangKeBanThanhPham(DonHangID) WHERE DonHangID IS NOT NULL;
    PRINT 'Da tao BangKeBanThanhPham.';
END ELSE PRINT 'BangKeBanThanhPham da ton tai, bo qua.';
GO

/* ChucNang 'bangkebtp' (QLSX) */
MERGE ChucNang AS t
USING (VALUES ('QLSX','bangkebtp', N'Bảng kê bán thành phẩm', 7)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v534.sql (Bang ke ban thanh pham) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 33/178]  migration_v534b.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [33/178] migration_v534b.sql';
GO

/* ================================================================
   MIGRATION v5.34b (Giai doan B2) — Don gia cong doan may (model MOI)
   ----------------------------------------------------------------
   Muc 4.3: bang don gia cong doan may theo don hang, model MOI (khac DonHangCongDoanMay cu):
     Ten cong doan (tu do) / Giay gio (so) / He so cong doan (so) / He so cong nhan (mac dinh 4) /
     Thanh tien = Giay gio x He so cong doan x He so cong nhan.
   Nhieu dong / don. Thanh tien la cot TINH (PERSISTED) dung cho tinh luong khoan may (Giai doan C:
   luong = SL x Thanh tien). Nhap tai "Tài liệu may/Đóng gói" > "Đơn giá công đoạn may".
   Chay 1 lan. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DonHangDonGiaCongDoanMay')
BEGIN
    CREATE TABLE DonHangDonGiaCongDoanMay (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID    INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        TenCongDoan  NVARCHAR(150) NOT NULL,
        GiayGio      DECIMAL(14,4) NULL,
        HeSoCongDoan DECIMAL(14,4) NULL,
        HeSoCongNhan DECIMAL(14,4) NOT NULL DEFAULT 4,
        ThuTu        INT NOT NULL DEFAULT 0,
        ThanhTien    AS (ISNULL(GiayGio,0) * ISNULL(HeSoCongDoan,0) * ISNULL(HeSoCongNhan,0)) PERSISTED,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_DGCDMay_Don ON DonHangDonGiaCongDoanMay(DonHangID);
    PRINT 'Da tao DonHangDonGiaCongDoanMay.';
END ELSE PRINT 'DonHangDonGiaCongDoanMay da ton tai, bo qua.';
GO

PRINT '=== migration_v534b.sql (Don gia cong doan may model moi) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 34/178]  migration_v534c.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [34/178] migration_v534c.sql';
GO

/* ================================================================
   MIGRATION v5.34c (Giai doan B2) — Quy cach dong goi + Tai lieu in theu
   ----------------------------------------------------------------
   1) Tong quat hoa TaiLieuMoTaSanPham bang cot Loai de dung lai l/editor "Mo ta san pham"
      cho 3 loai tai lieu anh-luoi:
        'motasp'         = Mo ta duong may  (Tai lieu may)      -- du lieu cu mac dinh
        'quycach'        = Quy cach dong goi (Tai lieu may)
        'hinhanhinthue'  = Hinh anh mo ta in/theu (Tai lieu in theu)
      Doi UNIQUE tu (DonHangID) sang (DonHangID, Loai) de moi don co ca 3 loai.
   2) Bang DonHangDonGiaInThe — don gia in theu theo don (nhieu dong): Ten (tu do) / DonGia.
   Chay 1 lan. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

/* --- 1) TaiLieuMoTaSanPham.Loai --- */
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TaiLieuMoTaSanPham') AND name = 'Loai')
BEGIN
    ALTER TABLE TaiLieuMoTaSanPham ADD Loai NVARCHAR(30) NOT NULL DEFAULT 'motasp';
    PRINT 'Da them cot Loai vao TaiLieuMoTaSanPham (mac dinh motasp).';
END ELSE PRINT 'Cot Loai da ton tai, bo qua.';
GO

/* Go UNIQUE cu chi tren DonHangID (neu co) roi tao UNIQUE (DonHangID, Loai). */
DECLARE @uq NVARCHAR(200);
SELECT @uq = i.name FROM sys.indexes i
  WHERE i.object_id = OBJECT_ID('TaiLieuMoTaSanPham') AND i.is_unique = 1 AND i.name LIKE '%DonHang%'
    AND (SELECT COUNT(*) FROM sys.index_columns ic WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id) = 1;
IF @uq IS NOT NULL
BEGIN
    EXEC('DROP INDEX ' + @uq + ' ON TaiLieuMoTaSanPham;');
    PRINT 'Da go UNIQUE cu (chi DonHangID).';
END
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('TaiLieuMoTaSanPham') AND name = 'UX_TLMoTa_Don_Loai')
BEGIN
    CREATE UNIQUE INDEX UX_TLMoTa_Don_Loai ON TaiLieuMoTaSanPham(DonHangID, Loai);
    PRINT 'Da tao UNIQUE (DonHangID, Loai).';
END ELSE PRINT 'UNIQUE (DonHangID, Loai) da ton tai, bo qua.';
GO

/* --- 2) DonHangDonGiaInThe --- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DonHangDonGiaInThe')
BEGIN
    CREATE TABLE DonHangDonGiaInThe (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        Ten       NVARCHAR(200) NOT NULL,
        DonGia    DECIMAL(14,2) NULL,
        ThuTu     INT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_DGInThe_Don ON DonHangDonGiaInThe(DonHangID);
    PRINT 'Da tao DonHangDonGiaInThe.';
END ELSE PRINT 'DonHangDonGiaInThe da ton tai, bo qua.';
GO

PRINT '=== migration_v534c.sql (Quy cach dong goi + Tai lieu in theu) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 35/178]  migration_v534d.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [35/178] migration_v534d.sql';
GO

/* ================================================================
   MIGRATION v5.34d (Giai doan C) — May giao viec theo don gia cong doan may MOI + luong = SL x Thanh tien
   ----------------------------------------------------------------
   Bang moi DonHangDonGiaCongDoanMay (v534b) khong co CongDoanMayID (dinh danh bang ID + TenCongDoan tu do),
   trong khi PhanCongMay (phan cong NV+SL) tham chieu CongDoanMayID. => Them cot noi:
     PhanCongMay.DonGiaCongDoanMayID -> DonHangDonGiaCongDoanMay(ID)  (nullable, dong cu van dung CongDoanMayID).
   Payroll doc dual-path: uu tien dong-gia-moi (SL x ThanhTien), fallback model cu (SL x DonGia x HeSo).
   Chay 1 lan. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('PhanCongMay') AND name = 'DonGiaCongDoanMayID')
BEGIN
    ALTER TABLE PhanCongMay ADD DonGiaCongDoanMayID INT NULL
        FOREIGN KEY REFERENCES DonHangDonGiaCongDoanMay(ID);
    PRINT 'Da them cot PhanCongMay.DonGiaCongDoanMayID (FK -> DonHangDonGiaCongDoanMay).';
END ELSE PRINT 'Cot PhanCongMay.DonGiaCongDoanMayID da ton tai, bo qua.';
GO

PRINT '=== migration_v534d.sql (May giao viec theo don gia moi + luong SL x Thanh tien) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 36/178]  migration_v534e.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [36/178] migration_v534e.sql';
GO

/* ================================================================
   MIGRATION v5.34e (Giai doan B, "Tao mau") — them Tao/Ap/Quan ly MAU cho
   Thong so ky thuat (thongsodo) + Mo ta duong may/Quy cach dong goi (motasp/quycach).
   ----------------------------------------------------------------
   Mirror pattern TaiLieuKyThuatChung: mau = LaMau=1 + DonHangID NULL. Phai:
     - DonHangID -> NULL (dang NOT NULL).
     - Them LaMau BIT + TenMau NVARCHAR.
     - Doi unique index sang FILTERED (WHERE LaMau=0) de nhieu mau (DonHangID NULL) khong dung nhau,
       don hang van chi 1 ban that.
   TaiLieuMoTaSanPham co them cot Loai (v534c) -> unique van la (DonHangID, Loai) nhung LOC WHERE LaMau=0.
   Chay 1 lan. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

/* ===== 1) TaiLieuThongSoDo ===== */
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_TLTSD_DonHang' AND object_id = OBJECT_ID('TaiLieuThongSoDo'))
BEGIN
    DROP INDEX UQ_TLTSD_DonHang ON TaiLieuThongSoDo;
    PRINT 'Da go UQ_TLTSD_DonHang (unfiltered).';
END
GO
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TaiLieuThongSoDo') AND name = 'DonHangID' AND is_nullable = 0)
BEGIN
    ALTER TABLE TaiLieuThongSoDo ALTER COLUMN DonHangID INT NULL;
    PRINT 'TaiLieuThongSoDo.DonHangID -> NULL.';
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TaiLieuThongSoDo') AND name = 'LaMau')
    ALTER TABLE TaiLieuThongSoDo ADD LaMau BIT NOT NULL DEFAULT 0;
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TaiLieuThongSoDo') AND name = 'TenMau')
    ALTER TABLE TaiLieuThongSoDo ADD TenMau NVARCHAR(255) NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TLTSD_Don_Real' AND object_id = OBJECT_ID('TaiLieuThongSoDo'))
    CREATE UNIQUE INDEX UX_TLTSD_Don_Real ON TaiLieuThongSoDo(DonHangID) WHERE LaMau = 0;
GO
PRINT '=== TaiLieuThongSoDo san sang cho mau ===';
GO

/* ===== 2) TaiLieuMoTaSanPham (motasp/quycach/hinhanhinthue) ===== */
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TLMoTa_Don_Loai' AND object_id = OBJECT_ID('TaiLieuMoTaSanPham'))
BEGIN
    DROP INDEX UX_TLMoTa_Don_Loai ON TaiLieuMoTaSanPham;
    PRINT 'Da go UX_TLMoTa_Don_Loai (unfiltered).';
END
GO
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TaiLieuMoTaSanPham') AND name = 'DonHangID' AND is_nullable = 0)
BEGIN
    ALTER TABLE TaiLieuMoTaSanPham ALTER COLUMN DonHangID INT NULL;
    PRINT 'TaiLieuMoTaSanPham.DonHangID -> NULL.';
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TaiLieuMoTaSanPham') AND name = 'LaMau')
    ALTER TABLE TaiLieuMoTaSanPham ADD LaMau BIT NOT NULL DEFAULT 0;
GO
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('TaiLieuMoTaSanPham') AND name = 'TenMau')
    ALTER TABLE TaiLieuMoTaSanPham ADD TenMau NVARCHAR(255) NULL;
GO
-- Unique CHI ap cho ban that (LaMau=0): moi don 1 ban / 1 loai. Mau (LaMau=1, DonHangID NULL) khong bi rang buoc.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TLMoTa_Don_Loai_Real' AND object_id = OBJECT_ID('TaiLieuMoTaSanPham'))
    CREATE UNIQUE INDEX UX_TLMoTa_Don_Loai_Real ON TaiLieuMoTaSanPham(DonHangID, Loai) WHERE LaMau = 0;
GO
PRINT '=== TaiLieuMoTaSanPham san sang cho mau ===';
GO

PRINT '=== migration_v534e.sql (Tao mau cho Thong so/Mo ta/Quy cach) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 37/178]  migration_v600.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [37/178] migration_v600.sql';
GO

/* ================================================================
   MIGRATION v6.0 (Phase 1) — PHAN HE QUAN LY NHAN SU (HRM)
   ----------------------------------------------------------------
   Bo sung phan he MOI "Quan ly nhan su" (module code 'HRM'). KHONG dung cham
   QLSX / Kho / Phu kien - chi THEM bang/cot moi, khong sua logic cu.

   Nguyen tac thiet ke:
   - MO RONG bang NhanVien da co (them cac truong ho so nhan su chuan) - TUYET DOI
     KHONG tao bang nhan vien moi. NhanVien da duoc QLSX dung (phan cong may/cat,
     PhanCongMay.NhanVienID...), tao bang song song se gay trung lap + lech du lieu.
   - Cot TrangThai cu (CHECK IN N'Dang lam'/N'Da nghi', QLSX loc theo do) GIU NGUYEN,
     KHONG doi. Trang thai lao dong HR chi tiet (Thu viec/Chinh thuc/Da nghi viec)
     dung 1 cot MOI 'TrangThaiLaoDong' de khong pha CHECK cu + khong lam hong QLSX.
   - Them Users.NhanVienID (FK) - nen mong cho "nhan vien dang nhap xem luong cua minh"
     o cac Phase Payroll sau. Nullable, khong bat buoc, khong anh huong dang nhap hien tai.
   - 4 bang moi luu vet lich su: HopDongLaoDong, PhuLucHopDong, QuyetDinhNhanSu,
     ThanhLyHopDong.
   - Seed Module 'HRM' + 5 ChucNang (hoso/hopdong/phuluc/quyetdinh/thanhly) khop key
     getTabs() ben frontend + hang Permissions (mac dinh 0 cho moi nhom tru Admin -
     du lieu nhan su nhay cam, Admin vao "Ma tran phan quyen" cap sau khi can).

   Chay 1 lan. IDEMPOTENT - chay lai khong tao trung, khong loi.
   YEU CAU TIEN QUYET: schema.sql goc + migration_v5_chucnang.sql (co bang
   ChucNang / ChucNangPermissions / Modules / Permissions / Groups / NhanVien / Users).
   ================================================================ */

USE QLNoiBo;
GO

/* ----------------------------------------------------------------
   1. MO RONG BANG NhanVien - them cac truong HO SO NHAN SU
   (moi cot deu NULLable + guard COL_LENGTH de chay lai an toan)
   ---------------------------------------------------------------- */
-- Thong tin ca nhan
IF COL_LENGTH('dbo.NhanVien','NgaySinh')        IS NULL ALTER TABLE NhanVien ADD NgaySinh DATE NULL;
IF COL_LENGTH('dbo.NhanVien','GioiTinh')        IS NULL ALTER TABLE NhanVien ADD GioiTinh NVARCHAR(10) NULL;      -- Nam / Nu / Khac
IF COL_LENGTH('dbo.NhanVien','SoCCCD')          IS NULL ALTER TABLE NhanVien ADD SoCCCD NVARCHAR(20) NULL;        -- CMND / CCCD
IF COL_LENGTH('dbo.NhanVien','NgayCapCCCD')     IS NULL ALTER TABLE NhanVien ADD NgayCapCCCD DATE NULL;
IF COL_LENGTH('dbo.NhanVien','NoiCapCCCD')      IS NULL ALTER TABLE NhanVien ADD NoiCapCCCD NVARCHAR(150) NULL;
IF COL_LENGTH('dbo.NhanVien','Email')           IS NULL ALTER TABLE NhanVien ADD Email NVARCHAR(100) NULL;
IF COL_LENGTH('dbo.NhanVien','DiaChi')          IS NULL ALTER TABLE NhanVien ADD DiaChi NVARCHAR(255) NULL;       -- dia chi cu tru (dung cho HDLD)
-- Thong tin cong viec
IF COL_LENGTH('dbo.NhanVien','ChucVu')          IS NULL ALTER TABLE NhanVien ADD ChucVu NVARCHAR(100) NULL;
IF COL_LENGTH('dbo.NhanVien','ChuyenMon')       IS NULL ALTER TABLE NhanVien ADD ChuyenMon NVARCHAR(150) NULL;
IF COL_LENGTH('dbo.NhanVien','TrangThaiLaoDong') IS NULL ALTER TABLE NhanVien ADD TrangThaiLaoDong NVARCHAR(30) NULL; -- Thu viec / Chinh thuc / Da nghi viec
IF COL_LENGTH('dbo.NhanVien','SoNguoiPhuThuoc') IS NULL ALTER TABLE NhanVien ADD SoNguoiPhuThuoc INT NULL;        -- so NPT (giam tru thue TNCN)
-- Thong tin tai khoan / thue / BHXH
IF COL_LENGTH('dbo.NhanVien','SoTaiKhoanNH')    IS NULL ALTER TABLE NhanVien ADD SoTaiKhoanNH NVARCHAR(50) NULL;
IF COL_LENGTH('dbo.NhanVien','TenNganHang')     IS NULL ALTER TABLE NhanVien ADD TenNganHang NVARCHAR(150) NULL;
IF COL_LENGTH('dbo.NhanVien','ChiNhanhNH')      IS NULL ALTER TABLE NhanVien ADD ChiNhanhNH NVARCHAR(150) NULL;   -- dung cho file chuyen khoan CK
IF COL_LENGTH('dbo.NhanVien','MaSoThueCaNhan')  IS NULL ALTER TABLE NhanVien ADD MaSoThueCaNhan NVARCHAR(30) NULL;
IF COL_LENGTH('dbo.NhanVien','NgayCapMST')      IS NULL ALTER TABLE NhanVien ADD NgayCapMST DATE NULL;
IF COL_LENGTH('dbo.NhanVien','SoSoBHXH')        IS NULL ALTER TABLE NhanVien ADD SoSoBHXH NVARCHAR(30) NULL;
GO

-- Backfill: nhan vien DA co truoc migration nay coi nhu 'Chinh thuc' (tranh de trong).
UPDATE NhanVien SET TrangThaiLaoDong = N'Chính thức' WHERE TrangThaiLaoDong IS NULL;
GO

/* ----------------------------------------------------------------
   2. LIEN KET Users -> NhanVien (nen mong cho self-service xem luong)
   ---------------------------------------------------------------- */
IF COL_LENGTH('dbo.Users','NhanVienID') IS NULL
    ALTER TABLE Users ADD NhanVienID INT NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Users_NhanVien')
    ALTER TABLE Users ADD CONSTRAINT FK_Users_NhanVien
        FOREIGN KEY (NhanVienID) REFERENCES NhanVien(NhanVienID);
GO

/* ----------------------------------------------------------------
   3. HOP DONG LAO DONG
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'HopDongLaoDong')
BEGIN
    CREATE TABLE HopDongLaoDong (
        HopDongID     INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID    INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        SoHopDong     NVARCHAR(50) NULL,
        LoaiHopDong   NVARCHAR(50) NOT NULL DEFAULT N'Xác định thời hạn',  -- Thu viec / Xac dinh thoi han / Khong xac dinh thoi han
        TuNgay        DATE NULL,
        DenNgay       DATE NULL,                                            -- NULL = khong xac dinh thoi han
        ChucVu        NVARCHAR(100) NULL,
        NoiLamViec    NVARCHAR(150) NULL,
        LuongCoBan    DECIMAL(14,2) NULL,                                   -- LUONG CB - can cu tinh luong cong nhat + BHXH
        HeSoLuong     DECIMAL(10,4) NULL,
        PhuCapAnCa    DECIMAL(14,2) NULL,                                   -- an ca (mien thue)
        PhuCapTrangPhuc DECIMAL(14,2) NULL,                                 -- trang phuc (mien thue)
        PhuCapXangXe  DECIMAL(14,2) NULL,                                   -- xang xe (chiu thue)
        PhuCapDienThoai DECIMAL(14,2) NULL,                                 -- dien thoai (chiu thue)
        TrangThai     NVARCHAR(30) NOT NULL DEFAULT N'Hiệu lực',           -- Hieu luc / Het han / Da thanh ly
        FileDinhKem   NVARCHAR(500) NULL,                                   -- ban scan (tuy chon)
        GhiChu        NVARCHAR(500) NULL,
        NguoiTaoID    INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_HopDongLaoDong_NhanVien ON HopDongLaoDong(NhanVienID);
    PRINT 'Da tao bang HopDongLaoDong.';
END ELSE PRINT 'Bang HopDongLaoDong da ton tai, bo qua.';
GO

/* ----------------------------------------------------------------
   4. PHU LUC HOP DONG (luu vet thay doi luong / vi tri / dieu khoan)
   Chi tham chieu HopDongLaoDong (khong tham chieu truc tiep NhanVien de
   tranh nhieu duong cascade ve NhanVien).
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'PhuLucHopDong')
BEGIN
    CREATE TABLE PhuLucHopDong (
        PhuLucID       INT IDENTITY(1,1) PRIMARY KEY,
        HopDongID      INT NOT NULL FOREIGN KEY REFERENCES HopDongLaoDong(HopDongID) ON DELETE CASCADE,
        SoPhuLuc       NVARCHAR(50) NULL,
        NgayKy         DATE NULL,
        NgayHieuLuc    DATE NULL,
        NoiDungThayDoi NVARCHAR(MAX) NULL,
        LuongCoBanMoi  DECIMAL(14,2) NULL,
        ChucVuMoi      NVARCHAR(100) NULL,
        FileDinhKem    NVARCHAR(500) NULL,
        GhiChu         NVARCHAR(500) NULL,
        NguoiTaoID     INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_PhuLucHopDong_HopDong ON PhuLucHopDong(HopDongID);
    PRINT 'Da tao bang PhuLucHopDong.';
END ELSE PRINT 'Bang PhuLucHopDong da ton tai, bo qua.';
GO

/* ----------------------------------------------------------------
   5. QUYET DINH NHAN SU (tang luong / khen thuong / ky luat / bo nhiem / dieu chuyen)
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'QuyetDinhNhanSu')
BEGIN
    CREATE TABLE QuyetDinhNhanSu (
        QuyetDinhID    INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID     INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        SoQuyetDinh    NVARCHAR(50) NULL,
        LoaiQuyetDinh  NVARCHAR(50) NOT NULL,                 -- Tang luong / Khen thuong / Ky luat / Bo nhiem / Dieu chuyen
        NgayHieuLuc    DATE NULL,
        NoiDung        NVARCHAR(MAX) NULL,
        GiaTriCu       NVARCHAR(200) NULL,                    -- vd luong cu / chuc vu cu
        GiaTriMoi      NVARCHAR(200) NULL,                    -- vd luong moi / chuc vu moi
        FileDinhKem    NVARCHAR(500) NULL,
        GhiChu         NVARCHAR(500) NULL,
        NguoiTaoID     INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_QuyetDinhNhanSu_NhanVien ON QuyetDinhNhanSu(NhanVienID);
    PRINT 'Da tao bang QuyetDinhNhanSu.';
END ELSE PRINT 'Bang QuyetDinhNhanSu da ton tai, bo qua.';
GO

/* ----------------------------------------------------------------
   6. THANH LY HOP DONG (nghi viec)
   NhanVienID: cascade. HopDongID: KHONG cascade (tranh nhieu duong cascade
   ve NhanVien -> loi "multiple cascade paths"); dung NO ACTION + nullable.
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ThanhLyHopDong')
BEGIN
    CREATE TABLE ThanhLyHopDong (
        ThanhLyID         INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID        INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        HopDongID         INT NULL FOREIGN KEY REFERENCES HopDongLaoDong(HopDongID),  -- NO ACTION co y
        NgayNghiViec      DATE NOT NULL,
        LyDoNghi          NVARCHAR(500) NULL,
        TroCap            DECIMAL(14,2) NULL,                  -- tro cap thoi viec
        KhauTru           DECIMAL(14,2) NULL,                  -- khau tru khi nghi
        TrangThaiBanGiao  NVARCHAR(50) NULL DEFAULT N'Chưa bàn giao', -- Chua ban giao / Dang ban giao / Da ban giao
        FileDinhKem       NVARCHAR(500) NULL,
        GhiChu            NVARCHAR(500) NULL,
        NguoiTaoID        INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt         DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_ThanhLyHopDong_NhanVien ON ThanhLyHopDong(NhanVienID);
    PRINT 'Da tao bang ThanhLyHopDong.';
END ELSE PRINT 'Bang ThanhLyHopDong da ton tai, bo qua.';
GO

/* ----------------------------------------------------------------
   7. SEED Module 'HRM' + Permissions (mac dinh chi Admin thay)
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'HRM')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'HRM', N'Quản lý nhân sự', 7);
GO

-- Tao hang Permissions cho moi nhom (tru Admin) voi TAT CA = 0, de module hien trong
-- "Ma tran phan quyen" nhung mac dinh khong nhom nao thay (du lieu nhan su nhay cam).
-- Admin (IsAdmin=1) bo qua bang Permissions nen luon thay.
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'HRM' AND g.TenNhom <> N'Admin'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO

/* ----------------------------------------------------------------
   8. SEED ChucNang cho HRM (khop dung key getTabs() cua module.hrm.js)
   ---------------------------------------------------------------- */
MERGE ChucNang AS t
USING (VALUES
    ('HRM','hoso',      N'Hồ sơ nhân sự',     1),
    ('HRM','hopdong',   N'Hợp đồng lao động', 2),
    ('HRM','phuluc',    N'Phụ lục hợp đồng',  3),
    ('HRM','quyetdinh', N'Quyết định nhân sự',4),
    ('HRM','thanhly',   N'Thanh lý hợp đồng', 5)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v600.sql (HRM Phase 1) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 38/178]  migration_v610.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [38/178] migration_v610.sql';
GO

/* ================================================================
   MIGRATION v6.1 (Payroll Phase 2) — CAU HINH LUONG + CHAM CONG + BANG LUONG CONG NHAT
   ----------------------------------------------------------------
   Phan he MOI 'PAYROLL' (Tinh luong). Phase 2 phu trach: cau hinh hang so luong,
   bieu thue TNCN, cong chuan thang, may cham cong (ket noi IP/port), bang cham cong,
   va bang luong CONG NHAT (tinh theo cong thuc BANG LUONG cua file luong.xlsm).
   Cac mo hinh luong khac (khoan may / gia cong / in theu) o cac Phase sau.

   Nguyen tac:
   - Hang so luong (BHXH/BHYT/BHTN, giam tru, gio chuan, he so tang ca, bieu thue) deu
     CAU HINH DUOC (bang CauHinhLuong + BacThueTNCN + CongChuanThang) - KHONG hard-code
     trong code (so lieu cong ty MOYN dang dung khac luat: giam tru 15.5tr/6.2tr, bieu
     thue 5 bac tuy chinh - seed sang mac dinh theo dung file, sua duoc sau).
   - Cham cong: ho tro ket noi may cham cong theo IP+Port (mac dinh giao thuc ZKTeco,
     cong 4370) + import file, luu raw punch (ChamCongRaw) roi tong hop thanh ngay
     (ChamCongNgay). Map ma tren may -> nhan vien qua cot moi NhanVien.MaChamCong.
   - Bang luong = header (BangLuong theo Nam/Thang/Loai) + chi tiet (BangLuongChiTiet,
     SNAPSHOT cac cot da tinh de khong bi doi khi sua cau hinh sau).

   Chay 1 lan. IDEMPOTENT. YEU CAU TIEN QUYET: schema.sql + migration_v5_chucnang.sql
   + migration_v600.sql (NhanVien da mo rong, co Users.NhanVienID).
   ================================================================ */

USE QLNoiBo;
GO

/* ----------------------------------------------------------------
   1. CAU HINH LUONG (1 dong duy nhat, ID = 1)
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'CauHinhLuong')
BEGIN
    CREATE TABLE CauHinhLuong (
        ID              INT NOT NULL PRIMARY KEY DEFAULT 1 CHECK (ID = 1),  -- ep chi 1 dong
        BhxhNld         DECIMAL(5,2) NOT NULL DEFAULT 8,     -- % BHXH nguoi lao dong
        BhytNld         DECIMAL(5,2) NOT NULL DEFAULT 1.5,   -- % BHYT NLD
        BhtnNld         DECIMAL(5,2) NOT NULL DEFAULT 1,     -- % BHTN NLD
        BhxhDn          DECIMAL(5,2) NOT NULL DEFAULT 17.5,  -- % BHXH doanh nghiep
        BhytDn          DECIMAL(5,2) NOT NULL DEFAULT 3,
        BhtnDn          DECIMAL(5,2) NOT NULL DEFAULT 1,
        GiamTruBanThan  DECIMAL(14,2) NOT NULL DEFAULT 15500000, -- giam tru gia canh ban than (MOYN dung 15.5tr)
        GiamTruNPT      DECIMAL(14,2) NOT NULL DEFAULT 6200000,  -- giam tru moi nguoi phu thuoc (MOYN dung 6.2tr)
        GioChuanNgay    DECIMAL(4,1) NOT NULL DEFAULT 8,     -- so gio chuan 1 ngay cong
        HsTangCaThuong  DECIMAL(4,2) NOT NULL DEFAULT 1.5,   -- he so tang ca ngay thuong (150%)
        HsTangCaChuNhat DECIMAL(4,2) NOT NULL DEFAULT 2.0,   -- CN/nghi tuan (200%)
        HsTangCaLeTet   DECIMAL(4,2) NOT NULL DEFAULT 3.0,   -- le tet (300%)
        PcCaDem         DECIMAL(4,2) NOT NULL DEFAULT 0.3,   -- phu cap ca dem (+30%)
        PcTangCaDem     DECIMAL(4,2) NOT NULL DEFAULT 0.2,   -- tang ca vao ban dem (+20%)
        NgayTraLuong    INT NOT NULL DEFAULT 10,             -- ngay tra luong hang thang
        UpdatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    INSERT INTO CauHinhLuong (ID) VALUES (1);   -- seed 1 dong mac dinh
    PRINT 'Da tao + seed CauHinhLuong.';
END ELSE PRINT 'Bang CauHinhLuong da ton tai, bo qua.';
GO

/* ----------------------------------------------------------------
   2. CONG CHUAN THANG (so ngay cong chuan tung thang - dung chia luong ngay cong)
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'CongChuanThang')
BEGIN
    CREATE TABLE CongChuanThang (
        Nam         INT NOT NULL,
        Thang       INT NOT NULL,
        SoNgayCong  DECIMAL(4,1) NOT NULL,
        PRIMARY KEY (Nam, Thang)
    );
    PRINT 'Da tao CongChuanThang.';
END ELSE PRINT 'Bang CongChuanThang da ton tai, bo qua.';
GO
-- Seed cong chuan 2026 (theo INFO!E90:E101 cua file luong.xlsm). Idempotent.
MERGE CongChuanThang AS t
USING (VALUES
    (2026,1,27),(2026,2,24),(2026,3,26),(2026,4,26),(2026,5,26),(2026,6,26),
    (2026,7,27),(2026,8,26),(2026,9,26),(2026,10,27),(2026,11,25),(2026,12,27)
) AS s (Nam, Thang, SoNgayCong)
ON t.Nam = s.Nam AND t.Thang = s.Thang
WHEN NOT MATCHED THEN INSERT (Nam, Thang, SoNgayCong) VALUES (s.Nam, s.Thang, s.SoNgayCong);
GO

/* ----------------------------------------------------------------
   3. BIEU THUE TNCN (5 bac tuy chinh theo file - MAX-of-lines: thue = TNtinhthue*suat - trudi)
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'BacThueTNCN')
BEGIN
    CREATE TABLE BacThueTNCN (
        Bac       INT NOT NULL PRIMARY KEY,
        TuMuc     DECIMAL(14,2) NOT NULL,        -- gioi han duoi (thang)
        DenMuc    DECIMAL(14,2) NULL,            -- gioi han tren (NULL = tro len)
        ThueSuat  DECIMAL(6,4) NOT NULL,         -- vd 0.05
        TruDi     DECIMAL(14,2) NOT NULL DEFAULT 0
    );
    PRINT 'Da tao BacThueTNCN.';
END ELSE PRINT 'Bang BacThueTNCN da ton tai, bo qua.';
GO
MERGE BacThueTNCN AS t
USING (VALUES
    (1, 0,          10000000,  0.05, 0),
    (2, 10000000,   30000000,  0.10, 500000),
    (3, 30000000,   60000000,  0.20, 3500000),
    (4, 60000000,   100000000, 0.30, 9500000),
    (5, 100000000,  NULL,      0.35, 14500000)
) AS s (Bac, TuMuc, DenMuc, ThueSuat, TruDi)
ON t.Bac = s.Bac
WHEN NOT MATCHED THEN INSERT (Bac, TuMuc, DenMuc, ThueSuat, TruDi) VALUES (s.Bac, s.TuMuc, s.DenMuc, s.ThueSuat, s.TruDi);
GO

/* ----------------------------------------------------------------
   4. MAY CHAM CONG (ket noi IP + Port) + cot map ma may tren NhanVien
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'MayChamCong')
BEGIN
    CREATE TABLE MayChamCong (
        MayChamCongID INT IDENTITY(1,1) PRIMARY KEY,
        TenMay        NVARCHAR(100) NOT NULL,
        DiaChiIP      NVARCHAR(50) NOT NULL,
        Port          INT NOT NULL DEFAULT 4370,
        LoaiGiaoThuc  NVARCHAR(30) NOT NULL DEFAULT N'ZKTeco',  -- ZKTeco (mac dinh) / khac
        ViTri         NVARCHAR(150) NULL,
        TrangThai     NVARCHAR(20) NOT NULL DEFAULT N'Hoạt động',
        GhiChu        NVARCHAR(255) NULL,
        LanDongBoCuoi DATETIME2 NULL,       -- lan keo du lieu gan nhat
        CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao MayChamCong.';
END ELSE PRINT 'Bang MayChamCong da ton tai, bo qua.';
GO
-- Ma dinh danh nhan vien tren may cham cong (Enroll ID) - map raw punch -> NhanVien.
IF COL_LENGTH('dbo.NhanVien','MaChamCong') IS NULL ALTER TABLE NhanVien ADD MaChamCong NVARCHAR(30) NULL;
GO

/* ----------------------------------------------------------------
   5. CHAM CONG RAW (punch tho keo tu may) + CHAM CONG NGAY (tong hop 1 nhan vien / 1 ngay)
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChamCongRaw')
BEGIN
    CREATE TABLE ChamCongRaw (
        ID            BIGINT IDENTITY(1,1) PRIMARY KEY,
        MayChamCongID INT NULL FOREIGN KEY REFERENCES MayChamCong(MayChamCongID),
        MaChamMay     NVARCHAR(30) NULL,      -- enroll id tren may (map sang NhanVien.MaChamCong)
        NhanVienID    INT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
        ThoiGian      DATETIME2 NOT NULL,
        TrangThai     NVARCHAR(10) NULL,      -- in / out (neu may co tra)
        Nguon         NVARCHAR(20) NOT NULL DEFAULT N'May',  -- May / Import
        CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_ChamCongRaw UNIQUE (MayChamCongID, MaChamMay, ThoiGian)  -- chong keo trung 1 punch
    );
    CREATE INDEX IX_ChamCongRaw_Time ON ChamCongRaw(ThoiGian);
    PRINT 'Da tao ChamCongRaw.';
END ELSE PRINT 'Bang ChamCongRaw da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChamCongNgay')
BEGIN
    CREATE TABLE ChamCongNgay (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID     INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        Ngay           DATE NOT NULL,
        MaCham         NVARCHAR(10) NULL,       -- x / x2 (nua cong) / P / TS / KL / LT ...
        SoCong         DECIMAL(4,2) NOT NULL DEFAULT 0,  -- 1 / 0.5 ...
        GioTangCaThuong DECIMAL(5,2) NOT NULL DEFAULT 0,
        GioTangCaChuNhat DECIMAL(5,2) NOT NULL DEFAULT 0,
        GioTangCaLeTet DECIMAL(5,2) NOT NULL DEFAULT 0,
        CaDem          BIT NOT NULL DEFAULT 0,
        GioVao         TIME NULL,
        GioRa          TIME NULL,
        Nguon          NVARCHAR(20) NOT NULL DEFAULT N'May',  -- May / Import / ThuCong
        GhiChu         NVARCHAR(255) NULL,
        CONSTRAINT UQ_ChamCongNgay UNIQUE (NhanVienID, Ngay)
    );
    CREATE INDEX IX_ChamCongNgay_Ngay ON ChamCongNgay(Ngay);
    PRINT 'Da tao ChamCongNgay.';
END ELSE PRINT 'Bang ChamCongNgay da ton tai, bo qua.';
GO

/* ----------------------------------------------------------------
   6. BANG LUONG (header) + BANG LUONG CHI TIET (snapshot cac cot da tinh)
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'BangLuong')
BEGIN
    CREATE TABLE BangLuong (
        BangLuongID INT IDENTITY(1,1) PRIMARY KEY,
        Nam         INT NOT NULL,
        Thang       INT NOT NULL,
        Loai        NVARCHAR(20) NOT NULL DEFAULT N'CongNhat',  -- CongNhat / KhoanMay / GiaCong / InTheu (Phase sau)
        NgayLap     DATE NULL,
        NguoiLapID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
        TrangThai   NVARCHAR(20) NOT NULL DEFAULT N'Nháp',      -- Nhap / Da chot
        GhiChu      NVARCHAR(500) NULL,
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_BangLuong UNIQUE (Nam, Thang, Loai)
    );
    PRINT 'Da tao BangLuong.';
END ELSE PRINT 'Bang BangLuong da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'BangLuongChiTiet')
BEGIN
    CREATE TABLE BangLuongChiTiet (
        ID            INT IDENTITY(1,1) PRIMARY KEY,
        BangLuongID   INT NOT NULL FOREIGN KEY REFERENCES BangLuong(BangLuongID) ON DELETE CASCADE,
        NhanVienID    INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
        Cong          DECIMAL(6,2) NOT NULL DEFAULT 0,   -- cong thuc te
        LuongCoBan    DECIMAL(14,2) NOT NULL DEFAULT 0,
        LuongNgayCong DECIMAL(14,2) NOT NULL DEFAULT 0,   -- LuongCB * Cong / CongChuan
        PcAnCa        DECIMAL(14,2) NOT NULL DEFAULT 0,
        PcTrangPhuc   DECIMAL(14,2) NOT NULL DEFAULT 0,
        PcXangXe      DECIMAL(14,2) NOT NULL DEFAULT 0,
        PcDienThoai   DECIMAL(14,2) NOT NULL DEFAULT 0,
        TangCa        DECIMAL(14,2) NOT NULL DEFAULT 0,   -- tien tang ca (neu gop)
        Thuong        DECIMAL(14,2) NOT NULL DEFAULT 0,
        TnMienThue    DECIMAL(14,2) NOT NULL DEFAULT 0,   -- an ca + trang phuc
        TnChiuThue    DECIMAL(14,2) NOT NULL DEFAULT 0,
        BhxhNld       DECIMAL(14,2) NOT NULL DEFAULT 0,
        BhytNld       DECIMAL(14,2) NOT NULL DEFAULT 0,
        BhtnNld       DECIMAL(14,2) NOT NULL DEFAULT 0,
        TongBH        DECIMAL(14,2) NOT NULL DEFAULT 0,
        GiamTruBanThan DECIMAL(14,2) NOT NULL DEFAULT 0,
        GiamTruNPT    DECIMAL(14,2) NOT NULL DEFAULT 0,
        TnTinhThue    DECIMAL(14,2) NOT NULL DEFAULT 0,
        ThueTNCN      DECIMAL(14,2) NOT NULL DEFAULT 0,
        TamUng        DECIMAL(14,2) NOT NULL DEFAULT 0,
        ThucLinh      DECIMAL(14,2) NOT NULL DEFAULT 0,
        GhiChu        NVARCHAR(255) NULL,
        CONSTRAINT UQ_BangLuongChiTiet UNIQUE (BangLuongID, NhanVienID)
    );
    PRINT 'Da tao BangLuongChiTiet.';
END ELSE PRINT 'Bang BangLuongChiTiet da ton tai, bo qua.';
GO

/* ----------------------------------------------------------------
   7. SEED Module 'PAYROLL' + Permissions (mac dinh chi Admin) + ChucNang Phase 2
   ---------------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'PAYROLL')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'PAYROLL', N'Tính lương', 8);
GO
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'PAYROLL' AND g.TenNhom <> N'Admin'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO
-- ChucNang Phase 2 (khop key getTabs() cua module.payroll.js). Cac mo hinh luong khac them o Phase sau.
MERGE ChucNang AS t
USING (VALUES
    ('PAYROLL','cauhinh',       N'Cấu hình lương', 1),
    ('PAYROLL','chamcong',      N'Chấm công',      2),
    ('PAYROLL','luongcongnhat', N'Lương công nhật',3)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v610.sql (Payroll Phase 2) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 39/178]  migration_v620.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [39/178] migration_v620.sql';
GO

/* ================================================================
   MIGRATION v6.2 (Payroll Phase 3) — LUONG KHOAN MAY + SELF-SERVICE "Bang luong cua toi"
   ----------------------------------------------------------------
   - Them ChucNang PAYROLL 'luongmay' (bang luong khoan may - tinh tu PhanCongMay x don gia
     cong doan may cua don hang, KHONG doi schema QLSX - chi doc).
   - Them phan he MOI 'MYPAY' (Bang luong cua toi) - HIEN cho MOI nhan vien dang nhap (khong
     phai quyen quan tri): seed Permissions CanView=1 cho tat ca cac nhom (tru Admin da bypass).
     Nhan vien chi thay luong CUA CHINH MINH (backend loc theo Users.NhanVienID - da them o v600).
   - (Cot Users.NhanVienID da co tu migration_v600.sql; Phase 3 bat dau DUNG no: form Tai khoan
     them lien ket nhan vien, loadUserContext tra ve nhanVienId.)

   Chay 1 lan. IDEMPOTENT. YEU CAU TIEN QUYET: migration_v600.sql + migration_v610.sql.
   ================================================================ */

USE QLNoiBo;
GO

-- 1. ChucNang moi cho PAYROLL: 'luongmay'
MERGE ChucNang AS t
USING (VALUES ('PAYROLL','luongmay', N'Lương khoán may', 4)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

-- 2. Module MYPAY (Bang luong cua toi) - hien cho moi nguoi
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'MYPAY')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'MYPAY', N'Bảng lương của tôi', 9);
GO
-- Cap quyen XEM cho TAT CA cac nhom (tru Admin - da bypass). Nhan vien thuong van thay module nay.
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 1, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'MYPAY' AND g.TenNhom <> N'Admin'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO
-- Neu module MYPAY da ton tai tu lan chay truoc nhung 1 so nhom dang CanView=0, dam bao bat len 1.
UPDATE p SET CanView = 1
FROM Permissions p JOIN Modules m ON m.ModuleID = p.ModuleID
WHERE m.ModuleCode = N'MYPAY';
GO
MERGE ChucNang AS t
USING (VALUES ('MYPAY','luongcuatoi', N'Bảng lương của tôi', 1)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v620.sql (Payroll Phase 3) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 40/178]  migration_v630.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [40/178] migration_v630.sql';
GO

/* ================================================================
   MIGRATION v6.3 (Payroll Phase 4) — LUONG/CHI PHI GIA CONG NGOAI + IN THEU
   ----------------------------------------------------------------
   - Them ChucNang PAYROLL 'luonggcinthe' (tong hop tu QLSX, KHONG doi schema - chi doc):
       Gia cong: SUM(DonHangChiTietNhaGiaCong.SoLuongNhan x don gia hang muc) theo tung Nha gia cong.
       In theu:  DonHangNhaInTheu.SoLuongNhan x (tong DonHangDonGiaInThe.DonGia cua don) theo tung Nha in.
   - Loc theo thang tao dong giao (CreatedAt) vi SL nhan khong co cot ngay rieng.
   Chay 1 lan. IDEMPOTENT. YEU CAU: migration_v600/v610/v620 (+ nhanh QLSX v5.30/v5.32/v5.34c da co
   cac cot SoLuongNhan / bang DonHangNhaInTheu / DonHangDonGiaInThe).
   ================================================================ */
USE QLNoiBo;
GO

MERGE ChucNang AS t
USING (VALUES ('PAYROLL','luonggcinthe', N'Lương gia công / In thêu', 5)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v630.sql (Payroll Phase 4 - luong gia cong/in theu) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 41/178]  migration_v640.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [41/178] migration_v640.sql';
GO

/* ================================================================
   MIGRATION v6.4 (Payroll Phase 4b) — LƯƠNG LÀ (LA) + ĐÓNG GÓI (DG)
   ----------------------------------------------------------------
   - DonHangDonGiaLaDongGoi: đơn giá là / đóng gói theo đơn (Loai 'LA'/'DG') — khai ở "Tài liệu may/Đóng gói".
   - PhanCongLaDongGoi: giao việc LA/DG theo MÀU (NhanVien + SL / màu). Bảng RIÊNG (không dùng PhanCongMay)
     để KHÔNG lẫn vào lương khoán may (loadLuongKhoanMay không lọc stage). Stage suy từ TienDoSanXuat.StageID.
   - ChucNang PAYROLL 'luongladonggoi'.
   Chạy 1 lần. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'DonHangDonGiaLaDongGoi')
BEGIN
    CREATE TABLE DonHangDonGiaLaDongGoi (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        Loai      NVARCHAR(2) NOT NULL,   -- 'LA' (là/ủi) / 'DG' (đóng gói)
        DonGia    DECIMAL(14,2) NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_DGLaDongGoi UNIQUE (DonHangID, Loai)
    );
    PRINT 'Da tao DonHangDonGiaLaDongGoi.';
END ELSE PRINT 'DonHangDonGiaLaDongGoi da ton tai, bo qua.';
GO

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'PhanCongLaDongGoi')
BEGIN
    CREATE TABLE PhanCongLaDongGoi (
        ID         INT IDENTITY(1,1) PRIMARY KEY,
        TienDoID   INT NOT NULL FOREIGN KEY REFERENCES TienDoSanXuat(TienDoID) ON DELETE CASCADE,
        NhanVienID INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
        MauSacID   INT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
        SoLuong    INT NOT NULL DEFAULT 0
    );
    CREATE INDEX IX_PCLaDongGoi_TienDo ON PhanCongLaDongGoi(TienDoID);
    PRINT 'Da tao PhanCongLaDongGoi.';
END ELSE PRINT 'PhanCongLaDongGoi da ton tai, bo qua.';
GO

MERGE ChucNang AS t
USING (VALUES ('PAYROLL','luongladonggoi', N'Lương là / đóng gói', 6)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v640.sql (Luong la/dong goi) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 42/178]  migration_v641.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [42/178] migration_v641.sql';
GO

/* ================================================================
   MIGRATION v6.41 — Phân quyền cho 2 tab "Tài liệu may/Đóng gói" + "Tài liệu in thêu"
   ----------------------------------------------------------------
   2 tab này (thêm ở v5.34) trước đây gate CHUNG ChucNang 'tailieukythuat' nên KHÔNG hiện
   trong màn Phân quyền. Thêm 2 ChucNang QLSX riêng để admin cấp/ẩn từng tab (ma trận phân quyền
   đọc động bảng ChucNang nên chỉ cần seed là hiện). Backend đã đổi sang gate theo loai.
   Chạy 1 lần. IDEMPOTENT.
   ================================================================ */
USE QLNoiBo;
GO

MERGE ChucNang AS t
USING (VALUES
    ('QLSX','tailieumay',   N'Tài liệu may/Đóng gói', 10),
    ('QLSX','tailieuinthe', N'Tài liệu in thêu',      11)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '=== migration_v641.sql (ChucNang tailieumay + tailieuinthe) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 43/178]  migration_v642.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [43/178] migration_v642.sql';
GO

/* ================================================================
   MIGRATION v6.42 — Sửa mất dữ liệu khi SỬA thẻ kho hàng hóa
   ----------------------------------------------------------------
   Nguyên nhân: form "Sửa thẻ kho" lấy dữ liệu từ view vw_TonKhoHangHoa để điền sẵn.
   Qua các lần sửa view (migration_v54 thêm NhomSanPhamID/TenNhom; migration_v517
   thêm GiaAloha/MaBarcode nhưng LỠ BỎ NhomSanPhamID/TenNhom), view KHÔNG bao giờ
   trả về TheKhoDanhMucID (chỉ có TenTheKho) và có bản còn thiếu GiaAloha/NhomSanPhamID.
   => Khi Sửa, các ô "Danh mục thẻ kho" (TheKhoDanhMucID), "Loại hàng" (NhomSanPhamID),
   "Giá Aloha" không điền lại được -> lưu xuống NULL -> mất dữ liệu dù không sửa.

   Bản này DỰNG LẠI view với ĐẦY ĐỦ mọi cột frontend cần (hợp nhất v54 + v517 + thêm
   TheKhoDanhMucID). CREATE OR ALTER — idempotent, không đổi dữ liệu (view không lưu data).
   Chạy 1 lần.
   ================================================================ */
USE QLNoiBo;
GO

CREATE OR ALTER VIEW vw_TonKhoHangHoa AS
SELECT
    h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien,
    h.TheKhoDanhMucID, tk.TenTheKho,
    h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH,
    h.GiaAloha, h.MaBarcode,
    h.NhomSanPhamID, nsp.TenNhom,
    ISNULL(SUM(ct.SoCatCai), 0) AS TongSoCat,
    ISNULL(SUM(ct.NhapCai), 0) AS TongNhap,
    ISNULL(SUM(ct.XuatCai), 0) AS TongXuat,
    ISNULL(SUM(ct.NhapCai - ct.XuatCai), 0) AS TongTon
FROM TheKhoHangHoa h
LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
LEFT JOIN DanhMucNhomSanPham nsp ON nsp.NhomSanPhamID = h.NhomSanPhamID
LEFT JOIN TheKhoChiTietMau ct ON ct.MaHangID = h.MaHangID
LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID
GROUP BY h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien,
         h.TheKhoDanhMucID, tk.TenTheKho, h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH,
         h.GiaAloha, h.MaBarcode, h.NhomSanPhamID, nsp.TenNhom;
GO

PRINT '=== migration_v642.sql: vw_TonKhoHangHoa da co du TheKhoDanhMucID + NhomSanPhamID/TenNhom + GiaAloha/MaBarcode ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 44/178]  migration_v643.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [44/178] migration_v643.sql';
GO

/* ================================================================
   MIGRATION v6.43 — Chỉ định sản xuất: thêm trường Mác + Phụ kiện
   ----------------------------------------------------------------
   - Mac      : nhãn "Mác" nhập tự do (1 dòng).
   - PhuLieu  : "Phụ kiện" nhập tự do, NHIỀU dòng — lưu dạng text nối bằng ký tự xuống dòng (\n).
                (Trùng tên cột mà bản in Form 1 màu đã đọc sẵn: o.PhuLieu.)
   Additive, NULL được, không ảnh hưởng dữ liệu cũ. Idempotent (guard COL_LENGTH). Chạy 1 lần.
   ================================================================ */
USE QLNoiBo;
GO

IF COL_LENGTH('DonHangSanXuat', 'Mac') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD Mac NVARCHAR(255) NULL;
    PRINT 'Da them cot DonHangSanXuat.Mac.';
END ELSE PRINT 'Cot DonHangSanXuat.Mac da ton tai, bo qua.';
GO

IF COL_LENGTH('DonHangSanXuat', 'PhuLieu') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD PhuLieu NVARCHAR(MAX) NULL;
    PRINT 'Da them cot DonHangSanXuat.PhuLieu.';
END ELSE PRINT 'Cot DonHangSanXuat.PhuLieu da ton tai, bo qua.';
GO

PRINT '=== migration_v643.sql (Mac + PhuLieu cho DonHangSanXuat) hoan tat ===';
GO


--------------------------------------------------------------------------------------------------
/* [ 45/178]  migration_v644.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [45/178] migration_v644.sql';
GO

-- ================================================================
-- migration_v644.sql  (v5.45)
-- (1) Thêm cột KhoVai vào view vw_TonCayVai để IN LÊN TEM cây vải.
--     KhoVai = ISNULL(VaiCay.KhoVaiThucTe, DanhMucVai.KhoVai) (ưu tiên khổ thực tế của cây).
-- (2) Bảng CauHinh (key-value) lưu cấu hình chung — dùng cho "Máy in tem qua mạng" (khóa 'MAY_IN_TEM').
-- An toàn chạy lại nhiều lần.
-- ================================================================

IF OBJECT_ID('vw_TonCayVai', 'V') IS NOT NULL DROP VIEW vw_TonCayVai;
GO
CREATE VIEW vw_TonCayVai AS
SELECT
    c.CayID, c.MaCay, c.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau,
    c.KGNhap, ISNULL(x.KGXuatTong, 0) AS KGDaXuat,
    c.KGNhap - ISNULL(x.KGXuatTong, 0) AS KGCon,
    c.TrangThai, c.NgayNhap, c.ViTriKho, c.QRCode,
    ISNULL(c.KhoVaiThucTe, v.KhoVai) AS KhoVai
FROM VaiCay c
JOIN DanhMucVai v ON v.VaiID = c.VaiID
LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
LEFT JOIN (
    SELECT CayID, SUM(KGXuat) AS KGXuatTong FROM PhieuXuatVaiChiTiet GROUP BY CayID
) x ON x.CayID = c.CayID;
GO

IF OBJECT_ID('CauHinh', 'U') IS NULL
CREATE TABLE CauHinh (
    Khoa       NVARCHAR(80)  NOT NULL PRIMARY KEY,
    GiaTri     NVARCHAR(MAX) NULL,
    UpdatedAt  DATETIME2     NULL
);
GO


--------------------------------------------------------------------------------------------------
/* [ 46/178]  migration_v645.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [46/178] migration_v645.sql';
GO

/* ================================================================
   migration_v645.sql (v5.47.1)
   Bảng "Chỉ định vải SX" RIÊNG — ĐỘC LẬP với cấu trúc vải của Ra lệnh SX.
   Người dùng CHỌN Loại vải + Màu TỪ DANH MỤC (có ID) + rõ Chính/Phối + KG yêu cầu.
   Dùng làm nguồn KHÓA xuất kho vải (khovai.js GET /orders + /vaichophep khớp LoaiVaiID/MauSacID).
   An toàn chạy lại nhiều lần.
   ================================================================ */
USE QLNoiBo;
GO
IF OBJECT_ID('ChiDinhVaiSX', 'U') IS NULL
BEGIN
    CREATE TABLE ChiDinhVaiSX (
        Id            INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID     INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID),
        Kieu          NVARCHAR(10) NOT NULL DEFAULT N'Chính',   -- Chính / Phối
        LoaiVaiID     INT NULL FOREIGN KEY REFERENCES LoaiVai(LoaiVaiID),
        MauSacID      INT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
        SoKGYeuCau    DECIMAL(10,2) NULL,
        DVTVaiYeuCau  NVARCHAR(30) NULL DEFAULT N'Kg'
    );
    CREATE INDEX IX_ChiDinhVaiSX_DonHang ON ChiDinhVaiSX(DonHangID);
    PRINT N'Da tao bang ChiDinhVaiSX.';
END ELSE PRINT N'Bang ChiDinhVaiSX da ton tai, bo qua.';
GO


--------------------------------------------------------------------------------------------------
/* [ 47/178]  migration_v646.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [47/178] migration_v646.sql';
GO

-- ================================================================
-- migration_v646.sql  (v5.50)
-- (1) ChucNang QLSX 'chidinhnpl' — tách "Chỉ định NPL" ra tab riêng
--     trong Quản lý sản xuất (trước đây là 1 mục con của "Tài liệu may/Đóng gói").
-- (2) Thêm cột SoMet (số mét) cho:
--       - VaiCay               (phiếu NHẬP kho vải — số mét mỗi cây)
--       - PhieuXuatVaiChiTiet  (phiếu XUẤT kho vải — số mét mỗi dòng)
--       - ChiDinhVaiSX         (Chỉ định vải SX — số mét yêu cầu)
-- (3) Dựng lại view vw_TonCayVai để trả thêm SoMet (tồn theo cây + bản in tem).
-- An toàn chạy lại nhiều lần.
-- ================================================================

/* ---------- (1) ChucNang: Chỉ định NPL (tab riêng của QLSX) ---------- */
MERGE ChucNang AS t
USING (VALUES ('QLSX', 'chidinhnpl', N'Chỉ định NPL', 8)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

/* ---------- (2) Cột SoMet ---------- */
IF COL_LENGTH('VaiCay', 'SoMet') IS NULL
    ALTER TABLE VaiCay ADD SoMet DECIMAL(10, 2) NULL;
GO
IF COL_LENGTH('PhieuXuatVaiChiTiet', 'SoMet') IS NULL
    ALTER TABLE PhieuXuatVaiChiTiet ADD SoMet DECIMAL(10, 2) NULL;
GO
IF COL_LENGTH('ChiDinhVaiSX', 'SoMet') IS NULL
    ALTER TABLE ChiDinhVaiSX ADD SoMet DECIMAL(10, 2) NULL;
GO

/* ---------- (3) view vw_TonCayVai + SoMet (giữ nguyên KhoVai của v644) ---------- */
IF OBJECT_ID('vw_TonCayVai', 'V') IS NOT NULL DROP VIEW vw_TonCayVai;
GO
CREATE VIEW vw_TonCayVai AS
SELECT
    c.CayID, c.MaCay, c.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau,
    c.KGNhap, c.SoMet, ISNULL(x.KGXuatTong, 0) AS KGDaXuat,
    c.KGNhap - ISNULL(x.KGXuatTong, 0) AS KGCon,
    c.TrangThai, c.NgayNhap, c.ViTriKho, c.QRCode,
    ISNULL(c.KhoVaiThucTe, v.KhoVai) AS KhoVai
FROM VaiCay c
JOIN DanhMucVai v ON v.VaiID = c.VaiID
LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
LEFT JOIN (
    SELECT CayID, SUM(KGXuat) AS KGXuatTong FROM PhieuXuatVaiChiTiet GROUP BY CayID
) x ON x.CayID = c.CayID;
GO


--------------------------------------------------------------------------------------------------
/* [ 48/178]  migration_v647.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [48/178] migration_v647.sql';
GO

-- ================================================================
-- migration_v647.sql  (v5.52)
-- Thêm cột Ghi chú cho TỪNG MÀU trong Thẻ kho (chi tiết theo màu).
-- An toàn chạy lại nhiều lần.
-- ================================================================
IF COL_LENGTH('TheKhoChiTietMau', 'GhiChu') IS NULL
    ALTER TABLE TheKhoChiTietMau ADD GhiChu NVARCHAR(255) NULL;
GO


--------------------------------------------------------------------------------------------------
/* [ 49/178]  migration_v648.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [49/178] migration_v648.sql';
GO

-- ================================================================
-- migration_v648.sql  (v5.53)
-- Dựng lại view vw_TonCayVai: thêm MetDaXuat (tổng SoMet đã xuất) + MetCon (SoMet nhập - MetDaXuat).
-- Giữ nguyên KhoVai + SoMet + các cột KG* của v646/v647.
-- An toàn chạy lại nhiều lần.
-- ================================================================
IF OBJECT_ID('vw_TonCayVai', 'V') IS NOT NULL DROP VIEW vw_TonCayVai;
GO
CREATE VIEW vw_TonCayVai AS
SELECT
    c.CayID, c.MaCay, c.VaiID, v.MaVai, v.MaPM, lv.TenLoaiVai, lv.MaLoai, ms.TenMau,
    c.KGNhap, c.SoMet, ISNULL(x.KGXuatTong, 0) AS KGDaXuat,
    c.KGNhap - ISNULL(x.KGXuatTong, 0) AS KGCon,
    ISNULL(x.MetXuatTong, 0) AS MetDaXuat,
    ISNULL(c.SoMet, 0) - ISNULL(x.MetXuatTong, 0) AS MetCon,
    c.TrangThai, c.NgayNhap, c.ViTriKho, c.QRCode,
    ISNULL(c.KhoVaiThucTe, v.KhoVai) AS KhoVai
FROM VaiCay c
JOIN DanhMucVai v ON v.VaiID = c.VaiID
LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
LEFT JOIN (
    SELECT CayID, SUM(KGXuat) AS KGXuatTong, SUM(SoMet) AS MetXuatTong
    FROM PhieuXuatVaiChiTiet GROUP BY CayID
) x ON x.CayID = c.CayID;
GO


--------------------------------------------------------------------------------------------------
/* [ 50/178]  migration_v649.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [50/178] migration_v649.sql';
GO

-- ================================================================
-- migration_v649.sql  (v5.54)
-- "Nhiều bản có TÊN cho 1 đơn" — thêm cột TenPhieu để nhóm dòng theo từng bản chỉ định.
--   - ChiDinhVaiSX        (Chỉ định vải SX)  -> nhóm dòng theo (DonHangID, TenPhieu)
--   - DonHangChiTietPhuKien (Chỉ định NPL)   -> nhóm dòng theo (DonHangID, TenPhieu)
-- Dữ liệu cũ TenPhieu = NULL -> coi là 1 bản mặc định (tên rỗng).
-- An toàn chạy lại nhiều lần.
-- ================================================================
IF COL_LENGTH('ChiDinhVaiSX', 'TenPhieu') IS NULL
    ALTER TABLE ChiDinhVaiSX ADD TenPhieu NVARCHAR(200) NULL;
GO
IF COL_LENGTH('DonHangChiTietPhuKien', 'TenPhieu') IS NULL
    ALTER TABLE DonHangChiTietPhuKien ADD TenPhieu NVARCHAR(200) NULL;
GO


--------------------------------------------------------------------------------------------------
/* [ 51/178]  migration_v650.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [51/178] migration_v650.sql';
GO

-- ================================================================
-- migration_v650.sql  (v5.55)
-- (1) ChucNang QLSX 'bosungsodo' — hiện trong Phân quyền chức năng.
-- (2) "Nhiều bản có TÊN cho 1 đơn" cho tài liệu header-based + BTP:
--     thêm cột TenPhieu + BỎ unique index "1 bản/đơn" để cho phép nhiều bản.
-- An toàn chạy lại nhiều lần.
-- ================================================================

MERGE ChucNang AS t
USING (VALUES ('QLSX', 'bosungsodo', N'Bổ sung sơ đồ', 12)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

IF COL_LENGTH('TaiLieuKyThuatChung', 'TenPhieu') IS NULL ALTER TABLE TaiLieuKyThuatChung ADD TenPhieu NVARCHAR(200) NULL;
GO
IF COL_LENGTH('TaiLieuThongSoDo', 'TenPhieu') IS NULL ALTER TABLE TaiLieuThongSoDo ADD TenPhieu NVARCHAR(200) NULL;
GO
IF COL_LENGTH('TaiLieuMoTaSanPham', 'TenPhieu') IS NULL ALTER TABLE TaiLieuMoTaSanPham ADD TenPhieu NVARCHAR(200) NULL;
GO
IF COL_LENGTH('BangKeBanThanhPham', 'TenPhieu') IS NULL ALTER TABLE BangKeBanThanhPham ADD TenPhieu NVARCHAR(200) NULL;
GO

IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_TLKTC_DonHang' AND object_id = OBJECT_ID('TaiLieuKyThuatChung')) DROP INDEX UQ_TLKTC_DonHang ON TaiLieuKyThuatChung;
GO
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TLTSD_Don_Real' AND object_id = OBJECT_ID('TaiLieuThongSoDo')) DROP INDEX UX_TLTSD_Don_Real ON TaiLieuThongSoDo;
GO
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TLMoTa_Don_Loai_Real' AND object_id = OBJECT_ID('TaiLieuMoTaSanPham')) DROP INDEX UX_TLMoTa_Don_Loai_Real ON TaiLieuMoTaSanPham;
GO
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_BangKeBTP_Don' AND object_id = OBJECT_ID('BangKeBanThanhPham')) DROP INDEX UX_BangKeBTP_Don ON BangKeBanThanhPham;
GO


--------------------------------------------------------------------------------------------------
/* [ 52/178]  migration_v651.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [52/178] migration_v651.sql';
GO

-- ================================================================
-- migration_v651.sql  (v5.56)
-- "Nhiều bản có TÊN cho 1 đơn" — WAVE CUỐI: 4 bảng ĐƠN GIÁ.
--   Thêm cột TenPhieu + BỎ 2 ràng buộc UNIQUE "1 dòng/đơn" đang chặn nhiều bản.
-- (3 bảng tài liệu header + BangKeBanThanhPham đã xử lý ở migration_v650.)
--
-- >>> QUAN TRỌNG: PHẢI CHỌN ĐÚNG DATABASE QLNoiBo TRƯỚC KHI CHẠY <<<
--     Trong SSMS, cửa sổ New Query MẶC ĐỊNH nối vào [master] → chạy sẽ báo
--     "Msg 4902 ... Cannot find the object ... does not exist or you do not have permissions".
--     Cách xử lý: chọn database ở ô dropdown trên thanh công cụ, HOẶC bỏ chú thích dòng USE bên dưới.
--
--     USE [QLNoiBo];   -- <- sửa đúng tên database rồi bỏ 2 dấu gạch đầu dòng
--     GO
--
-- Bản này TỰ KIỂM TRA: sai database hoặc thiếu bảng → in thông báo rõ ràng, KHÔNG đổ lỗi khó hiểu.
-- An toàn chạy lại nhiều lần.
-- ================================================================

PRINT N'--- migration_v651: bat dau. Database hien tai: ' + DB_NAME() + N' ---';
GO

-- 0) Chan sai database: bang goc DonHangSanXuat phai ton tai.
IF OBJECT_ID(N'DonHangSanXuat', N'U') IS NULL
BEGIN
    PRINT N'*** DUNG LAI: KHONG THAY bang DonHangSanXuat trong database [' + DB_NAME() + N'].';
    PRINT N'*** => Ban dang chay SAI DATABASE (thuong la [master]). Hay chon dung database QLNoiBo';
    PRINT N'***    (o dropdown SSMS) hoac them "USE [ten_database]; GO" o dau file, roi chay lai.';
    SET NOEXEC ON;   -- bo qua toan bo phan con lai cua script
END
GO

-- 1) Them cot TenPhieu cho 4 bang don gia (co kiem tra bang ton tai truoc khi ALTER).
IF OBJECT_ID(N'DonHangDonGiaCongDoanMay', N'U') IS NULL
    PRINT N'BO QUA: chua co bang DonHangDonGiaCongDoanMay (can migration_v534b).';
ELSE IF COL_LENGTH(N'DonHangDonGiaCongDoanMay', N'TenPhieu') IS NULL
BEGIN
    ALTER TABLE DonHangDonGiaCongDoanMay ADD TenPhieu NVARCHAR(200) NULL;
    PRINT N'OK: da them TenPhieu vao DonHangDonGiaCongDoanMay.';
END
ELSE PRINT N'DA CO SAN: TenPhieu trong DonHangDonGiaCongDoanMay.';
GO

IF OBJECT_ID(N'DonHangHangMucGiaCong', N'U') IS NULL
    PRINT N'BO QUA: chua co bang DonHangHangMucGiaCong (can migration_v524).';
ELSE IF COL_LENGTH(N'DonHangHangMucGiaCong', N'TenPhieu') IS NULL
BEGIN
    ALTER TABLE DonHangHangMucGiaCong ADD TenPhieu NVARCHAR(200) NULL;
    PRINT N'OK: da them TenPhieu vao DonHangHangMucGiaCong.';
END
ELSE PRINT N'DA CO SAN: TenPhieu trong DonHangHangMucGiaCong.';
GO

IF OBJECT_ID(N'DonHangDonGiaLaDongGoi', N'U') IS NULL
    PRINT N'BO QUA: chua co bang DonHangDonGiaLaDongGoi (can migration_v640).';
ELSE IF COL_LENGTH(N'DonHangDonGiaLaDongGoi', N'TenPhieu') IS NULL
BEGIN
    ALTER TABLE DonHangDonGiaLaDongGoi ADD TenPhieu NVARCHAR(200) NULL;
    PRINT N'OK: da them TenPhieu vao DonHangDonGiaLaDongGoi.';
END
ELSE PRINT N'DA CO SAN: TenPhieu trong DonHangDonGiaLaDongGoi.';
GO

IF OBJECT_ID(N'DonHangDonGiaInThe', N'U') IS NULL
    PRINT N'BO QUA: chua co bang DonHangDonGiaInThe (can migration_v534c).';
ELSE IF COL_LENGTH(N'DonHangDonGiaInThe', N'TenPhieu') IS NULL
BEGIN
    ALTER TABLE DonHangDonGiaInThe ADD TenPhieu NVARCHAR(200) NULL;
    PRINT N'OK: da them TenPhieu vao DonHangDonGiaInThe.';
END
ELSE PRINT N'DA CO SAN: TenPhieu trong DonHangDonGiaInThe.';
GO

-- 2) BO 2 rang buoc UNIQUE "1 dong/don" (dang chan nhieu ban).
--    Chung la KEY CONSTRAINT (khong phai index thuong) nen phai ALTER TABLE ... DROP CONSTRAINT.
--    Upsert theo ban da quet sach theo (DonHangID, ISNULL(TenPhieu,'')) roi chen lai nen khong can UNIQUE nua.
IF OBJECT_ID(N'DonHangHangMucGiaCong', N'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = 'UQ_DonHangHangMucGiaCong' AND parent_object_id = OBJECT_ID(N'DonHangHangMucGiaCong'))
BEGIN
    ALTER TABLE DonHangHangMucGiaCong DROP CONSTRAINT UQ_DonHangHangMucGiaCong;
    PRINT N'OK: da bo UQ_DonHangHangMucGiaCong.';
END
GO
-- phong truong hop ban cu tao bang unique INDEX (khac constraint) cung ten
IF OBJECT_ID(N'DonHangHangMucGiaCong', N'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_DonHangHangMucGiaCong' AND object_id = OBJECT_ID(N'DonHangHangMucGiaCong') AND is_unique_constraint = 0)
BEGIN
    DROP INDEX UQ_DonHangHangMucGiaCong ON DonHangHangMucGiaCong;
    PRINT N'OK: da bo INDEX UQ_DonHangHangMucGiaCong.';
END
GO

IF OBJECT_ID(N'DonHangDonGiaLaDongGoi', N'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = 'UQ_DGLaDongGoi' AND parent_object_id = OBJECT_ID(N'DonHangDonGiaLaDongGoi'))
BEGIN
    ALTER TABLE DonHangDonGiaLaDongGoi DROP CONSTRAINT UQ_DGLaDongGoi;
    PRINT N'OK: da bo UQ_DGLaDongGoi.';
END
GO
IF OBJECT_ID(N'DonHangDonGiaLaDongGoi', N'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_DGLaDongGoi' AND object_id = OBJECT_ID(N'DonHangDonGiaLaDongGoi') AND is_unique_constraint = 0)
BEGIN
    DROP INDEX UQ_DGLaDongGoi ON DonHangDonGiaLaDongGoi;
    PRINT N'OK: da bo INDEX UQ_DGLaDongGoi.';
END
GO

-- 3) BAO CAO KET QUA (gui ket qua nay lai neu con van de).
SELECT t.name AS Bang,
       CASE WHEN COL_LENGTH(t.name, 'TenPhieu') IS NULL THEN N'THIEU TenPhieu' ELSE N'OK co TenPhieu' END AS TrangThai
FROM sys.tables t
WHERE t.name IN ('DonHangDonGiaCongDoanMay', 'DonHangHangMucGiaCong', 'DonHangDonGiaLaDongGoi', 'DonHangDonGiaInThe',
                 'TaiLieuKyThuatChung', 'TaiLieuThongSoDo', 'TaiLieuMoTaSanPham', 'BangKeBanThanhPham')
ORDER BY t.name;

-- Neu bang nao KHONG xuat hien o tren = bang do khong ton tai trong database nay.
-- Chay them cau nay va gui ket qua de doi chieu TEN THUC TE:
SELECT SCHEMA_NAME(schema_id) AS Schema_, name AS TenBang FROM sys.tables
WHERE name LIKE '%DonGia%' OR name LIKE '%GiaCong%' ORDER BY name;
GO

SET NOEXEC OFF;
PRINT N'--- migration_v651: ket thuc ---';
GO


--------------------------------------------------------------------------------------------------
/* [ 53/178]  migration_v652.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [53/178] migration_v652.sql';
GO

-- ================================================================
-- migration_v652.sql  (v5.56c) — TỰ CHỮA các cột còn THIẾU khiến mở form bị lỗi
--
-- Vì sao cần: form "Bảng kê BTP" khi mở có đọc thêm cột size từ Thông số đo bằng câu
--   ... FROM TaiLieuThongSoDoDong d JOIN TaiLieuThongSoDo t ... WHERE ISNULL(t.LaMau,0)=0
-- Nếu database CHƯA có cột LaMau (do chưa chạy migration_v534e) thì câu này lỗi
-- "Invalid column name 'LaMau'" -> route async ném lỗi -> (Express 4 + Node >=15) SẬP TIẾN TRÌNH
-- -> request không có phản hồi -> giao diện "bấm nút không có gì xảy ra" (không hề báo lỗi).
-- Đúng triệu chứng: DANH SÁCH BẢN mở được (không dùng LaMau), MỞ FORM thì chết.
--
-- Script này bổ sung mọi cột còn thiếu cho các bảng tài liệu + BTP. An toàn chạy lại nhiều lần.
-- >>> NHỚ CHỌN ĐÚNG DATABASE QLNoiBo (SSMS mở New Query mặc định vào [master]) <<<
-- ================================================================

PRINT N'--- migration_v652: database hien tai = ' + DB_NAME() + N' ---';
GO

IF OBJECT_ID(N'DonHangSanXuat', N'U') IS NULL
BEGIN
    PRINT N'*** DUNG LAI: khong thay bang DonHangSanXuat => SAI DATABASE (thuong la [master]).';
    PRINT N'*** Hay chon dung database QLNoiBo o dropdown SSMS roi chay lai.';
    SET NOEXEC ON;
END
GO

-- 1) TaiLieuThongSoDo: LaMau / TenMau (migration_v534e) — NGUYÊN NHÂN NGHI VẤN SỐ 1 của lỗi BTP.
IF OBJECT_ID(N'TaiLieuThongSoDo', N'U') IS NULL
    PRINT N'BO QUA: chua co bang TaiLieuThongSoDo.';
ELSE
BEGIN
    IF COL_LENGTH(N'TaiLieuThongSoDo', N'LaMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDo ADD LaMau BIT NOT NULL CONSTRAINT DF_TLTSD_LaMau DEFAULT 0;
        PRINT N'*** DA VA: them cot LaMau vao TaiLieuThongSoDo (day rat co the la nguyen nhan loi Bang ke BTP).';
    END
    ELSE PRINT N'OK: TaiLieuThongSoDo.LaMau da co.';

    IF COL_LENGTH(N'TaiLieuThongSoDo', N'TenMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDo ADD TenMau NVARCHAR(255) NULL;
        PRINT N'OK: them cot TenMau vao TaiLieuThongSoDo.';
    END
    ELSE PRINT N'OK: TaiLieuThongSoDo.TenMau da co.';
END
GO

-- Cho phep DonHangID NULL (ban ghi MAU khong gan don hang) — migration_v534e.
IF OBJECT_ID(N'TaiLieuThongSoDo', N'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'TaiLieuThongSoDo') AND name = 'DonHangID' AND is_nullable = 0)
BEGIN
    BEGIN TRY
        ALTER TABLE TaiLieuThongSoDo ALTER COLUMN DonHangID INT NULL;
        PRINT N'OK: TaiLieuThongSoDo.DonHangID cho phep NULL (de luu tai lieu MAU).';
    END TRY
    BEGIN CATCH
        PRINT N'CANH BAO: khong doi duoc DonHangID sang NULL (co the dang bi rang buoc): ' + ERROR_MESSAGE();
    END CATCH
END
GO

-- 2) TaiLieuMoTaSanPham: LaMau / TenMau / Loai (migration_v534c, v534e).
IF OBJECT_ID(N'TaiLieuMoTaSanPham', N'U') IS NULL
    PRINT N'BO QUA: chua co bang TaiLieuMoTaSanPham.';
ELSE
BEGIN
    IF COL_LENGTH(N'TaiLieuMoTaSanPham', N'Loai') IS NULL
    BEGIN
        ALTER TABLE TaiLieuMoTaSanPham ADD Loai NVARCHAR(30) NOT NULL CONSTRAINT DF_TLMoTa_Loai DEFAULT N'motasp';
        PRINT N'OK: them cot Loai vao TaiLieuMoTaSanPham.';
    END
    IF COL_LENGTH(N'TaiLieuMoTaSanPham', N'LaMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuMoTaSanPham ADD LaMau BIT NOT NULL CONSTRAINT DF_TLMoTa_LaMau DEFAULT 0;
        PRINT N'OK: them cot LaMau vao TaiLieuMoTaSanPham.';
    END
    IF COL_LENGTH(N'TaiLieuMoTaSanPham', N'TenMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuMoTaSanPham ADD TenMau NVARCHAR(255) NULL;
        PRINT N'OK: them cot TenMau vao TaiLieuMoTaSanPham.';
    END
    IF COL_LENGTH(N'TaiLieuMoTaSanPham', N'ChuY') IS NULL
    BEGIN
        ALTER TABLE TaiLieuMoTaSanPham ADD ChuY NVARCHAR(MAX) NULL;
        PRINT N'OK: them cot ChuY vao TaiLieuMoTaSanPham.';
    END
END
GO

-- 3) TaiLieuKyThuatChung: LaMau / TenMau.
IF OBJECT_ID(N'TaiLieuKyThuatChung', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'TaiLieuKyThuatChung', N'LaMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuKyThuatChung ADD LaMau BIT NOT NULL CONSTRAINT DF_TLKTC_LaMau DEFAULT 0;
        PRINT N'OK: them cot LaMau vao TaiLieuKyThuatChung.';
    END
    IF COL_LENGTH(N'TaiLieuKyThuatChung', N'TenMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuKyThuatChung ADD TenMau NVARCHAR(255) NULL;
        PRINT N'OK: them cot TenMau vao TaiLieuKyThuatChung.';
    END
END
GO

-- 4) BangKeBanThanhPham: LaMau / TenMau / GhiChu / TenPhieu (v534, v650).
IF OBJECT_ID(N'BangKeBanThanhPham', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'BangKeBanThanhPham', N'LaMau') IS NULL
    BEGIN
        ALTER TABLE BangKeBanThanhPham ADD LaMau BIT NOT NULL CONSTRAINT DF_BKBTP_LaMau DEFAULT 0;
        PRINT N'OK: them cot LaMau vao BangKeBanThanhPham.';
    END
    IF COL_LENGTH(N'BangKeBanThanhPham', N'TenMau') IS NULL
    BEGIN
        ALTER TABLE BangKeBanThanhPham ADD TenMau NVARCHAR(255) NULL;
        PRINT N'OK: them cot TenMau vao BangKeBanThanhPham.';
    END
    IF COL_LENGTH(N'BangKeBanThanhPham', N'TenPhieu') IS NULL
    BEGIN
        ALTER TABLE BangKeBanThanhPham ADD TenPhieu NVARCHAR(200) NULL;
        PRINT N'OK: them cot TenPhieu vao BangKeBanThanhPham.';
    END
END
GO

-- 5) BAO CAO: gui ket qua bang nay lai neu con loi.
SELECT t.name AS Bang,
       CASE WHEN COL_LENGTH(t.name, 'LaMau')    IS NULL THEN N'THIEU' ELSE N'OK' END AS LaMau,
       CASE WHEN COL_LENGTH(t.name, 'TenMau')   IS NULL THEN N'THIEU' ELSE N'OK' END AS TenMau,
       CASE WHEN COL_LENGTH(t.name, 'TenPhieu') IS NULL THEN N'THIEU' ELSE N'OK' END AS TenPhieu
FROM sys.tables t
WHERE t.name IN ('TaiLieuKyThuatChung', 'TaiLieuThongSoDo', 'TaiLieuMoTaSanPham', 'BangKeBanThanhPham')
ORDER BY t.name;
GO

SET NOEXEC OFF;
PRINT N'--- migration_v652: ket thuc. Sau do: pm2 restart qlnoibo + Ctrl+F5 ---';
GO


--------------------------------------------------------------------------------------------------
/* [ 54/178]  migration_v653.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [54/178] migration_v653.sql';
GO

-- ================================================================
-- migration_v653.sql  (v5.58) — BIỂU MẪU THÔNG SỐ ĐO MỚI (theo file thongsodo.xls)
--
-- Mẫu mới:  DÒNG = THÔNG SỐ (Dài áo, Rộng ngang ngực, Chéo nách...) + VỊ TRÍ ĐO + dung sai (+/-)
--           CỘT  = SIZE (80, 90, 100, 110, 120, 130, 140...)
--           Bên phải là khối "Ghi chú / YÊU CẦU KỸ THUẬT" dùng chung + ảnh sản phẩm.
-- (Trước đây: DÒNG = size, CỘT = vị trí đo — tức HOÁN VỊ so với mẫu mới.)
--
-- Thêm:
--   TaiLieuThongSoDoDong : ViTriDo (cách đo) + DungSai (+/-)
--   TaiLieuThongSoDo     : YeuCauKyThuat (khối Ghi chú) + AnhGhiChu (JSON danh sách ảnh)
-- An toàn chạy lại nhiều lần. >>> NHỚ CHỌN ĐÚNG DATABASE QLNoiBo <<<
-- ================================================================

PRINT N'--- migration_v653: database hien tai = ' + DB_NAME() + N' ---';
GO

IF OBJECT_ID(N'DonHangSanXuat', N'U') IS NULL
BEGIN
    PRINT N'*** DUNG LAI: khong thay bang DonHangSanXuat => SAI DATABASE (thuong la [master]).';
    SET NOEXEC ON;
END
GO

-- 1) Dòng thông số: thêm VỊ TRÍ ĐO + DUNG SAI
IF OBJECT_ID(N'TaiLieuThongSoDoDong', N'U') IS NULL
    PRINT N'BO QUA: chua co bang TaiLieuThongSoDoDong.';
ELSE
BEGIN
    IF COL_LENGTH(N'TaiLieuThongSoDoDong', N'ViTriDo') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDoDong ADD ViTriDo NVARCHAR(400) NULL;
        PRINT N'OK: them cot ViTriDo vao TaiLieuThongSoDoDong.';
    END
    ELSE PRINT N'DA CO: TaiLieuThongSoDoDong.ViTriDo.';

    IF COL_LENGTH(N'TaiLieuThongSoDoDong', N'DungSai') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDoDong ADD DungSai NVARCHAR(50) NULL;
        PRINT N'OK: them cot DungSai vao TaiLieuThongSoDoDong.';
    END
    ELSE PRINT N'DA CO: TaiLieuThongSoDoDong.DungSai.';
END
GO

-- 2) Header: khối Ghi chú "YÊU CẦU KỸ THUẬT" + ảnh minh hoạ (JSON mảng URL)
IF OBJECT_ID(N'TaiLieuThongSoDo', N'U') IS NULL
    PRINT N'BO QUA: chua co bang TaiLieuThongSoDo.';
ELSE
BEGIN
    IF COL_LENGTH(N'TaiLieuThongSoDo', N'YeuCauKyThuat') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDo ADD YeuCauKyThuat NVARCHAR(MAX) NULL;
        PRINT N'OK: them cot YeuCauKyThuat vao TaiLieuThongSoDo.';
    END
    ELSE PRINT N'DA CO: TaiLieuThongSoDo.YeuCauKyThuat.';

    IF COL_LENGTH(N'TaiLieuThongSoDo', N'AnhGhiChu') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDo ADD AnhGhiChu NVARCHAR(MAX) NULL;
        PRINT N'OK: them cot AnhGhiChu vao TaiLieuThongSoDo (JSON danh sach anh).';
    END
    ELSE PRINT N'DA CO: TaiLieuThongSoDo.AnhGhiChu.';

    -- Cột LaMau/TenMau (migration_v534e) — bổ sung luôn nếu thiếu (xem migration_v652).
    IF COL_LENGTH(N'TaiLieuThongSoDo', N'LaMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDo ADD LaMau BIT NOT NULL CONSTRAINT DF_TLTSD_LaMau_653 DEFAULT 0;
        PRINT N'OK: them cot LaMau vao TaiLieuThongSoDo.';
    END
    IF COL_LENGTH(N'TaiLieuThongSoDo', N'TenMau') IS NULL
    BEGIN
        ALTER TABLE TaiLieuThongSoDo ADD TenMau NVARCHAR(255) NULL;
        PRINT N'OK: them cot TenMau vao TaiLieuThongSoDo.';
    END
END
GO

-- 3) BAO CAO
SELECT 'TaiLieuThongSoDoDong' AS Bang,
       CASE WHEN COL_LENGTH('TaiLieuThongSoDoDong','ViTriDo') IS NULL THEN N'THIEU' ELSE N'OK' END AS ViTriDo,
       CASE WHEN COL_LENGTH('TaiLieuThongSoDoDong','DungSai') IS NULL THEN N'THIEU' ELSE N'OK' END AS DungSai
UNION ALL
SELECT 'TaiLieuThongSoDo',
       CASE WHEN COL_LENGTH('TaiLieuThongSoDo','YeuCauKyThuat') IS NULL THEN N'THIEU' ELSE N'OK' END,
       CASE WHEN COL_LENGTH('TaiLieuThongSoDo','AnhGhiChu') IS NULL THEN N'THIEU' ELSE N'OK' END;
GO

SET NOEXEC OFF;
PRINT N'--- migration_v653: ket thuc. Sau do: pm2 restart qlnoibo + Ctrl+F5 ---';
GO


--------------------------------------------------------------------------------------------------
/* [ 55/178]  migration_v654.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [55/178] migration_v654.sql';
GO

-- ================================================================
-- migration_v654.sql  (v5.59) — KẾT NỐI MÁY CHẤM CÔNG HIKVISION (DS-K1T342MFWX)
--
-- Máy Hikvision KHÔNG dùng giao thức ZKTeco (cổng 4370) mà dùng ISAPI qua HTTP,
-- xác thực Digest bằng TÀI KHOẢN/MẬT KHẨU của máy (mặc định user 'admin').
-- => Bảng MayChamCong cần thêm: TenDangNhap, MatKhau, DungHTTPS.
--
-- An toàn chạy lại nhiều lần. >>> NHỚ CHỌN ĐÚNG DATABASE QLNoiBo <<<
-- ================================================================

PRINT N'--- migration_v654: database hien tai = ' + DB_NAME() + N' ---';
GO

IF OBJECT_ID(N'DonHangSanXuat', N'U') IS NULL
BEGIN
    PRINT N'*** DUNG LAI: khong thay bang DonHangSanXuat => SAI DATABASE (thuong la [master]).';
    SET NOEXEC ON;
END
GO

IF OBJECT_ID(N'MayChamCong', N'U') IS NULL
    PRINT N'BO QUA: chua co bang MayChamCong (can migration_v610).';
ELSE
BEGIN
    IF COL_LENGTH(N'MayChamCong', N'TenDangNhap') IS NULL
    BEGIN
        ALTER TABLE MayChamCong ADD TenDangNhap NVARCHAR(100) NULL;
        PRINT N'OK: them cot TenDangNhap vao MayChamCong.';
    END
    ELSE PRINT N'DA CO: MayChamCong.TenDangNhap.';

    IF COL_LENGTH(N'MayChamCong', N'MatKhau') IS NULL
    BEGIN
        ALTER TABLE MayChamCong ADD MatKhau NVARCHAR(200) NULL;
        PRINT N'OK: them cot MatKhau vao MayChamCong.';
    END
    ELSE PRINT N'DA CO: MayChamCong.MatKhau.';

    IF COL_LENGTH(N'MayChamCong', N'DungHTTPS') IS NULL
    BEGIN
        ALTER TABLE MayChamCong ADD DungHTTPS BIT NOT NULL CONSTRAINT DF_MayChamCong_HTTPS DEFAULT 0;
        PRINT N'OK: them cot DungHTTPS vao MayChamCong (mac dinh 0 = dung HTTP).';
    END
    ELSE PRINT N'DA CO: MayChamCong.DungHTTPS.';
END
GO

-- Báo cáo
SELECT MayChamCongID, TenMay, DiaChiIP, Port, LoaiGiaoThuc,
       CASE WHEN TenDangNhap IS NULL OR TenDangNhap = N'' THEN N'(chua dat)' ELSE TenDangNhap END AS TenDangNhap,
       CASE WHEN MatKhau IS NULL OR MatKhau = N'' THEN N'(chua dat)' ELSE N'***' END AS MatKhau,
       DungHTTPS
FROM MayChamCong ORDER BY MayChamCongID;
GO

SET NOEXEC OFF;
PRINT N'--- migration_v654: ket thuc. Sau do: pm2 restart qlnoibo + Ctrl+F5 ---';
PRINT N'Luu y: may Hikvision -> chon Giao thuc = Hikvision, Port = 80, nhap tai khoan/mat khau cua may.';
GO


--------------------------------------------------------------------------------------------------
/* [ 56/178]  migration_v655.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [56/178] migration_v655.sql';
GO

-- ================================================================
-- migration_v655.sql  (v5.60) — CÀI ĐẶT CHẤM CÔNG (giờ vào/ra, 1 công, tăng ca)
--   + lưu SỐ GIỜ LÀM THỰC của từng ngày để đối chiếu khi công < 1.
--
-- Cấu hình lưu ở bảng key-value CauHinh (khoá 'CHAM_CONG', giá trị JSON) — cùng cách với
-- cấu hình máy in tem (khoá 'MAY_IN_TEM', xem migration_v644).
-- An toàn chạy lại nhiều lần. >>> NHỚ CHỌN ĐÚNG DATABASE QLNoiBo <<<
-- ================================================================

PRINT N'--- migration_v655: database hien tai = ' + DB_NAME() + N' ---';
GO

IF OBJECT_ID(N'DonHangSanXuat', N'U') IS NULL
BEGIN
    PRINT N'*** DUNG LAI: khong thay bang DonHangSanXuat => SAI DATABASE (thuong la [master]).';
    SET NOEXEC ON;
END
GO

-- 1) Bang cau hinh key-value (co the chua ton tai neu chua chay migration_v644)
IF OBJECT_ID(N'CauHinh', N'U') IS NULL
BEGIN
    CREATE TABLE CauHinh (
        Khoa      NVARCHAR(80)  NOT NULL PRIMARY KEY,
        GiaTri    NVARCHAR(MAX) NULL,
        UpdatedAt DATETIME2     NULL
    );
    PRINT N'OK: da tao bang CauHinh.';
END
ELSE PRINT N'DA CO: bang CauHinh.';
GO

-- 2) ChamCongNgay: luu so gio lam thuc (de biet vi sao cong = 0.5, 0.75...)
IF OBJECT_ID(N'ChamCongNgay', N'U') IS NULL
    PRINT N'BO QUA: chua co bang ChamCongNgay (can migration_v610).';
ELSE
BEGIN
    IF COL_LENGTH(N'ChamCongNgay', N'SoGioLam') IS NULL
    BEGIN
        ALTER TABLE ChamCongNgay ADD SoGioLam DECIMAL(5,2) NULL;
        PRINT N'OK: them cot SoGioLam vao ChamCongNgay.';
    END
    ELSE PRINT N'DA CO: ChamCongNgay.SoGioLam.';
END
GO

-- 3) Cai dat MAC DINH (chi chen neu chua co - KHONG ghi de cau hinh dang dung)
IF NOT EXISTS (SELECT 1 FROM CauHinh WHERE Khoa = N'CHAM_CONG')
BEGIN
    INSERT INTO CauHinh (Khoa, GiaTri, UpdatedAt) VALUES (N'CHAM_CONG',
      N'{"gioVao":"08:00","gioRa":"17:00","nghiTruaTu":"12:00","nghiTruaDen":"13:00","soGioMotCong":8,"lamTronCong":0,"toiThieuTinhCongPhut":30,"otBatDauSauPhut":30,"otLamTronGio":0.5,"otToiDaGioNgay":6,"tinhOtTruocGioVao":false,"ngayLe":[]}',
      SYSDATETIME());
    PRINT N'OK: da tao cau hinh cham cong MAC DINH (8:00-17:00, nghi trua 12-13, 8 gio = 1 cong).';
END
ELSE PRINT N'DA CO: cau hinh CHAM_CONG (giu nguyen, khong ghi de).';
GO

SELECT Khoa, GiaTri, UpdatedAt FROM CauHinh WHERE Khoa = N'CHAM_CONG';
GO

SET NOEXEC OFF;
PRINT N'--- migration_v655: ket thuc. Sau do: pm2 restart qlnoibo + Ctrl+F5 ---';
GO


--------------------------------------------------------------------------------------------------
/* [ 57/178]  migration_v656.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [57/178] migration_v656.sql';
GO

-- ================================================================
-- migration_v656.sql  (v5.62) — CÔNG KHAI THẺ KHO THEO TỪNG DANH MỤC
--
-- Mục tiêu: mỗi "Danh mục thẻ kho" có 1 ĐƯỜNG LINK RIÊNG để gửi khách xem, và chỉ danh mục
-- được BẬT công khai mới xem được (danh mục chưa bật -> mở link báo không tồn tại).
--
-- Thêm vào TheKhoDanhMuc:
--   CongKhai BIT      : công tắc Bật/Tắt chia sẻ (mặc định 0 = TẮT -> an toàn, không lộ gì sau khi cập nhật)
--   Slug     NVARCHAR : mã đường link không dấu (vd 'hang-he-2026'); dùng trong URL thay cho ID nội bộ
--   TieuDeCongKhai    : tiêu đề hiện trên trang khách xem (để trống = dùng tên danh mục)
--   MoTaCongKhai      : dòng mô tả ngắn dưới tiêu đề (tùy chọn)
--
-- An toàn chạy lại nhiều lần. >>> NHỚ CHỌN ĐÚNG DATABASE QLNoiBo <<<
-- ================================================================

PRINT N'--- migration_v656: database hien tai = ' + DB_NAME() + N' ---';
GO

IF OBJECT_ID(N'DonHangSanXuat', N'U') IS NULL
BEGIN
    PRINT N'*** DUNG LAI: khong thay bang DonHangSanXuat => SAI DATABASE (thuong la [master]).';
    SET NOEXEC ON;
END
GO

IF OBJECT_ID(N'TheKhoDanhMuc', N'U') IS NULL
    PRINT N'BO QUA: chua co bang TheKhoDanhMuc.';
ELSE
BEGIN
    IF COL_LENGTH(N'TheKhoDanhMuc', N'CongKhai') IS NULL
    BEGIN
        ALTER TABLE TheKhoDanhMuc ADD CongKhai BIT NOT NULL CONSTRAINT DF_TKDM_CongKhai DEFAULT 0;
        PRINT N'OK: them cot CongKhai vao TheKhoDanhMuc (mac dinh 0 = TAT).';
    END
    ELSE PRINT N'DA CO: TheKhoDanhMuc.CongKhai.';

    IF COL_LENGTH(N'TheKhoDanhMuc', N'Slug') IS NULL
    BEGIN
        ALTER TABLE TheKhoDanhMuc ADD Slug NVARCHAR(120) NULL;
        PRINT N'OK: them cot Slug vao TheKhoDanhMuc.';
    END
    ELSE PRINT N'DA CO: TheKhoDanhMuc.Slug.';

    IF COL_LENGTH(N'TheKhoDanhMuc', N'TieuDeCongKhai') IS NULL
    BEGIN
        ALTER TABLE TheKhoDanhMuc ADD TieuDeCongKhai NVARCHAR(200) NULL;
        PRINT N'OK: them cot TieuDeCongKhai vao TheKhoDanhMuc.';
    END

    IF COL_LENGTH(N'TheKhoDanhMuc', N'MoTaCongKhai') IS NULL
    BEGIN
        ALTER TABLE TheKhoDanhMuc ADD MoTaCongKhai NVARCHAR(500) NULL;
        PRINT N'OK: them cot MoTaCongKhai vao TheKhoDanhMuc.';
    END
END
GO

-- Sinh Slug cho các danh mục đang có (bỏ dấu, thay khoảng trắng bằng '-', chữ thường).
-- Chỉ điền cho dòng CHƯA có Slug; không ghi đè slug người dùng tự đặt.
IF OBJECT_ID(N'TheKhoDanhMuc', N'U') IS NOT NULL AND COL_LENGTH(N'TheKhoDanhMuc', N'Slug') IS NOT NULL
BEGIN
    UPDATE TheKhoDanhMuc
    SET Slug = LOWER(
        REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
        REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
        REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
            LTRIM(RTRIM(TenTheKho)) COLLATE Vietnamese_CI_AI,
            N' ', N'-'), N'/', N'-'), N'\', N'-'), N'.', N''), N',', N''),
            N'(', N''), N')', N''), N'''', N''), N'"', N''), N'&', N'-'),
            N'+', N'-'), N'#', N''), N'%', N''), N'?', N''), N'=', N''),
            N':', N''), N';', N''), N'!', N''), N'*', N''), N'@', N''),
            N'[', N''), N']', N''), N'{', N''), N'}', N''), N'|', N'-'),
            N'<', N''), N'>', N''), N'~', N''), N'`', N''), N'^', N'')
    )
    WHERE Slug IS NULL OR LTRIM(RTRIM(Slug)) = N'';
    PRINT N'OK: da sinh Slug cho cac danh muc chua co (dung COLLATE Vietnamese_CI_AI de bo dau).';

    -- Gộp dấu '-' liên tiếp (chạy vài lượt cho chắc)
    UPDATE TheKhoDanhMuc SET Slug = REPLACE(Slug, N'--', N'-') WHERE Slug LIKE N'%--%';
    UPDATE TheKhoDanhMuc SET Slug = REPLACE(Slug, N'--', N'-') WHERE Slug LIKE N'%--%';
    UPDATE TheKhoDanhMuc SET Slug = REPLACE(Slug, N'--', N'-') WHERE Slug LIKE N'%--%';

    -- Nếu trùng slug: thêm ID vào sau cho khác nhau.
    UPDATE d SET Slug = d.Slug + N'-' + CAST(d.TheKhoDanhMucID AS NVARCHAR(10))
    FROM TheKhoDanhMuc d
    WHERE EXISTS (SELECT 1 FROM TheKhoDanhMuc x WHERE x.Slug = d.Slug AND x.TheKhoDanhMucID < d.TheKhoDanhMucID);
END
GO

-- Chỉ mục duy nhất trên Slug (bỏ qua NULL) — chặn 2 danh mục cùng đường link.
IF OBJECT_ID(N'TheKhoDanhMuc', N'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TheKhoDanhMuc_Slug' AND object_id = OBJECT_ID(N'TheKhoDanhMuc'))
BEGIN
    BEGIN TRY
        CREATE UNIQUE INDEX UX_TheKhoDanhMuc_Slug ON TheKhoDanhMuc(Slug) WHERE Slug IS NOT NULL;
        PRINT N'OK: da tao chi muc duy nhat UX_TheKhoDanhMuc_Slug.';
    END TRY
    BEGIN CATCH
        PRINT N'CANH BAO: khong tao duoc chi muc duy nhat tren Slug (co the con slug trung): ' + ERROR_MESSAGE();
    END CATCH
END
GO

SELECT TheKhoDanhMucID, TenTheKho, CongKhai, Slug, TieuDeCongKhai FROM TheKhoDanhMuc ORDER BY TenTheKho;
GO

SET NOEXEC OFF;
PRINT N'--- migration_v656: ket thuc. Sau do: pm2 restart qlnoibo + Ctrl+F5 ---';
PRINT N'Luu y: TAT CA danh muc mac dinh TAT cong khai. Vao Danh muc the kho -> bat "Cong khai" cho danh muc muon chia se.';
GO


--------------------------------------------------------------------------------------------------
/* [ 58/178]  migration_v657.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [58/178] migration_v657.sql';
GO

-- ================================================================
-- migration_v657.sql  (v5.63) — KHÁCH ĐĂNG NHẬP ĐẶT HÀNG TRÊN WEB CÔNG KHAI
--
-- Luồng đã chốt với người dùng:
--   1. NHÂN VIÊN tạo sẵn tài khoản cho từng khách (khách KHÔNG tự đăng ký) -> bảng TaiKhoanKhach.
--   2. Khách đăng nhập ở trang công khai, chỉ đặt được hàng thuộc danh mục ĐÃ BẬT công khai,
--      KHÔNG thấy số tồn kho.
--   3. Đơn khách đặt vào Danh sách đơn đặt hàng với trạng thái N'Chờ xác nhận' và
--      *** CHƯA TRỪ TỒN KHO ***. Nhân viên bấm Xác nhận thì mới trừ tồn.
--   4. Thông báo cho mọi người có quyền Thẻ kho hàng hóa (+ Admin).
--
-- Vì sao cần cột DaTruTon: bảng DonKhachDatHang hiện TRỪ TỒN NGAY khi tạo đơn, và khi chuyển
-- trạng thái sang N'Đã hủy' thì CỘNG TRẢ tồn. Nếu đơn 'Chờ xác nhận' (chưa trừ) mà bị hủy thì
-- code cũ sẽ cộng trả một lượng CHƯA TỪNG TRỪ => tồn kho bị thừa. DaTruTon là cờ đánh dấu
-- "đơn này đã trừ tồn hay chưa" để cộng/trừ luôn khớp.
--
-- An toàn chạy lại nhiều lần. >>> NHỚ CHỌN ĐÚNG DATABASE QLNoiBo <<<
-- ================================================================

PRINT N'--- migration_v657: database hien tai = ' + DB_NAME() + N' ---';
GO

IF OBJECT_ID(N'DonHangSanXuat', N'U') IS NULL
BEGIN
    PRINT N'*** DUNG LAI: khong thay bang DonHangSanXuat => SAI DATABASE (thuong la [master]).';
    SET NOEXEC ON;
END
GO

-- 1) TÀI KHOẢN KHÁCH (nhân viên tạo, gửi khách đăng nhập)
IF OBJECT_ID(N'TaiKhoanKhach', N'U') IS NULL
BEGIN
    CREATE TABLE TaiKhoanKhach (
        TaiKhoanKhachID INT IDENTITY(1,1) PRIMARY KEY,
        TenDangNhap     NVARCHAR(80)  NOT NULL UNIQUE,
        MatKhauHash     NVARCHAR(200) NOT NULL,
        TenKhach        NVARCHAR(150) NOT NULL,          -- tên hiển thị + ghi vào đơn (DonKhachDatHang.TenKhach)
        SDT             NVARCHAR(30)  NULL,
        Email           NVARCHAR(100) NULL,
        DiaChi          NVARCHAR(255) NULL,
        KhachHangID     INT NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),   -- gắn với danh mục Khách hàng (tùy chọn)
        TrangThai       NVARCHAR(20)  NOT NULL DEFAULT N'Hoạt động',              -- Hoạt động / Tạm dừng
        GhiChu          NVARCHAR(255) NULL,
        LanDangNhapCuoi DATETIME2     NULL,
        CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT N'OK: da tao bang TaiKhoanKhach.';
END
ELSE PRINT N'DA CO: bang TaiKhoanKhach.';
GO

-- 2) DonKhachDatHang: nguồn đơn + tài khoản khách + ghi chú của khách + cờ đã trừ tồn
IF OBJECT_ID(N'DonKhachDatHang', N'U') IS NULL
    PRINT N'BO QUA: chua co bang DonKhachDatHang.';
ELSE
BEGIN
    IF COL_LENGTH(N'DonKhachDatHang', N'TaiKhoanKhachID') IS NULL
    BEGIN
        ALTER TABLE DonKhachDatHang ADD TaiKhoanKhachID INT NULL;
        PRINT N'OK: them cot TaiKhoanKhachID vao DonKhachDatHang.';
    END
    IF COL_LENGTH(N'DonKhachDatHang', N'NguonDat') IS NULL
    BEGIN
        ALTER TABLE DonKhachDatHang ADD NguonDat NVARCHAR(20) NOT NULL CONSTRAINT DF_DKDH_NguonDat DEFAULT N'NoiBo';
        PRINT N'OK: them cot NguonDat vao DonKhachDatHang (NoiBo = nhan vien nhap, Web = khach tu dat).';
    END
    IF COL_LENGTH(N'DonKhachDatHang', N'GhiChuKhach') IS NULL
    BEGIN
        ALTER TABLE DonKhachDatHang ADD GhiChuKhach NVARCHAR(500) NULL;
        PRINT N'OK: them cot GhiChuKhach vao DonKhachDatHang.';
    END
    IF COL_LENGTH(N'DonKhachDatHang', N'DaTruTon') IS NULL
    BEGIN
        ALTER TABLE DonKhachDatHang ADD DaTruTon BIT NOT NULL CONSTRAINT DF_DKDH_DaTruTon DEFAULT 1;
        PRINT N'*** OK: them cot DaTruTon (mac dinh 1). Xem giai thich o dau file.';
    END
    IF COL_LENGTH(N'DonKhachDatHang', N'NguoiXacNhanID') IS NULL
    BEGIN
        ALTER TABLE DonKhachDatHang ADD NguoiXacNhanID INT NULL;
        PRINT N'OK: them cot NguoiXacNhanID vao DonKhachDatHang.';
    END
    IF COL_LENGTH(N'DonKhachDatHang', N'ThoiGianXacNhan') IS NULL
    BEGIN
        ALTER TABLE DonKhachDatHang ADD ThoiGianXacNhan DATETIME2 NULL;
        PRINT N'OK: them cot ThoiGianXacNhan vao DonKhachDatHang.';
    END
END
GO

-- Dữ liệu CŨ: mọi đơn đã tạo trước bản này đều ĐÃ trừ tồn lúc tạo, TRỪ đơn đã hủy (đã được cộng trả).
IF OBJECT_ID(N'DonKhachDatHang', N'U') IS NOT NULL AND COL_LENGTH(N'DonKhachDatHang', N'DaTruTon') IS NOT NULL
BEGIN
    UPDATE DonKhachDatHang SET DaTruTon = 0 WHERE TrangThai = N'Đã hủy';
    PRINT N'OK: da danh dau DaTruTon=0 cho cac don DA HUY (ton da duoc cong tra tu truoc).';
END
GO

-- 3) Quyền: thêm chức năng "Tài khoản khách" trong phân hệ Thẻ kho hàng hóa (KHOHANG)
IF OBJECT_ID(N'ChucNang', N'U') IS NOT NULL
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('KHOHANG', 'taikhoankhach', N'Tài khoản khách (đặt hàng web)', 90)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
        INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT N'OK: da them ChucNang KHOHANG/taikhoankhach vao ma tran phan quyen.';
END
GO

SELECT 'TaiKhoanKhach' AS Bang, COUNT(*) AS SoDong FROM TaiKhoanKhach
UNION ALL
SELECT 'DonKhachDatHang (Cho xac nhan)', COUNT(*) FROM DonKhachDatHang WHERE TrangThai = N'Chờ xác nhận';
GO

SET NOEXEC OFF;
PRINT N'--- migration_v657: ket thuc. Sau do: pm2 restart qlnoibo + Ctrl+F5 ---';
PRINT N'Buoc tiep: Tho kho hang hoa -> tab "Tai khoan khach" -> tao tai khoan cho khach, roi gui link danh muc + tai khoan.';
GO


--------------------------------------------------------------------------------------------------
/* [ 59/178]  migration_v658.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [59/178] migration_v658.sql';
GO

/* ================================================================
   migration_v658.sql  (QLNoiBo v5.65)

   MỤC ĐÍCH: Thẻ kho hàng hóa sắp xếp theo YÊU CẦU MỚI
     - Mã hàng HẾT HÀNG (tồn <= 0) tụt xuống DƯỚI CÙNG.
     - Mã hàng vừa tạo / vừa lưu gần nhất nằm TRÊN CÙNG.

   Để biết "lần lưu cuối cùng" thì bảng TheKhoHangHoa cần cột UpdatedAt
   (trước đây chỉ có CreatedAt). Bản này:
     1. Thêm cột UpdatedAt DATETIME2 NULL (nếu chưa có).
     2. Điền UpdatedAt = CreatedAt cho toàn bộ dòng cũ (để thứ tự ban đầu
        vẫn hợp lý: hàng tạo sau nằm trên).
   Từ v5.65 backend tự cập nhật UpdatedAt mỗi lần bấm Lưu ở form Sửa thẻ kho.

   AN TOÀN: chỉ THÊM cột, KHÔNG sửa/xóa dữ liệu. Chạy nhiều lần vô hại.
   Nếu CHƯA chạy file này, phần mềm vẫn chạy bình thường (backend tự dò cột,
   thiếu thì xếp theo ngày tạo) — nhưng thứ tự sẽ không đổi khi Sửa thẻ kho.
   ================================================================ */
USE QLNoiBo;
GO

-- Chặn chạy nhầm database (SSMS hay mở New Query ở master).
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    PRINT '*** SAI DATABASE: dang o [' + DB_NAME() + ']. Hay chon QLNoiBo roi chay lai. ***';
    SET NOEXEC ON;
END
GO

IF OBJECT_ID('dbo.TheKhoHangHoa', 'U') IS NULL
    PRINT '!! Khong tim thay bang TheKhoHangHoa - bo qua.';
ELSE IF COL_LENGTH('dbo.TheKhoHangHoa', 'UpdatedAt') IS NULL
BEGIN
    ALTER TABLE dbo.TheKhoHangHoa ADD UpdatedAt DATETIME2 NULL;
    PRINT '   + TheKhoHangHoa.UpdatedAt da them.';
END
ELSE
    PRINT '   = TheKhoHangHoa.UpdatedAt da co tu truoc.';
GO

-- Dòng cũ chưa có UpdatedAt -> lấy theo CreatedAt.
IF COL_LENGTH('dbo.TheKhoHangHoa', 'UpdatedAt') IS NOT NULL
BEGIN
    UPDATE dbo.TheKhoHangHoa SET UpdatedAt = CreatedAt WHERE UpdatedAt IS NULL;
    PRINT '   + Da dien UpdatedAt = CreatedAt cho cac dong cu.';
END
GO

PRINT '';
PRINT '=== migration_v658.sql HOAN TAT ===';
SELECT COL_LENGTH('dbo.TheKhoHangHoa', 'UpdatedAt') AS UpdatedAt_DoDai,
       (SELECT COUNT(*) FROM dbo.TheKhoHangHoa WHERE UpdatedAt IS NULL) AS SoDongConThieu;
GO

SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 60/178]  migration_v659.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [60/178] migration_v659.sql';
GO

/* ================================================================
   migration_v659.sql  (QLNoiBo v5.67)

   WEB PUSH NOTIFICATION — thông báo đẩy tới máy tính / điện thoại
   kể cả khi KHÔNG mở trang web.

   Bảng PushSubscription lưu "địa chỉ nhận thông báo" mà trình duyệt
   cấp cho từng THIẾT BỊ (endpoint + 2 khoá mã hoá). Một người dùng
   có thể có nhiều dòng (máy tính công ty, máy tính nhà, điện thoại).

   AN TOÀN: chỉ THÊM bảng mới, không đụng dữ liệu cũ. Chạy nhiều lần vô hại.
   ================================================================ */
USE QLNoiBo;
GO

IF DB_NAME() <> 'QLNoiBo'
BEGIN
    PRINT '*** SAI DATABASE: dang o [' + DB_NAME() + ']. Hay chon QLNoiBo roi chay lai. ***';
    SET NOEXEC ON;
END
GO

IF OBJECT_ID('dbo.PushSubscription', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PushSubscription (
        PushID      INT IDENTITY(1,1) PRIMARY KEY,
        UserID      INT NOT NULL FOREIGN KEY REFERENCES Users(UserID) ON DELETE CASCADE,
        Endpoint    NVARCHAR(500) NOT NULL,   -- địa chỉ đẩy do trình duyệt cấp (dài, duy nhất/thiết bị)
        P256dh      NVARCHAR(200) NOT NULL,   -- khoá công khai của thiết bị
        Auth        NVARCHAR(100) NOT NULL,   -- khoá xác thực của thiết bị
        UserAgent   NVARCHAR(300) NULL,       -- để người dùng nhận ra "máy nào" khi cần gỡ
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        LanGuiCuoi  DATETIME2 NULL
    );
    -- Endpoint dài -> đánh index trên 200 ký tự đầu là đủ để tra cứu nhanh.
    CREATE UNIQUE INDEX UX_PushSubscription_Endpoint ON dbo.PushSubscription (Endpoint);
    CREATE INDEX IX_PushSubscription_User ON dbo.PushSubscription (UserID);
    PRINT '   + Da tao bang PushSubscription.';
END
ELSE
    PRINT '   = Bang PushSubscription da co tu truoc.';
GO

PRINT '';
PRINT '=== migration_v659.sql HOAN TAT ===';
PRINT 'Buoc tiep theo (xem HUONG_DAN_CAI_DAT.md BUOC 2.86):';
PRINT '   1) cd backend  &&  npm install web-push';
PRINT '   2) node utils/taoVapidKeys.js   -> dan 3 dong VAPID_* vao .env';
PRINT '   3) pm2 restart qlnoibo';
SELECT OBJECT_ID('dbo.PushSubscription') AS PushSubscription_ObjectID;
GO

SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 61/178]  migration_v660.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [61/178] migration_v660.sql';
GO

/* ================================================================
   migration_v660.sql  (QLNoiBo v5.87)

   MỤC ĐÍCH: thêm 3 cột ẢNH (chỉ lưu ĐƯỜNG DẪN /uploads/..., giống mọi ảnh
   khác trong phần mềm — KHÔNG nhồi ảnh vào database):

     1. DonHangDonGiaInThe.AnhMinhHoa  — ảnh cho TỪNG DÒNG đơn giá in thêu.
     2. DanhMucPhuKien.AnhDaiDien      — ảnh của từng phụ kiện (danh mục).
     3. TienDoCatChiTietCay.AnhCay     — ảnh chụp TỪNG CÂY VẢI ở công đoạn Cắt
                                          (chụp bằng camera điện thoại hoặc tải file).

   AN TOÀN: chỉ THÊM cột, KHÔNG sửa/xóa dữ liệu. Chạy nhiều lần vô hại.
   Nếu CHƯA chạy file này: các màn hình vẫn mở bình thường (backend dò cột
   bằng COL_LENGTH, thiếu cột thì bỏ qua phần ảnh) — chỉ là chưa lưu được ảnh.
   ================================================================ */
USE QLNoiBo;
GO

-- Chặn chạy nhầm database (SSMS hay mở New Query ở master).
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    PRINT '*** SAI DATABASE: dang o [' + DB_NAME() + ']. Hay chon QLNoiBo roi chay lai. ***';
    SET NOEXEC ON;
END
GO

-- 1) Đơn giá in thêu: ảnh minh họa cho từng dòng hạng mục.
IF OBJECT_ID('dbo.DonHangDonGiaInThe', 'U') IS NULL
    PRINT '!! Khong tim thay bang DonHangDonGiaInThe - bo qua.';
ELSE IF COL_LENGTH('dbo.DonHangDonGiaInThe', 'AnhMinhHoa') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangDonGiaInThe ADD AnhMinhHoa NVARCHAR(500) NULL;
    PRINT '   + DonHangDonGiaInThe.AnhMinhHoa da them.';
END
ELSE
    PRINT '   = DonHangDonGiaInThe.AnhMinhHoa da co tu truoc.';
GO

-- 2) Danh mục phụ kiện: ảnh của phụ kiện.
IF OBJECT_ID('dbo.DanhMucPhuKien', 'U') IS NULL
    PRINT '!! Khong tim thay bang DanhMucPhuKien - bo qua.';
ELSE IF COL_LENGTH('dbo.DanhMucPhuKien', 'AnhDaiDien') IS NULL
BEGIN
    ALTER TABLE dbo.DanhMucPhuKien ADD AnhDaiDien NVARCHAR(500) NULL;
    PRINT '   + DanhMucPhuKien.AnhDaiDien da them.';
END
ELSE
    PRINT '   = DanhMucPhuKien.AnhDaiDien da co tu truoc.';
GO

-- 3) Công đoạn Cắt: ảnh chụp từng cây vải trong 1 lần ghi tiến độ.
IF OBJECT_ID('dbo.TienDoCatChiTietCay', 'U') IS NULL
    PRINT '!! Khong tim thay bang TienDoCatChiTietCay - bo qua.';
ELSE IF COL_LENGTH('dbo.TienDoCatChiTietCay', 'AnhCay') IS NULL
BEGIN
    ALTER TABLE dbo.TienDoCatChiTietCay ADD AnhCay NVARCHAR(500) NULL;
    PRINT '   + TienDoCatChiTietCay.AnhCay da them.';
END
ELSE
    PRINT '   = TienDoCatChiTietCay.AnhCay da co tu truoc.';
GO

PRINT '';
PRINT '=== migration_v660.sql HOAN TAT ===';
SELECT COL_LENGTH('dbo.DonHangDonGiaInThe', 'AnhMinhHoa') AS DonGiaInThe_AnhMinhHoa,
       COL_LENGTH('dbo.DanhMucPhuKien',     'AnhDaiDien') AS PhuKien_AnhDaiDien,
       COL_LENGTH('dbo.TienDoCatChiTietCay','AnhCay')     AS Cat_AnhCay;
GO

SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 62/178]  migration_v661.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [62/178] migration_v661.sql';
GO

/* ================================================================
   migration_v661.sql  (QLNoiBo v5.91)

   MỤC ĐÍCH: thêm chức năng "LƯƠNG TRẢI VẢI CẮT" trong phân hệ Tính lương.

     1. Bảng CauHinhLuongCat — HỆ SỐ LƯƠNG của từng nhân viên bộ phận Cắt
        (mặc định 1.0 nếu chưa khai).
     2. Seed khoá cấu hình 'LUONG_CAT' trong bảng CauHinh — chứa ĐƠN GIÁ
        (mặc định 1100 đ) dùng cho công thức:
            mét sơ đồ × tổng số lớp × khổ vải × đơn giá = tiền 1 sơ đồ
        Sửa đơn giá ngay trong phần mềm, KHÔNG cần sửa code.
     3. Seed ChucNang 'luongtraivaicat' để phân quyền tab mới như các tab lương khác.

   AN TOÀN: chỉ THÊM, không sửa/xóa dữ liệu cũ. Chạy nhiều lần vô hại.
   ================================================================ */
USE QLNoiBo;
GO

IF DB_NAME() <> 'QLNoiBo'
BEGIN
    PRINT '*** SAI DATABASE: dang o [' + DB_NAME() + ']. Hay chon QLNoiBo roi chay lai. ***';
    SET NOEXEC ON;
END
GO

-- 1) Hệ số lương từng nhân viên cắt.
IF OBJECT_ID('dbo.CauHinhLuongCat', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CauHinhLuongCat (
        NhanVienID  INT NOT NULL PRIMARY KEY FOREIGN KEY REFERENCES NhanVien(NhanVienID),
        HeSoLuong   DECIMAL(10,3) NOT NULL DEFAULT 1,
        GhiChu      NVARCHAR(255) NULL,
        UpdatedAt   DATETIME2 NULL
    );
    PRINT '   + Da tao bang CauHinhLuongCat.';
END
ELSE
    PRINT '   = Bang CauHinhLuongCat da co tu truoc.';
GO

-- 2) Đơn giá cắt (JSON trong CauHinh). Bảng CauHinh do migration_v655 tạo.
IF OBJECT_ID('dbo.CauHinh', 'U') IS NULL
    PRINT '!! Chua co bang CauHinh - hay chay migration_v655.sql truoc.';
ELSE IF NOT EXISTS (SELECT 1 FROM dbo.CauHinh WHERE Khoa = N'LUONG_CAT')
BEGIN
    INSERT INTO dbo.CauHinh (Khoa, GiaTri, UpdatedAt)
    VALUES (N'LUONG_CAT', N'{"donGia":1100}', SYSDATETIME());
    PRINT '   + Da seed CauHinh[LUONG_CAT] = don gia 1100.';
END
ELSE
    PRINT '   = CauHinh[LUONG_CAT] da co tu truoc (khong ghi de don gia dang dung).';
GO

-- 3) Chức năng phân quyền cho tab mới (giống luongmay / luongladonggoi).
IF OBJECT_ID('dbo.ChucNang', 'U') IS NULL
    PRINT '!! Chua co bang ChucNang - bo qua phan seed phan quyen.';
ELSE
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('PAYROLL', 'luongtraivaicat', N'Lương trải vải cắt', 7)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
      INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '   + Da seed ChucNang PAYROLL/luongtraivaicat.';
END
GO

PRINT '';
PRINT '=== migration_v661.sql HOAN TAT ===';
SELECT (SELECT COUNT(*) FROM dbo.CauHinhLuongCat) AS SoNhanVienDaKhaiHeSo,
       (SELECT GiaTri FROM dbo.CauHinh WHERE Khoa = N'LUONG_CAT') AS CauHinh_LuongCat;
GO

SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 63/178]  migration_v662.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [63/178] migration_v662.sql';
GO

/* ================================================================
   MIGRATION v6.01 — (1) Sổ cắt: cột GIẬT CẤP; (2) Giao in thêu: HẠNG MỤC IN THÊU
   ----------------------------------------------------------------
   1) TienDoCatChiTietCay.SoCaiGiatCap (INT NULL)
      Số lượng CÁI cắt giật cấp của từng cây/bàn cắt.
      QUY TẮC NGHIỆP VỤ (theo yêu cầu): giật cấp KHÔNG cộng vào SỐ LỚP, chỉ cộng vào TỔNG SỐ LƯỢNG CÁI
      của bàn cắt đó. Vì vậy:
        - Cột tính sẵn SoLuongCai (= SoLuongLop * HeSoQuyDoi, PERSISTED từ migration_v5_qlsx.sql) GIỮ
          NGUYÊN, KHÔNG sửa công thức (sửa cột tính sẵn phải DROP/ADD lại, rủi ro cao và không cần thiết).
        - Tổng SL cái thật = SoLuongCai + ISNULL(SoCaiGiatCap, 0) — được cộng ở tầng code (qlsx.js khi ghi
          TienDoChiTietMau, và ở bản in sổ cắt).
      Hệ quả có Ý ĐỊNH: TienDoChiTietMau (SL cắt theo màu — Kho nhập / báo cáo năng suất đọc) TĂNG thêm
      phần giật cấp. KHÔNG ảnh hưởng: Bảng kê BTP (điền theo SỐ LỚP) và Lương trải vải cắt (mét × lớp × khổ).

   2) DonHangNhaInTheu.HangMucInThe (NVARCHAR(200) NULL)
      Tên hạng mục in/thêu của dòng giao — CHỌN từ "Đơn giá in thêu" của đơn (DonHangDonGiaInThe.Ten)
      nhưng lưu dạng CHỮ (snapshot), KHÔNG lưu khóa ngoại: màn "Đơn giá in thêu" khi Lưu là XÓA HẾT dòng
      của bản rồi chèn lại (ID đổi mỗi lần sửa) nên khóa ngoại sẽ mồ côi. Cùng quy ước với
      TienDoSanXuat.TenNhaGiaCongTaiThoiDiem.
      Bảng lương gia công in thêu: dòng ĐÃ chọn hạng mục -> đơn giá = đơn giá CỦA hạng mục đó; dòng để
      trống (dữ liệu cũ) -> giữ cách cũ = TỔNG đơn giá in thêu của đơn.

   Chạy 1 lần. IDEMPOTENT. Chạy được nhiều lần không lỗi.
   YEU CAU: migration_v5_qlsx.sql (TienDoCatChiTietCay), migration_v532.sql (DonHangNhaInTheu).
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------- 1. TienDoCatChiTietCay.SoCaiGiatCap ---------------- */
IF COL_LENGTH('TienDoCatChiTietCay', 'SoCaiGiatCap') IS NULL
BEGIN
    ALTER TABLE TienDoCatChiTietCay ADD SoCaiGiatCap INT NULL;
    PRINT 'Da them TienDoCatChiTietCay.SoCaiGiatCap.';
END
ELSE PRINT 'TienDoCatChiTietCay.SoCaiGiatCap da co, bo qua.';
GO

/* ---------------- 2. DonHangNhaInTheu.HangMucInThe ---------------- */
IF COL_LENGTH('DonHangNhaInTheu', 'HangMucInThe') IS NULL
BEGIN
    ALTER TABLE DonHangNhaInTheu ADD HangMucInThe NVARCHAR(200) NULL;
    PRINT 'Da them DonHangNhaInTheu.HangMucInThe.';
END
ELSE PRINT 'DonHangNhaInTheu.HangMucInThe da co, bo qua.';
GO

PRINT 'MIGRATION v662 HOAN TAT.';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 64/178]  migration_v663.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [64/178] migration_v663.sql';
GO

/* ================================================================
   MIGRATION v6.02 — Ra lệnh sản xuất: NHIỀU ảnh hình in thêu
   ----------------------------------------------------------------
   Yeu cau: "Ra lệnh sản xuất, hình ảnh in thêu thêm được nhiều hình ảnh".

   Cach lam: GIU NGUYEN 1 cot DonHangSanXuat.AnhHinhIn, luu NHIEU duong dan noi bang ky tu xuong dong
   (\n) - dung quy uoc da co san cua DonHangSanXuat.PhuLieu (nhieu dong phu kien noi bang \n, tu v5.42).
   Khong tao bang con -> khong phai sua moi cho doc (in lenh SX, form sua...) thanh JOIN.
   Chi can NOI RONG cot tu NVARCHAR(500) -> NVARCHAR(MAX): 500 ky tu chi chua duoc khoang 10 duong dan,
   dinh muc do se lam MAT ANH lang le khi luu (SQL Server bao loi truncate, nhung neu driver cat bot thi
   mat du lieu ma khong ai biet).

   ALTER COLUMN kieu noi rong (NVARCHAR(500) -> NVARCHAR(MAX)) la thao tac AN TOAN: khong mat du lieu cu,
   khong doi NULL/NOT NULL. Chay 1 lan. IDEMPOTENT (kiem tra max_length = -1 nghia la da la MAX).
   YEU CAU: migration_v55.sql (da tao cot AnhHinhIn).
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('DonHangSanXuat', 'AnhHinhIn') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD AnhHinhIn NVARCHAR(MAX) NULL;
    PRINT 'Da them DonHangSanXuat.AnhHinhIn (NVARCHAR(MAX)).';
END
ELSE IF EXISTS (SELECT 1 FROM sys.columns
                WHERE object_id = OBJECT_ID('DonHangSanXuat') AND name = 'AnhHinhIn' AND max_length <> -1)
BEGIN
    ALTER TABLE DonHangSanXuat ALTER COLUMN AnhHinhIn NVARCHAR(MAX) NULL;
    PRINT 'Da noi rong DonHangSanXuat.AnhHinhIn thanh NVARCHAR(MAX) (chua duoc nhieu duong dan anh).';
END
ELSE PRINT 'DonHangSanXuat.AnhHinhIn da la NVARCHAR(MAX), bo qua.';
GO

PRINT 'MIGRATION v663 HOAN TAT.';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 65/178]  migration_v664.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [65/178] migration_v664.sql';
GO

/* ================================================================
   MIGRATION v6.04 — Định mức & Hao hụt: chuyển sang Quản lý sản xuất, khai THEO LỆNH SX + THEO LOẠI VẢI
   ----------------------------------------------------------------
   Yeu cau:
     - Dua chuc nang "Dinh muc / Hao hut" tu phan he Kho vai sang phan he Quan ly san xuat.
     - Chon lenh SX tu DANH SACH lenh (khong con go tay "Ten mau hang" phai khop chu voi Ten san pham -
       cach cu rat de sai chinh ta/khoang trang -> khong khop -> bao cao hao hut trong tron).
     - Dinh muc khai theo LOAI VAI (LoaiVai) chu khong theo tung MA VAI/ma cay, va CHON DUOC don vi tinh
       (Kg hoac Met) vi vai co the quan ly theo kg hoac theo met.
     - "SL hoan thanh" lay tu SO LUONG NHAP KHO (tien do cong doan 'KN') thay vi TongSoLuong x % hoan thanh.

   Cach lam: GIU bang DinhMucVai da co (khong mat du lieu cu), THEM 3 cot:
     - DonHangID  -> khai theo dung 1 lenh SX (NULL = dong cu khai theo MauHang, van doc duoc)
     - LoaiVaiID  -> loai vai (thay cho VaiID = ma vai cu the; cot VaiID GIU LAI cho du lieu cu)
     - DonViTinh  -> N'Kg' / N'Mét' (mac dinh Kg cho du lieu cu -> giu nguyen y nghia cot DinhMucKGTrenSP)
   + seed ChucNang('QLSX','dinhmuc') de tab moi hien theo phan quyen.
   ChucNang('KHOVAI','dinhmuc') GIU NGUYEN (mo coi) - khong xoa de khong lam hong ma tran phan quyen cu.

   Chay 1 lan. IDEMPOTENT. YEU CAU: schema.sql (bang DinhMucVai, LoaiVai, ChucNang).
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------- 1. 3 cot moi tren DinhMucVai ---------------- */
IF COL_LENGTH('DinhMucVai', 'DonHangID') IS NULL
BEGIN
    ALTER TABLE DinhMucVai ADD DonHangID INT NULL;
    PRINT 'Da them DinhMucVai.DonHangID.';
END ELSE PRINT 'DinhMucVai.DonHangID da co, bo qua.';
GO
IF COL_LENGTH('DinhMucVai', 'LoaiVaiID') IS NULL
BEGIN
    ALTER TABLE DinhMucVai ADD LoaiVaiID INT NULL;
    PRINT 'Da them DinhMucVai.LoaiVaiID.';
END ELSE PRINT 'DinhMucVai.LoaiVaiID da co, bo qua.';
GO
IF COL_LENGTH('DinhMucVai', 'DonViTinh') IS NULL
BEGIN
    ALTER TABLE DinhMucVai ADD DonViTinh NVARCHAR(20) NULL;
    PRINT 'Da them DinhMucVai.DonViTinh.';
END ELSE PRINT 'DinhMucVai.DonViTinh da co, bo qua.';
GO

-- Du lieu cu: dinh muc von la KG/SP -> gan don vi Kg de bao cao hieu dung.
UPDATE DinhMucVai SET DonViTinh = N'Kg' WHERE DonViTinh IS NULL OR LTRIM(RTRIM(DonViTinh)) = N'';
GO

-- Du lieu cu tro toi VaiID (ma vai): suy ra LoaiVaiID tuong ung de van hien dung o ban moi.
UPDATE dm SET dm.LoaiVaiID = dv.LoaiVaiID
FROM DinhMucVai dm JOIN DanhMucVai dv ON dv.VaiID = dm.VaiID
WHERE dm.LoaiVaiID IS NULL AND dm.VaiID IS NOT NULL;
GO

-- Du lieu cu khop theo TEN san pham: gan luon DonHangID neu ten khop DUY NHAT 1 lenh SX
-- (khop nhieu lenh thi de NULL, dong do van doc duoc theo MauHang nhu truoc).
UPDATE dm SET dm.DonHangID = x.DonHangID
FROM DinhMucVai dm
CROSS APPLY (
    SELECT MIN(d.DonHangID) AS DonHangID, COUNT(*) AS SoLenh
    FROM DonHangSanXuat d
    WHERE LTRIM(RTRIM(LOWER(d.TenSanPham))) = LTRIM(RTRIM(LOWER(dm.MauHang)))
) x
WHERE dm.DonHangID IS NULL AND x.SoLenh = 1;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_DinhMucVai_Don')
    CREATE INDEX IX_DinhMucVai_Don ON DinhMucVai(DonHangID);
GO

/* ---------------- 2. ChucNang cho tab moi trong QLSX ---------------- */
IF OBJECT_ID('dbo.ChucNang', 'U') IS NULL
    PRINT '!! Chua co bang ChucNang - bo qua phan seed phan quyen.';
ELSE
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('QLSX', 'dinhmuc', N'Định mức & Hao hụt', 13)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
      INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT 'Da seed ChucNang QLSX/dinhmuc (nho CAP QUYEN cho nhom/nguoi dung trong Ma tran phan quyen).';
END
GO

PRINT '';
PRINT '=== MIGRATION v664 HOAN TAT ===';
SELECT COUNT(*) AS SoDongDinhMuc,
       SUM(CASE WHEN DonHangID IS NOT NULL THEN 1 ELSE 0 END) AS DaGanLenhSX,
       SUM(CASE WHEN LoaiVaiID IS NOT NULL THEN 1 ELSE 0 END) AS DaGanLoaiVai
FROM DinhMucVai;
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 66/178]  migration_v665.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [66/178] migration_v665.sql';
GO

/* ================================================================
   MIGRATION v6.15 — TÍNH GIÁ THÀNH SẢN PHẨM THEO LỆNH SẢN XUẤT
   ----------------------------------------------------------------
   Chuc nang moi trong phan he Quan ly san xuat: gom MOI chi phi lien quan den 1 lenh SX de ra gia thanh
   1 san pham. Cac khoan chi phi VON DA CO SAN trong CSDL (khong tao bang moi):
     1. Vai      = SO KG/MET DA DUNG khi cat cua tung cay (TienDoCatChiTietCay.SoKgMetSuDung)
                   x DON GIA CUA CHINH CAY DO (VaiCay.DonGiaNhap)
     2. Phu kien = SL xuat cho don (PhieuPhuKienChiTiet cua phieu Xuat) x don gia LAN NHAP GAN NHAT
                   (phieu Xuat khong co cot don gia - xem migration_v54.sql)
     3. Gia cong ngoai = DonHangChiTietNhaGiaCong.SoLuongNhan x don gia hang muc gia cong
        May nha lam    = PhanCongMay.SoLuong x thanh tien/cai (dung DUNG cong thuc cua bang luong khoan may)
     4. In theu  = DonHangNhaInTheu.SoLuongNhan x don gia hang muc in theu (xem migration_v662.sql)
   Chi THIEU 1 thu: cac khoan CHI PHI CHUNG nhap tay (dien, nuoc, khau hao, van chuyen...) -> bang moi
   ChiPhiChungDonHang duoi day.

   Gia thanh 1 SP = TONG chi phi / SL hoan thanh (SL NHAP KHO thuc te; chua nhap kho thi lay SL cat).

   Chay 1 lan. IDEMPOTENT. YEU CAU: schema.sql, migration_v5_chucnang.sql.
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------- 1. Bang chi phi chung nhap tay theo tung lenh SX ---------------- */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChiPhiChungDonHang')
BEGIN
    CREATE TABLE ChiPhiChungDonHang (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID   INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        TenChiPhi   NVARCHAR(200) NOT NULL,          -- vd: Dien nuoc, Van chuyen, Khau hao may...
        SoTien      DECIMAL(18,2) NOT NULL DEFAULT 0,
        GhiChu      NVARCHAR(255) NULL,
        ThuTu       INT NULL,
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_ChiPhiChungDonHang_Don ON ChiPhiChungDonHang(DonHangID);
    PRINT 'Da tao bang ChiPhiChungDonHang.';
END ELSE PRINT 'Bang ChiPhiChungDonHang da ton tai, bo qua.';
GO

/* ---------------- 2. ChucNang cho tab moi trong QLSX ---------------- */
IF OBJECT_ID('dbo.ChucNang', 'U') IS NULL
    PRINT '!! Chua co bang ChucNang - bo qua phan seed phan quyen.';
ELSE
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('QLSX', 'giathanh', N'Giá thành sản phẩm', 14)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
      INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT 'Da seed ChucNang QLSX/giathanh (nho CAP QUYEN trong Ma tran phan quyen).';
END
GO

PRINT '';
PRINT '=== MIGRATION v665 HOAN TAT ===';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 67/178]  migration_v666.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [67/178] migration_v666.sql';
GO

/* ================================================================
   MIGRATION v6.20 — THE KHO HANG HOA: % CHIET KHAU SHOP / NPP
   ----------------------------------------------------------------
   Yeu cau: "The kho hang hoa: them cot gia sau CK shop (nhap %), cot gia sau CK NPP (nhap %)".
   => NGUOI DUNG CHI NHAP % CHIET KHAU, gia sau CK KHONG luu vao CSDL ma TINH LUC DOC:
        Gia sau CK = GiaBan x (1 - PhanTram/100)
      (nguyen tac da dung tu v5.89/v6.06: tinh o duong DOC de du lieu cu khong can migration du lieu;
       sua GiaBan la moi cot gia sau CK tu dung theo, khong bao gio lech)

   !! LUU Y VE DON VI: 2 cot nay luu SO PHAN TRAM (20 = 20%), KHAC voi
      BaoGiaAloha.PhanTramVAT (luu dang PHAN SO: 0.1 = 10%). Dung sao chep cong thuc giua 2 cho.

   DECIMAL(5,2) => toi da 999.99 (du cho 0-100, van cho phep nhap sai > 100 de con thay ma sua,
   khong chan cung o CSDL vi co the co truong hop CK 100% - hang tang).

   Chay 1 lan. IDEMPOTENT (chay lai khong sao). YEU CAU: schema.sql.
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('dbo.TheKhoHangHoa', 'PhanTramCKShop') IS NULL
BEGIN
    ALTER TABLE dbo.TheKhoHangHoa ADD PhanTramCKShop DECIMAL(5,2) NULL;   -- 20 = 20% (KHONG phai 0.2)
    PRINT 'Da them cot TheKhoHangHoa.PhanTramCKShop.';
END ELSE PRINT 'Cot PhanTramCKShop da ton tai, bo qua.';
GO

IF COL_LENGTH('dbo.TheKhoHangHoa', 'PhanTramCKNPP') IS NULL
BEGIN
    ALTER TABLE dbo.TheKhoHangHoa ADD PhanTramCKNPP DECIMAL(5,2) NULL;    -- 20 = 20% (KHONG phai 0.2)
    PRINT 'Da them cot TheKhoHangHoa.PhanTramCKNPP.';
END ELSE PRINT 'Cot PhanTramCKNPP da ton tai, bo qua.';
GO

/* Khong sua vw_TonKhoHangHoa: route /khohang/items da JOIN TheKhoHangHoa (de lay UpdatedAt tu v658)
   nen chi can bo sung 2 cot vao SELECT do -> khong phai ALTER VIEW, khong rui ro voi cac ban DB
   chua chay du migration (backend van do bang COL_LENGTH truoc khi doc). */

PRINT '';
PRINT '=== MIGRATION v666 HOAN TAT ===';
PRINT 'Nho: Ctrl+F5 trinh duyet. Khong can cap quyen moi (dung chuc nang KHOHANG/items san co).';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 68/178]  migration_v667.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [68/178] migration_v667.sql';
GO

/* ================================================================
   MIGRATION v6.21 — TY LE CHIET KHAU SHOP / NPP: DANH CHUNG 1 TY LE
   ----------------------------------------------------------------
   Yeu cau: "phan chiet khau shop va NPP danh chung ty le chu khong tung ma hang"
            "gia CK cua NPP = gia shop sau CK 33% x 17%"  => CHIET KHAU CHONG:
              Gia shop = GiaBan   x (1 - CK_SHOP/100)
              Gia NPP  = Gia shop x (1 - CK_NPP/100)
            vd GiaBan 100.000, 33%/17% -> shop 67.000 -> NPP 55.610

   Ty le luu o CauHinhHeThong (bang da co san tu schema.sql, khong tao bang moi):
      CK_SHOP = 33
      CK_NPP  = 17
   -> Sua 1 cho, ca bang The kho + bang ke in + file Excel doi theo.

   !! MIGRATION NAY LA TUY CHON: backend tu mac dinh 33/17 khi chua co 2 dong nay, va luu bang MERGE
      (lan bam "Luu ty le" dau tien se tu tao dong). Chay de gia tri nam san trong CSDL cho ro rang.

   ---- Ve migration_v666 (v6.20) ----
   v6.20 tung them 2 cot TheKhoHangHoa.PhanTramCKShop / PhanTramCKNPP de khai % THEO TUNG MA HANG.
   Cach do DA BO. 2 cot nay KHONG con duoc doc/ghi. CO TINH GIU LAI (khong DROP) de:
     - ban DB da chay v666 khong bi loi gi,
     - ban DB chua chay v666 cung khong can chay nua.
   Neu muon don sach, chay tay:
     -- ALTER TABLE dbo.TheKhoHangHoa DROP COLUMN PhanTramCKShop, PhanTramCKNPP;

   Chay 1 lan. IDEMPOTENT. YEU CAU: schema.sql.
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* Chi INSERT khi CHUA co - KHONG ghi de gia tri nguoi dung da tu sua tren giao dien. */
MERGE CauHinhHeThong AS t
USING (VALUES ('CK_SHOP', N'33'), ('CK_NPP', N'17')) AS s (ConfigKey, ConfigValue)
  ON t.ConfigKey = s.ConfigKey
WHEN NOT MATCHED THEN INSERT (ConfigKey, ConfigValue) VALUES (s.ConfigKey, s.ConfigValue);
GO

SELECT ConfigKey, ConfigValue FROM CauHinhHeThong WHERE ConfigKey IN ('CK_SHOP', 'CK_NPP');
GO

PRINT '';
PRINT '=== MIGRATION v667 HOAN TAT ===';
PRINT 'Doi ty le ngay tren tab "The kho / Ton kho" (o CK shop / CK NPP + nut Luu ty le).';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 69/178]  migration_v668.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [69/178] migration_v668.sql';
GO

/* ================================================================
   MIGRATION v6.23 — BAN HANG + QUAN LY CONG NO (phieu thu / phieu chi / cong no KH-NCC)
   ----------------------------------------------------------------
   Tham khao cach lam cua KiotViet + phan mem ke toan, nhung GIU DUNG du lieu da co san
   (khong bat nhap lai): cong no NCC tu tinh tu PHIEU NHAP VAI + PHIEU NHAP PHU KIEN.

   ---------------- 1. DOI MO HINH TRU TON (quan trong nhat) ----------------
   TRUOC (v5.65): tao don khach dat  ->  TRU TON NGAY.
   NAY:            don khach dat 'Cho xac nhan'/'Cho xu ly' = GIU HANG (chua tru ton);
                   chi PHIEU BAN HANG moi TRU TON that su, don chuyen 'Da xuat hang'.
   => The kho + Catalogue hien TON KHA DUNG = ton kho - SL cac don dang giu, de khach dat tiep
      khong bi ban trung hang.
   !! DU LIEU CU: cac don dang 'Cho xu ly'/'Cho xac nhan' co DaTruTon=1 la DA tru ton theo cach cu.
      Phai chay CLI hoan ton 1 lan sau migration nay, neu khong se bi TRU 2 LAN khi xuat phieu ban hang:
         cd backend
         node utils/hoan_ton_don_cho_xu_ly.js              (chay thu, KHONG ghi)
         node utils/hoan_ton_don_cho_xu_ly.js --ghi        (ghi that, co backup JSON)

   ---------------- 2. Bang moi ----------------
     DanhMucLoaiTaiKhoan  - loai tai khoan, co co "tinh chi phi KD" (dung cho bao cao lai lo sau nay)
     DanhMucTaiKhoan      - tai khoan thu/chi thuoc 1 loai
     PhieuBanHang         - phieu ban hang (= PHIEU XUAT KHO KIEM BIEN BAN BAN GIAO, mau Word)
     PhieuBanHangChiTiet  - dong hang: gia ban le, % CK shop, gia ban, thanh tien, SL quy doi Cai
     PhieuThu             - thu tien (khach hang / khac), co the gan vao 1 phieu ban hang
     PhieuChi             - chi tien (nha cung cap / khac)
     CongNoDieuChinh      - dieu chinh no nhap tay: no dau ky, tien gia cong, in theu, giam gia...
                            (theo yeu cau: cong no NCC tu dong CHI tu vai + phu kien, phan khac nhap tay)
   Cong no KHACH HANG nhom theo TEN KHACH (chuoi) vi toan he thong dang dung ten khach go tu do
   (DonKhachDatHang.TenKhach); van luu KhachHangID khi chon tu danh muc.

   Chay 1 lan. IDEMPOTENT. YEU CAU: schema.sql, migration_v5_chucnang.sql, migration_v657.sql.
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------- 1. Danh muc tai khoan ---------------- */
IF OBJECT_ID('dbo.DanhMucLoaiTaiKhoan', 'U') IS NULL
BEGIN
    CREATE TABLE DanhMucLoaiTaiKhoan (
        LoaiTKID     INT IDENTITY(1,1) PRIMARY KEY,
        TenLoai      NVARCHAR(100) NOT NULL UNIQUE,
        TinhChiPhiKD BIT NOT NULL DEFAULT 0,   -- 1 = khoan nay TINH vao chi phi kinh doanh (bao cao lai lo)
        GhiChu       NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang DanhMucLoaiTaiKhoan.';
END ELSE PRINT 'Bang DanhMucLoaiTaiKhoan da ton tai, bo qua.';
GO

IF OBJECT_ID('dbo.DanhMucTaiKhoan', 'U') IS NULL
BEGIN
    CREATE TABLE DanhMucTaiKhoan (
        TaiKhoanID  INT IDENTITY(1,1) PRIMARY KEY,
        MaTK        NVARCHAR(30) NOT NULL UNIQUE,
        TenTK       NVARCHAR(150) NOT NULL,
        LoaiTKID    INT NULL FOREIGN KEY REFERENCES DanhMucLoaiTaiKhoan(LoaiTKID),
        GhiChu      NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang DanhMucTaiKhoan.';
END ELSE PRINT 'Bang DanhMucTaiKhoan da ton tai, bo qua.';
GO

/* Seed vai loai + tai khoan thong dung (chi khi bang con rong - khong ghi de cai nguoi dung tu khai) */
IF NOT EXISTS (SELECT 1 FROM DanhMucLoaiTaiKhoan)
BEGIN
    INSERT INTO DanhMucLoaiTaiKhoan (TenLoai, TinhChiPhiKD, GhiChu) VALUES
      (N'Thu tiền bán hàng', 0, N'Tiền khách trả - KHÔNG phải chi phí'),
      (N'Thu khác',          0, NULL),
      (N'Chi mua nguyên phụ liệu', 1, N'Vải, phụ kiện'),
      (N'Chi gia công / in thêu',  1, NULL),
      (N'Chi lương',               1, NULL),
      (N'Chi phí bán hàng',        1, N'Vận chuyển, bao bì...'),
      (N'Chi phí quản lý',         1, N'Điện nước, thuê nhà, văn phòng...'),
      (N'Chi khác (không tính CPKD)', 0, N'Tạm ứng, trả nợ gốc, rút vốn...');
    PRINT 'Da seed 8 loai tai khoan mac dinh.';
END
GO
IF NOT EXISTS (SELECT 1 FROM DanhMucTaiKhoan)
BEGIN
    INSERT INTO DanhMucTaiKhoan (MaTK, TenTK, LoaiTKID)
    SELECT x.MaTK, x.TenTK, l.LoaiTKID
    FROM (VALUES
        (N'TBH', N'Thu tiền bán hàng',            N'Thu tiền bán hàng'),
        (N'TK',  N'Thu khác',                     N'Thu khác'),
        (N'CVL', N'Chi mua vải',                  N'Chi mua nguyên phụ liệu'),
        (N'CPK', N'Chi mua phụ kiện',             N'Chi mua nguyên phụ liệu'),
        (N'CGC', N'Chi gia công / in thêu',       N'Chi gia công / in thêu'),
        (N'CLG', N'Chi lương công nhân',          N'Chi lương'),
        (N'CVC', N'Chi vận chuyển',               N'Chi phí bán hàng'),
        (N'CQL', N'Chi phí quản lý chung',        N'Chi phí quản lý'),
        (N'CKH', N'Chi khác',                     N'Chi khác (không tính CPKD)')
    ) AS x (MaTK, TenTK, TenLoai)
    JOIN DanhMucLoaiTaiKhoan l ON l.TenLoai = x.TenLoai;
    PRINT 'Da seed 9 tai khoan mac dinh.';
END
GO

/* ---------------- 2. Phieu ban hang ---------------- */
IF OBJECT_ID('dbo.PhieuBanHang', 'U') IS NULL
BEGIN
    CREATE TABLE PhieuBanHang (
        PhieuBHID      INT IDENTITY(1,1) PRIMARY KEY,
        SoPhieu        NVARCHAR(30) NOT NULL UNIQUE,      -- PBH<yy><so thu tu 4 chu so>, chay suot ca nam
        NgayBan        DATE NOT NULL,
        KhachHangID    INT NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),
        TenKhach       NVARCHAR(150) NOT NULL,            -- khoa nhom cong no khach hang
        SDT            NVARCHAR(30) NULL,
        DiaChi         NVARCHAR(255) NULL,
        /* Chan phieu theo dung mau Word: Tong cong -> CK NPP -> Tong tien TT -> VAT -> Tong sau VAT */
        PhanTramCKNPP  DECIMAL(5,2) NOT NULL DEFAULT 0,
        PhanTramVAT    DECIMAL(5,2) NOT NULL DEFAULT 0,
        TongTienHang   DECIMAL(18,2) NOT NULL DEFAULT 0,  -- tong THANH TIEN cac dong (da tru CK shop)
        TienCKNPP      DECIMAL(18,2) NOT NULL DEFAULT 0,
        TienTruocVAT   DECIMAL(18,2) NOT NULL DEFAULT 0,  -- = TongTienHang - TienCKNPP
        TienVAT        DECIMAL(18,2) NOT NULL DEFAULT 0,
        TongThanhToan  DECIMAL(18,2) NOT NULL DEFAULT 0,  -- = TienTruocVAT + TienVAT  (so vao cong no)
        TongSLCai      INT NOT NULL DEFAULT 0,
        TrangThai      NVARCHAR(20) NOT NULL DEFAULT N'Hoàn thành',   -- Hoàn thành / Đã hủy
        GhiChu         NVARCHAR(500) NULL,
        NguoiTaoID     INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_PhieuBanHang_Khach ON PhieuBanHang(TenKhach);
    CREATE INDEX IX_PhieuBanHang_Ngay ON PhieuBanHang(NgayBan);
    PRINT 'Da tao bang PhieuBanHang.';
END ELSE PRINT 'Bang PhieuBanHang da ton tai, bo qua.';
GO

IF OBJECT_ID('dbo.PhieuBanHangChiTiet', 'U') IS NULL
BEGIN
    CREATE TABLE PhieuBanHangChiTiet (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        PhieuBHID      INT NOT NULL FOREIGN KEY REFERENCES PhieuBanHang(PhieuBHID) ON DELETE CASCADE,
        MaHangID       INT NOT NULL FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID),
        MauSacID       INT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),
        SoLuong        DECIMAL(14,2) NOT NULL,            -- theo DonVi ghi tren phieu (Cai / Ri)
        DonVi          NVARCHAR(20) NULL,
        SoLuongCai     INT NOT NULL DEFAULT 0,            -- quy ve CAI (tru ton + tinh tien theo cai)
        SoLuongQuyDoi  DECIMAL(14,2) NULL,                -- cot "DVT QUY DOI" cua mau Word
        DonViQuyDoi    NVARCHAR(20) NULL,
        GiaBanLe       DECIMAL(14,2) NOT NULL DEFAULT 0,  -- gia 1 CAI (lay tu TheKhoHangHoa.GiaBan)
        PhanTramCKShop DECIMAL(5,2) NOT NULL DEFAULT 0,
        GiaBan         DECIMAL(14,2) NOT NULL DEFAULT 0,  -- = GiaBanLe - GiaBanLe * %CK
        ThanhTien      DECIMAL(18,2) NOT NULL DEFAULT 0,  -- = GiaBan * SoLuongCai
        DonID          INT NULL FOREIGN KEY REFERENCES DonKhachDatHang(DonID),  -- neu lay tu don khach dat
        GhiChu         NVARCHAR(255) NULL
    );
    CREATE INDEX IX_PhieuBanHangChiTiet_Phieu ON PhieuBanHangChiTiet(PhieuBHID);
    PRINT 'Da tao bang PhieuBanHangChiTiet.';
END ELSE PRINT 'Bang PhieuBanHangChiTiet da ton tai, bo qua.';
GO

/* ---------------- 3. Phieu thu / Phieu chi ---------------- */
IF OBJECT_ID('dbo.PhieuThu', 'U') IS NULL
BEGIN
    CREATE TABLE PhieuThu (
        PhieuThuID   INT IDENTITY(1,1) PRIMARY KEY,
        SoPhieu      NVARCHAR(30) NOT NULL UNIQUE,        -- PT<yy><4 so>
        NgayThu      DATE NOT NULL,
        LoaiDoiTuong NVARCHAR(20) NOT NULL DEFAULT N'KhachHang',  -- KhachHang / Khac
        KhachHangID  INT NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),
        TenDoiTuong  NVARCHAR(150) NULL,                   -- ten khach (khoa nhom cong no) hoac nguoi nop
        TaiKhoanID   INT NULL FOREIGN KEY REFERENCES DanhMucTaiKhoan(TaiKhoanID),
        PhieuBHID    INT NULL FOREIGN KEY REFERENCES PhieuBanHang(PhieuBHID),  -- thu cho 1 phieu ban hang
        SoTien       DECIMAL(18,2) NOT NULL,
        HinhThuc     NVARCHAR(20) NOT NULL DEFAULT N'Tiền mặt',   -- Tiền mặt / Chuyển khoản
        DienGiai     NVARCHAR(500) NULL,
        NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_PhieuThu_Ngay ON PhieuThu(NgayThu);
    CREATE INDEX IX_PhieuThu_Khach ON PhieuThu(TenDoiTuong);
    PRINT 'Da tao bang PhieuThu.';
END ELSE PRINT 'Bang PhieuThu da ton tai, bo qua.';
GO

IF OBJECT_ID('dbo.PhieuChi', 'U') IS NULL
BEGIN
    CREATE TABLE PhieuChi (
        PhieuChiID   INT IDENTITY(1,1) PRIMARY KEY,
        SoPhieu      NVARCHAR(30) NOT NULL UNIQUE,        -- PC<yy><4 so>
        NgayChi      DATE NOT NULL,
        LoaiDoiTuong NVARCHAR(20) NOT NULL DEFAULT N'NhaCungCap', -- NhaCungCap / NhaGiaCong / NhanVien / Khac
        NCC_ID       INT NULL FOREIGN KEY REFERENCES NhaCungCap(NCC_ID),
        NhaGiaCongID INT NULL FOREIGN KEY REFERENCES NhaGiaCong(NhaGiaCongID),
        TenDoiTuong  NVARCHAR(150) NULL,
        TaiKhoanID   INT NULL FOREIGN KEY REFERENCES DanhMucTaiKhoan(TaiKhoanID),
        SoTien       DECIMAL(18,2) NOT NULL,
        HinhThuc     NVARCHAR(20) NOT NULL DEFAULT N'Tiền mặt',
        DienGiai     NVARCHAR(500) NULL,
        NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_PhieuChi_Ngay ON PhieuChi(NgayChi);
    PRINT 'Da tao bang PhieuChi.';
END ELSE PRINT 'Bang PhieuChi da ton tai, bo qua.';
GO

/* ---------------- 4. Dieu chinh cong no (nhap tay) ---------------- */
IF OBJECT_ID('dbo.CongNoDieuChinh', 'U') IS NULL
BEGIN
    CREATE TABLE CongNoDieuChinh (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        Ngay         DATE NOT NULL,
        LoaiDoiTuong NVARCHAR(20) NOT NULL,               -- KhachHang / NhaCungCap
        KhachHangID  INT NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),
        NCC_ID       INT NULL FOREIGN KEY REFERENCES NhaCungCap(NCC_ID),
        TenDoiTuong  NVARCHAR(150) NULL,
        SoTien       DECIMAL(18,2) NOT NULL,              -- DUONG = tang no phai tra/phai thu; AM = giam
        DienGiai     NVARCHAR(500) NULL,
        NguoiTaoID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT 'Da tao bang CongNoDieuChinh.';
END ELSE PRINT 'Bang CongNoDieuChinh da ton tai, bo qua.';
GO

/* ---------------- 5. Gan phieu ban hang vao don khach dat ---------------- */
IF COL_LENGTH('dbo.DonKhachDatHang', 'PhieuBHID') IS NULL
BEGIN
    ALTER TABLE dbo.DonKhachDatHang ADD PhieuBHID INT NULL
        FOREIGN KEY REFERENCES PhieuBanHang(PhieuBHID);
    PRINT 'Da them cot DonKhachDatHang.PhieuBHID.';
END ELSE PRINT 'Cot DonKhachDatHang.PhieuBHID da ton tai, bo qua.';
GO
/* TrangThai cua DonKhachDatHang la NVARCHAR khong co CHECK => them gia tri N'Đã xuất hàng'
   khong can sua rang buoc nao. */

/* ---------------- 6. Module + chuc nang + quyen ---------------- */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'CONGNO')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'CONGNO', N'Quản lý công nợ', 11);
GO
/* Chi seed DONG quyen (mac dinh TAT ca 0) cho cac nhom chua co - Admin bypass. Cap quyen that
   trong "Quản lý User -> Ma trận phân quyền". */
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'CONGNO'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO
MERGE ChucNang AS t
USING (VALUES
    ('CONGNO','phieuthu',  N'Phiếu thu', 1),
    ('CONGNO','phieuchi',  N'Phiếu chi', 2),
    ('CONGNO','congnokh',  N'Công nợ khách hàng', 3),
    ('CONGNO','congnoncc', N'Công nợ nhà cung cấp', 4),
    ('CONGNO','dieuchinh', N'Điều chỉnh công nợ', 5),
    ('KHOHANG','banhang',  N'Phiếu bán hàng', 5),
    ('DANHMUC','loaitaikhoan', N'Loại tài khoản', 20),
    ('DANHMUC','taikhoan',     N'Danh mục tài khoản', 21)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

/* ---------------- 7. Cau hinh mac dinh ---------------- */
MERGE CauHinhHeThong AS t
USING (VALUES ('VAT_MAC_DINH', N'0')) AS s (ConfigKey, ConfigValue)
  ON t.ConfigKey = s.ConfigKey
WHEN NOT MATCHED THEN INSERT (ConfigKey, ConfigValue) VALUES (s.ConfigKey, s.ConfigValue);
GO

PRINT '';
PRINT '=== MIGRATION v668 HOAN TAT ===';
PRINT '!! BUOC BAT BUOC TIEP THEO: cd backend && node utils/hoan_ton_don_cho_xu_ly.js  (chay thu)';
PRINT '   roi  node utils/hoan_ton_don_cho_xu_ly.js --ghi   de hoan ton cho cac don dang cho.';
PRINT '!! Sau do CAP QUYEN phan he "Quản lý công nợ" + cac chuc nang moi trong Ma tran phan quyen.';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 70/178]  migration_v669.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [70/178] migration_v669.sql';
GO

/* ================================================================
   MIGRATION v6.24 — TAI KHOAN NGAN HANG + SO QUY (tien mat / ngan hang)
   ----------------------------------------------------------------
   1. DanhMucTaiKhoanNganHang: danh muc SO TAI KHOAN cua cong ty. Phieu thu / phieu chi chon
      hinh thuc "Chuyển khoản" thi chon them TK ngan hang nao -> biet tien vao/ra tai khoan nao.
   2. PhieuThu.TaiKhoanNHID / PhieuChi.TaiKhoanNHID: gan phieu vao 1 tai khoan ngan hang.
   3. SO QUY = so du dau ky + tong THU - tong CHI, tach rieng:
        - Quy TIEN MAT   : cac phieu HinhThuc = N'Tiền mặt'      (dau ky: CauHinhHeThong.QUY_TIEN_MAT_DAU_KY)
        - Quy NGAN HANG  : cac phieu HinhThuc = N'Chuyển khoản'  (dau ky: tung dong DanhMucTaiKhoanNganHang.SoDuDauKy)
      => KHONG tao bang so quy rieng: so quy luon TINH LAI tu chung tu, khong bao gio lech voi phieu.

   Chay 1 lan. IDEMPOTENT. YEU CAU: migration_v668.sql.
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------- 1. Danh muc tai khoan ngan hang ---------------- */
IF OBJECT_ID('dbo.DanhMucTaiKhoanNganHang', 'U') IS NULL
BEGIN
    CREATE TABLE DanhMucTaiKhoanNganHang (
        TaiKhoanNHID  INT IDENTITY(1,1) PRIMARY KEY,
        TenNganHang   NVARCHAR(150) NOT NULL,          -- vd: BIDV - CN Ha Dong
        SoTaiKhoan    NVARCHAR(50) NOT NULL,
        ChuTaiKhoan   NVARCHAR(150) NULL,
        ChiNhanh      NVARCHAR(150) NULL,
        SoDuDauKy     DECIMAL(18,2) NOT NULL DEFAULT 0,
        MacDinh       BIT NOT NULL DEFAULT 0,          -- 1 = tai khoan chon san khi lap phieu
        GhiChu        NVARCHAR(255) NULL,
        CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE UNIQUE INDEX UX_TKNH_SoTaiKhoan ON DanhMucTaiKhoanNganHang(SoTaiKhoan);
    PRINT 'Da tao bang DanhMucTaiKhoanNganHang.';
END ELSE PRINT 'Bang DanhMucTaiKhoanNganHang da ton tai, bo qua.';
GO

/* ---------------- 2. Gan tai khoan ngan hang vao phieu thu / chi ---------------- */
IF COL_LENGTH('dbo.PhieuThu', 'TaiKhoanNHID') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuThu ADD TaiKhoanNHID INT NULL
        FOREIGN KEY REFERENCES DanhMucTaiKhoanNganHang(TaiKhoanNHID);
    PRINT 'Da them cot PhieuThu.TaiKhoanNHID.';
END ELSE PRINT 'Cot PhieuThu.TaiKhoanNHID da ton tai, bo qua.';
GO
IF COL_LENGTH('dbo.PhieuChi', 'TaiKhoanNHID') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuChi ADD TaiKhoanNHID INT NULL
        FOREIGN KEY REFERENCES DanhMucTaiKhoanNganHang(TaiKhoanNHID);
    PRINT 'Da them cot PhieuChi.TaiKhoanNHID.';
END ELSE PRINT 'Cot PhieuChi.TaiKhoanNHID da ton tai, bo qua.';
GO

/* ---------------- 3. Cau hinh so du dau ky quy tien mat ---------------- */
MERGE CauHinhHeThong AS t
USING (VALUES ('QUY_TIEN_MAT_DAU_KY', N'0')) AS s (ConfigKey, ConfigValue)
  ON t.ConfigKey = s.ConfigKey
WHEN NOT MATCHED THEN INSERT (ConfigKey, ConfigValue) VALUES (s.ConfigKey, s.ConfigValue);
GO

/* ---------------- 4. Chuc nang moi ---------------- */
MERGE ChucNang AS t
USING (VALUES
    ('CONGNO','soquy', N'Sổ quỹ tiền mặt / ngân hàng', 6),
    ('DANHMUC','taikhoannganhang', N'Tài khoản ngân hàng', 22)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '';
PRINT '=== MIGRATION v669 HOAN TAT ===';
PRINT 'Nho: Danh muc -> Tai khoan ngan hang: khai cac STK + SO DU DAU KY.';
PRINT '     Quy tien mat dau ky: Danh muc -> Cau hinh he thong -> QUY_TIEN_MAT_DAU_KY.';
PRINT '     Cap quyen chuc nang "Sổ quỹ" cua phan he Quan ly cong no.';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 71/178]  migration_v670.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [71/178] migration_v670.sql';
GO

/* ================================================================
   MIGRATION v6.25 — LOAI TAI KHOAN PHAN THEO PHIEU THU / PHIEU CHI
   ----------------------------------------------------------------
   Truoc day form Phieu thu va Phieu chi deu hien TAT CA tai khoan -> de chon nham
   (vd phieu thu lai chon "Chi mua vai"). Nay moi LOAI tai khoan co them cot LoaiPhieu:
        N'Thu'    -> chi hien khi lap PHIEU THU
        N'Chi'    -> chi hien khi lap PHIEU CHI
        N'Cả hai' -> hien o ca 2 (vd tai khoan trung gian, dieu chuyen quy)
   Suy ra tai khoan nao hien o phieu nao qua LOAI cua no (DanhMucTaiKhoan.LoaiTKID).

   Chay 1 lan. IDEMPOTENT. YEU CAU: migration_v668.sql.
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('dbo.DanhMucLoaiTaiKhoan', 'LoaiPhieu') IS NULL
BEGIN
    ALTER TABLE dbo.DanhMucLoaiTaiKhoan
        ADD LoaiPhieu NVARCHAR(10) NOT NULL CONSTRAINT DF_LoaiTK_LoaiPhieu DEFAULT N'Chi';
    PRINT 'Da them cot DanhMucLoaiTaiKhoan.LoaiPhieu (mac dinh N''Chi'').';
END ELSE PRINT 'Cot LoaiPhieu da ton tai, bo qua.';
GO

/* Doan lai cho du lieu DA CO: ten bat dau bang "Thu" -> loai THU, con lai giu N'Chi'.
   Chi chay khi cot vua duoc them (tat ca dang la 'Chi' mac dinh) - khong ghi de lua chon nguoi dung. */
UPDATE DanhMucLoaiTaiKhoan
SET LoaiPhieu = N'Thu'
WHERE LoaiPhieu = N'Chi' AND (TenLoai LIKE N'Thu %' OR TenLoai LIKE N'Thu' OR TenLoai LIKE N'Thu_%');
GO

SELECT LoaiTKID, TenLoai, LoaiPhieu, TinhChiPhiKD FROM DanhMucLoaiTaiKhoan ORDER BY LoaiPhieu DESC, TenLoai;
GO

PRINT '';
PRINT '=== MIGRATION v670 HOAN TAT ===';
PRINT 'Kiem lai o Danh muc -> Loai tai khoan: cot "Dung cho phieu" (Thu / Chi / Ca hai).';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 72/178]  migration_v671.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [72/178] migration_v671.sql';
GO

/* ================================================================
   MIGRATION v6.25.4 — 1 DONG PHIEU BAN HANG CO THE GOM NHIEU DON KHACH DAT
   ----------------------------------------------------------------
   Khi lay tu danh sach don dat: cung 1 KHACH, cung MA HANG + MAU nhung khach dat lam NHIEU LAN
   -> nay GOP thanh 1 DONG tren phieu (cong so luong), thay vi moi don 1 dong.
   Cot DonID cu (1 don/dong) VAN GIU de tuong thich nguoc; them DonIDs luu danh sach id cua ca nhom
   ("12,15,18") de khi HUY/XOA phieu he thong tra DUNG TAT CA cac don ve 'Cho xu ly'.

   Chay 1 lan. IDEMPOTENT. YEU CAU: migration_v668.sql.
   ================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('dbo.PhieuBanHangChiTiet', 'DonIDs') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuBanHangChiTiet ADD DonIDs NVARCHAR(200) NULL;
    PRINT 'Da them cot PhieuBanHangChiTiet.DonIDs.';
END ELSE PRINT 'Cot DonIDs da ton tai, bo qua.';
GO

/* Du lieu cu: dong nao dang gan 1 don thi DonIDs = chinh don do (de code moi doc 1 duong duy nhat). */
UPDATE PhieuBanHangChiTiet
SET DonIDs = CAST(DonID AS NVARCHAR(200))
WHERE DonID IS NOT NULL AND DonIDs IS NULL;
GO

PRINT '';
PRINT '=== MIGRATION v671 HOAN TAT ===';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 73/178]  migration_v672.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [73/178] migration_v672.sql';
GO

/* ================================================================================================
   MIGRATION v6.26 — PHAN HE "BAO CAO KINH DOANH"
   ------------------------------------------------------------------------------------------------
   Them 1 module moi (BAOCAO) voi 5 nhom bao cao:
       1. Ton kho hang hoa (thanh pham)      3. Ton kho phu kien       5. Ket qua kinh doanh (lai/lo)
       2. Ton kho vai                        4. Bao cao tai chinh

   BANG MOI DUY NHAT: GiaVonHangHoa
   ------------------------------------------------------------------------------------------------
   TAI SAO PHAI CO BANG NAY (dung nghiep vu ke toan):
     - Gia von phai duoc "CHOT" tai thoi diem ban, KHONG duoc doi hoi to. Neu bao cao goi thang
       ham tinhGiaThanh() cua lenh SX thi hom nay ai do them 1 dong chi phi chung -> lai/lo cua
       THANG TRUOC tu dong doi theo. Ke toan khong chap nhan dieu do.
     - Ma hang DAT NGOAI (LoaiHang = N'DatNgoai') khong co lenh SX nen khong co gia thanh -> phai
       khai tay, neu khong se tinh gia von = 0 va bao lai ao.
     - Toc do: tinhGiaThanh() chay ~10 truy van cho MOI lenh SX. Bao cao 50 ma hang = 500 truy van.
       Doc 1 bang nho thi tuc thi.
   => Man hinh "Ket qua kinh doanh" co nut "Lay gia thanh tu lenh SX" de NAP/CAP NHAT bang nay.

   Chay 1 lan. IDEMPOTENT (chay lai khong hong gi).
   YEU CAU: da chay migration_v665.sql (gia thanh) va migration_v668.sql (cong no).
   ================================================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------- 1. Bang gia von hang hoa (chot theo tung ma hang) ---------------- */
IF OBJECT_ID('dbo.GiaVonHangHoa', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.GiaVonHangHoa (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        MaHangID       INT NOT NULL UNIQUE FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID) ON DELETE CASCADE,
        GiaVon         DECIMAL(18,2) NOT NULL DEFAULT 0,   -- gia von 1 CAI (cung don vi voi GiaBan)
        NguonGia       NVARCHAR(20) NOT NULL DEFAULT N'Lệnh SX',  -- N'Lệnh SX' / N'Khai tay'
        MaDHNguon      NVARCHAR(30) NULL,                  -- ma lenh SX da lay gia thanh (de doi chieu)
        NgayCapNhat    DATE NOT NULL DEFAULT CAST(SYSDATETIME() AS DATE),
        NguoiCapNhatID INT NULL FOREIGN KEY REFERENCES Users(UserID),
        GhiChu         NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang GiaVonHangHoa.';
END ELSE PRINT 'Bang GiaVonHangHoa da ton tai, bo qua.';
GO

/* ================================================================================================
   2. SUA CO "TINH CHI PHI KD" CHO CAC KHOAN DA NAM TRONG GIA VON  — QUAN TRONG
   ------------------------------------------------------------------------------------------------
   Bao cao ket qua kinh doanh tinh:  LOI NHUAN = (Doanh thu - GIA VON) - CHI PHI KD
   Gia von = gia thanh lenh SX, DA GOM: vai + phu kien + gia cong ngoai + may nha lam + in theu
             + bo phan cat + chi phi chung cua lenh.
   => Neu tai khoan "Chi mua nguyen phu lieu" / "Chi gia cong / in theu" van de TinhChiPhiKD = 1 thi
      cung mot dong tien bi TRU HAI LAN (1 lan qua gia von, 1 lan qua chi phi KD) -> BAO LO AO dung
      bang so tien mua nguyen phu lieu trong ky.
   migration_v668 seed 2 loai nay = 1 (luc do chua co bao cao lai/lo) -> nay tat di.

   ⚠️ "Chi lương" GIU NGUYEN, phai tu quyet dinh: luong may/cat da nam trong gia thanh lenh SX,
      nhung luong van phong/quan ly thi khong. Neu dang tra chung 1 tai khoan thi nen TACH LAM 2
      loai tai khoan (Danh muc -> Loai tai khoan): "Chi luong san xuat" (TinhChiPhiKD = 0, vi da
      trong gia von) va "Chi luong quan ly" (TinhChiPhiKD = 1).
   ================================================================================================ */
UPDATE DanhMucLoaiTaiKhoan SET TinhChiPhiKD = 0,
       GhiChu = ISNULL(GhiChu, N'') + N' [v6.26: đã nằm trong giá vốn, không tính lại vào chi phí KD]'
WHERE TenLoai IN (N'Chi mua nguyên phụ liệu', N'Chi gia công / in thêu')
  AND TinhChiPhiKD = 1;
IF @@ROWCOUNT > 0
    PRINT 'Da TAT co "tinh chi phi KD" cho cac loai tai khoan thuoc GIA VON (tranh tru 2 lan).';
ELSE
    PRINT 'Cac loai tai khoan thuoc gia von da tat co tu truoc, bo qua.';
GO

/* ---------------- 3. Module + quyen + chuc nang ---------------- */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'BAOCAO')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'BAOCAO', N'Báo cáo kinh doanh', 12);
GO
/* Seed DONG quyen (mac dinh TAT ca 0) cho moi nhom chua co - Admin bypass.
   Cap quyen that trong "Quản lý User -> Ma trận phân quyền". */
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'BAOCAO'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO
MERGE ChucNang AS t
USING (VALUES
    ('BAOCAO','tonhanghoa', N'Tồn kho hàng hóa', 1),
    ('BAOCAO','tonvai',     N'Tồn kho vải', 2),
    ('BAOCAO','tonphukien', N'Tồn kho phụ kiện', 3),
    ('BAOCAO','taichinh',   N'Báo cáo tài chính', 4),
    ('BAOCAO','kinhdoanh',  N'Kết quả kinh doanh', 5),
    ('BAOCAO','giavon',     N'Khai giá vốn hàng hóa', 6)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '';
PRINT '=== MIGRATION v672 HOAN TAT ===';
PRINT '!! BUOC TIEP THEO:';
PRINT '   1. Cap quyen phan he "Báo cáo kinh doanh" + 6 chuc nang trong Ma tran phan quyen.';
PRINT '   2. Vao Bao cao > Ket qua kinh doanh > nut "Lay gia thanh tu lenh SX" de nap gia von lan dau.';
PRINT '   3. Ma hang DAT NGOAI (khong co lenh SX) phai khai gia von tay o tab "Gia von hang hoa".';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 74/178]  migration_v673.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [74/178] migration_v673.sql';
GO

/* ================================================================================================
   MIGRATION v6.31 — DANH MUC DON VI TINH LA NGUON DUY NHAT + BO CHUOI "Ri" KHOI PHEP TINH
   ------------------------------------------------------------------------------------------------
   VAN DE DANG CO:
     Chuoi 'Ri' bi GAI CUNG trong ~20 cho de quyet dinh CO NHAN/CHIA he so quy doi hay khong:
        banhang.js, khohang.js, public.js, baocao.js, common.js, module.khohang.js...
     Vi du: slSangCai() = (donVi.toLowerCase() === 'ri') ? soLuong * LoaiRi : soLuong
     => Ai khai don vi gop ten KHAC 'Ri' (Tá, Thùng, Lố...) thi he thong KHONG nhan he so
        -> TRU TON THIEU dung gap LoaiRi lan, KHONG bao loi gi ca.

   CACH CHUA (v6.31):
     Bo hoan toan viec so ten voi 'Ri'. Cau hoi dung phai la:
        "don vi nay CO PHAI la DON VI QUY DOI cua CHINH MA HANG DO khong?"
        tuc:  donVi == TheKhoHangHoa.DonViQuyDoi   ->  NHAN he so LoaiRi
     Cach nay von da duoc dung DUNG o qlsx.js (~dong 3187) tu lau — nay nhan rong ra toan he thong.
     Nho vay khai don vi gop ten gi cung chay dung, va du lieu cu (Ri) van y nguyen ket qua.

   BANG DANH MUC:
     DanhMucDonViTinh tro thanh NGUON DUY NHAT cho moi o chon don vi trong phan mem.
     Them cot LaDonViGop de danh dau "don vi nay gom nhieu don vi goc" (Ri, Tá, Thùng...) —
     dung cho GIAO DIEN goi y + canh bao, KHONG phai de tinh toan (tinh toan dua vao DonViQuyDoi
     cua tung ma hang nhu tren).

   Chay 1 lan. IDEMPOTENT.
   ================================================================================================ */
USE QLNoiBo;
GO
IF DB_NAME() <> 'QLNoiBo'
BEGIN
    RAISERROR('KHONG ket noi duoc database QLNoiBo - dung migration.', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------- 1. Bang danh muc don vi tinh (tao neu chua co) ---------------- */
IF OBJECT_ID('dbo.DanhMucDonViTinh', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DanhMucDonViTinh (
        DonViTinhID  INT IDENTITY(1,1) PRIMARY KEY,
        TenDonVi     NVARCHAR(30) NOT NULL UNIQUE,
        GhiChu       NVARCHAR(255) NULL
    );
    PRINT 'Da tao bang DanhMucDonViTinh.';
END
GO

/* ---------------- 2. Them cot phan loai + thu tu hien thi ---------------- */
IF COL_LENGTH('dbo.DanhMucDonViTinh', 'LaDonViGop') IS NULL
BEGIN
    ALTER TABLE dbo.DanhMucDonViTinh ADD LaDonViGop BIT NOT NULL
        CONSTRAINT DF_DMDVT_LaDonViGop DEFAULT 0;
    PRINT 'Da them cot DanhMucDonViTinh.LaDonViGop.';
END ELSE PRINT 'Cot LaDonViGop da ton tai, bo qua.';
GO
IF COL_LENGTH('dbo.DanhMucDonViTinh', 'ThuTu') IS NULL
BEGIN
    ALTER TABLE dbo.DanhMucDonViTinh ADD ThuTu INT NULL;
    PRINT 'Da them cot DanhMucDonViTinh.ThuTu.';
END ELSE PRINT 'Cot ThuTu da ton tai, bo qua.';
GO

/* ---------------- 3. Bo sung cac don vi DANG DUOC GO CUNG trong code nhung THIEU trong danh muc ----
   Neu khong bo sung, doi dropdown sang danh muc se LAM MAT cac lua chon dang dung
   (vd Yard o "Chi dinh vai SX", Bó/Túi/Thùng o "Tai lieu ky thuat").                              */
MERGE DanhMucDonViTinh AS t
USING (VALUES
    (N'Cái',    0,  1, NULL),
    (N'Bộ',     0,  2, N'Đơn vị gốc, xử lý y hệt Cái'),
    (N'Chiếc',  0,  3, NULL),
    (N'Đôi',    0,  4, NULL),
    (N'Mét',    0, 10, NULL),
    (N'Yard',   0, 11, NULL),
    (N'Kg',     0, 12, NULL),
    (N'Ri',     1, 20, N'Đơn vị GỘP: 1 Ri = <tỷ lệ quy đổi> đơn vị gốc'),
    (N'Tá',     1, 21, N'Đơn vị GỘP: 1 Tá = 12'),
    (N'Lố',     1, 22, N'Đơn vị GỘP'),
    (N'Cuộn',   1, 23, NULL),
    (N'Bó',     1, 24, NULL),
    (N'Túi',    1, 25, NULL),
    (N'Thùng',  1, 26, NULL),
    (N'Bao',    1, 27, NULL)
) AS s (TenDonVi, LaDonViGop, ThuTu, GhiChu)
ON t.TenDonVi = s.TenDonVi
WHEN NOT MATCHED THEN
    INSERT (TenDonVi, LaDonViGop, ThuTu, GhiChu) VALUES (s.TenDonVi, s.LaDonViGop, s.ThuTu, s.GhiChu);
GO

/* Danh dau lai LaDonViGop/ThuTu cho cac dong DA CO SAN tu truoc (seed cu chi co TenDonVi). */
UPDATE d SET d.LaDonViGop = s.LaDonViGop, d.ThuTu = ISNULL(d.ThuTu, s.ThuTu)
FROM DanhMucDonViTinh d
JOIN (VALUES
    (N'Cái',0,1),(N'Bộ',0,2),(N'Chiếc',0,3),(N'Đôi',0,4),
    (N'Mét',0,10),(N'Yard',0,11),(N'Kg',0,12),
    (N'Ri',1,20),(N'Tá',1,21),(N'Lố',1,22),(N'Cuộn',1,23),(N'Bó',1,24),(N'Túi',1,25),(N'Thùng',1,26),(N'Bao',1,27)
) AS s (TenDonVi, LaDonViGop, ThuTu) ON s.TenDonVi = d.TenDonVi;
PRINT 'Da cap nhat co "don vi gop" + thu tu hien thi.';
GO

/* Don vi nao DANG DUOC DUNG trong du lieu that ma CHUA co trong danh muc -> them vao, khong de mat. */
INSERT INTO DanhMucDonViTinh (TenDonVi, LaDonViGop, ThuTu, GhiChu)
SELECT dv, 0, 90, N'Tự thêm khi nâng cấp v6.31 (đang dùng trong dữ liệu)'
FROM (
    SELECT DISTINCT LTRIM(RTRIM(DonViCoBan)) AS dv FROM TheKhoHangHoa WHERE ISNULL(DonViCoBan,'') <> ''
    UNION SELECT DISTINCT LTRIM(RTRIM(DonViQuyDoi)) FROM TheKhoHangHoa WHERE ISNULL(DonViQuyDoi,'') <> ''
    UNION SELECT DISTINCT LTRIM(RTRIM(DonVi)) FROM DonKhachDatHang WHERE ISNULL(DonVi,'') <> ''
    UNION SELECT DISTINCT LTRIM(RTRIM(DonViCoBan)) FROM DanhMucPhuKien WHERE ISNULL(DonViCoBan,'') <> ''
    UNION SELECT DISTINCT LTRIM(RTRIM(DonViQuyDoi)) FROM DanhMucPhuKien WHERE ISNULL(DonViQuyDoi,'') <> ''
) x
WHERE NOT EXISTS (SELECT 1 FROM DanhMucDonViTinh d WHERE d.TenDonVi = x.dv);
IF @@ROWCOUNT > 0 PRINT 'Da tu them cac don vi dang dung trong du lieu nhung thieu trong danh muc.';
GO

/* ---------------- 4. Noi cot DonKhachDatHang.DonVi: NVARCHAR(10) -> NVARCHAR(30) ----------------
   Ten don vi trong danh muc dai toi 30 ky tu. Giu 10 thi khai "Thùng lớn" van duoc nhung
   "Cuộn 50 mét" (11 ky tu) se LOI TRUNCATE khi luu don. Cac bang khac da la 20-30 san.        */
IF COL_LENGTH('dbo.DonKhachDatHang', 'DonVi') < 60      -- NVARCHAR: 1 ky tu = 2 byte => 10 ky tu = 20
BEGIN
    /* Bo DEFAULT truoc khi doi kieu roi gan lai (SQL Server khong cho ALTER COLUMN khi con rang buoc). */
    DECLARE @df SYSNAME;
    SELECT @df = dc.name FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.DonKhachDatHang') AND c.name = 'DonVi';
    IF @df IS NOT NULL EXEC('ALTER TABLE dbo.DonKhachDatHang DROP CONSTRAINT [' + @df + ']');

    ALTER TABLE dbo.DonKhachDatHang ALTER COLUMN DonVi NVARCHAR(30) NOT NULL;
    ALTER TABLE dbo.DonKhachDatHang ADD CONSTRAINT DF_DKDH_DonVi DEFAULT N'Cái' FOR DonVi;
    PRINT 'Da noi DonKhachDatHang.DonVi len NVARCHAR(30).';
END ELSE PRINT 'DonKhachDatHang.DonVi da du rong, bo qua.';
GO

/* ---------------- 5. Chuc nang cho man hinh danh muc (neu chua seed) ---------------- */
MERGE ChucNang AS t
USING (VALUES
    ('DANHMUC','donvitinh',  N'Đơn vị tính', 22),
    ('DANHMUC','donviquydoi', N'Đơn vị quy đổi', 23)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

/* ---------------- 6. Bao cao doi chieu sau khi chay ---------------- */
PRINT '';
PRINT '--- DANH MUC DON VI TINH SAU KHI CHAY ---';
SELECT TenDonVi, LaDonViGop AS [La don vi gop], ISNULL(ThuTu, 999) AS ThuTu, GhiChu
FROM DanhMucDonViTinh ORDER BY ISNULL(ThuTu, 999), TenDonVi;
GO
PRINT '';
PRINT '--- MA HANG THEO DON VI (de doi chieu) ---';
SELECT DonViCoBan AS [DVT chinh], DonViQuyDoi AS [DVT quy doi], COUNT(*) AS [So ma hang],
       MIN(LoaiRi) AS [Ty le nho nhat], MAX(LoaiRi) AS [Ty le lon nhat]
FROM TheKhoHangHoa GROUP BY DonViCoBan, DonViQuyDoi ORDER BY COUNT(*) DESC;
GO

/* ================================================================================================
   7. CHAN DOAN — DOI CHIEU TRUOC/SAU KHI DOI QUY TAC  (CHI DOC, KHONG SUA GI)
   ------------------------------------------------------------------------------------------------
   Quy tac CU:  don vi co ten = 'Ri'                      -> nhan he so LoaiRi
   Quy tac MOI: don vi = DonViQuyDoi cua CHINH ma hang do  -> nhan he so LoaiRi
   Voi du lieu chuan (DonViQuyDoi = N'Ri') thi HAI QUY TAC CHO KET QUA Y HET NHAU.
   3 truy van duoi liet ke DUNG nhung dong se DIEN GIAI KHAC di. Rong = khong anh huong gi.
   ================================================================================================ */
PRINT '';
PRINT '=== [1/3] MA HANG THIEU "DVT quy doi" (co ty le > 1 nhung khong khai quy doi) ===';
PRINT '     -> Don ghi don vi "Ri" cua nhung ma nay se KHONG con duoc nhan he so. Phai khai bo sung.';
SELECT MaHang, TenHang, DonViCoBan AS [DVT chinh], DonViQuyDoi AS [DVT quy doi], LoaiRi AS [Ty le]
FROM TheKhoHangHoa
WHERE LoaiRi > 1 AND ISNULL(LTRIM(RTRIM(DonViQuyDoi)), N'') = N''
ORDER BY MaHang;
GO

PRINT '';
PRINT '=== [2/3] MA HANG co "DVT quy doi" KHAC N''Ri'' ===';
PRINT '     -> Don cu ghi "Ri" cua nhung ma nay: quy tac CU nhan he so, quy tac MOI thi KHONG.';
SELECT h.MaHang, h.TenHang, h.DonViCoBan AS [DVT chinh], h.DonViQuyDoi AS [DVT quy doi], h.LoaiRi AS [Ty le],
       (SELECT COUNT(*) FROM DonKhachDatHang o
        WHERE o.MaHangID = h.MaHangID AND LTRIM(RTRIM(o.DonVi)) = N'Ri') AS [So don dang ghi "Ri"]
FROM TheKhoHangHoa h
WHERE h.LoaiRi > 1 AND ISNULL(LTRIM(RTRIM(h.DonViQuyDoi)), N'') NOT IN (N'', N'Ri')
ORDER BY h.MaHang;
GO

PRINT '';
PRINT '=== [3/3] DON KHACH DAT co don vi KHONG khop ca DVT chinh lan DVT quy doi cua ma hang ===';
PRINT '     -> Day la cac dong DIEN GIAI SE DOI. Trang thai "Da xuat hang" thi ton da tru xong, khong doi.';
SELECT o.DonID, o.ThoiGian, o.TenKhach, h.MaHang, o.SoLuongDat, o.DonVi AS [Don vi tren don],
       h.DonViCoBan AS [DVT chinh], h.DonViQuyDoi AS [DVT quy doi], h.LoaiRi AS [Ty le], o.TrangThai
FROM DonKhachDatHang o
JOIN TheKhoHangHoa h ON h.MaHangID = o.MaHangID
WHERE LTRIM(RTRIM(o.DonVi)) <> LTRIM(RTRIM(ISNULL(h.DonViCoBan, N'Cái')))
  AND LTRIM(RTRIM(o.DonVi)) <> LTRIM(RTRIM(ISNULL(h.DonViQuyDoi, N'')))
ORDER BY o.TrangThai, o.DonID DESC;
GO

PRINT '';
PRINT '=== MIGRATION v673 HOAN TAT ===';
PRINT '!! MIGRATION NAY KHONG SUA MOT SO LIEU TON KHO NAO (khong dong vao TheKhoChiTietMau).';
PRINT '!! Neu ca 3 truy van chan doan tren deu TRONG => doi quy tac khong lam doi bat ky con so nao.';
PRINT '!! Neu co dong -> khai bo sung "DVT quy doi" cho cac ma do TRUOC khi copy code v6.31.';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 75/178]  migration_v674.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [75/178] migration_v674.sql';
GO

/* ============================================================================
   migration_v674 — v6.43: Ra lệnh SX ghi TÊN KHÁCH HÀNG TỰ DO
   ----------------------------------------------------------------------------
   Yêu cầu: ô Khách hàng ở form Ra lệnh sản xuất cho GÕ TỰ DO, tên gõ vào
   KHÔNG được thêm vào Danh mục khách hàng — chỉ hiện ở chính lệnh đó và trên
   các bản in.

   Vì vậy thêm MỘT cột chữ riêng, tách hẳn khỏi khóa nối KhachHangID:
     - Gõ trùng tên một khách CÓ trong danh mục  -> vẫn lưu KhachHangID như cũ,
       cột chữ để trống. Công nợ / lọc theo khách không mất liên kết nào.
     - Gõ tên KHÔNG có trong danh mục            -> KhachHangID = NULL, tên nằm
       ở cột chữ này. Danh mục khách hàng không bị đẻ thêm bản ghi rác.

   Mọi câu đọc lệnh SX đổi sang lấy tên hiển thị theo thứ tự:
       tên tự do (nếu có)  ->  tên trong danh mục
   nên tất cả danh sách và bản in tự hiện đúng, không phải sửa từng nơi.

   CHẠY 1 LẦN. Chạy lại không sao (đã kiểm tra tồn tại cột).
   ============================================================================ */

SET NOCOUNT ON;

IF COL_LENGTH('DonHangSanXuat', 'TenKhachHangTuDo') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD TenKhachHangTuDo NVARCHAR(200) NULL;
    PRINT N'[v674] Da them cot DonHangSanXuat.TenKhachHangTuDo.';
END
ELSE
    PRINT N'[v674] Cot DonHangSanXuat.TenKhachHangTuDo da co - bo qua.';
GO

/* --- Kiem tra nhanh sau khi chay -------------------------------------------
   So lenh dang dung ten tu do (sau khi nguoi dung bat dau go) va so lenh van
   noi voi danh muc. Chay xong lan dau thi cot tu do con trong het la dung. */
SELECT
    N'Lenh co ten khach TU DO'      AS Loai,
    COUNT(*)                        AS SoLuong
FROM DonHangSanXuat
WHERE NULLIF(LTRIM(RTRIM(TenKhachHangTuDo)), '') IS NOT NULL
UNION ALL
SELECT
    N'Lenh noi Danh muc khach hang',
    COUNT(*)
FROM DonHangSanXuat
WHERE KhachHangID IS NOT NULL
UNION ALL
SELECT
    N'Lenh CHUA co khach nao',
    COUNT(*)
FROM DonHangSanXuat
WHERE KhachHangID IS NULL
  AND NULLIF(LTRIM(RTRIM(TenKhachHangTuDo)), '') IS NULL;
GO


--------------------------------------------------------------------------------------------------
/* [ 76/178]  migration_v675.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [76/178] migration_v675.sql';
GO

/* ============================================================================
   migration_v675 — v6.54: PHIẾU THU "CHUYỂN THẲNG" (không qua quỹ)
   ----------------------------------------------------------------------------
   Nghiệp vụ: khách trả tiền nhưng chuyển THẲNG cho nhà cung cấp, hoặc trả hộ
   một khoản chi phí. Tiền không hề đi qua quỹ của mình.

   Cách ghi (đã chốt với người dùng):
     1 phiếu thu  (giảm công nợ KHÁCH)
   + 1 phiếu chi  (giảm công nợ NCC, hoặc ghi vào loại chi phí) — TỰ SINH
   Hai phiếu liên kết với nhau, cùng ngày, cùng số tiền, cùng hình thức
   'Chuyển thẳng'. Sổ quỹ cộng phiếu thu rồi trừ phiếu chi -> SỐ DƯ KHÔNG ĐỔI,
   mà vẫn có đủ chứng từ hai đầu để đối chiếu.

   Vì sao KHÔNG chọn cách "1 phiếu thu, đánh dấu không qua quỹ":
   công nợ NCC đang tính từ phiếu chi (routes/congno.js: congNoNCC). Nếu khoản
   này chỉ nằm ở phiếu thu thì phải sửa thêm ở mọi chỗ đọc công nợ NCC, sổ quỹ,
   báo cáo tài chính — sót một chỗ là lệch mà không ai biết.

   CHẠY 1 LẦN. Chạy lại không sao (đã kiểm tra tồn tại cột).
   ============================================================================ */

SET NOCOUNT ON;

/* Khóa liên kết 2 chiều: từ phiếu thu tìm ra phiếu chi đi kèm và ngược lại.
   Có cả 2 chiều để khi HỦY/XÓA phiếu nào cũng tìm được phiếu kia ngay, không
   phải quét cả bảng. */
IF COL_LENGTH('PhieuThu', 'PhieuChiKemID') IS NULL
BEGIN
    ALTER TABLE PhieuThu ADD PhieuChiKemID INT NULL;
    PRINT N'[v675] Da them PhieuThu.PhieuChiKemID.';
END
ELSE PRINT N'[v675] PhieuThu.PhieuChiKemID da co - bo qua.';
GO

IF COL_LENGTH('PhieuChi', 'PhieuThuKemID') IS NULL
BEGIN
    ALTER TABLE PhieuChi ADD PhieuThuKemID INT NULL;
    PRINT N'[v675] Da them PhieuChi.PhieuThuKemID.';
END
ELSE PRINT N'[v675] PhieuChi.PhieuThuKemID da co - bo qua.';
GO

/* --- Kiem tra nhanh sau khi chay ------------------------------------------ */
SELECT N'Cap phieu thu-chi CHUYEN THANG' AS Loai, COUNT(*) AS SoLuong
FROM PhieuThu WHERE PhieuChiKemID IS NOT NULL
UNION ALL
SELECT N'Phieu chi MO COI (tro toi phieu thu khong con)', COUNT(*)
FROM PhieuChi c
WHERE c.PhieuThuKemID IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM PhieuThu t WHERE t.PhieuThuID = c.PhieuThuKemID);
GO


--------------------------------------------------------------------------------------------------
/* [ 77/178]  migration_v676.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [77/178] migration_v676.sql';
GO

/* ================================================================================================
   migration_v676.sql   (v6.66)
   1) PHIEU NHAP LAI  - nhap ve hang khach TRA LAI, GIAM cong no khach hang.
   2) TRA HANG NHA CUNG CAP - phieu XUAT kho vai / phu kien co the danh dau la tra ve NCC,
      GIAM cong no phai tra cho NCC do.

   VI SAO PHIEU NHAP LAI DUNG BANG RIENG (khong nhet vao PhieuBanHang voi so am):
     - So phieu rieng (NL26001) de nguoi dung khong nham voi phieu ban (PX26001).
     - Bao cao doanh thu dang SUM thang tren PhieuBanHang; nhet so am vao do se lam moi bao cao
       cu doi nghia im lang. Bang rieng thi bao cao cu giu nguyen ket qua, muon tru thi tru co y thuc.

   TON KHO: phieu nhap lai HOAN TON = TheKhoChiTietMau.XuatCai -= SoLuong(don vi chinh).
     KHONG cong vao NhapCai - NhapCai la so da nhap tu san xuat, cong vao do se lam sai bao cao nhap.

   CONG NO KHACH: TongThanhToan cua phieu nhap lai duoc TRU vao cong no. Phai sua DONG BO 3 cho
   (repo da tung bi lech vi co 2 ban tinh cong no song song):
     - congno.js  congNoKhachHang()   (bang tong hop)
     - congno.js  soChiTietKH()       (so chi tiet)
     - banhang.js phan "cong no truoc phieu" in cuoi phieu ban hang
   ================================================================================================ */

/* ---------------- 1. PHIEU NHAP LAI (hang khach tra) ---------------- */
IF OBJECT_ID('PhieuNhapLai', 'U') IS NULL
BEGIN
  CREATE TABLE PhieuNhapLai (
    PhieuNLID       INT IDENTITY(1,1) PRIMARY KEY,
    SoPhieu         NVARCHAR(30)  NOT NULL UNIQUE,      -- NL + yy + 3 so, vd NL26001
    NgayNhap        DATE          NOT NULL,
    KhachHangID     INT           NULL,
    TenKhach        NVARCHAR(150) NOT NULL,             -- nhom cong no theo TEN (giong PhieuBanHang)
    SDT             NVARCHAR(30)  NULL,
    DiaChi          NVARCHAR(255) NULL,
    -- Phieu XUAT goc. NULL = tu tim ma hang (backend van lay gia tu lan ban gan nhat cua khach do).
    PhieuBHID       INT           NULL,
    PhanTramCKNPP   DECIMAL(5,2)  NULL DEFAULT 0,
    PhanTramVAT     DECIMAL(5,2)  NULL DEFAULT 0,
    TongTienHang    DECIMAL(18,2) NULL DEFAULT 0,
    TienCKNPP       DECIMAL(18,2) NULL DEFAULT 0,
    TienTruocVAT    DECIMAL(18,2) NULL DEFAULT 0,
    TienVAT         DECIMAL(18,2) NULL DEFAULT 0,
    TongThanhToan   DECIMAL(18,2) NULL DEFAULT 0,       -- so TRU vao cong no khach
    TongSLCai       INT           NULL DEFAULT 0,
    LyDo            NVARCHAR(255) NULL,                 -- loi hang / sai mau / khach doi y...
    TrangThai       NVARCHAR(20)  NOT NULL DEFAULT N'Hoàn thành',   -- Hoàn thành / Đã hủy
    GhiChu          NVARCHAR(500) NULL,
    NguoiTaoID      INT           NULL,
    CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_PhieuNhapLai_Khach  FOREIGN KEY (KhachHangID) REFERENCES KhachHang(KhachHangID),
    CONSTRAINT FK_PhieuNhapLai_PhieuBH FOREIGN KEY (PhieuBHID)  REFERENCES PhieuBanHang(PhieuBHID),
    CONSTRAINT FK_PhieuNhapLai_User   FOREIGN KEY (NguoiTaoID)  REFERENCES Users(UserID)
  );
  CREATE INDEX IX_PhieuNhapLai_Khach ON PhieuNhapLai(TenKhach);
  CREATE INDEX IX_PhieuNhapLai_Ngay  ON PhieuNhapLai(NgayNhap);
  PRINT '  + Da tao bang PhieuNhapLai';
END
ELSE PRINT '  = PhieuNhapLai da co, bo qua';
GO

IF OBJECT_ID('PhieuNhapLaiChiTiet', 'U') IS NULL
BEGIN
  CREATE TABLE PhieuNhapLaiChiTiet (
    ID              INT IDENTITY(1,1) PRIMARY KEY,
    PhieuNLID       INT           NOT NULL,
    MaHangID        INT           NOT NULL,
    MauSacID        INT           NULL,
    SoLuong         DECIMAL(14,2) NOT NULL,
    DonVi           NVARCHAR(20)  NULL,
    SoLuongCai      INT           NULL,                 -- quy ve CAI: dung cho TIEN va ban in
    SoLuongQuyDoi   DECIMAL(14,2) NULL,
    DonViQuyDoi     NVARCHAR(20)  NULL,
    -- Gia KHOA CUNG theo phieu xuat goc (yeu cau nguoi dung): tra lai dung so da ghi no.
    GiaBanLe        DECIMAL(14,2) NULL,
    PhanTramCKShop  DECIMAL(5,2)  NULL,
    GiaBan          DECIMAL(14,2) NULL,
    ThanhTien       DECIMAL(18,2) NULL,
    -- Dong goc tren phieu ban hang - de doi chieu va chan tra qua so da ban.
    PhieuBHChiTietID INT          NULL,
    GhiChu          NVARCHAR(255) NULL,
    CONSTRAINT FK_PNLCT_Phieu  FOREIGN KEY (PhieuNLID) REFERENCES PhieuNhapLai(PhieuNLID) ON DELETE CASCADE,
    CONSTRAINT FK_PNLCT_MaHang FOREIGN KEY (MaHangID)  REFERENCES TheKhoHangHoa(MaHangID),
    CONSTRAINT FK_PNLCT_Mau    FOREIGN KEY (MauSacID)  REFERENCES MauSac(MauSacID)
  );
  CREATE INDEX IX_PhieuNhapLaiChiTiet_Phieu ON PhieuNhapLaiChiTiet(PhieuNLID);
  PRINT '  + Da tao bang PhieuNhapLaiChiTiet';
END
ELSE PRINT '  = PhieuNhapLaiChiTiet da co, bo qua';
GO

/* ---------------- 2. TRA HANG NHA CUNG CAP ----------------
   PHU KIEN: bang PhieuPhuKien DA CO san NCC_ID (migration_v4) - chi can them co LaTraNCC.
   VAI:      bang PhieuXuatVai CHUA co NCC_ID - phieu xuat vai truoc gio chi xuat cho san xuat.
   Don gia de giam no:
     - Vai:      lay VaiCay.DonGiaNhap cua chinh cay do -> khong can nguoi dung go, khong lech.
     - Phu kien: PhieuPhuKienChiTiet.DonGia (cot da co, form Xuat truoc gio khong gui) -> khi tich
                 "Tra NCC" thi form mo cot don gia, dien san gia tu phieu NHAP gan nhat cua NCC do. */
IF COL_LENGTH('PhieuXuatVai', 'LaTraNCC') IS NULL
BEGIN
  ALTER TABLE PhieuXuatVai ADD LaTraNCC BIT NOT NULL DEFAULT 0;
  PRINT '  + PhieuXuatVai.LaTraNCC';
END
ELSE PRINT '  = PhieuXuatVai.LaTraNCC da co';
GO

IF COL_LENGTH('PhieuXuatVai', 'NCC_ID') IS NULL
BEGIN
  ALTER TABLE PhieuXuatVai ADD NCC_ID INT NULL;
  PRINT '  + PhieuXuatVai.NCC_ID';
END
ELSE PRINT '  = PhieuXuatVai.NCC_ID da co';
GO

IF COL_LENGTH('PhieuXuatVai', 'NCC_ID') IS NOT NULL
   AND OBJECT_ID('FK_PhieuXuatVai_NCC', 'F') IS NULL
   AND OBJECT_ID('NhaCungCap', 'U') IS NOT NULL
BEGIN
  ALTER TABLE PhieuXuatVai ADD CONSTRAINT FK_PhieuXuatVai_NCC
    FOREIGN KEY (NCC_ID) REFERENCES NhaCungCap(NCC_ID);
  PRINT '  + FK PhieuXuatVai.NCC_ID -> NhaCungCap';
END
GO

IF COL_LENGTH('PhieuPhuKien', 'LaTraNCC') IS NULL
BEGIN
  ALTER TABLE PhieuPhuKien ADD LaTraNCC BIT NOT NULL DEFAULT 0;
  PRINT '  + PhieuPhuKien.LaTraNCC';
END
ELSE PRINT '  = PhieuPhuKien.LaTraNCC da co';
GO

/* ---------------- 3. Chuc nang / phan quyen ----------------
   Key PHAI trung voi key tab o frontend getTabs() (module.khohang.js) - effectivePerm tra theo
   'KHOHANG:' + activeTab. Dat sai key = tab luon bi coi la khong co quyen. */
MERGE ChucNang AS t
USING (VALUES
    ('KHOHANG','nhaplai', N'Phiếu nhập lại (khách trả)', 6)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '';
PRINT '=== migration_v676 XONG ===';
PRINT 'NHO: vao Phan quyen -> cap chuc nang KHOHANG/nhaplai cho cac nhom can dung,';
PRINT '     neu khong tab "Phieu nhap lai" se khong hien ra.';
GO


--------------------------------------------------------------------------------------------------
/* [ 78/178]  migration_v677.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [78/178] migration_v677.sql';
GO

/* ================================================================================================
   migration_v677.sql   (v6.67)
   DASHBOARD KINH DOANH - trang hien NGAY khi dang nhap cho nguoi duoc phan quyen.
   Noi dung: doanh thu + tinh hinh cong no cua NHUNG KHACH HANG DUOC CHON de theo doi.

   KHONG co bang du lieu moi: dashboard chi DOC lai PhieuBanHang / PhieuThu / PhieuNhapLai /
   CongNoDieuChinh - dung y het nguon ma man "Cong no khach hang" dang dung, nen hai man khong
   the ra hai con so khac nhau.
   Danh sach "khach theo doi" luu tren MAY NGUOI DUNG (localStorage), moi nguoi mot danh sach,
   nen cung khong can bang.

   Chi can THEM MODULE de co cho cap quyen.
   ================================================================================================ */

IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'DASHBOARD')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'DASHBOARD', N'Dashboard kinh doanh', 0);
GO

/* Seed DONG quyen (mac dinh TAT ca 0) cho moi nhom chua co - Admin bypass.
   => Sau khi chay migration, KHONG AI thay dashboard cho toi khi vao
      "Quan ly User -> Ma tran phan quyen" bat quyen Xem cho nhom can dung. */
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'DASHBOARD'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO

PRINT '';
PRINT '=== migration_v677 XONG ===';
PRINT 'NHO: Quan ly User -> Ma tran phan quyen -> bat CanView cho module DASHBOARD,';
PRINT '     khong thi dang nhap van vao trang chu cu (dung nhu thiet ke: khong co quyen thi khong doi gi).';
GO


--------------------------------------------------------------------------------------------------
/* [ 79/178]  migration_v678.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [79/178] migration_v678.sql';
GO

/* ================================================================================================
   migration_v678.sql   (v6.68)
   CAU HINH RIENG CUA TUNG NGUOI DUNG - dung dau tien cho "khach theo doi tren dashboard".

   VI SAO KHONG DE localStorage NUA (v6.67 dang de o do):
     localStorage gan voi TUNG TRINH DUYET TREN TUNG MAY. Doi may, doi trinh duyet, xoa cache hay
     dung che do an danh la danh sach bien mat -> nguoi dung phai chon lai. Yeu cau la "chi chon 1
     lan", nen phai luu theo TAI KHOAN o may chu.

   Bang dung CHUNG cho moi cau hinh ca nhan ve sau (khoa tu do), khong phai moi thu lai them 1 bang:
     Khoa = 'dashboard_khach_theo_doi'  ->  GiaTri = JSON mang ten khach
   ================================================================================================ */

IF OBJECT_ID('CauHinhNguoiDung', 'U') IS NULL
BEGIN
  CREATE TABLE CauHinhNguoiDung (
    UserID    INT           NOT NULL,
    Khoa      NVARCHAR(60)  NOT NULL,
    GiaTri    NVARCHAR(MAX) NULL,          -- luu JSON cho linh hoat
    UpdatedAt DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT PK_CauHinhNguoiDung PRIMARY KEY (UserID, Khoa),
    CONSTRAINT FK_CauHinhNguoiDung_User FOREIGN KEY (UserID) REFERENCES Users(UserID) ON DELETE CASCADE
  );
  PRINT '  + Da tao bang CauHinhNguoiDung';
END
ELSE PRINT '  = CauHinhNguoiDung da co, bo qua';
GO

PRINT '';
PRINT '=== migration_v678 XONG ===';
PRINT 'Dashboard: danh sach khach theo doi nay luu theo TAI KHOAN, chon 1 lan la xong,';
PRINT 'dang nhap o may nao cung thay danh sach do.';
GO


--------------------------------------------------------------------------------------------------
/* [ 80/178]  migration_v679.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [80/178] migration_v679.sql';
GO

/* ================================================================================================
   migration_v679.sql   (v6.71)
   CONG KHAI TUNG MA HANG LEN CATALOGUE.

   TRUOC DAY: bat/tat cong khai chi lam duoc theo CA DANH MUC (TheKhoDanhMuc.CongKhai - v5.62).
   Ca danh muc bat len la MOI ma hang con ton deu hien ra cho khach xem. Muon giau 1 ma (hang mau,
   hang de rieng cho 1 khach, hang loi...) thi khong co cach nao ngoai viec chuyen no sang danh muc
   khac hoac cho ton ve 0.

   NAY: them cong tac RIENG cho tung ma hang. Ma hang hien tren catalogue khi VA CHI KHI:
        TheKhoDanhMuc.CongKhai = 1   VA   TheKhoHangHoa.CongKhai = 1
   Cong tac danh muc van la cong tac TONG - tat danh muc thi ca danh muc bien mat, khong ma nao lot.

   ⚠️ MAC DINH = 1 (HIEN), KHONG phai 0.
   Neu de 0 thi ngay sau khi chay migration, TOAN BO hang dang ban tren catalogue bien mat mot luc
   ma khong ai kip biet. De 1 thi khong co gi doi, roi ai muon giau ma nao thi tat ma do.
   Rieng ma TAO MOI tu v6.71 cung mac dinh HIEN (dung thoi quen cu), nguoi lap the tu tat neu can.
   ================================================================================================ */

IF COL_LENGTH('TheKhoHangHoa', 'CongKhai') IS NULL
BEGIN
  ALTER TABLE TheKhoHangHoa ADD CongKhai BIT NOT NULL CONSTRAINT DF_TheKhoHangHoa_CongKhai DEFAULT 1;
  PRINT '  + Da them TheKhoHangHoa.CongKhai (mac dinh 1 = HIEN tren catalogue)';
END
ELSE PRINT '  = TheKhoHangHoa.CongKhai da co, bo qua';
GO

PRINT '';
PRINT '=== migration_v679 XONG ===';
PRINT 'Khong co gi doi ngay: moi ma hang van HIEN nhu truoc.';
PRINT 'Vao The kho hang hoa -> Sua ma hang -> bo tich "Hien tren catalogue" de giau tung ma.';
GO


--------------------------------------------------------------------------------------------------
/* [ 81/178]  migration_v680.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [81/178] migration_v680.sql';
GO

/* ================================================================================================
   migration_v680.sql   (v6.74)
   PHAN HE "DOI SOAT NGAN HANG" - khach chuyen khoan -> TU KHOP vao cong no -> TU SINH PHIEU THU.
   (Y tuong tham khao GPMPay: keo giao dich ngan hang ve, doi soat tu dong, canh bao lech.)

   VI SAO KHONG GOI THANG API NGAN HANG:
     Open Banking API cua ngan hang VN phai co HOP DONG rieng voi tung ngan hang, khong phai cu viet
     code la goi duoc. Nen phan he nay thiet ke 3 DUONG NAP giao dich, dung chung MOT bo may doi soat:
       1. NHAP SAO KE (Excel/CSV tai tu Internet Banking)  -> chay duoc NGAY, khong phu thuoc ai.
       2. WEBHOOK tu dich vu trung gian (SePay/Casso/GPMPay...) -> gan URL la co real-time.
       3. GO TAY 1 giao dich                                -> cho truong hop le.
     Doi bo may doi soat thi ca 3 duong cung doi theo - khong co chuyen moi duong mot kieu khop.

   MA DOI SOAT: moi phieu ban hang co mot ma de khach ghi vao NOI DUNG CHUYEN KHOAN (mac dinh chinh
   la SoPhieu, vd PX26001). Khop theo ma nay la chac chan nhat; khong co ma thi moi do sang ten + so tien.
   ================================================================================================ */

/* ---------------- 1. Tai khoan ngan hang cua cong ty ---------------- */
IF OBJECT_ID('BankTaiKhoan', 'U') IS NULL
BEGIN
  CREATE TABLE BankTaiKhoan (
    BankTKID     INT IDENTITY(1,1) PRIMARY KEY,
    MaNganHang   NVARCHAR(20)  NOT NULL,        -- ma VietQR: VCB, TCB, MB, BIDV, ICB, ACB...
    TenNganHang  NVARCHAR(100) NOT NULL,
    SoTaiKhoan   NVARCHAR(40)  NOT NULL,
    ChuTaiKhoan  NVARCHAR(150) NOT NULL,
    -- Tai khoan ke toan tuong ung trong DanhMucTaiKhoan -> phieu thu sinh ra ghi dung tai khoan.
    TaiKhoanID   INT           NULL,
    DangDung     BIT           NOT NULL DEFAULT 1,
    MacDinh      BIT           NOT NULL DEFAULT 0,   -- tai khoan hien QR mac dinh tren phieu ban hang
    GhiChu       NVARCHAR(255) NULL,
    CreatedAt    DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT UQ_BankTaiKhoan UNIQUE (MaNganHang, SoTaiKhoan),
    CONSTRAINT FK_BankTaiKhoan_TK FOREIGN KEY (TaiKhoanID) REFERENCES DanhMucTaiKhoan(TaiKhoanID)
  );
  PRINT '  + Da tao bang BankTaiKhoan';
END
ELSE PRINT '  = BankTaiKhoan da co, bo qua';
GO

/* ---------------- 2. Giao dich ngan hang (sao ke) ---------------- */
IF OBJECT_ID('BankGiaoDich', 'U') IS NULL
BEGIN
  CREATE TABLE BankGiaoDich (
    BankGDID     INT IDENTITY(1,1) PRIMARY KEY,
    BankTKID     INT           NOT NULL,
    NgayGD       DATE          NOT NULL,
    ThoiGian     DATETIME2     NULL,
    SoTien       DECIMAL(18,2) NOT NULL,        -- DUONG = tien VAO; AM = tien RA
    NoiDung      NVARCHAR(500) NULL,            -- noi dung chuyen khoan (cho khop ma phieu)
    SoThamChieu  NVARCHAR(100) NULL,            -- ma GD cua ngan hang
    /* KHOA CHONG TRUNG: nhap lai cung mot file sao ke 2 lan KHONG duoc tao 2 giao dich.
       Ghep tu (tai khoan + ngay + so tien + noi dung + so tham chieu) roi bam SHA-256 o tang code. */
    KhoaTrung    NVARCHAR(80)  NOT NULL,
    -- Cho / Da khop / Bo qua  (Bo qua = giao dich khong lien quan cong no, vd phi ngan hang)
    TrangThai    NVARCHAR(20)  NOT NULL DEFAULT N'Chờ',
    PhieuThuID   INT           NULL,            -- phieu thu sinh ra khi khop
    TenKhachKhop NVARCHAR(150) NULL,            -- ten khach da khop (khoa nhom cong no)
    PhieuBHID    INT           NULL,            -- phieu ban hang khop duoc theo ma trong noi dung
    DoTinCay     INT           NULL,            -- 100 = khop ma phieu; 70 = ten+so tien; 40 = doan
    Nguon        NVARCHAR(20)  NOT NULL DEFAULT N'Sao kê',   -- Sao kê / Webhook / Nhập tay
    GhiChu       NVARCHAR(500) NULL,
    NguoiTaoID   INT           NULL,
    CreatedAt    DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT UQ_BankGiaoDich_Khoa UNIQUE (KhoaTrung),
    CONSTRAINT FK_BankGD_TK    FOREIGN KEY (BankTKID)   REFERENCES BankTaiKhoan(BankTKID),
    CONSTRAINT FK_BankGD_Thu   FOREIGN KEY (PhieuThuID) REFERENCES PhieuThu(PhieuThuID),
    CONSTRAINT FK_BankGD_PhieuBH FOREIGN KEY (PhieuBHID) REFERENCES PhieuBanHang(PhieuBHID),
    CONSTRAINT FK_BankGD_User  FOREIGN KEY (NguoiTaoID) REFERENCES Users(UserID)
  );
  CREATE INDEX IX_BankGiaoDich_Ngay ON BankGiaoDich(NgayGD);
  CREATE INDEX IX_BankGiaoDich_TT   ON BankGiaoDich(TrangThai);
  PRINT '  + Da tao bang BankGiaoDich';
END
ELSE PRINT '  = BankGiaoDich da co, bo qua';
GO

/* ---------------- 3. Noi nguoc tu phieu thu ve giao dich ---------------- */
IF COL_LENGTH('PhieuThu', 'BankGDID') IS NULL
BEGIN
  ALTER TABLE PhieuThu ADD BankGDID INT NULL;
  PRINT '  + PhieuThu.BankGDID';
END
ELSE PRINT '  = PhieuThu.BankGDID da co';
GO

/* ---------------- 4. Module + chuc nang ---------------- */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'DOISOAT')
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'DOISOAT', N'Đối soát ngân hàng', 13);
GO
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'DOISOAT'
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO
MERGE ChucNang AS t
USING (VALUES
    ('DOISOAT','giaodich', N'Giao dịch & đối soát', 1),
    ('DOISOAT','taikhoan', N'Tài khoản ngân hàng', 2)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

/* ---------------- 5. Cau hinh ---------------- */
MERGE CauHinhHeThong AS t
USING (VALUES
    -- Chi TU DONG sinh phieu thu khi do tin cay >= muc nay. 100 = chi khop chac chan (co ma phieu).
    ('DOISOAT_TU_DONG_TU', N'100'),
    -- Khoa bi mat cho webhook. ĐỔI NGAY sau khi chay migration, va chi dua cho dich vu trung gian.
    ('DOISOAT_WEBHOOK_KEY', N'')
) AS s (ConfigKey, ConfigValue)
  ON t.ConfigKey = s.ConfigKey
WHEN NOT MATCHED THEN INSERT (ConfigKey, ConfigValue) VALUES (s.ConfigKey, s.ConfigValue);
GO

PRINT '';
PRINT '=== migration_v680 XONG ===';
PRINT '1) Quan ly User -> Ma tran phan quyen -> bat quyen cho module DOISOAT.';
PRINT '2) Doi soat ngan hang -> Tai khoan ngan hang -> khai so TK cua cong ty (co ma VietQR).';
PRINT '3) Muon nhan real-time: dat DOISOAT_WEBHOOK_KEY roi tro webhook cua SePay/Casso ve';
PRINT '   POST /api/doisoat/webhook/<key>';
GO


--------------------------------------------------------------------------------------------------
/* [ 82/178]  migration_v681.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [82/178] migration_v681.sql';
GO

/* ================================================================================================
   migration_v681.sql   (v6.78)
   PHIEU NHAP KHO HANG HOA - trong phan he "The kho hang hoa".

   TRUOC DAY ton kho THANH PHAM tang bang 2 duong, ca hai deu KHONG co chung tu:
     (a) Go thang so vao o "Nhap" luc tao/sua the kho  (khohang.js)
     (b) Ghi nhan cong doan cuoi o Quan ly san xuat     (qlsx.js -> NhapCai += ...)
   => Khong tra duoc "lo hang nay nhap ngay nao, cua ai, gia bao nhieu". Nhap sai chi biet sua tay
      lai con so, khong co gi de doi chieu.

   NAY: co PHIEU NHAP KHO dung nghia, 2 loai:
     - Nhap tu NHA CUNG CAP   : hang mua ngoai. Co don gia -> TANG CONG NO PHAI TRA cho NCC.
     - Nhap tu NHA SAN XUAT   : hang xuong minh lam ra, gan LENH SX. KHONG sinh cong no.
   Ma hang chua co trong danh muc thi tao luon khi lap phieu (khong bat sang man Danh muc roi quay lai).

   ⚠️ CONG NO NCC: them nguon nay PHAI sua DONG BO 2 ham trong congno.js (congNoNCC + soChiTietNCC).
      Repo da tung lech vi co 2 ban tinh cong no song song.
   ================================================================================================ */

/* ---------------- 1. Phieu nhap kho (dau phieu) ---------------- */
IF OBJECT_ID('PhieuNhapKhoHang', 'U') IS NULL
BEGIN
  CREATE TABLE PhieuNhapKhoHang (
    PhieuNKID   INT IDENTITY(1,1) PRIMARY KEY,
    SoPhieu     NVARCHAR(30)  NOT NULL UNIQUE,       -- NK + yy + 4 so, vd NK260001
    NgayNhap    DATE          NOT NULL,
    -- 'NhaCungCap' = mua ngoai (co cong no) | 'SanXuat' = xuong minh lam ra (khong cong no)
    LoaiNhap    NVARCHAR(20)  NOT NULL DEFAULT N'NhaCungCap',
    NCC_ID      INT           NULL,                  -- chi dung khi LoaiNhap = 'NhaCungCap'
    DonHangID   INT           NULL,                  -- lenh SX, chi dung khi LoaiNhap = 'SanXuat'
    SoHoaDon    NVARCHAR(50)  NULL,
    NgayHoaDon  DATE          NULL,
    TongSLCai   INT           NULL DEFAULT 0,
    TongTien    DECIMAL(18,2) NULL DEFAULT 0,        -- = SUM(SoLuong * DonGia); 0 khi nhap tu SX
    TrangThai   NVARCHAR(20)  NOT NULL DEFAULT N'Hoàn thành',   -- Hoàn thành / Đã hủy
    GhiChu      NVARCHAR(500) NULL,
    NguoiTaoID  INT           NULL,
    CreatedAt   DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_PhieuNKH_NCC  FOREIGN KEY (NCC_ID)     REFERENCES NhaCungCap(NCC_ID),
    CONSTRAINT FK_PhieuNKH_Don  FOREIGN KEY (DonHangID)  REFERENCES DonHangSanXuat(DonHangID),
    CONSTRAINT FK_PhieuNKH_User FOREIGN KEY (NguoiTaoID) REFERENCES Users(UserID)
  );
  CREATE INDEX IX_PhieuNhapKhoHang_Ngay ON PhieuNhapKhoHang(NgayNhap);
  PRINT '  + Da tao bang PhieuNhapKhoHang';
END
ELSE PRINT '  = PhieuNhapKhoHang da co, bo qua';
GO

/* ---------------- 2. Dong hang cua phieu ---------------- */
IF OBJECT_ID('PhieuNhapKhoHangChiTiet', 'U') IS NULL
BEGIN
  CREATE TABLE PhieuNhapKhoHangChiTiet (
    ID          INT IDENTITY(1,1) PRIMARY KEY,
    PhieuNKID   INT           NOT NULL,
    MaHangID    INT           NOT NULL,
    MauSacID    INT           NOT NULL,
    SoLuong     DECIMAL(14,2) NOT NULL,              -- so nguoi dung go, theo DonVi ben duoi
    DonVi       NVARCHAR(20)  NULL,
    /* SoLuongChinh = quy ve DON VI CHINH cua ma hang. TheKhoChiTietMau.NhapCai luu theo don vi
       chinh (co the la Ri), KHONG phai Cai - nham cho nay la ton kho sai gap LoaiRi lan. */
    SoLuongChinh INT          NOT NULL,
    DonGia      DECIMAL(14,2) NULL,                  -- chi nhap tu NCC moi co gia
    ThanhTien   DECIMAL(18,2) NULL,
    GhiChu      NVARCHAR(255) NULL,
    CONSTRAINT FK_PNKHCT_Phieu  FOREIGN KEY (PhieuNKID) REFERENCES PhieuNhapKhoHang(PhieuNKID) ON DELETE CASCADE,
    CONSTRAINT FK_PNKHCT_MaHang FOREIGN KEY (MaHangID)  REFERENCES TheKhoHangHoa(MaHangID),
    CONSTRAINT FK_PNKHCT_Mau    FOREIGN KEY (MauSacID)  REFERENCES MauSac(MauSacID)
  );
  CREATE INDEX IX_PhieuNhapKhoHangChiTiet_Phieu ON PhieuNhapKhoHangChiTiet(PhieuNKID);
  PRINT '  + Da tao bang PhieuNhapKhoHangChiTiet';
END
ELSE PRINT '  = PhieuNhapKhoHangChiTiet da co, bo qua';
GO

/* ---------------- 3. Chuc nang / phan quyen ----------------
   Key PHAI trung key tab o frontend getTabs() (module.khohang.js) - effectivePerm tra theo
   'KHOHANG:' + activeTab. Dat sai key = tab luon bi coi la khong co quyen. */
MERGE ChucNang AS t
USING (VALUES
    ('KHOHANG','nhapkho', N'Phiếu nhập kho', 7)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '';
PRINT '=== migration_v681 XONG ===';
PRINT 'NHO: Quan ly User -> Ma tran phan quyen -> cap chuc nang KHOHANG/nhapkho,';
PRINT '     khong thi tab "Phieu nhap kho" se khong hien ra.';
GO


--------------------------------------------------------------------------------------------------
/* [ 83/178]  migration_v682.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [83/178] migration_v682.sql';
GO

/* ================================================================================================
   migration_v682.sql   (v6.89)
   PHIEU NHAP KHO LA MOT NGUON TON KHO RIENG — KHONG GHI VAO O "NHAP" CUA THE KHO NUA.

   YEU CAU: luu phieu nhap kho thi chi (a) tao ma hang neu chua co, (b) cong cong no NCC,
   (c) len BAO CAO TON KHO. O "Nhap" cua the kho chi do nguoi dung khai khi tao/sua the kho.

   CACH LAM: ton kho hang hoa nay co HAI NGUON CONG LAI, khong chong nhau:
     Nguon 1 - THE KHO   : TheKhoChiTietMau.NhapCai  (nguoi dung khai tay, hoac QLSX cong doan KN)
     Nguon 2 - CHUNG TU  : PhieuNhapKhoHangChiTiet.SoLuongChinh (phieu chua huy)
     TON = (Nguon1 + Nguon2) - XuatCai

   ⚠️ VI SAO KHONG DUNG CO "DaVaoTheKho" ROI CHUYEN NGUON: chuyen nguon la lam hai buoc ghi cho cung
   mot so luong, va bat ky lan nao lech nhau la ton kho sai am tham. O day hai nguon RỜI NHAU HAN
   theo cau truc — phieu nhap khong bao gio ghi vao NhapCai — nen KHONG THE dem hai lan.

   ⚠️ HE QUA: huy/xoa phieu nhap thi ton TU DONG giam, vi view doc thang tu bang phieu. Backend
   KHONG con phai tru NhapCai khi huy phieu (da go trong nhapkho.js cung ban nay).

   ⚠️ BUOC GO MOT LAN: cac ban v6.78-v6.88 DA cong NhapCai tu phieu nhap. Neu khong go ra thi sau khi
   doi view se dem hai lan. Buoc 3 duoi day tru dung so da cong, co chot chong chay lai 2 lan.
   Phep tru nay BU TRU CHINH XAC voi phan view cong vao => ton kho KHONG doi mot don vi nao.
   ================================================================================================ */

/* ---------------- 0. Chan chay khi chua co bang cua migration_v681 ----------------
   ⚠️ RAISERROR mot minh KHONG dung script; phai SET NOEXEC ON thi cac batch sau moi bi bo qua.
   Khong chan la buoc 3 se tru NhapCai roi ghi chot ma view chua kip tao => ton tut. */
IF OBJECT_ID('PhieuNhapKhoHangChiTiet', 'U') IS NULL
BEGIN
  RAISERROR('DUNG: chua co bang PhieuNhapKhoHangChiTiet - phai chay migration_v681 truoc.', 16, 1);
  SET NOEXEC ON;
END
GO

/* ---------------- 1. Nguon 2: so luong tu PHIEU NHAP KHO ----------------
   ⚠️ CREATE VIEW PHAI LA CAU DAU TIEN CUA BATCH (SQL Server Msg 111). Khong duoc de PRINT hay bat cu
   cau nao khac dung truoc no trong cung mot batch — moi CREATE VIEW o day deu co GO ngay truoc. */
GO
CREATE OR ALTER VIEW vw_NhapKhoTuPhieu AS
SELECT ct.MaHangID, ct.MauSacID, SUM(ISNULL(ct.SoLuongChinh, 0)) AS NhapTuPhieu
FROM PhieuNhapKhoHangChiTiet ct
JOIN PhieuNhapKhoHang p ON p.PhieuNKID = ct.PhieuNKID
WHERE p.TrangThai <> N'Đã hủy'
GROUP BY ct.MaHangID, ct.MauSacID;
GO
PRINT '  + vw_NhapKhoTuPhieu';
GO

/* ---------------- 2. TON THEO TUNG MAU — MOT DINH NGHIA DUY NHAT ----------------
   Truoc day co 14 cho trong backend tu viet SUM(NhapCai - XuatCai). Them nguon thu hai ma de nguyen
   14 ban sao la chac chan se co cho bi bo sot. Nay MOI cho doc ton deu phai JOIN view nay.

   Khoa la UNION cua hai nguon: ma hang moi chi co phieu nhap thi CHUA co dong nao trong
   TheKhoChiTietMau (chua tao the kho) — neu chi LEFT JOIN tu TheKhoChiTietMau thi hang vua nhap se
   khong ton tai trong moi phep tinh ton. */
GO
CREATE OR ALTER VIEW vw_TonTheoMau AS
SELECT k.MaHangID, k.MauSacID,
       ISNULL(ct.SoCatCai, 0)      AS SoCatCai,
       ISNULL(ct.NhapCai, 0)       AS NhapCai,        -- nguon 1: khai tay o the kho / QLSX
       ISNULL(pk.NhapTuPhieu, 0)   AS NhapTuPhieu,    -- nguon 2: phieu nhap kho
       ISNULL(ct.NhapCai, 0) + ISNULL(pk.NhapTuPhieu, 0) AS TongNhapCai,
       ISNULL(ct.XuatCai, 0)       AS XuatCai,
       -- TonTheKho: CHI phan cua THE KHO. Man hinh "The kho hang hoa" hien cot nay - ma chua tao the
       -- kho thi phai la 0/trong, khong duoc muon so cua phieu nhap de trong nhu da co the kho.
       ISNULL(ct.NhapCai, 0) - ISNULL(ct.XuatCai, 0) AS TonTheKho,
       -- TonCai: TON THAT (gom chung tu). Dung cho bao cao ton kho, ban hang, catalogue, don khach.
       ISNULL(ct.NhapCai, 0) + ISNULL(pk.NhapTuPhieu, 0) - ISNULL(ct.XuatCai, 0) AS TonCai,
       ct.ID AS ChiTietID, ct.LinkAnh, ct.GhiChu
FROM (
  SELECT MaHangID, MauSacID FROM TheKhoChiTietMau
  UNION
  SELECT MaHangID, MauSacID FROM vw_NhapKhoTuPhieu
) k
LEFT JOIN TheKhoChiTietMau ct ON ct.MaHangID = k.MaHangID AND ct.MauSacID = k.MauSacID
LEFT JOIN vw_NhapKhoTuPhieu pk ON pk.MaHangID = k.MaHangID AND pk.MauSacID = k.MauSacID;
GO
PRINT '  + vw_TonTheoMau';
PRINT '  ! Luu y: cot vat ly TheKhoChiTietMau.TonCai (computed = NhapCai - XuatCai) TU NAY LA SO SAI';
PRINT '    - no khong gom nguon phieu nhap kho. Moi cho tinh ton phai doc vw_TonTheoMau.TonCai.';
GO

/* ---------------- 3. GO MOT LAN phan NhapCai ma phieu nhap da cong (v6.78-v6.88) ----------------
   Chot: CauHinhHeThong.ConfigKey = 'V682_GO_NHAPCAI_PHIEUNK'. Co chot roi thi BO QUA.
   Phep tru nay khong lam ton doi: so tru ra dung bang so view vua cong vao.

   ⚠️ HAI DIEU KIEN, thieu mot la KHONG duoc tru:
     (a) chua co chot   -> chua tru lan nao;
     (b) vw_TonTheoMau DA TON TAI -> chac chan co ai do cong lai phan vua tru.
   Thieu (b) thi khi buoc 2 loi ma buoc nay van chay, ton se TUT dung bang tong phieu nhap va chot da
   ghi nen chay lai cung khong tu sua. */
IF NOT EXISTS (SELECT 1 FROM CauHinhHeThong WHERE ConfigKey = 'V682_GO_NHAPCAI_PHIEUNK')
   AND OBJECT_ID('vw_TonTheoMau', 'V') IS NOT NULL
BEGIN
  DECLARE @soDong INT = 0, @soLuong INT = 0;

  SELECT @soDong = COUNT(*), @soLuong = ISNULL(SUM(NhapTuPhieu), 0) FROM vw_NhapKhoTuPhieu;

  UPDATE ct
     SET ct.NhapCai = ct.NhapCai - pk.NhapTuPhieu
    FROM TheKhoChiTietMau ct
    JOIN vw_NhapKhoTuPhieu pk ON pk.MaHangID = ct.MaHangID AND pk.MauSacID = ct.MauSacID;

  INSERT INTO CauHinhHeThong (ConfigKey, ConfigValue)
  VALUES ('V682_GO_NHAPCAI_PHIEUNK',
          CONVERT(NVARCHAR(30), SYSDATETIME(), 120) + N' | dong=' + CAST(@soDong AS NVARCHAR(20))
          + N' | soluong=' + CAST(@soLuong AS NVARCHAR(20)));

  PRINT '  + Da GO NhapCai do phieu nhap cong truoc day: ' + CAST(@soDong AS VARCHAR(20))
        + ' dong ma-mau, tong ' + CAST(@soLuong AS VARCHAR(20)) + ' (don vi chinh).';
  PRINT '    Ton kho KHONG doi - view vw_TonTheoMau cong lai dung so nay tu bang phieu.';
END
ELSE IF OBJECT_ID('vw_TonTheoMau', 'V') IS NULL
  PRINT '  ! BO QUA buoc go NhapCai: chua tao duoc vw_TonTheoMau (xem loi o tren). CHAY LAI file nay.';
ELSE PRINT '  = Da go NhapCai tu truoc (co chot V682_GO_NHAPCAI_PHIEUNK), bo qua';
GO

/* ---------------- 4. Dung lai vw_TonKhoHangHoa tren nguon moi ----------------
   Giu NGUYEN bo cot cua ban v642 (nhieu noi dang doc: khohang.js GET /items + export,
   public.js catalogue/danhmuc) va THEM TongNhapTuPhieu de man hinh phan biet duoc ton den tu dau.
   ⚠️ Khong doi ten cot TongNhap/TongXuat/TongTon - doi la vo cac route dang chay. */
/* QUY TAC HIEN THI CUA MAN "THE KHO HANG HOA":
     - Ma CHUA CO THE KHO (khong co dong nao trong TheKhoChiTietMau) -> TongNhap/TongTon = 0.
       Luu phieu nhap kho khong duoc lam ma do "tu nhien co ton" o man the kho.
     - Ma DA CO THE KHO -> hien TON THAT, gom ca so luong tu phieu nhap kho.
   => Dung the: bam "Tao the kho" xong thi so moi hien ra o day.
   Cac man khac (Bao cao ton kho, Ban hang, Catalogue, Don khach) LUON dung TongTonThuc.
   ⚠️ Phai boc qua mot bang dan xuat: khong the vua tinh MAX(...) lam co "co the kho" vua dung no
   trong CASE cua cung mot muc SELECT. */
GO
CREATE OR ALTER VIEW vw_TonKhoHangHoa AS
SELECT x.MaHangID, x.MaHang, x.TenHang, x.GiaBan, x.LoaiRi, x.AnhDaiDien,
       x.TheKhoDanhMucID, x.TenTheKho,
       x.LoaiHang, x.DonHangID, x.DonViCoBan, x.DonViQuyDoi, x.MaDH,
       x.GiaAloha, x.MaBarcode, x.NhomSanPhamID, x.TenNhom,
       x.TongSoCat, x.TongXuat, x.TongNhapTuPhieu, x.CoTheKho,
       CASE WHEN x.CoTheKho = 1 THEN x.TongNhapThuc ELSE 0 END AS TongNhap,
       CASE WHEN x.CoTheKho = 1 THEN x.TongTonThuc  ELSE 0 END AS TongTon,
       x.TongNhapThuc, x.TongTonThuc
FROM (
  SELECT
      h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien,
      h.TheKhoDanhMucID, tk.TenTheKho,
      h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH,
      h.GiaAloha, h.MaBarcode,
      h.NhomSanPhamID, nsp.TenNhom,
      ISNULL(SUM(t.SoCatCai), 0)     AS TongSoCat,
      ISNULL(SUM(t.XuatCai), 0)      AS TongXuat,
      ISNULL(SUM(t.NhapTuPhieu), 0)  AS TongNhapTuPhieu,   -- phan den tu phieu nhap kho
      ISNULL(SUM(t.TongNhapCai), 0)  AS TongNhapThuc,      -- the kho + phieu
      ISNULL(SUM(t.TonCai), 0)       AS TongTonThuc,       -- ton THAT = the kho + phieu - xuat
      MAX(CASE WHEN t.ChiTietID IS NOT NULL THEN 1 ELSE 0 END) AS CoTheKho
  FROM TheKhoHangHoa h
  LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
  LEFT JOIN DanhMucNhomSanPham nsp ON nsp.NhomSanPhamID = h.NhomSanPhamID
  LEFT JOIN vw_TonTheoMau t ON t.MaHangID = h.MaHangID
  LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID
  GROUP BY
      h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.LoaiRi, h.AnhDaiDien,
      h.TheKhoDanhMucID, tk.TenTheKho,
      h.LoaiHang, h.DonHangID, h.DonViCoBan, h.DonViQuyDoi, d.MaDH,
      h.GiaAloha, h.MaBarcode, h.NhomSanPhamID, nsp.TenNhom
) x;
GO
PRINT '  + vw_TonKhoHangHoa (dung lai tren vw_TonTheoMau)';

PRINT '';
PRINT '=== migration_v682 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua backend/routes: nhapkho, khohang, banhang, baocao, public).';
PRINT 'Kiem nhanh - hai so nay phai BANG NHAU:';
PRINT '  SELECT SUM(TongTon) FROM vw_TonKhoHangHoa;';
PRINT '  SELECT SUM(NhapCai) - SUM(XuatCai) FROM TheKhoChiTietMau';
PRINT '   + (SELECT SUM(NhapTuPhieu) FROM vw_NhapKhoTuPhieu);';
GO
SET NOEXEC OFF;
GO


--------------------------------------------------------------------------------------------------
/* [ 84/178]  migration_v683.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [84/178] migration_v683.sql';
GO

/* ================================================================================================
   migration_v683.sql   (v6.94)
   DANH MUC HANG HOA (MA HANG) — them chuc nang de phan quyen duoc.

   ⚠️ KHONG tao bang moi. `TheKhoHangHoa` DA LA danh muc hang hoa; truoc gio chi THIEU MOT MAN HINH
   de sua Ma hang / Ten hang, nen go sai la khong sua duoc. Tao bang `DanhMucHangHoa` rieng se thanh
   HAI nguon su that cho cung mot thu — chac chan lech nhau.
   File nay vi vay CHI them 1 dong ChucNang.

   Khong chay file nay thi tab "Hàng hóa (mã hàng)" VAN hoat dong (effectivePerm: khong co dong cau
   hinh rieng thi khong han che them) — chi la khong hien trong Ma tran phan quyen de chan bot ai.
   ================================================================================================ */
MERGE ChucNang AS t
USING (VALUES
    ('DANHMUC','hanghoa', N'Hàng hóa (mã hàng)', 12)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

PRINT '';
PRINT '=== migration_v683 XONG ===';
PRINT 'Vao Quan ly User -> Ma tran phan quyen -> cap DANHMUC/hanghoa neu muon gioi han rieng tab nay.';
PRINT 'PHAI pm2 restart qlnoibo (sua backend/routes/danhmuc.js + utils/maHangThamChieu.js moi).';
GO


--------------------------------------------------------------------------------------------------
/* [ 85/178]  migration_v684.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [85/178] migration_v684.sql';
GO

/* ================================================================================================
   migration_v684.sql   (v7.10)
   QUYEN "XEM TAT CA LENH SX" — tach PHAM VI XEM khoi QUYEN GHI TIEN DO

   VAN DE: tu truoc den nay "user nao thay lenh SX nao" bi quyet dinh boi bang UserCongDoan — chinh
   la bang dung de cap QUYEN GHI TIEN DO cong doan. Mot bang ganh HAI viec:
       - Khong tick cong doan nao  => thay TAT CA lenh SX (nhung khong ghi duoc tien do o dau)
       - Tick vai cong doan        => chi thay lenh dang o dung cong doan do
   Nen muon cho 1 nguoi XEM HET lenh SX ma VAN ghi tien do o 1 cong doan la KHONG THE LAM DUOC.

   CACH GIAI: them 1 CHUC NANG rieng 'QLSX/xemtatca' — tick o Ma tran phan quyen la thay het,
   khong lien quan gi den danh sach cong doan nua.

   ⚠️ VI SAO PHAI THEM COT `ChucNang.MacDinhCho`:
   Toan bo he thong chuc nang hien hanh chay theo quy uoc "KHONG co dong cau hinh = DUOC PHEP"
   (xem middleware/auth.js:requireChucNang va users.js: `ISNULL(cp.CanView, 1)`). Neu de
   'xemtatca' theo quy uoc do thi vua chay migration la MOI NGUOI thay het lenh SX — nguoc hoan
   toan y muon. Con te hon: o Ma tran phan quyen no se hien TICK SAN, ai mo ra bam Luu la vo tinh
   cap quyen cho ca nhom.
   Vi vay them cot `MacDinhCho` (mac dinh 1 = giu nguyen hanh vi cu cho MOI chuc nang dang co);
   rieng cac chuc nang kieu "NANG LUC MO RONG" (nhu xemtatca) dat 0 = PHAI TICK MOI CO.

   Chay lai file nay nhieu lan khong sao (idempotent).
   ================================================================================================ */
SET NOCOUNT ON;
GO

/* --- 1. Cot MacDinhCho tren ChucNang ------------------------------------------------------------ */
IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NULL
BEGIN
    ALTER TABLE ChucNang ADD MacDinhCho BIT NOT NULL CONSTRAINT DF_ChucNang_MacDinhCho DEFAULT 1;
    PRINT '  + Da them cot ChucNang.MacDinhCho (mac dinh 1 = giu nguyen hanh vi cu).';
END
ELSE
    PRINT '  = Cot ChucNang.MacDinhCho da co.';
GO

/* --- 2. Chuc nang QLSX/xemtatca (MacDinhCho = 0: phai tick moi co) ------------------------------ */
MERGE ChucNang AS t
USING (VALUES
    ('QLSX', 'xemtatca', N'Xem tất cả lệnh SX (mọi công đoạn)', 90, CAST(0 AS BIT))
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN MATCHED THEN UPDATE SET TenChucNang = s.TenChucNang, MacDinhCho = s.MacDinhCho
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
GO

PRINT '';
PRINT '=== migration_v684 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua loadUserContext.js + middleware/auth.js + routes/qlsx.js + routes/users.js).';
PRINT 'Cach dung: Quan ly User -> Ma tran phan quyen -> nhom (hoac tab "Theo tung user") ->';
PRINT '           khoi QLSX -> tick o "Xem" cua dong "Xem tat ca lenh SX (moi cong doan)" -> Luu.';
PRINT 'Nguoi duoc cap PHAI dang xuat / dang nhap lai (quyen cache trong session).';
GO


--------------------------------------------------------------------------------------------------
/* [ 86/178]  migration_v685.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [86/178] migration_v685.sql';
GO

/* ================================================================================================
   migration_v685.sql   (v7.22)
   LUONG DU LIEU HAI CHIEU: PHIEU BAN HANG  <->  CHI TIET DAT HANG

   YEU CAU: sua phieu ban hang (doi mau / xoa ma hang / them ma moi) thi CHI TIET DAT HANG cua ma
   hang do phai phan anh theo. Muon lam duoc phai PHAN BIET hai loai dong trong DonKhachDatHang:

     1. DON THAT cua khach  (khach dat trong app hoac tren web)
        -> Doi mau: don doi theo phieu. Bo khoi phieu: HOI nguoi dung (huy hay giu cho giao sau).
     2. DON PHAN CHIEU tu phieu ban hang  (`NguonDat = 'PhieuBH'`)
        Sinh tu dong khi mot dong phieu KHONG xuat phat tu don nao (ban thang, hoac them ma moi luc
        sua phieu). No chi la BAN GHI PHAN CHIEU cua dong phieu, khong phai yeu cau cua khach.
        -> Dong phieu mat thi XOA luon don nay (khong de treo, khong giu ton).

   Cot `NguonDat` da co tu migration_v657 (dung cho don dat qua Web). File nay chi DAM BAO cot ton
   tai o cac ban cai chua chay v657, va noi rong do dai neu cot dang qua ngan.
   KHONG sua mot dong du lieu nao dang co.
   ================================================================================================ */
SET NOCOUNT ON;
GO

IF COL_LENGTH('DonKhachDatHang', 'NguonDat') IS NULL
BEGIN
    ALTER TABLE DonKhachDatHang ADD NguonDat NVARCHAR(30) NULL;
    PRINT '  + Da them cot DonKhachDatHang.NguonDat.';
END
ELSE
    PRINT '  = Cot DonKhachDatHang.NguonDat da co.';
GO

/* Do dai phai chua duoc chuoi 'PhieuBH' (7 ky tu) - cac ban cu khai NVARCHAR(10) van du, nhung neu
   ai do khai ngan hon thi noi ra cho chac. */
IF COL_LENGTH('DonKhachDatHang', 'NguonDat') < 20
BEGIN
    ALTER TABLE DonKhachDatHang ALTER COLUMN NguonDat NVARCHAR(30) NULL;
    PRINT '  + Da noi rong NguonDat len NVARCHAR(30).';
END
GO

PRINT '';
PRINT '=== migration_v685 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua backend/routes/banhang.js).';
PRINT 'Tu day: moi dong phieu ban hang khong gan don se tu sinh 1 dong o Chi tiet dat hang';
PRINT '        (NguonDat = PhieuBH, trang thai "Đã xuất hàng", KHONG tru ton lan hai).';
PRINT 'Kiem nhanh sau khi dung mot thoi gian:';
PRINT '  SELECT NguonDat, COUNT(*) FROM DonKhachDatHang GROUP BY NguonDat;';
GO


--------------------------------------------------------------------------------------------------
/* [ 87/178]  migration_v686.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [87/178] migration_v686.sql';
GO

/* ================================================================================================
   migration_v686.sql   (v7.23)
   PHAN HE MOI: DMS — DI TUYEN THI TRUONG  (shop ban le, gia tuyen, ghe tham GPS, doanh so NVKD)

   NGHIEP VU:
     - Nhan vien kinh doanh di thi truong, GHE THAM cac SHOP BAN LE. Moi shop thuoc mot NHA PHAN PHOI
       (lay tu danh muc Khach hang dang co - KHONG tao danh muc NPP thu hai).
     - Ghe tham co DINH VI GPS: so toa do luc check-in voi toa do shop; xa hon ban kinh cho phep thi
       VAN GHI NHAN nhung danh dau de quan ly biet. Bat buoc co ANH. Ngoai ra ghi nhan duoc ca
       GOI DIEN / ZALO (cham soc tu xa, khong can GPS).
     - Theo doi LO TRINH theo ngay/thang: di nhung shop nao, may gio, dung ke hoach hay khong.
     - Cuoi thang/quy/nam tinh DOANH SO cho tung nhan vien theo PHIEU BAN HANG (chung tu thuc xuat,
       co tien va cong no - khop ke toan; don khach dat chi la nhu cau, chua chac ra hang).

   QUYET DINH THIET KE (da chot voi nguoi dung):
     1. SHOP la BANG RIENG `ShopBanLe`, khong nhet vao KhachHang. NPP thi tro ve `KhachHang`.
        => Phieu ban hang co them `ShopID`: ban cho shop thi chon shop, ban cho NPP thi de trong.
     2. Ban do: Leaflet + OpenStreetMap (khong can API key) - chi la chuyen frontend, DB chi luu
        `Latitude`/`Longitude` dang DECIMAL(10,7)/(10,7) (~1cm do phan giai, du xa).
     3. Doanh so tinh theo `PhieuBanHang` (chua huy).
     4. Check-in: ban kinh mac dinh 200m (cau hinh duoc), bat buoc anh, co loai tiep xuc GoiDien/Zalo.

   ⚠️ `navigator.geolocation` CHI CHAY TREN HTTPS. He thong da co HTTPS noi bo tu v5.68 - neu nhan
      vien mo bang http:// thi trinh duyet cham dut quyen dinh vi, khong phai loi phan mem.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

/* ================================================================================================
   1. SHOP BAN LE
   `NhaPhanPhoiID` -> KhachHang: shop nay thuoc NPP nao (NULL = ban le truc tiep, khong qua NPP).
   `NhanVienPhuTrachID` -> NhanVien: ai dang phu trach cham shop nay.
   ================================================================================================ */
IF OBJECT_ID('ShopBanLe', 'U') IS NULL
BEGIN
  CREATE TABLE ShopBanLe (
    ShopID              INT IDENTITY(1,1) PRIMARY KEY,
    MaShop              NVARCHAR(30)   NOT NULL UNIQUE,      -- SH + yy + 4 so, vd SH260001
    TenShop             NVARCHAR(150)  NOT NULL,
    NhaPhanPhoiID       INT            NULL,                 -- KhachHang (loai NPP)
    NguoiLienHe         NVARCHAR(100)  NULL,
    SDT                 NVARCHAR(30)   NULL,
    DiaChi              NVARCHAR(255)  NULL,
    TinhThanh           NVARCHAR(100)  NULL,
    QuanHuyen           NVARCHAR(100)  NULL,
    Latitude            DECIMAL(10, 7) NULL,                 -- vd 21.0278334
    Longitude           DECIMAL(10, 7) NULL,                 -- vd 105.8341598
    AnhMatTien          NVARCHAR(500)  NULL,                 -- duong dan /uploads/...
    NhanVienPhuTrachID  INT            NULL,
    -- 'Tiem nang' = moi tim thay chua ban | 'Dang ban' | 'Tam dung' | 'Ngung'
    TrangThai           NVARCHAR(20)   NOT NULL DEFAULT N'Tiềm năng',
    GhiChu              NVARCHAR(MAX)  NULL,                 -- thong tin cham soc: gu hang, ky tinh...
    NguoiTaoID          INT            NULL,
    CreatedAt           DATETIME2      NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt           DATETIME2      NULL,
    CONSTRAINT FK_ShopBanLe_NPP    FOREIGN KEY (NhaPhanPhoiID)      REFERENCES KhachHang(KhachHangID),
    CONSTRAINT FK_ShopBanLe_NVPT   FOREIGN KEY (NhanVienPhuTrachID) REFERENCES NhanVien(NhanVienID),
    CONSTRAINT FK_ShopBanLe_NguoiTao FOREIGN KEY (NguoiTaoID)       REFERENCES Users(UserID)
  );
  CREATE INDEX IX_ShopBanLe_NPP  ON ShopBanLe(NhaPhanPhoiID);
  CREATE INDEX IX_ShopBanLe_NVPT ON ShopBanLe(NhanVienPhuTrachID);
  PRINT '  + Bang ShopBanLe';
END
ELSE PRINT '  = Bang ShopBanLe da co';
GO

/* ================================================================================================
   2. TUYEN BAN HANG + SHOP TRONG TUYEN
   Tuyen = mot nhom shop di cung mot buoi/mot ngay. `ThuTrongTuan` cho phep khai lich CO DINH
   (vd tuyen A di thu 2 va thu 5) — lich cu the tung ngay nam o LichDiTuyen.
   ================================================================================================ */
IF OBJECT_ID('TuyenBanHang', 'U') IS NULL
BEGIN
  CREATE TABLE TuyenBanHang (
    TuyenID     INT IDENTITY(1,1) PRIMARY KEY,
    MaTuyen     NVARCHAR(30)  NOT NULL UNIQUE,
    TenTuyen    NVARCHAR(150) NOT NULL,
    NhanVienID  INT           NULL,               -- nhan vien phu trach chinh cua tuyen
    -- '1'..'7' ngan cach dau phay theo thu trong tuan (2=thu Hai ... 8=Chu nhat de trung SQL DATEPART)
    ThuTrongTuan NVARCHAR(30) NULL,
    MoTa        NVARCHAR(500) NULL,
    TrangThai   NVARCHAR(20)  NOT NULL DEFAULT N'Đang dùng',
    CreatedAt   DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_TuyenBanHang_NV FOREIGN KEY (NhanVienID) REFERENCES NhanVien(NhanVienID)
  );
  PRINT '  + Bang TuyenBanHang';
END
ELSE PRINT '  = Bang TuyenBanHang da co';
GO

IF OBJECT_ID('TuyenChiTiet', 'U') IS NULL
BEGIN
  CREATE TABLE TuyenChiTiet (
    ID        INT IDENTITY(1,1) PRIMARY KEY,
    TuyenID   INT NOT NULL,
    ShopID    INT NOT NULL,
    ThuTu     INT NOT NULL DEFAULT 1,             -- thu tu ghe trong tuyen
    CONSTRAINT FK_TuyenChiTiet_Tuyen FOREIGN KEY (TuyenID) REFERENCES TuyenBanHang(TuyenID) ON DELETE CASCADE,
    CONSTRAINT FK_TuyenChiTiet_Shop  FOREIGN KEY (ShopID)  REFERENCES ShopBanLe(ShopID),
    CONSTRAINT UQ_TuyenChiTiet UNIQUE (TuyenID, ShopID)
  );
  PRINT '  + Bang TuyenChiTiet';
END
ELSE PRINT '  = Bang TuyenChiTiet da co';
GO

/* ================================================================================================
   3. LICH DI TUYEN (ke hoach): nhan vien X ngay Y di tuyen Z
   Khoa (NhanVienID, Ngay) trung khoa cua ChamCongNgay -> join thang ra ngay cong thuc te duoc.
   ================================================================================================ */
IF OBJECT_ID('LichDiTuyen', 'U') IS NULL
BEGIN
  CREATE TABLE LichDiTuyen (
    LichID      INT IDENTITY(1,1) PRIMARY KEY,
    NhanVienID  INT  NOT NULL,
    Ngay        DATE NOT NULL,
    TuyenID     INT  NULL,                        -- NULL = di tu do, khong theo tuyen khai truoc
    GhiChu      NVARCHAR(500) NULL,
    NguoiTaoID  INT  NULL,
    CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_LichDiTuyen_NV    FOREIGN KEY (NhanVienID) REFERENCES NhanVien(NhanVienID),
    CONSTRAINT FK_LichDiTuyen_Tuyen FOREIGN KEY (TuyenID)    REFERENCES TuyenBanHang(TuyenID),
    CONSTRAINT UQ_LichDiTuyen UNIQUE (NhanVienID, Ngay, TuyenID)
  );
  CREATE INDEX IX_LichDiTuyen_Ngay ON LichDiTuyen(Ngay);
  PRINT '  + Bang LichDiTuyen';
END
ELSE PRINT '  = Bang LichDiTuyen da co';
GO

/* ================================================================================================
   4. GHE THAM (thuc te) — moi lan tiep xuc voi shop la MOT DONG
   `LoaiTiepXuc`: 'GheTham' (co GPS) | 'GoiDien' | 'Zalo'
   `KhoangCachM`: khoang cach tu cho check-in den toa do shop (met) — tinh o backend bang Haversine,
                  luu lai de sau nay doi chieu duoc, khong phai tinh lai.
   `NgoaiVung`  : 1 = xa hon ban kinh cho phep (van luu, chi danh dau).
   `DonID`/`PhieuBHID`: neu lan ghe do lay duoc don / xuat luon phieu -> gan vao day de biet lan ghe
                  nao ra doanh so.
   ================================================================================================ */
IF OBJECT_ID('GheTham', 'U') IS NULL
BEGIN
  CREATE TABLE GheTham (
    GheThamID    INT IDENTITY(1,1) PRIMARY KEY,
    ShopID       INT           NOT NULL,
    NhanVienID   INT           NOT NULL,
    LichID       INT           NULL,              -- gan voi ke hoach ngay do (neu co)
    LoaiTiepXuc  NVARCHAR(20)  NOT NULL DEFAULT N'GheTham',
    ThoiGianVao  DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    ThoiGianRa   DATETIME2     NULL,
    Latitude     DECIMAL(10,7) NULL,
    Longitude    DECIMAL(10,7) NULL,
    KhoangCachM  INT           NULL,
    NgoaiVung    BIT           NOT NULL DEFAULT 0,
    KetQua       NVARCHAR(30)  NULL,              -- 'Có đơn' | 'Không đơn' | 'Đóng cửa' | 'Chăm sóc'
    Anh          NVARCHAR(500) NULL,
    GhiChu       NVARCHAR(MAX) NULL,
    DonID        INT           NULL,
    PhieuBHID    INT           NULL,
    NguoiTaoID   INT           NULL,
    CreatedAt    DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_GheTham_Shop  FOREIGN KEY (ShopID)     REFERENCES ShopBanLe(ShopID),
    CONSTRAINT FK_GheTham_NV    FOREIGN KEY (NhanVienID) REFERENCES NhanVien(NhanVienID),
    CONSTRAINT FK_GheTham_Lich  FOREIGN KEY (LichID)     REFERENCES LichDiTuyen(LichID)
  );
  CREATE INDEX IX_GheTham_NV_TG  ON GheTham(NhanVienID, ThoiGianVao);
  CREATE INDEX IX_GheTham_Shop   ON GheTham(ShopID);
  PRINT '  + Bang GheTham';
END
ELSE PRINT '  = Bang GheTham da co';
GO

/* ================================================================================================
   5. GAN SHOP + NHAN VIEN KINH DOANH VAO PHIEU BAN HANG  (nen tang tinh doanh so)
   ⚠️ NhanVienID KHAC NguoiTaoID: nguoi NHAP phieu thuong la ke toan/thu kho, con doanh so phai ghi
      cho NHAN VIEN KINH DOANH mang don ve. Suy tu NguoiTaoID -> Users.NhanVienID la SAI trong da so
      truong hop, nen tach hai cot.
   ================================================================================================ */
IF COL_LENGTH('PhieuBanHang', 'ShopID') IS NULL
BEGIN
  ALTER TABLE PhieuBanHang ADD ShopID INT NULL;
  PRINT '  + PhieuBanHang.ShopID';
END
GO
IF COL_LENGTH('PhieuBanHang', 'NhanVienID') IS NULL
BEGIN
  ALTER TABLE PhieuBanHang ADD NhanVienID INT NULL;
  PRINT '  + PhieuBanHang.NhanVienID';
END
GO
IF OBJECT_ID('FK_PhieuBanHang_Shop', 'F') IS NULL AND COL_LENGTH('PhieuBanHang', 'ShopID') IS NOT NULL
    ALTER TABLE PhieuBanHang ADD CONSTRAINT FK_PhieuBanHang_Shop FOREIGN KEY (ShopID) REFERENCES ShopBanLe(ShopID);
GO
IF OBJECT_ID('FK_PhieuBanHang_NVKD', 'F') IS NULL AND COL_LENGTH('PhieuBanHang', 'NhanVienID') IS NOT NULL
    ALTER TABLE PhieuBanHang ADD CONSTRAINT FK_PhieuBanHang_NVKD FOREIGN KEY (NhanVienID) REFERENCES NhanVien(NhanVienID);
GO

/* ================================================================================================
   6. VIEW DOANH SO NHAN VIEN  (theo PHIEU BAN HANG chua huy)
   Tra ve tung phieu kem Nam/Thang/Quy de man hinh chi viec GROUP BY - khong nhan dinh san muc thoi
   gian nao, tranh phai sua view moi lan doi cach xem.
   ================================================================================================ */
GO
CREATE OR ALTER VIEW vw_DoanhSoNVKD AS
SELECT p.PhieuBHID, p.SoPhieu, p.NgayBan,
       YEAR(p.NgayBan)                AS Nam,
       MONTH(p.NgayBan)               AS Thang,
       DATEPART(QUARTER, p.NgayBan)   AS Quy,
       p.NhanVienID, nv.HoTen AS TenNhanVien, nv.MaNhanVien,
       p.ShopID, s.MaShop, s.TenShop,
       ISNULL(s.NhaPhanPhoiID, p.KhachHangID) AS KhachHangID,
       kh.TenKhachHang,
       p.TenKhach, p.TongTienHang, p.TienCKNPP, p.TienTruocVAT, p.TienVAT, p.TongThanhToan, p.TongSLCai
FROM PhieuBanHang p
LEFT JOIN NhanVien  nv ON nv.NhanVienID  = p.NhanVienID
LEFT JOIN ShopBanLe s  ON s.ShopID       = p.ShopID
LEFT JOIN KhachHang kh ON kh.KhachHangID = ISNULL(s.NhaPhanPhoiID, p.KhachHangID)
WHERE p.TrangThai <> N'Đã hủy';
GO
PRINT '  + View vw_DoanhSoNVKD';

/* ================================================================================================
   7. DANG KY PHAN HE + PHAN QUYEN
   ================================================================================================ */
MERGE Modules AS t
USING (VALUES (N'DMS', N'Đi tuyến thị trường', 13)) AS s (ModuleCode, TenModule, ThuTu)
ON t.ModuleCode = s.ModuleCode
WHEN NOT MATCHED THEN INSERT (ModuleCode, TenModule, ThuTu) VALUES (s.ModuleCode, s.TenModule, s.ThuTu);
GO

/* Seed quyen = 0 cho moi nhom (Admin bo qua vi isAdmin luon duoc phep) - giong migration_v672. */
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
FROM Groups g CROSS JOIN Modules m
WHERE m.ModuleCode = N'DMS' AND g.IsAdmin = 0
  AND NOT EXISTS (SELECT 1 FROM Permissions p WHERE p.GroupID = g.GroupID AND p.ModuleID = m.ModuleID);
GO

/* Ma chuc nang PHAI trung `key` trong getTabs() cua frontend/js/module.dms.js */
MERGE ChucNang AS t
USING (VALUES
    ('DMS', 'shop',     N'Shop bán lẻ',        1),
    ('DMS', 'tuyen',    N'Tuyến & lịch đi',    2),
    ('DMS', 'ghetham',  N'Ghé thăm / check-in', 3),
    ('DMS', 'lotrinh',  N'Lộ trình nhân viên', 4),
    ('DMS', 'doanhso',  N'Doanh số nhân viên', 5)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
     VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
GO

/* ================================================================================================
   8. CAU HINH
   ================================================================================================ */
MERGE CauHinhHeThong AS t
USING (VALUES
    -- Ban kinh coi la "dung tai shop" khi check-in (met). Ngoai ban kinh van luu, chi danh dau do.
    ('DMS_BAN_KINH_CHECKIN_M', N'200'),
    -- 1 = bat buoc co anh moi luu duoc lan ghe tham (loai 'GheTham'); goi dien/Zalo khong bat.
    ('DMS_BAT_BUOC_ANH', N'1')
) AS s (ConfigKey, ConfigValue)
  ON t.ConfigKey = s.ConfigKey
WHEN NOT MATCHED THEN INSERT (ConfigKey, ConfigValue) VALUES (s.ConfigKey, s.ConfigValue);
GO

PRINT '';
PRINT '=== migration_v686 XONG ===';
PRINT '1) Quan ly User -> Ma tran phan quyen -> bat quyen module DMS cho nhom kinh doanh.';
PRINT '2) Tai khoan nhan vien di tuyen PHAI duoc gan NhanVienID (Quan ly User -> Sua tai khoan),';
PRINT '   khong co thi khong biet ghi ghe tham/doanh so cho ai.';
PRINT '3) Nhan vien mo app bang HTTPS (https://<may-chu>:3443) - http:// se khong xin duoc dinh vi.';
PRINT '4) Ban do dung Leaflet + OpenStreetMap: may nhan vien can vao duoc cdnjs.cloudflare.com';
PRINT '   va tile.openstreetmap.org. Chan thi phan ban do trong, cac phan khac van chay.';
PRINT 'PHAI pm2 restart qlnoibo (them backend/routes/dms.js + sua server.js).';
GO


--------------------------------------------------------------------------------------------------
/* [ 88/178]  migration_v687.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [88/178] migration_v687.sql';
GO

/* ================================================================================================
   migration_v687.sql   (v7.24)
   NOI DMS VAO LUONG BAN HANG: nhan vien di tuyen LEN DON NGAY TAI SHOP

   VAN DE cua v7.23: da co shop / ghe tham / doanh so, nhung CHUA co duong lay don. Nhan vien ghe
   shop, khach dat hang -> phai goi ve van phong nho nguoi khac lap don, va don do KHONG mang dau vet
   "cua nhan vien nao, o shop nao" => cot doanh so o tab Doanh so mai mai bang 0.

   NAY:
     1. `DonKhachDatHang` co them `ShopID` + `NhanVienID` -> nhan vien lap don ngay tren dien thoai.
     2. Khi don len PHIEU BAN HANG, phieu KE THUA `ShopID`/`NhanVienID` tu don (routes/banhang.js)
        => doanh so nhan vien tu chay, khong phai nho ai go tay.
     3. `GheTham.DonID` (da co tu v686) duoc gan luon -> mo lan ghe la thay don lay duoc o do.

   ⚠️ KHONG dung `KhachHangID` cho shop: shop nam o bang rieng `ShopBanLe` (quyet dinh o v686).
      `TenKhach` cua don van ghi TEN SHOP vi cong no + phieu in dang gom theo ten (xem ghi chu trong
      backend/routes/danhmuc.js) — doi sang khoa so la pha ca phan he cong no dang chay.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('DonKhachDatHang', 'ShopID') IS NULL
BEGIN
  ALTER TABLE DonKhachDatHang ADD ShopID INT NULL;
  PRINT '  + DonKhachDatHang.ShopID';
END
ELSE PRINT '  = DonKhachDatHang.ShopID da co';
GO

IF COL_LENGTH('DonKhachDatHang', 'NhanVienID') IS NULL
BEGIN
  ALTER TABLE DonKhachDatHang ADD NhanVienID INT NULL;
  PRINT '  + DonKhachDatHang.NhanVienID';
END
ELSE PRINT '  = DonKhachDatHang.NhanVienID da co';
GO

IF OBJECT_ID('FK_DonKhach_Shop', 'F') IS NULL AND OBJECT_ID('ShopBanLe', 'U') IS NOT NULL
    ALTER TABLE DonKhachDatHang ADD CONSTRAINT FK_DonKhach_Shop FOREIGN KEY (ShopID) REFERENCES ShopBanLe(ShopID);
GO
IF OBJECT_ID('FK_DonKhach_NVKD', 'F') IS NULL
    ALTER TABLE DonKhachDatHang ADD CONSTRAINT FK_DonKhach_NVKD FOREIGN KEY (NhanVienID) REFERENCES NhanVien(NhanVienID);
GO

/* Index cho man hinh "don cua toi" tren dien thoai (loc theo nhan vien + ngay). */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_DonKhach_NVKD' AND object_id = OBJECT_ID('DonKhachDatHang'))
    CREATE INDEX IX_DonKhach_NVKD ON DonKhachDatHang(NhanVienID, ThoiGian);
GO

PRINT '';
PRINT '=== migration_v687 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua backend/routes/dms.js + banhang.js).';
PRINT 'Luong day du: Ghe tham -> "Len don" (don gan Shop + Nhan vien)';
PRINT '           -> Ban hang: "Chuyen sang phieu ban hang" (phieu KE THUA Shop + Nhan vien)';
PRINT '           -> DMS: tab Doanh so tu co so.';
GO


--------------------------------------------------------------------------------------------------
/* [ 89/178]  migration_v688.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [89/178] migration_v688.sql';
GO

/* ================================================================================================
   migration_v688.sql   (v7.28)
   GIU DAU VET SHOP TREN CHUNG TU  ->  cho phep XOA shop ma khong mat du lieu ke toan

   VAN DE: shop ngung ban roi thi muon xoa khoi danh muc cho gon, nhung phieu ban hang cu dang tro
   vao no (`PhieuBanHang.ShopID`). Ban v7.27 chan xoa han vi so mat dau vet.
   Thuc te: chung tu ke toan KHONG phu thuoc shop — khach hang cua phieu la NHA PHAN PHOI
   (`KhachHangID` + `TenKhach`), doanh so ghi cho NHAN VIEN (`NhanVienID`). Shop chi la DIEM GIAO.
   Nen chi can GIU LAI TEN SHOP dang chu (snapshot) la xoa duoc shop ma bao cao cu van doc duoc
   "lo hang do giao tai shop nao".

   Day dung nguyen tac SNAPSHOT da dung cho `PhieuBanHang.TenKhach` (luu ten luc ban, doi ten khach
   ve sau khong lam sai phieu cu). Ap dung tiep cho ten shop.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('PhieuBanHang', 'TenShop') IS NULL
BEGIN
  ALTER TABLE PhieuBanHang ADD TenShop NVARCHAR(180) NULL;
  PRINT '  + PhieuBanHang.TenShop (snapshot ten shop luc ban)';
END
ELSE PRINT '  = PhieuBanHang.TenShop da co';
GO

/* Backfill cho cac phieu DA co ShopID nhung chua co snapshot (phieu lap truoc ban nay). */
IF COL_LENGTH('PhieuBanHang', 'TenShop') IS NOT NULL AND OBJECT_ID('ShopBanLe', 'U') IS NOT NULL
BEGIN
  UPDATE p SET p.TenShop = s.MaShop + N' · ' + s.TenShop
  FROM PhieuBanHang p JOIN ShopBanLe s ON s.ShopID = p.ShopID
  WHERE p.TenShop IS NULL;
  PRINT '  + Da dien TenShop cho ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' phieu ban hang cu.';
END
GO

/* Don khach dat cung nen giu ten shop (bao cao don theo shop sau khi shop bi xoa). */
IF COL_LENGTH('DonKhachDatHang', 'TenShop') IS NULL
BEGIN
  ALTER TABLE DonKhachDatHang ADD TenShop NVARCHAR(180) NULL;
  PRINT '  + DonKhachDatHang.TenShop';
END
ELSE PRINT '  = DonKhachDatHang.TenShop da co';
GO

IF COL_LENGTH('DonKhachDatHang', 'TenShop') IS NOT NULL AND OBJECT_ID('ShopBanLe', 'U') IS NOT NULL
BEGIN
  UPDATE o SET o.TenShop = s.MaShop + N' · ' + s.TenShop
  FROM DonKhachDatHang o JOIN ShopBanLe s ON s.ShopID = o.ShopID
  WHERE o.TenShop IS NULL;
  PRINT '  + Da dien TenShop cho ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' don khach cu.';
END
GO

PRINT '';
PRINT '=== migration_v688 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua backend/routes/banhang.js + dms.js).';
PRINT 'Tu day: xoa shop (trang thai Ngung) se GO lien ket khoi phieu/don nhung GIU nguyen so tien,';
PRINT '        khach hang (nha phan phoi), nhan vien va TEN SHOP da luu -> ke toan khong mat gi.';
GO


--------------------------------------------------------------------------------------------------
/* [ 90/178]  migration_v689.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [90/178] migration_v689.sql';
GO

/* ================================================================================================
   migration_v689.sql   (v7.45)
   THONG TIN XUAT HOA DON cua KHACH HANG  ->  de hoa don GTGT tu dien duoc, khong go tay

   VAN DE: bang `KhachHang` chi co TenKhachHang / DiaChi / SDT / Email / GhiChu. Khong co cho nao
   khai TEN PHAP NHAN va MA SO THUE, ma hoa don GTGT thi bat buoc phai co hai thu do.
   Thuc te ke toan da go MST vao O EMAIL ("MST: 0123456789") vi khong con cho nao khac -> xuat hoa
   don ra thi cot Email chua chuoi "MST: ..." con cot Ma so thue thi trong. Sai o hai cot mot luc.

   Ten tren danh muc va ten tren hoa don THUONG KHAC NHAU va deu can giu:
     · TenKhachHang = ten GOI HANG NGAY ("NPP Vinh Phuc - A Chung") — la KHOA GOM CONG NO
       (congno.js GROUP BY LTRIM(RTRIM(TenKhach))), doi la lech cong no -> KHONG duoc dung cho hoa don.
     · TenHoaDon    = ten PHAP NHAN tren hoa don ("Cong ty TNHH Thuong mai ABC").
   Vi vay them cot rieng thay vi sua cot cu.

   Dia chi cung tach: DiaChi la dia chi GIAO HANG, DiaChiHoaDon la dia chi tren giay to.
   EmailHoaDon: cho email nhan hoa don dien tu (thuong la mail ke toan, khac mail lien lac).

   TAT CA DEU NULL: chua khai thi hoa don tu lui ve dung du lieu cu (TenKhach cua phieu / DiaChi),
   khong bat ai phai nhap lai gi de he thong chay tiep.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('KhachHang', 'TenHoaDon') IS NULL
BEGIN
  ALTER TABLE KhachHang ADD TenHoaDon NVARCHAR(255) NULL;
  PRINT '  + KhachHang.TenHoaDon (ten phap nhan de viet hoa don)';
END
ELSE PRINT '  = KhachHang.TenHoaDon da co';
GO

IF COL_LENGTH('KhachHang', 'MaSoThue') IS NULL
BEGIN
  ALTER TABLE KhachHang ADD MaSoThue NVARCHAR(30) NULL;
  PRINT '  + KhachHang.MaSoThue';
END
ELSE PRINT '  = KhachHang.MaSoThue da co';
GO

IF COL_LENGTH('KhachHang', 'DiaChiHoaDon') IS NULL
BEGIN
  ALTER TABLE KhachHang ADD DiaChiHoaDon NVARCHAR(255) NULL;
  PRINT '  + KhachHang.DiaChiHoaDon';
END
ELSE PRINT '  = KhachHang.DiaChiHoaDon da co';
GO

IF COL_LENGTH('KhachHang', 'EmailHoaDon') IS NULL
BEGIN
  ALTER TABLE KhachHang ADD EmailHoaDon NVARCHAR(150) NULL;
  PRINT '  + KhachHang.EmailHoaDon (mail nhan hoa don dien tu)';
END
ELSE PRINT '  = KhachHang.EmailHoaDon da co';
GO

/* ------------------------------------------------------------------------------------------------
   DON DU LIEU CU: keo MST da bi go lan vao o Email / Ghi chu ra dung cot MaSoThue.
   Chi nhan khi CO NHAN ro rang ("MST"/"Mã số thuế"/"Tax") HOAC ca o chi la 10 chu so — de khong
   nham so dien thoai (cung 10 so) thanh ma so thue.
   Neu o Email chi chua MST (khong phai email) thi XOA o Email luon, vi de lai la hoa don van dien
   sai cot mot lan nua.
   ------------------------------------------------------------------------------------------------ */
IF COL_LENGTH('KhachHang', 'MaSoThue') IS NOT NULL
BEGIN
  /* a) Email/GhiChu la DAY SO 10 chu so tron -> chinh la MST */
  UPDATE KhachHang SET MaSoThue = LTRIM(RTRIM(Email))
  WHERE MaSoThue IS NULL AND LTRIM(RTRIM(ISNULL(Email, ''))) LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]';
  PRINT '  + MST lay tu o Email (day so tron): ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' khach';

  UPDATE KhachHang SET MaSoThue = LTRIM(RTRIM(GhiChu))
  WHERE MaSoThue IS NULL AND LTRIM(RTRIM(ISNULL(GhiChu, ''))) LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]';
  PRINT '  + MST lay tu o Ghi chu (day so tron): ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' khach';

  /* b) Co nhan "MST" -> cat 10 chu so ngay sau dau ':' (dang "MST: 0123456789") */
  UPDATE KhachHang
     SET MaSoThue = SUBSTRING(Email, PATINDEX('%[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]%', Email), 10)
   WHERE MaSoThue IS NULL AND Email LIKE '%MST%'
     AND PATINDEX('%[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]%', Email) > 0
     /* 11 chu so lien nhau = go sai/thua -> BO QUA, de ke toan go tay. Cat 10 so dau se ra mot MST
        sai ma trong "hop le", khong ai phat hien. */
     AND PATINDEX('%[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]%', Email) = 0;
  PRINT '  + MST tach tu o Email co nhan "MST": ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' khach';

  UPDATE KhachHang
     SET MaSoThue = SUBSTRING(GhiChu, PATINDEX('%[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]%', GhiChu), 10)
   WHERE MaSoThue IS NULL AND GhiChu LIKE '%MST%'
     AND PATINDEX('%[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]%', GhiChu) > 0
     AND PATINDEX('%[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]%', GhiChu) = 0;
  PRINT '  + MST tach tu o Ghi chu co nhan "MST": ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' khach';

  /* c) O Email khong phai email (khong co '@') va da lay duoc MST -> xoa cho khoi dien sai cot */
  UPDATE KhachHang SET Email = NULL
   WHERE MaSoThue IS NOT NULL AND Email IS NOT NULL AND CHARINDEX('@', Email) = 0;
  PRINT '  + Da don o Email khong phai email: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' khach';
END
GO

PRINT '';
PRINT '=== migration_v689 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua backend/routes/danhmuc.js + banhang.js).';
PRINT 'Vao Danh muc -> Khach hang khai: Ten viet hoa don / Ma so thue / Dia chi hoa don / Email hoa don.';
PRINT 'De trong o nao thi hoa don tu lay du lieu cu: ten khach cua phieu, dia chi cua phieu.';
GO


--------------------------------------------------------------------------------------------------
/* [ 91/178]  migration_v690.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [91/178] migration_v690.sql';
GO

/* ================================================================================================
   migration_v690.sql   (v7.46)
   TEN VIET HOA DON cua MA HANG  ->  hoa don GTGT ghi ten theo giay to, khong ghi ten noi bo

   VAN DE: `TheKhoHangHoa.TenHang` la ten NOI BO ("Bộ dài tay bé gái BD26C0501") — go de nhan hang,
   co ca ma hang trong ten, co khi kem chu viet tat. Ten tren hoa don GTGT thi phai la ten thuong mai
   sach se ("Bộ quần áo trẻ em"). Truoc day hoa don do nguyen TenHang sang cot S.
   Doi TenHang cho dep hon la khong duoc: no hien khap the kho, phieu nhap, phieu ban, catalogue,
   bao gia — va nguoi trong xuong tim hang theo dung cai ten do.

   => Them cot RIENG. De trong thi hoa don TU LUI VE TenHang (khong bat khai lai hang nghin ma hang).
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('TheKhoHangHoa', 'TenHoaDon') IS NULL
BEGIN
  ALTER TABLE TheKhoHangHoa ADD TenHoaDon NVARCHAR(255) NULL;
  PRINT '  + TheKhoHangHoa.TenHoaDon (ten hang ghi tren hoa don GTGT)';
END
ELSE PRINT '  = TheKhoHangHoa.TenHoaDon da co';
GO

PRINT '';
PRINT '=== migration_v690 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua khohang.js / danhmuc.js / banhang.js / maHangCapNhat.js).';
PRINT 'Khai o "Ten viet hoa don" khi tao ma hang, hoac sua sau o Danh muc -> Hang hoa (ma hang).';
PRINT 'De trong = hoa don lay TenHang nhu cu.';
GO


--------------------------------------------------------------------------------------------------
/* [ 92/178]  migration_v691.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [92/178] migration_v691.sql';
GO

/* ================================================================================================
   migration_v691.sql   (v7.53)
   CONG NO NHA GIA CONG / IN THEU

   Phan he Cong no truoc day chi co KHACH HANG va NHA CUNG CAP. Nha gia cong / in theu thi da co
   PHIEU CHI (PhieuChi.LoaiDoiTuong = N'NhaGiaCong' + NhaGiaCongID, co tu dau) — tuc TIEN CHI da ghi
   duoc, nhung khong co man nao doi chieu "phai tra bao nhieu, da tra bao nhieu, con no bao nhieu".

   Ben "PHAI TRA" KHONG can bang moi: lay tu chinh so lieu Bang luong gia cong/in theu
   (SoLuongNhan x don gia hang muc — xem utils/luongGiaCongInThe.js). Migration nay chi mo them:

   1) CongNoDieuChinh.NhaGiaCongID — dieu chinh cong no cho nha gia cong (bang nay von chi co
      KhachHangID/NCC_ID). Khong co cot nay thi khong ghi duoc dong dieu chinh nao cho nha gia cong.
   2) Chuc nang 'congnogiacong' cua module CONGNO — de phan quyen theo tab nhu cac tab khac.
      KHONG cap quyen tu dong cho ai: admin vao Phan quyen tich cho nguoi can dung.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('CongNoDieuChinh', 'NhaGiaCongID') IS NULL
BEGIN
  ALTER TABLE CongNoDieuChinh ADD NhaGiaCongID INT NULL;
  PRINT '  + CongNoDieuChinh.NhaGiaCongID';
END
ELSE PRINT '  = CongNoDieuChinh.NhaGiaCongID da co';
GO

/* Khoa ngoai tach rieng: cot vua them o batch tren, cung batch se bao "invalid column". */
IF COL_LENGTH('CongNoDieuChinh', 'NhaGiaCongID') IS NOT NULL
   AND OBJECT_ID('NhaGiaCong', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_CongNoDieuChinh_NhaGiaCong')
BEGIN
  ALTER TABLE CongNoDieuChinh
    ADD CONSTRAINT FK_CongNoDieuChinh_NhaGiaCong FOREIGN KEY (NhaGiaCongID)
        REFERENCES NhaGiaCong(NhaGiaCongID);
  PRINT '  + FK_CongNoDieuChinh_NhaGiaCong';
END
ELSE PRINT '  = FK_CongNoDieuChinh_NhaGiaCong da co / bo qua';
GO

/* Chuc nang cho tab moi. Bang ChucNang co the chua ton tai o ban rat cu -> bo qua an toan. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
  IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'CONGNO' AND MaChucNang = N'congnogiacong')
  BEGIN
    /* ThuTu: dat sau congnoncc. Lay MAX + 1 de khong dung so cung (danh sach tab co the da doi). */
    DECLARE @tt INT = (SELECT ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = N'CONGNO');
    INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (N'CONGNO', N'congnogiacong', N'Công nợ nhà gia công / in thêu', @tt);
    PRINT '  + ChucNang CONGNO/congnogiacong';
  END
  ELSE PRINT '  = ChucNang CONGNO/congnogiacong da co';
END
ELSE PRINT '  = Chua co bang ChucNang, bo qua phan quyen theo chuc nang';
GO

PRINT '';
PRINT '=== migration_v691 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/congno.js + routes/payroll.js + utils moi).';
PRINT 'Vao Phan quyen -> CONGNO -> tich "Cong no nha gia cong / in theu" cho nguoi can dung,';
PRINT 'roi Ctrl+F5. Tien PHAI TRA lay tu Bang luong gia cong/in theu (SL NHAN x don gia hang muc),';
PRINT 'tien DA TRA lay tu Phieu chi co Loai doi tuong = Nha gia cong.';
GO


--------------------------------------------------------------------------------------------------
/* [ 93/178]  migration_v692.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [93/178] migration_v692.sql';
GO

/* ================================================================================================
   migration_v692.sql   (v7.56)
   KHO NHAP: GHI NHIEU DOT, CONG DON  —  chi ap dung cho cac lan ghi TU BAN NAY TRO DI

   VAN DE: `effectiveTienDoIds()` voi cong doan KHAC 'CAT' chi lay LAN GHI GAN NHAT (+ nhom cua no).
   Nen o cong doan Kho nhap, ghi lan 2 la THAY THE lan 1 — khong cong don duoc. Thuc te hang khong
   hoan thien mot luc: nhap 100 hom nay, mai nhap tiep 50 thi tong phai la 150, nay ra 50.

   ⚠️ VI SAO KHONG DOI THANG SANG CONG DON CHO CA DU LIEU CU (nguoi dung da chon):
   Truoc ban nay, ghi lai lan 2 duoc HIEU la "ghi lai de SUA" (vi he thong chi tinh lan cuoi). Neu
   doi thang sang cong don thi moi lenh cu tung ghi lai se BI CONG GAP LEN — "SL hoan thanh", gia
   thanh, bao cao nang suat cua lenh do doi so ma khong ai biet.
   => Them CO `CongDonKN`. Cac lan ghi TU BAN NAY duoc danh dau = 1 va CONG DON voi nhau; cac lan
      ghi CU (co = NULL) van chi tinh LAN GAN NHAT nhu truoc.

   QUY TAC DOC (xem effectiveTienDoIds trong routes/qlsx.js):
       ids = [lan ghi CU gan nhat, neu co]  +  [TAT CA cac lan ghi co CongDonKN = 1]
   Nho vay:
     · Lenh cu co 2 lan ghi cu (tung ghi lai de sua) -> van chi tinh lan cuoi -> SO KHONG DOI.
     · Lenh dang nhap do: 1 lan cu + 2 dot moi -> cong ca 3 (so cu duoc giu lam diem bat dau).
     · Lenh moi hoan toan -> cong tat ca cac dot.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('TienDoSanXuat', 'CongDonKN') IS NULL
BEGIN
  ALTER TABLE TienDoSanXuat ADD CongDonKN BIT NULL;
  PRINT '  + TienDoSanXuat.CongDonKN (danh dau lan ghi Kho nhap thuoc che do CONG DON)';
END
ELSE PRINT '  = TienDoSanXuat.CongDonKN da co';
GO

/* CO TINH KHONG backfill cho du lieu cu: dat = 1 cho cac dong cu chinh la doi so cua nhung lenh da
   tung ghi lai de sua — dung cai ma nguoi dung yeu cau TRANH. De NULL = giu nguyen cach tinh cu. */

PRINT '';
PRINT '=== migration_v692 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/qlsx.js) + Ctrl+F5.';
PRINT 'Tu day: cong doan Kho nhap ghi duoc NHIEU DOT, cac dot CONG DON.';
PRINT 'Form Kho nhap hien: SL tu Cat / da nhap luy ke / con lai, va khoi "Kho nhap da ghi" sua-xoa tung dot.';
PRINT 'Muon soi cac lenh cu co tu 2 lan ghi Kho nhap: node utils/soi_kho_nhap_nhieu_dot.js';
GO


--------------------------------------------------------------------------------------------------
/* [ 94/178]  migration_v693.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [94/178] migration_v693.sql';
GO

/* ================================================================================================
   migration_v693.sql   (v7.59)
   HANG MAU / CHO KHACH MUON  —  danh dau tren PHIEU BAN HANG, khong dung toi luong tien

   YEU CAU: "hang gui mau cho khach muon van lam phieu ban hang tinh vao cong no, khi khach tra thi
   lam phieu nhap lai. Lam the nao de biet mau do da gui cho khach do roi ma VAN DUNG LUONG PHIEU
   BAN HANG BINH THUONG?"

   CACH LAM — CHI THEM CO, KHONG SUA GI DANG CHAY:
     · Phieu ban hang van TRU TON va van vao CONG NO y het truoc (khong dong vao phep tinh nao).
     · Them mot CO tren DAU PHIEU: `LaHangMau`. 1 = lan giao nay la GUI MAU / CHO MUON.
     · Khi khach tra: dung PHIEU NHAP LAI (da co san) — hoan ton + TRU cong no dung so da ghi no,
       gan thang vao dong phieu ban goc qua `PhieuNhapLaiChiTiet.PhieuBHChiTietID`.

   ⚠️ VI SAO KHONG DUNG "PHIEU NHAP KHO" DE NHAN MAU TRA VE (cach dang lam):
   `PhieuNhapKhoHang` chi co hai loai nguon: 'NhaCungCap' (sinh cong no PHAI TRA cho NCC) va
   'SanXuat'. KHONG duong nao cham vao cong no KHACH HANG. Nhan mau tra ve bang phieu nhap kho thi
   hang ve kho nhung TIEN MAU TREO VINH VIEN o so cong no khach — va neu lo chon mot NCC thi con de
   them mot khoan phai tra khong co that. Phieu nhap lai moi la chung tu dung.

   KHONG can bang moi: "con o khach bao nhieu" tinh duoc tu du lieu san
       con o khach = SL dong phieu ban (LaHangMau = 1, phieu chua huy)
                    - SUM(SL cac dong phieu nhap lai tro ve dung dong do, phieu nhap lai chua huy)
   Cong thuc nay DA CO SAN trong `layDongDaBan()` (cot DaTraCai / ConTraCai) — tu ban nay no nam o
   utils/dongDaBanChoKhach.js de MOI man hinh doc CHUNG mot ban, khong the lech nhau.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

/* ---------------- 1. Co tren dau phieu ban hang ---------------- */
IF COL_LENGTH('PhieuBanHang', 'LaHangMau') IS NULL
BEGIN
  ALTER TABLE PhieuBanHang ADD LaHangMau BIT NULL;
  PRINT '  + PhieuBanHang.LaHangMau (1 = gui mau / cho khach muon; NULL hoac 0 = ban binh thuong)';
END
ELSE PRINT '  = PhieuBanHang.LaHangMau da co';
GO

/* KHONG backfill: khong co cach nao suy ra phieu cu nao la gui mau. Phieu cu = ban binh thuong
   (dung voi so sach hien tai). Muon danh dau nguoc mot phieu cu thi vao Sua phieu, tich o do. */

/* Loc "cac phieu gui mau" chay theo khach + ngay -> co chi muc cho nhe. Chi muc LOC (filtered index)
   nen chi phi gan nhu 0 khi phan lon phieu la ban binh thuong. */
IF COL_LENGTH('PhieuBanHang', 'LaHangMau') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_PhieuBanHang_HangMau' AND object_id = OBJECT_ID('PhieuBanHang'))
BEGIN
  CREATE INDEX IX_PhieuBanHang_HangMau ON PhieuBanHang(TenKhach, NgayBan) WHERE LaHangMau = 1;
  PRINT '  + Chi muc IX_PhieuBanHang_HangMau (loc: chi cac phieu gui mau)';
END
ELSE PRINT '  = Chi muc IX_PhieuBanHang_HangMau da co';
GO

/* ---------------- 2. Chuc nang cho tab so theo doi ----------------
   Key PHAI trung key tab o frontend getTabs() (module.khohang.js) — effectivePerm tra theo
   'KHOHANG:' + activeTab. Dat sai key = tab luon bi coi la khong co quyen. */
MERGE ChucNang AS t
USING (VALUES
    ('KHOHANG','hangmau', N'Hàng mẫu ở khách', 8)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
  INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
PRINT '  + ChucNang KHOHANG/hangmau';
GO

PRINT '';
PRINT '=== migration_v693 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo + Ctrl+F5.';
PRINT 'PHAI cap quyen: Quan ly User -> Ma tran phan quyen -> KHOHANG / "Hàng mẫu ở khách".';
PRINT '';
PRINT 'Tu day:';
PRINT '  · Form phieu ban hang co o tich "Gui mau / cho khach muon" (dau phieu). Luong tien KHONG doi.';
PRINT '  · Chon khach o form ban hang -> tu nhac khach do dang giu mau gi, tu bao gio, con bao nhieu.';
PRINT '  · Tab moi "Hàng mẫu ở khách": SL gui / da tra / con o khach / so ngay da muon + xuat Excel.';
PRINT '  · Popup The kho cua ma hang: ma do dang co mau o nhung khach nao.';
PRINT '  · So chi tiet cong no khach: dong phieu gui mau duoc danh dau rieng.';
PRINT '  · Khach TRA MAU: lam PHIEU NHAP LAI (KHONG phai phieu nhap kho) -> hoan ton + TRU cong no.';
GO


--------------------------------------------------------------------------------------------------
/* [ 95/178]  migration_v694.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [95/178] migration_v694.sql';
GO

/* ================================================================================================
   migration_v694.sql   (v7.62)
   VAI MUA THEO MET — don gia tinh theo Kg hay theo Met, khai o DAU PHIEU nhap kho vai

   VAN DE: ca he thong chi co MOT cong thuc tien vai:  KGNhap * DonGiaNhap.
   Vai mua theo met (khai so met, bo trong KG) vi the ra tien 0 — o CA phieu nhap LAN cong no nha
   cung cap. Nghia la so no NCC dang THIEU dung phan vai mua theo met, khong phai chi sai hien thi.

   CACH LAM: them `PhieuNhapVai.DonViTinhGia`:
        NULL hoac N'Kg'  -> tien = KGNhap * DonGiaNhap   (nhu cu)
        N'Met'           -> tien = SoMet  * DonGiaNhap
   Bieu thuc nam o backend/utils/tienVaiNhap.js va duoc DUNG CHUNG boi congno.js (4 cho) va
   khovai.js (2 cho), nen sua mot noi la phieu va cong no cung doi — khong the lech nhau.

   ⚠️ CO Y KHONG BACKFILL. Nguoi dung da chot: "de nguyen, chi ap dung tu nay".
   Cot de NULL cho toan bo phieu cu => moi con so cong no cu GIU NGUYEN TUYET DOI. Neu sau nay muon
   tinh lai vai mua theo met da nhap tu truoc thi phai:
     1. Soi truoc de biet so tien se phat sinh them va thuoc nha cung cap nao;
     2. Doi cot cua dung nhung phieu do sang N'Met';
   => cong no NCC se TANG. Do la thay doi SO SACH, phai co nguoi doi chieu, khong duoc lam am tham
   trong mot cau UPDATE o day.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('PhieuNhapVai', 'DonViTinhGia') IS NULL
BEGIN
  ALTER TABLE PhieuNhapVai ADD DonViTinhGia NVARCHAR(10) NULL;
  PRINT '  + PhieuNhapVai.DonViTinhGia (NULL/N''Kg'' = tinh tien theo KG; N''Met'' = theo so met)';
END
ELSE PRINT '  = PhieuNhapVai.DonViTinhGia da co';
GO

/* Chan gia tri la: chi nhan dung 2 gia tri (hoac de trong). Rang buoc kiem tra nay re va bit han
   duong "go tay vao SSMS mot chuoi khac roi ca he thong tinh sai am tham". */
IF COL_LENGTH('PhieuNhapVai', 'DonViTinhGia') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PhieuNhapVai_DonViTinhGia')
BEGIN
  ALTER TABLE PhieuNhapVai WITH NOCHECK
    ADD CONSTRAINT CK_PhieuNhapVai_DonViTinhGia
    CHECK (DonViTinhGia IS NULL OR DonViTinhGia IN (N'Kg', N'Met'));
  PRINT '  + Rang buoc CK_PhieuNhapVai_DonViTinhGia (chi nhan Kg / Met / de trong)';
END
ELSE PRINT '  = Rang buoc CK_PhieuNhapVai_DonViTinhGia da co';
GO

PRINT '';
PRINT '=== migration_v694 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/khovai.js + congno.js + utils/tienVaiNhap.js) + Ctrl+F5.';
PRINT '';
PRINT 'Tu day:';
PRINT '  · Form Tao/Sua phieu nhap kho vai co o "Don gia tinh theo": Kg (mac dinh) hoac Met.';
PRINT '  · Chon Met -> tong tien phieu = SUM(So met x Don gia), va cong no NCC ghi DUNG so do.';
PRINT '  · Phieu CU (cot de trong) van tinh theo KG y nhu truoc — khong mot con so nao doi.';
PRINT '  · Soi cac cay dang ra tien 0 mot cach dang ngo:  node utils/soi_tien_vai_theo_met.js';
GO


--------------------------------------------------------------------------------------------------
/* [ 96/178]  migration_v695.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [96/178] migration_v695.sql';
GO

/* ================================================================================================
   migration_v695.sql   (v7.65)
   TAI LIEU MAY / DONG GOI  ->  them loai tai lieu "THONG KE CHI TIET"

   Bang ke cac CHI TIET (piece) cua san pham, lay tu file Excel cua khach:
        Piece Name | Material | Quantity | Pair | Opposite | Piece Image | Tong so luong
   · Nhieu ban co ten tren cung mot lenh SX — y het "Thong so ky thuat" (cot TenPhieu), va cung co
     ban MAU dung chung (LaMau = 1, DonHangID NULL).
   · `AnhDaiDien`: anh cua ma hang, MAC DINH lay theo lenh SX luc IN; cot nay chi luu khi nguoi dung
     TAI ANH KHAC de len (de trong = dung anh cua ma hang).
   · `AnhChiTiet` cua tung dong = duong dan file (/uploads/...). Anh trong cot "Piece Image" cua file
     Excel khach gui KHONG phai anh dan vao ma la HINH VE FREEFORM cua Excel; luc nhap file, he thong
     doi chung sang SVG roi GHI THANH FILE trong backend/uploads — xem utils/docHinhVeExcel.js.
     Vi vay cot nay chi la duong dan ngan, KHONG nhet ca anh vao CSDL.

   ⚠️ Dat NVARCHAR(500) cho AnhChiTiet chu khong phai NVARCHAR(50) nhu vai cot duong dan cu: ten file
   sinh tu ma hang + moc thoi gian de dai het 60-80 ky tu, cat ngan la mat anh am tham.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF OBJECT_ID('TaiLieuThongKeChiTiet') IS NULL
BEGIN
    CREATE TABLE TaiLieuThongKeChiTiet (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID    INT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        TenPhieu     NVARCHAR(150) NULL,          -- nhieu ban tren 1 lenh SX (vd: Ao / Quan / Dot 1)
        LaMau        BIT NOT NULL DEFAULT 0,      -- 1 = ban MAU dung chung (DonHangID = NULL)
        TenMau       NVARCHAR(150) NULL,
        MaHang       NVARCHAR(50) NULL,
        DienGiai     NVARCHAR(255) NULL,
        NgayCapNhat  DATE NULL,
        AnhDaiDien   NVARCHAR(500) NULL,          -- de trong = dung anh cua ma hang tren lenh SX
        GhiChu       NVARCHAR(MAX) NULL,
        NguoiLapID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_TLTKCT_DonHang ON TaiLieuThongKeChiTiet(DonHangID);
    PRINT '  + Da tao bang TaiLieuThongKeChiTiet';
END
ELSE PRINT '  = TaiLieuThongKeChiTiet da co, bo qua';
GO

IF OBJECT_ID('TaiLieuThongKeChiTietDong') IS NULL
BEGIN
    CREATE TABLE TaiLieuThongKeChiTietDong (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        TaiLieuID   INT NOT NULL FOREIGN KEY REFERENCES TaiLieuThongKeChiTiet(ID) ON DELETE CASCADE,
        ThuTu       INT NOT NULL DEFAULT 0,
        PieceName   NVARCHAR(255) NULL,           -- sua duoc cho de nhin, khong bat theo nguyen van file
        Material    NVARCHAR(100) NULL,
        Quantity    NVARCHAR(50)  NULL,           -- de chuoi: file khach co the ghi "1", "2 (x2)"...
        Pair        NVARCHAR(50)  NULL,
        Opposite    NVARCHAR(100) NULL,
        AnhChiTiet  NVARCHAR(500) NULL,           -- duong dan /uploads/... (SVG duong rap hoac anh)
        TongSoLuong NVARCHAR(50)  NULL,           -- CO NGUOI GO TAY, khong tinh tu cot nao khac
        GhiChu      NVARCHAR(500) NULL
    );
    CREATE INDEX IX_TLTKCTD_TaiLieu ON TaiLieuThongKeChiTietDong(TaiLieuID);
    PRINT '  + Da tao bang TaiLieuThongKeChiTietDong';
END
ELSE PRINT '  = TaiLieuThongKeChiTietDong da co, bo qua';
GO

PRINT '';
PRINT '=== migration_v695 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo + Ctrl+F5.';
PRINT '';
PRINT 'Tu day: Tai lieu may/Dong goi co them muc "Thong ke chi tiet".';
PRINT '  · Tai file Excel len: cot Piece Name / Material / Quantity / Pair / Opposite doc tu o;';
PRINT '    cot Piece Image la HINH VE cua Excel -> tu doi sang SVG va tai len thanh file.';
PRINT '  · Cot "Tong so luong" go tay, khong phu thuoc so nao khac.';
PRINT '  · Ban in co anh dai dien hang (lay theo ma hang cua lenh SX, tai anh khac de len duoc).';
GO


--------------------------------------------------------------------------------------------------
/* [ 97/178]  migration_v696.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [97/178] migration_v696.sql';
GO

/* ================================================================================================
   migration_v696.sql   (v7.81)
   KHACH HANG DONG THOI LA NHA CUNG CAP  ->  theo doi cong no CHUNG (2 chieu)

   Co doi tac vua MUA cua minh (ho no minh - phai thu) vua BAN cho minh (minh no ho - phai tra).
   Truoc day hai chieu nam o hai danh muc va hai so tach roi, khong nhin duoc tong the.

   CACH GHEP (Nguyen chot): KHAI TAY MOT LAN — trong Danh muc nha cung cap chon dung ten khach hang
   tuong ung. Khong tu khop theo ten: ten lech mot dau cach hay viet tat khac la khong nhan ra, ma
   trung ten ngau nhien thi GHEP NHAM TIEN cua hai doi tac khac nhau.

   ⚠️ CHI THEM MOT COT LIEN KET. Khong gop hai bang danh muc, khong dong bo ten, khong dong vao bat ky
   so lieu tien nao dang co: hai so cong no hien tai (khach / NCC) va ban in So ke toan giu NGUYEN.
   Bang cong no 2 chieu chi la mot cach XEM gop lai tu chinh hai nguon do.

   Idempotent — chay lai nhieu lan khong loi.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('NhaCungCap', 'KhachHangID') IS NULL
BEGIN
  ALTER TABLE NhaCungCap ADD KhachHangID INT NULL;
  PRINT '  + NhaCungCap.KhachHangID (de trong = nha cung cap thuan tuy)';
END
ELSE PRINT '  = NhaCungCap.KhachHangID da co';
GO

/* Khoa ngoai: khong cho tro toi mot khach hang khong ton tai. KHONG dat ON DELETE CASCADE — xoa mot
   khach hang khong duoc phep keo theo viec xoa nha cung cap (hai thuc the khac nhau). */
IF COL_LENGTH('NhaCungCap', 'KhachHangID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_NhaCungCap_KhachHang')
BEGIN
  ALTER TABLE NhaCungCap WITH NOCHECK
    ADD CONSTRAINT FK_NhaCungCap_KhachHang FOREIGN KEY (KhachHangID) REFERENCES KhachHang(KhachHangID);
  PRINT '  + Khoa ngoai FK_NhaCungCap_KhachHang';
END
ELSE PRINT '  = Khoa ngoai FK_NhaCungCap_KhachHang da co';
GO

/* MOT khach hang chi duoc ghep voi MOT nha cung cap. Ghep hai NCC vao cung mot khach la cong no
   2 chieu dem tien phai tra HAI LAN — chan ngay o CSDL, dung de phat hien luc doi chieu.
   Chi so loc (WHERE ... IS NOT NULL) nen cac NCC chua ghep van de trong thoai mai. */
IF COL_LENGTH('NhaCungCap', 'KhachHangID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_NhaCungCap_KhachHangID')
BEGIN
  IF EXISTS (SELECT KhachHangID FROM NhaCungCap WHERE KhachHangID IS NOT NULL
             GROUP BY KhachHangID HAVING COUNT(*) > 1)
  BEGIN
    PRINT '  !! CO KHACH HANG DANG BI GHEP VOI NHIEU HON MOT NHA CUNG CAP:';
    SELECT kh.KhachHangID, kh.TenKhachHang, COUNT(*) AS SoNCCDangGhep,
           STUFF((SELECT N', ' + n2.TenNCC FROM NhaCungCap n2
                  WHERE n2.KhachHangID = ncc.KhachHangID FOR XML PATH('')), 1, 2, '') AS DanhSachNCC
    FROM NhaCungCap ncc JOIN KhachHang kh ON kh.KhachHangID = ncc.KhachHangID
    WHERE ncc.KhachHangID IS NOT NULL
    GROUP BY ncc.KhachHangID, kh.KhachHangID, kh.TenKhachHang
    HAVING COUNT(*) > 1;
    PRINT '  -> Go bot cho chi con 1 NCC / 1 khach roi chay lai migration nay.';
  END
  ELSE
  BEGIN
    CREATE UNIQUE INDEX UQ_NhaCungCap_KhachHangID ON NhaCungCap(KhachHangID)
      WHERE KhachHangID IS NOT NULL;
    PRINT '  + Chi so duy nhat UQ_NhaCungCap_KhachHangID (1 khach <-> toi da 1 NCC)';
  END
END
ELSE PRINT '  = Chi so UQ_NhaCungCap_KhachHangID da co (hoac chua co cot)';
GO

PRINT '';
PRINT '=== migration_v696 XONG ===';
PRINT 'Khai ghep o: Danh muc -> Nha cung cap -> o "Dong thoi la khach hang".';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/danhmuc.js + congno.js + utils/congNoDoiTac.js) + Ctrl+F5.';
PRINT '';

GO


--------------------------------------------------------------------------------------------------
/* [ 98/178]  migration_v697.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [98/178] migration_v697.sql';
GO

/* ================================================================================================
   migration_v697.sql   (v7.85)
   AN MA HANG KHOI DANH SACH THE KHO  ->  TheKhoHangHoa.AnTheKho

   Nguyen: "sua phieu bo dau tich tao the kho di la se khong co trong danh sach the kho. ma hang,
   ton kho van con nguyen chi la khong hien o ben the kho."

   BOI CANH. O tich "Tao the kho luon khi luu" tren phieu nhap kho (v6.96) TICH SAN. Bo tich chi lam
   backend KHONG tao dong mau — nhung MA HANG thi van duoc sinh (timHoacTaoMaHang chay truoc va
   khong phu thuoc o tich), nen ma do van nam trong danh sach The kho kem dong "⏳ chua tao the kho".
   Lo de nguyen dau tich khi lap phieu la co mot ma hang khong mong muon nam trong danh sach, ma
   khong co duong nao go ra ngoai viec xoa han ca ma.

   VI SAO PHAI THEM COT chu khong suy tu du lieu. Cach re hon la "ma nao khong con dong mau nao thi
   an" — khong can migration. Nhung Nguyen da chot: bo tich thi GIU NGUYEN du lieu, chi an di. Da
   giu nguyen dong mau thi khong con gi de suy ra ca => bat buoc phai co co rieng.
   Them nua, co rieng con phan biet duoc hai canh khac han nhau:
       AnTheKho = 1     -> nguoi dung CHU DONG khong muon lap the kho cho ma nay
       AnTheKho = NULL  -> chua lap the kho (van hien, kem dong "⏳ chua tao the kho" de nhac)
   Suy tu du lieu thi hai canh nay nhap lam mot, va hang vua nhap kho ma chua kip lap the se BIEN MAT
   khoi danh sach — khong ai biet trong kho dang co hang do.

   ⚠️ CO NAY CHI DE HIEN THI O TAB "THE KHO / TON KHO".
   Ma hang, ton kho, ban hang, don khach GIU NGUYEN — GET /khohang/items van tra ve du moi ma (8 man
   hinh khac dung chung endpoint nay), viec loc bo nam o dung mot cho: ham ve bang cua tab The kho.
   Loc o backend la ban hang mat sach hang vua nhap.

   NULL = hien (mac dinh) -> du lieu dang co khong doi hanh vi.
   Idempotent — chay lai nhieu lan khong loi.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('TheKhoHangHoa', 'AnTheKho') IS NULL
BEGIN
  ALTER TABLE TheKhoHangHoa ADD AnTheKho BIT NULL;
  PRINT '  + TheKhoHangHoa.AnTheKho (NULL/0 = hien trong danh sach The kho, 1 = an)';
END
ELSE PRINT '  = TheKhoHangHoa.AnTheKho da co';
GO

PRINT '';
PRINT '=== migration_v697 XONG ===';
PRINT 'Cach dung: Kho hang hoa -> Phieu nhap kho -> Sua phieu -> BO tich "Tao the kho luon khi luu".';
PRINT 'Tich lai la hien tro lai. Ma hang / ton kho / ban hang KHONG doi.';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/nhapkho.js + khohang.js + utils/theKhoMau.js) + Ctrl+F5.';
PRINT '';

GO


--------------------------------------------------------------------------------------------------
/* [ 99/178]  migration_v698.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [99/178] migration_v698.sql';
GO

/* ================================================================================================
   migration_v698.sql   (v7.95)
   CHUYEN QUY NOI BO  ->  PhieuThu.LaChuyenQuy / PhieuChi.LaChuyenQuy

   Nguyen: "rut tien tu TK ngan hang ve tien mat thi sao. CK tu TKNH nay sang TKNH khac".

   BOI CANH. He thong KHONG co nghiep vu nay. Rut tien / CK giua 2 TKNH dang phai go HAI PHIEU ROI
   TAY khong biet gi ve nhau, hau qua:
     - muc A (Quy) thoi phong ca cot Thu va cot Chi bang tien chi doi cho trong noi bo;
     - muc C (Dong tien theo loai) roi vao "(chua phan loai)" vi khong co loai tai khoan nao dung;
     - `chiNgoai` cua bao cao lai/lo bi thoi -> nhin nhu co tien dang nam ngoai bao cao;
     - XOA NHAM MOT VE la lech quy VINH VIEN, khong con duong nao truy ra.

   ⚠️ VI SAO PHAI LA COT CO RIENG, KHONG DUNG `HinhThuc` LAM DAU NHAN BIET.
   Chuyen thang (v6.54) nhan biet bang HinhThuc = N'Chuyển thẳng' duoc, vi tien do KHONG qua quy nao
   ca -> khong can dinh tuyen. Chuyen quy thi NGUOC LAI: tien co that trong quy, chi la doi cho.
       ve CHI phai giu HinhThuc = N'Chuyển khoản' + TaiKhoanNHID  -> tru dung tai khoan ngan hang
       ve THU phai giu HinhThuc = N'Tiền mặt'                     -> cong dung ket tien mat
   Doi HinhThuc thanh N'Chuyển quỹ' la muc A mat duong dinh tuyen ve dung quy (xem `laTM` +
   `themQuy` trong routes/baocao.js): ca hai ve roi ra ngoai moi quy, so du hai quy deu sai.
   Nen dau nhan biet BAT BUOC la mot cot rieng.

   CACH GHEP CAP: dung LAI dung co che chuyen thang v6.54 — PhieuThu.PhieuChiKemID <->
   PhieuChi.PhieuThuKemID (migration_v675). Nho vay:
     - DELETE /phieuthu/:id  da xoa ca cap san (phieuChiKem() doc theo COT LIEN KET, khong theo
       HinhThuc) -> khong phai viet lai gi;
     - DELETE + PUT /phieuchi/:id da bi chan san (chanPhieuChiKem()) -> khong xoa/sua le mot ve duoc;
     - PUT /phieuthu/:id da bi chan san -> muon sua thi xoa ca cap roi lap lai.
   Chi con phan BAO CAO va FORM la moi.

   NULL/0 = phieu binh thuong -> du lieu dang co KHONG doi hanh vi.
   Idempotent — chay lai nhieu lan khong loi.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('PhieuThu', 'LaChuyenQuy') IS NULL
BEGIN
  ALTER TABLE PhieuThu ADD LaChuyenQuy BIT NULL;
  PRINT '  + PhieuThu.LaChuyenQuy (1 = ve THU cua mot lan chuyen quy noi bo)';
END
ELSE PRINT '  = PhieuThu.LaChuyenQuy da co';
GO

IF COL_LENGTH('PhieuChi', 'LaChuyenQuy') IS NULL
BEGIN
  ALTER TABLE PhieuChi ADD LaChuyenQuy BIT NULL;
  PRINT '  + PhieuChi.LaChuyenQuy (1 = ve CHI cua mot lan chuyen quy noi bo)';
END
ELSE PRINT '  = PhieuChi.LaChuyenQuy da co';
GO

/* Ca hai ve deu duoc danh dau, khong chi mot ve. Ly do: bao cao quet RIENG tung bang
   (routes/baocao.js muc A doc PhieuThu va PhieuChi bang hai cau khac nhau, muc C bang hai nhanh
   UNION khac nhau). Neu chi danh dau mot ve thi ben kia phai JOIN nguoc qua cot lien ket moi biet,
   ma cau muc A dang GROUP BY nen khong co cho JOIN — se lai bo sot dung mot ve. */

PRINT '';
PRINT '=== migration_v698 XONG ===';
PRINT 'Cach dung: Cong no -> Phieu thu -> nut "Chuyen quy noi bo": chon quy NGUON -> quy DICH -> so tien.';
PRINT 'He thong sinh 1 phieu chi (tru quy nguon) + 1 phieu thu (cong quy dich) buoc vao nhau.';
PRINT 'Sua: khong sua truc tiep — XOA phieu thu (phieu chi di kem tu mat) roi lap lai.';
PRINT 'Bao cao tai chinh: so du tung quy DOI THAT, nhung dong TONG ghi ro phan chuyen noi bo;';
PRINT '  muc C co dong rieng "Chuyen quy noi bo"; lai/lo khong tinh khoan nay vao chi ngoai bao cao.';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/congno.js + routes/baocao.js) + Ctrl+F5.';
PRINT '';

GO


--------------------------------------------------------------------------------------------------
/* [100/178]  migration_v699.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [100/178] migration_v699.sql';
GO

/* ================================================================================================
   migration_v699.sql   (v7.98)
   DINH LUONG VAI o CHI DINH VAI SX  ->  ChiDinhVaiSX.SoDoID / SoLop / PhanTramHaoHut

   Nguyen: "phan chi dinh vai san xuat them chuc nang tinh dinh luong vai gom: (chieu dai so do +
   0.03) x so lop x 2% hao hut. chieu dai so do lay tu cong doan ky thuat. so lop nhap tay."

   CONG THUC (da chot voi Nguyen):
       Met co ban = (DonHangChiTietSoDo.MetSoDoDai + 0.03) x SoLop
       Hao hut    = Met co ban x PhanTramHaoHut%
       TONG met   = Met co ban x (1 + PhanTramHaoHut/100)      <-- ghi vao ChiDinhVaiSX.SoMet
   0.03 la MET (3cm dau ban moi lop), khong phai cm. PhanTramHaoHut mac dinh 2.

   VI SAO PHAI LUU 3 COT NAY chu khong chi luu ket qua.
   Ket qua cuoi cung da co cho de: cot SoMet san co (nut "Ap dung" ghi thang vao do — mot nghiep vu
   mot luong so lieu, phieu xuat vai van doc dung 1 cho nhu cu). Nhung neu CHI luu SoMet thi:
     - khong ai kiem lai duoc con so 533.46 tu dau ra;
     - doi so lop / doi so do phai nho lai bang dau roi go lai tu con so 0;
     - khong phan biet duoc "533.46 do may tinh" voi "533.46 do nguoi go tay" (go tay VAN duoc phep —
       o SoMet la go tu do, dinh luong chi la cong cu tinh ho).
   Luu dau vao thi tinh lai duoc bat ky luc nao.

   SoDoID co FK toi DonHangChiTietSoDo(ID) — GIONG y TienDoSanXuat.SoDoID da co tu migration_v513,
   nen mo hinh tham chieu so do trong he thong chi co MOT kieu.
   ⚠️ Hau qua: xoa 1 dong so do dang co chi dinh tro vao se bi CHAN. Route DELETE /sodo/:id da duoc
   bo sung loi bao ro rang o v7.98 thay vi de SQL nem loi FK kho hieu.

   Tat ca NULL = chua dung dinh luong -> du lieu dang co KHONG doi hanh vi.
   Idempotent — chay lai nhieu lan khong loi.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('ChiDinhVaiSX', 'SoDoID') IS NULL
BEGIN
  ALTER TABLE ChiDinhVaiSX ADD SoDoID INT NULL
      FOREIGN KEY REFERENCES DonHangChiTietSoDo(ID);
  PRINT '  + ChiDinhVaiSX.SoDoID (so do lay chieu dai — NULL = chua dung dinh luong)';
END
ELSE PRINT '  = ChiDinhVaiSX.SoDoID da co';
GO

IF COL_LENGTH('ChiDinhVaiSX', 'SoLop') IS NULL
BEGIN
  ALTER TABLE ChiDinhVaiSX ADD SoLop DECIMAL(10,2) NULL;
  PRINT '  + ChiDinhVaiSX.SoLop (so lop trai vai — nhap tay)';
END
ELSE PRINT '  = ChiDinhVaiSX.SoLop da co';
GO

IF COL_LENGTH('ChiDinhVaiSX', 'PhanTramHaoHut') IS NULL
BEGIN
  ALTER TABLE ChiDinhVaiSX ADD PhanTramHaoHut DECIMAL(6,2) NULL;
  PRINT '  + ChiDinhVaiSX.PhanTramHaoHut (mac dinh form dien 2)';
END
ELSE PRINT '  = ChiDinhVaiSX.PhanTramHaoHut da co';
GO

/* ------------------------------------------------------------------------------------------------
   KIEU = 'Phu' (vai phu) — KHONG can ALTER.
   ChiDinhVaiSX.Kieu la NVARCHAR(10) NOT NULL DEFAULT N'Chinh' va KHONG co CHECK constraint, nen
   N'Phu' vua du cho. Phan phai sua nam o TANG CODE, khong o CSDL:
     1) routes/qlsx.js  PUT /chidinhvaisx  — ep nhi phan `it.kieu === 'Phối' ? 'Phối' : 'Chính'`
     2) routes/khovai.js GET (4 cot tong)  — WHERE Kieu = N'Chính' / N'Phối' bo sot 'Phụ'
     3) frontend module.qlsx.js            — <select class="cdv-kieu"> chi co 2 option
     4) frontend module.khovai.js          — co `coChiDinh` + dong hien thi chi cong 2 kieu
   Ca 4 cho da sua trong v7.98. Ghi lai o day de lan sau them kieu thu tu con biet phai sua dau.
   ------------------------------------------------------------------------------------------------ */

PRINT '';
PRINT '=== migration_v699 XONG ===';
PRINT 'Cach dung: Quan ly san xuat -> Chi dinh vai SX -> mo 1 lenh -> moi dong co dai "Dinh luong":';
PRINT '  chon So do (Ky thuat da khai) + go So lop + % hao hut -> bam "= Ap dung" de ghi vao cot met.';
PRINT 'Chieu dai so do khai o cong doan Ky thuat (Ghi tien do -> Ky thuat -> So do), cot "Met so do dai".';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/qlsx.js + routes/khovai.js) + Ctrl+F5.';
PRINT '';

GO


--------------------------------------------------------------------------------------------------
/* [101/178]  migration_v700.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [101/178] migration_v700.sql';
GO

/* ================================================================================================
   migration_v700.sql   (v8.00)
   NHOM CHAM CONG  ->  bang NhomChamCong + NhanVien.NhomChamCongID

   Nguyen: "Cai dat cham cong: them gop theo nhom. moi nhom cai gio ra gio vao khac nhau. cai dat
   gio xong ap dung cho tung nhom. moi nhom tu gan nhan vien vao."

   BOI CANH. Cau hinh cham cong hien la MOT BAN DUY NHAT toan cong ty: bang CauHinh, khoa
   'CHAM_CONG', gia tri la JSON (xem CC_DEFAULT trong routes/payroll.js). Xuong co nhieu ca gio khac
   nhau => ai lech ca thi SO CONG tinh sai, phai sua tay tung ngay.

   VI SAO BANG RIENG chu khong dung Bo phan (NhanVien.BoPhanID) san co.
   Nhom CA LAM khac Bo phan: mot bo phan co the chay 2 ca, hai bo phan co the chung 1 ca. Ngoai ra
   Bo phan dang duoc payroll dung cho viec khac (loc bp.TenBoPhan = N'Cat' de tinh nang suat cat) —
   nhoi them y nghia ca lam vao do la buoc hai viec khong lien quan phai doi cung nhau.
   Nguyen da chot: gan nhan vien RIENG theo nhom.

   THU TU UU TIEN khi tinh cong (gop trong getCfgChamCongTheoNhom, routes/payroll.js):

       CC_DEFAULT  <-  cau hinh CHUNG (CauHinh khoa 'CHAM_CONG')  <-  cau hinh NHOM

   Nhom chi can khai nhung gi KHAC (thuong la gioVao/gioRa); o nao de trong thi roi ve cau hinh
   chung. Nhan vien CHUA gan nhom -> dung y nguyen cau hinh chung => du lieu dang chay KHONG doi
   hanh vi, khong phai gan lai 200 nguoi truoc khi dung duoc.

   ⚠️ ngayLe (ngay le/tet) GIU O CAP CONG TY, nhom KHONG duoc ghi de — le la le chung. Ham gop cau
   hinh co y lay ngayLe tu cau hinh chung bat ke nhom khai gi.

   ⚠️ DOI GIO CUA NHOM KHONG TU TINH LAI THANG DA CHOT. ChamCongNgay la du lieu DA LUU. Muon ap gio
   moi phai bam lai "Tong hop tu may -> bang cong", va lenh do chi ghi de dong Nguon='May', GIU
   NGUYEN dong da sua tay (Nguon='ThuCong').

   CauHinh cua nhom luu JSON CUNG SHAPE voi CC_DEFAULT -> dung lai nguyen duong chuan hoa dang chay,
   khong sinh shape thu hai.

   Idempotent — chay lai nhieu lan khong loi.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF OBJECT_ID('NhomChamCong', 'U') IS NULL
BEGIN
    CREATE TABLE NhomChamCong (
        NhomID     INT IDENTITY(1,1) PRIMARY KEY,
        TenNhom    NVARCHAR(100) NOT NULL,
        CauHinh    NVARCHAR(MAX) NULL,      -- JSON, cung shape CC_DEFAULT; NULL = theo cau hinh chung
        GhiChu     NVARCHAR(255) NULL,
        CreatedAt  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT '  + Bang NhomChamCong';
END
ELSE PRINT '  = Bang NhomChamCong da co';
GO

IF COL_LENGTH('NhanVien', 'NhomChamCongID') IS NULL
BEGIN
    ALTER TABLE NhanVien ADD NhomChamCongID INT NULL
        FOREIGN KEY REFERENCES NhomChamCong(NhomID);
    PRINT '  + NhanVien.NhomChamCongID (NULL = chua gan nhom -> theo cau hinh chung)';
END
ELSE PRINT '  = NhanVien.NhomChamCongID da co';
GO

/* Xoa nhom thi nhan vien phai ve NULL (khong xoa nguoi). FK o tren khong dat ON DELETE SET NULL vi
   SQL Server can cot nullable + khong duoc dinh vao chuoi cascade khac; route DELETE
   /chamcong/nhom/:id da tu UPDATE NhanVien SET NhomChamCongID = NULL truoc khi xoa. */

PRINT '';
PRINT '=== migration_v700 XONG ===';
PRINT 'Cach dung: Tinh luong -> Cham cong -> nut "Nhom cham cong":';
PRINT '  1) Them nhom (vd "Ca ngay", "Ca dem")';
PRINT '  2) Bam "Cai gio" tren dong nhom do -> khai gio vao/gio ra rieng';
PRINT '  3) Bam "Gan nhan vien" -> tich nhung nguoi thuoc nhom';
PRINT '  4) Bam "Tong hop tu may -> bang cong" de tinh lai theo gio moi';
PRINT 'Nguoi chua gan nhom van tinh theo "Cai dat cham cong" chung nhu truoc.';
PRINT 'PHAI chay migration TRUOC roi moi pm2 restart qlnoibo (ham do cot co CACHE theo tien trinh).';
PRINT '';

GO


--------------------------------------------------------------------------------------------------
/* [102/178]  migration_v835.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [102/178] migration_v835.sql';
GO

/* ================================================================
   MIGRATION v8.35 — Chi dinh san xuat: them truong "Ten san pham tren tem"

   Yeu cau Nguyen (2026-09-23): "Chỉ định sản xuất thêm trường nhập tự do:
   tên sản phẩm trên tem thể hiện cả ở bản in".

   Day la o GHI CHEP TU DO (khong lay tu danh muc, khong rang buoc) — ten ma
   xuong se in len NHAN/TEM cua san pham, co the khac "Tên sản phẩm" dung noi
   bo. KHONG lien quan toi chuc nang in tem CAY VAI (printTemHangLoat/
   printTemMang trong module.khovai.js) — he thong hien KHONG co module in tem
   san pham nao, nen cot nay chi de ghi nhan + hien tren ban in "Chi dinh san
   xuat".

   An toan: cot NULL, khong DEFAULT, khong rang buoc — don CU khong bi anh
   huong; moi noi doc don hang dung "SELECT d.*" nen tu co cot nay.

   CHAY 1 LAN. Neu pm2 dang chay thi PHAI restart lai sau khi chay migration.
   ================================================================ */

IF COL_LENGTH('DonHangSanXuat', 'TenSanPhamTem') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD TenSanPhamTem NVARCHAR(255) NULL;
    PRINT N'Da them cot DonHangSanXuat.TenSanPhamTem.';
END ELSE PRINT N'Cot DonHangSanXuat.TenSanPhamTem da ton tai, bo qua.';
GO


--------------------------------------------------------------------------------------------------
/* [103/178]  migration_v836.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [103/178] migration_v836.sql';
GO

/* ================================================================
   MIGRATION v8.36 — Module "Hoa don dien tu" (ket noi Cong TCT)

   Yeu cau Nguyen 2026-09-23: tai hoa don dau vao / dau ra tu
   hoadondientu.gdt.gov.vn ngay trong QLNoiBo. Dang nhap co go captcha TAY,
   chon tu ngay-den ngay hoac theo thang, xuat Excel danh sach.

   Quyet dinh da chot voi Nguyen:
   - CHI 1 MST (MOYN 0111266453) - khong lam da-MST nhu tool hddt cu.
   - Mat khau TCT LUU trong CSDL (ma hoa AES-256-GCM, khoa o .env), moi lan
     tai chi phai go captcha. DANH DOI da duoc bao truoc: ai doc duoc CA CSDL
     lan file .env thi giai ma duoc mat khau thue.
   - Hoa don DAU RA chi can Excel (khong tai file goc).
   - File hoa don luu TREN SERVER (backend/uploads/hoadon/...) + co nut tai ve.

   Giao thuc GDT: xem memory reference_gdt_hoadondientu_api (endpoint + 5 cai
   bay da tra gia that: cookie giua captcha/login, ngay DD/MM/YYYY trong query,
   export-xml tra ZIP...).

   CHAY 1 LAN. pm2 dang chay thi PHAI restart lai sau khi chay migration.
   ================================================================ */

/* ---------------- 1. Dang ky module + quyen ---------------- */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = 'HOADON')
BEGIN
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu)
    SELECT N'HOADON', N'Hóa đơn điện tử', ISNULL(MAX(ThuTu), 0) + 1 FROM Modules;
    PRINT N'Da dang ky module HOADON.';

    -- Mac dinh: KHONG cap quyen xem cho nhom nao ca (khac cac module truoc).
    -- Ly do: man nay cham toi mat khau co quan thue va chung tu ke toan - phai
    -- co chu dinh cap quyen, khong de "ai cung thay" theo mac dinh. Admin van
    -- toan quyen san. Vao Quan ly User -> Ma tran phan quyen de cap them.
    INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
    SELECT g.GroupID, m.ModuleID, 0, 0, 0, 0
    FROM Groups g CROSS JOIN Modules m
    WHERE g.TenNhom <> N'Admin' AND m.ModuleCode = 'HOADON';

    PRINT N'Da tao dong phan quyen (mac dinh TAT) cho module HOADON.';
END ELSE PRINT N'Module HOADON da duoc dang ky, bo qua.';
GO

/* MaChucNang phai KHOP "key" tra ve tu getTabs() ben frontend (module.hoadon.js). */
MERGE ChucNang AS t
USING (VALUES
    ('HOADON', 'dauvao',  N'Hóa đơn đầu vào', 1),
    ('HOADON', 'daura',   N'Hóa đơn đầu ra',  2),
    ('HOADON', 'cauhinh', N'Cấu hình kết nối TCT', 3)
) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
WHEN NOT MATCHED THEN
    INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
PRINT N'Da seed ChucNang cho module HOADON (idempotent).';
GO

/* ---------------- 2. Cau hinh ket noi TCT (1 dong duy nhat) ---------------- */
IF OBJECT_ID('CauHinhHoaDonDienTu') IS NULL
BEGIN
    CREATE TABLE CauHinhHoaDonDienTu (
        ID            INT IDENTITY(1,1) PRIMARY KEY,
        MST           NVARCHAR(20)  NOT NULL,
        TenDonVi      NVARCHAR(400) NULL,
        -- Chuoi ma hoa AES-256-GCM dang "iv:tag:ciphertext" (base64) - KHONG BAO GIO
        -- tra ve frontend, chi giai ma o server ngay truoc khi goi GDT.
        MatKhauMaHoa  NVARCHAR(MAX) NULL,
        UpdatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedBy     NVARCHAR(100) NULL
    );
    PRINT N'Da tao bang CauHinhHoaDonDienTu.';
END ELSE PRINT N'Bang CauHinhHoaDonDienTu da ton tai, bo qua.';
GO

/* ---------------- 3. Danh sach hoa don da tra cuu ---------------- */
IF OBJECT_ID('HoaDonDienTu') IS NULL
BEGIN
    CREATE TABLE HoaDonDienTu (
        HoaDonID    INT IDENTITY(1,1) PRIMARY KEY,
        Loai        NVARCHAR(4)   NOT NULL,        -- 'VAO' (mua vao) / 'RA' (ban ra)
        GdtId       NVARCHAR(100) NULL,            -- inv.id cua GDT (du phong tai file theo id)
        KhmshDon    NVARCHAR(5)   NULL,            -- khmshdon
        KhhDon      NVARCHAR(20)  NULL,            -- ky hieu hoa don
        ShDon       NVARCHAR(20)  NULL,            -- so hoa don
        TDLap       DATE          NULL,            -- ngay lap
        MstBan      NVARCHAR(20)  NULL,
        TenBan      NVARCHAR(400) NULL,
        MstMua      NVARCHAR(20)  NULL,
        TenMua      NVARCHAR(400) NULL,
        TgTCThue    DECIMAL(18,2) NULL,            -- tong tien chua thue
        TgTThue     DECIMAL(18,2) NULL,            -- tien thue
        TgTTSo      DECIMAL(18,2) NULL,            -- tong tien thanh toan
        TrangThai   NVARCHAR(200) NULL,            -- tttddn
        /* v8.36 P3: duong dan tra cuu ban goc BEN NHA CUNG CAP, boc tu TTKhac trong
           XML cua GDT. Doi chieu 45 hoa don that cua MOYN: 16 co PortalLink+Fkey
           (deu tro ve easyinvoice.vn/.com.vn), 2 co MaTraCuu, 26 KHONG co gi.
           TCT khong giu ban goc NCC nen day la duong duy nhat lan ve duoc. */
        PortalLink  NVARCHAR(400) NULL,
        Fkey        NVARCHAR(100) NULL,
        MaTraCuu    NVARCHAR(100) NULL,
        ThuMucFile  NVARCHAR(400) NULL,            -- vd hoadon/0111266453/2026-09
        TenFile     NVARCHAR(200) NULL,            -- prefix: {YYYYMMDD}_{mstban}_{khhdon}_{shdon}
        /* P3: XML/PDF ban goc lay tu CONG TRA CUU CUA NCC (khac ban TCT - da doi
           chieu that: cung cau truc HDon/DLHDon/DSCKS nhung ban NCC co them khoi
           chu ky NMua). Tai tay hoac qua PortalLink+Fkey o tren. */
        FileDinhKem NVARCHAR(400) NULL,
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    /* Tai lai cung khoang ngay KHONG duoc sinh dong trung - dung MERGE theo khoa nay. */
    CREATE UNIQUE INDEX UX_HoaDonDienTu_Khoa
        ON HoaDonDienTu (Loai, MstBan, KhmshDon, KhhDon, ShDon);
    CREATE INDEX IX_HoaDonDienTu_TDLap ON HoaDonDienTu (Loai, TDLap);
    PRINT N'Da tao bang HoaDonDienTu.';
END ELSE PRINT N'Bang HoaDonDienTu da ton tai, bo qua.';
GO


--------------------------------------------------------------------------------------------------
/* [104/178]  migration_v859.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [104/178] migration_v859.sql';
GO

/* ================================================================================================
   MIGRATION v8.59 — TACH DAI SIZE TRONG MOT LENH SAN XUAT

   Yeu cau Nguyen (2026-10-01): mot lenh cat chung mot so do nhieu size, nhung DONG GOI va NHAP KHO
   lai tach theo DAI SIZE. Vi du he so so cat = 11 -> moi lop cat ra 11 cai = dai 2-7 (6 cai) +
   dai 8-12 (5 cai). He so 10 -> dai 8-12 (5) + dai 13-17 (5).

   KHAI NIEM:
     - "Dai size" THUOC VE TUNG LENH (khong phai danh muc dung chung toan he thong).
     - He so cua dai = so cai trong 1 RI CUA DAI DO.
     - ⚠️ BAT BIEN: TONG he so cac dai = DonHangSanXuat.HeSoQuyDoi cua lenh (6 + 5 = 11).
       Rang buoc nay he thong KIEM O TANG UNG DUNG (form khoa nut Luu khi chua khop), KHONG dat
       CHECK constraint o DB: he so lenh nam o BANG KHAC, CHECK khong tham chieu cheo bang duoc.

   QUYET DINH DA CHOT (xem PRD_v859_TACH_DAI_SIZE.md):
     Q1 nut "Tach dai size" hien khi he so > 6, KHONG chan cung.
     Q2 cong doan nhap theo dai: May + QC + Giao gia cong + Dong goi + Kho nhap.
     Q3 N dai, khong khoa 2.
     Q4 moi dai mot ma hang the kho.
     Q5 giao viec may TACH theo dai.
     Q6 in theu TACH theo dai.

   ⚠️ VI SAO THEM COT CHU KHONG TAO BANG TIEN DO RIENG:
   Moi ham dang cong `SUM(SoLuongLuyKe)` / `SUM(SoLuongNhan ...)` — luong khoan may, luong gia cong,
   so cong no nha gia cong, bao cao nang suat, gia thanh — TU DUNG ma KHONG phai sua. Tach dai chi
   lam NHIEU DONG HON, tong khong doi. Dong cu co DaiSizeID = NULL nen moi truy van hien tai giu
   nguyen ket qua.

   AN TOAN: moi cot deu NULL, khong DEFAULT, khong backfill. Lenh KHONG tach chay y het hom nay.
   Khoa ngoai de NO ACTION (mac dinh) — CO Y: xoa mot dai dang co tien do se bi DB chan. Tang ung
   dung phai kiem TRUOC va bao bang tieng nguoi, dung de SQL Server nem ten khoa ngoai ra man hinh
   (bai hoc v8.55 — FK PhanCongMay chan DELETE don gia cong doan may).

   CHAY 1 LAN. Neu pm2 dang chay thi PHAI restart lai sau khi chay migration.
   ================================================================================================ */

/* ---------- 1. Bang dai size cua tung lenh ---------- */
IF OBJECT_ID('DonHangDaiSize') IS NULL
BEGIN
    CREATE TABLE DonHangDaiSize (
        ID         INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID  INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        TenDai     NVARCHAR(100) NOT NULL,   -- "2-7", "8-12", "13-17"
        HeSo       INT NOT NULL,             -- so cai trong 1 ri CUA DAI NAY
        ThuTu      INT NULL,
        CreatedAt  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    /* Xoa lenh thi xoa luon dai cua no (ON DELETE CASCADE o tren) — dai khong co y nghia doc lap. */
    CREATE INDEX IX_DonHangDaiSize_DonHang ON DonHangDaiSize(DonHangID);
    /* Khong cho 2 dai trung ten trong cung mot lenh — nguoi nhap se khong phan biet duoc o o chon. */
    CREATE UNIQUE INDEX UX_DonHangDaiSize_Ten ON DonHangDaiSize(DonHangID, TenDai);
    PRINT N'Da tao bang DonHangDaiSize.';
END ELSE PRINT N'Bang DonHangDaiSize da ton tai, bo qua.';
GO

/* ---------- 2. Tien do theo mau: them chieu dai size ----------
   Ap cho MOI cong doan ghi theo mau (May, QC, Dong goi, Kho nhap). NULL = lenh khong tach,
   hoac dong ghi truoc ban nay. */
IF COL_LENGTH('TienDoChiTietMau', 'DaiSizeID') IS NULL
BEGIN
    ALTER TABLE TienDoChiTietMau ADD DaiSizeID INT NULL
        FOREIGN KEY REFERENCES DonHangDaiSize(ID);
    PRINT N'Da them cot TienDoChiTietMau.DaiSizeID.';
END ELSE PRINT N'Cot TienDoChiTietMau.DaiSizeID da ton tai, bo qua.';
GO

/* ---------- 3. Giao viec may cho cong nhan (Q5 = tach) ----------
   ⚠️ CHI la chieu THEO DOI. Cong thuc luong khoan may GIU NGUYEN (SoLuong x ThanhTien) vi don gia
   cong doan may tinh theo CONG DOAN (tra khoa, vat so...), KHONG doi theo size. Tach dai o day
   khong lam doi mot dong luong nao — neu sau nay don gia co khac theo dai thi phai them don gia
   theo dai, KHONG phai sua cot nay. */
IF COL_LENGTH('PhanCongMay', 'DaiSizeID') IS NULL
BEGIN
    ALTER TABLE PhanCongMay ADD DaiSizeID INT NULL
        FOREIGN KEY REFERENCES DonHangDaiSize(ID);
    PRINT N'Da them cot PhanCongMay.DaiSizeID.';
END ELSE PRINT N'Cot PhanCongMay.DaiSizeID da ton tai, bo qua.';
GO

/* ---------- 4. Giao / nhan nha gia cong (Q2 = tach) ----------
   ⚠️ Bang nay nuoi CA Bang luong gia cong LAN So cong no nha gia cong (dung chung
   backend/utils/luongGiaCongInThe.js, co y tu v7.53). Them cot nay chi lam NHIEU DONG HON;
   SUM(SoLuongNhan x don gia) KHONG doi -> tien khong nhay. Nhung SO CONG NO SE HIEN TACH DONG,
   nguoi doc so se thay khac truoc — da bao truoc trong PRD.
   Don gia van theo HANG MUC, KHONG theo dai. */
IF COL_LENGTH('DonHangChiTietNhaGiaCong', 'DaiSizeID') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietNhaGiaCong ADD DaiSizeID INT NULL
        FOREIGN KEY REFERENCES DonHangDaiSize(ID);
    PRINT N'Da them cot DonHangChiTietNhaGiaCong.DaiSizeID.';
END ELSE PRINT N'Cot DonHangChiTietNhaGiaCong.DaiSizeID da ton tai, bo qua.';
GO

/* ---------- 5. Giao / nhan nha in theu (Q6 = tach) ---------- */
IF COL_LENGTH('DonHangNhaInTheu', 'DaiSizeID') IS NULL
BEGIN
    ALTER TABLE DonHangNhaInTheu ADD DaiSizeID INT NULL
        FOREIGN KEY REFERENCES DonHangDaiSize(ID);
    PRINT N'Da them cot DonHangNhaInTheu.DaiSizeID.';
END ELSE PRINT N'Cot DonHangNhaInTheu.DaiSizeID da ton tai, bo qua.';
GO

PRINT N'migration_v859.sql hoan tat. NHO: pm2 restart qlnoibo.';
GO

/* ================================================================================================
   KIEM TRA SAU KHI CHAY — chay 2 cau nay, ca hai phai ra ket qua nhu mo ta:

   -- (a) Phai ra 5 dong: 1 bang moi + 4 cot moi
   SELECT 'Bang DonHangDaiSize' AS Doi_tuong,
          CASE WHEN OBJECT_ID('DonHangDaiSize') IS NULL THEN N'THIEU' ELSE N'OK' END AS Trang_thai
   UNION ALL SELECT 'TienDoChiTietMau.DaiSizeID',
          CASE WHEN COL_LENGTH('TienDoChiTietMau','DaiSizeID') IS NULL THEN N'THIEU' ELSE N'OK' END
   UNION ALL SELECT 'PhanCongMay.DaiSizeID',
          CASE WHEN COL_LENGTH('PhanCongMay','DaiSizeID') IS NULL THEN N'THIEU' ELSE N'OK' END
   UNION ALL SELECT 'DonHangChiTietNhaGiaCong.DaiSizeID',
          CASE WHEN COL_LENGTH('DonHangChiTietNhaGiaCong','DaiSizeID') IS NULL THEN N'THIEU' ELSE N'OK' END
   UNION ALL SELECT 'DonHangNhaInTheu.DaiSizeID',
          CASE WHEN COL_LENGTH('DonHangNhaInTheu','DaiSizeID') IS NULL THEN N'THIEU' ELSE N'OK' END;

   -- (b) Phai ra 0 dong (chua ai tach dai -> chua co du lieu nao bi gan dai)
   SELECT COUNT(*) AS SoDongDaGanDai FROM TienDoChiTietMau WHERE DaiSizeID IS NOT NULL;
   ================================================================================================ */

GO


--------------------------------------------------------------------------------------------------
/* [105/178]  migration_v860.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [105/178] migration_v860.sql';
GO

/* ================================================================================================
   MIGRATION v8.60 - DON GIA KHAC NHAU THEO DAI SIZE

   Nguyen xac nhan 2026-10-01: "don gia khac theo dai".
   Tuc may / gia cong / in theu DAI LON va DAI NHO co don gia KHAC NHAU, khong dung chung mot gia.

   Bo sung cho migration_v859.sql (bang DonHangDaiSize + 4 cot DaiSizeID o cac bang SO LUONG).
   File nay them chieu dai size vao 3 bang DON GIA.

   ------------------------------------------------------------------------------------------------
   QUY TAC TRA DON GIA (tang ung dung se lam dung thu tu nay):
     1. Co dong don gia khop DUNG dai dang xet  -> lay dong do.
     2. Khong co    -> lay dong co DaiSizeID = NULL (nghia la "ap cho moi dai").
     3. Khong co nua -> THIEU DON GIA: tra 0 kem co bao thieu.
        ⚠️ TUYET DOI khong lay bua don gia cua mot dai khac. Day la quy tac da co san trong
        backend/utils/luongGiaCongInThe.js: "CO Y khong lay tong thay the: lay tong luc do se ra
        mot so SAI ma khong ai biet". Lay nham gia cua dai khac cung chinh la loi do.

   ------------------------------------------------------------------------------------------------
   VI SAO KHONG DUNG CO CHE "NHIEU BAN" (TenPhieu) CO SAN, MA PHAI THEM COT:
   Ba bang nay deu da co cot TenPhieu (v5.56/v6.51) va co the dat ten ban = ten dai ("2-7", "8-12").
   KHONG LAM THE, vi 2 ly do deu dan toi SAI SO AM THAM:
     - TenPhieu la chu TU DO, khong co rang buoc nao noi no voi DonHangDaiSize.ID. Doi ten dai
       o mot cho la dut lien ket, khong co loi nao bao.
     - Nhieu cho trong code dang lay "ban DAU TIEN" theo MIN(TenPhieu) / ORDER BY TenPhieu (xem
       loadGiaCong, loadInThe, GET /orders/:maDH/dongiacongdoanmay). Neu ban = dai thi cac cho do
       se lay gia cua MOT dai roi ap cho MOI dai.

   ------------------------------------------------------------------------------------------------
   AN TOAN / TUONG THICH NGUOC:
   Moi cot deu NULL, khong DEFAULT, khong backfill. Toan bo dong don gia hien co se co
   DaiSizeID = NULL, tuc "ap cho moi dai" - dung y nghia hom nay. Khong mot con so tien nao doi
   cho toi khi nguoi dung CHU DONG tao dong don gia rieng cho tung dai.

   Khoa ngoai de NO ACTION (mac dinh): xoa mot dai dang co dong don gia rieng se bi DB chan;
   tang ung dung phai kiem truoc va bao bang tieng nguoi (bai hoc v8.55).

   CHAY 1 LAN, SAU migration_v859.sql. Chay xong PHAI pm2 restart qlnoibo.
   ================================================================================================ */

IF OBJECT_ID('DonHangDaiSize') IS NULL
BEGIN
    RAISERROR(N'DUNG: chua co bang DonHangDaiSize. Chay migration_v859.sql TRUOC.', 16, 1);
END
GO

/* ---------- 1. Don gia CONG DOAN MAY theo dai ----------
   Luong khoan may: PhanCongMay.DonGiaCongDoanMayID da tro THANG vao mot dong don gia cu the, nen
   khi moi dai co dong don gia rieng thi con tro do DA MANG san thong tin dai.
   => loadLuongKhoanMay() KHONG phai doi cong thuc. Chi form giao viec may phai cho chon dung dong. */
IF COL_LENGTH('DonHangDonGiaCongDoanMay', 'DaiSizeID') IS NULL
BEGIN
    ALTER TABLE DonHangDonGiaCongDoanMay ADD DaiSizeID INT NULL
        FOREIGN KEY REFERENCES DonHangDaiSize(ID);
    PRINT N'Da them cot DonHangDonGiaCongDoanMay.DaiSizeID.';
END ELSE PRINT N'Cot DonHangDonGiaCongDoanMay.DaiSizeID da ton tai, bo qua.';
GO

/* ---------- 2. Don gia HANG MUC GIA CONG theo dai ----------
   ⚠️ Bang nay nuoi CA Bang luong gia cong LAN So cong no nha gia cong (dung chung
   backend/utils/luongGiaCongInThe.js tu v7.53).
   Rang buoc UNIQUE(DonHangID, HangMucGiaCongID) cu DA BI GO tu migration_v651.sql, nen mot don
   duoc phep co NHIEU dong cho cung mot hang muc - dung cai ta can de moi dai mot dong. */
IF COL_LENGTH('DonHangHangMucGiaCong', 'DaiSizeID') IS NULL
BEGIN
    ALTER TABLE DonHangHangMucGiaCong ADD DaiSizeID INT NULL
        FOREIGN KEY REFERENCES DonHangDaiSize(ID);
    PRINT N'Da them cot DonHangHangMucGiaCong.DaiSizeID.';
END ELSE PRINT N'Cot DonHangHangMucGiaCong.DaiSizeID da ton tai, bo qua.';
GO

/* ---------- 3. Don gia IN THEU theo dai ---------- */
IF COL_LENGTH('DonHangDonGiaInThe', 'DaiSizeID') IS NULL
BEGIN
    ALTER TABLE DonHangDonGiaInThe ADD DaiSizeID INT NULL
        FOREIGN KEY REFERENCES DonHangDaiSize(ID);
    PRINT N'Da them cot DonHangDonGiaInThe.DaiSizeID.';
END ELSE PRINT N'Cot DonHangDonGiaInThe.DaiSizeID da ton tai, bo qua.';
GO

PRINT N'migration_v860.sql hoan tat. NHO: pm2 restart qlnoibo.';
GO

/* ================================================================================================
   KIEM TRA - chay file database/kiem_tra_v860.sql (file rieng, thuan ASCII, khong copy tu day ra).
   ================================================================================================ */

GO


--------------------------------------------------------------------------------------------------
/* [106/178]  migration_v870.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [106/178] migration_v870.sql';
GO

/* ================================================================================================
   MIGRATION v8.70 - CHUONG TRINH KHUYEN MAI (thay the %CK Shop theo thoi gian)

   Nguyen chot 2026-10-06:
     "hien tai dang co Ty le chiet khau dung chung: CK shop (%). Trong tao chuong trinh khuyen mai
      thi danh TONG PHAN TRAM CK cho tung ma hang. Vi du dang CK shop la 33% thi khi tao c.trinh
      khuyen mai danh 35%, vay trong phieu ban hang se the hien 35% voi nhung ma hang duoc gan.
      Het thoi gian khuyen mai tro ve ty le chiet khau dung chung."

   ------------------------------------------------------------------------------------------------
   ⚠️ BAN CHAT: chuong trinh THAY THE %CKShop cho ma duoc gan, KHONG phai mot % cong them.
   => CONG THUC TINH TIEN GIU NGUYEN 100%, khong sua mot dong nao:
          GiaBan = GiaBanLe - GiaBanLe * %CKShop/100
      Chuong trinh chi quyet dinh %CKShop cua dong do la 33 hay 35.

   => "Het thoi gian tro ve ty le dung chung" KHONG PHAI VIET THEM GI: het han thi khong tra ra
      chuong trinh nao, %CKShop lay tu CauHinhHeThong nhu cu.

   ⚠️ TEN COT LA PhanTramCK, KHONG PHAI PhanTramKM. Day la TONG %CK THAY THE. Dat ten "KM" la
   nguoi sua sau de cong nham no vao %CKShop.
   ------------------------------------------------------------------------------------------------

   ⚠️ KHONG DUNG LAI TheKhoHangHoa.PhanTramCKShop / PhanTramCKNPP (co san tu v6.20):
   Hai cot do la mot lan thu TRUOC DAY cho %CK theo TUNG MA HANG va DA BI BO (xem ghi chu trong
   migration_v667: "Cach do DA BO. 2 cot nay KHONG con duoc doc/ghi"). Khai niem cung khac han:
   do la %CK VINH VIEN theo ma hang, con day la %CK CO THOI HAN theo chuong trinh. Dung lai 2 cot
   do la lam song lai mot thiet ke da bi loai bo, va khong luu duoc thoi gian hieu luc.

   ------------------------------------------------------------------------------------------------
   AN TOAN: cot moi tren PhieuBanHangChiTiet la NULL, khong DEFAULT, khong backfill.
   ChuongTrinhID = NULL nghia la dong ban theo CK dung chung -> MOI PHIEU CU KHONG DOI MOT SO NAO.
   Con so %CK that VAN nam o PhieuBanHangChiTiet.PhanTramCKShop nhu truoc - cot do von duoc luu
   theo TUNG DONG, nen phieu da lap giu nguyen % du chuong trinh bi sua/tam dung/xoa ve sau.

   Khoa ngoai de NO ACTION (mac dinh): xoa chuong trinh da co phieu dung se bi DB chan. Tang ung
   dung phai kiem TRUOC va bao bang tieng nguoi (bai hoc v8.55).

   CHAY 1 LAN. Chay xong PHAI pm2 restart qlnoibo.
   ================================================================================================ */

/* ---------- 1. Chuong trinh khuyen mai ---------- */
IF OBJECT_ID('ChuongTrinhKhuyenMai') IS NULL
BEGIN
    CREATE TABLE ChuongTrinhKhuyenMai (
        ID              INT IDENTITY(1,1) PRIMARY KEY,
        TenChuongTrinh  NVARCHAR(200) NOT NULL,
        TuNgay          DATE NOT NULL,
        DenNgay         DATE NOT NULL,
        PhanTramCK      DECIMAL(5,2) NOT NULL,   -- TONG %CK thay the (35 = 35%, KHONG phai 0.35)
        TrangThai       NVARCHAR(20) NOT NULL DEFAULT N'Hoạt động',  -- 'Hoạt động' / 'Tạm dừng'
        GhiChu          NVARCHAR(500) NULL,
        NguoiTaoID      INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_CTKM_ThoiGian ON ChuongTrinhKhuyenMai (TuNgay, DenNgay);
    PRINT N'Da tao bang ChuongTrinhKhuyenMai.';
END ELSE PRINT N'Bang ChuongTrinhKhuyenMai da ton tai, bo qua.';
GO

/* ---------- 2. Ma hang tham gia chuong trinh ----------
   PhanTramCK de NULL = dung % cua chuong trinh. Co o ca hai cap de khai mot lan cho ca chuong
   trinh, ma nao dac biet thi de rieng - khong co no thi moi muc % phai tao mot chuong trinh. */
IF OBJECT_ID('ChuongTrinhKhuyenMaiChiTiet') IS NULL
BEGIN
    CREATE TABLE ChuongTrinhKhuyenMaiChiTiet (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        ChuongTrinhID  INT NOT NULL FOREIGN KEY REFERENCES ChuongTrinhKhuyenMai(ID) ON DELETE CASCADE,
        MaHangID       INT NOT NULL FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID),
        PhanTramCK     DECIMAL(5,2) NULL,
        CONSTRAINT UQ_CTKMChiTiet UNIQUE (ChuongTrinhID, MaHangID)
    );
    CREATE INDEX IX_CTKMChiTiet_MaHang ON ChuongTrinhKhuyenMaiChiTiet (MaHangID);
    PRINT N'Da tao bang ChuongTrinhKhuyenMaiChiTiet.';
END ELSE PRINT N'Bang ChuongTrinhKhuyenMaiChiTiet da ton tai, bo qua.';
GO

/* ---------- 3. Dong phieu ban hang: ghi lai dong do ban theo chuong trinh nao ----------
   CHI DE HIEN THI TEN CHUONG TRINH. Con so %CK that van o PhanTramCKShop nhu truoc. */
IF COL_LENGTH('PhieuBanHangChiTiet', 'ChuongTrinhID') IS NULL
BEGIN
    ALTER TABLE PhieuBanHangChiTiet ADD ChuongTrinhID INT NULL
        FOREIGN KEY REFERENCES ChuongTrinhKhuyenMai(ID);
    PRINT N'Da them cot PhieuBanHangChiTiet.ChuongTrinhID.';
END ELSE PRINT N'Cot PhieuBanHangChiTiet.ChuongTrinhID da ton tai, bo qua.';
GO

/* ---------- 4. DANG KY CHUC NANG 'khuyenmai' VAO MA TRAN PHAN QUYEN ----------
   ⚠️ THIEU BUOC NAY THI TAB KHONG BAO GIO HIEN TRONG "Ma tran phan quyen" (Nguyen bao 2026-10-06:
   "da deploy nhung phan quyen khong co khuyen mai"). Danh sach chuc nang o man phan quyen KHONG
   doc tu code frontend - no doc tu BANG ChucNang. Tab moi trong getTabs() ma khong them mot dong
   o day la khong ai tick/bo tick duoc, du middleware requireChucNang da chay.
   => Tu nay: THEM TAB MOI = THEM MOT DONG ChucNang trong CUNG migration.

   MaChucNang PHAI khop TUNG KY TU voi `key` cua tab trong frontend/js/module.khohang.js
   (key: 'khuyenmai') va voi hang CN trong backend/routes/khuyenmai.js (CN = 'khuyenmai').

   MacDinhCho khong truyen -> lay DEFAULT 1 (ai co quyen xem phan he Kho hang thi co tab nay,
   giong moi tab khac cua KHOHANG). Muon chan bot thi vao Ma tran phan quyen bo tick.

   Idempotent: chay lai ca file nay nhieu lan deu an toan. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'KHOHANG' AND MaChucNang = N'khuyenmai')
    BEGIN
        DECLARE @tt INT = (SELECT ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = N'KHOHANG');
        INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
        VALUES (N'KHOHANG', N'khuyenmai', N'Chương trình khuyến mãi', @tt);
        PRINT N'  + ChucNang KHOHANG/khuyenmai.';
    END
    ELSE PRINT N'  = ChucNang KHOHANG/khuyenmai da co.';
END
ELSE PRINT N'  = Chua co bang ChucNang, bo qua phan quyen theo chuc nang.';
GO

PRINT N'migration_v870.sql hoan tat. NHO: pm2 restart qlnoibo.';
GO

/* ================================================================================================
   KIEM TRA - chay file database/kiem_tra_v870.sql (file rieng, thuan ASCII).
   ================================================================================================ */

GO


--------------------------------------------------------------------------------------------------
/* [107/178]  migration_v874.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [107/178] migration_v874.sql';
GO

/* ================================================================================================
   migration_v874.sql   (v8.74)
   QC + DONG GOI: GHI NHIEU DOT, CONG DON  —  chi ap dung cho cac lan ghi TU BAN NAY TRO DI

   Nguyen yeu cau 2026-10-08: "Cong doan QC, dong goi sua nhap nhieu lan nhu cong doan kho nhap,
   khi ghi nhan chua du so luong thi van hien o cong doan".

   VAN DE: `effectiveTienDoIds()` co 3 nhanh — CAT (cong don theo tung SoDoID), KN (cong don theo
   co `CongDonKN`, v7.56), va NHANH MAC DINH cho moi cong doan con lai. QC/DG dang o nhanh mac dinh
   nen ghi lan 2 la THAY THE lan 1. Them nua, gate "chua du thi giu lai o cong doan" (v7.57) chi co
   cho KN, nen dong goi 300/600 cai la lenh nhay sang Kho nhap va BIEN MAT khoi danh sach Dong goi.

   ⚠️ VI SAO KHONG DOI THANG SANG CONG DON CHO CA DU LIEU CU — y het ly do cua v7.56:
   Truoc ban nay, ghi lai lan 2 duoc HIEU la "ghi lai de SUA" (vi he thong chi tinh lan cuoi). Doi
   thang sang cong don thi moi lenh cu tung ghi lai se BI CONG GAP LEN, ma khong ai biet.
   => Them CO `CongDonQCDG`. Cac lan ghi TU BAN NAY duoc danh dau = 1 va CONG DON voi nhau; cac lan
      ghi CU (co = NULL) van chi tinh LAN GAN NHAT nhu truoc.

   MOT cot dung chung cho CA QC LAN DONG GOI — khong can hai cot, vi `StageID` da phan biet roi.

   QUY TAC DOC (xem effectiveTienDoIds trong routes/qlsx.js):
       ids = [lan ghi CU gan nhat cua cong doan do, neu co] + [TAT CA cac lan ghi co CongDonQCDG = 1]

   ------------------------------------------------------------------------------------------------
   🔴 LUU Y QUAN TRONG VE TIEN LUONG — doc truoc khi dung tay vao du lieu bang nay:

   Luong KHONG doc so luong QC. No chi lay MIN(NgayGhiNhan) cua cong doan QC lam MOC KY:
       payroll.js:1279-1286   (luong khoan may)
       utils/luongGiaCongInThe.js:46-52  (luong gia cong / in theu, va CA CONG NO NHA GIA CONG)

   MIN la CO Y, khong phai MAX (xem ghi chu payroll.js:1271-1273): lay MAX thi moi lan ghi bo sung
   QC la ca cuc tien nhay sang thang khac, ke ca thang DA CHOT va DA TRA.

   => GHI THEM dot QC  : MIN khong doi  -> ky luong dung yen. AN TOAN.
   => XOA dot QC DAU   : MIN dich sang dot sau -> tien nhay thang. Vi vay ung dung CHAN xoa dot QC
                         dau tien (chan o BACKEND, xem routes/qlsx.js).
   Dung UPDATE/DELETE tay tren TienDoSanXuat cua cong doan QC neu chua doi chieu lai bang luong.
   ------------------------------------------------------------------------------------------------

   CHAY 1 LAN. Chay xong PHAI pm2 restart qlnoibo.
   ================================================================================================ */
IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

IF COL_LENGTH('TienDoSanXuat', 'CongDonQCDG') IS NULL
BEGIN
  ALTER TABLE TienDoSanXuat ADD CongDonQCDG BIT NULL;
  PRINT '  + TienDoSanXuat.CongDonQCDG (danh dau lan ghi QC / Dong goi thuoc che do CONG DON)';
END
ELSE PRINT '  = TienDoSanXuat.CongDonQCDG da co';
GO

/* CO TINH KHONG backfill cho du lieu cu: dat = 1 cho cac dong cu chinh la doi so cua nhung lenh da
   tung ghi lai de sua — dung cai ma nguoi dung yeu cau TRANH. De NULL = giu nguyen cach tinh cu. */

PRINT '';
PRINT '=== migration_v874 XONG ===';
PRINT 'PHAI pm2 restart qlnoibo (sua routes/qlsx.js) + Ctrl+F5 (sua module.qlsx.js).';
PRINT 'Tu day: cong doan QC va Dong goi ghi duoc NHIEU DOT, cac dot CONG DON;';
PRINT 'ghi chua du tong so cat thi lenh GIU NGUYEN o cong doan do (tich "Da hoan thanh" de dong som).';
PRINT '';
PRINT 'LENH DANG DO o QC/DG truoc ban nay VAN NAM SAI CHO (da bi day sang cong doan sau).';
PRINT 'Nguyen da chot: KHONG keo ve. Muon nhap tiep thi dung duong ep cong doan thu cong (admin)';
PRINT 'de keo con tro ve QC/DG, tu do co che cong don moi co hieu luc cho lenh do.';
GO


--------------------------------------------------------------------------------------------------
/* [108/178]  migration_v875.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [108/178] migration_v875.sql';
GO

/* ================================================================================================
   migration_v875.sql   (v8.78)
   PHIEU THU: them loai doi tuong NHA CUNG CAP
   ------------------------------------------------------------------------------------------------
   Yeu cau: o "Loai doi tuong" cua phieu thu truoc day chi co KhachHang / Khac. Nay them NhaCungCap
   de ghi nhan tien NCC HOAN LAI (tien thua, hang loi, chiet khau tra sau).

   Them DUY NHAT mot cot: PhieuThu.NCC_ID INT NULL  (+ khoa ngoai ve NhaCungCap).
   KHONG dung den du lieu da co: moi phieu thu cu giu nguyen LoaiDoiTuong = N'KhachHang' va
   NCC_ID = NULL, nen cong no khach hang va cong no NCC khong doi mot dong nao sau khi chay file nay.

   ⚠️ VI SAO KHONG DUNG LAI COT KhachHangID
   PhieuChi da co san CA HAI cot rieng (NCC_ID, NhaGiaCongID) va chuanHoaPhieuChi() NULL hoa cheo
   theo LoaiDoiTuong. Phieu thu lam y het: moi loai doi tuong mot cot khoa ngoai rieng. Nhoi id NCC
   vao cot KhachHangID la pha khoa ngoai (FK_PhieuThu_KhachHang) va lam moi cau JOIN theo
   KhachHangID tra ve rac.

   ⚠️ CONG NO NCC SE DOI KE TU PHIEU THU NCC DAU TIEN
   Thu tien tu NCC = minh da tra it di => SO CON NO NCC TANG LAI.
   congNoNCC():    daTra = SUM(PhieuChi) - SUM(PhieuThu cua NCC do)
   soChiTietNCC(): phieu thu vao cot ThanhToan voi DAU AM (luy ke = PhatSinh - ThanhToan)
   Hai cong thuc nay PHAI KHOP NHAU — lech la bang tong va so chi tiet ra hai con so khac nhau.
   Chay rieng file nay (chua copy code moi) thi KHONG co gi doi, vi chua ai tao duoc phieu thu NCC.

   Chay:  sqlcmd / SSMS tren database QLNoiBo
   Sau do: pm2 restart qlnoibo   +   Ctrl+F5 tren trinh duyet
   ================================================================================================ */

USE QLNoiBo;
GO

IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

PRINT '=== migration_v875: PhieuThu.NCC_ID ===';
GO

/* ---------------- 1. Them cot NCC_ID ---------------- */
IF COL_LENGTH('PhieuThu', 'NCC_ID') IS NULL
BEGIN
    ALTER TABLE PhieuThu ADD NCC_ID INT NULL;
    PRINT '  + PhieuThu.NCC_ID (thu tien NCC hoan lai)';
END
ELSE PRINT '  = PhieuThu.NCC_ID da co, bo qua';
GO

/* ---------------- 2. Khoa ngoai ve NhaCungCap ----------------
   WITH NOCHECK: khong bat SQL Server quet lai toan bo bang cu (moi dong deu NCC_ID = NULL nen
   khong the vi pham), giong cach migration_v696 lam voi NhaCungCap.KhachHangID. */
IF COL_LENGTH('PhieuThu', 'NCC_ID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_PhieuThu_NhaCungCap')
BEGIN
    ALTER TABLE PhieuThu WITH NOCHECK
      ADD CONSTRAINT FK_PhieuThu_NhaCungCap FOREIGN KEY (NCC_ID) REFERENCES NhaCungCap(NCC_ID);
    PRINT '  + FK_PhieuThu_NhaCungCap';
END
ELSE PRINT '  = FK_PhieuThu_NhaCungCap da co (hoac chua co cot), bo qua';
GO

/* ---------------- 3. Chi muc tra cuu theo NCC ----------------
   congNoNCC() va soChiTietNCC() deu loc WHERE NCC_ID = @id AND LoaiDoiTuong = N'NhaCungCap'.
   Chi muc LOC (filtered index) chi phu phan NCC_ID IS NOT NULL — bang phieu thu phan lon la cua
   khach hang nen chi muc day du se phi cho khong. */
IF COL_LENGTH('PhieuThu', 'NCC_ID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_PhieuThu_NCC' AND object_id = OBJECT_ID('PhieuThu'))
BEGIN
    CREATE INDEX IX_PhieuThu_NCC ON PhieuThu(NCC_ID) WHERE NCC_ID IS NOT NULL;
    PRINT '  + IX_PhieuThu_NCC (filtered)';
END
ELSE PRINT '  = IX_PhieuThu_NCC da co, bo qua';
GO

/* ---------------- 4. DOI CHIEU SAU KHI CHAY ----------------
   Ca hai con so duoi day PHAI bang 0 ngay sau khi chay migration (chua ai tao phieu thu NCC). */
PRINT '';
PRINT '--- Doi chieu (ca hai phai = 0 ngay sau khi chay) ---';
SELECT COUNT(*) AS SoPhieuThuGanNCC FROM PhieuThu WHERE NCC_ID IS NOT NULL;
SELECT COUNT(*) AS SoPhieuThuLoaiNhaCungCap FROM PhieuThu WHERE LoaiDoiTuong = N'NhaCungCap';
GO

/* ---------------- 5. CAU KIEM TRA DUNG VE SAU ----------------
   Dong nao hien ra o day la DU LIEU HONG — loai va cot khoa khong khop nhau:
     LoaiDoiTuong = N'NhaCungCap' ma NCC_ID NULL  -> khong biet thu cua NCC nao
     NCC_ID co gia tri ma loai KHAC 'NhaCungCap'  -> tien se khong vao cong no NCC (bi loc ra)
     LoaiDoiTuong = N'NhaCungCap' ma con KhachHangID -> chuanHoaPhieuThu() quen NULL hoa cheo
   Binh thuong phai TRONG. */
SELECT PhieuThuID, SoPhieu, NgayThu, LoaiDoiTuong, KhachHangID, NCC_ID, TenDoiTuong, SoTien
FROM PhieuThu
WHERE (LoaiDoiTuong = N'NhaCungCap' AND NCC_ID IS NULL)
   OR (NCC_ID IS NOT NULL AND LoaiDoiTuong <> N'NhaCungCap')
   OR (LoaiDoiTuong = N'NhaCungCap' AND KhachHangID IS NOT NULL);
GO

PRINT '';
PRINT '=== migration_v875 XONG ===';
PRINT 'Tiep theo: copy code moi -> pm2 restart qlnoibo -> Ctrl+F5 tren trinh duyet.';
GO


--------------------------------------------------------------------------------------------------
/* [109/178]  migration_v876.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [109/178] migration_v876.sql';
GO

/* ================================================================================================
   migration_v876.sql   (v8.80)
   HO SO NHAN SU: anh nhan vien + file dinh kem (PDF/anh) + danh sach NGUOI PHU THUOC
   ------------------------------------------------------------------------------------------------
   Them:
     1. NhanVien.AnhDaiDien NVARCHAR(500) NULL      -- duong dan anh chan dung
     2. Bang HoSoDinhKemNhanVien                    -- NHIEU file / 1 nhan vien, giu TEN GOC + LOAI
     3. Bang NguoiPhuThuoc                          -- giam tru gia canh, chi tiet tung nguoi
     4. Dang ky 1 ChucNang moi cho tab Nguoi phu thuoc

   KHONG dung den du lieu da co. Moi nhan vien cu: AnhDaiDien = NULL, chua co dinh kem, chua co
   nguoi phu thuoc -> man hinh va bang luong giu nguyen y het truoc khi chay file nay.

   ⚠️ VI SAO KHONG NHOI NHIEU DUONG DAN VAO 1 COT (kieu DonHangSanXuat.AnhHinhIn noi bang \n)
   Cach do dang dung cho ANH HINH IN va chay tot, nhung o day la HO SO PHAP LY: phai giu TEN GOC cua
   file (de nguoi dung biet "HDLD_NV001.pdf" khac "Phu luc HDLD.pdf"), LOAI GIAY TO, NGAY TAI va AI
   TAI. Mot cot chuoi khong cho duoc nhung thu do, va xoa 1 file giua chuoi rat de hong ca chuoi.

   ⚠️ VI SAO KHONG DOI payroll.js
   payroll.js tinh giam tru gia canh bang NhanVien.SoNguoiPhuThuoc (mot CON SO). Neu doi sang dem
   truc tiep tu bang NguoiPhuThuoc thi nguoi phu thuoc khai HOM NAY se hoi to vao BANG LUONG DA CHOT
   cua cac ky truoc. Nen: GIU cot SoNguoiPhuThuoc lam nguon tinh luong, backend tu cap nhat lai con
   so do moi khi them/sua/xoa nguoi phu thuoc. payroll.js khong phai sua mot dong nao.

   🔴 FILE HO SO LUU O THU MUC RIENG `backend/uploads_hr/`, KHONG PHAI `backend/uploads/`
   Vi /uploads duoc express.static phuc vu KHONG qua dang nhap (server.js) VA nam trong whitelist
   cong khai cua cong 80 (duocPhepCongKhai) — dat CCCD / hop dong lao dong / quyet dinh luong vao do
   la cong khai ra internet cho ai biet duong dan. uploads_hr chi doc duoc qua route co kiem quyen
   HRM (xem routes/hrm.js). CSDL chi luu TEN FILE, khong luu duong dan /uploads/...

   ⚠️ SAO LUU: thu muc backend/uploads_hr/ nam NGOAI git va KHONG di theo khi copy code C -> D.
   Sao luu no CUNG LUC voi database. Mat thu muc nay la mat hop dong / CCCD, CSDL khong phuc hoi duoc.

   Chay:  SSMS tren database QLNoiBo
   Sau do: pm2 restart qlnoibo + Ctrl+F5
   ================================================================================================ */

USE QLNoiBo;
GO

IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

PRINT '=== migration_v876: ho so nhan su (anh / file dinh kem / nguoi phu thuoc) ===';
GO

/* ---------------- 1. Anh chan dung nhan vien ---------------- */
IF COL_LENGTH('NhanVien', 'AnhDaiDien') IS NULL
BEGIN
    ALTER TABLE NhanVien ADD AnhDaiDien NVARCHAR(500) NULL;
    PRINT '  + NhanVien.AnhDaiDien';
END
ELSE PRINT '  = NhanVien.AnhDaiDien da co';
GO

/* ---------------- 2. File dinh kem cua nhan vien ----------------
   TenFile  = ten NGUOI DUNG thay (giu nguyen ten goc khi tai len)
   TenLuu   = ten THAT tren o dia trong backend/uploads_hr/ (sinh theo moc thoi gian, khong doan duoc)
   Hai cot tach nhau de: (a) nguoi dung thay ten quen thuoc, (b) ten tren dia khong lo thong tin va
   khong trung nhau khi hai nguoi tai cung mot ten. */
IF OBJECT_ID('HoSoDinhKemNhanVien') IS NULL
BEGIN
    CREATE TABLE HoSoDinhKemNhanVien (
        DinhKemID    INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID   INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        LoaiGiayTo   NVARCHAR(100) NULL,        -- CCCD / HDLD / Phu luc / Quyet dinh / Bang cap ...
        TenFile      NVARCHAR(255) NOT NULL,    -- ten goc nguoi dung tai len
        TenLuu       NVARCHAR(255) NOT NULL,    -- ten that trong backend/uploads_hr/
        KichThuoc    BIGINT NULL,               -- byte
        NgayVanBan   DATE NULL,                 -- ngay tren giay to (khong phai ngay tai len)
        GhiChu       NVARCHAR(255) NULL,
        NguoiTaiID   INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_HoSoDinhKemNhanVien_NV ON HoSoDinhKemNhanVien(NhanVienID);
    PRINT '  + Bang HoSoDinhKemNhanVien';
END
ELSE PRINT '  = Bang HoSoDinhKemNhanVien da co';
GO

/* ---------------- 3. Nguoi phu thuoc ----------------
   TuThang / DenThang: ky duoc tinh giam tru (theo dang ky thue). Hien CHUA dung de tinh luong
   (xem ghi chu dau file) nhung van luu de sau nay doi chieu voi co quan thue. */
IF OBJECT_ID('NguoiPhuThuoc') IS NULL
BEGIN
    CREATE TABLE NguoiPhuThuoc (
        NPTID        INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID   INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        HoTen        NVARCHAR(100) NOT NULL,
        NgaySinh     DATE NULL,
        QuanHe       NVARCHAR(50) NULL,         -- Con / Vo / Chong / Cha / Me ...
        SoGiayTo     NVARCHAR(50) NULL,         -- CCCD hoac so giay khai sinh
        MaSoThue     NVARCHAR(30) NULL,         -- MST nguoi phu thuoc
        TuThang      DATE NULL,                 -- bat dau duoc giam tru
        DenThang     DATE NULL,                 -- ket thuc (NULL = con hieu luc)
        DuHoSo       BIT NOT NULL DEFAULT 0,    -- da nop du giay to chua
        GhiChu       NVARCHAR(255) NULL,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_NguoiPhuThuoc_NV ON NguoiPhuThuoc(NhanVienID);
    PRINT '  + Bang NguoiPhuThuoc';
END
ELSE PRINT '  = Bang NguoiPhuThuoc da co';
GO

/* ---------------- 4. KHONG dang ky ChucNang moi — CO Y ----------------
   Ban dau file nay co mot buoc INSERT vao bang ChucNang cho 'nguoiphuthuoc'. Da BO, vi hai le:

   (a) SAI TEN COT: bang ChucNang dung cot `MaChucNang`, khong phai `ChucNangCode` (xem
       CAI_DAT_DAY_DU.sql: CREATE TABLE ChucNang). Khuon chuan cua repo la MERGE ... WHEN NOT MATCHED.

   (b) THUA NGAY TU DAU — day moi la ly do chinh. ChucNang chi co nghia khi co mot TAB tuong ung do
       getTabs() tra ve o frontend va mot requireChucNang() tuong ung o backend. Nguoi phu thuoc
       KHONG phai tab rieng: no la mot khoi nam trong man Ho so nhan vien (da thuoc ChucNang 'hoso'),
       va cac route cua no gate bang requirePermission('HRM','view'/'create'/'edit'/'delete') chu
       khong co requireChucNang. Them mot dong ChucNang chi lam man Phan quyen hien ra mot muc bat/tat
       KHONG dieu khien gi — gay hieu nham cho nguoi phan quyen.

   Neu ve sau tach Nguoi phu thuoc thanh TAB RIENG thi moi can dang ky, va phai dung khuon:
       MERGE ChucNang AS t
       USING (VALUES ('HRM','nguoiphuthuoc',N'Người phụ thuộc',6)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
       WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
            VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
   ...kem viec them tab vao getTabs() cua module.hrm.js va requireChucNang o routes/hrm.js. */
PRINT '  = Khong dang ky ChucNang moi (Nguoi phu thuoc nam trong man Ho so, da thuoc ChucNang hoso)';
GO

/* ---------------- 5. DOI CHIEU SAU KHI CHAY ----------------
   Ca ba con so phai = 0 ngay sau khi chay (chua ai tai file / khai nguoi phu thuoc nao). */
PRINT '';
PRINT '--- Doi chieu (ca ba phai = 0 ngay sau khi chay) ---';
SELECT COUNT(*) AS SoFileDinhKem FROM HoSoDinhKemNhanVien;
SELECT COUNT(*) AS SoNguoiPhuThuoc FROM NguoiPhuThuoc;
SELECT COUNT(*) AS SoNhanVienCoAnh FROM NhanVien WHERE AnhDaiDien IS NOT NULL;
GO

/* ---------------- 6. CAU KIEM TRA DUNG VE SAU ----------------
   Dong nao hien ra o day la LECH giua bang NguoiPhuThuoc va cot SoNguoiPhuThuoc (cot dung tinh
   giam tru thue TNCN). Backend tu dong bo moi khi them/sua/xoa — co dong o day nghia la co ai do
   sua thang vao CSDL, hoac dong bo bi loi. Binh thuong phai TRONG. */
SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen,
       ISNULL(nv.SoNguoiPhuThuoc, 0) AS SoGhiTrenHoSo,
       (SELECT COUNT(*) FROM NguoiPhuThuoc p WHERE p.NhanVienID = nv.NhanVienID) AS SoDongThucTe
FROM NhanVien nv
WHERE ISNULL(nv.SoNguoiPhuThuoc, 0)
      <> (SELECT COUNT(*) FROM NguoiPhuThuoc p WHERE p.NhanVienID = nv.NhanVienID);
GO

PRINT '';
PRINT '=== migration_v876 XONG ===';
PRINT 'Tiep theo: copy code moi -> pm2 restart qlnoibo -> Ctrl+F5.';
PRINT 'LUU Y SAO LUU: backend\uploads_hr\ chua file goc (CCCD, hop dong) — sao luu CUNG LUC voi database.';
GO


--------------------------------------------------------------------------------------------------
/* [110/178]  migration_v877.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [110/178] migration_v877.sql';
GO

/* ================================================================================================
   migration_v877.sql   (v8.82)
   BO SUNG TRUONG DE IN HOP DONG / QUYET DINH THEO DUNG MAU CUA CONG TY
   ------------------------------------------------------------------------------------------------
   Nguyen gui 3 mau thuc te (HDLD chinh thuc, HDLD thu viec, QD tang luong) va yeu cau: "nhung cho
   ... dien theo truong o man nhap lieu, neu chua co bo sung truong nhap lieu cho khop".
   Doi chieu tung cho "..." voi du lieu dang co -> con THIEU 10 truong duoi day.

   KHONG dung den du lieu cu. Moi cot deu NULL -> hop dong / quyet dinh da nhap giu nguyen, chi la
   cac o moi de trong cho toi khi ai do dien.

   ⚠️ CAC PHU CAP MOI CHI DE IN HOP DONG — KHONG TU CHAY VAO BANG LUONG
   payroll.js tinh luong theo bo phu cap CU (PhuCapAnCa / PhuCapTrangPhuc / PhuCapXangXe /
   PhuCapDienThoai). Them PhuCapChuyenCan / PhuCapChucVu / QuyKPI vao hop dong KHONG lam payroll
   tinh them dong nao. Day la CO Y: sua payroll la dung vao cac ky luong DA CHOT.
   Muon dua vao tinh luong thi la mot viec rieng, phai tinh toi ky nao bat dau ap dung.

   ⚠️ PhuCapTrangPhuc / PhuCapDienThoai VAN GIU
   Mau cua cong ty khong in hai khoan nay, nhung chung da co du lieu va payroll.js dang dung.
   Khong xoa, khong doi — chi la mau in moi khong nhac toi.

   Chay:  SSMS tren database QLNoiBo
   Sau do: pm2 restart qlnoibo + Ctrl+F5
   ================================================================================================ */

USE QLNoiBo;
GO

IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

PRINT '=== migration_v877: truong bo sung cho mau in HRM ===';
GO

/* ---------------- 1. NhanVien: Quoc tich ----------------
   Mau HDLD co dong "Quoc tich: ...". Phan lon la 'Việt Nam' nhung van phai la o nhap, khong ghi
   cung trong mau in — cong ty may co lao dong nuoc ngoai la sai ngay. */
IF COL_LENGTH('NhanVien', 'QuocTich') IS NULL
BEGIN
    ALTER TABLE NhanVien ADD QuocTich NVARCHAR(50) NULL;
    PRINT '  + NhanVien.QuocTich';
END
ELSE PRINT '  = NhanVien.QuocTich da co';
GO

/* ---------------- 2. HopDongLaoDong: 8 cot ---------------- */
IF COL_LENGTH('HopDongLaoDong', 'NgayKy') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD NgayKy DATE NULL;
    PRINT '  + HopDongLaoDong.NgayKy (dong "Ha Noi, ngay ... thang ... nam ...")';
END
ELSE PRINT '  = HopDongLaoDong.NgayKy da co';
GO

IF COL_LENGTH('HopDongLaoDong', 'QuanLyTrucTiep') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD QuanLyTrucTiep NVARCHAR(100) NULL;
    PRINT '  + HopDongLaoDong.QuanLyTrucTiep (HD thu viec muc 1.2)';
END
ELSE PRINT '  = HopDongLaoDong.QuanLyTrucTiep da co';
GO

IF COL_LENGTH('HopDongLaoDong', 'PhuCapChuyenCan') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD PhuCapChuyenCan DECIMAL(14,2) NULL;
    PRINT '  + HopDongLaoDong.PhuCapChuyenCan (muc 3.3a)';
END
ELSE PRINT '  = HopDongLaoDong.PhuCapChuyenCan da co';
GO

IF COL_LENGTH('HopDongLaoDong', 'PhuCapChucVu') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD PhuCapChucVu DECIMAL(14,2) NULL;
    PRINT '  + HopDongLaoDong.PhuCapChucVu (muc 3.3d)';
END
ELSE PRINT '  = HopDongLaoDong.PhuCapChucVu da co';
GO

IF COL_LENGTH('HopDongLaoDong', 'QuyKPI') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD QuyKPI DECIMAL(14,2) NULL;
    PRINT '  + HopDongLaoDong.QuyKPI (muc 3.3e - quy KPI tham chieu toi da/thang)';
END
ELSE PRINT '  = HopDongLaoDong.QuyKPI da co';
GO

/* SoCongXangXe / SoCongAnTrua = SO CONG CHUAN de huong DU khoan do (Nguyen chot 2026-10-10).
   Di du so cong -> huong du so tien/thang; thieu cong -> tru theo ty le.
   DECIMAL(6,2) vi co the nua cong (26.5). */
IF COL_LENGTH('HopDongLaoDong', 'SoCongXangXe') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD SoCongXangXe DECIMAL(6,2) NULL;
    PRINT '  + HopDongLaoDong.SoCongXangXe (so cong CHUAN de huong du)';
END
ELSE PRINT '  = HopDongLaoDong.SoCongXangXe da co';
GO

IF COL_LENGTH('HopDongLaoDong', 'SoCongAnTrua') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD SoCongAnTrua DECIMAL(6,2) NULL;
    PRINT '  + HopDongLaoDong.SoCongAnTrua (so cong CHUAN de huong du)';
END
ELSE PRINT '  = HopDongLaoDong.SoCongAnTrua da co';
GO

/* TyLeThuViec: mau HD thu viec ghi "huong 85% muc luong". De thanh O NHAP thay vi ghi cung trong
   mau in — luat cho phep thoa thuan khac (toi thieu 85%), va cong ty co the doi ty le.
   CHI ap cho LUONG CO BAN; cac khoan phu cap tinh rieng, khong nhan 85% (mau ghi ro o muc 3.3e). */
IF COL_LENGTH('HopDongLaoDong', 'TyLeThuViec') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD TyLeThuViec DECIMAL(5,2) NULL;
    PRINT '  + HopDongLaoDong.TyLeThuViec (mac dinh 85, chi ap cho luong co ban)';
END
ELSE PRINT '  = HopDongLaoDong.TyLeThuViec da co';
GO

/* ---------------- 3. QuyetDinhNhanSu: Ngay ky ----------------
   Bang chi co NgayHieuLuc. Mau QD co CA HAI: dong "Ha Noi, ngay ... thang ... nam ..." (ngay ky)
   va "Thoi diem ap dung: ke tu ngay ..." (ngay hieu luc). Hai ngay nay thuong KHAC nhau. */
IF COL_LENGTH('QuyetDinhNhanSu', 'NgayKy') IS NULL
BEGIN
    ALTER TABLE QuyetDinhNhanSu ADD NgayKy DATE NULL;
    PRINT '  + QuyetDinhNhanSu.NgayKy';
END
ELSE PRINT '  = QuyetDinhNhanSu.NgayKy da co';
GO

/* ---------------- 4. DOI CHIEU SAU KHI CHAY ----------------
   Tat ca phai = 0: migration chi THEM cot rong, khong dien gi vao. */
PRINT '';
PRINT '--- Doi chieu (deu phai = 0 ngay sau khi chay) ---';
SELECT COUNT(*) AS NV_CoQuocTich FROM NhanVien WHERE QuocTich IS NOT NULL;
SELECT COUNT(*) AS HD_CoNgayKy FROM HopDongLaoDong WHERE NgayKy IS NOT NULL;
SELECT COUNT(*) AS QD_CoNgayKy FROM QuyetDinhNhanSu WHERE NgayKy IS NOT NULL;
GO

-- ---------------- 5. GOI Y DIEN NHANH DU LIEU CU (TUY CHON - KHONG TU CHAY) ----------------
-- Hop dong cu khong co ngay ky; neu muon in lai cho dep thi co the lay tam TuNgay lam ngay ky.
-- ⚠️ DAY LA SUA DU LIEU. Bo dau gach dau dong roi chay THU cau COUNT truoc; thay so hop ly moi
--    chay cau UPDATE. KHONG tu dong chay trong migration: ngay ky va ngay bat dau lam viec KHONG
--    nhat thiet trung nhau, ghi bua vao la sai ho so phap ly.
--
-- ⚠️ Dung dong comment '--' chu KHONG dung khoi /* */ cho muc nay: ben trong co chua cac cau SQL
--    mau, ma viet cap dong comment NAM TRONG mot khoi comment se DONG SOM khoi do -> phan con lai
--    thanh SQL that va chay nham. Loi nay da lam vo tao_file_cai_dat.js o v8.61.
--
--   SELECT COUNT(*) FROM HopDongLaoDong WHERE NgayKy IS NULL AND TuNgay IS NOT NULL;
--   UPDATE HopDongLaoDong SET NgayKy = TuNgay WHERE NgayKy IS NULL AND TuNgay IS NOT NULL;
--
--   SELECT COUNT(*) FROM NhanVien WHERE QuocTich IS NULL;
--   UPDATE NhanVien SET QuocTich = N'Việt Nam' WHERE QuocTich IS NULL;

PRINT '';
PRINT '=== migration_v877 XONG ===';
PRINT 'Luu y: cac phu cap moi (chuyen can / chuc vu / KPI) CHI de IN hop dong,';
PRINT '       payroll.js KHONG tu cong chung vao bang luong.';
GO


--------------------------------------------------------------------------------------------------
/* [111/178]  migration_v878.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [111/178] migration_v878.sql';
GO

/* ================================================================================================
   migration_v878.sql   (v8.85)
   MAU VAN BAN NHAN SU — cho phep tu sua noi dung mau in
   ------------------------------------------------------------------------------------------------
   Nguyen: "cac mau lien quan den nhan su them chuc nang sua file mau de chu dong".
   Truoc day 6 mau in (HDLD chinh thuc / HD thu viec / QD tang luong / QD chung / Phu luc / Thanh ly)
   deu GHI CUNG trong module.hrm.js — doi mot cau chu cung phai sua code, copy file, restart.

   Them 2 bang:
     1. MauVanBanHRM         — noi dung mau dang dung
     2. MauVanBanHRM_LichSu  — cac ban truoc do, de quay lai khi sua hong

   ⚠️ CO Y KHONG SEED NOI DUNG MAU VAO DAY
   Ban goc cua 6 mau nam trong module.hrm.js va DUOC GIU LAI lam luoi an toan:
     - Bang trong / chua chay migration  -> in bang mau goc trong code, moi thu chay y nhu cu.
     - Nguoi dung sua hong               -> nut "Khoi phuc mau goc" ghi de lai bang ban trong code.
   Seed vao CSDL se tao ra BAN SAO THU HAI cua cung mot noi dung: sua code thi CSDL khong doi theo,
   sua CSDL thi code khong doi theo — som muon hai ban troi khoi nhau va khong ai biet ban nao dung.

   ⚠️ DAY LA CHO DUY NHAT trong he thong nguoi dung nhap NOI DUNG roi he thong dem HIEN THI NGUYEN
   TRANG. Backend PHAI loc the nguy hiem (script / iframe / on* / javascript:) truoc khi luu —
   xem routes/hrm.js, ham locMauAnToan().

   Chay:  SSMS tren database QLNoiBo
   Sau do: pm2 restart qlnoibo + Ctrl+F5
   ================================================================================================ */

USE QLNoiBo;
GO

IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

PRINT '=== migration_v878: mau van ban nhan su ===';
GO

/* ---------------- 1. Mau dang dung ----------------
   MaMau khop voi khoa trong MAU_GOC o module.hrm.js — doi ben nay phai doi ben kia.
   NoiDung: NVARCHAR(MAX) vi mau hop dong chinh thuc dai hon 8000 ky tu. */
IF OBJECT_ID('MauVanBanHRM') IS NULL
BEGIN
    CREATE TABLE MauVanBanHRM (
        MaMau       NVARCHAR(50) NOT NULL PRIMARY KEY,
        TenMau      NVARCHAR(150) NULL,
        NoiDung     NVARCHAR(MAX) NOT NULL,
        PhienBan    INT NOT NULL DEFAULT 1,
        NguoiSuaID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CapNhatLuc  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT '  + Bang MauVanBanHRM';
END
ELSE PRINT '  = Bang MauVanBanHRM da co';
GO

/* ---------------- 2. Lich su cac ban truoc ----------------
   Moi lan luu mot ban moi, ban CU duoc day vao day. Backend giu 10 ban gan nhat moi mau
   (xem routes/hrm.js, hang GIU_LICH_SU) — khong gioi han thi bang nay phinh theo so lan sua. */
IF OBJECT_ID('MauVanBanHRM_LichSu') IS NULL
BEGIN
    CREATE TABLE MauVanBanHRM_LichSu (
        LichSuID    INT IDENTITY(1,1) PRIMARY KEY,
        MaMau       NVARCHAR(50) NOT NULL,
        NoiDung     NVARCHAR(MAX) NOT NULL,
        PhienBan    INT NOT NULL,
        NguoiSuaID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CapNhatLuc  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_MauVanBanHRM_LichSu_Ma ON MauVanBanHRM_LichSu(MaMau, LichSuID DESC);
    PRINT '  + Bang MauVanBanHRM_LichSu';
END
ELSE PRINT '  = Bang MauVanBanHRM_LichSu da co';
GO

/* ---------------- 3. DANG KY CHUC NANG 'mauvanban' VAO MA TRAN PHAN QUYEN ----------------
   Tab moi trong getTabs() ma khong them mot dong o day la khong ai tick/bo tick duoc trong man
   "Ma tran phan quyen" — danh sach chuc nang o man do doc tu BANG ChucNang, khong doc tu frontend.
   (Bai hoc v8.70: deploy xong Nguyen bao "phan quyen khong co khuyen mai".)

   MaChucNang PHAI khop TUNG KY TU voi key cua tab trong frontend/js/module.hrm.js: 'mauvanban'.
   MacDinhCho khong truyen -> DEFAULT 1, giong moi tab khac cua HRM. Muon chan thi vao bo tick.
   Idempotent: chay lai nhieu lan deu an toan. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    IF NOT EXISTS (SELECT 1 FROM ChucNang WHERE ModuleCode = N'HRM' AND MaChucNang = N'mauvanban')
    BEGIN
        DECLARE @tt INT = (SELECT ISNULL(MAX(ThuTu), 0) + 1 FROM ChucNang WHERE ModuleCode = N'HRM');
        INSERT INTO ChucNang (ModuleCode, MaChucNang, TenChucNang, ThuTu)
        VALUES (N'HRM', N'mauvanban', N'Mau van ban', @tt);
        PRINT '  + ChucNang HRM/mauvanban';
    END
    ELSE PRINT '  = ChucNang HRM/mauvanban da co';
END
ELSE PRINT '  = Chua co bang ChucNang, bo qua phan quyen theo chuc nang';
GO

/* ---------------- 4. DOI CHIEU SAU KHI CHAY ----------------
   Ca hai = 0 la dung: chua ai sua mau nao, moi ban in van dung mau goc trong code. */
PRINT '';
PRINT '--- Doi chieu (ca hai phai = 0 ngay sau khi chay) ---';
SELECT COUNT(*) AS SoMauDaSua FROM MauVanBanHRM;
SELECT COUNT(*) AS SoBanLichSu FROM MauVanBanHRM_LichSu;
GO

PRINT '';
PRINT '=== migration_v878 XONG ===';
PRINT 'Mau goc van nam trong module.hrm.js. Bang nay chi giu BAN DA SUA.';
PRINT 'Nut "Khoi phuc mau goc" o man Mau van ban se xoa dong tuong ung -> quay ve ban trong code.';
GO


--------------------------------------------------------------------------------------------------
/* [112/178]  migration_v879.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [112/178] migration_v879.sql';
GO

/* ================================================================================================
   migration_v879.sql   (v8.91)
   DON GIA TRA cho phieu xuat vai TRA NHA CUNG CAP
   ------------------------------------------------------------------------------------------------
   Nguyen 2026-10-15: "Phieu xuat kho vai, tra nha cung cap: bo cot Kieu, chi can cot Ma cay va
   So kg, them cot Don gia." — chot: don gia GO TAY duoc, de trong thi lay gia nhap cua chinh cay do.

   Truoc day cong no NCC khi tra hang luon lay VaiCay.DonGiaNhap, co y de "khong ai phai go, khong
   the lech voi luc nhap" (xem routes/congno.js). Nay cho go de xu ly truong hop thoa thuan tra lai
   gia khac gia mua.

   ⚠️ NULL = DUNG GIA NHAP NHU CU. Day la diem mau chot de DU LIEU CU KHONG DOI SO:
   moi dong phieu xuat da co deu NULL => cong no tinh y het truoc khi chay migration nay.
   Vi vay cot phai NULL, KHONG duoc DEFAULT 0 — default 0 la moi phieu tra NCC cu bong dung
   giam no 0 dong, cong no NCC nhay vot ma khong ai hieu tai sao.

   Chay:  SSMS tren database QLNoiBo
   Sau do: pm2 restart qlnoibo + Ctrl+F5
   ================================================================================================ */

USE QLNoiBo;
GO

IF DB_NAME() <> N'QLNoiBo'
BEGIN
    RAISERROR (N'!! DANG KHONG O DATABASE QLNoiBo. Chon dung database roi chay lai.', 20, 1) WITH LOG;
    SET NOEXEC ON;
END
GO

PRINT '=== migration_v879: don gia tra NCC tren phieu xuat vai ===';
GO

/* ---------------- 1. Cot DonGiaTra ----------------
   DECIMAL(18,2) — RONG HON `VaiCay.DonGiaNhap` (DECIMAL(14,2)) mot chut, co y: COALESCE giua hai cot
   se lay kieu rong hon nen khong bao gio tran so. Khong thu hep xuong 14,2 de khoi phai nghi lai. */
IF COL_LENGTH('PhieuXuatVaiChiTiet', 'DonGiaTra') IS NULL
BEGIN
    ALTER TABLE PhieuXuatVaiChiTiet ADD DonGiaTra DECIMAL(18,2) NULL;
    PRINT '  + Cot PhieuXuatVaiChiTiet.DonGiaTra';
END
ELSE PRINT '  = Cot PhieuXuatVaiChiTiet.DonGiaTra da co';
GO

/* ---------------- 2. DOI CHIEU SAU KHI CHAY ----------------
   So dong co DonGiaTra phai = 0 ngay sau khi chay: chua ai go gia nao, moi phieu cu van dung
   gia nhap. Neu khac 0 ngay lan dau chay thi dung lai va xem lai. */
PRINT '';
PRINT '--- Doi chieu (phai = 0 ngay sau khi chay) ---';
SELECT COUNT(*) AS SoDongDaGoDonGiaTra FROM PhieuXuatVaiChiTiet WHERE DonGiaTra IS NOT NULL;
GO

/* Cong no NCC tu phan "tra hang ve" TRUOC va SAU migration phai y het nhau (vi tat ca deu NULL).
   Chay cau nay TRUOC khi chay migration va SAU khi chay, hai ket qua phai trung tung dong. */
PRINT '';
PRINT '--- Tien tra hang ve NCC theo tung nha (dung de doi chieu truoc/sau) ---';
SELECT px.NCC_ID, SUM(ISNULL(ct.KGXuat, 0) * ISNULL(vc.DonGiaNhap, 0)) AS TienTraVe
FROM PhieuXuatVai px
JOIN PhieuXuatVaiChiTiet ct ON ct.PhieuXuatID = px.PhieuXuatID
JOIN VaiCay vc ON vc.CayID = ct.CayID
WHERE px.LaTraNCC = 1 AND px.NCC_ID IS NOT NULL
GROUP BY px.NCC_ID
ORDER BY px.NCC_ID;
GO

PRINT '';
PRINT '=== migration_v879 XONG ===';
PRINT 'DonGiaTra NULL = dung VaiCay.DonGiaNhap nhu truoc. Du lieu cu KHONG doi so.';
GO


--------------------------------------------------------------------------------------------------
/* [113/178]  migration_v880.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [113/178] migration_v880.sql';
GO

/* ================================================================================================
   migration_v880.sql   (v8.93)  —  SƠ ĐỒ CẮT KHAI KIỂU: THÂN (Chính) HAY PHỐI
   ------------------------------------------------------------------------------------------------
   Nguyen 2026-10-19, lệnh DH2608073: sổ cắt giấy ĐEN02 30 lớp × 5 = 150, QC hiện 250.

   Nguyên nhân (tái hiện được đúng 250 bằng kiem_tra_sl_cat_theo_mau.sql):
     Cây 2DA-DEN02190926002 được XUẤT HAI LẦN cho cùng lệnh — một phiếu khai 'Chính' (cắt thân,
     sơ đồ 6251, 11 lớp) và một phiếu khai 'Phối' (cắt bo, sơ đồ 6252, 20 lớp). Luật v8.71 gắn
     Kiểu cho CÂY ("có ít nhất một dòng Chính → tính ở mọi nơi") nên 20 lớp cắt bo cũng bị cộng
     vào thành phẩm: 150 + 100 = 250. Tàn 43 cùng lệnh bị y hệt (30 thay vì 180... ngược lại).

   Thiếu một thông tin: LẦN CẮT này là thân hay phối. Nơi đặt tự nhiên nhất là SƠ ĐỒ — tổ cắt
   đã chọn sơ đồ khi ghi sổ cắt; một sơ đồ cắt thân hoặc cắt phối, không lẫn.

   Cột mới:  DonHangChiTietSoDo.Kieu  NVARCHAR(10) NULL   — N'Chính' / N'Phối' / NULL
     NULL  = chưa khai = hệ thống dùng luật cũ theo cây (mọi sơ đồ hiện có đều NULL → KHÔNG đổi
             bất kỳ con số nào đã hiện cho tới khi người dùng tự khai).
     Chính = MỌI dòng sổ cắt của sơ đồ này tính vào thành phẩm, bất kể Kiểu trên phiếu xuất.
     Phối  = KHÔNG dòng nào của sơ đồ này tính vào thành phẩm.

   Đây là cột `Kieu` THỨ TƯ trong hệ (ChiDinhVaiSX.Kieu, DonHangChiTietVai.Kieu,
   PhieuXuatVaiChiTiet.KieuVai, và nay DonHangChiTietSoDo.Kieu) — cùng hai giá trị.

   Chạy:  SSMS trên database QLNoiBo. Có guard, chạy lại vô hại. Sau đó pm2 restart + Ctrl+F5.
   KHÔNG backfill: hệ thống không thể biết sơ đồ nào là phối — người dùng khai ở Ra lệnh SX >
   Sơ đồ > Sửa. Với DH2608073: sơ đồ 6251 = Chính, 6252 = Phối.
   ================================================================================================ */
USE QLNoiBo;
GO
PRINT '=== migration_v880: DonHangChiTietSoDo.Kieu (so do cat than / phoi) ===';
GO

IF COL_LENGTH('DonHangChiTietSoDo', 'Kieu') IS NULL
BEGIN
    ALTER TABLE DonHangChiTietSoDo ADD Kieu NVARCHAR(10) NULL;
    PRINT '  + Cot DonHangChiTietSoDo.Kieu';
END
ELSE PRINT '  = Cot DonHangChiTietSoDo.Kieu da co';
GO

/* Chi nhan dung hai gia tri (hoac NULL) — cung tap voi PhieuXuatVaiChiTiet.KieuVai. */
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_DonHangChiTietSoDo_Kieu')
BEGIN
    ALTER TABLE DonHangChiTietSoDo WITH CHECK
      ADD CONSTRAINT CK_DonHangChiTietSoDo_Kieu CHECK (Kieu IS NULL OR Kieu IN (N'Chính', N'Phối'));
    PRINT '  + Rang buoc CK_DonHangChiTietSoDo_Kieu';
END
ELSE PRINT '  = Rang buoc CK_DonHangChiTietSoDo_Kieu da co';
GO

/* ---------- 2. INDEX cho luật B ----------
   Luật B (utils/cayThanhPham.js) là hai NOT EXISTS lồng nhau, tương quan theo từng dòng sổ cắt, và
   ở Danh sách lệnh SX nó chạy cho MỌI lệnh mỗi lần mở trang. Các cột nó dò (PhieuXuatVaiChiTiet.CayID,
   PhieuXuatVai.DonHangID, TienDoCatChiTietCay.TienDoID, TienDoSanXuat StageID+DonHangID) đều là khóa
   ngoại KHÔNG có index — SQL Server không tự tạo index cho FK. Không có 4 index này thì trang danh
   sách lệnh SX sẽ chậm dần theo số dòng sổ cắt lịch sử. Index chỉ đọc nhanh hơn, không đổi dữ liệu. */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_PXVCT_CayID' AND object_id = OBJECT_ID('PhieuXuatVaiChiTiet'))
BEGIN
    CREATE INDEX IX_PXVCT_CayID ON PhieuXuatVaiChiTiet (CayID) INCLUDE (PhieuXuatID, KieuVai);
    PRINT '  + Index IX_PXVCT_CayID';
END ELSE PRINT '  = Index IX_PXVCT_CayID da co';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_PXV_DonHangID' AND object_id = OBJECT_ID('PhieuXuatVai'))
BEGIN
    CREATE INDEX IX_PXV_DonHangID ON PhieuXuatVai (DonHangID);
    PRINT '  + Index IX_PXV_DonHangID';
END ELSE PRINT '  = Index IX_PXV_DonHangID da co';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_TDCCTC_TienDoID' AND object_id = OBJECT_ID('TienDoCatChiTietCay'))
BEGIN
    CREATE INDEX IX_TDCCTC_TienDoID ON TienDoCatChiTietCay (TienDoID) INCLUDE (CayID, SoLuongLop, HeSoQuyDoi);
    PRINT '  + Index IX_TDCCTC_TienDoID';
END ELSE PRINT '  = Index IX_TDCCTC_TienDoID da co';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_TDSX_Stage_Don' AND object_id = OBJECT_ID('TienDoSanXuat'))
BEGIN
    CREATE INDEX IX_TDSX_Stage_Don ON TienDoSanXuat (StageID, DonHangID) INCLUDE (SoDoID);
    PRINT '  + Index IX_TDSX_Stage_Don';
END ELSE PRINT '  = Index IX_TDSX_Stage_Don da co';
GO

/* ---------- Đối chiếu: sơ đồ nào đang có cây bị xuất CẢ Chính lẫn Phối cho cùng lệnh ----------
   Đây là đúng dấu hiệu của DH2608073. Lệnh nào có mặt ở đây thì nên khai Kiểu cho các sơ đồ của nó. */
SELECT d.MaDH, sd.ID AS SoDoID, sd.MaRap, sd.Kieu AS KieuSoDo,
       COUNT(DISTINCT cc.CayID) AS SoCayHaiKieu
FROM DonHangChiTietSoDo sd
JOIN DonHangSanXuat d ON d.DonHangID = sd.DonHangID
JOIN TienDoSanXuat t ON t.SoDoID = sd.ID
JOIN TienDoCatChiTietCay cc ON cc.TienDoID = t.TienDoID
WHERE EXISTS (SELECT 1 FROM PhieuXuatVaiChiTiet px JOIN PhieuXuatVai p ON p.PhieuXuatID = px.PhieuXuatID
              WHERE px.CayID = cc.CayID AND p.DonHangID = d.DonHangID AND px.KieuVai = N'Chính')
  AND EXISTS (SELECT 1 FROM PhieuXuatVaiChiTiet px JOIN PhieuXuatVai p ON p.PhieuXuatID = px.PhieuXuatID
              WHERE px.CayID = cc.CayID AND p.DonHangID = d.DonHangID AND px.KieuVai = N'Phối')
GROUP BY d.MaDH, sd.ID, sd.MaRap, sd.Kieu
ORDER BY d.MaDH, sd.ID;
GO


--------------------------------------------------------------------------------------------------
/* [114/178]  migration_v881.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [114/178] migration_v881.sql';
GO

/* ================================================================================================
   migration_v881.sql   (v8.94)  —  ẢNH CHO DANH MỤC MÀU SẮC
   ------------------------------------------------------------------------------------------------
   Nguyen 2026-10-21: "danh mục màu sắc thêm trường tải ảnh lên. khi xuất kho cũng thể hiện thêm cột
   hình ảnh, thẻ kho vải cũng thêm cột hình ảnh"

   Cột mới:  MauSac.AnhMau NVARCHAR(500) NULL  — đường dẫn ảnh dạng /uploads/<file>, cùng cơ chế với
   AnhSanPham / AnhCay / DonHangChiTietVai.AnhMau (upload qua /api/upload, thu nhỏ qua /anh/<cạnh>/).
   NULL = chưa có ảnh, mọi màn hiện ô trống. Không backfill.

   ⚠️ /uploads/ là thư mục CÔNG KHAI (catalogue dùng) — ảnh màu vải không nhạy cảm, để đó được.

   Chạy: SSMS trên database QLNoiBo. Có guard. Sau đó pm2 restart + Ctrl+F5.
   ================================================================================================ */
USE QLNoiBo;
GO
PRINT '=== migration_v881: MauSac.AnhMau ===';
GO
IF COL_LENGTH('MauSac', 'AnhMau') IS NULL
BEGIN
    ALTER TABLE MauSac ADD AnhMau NVARCHAR(500) NULL;
    PRINT '  + Cot MauSac.AnhMau';
END
ELSE PRINT '  = Cot MauSac.AnhMau da co';
GO


--------------------------------------------------------------------------------------------------
/* [115/178]  migration_v882.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [115/178] migration_v882.sql';
GO

/* ================================================================================================
   migration_v882.sql   (v8.95)  —  CHI PHÍ CHUNG MẶC ĐỊNH CHO MỌI LỆNH SX + mốc chốt giá thành
   ------------------------------------------------------------------------------------------------
   Nguyen 2026-10-22: "thay đổi trong tính giá thành sản phẩm. sau khi cập nhật công đoạn QC lấy số
   lượng của QC để tính giá thành. Khi công đoạn QC cập nhật tiến độ xong sẽ tự ra giá thành lệnh sản
   xuất đó. bên tính giá thành sẽ có cài đặt phần chi phí chung chung tất cả lệnh sản xuất"

   Ba quyết định đã chốt với Nguyen (AskUserQuestion 2026-10-22):
     · Thời điểm: khi lệnh RỜI công đoạn QC (đủ số cắt hoặc tích "Đã hoàn thành") — không phải mỗi đợt.
     · Chi phí chung: lệnh CÓ khai riêng (ChiPhiChungDonHang) thì dùng riêng, BỎ phần chung;
       lệnh chưa khai gì thì dùng bảng chung này. Không bao giờ cộng hai lần.
     · Kết quả: nạp vào GiaVonHangHoa như v8.90 (luật "chỉ ghi đè khi cùng lệnh SX" giữ nguyên).

   1. ChiPhiChungMacDinh — giống hệt ChiPhiChungDonHang nhưng KHÔNG có DonHangID. SoTien là tiền
      cho MỘT sản phẩm (cùng nghĩa với ChiPhiChungDonHang từ v7.89).
   2. DonHangSanXuat.GiaThanhChot / GiaThanhChotSL / GiaThanhChotNgay — MỐC đã chốt lúc QC xong, để
      màn giá thành nói được "lúc QC xong là X, tính lại bây giờ là Y" khi ai đó thêm chi phí sau.
      NULL = chưa chốt. Không backfill: lệnh đã qua QC trước bản này chốt bằng nút trên màn giá thành.

   Chạy: SSMS trên database QLNoiBo. Có guard. Sau đó pm2 restart + Ctrl+F5.
   ================================================================================================ */
USE QLNoiBo;
GO
PRINT '=== migration_v882: ChiPhiChungMacDinh + moc chot gia thanh ===';
GO

IF OBJECT_ID('ChiPhiChungMacDinh', 'U') IS NULL
BEGIN
    CREATE TABLE ChiPhiChungMacDinh (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        TenChiPhi NVARCHAR(200) NOT NULL,
        SoTien    DECIMAL(18,2) NOT NULL DEFAULT 0,   -- đ / 1 sản phẩm
        GhiChu    NVARCHAR(500) NULL,
        ThuTu     INT NULL,
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT '  + Bang ChiPhiChungMacDinh';
END
ELSE PRINT '  = Bang ChiPhiChungMacDinh da co';
GO

IF COL_LENGTH('DonHangSanXuat', 'GiaThanhChot') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD
        GiaThanhChot     DECIMAL(18,2) NULL,   -- gia thanh 1 SP (cai) tai thoi diem chot
        GiaThanhChotSL   DECIMAL(18,4) NULL,   -- mau so da dung (SL QC)
        GiaThanhChotNgay DATETIME2     NULL;
    PRINT '  + Cot DonHangSanXuat.GiaThanhChot / GiaThanhChotSL / GiaThanhChotNgay';
END
ELSE PRINT '  = Cot GiaThanhChot da co';
GO


--------------------------------------------------------------------------------------------------
/* [116/178]  migration_v883.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [116/178] migration_v883.sql';
GO

/* ================================================================================================
   migration_v883.sql   (v8.96)  —  ẢNH TỪNG CÂY VẢI  (VaiCay.AnhCay)
   ------------------------------------------------------------------------------------------------
   Nguyen 2026-10-22: "tồn kho cây vải bổ sung hình ảnh cây vải vào mã cây có sẵn. phiếu nhập kho vải
   thêm cột tải ảnh lên thay vì ảnh ở danh mục màu sắc. cột ảnh ở tồn cây và phiếu xuất lấy theo ảnh
   ở phiếu nhập"

   Ảnh gắn với CÂY (mỗi cây một ảnh, chụp lúc nhập kho hoặc bổ sung ở Tồn theo cây), không phải với
   màu. MauSac.AnhMau (v8.94) GIỮ làm ảnh lùi: cây chưa có ảnh riêng thì hiện ảnh màu; cây có ảnh thì
   ảnh cây thắng. Tab "Tồn kho vải" (theo mã) không có cây để gắn nên vẫn hiện ảnh màu.

   Cột mới: VaiCay.AnhCay NVARCHAR(500) NULL — đường dẫn /uploads/<file>. Không backfill.
   Chạy: SSMS trên database QLNoiBo. Có guard. Sau đó pm2 restart + Ctrl+F5.
   ================================================================================================ */
USE QLNoiBo;
GO
PRINT '=== migration_v883: VaiCay.AnhCay ===';
GO
IF COL_LENGTH('VaiCay', 'AnhCay') IS NULL
BEGIN
    ALTER TABLE VaiCay ADD AnhCay NVARCHAR(500) NULL;
    PRINT '  + Cot VaiCay.AnhCay';
END
ELSE PRINT '  = Cot VaiCay.AnhCay da co';
GO


--------------------------------------------------------------------------------------------------
/* [117/178]  migration_v884.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [117/178] migration_v884.sql';
GO

/* ================================================================================================
   migration_v884.sql   (v9.08)  —  HÀNG MẪU: ĐÁNH DẤU "KHÁCH MUA LUÔN" Ở CẤP DÒNG
   ------------------------------------------------------------------------------------------------
   Nguyen 2026-10-27: "những mẫu khách mua luôn thì xử lý như thế nào để theo dõi" → chốt: đánh dấu
   "đã chốt bán" ở CẤP DÒNG (PhieuBanHangChiTiet), theo SỐ LƯỢNG.

   VÌ SAO KHÔNG ĐỤNG TIỀN / TỒN: phiếu "Gửi mẫu" vốn là phiếu bán hàng bình thường có cờ
   PhieuBanHang.LaHangMau (migration_v693) — nó ĐÃ trừ tồn và ĐÃ ghi công nợ đủ giá. Khách mua luôn
   nghĩa là KHÔNG CÒN GÌ PHẢI LÀM về số liệu; chỉ còn một việc: cho dòng đó RỜI sổ "Hàng mẫu ở
   khách", vì sổ ấy chỉ biết trừ khi có phiếu nhập lại. Nên 3 cột dưới đây thuần TRẠNG THÁI THEO DÕI,
   không tham gia bất kỳ phép tính tiền hay tồn kho nào.

   🔴 HỆ QUẢ PHẢI NHỚ: từ v9.08 công thức dùng chung ở utils/dongDaBanChoKhach.js đổi thành
        Còn ở khách / Còn trả được = SoLuongCai − DaTraCai − MauDaChotCai
      Tức dòng đã chốt bán thì KHÔNG trả lại được nữa (đúng: hàng đã bán đứt). Hai màn Sổ hàng mẫu
      và Phiếu nhập lại dùng CHUNG một công thức nên không thể lệch nhau.

   Cột mới (PhieuBanHangChiTiet) — đều NULL được, không backfill, dữ liệu cũ giữ nguyên:
     MauDaChotCai   INT            — số CÁI khách mua luôn (cùng đơn vị với SoLuongCai, KHÔNG phải Ri)
     MauChotNgay    DATE           — ngày chốt, để tính "gửi bao lâu thì chốt"
     MauChotGhiChu  NVARCHAR(200)  — lý do / người chốt, tự do

   Chạy: SSMS trên database QLNoiBo. Có guard, chạy lại nhiều lần vô hại. Sau đó pm2 restart + Ctrl+F5.
   ================================================================================================ */
USE QLNoiBo;
GO
PRINT '=== migration_v884: PhieuBanHangChiTiet — chot ban hang mau ===';
GO
IF COL_LENGTH('PhieuBanHangChiTiet', 'MauDaChotCai') IS NULL
BEGIN
    ALTER TABLE PhieuBanHangChiTiet ADD MauDaChotCai INT NULL;
    PRINT '  + Cot PhieuBanHangChiTiet.MauDaChotCai';
END
ELSE PRINT '  = Cot PhieuBanHangChiTiet.MauDaChotCai da co';
GO
IF COL_LENGTH('PhieuBanHangChiTiet', 'MauChotNgay') IS NULL
BEGIN
    ALTER TABLE PhieuBanHangChiTiet ADD MauChotNgay DATE NULL;
    PRINT '  + Cot PhieuBanHangChiTiet.MauChotNgay';
END
ELSE PRINT '  = Cot PhieuBanHangChiTiet.MauChotNgay da co';
GO
IF COL_LENGTH('PhieuBanHangChiTiet', 'MauChotGhiChu') IS NULL
BEGIN
    ALTER TABLE PhieuBanHangChiTiet ADD MauChotGhiChu NVARCHAR(200) NULL;
    PRINT '  + Cot PhieuBanHangChiTiet.MauChotGhiChu';
END
ELSE PRINT '  = Cot PhieuBanHangChiTiet.MauChotGhiChu da co';
GO
PRINT '=== xong migration_v884 ===';
GO


--------------------------------------------------------------------------------------------------
/* [118/178]  migration_v885.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [118/178] migration_v885.sql';
GO

/* ================================================================================================
   MIGRATION v8.85 (app v9.23) — TACH THEO "MAU" (bien the) MA VAN CHUNG MOT DAI SIZE

   Yeu cau Nguyen (2026-11-05): *"Mot so lenh san xuat toi muon tach lam 2 mau tu khau cat nhung van
   cung dai size"* — vi du da nghe: *"lenh ra ao coc size 2-7, ghi chu mau 1 in cho, mau 2 in tho"*.
   Chot qua hoi dap:
     · Hai "mau" = hai BIEN THE cua cung san pham (khac hinh in), CUNG bo size.
     · VAI CAT CHUNG mot ban — so cat GIU NGUYEN, khong tach.
     · Tu cac cong doan sau (May/QC/Dong goi/Kho nhap/In theu/Gia cong): moi MAU hien 2 DONG,
       moi mau mot dong.

   ⚠️ VI SAO KHONG TAO BANG MOI: cau truc "nhieu dong theo mot chieu phu" DA CO SAN tu v8.59
   (DonHangDaiSize + cot DaiSizeID o 4 bang tien do + 3 bang don gia v8.60). Them bang thu hai la
   phai nhan doi moi cho no dong (dongNhapList, slTheoMauDai, gate in theu/gia cong, bang ke, luong
   gia cong...). Nen chi them MOT COT NHAN LOAI vao chinh bang do.

   KHAC BIET DUY NHAT giua hai kieu nam o RANG BUOC HE SO (tang ung dung kiem, khong phai CHECK o DB
   vi he so doi chieu nam o BANG KHAC — so cat):
     · LoaiTach = 'DAI' (mac dinh, nhu cu): TONG he so cac dong = he so hieu luc.
         2-7 (6) + 8-12 (5) = 11   -> mot lop cat ra 11 cai, chia lam hai dai.
     · LoaiTach = 'MAU' (moi): MOI dong mang DUNG he so hieu luc (khong cong don).
         "Mau 1 in cho" (6) va "Mau 2 in tho" (6) -> ca hai cung dai 2-7, cung 6 cai/ri.
       Vai cat chung nen SL tu Cat cua moi dong = SL CA MAU; man hinh phai ghi ro dieu do.

   AN TOAN: cot co DEFAULT N'DAI' va backfill cho dong cu -> moi lenh dang tach dai giu nguyen hanh
   vi. Khong xoa, khong sua du lieu nao khac. Lui lai duoc bang ALTER TABLE ... DROP COLUMN LoaiTach.

   CHAY 1 LAN. Neu pm2 dang chay thi PHAI restart lai sau khi chay migration.
   ================================================================================================ */

IF COL_LENGTH('DonHangDaiSize', 'LoaiTach') IS NULL
BEGIN
    ALTER TABLE DonHangDaiSize ADD LoaiTach NVARCHAR(10) NOT NULL
        CONSTRAINT DF_DonHangDaiSize_LoaiTach DEFAULT N'DAI';
    PRINT N'Da them cot DonHangDaiSize.LoaiTach (mac dinh DAI).';
END ELSE PRINT N'Cot DonHangDaiSize.LoaiTach da ton tai, bo qua.';
GO

/* Dong cu (neu co dong nao NULL do duoc them truoc bang duong khac) -> ve DAI. */
UPDATE DonHangDaiSize SET LoaiTach = N'DAI'
 WHERE LoaiTach IS NULL OR LTRIM(RTRIM(LoaiTach)) = N'';
GO

/* Chi nhan hai gia tri. CHECK nay an toan vi chi nhin MOT cot cua CHINH bang nay. */
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_DonHangDaiSize_LoaiTach')
BEGIN
    ALTER TABLE DonHangDaiSize WITH CHECK
        ADD CONSTRAINT CK_DonHangDaiSize_LoaiTach CHECK (LoaiTach IN (N'DAI', N'MAU'));
    PRINT N'Da them CHECK CK_DonHangDaiSize_LoaiTach.';
END ELSE PRINT N'CHECK CK_DonHangDaiSize_LoaiTach da ton tai, bo qua.';
GO

PRINT N'migration_v885.sql hoan tat. NHO: pm2 restart qlnoibo.';
GO

/* ================================================================================================
   KIEM TRA SAU KHI CHAY:

   -- (a) Phai ra OK
   SELECT CASE WHEN COL_LENGTH('DonHangDaiSize','LoaiTach') IS NULL THEN N'THIEU' ELSE N'OK' END AS Cot_LoaiTach;

   -- (b) Moi dong cu phai la DAI (khong dong nao thanh MAU ngoai y muon)
   SELECT LoaiTach, COUNT(*) AS SoDong FROM DonHangDaiSize GROUP BY LoaiTach;
   ================================================================================================ */

GO


--------------------------------------------------------------------------------------------------
/* [119/178]  migration_v886.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [119/178] migration_v886.sql';
GO

/* ================================================================================================
   MIGRATION v8.86 (app v9.32) — PHIẾU CHI CHO NHÂN VIÊN + TẠM ỨNG TRỪ LƯƠNG

   Nguyen 2026-11-06: *"phiếu chi nếu chọn chi cho nhân viên hiển thị list nhân viên. chọn tạm ứng
   thì ghi nhận vào bảng lương tháng đó để trừ lương"*.

   Chốt qua hỏi đáp:
     · Tạm ứng trên bảng lương = **TỰ TÍNH từ phiếu chi** (ô sửa tay thành chỉ đọc).
     · Phiếu chi có ô **"Trừ vào lương tháng"**, mặc định = tháng của ngày chi.
     · Chi cho nhân viên có **nhiều loại**; CHỈ loại 'TamUng' mới trừ lương.

   🔴 VÌ SAO PHẢI TỰ TÍNH, KHÔNG GHI THẲNG VÀO BẢNG LƯƠNG:
   routes/payroll.js (POST /bangluong/tinh) làm: DELETE toàn bộ BangLuongChiTiet của tháng rồi
   INSERT lại với TamUng = 0. Nếu tạm ứng được GHI vào bảng lương lúc lập phiếu chi thì chỉ cần ai
   đó bấm "Tính lương" lại một lần là **tạm ứng bay sạch và ThucLinh tăng đúng bằng số đã ứng** —
   tức TRẢ THỪA TIỀN, không một thông báo nào. Đúng họ lỗi `DaTraCai` về 0 ở v7.59.
   ⇒ Nguồn sự thật là PHIẾU CHI. Bảng lương cộng lại từ đó mỗi lần tính; tính bao nhiêu lần cũng đúng.

   Cột LoaiDoiTuong của PhieuChi vốn đã nhận giá trị N'NhanVien' (xem mặc định khi tạo bảng), chỉ
   thiếu chỗ lưu LÀ AI và trừ vào tháng nào.

   AN TOÀN: chỉ THÊM cột NULL, không sửa/xóa dữ liệu nào. Phiếu chi cũ giữ nguyên.
   CHẠY 1 LẦN. pm2 restart sau khi chạy.
   ================================================================================================ */

IF COL_LENGTH('PhieuChi', 'NhanVienID') IS NULL
BEGIN
    ALTER TABLE PhieuChi ADD NhanVienID INT NULL
        CONSTRAINT FK_PhieuChi_NhanVien FOREIGN KEY REFERENCES NhanVien(NhanVienID);
    PRINT N'  + Cot PhieuChi.NhanVienID';
END ELSE PRINT N'  = Cot PhieuChi.NhanVienID da co';
GO

/* Loại chi cho nhân viên. CHỈ N'TamUng' mới trừ lương — các loại khác là chi phí bình thường.
   Để NVARCHAR tự do (không CHECK) vì danh sách loại còn có thể thêm; ứng dụng kiểm. */
IF COL_LENGTH('PhieuChi', 'LoaiChiNV') IS NULL
BEGIN
    ALTER TABLE PhieuChi ADD LoaiChiNV NVARCHAR(20) NULL;
    PRINT N'  + Cot PhieuChi.LoaiChiNV (TamUng / HoanUng / CongTacPhi / ThuongTienMat / Khac)';
END ELSE PRINT N'  = Cot PhieuChi.LoaiChiNV da co';
GO

/* Trừ vào lương tháng nào. Mặc định ứng dụng điền theo ngày chi, nhưng cho sửa:
   ứng ngày 28/11 có thể muốn trừ vào lương tháng 12. */
IF COL_LENGTH('PhieuChi', 'TruLuongNam') IS NULL
BEGIN
    ALTER TABLE PhieuChi ADD TruLuongNam SMALLINT NULL, TruLuongThang TINYINT NULL;
    PRINT N'  + Cot PhieuChi.TruLuongNam / TruLuongThang';
END ELSE PRINT N'  = Cot PhieuChi.TruLuongNam da co';
GO

/* Bảng lương mỗi lần tính phải cộng tạm ứng theo (nhân viên, năm, tháng) — index cho việc đó. */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_PhieuChi_TamUngNV')
BEGIN
    CREATE INDEX IX_PhieuChi_TamUngNV ON PhieuChi(NhanVienID, TruLuongNam, TruLuongThang)
        INCLUDE (SoTien, LoaiChiNV);
    PRINT N'  + Index IX_PhieuChi_TamUngNV';
END ELSE PRINT N'  = Index IX_PhieuChi_TamUngNV da co';
GO

PRINT N'migration_v886.sql hoan tat. NHO: pm2 restart qlnoibo.';
GO

/* ================================================================================================
   KIEM TRA SAU KHI CHAY:

   -- (a) Ba cot phai co
   SELECT CASE WHEN COL_LENGTH('PhieuChi','NhanVienID')   IS NULL THEN N'THIEU' ELSE N'OK' END AS NhanVienID,
          CASE WHEN COL_LENGTH('PhieuChi','LoaiChiNV')    IS NULL THEN N'THIEU' ELSE N'OK' END AS LoaiChiNV,
          CASE WHEN COL_LENGTH('PhieuChi','TruLuongThang')IS NULL THEN N'THIEU' ELSE N'OK' END AS TruLuongThang;

   -- (b) Phieu chi cu khong bi dong vao (tat ca phai NULL)
   SELECT COUNT(*) AS SoPhieuCu_CoNhanVien FROM PhieuChi WHERE NhanVienID IS NOT NULL;

   -- (c) Sau khi dung mot thoi gian: tam ung thang nay theo nhan vien
   SELECT nv.MaNhanVien, nv.HoTen, SUM(pc.SoTien) AS TamUng, COUNT(*) AS SoPhieu
   FROM PhieuChi pc JOIN NhanVien nv ON nv.NhanVienID = pc.NhanVienID
   WHERE pc.LoaiChiNV = N'TamUng' AND pc.TruLuongNam = YEAR(GETDATE()) AND pc.TruLuongThang = MONTH(GETDATE())
   GROUP BY nv.MaNhanVien, nv.HoTen ORDER BY nv.HoTen;
   ================================================================================================ */

GO


--------------------------------------------------------------------------------------------------
/* [120/178]  migration_v887.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [120/178] migration_v887.sql';
GO

/* ==================================================================================================
   migration_v887.sql  (v9.35)  —  NOI DUNG CONG VIEC CUA HOP DONG LAO DONG

   Nguyen 2026-11-09: "ky hop dong them truong noi dung cong viec de nhap tay va gan vao muc 1.5
   cua mau hop dong, vi moi nguoi 1 noi dung cu the khac nhau".

   Dat o HopDongLaoDong chu KHONG o NhanVien: noi dung cong viec thuoc ve MOT BAN HOP DONG cu the.
   Cung mot nguoi ky HD thu viec roi HD chinh thuc roi tai ky se co noi dung khac nhau, va ban IN
   phai giu dung noi dung cua ban hop dong DANG IN, khong phai trang thai hien tai cua nhan vien.

   NVARCHAR(MAX) vi day la doan van nhieu dong (khac GhiChu NVARCHAR(500), von dang dung viec khac
   va KHONG he in ra hop dong).

   NULL duoc phep: hop dong cu khong co noi dung rieng van in binh thuong — ban in lui ve dung cau
   goc cua muc 1.5 (xem bienChoHopDong trong frontend/js/module.hrm.js).

   🔴 CHAY TRUOC `pm2 restart qlnoibo`. Route hop dong do cot bang COL_LENGTH moi lan luu (co y
   KHONG cache), nhung cu restart cho chac — xem feedback_qlnoibo_chay_migration_sau_pm2_phai_restart.

   An toan chay LAI nhieu lan. KHONG xoa, KHONG sua du lieu nghiep vu nao.
   ================================================================================================== */

SET NOCOUNT ON;
PRINT N'--- migration_v887: HopDongLaoDong.NoiDungCongViec ---';

IF OBJECT_ID('HopDongLaoDong', 'U') IS NULL
BEGIN
    PRINT N'!! KHONG CO BANG HopDongLaoDong — chay migration_v600.sql truoc. Dung lai.';
END
ELSE
BEGIN
    IF COL_LENGTH('HopDongLaoDong', 'NoiDungCongViec') IS NULL
    BEGIN
        ALTER TABLE HopDongLaoDong ADD NoiDungCongViec NVARCHAR(MAX) NULL;
        PRINT N'  + Da them cot HopDongLaoDong.NoiDungCongViec.';
    END
    ELSE
        PRINT N'  = Cot HopDongLaoDong.NoiDungCongViec da ton tai, bo qua.';
END

PRINT N'--- migration_v887: XONG ---';
GO


--------------------------------------------------------------------------------------------------
/* [121/178]  migration_v888.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [121/178] migration_v888.sql';
GO

/* ==================================================================================================
   migration_v888.sql  (v9.36)  —  PHI VAN CHUYEN VAI VAO GIA THANH, KHONG VAO CONG NO NCC

   Nguyen 2026-11-09: "vai nhap ve chua co gia van chuyen. moi NCC gia van chuyen khac nhau. lam the
   nao de dua vao gia thanh tung cay vai ma khong anh huong den cong no NCC".

   🔴 VI SAO PHAI LA COT RIENG, KHONG CONG VAO VaiCay.DonGiaNhap:
   congNoNCC() (routes/congno.js) va tinhGiaThanh() (routes/qlsx.js) CUNG doc DonGiaNhap. Cong phi
   vao do thi cong no phai tra NCC PHINH THEO DUNG SO PHI — he thong bao ta no nha cung cap ca tien
   cuoc da tra cho nha xe. Xem khoi ghi chu v9.36 trong backend/utils/tienVaiNhap.js.

   BA COT:
     NhaCungCap.PhiVanChuyenDonGia  — don gia phi cua NCC do (d/kg hoac d/met), de tu ap khi nhap
     NhaCungCap.PhiVanChuyenDVT     — don vi cua don gia tren ('Kg' | 'Met')
     VaiCay.PhiVanChuyenDonGia      — don gia phi DA AP cho chinh cay do (ban chup)

   🔴 VaiCay.PhiVanChuyenDonGia la BAN CHUP, co chu dinh: doi don gia trong danh muc NCC sau nay
   KHONG duoc lam doi gia thanh cua nhung cay da nhap truoc do. Ke toan khong chap nhan hoi to —
   cung nguyen tac da ghi o khoi GiaVonHangHoa.

   NULL duoc phep o ca ba cot: vai NCC giao tan noi / tu cho thi khong co phi. Moi bieu thuc deu
   ISNULL(...,0) nen du lieu cu giu nguyen TUYET DOI, khong backfill (cung lua chon nhu DonViTinhGia
   cua migration_v694).

   🔴 CHAY TRUOC `pm2 restart qlnoibo`.
   An toan chay LAI nhieu lan. KHONG xoa, KHONG sua du lieu nghiep vu nao.
   ================================================================================================== */

SET NOCOUNT ON;
PRINT N'--- migration_v888: phi van chuyen vai ---';

IF OBJECT_ID('NhaCungCap', 'U') IS NULL OR OBJECT_ID('VaiCay', 'U') IS NULL
BEGIN
    PRINT N'!! Thieu bang NhaCungCap hoac VaiCay — chay schema goc truoc. Dung lai.';
END
ELSE
BEGIN
    IF COL_LENGTH('NhaCungCap', 'PhiVanChuyenDonGia') IS NULL
    BEGIN
        ALTER TABLE NhaCungCap ADD PhiVanChuyenDonGia DECIMAL(14,2) NULL;
        PRINT N'  + NhaCungCap.PhiVanChuyenDonGia';
    END
    ELSE PRINT N'  = NhaCungCap.PhiVanChuyenDonGia da co';

    IF COL_LENGTH('NhaCungCap', 'PhiVanChuyenDVT') IS NULL
    BEGIN
        ALTER TABLE NhaCungCap ADD PhiVanChuyenDVT NVARCHAR(10) NULL;
        PRINT N'  + NhaCungCap.PhiVanChuyenDVT';
    END
    ELSE PRINT N'  = NhaCungCap.PhiVanChuyenDVT da co';

    IF COL_LENGTH('VaiCay', 'PhiVanChuyenDonGia') IS NULL
    BEGIN
        ALTER TABLE VaiCay ADD PhiVanChuyenDonGia DECIMAL(14,2) NULL;
        PRINT N'  + VaiCay.PhiVanChuyenDonGia  (ban chup — KHONG hoi to khi doi gia o danh muc NCC)';
    END
    ELSE PRINT N'  = VaiCay.PhiVanChuyenDonGia da co';
END
GO

/* ==================================================================================================
   🔴 RANG BUOC CHECK PHAI NAM O BATCH RIENG, SAU MOT `GO`.
   Ra soat cheo bat duoc: de chung batch voi ALTER TABLE ADD thi SQL Server bind ten cot luc BIEN DICH
   ca batch ⇒ cau CHECK bao "Invalid column name 'PhiVanChuyenDVT'" ⇒ HUY CA BATCH truoc khi mot
   ALTER nao kip chay ⇒ migration khong bao gio hoan tat, chay lai bao nhieu lan cung vay.
   Day la mau da chung minh cua chinh repo nay — xem migration_v694.sql:36.
   Khong the chen `GO` vao trong BEGIN/END, nen khoi nay o CAP NGOAI CUNG.

   Rang buoc giong CK_PhieuNhapVai_DonViTinhGia: chi nhan Kg/Met/NULL. Cot vua them nen moi dong cu
   deu NULL, ma CHECK cho phep IS NULL ⇒ khong dong nao vi pham, khong can WITH NOCHECK.
   ================================================================================================== */
IF COL_LENGTH('NhaCungCap', 'PhiVanChuyenDVT') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_NhaCungCap_PhiVCDVT')
BEGIN
    ALTER TABLE NhaCungCap ADD CONSTRAINT CK_NhaCungCap_PhiVCDVT
        CHECK (PhiVanChuyenDVT IS NULL OR PhiVanChuyenDVT IN (N'Kg', N'Met'));
    PRINT N'  + CK_NhaCungCap_PhiVCDVT';
END
ELSE PRINT N'  = CK_NhaCungCap_PhiVCDVT da co (hoac chua co cot)';
GO

PRINT N'--- migration_v888: XONG ---';
GO


--------------------------------------------------------------------------------------------------
/* [122/178]  migration_v889.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [122/178] migration_v889.sql';
GO

/* ==================================================================================================
   migration_v889.sql  (v9.38)  —  TY LE VAI CUA TUNG DAI SIZE

   Nguyen 2026-11-10: "Chi can ghi ty le size nay bao nhieu ty le size kia bao nhieu. Vi du tong
   size 2-12 la 2 met thi size 2-7 la bao nhieu size 8-12 la bao nhieu".

   🔴 VI SAO KHONG PHAI "MET SO DO TUNG SIZE" (ban nhap dau cua toi, Nguyen bac bo — va dung):
   Mot so do chay CHUNG, chi tiet cua moi size nam LAN LON tren cung mot la vai. Khong co cach nao
   do duoc "size 2-7 chiem bao nhieu met so do" — con so do khong ton tai trong thuc te. Dat ten cot
   theo mot dai luong khong do duoc la moi cho du lieu rac: nguoi dung se dien bua cho co.
   Nen cot nay la TY LE NGUOI DUNG TU KHAI, khong phai so do.

   DON VI TU DO, he thong chi lay TY LE: go 0.8 / 1.2 (met) hay 40 / 60 (phan tram) hay 4 / 6 deu ra
   cung ket qua 40% va 60%. Cong thuc: ty le cua dai = TyLeVai cua dai / TONG TyLeVai cac dai.

   🔴 VI SAO KHONG PHAI HE SO: `HeSo` la SO CAI trong mot ri. Chia vai theo so cai thi dai 2-7
   (he so 6) va 8-12 (he so 5) ra CUNG MOT so kg tren moi cai — tach dai xong khong biet them gi,
   trong khi ao size 12 ton vai hon size 2 ro ret.

   NULL duoc phep: chua khai thi LUI VE chia theo HeSo nhu truoc (tuong thich nguoc tuyet doi — moi
   lenh da tach tu truoc v9.38 giu nguyen moi con so).

   DECIMAL(10,4) chu KHONG phai INT: ty le co the la 0.8 hoac 1.25. Bai hoc `HeSo` INT o
   qlsx.js:2098-2101 (tedious parseInt IM LANG, 1.85 thanh 1) — khong lap lai o cot nay.

   🔴 CHAY TRUOC `pm2 restart qlnoibo`.
   An toan chay LAI nhieu lan. KHONG xoa, KHONG sua du lieu nghiep vu nao.
   ================================================================================================== */

SET NOCOUNT ON;
PRINT N'--- migration_v889: DonHangDaiSize.TyLeVai ---';

IF OBJECT_ID('DonHangDaiSize', 'U') IS NULL
BEGIN
    PRINT N'!! KHONG CO BANG DonHangDaiSize — chay migration_v859.sql truoc. Dung lai.';
END
ELSE
BEGIN
    IF COL_LENGTH('DonHangDaiSize', 'TyLeVai') IS NULL
    BEGIN
        ALTER TABLE DonHangDaiSize ADD TyLeVai DECIMAL(10,4) NULL;
        PRINT N'  + DonHangDaiSize.TyLeVai  (NULL = chua khai -> lui ve chia theo HeSo)';
    END
    ELSE PRINT N'  = Cot DonHangDaiSize.TyLeVai da ton tai, bo qua.';
END

PRINT N'--- migration_v889: XONG ---';
GO


--------------------------------------------------------------------------------------------------
/* [123/178]  migration_v890.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [123/178] migration_v890.sql';
GO

/* ==================================================================================================
   migration_v890.sql — v9.45: LUONG CONG NHAT THEO BANG THUC TE (Nguyen 11/11/2026)
   --------------------------------------------------------------------------------------------------
   Bo tinh cong nhat v6.1 (viet tu luong.xlsm thang 7) SAI MO HINH so voi bang luong thuc te T10/2026:
   thuc te co HAI mo hinh (luong NGAY cho cong nhan, luong THANG co thu viec x0.85 cho van phong),
   KHONG tinh thue TNCN, BH tren MUC DONG RIENG, OT = luong co ban / gio mot ngay x 1.5, co KPI /
   thuong theo san pham / chuc vu / chuyen can. Xem docs/PRD_v945_luong_cong_nhat_theo_bang_thuc_te.md.

   Thong so luong nam tren HOP DONG (Nguyen: "ky hop dong co lua chon theo KPI hay theo SP").
   Cac cot v8.82 (PhuCapChuyenCan, PhuCapChucVu, QuyKPI, SoCongXangXe, TyLeThuViec) truoc day CHI DE
   IN — tu v9.45 bang luong DOC chung. Them 6 cot thieu + 3 bang moi + cot snapshot o BangLuongChiTiet.

   🔴 Moi ALTER duoc gac COL_LENGTH — chay lai nhieu lan an toan.
   🔴 CHECK constraint nam o BATCH RIENG sau GO (bai hoc v9.36: CHECK cung batch voi ALTER ADD => huy
      ca batch vi cot chua ton tai luc bien dich).
   🔴 Sau khi chay: pm2 restart. hrm.js / payroll.js do cot rieng tung lan (khong cache) nen chua
      restart cung khong vo, nhung restart cho sach.
   ================================================================================================== */
PRINT '=== migration_v890: luong cong nhat theo bang thuc te (v9.45) ===';
GO

/* ---------- 1. HopDongLaoDong: 6 cot thong so luong con thieu ---------- */
IF COL_LENGTH('HopDongLaoDong', 'KieuLuong') IS NULL
BEGIN
    -- 'Thang' (luong thang chia cong chuan) | 'Ngay' (don gia ngay x so ngay). NULL = 'Thang' (tuong thich nguoc).
    ALTER TABLE HopDongLaoDong ADD KieuLuong NVARCHAR(10) NULL;
    PRINT '  + HopDongLaoDong.KieuLuong';
END ELSE PRINT '  = HopDongLaoDong.KieuLuong da co';
GO
IF COL_LENGTH('HopDongLaoDong', 'DonGiaNgay') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD DonGiaNgay DECIMAL(14,2) NULL;     -- dung khi KieuLuong = 'Ngay'
    PRINT '  + HopDongLaoDong.DonGiaNgay';
END ELSE PRINT '  = HopDongLaoDong.DonGiaNgay da co';
GO
IF COL_LENGTH('HopDongLaoDong', 'MucDongBH') IS NULL
BEGIN
    -- 🔴 BH 10,5% tinh tren cot NAY, KHONG tren LuongCoBan: bang thuc te dong tren 5,56tr/6tr/8tr/5,31tr
    -- bat ke luong. NULL hoac 0 = KHONG dong BH (36 nguoi luong ngay phan lon khong dong).
    ALTER TABLE HopDongLaoDong ADD MucDongBH DECIMAL(14,2) NULL;
    PRINT '  + HopDongLaoDong.MucDongBH';
END ELSE PRINT '  = HopDongLaoDong.MucDongBH da co';
GO
IF COL_LENGTH('HopDongLaoDong', 'LuongCoDinhThang') IS NULL
BEGIN
    -- Co gia tri = GHI DE luong thang bat ke so cong (O Tam: 10tr/thang du 31 ngay). Hiem, nhung co that.
    ALTER TABLE HopDongLaoDong ADD LuongCoDinhThang DECIMAL(14,2) NULL;
    PRINT '  + HopDongLaoDong.LuongCoDinhThang';
END ELSE PRINT '  = HopDongLaoDong.LuongCoDinhThang da co';
GO
IF COL_LENGTH('HopDongLaoDong', 'NgayHetThuViec') IS NULL
BEGIN
    -- Ngay <= NgayHetThuViec huong TyLeThuViec (85%). NULL = khong co thu viec. Cung mot thang co the
    -- co ca ngay thu viec lan chinh thuc (Lan KTT T10: 16 TV + 9,5 CT).
    ALTER TABLE HopDongLaoDong ADD NgayHetThuViec DATE NULL;
    PRINT '  + HopDongLaoDong.NgayHetThuViec';
END ELSE PRINT '  = HopDongLaoDong.NgayHetThuViec da co';
GO
IF COL_LENGTH('HopDongLaoDong', 'KieuThuong') IS NULL
BEGIN
    -- 'KPI' (QuyKPI x diem/100 x cong/CC, diem tu bang DanhGiaKPI) | 'SanPham' (tong SL x don gia
    -- tu ThuongSanPhamThang) | NULL = khong co thuong.
    ALTER TABLE HopDongLaoDong ADD KieuThuong NVARCHAR(10) NULL;
    PRINT '  + HopDongLaoDong.KieuThuong';
END ELSE PRINT '  = HopDongLaoDong.KieuThuong da co';
GO
-- CHECK o batch rieng (cot phai ton tai luc bien dich).
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_HopDongLaoDong_KieuLuong')
BEGIN
    ALTER TABLE HopDongLaoDong WITH CHECK
      ADD CONSTRAINT CK_HopDongLaoDong_KieuLuong CHECK (KieuLuong IS NULL OR KieuLuong IN (N'Thang', N'Ngay'));
    PRINT '  + CK_HopDongLaoDong_KieuLuong';
END ELSE PRINT '  = CK_HopDongLaoDong_KieuLuong da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_HopDongLaoDong_KieuThuong')
BEGIN
    ALTER TABLE HopDongLaoDong WITH CHECK
      ADD CONSTRAINT CK_HopDongLaoDong_KieuThuong CHECK (KieuThuong IS NULL OR KieuThuong IN (N'KPI', N'SanPham'));
    PRINT '  + CK_HopDongLaoDong_KieuThuong';
END ELSE PRINT '  = CK_HopDongLaoDong_KieuThuong da co';
GO

/* ---------- 2. HopDongSanPham: danh muc san pham + don gia cua MOT hop dong (KieuThuong='SanPham') ----------
   Nguyen: "nguoi co the nhieu sp, moi san pham 1 don gia". Vi du Huong Media: anh 20.000 / video 50.000. */
IF OBJECT_ID('HopDongSanPham') IS NULL
BEGIN
    CREATE TABLE HopDongSanPham (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        HopDongID   INT NOT NULL FOREIGN KEY REFERENCES HopDongLaoDong(HopDongID) ON DELETE CASCADE,
        TenSanPham  NVARCHAR(150) NOT NULL,
        DonGia      DECIMAL(14,2) NOT NULL DEFAULT 0,
        ThuTu       INT NOT NULL DEFAULT 0
    );
    CREATE INDEX IX_HopDongSanPham_HD ON HopDongSanPham(HopDongID);
    PRINT '  + bang HopDongSanPham';
END ELSE PRINT '  = bang HopDongSanPham da co';
GO

/* ---------- 3. DanhGiaKPI: diem KPI thang cua tung nguoi (0..100, Nguyen: "100 diem toi da") ---------- */
IF OBJECT_ID('DanhGiaKPI') IS NULL
BEGIN
    CREATE TABLE DanhGiaKPI (
        ID             INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID     INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        Nam            INT NOT NULL,
        Thang          INT NOT NULL,
        DiemKPI        DECIMAL(5,2) NOT NULL DEFAULT 0,
        -- Co gia tri = GHI DE so tien thuong KPI thang do (Lan KTT T10: 26,5 cong ma van huong tron 8tr —
        -- quyet dinh cua chu, khong phai cong thuc). NULL = tinh theo cong thuc.
        TienGhiDe      DECIMAL(14,2) NULL,
        NhanXet        NVARCHAR(500) NULL,
        NguoiDanhGiaID INT NULL FOREIGN KEY REFERENCES Users(UserID),
        UpdatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_DanhGiaKPI UNIQUE (NhanVienID, Nam, Thang)
    );
    PRINT '  + bang DanhGiaKPI';
END ELSE PRINT '  = bang DanhGiaKPI da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_DanhGiaKPI_Diem')
BEGIN
    ALTER TABLE DanhGiaKPI WITH CHECK ADD CONSTRAINT CK_DanhGiaKPI_Diem CHECK (DiemKPI >= 0 AND DiemKPI <= 100);
    PRINT '  + CK_DanhGiaKPI_Diem';
END ELSE PRINT '  = CK_DanhGiaKPI_Diem da co';
GO

/* ---------- 4. ThuongSanPhamThang: so luong tung san pham trong thang (KieuThuong='SanPham') ----------
   TenSanPham + DonGia la BAN CHUP tai thoi diem nhap (doi don gia tren hop dong khong hoi to thang cu). */
IF OBJECT_ID('ThuongSanPhamThang') IS NULL
BEGIN
    CREATE TABLE ThuongSanPhamThang (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID  INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID) ON DELETE CASCADE,
        Nam         INT NOT NULL,
        Thang       INT NOT NULL,
        TenSanPham  NVARCHAR(150) NOT NULL,
        DonGia      DECIMAL(14,2) NOT NULL DEFAULT 0,
        SoLuong     DECIMAL(12,2) NOT NULL DEFAULT 0,
        GhiChu      NVARCHAR(255) NULL,
        UpdatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    ALTER TABLE ThuongSanPhamThang ADD ThanhTien AS (SoLuong * DonGia) PERSISTED;
    CREATE INDEX IX_ThuongSanPhamThang_NV ON ThuongSanPhamThang(NhanVienID, Nam, Thang);
    PRINT '  + bang ThuongSanPhamThang';
END ELSE PRINT '  = bang ThuongSanPhamThang da co';
GO

/* ---------- 5. CauHinhLuong: 4 cong tac moi ---------- */
IF COL_LENGTH('CauHinhLuong', 'TruThueTNCN') IS NULL
BEGIN
    -- 🔴 Mac dinh 0: ca hai bang thuc te KHONG tru thue. Thue van duoc TINH va HIEN (Nguyen: "de san"),
    -- bat cong tac nay moi tru vao thuc linh.
    ALTER TABLE CauHinhLuong ADD TruThueTNCN BIT NOT NULL DEFAULT 0;
    PRINT '  + CauHinhLuong.TruThueTNCN';
END ELSE PRINT '  = CauHinhLuong.TruThueTNCN da co';
GO
IF COL_LENGTH('CauHinhLuong', 'TyLeThuViec') IS NULL
BEGIN
    ALTER TABLE CauHinhLuong ADD TyLeThuViec DECIMAL(5,2) NOT NULL DEFAULT 85;   -- %, dung khi hop dong khong khai
    PRINT '  + CauHinhLuong.TyLeThuViec';
END ELSE PRINT '  = CauHinhLuong.TyLeThuViec da co';
GO
IF COL_LENGTH('CauHinhLuong', 'LamTronThucLinh') IS NULL
BEGIN
    ALTER TABLE CauHinhLuong ADD LamTronThucLinh INT NOT NULL DEFAULT 1000;      -- bang thuc te lam tron NGHIN
    PRINT '  + CauHinhLuong.LamTronThucLinh';
END ELSE PRINT '  = CauHinhLuong.LamTronThucLinh da co';
GO
IF COL_LENGTH('CauHinhLuong', 'DiMuonChamChuocPhut') IS NULL
BEGIN
    -- Di muon = gio vao > gio vao cau hinh cham cong + so phut nay. Mot ngay muon la mat chuyen can.
    ALTER TABLE CauHinhLuong ADD DiMuonChamChuocPhut INT NOT NULL DEFAULT 5;
    PRINT '  + CauHinhLuong.DiMuonChamChuocPhut';
END ELSE PRINT '  = CauHinhLuong.DiMuonChamChuocPhut da co';
GO

/* ---------- 6. BangLuongChiTiet: cot snapshot moi (TangCa = tien OT, Thuong = tien KPI/san pham da co san) ---------- */
IF COL_LENGTH('BangLuongChiTiet', 'KieuLuong') IS NULL         BEGIN ALTER TABLE BangLuongChiTiet ADD KieuLuong NVARCHAR(10) NULL;          PRINT '  + BLCT.KieuLuong'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'DonGiaNgay') IS NULL        BEGIN ALTER TABLE BangLuongChiTiet ADD DonGiaNgay DECIMAL(14,2) NULL;        PRINT '  + BLCT.DonGiaNgay'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'CongThuViec') IS NULL       BEGIN ALTER TABLE BangLuongChiTiet ADD CongThuViec DECIMAL(6,2) NULL;        PRINT '  + BLCT.CongThuViec'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'CongChinhThuc') IS NULL     BEGIN ALTER TABLE BangLuongChiTiet ADD CongChinhThuc DECIMAL(6,2) NULL;      PRINT '  + BLCT.CongChinhThuc'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'SoPhep') IS NULL            BEGIN ALTER TABLE BangLuongChiTiet ADD SoPhep DECIMAL(6,2) NULL;             PRINT '  + BLCT.SoPhep'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'SoNgayMuon') IS NULL        BEGIN ALTER TABLE BangLuongChiTiet ADD SoNgayMuon INT NULL;                  PRINT '  + BLCT.SoNgayMuon'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'GioOT') IS NULL             BEGIN ALTER TABLE BangLuongChiTiet ADD GioOT DECIMAL(7,2) NULL;              PRINT '  + BLCT.GioOT'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'DonGiaGioOT') IS NULL       BEGIN ALTER TABLE BangLuongChiTiet ADD DonGiaGioOT DECIMAL(14,2) NULL;       PRINT '  + BLCT.DonGiaGioOT'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'PcChucVu') IS NULL          BEGIN ALTER TABLE BangLuongChiTiet ADD PcChucVu DECIMAL(14,2) NULL;          PRINT '  + BLCT.PcChucVu'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'ChuyenCan') IS NULL         BEGIN ALTER TABLE BangLuongChiTiet ADD ChuyenCan DECIMAL(14,2) NULL;         PRINT '  + BLCT.ChuyenCan'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'DieuChinh') IS NULL         BEGIN ALTER TABLE BangLuongChiTiet ADD DieuChinh DECIMAL(14,2) NULL;         PRINT '  + BLCT.DieuChinh'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'LyDoDieuChinh') IS NULL     BEGIN ALTER TABLE BangLuongChiTiet ADD LyDoDieuChinh NVARCHAR(255) NULL;     PRINT '  + BLCT.LyDoDieuChinh'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'MucDongBH') IS NULL         BEGIN ALTER TABLE BangLuongChiTiet ADD MucDongBH DECIMAL(14,2) NULL;         PRINT '  + BLCT.MucDongBH'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'DiemKPI') IS NULL           BEGIN ALTER TABLE BangLuongChiTiet ADD DiemKPI DECIMAL(5,2) NULL;            PRINT '  + BLCT.DiemKPI'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'KieuThuong') IS NULL        BEGIN ALTER TABLE BangLuongChiTiet ADD KieuThuong NVARCHAR(10) NULL;         PRINT '  + BLCT.KieuThuong'; END
GO
IF COL_LENGTH('BangLuongChiTiet', 'ThueDaTru') IS NULL         BEGIN ALTER TABLE BangLuongChiTiet ADD ThueDaTru BIT NOT NULL DEFAULT 0;     PRINT '  + BLCT.ThueDaTru'; END
GO

/* ---------- 7. ChucNang: tab Danh gia KPI / san pham ---------- */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('PAYROLL', 'kpi', N'Đánh giá KPI / sản phẩm', 8)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang PAYROLL/kpi';
END
GO
PRINT '=== migration_v890 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [124/178]  migration_v891.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [124/178] migration_v891.sql';
GO

/* ================================================================================================
   migration_v891.sql — v9.46: PHIEU BAN HANG ghi NGUOI SUA + THOI DIEM SUA CUOI (Nguyen 11/11/2026)

   Yeu cau: "phiếu bán hàng thêm giờ, ngày tháng lập đầu tiên để dưới người làm phiếu, tên người làm
   phiếu theo tên user đăng nhập. Nếu sửa ghi rõ, ngày sửa cuối cùng".

   Bang PhieuBanHang DA CO NguoiTaoID + CreatedAt (migration_v668) — nguoi lap va luc lap khong can
   them cot. Them HAI cot cho lan SUA cuoi:
     NguoiSuaID  INT NULL       — Users.UserID cua nguoi SUA / HUY lan cuoi (NULL = chua tung sua)
     UpdatedAt   DATETIME2 NULL — luc sua / huy lan cuoi (NULL = chua tung sua)
   Khong dat FK toi Users: user bi xoa thi phieu van phai giu duoc dau vet (ten in ra se trong).

   Chay lai duoc nhieu lan. Chay TRUOC `pm2 restart`. Cot duoc do moi lan (khong cache) nen chay sau
   cung khong lech so — chi la chua ghi duoc nguoi sua cho den khi co cot.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '>>> migration_v891.sql — PhieuBanHang.NguoiSuaID / UpdatedAt';
GO

IF COL_LENGTH('PhieuBanHang', 'NguoiSuaID') IS NULL
BEGIN
    ALTER TABLE PhieuBanHang ADD NguoiSuaID INT NULL;
    PRINT '  + PhieuBanHang.NguoiSuaID';
END
ELSE PRINT '  = PhieuBanHang.NguoiSuaID da co';
GO

IF COL_LENGTH('PhieuBanHang', 'UpdatedAt') IS NULL
BEGIN
    ALTER TABLE PhieuBanHang ADD UpdatedAt DATETIME2 NULL;
    PRINT '  + PhieuBanHang.UpdatedAt';
END
ELSE PRINT '  = PhieuBanHang.UpdatedAt da co';
GO

PRINT '<<< migration_v891.sql xong.';
GO

--------------------------------------------------------------------------------------------------
/* [125/178]  migration_v892.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [125/178] migration_v892.sql';
GO

/* ==================================================================================================
   migration_v892.sql — v9.55: NGHI PHEP / LICH NGHI LE CHUNG / LICH NGHI CA NHAN / KHONG PHEP /
                        THUONG CHUYEN CAN BAC THANG (Nguyen 14/11/2026)
   --------------------------------------------------------------------------------------------------
   Nguyen 14/11: "Ky hop dong: kieu thuong them phan chuyen can — tu tao danh sach chuyen can (28 cong
   300k, 30 cong 50k)" · "Tao phieu nghi phep chon nhan vien, chon ngay nghi -> dua vao bang luong, chu ky
   nguoi xin nghi + truong bo phan" · "Luong cong nhat them cot Khong phep" · "Cham cong: lich nghi le
   chung ca cong ty; lich nghi khong luong / thai san / tai nan tung ca nhan".
   Anh chot (14/11): bac chuyen can = CHI NHAN BAC CAO NHAT dat duoc (moi bac la so tong), thay the phu cap
   chuyen can co dinh; phep (P) van KHONG luong; ngay le chung KHONG cong (chi la ngay nghi).

   🔴 Moi lenh gac IF — chay lai nhieu lan an toan. CHECK sua o batch rieng sau GO (bai hoc v9.36).
   🔴 Sau khi chay: pm2 restart (payroll.js / hrm.js do bang/cot tung lan, nhung restart cho sach).
   ================================================================================================== */
PRINT '=== migration_v892: nghi phep / le chung / khong phep / chuyen can bac thang (v9.55) ===';
GO

/* ---------- 1. HopDongChuyenCan: bac thang thuong chuyen can cua MOT hop dong (KieuThuong='ChuyenCan') ----------
   Moi dong: dat >= SoCong thi huong DUNG TienThuong cua bac do. Bo tinh lay BAC CAO NHAT co SoCong <= cong di lam
   (TV + CT + le huong luong, KHONG tinh phep), KHONG cong don. Nguyen chot: dat 28 cong thuong 300.000, dat 30 cong
   thuong 500.000 (nguoi 30 cong nhan 500.000, khong phai 800.000). */
IF OBJECT_ID('HopDongChuyenCan') IS NULL
BEGIN
    CREATE TABLE HopDongChuyenCan (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        HopDongID   INT NOT NULL FOREIGN KEY REFERENCES HopDongLaoDong(HopDongID) ON DELETE CASCADE,
        SoCong      DECIMAL(5,1) NOT NULL,
        TienThuong  DECIMAL(14,2) NOT NULL DEFAULT 0,
        ThuTu       INT NOT NULL DEFAULT 0
    );
    CREATE INDEX IX_HopDongChuyenCan_HD ON HopDongChuyenCan(HopDongID);
    PRINT '  + bang HopDongChuyenCan';
END ELSE PRINT '  = bang HopDongChuyenCan da co';
GO

/* ---------- 2. KieuThuong nhan them 'ChuyenCan' (CHECK v890 chi cho KPI / SanPham) ---------- */
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_HopDongLaoDong_KieuThuong')
BEGIN
    ALTER TABLE HopDongLaoDong DROP CONSTRAINT CK_HopDongLaoDong_KieuThuong;
    PRINT '  - CK_HopDongLaoDong_KieuThuong (cu: KPI/SanPham)';
END
GO
ALTER TABLE HopDongLaoDong WITH CHECK
  ADD CONSTRAINT CK_HopDongLaoDong_KieuThuong CHECK (KieuThuong IS NULL OR KieuThuong IN (N'KPI', N'SanPham', N'ChuyenCan'));
PRINT '  + CK_HopDongLaoDong_KieuThuong (KPI/SanPham/ChuyenCan)';
GO

/* ---------- 3. NgayLeChung: lich nghi le chung ca cong ty ----------
   Thay cho o "Ngay le / Tet" go tay trong Cai dat cham cong (CauHinh.CHAM_CONG.ngayLe). Lan dau mo lich,
   payroll.js tu chep cac ngay da go o cau hinh cu sang bang nay (code, khong SQL — JSON trong CauHinh).
   Nguyen chot: le chung KHONG cong (chi la ngay nghi: khong tinh "khong phep", OT ngay do van vao cot Le/Tet). */
IF OBJECT_ID('NgayLeChung') IS NULL
BEGIN
    CREATE TABLE NgayLeChung (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        Ngay      DATE NOT NULL UNIQUE,
        TenLe     NVARCHAR(100) NULL,
        GhiChu    NVARCHAR(255) NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT '  + bang NgayLeChung';
END ELSE PRINT '  = bang NgayLeChung da co';
GO

/* ---------- 4. PhieuNghi: phieu nghi phep (P) + lich nghi ca nhan (KL khong luong / TS thai san / TN tai nan) ----------
   Mot bang cho ca hai: cung du lieu (ai, tu ngay, den ngay, loai, ly do). Luu xong, payroll.js GHI tung ngay
   lam viec trong khoang (bo CN + le chung) vao ChamCongNgay voi MaCham = Loai, SoCong = 0, Nguon = N'PhieuNghi'
   — bang luong doc ChamCongNgay nhu cu (P -> cot Phep; KL/TS/TN -> khong cong khong luong).
   Ngay co quet may (Nguon='May') thi MAY thang (nguoi di lam som hon phieu). Dong sua tay (ThuCong) cung thang.
   SoNgay = so ngay lam viec trong khoang (de in phieu), NguoiDuyet = ten truong bo phan ky phieu. */
IF OBJECT_ID('PhieuNghi') IS NULL
BEGIN
    CREATE TABLE PhieuNghi (
        PhieuNghiID INT IDENTITY(1,1) PRIMARY KEY,
        SoPhieu     NVARCHAR(20) NULL,
        NhanVienID  INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
        Loai        NVARCHAR(5) NOT NULL,              -- P | KL | TS | TN
        TuNgay      DATE NOT NULL,
        DenNgay     DATE NOT NULL,
        SoNgay      DECIMAL(5,1) NOT NULL DEFAULT 0,
        LyDo        NVARCHAR(255) NULL,
        NguoiDuyet  NVARCHAR(100) NULL,
        GhiChu      NVARCHAR(255) NULL,
        NguoiTaoID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt   DATETIME2 NULL
    );
    CREATE INDEX IX_PhieuNghi_NV ON PhieuNghi(NhanVienID, TuNgay);
    CREATE INDEX IX_PhieuNghi_Ngay ON PhieuNghi(TuNgay, DenNgay);
    PRINT '  + bang PhieuNghi';
END ELSE PRINT '  = bang PhieuNghi da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PhieuNghi_Loai')
BEGIN
    ALTER TABLE PhieuNghi WITH CHECK ADD CONSTRAINT CK_PhieuNghi_Loai CHECK (Loai IN (N'P', N'KL', N'TS', N'TN'));
    PRINT '  + CK_PhieuNghi_Loai';
END ELSE PRINT '  = CK_PhieuNghi_Loai da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PhieuNghi_Ngay')
BEGIN
    ALTER TABLE PhieuNghi WITH CHECK ADD CONSTRAINT CK_PhieuNghi_Ngay CHECK (DenNgay >= TuNgay);
    PRINT '  + CK_PhieuNghi_Ngay';
END ELSE PRINT '  = CK_PhieuNghi_Ngay da co';
GO

/* ---------- 5. BangLuongChiTiet.SoKhongPhep: so ngay lam viec khong co cham cong, khong phep, khong nghi co ly do ----------
   Ngay lam viec = T2..T7, tru CN, tru le chung, tu ngay vao lam, toi hom nay (thang hien tai). Chi de xem/doi chieu,
   KHONG tru tien (chuyen can da mat vi thieu cong). */
IF COL_LENGTH('BangLuongChiTiet', 'SoKhongPhep') IS NULL
BEGIN
    ALTER TABLE BangLuongChiTiet ADD SoKhongPhep DECIMAL(6,2) NULL;
    PRINT '  + BLCT.SoKhongPhep';
END ELSE PRINT '  = BLCT.SoKhongPhep da co';
GO

/* ---------- 6. ChucNang: tab "Tạo giấy nghỉ phép / Nghỉ cá nhân" (v9.57 — Nguyen 14/11: tach thanh chuc nang rieng
   duoi Tinh luong). Khong co dong cau hinh = duoc phep (auth.js requireChucNang); dong nay de Quan tri -> Phan quyen
   co the CAM rieng tab nay cho mot nhom. ---------- */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('PAYROLL', 'nghiphep', N'Tạo giấy nghỉ phép / Nghỉ cá nhân', 9)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang PAYROLL/nghiphep';
END
GO
PRINT '=== migration_v892 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [126/178]  migration_v893.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [126/178] migration_v893.sql';
GO

/* ==================================================================================================
   migration_v893.sql — v9.61: HOP DONG MUA BAN + KY DIEN TU QUA LINK (Nguyen 14/11/2026)
   --------------------------------------------------------------------------------------------------
   Nguyen 14/11: "ky ket hop dong mua ban voi cong ty va ho kinh doanh; phan he tao hop dong va ky hop
   dong, gui link ky; ben khong co chu ky so ky OTP (SMS / Zalo / Gmail), ben co chu ky so (USB token)
   ky truc tiep; MOYN ky so tu dong + dau thoi gian; trang quan tri (loc Cho ky / Da ky / Chua thanh
   toan, gui lai OTP/link, nhat ky ai xem luc nao IP nao, tai PDF du chu ky so); portal khach
   (responsive, bang chi tiet, o OTP, nut Toi dong y ky ket, tai PDF); soan hop dong RIENG khong lien
   quan don hang si; tai file mau len nhu hop dong lao dong, dien cac truong nhap vao."
   PRD: docs/PRD_v961_hop_dong_mua_ban_ky_dien_tu.md. Thiet ke: 1 hop dong = 1 ben MOYN + 1 ben khach;
   khach ky truoc (OTP hoac ky so), MOYN ky so sau cung (tu dong PFX/PKCS#11, hoac nguoi co quyen ky
   bang cong cu MOYN Ky so / tai len).

   🔴 Moi lenh gac IF — chay lai nhieu lan an toan. Sau khi chay: pm2 restart (server.js gan route moi).
   🔴 File PDF KHONG nam trong CSDL: backend/uploads_hopdong/ (ngoai uploads/, KHONG static) — sao luu
      cung luc voi CSDL nhu uploads_hr.
   ================================================================================================== */
PRINT '=== migration_v893: hop dong mua ban + ky dien tu (v9.61) ===';
GO

/* ---------- 1. KhachHang: thong tin ben mua de dien hop dong (cong ty / ho kinh doanh / ca nhan) ---------- */
IF COL_LENGTH('KhachHang', 'LoaiDoiTac') IS NULL BEGIN ALTER TABLE KhachHang ADD LoaiDoiTac NVARCHAR(10) NULL; PRINT '  + KhachHang.LoaiDoiTac (CongTy | HoKD | CaNhan)'; END ELSE PRINT '  = KhachHang.LoaiDoiTac da co';
GO
IF COL_LENGTH('KhachHang', 'NguoiDaiDien') IS NULL BEGIN ALTER TABLE KhachHang ADD NguoiDaiDien NVARCHAR(150) NULL; PRINT '  + KhachHang.NguoiDaiDien'; END ELSE PRINT '  = KhachHang.NguoiDaiDien da co';
GO
IF COL_LENGTH('KhachHang', 'ChucVuNDD') IS NULL BEGIN ALTER TABLE KhachHang ADD ChucVuNDD NVARCHAR(100) NULL; PRINT '  + KhachHang.ChucVuNDD'; END ELSE PRINT '  = KhachHang.ChucVuNDD da co';
GO
IF COL_LENGTH('KhachHang', 'SoCCCD') IS NULL BEGIN ALTER TABLE KhachHang ADD SoCCCD NVARCHAR(20) NULL; PRINT '  + KhachHang.SoCCCD'; END ELSE PRINT '  = KhachHang.SoCCCD da co';
GO
IF COL_LENGTH('KhachHang', 'SoDKKD') IS NULL BEGIN ALTER TABLE KhachHang ADD SoDKKD NVARCHAR(50) NULL; PRINT '  + KhachHang.SoDKKD'; END ELSE PRINT '  = KhachHang.SoDKKD da co';
GO
IF COL_LENGTH('KhachHang', 'NgayCapDKKD') IS NULL BEGIN ALTER TABLE KhachHang ADD NgayCapDKKD DATE NULL; PRINT '  + KhachHang.NgayCapDKKD'; END ELSE PRINT '  = KhachHang.NgayCapDKKD da co';
GO
IF COL_LENGTH('KhachHang', 'NoiCapDKKD') IS NULL BEGIN ALTER TABLE KhachHang ADD NoiCapDKKD NVARCHAR(150) NULL; PRINT '  + KhachHang.NoiCapDKKD'; END ELSE PRINT '  = KhachHang.NoiCapDKKD da co';
GO
IF COL_LENGTH('KhachHang', 'SDTNguoiKy') IS NULL BEGIN ALTER TABLE KhachHang ADD SDTNguoiKy NVARCHAR(30) NULL; PRINT '  + KhachHang.SDTNguoiKy (nhan OTP)'; END ELSE PRINT '  = KhachHang.SDTNguoiKy da co';
GO
IF COL_LENGTH('KhachHang', 'EmailNguoiKy') IS NULL BEGIN ALTER TABLE KhachHang ADD EmailNguoiKy NVARCHAR(150) NULL; PRINT '  + KhachHang.EmailNguoiKy (nhan link + OTP)'; END ELSE PRINT '  = KhachHang.EmailNguoiKy da co';
GO

/* ---------- 2. MauHopDongMB: mau hop dong mua ban (HTML co bien {{Bien}}), cung co che MauVanBanHRM ----------
   Mau tai len (.docx -> HTML qua mammoth o backend) hoac soan trong phan mem. Phan mem doc cac {{Bien}} trong mau
   de sinh form "dien cac truong nhap vao" khi tao hop dong (bien chuan duoc dien san tu Ben ban / Ben mua). */
IF OBJECT_ID('MauHopDongMB') IS NULL
BEGIN
    CREATE TABLE MauHopDongMB (
        MaMau       NVARCHAR(50) NOT NULL PRIMARY KEY,
        TenMau      NVARCHAR(150) NOT NULL,
        NoiDung     NVARCHAR(MAX) NOT NULL,
        PhienBan    INT NOT NULL DEFAULT 1,
        NguoiSuaID  INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CapNhatLuc  DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT '  + bang MauHopDongMB';
END ELSE PRINT '  = bang MauHopDongMB da co';
GO
IF OBJECT_ID('MauHopDongMB_LichSu') IS NULL
BEGIN
    CREATE TABLE MauHopDongMB_LichSu (
        LichSuID    INT IDENTITY(1,1) PRIMARY KEY,
        MaMau       NVARCHAR(50) NOT NULL,
        NoiDung     NVARCHAR(MAX) NOT NULL,
        PhienBan    INT NOT NULL,
        NguoiSuaID  INT NULL,
        CapNhatLuc  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_MauHopDongMB_LichSu ON MauHopDongMB_LichSu(MaMau, LichSuID);
    PRINT '  + bang MauHopDongMB_LichSu';
END ELSE PRINT '  = bang MauHopDongMB_LichSu da co';
GO

/* ---------- 3. HopDongMB: hop dong mua ban ----------
   TrangThai: Nhap | ChoKy (da xuat ban PDF, link con hieu luc) | DangKySo (khach da ky, may chu dang ky so MOYN)
              | ChoMoynKy (ky tu dong tat/loi — nguoi co quyen ky bang cong cu hoac tai len) | DaKy | TuChoi | HetHan | Huy
   TrangThaiThanhToan: ChuaTT | MotPhan | DaTT — ke toan tu danh dau (hop dong KHONG gan don hang/phieu ban hang,
   theo Nguyen 14/11 "soan hop dong mua ban rieng khong lien quan den don hang si").
   FileGoc/HashGoc: PDF da xuat ban de ky (noi dung KHOA — sua = xuat ban phien ban moi, link cu vo hieu).
   FileKhachKy: PDF khach ky so tai len (neu khach chon ky so). FileCuoi/HashCuoi: PDF cuoi cung co trang chung nhan
   + chu ky so MOYN + dau thoi gian. */
IF OBJECT_ID('HopDongMB') IS NULL
BEGIN
    CREATE TABLE HopDongMB (
        HopDongMBID        INT IDENTITY(1,1) PRIMARY KEY,
        SoHopDong          NVARCHAR(30) NOT NULL UNIQUE,
        TenHopDong         NVARCHAR(255) NOT NULL,
        KhachHangID        INT NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),
        BenMuaJson         NVARCHAR(MAX) NULL,           -- snapshot ben mua luc tao (ten, MST, dia chi, nguoi dai dien...)
        Nguon              NVARCHAR(10) NOT NULL DEFAULT N'Mau',   -- Mau | PDF (tai PDF soan san len)
        MaMau              NVARCHAR(50) NULL,
        PhienBanMau        INT NULL,
        GiaTriBien         NVARCHAR(MAX) NULL,           -- JSON: gia tri cac truong nguoi dung dien
        NoiDungHtml        NVARCHAR(MAX) NULL,           -- HTML da dien bien (ban dung de xuat PDF)
        TongTien           DECIMAL(18,2) NULL,
        TrangThai          NVARCHAR(20) NOT NULL DEFAULT N'Nhap',
        TrangThaiThanhToan NVARCHAR(10) NOT NULL DEFAULT N'ChuaTT',
        PhienBan           INT NOT NULL DEFAULT 0,       -- so lan xuat ban
        FileNguon          NVARCHAR(260) NULL,           -- PDF soan san tai len (Nguon='PDF')
        FileGoc            NVARCHAR(260) NULL,
        HashGoc            CHAR(64) NULL,
        FileKhachKy        NVARCHAR(260) NULL,
        FileChoMoyn        NVARCHAR(260) NULL,           -- ban da co trang chung nhan, CHO MOYN ky so
        FileCuoi           NVARCHAR(260) NULL,
        HashCuoi           CHAR(64) NULL,
        MaTraCuu           NVARCHAR(24) NULL,
        HanKy              DATETIME2 NULL,
        XuatBanLuc         DATETIME2 NULL,
        KhachKyLuc         DATETIME2 NULL,
        KyXongLuc          DATETIME2 NULL,
        LoiKySo            NVARCHAR(500) NULL,
        GhiChu             NVARCHAR(500) NULL,
        NguoiTaoID         INT NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt          DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt          DATETIME2 NULL
    );
    CREATE UNIQUE INDEX UX_HopDongMB_MaTraCuu ON HopDongMB(MaTraCuu) WHERE MaTraCuu IS NOT NULL;
    CREATE INDEX IX_HopDongMB_TrangThai ON HopDongMB(TrangThai, CreatedAt);
    CREATE INDEX IX_HopDongMB_Khach ON HopDongMB(KhachHangID);
    PRINT '  + bang HopDongMB';
END ELSE PRINT '  = bang HopDongMB da co';
GO

/* ---------- 4. HopDongMBHang: dong hang hoa (tuy chon — mau co {{BangHang}} thi in bang nay) ---------- */
IF OBJECT_ID('HopDongMBHang') IS NULL
BEGIN
    CREATE TABLE HopDongMBHang (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        HopDongMBID  INT NOT NULL FOREIGN KEY REFERENCES HopDongMB(HopDongMBID) ON DELETE CASCADE,
        MaHangID     INT NULL,
        MaSanPham    NVARCHAR(50) NULL,
        TenSanPham   NVARCHAR(255) NULL,
        MauSac       NVARCHAR(100) NULL,
        DonVi        NVARCHAR(20) NULL,
        SoLuong      DECIMAL(14,2) NOT NULL DEFAULT 0,
        DonGia       DECIMAL(14,2) NOT NULL DEFAULT 0,
        ThanhTien    DECIMAL(18,2) NOT NULL DEFAULT 0,
        GhiChu       NVARCHAR(255) NULL,
        ThuTu        INT NOT NULL DEFAULT 0
    );
    CREATE INDEX IX_HopDongMBHang_HD ON HopDongMBHang(HopDongMBID);
    PRINT '  + bang HopDongMBHang';
END ELSE PRINT '  = bang HopDongMBHang da co';
GO

/* ---------- 5. HopDongMBBenKy: moi ben ky (Khach / MOYN) ----------
   CachKy: OTP | KySo (khach tai len / ky bang cong cu) | TuDong (may chu ky PFX/PKCS#11) | TaiLen (MOYN tai len)
   TrangThai: ChoKy | DaKy | TuChoi. ChungThu*: thong tin chung thu so (neu ky so). */
IF OBJECT_ID('HopDongMBBenKy') IS NULL
BEGIN
    CREATE TABLE HopDongMBBenKy (
        BenKyID        INT IDENTITY(1,1) PRIMARY KEY,
        HopDongMBID    INT NOT NULL FOREIGN KEY REFERENCES HopDongMB(HopDongMBID) ON DELETE CASCADE,
        Ben            NVARCHAR(10) NOT NULL,            -- Khach | MOYN
        HoTen          NVARCHAR(150) NULL,
        ChucVu         NVARCHAR(100) NULL,
        Email          NVARCHAR(150) NULL,
        SDT            NVARCHAR(30) NULL,
        CachKy         NVARCHAR(10) NULL,
        TrangThai      NVARCHAR(20) NOT NULL DEFAULT N'ChoKy',
        KyLuc          DATETIME2 NULL,
        IP             NVARCHAR(64) NULL,
        UserAgent      NVARCHAR(300) NULL,
        AnhChuKy       NVARCHAR(MAX) NULL,               -- data URL PNG (ve tay) — gioi han 200 KB o backend
        KenhOTP        NVARCHAR(10) NULL,
        DichOTP        NVARCHAR(150) NULL,               -- da che: ***1234 / a***@gmail.com
        ChungThuCN     NVARCHAR(255) NULL,
        ChungThuMST    NVARCHAR(50) NULL,
        ChungThuSerial NVARCHAR(100) NULL,
        ChungThuHetHan DATETIME2 NULL,
        LyDoTuChoi     NVARCHAR(500) NULL,
        ThuTu          INT NOT NULL DEFAULT 1
    );
    CREATE INDEX IX_HopDongMBBenKy_HD ON HopDongMBBenKy(HopDongMBID);
    PRINT '  + bang HopDongMBBenKy';
END ELSE PRINT '  = bang HopDongMBBenKy da co';
GO

/* ---------- 6. HopDongMBLink: link ky gui cho khach — CHI LUU HASH cua token (token 32 byte chi co trong email/SMS) ---------- */
IF OBJECT_ID('HopDongMBLink') IS NULL
BEGIN
    CREATE TABLE HopDongMBLink (
        LinkID       INT IDENTITY(1,1) PRIMARY KEY,
        HopDongMBID  INT NOT NULL FOREIGN KEY REFERENCES HopDongMB(HopDongMBID) ON DELETE CASCADE,
        BenKyID      INT NOT NULL,
        TokenHash    CHAR(64) NOT NULL UNIQUE,
        PhienBan     INT NOT NULL DEFAULT 1,
        HetHan       DATETIME2 NOT NULL,
        VoHieu       BIT NOT NULL DEFAULT 0,
        MoLanDau     DATETIME2 NULL,
        MoLanCuoi    DATETIME2 NULL,
        SoLanMo      INT NOT NULL DEFAULT 0,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_HopDongMBLink_HD ON HopDongMBLink(HopDongMBID);
    PRINT '  + bang HopDongMBLink';
END ELSE PRINT '  = bang HopDongMBLink da co';
GO

/* ---------- 7. HopDongMBOTP: OTP (chi luu hash), 6 so, han 5 phut, sai 5 lan khoa 15 phut ---------- */
IF OBJECT_ID('HopDongMBOTP') IS NULL
BEGIN
    CREATE TABLE HopDongMBOTP (
        OtpID        INT IDENTITY(1,1) PRIMARY KEY,
        BenKyID      INT NOT NULL,
        OtpHash      CHAR(64) NOT NULL,
        Kenh         NVARCHAR(10) NOT NULL,              -- sms | email | zalo
        Dich         NVARCHAR(150) NULL,                 -- da che
        HetHan       DATETIME2 NOT NULL,
        SoLanSai     INT NOT NULL DEFAULT 0,
        KhoaDen      DATETIME2 NULL,
        DungLuc      DATETIME2 NULL,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_HopDongMBOTP_Ben ON HopDongMBOTP(BenKyID, OtpID);
    PRINT '  + bang HopDongMBOTP';
END ELSE PRINT '  = bang HopDongMBOTP da co';
GO

/* ---------- 8. HopDongMBNhatKy: nhat ky CHI THEM (audit trail), moi dong bam noi dong truoc (phat hien sua tay) ---------- */
IF OBJECT_ID('HopDongMBNhatKy') IS NULL
BEGIN
    CREATE TABLE HopDongMBNhatKy (
        NhatKyID     INT IDENTITY(1,1) PRIMARY KEY,
        HopDongMBID  INT NOT NULL FOREIGN KEY REFERENCES HopDongMB(HopDongMBID) ON DELETE CASCADE,
        HanhDong     NVARCHAR(40) NOT NULL,
        ChiTiet      NVARCHAR(MAX) NULL,                 -- JSON
        IP           NVARCHAR(64) NULL,
        UserAgent    NVARCHAR(300) NULL,
        UserID       INT NULL,
        BenKyID      INT NULL,
        Luc          DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        HashTruoc    CHAR(64) NULL,
        Hash         CHAR(64) NOT NULL
    );
    CREATE INDEX IX_HopDongMBNhatKy_HD ON HopDongMBNhatKy(HopDongMBID, NhatKyID);
    PRINT '  + bang HopDongMBNhatKy';
END ELSE PRINT '  = bang HopDongMBNhatKy da co';
GO

/* ---------- 9. Module HOPDONG + chuc nang ----------
   KHONG tu cap quyen cho nhom nao (hop dong la viec cua ke toan / kinh doanh — Quan tri cap). Admin thay san.
   kyso: MacDinhCho = 0 — "nang luc" phai tick moi co: ky so lai / tai len ban MOYN da ky / ky bang cong cu. */
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'HOPDONG')
BEGIN
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'HOPDONG', N'Hợp đồng mua bán', 8);
    PRINT '  + Module HOPDONG';
END ELSE PRINT '  = Module HOPDONG da co';
GO
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang') AND COL_LENGTH('ChucNang', 'MacDinhCho') IS NOT NULL
BEGIN
    MERGE ChucNang AS t
    USING (VALUES
        ('HOPDONG', 'danhsach', N'Danh sách hợp đồng', 1, 1),
        ('HOPDONG', 'mau',      N'Mẫu hợp đồng', 2, 1),
        ('HOPDONG', 'cauhinh',  N'Cấu hình ký', 3, 1),
        ('HOPDONG', 'kyso',     N'Ký số phía MOYN (ký lại / tải lên / ký bằng công cụ) — phải tick mới có', 4, 0)
    ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
         VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang HOPDONG/danhsach, mau, cauhinh, kyso';
END
ELSE IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES
        ('HOPDONG', 'danhsach', N'Danh sách hợp đồng', 1),
        ('HOPDONG', 'mau',      N'Mẫu hợp đồng', 2),
        ('HOPDONG', 'cauhinh',  N'Cấu hình ký', 3),
        ('HOPDONG', 'kyso',     N'Ký số phía MOYN', 4)
    ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang HOPDONG (chua co cot MacDinhCho — chay migration_v684 de kyso thanh nang luc)';
END
GO

/* ---------- 10. Mau hop dong mac dinh (chi chen khi CHUA co) — kế toán sửa lại trong phần mềm ----------
   Co san dieu khoan "thoa thuan ky dien tu" (Luat Giao dich dien tu 2023). Nguyen nho ke toan / luat su ra cau chu. */
IF OBJECT_ID('MauHopDongMB') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM MauHopDongMB WHERE MaMau = N'HDMB_CHUAN')
BEGIN
    INSERT INTO MauHopDongMB (MaMau, TenMau, NoiDung, PhienBan) VALUES (N'HDMB_CHUAN', N'Hợp đồng mua bán hàng hóa (mẫu chuẩn)', N'
<p style="text-align:center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b></p>
<p style="text-align:center"><b>HỢP ĐỒNG MUA BÁN HÀNG HÓA</b><br>Số: {{SoHopDong}}</p>
<p>Hôm nay, ngày {{NgayKy}}, tại {{DiaDiemKy}}, chúng tôi gồm:</p>
<p><b>BÊN BÁN (Bên A):</b> {{BenBan_Ten}}<br>Địa chỉ: {{BenBan_DiaChi}}<br>Mã số thuế: {{BenBan_MST}}<br>Đại diện: {{BenBan_NguoiDaiDien}} — Chức vụ: {{BenBan_ChucVu}}<br>Điện thoại: {{BenBan_SDT}} — Email: {{BenBan_Email}}</p>
<p><b>BÊN MUA (Bên B):</b> {{BenMua_Ten}}<br>Địa chỉ: {{BenMua_DiaChi}}<br>Mã số thuế / Số ĐKKD: {{BenMua_MST}} {{BenMua_SoDKKD}}<br>Đại diện: {{BenMua_NguoiDaiDien}} — Chức vụ: {{BenMua_ChucVu}}<br>Số CCCD: {{BenMua_CCCD}} — Điện thoại: {{BenMua_SDT}} — Email: {{BenMua_Email}}</p>
<p><b>Điều 1. Hàng hóa, số lượng, giá cả</b></p>
{{BangHang}}
<p>Tổng giá trị hợp đồng: <b>{{TongTien}}</b> đồng (bằng chữ: {{TongTienBangChu}}). Giá trên {{GhiChuThue}}.</p>
<p><b>Điều 2. Giao hàng</b><br>Thời gian giao hàng: {{ThoiGianGiao}}. Địa điểm giao hàng: {{DiaDiemGiao}}. Chi phí vận chuyển: {{ChiPhiVanChuyen}}.</p>
<p><b>Điều 3. Thanh toán</b><br>Phương thức: {{PhuongThucThanhToan}}. Thời hạn thanh toán: {{ThoiHanThanhToan}}.</p>
<p><b>Điều 4. Trách nhiệm các bên</b><br>Bên A giao đúng hàng, đúng số lượng, chất lượng, thời hạn đã thỏa thuận. Bên B nhận hàng, kiểm tra và thanh toán đúng hạn. Hàng lỗi do sản xuất được đổi trả trong {{ThoiHanDoiTra}} kể từ ngày nhận.</p>
<p><b>Điều 5. Ký kết bằng phương thức điện tử</b><br>Các bên thỏa thuận giao kết hợp đồng này bằng phương thức điện tử theo Luật Giao dịch điện tử năm 2023: bên B xác nhận ý chí giao kết bằng mã OTP gửi tới số điện thoại / địa chỉ email do chính bên B cung cấp ({{BenMua_SDT}} / {{BenMua_Email}}) hoặc bằng chữ ký số; bên A ký bằng chữ ký số. Các bên công nhận bản điện tử có chữ ký điện tử / chữ ký số kèm nhật ký xác thực của hệ thống có giá trị pháp lý như văn bản ký tay, đóng dấu. Thời điểm giao kết là thời điểm bên ký sau cùng hoàn tất ký.</p>
<p><b>Điều 6. Điều khoản chung</b><br>Hợp đồng có hiệu lực từ ngày ký. Tranh chấp được giải quyết bằng thương lượng; không thành thì đưa ra Tòa án có thẩm quyền. {{DieuKhoanKhac}}</p>
<table style="width:100%;margin-top:24px"><tr><td style="width:50%;text-align:center"><b>ĐẠI DIỆN BÊN A</b><br><i>(ký số)</i><br><br><br><br>{{BenBan_NguoiDaiDien}}</td><td style="width:50%;text-align:center"><b>ĐẠI DIỆN BÊN B</b><br><i>(ký điện tử / ký số)</i><br><br><br><br>{{BenMua_NguoiDaiDien}}</td></tr></table>
');
    PRINT '  + Mau HDMB_CHUAN';
END ELSE PRINT '  = Mau HDMB_CHUAN da co (hoac chua co bang)';
GO

PRINT '=== migration_v893 xong. npm install (backend) + pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [127/178]  migration_v894.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [127/178] migration_v894.sql';
GO

/* ==================================================================================================
   migration_v894.sql — v9.62: HOP DONG MUA BAN GIAI DOAN 2 (Nguyen 14/11/2026: "làm luôn giai đoạn 2")
   --------------------------------------------------------------------------------------------------
   · Phu luc / Bien ban thanh ly: LoaiVanBan (HopDong | PhuLuc | ThanhLy) + HopDongChaID (van ban goc).
   · Hoa don: SoHoaDon / NgayHoaDon ghi tay sau khi ky (ke toan doi chieu voi hoa don dien tu).
   · Nhac han ky tu dong: NhacLanCuoi (utils/nhacHanKy.js, node-cron).
   · Ky tu xa qua CA (VNPT SmartCA / CSC): BenKy.KyTuXaNha + KyTuXaUserId; ChuoiTinCay = ket qua kiem chuoi tin cay
     chung thu (utils/chuoiTinCay.js) de in len trang chung nhan.
   · Them 2 mau: PHULUC_CHUAN, THANHLY_CHUAN (chi chen khi chua co).
   🔴 Chay SAU migration_v893. Moi lenh gac IF — chay lai nhieu lan an toan. Sau do: pm2 restart.
   ================================================================================================== */
PRINT '=== migration_v894: hop dong mua ban giai doan 2 (v9.62) ===';
GO
IF OBJECT_ID('HopDongMB') IS NULL BEGIN RAISERROR (N'!! Chua chay migration_v893 (bang HopDongMB chua co).', 16, 1); END
GO
IF COL_LENGTH('HopDongMB', 'LoaiVanBan') IS NULL BEGIN ALTER TABLE HopDongMB ADD LoaiVanBan NVARCHAR(10) NOT NULL CONSTRAINT DF_HopDongMB_LoaiVanBan DEFAULT N'HopDong'; PRINT '  + HopDongMB.LoaiVanBan'; END ELSE PRINT '  = HopDongMB.LoaiVanBan da co';
GO
IF COL_LENGTH('HopDongMB', 'HopDongChaID') IS NULL BEGIN ALTER TABLE HopDongMB ADD HopDongChaID INT NULL; PRINT '  + HopDongMB.HopDongChaID'; END ELSE PRINT '  = HopDongMB.HopDongChaID da co';
GO
IF COL_LENGTH('HopDongMB', 'SoHoaDon') IS NULL BEGIN ALTER TABLE HopDongMB ADD SoHoaDon NVARCHAR(50) NULL; PRINT '  + HopDongMB.SoHoaDon'; END ELSE PRINT '  = HopDongMB.SoHoaDon da co';
GO
IF COL_LENGTH('HopDongMB', 'NgayHoaDon') IS NULL BEGIN ALTER TABLE HopDongMB ADD NgayHoaDon DATE NULL; PRINT '  + HopDongMB.NgayHoaDon'; END ELSE PRINT '  = HopDongMB.NgayHoaDon da co';
GO
IF COL_LENGTH('HopDongMB', 'NhacLanCuoi') IS NULL BEGIN ALTER TABLE HopDongMB ADD NhacLanCuoi DATETIME2 NULL; PRINT '  + HopDongMB.NhacLanCuoi'; END ELSE PRINT '  = HopDongMB.NhacLanCuoi da co';
GO
IF COL_LENGTH('HopDongMBBenKy', 'KyTuXaNha') IS NULL BEGIN ALTER TABLE HopDongMBBenKy ADD KyTuXaNha NVARCHAR(20) NULL; PRINT '  + HopDongMBBenKy.KyTuXaNha'; END ELSE PRINT '  = HopDongMBBenKy.KyTuXaNha da co';
GO
IF COL_LENGTH('HopDongMBBenKy', 'KyTuXaUserId') IS NULL BEGIN ALTER TABLE HopDongMBBenKy ADD KyTuXaUserId NVARCHAR(100) NULL; PRINT '  + HopDongMBBenKy.KyTuXaUserId'; END ELSE PRINT '  = HopDongMBBenKy.KyTuXaUserId da co';
GO
IF COL_LENGTH('HopDongMBBenKy', 'ChuoiTinCay') IS NULL BEGIN ALTER TABLE HopDongMBBenKy ADD ChuoiTinCay NVARCHAR(300) NULL; PRINT '  + HopDongMBBenKy.ChuoiTinCay'; END ELSE PRINT '  = HopDongMBBenKy.ChuoiTinCay da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_HopDongMB_LoaiVanBan')
BEGIN
    ALTER TABLE HopDongMB WITH CHECK ADD CONSTRAINT CK_HopDongMB_LoaiVanBan CHECK (LoaiVanBan IN (N'HopDong', N'PhuLuc', N'ThanhLy'));
    PRINT '  + CK_HopDongMB_LoaiVanBan';
END ELSE PRINT '  = CK_HopDongMB_LoaiVanBan da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_HopDongMB_Cha')
BEGIN
    CREATE INDEX IX_HopDongMB_Cha ON HopDongMB(HopDongChaID);
    PRINT '  + IX_HopDongMB_Cha';
END
GO

/* ---------- Mau phu luc / thanh ly (chi chen khi chua co; ke toan sua trong phan mem) ---------- */
IF OBJECT_ID('MauHopDongMB') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM MauHopDongMB WHERE MaMau = N'PHULUC_CHUAN')
BEGIN
    INSERT INTO MauHopDongMB (MaMau, TenMau, NoiDung, PhienBan) VALUES (N'PHULUC_CHUAN', N'Phụ lục hợp đồng mua bán (mẫu chuẩn)', N'
<p style="text-align:center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b></p>
<p style="text-align:center"><b>PHỤ LỤC HỢP ĐỒNG</b><br>Số: {{SoHopDong}} — của Hợp đồng số {{HopDongCha_So}} ký ngày {{HopDongCha_Ngay}}</p>
<p>Hôm nay, ngày {{NgayKy}}, tại {{DiaDiemKy}}, chúng tôi gồm:</p>
<p><b>BÊN BÁN (Bên A):</b> {{BenBan_Ten}} — MST {{BenBan_MST}} — Đại diện: {{BenBan_NguoiDaiDien}}, {{BenBan_ChucVu}}</p>
<p><b>BÊN MUA (Bên B):</b> {{BenMua_Ten}} — MST/ĐKKD {{BenMua_MST}} {{BenMua_SoDKKD}} — Đại diện: {{BenMua_NguoiDaiDien}}, {{BenMua_ChucVu}}</p>
<p>Hai bên thống nhất sửa đổi, bổ sung Hợp đồng số {{HopDongCha_So}} như sau:</p>
<p><b>Điều 1. Nội dung sửa đổi, bổ sung</b><br>{{NoiDungSuaDoi}}</p>
{{BangHang}}
<p>Giá trị phụ lục: <b>{{TongTien}}</b> đồng (bằng chữ: {{TongTienBangChu}}).</p>
<p><b>Điều 2. Điều khoản khác</b><br>Các điều khoản khác của Hợp đồng số {{HopDongCha_So}} không thay đổi. Phụ lục là một phần không tách rời của hợp đồng, có hiệu lực từ ngày ký. Các bên ký phụ lục bằng phương thức điện tử (OTP / chữ ký số) như đã thỏa thuận tại hợp đồng.</p>
<table style="width:100%;margin-top:24px"><tr><td style="width:50%;text-align:center"><b>ĐẠI DIỆN BÊN A</b><br><i>(ký số)</i><br><br><br><br>{{BenBan_NguoiDaiDien}}</td><td style="width:50%;text-align:center"><b>ĐẠI DIỆN BÊN B</b><br><i>(ký điện tử / ký số)</i><br><br><br><br>{{BenMua_NguoiDaiDien}}</td></tr></table>
');
    PRINT '  + Mau PHULUC_CHUAN';
END ELSE PRINT '  = Mau PHULUC_CHUAN da co (hoac chua co bang)';
GO
IF OBJECT_ID('MauHopDongMB') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM MauHopDongMB WHERE MaMau = N'THANHLY_CHUAN')
BEGIN
    INSERT INTO MauHopDongMB (MaMau, TenMau, NoiDung, PhienBan) VALUES (N'THANHLY_CHUAN', N'Biên bản thanh lý hợp đồng mua bán (mẫu chuẩn)', N'
<p style="text-align:center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b></p>
<p style="text-align:center"><b>BIÊN BẢN THANH LÝ HỢP ĐỒNG</b><br>Số: {{SoHopDong}} — thanh lý Hợp đồng số {{HopDongCha_So}} ký ngày {{HopDongCha_Ngay}}</p>
<p>Hôm nay, ngày {{NgayKy}}, tại {{DiaDiemKy}}, chúng tôi gồm:</p>
<p><b>BÊN BÁN (Bên A):</b> {{BenBan_Ten}} — MST {{BenBan_MST}} — Đại diện: {{BenBan_NguoiDaiDien}}, {{BenBan_ChucVu}}</p>
<p><b>BÊN MUA (Bên B):</b> {{BenMua_Ten}} — MST/ĐKKD {{BenMua_MST}} {{BenMua_SoDKKD}} — Đại diện: {{BenMua_NguoiDaiDien}}, {{BenMua_ChucVu}}</p>
<p><b>Điều 1. Kết quả thực hiện hợp đồng</b><br>{{KetQuaThucHien}}</p>
<p><b>Điều 2. Nghĩa vụ còn lại</b><br>Giá trị đã thanh toán: {{DaThanhToan}} đồng. Còn phải thanh toán: {{ConPhaiThanhToan}} đồng, thời hạn: {{ThoiHanThanhToanConLai}}. {{NghiaVuKhac}}</p>
<p><b>Điều 3. Hiệu lực</b><br>Hai bên thống nhất thanh lý Hợp đồng số {{HopDongCha_So}} kể từ ngày ký biên bản này; không bên nào còn khiếu nại gì ngoài các nghĩa vụ nêu tại Điều 2. Biên bản ký bằng phương thức điện tử (OTP / chữ ký số) như đã thỏa thuận tại hợp đồng.</p>
<table style="width:100%;margin-top:24px"><tr><td style="width:50%;text-align:center"><b>ĐẠI DIỆN BÊN A</b><br><i>(ký số)</i><br><br><br><br>{{BenBan_NguoiDaiDien}}</td><td style="width:50%;text-align:center"><b>ĐẠI DIỆN BÊN B</b><br><i>(ký điện tử / ký số)</i><br><br><br><br>{{BenMua_NguoiDaiDien}}</td></tr></table>
');
    PRINT '  + Mau THANHLY_CHUAN';
END ELSE PRINT '  = Mau THANHLY_CHUAN da co (hoac chua co bang)';
GO
PRINT '=== migration_v894 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [128/178]  migration_v895.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [128/178] migration_v895.sql';
GO

/* ==================================================================================================
   migration_v895.sql — v9.67: SAN LUONG THEO LENH SAN XUAT -> THUONG THEO SAN PHAM TU DONG (Nguyen 16/11/2026)
   --------------------------------------------------------------------------------------------------
   Nguyen 16/11: "Ky hop dong co nhan vien tra thuong theo kieu san pham. Phan chi dinh san xuat them truong
   nhan vien may mau, chon trong list nhan vien. Phan tinh luong se cap nhat tu day." · "Them chuc nang cap
   nhat anh video gan theo lenh san xuat — so luong anh, video theo danh muc trong ky hop dong KPI theo san
   pham (SL x don gia), phan tinh luong se cap nhat tu day, khong phai cap nhat tay."

   Cach lam:
     1. DonHangSanXuat.NhanVienMayMauID — nguoi MAY MAU cua lenh (FK NhanVien). Luu o lenh (Chi dinh SX / Sua lenh).
     2. Bang SanLuongTheoLenh — MOI dong = mot nguoi lam mot loai san pham cho mot lenh (SL, ngay).
        Nguon = 'MayMau' (tu dong tu cot tren, 1 dong / lenh, SL = 1, Ngay = NgayDat cua lenh) hoac 'Tay'
        (tab "San luong theo lenh": anh, video, ... go SL). TenSanPham phai KHOP ten trong HopDongSanPham cua
        hop dong hieu luc thi moi co don gia — don gia KHONG luu o day, bo tinh luong tra tu hop dong luc tinh
        (sua don gia o hop dong la thang sau tu dung; dong khong khop ten = 0 dong + canh bao o tab KPI).
     3. ChucNang QLSX/sanluong — tab moi.

   🔴 Moi lenh gac IF — chay lai nhieu lan an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v895: san luong theo lenh SX -> thuong san pham tu dong (v9.67) ===';
GO

/* ---------- 1. DonHangSanXuat.NhanVienMayMauID ---------- */
IF COL_LENGTH('DonHangSanXuat', 'NhanVienMayMauID') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD NhanVienMayMauID INT NULL;
    PRINT '  + DonHangSanXuat.NhanVienMayMauID';
END ELSE PRINT '  = DonHangSanXuat.NhanVienMayMauID da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_DonHangSanXuat_NhanVienMayMau')
BEGIN
    ALTER TABLE DonHangSanXuat WITH CHECK ADD CONSTRAINT FK_DonHangSanXuat_NhanVienMayMau
        FOREIGN KEY (NhanVienMayMauID) REFERENCES NhanVien(NhanVienID);
    PRINT '  + FK_DonHangSanXuat_NhanVienMayMau';
END ELSE PRINT '  = FK_DonHangSanXuat_NhanVienMayMau da co';
GO

/* ---------- 2. SanLuongTheoLenh ----------
   FK DonHangID ON DELETE CASCADE: xoa lenh thi dong san luong di theo (routes/qlsx.js DELETE /orders do FK luc chay,
   bang CASCADE xep vao nhom "xoa kem"). FK NhanVienID NO ACTION: nhan vien co san luong thi khong xoa duoc ho so. */
IF OBJECT_ID('SanLuongTheoLenh') IS NULL
BEGIN
    CREATE TABLE SanLuongTheoLenh (
        ID          INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID   INT NOT NULL FOREIGN KEY REFERENCES DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        NhanVienID  INT NOT NULL FOREIGN KEY REFERENCES NhanVien(NhanVienID),
        TenSanPham  NVARCHAR(150) NOT NULL,        -- khop HopDongSanPham.TenSanPham (khong phan biet hoa/thuong)
        SoLuong     DECIMAL(12,2) NOT NULL DEFAULT 0,
        Ngay        DATE NOT NULL,                 -- quyet dinh THANG tinh luong
        Nguon       NVARCHAR(10) NOT NULL DEFAULT N'Tay',   -- 'MayMau' | 'Tay'
        GhiChu      NVARCHAR(255) NULL,
        NguoiTaoID  INT NULL,
        CreatedAt   DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt   DATETIME2 NULL
    );
    CREATE INDEX IX_SanLuongTheoLenh_DH ON SanLuongTheoLenh(DonHangID);
    CREATE INDEX IX_SanLuongTheoLenh_NV_Ngay ON SanLuongTheoLenh(NhanVienID, Ngay);
    PRINT '  + bang SanLuongTheoLenh';
END ELSE PRINT '  = bang SanLuongTheoLenh da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_SanLuongTheoLenh_Nguon')
BEGIN
    ALTER TABLE SanLuongTheoLenh WITH CHECK ADD CONSTRAINT CK_SanLuongTheoLenh_Nguon CHECK (Nguon IN (N'MayMau', N'Tay'));
    PRINT '  + CK_SanLuongTheoLenh_Nguon';
END ELSE PRINT '  = CK_SanLuongTheoLenh_Nguon da co';
GO

/* ---------- 3. ChucNang: QLSX/sanluong (quan ly ghi ho / ra soat) + MYPAY/sanluongcuatoi (nhan vien TU ghi cho minh
   trong "Bang luong cua toi"; chi hien khi hop dong kieu SanPham).
   Nguyen 16/11: "Ghi san luong MAC DINH KHONG CO, phan quyen ai co quyen moi hien thi" => CA HAI MacDinhCho = 0 (nang luc
   phai TICK moi co, nhu QLSX/xemtatca, HOPDONG/kyso): loadUserContext tu dien canView=false khi chua co dong cau hinh
   -> tab/muc an + API 403; Quan tri -> Phan quyen tick cho nhom (hoac ghi de rieng cho nguoi) moi hien. Admin thay san. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang') AND COL_LENGTH('ChucNang', 'MacDinhCho') IS NOT NULL
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('QLSX', 'sanluong', N'Sản lượng theo lệnh (ảnh, video, may mẫu) — phải tick mới có', 15, 0),
                  ('MYPAY', 'sanluongcuatoi', N'Sản lượng theo lệnh của tôi (tự ghi ảnh / video) — phải tick mới có', 2, 0)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN MATCHED THEN UPDATE SET MacDinhCho = 0, TenChucNang = s.TenChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang QLSX/sanluong, MYPAY/sanluongcuatoi (MacDinhCho = 0: phai tick)';
END
ELSE IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    PRINT '  ! ChucNang chua co cot MacDinhCho (migration_v684) — chay v684 truoc, roi chay lai file nay';
END
GO
PRINT '=== migration_v895 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [129/178]  migration_v896.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [129/178] migration_v896.sql';
GO

/* ==================================================================================================
   migration_v896.sql — v9.70: CONG TAC VIEN THIET KE (danh muc + don gia + luong CTV) (Nguyen 16/11/2026)
   --------------------------------------------------------------------------------------------------
   Nguyen 16/11: "Them chuc nang luong CTV, don gia, danh muc CTV. Lenh san xuat them dau tich cong tac vien ben
   truong nhan vien thiet ke. Neu la CTV thi chon list CTV ra. Khong tich thi chon nhan vien thiet ke trong bo phan
   thiet ke. Ky thuat rap chon tu list nhan vien bo phan ky thuat."

     1. Bang CongTacVien: ten, SDT, email, DON GIA THIET KE (dong / lenh), ngan hang, ghi chu, trang thai.
     2. DonHangSanXuat.CongTacVienID (FK) — lenh do CTV thiet ke. ThietKeVien (chuoi ten) VAN duoc ghi = ten CTV
        de moi ban in cu khong doi.
     3. ChucNang DANHMUC/congtacvien (tab danh muc) + PAYROLL/luongctv (tab Luong CTV: so lenh thang x don gia).
   🔴 Moi lenh gac IF — chay lai nhieu lan an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v896: cong tac vien thiet ke (v9.70) ===';
GO

IF OBJECT_ID('CongTacVien') IS NULL
BEGIN
    CREATE TABLE CongTacVien (
        CongTacVienID  INT IDENTITY(1,1) PRIMARY KEY,
        TenCTV         NVARCHAR(150) NOT NULL,
        SDT            NVARCHAR(30) NULL,
        Email          NVARCHAR(150) NULL,
        DonGiaThietKe  DECIMAL(14,2) NOT NULL DEFAULT 0,   -- dong / 1 lenh san xuat
        NganHang       NVARCHAR(200) NULL,                  -- so TK + ngan hang (de chuyen khoan)
        GhiChu         NVARCHAR(255) NULL,
        TrangThai      NVARCHAR(30) NOT NULL DEFAULT N'Đang hợp tác',   -- Đang hợp tác | Ngừng
        CreatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt      DATETIME2 NULL
    );
    PRINT '  + bang CongTacVien';
END ELSE PRINT '  = bang CongTacVien da co';
GO

IF COL_LENGTH('DonHangSanXuat', 'CongTacVienID') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD CongTacVienID INT NULL;
    PRINT '  + DonHangSanXuat.CongTacVienID';
END ELSE PRINT '  = DonHangSanXuat.CongTacVienID da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_DonHangSanXuat_CongTacVien')
BEGIN
    ALTER TABLE DonHangSanXuat WITH CHECK ADD CONSTRAINT FK_DonHangSanXuat_CongTacVien
        FOREIGN KEY (CongTacVienID) REFERENCES CongTacVien(CongTacVienID);
    PRINT '  + FK_DonHangSanXuat_CongTacVien';
END ELSE PRINT '  = FK_DonHangSanXuat_CongTacVien da co';
GO

/* ChucNang: mac dinh tick (1) — tab danh muc + tab luong CTV la viec cua ke toan / quan tri, Phan quyen cam duoc. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('DANHMUC', 'congtacvien', N'Cộng tác viên thiết kế', 20),
                  ('PAYROLL', 'luongctv', N'Lương cộng tác viên thiết kế', 12)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang DANHMUC/congtacvien, PAYROLL/luongctv';
END
GO
PRINT '=== migration_v896 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [130/178]  migration_v897.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [130/178] migration_v897.sql';
GO

/* ==================================================================================================
   migration_v897.sql — v9.71: Users.PhaiDoiMatKhau — tao user khong mat khau => mat khau tam = ten dang nhap,
   dang nhap lan dau BAT doi (Nguyen 16/11/2026: "Khi tao user moi neu khong co mat khau thi dang nhap lan dau yeu cau
   doi mat khau").
   Co = 1: app.js chan toan man hinh bang form doi mat khau (khong Huy), doi xong PUT /auth/change-password ha co.
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v897: Users.PhaiDoiMatKhau (v9.71) ===';
GO
IF COL_LENGTH('Users', 'PhaiDoiMatKhau') IS NULL
BEGIN
    ALTER TABLE Users ADD PhaiDoiMatKhau BIT NOT NULL CONSTRAINT DF_Users_PhaiDoiMatKhau DEFAULT 0;
    PRINT '  + Users.PhaiDoiMatKhau';
END ELSE PRINT '  = Users.PhaiDoiMatKhau da co';
GO
PRINT '=== migration_v897 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [131/178]  migration_v898.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [131/178] migration_v898.sql';
GO

/* ==================================================================================================
   migration_v898.sql — v9.72: HopDongChuyenCan.SoNgayNghiToiDa — thuong chuyen can theo SO NGAY NGHI trong thang
   (Nguyen 17/11/2026: "di lam du so ngay cua thang thi 500k, nghi 2 ngay tren 1 thang thi 300k; thang 30/31 ngay tinh ca
   chu nhat").
   Dong bac kieu MOI: SoCong = 0 + SoNgayNghiToiDa = N (0 = di du). Dong cu (SoCong > 0, SoNgayNghiToiDa NULL) bo tinh van
   chay luat v9.55 cho toi khi khai lai o form hop dong.
   KHONG doi PhuCapXangXe o day — xem sua_phu_cap_xang_xe_theo_ngay_v972.sql (du lieu, chay rieng, mac dinh ROLLBACK).
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v898: HopDongChuyenCan.SoNgayNghiToiDa (v9.72) ===';
GO
IF OBJECT_ID('HopDongChuyenCan') IS NOT NULL AND COL_LENGTH('HopDongChuyenCan', 'SoNgayNghiToiDa') IS NULL
BEGIN
    ALTER TABLE HopDongChuyenCan ADD SoNgayNghiToiDa DECIMAL(5,1) NULL;
    PRINT '  + HopDongChuyenCan.SoNgayNghiToiDa';
END ELSE PRINT '  = HopDongChuyenCan.SoNgayNghiToiDa da co (hoac chua co bang — chay migration_v892 truoc)';
GO
PRINT '=== migration_v898 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [132/178]  migration_v899.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [132/178] migration_v899.sql';
GO

/* ==================================================================================================
   migration_v899.sql — v9.73:
     1. HopDongLaoDong.KieuThuong NVARCHAR(10) -> NVARCHAR(50), BO CHECK "mot gia tri"
        (Nguyen 17/11/2026: "kieu thuong ... co the chon 2 hoac 3 kieu thuong, ap dung ca cac kieu da chon trong tinh luong").
        Luu chuoi tap hop theo thu tu co dinh: 'KPI' | 'SanPham' | 'ChuyenCan' | 'KPI,SanPham' | 'KPI,SanPham,ChuyenCan' ...
        Gia tri cu mot kieu GIU NGUYEN — khong doi du lieu. Luat tach/ghep o backend/utils/kieuThuong.js.
        KHONG dat CHECK moi: to hop hop le do ma kiem; bo CHECK de khoi phai sua migration moi lan them kieu.
     2. BangLuongChiTiet.KieuThuong NVARCHAR(10) -> NVARCHAR(50) (anh chup kieu thuong luc tinh bang).
     3. PhieuNghi.NuaNgay BIT NOT NULL DEFAULT 0 — giay nghi phep NUA NGAY (Tu = Den, tinh 0,5 cong nghi).
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v899: KieuThuong nhieu kieu + PhieuNghi.NuaNgay (v9.73) ===';
GO

/* ---------- 1. HopDongLaoDong.KieuThuong rong ra 50, bo CHECK ---------- */
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_HopDongLaoDong_KieuThuong')
BEGIN
    ALTER TABLE HopDongLaoDong DROP CONSTRAINT CK_HopDongLaoDong_KieuThuong;
    PRINT '  - CK_HopDongLaoDong_KieuThuong (cu: mot kieu KPI/SanPham/ChuyenCan)';
END ELSE PRINT '  = CK_HopDongLaoDong_KieuThuong khong co (da bo)';
GO
IF COL_LENGTH('HopDongLaoDong', 'KieuThuong') IS NOT NULL AND COL_LENGTH('HopDongLaoDong', 'KieuThuong') < 100
BEGIN
    ALTER TABLE HopDongLaoDong ALTER COLUMN KieuThuong NVARCHAR(50) NULL;
    PRINT '  ~ HopDongLaoDong.KieuThuong -> NVARCHAR(50)';
END ELSE PRINT '  = HopDongLaoDong.KieuThuong da du rong (hoac chua co cot — chay migration_v890 truoc)';
GO

/* ---------- 2. BangLuongChiTiet.KieuThuong rong ra 50 ---------- */
IF COL_LENGTH('BangLuongChiTiet', 'KieuThuong') IS NOT NULL AND COL_LENGTH('BangLuongChiTiet', 'KieuThuong') < 100
BEGIN
    ALTER TABLE BangLuongChiTiet ALTER COLUMN KieuThuong NVARCHAR(50) NULL;
    PRINT '  ~ BangLuongChiTiet.KieuThuong -> NVARCHAR(50)';
END ELSE PRINT '  = BangLuongChiTiet.KieuThuong da du rong (hoac chua co cot)';
GO

/* ---------- 2b. BangLuongChiTiet.ThuongKPI / ThuongSP / ThuongCC — tung phan cua Thuong (phieu luong tach dong) ----------
   Thuong van la TONG (cot cu khong doi nghia). Dong tinh truoc v9.73: 3 cot NULL -> phieu luong in mot dong gop nhu cu. */
IF COL_LENGTH('BangLuongChiTiet', 'ThuongKPI') IS NULL
BEGIN
    ALTER TABLE BangLuongChiTiet ADD ThuongKPI DECIMAL(14,2) NULL, ThuongSP DECIMAL(14,2) NULL, ThuongCC DECIMAL(14,2) NULL;
    PRINT '  + BangLuongChiTiet.ThuongKPI / ThuongSP / ThuongCC';
END ELSE PRINT '  = BangLuongChiTiet.ThuongKPI da co';
GO

/* ---------- 3. PhieuNghi.NuaNgay ---------- */
IF OBJECT_ID('PhieuNghi') IS NOT NULL AND COL_LENGTH('PhieuNghi', 'NuaNgay') IS NULL
BEGIN
    ALTER TABLE PhieuNghi ADD NuaNgay BIT NOT NULL CONSTRAINT DF_PhieuNghi_NuaNgay DEFAULT 0;
    PRINT '  + PhieuNghi.NuaNgay';
END ELSE PRINT '  = PhieuNghi.NuaNgay da co (hoac chua co bang PhieuNghi)';
GO

PRINT '=== migration_v899 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [133/178]  migration_v900.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [133/178] migration_v900.sql';
GO

/* ==================================================================================================
   migration_v900.sql — v9.74: HopDongLaoDong.ChuyenCanTinhCN BIT NOT NULL DEFAULT 1
   (Nguyen 17/11/2026: "bo phan van phong nghi chu nhat, thang co 4 hay 5 chu nhat thi lam the nao;
    chi co khoi san xuat la tinh nghi 2 ngay 1 thang").
   1 (mac dinh — moi hop dong hien co): chuyen can theo SO NGAY NGHI dem MOI ngay cua thang, ca chu nhat (luat v9.72).
   0 (van phong nghi CN): CN khong phai ngay phai di lam — khong tinh la nghi, CN di lam cung khong bu.
   Khai o form hop dong (o tich trong khung bac chuyen can). Khong doi du lieu khac.
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v900: HopDongLaoDong.ChuyenCanTinhCN (v9.74) ===';
GO
IF COL_LENGTH('HopDongLaoDong', 'ChuyenCanTinhCN') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD ChuyenCanTinhCN BIT NOT NULL CONSTRAINT DF_HopDongLaoDong_ChuyenCanTinhCN DEFAULT 1;
    PRINT '  + HopDongLaoDong.ChuyenCanTinhCN (mac dinh 1 = tinh ca chu nhat)';
END ELSE PRINT '  = HopDongLaoDong.ChuyenCanTinhCN da co';
GO
PRINT '=== migration_v900 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [134/178]  migration_v901.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [134/178] migration_v901.sql';
GO

/* ==================================================================================================
   migration_v901.sql — v9.75: HANG KY GUI (Nguyen 17/11/2026: "xuat hang ky gui cho khach theo gia ban nguyen gia,
   hop dong chiet khau 12% cho so luong khach ban duoc; khach thanh toan tu tru 12%; ~30 khach, moi khach nhieu mat hang").

   NGHIEP VU (VAS: hang gui ban = TK 157, VAN LA TON KHO cua minh):
     Xuat ky gui   -> PhieuKyGui: KHONG doanh thu, KHONG cong no, KHONG tru XuatCai (hang van la ton kho, chi bot KHA DUNG
                      — cam vao layHangDangGiu nhu don khach dat dang giu).
     Khach bao ban -> PHIEU BAN HANG THAT (PhieuBanHang, CK NPP = % ky gui cua khach): tru ton + cong no + doanh thu nhu moi
                      phieu ban; moi dong ghi KyGuiCTID tro ve dong ky gui -> "da bao ban".
     Khach tra lai -> PhieuKyGuiTra: chi giam "con o khach"; khong chung tu kho nao (hang chua bao gio roi so ton).
     Con o khach   = SoLuongCai − SUM(bao ban, phieu ban chua huy) − SUM(tra, phieu tra chua huy).
   => Moi bao cao tien/doanh thu/lai/cong no DUNG THEO CAU TRUC (khong doc bang moi), khong phai nho loc o dau ca.

   Bang moi: PhieuKyGui, PhieuKyGuiChiTiet, PhieuKyGuiTra, PhieuKyGuiTraChiTiet.
   Cot moi : PhieuBanHangChiTiet.KyGuiCTID (lien ket bao ban), KhachHang.PhanTramCKKyGui (% CK ky gui mac dinh cua khach).
   ChucNang: KHOHANG/kygui (tab "Hàng ký gửi", mac dinh co).
   🔴 KhachHang.PhanTramCKKyGui duoc crudFactory ghi KHONG do cot -> PHAI chay file nay TRUOC pm2 restart, khong thi
      them/sua khach hang loi "Invalid column name".
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v901: hang ky gui (v9.75) ===';
GO

/* ---------- 1. PhieuKyGui ---------- */
IF OBJECT_ID('PhieuKyGui') IS NULL
BEGIN
    CREATE TABLE PhieuKyGui (
        PhieuKGID    INT IDENTITY(1,1) PRIMARY KEY,
        SoPhieu      NVARCHAR(30)  NOT NULL UNIQUE,        -- KG + yy + 4 so
        Ngay         DATE          NOT NULL,
        KhachHangID  INT           NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),
        TenKhach     NVARCHAR(150) NOT NULL,               -- cung khoa voi PhieuBanHang.TenKhach (cong no gom theo TEN)
        PhanTramCK   DECIMAL(5,2)  NOT NULL DEFAULT 0,     -- % CK ky gui (chup luc lap; bao ban lay tu day)
        GhiChu       NVARCHAR(500) NULL,
        TrangThai    NVARCHAR(20)  NOT NULL DEFAULT N'Hoàn thành',   -- 'Hoàn thành' | 'Đã hủy'
        NguoiTaoID   INT           NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        NguoiSuaID   INT           NULL,
        UpdatedAt    DATETIME2     NULL
    );
    CREATE INDEX IX_PhieuKyGui_Khach ON PhieuKyGui(TenKhach, Ngay);
    PRINT '  + PhieuKyGui';
END ELSE PRINT '  = PhieuKyGui da co';
GO

/* ---------- 2. PhieuKyGuiChiTiet ---------- */
IF OBJECT_ID('PhieuKyGuiChiTiet') IS NULL
BEGIN
    CREATE TABLE PhieuKyGuiChiTiet (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        PhieuKGID    INT NOT NULL FOREIGN KEY REFERENCES PhieuKyGui(PhieuKGID) ON DELETE CASCADE,
        MaHangID     INT NOT NULL FOREIGN KEY REFERENCES TheKhoHangHoa(MaHangID),
        MauSacID     INT NOT NULL FOREIGN KEY REFERENCES MauSac(MauSacID),   -- bat buoc mau: kho quan theo mau
        SoLuongCai   INT NOT NULL,
        GiaBanLe     DECIMAL(14,2) NOT NULL DEFAULT 0,     -- nguyen gia 1 cai luc gui (bao ban dung gia nay)
        GhiChu       NVARCHAR(255) NULL
    );
    CREATE INDEX IX_PhieuKyGuiChiTiet_Phieu ON PhieuKyGuiChiTiet(PhieuKGID);
    CREATE INDEX IX_PhieuKyGuiChiTiet_Hang ON PhieuKyGuiChiTiet(MaHangID, MauSacID);
    PRINT '  + PhieuKyGuiChiTiet';
END ELSE PRINT '  = PhieuKyGuiChiTiet da co';
GO

/* ---------- 3. PhieuKyGuiTra (khach tra hang chua ban) ---------- */
IF OBJECT_ID('PhieuKyGuiTra') IS NULL
BEGIN
    CREATE TABLE PhieuKyGuiTra (
        PhieuKGTID   INT IDENTITY(1,1) PRIMARY KEY,
        SoPhieu      NVARCHAR(30)  NOT NULL UNIQUE,        -- KT + yy + 4 so
        Ngay         DATE          NOT NULL,
        KhachHangID  INT           NULL FOREIGN KEY REFERENCES KhachHang(KhachHangID),
        TenKhach     NVARCHAR(150) NOT NULL,
        GhiChu       NVARCHAR(500) NULL,
        TrangThai    NVARCHAR(20)  NOT NULL DEFAULT N'Hoàn thành',
        NguoiTaoID   INT           NULL FOREIGN KEY REFERENCES Users(UserID),
        CreatedAt    DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT '  + PhieuKyGuiTra';
END ELSE PRINT '  = PhieuKyGuiTra da co';
GO
IF OBJECT_ID('PhieuKyGuiTraChiTiet') IS NULL
BEGIN
    CREATE TABLE PhieuKyGuiTraChiTiet (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        PhieuKGTID   INT NOT NULL FOREIGN KEY REFERENCES PhieuKyGuiTra(PhieuKGTID) ON DELETE CASCADE,
        KyGuiCTID    INT NOT NULL FOREIGN KEY REFERENCES PhieuKyGuiChiTiet(ID),
        SoLuongCai   INT NOT NULL
    );
    CREATE INDEX IX_PhieuKyGuiTraChiTiet_CT ON PhieuKyGuiTraChiTiet(KyGuiCTID);
    PRINT '  + PhieuKyGuiTraChiTiet';
END ELSE PRINT '  = PhieuKyGuiTraChiTiet da co';
GO

/* ---------- 4. PhieuBanHangChiTiet.KyGuiCTID — dong phieu ban hang sinh tu BAO BAN ky gui ---------- */
IF COL_LENGTH('PhieuBanHangChiTiet', 'KyGuiCTID') IS NULL
BEGIN
    ALTER TABLE PhieuBanHangChiTiet ADD KyGuiCTID INT NULL;
    PRINT '  + PhieuBanHangChiTiet.KyGuiCTID';
END ELSE PRINT '  = PhieuBanHangChiTiet.KyGuiCTID da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_PhieuBanHangChiTiet_KyGui')
BEGIN
    CREATE INDEX IX_PhieuBanHangChiTiet_KyGui ON PhieuBanHangChiTiet(KyGuiCTID) WHERE KyGuiCTID IS NOT NULL;
    PRINT '  + IX_PhieuBanHangChiTiet_KyGui';
END
GO

/* ---------- 5. KhachHang.PhanTramCKKyGui ---------- */
IF COL_LENGTH('KhachHang', 'PhanTramCKKyGui') IS NULL
BEGIN
    ALTER TABLE KhachHang ADD PhanTramCKKyGui DECIMAL(5,2) NULL;
    PRINT '  + KhachHang.PhanTramCKKyGui';
END ELSE PRINT '  = KhachHang.PhanTramCKKyGui da co';
GO

/* ---------- 6. ChucNang KHOHANG/kygui (key PHAI trung key tab o module.khohang.js getTabs) ---------- */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('KHOHANG', 'kygui', N'Hàng ký gửi (xuất ký gửi, báo bán, trả về)', 9)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang KHOHANG/kygui';
END
GO

PRINT '=== migration_v901 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [135/178]  migration_v902.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [135/178] migration_v902.sql';
GO

/* ==================================================================================================
   migration_v902.sql — v9.76: DonHangSanXuat.MayMauTenSP NVARCHAR(150) NULL
   (Nguyen 17/11/2026: "Nhan vien may mau (thuong theo SP tu dong) them lua chon theo danh muc san pham trong ky hop dong").
   Ten san pham may mau nguoi lap lenh CHON tu danh muc hop dong cua nguoi may mau (vd "May mẫu áo" 150k / "May mẫu quần"
   200k). NULL = luat cu v9.67 (tu lay dong co chu "mẫu" trong hop dong). Dong SanLuongTheoLenh Nguon='MayMau' ghi dung ten nay.
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v902: DonHangSanXuat.MayMauTenSP (v9.76) ===';
GO
IF COL_LENGTH('DonHangSanXuat', 'MayMauTenSP') IS NULL
BEGIN
    ALTER TABLE DonHangSanXuat ADD MayMauTenSP NVARCHAR(150) NULL;
    PRINT '  + DonHangSanXuat.MayMauTenSP';
END ELSE PRINT '  = DonHangSanXuat.MayMauTenSP da co';
GO
PRINT '=== migration_v902 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [136/178]  migration_v903.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [136/178] migration_v903.sql';
GO

/* ==================================================================================================
   migration_v903.sql — v9.77: NHOM KHACH HANG (Nguyen 19/11/2026)
   "Them chuc nang danh muc nhom khach hang, tu them khach hang vao nhom hoac khi tao danh muc khach hang thi chon nhom.
    Dashboard kinh doanh them theo nhom khach hang."

     1. Bang NhomKhachHang (TenNhom duy nhat, MoTa, ThuTu).
     2. KhachHang.NhomKhachHangID (NULL = chua gan nhom) + FK.
     3. ChucNang DANHMUC/nhomkhachhang — tab moi (key PHAI trung key tab o module.danhmuc.js getTabs).

   🔴 Dashboard gom phieu theo TEN khach (PhieuBanHang.TenKhach), con nhom gan o bang KhachHang ⇒ ghep theo TEN
      (LTRIM/RTRIM), cung khoa nghiep vu voi danhmuc.js BANG_TEN_KHACH. Ten khong co trong danh muc ⇒ "Chua gan nhom".
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v903: nhom khach hang (v9.77) ===';
GO

/* ---------- 1. NhomKhachHang ---------- */
IF OBJECT_ID('NhomKhachHang') IS NULL
BEGIN
    CREATE TABLE NhomKhachHang (
        NhomKhachHangID INT IDENTITY(1,1) PRIMARY KEY,
        TenNhom         NVARCHAR(100) NOT NULL UNIQUE,
        MoTa            NVARCHAR(255) NULL,
        ThuTu           INT NULL,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    PRINT '  + NhomKhachHang';
END ELSE PRINT '  = NhomKhachHang da co';
GO

/* ---------- 2. KhachHang.NhomKhachHangID ---------- */
IF COL_LENGTH('KhachHang', 'NhomKhachHangID') IS NULL
BEGIN
    ALTER TABLE KhachHang ADD NhomKhachHangID INT NULL;
    PRINT '  + KhachHang.NhomKhachHangID';
END ELSE PRINT '  = KhachHang.NhomKhachHangID da co';
GO
IF OBJECT_ID('NhomKhachHang') IS NOT NULL AND COL_LENGTH('KhachHang', 'NhomKhachHangID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_KhachHang_NhomKhachHang')
BEGIN
    ALTER TABLE KhachHang ADD CONSTRAINT FK_KhachHang_NhomKhachHang
        FOREIGN KEY (NhomKhachHangID) REFERENCES NhomKhachHang(NhomKhachHangID);
    PRINT '  + FK_KhachHang_NhomKhachHang';
END ELSE PRINT '  = FK_KhachHang_NhomKhachHang da co (hoac chua du bang/cot)';
GO

/* ---------- 3. ChucNang cho tab danh muc moi ---------- */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('DANHMUC', 'nhomkhachhang', N'Nhóm khách hàng', 21)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang DANHMUC/nhomkhachhang';
END
GO

PRINT '=== migration_v903 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [137/178]  migration_v904.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [137/178] migration_v904.sql';
GO

/* ==================================================================================================
   migration_v904.sql — v9.78: XANG XE THEO SO KM (Nguyen 19/11/2026)
   "Sua lai phan xang xe. Quy dinh bao nhieu / 1 km tinh tu nha den cong ty. Don gia chung cua cong ty la bao nhieu 1 km,
    con so km thi moi nguoi khac nhau nen so tien ho tro khac nhau x ngay cong thuc te di lam.
    Them trong cai dat luong tien xang ho tro / 1 km dung chung ca cong ty. So km nhap theo tung nguoi."

     1. CauHinhLuong.XangXeDonGiaKm DECIMAL(14,2) — don gia CHUNG ca cong ty (dong / 1 km).
     2. HopDongLaoDong.SoKmDiLam DECIMAL(6,2)     — so km cua TUNG NGUOI (nha -> cong ty).

   CONG THUC MOI (utils/luongCongNhat.js):
       xang = SoKmDiLam x XangXeDonGiaKm x so ngay cong di lam thuc te
   🔴 CHI ap dung khi CA HAI > 0. Nguoi chua khai km ⇒ GIU luat v9.72 (PhuCapXangXe la dong/NGAY x cong).
      Nho vay khong phai sua het 47 hop dong cung luc, va sua_phu_cap_xang_xe_theo_ngay_v972.sql chi con can
      cho nhung nguoi KHONG khai km.
   🔴 Gac IF — chay lai an toan. Sau khi chay: pm2 restart qlnoibo.
   ================================================================================================== */
PRINT '=== migration_v904: xang xe theo so km (v9.78) ===';
GO

/* ---------- 1. Don gia chung: dong / 1 km ---------- */
IF COL_LENGTH('CauHinhLuong', 'XangXeDonGiaKm') IS NULL
BEGIN
    ALTER TABLE CauHinhLuong ADD XangXeDonGiaKm DECIMAL(14,2) NULL;
    PRINT '  + CauHinhLuong.XangXeDonGiaKm';
END ELSE PRINT '  = CauHinhLuong.XangXeDonGiaKm da co';
GO

/* ---------- 2. So km cua tung nguoi (tren hop dong) ---------- */
IF COL_LENGTH('HopDongLaoDong', 'SoKmDiLam') IS NULL
BEGIN
    ALTER TABLE HopDongLaoDong ADD SoKmDiLam DECIMAL(6,2) NULL;
    PRINT '  + HopDongLaoDong.SoKmDiLam';
END ELSE PRINT '  = HopDongLaoDong.SoKmDiLam da co';
GO

PRINT '=== migration_v904 xong. pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [138/178]  migration_v905.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [138/178] migration_v905.sql';
GO

/* ==================================================================================================
   migration_v905.sql — v9.81: GHI SAN LUONG "LAM LAI MA CU" (khong co lenh SX) — Nguyen 19/11/2026
   --------------------------------------------------------------------------------------------------
   Nguyen 19/11: "Ghi san luong theo lenh, truong lenh SX them dau tich LAM LAI MA CU — nhap ma hang."
   => Co viec lam lai mot ma hang cu, KHONG co lenh san xuat moi nao de chon. Dong san luong van phai
      ghi duoc (de tinh thuong theo san pham), nen:
        1. SanLuongTheoLenh.DonHangID: NOT NULL -> NULL (dong "lam lai" khong gan lenh nao).
        2. Them cot MaHangCu NVARCHAR(100) NULL — go tay ma hang cu.
        3. CHECK: moi dong phai co DonHangID HOAC MaHangCu (khong duoc trong ca hai).

   🔴 DOI COT SANG NULL: khoa ngoai FK_... (DonHangID -> DonHangSanXuat) va index IX_SanLuongTheoLenh_DH
      VAN GIU NGUYEN — ALTER COLUMN chi doi tinh NULL, khong doi kieu, SQL Server cho phep. Du lieu cu
      KHONG doi (moi dong dang co deu co DonHangID).
   🔴 Moi lenh gac IF — chay lai nhieu lan an toan. Sau khi chay: pm2 restart qlnoibo.
   Can migration_v895 (bang SanLuongTheoLenh) chay truoc.
   ================================================================================================== */
PRINT '=== migration_v905: san luong "lam lai ma cu" (v9.81) ===';
GO

IF OBJECT_ID('SanLuongTheoLenh') IS NULL
BEGIN
    PRINT '  !! CHUA CO bang SanLuongTheoLenh — chay migration_v895.sql TRUOC roi chay lai file nay.';
END
GO

/* ---------- 1. DonHangID cho phep NULL ---------- */
IF OBJECT_ID('SanLuongTheoLenh') IS NOT NULL
   AND EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('SanLuongTheoLenh')
               AND name = 'DonHangID' AND is_nullable = 0)
BEGIN
    ALTER TABLE SanLuongTheoLenh ALTER COLUMN DonHangID INT NULL;
    PRINT '  + SanLuongTheoLenh.DonHangID -> NULL duoc';
END ELSE PRINT '  = SanLuongTheoLenh.DonHangID da cho NULL (hoac chua co bang)';
GO

/* ---------- 2. MaHangCu ---------- */
IF OBJECT_ID('SanLuongTheoLenh') IS NOT NULL AND COL_LENGTH('SanLuongTheoLenh', 'MaHangCu') IS NULL
BEGIN
    ALTER TABLE SanLuongTheoLenh ADD MaHangCu NVARCHAR(100) NULL;
    PRINT '  + SanLuongTheoLenh.MaHangCu';
END ELSE PRINT '  = SanLuongTheoLenh.MaHangCu da co';
GO

/* ---------- 3. Rang buoc: phai co lenh HOAC ma hang cu ----------
   Dat SAU khi them cot (batch rieng sau GO) — cung bai hoc migration_v890: them cot roi moi CHECK. */
IF OBJECT_ID('SanLuongTheoLenh') IS NOT NULL AND COL_LENGTH('SanLuongTheoLenh', 'MaHangCu') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_SanLuongTheoLenh_LenhHoacMaCu')
BEGIN
    ALTER TABLE SanLuongTheoLenh WITH CHECK ADD CONSTRAINT CK_SanLuongTheoLenh_LenhHoacMaCu
        CHECK (DonHangID IS NOT NULL OR MaHangCu IS NOT NULL);
    PRINT '  + CK_SanLuongTheoLenh_LenhHoacMaCu';
END ELSE PRINT '  = CK_SanLuongTheoLenh_LenhHoacMaCu da co (hoac thieu cot)';
GO

PRINT '=== migration_v905 xong. Nho: pm2 restart qlnoibo ===';
GO


--------------------------------------------------------------------------------------------------
/* [139/178]  migration_v907.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [139/178] migration_v907.sql';
GO

/* ================================================================================================
   migration_v907.sql — v9.90: THỢ MAY TỰ GHI CÔNG ĐOẠN MAY CỦA MÌNH
   ------------------------------------------------------------------------------------------------
   Nguyen 23/11/2026: *"Công đoạn may phần cập nhật nhân viên và số lượng có thể cho nhân viên tự
   nhập khi phân quyền... hoặc nhân viên thuộc bộ phận may nhập công đoạn của mình... Để cả 2 cách
   cập nhật."* — chốt tiếp: *"chỉ cần thuộc bộ phận May, nhưng chỉ nhìn thấy của mình không thấy
   của người khác. Thêm tick quyền cho người khác như tổ trưởng nhìn thấy hết của mọi người."*

   KHÔNG có bảng/cột mới: dòng thợ may tự ghi vào ĐÚNG bảng `PhanCongMay` mà QLSX › Ghi tiến độ ›
   May vẫn ghi — một nghiệp vụ một luồng, lương khoán may chỉ có một nguồn.

   File này CHỈ thêm MỘT dòng chức năng:
     MYPAY/congdoanmaytatca — "tổ trưởng xem được công đoạn may của MỌI người".
   MacDinhCho = 0 ⇒ mặc định TẮT, phải tick mới có. Bắt buộc opt-in vì đây là quyền MỞ RỘNG phạm vi
   (thấy số của người khác = thấy lương khoán của người khác); mặc định bật cho mọi người là lộ
   lương chéo. Backend đọc bằng coQuyenChucNang() — hàm "không có dòng cấu hình = KHÔNG có quyền",
   ngược hẳn requireChucNang (thiếu cấu hình = cho qua).

   KHÔNG có chức năng cho việc TỰ GHI: theo đúng chốt của Nguyen, cứ thuộc bộ phận "May" là ghi
   được, không phải tick gì. Máy chủ kiểm bộ phận ở chanNeuKhongPhaiThoMay() trong routes/qlsx.js.

   Chạy SAU: migration_v895.sql (đã thêm MYPAY/sanluongcuatoi).
   Chạy TRƯỚC khi pm2 restart. Chạy lại nhiều lần vô hại (MERGE theo khóa ModuleCode + MaChucNang).
   ================================================================================================ */

SET NOCOUNT ON;
GO

/* ---- 1. Chức năng "xem hết của mọi người" (MacDinhCho = 0: phải tick) ---------------------- */
IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NULL
BEGIN
  RAISERROR(N'Bang ChucNang chua co cot MacDinhCho — chay migration_v684.sql truoc roi chay lai file nay.', 16, 1);
END
ELSE
BEGIN
  MERGE ChucNang AS t
  USING (VALUES
    ('MYPAY', 'congdoanmaytatca', N'Công đoạn may: xem của MỌI người (tổ trưởng) — phải tick mới có', 3, 0)
  ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
  WHEN MATCHED THEN UPDATE SET t.TenChucNang = s.TenChucNang, t.ThuTu = s.ThuTu, t.MacDinhCho = s.MacDinhCho
  WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);

  PRINT N'v907: da khai chuc nang MYPAY/congdoanmaytatca (MacDinhCho = 0).';
END
GO

/* ---- 2. Kiểm tra sau khi chạy (CHỈ ĐỌC) ---------------------------------------------------- */
/* a) Dòng chức năng vừa khai. */
SELECT ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho
FROM ChucNang WHERE ModuleCode = 'MYPAY' ORDER BY ThuTu, MaChucNang;

/* b) 🔴 AI SẼ TỰ GHI ĐƯỢC NGAY SAU KHI DEPLOY — mọi tài khoản gắn nhân viên thuộc bộ phận "May".
      Xem trước danh sách này: đúng người thì thôi, có tên lạ thì sửa bộ phận ở Nhân sự trước. */
SELECT u.UserID, u.Username, nv.NhanVienID, nv.HoTen, ISNULL(bp.TenBoPhan, N'(chưa khai)') AS BoPhan
FROM Users u
JOIN NhanVien nv ON nv.NhanVienID = u.NhanVienID
LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
WHERE LTRIM(RTRIM(ISNULL(bp.TenBoPhan, N''))) = N'May'
ORDER BY nv.HoTen;

/* c) Tên bộ phận đang có — nếu bộ phận may của xưởng KHÔNG đặt đúng chữ "May" (vd "Tổ may",
      "May 1") thì KHÔNG ai tự ghi được. Trường hợp đó báo lại để đổi luật so khớp, đừng tự sửa
      tên bộ phận trong CSDL (tên bộ phận còn dùng ở lọc nhân viên Cắt/May nhiều màn khác). */
SELECT BoPhanID, TenBoPhan, (SELECT COUNT(*) FROM NhanVien n WHERE n.BoPhanID = b.BoPhanID) AS SoNhanVien
FROM BoPhan b ORDER BY TenBoPhan;
GO


--------------------------------------------------------------------------------------------------
/* [140/178]  migration_v908.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [140/178] migration_v908.sql';
GO

/* ================================================================================================
   migration_v908.sql — v9.99: TÁCH CHẤM CÔNG + CÔNG ĐOẠN MAY THÀNH CHỨC NĂNG RIÊNG TRONG "BẢNG LƯƠNG CỦA TÔI"
   ------------------------------------------------------------------------------------------------
   ⚠️ BẢN CẬP NHẬT (23/11, lần 2) — nếu đã chạy bản trước thì CHẠY LẠI file này: nay khai HAI dòng
      chức năng thay vì một. MERGE nên chạy lại hoàn toàn vô hại.

   Nguyen 23/11/2026: *"Bảng lương của tôi đang hiện bảng chấm công trên 1 trang. Sửa thành 1 chức
   năng bảng chấm công trong bảng lương của tôi. Vẫn auto có khi tạo user."*
   Tiếp: *"Tách luôn công đoạn may thành chức năng riêng trong bảng lương của tôi."*

   Trước: chấm công là CỘT PHẢI (v9.69), công đoạn may là MỤC CUỐI (v9.90) của trang phiếu lương.
   Nay:   mỗi cái là MỘT CHỨC NĂNG (menu con) riêng của phân hệ MYPAY:
            MYPAY/chamcongcuatoi     — Chấm công của tôi
            MYPAY/congdoanmaycuatoi  — Công đoạn may của tôi

   🔴 Cả hai MacDinhCho = 1 (TICK SẴN) — KHÁC hẳn hai dòng MYPAY đã có trước đó:
        MYPAY/sanluongcuatoi      (v895) MacDinhCho = 0 — phải tick mới có
        MYPAY/congdoanmaytatca    (v907) MacDinhCho = 0 — phải tick mới có
      Ở đây là 1 vì Nguyen chốt *"vẫn auto có khi tạo user"*: đây không phải quyền MỞ RỘNG phạm vi
      (người dùng chỉ xem dữ liệu CỦA CHÍNH MÌNH — máy chủ lọc theo Users.NhanVienID của phiên),
      nên mặc định phải CÓ, y như 'MYPAY/luongcuatoi' (migration_v620). Quản trị muốn giấu thì bỏ
      tick ở Ma trận phân quyền → Chức năng.
      ⚠️ Riêng 'congdoanmaycuatoi' chỉ là CÁI MENU. Ai thật sự GHI được vẫn do máy chủ quyết theo
         bộ phận ("May") — chanNeuKhongPhaiThoMay() trong routes/qlsx.js, đúng chốt v9.90 "chỉ cần
         thuộc bộ phận May, không phải tick gì". Người không thuộc bộ phận May mở mục này ra sẽ
         thấy CÂU LÝ DO, không phải trang trắng (luật "ẩn mà không nói lý do = tệ hơn nút câm").

   Cơ chế "auto có khi tạo user": KHÔNG có bước chép quyền lúc tạo tài khoản. Hệ thống đọc
   ISNULL(ChucNangPermissions.CanView, ISNULL(ChucNang.MacDinhCho, 1)) — nghĩa là chưa có dòng cấu
   hình riêng thì lấy MacDinhCho. Đặt 1 ở đây là đủ để mọi user cũ VÀ mới đều thấy ngay.
   (routes/users.js → bieuThucMacDinhChucNang(); backend/utils/loadUserContext.js.)

   KHÔNG tạo bảng/cột mới. KHÔNG đụng dữ liệu chấm công / PhanCongMay — chỉ khai danh mục chức năng.
   Chạy SAU: migration_v684.sql (cột MacDinhCho). Chạy TRƯỚC khi pm2 restart.
   Chạy lại nhiều lần vô hại (MERGE theo khóa ModuleCode + MaChucNang).
   ================================================================================================ */

SET NOCOUNT ON;
GO

/* ---- 1. Khai HAI chức năng mới (MacDinhCho = 1: tick sẵn cho mọi nhóm) --------------------- */
IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NULL
BEGIN
  /* Bản cài chưa có cột MacDinhCho: vẫn khai được dòng chức năng, và mặc định của hệ thống khi
     thiếu cột cũng là CHO XEM (bieuThucMacDinhChucNang trả hằng '1') — đúng ý "auto có". */
  MERGE ChucNang AS t
  USING (VALUES
    ('MYPAY', 'chamcongcuatoi',    N'Chấm công của tôi — giờ vào / giờ ra', 2),
    ('MYPAY', 'congdoanmaycuatoi', N'Công đoạn may của tôi — thợ may tự ghi', 3)
  ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
  WHEN MATCHED THEN UPDATE SET t.TenChucNang = s.TenChucNang, t.ThuTu = s.ThuTu
  WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);

  PRINT N'v908: da khai MYPAY/chamcongcuatoi + MYPAY/congdoanmaycuatoi (ban cai chua co cot MacDinhCho - mac dinh van la CHO XEM).';
END
ELSE
BEGIN
  MERGE ChucNang AS t
  USING (VALUES
    ('MYPAY', 'chamcongcuatoi',    N'Chấm công của tôi — giờ vào / giờ ra', 2, 1),
    ('MYPAY', 'congdoanmaycuatoi', N'Công đoạn may của tôi — thợ may tự ghi', 3, 1)
  ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
  WHEN MATCHED THEN UPDATE SET t.TenChucNang = s.TenChucNang, t.ThuTu = s.ThuTu, t.MacDinhCho = s.MacDinhCho
  WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);

  PRINT N'v908: da khai MYPAY/chamcongcuatoi + MYPAY/congdoanmaycuatoi (MacDinhCho = 1 - tick san, user moi tu co).';
END
GO

/* ---- 2. Kiểm tra sau khi chạy (CHỈ ĐỌC) ---------------------------------------------------- */
/* a) NĂM dòng chức năng của MYPAY. Kỳ vọng:
      luongcuatoi         MacDinhCho 1 (hoặc NULL — bản cũ khai trước khi có cột)
      chamcongcuatoi      MacDinhCho 1   <= dòng vừa thêm
      congdoanmaycuatoi   MacDinhCho 1   <= dòng vừa thêm
      sanluongcuatoi      MacDinhCho 0
      congdoanmaytatca    MacDinhCho 0                                                           */
SELECT ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho
FROM ChucNang WHERE ModuleCode = 'MYPAY' ORDER BY ThuTu, MaChucNang;

/* b) 🔴 CÓ NHÓM NÀO ĐANG BỊ CHẶN KHÔNG? Dòng cấu hình riêng (nếu ai đó đã bấm Lưu ở Ma trận phân
      quyền) GHI ĐÈ MacDinhCho. Câu này liệt kê nhóm đang CanView = 0 với chức năng mới — kỳ vọng
      KHÔNG CÓ DÒNG NÀO ngay sau khi chạy (vì chưa ai cấu hình riêng cho mã chức năng vừa tạo). */
SELECT cn.MaChucNang, g.GroupID, g.TenNhom, cp.CanView
FROM ChucNangPermissions cp
JOIN ChucNang cn ON cn.ChucNangID = cp.ChucNangID
JOIN Groups g ON g.GroupID = cp.GroupID
WHERE cn.ModuleCode = 'MYPAY' AND cn.MaChucNang IN ('chamcongcuatoi', 'congdoanmaycuatoi')
  AND ISNULL(cp.CanView, 1) = 0
ORDER BY cn.MaChucNang, g.TenNhom;

/* c) Nhắc: ai KHÔNG gắn hồ sơ nhân viên thì vào chức năng này sẽ thấy câu "chưa được liên kết"
      (không phải lỗi — màn hình nói rõ cách xử lý). Danh sách tài khoản đang thiếu liên kết: */
SELECT u.UserID, u.Username, u.HoTen
FROM Users u
WHERE u.NhanVienID IS NULL AND u.IsActive = 1
ORDER BY u.Username;
GO


--------------------------------------------------------------------------------------------------
/* [141/178]  migration_v909.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [141/178] migration_v909.sql';
GO

/* ================================================================================================
   migration_v909.sql — v10.01: CHỨC NĂNG "NGÀY NGHỈ THEO NĂM" TRONG PHÂN HỆ TÍNH LƯƠNG
   ------------------------------------------------------------------------------------------------
   Nguyen 23/11/2026: *"Thêm chức năng xem ngày nghỉ phép của nhân viên trong 1 năm. Tổng cộng bao
   nhiêu ngày đã nghỉ."*

   Thêm MỘT dòng danh mục chức năng: PAYROLL/nghiphepnam — tab "Ngày nghỉ theo năm".
   MacDinhCho = 1 (TICK SẴN) như mọi tab nghiệp vụ bình thường của phân hệ Tính lương
   (so sánh: PAYROLL/nghiphep khai ở migration_v892 cũng không phải quyền opt-in).
   Ai vào được vẫn phải có quyền XEM phân hệ PAYROLL — chức năng chỉ ẩn/hiện TAB bên trong.

   KHÔNG tạo bảng/cột mới, KHÔNG đụng một dòng dữ liệu nào: màn hình chỉ ĐỌC và GỘP lại
   `ChamCongNgay` (mã P / KL / TS / TN) theo đúng cách bảng lương đếm.
   Chạy TRƯỚC khi pm2 restart. Chạy lại nhiều lần vô hại (MERGE theo ModuleCode + MaChucNang).
   ================================================================================================ */

SET NOCOUNT ON;
GO

IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NULL
BEGIN
  MERGE ChucNang AS t
  USING (VALUES ('PAYROLL', 'nghiphepnam', N'Ngày nghỉ theo năm', 4)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
  WHEN MATCHED THEN UPDATE SET t.TenChucNang = s.TenChucNang, t.ThuTu = s.ThuTu
  WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
  PRINT N'v909: da khai PAYROLL/nghiphepnam (ban cai chua co cot MacDinhCho - mac dinh van la CHO XEM).';
END
ELSE
BEGIN
  MERGE ChucNang AS t
  USING (VALUES ('PAYROLL', 'nghiphepnam', N'Ngày nghỉ theo năm', 4, 1)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
  WHEN MATCHED THEN UPDATE SET t.TenChucNang = s.TenChucNang, t.ThuTu = s.ThuTu, t.MacDinhCho = s.MacDinhCho
  WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
  PRINT N'v909: da khai chuc nang PAYROLL/nghiphepnam (MacDinhCho = 1 - tick san).';
END
GO

/* ---- Kiểm tra sau khi chạy (CHỈ ĐỌC) ------------------------------------------------------- */
/* a) Danh mục chức năng của phân hệ Tính lương — phải thấy dòng nghiphepnam. */
SELECT ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho
FROM ChucNang WHERE ModuleCode = 'PAYROLL' ORDER BY ThuTu, MaChucNang;

/* b) ĐỐI CHIẾU SỐ: tổng ngày nghỉ năm nay theo CÙNG công thức mà màn hình dùng
      (SoCong > 0 thì lấy SoCong — giấy nửa ngày = 0,5 — không thì trọn 1 ngày).
      Chạy câu này và so với con số trên màn hình: phải bằng nhau. */
DECLARE @nam INT = YEAR(GETDATE());
SELECT UPPER(LTRIM(RTRIM(cc.MaCham))) AS Ma,
       SUM(CASE WHEN ISNULL(cc.SoCong, 0) > 0 THEN cc.SoCong ELSE 1 END) AS SoNgay,
       COUNT(*) AS SoDongChamCong
FROM ChamCongNgay cc
WHERE YEAR(cc.Ngay) = @nam
  AND UPPER(LTRIM(RTRIM(ISNULL(cc.MaCham, N'')))) IN (N'P', N'KL', N'TS', N'TN')
GROUP BY UPPER(LTRIM(RTRIM(cc.MaCham)))
ORDER BY Ma;

/* c) Phần KHÔNG lên bảng (người đã nghỉ việc) — bảng chỉ liệt kê nhân viên đang làm; màn hình có
      băng cảnh báo khi con số này khác 0, nhưng xem trước ở đây cho chắc. */
SELECT nv.MaNhanVien, nv.HoTen, nv.TrangThaiLaoDong,
       SUM(CASE WHEN ISNULL(cc.SoCong, 0) > 0 THEN cc.SoCong ELSE 1 END) AS SoNgayNghi
FROM ChamCongNgay cc
JOIN NhanVien nv ON nv.NhanVienID = cc.NhanVienID
WHERE YEAR(cc.Ngay) = @nam
  AND UPPER(LTRIM(RTRIM(ISNULL(cc.MaCham, N'')))) IN (N'P', N'KL', N'TS', N'TN')
  AND ISNULL(nv.TrangThaiLaoDong, N'') = N'Đã nghỉ việc'
GROUP BY nv.MaNhanVien, nv.HoTen, nv.TrangThaiLaoDong
ORDER BY nv.HoTen;
GO

--------------------------------------------------------------------------------------------------
/* [142/178]  migration_v910.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [142/178] migration_v910.sql';
GO

/* ================================================================================================
   migration_v910.sql  (v10.10)  —  BẢNG LƯƠNG TỔNG HỢP + FILE CHUYỂN KHOẢN MẪU TECHCOMBANK

   Nguyen 24/11/2026: *"Thêm bảng lương tổng hợp của cả công ty bỏ qua GC/in thêu, CTV thiết kế.
   Xuất ra file CK theo mẫu của Techcombank (tên người thụ hưởng không dấu)."*

   An toàn chạy lại nhiều lần (IF NOT EXISTS / COL_LENGTH / MERGE). KHÔNG sửa dữ liệu đang có.

   Gồm ba phần:
     1. Bảng `DanhMucMaNganHang` — MÃ NGÂN HÀNG 8 SỐ mà Techcombank bắt buộc có ở cột G.
        🔴 VÌ SAO PHẢI CÓ BẢNG NÀY: hồ sơ nhân viên chỉ lưu `NhanVien.TenNganHang` là CHỮ TỰ GÕ
        ("MB", "Quân đội", "MBBank"...). File ngân hàng đòi mã 8 số (01311003...). Không có bảng ánh
        xạ thì hoặc phải gõ tay 47 dòng mỗi tháng, hoặc phần mềm phải ĐOÁN mã — đoán sai là tiền
        chuyển sang ngân hàng khác. Bảng này để kế toán khai MỘT LẦN, dùng mãi.
        ⛔ CỐ Ý KHÔNG nạp sẵn mã nào: mã Citad là dữ liệu của ngân hàng, tôi không tự điền vào CSDL
        thật. Kế toán bấm "Nhập từ file CK cũ" (đọc đúng 2 cột G+H của chính file mẫu) hoặc gõ tay.
     2. Ba cột cấu hình chuyển khoản trên `CauHinhLuong` (số tài khoản công ty, số tham chiếu, diễn giải).
     3. Dòng `ChucNang` cho tab mới PAYROLL/luongtonghop (MacDinhCho = 1 — xem ghi chú ở cuối).
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v910: Luong tong hop + file CK Techcombank ---';
GO

/* ---------------- 1. Danh mục MÃ NGÂN HÀNG ---------------- */
IF OBJECT_ID('DanhMucMaNganHang', 'U') IS NULL
BEGIN
  CREATE TABLE DanhMucMaNganHang (
    ID            INT IDENTITY(1,1) PRIMARY KEY,
    /* Tên ngân hàng NHƯ ĐANG GÕ TRONG HỒ SƠ NHÂN VIÊN (NhanVien.TenNganHang). Khớp theo bản đã
       chuẩn hoá (bỏ dấu, thường hoá, bỏ khoảng trắng/ký tự lạ) nên "MB", "mb bank", "MBBank" khai
       một dòng là đủ; muốn chắc thì khai thêm dòng cho từng cách gõ. */
    TenNganHang   NVARCHAR(200) NOT NULL,
    /* Mã ngân hàng hưởng — cột G của mẫu Techcombank, "Nhập 8 ký tự số".
       VARCHAR chứ KHÔNG phải INT: mã bắt đầu bằng số 0 (01202001) — để kiểu số là mất số 0 đầu,
       ngân hàng từ chối cả file. */
    MaNganHang    VARCHAR(20)   NOT NULL,
    /* Tên ngân hàng VIẾT THEO CÁCH NGÂN HÀNG MUỐN (cột H, "Không bắt buộc nhập"):
       vd "DAU TU VA PHAT TRIEN VN ( BIDV)". Để trống thì cột H trong file để trống. */
    TenNganHangCK NVARCHAR(200) NULL,
    GhiChu        NVARCHAR(255) NULL,
    CreatedAt     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
  );
  /* Một tên ngân hàng chỉ được trỏ tới MỘT mã — trùng là lúc xuất file không biết chọn mã nào. */
  CREATE UNIQUE INDEX UX_DanhMucMaNganHang_Ten ON DanhMucMaNganHang(TenNganHang);
  PRINT '  + Da tao bang DanhMucMaNganHang';
END
ELSE PRINT '  = DanhMucMaNganHang da co, bo qua';
GO

/* ---------------- 2. Cấu hình chuyển khoản (CauHinhLuong ID=1) ---------------- */
IF COL_LENGTH('CauHinhLuong', 'CKTaiKhoanCongTy') IS NULL
BEGIN
  /* Cột B "From Account / Tài khoản chuyển tiền (Nhập tối đa 14 ký tự số)" — tài khoản công ty
     đứng ra chi lương. VARCHAR vì có thể bắt đầu bằng 0. */
  ALTER TABLE CauHinhLuong ADD CKTaiKhoanCongTy VARCHAR(20) NULL;
  PRINT '  + CauHinhLuong.CKTaiKhoanCongTy';
END
ELSE PRINT '  = CauHinhLuong.CKTaiKhoanCongTy da co';
GO
IF COL_LENGTH('CauHinhLuong', 'CKSoThamChieu') IS NULL
BEGIN
  /* Cột A "Reference number / Số tham chiếu" — trong file mẫu mọi dòng đều là "AX04" (mã lô của
     doanh nghiệp tại Techcombank), nên để một ô cấu hình chứ không sinh tự động. */
  ALTER TABLE CauHinhLuong ADD CKSoThamChieu NVARCHAR(50) NULL;
  PRINT '  + CauHinhLuong.CKSoThamChieu';
END
ELSE PRINT '  = CauHinhLuong.CKSoThamChieu da co';
GO
IF COL_LENGTH('CauHinhLuong', 'CKDienGiai') IS NULL
BEGIN
  /* Cột F "Description / Diễn giải" — file mẫu ghi "T9". Để trống thì phần mềm tự dùng "T<tháng>".
     Có {thang} / {nam} trong chuỗi thì thay bằng tháng / năm của kỳ lương đang xuất. */
  ALTER TABLE CauHinhLuong ADD CKDienGiai NVARCHAR(100) NULL;
  PRINT '  + CauHinhLuong.CKDienGiai';
END
ELSE PRINT '  = CauHinhLuong.CKDienGiai da co';
GO

/* ---------------- 3. Chức năng cho tab "Lương tổng hợp" ----------------
   MacDinhCho = 1: đây là tab NGHIỆP VỤ bình thường của phân hệ Tính lương, không phải quyền đặc
   biệt — ai đã được cấp Tính lương thì thấy luôn, khỏi phải đi tick thêm sau khi deploy (đúng cách
   làm của PAYROLL/nghiphepnam v909). Ai không được xem lương thì đã bị chặn ở cấp phân hệ rồi.
   ⚠️ Vẫn phải có DÒNG này: thiếu nó thì ma trận phân quyền không có chỗ để BỎ tick cho người
   không được xem bảng tổng hợp (bài học "TAB MỚI ⇒ INSERT dòng ChucNang cùng migration"). */
IF OBJECT_ID('ChucNang', 'U') IS NOT NULL
BEGIN
  IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NOT NULL
  BEGIN
    MERGE ChucNang AS t
    USING (SELECT N'PAYROLL' AS ModuleCode, N'luongtonghop' AS MaChucNang,
                  N'Lương tổng hợp — cả công ty + xuất file CK' AS TenChucNang, 12 AS ThuTu, 1 AS MacDinhCho) AS s
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN MATCHED THEN UPDATE SET TenChucNang = s.TenChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
         VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang PAYROLL/luongtonghop (MacDinhCho = 1)';
  END
  ELSE PRINT '  ! ChucNang chua co cot MacDinhCho — bo qua (chay migration cu truoc)';
END
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra:';
SELECT 'DanhMucMaNganHang' AS Bang, COUNT(*) AS SoDong FROM DanhMucMaNganHang;
SELECT CKTaiKhoanCongTy, CKSoThamChieu, CKDienGiai FROM CauHinhLuong WHERE ID = 1;
SELECT ModuleCode, MaChucNang, TenChucNang, MacDinhCho
  FROM ChucNang WHERE ModuleCode = N'PAYROLL' AND MaChucNang = N'luongtonghop';
PRINT '--- migration_v910 XONG ---';
PRINT 'Buoc tiep: pm2 restart, roi vao Tinh luong > Luong tong hop > "Ma ngan hang" de khai ma 8 so';
PRINT '(nut "Nhap tu file CK cu" doc dung 2 cot G+H cua chinh file mau Techcombank).';
GO


--------------------------------------------------------------------------------------------------
/* [143/178]  migration_v911.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [143/178] migration_v911.sql';
GO

/* ================================================================================================
   migration_v911.sql  (v10.11)  —  HÌNH THỨC TRẢ LƯƠNG: CHUYỂN KHOẢN hay TIỀN MẶT

   Nguyen 24/11/2026: *"Xuất file CK chọn người xuất file chứ không xuất hết. Tạo được nhóm người
   kiểu trả lương tài khoản hay tiền mặt. Chọn người và bổ sung thông tin. Không ràng buộc."*

   🔴 GIẢ ĐỊNH TÔI ĐANG THEO (nói rõ để anh bác nếu sai): "nhóm người" = **một thuộc tính trên từng
   nhân viên**, không phải bảng nhóm riêng — vì mỗi người chỉ nhận lương theo MỘT hình thức. Đặt
   được **hàng loạt** từ màn hình (tick nhiều người → bấm đặt), nên vẫn đúng nghĩa "tạo nhóm" mà
   không phải thêm bảng + màn hình quản lý nhóm. Nếu anh cần nhiều nhóm tự đặt tên (vd "CK
   Techcombank", "CK Vietcombank", "Tiền mặt tổ cắt") thì nói, tôi đổi sang bảng nhóm.

   ⛔ KHÔNG RÀNG BUỘC: cột này chỉ để **lọc và gợi ý tick sẵn**, KHÔNG chặn gì. Người ghi "Tiền mặt"
   vẫn tick vào file CK được; người chưa khai hình thức vẫn xuất được. Vì vậy cột để NULL thoải mái
   và KHÔNG có CHECK constraint, KHÔNG có DEFAULT — không ai bị ép khai.

   An toàn chạy lại nhiều lần. KHÔNG sửa dữ liệu đang có.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v911: Hinh thuc tra luong (CK / tien mat) ---';
GO

IF COL_LENGTH('NhanVien', 'HinhThucTraLuong') IS NULL
BEGIN
  /* 'CK' = chuyển khoản · 'TM' = tiền mặt · NULL = chưa khai (màn hình hiện "— chưa khai").
     VARCHAR(10) chứ không BIT: sau này có thêm hình thức thứ ba (vd 'VI' ví điện tử) thì thêm giá
     trị, không phải đổi kiểu cột và sửa mọi chỗ đọc. */
  ALTER TABLE NhanVien ADD HinhThucTraLuong VARCHAR(10) NULL;
  PRINT '  + NhanVien.HinhThucTraLuong';
END
ELSE PRINT '  = NhanVien.HinhThucTraLuong da co';
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra — so nguoi theo tung hinh thuc (NULL = chua khai, la binh thuong):';
SELECT ISNULL(HinhThucTraLuong, '(chua khai)') AS HinhThuc, COUNT(*) AS SoNguoi
  FROM NhanVien
  WHERE ISNULL(TrangThaiLaoDong, N'') <> N'Đã nghỉ việc'
  GROUP BY ISNULL(HinhThucTraLuong, '(chua khai)');
PRINT '--- migration_v911 XONG ---';
PRINT 'Buoc tiep: pm2 restart, roi vao Tinh luong > Luong tong hop:';
PRINT '  - tick nhieu nguoi > nut "Hinh thuc tra luong" de dat CK / Tien mat hang loat';
PRINT '  - bam o So tai khoan cua mot dong de bo sung STK / ngan hang / chi nhanh ngay tai cho';
GO


--------------------------------------------------------------------------------------------------
/* [144/178]  migration_v912.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [144/178] migration_v912.sql';
GO

/* ================================================================================================
   migration_v912.sql  (v10.12)  —  ĐỦ TRƯỜNG CỦA MỘT TÀI KHOẢN NHẬN LƯƠNG

   Nguyen 24/11/2026: *"Cột STK nếu thiếu có thể click vào để bổ sung luôn và lưu vào danh mục của
   họ. Lưu đủ các trường yêu cầu của tài khoản."*

   Hồ sơ nhân viên tới trước v10.12 chỉ có BA ô ngân hàng: `SoTaiKhoanNH`, `TenNganHang`,
   `ChiNhanhNH`. Thiếu đúng những thứ ngân hàng ĐÒI để chuyển được tiền:

     1. `TenChuTaiKhoan` — 🔴 QUAN TRỌNG NHẤT. File CK cột D "Tên người thụ hưởng" tới nay lấy
        `HoTen` bỏ dấu. Nhưng tên trên TÀI KHOẢN có thể KHÁC tên trong hồ sơ: người lấy chồng đổi
        tên, hồ sơ ghi tên gọi khác giấy tờ, hoặc lương nhận qua tài khoản người thân. Sai tên thụ
        hưởng là ngân hàng TRẢ VỀ dòng đó. Để trống thì vẫn lấy HoTen như cũ.
     2. `TinhThanhNH` — cột "Province / Địa bàn" của mẫu CK cũ (`/bangluong/ck`), từ trước tới nay
        xuất ra TRỐNG vì không có chỗ nào khai.
     3. `MaNganHangNV` — mã ngân hàng 8 số khai RIÊNG cho người này, đè lên mã tra theo tên ngân
        hàng ở `DanhMucMaNganHang`. Cần vì tên ngân hàng mỗi người gõ một kiểu: ai gõ lạ quá thì
        khai thẳng mã cho người đó, khỏi phải đi sửa danh mục ("không ràng buộc").

   ⛔ Cả ba đều NULL được, KHÔNG DEFAULT, KHÔNG CHECK — không ép ai khai, đúng chốt "không ràng
   buộc". Thiếu thì phần mềm lùi về cách cũ (tên = HoTen, mã = tra danh mục, địa bàn = trống).

   An toàn chạy lại nhiều lần. KHÔNG sửa dữ liệu đang có.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v912: Du truong cua mot tai khoan nhan luong ---';
GO

IF COL_LENGTH('NhanVien', 'TenChuTaiKhoan') IS NULL
BEGIN
  /* Tên ĐÚNG NHƯ ĐĂNG KÝ Ở NGÂN HÀNG. Vẫn lưu CÓ DẤU cho dễ đọc / dễ đối chiếu; lúc xuất file CK
     phần mềm mới bỏ dấu + viết thường (ngân hàng yêu cầu), không bắt kế toán gõ sẵn không dấu. */
  ALTER TABLE NhanVien ADD TenChuTaiKhoan NVARCHAR(200) NULL;
  PRINT '  + NhanVien.TenChuTaiKhoan';
END
ELSE PRINT '  = NhanVien.TenChuTaiKhoan da co';
GO

IF COL_LENGTH('NhanVien', 'TinhThanhNH') IS NULL
BEGIN
  /* Cột "Province / Địa bàn" của mẫu CK cũ. Techcombank 8 cột KHÔNG dùng, nhưng mẫu cũ có và đang
     xuất ra trống — khai ở đây là hai mẫu cùng dùng được một chỗ dữ liệu. */
  ALTER TABLE NhanVien ADD TinhThanhNH NVARCHAR(200) NULL;
  PRINT '  + NhanVien.TinhThanhNH';
END
ELSE PRINT '  = NhanVien.TinhThanhNH da co';
GO

IF COL_LENGTH('NhanVien', 'MaNganHangNV') IS NULL
BEGIN
  /* VARCHAR chứ KHÔNG INT: mã bắt đầu bằng số 0 (01311003) — để kiểu số là mất số 0 đầu, ngân hàng
     từ chối cả file. Cùng lý do với DanhMucMaNganHang.MaNganHang (migration_v910). */
  ALTER TABLE NhanVien ADD MaNganHangNV VARCHAR(20) NULL;
  PRINT '  + NhanVien.MaNganHangNV';
END
ELSE PRINT '  = NhanVien.MaNganHangNV da co';
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra — nhan vien dang lam viec, thieu gi de chuyen khoan duoc:';
SELECT COUNT(*) AS TongNVDangLam,
       SUM(CASE WHEN ISNULL(LTRIM(RTRIM(SoTaiKhoanNH)), N'') = N'' THEN 1 ELSE 0 END) AS ThieuSoTaiKhoan,
       SUM(CASE WHEN ISNULL(LTRIM(RTRIM(TenNganHang)), N'') = N'' THEN 1 ELSE 0 END) AS ThieuTenNganHang,
       SUM(CASE WHEN ISNULL(LTRIM(RTRIM(TenChuTaiKhoan)), N'') = N'' THEN 1 ELSE 0 END) AS ChuaKhaiTenChuTK
  FROM NhanVien
  WHERE ISNULL(TrangThaiLaoDong, N'') <> N'Đã nghỉ việc';
PRINT '--- migration_v912 XONG ---';
PRINT 'Buoc tiep: pm2 restart, roi vao Tinh luong > Luong tong hop > bam o "So tai khoan" cua mot dong';
PRINT '(ChuaKhaiTenChuTK khong phai loi: de trong thi file CK van lay Ho ten nhu cu).';
GO


--------------------------------------------------------------------------------------------------
/* [145/178]  migration_v913.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [145/178] migration_v913.sql';
GO

/* ================================================================================================
   migration_v913.sql  (v10.25)  —  CHAT NỘI BỘ THỜI GIAN THỰC

   Nguyen 26/11/2026: chat 1-1 và chat nhóm bộ phận cho văn phòng / kho / xưởng, có đính kèm ảnh
   (mẫu vải, hàng lỗi, phiếu kho), gắn thẻ #MaDon / #MaHang, và đẩy thông báo khi người nhận không
   mở phần mềm.

   BA BẢNG. An toàn chạy lại nhiều lần. KHÔNG đụng vào bảng nào đang có.

   ⚠️ GHI CHÚ VỀ KHOÁ NGOẠI — đọc trước khi sửa:
     · `ChatMembers.RoomID` và `ChatMessages.RoomID` CÓ khoá ngoại + ON DELETE CASCADE: xoá một
       phòng là dọn sạch thành viên và tin nhắn của phòng đó, không để lại rác.
     · `UserID` / `SenderID` CỐ Ý **không** khai khoá ngoại tới `Users`. Lý do: `PushSubscription`
       (migration_v659) đã có `ON DELETE CASCADE` về `Users`; thêm khoá ngoại ở đây sẽ CHẶN việc xoá
       tài khoản đang chạy được (SQL Server báo lỗi ràng buộc), tức là một tính năng mới đi làm hỏng
       một tính năng cũ. Đổi lại, lịch sử chat không bị xoá theo người — đó là điều MONG MUỐN: tin
       nhắn bàn công việc phải còn để tra lại.
     · Hệ quả: người đã xoá tài khoản vẫn còn tên trong lịch sử chat. Phần mềm hiện "Người dùng đã
       xoá" cho những dòng không tra được `Users`.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v913: Chat noi bo thoi gian thuc ---';
GO

/* ------------------------------------------------------------------ 1. ChatRooms — phòng chat */
IF OBJECT_ID('dbo.ChatRooms', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ChatRooms (
      RoomID      INT IDENTITY(1,1) PRIMARY KEY,
      RoomName    NVARCHAR(150) NULL,
          /* NULL với phòng 1-1: tên hiển thị chính là tên người đối diện, tuỳ người xem là ai.
             Phòng nhóm thì bắt buộc có tên ("Nhóm Kho", "Nhóm Xưởng May"...). */
      RoomType    VARCHAR(10) NOT NULL,
          /* 'PRIVATE' = 1-1  ·  'GROUP' = nhóm. Ràng buộc bằng CHECK ở dưới. */
      KhoaCap     VARCHAR(40) NULL,
          /* 🔴 CHỈ dùng cho PRIVATE: khoá định danh CẶP người, dạng 'u<nhỏ>-u<lớn>' (vd 'u7-u23').
             UNIQUE để hai người bấm chat với nhau cùng lúc KHÔNG tạo ra hai phòng song song —
             lỗi kinh điển của chat 1-1, về sau mỗi người nhắn vào một phòng và không ai thấy ai. */
      CreatedBy   INT NULL,
      CreatedAt   DATETIME2 NOT NULL CONSTRAINT DF_ChatRooms_CreatedAt DEFAULT SYSDATETIME(),
      TinCuoiID   INT NULL,
      TinCuoiLuc  DATETIME2 NULL,
          /* Hai cột trên là BẢN SAO có chủ đích của tin nhắn mới nhất. Không có chúng thì mỗi lần
             mở danh sách phòng phải JOIN + MAX() trên cả bảng tin nhắn — màn hình mở ra chậm dần
             theo thời gian dùng. Cập nhật ngay trong giao dịch gửi tin. */
      CONSTRAINT CK_ChatRooms_Type CHECK (RoomType IN ('PRIVATE', 'GROUP'))
  );
  CREATE UNIQUE INDEX UX_ChatRooms_KhoaCap ON dbo.ChatRooms(KhoaCap) WHERE KhoaCap IS NOT NULL;
  PRINT '  + Bang ChatRooms';
END
ELSE PRINT '  = ChatRooms da co';
GO

/* --------------------------------------------------------- 2. ChatMembers — ai ở trong phòng */
IF OBJECT_ID('dbo.ChatMembers', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ChatMembers (
      RoomID            INT NOT NULL,
      UserID            INT NOT NULL,
      LastReadMessageID INT NULL,
          /* Tin nhắn cuối người này đã đọc. Số chưa đọc = đếm tin trong phòng có MessageID lớn hơn
             số này VÀ không phải do chính mình gửi. */
      LaQuanTri         BIT NOT NULL CONSTRAINT DF_ChatMembers_QT DEFAULT 0,
          /* Người tạo nhóm = quản trị nhóm: thêm/bớt thành viên, đổi tên nhóm. Phòng 1-1 không dùng. */
      VaoLuc            DATETIME2 NOT NULL CONSTRAINT DF_ChatMembers_VaoLuc DEFAULT SYSDATETIME(),
      CONSTRAINT PK_ChatMembers PRIMARY KEY (RoomID, UserID),
      CONSTRAINT FK_ChatMembers_Room FOREIGN KEY (RoomID)
          REFERENCES dbo.ChatRooms(RoomID) ON DELETE CASCADE
  );
  CREATE INDEX IX_ChatMembers_User ON dbo.ChatMembers(UserID) INCLUDE (RoomID, LastReadMessageID);
  PRINT '  + Bang ChatMembers';
END
ELSE PRINT '  = ChatMembers da co';
GO

/* ------------------------------------------------------------------ 3. ChatMessages — tin nhắn */
IF OBJECT_ID('dbo.ChatMessages', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ChatMessages (
      MessageID      INT IDENTITY(1,1) PRIMARY KEY,
      RoomID         INT NOT NULL,
      SenderID       INT NOT NULL,
      Content        NVARCHAR(MAX) NULL,
          /* Lưu NGUYÊN VĂN người gõ, KHÔNG lọc HTML ở đây. Việc chống XSS làm ở lúc HIỂN THỊ
             (escapeHtml rồi mới gắn link #Ma...). Lọc lúc lưu là mất chữ của người ta và vẫn
             không an toàn — xem feedback "Lọc HTML: DỰNG LẠI theo danh sách trắng". */
      AttachmentUrl  NVARCHAR(400) NULL,
          /* Đường dẫn NỘI BỘ dạng '/api/chat/file/<tên file>' — KHÔNG phải '/uploads/...'.
             🔴 Thư mục /uploads của phần mềm là CÔNG KHAI, không cần đăng nhập (server.js:174).
             Ảnh hàng lỗi, phiếu kho, mẫu vải mà nằm trong đó thì ai có link cũng xem được. */
      AttachmentName NVARCHAR(200) NULL,
      AttachmentSize INT NULL,
      RefType        VARCHAR(20) NULL,
      RefCode        NVARCHAR(50) NULL,
          /* Thẻ gắn kèm khi gõ #MaDon / #MaHang. RefType: 'DONHANG' | 'MAHANG' | 'PHIEUKHO'.
             CỐ Ý không khai khoá ngoại: mã có thể bị xoá/đổi sau này, và một tin nhắn cũ nhắc tới
             mã đã xoá vẫn phải đọc được. Bấm vào mà không còn thì phần mềm báo "không tìm thấy". */
      DaXoa          BIT NOT NULL CONSTRAINT DF_ChatMessages_DaXoa DEFAULT 0,
          /* Thu hồi tin = đánh dấu, KHÔNG xoá dòng: số chưa đọc và LastReadMessageID của người khác
             vẫn tham chiếu tới MessageID này. */
      CreatedAt      DATETIME2 NOT NULL CONSTRAINT DF_ChatMessages_CreatedAt DEFAULT SYSDATETIME(),
      CONSTRAINT FK_ChatMessages_Room FOREIGN KEY (RoomID)
          REFERENCES dbo.ChatRooms(RoomID) ON DELETE CASCADE
  );
  /* Truy vấn nóng nhất: "lấy 30 tin mới nhất của phòng X" và "đếm tin chưa đọc". */
  CREATE INDEX IX_ChatMessages_Room ON dbo.ChatMessages(RoomID, MessageID DESC);
  PRINT '  + Bang ChatMessages';
END
ELSE PRINT '  = ChatMessages da co';
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra:';
SELECT
  (SELECT COUNT(*) FROM sys.tables WHERE name IN ('ChatRooms','ChatMembers','ChatMessages')) AS SoBangDaTao,
  (SELECT COUNT(*) FROM dbo.ChatRooms)    AS SoPhong,
  (SELECT COUNT(*) FROM dbo.ChatMessages) AS SoTinNhan,
  (SELECT COUNT(*) FROM dbo.Users WHERE IsActive = 1) AS SoNguoiDungDangHoatDong;
PRINT '--- migration_v913 XONG (SoBangDaTao phai = 3) ---';
PRINT 'Buoc tiep: copy backend\routes\chat.js + backend\utils\chatBus.js + server.js + frontend,';
PRINT 'roi pm2 restart. Chat KHONG can cai them thu vien nao.';
GO


--------------------------------------------------------------------------------------------------
/* [146/178]  migration_v914.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [146/178] migration_v914.sql';
GO

/* ================================================================================================
   migration_v914.sql  (v10.36)  —  ZALO CÁ NHÂN CHO NHÂN VIÊN SALE

   Nguyen 27/11/2026: mỗi sale nối Zalo CÁ NHÂN của mình vào QLNoiBo để chat 1-1 với khách, tra tồn,
   lên ĐƠN ĐẶT cho khách đang chat rồi báo lại qua Zalo; kết thúc đơn đặt thì mở đúng phiếu bán hàng
   có sẵn. Không bot, không gửi hàng loạt.

   BỐN BẢNG + MỘT DÒNG ChucNang. An toàn chạy lại nhiều lần. KHÔNG đụng vào bảng nào đang có.

   ⚠️ ĐỌC TRƯỚC KHI SỬA:
     · `UserZaloSessions.DuLieuMaHoa` là cookie + IMEI + userAgent của TÀI KHOẢN ZALO CÁ NHÂN của
       nhân viên — tức là toàn quyền tài khoản đó. Cột này LUÔN được mã hoá AES-256-GCM bằng khoá
       `ZALO_SESSION_KEY` trong backend\.env (utils/zaloCaNhan.js). KHÔNG có màn hình nào đọc ra
       được bản rõ, kể cả Admin. Mất khoá .env = mọi người phải quét QR lại, KHÔNG mất gì khác.
     · Tin nhắn chỉ lưu từ lúc nối trở đi (Zalo không cho kéo lịch sử cũ qua đường này). Trước đó
       xem trên điện thoại.
     · `KhachHangZalo` là bảng DÙNG CHUNG toàn công ty (không theo sale): một khách Zalo nhắn cho
       hai sale thì cả hai cùng thấy khách đó đã gắn với dòng nào trong Danh mục khách hàng.
     · CỐ Ý không khai khoá ngoại tới Users (cùng lý do migration_v913: PushSubscription cascade
       sẽ chặn xoá tài khoản). Khoá ngoại tới KhachHang thì CÓ, vì xoá khách khỏi danh mục mà còn
       dòng gắn Zalo là rác thật.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v914: Zalo ca nhan cho Sale ---';
GO

/* ------------------------------------------------- 1. UserZaloSessions — phiên Zalo của từng người */
IF OBJECT_ID('dbo.UserZaloSessions', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserZaloSessions (
      UserID        INT NOT NULL PRIMARY KEY,
          /* Một nhân viên = tối đa MỘT tài khoản Zalo. Muốn đổi tài khoản thì Ngắt rồi quét lại. */
      ZaloUID       VARCHAR(30) NULL,
      TenZalo       NVARCHAR(150) NULL,
      AnhDaiDien    NVARCHAR(500) NULL,
      DuLieuMaHoa   NVARCHAR(MAX) NULL,
          /* base64( iv 12 byte + tag 16 byte + AES-256-GCM( JSON{cookie, imei, userAgent} ) ). */
      TrangThai     NVARCHAR(30) NOT NULL CONSTRAINT DF_UZS_TrangThai DEFAULT N'Chưa nối',
          /* 'Chưa nối' · 'Đang nối' · 'Mất kết nối' · 'Bị đè bởi Zalo Web' · 'Cần quét lại' · 'Đã ngắt'.
             Chỉ 'Đang nối' / 'Mất kết nối' / 'Bị đè bởi Zalo Web' được tự khôi phục khi pm2 restart. */
      LoiCuoi       NVARCHAR(500) NULL,
      NoiLuc        DATETIME2 NULL,
      CapNhatLuc    DATETIME2 NOT NULL CONSTRAINT DF_UZS_CapNhatLuc DEFAULT SYSDATETIME()
  );
  PRINT '  + Bang UserZaloSessions';
END
ELSE PRINT '  = UserZaloSessions da co';
GO

/* ----------------------------------------------- 2. UserZaloThreads — hội thoại của từng người */
IF OBJECT_ID('dbo.UserZaloThreads', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserZaloThreads (
      UserID        INT NOT NULL,
      ThreadID      VARCHAR(30) NOT NULL,
          /* Zalo UID của người đối diện (chat 1-1) hoặc ID nhóm. */
      LaNhom        BIT NOT NULL CONSTRAINT DF_UZT_LaNhom DEFAULT 0,
      TenHienThi    NVARCHAR(150) NULL,
      AnhDaiDien    NVARCHAR(500) NULL,
      TinCuoi       NVARCHAR(300) NULL,
      TinCuoiLuc    BIGINT NULL,
          /* Mili-giây epoch do Zalo cấp (`ts`). Giữ nguyên dạng số để sắp xếp, không đổi sang DATETIME2
             (tránh bẫy +7 giờ đã trả giá ở v9.46 và v10.29). */
      ChuaDoc       INT NOT NULL CONSTRAINT DF_UZT_ChuaDoc DEFAULT 0,
      CapNhatLuc    DATETIME2 NOT NULL CONSTRAINT DF_UZT_CapNhatLuc DEFAULT SYSDATETIME(),
      CONSTRAINT PK_UserZaloThreads PRIMARY KEY (UserID, ThreadID)
  );
  CREATE INDEX IX_UserZaloThreads_Moi ON dbo.UserZaloThreads(UserID, TinCuoiLuc DESC);
  PRINT '  + Bang UserZaloThreads';
END
ELSE PRINT '  = UserZaloThreads da co';
GO

/* ------------------------------------------------- 3. UserZaloMessages — tin nhắn (từ lúc nối) */
IF OBJECT_ID('dbo.UserZaloMessages', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserZaloMessages (
      ID            BIGINT IDENTITY(1,1) PRIMARY KEY,
      UserID        INT NOT NULL,
      ThreadID      VARCHAR(30) NOT NULL,
      MsgID         VARCHAR(40) NULL,
          /* ID do Zalo cấp. Dùng để KHÔNG lưu trùng (tin mình gửi qua API sẽ vọng lại qua listener). */
      TuToi         BIT NOT NULL CONSTRAINT DF_UZM_TuToi DEFAULT 0,
          /* 1 = do tài khoản Zalo của nhân viên gửi (từ QLNoiBo HOẶC từ điện thoại — cả hai đều về đây). */
      NguoiGuiUID   VARCHAR(30) NULL,
      TenNguoiGui   NVARCHAR(150) NULL,
      LoaiTin       VARCHAR(30) NOT NULL CONSTRAINT DF_UZM_LoaiTin DEFAULT 'text',
          /* 'text' · 'chat.photo' · 'share.file' · 'chat.sticker' · 'chat.voice' · 'chat.video.msg' · 'khac'
             — giữ nguyên msgType của Zalo để sau này thêm kiểu mới không phải đổi dữ liệu cũ. */
      NoiDung       NVARCHAR(MAX) NULL,
          /* Chữ của tin. Với ảnh/file là tiêu đề/tên file. Lưu NGUYÊN VĂN, chống XSS lúc hiển thị. */
      DinhKemUrl    NVARCHAR(1000) NULL,
      DinhKemThumb  NVARCHAR(1000) NULL,
          /* Link trên CDN của Zalo. Trình duyệt KHÔNG mở thẳng link này mà đi qua
             GET /api/zalocanhan/anh?u=... (có đăng nhập, chỉ cho host của Zalo) — xem routes. */
      ThoiGianZalo  BIGINT NULL,
      DaThuHoi      BIT NOT NULL CONSTRAINT DF_UZM_DaThuHoi DEFAULT 0,
      NhanLuc       DATETIME2 NOT NULL CONSTRAINT DF_UZM_NhanLuc DEFAULT SYSDATETIME()
  );
  CREATE INDEX IX_UserZaloMessages_Thread ON dbo.UserZaloMessages(UserID, ThreadID, ID DESC);
  CREATE UNIQUE INDEX UX_UserZaloMessages_Msg ON dbo.UserZaloMessages(UserID, MsgID) WHERE MsgID IS NOT NULL;
  PRINT '  + Bang UserZaloMessages';
END
ELSE PRINT '  = UserZaloMessages da co';
GO

/* -------------------------------------------- 4. KhachHangZalo — khách Zalo ↔ Danh mục khách hàng */
IF OBJECT_ID('dbo.KhachHangZalo', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.KhachHangZalo (
      ZaloUID       VARCHAR(30) NOT NULL PRIMARY KEY,
      KhachHangID   INT NOT NULL,
      TenZalo       NVARCHAR(150) NULL,
      SoDienThoai   NVARCHAR(30) NULL,
      GanBoiUserID  INT NULL,
      GanLuc        DATETIME2 NOT NULL CONSTRAINT DF_KHZ_GanLuc DEFAULT SYSDATETIME(),
      CONSTRAINT FK_KhachHangZalo_KH FOREIGN KEY (KhachHangID)
          REFERENCES dbo.KhachHang(KhachHangID) ON DELETE CASCADE
  );
  CREATE INDEX IX_KhachHangZalo_KH ON dbo.KhachHangZalo(KhachHangID);
  PRINT '  + Bang KhachHangZalo';
END
ELSE PRINT '  = KhachHangZalo da co';
GO

/* ---------------------- 5. ChucNang KHOHANG/zalo (key PHẢI trùng key tab ở module.khohang.js getTabs) ---------------------- */
/* 🔴 Đây cũng là CÁI CỔNG để thử rủi ro: chỉ cấp chức năng này cho MỘT người (tài khoản Zalo phụ)
   trong 1–2 tuần trước, chưa khoá thì mới cấp cho cả đội sale. Cấp ở Phân quyền › KHOHANG › Zalo. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('KHOHANG', 'zalo', N'Zalo bán hàng (chat khách, tra tồn, lên đơn đặt)', 10)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang KHOHANG/zalo';
END
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra:';
SELECT
  (SELECT COUNT(*) FROM sys.tables WHERE name IN ('UserZaloSessions','UserZaloThreads','UserZaloMessages','KhachHangZalo')) AS SoBangDaTao,
  (SELECT COUNT(*) FROM ChucNang WHERE ModuleCode = 'KHOHANG' AND MaChucNang = 'zalo') AS CoChucNangZalo;
PRINT '--- migration_v914 XONG (SoBangDaTao phai = 4, CoChucNangZalo = 1) ---';
PRINT 'Buoc tiep (TREN MAY CHU):';
PRINT '  1. cd /d D:\QLSX\backend  &&  npm install zca-js            (goi DUY NHAT phai cai them)';
PRINT '  2. Tao khoa:  node -e "console.log(require(''crypto'').randomBytes(32).toString(''hex''))"';
PRINT '     roi tu go vao backend\.env mot dong:  ZALO_SESSION_KEY=<64 ky tu hex vua in ra>';
PRINT '  3. copy backend\utils\zaloCaNhan.js + backend\routes\zalocanhan.js + server.js + frontend, pm2 restart';
PRINT '  4. Phan quyen > KHOHANG > "Zalo ban hang" cho MOT nguoi thu truoc.';
GO


--------------------------------------------------------------------------------------------------
/* [147/178]  migration_v915.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [147/178] migration_v915.sql';
GO

/* ================================================================================================
   migration_v915.sql  (v10.37)  —  ZALO BÁN HÀNG: THU HỒI / XOÁ TIN + bong bóng + đồng bộ lại

   Nguyen 27/11 (sau khi chạy thử v10.36 thành công): "Thêm chức năng thu hồi, xóa tin nhắn".
   Thu hồi trên Zalo cần CẢ HAI mã: msgId (máy chủ cấp) và cliMsgId (máy khách cấp lúc gửi).
   v10.36 mới lưu MsgID → thêm cột CliMsgID. Xoá "phía tôi" thì đánh dấu DaXoa, không xoá dòng
   (giống chat nội bộ v913: số chưa đọc / tin cuối còn tham chiếu).

   Chạy SAU migration_v914. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v915: Zalo thu hoi / xoa tin ---';
GO

IF OBJECT_ID('dbo.UserZaloMessages', 'U') IS NULL
BEGIN
  RAISERROR('Chua chay migration_v914 (thieu bang UserZaloMessages) — chay v914 truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.UserZaloMessages', 'CliMsgID') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloMessages ADD CliMsgID VARCHAR(40) NULL;
  PRINT '  + UserZaloMessages.CliMsgID';
END
ELSE PRINT '  = UserZaloMessages.CliMsgID da co';
GO

IF COL_LENGTH('dbo.UserZaloMessages', 'DaXoa') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloMessages ADD DaXoa BIT NOT NULL CONSTRAINT DF_UZM_DaXoa DEFAULT 0;
  PRINT '  + UserZaloMessages.DaXoa';
END
ELSE PRINT '  = UserZaloMessages.DaXoa da co';
GO

PRINT '';
PRINT '>>> Kiem tra:';
SELECT COL_LENGTH('dbo.UserZaloMessages', 'CliMsgID') AS CoCliMsgID, COL_LENGTH('dbo.UserZaloMessages', 'DaXoa') AS CoDaXoa;
PRINT '--- migration_v915 XONG (ca hai cot phai KHAC NULL). Copy backend\utils\zaloCaNhan.js + routes\zalocanhan.js + frontend, pm2 restart ---';
GO


--------------------------------------------------------------------------------------------------
/* [148/178]  migration_v916.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [148/178] migration_v916.sql';
GO

/* ================================================================================================
   migration_v916.sql — v10.42: QUỸ PHÉP NĂM + ĐƠN XIN NGHỈ CÓ DUYỆT + PHÉP CÓ LƯƠNG TRÊN BẢNG LƯƠNG
   ------------------------------------------------------------------------------------------------
   Nguyen 30/11/2026: *"Sửa nghỉ phép được hưởng nguyên lương cơ bản nếu vẫn còn phép năm. Khi làm đơn
   nghỉ phép check số phép năm còn được nghỉ. Viết chức năng tính nghỉ phép từng người. Mỗi năm tính
   lại phép không cộng dồn năm nay sang năm khác. Tính tự động & Cronjob … 1 ngày/tháng làm việc …
   Nhập tay & Điều chỉnh … Tích hợp Đơn xin nghỉ & Bảng lương."*
   Chốt qua phiếu hỏi (30/11): mốc = hết thử việc + 1 ngày · vào giữa tháng ⇒ tính từ tháng sau ·
   số dư ban đầu HR nhập "còn X ngày đến hết tháng T" · duyệt = HR (Tính lương › Giấy nghỉ phép) HOẶC
   quản lý trực tiếp · vượt quỹ vẫn cho gửi, ngày vượt tự thành không lương · thâm niên +1 ngày mỗi
   đủ 5 năm, máy tự cộng đầu năm.

   KHÔNG có bảng "quỹ phép" lưu số: quỹ được TÍNH từ mốc bắt đầu (hợp đồng / ngày vào) + bảng điều
   chỉnh dưới đây + số ngày P trong ChamCongNgay (nguồn bảng lương đang đọc). Nhờ vậy sửa ngày vào /
   ngày hết thử việc là quỹ đúng lại ngay, không có số cũ nằm chết.

   1. PhepNamDieuChinh — HR nhập: DauKy (số dư đầu kỳ, đến hết tháng T), Thuong (phép thưởng), DieuChinh (±).
   2. PhieuNghi + TrangThai / NguoiDuyetID / DuyetLuc / LyDoTuChoi / NguonTao — đơn nhân viên tự gửi
      chờ duyệt; giấy HR tạo như cũ = 'Đã duyệt' (mọi dòng cũ nhận mặc định này ⇒ không đổi nghĩa).
   3. NhanVien.QuanLyID — quản lý trực tiếp (hồ sơ nhân viên) để duyệt đơn của người dưới quyền.
   4. BangLuongChiTiet.SoPhepCoLuong / LuongPhep — ảnh chụp phần phép có lương của tháng.
   5. ChucNang MYPAY/nghiphepcuatoi — tab "Nghỉ phép của tôi" (MacDinhCho = 1, tick sẵn; thêm vào
      danh sách trắng loadUserContext.js như ba mục tự phục vụ kia).
   Chạy TRƯỚC khi pm2 restart. Chạy lại nhiều lần vô hại. Không đụng dữ liệu cũ.
   ================================================================================================ */
SET NOCOUNT ON;
GO

/* ---------- 1. PhepNamDieuChinh ---------- */
IF OBJECT_ID('dbo.PhepNamDieuChinh', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PhepNamDieuChinh (
        ID           INT IDENTITY(1,1) PRIMARY KEY,
        NhanVienID   INT NOT NULL FOREIGN KEY REFERENCES dbo.NhanVien(NhanVienID) ON DELETE CASCADE,
        Nam          INT NOT NULL,
        Loai         NVARCHAR(12) NOT NULL,          -- DauKy | Thuong | DieuChinh
        SoNgay       DECIMAL(5,1) NOT NULL,          -- DauKy/Thuong >= 0; DieuChinh +/-
        DenHetThang  TINYINT NULL,                   -- CHI DauKy: so du nay la "con X ngay den het thang T" -> may chi cong tu T+1
        Ngay         DATE NOT NULL DEFAULT CAST(SYSDATETIME() AS DATE),
        LyDo         NVARCHAR(255) NULL,
        NguoiTaoID   INT NULL,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE INDEX IX_PhepNamDieuChinh_NV_Nam ON dbo.PhepNamDieuChinh(NhanVienID, Nam);
    /* Moi nguoi moi nam CHI MOT dong dau ky — hai dong la cong doi. */
    CREATE UNIQUE INDEX UX_PhepNamDieuChinh_DauKy ON dbo.PhepNamDieuChinh(NhanVienID, Nam) WHERE Loai = N'DauKy';
    PRINT '  + bang PhepNamDieuChinh';
END ELSE PRINT '  = bang PhepNamDieuChinh da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PhepNamDieuChinh_Loai')
BEGIN
    ALTER TABLE dbo.PhepNamDieuChinh WITH CHECK ADD CONSTRAINT CK_PhepNamDieuChinh_Loai CHECK (Loai IN (N'DauKy', N'Thuong', N'DieuChinh'));
    PRINT '  + CK_PhepNamDieuChinh_Loai';
END ELSE PRINT '  = CK_PhepNamDieuChinh_Loai da co';
GO

/* ---------- 2. PhieuNghi: trang thai duyet ---------- */
IF OBJECT_ID('dbo.PhieuNghi', 'U') IS NULL
BEGIN
    RAISERROR('Chua co bang PhieuNghi — chay database\migration_v892.sql truoc.', 16, 1);
END
GO
IF COL_LENGTH('dbo.PhieuNghi', 'TrangThai') IS NULL
BEGIN
    /* Mac dinh 'Đã duyệt': moi giay HR da tao tu truoc deu da ghi vao cham cong — khong doi nghia dong cu. */
    ALTER TABLE dbo.PhieuNghi ADD TrangThai NVARCHAR(20) NOT NULL CONSTRAINT DF_PhieuNghi_TrangThai DEFAULT N'Đã duyệt';
    PRINT '  + PhieuNghi.TrangThai (mac dinh Đã duyệt)';
END ELSE PRINT '  = PhieuNghi.TrangThai da co';
IF COL_LENGTH('dbo.PhieuNghi', 'NguoiDuyetID') IS NULL BEGIN ALTER TABLE dbo.PhieuNghi ADD NguoiDuyetID INT NULL; PRINT '  + PhieuNghi.NguoiDuyetID'; END ELSE PRINT '  = PhieuNghi.NguoiDuyetID da co';
IF COL_LENGTH('dbo.PhieuNghi', 'DuyetLuc') IS NULL BEGIN ALTER TABLE dbo.PhieuNghi ADD DuyetLuc DATETIME2 NULL; PRINT '  + PhieuNghi.DuyetLuc'; END ELSE PRINT '  = PhieuNghi.DuyetLuc da co';
IF COL_LENGTH('dbo.PhieuNghi', 'LyDoTuChoi') IS NULL BEGIN ALTER TABLE dbo.PhieuNghi ADD LyDoTuChoi NVARCHAR(255) NULL; PRINT '  + PhieuNghi.LyDoTuChoi'; END ELSE PRINT '  = PhieuNghi.LyDoTuChoi da co';
IF COL_LENGTH('dbo.PhieuNghi', 'NguonTao') IS NULL BEGIN ALTER TABLE dbo.PhieuNghi ADD NguonTao NVARCHAR(10) NULL; PRINT '  + PhieuNghi.NguonTao (HR | NV)'; END ELSE PRINT '  = PhieuNghi.NguonTao da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PhieuNghi_TrangThai')
BEGIN
    ALTER TABLE dbo.PhieuNghi WITH CHECK ADD CONSTRAINT CK_PhieuNghi_TrangThai CHECK (TrangThai IN (N'Chờ duyệt', N'Đã duyệt', N'Từ chối', N'Đã huỷ'));
    PRINT '  + CK_PhieuNghi_TrangThai';
END ELSE PRINT '  = CK_PhieuNghi_TrangThai da co';
GO

/* ---------- 3. NhanVien.QuanLyID ---------- */
IF COL_LENGTH('dbo.NhanVien', 'QuanLyID') IS NULL
BEGIN
    ALTER TABLE dbo.NhanVien ADD QuanLyID INT NULL;   -- KHONG cascade: xoa quan ly khong keo theo nhan vien
    PRINT '  + NhanVien.QuanLyID (quan ly truc tiep — duyet don xin nghi)';
END ELSE PRINT '  = NhanVien.QuanLyID da co';
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_NhanVien_QuanLy')
BEGIN
    ALTER TABLE dbo.NhanVien ADD CONSTRAINT FK_NhanVien_QuanLy FOREIGN KEY (QuanLyID) REFERENCES dbo.NhanVien(NhanVienID);
    PRINT '  + FK_NhanVien_QuanLy';
END ELSE PRINT '  = FK_NhanVien_QuanLy da co';
GO

/* ---------- 4. BangLuongChiTiet: phep co luong ---------- */
IF COL_LENGTH('dbo.BangLuongChiTiet', 'SoPhepCoLuong') IS NULL BEGIN ALTER TABLE dbo.BangLuongChiTiet ADD SoPhepCoLuong DECIMAL(6,2) NULL; PRINT '  + BLCT.SoPhepCoLuong'; END ELSE PRINT '  = BLCT.SoPhepCoLuong da co';
IF COL_LENGTH('dbo.BangLuongChiTiet', 'LuongPhep') IS NULL BEGIN ALTER TABLE dbo.BangLuongChiTiet ADD LuongPhep DECIMAL(14,2) NULL; PRINT '  + BLCT.LuongPhep'; END ELSE PRINT '  = BLCT.LuongPhep da co';
GO

/* ---------- 5. ChucNang MYPAY/nghiphepcuatoi (tick san) ---------- */
IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NULL
BEGIN
  MERGE ChucNang AS t
  USING (VALUES ('MYPAY', 'nghiphepcuatoi', N'Nghỉ phép của tôi (quỹ phép, xin nghỉ, duyệt đơn)', 4)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
  WHEN MATCHED THEN UPDATE SET t.TenChucNang = s.TenChucNang, t.ThuTu = s.ThuTu
  WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
  PRINT N'v916: da khai MYPAY/nghiphepcuatoi (ban cai chua co cot MacDinhCho).';
END
ELSE
BEGIN
  MERGE ChucNang AS t
  USING (VALUES ('MYPAY', 'nghiphepcuatoi', N'Nghỉ phép của tôi (quỹ phép, xin nghỉ, duyệt đơn)', 4, 1)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
  WHEN MATCHED THEN UPDATE SET t.TenChucNang = s.TenChucNang, t.ThuTu = s.ThuTu, t.MacDinhCho = s.MacDinhCho
  WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
  PRINT N'v916: da khai chuc nang MYPAY/nghiphepcuatoi (MacDinhCho = 1 - tick san).';
END
GO

/* ---- Kiem tra sau khi chay (CHI DOC) ---- */
SELECT COL_LENGTH('dbo.PhieuNghi', 'TrangThai') AS PhieuNghi_TrangThai, COL_LENGTH('dbo.NhanVien', 'QuanLyID') AS NhanVien_QuanLyID,
       COL_LENGTH('dbo.BangLuongChiTiet', 'SoPhepCoLuong') AS BLCT_SoPhepCoLuong, OBJECT_ID('dbo.PhepNamDieuChinh') AS PhepNamDieuChinh;
/* Nguoi KHONG co moc bat dau tinh phep (khong NgayHetThuViec tren HD, khong HD thu viec, khong NgayVao) — HR khai Ngay vao cho ho. */
SELECT nv.MaNhanVien, nv.HoTen
FROM NhanVien nv
WHERE ISNULL(nv.TrangThaiLaoDong, N'') <> N'Đã nghỉ việc' AND nv.NgayVao IS NULL
  AND NOT EXISTS (SELECT 1 FROM HopDongLaoDong h WHERE h.NhanVienID = nv.NhanVienID AND (h.NgayHetThuViec IS NOT NULL OR (h.LoaiHopDong LIKE N'%hử việc%' AND h.DenNgay IS NOT NULL)))
ORDER BY nv.HoTen;
GO


--------------------------------------------------------------------------------------------------
/* [149/178]  migration_v917.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [149/178] migration_v917.sql';
GO

/* ================================================================================================
   migration_v917.sql  (v10.44)  —  ZALO BÁN HÀNG: tên như trên điện thoại · tab Ưu tiên / Khác ·
                                     nhóm "không nhận ảnh" · dọn tin "chat.undo" lưu nhầm

   Nguyen 1/12:
     · "Tên đang không đồng bộ với zalo trên điện thoại" — điện thoại hiện BIỆT DANH (tên gợi nhớ) sale
       tự đặt cho khách; QLNoiBo hiện tên Zalo của khách. Nay TenHienThi = biệt danh (api.getAliasList),
       tên Zalo gốc giữ ở cột mới TenZalo (để tìm được theo cả hai tên, và để trả lại khi bỏ biệt danh).
     · "thêm tab ưu tiên, khác đang phân loại như ở zalo mobile" — Zalo điện thoại chia Ưu tiên (bạn bè,
       nhóm) / Khác (người lạ). LaBanBe đồng bộ từ danh bạ Zalo; PhanLoai = sale tự chuyển tay
       ('uutien' | 'khac', NULL = theo máy).
     · "thêm lựa chọn cho nhóm: mặc định là nhận ảnh, có lựa chọn không nhận ảnh" — NhanAnh = 0: ảnh/video
       trong nhóm đó KHÔNG tải về máy chủ, khung chat chỉ hiện dòng "[Ảnh]" bấm mới xem (link CDN).
     · Tin "chat.undo" (thông báo thu hồi) từng bị lưu như một tin thường "[chat.undo]" — đánh dấu DaXoa
       để không hiện nữa (từ v10.44 máy chủ không lưu loại này, chỉ đánh dấu tin bị thu hồi).

   Chạy SAU migration_v915. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v917: Zalo ten nhu dien thoai / tab uu tien / nhom khong nhan anh ---';
GO

IF OBJECT_ID('dbo.UserZaloThreads', 'U') IS NULL
BEGIN
  RAISERROR('Chua chay migration_v914 (thieu bang UserZaloThreads) — chay v914 truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TenZalo') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TenZalo NVARCHAR(150) NULL;
  PRINT '  + UserZaloThreads.TenZalo (ten Zalo goc; TenHienThi = biet danh neu co)';
END
ELSE PRINT '  = UserZaloThreads.TenZalo da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'LaBanBe') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD LaBanBe BIT NULL;
  PRINT '  + UserZaloThreads.LaBanBe (1 ban be / 0 nguoi la / NULL chua biet — dong bo tu danh ba)';
END
ELSE PRINT '  = UserZaloThreads.LaBanBe da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'PhanLoai') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD PhanLoai VARCHAR(10) NULL;
  PRINT '  + UserZaloThreads.PhanLoai (uutien | khac | NULL = theo may)';
END
ELSE PRINT '  = UserZaloThreads.PhanLoai da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'NhanAnh') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD NhanAnh BIT NOT NULL CONSTRAINT DF_UZT_NhanAnh DEFAULT 1;
  PRINT '  + UserZaloThreads.NhanAnh (mac dinh 1 = nhan anh)';
END
ELSE PRINT '  = UserZaloThreads.NhanAnh da co';
GO

/* Dọn tin "chat.undo" lưu nhầm như tin thường (chỉ khi đã có cột DaXoa của v915). */
IF COL_LENGTH('dbo.UserZaloMessages', 'DaXoa') IS NOT NULL
BEGIN
  UPDATE dbo.UserZaloMessages SET DaXoa = 1 WHERE LoaiTin = 'chat.undo' AND DaXoa = 0;
  PRINT '  ~ da an ' + CAST(@@ROWCOUNT AS VARCHAR(10)) + ' tin "chat.undo" luu nham';
END
ELSE PRINT '  ! Chua chay migration_v915 (thieu DaXoa) — khong don duoc tin chat.undo; chay v915 roi chay lai file nay';
GO

PRINT '';
PRINT '>>> Kiem tra (ca bon cot phai KHAC NULL):';
SELECT COL_LENGTH('dbo.UserZaloThreads', 'TenZalo') AS CoTenZalo, COL_LENGTH('dbo.UserZaloThreads', 'LaBanBe') AS CoLaBanBe,
       COL_LENGTH('dbo.UserZaloThreads', 'PhanLoai') AS CoPhanLoai, COL_LENGTH('dbo.UserZaloThreads', 'NhanAnh') AS CoNhanAnh;
PRINT '--- migration_v917 XONG. Copy backend\utils\zaloCaNhan.js + routes\zalocanhan.js + frontend, pm2 restart; ten/biet danh tu dong bo sau khi noi Zalo ---';
GO


--------------------------------------------------------------------------------------------------
/* [150/178]  migration_v918.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [150/178] migration_v918.sql';
GO

/* ================================================================================================
   migration_v918.sql  (v10.44)  —  ẢNH SẢN PHẨM THEO TỪNG MÀU CỦA LỆNH SẢN XUẤT (bảng DonHangAnhMau)

   Nguyen 1/12: *"Ghi sản lượng theo lệnh: trường cập nhật ảnh thêm dấu +, thêm màu và tải ảnh theo từng
   màu lên, thêm được nhiều màu, tự tính số màu tải lên"* + *"Phiếu nhập kho hàng hóa khi gắn với lệnh sẽ
   tự nhảy tên SP, mã SP và ảnh sang theo màu, không phải tìm ảnh tải lên nữa"*.

   Vì sao bảng RIÊNG (Nguyen chọn 1/12): ảnh màu của lệnh trước giờ chỉ có ở DonHangChiTietVai.AnhMau —
   đó là DÒNG VẢI (loại vải, số kg…) của form Ra lệnh SX. Thêm màu ở màn sản lượng mà chèn dòng vải rỗng
   là các màn giá thành / cây vải / tỷ lệ vải thấy dòng rác. Bảng này chỉ giữ (lệnh, màu, ảnh); các chỗ
   đọc (nhập kho, thẻ kho, danh sách sản lượng) HỢP hai nguồn: DonHangAnhMau ∪ DonHangChiTietVai.AnhMau.

   Chạy lại an toàn (gác IF). Không sửa dữ liệu cũ.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v918: DonHangAnhMau (anh san pham theo mau cua lenh SX) ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
  RAISERROR('Thieu bang DonHangSanXuat — sai CSDL?', 16, 1);
END
GO

/* --- v10.44b (Nguyen 1/12: "thêm trường tên VAT, đồng bộ trường với danh mục hàng hóa"): hộp "Đơn giá công đoạn
   may" nay khai ĐỦ BA ô của Danh mục › Hàng hóa — Mã hàng (MaSanPham), Tên hàng nội bộ (TenSanPhamTem), và
   TÊN VIẾT HÓA ĐƠN. Cột mới TenHoaDonSP (KHÔNG đặt tên 'TenHoaDon': TheKhoHangHoa và KhachHang đã có cột tên đó,
   trùng tên là mọi câu JOIN không ghi bí danh thành "ambiguous column"). Thẻ kho tạo từ lệnh lấy sang
   TheKhoHangHoa.TenHoaDon; để trống thì hóa đơn lấy Tên hàng như luật v7.46. --- */
IF COL_LENGTH('dbo.DonHangSanXuat', 'TenHoaDonSP') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD TenHoaDonSP NVARCHAR(255) NULL;
  PRINT '  + DonHangSanXuat.TenHoaDonSP (ten viet hoa don cua san pham -> TheKhoHangHoa.TenHoaDon)';
END
ELSE PRINT '  = DonHangSanXuat.TenHoaDonSP da co';
GO

IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.DonHangAnhMau (
    ID         INT IDENTITY(1,1) PRIMARY KEY,
    DonHangID  INT NOT NULL CONSTRAINT FK_DonHangAnhMau_Don REFERENCES dbo.DonHangSanXuat(DonHangID) ON DELETE CASCADE,
    MauSacID   INT NOT NULL CONSTRAINT FK_DonHangAnhMau_Mau REFERENCES dbo.MauSac(MauSacID),
    LinkAnh    NVARCHAR(500) NOT NULL,          -- /uploads/… (qua POST /api/upload, đã nén 1600px)
    ThuTu      INT NOT NULL CONSTRAINT DF_DonHangAnhMau_ThuTu DEFAULT 0,
    NguoiTaoID INT NULL,
    CreatedAt  DATETIME2 NOT NULL CONSTRAINT DF_DonHangAnhMau_CreatedAt DEFAULT SYSDATETIME(),
    UpdatedAt  DATETIME2 NULL,
    CONSTRAINT UQ_DonHangAnhMau UNIQUE (DonHangID, MauSacID)   -- mỗi màu một ảnh cho một lệnh
  );
  CREATE INDEX IX_DonHangAnhMau_Don ON dbo.DonHangAnhMau(DonHangID);
  PRINT '  + bang DonHangAnhMau';
END
ELSE PRINT '  = bang DonHangAnhMau da co';
GO

PRINT '';
PRINT '>>> Kiem tra (CoBang va CoTenHoaDonSP deu phai KHAC NULL):';
SELECT OBJECT_ID('dbo.DonHangAnhMau', 'U') AS CoBang, (SELECT COUNT(*) FROM dbo.DonHangAnhMau) AS SoDong,
       COL_LENGTH('dbo.DonHangSanXuat', 'TenHoaDonSP') AS CoTenHoaDonSP;
PRINT '--- migration_v918 XONG. Copy backend\utils\anhMauLenh.js + anhLenhSX.js, routes\qlsx.js + nhapkho.js + khohang.js + tailieukythuat.js, frontend (module.qlsx.js, module.nhapkho.js, module.khohang.js, module.tailieukythuat.js), pm2 restart ---';
GO


--------------------------------------------------------------------------------------------------
/* [151/178]  migration_v919.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [151/178] migration_v919.sql';
GO

/* ================================================================================================
   migration_v919.sql  (v10.45)  —  ZALO BÁN HÀNG: ĐỒNG BỘ TRẠNG THÁI NGUYÊN BẢN TỪ ZALO ĐIỆN THOẠI

   Nguyen 1/12: *"Nên đồng bộ các trạng thái nguyên bản từ Zalo mobile như tắt thông báo, tên, phân loại
   ưu tiên hay khác. Khi Zalo mobile như nào đồng bộ sang như thế."*

   Tên (biệt danh) đã làm ở v10.44 (migration_v917). Bản này thêm BỐN trạng thái còn lại mà Zalo cho đọc
   qua zca-js (đã tra src/apis.ts 1/12 — có thật, không đoán):
     · api.getMute()              → tắt thông báo (chatEntries / groupChatEntries: {id, duration, startTime,
                                     systemTime, currentTime, muteMode})
     · api.getPinConversations()  → hội thoại ghim ({conversations: [threadId]})
     · api.getLabels()            → PHÂN LOẠI của Zalo ({labelData: [{id, text, color, emoji, conversations[]}]})
     · api.getArchivedChatList()  → hội thoại đã lưu trữ

   🔴 MỘT CHIỀU: Zalo điện thoại → QLNoiBo. QLNoiBo KHÔNG ghi ngược (setMute/setPinnedConversations/
   updateLabels có trong thư viện nhưng cố ý KHÔNG dùng) — tài khoản là Zalo cá nhân thật của sale, mọi
   lệnh ghi đều là rủi ro khoá tài khoản mà không đổi lại được gì. Sale đổi trên điện thoại, máy chủ chép sang.

   Chạy SAU migration_v917. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v919: Zalo dong bo trang thai nguyen ban (tat thong bao / ghim / nhan / luu tru) ---';
GO

IF OBJECT_ID('dbo.UserZaloThreads', 'U') IS NULL
BEGIN
  RAISERROR('Chua chay migration_v914 (thieu bang UserZaloThreads) — chay v914 truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TatThongBao') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TatThongBao BIT NOT NULL CONSTRAINT DF_UZT_TatThongBao DEFAULT 0;
  PRINT '  + UserZaloThreads.TatThongBao';
END
ELSE PRINT '  = UserZaloThreads.TatThongBao da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TatTBDen') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TatTBDen BIGINT NULL;   -- ms epoch het han tat; NULL = tat VINH VIEN
  PRINT '  + UserZaloThreads.TatTBDen (ms epoch; NULL khi TatThongBao=1 = tat vinh vien)';
END
ELSE PRINT '  = UserZaloThreads.TatTBDen da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'DaGhim') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD DaGhim BIT NOT NULL CONSTRAINT DF_UZT_DaGhim DEFAULT 0;
  PRINT '  + UserZaloThreads.DaGhim (ghim tren Zalo dien thoai)';
END
ELSE PRINT '  = UserZaloThreads.DaGhim da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'NhanZalo') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD NhanZalo NVARCHAR(400) NULL;   -- JSON: [{id, ten, mau, emoji}]
  PRINT '  + UserZaloThreads.NhanZalo (JSON nhan "Phan loai" cua Zalo)';
END
ELSE PRINT '  = UserZaloThreads.NhanZalo da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'LuuTru') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD LuuTru BIT NOT NULL CONSTRAINT DF_UZT_LuuTru DEFAULT 0;
  PRINT '  + UserZaloThreads.LuuTru (da luu tru tren Zalo)';
END
ELSE PRINT '  = UserZaloThreads.LuuTru da co';
GO

IF COL_LENGTH('dbo.UserZaloThreads', 'TrangThaiLuc') IS NULL
BEGIN
  ALTER TABLE dbo.UserZaloThreads ADD TrangThaiLuc DATETIME2 NULL;   -- lan dong bo trang thai gan nhat
  PRINT '  + UserZaloThreads.TrangThaiLuc';
END
ELSE PRINT '  = UserZaloThreads.TrangThaiLuc da co';
GO

PRINT '';
PRINT '>>> Kiem tra (ca sau cot phai KHAC NULL):';
SELECT COL_LENGTH('dbo.UserZaloThreads', 'TatThongBao') AS CoTatThongBao, COL_LENGTH('dbo.UserZaloThreads', 'TatTBDen') AS CoTatTBDen,
       COL_LENGTH('dbo.UserZaloThreads', 'DaGhim') AS CoDaGhim, COL_LENGTH('dbo.UserZaloThreads', 'NhanZalo') AS CoNhanZalo,
       COL_LENGTH('dbo.UserZaloThreads', 'LuuTru') AS CoLuuTru, COL_LENGTH('dbo.UserZaloThreads', 'TrangThaiLuc') AS CoTrangThaiLuc;
PRINT '--- migration_v919 XONG. Copy backend\utils\zaloCaNhan.js + routes\zalocanhan.js + frontend\js\module.zalo.js, pm2 restart; trang thai tu dong bo sau ~20 giay hoac bam "Dong bo ten + trang thai" ---';
GO

--------------------------------------------------------------------------------------------------
/* [152/178]  migration_v920.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [152/178] migration_v920.sql';
GO

/* ================================================================================================
   migration_v920.sql  (v10.46)  —  KIỂU LƯƠNG THỨ BA: **KHOÁN** (thợ may ăn theo sản phẩm)

   Nguyen 2/12/2026:
     · *"Thợ may họ chỉ có chuyên cần, lương khoán may, không có lương ngày công hay cơ bản.
        Ký hợp đồng đang bắt buộc phải chọn kiểu lương."*
     · *"Họ vẫn chấm công để tính chuyên cần."*

   VẤN ĐỀ: `CK_HopDongLaoDong_KieuLuong` (migration_v890) chỉ cho N'Thang' / N'Ngay'. Thợ may buộc
   phải chọn một trong hai ⇒ hoặc khai lương cơ bản (bị tính lương ngày công KHÔNG đúng, trả thừa),
   hoặc để trống (bảng lương réo cảnh báo "thiếu lương cơ bản" mỗi tháng cho hàng chục người, lâu dần
   không ai đọc cảnh báo nữa — che mất cảnh báo thật).

   NAY: thêm N'Khoan'. Hợp đồng kiểu Khoán ⇒ bộ tính lương công nhật (`utils/luongCongNhat.js`)
   KHÔNG tính lương theo công, nhưng VẪN tính: chuyên cần (bậc thang theo số ngày nghỉ, lấy từ chấm
   công), phụ cấp, thưởng, BẢO HIỂM (mức đóng × tỷ lệ), thuế, tạm ứng. Tiền may nằm ở màn Lương
   khoán may và cộng vào cột TỔNG PHẢI TRẢ của màn Lương tổng hợp.

   🔴 KHÔNG đụng vào dữ liệu đang có: chỉ NỚI ràng buộc. Mọi hợp đồng Thang/Ngay giữ nguyên.
   Chạy SAU migration_v890. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v920: them kieu luong KHOAN cho hop dong lao dong ---';
GO

IF COL_LENGTH('dbo.HopDongLaoDong', 'KieuLuong') IS NULL
BEGIN
  RAISERROR('Chua chay migration_v890 (thieu cot HopDongLaoDong.KieuLuong) — chay v890 truoc.', 16, 1);
END
GO

/* Ràng buộc CHECK không sửa tại chỗ được: gỡ rồi dựng lại với danh sách mới. */
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_HopDongLaoDong_KieuLuong')
BEGIN
  ALTER TABLE dbo.HopDongLaoDong DROP CONSTRAINT CK_HopDongLaoDong_KieuLuong;
  PRINT '  ~ da go CK_HopDongLaoDong_KieuLuong (ban cu: chi Thang / Ngay)';
END
GO

/* WITH CHECK: dữ liệu đang có phải hợp lệ — nếu có giá trị lạ thì câu này BÁO LỖI thay vì âm thầm
   tạo ràng buộc "không tin được" (NOCHECK). Lỗi ở đây nghĩa là trong bảng có KieuLuong lạ, phải xem. */
ALTER TABLE dbo.HopDongLaoDong WITH CHECK
  ADD CONSTRAINT CK_HopDongLaoDong_KieuLuong
  CHECK (KieuLuong IS NULL OR KieuLuong IN (N'Thang', N'Ngay', N'Khoan'));
PRINT '  + CK_HopDongLaoDong_KieuLuong (nay co them N''Khoan'')';
GO

PRINT '';
PRINT '>>> Kiem tra — phai ra 1 dong, definition co chu Khoan:';
SELECT name, definition FROM sys.check_constraints WHERE name = 'CK_HopDongLaoDong_KieuLuong';
PRINT '';
PRINT '>>> Dem hop dong theo kieu luong (truoc khi khai Khoan thi chua co dong Khoan nao):';
SELECT ISNULL(KieuLuong, N'(trong)') AS KieuLuong, COUNT(*) AS SoHopDong
  FROM dbo.HopDongLaoDong GROUP BY KieuLuong ORDER BY 1;
PRINT '--- migration_v920 XONG. Copy backend\utils\luongCongNhat.js + backend\routes\payroll.js + frontend\js\module.hrm.js, pm2 restart; roi doi hop dong tho may sang kieu Khoan va khai Muc dong BHXH ---';
GO


--------------------------------------------------------------------------------------------------
/* [153/178]  migration_v921.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [153/178] migration_v921.sql';
GO

/* ================================================================================================
   migration_v921.sql  (v10.47)  —  PHÂN HỆ THIẾT KẾ & IN TEM NHÃN (kiểu BarTender)

   Nguyen 2/12/2026: *"Tham khảo cơ chế cấu hình và thiết kế tem nhãn của BarTender để xây phân hệ
   Thiết kế & In Tem Nhãn tích hợp vào QLNoiBo"*, và chốt bằng 4 câu trả lời:
     · Điểm vào in tem = **MỘT LỆNH SẢN XUẤT**. Mã SP / Tên SP lấy từ ô đã khai ở *Đơn giá công đoạn
       may* / *Đơn giá giao gia công* (v10.44b/c), **thêm ô Thành phần** vào đúng khối đó.
     · **BỎ Size** khỏi tem.
     · **Màu** lấy từ danh sách màu của lệnh (đúng danh sách màn *Ghi sản lượng* đang hiện).
     · Mã hàng chưa có mã vạch ⇒ **sinh EAN-13 theo dải GS1** của công ty, có số kiểm tra.

   BA THỨ FILE NÀY THÊM:
     1. DonHangSanXuat.ThanhPhanVai — ô thứ TƯ của khối Mã/Tên SP (vd "95% cotton, 5% spandex").
     2. Bảng LabelTemplates — mẫu tem thiết kế được (khổ mm, bo góc, số tem/hàng, JSON các khối).
     3. ChucNang QLSX/temnhan — tab mới PHẢI có dòng này thì ma trận phân quyền mới bỏ tick được.

   🔴 KHÔNG seed mẫu tem mặc định bằng SQL: thân mẫu là JSON dài, chép vào đây là có HAI bản phải
   giữ đồng bộ bằng tay. Máy chủ tự tạo mẫu mặc định từ `backend/utils/temNhan.js` (MAU_MAC_DINH)
   ngay lần đầu mở màn Tem nhãn — một nguồn sự thật duy nhất.

   🔴 KHÔNG đẻ bảng đếm mã vạch: số EAN-13 kế tiếp đọc thẳng từ TheKhoHangHoa.MaBarcode theo dải
   GS1 đang khai (CauHinh khoá 'TEM_GS1'). Thêm bộ đếm riêng là thêm một nguồn có thể lệch.

   Chạy SAU migration_v918. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v921: Thiet ke & In tem nhan (LabelTemplates + ThanhPhanVai + ChucNang) ---';
GO

/* ---------------- 1. Ô THÀNH PHẦN trên lệnh sản xuất ---------------- */
IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang DonHangSanXuat — chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO
IF COL_LENGTH('dbo.DonHangSanXuat', 'ThanhPhanVai') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD ThanhPhanVai NVARCHAR(255) NULL;
  PRINT '  + DonHangSanXuat.ThanhPhanVai (vd: 95% cotton, 5% spandex — in len tem)';
END
ELSE PRINT '  = DonHangSanXuat.ThanhPhanVai da co';
GO

/* ---------------- 2. MẪU TEM ----------------
   DuLieuJson: mảng các khối trên tem, toạ độ tính bằng mm tính từ góc trên-trái của con tem:
     [{ id, loai:'text'|'barcode'|'anh'|'khung', x, y, rong, cao, cuChuPt, dam, nghieng, can,
        nguon:'' | 'MaSP' | 'TenSP' | ..., chuTinh, truoc, sau, dinhDang:'' | 'tien', macDinh, xoay }]
   Giữ ở NVARCHAR(MAX) + kiểm bằng ISJSON: cấu trúc khối còn đổi theo thiết kế, đẩy thành cột là
   mỗi lần thêm thuộc tính lại một migration. */
IF OBJECT_ID('dbo.LabelTemplates', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.LabelTemplates (
    MauTemID     INT IDENTITY(1,1) PRIMARY KEY,
    TenMau       NVARCHAR(150) NOT NULL,
    MoTa         NVARCHAR(300) NULL,
    RongMm       DECIMAL(7,2) NOT NULL CONSTRAINT DF_LabelTpl_Rong DEFAULT 70,
    CaoMm        DECIMAL(7,2) NOT NULL CONSTRAINT DF_LabelTpl_Cao  DEFAULT 50,
    SoTemMotHang INT NOT NULL CONSTRAINT DF_LabelTpl_SoTem DEFAULT 1,
    LeTrenMm     DECIMAL(7,2) NOT NULL CONSTRAINT DF_LabelTpl_LeTren DEFAULT 0,
    LeTraiMm     DECIMAL(7,2) NOT NULL CONSTRAINT DF_LabelTpl_LeTrai DEFAULT 0,
    GapNgangMm   DECIMAL(7,2) NOT NULL CONSTRAINT DF_LabelTpl_GapN DEFAULT 0,
    GapDocMm     DECIMAL(7,2) NOT NULL CONSTRAINT DF_LabelTpl_GapD DEFAULT 0,
    BoGocMm      DECIMAL(7,2) NOT NULL CONSTRAINT DF_LabelTpl_BoGoc DEFAULT 0,
    VienTem      BIT NOT NULL CONSTRAINT DF_LabelTpl_Vien DEFAULT 0,
    DuLieuJson   NVARCHAR(MAX) NOT NULL,
    LaMacDinh    BIT NOT NULL CONSTRAINT DF_LabelTpl_MacDinh DEFAULT 0,
    NgungDung    BIT NOT NULL CONSTRAINT DF_LabelTpl_Ngung DEFAULT 0,
    NguoiTaoID   INT NULL,
    CreatedAt    DATETIME2 NOT NULL CONSTRAINT DF_LabelTpl_Created DEFAULT SYSDATETIME(),
    UpdatedAt    DATETIME2 NULL,
    CONSTRAINT UQ_LabelTemplates_Ten UNIQUE (TenMau),
    CONSTRAINT CK_LabelTemplates_Json CHECK (ISJSON(DuLieuJson) = 1),
    CONSTRAINT CK_LabelTemplates_Kho CHECK (RongMm > 0 AND CaoMm > 0 AND SoTemMotHang >= 1)
  );
  PRINT '  + Bang LabelTemplates';
END
ELSE PRINT '  = Bang LabelTemplates da co';
GO

/* ---------------- 2b. CHẶN TRÙNG MÃ VẠCH ----------------
   🔴 `TheKhoHangHoa.MaBarcode` chưa từng có ràng buộc duy nhất. Khi sinh mã tự động, hai người cấp
   cho HAI mã hàng khác nhau cùng lúc có thể ra cùng một số (cùng đọc MAX trước khi ai ghi). Mã
   vạch trùng trên hàng đã bán ra là không gỡ lại được — đây là lưới chắn cuối cùng.

   ⚠️ KHÔNG dùng được chỉ mục LỌC `WHERE ... LEN(MaBarcode) = 13`: SQL Server CẤM gọi hàm trong
   mệnh đề WHERE của filtered index (Msg 10735 — gặp thật khi chạy bản đầu ngày 2/12).
   Cách đúng: một CỘT TÍNH SẴN (PERSISTED) trả về mã vạch khi nó là mã 13 số, còn lại trả về một
   giá trị riêng của từng dòng ('#' + MaHangID) — rồi đặt UNIQUE thường lên cột đó. Nhờ vậy chỉ
   những mã vạch THẬT mới đụng nhau; các giá trị tự do cũ (cột này từ v5.17 còn dùng cho Báo giá
   Aloha) và dòng chưa khai không bao giờ coi là trùng.
   (Bảng TheKhoChiTietMau đã có tiền lệ cột tính sẵn: `TonCai AS (NhapCai - XuatCai) PERSISTED`.) */
IF OBJECT_ID('dbo.TheKhoHangHoa', 'U') IS NOT NULL AND COL_LENGTH('dbo.TheKhoHangHoa', 'MaVachDuyNhat') IS NULL
BEGIN
  ALTER TABLE dbo.TheKhoHangHoa ADD MaVachDuyNhat AS (
    CASE WHEN MaBarcode IS NOT NULL AND LEN(LTRIM(RTRIM(MaBarcode))) = 13
         THEN LTRIM(RTRIM(MaBarcode))
         ELSE N'#' + CAST(MaHangID AS NVARCHAR(20)) END) PERSISTED;
  PRINT '  + TheKhoHangHoa.MaVachDuyNhat (cot tinh san, chi de chan trung ma vach)';
END
ELSE PRINT '  = TheKhoHangHoa.MaVachDuyNhat da co (hoac chua co bang TheKhoHangHoa)';
GO

/* Có mã trùng sẵn trong bảng thì chỉ mục UNIQUE sẽ KHÔNG tạo được. Nói rõ trùng cái nào thay vì
   để câu CREATE ném một Msg khó hiểu — và vẫn chạy tiếp phần còn lại của migration. */
IF OBJECT_ID('dbo.TheKhoHangHoa', 'U') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TheKhoHangHoa_MaVach')
BEGIN
  IF EXISTS (SELECT 1 FROM dbo.TheKhoHangHoa
              WHERE MaBarcode IS NOT NULL AND LEN(LTRIM(RTRIM(MaBarcode))) = 13
              GROUP BY LTRIM(RTRIM(MaBarcode)) HAVING COUNT(*) > 1)
  BEGIN
    PRINT '  !! CHUA tao duoc UX_TheKhoHangHoa_MaVach: trong bang DA CO ma vach 13 so bi TRUNG.';
    PRINT '     Xem danh sach roi sua tay, sau do chay lai file nay:';
    SELECT LTRIM(RTRIM(MaBarcode)) AS MaVachTrung, COUNT(*) AS SoDong,
           STRING_AGG(MaHang, ', ') AS CacMaHang
      FROM dbo.TheKhoHangHoa
     WHERE MaBarcode IS NOT NULL AND LEN(LTRIM(RTRIM(MaBarcode))) = 13
     GROUP BY LTRIM(RTRIM(MaBarcode)) HAVING COUNT(*) > 1;
  END
  ELSE
  BEGIN
    CREATE UNIQUE INDEX UX_TheKhoHangHoa_MaVach ON dbo.TheKhoHangHoa(MaVachDuyNhat);
    PRINT '  + UX_TheKhoHangHoa_MaVach (chan trung ma vach 13 so)';
  END
END
ELSE PRINT '  = UX_TheKhoHangHoa_MaVach da co (hoac chua co bang TheKhoHangHoa)';
GO

/* ---------------- 3. TAB MỚI ⇒ DÒNG ChucNang (luật dự án) ----------------
   MacDinhCho = 1: tab nghiệp vụ bình thường của QLSX — ai đã được cấp QLSX thì thấy luôn.
   Thiếu dòng này thì ma trận phân quyền KHÔNG có chỗ bỏ tick cho người không được in tem. */
IF OBJECT_ID('ChucNang', 'U') IS NOT NULL
BEGIN
  IF COL_LENGTH('ChucNang', 'MacDinhCho') IS NOT NULL
  BEGIN
    MERGE ChucNang AS t
    USING (SELECT N'QLSX' AS ModuleCode, N'temnhan' AS MaChucNang,
                  N'Tem nhãn — thiết kế mẫu & in tem theo lệnh' AS TenChucNang, 60 AS ThuTu, 1 AS MacDinhCho) AS s
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN MATCHED THEN UPDATE SET TenChucNang = s.TenChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
         VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang QLSX/temnhan (MacDinhCho = 1)';
  END
  ELSE PRINT '  ! ChucNang chua co cot MacDinhCho — bo qua (chay migration cu truoc)';
END
GO

/* ---------------- 4. Dải GS1 của công ty (khoá CauHinh) ----------------
   Để TRỐNG: phải tự khai đúng dải GS1 công ty đã đăng ký. KHÔNG seed sẵn một tiền tố đoán bừa —
   in nhầm mã vạch của doanh nghiệp khác lên hàng bán ra là chuyện không gỡ lại được.
   Mã mẫu trong ảnh 8936241693263: 893 = tien to quoc gia Viet Nam, 6241693 = ma doanh nghiep + san
   pham, 3 = so kiem tra. */
IF OBJECT_ID('dbo.CauHinh', 'U') IS NULL
  PRINT '  ! Chua co bang CauHinh — chay migration_v644/v655 truoc, roi chay lai file nay';
ELSE IF EXISTS (SELECT 1 FROM dbo.CauHinh WHERE Khoa = 'TEM_GS1')
  PRINT '  = CauHinh TEM_GS1 da co';
ELSE
BEGIN
  INSERT INTO dbo.CauHinh (Khoa, GiaTri) VALUES (N'TEM_GS1', N'{"tienTo":"","batDau":1,"bat":false}');
  PRINT '  + CauHinh TEM_GS1 (tien to DE TRONG — khai o man Tem nhan truoc khi sinh ma vach)';
END
GO

PRINT '';
PRINT '>>> Kiem tra:';
SELECT COL_LENGTH('dbo.DonHangSanXuat', 'ThanhPhanVai') AS CoThanhPhanVai,
       OBJECT_ID('dbo.LabelTemplates', 'U') AS CoBangMauTem,
       (SELECT COUNT(*) FROM ChucNang WHERE ModuleCode = N'QLSX' AND MaChucNang = N'temnhan') AS CoChucNang,
       COL_LENGTH('dbo.TheKhoHangHoa', 'MaVachDuyNhat') AS CoCotChanTrung,
       (SELECT COUNT(*) FROM sys.indexes WHERE name = 'UX_TheKhoHangHoa_MaVach') AS CoChiMucChanTrung,
       (SELECT COUNT(*) FROM dbo.CauHinh WHERE Khoa = 'TEM_GS1') AS CoCauHinhGS1;
PRINT '--- migration_v921 XONG. Copy backend\utils\temNhan.js + backend\routes\temnhan.js + backend\server.js + frontend\js\module.temnhan.js + module.tailieukythuat.js + routes\tailieukythuat.js + index.html + m.html, pm2 restart. Mau tem mac dinh MAY CHU tu tao lan dau mo man Tem nhan ---';
GO


--------------------------------------------------------------------------------------------------
/* [154/178]  migration_v922.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [154/178] migration_v922.sql';
GO

/* ================================================================================================
   migration_v922.sql  (v10.48)  —  TEM NHÃN ĐỢT 2: DẤU VẾT "ĐÃ IN TEM" trên lệnh sản xuất

   Nguyen 3/12/2026: *"Lệnh sản xuất list từ danh sách lệnh SX, cái nào in rồi tự đánh dấu đã in,
   vẫn có thể in lại. Thêm dải size nếu cần đưa vào. Copy mẫu tem. Mã vạch sinh ra check với mã
   hiện tại mã hàng trong tồn kho hàng hóa không được trùng. Ảnh dấu hợp quy tải ảnh lên."*

   File này CHỈ thêm dấu vết đã in. Bốn việc còn lại không cần đụng CSDL:
     · dải size   — đọc từ bảng `DonHangDaiSize` đã có từ migration_v859;
     · copy mẫu   — chỉ là lưu mẫu hiện tại thành bản mới (không cột nào);
     · chống trùng mã vạch — chỉ mục UNIQUE đã dựng ở migration_v921, bản này thêm bước ĐỐI CHIẾU
       trước khi cấp ở `utils/temNhan.js` (không phải việc của CSDL);
     · ảnh dấu hợp quy — lưu đường dẫn ảnh ngay trong JSON mẫu tem (`LabelTemplates.DuLieuJson`).

   🔴 "Đã in" là DẤU VẾT, KHÔNG phải khoá: in lại bao nhiêu lần cũng được, chỉ ghi thêm một lần vào
   số lần in. Khoá lại là xưởng in thiếu tem rồi không in bù được.

   Chạy SAU migration_v921. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v922: dau vet DA IN TEM tren lenh san xuat ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang DonHangSanXuat — chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'TemInLuc') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD TemInLuc DATETIME2 NULL;
  PRINT '  + DonHangSanXuat.TemInLuc (lan in tem GAN NHAT)';
END
ELSE PRINT '  = DonHangSanXuat.TemInLuc da co';
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'TemInSoLan') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD TemInSoLan INT NULL;
  PRINT '  + DonHangSanXuat.TemInSoLan (so LAN da in — in lai van duoc, chi cong them)';
END
ELSE PRINT '  = DonHangSanXuat.TemInSoLan da co';
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'TemInBoi') IS NULL
BEGIN
  ALTER TABLE dbo.DonHangSanXuat ADD TemInBoi INT NULL;
  PRINT '  + DonHangSanXuat.TemInBoi (UserID nguoi in lan gan nhat)';
END
ELSE PRINT '  = DonHangSanXuat.TemInBoi da co';
GO

PRINT '';
PRINT '>>> Kiem tra (ba cot phai KHAC NULL):';
SELECT COL_LENGTH('dbo.DonHangSanXuat', 'TemInLuc') AS CoTemInLuc,
       COL_LENGTH('dbo.DonHangSanXuat', 'TemInSoLan') AS CoTemInSoLan,
       COL_LENGTH('dbo.DonHangSanXuat', 'TemInBoi') AS CoTemInBoi,
       /* Dò bằng OBJECT_ID chứ KHÔNG đếm thẳng: máy chưa chạy migration_v859 thì
          SELECT COUNT(*) FROM dbo.DonHangDaiSize ném Msg 208 và dòng PRINT cuối file không
          bao giờ chạy — ba cột đã thêm xong mà người cài lại tưởng migration hỏng. */
       OBJECT_ID('dbo.DonHangDaiSize', 'U') AS CoBangDaiSize,
       COL_LENGTH('dbo.DonHangDaiSize', 'LoaiTach') AS CoCotLoaiTach;
PRINT '--- migration_v922 XONG. Copy backend\utils\temNhan.js + backend\routes\temnhan.js + frontend\js\module.temnhan.js (?v=10.48 ca index.html va m.html), pm2 restart ---';
GO


--------------------------------------------------------------------------------------------------
/* [155/178]  migration_v923.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [155/178] migration_v923.sql';
GO

/* ================================================================================================
   migration_v923.sql  (v10.49)  —  GIÁ BÁN LẺ TRÊN LỆNH SẢN XUẤT (cho tem nhãn)

   Nguyen 3/12/2026: *"Tem nhãn: khi in tem chưa có nhập kho nên chưa có giá, vậy giá bán lẻ đang
   lấy ở đâu?"* — đúng là một lỗ trong thiết kế v10.47: giá trên tem lấy từ `TheKhoHangHoa.GiaBan`
   theo mã sản phẩm, mà tem lại in TRƯỚC khi nhập kho ⇒ mã chưa có thẻ kho ⇒ dòng giá trên tem trống.

   NAY: khai giá bán lẻ ngay trên LỆNH SẢN XUẤT, cùng khối với Mã hàng / Tên hàng / Tên viết hóa đơn
   / Thành phần vải ở hộp *Đơn giá công đoạn may* và *Đơn giá giao gia công*.
   Thứ tự ưu tiên khi in tem:  THẺ KHO (nếu đã khai GiaBan)  ›  GIÁ CỦA LỆNH.
   Giữ đúng luật v6.99 "thẻ kho đã khai thì thắng lệnh" đang dùng cho tên viết hóa đơn.

   File này KHÔNG đụng gì khác. Hai việc còn lại của v10.49 không cần CSDL:
     · "Công đoạn may của tôi" chỉ bộ phận May — lọc ở `utils/loadUserContext.js` + `utils/boPhanMay.js`;
     · Thẻ kho thêm cột Giá vốn — đọc bảng `GiaVonHangHoa` đã có từ migration_v672.

   Chạy SAU migration_v921. Gác IF — chạy lại an toàn.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v923: gia ban le tren lenh san xuat (cho tem nhan) ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang DonHangSanXuat — chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'GiaBanLe') IS NULL
BEGIN
  /* DECIMAL(14,2) — cùng kiểu với TheKhoHangHoa.GiaBan de khong lech khi so/doi chieu. */
  ALTER TABLE dbo.DonHangSanXuat ADD GiaBanLe DECIMAL(14,2) NULL;
  PRINT '  + DonHangSanXuat.GiaBanLe (gia ban le in len tem khi ma chua co the kho)';
END
ELSE PRINT '  = DonHangSanXuat.GiaBanLe da co';
GO

PRINT '';
PRINT '>>> Kiem tra:';
SELECT COL_LENGTH('dbo.DonHangSanXuat', 'GiaBanLe') AS CoGiaBanLe,
       /* Bang gia von da co tu v672 — chi DO, khong tao lai. Thieu thi cot Gia von o The kho se an. */
       OBJECT_ID('dbo.GiaVonHangHoa', 'U') AS CoBangGiaVon;
PRINT '--- migration_v923 XONG. Copy backend\utils\boPhanMay.js + loadUserContext.js + temNhan.js + routes\qlsx.js + routes\payroll.js + routes\khohang.js + routes\tailieukythuat.js + frontend (module.qlsx.js, module.khohang.js, module.tailieukythuat.js), pm2 restart ---';
GO


--------------------------------------------------------------------------------------------------
/* [156/178]  migration_v924.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [156/178] migration_v924.sql';
GO

/* ================================================================================================
   migration_v924.sql  (v10.52)  —  DonHangAnhMau.LinkAnh CHO PHÉP NULL
                                     (khai MÀU của lệnh trước, tải ẢNH sau)

   Nguyen 3/12/2026: *"Thông tin sản phẩm thêm trường nhập tên mầu: có thể thêm mầu. Ghi sản lượng
   khi chọn lệnh sx sẽ chọn mầu theo từ list tên mầu ở thông tin sản phẩm để tải ảnh lên."*

   🔴 VÌ SAO PHẢI SỬA CỘT: bảng `DonHangAnhMau` (migration_v918) khai `LinkAnh NVARCHAR(500) NOT
   NULL` — nghĩa là MỘT MÀU KHÔNG TỒN TẠI ĐƯỢC NẾU CHƯA CÓ ẢNH. Muốn khai danh sách màu ở màn
   "Thông tin sản phẩm" rồi mới tải ảnh ở màn Ghi sản lượng thì cột này phải nhận NULL.

   ⚠️ ĐỔI LUÔN MỘT HÀNH VI CŨ (Nguyen đã chốt 3/12): từ v10.52, nút **"bỏ ảnh"** ở Ghi sản lượng
   CHỈ bỏ ảnh — màu vẫn là màu của lệnh. Trước đây bỏ ảnh là màu biến mất khỏi lệnh luôn (vì
   `luuAnhMauLenh` chỉ ghi dòng CÓ ảnh rồi xoá phần còn lại). Nay muốn gỡ hẳn một màu thì bấm nút
   **✕ bỏ màu** riêng.

   KHÔNG mất dữ liệu: chỉ nới ràng buộc NOT NULL, không đụng dòng nào đang có.
   Chạy lại an toàn (gác theo sys.columns.is_nullable).

   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v924.sql
   🔴 PHẢI có -d QLNoiBo. Thiếu là chạy vào master và "chạy xong mà không thấy gì đổi".
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v924: DonHangAnhMau.LinkAnh cho phep NULL ---';
GO

IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
  RAISERROR('Thieu bang DonHangAnhMau — chay database\migration_v918.sql truoc roi chay lai file nay.', 16, 1);
END
GO

/* Dò bằng sys.columns.is_nullable chứ không bằng COL_LENGTH: cột ĐÃ CÓ rồi, thứ cần biết là nó có
   cho NULL hay chưa. Chạy lại lần hai thì câu ALTER bị bỏ qua, không báo lỗi. */
IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM sys.columns
                WHERE object_id = OBJECT_ID('dbo.DonHangAnhMau') AND name = 'LinkAnh' AND is_nullable = 0)
BEGIN
  ALTER TABLE dbo.DonHangAnhMau ALTER COLUMN LinkAnh NVARCHAR(500) NULL;
  PRINT '  + DonHangAnhMau.LinkAnh nay CHO PHEP NULL (mau khai truoc, anh tai sau)';
END
ELSE PRINT '  = DonHangAnhMau.LinkAnh da cho phep NULL (hoac chua co bang)';
GO

/* Câu kiểm cuối: dò bằng OBJECT_ID + sys.columns, KHÔNG đếm thẳng vào bảng — bảng chưa có thì
   SELECT COUNT(*) ném Msg 208 và nuốt mất mọi dòng PRINT phía sau (bài học migration_v922). */
IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
  PRINT '  !! KHONG THAY bang DonHangAnhMau — chay migration_v918.sql truoc.';
ELSE IF EXISTS (SELECT 1 FROM sys.columns
                 WHERE object_id = OBJECT_ID('dbo.DonHangAnhMau') AND name = 'LinkAnh' AND is_nullable = 1)
  PRINT '--- migration_v924: XONG. LinkAnh da nhan NULL. ---';
ELSE
  PRINT '  !! LinkAnh VAN con NOT NULL — xem thong bao loi phia tren.';
GO


--------------------------------------------------------------------------------------------------
/* [157/178]  migration_v925.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [157/178] migration_v925.sql';
GO

/* ================================================================================================
   migration_v925.sql  (v10.61)  —  TRỢ LÝ AI RÀ SOÁT & BÁO CÁO DỮ LIỆU (Dual-AI: Gemini + ChatGPT)

   Nguyen 5/12/2026: *"xây dựng phân hệ Trợ lý AI Rà soát & Báo cáo Dữ liệu tích hợp đồng thời
   Google Gemini API và OpenAI ChatGPT API … lưu lịch sử báo cáo … chỉ phân quyền cho Giám đốc/Admin"*.

   Ba việc:
     1. Bảng AIAuditReports — lịch sử MỌI lần AI chạy (rà soát toàn diện lẫn hỏi-đáp), kèm trạng
        thái để màn hình THĂM DÒ (AI trả lời mất 20–120 giây, vượt quá 30 giây timeout của apiFetch
        ⇒ không thể chờ trong một request; phải chạy nền + poll).
     2. ChucNang BAOCAO/aiaudit với MacDinhCho = 0 — 🔴 ẨN MẶC ĐỊNH. Mọi chức năng khác mặc định
        "cho" (ai có quyền xem Báo cáo là thấy), riêng cái này đẩy dữ liệu công ty ra ngoài Google /
        OpenAI nên phải CẤP TAY cho đúng Giám đốc, không được tự mở cho cả phòng.
     3. CauHinh 'AI_AUDIT' — model đang dùng, nhà cung cấp mặc định, khoá API (nếu không đặt trong
        .env). Giữ đúng khuôn 'TEM_GS1' của migration_v921: một dòng JSON, không đẻ bảng cấu hình mới.

   Không đụng bảng nào đang có. Chạy lại an toàn (gác IF / MERGE).
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v925.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v925: Tro ly AI Ra soat & Bao cao (AIAuditReports + ChucNang + CauHinh) ---';
GO

/* ---------- 1. Lịch sử báo cáo AI ---------- */
IF OBJECT_ID('dbo.AIAuditReports', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.AIAuditReports (
    ReportID      INT IDENTITY(1,1) PRIMARY KEY,
    Loai          VARCHAR(20)   NOT NULL,          -- 'full' (rà soát toàn diện) | 'ask' (hỏi-đáp)
    PhamVi        VARCHAR(200)  NOT NULL,          -- 'kho,banhang,nhansu' hoặc 'all'
    NhaCungCap    VARCHAR(20)   NOT NULL,          -- 'gemini' | 'openai' | 'cahai'
    ModelGemini   VARCHAR(80)   NULL,
    ModelOpenAI   VARCHAR(80)   NULL,
    CauHoi        NVARCHAR(2000) NULL,             -- chỉ với Loai = 'ask'
    TrangThai     VARCHAR(20)   NOT NULL CONSTRAINT DF_AIAR_TrangThai DEFAULT 'dang_chay',
                  /* 'dang_chay' | 'xong' | 'loi' — màn hình poll cột này */
    KetQuaGemini  NVARCHAR(MAX) NULL,              -- Markdown AI trả về
    KetQuaOpenAI  NVARCHAR(MAX) NULL,
    DoiChieu      NVARCHAR(MAX) NULL,              -- chế độ 'cahai': phần đối chiếu hai bên (do máy ghép)
    LoiGemini     NVARCHAR(1000) NULL,
    LoiOpenAI     NVARCHAR(1000) NULL,
    DuLieuGui     NVARCHAR(MAX) NULL,              -- JSON ĐÃ LÀM SẠCH thực sự gửi đi (để kiểm lại sau)
    SoKyTuGui     INT NULL,                        -- kích thước gói dữ liệu — theo dõi chi phí
    TokenGemini   INT NULL, TokenOpenAI INT NULL,  -- token dùng, nếu API trả về
    MsGemini      INT NULL, MsOpenAI INT NULL,     -- thời gian trả lời (ms)
    NguoiChayID   INT NULL,
    BatDauLuc     DATETIME2 NOT NULL CONSTRAINT DF_AIAR_BatDau DEFAULT SYSDATETIME(),
    XongLuc       DATETIME2 NULL
  );
  CREATE INDEX IX_AIAuditReports_Moi ON dbo.AIAuditReports(BatDauLuc DESC);
  PRINT '  + Bang AIAuditReports';
END
ELSE PRINT '  = AIAuditReports da co';
GO

/* ---------- 2. Chức năng BAOCAO/aiaudit — 🔴 ẨN MẶC ĐỊNH ----------
   key PHẢI trùng key tab ở module.baocao.js getTabs() (luật ghi ở CAI_DAT_DAY_DU.sql:1144). */
IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL
BEGIN
  IF COL_LENGTH('dbo.ChucNang', 'MacDinhCho') IS NOT NULL
  BEGIN
    MERGE dbo.ChucNang AS t
    USING (VALUES ('BAOCAO', 'aiaudit', N'Trợ lý AI rà soát & báo cáo dữ liệu (Gemini / ChatGPT)', 90, 0))
          AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
      INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
      VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang BAOCAO/aiaudit (MacDinhCho = 0 — phai cap tay cho Giam doc)';
  END
  ELSE
  BEGIN
    /* Máy chưa có cột MacDinhCho (trước migration thêm cột đó): vẫn tạo chức năng, nhưng khi đó nó
       mặc định "cho" ⇒ IN RA CẢNH BÁO để người quản trị tự tắt cho các nhóm không phải Giám đốc. */
    MERGE dbo.ChucNang AS t
    USING (VALUES ('BAOCAO', 'aiaudit', N'Trợ lý AI rà soát & báo cáo dữ liệu (Gemini / ChatGPT)', 90))
          AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
      INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  !! ChucNang BAOCAO/aiaudit tao xong nhung bang ChucNang CHUA co cot MacDinhCho';
    PRINT '     => chuc nang nay dang MO cho moi nguoi co quyen Bao cao. Vao Phan quyen TAT cho cac nhom khong phai Giam doc.';
  END
END
ELSE PRINT '  !! KHONG co bang ChucNang — bo qua phan quyen (sai CSDL?)';
GO

/* ---------- 3. Cấu hình AI_AUDIT (một dòng JSON, khuôn TEM_GS1) ----------
   Khoá API ĐỂ TRỐNG ở đây — ưu tiên đặt trong backend\.env (GEMINI_API_KEY / OPENAI_API_KEY).
   Màn Cấu hình cho Giám đốc nhập khoá vào CSDL nếu không muốn đụng .env; khoá trong .env luôn thắng. */
IF OBJECT_ID('dbo.CauHinh', 'U') IS NOT NULL
BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.CauHinh WHERE Khoa = N'AI_AUDIT')
  BEGIN
    INSERT INTO dbo.CauHinh (Khoa, GiaTri)
    VALUES (N'AI_AUDIT', N'{"nhaCungCap":"gemini","geminiModel":"gemini-4-hydrogen","openaiModel":"gpt-5.1","geminiKey":"","openaiKey":"","soDongToiDa":40,"ngayGoc":"","soNgaySoSanh":30}');
    PRINT '  + CauHinh AI_AUDIT (mac dinh gemini-4-hydrogen, khoa de trong — doi duoc o man Cau hinh)';
  END
  ELSE PRINT '  = CauHinh AI_AUDIT da co';
END
ELSE PRINT '  !! KHONG co bang CauHinh — chay migration tao CauHinh truoc';
GO

/* Câu kiểm cuối — dò bằng OBJECT_ID, không đếm thẳng vào bảng (Msg 208 nuốt PRINT). */
IF OBJECT_ID('dbo.AIAuditReports', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.ChucNang WHERE ModuleCode = 'BAOCAO' AND MaChucNang = 'aiaudit')
  PRINT '--- migration_v925: XONG. Tiep theo: npm install @google/genai openai  (trong thu muc backend) roi pm2 restart. ---';
ELSE
  PRINT '  !! migration_v925 CHUA du — xem thong bao phia tren.';
GO


--------------------------------------------------------------------------------------------------
/* [158/178]  migration_v926.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [158/178] migration_v926.sql';
GO

/* ================================================================================================
   migration_v926.sql  (v10.68)  —  QLSX: CÔNG ĐOẠN 'GC' THÊM Ô "GIAO GIA CÔNG ĐÓNG GÓI"

   Nguyen 7/12/2026: *"Ghi tiến độ: công đoạn giao gia công thêm lựa chọn Giao gia công đóng gói.
   Khi tích vào lựa chọn này thì khi nhận gia công sẽ sang kho nhập luôn vì gia công đóng gói luôn
   chỉ việc nhập kho."*

   Nguyen chốt lại: *"Đó là 1 KÊNH THỨ 3, GC + đóng gói, còn 2 kênh kia KHÔNG ĐỘNG CHẠM GÌ."*

   MỘT cột BIT duy nhất trên DonHangSanXuat — KHÔNG đẻ bảng mới, KHÔNG đẻ công đoạn mới
   (CLAUDE.md §0.2). Kênh thứ BA, ngang hàng và ĐỘC LẬP với hai cờ đã có từ migration_v524:

     Kênh 1  Giao nhà làm            (DaGiaoNhaLam)         -> ... May -> QC -> Đóng gói -> Kho nhập
     Kênh 2  Giao gia công           (DaGiaoGiaCong)        -> Nhận gia công -> QC -> Đóng gói -> Kho nhập
     Kênh 3  Giao gia công ĐÓNG GÓI  (DaGiaoGiaCongDongGoi) -> Nhận gia công -> KHO NHẬP   🔴 mới

   🔴 Tích kênh 3 KHÔNG ghi đè sang DaGiaoNhaLam/DaGiaoGiaCong. Tích được cả ba cờ. Đơn chỉ bỏ qua
   QC + Đóng gói khi kênh 3 là kênh DUY NHẤT — tích kèm kênh 1 hoặc kênh 2 thì hai kênh đó giữ
   nguyên đường đi cũ của chúng.
   Riêng công đoạn 'NGC' (Nhận gia công) thì kênh 2 và kênh 3 DÙNG CHUNG — tinhNextStage() trong
   routes/qlsx.js gộp bằng OR (coGiaCongNgoai). Không gộp là 'NGC' bị bỏ qua và đơn nhảy thẳng sang
   May (đúng triệu chứng đã vấp ở v8.32).

   Mặc định 0 cho MỌI đơn đang có ⇒ luồng của đơn cũ KHÔNG đổi một bước nào.
   Không xoá/đổi cột nào. Chạy lại an toàn (gác COL_LENGTH).
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v926.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v926: DonHangSanXuat.DaGiaoGiaCongDongGoi (Giao gia cong dong goi) ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangSanXuat - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Cờ cũ DaGiaoGiaCong phải có trước (migration_v524) - cờ mới chỉ có nghĩa khi đi cùng nó. */
IF COL_LENGTH('dbo.DonHangSanXuat', 'DaGiaoGiaCong') IS NULL
BEGIN
    RAISERROR(N'Thieu cot DonHangSanXuat.DaGiaoGiaCong - chay migration_v524.sql (hoac CAI_DAT_DAY_DU.sql) truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'DaGiaoGiaCongDongGoi') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat
        ADD DaGiaoGiaCongDongGoi BIT NOT NULL
            CONSTRAINT DF_DonHangSanXuat_DaGiaoGiaCongDongGoi DEFAULT 0;
    PRINT N'Da them cot DonHangSanXuat.DaGiaoGiaCongDongGoi (BIT NOT NULL DEFAULT 0).';
END
ELSE PRINT N'Cot DonHangSanXuat.DaGiaoGiaCongDongGoi da ton tai, bo qua.';
GO

/* KHONG backfill: khong co cach nao doan duoc don CU nao la "gia cong dong goi" (truoc nay moi
   don gia cong deu di qua QC + Dong goi). De 0 het - ai can thi mo lai cong doan 'GC' cua don do
   va tich tay. Doan bua o day la doi luong di cua don dang chay. */

PRINT '--- migration_v926 xong ---';
GO


--------------------------------------------------------------------------------------------------
/* [159/178]  migration_v927.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [159/178] migration_v927.sql';
GO

/* ================================================================================================
   migration_v927.sql  (v10.71)  —  CHỐT LƯƠNG TỪNG THÁNG CHO TỪNG BẢNG LƯƠNG

   Nguyen 7/12/2026: *"Thêm chức năng chốt lương từng tháng với từng bảng lương để tháng sau có
   thay đổi cách tính thì không ảnh hưởng đến tháng đã thanh toán."*

   VẤN ĐỀ THẬT (đã dò lại mã nguồn trước khi viết file này):
     · "Lương công nhật" ĐÃ có chốt từ v9.32/v9.54 — lưu kết quả xuống BangLuongChiTiet nên khoá được.
     · SÁU bảng còn lại — Khoán may · GC/In thêu · Là–đóng gói · Trải vải cắt · CTV thiết kế · Tổng hợp
       — KHÔNG lưu kết quả xuống đâu cả. Mỗi lần mở tab là tính lại từ đầu bằng ĐƠN GIÁ HIỆN TẠI:
            loadLuongKhoanMay(pool, nam, thang)       <- đơn giá công đoạn may đang lưu
            loadSoDoCat(..., cfg.donGia)              <- Cấu hình lương cắt đang lưu
       ⇒ Sửa một đơn giá hôm nay là bảng lương THÁNG ĐÃ TRẢ đổi số, không ai báo gì.
     Khoá "tính lại" thôi thì vô nghĩa với sáu bảng này — chưa từng có kết quả nào được lưu để mà khoá.

   CÁCH LÀM: CHỤP ẢNH KẾT QUẢ lúc chốt — lưu đúng cái màn hình đang hiện, tháng đã chốt thì ĐỌC ẢNH,
   không tính lại. Đây là cách duy nhất còn đúng khi MÃ NGUỒN đổi cách tính, chứ không chỉ khi dữ liệu đổi.

   🔴 KHÔNG ĐẺ BẢNG MỚI (CLAUDE.md §0.2). Dùng lại chính bảng `BangLuong`:
      · Nó đã có `Loai` và ràng buộc UNIQUE (Nam, Thang, Loai) — tức đã thiết kế sẵn cho NHIỀU LOẠI
        bảng lương trong một tháng, lâu nay chỉ dùng mỗi N'CongNhat'.
      · Nó đã có `TrangThai` (N'Nháp' / N'Đã chốt') mà v9.32/v9.54 đang dùng — giữ nguyên nghĩa.
      Chỉ thêm 3 cột: ảnh chụp + dấu vết ai chốt lúc nào.

   Chạy lại an toàn (gác COL_LENGTH). Không xoá/đổi cột nào. Không đụng một dòng dữ liệu nào đang có.
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v927.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v927: chot luong tung bang (BangLuong + 3 cot) ---';
GO

IF OBJECT_ID('dbo.BangLuong', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang BangLuong - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Cot TrangThai phai co truoc (bang goc) - co moi chi bo sung cho no, khong thay the. */
IF COL_LENGTH('dbo.BangLuong', 'TrangThai') IS NULL
BEGIN
    RAISERROR(N'Thieu cot BangLuong.TrangThai - chay CAI_DAT_DAY_DU.sql truoc.', 16, 1);
END
GO

/* ---------- 1. Anh chup ket qua luc chot (JSON nguyen payload ma man hinh da hien) ----------
   NVARCHAR(MAX): bang lon nhat (Khoan may ca thang) vai tram KB - thoai mai.
   NULL = chua chup (bang CongNhat khong dung cot nay, no luu o BangLuongChiTiet nhu cu). */
IF COL_LENGTH('dbo.BangLuong', 'DuLieuChot') IS NULL
BEGIN
    ALTER TABLE dbo.BangLuong ADD DuLieuChot NVARCHAR(MAX) NULL;
    PRINT N'Da them cot BangLuong.DuLieuChot (NVARCHAR(MAX) NULL).';
END
ELSE PRINT N'Cot BangLuong.DuLieuChot da ton tai, bo qua.';
GO

/* ---------- 2+3. Dau vet: AI chot, LUC NAO ----------
   v9.54 da bat "bo chot" phai ghi ly do vao GhiChu, nhung "chot" thi khong luu gi ca.
   Hai cot nay de thang sau ai hoi "bang nay chot hoi nao" thi co so, khong phai nho. */
IF COL_LENGTH('dbo.BangLuong', 'ChotLuc') IS NULL
BEGIN
    ALTER TABLE dbo.BangLuong ADD ChotLuc DATETIME2(0) NULL;
    PRINT N'Da them cot BangLuong.ChotLuc.';
END
ELSE PRINT N'Cot BangLuong.ChotLuc da ton tai, bo qua.';
GO

IF COL_LENGTH('dbo.BangLuong', 'ChotBoiID') IS NULL
BEGIN
    ALTER TABLE dbo.BangLuong ADD ChotBoiID INT NULL;
    PRINT N'Da them cot BangLuong.ChotBoiID.';
END
ELSE PRINT N'Cot BangLuong.ChotBoiID da ton tai, bo qua.';
GO

/* KHONG backfill: bang CongNhat da chot tu truoc khong co ChotLuc/ChotBoiID - de NULL, man hinh hien
   "khong ro" chu KHONG doan bua mot cai ten hay mot cai gio. Doan o day la nguy tao chung tu.
   KHONG tu dong chup anh cho thang cu: chup bang so HIEN TAI, ma so hien tai co the da khac so da tra
   (dung cai loi dang muon chan). Anh muon chot thang cu thi mo tab thang do, DOI CHIEU voi to da tra,
   roi bam Chot - tay nguoi quyet dinh, khong phai migration. */

PRINT '--- migration_v927 xong ---';
GO


--------------------------------------------------------------------------------------------------
/* [160/178]  migration_v928.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [160/178] migration_v928.sql';
GO

/* ================================================================================================
   migration_v928.sql  (v10.72)  —  ĐƠN VỊ TÍNH CỦA LỆNH SX + CHI PHÍ CHUNG THEO ĐƠN VỊ (và theo NHÓM)

   Nguyen 7/12/2026: *"Chi phí chung của lệnh sản xuất giờ thay đổi. Như đóng gói: Bộ 2k, cái 1k.
   CFC bộ 6k, cái 3k thì làm thế nào để tính"* → *"tự phát hiện ra để tính giá thành"* → và sau khi
   dò lại mã nguồn, chính anh chốt: *"Giá thành phải tính trước khi nhập kho nên chưa có nguồn đơn vị
   tính — không thì sẽ khai ĐVT vào chỉ định lệnh SX"* · *"lấy list trong danh mục ĐVT"*.

   ------------------------------------------------------------------------------------------------
   VÌ SAO PHẢI THÊM CỘT ĐƠN VỊ TÍNH TRÊN LỆNH (đã dò hết chỗ cũ trước khi đẻ cột — CLAUDE.md §7)

   Đơn vị "Bộ / Cái" hôm nay CHỈ có ở `TheKhoHangHoa.DonViCoBan`, tức ở KHO — mà giá thành lại chốt
   lúc lệnh RỜI CÔNG ĐOẠN QC (v8.95), TRƯỚC khi có thẻ kho / phiếu nhập. Đúng lúc cần thì chưa có.
   Hai cột sẵn có trên lệnh KHÔNG dùng được:
     · `HeSoQuyDoi`     = số cái trong 1 ri  → quy cách đóng gói, không phải bộ/cái
     · `DonViQuyDoiID`  = nhãn Ri/Tá/...     → cũng là quy cách
   ⇒ Khai thẳng `DonViTinh` trên lệnh, ngay ở màn Ra lệnh SX. Đây là nguồn DUY NHẤT có mặt từ lúc ra
   lệnh, nên mọi công đoạn sau (giá thành, tem, thẻ kho) đều đọc được.
   🔴 Danh sách chọn lấy từ bảng `DanhMucDonViTinh` đã có (Cái · Bộ · Mét · Kg · Cuộn · Ri · Chiếc) —
   KHÔNG đẻ danh mục thứ hai (CLAUDE.md §0.2).

   ------------------------------------------------------------------------------------------------
   VÌ SAO CHI PHÍ CHUNG THÊM CỘT ĐƠN VỊ, CHỨ KHÔNG THÊM CỘT "ĐƠN GIÁ BỘ"

   Thêm `DonGiaBo` cạnh `SoTien` là khoá chết vào đúng hai đơn vị. Mai có "Chiếc", "Ri" lại thêm cột
   nữa. Nay: MỘT dòng = MỘT đơn vị. Anh khai hai dòng "Đóng gói": dòng `Bộ` 2.000, dòng `Cái` 1.000;
   lệnh tự nhặt dòng khớp đơn vị của nó.

   🔴 `DonViTinh` để TRỐNG = áp cho MỌI đơn vị → **mọi dòng đang có đều trống** → giá thành của mọi
   lệnh đang chạy KHÔNG đổi một đồng nào sau khi chạy file này (CLAUDE.md §0.1-4).

   `NhomChiPhi`: anh nói "CFC là nhóm gồm nhiều khoản con" — gom dòng con dưới một tên nhóm để cộng
   và hiển thị. Chỉ là cách trình bày + cộng tổng; tiền vẫn là tổng các dòng con, không nhân thêm gì.

   Chạy lại an toàn (gác COL_LENGTH). Không xoá/đổi cột nào. KHÔNG backfill.
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v928.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v928: DonViTinh cua lenh SX + chi phi chung theo don vi / nhom ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangSanXuat - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Danh muc DVT phai co truoc - o chon tren man Ra lenh SX doc tu day. */
IF OBJECT_ID('dbo.DanhMucDonViTinh', 'U') IS NULL
BEGIN
    RAISERROR(N'Thieu bang DanhMucDonViTinh - chay CAI_DAT_DAY_DU.sql truoc.', 16, 1);
END
GO

/* ---------- 1. Don vi tinh cua LENH SAN XUAT ----------
   NULL = chua khai -> moi noi doc coi nhu N'Cái' (dung hanh vi cu, khong doi so cua lenh nao). */
IF COL_LENGTH('dbo.DonHangSanXuat', 'DonViTinh') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat ADD DonViTinh NVARCHAR(30) NULL;
    PRINT N'Da them cot DonHangSanXuat.DonViTinh.';
END
ELSE PRINT N'Cot DonHangSanXuat.DonViTinh da ton tai, bo qua.';
GO

/* ---------- 2. Chi phi chung MAC DINH: don vi + nhom ---------- */
IF OBJECT_ID('dbo.ChiPhiChungMacDinh', 'U') IS NULL
BEGIN
    RAISERROR(N'Thieu bang ChiPhiChungMacDinh - chay migration_v882.sql truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.ChiPhiChungMacDinh', 'DonViTinh') IS NULL
BEGIN
    ALTER TABLE dbo.ChiPhiChungMacDinh ADD DonViTinh NVARCHAR(30) NULL;
    PRINT N'Da them cot ChiPhiChungMacDinh.DonViTinh (NULL = ap cho moi don vi).';
END
ELSE PRINT N'Cot ChiPhiChungMacDinh.DonViTinh da ton tai, bo qua.';
GO

IF COL_LENGTH('dbo.ChiPhiChungMacDinh', 'NhomChiPhi') IS NULL
BEGIN
    ALTER TABLE dbo.ChiPhiChungMacDinh ADD NhomChiPhi NVARCHAR(100) NULL;
    PRINT N'Da them cot ChiPhiChungMacDinh.NhomChiPhi (vd CFC).';
END
ELSE PRINT N'Cot ChiPhiChungMacDinh.NhomChiPhi da ton tai, bo qua.';
GO

/* ---------- 3. Chi phi chung RIENG tung lenh: nhom (de hai man trinh bay giong nhau) ----------
   KHONG them DonViTinh o day: dong rieng von da thuoc ve MOT lenh, ma lenh da co don vi cua no roi. */
IF OBJECT_ID('dbo.ChiPhiChungDonHang', 'U') IS NOT NULL AND COL_LENGTH('dbo.ChiPhiChungDonHang', 'NhomChiPhi') IS NULL
BEGIN
    ALTER TABLE dbo.ChiPhiChungDonHang ADD NhomChiPhi NVARCHAR(100) NULL;
    PRINT N'Da them cot ChiPhiChungDonHang.NhomChiPhi.';
END
ELSE PRINT N'Cot ChiPhiChungDonHang.NhomChiPhi da co (hoac chua co bang), bo qua.';
GO

/* 🔴 KHONG BACKFILL - co chu dinh:
   · DonHangSanXuat.DonViTinh de NULL het: moi lenh cu van duoc doc la 'Cái' nhu truoc.
     Doan bua "ten san pham co chu bo thi la Bo" la doi GIA THANH cua lenh da chot - khong lam.
   · ChiPhiChungMacDinh.DonViTinh de NULL het: moi dong dang co van ap cho MOI lenh, y nhu truoc.
     Anh muon tach gia theo don vi thi vao man Gia thanh -> Chi phi chung mac dinh, sua tay. */

PRINT '--- migration_v928 xong ---';
GO


--------------------------------------------------------------------------------------------------
/* [161/178]  migration_v929.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [161/178] migration_v929.sql';
GO

/* ================================================================================================
   migration_v929.sql  (v10.85)  —  QLSX: LỆNH CÓ "CẮT Ở NHÀ" HAY KHÔNG

   Nguyen 11/12/2026: *"vậy phải có 2 lựa chọn cắt ở nhà hay không. nếu cắt ở nhà vẫn lấy sổ cắt.
   không cắt ở nhà thì lấy màu ở khai màu tem nhãn."*

   VÌ SAO: toàn bộ chuỗi ghi tiến độ sau Cắt (May, QC, Đóng gói, Kho nhập, Giao/Nhận in thêu) lấy
   DANH SÁCH MÀU từ SỔ CẮT — getCatMauList() suy từ cây vải đã cắt. Lệnh giao cho nhà gia công cắt
   luôn thì KHÔNG BAO GIỜ có sổ cắt ⇒ lưới nhập trống vĩnh viễn, không nhập kho được.

   🔴 KHÔNG suy tự động "không có sổ cắt ⇒ lấy màu khai tay". Nguyen xác nhận **có lệnh cắt ở nhà,
   có lệnh không** — suy kiểu đó thì lệnh cắt ở nhà mà QUÊN ghi sổ Cắt cũng lọt vào nhánh kia và
   mất luôn cảnh báo. Phải là MỘT Ô NGƯỜI DÙNG KHAI.

   MẶC ĐỊNH 1 = CẮT Ở NHÀ = hành vi cũ y nguyên cho MỌI lệnh đang có. Máy chủ chưa chạy migration
   này thì mã cũng coi như 1 (xem coCotQLSX trong routes/qlsx.js) ⇒ không lệnh nào đổi số.

   Không xoá/đổi cột nào. Chạy lại an toàn (gác COL_LENGTH).
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v929.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v929: DonHangSanXuat.CatONha (lenh co cat o nha hay khong) ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangSanXuat - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Bang mau khai tay cua lenh phai co truoc: lenh KHONG cat o nha lay mau tu dung bang nay. */
IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
    RAISERROR(N'Thieu bang DonHangAnhMau - chay migration_v918.sql (hoac CAI_DAT_DAY_DU.sql) truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'CatONha') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat
        ADD CatONha BIT NOT NULL
            CONSTRAINT DF_DonHangSanXuat_CatONha DEFAULT 1;
    PRINT N'Da them cot DonHangSanXuat.CatONha (BIT NOT NULL DEFAULT 1 = cat o nha).';
END
ELSE PRINT N'Cot DonHangSanXuat.CatONha da ton tai, bo qua.';
GO

/* KHONG backfill ve 0 cho bat ky nhom nao — ke ca lenh "giao gia cong dong goi". Lenh kenh 3 van co
   lenh cat o nha (Nguyen xac nhan 11/12/2026). Doan bua o day la doi NGUON MAU cua lenh dang chay:
   lenh dang nhap kho theo so cat bong chuyen sang danh sach mau khai tay, lech so ma khong ai bao.
   De 1 het; ai can thi mo "Sua lenh san xuat" bo tich o "Cat o nha". */

PRINT '--- migration_v929 xong ---';
GO


--------------------------------------------------------------------------------------------------
/* [162/178]  migration_v930.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [162/178] migration_v930.sql';
GO

/* ================================================================================================
   migration_v930.sql  (v10.88)  —  PCCC: GIÁM SÁT & CẢNH BÁO CHÁY/KHÓI QUA CAMERA IP (AI)

   Nguyen 13/12/2026: tích hợp module giám sát cháy/khói bằng camera RTSP + YOLO vào QLNoiBo.

   HAI BẢNG MỚI (đúng yêu cầu, chỉ đổi kiểu dữ liệu cho khớp SQL Server 2017):
     CameraPCCC    danh mục camera (RTSP, khu vực, bật/tắt, vùng loại trừ, ngưỡng tin cậy)
     CanhBaoChay   nhật ký cảnh báo (loại, độ tin cậy, ảnh, thời điểm, xác nhận xử lý)

   + Module PCCC trong ma trận phân quyền (Modules / ChucNang) — Admin thấy sẵn, KHÔNG tự cấp
     cho nhóm nào (đúng khuôn migration_v893 HOPDONG).
   + Khoá CauHinh 'PCCC' (JSON) — cấu hình kênh báo (Zalo: user gửi + thread nhận). KHÔNG đẻ bảng
     cấu hình mới (CLAUDE.md §0.2, khuôn AI_AUDIT / TEM_GS1).

   🔴 Ảnh hiện trường KHÔNG lưu dưới /uploads (thư mục CÔNG KHAI — CLAUDE.md §3). Worker ghi vào
   backend\pccc_alerts\, Node phục vụ qua route có đăng nhập. Cột DuongDanAnh lưu TÊN FILE.

   Chạy lại an toàn (gác OBJECT_ID / COL_LENGTH). Không xoá/đổi gì đã có.
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v930.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v930: PCCC (CameraPCCC, CanhBaoChay, Module PCCC, CauHinh PCCC) ---';
GO

IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang Users - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* ---------- 1. CameraPCCC ---------- */
IF OBJECT_ID('dbo.CameraPCCC', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CameraPCCC (
        Id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CameraPCCC PRIMARY KEY,
        TenCamera     NVARCHAR(100)  NOT NULL,
        RtspUrl       NVARCHAR(500)  NOT NULL,
        KhuVuc        NVARCHAR(100)  NULL,
        TrangThai     BIT            NOT NULL CONSTRAINT DF_CameraPCCC_TrangThai DEFAULT 1,
        /* JSON mảng các hộp [x1,y1,x2,y2] theo TỶ LỆ 0..1 của khung hình — không phụ thuộc độ phân
           giải sub-stream/main-stream. Ví dụ: [[0.70,0.10,0.95,0.40],[0.0,0.8,0.2,1.0]] */
        IgnoreZones   NVARCHAR(MAX)  NULL,
        NguongTinCay  FLOAT          NOT NULL CONSTRAINT DF_CameraPCCC_NguongTinCay DEFAULT 0.65,
        CreatedAt     DATETIME2      NOT NULL CONSTRAINT DF_CameraPCCC_CreatedAt DEFAULT SYSDATETIME(),
        UpdatedAt     DATETIME2      NULL
    );
    PRINT N'Da tao bang CameraPCCC.';
END
ELSE PRINT N'Bang CameraPCCC da ton tai, bo qua.';
GO

/* ---------- 2. CanhBaoChay ---------- */
IF OBJECT_ID('dbo.CanhBaoChay', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CanhBaoChay (
        Id               INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CanhBaoChay PRIMARY KEY,
        CameraId         INT            NOT NULL,
        LoaiCanhBao      VARCHAR(10)    NOT NULL,   -- 'FIRE' | 'SMOKE'
        DoTinCay         FLOAT          NOT NULL,
        DuongDanAnh      NVARCHAR(260)  NULL,       -- ten file trong backend\pccc_alerts\
        ThoiGianPhatHien DATETIME2      NOT NULL CONSTRAINT DF_CanhBaoChay_TG DEFAULT SYSDATETIME(),
        DaXacNhan        BIT            NOT NULL CONSTRAINT DF_CanhBaoChay_DaXacNhan DEFAULT 0,
        /* 1 = cháy thật đã xử lý; 0 = báo giả. NULL khi chưa xác nhận. */
        LaChayThat       BIT            NULL,
        NguoiXacNhan     INT            NULL,       -- Users.UserID
        ThoiGianXacNhan  DATETIME2      NULL,
        GhiChuXuLy       NVARCHAR(500)  NULL,
        CONSTRAINT FK_CanhBaoChay_Camera FOREIGN KEY (CameraId) REFERENCES dbo.CameraPCCC(Id),
        CONSTRAINT CK_CanhBaoChay_Loai CHECK (LoaiCanhBao IN ('FIRE', 'SMOKE'))
    );
    CREATE INDEX IX_CanhBaoChay_ThoiGian ON dbo.CanhBaoChay (ThoiGianPhatHien DESC);
    CREATE INDEX IX_CanhBaoChay_Camera   ON dbo.CanhBaoChay (CameraId, ThoiGianPhatHien DESC);
    PRINT N'Da tao bang CanhBaoChay.';
END
ELSE PRINT N'Bang CanhBaoChay da ton tai, bo qua.';
GO

/* ---------- 3. Module PCCC + chuc nang ----------
   KHONG tu cap quyen cho nhom nao. Admin thay san; Admin vao Phan quyen tick cho nhom can.
   Canh bao KHAN (popup + coi) phat cho MOI nguoi dang online bat ke quyen — do la an toan, khong
   phai chuc nang. Quyen nay chi quyet dinh ai vao duoc TRANG quan ly camera / lich su. */
IF OBJECT_ID('dbo.Modules', 'U') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Modules WHERE ModuleCode = N'PCCC')
BEGIN
    INSERT INTO dbo.Modules (ModuleCode, TenModule, ThuTu) VALUES (N'PCCC', N'PCCC — Giám sát cháy/khói', 95);
    PRINT '  + Module PCCC';
END ELSE PRINT '  = Module PCCC da co (hoac chua co bang Modules)';
GO

IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL AND COL_LENGTH('dbo.ChucNang', 'MacDinhCho') IS NOT NULL
BEGIN
    MERGE dbo.ChucNang AS t
    USING (VALUES
        ('PCCC', 'camera', N'Danh sách & cấu hình camera', 1, 1),
        ('PCCC', 'lichsu', N'Lịch sử cảnh báo cháy/khói', 2, 1),
        ('PCCC', 'cauhinh', N'Cấu hình kênh báo (Telegram / Zalo)', 3, 1)
    ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
         VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang PCCC/camera, lichsu, cauhinh';
END
GO

/* ---------- 4. CauHinh 'PCCC' ----------
   zaloNguoiGuiUserId : UserID (QLNoiBo) co phien Zalo ca nhan dang dang nhap — tin Zalo gui TU tai
                        khoan nay. 0 = khong gui Zalo.
   zaloThreads        : [{ threadId, laNhom, ten }] — nhung nguoi/nhom NHAN canh bao.
   Telegram KHONG o day: token nam trong backend\.env (TELEGRAM_BOT_TOKEN, TELEGRAM_PCCC_GROUP_ID) —
   CLAUDE.md §3: khong de khoa trong CSDL dang chu thuong. */
IF OBJECT_ID('dbo.CauHinh', 'U') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.CauHinh WHERE Khoa = N'PCCC')
BEGIN
    INSERT INTO dbo.CauHinh (Khoa, GiaTri)
    VALUES (N'PCCC', N'{"zaloNguoiGuiUserId":0,"zaloThreads":[],"coiBaoDong":true}');
    PRINT '  + CauHinh PCCC';
END ELSE PRINT '  = CauHinh PCCC da co (hoac chua co bang CauHinh)';
GO

/* ---------- 5. Kiem lai ---------- */
IF OBJECT_ID('dbo.CameraPCCC', 'U') IS NOT NULL AND OBJECT_ID('dbo.CanhBaoChay', 'U') IS NOT NULL
    PRINT N'OK: CameraPCCC + CanhBaoChay san sang.';
ELSE
    RAISERROR(N'LOI: thieu bang sau khi chay migration_v930.', 16, 1);
GO

PRINT '--- migration_v930 xong ---';
GO


--------------------------------------------------------------------------------------------------
/* [163/178]  migration_v931.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [163/178] migration_v931.sql';
GO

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


--------------------------------------------------------------------------------------------------
/* [164/178]  migration_v932.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [164/178] migration_v932.sql';
GO

/* ==================================================================================================
   migration_v932 — SỐ LƯỢNG HÀNG THÀNH PHẨM GÕ TAY CHO LỆNH GIAO GIA CÔNG ĐÓNG GÓI
   (Nguyen 21/12/2026)

   Nguyen: *"tính giá thành lệnh sx gắn cờ gia công đóng gói vừa làm xong thêm dòng nhập số lượng
   hàng thành phẩm"*.

   VÌ SAO CẦN: giá thành chia cho MẪU SỐ lấy theo chuỗi  SL QC đạt → phiếu nhập kho → luỹ kế Kho
   nhập → SL cắt. Lệnh giao gia công đóng gói (v10.68) **bỏ hẳn công đoạn QC**, và cả lô vải đi ra
   ngoài nên ở nhà **không có sổ cắt**. Chưa lập phiếu nhập kho thì cả bốn nguồn đều bằng 0 ⇒
   `giaThanh1SP` = null ⇒ màn giá thành trống trơn, không có cách nào ra số.

   VÌ SAO PHẢI ĐẺ CỘT MỚI (đã rà theo CLAUDE.md §7 — "trước khi đẻ cột mới, tìm xem con số đó ĐÃ
   nằm ở đâu chưa"):
     · DonHangSanXuat.TongSoLuong  — là số KẾ HOẠCH của lệnh, không phải thành phẩm thực nhận.
     · GiaThanhChotSL              — là KẾT QUẢ chụp lại lúc chốt giá thành, không phải ô nhập.
     · SanLuongTheoLenh.SoLuong    — sản lượng theo TỪNG NHÂN VIÊN để tính lương, không phải số của
                                     cả lệnh; mượn vào đây là bóp méo bảng lương.
   Không có chỗ nào đang giữ con số này ⇒ thêm MỘT cột, để nguyên NULL cho toàn bộ dữ liệu cũ.

   AN TOÀN: cột NULL, không backfill, không đụng một dòng dữ liệu nào đang có. Lệnh không tích cờ
   gia công đóng gói thì phần mềm KHÔNG đọc cột này — giá thành của chúng không đổi một đồng.

   Chạy:  sqlcmd -S <máy chủ> -d QLNoiBo -i migration_v932.sql
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v932: DonHangSanXuat.SLThanhPham (so luong thanh pham go tay) ---';

IF COL_LENGTH('dbo.DonHangSanXuat', 'SLThanhPham') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat ADD SLThanhPham DECIMAL(12, 2) NULL;
    PRINT '  + Da them cot DonHangSanXuat.SLThanhPham';
END
ELSE
    PRINT '  = Cot DonHangSanXuat.SLThanhPham da co, bo qua';
GO

-- Kiem lai bang OBJECT_ID/COL_LENGTH chu khong dem thang vao sys.columns: chay lai file nay lan hai
-- van phai ra dong xac nhan, khong duoc nem loi.
IF COL_LENGTH('dbo.DonHangSanXuat', 'SLThanhPham') IS NOT NULL
    PRINT '--- migration_v932: XONG. Nho pm2 restart all (phan mem nho ket qua do cot vinh vien trong tien trinh). ---';
ELSE
    PRINT '--- migration_v932: THAT BAI - cot van chua co, xem loi o tren. ---';
GO


--------------------------------------------------------------------------------------------------
/* [165/178]  migration_v933.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [165/178] migration_v933.sql';
GO

/* ==================================================================================================
   migration_v933 — KHOẢN VAY NGÂN HÀNG + LỊCH TRẢ LÃI / TRẢ GỐC   (Nguyen 22/12/2026)

   Nguyen: *"tôi có khoản vay ngân hàng cần có báo hẹn đến kỳ trả lãi và trả gốc"*,
   *"và tính tiền lãi hàng tháng phải nộp luôn"*,
   chốt: *"lãi cố định từng khoản vay. bạn để công thức tính lãi tự gõ."*

   ------------------------------------------------------------------------------------------------
   VÌ SAO PHẢI ĐẺ BẢNG MỚI (đã rà theo CLAUDE.md §0.2 trước khi viết)
   ------------------------------------------------------------------------------------------------
     · DanhMucTaiKhoanNganHang — Nguyen đã tạo một tài khoản tên "TK vay". Bảng đó chỉ có tên ngân
       hàng / số TK / chủ TK / chi nhánh / số dư đầu kỳ. KHÔNG có chỗ nào cho số tiền vay, ngày giải
       ngân, lãi suất, kỳ trả, ngày đáo hạn. Giữ nguyên tài khoản đó để ghi TIỀN RA VÀO (đúng việc
       của nó) và trỏ tới nó bằng TaiKhoanNHID.
     · PhieuChi — là LẦN TRẢ THỰC TẾ, không phải LỊCH phải trả. Lấy phiếu chi làm lịch thì chưa trả
       là chưa có gì để nhắc.
     · Các bảng công nợ — của khách hàng / nhà cung cấp / nhà gia công, khác hẳn bản chất.
   Không bảng nào dùng lại được ⇒ hai bảng mới, và CHỈ hai.

   ------------------------------------------------------------------------------------------------
   🔴 HAI CỘT TIỀN CHO MỖI KỲ — CỐ Ý, ĐỪNG GỘP LẠI MỘT
   ------------------------------------------------------------------------------------------------
     LaiDuTinh / GocPhaiTra — phần mềm tính ra từ công thức, để NHẮC và lên kế hoạch dòng tiền.
     LaiThucTe / GocThucTe  — số NGÂN HÀNG BÁO, người dùng gõ vào. Có thì nó THẮNG.
   Ngân hàng có quy ước ngày riêng (thực tế/365 hay 30/360), ngày chốt lãi riêng, làm tròn riêng —
   số của ta lệch vài chục nghìn là bình thường. Gộp một cột là số máy ước lặng lẽ thành số ghi sổ
   (đúng bài học v10.76: số chảy vào ghi dữ liệu phải là số THẬT).
   Luật đọc nằm ở utils/congThucLai.js → laiPhaiTra() / gocPhaiTra(). Đừng đọc thẳng cột.

   Chạy:  sqlcmd -S <máy chủ> -d QLNoiBo -i migration_v933.sql
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v933: KhoanVay + KhoanVayKyTra ---';

IF OBJECT_ID('dbo.KhoanVay', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.KhoanVay (
        KhoanVayID       INT IDENTITY(1,1) PRIMARY KEY,
        TenKhoanVay      NVARCHAR(200) NOT NULL,           -- vd: HD 01/2027 BIDV - von luu dong
        SoHopDong        NVARCHAR(100) NULL,
        TaiKhoanNHID     INT NULL,                         -- tro toi "TK vay" da tao o Danh muc
        SoTienVay        DECIMAL(18,2) NOT NULL,
        NgayGiaiNgan     DATE NOT NULL,
        NgayDaoHan       DATE NOT NULL,
        LaiSuatNam       DECIMAL(9,4) NOT NULL DEFAULT 0,  -- % / nam, CO DINH cho ca khoan vay
        CongThucLai      NVARCHAR(500) NULL,               -- nguoi dung go; rong = cong thuc mac dinh
        KyTraLaiThang    INT NOT NULL DEFAULT 1,           -- 1 = hang thang, 3 = hang quy...
        NgayTraTrongThang INT NOT NULL DEFAULT 1,          -- 31 thi thang ngan tu lui ve ngay cuoi thang
        KieuTraGoc       NVARCHAR(20) NOT NULL DEFAULT N'cuoiky',   -- 'cuoiky' | 'chiadeu'
        NhacTruocNgay    INT NOT NULL DEFAULT 5,
        TrangThai        NVARCHAR(30) NOT NULL DEFAULT N'Đang vay', -- 'Đang vay' | 'Đã tất toán' | 'Đã huỷ'
        GhiChu           NVARCHAR(500) NULL,
        NguoiTaoID       INT NULL,
        CreatedAt        DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt        DATETIME2 NULL
    );
    PRINT '  + Da tao bang KhoanVay';
END
ELSE PRINT '  = Bang KhoanVay da co, bo qua';
GO

IF OBJECT_ID('dbo.KhoanVayKyTra', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.KhoanVayKyTra (
        KyTraID      INT IDENTITY(1,1) PRIMARY KEY,
        KhoanVayID   INT NOT NULL FOREIGN KEY REFERENCES dbo.KhoanVay(KhoanVayID) ON DELETE CASCADE,
        Ky           INT NOT NULL,                 -- 1, 2, 3...
        NgayDenHan   DATE NOT NULL,
        SoNgay       INT NOT NULL DEFAULT 0,       -- so ngay thuc te cua ky, de doi chieu voi NH
        DuNoDauKy    DECIMAL(18,2) NOT NULL DEFAULT 0,
        LaiDuTinh    DECIMAL(18,2) NOT NULL DEFAULT 0,   -- phan mem tinh
        GocPhaiTra   DECIMAL(18,2) NOT NULL DEFAULT 0,   -- phan mem tinh
        LaiThucTe    DECIMAL(18,2) NULL,                 -- NGAN HANG bao; co thi THANG
        GocThucTe    DECIMAL(18,2) NULL,
        DaTra        BIT NOT NULL DEFAULT 0,
        NgayTra      DATE NULL,
        PhieuChiID   INT NULL,                     -- noi voi duong tien dang co, khong de duong thu hai
        DaNhacNgay   DATE NULL,                    -- hom nay da nhac roi thi khong nhac lai
        GhiChu       NVARCHAR(500) NULL,
        CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
        UpdatedAt    DATETIME2 NULL
    );
    CREATE UNIQUE INDEX UX_KhoanVayKyTra_Ky ON dbo.KhoanVayKyTra(KhoanVayID, Ky);
    CREATE INDEX IX_KhoanVayKyTra_DenHan ON dbo.KhoanVayKyTra(NgayDenHan, DaTra);
    PRINT '  + Da tao bang KhoanVayKyTra';
END
ELSE PRINT '  = Bang KhoanVayKyTra da co, bo qua';
GO

-- ==================================================================================================
-- v11.08 (Nguyen 22/12/2026): "tien vay tra no thang ncc khong ve quy"
-- --------------------------------------------------------------------------------------------------
-- Ngan hang giai ngan THANG cho nha cung cap. Tien khong vao ket, khong vao tai khoan nao cua minh:
--     no ngan hang TANG (bang KhoanVay)  +  no nha cung cap GIAM (bang PhieuChi)  +  quy KHONG DOI.
--
-- Vi the lan giai ngan duoc ghi bang DUNG MOT phieu chi, HinhThuc = N'Chuyen thang' (dung dau tieng
-- Viet y nhu v6.54), tro toi khoan vay bang cot duoi day. KHONG sinh phieu thu di kem: vay khong
-- phai doanh thu, minh khong he nhan dong nao.
--
-- VI SAO LA COT TREN PhieuChi CHU KHONG PHAI COT TREN KhoanVay:
--   mot khoan vay co the tra cho NHIEU nha cung cap (600tr cho NCC A, 400tr cho NCC B) => quan he
--   1-nhieu. De o KhoanVay la chi ghi duoc mot ben, roi lan sau lai de them bang thu ba.
--
-- Cot nay NULL cho toan bo phieu chi cu => khong dong du lieu cu nao doi nghia (§0.1).
-- Chay lai file nay lan thu hai hoan toan an toan: moi khoi deu co cong gac COL_LENGTH / OBJECT_ID.
-- ==================================================================================================
IF OBJECT_ID('dbo.PhieuChi', 'U') IS NOT NULL AND COL_LENGTH('dbo.PhieuChi', 'KhoanVayID') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuChi ADD KhoanVayID INT NULL;
    PRINT '  + Da them cot PhieuChi.KhoanVayID';
END
ELSE PRINT '  = Cot PhieuChi.KhoanVayID da co (hoac chua co bang PhieuChi), bo qua';
GO

-- Khoa ngoai dat RIENG mot khoi: lan chay dau cot vua sinh o tren nen phai sang me lenh khac.
IF COL_LENGTH('dbo.PhieuChi', 'KhoanVayID') IS NOT NULL
   AND OBJECT_ID('dbo.KhoanVay', 'U') IS NOT NULL
   AND OBJECT_ID('dbo.FK_PhieuChi_KhoanVay', 'F') IS NULL
BEGIN
    ALTER TABLE dbo.PhieuChi ADD CONSTRAINT FK_PhieuChi_KhoanVay
        FOREIGN KEY (KhoanVayID) REFERENCES dbo.KhoanVay(KhoanVayID);
    PRINT '  + Da them khoa ngoai FK_PhieuChi_KhoanVay';
END
ELSE PRINT '  = Khoa ngoai FK_PhieuChi_KhoanVay da co hoac chua du dieu kien, bo qua';
GO

-- Chi so loc: tuyet dai da so phieu chi co KhoanVayID NULL, nen loc san cho nhe.
IF COL_LENGTH('dbo.PhieuChi', 'KhoanVayID') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_PhieuChi_KhoanVay' AND object_id = OBJECT_ID('dbo.PhieuChi'))
BEGIN
    CREATE INDEX IX_PhieuChi_KhoanVay ON dbo.PhieuChi(KhoanVayID) WHERE KhoanVayID IS NOT NULL;
    PRINT '  + Da them chi so IX_PhieuChi_KhoanVay';
END
ELSE PRINT '  = Chi so IX_PhieuChi_KhoanVay da co, bo qua';
GO

-- Kiem lai bang OBJECT_ID: chay lai file nay lan hai van phai ra dong xac nhan, khong duoc nem loi.
IF OBJECT_ID('dbo.KhoanVay', 'U') IS NOT NULL AND OBJECT_ID('dbo.KhoanVayKyTra', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.PhieuChi', 'KhoanVayID') IS NOT NULL
    PRINT '--- migration_v933: XONG. Nho pm2 restart all (phan mem nho ket qua do bang/cot trong tien trinh). ---';
ELSE
    PRINT '--- migration_v933: THAT BAI - xem loi o tren. ---';
GO


--------------------------------------------------------------------------------------------------
/* [166/178]  migration_v934.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [166/178] migration_v934.sql';
GO

/* ==================================================================================================
   migration_v934 — GIÁ BÁN TÍNH TỪ GIÁ THÀNH, NHIỀU CỘT THEO NHÓM KHÁCH   (Nguyen 22/12/2026)

   Nguyen: *"Quản lý sản xuất: thêm phần tính giá bán từ giá thành sản phẩm. có thể tạo ra nhiều cột
   giá cho từng loại khách hàng, cách tính lấy giá vốn * % (tự gõ) 1 cột khách có thể thêm cột so
   sánh lãi xuất"*

   Nguyen chốt 4 điểm:
     1. Giá gốc nhân % = **Giá thành 1 SP (chia TỔNG SỔ CẮT)**, không phải Giá vốn nhập kho.
     2. Cột lãi hiện **CẢ HAI** cách tính (lãi trên giá bán và lãi trên giá vốn).
     3. % khai **một lần theo nhóm khách**, áp cho mọi lệnh.
     4. Bảng giá hiện ở **Danh sách Giá thành**.

   ------------------------------------------------------------------------------------------------
   KHÔNG ĐẺ BẢNG MỚI (đã rà theo CLAUDE.md §0.2 trước khi viết)
   ------------------------------------------------------------------------------------------------
     · "Loại khách hàng" = bảng `NhomKhachHang` ĐÃ CÓ từ v9.77 (migration_v903), kèm
       `KhachHang.NhomKhachHangID`. Đẻ bảng "LoaiKhach" thứ hai là hai danh mục cùng nghĩa, rồi
       khách nằm nhóm này giá nhóm kia. ⇒ CHỈ THÊM CỘT vào bảng đã có.
     · Tỷ lệ lãi đã có công thức đang chạy ở `baocao.js` (`TyLeLai`) — dùng lại, không chép.

   ------------------------------------------------------------------------------------------------
   🔴 VÌ SAO PHẢI LƯU `DonHangSanXuat.GiaThanhCat`
   ------------------------------------------------------------------------------------------------
   Hai lựa chọn của Nguyen va nhau: Danh sách Giá thành KHÔNG có "Giá thành 1 SP (sổ cắt)". Màn đó
   chỉ mang `GiaThanhChot` — là `giaThanh1SP` (chia SL nhập kho), con số KHÁC.
   Tính tại chỗ thì mỗi lệnh tốn 13 truy vấn, danh sách không có TOP nên trả về MỌI lệnh ⇒ 300 lệnh
   = 3.900 truy vấn một lần mở màn. Đúng cái bẫy v10.77 ("tự động = hàng đợi, không phải gọi thẳng
   hàm tính trong route").
   ⇒ Lưu lại con số đó ở ĐÚNG những chỗ `tinhGiaThanh()` vốn đã chạy (mở màn giá thành, chốt giá
   thành, hàng đợi giá vốn) — không tốn thêm một truy vấn nào. Danh sách chỉ việc đọc cột.

   ⛔ `GiaThanhCat` CHỈ ĐỂ BÁO GIÁ. TUYỆT ĐỐI không nạp vào `GiaVonHangHoa`, không vào báo cáo lãi/lỗ.
   v10.76 đã ghi rõ: chia cho sổ cắt làm giá thành THẤP hơn thực tế đúng bằng tỉ lệ hỏng (cắt 1.000 /
   đạt 950 ⇒ 5 triệu chi phí của 50 cái hỏng không cái nào gánh). Giá vốn VẪN theo nhập kho/QC.
   Cột này nằm cạnh `GiaThanhChot` nên rất dễ bị ai đó JOIN nhầm vào báo cáo — bộ kiểm
   `kiem_gia_ban_theo_nhom.js` canh đúng chuyện đó.

   Chạy:  sqlcmd -S <máy chủ> -d QLNoiBo -i migration_v934.sql
   Chạy SAU migration_v903 (bảng NhomKhachHang). Gác IF — chạy lại an toàn.
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v934: gia ban theo nhom khach + luu gia thanh so cat ---';
GO

IF OBJECT_ID('dbo.NhomKhachHang', 'U') IS NULL
BEGIN
  RAISERROR('Chua co bang NhomKhachHang — chay migration_v903.sql truoc.', 16, 1);
END
GO

-- --------------------------------------------------------------------------------------------------
-- 1. % gia ban cua tung nhom khach
--    130 = ban bang 130%% cua gia thanh. Duoi 100 la BAN DUOI GIA VON — man hinh canh bao, khong chan
--    (co the co nhom dac biet), nhung phai noi ra.
-- --------------------------------------------------------------------------------------------------
IF COL_LENGTH('dbo.NhomKhachHang', 'PhanTramGiaBan') IS NULL
BEGIN
    ALTER TABLE dbo.NhomKhachHang ADD PhanTramGiaBan DECIMAL(9,2) NULL;
    PRINT '  + NhomKhachHang.PhanTramGiaBan';
END
ELSE PRINT '  = NhomKhachHang.PhanTramGiaBan da co';
GO

-- Nhom nao duoc hien thanh MOT COT gia tren Danh sach Gia thanh.
-- NULL/0 = khong hien. De mac dinh khong hien: them cot nay KHONG duoc lam bang gia tu nhien
-- moc them may cot cho moi nhom khach dang co (§0.1 - khong lam loi cai khac).
IF COL_LENGTH('dbo.NhomKhachHang', 'HienCotGiaBan') IS NULL
BEGIN
    ALTER TABLE dbo.NhomKhachHang ADD HienCotGiaBan BIT NULL;
    PRINT '  + NhomKhachHang.HienCotGiaBan';
END
ELSE PRINT '  = NhomKhachHang.HienCotGiaBan da co';
GO

-- Lam tron gia ban ve boi so nay (1000 = tron nghin). NULL/0 = khong lam tron.
-- Gia bao khach 123.456,78 d thi khong dung duoc; nhung lam tron la THEM, khong phai mac dinh.
-- ⚠️ So da lam tron nay CHI de bao gia/in. Khong duoc dung lai no de tinh nguoc ra bat cu thu gi
--    (bai hoc §5: lam tron nghin ro vao phieu luong).
IF COL_LENGTH('dbo.NhomKhachHang', 'LamTronGiaBan') IS NULL
BEGIN
    ALTER TABLE dbo.NhomKhachHang ADD LamTronGiaBan INT NULL;
    PRINT '  + NhomKhachHang.LamTronGiaBan';
END
ELSE PRINT '  = NhomKhachHang.LamTronGiaBan da co';
GO

-- --------------------------------------------------------------------------------------------------
-- 2. Gia thanh 1 SP chia SO CAT, luu lai de Danh sach Gia thanh doc duoc ma khong phai tinh lai.
--    ⛔ CHI DE BAO GIA. Khong nap vao GiaVonHangHoa, khong vao bao cao lai/lo. Xem khoi dau file.
-- --------------------------------------------------------------------------------------------------
IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NOT NULL AND COL_LENGTH('dbo.DonHangSanXuat', 'GiaThanhCat') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat ADD GiaThanhCat DECIMAL(14,2) NULL;
    PRINT '  + DonHangSanXuat.GiaThanhCat (gia thanh 1 SP chia SO CAT - CHI de bao gia)';
END
ELSE PRINT '  = DonHangSanXuat.GiaThanhCat da co';
GO

-- Tinh luc nao. Khong co cot nay thi khong biet so dang xem cu bao nhieu ngay, ma gia thanh thi
-- doi moi khi them chi phi. Bang gia phai noi ro no cu hay moi.
IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NOT NULL AND COL_LENGTH('dbo.DonHangSanXuat', 'GiaThanhCatNgay') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat ADD GiaThanhCatNgay DATETIME2 NULL;
    PRINT '  + DonHangSanXuat.GiaThanhCatNgay';
END
ELSE PRINT '  = DonHangSanXuat.GiaThanhCatNgay da co';
GO

IF COL_LENGTH('dbo.NhomKhachHang', 'PhanTramGiaBan') IS NOT NULL
   AND COL_LENGTH('dbo.NhomKhachHang', 'HienCotGiaBan') IS NOT NULL
   AND COL_LENGTH('dbo.NhomKhachHang', 'LamTronGiaBan') IS NOT NULL
   AND COL_LENGTH('dbo.DonHangSanXuat', 'GiaThanhCat') IS NOT NULL
   AND COL_LENGTH('dbo.DonHangSanXuat', 'GiaThanhCatNgay') IS NOT NULL
    PRINT '--- migration_v934: XONG. Nho pm2 restart all. ---';
ELSE
    PRINT '--- migration_v934: THAT BAI - xem loi o tren. ---';
GO


--------------------------------------------------------------------------------------------------
/* [167/178]  migration_v935.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [167/178] migration_v935.sql';
GO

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


--------------------------------------------------------------------------------------------------
/* [168/178]  migration_v936.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [168/178] migration_v936.sql';
GO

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


--------------------------------------------------------------------------------------------------
/* [169/178]  migration_v937.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [169/178] migration_v937.sql';
GO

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


--------------------------------------------------------------------------------------------------
/* [170/178]  migration_v938.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [170/178] migration_v938.sql';
GO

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


--------------------------------------------------------------------------------------------------
/* [171/178]  migration_v939.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [171/178] migration_v939.sql';
GO

/* ==================================================================================================
   migration_v939 — KHOÁ TÀI KHOẢN TẠM THỜI KHI SAI MẬT KHẨU NHIỀU LẦN   (Nguyen 23/12/2026, v11.40)

   Bối cảnh: bỏ lớp OTP của Cloudflare Access ⇒ trang đăng nhập qlnb.thoitrangmoyn.id.vn nhìn thẳng ra
   internet. Lớp chống dò theo IP (utils/chongDoMatKhau.js, v5.66.1) nằm trong RAM và tính theo IP — kẻ dò
   đổi IP là qua. Lớp này khoá THEO TÀI KHOẢN, ghi trong CSDL ⇒ đổi IP hay pm2 restart đều không thoát.

   Thêm 2 cột vào bảng Users hiện có (không đổi tên bảng/cột nào):
     FailedLoginAttempts INT NOT NULL DEFAULT 0   — số lần sai liên tiếp
     LockoutUntil        DATETIME2 NULL           — khoá đến lúc này (NULL = không khoá). DATETIME2 + SYSDATETIME()
                                                     theo quy ước mọi cột thời gian của dự án.
   Luật (routes/auth.js + utils/khoaTaiKhoan.js): sai ⇒ +1; đủ 5 lần ⇒ khoá 15 phút + báo Telegram; đúng ⇒ về 0.
   Chưa chạy file này phần mềm VẪN đăng nhập được (route dò cột trước khi dùng) — chỉ thiếu lớp khoá theo tài khoản.
   Chạy lại an toàn (gác COL_LENGTH). Chỉ chú thích "--" ở phần chạy (bài học v10.82).

   Chạy:  sqlcmd -S server -d QLNoiBo -i "database\migration_v939.sql"   rồi   pm2 restart all
   ================================================================================================== */
SET NOCOUNT ON;
PRINT '--- migration_v939: Users.FailedLoginAttempts + Users.LockoutUntil ---';
GO

IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
  RAISERROR('Khong thay bang Users - chay nham CSDL? (phai la QLNoiBo)', 16, 1);
END
GO

IF COL_LENGTH('dbo.Users', 'FailedLoginAttempts') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD FailedLoginAttempts INT NOT NULL CONSTRAINT DF_Users_FailedLoginAttempts DEFAULT 0;
    PRINT '  + Users.FailedLoginAttempts';
END
ELSE PRINT '  = Users.FailedLoginAttempts da co';
GO

IF COL_LENGTH('dbo.Users', 'LockoutUntil') IS NULL
BEGIN
    ALTER TABLE dbo.Users ADD LockoutUntil DATETIME2 NULL;
    PRINT '  + Users.LockoutUntil';
END
ELSE PRINT '  = Users.LockoutUntil da co';
GO

IF COL_LENGTH('dbo.Users', 'FailedLoginAttempts') IS NOT NULL AND COL_LENGTH('dbo.Users', 'LockoutUntil') IS NOT NULL
    PRINT '--- migration_v939: XONG. pm2 restart all. ---';
ELSE
    PRINT '--- migration_v939: THAT BAI - xem loi o tren. ---';
GO


--------------------------------------------------------------------------------------------------
/* [172/178]  migration_v940.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [172/178] migration_v940.sql';
GO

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

--------------------------------------------------------------------------------------------------
/* [173/178]  migration_v941.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [173/178] migration_v941.sql';
GO

-- ==================================================================================================
-- migration_v941.sql  (v11.54)  --  PCCC: HOC BAO GIA THEO HINH ANH + AI XAC MINH TRUOC KHI BAO
--
-- Nguyen 24/12/2026: "PCCC A+C nho bao gia nhung chi theo hinh anh, ko theo cho vi co the di chuyen nhieu cho,
-- anh gui AI de xac minh chinh xac".
--
-- KHONG BANG MOI (CLAUDE.md 0.2): "mau bao gia" = chinh dong CanhBaoChay ma NGUOI bam "Bao gia" (co AnhHash, BoMau = 0,
-- xac nhan trong N ngay). Them 7 cot vao CanhBaoChay:
--   AnhHash      ma bam aHash 64 bit (16 hex) cua VUNG phat hien tren anh GOC (khong khung do) - so "giong bao gia", khong theo cho
--   Hop          JSON [x1,y1,x2,y2] TY LE 0..1 cua hop phat hien tot nhat (cung quy uoc voi IgnoreZones)
--   AnhGoc       ten file anh goc (goc_*.jpg trong backend\pccc_alerts) - AI xem anh nay; sau nay huan luyen lai cung tu day
--   TuLoc        ly do tu ha cap (giong bao gia #id / AI khong thay lua-khoi) - NULL = bao to nhu thuong
--   TuLocTheoId  Id dong mau da khop (bam "Chay that" tren dong bi tu loc => mau do bi bo)
--   AIKetLuan    ket luan AI (ghi ca khi AI noi CO chay)
--   BoMau        1 = dong nay KHONG dung lam mau nua (mau tung lam bo sot chay that)
--
-- Chay lai an toan (gac COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v941.sql
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v941: PCCC hoc bao gia theo hinh + AI xac minh (7 cot CanhBaoChay) ---';
GO

IF OBJECT_ID('dbo.CanhBaoChay', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang CanhBaoChay - chay database\migration_v930.sql TRUOC roi chay lai file nay (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'AnhHash') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD AnhHash CHAR(16) NULL;
    PRINT '  + CanhBaoChay.AnhHash';
END
ELSE PRINT '  = CanhBaoChay.AnhHash da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'Hop') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD Hop NVARCHAR(100) NULL;
    PRINT '  + CanhBaoChay.Hop';
END
ELSE PRINT '  = CanhBaoChay.Hop da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'AnhGoc') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD AnhGoc NVARCHAR(260) NULL;
    PRINT '  + CanhBaoChay.AnhGoc';
END
ELSE PRINT '  = CanhBaoChay.AnhGoc da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLoc') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLoc NVARCHAR(200) NULL;
    PRINT '  + CanhBaoChay.TuLoc';
END
ELSE PRINT '  = CanhBaoChay.TuLoc da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLocTheoId') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLocTheoId INT NULL;
    PRINT '  + CanhBaoChay.TuLocTheoId';
END
ELSE PRINT '  = CanhBaoChay.TuLocTheoId da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'AIKetLuan') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD AIKetLuan NVARCHAR(500) NULL;
    PRINT '  + CanhBaoChay.AIKetLuan';
END
ELSE PRINT '  = CanhBaoChay.AIKetLuan da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'BoMau') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD BoMau BIT NOT NULL CONSTRAINT DF_CanhBaoChay_BoMau DEFAULT 0;
    PRINT '  + CanhBaoChay.BoMau';
END
ELSE PRINT '  = CanhBaoChay.BoMau da co';
GO

PRINT '--- migration_v941 xong. Khong can pm2 restart: giam sat tu nhan cot moi o lan canh bao ke tiep. ---';
GO

--------------------------------------------------------------------------------------------------
/* [174/178]  migration_v942.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [174/178] migration_v942.sql';
GO

-- ==================================================================================================
-- migration_v942.sql  (v11.58)  --  PHAN HE "SO QUY": tach phieu thu / phieu chi / so quy / khoan vay ra khoi Quan ly cong no
--
-- Nguyen 25/12/2026: "them phan he So Quy chuyen chuc nang phieu thu, phieu chi, so quy, khoan vay ngan hang trong quan ly
-- cong no sang".
--
-- 1. Modules: them SOQUY (ThuTu 11, dung canh CONGNO trong ma tran phan quyen).
-- 2. Quyen NHOM (Permissions) va quyen RIENG tung user (UserPermissions): SAO CHEP tu CONGNO sang SOQUY — ai dang lap duoc
--    phieu thu / phieu chi hom nay thi ngay mai van lap duoc, khong phai cap lai quyen cho tung nhom. Chi them dong chua co.
-- 3. ChucNang: 4 dong phieuthu / phieuchi / soquy / khoanvay DOI ModuleCode CONGNO -> SOQUY. GIU NGUYEN ChucNangID nen quyen
--    chi tiet (ChucNangPermissions / UserChucNangPermissions) di theo, khong mat. Chay lai: dong SOQUY da co thi xoa dong
--    CONGNO thua (UNIQUE ModuleCode + MaChucNang). CSDL cai thieu dong nao thi MERGE them.
-- Ma nguon (routes/congno.js, routes/khoanvay.js) tu v11.58 gate 4 chuc nang nay bang quyen SOQUY. Chua chay file nay thi
-- loadUserContext.js tu lay quyen CONGNO lam quyen SOQUY (duong lui) — nhung menu "So quy" chi hien sau khi chay va DANG NHAP LAI.
--
-- Chay lai an toan. Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v942.sql
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v942: phan he SOQUY (Modules + sao chep quyen + doi 4 dong ChucNang) ---';
GO

IF OBJECT_ID('dbo.Modules', 'U') IS NULL OR OBJECT_ID('dbo.Permissions', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong thay bang Modules / Permissions - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

-- 1. Module
IF NOT EXISTS (SELECT 1 FROM Modules WHERE ModuleCode = N'SOQUY')
BEGIN
    INSERT INTO Modules (ModuleCode, TenModule, ThuTu) VALUES (N'SOQUY', N'Sổ quỹ', 11);
    PRINT '  + Module SOQUY';
END
ELSE PRINT '  = Module SOQUY da co';
GO

-- 2a. Quyen NHOM: sao chep tu CONGNO, chi them nhom chua co dong SOQUY
INSERT INTO Permissions (GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
SELECT p.GroupID, ms.ModuleID, p.CanView, p.CanCreate, p.CanEdit, p.CanDelete
FROM Permissions p
JOIN Modules mc ON mc.ModuleID = p.ModuleID AND mc.ModuleCode = N'CONGNO'
CROSS JOIN (SELECT ModuleID FROM Modules WHERE ModuleCode = N'SOQUY') ms
WHERE NOT EXISTS (SELECT 1 FROM Permissions x WHERE x.GroupID = p.GroupID AND x.ModuleID = ms.ModuleID);
PRINT '  + quyen nhom SOQUY sao chep tu CONGNO: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' nhom';
GO

-- 2b. Quyen RIENG tung user (bang co tu v5.x; gac neu CSDL cu khong co)
IF OBJECT_ID('dbo.UserPermissions', 'U') IS NOT NULL
BEGIN
    INSERT INTO UserPermissions (UserID, ModuleID, CanView, CanCreate, CanEdit, CanDelete)
    SELECT p.UserID, ms.ModuleID, p.CanView, p.CanCreate, p.CanEdit, p.CanDelete
    FROM UserPermissions p
    JOIN Modules mc ON mc.ModuleID = p.ModuleID AND mc.ModuleCode = N'CONGNO'
    CROSS JOIN (SELECT ModuleID FROM Modules WHERE ModuleCode = N'SOQUY') ms
    WHERE NOT EXISTS (SELECT 1 FROM UserPermissions x WHERE x.UserID = p.UserID AND x.ModuleID = ms.ModuleID);
    PRINT '  + quyen rieng user SOQUY sao chep tu CONGNO: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' dong';
END
ELSE PRINT '  = khong co bang UserPermissions, bo qua';
GO

-- 3. ChucNang: doi 4 dong sang SOQUY (giu ChucNangID)
IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL
BEGIN
    DELETE c FROM ChucNang c
    WHERE c.ModuleCode = N'CONGNO' AND c.MaChucNang IN (N'phieuthu', N'phieuchi', N'soquy', N'khoanvay')
      AND EXISTS (SELECT 1 FROM ChucNang s WHERE s.ModuleCode = N'SOQUY' AND s.MaChucNang = c.MaChucNang);
    IF @@ROWCOUNT > 0 PRINT '  - xoa dong ChucNang CONGNO thua (SOQUY da co)';

    UPDATE ChucNang
    SET ModuleCode = N'SOQUY',
        ThuTu = CASE MaChucNang WHEN N'phieuthu' THEN 1 WHEN N'phieuchi' THEN 2 WHEN N'soquy' THEN 3 ELSE 4 END
    WHERE ModuleCode = N'CONGNO' AND MaChucNang IN (N'phieuthu', N'phieuchi', N'soquy', N'khoanvay');
    PRINT '  ~ ChucNang CONGNO -> SOQUY: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' dong';

    MERGE ChucNang AS t
    USING (VALUES
        (N'SOQUY', N'phieuthu', N'Phiếu thu', 1),
        (N'SOQUY', N'phieuchi', N'Phiếu chi', 2),
        (N'SOQUY', N'soquy',    N'Sổ quỹ tiền mặt / ngân hàng', 3),
        (N'SOQUY', N'khoanvay', N'Khoản vay ngân hàng', 4)
    ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  = ChucNang SOQUY du 4 dong';
END
ELSE PRINT '  = khong co bang ChucNang, bo qua';
GO

PRINT '--- migration_v942 xong. pm2 restart qlnoibo roi DANG NHAP LAI de thay menu "So quy" (quyen nap luc dang nhap). ---';
GO

--------------------------------------------------------------------------------------------------
/* [175/178]  migration_v943.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [175/178] migration_v943.sql';
GO

-- ==================================================================================================
-- migration_v943.sql  (v11.60)  --  PCCC: GOM CAC LAN TU LOC TRUNG (cung camera + cung mau bao gia) VAO MOT DONG
--
-- Nguyen 26/12/2026: "mot diem nay da bao chay gia rat nhieu lan nhung van canh bao" — 471 dong, moi phut (het cooldown) lai mot dong
-- "Tu loc: giong bao gia #421" + mot toast. Nay: trong cua so hoc.gomPhut (mac dinh 60 phut) cung camera + cung mau chi ghi MOT dong,
-- cac lan sau chi cong dem vao dong do (khong anh, khong toast). Hai cot moi tren CanhBaoChay:
--   TuLocSoLan    so lan tu loc da gom vao dong nay (NULL/1 = mot lan)
--   TuLocLanCuoi  luc tu loc gan nhat duoc gom vao dong nay (SYSDATETIME — gio may chu)
-- Chay lai an toan (gac COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v943.sql
-- Khong can pm2 restart: giam sat do cot o lan canh bao ke tiep. Du lieu gio bi lech (v11.54..v11.59) sua bang database\sua_gio_canhbao_v1160.sql.
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v943: CanhBaoChay.TuLocSoLan / TuLocLanCuoi (gom lan loc trung) ---';
GO

IF OBJECT_ID('dbo.CanhBaoChay', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang CanhBaoChay - chay database\migration_v930.sql TRUOC (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLocSoLan') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLocSoLan INT NULL;
    PRINT '  + CanhBaoChay.TuLocSoLan';
END
ELSE PRINT '  = CanhBaoChay.TuLocSoLan da co';
GO

IF COL_LENGTH('dbo.CanhBaoChay', 'TuLocLanCuoi') IS NULL
BEGIN
    ALTER TABLE dbo.CanhBaoChay ADD TuLocLanCuoi DATETIME2 NULL;
    PRINT '  + CanhBaoChay.TuLocLanCuoi';
END
ELSE PRINT '  = CanhBaoChay.TuLocLanCuoi da co';
GO

PRINT '--- migration_v943 xong ---';
GO

--------------------------------------------------------------------------------------------------
/* [176/178]  migration_v944.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [176/178] migration_v944.sql';
GO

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


--------------------------------------------------------------------------------------------------
/* [177/178]  migration_v945.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [177/178] migration_v945.sql';
GO

-- ==================================================================================================
-- migration_v945.sql  (v11.77)  --  DonHangAnhMau.MauVaiID: MOI NOI "mau thanh pham <-> mau vai" cua tung lenh
--
-- Nguyen 31/12/2026: "can mot moi noi mau vai <-> mau thanh pham khai o Tem nhan > Thong tin san pham (mot o chon canh moi mau)".
-- Vi sao: cong doan Kho nhap ghi so luong theo MAU VAI o so Cat (Chi 109, Do 40...), con phieu nhap kho / tem dung MAU THANH PHAM
-- khai tay (Kem Chi, Kem do...) - hai bo MauSacID khac nhau, khong duoc doan theo ten (CLAUDE.md 5). Co cot nay thi phieu nhap
-- kho doi chieu duoc so Kho nhap theo TUNG mau; chua noi thi van doi chieu theo tong ca lenh (v11.76).
--   DonHangAnhMau.MauVaiID  INT NULL  -- MauSac.MauSacID cua mau vai; NULL = chua noi. Mau chep tu vai (cung MauSacID) noi ngam, khong can ghi.
-- Can bang DonHangAnhMau (migration_v918). Chay lai an toan (gac COL_LENGTH). Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v945.sql
-- Khong can pm2 restart rieng: anhMauLenh.js chi cache ket qua do cot khi DA CO cot.
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v945: DonHangAnhMau.MauVaiID (noi mau thanh pham <-> mau vai) ---';
GO

IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang DonHangAnhMau - chay database\migration_v918.sql TRUOC (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangAnhMau', 'MauVaiID') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangAnhMau ADD MauVaiID INT NULL;
    PRINT '  + DonHangAnhMau.MauVaiID';
END
ELSE PRINT '  = DonHangAnhMau.MauVaiID da co';
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_DonHangAnhMau_MauVai')
BEGIN
    ALTER TABLE dbo.DonHangAnhMau ADD CONSTRAINT FK_DonHangAnhMau_MauVai FOREIGN KEY (MauVaiID) REFERENCES dbo.MauSac(MauSacID);
    PRINT '  + FK_DonHangAnhMau_MauVai';
END
ELSE PRINT '  = FK_DonHangAnhMau_MauVai da co';
GO

PRINT '--- migration_v945 xong ---';
GO


--------------------------------------------------------------------------------------------------
/* [178/178]  migration_v946.sql  */
--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '>>> [178/178] migration_v946.sql';
GO

-- ==================================================================================================
-- migration_v946.sql  (v11.78)  --  DonHangMauVai: MOT mau thanh pham noi NHIEU mau vai cat (bang noi, thay cot v945)
--
-- Nguyen 31/12/2026: "1 mau co the noi duoc 2 hoac 3 mau vai cat" (vd mau thanh pham Den cat tu vai Den + Den 02).
-- v945 (cung ngay) moi cho MOT mau vai: cot DonHangAnhMau.MauVaiID. Nay: bang DonHangMauVai, moi dong = mot cap
-- (mau thanh pham, mau vai) cua mot lenh. Mot mau thanh pham nhieu dong; mot mau vai cung co the thuoc nhieu mau thanh pham.
-- Moi noi da khai o cot v945 duoc CHEP sang bang (chi dong chua co). KHONG xoa cot cu — khong dung nua, giu de lui duoc.
-- Can bang DonHangAnhMau (migration_v918). Chay lai an toan. Chi chu thich "--". PHAI co -d QLNoiBo:
--   sqlcmd -S . -E -d QLNoiBo -i database\migration_v946.sql
-- Khong can pm2 restart rieng: anhMauLenh.js chi cache ket qua do bang khi DA CO bang.
-- ==================================================================================================
SET NOCOUNT ON;
PRINT '--- migration_v946: bang DonHangMauVai (1 mau thanh pham - nhieu mau vai) ---';
GO

IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
    RAISERROR(N'Chua co bang DonHangAnhMau - chay database\migration_v918.sql TRUOC (va phai co -d QLNoiBo).', 16, 1);
END
GO

IF OBJECT_ID('dbo.DonHangMauVai', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DonHangMauVai (
        ID        INT IDENTITY(1,1) PRIMARY KEY,
        DonHangID INT NOT NULL CONSTRAINT FK_DonHangMauVai_Don REFERENCES dbo.DonHangSanXuat(DonHangID) ON DELETE CASCADE,
        MauSacID  INT NOT NULL CONSTRAINT FK_DonHangMauVai_Mau REFERENCES dbo.MauSac(MauSacID),   -- mau THANH PHAM (dong cua DonHangAnhMau)
        MauVaiID  INT NOT NULL CONSTRAINT FK_DonHangMauVai_Vai REFERENCES dbo.MauSac(MauSacID),   -- mau VAI o so Cat / dong vai Chinh
        CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_DonHangMauVai_CreatedAt DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_DonHangMauVai UNIQUE (DonHangID, MauSacID, MauVaiID)
    );
    CREATE INDEX IX_DonHangMauVai_Don ON dbo.DonHangMauVai(DonHangID);
    PRINT '  + bang DonHangMauVai';
END
ELSE PRINT '  = bang DonHangMauVai da co';
GO

-- Chep moi noi don (cot v945) sang bang — chi dong chua co, chay lai khong nhan doi.
IF COL_LENGTH('dbo.DonHangAnhMau', 'MauVaiID') IS NOT NULL
BEGIN
    INSERT INTO dbo.DonHangMauVai (DonHangID, MauSacID, MauVaiID)
    SELECT a.DonHangID, a.MauSacID, a.MauVaiID
    FROM dbo.DonHangAnhMau a
    WHERE a.MauVaiID IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.DonHangMauVai v
                      WHERE v.DonHangID = a.DonHangID AND v.MauSacID = a.MauSacID AND v.MauVaiID = a.MauVaiID);
    PRINT '  + chep ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + ' moi noi tu cot DonHangAnhMau.MauVaiID (v945)';
END
ELSE PRINT '  = khong co cot v945 de chep (binh thuong neu chua tung chay v945)';
GO

PRINT '--- migration_v946 xong ---';
GO


--------------------------------------------------------------------------------------------------
PRINT '';
PRINT '=== CAI DAT XONG. Buoc tiep: Quan ly User -> Ma tran phan quyen -> cap quyen. ===';
GO
