/* ================================================================================================
   kiemVaiGiamSat.js  (v11.48)  —  QUẢN LÝ PHIÊN KIỂM VẢI, CHẠY TRONG NODE (luồng phụ kiemVai.worker.js)

   Nguyen 24/12/2026: "kết nối nhiều camera để soi vào cây vải đang chạy qua phát hiện khác thường như rút sợi,
   sọc, bẩn để cảnh báo. tìm kiếm dữ liệu vải lỗi để so sánh hoặc học dần để so. kết hợp API AI để soi báo".

   PHÂN VAI (cùng tinh thần pcccGiamSat.js):
     LUỒNG CHÍNH (file này) — phiên kiểm (PhienKiemVai), camera từ CSDL, nhận phát hiện từ luồng phụ, ghi VaiLoi,
       hỏi AI xác nhận (kiemVaiAI), tìm lỗi giống (mã băm ảnh), xuất bộ dữ liệu đã gán nhãn (học dần).
     LUỒNG PHỤ (kiemVai.worker.js) — lấy ảnh, học nền, phát hiện, vẽ khung, ghi file.

   LUẬT: lỗi ở đây không được ném ra ngoài request; luồng phụ chết tự dựng lại; mọi SQL tham số hoá;
   ảnh ở backend\kiemvai_anh (KHÔNG phải uploads — CLAUDE.md §3), phục vụ qua route có đăng nhập.
   MỘT phiên kiểm tại một thời điểm (một máy kiểm vải). Cần nhiều máy thì nói — thêm trường MayKiem.
   ================================================================================================ */
'use strict';
const path = require('path');
const fs = require('fs');
const { Worker } = require('worker_threads');
const { sql, getPool } = require('../db');
const cauHinh = require('./kiemVaiCauHinh');
const PT = require('./kiemVaiPhanTich');

const THU_MUC_ANH = path.join(__dirname, '..', 'kiemvai_anh');
try { fs.mkdirSync(THU_MUC_ANH, { recursive: true }); } catch (e) { /* báo lúc ghi */ }

let worker = null, henAI = null;
const tt = {
  bat: false, sanSang: false, loi: null, yolo: false, ghiChuModel: '', phien: null, cameras: [], loiMoi: [],
  khoiDongLuc: null, soLanDungLai: 0, aiLanCuoi: 0, aiDangHoi: 0, aiThongKe: { hoi: 0, loi: 0 }, aiLoiCuoi: null
};
function env(k, md) { const v = process.env[k]; return (v == null || String(v).trim() === '') ? md : String(v).trim(); }

async function coBang(pool) {
  const r = (await pool.request().query("SELECT OBJECT_ID('dbo.VaiLoi','U') AS a, OBJECT_ID('dbo.PhienKiemVai','U') AS b, COL_LENGTH('dbo.CameraPCCC','MucDich') AS c")).recordset[0] || {};
  return !!(r.a && r.b && r.c != null);
}
const CHUA_MIGRATION = 'Chưa chạy database\\migration_v940.sql (bảng VaiLoi, PhienKiemVai, cột CameraPCCC.MucDich). Chạy: sqlcmd -S . -E -d QLNoiBo -i database\\migration_v940.sql';

/* Camera soi vải đang bật (MucDich = 'kiemvai'); ids = giới hạn theo phiên. */
async function dsCamera(pool, ids) {
  const rq = pool.request();
  let dk = '';
  const sach = (ids || []).map(Number).filter(n => Number.isInteger(n) && n > 0);
  if (sach.length) { dk = ' AND Id IN (' + sach.map((v, i) => { rq.input('i' + i, sql.Int, v); return '@i' + i; }).join(',') + ')'; }
  return (await rq.query(`SELECT Id, TenCamera, RtspUrl, KhuVuc, IgnoreZones, NguongTinCay FROM CameraPCCC WHERE MucDich = 'kiemvai' AND TrangThai = 1${dk} ORDER BY TenCamera`))
    .recordset.map(r => {
      let z = [];
      try { z = JSON.parse(r.IgnoreZones || '[]'); } catch (e) { z = []; }
      return { Id: r.Id, TenCamera: r.TenCamera, RtspUrl: r.RtspUrl, KhuVuc: r.KhuVuc || '', IgnoreZones: Array.isArray(z) ? z : [], NguongTinCay: Number(r.NguongTinCay) || 0.5 };
    });
}

function thamSoWorker(ch) {
  return Object.assign({
    congHttp: parseInt(env('PCCC_CONG_HTTP', '80'), 10) || 80,
    msAnh: parseInt(env('PCCC_HET_GIO_ANH_MS', '5000'), 10) || 5000,
    imgsz: parseInt(env('PCCC_IMGSZ', '640'), 10) || 640
  }, ch);
}

function dungWorker() {
  if (worker) {
    const w = worker; worker = null;
    try { w.postMessage({ kieu: 'dung' }); } catch (e) { /* đã chết */ }
    setTimeout(() => { try { w.terminate(); } catch (e) { /* bỏ qua */ } }, 3000);
  }
  tt.bat = false; tt.sanSang = false; tt.cameras = [];
}

function khoiDongWorker(ch, cams) {
  dungWorker();
  tt.loi = null; tt.sanSang = false;
  try {
    worker = new Worker(path.join(__dirname, 'kiemVai.worker.js'), { workerData: { thuMucAnh: THU_MUC_ANH, cauHinh: thamSoWorker(ch), cameras: cams } });
  } catch (e) { tt.loi = 'Không tạo được luồng soi vải: ' + e.message; return; }
  const w = worker;
  w.on('message', xuLyTin);
  w.on('error', (e) => { tt.loi = 'luồng soi vải lỗi: ' + (e && e.message); console.error('[kiemvai] worker:', e && e.message); });
  w.on('exit', (code) => {
    if (worker !== w) return;          // đã chủ động dừng/thay
    worker = null; tt.sanSang = false;
    if (tt.phien && code !== 0) {
      tt.soLanDungLai++;
      tt.loi = `luồng soi vải dừng (mã ${code}) — tự dựng lại`;
      setTimeout(() => {
        if (!tt.phien || worker) return;
        getPool().then(p => dsCamera(p, tt.phien.cameraIds)).then(cs => khoiDongWorker(cauHinh.cacheHienTai() || ch, cs)).catch(e => { tt.loi = e.message; });
      }, Math.min(60000, 5000 * tt.soLanDungLai)).unref();
    }
  });
  tt.bat = true; tt.khoiDongLuc = new Date();
}

async function batDau(o) {
  const pool = await getPool();
  if (!(await coBang(pool))) throw new Error(CHUA_MIGRATION);
  if (tt.phien) throw new Error(`Đang có phiên kiểm (cây ${tt.phien.maCay || '#' + tt.phien.id}). Dừng phiên đó trước.`);
  const cams = await dsCamera(pool, o.cameraIds);
  if (!cams.length) throw new Error('Chưa chọn camera soi vải nào đang bật.');
  const ch = await cauHinh.doc(pool);
  const tocDo = Number(o.tocDoMetPhut);
  const ins = (await pool.request()
    .input('cay', sql.Int, o.cayId || null).input('ma', sql.NVarChar(60), String(o.maCay || '').trim().slice(0, 60) || null)
    .input('tv', sql.NVarChar(200), String(o.tenVai || '').trim().slice(0, 200) || null)
    .input('cams', sql.NVarChar(200), cams.map(c => c.Id).join(','))
    .input('td', sql.Float, Number.isFinite(tocDo) && tocDo > 0 ? tocDo : (ch.tocDoMetPhut || null))
    .input('nt', sql.Int, o.nguoiTao || null).input('gc', sql.NVarChar(500), String(o.ghiChu || '').trim().slice(0, 500) || null)
    .query(`INSERT INTO PhienKiemVai (CayID, MaCay, TenVai, CameraIds, TocDoMetPhut, NguoiTao, GhiChu)
            OUTPUT INSERTED.Id, INSERTED.BatDau VALUES (@cay, @ma, @tv, @cams, @td, @nt, @gc)`)).recordset[0];
  tt.phien = { id: ins.Id, cayId: o.cayId || null, maCay: o.maCay || null, tenVai: o.tenVai || null, cameraIds: cams.map(c => c.Id),
    /* v11.51: batDau = Date của Node (local), KHÔNG lấy ins.BatDau — mssql đọc DATETIME2 như UTC ⇒ lệch +7h, viTriMet âm 7 giờ đầu. */
    tocDoMetPhut: Number.isFinite(tocDo) && tocDo > 0 ? tocDo : (ch.tocDoMetPhut || null), batDau: new Date(), soKhung: 0, soLoi: 0 };
  tt.loiMoi = []; tt.soLanDungLai = 0; tt.aiThongKe = { hoi: 0, loi: 0 }; tt.aiLoiCuoi = null;
  khoiDongWorker(ch, cams);
  henAIDinhKy(ch);
  return tt.phien;
}

async function dung() {
  if (!tt.phien) return null;
  const p = tt.phien;
  dungWorker();
  if (henAI) { clearInterval(henAI); henAI = null; }
  try {
    const pool = await getPool();
    await pool.request().input('id', sql.Int, p.id).input('k', sql.Int, p.soKhung || 0).input('l', sql.Int, p.soLoi || 0)
      .query('UPDATE PhienKiemVai SET KetThuc = SYSDATETIME(), SoKhung = @k, SoLoi = @l WHERE Id = @id');
  } catch (e) { console.error('[kiemvai] dong phien:', e.message); }
  tt.phien = null;
  return p;
}

function xuLyTin(m) {
  if (!m) return;
  if (m.kieu === 'sansang') { tt.sanSang = true; tt.yolo = !!m.yolo; tt.ghiChuModel = m.ghiChu || ''; tt.loi = null; return; }
  if (m.kieu === 'loi') { tt.loi = m.thongBao; return; }
  if (m.kieu === 'nhatky') { console.log('[kiemvai]', m.m); return; }
  if (m.kieu === 'trangthai') {
    tt.cameras = m.cameras || [];
    if (tt.phien) tt.phien.soKhung = tt.cameras.reduce((s, c) => s + (c.khungDaXet || 0), 0);
    return;
  }
  if (m.kieu === 'phathien') ghiPhatHien(m).catch(e => console.error('[kiemvai] ghi phat hien:', e.message));
}

function viTriMet(p) {
  if (!p || !p.tocDoMetPhut) return null;
  return Math.round((Date.now() - new Date(p.batDau).getTime()) / 60000 * p.tocDoMetPhut * 100) / 100;
}

async function ghiPhatHien(m) {
  const p = tt.phien;
  if (!p) return;
  const pool = await getPool();
  const vt = viTriMet(p);
  const ids = [];
  for (const d of (m.ds || [])) {
    const r = (await pool.request()
      .input('ph', sql.Int, p.id).input('cay', sql.Int, p.cayId || null).input('ma', sql.NVarChar(60), p.maCay || null)
      .input('cam', sql.Int, m.cameraId).input('loai', sql.VarChar(20), PT.LOAI.includes(d.loai) ? d.loai : 'KHAC')
      .input('tc', sql.Float, Number(d.doTinCay) || 0).input('ng', sql.VarChar(10), String(d.nguon || 'nen').slice(0, 10))
      .input('mt', sql.NVarChar(400), String(d.moTa || '').slice(0, 400) || null).input('anh', sql.NVarChar(260), m.tenFile || null)
      .input('hop', sql.NVarChar(200), JSON.stringify(d.hop || null)).input('hash', sql.Char(16), d.pHash || null).input('vt', sql.Float, vt)
      .query(`INSERT INTO VaiLoi (PhienId, CayID, MaCay, CameraId, LoaiLoi, DoTinCay, Nguon, MoTa, DuongDanAnh, Hop, PHash, ViTriMet)
              OUTPUT INSERTED.Id VALUES (@ph, @cay, @ma, @cam, @loai, @tc, @ng, @mt, @anh, @hop, @hash, @vt)`)).recordset[0];
    ids.push(r.Id);
  }
  p.soLoi += ids.length;
  const cam = tt.cameras.find(c => c.id === m.cameraId);
  const dong = { ids, cameraId: m.cameraId, tenCamera: cam ? cam.ten : ('#' + m.cameraId), tenFile: m.tenFile, luc: new Date().toISOString(),
    ds: m.ds, viTriMet: vt, aiKetLuan: null };
  tt.loiMoi.unshift(dong);
  if (tt.loiMoi.length > 50) tt.loiMoi.length = 50;
  const ch = cauHinh.cacheHienTai() || await cauHinh.doc(pool);
  if (ch.ai.bat && ch.ai.cheDo === 'xacnhan') hoiAIChoLoi(pool, ids, m.tenFile, ch, dong).catch(e => console.error('[kiemvai] AI:', e.message));
}

/* Hỏi AI về MỘT ảnh lỗi (ảnh gốc, không khung). Giới hạn tần suất + không chồng lượt: tiền và hạn mức API. */
async function hoiAIChoLoi(pool, ids, tenFile, ch, dong, epBuoc) {
  const bayGio = Date.now();
  if (!epBuoc && (bayGio - tt.aiLanCuoi < ch.ai.moiGiay * 1000 || tt.aiDangHoi > 0)) return null;
  tt.aiLanCuoi = bayGio; tt.aiDangHoi++;
  try {
    const goc = path.join(THU_MUC_ANH, 'goc_' + tenFile);
    const buf = fs.readFileSync(fs.existsSync(goc) ? goc : path.join(THU_MUC_ANH, tenFile));
    const goiY = (dong && dong.ds || []).map(d => `${PT.TEN_LOAI[d.loai] || d.loai} tại x=${d.hop[0]} y=${d.hop[1]}`).join(', ');
    const kq = await require('./kiemVaiAI').hoiAI(pool, buf, { tenVai: tt.phien && tt.phien.tenVai, goiY, modelOverride: ch.ai.model });
    tt.aiThongKe.hoi++;
    const ketLuan = kq.coLoi
      ? 'AI: CÓ lỗi — ' + (kq.loi.length ? kq.loi.map(l => `${PT.TEN_LOAI[l.loai] || l.loai}${l.moTa ? ' (' + l.moTa + ')' : ''}`).join('; ') : (kq.nhanXet || ''))
      : 'AI: không thấy lỗi' + (kq.nhanXet ? ' — ' + kq.nhanXet : '');
    const loaiAI = kq.coLoi && kq.loi[0] ? kq.loi[0].loai : null;
    for (const id of ids) {
      const rq = pool.request().input('id', sql.Int, id).input('kl', sql.NVarChar(600), ketLuan.slice(0, 600));
      let set = 'AIKetLuan = @kl';
      if (loaiAI) { rq.input('loai', sql.VarChar(20), loaiAI); set += ", LoaiLoi = CASE WHEN Nguon = 'nen' THEN @loai ELSE LoaiLoi END"; }
      if (!kq.coLoi && ch.ai.locBaoGia) set += ", DaXacNhan = 1, LaLoiThat = 0, GhiChuXuLy = N'AI: không thấy lỗi (tự lọc theo cấu hình)', ThoiGianXacNhan = SYSDATETIME()";
      await rq.query('UPDATE VaiLoi SET ' + set + ' WHERE Id = @id');
    }
    if (dong) { dong.aiKetLuan = ketLuan; dong.aiCoLoi = kq.coLoi; }
    return Object.assign({ ketLuan }, kq);
  } catch (e) { tt.aiThongKe.loi++; tt.aiLoiCuoi = e.message; if (dong) dong.aiKetLuan = 'AI lỗi: ' + e.message; throw e; }
  finally { tt.aiDangHoi--; }
}

/* AI định kỳ: mỗi `moiGiay` giây lấy ảnh mới nhất của từng camera hỏi AI — không chờ máy nghi. Tốn tiền hơn. */
function henAIDinhKy(ch) {
  if (henAI) { clearInterval(henAI); henAI = null; }
  if (!ch.ai.bat || ch.ai.cheDo !== 'dinhky') return;
  henAI = setInterval(async () => {
    if (!tt.phien || tt.aiDangHoi > 0) return;
    const c = cauHinh.cacheHienTai() || ch;
    if (!c.ai.bat || c.ai.cheDo !== 'dinhky') return;
    for (const cam of tt.cameras) {
      const snap = path.join(THU_MUC_ANH, `snap_${cam.id}.jpg`);
      if (!fs.existsSync(snap)) continue;
      try {
        tt.aiDangHoi++;
        const buf = fs.readFileSync(snap);
        const kq = await require('./kiemVaiAI').hoiAI(await getPool(), buf, { tenVai: tt.phien && tt.phien.tenVai, modelOverride: c.ai.model });
        tt.aiThongKe.hoi++;
        if (kq.coLoi && kq.loi.length && tt.phien) {
          const ten = `loi_${cam.id}_${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}_ai.jpg`;
          try {
            const veRa = await require('./pcccYolo').veKhung(buf, kq.loi.map(l => ({ loai: PT.TEN_LOAI[l.loai] || l.loai, conf: 0.9, hop: [l.x * 1000, l.y * 1000, (l.x + l.w) * 1000, (l.y + l.h) * 1000] })).map(d => d), `${cam.ten} · AI`);
            fs.writeFileSync(path.join(THU_MUC_ANH, ten), veRa); fs.writeFileSync(path.join(THU_MUC_ANH, 'goc_' + ten), buf);
          } catch (e) { fs.writeFileSync(path.join(THU_MUC_ANH, ten), buf); }
          await ghiPhatHien({ cameraId: cam.id, tenFile: ten,
            ds: kq.loi.map(l => ({ loai: l.loai, doTinCay: 0.9, hop: [l.x, l.y, l.w, l.h], nguon: 'ai', moTa: 'AI: ' + (l.moTa || ''), pHash: null })) });
          const dong = tt.loiMoi[0]; if (dong) { dong.aiKetLuan = 'AI: CÓ lỗi — ' + (kq.nhanXet || ''); dong.aiCoLoi = true; }
        }
      } catch (e) { tt.aiThongKe.loi++; tt.aiLoiCuoi = e.message; }
      finally { tt.aiDangHoi--; }
    }
  }, Math.max(5, ch.ai.moiGiay) * 1000);
  if (henAI.unref) henAI.unref();
}

function trangThai() {
  return {
    bat: tt.bat, sanSang: tt.sanSang, loi: tt.loi, yolo: tt.yolo, ghiChuModel: tt.ghiChuModel, phien: tt.phien,
    cameras: tt.cameras, loiMoi: tt.loiMoi.slice(0, 20),
    ai: Object.assign({}, tt.aiThongKe, { loiCuoi: tt.aiLoiCuoi, dangHoi: tt.aiDangHoi }), khoiDongLuc: tt.khoiDongLuc
  };
}
function lamTuoiCauHinh(ch) { if (worker) { try { worker.postMessage({ kieu: 'cauhinh', ch: thamSoWorker(ch) }); } catch (e) { /* bỏ qua */ } } henAIDinhKy(ch); }
async function lamTuoiCamera() {
  if (!worker || !tt.phien) return;
  try { const cams = await dsCamera(await getPool(), tt.phien.cameraIds); worker.postMessage({ kieu: 'camera', ds: cams }); } catch (e) { /* bỏ qua */ }
}
function hocLaiNen() { if (worker) { try { worker.postMessage({ kieu: 'datlai' }); } catch (e) { /* bỏ qua */ } } }

/* Tìm lỗi ĐÃ XÁC NHẬN giống lỗi này (mã băm ảnh gần nhau) — để người kiểm so với lần trước. */
async function timTuongTu(pool, loi, soLuong) {
  if (!loi || !loi.PHash) return [];
  const rq = pool.request().input('id', sql.Int, loi.Id);
  const rows = (await rq.query(`SELECT TOP 600 v.Id, v.PHash, v.LoaiLoi, v.LoaiXacNhan, v.LaLoiThat, v.MaCay, v.DuongDanAnh, v.MoTa, v.AIKetLuan,
      CONVERT(varchar(19), v.ThoiGian, 120) AS ThoiGian
    FROM VaiLoi v WHERE v.DaXacNhan = 1 AND v.PHash IS NOT NULL AND v.Id <> @id ORDER BY v.ThoiGian DESC`)).recordset;
  return rows.map(r => ({ ...r, khoangCach: PT.hamming(loi.PHash, r.PHash) }))
    .filter(r => r.khoangCach <= 20)
    .sort((a, b) => a.khoangCach - b.khoangCach)
    .slice(0, soLuong || 6);
}

/* Xuất bộ dữ liệu đã gán nhãn (YOLO format) để huấn luyện model riêng — "học dần" ở mức model. Trả số ảnh. */
async function xuatBoDuLieu(pool, res) {
  const archiver = require('archiver');
  const rows = (await pool.request().query("SELECT Id, LoaiLoi, LoaiXacNhan, Hop, DuongDanAnh, MaCay FROM VaiLoi WHERE DaXacNhan = 1 AND LaLoiThat = 1 AND DuongDanAnh IS NOT NULL ORDER BY Id")).recordset;
  const theoAnh = new Map();
  for (const r of rows) {
    let hop; try { hop = JSON.parse(r.Hop); } catch (e) { hop = null; }
    if (!Array.isArray(hop) || hop.length !== 4) continue;
    const goc = path.join(THU_MUC_ANH, 'goc_' + r.DuongDanAnh);
    const file = fs.existsSync(goc) ? goc : path.join(THU_MUC_ANH, r.DuongDanAnh);
    if (!fs.existsSync(file)) continue;
    const cls = PT.LOAI.indexOf(r.LoaiXacNhan || r.LoaiLoi);
    if (!theoAnh.has(r.DuongDanAnh)) theoAnh.set(r.DuongDanAnh, { file, nhan: [] });
    theoAnh.get(r.DuongDanAnh).nhan.push(`${cls < 0 ? PT.LOAI.length - 1 : cls} ${(hop[0] + hop[2] / 2).toFixed(6)} ${(hop[1] + hop[3] / 2).toFixed(6)} ${hop[2].toFixed(6)} ${hop[3].toFixed(6)}`);
  }
  const ngay = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="kiemvai_dataset_${ngay}.zip"`);
  const zip = archiver('zip', { zlib: { level: 6 } });
  zip.on('error', (e) => { try { res.end(); } catch (e2) { /* bỏ qua */ } });
  zip.pipe(res);
  zip.append(PT.LOAI.join('\n') + '\n', { name: 'classes.txt' });
  zip.append([
    'Bo du lieu loi vai da xac nhan (QLNoiBo v11.48) - dinh dang YOLO.',
    'images/<ten>.jpg  +  labels/<ten>.txt (class cx cy w h, ty le 0..1). classes.txt: ' + PT.LOAI.join(', '),
    'Huan luyen (may co Python + ultralytics):  yolo detect train data=data.yaml model=yolov8n.pt epochs=100 imgsz=640',
    'Xuat ONNX:  yolo export model=runs/detect/train/weights/best.pt format=onnx opset=12 imgsz=640',
    'Roi khai duong dan .onnx o Kho vai > Kiem vai > Cau hinh (modelOnnx). Ten lop phai co chu: hole/stain/thread/stripe de tu anh xa.',
    'data.yaml mau:  path: .  train: images  val: images  names: [' + PT.LOAI.map(l => "'" + l + "'").join(', ') + ']'
  ].join('\n') + '\n', { name: 'README.txt' });
  for (const [ten, v] of theoAnh) {
    const goc = ten.replace(/\.jpe?g$/i, '');
    zip.file(v.file, { name: 'images/' + goc + '.jpg' });
    zip.append(v.nhan.join('\n') + '\n', { name: 'labels/' + goc + '.txt' });
  }
  await zip.finalize();
  return theoAnh.size;
}

module.exports = { batDau, dung, trangThai, lamTuoiCauHinh, lamTuoiCamera, hocLaiNen, hoiAIChoLoi, timTuongTu, xuatBoDuLieu, coBang, dsCamera, CHUA_MIGRATION, THU_MUC_ANH, __tt: tt };
