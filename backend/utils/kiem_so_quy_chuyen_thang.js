/* ================================================================================================
   kiem_so_quy_chuyen_thang.js — bo tu kiem v10.13 (Nguyen 25/11/2026):
     "Phieu thu tien hinh thuc chuyen khoan THANG khong qua quy, nhung hien tai dang vao quy tien
      mat. Cai nay cho vao quy tk chung hoac quy ck thang."

   Chay:  node backend\utils\kiem_so_quy_chuyen_thang.js        (KHONG can CSDL)

   🔴 DAY LA MAN SO QUY — con so "Tổng tiền đang có" cua ca cong ty. Lam sai la bao cao sai tien.
   Loi goc: `laTM = h => h !== 'Chuyển khoản'` nen hinh thuc 'Chuyển thẳng' roi vao QUY TIEN MAT.
   baocao.js da vá tu v7.94 (`quaQuy`), congno.js thi CHUA — dung cai bay "mot cong thuc, nhieu man
   chep tay". Bo kiem nay khoa CA BA noi phai cung mot luat.

   Muc kiem:
     1. Bien dich congno.js + baocao.js + module.congno.js.
     2. Hai ham phan loai quy (chay THAT): 'Chuyển thẳng' KHONG phai quy tien mat; 'Tiền mặt', rong,
        NULL, chu la thi LA quy tien mat; 'Chuyển khoản' thi khong.
     3. tinhSoQuy(): quy tien mat loai chuyen thang; co dong rieng ChuyenThang voi khongVaoTong.
     4. duLieuSoQuy(): danh sach trang co 'ChuyenThang'; nhanh TienMat loai ca hai hinh thuc; co
        nhanh rieng cho ChuyenThang; dau ky = 0.
     5. BA NOI CUNG MOT LUAT (congno tinhSoQuy · congno duLieuSoQuy · baocao quaQuy).
     6. Man hinh: KHONG cong dong khongVaoTong vao "Tổng tiền đang có"; co giai thich; ?v= da bump.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const canhGac = setTimeout(() => {
  console.log('\n  ❌ BO KIEM TREO QUA 20 GIAY — coi nhu SAI');
  process.exit(1);
}, 20000);
canhGac.unref && canhGac.unref();

const GOC = path.join(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
let sai = 0, dat = 0;
function kiem(ten, dung, td) {
  if (dung) { dat++; console.log('  ✓ ' + ten); }
  else { sai++; console.log('  ❌ ' + ten + (td !== undefined ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
}
const boComment = (s) => s.replace(/image\/\*/g, 'image/').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

console.log('\n=== 1. BIEN DICH ===');
['backend/routes/congno.js', 'backend/routes/baocao.js', 'frontend/js/module.congno.js'].forEach(f => {
  const s = doc(...f.split('/'));
  if (!s) { sai++; console.log('  ❌ ' + f + ' KHONG DOC DUOC'); return; }
  try { new vm.Script(s, { filename: f }); dat++; console.log('  ✓ ' + f); }
  catch (e) { sai++; console.log('  ❌ ' + f + ' VO CU PHAP: ' + e.message); }
});

let K = null;
try { K = require(path.join(GOC, 'backend', 'routes', 'congno.js')).__kiemThu; }
catch (e) { sai++; console.log('  ❌ KHONG require duoc routes/congno.js: ' + e.message); }
kiem('congno.js export du 2 ham phan loai quy',
  !!K && typeof K.laChuyenThang === 'function' && typeof K.laQuyTienMat === 'function');

if (K) {
  console.log('\n=== 2. PHAN LOAI MOT PHIEU VAO QUY NAO (chay that) ===');
  kiem("'Chuyển thẳng' la chuyen thang", K.laChuyenThang('Chuyển thẳng') === true);
  kiem("'Chuyển thẳng' co khoang trang thua van nhan ra", K.laChuyenThang('  Chuyển thẳng  ') === true);
  /* 🔴 CHINH LOI NGUYEN BAO: truoc v10.13 cau nay tra TRUE (vi chi hoi "khac 'Chuyển khoản'"). */
  kiem("🔴 'Chuyển thẳng' KHONG phai quy tien mat", K.laQuyTienMat('Chuyển thẳng') === false);
  kiem("'Chuyển khoản' KHONG phai quy tien mat", K.laQuyTienMat('Chuyển khoản') === false);
  kiem("'Tiền mặt' LA quy tien mat", K.laQuyTienMat('Tiền mặt') === true);
  /* Phieu cu co the de trong / NULL hinh thuc ⇒ van phai vao ket, khong duoc roi ra ngoai moi quy
     (roi ra la tien bien mat khoi "Tổng tiền đang có"). */
  kiem('hinh thuc rong / NULL / chu la -> VAN la quy tien mat (khong lam tien bien mat)',
    K.laQuyTienMat('') === true && K.laQuyTienMat(null) === true
    && K.laQuyTienMat(undefined) === true && K.laQuyTienMat('Ghi so') === true);
  kiem('khong nham lan hai ham', K.laChuyenThang('Tiền mặt') === false && K.laChuyenThang('Chuyển khoản') === false);
}

const be = doc('backend', 'routes', 'congno.js');
const beSach = boComment(be);

console.log('\n=== 3. tinhSoQuy() — bang SO QUY ===');
const thanTinh = (beSach.match(/async function tinhSoQuy\(pool\)[\s\S]*?\nrouter\.get\('\/soquy'/) || [''])[0];
kiem('cat duoc than tinhSoQuy', thanTinh.length > 400, thanTinh.length);
kiem('🔴 quy tien mat dung laQuyTienMat (da loai chuyen thang)',
  /thu: tong\(thu, x => laQuyTienMat\(x\.HinhThuc\)\)/.test(thanTinh)
  && !/thu: tong\(thu, x => laTM\(x\.HinhThuc\)\)/.test(thanTinh));
kiem('co dong rieng loai ChuyenThang', /loai: 'ChuyenThang'/.test(thanTinh));
kiem('🔴 dong do mang co khongVaoTong (khong cong vao Tổng tiền đang có)', /khongVaoTong: true/.test(thanTinh));
kiem('dau ky cua dong do = 0 (khong phai mot quy co so du)', /loai: 'ChuyenThang'[\s\S]{0,120}dauKy: 0/.test(thanTinh));
kiem('chi hien khi CO phat sinh (khong moc them dong la khi khong co gi)',
  /if \(ctThu \|\| ctChi\) \{/.test(thanTinh));
/* ⛔ Phuong an "quy tk chung": gom chuyen thang vao dong "chưa gán tài khoản" la KHAI KHONG so du
   ngan hang (tien do khong nam trong tai khoan nao cua cong ty). Dong do phai GIU nguyen dieu kien
   cu: chi gom phieu CHUYEN KHOAN ma thieu TaiKhoanNHID. */
kiem('⛔ dong "chưa gán tài khoản" VAN chi gom phieu chuyen khoan thieu so TK',
  /const thuLe = tong\(thu, x => !laTM\(x\.HinhThuc\) && !x\.TaiKhoanNHID\)/.test(thanTinh)
  && /loai: 'ChuaGan'/.test(thanTinh));

console.log('\n=== 4. duLieuSoQuy() — so chi tiet + file Excel (CUNG mot ham) ===');
const thanDL = (beSach.match(/async function duLieuSoQuy\(pool, opt\)[\s\S]*?\n  const thu = /) || [''])[0];
kiem('cat duoc than duLieuSoQuy', thanDL.length > 300, thanDL.length);
/* 🔴 Quen them vao danh sach trang thi ?quy=ChuyenThang roi vao nhanh else = TienMat: bam vao dong
   moi lai ra so quy tien mat (dung bay da mac o v8.72). */
kiem('🔴 danh sach trang CO ChuyenThang',
  /\['NganHang', 'ChuaGan', 'ChuyenThang'\]\.indexOf\(opt\.loai\) !== -1/.test(thanDL));
kiem('🔴 nhanh TienMat loai CA "Chuyển khoản" LAN "Chuyển thẳng"',
  /NOT IN \(N'Chuyển khoản', N'\$\{HT_CHUYEN_THANG\}'\)/.test(thanDL));
kiem('co nhanh rieng cho ChuyenThang, loc dung theo hinh thuc',
  /loai === 'ChuyenThang'/.test(thanDL) && /HinhThuc = N'\$\{HT_CHUYEN_THANG\}'/.test(thanDL));
kiem('nhanh do KHONG doc so du dau ky tu cau hinh (dau ky = 0)',
  !/loai === 'ChuyenThang'[\s\S]{0,200}QUY_TIEN_MAT_DAU_KY/.test(thanDL));

console.log('\n=== 5. BA NOI CUNG MOT LUAT ===');
const bc = boComment(doc('backend', 'routes', 'baocao.js'));
kiem('baocao.js van loai chuyen thang khoi quy (quaQuy, co tu v7.94)',
  /const quaQuy = h => !laChuyenThang\(h\);/.test(bc)
  && /themQuy\('Quỹ tiền mặt', '', quyTMDauKyGoc, x => quaQuy\(x\.HinhThuc\) && laTM\(x\.HinhThuc\)/.test(bc));
kiem('popup chi tiet cua baocao cung loai (khong thi tong popup khac bang)',
  /loc = r => !laChuyenThang\(r\.HinhThuc\) && laTM\(r\.HinhThuc\)/.test(bc));
/* Sau v10.13 trong congno.js KHONG duoc con cho nao coi "khac 'Chuyển khoản'" la tien mat. */
const conSotTM = (beSach.match(/HinhThuc, N'Tiền mặt'\) <> N'Chuyển khoản'/g) || []).length;
kiem('🔴 congno.js khong con dieu kien tien mat kieu cu (<> Chuyển khoản)', conSotTM === 0, 'con ' + conSotTM + ' cho');

console.log('\n=== 6. MAN HINH SO QUY ===');
const fe = doc('frontend', 'js', 'module.congno.js');
const feSach = boComment(fe);
const thanFe = (feSach.match(/async function renderSoQuy\(perm\)[\s\S]*?\n  \/\* =|async function renderSoQuy\(perm\)[\s\S]*?\n  async function soChiTietQuy/) || [''])[0];
kiem('cat duoc than renderSoQuy', thanFe.length > 400, thanFe.length);
kiem('🔴 TONG TIEN DANG CO bo qua dong khongVaoTong',
  /q\.khongVaoTong \? 0 : \(Number\(q\.soDu\) \|\| 0\)/.test(thanFe));
kiem('dong ChuyenThang co bieu tuong + mau nen rieng',
  /ChuyenThang/.test(thanFe) && /nenQuy/.test(thanFe));
kiem('noi RO vi sao khong cong vao tong', /không vào két/.test(fe) && /không cộng/.test(fe));
kiem('bao khi ve thu va ve chi LECH (co phieu thu chua co phieu chi kem)', /Lệch/.test(fe));
kiem('van bam duoc de xem so (dung chung class .act-quy)', /class="act-quy/.test(thanFe));
const v = /module\.congno\.js\?v=([\d.]+)/.exec(doc('frontend', 'index.html'));
kiem('index.html module.congno.js ?v >= 10.13', !!v && parseFloat(v[1]) >= 10.13, v && v[1]);

/* 🔴 HAI CHO cong tong cua cung mot route: man So quy VA dai the tren Dashboard. Sua mot cho thi
   cho kia van thoi phong "Tiền đang có" — dung kieu loi "nhieu man doc chung mot nguon". */
console.log('\n=== 7. DASHBOARD (dai the "Tiền đang có") ===');
const fd = doc('frontend', 'js', 'module.dashboard.js');
const fdSach = boComment(fd);
kiem('dashboard van goi lai route san co, khong tu tinh', /apiGet\('\/api\/congno\/soquy'\)/.test(fdSach));
kiem('🔴 tong cua dashboard cung BO QUA dong khongVaoTong',
  /const vaoTong = q => !q\.khongVaoTong;/.test(fdSach)
  && /soQuy\.filter\(vaoTong\)\.reduce/.test(fdSach));
kiem('the cua dong do van HIEN (khong giau), nhung ghi ro khong cong vao tong',
  /soQuy\.filter\(q => q\.khongVaoTong\)\.map/.test(fdSach) && /không cộng vào tiền đang có/.test(fd));
const vd = /module\.dashboard\.js\?v=([\d.]+)/.exec(doc('frontend', 'index.html'));
kiem('index.html module.dashboard.js ?v >= 10.13', !!vd && parseFloat(vd[1]) >= 10.13, vd && vd[1]);

clearTimeout(canhGac);
console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
process.exit(sai ? 1 : 0);
