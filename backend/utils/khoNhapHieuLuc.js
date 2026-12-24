/* ================================================================================================
   khoNhapHieuLuc.js  (v10.86a)  —  TẬP BẢN GHI "HIỆU LỰC" CỦA CÔNG ĐOẠN KHO NHẬP

   VÌ SAO CÓ FILE NÀY: luật "đợt nhập kho nào được tính" là một luật **khó và dễ viết sai**:

       cộng dồn MỌI đợt đã đánh cờ `CongDonKN = 1`
       + CỘNG THÊM đúng MỘT đợt CŨ (CongDonKN NULL) mới nhất làm điểm bắt đầu   (v7.56)

   Trước v10.86a nó nằm ở HAI nơi viết tay: `effectiveTienDoIds()` (nhánh cộng dồn) và `cteKN` bên
   trong `slKhoNhapTheoDon()` — cả hai trong `routes/qlsx.js`, kèm ghi chú "hai nơi phải cùng một
   luật, nếu không danh sách lệnh SX và form nhập liệu sẽ ra hai con số khác nhau".

   v10.86a cần nơi THỨ BA đọc đúng con số đó: **tiền gia công của lệnh giao gia công trọn gói tính
   theo SL nhập kho** (`utils/luongGiaCongInThe.js`). Ba bản chép tay cho một luật, mà bản thứ ba
   lại là TIỀN — nên tách câu CTE ra đây, ai cần thì gọi (CLAUDE.md §0.2).

   🔴 Câu CTE dưới đây là **bản chép nguyên văn** của `cteKN` cũ trong `slKhoNhapTheoDon()`. Đổi nó
   là đổi con số trên danh sách lệnh SX, form Ghi tiến độ Kho nhập VÀ tiền gia công — cùng lúc.
   ================================================================================================ */

/* StageID của công đoạn Kho nhập, tra theo MÃ ổn định (đổi tên hiển thị không ảnh hưởng). */
async function stageKhoNhap(pool) {
  const r = await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan = N'KN'");
  return r.recordset.length ? r.recordset[0].StageID : null;
}

/* Có cột TienDoSanXuat.CongDonKN chưa (migration_v692). Chưa có ⇒ lùi về quy tắc CŨ. */
async function coCotCongDonKN(pool) {
  const r = await pool.request().query("SELECT COL_LENGTH('TienDoSanXuat', 'CongDonKN') AS c");
  return (r.recordset[0] || {}).c != null;
}

/* Trả về phần thân CTE (chưa có chữ WITH), đặt tên bảng là `knTd(DonHangID, TienDoID)`.
   Câu dùng tham số `@kn` = StageID của Kho nhập — nơi gọi phải `.input('kn', sql.Int, …)`. */
function cteHieuLuc(coCongDon) {
  return coCongDon
    ? `knTd AS (
         SELECT t.DonHangID, t.TienDoID
         FROM TienDoSanXuat t
         WHERE t.StageID = @kn
           AND (ISNULL(t.CongDonKN, 0) = 1
                OR t.TienDoID = (SELECT MAX(t2.TienDoID) FROM TienDoSanXuat t2
                                  WHERE t2.DonHangID = t.DonHangID AND t2.StageID = @kn
                                    AND t2.CongDonKN IS NULL))
       )`
    : `knMax AS (
         SELECT DonHangID, MAX(TienDoID) AS MaxID FROM TienDoSanXuat
         WHERE StageID = @kn GROUP BY DonHangID
       ),
       knTd AS (
         SELECT t.DonHangID, t.TienDoID
         FROM TienDoSanXuat t
         JOIN knMax ON knMax.DonHangID = t.DonHangID
         JOIN TienDoSanXuat tm ON tm.TienDoID = knMax.MaxID
         WHERE t.StageID = @kn
           AND (t.TienDoID = ISNULL(tm.NhomTienDoID, tm.TienDoID)
                OR t.NhomTienDoID = ISNULL(tm.NhomTienDoID, tm.TienDoID))
       )`;
}

/* CTE tổng hợp theo lệnh: tổng CÁI đã nhập kho + ngày nhập kho CUỐI CÙNG.
   Tên bảng `knTong(DonHangID, SLNhapKho, NgayNhapCuoi)`. Dùng chung `knTd` ở trên.

   🔴 `SUM(m.SoLuongLuyKe)` — CỘNG THÔ, không lọc `DonViDaChon`, y hệt `slKhoNhapTheoDon()` và
   `getStageActualQty()`. Ở công đoạn KN, `SoLuongLuyKe` đã là TỔNG CÁI (quy đổi sẵn lúc ghi:
   Ri × hệ số + lẻ) — KHÔNG nhân hệ số thêm lần nào nữa (bài học v8.52/v8.53).

   `LEFT JOIN` chứ không `JOIN`: đợt nhập kho không có dòng màu nào (lệnh kết thúc bằng ô "Đã hoàn
   thành") vẫn phải cho ra NgayNhapCuoi, nếu không lệnh đó biến mất khỏi tiền gia công. */
const CTE_TONG = `
       knTong AS (
         SELECT k.DonHangID,
                SUM(ISNULL(m.SoLuongLuyKe, 0)) AS SLNhapKho,
                MAX(t.NgayGhiNhan)             AS NgayNhapCuoi
         FROM knTd k
         JOIN TienDoSanXuat t      ON t.TienDoID = k.TienDoID
         LEFT JOIN TienDoChiTietMau m ON m.TienDoID = k.TienDoID
         GROUP BY k.DonHangID
       )`;

module.exports = { stageKhoNhap, coCotCongDonKN, cteHieuLuc, CTE_TONG };
