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
