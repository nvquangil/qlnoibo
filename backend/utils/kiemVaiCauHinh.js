/* ================================================================================================
   kiemVaiCauHinh.js  (v11.48)  —  CẤU HÌNH KIỂM VẢI, khoá CauHinh = 'KIEMVAI' (migration_v940)

   Đúng khuôn pcccCauHinh.js / aiAudit/cauHinh.js: một khoá, GiaTri = JSON, cache RAM, KHÔNG đẻ bảng cấu hình mới.
   Mọi số đều có mặc định + kẹp biên: JSON hỏng hay người dùng gõ bậy thì vẫn ra cấu hình chạy được.

     huongVai      'doc' | 'ngang'  — vải chạy theo chiều nào trong KHUNG HÌNH (để phân biệt sọc dọc / rút sợi với vết ngang)
     fps           số khung xét mỗi giây mỗi camera (0.2–4; ISAPI lấy ảnh ~2–4 ảnh/giây là trần)
     nguongZ       độ lệch (số lần độ lệch chuẩn) để coi một ô là bất thường (2–8, mặc định 3.5)
     khungHoc      số khung đầu phiên dùng để HỌC nền vải (5–100)
     alpha         tốc độ nền tự cập nhật theo ô bình thường (0.005–0.3) — "học dần" theo ánh sáng/vải
     lienTiep      phải thấy ở bao nhiêu khung liên tiếp mới báo (1–3)
     imGiay        sau khi báo, camera đó im bao lâu (0.5–30 s) — cùng một lỗi trôi qua khung hình không báo 5 lần
     luoiCot/luoiHang  lưới ô (8–48 × 6–36)
     rongXuLy      bề rộng ảnh xám đem phân tích (160–960)
     snapshotGiay  ảnh xem trực tiếp cập nhật mỗi bao giây
     tocDoMetPhut  tốc độ vải mặc định (để quy vị trí lỗi ra mét)
     ai            { bat, cheDo:'xacnhan'|'dinhky', moiGiay, model, locBaoGia }
                   xacnhan = chỉ hỏi AI khi máy đã nghi; dinhky = hỏi đều mỗi `moiGiay` giây (tốn tiền hơn)
                   locBaoGia = AI nói không có lỗi thì tự đánh dấu "báo giả" (mặc định tắt — để người quyết)
     modelOnnx     đường dẫn model YOLO .onnx huấn luyện lỗi vải (trống = chỉ dùng phát hiện bất thường trên nền)
   ================================================================================================ */
'use strict';
const { sql } = require('../db');

const KHOA = 'KIEMVAI';
const AI_MAC_DINH = Object.freeze({ bat: false, cheDo: 'xacnhan', moiGiay: 20, model: '', locBaoGia: false });
const MAC_DINH = Object.freeze({
  huongVai: 'doc', fps: 1, nguongZ: 3.5, khungHoc: 20, alpha: 0.05, lienTiep: 1, imGiay: 2,
  luoiCot: 16, luoiHang: 12, rongXuLy: 320, snapshotGiay: 3, tocDoMetPhut: 20,
  ai: AI_MAC_DINH, modelOnnx: ''
});
let _cache = null;

const so = (v, md, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : md; };
const nguyen = (v, md, lo, hi) => Math.round(so(v, md, lo, hi));

function chuan(v) {
  const o = (v && typeof v === 'object') ? v : {};
  const a = (o.ai && typeof o.ai === 'object') ? o.ai : {};
  return {
    huongVai: o.huongVai === 'ngang' ? 'ngang' : 'doc',
    fps: so(o.fps, MAC_DINH.fps, 0.2, 4),
    nguongZ: so(o.nguongZ, MAC_DINH.nguongZ, 2, 8),
    khungHoc: nguyen(o.khungHoc, MAC_DINH.khungHoc, 5, 100),
    alpha: so(o.alpha, MAC_DINH.alpha, 0.005, 0.3),
    lienTiep: nguyen(o.lienTiep, MAC_DINH.lienTiep, 1, 3),
    imGiay: so(o.imGiay, MAC_DINH.imGiay, 0.5, 30),
    luoiCot: nguyen(o.luoiCot, MAC_DINH.luoiCot, 8, 48),
    luoiHang: nguyen(o.luoiHang, MAC_DINH.luoiHang, 6, 36),
    rongXuLy: nguyen(o.rongXuLy, MAC_DINH.rongXuLy, 160, 960),
    snapshotGiay: so(o.snapshotGiay, MAC_DINH.snapshotGiay, 1, 60),
    tocDoMetPhut: so(o.tocDoMetPhut, MAC_DINH.tocDoMetPhut, 0, 200),
    ai: {
      bat: !!a.bat,
      cheDo: a.cheDo === 'dinhky' ? 'dinhky' : 'xacnhan',
      moiGiay: so(a.moiGiay, AI_MAC_DINH.moiGiay, 5, 600),
      model: String(a.model || '').trim().slice(0, 80),
      locBaoGia: !!a.locBaoGia
    },
    modelOnnx: String(o.modelOnnx || '').trim().slice(0, 300)
  };
}

async function doc(pool) {
  if (_cache) return _cache;
  let v = {};
  try {
    const r = (await pool.request().input('k', sql.NVarChar(80), KHOA)
      .query('SELECT TOP 1 GiaTri FROM CauHinh WHERE Khoa = @k')).recordset[0];
    if (r && r.GiaTri) v = JSON.parse(r.GiaTri);
  } catch (e) { v = {}; }   // chưa chạy migration_v940 hoặc JSON hỏng ⇒ mặc định, không chết
  _cache = chuan(v);
  return _cache;
}

async function luu(pool, moi) {
  const cu = await doc(pool);
  const gop = Object.assign({}, cu, moi || {});
  if (moi && moi.ai) gop.ai = Object.assign({}, cu.ai, moi.ai);
  const ch = chuan(gop);
  await pool.request().input('k', sql.NVarChar(80), KHOA).input('v', sql.NVarChar(sql.MAX), JSON.stringify(ch))
    .query(`IF EXISTS (SELECT 1 FROM CauHinh WHERE Khoa = @k)
              UPDATE CauHinh SET GiaTri = @v, UpdatedAt = SYSDATETIME() WHERE Khoa = @k
            ELSE INSERT INTO CauHinh (Khoa, GiaTri) VALUES (@k, @v)`);
  _cache = ch;
  return ch;
}

function cacheHienTai() { return _cache; }

module.exports = { doc, luu, chuan, cacheHienTai, KHOA, MAC_DINH };
