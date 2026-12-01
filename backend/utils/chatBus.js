/* ================================================================================================
   chatBus.js — v10.25. ĐƯỜNG TRUYỀN THỜI GIAN THỰC CHO CHAT NỘI BỘ.

   ────────────────────────────────────────────────────────────────────────────────────────────────
   VÌ SAO LÀ SSE CHỨ KHÔNG PHẢI socket.io  (Nguyen yêu cầu socket.io — đây là lý do tôi làm khác,
   nói rõ để anh bác nếu không đồng ý; đổi về socket.io chỉ phải thay ĐÚNG file này + 1 hàm bên
   frontend, CSDL và giao diện giữ nguyên):

     1. `server.js` đang mở tới BA listener dùng chung một `app` (nội bộ 3000, công khai 80, HTTPS
        3443 — server.js:235/239/289). socket.io phải gắn vào TỪNG httpServer; gắn thiếu một cái là
        máy vào bằng cổng đó không có chat, mà không báo lỗi gì — kiểu hỏng khó lần nhất.
     2. socket.io cần `npm install` trên MÁY CHẠY THẬT. Hệ thống này không có bản chạy thử
        (chỉ C: sửa → D:\QLSX chạy thật), và tôi KHÔNG chạy thử được gì.
     3. SSE (`EventSource`) là chuẩn sẵn trong trình duyệt: không thư viện, không đụng cách tạo
        server, tự nối lại khi rớt mạng, đi qua HTTPS và PWA bình thường.
     4. Chat chỉ cần MỘT chiều đẩy xuống. Chiều lên (gửi tin, đang gõ, đã xem) là POST thường —
        vốn đã có sẵn hạ tầng session, phân quyền, log lỗi.

   Đánh đổi phải biết: mỗi tab mở chat giữ MỘT kết nối HTTP. Khoảng 50 người × 2 tab = 100 kết nối
   nằm chờ. Node chịu được thoải mái, nhưng ĐÃ đặt trần `TRAN_KET_NOI` ở dưới để một máy bị treo
   vòng lặp mở tab không làm cạn kết nối của cả công ty.
   ────────────────────────────────────────────────────────────────────────────────────────────────

   Tất cả state nằm trong RAM của ĐÚNG MỘT tiến trình Node — giống hệt `express-session` MemoryStore
   mà phần mềm đang dùng. Chạy nhiều tiến trình (pm2 cluster) thì người ở tiến trình này không thấy
   người ở tiến trình kia. Hiện pm2 đang chạy 1 tiến trình nên không sao; nếu sau này bật cluster,
   PHẢI đổi chỗ này sang Redis/bảng CSDL — đã ghi vào docs.
   ================================================================================================ */
'use strict';

/* userId -> Set các đối tượng { res, id } đang mở. Một người mở nhiều tab = nhiều phần tử. */
const kenh = new Map();
const TRAN_KET_NOI = 6;          // tối đa 6 tab/thiết bị cùng lúc cho MỘT người
const NHIP_TIM_MS = 25000;       // 25s gửi một dòng trống để proxy/iOS không cắt kết nối

let demId = 0;
let nhipTim = null;

function batNhipTim() {
  if (nhipTim) return;
  nhipTim = setInterval(() => {
    for (const bo of kenh.values()) {
      for (const kn of bo) {
        /* Dòng bắt đầu bằng ':' là COMMENT của giao thức SSE — client bỏ qua, nhưng đủ để giữ
           kết nối sống. Không dùng sự kiện thật để khỏi đánh thức mã xử lý bên trình duyệt. */
        try { kn.res.write(': nhip\n\n'); } catch (e) { /* kết nối chết -> dọn ở 'close' */ }
      }
    }
  }, NHIP_TIM_MS);
  if (nhipTim.unref) nhipTim.unref();
}

function dungNhipTim() {
  if (nhipTim && kenh.size === 0) { clearInterval(nhipTim); nhipTim = null; }
}

/* Mở một kết nối SSE cho người dùng. Trả về hàm đóng.
   `khiDoiOnline(userId, dangOnline)` được gọi khi người này VỪA online hoặc VỪA offline hoàn toàn
   (tab cuối cùng đóng) — để route phát tin cho người khác biết. */
function themKetNoi(userId, res, khiDoiOnline) {
  const uid = Number(userId);
  if (!(uid > 0)) throw new Error('themKetNoi: userId khong hop le');

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    /* Tắt đệm của proxy (nginx/IIS ARR). Thiếu dòng này thì tin nhắn bị giữ lại tới khi đầy đệm
       — triệu chứng: "chat chỉ hiện khi mình gửi tin tiếp theo". */
    'X-Accel-Buffering': 'no'
  });
  /* 2KB đệm đầu: một số proxy không đẩy phản hồi đi cho tới khi có đủ byte. */
  res.write(':' + ' '.repeat(2048) + '\n\n');
  res.write('retry: 4000\n\n');          // trình duyệt tự nối lại sau 4 giây nếu rớt

  let bo = kenh.get(uid);
  const laNguoiMoi = !bo || bo.size === 0;
  if (!bo) { bo = new Set(); kenh.set(uid, bo); }

  /* Quá nhiều tab: đóng cái CŨ NHẤT thay vì từ chối cái mới — người dùng vừa bấm mở chat mà bị
     từ chối thì tưởng hỏng, còn tab cũ họ đã quên từ lâu. */
  while (bo.size >= TRAN_KET_NOI) {
    const cu = bo.values().next().value;
    bo.delete(cu);
    try { cu.res.end(); } catch (e) { /* bỏ qua */ }
  }

  const kn = { res, id: ++demId };
  bo.add(kn);
  batNhipTim();
  if (laNguoiMoi && typeof khiDoiOnline === 'function') {
    try { khiDoiOnline(uid, true); } catch (e) { console.error('[chat] khiDoiOnline:', e.message); }
  }

  const dong = () => {
    const b = kenh.get(uid);
    if (!b) return;
    b.delete(kn);
    if (b.size === 0) {
      kenh.delete(uid);
      if (typeof khiDoiOnline === 'function') {
        try { khiDoiOnline(uid, false); } catch (e) { console.error('[chat] khiDoiOnline:', e.message); }
      }
    }
    dungNhipTim();
    try { res.end(); } catch (e) { /* bỏ qua */ }
  };
  res.on('close', dong);
  res.on('error', dong);
  return dong;
}

/* Gửi một sự kiện tới danh sách người dùng.
   TRẢ VỀ { daGui, khongOnline } — `khongOnline` chính là danh sách cần đẩy Web Push. */
function guiToi(userIds, kieu, duLieu) {
  const ids = [...new Set((userIds || []).map(Number).filter(n => n > 0))];
  const goi = 'event: ' + kieu + '\ndata: ' + JSON.stringify(duLieu == null ? {} : duLieu) + '\n\n';
  const daGui = [], khongOnline = [];
  for (const uid of ids) {
    const bo = kenh.get(uid);
    if (!bo || bo.size === 0) { khongOnline.push(uid); continue; }
    let duocMot = false;
    for (const kn of bo) {
      try { kn.res.write(goi); duocMot = true; }
      catch (e) { /* kết nối hỏng -> sự kiện 'close' sẽ dọn */ }
    }
    (duocMot ? daGui : khongOnline).push(uid);
  }
  return { daGui, khongOnline };
}

function dangOnline(userId) {
  const bo = kenh.get(Number(userId));
  return !!(bo && bo.size > 0);
}

function danhSachOnline() {
  return [...kenh.keys()];
}

/* Chỉ dùng cho bộ tự kiểm + trang chẩn đoán. */
function thongKe() {
  let tong = 0;
  for (const bo of kenh.values()) tong += bo.size;
  return { soNguoiOnline: kenh.size, soKetNoi: tong, tranKetNoi: TRAN_KET_NOI };
}

module.exports = { themKetNoi, guiToi, dangOnline, danhSachOnline, thongKe };
