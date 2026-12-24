/* ================================================================================================
   pcccGoiDien.js  (v11.46, Nguyen 23/12/2026: "làm thêm cả 2 esms và speedsms")  —  KÊNH 5: GỌI ĐIỆN KHI CÓ CHÁY

   Vì sao có: Telegram bot và Zalo cá nhân (zca-js) chỉ NHẮN được, không bấm gọi được. Đêm khuya tin nhắn không
   đánh thức ai; cuộc gọi thì có. Dùng dịch vụ gọi tự động của chính nhà cung cấp SMS dự án đang có (guiOtp.js):

     · eSMS.vn   — có mẫu kịch bản (TemplateId tạo trên account.esms.vn): máy ĐỌC CHỮ, 3 biến theo thứ tự
                   loại (cháy/khói) || tên camera || khu vực  →  GET MakeCallTemplate_V2
                   không có mẫu: Voice OTP đọc dãy số (mặc định 114)   →  GET VoiceOTP
     · SpeedSMS  — chỉ có Voice OTP (đọc dãy số)                        →  POST voice/otp, Basic token:x
   Tài liệu tra 23/12/2026: developers.esms.vn/esms-api/ham-goi-voice/*, speedsms.vn/voice-api.

   Cấu hình: số điện thoại, bật/tắt, nhà cung cấp, mẫu, mã số, khoảng im — CHỌN TRÊN MÀN (CauHinh PCCC, pcccCauHinh.chuanGoi).
   Khoá API: SMS_API_KEY / SMS_SECRET (dùng chung OTP) hoặc riêng PCCC_GOI_API_KEY / PCCC_GOI_SECRET — trong backend\.env.

   LUẬT:
     1. Mỗi cảnh báo (kể cả báo giả) = một đợt gọi TÍNH TIỀN tới từng số ⇒ có khoảng IM LẶNG toàn cục (imGiay, mặc định 300 s):
        nhiều camera cùng thấy một đám cháy thì chỉ gọi MỘT đợt. "Gọi thử" bỏ qua khoảng im (boQuaIm).
     2. Gọi LẦN LƯỢT từng số (nhà cung cấp giới hạn tốc độ), số hỏng không chặn số sau.
     3. Mọi hàm trả { ok, ... } — KHÔNG ném; kênh này hỏng không được làm chậm popup/Telegram/Zalo (phatTatCa chạy song song).
     4. Không log khoá API. RequestId của eSMS = pccc-<mã cảnh báo>-<số> để nhà cung cấp tự chặn gọi trùng trong 24 h.
   ================================================================================================ */
'use strict';
const pcccCauHinh = require('./pcccCauHinh');
const { chuanHoaSDT } = require('./guiOtp');

const HET_GIO_MS = 15000;
const ESMS_OTP_URL = 'https://voiceapi.esms.vn/MainService.svc/json/VoiceOTP';
const ESMS_TEMPLATE_URL = 'https://voiceapi.esms.vn/MainService.svc/json/MakeCallTemplate_V2';
const SPEEDSMS_URL = 'https://api.speedsms.vn/index.php/voice/otp';

let lanGoiCuoi = 0;   // RAM: lúc bắt đầu đợt gọi gần nhất (khoảng im toàn cục)

/* Khoá + nhà cung cấp: chọn trên màn > SMS_PROVIDER; khoá riêng PCCC_GOI_* > SMS_*. */
function khoa(nhaChon) {
  const nha = String(nhaChon || process.env.SMS_PROVIDER || '').trim().toLowerCase();
  return {
    nha,
    apiKey: String(process.env.PCCC_GOI_API_KEY || process.env.SMS_API_KEY || '').trim(),
    secret: String(process.env.PCCC_GOI_SECRET || process.env.SMS_SECRET || '').trim()
  };
}

/* Số nội địa 0xxxxxxxxx (tài liệu hai nhà đều ví dụ dạng này); dùng chung chuanHoaSDT của guiOtp (84…). */
function soNoiDia(sdt) { const s = chuanHoaSDT(sdt); return s ? '0' + s.slice(2) : ''; }

/* Mã số máy đọc (Voice OTP): 3–8 chữ số; sai ⇒ 114 (số cứu hoả — người nghe hiểu ngay). */
function maSoHopLe(v) { const s = String(v == null ? '' : v).replace(/\D/g, ''); return (s.length >= 3 && s.length <= 8) ? s : '114'; }

/* Biến đưa vào mẫu eSMS: bỏ "||" (ký tự tách biến), xuống dòng; cắt ngắn. */
function sachBien(s, max) {
  return String(s == null ? '' : s).replace(/\|\|/g, ' ').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 60);
}
function noiDungGoi(cb) {
  return {
    loai: String(cb && cb.LoaiCanhBao).toUpperCase() === 'FIRE' ? 'cháy' : 'khói',
    camera: sachBien(cb && cb.TenCamera, 60) || 'camera',
    khuVuc: sachBien(cb && cb.KhuVuc, 60) || 'chưa ghi khu vực'
  };
}

async function docJson(res) { return res.json().catch(() => ({})); }

async function goiEsms(so, cb, c, k) {
  const qs = new URLSearchParams({ ApiKey: k.apiKey, SecretKey: k.secret, Phone: so });
  let url, kieu;
  if (c.esmsTemplateId) {
    const nd = noiDungGoi(cb);
    qs.set('TemplateId', c.esmsTemplateId);
    qs.set('VariableListStr', [nd.loai, nd.camera, nd.khuVuc].join('||'));
    qs.set('Voice', 'female'); qs.set('Speed', '0');
    qs.set('RequestId', ('pccc-' + ((cb && cb.Id) || 'thu' + Date.now()) + '-' + so).slice(0, 50));
    url = ESMS_TEMPLATE_URL + '?' + qs.toString(); kieu = 'template';
  } else {
    qs.set('Code', maSoHopLe(c.maSo)); qs.set('Voice', 'female'); qs.set('Speed', '0');
    url = ESMS_OTP_URL + '?' + qs.toString(); kieu = 'otp';
  }
  const res = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(HET_GIO_MS) });
  const j = await docJson(res);
  if (String(j.CodeResult) === '100') return { ok: true, id: j.SMSID || null, kieu, nha: 'esms' };
  return { ok: false, nha: 'esms', loi: 'eSMS từ chối: ' + (j.ErrorMessage || j.CodeResult || ('HTTP ' + res.status)) };
}

async function goiSpeedsms(so, cb, c, k) {
  const res = await fetch(SPEEDSMS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(k.apiKey + ':x').toString('base64') },
    body: JSON.stringify({ to: so, content: maSoHopLe(c.maSo) }),
    signal: AbortSignal.timeout(HET_GIO_MS)
  });
  const j = await docJson(res);
  if (j.status === 'success') return { ok: true, id: (j.data && j.data.tranId) || null, kieu: 'otp', nha: 'speedsms' };
  return { ok: false, nha: 'speedsms', loi: 'SpeedSMS từ chối: ' + (j.message || j.code || ('HTTP ' + res.status)) };
}

/* Gọi MỘT số. Trả { ok, id, kieu, nha } hoặc { ok:false, loi | boQua }. */
async function goiMot(sdt, cb, ch, tuyChon) {
  const c = (ch && ch.goi) || pcccCauHinh.MAC_DINH.goi;
  const k = khoa(c.nhaCungCap);
  const so = soNoiDia(sdt);
  if (!so) return { ok: false, loi: 'Số điện thoại không hợp lệ: ' + String(sdt || '(trống)') };
  if (!k.apiKey) return { ok: false, boQua: 'chua-cau-hinh', loi: 'Chưa có SMS_API_KEY (hoặc PCCC_GOI_API_KEY) trong backend\\.env.' };
  try {
    if (k.nha === 'esms') return await goiEsms(so, cb, c, k);
    if (k.nha === 'speedsms') return await goiSpeedsms(so, cb, c, k);
    return { ok: false, boQua: 'chua-cau-hinh', loi: 'Nhà cung cấp gọi không hợp lệ: "' + k.nha + '" — chọn eSMS/SpeedSMS trên màn hoặc SMS_PROVIDER trong .env.' };
  } catch (e) { return { ok: false, nha: k.nha, loi: 'Gọi lỗi: ' + (e && e.message) }; }
}

/* Gọi CẢ danh sách cho một cảnh báo. tuyChon.boQuaIm = true (gọi thử) bỏ qua khoảng im. */
async function goiTatCa(cb, ch, tuyChon) {
  const t = tuyChon || {};
  const c = (ch && ch.goi) || pcccCauHinh.MAC_DINH.goi;
  if (!c.bat || !c.soDienThoai.length) return { ok: false, boQua: 'chua-cau-hinh' };
  const imMs = (Number(c.imGiay) || 300) * 1000;
  const conMs = lanGoiCuoi + imMs - Date.now();
  if (!t.boQuaIm && conMs > 0) return { ok: false, boQua: 'dang-im', conGiay: Math.ceil(conMs / 1000) };
  lanGoiCuoi = Date.now();
  let gui = 0; const loi = [];
  for (const so of c.soDienThoai) {
    const r = await goiMot(so, cb, ch, t);
    if (r.ok) gui++; else loi.push(soNoiDia(so) + ': ' + (r.loi || r.boQua));
  }
  if (loi.length) console.error('[pccc] goi dien:', loi.join(' | '));
  return { ok: gui > 0, gui, tong: c.soDienThoai.length, loi: loi.length ? loi : null };
}

module.exports = {
  goiTatCa, goiMot, noiDungGoi, soNoiDia, maSoHopLe, khoa, HET_GIO_MS,
  /* cho bộ kiểm — không dùng ở nơi khác */
  __kiem: { datLanGoiCuoi: (t) => { lanGoiCuoi = Number(t) || 0; } }
};
