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
