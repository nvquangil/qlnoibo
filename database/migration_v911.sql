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
