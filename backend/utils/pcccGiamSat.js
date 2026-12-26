/* ================================================================================================
   pcccGiamSat.js  (v10.90)  —  QUẢN LÝ VÒNG GIÁM SÁT CHÁY, CHẠY NGAY TRONG NODE

   Nguyen 13/12/2026: *"đổi từ worker sang pm2 để không phải chạy thêm dịch vụ nữa"* ⇒ bỏ tiến trình
   Python. `pm2 ls` còn ĐÚNG MỘT dòng (`qlnoibo`).

   PHÂN VAI, đừng đảo:
     LUỒNG CHÍNH (file này) — đọc CSDL lấy danh sách camera (5 phút/lần), nhận cảnh báo từ luồng phụ,
       ghi `CanhBaoChay`, gọi `pcccThongBao.phatTatCa` (SSE + Push + Telegram + Zalo + gọi điện).
     v11.54 (Nguyen 24/12: "A+C — nhớ báo giả chỉ theo hình ảnh, ảnh gửi AI để xác minh"): luồng chính còn
       (A) đẩy danh sách MẪU BÁO GIẢ (dòng người bấm Báo giả, có AnhHash) sang luồng phụ cùng nhịp với camera;
       (B) nhận cảnh báo ⇒ ghiCanhBao (một chỗ ghi cho cả webhook /api/pccc/alert) ⇒ phatSauKhiGhi: khớp mẫu ⇒ HẠ CẤP;
           chưa khớp và AI bật ⇒ gửi ảnh gốc hỏi AI, AI nói KHÔNG và chắc ⇒ HẠ CẤP; còn lại ⇒ phatTatCa như cũ.
       HẠ CẤP = vẫn ghi lịch sử (TuLoc) + SSE nhẹ, KHÔNG gọi/Telegram/Zalo/push. AI lỗi / hết giờ / chưa khoá ⇒ BÁO TO (fail-open).
       Thiếu cột migration_v941 ⇒ ghi như cũ, không học, không AI (dò cột trước khi ghi — §0.1-3).
     LUỒNG PHỤ (pcccGiamSat.worker.js) — lấy ảnh, suy luận YOLO, lọc, vẽ khung, ghi file ảnh.

   🔴 BỐN LUẬT AN TOÀN (cùng tinh thần `hangDoiGiaVon.js`):
     1. Lỗi ở đây KHÔNG BAO GIỜ được ném ra ngoài — cháy là chuyện phụ trợ của ERP, nhưng ERP sập
        thì cả xưởng dừng. Mọi thứ nuốt lỗi + ghi log + hiện lý do trên màn PCCC.
     2. Thiếu `onnxruntime-node` / thiếu model / chưa chạy migration ⇒ **không bật**, ghi lý do,
        **thử lại mỗi 30 giây**. Sửa xong tự chạy, không cần `pm2 restart` (đúng điều đã chốt v10.88a).
     3. Luồng phụ chết ⇒ tự dựng lại, giãn dần tối đa 60 giây — không quay vòng điên.
     4. `setInterval(...).unref()` để tiến trình vẫn thoát được khi PM2 dừng.
   ================================================================================================ */
const path = require('path');
const fs = require('fs');
const { Worker } = require('worker_threads');
const { sql, getPool } = require('../db');
const thongBao = require('./pcccThongBao');
const pcccCauHinh = require('./pcccCauHinh');

const THU_MUC_ANH = thongBao.THU_MUC_ANH;
const NHIP_NAP_CAMERA_MS = 5 * 60 * 1000;
const THU_LAI_MS = 30 * 1000;

let worker = null;
let tt = {
  bat: false, sanSang: false, loi: null, model: null, tenLop: [],
  cameras: [], soCanhBao: 0, lanCuoi: null, khoiDongLuc: null, soLanDungLai: 0,
  soMauGia: null, hocBat: null, aiBat: null, hocThieuCot: false   // v11.54
};
let henThuLai = null, henNapCamera = null, treDungLai = 5000;

function env(k, md) { const v = process.env[k]; return (v == null || String(v).trim() === '') ? md : String(v).trim(); }
const tachDs = (s) => String(s || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);

function duongModel() {
  const p = env('PCCC_MODEL', 'services/fire_detector/models/fire_smoke.onnx');
  const m = path.isAbsolute(p) ? p : path.join(__dirname, '..', '..', p);
  /* v11.42 (23/12/2026, vấp thật trên máy chủ): .env khai theo README v10.88 là ...fire_smoke.pt, còn file đặt vào là
     .onnx ⇒ màn PCCC báo "Không thấy model ...pt" dù model đã nằm đúng chỗ. Không thấy file .pt mà có file .onnx cùng tên
     cạnh đó thì dùng luôn (báo một dòng log), khỏi bắt sửa .env + pm2 restart. */
  if (/\.pt$/i.test(m) && !fs.existsSync(m)) {
    const o = m.replace(/\.pt$/i, '.onnx');
    if (fs.existsSync(o)) {
      if (!duongModel.daNhac) { duongModel.daNhac = true; console.warn('[pccc] PCCC_MODEL tro file .pt khong co; dung ' + o + ' (sua PCCC_MODEL trong backend\\.env cho dung).'); }
      return o;
    }
  }
  return m;
}

/* Những gì PHẢI có mới chạy được. Trả chuỗi lý do (hiện thẳng lên màn PCCC) hoặc null. */
function thieuGi() {
  const yolo = require('./pcccYolo');
  const t = yolo.thieuGi();
  if (t) return t;
  const m = duongModel();
  if (!fs.existsSync(m)) {
    return `Không thấy model: ${m}. Đặt file .onnx vào đó hoặc trỏ PCCC_MODEL trong backend\\.env. `
      + (/\.pt$/i.test(m) ? 'PCCC_MODEL đang trỏ file .pt (cách khai của bản v10.88) — bản này chỉ chạy .onnx: đổi thành ...fire_smoke.onnx rồi pm2 restart qlnoibo. ' : '')
      + `Xuất từ .pt bằng: yolo export model=fire_smoke.pt format=onnx opset=12 imgsz=640`;
  }
  if (!/\.onnx$/i.test(m)) {
    return 'PCCC_MODEL phải là file .onnx (đang là ' + path.basename(m) + ' — bản v10.90 không chạy .pt). Xuất bằng: yolo export model='
      + path.basename(m) + ' format=onnx opset=12 imgsz=640, rồi trỏ PCCC_MODEL sang file .onnx và pm2 restart qlnoibo';
  }
  return null;
}

async function dsCameraDangBat() {
  const pool = await getPool();
  const co = (await pool.request().query("SELECT OBJECT_ID('dbo.CameraPCCC','U') AS a, COL_LENGTH('dbo.CameraPCCC','MucDich') AS m")).recordset[0];
  if (!co || !co.a) throw new Error('Chưa chạy migration_v930.sql (bảng CameraPCCC).');
  /* v11.48: camera soi vải (MucDich = 'kiemvai', migration_v940) KHÔNG phải camera cháy — chưa có cột thì như cũ. */
  const dkMucDich = co.m != null ? " AND ISNULL(MucDich, 'pccc') <> 'kiemvai'" : '';
  return (await pool.request().query(
    'SELECT Id, TenCamera, RtspUrl, KhuVuc, IgnoreZones, NguongTinCay FROM CameraPCCC WHERE TrangThai = 1' + dkMucDich))
    .recordset.map(r => {
      let z = [];
      try { z = JSON.parse(r.IgnoreZones || '[]'); } catch (e) { z = []; }
      return { Id: r.Id, TenCamera: r.TenCamera, RtspUrl: r.RtspUrl, KhuVuc: r.KhuVuc || '',
        IgnoreZones: Array.isArray(z) ? z : [], NguongTinCay: Number(r.NguongTinCay) || 0.65 };
    });
}

async function napCameraVaoWorker() {
  if (!worker) return;
  try {
    const ds = await dsCameraDangBat();
    worker.postMessage({ kieu: 'camera', ds });
    if (!ds.length) tt.loi = 'Chưa có camera nào đang BẬT (PCCC › Camera).';
    else if (tt.loi && /camera nào đang BẬT/.test(tt.loi)) tt.loi = null;
  } catch (e) {
    tt.loi = e.message;
    console.error('[pccc] nạp camera:', e.message);
  }
  napMauGiaVaoWorker();
}

/* ---- v11.54: HỌC BÁO GIẢ THEO HÌNH ---- */
/* 7 cột của migration_v941. Dò mỗi lần cho tới khi CÓ (chạy migration mà không restart vẫn nhận — bài học v8.91). */
let _coV941 = null;
async function coCotV941(pool) {
  if (_coV941 === true) return true;
  try { _coV941 = (await pool.request().query("SELECT COL_LENGTH('dbo.CanhBaoChay','AnhHash') AS a, COL_LENGTH('dbo.CanhBaoChay','BoMau') AS b")).recordset[0].b != null; }
  catch (e) { _coV941 = false; }
  return _coV941;
}
function hocGiaMod() { try { return require('./pcccHocGia'); } catch (e) { return null; } }

/* ---- v11.60 ---- */
/* 🔴 Giờ máy dạng 'YYYY-MM-DD HH:mm:ss' để đưa vào SQL bằng CONVERT(DATETIME2, @x, 120). KHÔNG đưa Date qua driver ở cột giờ: mssql
   (useUTC mặc định) ĐỌC DATETIME2 như UTC (v11.51) và GHI Date ra DATETIME2 cũng theo UTC — v11.54 vấp lại chính bẫy này ở chiều ghi
   (Nguyen 26/12: danh sách 06:20 trong khi camera 13:20). Hàm THUẦN (bộ kiểm chạy thật). */
function gioChuoi(d) {
  const p = (n) => String(n).padStart(2, '0');
  const x = d instanceof Date && !isNaN(d) ? d : new Date();
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())} ${p(x.getHours())}:${p(x.getMinutes())}:${p(x.getSeconds())}`;
}
/* 2 cột gom lần lọc trùng (migration_v943). Dò mỗi lần cho tới khi CÓ. */
let _coV943 = null;
async function coCotV943(pool) {
  if (_coV943 === true) return true;
  try { _coV943 = (await pool.request().query("SELECT COL_LENGTH('dbo.CanhBaoChay','TuLocSoLan') AS a, COL_LENGTH('dbo.CanhBaoChay','TuLocLanCuoi') AS b")).recordset[0].b != null; }
  catch (e) { _coV943 = false; }
  return _coV943;
}
/* Cửa sổ gom: 'cameraId:mẫuId' → { id: dòng tự lọc đã ghi, luc }. Mất khi restart ⇒ lần khớp kế tiếp ghi dòng mới — chấp nhận. */
const gomTuLoc = new Map();
function xoaAnh(ten) {
  try { if (ten) fs.unlinkSync(path.join(THU_MUC_ANH, path.basename(String(ten)))); } catch (e) { /* không có / đã xoá */ }
}
/* Worker báo "khớp mẫu đang im" (không ảnh, không dòng): cộng đếm vào dòng của cửa sổ. Không còn dòng (restart) ⇒ bảo worker thôi im
   để lần sau gửi cảnh báo đầy đủ và ghi dòng mới. */
async function demTuLoc(m) {
  const key = m.cameraId + ':' + m.theoId;
  const g = gomTuLoc.get(key);
  if (!g) { if (worker) worker.postMessage({ kieu: 'im', cameraId: m.cameraId, theoId: m.theoId, den: 0 }); return; }
  try {
    const pool = await getPool();
    if (!(await coCotV943(pool))) return;
    await pool.request().input('id', sql.Int, g.id).query('UPDATE CanhBaoChay SET TuLocSoLan = ISNULL(TuLocSoLan, 1) + 1, TuLocLanCuoi = SYSDATETIME() WHERE Id = @id');
    tt.soTuLocGom = (tt.soTuLocGom || 0) + 1;
  } catch (e) { console.error('[pccc] dem tu loc:', e.message); }
}

/* Mẫu = dòng NGƯỜI bấm Báo giả (NguoiXacNhan IS NOT NULL — dòng máy tự lọc KHÔNG tự thành mẫu, kẻo máy tự củng cố cái sai),
   có hash, chưa bị bỏ (BoMau = 0), xác nhận trong N ngày (cấu hình hoc.soNgay). Theo HÌNH, không theo camera / chỗ. */
async function dsMauGia(pool, ch) {
  if (!(await coCotV941(pool))) return { ds: [], thieuCot: true };
  const ngay = Math.max(1, Math.min(365, parseInt(ch && ch.hoc && ch.hoc.soNgay, 10) || 30));
  const rs = (await pool.request().input('ngay', sql.Int, ngay).query(
    `SELECT TOP 500 Id, CameraId, AnhHash FROM CanhBaoChay
     WHERE DaXacNhan = 1 AND LaChayThat = 0 AND NguoiXacNhan IS NOT NULL AND AnhHash IS NOT NULL AND BoMau = 0
       AND ThoiGianXacNhan >= DATEADD(day, -@ngay, SYSDATETIME())
     ORDER BY ThoiGianXacNhan DESC`)).recordset;
  return { ds: rs.map(r => ({ id: r.Id, cameraId: r.CameraId, hash: String(r.AnhHash || '').trim().toLowerCase() })), thieuCot: false };
}
/* Đẩy mẫu + ngưỡng sang luồng phụ. Gọi cùng nhịp nạp camera (5 phút) và NGAY khi có người xác nhận / lưu cấu hình. */
async function napMauGiaVaoWorker() {
  try {
    const pool = await getPool();
    const ch = await pcccCauHinh.doc(pool);
    const m = await dsMauGia(pool, ch);
    tt.soMauGia = m.ds.length; tt.hocThieuCot = m.thieuCot; tt.hocBat = !!(ch.hoc && ch.hoc.bat); tt.aiBat = !!(ch.ai && ch.ai.bat);
    if (worker) worker.postMessage({ kieu: 'maugia', ds: m.ds, nguong: ch.hoc ? ch.hoc.nguongKhac : 10, bat: tt.hocBat });
  } catch (e) { console.error('[pccc] nạp mẫu báo giả:', e.message); }
}

/* ---- v11.54: GHI cảnh báo — MỘT chỗ cho cả luồng phụ lẫn webhook `POST /api/pccc/alert` (worker Python ngoài), §0.2.
   m = { cameraId, loai, doTinCay, tenFile, luc?, hash?, hop? (tỷ lệ 0..1), anhGoc?, tuLocTheoId?, khacBit? }. Trả cb hoặc null (camera lạ). */
async function ghiCanhBao(pool, m) {
  const cam = (await pool.request().input('id', sql.Int, m.cameraId)
    .query('SELECT Id, TenCamera, KhuVuc FROM CameraPCCC WHERE Id = @id')).recordset[0];
  if (!cam) return null;
  const co941 = await coCotV941(pool);
  const HG = hocGiaMod();
  const hash = (co941 && HG) ? (HG.chuanHash(m.hash) || null) : null;
  const hop = co941 && Array.isArray(m.hop) && m.hop.length === 4 ? m.hop.map(v => Math.round(Number(v) * 1000) / 1000) : null;
  const theo = co941 && Number(m.tuLocTheoId) > 0 ? Number(m.tuLocTheoId) : null;
  const tuLoc = theo ? `Giống báo giả #${theo} (khác ${Number(m.khacBit) || 0}/64 bit)` : null;
  /* v11.51 (Nguyen 24/12: Telegram báo 16:37 trong khi camera 09:37): giờ in ra chữ là Date của Node, KHÔNG lấy Date mssql trả về
     (driver đọc DATETIME2 như UTC ⇒ lệch +7 giờ). Cùng máy chủ với SQL Server ⇒ cùng giờ. */
  const luc = m.luc instanceof Date && !isNaN(m.luc) ? m.luc : new Date();
  /* v11.60: GOM lần lọc trùng — cùng camera + cùng mẫu trong cửa sổ hoc.gomPhut ⇒ KHÔNG đẻ dòng mới: cộng TuLocSoLan vào dòng đã có, xoá hai
     file ảnh worker vừa ghi, không SSE. Nguyen 26/12: "một điểm này đã báo cháy giả rất nhiều lần nhưng vẫn cảnh báo" (471 dòng, mỗi phút một). */
  let gomMs = 0, key = null;
  if (theo && (await coCotV943(pool))) {
    let ch = null; try { ch = await pcccCauHinh.doc(pool); } catch (e) { ch = null; }
    gomMs = Math.max(5, Math.min(1440, Number(ch && ch.hoc && ch.hoc.gomPhut) || 60)) * 60e3;
    key = m.cameraId + ':' + theo;
    const g = gomTuLoc.get(key);
    if (g && Date.now() - g.luc < gomMs) {
      await pool.request().input('id', sql.Int, g.id).query('UPDATE CanhBaoChay SET TuLocSoLan = ISNULL(TuLocSoLan, 1) + 1, TuLocLanCuoi = SYSDATETIME() WHERE Id = @id');
      xoaAnh(m.tenFile); xoaAnh(m.anhGoc);
      tt.soTuLocGom = (tt.soTuLocGom || 0) + 1;
      if (worker) worker.postMessage({ kieu: 'im', cameraId: m.cameraId, theoId: theo, den: g.luc + gomMs });
      return { gom: true, Id: g.id, CameraId: cam.Id, TenCamera: cam.TenCamera, TuLoc: tuLoc };
    }
  }
  /* 🔴 v11.60 (Nguyen 26/12: "thời gian không khớp với thời gian camera"): giờ đưa vào SQL là CHUỖI giờ máy + CONVERT(DATETIME2, @luc, 120),
     không phải Date (xem gioChuoi). v11.54 đưa Date ⇒ driver ghi UTC ⇒ lưu lệch −7 giờ. Dữ liệu đã lệch: database\sua_gio_canhbao_v1160.sql. */
  const rq = pool.request().input('cam', sql.Int, m.cameraId).input('loai', sql.VarChar(10), m.loai)
    .input('tc', sql.Float, m.doTinCay).input('anh', sql.NVarChar(260), m.tenFile || null).input('luc', sql.VarChar(19), gioChuoi(luc));
  let cot = 'CameraId, LoaiCanhBao, DoTinCay, DuongDanAnh, ThoiGianPhatHien', gt = '@cam, @loai, @tc, @anh, CONVERT(DATETIME2, @luc, 120)';
  if (co941) {
    rq.input('hash', sql.Char(16), hash).input('hop', sql.NVarChar(100), hop ? JSON.stringify(hop) : null)
      .input('goc', sql.NVarChar(260), m.anhGoc || null).input('tuLoc', sql.NVarChar(200), tuLoc).input('theo', sql.Int, theo);
    cot += ', AnhHash, Hop, AnhGoc, TuLoc, TuLocTheoId'; gt += ', @hash, @hop, @goc, @tuLoc, @theo';
  }
  const ins = (await rq.query(`INSERT INTO CanhBaoChay (${cot}) OUTPUT INSERTED.Id VALUES (${gt})`)).recordset[0];
  tt.soCanhBao++; tt.lanCuoi = new Date().toISOString().slice(0, 19);
  if (key) {
    gomTuLoc.set(key, { id: ins.Id, luc: Date.now() });
    if (worker) worker.postMessage({ kieu: 'im', cameraId: m.cameraId, theoId: theo, den: Date.now() + gomMs });   // worker: chỉ đếm tới hết cửa sổ
  }
  return { Id: ins.Id, CameraId: cam.Id, TenCamera: cam.TenCamera, KhuVuc: cam.KhuVuc,
    LoaiCanhBao: m.loai, DoTinCay: m.doTinCay, DuongDanAnh: m.tenFile || null,
    AnhGoc: co941 ? (m.anhGoc || null) : null, Hop: hop, AnhHash: hash, TuLoc: tuLoc, TuLocTheoId: theo, AIKetLuan: null,
    ThoiGianPhatHien: luc };
}

/* v11.61 (Nguyen 26/12: "AI phải bấm hỏi AI mới chạy"): AI tự động lỗi (hết giờ, chưa khoá, SDK, JSON) trước đây chỉ vào pm2 log ⇒ Lịch sử không
   có dòng 🤖 nào, nhìn như AI không chạy. Nay ghi "AI lỗi (báo như thường): …" vào AIKetLuan của dòng + tt.aiCuoi cho màn Kênh báo. Fail-open giữ. */
async function ghiAILoi(pool, cb, e) {
  const chu = ('AI lỗi (báo như thường): ' + String((e && e.message) || e)).slice(0, 500);
  tt.aiCuoi = { luc: new Date().toISOString().slice(0, 19), ok: false, chu };
  try { if (await coCotV941(pool)) await pool.request().input('id', sql.Int, cb.Id).input('ai', sql.NVarChar(500), chu).query('UPDATE CanhBaoChay SET AIKetLuan = @ai WHERE Id = @id'); }
  catch (e2) { console.error('[pccc] ghi AI loi:', e2.message); }
}

/* ---- v11.54: QUYẾT rồi PHÁT. (A) khớp mẫu báo giả ⇒ hạ cấp. (C) AI bật ⇒ hỏi AI trên ảnh GỐC; AI nói KHÔNG lửa/khói và chắc ⇒ hạ cấp.
   Còn lại ⇒ phatTatCa (5 kênh) như trước. 🔴 AI lỗi / hết giờ / chưa khoá / JSON hỏng ⇒ BÁO TO (fail-open). ---- */
async function phatSauKhiGhi(pool, cb) {
  if (cb && cb.gom) return { gom: true };   // v11.60: lần lọc trùng đã gom vào dòng cũ — không phát gì cả
  let ch = null;
  try { ch = await pcccCauHinh.doc(pool); } catch (e) { ch = null; }
  if (cb.TuLoc) {
    const q = await thongBao.phatTuLoc(pool, cb);
    console.log(`[pccc] #${cb.Id} ${cb.LoaiCanhBao} ${cb.TenCamera}: TU LOC (${cb.TuLoc}) — chi bao nhe sse=${q.sse}`);
    return { tuLoc: true, trongApp: q };
  }
  if (ch && ch.ai && ch.ai.bat && cb.Id > 0 && (await coCotV941(pool))) {
    try {
      const pcccAI = require('./pcccAI');
      const goc = thongBao.docAnh(cb.AnhGoc);
      const anh = goc || thongBao.docAnh(cb.DuongDanAnh);
      if (anh) {
        /* Có ảnh gốc ⇒ nói vùng theo %; chỉ có ảnh đã vẽ khung (worker ngoài) ⇒ bảo AI nhìn trong khung màu. */
        const vung = goc && Array.isArray(cb.Hop) && cb.Hop.length === 4 ? cb.Hop.map(v => Math.round(Number(v) * 100)) : (goc ? null : 'khung');
        const kq = await pcccAI.xacMinh(pool, { buffer: anh.buffer, mime: anh.mime, vung }, cb, ch.ai);
        cb.AIKetLuan = kq.chu;
        tt.aiCuoi = { luc: new Date().toISOString().slice(0, 19), ok: true, ms: kq.ms, chu: kq.chu };   // v11.61
        if (kq.loc) cb.TuLoc = kq.chu.slice(0, 200);
        await pool.request().input('id', sql.Int, cb.Id).input('ai', sql.NVarChar(500), kq.chu).input('tuLoc', sql.NVarChar(200), kq.loc ? cb.TuLoc : null)
          .query('UPDATE CanhBaoChay SET AIKetLuan = @ai, TuLoc = @tuLoc WHERE Id = @id');
        if (kq.loc) {
          const q = await thongBao.phatTuLoc(pool, cb);
          console.log(`[pccc] #${cb.Id} ${cb.LoaiCanhBao} ${cb.TenCamera}: AI HA CAP (${kq.chu}; ${kq.nha} ${kq.model} ${kq.ms} ms) — chi bao nhe sse=${q.sse}`);
          return { tuLoc: true, ai: kq, trongApp: q };
        }
        console.log(`[pccc] #${cb.Id}: ${kq.chu} (${kq.nha} ${kq.model} ${kq.ms} ms) — bao to`);
      }
    } catch (e) {
      console.error(`[pccc] #${cb.Id} AI xác minh lỗi — báo như thường:`, e.message);
      await ghiAILoi(pool, cb, e);   // v11.61: ghi lý do vào dòng + trạng thái — không nuốt im
    }
  }
  const kq = await thongBao.phatTatCa(pool, cb);
  console.log(`[pccc] #${cb.Id} ${cb.LoaiCanhBao} ${cb.TenCamera}: sse=${kq.trongApp.sse} push=${kq.trongApp.push} `
    + `telegram=${kq.telegram.ok ? 'ok' : (kq.telegram.boQua || kq.telegram.loi)} `
    + `zalo=${kq.zalo.ok ? kq.zalo.gui : (kq.zalo.boQua || 'loi')}`);
  return kq;
}

/* Cảnh báo từ luồng phụ: ghi rồi quyết/phát — cùng hai hàm mà webhook dùng, không nhánh ghi thứ hai (CLAUDE.md §0.2). */
async function nhanCanhBao(m) {
  try {
    const pool = await getPool();
    const cb = await ghiCanhBao(pool, m);
    if (cb) await phatSauKhiGhi(pool, cb);
  } catch (e) { console.error('[pccc] ghi cảnh báo:', e.message); }
}

function dungWorker() {
  if (!worker) return;
  try { worker.postMessage({ kieu: 'dung' }); } catch (e) { /* đã chết */ }
  const w = worker; worker = null;
  setTimeout(() => { try { w.terminate(); } catch (e) { /* */ } }, 1500).unref();
}

function henThuLaiSau(ms) {
  if (henThuLai) return;
  henThuLai = setTimeout(() => { henThuLai = null; batDau().catch(() => {}); }, ms);
  henThuLai.unref();
}

async function batDau() {
  if (worker) return { ok: true, daChay: true };
  fs.mkdirSync(THU_MUC_ANH, { recursive: true });

  const thieu = thieuGi();
  if (thieu) {
    tt.bat = false; tt.sanSang = false; tt.loi = thieu;
    console.warn('[pccc] chưa giám sát được —', thieu);
    henThuLaiSau(THU_LAI_MS);
    return { ok: false, loi: thieu };
  }

  let duLieu;
  try {
    duLieu = {
      thuMucAnh: THU_MUC_ANH, model: duongModel(),
      fps: Number(env('PCCC_FPS', '2.5')), lienTiep: parseInt(env('PCCC_CONSECUTIVE', '4'), 10),
      cooldown: parseInt(env('PCCC_COOLDOWN', '60'), 10), snapshotGiay: parseInt(env('PCCC_SNAPSHOT_SEC', '30'), 10),
      imgsz: parseInt(env('PCCC_IMGSZ', '640'), 10), congHttp: parseInt(env('PCCC_CONG_HTTP', '80'), 10),
      msAnh: parseInt(env('PCCC_HET_GIO_ANH_MS', '5000'), 10),
      lopFire: tachDs(env('PCCC_FIRE_CLASSES', 'fire,flame,lua')),
      lopSmoke: tachDs(env('PCCC_SMOKE_CLASSES', 'smoke,khoi')),
      /* v11.41: PCCC_TEN_LOP = tên lớp THEO CHỈ SỐ của model (model D-Fire tanzfisch/rabahdev: "smoke,fire").
         pcccYolo chỉ đọc được tên lớp khi onnxruntime-node đưa metadata names ra ngoài (chưa chắc có) — không đọc
         được thì dùng danh sách này. Trống ⇒ như cũ: FIRE_CLASSES rồi SMOKE_CLASSES (0=fire, 1=smoke). */
      tenLopLui: tachDs(env('PCCC_TEN_LOP', '')).length ? tachDs(env('PCCC_TEN_LOP', ''))
        : [...tachDs(env('PCCC_FIRE_CLASSES', 'fire')), ...tachDs(env('PCCC_SMOKE_CLASSES', 'smoke'))]
    };
    worker = new Worker(path.join(__dirname, 'pcccGiamSat.worker.js'), { workerData: duLieu });
  } catch (e) {
    tt.loi = 'Không tạo được luồng giám sát: ' + e.message;
    console.error('[pccc]', tt.loi);
    henThuLaiSau(THU_LAI_MS);
    return { ok: false, loi: tt.loi };
  }

  tt.bat = true; tt.sanSang = false; tt.loi = null; tt.khoiDongLuc = new Date().toISOString().slice(0, 19);

  worker.on('message', (m) => {
    if (!m) return;
    if (m.kieu === 'sansang') {
      tt.sanSang = true; tt.loi = null; tt.model = m.model; tt.tenLop = m.tenLop || [];
      treDungLai = 5000;
      console.log(`[pccc] giám sát sẵn sàng — model ${m.model}, lớp: ${(m.tenLop || []).join(', ')}`);
      napCameraVaoWorker();
      return;
    }
    if (m.kieu === 'loi') { tt.sanSang = false; tt.loi = m.thongBao; console.error('[pccc] luồng giám sát:', m.thongBao); dungWorker(); henThuLaiSau(THU_LAI_MS); return; }
    if (m.kieu === 'canhbao') { nhanCanhBao(m); return; }
    if (m.kieu === 'tulocdem') { demTuLoc(m); return; }   // v11.60
    if (m.kieu === 'trangthai') { tt.cameras = m.cameras || []; return; }
    if (m.kieu === 'nhatky') { console.warn('[pccc]', m.m); return; }
  });
  worker.on('error', (e) => {
    tt.sanSang = false; tt.loi = 'Luồng giám sát lỗi: ' + e.message;
    console.error('[pccc]', tt.loi);
    worker = null; tt.soLanDungLai++;
    henThuLaiSau(treDungLai = Math.min(treDungLai * 2, 60000));
  });
  worker.on('exit', (ma) => {
    if (!worker) return;              // do chính mình dừng
    worker = null; tt.sanSang = false; tt.soLanDungLai++;
    tt.loi = 'Luồng giám sát thoát (mã ' + ma + ') — đang dựng lại.';
    console.error('[pccc]', tt.loi);
    henThuLaiSau(treDungLai = Math.min(treDungLai * 2, 60000));
  });

  if (!henNapCamera) {
    henNapCamera = setInterval(napCameraVaoWorker, NHIP_NAP_CAMERA_MS);
    henNapCamera.unref();
  }
  return { ok: true };
}

function dung() {
  dungWorker();
  if (henThuLai) { clearTimeout(henThuLai); henThuLai = null; }
  tt.bat = false; tt.sanSang = false;
  return { ok: true };
}

/* Người dùng bật/tắt/sửa camera trên màn hình ⇒ đẩy sang luồng phụ NGAY, không đợi hết 5 phút. */
function lamTuoiCamera() { return napCameraVaoWorker(); }

function trangThai() {
  return {
    trongNode: true,                    // v10.90: không còn tiến trình Python
    dangChay: !!worker, sanSang: !!tt.sanSang, loi: tt.loi,
    model: tt.model, tenLop: tt.tenLop, khoiDongLuc: tt.khoiDongLuc,
    soCanhBao: tt.soCanhBao, lanCuoi: tt.lanCuoi, soLanDungLai: tt.soLanDungLai,
    soMauGia: tt.soMauGia, hocBat: tt.hocBat, aiBat: tt.aiBat, hocThieuCot: tt.hocThieuCot,   // v11.54
    soTuLocGom: tt.soTuLocGom || 0,   // v11.60
    aiCuoi: tt.aiCuoi || null,   // v11.61: { luc, ok, ms?, chu } lần AI tự động gần nhất
    cameras: tt.cameras
  };
}

/* v11.54: route gọi ngay khi có người xác nhận / lưu cấu hình, không đợi nhịp 5 phút. */
function lamTuoiMauGia() { return napMauGiaVaoWorker(); }

module.exports = { batDau, dung, trangThai, lamTuoiCamera, lamTuoiMauGia, thieuGi, duongModel, ghiCanhBao, phatSauKhiGhi, dsMauGia, coCotV941, coCotV943, gioChuoi };
