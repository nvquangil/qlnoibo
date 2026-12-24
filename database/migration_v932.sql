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
