/* ================================================================================================
   temTruc.js — v11.63. DỰNG LỆNH TSPL / ZPL cho TEM NHÃN SẢN PHẨM in TRỰC TIẾP (không qua driver).

   Nguyen 30/12/2026: *"Mẫu tem vẫn đang lỗi. bạn tham khảo phần thiết kế tem như này"* (ảnh phần mềm
   thiết kế tem: khổ 1 tem, cột, hàng, lề, khoảng cách, DPI, nút IN TRỰC TIẾP, "TSC sắc nét").
   v11.33 / v11.37 chỉnh @page cho khớp khổ giấy của driver mà tem vẫn tí hon / lệch nửa tem / xoay
   ngang: trình duyệt đưa trang cho driver, driver tự co - xoay theo khổ nó đang nhớ, phần mềm không
   với tới. Nay làm như phần mềm tham khảo: trình duyệt dựng ẢNH 1 bit đúng DPI máy in (mm × dpi / 25,4
   = chấm) từ CHÍNH veTemHtml, gửi lên; máy chủ đóng gói:
     · TSPL:  SIZE / GAP / DIRECTION / CLS / BITMAP (ảnh) / BARCODE (mã vạch) / PRINT
     · ZPL:   ^PW ^LL ^GFA (ảnh) ^BE ^BC (mã vạch) ^PQ
   Mã vạch KHÔNG đi qua ảnh: vạch vẽ rồi co giãn ⇒ nét không đều, máy quét đọc kém. Máy in tự vẽ bằng
   lệnh BARCODE với bề rộng vạch hẹp = số chấm NGUYÊN — chính là cái "sắc nét" của phần mềm tham khảo.

   🔴 Hàm THUẦN, không CSDL, không mạng — bộ kiểm kiem_tem_in_truc_tiep.js chạy thật.
   ================================================================================================ */
'use strict';

function mm2dot(mm, dpi) { return Math.round((Number(mm) || 0) * (Number(dpi) || 203) / 25.4); }
function so1(v) { return Math.round((Number(v) || 0) * 10) / 10; }

/* Code 128 tự chọn bộ: toàn chữ số và chẵn ⇒ bộ C (2 số / ký hiệu); còn lại mỗi ký tự một ký hiệu.
   Tổng mô-đun = 11 × (ký hiệu + start + check) + stop 13. */
function soModuleCode128(s) {
  const n = (/^\d+$/.test(s) && s.length % 2 === 0) ? s.length / 2 : s.length;
  return 11 * (n + 2) + 13;
}

/* Một khối mã vạch (mm, trong trang) ⇒ toạ độ / cỡ bằng CHẤM cho lệnh máy in. null = không in được. */
function tinhMaVach(mv, dpi) {
  const m = mv || {};
  const d = Number(dpi) || 203;
  const kieu = m.kieu === '128' ? '128' : 'EAN13';
  const noiDung = kieu === 'EAN13'
    ? String(m.noiDung == null ? '' : m.noiDung).replace(/\D/g, '')
    : String(m.noiDung == null ? '' : m.noiDung).replace(/["\r\n\\^~]/g, '').trim();
  if (kieu === 'EAN13' ? noiDung.length !== 13 : !noiDung) return null;
  const X = mm2dot(m.x, d), Y = mm2dot(m.y, d), Wd = mm2dot(m.rong, d), Hd = mm2dot(m.cao, d);
  if (Wd < 8 || Hd < 8) return null;
  const modules = kieu === 'EAN13' ? 95 : soModuleCode128(noiDung);
  /* Vạch hẹp = số chấm nguyên lớn nhất còn vừa bề rộng khối (kẹp 1..6) ⇒ vạch đều tuyệt đối. */
  const narrow = Math.max(1, Math.min(6, Math.floor(Wd / modules)));
  const rongVach = modules * narrow;
  const hienSo = m.hienSo ? 1 : 0;
  const chuCao = hienSo ? Math.round(d * 0.13) : 0;                    // chữ máy in tự vẽ dưới vạch ≈ 3,3 mm
  const caoVach = Math.max(8, Hd - chuCao - Math.round(d * 0.01));
  return { x: X + Math.max(0, Math.floor((Wd - rongVach) / 2)), y: Y, kieu, noiDung, hienSo, narrow, caoVach, rongVach, modules };
}

/* Khổ trang: rộng × cao (mm) + khe (mm) + LOẠI CUỘN (v11.67, Nguyen 30/12: "không có khe"):
     'khe'  — cuộn có khe giữa hai tem: máy dò khe (TSPL GAP g / ZPL ^MNY); khe 0 ⇒ 2 mm (khe thường).
     'lien' — tem liền không khe: máy kéo đúng CAO mỗi trang (GAP 0 / ^MNN); Cao phải là bước tem đo thật, khe = 0.
     'vach' — vạch đen mặt sau liner: máy dò vạch (TSPL BLINE h / ZPL ^MNM); h = ô khe (0 ⇒ 2 mm). */
function chuanKho(kho) {
  const k = kho || {};
  const rongMm = so1(k.rongMm), caoMm = so1(k.caoMm);
  if (!(rongMm >= 5 && rongMm <= 300) || !(caoMm >= 5 && caoMm <= 600)) throw new Error('Khổ trang in không hợp lệ (rộng 5–300 mm, cao 5–600 mm).');
  const kieuCuon = k.kieuCuon === 'lien' || k.kieuCuon === 'vach' ? k.kieuCuon : 'khe';
  const g = so1(k.gapMm);
  return { rongMm, caoMm, gapMm: kieuCuon === 'lien' ? 0 : (g > 0 ? g : 2), kieuCuon };
}

/* Danh sách trang từ trình duyệt: { rongByte, cao, bits (base64 hoặc Buffer, 1 = đen), maVach: [] }. */
function chuanTrang(ds) {
  if (!Array.isArray(ds) || !ds.length) throw new Error('Không có trang nào để in.');
  if (ds.length > 400) throw new Error('Tối đa 400 trang một lần gửi (đang ' + ds.length + ').');
  return ds.map((t, i) => {
    const o = t || {};
    const rongByte = parseInt(o.rongByte, 10), cao = parseInt(o.cao, 10);
    if (!(rongByte >= 1 && rongByte <= 256) || !(cao >= 8 && cao <= 4800)) throw new Error('Trang ' + (i + 1) + ': kích thước ảnh không hợp lệ.');
    const bits = Buffer.isBuffer(o.bits) ? o.bits : Buffer.from(String(o.bits || ''), 'base64');
    if (bits.length !== rongByte * cao) throw new Error('Trang ' + (i + 1) + ': ảnh ' + bits.length + ' byte, mong đợi ' + (rongByte * cao) + '.');
    const maVach = (Array.isArray(o.maVach) ? o.maVach : []).slice(0, 200).map(m => ({
      x: Number(m && m.x) || 0, y: Number(m && m.y) || 0, rong: Number(m && m.rong) || 0, cao: Number(m && m.cao) || 0,
      kieu: m && m.kieu === '128' ? '128' : 'EAN13', noiDung: String(m && m.noiDung != null ? m.noiDung : ''), hienSo: m && m.hienSo ? 1 : 0
    }));
    return { rongByte, cao, bits, maVach };
  });
}

/* v11.68 (Nguyen 30/12, cuộn liền không khe): dịch cả tem lên/xuống vài mm để canh tinh đầu tem — mm ⇒ chấm, kẹp ±120 chấm. */
function dichDot(vao, dpi) {
  const mm = Number(vao && vao.dichDocMm) || 0;
  return Math.max(-120, Math.min(120, mm2dot(mm, dpi)));
}
function dungTspl(vao) {
  const dpi = Number(vao.dpi) || 203, kho = vao.kho, soBan = Math.max(1, Math.min(50, parseInt(vao.soBan, 10) || 1));
  const dir = vao.xoay180 ? 0 : 1;
  let out = '';
  for (const t of vao.trang) {
    const inv = Buffer.alloc(t.bits.length);
    for (let i = 0; i < t.bits.length; i++) inv[i] = (~t.bits[i]) & 0xFF;   // TSPL BITMAP: bit 0 = đen
    const cuon = kho.kieuCuon === 'vach' ? 'BLINE ' + kho.gapMm + ' mm,0 mm' : 'GAP ' + kho.gapMm + ' mm,0 mm';   // v11.67: lien ⇒ GAP 0 (giấy liền)
    const dich = dichDot(vao, dpi);   // v11.68: SHIFT y (chấm, âm = lên)
    out += 'SIZE ' + kho.rongMm + ' mm,' + kho.caoMm + ' mm\r\n' + cuon + '\r\nDIRECTION ' + dir + '\r\n' + (dich ? 'SHIFT ' + dich + '\r\n' : '') + 'CLS\r\n';
    out += 'BITMAP 0,0,' + t.rongByte + ',' + t.cao + ',0,' + inv.toString('binary') + '\r\n';
    for (const mv of t.maVach) {
      const m = tinhMaVach(mv, dpi);
      if (!m) continue;
      /* BARCODE x,y,"loại",cao vạch,hiện số,xoay,hẹp,rộng,"nội dung" — EAN13 bỏ qua "rộng" nhưng vẫn phải có. */
      out += 'BARCODE ' + m.x + ',' + m.y + ',"' + m.kieu + '",' + m.caoVach + ',' + m.hienSo + ',0,' + m.narrow + ',' + (m.narrow * 2) + ',"' + m.noiDung + '"\r\n';
    }
    out += 'PRINT 1,' + soBan + '\r\n';
  }
  return out;
}

function dungZpl(vao) {
  const dpi = Number(vao.dpi) || 203, kho = vao.kho, soBan = Math.max(1, Math.min(50, parseInt(vao.soBan, 10) || 1));
  const W = mm2dot(kho.rongMm, dpi), H = mm2dot(kho.caoMm, dpi);
  let out = '';
  for (const t of vao.trang) {
    const total = t.rongByte * t.cao;
    let hex = '';
    for (let i = 0; i < t.bits.length; i++) hex += t.bits[i].toString(16).padStart(2, '0').toUpperCase();   // ^GF: bit 1 = đen; hex HOA (bản ZPL giả lập có máy không nhận chữ thường)
    /* ^MN: Y = dò khe (web sensing), N = giấy liền — kéo đúng ^LL mỗi trang, M = vạch đen (v11.67). Máy in: HPRT HT330 ZPL. */
    const mn = kho.kieuCuon === 'lien' ? '^MNN' : kho.kieuCuon === 'vach' ? '^MNM' : '^MNY';
    const dich = dichDot(vao, dpi);   // v11.68: ^LT (label top) chấm, âm = lên; máy Zebra kẹp ±120
    out += '^XA\r\n^PW' + W + '\r\n^LL' + H + '\r\n^LH0,0\r\n' + mn + '\r\n' + (dich ? '^LT' + dich + '\r\n' : '') + (vao.xoay180 ? '^POI\r\n' : '^PON\r\n');
    out += '^FO0,0^GFA,' + total + ',' + total + ',' + t.rongByte + ',' + hex + '^FS\r\n';
    for (const mv of t.maVach) {
      const m = tinhMaVach(mv, dpi);
      if (!m) continue;
      if (m.kieu === 'EAN13') out += '^FO' + m.x + ',' + m.y + '^BY' + m.narrow + ',2,' + m.caoVach + '^BEN,' + m.caoVach + ',' + (m.hienSo ? 'Y' : 'N') + ',N^FD' + m.noiDung.slice(0, 12) + '^FS\r\n';
      else out += '^FO' + m.x + ',' + m.y + '^BY' + m.narrow + ',2,' + m.caoVach + '^BCN,' + m.caoVach + ',' + (m.hienSo ? 'Y' : 'N') + ',N,N^FD' + m.noiDung + '^FS\r\n';
    }
    out += '^PQ' + soBan + '\r\n^XZ\r\n';
  }
  return out;
}

/* vao = { loaiLenh, dpi, kho: chuanKho(...), xoay180, soBan, trang: chuanTrang(...) } ⇒ chuỗi 'binary'. */
function dungLenh(vao) { return (vao && vao.loaiLenh === 'ZPL') ? dungZpl(vao) : dungTspl(vao); }

module.exports = { mm2dot, soModuleCode128, tinhMaVach, chuanKho, chuanTrang, dichDot, dungTspl, dungZpl, dungLenh };
