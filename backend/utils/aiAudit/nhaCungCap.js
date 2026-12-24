/* ================================================================================================
   aiAudit/nhaCungCap.js — v10.61. HAI BỘ NỐI: Google Gemini (@google/genai) và OpenAI (openai).

   🔴 NẠP SDK LƯỜI (require bên trong hàm, có try/catch). Máy chủ chưa `npm install` hai gói này thì
   CHỈ phần AI báo "chưa cài", mọi phân hệ khác chạy bình thường — không được để `require` ở đầu
   file làm sập server.js lúc khởi động (bài học chat.js / zalocanhan.js: nạp tại chỗ, lỗi thì chỉ
   chức năng đó chết).

   Một giao diện chung cho cả hai:  goi(ten, { model, apiKey, heThong, noiDung }) → { vanBan, token, ms }
     · `heThong`  = chỉ dẫn vai trò (system prompt)
     · `noiDung`  = yêu cầu + dữ liệu
   Mọi khác biệt API giấu ở đây. Nơi gọi KHÔNG biết đang nói chuyện với ai.

   Thời gian chờ: AI phân tích vài chục KB dữ liệu mất 20–120 giây ⇒ timeout 180 giây, chạy NỀN
   (xem congViec.js), không chạy trong request HTTP (apiFetch của màn hình cắt ở 30 giây).
   ================================================================================================ */
'use strict';

const TIMEOUT_MS = Math.max(30, Number(process.env.AI_AUDIT_TIMEOUT_GIAY) || 180) * 1000;

function hetGio(ms, nhan) {
  return new Promise((resolve, reject) => setTimeout(() => reject(new Error(nhan + ' không trả lời sau ' + Math.round(ms / 1000) + ' giây.')), ms));
}

/* Dịch lỗi SDK sang tiếng người — người dùng cuối không đọc được "401 Unauthorized" hay "RESOURCE_EXHAUSTED". */
function dichLoi(ten, e) {
  const s = String((e && e.message) || e || '');
  const ma = Number(e && (e.status || e.code || (e.error && e.error.code))) || 0;
  if (/API key not valid|Incorrect API key|invalid_api_key|401/i.test(s) || ma === 401) return ten + ': khoá API không đúng hoặc đã bị thu hồi — kiểm tra lại ở Cấu hình.';
  if (/quota|RESOURCE_EXHAUSTED|insufficient_quota|429/i.test(s) || ma === 429) return ten + ': hết hạn mức / bị giới hạn tốc độ (429). Chờ một lúc hoặc nạp thêm tín dụng.';
  if (/not found|NOT_FOUND|does not exist|404/i.test(s) || ma === 404) return ten + ': model không tồn tại hoặc tài khoản chưa được dùng model này — đổi model ở Cấu hình.';
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|fetch failed|network/i.test(s)) return ten + ': máy chủ không ra được Internet (' + s.slice(0, 80) + ').';
  if (/Cannot find module/i.test(s)) return ten + ': chưa cài thư viện trên máy chủ — chạy trong thư mục backend:  npm install @google/genai openai  rồi pm2 restart.';
  return ten + ': ' + s.slice(0, 300);
}

/* ---------------- Gemini ---------------- */
/* 🔴 v10.62a — LỖI THẬT 5/12/2026:
     "Developer instruction is not enabled for api version v1. Use api version v1beta instead."
   `systemInstruction` (Google gọi là "developer instruction") CHỈ có ở **v1beta**, mà SDK mặc định
   đi đường **v1** ⇒ mọi lần chạy đều 400. Hai lớp vá:
     1. Ép `httpOptions.apiVersion = 'v1beta'` ngay ở client (cách chính thức, xác minh tại
        googleapis.github.io/js-genai — HttpOptions.apiVersion).
     2. Nếu VẪN hỏng vì chỉ dẫn hệ thống (SDK cũ, model không nhận), **tự gọi lại một lần**
        KHÔNG kèm `systemInstruction` mà ghép `heThong` vào đầu nội dung. Kết quả y hệt.
   Luật §0.1.4: thiếu một thứ phụ thì lùi, không được chết. */
const RE_LOI_CHI_DAN = /developer instruction|system_?instruction|systemInstruction|api version v1\b/i;

/* Lỗi Gemini + nhắc thêm nếu tên model không phải dòng `gemini-*` (hay gặp: trót chọn model
   tác tử `antigravity-…` / `deep-research-…` — chúng chạy theo khuôn khác nên báo lỗi khó hiểu). */
function loiGemini(o, e) {
  let s = dichLoi('Gemini', e);
  if (!/^gemini-/i.test(String((o && o.model) || ''))) {
    s += ' ⚠️ Model đang chọn là "' + String((o && o.model) || '') + '" — không thuộc dòng'
      + ' gemini-* (có thể là model tác tử/ảnh/giọng nói, không dùng để đọc báo cáo được).'
      + ' Vào ⚙️ Cấu hình chọn một model gemini-* (ví dụ gemini-4-hydrogen).';
  }
  return s;
}

/* v11.48: kèm ẢNH (kiemVaiAI) — Gemini: contents thành mảng parts (chữ + inlineData base64); không ảnh ⇒ chuỗi như cũ.
   Người gọi cũ (congViec.js) không truyền `anh` nên không đổi gì. */
function ghepNoiDung(o, kemHeThong) {
  const chu = kemHeThong ? String(o.noiDung || '') : (String(o.heThong || '') + '\n\n---\n\n' + String(o.noiDung || ''));
  if (!o.anh || !o.anh.buffer) return chu;
  return [{ role: 'user', parts: [{ text: chu }, { inlineData: { mimeType: o.anh.mime || 'image/jpeg', data: Buffer.from(o.anh.buffer).toString('base64') } }] }];
}
/* v11.48: OpenAI — content của user thành mảng {text} + {image_url data:…} khi có ảnh. */
function noiDungOpenAI(o) {
  if (!o.anh || !o.anh.buffer) return o.noiDung;
  return [{ type: 'text', text: String(o.noiDung || '') },
    { type: 'image_url', image_url: { url: 'data:' + (o.anh.mime || 'image/jpeg') + ';base64,' + Buffer.from(o.anh.buffer).toString('base64') } }];
}

function dungThamSo(o, kemHeThong) {
  const cfg = {
    temperature: 0.2,                 // rà soát số liệu: cần ổn định, không cần "sáng tạo"
    /* 🔴 v10.61a: các model Gemini 3.x / 4.x là model "suy nghĩ" — token suy nghĩ ĐƯỢC TÍNH
       vào maxOutputTokens. Để 8192 như bản đầu thì model có thể tiêu hết vào phần suy nghĩ
       rồi trả về chuỗi RỖNG, và báo cáo lưu được một trang trắng mà không ai biết vì sao.
       32768 đủ cho phần suy nghĩ + một báo cáo dài; vẫn có chặn rỗng ở dưới. */
    maxOutputTokens: Number(o.maxOutputTokens) || 32768   // v11.48: hỏi ảnh (JSON ngắn) chỉ cần 2048
  };
  if (kemHeThong) cfg.systemInstruction = o.heThong;
  return {
    model: o.model,
    contents: ghepNoiDung(o, kemHeThong),
    config: cfg
  };
}

async function goiGemini(o) {
  let GoogleGenAI;
  try { ({ GoogleGenAI } = require('@google/genai')); }
  catch (e) { throw new Error(dichLoi('Gemini', e)); }
  /* apiVersion v1beta: BẮT BUỘC cho systemInstruction. Cho phép đổi bằng biến môi trường
     AI_AUDIT_GEMINI_APIVER nếu mai kia Google đổi tên phiên bản — khỏi phải sửa mã. */
  const ai = new GoogleGenAI({
    apiKey: o.apiKey,
    httpOptions: { apiVersion: String(process.env.AI_AUDIT_GEMINI_APIVER || 'v1beta') }
  });
  const t0 = Date.now();
  let r = null;
  try {
    r = await Promise.race([ai.models.generateContent(dungThamSo(o, true)), hetGio(TIMEOUT_MS, 'Gemini')]);
  } catch (e1) {
    if (!RE_LOI_CHI_DAN.test(String((e1 && e1.message) || e1 || ''))) throw new Error(loiGemini(o, e1));
    /* Lùi: bỏ systemInstruction, ghép chỉ dẫn vào đầu nội dung. Gọi lại ĐÚNG MỘT LẦN. */
    try {
      r = await Promise.race([ai.models.generateContent(dungThamSo(o, false)), hetGio(TIMEOUT_MS, 'Gemini')]);
    } catch (e2) { throw new Error(loiGemini(o, e2)); }
  }
  try {
    const vanBan = (r && typeof r.text === 'string') ? r.text : (r && r.text ? String(r.text) : '');
    const um = (r && r.usageMetadata) || {};
    if (!String(vanBan).trim()) {
      /* Rỗng = hoặc hết token khi đang suy nghĩ, hoặc bị bộ lọc an toàn chặn. Nói rõ, đừng lưu trang trắng. */
      const lyDo = (r && r.candidates && r.candidates[0] && r.candidates[0].finishReason) || '';
      throw new Error('Gemini trả về rỗng' + (lyDo ? ' (' + lyDo + ')' : '')
        + '. Thường do model tiêu hết hạn mức chữ vào phần suy nghĩ — giảm "Dòng tối đa / danh sách"'
        + ' hoặc thu hẹp phạm vi rà soát, rồi chạy lại.');
    }
    return { vanBan, token: Number(um.totalTokenCount) || null, ms: Date.now() - t0 };
  } catch (e) { throw new Error(dichLoi('Gemini', e)); }
}

/* ---------------- OpenAI ---------------- */
/* o-series (o3-mini, o1…) và dòng gpt-5 trở lên là model "suy luận": KHÔNG nhận `temperature`,
   và dùng `max_completion_tokens` thay cho `max_tokens`. Gửi sai tham số là 400 ngay.
   v10.61a: thêm gpt-5+ vào luật này. Nếu OpenAI lại đổi, lỗi 400 sẽ được dichLoi hiện nguyên văn
   ở màn hình — đổi model khác là qua, không phải sửa mã gấp. */
function laModelSuyLuan(model) {
  const s = String(model || '');
  return /^o\d/i.test(s) || /^gpt-([5-9]|\d{2,})/i.test(s);
}

async function goiOpenAI(o) {
  let OpenAI;
  try { OpenAI = require('openai'); OpenAI = OpenAI.default || OpenAI; }
  catch (e) { throw new Error(dichLoi('ChatGPT', e)); }
  const client = new OpenAI({ apiKey: o.apiKey, timeout: TIMEOUT_MS });
  const t0 = Date.now();
  const thamSo = {
    model: o.model,
    messages: [{ role: 'system', content: o.heThong }, { role: 'user', content: noiDungOpenAI(o) }]
  };
  if (laModelSuyLuan(o.model)) thamSo.max_completion_tokens = Number(o.maxOutputTokens) || 32768;   // token suy luận tính chung
  else { thamSo.temperature = 0.2; thamSo.max_tokens = Number(o.maxOutputTokens) || 8192; }
  try {
    const r = await Promise.race([client.chat.completions.create(thamSo), hetGio(TIMEOUT_MS, 'ChatGPT')]);
    const vanBan = (r && r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || '';
    const u = (r && r.usage) || {};
    if (!String(vanBan).trim()) {
      const lyDo = (r && r.choices && r.choices[0] && r.choices[0].finish_reason) || '';
      throw new Error('ChatGPT trả về rỗng' + (lyDo ? ' (' + lyDo + ')' : '')
        + '. Thường do tiêu hết hạn mức chữ vào phần suy luận — giảm "Dòng tối đa / danh sách"'
        + ' hoặc thu hẹp phạm vi rà soát, rồi chạy lại.');
    }
    return { vanBan: String(vanBan), token: Number(u.total_tokens) || null, ms: Date.now() - t0 };
  } catch (e) { throw new Error(dichLoi('ChatGPT', e)); }
}

async function goi(ten, o) {
  if (!o || !o.apiKey) throw new Error((ten === 'gemini' ? 'Gemini' : 'ChatGPT') + ': chưa có khoá API — nhập ở Cấu hình hoặc đặt trong backend\\.env.');
  if (ten === 'gemini') return goiGemini(o);
  if (ten === 'openai') return goiOpenAI(o);
  throw new Error('Nhà cung cấp không hợp lệ: ' + ten);
}

/* ================================================================================================
   DANH SÁCH MODEL — HỎI THẲNG NHÀ CUNG CẤP (v10.61a, Nguyen 5/12/2026)

   Vì sao: tên model do Google/OpenAI đặt và đổi vài tháng một lần. Khoá cứng danh sách trong mã
   là bom hẹn giờ — đã nổ ngay bản đầu (`gemini-2.0-flash` bị ngắt, `gemini-2.5-*` chỉ phục vụ dự
   án cũ, còn `gemini-4-hydrogen` Nguyen đang dùng thì không có trong danh sách). Nay danh sách
   LẤY TỪ CHÍNH API, danh sách trong `cauHinh.js` chỉ là phao khi không gọi được.

   Dùng `fetch` thẳng (Node ≥ 18 có sẵn), KHÔNG qua SDK: hai endpoint này ổn định và không phụ
   thuộc phiên bản gói — chưa `npm install` vẫn tra được tên model.
   🔴 Khoá API chỉ đi RA phía nhà cung cấp, KHÔNG bao giờ trả về màn hình.
   ================================================================================================ */
const TIMEOUT_DS_MS = 20000;

/* Model sinh ảnh / giọng nói / video / nhúng — không dùng để đọc báo cáo, lọc khỏi danh sách. */
const RE_BO = /(embedding|embed|tts|image|imagen|veo|lyria|audio|live|transcribe|robotics|vision-only|guard)/i;
/* 🔴 v10.62a: Google trả cả model TÁC TỬ (`antigravity-preview-…`, `deep-research-…`) trong
   /v1beta/models — chúng CÓ `generateContent` nhưng chạy theo khuôn khác, chọn vào là lỗi khó hiểu.
   Đã vấp thật: Nguyen chọn `antigravity-preview-09-2026` ⇒ 400. Nay chỉ giữ model tên `gemini-*`.
   Model chat mới mà Google đặt tên khác sẽ không hiện trong gợi ý — nhưng ô vẫn GÕ TAY được. */
const RE_GIU_GEMINI = /^gemini-/i;

async function layJson(url, headers) {
  const bo = new AbortController();
  const h = setTimeout(() => bo.abort(), TIMEOUT_DS_MS);
  try {
    const r = await fetch(url, { headers: headers || {}, signal: bo.signal });
    const t = await r.text();
    let j = null;
    try { j = JSON.parse(t); } catch (e) { j = null; }
    if (!r.ok) {
      const e = new Error((j && (j.error && (j.error.message || j.error.type))) || ('HTTP ' + r.status));
      e.status = r.status;
      throw e;
    }
    return j || {};
  } finally { clearTimeout(h); }
}

async function dsModelGemini(apiKey) {
  const j = await layJson('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000&key='
    + encodeURIComponent(apiKey));
  return (j.models || [])
    .filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0)
    .map(m => ({
      id: String(m.name || '').replace(/^models\//, ''),
      ten: m.displayName || '',
      vao: m.inputTokenLimit || null,
      ra: m.outputTokenLimit || null
    }))
    .filter(m => m.id && RE_GIU_GEMINI.test(m.id) && !RE_BO.test(m.id));
}

async function dsModelOpenAI(apiKey) {
  const j = await layJson('https://api.openai.com/v1/models', { Authorization: 'Bearer ' + apiKey });
  return (j.data || [])
    .map(m => ({ id: String(m.id || ''), ten: '', vao: null, ra: null }))
    .filter(m => /^(gpt|o\d|chatgpt)/i.test(m.id) && !RE_BO.test(m.id));
}

/* Sắp xếp: mới nhất lên đầu (so sánh số trong tên theo thứ tự tự nhiên). */
function xepMoiTruoc(ds) {
  const so = (s) => (String(s).match(/\d+(\.\d+)?/g) || []).map(Number);
  return ds.sort((a, b) => {
    const x = so(a.id), y = so(b.id);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const u = y[i] == null ? -1 : y[i], v = x[i] == null ? -1 : x[i];
      if (u !== v) return u - v;
    }
    return a.id.localeCompare(b.id);
  });
}

/* Trả { ds, nguon:'api' }. Lỗi thì NÉM — nơi gọi tự lùi về danh sách gợi ý tĩnh. */
async function dsModel(ten, apiKey) {
  if (!apiKey) throw new Error((ten === 'gemini' ? 'Gemini' : 'ChatGPT') + ': chưa có khoá API nên không tra được danh sách model.');
  if (typeof fetch !== 'function') throw new Error('Node trên máy chủ quá cũ (cần Node ≥ 18) nên không tra được danh sách model.');
  try {
    const ds = ten === 'gemini' ? await dsModelGemini(apiKey) : await dsModelOpenAI(apiKey);
    return { ds: xepMoiTruoc(ds), nguon: 'api' };
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error((ten === 'gemini' ? 'Gemini' : 'ChatGPT') + ': tra danh sách model quá 20 giây.');
    throw new Error(dichLoi(ten === 'gemini' ? 'Gemini' : 'ChatGPT', e));
  }
}

/* Kiểm xem SDK đã cài chưa — để màn Cấu hình nói trước, không đợi bấm Chạy mới biết. */
function daCaiSDK() {
  const thu = (t) => { try { require.resolve(t); return true; } catch (e) { return false; } };
  return { gemini: thu('@google/genai'), openai: thu('openai') };
}

module.exports = { goi, dsModel, daCaiSDK, dichLoi, laModelSuyLuan, TIMEOUT_MS, dungThamSo, ghepNoiDung, noiDungOpenAI };
