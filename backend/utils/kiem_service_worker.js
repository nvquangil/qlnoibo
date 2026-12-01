/* ================================================================================================
   kiem_service_worker.js — bo tu kiem v10.16 (Nguyen 26/11/2026, anh chup iPad):
     Safari khong the mo trang.
     Da xay ra loi: "FetchEvent.respondWith received an error: Returned response is null."

   Chay:  node backend\utils\kiem_service_worker.js        (KHONG can CSDL, khong can trinh duyet)

   🔴 LOI THAT, TAI LAP DUOC. Ban cu (v5.67):
       event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
   `caches.match()` tra ve **undefined** khi khong co trong cache ⇒ `respondWith(Promise<undefined>)`
   la vi pham chuan ⇒ WebKit (iPad, va MOI trinh duyet tren iOS) dung man hinh loi tren va CHE MAT
   nguyen nhan that (thiet bi khong noi duoc toi may chu). Chrome bao nhe hon nen loi nam im lau.

   Bo kiem nay CHAY THAT bo xu ly `fetch` cua sw.js trong mot moi truong gia lap (fetch luon nem loi,
   caches rong / co san) va khang dinh: KHONG BAO GIO tra ve undefined|null.

   Muc kiem:
     1. sw.js bien dich duoc; CACHE_NAME da doi (v3) de activate don cache cu.
     2. Mat mang + cache RONG + dieu huong trang -> tra Response 503 CO NOI DUNG (khong phai null).
     3. Mat mang + cache RONG + xin file le     -> tra Response 503 rong (khong phai null).
     4. Mat mang + cache CO /index.html + dieu huong -> tra dung ban trong cache.
     5. Mat mang + file da cache (khac `?v=`)   -> van tim thay nho ignoreSearch.
     6. Vao duoc mang -> tra DUNG ban tu mang (network-first, khong hien du lieu cu).
     7. Phuong thuc khac GET -> KHONG dung toi (de trinh duyet tu xu ly).
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const canhGac = setTimeout(() => {
  console.log('\n  ❌ BO KIEM TREO QUA 20 GIAY — coi nhu SAI');
  process.exit(1);
}, 20000);
canhGac.unref && canhGac.unref();

const GOC = path.join(__dirname, '..', '..');
const duong = path.join(GOC, 'frontend', 'sw.js');
let sai = 0, dat = 0;
function kiem(ten, dung, td) {
  if (dung) { dat++; console.log('  ✓ ' + ten); }
  else { sai++; console.log('  ❌ ' + ten + (td !== undefined ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
}

console.log('\n=== 1. BIEN DICH + CACHE_NAME ===');
const ma = fs.existsSync(duong) ? fs.readFileSync(duong, 'utf8').replace(/\r\n/g, '\n') : '';
kiem('doc duoc frontend/sw.js', !!ma);
try { new vm.Script(ma, { filename: 'sw.js' }); dat++; console.log('  ✓ sw.js bien dich duoc'); }
catch (e) { sai++; console.log('  ❌ sw.js VO CU PHAP: ' + e.message); }
/* Doi CACHE_NAME la cach DUY NHAT bat `activate` don sach cache cu — khong doi thi may da cai ban
   loi van giu nguyen cache hong. */
kiem('CACHE_NAME da doi sang v3 (de activate don cache cu)', /const CACHE_NAME = 'qlnoibo-shell-v3'/.test(ma));
/* ⛔ Chinh cai dong gay loi — khong duoc quay lai. */
kiem('⛔ KHONG con `.catch(() => caches.match(...))` tra thang ra ngoai',
  !/\.catch\(\(\) => caches\.match\(event\.request\)\)/.test(ma));

/* ------------------------------------------------------------------------------------------------
   Chay THAT bo xu ly fetch: dung mot "self" gia, bat lay ham nghe su kien 'fetch', roi goi no voi
   cac tinh huong khac nhau. KHONG so chuoi — do chinh THU ma no tra ve.
   ------------------------------------------------------------------------------------------------ */
function napSW(opt) {
  opt = opt || {};
  const kho = new Map(Object.entries(opt.cache || {}));          // url (khong co ?...) -> Response gia
  const nghe = {};
  const giaResponse = (body, init) => ({
    __laResponse: true, body: String(body == null ? '' : body),
    status: (init && init.status) || 200,
    statusText: (init && init.statusText) || '',
    headers: (init && init.headers) || {}
  });
  const sandbox = {
    self: {
      addEventListener: (ten, fn) => { nghe[ten] = fn; },
      skipWaiting: () => {}, clients: { claim: () => {} }, registration: { showNotification: () => {} }
    },
    caches: {
      open: async () => ({ addAll: async () => {} }),
      keys: async () => [], delete: async () => true,
      /* Bat chuoc dung chuan: khong thay thi tra UNDEFINED (chinh cho bay cua ban cu). */
      match: async (req, tuyChon) => {
        const url = typeof req === 'string' ? req : req.url;
        const khongHoi = String(url).split('?')[0];
        if (kho.has(url)) return kho.get(url);
        if (tuyChon && tuyChon.ignoreSearch && kho.has(khongHoi)) return kho.get(khongHoi);
        return undefined;
      }
    },
    fetch: async () => {
      if (opt.mangOK) return giaResponse('TU MANG', { status: 200 });
      throw new TypeError('Load failed');
    },
    Response: function (body, init) { return giaResponse(body, init); },
    clients: { matchAll: async () => [], openWindow: async () => {} },
    console
  };
  sandbox.self.self = sandbox.self;
  vm.createContext(sandbox);
  new vm.Script(ma, { filename: 'sw.js' }).runInContext(sandbox);
  return { nghe, giaResponse };
}

async function goiFetch(opt, req) {
  const { nghe } = napSW(opt);
  if (typeof nghe.fetch !== 'function') throw new Error('sw.js khong dang ky su kien fetch');
  let ketQua = '__CHUA_GOI__';
  const ev = { request: req, respondWith: (v) => { ketQua = v; } };
  nghe.fetch(ev);
  if (ketQua === '__CHUA_GOI__') return '__KHONG_DUNG_TOI__';
  return await ketQua;
}
const yeuCau = (url, opt) => Object.assign({ url, method: 'GET', mode: 'no-cors' }, opt || {});

(async () => {
  console.log('\n=== 2. MAT MANG + CACHE RONG + DIEU HUONG TRANG ===');
  const r2 = await goiFetch({}, yeuCau('https://192.168.1.66:3443/', { mode: 'navigate' }));
  /* 🔴 Day la CHINH tinh huong cua anh chup tren iPad. */
  kiem('🔴 tra ve mot Response THAT (khong phai null/undefined)', !!r2 && r2.__laResponse === true, r2);
  kiem('status 503', !!r2 && r2.status === 503, r2 && r2.status);
  kiem('than trang NOI RO khong noi duoc may chu', !!r2 && /Không nối được tới máy chủ/.test(r2.body));
  kiem('co in DIA CHI dang goi de biet goi nham cong', !!r2 && r2.body.indexOf('192.168.1.66:3443') !== -1);
  kiem('co nhac kiem Wi-Fi / cong / IP may chu',
    !!r2 && /Wi-Fi/.test(r2.body) && /3443/.test(r2.body) && /ipconfig/.test(r2.body));

  console.log('\n=== 3. MAT MANG + CACHE RONG + FILE LE ===');
  const r3 = await goiFetch({}, yeuCau('https://192.168.1.66:3443/js/common.js?v=10.15'));
  kiem('🔴 van tra ve Response (khong phai null)', !!r3 && r3.__laResponse === true, r3);
  kiem('status 503', !!r3 && r3.status === 503, r3 && r3.status);

  console.log('\n=== 4. MAT MANG + CO /index.html TRONG CACHE ===');
  const vo = { __laResponse: true, body: 'VO TU CACHE', status: 200 };
  const r4 = await goiFetch({ cache: { '/index.html': vo } }, yeuCau('https://192.168.1.66:3443/', { mode: 'navigate' }));
  kiem('tra dung ban /index.html da cache (khong phai trang 503)', r4 === vo, r4 && r4.body);

  console.log('\n=== 5. ignoreSearch — file da cache nhung ?v= DA DOI ===');
  const css = { __laResponse: true, body: 'CSS CU', status: 200 };
  const r5 = await goiFetch({ cache: { 'https://192.168.1.66:3443/css/style.css': css } },
    yeuCau('https://192.168.1.66:3443/css/style.css?v=10.14'));
  /* Khong co ignoreSearch thi moi lan bump `?v=` la cache coi nhu rong — fallback vo dung. */
  kiem('🔴 van tim thay nho ignoreSearch', r5 === css, r5 && r5.body);

  console.log('\n=== 6. CO MANG -> network-first ===');
  const r6 = await goiFetch({ mangOK: true, cache: { 'https://192.168.1.66:3443/': vo } },
    yeuCau('https://192.168.1.66:3443/', { mode: 'navigate' }));
  kiem('lay tu MANG chu khong phai cache (khong hien du lieu cu)', !!r6 && r6.body === 'TU MANG', r6 && r6.body);

  console.log('\n=== 7. KHONG phai GET -> de trinh duyet tu lo ===');
  const r7 = await goiFetch({}, yeuCau('https://192.168.1.66:3443/api/banhang', { method: 'POST' }));
  kiem('khong goi respondWith cho POST', r7 === '__KHONG_DUNG_TOI__', r7);

  clearTimeout(canhGac);
  console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
  process.exit(sai ? 1 : 0);
})().catch(e => { console.error('Loi khi chay bo kiem:', e); process.exit(1); });
