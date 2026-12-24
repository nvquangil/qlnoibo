/* ================================================================================================
   migration_v928.sql  (v10.72)  —  ĐƠN VỊ TÍNH CỦA LỆNH SX + CHI PHÍ CHUNG THEO ĐƠN VỊ (và theo NHÓM)

   Nguyen 7/12/2026: *"Chi phí chung của lệnh sản xuất giờ thay đổi. Như đóng gói: Bộ 2k, cái 1k.
   CFC bộ 6k, cái 3k thì làm thế nào để tính"* → *"tự phát hiện ra để tính giá thành"* → và sau khi
   dò lại mã nguồn, chính anh chốt: *"Giá thành phải tính trước khi nhập kho nên chưa có nguồn đơn vị
   tính — không thì sẽ khai ĐVT vào chỉ định lệnh SX"* · *"lấy list trong danh mục ĐVT"*.

   ------------------------------------------------------------------------------------------------
   VÌ SAO PHẢI THÊM CỘT ĐƠN VỊ TÍNH TRÊN LỆNH (đã dò hết chỗ cũ trước khi đẻ cột — CLAUDE.md §7)

   Đơn vị "Bộ / Cái" hôm nay CHỈ có ở `TheKhoHangHoa.DonViCoBan`, tức ở KHO — mà giá thành lại chốt
   lúc lệnh RỜI CÔNG ĐOẠN QC (v8.95), TRƯỚC khi có thẻ kho / phiếu nhập. Đúng lúc cần thì chưa có.
   Hai cột sẵn có trên lệnh KHÔNG dùng được:
     · `HeSoQuyDoi`     = số cái trong 1 ri  → quy cách đóng gói, không phải bộ/cái
     · `DonViQuyDoiID`  = nhãn Ri/Tá/...     → cũng là quy cách
   ⇒ Khai thẳng `DonViTinh` trên lệnh, ngay ở màn Ra lệnh SX. Đây là nguồn DUY NHẤT có mặt từ lúc ra
   lệnh, nên mọi công đoạn sau (giá thành, tem, thẻ kho) đều đọc được.
   🔴 Danh sách chọn lấy từ bảng `DanhMucDonViTinh` đã có (Cái · Bộ · Mét · Kg · Cuộn · Ri · Chiếc) —
   KHÔNG đẻ danh mục thứ hai (CLAUDE.md §0.2).

   ------------------------------------------------------------------------------------------------
   VÌ SAO CHI PHÍ CHUNG THÊM CỘT ĐƠN VỊ, CHỨ KHÔNG THÊM CỘT "ĐƠN GIÁ BỘ"

   Thêm `DonGiaBo` cạnh `SoTien` là khoá chết vào đúng hai đơn vị. Mai có "Chiếc", "Ri" lại thêm cột
   nữa. Nay: MỘT dòng = MỘT đơn vị. Anh khai hai dòng "Đóng gói": dòng `Bộ` 2.000, dòng `Cái` 1.000;
   lệnh tự nhặt dòng khớp đơn vị của nó.

   🔴 `DonViTinh` để TRỐNG = áp cho MỌI đơn vị → **mọi dòng đang có đều trống** → giá thành của mọi
   lệnh đang chạy KHÔNG đổi một đồng nào sau khi chạy file này (CLAUDE.md §0.1-4).

   `NhomChiPhi`: anh nói "CFC là nhóm gồm nhiều khoản con" — gom dòng con dưới một tên nhóm để cộng
   và hiển thị. Chỉ là cách trình bày + cộng tổng; tiền vẫn là tổng các dòng con, không nhân thêm gì.

   Chạy lại an toàn (gác COL_LENGTH). Không xoá/đổi cột nào. KHÔNG backfill.
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v928.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v928: DonViTinh cua lenh SX + chi phi chung theo don vi / nhom ---';
GO

IF OBJECT_ID('dbo.DonHangSanXuat', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang DonHangSanXuat - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Danh muc DVT phai co truoc - o chon tren man Ra lenh SX doc tu day. */
IF OBJECT_ID('dbo.DanhMucDonViTinh', 'U') IS NULL
BEGIN
    RAISERROR(N'Thieu bang DanhMucDonViTinh - chay CAI_DAT_DAY_DU.sql truoc.', 16, 1);
END
GO

/* ---------- 1. Don vi tinh cua LENH SAN XUAT ----------
   NULL = chua khai -> moi noi doc coi nhu N'Cái' (dung hanh vi cu, khong doi so cua lenh nao). */
IF COL_LENGTH('dbo.DonHangSanXuat', 'DonViTinh') IS NULL
BEGIN
    ALTER TABLE dbo.DonHangSanXuat ADD DonViTinh NVARCHAR(30) NULL;
    PRINT N'Da them cot DonHangSanXuat.DonViTinh.';
END
ELSE PRINT N'Cot DonHangSanXuat.DonViTinh da ton tai, bo qua.';
GO

/* ---------- 2. Chi phi chung MAC DINH: don vi + nhom ---------- */
IF OBJECT_ID('dbo.ChiPhiChungMacDinh', 'U') IS NULL
BEGIN
    RAISERROR(N'Thieu bang ChiPhiChungMacDinh - chay migration_v882.sql truoc.', 16, 1);
END
GO

IF COL_LENGTH('dbo.ChiPhiChungMacDinh', 'DonViTinh') IS NULL
BEGIN
    ALTER TABLE dbo.ChiPhiChungMacDinh ADD DonViTinh NVARCHAR(30) NULL;
    PRINT N'Da them cot ChiPhiChungMacDinh.DonViTinh (NULL = ap cho moi don vi).';
END
ELSE PRINT N'Cot ChiPhiChungMacDinh.DonViTinh da ton tai, bo qua.';
GO

IF COL_LENGTH('dbo.ChiPhiChungMacDinh', 'NhomChiPhi') IS NULL
BEGIN
    ALTER TABLE dbo.ChiPhiChungMacDinh ADD NhomChiPhi NVARCHAR(100) NULL;
    PRINT N'Da them cot ChiPhiChungMacDinh.NhomChiPhi (vd CFC).';
END
ELSE PRINT N'Cot ChiPhiChungMacDinh.NhomChiPhi da ton tai, bo qua.';
GO

/* ---------- 3. Chi phi chung RIENG tung lenh: nhom (de hai man trinh bay giong nhau) ----------
   KHONG them DonViTinh o day: dong rieng von da thuoc ve MOT lenh, ma lenh da co don vi cua no roi. */
IF OBJECT_ID('dbo.ChiPhiChungDonHang', 'U') IS NOT NULL AND COL_LENGTH('dbo.ChiPhiChungDonHang', 'NhomChiPhi') IS NULL
BEGIN
    ALTER TABLE dbo.ChiPhiChungDonHang ADD NhomChiPhi NVARCHAR(100) NULL;
    PRINT N'Da them cot ChiPhiChungDonHang.NhomChiPhi.';
END
ELSE PRINT N'Cot ChiPhiChungDonHang.NhomChiPhi da co (hoac chua co bang), bo qua.';
GO

/* 🔴 KHONG BACKFILL - co chu dinh:
   · DonHangSanXuat.DonViTinh de NULL het: moi lenh cu van duoc doc la 'Cái' nhu truoc.
     Doan bua "ten san pham co chu bo thi la Bo" la doi GIA THANH cua lenh da chot - khong lam.
   · ChiPhiChungMacDinh.DonViTinh de NULL het: moi dong dang co van ap cho MOI lenh, y nhu truoc.
     Anh muon tach gia theo don vi thi vao man Gia thanh -> Chi phi chung mac dinh, sua tay. */

PRINT '--- migration_v928 xong ---';
GO
