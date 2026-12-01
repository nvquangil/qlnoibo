/* File này ĐÃ ĐỔI TÊN thành `chan_doan_https_3443.js`.
   Lý do: tên bắt đầu bằng `kiem_` khiến `kiem_tat_ca.js` TỰ CHẠY nó mỗi lần deploy — trong khi đây
   là công cụ chẩn đoán cầm tay (mở cổng, dò mạng), không phải phép kiểm.
   ⇒ XÓA file này đi; dùng:  node utils\chan_doan_https_3443.js
   (Giữ lại một file rỗng kiểu này để bộ chạy không báo lỗi trước khi anh kịp xóa.) */
'use strict';
console.log('  (bo qua) Da doi ten thanh chan_doan_https_3443.js — xoa file kiem_https_3443.js nay di.');
process.exit(0);
