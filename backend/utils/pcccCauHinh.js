/* ================================================================================================
   pcccCauHinh.js  (v10.88)  —  CẤU HÌNH KÊNH BÁO CHÁY, khoá CauHinh = 'PCCC' (migration_v930)

   Đúng khuôn utils/aiAudit/cauHinh.js (AI_AUDIT) và TEM_GS1: một khoá, GiaTri = JSON, cache RAM,
   KHÔNG đẻ bảng cấu hình mới (CLAUDE.md §0.2).

   Những gì NẰM ở đây (người dùng sửa trên màn hình):
     zaloNguoiGuiUserId  UserID QLNoiBo có phiên Zalo cá nhân đang đăng nhập — tin gửi TỪ tài khoản đó
     zaloThreads         [{ threadId, laNhom, ten }] — người/nhóm NHẬN cảnh báo
     coiBaoDong          true/false — có phát còi trên trình duyệt không

   Những gì KHÔNG nằm ở đây (CLAUDE.md §3 — khoá nằm trong backend\.env, Nguyen gõ thẳng):
     TELEGRAM_BOT_TOKEN, TELEGRAM_PCCC_GROUP_ID, PCCC_INTERNAL_KEY
   ================================================================================================ */
const { sql } = require('../db');

const KHOA = 'PCCC';
/* v11.46: goi — kênh 5 GỌI ĐIỆN (eSMS / SpeedSMS, xem utils/pcccGoiDien.js). Số điện thoại, bật/tắt, nhà cung cấp, mẫu, mã,
   khoảng im: chọn trên màn. Khoá API vẫn chỉ ở .env. */
const GOI_MAC_DINH = Object.freeze({ bat: false, nhaCungCap: '', soDienThoai: Object.freeze([]), imGiay: 300, maSo: '114', esmsTemplateId: '' });
const MAC_DINH = Object.freeze({ zaloNguoiGuiUserId: 0, zaloThreads: [], coiBaoDong: true, goi: GOI_MAC_DINH });
let _cache = null;

function chuan(v) {
  const o = (v && typeof v === 'object') ? v : {};
  const threads = Array.isArray(o.zaloThreads) ? o.zaloThreads : [];
  return {
    zaloNguoiGuiUserId: parseInt(o.zaloNguoiGuiUserId, 10) > 0 ? parseInt(o.zaloNguoiGuiUserId, 10) : 0,
    zaloThreads: threads
      .map(t => ({ threadId: String((t && t.threadId) || '').trim(), laNhom: !!(t && t.laNhom), ten: String((t && t.ten) || '').trim().slice(0, 100) }))
      .filter(t => t.threadId)
      .slice(0, 50),
    coiBaoDong: o.coiBaoDong !== false,
    goi: chuanGoi(o.goi)
  };
}

/* v11.46: chuẩn hoá cấu hình gọi điện. SĐT nhận chuỗi "0912…, 0988…" hoặc mảng; chuẩn hoá bằng chuanHoaSDT (dùng chung OTP),
   bỏ trùng, tối đa 10; imGiay 60–3600; maSo 3–8 chữ số (sai ⇒ 114); TemplateId chỉ chữ/số/gạch. */
function chuanGoi(g) {
  const o = (g && typeof g === 'object') ? g : {};
  const { chuanHoaSDT } = require('./guiOtp');
  const tho = Array.isArray(o.soDienThoai) ? o.soDienThoai : String(o.soDienThoai || '').split(/[\s,;]+/);
  const so = [];
  for (const s of tho) { const c = chuanHoaSDT(s); if (c && !so.includes(c)) so.push(c); }
  const nha = String(o.nhaCungCap || '').trim().toLowerCase();
  const im = parseInt(o.imGiay, 10);
  const ma = String(o.maSo == null ? '' : o.maSo).replace(/\D/g, '');
  return {
    bat: !!o.bat,
    nhaCungCap: ['esms', 'speedsms'].includes(nha) ? nha : '',
    soDienThoai: so.slice(0, 10),
    imGiay: Number.isFinite(im) ? Math.min(3600, Math.max(60, im)) : 300,
    maSo: (ma.length >= 3 && ma.length <= 8) ? ma : '114',
    esmsTemplateId: String(o.esmsTemplateId || '').trim().replace(/[^\w-]/g, '').slice(0, 40)
  };
}

async function doc(pool) {
  if (_cache) return _cache;
  let v = {};
  try {
    const r = (await pool.request().input('k', sql.NVarChar(80), KHOA)
      .query('SELECT TOP 1 GiaTri FROM CauHinh WHERE Khoa = @k')).recordset[0];
    if (r && r.GiaTri) v = JSON.parse(r.GiaTri);
  } catch (e) { v = {}; }   // chưa chạy migration_v930 hoặc JSON hỏng ⇒ mặc định, không chết
  _cache = chuan(v);
  return _cache;
}

async function luu(pool, moi) {
  const ch = chuan(Object.assign({}, await doc(pool), moi || {}));
  await pool.request().input('k', sql.NVarChar(80), KHOA).input('v', sql.NVarChar(sql.MAX), JSON.stringify(ch))
    .query(`IF EXISTS (SELECT 1 FROM CauHinh WHERE Khoa = @k)
              UPDATE CauHinh SET GiaTri = @v, UpdatedAt = SYSDATETIME() WHERE Khoa = @k
            ELSE INSERT INTO CauHinh (Khoa, GiaTri) VALUES (@k, @v)`);
  _cache = null;
  return ch;
}

/* Trạng thái các kênh để màn hình nói rõ "kênh nào đang bật" — KHÔNG trả token ra ngoài. */
/* v11.45 (Nguyen 23/12: "tôi không có nhóm telegram… gọi telegram qua bot là được"): id Telegram nhận cảnh báo CHÁY =
   TELEGRAM_PCCC_GROUP_ID (nhóm) → không có thì TELEGRAM_CHAT_ID (chat riêng với bot, cùng id cảnh báo bảo mật v11.40).
   Chữ mẫu "<id nhóm, dạng -100…>" còn nguyên trong .env coi như trống. Luật "id hợp lệ" ở utils/telegram.js — MỘT chỗ. */
function telegramChatIdPccc() {
  const hopLe = require('./telegram').chatIdHopLe;
  return hopLe(process.env.TELEGRAM_PCCC_GROUP_ID) || hopLe(process.env.TELEGRAM_CHAT_ID);
}

function trangThaiKenh() {
  const id = telegramChatIdPccc();
  const envTho = String(process.env.TELEGRAM_PCCC_GROUP_ID || '').trim();
  return {
    telegram: !!(process.env.TELEGRAM_BOT_TOKEN && id),
    telegramChatId: id,
    telegramLaNhom: id.startsWith('-') || id.startsWith('@'),
    /* .env có ghi nhưng không phải id (còn nguyên chữ mẫu) ⇒ màn hình nói thẳng, đang bỏ qua. */
    telegramEnvHong: !!envTho && !require('./telegram').chatIdHopLe(envTho),
    coToken: !!process.env.TELEGRAM_BOT_TOKEN,
    webhookKey: !!process.env.PCCC_INTERNAL_KEY,
    /* v11.46: kênh gọi — có khoá API chưa, nhà cung cấp mặc định theo .env (không trả khoá ra ngoài). */
    goi: {
      khoa: !!(process.env.PCCC_GOI_API_KEY || process.env.SMS_API_KEY),
      nhaMacDinh: String(process.env.SMS_PROVIDER || '').trim().toLowerCase()
    }
  };
}

module.exports = { doc, luu, chuan, chuanGoi, trangThaiKenh, telegramChatIdPccc, KHOA, MAC_DINH };
