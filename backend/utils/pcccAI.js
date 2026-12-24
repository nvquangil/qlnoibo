/* ================================================================================================
   pcccAI.js  (v11.54)  —  AI XÁC MINH ẢNH TRƯỚC KHI BÁO CHÁY ("con mắt thứ hai")

   Nguyen 24/12/2026: *"ảnh gửi AI để xác minh chính xác"* — chấp nhận ảnh camera xưởng đi ra Google/OpenAI (cùng mức AI rà soát
   và Kiểm vải). Không gửi gì ngoài ảnh + tên camera/khu vực + loại máy nghi.

   DÙNG LẠI lớp nối AI của AI rà soát: aiAudit/nhaCungCap.goi (SDK nạp lười, có ảnh từ v11.48) + aiAudit/cauHinh.nhaVaModel
   (nhà / khoá .env thắng CSDL / model) — KHÔNG cấu hình AI thứ hai (§0.2). PCCC chỉ cho đè tên model, ngưỡng chắc, hết giờ
   (pcccCauHinh.ai).

   🔴 LUẬT AN TOÀN — "FAIL-OPEN": AI lỗi / hết giờ / chưa khoá / JSON hỏng / không chắc ⇒ BÁO TO như không có AI.
   AI chỉ được HẠ CẤP khi nói rõ KHÔNG lửa, KHÔNG khói với độ chắc ≥ ngưỡng (mặc định 0,7). Hạ cấp vẫn ghi lịch sử + báo nhẹ.
   Bỏ sót một đám cháy đắt hơn mọi cuộc gọi thừa.

   Hàm THUẦN để bộ kiểm chạy thật: cauHoi, phanTichJson, quyetDinh. xacMinh gọi mạng (bộ kiểm chạy với nhaCungCap giả).
   ================================================================================================ */
'use strict';

const HE_THONG = 'Bạn là nhân viên trực phòng cháy chữa cháy, xem ảnh từ camera giám sát trong xưởng may. Nhiệm vụ: xác minh trong ảnh có LỬA '
  + 'hoặc KHÓI THẬT đang cháy hay không. Máy hay nhận nhầm: quần áo / vải / cây vải màu đỏ, cam, vàng; đèn, nắng chiếu, phản chiếu, đèn hàn; '
  + 'hơi nước, bụi vải, sương; màn hình, hình in, cờ. Chỉ kết luận KHÔNG cháy khi thấy rõ vật thể thật là gì; không chắc thì để tinCay thấp. '
  + 'Trả lời CHỈ bằng MỘT JSON hợp lệ, không chữ nào ngoài JSON.';

/* vung: [x1%, y1%, x2%, y2%] (số nguyên) trên ảnh gốc, hoặc 'khung' khi ảnh gửi đi đã vẽ khung màu, hoặc null. */
function cauHoi(cb, vung) {
  const o = cb || {};
  const loai = String(o.LoaiCanhBao || '').toUpperCase() === 'FIRE' ? 'LỬA' : 'KHÓI';
  const tc = Math.round((Number(o.DoTinCay) || 0) * 100);
  const v = Array.isArray(vung) && vung.length === 4
    ? ` ở vùng ngang ${vung[0]}%–${vung[2]}%, dọc ${vung[1]}%–${vung[3]}% của khung hình (góc trên-trái là 0%)`
    : (vung === 'khung' ? ' trong khung màu đã vẽ trên ảnh' : '');
  return `Máy phát hiện ${loai} với độ tin cậy ${tc}%${v}. Camera: ${o.TenCamera || ''}${o.KhuVuc ? ' (' + o.KhuVuc + ')' : ''}. Trả về đúng dạng:\n`
    + '{"coChay": true hoặc false, "coKhoi": true hoặc false, "tinCay": 0..1, "lyDo": "một câu ngắn; nếu không phải cháy thì nói rõ vật thể thật là gì"}';
}

/* THUẦN: chữ AI trả ⇒ { coChay, coKhoi, tinCay, lyDo }. Chịu ```json … ```, chữ thừa trước/sau. Không JSON ⇒ ném (người gọi fail-open). */
function phanTichJson(vanBan) {
  const s = String(vanBan || '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('AI không trả JSON: ' + s.slice(0, 120));
  let o;
  try { o = JSON.parse(s.slice(a, b + 1)); } catch (e) { throw new Error('JSON của AI hỏng: ' + s.slice(0, 120)); }
  const bool = (v) => v === true || v === 1 || String(v).trim().toLowerCase() === 'true';
  const tc = Number(o.tinCay);
  return { coChay: bool(o.coChay), coKhoi: bool(o.coKhoi), tinCay: Number.isFinite(tc) ? Math.min(1, Math.max(0, tc)) : 0, lyDo: String(o.lyDo || '').trim().slice(0, 300) };
}

/* THUẦN: kết quả AI + ngưỡng ⇒ { loc, chu }. loc = được hạ cấp: CHỈ khi không lửa, không khói VÀ chắc ≥ ngưỡng (kẹp 0,5..1). */
function quyetDinh(kq, nguong) {
  const n = Number(nguong);
  const ng = Number.isFinite(n) ? Math.min(1, Math.max(0.5, n)) : 0.7;
  if (!kq || typeof kq !== 'object') return { loc: false, chu: '' };
  const tc = Number(kq.tinCay) || 0;
  const co = !!(kq.coChay || kq.coKhoi);
  const nhan = co ? ('có ' + [kq.coChay ? 'lửa' : '', kq.coKhoi ? 'khói' : ''].filter(Boolean).join(' + ')) : 'không thấy lửa/khói';
  const chu = `AI: ${nhan} (${tc.toFixed(2)})${kq.lyDo ? ' — ' + kq.lyDo : ''}`.slice(0, 500);
  return { loc: !co && tc >= ng, chu };
}

/* Gọi AI thật. anh = { buffer, mime, vung }; cb = dòng cảnh báo (LoaiCanhBao, DoTinCay, TenCamera, KhuVuc); chAi = pcccCauHinh.ai.
   Ném lỗi khi: chưa khoá, hết giờ, SDK lỗi, JSON hỏng — người gọi (pcccGiamSat.phatSauKhiGhi) bắt và BÁO TO. */
async function xacMinh(pool, anh, cb, chAi) {
  const c = chAi || {};
  const bd = Date.now();
  /* Cấu hình đã kẹp 5..60 s (pcccCauHinh.chuanAI); ở đây nới 1..120 để bộ kiểm chạy thật được với 1 s. */
  const hetGioMs = Math.max(1, Math.min(120, Number(c.hetGioGiay) || 15)) * 1000;
  const aiCauHinh = require('./aiAudit/cauHinh');
  const nhaCungCap = require('./aiAudit/nhaCungCap');
  const { ten, apiKey, model } = await aiCauHinh.nhaVaModel(pool, c.model);
  /* KHÔNG unref() bộ hẹn giờ: unref thì khi tiến trình không còn việc gì khác (bộ kiểm, hoặc máy chủ đang tắt) Node thoát NGAY
     giữa lúc chờ AI — lời gọi không bao giờ hết giờ. Hẹn giờ ≤ 60 s và luôn clearTimeout ở finally. */
  let hen = null;
  const hetGio = new Promise((_, rej) => { hen = setTimeout(() => rej(new Error('AI quá ' + (hetGioMs / 1000) + ' giây — bỏ qua, báo như thường')), hetGioMs); });
  let r;
  try {
    r = await Promise.race([
      nhaCungCap.goi(ten, { model, apiKey, heThong: HE_THONG, noiDung: cauHoi(cb, anh && anh.vung), anh: { buffer: anh.buffer, mime: anh.mime || 'image/jpeg' }, maxOutputTokens: 512 }),
      hetGio
    ]);
  } finally { if (hen) clearTimeout(hen); }
  const kq = phanTichJson(r && r.vanBan);
  return Object.assign(kq, { nha: ten, model, ms: Date.now() - bd }, quyetDinh(kq, c.nguongTinCay));
}

/* Cho màn Kênh báo: có khoá không, nhà/model nào — KHÔNG trả khoá. */
async function trangThai(pool, modelOverride) {
  try {
    const r = await require('./aiAudit/cauHinh').nhaVaModel(pool, modelOverride || '');
    return { coKhoa: true, nha: r.ten, model: r.model };
  } catch (e) { return { coKhoa: false, nha: '', model: '', loi: e.message }; }
}

module.exports = { HE_THONG, cauHoi, phanTichJson, quyetDinh, xacMinh, trangThai };
