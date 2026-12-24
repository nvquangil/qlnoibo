/* ================================================================================================
   pcccGiamSat.js  (v10.90)  —  QUẢN LÝ VÒNG GIÁM SÁT CHÁY, CHẠY NGAY TRONG NODE

   Nguyen 13/12/2026: *"đổi từ worker sang pm2 để không phải chạy thêm dịch vụ nữa"* ⇒ bỏ tiến trình
   Python. `pm2 ls` còn ĐÚNG MỘT dòng (`qlnoibo`).

   PHÂN VAI, đừng đảo:
     LUỒNG CHÍNH (file này) — đọc CSDL lấy danh sách camera (5 phút/lần), nhận cảnh báo từ luồng phụ,
       ghi `CanhBaoChay`, gọi `pcccThongBao.phatTatCa` (SSE + Push + Telegram + Zalo).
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

const THU_MUC_ANH = thongBao.THU_MUC_ANH;
const NHIP_NAP_CAMERA_MS = 5 * 60 * 1000;
const THU_LAI_MS = 30 * 1000;

let worker = null;
let tt = {
  bat: false, sanSang: false, loi: null, model: null, tenLop: [],
  cameras: [], soCanhBao: 0, lanCuoi: null, khoiDongLuc: null, soLanDungLai: 0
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
      + (/\.pt$/i.test(m) ? 'PCCC_MODEL đang trỏ file .pt (cách khai của bản v10.88) — bản này chỉ chạy .onnx: đổi thành ...fire_smoke.onnx rồi pm2 restart all. ' : '')
      + `Xuất từ .pt bằng: yolo export model=fire_smoke.pt format=onnx opset=12 imgsz=640`;
  }
  if (!/\.onnx$/i.test(m)) {
    return 'PCCC_MODEL phải là file .onnx (đang là ' + path.basename(m) + ' — bản v10.90 không chạy .pt). Xuất bằng: yolo export model='
      + path.basename(m) + ' format=onnx opset=12 imgsz=640, rồi trỏ PCCC_MODEL sang file .onnx và pm2 restart all';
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
}

/* Cảnh báo từ luồng phụ: ghi CSDL rồi bắn 4 kênh — ĐÚNG đường mà webhook `POST /api/pccc/alert`
   vẫn dùng, không viết nhánh ghi thứ hai (CLAUDE.md §0.2). */
async function nhanCanhBao(m) {
  try {
    const pool = await getPool();
    const cam = (await pool.request().input('id', sql.Int, m.cameraId)
      .query('SELECT Id, TenCamera, KhuVuc FROM CameraPCCC WHERE Id = @id')).recordset[0];
    if (!cam) return;
    const ins = (await pool.request()
      .input('cam', sql.Int, m.cameraId).input('loai', sql.VarChar(10), m.loai)
      .input('tc', sql.Float, m.doTinCay).input('anh', sql.NVarChar(260), m.tenFile || null)
      .query(`INSERT INTO CanhBaoChay (CameraId, LoaiCanhBao, DoTinCay, DuongDanAnh, ThoiGianPhatHien)
              OUTPUT INSERTED.Id, INSERTED.ThoiGianPhatHien VALUES (@cam, @loai, @tc, @anh, SYSDATETIME())`)).recordset[0];
    tt.soCanhBao++; tt.lanCuoi = new Date().toISOString().slice(0, 19);
    const cb = { Id: ins.Id, CameraId: cam.Id, TenCamera: cam.TenCamera, KhuVuc: cam.KhuVuc,
      /* v11.51 (Nguyen 24/12: Telegram báo 16:37 trong khi camera 09:37): KHÔNG lấy ins.ThoiGianPhatHien — mssql đọc DATETIME2 như
         giờ UTC (useUTC mặc định) nên Date ấy lệch +7 giờ khi in ra chữ. Cùng máy chủ với SYSDATETIME() ⇒ new Date() là cùng giờ. */
      LoaiCanhBao: m.loai, DoTinCay: m.doTinCay, DuongDanAnh: m.tenFile, ThoiGianPhatHien: new Date() };
    const kq = await thongBao.phatTatCa(pool, cb);
    console.log(`[pccc] #${cb.Id} ${m.loai} ${cam.TenCamera}: sse=${kq.trongApp.sse} push=${kq.trongApp.push} `
      + `telegram=${kq.telegram.ok ? 'ok' : (kq.telegram.boQua || kq.telegram.loi)} `
      + `zalo=${kq.zalo.ok ? kq.zalo.gui : (kq.zalo.boQua || 'loi')}`);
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
    cameras: tt.cameras
  };
}

module.exports = { batDau, dung, trangThai, lamTuoiCamera, thieuGi, duongModel };
