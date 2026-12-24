/* ================================================================================================
   loiGhiDia.js — v10.58. DỊCH LỖI GHI ĐĨA CỦA HỆ ĐIỀU HÀNH SANG TIẾNG NGƯỜI.

   Nguyen 5/12/2026 gặp thật khi dán ảnh vào phần mềm:
       "Không lưu được ảnh: ENOSPC: no space left on device, write"

   Câu đó đúng về kỹ thuật nhưng vô dụng với người dùng: việc phải làm (dọn ổ đĩa máy chủ) không
   nằm trong phần mềm, và không ai đoán được "ENOSPC" nghĩa là gì.

   🔴 ĐỂ RIÊNG MỘT FILE vì lỗi ghi đĩa KHÔNG chỉ xảy ra ở màn tải ảnh: Zalo tải ảnh khách gửi về
   máy chủ, sao lưu CSDL, xuất Excel, in PDF… đều ghi file. Chép câu chữ sang từng nơi là mỗi nơi
   một thông báo khác nhau, sửa một chỗ quên chỗ kia (luật dự án: cái nào có rồi thì dùng chung).

   DÙNG:
     const { dichLoiGhiDia } = require('../utils/loiGhiDia');
     catch (e) { return res.status(500).json({ success: false, message: dichLoiGhiDia(e, 'Không lưu được ảnh') }); }

   `dichLoiGhiDia(err, moTa)` trả về CHUỖI đã sẵn sàng hiện cho người dùng:
     · nhận ra mã lỗi hệ điều hành  ⇒ câu tiếng Việt + việc phải làm
     · không nhận ra               ⇒ `moTa + ': ' + err.message` (y như cũ, không nuốt thông tin)
   ================================================================================================ */
'use strict';

/* Mã lỗi của Node/libuv. Chỉ liệt kê những mã THẬT SỰ gặp khi ghi file trên máy chủ Windows của
   công ty — thêm mã lạ chỉ làm bảng dài ra mà không ai đọc. */
const BANG = {
  ENOSPC: 'Ổ đĩa máy chủ đã ĐẦY — không còn chỗ để lưu file.',
  EDQUOT: 'Tài khoản trên máy chủ đã hết hạn mức đĩa (disk quota).',
  EROFS: 'Ổ đĩa máy chủ đang ở chế độ CHỈ ĐỌC — không ghi được file.',
  EACCES: 'Máy chủ không có quyền ghi vào thư mục lưu file.',
  EPERM: 'Máy chủ không có quyền ghi vào thư mục lưu file.',
  EMFILE: 'Máy chủ đang mở quá nhiều file cùng lúc.',
  ENOENT: 'Không thấy thư mục lưu file trên máy chủ.'
};

/* Việc phải làm, nói ĐÚNG ba nơi phình to của phần mềm này — người quản trị khỏi phải đi mò.
   (Giữ đồng bộ với mục "Ổ đĩa máy chủ" trong CLAUDE.md ở thư mục dự án.) */
const VIEC_PHAI_LAM = 'Người quản trị cần dọn ổ đĩa máy chủ. Ba nơi phình to nhất: '
  + '(1) thư mục ảnh backend\\uploads — ảnh sản phẩm, ảnh theo màu, ảnh khách gửi qua Zalo; '
  + '(2) các bản sao lưu .bak của CSDL; '
  + '(3) log của pm2. Dọn xong thử lại, không cần restart.';

function maLoi(err) {
  if (!err) return '';
  const m = String(err.code || '').toUpperCase();
  if (m) return m;
  /* Một số tầng (sharp, multer, thư viện ngoài) nuốt mất `err.code` và chỉ còn chuỗi — dò trong
     lời nhắn để không bỏ sót đúng cái lỗi hay gặp nhất. */
  const s = String(err.message || '');
  const tim = Object.keys(BANG).find(k => s.indexOf(k) === 0 || s.indexOf(' ' + k + ':') >= 0 || s.indexOf(k + ':') === 0);
  return tim || '';
}

function dichLoiGhiDia(err, moTa) {
  const mo = String(moTa || 'Không ghi được file');
  const ma = maLoi(err);
  if (!ma || !BANG[ma]) return mo + ': ' + String((err && err.message) || err || 'lỗi không rõ');
  /* Hết chỗ / hết hạn mức là việc của người quản trị ⇒ kèm luôn việc phải làm. Các mã còn lại là
     lỗi cấu hình, nói tên mã để người quản trị tra tiếp là đủ. */
  const them = (ma === 'ENOSPC' || ma === 'EDQUOT') ? ' ' + VIEC_PHAI_LAM : '';
  return mo + ': ' + BANG[ma] + them + ' (mã lỗi ' + ma + ')';
}

/* Có phải lỗi "hết chỗ" không — nơi gọi cần biết để ghi log ở mức nghiêm trọng hơn, hoặc để
   KHÔNG thử ghi lại lần hai (thử lại cũng hỏng, chỉ tốn thời gian của người dùng). */
function laHetCho(err) {
  const ma = maLoi(err);
  return ma === 'ENOSPC' || ma === 'EDQUOT';
}

module.exports = { dichLoiGhiDia, laHetCho, VIEC_PHAI_LAM };
