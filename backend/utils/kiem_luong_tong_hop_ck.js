/* ================================================================================================
   kiem_luong_tong_hop_ck.js — bo tu kiem v10.10 (Nguyen 24/11/2026):
     "Them bang luong tong hop cua ca cong ty bo qua GC/in theu, CTV thiet ke.
      Xuat ra file CK theo mau cua Techcombank (ten nguoi thu huong khong dau)."

   Chay:  node backend\utils\kiem_luong_tong_hop_ck.js        (KHONG can CSDL)

   🔴 DAY LA MAN HINH SINH RA FILE CHUYEN TIEN THAT. Sai mot chu so tai khoan / mot ky tu ma ngan
   hang la tien di nham nguoi hoac ca file bi ngan hang tra ve. Nen bo kiem nay CHAY THAT ba ham
   thuan cua payroll.js (router.__kiemThu) voi du lieu gia, thay vi so chuoi trong ma nguon.

   Muc kiem:
     1. Bien dich payroll.js + module.payroll.js; co migration_v910.sql.
     2. khongDau() + dongCKTechcombank(): DUNG 8 cot, dung thu tu; cot D khong dau + chu thuong;
        cot C kieu SO; cot E / G giu nguyen CHUOI (so 0 dau khong bi nuot).
     3. lyDoKhongCK(): tong 0 / tong am / thieu so TK / thieu ma NH / du dieu kien.
     4. khoaNganHang(): "MB" = "mb bank" = "MBBank"; "Quan Doi" = "Quân Đội".
     5. payroll.js: dung lai DUNG 4 loader cua 4 tab (khong viet SQL thu hai), KHONG cong thuong
        san pham lan hai, bo nguoi khong co khoan nao, chan khi thieu cau hinh CK, ghi ro ai bi loai,
        ep chuoi cho B/E/G, moi route deu gac requireChucNang luongtonghop, KHONG de len file CK cu.
     6. Man hinh: tab CO nhanh routing + CO ham render (bay "tab moi khong co render fn"), khoi tieu
        de co dinh dung .toolbar, KHONG co cot "theo san pham", ?v= da bump.
     7. migration_v910.sql: MaNganHang la VARCHAR (khong INT), 3 cot cau hinh CK, co dong ChucNang,
        chay lai duoc nhieu lan, KHONG nap san ma ngan hang nao.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Canh gac 20 s: bo kiem treo im lang thi runner tuong la XANH (bai hoc 24/11). */
const canhGac = setTimeout(() => {
  console.log('\n  ❌ BO KIEM TREO QUA 20 GIAY — coi nhu SAI, khong duoc tuong la dat');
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
['backend/routes/payroll.js', 'frontend/js/module.payroll.js'].forEach(f => {
  const s = doc(...f.split('/'));
  if (!s) { sai++; console.log('  ❌ ' + f + ' KHONG DOC DUOC'); return; }
  try { new vm.Script(s, { filename: f }); dat++; console.log('  ✓ ' + f); }
  catch (e) { sai++; console.log('  ❌ ' + f + ' VO CU PHAP: ' + e.message); }
});
const mig = doc('database', 'migration_v910.sql');
kiem('co database/migration_v910.sql', !!mig);

const mig11 = doc('database', 'migration_v911.sql');
kiem('co database/migration_v911.sql (v10.11)', !!mig11);
const mig12 = doc('database', 'migration_v912.sql');
kiem('co database/migration_v912.sql (v10.12)', !!mig12);

/* require THAT — cac ham thuan duoc gan len router.__kiemThu (payroll.js khong noi CSDL luc nap). */
let K = null;
try { K = require(path.join(GOC, 'backend', 'routes', 'payroll.js')).__kiemThu; }
catch (e) { sai++; console.log('  ❌ KHONG require duoc routes/payroll.js: ' + e.message); }
kiem('payroll.js co export __kiemThu du 5 ham thuan',
  !!K && typeof K.khoaNganHang === 'function' && typeof K.canhBaoCK === 'function'
  && typeof K.dongCKTechcombank === 'function' && typeof K.tenHinhThuc === 'function'
  && typeof K.tenThuHuong === 'function');

if (K) {
  console.log('\n=== 2. dongCKTechcombank() — DUNG mau 8 cot ===');
  const CFG = { soThamChieu: 'AX04', tkCongTy: '2685878888', dienGiai: 'T9' };
  const NV = { HoTen: 'Nguyễn Thị Hường Đỏ', SoTaiKhoanNH: '0123456789', MaNganHang: '01311003',
               TenNganHangCK: 'QUAN DOI (MB)', Tong: 7654321.4 };
  const d = K.dongCKTechcombank(NV, CFG);
  kiem('tra ve DUNG 8 cot', Array.isArray(d) && d.length === 8, d && d.length);
  kiem('A = so tham chieu, B = tai khoan cong ty', d[0] === 'AX04' && d[1] === '2685878888', [d[0], d[1]]);
  kiem('C = so tien kieu SO, lam tron den dong', typeof d[2] === 'number' && d[2] === 7654321, d[2]);
  /* 🔴 Yeu cau TRUC TIEP cua Nguyen: "ten nguoi thu huong khong dau". */
  kiem('🔴 D = ten KHONG DAU, chu thuong (khong con nguyen am co dau, khong con chu đ)',
    d[3] === 'nguyen thi huong do', d[3]);
  kiem('D khong con ky tu ngoai a-z va khoang trang', /^[a-z ]+$/.test(String(d[3])), d[3]);
  /* 🔴 v10.12 — ten tren TAI KHOAN khac ten trong ho so la chuyen thuong; sai ten = ngan hang tra ve. */
  const dChuTK = K.dongCKTechcombank(Object.assign({}, NV, { TenChuTaiKhoan: 'Trần Thị Bích Ngà' }), CFG);
  kiem('🔴 v10.12: co TenChuTaiKhoan thi D lay TEN CHU TAI KHOAN (khong phai HoTen)',
    dChuTK[3] === 'tran thi bich nga', dChuTK[3]);
  kiem('TenChuTaiKhoan de trong / toan khoang trang -> lui ve HoTen',
    K.tenThuHuong(Object.assign({}, NV, { TenChuTaiKhoan: '   ' })) === 'nguyen thi huong do');
  kiem('khong co ca hai -> chuoi rong, KHONG vo', K.tenThuHuong({}) === '' && K.tenThuHuong(null) === '');
  /* 🔴 Bay im lang nhat cua moi file CK: so TK / ma NH bat dau bang 0 ma de kieu so la mat so 0. */
  kiem('🔴 E = so tai khoan giu nguyen CHUOI (con so 0 dau)', d[4] === '0123456789' && typeof d[4] === 'string', d[4]);
  kiem('🔴 G = ma ngan hang giu nguyen CHUOI (con so 0 dau)', d[6] === '01311003' && typeof d[6] === 'string', d[6]);
  kiem('F = dien giai, H = ten ngan hang huong', d[5] === 'T9' && d[7] === 'QUAN DOI (MB)', [d[5], d[7]]);
  const trong = K.dongCKTechcombank({ Tong: 0 }, {});
  kiem('dong thieu du lieu KHONG sinh "undefined"/"null" vao file',
    trong.every(x => x !== undefined && x !== null && String(x) !== 'undefined'), trong);

  console.log('\n=== 3. canhBaoCK() — ba canh bao, noi ro tung cai ===');
  const du = { Tong: 1000, SoTaiKhoanNH: '0123', MaNganHang: '01311003', TenNganHang: 'MB' };
  kiem('du dieu kien -> chuoi rong (khong canh bao gi)', K.canhBaoCK(du) === '', K.canhBaoCK(du));
  kiem('tong = 0 -> bao tong 0', /Tổng = 0/.test(K.canhBaoCK(Object.assign({}, du, { Tong: 0 }))));
  kiem('tong AM (tam ung nhieu hon luong) -> co canh bao, VAN hien tren bang',
    K.canhBaoCK(Object.assign({}, du, { Tong: -50000 })) !== '');
  kiem('thieu so tai khoan -> bao thieu so tai khoan',
    /số tài khoản/.test(K.canhBaoCK(Object.assign({}, du, { SoTaiKhoanNH: '  ' }))));
  kiem('thieu ma ngan hang -> bao thieu ma VA NEU TEN ngan hang de di khai',
    /mã ngân hàng/.test(K.canhBaoCK(Object.assign({}, du, { MaNganHang: '' })))
    && /MB/.test(K.canhBaoCK(Object.assign({}, du, { MaNganHang: '' }))));
  kiem('thieu ma + ten ngan hang cung trong -> van noi duoc, khong vo',
    /trống/.test(K.canhBaoCK({ Tong: 1, SoTaiKhoanNH: '1', MaNganHang: '', TenNganHang: '' })));

  console.log('\n=== 3b. tenHinhThuc() — CK / TM / chua khai (v10.11) ===');
  kiem('CK -> Chuyen khoan, TM -> Tien mat', K.tenHinhThuc('CK') === 'Chuyển khoản' && K.tenHinhThuc('TM') === 'Tiền mặt');
  kiem('chua khai (rong / null / la) -> "(chua khai)", KHONG vo',
    /chưa khai/.test(K.tenHinhThuc('')) && /chưa khai/.test(K.tenHinhThuc(null)) && /chưa khai/.test(K.tenHinhThuc('xyz')));
  kiem('khong phan biet hoa thuong', K.tenHinhThuc('ck') === 'Chuyển khoản' && K.tenHinhThuc(' tm ') === 'Tiền mặt');

  console.log('\n=== 4. khoaNganHang() — mot dong ma khop nhieu cach go ===');
  const k = K.khoaNganHang;
  kiem('khac cach go van ra MOT khoa: "MB Bank" = "mbbank" = "mb-bank"',
    k('MB Bank') === 'mbbank' && k('mbbank') === 'mbbank' && k('mb-bank') === 'mbbank');
  kiem('bo dau + thuong hoa: "Quân Đội" = "quan doi"', k('Quân Đội') === k('quan doi'), [k('Quân Đội'), k('quan doi')]);
  kiem('bo khoang trang / dau cham / gach: "Vietcombank - CN HN" = "vietcombankcnhn"',
    k('Vietcombank - CN HN') === 'vietcombankcnhn', k('Vietcombank - CN HN'));
  kiem('null / undefined / so khong lam vo', k(null) === '' && k(undefined) === '' && k(123) === '123');
}

console.log('\n=== 5. routes/payroll.js — mot nguon so, khong tra gap doi ===');
const be = doc('backend', 'routes', 'payroll.js');
const beSach = boComment(be);
const than = (beSach.match(/async function loadLuongTongHop\(pool, nam, thang\)[\s\S]*?\nrouter\.get\('\/tonghop'/) || [''])[0];
kiem('cat duoc than loadLuongTongHop', than.length > 500, than.length);
/* 🔴 Bon nguon = goi lai DUNG loader cua bon tab, khong chep SQL lan thu hai (bai hoc "ba man chep
   tay ba cau SQL" lam bao cao khai khong 640 trieu). */
kiem('nguon 1 = bang luong cong nhat (loadBangLuong) va lay ThucLinh', /loadBangLuong\(pool, nam, thang\)/.test(than) && /ThucLinh/.test(than));
kiem('nguon 2 = loadLuongKhoanMay + tongHopKhoanMay', /tongHopKhoanMay\(await loadLuongKhoanMay\(pool, nam, thang\)\)/.test(than));
kiem('nguon 3 = loadLuongLaDongGoi + tongHopKhoanMay', /tongHopKhoanMay\(await loadLuongLaDongGoi\(pool, nam, thang\)\)/.test(than));
kiem('nguon 4 = loadSoDoCat + loadGioCongCat + tongHopLuongCat',
  /tongHopLuongCat\(await loadSoDoCat\(/.test(than) && /loadGioCongCat\(pool, nam, thang\)/.test(than));
/* ⛔ Hai khoan tra cho BEN NGOAI khong duoc chui vao file chuyen luong nhan vien. */
kiem('⛔ KHONG gom GC/In theu (khong goi loader cua tab do)', !/loadLuongGcInThe|LuongGiaCong/.test(than));
kiem('⛔ KHONG gom CTV thiet ke', !/CTV|CongTacVien|maRapTheoDonCTV/.test(than));
/* 🔴 Thuong san pham DA nam trong cot Thuong cua luong cong nhat tu v9.67 — cong lan nua = tra doi. */
kiem('🔴 KHONG cong them thuong san pham (SL x don gia) lan thu hai', !/thuongSanPham|sanLuongTheoLenh/.test(than));
kiem('🔴 TONG = dung bon khoan, khong hon',
  /r\.Tong = r\.CongNhat \+ r\.KhoanMay \+ r\.LaDongGoi \+ r\.TraiVaiCat;/.test(than));
kiem('nguoi CHI co luong khoan van doc bu so tai khoan tu ho so NhanVien (khong roi khoi file CK)',
  /FROM NhanVien[\s\S]{0,80}WHERE NhanVienID IN/.test(than));
kiem('bo nguoi KHONG co khoan nao (tranh bao dong gia "n nguoi khong duoc CK")',
  /boQua = toanBo\.filter\(r => !r\.CongNhat && !r\.KhoanMay && !r\.LaDongGoi && !r\.TraiVaiCat\)/.test(than));
kiem('van DEM so nguoi da bo (khong giau)', /soNguoiKhongCoKhoanNao: boQua/.test(than));
kiem('bao ro chua tinh bang cong nhat (co Bang CongNhat) thay vi im lang tra 0', /coBangCongNhat: !!bl/.test(than));
kiem('canh bao CK dung CHUNG mot ham (khong chep lai dieu kien)', /r\.CanhBaoCK = canhBaoCK\(r\);/.test(than));
kiem('v10.11: doc them HinhThucTraLuong + ChiNhanhNH tu ho so',
  /HinhThucTraLuong/.test(than) && /ChiNhanhNH/.test(than));
/* v10.12 doi cach: khong con try/catch hai cau SELECT, ma DO cot co that (xem muc 9). */
kiem('🔴 chua chay du migration van doc duoc bang — SELECT dung theo cot CO THAT',
  /const coCot = await cotCoThat\(pool, 'NhanVien', COT_NH_TUY_CHON\)/.test(than)
  && /FROM NhanVien WHERE NhanVienID IN/.test(than));
kiem('v10.11: co goi y tick san MacDinhChon (bo nguoi tien mat / tong <= 0)',
  /r\.MacDinhChon = r\.HinhThucTraLuong !== 'TM' && r\.Tong > 0;/.test(than));

const thanCK = (beSach.match(/router\.get\('\/tonghop\/ck-techcombank'[\s\S]*?\nrouter\.get\('\/tonghop\/excel'/) || [''])[0];
kiem('cat duoc than route file CK', thanCK.length > 500, thanCK.length);
/* 🔴 v10.11 Nguyen: "KHONG RANG BUOC" — thieu cau hinh thi VAN XUAT, chi ghi canh bao vao file. */
kiem('🔴 v10.11: thieu So tham chieu / Tai khoan cong ty KHONG con chan 400',
  !/if \(!soThamChieu \|\| !tkCongTy\)[\s\S]{0,200}status\(400\)/.test(thanCK) && /thieuCauHinh/.test(thanCK));
kiem('thieu cau hinh -> ghi canh bao NGAY TRONG FILE, noi ro khai o dau',
  /CHƯA KHAI/.test(thanCK) && /Cấu hình chuyển khoản/.test(thanCK));
kiem('🔴 v10.11: xuat DUNG nhung nguoi da tick (?ids=...)',
  /req\.query\.ids/.test(thanCK) && /chon\.indexOf\(Number\(r\.NhanVienID\)\) !== -1/.test(thanCK));
kiem('khong truyen ids (goi thang URL) -> lui ve mac dinh an toan (bo nguoi co canh bao + nguoi tien mat)',
  /d\.rows\.filter\(r => !r\.CanhBaoCK && r\.HinhThucTraLuong !== 'TM'\)/.test(thanCK));
kiem('tick roi ma khong con ai trong bang -> bao ro, khong xuat file rong', /Không có người nào để xuất/.test(thanCK));
kiem('dung CHUNG ham dongCKTechcombank (khong go lai 8 cot o route)',
  /ws\.addRow\(dongCKTechcombank\(r, \{ soThamChieu, tkCongTy, dienGiai \}\)\)/.test(thanCK));
kiem('🔴 ep kieu CHUOI cho cot B / E / G', /\['B', 'E', 'G'\]\.forEach\(c => \{ dong\.getCell\(c\)\.numFmt = '@'; \}\)/.test(thanCK));
/* 🔴 v10.11: nguoi thieu thong tin VAN CO DONG trong file (khong tu loai), nhung phai to do + liet ke. */
kiem('🔴 v10.11: KHONG bo dong nao cua nguoi da tick — khong con "return" giua vong lap',
  !/if \(r\.CanhBaoCK\) \{[\s\S]{0,200}return;/.test(thanCK));
kiem('🔴 dong thieu thong tin duoc TO DO + liet ke duoi bang (bai hoc v9.32)',
  /canhBao/.test(thanCK) && /ngân hàng sẽ trả về/.test(thanCK) && /FFC00000/.test(thanCK));
kiem('cuoi file ghi da xuat bao nhieu nguoi / tong bao nhieu', /Đã xuất \$\{dsXuat\.length\} người/.test(thanCK));
kiem('dien giai mac dinh "T<thang>", thay duoc {thang}/{nam}',
  /\{thang\}/.test(thanCK) && /\('T' \+ thang\)/.test(thanCK));
/* ⛔ File CK cu (ngan hang khac, mau khac han) phai con nguyen — de len la thang sau khong xuat duoc. */
kiem('⛔ KHONG de len route file CK cu /bangluong/ck', /router\.get\('\/bangluong\/ck'/.test(beSach));
const soGac = (beSach.match(/requireChucNang\('PAYROLL', 'luongtonghop'/g) || []).length;
kiem('MOI route cua tab deu gac requireChucNang luongtonghop', soGac >= 8, 'dang ' + soGac + ' route');
kiem('route ghi (cauhinh-ck / manganhang PUT) doi quyen edit',
  /router\.put\('\/tonghop\/cauhinh-ck', requireAuth, requirePermission\('PAYROLL', 'edit'\)/.test(beSach)
  && /router\.put\('\/manganhang', requireAuth, requirePermission\('PAYROLL', 'edit'\)/.test(beSach));
kiem('doc file CK cu CHI xem truoc, khong tu ghi vao danh muc',
  /router\.post\('\/manganhang\/doc-file-ck'/.test(beSach)
  && !/INSERT INTO DanhMucMaNganHang|MERGE DanhMucMaNganHang/.test((beSach.match(/router\.post\('\/manganhang\/doc-file-ck'[\s\S]*?\nmodule\.exports/) || [''])[0]));
kiem('MaNganHang ghi xuong CSDL bang VarChar (khong Int)', /\.input\('ma', sql\.VarChar\(20\), ma\)/.test(beSach));
kiem('thieu bang DanhMucMaNganHang (chua chay migration) -> map rong, KHONG vo man hinh',
  /catch \(e\) \{[\s\S]{0,120}\}\n  return map;/.test(be) || /chưa chạy migration_v910/.test(be));

console.log('\n=== 6. Man hinh: tab CO render fn, khoi tieu de co dinh ===');
const fe = doc('frontend', 'js', 'module.payroll.js');
const feSach = boComment(fe);
kiem("TABS co dong { key: 'luongtonghop' }", /key: 'luongtonghop'/.test(feSach));
/* 🔴 Bay cu: them tab ma quen nhanh routing hoac quen ham render -> bam vao hien TRANG TRON. */
kiem("🔴 CO nhanh routing cho tab", /activeTab === 'luongtonghop'\) return renderLuongTongHop\(\);/.test(feSach));
kiem('🔴 CO than ham renderLuongTongHop()', /async function renderLuongTongHop\(\)/.test(feSach));
const thanFe = (feSach.match(/async function renderLuongTongHop\(\)[\s\S]*?\n  function moDatHinhThuc\(/) || [''])[0];
kiem('cat duoc than renderLuongTongHop', thanFe.length > 500, thanFe.length);
kiem('doc DUNG mot route /api/payroll/tonghop (khong tu cong lai so)',
  /apiGet\(`\/api\/payroll\/tonghop\?nam=\$\{selNam\}&thang=\$\{selThang\}`\)/.test(thanFe));
/* v10.11: man hinh CHI duoc cong lai khi DANG LOC (cong chinh cac dong dang hien, cung nhung con so
   may chu tra) — khong loc thi phai dung nguyen tong cua may chu. */
kiem('khong loc -> dung TONG cua may chu, co loc -> cong dong dang hien',
  /const tt = dangLoc \?/.test(thanFe) && /: t;/.test(thanFe));
/* LUAT CHUNG: tu tieu de tro len = MOT khoi co dinh khi cuon. */
kiem('🔴 khoi tieu de bọc trong .toolbar', /<div class="toolbar"/.test(thanFe));
kiem('🔴 KHONG tu viet position:sticky', !/position:\s*sticky/.test(thanFe));
kiem('🔴 KHONG boc bang trong div overflow:auto', !/overflow:\s*auto/.test(thanFe));
kiem('keo o tim vao khoi co dinh', /khoiTH\.appendChild\(hopTimTH\)/.test(thanFe));
kiem('co o tim tu dong cho bang', /themOTimTuDong\(container\)/.test(thanFe));
kiem('co nut xuat Excel + nut file CK Techcombank',
  /tonghop\/excel\?/.test(thanFe) && /tonghop\/ck-techcombank\?/.test(thanFe));
kiem('co nut Cau hinh chuyen khoan + Ma ngan hang', /btnCkCauHinh/.test(thanFe) && /btnMaNH/.test(thanFe));
kiem('canh bao khi chua tinh bang cong nhat', /coBangCongNhat/.test(thanFe));
kiem('canh bao so nguoi THIEU THONG TIN chuyen khoan', /soCanhBao/.test(thanFe));
kiem('canh bao khi chua khai cau hinh CK (van xuat duoc, hai o se trong)',
  /soThamChieu/.test(thanFe) && /sẽ TRỐNG/.test(thanFe));
kiem('bang co du 4 cot nguon + cot TONG', /TỔNG PHẢI TRẢ/.test(thanFe) && /Khoán may/.test(thanFe)
  && /Là \/ đóng gói/.test(thanFe) && /Trải vải cắt/.test(thanFe));
/* ⛔ Nguyen 24/11: "toi nham, vay bo qua" — KHONG them cot/tab "theo san pham" (no la CHI TIET cua
   cot luong cong nhat tu v9.67; them cot nua la tra gap doi). Kiem DUNG hang tieu de cot, khong kiem
   ca than ham: chu thich duoi bang VAN PHAI nhac cum tu nay de nguoi sau khong them lai. */
const theadTH = (thanFe.match(/<thead>[\s\S]*?<\/thead>/) || [''])[0];
kiem('cat duoc hang tieu de cot', theadTH.length > 100, theadTH.length);
kiem('⛔ KHONG co cot "theo san pham" (da nam trong luong cong nhat)',
  !/sản phẩm/i.test(theadTH) && !/key: 'luongsanpham'/.test(feSach));
kiem('van GIAI THICH vi sao khong co cot do (nguoi sau khong them lai)',
  /đã nằm trong lương công nhật/.test(thanFe));
kiem('ma ngan hang: co nut doc tu file CK cu, van bat nguoi dung bam Luu',
  /manganhang\/doc-file-ck/.test(feSach) && /Kiểm lại rồi bấm Lưu/.test(fe));
const v = /module\.payroll\.js\?v=([\d.]+)/.exec(doc('frontend', 'index.html'));
kiem('index.html module.payroll.js ?v >= 10.11', !!v && parseFloat(v[1]) >= 10.11, v && v[1]);

console.log('\n=== 7. migration_v910.sql ===');
kiem('tao bang DanhMucMaNganHang', /CREATE TABLE DanhMucMaNganHang/.test(mig));
kiem('🔴 MaNganHang la VARCHAR (de kieu so la mat so 0 dau)', /MaNganHang\s+VARCHAR\(20\)/.test(mig) && !/MaNganHang\s+INT/.test(mig));
kiem('mot ten ngan hang chi tro toi MOT ma (UNIQUE index)', /CREATE UNIQUE INDEX UX_DanhMucMaNganHang_Ten/.test(mig));
kiem('them du 3 cot cau hinh CK tren CauHinhLuong',
  /ADD CKTaiKhoanCongTy VARCHAR\(20\)/.test(mig) && /ADD CKSoThamChieu/.test(mig) && /ADD CKDienGiai/.test(mig));
/* TAB MOI ⇒ phai co dong ChucNang cung migration, neu khong thi khong ai BO tick duoc. */
kiem("co dong ChucNang PAYROLL/luongtonghop", /N'PAYROLL' AS ModuleCode, N'luongtonghop'/.test(mig));
kiem('chay lai nhieu lan khong hong (IF NOT EXISTS / COL_LENGTH / MERGE)',
  /IF OBJECT_ID\('DanhMucMaNganHang', 'U'\) IS NULL/.test(mig)
  && (mig.match(/COL_LENGTH\('CauHinhLuong'/g) || []).length >= 3
  && /MERGE ChucNang AS t/.test(mig));
/* ⛔ Ma Citad la du lieu cua ngan hang — phan mem KHONG tu dien vao CSDL that. */
kiem('⛔ KHONG nap san ma ngan hang nao', !/INSERT INTO DanhMucMaNganHang/.test(mig));
/* KHONG dong vao du lieu dang co: khong DELETE, va UPDATE duy nhat la nhanh MATCHED cua MERGE
   ChucNang (cap nhat ten chuc nang). */
kiem('KHONG DELETE du lieu dang co', !/\bDELETE\b/i.test(mig));
kiem('chi co DUNG MOT lenh UPDATE, nam trong MERGE ChucNang',
  (mig.match(/\bUPDATE\b/gi) || []).length === 1 && /WHEN MATCHED THEN UPDATE SET TenChucNang/.test(mig),
  (mig.match(/\bUPDATE\b/gi) || []).length);

console.log('\n=== 8. v10.11 — CHON NGUOI, NHOM HINH THUC, BO SUNG THONG TIN, KHONG RANG BUOC ===');
/* ---- migration_v911 ---- */
kiem('them cot NhanVien.HinhThucTraLuong', /ALTER TABLE NhanVien ADD HinhThucTraLuong VARCHAR\(10\) NULL/.test(mig11));
kiem('chay lai duoc nhieu lan', /IF COL_LENGTH\('NhanVien', 'HinhThucTraLuong'\) IS NULL/.test(mig11));
/* ⛔ "Khong rang buoc" ⇒ khong DEFAULT (khong ep ai vao mot hinh thuc), khong CHECK (khong chan).
   Phai LOC COMMENT truoc: chu thich dau file co ke ten hai thu nay (vap 3 lan vi quen loc). */
const mig11Sach = boComment(mig11).replace(/^\s*--.*$/gm, '');
kiem('⛔ KHONG DEFAULT / KHONG CHECK constraint (khong ep ai khai)',
  !/DEFAULT/i.test(mig11Sach) && !/CHECK\s*\(/i.test(mig11Sach));
kiem('KHONG sua du lieu dang co', !/\bDELETE\b/i.test(mig11) && !/\bUPDATE\b/i.test(mig11));

/* ---- backend ---- */
kiem('route dat hinh thuc HANG LOAT (PUT /tonghop/hinhthuc), doi quyen edit',
  /router\.put\('\/tonghop\/hinhthuc', requireAuth, requirePermission\('PAYROLL', 'edit'\), requireChucNang\('PAYROLL', 'luongtonghop'\)/.test(beSach));
kiem('route bo sung thong tin MOT nguoi (PUT /tonghop/nhanvien/:id), doi quyen edit',
  /router\.put\('\/tonghop\/nhanvien\/:id', requireAuth, requirePermission\('PAYROLL', 'edit'\), requireChucNang\('PAYROLL', 'luongtonghop'\)/.test(beSach));
/* Cat toi KHAI BAO KE TIEP (router.get('/manganhang')) — chu thich da bi boComment go. */
const thanNV = (beSach.match(/router\.put\('\/tonghop\/nhanvien\/:id'[\s\S]*?\nrouter\.get\('\/manganhang'/) || [''])[0];
kiem('cat duoc than route bo sung thong tin', thanNV.length > 300, thanNV.length);
/* 🔴 Sua ho so nhan su TU MAN LUONG ⇒ phai gioi han dung 4 cot chuyen luong. */
kiem('🔴 CHI UPDATE 4 cot (STK / ngan hang / chi nhanh / hinh thuc), KHONG dung luong - bo phan - trang thai',
  /SET SoTaiKhoanNH=@tk, TenNganHang=@nh, ChiNhanhNH=@cn,\s*\n?\s*HinhThucTraLuong=@ht WHERE NhanVienID=@id/.test(thanNV)
  && !/LuongCoBan|BoPhanID|TrangThaiLaoDong/.test(thanNV));
kiem('⛔ KHONG kiem dinh dang so tai khoan (ngan hang co STK co chu / gach)',
  !/\^\\d|isNaN|\/\^\[0-9\]/.test(thanNV));
kiem('chi nhan CK / TM / rong — gia tri la thi tu choi', /if \(ht && !HINH_THUC\[ht\]\)/.test(beSach));
kiem('cho XOA hinh thuc (ve "chua khai") — co duong lui khi dat nham ca nhom',
  /hinhThuc \|\| ''\)\.trim\(\)\.toUpperCase\(\)/.test(beSach) && /XOÁ hình thức/.test(be));
kiem('chua chay migration_v911 -> bao THANG ten file, khong de nguoi dung doan',
  /migration_v911\.sql/.test(be) && /thieuCot/.test(beSach));

/* ---- man hinh ---- */
kiem('🔴 moi dong co o TICK + co o tick TAT CA', /class="th-ck"/.test(thanFe) && /id="thTatCa"/.test(thanFe));
kiem('🔴 file CK xuat DUNG nhung nguoi da tick (gui ids)', /ids=\$\{ids\.join\(','\)\}/.test(thanFe));
kiem('nut file CK hien SO NGUOI dang chon', /File CK Techcombank \(\$\{daChon\.length\}\)/.test(thanFe));
kiem('tai file bang downloadFile (bat duoc loi may chu tra ve)', /downloadFile\(`\/api\/payroll\/tonghop\/ck-techcombank/.test(thanFe));
/* 🔴 Bay im lang: "chon tat ca" phai theo CA HAI bo loc (hinh thuc + o tim), khong phai ca bang. */
kiem('🔴 "chon tat ca" chi tick dong DANG NHIN THAY (qua ca o tim)',
  /offsetParent !== null/.test(thanFe) && /oDangNhin\(\)\.forEach/.test(thanFe));
kiem('co bo loc hinh thuc (tat ca / CK / TM / chua khai)',
  /id="thLoc"/.test(thanFe) && /value="CK"/.test(thanFe) && /value="TM"/.test(thanFe) && /value="chua"/.test(thanFe));
kiem('dang loc thi dong TONG noi ro la TONG DANG LOC', /TỔNG ĐANG LỌC/.test(thanFe));
kiem('co nut dat hinh thuc cho nguoi dang tick', /id="btnHinhThuc"/.test(thanFe) && /moDatHinhThuc\(/.test(feSach));
kiem('bam o So tai khoan de bo sung thong tin ngay tai cho',
  /class="th-sua"/.test(thanFe) && /function moSuaThongTinNH\(r\)/.test(feSach));
kiem('nguoi chua co so tai khoan van co cho bam ("(bo sung)")', /\(bổ sung\)/.test(thanFe));
kiem('cot Hinh thuc hien tren bang', /Hình thức/.test(theadTH));
/* 🔴 KHONG RANG BUOC = canh bao roi VAN cho xuat (confirm), khong chan. */
kiem('🔴 thieu thong tin / thieu cau hinh -> HOI mot cau roi VAN XUAT (khong chan)',
  /Vẫn xuất\?/.test(thanFe) && /canhBao\.length && !confirm\(/.test(thanFe));
kiem('chua tick ai -> noi ro, khong goi may chu vo ich', /Chưa tick người nào để xuất file CK/.test(thanFe));
kiem('doi ky luong -> tick lai theo goi y, KHONG giu tick cua ky cu (chuyen nham nguoi)',
  /if \(ky !== thKy\)/.test(thanFe) && /r\.MacDinhChon/.test(thanFe));
kiem('ve lai trong CUNG ky -> GIU tick nguoi dung da lam', /thChon = new Set\(\[\.\.\.thChon\]\.filter/.test(thanFe));

console.log('\n=== 9. v10.12 — DU TRUONG CUA MOT TAI KHOAN NHAN LUONG ===');
/* ---- migration_v912 ---- */
kiem('them du 3 cot: TenChuTaiKhoan / TinhThanhNH / MaNganHangNV',
  /ALTER TABLE NhanVien ADD TenChuTaiKhoan NVARCHAR\(200\) NULL/.test(mig12)
  && /ALTER TABLE NhanVien ADD TinhThanhNH NVARCHAR\(200\) NULL/.test(mig12)
  && /ALTER TABLE NhanVien ADD MaNganHangNV VARCHAR\(20\) NULL/.test(mig12));
kiem('🔴 MaNganHangNV la VARCHAR (de kieu so la mat so 0 dau)', !/MaNganHangNV\s+INT/i.test(mig12));
kiem('chay lai duoc nhieu lan (COL_LENGTH cho ca 3 cot)',
  (mig12.match(/IF COL_LENGTH\('NhanVien'/g) || []).length === 3);
const mig12Sach = boComment(mig12).replace(/^\s*--.*$/gm, '');
kiem('⛔ KHONG DEFAULT / KHONG CHECK (khong ep ai khai)',
  !/DEFAULT/i.test(mig12Sach) && !/CHECK\s*\(/i.test(mig12Sach));
kiem('KHONG sua du lieu dang co', !/\bDELETE\b/i.test(mig12) && !/\bUPDATE\b/i.test(mig12));

/* ---- backend: do cot co that thay cho try/catch ---- */
kiem('co danh sach trang COT_NH_TUY_CHON du 4 cot them dan',
  /const COT_NH_TUY_CHON = \['HinhThucTraLuong', 'TenChuTaiKhoan', 'TinhThanhNH', 'MaNganHangNV'\]/.test(beSach));
kiem('🔴 DO cot co that truoc khi SELECT (chay thieu mot migration van xem duoc bang tien)',
  /async function cotCoThat\(pool, bang, ds\)/.test(beSach)
  && /INFORMATION_SCHEMA\.COLUMNS/.test(beSach)
  && /await cotCoThat\(pool, 'NhanVien', COT_NH_TUY_CHON\)/.test(beSach));
kiem('khong con try/catch hai cau SELECT cua v10.11', !/\} catch \(e\) \{\s*\n\s*ganHoSo\(/.test(beSach));
kiem('ten cot ghep vao SQL lay tu HANG SO trong ma, khong tu nguoi dung',
  !/req\.(body|query|params)[\s\S]{0,80}COT_NH_TUY_CHON/.test(beSach));
/* ---- backend: uu tien ma rieng + ten thu huong ---- */
kiem('🔴 ma ngan hang KHAI RIENG de len ma tra theo ten',
  /r\.MaNganHang = String\(r\.MaNganHangNV \|\| ''\)\.trim\(\) \|\| \(hit \? hit\.ma : ''\)/.test(than));
kiem('noi ro ma lay tu dau (nv \/ dm) de doi chieu khoi doan', /r\.NguonMaNH =/.test(than));
kiem('tra san ten se in vao cot D de man hinh soi truoc', /r\.TenThuHuongCK = tenThuHuong\(r\)/.test(than));
kiem('doc them 3 cot v10.12 tu ho so',
  /r\.TenChuTaiKhoan = nv\.TenChuTaiKhoan/.test(than) && /r\.TinhThanhNH = nv\.TinhThanhNH/.test(than)
  && /r\.MaNganHangNV = nv\.MaNganHangNV/.test(than));
/* ---- backend: route luu du truong ---- */
kiem('route luu nhan DU 7 o cua mot tai khoan',
  /tenChuTaiKhoan/.test(thanNV) && /maNganHangNV/.test(thanNV) && /tinhThanhNH/.test(thanNV)
  && /soTaiKhoanNH/.test(thanNV) && /tenNganHang/.test(thanNV) && /chiNhanhNH/.test(thanNV) && /hinhThucTraLuong/.test(thanNV));
kiem('chi UPDATE cot CO THAT (cot nao chua co thi bo qua, khong vo nut Luu)',
  /const ghi = Object\.keys\(dat\)\.filter\(c => !dat\[c\]\.tuyChon \|\| coCot\.indexOf\(c\) !== -1\)/.test(thanNV));
kiem('tra ve danh sach cot CON THIEU de man hinh noi ten file migration', /thieuCot: COT_NH_TUY_CHON\.filter/.test(thanNV));
kiem('⛔ VAN khong dung toi luong \/ bo phan \/ trang thai lao dong',
  !/LuongCoBan|BoPhanID|TrangThaiLaoDong|NgayVao/.test(thanNV));
/* ---- man hinh ---- */
kiem('popup co DU 7 o', /id="nhChuTK"/.test(feSach) && /id="nhTK"/.test(feSach) && /id="nhTen"/.test(feSach)
  && /id="nhMaNH"/.test(feSach) && /id="nhCN"/.test(feSach) && /id="nhTinh"/.test(feSach) && /id="nhHT"/.test(feSach));
kiem('moi o noi ro no di vao COT NAO cua file CK',
  /cột D/.test(fe) && /cột E/.test(fe) && /cột G/.test(fe) && /Province/.test(fe) && /Branch/.test(fe));
kiem('xem truoc ten se in vao cot D ngay khi go', /id="nhXemTen"/.test(feSach) && /boDau\(oChu\.value/.test(feSach));
/* 🔴 Khong tu viet regex chua ky tu dau — dung boDau() cua common.js (loc theo MA ky tu). */
kiem('🔴 dung boDau() dung chung, KHONG tu viet regex dau trong module.payroll.js',
  !/normalize\('NFD'\)/.test(feSach));
kiem('bang hien ten chu TK khi KHAC ho ten (do moi la ten in vao file)',
  /TenChuTaiKhoan && String\(r\.TenChuTaiKhoan\)\.trim\(\) !== String\(r\.HoTen/.test(thanFe));
kiem('luu xong ma thieu cot -> bao THANG ten ca hai file migration',
  /migration_v911\.sql/.test(fe) && /migration_v912\.sql/.test(fe));
const vTH = /module\.payroll\.js\?v=([\d.]+)/.exec(doc('frontend', 'index.html'));
kiem('index.html module.payroll.js ?v >= 10.12', !!vTH && parseFloat(vTH[1]) >= 10.12, vTH && vTH[1]);
/* File Excel doi chieu phai hien ten se in vao file CK — de soat truoc khi gui ngan hang. */
kiem('Excel doi chieu co cot "Ten thu huong (in vao file CK)" + Chi nhanh',
  /Tên thụ hưởng \(in vào file CK\)/.test(beSach) && /'Chi nhánh'/.test(beSach));

clearTimeout(canhGac);
console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
process.exit(sai ? 1 : 0);
