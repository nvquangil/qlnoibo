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
