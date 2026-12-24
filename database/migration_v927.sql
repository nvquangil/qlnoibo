/* ================================================================================================
   migration_v927.sql  (v10.71)  —  CHỐT LƯƠNG TỪNG THÁNG CHO TỪNG BẢNG LƯƠNG

   Nguyen 7/12/2026: *"Thêm chức năng chốt lương từng tháng với từng bảng lương để tháng sau có
   thay đổi cách tính thì không ảnh hưởng đến tháng đã thanh toán."*

   VẤN ĐỀ THẬT (đã dò lại mã nguồn trước khi viết file này):
     · "Lương công nhật" ĐÃ có chốt từ v9.32/v9.54 — lưu kết quả xuống BangLuongChiTiet nên khoá được.
     · SÁU bảng còn lại — Khoán may · GC/In thêu · Là–đóng gói · Trải vải cắt · CTV thiết kế · Tổng hợp
       — KHÔNG lưu kết quả xuống đâu cả. Mỗi lần mở tab là tính lại từ đầu bằng ĐƠN GIÁ HIỆN TẠI:
            loadLuongKhoanMay(pool, nam, thang)       <- đơn giá công đoạn may đang lưu
            loadSoDoCat(..., cfg.donGia)              <- Cấu hình lương cắt đang lưu
       ⇒ Sửa một đơn giá hôm nay là bảng lương THÁNG ĐÃ TRẢ đổi số, không ai báo gì.
     Khoá "tính lại" thôi thì vô nghĩa với sáu bảng này — chưa từng có kết quả nào được lưu để mà khoá.

   CÁCH LÀM: CHỤP ẢNH KẾT QUẢ lúc chốt — lưu đúng cái màn hình đang hiện, tháng đã chốt thì ĐỌC ẢNH,
   không tính lại. Đây là cách duy nhất còn đúng khi MÃ NGUỒN đổi cách tính, chứ không chỉ khi dữ liệu đổi.

   🔴 KHÔNG ĐẺ BẢNG MỚI (CLAUDE.md §0.2). Dùng lại chính bảng `BangLuong`:
      · Nó đã có `Loai` và ràng buộc UNIQUE (Nam, Thang, Loai) — tức đã thiết kế sẵn cho NHIỀU LOẠI
        bảng lương trong một tháng, lâu nay chỉ dùng mỗi N'CongNhat'.
      · Nó đã có `TrangThai` (N'Nháp' / N'Đã chốt') mà v9.32/v9.54 đang dùng — giữ nguyên nghĩa.
      Chỉ thêm 3 cột: ảnh chụp + dấu vết ai chốt lúc nào.

   Chạy lại an toàn (gác COL_LENGTH). Không xoá/đổi cột nào. Không đụng một dòng dữ liệu nào đang có.
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v927.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v927: chot luong tung bang (BangLuong + 3 cot) ---';
GO

IF OBJECT_ID('dbo.BangLuong', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang BangLuong - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* Cot TrangThai phai co truoc (bang goc) - co moi chi bo sung cho no, khong thay the. */
IF COL_LENGTH('dbo.BangLuong', 'TrangThai') IS NULL
BEGIN
    RAISERROR(N'Thieu cot BangLuong.TrangThai - chay CAI_DAT_DAY_DU.sql truoc.', 16, 1);
END
GO

/* ---------- 1. Anh chup ket qua luc chot (JSON nguyen payload ma man hinh da hien) ----------
   NVARCHAR(MAX): bang lon nhat (Khoan may ca thang) vai tram KB - thoai mai.
   NULL = chua chup (bang CongNhat khong dung cot nay, no luu o BangLuongChiTiet nhu cu). */
IF COL_LENGTH('dbo.BangLuong', 'DuLieuChot') IS NULL
BEGIN
    ALTER TABLE dbo.BangLuong ADD DuLieuChot NVARCHAR(MAX) NULL;
    PRINT N'Da them cot BangLuong.DuLieuChot (NVARCHAR(MAX) NULL).';
END
ELSE PRINT N'Cot BangLuong.DuLieuChot da ton tai, bo qua.';
GO

/* ---------- 2+3. Dau vet: AI chot, LUC NAO ----------
   v9.54 da bat "bo chot" phai ghi ly do vao GhiChu, nhung "chot" thi khong luu gi ca.
   Hai cot nay de thang sau ai hoi "bang nay chot hoi nao" thi co so, khong phai nho. */
IF COL_LENGTH('dbo.BangLuong', 'ChotLuc') IS NULL
BEGIN
    ALTER TABLE dbo.BangLuong ADD ChotLuc DATETIME2(0) NULL;
    PRINT N'Da them cot BangLuong.ChotLuc.';
END
ELSE PRINT N'Cot BangLuong.ChotLuc da ton tai, bo qua.';
GO

IF COL_LENGTH('dbo.BangLuong', 'ChotBoiID') IS NULL
BEGIN
    ALTER TABLE dbo.BangLuong ADD ChotBoiID INT NULL;
    PRINT N'Da them cot BangLuong.ChotBoiID.';
END
ELSE PRINT N'Cot BangLuong.ChotBoiID da ton tai, bo qua.';
GO

/* KHONG backfill: bang CongNhat da chot tu truoc khong co ChotLuc/ChotBoiID - de NULL, man hinh hien
   "khong ro" chu KHONG doan bua mot cai ten hay mot cai gio. Doan o day la nguy tao chung tu.
   KHONG tu dong chup anh cho thang cu: chup bang so HIEN TAI, ma so hien tai co the da khac so da tra
   (dung cai loi dang muon chan). Anh muon chot thang cu thi mo tab thang do, DOI CHIEU voi to da tra,
   roi bam Chot - tay nguoi quyet dinh, khong phai migration. */

PRINT '--- migration_v927 xong ---';
GO
