/* ================================================================================================
   vanhanh_ap_cuoc_vc_cho_cay_da_nhap.sql   —   v10.82 (Nguyen 9/12/2026)

   *"Tôi mới cập nhật giá vận chuyển trong danh mục nhà cung cấp, muốn cập nhật lại các phiếu nhập
    kho vải đã nhập trước khi cập nhật cước vận chuyển."*

   🔴 ĐÂY KHÔNG PHẢI MIGRATION. Đây là việc VẬN HÀNH chạy TAY, có chủ đích, một lần cho mỗi đợt đổi
      cước. KHÔNG gộp vào CAI_DAT_DAY_DU.sql, KHÔNG chạy tự động khi cài đặt.

   ------------------------------------------------------------------------------------------------
   NÓ ĐI NGƯỢC MỘT QUYẾT ĐỊNH CỐ Ý CỦA v9.36 — đọc trước khi chạy
   ------------------------------------------------------------------------------------------------
   `VaiCay.PhiVanChuyenDonGia` được thiết kế là BẢN CHỤP: đổi đơn giá ở danh mục NCC KHÔNG hồi tố cây
   đã nhập, để nhìn lại một phiếu cũ là thấy đúng con số lúc nhập. File này cố ý phá luật đó cho các
   cây CHƯA CÓ phí — tức chỉ LẤP CHỖ TRỐNG, không viết đè số ai đã gõ.

   CÁI GÌ ĐỔI / KHÔNG ĐỔI
     · Công nợ nhà cung cấp        : KHÔNG ĐỔI (phí vận chuyển chưa bao giờ vào công nợ — luật v9.36)
     · Tổng tiền phải trả NCC      : KHÔNG ĐỔI
     · Giá thành các lệnh đã cắt   : ĐỔI (kể cả lệnh của tháng cũ — tính lại lúc đọc)
     · Giá vốn hàng hoá            : ĐỔI, nhưng chỉ sau khi NẠP LẠI (xem BƯỚC 5)
     · Giá trị tồn kho vải báo cáo : TĂNG

   🔴 BẪY ĐƠN VỊ: phí khai theo đ/Kg hoặc đ/mét, mà đơn vị tính tiền nằm ở PHIẾU
   (`PhieuNhapVai.DonViTinhGia`), không nằm ở cây. NCC khai 2.000đ/Kg mà phiếu tính theo mét thì nhân
   vào là SAI LẶNG LẼ. Câu UPDATE dưới đây CHỈ chạm dòng có đơn vị KHỚP — chuẩn hoá y hệt
   `tienVaiNhap.chuanDonViTinhGia` (rỗng/NULL ⇒ 'Kg'; chỉ 'met' không phân biệt hoa thường ⇒ 'Met').

   CÁCH CHẠY — TỪNG BƯỚC, KHÔNG CHẠY CẢ FILE MỘT LẦN
     sqlcmd -S . -E -d QLNoiBo -b -i database\vanhanh_ap_cuoc_vc_cho_cay_da_nhap.sql
   🔴 Cờ `-b` BẮT BUỘC: thiếu nó thì `RAISERROR` ở BƯỚC 0 chỉ in ra rồi sqlcmd **vẫn chạy tiếp**, và
   anh nhận một tràng "Invalid column name" thay vì một câu tiếng Việt nói rõ phải chạy migration nào.

   Nên MỞ FILE, chạy BƯỚC 1 → xem, BƯỚC 2 → xem, rồi mới bỏ chú thích BƯỚC 3 (và BƯỚC 4 để đối chiếu).
   🔴 Các khối BƯỚC 3 / 4 / 6 cố ý KHÔNG có GO bên trong: GO nằm trong vùng đã chú thích là chỗ mà
   một số bản sqlcmd cắt batch sai, làm nửa khối chạy nửa khối không. Bỏ chú thích xong chạy thẳng,
   mỗi khối là MỘT batch — không cần thêm GO.

   🔴 TRONG FILE NÀY KHÔNG BAO GIỜ GÕ CẶP KÝ TỰ MỞ/ĐÓNG CHÚ THÍCH VÀO GIỮA MỘT CHÚ THÍCH.
   T-SQL cho phép chú thích lồng nhau, nhưng trình phân tích của sqlcmd và nhiều trình soạn thảo thì
   không — một dấu đóng lọt vào giữa là phần còn lại của khối chú thích biến thành MÃ, và dòng
   "sqlcmd -S ..." ở trên sẽ báo "Incorrect syntax near 'S'".
   ================================================================================================ */
SET NOCOUNT ON;
USE QLNoiBo;   -- 🔴 chạy nhầm database là sửa nhầm dữ liệu của hệ thống khác
GO

/* ================================================================================================
   BƯỚC 0 — KIỂM TRA ĐỦ CỘT. Thiếu cột thì DỪNG, không để SQL ném "Invalid column name".
   ============================================================================================== */
IF COL_LENGTH('VaiCay', 'PhiVanChuyenDonGia') IS NULL
   OR COL_LENGTH('NhaCungCap', 'PhiVanChuyenDonGia') IS NULL
   OR COL_LENGTH('NhaCungCap', 'PhiVanChuyenDVT') IS NULL
BEGIN
    RAISERROR(N'DUNG: chua chay database\migration_v888.sql (phi van chuyen vai). Chay migration do truoc.', 16, 1);
END
ELSE IF COL_LENGTH('PhieuNhapVai', 'DonViTinhGia') IS NULL
BEGIN
    RAISERROR(N'DUNG: chua chay database\migration_v694.sql (PhieuNhapVai.DonViTinhGia). Khong biet phieu tinh theo Kg hay met => khong ap cuoc duoc.', 16, 1);
END
ELSE PRINT N'BUOC 0: du cot, di tiep.';
GO

/* ================================================================================================
   BƯỚC 1 — XEM TRƯỚC (CHỈ ĐỌC). Gom theo NCC + đơn vị.
   🔴 Dòng nào `DVT_NCC` KHÁC `DVT_Phieu` thì BƯỚC 3 sẽ BỎ QUA — nhìn cột `SeApDung` để biết chắc.
   `TienSeThemVaoTonKho` = số tiền cộng thêm vào giá trị tồn kho / giá thành nếu chạy BƯỚC 3.
   ============================================================================================== */
PRINT N'';
PRINT N'===== BUOC 1: XEM TRUOC =====';
SELECT  n.TenNCC,
        n.PhiVanChuyenDonGia                                   AS PhiKhaiMoi,
        ISNULL(n.PhiVanChuyenDVT, N'(trong)')                  AS DVT_NCC_Khai,
        CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(n.PhiVanChuyenDVT, N'')))) = N'met' THEN N'Met' ELSE N'Kg' END AS DVT_NCC,
        CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(p.DonViTinhGia,    N'')))) = N'met' THEN N'Met' ELSE N'Kg' END AS DVT_Phieu,
        CASE WHEN CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(n.PhiVanChuyenDVT, N'')))) = N'met' THEN N'Met' ELSE N'Kg' END
                 = CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(p.DonViTinhGia,    N'')))) = N'met' THEN N'Met' ELSE N'Kg' END
             THEN N'CO' ELSE N'KHONG (lech don vi)' END        AS SeApDung,
        COUNT(*)                                               AS TongSoCay,
        SUM(CASE WHEN ISNULL(vc.PhiVanChuyenDonGia, 0) = 0 THEN 1 ELSE 0 END) AS CayChuaCoPhi_SeSua,
        SUM(CASE WHEN ISNULL(vc.PhiVanChuyenDonGia, 0) > 0 THEN 1 ELSE 0 END) AS CayDaCoPhi_GiuNguyen,
        SUM(CASE WHEN ISNULL(vc.PhiVanChuyenDonGia, 0) = 0
                 THEN CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(p.DonViTinhGia, N'')))) = N'met'
                           THEN ISNULL(vc.SoMet, 0) ELSE ISNULL(vc.KGNhap, 0) END
                 ELSE 0 END) * n.PhiVanChuyenDonGia            AS TienSeThemVaoTonKho
FROM    VaiCay vc
JOIN    PhieuNhapVai p ON p.PhieuNhapID = vc.PhieuNhapID
JOIN    NhaCungCap  n  ON n.NCC_ID      = p.NCC_ID
WHERE   ISNULL(n.PhiVanChuyenDonGia, 0) > 0
GROUP BY n.TenNCC, n.PhiVanChuyenDonGia, n.PhiVanChuyenDVT, p.DonViTinhGia
ORDER BY n.TenNCC;
GO

/* ================================================================================================
   BƯỚC 2 — SAO LƯU các dòng SẮP bị sửa. 🔴 KHÔNG BỎ QUA BƯỚC NÀY.
   Đây là đường hoàn tác duy nhất (BƯỚC 6). Bảng đã tồn tại thì DỪNG — không ghi đè bản sao lưu của
   đợt trước, vì ghi đè xong là mất luôn đường lùi của đợt đó.
   ============================================================================================== */
PRINT N'';
PRINT N'===== BUOC 2: SAO LUU =====';
IF OBJECT_ID('dbo.VaiCay_PhiVC_SaoLuu', 'U') IS NOT NULL
BEGIN
    PRINT N'  ! Bang dbo.VaiCay_PhiVC_SaoLuu DA TON TAI (tu dot truoc).';
    PRINT N'    Doi ten no (vd: VaiCay_PhiVC_SaoLuu_20261209) roi chay lai BUOC 2.';
END
ELSE
BEGIN
    SELECT  vc.CayID,
            vc.MaCay,
            vc.PhiVanChuyenDonGia AS PhiVC_Cu,
            p.PhieuNhapID,
            p.NCC_ID,
            CAST(SYSDATETIME() AS DATETIME2(0)) AS SaoLuuLuc
    INTO    dbo.VaiCay_PhiVC_SaoLuu
    FROM    VaiCay vc
    JOIN    PhieuNhapVai p ON p.PhieuNhapID = vc.PhieuNhapID
    JOIN    NhaCungCap  n  ON n.NCC_ID      = p.NCC_ID
    WHERE   ISNULL(n.PhiVanChuyenDonGia, 0) > 0
      AND   ISNULL(vc.PhiVanChuyenDonGia, 0) = 0
      AND   CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(n.PhiVanChuyenDVT, N'')))) = N'met' THEN N'Met' ELSE N'Kg' END
          = CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(p.DonViTinhGia,    N'')))) = N'met' THEN N'Met' ELSE N'Kg' END;
    PRINT N'  + Da sao luu ' + CAST(@@ROWCOUNT AS NVARCHAR(20)) + N' cay vao dbo.VaiCay_PhiVC_SaoLuu';
END
GO

/* ================================================================================================
   BƯỚC 3 — CẬP NHẬT THẬT.  🔴 XOÁ HAI DÒNG MỞ/ĐÓNG CHÚ THÍCH QUANH KHỐI NÀY RỒI MỚI CHẠY.
   Chỉ chạm cây: (a) của NCC có khai cước > 0, (b) CHƯA có phí, (c) đơn vị NCC KHỚP đơn vị phiếu.
   ============================================================================================== */
/*
PRINT N'';
PRINT N'===== BUOC 3: CAP NHAT =====';
IF OBJECT_ID('dbo.VaiCay_PhiVC_SaoLuu', 'U') IS NULL
    RAISERROR(N'DUNG: chua chay BUOC 2 (sao luu). Khong cap nhat khi chua co duong lui.', 16, 1);
ELSE
BEGIN
    BEGIN TRY
        BEGIN TRAN;
        /* 🔴 CHỈ sửa đúng những cây ĐÃ CÓ TRONG BẢN SAO LƯU (BƯỚC 2).
           Không có dòng JOIN này thì câu lệnh tự tính lại danh sách lúc chạy: ai đó vừa nhập thêm
           cây giữa BƯỚC 2 và BƯỚC 3 là cây đó cũng bị sửa MÀ KHÔNG CÓ ĐƯỜNG LÙI. Có nó thì số sửa
           luôn ⊆ số đã sao lưu, hoàn tác BƯỚC 6 phủ 100%. */
        UPDATE  vc
           SET  vc.PhiVanChuyenDonGia = n.PhiVanChuyenDonGia
        FROM    VaiCay vc
        JOIN    dbo.VaiCay_PhiVC_SaoLuu s ON s.CayID = vc.CayID
        JOIN    PhieuNhapVai p ON p.PhieuNhapID = vc.PhieuNhapID
        JOIN    NhaCungCap  n  ON n.NCC_ID      = p.NCC_ID
        WHERE   ISNULL(n.PhiVanChuyenDonGia, 0) > 0
          AND   ISNULL(vc.PhiVanChuyenDonGia, 0) = 0
          AND   CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(n.PhiVanChuyenDVT, N'')))) = N'met' THEN N'Met' ELSE N'Kg' END
              = CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(p.DonViTinhGia,    N'')))) = N'met' THEN N'Met' ELSE N'Kg' END;
        PRINT N'  + Da cap nhat ' + CAST(@@ROWCOUNT AS NVARCHAR(20)) + N' cay vai';
        COMMIT;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        PRINT N'  ! LOI: ' + ERROR_MESSAGE() + N' — da ROLLBACK, du lieu nguyen ven.';
    END CATCH
END
*/

/* ================================================================================================
   BƯỚC 4 — ĐỐI CHIẾU SAU KHI CHẠY (chỉ đọc). Số cây sửa phải bằng số dòng đã sao lưu.
   ============================================================================================== */
/*
SELECT  (SELECT COUNT(*) FROM dbo.VaiCay_PhiVC_SaoLuu)                                  AS DaSaoLuu,
        (SELECT COUNT(*) FROM dbo.VaiCay_PhiVC_SaoLuu s
          JOIN VaiCay v ON v.CayID = s.CayID
         WHERE ISNULL(v.PhiVanChuyenDonGia, 0) > 0)                                     AS DaCoPhiSauKhiChay;
*/

/* ================================================================================================
   BƯỚC 5 — NẠP LẠI GIÁ VỐN.  Không chạy SQL — làm TRÊN PHẦN MỀM.

   Câu UPDATE ở trên đi THẲNG vào CSDL nên KHÔNG qua hàng đợi tự nạp giá vốn của v10.77. Phải tự
   kích một lần:
       QLSX › mở Giá thành một lệnh bất kỳ › **Ctrl + bấm "🔄 Nạp lại giá vốn ngay"**
   Nó quét mọi lệnh đã từng chốt, tính lại, chỉ nạp lại những lệnh thật sự lệch.

   ⚠️ Giá vốn chỉ đổi ở mã hàng mà luật v8.90 cho phép ghi đè (chưa có giá / cùng lệnh SX đó).
   Mã đang "Khai tay" hoặc thuộc lệnh khác GIỮ NGUYÊN — đúng như mọi khi.
   ============================================================================================== */

/* ================================================================================================
   BƯỚC 6 — HOÀN TÁC (nếu thấy sai).  Trả mọi cây về đúng giá trị trước khi chạy.
   ============================================================================================== */
/*
BEGIN TRAN;
UPDATE  v SET v.PhiVanChuyenDonGia = s.PhiVC_Cu
FROM    VaiCay v JOIN dbo.VaiCay_PhiVC_SaoLuu s ON s.CayID = v.CayID;
PRINT N'  + Da hoan tac ' + CAST(@@ROWCOUNT AS NVARCHAR(20)) + N' cay';
COMMIT;
-- Hoan tac xong nho bam lai "Nap lai gia von ngay" (BUOC 5) de gia von tro ve so cu.
*/
