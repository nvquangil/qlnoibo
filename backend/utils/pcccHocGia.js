/* ================================================================================================
   pcccHocGia.js  (v11.54)  —  NHỚ BÁO GIẢ THEO HÌNH ẢNH (KHÔNG theo chỗ, KHÔNG theo camera)

   Nguyen 24/12/2026: *"nhớ báo giả nhưng chỉ theo hình ảnh, ko theo chỗ vì có thể di chuyển nhiều chỗ"* — cái áo đỏ hôm nay
   nằm bàn này, mai sang bàn khác, camera khác: nhớ theo CHỖ là vô ích, nhớ theo HÌNH thì vẫn nhận ra.

   MẪU = chính dòng CanhBaoChay mà NGƯỜI bấm 🚫 Báo giả (có AnhHash, BoMau = 0, xác nhận trong N ngày) — không bảng mới
   (CLAUDE.md §0.2). Luồng giám sát nạp danh sách mẫu mỗi 5 phút cùng danh sách camera, và ngay khi có người xác nhận.

   HASH = aHash 64 bit của VÙNG phát hiện (hộp YOLO) cắt trên ảnh GỐC (chưa vẽ khung đỏ) — dùng lại thuNho / aHash / hamming
   của kiemVaiPhanTich.js (v11.48), không viết hàm băm thứ hai. Hộp cắt theo vật thể nên nền xung quanh ít lọt vào; độ khác
   đo bằng số bit lệch trên 64 (mặc định ≤ 10 là "giống").

   🔴 AN TOÀN: khớp mẫu chỉ HẠ CẤP (không gọi điện / Telegram / Zalo / push) — vẫn ghi CanhBaoChay (TuLoc, TuLocTheoId) và
   báo nhẹ trong app. Người bấm ✅ Cháy thật trên dòng bị tự lọc ⇒ mẫu đã khớp bị BỎ (BoMau = 1) — xem routes/pccc.js confirm.

   Hai hàm THUẦN để bộ kiểm chạy thật: chuanHash, soKhop. hashVung cần sharp (chạy trong luồng giám sát).
   ================================================================================================ */
'use strict';

const RONG_SO = 640;   // thu ảnh về bề rộng này rồi mới băm — hộp nhỏ 40 px trên khung 1920 vẫn còn ~13 px để chia 8×8

function chuanHash(h) {
  const s = String(h == null ? '' : h).trim().toLowerCase();
  return /^[0-9a-f]{16}$/.test(s) ? s : '';
}

/* So một hash với danh sách mẫu [{ id, hash, cameraId }] ⇒ mẫu GẦN NHẤT có số bit khác ≤ nguong, hoặc null.
   Không xét camera, không xét vị trí — đúng yêu cầu "chỉ theo hình". */
function soKhop(hash, ds, nguong) {
  const h = chuanHash(hash);
  if (!h) return null;
  const PT = require('./kiemVaiPhanTich');
  const n = Number(nguong);
  const ng = Number.isFinite(n) ? Math.max(0, Math.min(64, Math.round(n))) : 10;
  let tot = null;
  for (const m of (Array.isArray(ds) ? ds : [])) {
    const mh = chuanHash(m && m.hash);
    if (!mh) continue;
    const d = PT.hamming(h, mh);
    if (d <= ng && (!tot || d < tot.khac)) tot = { id: Number(m.id) || 0, khac: d, cameraId: m.cameraId == null ? null : m.cameraId };
  }
  return tot;
}

/* Băm VÙNG hop = [x1, y1, x2, y2] PIXEL trên ảnh gốc `buf` (JPEG/PNG). Không có hộp ⇒ băm cả ảnh. */
async function hashVung(buf, hop) {
  const PT = require('./kiemVaiPhanTich');
  const nho = await PT.thuNho(buf, RONG_SO);
  const k = nho.w / (nho.W || nho.w);
  const b = Array.isArray(hop) && hop.length === 4 ? hop.map(v => Number(v) * k) : [0, 0, nho.w, nho.h];
  return PT.aHash(nho, b);
}

/* Tên file ảnh gốc đi kèm ảnh có khung: alert_3_2026… ⇒ goc_3_2026… (cùng thư mục backend\pccc_alerts). */
const tenGoc = (tenFile) => String(tenFile || '').replace(/^alert_/, 'goc_');

/* Hộp pixel ⇒ tỷ lệ 0..1 (3 chữ số) theo kích thước ảnh — cùng quy ước với IgnoreZones. */
function hopTyLe(hop, W, H) {
  if (!Array.isArray(hop) || hop.length !== 4) return null;
  const w = Number(W) || 1, h = Number(H) || 1;
  return hop.map((v, i) => Math.round(Math.max(0, Math.min(1, Number(v) / (i % 2 ? h : w))) * 1000) / 1000);
}

module.exports = { chuanHash, soKhop, hashVung, tenGoc, hopTyLe, RONG_SO };
