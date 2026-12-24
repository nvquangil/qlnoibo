/* ================================================================================================
   aiAudit/cauHinh.js — v10.61. CẤU HÌNH TRỢ LÝ AI: nhà cung cấp, model, khoá API.

   Lưu ở bảng `CauHinh`, Khoa = 'AI_AUDIT', GiaTri = JSON — đúng khuôn 'TEM_GS1' (temNhan.js:400),
   KHÔNG đẻ bảng cấu hình mới (luật §0.2).

   🔴 KHOÁ API — THỨ TỰ ƯU TIÊN:
     1. backend\.env  (GEMINI_API_KEY / OPENAI_API_KEY)  — nếp của dự án: bí mật nằm ở .env.
     2. CauHinh.AI_AUDIT.geminiKey / openaiKey            — Giám đốc nhập từ màn Cấu hình.
   .env có thì CSDL bị bỏ qua, màn hình ghi rõ "đang dùng khoá trong .env". Khoá trong CSDL là
   chữ thường (không mã hoá): ai đọc được CSDL thì đọc được khoá — chấp nhận vì CSDL nội bộ, nhưng
   NÓI RÕ ở màn Cấu hình và khuyên dùng .env.
   🔴 KHÔNG BAO GIỜ trả khoá đầy đủ ra màn hình: chỉ 4 ký tự cuối (`cheKhoa`).
   ================================================================================================ */
'use strict';
const { sql } = require('../../db');

const KHOA = 'AI_AUDIT';
const MAC_DINH = {
  nhaCungCap: 'gemini',            // 'gemini' | 'openai' | 'cahai'
  geminiModel: 'gemini-4-hydrogen',
  openaiModel: 'gpt-5.1',
  geminiKey: '',
  openaiKey: '',
  soDongToiDa: 40,                 // mỗi danh sách gửi AI tối đa N dòng — chặn chi phí + chặn gửi quá nhiều
  /* 🔴 v10.64 (Nguyen: "mốc thời gian để trong cấu hình cài đặt lại được").
     ngayGoc      = mốc ĐẦU của "toàn thời gian". Để trống = 2000-01-01 (lấy hết).
                    Đặt muộn hơn (ví dụ 2024-01-01) ⇒ gói dữ liệu NHỎ hơn, rẻ hơn, nhanh hơn,
                    và bỏ qua dữ liệu cũ nhập thử / nhập sai từ thời mới dùng phần mềm.
     soNgaySoSanh = cửa sổ so sánh xu hướng (N ngày gần nhất vs N ngày liền trước). */
  ngayGoc: '',
  soNgaySoSanh: 30
};

/* 🔴 v10.61a — SỬA LỖI THIẾT KẾ CỦA CHÍNH BẢN v10.61.
   Bản đầu khoá cứng danh sách model và CHẶN tên nào không có trong danh sách. Sai ở hai mức:
     a) Tên sai thật: `gemini-2.0-flash` đã bị Google ngắt; `gemini-2.5-*` chỉ còn phục vụ dự án
        ĐÃ dùng chúng trước đây — dự án mới (của mình) gọi là 404. Nguyen đang dùng
        `gemini-4-hydrogen`, không có trong danh sách ⇒ không chọn được.
     b) Sai nền: Google/OpenAI ra model mới vài tháng một lần. Danh sách đóng = cứ mỗi lần
        nhà cung cấp đổi tên là phải sửa mã + copy + pm2 restart. Đó là bom hẹn giờ.
   Nay: ô model là Ô GÕ TỰ DO, danh sách dưới chỉ là GỢI Ý (datalist). Kiểm tra ở đây chỉ xét
   HÌNH DẠNG (ký tự an toàn, độ dài) để không ai nhét được thứ lạ vào lời gọi API; còn tên có
   thật hay không thì để chính API trả lời — `nhaCungCap.dichLoi` đã dịch 404 thành
   "model không tồn tại hoặc tài khoản chưa được dùng model này — đổi model ở Cấu hình". */
const MODEL_GEMINI = [     // tra cứu 5/12/2026 tại ai.google.dev/gemini-api/docs/models
  'gemini-4-hydrogen', 'gemini-4-argon', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'
];
const MODEL_OPENAI = [     // ⚠️ CHƯA tra được trang OpenAI từ máy viết mã — chỉ là gợi ý, gõ đè được
  'gpt-5.1', 'gpt-5.1-mini', 'gpt-4.1', 'gpt-4o'
];

/* Tên model hợp lệ về hình dạng: chữ/số/chấm/gạch, 2–80 ký tự. Không có khoảng trắng, không
   dấu gạch chéo (chặn chèn thêm đường dẫn vào URL gọi API). */
const RE_MODEL = /^[A-Za-z0-9][A-Za-z0-9._-]{1,79}$/;
function chuanModel(v, macDinh) {
  const s = String(v == null ? '' : v).trim();
  return RE_MODEL.test(s) ? s : macDinh;
}

let _cache = null;      // nhớ bản đã đọc; ghi xong thì xoá

function chuan(v) {
  const o = Object.assign({}, MAC_DINH, v && typeof v === 'object' ? v : {});
  if (['gemini', 'openai', 'cahai'].indexOf(o.nhaCungCap) === -1) o.nhaCungCap = 'gemini';
  o.geminiModel = chuanModel(o.geminiModel, MAC_DINH.geminiModel);
  o.openaiModel = chuanModel(o.openaiModel, MAC_DINH.openaiModel);
  o.geminiKey = String(o.geminiKey || '').trim();
  o.openaiKey = String(o.openaiKey || '').trim();
  o.soDongToiDa = Math.min(200, Math.max(10, parseInt(o.soDongToiDa, 10) || 40));
  /* Mốc đầu: chỉ nhận YYYY-MM-DD; sai hoặc trống ⇒ '' (gomDuLieu tự lùi về 2000-01-01). */
  const d = String(o.ngayGoc == null ? '' : o.ngayGoc).trim();
  o.ngayGoc = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '';
  o.soNgaySoSanh = Math.min(365, Math.max(7, parseInt(o.soNgaySoSanh, 10) || 30));
  return o;
}

async function doc(pool) {
  if (_cache) return _cache;
  let v = {};
  try {
    const r = (await pool.request().input('k', sql.NVarChar(80), KHOA)
      .query('SELECT TOP 1 GiaTri FROM CauHinh WHERE Khoa = @k')).recordset[0];
    if (r && r.GiaTri) v = JSON.parse(r.GiaTri);
  } catch (e) { v = {}; }      // chưa chạy migration_v925 hoặc JSON hỏng ⇒ dùng mặc định, không chết
  _cache = chuan(v);
  return _cache;
}

async function luu(pool, moi) {
  const cu = await doc(pool);
  const o = Object.assign({}, cu, moi || {});
  /* Ô khoá trên màn hình để TRỐNG = GIỮ khoá cũ (người dùng chỉ đổi model). Muốn xoá khoá thì gửi
     đúng chuỗi '__XOA__' — không thì mỗi lần Lưu model là mất khoá, phải nhập lại. */
  ['geminiKey', 'openaiKey'].forEach(k => {
    const v = moi && moi[k];
    if (v === '__XOA__') o[k] = '';
    else if (v == null || String(v).trim() === '') o[k] = cu[k];
  });
  const ch = chuan(o);
  await pool.request().input('k', sql.NVarChar(80), KHOA).input('v', sql.NVarChar(sql.MAX), JSON.stringify(ch))
    .query(`IF EXISTS (SELECT 1 FROM CauHinh WHERE Khoa = @k)
              UPDATE CauHinh SET GiaTri = @v, UpdatedAt = SYSDATETIME() WHERE Khoa = @k
            ELSE INSERT INTO CauHinh (Khoa, GiaTri) VALUES (@k, @v)`);
  _cache = null;
  return ch;
}

/* Khoá THẬT để gọi API — .env thắng CSDL. */
async function khoaThat(pool) {
  const ch = await doc(pool);
  return {
    gemini: String(process.env.GEMINI_API_KEY || '').trim() || ch.geminiKey,
    openai: String(process.env.OPENAI_API_KEY || '').trim() || ch.openaiKey,
    geminiTuEnv: !!String(process.env.GEMINI_API_KEY || '').trim(),
    openaiTuEnv: !!String(process.env.OPENAI_API_KEY || '').trim()
  };
}

function cheKhoa(k) {
  const s = String(k || '');
  if (!s) return '';
  return s.length <= 6 ? '••••' : ('••••' + s.slice(-4));
}

/* Bản AN TOÀN để trả ra màn hình: không có khoá, chỉ có dấu vết "đã có / chưa có / từ .env". */
async function choManHinh(pool) {
  const ch = await doc(pool);
  const k = await khoaThat(pool);
  return {
    nhaCungCap: ch.nhaCungCap, geminiModel: ch.geminiModel, openaiModel: ch.openaiModel,
    soDongToiDa: ch.soDongToiDa, ngayGoc: ch.ngayGoc, soNgaySoSanh: ch.soNgaySoSanh,
    geminiKeyChe: cheKhoa(k.gemini), geminiTuEnv: k.geminiTuEnv, coGemini: !!k.gemini,
    openaiKeyChe: cheKhoa(k.openai), openaiTuEnv: k.openaiTuEnv, coOpenai: !!k.openai,
    modelGemini: MODEL_GEMINI, modelOpenai: MODEL_OPENAI
  };
}

/* v11.54: chọn NHÀ + KHOÁ + MODEL cho một lời gọi có ảnh (Kiểm vải v11.48, PCCC xác minh cháy v11.54) — MỘT chỗ (§0.2):
   khoá .env thắng CSDL (khoaThat); nhà theo cấu hình, thiếu khoá thì tự đổi sang nhà còn khoá; modelOverride (ô "model riêng"
   của màn gọi) thắng model AI_AUDIT nếu đúng hình dạng. Không khoá nào ⇒ ném lỗi nói rõ chỗ nhập — người gọi tự quyết fail-open. */
async function nhaVaModel(pool, modelOverride) {
  const ch = await doc(pool);
  const k = await khoaThat(pool);
  let ten = ch.nhaCungCap === 'openai' ? 'openai' : 'gemini';
  if (ten === 'gemini' && !k.gemini && k.openai) ten = 'openai';
  if (ten === 'openai' && !k.openai && k.gemini) ten = 'gemini';
  const apiKey = k[ten];
  if (!apiKey) throw new Error('Chưa có khoá API AI — nhập ở Báo cáo › AI rà soát › Cấu hình, hoặc GEMINI_API_KEY / OPENAI_API_KEY trong backend\\.env.');
  const model = chuanModel(modelOverride, '') || (ten === 'gemini' ? ch.geminiModel : ch.openaiModel);
  return { ten, apiKey, model };
}

module.exports = { doc, luu, khoaThat, choManHinh, cheKhoa, chuanModel, nhaVaModel, MODEL_GEMINI, MODEL_OPENAI, MAC_DINH };
