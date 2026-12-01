/* ================================================================================================
   kiem_phep_nam.js — bo tu kiem v10.42 (QUY PHEP NAM + DON XIN NGHI CO DUYET + PHEP CO LUONG).

   Chay:  cd /d D:\QLSX  &&  node backend\utils\kiem_phep_nam.js        (KHONG can CSDL)

   Kiem HANH VI truoc (goi ham thuan cua utils/phepNam.js + tinhLuongV945 voi so gia), so chuoi sau cung.
   Khong ghim ?v=, khong ghim so cot. Kiem async: dang ky choKiem — chua xong luc in KET QUA = SAI.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const canhGac = setTimeout(() => { console.log('\n  ❌ BO KIEM TREO QUA 20 GIAY — coi nhu SAI'); process.exit(1); }, 20000);
canhGac.unref && canhGac.unref();

const GOC = path.join(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
let sai = 0, dat = 0;
function kiem(ten, dung, td) {
  if (dung) { dat++; console.log('  ✓ ' + ten); }
  else { sai++; console.log('  ❌ ' + ten + (td !== undefined ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
}
const dangCho = new Set();
function choKiem(ten, p) { dangCho.add(ten); return p.finally(() => dangCho.delete(ten)); }
/* Bo comment NHAN BIET CHUOI (bai hoc 27/11: regex nuot chuoi chua slash-sao). */
function boCommentJs(s) {
  let r = '', i = 0; const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '"' || c === "'" || c === '`') {
      const q = c; r += c; i++;
      while (i < n) { if (s[i] === '\\') { r += s[i] + (s[i + 1] || ''); i += 2; continue; } r += s[i]; if (s[i] === q) { i++; break; } i++; }
      continue;
    }
    if (c === '/' && s[i + 1] === '*') { i += 2; while (i < n && !(s[i] === '*' && s[i + 1] === '/')) i++; i += 2; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    r += c; i++;
  }
  return r;
}

/* ===== doc het file O DAU (bai hoc TDZ) ===== */
const uPN = doc('backend', 'utils', 'phepNam.js');
const uNP = doc('backend', 'utils', 'nghiPhep.js');
const uLC = doc('backend', 'utils', 'luongCongNhat.js');
const rPR = doc('backend', 'routes', 'payroll.js');
const rHR = doc('backend', 'routes', 'hrm.js');
const uUC = doc('backend', 'utils', 'loadUserContext.js');
const fPR = doc('frontend', 'js', 'module.payroll.js');
const fMP = doc('frontend', 'js', 'module.mypay.js');
const fHR = doc('frontend', 'js', 'module.hrm.js');
const mig = doc('database', 'migration_v916.sql');
const idx = doc('frontend', 'index.html');
const mHtml = doc('frontend', 'm.html');
const rPRS = boCommentJs(rPR), uNPS = boCommentJs(uNP), uLCS = boCommentJs(uLC);

/* Byte NUL trong file JS: V8 chap nhan trong chuoi/comment, NGOAI do la token ILLEGAL. Chi BAO (khong tinh SAI) —
   node --check la trong tai; module.tailieukythuat.js tung co NUL ma van chay. */
[['utils/phepNam.js', uPN], ['utils/nghiPhep.js', uNP], ['utils/luongCongNhat.js', uLC], ['routes/payroll.js', rPR], ['routes/hrm.js', rHR],
  ['utils/loadUserContext.js', uUC], ['module.payroll.js', fPR], ['module.mypay.js', fMP], ['module.hrm.js', fHR]].forEach(([ten, s]) => {
  const n = (s.match(new RegExp(String.fromCharCode(0), 'g')) || []).length;   // (khong viet ky tu NUL vao file nay — chinh no la thu dang kiem)
  if (n) console.log(`  ⚠️  ${ten}: co ${n} byte NUL — chay node --check; neu do thi xoa NUL (PowerShell: ReadAllBytes | ?{$_ -ne 0} | WriteAllBytes)`);
});

console.log('=== 1. utils/phepNam.js — HANH VI (ham thuan) ===');
let PN = null;
try { PN = require('./phepNam'); kiem('require duoc utils/phepNam.js', true); } catch (e) { kiem('require duoc utils/phepNam.js', false, e.message); }
if (PN) {
  kiem('luat: 1 ngay/thang, tham nien moi 5 nam', PN.NGAY_PHEP_MOI_THANG === 1 && PN.NAM_MOI_BAC_THAM_NIEN === 5);
  /* moc bat dau */
  kiem('🔴 moc = het thu viec + 1', PN.mocBatDau({ NgayHetThuViec: '2026-03-15', NgayVao: '2026-01-01' }).moc === '2026-03-16');
  kiem('moc: khong NgayHetThuViec => het HD thu viec + 1', PN.mocBatDau({ DenNgayThuViec: '2026-01-31', NgayVao: '2025-12-01' }).moc === '2026-02-01');
  kiem('moc: khong thu viec => ngay vao', PN.mocBatDau({ NgayVao: '2025-06-10' }).moc === '2025-06-10');
  kiem('moc: khong gi => null (khong tinh, HR khai)', PN.mocBatDau({}).moc === null);
  kiem('congNgay qua thang/nam (UTC, khong lech mui gio)', PN.congNgay('2025-12-31', 1) === '2026-01-01' && PN.congNgay('2026-02-28', 1) === '2026-03-01');
  /* so thang tich luy */
  kiem('🔴 vao GIUA thang (16/3) => tinh tu thang SAU: 2026 den T12 = 9 thang', PN.soThangTichLuy({ moc: '2026-03-16', nam: 2026, denThang: 12 }) === 9);
  kiem('chinh thuc dung ngay 1/3 => thang 3 duoc tinh: 10 thang', PN.soThangTichLuy({ moc: '2026-03-01', nam: 2026, denThang: 12 }) === 10);
  kiem('nguoi cu, den T6 = 6 thang (cong dau moi thang, thang hien tai da cong)', PN.soThangTichLuy({ moc: '2025-01-01', nam: 2026, denThang: 6 }) === 6);
  kiem('dau ky den het T6 => tuThang 7: T7..T12 = 6 thang', PN.soThangTichLuy({ moc: '2025-01-01', nam: 2026, denThang: 12, tuThang: 7 }) === 6);
  kiem('nghi viec 15/8 => tinh toi thang 8 (con lam ngay 1/8) = 8 thang', PN.soThangTichLuy({ moc: '2025-01-01', nam: 2026, denThang: 12, ngayNghiViec: '2026-08-15' }) === 8);
  kiem('moc sau nam dang xet => 0; denThang 0 => 0', PN.soThangTichLuy({ moc: '2027-01-01', nam: 2026, denThang: 12 }) === 0 && PN.soThangTichLuy({ moc: '2025-01-01', nam: 2026, denThang: 0 }) === 0);
  /* tham nien */
  kiem('🔴 tham nien: vao 1/1/2021 => 1/1/2026 tron 5 nam => +1', PN.ngayThamNien({ nam: 2026, ngayVao: '2021-01-01', moc: '2021-03-01' }) === 1);
  kiem('tham nien: vao 2/1/2021 => 1/1/2026 chua tron 5 => 0 (nam sau moi co)', PN.ngayThamNien({ nam: 2026, ngayVao: '2021-01-02', moc: '2021-03-01' }) === 0);
  kiem('tham nien: 10 nam => +2', PN.ngayThamNien({ nam: 2026, ngayVao: '2015-05-05', moc: '2015-07-01' }) === 2);
  kiem('tham nien: chua chinh thuc ngay 1/1 => 0', PN.ngayThamNien({ nam: 2026, ngayVao: '2020-01-01', moc: '2026-02-01' }) === 0);
  /* den thang */
  kiem('denThangCua: nam cu 12, nam nay = thang hien tai, nam sau 0', PN.denThangCua(2025, '2026-06-15') === 12 && PN.denThangCua(2026, '2026-06-15') === 6 && PN.denThangCua(2027, '2026-06-15') === 0);
  /* tinhQuy */
  const p = Array(13).fill(0); p[2] = 1; p[4] = 3;
  const q1 = PN.tinhQuy({ moc: '2025-01-01', ngayVao: '2020-01-01', dauKy: null, dieuChinh: [{ Loai: 'Thuong', SoNgay: 2, Ngay: '2026-02-01' }], pTheoThang: p }, 2026, 6);
  kiem('🔴 tinhQuy: tich luy 6 + tham nien 1 + thuong 2 = 9; da dung 4 (T2 1 + T4 3); con 5', q1.tichLuy === 6 && q1.thamNien === 1 && q1.thuong === 2 && q1.duocHuong === 9 && q1.daDung === 4 && q1.conLai === 5 && q1.vuot === 0, q1);
  const q2 = PN.tinhQuy({ moc: '2025-01-01', ngayVao: '2020-01-01', dauKy: { SoNgay: 5, DenHetThang: 3 }, dieuChinh: [{ Loai: 'Thuong', SoNgay: 2, Ngay: '2026-02-01' }], pTheoThang: p }, 2026, 6);
  kiem('🔴 dau ky "con 5 den het T3": chi cong T4..T6 (3), KHONG tham nien, + dau ky 5 + thuong 2 = 10; da dung chi tu T4 (3) => con 7', q2.tuThang === 4 && q2.soThang === 3 && q2.thamNien === 0 && q2.dauKy === 5 && q2.duocHuong === 10 && q2.daDung === 3 && q2.conLai === 7, q2);
  const p3 = Array(13).fill(0); p3[5] = 20;
  const q3 = PN.tinhQuy({ moc: '2025-01-01', ngayVao: '2024-01-01', dauKy: null, dieuChinh: [], pTheoThang: p3 }, 2026, 6);
  kiem('vuot quy: duoc 6, nghi 20 => con 0, vuot 14', q3.duocHuong === 6 && q3.conLai === 0 && q3.vuot === 14, q3);
  const q4 = PN.tinhQuy({ moc: '2025-01-01', ngayVao: '2024-01-01', dauKy: null, dieuChinh: [{ Loai: 'Thuong', SoNgay: 3, Ngay: '2026-09-01' }, { Loai: 'DieuChinh', SoNgay: -1, Ngay: '2026-03-01' }], pTheoThang: Array(13).fill(0) }, 2026, 6);
  kiem('dong ghi SAU ky dang xet (T9) chua tinh vao ky T6; dieu chinh -1 (T3) co tinh => 6 - 1 = 5', q4.thuong === 0 && q4.dieuChinh === -1 && q4.duocHuong === 5, q4);
  kiem('khong moc => quy 0 (khong bia so)', PN.tinhQuy({ moc: null, ngayVao: '2020-01-01', dauKy: null, dieuChinh: [], pTheoThang: Array(13).fill(0) }, 2026, 6).duocHuong === 0);
  /* tachPhep */
  kiem('🔴 tachPhep(3 ngay P, con 2) => 2 co luong, 1 khong luong', JSON.stringify(PN.tachPhep(3, 2)) === JSON.stringify({ phepCoLuong: 2, phepKhongLuong: 1 }));
  kiem('tachPhep(1, con 5) => 1/0; (0.5, con 0) => 0/0.5', JSON.stringify(PN.tachPhep(1, 5)) === JSON.stringify({ phepCoLuong: 1, phepKhongLuong: 0 }) && JSON.stringify(PN.tachPhep(0.5, 0)) === JSON.stringify({ phepCoLuong: 0, phepKhongLuong: 0.5 }));
  /* chuoi */
  kiem('KHONG co bang luu "so phep con lai" — quy la HAM cua moc + dieu chinh + cham cong (taiThongTin doc ChamCongNgay ma P)', /FROM ChamCongNgay cc/.test(uPN) && /UPPER\(LTRIM\(RTRIM\(ISNULL\(cc\.MaCham, N''\)\)\)\) = @ma/.test(uPN) && /CASE WHEN ISNULL\(cc\.SoCong, 0\) > 0 THEN cc\.SoCong ELSE 1 END/.test(uPN));
  kiem('lich dau thang 00:15 ngay 1 (node-cron, Asia/Ho_Chi_Minh) CHI bao + log, khong sinh so', /cron\.schedule\('15 0 1 \* \*'/.test(uPN) && /timezone: 'Asia\/Ho_Chi_Minh'/.test(uPN) && /INSERT INTO ThongBao \(UserID, NoiDung\)/.test(uPN));
  kiem('conTruocThang: quy toi het thang nay TRU phep cac thang TRUOC (thu tu thang)', /for \(let m = q\.tuThang; m < thang; m\+\+\) daDungTruoc \+= Number\(info\.pTheoThang\[m\]\)/.test(uPN));
}

console.log('\n=== 2. luongCongNhat.js — phep co luong (HANH VI) ===');
let LC = null;
try { LC = require('./luongCongNhat'); kiem('require duoc', true); } catch (e) { kiem('require duoc', false, e.message); }
if (LC) {
  const cfg = { GioChuanNgay: 8, HsTangCaThuong: 1.5, BhxhNld: 0, BhytNld: 0, BhtnNld: 0, GiamTruBanThan: 11000000, GiamTruNPT: 4400000 };
  const base = { KieuLuong: 'Thang', LuongCoBan: 26000000, congThuViec: 0, congChinhThuc: 20, congLe: 0, soNgayMuon: 0, gioOT: 0, KieuThuong: '', SoNguoiPhuThuoc: 0 };
  const a = LC.tinhLuongV945(Object.assign({}, base, { soPhep: 3, phepCoLuong: 2 }), cfg, 26, []);
  kiem('🔴 luong thang 26tr/26 cong: 20 cong + 2 phep CO luong = 22tr; luongPhep 2tr; khong luong 1', a.luongNgayCong === 22000000 && a.luongPhep === 2000000 && a.phepCoLuong === 2 && a.phepKhongLuong === 1, { l: a.luongNgayCong, lp: a.luongPhep });
  const b = LC.tinhLuongV945(Object.assign({}, base, { soPhep: 3 }), cfg, 26, []);
  kiem('khong truyen phepCoLuong (chua v916) => luat cu: 20tr, phep khong luong 3', b.luongNgayCong === 20000000 && b.luongPhep === 0 && b.phepKhongLuong === 3);
  const c = LC.tinhLuongV945(Object.assign({}, base, { soPhep: 1, phepCoLuong: 5 }), cfg, 26, []);
  kiem('phepCoLuong > soPhep => chan bang soPhep (1 ngay)', c.phepCoLuong === 1 && c.luongPhep === 1000000);
  const d = LC.tinhLuongV945(Object.assign({}, base, { KieuLuong: 'Ngay', DonGiaNgay: 500000, soPhep: 2, phepCoLuong: 2 }), cfg, 26, []);
  kiem('kieu NGAY: don gia ngay x phep co luong (2 x 500k = 1tr) + 20 cong 10tr = 11tr', d.luongNgayCong === 11000000 && d.luongPhep === 1000000);
  const e = LC.tinhLuongV945(Object.assign({}, base, { LuongCoDinhThang: 10000000, soPhep: 2, phepCoLuong: 2 }), cfg, 26, []);
  kiem('luong CO DINH thang: khong cong them luong phep (da nam trong so co dinh)', e.luongNgayCong === 10000000 && e.luongPhep === 0);
  kiem('chuyen can / xang / an ca KHONG doi: phep van la ngay nghi (congLam, ngayDiLam khong cong phep)', a.congLam === 20 && a.duChuyenCan === false && /const ngayDiLam = congTV \+ congCT;/.test(uLCS));
  kiem('gomChamCong van gop P vao soPhep (khong doi ma cham)', /if \(ma === 'P'\) \{ g\.soPhep \+= soNgayNghiCuaDong\(r\); return; \}/.test(uLCS));
}

console.log('\n=== 3. routes/payroll.js ===');
kiem('🔴 tinhBangLuongThang: do cot SoPhepCoLuong, lay quy qua phepNam.conTruocThang, tachPhep theo con TRUOC thang', /coBLPhepCL = \(await pool\.request\(\)\.query\("SELECT COL_LENGTH\('BangLuongChiTiet','SoPhepCoLuong'\) AS c"\)\)/.test(rPRS) && /quyPhepMap = await phepNam\.conTruocThang\(pool, nam, thang\)/.test(rPRS) && /phepCoLuong: quyPhepMap\.has\(e\.NhanVienID\) \? phepNam\.tachPhep\(g\.soPhep, quyPhepMap\.get\(e\.NhanVienID\)\.conTruoc\)\.phepCoLuong : 0/.test(rPRS));
kiem('ghi SoPhepCoLuong + LuongPhep vao BangLuongChiTiet khi co cot; chua co cot => canh bao v916', /cotThem \+= ',SoPhepCoLuong,LuongPhep'/.test(rPRS) && /CHƯA chạy migration_v916\.sql/.test(rPR));
kiem('route quy phep: GET /chamcong/phepnam, /cuatoi, /:nhanVienId, POST + DELETE /dieuchinh', ["router.get('/chamcong/phepnam'", "router.get('/chamcong/phepnam/cuatoi'", "router.get('/chamcong/phepnam/:nhanVienId'", "router.post('/chamcong/phepnam/dieuchinh'", "router.delete('/chamcong/phepnam/dieuchinh/:id'"].every(s => rPRS.indexOf(s) > 0));
kiem('🔴 literal TRUOC :param: /phepnam/cuatoi va /phepnam/dieuchinh truoc /phepnam/:nhanVienId; moi route phepnam truoc /chamcong/:nhanVienId', rPRS.indexOf("'/chamcong/phepnam/cuatoi'") < rPRS.indexOf("'/chamcong/phepnam/:nhanVienId'") && rPRS.indexOf("'/chamcong/phepnam/:nhanVienId'") < rPRS.indexOf("router.get('/chamcong/:nhanVienId'"));
kiem('route don tu phuc vu: GET/POST /phieunghi/cuatoi, DELETE /phieunghi/cuatoi/:id, GET /choduyet, POST /:id/duyet + /tuchoi', ["router.get('/chamcong/phieunghi/cuatoi'", "router.post('/chamcong/phieunghi/cuatoi'", "router.delete('/chamcong/phieunghi/cuatoi/:id'", "router.get('/chamcong/phieunghi/choduyet'", "router.post('/chamcong/phieunghi/:id/duyet'", "router.post('/chamcong/phieunghi/:id/tuchoi'"].every(s => rPRS.indexOf(s) > 0));
kiem('🔴 don NV gui: TrangThai Cho duyet, NguonTao NV, KHONG ap vao cham cong luc gui (apVaDanhDau chi o /duyet)', /input\('tt', sql\.NVarChar\(20\), nghiPhep\.TT_CHO_DUYET\)/.test(rPRS) && /N'NV'/.test(rPRS) && (() => { const a = rPRS.indexOf("router.post('/chamcong/phieunghi/cuatoi'"), b = rPRS.indexOf("router.delete('/chamcong/phieunghi/cuatoi/:id'"); return a > 0 && b > a && !/apVaDanhDauPhieuNghi/.test(rPRS.slice(a, b)); })());
kiem('🔴 duyet: HR (quyen sua PAYROLL + chuc nang nghiphep) HOAC quan ly truc tiep (dsNguoiDuoiQuyen); duyet xong moi apVaDanhDauPhieuNghi', /function laHRDuyet\(user\)/.test(rPRS) && /async function quyenDuyetDon\(pool, req, don\)/.test(rPRS) && /phepNam\.dsNguoiDuoiQuyen\(pool, nvId\)\)\.some\(x => Number\(x\.NhanVienID\) === Number\(don\.NhanVienID\)\)/.test(rPRS) && (() => { const a = rPRS.indexOf("router.post('/chamcong/phieunghi/:id/duyet'"), b = rPRS.indexOf("router.post('/chamcong/phieunghi/:id/tuchoi'"); return /apVaDanhDauPhieuNghi\(pool, \[\{ tu: cu\.TuNgay, den: cu\.DenNgay \}\]/.test(rPRS.slice(a, b)); })());
kiem('vuot quy: KHONG chan (Nguyen chot), tra `vuot` cho ca gui lan duyet; tu choi bat buoc ly do', (rPRS.match(/vuot = Math\.max\(0, Math\.round\(\(/g) || []).length >= 2 && /Ghi lý do từ chối/.test(rPR));
kiem('giay HR tao = Da duyet ngay + NguonTao HR (khi co cot); danh sach phieu tra TrangThai qua selPhieuNghiDayDu', /N'HR'/.test(rPRS) && /async function selPhieuNghiDayDu\(pool\)/.test(rPRS) && /const \{ sel: selPN, coTT \} = await selPhieuNghiDayDu\(pool\)/.test(rPRS));
kiem('dieu chinh quy: DauKy ghi de (mot nguoi mot nam mot dong), Thuong/DieuChinh them dong, deu danh dau bang luong tinh lai', /IF EXISTS \(SELECT 1 FROM PhepNamDieuChinh WHERE NhanVienID=@nv AND Nam=@n AND Loai=N'DauKy'\)/.test(rPRS) && /bangLuongTuDong\.danhDauGanDay\(pool, `Điều chỉnh quỹ phép năm/.test(rPR));
kiem('lich dau thang khoi dong tu payroll.js (khong sua server.js), unref', /phepNam\.batDauLich\(\)/.test(rPRS) && /henPhep\.unref\(\)/.test(rPRS));
kiem('utils/nghiPhep.js: apDungPhieuNghiThang CHI ap phieu Da duyet khi co cot TrangThai', /AND TrangThai = N'\$\{TT_DA_DUYET\}'/.test(uNP) && /TT_CHO_DUYET, TT_DA_DUYET, TT_TU_CHOI, TT_DA_HUY, coCotTrangThai/.test(uNPS));

console.log('\n=== 4. migration_v916.sql ===');
kiem('bang PhepNamDieuChinh (DauKy|Thuong|DieuChinh, DenHetThang) + UNIQUE DauKy theo nguoi-nam', /CREATE TABLE dbo\.PhepNamDieuChinh/.test(mig) && /CHECK \(Loai IN \(N'DauKy', N'Thuong', N'DieuChinh'\)\)/.test(mig) && /CREATE UNIQUE INDEX UX_PhepNamDieuChinh_DauKy ON dbo\.PhepNamDieuChinh\(NhanVienID, Nam\) WHERE Loai = N'DauKy'/.test(mig));
kiem('🔴 PhieuNghi.TrangThai mac dinh Da duyet (dong cu khong doi nghia) + CK 4 trang thai + NguoiDuyetID/DuyetLuc/LyDoTuChoi/NguonTao', /ADD TrangThai NVARCHAR\(20\) NOT NULL CONSTRAINT DF_PhieuNghi_TrangThai DEFAULT N'Đã duyệt'/.test(mig) && /CHECK \(TrangThai IN \(N'Chờ duyệt', N'Đã duyệt', N'Từ chối', N'Đã huỷ'\)\)/.test(mig) && ['NguoiDuyetID', 'DuyetLuc', 'LyDoTuChoi', 'NguonTao'].every(c => mig.indexOf('PhieuNghi ADD ' + c) > 0));
kiem('NhanVien.QuanLyID + FK (khong cascade); BLCT.SoPhepCoLuong + LuongPhep; ChucNang MYPAY/nghiphepcuatoi MacDinhCho 1', /ADD QuanLyID INT NULL/.test(mig) && /FK_NhanVien_QuanLy FOREIGN KEY \(QuanLyID\) REFERENCES dbo\.NhanVien\(NhanVienID\)/.test(mig) && /ADD SoPhepCoLuong DECIMAL\(6,2\) NULL/.test(mig) && /ADD LuongPhep DECIMAL\(14,2\) NULL/.test(mig) && /\('MYPAY', 'nghiphepcuatoi', N'Nghỉ phép của tôi \(quỹ phép, xin nghỉ, duyệt đơn\)', 4, 1\)/.test(mig));
kiem('chan neu chua co PhieuNghi (v892); moi buoc co gac IF/COL_LENGTH', /RAISERROR\('Chua co bang PhieuNghi/.test(mig) && (mig.match(/COL_LENGTH\(/g) || []).length >= 8);

console.log('\n=== 5. quyen + ho so ===');
kiem('🔴 loadUserContext: danh sach trang MYPAY + nghiphepcuatoi (quen la nhom tung Luu ma tran mat tab)', /\['MYPAY:luongcuatoi', 'MYPAY:chamcongcuatoi', 'MYPAY:congdoanmaycuatoi', 'MYPAY:nghiphepcuatoi'\]/.test(uUC));
kiem('hrm.js: QuanLyID theo luat "client khong gui thi giu nguyen" (GhiDeQL) o PUT, co o POST, chan tu lam quan ly cua minh', /QuanLyID = CASE WHEN @GhiDeQL = 1 THEN @QuanLyID ELSE QuanLyID END/.test(rHR) && /coQL \? ', QuanLyID' : ''/.test(rHR) && /Quản lý trực tiếp không thể là chính người đó/.test(rHR) && /async function coCotQuanLy\(pool\)/.test(rHR));
kiem('module.hrm.js: o chon Quan ly truc tiep (loai chinh minh), gui quanLyId', /id="f_quanLy"/.test(fHR) && /quanLyId: val\(modal, 'f_quanLy'\) \|\| null/.test(fHR) && /dsQuanLy\.filter\(x => String\(x\.NhanVienID\) !== String\(id \|\| ''\)\)/.test(fHR));

console.log('\n=== 6. frontend ===');
kiem('🔴 module.mypay.js: tab nghiphepcuatoi + VE_THEO_TAB + drawNghiPhep (quy, gui don, rut don, duyet)', /key: 'nghiphepcuatoi'/.test(fMP) && /nghiphepcuatoi: \(\) => drawNghiPhep\(\)/.test(fMP) && /async function drawNghiPhep\(\)/.test(fMP) && /\/api\/payroll\/chamcong\/phepnam\/cuatoi\?nam=/.test(fMP) && /apiPost\('\/api\/payroll\/chamcong\/phieunghi\/cuatoi', payload\)/.test(fMP) && /\/duyet'/.test(fMP) && /\/tuchoi'/.test(fMP));
kiem('mypay: bao TRUOC khi gui "x ngay vuot se KHONG luong" (van gui duoc); khoi tieu de boc .toolbar', /ngày vượt sẽ KHÔNG lương/.test(fMP) && /<div class="toolbar" style="display:block;">\$\{periodBar\(\)\}<h3/.test(fMP));
kiem('🔴 module.payroll.js: tab Ngay nghi theo nam ghep quy (Duoc huong / Con lai / Vuot) + hop moQuyPhep (dau ky / thuong / dieu chinh)', /\/api\/payroll\/chamcong\/phepnam\?nam=/.test(fPR) && /async function moQuyPhep\(nhanVienId, ten\)/.test(fPR) && /apiPost\('\/api\/payroll\/chamcong\/phepnam\/dieuchinh', payload\)/.test(fPR) && /class="qp-sua"/.test(fPR));
kiem('payroll: tab Giay nghi phep co khoi "don cho duyet" + nut Duyet / Tu choi + cot Trang thai', /chamcong\/phieunghi\/choduyet/.test(fPR) && /class="btn small pn-duyet"/.test(fPR) && /class="btn small danger pn-tuchoi"/.test(fPR) && /kq\.coDuyet \? '<th>Trạng thái<\/th>' : ''/.test(fPR));
kiem('bang luong: cot Phep ghi "(CL x)" + tooltip tien; phieu luong tach phep co luong / khong luong + dong luong ngay phep', /\(CL \$\{num\(r\.SoPhepCoLuong\)\}\)/.test(fPR) && /Ngày phép có lương \(trong quỹ năm\)/.test(fPR) && /Ngày phép không lương \(vượt quỹ\)/.test(fPR) && /money\(r\.LuongPhep\), !num\(r\.LuongPhep\)/.test(fPR));
kiem('phieu luong: bang tinh TRUOC v916 (SoPhepCoLuong null) in nhu cu', /r\.SoPhepCoLuong != null\s*\n?\s*\? dong\('Ngày phép có lương/.test(fPR) && /: dong\('Ngày phép \(không lương\)', num\(r\.SoPhep\), !num\(r\.SoPhep\)\)\)/.test(fPR));
const layV = (html, f) => { const m = html.match(new RegExp('<script src="/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)"')); return m ? m[1] : null; };
for (const f of ['module.payroll.js', 'module.mypay.js', 'module.hrm.js']) {
  const a = layV(idx, f), b = layV(mHtml, f);
  kiem('🔴 ' + f + ' co o CA index.html va m.html, CUNG ?v=', !!a && a === b, { index: a, m: b });
}

/* ===== HANH VI async: chayDauThang voi pool gia (khong CSDL) ===== */
if (PN) {
  const cau = [];
  const poolGia = { request: () => { const o = { input: () => o, query: async (q) => { cau.push(q); if (/COL_LENGTH/.test(q)) return { recordset: [{ c: 4 }] }; if (/OBJECT_ID/.test(q)) return { recordset: [{ o: 1 }] }; if (/FROM NhanVien nv/.test(q)) return { recordset: [{ NhanVienID: 7, MaNhanVien: 'NV7', HoTen: 'Thu', TrangThaiLaoDong: 'Chính thức', TenBoPhan: '', NgayVao: '2024-01-01', QuanLyID: null, NgayHetThuViec: '2024-02-29', DenNgayThuViec: null, NgayNghiViec: null }] }; if (/FROM PhepNamDieuChinh/.test(q)) return { recordset: [] }; if (/FROM ChamCongNgay/.test(q)) return { recordset: [{ NhanVienID: 7, Thang: 2, SoNgay: 1 }] }; if (/FROM Users WHERE NhanVienID IS NOT NULL/.test(q)) return { recordset: [{ UserID: 3, NhanVienID: 7 }] }; if (/INSERT INTO ThongBao/.test(q)) return { recordset: [] }; return { recordset: [] }; } }; return o; } };
  let kq = null, loi = null;
  choKiem('chayDauThang (pool gia)', PN.chayDauThang(poolGia, '2026-06-01').then(v => { kq = v; }).catch(e => { loi = e.message; })).finally(() => {
    kiem('🔴 chayDauThang 1/6/2026: nguoi moc 1/3/2024 duoc cong thang 6 => soCong 1, 1 thong bao; chu "còn X ngày"', !!kq && kq.soCong === 1 && kq.soBao === 1 && kq.thang === 6 && cau.some(q => /INSERT INTO ThongBao/.test(q)), loi || kq);
  });
}

setTimeout(() => {
  clearTimeout(canhGac);
  for (const t of dangCho) kiem('ASYNC CHUA XONG sau 300ms (treo = xanh gia): ' + t, false);
  console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
  process.exit(sai ? 1 : 0);
}, 300);
