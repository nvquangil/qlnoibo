/* ================================================================================================
   boPhanMay.js — v10.49. MỘT luật duy nhất cho câu hỏi "người này có thuộc BỘ PHẬN MAY không?"

   Nguyen 3/12/2026: *"Công đoạn may của tôi hiện tại tất cả các user đều có, tôi yêu cầu ban đầu là
   chỉ user thuộc bộ phận may mặc định có, các user bộ phận khác không có."*

   🔴 VÌ SAO TÁCH RA FILE RIÊNG: trước v10.49 trong repo có HAI luật khác nhau cho cùng một câu hỏi —
     · `routes/qlsx.js` (v9.93): khớp theo TỪ, giữ dấu ⇒ "Tổ may", "May 1" đều tính.
     · `routes/payroll.js` (v9.60): `=== 'may'` BẰNG NHAU TUYỆT ĐỐI ⇒ "Tổ may" KHÔNG tính.
   Hậu quả: cùng một thợ, màn Công đoạn may cho tự ghi nhưng màn Lương khoán may lại ẩn mục đi (hoặc
   ngược lại) — không ai hiểu vì sao. Nay cả ba nơi (qlsx, payroll, loadUserContext) gọi chung file này.

   ⚠️ GIỮ DẤU, tuyệt đối KHÔNG bỏ dấu trước khi so: bỏ dấu thì "Máy" (tổ cơ khí / bảo trì máy) thành
   "may" và cả tổ cơ khí lọt vào lương khoán may.

   🔴 BỘ PHẬN LẤY TỪ HỒ SƠ NHÂN VIÊN (`NhanVien.BoPhanID`), KHÔNG phải `Users.BoPhanID`. Hai cột khác
   nhau: `Users.BoPhanID` là bộ phận khai trên tài khoản (thường để phân quyền), `NhanVien.BoPhanID`
   mới là bộ phận thật trong hồ sơ nhân sự. Lấy nhầm là thợ may bị khoá đường tự ghi.
   ================================================================================================ */
'use strict';
const { sql } = require('../db');

const BO_PHAN_MAY = 'May';

/* Khớp theo TỪ: tách tên bộ phận thành từ, có một từ đúng là "may" thì tính.
   "May" ✓ · "Tổ may" ✓ · "May 1" ✓ · "Máy" ✗ · "Cơ khí" ✗ */
function laTenBoPhanMay(ten) {
  return String(ten || '').split(/[^\p{L}\p{N}]+/u).some(t => t.toLowerCase() === BO_PHAN_MAY.toLowerCase());
}

/* Bộ phận (theo hồ sơ nhân viên) của một NhanVienID.
   Trả { hoTen, tenBoPhan, laBoPhanMay }. Không có nhân viên ⇒ laBoPhanMay = false. */
async function boPhanCuaNhanVien(pool, nhanVienId) {
  const id = parseInt(nhanVienId, 10);
  if (!(id > 0)) return { hoTen: '', tenBoPhan: '', laBoPhanMay: false };
  const r = (await pool.request().input('nv', sql.Int, id).query(`
    SELECT nv.HoTen, ISNULL(bp.TenBoPhan, N'') AS TenBoPhan
      FROM NhanVien nv LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
     WHERE nv.NhanVienID = @nv`)).recordset[0] || {};
  return {
    hoTen: r.HoTen || '',
    tenBoPhan: r.TenBoPhan || '',
    laBoPhanMay: laTenBoPhanMay(r.TenBoPhan)
  };
}

/* Câu giải thích ĐI THẲNG LÊN MÀN HÌNH khi không phải bộ phận May.
   Ẩn mục đi mà không nói lý do chính là lỗi đã mắc ở v9.90: thợ may mở ra thấy trống, không biết là
   thiếu liên kết, sai bộ phận, hay file chưa copy. */
function lyDoKhongPhaiMay(bp) {
  const b = bp || {};
  if (b.laBoPhanMay) return '';
  return String(b.tenBoPhan || '').trim()
    ? `Hồ sơ nhân viên của bạn (${b.hoTen || ''}) đang thuộc bộ phận "${b.tenBoPhan}" — chỉ bộ phận có chữ "${BO_PHAN_MAY}" mới tự ghi công đoạn may. Nhờ quản trị sửa bộ phận ở Nhân sự.`
    : `Hồ sơ nhân viên của bạn (${b.hoTen || ''}) CHƯA KHAI BỘ PHẬN. Nhờ quản trị vào Nhân sự → sửa nhân viên → chọn bộ phận "${BO_PHAN_MAY}".`;
}

module.exports = { BO_PHAN_MAY, laTenBoPhanMay, boPhanCuaNhanVien, lyDoKhongPhaiMay };
