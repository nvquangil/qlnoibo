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
