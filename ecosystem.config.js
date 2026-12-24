/* ================================================================================================
   ecosystem.config.js  (QLNoiBo v10.88)  —  PM2 chạy song song Node + worker AI PCCC trên Windows 10

   Chạy:   cd D:\QLSX  &&  pm2 start ecosystem.config.js  &&  pm2 save
   Xem:    pm2 ls · pm2 logs pccc-worker · pm2 restart qlnoibo

   ⚠️ TRƯỚC ĐÂY chưa có file này — máy chủ đang chạy `pm2 start backend/server.js --name <tên cũ>`.
   Lần đầu dùng file này: `pm2 delete <tên cũ>` trước, kẻo chạy HAI bản Node cùng cổng.

   🔴 `qlnoibo` PHẢI là exec_mode 'fork', instances 1: chat SSE (chatBus), phiên Zalo cá nhân và
   hàng đợi giá vốn sống trong RAM của ĐÚNG MỘT tiến trình — cluster là vỡ (chatBus.js:26,
   zaloCaNhan.js:40).

   🔴 v10.90 — CHỈ CÒN MỘT APP. Nguyen 13/12: *"đổi từ worker sang pm2 để không phải chạy thêm dịch
   vụ nữa"*. Giám sát cháy PCCC nay chạy trong CHÍNH tiến trình này, ở một **luồng phụ**
   (`worker_threads`, xem utils/pcccGiamSat.js) — không còn app `pccc-worker` chạy Python.
   Nếu anh đã từng `pm2 start` bản cũ có 2 app: `pm2 delete pccc-worker` một lần cho sạch.

   max_memory_restart nâng lên 2500M: ONNX Runtime giữ model + bộ đệm ảnh trong cùng tiến trình.
   ================================================================================================ */
const path = require('path');
const goc = __dirname;

module.exports = {
  apps: [
    {
      name: 'qlnoibo',
      cwd: path.join(goc, 'backend'),
      script: 'server.js',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '2500M',
      /* Luồng phụ cần vài giây để dừng YOLO đang chạy dở — đừng chém ngay. */
      kill_timeout: 8000,
      env: { NODE_ENV: 'production' },
      out_file: path.join(goc, 'logs', 'qlnoibo.out.log'),
      error_file: path.join(goc, 'logs', 'qlnoibo.err.log'),
      merge_logs: true,
      time: true
    }
  ]
};
