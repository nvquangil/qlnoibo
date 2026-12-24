/* ================================================================================================
   pcccThongBao.js  (v10.88)  —  PHÁT CẢNH BÁO CHÁY RA BỐN KÊNH, MỖI KÊNH ĐỘC LẬP

   Thứ tự và luật: kênh nào hỏng thì GHI LOG rồi đi tiếp, KHÔNG ném lỗi ra ngoài. Một cảnh báo cháy
   mà chết vì Telegram timeout là tệ hơn mọi thứ. Mọi hàm ở đây trả về { ok, loi } chứ không throw.

     1. SSE   (chatBus.guiToi)  — popup đỏ + còi trên MỌI trình duyệt đang mở QLNoiBo
     2. Push  (webpush.guiPush) — người KHÔNG online nhận thông báo đẩy (chính danh sách khongOnline
                                  mà chatBus trả về — không gửi trùng cho người đã nhận SSE)
     3. Telegram sendPhoto      — nhóm PCCC, ảnh gửi THẲNG bằng multipart từ đĩa, KHÔNG cần ảnh công khai
     4. Zalo cá nhân            — gửi từ phiên của user cấu hình tới các thread cấu hình (nếu có)

   Dự án KHÔNG có Socket.io (chatBus.js:5 nói rõ vì sao chọn SSE). Tên sự kiện giữ 'pccc_emergency'
   đúng như yêu cầu, chỉ khác đường truyền. Frontend nghe qua ChatNoiBo.nghe('pccc_emergency', fn).

   Telegram dùng `fetch` + `FormData` + `Blob` có sẵn của Node 18 (engines ">=18") — KHÔNG thêm thư viện.
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const { sql } = require('../db');
const bus = require('./chatBus');
const webpush = require('./webpush');
const pcccCauHinh = require('./pcccCauHinh');

const THU_MUC_ANH = path.join(__dirname, '..', 'pccc_alerts');   // KHÔNG phải uploads/ (công khai)
const TELEGRAM_HET_GIO_MS = 20000;

function dauThoiGian(d) {
  const dt = d instanceof Date ? d : new Date(d || Date.now());
  const p = (n) => String(n).padStart(2, '0');
  return `${p(dt.getHours())}:${p(dt.getMinutes())}:${p(dt.getSeconds())} ${p(dt.getDate())}/${p(dt.getMonth() + 1)}/${dt.getFullYear()}`;
}

function nhanLoai(loai) { return String(loai).toUpperCase() === 'FIRE' ? '🔥 CHÁY' : '💨 KHÓI'; }

/* Đọc file ảnh một cách an toàn: tên file chỉ được là basename, không cho ../ */
function docAnh(tenFile) {
  const ten = path.basename(String(tenFile || ''));
  if (!ten || !/^[A-Za-z0-9_.-]+\.(jpe?g|png)$/i.test(ten)) return null;
  const dd = path.join(THU_MUC_ANH, ten);
  try { return { buffer: fs.readFileSync(dd), ten, mime: /\.png$/i.test(ten) ? 'image/png' : 'image/jpeg' }; }
  catch (e) { return null; }
}

/* ---- 1 + 2: SSE cho người online, Web Push cho người không online ---- */
async function phatTrongApp(pool, cb) {
  const kq = { sse: 0, push: 0, loi: null };
  try {
    /* Cháy là chuyện của MỌI người đang online, không lọc theo quyền module. */
    const tatCa = (await pool.request().query(
      'SELECT UserID FROM Users WHERE ISNULL(IsActive, 1) = 1')).recordset.map(r => r.UserID);
    const ch = await pcccCauHinh.doc(pool);
    const r = bus.guiToi(tatCa, 'pccc_emergency', {
      id: cb.Id, cameraId: cb.CameraId, tenCamera: cb.TenCamera, khuVuc: cb.KhuVuc,
      loai: cb.LoaiCanhBao, doTinCay: cb.DoTinCay, luc: cb.ThoiGianPhatHien,
      anhUrl: cb.DuongDanAnh ? `/api/pccc/alerts/${cb.Id}/anh` : null,
      aiKetLuan: cb.AIKetLuan || null,   // v11.54: AI đã xem và nói CÓ cháy ⇒ popup ghi thêm một dòng
      coi: ch.coiBaoDong !== false
    });
    kq.sse = r.daGui.length;
    const p = await webpush.guiPush(pool, r.khongOnline, {
      title: `${nhanLoai(cb.LoaiCanhBao)} — ${cb.TenCamera}`,
      body: `${cb.KhuVuc ? cb.KhuVuc + ' · ' : ''}độ tin cậy ${Math.round(cb.DoTinCay * 100)}% · ${dauThoiGian(cb.ThoiGianPhatHien)}`,
      url: '/#PCCC/lichsu', tag: 'pccc'
    });
    kq.push = p.guiDuoc || 0;
  } catch (e) { kq.loi = e.message; console.error('[pccc] SSE/push:', e.message); }
  return kq;
}

/* ---- 3: Telegram ---- */
async function guiTelegram(cb) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  /* v11.45: không có nhóm thì gửi vào chat riêng với bot (TELEGRAM_CHAT_ID); chữ mẫu trong .env coi như trống — xem pcccCauHinh. */
  const chatId = pcccCauHinh.telegramChatIdPccc();
  if (!token || !chatId) return { ok: false, boQua: 'chua-cau-hinh' };
  const caption = [
    `🚨 ${nhanLoai(cb.LoaiCanhBao)} — ${cb.TenCamera}${cb.KhuVuc ? ' (' + cb.KhuVuc + ')' : ''}`,
    `Độ tin cậy: ${Math.round(cb.DoTinCay * 100)}%`,
    `Lúc: ${dauThoiGian(cb.ThoiGianPhatHien)}`,
    cb.AIKetLuan ? `🤖 ${cb.AIKetLuan}` : null,   // v11.54
    `Mã cảnh báo #${cb.Id} — vào QLNoiBo › PCCC để xác nhận.`
  ].filter(Boolean).join('\n');
  try {
    const anh = docAnh(cb.DuongDanAnh);
    let url, body;
    if (anh) {
      url = `https://api.telegram.org/bot${token}/sendPhoto`;
      body = new FormData();
      body.append('chat_id', chatId);
      body.append('caption', caption);
      body.append('photo', new Blob([anh.buffer], { type: anh.mime }), anh.ten);
    } else {
      url = `https://api.telegram.org/bot${token}/sendMessage`;
      body = new FormData();
      body.append('chat_id', chatId);
      body.append('text', caption + '\n(không có ảnh)');
    }
    const res = await fetch(url, { method: 'POST', body, signal: AbortSignal.timeout(TELEGRAM_HET_GIO_MS) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.ok === false) return { ok: false, loi: (j && j.description) || ('HTTP ' + res.status) };
    return { ok: true };
  } catch (e) { console.error('[pccc] telegram:', e.message); return { ok: false, loi: e.message }; }
}

/* ---- 4: Zalo cá nhân (zca-js, nạp lười — chưa cài thì bỏ qua êm) ---- */
async function guiZalo(pool, cb) {
  const ch = await pcccCauHinh.doc(pool);
  if (!(ch.zaloNguoiGuiUserId > 0) || !ch.zaloThreads.length) return { ok: false, boQua: 'chua-cau-hinh' };
  let Zc;
  try { Zc = require('./zaloCaNhan'); } catch (e) { return { ok: false, loi: 'chưa có utils/zaloCaNhan.js' }; }
  const anh = docAnh(cb.DuongDanAnh);
  const noiDung = `🚨 ${nhanLoai(cb.LoaiCanhBao)} — ${cb.TenCamera}${cb.KhuVuc ? ' (' + cb.KhuVuc + ')' : ''}\n`
    + `Độ tin cậy ${Math.round(cb.DoTinCay * 100)}% · ${dauThoiGian(cb.ThoiGianPhatHien)}\n`
    + (cb.AIKetLuan ? `🤖 ${cb.AIKetLuan}\n` : '')   // v11.54
    + `Mã cảnh báo #${cb.Id} — vào QLNoiBo › PCCC để xác nhận.`;
  let gui = 0; const loi = [];
  for (const t of ch.zaloThreads) {
    try {
      await Zc.guiTin(ch.zaloNguoiGuiUserId, t.threadId, t.laNhom, noiDung,
        anh ? { buffer: anh.buffer, filename: anh.ten, mime: anh.mime } : null);
      gui++;
    } catch (e) { loi.push((t.ten || t.threadId) + ': ' + e.message); }
  }
  if (loi.length) console.error('[pccc] zalo:', loi.join(' | '));
  return { ok: gui > 0, gui, loi: loi.length ? loi : null };
}

/* ---- 5: Gọi điện (v11.46, eSMS / SpeedSMS — utils/pcccGoiDien.js). Nạp lười, hỏng chỉ ghi log. ---- */
async function goiDien(cb, ch) {
  try { return await require('./pcccGoiDien').goiTatCa(cb, ch); }
  catch (e) { console.error('[pccc] goi dien:', e && e.message); return { ok: false, loi: e && e.message }; }
}

/* ---- v11.54: cảnh báo bị TỰ LỌC (giống báo giả đã học / AI nói không) — CHỈ SSE nhẹ (toast) cho người đang online.
   KHÔNG push, KHÔNG Telegram / Zalo / gọi. Vẫn nằm trong Lịch sử để người kiểm lại và bấm "Cháy thật" nếu máy lọc sai. ---- */
async function phatTuLoc(pool, cb) {
  const kq = { sse: 0, loi: null };
  try {
    const tatCa = (await pool.request().query('SELECT UserID FROM Users WHERE ISNULL(IsActive, 1) = 1')).recordset.map(r => r.UserID);
    const r = bus.guiToi(tatCa, 'pccc_tu_loc', {
      id: cb.Id, cameraId: cb.CameraId, tenCamera: cb.TenCamera, khuVuc: cb.KhuVuc,
      loai: cb.LoaiCanhBao, doTinCay: cb.DoTinCay, luc: cb.ThoiGianPhatHien, lyDo: cb.TuLoc || '',
      anhUrl: cb.DuongDanAnh ? `/api/pccc/alerts/${cb.Id}/anh` : null
    });
    kq.sse = r.daGui.length;
  } catch (e) { kq.loi = e.message; console.error('[pccc] SSE tu loc:', e.message); }
  return kq;
}

/* Chạy CẢ NĂM kênh, kênh nào xong trước kệ kênh đó; không kênh nào chặn kênh nào. */
async function phatTatCa(pool, cb) {
  let ch = null;
  try { ch = await pcccCauHinh.doc(pool); } catch (e) { /* chưa migration ⇒ mặc định */ }
  const [trongApp, telegram, zalo, goi] = await Promise.all([
    phatTrongApp(pool, cb),
    guiTelegram(cb),
    guiZalo(pool, cb),
    goiDien(cb, ch)
  ]);
  return { trongApp, telegram, zalo, goi };
}

module.exports = { phatTatCa, phatTrongApp, phatTuLoc, guiTelegram, guiZalo, goiDien, docAnh, THU_MUC_ANH, nhanLoai };
