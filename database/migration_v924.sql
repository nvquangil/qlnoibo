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
