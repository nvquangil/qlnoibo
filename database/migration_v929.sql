/* ================================================================================================
   migration_v929.sql  (v10.85)  —  QLSX: LỆNH CÓ "CẮT Ở NHÀ" HAY KHÔNG

   Nguyen 11/12/2026: *"vậy phải có 2 lựa chọn cắt ở nhà hay không. nếu cắt ở nhà vẫn lấy sổ cắt.
   không cắt ở nhà thì lấy màu ở khai màu tem nhãn."*

   VÌ SAO: toàn bộ chuỗi ghi tiến độ sau Cắt (May, QC, Đóng gói, Kho nhập, Giao/Nhận in thêu) lấy
   DANH SÁCH MÀU từ SỔ CẮT — getCatMauList() suy từ cây vải đã cắt. Lệnh giao cho nhà gia công cắt
   luôn thì KHÔNG BAO GIỜ có sổ cắt ⇒ lưới nhập trống vĩnh viễn, không nhập kho được.

   🔴 KHÔNG suy tự động "không có sổ cắt ⇒ lấy màu khai tay". Nguyen xác nhận **có lệnh cắt ở nhà,
   có lệnh không** — suy kiểu đó thì lệnh cắt ở nhà mà QUÊN ghi sổ Cắt cũng lọt vào nhánh kia và
   mất luôn cảnh báo. Phải là MỘT Ô NGƯỜI DÙNG KHAI.

   MẶC ĐỊNH 1 = CẮT Ở NHÀ = hành vi cũ y nguyên cho MỌI lệnh đang có. Máy chủ chưa chạy migration
   này thì mã cũng coi như 1 (xem coCotQLSX trong routes/qlsx.js) ⇒ không lệnh nào đổi số.

   Không xoá/đổi cột nào. Chạy lại an toàn (gác COL_LENGTH).
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v929.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v929: DonHangSanXuat.CatONha (lenh co cat o nha hay khong) ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangSanXuat - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Bang mau khai tay cua lenh phai co truoc: lenh KHONG cat o nha lay mau tu dung bang nay. */
IF OBJECT_ID('dbo.DonHangAnhMau', 'U') IS NULL
BEGIN
    RAISERROR(N'Thieu bang DonHangAnhMau - chay migration_v918.sql (hoac CAI_DAT_DAY_DU.sql) truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.DonHangSanXuat', 'CatONha') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat
        ADD CatONha BIT NOT NULL
            CONSTRAINT DF_DonHangSanXuat_CatONha DEFAULT 1;
    PRINT N'Da them cot DonHangSanXuat.CatONha (BIT NOT NULL DEFAULT 1 = cat o nha).';
END
ELSE PRINT N'Cot DonHangSanXuat.CatONha da ton tai, bo qua.';
GO

/* KHONG backfill ve 0 cho bat ky nhom nao — ke ca lenh "giao gia cong dong goi". Lenh kenh 3 van co
   lenh cat o nha (Nguyen xac nhan 11/12/2026). Doan bua o day la doi NGUON MAU cua lenh dang chay:
   lenh dang nhap kho theo so cat bong chuyen sang danh sach mau khai tay, lech so ma khong ai bao.
   De 1 het; ai can thi mo "Sua lenh san xuat" bo tich o "Cat o nha". */

PRINT '--- migration_v929 xong ---';
GO
