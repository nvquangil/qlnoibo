/* ================================================================================================
   KIEM CHUNG v10.46 — PHIEU LUONG TONG HOP (bam vao ten o Luong tong hop) + CANH BAO BAO HIEM
   ------------------------------------------------------------------------------------------------
   Nguyen 2/12/2026: *"Luong tong hop, click vao tung nguoi de ra phieu luong. Cong nhan may hien tai
   chi co luong khoan may vay ho dong BHXH thi cau hinh o dau, hay nhu nao de tru tien ho."*

   BON CHO DE SAI:
     1. PHIEU KHONG KHEP: thu nhap - khoan tru phai ra DUNG cot TONG PHAI TRA cua bang. Lech mot dong
        la ke toan tra sai tien. ⇒ CHAY THAT ham ve phieu (vm) voi so gia dinh, roi CONG LAI tu chinh
        chuoi HTML in ra.
     2. Tho may 0 cong, chi co tien BH phai tru: dong "Luong cong nhat (truoc khau tru)" van PHAI
        hien (an di thi nguoi doc thay tru BH ma khong biet tru cua cai gi).
     3. Ban IN phat cho nguoi lao dong KHONG duoc mang canh bao noi bo ("chua khai muc dong BHXH").
        Hai lop: may chu xoa o /tonghop/cuatoi, man hinh truyen anCanhBao.
     4. Route CHU phai dung TRUOC route :param (luat v5.59).

   ⚠️ KHONG ghim so `?v=` va KHONG ghim so dong — chi doi hoi index.html va m.html mang CUNG mot so.

   Chay:  node backend\utils\kiem_phieu_luong_tong_hop.js     (tu thu muc goc QLNoiBo)
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* 🔴 Doc HET file o DAU — khai const giua chung la TDZ, sap giua chung va cac muc sau khong bao gio chay. */
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');
const sCommon = doc('../frontend/js/common.js');
const sPayBE = doc('routes/payroll.js');
const sPayFE = doc('../frontend/js/module.payroll.js');
const sMyPay = doc('../frontend/js/module.mypay.js');
const sIndex = doc('../frontend/index.html');
const sMHtml = doc('../frontend/m.html');
const sLuongCNGoc = doc('utils/luongCongNhat.js');
const sHrmBEGoc = doc('routes/hrm.js');
const sHrmFEGoc = doc('../frontend/js/module.hrm.js');
const sGop = doc('../database/tao_file_cai_dat.js');

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m) => (dk ? OK(m) : NO(m));

/* Canh gac: bo kiem TREO = xanh gia. 20 giay la het. */
const gac = setTimeout(() => {
  console.log('\n  SAI  QUA 20 GIAY — bo kiem treo, coi nhu KHONG DAT');
  process.exit(1);
}, 20000);

/* Bo comment JS bang cach QUET TUNG KY TU (chuoi chua "/*" nhu 'image/*' phai giu nguyen) —
   bai hoc 27/11: boComment() cu nuot ca chuoi, bao do ba lan trong khi ma nguon dung. */
function boCommentJs(s) {
  let r = '', i = 0, n = s.length;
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

console.log('\n=== 0. TU KIEM ham bo comment (dung no de ket luan "KHONG chua X") ===');
kiem(boCommentJs(`const a = 'image/*'; /* bo */ const b = 1;`).indexOf("'image/*'") !== -1,
  'boCommentJs GIU chuoi chua /* , chi bo comment that');

/* ================================================================================================
   1. CHAY THAT ham ve phieu — day moi la kiem HANH VI, khong phai so chuoi.
   ============================================================================================== */
console.log('\n=== 1. phieuLuongTongHopHtml CHAY THAT (vm) ===');
function trichHam(nguon, ten) {
  const i = nguon.indexOf('function ' + ten + '(');
  if (i < 0) return '';
  /* Ham khai o CAP CAO NHAT cua common.js ⇒ ket thuc o dong chi co dung mot dau } sat le trai.
     Khong dem ngoac: ngoac nam trong template literal se dem sai. */
  const sau = nguon.slice(i);
  const m = /\n\}\s*(\n|$)/.exec(sau);
  return m ? sau.slice(0, m.index + 2) : '';
}
const maHam = trichHam(sCommon, 'phieuLuongTongHopHtml');
kiem(maHam.length > 200, 'trich duoc ham phieuLuongTongHopHtml tu common.js');

let vePhieu = null;
if (maHam) {
  const boc = {
    /* fmtNumber that cua he thong dinh dang co dau cham; o day chi can SO de cong lai duoc. */
    fmtNumber: (v) => String(Math.round(Number(v) || 0)),
    escapeHtml: (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  };
  try {
    vm.createContext(boc);
    vm.runInContext(maHam + '\n;globalThis.__ve = phieuLuongTongHopHtml;', boc);
    vePhieu = boc.__ve;
  } catch (e) { NO('chay duoc ham trong vm — ' + e.message); }
  kiem(typeof vePhieu === 'function', 'ham chay duoc trong vm (khong loi cu phap)');
}

/* Lay cac cap [nhan, so] tu bang HTML cua phieu.
   ⚠️ Phai cho phep XUONG DONG giua hai o: dong TONG THUC NHAN duoc viet tren hai dong nguon.
   Nhan tim theo CHU CO DAU vi do la chu that tren phieu (nhu kiem_don_gia_theo_giao_gia_cong.js). */
function docDong(html) {
  const ds = [];
  const re = /<tr>\s*<td[^>]*>\s*(?:<b>)?([^<]*?)(?:<\/b>)?\s*<\/td>\s*<td[^>]*>\s*(-?\d+)\s*<\/td>\s*<\/tr>/g;
  let m;
  while ((m = re.exec(html)) !== null) ds.push([m[1].trim(), Number(m[2])]);
  return ds;
}
function timDong(ds, chua) {
  const h = ds.find(x => x[0].indexOf(chua) !== -1);
  return h ? h[1] : null;
}

if (vePhieu) {
  /* ---- Truong hop A: nguoi CONG NHAT binh thuong, co BH + thue + tam ung ---- */
  const A = {
    nam: 2026, thang: 11, coBangCongNhat: true, tyLeBH: 10.5,
    HoTen: 'Nguyen Thi A', MaNhanVien: 'NV001', CoDongCongNhat: true,
    ThuNhapCongNhat: 9000000, KhoanMay: 0, LaDongGoi: 0, TraiVaiCat: 0, DieuChinh: 0,
    MucDongBH: 5000000, TongBH: 525000, ThueTru: 100000, TamUng: 400000,
    CongNhat: 7975000, Tong: 7975000, HinhThucTraLuong: 'CK', SoTaiKhoanNH: '123', TenNganHang: 'TCB'
  };
  const hA = vePhieu(A), dA = docDong(hA);
  const thuA = timDong(dA, 'Cộng thu nhập'), truA = timDong(dA, 'Cộng các khoản trừ'), tongA = timDong(dA, 'TỔNG THỰC NHẬN');
  kiem(thuA === 9000000, 'A: cong thu nhap = 9.000.000 (dang co ' + thuA + ')');
  kiem(truA === 1025000, 'A: cong cac khoan tru = 525.000 + 100.000 + 400.000 (dang co ' + truA + ')');
  kiem(tongA === 7975000, 'A: TONG THUC NHAN = cot TONG PHAI TRA cua bang (dang co ' + tongA + ')');
  kiem(thuA - truA === tongA, 'A: PHIEU KHEP — thu nhap - khoan tru = tong thuc nhan');
  kiem(hA.indexOf('10,5%') !== -1, 'A: nhan bao hiem ghi ro ty le 10,5% (dau PHAY, kieu Viet)');
  kiem(hA.indexOf('muc dong') !== -1 || hA.indexOf('mức đóng') !== -1, 'A: nhan bao hiem ghi ro CAN CU la muc dong, khong phai luong thang');

  /* ---- Truong hop B: THO MAY khoan, 0 cong, chi co tien BH phai tru (chinh cau hoi cua Nguyen) ---- */
  const B = {
    nam: 2026, thang: 11, coBangCongNhat: true, tyLeBH: 10.5,
    HoTen: 'Tran Thi B', MaNhanVien: 'NV002', CoDongCongNhat: true,
    ThuNhapCongNhat: 0, KhoanMay: 6000000, LaDongGoi: 0, TraiVaiCat: 0, DieuChinh: 0,
    MucDongBH: 5000000, TongBH: 525000, ThueTru: 0, TamUng: 0,
    CongNhat: -525000, Tong: 5475000, HinhThucTraLuong: 'CK'
  };
  const hB = vePhieu(B), dB = docDong(hB);
  kiem(timDong(dB, 'Cộng thu nhập') === 6000000, 'B: thu nhap = 6.000.000 (khoan may)');
  kiem(timDong(dB, 'Cộng các khoản trừ') === 525000, 'B: khoan tru = 525.000 (BH)');
  kiem(timDong(dB, 'TỔNG THỰC NHẬN') === 5475000, 'B: TONG THUC NHAN = 5.475.000 (da tru BH)');
  kiem(timDong(dB, 'Lương công nhật') === 0,
    'B: VAN hien dong "Luong cong nhat (truoc khau tru)" = 0 — an di thi khong biet tru BH cua cai gi');
  kiem(timDong(dB, 'Khoán may') === 6000000, 'B: co dong Khoan may');
  kiem(timDong(dB, 'Thuế TNCN') === null && timDong(dB, 'Tạm ứng') === null,
    'B: dong 0 dong (thue, tam ung) duoc AN — phieu khong day dong 0');

  /* ---- Truong hop C: dieu chinh am + canh bao noi bo ---- */
  const C = Object.assign({}, B, { DieuChinh: -200000, Tong: 5275000, CanhBaoBH: 'Chua khai Muc dong BHXH tren hop dong' });
  const hC = vePhieu(C), dC = docDong(hC);
  kiem(timDong(dC, 'Điều chỉnh') === -200000, 'C: dong Dieu chinh AM hien ra');
  kiem(timDong(dC, 'Cộng thu nhập') - timDong(dC, 'Cộng các khoản trừ') === timDong(dC, 'TỔNG THỰC NHẬN'),
    'C: PHIEU VAN KHEP khi co dieu chinh am');
  kiem(hC.indexOf('Chua khai Muc dong BHXH') !== -1, 'C: ban MAN HINH co canh bao noi bo');
  kiem(vePhieu(C, { anCanhBao: true }).indexOf('Chua khai Muc dong BHXH') === -1,
    'C: ban IN (anCanhBao) KHONG mang canh bao noi bo — phat cho cong nhan');

  /* ---- Truong hop D: hop dong kieu KHOAN (v10.46) — doi NHAN dong dau ---- */
  const D = Object.assign({}, B, { KieuLuong: 'Khoan', ThuNhapCongNhat: 500000, Tong: 5975000 });
  const hD = vePhieu(D), dD = docDong(hD);
  kiem(timDong(dD, 'Chuyên cần + phụ cấp') === 500000,
    'D: kieu KHOAN doi nhan thanh "Chuyen can + phu cap", khong goi la luong cong nhat');
  kiem(hD.indexOf('Lương công nhật (trước khấu trừ)') === -1,
    'D: kieu KHOAN KHONG con nhan "Luong cong nhat (truoc khau tru)"');
  kiem(timDong(dD, 'Cộng thu nhập') - timDong(dD, 'Cộng các khoản trừ') === timDong(dD, 'TỔNG THỰC NHẬN'),
    'D: PHIEU VAN KHEP voi kieu Khoan');

  /* ---- Truong hop E: LAM TRON THUC LINH (ra soat 2/12 bat duoc) ----
     CauHinhLuong.LamTronThucLinh mac dinh 1.000 ⇒ ThucLinh la so DA lam tron. Tho may Khoan 0 cong:
     thu nhap goc = 0, BH 496.650 ⇒ thuc linh tho -496.650 ⇒ lam tron -497.000.
     Neu dung "ThucLinh + BH + thue + tam ung - dieu chinh" de dung nguoc thu nhap goc thi ra -350,
     phieu in "Chuyen can + phu cap: -350" — vo nghia. Nay thu nhap goc lay tu cot da luu, phan lam
     tron tach thanh MOT DONG RIENG. */
  const E = {
    nam: 2026, thang: 11, coBangCongNhat: true, tyLeBH: 10.5,
    HoTen: 'Le Thi E', MaNhanVien: 'NV003', CoDongCongNhat: true, KieuLuong: 'Khoan',
    ThuNhapCongNhat: 0, LamTron: -350,
    KhoanMay: 6000000, LaDongGoi: 0, TraiVaiCat: 0, DieuChinh: 0,
    MucDongBH: 4730000, TongBH: 496650, ThueTru: 0, TamUng: 0,
    CongNhat: -497000, Tong: 5503000
  };
  const hE = vePhieu(E), dE = docDong(hE);
  kiem(timDong(dE, 'Chuyên cần + phụ cấp') === 0,
    'E: dong thu nhap = 0 (KHONG dinh -350 cua lam tron) — dang co ' + timDong(dE, 'Chuyên cần + phụ cấp'));
  kiem(timDong(dE, 'Làm tròn') === -350, 'E: phan lam tron hien thanh MOT DONG RIENG (-350)');
  kiem(timDong(dE, 'Cộng thu nhập') - timDong(dE, 'Cộng các khoản trừ') === timDong(dE, 'TỔNG THỰC NHẬN')
    && timDong(dE, 'TỔNG THỰC NHẬN') === 5503000,
    'E: PHIEU KHEP va bang dung cot TONG PHAI TRA (5.503.000)');
  kiem(vePhieu(Object.assign({}, E, { LamTron: 0 })).indexOf('Làm tròn') === -1,
    'E: khong co chenh lech thi KHONG hien dong Lam tron');
}

/* ================================================================================================
   2. MAY CHU — route va luat
   ============================================================================================== */
console.log('\n=== 2. backend/routes/payroll.js ===');
const beKhongCmt = boCommentJs(sPayBE);
const viTriCuaToi = beKhongCmt.indexOf("router.get('/tonghop/cuatoi'");
const viTriNV = beKhongCmt.indexOf("router.get('/tonghop/nhanvien/:id'");
kiem(viTriCuaToi > 0, 'co route GET /tonghop/cuatoi (MYPAY)');
kiem(viTriNV > 0, 'co route GET /tonghop/nhanvien/:id (ke toan)');
kiem(viTriCuaToi > 0 && viTriNV > 0 && viTriCuaToi < viTriNV,
  'route CHU dung TRUOC route :param (luat v5.59)');
kiem(/phieuTongHopCuaNguoi\(d,/.test(beKhongCmt) && (beKhongCmt.match(/phieuTongHopCuaNguoi\(/g) || []).length >= 3,
  'CA HAI route dung CHUNG phieuTongHopCuaNguoi (khong chep cong thuc hai ban)');
kiem(/loadLuongTongHop\(pool, nam, thang\)/.test(beKhongCmt),
  'phieu lay so tu CHINH loadLuongTongHop cua bang — khong tinh lai duong khac');
/* Quyen: route cua ke toan phai gac du ba lop nhu cac route /tonghop khac. */
const khoiNV = beKhongCmt.slice(viTriNV, viTriNV + 400);
kiem(/requireAuth/.test(khoiNV) && /requirePermission\('PAYROLL', 'view'\)/.test(khoiNV) && /requireChucNang\('PAYROLL', 'luongtonghop'\)/.test(khoiNV),
  '/tonghop/nhanvien/:id gac du requireAuth + PAYROLL view + chuc nang luongtonghop');
const khoiCT = beKhongCmt.slice(viTriCuaToi, viTriNV);
kiem(/Users WHERE UserID=@uid/.test(khoiCT), '/tonghop/cuatoi chi lay NhanVienID cua CHINH nguoi dang dang nhap');
kiem(/phieu\.CanhBaoBH = ''/.test(khoiCT),
  '/tonghop/cuatoi XOA canh bao noi bo truoc khi tra ve cho nguoi lao dong');
/* Canh bao BH chi duoc xet khi thang do DA tinh bang luong — khong thi ai cung "khong co dong" (do oan). */
kiem(/if \(bl && !r\.CoDongCongNhat/.test(beKhongCmt),
  'canh bao "chua tru BH" chi xet khi DA co bang luong cong nhat thang do (tranh do oan)');
kiem(/CoCotMucDongBH/.test(beKhongCmt) && /hasOwnProperty\.call\(r, 'MucDongBH'\)/.test(beKhongCmt),
  'CSDL chua co cot MucDongBH (truoc v890) thi KHONG ket luan "chua khai muc dong"');
kiem(/soCanhBaoBH/.test(beKhongCmt), 'tra ve soCanhBaoBH de man hinh reo bang canh bao');
/* 🔴 Thu nhap goc phai lay tu COT DA LUU, khong dung nguoc tu ThucLinh (ThucLinh da lam tron nghin). */
kiem(/ThuNhapGoc = \(Number\(r\.TnChiuThue\) \|\| 0\) \+ \(Number\(r\.TnMienThue\) \|\| 0\)/.test(beKhongCmt),
  'ThuNhapGoc = TnChiuThue + TnMienThue (cot da luu), KHONG dung nguoc tu ThucLinh');
kiem(/ThuNhapCongNhat: r\.ThuNhapGoc/.test(beKhongCmt), 'phieu lay thang ThuNhapGoc');
kiem(/LamTron: r\.CongNhat - \(r\.ThuNhapGoc \+ r\.DieuChinh - r\.TongBH - r\.ThueTru - r\.TamUng\)/.test(beKhongCmt),
  'phan lam tron tach thanh truong rieng LamTron (phieu van khep)');
kiem(/&& \(r\.KhoanMay \|\| r\.LaDongGoi \|\| r\.TraiVaiCat\)/.test(beKhongCmt),
  'canh bao "chua khai muc dong BH" CHI reo cho nguoi co tien san xuat (tranh bao dong gia ca bang)');

console.log('\n=== 2b. KIEU LUONG KHOAN (migration_v920) ===');
const sLuongCN = boCommentJs(sLuongCNGoc);
const sHrmBE = boCommentJs(sHrmBEGoc);
const sHrmFE = boCommentJs(sHrmFEGoc);
kiem(/kieuGoc === 'Khoan' \? 'Khoan'/.test(sLuongCN), 'luongCongNhat: nhan dien kieu Khoan');
kiem(/if \(kieuLuong === 'Khoan'\) \{[\s\S]{0,400}?luong = 0;[\s\S]{0,80}?mucGio = 0;/.test(sLuongCN),
  'Khoan: luong theo cong = 0 va muc gio = 0 (tang ca theo gio cung = 0)');
kiem(/luongCoDinh > 0 \|\| kieuLuong === 'Khoan'/.test(sLuongCN), 'Khoan: luong ngay phep = 0');
kiem(/luongCoDinh > 0 && kieuLuong !== 'Khoan'/.test(sLuongCN), 'Khoan: bo qua Luong co dinh thang');
/* Khoan VAN phai giu chuyen can / phu cap / BH — kiem bang cach soi cac bien do KHONG nam trong nhanh Khoan. */
kiem(/dsKieu\.includes\('ChuyenCan'\)/.test(sLuongCN) && !/kieuLuong === 'Khoan'[\s\S]{0,200}thuongCC = 0/.test(sLuongCN),
  'Khoan VAN tinh chuyen can bac thang (khong co nhanh nao tat no)');
kiem(/klGoc === 'Khoan'/.test(sHrmBE), 'hrm.js: danh sach trang kieu luong CO Khoan (khong thi luu xong mat kieu)');
kiem(/value="Khoan"/.test(sHrmFE), 'module.hrm.js: o chon co lua chon Khoan');
kiem(/'f_luong', 'f_dongiangay', 'f_luongcodinh'/.test(sHrmFE), 'module.hrm.js: lam mo 3 o khong duoc tinh khi chon Khoan');
kiem(sGop.indexOf("'migration_v920.sql'") !== -1,
  'migration_v920 da khai trong BO_SUNG cua tao_file_cai_dat.js (cai may moi khong bi CSDL chan kieu Khoan)');

console.log('\n=== 3. frontend/js/module.payroll.js ===');
const feKhongCmt = boCommentJs(sPayFE);
kiem(/class="th-nv"/.test(feKhongCmt), 'o Ho ten la link .th-nv (bam de ra phieu)');
kiem(/querySelectorAll\('\.th-nv'\)/.test(feKhongCmt), 'co gan su kien cho .th-nv');
kiem(/moPhieuLuongTongHop/.test(feKhongCmt), 'co ham moPhieuLuongTongHop');
kiem(/phieuLuongTongHopHtml\(p\)/.test(feKhongCmt) && /anCanhBao: true/.test(feKhongCmt),
  'ban xem dung ban day du, ban IN truyen anCanhBao (khong phat canh bao noi bo cho cong nhan)');
kiem(/tonghop\/nhanvien\/\$\{nvId\}/.test(feKhongCmt), 'goi dung route /tonghop/nhanvien/:id');
kiem(/soCanhBaoBH/.test(feKhongCmt), 'co bang canh bao "n nguoi chua bi tru bao hiem"');
kiem(/CanhBaoBH/.test(feKhongCmt), 'cot Ghi chu co hien canh bao BH cua tung dong');
/* Nhan dong AM: khong duoc goi la "tam ung nhieu hon luong" khi khong he co tam ung. */
kiem(/num\(r\.TamUng\) \? 'Tạm ứng nhiều hơn lương'/.test(feKhongCmt),
  'dong thuc linh AM: chi goi "Tam ung nhieu hon luong" KHI THAT SU co tam ung');

console.log('\n=== 4. frontend/js/module.mypay.js (nguoi lao dong tu xem) ===');
const myKhongCmt = boCommentJs(sMyPay);
kiem(/tonghop\/cuatoi/.test(myKhongCmt), 'MYPAY goi /tonghop/cuatoi');
kiem(/phieuLuongTongHopHtml\(th\.phieu, \{ anCanhBao: true \}\)/.test(myKhongCmt),
  'MYPAY dung CHUNG ham ve phieu cua common.js, va an canh bao noi bo');
kiem(/catch \(e\) \{ th = \{ loi: e\.message \} \}|catch \(e\) \{ th = \{ loi: e\.message \}; \}/.test(myKhongCmt),
  'loi khi lay phieu tong hop KHONG lam mat cac phan ben duoi (bat rieng nhu phan luong cat)');

console.log('\n=== 5. index.html va m.html mang CUNG mot ?v= (khong ghim so) ===');
['common.js', 'module.payroll.js', 'module.mypay.js'].forEach((f) => {
  const re = new RegExp('<script src="/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)"');
  const a = (sIndex.match(re) || [])[1], b = (sMHtml.match(re) || [])[1];
  kiem(!!a && a === b, f + ': index.html va m.html cung ?v= (' + a + ' / ' + b + ')');
});

console.log('\n=== 6. KY TU DIEU KHIEN (canh bao, khong tinh sai) ===');
const reDieuKhien = new RegExp('[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]');
[['frontend/js/common.js', sCommon], ['frontend/js/module.mypay.js', sMyPay], ['backend/routes/payroll.js', sPayBE]]
  .forEach(([ten, s]) => {
    const vt = [];
    s.split('\n').forEach((d, i) => { if (reDieuKhien.test(d)) vt.push(i + 1); });
    console.log(vt.length ? `  !!   ${ten}: ky tu dieu khien o dong ${vt.slice(0, 10).join(', ')}` : `  OK   ${ten}: sach`);
  });

clearTimeout(gac);
console.log(`\n=== KET QUA: ${dat} dat, ${truot} sai ===`);
process.exit(truot ? 1 : 0);
