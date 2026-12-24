/* ================================================================================================
   v9.67d / v9.72 — ẢNH ĐẠI DIỆN CỦA MỘT LỆNH SX cho các bảng danh sách (sản lượng theo lệnh, lương CTV) — MỘT công thức.
   Nguyen 16/11: "ảnh sản phẩm lấy từ ảnh hàng hóa, tự cập nhật khi có ảnh hàng hóa".
   Ưu tiên ẢNH ĐẠI DIỆN HÀNG HÓA (TheKhoHangHoa.AnhDaiDien) của mã hàng thuộc lệnh — HỢP HAI NGUỒN như
   utils/giaVonLenhSX.maHangCuaLenh (TheKhoHangHoa.DonHangID ∪ PhieuNhapKhoHang.DonHangID không hủy) — chưa có thì lùi về
   DonHangSanXuat.AnhSanPham. Tính lúc ĐỌC (subquery ở cột SELECT, KHÔNG nằm trong aggregate — Msg 130).
   bd = bí danh bảng DonHangSanXuat trong câu gọi. Cột trả tên `Anh`.
   v10.44: thêm bậc giữa — ảnh theo màu của lệnh (DonHangAnhMau, migration_v918) khi bảng ĐÃ có (cờ do
   utils/anhMauLenh.coBang() bật; chưa chạy v918 thì câu SQL y như cũ, không lỗi).
   ================================================================================================ */
let coAnhMau = false;
function datCoAnhMau(v) { coAnhMau = !!v; }
/* Phần BIỂU THỨC (không có `AS Anh`) — tách ra để dùng lại làm bậc LÙI của COT_ANH_MA_HANG bên dưới.
   Chuỗi sinh ra GIỮ NGUYÊN TỪNG KÝ TỰ so với trước v10.81 (bộ kiểm kiem_anh_mau_lenh khoá đúng chuỗi này). */
const BIEU_THUC_ANH_LENH = (bd) => `ISNULL((SELECT TOP 1 h.AnhDaiDien FROM TheKhoHangHoa h
               WHERE h.AnhDaiDien IS NOT NULL AND LTRIM(RTRIM(h.AnhDaiDien)) <> ''
                 AND (h.DonHangID = ${bd}.DonHangID
                      OR h.MaHangID IN (SELECT ct.MaHangID FROM PhieuNhapKhoHangChiTiet ct
                                        JOIN PhieuNhapKhoHang p ON p.PhieuNKID = ct.PhieuNKID AND p.TrangThai <> N'Đã hủy'
                                        WHERE p.DonHangID = ${bd}.DonHangID))
               ORDER BY h.MaHangID DESC), ${coAnhMau ? `ISNULL((SELECT TOP 1 am.LinkAnh FROM DonHangAnhMau am WHERE am.DonHangID = ${bd}.DonHangID ORDER BY am.ThuTu, am.ID), ${bd}.AnhSanPham)` : `${bd}.AnhSanPham`})`;
const COT_ANH_LENH = (bd) => `
      ${BIEU_THUC_ANH_LENH(bd)} AS Anh`;
/* ⚠️ ISNULL chỉ nhận HAI đối số — bậc giữa phải LỒNG ISNULL(…, AnhSanPham), không được liệt kê ba đối số (Msg 174, rà chéo 1/12). */

/* 🔴 v10.81 (Nguyen 8/12/2026: *"In tem nhãn: cột mã lệnh sx, mã hàng thêm ảnh"*) — ảnh của MỘT MÃ
   HÀNG trong Thẻ kho. Bậc 1 là ảnh của CHÍNH mã hàng đó; chưa có thì LÙI VỀ đúng thang ảnh của lệnh
   ở trên (dùng lại `BIEU_THUC_ANH_LENH`, không chép công thức — CLAUDE.md §0.2).
   `bdD` là bí danh DonHangSanXuat đã LEFT JOIN; mã hàng chưa gắn lệnh ⇒ mọi vế là NULL ⇒ trả NULL,
   không lỗi. */
const COT_ANH_MA_HANG = (bdH, bdD) => `
      ISNULL(NULLIF(LTRIM(RTRIM(${bdH}.AnhDaiDien)), N''), ${BIEU_THUC_ANH_LENH(bdD)}) AS Anh`;

module.exports = { COT_ANH_LENH, COT_ANH_MA_HANG, datCoAnhMau };
