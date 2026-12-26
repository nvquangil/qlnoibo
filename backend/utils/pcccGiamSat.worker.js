/* ================================================================================================
   pcccGiamSat.worker.js  (v10.90)  —  VÒNG GIÁM SÁT, CHẠY TRONG worker_threads

   Nguyen 13/12/2026 chốt phương án B: *"không phải chạy thêm dịch vụ nữa"* ⇒ không còn tiến trình
   Python. Nhưng suy luận YOLO 640×640 mất 100–300 ms/ảnh — để ở luồng chính là chat SSE, phiên Zalo,
   bảng lương đứng hình theo (ba thứ đó sống trong RAM của đúng tiến trình Node này).
   ⇒ Toàn bộ vòng lặp nằm ở LUỒNG PHỤ. `pm2 ls` vẫn đúng MỘT dòng.

   LUỒNG PHỤ LÀM:  lấy ảnh HTTP → suy luận → lọc vùng loại trừ → đếm khung liên tiếp → cooldown →
                   vẽ khung đỏ → ghi file ảnh → báo về luồng chính
   LUỒNG CHÍNH LÀM: đọc CSDL (danh sách camera), ghi CanhBaoChay, bắn 4 kênh cảnh báo

   🔴 LUỒNG PHỤ KHÔNG ĐỤNG SQL. Danh sách camera do luồng chính đẩy sang mỗi 5 phút. Nhờ vậy bỏ
   được hẳn pyodbc + ODBC Driver — đúng cái đã làm anh vấp hôm 11/12.

   Tin nhắn nhận:  { kieu:'camera', ds:[…] } · { kieu:'maugia', ds:[{id,hash}], nguong, bat } (v11.54) · { kieu:'im', cameraId, theoId, den } (v11.60) · { kieu:'dung' }
   Tin nhắn gửi:   { kieu:'sansang'|'loi'|'canhbao'|'tulocdem'|'trangthai'|'nhatky', … }

   v11.54 (Nguyen 24/12: "nhớ báo giả chỉ theo hình ảnh, ko theo chỗ"): mỗi cảnh báo ghi thêm ảnh GỐC (goc_*.jpg, chưa vẽ khung),
   băm VÙNG phát hiện trên ảnh gốc (pcccHocGia.hashVung) và so với danh sách mẫu báo giả luồng chính đẩy sang. Khớp ⇒ VẪN báo về
   luồng chính (để ghi lịch sử) kèm tuLocTheoId — luồng chính chỉ HẠ CẤP (không gọi/Telegram/Zalo). Không xét camera, không xét chỗ.
   ================================================================================================ */
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs');
const path = require('path');
const yolo = require('./pcccYolo');
const anhCam = require('./pcccAnhCamera');
/* v11.54: nhớ báo giả theo hình. Thiếu file ⇒ chạy như cũ (không băm, không lọc) — §0.1-4. */
let hocGia = null;
try { hocGia = require('./pcccHocGia'); } catch (e) { hocGia = null; }
let mauGia = [];            // [{ id, hash, cameraId }] — luồng chính đẩy sang cùng nhịp với danh sách camera
let NGUONG_KHAC = 10;       // số bit khác tối đa / 64 để coi là "giống"
let hocBat = true;
let imTheo = new Map();     // v11.60: cameraId -> { theoId, den } — mẫu này luồng chính đã ghi một dòng trong cửa sổ gom ⇒ chỉ đếm tới `den`

const C = workerData || {};
const THU_MUC_ANH = C.thuMucAnh;
const FPS = Number(C.fps) || 2.5;
const LIEN_TIEP = Number(C.lienTiep) || 4;
const COOLDOWN_MS = (Number(C.cooldown) || 60) * 1000;
const SNAPSHOT_MS = (Number(C.snapshotGiay) || 30) * 1000;
const IMGSZ = Number(C.imgsz) || 640;

let cameras = new Map();      // id -> { cam, lienTiep:{FIRE,SMOKE}, coolTo, tt }
let dangChay = false, dungLai = false;

const bao = (o) => { try { parentPort.postMessage(o); } catch (e) { /* luồng chính đã đóng */ } };
const nhatKy = (m) => bao({ kieu: 'nhatky', m });

/* Vùng loại trừ: hộp theo TỶ LỆ 0..1, so bằng TÂM của hộp phát hiện — y hệt bản Python cũ, để hai
   bản cho cùng kết quả nếu sau này quay lại phương án A. */
/* v11.61: z[4] (tuỳ chọn) = lớp bị bỏ ('SMOKE' | 'FIRE'). Vùng có lớp chỉ bỏ phát hiện CÙNG lớp — "chỉ KHÓI" thì LỬA thật trong vùng vẫn báo.
   Không lớp = bỏ mọi phát hiện như trước. */
function trongVungLoaiTru(hop, zones, W, H, loai) {
  if (!zones || !zones.length) return false;
  const cx = ((hop[0] + hop[2]) / 2) / W;
  const cy = ((hop[1] + hop[3]) / 2) / H;
  return zones.some(z => (!z[4] || z[4] === loai) && cx >= z[0] && cx <= z[2] && cy >= z[1] && cy <= z[3]);
}

function ghiAtomic(duongDan, buf) {
  const tmp = duongDan + '.tmp';
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, duongDan);
}

const dauThoiGian = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

async function xetMotCamera(muc) {
  const cam = muc.cam;
  const r = await anhCam.layAnh(cam, { congHttp: C.congHttp, msHetGio: C.msAnh });
  if (!r.ok) {
    muc.tt.ketNoi = false; muc.tt.loi = r.thongBao;
    return;
  }
  muc.tt.ketNoi = true; muc.tt.loi = null;

  /* Ảnh để người dùng vẽ vùng loại trừ — dùng LẠI chính ảnh vừa lấy, không gọi camera lần nữa. */
  const bayGio = Date.now();
  if (bayGio - (muc.snapLuc || 0) >= SNAPSHOT_MS) {
    muc.snapLuc = bayGio;
    try { ghiAtomic(path.join(THU_MUC_ANH, `snap_${cam.Id}.jpg`), r.buf); } catch (e) { /* đĩa đầy? */ }
  }

  let ds;
  try {
    ds = await yolo.suyLuan(r.buf, {
      imgsz: IMGSZ, nguong: Number(cam.NguongTinCay) || 0.65,
      lopFire: C.lopFire, lopSmoke: C.lopSmoke
    });
  } catch (e) { muc.tt.loi = 'suy luận: ' + e.message; return; }

  muc.tt.khungDaXet++;
  muc.tt.lanCuoi = new Date().toISOString().slice(0, 19);

  const sharp = require('sharp');
  const mt = await sharp(r.buf, { failOn: 'none' }).metadata();
  const giuLai = ds.filter(d => !trongVungLoaiTru(d.hop, cam.IgnoreZones, mt.width || 1, mt.height || 1, d.loai));

  const co = { FIRE: giuLai.filter(d => d.loai === 'FIRE'), SMOKE: giuLai.filter(d => d.loai === 'SMOKE') };
  for (const loai of ['FIRE', 'SMOKE']) muc.lienTiep[loai] = co[loai].length ? muc.lienTiep[loai] + 1 : 0;

  const loaiBao = ['FIRE', 'SMOKE'].find(l => muc.lienTiep[l] >= LIEN_TIEP);
  if (!loaiBao || bayGio < (muc.coolTo || 0)) return;

  const totNhat = co[loaiBao].reduce((a, b) => (b.conf > a.conf ? b : a));
  const ten = `alert_${cam.Id}_${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}.jpg`;
  /* v11.54: ảnh GỐC (chưa vẽ khung — AI xem ảnh này; sau này huấn luyện lại cũng từ đây) + băm VÙNG phát hiện trên ảnh gốc
     + so với mẫu báo giả. Băm trên r.buf (gốc), KHÔNG băm ảnh đã vẽ khung đỏ (khung và chữ làm hỏng mã băm). */
  const W = mt.width || 1, H = mt.height || 1;
  let tenGoc = null, hash = null, khop = null;
  if (hocGia) {
    try {
      hash = await hocGia.hashVung(r.buf, totNhat.hop);
      if (hocBat) khop = hocGia.soKhop(hash, mauGia, NGUONG_KHAC);
    } catch (e) { nhatKy('băm ảnh hỏng: ' + e.message); }
  }
  /* v11.60 (Nguyen 26/12: "một điểm này đã báo cháy giả rất nhiều lần nhưng vẫn cảnh báo"): mẫu này luồng chính đã ghi MỘT dòng trong cửa sổ
     gom (tin 'im') ⇒ chỉ ĐẾM (tin 'tulocdem') — không ghi ảnh, không đẻ dòng, không toast. Vẫn đặt cooldown để vòng lặp không quay điên. */
  const im = khop ? imTheo.get(cam.Id) : null;
  if (im && im.theoId === khop.id && bayGio < im.den) {
    muc.coolTo = bayGio + COOLDOWN_MS; muc.lienTiep = { FIRE: 0, SMOKE: 0 }; muc.tt.coolTo = muc.coolTo;
    muc.tt.tuLoc = (muc.tt.tuLoc || 0) + 1;
    bao({ kieu: 'tulocdem', cameraId: cam.Id, theoId: khop.id, loai: loaiBao, doTinCay: Math.round(totNhat.conf * 1e4) / 1e4 });
    return;
  }
  if (hocGia) {
    try { tenGoc = hocGia.tenGoc(ten); ghiAtomic(path.join(THU_MUC_ANH, tenGoc), r.buf); } catch (e) { tenGoc = null; nhatKy('ghi ảnh gốc hỏng: ' + e.message); }
  }
  try {
    const veRa = await yolo.veKhung(r.buf, giuLai, `${cam.TenCamera}${cam.KhuVuc ? ' · ' + cam.KhuVuc : ''} · ${dauThoiGian()}`);
    ghiAtomic(path.join(THU_MUC_ANH, ten), veRa);
  } catch (e) { nhatKy('vẽ/ghi ảnh hỏng: ' + e.message); }

  muc.coolTo = bayGio + COOLDOWN_MS;
  muc.lienTiep = { FIRE: 0, SMOKE: 0 };
  muc.tt.coolTo = muc.coolTo;
  if (khop) muc.tt.tuLoc = (muc.tt.tuLoc || 0) + 1;
  bao({ kieu: 'canhbao', cameraId: cam.Id, loai: loaiBao, doTinCay: Math.round(totNhat.conf * 1e4) / 1e4, tenFile: ten,
    anhGoc: tenGoc, hash, hop: hocGia ? hocGia.hopTyLe(totNhat.hop, W, H) : null, tuLocTheoId: khop ? khop.id : null, khacBit: khop ? khop.khac : null });
}

async function vongLap() {
  const chuKy = Math.max(1000 / FPS, 100);
  while (!dungLai) {
    const t0 = Date.now();
    /* Tuần tự từng camera: một model dùng chung, CPU cũng chỉ chạy được một phép một lúc. Chạy song
       song chỉ làm tranh lõi với SQL/Node chứ không nhanh hơn. */
    for (const muc of [...cameras.values()]) {
      if (dungLai) break;
      try { await xetMotCamera(muc); }
      catch (e) { muc.tt.loi = e.message; }
    }
    bao({ kieu: 'trangthai', cameras: [...cameras.values()].map(m => ({ id: m.cam.Id, ten: m.cam.TenCamera, ...m.tt })) });
    const con = chuKy * Math.max(cameras.size, 1) - (Date.now() - t0);
    if (con > 0) await new Promise(r => setTimeout(r, con));
    else if (cameras.size) await new Promise(r => setTimeout(r, 50));
    else await new Promise(r => setTimeout(r, 1000));
  }
}

function datCamera(ds) {
  const moi = new Map();
  for (const c of (ds || [])) {
    const cu = cameras.get(c.Id);
    moi.set(c.Id, cu
      ? Object.assign(cu, { cam: c })                 // giữ nguyên cooldown + đếm liên tiếp
      : { cam: c, lienTiep: { FIRE: 0, SMOKE: 0 }, coolTo: 0, snapLuc: 0,
          tt: { ketNoi: false, khungDaXet: 0, lanCuoi: null, loi: null, coolTo: 0 } });
  }
  cameras = moi;
}

parentPort.on('message', async (m) => {
  if (!m) return;
  if (m.kieu === 'camera') { datCamera(m.ds); return; }
  if (m.kieu === 'maugia') { mauGia = Array.isArray(m.ds) ? m.ds : []; NGUONG_KHAC = Number.isFinite(Number(m.nguong)) ? Number(m.nguong) : 10; hocBat = m.bat !== false; return; }   // v11.54
  if (m.kieu === 'im') { if (Number(m.den) > Date.now()) imTheo.set(m.cameraId, { theoId: m.theoId, den: Number(m.den) }); else imTheo.delete(m.cameraId); return; }   // v11.60
  if (m.kieu === 'dung') { dungLai = true; return; }
});

(async () => {
  try {
    const r = await yolo.napModel(C.model, C.tenLopLui);
    bao({ kieu: 'sansang', tenLop: r.tenLop, model: path.basename(C.model) });
  } catch (e) {
    bao({ kieu: 'loi', thongBao: e.message });
    return;   // luồng chính sẽ thử lại sau 30 giây
  }
  dangChay = true;
  await vongLap();
})();
