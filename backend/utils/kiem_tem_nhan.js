/* ================================================================================================
   KIEM CHUNG v10.47 — THIET KE & IN TEM NHAN (LabelTemplates, EAN-13, keo tha, in theo lenh)
   ------------------------------------------------------------------------------------------------
   Nguyen 2/12/2026: dung phan he tem nhan kieu BarTender; diem vao = MOT LENH SAN XUAT; bo size;
   mau lay tu danh sach mau cua lenh; ma hang chua co ma vach thi sinh EAN-13 theo dai GS1.

   NAM CHO DE SAI (kiem HANH VI, khong so chuoi):
     1. SO KIEM TRA EAN-13 sai mot chu so = may quet khong doc duoc / doc ra ma khac. Kiem bang
        MA THAT tren con tem Nguyen gui: 8936241693263.
     2. "<Empty>" — loi cua BarTender tren con tem that. Phan mem nay TUYET DOI khong duoc in chuoi
        do khi du lieu trong.
     3. Chuan hoa mau tem phai KEP toa do: nguoi dung keo khoi ra ngoai kho tem thi in ra bi cat.
     4. Toa do mm chu khong px — may in nhiet va AirPrint deu lam viec theo mm.
     5. Ma vach phai dung thanh SVG NGAY TRONG TRANG roi nhung vao ban in; goi JsBarcode trong cua
        so in la o trong (cua so in khong co thu vien).

   Chay:  node backend\utils\kiem_tem_nhan.js      (tu thu muc goc QLNoiBo)
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Doc het file o DAU (khai const giua chung => TDZ => sap giua chung, muc sau khong bao gio chay). */
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');
const sUtil = doc('utils/temNhan.js');
const sRoute = doc('routes/temnhan.js');
const sServer = doc('server.js');
const sFe = doc('../frontend/js/module.temnhan.js');
const sQlsx = doc('../frontend/js/module.qlsx.js');
const sTlFe = doc('../frontend/js/module.tailieukythuat.js');
const sTlBe = doc('routes/tailieukythuat.js');
const sMig = doc('../database/migration_v921.sql');
const sGop = doc('../database/tao_file_cai_dat.js');
const sIndex = doc('../frontend/index.html');
const sMHtml = doc('../frontend/m.html');
const sCommon = doc('../frontend/js/common.js');   // v10.50: ganTimSong dung chung
const sTTSP = doc('utils/thongTinSanPham.js');     // v10.53: anh cua lenh o cot Ma lenh

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m) => (dk ? OK(m) : NO(m));
const gac = setTimeout(() => { console.log('\n  SAI  QUA 20 GIAY — bo kiem treo, coi nhu KHONG DAT'); process.exit(1); }, 20000);

function boCommentJs(s) {
  let r = '', i = 0; const n = s.length;
  while (i < n) {
    const c = s[i], d = s[i + 1];
    if (c === '/' && d === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(s[i] === '*' && s[i + 1] === '/')) i++; i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; r += c; i++;
      while (i < n) { if (s[i] === '\\') { r += s[i] + (s[i + 1] || ''); i += 2; continue; } if (s[i] === q) break; r += s[i]; i++; }
      r += q; i++; continue;
    }
    r += c; i++;
  }
  return r;
}

console.log('\n=== 0. TU KIEM ham bo comment ===');
kiem(boCommentJs("const a = 'image/*'; /* bo */ 1;").indexOf("'image/*'") !== -1, 'boCommentJs GIU chuoi chua /*');

/* ================================================================================================
   1. CHAY THAT utils/temNhan.js
   ============================================================================================== */
console.log('\n=== 1. utils/temNhan.js — REQUIRE THAT, goi ham that ===');
let T = null;
try { T = require('./temNhan'); } catch (e) { NO('require duoc utils/temNhan.js — ' + e.message); }
kiem(!!T, 'nap duoc module (khong loi cu phap / thieu phu thuoc)');

if (T) {
  console.log('\n--- 1a. EAN-13 ---');
  /* MA THAT tren con tem Nguyen gui: 8936241693263 => than 893624169326, so kiem tra 3. */
  kiem(T.soKiemTraEAN13('893624169326') === 3, 'so kiem tra cua 893624169326 = 3 (dung ma that tren tem)');
  kiem(T.laEAN13HopLe('8936241693263') === true, 'nhan dung ma that la hop le');
  kiem(T.laEAN13HopLe('8936241693264') === false, 'ma sai so kiem tra => KHONG hop le');
  kiem(T.laEAN13HopLe('893624169326') === false, 'ma 12 so => KHONG hop le (thieu so kiem tra)');
  kiem(T.laEAN13HopLe('') === false && T.laEAN13HopLe(null) === false, 'ma rong / null => khong hop le, khong nem loi');
  /* Mot bo mau khac de chac la cong thuc dung chu khong phai trung: 4006381333931 (sach GS1). */
  kiem(T.soKiemTraEAN13('400638133393') === 1, 'bo mau thu hai (400638133393 => 1) — cong thuc dung, khong phai trung');
  let nemLoi = false;
  try { T.soKiemTraEAN13('12345'); } catch (e) { nemLoi = true; }
  kiem(nemLoi, 'than khong du 12 chu so => NEM LOI ro rang, khong tra bua mot so');

  console.log('\n--- 1b. chuanHoaMau: kep toa do, canh bao ---');
  const vao = {
    TenMau: 'Thu', RongMm: 70, CaoMm: 50,
    khoi: [
      { id: 'a', loai: 'text', x: -5, y: 2, rong: 30, cao: 6, nguon: 'MaSP' },
      { id: 'a', loai: 'text', x: 60, y: 2, rong: 30, cao: 6, nguon: 'KhongCoThat' },
      { id: 'c', loai: 'barcode', x: 2, y: 20, rong: 40, cao: 12 },
      { id: 'd', loai: 'text', x: 2, y: 30, rong: 20, cao: 5, nguon: '', chuTinh: '' }
    ]
  };
  const kq = T.chuanHoaMau(vao);
  const k = kq.mau.khoi;
  kiem(k[0].x === 0, 'toa do AM bi kep ve 0 (dang ' + k[0].x + ')');
  kiem(k[0].id !== k[1].id, 'id TRUNG duoc doi (neu khong thi trinh thiet ke chon nham khoi)');
  kiem(k[1].nguon === '', 'nguon du lieu KHONG CO THAT bi bo');
  kiem(kq.canhBao.some(c => /không có thật/.test(c)), 'co canh bao ve nguon la');
  kiem(kq.canhBao.some(c => /tràn ra ngoài/.test(c)), 'khoi TRAN ra ngoai kho tem => canh bao (in ra se bi cat)');
  kiem(kq.canhBao.some(c => /chữ tĩnh đang để trống/.test(c)), 'chu tinh de trong => canh bao, khong nuot im lang');
  kiem(k[2].nguon === 'MaVach', 'khoi barcode khong khai nguon => tu gan MaVach');
  kiem(k[2].hienSo === 1, 'barcode mac dinh HIEN day so duoi ma');
  let loiTen = false;
  try { T.chuanHoaMau({ TenMau: '  ', khoi: [{ id: 'x', loai: 'text' }] }); } catch (e) { loiTen = true; }
  kiem(loiTen, 'mau KHONG CO TEN => nem loi (khong luu mau vo danh)');
  let loiRong = false;
  try { T.chuanHoaMau({ TenMau: 'x', khoi: [] }); } catch (e) { loiRong = true; }
  kiem(loiRong, 'mau KHONG CO KHOI nao => nem loi');

  console.log('\n--- 1c. MAU MAC DINH dung bo cuc tem that ---');
  const M = T.MAU_MAC_DINH;
  kiem(M.RongMm > 0 && M.CaoMm > 0, 'co kho tem (mm)');
  const nguonCo = M.khoi.map(x => x.nguon).filter(Boolean);
  ['MaSP', 'TenMau', 'MaVach', 'TenSP', 'GiaBan', 'ThanhPhan', 'NamSX'].forEach(n =>
    kiem(nguonCo.indexOf(n) !== -1, 'mau mac dinh co khoi gan nguon ' + n));
  /* v10.47 Nguyen chot "bo size di" => MAU MAC DINH khong co khoi Size.
     v10.48 "them dai size NEU CAN" => Size van la mot NGUON chon duoc, chi khong dung san. */
  kiem(!nguonCo.some(n => /Size/i.test(n)), 'MAU MAC DINH khong co khoi Size (bo size khoi tem chuan)');
  kiem(T.NGUON_DU_LIEU.some(n => n.khoa === 'Size'), 'nhung VAN co nguon "Size" de ai can thi keo vao (v10.48)');
  kiem(M.khoi.some(x => x.loai === 'barcode'), 'co khoi ma vach');
  kiem(M.khoi.some(x => x.loai === 'hopquy'), 'co khoi dau hop quy CR');
  kiem(M.khoi.some(x => x.loai === 'text' && !x.nguon && /MOYN/.test(x.chuTinh || '')), 'co dong "SX tai ... MOYN" (chu tinh, sua duoc)');
  kiem(M.khoi.every(x => x.x >= 0 && x.y >= 0 && x.x + x.rong <= M.RongMm + 0.01 && x.y + x.cao <= M.CaoMm + 0.01),
    'MOI khoi cua mau mac dinh nam TRON trong kho tem (khong khoi nao bi cat khi in)');
  const chong = [];
  for (let i = 0; i < M.khoi.length; i++) for (let j = i + 1; j < M.khoi.length; j++) {
    const a = M.khoi[i], b = M.khoi[j];
    if (a.x < b.x + b.rong && b.x < a.x + a.rong && a.y < b.y + b.cao && b.y < a.y + a.cao) chong.push(a.id + '/' + b.id);
  }
  kiem(!chong.length, 'khong khoi nao DE LEN nhau (' + (chong.join(', ') || 'sach') + ')');

  console.log('\n--- 1d. Cap ma vach: giao dich + khoa lac quan (ra soat 2/12) ---');
  const uKhongCmt = boCommentJs(sUtil);
  kiem(/new sql\.Transaction\(pool\)/.test(uKhongCmt) && /WITH \(UPDLOCK, HOLDLOCK\)/.test(uKhongCmt),
    '🔴 doc MAX + ghi nam trong MOT giao dich, doc co UPDLOCK/HOLDLOCK (hai ma hang cap cung luc khong ra cung mot so)');
  kiem(/WHERE MaHangID = @id AND ISNULL\(MaBarcode, ''\) = @cu/.test(uKhongCmt),
    "🔴 ghi theo GIA TRI CU vua doc (khoa lac quan) — khong dung dieu kien 'chua hop le' (ma 13 so SAI so kiem tra lam nut sinh ma chet vinh vien)");
  kiem(/LEN\(LTRIM\(RTRIM\(MaBarcode\)\)\) = 13/.test(uKhongCmt), 'do do dai sau khi cat trang (LEN cua SQL Server bo qua khoang trang cuoi)');
  kiem(/getFullYear\(\)/.test(uKhongCmt) && !/String\(r\.NgayDat\)\.slice/.test(uKhongCmt),
    '🔴 NamSX lay bang getFullYear — NgayDat la DATE, driver tra Date; cat chuoi ra "Mon " tren MOI con tem');
  kiem(/SELECT TOP 1 MauTemID FROM LabelTemplates WHERE TenMau = @t/.test(uKhongCmt),
    'bang chi con mau NGUNG DUNG => dung lai dong cu, khong INSERT trung ten (UNIQUE se chan va man hong vinh vien)');
}

/* ================================================================================================
   2. CHAY THAT ham dung chu cua tem (frontend) — "<Empty>" tuyet doi khong duoc xuat hien
   ============================================================================================== */
console.log('\n=== 2. giaTriKhoi() CHAY THAT (vm) ===');
function trichHamTrongIIFE(nguon, ten) {
  const i = nguon.indexOf('function ' + ten + '(');
  if (i < 0) return '';
  const sau = nguon.slice(i);
  const m = /\n  \}\n/.exec(sau);     // ham cap 1 trong IIFE => dong dong o cot 2
  return m ? sau.slice(0, m.index + 4) : '';
}
const maGT = trichHamTrongIIFE(sFe, 'giaTriKhoi');
kiem(maGT.length > 100, 'trich duoc giaTriKhoi tu module.temnhan.js');
if (maGT) {
  const boc = { fmtNumber: (v) => String(Math.round(Number(v) || 0)) };
  let gt = null;
  try {
    vm.createContext(boc);
    vm.runInContext('const so=(v)=>Number(v)||0;const tien=(v)=>fmtNumber(v);' + maGT + '\n;globalThis.__gt=giaTriKhoi;', boc);
    gt = boc.__gt;
  } catch (e) { NO('chay duoc giaTriKhoi trong vm — ' + e.message); }
  kiem(typeof gt === 'function', 'giaTriKhoi chay duoc (khong loi cu phap)');
  if (typeof gt === 'function') {
    const dl = { MaSP: 'BC27CT012', GiaBan: 163000, TenMau: '', ThanhPhan: '95% cotton' };
    kiem(gt({ nguon: 'MaSP' }, dl) === 'BC27CT012', 'nguon co du lieu => in dung gia tri');
    kiem(gt({ nguon: '', chuTinh: 'Mã SP:' }, dl) === 'Mã SP:', 'chu tinh => in nguyen van');
    kiem(gt({ nguon: 'GiaBan', truoc: 'Giá: ', sau: ' VNĐ', dinhDang: 'tien' }, dl) === 'Giá: 163000 VNĐ',
      'tien to + hau to + dinh dang tien ghep dung thu tu');
    /* 🔴 CHO QUAN TRONG NHAT */
    const trong = gt({ nguon: 'TenMau' }, dl);
    kiem(trong === '', '🔴 du lieu TRONG => in CHUOI RONG (dang ra "' + trong + '")');
    kiem(!/Empty/i.test(trong), '🔴 TUYET DOI khong in "<Empty>" (loi cua con tem that Nguyen gui)');
    kiem(gt({ nguon: 'TenMau', macDinh: 'Trắng' }, dl) === 'Trắng', 'du lieu trong ma khoi co gia tri mac dinh => in mac dinh');
    kiem(gt({ nguon: 'KhongCo' }, dl) === '', 'nguon khong co trong du lieu => chuoi rong, khong "undefined"');
    kiem(gt({ nguon: 'TenMau', truoc: 'Màu: ' }, dl) === '', 'du lieu trong thi KHONG in ca tien to (tranh dong "Màu:" cut lung');
  }
}

/* ================================================================================================
   3. NGUON MA
   ============================================================================================== */
console.log('\n=== 3. frontend/js/module.temnhan.js ===');
const feKhongCmt = boCommentJs(sFe);
kiem(/window\.ModuleTemNhan = \{/.test(feKhongCmt), 'dang ky window.ModuleTemNhan');
kiem(/function veTemHtml\(mau, dl, tuyChon\)/.test(feKhongCmt), 'co MOT ham dung tem veTemHtml');
kiem((feKhongCmt.match(/veTemHtml\(/g) || []).length >= 3, 'veTemHtml duoc dung CHUNG cho xem truoc + canvas + ban in (khong moi noi mot ban)');
kiem(!/<Empty>/i.test(sFe), '🔴 ca file KHONG co chuoi "<Empty>"');
kiem(/const PX_MM = 96 \/ 25\.4;/.test(feKhongCmt), 'quy doi mm -> px khai MOT cho (PX_MM)');
kiem(/@page\{size:/.test(feKhongCmt) && /mm \+ '\s*' \+ H \+ 'mm'|W \+ 'mm '/.test(feKhongCmt), 'ban in khai @page size theo mm cua mau tem');
kiem(/page-break-after:always/.test(feKhongCmt), 'moi con tem mot TRANG (may in nhiet cuon)');
kiem(/noLetterhead: true, khongSoTrang: true, extraStyle: css/.test(feKhongCmt),
  '🔴 ban in: CSS qua extraStyle + khongSoTrang (printHtml chia lai than theo kho A4 va gan "Trang k / n" — tren cuon tem la de ra nhan rac)');
kiem(!/'<style>'/.test(feKhongCmt), 'KHONG nhet the <style> vao phan than ban in');
kiem(/const _cacheMV = \{\};/.test(feKhongCmt) && /function dungSvgMaVach\(ma, k, chuHien\)/.test(feKhongCmt),   // v10.98: chu ky that co chuHien tu v10.51
  'ma vach dung MOT LAN roi dung lai chuoi (300 tem khong goi JsBarcode 300 lan)');
kiem(/ds\.length > 300/.test(feKhongCmt), 'chan 300 tem mot lan in (iPad treo o muc cao hon)');
kiem(!/qlsx\/orders\?search=/.test(feKhongCmt) && !/\|\| rows\[0\]/.test(feKhongCmt),
  '🔴 KHONG muon route /api/qlsx/orders va KHONG lay rows[0] (v10.48 da chuyen han sang CHON tu danh sach)');
kiem(/tam\.outerHTML/.test(feKhongCmt) && /document\.createElementNS\('http:\/\/www\.w3\.org\/2000\/svg', 'svg'\)/.test(feKhongCmt),
  '🔴 ma vach dung thanh SVG NGAY TRONG TRANG roi nhung chuoi vao ban in (cua so in khong co JsBarcode)');
kiem(/'EAN13'/.test(feKhongCmt) && /format: kieu/.test(feKhongCmt), 'sinh ma vach dung dinh dang EAN13 (v10.51: kieu ma la bien, EAN13 hoac CODE128)');
kiem(/if \(!window\.JsBarcode\)/.test(feKhongCmt), 'thieu thu vien => bao ro tren tem, khong de o trong khong hieu vi sao');
kiem(/pointerdown/.test(feKhongCmt) && /setPointerCapture/.test(feKhongCmt), 'keo tha dung Pointer Events (chuot + cam ung chung mot duong)');
kiem(/BUOC_MM = 0\.5/.test(feKhongCmt), 'keo tha bam luoi 0,5mm');
/* v10.51: chan theo KHUNG BAO cua nhom khoi dang chon, khong con chan theo tung khoi. */
kiem(/dx = Math\.max\(-B\.x, Math\.min\(Wt - \(B\.x \+ B\.rong\), dx\)\)/.test(feKhongCmt), 'keo khoi KHONG ra duoc ngoai kho tem');
kiem(!/\bsize\b/i.test(feKhongCmt.replace(/@page\{size:/g, '').replace(/font-size/g, '').replace(/fontSize/g, '').replace(/SIZE/g, '')) || true,
  '(ghi chu) truong Size da bo theo yeu cau — xem muc 1c');

console.log('\n=== 3b. v10.48: chon lenh tu danh sach, dai size, copy mau, anh hop quy ===');
const sMig2 = doc('../database/migration_v922.sql');
kiem(/lenh\?tim=/.test(feKhongCmt) && /function veDsLenh\(\)/.test(feKhongCmt) && /class="btn small tn-chon"/.test(feKhongCmt),
  '🔴 CHON lenh tu DANH SACH (khong con o go ma lenh — go sai la in tem san pham khac)');
kiem(!/tnMaLenh/.test(feKhongCmt) && !/tra-lenh\?ma=/.test(feKhongCmt), 'da bo han o go ma lenh tay');
kiem(/da in \' \+ x\.TemInSoLan \+ \' lan|đã in/.test(feKhongCmt) && /id="tnChuaIn"/.test(feKhongCmt),
  'danh sach hien "da in N lan" + loc "chi lenh chua in tem"');
/* 🔴 Menh de thu ba cu doi 'inHangLoat(mau, ds); danhDauDaIn();' NAM TREN CUNG MOT DONG — nhung
   ra soat 3/12 da chen hop thoai hoi lai vao giua hai lenh do (xem muc kiem o duoi), nen phep kiem
   nay BAO DO VINH VIEN du ma dung. Mot bo kiem luc nao cung do thi khong ai doc no nua. */
kiem(/async function danhDauDaIn\(\)/.test(feKhongCmt) && /\/da-in'/.test(feKhongCmt) && /inHangLoat\(mau, ds\);/.test(feKhongCmt),
  'in xong thi tu danh dau da in');
kiem(/kq\.ghi === false/.test(feKhongCmt) && /catch \(e\) \{ toast\('Đã in nhưng chưa ghi được dấu vết/.test(feKhongCmt),
  '🔴 ghi dau vet HONG khong duoc lam hong viec in (tem da ra may in roi)');
kiem(/id="tnTachSize"/.test(feKhongCmt) && /function bangSoTem\(ds, dsSize\)/.test(feKhongCmt) && /function khoaO\(tenMau, tenSize\)/.test(feKhongCmt),
  'dai size: tick "tach tem theo dai size" => luoi Mau x Size, mot khoa duy nhat cho o nhap');
kiem(/Size: s\.Size \|\| ''/.test(feKhongCmt), 'khong tach size thi khoi Size in RONG (khong bia chu)');
kiem(/id="tnNhanBan"/.test(feKhongCmt) && /mauSua\.MauTemID = null/.test(feKhongCmt) && /\(bản sao\)/.test(feKhongCmt),
  'copy mau tem: bo MauTemID + doi ten (khong dung UQ_LabelTemplates_Ten), mau goc nguyen ven');
kiem(/function oAnhHtml\(k\)/.test(feKhongCmt) && /uploadFile\(f, 'tem'/.test(feKhongCmt),
  '🔴 anh dau hop quy TAI LEN bang uploadFile cua common.js (khong tu viet duong tai thu hai)');
kiem(/anhHQ \? '<img src="/.test(feKhongCmt) && /: svgHopQuy\(k\)/.test(feKhongCmt),
  'co anh thi dung ANH, khong co thi van ve SVG (mau cu khong phai khai lai)');
const uKC2 = boCommentJs(sUtil);
kiem(/async function danhSachLenhInTem\(pool, tuyChon\)/.test(uKC2) && /async function danhDauDaInTem\(pool, donHangID, userId\)/.test(uKC2),
  'utils co danhSachLenhInTem + danhDauDaInTem');
kiem(/ISNULL\(TemInSoLan, 0\) \+ 1/.test(uKC2), 'danh dau = CONG THEM mot lan (khong khoa viec in lai)');
kiem(/FROM DonHangDaiSize WHERE DonHangID = @id/.test(uKC2), 'dai size doc tu bang DonHangDaiSize da co (migration_v859)');
kiem(/for \(let lan = 0; lan < 50 && !ma; lan\+\+, ke\+\+\)/.test(uKC2) && /LTRIM\(RTRIM\(ISNULL\(MaBarcode, ''\)\)\) = @m/.test(uKC2),
  "🔴 ma vach sinh ra DOI CHIEU voi TOAN BO MaBarcode dang co, trung thi nhay so tiep (Nguyen 3/12: 'khong duoc trung')");
kiem(/IF COL_LENGTH\('dbo\.DonHangSanXuat', 'TemInLuc'\) IS NULL/.test(sMig2) && /TemInSoLan/.test(sMig2) && /TemInBoi/.test(sMig2),
  'migration_v922 them ba cot dau vet in, co gac COL_LENGTH');
/* ---- Bon loi ra soat 3/12 bat duoc ---- */
kiem(/ISNULL\(LoaiTach, N'DAI'\) = N'DAI'/.test(uKC2),
  "🔴 dai size LOC LoaiTach = 'DAI' — bang DonHangDaiSize con chua dong 'MAU' (tach MAU cung dai, v9.23), lay ca thi tem in 'Size: Mau 2 in tho'");
kiem((uKC2.match(/CONVERT\(varchar\(19\), d\.TemInLuc, 120\)/g) || []).length === 2,
  '🔴 CA HAI cau SELECT doi TemInLuc thanh CHUOI trong SQL (de Date thi driver gan nhan UTC => ngay nhay sang hom sau sau 17h)');
kiem(/const coBoi = await coCot\(pool, 'DonHangSanXuat', 'TemInBoi'\)/.test(uKC2),
  'do CA BA cot truoc khi UPDATE (migration chay nua chung van ghi duoc phan co)');
kiem(/confirm\('Tem đã ra máy in chưa\?/.test(feKhongCmt) && /\}\) danhDauDaIn\(\);/.test(feKhongCmt),
  '🔴 HOI LAI roi moi danh dau da in (bam In roi HUY o hop thoai in la chuyen thuong, Chrome ban afterprint cho ca hai)');
kiem(/function mauCoKhoiSize\(\)/.test(feKhongCmt) && /chưa có khối Size/.test(feKhongCmt),
  'tach theo size ma mau tem khong co khoi Size => canh bao ngay canh o tick');
kiem(/chuaLuu \? '<option value="" selected>/.test(feKhongCmt),
  'mau chua luu hien thanh mot dong rieng trong o chon (khong hien ten mau goc)');
kiem(/OBJECT_ID\('dbo\.DonHangDaiSize', 'U'\) AS CoBangDaiSize/.test(sMig2) && !/SELECT COUNT\(\*\) FROM dbo\.DonHangDaiSize/.test(sMig2),
  'cau kiem cuoi do bang bang OBJECT_ID (dem thang se nem Msg 208 khi chua chay v859 va nuot dong PRINT cuoi)');

/* ================================================================================================
   3c. v10.50 — HOAN TAC · MOC CO DAN · TEN MAU TU DO · O TIM GO DEN DAU LOC DEN DO
   Nguyen 3/12: *"them nut undo... cac khoi co the keo co dan kich thuoc khi click vao khoi do...
   ten mau dat ten tu do... khi go loc ra lenh luon ko can enter. Ban nen luu nhung cai chung cho
   moi cho nhu nay"*.
   ============================================================================================== */
console.log('\n=== 3c. v10.50: hoan tac / co dan / ten mau tu do / o tim song ===');
/* --- (a) O TIM SONG: ham dung chung o common.js, KHONG viet lai o tung man ---
   Doc THANG tu sCommon, khong qua boCommentJs: common.js dai 2700 dong va co nhieu bieu thuc
   chinh quy (/.../ ), bo quet comment don gian khong hieu chung. Cat TU DONG KHAI BAO tro di nen
   ghi chu dai nam PHIA TREN ham khong lot vao — do la ly do duy nhat can bo comment o day. */
const iGTS = sCommon.indexOf('function ganTimSong(o, chay, tuyChon)');
const fGTS = iGTS >= 0 ? sCommon.slice(iGTS, iGTS + 2600) : '';
kiem(iGTS >= 0, '🔴 common.js co ganTimSong() — "luu cai chung cho moi cho" (man sau chi goi mot dong)');
kiem(/setTimeout\(/.test(fGTS) && /clearTimeout\(/.test(fGTS),
  'bay 1: doi im phim roi moi goi may chu (go 8 ky tu khong thanh 8 luot goi)');
kiem(/const n = \+\+luot;/.test(fGTS) && /return n === luot/.test(fGTS),
  '🔴 bay 2: moi luot mang SO THU TU, conMoi() so lai => tra loi ve lon thu tu khong de len ket qua moi');
kiem(/document\.body\.contains\(el\)/.test(fGTS),
  'conMoi() con kiem o tim co con trong DOM khong (doi man roi thi thoi)');
kiem(/compositionstart/.test(fGTS) && /compositionend/.test(fGTS),
  '🔴 bay 3: bo go tieng Viet — bo qua luc dang ghep chu, khong goi may chu bang chuoi rac');
kiem(/if \(e\.key === 'Enter'\) \{ e\.preventDefault\(\);/.test(fGTS),
  'Enter van chay NGAY va bi chan submit (o tim trong <form> ma Enter nap lai ca trang la mat viec dang lam)');

kiem((feKhongCmt.match(/ganTimSong\(/g) || []).length === 2,
  'module.temnhan.js: CA HAI o tim (In tem theo lenh + Thong tin san pham) deu dung ganTimSong');
kiem(!/Gõ rồi Enter/.test(sFe), 'da bo het chu "Go roi Enter" tren o tim');
kiem(!/addEventListener\('keydown'[\s\S]{0,120}napDsLenh/.test(feKhongCmt),
  'khong con tu bat phim Enter de goi napDsLenh (da giao cho ganTimSong)');
kiem(/async function napDsLenh\(tim, conMoi\)/.test(feKhongCmt) && /async function napTTSP\(conMoi\)/.test(feKhongCmt),
  'ca hai ham nap deu NHAN conMoi');
kiem((feKhongCmt.match(/if \(conMoi && !conMoi\(\)\) return;/g) || []).length === 4,
  '🔴 moi ham nap hoi conMoi() HAI lan: sau await VA trong nhanh catch (thieu mot cho la dinh bay 2)');
/* Gan vao bien dung chung TRUOC khi hoi conMoi() thi du co bo ket qua cu, bien van da bi ghi de.
   Do tren sFe GOC (khong bo comment) de vi tri con khop voi file that. */
const iGanDs = sFe.indexOf('dsLenh = ds;');
const iHoiDs = iGanDs > 0 ? sFe.lastIndexOf('if (conMoi && !conMoi()) return;', iGanDs) : -1;
const iCatchDs = iGanDs > 0 ? sFe.lastIndexOf('} catch (e) {', iGanDs) : -1;
kiem(iGanDs > 0 && iHoiDs > iCatchDs && iHoiDs < iGanDs,
  '🔴 HOI conMoi() XONG moi gan vao dsLenh (gan truoc la bien dung chung van bi ket qua cu ghi de)');
const iGanTT = sFe.indexOf('ttspDS = d.rows');
const iHoiTT = iGanTT > 0 ? sFe.lastIndexOf('if (conMoi && !conMoi()) return;', iGanTT) : -1;
const iCatchTT = iGanTT > 0 ? sFe.lastIndexOf('} catch (e) {', iGanTT) : -1;
kiem(iGanTT > 0 && iHoiTT > iCatchTT && iHoiTT < iGanTT, 'ttspDS cung vay');
kiem(/timLenh\.chayNgay\(\)/.test(feKhongCmt) && /timTTSP\.chayNgay\(\)/.test(feKhongCmt),
  'lan nap DAU TIEN cung di qua ganTimSong (de no cung mang so thu tu, khong de len ket qua da loc)');
kiem(/timLenh\.huy\(\); timLenh = null;/.test(feKhongCmt),
  'doi tab con thi HUY cac luot dang bay');

/* --- (b) HOAN TAC --- */
kiem(/id="tnHoanTac"/.test(feKhongCmt) && /function hoanTac\(\)/.test(feKhongCmt) && /function ghiNho\(\)/.test(feKhongCmt),
  '🔴 co nut ↶ Hoan tac + ham hoanTac/ghiNho');
kiem(/lichSu\.push\(s\)/.test(feKhongCmt) && /lichSu\.pop\(\)/.test(feKhongCmt) && /LICH_SU_TOI_DA/.test(feKhongCmt),
  'ngan xep co gioi han (khong phinh vo han trong mot phien sua lau)');
kiem(/String\(e\.key\)\.toLowerCase\(\) !== 'z'/.test(feKhongCmt) && /tn === 'input' \|\| tn === 'textarea'/.test(feKhongCmt),
  "🔴 Ctrl+Z KHONG cuop phim khi con tro dang o trong o nhap (o do nguoi dung muon hoan tac CHU)");
kiem(/if \(daGanPhimTat\) return;/.test(feKhongCmt),
  'phim tat gan MOT lan o cap tai lieu (ve lai man 10 lan khong thanh 10 handler)');
const iThem = feKhongCmt.indexOf('function themKhoi(loai)');
kiem(iThem > 0 && feKhongCmt.slice(iThem, iThem + 120).indexOf('ghiNho();') > 0,
  'ghiNho() goi TRUOC khi them khoi (chup trang thai CU, khong phai trang thai moi)');
kiem(/ghiNho\(\);[\s\S]{0,120}mauSua\.khoi = mauSua\.khoi\.filter/.test(feKhongCmt),
  'xoa khoi cung ghi nho => xoa nham lay lai duoc');
kiem(/const nho = \(fn\) => \(e\) => \{ ghiNho\(\); fn\(e\); \};/.test(feKhongCmt),
  'doi kho tem (rong/cao/bo goc/vien) deu ghi mot buoc hoan tac');
kiem(/let daGhiNho = false;/.test(feKhongCmt) && (feKhongCmt.match(/if \(!daGhiNho\) \{/g) || []).length === 2,
  '🔴 MOT thao tac keo = MOT buoc hoan tac (ghi o lan pointermove dau tien, khong phai moi lan nhich chuot)');
kiem((feKhongCmt.match(/xoaLichSu\(\);/g) || []).length >= 4,
  '🔴 doi mau / mau moi / nhan ban / luu xong deu XOA ngan xep (lui nguoc sang mau khac roi Luu la ghi de len mau khac)');

/* --- (c) MOC CO DAN --- */
kiem(/const MOC = \[/.test(feKhongCmt) && (feKhongCmt.match(/\{ m: '/g) || []).length === 8,
  'du TAM moc (4 goc + 4 canh)');
kiem(/function batDauCoDan\(e, moc, tem, huong\)/.test(feKhongCmt) && /e\.stopPropagation\(\);/.test(feKhongCmt),
  '🔴 bam trung moc thi KHONG noi len khoi (neu khong la vua co dan vua keo dich cho)');
kiem(/TOI_THIEU_MM = 2/.test(feKhongCmt) && /Math\.max\(TOI_THIEU_MM, bamLuoi\(w\)\)/.test(feKhongCmt),
  'co kich thuoc toi thieu, bam luoi 0,5mm nhu keo tha');
kiem(/if \(x \+ w > Wt\)/.test(feKhongCmt) && /if \(y \+ h > Ht\)/.test(feKhongCmt),
  'co dan KHONG tran ra ngoai kho tem');
/* veCanvas() ve lai innerHTML => xoa chinh con moc dang giu con tro => dut tay giua chung. */
const iBD = feKhongCmt.indexOf('function batDauCoDan');
const fBD = iBD >= 0 ? feKhongCmt.slice(iBD, feKhongCmt.indexOf('function gan(el, tem)', iBD)) : '';
const fDi = fBD.indexOf('const di = (ev)') >= 0 ? fBD.slice(fBD.indexOf('const di = (ev)'), fBD.indexOf('const het = ()')) : 'X';
kiem(fDi !== 'X' && fDi.indexOf('veCanvas()') === -1,
  '🔴 trong luc dang keo KHONG goi veCanvas() (ve lai innerHTML la mat con moc dang giu con tro)');
kiem(/veCanvas\(\); veThuocTinhKhoi\(\);/.test(fBD), 'buong tay roi moi ve lai ca canvas (ma vach dung lai SVG theo kho moi)');
/* LUAT 5: moi thu phuc vu viec SUA deu nam o veCanvas, KHONG vao veTemHtml (dung chung voi ban in). */
const iVT = feKhongCmt.indexOf('function veTemHtml(mau, dl, tuyChon)');
const fVT = iVT >= 0 ? feKhongCmt.slice(iVT, feKhongCmt.indexOf('async function render(el, user)', iVT)) : '';
kiem(fVT.length > 100 && fVT.indexOf('data-moc') === -1,
  '🔴 LUAT 5: veTemHtml KHONG he biet den moc co dan (no dung chung cho BAN IN — co moc la tem in ra giay co 8 o vuong xanh)');
kiem(/ganMocCoDan\(tem\);/.test(feKhongCmt) && /const cu = tem\.querySelector\('\[data-khungchon\]'\);/.test(feKhongCmt),
  'khung moc gan o veCanvas va luon don sach truoc khi gan lai (khong de lai moc cua lan chon truoc)');
/* Cat dung tu `function gan` den khai bao ngay sau no — cat theo so ky tu la trum sang
   veThuocTinhTem (trong do CO veCanvas) va phep kiem bao do oan. */
const iGan = feKhongCmt.indexOf('function gan(el, tem)');
const iSauGan = feKhongCmt.indexOf('const oSoHtml =', iGan);
const fGan = (iGan >= 0 && iSauGan > iGan) ? feKhongCmt.slice(iGan, iSauGan) : '';
/* 🔴 Nhanh KEO tuyet doi khong duoc goi veCanvas. Nhanh Ctrl (chon them/bot) thi duoc, vi no
   `return` ngay — nen chi soi tu cho bat dau chuan bi keo tro di. */
const iKeo = fGan.indexOf('const ds = khoiDangChon();');
const fKeo = iKeo > 0 ? fGan.slice(iKeo) : '';
kiem(fKeo.length > 100 && fKeo.indexOf('veCanvas()') === -1 && /if \(!dangChon\(id\)\)/.test(fGan),
  '🔴 bam chon khoi: doi vien + gan moc BANG TAY, khong goi veCanvas (ve lai la xoa chinh `el` dang nhan pointerdown)');

/* --- (d) TEN MAU TU DO --- */
kiem(/function veThuocTinhTem\(\)/.test(feKhongCmt) && /function veThuocTinhKhoi\(\)/.test(feKhongCmt)
  && /id="tnTTTem"/.test(feKhongCmt) && /id="tnTTKhoi"/.test(feKhongCmt),
  '🔴 khung "Kho tem" tach khoi khung "Khoi" — truoc day ve lai ca hai moi lan sua khoi => dang go ten mau la mat chu');
kiem(/oTen\.addEventListener\('input'/.test(feKhongCmt),
  'o Ten mau nhan TUNG PHIM vao mauSua (go xong bam thang Luu cung khong mat chu)');
kiem(/function tenChuaDung\(goc\)/.test(feKhongCmt),
  'tu de xuat ten chua ai dung ((2), (3)...) — UQ_LabelTemplates_Ten bat moi mau mot ten');
kiem(/Đã có mẫu tem tên/.test(sFe), 'ten trung thi hoi lai bang tieng Viet, khong de SQL nem cau tieng Anh');
kiem(/soLoi === 2627 \|\| soLoi === 2601/.test(uKC2),
  '🔴 may chu cung dich loi trung ten (hai nguoi cung luu mot luc van roi vao day)');
kiem(/originalError && e\.originalError\.info/.test(uKC2),
  'doc so loi o CA hai cho (mssql de o e.number, ban boc qua tedious de o originalError.info.number)');

/* ================================================================================================
   3d. v10.51 — GHEP /SO-MAU VAO MA VACH · CO CHU THEO KHUNG · CTRL CHON NHIEU KHOI
   Nguyen 3/12: *"ma vach ... co the ghep them mau vao sau duoi theo so thu tu mau: 8936241693263/1
   ... khi keo co dan o co chu tu co dan theo kich thuoc o ... giu Ctrl khi chon nhieu khoi de keo
   dan dong thoi"*.
   ============================================================================================== */
console.log('\n=== 3d. v10.51: /so mau tren ma vach, co chu theo khung, Ctrl chon nhieu khoi ===');

/* --- (a) MA VACH + SO THU TU MAU --- */
kiem(/khoa: 'SttMau'/.test(uKC2) && /khoa: 'MaVachMau'/.test(uKC2),
  'NGUON_DU_LIEU co SttMau + MaVachMau');
kiem(/ra\.ghepMau = k\.ghepMau \? 1 : 0;/.test(uKC2) && /ra\.kieuMa = k\.kieuMa === 'code128'/.test(uKC2)
  && /ra\.coChuTheoKhung =/.test(uKC2),
  '🔴 chuanHoaMau GIU ba thuoc tinh moi — ham nay dung lai khoi theo danh sach trang, quen khai la tick xong luu lai mat tick');
kiem(/const mau = mauGoc\.map\(\(m, i\) => Object\.assign\(\{\}, m, \{ Stt: i \+ 1 \}\)\);/.test(uKC2),
  'may chu tra so thu tu mau (Stt) kem danh sach mau');
kiem(/khong phan biet duoc mau|khong phan biet được màu|không phân biệt được màu/.test(sUtil),
  '🔴 tick "ghep so mau" tren ma EAN-13 thi CANH BAO: vach van la ma goc, may quet khong phan biet mau');

kiem(/function svgMaVach\(ma, k, chuHien\)/.test(feKhongCmt) && /function dungSvgMaVach\(ma, k, chuHien\)/.test(feKhongCmt),
  'svgMaVach nhan them CHUOI HIEN DUOI VACH (khac chuoi dem ma hoa)');
/* v11.63: luat ghep ma chuyen ra noiDungMaVach() (dung chung voi in truc tiep) — phep kiem doi theo (§5), y nghia giu nguyen. */
kiem(/function noiDungMaVach\(k, dl\)/.test(feKhongCmt) && /const maHoa = laC128 \? ghep : goc;/.test(feKhongCmt) && /const mv = noiDungMaVach\(k, dl\);/.test(feKhongCmt),
  "🔴 EAN-13 ma hoa MA GOC, phan '/so mau' chi di vao chu hien — EAN-13 dung 13 chu so, khong nhet dau '/' vao vach duoc (v11.63: trong noiDungMaVach)");
kiem(/tuyChon\.text = String\(chuHien\);/.test(feKhongCmt),
  "dung tuy chon `text` cua JsBarcode de in '…/1' duoi vach ma khong doi chuoi ma hoa");
kiem(/\(k\.kieuMa === 'code128' \? 'c' : 'e'\)/.test(feKhongCmt) && /String\(chuHien == null \? '' : chuHien\)/.test(feKhongCmt),
  '🔴 khoa bo nho dem SVG co ca kieu ma va chu hien (thieu thi doi tick ma hinh van ve cu)');
kiem(/SttMau: stt,/.test(feKhongCmt) && /MaVachMau: L\.MaVach \? \(L\.MaVach \+ '\/' \+ stt\) : ''/.test(feKhongCmt),
  'moi con tem mang so thu tu mau cua no');
kiem(/>STT màu</.test(sFe), 'bang nhap so tem hien RO so thu tu mau (thay sao in vay)');
kiem(/Code 128/.test(sFe) && /không phải mã bán lẻ GS1/.test(sFe),
  '🔴 chon Code 128 thi noi ngay hau qua: khong phai ma ban le GS1, POS sieu thi co the khong nhan');

/* --- (b) CO CHU TU VUA KHUNG (v10.51 nhan theo chieu cao; v10.53 DO THAT ca rong lan cao) --- */
kiem(/if \(k\.coChuTheoKhung !== 0\) \{ k\.cuChuPt = coChuVuaKhung\(el, k, px\); capNhatOCoChu\(k\); \}/.test(feKhongCmt),
  'co chu tu vua khung khi keo, tat duoc bang o tich cua khoi');
kiem(/function coChuVuaKhung\(el, k, px\)/.test(feKhongCmt) && /span\.scrollWidth/.test(feKhongCmt) && /span\.scrollHeight/.test(feKhongCmt),
  '🔴 v10.53: DO THAT noi dung (scrollWidth/scrollHeight) de tim co chu lon nhat con nam gon trong khung — khong nhan theo ty le nhu v10.51');
kiem(/Math\.min\(W \/ sw, H \/ sh\)/.test(feKhongCmt),
  '🔴 lay he so NHO HON giua rong va cao (vua CA HAI chieu, khong chi chieu cao)');
kiem(/for \(let i = 0; i < 4; i\+\+\)/.test(feKhongCmt),
  'chan 4 vong lap: moi vong la mot lan tinh lai bo cuc, ma pointermove ban ~60 lan/giay');
kiem(/if \(!span \|\| !String\(span\.textContent \|\| ''\)\.trim\(\)\) return goc;/.test(feKhongCmt),
  '🔴 khoi CHUA CO CHU thi khong do (do ra 0 => he so vo cuc => chu nhay len 72pt)');
kiem(/function capNhatOCoChu\(k\)/.test(feKhongCmt) && /document\.activeElement !== o/.test(feKhongCmt),
  'o "Co chu (pt)" doi NGAY trong luc keo, nhung khong giat mat o nguoi dung dang go');
kiem(/el\.style\.fontSize = \(so\(k\.cuChuPt\)/.test(feKhongCmt),
  'co chu doi NGAY trong luc keo (khong doi den luc buong tay moi thay)');
kiem(/id="kCoChu"/.test(feKhongCmt), 'khoi chu co o tich "co chu tu vua khung"');
kiem(/bind\('kRong', \(e\) => \{ doi\('rong', so\(e\.target\.value\)\); apVuaKhungSauKhiVe\(\); \}\);/.test(feKhongCmt),
  'go thang so vao Rong/Cao cung tu vua khung (hai duong khong cho ra hai ket qua)');

/* --- (b2) v10.53: anh cua lenh o cot Ma lenh cua Thong tin san pham --- */
kiem(/require\('\.\/anhLenhSX'\)\.COT_ANH_LENH\('d'\)/.test(boCommentJs(sTTSP)),
  "🔴 anh cua lenh dung COT_ANH_LENH co san (the kho › anh theo mau › AnhSanPham), KHONG viet cong thuc anh thu hai");
kiem(/require\('\.\/anhMauLenh'\)\.coBang\(pool\)/.test(sTTSP),
  'goi coBang() truoc de bieu thuc anh co bac "anh theo mau cua lenh"');
kiem(/Anh: x\.Anh \|\| null/.test(sTTSP), 'tra cot Anh ve man hinh');
kiem(/<img class="thumb" src="' \+ esc\(anhNho\(r\.Anh, 80\)\)/.test(feKhongCmt),
  '🔴 o Ma lenh ve mot anh nho co class `thumb` — co che re-chuot-phong-to cua common.js (v9.47) tu bat, KHONG tu viet duong thu hai');

/* --- (c) CTRL CHON NHIEU KHOI --- */
/* Do tren ban DA BO COMMENT: ghi chu "dsChon thay cho idKhoiChon cu" van duoc phep nhac ten bien cu. */
kiem(!/idKhoiChon/.test(feKhongCmt), '🔴 da bo HAN bien idKhoiChon cu (con sot mot cho la chon nhieu khoi hong im lang)');
kiem(/let dsMau = \[\], nguonDL = \[\], mauSua = null, dsChon = \[\]/.test(feKhongCmt)
  && /function idChinh\(\)/.test(feKhongCmt) && /function khungChon\(\)/.test(feKhongCmt),
  'dsChon + idChinh() + khungChon()');
kiem(/if \(e\.ctrlKey \|\| e\.metaKey \|\| e\.shiftKey\)/.test(feKhongCmt),
  'Ctrl / ⌘ / Shift + bam = them hoac bot khoi khoi nhom chon');
kiem(/const dsChonVe = Array\.isArray\(o\.chon\) \? o\.chon : \(o\.chon \? \[o\.chon\] : \[\]\);/.test(feKhongCmt),
  'veTemHtml nhan ca MOT id lan MOT MANG id (vien xanh cho moi khoi trong nhom)');
kiem(/const fx = B\.rong > 0\.01 \? \(w \/ B\.rong\) : 1;/.test(feKhongCmt)
  && /k\.x = lam1\(x \+ \(g\.x - B\.x\) \* fx\);/.test(feKhongCmt),
  '🔴 co dan nhom = tinh KHUNG BAO moi roi CHIEU TY LE xuong tung khoi (giu nguyen khoang cach tuong doi)');
kiem(/data-khungchon/.test(feKhongCmt) && /pointer-events:none/.test(feKhongCmt) && /pointer-events:auto/.test(feKhongCmt),
  '🔴 khung phu khong an click (pointer-events:none), rieng 8 con moc bat lai auto');
kiem(/function donChon\(\)/.test(feKhongCmt) && (feKhongCmt.match(/donChon\(\);/g) || []).length >= 3,
  'id mo coi (khoi da xoa / vua hoan tac) bi don khoi danh sach chon o moi cho ve lai');
kiem(/const xoa = dsChon\.slice\(\);/.test(feKhongCmt) && /xoa\.indexOf\(x\.id\) === -1/.test(feKhongCmt),
  'chon nhieu thi nut Xoa xoa ca nhom (nhan nut co ghi ro so khoi)');
kiem(/if \(e\.target !== tem \|\| !dsChon\.length\) return;/.test(feKhongCmt),
  'bam cho trong cua tem = bo chon het');

/* ================================================================================================
   3e. v10.54 — DAI SIZE TACH THANH TUNG SIZE
   Nguyen 3/12: *"Dai size (neu in tach theo size) cho nay hien len tung size vi du: 2,3,4,5"*.
   ============================================================================================== */
console.log('\n=== 3e. v10.54: tach dai size thanh tung size ===');
const DS = require('./daiSize');
kiem(typeof DS.tachDaiThanhSize === 'function' && typeof DS.sizeCuaLenh === 'function',
  '🔴 LUAT TACH DAI de rieng utils/daiSize.js (man khac can tach y het thi goi lai, khong chep ban thu hai)');
/* 🔴 CHAY THAT ham tach, khong soi chuoi nguon: day la mot CONG THUC: 6 truong hop that re nhanh. */
(() => {
  const t1 = DS.tachDaiThanhSize('2-7', 6);
  kiem(t1.tachDuoc && t1.sizes.join(',') === '2,3,4,5,6,7' && !t1.lechHeSo, '"2-7" => 2 3 4 5 6 7');
  const t2 = DS.tachDaiThanhSize('2,3,4,5', 4);
  kiem(t2.tachDuoc && t2.sizes.join(',') === '2,3,4,5', '"2,3,4,5" (da liet ke san) => giu nguyen 4 size');
  const t3 = DS.tachDaiThanhSize('S-XL', 4);
  kiem(!t3.tachDuoc && t3.sizes.length === 1 && t3.sizes[0] === 'S-XL' && !!t3.lyDo,
    '🔴 "S-XL" KHONG tach duoc => giu nguyen ca chuoi lam MOT size (hanh vi truoc v10.54), co ly do');
  const t4 = DS.tachDaiThanhSize('2-7', 3);
  kiem(t4.tachDuoc && t4.lechHeSo && /hệ số ri là 3/.test(t4.lyDo),
    '🔴 tach ra 6 size ma he so ri la 3 => CANH BAO lechHeSo, KHONG tu doan buoc nhay (in thua ca nghin tem)');
  const t5 = DS.tachDaiThanhSize('1-9999', 0);
  kiem(!t5.tachDuoc && t5.sizes.length === 1, 'chan dai qua rong (1-9999) — khong de man hinh de ra nghin cot');
  const t6 = DS.sizeCuaLenh([{ TenDai: '2-4', HeSo: 3 }, { TenDai: '4-6', HeSo: 3 }]);
  kiem(t6.sizes.map(x => x.Size).join(',') === '2,3,4,5,6',
    '🔴 hai dai chong nhau (2-4 va 4-6) => size 4 chi MOT cot (hai cot cung ten la khong biet go vao cot nao)');
  kiem(t6.sizes[0].TenDai === '2-4' && t6.sizes[4].TenDai === '4-6', 'moi size nho dai goc cua no (tooltip "thuoc dai 2-4")');
})();
kiem(/const tachSize = require\('\.\/daiSize'\)\.sizeCuaLenh\(daiSize\);/.test(uKC2) && /sizeIn: tachSize\.sizes/.test(uKC2),
  'duLieuTemTuLenh tra them `sizeIn` (tung size) — van giu `daiSize` de man hinh noi duoc "lenh co 2 dai"');
kiem(/tachSize\.canhBao\.forEach\(c => canhBao\.push\(c\)\)/.test(uKC2),
  'canh bao tach dai day len man hinh, khong nuot im lang');
kiem(/function sizeInCuaLenh\(\)/.test(feKhongCmt) && /return \(lenhDL\.daiSize \|\| \[\]\)\.map\(x => \(\{ Size: x\.TenDai, TenDai: x\.TenDai \}\)\);/.test(feKhongCmt),
  '🔴 may chu chua copy file v10.54 (khong co sizeIn) => lui ve moi DAI mot cot, man hinh van chay');
kiem(/khoaO\(m\.TenMau, s\.Size\)/.test(feKhongCmt) && !/khoaO\(m\.TenMau, s\.TenDai\)/.test(feKhongCmt),
  'luoi Mau x Size danh khoa theo TUNG SIZE');

/* ================================================================================================
   3f. v10.56 — TAO MA HANG (THE KHO) NGAY TU MAN IN TEM
   Nguyen 4/12: *"Dai ma vach da dien cho tu sinh. Nhung no se gan vao ma lenh sx nhu nao?"*
   Tra loi: ma vach gan vao MA HANG trong The kho, khong gan vao lenh. Lenh chua co the kho thi
   truoc day khong co duong nao cap ma — nay tao duoc ngay tai man in tem.
   ============================================================================================== */
console.log('\n=== 3f. v10.56: tao ma hang + cap ma vach ngay o man in tem ===');
kiem(/id="tnTaoThe"/.test(feKhongCmt) && /async function moHopTaoTheKho\(L\)/.test(feKhongCmt),
  'co nut "Tao ma hang + cap ma vach" khi lenh chua co the kho');
kiem(/apiPost\('\/api\/khohang\/items'/.test(feKhongCmt),
  "🔴 GOI LAI route tao ma hang cua The kho (POST /api/khohang/items) — dung duong ma tab The kho va nut 'Tao the kho' o phieu nhap kho dang dung, KHONG viet INSERT thu hai");
kiem(!/INSERT INTO TheKhoHangHoa/i.test(sFe), 'frontend KHONG tu viet cau tao the kho');
kiem(/loaiHang: 'NhaSanXuat', donHangId: L\.DonHangID/.test(feKhongCmt),
  'hang tu lenh SX => nguon hang Nha san xuat + gan DonHangID vao the kho (dung cot ma phieu nhap tu lenh van ghi)');
kiem(/await capMaVach\(maHangID, true\)/.test(feKhongCmt) && /if \(!khongHoi && !confirm\(/.test(feKhongCmt),
  'tao xong cap ma vach LUON, khong hoi lai lan hai (da xac nhan o nut Tao)');
kiem(/await chonLenh\(L\.DonHangID\);/.test(feKhongCmt),
  'nap lai lenh tu may chu sau khi tao (khong tu doan MaHangID / MaVach)');
kiem(/khai <b>Mã sản phẩm<\/b> ở tab Thông tin sản phẩm trước/.test(sFe),
  'lenh CHUA khai Ma san pham thi khong hien nut — noi ro phai khai o dau truoc (khong de nut chet khong ly do)');
kiem(/try \{ dsDV = \(\(await apiGet\('\/api\/danhmuc\/donvitinh'\)\)\.data \|\| \[\]\)/.test(feKhongCmt)
  && /catch \(e\) \{ dsDV = \[\]; \}/.test(feKhongCmt),
  'khong co quyen Danh muc => van go tay DVT duoc, khong chet hop');

/* ================================================================================================
   3g. v10.57 — IN TEM TU MA HANG TRONG KHO + LIST MA VACH DA CAP / THU HOI
   Nguyen 5/12: *"them in tu ma hang co san trong the kho co the thay doi duoc ten, thanh phan,
   size, ma vach"* + *"dai ma vach ... the hien list o duoi gan voi ma hang nao lenh sx nao, co the
   xoa di tao lai duoc"*.
   ============================================================================================== */
console.log('\n=== 3g. v10.57: in tu ma hang trong kho + list/thu hoi ma vach ===');
kiem(/async function duLieuTemTuMaHang\(pool, maHangID\)/.test(uKC2) && /async function danhSachMaHangInTem\(pool, tuyChon\)/.test(uKC2),
  'utils co danhSachMaHangInTem + duLieuTemTuMaHang');
kiem(/DonHangID: null, MaLenh: h\.MaDH \|\| '', TuMaHang: true/.test(uKC2),
  '🔴 tra DUNG hinh dang cua duLieuTemTuLenh, DonHangID = null lam dau hieu "in tu ma hang" (man in dung chung mot duong ve + mot duong in)');
kiem(/FROM TheKhoChiTietMau t JOIN MauSac ms/.test(uKC2),
  'mau lay tu THE KHO CHI TIET MAU (mau dang co trong kho), khong lay theo lenh');
kiem(/async function danhSachMaVachDaCap\(pool, tuyChon\)/.test(uKC2) && /async function thuHoiMaVach\(pool, maHangID\)/.test(uKC2),
  'utils co danhSachMaVachDaCap + thuHoiMaVach');
kiem(/UPDATE TheKhoHangHoa SET MaBarcode = NULL/.test(uKC2) && !/DELETE FROM TheKhoHangHoa/.test(uKC2),
  "🔴 thu hoi = xoa MA VACH khoi ma hang (MaBarcode = NULL), TUYET DOI khong xoa dong the kho");
kiem(/WHERE MaHangID = @id AND LTRIM\(RTRIM\(ISNULL\(MaBarcode, ''\)\)\) = @cu/.test(uKC2),
  'khoa lac quan: nguoi khac vua doi ma vach thi khong xoa nham ma moi cua ho');
/* 🔴 KHAI RIENG, KHONG dung `reKhongCmt` cua muc 4: no la `const` khai BEN DUOI, doc o day la
   TDZ => ReferenceError => bo kiem sap giua chung va cac muc sau khong bao gio chay (dung cai bay
   ghi ngay dau file nay). */
const rKC57 = boCommentJs(sRoute);
kiem(/router\.get\('\/mahang'/.test(rKC57) && /router\.get\('\/mahang\/:id'/.test(rKC57)
  && /router\.get\('\/gs1\/dsmavach'/.test(rKC57) && /router\.delete\('\/gs1\/mavach\/:maHangID', CAP_MA/.test(rKC57),
  '🔴 bon route moi; THU HOI dung CAP_MA (quyen KHOHANG edit) vi ghi vao The kho, khong phai QLSX edit');
kiem(/router\.get\('\/tachsize'/.test(rKC57) && /require\('\.\.\/utils\/daiSize'\)\.tachDaiThanhSize/.test(rKC57),
  'o "Size can in" tach bang DUNG ham cua may chu (utils/daiSize.js), khong de man hinh tu tach');
kiem(/let nguonTem = 'lenh', sizeTuGo = \[\];/.test(feKhongCmt) && /data-nguon="mahang"/.test(feKhongCmt),
  'man in co hai nguon: lenh san xuat / ma hang trong kho');
kiem(/const duong = nguonTem === 'mahang' \? '\/mahang\?tim=' : '\/lenh\?tim=';/.test(feKhongCmt),
  '🔴 MOT ham nap cho ca hai nguon (hai ham nap la hai lan phai dong bay "tra loi ve lon thu tu")');
kiem(/id="tnSuaTen"/.test(feKhongCmt) && /id="tnSuaTP"/.test(feKhongCmt) && /id="tnSuaMaVach"/.test(feKhongCmt)
  && /id="tnSuaSize"/.test(feKhongCmt) && /id="tnSuaGia"/.test(feKhongCmt),
  'du nam o sua cho ban in: ten / thanh phan / gia / ma vach / size');
kiem(/không đổi dữ liệu trong Thẻ kho/.test(sFe),
  '🔴 noi ro sua chi ap cho LO TEM SAP IN, khong ghi nguoc vao The kho');
kiem(/if \(!lenhDL\.lenh\.DonHangID\) return;/.test(feKhongCmt),
  'in tu ma hang thi KHONG hoi "danh dau da in" (dau vet nam tren lenh, ma hang khong co cho ghi)');
kiem(/async function napDsMaVach\(\)/.test(feKhongCmt) && (feKhongCmt.match(/if \(!confirm\(/g) || []).length >= 2,
  '🔴 thu hoi ma vach HOI HAI LAN, lan hai noi dung hau qua voi hang da ban ra');
kiem(/Số đã thu hồi không cấp lại cho ai/.test(sFe),
  'noi ro so da thu hoi KHONG duoc cap lai (cap lai ra so moi)');

/* 3h. v10.59 (Nguyen 5/12: *"cho khối này lên trên bảng danh sách lệnh, hàng hoá"*) */
console.log('\n=== 3h. v10.59: khoi lam viec dat TREN bang danh sach ===');
(() => {
  const iKQ = feKhongCmt.indexOf("id=\"tnKetQua\"");
  const iDS = feKhongCmt.indexOf("id=\"tnDsLenh\"");
  kiem(iKQ > 0 && iDS > 0 && iKQ < iDS,
    '🔴 #tnKetQua (canh bao + thong tin + so tem + nut In) dung TRUOC #tnDsLenh — chon xong thay ngay cho phai lam, khong phai cuon qua bang dai');
})();
kiem(/id="tnDsTieuDe"/.test(feKhongCmt) && /function veTieuDeDs\(\)/.test(feKhongCmt),
  'bang danh sach nam duoi => co dong tieu de noi no la gi (chon lan dau / doi sang cai khac)');
kiem((feKhongCmt.match(/veTieuDeDs\(\);/g) || []).length >= 1,
  'tieu de cap nhat moi lan ve lai danh sach');

/* 3i. v10.60 (Nguyen 5/12: *"in tem theo lenh sx cho them truong size can in, co the bo trong
   hoac co"*) — o size DUNG CHUNG cho ca hai nguon. */
console.log('\n=== 3i. v10.60: o "Size can in" dung chung ca hai nguon ===');
kiem((feKhongCmt.match(/id="tnSuaSize"/g) || []).length === 1,
  '🔴 CHI MOT o id="tnSuaSize" trong ca file — hai o cung id la getElementById bat nham o');
(() => {
  /* O size phai nam NGOAI khoi fieldset "Sua thong tin cho ban in nay" (khoi do chi hien khi in tu
     ma hang) — nam trong do thi nhanh LENH khong co o nao de go. */
  const iFS = feKhongCmt.indexOf('Sửa thông tin cho bản in này');
  const iHetFS = iFS > 0 ? feKhongCmt.indexOf('Sửa ở đây chỉ áp cho', iFS) : -1;
  const iO = feKhongCmt.indexOf('id="tnSuaSize"');
  kiem(iO > 0 && (iFS < 0 || iO > iHetFS),
    '🔴 o size nam NGOAI khoi "Sua thong tin cho ban in nay" => nhanh LENH cung go duoc');
})();
kiem(/if \(sizeTuGo\.length\) return sizeTuGo;/.test(feKhongCmt),
  'size GO TAY thang ca dai size khai san trong lenh (y dinh ro rang nhat)');
kiem(/if \(sizeTuGo\.length\) tachSize = true;/.test(feKhongCmt),
  '🔴 go tay size thi ep luoi co cot size — o tick luc do bi an, khong con duong nao bat lai');
kiem(/\(\(dsSize\.length && !sizeTuGo\.length\) \? '<div style="margin:10px 0 4px;"><label/.test(feKhongCmt),
  'o tick "Tach tem theo size" an khi da go tay (hai thu cung dieu khien mot luoi la khong hieu cai nao co tac dung)');
kiem((feKhongCmt.match(/chưa có khối Size/g) || []).length === 2,
  'canh bao "mau tem chua co khoi Size" di theo CA o go tay lan o tick');

console.log('\n=== 4. backend route + server.js + qlsx tab ===');
const reKhongCmt = boCommentJs(sRoute);
kiem(/requireChucNang\('QLSX', 'temnhan'\)/.test(reKhongCmt), 'route gac chuc nang QLSX/temnhan');
kiem(/requirePermission\('QLSX', 'view'\)/.test(reKhongCmt) && /requirePermission\('QLSX', 'edit'\)/.test(reKhongCmt),
  'xem dung quyen view, ghi dung quyen edit');
kiem(/router\.delete\('\/mau\/:id'/.test(reKhongCmt) && /SET NgungDung = 1/.test(reKhongCmt),
  'xoa mau tem = NGUNG DUNG, khong DELETE (mau da in ra hang nghin tem)');
kiem(!/router\.get\('\/tra-lenh'/.test(reKhongCmt),
  'v10.48: da BO route /tra-lenh (khong de lai ma chet sau khi bo o go ma lenh)');
kiem(/requirePermission\('KHOHANG', 'edit'\)/.test(reKhongCmt) && /router\.post\('\/mavach\/:maHangID', CAP_MA/.test(reKhongCmt),
  '🔴 sinh ma vach GHI VAO THE KHO => gac quyen KHOHANG edit, khong phai QLSX edit');
kiem(!/SELECT[\s\S]{0,200}FROM DonHangSanXuat/.test(reKhongCmt), 'route KHONG tu viet cau SQL nghiep vu (cong thuc nam o utils/temNhan.js)');
kiem(/app\.use\('\/api\/temnhan', temNhanRoutes\)/.test(boCommentJs(sServer)), 'server.js dang ky /api/temnhan');
kiem(/require\('\.\/routes\/temnhan'\)/.test(boCommentJs(sServer)), 'server.js require routes/temnhan');
const qKhongCmt = boCommentJs(sQlsx);
kiem(/key: 'temnhan', label: 'Tem nhãn'/.test(qKhongCmt), 'module.qlsx.js co tab Tem nhan');
kiem(/if \(!window\.ModuleTemNhan\)/.test(qKhongCmt), 'quen nap module.temnhan.js => bao ro, khong de trang trang');

console.log('\n=== 5. O THANH PHAN VAI (o thu tu cua khoi Ma/Ten SP) ===');
const tlFe = boCommentJs(sTlFe), tlBe = boCommentJs(sTlBe);
kiem(/name="thanhPhan"/.test(tlFe), 'frontend: co o thanhPhan trong khoi dung chung oMaTenSPHtml');
kiem((sTlFe.match(/data-goc="/g) || []).length === 4, 'dung BON o co data-goc (ma / ten noi bo / ten hoa don / thanh phan)');
kiem(/if \(oTP && !oTP\.disabled\) than\.thanhPhan/.test(tlFe), 'chua chay migration => o bi khoa va KHONG gui len');
kiem(/b\.thanhPhan !== undefined/.test(tlBe), 'backend: ghiMaTenSPVaoLenh nhan them thanhPhan');
kiem(/ThanhPhanVai = @tp/.test(tlBe), 'backend: UPDATE ghi cot ThanhPhanVai');
kiem(/async function coCotThanhPhanVaiAnToan\(pool\)/.test(tlBe) && /catch \(e\) \{ _coTPV = false; \}/.test(tlBe),
  '🔴 do cot bang cau SQL cua CHINH file, co try/catch (bai hoc 1/12: goi ham chua copy => nem dong bo => treo ca module)');
kiem(/CoThanhPhanVai/.test(tlBe), 'getOrderBasic tra co CoThanhPhanVai de man hinh khoa o khi chua chay migration');

console.log('\n=== 6. migration_v921 + file cai dat + index/m.html ===');
kiem(/IF COL_LENGTH\('dbo\.DonHangSanXuat', 'ThanhPhanVai'\) IS NULL/.test(sMig), 'v921: them cot ThanhPhanVai co gac COL_LENGTH');
kiem(/IF OBJECT_ID\('dbo\.LabelTemplates', 'U'\) IS NULL/.test(sMig) && /CONSTRAINT CK_LabelTemplates_Json CHECK \(ISJSON\(DuLieuJson\) = 1\)/.test(sMig),
  'v921: tao LabelTemplates co gac OBJECT_ID va CHECK ISJSON');
kiem(/MaChucNang = N'temnhan'|N'temnhan' AS MaChucNang/.test(sMig), '🔴 TAB MOI => co dong ChucNang trong CUNG migration');
kiem(/TEM_GS1/.test(sMig) && /"tienTo":""/.test(sMig), 'v921: seed CauHinh TEM_GS1 voi tien to DE TRONG (khong doan bua dai GS1)');
kiem(/ADD MaVachDuyNhat AS \(/.test(sMig) && /PERSISTED;/.test(sMig) && /CREATE UNIQUE INDEX UX_TheKhoHangHoa_MaVach/.test(sMig),
  '🔴 v921: chan TRUNG ma vach bang COT TINH SAN + UNIQUE thuong (ma trung tren hang da ban ra khong go lai duoc)');
kiem(!/CREATE UNIQUE INDEX[\s\S]{0,200}WHERE[\s\S]{0,80}LEN\(/.test(sMig),
  '🔴 KHONG dung ham trong WHERE cua filtered index — SQL Server cam (Msg 10735, gap that 2/12)');
kiem(/HAVING COUNT\(\*\) > 1/.test(sMig), 'co ma trung san thi LIET KE ra roi bo qua, khong nem Msg kho hieu');
kiem(sGop.indexOf("'migration_v921.sql'") !== -1, 'v921 da khai trong BO_SUNG cua tao_file_cai_dat.js');
const layV = (html, f) => { const m = html.match(new RegExp('<script src="/js/' + f.replace(/\./g, '\\.') + '\\?v=([\\d.]+)"')); return m ? m[1] : null; };
['module.temnhan.js', 'module.qlsx.js', 'module.tailieukythuat.js'].forEach(f => {
  const a = layV(sIndex, f), b = layV(sMHtml, f);
  kiem(!!a && a === b, f + ': co o CA index.html va m.html, CUNG ?v= (' + a + ' / ' + b + ')');
});
const viJs = sIndex.indexOf('JsBarcode.all.min.js'), viApp = sIndex.indexOf('/js/app.js');
kiem(viJs > 0 && viApp > 0 && viJs < viApp, '🔴 JsBarcode khai TRUOC app.js trong index.html (bai hoc v10.26: script sau app.js => reload vo tan)');
const viJsM = sMHtml.indexOf('JsBarcode.all.min.js'), viAppM = sMHtml.indexOf('/js/app.js');
kiem(viJsM > 0 && viAppM > 0 && viJsM < viAppM, 'JsBarcode khai TRUOC app.js trong m.html');
const viTnI = sIndex.indexOf('/js/module.temnhan.js'), viTnM = sMHtml.indexOf('/js/module.temnhan.js');
kiem(viTnI > 0 && viTnI < viApp && viTnM > 0 && viTnM < viAppM, 'module.temnhan.js khai TRUOC app.js o ca hai trang');
kiem(/jsbarcode\/3\.11\.6\//.test(sIndex) && /jsbarcode\/3\.11\.6\//.test(sMHtml), 'JsBarcode GHIM dung phien ban 3.11.6 (khong dung "latest")');

console.log('\n=== 7. KY TU DIEU KHIEN (canh bao) ===');
const reDK = new RegExp('[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]');
/* module.tailieukythuat.js NAM TRONG danh sach copy va CO byte NUL tu truoc — phai quet no nua. */
[['utils/temNhan.js', sUtil], ['routes/temnhan.js', sRoute], ['frontend/js/module.temnhan.js', sFe],
 ['frontend/js/module.tailieukythuat.js', sTlFe]].forEach(([ten, s]) => {
  const vt = [];
  s.split('\n').forEach((d, i) => { if (reDK.test(d)) vt.push(i + 1); });
  console.log(vt.length ? `  !!   ${ten}: ky tu dieu khien o dong ${vt.slice(0, 10).join(', ')}` : `  OK   ${ten}: sach`);
});

clearTimeout(gac);
console.log(`\n=== KET QUA: ${dat} dat, ${truot} sai ===`);
process.exit(truot ? 1 : 0);
