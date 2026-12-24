/* ================================================================================================
   KIEM CHUNG v10.71 — CHOT LUONG TUNG THANG CHO TUNG BANG LUONG

   Nguyen 7/12/2026: "Them chuc nang chot luong tung thang voi tung bang luong de thang sau co thay
   doi cach tinh thi khong anh huong den thang da thanh toan." + chon "Khoa luon nguon cua thang do".

   BAY CHO DE SAI (phan he nay dung vao TIEN DA TRA — sai la sai tien):
     1. Chup anh roi van TINH LAI: route GET khong doc anh truoc -> chot xong mo lai van ra so moi.
     2. Doc anh BANG MOT CONG THUC KHAC voi luc chup -> so tren anh khac so tren man hinh (phai dung
        CHUNG ham: ban do NGUON_BANG_LUONG).
     3. Bang TONG HOP tinh lai cac bang con dang chot -> Khoan may da dong bang ma Tong hop van doi.
     4. Khoa nguon chi chan MOT chieu: sua ngay cua dong san luong tu thang chot sang thang khac
        (hoac nguoc lai) van chuyen duoc tien ra/vao thang da chot.
     5. Chua chay migration_v927 ma vo tu ghi -> "Invalid column name DuLieuChot" lam sap ca tab
        (bai hoc LinkAnh 4/12, CLAUDE.md §0.1-3).
     6. Chot de BANG CONG NHAT chup them mot ban thu hai -> hai noi giu mot con so (§0.2). Cong nhat
        da luu o BangLuongChiTiet tu v9.32.
     7. Bo chot khong ghi dau vet -> thang sau khong ai biet vi sao bang doi so.

   Chay:  node backend\utils\kiem_chot_luong.js   (tu thu muc goc QLNoiBo, KHONG dung CSDL)
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const GOC = path.join(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
let dat = 0, truot = 0;
const kiem = (dk, m, td) => {
  if (dk) { dat++; console.log('  OK   ' + m); }
  else { truot++; console.log('  SAI  ' + m + (td ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
};
/* ⚠️ module.qlsx.js / module.payroll.js co o <input accept="image/*"> — chuoi image/* KHONG phai mo
   comment, nhung regex bo comment lai tuong the roi nuot ca mang (da vap o kiem_san_luong_theo_lenh).
   Vo hieu hoa truoc khi loc. */
const boComment = (s) => s.replace(/image\/\*/g, 'image/').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* 🔴 CLAUDE.md §2: doc HET file o DAU — khai const giua file roi dung o muc tren = TDZ = bo kiem sap
   giua chung, cac muc sau khong bao gio chay. */
const sMig = doc('database', 'migration_v927.sql');
const sUtil = doc('backend', 'utils', 'chotLuong.js');
const sPay = doc('backend', 'routes', 'payroll.js');
const sQlsx = doc('backend', 'routes', 'qlsx.js');
const sFePay = doc('frontend', 'js', 'module.payroll.js');
const sIndex = doc('frontend', 'index.html');
const sM = doc('frontend', 'm.html');
const pay = boComment(sPay);
const qlsx = boComment(sQlsx);
const fePay = boComment(sFePay);

console.log('\n=== 1. BIEN DICH ===');
[['backend/utils/chotLuong.js', sUtil], ['backend/routes/payroll.js', sPay],
 ['backend/routes/qlsx.js', sQlsx], ['frontend/js/module.payroll.js', sFePay]].forEach(([ten, s]) => {
  if (!s) { truot++; console.log('  SAI  ' + ten + ' KHONG DOC DUOC'); return; }
  try { new vm.Script(s, { filename: ten }); dat++; console.log('  OK   ' + ten); }
  catch (e) { truot++; console.log('  SAI  ' + ten + ' VO CU PHAP: ' + e.message); }
});

console.log('\n=== 2. migration_v927.sql ===');
kiem(/ADD DuLieuChot NVARCHAR\(MAX\) NULL/.test(sMig), 'them cot BangLuong.DuLieuChot (anh chup ket qua)');
kiem(/ADD ChotLuc DATETIME2\(0\) NULL/.test(sMig) && /ADD ChotBoiID INT NULL/.test(sMig), 'them dau vet ChotLuc + ChotBoiID');
kiem((sMig.match(/IF COL_LENGTH\('dbo\.BangLuong', '(DuLieuChot|ChotLuc|ChotBoiID)'\) IS NULL/g) || []).length === 3,
  'ca BA cot deu gac COL_LENGTH — chay lai an toan');
kiem(/-d QLNoiBo/.test(sMig) && /RAISERROR/.test(sMig), 'ghi ro -d QLNoiBo + chan neu chay nham CSDL');
kiem(!/CREATE TABLE/i.test(sMig),
  '🔴 KHONG de bang moi — dung lai BangLuong (da co UNIQUE (Nam, Thang, Loai)), CLAUDE.md §0.2');
kiem(/KHONG backfill/i.test(sMig) && !/UPDATE dbo\.BangLuong SET DuLieuChot/i.test(sMig),
  '🔴 KHONG tu dong chup anh cho thang cu (chup bang so HIEN TAI = dung cai loi dang muon chan)');

console.log('\n=== 3. utils/chotLuong.js — mot cau hoi, mot ham ===');
kiem(/CongNhat: 'CongNhat'/.test(sUtil) && /TongHop: 'TongHop'/.test(sUtil) && (sUtil.match(/^\s{2}\w+: '\w+',?$/gm) || []).length >= 7,
  'khai du 7 loai bang luong trong LOAI (CongNhat giu NGUYEN chuoi cu cua v9.32)');
kiem(/const LOAI_CHUP_ANH = \[LOAI\.KhoanMay, LOAI\.GCInThe, LOAI\.LaDongGoi, LOAI\.TraiVaiCat, LOAI\.CTV, LOAI\.TongHop\]/.test(sUtil),
  '🔴 CongNhat KHONG nam trong danh sach chup anh — no da luu o BangLuongChiTiet (khong hai noi mot so)');
kiem(/async function coCot\(pool\)/.test(sUtil) && /COL_LENGTH\('BangLuong', 'DuLieuChot'\)/.test(sUtil) && /catch \(e\) \{ return false; \}/.test(sUtil),
  'do cot MOI LAN, loi -> false, khong nem (may chay migration giua chung van nhan ra ngay)');
kiem(/if \(!\(await coCot\(pool\)\)\) return null;/.test(sUtil),
  'docAnh: chua chay migration -> null -> noi goi tinh live nhu cu (§0.1-4)');
kiem(/e\.thieuCot = true;/.test(sUtil) && /migration_v927\.sql/.test(sUtil),
  'luuAnh: thieu cot thi bao RO TEN FILE + co .thieuCot de tra 503');
kiem(/if \(laChot\(cu\)\) throw new Error/.test(sUtil),
  'da chot roi thi KHONG chup de len (mot cu bam nham khong duoc thay so da tra)');
kiem(/async function chanNeuChot\(pool, ngay, viec\)/.test(sUtil) && /e\.daChotLuong = true;/.test(sUtil)
  && /if \(!k\) return;/.test(sUtil) && /if \(!\(await coCot\(pool\)\)\) return;/.test(sUtil),
  '🔴 chanNeuChot: khong doc duoc ngay -> KHONG chan; chua migration -> KHONG chan (khong khoa nham)');
kiem(/async function chanNeuChotNhieuNgay\(pool, dsNgay, viec\)/.test(sUtil),
  'co ban nhieu ngay mot luot (ghi san luong nhieu dong)');
kiem(/Bỏ chốt thì PHẢI ghi lý do/.test(sUtil) && /\[\$\{bayGio\(\)\}\] Bỏ chốt/.test(sUtil) && /\.slice\(0, 500\)/.test(sUtil),
  'boChot: bat buoc ly do + ghi dau vet vao GhiChu, cat duoi cu (cung luat v9.54)');
kiem(/KHÔNG xoá DuLieuChot|GIỮ NGUYÊN ảnh chụp/.test(sUtil) && !/SET TrangThai=@tt, GhiChu=@gc, DuLieuChot=NULL/.test(sUtil),
  'bo chot GIU anh chup cu (bo chot nham thi khong mat gi)');

console.log('\n=== 4. payroll.js — 6 bang doc anh truoc khi tinh ===');
kiem(/const chotLuong = require\('\.\.\/utils\/chotLuong'\);/.test(sPay), 'payroll.js nap chotLuong');
kiem(/async function traAnhNeuChot\(res, pool, nam, thang, loai\)/.test(pay), 'co ham dung chung traAnhNeuChot');
[['CTV', 'luongctv'], ['KhoanMay', 'luongmay'], ['GCInThe', 'giacong-inthe'],
 ['LaDongGoi', 'luongladonggoi'], ['TraiVaiCat', 'luongtraivaicat'], ['TongHop', 'tonghop']].forEach(([loai, duong]) => {
  kiem(new RegExp('traAnhNeuChot\\(res, pool, nam, thang, chotLuong\\.LOAI\\.' + loai + '\\)').test(pay),
    `GET /${duong} doc anh chup (LOAI.${loai}) TRUOC khi tinh live`);
});
kiem((pay.match(/if \(await traAnhNeuChot\(res, pool, nam, thang, chotLuong\.LOAI\.\w+\)\) return;/g) || []).length === 6,
  'dung 6 cho — khong thieu bang nao, khong thua bang nao');
kiem(/async function soConDaChot\(pool, nam, thang, loai, nhat\)/.test(pay)
  && /soConDaChot\(pool, nam, thang, chotLuong\.LOAI\.KhoanMay, \(d\) => d\.tongHop\)/.test(pay)
  && /soConDaChot\(pool, nam, thang, chotLuong\.LOAI\.LaDongGoi, \(d\) => d\.tongHop\)/.test(pay)
  && /soConDaChot\(pool, nam, thang, chotLuong\.LOAI\.TraiVaiCat, \(d\) => \(Array\.isArray\(d\.nhanVien\) \? d : null\)\)/.test(pay),
  '🔴 loadLuongTongHop lay so cua bang con DA CHOT tu anh chup (khong thi Tong hop lech voi bang con)');

console.log('\n=== 5. payroll.js — route chot / bo chot dung chung ===');
kiem(/const NGUON_BANG_LUONG = \{/.test(pay) && (pay.match(/\[chotLuong\.LOAI\.\w+\]: async \(pool, nam, thang\) =>/g) || []).length === 6,
  '🔴 MOT ban do 6 bang — chup anh bang CHINH ham ma tab do dung (khong chep cong thuc thu hai)');
kiem(/router\.get\('\/chotluong', requireAuth, requirePermission\('PAYROLL', 'view'\)/.test(pay)
  && /router\.post\('\/chotluong', requireAuth, requirePermission\('PAYROLL', 'edit'\)/.test(pay)
  && /router\.put\('\/chotluong\/bochot', requireAuth, requirePermission\('PAYROLL', 'edit'\)/.test(pay),
  'ba route chung, gac quyen PAYROLL view/edit');
kiem(/const data = await lam\(pool, nam, thang\);[\s\S]{0,200}chotLuong\.luuAnh\(pool, nam, thang, loai, data/.test(pay),
  'TINH TRUOC roi moi chot — loi luc tinh thi KHONG chot (khong de anh rong)');
kiem(/err && err\.thieuCot \? 503 : 400/.test(pay), 'thieu cot tra 503 kem ten file migration');
kiem(/ChotLuc=SYSDATETIME\(\), ChotBoiID=@u/.test(pay) && /const coDauVet = await chotLuong\.coCot\(pool\);/.test(pay),
  'route chot CU (cong nhat) nay cung ghi dau vet, va GAC COT nen chua migration van chay');

console.log('\n=== 6. KHOA NGUON cua thang da chot ===');
kiem(/const chotLuong = require\('\.\.\/utils\/chotLuong'\);/.test(sQlsx), 'qlsx.js nap chotLuong');
kiem(/await chotLuong\.chanNeuChotNhieuNgay\(pool, \(ds \|\| \[\]\)\.map\(d => d\.ngay\), 'ghi thêm sản lượng'\);/.test(qlsx),
  '🔴 chan o chenCacDongSanLuong — MOT cho cho ca POST /sanluong lan /sanluong/cuatoi');
kiem((qlsx.match(/chotLuong\.chanNeuChotNhieuNgay\(pool, \[(cu|x\.cu)\.Ngay, d\.ngay\], 'sửa sản lượng'\)/g) || []).length === 2,
  '🔴 sua san luong chan CA HAI thang (thang cu + thang moi) o ca ban quan ly lan ban "cua toi"');
kiem((qlsx.match(/chotLuong\.chanNeuChot\(pool, (cu|x\.cu)\.Ngay, 'xoá sản lượng'\)/g) || []).length === 2,
  'xoa san luong chan o ca hai ban');
kiem(/chotLuong\.chanNeuChot\(pool, ngayGhiNhan \|\| homNayVN\(\), 'ghi tiến độ'\)/.test(qlsx),
  '🔴 ghi tien do bi chan (dau vao cua Khoan may / La-dong goi / Trai vai cat / GC-In the)');
kiem(/chotLuong\.chanNeuChot\(pool, req\.body\.ngayGhiNhan \|\| homNayVN\(\), 'giao việc may'\)/.test(qlsx),
  'giao viec may cung bi chan');
kiem(/await chotLuong\.chanNeuChot\(pool, b\.ngay, 'sửa chấm công'\);/.test(pay),
  'cham cong (dau vao luong cong nhat) bi chan');

console.log('\n=== 7. GIAO DIEN — mot khoi dung chung cho 6 tab ===');
kiem(/async function ganKhoiChot\(root, loai, d, veLai\)/.test(fePay), 'co ham dung chung ganKhoiChot');
['KhoanMay', 'GCInThe', 'LaDongGoi', 'TraiVaiCat', 'CTV', 'TongHop'].forEach(l => {
  kiem(new RegExp("ganKhoiChot\\(container, '" + l + "', d, render\\w+\\);").test(fePay), `tab ${l} goi ganKhoiChot`);
});
kiem((fePay.match(/ganKhoiChot\(container, '\w+', d, render\w+\);/g) || []).length === 6, 'dung 6 tab, khong thieu khong thua');
kiem(/ảnh chụp lúc chốt/.test(fePay) && /không đổi theo đơn giá hiện tại/.test(fePay),
  '🔴 bang da chot NOI RO dang xem anh chup (khong thi sua don gia xong mo lai tuong phan mem hong)');
kiem(/tính lại mỗi lần mở/.test(fePay), 'bang chua chot cung noi ro no tinh lai moi lan mo');
kiem(/migration_v927\.sql/.test(fePay), 'chua chay migration thi hien dong noi ro file nao');
kiem(/Phải ghi lý do\./.test(fePay) && /clLyDo/.test(fePay), 'bo chot bat buoc ly do ngay tren man hinh');
kiem(/dữ liệu nguồn của tháng \(sản lượng, tiến độ, chấm công\) sẽ KHOÁ/i.test(fePay),
  'hop xac nhan noi TRUOC hau qua: chot xong la khoa nguon');

console.log('\n=== 8. index.html / m.html ===');
const v = (s, f) => (s.match(new RegExp(f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1] || '';
['module.payroll.js', 'module.qlsx.js'].forEach(f => {
  kiem(!!v(sIndex, f) && v(sIndex, f) === v(sM, f), `🔴 ${f} CUNG ?v= o ca index.html va m.html (${v(sIndex, f)} / ${v(sM, f)})`);
});

console.log('\n===================== KET QUA: ' + dat + ' dat / ' + truot + ' sai =====================');
process.exit(truot ? 1 : 0);
