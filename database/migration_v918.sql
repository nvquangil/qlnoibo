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
