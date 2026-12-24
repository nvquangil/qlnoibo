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
