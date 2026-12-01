// Service worker toi thieu - dieu kien BAT BUOC de trinh duyet (Chrome/Edge Android) cho phep
// "Them vao man hinh chinh" hien nhu 1 app thuc. Khong lam cache phuc tap de tranh hien du lieu cu
// (ton kho/don hang thay doi lien tuc) - moi request van luon di thang ra network nhu binh thuong.
// v5.67: THEM Web Push - nhan thong bao day va hien len man hinh ke ca khi khong mo trang web.
/* ================================================================================================
   🔴 v10.16 (Nguyen 26/11/2026) — SỬA LỖI "Safari không thể mở trang · FetchEvent.respondWith
   received an error: Returned response is null" trên iPad.

   LỖI THẬT, TÁI LẬP ĐƯỢC. Bản cũ (v5.67):

       event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));

   `caches.match()` trả về **undefined** khi không có trong cache. `respondWith(Promise<undefined>)`
   là vi phạm chuẩn ⇒ WebKit biến thành lỗi cứng với đúng câu trên, và **che mất nguyên nhân thật**
   (máy không nối được tới máy chủ). Người dùng chỉ thấy một câu khó hiểu, tưởng phần mềm hỏng.
   ⚠️ Chrome/Android báo nhẹ hơn nên lỗi này nằm im nhiều tháng — iPad (và MỌI trình duyệt trên iOS,
   đều chạy WebKit) mới lộ ra.

   Ba thứ phải sửa, không phải một:
     1. Nhánh `catch` BẮT BUỘC trả về một `Response` thật. Không bao giờ trả undefined/null.
     2. `caches.match(..., { ignoreSearch: true })` — mọi file JS/CSS đều có `?v=10.xx` và số đó đổi
        MỖI LẦN deploy; không bỏ qua phần `?...` thì cache coi như rỗng ngay sau khi bump version.
     3. Mất mạng mà là ĐIỀU HƯỚNG TRANG ⇒ trả `/index.html` đã cache (yêu cầu "/" KHÔNG tự khớp
        "/index.html"); không có nữa thì trả một trang 503 NÓI RÕ nguyên nhân + địa chỉ đang gọi,
        thay vì để trình duyệt tự nghĩ ra câu chữ của nó.
   ================================================================================================ */
const CACHE_NAME = 'qlnoibo-shell-v3';   // v10.16: đổi tên ⇒ activate xoá sạch cache của bản cũ
const SHELL_FILES = ['/index.html', '/css/style.css', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// Chi phuc vu tu cache khi mat mang HOAN TOAN (fallback), uu tien network-first cho moi request de
// khong bao gio hien du lieu ton kho/don hang cu.
/* 🔴 v10.16: LUÔN trả về một Response. Xem khối ghi chú đầu file — trả undefined là WebKit (iPad)
   dựng màn hình lỗi "Returned response is null" và che mất nguyên nhân thật. */
const TRANG_MAT_MANG = (url) => `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Không nối được máy chủ</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;padding:24px;background:#f8f9fa;color:#3c4043;line-height:1.6}
.hop{max-width:560px;margin:8vh auto;background:#fff;border:1px solid #dde4ea;border-radius:12px;padding:20px 22px}
h1{font-size:19px;margin:0 0 10px;color:#c0392b}code{background:#f1f3f4;padding:2px 6px;border-radius:4px;font-size:13px;word-break:break-all}
ul{padding-left:20px;margin:10px 0}li{margin:5px 0}button{margin-top:14px;padding:10px 18px;font-size:15px;border:0;border-radius:8px;background:#0b57d0;color:#fff}</style>
</head><body><div class="hop"><h1>Không nối được tới máy chủ</h1>
<p>Thiết bị này không gọi được địa chỉ:</p><p><code>${url}</code></p>
<p>Phần mềm vẫn bình thường — chỉ là <b>đường mạng từ thiết bị này tới máy chủ</b> đang đứt. Kiểm theo thứ tự:</p>
<ul><li>Thiết bị có đang nối <b>đúng Wi-Fi nội bộ</b> (không phải Wi-Fi khách / 4G) không?</li>
<li>Địa chỉ có <b>đúng cổng</b> không — ví dụ <code>https://192.168.1.66:3443</code>, thiếu <code>:3443</code> là gọi nhầm cổng.</li>
<li>Máy chủ có đang bật và đã <code>pm2 start</code> chưa?</li>
<li>Máy chủ có <b>đổi địa chỉ IP</b> không (chạy <code>ipconfig</code> trên máy chủ để xem)?</li></ul>
<button onclick="location.reload()">Thử lại</button></div></body></html>`;

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    try {
      return await fetch(event.request);
    } catch (e) {
      /* `ignoreSearch` BẮT BUỘC: mọi file JS/CSS đều mang `?v=10.xx`, số đó đổi mỗi lần deploy —
         không bỏ qua phần `?...` thì cache coi như rỗng ngay sau khi bump và fallback vô dụng. */
      const tuCache = await caches.match(event.request, { ignoreSearch: true });
      if (tuCache) return tuCache;
      /* Mở trang (điều hướng): "/" KHÔNG tự khớp "/index.html" nên phải lấy tay. */
      if (event.request.mode === 'navigate') {
        const vo = await caches.match('/index.html');
        if (vo) return vo;
        return new Response(TRANG_MAT_MANG(event.request.url), {
          status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
      /* Ảnh / API / file lẻ: trả 503 rỗng — phần gọi tự bắt lỗi và báo theo cách của nó. */
      return new Response('', { status: 503, statusText: 'Khong noi duoc may chu' });
    }
  })());
});

/* ================================================================================================
   v5.67 — NHAN THONG BAO DAY (Web Push)
   requireInteraction: true  ->  tren WINDOWS/macOS popup NAM YEN tren man hinh cho toi khi nguoi
   dung bam vao hoac dong (khong tu bien mat sau vai giay). Tren Android/iOS thuoc tinh nay bi
   TRINH DUYET BO QUA theo dung chuan - thong bao van nam trong khay thong bao cho toi khi vuot bo.
   ================================================================================================ */
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; }
  catch (e) { d = { body: (event.data && event.data.text()) || '' }; }

  const tieuDe = d.title || 'QLNoiBo';
  const tuyChon = {
    body: d.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: d.tag || 'qlnoibo',      // cung tag -> thay the nhau, khong xep chong hang chuc popup
    renotify: true,               // van rung/keu khi thay the thong bao cu cung tag
    requireInteraction: true,     // <<< NAM YEN tren Desktop cho toi khi nguoi dung bam
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    data: { url: d.url || '/' },
    actions: [{ action: 'mo', title: 'Mở phần mềm' }]
  };
  event.waitUntil(self.registration.showNotification(tieuDe, tuyChon));
});

// Bam vao thong bao -> dua ve dung man hinh; neu da mo san 1 tab thi focus tab do thay vi mo tab moi.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil((async () => {
    const dsTab = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const tab of dsTab) {
      if ('focus' in tab) {
        try { if ('navigate' in tab) await tab.navigate(url); } catch (e) { /* khac origin thi bo qua */ }
        return tab.focus();
      }
    }
    if (clients.openWindow) return clients.openWindow(url);
  })());
});
