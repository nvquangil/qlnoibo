/* ================================================================================================
   kiemVai.worker.js  (v11.48)  —  VÒNG SOI VẢI, CHẠY TRONG worker_threads (cùng khuôn pcccGiamSat.worker.js)

   LUỒNG PHỤ LÀM:  lấy ảnh HTTP/ISAPI từng camera → thu nhỏ xám → mô hình nền (kiemVaiPhanTich) → khối bất thường
                   → đoán loại (rút sợi / sọc / bẩn) → [YOLO lỗi vải nếu có model .onnx] → vẽ khung, ghi ảnh → báo luồng chính
   LUỒNG CHÍNH LÀM: phiên kiểm, CSDL (VaiLoi), hỏi AI, màn hình. 🔴 LUỒNG PHỤ KHÔNG ĐỤNG SQL.

   Tin nhận:  { kieu:'camera', ds } · { kieu:'cauhinh', ch } · { kieu:'datlai' } (học lại nền) · { kieu:'dung' }
   Tin gửi:   { kieu:'sansang'|'loi'|'phathien'|'trangthai'|'nhatky', … }

   Mỗi camera một mô hình nền riêng (vải khác, góc đèn khác). Bắt đầu phiên = học lại từ đầu.
   ================================================================================================ */
'use strict';
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs');
const path = require('path');
const PT = require('./kiemVaiPhanTich');
const anhCam = require('./pcccAnhCamera');

let C = Object.assign({}, workerData.cauHinh || {});
const THU_MUC_ANH = workerData.thuMucAnh;
let cameras = new Map();      // id -> { cam, moHinh, lienTiep, coolTo, snapLuc, tt }
let dungLai = false;
let yolo = null, coYolo = false;

const bao = (o) => { try { parentPort.postMessage(o); } catch (e) { /* luồng chính đã đóng */ } };
const nhatKy = (m) => bao({ kieu: 'nhatky', m });

function ghiAtomic(duongDan, buf) { const tmp = duongDan + '.tmp'; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, duongDan); }
const dauThoiGian = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/* Tên lớp của model YOLO lỗi vải (tuỳ nguồn huấn luyện) ⇒ loại của dự án. Không khớp ⇒ KHAC (vẫn báo). */
const MAP_LOP = [
  [/hole|\blo\b|rach|tear|cut|torn/i, 'LO'],
  [/stain|oil|dirt|spot|dot|\bban\b|mark|soil|grease/i, 'BAN'],
  [/thread|yarn|line|rut|broken|float|snag|needle|knot|slub|loose/i, 'RUT_SOI'],
  [/stripe|streak|\bbar\b|soc|band|shade|crease|fold/i, 'SOC']
];
function loaiTuTen(ten) { const s = String(ten || ''); for (const [re, l] of MAP_LOP) if (re.test(s)) return l; return 'KHAC'; }

/* Vùng loại trừ (IgnoreZones của camera, tỷ lệ 0..1) — y hệt PCCC: so bằng TÂM hộp. */
function trongVungLoaiTru(hop, zones, W, H) {
  if (!zones || !zones.length) return false;
  const cx = ((hop[0] + hop[2]) / 2) / W, cy = ((hop[1] + hop[3]) / 2) / H;
  return zones.some(z => cx >= z[0] && cx <= z[2] && cy >= z[1] && cy <= z[3]);
}

function moHinhMoi() {
  return PT.taoMoHinh({ cot: C.luoiCot, hang: C.luoiHang, alpha: C.alpha, khungHoc: C.khungHoc, nguongZ: C.nguongZ });
}

async function xetMotCamera(muc) {
  const cam = muc.cam;
  const r = await anhCam.layAnh(cam, { congHttp: C.congHttp, msHetGio: C.msAnh });
  if (!r.ok) { muc.tt.ketNoi = false; muc.tt.loi = r.thongBao; return; }
  muc.tt.ketNoi = true; muc.tt.loi = null;

  const bayGio = Date.now();
  if (bayGio - (muc.snapLuc || 0) >= (Number(C.snapshotGiay) || 3) * 1000) {
    muc.snapLuc = bayGio;
    try { ghiAtomic(path.join(THU_MUC_ANH, `snap_${cam.Id}.jpg`), r.buf); } catch (e) { /* đĩa đầy? */ }
  }

  let nho;
  try { nho = await PT.thuNho(r.buf, C.rongXuLy); }
  catch (e) { muc.tt.loi = 'ảnh hỏng: ' + e.message; return; }
  muc.tt.khungDaXet++;
  muc.tt.lanCuoi = new Date().toISOString().slice(0, 19);

  const kq = muc.moHinh.capNhat(nho);
  muc.tt.hocXong = kq.hocXong;
  muc.tt.soKhungHoc = Math.min(kq.soKhung, C.khungHoc);
  muc.tt.tyLeBatThuong = Math.round((kq.tyLe || 0) * 1000) / 10;
  muc.tt.ghiChu = kq.boQua ? 'khung đổi hẳn (vải dừng / hết cây / bị che?) — bỏ qua, không học'
    : (kq.hocXong ? '' : `đang học nền vải ${kq.soKhung}/${C.khungHoc}`);
  if (kq.boQua) return;

  let phatHien = [];
  if (kq.hocXong && kq.oBatThuong.length) {
    for (const b of PT.gomKhoi(kq.oBatThuong, C.luoiCot, C.luoiHang)) {
      const pl = PT.phanLoai(b, C.huongVai, C.nguongZ);
      if (pl.doTinCay < (Number(cam.NguongTinCay) || 0.5)) continue;
      phatHien.push({
        loai: pl.loai, conf: pl.doTinCay, nguon: 'nen', moTa: pl.moTa,
        hop: PT.hopPixel(b, C.luoiCot, C.luoiHang, nho.W, nho.H),
        hopNho: PT.hopPixel(b, C.luoiCot, C.luoiHang, nho.w, nho.h)
      });
    }
  }
  if (coYolo) {
    try {
      const ds = await yolo.suyLuan(r.buf, { imgsz: C.imgsz || 640, nguong: Number(cam.NguongTinCay) || 0.5, moiLop: true });
      const tl = nho.w / nho.W;
      for (const d of ds) phatHien.push({ loai: loaiTuTen(d.tenLop), conf: d.conf, nguon: 'yolo', moTa: 'YOLO: ' + d.tenLop,
        hop: d.hop, hopNho: d.hop.map(v => Math.round(v * tl)) });
    } catch (e) { muc.tt.loi = 'YOLO: ' + e.message; }
  }
  phatHien = phatHien.filter(d => !trongVungLoaiTru(d.hop, cam.IgnoreZones, nho.W, nho.H));

  muc.lienTiep = phatHien.length ? muc.lienTiep + 1 : 0;
  if (!phatHien.length || muc.lienTiep < (Number(C.lienTiep) || 1) || bayGio < (muc.coolTo || 0)) return;

  phatHien.sort((a, b) => b.conf - a.conf);
  const chon = phatHien.slice(0, 5);
  const ten = `loi_${cam.Id}_${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}_${Math.floor(Math.random() * 1000)}.jpg`;
  try {
    const veRa = await require('./pcccYolo').veKhung(r.buf,
      chon.map(d => ({ loai: PT.TEN_LOAI[d.loai] || d.loai, conf: d.conf, hop: d.hop })),
      `${cam.TenCamera}${cam.KhuVuc ? ' · ' + cam.KhuVuc : ''} · ${dauThoiGian()}`);
    ghiAtomic(path.join(THU_MUC_ANH, ten), veRa);
    ghiAtomic(path.join(THU_MUC_ANH, 'goc_' + ten), r.buf);   // ảnh gốc không khung: cho AI xem + xuất bộ dữ liệu
  } catch (e) { nhatKy('vẽ/ghi ảnh hỏng: ' + e.message); }

  muc.coolTo = bayGio + (Number(C.imGiay) || 2) * 1000;
  muc.lienTiep = 0;
  muc.tt.soLoi++;
  bao({
    kieu: 'phathien', cameraId: cam.Id, tenFile: ten,
    ds: chon.map(d => ({ loai: d.loai, doTinCay: Math.round(d.conf * 1e4) / 1e4, hop: PT.hopTyLe(d.hop, nho.W, nho.H),
      nguon: d.nguon, moTa: d.moTa, pHash: PT.aHash(nho, d.hopNho) }))
  });
}

async function vongLap() {
  while (!dungLai) {
    const chuKy = Math.max(1000 / (Number(C.fps) || 1), 100);
    const t0 = Date.now();
    for (const muc of [...cameras.values()]) {
      if (dungLai) break;
      try { await xetMotCamera(muc); } catch (e) { muc.tt.loi = e.message; }
    }
    bao({ kieu: 'trangthai', cameras: [...cameras.values()].map(m => ({ id: m.cam.Id, ten: m.cam.TenCamera, ...m.tt })) });
    const con = chuKy * Math.max(cameras.size, 1) - (Date.now() - t0);
    if (con > 0) await new Promise(r => setTimeout(r, con));
    else await new Promise(r => setTimeout(r, cameras.size ? 50 : 1000));
  }
}

function datCamera(ds) {
  const moi = new Map();
  for (const c of (ds || [])) {
    const cu = cameras.get(c.Id);
    moi.set(c.Id, cu ? Object.assign(cu, { cam: c })
      : { cam: c, moHinh: moHinhMoi(), lienTiep: 0, coolTo: 0, snapLuc: 0,
          tt: { ketNoi: false, khungDaXet: 0, soLoi: 0, lanCuoi: null, loi: null, hocXong: false, soKhungHoc: 0, tyLeBatThuong: 0, ghiChu: '' } });
  }
  cameras = moi;
}

async function napYolo() {
  coYolo = false;
  const m = String(C.modelOnnx || '').trim();
  if (!m) return { ghiChu: 'chỉ phát hiện bất thường trên nền (chưa khai model YOLO lỗi vải)' };
  const duong = path.isAbsolute(m) ? m : path.join(__dirname, '..', '..', m);
  if (!fs.existsSync(duong)) return { ghiChu: 'không thấy model ' + duong + ' — chỉ dùng phát hiện trên nền' };
  try {
    yolo = require('./pcccYolo');
    const t = yolo.thieuGi();
    if (t) return { ghiChu: t + ' — chỉ dùng phát hiện trên nền' };
    const r = await yolo.napModel(duong, []);
    coYolo = true;
    return { ghiChu: 'YOLO ' + path.basename(duong) + ' · lớp: ' + r.tenLop.join(', ') };
  } catch (e) { return { ghiChu: 'YOLO không nạp được: ' + e.message + ' — chỉ dùng phát hiện trên nền' }; }
}

parentPort.on('message', async (m) => {
  if (!m) return;
  if (m.kieu === 'camera') { datCamera(m.ds); return; }
  if (m.kieu === 'cauhinh') {
    const luoiDoi = m.ch && (m.ch.luoiCot !== C.luoiCot || m.ch.luoiHang !== C.luoiHang || m.ch.khungHoc !== C.khungHoc || m.ch.nguongZ !== C.nguongZ || m.ch.alpha !== C.alpha);
    C = Object.assign({}, C, m.ch || {});
    if (luoiDoi) for (const muc of cameras.values()) muc.moHinh = moHinhMoi();
    return;
  }
  if (m.kieu === 'datlai') { for (const muc of cameras.values()) { muc.moHinh = moHinhMoi(); muc.lienTiep = 0; } nhatKy('học lại nền vải'); return; }
  if (m.kieu === 'dung') { dungLai = true; return; }
});

(async () => {
  const y = await napYolo();
  datCamera(workerData.cameras || []);
  bao({ kieu: 'sansang', yolo: coYolo, ghiChu: y.ghiChu });
  await vongLap();
})();
