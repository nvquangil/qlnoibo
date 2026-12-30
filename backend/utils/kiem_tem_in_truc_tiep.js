/* ==================================================================================================
   Bộ kiểm v11.63 — TEM NHÃN IN TRỰC TIẾP MÁY IN TEM (TSPL / ZPL, không qua driver)

   Nguyen 30/12/2026: *"Mẫu tem vẫn đang lỗi. bạn tham khảo phần thiết kế tem như này"* — ảnh phần mềm thiết kế tem
   (khổ 1 tem, cột, hàng, lề, khoảng cách, DPI, IN TRỰC TIẾP, "TSC sắc nét") + hai ảnh cuộn tem in ra vẫn tí hon / lệch.

   🔴 THỨ BỘ KIỂM NÀY CANH:
     · utils/temTruc.js (hàm thuần) dựng đúng lệnh: SIZE/GAP/DIRECTION/CLS/BITMAP (bit 0 = đen)/BARCODE/PRINT; ZPL ^GFA/^BE/^BC/^PQ.
       Mã vạch do MÁY IN vẽ với vạch hẹp = số chấm NGUYÊN (không qua ảnh).
     · utils/mayInTem.js = MỘT đường gửi (TCP 9100 / máy in chia sẻ) dùng chung Kho vải + Tem nhãn; cấu hình gộp,
       không xoá trường của hộp kia. Chạy THẬT sendToPrinter / testPrinter với máy chủ TCP giả.
     · module.temnhan.js: ảnh 1 bit từ CHÍNH veTemHtml (khối mã vạch để trống), lưới qua viTriTemMm (một công thức),
       gửi theo lô 10 trang; gopBit / base64Bytes / noiDungMaVach / maVachTrucTiep chạy thật.
     · html2canvas: MỘT bộ nạp ở common.js, module.zalo uỷ quyền (kiem_phan_bo_vip đếm đúng 2 lần "napHtml2Canvas()").

   Chạy:  cd backend && node utils/kiem_tem_in_truc_tiep.js — KHÔNG dùng CSDL, KHÔNG cần máy in.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const net = require('net');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
const fT = doc('frontend', 'js', 'module.temnhan.js');
const fZ = doc('frontend', 'js', 'module.zalo.js');
const fC = doc('frontend', 'js', 'common.js');
const rK = doc('backend', 'routes', 'khovai.js');
const rT = doc('backend', 'routes', 'temnhan.js');
const uM = doc('backend', 'utils', 'mayInTem.js');
const uT = doc('backend', 'utils', 'temTruc.js');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let dat = 0, loi = 0;
const ok = (dk, nhan, them) => { if (dk) dat++; else loi++; console.log((dk ? '  OK   ' : '  SAI  ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const catHam = (src, ten) => { const m = src.match(new RegExp('  function ' + ten + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}')); return m ? m[0] : ''; };

(async () => {
  console.log('=== 1. Nạp thật utils/temTruc.js + utils/mayInTem.js ===');
  let TR = null, MI = null;
  try { TR = require('./temTruc'); ok(true, 'require temTruc'); } catch (e) { ok(false, 'require temTruc', e.message); }
  try { MI = require('./mayInTem'); ok(true, 'require mayInTem'); } catch (e) { ok(false, 'require mayInTem', e.message); }
  ok(uT.length > 1000 && uM.length > 1000 && /Hàm THUẦN/.test(uT), 'hai file có mặt, temTruc ghi rõ hàm thuần');

  console.log('\n=== 2. temTruc: mm → chấm, mã vạch do máy in vẽ, lệnh TSPL / ZPL (chạy thật) ===');
  if (TR) {
    ok(TR.mm2dot(25.4, 203) === 203 && TR.mm2dot(112, 203) === 895 && TR.mm2dot(22, 203) === 176, 'mm2dot: 25,4 mm = 203 chấm; 112 → 895; 22 → 176');
    const e13 = TR.tinhMaVach({ x: 2, y: 1, rong: 30, cao: 10, kieu: 'EAN13', noiDung: '8936241693737', hienSo: 1 }, 203);
    ok(e13 && e13.narrow === 2 && e13.rongVach === 190 && e13.x === 41 && e13.y === 8 && e13.caoVach === 52 && e13.hienSo === 1 && e13.kieu === 'EAN13',
      '🔴 EAN-13 trong khối 30×10 mm @203: vạch hẹp 2 chấm (NGUYÊN), 190 chấm căn giữa (x = 16 + 25), cao vạch 52 (chừa chữ)', JSON.stringify(e13));
    ok(TR.tinhMaVach({ x: 2, y: 1, rong: 30, cao: 10, kieu: 'EAN13', noiDung: '893624169373', hienSo: 1 }, 203) === null, 'EAN-13 thiếu số ⇒ không in vạch (null)');
    ok(TR.tinhMaVach({ x: 0, y: 0, rong: 30, cao: 10, kieu: 'EAN13', noiDung: '8936241693737', hienSo: 0 }, 203).caoVach === 78, 'không hiện số ⇒ vạch cao gần hết khối (78/80)');
    const c128 = TR.tinhMaVach({ x: 0, y: 0, rong: 30, cao: 10, kieu: '128', noiDung: '8936241693737/1', hienSo: 1 }, 203);
    ok(c128 && c128.modules === 200 && c128.narrow === 1, 'Code 128 "…/1" (15 ký hiệu) = 200 mô-đun ⇒ hẹp 1 chấm trong 240', JSON.stringify(c128));
    ok(TR.soModuleCode128('12345678') === 79 && TR.tinhMaVach({ x: 0, y: 0, rong: 30, cao: 10, kieu: '128', noiDung: '12345678' }, 203).narrow === 3, 'Code 128 toàn số chẵn ⇒ bộ C: 4 ký hiệu = 79 mô-đun ⇒ hẹp 3 chấm');
    ok(TR.tinhMaVach({ x: 0, y: 0, rong: 30, cao: 10, kieu: '128', noiDung: '  ' }, 203) === null, 'Code 128 rỗng ⇒ null');
    const kho = TR.chuanKho({ rongMm: 112, caoMm: 22, gapMm: 0 });
    ok(kho.rongMm === 112 && kho.caoMm === 22 && kho.gapMm === 2, 'chuanKho: khe 0 ⇒ 2 mm (GAP 0 là giấy liên tục, tem trôi)');
    ok(TR.chuanKho({ rongMm: 112.26, caoMm: 22.04, gapMm: 2.5 }).rongMm === 112.3 && TR.chuanKho({ rongMm: 112, caoMm: 22, gapMm: 2.5 }).gapMm === 2.5, 'làm tròn 0,1 mm');
    let nem = false; try { TR.chuanKho({ rongMm: 'abc', caoMm: 22 }); } catch (e) { nem = true; } ok(nem, 'khổ bậy ⇒ ném lỗi tiếng Việt');
    const bits = Buffer.alloc(16, 0); bits[0] = 0x80; bits[15] = 0x01;
    const trang = TR.chuanTrang([{ rongByte: 2, cao: 8, bits: bits.toString('base64'), maVach: [{ x: 2, y: 1, rong: 30, cao: 10, kieu: 'EAN13', noiDung: '8936241693737', hienSo: 1 }] }]);
    ok(trang.length === 1 && Buffer.isBuffer(trang[0].bits) && trang[0].bits[0] === 0x80 && trang[0].maVach.length === 1, 'chuanTrang: base64 → Buffer, mã vạch giữ');
    nem = false; try { TR.chuanTrang([{ rongByte: 2, cao: 8, bits: Buffer.alloc(15).toString('base64') }]); } catch (e) { nem = /15 byte, mong đợi 16/.test(e.message); } ok(nem, 'ảnh sai số byte ⇒ ném, nói rõ số byte');
    nem = false; try { TR.chuanTrang(new Array(401).fill({ rongByte: 1, cao: 8, bits: Buffer.alloc(8).toString('base64') })); } catch (e) { nem = /400/.test(e.message); } ok(nem, 'quá 400 trang ⇒ ném');
    const out = TR.dungTspl({ dpi: 203, kho, xoay180: false, soBan: 1, trang });
    const dau = 'SIZE 112 mm,22 mm\r\nGAP 2 mm,0 mm\r\nDIRECTION 1\r\nCLS\r\nBITMAP 0,0,2,8,0,';
    const iB = out.indexOf('BITMAP 0,0,2,8,0,');
    ok(out.startsWith(dau), '🔴 TSPL: SIZE / GAP / DIRECTION 1 / CLS / BITMAP 0,0,rongByte,cao,0', JSON.stringify(out.slice(0, 60)));
    const anh = out.slice(iB + 'BITMAP 0,0,2,8,0,'.length, iB + 'BITMAP 0,0,2,8,0,'.length + 16);
    ok(anh.charCodeAt(0) === 0x7F && anh.charCodeAt(1) === 0xFF && anh.charCodeAt(15) === 0xFE && out.slice(iB + 17 + 16, iB + 17 + 18) === '\r\n', '🔴 ảnh ĐẢO BIT (TSPL: bit 0 = đen): 0x80→0x7F, 0x00→0xFF, 0x01→0xFE; đúng 16 byte rồi CRLF');
    ok(out.indexOf('BARCODE 41,8,"EAN13",52,1,0,2,4,"8936241693737"\r\n') > 0, '🔴 BARCODE x,y,"EAN13",cao,hiện số,0,hẹp,rộng,"13 số" — máy in tự vẽ', JSON.stringify(out.slice(iB + 40)));
    ok(out.endsWith('PRINT 1,1\r\n'), 'kết thúc PRINT 1,1');
    const out3 = TR.dungTspl({ dpi: 203, kho, xoay180: true, soBan: 3, trang });
    ok(/DIRECTION 0\r\n/.test(out3) && out3.endsWith('PRINT 1,3\r\n'), 'xoay 180 ⇒ DIRECTION 0; soBan 3 ⇒ PRINT 1,3');
    ok(TR.dungTspl({ dpi: 203, kho, soBan: 999, trang }).endsWith('PRINT 1,50\r\n'), 'soBan kẹp ≤ 50');
    const z = TR.dungZpl({ dpi: 203, kho, xoay180: false, soBan: 3, trang });
    ok(/\^XA\r\n\^PW895\r\n\^LL176\r\n\^LH0,0\r\n\^MNY\r\n\^PON\r\n/.test(z) && z.indexOf('^FO0,0^GFA,16,16,2,80' + '00'.repeat(14) + '01^FS') > 0, 'ZPL: ^PW/^LL theo chấm, ^MNY dò khe, ^GFA hex KHÔNG đảo (bit 1 = đen)', JSON.stringify(z.slice(0, 80)));
    { const bAB = Buffer.alloc(16, 0xAB); const zAB = TR.dungZpl({ dpi: 203, kho, soBan: 1, trang: [{ rongByte: 2, cao: 8, bits: bAB, maVach: [] }] }); ok(zAB.indexOf('^GFA,16,16,2,' + 'AB'.repeat(16) + '^FS') > 0, 'ZPL ^GFA hex chữ HOA (0xAB ⇒ "AB")'); }
    ok(z.indexOf('^FO41,8^BY2,2,52^BEN,52,Y,N^FD893624169373^FS') > 0 && /\^PQ3\r\n\^XZ\r\n$/.test(z), 'ZPL: ^BE EAN-13 (12 số, máy tính số kiểm), ^PQ3, ^XZ');
    ok(/\^POI/.test(TR.dungZpl({ dpi: 203, kho, xoay180: true, soBan: 1, trang })), 'ZPL xoay 180 ⇒ ^POI');
    const z128 = TR.dungZpl({ dpi: 203, kho, soBan: 1, trang: [{ rongByte: 2, cao: 8, bits, maVach: [{ x: 0, y: 0, rong: 30, cao: 10, kieu: '128', noiDung: 'AB/1', hienSo: 0 }] }] });
    ok(/\^BCN,\d+,N,N,N\^FDAB\/1\^FS/.test(z128), 'ZPL Code 128: ^BC, không hiện số');
    ok(TR.dungLenh({ loaiLenh: 'ZPL', dpi: 203, kho, soBan: 1, trang }).startsWith('^XA') && TR.dungLenh({ loaiLenh: 'TSPL', dpi: 203, kho, soBan: 1, trang }).startsWith('SIZE'), 'dungLenh chọn theo loaiLenh');
  }

  console.log('\n=== 3. mayInTem: một cấu hình MAY_IN_TEM cho cả Kho vải + Tem nhãn; gửi TCP thật tới máy chủ giả ===');
  if (MI) {
    const c = MI.chuanCauHinh({ ip: ' 192.168.1.50 ', port: '9100', loaiLenh: 'TSPL', dpi: '203', enabled: true, kho: 'doc' }, { xoay180: true, duongChiaSe: '\\\\PC-KHO\\TSC', enabled: false });
    ok(c.ip === '192.168.1.50' && c.port === 9100 && c.enabled === true && c.xoay180 === true && c.duongChiaSe === '\\\\PC-KHO\\TSC', '🔴 hộp Kho vải lưu (không có ô xoay180 / chia sẻ) ⇒ GIỮ hai trường của hộp Tem nhãn', JSON.stringify(c));
    ok(MI.chuanCauHinh({ enabled: 'on', xoay180: 'false' }, {}).enabled === true && MI.chuanCauHinh({ enabled: 'false' }, { enabled: true }).enabled === false, "'on' ⇒ bật, 'false' ⇒ tắt (chuỗi từ form)");
    ok(MI.chuanCauHinh({ dpi: '300', loaiLenh: 'ZPL' }, {}).dpi === 300 && MI.chuanCauHinh({ dpi: '240', loaiLenh: 'bay' }, {}).dpi === 203 && MI.chuanCauHinh({ loaiLenh: 'bay' }, {}).loaiLenh === 'TSPL', 'dpi chỉ 203/300, loaiLenh chỉ TSPL/ZPL');
    let nem = false; try { MI.chuanCauHinh({ duongChiaSe: 'C:\\x' }, {}); } catch (e) { nem = true; } ok(nem, 'đường chia sẻ không phải \\\\MAY\\Share ⇒ ném');
    ok(MI.duongChiaSeHopLe('\\\\PC-KHO\\TSC TE210') && MI.duongChiaSeHopLe('LPT1') && !MI.duongChiaSeHopLe('\\\\PC') && !MI.duongChiaSeHopLe('http://x'), 'duongChiaSeHopLe: UNC hai cấp hoặc LPTn');
    ok(MI.moTa({ ip: '10.0.0.5', port: 9100, loaiLenh: 'TSPL', dpi: 203 }) === '10.0.0.5:9100 · TSPL 203 dpi' && /chưa khai/.test(MI.moTa({})), 'moTa');
    let loiGui = null; try { await MI.guiTheoCauHinh({}, 'x'); } catch (e) { loiGui = e.message; } ok(/Chưa khai IP/.test(loiGui || ''), 'không IP, không chia sẻ ⇒ lỗi nói rõ');
    /* Máy chủ TCP giả: nhận gì ghi nấy — kiểm sendToPrinter gửi ĐỦ byte nhị phân rồi đóng tử tế. */
    const nhan = []; let dong = false;
    const sv = net.createServer(s => { s.on('data', d => nhan.push(d)); s.on('end', () => { dong = true; s.end(); }); });
    await new Promise(r => sv.listen(0, '127.0.0.1', r));
    const port = sv.address().port;
    try {
      await MI.sendToPrinter('127.0.0.1', port, 'AB\x00\xff\x7f', { hetGioMs: 3000 });
      await new Promise(r => setTimeout(r, 50));
      const got = Buffer.concat(nhan);
      ok(got.length === 5 && got[0] === 65 && got[2] === 0 && got[3] === 255 && got[4] === 127 && dong, '🔴 sendToPrinter: 5 byte nhị phân tới nguyên vẹn (0x00, 0xFF không bị mã hoá), kết thúc bằng end (FIN)', JSON.stringify([...got]) + ' dong=' + dong);
      await MI.testPrinter('127.0.0.1', port); ok(true, 'testPrinter: cổng mở ⇒ OK');
      let tc = null; try { await MI.testPrinter('127.0.0.1', 1); } catch (e) { tc = e.message; } ok(/ECONNREFUSED|Lỗi/.test(tc || ''), 'testPrinter: cổng đóng ⇒ lỗi có mã', tc);
      nhan.length = 0;
      await MI.guiTheoCauHinh({ ip: '127.0.0.1', port }, Buffer.from([1, 2, 3]));
      await new Promise(r => setTimeout(r, 50));
      ok(Buffer.concat(nhan).length === 3, 'guiTheoCauHinh có IP ⇒ đi TCP; nhận Buffer lẫn chuỗi');
    } finally { sv.close(); }
  }

  console.log('\n=== 4. routes: khovai.js dùng util (không còn bản riêng), temnhan.js có 4 route mới ===');
  ok(/const MI = require\('\.\.\/utils\/mayInTem'\);/.test(rK) && /const getPrinterConfig = MI\.getPrinterConfig, sendToPrinter = MI\.sendToPrinter, testPrinter = MI\.testPrinter;/.test(rK), 'khovai.js require utils/mayInTem, giữ tên hàm cũ');
  ok(!/\nfunction sendToPrinter\(/.test(rK) && !/\nfunction testPrinter\(/.test(rK) && !/\nasync function getPrinterConfig\(/.test(rK) && !/\nconst PRINTER_KEY = /.test(rK), '🔴 khovai.js KHÔNG còn bản riêng của sendToPrinter / testPrinter / getPrinterConfig / PRINTER_KEY (một đường — §0.2)');
  ok(/const cfg = MI\.chuanCauHinh\(req\.body, await getPrinterConfig\(pool\)\);\s*\n\s*await MI\.luuCauHinh\(pool, cfg\);/.test(rK), 'POST /printer-config (Kho vải) lưu qua chuanCauHinh + luuCauHinh');
  ok(/await sendToPrinter\(cfg\.ip, cfg\.port, data\);/.test(rK) && /buildTsplImage|buildZplImage/.test(rK), 'tem cây vải vẫn in như cũ (buildTsplImage / sendToPrinter)');
  ok(/router\.get\('\/may-in', XEM,/.test(rT) && /router\.put\('\/may-in', SUA,/.test(rT) && /router\.post\('\/may-in\/thu', SUA,/.test(rT) && /router\.post\('\/in-truc-tiep', SUA,/.test(rT), 'temnhan.js: GET/PUT /may-in, POST /may-in/thu, POST /in-truc-tiep (quyền QLSX temnhan)');
  ok(/trang = TR\.chuanTrang\(b\.trang\); kho = TR\.chuanKho\(b\.kho\);/.test(rT) && /if \(trang\.length > 10\)/.test(rT) && /TR\.dungLenh\(\{ loaiLenh: cfg\.loaiLenh, dpi: cfg\.dpi, kho, xoay180: !!cfg\.xoay180, soBan: b\.soBan, trang \}\)/.test(rT) && /MI\.guiTheoCauHinh\(cfg, data, \{ hetGioMs: 30000 \}\)/.test(rT),
    '/in-truc-tiep: chuẩn hoá trang + khổ, ≤ 10 trang / yêu cầu, dungLenh theo cấu hình, gửi qua guiTheoCauHinh (30 s)');
  ok(/if \(!cfg\.enabled\) return res\.status\(400\)/.test(rT) && /if \(!cfg\.ip && !cfg\.duongChiaSe\) return res\.status\(400\)/.test(rT), 'chưa bật / chưa khai máy in ⇒ 400 nói rõ');
  ok(!/\/\* .*công thức/.test('') && !/Math\.round\(\(Number\(mm\)/.test(rT), 'routes/temnhan.js không chứa công thức (mọi luật ở utils)');

  console.log('\n=== 5. module.temnhan.js: ảnh từ CHÍNH veTemHtml, lưới một công thức, mã vạch để trống trong ảnh (chạy thật) ===');
  const hVt = catHam(fT, 'viTriTemMm'), hGop = catHam(fT, 'gopBit'), hB64 = catHam(fT, 'base64Bytes'), hNd = catHam(fT, 'noiDungMaVach'), hMv = catHam(fT, 'maVachTrucTiep');
  ok(hVt && hGop && hB64 && hNd && hMv, 'cắt được 5 hàm thuần', [hVt, hGop, hB64, hNd, hMv].map(x => x.length).join(','));
  if (hVt && hGop && hB64 && hNd && hMv) {
    const ctx = vm.createContext({ Math, String, Number, Uint8Array, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), so: (v) => Number(v) || 0, giaTriKhoi: (k, dl) => (dl || {})[k.nguon || 'MaVach'] });
    /* NGUONG_MUC là hằng ngoài hàm — lấy đúng số đang khai trong module để chạy thật. */
    const nguongMuc = (fT.match(/const NGUONG_MUC = (\d+);/) || [])[1] || '128';
    vm.runInContext('const NGUONG_MUC = ' + nguongMuc + ';\n' + hVt + '\n' + hGop + '\n' + hB64 + '\n' + hNd + '\n' + hMv + '\n;__r = { viTriTemMm, gopBit, base64Bytes, noiDungMaVach, maVachTrucTiep };', ctx);
    const R = ctx.__r;
    const vt = R.viTriTemMm({ lL: 1.5, N: 3, W: 35, gN: 2, lT: 0, H: 22, gD: 3 }, 4);
    ok(vt.left === 38.5 && vt.top === 25, 'viTriTemMm: tem thứ 4 (0-based) trong lưới 3 cột ⇒ cột 1 hàng 1: left 1,5 + 37 = 38,5; top 22 + 3 = 25', JSON.stringify(vt));
    const W = 8, H = 2, data = new Uint8ClampedArray(W * H * 4).fill(255);
    data[0] = data[1] = data[2] = 0;                                   // (0,0) đen, đục
    data[3 * 4] = data[3 * 4 + 1] = data[3 * 4 + 2] = 0; data[3 * 4 + 3] = 0;   // (3,0) đen nhưng TRONG SUỐT ⇒ trắng
    const i7 = (1 * W + 7) * 4; data[i7] = 140; data[i7 + 1] = 140; data[i7 + 2] = 140;   // (7,1) xám 140 (rìa khử răng cưa) ⇒ ĐEN (ngưỡng 160)
    const i6 = (1 * W + 6) * 4; data[i6] = 200; data[i6 + 1] = 200; data[i6 + 2] = 200;   // (6,1) xám nhạt 200 ⇒ trắng
    const gb = R.gopBit(data, W, H);
    ok(gb.rongByte === 1 && gb.bits.length === 2 && gb.bits[0] === 0x80 && gb.bits[1] === 0x01, '🔴 gopBit: 1 = đen theo độ sáng < 160 (xám 140 = mực, 200 = trắng), trong suốt = trắng, bit cao = chấm trái', JSON.stringify([...gb.bits]));
    ok(/const NGUONG_MUC = 160;/.test(fT) && /< NGUONG_MUC\)/.test(hGop), 'ngưỡng mực 160 (nét SVG mảnh / rìa chữ không bị rụng thành chấm chấm)');
    ok(R.base64Bytes(new Uint8Array([0x80, 0x00])) === 'gAA=' && R.base64Bytes(new Uint8Array(10000)).length === Math.ceil(10000 / 3) * 4, 'base64Bytes đúng (kể cả > 8192 byte, nối khúc)');
    const kE = { loai: 'barcode', kieuMa: 'ean13', ghepMau: 1, hienSo: 1, nguon: 'MaVach', x: 2, y: 1, rong: 30, cao: 10 };
    const nd = R.noiDungMaVach(kE, { MaVach: '8936241693737', SttMau: '2' });
    ok(nd.maHoa === '8936241693737' && nd.chuHien === '8936241693737/2' && nd.hopLe === true && nd.laC128 === false, 'noiDungMaVach EAN-13 + ghép màu: mã hoá 13 số, chữ "…/2"', JSON.stringify(nd));
    const nd2 = R.noiDungMaVach({ loai: 'barcode', kieuMa: 'code128', ghepMau: 1, nguon: 'MaVach' }, { MaVach: '8936241693737', SttMau: '2' });
    ok(nd2.maHoa === '8936241693737/2' && nd2.laC128 === true && nd2.hopLe === true, 'Code 128 + ghép: mã hoá cả "/2"');
    ok(R.noiDungMaVach({ loai: 'barcode', kieuMa: 'ean13', nguon: 'MaVach' }, { MaVach: '12345' }).hopLe === false, 'EAN-13 thiếu số ⇒ hopLe false');
    const mau = { khoi: [kE, { loai: 'text', x: 0, y: 12, rong: 30, cao: 5 }, { loai: 'barcode', kieuMa: 'ean13', hienSo: 1, nguon: 'MaVach', x: 0, y: 0, rong: 10, cao: 10, xoay: 90 }, { loai: 'barcode', kieuMa: 'ean13', hienSo: 1, nguon: 'MaVach', x: 5, y: 12, rong: 25, cao: 8 }] };
    const kho = { lL: 1.5, N: 3, W: 35, gN: 2, lT: 0, H: 22, gD: 0 };
    const ds = [{ MaVach: '8936241693737', SttMau: '1' }, { MaVach: '8936241693737', SttMau: '2' }];
    const mv = R.maVachTrucTiep(mau, ds, kho);
    ok(mv.length === 4 && mv[0].x === 3.5 && mv[0].y === 1 && mv[0].hienSo === 0 && mv[1].x === 6.5 && mv[1].hienSo === 1 && mv[2].x === 40.5 && mv[2].kieu === 'EAN13' && mv[2].noiDung === '8936241693737',
      '🔴 maVachTrucTiep: 2 tem × 2 khối (khối xoay 90 bỏ qua — vẫn qua ảnh); toạ độ = vị trí tem + khối; ghép màu ⇒ máy in KHÔNG in số (chữ đã vào ảnh)', JSON.stringify(mv));
  }
  const hVe = (fT.match(/  function veTemHtml\(mau, dl, tuyChon\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(/const mv = noiDungMaVach\(k, dl\);/.test(hVe) && /if \(o\.maVachTrong && !k\.xoay && mv\.hopLe\) \{/.test(hVe) && /svgMaVach\(mv\.maHoa, k, mv\.chuHien\)/.test(hVe), 'veTemHtml: mã vạch qua noiDungMaVach; maVachTrong ⇒ khối trống (chữ ghép vẽ vào ảnh); xem trước / in trình duyệt vẫn SVG');
  ok(!/const maHoa = k\.kieuMa === 'code128' \? ghep : goc;/.test(hVe) && !/const ghep = \(k\.ghepMau && goc && stt\)/.test(hVe), 'veTemHtml KHÔNG còn bản riêng của luật ghép mã (một chỗ — §0.2)');
  ok(/const chuRieng = k\.hienSo !== 0 && mv\.chuHien !== mv\.maHoa;/.test(hVe), 'chữ ghép "/số màu" (khác chuỗi mã hoá) vẽ vào ảnh');
  const hIn = (fT.match(/  function inHangLoat\(mau, ds\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(/const vt = viTriTemMm\(kho, k\);/.test(hIn) && /const vt = viTriTemMm\(kho, k\);/.test(catHam(fT, 'htmlTrangRaster')), 'inHangLoat (trình duyệt) và htmlTrangRaster (ảnh) cùng viTriTemMm');
  ok(/veTemHtml\(mau, d, \{ px: PX_MM, maVachTrong: true \}\)/.test(catHam(fT, 'htmlTrangRaster')), 'ảnh dựng từ CHÍNH veTemHtml với maVachTrong');
  const hTruc = (fT.match(/  async function inTrucTiep\(mau, ds\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(hTruc.length > 1500, 'cắt được inTrucTiep');
  ok(/const LO_TRANG = 10;/.test(fT) && /if \(lo\.length >= LO_TRANG\) await guiLo\(\);/.test(hTruc) && /apiPost\(API \+ '\/in-truc-tiep', \{ kho: \{ rongMm: kho\.rongDoc, caoMm: kho\.caoDoc, gapMm: kho\.gD \}, soBan: 1, trang: lo \}\)/.test(hTruc),
    'gửi theo lô 10 trang, khổ = lưới DỌC của khoTrangIn (rongDoc × caoDoc), khe = K.cách dọc');
  ok(/const Wd = Math\.ceil\(Math\.round\(kho\.rongDoc \* dpi \/ 25\.4\) \/ 8\) \* 8, Hd = Math\.round\(kho\.caoDoc \* dpi \/ 25\.4\);/.test(hTruc) && /tyLe = dpi \/ 96/.test(hTruc) && /scale: tyLe/.test(hTruc), '🔴 ảnh đúng DPI máy in: chấm = mm × dpi / 25,4, bề rộng chia hết cho 8, html2canvas scale = dpi / 96');
  ok(/const h2c = await window\.napHtml2Canvas\(\);/.test(hTruc) && /g\.drawImage\(cv, 0, 0\)/.test(hTruc) && /gopBit\(g\.getImageData\(0, 0, Wd, Hd\)\.data, Wd, Hd\)/.test(hTruc), 'html2canvas (common.js) → ép về đúng Wd × Hd → gopBit');
  ok(/position:fixed;left:0;top:0;z-index:-1;background:#fff/.test(hTruc) && /finally \{ hop\.remove\(\); \}/.test(hTruc), 'hộp dựng ở (0,0) z-index âm (html2canvas chụp ngoài khung nhìn ra trắng), luôn dọn');
  ok(/if \(lenhDL && lenhDL\.lenh && lenhDL\.lenh\.DonHangID\) danhDauDaIn\(\);/.test(hTruc) && /Đã gửi ' \+ daGui \+ ' \/ ' \+ nhom\.length \+ ' trang rồi mới lỗi/.test(hTruc), 'gửi xong đánh dấu đã in (không có nút Huỷ như hộp thoại in); lỗi giữa chừng nói đã in tới đâu');
  ok(/id="tnInTruc"/.test(fT) && /id="tnMayIn"/.test(fT) && /id="tnMayInTT"/.test(fT) && /🖨️ In qua trình duyệt/.test(fT), 'nút 🏷️ In trực tiếp + ⚙️ Máy in tem + dòng trạng thái; nút cũ đổi tên "In qua trình duyệt" (vẫn còn cho iPad)');
  ok(/const c = layDanhSachTemDeIn\(\); if \(c\) inTrucTiep\(c\.mau, c\.ds\)/.test(fT) && /function xemTruoc\(inLuon\) \{\s*\n\s*const c = layDanhSachTemDeIn\(\);/.test(fT) && /inHangLoat\(mau, ds\);/.test(fT), 'xem trước / in trình duyệt / in trực tiếp cùng layDanhSachTemDeIn (giới hạn 300 tem)');
  ok(/name="duongChiaSe"/.test(fT) && /name="xoay180"/.test(fT) && /apiPut\(API \+ '\/may-in', docForm\(\)\)/.test(fT) && /apiPost\(API \+ '\/may-in\/thu', docForm\(\)\)/.test(fT), 'hộp ⚙️: IP / cổng / máy in chia sẻ / loại lệnh / DPI / xoay 180 / bật — lưu PUT /may-in, thử POST /may-in/thu');
  ok(/In trực tiếp máy in tem \(v11\.63\): SIZE ' \+ k\.rongDoc \+ ' × ' \+ k\.caoDoc \+ ' mm, GAP ' \+ \(k\.gD \|\| 2\) \+ ' mm/.test(fT), 'màn Thiết kế: dòng khổ trang ghi thêm SIZE / GAP của in trực tiếp');
  ok(/__kiem: \{ khoTrangIn, chiaHang, viTriTemMm, gopBit, base64Bytes, htmlTrangRaster, maVachTrucTiep, noiDungMaVach, inTrucTiep \}/.test(fT), 'export __kiem cho trang thử');

  console.log('\n=== 6. html2canvas: MỘT bộ nạp ở common.js; module.zalo uỷ quyền ===');
  ok(/^function napHtml2Canvas\(\) \{/m.test(fC) && /cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas\/1\.4\.1\/html2canvas\.min\.js/.test(fC) && !/unpkg|jsdelivr/.test(fC.slice(fC.indexOf('function napHtml2Canvas'))), 'common.js: napHtml2Canvas nạp từ cdnjs');
  ok(/const napHtml2Canvas = \(\) => \(typeof window\.napHtml2Canvas === 'function'/.test(fZ) && !/html2canvas\.min\.js/.test(fZ) && (fZ.match(/napHtml2Canvas\(\)/g) || []).length === 2, 'module.zalo: uỷ quyền window.napHtml2Canvas, không còn URL riêng; "napHtml2Canvas()" đúng 2 lần (kiem_phan_bo_vip đếm)');

  console.log('\n=== 7. ?v= hai trang + .bat ===');
  /* v11.64: module.temnhan.js bump riêng (nhắc điều kiện in qua trình duyệt); common.js / module.zalo.js vẫn 11.63. */
  for (const [f, v] of [['common.js', '11.63'], ['module.temnhan.js', '11.64'], ['module.zalo.js', '11.63']]) {
    const a = (idx.match(new RegExp('/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1], b = (mob.match(new RegExp('/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1];
    ok(a === v && b === v, f + ' ?v=' + v + ' ở cả index.html và m.html', a + ' / ' + b);
  }
  ok(/const kq = khoTrangIn\(mau\);\s*\n\s*toast\('🖨️ Hộp thoại in Chrome: Khổ giấy = ' \+ kq\.rong \+ ' × ' \+ kq\.cao \+ ' mm/.test(fT) && /Margins: None, Scale: 100, bỏ Headers and footers/.test(fT) && /\n\s*inHangLoat\(mau, ds\);/.test(fT),
    'v11.64: bấm In qua trình duyệt ⇒ nhắc ba điều kiện (khổ giấy driver = khổ trang, Margins None, Scale 100) rồi mới in');
  for (const f of ['backend\\utils\\mayInTem.js', 'backend\\utils\\temTruc.js', 'backend\\routes\\khovai.js', 'backend\\routes\\temnhan.js', 'frontend\\js\\module.temnhan.js', 'frontend\\js\\common.js', 'frontend\\js\\module.zalo.js', 'frontend\\index.html', 'frontend\\m.html', 'backend\\utils\\kiem_tem_in_truc_tiep.js', 'backend\\utils\\kiem_tem_nhieu_cot.js', 'backend\\utils\\kiem_zalo_ca_nhan.js']) {
    ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat có ' + f);
  }

  console.log('\n================================================================');
  console.log('KET QUA: ' + dat + ' dat / ' + loi + ' truot');
  process.exit(loi ? 1 : 0);
})().catch(e => { console.error('BO KIEM SAP:', e); process.exit(2); });
