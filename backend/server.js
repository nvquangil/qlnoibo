require('dotenv').config();
const fs = require('fs');
const path = require('path');
const https = require('https');
const express = require('express');
const session = require('express-session');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const danhMucRoutes = require('./routes/danhmuc');
const qlsxRoutes = require('./routes/qlsx');
const khoVaiRoutes = require('./routes/khovai');
const khoHangRoutes = require('./routes/khohang');
const phuKienRoutes = require('./routes/phukien');
const banHangRoutes = require('./routes/banhang');   // v6.23: phiếu bán hàng (trừ tồn) + tồn khả dụng
const khuyenMaiRoutes = require('./routes/khuyenmai'); // v8.70: chương trình khuyến mãi (thay %CK Shop theo thời gian)
const nhapLaiRoutes = require('./routes/nhaplai');   // v6.66: phiếu nhập lại (hàng khách trả) - hoàn tồn + giảm công nợ
const dashboardRoutes = require('./routes/dashboard'); // v6.67: dashboard kinh doanh (trang chủ khi đăng nhập)
const doiSoatRoutes = require('./routes/doisoat');   // v6.74: đối soát ngân hàng (khớp chuyển khoản -> phiếu thu)
const nhapKhoRoutes = require('./routes/nhapkho');   // v6.78: phiếu nhập kho hàng hóa (NCC / sản xuất)
const congNoRoutes = require('./routes/congno');     // v6.23: phiếu thu/chi + công nợ KH/NCC + danh mục tài khoản
const hoaDonRoutes = require('./routes/hoadon');     // v8.36: hóa đơn điện tử - kết nối cổng Tổng cục thuế
const baoCaoRoutes = require('./routes/baocao');     // v6.26: báo cáo tồn kho / tài chính / kết quả kinh doanh
const dmsRoutes = require('./routes/dms');            // v7.23: đi tuyến thị trường (shop bán lẻ, ghé thăm GPS, doanh số NVKD)
const taiLieuKyThuatRoutes = require('./routes/tailieukythuat');
const temNhanRoutes = require('./routes/temnhan');    // v10.47: thiết kế & in tem nhãn (kiểu BarTender)
const bangKeRoutes = require('./routes/bangke');
const hrmRoutes = require('./routes/hrm');
const payrollRoutes = require('./routes/payroll');
const uploadRoutes = require('./routes/upload');
const anhRoutes = require('./routes/anh');   // v6.07: ảnh xem trước cỡ nhỏ (thumbnail) tạo theo yêu cầu
const notificationRoutes = require('./routes/notifications');
const publicRoutes = require('./routes/public');
const zaloRoutes = require('./routes/zalo');   // v9.30: webhook Zalo OA (tự xác thực chữ ký)
const saoLuuRoutes = require('./routes/saoluu');   // v9.37: sao lưu CSDL tự động
const hopDongRoutes = require('./routes/hopdong');   // v9.61: hợp đồng mua bán + ký điện tử (nội bộ)
const publicKyRoutes = require('./routes/publicKy'); // v9.61: cổng ký cho khách (token trong link, không đăng nhập)

const app = express();

/* v9.30: giữ lại THÂN YÊU CẦU THÔ cho webhook Zalo — chữ ký của Zalo ký trên chuỗi JSON NGUYÊN BẢN,
   mà express.json() parse xong là mất bản gốc (khoảng trắng, thứ tự khóa khác đi ⇒ ký lại không
   khớp). Chỉ giữ cho ĐÚNG đường dẫn webhook, không ôm thêm bộ nhớ cho mọi request khác. */
app.use(express.json({
  limit: '5mb',
  verify: (req, res, buf) => {
    if (req.originalUrl && req.originalUrl.indexOf('/api/zalo/webhook') === 0) req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true }));

/* v5.66.1: khi máy chủ nằm sau proxy/tunnel (Cloudflare Tunnel, nginx, IIS ARR...) thì bật
   TRUST_PROXY=1 trong .env để req.ip lấy đúng IP thật của khách (dùng cho log + chống dò mật khẩu)
   và để cookie "secure" nhận biết được kết nối HTTPS. KHÔNG bật khi nối thẳng — bật thừa sẽ cho
   phép kẻ tấn công giả IP bằng header X-Forwarded-For. */
if (process.env.TRUST_PROXY) {
  const tp = String(process.env.TRUST_PROXY).trim();
  /* Giá trị NÊN DÙNG khi chạy Cloudflare Tunnel: TRUST_PROXY=loopback
     -> chỉ tin header X-Forwarded-For khi request đến từ 127.0.0.1 (tức là do cloudflared chuyển
     tiếp). Truy cập THẲNG từ internet (NAT cổng) không đi qua loopback nên KHÔNG giả IP được —
     quan trọng vì bộ đếm chống dò mật khẩu tính theo IP. Đặt TRUST_PROXY=1 sẽ tin mọi nguồn. */
  app.set('trust proxy', /^\d+$/.test(tp) ? Number(tp) : tp);
}

/* ================================================================================================
   v5.68: TỰ ĐỘNG CHUYỂN http:// -> https://
   CHỈ chuyển khi CHẮC CHẮN địa chỉ đó có HTTPS, nếu không sẽ đẩy người dùng vào ngõ cụt:
     (a) Request đi qua Cloudflare/tunnel và báo `x-forwarded-proto: http`  -> chuyển
     (b) Tên miền nằm trong HTTPS_HOSTS khai ở .env                          -> chuyển
   Vào LAN bằng http://<tên máy>:3000 KHÔNG bị chuyển (máy đó không có chứng chỉ hợp lệ, chuyển là
   hỏng việc của cả xưởng). Chỉ chuyển GET/HEAD — chuyển hướng POST sẽ làm mất dữ liệu đang gửi.
   Dùng 302 (không phải 301) để sau này gỡ HTTPS thì trình duyệt không nhớ mãi.
   ================================================================================================ */
const HTTPS_HOSTS = String(process.env.HTTPS_HOSTS || '')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

app.use((req, res, next) => {
  if (req.secure) return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  /* v5.77: request ĐI QUA CLOUDFLARE (có header cf-ray) thì TUYỆT ĐỐI KHÔNG tự chuyển hướng ở đây.
     Cloudflare đã bọc HTTPS ở biên và có công tắc "Always Use HTTPS" lo việc này; nếu origin chạy
     sau chế độ SSL "Flexible" (Cloudflare -> origin bằng HTTP) mà ta lại trả 302 sang https thì
     trình duyệt quay lại Cloudflare -> Cloudflare gọi origin bằng http -> ta lại 302...
     => VÒNG LẶP CHUYỂN HƯỚNG VÔ HẠN (ERR_TOO_MANY_REDIRECTS). */
  if (req.headers['cf-ray']) return next();
  const xfp = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const host = String(req.hostname || '').toLowerCase();
  const nenChuyen = xfp === 'http' || (HTTPS_HOSTS.length > 0 && HTTPS_HOSTS.includes(host));
  if (!nenChuyen) return next();
  /* v5.71: HTTPS_REDIRECT_PORT — nếu HTTPS KHÔNG chạy ở cổng 443 (vd nội bộ dùng 3443) thì phải
     chuyển kèm cổng, không thì đẩy người dùng sang cổng 443 không có ai nghe. Để trống = 443. */
  const congHttps = String(process.env.HTTPS_REDIRECT_PORT || '').trim();
  const hostKhongCong = String(req.headers.host || host).replace(/:\d+$/, '');
  const dich = hostKhongCong + (congHttps && congHttps !== '443' ? ':' + congHttps : '');
  return res.redirect(302, 'https://' + dich + req.originalUrl);
});

/* v11.40 (bỏ OTP 30 ngày của Cloudflare Access): phiên đăng nhập DÀI (SESSION_MAX_AGE_DAYS, mặc định 365 ngày) và
   `rolling` — mỗi request gia hạn lại, người đang dùng không bao giờ bị văng. An toàn vì v11.31 đã nạp lại quyền /
   đá phiên ngay khi quản trị đổi quyền hoặc khoá tài khoản, và v11.40 khoá tài khoản khi dò mật khẩu.
   `secure: 'auto'` GIỮ NGUYÊN: qua Cloudflare (HTTPS, TRUST_PROXY=loopback) cookie tự có cờ Secure; trong LAN
   http://server:3000 vẫn đăng nhập được — đặt secure:true cứng là LAN không đăng nhập nổi.
   Phiên nằm trong RAM (MemoryStore): pm2 restart ⇒ đăng nhập lại một lần — chuyện cũ, không đổi ở bản này. */
const SESSION_NGAY = Math.max(1, parseInt(process.env.SESSION_MAX_AGE_DAYS, 10) || 365);
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-me',
  resave: false,
  saveUninitialized: false,
  rolling: true,       // v11.40: gia hạn cookie mỗi request
  cookie: {
    httpOnly: true,
    sameSite: 'lax',     // v5.66.1: không gửi cookie phiên khi bị trang khác nhúng/POST sang (chống CSRF cơ bản)
    secure: 'auto',      // tự bật cờ Secure khi truy cập qua HTTPS; qua HTTP thì như cũ
    maxAge: SESSION_NGAY * 24 * 60 * 60 * 1000   // v11.40: 8 giờ → SESSION_MAX_AGE_DAYS ngày (mặc định 365)
  }
}));

/* ================================================================================================
   v5.66: TÁCH CỔNG — CÔNG KHAI vs NỘI BỘ
     http://<tên máy>          (cổng 80)   -> CHỈ trang Catalogue cho khách
     http://<tên máy>:3000                 -> Phần mềm nội bộ (đăng nhập, mọi phân hệ)
   Cùng MỘT ứng dụng Express nghe trên 2 cổng (để dùng CHUNG 1 phiên đăng nhập; nếu tách 2 app thì
   cookie chung theo tên máy nhưng kho phiên khác nhau -> đá nhau, khách/nhân viên bị văng liên tục).
   Cửa chặn dưới đây nhìn vào CỔNG mà request đi vào (req.socket.localPort) để quyết định cho qua.
   AN TOÀN: cổng công khai KHÔNG phục vụ index.html/login.html và KHÔNG cho gọi bất kỳ /api/ nào
   ngoài /api/public/* — kể cả khi ai đó biết đường dẫn.
   ================================================================================================ */
const PORT = Number(process.env.PORT || 3000);                 // nội bộ
const PUBLIC_PORT = Number(process.env.PUBLIC_PORT || 80);     // công khai (0 = tắt hẳn)
const TACH_CONG = PUBLIC_PORT > 0 && PUBLIC_PORT !== PORT;     // 2 cổng trùng nhau -> không chặn gì

/* Đường dẫn tĩnh mà trang catalogue cần để hiển thị được.

   🔴 v8.80 — ĐỌC KỸ TRƯỚC KHI THÊM DÒNG VÀO DANH SÁCH NÀY
   Mọi thứ liệt kê ở đây tải được từ CỔNG 80 CÔNG KHAI, KHÔNG cần đăng nhập. `/uploads/` nằm trong
   danh sách vì catalogue cần ảnh sản phẩm — đó là chủ ý và không sao với ảnh vải / ảnh hàng hóa.
   NHƯNG nghĩa là: BẤT KỲ file nào đặt vào backend/uploads/ đều công khai ra internet cho ai biết
   (hoặc đoán được) tên file.
   Vì vậy hồ sơ nhân sự (ảnh chân dung, bản scan CCCD, hợp đồng lao động, quyết định lương, giấy tờ
   người phụ thuộc) KHÔNG được để trong uploads/ — nó nằm ở backend/uploads_hr/, không có
   express.static nào trỏ tới, chỉ đọc được qua route GET /api/hrm/file/:id có kiểm quyền HRM.
   ĐỪNG thêm '/uploads_hr/' vào hàm này. */
function duocPhepCongKhai(duong) {
  return duong === '/catalogue.html'
    || duong === '/js/catalogue.js'
    || duong === '/favicon.ico'
    || duong.startsWith('/api/public/')
    /* v9.30: Zalo gọi webhook từ internet, qua Cloudflare Tunnel vào ĐÚNG cổng công khai này.
       🔴 CHỈ đúng một đường dẫn `/api/zalo/webhook` — KHÔNG mở cả `/api/zalo/` vì `/api/zalo/trangthai`
       phải ở lại cổng nội bộ. Bản thân route webhook tự XÁC THỰC CHỮ KÝ của Zalo (routes/zalo.js),
       nên mở ở đây không có nghĩa là ai gọi cũng làm được gì. */
    || duong === '/api/zalo/webhook'
    /* v9.61: trang KÝ HỢP ĐỒNG cho khách (link gửi qua email/SMS) + API của nó. Mọi thứ đi qua token 32 byte
       trong link; routes/publicKy.js tự chặn (không token hợp lệ = không có gì). KHÔNG mở /api/hopdong/ (nội bộ). */
    || duong === '/ky.html'
    || duong === '/js/ky.js'
    || duong === '/js/kysoclient.js'
    || duong.startsWith('/tools/MoynKySo/')     // trang tải công cụ ký số USB token cho khách (frontend/tools/MoynKySo/)
    || duong.startsWith('/api/public/ky/')
    || duong.startsWith('/css/')
    || duong.startsWith('/icons/')
    || duong.startsWith('/uploads/')       // ảnh sản phẩm (ảnh gốc) — xem cảnh báo ở trên
    || duong.startsWith('/anh/')           // v6.07: ảnh xem trước cỡ nhỏ (routes/anh.js) — catalogue dùng
    || duong.startsWith('/.well-known/');  // để Let's Encrypt (win-acme) xác thực được qua cổng 80
}

app.use((req, res, next) => {
  if (!TACH_CONG) return next();
  const cong = req.socket && req.socket.localPort;
  if (Number(cong) !== PUBLIC_PORT) return next();             // đi vào cổng nội bộ -> qua bình thường
  if (req.path === '/' || req.path === '/index.html') return res.redirect('/catalogue.html');
  if (duocPhepCongKhai(req.path)) return next();
  if (req.path.startsWith('/api/')) {
    return res.status(403).json({ success: false, message: 'Địa chỉ này chỉ phục vụ trang catalogue công khai.' });
  }
  return res.redirect('/catalogue.html');
});

/* v6.07: ảnh trong /uploads có TÊN chứa mốc thời gian nên nội dung không bao giờ đổi -> cho trình duyệt
   nhớ đệm 1 NĂM (immutable). Trước đây không đặt maxAge nên mỗi lần mở trang, MỖI ảnh vẫn phải hỏi lại
   máy chủ (304) — vài chục ảnh là vài chục lượt chờ mạng, mở catalogue thấy ảnh hiện ra rất chậm.
   `dotfiles: 'deny'` để thư mục đệm .thumb không bị lộ qua /uploads/. */
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '365d', immutable: true, dotfiles: 'deny'
}));
// v6.07: /anh/<cạnh>/<tên file> — ảnh xem trước cỡ nhỏ, tạo theo yêu cầu + ghi đệm (xem routes/anh.js).
app.use('/anh', anhRoutes);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/danhmuc', danhMucRoutes);
app.use('/api/qlsx', qlsxRoutes);
app.use('/api/khovai', khoVaiRoutes);
app.use('/api/khohang', khoHangRoutes);
app.use('/api/phukien', phuKienRoutes);
app.use('/api/banhang', banHangRoutes);   // v6.23
app.use('/api/khuyenmai', khuyenMaiRoutes);   // v8.70
app.use('/api/nhaplai', nhapLaiRoutes);   // v6.66
app.use('/api/kygui', require('./routes/kygui'));   // v9.75: hàng ký gửi (xuất ký gửi / báo bán / trả về)
app.use('/api/dashboard', dashboardRoutes);   // v6.67
app.use('/api/doisoat', doiSoatRoutes);   // v6.74
app.use('/api/nhapkho', nhapKhoRoutes);   // v6.78
app.use('/api/congno', congNoRoutes);     // v6.23
app.use('/api/baocao', baoCaoRoutes);     // v6.26
app.use('/api/dms', dmsRoutes);           // v7.23
app.use('/api/tailieukythuat', taiLieuKyThuatRoutes);
app.use('/api/temnhan', temNhanRoutes);   // v10.47
app.use('/api/bangke', bangKeRoutes);
app.use('/api/hoadon', hoaDonRoutes);     // v8.36
app.use('/api/hrm', hrmRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/hopdong', hopDongRoutes);     // v9.61: nội bộ (requireAuth + HOPDONG)
app.use('/api/public/ky', publicKyRoutes);  // v9.61: khách ký qua link — gắn TRƯỚC /api/public để không bị router catalogue bắt nhầm
app.use('/api/public', publicRoutes);   // khong qua requireAuth - dung cho catalogue.html cong khai
/* v9.30: KHONG qua requireAuth — nguoi goi la ZALO, khong phai nhan vien. Thay vao do route tu
   XAC THUC CHU KY cua Zalo (routes/zalo.js). Chi /api/zalo/webhook duoc mo o cong cong khai. */
app.use('/api/zalo', zaloRoutes);
app.use('/api/saoluu', saoLuuRoutes);   // v9.37: sao lưu CSDL tự động + nút "Sao lưu ngay" (chỉ Admin)
/* v11.19: khoản vay ngân hàng — lịch trả lãi/gốc, giải ngân thẳng NCC (cặp thu–chi), trả nợ (phiếu chi).
   Quyền dùng LẠI module CONGNO (nơi phiếu thu/chi + sổ quỹ đang sống). Nạp lười + bọc try để thiếu
   file trên máy chủ chưa copy đủ thì chỉ mất một nhóm route, không sập cả tiến trình (§0.1-4). */
try {
  app.use('/api/khoanvay', require('./routes/khoanvay'));
} catch (e) {
  console.warn('Không nạp được routes/khoanvay.js:', e.message);
  app.use('/api/khoanvay', (req, res) => res.status(503).json({
    success: false, message: 'Máy chủ chưa có routes/khoanvay.js — copy lại bộ file v11.19 rồi pm2 restart qlnoibo.' }));
}
/* v11.32: Danh mục mã rập (tab trong QLSX). Cùng khuôn: nạp lười + bọc try (§0.1-4). */
try {
  app.use('/api/marap', require('./routes/marap'));
} catch (e) {
  console.warn('Không nạp được routes/marap.js:', e.message);
  app.use('/api/marap', (req, res) => res.status(503).json({
    success: false, message: 'Máy chủ chưa có routes/marap.js — copy lại bộ file v11.32 rồi pm2 restart qlnoibo.' }));
}
/* v11.34: Phân bổ khách VIP / thân thiết (tab trong Thẻ kho hàng hoá). Cùng khuôn: nạp lười + bọc try. */
try {
  app.use('/api/phanbovip', require('./routes/phanbovip'));
} catch (e) {
  console.warn('Không nạp được routes/phanbovip.js:', e.message);
  app.use('/api/phanbovip', (req, res) => res.status(503).json({
    success: false, message: 'Máy chủ chưa có routes/phanbovip.js — copy lại bộ file v11.34 rồi pm2 restart qlnoibo.' }));
}
/* v10.25: chat nội bộ thời gian thực (SSE, không cần thư viện ngoài). Tắt bằng CHAT_BAT=0 trong .env.
   `require` đặt NGAY ĐÂY chứ không gom lên đầu file: nếu file chat lỗi thì chỉ chat chết, phần mềm
   vẫn chạy — chat là tiện ích, không được phép kéo theo cả hệ thống. */
try {
  app.use('/api/chat', require('./routes/chat'));
} catch (e) {
  /* 🔴 v10.27 — KHÔNG im lặng. Bản v10.25 chỉ `console.error` rồi thôi: ai không mở `pm2 logs` thì
     chỉ thấy "Cannot GET /api/chat/unread" — một câu không nói được nguyên nhân (thiếu file? chưa
     restart? lỗi cú pháp?). Nay vẫn gắn /api/chat nhưng trả 503 KÈM LÝ DO THẬT, nên chỉ cần mở
     địa chỉ đó trên trình duyệt là biết phải làm gì. Chat vẫn tắt, phần mềm vẫn chạy như cũ. */
  const lyDo = (e && e.message) ? String(e.message) : 'không rõ';
  console.error('[chat] KHONG nap duoc routes/chat.js -> chat TAT, phan mem van chay:', lyDo);
  app.use('/api/chat', (req, res) => res.status(503).json({
    success: false,
    message: 'Chat chưa nạp được trên máy chủ: ' + lyDo
      + ' — kiểm tra đã copy ĐỦ backend\\routes\\chat.js VÀ backend\\utils\\chatBus.js chưa, rồi pm2 restart.'
  }));
}
/* v10.61: TRỢ LÝ AI RÀ SOÁT (Gemini + ChatGPT) — cùng khuôn với chat/zalocanhan: nạp tại chỗ, lỗi thì
   chỉ tab Rà soát AI chết và nói rõ lý do, phần mềm vẫn chạy. SDK @google/genai / openai được nạp
   LƯỜI bên trong utils/aiAudit/nhaCungCap.js nên chưa npm install cũng không làm hỏng dòng này. */
try {
  app.use('/api/ai-audit', require('./routes/aiaudit'));
} catch (e) {
  const lyDo = (e && e.message) ? String(e.message) : 'không rõ';
  console.error('[ai-audit] KHONG nap duoc routes/aiaudit.js -> tab Ra soat AI TAT, phan mem van chay:', lyDo);
  app.use('/api/ai-audit', (req, res) => res.status(503).json({
    success: false,
    message: 'Trợ lý AI chưa nạp được trên máy chủ: ' + lyDo
      + ' — kiểm tra đã copy ĐỦ backend\\routes\\aiaudit.js VÀ thư mục backend\\utils\\aiAudit\\ (5 file) chưa, rồi pm2 restart.'
  }));
}
/* v10.36: Zalo CÁ NHÂN của nhân viên sale (zca-js) — cùng khuôn với chat: nạp tại chỗ, lỗi thì chỉ
   màn Zalo chết và nói rõ lý do, phần mềm vẫn chạy. /api/zalocanhan ≠ /api/zalo (OA webhook ở trên). */
try {
  app.use('/api/zalocanhan', require('./routes/zalocanhan'));
} catch (e) {
  const lyDo = (e && e.message) ? String(e.message) : 'không rõ';
  console.error('[zalo-ca-nhan] KHONG nap duoc routes/zalocanhan.js -> man Zalo TAT, phan mem van chay:', lyDo);
  app.use('/api/zalocanhan', (req, res) => res.status(503).json({
    success: false,
    message: 'Zalo bán hàng chưa nạp được trên máy chủ: ' + lyDo
      + ' — kiểm tra đã copy ĐỦ backend\\routes\\zalocanhan.js VÀ backend\\utils\\zaloCaNhan.js chưa, rồi pm2 restart.'
  }));
}

/* v10.88: PCCC — giám sát cháy/khói qua camera (worker Python gọi webhook POST /api/pccc/alert bằng
   x-internal-key). Cùng khuôn fail-soft: nạp hỏng thì chỉ màn PCCC báo lý do, phần mềm vẫn chạy.
   ⚠️ Webhook đi qua cổng PORT (localhost). KHÔNG mở /api/pccc ra PUBLIC_PORT (danh sách cho phép ở
   trên không có nó — giữ nguyên như vậy). */
try {
  app.use('/api/pccc', require('./routes/pccc'));
} catch (e) {
  const lyDo = (e && e.message) ? String(e.message) : 'không rõ';
  console.error('[pccc] KHONG nap duoc routes/pccc.js -> man PCCC TAT, phan mem van chay:', lyDo);
  app.use('/api/pccc', (req, res) => res.status(503).json({
    success: false,
    message: 'PCCC chưa nạp được trên máy chủ: ' + lyDo
      + ' — kiểm tra đã copy ĐỦ backend\\routes\\pccc.js, backend\\utils\\pcccThongBao.js, backend\\utils\\pcccCauHinh.js chưa, rồi pm2 restart.'
  }));
}

/* v11.48: Kiểm vải bằng camera (Kho vải › Kiểm vải) — cùng khuôn fail-soft: thiếu file thì chỉ màn Kiểm vải báo, ERP vẫn chạy. */
try {
  app.use('/api/kiemvai', require('./routes/kiemvai'));
} catch (e) {
  const lyDo = (e && e.message) ? String(e.message) : 'không rõ';
  console.error('[kiemvai] KHONG nap duoc routes/kiemvai.js -> man Kiem vai TAT, phan mem van chay:', lyDo);
  app.use('/api/kiemvai', (req, res) => res.status(503).json({
    success: false,
    message: 'Kiểm vải chưa nạp được trên máy chủ: ' + lyDo + ' — kiểm tra đã copy ĐỦ backend\\routes\\kiemvai.js và backend\\utils\\kiemVai*.js chưa, rồi pm2 restart.'
  }));
}

// Phuc vu frontend tinh (single deployable app)
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

/* ================================================================================================
   v10.33 — BẢN DI ĐỘNG tại `/m` (Nguyen 27/11, kiểu m.facebook.com).

   `/m` và mọi đường dưới nó (`/m#KHOHANG/banhang`…) trả về `m.html` — CÙNG một máy chủ, CÙNG dữ
   liệu, CÙNG các API; chỉ khác phần vỏ hiển thị. Không cần tên miền, không cần DNS, không cần cổng
   riêng: ai gõ `https://<IP>:3443/m` là vào bản di động.
   🔴 Phải khai TRƯỚC `app.get('*')` ở dưới, nếu không câu bắt-tất-cả sẽ nuốt mất và trả index.html
   (luật route literal trước catch-all, cùng họ với v5.59).
   ================================================================================================ */
app.get(['/m', '/m/*'], (req, res) => res.sendFile(path.join(frontendDir, 'm.html')));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ success: false, message: 'Lỗi máy chủ: ' + (err && err.message ? err.message : 'không rõ') });
});

// v5.56 — CHỐNG SẬP SERVER VÌ 1 ROUTE LỖI.
// Express 4 không bắt lỗi của handler `async`; từ Node 15 trở đi, một Promise bị reject mà không ai bắt
// sẽ làm SẬP CẢ TIẾN TRÌNH (pm2 khởi động lại → mọi người đang dùng bị văng/đăng nhập lại). Đây chính là
// nguyên nhân gốc khiến bấm mở Bảng kê BTP "không có gì xảy ra": request chết theo tiến trình, không có
// phản hồi nào để frontend báo lỗi. Nay chỉ GHI LOG và giữ server sống; frontend có timeout 30s để báo.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection] Route async lỗi mà thiếu try/catch:', reason);
});

// PORT / PUBLIC_PORT đã khai báo ở phần "TÁCH CỔNG" phía trên.
const srvNoiBo = app.listen(PORT, () => console.log(`[Server] NỘI BỘ  : http://localhost:${PORT}  (đăng nhập, mọi phân hệ)`));
srvNoiBo.on('error', (e) => console.error(`[Server] KHÔNG mở được cổng nội bộ ${PORT}: ${e.message}`));

if (TACH_CONG) {
  const srvCongKhai = app.listen(PUBLIC_PORT, () =>
    console.log(`[Server] CÔNG KHAI: http://localhost:${PUBLIC_PORT}  -> chỉ trang Catalogue (gửi link này cho khách)`));
  // Cổng 80 hay bị IIS/Skype/World Wide Web Publishing Service chiếm. Nếu bận thì CHỈ cảnh báo,
  // KHÔNG để sập cả tiến trình (phần mềm nội bộ vẫn phải chạy).
  srvCongKhai.on('error', (e) => console.error(
    `[Server] KHÔNG mở được cổng công khai ${PUBLIC_PORT}: ${e.message}\n` +
    `         (cổng đang bị chương trình khác chiếm — xem: netstat -ano | findstr :${PUBLIC_PORT} ).\n` +
    `         Phần mềm nội bộ vẫn chạy bình thường ở cổng ${PORT}.`));
} else {
  console.log(`[Server] PUBLIC_PORT trùng PORT (hoặc = 0) -> KHÔNG tách cổng: cổng ${PORT} phục vụ cả nội bộ lẫn catalogue.`);
}

// v5.3 (muc 3): bat THEM 1 cong HTTPS song song (khong thay the HTTP) neu .env co khai bao duong dan
// chung chi (SSL_CERT_PATH/SSL_KEY_PATH) - dung de camera (quet QR) hoat dong duoc tren MOI may trong
// mang LAN, vi trinh duyet chi cho truy cap camera qua "secure context" (HTTPS, hoac rieng may chu qua
// localhost). Xem HUONG_DAN_CAI_DAT.md muc "Bat HTTPS bang mkcert" de tao chung chi + cai dat len tung
// thiet bi. Neu khong khai bao gi trong .env, phan nay tu bo qua - server chay HTTP nhu truoc, khong
// anh huong ai chua can dung tinh nang nay.
const SSL_CERT_PATH = process.env.SSL_CERT_PATH;
const SSL_KEY_PATH = process.env.SSL_KEY_PATH;
/* v5.72: NHẬN CẢ FILE .pfx (Windows). Chứng chỉ tự ký tạo bằng PowerShell (New-SelfSignedCertificate
   + Export-PfxCertificate) ra đúng định dạng .pfx — khai SSL_PFX_PATH là chạy, KHÔNG cần openssl,
   không cần tên miền, không cần internet. Dùng cho mục đích duy nhất: máy tính bảng trong mạng LAN
   quét QR bằng camera (trình duyệt chỉ mở camera trên HTTPS). */
const SSL_PFX_PATH = process.env.SSL_PFX_PATH;
const SSL_PFX_PASS = process.env.SSL_PFX_PASS || '';
const HTTPS_PORT = process.env.HTTPS_PORT || 3443;

let httpsOptions = null;
try {
  if (SSL_PFX_PATH) {
    console.log(`[Server] HTTPS: đang đọc chứng chỉ .pfx  ${SSL_PFX_PATH}`);
    httpsOptions = { pfx: fs.readFileSync(SSL_PFX_PATH), passphrase: SSL_PFX_PASS };
  } else if (SSL_CERT_PATH && SSL_KEY_PATH) {
    console.log(`[Server] HTTPS: đang đọc chứng chỉ PEM  ${SSL_CERT_PATH}`);
    httpsOptions = { cert: fs.readFileSync(SSL_CERT_PATH), key: fs.readFileSync(SSL_KEY_PATH) };
  }
} catch (err) {
  console.error(`[Server] KHÔNG đọc được file chứng chỉ: ${err.message}\n` +
    `         Kiểm tra lại đường dẫn trong .env (SSL_PFX_PATH / SSL_CERT_PATH + SSL_KEY_PATH) và quyền đọc file.`);
}

if (httpsOptions) {
  /* v5.72.1: BỌC try/catch quanh createServer — mật khẩu .pfx SAI làm hàm này NÉM LỖI NGAY, không
     bắt thì sập cả tiến trình và pm2 restart vòng lặp (phần mềm nội bộ chết theo). */
  try {
    const srvHttps = https.createServer(httpsOptions, app);
    srvHttps.on('error', (e) => console.error(
      `[Server] KHÔNG mở được cổng HTTPS ${HTTPS_PORT}: ${e.message}\n` +
      `         (cổng bị chiếm — xem: netstat -ano | findstr :${HTTPS_PORT} ). Phần mềm vẫn chạy HTTP bình thường.`));
    srvHttps.listen(HTTPS_PORT, '0.0.0.0', () => {
      console.log(`[Server] HTTPS  : https://localhost:${HTTPS_PORT}  (máy tính bảng/điện thoại trong LAN quét QR bằng camera)`);
    });
  } catch (err) {
    console.error(`[Server] KHÔNG bật được HTTPS: ${err.message}\n` +
      `         Thường là SAI MẬT KHẨU file .pfx (SSL_PFX_PASS) hoặc file .pfx bị lỗi. Phần mềm vẫn chạy HTTP bình thường.`);
  }
} else {
  console.log('[Server] Chưa cấu hình chứng chỉ trong .env (SSL_PFX_PATH hoặc SSL_CERT_PATH+SSL_KEY_PATH) - chỉ chạy HTTP. Camera quét QR sẽ KHÔNG dùng được trên máy khác trong LAN.');
}

// Bat canh bao tre han tu dong (chay ngam trong tien trinh nay). Neu khong muon, comment dong duoi.
try { require('./utils/checkOverdue').schedule(); } catch (e) { console.warn('Không bật được lịch cảnh báo:', e.message); }
// v9.62: nhắc hạn ký hợp đồng + đánh dấu hết hạn (giờ chạy ở Hợp đồng mua bán → Cấu hình ký; lỗi chỉ ghi log).
try { require('./utils/nhacHanKy').schedule(); } catch (e) { console.warn('Không bật được lịch nhắc hạn ký hợp đồng:', e.message); }
/* v11.19: nhắc kỳ trả lãi / gốc khoản vay — cùng khuôn nhacHanKy (node-cron + bảng ThongBao). Thiếu file
   hay thiếu bảng thì chỉ mất nhắc, không sập tiến trình. */
try { require('./utils/nhacKhoanVay').schedule(); } catch (e) { console.warn('Không bật được lịch nhắc khoản vay:', e.message); }
/* v11.24: đồng bộ trạng thái mọi khoản vay MỘT lượt sau khi CSDL lên — khoản đã trả hết từ trước bản này
   tự sang "Đã tất toán", không bắt người dùng gỡ/ghi lại phiếu. Idempotent; lỗi chỉ ghi log. */
setTimeout(async () => {
  try { const kq = await require('./routes/khoanvay').dongBoTrangThaiTatCa(await require('./db').getPool());
    if (kq.doi || kq.loi) console.log('[khoanvay] đồng bộ trạng thái:', JSON.stringify(kq)); }
  catch (e) { console.warn('[khoanvay] đồng bộ trạng thái lỗi:', e.message); }
}, 35 * 1000).unref();

/* ================================================================================================
   v9.37 — LỊCH SAO LƯU CSDL.
   Nguyen 2026-11-10: *"không quan tâm SQL, tự cấu hình backup trên phần mềm và có nút backup"*.
   Lịch nằm Ở ĐÂY chứ không ở SQL Server Agent — xem khối ghi chú đầu utils/saoLuuCSDL.js.

   🔴 try/catch TOÀN BỘ: một lần sao lưu hỏng TUYỆT ĐỐI không được làm sập phần mềm của cả xưởng.
   `chayMotLan()` tự nó đã không bao giờ ném, nhưng bọc thêm một lớp vì đây là mã chạy nền.
   ================================================================================================ */
try { require('./utils/lichSaoLuu').khoiDong(); }
catch (e) { console.error('[saoluu] KHÔNG bật được lịch sao lưu: ' + (e && e.message)); }
/* v9.49: lịch kéo chấm công tự động — cùng khuôn, cùng mức an toàn (không bao giờ chặn khởi động). */
try { require('./utils/lichChamCong').khoiDong(); }
catch (e) { console.error('[chamcong-tudong] KHÔNG bật được lịch: ' + (e && e.message)); }
/* v10.36: nối lại Zalo cá nhân của các sale sau khi pm2 restart — KHÔNG cần quét QR lại (cookie đã
   mã hoá trong UserZaloSessions). Chờ 5 giây cho CSDL/cổng ổn định rồi mới nối, từng người cách
   nhau 3 giây. khoiPhuc() tự nuốt mọi lỗi; bọc thêm một lớp vì là mã chạy nền. */
try {
  const tZalo = setTimeout(() => { try { require('./utils/zaloCaNhan').khoiPhuc(); } catch (e) { console.error('[zalo-ca-nhan] khoiPhuc: ' + (e && e.message)); } }, 5000);
  if (tZalo.unref) tZalo.unref();
} catch (e) { console.error('[zalo-ca-nhan] KHÔNG hẹn được khôi phục: ' + (e && e.message)); }

/* 🔴 v10.90 — PCCC: vòng giám sát cháy chạy NGAY TRONG tiến trình này (luồng phụ worker_threads),
   KHÔNG còn tiến trình Python riêng (Nguyen 13/12: *"không phải chạy thêm dịch vụ nữa"*).
   Chờ 8 giây cho CSDL + Zalo ổn định rồi mới bật. Thiếu onnxruntime-node / thiếu model thì
   `batDau()` KHÔNG ném lỗi — nó ghi lý do và tự thử lại mỗi 30 giây, màn PCCC hiện đúng dòng đó. */
try {
  const tPccc = setTimeout(() => {
    try { require('./utils/pcccGiamSat').batDau(); }
    catch (e) { console.error('[pccc] batDau: ' + (e && e.message)); }
  }, 8000);
  if (tPccc.unref) tPccc.unref();
} catch (e) { console.error('[pccc] KHÔNG hẹn được khởi động giám sát: ' + (e && e.message)); }
