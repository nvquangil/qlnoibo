/* ================================================================================================
   kiemVaiAI.js  (v11.48)  —  HỎI AI (Gemini / ChatGPT) VỀ MỘT ẢNH VẢI: có lỗi không, lỗi gì, ở đâu

   DÙNG LẠI lớp nối AI của "AI rà soát" (v10.61): utils/aiAudit/nhaCungCap.goi (SDK nạp lười, timeout, dịch lỗi)
   + utils/aiAudit/cauHinh (nhà cung cấp, model, khoá API: .env thắng CSDL). Chỉ thêm ảnh vào tham số (`anh`).
   KHÔNG có cấu hình AI thứ hai: khoá/model đặt ở Báo cáo › AI rà soát › Cấu hình; Kiểm vải chỉ cho đè tên model.

   🔴 Ảnh vải đi ra Google/OpenAI — Nguyen biết và chấp nhận (cùng mức với AI rà soát). Không gửi gì ngoài ảnh + tên vải.
   Trả { coLoi, loi:[{loai,x,y,w,h,moTa}], nhanXet, nha, model, ms, token }. Hàm phanTichJson THUẦN để bộ kiểm chạy.
   ================================================================================================ */
'use strict';
const nhaCungCap = require('./aiAudit/nhaCungCap');
const aiCauHinh = require('./aiAudit/cauHinh');
const PT = require('./kiemVaiPhanTich');

const HE_THONG = 'Bạn là kỹ thuật viên kiểm tra chất lượng vải (QC) trong xưởng may. Người dùng gửi ảnh chụp bề mặt cây vải đang chạy qua máy kiểm. '
  + 'Nhiệm vụ: tìm lỗi vải NHÌN THẤY ĐƯỢC: rút sợi (sợi bị kéo, đứt, vệt mảnh khác nền), sọc (dải khác màu hoặc khác độ dày, ngang hay dọc), '
  + 'bẩn (vết bẩn, đốm dầu, ố, mực), lỗ hoặc rách. Trả lời CHỈ bằng MỘT JSON hợp lệ, không chữ nào ngoài JSON.';

function cauHoi(b) {
  const o = b || {};
  return `Ảnh bề mặt vải${o.tenVai ? ' (' + o.tenVai + ')' : ''}. Trả về đúng dạng:\n`
    + '{"coLoi": true hoặc false, "loi": [{"loai": "RUT_SOI" | "SOC" | "BAN" | "LO" | "KHAC", "x": 0..1, "y": 0..1, "w": 0..1, "h": 0..1, "moTa": "ngắn gọn"}], "nhanXet": "một câu"}\n'
    + 'x, y là góc trên-trái; w, h là bề rộng, chiều cao — tất cả theo TỶ LỆ của khung hình (0..1). Không có lỗi thì "coLoi": false và "loi": []. '
    + 'Hoa văn in/dệt lặp đều, nếp gấp nhẹ, bóng đèn, mép vải KHÔNG phải lỗi.'
    + (o.goiY ? ' Máy đang nghi: ' + String(o.goiY).slice(0, 300) + '. Hãy xác nhận hoặc bác.' : '');
}

/* THUẦN: chữ AI trả ⇒ { coLoi, loi, nhanXet }. Chịu được ```json ... ```, chữ thừa trước/sau JSON. */
function phanTichJson(vanBan) {
  const s = String(vanBan || '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('AI không trả JSON: ' + s.slice(0, 120));
  let o;
  try { o = JSON.parse(s.slice(a, b + 1)); } catch (e) { throw new Error('JSON của AI hỏng: ' + s.slice(0, 120)); }
  const cl = (v) => Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 1e4) / 1e4;
  const loi = (Array.isArray(o.loi) ? o.loi : []).map(l => {
    const t = String((l && l.loai) || '').toUpperCase().replace(/[^A-Z_]/g, '');
    return { loai: PT.LOAI.includes(t) ? t : 'KHAC', x: cl(l && l.x), y: cl(l && l.y), w: cl(l && l.w), h: cl(l && l.h), moTa: String((l && l.moTa) || '').slice(0, 200) };
  }).slice(0, 10);
  return { coLoi: !!o.coLoi, loi, nhanXet: String(o.nhanXet || '').slice(0, 300) };
}

async function hoiAI(pool, buf, b) {
  const o = b || {};
  const ch = await aiCauHinh.doc(pool);
  const k = await aiCauHinh.khoaThat(pool);
  let ten = ch.nhaCungCap === 'openai' ? 'openai' : 'gemini';
  if (ten === 'gemini' && !k.gemini && k.openai) ten = 'openai';
  if (ten === 'openai' && !k.openai && k.gemini) ten = 'gemini';
  const apiKey = k[ten];
  if (!apiKey) throw new Error('Chưa có khoá API AI — nhập ở Báo cáo › AI rà soát › Cấu hình, hoặc GEMINI_API_KEY / OPENAI_API_KEY trong backend\\.env.');
  const model = String(o.modelOverride || '').trim() || (ten === 'gemini' ? ch.geminiModel : ch.openaiModel);
  const r = await nhaCungCap.goi(ten, { model, apiKey, heThong: HE_THONG, noiDung: cauHoi(o), anh: { buffer: buf, mime: 'image/jpeg' }, maxOutputTokens: 2048 });
  return Object.assign(phanTichJson(r.vanBan), { nha: ten, model, ms: r.ms, token: r.token });
}

module.exports = { hoiAI, phanTichJson, cauHoi, HE_THONG };
