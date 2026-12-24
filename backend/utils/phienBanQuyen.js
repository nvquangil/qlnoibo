/* ==================================================================================================
   utils/phienBanQuyen.js — "PHIÊN BẢN" CỦA BẢNG PHÂN QUYỀN   (v11.31, Nguyen 23/12/2026)

   Nguyen: *"đã phân quyền sao ko tạo được"* — Hoài (Kỹ thuật) vừa được cấp quyền vẫn bị 403, vì quyền
   được tính MỘT LẦN lúc đăng nhập rồi nằm trong session (middleware/auth.js). Trước đây người dùng phải
   đăng xuất / đăng nhập lại — chẳng ai biết điều đó, còn quản trị thì tin là "đã cấp rồi".

   Cách làm: một con số đổi mỗi khi quản trị LƯU bất kỳ thứ gì ở phân hệ Người dùng (routes/users.js
   bump sau mọi POST/PUT/DELETE thành công). requireAuth so số của session với số này — lệch thì nạp
   lại loadUserContext ĐÚNG MỘT LẦN cho người đó rồi đi tiếp. Request thường KHÔNG tốn thêm truy vấn.

   Sống trong RAM của tiến trình: ecosystem.config.js ghim qlnoibo = exec_mode 'fork', instances 1
   (cùng lý do với chatBus / zaloCaNhan). Chạy cluster là mỗi tiến trình một số — KHÔNG đổi exec_mode.
   pm2 restart ⇒ số mới + session (MemoryStore) mất sạch ⇒ ai cũng đăng nhập lại ⇒ không có phiên cũ sót.
   ================================================================================================== */
'use strict';
let phienBan = Date.now();
function get() { return phienBan; }
/* Luôn tăng chặt: hai lần lưu trong cùng một mili-giây vẫn ra hai số khác nhau. */
function bump() { phienBan = Math.max(Date.now(), phienBan + 1); return phienBan; }
module.exports = { get, bump };
