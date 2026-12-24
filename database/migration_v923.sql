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
