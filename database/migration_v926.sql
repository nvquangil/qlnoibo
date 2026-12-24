/* ================================================================================================
   migration_v926.sql  (v10.68)  —  QLSX: CÔNG ĐOẠN 'GC' THÊM Ô "GIAO GIA CÔNG ĐÓNG GÓI"

   Nguyen 7/12/2026: *"Ghi tiến độ: công đoạn giao gia công thêm lựa chọn Giao gia công đóng gói.
   Khi tích vào lựa chọn này thì khi nhận gia công sẽ sang kho nhập luôn vì gia công đóng gói luôn
   chỉ việc nhập kho."*

   Nguyen chốt lại: *"Đó là 1 KÊNH THỨ 3, GC + đóng gói, còn 2 kênh kia KHÔNG ĐỘNG CHẠM GÌ."*

   MỘT cột BIT duy nhất trên DonHangSanXuat — KHÔNG đẻ bảng mới, KHÔNG đẻ công đoạn mới
   (CLAUDE.md §0.2). Kênh thứ BA, ngang hàng và ĐỘC LẬP với hai cờ đã có từ migration_v524:

     Kênh 1  Giao nhà làm            (DaGiaoNhaLam)         -> ... May -> QC -> Đóng gói -> Kho nhập
     Kênh 2  Giao gia công           (DaGiaoGiaCong)        -> Nhận gia công -> QC -> Đóng gói -> Kho nhập
     Kênh 3  Giao gia công ĐÓNG GÓI  (DaGiaoGiaCongDongGoi) -> Nhận gia công -> KHO NHẬP   🔴 mới

   🔴 Tích kênh 3 KHÔNG ghi đè sang DaGiaoNhaLam/DaGiaoGiaCong. Tích được cả ba cờ. Đơn chỉ bỏ qua
   QC + Đóng gói khi kênh 3 là kênh DUY NHẤT — tích kèm kênh 1 hoặc kênh 2 thì hai kênh đó giữ
   nguyên đường đi cũ của chúng.
   Riêng công đoạn 'NGC' (Nhận gia công) thì kênh 2 và kênh 3 DÙNG CHUNG — tinhNextStage() trong
   routes/qlsx.js gộp bằng OR (coGiaCongNgoai). Không gộp là 'NGC' bị bỏ qua và đơn nhảy thẳng sang
   May (đúng triệu chứng đã vấp ở v8.32).

   Mặc định 0 cho MỌI đơn đang có ⇒ luồng của đơn cũ KHÔNG đổi một bước nào.
   Không xoá/đổi cột nào. Chạy lại an toàn (gác COL_LENGTH).
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v926.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v926: DonHangSanXuat.DaGiaoGiaCongDongGoi (Giao gia cong dong goi) ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangSanXuat - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Cờ cũ DaGiaoGiaCong phải có trước (migration_v524) - cờ mới chỉ có nghĩa khi đi cùng nó. */
IF COL_LENGTH('dbo.DonHangSanXuat', 'DaGiaoGiaCong') IS NULL
BEGIN
    RAISERROR(N'Thieu cot DonHangSanXuat.DaGiaoGiaCong - chay migration_v524.sql (hoac CAI_DAT_DAY_DU.sql) truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'DaGiaoGiaCongDongGoi') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat
        ADD DaGiaoGiaCongDongGoi BIT NOT NULL
            CONSTRAINT DF_DonHangSanXuat_DaGiaoGiaCongDongGoi DEFAULT 0;
    PRINT N'Da them cot DonHangSanXuat.DaGiaoGiaCongDongGoi (BIT NOT NULL DEFAULT 0).';
END
ELSE PRINT N'Cot DonHangSanXuat.DaGiaoGiaCongDongGoi da ton tai, bo qua.';
GO

/* KHONG backfill: khong co cach nao doan duoc don CU nao la "gia cong dong goi" (truoc nay moi
   don gia cong deu di qua QC + Dong goi). De 0 het - ai can thi mo lai cong doan 'GC' cua don do
   va tich tay. Doan bua o day la doi luong di cua don dang chay. */

PRINT '--- migration_v926 xong ---';
GO
