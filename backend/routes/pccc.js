/* ================================================================================================
   routes/pccc.js  (v10.88)  —  PCCC: GIÁM SÁT & CẢNH BÁO CHÁY/KHÓI QUA CAMERA IP

   Nguyen 13/12/2026. Mount: app.use('/api/pccc', …) trong server.js — kiểu "fail-soft" như
   zalocanhan: nạp hỏng thì phần mềm vẫn chạy, chỉ màn PCCC báo lý do.

   KIẾN TRÚC (đọc trước khi sửa):
     worker Python (services/fire_detector/fire_worker.py)
        ├─ đọc CameraPCCC (TrangThai=1), nạp lại mỗi 5 phút
        ├─ đọc RTSP ~2.5 fps, YOLO, lọc IgnoreZones, 4 khung liên tiếp, cooldown 60s/camera
        ├─ ghi ảnh có khung đỏ vào backend\pccc_alerts\  (KHÔNG phải uploads\ — thư mục công khai, §3)
        ├─ ghi snapshot định kỳ backend\pccc_alerts\snap_<id>.jpg (để màn hình vẽ vùng loại trừ)
        ├─ ghi nhịp tim backend\pccc_alerts\_worker.json
        └─ POST /api/pccc/alert  (header x-internal-key = PCCC_INTERNAL_KEY trong .env)
     Node (file này)
        ├─ lưu CanhBaoChay (v11.54: qua pcccGiamSat.ghiCanhBao — cùng chỗ ghi với luồng giám sát trong Node), trả 202 NGAY
        └─ rồi mới phát (pcccGiamSat.phatSauKhiGhi): khớp mẫu báo giả / AI nói không ⇒ hạ cấp; còn lại 5 kênh (utils/pcccThongBao.js)
     v11.54 (Nguyen 24/12: "A+C"): học báo giả theo HÌNH (pcccHocGia) + AI xác minh (pcccAI); 7 cột migration_v941 trên CanhBaoChay;
       confirm "Cháy thật" trên dòng bị tự lọc ⇒ bỏ mẫu (BoMau = 1); POST /alerts/:id/ai hỏi AI tay; Lịch sử lọc "Tự lọc".

   Dự án KHÔNG có Socket.io và KHÔNG có ffmpeg — xem ghi chú ở pcccThongBao.js và fire_worker.py.
   ================================================================================================ */
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const thongBao = require('../utils/pcccThongBao');
const cauHinh = require('../utils/pcccCauHinh');

const router = express.Router();
const XEM = [requireAuth, requirePermission('PCCC', 'view')];
const SUA = [requireAuth, requirePermission('PCCC', 'edit')];
const loi = (res, e, ma) => res.status(ma || 400).json({ success: false, message: (e && e.message) ? e.message : String(e) });

fs.mkdirSync(thongBao.THU_MUC_ANH, { recursive: true });

/* Dò bảng mỗi lần (không cache) — chạy migration mà quên restart thì cache false giữ mãi (bài học v8.91). */
async function coBang(pool) {
  const r = (await pool.request().query("SELECT OBJECT_ID('dbo.CameraPCCC','U') AS a, OBJECT_ID('dbo.CanhBaoChay','U') AS b")).recordset[0];
  return !!(r && r.a && r.b);
}
const CHUA_MIGRATION = 'Máy chủ chưa chạy migration_v930.sql (bảng CameraPCCC / CanhBaoChay). Chạy: sqlcmd -S . -E -d QLNoiBo -i database\\migration_v930.sql rồi pm2 restart qlnoibo.';

/* v10.90: sửa camera xong thì đẩy danh sách mới sang luồng giám sát NGAY, không bắt đợi hết nhịp
   5 phút. Nuốt lỗi: giám sát chưa bật (thiếu model) không được làm hỏng việc lưu camera. */
function lamTuoiGiamSat() {
  try { require('../utils/pcccGiamSat').lamTuoiCamera(); } catch (e) { /* chưa bật — bỏ qua */ }
}

/* Chuẩn hoá IgnoreZones: mảng hộp [x1,y1,x2,y2] tỷ lệ 0..1, x1<x2, y1<y2. Sai thì bỏ hộp đó. */
function chuanZones(v) {
  let a = v;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { a = []; } }
  if (!Array.isArray(a)) return [];
  /* v11.61 (Nguyen 26/12: "nếu loại bỏ vùng đó, khi có khói thật, lửa thật ở vùng đó có báo được không"): phần tử thứ 5 TUỲ CHỌN = LỚP bị bỏ
     ('SMOKE' | 'FIRE'); không có = bỏ mọi phát hiện như trước (dữ liệu cũ không đổi nghĩa). Vùng "chỉ KHÓI" thì LỬA thật trong vùng vẫn báo. */
  const LOP = { SMOKE: 'SMOKE', FIRE: 'FIRE' };
  return a.map(b => {
      if (!Array.isArray(b) || (b.length !== 4 && b.length !== 5)) return null;
      const so = b.slice(0, 4).map(Number);
      const lop = b.length === 5 ? LOP[String(b[4] || '').toUpperCase()] : undefined;
      return lop ? [...so, lop] : so;
    })
    .filter(b => b && b.slice(0, 4).every(n => Number.isFinite(n) && n >= 0 && n <= 1) && b[0] < b[2] && b[1] < b[3])
    .map(b => [...b.slice(0, 4).map(n => Math.round(n * 10000) / 10000), ...(b.length === 5 ? [b[4]] : [])])
    .slice(0, 20);
}

/* ================================================================================================
   1. WEBHOOK NỘI BỘ — worker gọi. KHÔNG requireAuth (không có phiên), bảo vệ bằng khoá chung.
   So sánh bằng timingSafeEqual: so chuỗi thường để lộ độ dài khoá qua thời gian phản hồi.
   ================================================================================================ */
function khoaHopLe(req) {
  const mong = String(process.env.PCCC_INTERNAL_KEY || '');
  const co = String(req.get('x-internal-key') || '');
  if (!mong || mong.length < 16) return false;   // chưa đặt khoá (hoặc khoá yếu) ⇒ ĐÓNG webhook
  const a = Buffer.from(mong), b = Buffer.from(co);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.post('/alert', express.json({ limit: '64kb' }), async (req, res) => {
  if (!khoaHopLe(req)) return res.status(401).json({ success: false, message: 'Sai hoặc thiếu x-internal-key (PCCC_INTERNAL_KEY phải ≥ 16 ký tự trong backend\\.env).' });
  try {
    const pool = await getPool();
    if (!(await coBang(pool))) return res.status(503).json({ success: false, message: CHUA_MIGRATION });
    const b = req.body || {};
    const cameraId = parseInt(b.cameraId, 10);
    const loai = String(b.loai || '').toUpperCase();
    const doTinCay = Number(b.doTinCay);
    const tenFile = b.tenFile ? path.basename(String(b.tenFile)) : null;
    if (!(cameraId > 0) || !['FIRE', 'SMOKE'].includes(loai) || !(doTinCay >= 0 && doTinCay <= 1)) {
      return res.status(400).json({ success: false, message: 'Thiếu/sai cameraId, loai (FIRE|SMOKE) hoặc doTinCay (0..1).' });
    }
    /* v11.54: ghi + phát đi qua ĐÚNG đường của luồng giám sát trong Node (pcccGiamSat.ghiCanhBao / phatSauKhiGhi) — một chỗ ghi,
       một chỗ quyết hạ cấp (học báo giả, AI xác minh). Worker ngoài có thể gửi kèm hash / hop (tỷ lệ) / anhGoc nếu tự tính được. */
    let gs;
    try { gs = require('../utils/pcccGiamSat'); }
    catch (e) { return res.status(503).json({ success: false, message: 'Máy chủ thiếu utils/pcccGiamSat.js — chạy lại COPY_LEN_MAY_CHU.bat.' }); }
    const luc = b.luc && !isNaN(new Date(b.luc)) ? new Date(b.luc) : new Date();
    const cb = await gs.ghiCanhBao(pool, { cameraId, loai, doTinCay, tenFile, luc, hash: b.hash, hop: b.hop, anhGoc: b.anhGoc ? path.basename(String(b.anhGoc)) : null });
    if (!cb) return res.status(404).json({ success: false, message: 'Camera không tồn tại: ' + cameraId });

    /* Trả lời worker NGAY — Telegram có thể mất tới 20 giây, worker không được đứng chờ. */
    res.status(202).json({ success: true, data: { id: cb.Id } });
    setImmediate(() => { gs.phatSauKhiGhi(pool, cb).catch(e => console.error('[pccc] phat canh bao:', e.message)); });
  } catch (e) { if (!res.headersSent) loi(res, e, 500); else console.error('[pccc] alert:', e.message); }
});

/* ================================================================================================
   2. CAMERA — CRUD + bật/tắt + snapshot
   ================================================================================================ */
const COT_CAM = 'Id, TenCamera, RtspUrl, KhuVuc, TrangThai, IgnoreZones, NguongTinCay, CreatedAt, UpdatedAt';
/* v11.48: cột MucDich (migration_v940) tách camera soi vải khỏi camera cháy. Dò một lần, nhớ khi ĐÃ có. */
let _coMucDich = null;
async function coCotMucDich(pool) {
  if (_coMucDich === true) return true;
  try { _coMucDich = (await pool.request().query("SELECT COL_LENGTH('dbo.CameraPCCC','MucDich') AS m")).recordset[0].m != null; }
  catch (e) { _coMucDich = false; }
  return _coMucDich;
}

router.get('/cameras', ...XEM, requireChucNang('PCCC', 'camera'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coBang(pool))) return res.json({ success: true, data: { coBang: false, rows: [], message: CHUA_MIGRATION } });
    const rows = (await pool.request().query(`SELECT ${COT_CAM} FROM CameraPCCC${(await coCotMucDich(pool)) ? " WHERE ISNULL(MucDich, 'pccc') <> 'kiemvai'" : ''} ORDER BY KhuVuc, TenCamera`)).recordset
      .map(r => ({ ...r, IgnoreZones: chuanZones(r.IgnoreZones), coSnapshot: fs.existsSync(path.join(thongBao.THU_MUC_ANH, `snap_${r.Id}.jpg`)) }));
    res.json({ success: true, data: { coBang: true, rows, worker: docNhipTim() } });
  } catch (e) { loi(res, e); }
});

function docThanCamera(b) {
  const ten = String(b.tenCamera || '').trim().slice(0, 100);
  const rtsp = String(b.rtspUrl || '').trim().slice(0, 500);
  if (!ten) throw new Error('Thiếu tên camera.');
  if (!/^rtsps?:\/\//i.test(rtsp)) throw new Error('RtspUrl phải bắt đầu bằng rtsp:// (hoặc rtsps://).');
  const nguong = Number(b.nguongTinCay);
  return {
    ten, rtsp, khuVuc: String(b.khuVuc || '').trim().slice(0, 100) || null,
    trangThai: b.trangThai === undefined ? 1 : (b.trangThai ? 1 : 0),
    zones: JSON.stringify(chuanZones(b.ignoreZones)),
    nguong: (nguong >= 0.1 && nguong <= 0.99) ? nguong : 0.65
  };
}

router.post('/cameras', ...SUA, requireChucNang('PCCC', 'camera'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coBang(pool))) return res.status(503).json({ success: false, message: CHUA_MIGRATION });
    const c = docThanCamera(req.body || {});
    const r = (await pool.request()
      .input('ten', sql.NVarChar(100), c.ten).input('rtsp', sql.NVarChar(500), c.rtsp).input('kv', sql.NVarChar(100), c.khuVuc)
      .input('tt', sql.Bit, c.trangThai).input('z', sql.NVarChar(sql.MAX), c.zones).input('ng', sql.Float, c.nguong)
      .query(`INSERT INTO CameraPCCC (TenCamera, RtspUrl, KhuVuc, TrangThai, IgnoreZones, NguongTinCay)
              OUTPUT INSERTED.Id VALUES (@ten, @rtsp, @kv, @tt, @z, @ng)`)).recordset[0];
    lamTuoiGiamSat();
    res.json({ success: true, data: { id: r.Id } });
  } catch (e) { loi(res, e); }
});

router.put('/cameras/:id', ...SUA, requireChucNang('PCCC', 'camera'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const c = docThanCamera(req.body || {});
    const r = await pool.request().input('id', sql.Int, id)
      .input('ten', sql.NVarChar(100), c.ten).input('rtsp', sql.NVarChar(500), c.rtsp).input('kv', sql.NVarChar(100), c.khuVuc)
      .input('tt', sql.Bit, c.trangThai).input('z', sql.NVarChar(sql.MAX), c.zones).input('ng', sql.Float, c.nguong)
      .query(`UPDATE CameraPCCC SET TenCamera=@ten, RtspUrl=@rtsp, KhuVuc=@kv, TrangThai=@tt, IgnoreZones=@z, NguongTinCay=@ng, UpdatedAt=SYSDATETIME()
              WHERE Id=@id`);
    if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Camera không tồn tại.' });
    lamTuoiGiamSat();
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});

/* Chỉ bật/tắt — không bắt gửi lại cả form. Worker nạp lại danh sách mỗi 5 phút. */
router.put('/cameras/:id/trangthai', ...SUA, requireChucNang('PCCC', 'camera'), async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).input('tt', sql.Bit, req.body && req.body.trangThai ? 1 : 0)
      .query('UPDATE CameraPCCC SET TrangThai=@tt, UpdatedAt=SYSDATETIME() WHERE Id=@id');
    if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Camera không tồn tại.' });
    lamTuoiGiamSat();
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});

/* v11.60 (Nguyen 26/12: "một điểm này đã báo cháy giả rất nhiều lần"): THÊM VÙNG LOẠI TRỪ từ hộp của một cảnh báo (Hop tỷ lệ 0..1, có từ v11.54)
   — một nút ở Lịch sử, không phải vẽ tay. Nới mỗi cạnh 3 % (hộp YOLO lắc theo từng khung). Dùng lại chuanZones + giới hạn 20 vùng +
   lamTuoiGiamSat (giám sát nhận ngay). Vùng loại trừ = MÙ với mọi phát hiện có tâm trong đó, kể cả cháy thật — màn hình hỏi lại rõ ràng. */
router.put('/cameras/:id/vungloaitru/them', ...SUA, requireChucNang('PCCC', 'camera'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10) || 0;
    const hop = Array.isArray(req.body && req.body.hop) ? req.body.hop.map(Number) : null;
    if (!hop || hop.length !== 4 || !hop.every(n => Number.isFinite(n) && n >= 0 && n <= 1) || !(hop[0] < hop[2] && hop[1] < hop[3])) {
      return res.status(400).json({ success: false, message: 'Hộp vùng không hợp lệ (4 số tỷ lệ 0..1, x1<x2, y1<y2).' });
    }
    const r = (await pool.request().input('id', sql.Int, id).query('SELECT IgnoreZones FROM CameraPCCC WHERE Id=@id')).recordset[0];
    if (!r) return res.status(404).json({ success: false, message: 'Camera không tồn tại.' });
    const cu = chuanZones(r.IgnoreZones);
    if (cu.length >= 20) return res.status(400).json({ success: false, message: 'Camera đã có 20 vùng loại trừ (tối đa) — vào tab Camera › Vùng loại trừ gộp bớt.' });
    const NOI = 0.03;
    /* v11.61: loai = 'SMOKE' | 'FIRE' ⇒ vùng chỉ bỏ lớp đó (lớp kia vẫn báo); rỗng ⇒ bỏ mọi phát hiện. */
    const loai = ['SMOKE', 'FIRE'].includes(String((req.body && req.body.loai) || '').toUpperCase()) ? String(req.body.loai).toUpperCase() : '';
    const moi = [Math.max(0, hop[0] - NOI), Math.max(0, hop[1] - NOI), Math.min(1, hop[2] + NOI), Math.min(1, hop[3] + NOI), ...(loai ? [loai] : [])];
    const zones = chuanZones([...cu, moi]);
    await pool.request().input('id', sql.Int, id).input('z', sql.NVarChar(sql.MAX), JSON.stringify(zones))
      .query('UPDATE CameraPCCC SET IgnoreZones=@z, UpdatedAt=SYSDATETIME() WHERE Id=@id');
    lamTuoiGiamSat();
    res.json({ success: true, data: { soVung: zones.length, vung: zones[zones.length - 1] } });
  } catch (e) { loi(res, e); }
});

/* Xoá: camera đã có cảnh báo thì KHÔNG xoá (FK) — tắt đi là đủ. Lịch sử cháy là bằng chứng. */
router.delete('/cameras/:id', requireAuth, requirePermission('PCCC', 'delete'), requireChucNang('PCCC', 'camera'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const n = Number((await pool.request().input('id', sql.Int, id).query('SELECT COUNT(*) AS c FROM CanhBaoChay WHERE CameraId=@id')).recordset[0].c);
    if (n > 0) return res.status(409).json({ success: false, message: `Camera đã có ${n} cảnh báo — không xoá được, hãy TẮT (lịch sử cháy phải giữ).` });
    await pool.request().input('id', sql.Int, id).query('DELETE FROM CameraPCCC WHERE Id=@id');
    try { fs.unlinkSync(path.join(thongBao.THU_MUC_ANH, `snap_${id}.jpg`)); } catch (e) { /* không có cũng được */ }
    lamTuoiGiamSat();
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});

/* 🔴 v10.90 — SNAPSHOT LẤY TRỰC TIẾP. Từ phương án B, Node tự lấy được ảnh JPEG qua HTTP của
   camera (pcccAnhCamera) nên KHÔNG phải đợi luồng giám sát chụp hộ nữa: bấm là có ảnh MỚI, kể cả
   camera vừa thêm xong và chưa bật. Lấy không được thì mới lùi về file `snap_<id>.jpg` gần nhất. */
router.get('/cameras/:id/snapshot', ...XEM, requireChucNang('PCCC', 'camera'), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!(id > 0)) return res.status(400).end();
  const dd = path.join(thongBao.THU_MUC_ANH, `snap_${id}.jpg`);
  let loiTrucTiep = null;
  try {
    const pool = await getPool();
    const cam = (await pool.request().input('id', sql.Int, id)
      .query('SELECT Id, RtspUrl FROM CameraPCCC WHERE Id = @id')).recordset[0];
    if (cam) {
      const r = await require('../utils/pcccAnhCamera').layAnh(cam, { congHttp: parseInt(process.env.PCCC_CONG_HTTP, 10) || 80 });
      if (r.ok) {
        try { fs.writeFileSync(dd, r.buf); } catch (e) { /* đĩa đầy — vẫn trả ảnh */ }
        res.set('Cache-Control', 'no-store'); res.set('x-snapshot-age', '0');
        return res.type('image/jpeg').send(r.buf);
      }
      loiTrucTiep = r.thongBao;
    }
  } catch (e) { loiTrucTiep = e.message; }
  let st; try { st = fs.statSync(dd); } catch (e) {
    return res.status(404).json({ success: false,
      message: 'Chưa lấy được ảnh của camera này. ' + (loiTrucTiep || '') });
  }
  res.set('Cache-Control', 'no-store');
  res.set('x-snapshot-age', String(Math.round((Date.now() - st.mtimeMs) / 1000)));
  res.set('x-snapshot-loi', encodeURIComponent(String(loiTrucTiep || '')));
  res.type('image/jpeg').sendFile(dd);
});

/* ================================================================================================
   2b. QUÉT MẠNG NỘI BỘ · ĐẦU GHI · THỬ KẾT NỐI   (v10.90 — Nguyen 13/12)
   ================================================================================================ */
const quet = require('../utils/pcccQuetMang');

router.get('/hang', ...XEM, requireChucNang('PCCC', 'camera'), (req, res) =>
  res.json({ success: true, data: { hang: quet.dsHang(), dai: quet.daiCuaMayChu() } }));

/* Quét LAN: ONVIF WS-Discovery + cổng 554. CHỈ dải riêng (RFC1918) — chặn ngay trong util. */
router.post('/quet', ...SUA, requireChucNang('PCCC', 'camera'), express.json(), async (req, res) => {
  try {
    const b = req.body || {};
    if (b.dai && !quet.laDaiRieng(String(b.dai) + '.1')) {
      return res.status(400).json({ success: false, message: 'Chỉ quét được dải nội bộ: 10.x · 172.16–31.x · 192.168.x' });
    }
    res.json({ success: true, data: await quet.quetMang({ dai: b.dai ? String(b.dai).trim() : null, msOnvif: 3000 }) });
  } catch (e) { loi(res, e); }
});

/* Thử MỘT link RTSP thật (OPTIONS+DESCRIBE, digest) và/hoặc ảnh HTTP. Dùng trước khi lưu camera. */
router.post('/thu', ...SUA, requireChucNang('PCCC', 'camera'), express.json(), async (req, res) => {
  try {
    const b = req.body || {};
    const url = String(b.rtspUrl || '').trim() || quet.mauRtsp(b);
    const [rtsp, anh] = await Promise.all([
      quet.thuRtsp(url, 8000),
      require('../utils/pcccAnhCamera').layAnh({ Id: -1, RtspUrl: url }, { doLai: true, congHttp: parseInt(b.congHttp, 10) || 80 })
        .then(r => ({ ok: r.ok, thongBao: r.ok ? `Lấy được ảnh ${Math.round(r.buf.length / 1024)} KB (${r.cong}${r.duongDan})` : r.thongBao }))
    ]);
    res.json({ success: true, data: { rtspUrl: quet.cheMatKhau(url), rtsp, anh } });
  } catch (e) { loi(res, e); }
});

/* Thêm hàng loạt từ ĐẦU GHI: một IP + tài khoản + số kênh ⇒ N camera.
   Mặc định THỬ từng kênh trước, chỉ lưu kênh nào thật sự có luồng (bỏ `chiThu` để lưu). */
router.post('/cameras/daughi', ...SUA, requireChucNang('PCCC', 'camera'), express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coBang(pool))) return res.status(503).json({ success: false, message: CHUA_MIGRATION });
    const b = req.body || {};
    const soKenh = Math.min(Math.max(parseInt(b.soKenh, 10) || 0, 1), 64);
    const tenGoc = String(b.tenDauGhi || 'Đầu ghi').trim().slice(0, 60);
    const ds = [];
    for (let k = 1; k <= soKenh; k++) {
      ds.push({ kenh: k, ten: `${tenGoc} — Kênh ${k}`,
        rtsp: quet.mauRtsp({ hang: b.hang || 'hikvision', ip: b.ip, cong: b.cong, user: b.user, pass: b.pass,
          kenh: k, duongDanRieng: b.duongDanRieng, dungPhu: b.dungPhu !== false }) });
    }
    const kq = await quet.thuNhieuKenh(ds, 6000);
    if (b.chiThu) {
      return res.json({ success: true, data: { thu: kq.map(x => ({ kenh: x.kenh, ten: x.ten, ok: x.ok, ma: x.ma, thongBao: x.thongBao, rtsp: quet.cheMatKhau(x.rtsp) })) } });
    }
    const luu = kq.filter(x => x.ok || b.luuCaKenhHong);
    let them = 0; const boQua = [];
    for (const x of luu) {
      const trung = (await pool.request().input('u', sql.NVarChar(500), x.rtsp)
        .query('SELECT TOP 1 Id FROM CameraPCCC WHERE RtspUrl = @u')).recordset[0];
      if (trung) { boQua.push(`Kênh ${x.kenh}: đã có (camera #${trung.Id})`); continue; }
      await pool.request()
        .input('ten', sql.NVarChar(100), x.ten.slice(0, 100)).input('rtsp', sql.NVarChar(500), x.rtsp)
        .input('kv', sql.NVarChar(100), String(b.khuVuc || '').trim().slice(0, 100) || null)
        .input('tt', sql.Bit, b.batNgay === false ? 0 : 1)
        .input('z', sql.NVarChar(sql.MAX), '[]')
        .input('ng', sql.Float, (Number(b.nguongTinCay) >= 0.1 && Number(b.nguongTinCay) <= 0.99) ? Number(b.nguongTinCay) : 0.65)
        .query(`INSERT INTO CameraPCCC (TenCamera, RtspUrl, KhuVuc, TrangThai, IgnoreZones, NguongTinCay)
                VALUES (@ten, @rtsp, @kv, @tt, @z, @ng)`);
      them++;
    }
    try { await require('../utils/pcccGiamSat').lamTuoiCamera(); } catch (e) { /* chưa bật giám sát */ }
    res.json({ success: true, data: {
      them, boQua,
      hong: kq.filter(x => !x.ok).map(x => ({ kenh: x.kenh, thongBao: x.thongBao }))
    } });
  } catch (e) { loi(res, e); }
});

/* ================================================================================================
   3. CẢNH BÁO — lịch sử, ảnh, xác nhận
   ================================================================================================ */
const COT_CB = `c.Id, c.CameraId, cam.TenCamera, cam.KhuVuc, c.LoaiCanhBao, c.DoTinCay, c.DuongDanAnh,
       CONVERT(varchar(19), c.ThoiGianPhatHien, 120) AS ThoiGianPhatHien,
       c.DaXacNhan, c.LaChayThat, c.NguoiXacNhan, u.HoTen AS TenNguoiXacNhan,
       CONVERT(varchar(19), c.ThoiGianXacNhan, 120) AS ThoiGianXacNhan, c.GhiChuXuLy`;
const TU_CB = `FROM CanhBaoChay c JOIN CameraPCCC cam ON cam.Id = c.CameraId LEFT JOIN Users u ON u.UserID = c.NguoiXacNhan`;
/* v11.54: 6 cột của migration_v941 — có thì trả thêm (Lịch sử hiện Tự lọc / AI / mẫu đã bỏ / ảnh gốc), thiếu thì như cũ. */
const COT_CB_V941 = `, c.TuLoc, c.TuLocTheoId, c.AIKetLuan, c.AnhGoc, c.Hop, c.BoMau`;
async function coV941(pool) { try { return await require('../utils/pcccGiamSat').coCotV941(pool); } catch (e) { return false; } }
/* v11.60: cột gom lần lọc trùng (migration_v943) — có thì trả thêm. */
const COT_CB_V943 = `, c.TuLocSoLan, CONVERT(varchar(19), c.TuLocLanCuoi, 120) AS TuLocLanCuoi`;
async function coV943(pool) { try { return await require('../utils/pcccGiamSat').coCotV943(pool); } catch (e) { return false; } }
async function cotCB(pool) { return COT_CB + ((await coV941(pool)) ? COT_CB_V941 : '') + ((await coV943(pool)) ? COT_CB_V943 : ''); }

router.get('/alerts', ...XEM, requireChucNang('PCCC', 'lichsu'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coBang(pool))) return res.json({ success: true, data: { coBang: false, rows: [], message: CHUA_MIGRATION } });
    const rq = pool.request();
    const dk = [];
    if (req.query.cameraId) { rq.input('cam', sql.Int, parseInt(req.query.cameraId, 10) || 0); dk.push('c.CameraId = @cam'); }
    if (req.query.tu) { rq.input('tu', sql.Date, req.query.tu); dk.push('c.ThoiGianPhatHien >= @tu'); }
    if (req.query.den) { rq.input('den', sql.Date, req.query.den); dk.push('c.ThoiGianPhatHien < DATEADD(day, 1, @den)'); }
    if (req.query.trangThai === 'chua') dk.push('c.DaXacNhan = 0');
    if (req.query.trangThai === 'that') dk.push('c.DaXacNhan = 1 AND c.LaChayThat = 1');
    if (req.query.trangThai === 'gia') dk.push('c.DaXacNhan = 1 AND c.LaChayThat = 0');
    const co941 = await coV941(pool);
    if (req.query.trangThai === 'tuloc' && co941) dk.push('c.TuLoc IS NOT NULL');   // v11.54: máy tự hạ cấp (giống báo giả / AI)
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 1000);
    const rows = (await rq.query(`SELECT TOP ${limit} ${await cotCB(pool)} ${TU_CB} ${dk.length ? 'WHERE ' + dk.join(' AND ') : ''} ORDER BY c.ThoiGianPhatHien DESC`)).recordset;
    res.json({ success: true, data: { coBang: true, rows } });
  } catch (e) { loi(res, e); }
});

/* Cảnh báo CHƯA xác nhận trong 24 giờ qua — màn hình gọi lúc tải trang để người vào muộn vẫn thấy popup. */
router.get('/alerts/moi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coBang(pool))) return res.json({ success: true, data: [] });
    /* v11.54: dòng máy đã TỰ LỌC không kéo lên popup đỏ cho người vào muộn (chỉ còn trong Lịch sử). */
    const rows = (await pool.request().query(
      `SELECT TOP 5 ${await cotCB(pool)} ${TU_CB} WHERE c.DaXacNhan = 0${(await coV941(pool)) ? ' AND c.TuLoc IS NULL' : ''} AND c.ThoiGianPhatHien >= DATEADD(hour, -24, SYSDATETIME()) ORDER BY c.ThoiGianPhatHien DESC`)).recordset;
    res.json({ success: true, data: rows });
  } catch (e) { loi(res, e); }
});

/* Ảnh hiện trường — qua đăng nhập, KHÔNG nằm dưới /uploads công khai. Mọi người đã đăng nhập đều
   xem được (cháy là chuyện chung), không lọc quyền module. */
router.get('/alerts/:id/anh', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const co941 = await coV941(pool);
    const r = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10) || 0)
      .query(`SELECT DuongDanAnh${co941 ? ', AnhGoc' : ''} FROM CanhBaoChay WHERE Id=@id`)).recordset[0];
    /* v11.54: ?goc=1 ⇒ ảnh GỐC chưa vẽ khung (nếu có) — để xem lại báo giả không bị khung đỏ đánh lừa. */
    const anh = r && ((req.query.goc === '1' && co941 && thongBao.docAnh(r.AnhGoc)) || thongBao.docAnh(r.DuongDanAnh));
    if (!anh) return res.status(404).json({ success: false, message: 'Không có ảnh.' });
    res.set('Cache-Control', 'private, max-age=86400');
    res.type(anh.mime).send(anh.buffer);
  } catch (e) { loi(res, e); }
});

/* Xác nhận: { laChayThat: true|false, ghiChu }. false = báo giả (vẫn lưu — để tinh chỉnh IgnoreZones/ngưỡng). */
router.put('/alerts/:id/confirm', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const b = req.body || {};
    const laThat = b.laChayThat === true || b.laChayThat === 1 || b.laChayThat === '1';
    const r = await pool.request().input('id', sql.Int, id).input('u', sql.Int, Number(req.session.user.userId))
      .input('that', sql.Bit, laThat ? 1 : 0).input('gc', sql.NVarChar(500), String(b.ghiChu || '').trim().slice(0, 500) || null)
      .query(`UPDATE CanhBaoChay SET DaXacNhan = 1, LaChayThat = @that, NguoiXacNhan = @u, ThoiGianXacNhan = SYSDATETIME(), GhiChuXuLy = @gc
              WHERE Id = @id`);
    if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Cảnh báo không tồn tại.' });
    /* v11.54 — HỌC BÁO GIẢ: bấm 🚫 Báo giả ⇒ dòng này (có AnhHash) thành MẪU, lần sau hình giống thì hạ cấp.
       Bấm ✅ Cháy thật trên dòng đã bị TỰ LỌC theo mẫu ⇒ mẫu đó BỎ (BoMau = 1) — mẫu từng làm bỏ sót cháy thật không được dùng nữa.
       Cả hai: nạp lại mẫu vào luồng giám sát NGAY. Thiếu cột v941 / giám sát chưa bật / thiếu file ⇒ bỏ qua êm. */
    try {
      const gs = require('../utils/pcccGiamSat');
      if (await gs.coCotV941(pool)) {
        if (laThat) {
          const bo = await pool.request().input('id', sql.Int, id)
            .query('UPDATE m SET m.BoMau = 1 FROM CanhBaoChay m JOIN CanhBaoChay c ON c.TuLocTheoId = m.Id WHERE c.Id = @id AND m.BoMau = 0');
          if (bo.rowsAffected[0]) console.warn(`[pccc] #${id} la chay that nhung da bi tu loc theo mau — da bo mau do (BoMau = 1).`);
        }
        gs.lamTuoiMauGia();
      }
    } catch (e) { /* giám sát chưa bật / thiếu file — bỏ qua */ }
    /* Báo cho mọi trình duyệt khác tắt popup — cùng đường SSE. */
    try {
      const bus = require('../utils/chatBus');
      bus.guiToi(bus.danhSachOnline(), 'pccc_da_xac_nhan', { id, laChayThat: laThat, boi: req.session.user.hoTen || req.session.user.username || '' });
    } catch (e) { /* bỏ qua */ }
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});

/* v11.54: HỎI AI TAY trên ảnh đã lưu — để thử AI với chính các ảnh báo giả cũ (áo đỏ…) trước khi tin nó. CHỈ ghi AIKetLuan,
   KHÔNG đổi TuLoc / trạng thái (hạ cấp tự động chỉ xảy ra lúc cảnh báo mới về). Tính tiền API như một lần xác minh thật. */
router.post('/alerts/:id/ai', ...SUA, requireChucNang('PCCC', 'lichsu'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10) || 0;
    const gs = require('../utils/pcccGiamSat');
    if (!(await gs.coCotV941(pool))) return res.status(503).json({ success: false, message: 'Máy chủ chưa chạy database\\migration_v941.sql (7 cột học báo giả / AI trên CanhBaoChay).' });
    const r = (await pool.request().input('id', sql.Int, id).query(`SELECT ${COT_CB}${COT_CB_V941} ${TU_CB} WHERE c.Id = @id`)).recordset[0];
    if (!r) return res.status(404).json({ success: false, message: 'Cảnh báo không tồn tại.' });
    const goc = thongBao.docAnh(r.AnhGoc);
    const anh = goc || thongBao.docAnh(r.DuongDanAnh);
    if (!anh) return res.status(404).json({ success: false, message: 'Cảnh báo này không còn ảnh để hỏi AI.' });
    let hop = null;
    try { hop = JSON.parse(r.Hop || 'null'); } catch (e) { hop = null; }
    const vung = goc && Array.isArray(hop) && hop.length === 4 ? hop.map(v => Math.round(Number(v) * 100)) : (goc ? null : 'khung');
    const ch = await cauHinh.doc(pool);
    const kq = await require('../utils/pcccAI').xacMinh(pool, { buffer: anh.buffer, mime: anh.mime, vung }, r, ch.ai);
    await pool.request().input('id', sql.Int, id).input('ai', sql.NVarChar(500), kq.chu).query('UPDATE CanhBaoChay SET AIKetLuan = @ai WHERE Id = @id');
    res.json({ success: true, data: { coChay: kq.coChay, coKhoi: kq.coKhoi, tinCay: kq.tinCay, lyDo: kq.lyDo, loc: kq.loc, chu: kq.chu, nha: kq.nha, model: kq.model, ms: kq.ms, anhGoc: !!goc } });
  } catch (e) { loi(res, e); }
});

/* ================================================================================================
   4. CẤU HÌNH kênh báo + nhịp tim worker + gửi thử
   ================================================================================================ */
/* 🔴 v10.90 — TRẠNG THÁI ĐỌC THẲNG TỪ RAM, không còn đọc file `_worker.json`.
   Giám sát nay chạy trong CHÍNH tiến trình này (luồng phụ) nên luồng chính biết ngay tình hình —
   không phải đoán qua tuổi file nhịp tim. Ba trạng thái giữ nguyên nghĩa của v10.88a:
     dangChay=false                : luồng giám sát chưa bật
     dangChay=true, sanSang=false  : đã bật nhưng thiếu điều kiện — `loi` nói rõ, hiện thẳng lên màn
     dangChay=true, sanSang=true   : đang giám sát
   Giữ đường đọc file làm ĐƯỜNG LÙI cho ai vẫn chạy worker Python ngoài (phương án A). */
function docNhipTim() {
  try {
    const gs = require('../utils/pcccGiamSat').trangThai();
    if (gs.dangChay || gs.loi) {
      const ds = {};
      (gs.cameras || []).forEach(c => { ds[String(c.id)] = c; });
      return { ...gs, cameras: ds, tuoiGiay: 0 };
    }
  } catch (e) { /* module chưa copy ⇒ thử đường lùi bên dưới */ }
  try {
    const j = JSON.parse(fs.readFileSync(path.join(thongBao.THU_MUC_ANH, '_worker.json'), 'utf8'));
    const tuoi = Math.round((Date.now() - new Date(j.luc).getTime()) / 1000);
    return { ...j, trongNode: false, sanSang: j.sanSang !== false, tuoiGiay: tuoi, dangChay: tuoi < 90 };
  } catch (e) { return { dangChay: false, sanSang: false, tuoiGiay: null, loi: null, cameras: {} }; }
}

/* Bật / tắt / nạp lại danh sách camera ngay, không đợi nhịp 5 phút. */
router.post('/giamsat/:lenh', ...SUA, requireChucNang('PCCC', 'camera'), async (req, res) => {
  try {
    const gs = require('../utils/pcccGiamSat');
    const l = String(req.params.lenh);
    if (l === 'bat') return res.json({ success: true, data: await gs.batDau() });
    if (l === 'dung') return res.json({ success: true, data: gs.dung() });
    if (l === 'lamtuoi') { await gs.lamTuoiCamera(); return res.json({ success: true }); }
    res.status(400).json({ success: false, message: 'Lệnh không hợp lệ (bat | dung | lamtuoi).' });
  } catch (e) { loi(res, e); }
});

router.get('/trangthai', ...XEM, (req, res) => res.json({ success: true, data: { worker: docNhipTim(), kenh: cauHinh.trangThaiKenh() } }));

router.get('/cauhinh', ...XEM, requireChucNang('PCCC', 'cauhinh'), async (req, res) => {
  try {
    const pool = await getPool();
    const ch = await cauHinh.doc(pool);
    const users = (await pool.request().query('SELECT UserID, HoTen, Username FROM Users WHERE ISNULL(IsActive,1)=1 ORDER BY HoTen')).recordset;
    /* Phiên Zalo của từng user đang sống không — để màn hình chỉ cho chọn người đã đăng nhập Zalo. */
    let zalo = {};
    try {
      const Zc = require('../utils/zaloCaNhan');
      /* zaloCaNhan.trangThai(uid) → { trangThai, dangNoi, tenZalo, … } — `dangNoi` = có api sống. */
      for (const u of users) { try { const t = Zc.trangThai(u.UserID); zalo[u.UserID] = !!(t && t.dangNoi); } catch (e) { zalo[u.UserID] = false; } }
    } catch (e) { zalo = null; }   // chưa cài zca-js
    /* v11.54: trạng thái học báo giả (số mẫu đang nhớ, thiếu cột v941?) + AI (có khoá? nhà/model) — KHÔNG trả khoá ra ngoài. */
    let hoc = { soMau: 0, thieuCot: true }, ai = { coKhoa: false, nha: '', model: '' };
    try { const m = await require('../utils/pcccGiamSat').dsMauGia(pool, ch); hoc = { soMau: m.ds.length, thieuCot: m.thieuCot }; } catch (e) { /* thiếu file — bỏ qua */ }
    try { ai = await require('../utils/pcccAI').trangThai(pool, ch.ai && ch.ai.model); } catch (e) { /* thiếu file — bỏ qua */ }
    try { ai.aiCuoi = require('../utils/pcccGiamSat').trangThai().aiCuoi || null; } catch (e) { /* v11.61: chưa bật giám sát — bỏ qua */ }
    res.json({ success: true, data: { ...ch, kenh: Object.assign(cauHinh.trangThaiKenh(), { hoc, ai }), users, zaloPhien: zalo } });
  } catch (e) { loi(res, e); }
});

router.put('/cauhinh', ...SUA, requireChucNang('PCCC', 'cauhinh'), async (req, res) => {
  try {
    const ch = await cauHinh.luu(await getPool(), req.body || {});
    /* v11.54: ngưỡng giống / số ngày / bật-tắt học đổi ⇒ đẩy sang luồng giám sát ngay. */
    try { require('../utils/pcccGiamSat').lamTuoiMauGia(); } catch (e) { /* chưa bật — bỏ qua */ }
    res.json({ success: true, data: ch });
  } catch (e) { loi(res, e); }
});

/* Gửi thử Telegram + Zalo với một cảnh báo GIẢ (không ghi CSDL, không SSE/còi) để kiểm kênh. */
router.post('/cauhinh/test', ...SUA, requireChucNang('PCCC', 'cauhinh'), async (req, res) => {
  try {
    const pool = await getPool();
    const cb = { Id: 0, CameraId: 0, TenCamera: 'GỬI THỬ', KhuVuc: 'kiểm tra kênh báo', LoaiCanhBao: 'FIRE', DoTinCay: 0.99, DuongDanAnh: null, ThoiGianPhatHien: new Date() };
    const [telegram, zalo] = await Promise.all([thongBao.guiTelegram(cb), thongBao.guiZalo(pool, cb)]);
    res.json({ success: true, data: { telegram, zalo } });
  } catch (e) { loi(res, e); }
});

/* v11.46: GỌI THỬ một số — tính tiền như gọi thật nên tách khỏi "Gửi thử", bỏ qua khoảng im lặng (boQuaIm). */
router.post('/cauhinh/goithu', ...SUA, requireChucNang('PCCC', 'cauhinh'), express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    const ch = await cauHinh.doc(pool);
    const so = String((req.body && req.body.so) || (ch.goi && ch.goi.soDienThoai[0]) || '').trim();
    const cb = { Id: 0, CameraId: 0, TenCamera: 'GỌI THỬ', KhuVuc: 'kiểm tra kênh gọi', LoaiCanhBao: 'FIRE', DoTinCay: 0.99, DuongDanAnh: null, ThoiGianPhatHien: new Date() };
    res.json({ success: true, data: await require('../utils/pcccGoiDien').goiMot(so, cb, ch, { boQuaIm: true }) });
  } catch (e) { loi(res, e); }
});

module.exports = router;
