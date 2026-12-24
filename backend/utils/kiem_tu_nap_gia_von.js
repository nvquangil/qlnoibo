/* ================================================================================================
   KIEM CHUNG v10.77 — TU DONG NAP LAI GIA VON KHI GIA THANH DOI (+ Ghi san luong lay ca lenh cu)

   Nguyen 7/12/2026:
     (A) *"Phan nap gia thanh vao gia von de tu dong cap nhat khi co thay doi gia thanh."*
     (B) *"Ghi san luong theo lenh lay ca nhung lenh da hoan thanh"* ·
         *"lenh truoc thang 10 cung bi giau, ma lenh giau lenh khong"*

   🔴 DAY LA MA TU GHI VAO TIEN, KHONG AI BAM NUT. Bon luat an toan phai con nguyen:
     (1) CHI lenh da tung chot (GiaThanhChot IS NOT NULL) — lan dau van do phieu nhap kho / roi QC.
     (2) Di qua DUNG napGiaVonTuLenhSX() — khong viet duong ghi thu hai (CLAUDE.md §0.2).
     (3) Lech duoi NGUONG dong thi khong dung gi.
     (4) Khong bao gio nem loi ra ngoai request.

   Chay:  node backend\utils\kiem_tu_nap_gia_von.js
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');

/* CLAUDE.md §2: doc HET file o DAU — khai const giua file roi dung o muc tren = TDZ = sap giua chung. */
const uHD = doc('utils/hangDoiGiaVon.js');
const uGV = doc('utils/giaVonLenhSX.js');
const rQlsx = doc('routes/qlsx.js');
const rKhoVai = doc('routes/khovai.js');
const rPhuKien = doc('routes/phukien.js');
const fQlsx = doc('../frontend/js/module.qlsx.js');
const sIndex = doc('../frontend/index.html');
const sM = doc('../frontend/m.html');

let dat = 0, truot = 0;
const kiem = (dk, m, them) => { if (dk) { dat++; console.log('  OK   ' + m); } else { truot++; console.log('  SAI  ' + m + (them ? '  -> ' + them : '')); } };

console.log('\n=== 1. Cu phap + nap duoc module ===');
for (const [ten, src] of [['hangDoiGiaVon.js', uHD], ['giaVonLenhSX.js', uGV], ['qlsx.js', rQlsx],
                          ['khovai.js', rKhoVai], ['phukien.js', rPhuKien], ['module.qlsx.js', fQlsx]]) {
  try { new vm.Script(src.replace(new RegExp(String.fromCharCode(0), 'g'), ''), { filename: ten }); kiem(true, ten + ' bien dich duoc'); }
  catch (e) { kiem(false, ten + ' VO CU PHAP', e.message); }
}
let HD = null;
try { HD = require('./hangDoiGiaVon'); kiem(true, 'require duoc hangDoiGiaVon (khong can CSDL)'); }
catch (e) { kiem(false, 'require hangDoiGiaVon SAP', e.message); }
if (HD) {
  kiem(['danhDau', 'danhDauTheoMaDH', 'danhDauTheoCay', 'danhDauTheoPhieuNhapVai', 'danhDauMoiLenhDaChot',
        'middleware', 'chayNgay', 'trangThai'].every(k => typeof HD[k] === 'function'),
    '🔴 export du 8 ham (route goi qua .<ten> — thieu mot la 500 ngay lan ghi dau tien)');
}

console.log('\n=== 2. BON LUAT AN TOAN ===');
kiem(/if \(!d \|\| !d\.MaDH \|\| d\.GiaThanhChot == null\) return;/.test(uHD),
  '🔴 LUAT (1): chua tung chot (GiaThanhChot NULL) thi KHONG tu y nap gia von');
kiem(/const \{ napGiaVonTuLenhSX \} = require\('\.\/giaVonLenhSX'\);/.test(uHD)
  && !/MERGE GiaVonHangHoa/.test(uHD) && !/UPDATE GiaVonHangHoa/.test(uHD) && !/INSERT INTO GiaVonHangHoa/.test(uHD),
  '🔴 LUAT (2): di qua DUNG napGiaVonTuLenhSX — khong tu viet cau ghi GiaVonHangHoa thu hai');
kiem(/if \(Math\.abs\(moi - cu\) < NGUONG\)/.test(uHD) && /const NGUONG = 1;/.test(uHD),
  '🔴 LUAT (3): lech duoi nguong thi bo qua (khong de GiaThanhChotNgay nhay moi nhip)');
/* ⚠️ Phai kiem `gt.giaThanhCat1SP` chu khong phai `giaThanhCat1SP` tran: ghi chu trong file CO nhac
   ten do de giai thich vi sao KHONG dung no — kiem tran la do oan. */
kiem(/gt\.donViSLDungTinh !== 'Cái'/.test(uHD) && /Number\(gt\.giaThanh1SP\) > 0/.test(uHD)
  && !/gt\.giaThanhCat1SP/.test(uHD),
  "🔴 mau so phai la CAI that; dung giaThanh1SP (gia von) CHU KHONG phai giaThanhCat1SP cua v10.76");
kiem((uHD.match(/catch \(e\)/g) || []).length >= 5 && /LUẬT \(4\)/.test(uHD),
  '🔴 LUAT (4): moi nhanh deu co catch — hang doi hong khong duoc lam sap request/tien trinh');
kiem(/if \(hen\.unref\) hen\.unref\(\);/.test(uHD),
  'setTimeout unref — bo kiem / script ngan van thoat duoc, khong treo event loop');

console.log('\n=== 3. KHONG LAM CHAM REQUEST ===');
kiem(/res\.on\('finish', \(\) => \{/.test(uHD),
  '🔴 danh dau trong res.on(finish) — chay SAU khi da tra loi xong');
kiem(/if \(res\.statusCode >= 400\) return;/.test(uHD),
  'ghi hong (>=400) thi KHONG danh dau — khong co gi doi');
kiem(/if \(m === 'GET' \|\| m === 'HEAD' \|\| m === 'OPTIONS'\) return next\(\);/.test(uHD),
  'route DOC khong vao hang doi');
kiem(/const MOI_NHIP = 20;/.test(uHD) && /slice\(0, MOI_NHIP\)/.test(uHD),
  'moi nhip toi da 20 lenh — doi chi phi chung mac dinh khong ngoam het mot luc');

console.log('\n=== 4. GAN VAO DU BA ROUTER ===');
for (const [ten, src] of [['qlsx.js', rQlsx], ['khovai.js', rKhoVai], ['phukien.js', rPhuKien]]) {
  kiem(/require\('\.\.\/utils\/hangDoiGiaVon'\)/.test(src) && /router\.use\(hangDoiGiaVon\.middleware\(/.test(src),
    ten + ': co gan middleware hang doi');
}
kiem(/caidat-giathanh\/[\s\S]{0,80}danhDauMoiLenhDaChot\(\)/.test(rQlsx),
  '🔴 chi phi chung MAC DINH doi => danh dau MOI lenh da chot (no anh huong moi lenh)');
kiem(/danhDauTheoPhieuNhapVai\(mNhap\[1\]\)/.test(rKhoVai),
  'khovai: sua phieu nhap vai => truy nguoc ra cac cay => ra cac lenh da cat cay do');
kiem(/SELECT CayID FROM VaiCay WHERE PhieuNhapID = @p/.test(uHD)
  && /FROM TienDoCatChiTietCay c JOIN TienDoSanXuat td ON td\.TienDoID = c\.TienDoID/.test(uHD),
  'hai cau truy nguoc (phieu -> cay -> lenh) nam o WORKER, khong nam trong request');

console.log('\n=== 5. Route xem/chay ngay + nut tren man hinh ===');
kiem(/router\.get\('\/giavon\/hangdoi'/.test(rQlsx) && /requirePermission\('QLSX', 'view'\)/.test(rQlsx),
  'GET /giavon/hangdoi (chi doc, quyen view)');
kiem(/router\.post\('\/giavon\/napngay'/.test(rQlsx) && /danhDauMoiLenhDaChot\(await getPool\(\)\)/.test(rQlsx),
  'POST /giavon/napngay (?tatca=1 = quet lai moi lenh da chot)');
kiem(/id="gtQuet"/.test(fQlsx) && /\/api\/qlsx\/giavon\/napngay/.test(fQlsx)
  && /ev\.ctrlKey \|\| ev\.metaKey/.test(fQlsx),
  'nut "Nap lai gia von ngay" + Ctrl-bam de quet toan bo');

console.log('\n=== 6. (B) Ghi san luong theo lenh: lay ca lenh da ghi / da Hoan thanh ===');
kiem(/async function timLenhChuaGhi\(pool, q, nhanVienId, giu, tatCa\)/.test(rQlsx),
  'timLenhChuaGhi them tham so tatCa');
kiem(/\$\{coSL && !het \? `AND \(d\.MaDH = @giu OR NOT \$\{dkDaGhi\}\)` : ''\}/.test(rQlsx),
  "🔴 tatCa=1 thi KHONG loai dong nao; mac dinh (MYPAY) giu nguyen luat v9.70");
kiem(/const soDong = het \? 300 : 60;/.test(rQlsx) && /SELECT TOP \$\{soDong\}/.test(rQlsx),
  '🔴 nguyen nhan "lenh truoc thang 10 bi giau" la TOP 60 — man QLSX nang len 300');
kiem(/d\.TrangThai,/.test(rQlsx) && /AS DaGhi/.test(rQlsx)
  && /CASE WHEN \$\{dkDaGhi\} THEN 1 ELSE 0 END/.test(rQlsx),
  'tra ve TrangThai + DaGhi de man hinh gan nhan');
kiem(/sanluong\/lenh\?tatCa=1/.test(fQlsx), 'man QLSX goi kem tatCa=1');
kiem(/đã ghi/.test(fQlsx) && /Hoàn thành/.test(fQlsx), 'option co nhan "da ghi" / "Hoan thanh"');
kiem(!/sanluong\/cuatoi\/lenh\?[^`']*tatCa/.test(doc('../frontend/js/module.mypay.js')),
  '🔴 man MYPAY KHONG truyen tatCa — giu nguyen hanh vi cu cho tho may (CLAUDE.md §0.1-1)');

console.log('\n=== 7. Bump ?v= o CA HAI trang ===');
const v = (s) => (s.match(/module\.qlsx\.js\?v=([\d.]+)/) || [])[1];
kiem(v(sIndex) === v(sM), 'index.html va m.html cung mot so  [' + v(sIndex) + ' / ' + v(sM) + ']');
kiem(parseFloat(v(sIndex)) >= 10.77, 'module.qlsx.js?v= >= 10.77', v(sIndex));

console.log('\n================================================================');
console.log(`KET QUA: ${dat} dat / ${truot} truot`);
process.exit(truot ? 1 : 0);
