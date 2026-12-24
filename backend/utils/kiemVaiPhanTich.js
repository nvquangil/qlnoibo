/* ================================================================================================
   kiemVaiPhanTich.js  (v11.48)  —  PHÁT HIỆN BẤT THƯỜNG TRÊN NỀN VẢI (không cần model huấn luyện sẵn)

   Ý tưởng: vải tốt là một NỀN LẶP ĐỀU. Chia khung hình thành lưới ô; mỗi ô có hai con số: độ sáng trung bình
   và độ "nhám" (gradient tuyệt đối trung bình). Đầu phiên HỌC nền từ `khungHoc` khung (trung bình + độ lệch
   chuẩn từng ô). Sau đó, ô nào lệch quá `nguongZ` lần độ lệch chuẩn là BẤT THƯỜNG; ô bình thường thì nền tự
   cập nhật dần (EMA, `alpha`) — đó là phần "học dần": ánh sáng trôi, vải hơi khác tông vẫn không báo.
   Các ô bất thường kề nhau gom thành KHỐI; hình dáng khối (dài theo chiều vải, mảnh hay cục) quyết định
   loại đoán: RUT_SOI (mảnh, dài theo chiều vải) · SOC (dải dài) · BAN (cục/đốm). "LO" chỉ do YOLO/AI đoán.

   🔴 Giới hạn nói thẳng: đây là phát hiện "khác nền", không phải hiểu vải. Nền vải có hoa văn to, ánh sáng
   nhấp nháy, vải dừng/chuyển cây, bóng người đi qua ⇒ báo. Lưới 16×12 trên ảnh 320 px = ô 20 px: sợi rút
   1–2 px thấy được qua độ nhám nếu TƯƠNG PHẢN đủ; sợi cùng màu nền thì không. Camera phải cố định, vuông
   góc, đèn ổn định, khung hình chỉ có vải. Bộ phận YOLO/AI (worker + kiemVaiAI) bù phần hiểu nghĩa.

   Mọi hàm ở đây THUẦN trên ảnh xám {data,w,h} (trừ thuNho dùng sharp) — bộ kiểm chạy thật với ảnh tổng hợp.
   ================================================================================================ */
'use strict';

const LOAI = Object.freeze(['RUT_SOI', 'SOC', 'BAN', 'LO', 'KHAC']);
const TEN_LOAI = Object.freeze({ RUT_SOI: 'Rút sợi', SOC: 'Sọc', BAN: 'Bẩn / đốm', LO: 'Lỗ / rách', KHAC: 'Khác' });
const SAN_VAR_SANG = 4;     // phương sai sàn độ sáng (σ ≥ 2 mức xám) — nền quá đều cũng không được "nhạy vô hạn"
const SAN_VAR_NHAM = 1;

/* Ảnh xám thu nhỏ từ JPEG/PNG: { data, w, h, W, H } (W,H = kích thước gốc). */
async function thuNho(buf, rong) {
  const sharp = require('sharp');
  const mt = await sharp(buf, { failOn: 'none' }).metadata();
  const r = await sharp(buf, { failOn: 'none' }).greyscale().resize({ width: Math.max(32, rong || 320), withoutEnlargement: true })
    .raw().toBuffer({ resolveWithObject: true });
  return { data: r.data, w: r.info.width, h: r.info.height, W: mt.width || r.info.width, H: mt.height || r.info.height };
}

/* Thống kê từng ô: độ sáng trung bình + độ nhám (|gradient| trung bình theo 2 hướng). */
function thongKeO(anh, cot, hang) {
  const { data, w, h } = anh;
  const n = cot * hang;
  const sang = new Float32Array(n), nham = new Float32Array(n);
  for (let j = 0; j < hang; j++) {
    const y0 = Math.floor(j * h / hang), y1 = Math.max(y0 + 1, Math.floor((j + 1) * h / hang));
    for (let i = 0; i < cot; i++) {
      const x0 = Math.floor(i * w / cot), x1 = Math.max(x0 + 1, Math.floor((i + 1) * w / cot));
      let s = 0, g = 0, c = 0, cg = 0;
      for (let y = y0; y < y1 && y < h; y++) {
        const row = y * w;
        for (let x = x0; x < x1 && x < w; x++) {
          const v = data[row + x]; s += v; c++;
          if (x + 1 < w) { g += Math.abs(v - data[row + x + 1]); cg++; }
          if (y + 1 < h) { g += Math.abs(v - data[row + w + x]); cg++; }
        }
      }
      sang[j * cot + i] = c ? s / c : 0;
      nham[j * cot + i] = cg ? g / cg : 0;
    }
  }
  return { sang, nham };
}

/* Mô hình nền của MỘT camera. capNhat(anh) ⇒ { hocXong, soKhung, oBatThuong:[{k,i,j,z,dSang,dNham}], tyLe, boQua } */
function taoMoHinh(o) {
  const cot = o.cot || 16, hang = o.hang || 12, n = cot * hang;
  const alpha = o.alpha || 0.05, khungHoc = o.khungHoc || 20, nguongZ = o.nguongZ || 3.5;
  const tyLeKhungDoi = o.tyLeKhungDoi || 0.5;
  const muS = new Float32Array(n), vS = new Float32Array(n), muN = new Float32Array(n), vN = new Float32Array(n);
  let soKhung = 0;

  function capNhat(anh) {
    const { sang, nham } = thongKeO(anh, cot, hang);
    soKhung++;
    if (soKhung <= khungHoc) {
      /* Học nền: trung bình & phương sai chạy (a = 1/n) */
      const a = 1 / soKhung;
      for (let k = 0; k < n; k++) {
        const dS = sang[k] - muS[k]; muS[k] += a * dS; vS[k] = (1 - a) * (vS[k] + a * dS * dS);
        const dN = nham[k] - muN[k]; muN[k] += a * dN; vN[k] = (1 - a) * (vN[k] + a * dN * dN);
      }
      return { hocXong: soKhung >= khungHoc, soKhung, oBatThuong: [], tyLe: 0 };
    }
    const bat = [];
    const zs = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const zS = Math.abs(sang[k] - muS[k]) / Math.sqrt(Math.max(vS[k], SAN_VAR_SANG));
      const zN = Math.abs(nham[k] - muN[k]) / Math.sqrt(Math.max(vN[k], SAN_VAR_NHAM));
      const z = Math.max(zS, zN);
      zs[k] = z;
      if (z > nguongZ) bat.push({ k, i: k % cot, j: Math.floor(k / cot), z, dSang: sang[k] - muS[k], dNham: nham[k] - muN[k] });
    }
    const tyLe = bat.length / n;
    /* Quá nửa khung đổi ⇒ không phải lỗi vải: vải dừng/hết cây, người che, đèn tắt. Không báo, không học. */
    if (tyLe > tyLeKhungDoi) return { hocXong: true, soKhung, oBatThuong: [], tyLe, boQua: 'khung_doi' };
    for (let k = 0; k < n; k++) {
      if (zs[k] > nguongZ) continue;        // ô bất thường KHÔNG được kéo nền theo
      const dS = sang[k] - muS[k]; muS[k] += alpha * dS; vS[k] = (1 - alpha) * (vS[k] + alpha * dS * dS);
      const dN = nham[k] - muN[k]; muN[k] += alpha * dN; vN[k] = (1 - alpha) * (vN[k] + alpha * dN * dN);
    }
    return { hocXong: true, soKhung, oBatThuong: bat, tyLe };
  }
  function datLai() { soKhung = 0; muS.fill(0); vS.fill(0); muN.fill(0); vN.fill(0); }
  return { capNhat, datLai, trangThai: () => ({ soKhung, hocXong: soKhung >= khungHoc, cot, hang }) };
}

/* Gom ô bất thường kề nhau (4 hướng) thành khối. */
function gomKhoi(oBatThuong, cot, hang) {
  const map = new Map(oBatThuong.map(o => [o.k, o]));
  const daXet = new Set();
  const khoi = [];
  for (const o of oBatThuong) {
    if (daXet.has(o.k)) continue;
    const cells = []; const hang_doi = [o.k]; daXet.add(o.k);
    while (hang_doi.length) {
      const k = hang_doi.pop(); const c = map.get(k); cells.push(c);
      const i = k % cot, j = Math.floor(k / cot);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= cot || nj >= hang) continue;
        const nk = nj * cot + ni;
        if (map.has(nk) && !daXet.has(nk)) { daXet.add(nk); hang_doi.push(nk); }
      }
    }
    const i0 = Math.min(...cells.map(c => c.i)), i1 = Math.max(...cells.map(c => c.i));
    const j0 = Math.min(...cells.map(c => c.j)), j1 = Math.max(...cells.map(c => c.j));
    const zMax = Math.max(...cells.map(c => c.z));
    const dSangTB = cells.reduce((s, c) => s + c.dSang, 0) / cells.length;
    const dNhamTB = cells.reduce((s, c) => s + c.dNham, 0) / cells.length;
    khoi.push({ cells, i0, i1, j0, j1, soO: cells.length, zMax, dSangTB, dNhamTB });
  }
  return khoi.sort((a, b) => b.zMax - a.zMax);
}

/* Đoán loại từ hình dáng khối. huongVai = chiều vải chạy TRONG KHUNG HÌNH ('doc' = từ trên xuống). */
function phanLoai(khoi, huongVai, nguongZ) {
  const w = khoi.i1 - khoi.i0 + 1, h = khoi.j1 - khoi.j0 + 1;
  const theoVai = huongVai === 'ngang' ? w : h;      // chiều dài theo hướng vải chạy
  const ngangVai = huongVai === 'ngang' ? h : w;     // bề rộng cắt ngang vải
  let loai, moTa;
  if (theoVai >= 4 && ngangVai <= 1) { loai = 'RUT_SOI'; moTa = `vệt mảnh dài ${theoVai} ô theo chiều vải`; }
  else if ((theoVai >= 3 && ngangVai <= 2) || (ngangVai >= 3 && theoVai <= 2)) { loai = 'SOC'; moTa = `dải ${w}×${h} ô`; }
  else { loai = 'BAN'; moTa = `đốm ${w}×${h} ô, ${khoi.dSangTB < 0 ? 'tối' : 'sáng'} hơn nền ${Math.round(Math.abs(khoi.dSangTB))} mức`; }
  const z0 = nguongZ || 3.5;
  const doTinCay = Math.min(0.99, Math.max(0.3, 0.5 + (khoi.zMax - z0) / (3 * z0)));
  return { loai, doTinCay: Math.round(doTinCay * 1e4) / 1e4, moTa };
}

/* Ô lưới ⇒ hộp pixel [x1,y1,x2,y2] trên ảnh kích thước W×H. */
function hopPixel(khoi, cot, hang, W, H) {
  return [Math.floor(khoi.i0 * W / cot), Math.floor(khoi.j0 * H / hang), Math.ceil((khoi.i1 + 1) * W / cot), Math.ceil((khoi.j1 + 1) * H / hang)];
}
/* Hộp pixel ⇒ tỷ lệ [x,y,w,h] 0..1 (lưu CSDL, không phụ thuộc độ phân giải). */
function hopTyLe(hop, W, H) {
  const [x1, y1, x2, y2] = hop;
  const r = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1e4) / 1e4;
  return [r(x1 / W), r(y1 / H), r((x2 - x1) / W), r((y2 - y1) / H)];
}
function hopTuTyLe(ty, W, H) {
  return [Math.floor(ty[0] * W), Math.floor(ty[1] * H), Math.ceil((ty[0] + ty[2]) * W), Math.ceil((ty[1] + ty[3]) * H)];
}

/* Mã băm 64 bit (aHash) của một vùng ảnh xám: chia vùng 8×8, bit = ô sáng hơn trung bình. Trả 16 ký tự hex.
   Hai lỗi "giống nhau" ⇒ khoảng cách Hamming nhỏ. Thô nhưng không cần thư viện, đủ để "tìm lỗi tương tự". */
function aHash(anh, hop) {
  const { data, w, h } = anh;
  const x1 = Math.max(0, Math.min(w - 1, hop[0])), y1 = Math.max(0, Math.min(h - 1, hop[1]));
  const x2 = Math.max(x1 + 1, Math.min(w, hop[2])), y2 = Math.max(y1 + 1, Math.min(h, hop[3]));
  const o = new Float32Array(64);
  for (let b = 0; b < 8; b++) {
    const yA = y1 + Math.floor(b * (y2 - y1) / 8), yB = Math.max(yA + 1, y1 + Math.floor((b + 1) * (y2 - y1) / 8));
    for (let a = 0; a < 8; a++) {
      const xA = x1 + Math.floor(a * (x2 - x1) / 8), xB = Math.max(xA + 1, x1 + Math.floor((a + 1) * (x2 - x1) / 8));
      let s = 0, c = 0;
      for (let y = yA; y < yB && y < h; y++) for (let x = xA; x < xB && x < w; x++) { s += data[y * w + x]; c++; }
      o[b * 8 + a] = c ? s / c : 0;
    }
  }
  const tb = o.reduce((s, v) => s + v, 0) / 64;
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    let nib = 0;
    for (let t = 0; t < 4; t++) nib = (nib << 1) | (o[i + t] > tb ? 1 : 0);
    hex += nib.toString(16);
  }
  return hex;
}
function hamming(h1, h2) {
  const a = String(h1 || ''), b = String(h2 || '');
  if (a.length !== 16 || b.length !== 16) return 64;
  let d = 0;
  for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } }
  return d;
}

/* Ảnh xám tổng hợp cho bộ kiểm: nền nhiễu đều (PRNG cố định) + tuỳ chọn đốm / vệt. */
function anhThu(w, h, hat, ve) {
  let s = (hat || 1) >>> 0 || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const data = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = 150 + Math.round((rnd() - 0.5) * 24) + ((x + y) % 4 === 0 ? 6 : 0);
  if (ve) for (const r of ve) for (let y = r.y; y < r.y + r.h && y < h; y++) for (let x = r.x; x < r.x + r.w && x < w; x++) data[y * w + x] = Math.max(0, Math.min(255, r.mau));
  return { data, w, h, W: w, H: h };
}

module.exports = { LOAI, TEN_LOAI, thuNho, thongKeO, taoMoHinh, gomKhoi, phanLoai, hopPixel, hopTyLe, hopTuTyLe, aHash, hamming, anhThu };
