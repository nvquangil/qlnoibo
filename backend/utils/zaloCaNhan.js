/* ================================================================================================
   zaloCaNhan.js — v10.44. QUẢN LÝ PHIÊN ZALO CÁ NHÂN CỦA TỪNG NHÂN VIÊN SALE (qua thư viện zca-js).

   v10.44 (Nguyen 1/12, migration_v917):
     · TÊN NHƯ TRÊN ĐIỆN THOẠI: điện thoại hiện BIỆT DANH (tên gợi nhớ) sale đặt cho khách; đây từng hiện
       tên Zalo của khách ⇒ "tên không đồng bộ". Nay api.getAliasList() → p.bietDanh (userId → biệt danh);
       TenHienThi = biệt danh, tên Zalo gốc giữ ở TenZalo (tìm được theo cả hai). Đồng bộ lúc nối, lúc bấm
       Đồng bộ, và mỗi 6 giờ (dongBoBietDanh).
     · TAB ƯU TIÊN / KHÁC như Zalo điện thoại: LaBanBe đồng bộ từ danh bạ (taiBanBe) — nhóm và bạn bè =
       Ưu tiên, người lạ = Khác; sale chuyển tay thì PhanLoai thắng.
     · CUỘC GỌI đọc ĐÚNG mẫu thật (zalo_files/mau_tin_la.jsonl Nguyen gửi 1/12): msgType chat.recommended,
       content.title "sendBubbleMessage", action "recommened.calltime" (có nói chuyện) | "recommened.misscall"
       (nhỡ), params = chuỗi JSON {duration GIÂY, isCaller 1 = mình gọi, reason, calltype 0 thoại/1 video}.
     · chat.undo (Zalo báo "tin X đã thu hồi") đến qua listener message/old_messages/đồng bộ — từng bị lưu
       thành tin "[chat.undo]"; nay chỉ đánh dấu DaThuHoi cho tin bị thu hồi, không lưu dòng mới.
     · Tin MÌNH gửi qua API mà Zalo vọng lại TRƯỚC (selfListen) ⇒ luuTin trả null ⇒ màn không thấy gì:
       nay trả lại dòng đã có (ưu tiên link nội bộ /api/zalocanhan/file/ hơn link CDN). Chữ + tệp (không
       phải ảnh) zca-js gửi thành HAI tin ⇒ lưu hai dòng cho khớp hai tin vọng lại.
     · NHÓM "KHÔNG NHẬN ẢNH" (UserZaloThreads.NhanAnh = 0): ảnh/video nhóm đó không tải về máy chủ, màn
       chỉ hiện dòng bấm-mới-xem (link CDN). Mặc định nhận.

   Nguyen 27/11/2026: *"Kết nối Zalo cá nhân cho từng User Sale… chat làm việc tay 1-1, tra cứu thẻ
   kho và lên đơn trực tiếp (không chạy bot gửi tin hàng loạt)."*

   ────────────────────────────────────────────────────────────────────────────────────────────────
   🔴 ĐỌC TRƯỚC KHI SỬA — bốn điều quyết định cách file này được viết:

   1. `zca-js` là API KHÔNG CHÍNH THỨC (giả lập trình duyệt Zalo Web). Tác giả tự cảnh báo tài khoản
      có thể bị KHOÁ. Vì vậy file này KHÔNG BAO GIỜ tự gửi tin, không gửi hàng loạt, không "giữ
      nhịp" gì ngoài những gì chính thư viện làm để giữ websocket. Mọi tin đi ra đều do một người
      bấm gửi. Thử trên MỘT tài khoản phụ trước (cổng = quyền ChucNang KHOHANG/zalo).

   2. "Only one web listener can run per account at a time" (README zca-js): nhân viên mở Zalo Web
      trên máy tính là Zalo đóng kết nối ở đây với mã 3000 (DuplicateConnection). Ta KHÔNG tranh —
      đặt trạng thái 'Bị đè bởi Zalo Web', thử nối lại sau 2 phút (họ thường chỉ mở xem rồi tắt).

   3. Cookie + IMEI + userAgent = TOÀN QUYỀN tài khoản Zalo cá nhân của người ta. Trước khi chạm đĩa,
      LUÔN mã hoá AES-256-GCM bằng `ZALO_SESSION_KEY` trong backend\.env. Không có khoá thì từ chối
      nối (chứ không lưu bản rõ "tạm"). Không có đường nào đọc lại bản rõ ra ngoài file này.

   4. Phiên của N người sống trong RAM của ĐÚNG MỘT tiến trình Node (cùng ràng buộc với chatBus:
      pm2 cluster là vỡ). Mỗi phiên bọc try/catch riêng, lỗi của một người ghi vào `LoiCuoi` của
      người đó — KHÔNG BAO GIỜ ném ra tới server.js. Thư viện nạp LƯỜI: chưa `npm install zca-js`
      thì phần mềm vẫn chạy, chỉ màn Zalo báo lý do.
   ────────────────────────────────────────────────────────────────────────────────────────────────

   Luồng:
     quét QR  : batDauQR(userId) → thư viện tự tạo QR (ảnh base64) → trình duyệt hỏi GET /qr mỗi 2s
                → người dùng quét bằng Zalo điện thoại → GotLoginInfo {cookie, imei, userAgent}
                → mã hoá, ghi UserZaloSessions → ganApi(): gắn listener, kéo tin gần đây, tải danh bạ.
     khởi động: khoiPhuc() đọc mọi phiên 'Đang nối'/'Mất kết nối'/'Bị đè…' → giải mã → zalo.login()
                (KHÔNG cần quét lại) — cách nhau 3 giây mỗi người để không dội vào Zalo cùng lúc.
     rớt      : listener 'closed' → tuỳ mã: 3000 đợi 2 phút · 3003 (bị đăng xuất) 'Cần quét lại' ·
                khác → lùi dần 1 → 5 → 15 → 30 phút.
     tin đến  : listener 'message' / 'old_messages' / 'undo' → chuanHoaTin() → lưu UserZaloMessages
                (chống trùng theo MsgID) → cập nhật UserZaloThreads → đẩy SSE 'zalo-tin-moi' qua
                chatBus cho ĐÚNG người đó.
   ================================================================================================ */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { sql, getPool } = require('../db');
const bus = require('./chatBus');

/* ============================== THƯ VIỆN — nạp lười ============================== */
let Z = null;
let loiNap = null;
function napThuVien() {
  if (Z || loiNap) return Z;
  try {
    Z = require('zca-js');
    if (!Z || typeof Z.Zalo !== 'function') { loiNap = 'Gói zca-js nạp được nhưng không có lớp Zalo (sai phiên bản?)'; Z = null; }
  } catch (e) {
    loiNap = (e && e.code === 'MODULE_NOT_FOUND')
      ? 'Chưa cài thư viện: chạy trên máy chủ  cd /d D:\\QLSX\\backend && npm install zca-js  rồi pm2 restart'
      : 'Không nạp được zca-js: ' + (e && e.message);
    Z = null;
  }
  return Z;
}
/* Giá trị enum ĐÚNG THEO NGUỒN zca-js (src/apis/loginQR.ts, src/models/Enum.ts). Có dự phòng số
   để nếu bản mới đổi cách export thì vẫn chạy chứ không ném "undefined". */
const SK_MAC_DINH = { QRCodeGenerated: 0, QRCodeExpired: 1, QRCodeScanned: 2, QRCodeDeclined: 3, GotLoginInfo: 4 };
function suKienQR() { return (Z && Z.LoginQRCallbackEventType) || SK_MAC_DINH; }
const LOAI_NGUOI = 0;   // ThreadType.User
const LOAI_NHOM = 1;    // ThreadType.Group

/* ============================== MÃ HOÁ PHIÊN ============================== */
function khoa() {
  const hex = String(process.env.ZALO_SESSION_KEY || '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) return null;
  return Buffer.from(hex, 'hex');
}
const LOI_THIEU_KHOA = 'Chưa đặt ZALO_SESSION_KEY (64 ký tự hex) trong backend\\.env trên máy chủ. '
  + 'Tạo bằng:  node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"  rồi pm2 restart.';

function maHoa(obj) {
  const k = khoa();
  if (!k) throw new Error(LOI_THIEU_KHOA);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k, iv);
  const enc = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}
function giaiMa(b64) {
  const k = khoa();
  if (!k) throw new Error(LOI_THIEU_KHOA);
  const buf = Buffer.from(String(b64 || ''), 'base64');
  if (buf.length < 29) throw new Error('Dữ liệu phiên hỏng (quá ngắn)');
  const d = crypto.createDecipheriv('aes-256-gcm', k, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8'));
}

/* ============================== TRẠNG THÁI TRONG RAM ============================== */
/* userId -> { api, zalo, trangThai, loiCuoi, uidZalo, tenZalo, anhZalo, qr, banBe, banBeLuc, hen, lanThu } */
const phien = new Map();
const TT = {
  CHUA_NOI: 'Chưa nối', DANG_NOI: 'Đang nối', MAT: 'Mất kết nối', BI_DE: 'Bị đè bởi Zalo Web',
  CAN_QUET: 'Cần quét lại', DA_NGAT: 'Đã ngắt'
};
const TT_TU_KHOI_PHUC = [TT.DANG_NOI, TT.MAT, TT.BI_DE];

function laySoUser(userId) {
  const uid = Number(userId);
  if (!(uid > 0)) throw new Error('userId không hợp lệ');
  return uid;
}
function taoPhien(uid) {
  const p = { uid, api: null, zalo: null, trangThai: TT.CHUA_NOI, loiCuoi: null, uidZalo: null, tenZalo: null,
    anhZalo: null, qr: null, banBe: null, banBeLuc: 0, hen: null, lanThu: 0,
    bietDanh: null, bietDanhLuc: 0 };   // v10.43: + uid (ghi mẫu tin lạ lúc đồng bộ) · v10.44: + bietDanh (Map userId → biệt danh)
  phien.set(uid, p);
  return p;
}
function moTaLoi(e) {
  if (!e) return 'không rõ';
  if (typeof e === 'string') return e;
  return String(e.message || e.name || e).slice(0, 480);
}
function ghiLoi(uid, choNao, e) {
  const p = phien.get(uid);
  const txt = '[' + choNao + '] ' + moTaLoi(e);
  if (p) p.loiCuoi = txt;
  console.error('[zalo-ca-nhan] user ' + uid + ' ' + txt);
  capNhatSession(uid, { LoiCuoi: txt }).catch(() => {});
}

/* ============================== TUỲ CHỌN THƯ VIỆN ============================== */
/* `sharp` đã có trong package.json (v9.6x) — zca-js v2 bỏ sharp khỏi phụ thuộc, bắt mình tự đưa
   hàm đọc kích thước ảnh khi gửi ảnh theo ĐƯỜNG DẪN FILE. Gửi theo Buffer thì tự kèm metadata. */
async function docKichThuocAnh(fp) {
  try {
    const sharp = require('sharp');
    const m = await sharp(fp).metadata();
    const st = await fs.promises.stat(fp);
    return { width: m.width, height: m.height, size: st.size };
  } catch (e) { return null; }
}
async function metaBuffer(buf) {
  const meta = { totalSize: buf.length };
  try {
    const sharp = require('sharp');
    const m = await sharp(buf).metadata();
    if (m.width && m.height) { meta.width = m.width; meta.height = m.height; }
  } catch (e) { /* không phải ảnh hoặc không có sharp — gửi như file thường */ }
  return meta;
}
function tuyChon() {
  /* selfListen = true: tin do CHÍNH tài khoản này gửi từ ĐIỆN THOẠI cũng về đây — không có nó thì
     màn QLNoiBo chỉ thấy nửa cuộc trò chuyện. checkUpdate = false: không gọi ra npm mỗi lần đăng
     nhập. logging = false: không xả log của thư viện vào pm2 logs. */
  return { selfListen: true, checkUpdate: false, logging: false, imageMetadataGetter: docKichThuocAnh };
}

/* ============================== CSDL: PHIÊN ============================== */
async function capNhatSession(uid, cot) {
  const pool = await getPool();
  const rq = pool.request().input('u', sql.Int, uid);
  const set = [];
  const map = { ZaloUID: sql.VarChar, TenZalo: sql.NVarChar, AnhDaiDien: sql.NVarChar, DuLieuMaHoa: sql.NVarChar,
    TrangThai: sql.NVarChar, LoiCuoi: sql.NVarChar };
  const cotTen = [], cotGiaTri = [];
  for (const k of Object.keys(cot)) {
    /* NoiLuc ghi bằng SYSDATETIME() của SQL — KHÔNG truyền Date từ Node (driver mssql đặt vào múi UTC
       ⇒ lệch 7 giờ, bẫy đã trả giá ở v9.46 và v10.29). */
    if (k === 'NoiLuc') { set.push('NoiLuc = SYSDATETIME()'); cotTen.push('NoiLuc'); cotGiaTri.push('SYSDATETIME()'); continue; }
    if (!map[k]) continue;
    rq.input(k, map[k], cot[k] == null ? null : cot[k]);
    set.push(k + ' = @' + k);
    cotTen.push(k); cotGiaTri.push('@' + k);
  }
  if (!set.length) return;
  await rq.query(`
    IF EXISTS (SELECT 1 FROM UserZaloSessions WHERE UserID = @u)
      UPDATE UserZaloSessions SET ${set.join(', ')}, CapNhatLuc = SYSDATETIME() WHERE UserID = @u
    ELSE
      INSERT INTO UserZaloSessions (UserID, ${cotTen.join(', ')})
      VALUES (@u, ${cotGiaTri.join(', ')})`);
}

/* ============================== ĐẨY SSE ============================== */
function baoTrangThai(uid) {
  try { bus.guiToi([uid], 'zalo-trang-thai', trangThai(uid)); } catch (e) { /* bỏ qua */ }
}

/* ============================== QUÉT QR ============================== */
const QR_TOI_DA_LAN = 4;        // mỗi mã sống 100 giây (thư viện) → ~6–7 phút rồi dừng, đừng xoay vô tận

async function batDauQR(userId) {
  const uid = laySoUser(userId);
  const Zl = napThuVien();
  if (!Zl) throw new Error(loiNap);
  if (!khoa()) throw new Error(LOI_THIEU_KHOA);

  let p = phien.get(uid) || taoPhien(uid);
  if (p.api) throw new Error('Tài khoản Zalo đang nối rồi. Muốn đổi tài khoản thì bấm Ngắt kết nối trước.');
  if (p.qr && p.qr.dangCho) return trangThaiQR(uid);

  const qr = { dangCho: true, buoc: 'dang-tao', anh: null, ten: null, avatar: null, loi: null,
    soLan: 0, batDau: Date.now(), huy: null, thuLai: null, thongTin: null };
  p.qr = qr;
  const zalo = new Zl.Zalo(tuyChon());
  const E = suKienQR();

  zalo.loginQR({ language: 'vi' }, (ev) => {
    try {
      switch (ev.type) {
        case E.QRCodeGenerated:
          qr.soLan++;
          qr.anh = ev.data && ev.data.image ? ev.data.image : null;
          qr.buoc = 'cho-quet';
          qr.huy = ev.actions && ev.actions.abort;
          qr.thuLai = ev.actions && ev.actions.retry;
          break;
        case E.QRCodeExpired:
          /* Thư viện chỉ tự xoay mã khi KHÔNG có callback; có callback thì ta phải gọi retry(). */
          if (qr.soLan < QR_TOI_DA_LAN && ev.actions && ev.actions.retry) { qr.buoc = 'dang-tao'; qr.anh = null; ev.actions.retry(); }
          else { qr.buoc = 'het-han'; qr.anh = null; if (ev.actions && ev.actions.abort) ev.actions.abort(); }
          break;
        case E.QRCodeScanned:
          qr.buoc = 'da-quet';
          qr.ten = ev.data && ev.data.display_name;
          qr.avatar = ev.data && ev.data.avatar;
          break;
        case E.QRCodeDeclined:
          qr.buoc = 'tu-choi';
          break;
        case E.GotLoginInfo:
          qr.thongTin = ev.data;    // { cookie, imei, userAgent } — thứ DUY NHẤT cần cất
          break;
        default: break;
      }
    } catch (e) { ghiLoi(uid, 'qr-callback', e); }
  }).then(async (api) => {
    try {
      if (!qr.thongTin) throw new Error('Đăng nhập xong nhưng thư viện không trả cookie — không lưu được phiên');
      await capNhatSession(uid, { DuLieuMaHoa: maHoa(qr.thongTin), TrangThai: TT.DANG_NOI, LoiCuoi: null });
      await ganApi(uid, api, zalo);
      qr.buoc = 'xong';
    } catch (e) {
      qr.buoc = 'loi'; qr.loi = moTaLoi(e);
      ghiLoi(uid, 'sau-qr', e);
    } finally { qr.dangCho = false; }
  }).catch((e) => {
    qr.dangCho = false;
    const ten = e && e.name ? String(e.name) : '';
    if (/Aborted/i.test(ten) || qr.buoc === 'het-han') { if (qr.buoc !== 'het-han') qr.buoc = 'huy'; }
    else if (/Declined/i.test(ten)) qr.buoc = 'tu-choi';
    else { qr.buoc = 'loi'; qr.loi = moTaLoi(e); ghiLoi(uid, 'qr', e); }
  });

  return trangThaiQR(uid);
}

function huyQR(userId) {
  const uid = laySoUser(userId);
  const p = phien.get(uid);
  if (!p || !p.qr) return;
  if (p.qr.dangCho && typeof p.qr.huy === 'function') { try { p.qr.huy(); } catch (e) { /* bỏ qua */ } }
  p.qr.dangCho = false;
  if (p.qr.buoc !== 'xong') p.qr.buoc = 'huy';
}

function trangThaiQR(userId) {
  const uid = laySoUser(userId);
  const p = phien.get(uid);
  if (!p || !p.qr) return { buoc: 'khong', dangCho: false };
  const q = p.qr;
  return { buoc: q.buoc, dangCho: q.dangCho, anh: q.anh, ten: q.ten, avatar: q.avatar, loi: q.loi, soLan: q.soLan };
}

/* ============================== GẮN API + LISTENER ============================== */
async function ganApi(uid, api, zalo) {
  const p = phien.get(uid) || taoPhien(uid);
  if (p.hen) { clearTimeout(p.hen); p.hen = null; }
  p.api = api; p.zalo = zalo; p.trangThai = TT.DANG_NOI; p.loiCuoi = null; p.lanThu = 0;

  /* Ai đang đăng nhập — để biết tin nào "của mình" và hiện tên/ảnh ở góc màn. Mỗi bước bọc riêng:
     thiếu tên không được phép làm hỏng kết nối. */
  try { const r = api.getOwnId(); p.uidZalo = String((r && typeof r.then === 'function') ? await r : r); } catch (e) { /* bỏ qua */ }
  try {
    const me = await api.fetchAccountInfo();
    const o = (me && me.profile) ? me.profile : me;
    if (o) {
      p.tenZalo = o.displayName || o.zaloName || o.display_name || o.zalo_name || p.tenZalo;
      p.anhZalo = o.avatar || p.anhZalo;
      if (!p.uidZalo && o.userId) p.uidZalo = String(o.userId);
    }
  } catch (e) { /* bỏ qua */ }
  await capNhatSession(uid, { TrangThai: TT.DANG_NOI, ZaloUID: p.uidZalo, TenZalo: p.tenZalo, AnhDaiDien: p.anhZalo,
    NoiLuc: 'now', LoiCuoi: null });

  const L = api.listener;
  L.on('message', (m) => { xuLyTin(uid, m, false).catch(e => ghiLoi(uid, 'tin', e)); });
  L.on('old_messages', (ms) => {
    (async () => { for (const m of (ms || [])) { try { await xuLyTin(uid, m, true); } catch (e) { ghiLoi(uid, 'tin-cu', e); } } })();
  });
  L.on('undo', (u) => { xuLyThuHoi(uid, u).catch(e => ghiLoi(uid, 'thu-hoi', e)); });
  L.on('connected', () => {
    p.trangThai = TT.DANG_NOI; p.lanThu = 0;
    capNhatSession(uid, { TrangThai: TT.DANG_NOI, NoiLuc: 'now' }).catch(() => {});
    baoTrangThai(uid);
    /* Kéo tin GẦN ĐÂY (đúng cách Zalo Web đồng bộ khi mở) — đây là nguồn lấp danh sách hội thoại
       ban đầu. Zalo quyết định "gần đây" là bao nhiêu, mình không chọn được. */
    try { L.requestOldMessages(LOAI_NGUOI); L.requestOldMessages(LOAI_NHOM); } catch (e) { /* bỏ qua */ }
    setTimeout(() => dienTenThieu(uid).catch(() => {}), 8000);
    /* v10.44: tên như trên điện thoại — biệt danh ghi đè tên Zalo của hội thoại 1-1 (sau khi tin cũ đã về). */
    setTimeout(() => dongBoBietDanh(uid).catch(e => ghiLoi(uid, 'biet-danh', e)), 12000);
    /* v10.45: trạng thái nguyên bản (tắt thông báo / ghim / phân loại / lưu trữ) — sau tên một nhịp, không dội 4 lời gọi cùng lúc. */
    setTimeout(() => dongBoTrangThaiZalo(uid).catch(e => ghiLoi(uid, 'trang-thai-zalo', e)), 20000);
    henDongBoBietDanh(uid);
  });
  L.on('disconnected', (code, reason) => {
    console.warn('[zalo-ca-nhan] user ' + uid + ' disconnected ' + code + ' ' + (reason || ''));
  });
  L.on('closed', (code, reason) => xuLyDong(uid, Number(code), reason));
  L.on('error', (e) => ghiLoi(uid, 'listener', e));
  try { L.start({ retryOnClose: true }); }
  catch (e) { ghiLoi(uid, 'start', e); }

  taiBanBe(uid).catch(e => ghiLoi(uid, 'danh-ba', e));
  baoTrangThai(uid);
}

/* Listener đóng HẲN (đã hết lượt thử của thư viện, hoặc mã không cho thử). */
function xuLyDong(uid, code, reason) {
  const p = phien.get(uid);
  if (!p) return;
  if (code === 1000) return;    // ManualClosure — chính mình gọi ngat()
  p.api = null;
  let tt, hoan;
  if (code === 3000) { tt = TT.BI_DE; hoan = 2 * 60 * 1000; }          // DuplicateConnection: họ mở Zalo Web
  else if (code === 3003) { tt = TT.CAN_QUET; hoan = 0; }              // KickConnection: bị đăng xuất khỏi thiết bị
  else { tt = TT.MAT; hoan = thoiGianLui(p.lanThu); }
  p.trangThai = tt;
  p.loiCuoi = 'Đóng kết nối mã ' + code + (reason ? ' — ' + String(reason).slice(0, 200) : '');
  capNhatSession(uid, { TrangThai: tt, LoiCuoi: p.loiCuoi }).catch(() => {});
  baoTrangThai(uid);
  if (hoan > 0) henKhoiPhuc(uid, hoan);
}
function thoiGianLui(lanThu) {
  const bac = [60e3, 5 * 60e3, 15 * 60e3, 30 * 60e3];
  return bac[Math.min(Math.max(lanThu, 0), bac.length - 1)];
}
function henKhoiPhuc(uid, sauMs) {
  const p = phien.get(uid);
  if (!p) return;
  if (p.hen) clearTimeout(p.hen);
  p.hen = setTimeout(() => { p.hen = null; khoiPhucMot(uid).catch(e => ghiLoi(uid, 'khoi-phuc', e)); }, sauMs);
  if (p.hen.unref) p.hen.unref();
}

/* ============================== KHÔI PHỤC (pm2 restart / rớt mạng) ============================== */
async function khoiPhucMot(uid) {
  const Zl = napThuVien();
  if (!Zl) { ghiLoi(uid, 'khoi-phuc', loiNap); return false; }
  const p = phien.get(uid) || taoPhien(uid);
  if (p.api) return true;
  const pool = await getPool();
  const r = (await pool.request().input('u', sql.Int, uid)
    .query('SELECT DuLieuMaHoa, TrangThai FROM UserZaloSessions WHERE UserID = @u')).recordset[0];
  if (!r || !r.DuLieuMaHoa) { p.trangThai = TT.CHUA_NOI; return false; }
  if (r.TrangThai === TT.DA_NGAT || r.TrangThai === TT.CAN_QUET) { p.trangThai = r.TrangThai; return false; }
  let thongTin;
  try { thongTin = giaiMa(r.DuLieuMaHoa); }
  catch (e) {
    /* Đổi ZALO_SESSION_KEY hoặc dữ liệu hỏng → không thể làm gì ngoài quét lại. Nói thẳng. */
    p.trangThai = TT.CAN_QUET; p.loiCuoi = 'Không giải mã được phiên đã lưu (đổi ZALO_SESSION_KEY?) — cần quét QR lại';
    await capNhatSession(uid, { TrangThai: TT.CAN_QUET, LoiCuoi: p.loiCuoi });
    baoTrangThai(uid);
    return false;
  }
  try {
    const zalo = new Zl.Zalo(tuyChon());
    const api = await zalo.login({ cookie: thongTin.cookie, imei: thongTin.imei, userAgent: thongTin.userAgent, language: 'vi' });
    await ganApi(uid, api, zalo);
    return true;
  } catch (e) {
    p.lanThu++;
    const msg = moTaLoi(e);
    /* "Đăng nhập thất bại" = cookie hết hạn / bị đăng xuất → quét lại. Lỗi mạng → thử lại sau. */
    if (/Đăng nhập thất bại|login|Missing required params|ngữ cảnh/i.test(msg) && !/ECONN|ETIMEDOUT|ENOTFOUND|fetch failed|network/i.test(msg)) {
      p.trangThai = TT.CAN_QUET; p.loiCuoi = msg;
      await capNhatSession(uid, { TrangThai: TT.CAN_QUET, LoiCuoi: msg });
    } else {
      p.trangThai = TT.MAT; p.loiCuoi = msg;
      await capNhatSession(uid, { TrangThai: TT.MAT, LoiCuoi: msg });
      henKhoiPhuc(uid, thoiGianLui(p.lanThu));
    }
    baoTrangThai(uid);
    return false;
  }
}

/* Gọi MỘT lần lúc server khởi động (server.js). Không bao giờ ném. */
async function khoiPhuc() {
  try {
    if (!napThuVien()) { console.warn('[zalo-ca-nhan] ' + loiNap); return; }
    if (!khoa()) { console.warn('[zalo-ca-nhan] ' + LOI_THIEU_KHOA); return; }
    const pool = await getPool();
    const co = (await pool.request().query(`SELECT OBJECT_ID('UserZaloSessions') AS o`)).recordset[0].o != null;
    if (!co) { console.warn('[zalo-ca-nhan] chưa chạy migration_v914 — bỏ qua khôi phục'); return; }
    const ds = (await pool.request().query(`
      SELECT UserID FROM UserZaloSessions
      WHERE DuLieuMaHoa IS NOT NULL AND TrangThai IN (${TT_TU_KHOI_PHUC.map(t => "N'" + t + "'").join(',')})`)).recordset;
    console.log('[zalo-ca-nhan] khôi phục ' + ds.length + ' phiên Zalo…');
    ds.forEach((r, i) => {
      const t = setTimeout(() => khoiPhucMot(Number(r.UserID)).catch(e => ghiLoi(Number(r.UserID), 'khoi-phuc', e)), 3000 * (i + 1));
      if (t.unref) t.unref();
    });
  } catch (e) { console.error('[zalo-ca-nhan] khoiPhuc: ' + moTaLoi(e)); }
}

/* ============================== NGẮT ============================== */
async function ngat(userId) {
  const uid = laySoUser(userId);
  const p = phien.get(uid);
  if (p) {
    if (p.hen) { clearTimeout(p.hen); p.hen = null; }
    if (p.henBietDanh) { clearInterval(p.henBietDanh); p.henBietDanh = null; }   // v10.44
    huyQR(uid);
    if (p.api) { try { p.api.listener.stop(); } catch (e) { /* bỏ qua */ } }
    phien.delete(uid);
  }
  /* Xoá cookie đã mã hoá — ngắt là ngắt THẬT. Lịch sử tin giữ nguyên để tra lại. */
  await capNhatSession(uid, { DuLieuMaHoa: null, TrangThai: TT.DA_NGAT, LoiCuoi: null });
  baoTrangThai(uid);
}

/* ============================== TRẠNG THÁI ============================== */
function trangThai(userId) {
  const uid = laySoUser(userId);
  const p = phien.get(uid);
  napThuVien();
  return {
    trangThai: p ? p.trangThai : TT.CHUA_NOI,
    dangNoi: !!(p && p.api),
    tenZalo: p ? p.tenZalo : null, anhDaiDien: p ? p.anhZalo : null, zaloUID: p ? p.uidZalo : null,
    loiCuoi: p ? p.loiCuoi : null,
    thuVien: !!Z, loiNap, coKhoa: !!khoa(),
    qr: trangThaiQR(uid)
  };
}
/* Trạng thái lúc chưa có gì trong RAM (vd sau restart mà chưa kịp khôi phục) đọc từ CSDL. */
async function trangThaiDayDu(userId) {
  const uid = laySoUser(userId);
  const t = trangThai(uid);
  if (!phien.has(uid)) {
    try {
      const pool = await getPool();
      const r = (await pool.request().input('u', sql.Int, uid)
        .query('SELECT TrangThai, TenZalo, AnhDaiDien, ZaloUID, LoiCuoi FROM UserZaloSessions WHERE UserID = @u')).recordset[0];
      if (r) { t.trangThai = r.TrangThai; t.tenZalo = r.TenZalo; t.anhDaiDien = r.AnhDaiDien; t.zaloUID = r.ZaloUID; t.loiCuoi = r.LoiCuoi; }
    } catch (e) { /* bảng chưa có */ }
  }
  return t;
}
function laySan(uid) {
  const p = phien.get(uid);
  if (!p || !p.api) {
    const tt = p ? p.trangThai : TT.CHUA_NOI;
    throw new Error('Zalo chưa nối (' + tt + ')' + (p && p.loiCuoi ? ' — ' + p.loiCuoi : '') + '. Vào "Kết nối Zalo" để quét QR hoặc nối lại.');
  }
  return p;
}

/* ============================== TIN NHẮN: CHUẨN HOÁ ============================== */
/* v10.43 (Nguyen 1/12, ảnh màn hình): CUỘC GỌI đi/đến hiện chữ "sendBubbleMessage". Zalo đẩy sự kiện cuộc
   gọi như MỘT TIN mà content mang tên hành động (TAttachmentContent của zca-js có `action`/`params`; có khi
   content là chuỗi đúng bằng tên đó) — v10.36 lấy c.title ⇒ in ra "sendBubbleMessage". Cấu trúc `params`
   của cuộc gọi KHÔNG có trong tài liệu zca-js (đã tra src/models/Message.ts + listen.ts 1/12) ⇒ dò MỀM:
   kiểu (thoại/video), thời lượng, trạng thái (nhỡ / từ chối / bận) chỉ khi đoán được từ tên khoá; không
   đoán được thì "📞 Cuộc gọi". Đồng thời ghi MẪU THÔ (ghiMauTinLa) để lần sau đọc đúng trường thay vì đoán.
   v10.44: mẫu thô ĐÃ VỀ (Nguyen gửi 1/12) ⇒ chuCuocGoi đọc thẳng params (duration giây, isCaller, reason,
   calltype) — xem ghi chú ngay trên hàm; dò mềm chỉ còn là dự phòng. Chiều đi/đến lấy từ isCaller, không từ isSelf. */
const RE_LOAI_GOI = /^chat\.call\b|\.call\b|^call\b|voicecall|videocall/i;   // chỉ so với msgType
const RE_TEN_HANH_DONG = /^\s*sendBubbleMessage\s*$/i;                        // ĐÚNG BẰNG tên hành động (tệp tên "videocall.mp4" không bị coi là cuộc gọi)
function laCuocGoi(loai, c) {
  if (RE_LOAI_GOI.test(String(loai || ''))) return true;
  if (typeof c === 'string') return RE_TEN_HANH_DONG.test(c);                 // khách gõ câu CÓ chữ đó thì vẫn là tin chữ
  if (c && typeof c === 'object') return RE_TEN_HANH_DONG.test(String(c.action || '')) || RE_TEN_HANH_DONG.test(String(c.title || '')) || RE_TEN_HANH_DONG.test(String(c.description || ''));
  return false;
}
/* Duyệt object tối đa 3 tầng, gom (khoá → giá trị) để dò theo TÊN khoá. params thường là CHUỖI JSON. */
function lamPhangDoiTuong(o, sau, ra) {
  ra = ra || []; sau = sau || 0;
  if (!o || typeof o !== 'object' || sau > 3) return ra;
  for (const k of Object.keys(o)) {
    let v = o[k];
    if (typeof v === 'string' && /^\s*[\{\[]/.test(v) && v.length < 20000) { try { v = JSON.parse(v); } catch (e) { /* giữ chuỗi */ } }
    if (v && typeof v === 'object') lamPhangDoiTuong(v, sau + 1, ra);
    else ra.push([k, v]);
  }
  return ra;
}
/* v10.44 — CẤU TRÚC THẬT (mau_tin_la.jsonl Nguyen gửi 1/12/2026, 10 mẫu, cả hai chiều):
     msgType "chat.recommended", content = { title: "sendBubbleMessage", description: "Cuộc gọi", href: "",
       action: "recommened.calltime"   ← có nói chuyện (Zalo viết sai chính tả "recommened" — so cả hai dạng)
             | "recommened.misscall"   ← nhỡ / không thành
       params: '{"callId":…,"duration":14,"isCaller":1,"isEnableCallback":1,"calltype":0[,"reason":4]}' }
     duration = GIÂY (14, 65, 87…); isCaller 1 = TÀI KHOẢN NÀY gọi đi, 0 = người ta gọi đến (đi kèm: uidFrom
     luôn là người gọi); calltype 0 = thoại, 1 = video (suy từ 1 mẫu — chưa chắc tuyệt đối); reason (misscall):
     2 = không trả lời (thấy ở cuộc GỌI ĐẾN mình không bắt), 3 = bị từ chối, 4 = người gọi huỷ (hai mã sau
     thấy ở cuộc gọi đi — SUY RA từ 5 mẫu, chưa có tài liệu Zalo; mã lạ thì in số).
   Không có params (tin cũ / dạng khác) thì rơi về dò mềm như v10.43. */
const MA_LY_DO_NHO = { 1: 'máy bận', 2: 'không trả lời', 3: 'bị từ chối', 4: 'người gọi đã huỷ' };
function docThamSoGoi(c) {
  if (!c || typeof c !== 'object') return null;
  let ps = c.params;
  if (typeof ps === 'string') { try { ps = JSON.parse(ps); } catch (e) { ps = null; } }
  if (!ps || typeof ps !== 'object') return null;
  if (ps.duration == null && ps.isCaller == null && ps.calltype == null && ps.callId == null) return null;
  return ps;
}
function chuCuocGoi(c) {
  const ps = docThamSoGoi(c);
  const hanhDong = (c && typeof c === 'object') ? String(c.action || '').toLowerCase() : '';
  if (ps) {
    const video = Number(ps.calltype) === 1 || ps.isVideo === true || /video/i.test(String(ps.callType || ps.mediaType || ''));
    let giay = Math.max(0, Math.round(Number(ps.duration) || 0));
    if (giay > 100000) giay = Math.round(giay / 1000);   // phòng dạng mili-giây (27 giờ nói chuyện là vô lý)
    const minhGoi = ps.isCaller == null ? null : (Number(ps.isCaller) === 1);
    const tt = String(ps.status || ps.state || ps.result || '').toLowerCase();
    const nho = /misscall|missed/.test(hanhDong) || (giay === 0 && ps.reason != null) || /miss|nhỡ/.test(tt);
    const ld = ps.reason != null ? (MA_LY_DO_NHO[Number(ps.reason)] || ('mã ' + ps.reason)) : '';
    /* Chữ theo đúng cách Zalo điện thoại ghi ở danh sách (ảnh Nguyen 1/12: "[Cuộc gọi video đi]"):
       "Cuộc gọi thoại đi / đến · m:ss", "Cuộc gọi nhỡ" (người ta gọi mình không bắt), gọi đi không thành thì nói rõ lý do. */
    if (nho && minhGoi === false) return (video ? '📹 Cuộc gọi video nhỡ' : '📞 Cuộc gọi nhỡ') + (ld ? ' (' + ld + ')' : '');
    let s = (video ? '📹 Cuộc gọi video' : '📞 Cuộc gọi thoại');
    if (minhGoi != null) s += minhGoi ? ' đi' : ' đến';
    if (nho) s += (minhGoi ? ' · không thành' : ' · nhỡ') + (ld ? ' (' + ld + ')' : '');
    else if (giay > 0) s += ' · ' + Math.floor(giay / 60) + ':' + String(giay % 60).padStart(2, '0');
    return s;
  }
  /* ---- dự phòng (v10.43): không có params thì dò theo tên khoá ---- */
  const cap = (c && typeof c === 'object') ? lamPhangDoiTuong(c) : [];
  const tim = (re, dk) => { const h = cap.find(([k, v]) => re.test(k) && (!dk || dk(v))); return h ? h[1] : undefined; };
  const laVideo = !!tim(/video/i, v => v === true || v === 1 || v === '1' || /^(true|video)$/i.test(String(v)))
    || /video/i.test(String(tim(/^(callType|type|mediaType)$/i, v => typeof v === 'string') || ''));
  let giay = Number(tim(/duration|callTime|talkTime|elapsed/i, v => Number(v) > 0));
  if (!(giay > 0)) giay = 0;
  if (giay > 100000) giay = Math.round(giay / 1000);        // mili-giây
  const tt = String(tim(/status|state|result|reason|callStatus/i, v => typeof v === 'string' && v.length < 40) || '').toLowerCase();
  let trangThai = '';
  if (/miss|nhỡ|nho\b/.test(tt) || /misscall/.test(hanhDong)) trangThai = 'nhỡ';
  else if (/reject|declin|từ chối|tu choi/.test(tt)) trangThai = 'bị từ chối';
  else if (/busy|bận|ban\b/.test(tt)) trangThai = 'máy bận';
  else if (/cancel|huỷ|hủy|huy\b/.test(tt)) trangThai = 'đã huỷ';
  else if (/no.?answer|không trả lời|timeout/.test(tt)) trangThai = 'không trả lời';
  const mota = (c && typeof c === 'object' && typeof c.description === 'string' && c.description && !RE_TEN_HANH_DONG.test(c.description)) ? c.description.trim().slice(0, 80) : '';
  let s = (laVideo ? '📹 Cuộc gọi video' : '📞 Cuộc gọi thoại');
  if (giay > 0) s += ' · ' + Math.floor(giay / 60) + ':' + String(giay % 60).padStart(2, '0');
  if (trangThai) s += ' · ' + trangThai;
  else if (mota && !/^cuộc gọi$/i.test(mota)) s += ' · ' + mota;
  return s;
}
/* v10.44: thông báo THU HỒI của Zalo — msgType "chat.undo", content {globalMsgId, cliMsgId, deleteMsg, srcId, destId}
   (mẫu thật 1/12). Đến qua listener 'message' / 'old_messages' và qua đồng bộ điện thoại — không phải tin để lưu. */
function laThongBaoThuHoi(loai, c) {
  if (/^chat\.undo$/i.test(String(loai || ''))) return true;
  return !!(c && typeof c === 'object' && c.globalMsgId != null && c.deleteMsg != null && c.title == null && c.href == null);
}
function maTinBiThuHoi(c) {
  if (!c || typeof c !== 'object') return null;
  if (c.globalMsgId != null && String(c.globalMsgId) !== '0') return String(c.globalMsgId);
  if (c.cliMsgId != null && String(c.cliMsgId) !== '0') return 'c' + String(c.cliMsgId);   // tin đồng bộ không có mã toàn cục lưu theo 'c<cliMsgId>'
  return null;
}
/* Ghi mẫu tin "lạ" (cuộc gọi, kiểu chưa biết) THÔ vào backend/zalo_files/mau_tin_la.jsonl — tối đa 5 mẫu mỗi
   (msgType|action|kiểu content), tối đa 200 dòng cả file — để đọc cấu trúc thật thay vì đoán. Không bao giờ ném. */
const MAU_LA_MOI_LOAI = 5, MAU_LA_TOI_DA = 200;
const demMauLa = new Map();
let tongMauLa = 0;
function ghiMauTinLa(uid, d, lyDo) {
  try {
    if (process.env.ZALO_KHONG_GHI_MAU === '1') return;        // bộ kiểm đặt cờ này — không rải mẫu giả vào file thật
    if (tongMauLa >= MAU_LA_TOI_DA) return;
    const c = d && d.content;
    const khoa = [String((d && d.msgType) || ''), (c && typeof c === 'object') ? String(c.action || '') : typeof c, lyDo].join('|');
    const n = demMauLa.get(khoa) || 0;
    if (n >= MAU_LA_MOI_LOAI) return;
    demMauLa.set(khoa, n + 1); tongMauLa++;
    fs.mkdirSync(THU_MUC_FILE, { recursive: true });
    fs.appendFileSync(path.join(THU_MUC_FILE, 'mau_tin_la.jsonl'), JSON.stringify({ luc: new Date().toISOString(), uid, lyDo, tin: d }) + '\n');
  } catch (e) { /* bỏ qua — chỉ là mẫu chẩn đoán */ }
}
const LOAI_DA_BIET = /sticker|voice|video|photo|file|gif|location|recommended|link|webchat|undo/i;
/* Nhận đối tượng UserMessage/GroupMessage của zca-js (src/models/Message.ts), trả về dạng phẳng để lưu.
   `content` là CHUỖI với tin chữ; là OBJECT {title, description, href, thumb, …} với ảnh/file/sticker.
   `uidGhiMau` (tuỳ chọn): có thì tin lạ được ghi mẫu thô (xem ghiMauTinLa).
   v10.44: thông báo thu hồi (chat.undo) trả về { laThuHoi: true, … } — xuLyTin đánh dấu tin cũ, KHÔNG lưu. */
function chuanHoaTin(m, uidGhiMau) {
  const d = (m && m.data) || {};
  const c = d.content;
  let loai = 'text', noiDung = '', url = null, thumb = null;
  if (laThongBaoThuHoi(d.msgType, c)) {
    return { laThuHoi: true, threadId: String(m.threadId || ''), laNhom: Number(m.type) === LOAI_NHOM,
      midThuHoi: maTinBiThuHoi(c), cliThuHoi: (c && c.cliMsgId != null) ? String(c.cliMsgId) : null };
  }
  if (laCuocGoi(d.msgType, c)) {
    loai = 'chat.call';
    noiDung = chuCuocGoi(c);
    /* v10.44: cấu trúc đã biết — chỉ còn ghi mẫu khi KHÔNG đọc được params hoặc gặp mã lý do lạ (ngoài 1–4). */
    const ps = docThamSoGoi(c);
    if (uidGhiMau != null && (!ps || (ps.reason != null && !MA_LY_DO_NHO[Number(ps.reason)]))) ghiMauTinLa(uidGhiMau, d, ps ? 'cuoc-goi-ly-do-la' : 'cuoc-goi');
  } else if (typeof c === 'string') noiDung = c;
  else if (c && typeof c === 'object') {
    loai = String(d.msgType || 'khac');
    url = c.href || c.url || c.normalUrl || c.oriUrl || null;
    thumb = c.thumb || c.thumbUrl || null;
    if (/sticker/i.test(loai)) noiDung = '[Sticker]';
    else if (/voice/i.test(loai)) noiDung = '[Tin nhắn thoại]';
    else if (/video/i.test(loai)) noiDung = c.title || '[Video]';
    else if (/photo/i.test(loai)) noiDung = c.title || c.description || '[Ảnh]';
    else if (/file/i.test(loai)) noiDung = c.title || c.fileName || '[Tệp]';
    else {
      noiDung = c.title || c.description || ('[' + loai + ']');
      if (uidGhiMau != null && !LOAI_DA_BIET.test(loai)) ghiMauTinLa(uidGhiMau, d, 'kieu-chua-biet');
    }
  } else if (c != null) noiDung = String(c);
  const ts = Number(d.ts);
  return {
    threadId: String(m.threadId || ''),
    laNhom: Number(m.type) === LOAI_NHOM,
    msgId: d.msgId != null ? String(d.msgId) : (d.cliMsgId != null ? String(d.cliMsgId) : null),
    /* v10.37: cliMsgId = mã do MÁY KHÁCH cấp lúc gửi — Zalo đòi cả nó lẫn msgId khi thu hồi / xoá. */
    cliMsgId: d.cliMsgId != null ? String(d.cliMsgId) : null,
    tuToi: !!m.isSelf,
    nguoiGui: d.uidFrom != null ? String(d.uidFrom) : null,
    tenNguoiGui: d.dName ? String(d.dName).slice(0, 150) : null,
    loai: loai.slice(0, 30), noiDung, url, thumb,
    ts: ts > 0 ? ts : Date.now()
  };
}

/* ============================== TIN NHẮN: LƯU + ĐẨY ============================== */
/* v10.37: cột CliMsgID/DaXoa do migration_v915 thêm — dò một lần, chưa chạy v915 thì vẫn lưu tin
   bình thường (chỉ không thu hồi / xoá được, màn báo rõ). */
let _coCotV915 = null;
async function coCotV915(pool) {
  if (_coCotV915 == null) {
    const r = (await pool.request().query(`SELECT COL_LENGTH('UserZaloMessages','CliMsgID') AS a, COL_LENGTH('UserZaloMessages','DaXoa') AS b`)).recordset[0];
    _coCotV915 = r.a != null && r.b != null;
  }
  return _coCotV915;
}
/* v10.44: cột TenZalo / LaBanBe / PhanLoai / NhanAnh của migration_v917 — dò một lần (chỉ nhớ khi ĐÃ có,
   để chạy migration xong không phải restart). Chưa chạy v917 thì mọi thứ như v10.43. */
let _coCotV917 = false;
async function coCotV917(pool) {
  if (!_coCotV917) {
    const r = (await pool.request().query(`SELECT COL_LENGTH('UserZaloThreads','TenZalo') AS a, COL_LENGTH('UserZaloThreads','LaBanBe') AS b,
      COL_LENGTH('UserZaloThreads','PhanLoai') AS c, COL_LENGTH('UserZaloThreads','NhanAnh') AS d`)).recordset[0];
    _coCotV917 = r.a != null && r.b != null && r.c != null && r.d != null;
  }
  return _coCotV917;
}
const LA_LINK_NOI_BO = (u) => /^\/api\/zalocanhan\/file\//.test(String(u || ''));

async function luuTin(uid, t, tuyChonLuu) {
  const o = tuyChonLuu || {};
  const pool = await getPool();
  const coV915 = await coCotV915(pool);
  const coV917 = await coCotV917(pool);
  const coV919 = await coCotV919(pool);   // v10.45: tắt thông báo đồng bộ từ Zalo (độc lập với v917 — v919 chỉ cần v914)
  const rq = pool.request()
    .input('u', sql.Int, uid).input('tid', sql.VarChar, t.threadId).input('mid', sql.VarChar, t.msgId)
    .input('cli', sql.VarChar, t.cliMsgId || null)
    .input('tuToi', sql.Bit, t.tuToi ? 1 : 0).input('ng', sql.VarChar, t.nguoiGui).input('ten', sql.NVarChar, t.tenNguoiGui)
    .input('loai', sql.VarChar, t.loai).input('nd', sql.NVarChar, t.noiDung).input('url', sql.NVarChar, t.url)
    .input('thumb', sql.NVarChar, t.thumb).input('ts', sql.BigInt, t.ts)
    .input('urlNoiBo', sql.Bit, LA_LINK_NOI_BO(t.url) ? 1 : 0).input('thumbNoiBo', sql.Bit, LA_LINK_NOI_BO(t.thumb) ? 1 : 0);
  /* Chống trùng hai lớp: (1) cùng MsgID; (2) tin MÌNH gửi qua API đã lưu ngay, khi Zalo vọng lại
     (selfListen) mà MsgID khác dạng thì bắt theo cùng nội dung trong 20 giây.
     v10.37: gặp trùng thì KHÔNG bỏ đi tay không — tin vọng lại từ Zalo mang cliMsgId (và với ảnh là link
     CDN thật), ghi bù vào dòng đã có để sau này thu hồi / xoá được.
     v10.44: link NỘI BỘ (/api/zalocanhan/file/ — bản lưu trên máy chủ, không hết hạn) luôn THẮNG link CDN,
     bất kể bên nào tới trước; dòng trùng trả về ID + cờ Trung để đường API vẫn có tin mà trả cho màn hình. */
  const r = await rq.query(`
    DECLARE @cu BIGINT = (
      SELECT TOP 1 ID FROM UserZaloMessages
      WHERE UserID = @u AND (
        (@mid IS NOT NULL AND MsgID = @mid)
        OR (@tuToi = 1 AND ${o.tuListener ? '1' : '0'} = 1 AND ThreadID = @tid AND TuToi = 1 AND LoaiTin = @loai
            AND ISNULL(NoiDung, N'') = ISNULL(@nd, N'') AND ABS(ThoiGianZalo - @ts) < 20000))
      ORDER BY ID DESC);
    IF @cu IS NOT NULL
    BEGIN
      UPDATE UserZaloMessages SET MsgID = COALESCE(MsgID, @mid)${coV915 ? ', CliMsgID = COALESCE(CliMsgID, @cli)' : ''},
             DinhKemUrl = CASE WHEN @urlNoiBo = 1 THEN @url ELSE COALESCE(DinhKemUrl, @url) END,
             DinhKemThumb = CASE WHEN @thumbNoiBo = 1 THEN @thumb ELSE COALESCE(DinhKemThumb, @thumb) END
      WHERE ID = @cu;
      SELECT @cu AS ID, CAST(1 AS BIT) AS Trung;
    END
    ELSE
      INSERT INTO UserZaloMessages (UserID, ThreadID, MsgID, ${coV915 ? 'CliMsgID, ' : ''}TuToi, NguoiGuiUID, TenNguoiGui, LoaiTin, NoiDung, DinhKemUrl, DinhKemThumb, ThoiGianZalo)
      OUTPUT INSERTED.ID, CAST(0 AS BIT) AS Trung
      VALUES (@u, @tid, @mid, ${coV915 ? '@cli, ' : ''}@tuToi, @ng, @ten, @loai, @nd, @url, @thumb, @ts);`);
  const dong = r.recordset && r.recordset[0] ? r.recordset[0] : null;
  const id = dong ? dong.ID : null;
  if (!id) return null;
  if (dong.Trung) {
    /* Tin vọng lại (listener) / tin cũ đồng bộ trùng tin đã lưu: không có gì mới để đẩy (đồng bộ đếm "lưu mới" theo
       giá trị trả về — trả dòng cũ là đếm sai). Tin gửi qua API mà trùng (Zalo vọng lại TRƯỚC khi API lưu — v10.44
       "tải file lên không hiện lên") thì trả đúng dòng đã có cho màn hình. */
    if (o.tuListener || o.cu) return null;
    console.warn('[zalo-ca-nhan] user ' + uid + ': tin gui qua API da co san (Zalo vong lai truoc) — tra dong ID ' + id);
    return docTinDayDu(pool, uid, Number(id), coV915);
  }

  /* Hội thoại: tên lấy từ tin ĐẾN của chat 1-1 (dName là người đối diện). Tin MÌNH gửi thì dName là
     mình — không được lấy. Nhóm thì tên nhóm tra riêng (dienTenThieu).
     v10.44: dName là TÊN ZALO; tên hiện ở màn = BIỆT DANH (như điện thoại) nếu sale đã đặt. */
  const tenZalo = (!t.tuToi && !t.laNhom) ? t.tenNguoiGui : null;
  const bietDanh = (!t.tuToi && !t.laNhom) ? bietDanhCua(uid, t.nguoiGui) : null;
  const tenThread = bietDanh || tenZalo;
  const them = (!t.tuToi && !o.cu) ? 1 : 0;
  const tomTat = (t.noiDung || '').slice(0, 300);
  const rT = await pool.request()
    .input('u', sql.Int, uid).input('tid', sql.VarChar, t.threadId).input('nhom', sql.Bit, t.laNhom ? 1 : 0)
    .input('ten', sql.NVarChar, tenThread).input('tenZalo', sql.NVarChar, tenZalo).input('bd', sql.NVarChar, bietDanh)
    .input('tom', sql.NVarChar, tomTat).input('ts', sql.BigInt, t.ts).input('them', sql.Int, them)
    .query(`
      UPDATE UserZaloThreads
         SET TinCuoi = CASE WHEN TinCuoiLuc IS NULL OR TinCuoiLuc <= @ts THEN @tom ELSE TinCuoi END,
             TinCuoiLuc = CASE WHEN TinCuoiLuc IS NULL OR TinCuoiLuc <= @ts THEN @ts ELSE TinCuoiLuc END,
             ChuaDoc = ChuaDoc + @them,
             TenHienThi = CASE WHEN @bd IS NOT NULL THEN @bd ELSE COALESCE(TenHienThi, @ten) END,
             ${coV917 ? 'TenZalo = COALESCE(@tenZalo, TenZalo),' : ''}
             CapNhatLuc = SYSDATETIME()
       WHERE UserID = @u AND ThreadID = @tid;
      IF @@ROWCOUNT = 0
        INSERT INTO UserZaloThreads (UserID, ThreadID, LaNhom, TenHienThi, ${coV917 ? 'TenZalo, ' : ''}TinCuoi, TinCuoiLuc, ChuaDoc)
        VALUES (@u, @tid, @nhom, @ten, ${coV917 ? '@tenZalo, ' : ''}@tom, @ts, @them);
      ${(coV917 || coV919) ? `SELECT ${coV917 ? 'NhanAnh' : 'CAST(1 AS BIT) AS NhanAnh'}${coV919 ? ', TatThongBao, TatTBDen' : ''} FROM UserZaloThreads WHERE UserID = @u AND ThreadID = @tid;` : ''}`);
  const dongT = ((coV917 || coV919) && rT.recordset && rT.recordset[0]) ? rT.recordset[0] : null;
  const nhanAnh = dongT ? (dongT.NhanAnh !== false && Number(dongT.NhanAnh) !== 0) : true;
  /* v10.45: hội thoại ĐANG TẮT THÔNG BÁO trên Zalo điện thoại ⇒ KHÔNG đẩy Web Push (đúng như điện thoại).
     Tin vẫn lưu và vẫn hiện trên màn hình; chỉ không báo ra ngoài. Hết hạn tắt thì lại báo như thường. */
  const den = dongT && dongT.TatTBDen != null ? Number(dongT.TatTBDen) : 0;
  const dangTatTB = !!(dongT && coV919 && (dongT.TatThongBao === true || Number(dongT.TatThongBao) === 1) && (den <= 0 || den > Date.now()));

  /* v10.39: ảnh/tệp KHÁCH gửi → tải về máy chủ (chạy nền; tin mình gửi đã có bản tại chỗ rồi).
     v10.44: hội thoại tắt "nhận ảnh" (NhanAnh = 0) thì ảnh/video KHÔNG tải về — tệp (PDF/Excel) vẫn tải. */
  const laMedia = /photo|video/i.test(t.loai);
  if (!t.tuToi && t.url && /photo|file|video|voice/i.test(t.loai) && (nhanAnh || !laMedia)) henTaiDinhKem(uid, Number(id), t.url, t.thumb, /photo/i.test(t.loai));
  const tin = { ID: Number(id), ThreadID: t.threadId, MsgID: t.msgId, CliMsgID: t.cliMsgId || null, TuToi: t.tuToi, NguoiGuiUID: t.nguoiGui,
    TenNguoiGui: tenNguoiHienThi(uid, t.nguoiGui, t.tenNguoiGui), LoaiTin: t.loai, NoiDung: t.noiDung, DinhKemUrl: t.url, DinhKemThumb: t.thumb,
    ThoiGianZalo: t.ts, DaThuHoi: false, DaXoa: false };
  if (!o.imLang) {
    let kq = null;
    try { kq = bus.guiToi([uid], 'zalo-tin-moi', { threadId: t.threadId, laNhom: t.laNhom, tin, them, cu: !!o.cu, tatTB: dangTatTB }); } catch (e) { /* bỏ qua */ }
    /* v10.37 — "thông báo tin nhắn đến": người này KHÔNG mở QLNoiBo (không có kết nối SSE) thì đẩy Web
       Push (cùng hạ tầng chat nội bộ: PushSubscription + VAPID trong .env). Chỉ tin ĐẾN, không phải tin
       cũ đồng bộ, không phải tin mình gửi. Bấm thông báo → mở thẳng tab Zalo đúng hội thoại. */
    if (!t.tuToi && !o.cu && !dangTatTB && kq && kq.khongOnline && kq.khongOnline.length) {
      try {
        const { guiPush } = require('./webpush');
        const ten = tin.TenNguoiGui || 'Zalo';   // v10.44: biệt danh như điện thoại
        guiPush(pool, [uid], {
          title: 'Zalo: ' + ten,
          body: String(t.noiDung || '').slice(0, 120),
          url: '/#KHOHANG/zalo/' + encodeURIComponent(t.threadId),
          tag: 'zalo-' + t.threadId
        }).catch(() => {});
      } catch (e) { /* chưa có webpush — bỏ qua */ }
    }
  }
  return tin;
}

/* v10.44: đọc lại một tin đúng dạng màn hình đang dùng (cùng cột với GET /hoithoai/:tid/tin). */
async function docTinDayDu(pool, uid, id, coV915) {
  const r = (await pool.request().input('u', sql.Int, uid).input('id', sql.BigInt, id)
    .query(`SELECT ID, ThreadID, MsgID, TuToi, NguoiGuiUID, TenNguoiGui, LoaiTin, NoiDung, DinhKemUrl, DinhKemThumb, ThoiGianZalo, DaThuHoi
                   ${coV915 ? ', CliMsgID, DaXoa' : ', CAST(NULL AS VARCHAR(40)) AS CliMsgID, CAST(0 AS BIT) AS DaXoa'}
            FROM UserZaloMessages WHERE UserID = @u AND ID = @id`)).recordset[0];
  if (!r) return null;
  r.ID = Number(r.ID); r.ThoiGianZalo = Number(r.ThoiGianZalo);
  r.TenNguoiGui = tenNguoiHienThi(uid, r.NguoiGuiUID, r.TenNguoiGui);
  return r;
}
/* v10.44: biệt danh (tên gợi nhớ) sale đặt cho một người — từ p.bietDanh (api.getAliasList). Không có thì null. */
function bietDanhCua(uid, zuid) {
  const p = phien.get(Number(uid));
  if (!p || !p.bietDanh || !zuid) return null;
  const bd = p.bietDanh.get(String(zuid));
  const s = bd ? String(bd).trim().slice(0, 150) : '';
  return s || null;
}
function tenNguoiHienThi(uid, zuid, tenGoc) {
  return bietDanhCua(uid, zuid) || tenGoc || null;
}

/* ============================== v10.39: TẢI ẢNH/TỆP KHÁCH GỬI VỀ MÁY CHỦ ==============================
   Nguyen 28/11: *"Ảnh khách gửi cũng lưu server, tôi tự dọn dẹp."* Trước đó chỉ giữ link CDN của Zalo
   (hết hạn là mất). Nay tin ĐẾN có đính kèm → xếp hàng tải về `backend\zalo_files\<userId>\nhan_<ID>.<đuôi>`
   (+ `_t` cho ảnh nhỏ), xong thì đổi DinhKemUrl sang đường nội bộ và báo màn hình. Tuần tự, một tiến
   trình, lỗi thì GIỮ link CDN — không bao giờ làm mất tin. Trần 25 MB/tệp. Tắt bằng ZALO_LUU_DINH_KEM (v10.96: MẶC ĐỊNH nay là TẮT, xem ngay dưới).
   Dọn: xoá file trong thư mục đó; tin tương ứng sẽ hiện "không còn tệp này trên máy chủ". */
const TRAN_TEP_TAI = 25 * 1024 * 1024;
const hangDoiTai = [];
let dangChayHangDoi = false;
/* 🔴 v10.96 — MẶC ĐỊNH ĐỔI THÀNH KHÔNG TẢI (Nguyen 21/12/2026 đổi lại quyết định
   của v10.39: *"ảnh khách gửi cũng lưu server, tôi tự dọn dẹp"*). Ổ đĩa máy chủ đầy thì MỌI chức
   năng tải ảnh chết cùng lúc, không riêng Zalo.

   ĐÁNH ĐỔI PHẢI BIẾT: không tải thì tin chỉ giữ LINK CDN của Zalo — link đó HẾT HẠN,
   nên ảnh khách gửi sẽ MẤT sau một thời gian. Đó chính là lý do v10.39 bật nó lên.
   Ảnh ĐÃ tải về trước đây VẪN CÒN NGUYÊN trong backend\zalo_files\ — bản này KHÔNG xoá gì.
   BẬT LẠI không cần sửa mã: ZALO_LUU_DINH_KEM=1 trong backend\.env */
function batLuuDinhKem() { return String(process.env.ZALO_LUU_DINH_KEM || '0') !== '0'; }
function hostZalo(u) {
  try { const h = new URL(u).hostname.toLowerCase(); return h.endsWith('.zdn.vn') || h.endsWith('.zadn.vn') || h === 'zalo.me' || h.endsWith('.zalo.me') || h.endsWith('.zaloapp.com'); }
  catch (e) { return false; }
}
function duoiTheoKieu(kieu, url) {
  const k = String(kieu || '').toLowerCase();
  const bang = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3', 'audio/aac': 'aac', 'audio/mp4': 'm4a' };
  for (const key of Object.keys(bang)) if (k.startsWith(key)) return bang[key];
  const m = String(url || '').match(/\.([A-Za-z0-9]{1,5})(?:\?|$)/);
  return m ? m[1].toLowerCase() : 'bin';
}
async function taiMotUrl(url) {
  const r = await fetch(url, { headers: { Referer: 'https://chat.zalo.me/', 'User-Agent': 'Mozilla/5.0' }, redirect: 'follow' });
  if (!r.ok) throw new Error('Zalo trả HTTP ' + r.status);
  const bao = Number(r.headers.get('content-length') || 0);
  if (bao > TRAN_TEP_TAI) throw new Error('tệp quá ' + Math.round(TRAN_TEP_TAI / 1048576) + ' MB');
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > TRAN_TEP_TAI) throw new Error('tệp quá lớn');
  if (!buf.length) throw new Error('tệp rỗng');
  return { buf, kieu: r.headers.get('content-type') || '' };
}
function henTaiDinhKem(uid, id, url, thumb, laAnh) {
  if (!batLuuDinhKem() || !url || !hostZalo(url)) return;
  hangDoiTai.push({ uid, id, url, thumb, laAnh });
  if (!dangChayHangDoi) chayHangDoiTai();
}
async function chayHangDoiTai() {
  dangChayHangDoi = true;
  while (hangDoiTai.length) {
    const v = hangDoiTai.shift();
    try { await taiMotDinhKem(v); }
    catch (e) { console.warn('[zalo-ca-nhan] khong tai duoc dinh kem tin ' + v.id + ': ' + moTaLoi(e) + ' — giu link CDN'); }
  }
  dangChayHangDoi = false;
}
async function taiMotDinhKem(v) {
  const thuMuc = path.join(THU_MUC_FILE, String(v.uid));
  await fs.promises.mkdir(thuMuc, { recursive: true });
  const { buf, kieu } = await taiMotUrl(v.url);
  const ten = 'nhan_' + v.id + '.' + duoiTheoKieu(kieu, v.url);
  await fs.promises.writeFile(path.join(thuMuc, ten), buf);
  let tenThumb = null;
  if (v.laAnh && v.thumb && v.thumb !== v.url && hostZalo(v.thumb)) {
    try {
      const t = await taiMotUrl(v.thumb);
      tenThumb = 'nhan_' + v.id + '_t.' + duoiTheoKieu(t.kieu, v.thumb);
      await fs.promises.writeFile(path.join(thuMuc, tenThumb), t.buf);
    } catch (e) { tenThumb = null; }
  }
  const url = '/api/zalocanhan/file/' + encodeURIComponent(ten);
  const thumb = tenThumb ? '/api/zalocanhan/file/' + encodeURIComponent(tenThumb) : (v.laAnh ? url : null);
  const pool = await getPool();
  await pool.request().input('u', sql.Int, v.uid).input('id', sql.BigInt, v.id).input('url', sql.NVarChar, url).input('thumb', sql.NVarChar, thumb)
    .query('UPDATE UserZaloMessages SET DinhKemUrl = @url, DinhKemThumb = COALESCE(@thumb, DinhKemThumb) WHERE UserID = @u AND ID = @id');
  try { bus.guiToi([v.uid], 'zalo-dinh-kem', { id: Number(v.id), url, thumb }); } catch (e) { /* bỏ qua */ }
}

/* ============================== v10.37: THU HỒI / XOÁ ============================== */
async function docTin(uid, id) {
  const pool = await getPool();
  const coV915 = await coCotV915(pool);
  const r = (await pool.request().input('u', sql.Int, uid).input('id', sql.BigInt, id)
    .query(`SELECT ID, ThreadID, MsgID, ${coV915 ? 'CliMsgID, DaXoa, ' : ''}TuToi, NguoiGuiUID, DaThuHoi
            FROM UserZaloMessages WHERE UserID = @u AND ID = @id`)).recordset[0];
  if (!r) throw new Error('Không tìm thấy tin này.');
  if (!coV915) throw new Error('Chưa chạy migration_v915 (cột CliMsgID) — chưa thu hồi / xoá được.');
  return r;
}
async function laNhomCua(uid, threadId) {
  const pool = await getPool();
  const r = (await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, threadId)
    .query('SELECT LaNhom FROM UserZaloThreads WHERE UserID = @u AND ThreadID = @tid')).recordset[0];
  return !!(r && r.LaNhom);
}
/* Thu hồi = gỡ ở CẢ HAI phía (Zalo "Thu hồi"). Chỉ tin MÌNH gửi; Zalo giới hạn thời gian, hết hạn
   thì Zalo trả lỗi và ta chuyển nguyên văn về màn hình. */
async function thuHoi(userId, id) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  const r = await docTin(uid, id);
  if (!r.TuToi) throw new Error('Chỉ thu hồi được tin do CHÍNH MÌNH gửi. Tin của khách thì chỉ xoá được ở phía mình.');
  if (r.DaThuHoi) return { daThuHoi: true };
  if (!r.MsgID) throw new Error('Tin này chưa có mã của Zalo (gửi lỗi?) — không thu hồi được.');
  const type = (await laNhomCua(uid, r.ThreadID)) ? LOAI_NHOM : LOAI_NGUOI;
  /* Thiếu cliMsgId (tin cũ trước v10.37, hoặc Zalo không vọng lại) thì thử bằng chính msgId — Zalo
     chấp nhận hay không là do Zalo; lỗi nói thẳng, không giả vờ đã thu hồi. */
  await p.api.undo({ msgId: r.MsgID, cliMsgId: r.CliMsgID || r.MsgID }, String(r.ThreadID), type);
  const pool = await getPool();
  await pool.request().input('u', sql.Int, uid).input('id', sql.BigInt, id)
    .query('UPDATE UserZaloMessages SET DaThuHoi = 1 WHERE UserID = @u AND ID = @id');
  try { bus.guiToi([uid], 'zalo-thu-hoi', { threadId: r.ThreadID, id: Number(id) }); } catch (e) { /* bỏ qua */ }
  return { daThuHoi: true };
}
/* Xoá PHÍA TÔI = chỉ mất ở tài khoản của sale (Zalo "Xoá chỉ ở phía tôi"); khách vẫn thấy. Dùng được
   với cả tin của khách lẫn tin của mình. Trong CSDL đánh dấu DaXoa, không xoá dòng. */
async function xoaPhiaToi(userId, id) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  const r = await docTin(uid, id);
  if (r.DaXoa) return { daXoa: true };
  const type = (await laNhomCua(uid, r.ThreadID)) ? LOAI_NHOM : LOAI_NGUOI;
  if (r.MsgID) {
    try {
      await p.api.deleteMessage({ data: { cliMsgId: r.CliMsgID || r.MsgID, msgId: r.MsgID, uidFrom: r.NguoiGuiUID || (r.TuToi ? p.uidZalo : '') },
        threadId: String(r.ThreadID), type }, true);
    } catch (e) {
      /* Zalo từ chối (tin quá cũ / đã xoá trên điện thoại) vẫn cho xoá ở QLNoiBo — đây là "phía tôi". */
      console.warn('[zalo-ca-nhan] deleteMessage: ' + moTaLoi(e));
    }
  }
  const pool = await getPool();
  await pool.request().input('u', sql.Int, uid).input('id', sql.BigInt, id)
    .query('UPDATE UserZaloMessages SET DaXoa = 1 WHERE UserID = @u AND ID = @id');
  try { bus.guiToi([uid], 'zalo-xoa', { threadId: r.ThreadID, id: Number(id) }); } catch (e) { /* bỏ qua */ }
  return { daXoa: true };
}

/* ============================== v10.37: ĐỒNG BỘ LẠI ============================== */
/* Kéo lại tin gần đây từ máy chủ Zalo (đúng cách Zalo Web làm khi mở) + điền tên thiếu + tải lại
   danh bạ. ⚠️ Đây là đồng bộ TỪ MÁY CHỦ ZALO, không phải từ điện thoại: lịch sử cũ hơn mà Zalo không
   còn giữ cho web thì không kéo được bằng đường này (Zalo PC có "Đồng bộ từ điện thoại" vì điện
   thoại tự đẩy lên — không có API cho việc đó). Nói thẳng ở màn hình. */
async function dongBoLai(userId) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  const L = p.api.listener;
  try { L.requestOldMessages(LOAI_NGUOI); L.requestOldMessages(LOAI_NHOM); } catch (e) { ghiLoi(uid, 'dong-bo', e); }
  taiBanBe(uid).catch(e => ghiLoi(uid, 'danh-ba', e));
  setTimeout(() => dienTenThieu(uid).catch(() => {}), 6000);
  setTimeout(() => dongBoBietDanh(uid).catch(e => ghiLoi(uid, 'biet-danh', e)), 9000);   // v10.44
  return { ok: true };
}

/* ============================== v10.38: ĐỒNG BỘ TỪ ĐIỆN THOẠI ==============================
   Nguyen 27/11: *"Zalo có chức năng đồng bộ tin nhắn từ điện thoại, khi yêu cầu sẽ thông báo về điện
   thoại và tiến hành đồng bộ."* — đúng: Zalo Web có "Đồng bộ tin nhắn", và zca-js **2.4.0** (phát hành
   23/11/2026, PR #403) mới có `api.syncMessages()` làm đúng việc đó: gửi yêu cầu → điện thoại hiện hộp
   xác nhận (tên thiết bị = deviceName) → điện thoại đẩy hội thoại + tin nhắn (protobuf, zstd) → giải
   mã → trả về. Điện thoại phải MỞ Zalo và bấm xác nhận trong 2 phút.
   Bản 2.3.0 KHÔNG có hàm này — máy chủ phải `npm install zca-js@latest` (≥ 2.4.0).

   Mỗi người một lượt đồng bộ, tiến độ giữ trong RAM (`p.dongBo`) và đẩy SSE 'zalo-dong-bo' để màn
   hình hiện "hãy xác nhận trên điện thoại…" / "đã nhận N tin". Tin nhận về đi qua luuTin() như tin
   thường (chống trùng theo MsgID; tin không có mã toàn cục thì khoá 'c<cliMsgId>' như thư viện làm),
   KHÔNG cộng chưa đọc, KHÔNG đẩy từng tin (imLang) — xong mới bảo màn hình tải lại. */
function tomTatDongBo(db) {
  if (!db) return { dangChay: false, buoc: 'khong' };
  return { dangChay: db.dangChay, buoc: db.buoc, chu: db.chu, tongHoiThoai: db.tongHoiThoai, daHoiThoai: db.daHoiThoai,
    soTin: db.soTin, daLuu: db.daLuu, boQua: db.boQua, loiZalo: db.loiZalo, loi: db.loi, soNgay: db.soNgay, batDau: db.batDau, ketThuc: db.ketThuc };
}
/* Tin của giao thức đồng bộ (SyncedMessage) → dạng phẳng của luuTin(). Khác tin listener ở chỗ:
   msgId có thể là "0" (điện thoại không có mã toàn cục), người gửi có thể null, đính kèm nằm ở
   meta.attachs[], nội dung tin kiểu khác là CHUỖI JSON. */
function chuanHoaTinDongBo(p, threadId, laNhom, m) {
  if (!m) return null;
  const msgId = (m.msgId != null && String(m.msgId) !== '0') ? String(m.msgId) : (m.cliMsgId != null && String(m.cliMsgId) !== '0' ? 'c' + String(m.cliMsgId) : null);
  if (!msgId) return null;
  const uidFrom = m.uidFrom != null ? String(m.uidFrom) : null;
  let tuToi;
  if (uidFrom) tuToi = uidFrom === String(p.uidZalo || '');
  else tuToi = Number(m.status) === 3;                         // SyncMessageStatus.Sent — không biết người gửi thì dựa trạng thái
  if (!laNhom && uidFrom && uidFrom === String(threadId)) tuToi = false;
  const a = m.meta && Array.isArray(m.meta.attachs) ? m.meta.attachs[0] : null;
  let loai = 'text', noiDung = String(m.content == null ? '' : m.content), url = null, thumb = null;
  const laAnhTheo = (x) => !!(x && (x.thumb || /\.(jpe?g|png|gif|webp)(\?|$)/i.test(x.href || '') || /photo|image/i.test(x.type || '')));
  /* v10.44: thông báo thu hồi trong gói đồng bộ (msgType chat.undo, content là chuỗi JSON {globalMsgId…}) */
  if (/^chat\.undo$/i.test(String(m.msgType || '')) || (/^\s*\{/.test(noiDung) && /"globalMsgId"/.test(noiDung) && /"deleteMsg"/.test(noiDung))) {
    let o = null;
    try { o = JSON.parse(noiDung); } catch (e) { o = null; }
    return { laThuHoi: true, threadId: String(threadId), laNhom: !!laNhom, midThuHoi: maTinBiThuHoi(o), cliThuHoi: (o && o.cliMsgId != null) ? String(o.cliMsgId) : null };
  }
  if (a && (a.href || a.thumb)) {
    url = a.href || null; thumb = a.thumb || null;
    loai = laAnhTheo(a) ? 'chat.photo' : 'share.file';
    noiDung = a.title || (loai === 'chat.photo' ? '[Ảnh]' : '[Tệp]');
  } else if (laCuocGoi('', noiDung)) {        // v10.43: content chuỗi "sendBubbleMessage" từ điện thoại
    loai = 'chat.call'; noiDung = chuCuocGoi(null);
    ghiMauTinLa(p && p.uid != null ? p.uid : null, { msgType: m.msgType, content: m.content, meta: m.meta, nguon: 'dong-bo' }, 'cuoc-goi-dong-bo');
  } else if (/^\s*\{/.test(noiDung)) {
    try {
      const o = JSON.parse(noiDung);
      if (o && typeof o === 'object') {
        if (laCuocGoi('', o)) { loai = 'chat.call'; noiDung = chuCuocGoi(o); ghiMauTinLa(p && p.uid != null ? p.uid : null, { msgType: m.msgType, content: o, meta: m.meta, nguon: 'dong-bo' }, 'cuoc-goi-dong-bo'); }   // v10.43
        else if (o.href || o.thumb) { url = o.href || null; thumb = o.thumb || null; loai = laAnhTheo(o) ? 'chat.photo' : 'share.file'; noiDung = o.title || (loai === 'chat.photo' ? '[Ảnh]' : '[Tệp]'); }
        else if (o.catId != null || o.id != null) { loai = 'chat.sticker'; noiDung = '[Sticker]'; }
        else { loai = 'khac'; noiDung = o.title || o.description || o.msg || '[Tin kiểu khác]'; }
      }
    } catch (e) { /* không phải JSON — giữ nguyên chữ */ }
  }
  return {
    threadId: String(threadId), laNhom: !!laNhom, msgId, cliMsgId: m.cliMsgId != null && String(m.cliMsgId) !== '0' ? String(m.cliMsgId) : null,
    tuToi, nguoiGui: uidFrom, tenNguoiGui: null, loai: loai.slice(0, 30), noiDung, url, thumb,
    ts: Number(m.ts) > 0 ? Number(m.ts) : Date.now()
  };
}
async function dongBoTuDienThoai(userId, tuyChonDB) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  if (typeof p.api.syncMessages !== 'function') {
    throw new Error('zca-js trên máy chủ chưa có syncMessages (cần bản ≥ 2.4.0, phát hành 23/11/2026). Chạy trên máy chủ: '
      + 'cd /d D:\\QLSX\\backend && npm install zca-js@latest  rồi pm2 restart qlnoibo.');
  }
  if (p.dongBo && p.dongBo.dangChay) return tomTatDongBo(p.dongBo);
  const soNgay = Math.min(Math.max(Number(tuyChonDB && tuyChonDB.soNgay) || 14, 1), 365);
  const tu = new Date(); tu.setHours(0, 0, 0, 0); tu.setDate(tu.getDate() - soNgay);
  const db = { dangChay: true, buoc: 'bat-dau', chu: 'Đang gửi yêu cầu tới điện thoại…', tongHoiThoai: 0, daHoiThoai: 0,
    soTin: 0, daLuu: 0, boQua: 0, loiZalo: 0, loi: null, soNgay, batDau: Date.now(), ketThuc: null };
  p.dongBo = db;
  const bao = () => { try { bus.guiToi([uid], 'zalo-dong-bo', tomTatDongBo(db)); } catch (e) { /* bỏ qua */ } };
  bao();
  (async () => {
    try {
      const kq = await p.api.syncMessages({
        from: tu.getTime(),
        deviceName: 'QLNoiBo (máy chủ)',           // tên hiện trên điện thoại lúc hỏi xác nhận
        confirmTimeout: 120000,
        onProgress: (pr) => {
          try {
            if (!pr) return;
            if (pr.type === 'device_status') {
              const E = (Z && Z.SyncDeviceStatus) || {};
              const ten = E[pr.status] || String(pr.status);
              db.buoc = 'dien-thoai';
              db.chu = /WaitingConfirm/i.test(ten) ? '📱 Mở Zalo trên điện thoại và bấm XÁC NHẬN đồng bộ (trong 2 phút)…' : 'Điện thoại: ' + ten;
            } else if (pr.type === 'conversations') {
              db.buoc = 'hoi-thoai'; db.tongHoiThoai = Number(pr.total) || 0;
              db.chu = 'Điện thoại gửi ' + db.tongHoiThoai + ' hội thoại, đang nhận tin…';
            } else {
              db.buoc = 'tin'; db.daHoiThoai = Number(pr.conversations) || 0; db.tongHoiThoai = Number(pr.totalConversations) || db.tongHoiThoai; db.soTin = Number(pr.messages) || 0;
              db.chu = 'Đã nhận ' + db.soTin + ' tin (' + db.daHoiThoai + '/' + db.tongHoiThoai + ' hội thoại)…';
            }
            bao();
          } catch (e) { /* bỏ qua */ }
        }
      });
      db.buoc = 'luu'; db.chu = 'Đang lưu vào QLNoiBo…'; bao();
      let daLuu = 0, boQua = 0;
      for (const ht of (kq && kq.conversations) || []) {
        if (!ht || !ht.threadId) { boQua++; continue; }
        const laNhom = Number(ht.type) === LOAI_NHOM;
        const thuHoiSau = [];   // v10.44: đánh dấu thu hồi SAU khi đã lưu hết tin của hội thoại (tin bị thu hồi có thể đến sau thông báo)
        for (const m of ht.messages || []) {
          const t = chuanHoaTinDongBo(p, ht.threadId, laNhom, m);
          if (!t) continue;
          if (t.laThuHoi) { thuHoiSau.push(t); continue; }
          try { if (await luuTin(uid, t, { cu: true, tuListener: false, imLang: true })) daLuu++; }
          catch (e) { /* một tin hỏng không chặn cả đợt */ }
        }
        for (const t of thuHoiSau) { try { await danhDauThuHoi(uid, t.midThuHoi, t.cliThuHoi, true); } catch (e) { /* bỏ qua */ } }
      }
      db.daLuu = daLuu; db.boQua = boQua; db.loiZalo = (kq && kq.errors ? kq.errors.length : 0);
      db.buoc = 'xong';
      db.chu = 'Xong: nhận ' + db.soTin + ' tin, lưu mới ' + daLuu + ' tin' + (boQua ? ', bỏ ' + boQua + ' hội thoại không nhận diện được' : '') + (db.loiZalo ? ', ' + db.loiZalo + ' phần điện thoại gửi lỗi' : '') + '.';
      setTimeout(() => dienTenThieu(uid).catch(() => {}), 1500);
      setTimeout(() => dongBoBietDanh(uid).catch(() => {}), 3000);   // v10.44: tên như điện thoại cho hội thoại mới kéo về
    } catch (e) {
      db.buoc = 'loi'; db.loi = moTaLoi(e); db.chu = 'Không đồng bộ được: ' + db.loi;
      ghiLoi(uid, 'dong-bo-dien-thoai', e);
    } finally { db.dangChay = false; db.ketThuc = Date.now(); bao(); }
  })();
  return tomTatDongBo(db);
}
function trangThaiDongBo(userId) {
  const uid = laySoUser(userId);
  const p = phien.get(uid);
  return tomTatDongBo(p && p.dongBo);
}

/* Tổng chưa đọc — cho bong bóng ngoài màn hình. */
async function tongChuaDoc(userId) {
  const uid = laySoUser(userId);
  const pool = await getPool();
  const r = (await pool.request().input('u', sql.Int, uid)
    .query('SELECT ISNULL(SUM(ChuaDoc), 0) AS Tong, COUNT(CASE WHEN ChuaDoc > 0 THEN 1 END) AS SoHoiThoai FROM UserZaloThreads WHERE UserID = @u')).recordset[0];
  return { tong: Number(r.Tong) || 0, soHoiThoai: Number(r.SoHoiThoai) || 0 };
}

async function xuLyTin(uid, m, cu) {
  const t = chuanHoaTin(m, uid);   // v10.43: uid để ghi mẫu thô tin lạ (cuộc gọi…) vào zalo_files/mau_tin_la.jsonl
  if (!t.threadId) return;
  /* v10.44: "chat.undo" là THÔNG BÁO thu hồi (mẫu thật 1/12) — đến cả qua 'message'/'old_messages' chứ không chỉ
     sự kiện 'undo'. Đánh dấu tin bị thu hồi, không lưu thành tin mới "[chat.undo]". */
  if (t.laThuHoi) { await danhDauThuHoi(uid, t.midThuHoi, t.cliThuHoi, !!cu); return; }
  await luuTin(uid, t, { cu: !!cu, tuListener: true });
}

/* Đánh dấu DaThuHoi cho tin có MsgID = mã toàn cục (hoặc CliMsgID / 'c<cliMsgId>' với tin đồng bộ từ điện thoại).
   Tin thu hồi CỦA KHÁCH vẫn hiện "Tin nhắn đã được thu hồi" đúng chỗ. imLang: không đẩy SSE (đồng bộ hàng loạt). */
async function danhDauThuHoi(uid, mid, cli, imLang) {
  if (!mid && !cli) return null;
  const pool = await getPool();
  const coV915 = await coCotV915(pool);
  const r = await pool.request().input('u', sql.Int, uid).input('mid', sql.VarChar, mid || null).input('cli', sql.VarChar, cli || null)
    .query(`UPDATE UserZaloMessages SET DaThuHoi = 1 OUTPUT INSERTED.ID, INSERTED.ThreadID
            WHERE UserID = @u AND DaThuHoi = 0 AND (
              (@mid IS NOT NULL AND MsgID = @mid)
              OR (@cli IS NOT NULL AND (MsgID = 'c' + @cli${coV915 ? ' OR CliMsgID = @cli' : ''})))`);
  const row = r.recordset && r.recordset[0];
  if (row && !imLang) { try { bus.guiToi([uid], 'zalo-thu-hoi', { threadId: row.ThreadID, id: Number(row.ID) }); } catch (e) { /* bỏ qua */ } }
  return row || null;
}
async function xuLyThuHoi(uid, u) {
  const d = (u && u.data) || {};
  const c = d.content || {};
  /* Undo của zca-js: data.content.globalMsgId / cliMsgId trỏ tới tin bị thu hồi. */
  await danhDauThuHoi(uid, maTinBiThuHoi(c), c.cliMsgId != null ? String(c.cliMsgId) : null, false);
}

/* ============================== TÊN / ẢNH HỘI THOẠI ============================== */
async function dienTenThieu(uid) {
  const p = phien.get(uid);
  if (!p || !p.api) return;
  const pool = await getPool();
  const thieu = (await pool.request().input('u', sql.Int, uid)
    .query(`SELECT TOP 60 ThreadID, LaNhom FROM UserZaloThreads WHERE UserID = @u AND (TenHienThi IS NULL OR AnhDaiDien IS NULL) ORDER BY TinCuoiLuc DESC`)).recordset;
  const nguoi = thieu.filter(x => !x.LaNhom).map(x => x.ThreadID);
  const nhom = thieu.filter(x => x.LaNhom).map(x => x.ThreadID);
  const coV917 = await coCotV917(pool);
  const capNhat = async (tid, ten, anh, tenZalo) => {
    if (!ten && !anh) return;
    await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, tid)
      .input('ten', sql.NVarChar, ten || null).input('anh', sql.NVarChar, anh || null).input('tz', sql.NVarChar, tenZalo || null)
      .query(`UPDATE UserZaloThreads SET TenHienThi = COALESCE(TenHienThi, @ten), AnhDaiDien = COALESCE(AnhDaiDien, @anh)${coV917 ? ', TenZalo = COALESCE(TenZalo, @tz)' : ''} WHERE UserID = @u AND ThreadID = @tid`);
  };
  if (nguoi.length) {
    try {
      const r = await p.api.getUserInfo(nguoi);
      const hs = (r && r.changed_profiles) || {};
      for (const tid of nguoi) {
        const h = hs[tid] || hs[tid + '_0'] || null;
        const tz = h ? (h.displayName || h.zaloName || null) : null;
        if (h) await capNhat(tid, tenNguoiHienThi(uid, tid, tz), h.avatar || null, tz);   // v10.44: biệt danh trước, tên Zalo gốc giữ ở TenZalo
      }
    } catch (e) { ghiLoi(uid, 'ten-nguoi', e); }
  }
  for (const gid of nhom) {
    try {
      const r = await p.api.getGroupInfo(gid);
      const g = r && r.gridInfoMap ? r.gridInfoMap[gid] : null;
      if (g) await capNhat(gid, g.name || null, g.avt || g.fullAvt || null);
    } catch (e) { ghiLoi(uid, 'ten-nhom', e); }
  }
  if (thieu.length) baoTrangThai(uid);
}

/* ============================== v10.44: BIỆT DANH (tên như trên điện thoại) ==============================
   Nguyen 1/12: *"Tên đang không đồng bộ với zalo trên điện thoại."* Điện thoại hiện tên gợi nhớ (alias) mà sale
   đặt cho từng người; QLNoiBo chỉ có tên Zalo (dName / getUserInfo / getAllFriends). zca-js có api.getAliasList
   (userId, alias — trang 100 người). Đọc hết các trang vào p.bietDanh, rồi ghi đè TenHienThi của hội thoại 1-1
   (tên Zalo gốc giữ ở TenZalo nếu đã chạy migration_v917; bỏ biệt danh thì trả lại TenZalo). Thư viện cũ không có
   hàm này thì bỏ qua, không lỗi. Gọi lúc nối xong, lúc Đồng bộ, và mỗi 6 giờ. */
const BIET_DANH_TUOI_MS = 5 * 60e3;   // bản đồ biệt danh còn "tươi" trong 5 phút — không hỏi Zalo hai lần cho một đợt (connect, Đồng bộ, Đồng bộ tên)
async function taiBietDanh(uid, epMoi) {
  const p = phien.get(uid);
  if (!p || !p.api) return null;
  if (!epMoi && p.bietDanh && Date.now() - p.bietDanhLuc < BIET_DANH_TUOI_MS) return p.bietDanh;
  if (typeof p.api.getAliasList !== 'function') { p.bietDanh = p.bietDanh || new Map(); p.bietDanhLuc = Date.now(); return p.bietDanh; }
  const map = new Map();
  for (let trang = 1; trang <= 50; trang++) {
    const r = await p.api.getAliasList(100, trang);
    const ds = (r && Array.isArray(r.items)) ? r.items : [];
    for (const it of ds) { if (it && it.userId != null && it.alias) map.set(String(it.userId), String(it.alias).trim()); }
    if (ds.length < 100) break;
  }
  p.bietDanh = map; p.bietDanhLuc = Date.now();
  return map;
}
async function dongBoBietDanh(uid) {
  const p = phien.get(uid);
  if (!p || !p.api) return { daDoi: 0 };
  const map = await taiBietDanh(uid);
  if (!map) return { daDoi: 0 };
  const pool = await getPool();
  const coV917 = await coCotV917(pool);
  const ds = (await pool.request().input('u', sql.Int, uid)
    .query(`SELECT ThreadID, TenHienThi${coV917 ? ', TenZalo' : ''} FROM UserZaloThreads WHERE UserID = @u AND LaNhom = 0`)).recordset;
  let daDoi = 0;
  for (const h of ds) {
    const bd = map.get(String(h.ThreadID)) || null;
    let tenMoi = null;
    if (bd) tenMoi = bd;
    else if (coV917 && h.TenZalo && h.TenHienThi !== h.TenZalo && map.size) tenMoi = h.TenZalo;   // đã bỏ biệt danh ⇒ về tên Zalo
    if (!tenMoi || tenMoi === h.TenHienThi) continue;
    await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, h.ThreadID).input('ten', sql.NVarChar, tenMoi.slice(0, 150))
      .query(`UPDATE UserZaloThreads SET TenHienThi = @ten${coV917 ? ', TenZalo = COALESCE(TenZalo, CASE WHEN @ten <> ISNULL(TenHienThi, N\'\') THEN TenHienThi END)' : ''} WHERE UserID = @u AND ThreadID = @tid`);
    daDoi++;
  }
  /* Ưu tiên / Khác: hội thoại mới sinh sau lúc tải danh bạ (tin cũ kéo về, tin đến) chưa có LaBanBe — ghi lại ở đây
     (chỉ CSDL, rẻ); danh bạ quá 30 phút thì tải lại (taiBanBe tự gọi dongBoBanBe). */
  if (!p.banBe || Date.now() - p.banBeLuc > 30 * 60e3) await taiBanBe(uid);
  else await dongBoBanBe(uid);
  if (daDoi) baoTrangThai(uid);
  return { daDoi, soBietDanh: map.size };
}
function henDongBoBietDanh(uid) {
  const p = phien.get(uid);
  if (!p) return;
  if (p.henBietDanh) clearInterval(p.henBietDanh);
  p.henBietDanh = setInterval(() => {
    if (!p.api) return;
    /* v10.45: NỐI TIẾP, không bắn song song — nguyên tắc số 1 của file này là không dội vào Zalo (getAliasList tới
       50 trang + getAllFriends rồi mới tới 4 lời gọi trạng thái). Lúc nối cũng đã giãn 12s / 20s. */
    dongBoBietDanh(uid).catch(e => ghiLoi(uid, 'biet-danh', e))
      .then(() => dongBoTrangThaiZalo(uid).catch(e => ghiLoi(uid, 'trang-thai-zalo', e)));
  }, 6 * 60 * 60e3);
  if (p.henBietDanh.unref) p.henBietDanh.unref();
}

/* ============================== v10.45: TRẠNG THÁI NGUYÊN BẢN TỪ ZALO ĐIỆN THOẠI ==============================
   Nguyen 1/12: *"Nên đồng bộ các trạng thái nguyên bản từ Zalo mobile như tắt thông báo, tên, phân loại ưu tiên hay
   khác. Khi Zalo mobile như nào đồng bộ sang như thế."* — bốn trạng thái Zalo CHO ĐỌC (đã tra src/apis.ts 1/12):
     getMute() → {chatEntries, groupChatEntries: [{id, duration, startTime, systemTime, currentTime, muteMode}]}
     getPinConversations() → {conversations: [threadId]}          (ghim)
     getLabels() → {labelData: [{id, text, color, emoji, conversations: [threadId]}]}   ← "Phân loại" của Zalo
     getArchivedChatList() → {items: […]}                          (lưu trữ — Zalo chưa nêu rõ dạng item)
   🔴 MỘT CHIỀU: chỉ ĐỌC. setMute / setPinnedConversations / updateLabels CÓ trong thư viện nhưng KHÔNG dùng — mỗi
   lệnh ghi lên tài khoản Zalo cá nhân là thêm rủi ro khoá, mà đổi trên điện thoại thì tiện hơn.
   Thiếu hàm (zca-js cũ) / Zalo trả lỗi ở MỘT mục thì ba mục kia vẫn đồng bộ — mỗi mục một try/catch riêng.
   ĐƠN VỊ THỜI GIAN của getMute không có tài liệu (giây hay mili-giây) ⇒ KHÔNG đoán: so bằng chính `currentTime`/
   `systemTime` mà Zalo trả trong cùng bản ghi, rồi mới quy ra ms để lưu. */
function msEpoch(x) {
  const n = Number(x) || 0;
  if (!(n > 0)) return 0;
  return n < 1e11 ? Math.round(n * 1000) : Math.round(n);   // < 1e11 ≈ trước năm 5138 nếu là giây ⇒ là giây
}
function docMotMuc(e) {
  if (!e || e.id == null) return null;
  const batDau = Number(e.startTime) || 0;
  const dai = Number(e.duration);
  const bayGio = Number(e.currentTime) || Number(e.systemTime) || 0;
  const vinhVien = !(dai > 0);                       // -1 / 0 / thiếu = tắt tới khi bật lại
  const het = vinhVien ? 0 : batDau + dai;
  if (!vinhVien && bayGio > 0 && het <= bayGio) return null;   // đã hết hạn tắt ⇒ coi như không tắt
  return { id: String(e.id), den: vinhVien ? null : msEpoch(het) };
}
async function dongBoTrangThaiZalo(userId) {
  const uid = laySoUser(userId);
  const p = phien.get(uid);
  if (!p || !p.api) return { boQua: 'chưa nối' };
  const pool = await getPool();
  if (!(await coCotV919(pool))) return { boQua: 'chưa chạy migration_v919' };
  const kq = { tatTB: 0, ghim: 0, nhan: 0, luuTru: 0, loi: [] };

  const tatTB = new Map();
  try {
    if (typeof p.api.getMute !== 'function') throw new Error('zca-js chưa có getMute (bản cũ)');
    const r = await p.api.getMute();
    for (const e of [].concat((r && r.chatEntries) || [], (r && r.groupChatEntries) || [])) {
      const m = docMotMuc(e);
      if (m) tatTB.set(m.id, m.den);
    }
    kq.tatTB = tatTB.size;
  } catch (e) { kq.loi.push('tắt thông báo: ' + moTaLoi(e)); }

  let ghim = null;
  try {
    if (typeof p.api.getPinConversations !== 'function') throw new Error('zca-js chưa có getPinConversations (bản cũ)');
    const r = await p.api.getPinConversations();
    ghim = new Set(((r && r.conversations) || []).map(x => String(x)));
    kq.ghim = ghim.size;
  } catch (e) { kq.loi.push('ghim: ' + moTaLoi(e)); }

  /* Nhãn "Phân loại" của Zalo: một nhãn chứa nhiều hội thoại ⇒ lật ngược thành threadId → [nhãn]. */
  let nhan = null;
  try {
    if (typeof p.api.getLabels !== 'function') throw new Error('zca-js chưa có getLabels (bản cũ)');
    const r = await p.api.getLabels();
    nhan = new Map();
    for (const l of (r && r.labelData) || []) {
      const ten = String((l && l.text) || '').trim().slice(0, 40);   // tên nhãn dài thì cắt — cột NhanZalo 400 ký tự
      for (const tid of (l && l.conversations) || []) {
        const k = String(tid);
        if (!nhan.has(k)) nhan.set(k, []);
        const ds = nhan.get(k);
        /* ⚠️ KHÔNG cắt chuỗi JSON ở cuối (cắt giữa object ⇒ JSON.parse ở màn hình ném ⇒ MẤT SẠCH nhãn của hội thoại
           đó, im lặng — rà chéo 1/12). Thêm từng nhãn và chỉ nhận khi JSON vẫn nằm trong 400 ký tự. */
        if (ds.length >= 3) continue;                      // màn hình cũng chỉ vẽ 3 chip
        const thu = ds.concat([{ id: Number(l.id) || 0, ten, mau: l.color || null, emoji: l.emoji || null }]);
        if (JSON.stringify(thu).length <= 400) nhan.set(k, thu);
      }
    }
    kq.nhan = nhan.size;
  } catch (e) { kq.loi.push('phân loại: ' + moTaLoi(e)); }

  /* Lưu trữ: zca-js ghi rõ "items: unknown[] — @TODO check type" ⇒ KHÔNG đoán khoá; chỉ nhận dạng đã biết
     (chuỗi id, hoặc object có id/threadId/conversationId); dạng lạ thì bỏ qua và nói ra, không ghi bừa. */
  let luuTru = null;
  try {
    if (typeof p.api.getArchivedChatList !== 'function') throw new Error('zca-js chưa có getArchivedChatList (bản cũ)');
    const r = await p.api.getArchivedChatList();
    const ds = (r && r.items) || [];
    luuTru = new Set();
    let la = 0;
    for (const it of ds) {
      if (typeof it === 'string' || typeof it === 'number') { luuTru.add(String(it)); continue; }
      const id = it && (it.id != null ? it.id : (it.threadId != null ? it.threadId : it.conversationId));
      if (id != null) luuTru.add(String(id)); else la++;
    }
    kq.luuTru = luuTru.size;
    if (la) { kq.loi.push('lưu trữ: ' + la + ' mục dạng lạ, bỏ qua'); ghiMauTinLa(uid, { msgType: 'archived-chat', content: ds.slice(0, 3) }, 'luu-tru-dang-la'); }
  } catch (e) { kq.loi.push('lưu trữ: ' + moTaLoi(e)); }

  /* Ghi theo lô: mỗi hội thoại một dòng UPDATE — chỉ các mục ĐỌC ĐƯỢC mới ghi đè, mục lỗi giữ nguyên giá trị cũ. */
  const ds = (await pool.request().input('u', sql.Int, uid)
    .query('SELECT ThreadID FROM UserZaloThreads WHERE UserID = @u')).recordset;
  let daDoi = 0;
  for (const h of ds) {
    const tid = String(h.ThreadID);
    const dat = [];
    const rq = pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, tid);
    if (!kq.loi.some(x => x.startsWith('tắt thông báo'))) {
      const co = tatTB.has(tid);
      dat.push('TatThongBao = @tb', 'TatTBDen = @tbd');
      rq.input('tb', sql.Bit, co ? 1 : 0).input('tbd', sql.BigInt, co ? tatTB.get(tid) : null);
    }
    if (ghim) { dat.push('DaGhim = @gh'); rq.input('gh', sql.Bit, ghim.has(tid) ? 1 : 0); }
    if (nhan) { dat.push('NhanZalo = @nh'); rq.input('nh', sql.NVarChar(400), nhan.has(tid) ? JSON.stringify(nhan.get(tid)) : null); }   // đã khống chế ≤ 400 lúc gom, KHÔNG cắt chuỗi JSON
    if (luuTru) { dat.push('LuuTru = @lt'); rq.input('lt', sql.Bit, luuTru.has(tid) ? 1 : 0); }
    if (!dat.length) break;   // mọi mục đều lỗi ⇒ không ghi gì
    await rq.query(`UPDATE UserZaloThreads SET ${dat.join(', ')}, TrangThaiLuc = SYSDATETIME() WHERE UserID = @u AND ThreadID = @tid`);
    daDoi++;
  }
  kq.soHoiThoai = daDoi;
  /* v10.45: đẩy riêng 'zalo-hoithoai-doi' — màn hình chỉ tải lại DANH SÁCH khi vừa NỐI (zalo-trang-thai, `!cu`),
     nên lượt đồng bộ tự động (+20 giây sau khi nối, mỗi 6 giờ) sẽ không ai thấy nếu chỉ baoTrangThai. */
  if (daDoi) { baoTrangThai(uid); try { bus.guiToi([uid], 'zalo-hoithoai-doi', { luc: Date.now(), nguon: 'trang-thai' }); } catch (e) { /* bỏ qua */ } }
  return kq;
}
/* Cột của migration_v919 — chỉ nhớ khi ĐÃ có (chạy migration xong không phải restart). */
let _coCotV919 = false;
async function coCotV919(pool) {
  if (!_coCotV919) {
    const r = (await pool.request().query(`SELECT COL_LENGTH('UserZaloThreads','TatThongBao') AS a, COL_LENGTH('UserZaloThreads','DaGhim') AS b,
      COL_LENGTH('UserZaloThreads','NhanZalo') AS c, COL_LENGTH('UserZaloThreads','LuuTru') AS d, COL_LENGTH('UserZaloThreads','TatTBDen') AS e,
      COL_LENGTH('UserZaloThreads','TrangThaiLuc') AS f`)).recordset[0];
    _coCotV919 = r.a != null && r.b != null && r.c != null && r.d != null && r.e != null && r.f != null;
  }
  return _coCotV919;
}

/* ============================== DANH BẠ (bạn bè Zalo) ============================== */
async function taiBanBe(uid) {
  const p = phien.get(uid);
  if (!p || !p.api) return [];
  const ds = await p.api.getAllFriends();
  try { await taiBietDanh(uid); } catch (e) { ghiLoi(uid, 'biet-danh', e); }   // v10.44: tên danh bạ cũng theo biệt danh
  p.banBe = (Array.isArray(ds) ? ds : []).map(f => ({
    userId: String(f.userId), ten: tenNguoiHienThi(uid, f.userId, f.displayName || f.zaloName || '') || '', tenZalo: f.displayName || f.zaloName || '',
    anh: f.avatar || null, sdt: f.phoneNumber || null
  }));
  p.banBeLuc = Date.now();
  try { await dongBoBanBe(uid); } catch (e) { ghiLoi(uid, 'ban-be', e); }   // v10.44: Ưu tiên / Khác
  return p.banBe;
}
/* v10.44: LaBanBe của hội thoại 1-1 = có trong danh bạ hay không (tab Ưu tiên / Khác như Zalo điện thoại).
   Chưa chạy v917 thì bỏ qua. Ghi theo lô 500 mã (giới hạn 2100 tham số của SQL Server). */
async function dongBoBanBe(uid) {
  const p = phien.get(uid);
  if (!p || !Array.isArray(p.banBe) || !p.banBe.length) return;   // danh bạ rỗng (lỗi tạm?) thì KHÔNG đẩy cả danh sách sang "Khác"
  const pool = await getPool();
  if (!(await coCotV917(pool))) return;
  const ds = (await pool.request().input('u', sql.Int, uid).query('SELECT ThreadID FROM UserZaloThreads WHERE UserID = @u AND LaNhom = 0')).recordset;
  if (!ds.length) return;
  const ban = new Set(p.banBe.map(b => b.userId));
  const laBan = ds.filter(h => ban.has(String(h.ThreadID))).map(h => String(h.ThreadID));
  await pool.request().input('u', sql.Int, uid).query('UPDATE UserZaloThreads SET LaBanBe = 0 WHERE UserID = @u AND LaNhom = 0 AND ISNULL(LaBanBe, 1) <> 0');
  for (let i = 0; i < laBan.length; i += 500) {
    const lo = laBan.slice(i, i + 500);
    const rq = pool.request().input('u', sql.Int, uid);
    lo.forEach((tid, j) => rq.input('t' + j, sql.VarChar, tid));
    await rq.query('UPDATE UserZaloThreads SET LaBanBe = 1 WHERE UserID = @u AND ThreadID IN (' + lo.map((x, j) => '@t' + j).join(',') + ') AND ISNULL(LaBanBe, 0) <> 1');
  }
}
async function timBanBe(userId, q) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  if (!p.banBe || Date.now() - p.banBeLuc > 30 * 60e3) await taiBanBe(uid);
  const k = String(q || '').trim().toLowerCase();
  const so = k.replace(/\D/g, '');
  return p.banBe.filter(b => !k || b.ten.toLowerCase().includes(k) || (b.tenZalo && b.tenZalo.toLowerCase().includes(k))
    || (so.length >= 4 && b.sdt && String(b.sdt).replace(/\D/g, '').includes(so))).slice(0, 30);
}
async function thongTinNguoi(userId, zaloUid) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  const r = await p.api.getUserInfo(String(zaloUid));
  const hs = (r && r.changed_profiles) || {};
  const h = hs[String(zaloUid)] || hs[String(zaloUid) + '_0'] || null;
  return h ? { userId: String(zaloUid), ten: tenNguoiHienThi(uid, zaloUid, h.displayName || h.zaloName || null), tenZalo: h.displayName || h.zaloName || null,
    anh: h.avatar || null, sdt: h.phoneNumber || null } : null;
}
/* v10.44: hội thoại tắt/bật nhận ảnh · chuyển Ưu tiên/Khác · đồng bộ tên tay (nút Đồng bộ). */
async function datNhanAnh(userId, threadId, nhan) {
  const uid = laySoUser(userId);
  const pool = await getPool();
  if (!(await coCotV917(pool))) throw new Error('Chưa chạy database\\migration_v917.sql — chưa bật/tắt nhận ảnh được.');
  await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, String(threadId)).input('n', sql.Bit, nhan ? 1 : 0)
    .query('UPDATE UserZaloThreads SET NhanAnh = @n WHERE UserID = @u AND ThreadID = @tid');
  return { nhanAnh: !!nhan };
}
async function datPhanLoai(userId, threadId, phanLoai) {
  const uid = laySoUser(userId);
  const pl = phanLoai === 'uutien' || phanLoai === 'khac' ? phanLoai : null;
  const pool = await getPool();
  if (!(await coCotV917(pool))) throw new Error('Chưa chạy database\\migration_v917.sql — chưa chuyển Ưu tiên/Khác được.');
  await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, String(threadId)).input('pl', sql.VarChar, pl)
    .query('UPDATE UserZaloThreads SET PhanLoai = @pl WHERE UserID = @u AND ThreadID = @tid');
  return { phanLoai: pl };
}
async function dongBoTen(userId) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  p.bietDanhLuc = 0; p.banBeLuc = 0;   // người bấm "Đồng bộ tên ngay" muốn bản MỚI — bỏ cache
  const kq = await dongBoBietDanh(uid);   // tự tải biệt danh + danh bạ (LaBanBe)
  await dienTenThieu(uid);
  /* v10.45: cùng một nút kéo luôn trạng thái nguyên bản (tắt thông báo / ghim / phân loại / lưu trữ) —
     lỗi phần trạng thái KHÔNG được làm hỏng phần tên đã đồng bộ xong. */
  try { kq.trangThai = await dongBoTrangThaiZalo(uid); } catch (e) { kq.trangThai = { loi: [moTaLoi(e)] }; }
  return kq;
}

/* ============================== GỬI ============================== */
const THU_MUC_FILE = path.join(__dirname, '..', 'zalo_files');
function tenFileAnToan(ten) {
  return String(ten || 'tep').replace(/[^\w.\-]+/g, '_').slice(0, 80);
}
async function guiTin(userId, threadId, laNhom, noiDung, dinhKem) {
  const uid = laySoUser(userId);
  const p = laySan(uid);
  const type = laNhom ? LOAI_NHOM : LOAI_NGUOI;
  const msg = String(noiDung || '').trim();
  if (!msg && !dinhKem) throw new Error('Tin nhắn trống');
  const noiDungGui = { msg };
  let luuDinhKem = null;
  if (dinhKem && dinhKem.buffer) {
    const meta = await metaBuffer(dinhKem.buffer);
    const ten = tenFileAnToan(dinhKem.filename || ('tep_' + Date.now()));
    if (!/\.[A-Za-z0-9]{1,8}$/.test(ten)) throw new Error('Tên tệp phải có phần mở rộng');
    noiDungGui.attachments = [{ data: dinhKem.buffer, filename: ten, metadata: meta }];
    /* Lưu bản MÌNH gửi vào thư mục RIÊNG (không phải /uploads công khai) để hiện ngay, không chờ Zalo vọng lại. */
    await fs.promises.mkdir(path.join(THU_MUC_FILE, String(uid)), { recursive: true });
    const tenLuu = Date.now() + '_' + crypto.randomBytes(4).toString('hex') + '_' + ten;
    await fs.promises.writeFile(path.join(THU_MUC_FILE, String(uid), tenLuu), dinhKem.buffer);
    luuDinhKem = { url: '/api/zalocanhan/file/' + encodeURIComponent(tenLuu), laAnh: !!(meta.width && meta.height), ten };
  }
  /* v10.37 — BIẾT TRƯỚC cliMsgId của tin CHỮ mình gửi, để sau thu hồi được.
     zca-js đặt clientId = Date.now() ngay trong phần ĐỒNG BỘ của sendMessage (handleMessage dựng
     params trước await đầu tiên) và không trả nó về. Ghim Date.now đúng trong lúc gọi (không có await
     nào xen giữa nên không ảnh hưởng ai khác), trả lại ngay trong finally. Với tin có ĐÍNH KÈM thì
     clientId sinh sau nhiều await — không ghim được, để Zalo vọng lại điền (luuTin ghi bù). */
  let cli = null, hen;
  if (!luuDinhKem) {
    cli = Date.now();
    const goc = Date.now;
    Date.now = () => cli;
    try { hen = p.api.sendMessage(noiDungGui, String(threadId), type); }
    finally { Date.now = goc; }
  } else hen = p.api.sendMessage(noiDungGui, String(threadId), type);
  const kq = await hen;
  const idChu = (kq && kq.message && kq.message.msgId != null) ? String(kq.message.msgId) : null;
  const idTep = (kq && Array.isArray(kq.attachment) && kq.attachment[0] && kq.attachment[0].msgId != null) ? String(kq.attachment[0].msgId) : null;
  const chung = { threadId: String(threadId), laNhom: !!laNhom, tuToi: true, nguoiGui: p.uidZalo, tenNguoiGui: p.tenZalo };
  const ts = Date.now();
  if (!luuDinhKem) {
    return luuTin(uid, Object.assign({}, chung, { msgId: idChu || idTep, cliMsgId: cli != null ? String(cli) : null,
      loai: 'text', noiDung: msg, url: null, thumb: null, ts }), { tuListener: false });
  }
  /* v10.44: zca-js gửi CHỮ và TỆP thành HAI tin Zalo khi tệp không phải ảnh jpg/png/webp (sendMessage.ts: "send
     message and attachment separately") — khi đó kq.message VÀ kq.attachment đều có msgId. Trước đây gộp một
     dòng mang msgId của tin CHỮ ⇒ tin tệp vọng lại không khớp dòng nào, màn hiện lệch / thiếu. Nay lưu hai dòng
     đúng hai msgId. Ảnh kèm chữ vẫn là MỘT tin (chữ nằm trong desc). */
  const haiTin = !!(idChu && idTep && msg);
  if (haiTin) {
    await luuTin(uid, Object.assign({}, chung, { msgId: idChu, cliMsgId: null, loai: 'text', noiDung: msg, url: null, thumb: null, ts: ts - 1 }), { tuListener: false });
  }
  return luuTin(uid, Object.assign({}, chung, {
    msgId: idTep || idChu, cliMsgId: null,
    loai: luuDinhKem.laAnh ? 'chat.photo' : 'share.file',
    noiDung: haiTin ? luuDinhKem.ten : (msg || luuDinhKem.ten),
    url: luuDinhKem.url, thumb: luuDinhKem.laAnh ? luuDinhKem.url : null, ts
  }), { tuListener: false });
}

/* ============================== ĐÃ ĐỌC ============================== */
async function danhDauDoc(userId, threadId) {
  const uid = laySoUser(userId);
  const pool = await getPool();
  await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, String(threadId))
    .query('UPDATE UserZaloThreads SET ChuaDoc = 0 WHERE UserID = @u AND ThreadID = @tid');
}

/* ============================== CHẨN ĐOÁN ============================== */
function thongKe() {
  const ds = [];
  for (const [uid, p] of phien.entries()) ds.push({ userId: uid, trangThai: p.trangThai, dangNoi: !!p.api, tenZalo: p.tenZalo, loiCuoi: p.loiCuoi, lanThu: p.lanThu });
  return { soPhien: phien.size, soDangNoi: ds.filter(x => x.dangNoi).length, thuVien: !!Z, loiNap, coKhoa: !!khoa(), phien: ds };
}

module.exports = {
  khoiPhuc, khoiPhucMot, batDauQR, huyQR, trangThaiQR, trangThai, trangThaiDayDu, ngat,
  guiTin, danhDauDoc, timBanBe, thongTinNguoi, dienTenThieu, taiBanBe, thongKe,
  thuHoi, xoaPhiaToi, dongBoLai, tongChuaDoc, coCotV915,   // v10.37
  dongBoTuDienThoai, trangThaiDongBo,                       // v10.38
  coCotV917, datNhanAnh, datPhanLoai, dongBoTen, dongBoBietDanh, bietDanhCua, tenNguoiHienThi,   // v10.44
  coCotV919, dongBoTrangThaiZalo,                                                                // v10.45
  THU_MUC_FILE, TT,
  /* xuất cho bộ tự kiểm — không dùng ở nơi khác */
  __kiem: { maHoa, giaiMa, chuanHoaTin, chuanHoaTinDongBo, khoa, LOI_THIEU_KHOA, thoiGianLui, napThuVien: () => napThuVien(), loiNap: () => loiNap,
    laCuocGoi, chuCuocGoi, lamPhangDoiTuong,                               // v10.43
    docThamSoGoi, laThongBaoThuHoi, maTinBiThuHoi, MA_LY_DO_NHO, phien,    // v10.44
    docMotMuc, msEpoch }                                                   // v10.45
};
