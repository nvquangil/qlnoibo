/* ================================================================================================
   pcccYolo.js  (v10.90)  —  SUY LUẬN YOLO BẰNG ONNX RUNTIME, THUẦN NODE

   Thay cho `ultralytics` bên Python. Ba việc ultralytics làm hộ mà nay phải tự viết:
     1. letterbox  — co ảnh về 640×640 GIỮ TỶ LỆ, chèn xám hai bên, nhớ hệ số để trả toạ độ về ảnh gốc
     2. tiền xử lý — RGB, chia 255, xếp NCHW float32
     3. hậu xử lý  — đọc đầu ra [1, 4+nc, 8400], lọc ngưỡng, NMS

   🔴 `onnxruntime-node` NẠP LƯỜI (khuôn `web-push` / `zca-js`): chưa `npm install` thì module này
   KHÔNG làm sập server — nó trả lý do, màn PCCC hiện "chưa cài onnxruntime-node", mọi phân hệ khác
   chạy bình thường (CLAUDE.md §0.1-4).

   🔴 File này được `require` TRONG LUỒNG PHỤ (worker_threads), không phải luồng chính. Suy luận YOLO
   640×640 trên CPU mất 100–300 ms; chạy ở luồng chính là chat/Zalo/lương đứng hình theo (chatBus và
   phiên Zalo sống trong RAM đúng tiến trình đó).

   MODEL: định dạng **.onnx** (phương án B), không phải .pt. Xuất từ .pt bằng một lệnh:
       yolo export model=fire_smoke.pt format=onnx opset=12 imgsz=640
   ================================================================================================ */
let ort = null, lyDoThieu = null;

function napOrt() {
  if (ort || lyDoThieu) return ort;
  try { ort = require('onnxruntime-node'); }
  catch (e) {
    lyDoThieu = 'Chưa cài onnxruntime-node. Chạy: cd backend && npm install onnxruntime-node';
    console.warn('[pccc] ' + lyDoThieu);
  }
  return ort;
}
function thieuGi() { napOrt(); return lyDoThieu; }

/* ------------------------------------------------------------------ phiên model */
let phien = null, tenLop = [], duongModel = '';
/* v11.55: kích thước ĐẦU VÀO CỐ ĐỊNH của model (nếu model khai số, không khai ký hiệu). Model lỗi vải công khai
   bola23/visioninspect-fabric-defects xuất với input [1,3,512,640] (chữ nhật) — ép 640×640 là onnxruntime từ chối. */
let kichVao = null;   // { w, h } hoặc null = theo imgsz (vuông) như trước

/* THUẦN: đọc [1,3,H,W] từ metadata đầu vào (onnxruntime-common đặt `shape`, bản cũ `dimensions`). Ký hiệu (chuỗi) / thiếu ⇒ null. */
function docKichVao(meta) {
  const dims = meta && (meta.shape || meta.dimensions);
  if (!Array.isArray(dims) || dims.length !== 4) return null;
  const h = Number(dims[2]), w = Number(dims[3]);
  if (!Number.isInteger(h) || !Number.isInteger(w) || h < 32 || w < 32) return null;
  return { w, h };
}
/* THUẦN: letterbox ảnh W×H vào khung kichW×kichH (có thể chữ nhật) — hệ số co + lề để trả toạ độ về ảnh gốc. */
function tinhLetterbox(W, H, kichW, kichH) {
  const ty = Math.min(kichW / W, kichH / H);
  const nw = Math.round(W * ty), nh = Math.round(H * ty);
  const dx = Math.floor((kichW - nw) / 2), dy = Math.floor((kichH - nh) / 2);
  return { ty, nw, nh, dx, dy };
}

/* Tên lớp: ONNX do ultralytics xuất có nhúng metadata `names`. Đọc được thì dùng; không đọc được
   thì lùi về danh sách khai trong .env (PCCC_FIRE_CLASSES/PCCC_SMOKE_CLASSES theo THỨ TỰ chỉ số). */
function docTenLop(meta, soLop) {
  try {
    const raw = meta && (meta.names || meta.Names);
    if (raw) {
      const o = typeof raw === 'string' ? JSON.parse(raw.replace(/'/g, '"')) : raw;
      const ds = [];
      for (let i = 0; i < soLop; i++) ds.push(String(o[i] != null ? o[i] : o[String(i)] || ('lop' + i)));
      return ds;
    }
  } catch (e) { /* metadata lạ ⇒ dùng đường lùi */ }
  return null;
}

async function napModel(duongDan, tenLopLui) {
  if (!napOrt()) throw new Error(lyDoThieu);
  const s = await ort.InferenceSession.create(duongDan, {
    executionProviders: ['cpu'],
    graphOptimizationLevel: 'all',
    /* Một luồng cho mỗi phép + một luồng giữa các phép: máy chủ còn phải chạy SQL + Node, không
       được để ONNX ăn hết lõi (mặc định nó lấy HẾT). */
    intraOpNumThreads: Math.max(1, Math.min(2, require('os').cpus().length - 1)),
    interOpNumThreads: 1
  });
  phien = s; duongModel = duongDan;
  const ra = s.outputMetadata && s.outputMetadata[0];
  const raDims = ra && (ra.shape || ra.dimensions);   // v11.55: onnxruntime-common gọi là `shape`; giữ `dimensions` cho bản cũ
  const soLop = (Array.isArray(raDims) && raDims.length === 3) ? (Number(raDims[1]) - 4) : 0;
  tenLop = docTenLop(s.metadata || {}, soLop > 0 ? soLop : 2) || (tenLopLui || ['fire', 'smoke']);
  kichVao = docKichVao(s.inputMetadata && s.inputMetadata[0]);
  return { tenLop, duongModel, soLop, kichVao };
}

function daNap() { return !!phien; }

/* ------------------------------------------------------------------ letterbox + tiền xử lý */
/* `sharp` đã có sẵn trong package.json. Trả { data(Float32Array NCHW), ty, dx, dy } — ty/dx/dy để
   đưa toạ độ hộp về ẢNH GỐC. Sai ba số này là khung đỏ vẽ lệch chỗ, và vùng loại trừ hết tác dụng. */
/* v11.55: kichCao (tuỳ chọn) — khung chữ nhật kich×kichCao khi model khai đầu vào cố định; bỏ trống = vuông như trước. */
async function tienXuLy(buf, kich, kichCao) {
  const kichW = kich, kichH = kichCao || kich;
  const sharp = require('sharp');
  const g = sharp(buf, { failOn: 'none' });
  const mt = await g.metadata();
  const W = mt.width || 0, H = mt.height || 0;
  if (!W || !H) throw new Error('Ảnh không đọc được kích thước.');
  const { ty, nw, nh, dx, dy } = tinhLetterbox(W, H, kichW, kichH);
  const { data } = await sharp(buf, { failOn: 'none' })
    .resize(nw, nh, { fit: 'fill', kernel: 'linear' })
    .extend({ top: dy, bottom: kichH - nh - dy, left: dx, right: kichW - nw - dx, background: { r: 114, g: 114, b: 114 } })
    .removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  /* HWC(RGB, 0..255) -> NCHW(float 0..1) */
  const n = kichW * kichH;
  const f = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    f[i] = data[i * 3] / 255;
    f[n + i] = data[i * 3 + 1] / 255;
    f[2 * n + i] = data[i * 3 + 2] / 255;
  }
  return { data: f, ty, dx, dy, W, H, kichW, kichH };
}

/* ------------------------------------------------------------------ hậu xử lý */
function iou(a, b) {
  const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[2], b[2]), y2 = Math.min(a[3], b[3]);
  const g = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const dt = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - g;
  return dt > 0 ? g / dt : 0;
}

function nms(ds, nguongIou) {
  const ra = [];
  const con = ds.slice().sort((p, q) => q.conf - p.conf);
  while (con.length) {
    const t = con.shift();
    ra.push(t);
    for (let i = con.length - 1; i >= 0; i--) {
      if (con[i].lop === t.lop && iou(t.hop, con[i].hop) > nguongIou) con.splice(i, 1);
    }
  }
  return ra;
}

/* Đầu ra YOLOv8/YOLO11: [1, 4+nc, N] — 4 dòng đầu là cx,cy,w,h (theo thang 640), còn lại là điểm
   từng lớp. (Một số bản xuất ra [1, N, 4+nc]; tự nhận dạng bằng chiều nào nhỏ hơn.) */
function hauXuLy(out, dims, nguong, bd, nguongIou) {
  const ds = [];
  let C, N, lay;
  if (dims.length === 3 && dims[1] < dims[2]) { C = dims[1]; N = dims[2]; lay = (c, i) => out[c * N + i]; }
  else if (dims.length === 3) { N = dims[1]; C = dims[2]; lay = (c, i) => out[i * C + c]; }
  else return ds;
  const nc = C - 4;
  if (nc < 1) return ds;
  for (let i = 0; i < N; i++) {
    let best = -1, bestConf = 0;
    for (let c = 0; c < nc; c++) { const v = lay(4 + c, i); if (v > bestConf) { bestConf = v; best = c; } }
    if (best < 0 || bestConf < nguong) continue;
    const cx = lay(0, i), cy = lay(1, i), w = lay(2, i), h = lay(3, i);
    /* về toạ độ ẢNH GỐC: bỏ phần đệm xám rồi chia hệ số co */
    const x1 = (cx - w / 2 - bd.dx) / bd.ty, y1 = (cy - h / 2 - bd.dy) / bd.ty;
    const x2 = (cx + w / 2 - bd.dx) / bd.ty, y2 = (cy + h / 2 - bd.dy) / bd.ty;
    ds.push({
      lop: best, conf: bestConf,
      hop: [Math.max(0, x1), Math.max(0, y1), Math.min(bd.W, x2), Math.min(bd.H, y2)]
    });
  }
  return nms(ds, nguongIou == null ? 0.45 : nguongIou);
}

/* ------------------------------------------------------------------ chạy một ảnh */
/* Trả [{ loai:'FIRE'|'SMOKE', conf, hop:[x1,y1,x2,y2] }] — toạ độ PIXEL của ảnh gốc. */
async function suyLuan(buf, opt) {
  if (!phien) throw new Error('Model chưa nạp.');
  const o = opt || {};
  /* v11.55: model khai đầu vào cố định (vd 512×640) thì theo model; không thì vuông imgsz như trước. */
  const kichW = kichVao ? kichVao.w : (o.imgsz || 640), kichH = kichVao ? kichVao.h : (o.imgsz || 640);
  const bd = await tienXuLy(buf, kichW, kichH);
  const t = new ort.Tensor('float32', bd.data, [1, 3, kichH, kichW]);
  const kq = await phien.run({ [phien.inputNames[0]]: t });
  const ra = kq[phien.outputNames[0]];
  const tho = hauXuLy(ra.data, ra.dims, o.nguong == null ? 0.65 : o.nguong, bd, o.nguongIou);
  const dsFire = o.lopFire || ['fire', 'flame', 'lua'];
  const dsSmoke = o.lopSmoke || ['smoke', 'khoi'];
  const loaiCua = (i) => {
    /* v11.48: o.moiLop = trả MỌI lớp theo tên (kiemVai.worker tự ánh xạ sang loại lỗi vải); PCCC không truyền ⇒ như cũ. */
    if (o.moiLop) return String(tenLop[i] || ('lop' + i)).toUpperCase();
    const t2 = String(tenLop[i] || '').toLowerCase();
    if (dsFire.includes(t2)) return 'FIRE';
    if (dsSmoke.includes(t2)) return 'SMOKE';
    return null;
  };
  return tho.map(d => ({ loai: loaiCua(d.lop), conf: d.conf, hop: d.hop, tenLop: tenLop[d.lop] || '' }))
    .filter(d => d.loai);
}

/* Vẽ khung đỏ + nhãn + dấu thời gian, trả Buffer JPEG. Dùng SVG chồng lên — `sharp` làm được, không
   cần canvas/pureimage. */
async function veKhung(buf, ds, ghiChu) {
  const sharp = require('sharp');
  const mt = await sharp(buf, { failOn: 'none' }).metadata();
  const W = mt.width || 640, H = mt.height || 480;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const co = Math.max(14, Math.round(W / 40));
  const hop = ds.map(d => {
    const [x1, y1, x2, y2] = d.hop.map(Math.round);
    const mau = d.loai === 'FIRE' ? '#ff1744' : '#ff9100';
    const nhan = `${d.loai} ${Math.round(d.conf * 100)}%`;
    return `<rect x="${x1}" y="${y1}" width="${Math.max(1, x2 - x1)}" height="${Math.max(1, y2 - y1)}" fill="none" stroke="${mau}" stroke-width="${Math.max(2, Math.round(W / 300))}"/>`
      + `<rect x="${x1}" y="${Math.max(0, y1 - co - 6)}" width="${nhan.length * co * 0.62 + 10}" height="${co + 6}" fill="${mau}"/>`
      + `<text x="${x1 + 5}" y="${Math.max(co, y1 - 6)}" font-family="sans-serif" font-size="${co}" font-weight="bold" fill="#fff">${esc(nhan)}</text>`;
  }).join('');
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${hop}`
    + `<rect x="0" y="${H - co - 10}" width="${W}" height="${co + 10}" fill="rgba(0,0,0,.55)"/>`
    + `<text x="8" y="${H - 8}" font-family="sans-serif" font-size="${co}" fill="#fff">${esc(ghiChu || '')}</text></svg>`;
  return sharp(buf, { failOn: 'none' })
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 85 }).toBuffer();
}

module.exports = { napModel, daNap, suyLuan, veKhung, tienXuLy, hauXuLy, nms, iou, thieuGi, docKichVao, tinhLetterbox,
  tenLopHienTai: () => tenLop.slice() };
