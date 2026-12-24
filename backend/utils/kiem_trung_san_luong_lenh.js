/* ================================================================================================
   KIEM CHUNG v10.79 — MOT LENH + MOT SAN PHAM CHI GHI MOT LAN (theo tung NGUOI)

   Nguyen 7/12/2026:
     *"Danh gia KPI danh sach san pham neu 1 ma lenh sx cung 1 sp ma da ghi roi, thang sau ghi lai
      thi co ghi chu ben canh da cap nhat thang.."*
     *"1 lenh san xuat moi sp chi ghi 1 lan khi du roi thi khong hien len hoac canh bao la da cap nhat"*

   Anh chot: (a) AN SP do khoi o chon; (b) pham vi = lenh + san pham + CUNG MOT NGUOI.

   🔴 LIEN QUAN v10.77 — hai luat de tuong mau thuan:
      v10.77 bo luat "lenh da ghi thi an khoi danh sach LENH" (an theo LENH, qua tho).
      v10.79 an theo (LENH + SAN PHAM) o o SAN PHAM. Lenh VAN hien; chi SP da ghi bi an.
      Bo kiem nay khoa ca hai dau de khong ai vo tinh dung lai luat cu.

   Chay:  node backend\utils\kiem_trung_san_luong_lenh.js
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');

/* CLAUDE.md §2 — doc HET file o DAU. */
const uSL = doc('utils/sanLuongTheoLenh.js');
const rQlsx = doc('routes/qlsx.js');
const fQlsx = doc('../frontend/js/module.qlsx.js');
const fPay = doc('../frontend/js/module.payroll.js');
const sIndex = doc('../frontend/index.html');
const sM = doc('../frontend/m.html');

let dat = 0, truot = 0;
const kiem = (dk, m, them) => { if (dk) { dat++; console.log('  OK   ' + m); } else { truot++; console.log('  SAI  ' + m + (them ? '  -> ' + them : '')); } };

console.log('\n=== 1. Cu phap + export ===');
for (const [ten, src] of [['sanLuongTheoLenh.js', uSL], ['qlsx.js', rQlsx],
                          ['module.qlsx.js', fQlsx], ['module.payroll.js', fPay]]) {
  try { new vm.Script(src.replace(new RegExp(String.fromCharCode(0), 'g'), ''), { filename: ten }); kiem(true, ten + ' bien dich duoc'); }
  catch (e) { kiem(false, ten + ' VO CU PHAP', e.message); }
}
let SL = null;
try { SL = require('./sanLuongTheoLenh'); kiem(true, 'require duoc sanLuongTheoLenh'); }
catch (e) { kiem(false, 'require SAP', e.message); }
if (SL) kiem(typeof SL.spDaGhiCuaLenh === 'function',
  '🔴 export spDaGhiCuaLenh (route goi qua .<ten> — thieu la 500 ngay lan mo form dau tien)');

console.log('\n=== 2. Pham vi trung = lenh + SP + CUNG MOT NGUOI ===');
kiem(/WHERE DonHangID = @dh AND NhanVienID = @nv AND \(@bo = 0 OR ID <> @bo\)/.test(uSL),
  '🔴 loc CA NhanVienID — hai nguoi khac nhau cung lam mot SP cho mot lenh thi KHONG coi la trung');
kiem(/async function spDaGhiCuaLenh\(pool, donHangId, nhanVienId, boQuaId\)/.test(uSL)
  && /const bo = parseInt\(boQuaId, 10\) \|\| 0;/.test(uSL),
  '🔴 co `boQua` — mo dong DANG SUA ra thi chinh SP cua no khong bi an di');
kiem(/if \(!\(dh > 0\) \|\| !\(nv > 0\)\) return \[\];/.test(uSL),
  'chua chon lenh / "Lam lai ma cu" (khong co lenh) => mang rong, hanh vi y nhu truoc');
kiem(/GROUP BY TenSanPham/.test(uSL) && /MONTH\(MAX\(Ngay\)\) AS Thang/.test(uSL),
  'tra ve thang/nam cua lan ghi gan nhat de man hinh noi "thang M/YYYY"');

console.log('\n=== 3. Route tra kem, KHONG de ra route thu hai ===');
kiem(/hd\.daGhi = await sanLuongLenh\.spDaGhiCuaLenh\(pool, req\.query\.donHangId, nv, req\.query\.boQua\);/.test(rQlsx),
  '🔴 gan vao CHINH /sanluong/hopdong — o San pham dung tu mot lan goi duy nhat (§0.2)');
kiem(!/router\.get\('\/sanluong\/daghi'/.test(rQlsx),
  'khong de ra route /sanluong/daghi rieng');

console.log('\n=== 4. Man Ghi san luong: an SP da ghi NHUNG phai noi ra ===');
kiem(/const bo = new Set\(daGhi\.map\(x => khoaSP\(x\.TenSanPham\)\)\);/.test(fQlsx)
  && /dsSP = spHD\.filter\(x => !bo\.has\(khoaSP\(x\.TenSanPham\)\)\);/.test(fQlsx),
  'an SP da ghi khoi o chon');
kiem(/đã ẩn khỏi ô Sản phẩm/.test(fQlsx) && /Cần ghi lại thì sửa\/xoá dòng cũ/.test(fQlsx),
  '🔴 PHAI noi ro da an cai gi va lam sao ghi lai — bai hoc v9.70\\/v10.77: giau im lang la nguoi dung tuong hong');
kiem(/Mọi sản phẩm của hợp đồng đều đã ghi cho lệnh này rồi/.test(fQlsx),
  'an het SP thi noi thang, khong de o trong khong loi giai thich');
kiem(/\$\{dsSP\.length\}\/\$\{spHD\.length\} sản phẩm còn ghi được/.test(fQlsx),
  'hien con/tong de thay ngay co bi an hay khong');

console.log('\n=== 5. Doi LENH thi nap lai o San pham (khong TDZ, khong dua) ===');
kiem(/let sauKhiDoiLenh = null;/.test(fQlsx)
  && /if \(sauKhiDoiLenh\) await sauKhiDoiLenh\(\);/.test(fQlsx)
  && /sauKhiDoiLenh = \(\) => \(oNV\.value \? napSP\(\) : null\);/.test(fQlsx),
  '🔴 moc noi khai TRUOC, gan SAU khi napSP da khai — goi thang napSP() trong timLenhVaAnh la TDZ');
kiem(fQlsx.indexOf('let sauKhiDoiLenh = null;') < fQlsx.indexOf('sauKhiDoiLenh = () =>'),
  'thu tu khai/gan dung');
kiem(/donHangId=\$\{encodeURIComponent\(idLenhSP\)\}&boQua=/.test(fQlsx),
  'gui kem lenh dang chon + ID dong dang sua');

console.log('\n=== 6. v10.77 KHONG bi dung lai (lenh van hien het) ===');
kiem(/sanluong\/lenh\?tatCa=1/.test(fQlsx),
  '🔴 van giu tatCa=1 — an theo (LENH+SP) chu KHONG quay lai an theo LENH');
kiem(/const soDong = het \? 300 : 60;/.test(rQlsx), 'van giu TOP 300 cua v10.77');

console.log('\n=== 7. Danh gia KPI: ghi chu "da cap nhat thang ..." ===');
kiem(/r\.LanKhac = ds\.filter\(x => !\(x\.Nam === n && x\.Thang === t\)\)/.test(uSL),
  '🔴 LanKhac = cac THANG KHAC cung (lenh + SP + nguoi nay)');
kiem(/r\.SoDongTrongThang = trongThang \? trongThang\.SoDong : 1;/.test(uSL),
  'dem ca truong hop ghi hai lan TRONG CUNG mot thang');
kiem(/WHERE NhanVienID = @nv AND DonHangID IS NOT NULL/.test(uSL),
  'chi xet dong CO lenh — dong "Lam lai ma cu" khong co ma lenh de noi trung');
kiem(/đã cập nhật tháng/.test(fPay), 'man KPI hien nhan "da cap nhat thang M/YYYY"');
kiem(/ghi <b>\$\{num\(x\.SoDongTrongThang\)\} lần<\/b> trong chính tháng này/.test(fPay),
  'ghi hai lan trong mot thang thi bao do');
kiem(!/LanKhac/.test(doc('routes/payroll.js')) || /kpi\/sanluong/.test(doc('routes/payroll.js')),
  'payroll.js khong phai sua gi — du lieu di kem san qua dongChiTietThang');

console.log('\n=== 8. Bump ?v= o CA HAI trang ===');
const v = (s, f) => (s.match(new RegExp(f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1];
for (const f of ['module.qlsx.js', 'module.payroll.js']) {
  kiem(v(sIndex, f) === v(sM, f), f + ': index.html va m.html cung so  [' + v(sIndex, f) + ' / ' + v(sM, f) + ']');
  kiem(parseFloat(v(sIndex, f)) >= 10.79, f + '?v= >= 10.79', v(sIndex, f));
}

console.log('\n================================================================');
console.log(`KET QUA: ${dat} dat / ${truot} truot`);
process.exit(truot ? 1 : 0);
