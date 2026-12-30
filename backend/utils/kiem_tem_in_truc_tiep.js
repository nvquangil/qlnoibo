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

  console.log('\n=== 2b. v11.67 — LOẠI CUỘN (Nguyen: "không có khe"): khe / tem liền / vạch đen ⇒ GAP-BLINE (TSPL), ^MNY-^MNN-^MNM (ZPL) ===');
  if (TR) {
    const kL = TR.chuanKho({ rongMm: 40, caoMm: 30.5, gapMm: 3, kieuCuon: 'lien' });
    ok(kL.kieuCuon === 'lien' && kL.gapMm === 0 && kL.caoMm === 30.5, '🔴 tem liền: khe ép về 0, Cao giữ 0,1 mm (bước tem đo thật)', JSON.stringify(kL));
    const kV = TR.chuanKho({ rongMm: 40, caoMm: 30, gapMm: 0, kieuCuon: 'vach' });
    ok(kV.kieuCuon === 'vach' && kV.gapMm === 2, 'vạch đen: ô khe = chiều cao vạch, 0 ⇒ 2 mm');
    ok(TR.chuanKho({ rongMm: 40, caoMm: 30, gapMm: 3, kieuCuon: 'bay' }).kieuCuon === 'khe' && TR.chuanKho({ rongMm: 40, caoMm: 30, gapMm: 3 }).kieuCuon === 'khe', 'loại lạ / thiếu ⇒ khe (như cũ)');
    const bits1 = Buffer.alloc(16, 0);
    const tr1 = TR.chuanTrang([{ rongByte: 2, cao: 8, bits: bits1.toString('base64'), maVach: [] }]);
    const tL = TR.dungTspl({ dpi: 300, kho: kL, soBan: 1, trang: tr1 }), zL = TR.dungZpl({ dpi: 300, kho: kL, soBan: 1, trang: tr1 });
    ok(/^SIZE 40 mm,30\.5 mm\r\nGAP 0 mm,0 mm\r\n/.test(tL) && /\^LL360\r\n\^LH0,0\r\n\^MNN\r\n/.test(zL), '🔴 tem liền: TSPL GAP 0 (giấy liền), ZPL ^MNN, ^LL = 30,5 mm = 360 chấm @300', JSON.stringify(zL.slice(0, 40)));
    const tV = TR.dungTspl({ dpi: 203, kho: kV, soBan: 1, trang: tr1 }), zV = TR.dungZpl({ dpi: 203, kho: kV, soBan: 1, trang: tr1 });
    ok(/^SIZE 40 mm,30 mm\r\nBLINE 2 mm,0 mm\r\n/.test(tV) && /\^MNM\r\n/.test(zV), 'vạch đen: TSPL BLINE, ZPL ^MNM');
    const kK = TR.chuanKho({ rongMm: 40, caoMm: 30, gapMm: 3, kieuCuon: 'khe' });
    ok(/GAP 3 mm,0 mm\r\n/.test(TR.dungTspl({ dpi: 203, kho: kK, soBan: 1, trang: tr1 })) && /\^MNY\r\n/.test(TR.dungZpl({ dpi: 203, kho: kK, soBan: 1, trang: tr1 })), 'có khe: GAP g / ^MNY như trước');
  }
  console.log('\n=== 2c. v11.68 — Dịch dọc (mm): ZPL ^LT, TSPL SHIFT — canh tinh đầu tem cuộn liền ===');
  if (TR) {
    const kK2 = TR.chuanKho({ rongMm: 40, caoMm: 40, gapMm: 0, kieuCuon: 'lien' });
    const tr2 = TR.chuanTrang([{ rongByte: 2, cao: 8, bits: Buffer.alloc(16).toString('base64'), maVach: [] }]);
    ok(TR.dichDot({ dichDocMm: -2 }, 300) === -24 && TR.dichDot({ dichDocMm: 3 }, 203) === 24 && TR.dichDot({ dichDocMm: -99 }, 300) === -120 && TR.dichDot({}, 300) === 0, 'dichDot: mm → chấm theo dpi, kẹp ±120, thiếu ⇒ 0');
    const zD = TR.dungZpl({ dpi: 300, kho: kK2, dichDocMm: -2, soBan: 1, trang: tr2 }), tD = TR.dungTspl({ dpi: 300, kho: kK2, dichDocMm: -2, soBan: 1, trang: tr2 });
    ok(/\^MNN\r\n\^LT-24\r\n\^PON\r\n/.test(zD) && /DIRECTION 1\r\nSHIFT -24\r\nCLS\r\n/.test(tD), '🔴 dịch −2 mm @300 ⇒ ZPL ^LT-24 sau ^MN, TSPL SHIFT -24 trước CLS');
    ok(!/\^LT/.test(TR.dungZpl({ dpi: 300, kho: kK2, soBan: 1, trang: tr2 })) && !/SHIFT/.test(TR.dungTspl({ dpi: 300, kho: kK2, soBan: 1, trang: tr2 })), 'không dịch ⇒ không có ^LT / SHIFT (lệnh như cũ)');
  }
  if (MI) {
    ok(MI.chuanCauHinh({ dichDocMm: '-1.5' }, {}).dichDocMm === -1.5 && MI.chuanCauHinh({ dichDocMm: 99 }, {}).dichDocMm === 10 && MI.chuanCauHinh({}, { dichDocMm: 2 }).dichDocMm === 2 && MI.chuanCauHinh({}, {}).dichDocMm === 0, 'chuanCauHinh: dichDocMm kẹp ±10, giữ bản cũ khi hộp không gửi');
  }
  ok(/name="dichDocMm"/.test(fT) && /dichDocMm: fd\.get\('dichDocMm'\)/.test(fT) && /dichDocMm: Number\(cfg\.dichDocMm\) \|\| 0/.test(rT), 'ô "Dịch dọc (mm)" ở ⚙️, lưu qua PUT /may-in, route đưa vào dungLenh');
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
  ok(/trang = TR\.chuanTrang\(b\.trang\); kho = TR\.chuanKho\(b\.kho\);/.test(rT) && /if \(trang\.length > 10\)/.test(rT) && /TR\.dungLenh\(\{ loaiLenh: cfg\.loaiLenh, dpi: cfg\.dpi, kho, xoay180: !!cfg\.xoay180, dichDocMm: Number\(cfg\.dichDocMm\) \|\| 0, soBan: b\.soBan, trang \}\)/.test(rT) && /MI\.guiTheoCauHinh\(cfg, data, \{ hetGioMs: 30000 \}\)/.test(rT),
    '/in-truc-tiep: chuẩn hoá trang + khổ, ≤ 10 trang / yêu cầu, dungLenh theo cấu hình, gửi qua guiTheoCauHinh (30 s)');
  ok(/if \(!cfg\.enabled\) return res\.status\(400\)/.test(rT) && /if \(!cfg\.ip && !cfg\.duongChiaSe\) return res\.status\(400\)/.test(rT), 'chưa bật / chưa khai máy in ⇒ 400 nói rõ');
  ok(!/\/\* .*công thức/.test('') && !/Math\.round\(\(Number\(mm\)/.test(rT), 'routes/temnhan.js không chứa công thức (mọi luật ở utils)');

  console.log('\n=== 5. module.temnhan.js: ảnh từ CHÍNH veTemHtml, lưới một công thức, mã vạch để trống trong ảnh (chạy thật) ===');
  /* v11.65: maVachTrucTiep (lệnh BARCODE của máy in) đã bỏ — mã vạch vẽ lên ảnh bằng veMaVachCanvas (JsBarcode canvas, vạch = số chấm nguyên). */
  const hVt = catHam(fT, 'viTriTemMm'), hGop = catHam(fT, 'gopBit'), hB64 = catHam(fT, 'base64Bytes'), hNd = catHam(fT, 'noiDungMaVach'), hMv = catHam(fT, 'veMaVachCanvas'), hXoay = catHam(fT, 'xoayTrangCanvas');
  ok(hVt && hGop && hB64 && hNd && hMv && hXoay && !/function maVachTrucTiep\(/.test(fT), 'cắt được 6 hàm thuần; maVachTrucTiep đã bỏ', [hVt, hGop, hB64, hNd, hMv, hXoay].map(x => x.length).join(','));
  if (hVt && hGop && hB64 && hNd && hMv && hXoay) {
    /* JsBarcode giả: EAN13 = 95 mô-đun, CODE128 = 11×(n+2)+13 (bộ C khi toàn số chẵn); canvas giả chỉ có width/height. */
    const goiJsBarcode = [];
    const JsBarcodeGia = (cv, nd, o) => { const n = (/^\d+$/.test(nd) && nd.length % 2 === 0) ? nd.length / 2 : nd.length; const mod = o.format === 'EAN13' ? 95 : 11 * (n + 2) + 13; cv.width = mod * o.width; cv.height = o.height + (o.displayValue ? o.fontSize : 0); goiJsBarcode.push(Object.assign({ nd }, o)); };
    const ctx = vm.createContext({ Math, String, Number, Uint8Array, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), so: (v) => Number(v) || 0, giaTriKhoi: (k, dl) => (dl || {})[k.nguon || 'MaVach'],
      window: { JsBarcode: JsBarcodeGia }, JsBarcode: JsBarcodeGia, document: { createElement: () => ({ width: 0, height: 0 }) } });
    /* NGUONG_MUC là hằng ngoài hàm — lấy đúng số đang khai trong module để chạy thật. */
    const nguongMuc = (fT.match(/const NGUONG_MUC = (\d+);/) || [])[1] || '128';
    vm.runInContext('const NGUONG_MUC = ' + nguongMuc + ';\n' + hVt + '\n' + hGop + '\n' + hB64 + '\n' + hNd + '\n' + hMv + '\n' + hXoay + '\n;__r = { viTriTemMm, gopBit, base64Bytes, noiDungMaVach, veMaVachCanvas, xoayTrangCanvas };', ctx);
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
    const r1 = R.veMaVachCanvas({ loai: 'barcode', rong: 30, cao: 10, hienSo: 1 }, { laC128: false, maHoa: '8936241693737', chuHien: '8936241693737' }, 203);
    ok(r1 && r1.modules === 95 && r1.narrow === 2 && r1.dx === 25 && goiJsBarcode.length === 2 && goiJsBarcode[0].width === 1 && goiJsBarcode[0].displayValue === false && goiJsBarcode[1].width === 2 && goiJsBarcode[1].format === 'EAN13' && goiJsBarcode[1].flat === true && goiJsBarcode[1].margin === 0,
      '🔴 veMaVachCanvas EAN-13 khối 30×10 @203: vẽ 2 lần (lần đo TẮT chữ ⇒ 95 mô-đun, rồi vạch 2 chấm), căn giữa dx 25, flat, không lề', JSON.stringify(r1 && { m: r1.modules, n: r1.narrow, dx: r1.dx }));
    ok(goiJsBarcode[1].height === 52 && goiJsBarcode[1].displayValue === true && goiJsBarcode[1].text === '8936241693737', 'cao vạch 52 (chừa 26 chấm chữ), chữ dưới vạch = chuHien');
    ok(goiJsBarcode[1].fontSize === 22, 'v11.70: vạch 190 chấm ⇒ cỡ số giữ 22 (13 số × 0,6 × 22 = 172 < 186)');
    goiJsBarcode.length = 0;
    const r13 = R.veMaVachCanvas({ loai: 'barcode', rong: 13, cao: 10, hienSo: 1 }, { laC128: false, maHoa: '8936241693737', chuHien: '8936241693737' }, 203);
    ok(r13 && r13.narrow === 1 && goiJsBarcode[1].fontSize === 11, '🔴 v11.70: khối 13 mm ⇒ vạch 95 chấm ⇒ cỡ số hạ còn 11 để số KHÔNG rộng hơn vạch (Nguyen: "mã vạch phải dài hơn số")', JSON.stringify(goiJsBarcode[1] && goiJsBarcode[1].fontSize));
    goiJsBarcode.length = 0;
    const r2 = R.veMaVachCanvas({ loai: 'barcode', rong: 20, cao: 10, hienSo: 0 }, { laC128: true, maHoa: '8936241693737/2', chuHien: '8936241693737/2' }, 203);
    ok(r2 && r2.modules === 200 && r2.narrow === 1 && goiJsBarcode[1].format === 'CODE128' && goiJsBarcode[1].displayValue === false && goiJsBarcode[1].height === 78, 'Code 128 "…/2" (200 mô-đun) trong 20 mm ⇒ vạch 1 chấm; không hiện số ⇒ vạch cao 78');
    ok(R.veMaVachCanvas({ loai: 'barcode', rong: 0.5, cao: 10 }, { laC128: false, maHoa: '8936241693737', chuHien: '' }, 203) === null, 'khối < 8 chấm ⇒ null');
    /* xoayTrangCanvas: chạy với canvas giả ghi lại phép biến đổi — kiểm chiều xoay và kích thước. */
    const ghiLai = []; const cvGia = (w, h) => ({ width: w, height: h, getContext: () => ({ fillRect() {}, translate: (x, y) => ghiLai.push(['t', x, y]), rotate: (a) => ghiLai.push(['r', Math.round(a * 180 / Math.PI)]), drawImage: () => ghiLai.push(['d']), set fillStyle(v) {} }) });
    ctx.document.createElement = () => cvGia(0, 0);
    const cN = R.xoayTrangCanvas(cvGia(896, 176), 'ngang');
    ok(cN.width === 176 && cN.height === 896 && JSON.stringify(ghiLai) === '[["t",0,896],["r",-90],["d"]]', '🔴 in NGANG: trang 896×176 ⇒ 176×896, translate(0, 896) rồi rotate −90° (cùng chiều inHangLoat)', JSON.stringify(ghiLai) + ' ' + cN.width + 'x' + cN.height);
    ghiLai.length = 0;
    const c180 = R.xoayTrangCanvas(cvGia(896, 180), 'ngang180');
    ok(c180.width === 184 && c180.height === 896 && JSON.stringify(ghiLai) === '[["t",180,0],["r",90],["d"]]', 'in NGANG 180: rộng 180 đệm lên 184 (bội 8), translate(180, 0) rồi rotate +90°', JSON.stringify(ghiLai));
    const cD = cvGia(896, 176); ok(R.xoayTrangCanvas(cD, 'doc') === cD, 'dọc ⇒ trả nguyên canvas');
  }

  const hVe = (fT.match(/  function veTemHtml\(mau, dl, tuyChon\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(/const mv = noiDungMaVach\(k, dl\);/.test(hVe) && /svgMaVach\(mv\.maHoa, k, mv\.chuHien\)/.test(hVe), 'veTemHtml: mã vạch qua noiDungMaVach; xem trước / in trình duyệt vẫn SVG');
  ok(!/const maHoa = k\.kieuMa === 'code128' \? ghep : goc;/.test(hVe) && !/const ghep = \(k\.ghepMau && goc && stt\)/.test(hVe), 'veTemHtml KHÔNG còn bản riêng của luật ghép mã (một chỗ — §0.2)');
  ok(/if \(o\.maVachTrong && mv\.hopLe\) return '<div style="' \+ chung \+ '"><\/div>';/.test(hVe) && !/const chuRieng = /.test(hVe), 'v11.65: khối mã vạch để TRỐNG hoàn toàn trong ảnh (kể cả xoay, kể cả chữ ghép) — JsBarcode vẽ vạch + chữ (phép kiểm v11.63 đổi theo, §5)');
  const hIn = (fT.match(/  function inHangLoat\(mau, ds\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(/const vt = viTriTemMm\(kho, k\);/.test(hIn) && /const vt = viTriTemMm\(kho, k\);/.test(catHam(fT, 'htmlTrangRaster')), 'inHangLoat (trình duyệt) và htmlTrangRaster (ảnh) cùng viTriTemMm');
  ok(/veTemHtml\(mau, d, \{ px: PX_MM, maVachTrong: true \}\)/.test(catHam(fT, 'htmlTrangRaster')), 'ảnh dựng từ CHÍNH veTemHtml với maVachTrong');
  const hTruc = (fT.match(/  async function inTrucTiep\(mau, ds\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(hTruc.length > 1500, 'cắt được inTrucTiep');
  ok(/const LO_TRANG = 10;/.test(fT) && /if \(lo\.length >= LO_TRANG\) await guiLo\(\);/.test(hTruc) && /apiPost\(API \+ '\/in-truc-tiep', \{ kho: \{ rongMm: kho\.rong, caoMm: kho\.cao, gapMm: kho\.gapGiay, kieuCuon: kho\.kieuCuon \}, soBan: 1, trang: lo \}\)/.test(hTruc),
    'gửi theo lô 10 trang, khổ = khoTrucTiep (đã xoay theo Hướng), khe = khe theo chiều giấy chạy (v11.72: gapGiay — §5)');
  ok(/const Wd = Math\.ceil\(Math\.round\(kho\.rongDoc \* dpi \/ 25\.4\) \/ 8\) \* 8, Hd = Math\.round\(kho\.caoDoc \* dpi \/ 25\.4\);/.test(hTruc) && /tyLe = dpi \/ 96/.test(hTruc) && /scale: tyLe/.test(hTruc), '🔴 ảnh đúng DPI máy in: chấm = mm × dpi / 25,4, bề rộng chia hết cho 8, html2canvas scale = dpi / 96');
  ok(/const h2c = await window\.napHtml2Canvas\(\);/.test(hTruc) && /g\.drawImage\(cv, 0, 0\)/.test(hTruc) && /veMaVachLenTrang\(g, mau, nhom\[i\], kho, dpi\)/.test(hTruc) && /const cx = xoayTrangCanvas\(c2, kho\.huong\);/.test(hTruc) && /gopBit\(cx\.getContext\('2d'\)\.getImageData\(0, 0, cx\.width, cx\.height\)\.data, cx\.width, cx\.height\)/.test(hTruc) && /maVach: \[\]/.test(hTruc),
    '🔴 v11.65: html2canvas → vẽ mã vạch lên trang (JsBarcode) → xoay trang theo Hướng → gopBit; không gửi lệnh BARCODE nữa');
  ok(/kho: \{ rongMm: kho\.rong, caoMm: kho\.cao, gapMm: kho\.gapGiay, kieuCuon: kho\.kieuCuon \}/.test(hTruc) && !/rongMm: kho\.rongDoc/.test(hTruc) && !/gapMm: kho\.gD/.test(hTruc), 'khổ gửi máy in = khổ ĐÃ xoay (kho.rong × kho.cao) + loại cuộn (v11.67); khe KHÔNG còn lấy thẳng K.cách dọc (v11.72)');
  ok(/canhBaoHep/.test(hTruc) && /nới khối mã vạch ≥ 24 mm/.test(hTruc), 'khối mã vạch hẹp (vạch 1 chấm) ⇒ nói ra sau khi in');
  ok(/function veXemHuong\(k\)/.test(fT) && /id="tnXemHuong"/.test(fT) && /veXemHuong\(k\);/.test(fT) && /transform:rotate\(-90deg\);transform-origin:0 0;/.test(catHam(fT, 'veXemHuong')), 'màn Thiết kế: hình tem như lúc ra khỏi máy in theo Hướng (xoay −90 / +90), cập nhật khi đổi Hướng');
  ok(/, SIZE ' \+ kT\.rong \+ ' × ' \+ kT\.cao \+ ' mm/.test(fT) && !/SIZE ' \+ k\.rong \+ /.test(fT), 'dòng khổ trang ghi SIZE đã xoay — v11.71 tính với Hàng/trang 1 (kT), §5');
  ok(/position:fixed;left:0;top:0;z-index:-1;background:#fff/.test(hTruc) && /finally \{ hop\.remove\(\); \}/.test(hTruc), 'hộp dựng ở (0,0) z-index âm (html2canvas chụp ngoài khung nhìn ra trắng), luôn dọn');
  ok(/if \(lenhDL && lenhDL\.lenh && lenhDL\.lenh\.DonHangID\) danhDauDaIn\(\);/.test(hTruc) && /Đã gửi ' \+ daGui \+ ' \/ ' \+ nhom\.length \+ ' trang rồi mới lỗi/.test(hTruc), 'gửi xong đánh dấu đã in (không có nút Huỷ như hộp thoại in); lỗi giữa chừng nói đã in tới đâu');
  ok(/id="tnInTruc"/.test(fT) && /id="tnMayIn"/.test(fT) && /id="tnMayInTT"/.test(fT) && /🖨️ In qua trình duyệt/.test(fT), 'nút 🏷️ In trực tiếp + ⚙️ Máy in tem + dòng trạng thái; nút cũ đổi tên "In qua trình duyệt" (vẫn còn cho iPad)');
  ok(/const c = layDanhSachTemDeIn\(\); if \(c\) inTrucTiep\(c\.mau, c\.ds\)/.test(fT) && /function xemTruoc\(inLuon\) \{\s*\n\s*const c = layDanhSachTemDeIn\(\);/.test(fT) && /inHangLoat\(mau, ds\);/.test(fT), 'xem trước / in trình duyệt / in trực tiếp cùng layDanhSachTemDeIn (giới hạn 300 tem)');
  ok(/name="duongChiaSe"/.test(fT) && /name="xoay180"/.test(fT) && /apiPut\(API \+ '\/may-in', docForm\(\)\)/.test(fT) && /apiPost\(API \+ '\/may-in\/thu', docForm\(\)\)/.test(fT), 'hộp ⚙️: IP / cổng / máy in chia sẻ / loại lệnh / DPI / xoay 180 / bật — lưu PUT /may-in, thử POST /may-in/thu');
  ok(/300 dpi \(HPRT HT330/.test(fT) && /DPI sai là tem in co nhỏ/.test(fT), 'v11.66: ô DPI ghi tên máy (HT330 = 300 dpi) + nhắc DPI sai là tem co 68 % (đo thật 30/12)');
  /* v11.72 — hai phép v11.71 lật ngược (§5): khổ in trực tiếp KHÔNG còn ép Hàng/trang = 1 cứng, mà qua khoTrucTiep theo Hướng. */
  ok(/const kT = khoTrucTiep\(mauSua\);/.test(fT) && !/const kT = khoTrangIn\(Object\.assign\(\{\}, mauSua, \{ SoHangMotTrang: 1 \}\)\);/.test(fT)
    && /mỗi lần kéo giấy ' \+ \(kT\.canhNhau > 1 \? kT\.canhNhau \+ ' tem CẠNH NHAU trên cuộn \(ô ' \+ kT\.oCanhNhau \+ '\)' : 'MỘT tem'\) \+ ', SIZE ' \+ kT\.rong \+ ' × ' \+ kT\.cao \+ ' mm' \+ moTaCuon\(kT\)/.test(fT)
    && !/mỗi HÀNG một trang' \+/.test(fT) && /K\.cách dọc = khe giữa hai tem cạnh nhau/.test(fT) && !/SIZE ' \+ k\.rongDoc/.test(fT) && /function moTaCuon\(k\)/.test(fT) && /tem LIỀN không khe/.test(fT),
    'màn Thiết kế: dòng khổ trang = khoTrucTiep, ghi "N tem CẠNH NHAU trên cuộn (ô …)" + nhắc in ngang lấy Hàng/trang (v11.72 — §5)');
  ok(/const kho = khoTrucTiep\(mau\);/.test(hTruc) && !/const kho = khoTrangIn\(/.test(hTruc), '🔴 v11.72: inTrucTiep dùng khoTrucTiep — v11.71 ép Hàng/trang 1 cả khi in Ngang là chỉ ô giữa cuộn có chữ (§5)');
  ok(/__kiem: \{ khoTrangIn, khoTrucTiep, chiaHang, viTriTemMm, gopBit, base64Bytes, htmlTrangRaster, veMaVachCanvas, veMaVachLenTrang, xoayTrangCanvas, noiDungMaVach, inTrucTiep \}/.test(fT), 'export __kiem cho trang thử (+ khoTrucTiep)');

  ok(/const kieuCuon = mau\.KieuCuon === 'lien' \|\| mau\.KieuCuon === 'vach' \? mau\.KieuCuon : 'khe';/.test(fT) && /huong, kieuCuon, donLe, moiTrang/.test(fT), 'v11.67: khoTrangIn trả kieuCuon');
  {
    /* v11.69: tem liền ⇒ khe dọc trong trang = 0 (chạy thật khoTrangIn). */
    const hKho = catHam(fT, 'khoTrangIn');
    const cK = vm.createContext({ Math }); vm.runInContext('const so = (v) => Number(v) || 0;\n' + hKho + '\n;__k = khoTrangIn;', cK);
    const kLien = cK.__k({ RongMm: 40, CaoMm: 40, SoTemMotHang: 1, SoHangMotTrang: 3, GapDocMm: 3, KieuCuon: 'lien' });
    const kKhe = cK.__k({ RongMm: 40, CaoMm: 40, SoTemMotHang: 1, SoHangMotTrang: 3, GapDocMm: 3, KieuCuon: 'khe' });
    ok(kLien.gD === 0 && kLien.caoDoc === 120 && kKhe.gD === 3 && kKhe.caoDoc === 126, '🔴 v11.69: tem liền 3 hàng/trang ⇒ hàng cách đúng 40 (trang 120), có khe ⇒ 126 như cũ', JSON.stringify([kLien.gD, kLien.caoDoc, kKhe.gD, kKhe.caoDoc]));
    ok(/K\.cách dọc không áp dụng/.test(fT), 'dòng khổ trang nói rõ K.cách dọc không áp dụng với tem liền nhiều hàng');
    /* v11.72 (Nguyen 30/12: "tối thiểu tôi in 3 tem. 3 ô 1 hàng cần có chữ"; cuộn 3 tem cạnh nhau, tem 40×30 in NGANG như BarTender Page 40×90
       Rows 3 Landscape): khoTrucTiep chạy thật — một lần kéo giấy = một tem theo chiều giấy × số tem cạnh nhau. */
    const hTT = catHam(fT, 'khoTrucTiep');
    ok(hTT.length > 200, 'cắt được khoTrucTiep', String(hTT.length));
    if (hTT) {
      vm.runInContext(hTT + '\n;__t = khoTrucTiep;', cK);
      const cuon = { RongMm: 40, CaoMm: 30, LeTrenMm: 0, LeTraiMm: 0, GapNgangMm: 3, GapDocMm: 2, KieuCuon: 'khe' };
      const tN = cK.__t(Object.assign({}, cuon, { SoTemMotHang: 1, SoHangMotTrang: 3, HuongTrang: 'ngang' }));
      ok(tN.rong === 94 && tN.cao === 40 && tN.canhNhau === 3 && tN.moiTrang === 3 && tN.N === 1 && tN.R === 3 && tN.gapGiay === 3 && tN.oCanhNhau === 'Hàng/trang',
        '🔴 v11.72 in NGANG, Tem/hàng 1 × Hàng/trang 3 (BarTender Page 40×90 Rows 3 Landscape): SIZE 94 × 40, 3 tem cạnh nhau, khe giấy = K.cách ngang', JSON.stringify(tN));
      const tN2 = cK.__t(Object.assign({}, cuon, { SoTemMotHang: 3, SoHangMotTrang: 1, HuongTrang: 'ngang' }));
      ok(tN2.rong === 94 && tN2.cao === 40 && tN2.canhNhau === 3 && tN2.oCanhNhau === 'Tem/hàng', 'in NGANG, Hàng/trang 1 mà Tem/hàng 3 ⇒ vẫn 3 tem cạnh nhau (lấy Tem/hàng) — không bắt đổi ô', JSON.stringify(tN2));
      const tN3 = cK.__t(Object.assign({}, cuon, { SoTemMotHang: 3, SoHangMotTrang: 3, HuongTrang: 'ngang180' }));
      ok(tN3.rong === 94 && tN3.cao === 40 && tN3.canhNhau === 3 && tN3.huong === 'ngang180' && tN3.N === 1, 'in NGANG 180, 3 × 3 ⇒ 3 cạnh nhau (Hàng/trang), Tem/hàng ép 1', JSON.stringify(tN3));
      const tD = cK.__t(Object.assign({}, cuon, { SoTemMotHang: 3, SoHangMotTrang: 3, HuongTrang: 'doc' }));
      ok(tD.rong === 126 && tD.cao === 30 && tD.canhNhau === 3 && tD.R === 1 && tD.gapGiay === 2 && tD.oCanhNhau === 'Tem/hàng', 'in DỌC 3 × 3 ⇒ SIZE 126 × 30 (cạnh nhau = Tem/hàng, Hàng/trang ép 1 như v11.71), khe giấy = K.cách dọc', JSON.stringify(tD));
      const tD1 = cK.__t(Object.assign({}, cuon, { SoTemMotHang: 1, SoHangMotTrang: 3, HuongTrang: 'doc' }));
      ok(tD1.rong === 40 && tD1.cao === 30 && tD1.canhNhau === 1 && tD1.moiTrang === 1, 'in DỌC 1 × 3 ⇒ 40 × 30, một tem mỗi lần kéo', JSON.stringify(tD1));
      ok(/const g = \(k\.gapGiay != null \? k\.gapGiay : k\.gD\) \|\| 2;/.test(catHam(fT, 'moTaCuon')), 'moTaCuon ghi GAP theo chiều giấy chạy (gapGiay), lùi về gD khi gọi với khoTrangIn');
    }
  }
  ok(/<select id="tnKieuCuon">/.test(fT) && /value="lien"/.test(fT) && /value="vach"/.test(fT) && /ganDoi\('tnKieuCuon', nho\(\(e\) => \{ mauSua\.KieuCuon = e\.target\.value; capNhatKhoTrang\(\); \}\)\);/.test(fT), 'v11.67: ô "Cuộn tem" (khe / liền / vạch đen) ở Khổ tem, đổi là dòng khổ trang đổi');
  ok((fT.match(/VienTem: 1, KieuCuon: 'khe', khoi: \[\]/g) || []).length === 2, 'v11.67: mẫu mới mặc định có khe (hai chỗ tạo mẫu)');
  {
    const uB = doc('backend', 'utils', 'temNhan.js');
    ok(/const KIEU_CUON = \['khe', 'lien', 'vach'\];/.test(uB) && /KieuCuon: KIEU_CUON\.indexOf\(v\.KieuCuon\) !== -1 \? v\.KieuCuon : 'khe'/.test(uB) && /KieuCuon: KIEU_CUON\.indexOf\(trang\.kieuCuon\) !== -1 \? trang\.kieuCuon : 'khe'/.test(uB)
      && /trang: \{ soHang: mau\.SoHangMotTrang, huong: mau\.HuongTrang, kieuCuon: mau\.KieuCuon \}/.test(uB), 'v11.67 backend: KieuCuon chuẩn hoá + lưu/đọc trong DuLieuJson.trang (không cột mới)');
    try {
      const TN = require('./temNhan');
      const khoi1 = [{ id: 't1', loai: 'text', x: 2, y: 1, rong: 20, cao: 5, cuChuPt: 9, chuTinh: 'x' }];
      ok(TN.chuanHoaMau({ TenMau: 'x', RongMm: 40, CaoMm: 30, KieuCuon: 'lien', khoi: khoi1 }).mau.KieuCuon === 'lien' && TN.chuanHoaMau({ TenMau: 'x', RongMm: 40, CaoMm: 30, KieuCuon: 'bay', khoi: khoi1 }).mau.KieuCuon === 'khe', 'chuanHoaMau: lien giữ, lạ ⇒ khe');
      const r = TN.mauTuDong({ MauTemID: 1, TenMau: 'x', RongMm: 40, CaoMm: 30.5, SoTemMotHang: 1, LeTrenMm: 0, LeTraiMm: 0, GapNgangMm: 0, GapDocMm: 0, BoGocMm: 0, DuLieuJson: JSON.stringify({ khoi: khoi1, trang: { soHang: 1, huong: 'doc', kieuCuon: 'lien' } }) });
      ok(r.KieuCuon === 'lien' && r.CaoMm === 30.5, 'mauTuDong đọc kieuCuon; mẫu cũ (không có) ⇒ khe: ' + TN.mauTuDong({ MauTemID: 2, TenMau: 'y', RongMm: 40, CaoMm: 30, SoTemMotHang: 1, DuLieuJson: JSON.stringify(khoi1) }).KieuCuon);
    } catch (e) { ok(false, 'chạy thật chuanHoaMau / mauTuDong', e.message); }
  }

  console.log('\n=== 6. html2canvas: MỘT bộ nạp ở common.js; module.zalo uỷ quyền ===');
  ok(/^function napHtml2Canvas\(\) \{/m.test(fC) && /cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas\/1\.4\.1\/html2canvas\.min\.js/.test(fC) && !/unpkg|jsdelivr/.test(fC.slice(fC.indexOf('function napHtml2Canvas'))), 'common.js: napHtml2Canvas nạp từ cdnjs');
  ok(/const napHtml2Canvas = \(\) => \(typeof window\.napHtml2Canvas === 'function'/.test(fZ) && !/html2canvas\.min\.js/.test(fZ) && (fZ.match(/napHtml2Canvas\(\)/g) || []).length === 2, 'module.zalo: uỷ quyền window.napHtml2Canvas, không còn URL riêng; "napHtml2Canvas()" đúng 2 lần (kiem_phan_bo_vip đếm)');

  console.log('\n=== 7. ?v= hai trang + .bat ===');
  /* v11.64: module.temnhan.js bump riêng (nhắc điều kiện in qua trình duyệt); common.js / module.zalo.js vẫn 11.63. */
  for (const [f, v] of [['common.js', '11.63'], ['module.temnhan.js', '11.78'], ['module.zalo.js', '11.63']]) {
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
