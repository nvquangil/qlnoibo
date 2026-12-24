/* ==================================================================================================
   utils/telegram.js — GỬI MỘT TIN NHẮN VĂN BẢN QUA BOT TELEGRAM, dùng chung   (v11.40, 23/12/2026)

   Dùng cho cảnh báo bảo mật (khoá tài khoản khi dò mật khẩu — utils/khoaTaiKhoan.js). PCCC vẫn dùng
   pcccThongBao.guiTelegram (có ảnh, nhóm riêng) — không đụng vào luồng đang chạy.

   Biến môi trường (backend\.env, Nguyen tự gõ, KHÔNG dán vào chat):
     TELEGRAM_BOT_TOKEN   — token bot (@BotFather), dùng chung với PCCC
     TELEGRAM_CHAT_ID     — chat/nhóm nhận cảnh báo bảo mật; để trống thì lùi về TELEGRAM_PCCC_GROUP_ID
   Thiếu token hoặc chat id ⇒ trả { ok:false, boQua:'chua-cau-hinh' } — KHÔNG ném lỗi, KHÔNG chặn đăng nhập.
   Mạng lỗi / Telegram từ chối ⇒ { ok:false, loi } + console.error. Chờ tối đa 8 giây.
   ================================================================================================== */
'use strict';

const HET_GIO_MS = 8000;

/* v11.45: id chat hợp lệ = số (nhóm là số âm, siêu nhóm -100…; chat riêng với bot là số dương) hoặc @kênh. Chữ mẫu còn nguyên
   trong .env ("<id nhóm, dạng -100xxxxxxxxxx>" — vấp thật 23/12) coi như TRỐNG, kẻo gửi đi rồi Telegram trả "chat not found". */
function chatIdHopLe(v) {
  const s = String(v == null ? '' : v).trim();
  return /^(-?\d{1,20}|@[A-Za-z0-9_]{5,32})$/.test(s) ? s : '';
}

function cauHinh() {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = chatIdHopLe(process.env.TELEGRAM_CHAT_ID) || chatIdHopLe(process.env.TELEGRAM_PCCC_GROUP_ID);
  return { token, chatId };
}

async function guiTinNhan(text, chatIdRieng) {
  const { token, chatId } = cauHinh();
  const toi = String(chatIdRieng || chatId || '').trim();
  if (!token || !toi) return { ok: false, boQua: 'chua-cau-hinh' };
  const noiDung = String(text == null ? '' : text).slice(0, 4000);   // Telegram giới hạn 4096 ký tự
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: toi, text: noiDung, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(HET_GIO_MS)
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.ok === false) return { ok: false, loi: (j && j.description) || ('HTTP ' + res.status) };
    return { ok: true };
  } catch (e) {
    console.error('[telegram] gui tin that bai:', e && e.message);
    return { ok: false, loi: e && e.message };
  }
}

module.exports = { guiTinNhan, cauHinh, HET_GIO_MS, chatIdHopLe };
