/* ==================================================================================================
   Bộ kiểm v11.33 → v11.37 — TEM NHÃN NHIỀU TEM MỘT TRANG: TRANG IN THEO ĐÚNG KHUÔN BarTender

   Nguyen 23/12/2026 (ảnh cuộn tem 3 cột): *"Tem nhãn in ra cần 3 cái 1 hàng nhưng đang thành 3 cái 3 hàng"* — rồi
   *"lỗi in tem"* kèm ảnh Page Setup của BarTender: Page 40×90, **Landscape**, Rows 3 × Columns 1, Template 40×30.

   🔴 THỨ BỘ KIỂM NÀY CANH: trang in KHÔNG dựa vào `size:auto` (khổ của driver); phải là lưới R hàng × N cột có lề/khe,
   @page tường minh; in NGANG = xoay cả lưới 90° (rotate −90° / +90°) rồi khai @page đã hoán chiều — đúng cách BarTender
   "Landscape" / "Landscape 180". Một tem một trang (donLe) y như trước. Chạy THẬT khoTrangIn / chiaHang cắt từ
   module.temnhan.js, và chuanHoaMau / mauTuDong của backend (hai số mới nằm trong DuLieuJson.trang, không cột mới).

   Chạy:  cd backend && node utils/kiem_tem_nhieu_cot.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const fT = doc('frontend', 'js', 'module.temnhan.js');
const fB = doc('backend', 'utils', 'temNhan.js');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
/* v11.47: .bat chep sach xong tu xoa dong danh sach (ghi DA_CHEP.txt) => "da co trong danh sach" = .bat HOAC DA_CHEP.txt */
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const MO = '/' + '*', DONG = '*' + '/';
function boComment(x) { let s = String(x), ra = '', i = 0; while (i < s.length) { const a = s.indexOf(MO, i); if (a < 0) { ra += s.slice(i); break; } ra += s.slice(i, a); const b = s.indexOf(DONG, a + 2); if (b < 0) break; i = b + 2; } return ra; }
const catHam = (ten) => { const m = fT.match(new RegExp('  function ' + ten + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}')); return m ? m[0] : ''; };

console.log('=== 1. CHẠY THẬT khoTrangIn / chiaHang ===');
const hKho = catHam('khoTrangIn'), hChia = catHam('chiaHang');
ok(hKho.length > 100 && hChia.length > 50, 'cắt được khoTrangIn + chiaHang');
if (hKho && hChia) {
  const ctx = vm.createContext({ Math });
  vm.runInContext('const so = (v) => Number(v) || 0;\n' + hKho + '\n' + hChia + '\n;__ra = { khoTrangIn, chiaHang };', ctx);
  const { khoTrangIn, chiaHang } = ctx.__ra;
  /* Ca của Nguyen — chép y hộp Page Setup BarTender: Template 40×30, Rows 3, Columns 1, Landscape, lề/khe 0. */
  const bt = khoTrangIn({ RongMm: 40, CaoMm: 30, SoTemMotHang: 1, SoHangMotTrang: 3, HuongTrang: 'ngang', GapNgangMm: 0, GapDocMm: 0, LeTraiMm: 0, LeTrenMm: 0 });
  ok(bt.rongDoc === 40 && bt.caoDoc === 90 && bt.rong === 90 && bt.cao === 40 && bt.moiTrang === 3 && bt.huong === 'ngang' && !bt.donLe,
     'BarTender 40×90 Landscape 3×1 ⇒ lưới dọc 40×90, máy in nhận @page 90×40, 3 tem / trang', JSON.stringify(bt));
  const bd = khoTrangIn({ RongMm: 40, CaoMm: 30, SoTemMotHang: 1, SoHangMotTrang: 3, HuongTrang: 'doc' });
  ok(bd.rong === 40 && bd.cao === 90 && bd.moiTrang === 3, 'cùng lưới, in DỌC ⇒ @page 40×90');
  const b180 = khoTrangIn({ RongMm: 40, CaoMm: 30, SoTemMotHang: 1, SoHangMotTrang: 3, HuongTrang: 'ngang180' });
  ok(b180.rong === 90 && b180.cao === 40 && b180.huong === 'ngang180', "'ngang180' cùng khổ trang với 'ngang', chỉ khác chiều xoay");
  const k3 = khoTrangIn({ RongMm: 35, CaoMm: 22, SoTemMotHang: 3, GapNgangMm: 2, LeTraiMm: 1.5, LeTrenMm: 0 });
  ok(k3.N === 3 && k3.R === 1 && k3.rong === 112 && k3.cao === 22, 'ca v11.33 (3 cột × 1 hàng, dọc) vẫn ra 112 × 22', JSON.stringify(k3));
  const k33 = khoTrangIn({ RongMm: 35, CaoMm: 22, SoTemMotHang: 3, SoHangMotTrang: 2, GapNgangMm: 2, GapDocMm: 3, LeTraiMm: 1.5, LeTrenMm: 1 });
  ok(k33.rong === 112 && k33.cao === 49 && k33.moiTrang === 6, '3 cột × 2 hàng, khe dọc 3, lề trên 1 ⇒ 112 × 49, 6 tem / trang', JSON.stringify(k33));
  const k1 = khoTrangIn({ RongMm: 70, CaoMm: 50, SoTemMotHang: 1, GapNgangMm: 9, LeTraiMm: 9, LeTrenMm: 9 });
  ok(k1.donLe && k1.rong === 70 && k1.cao === 50, 'một tem / trang, dọc ⇒ đúng khổ tem, bỏ qua lề/khe (y như trước)', JSON.stringify(k1));
  const k1n = khoTrangIn({ RongMm: 70, CaoMm: 50, SoTemMotHang: 1, HuongTrang: 'ngang' });
  ok(!k1n.donLe && k1n.rong === 50 && k1n.cao === 70, 'một tem nhưng in NGANG ⇒ không còn donLe, @page hoán chiều 50×70');
  const kx = khoTrangIn({ RongMm: 35, CaoMm: 22, SoTemMotHang: 99, SoHangMotTrang: 0, GapNgangMm: -5, LeTraiMm: -1, LeTrenMm: 'abc', HuongTrang: 'bay' });
  ok(kx.N === 10 && kx.R === 1 && kx.gN === 0 && kx.lL === 0 && kx.lT === 0 && kx.huong === 'doc', 'số bậy ⇒ kẹp: N ≤ 10, R ≥ 1, khe/lề âm ⇒ 0, hướng lạ ⇒ dọc', JSON.stringify(kx));
  const k0 = khoTrangIn({ RongMm: 35, CaoMm: 22 });
  ok(k0.donLe && k0.N === 1 && k0.R === 1, 'mẫu cũ thiếu trường ⇒ 1 tem / trang');
  ok(JSON.stringify(chiaHang([1, 2, 3, 4, 5, 6, 7], 3)) === '[[1,2,3],[4,5,6],[7]]', 'chiaHang 7 tem / 3 mỗi trang ⇒ 3,3,1 (trang cuối thiếu thì ô trống)');
  ok(JSON.stringify(chiaHang([1, 2], 1)) === '[[1],[2]]' && JSON.stringify(chiaHang([], 3)) === '[]' && JSON.stringify(chiaHang([1, 2, 3], 0)) === '[[1],[2],[3]]', 'chiaHang: 1 ⇒ từng tem; rỗng ⇒ rỗng; N bậy ⇒ 1');
}

console.log('\n=== 2. inHangLoat: lưới R×N, xoay khi in ngang, không trang trắng ===');
const hIn = (fT.match(/  function inHangLoat\(mau, ds\) \{[\s\S]*?\n  \}/) || [''])[0];
const hInCode = boComment(hIn);
ok(hIn.length > 300 && /const kho = khoTrangIn\(mau\)/.test(hIn), 'inHangLoat dùng khoTrangIn');
ok(/chiaHang\(ds, kho\.moiTrang\)\.map\(nhom => '<div class="tn-trang-in"><div class="tn-luoi">'/.test(hIn), 'mỗi trang một .tn-trang-in chứa lưới .tn-luoi');
/* v11.63: vị trí tem tách ra viTriTemMm(kho, k) — dùng chung với in trực tiếp (htmlTrangRaster); phép kiểm đổi theo (§5). */
ok(/const vt = viTriTemMm\(kho, k\); return '<div class="tn-trang" style="left:' \+ vt\.left \+ 'mm;top:' \+ vt\.top \+ 'mm;">'/.test(hIn)
  && /function viTriTemMm\(kho, k\) \{\s*\n\s*return \{ left: kho\.lL \+ \(k % kho\.N\) \* \(kho\.W \+ kho\.gN\), top: kho\.lT \+ Math\.floor\(k \/ kho\.N\) \* \(kho\.H \+ kho\.gD\) \};/.test(fT),
   'tem thứ k đặt tuyệt đối tại cột k % N, hàng ⌊k/N⌋ (lề + khe) — v11.63 qua viTriTemMm, một công thức cho in trình duyệt lẫn in trực tiếp');
ok(/kho\.huong === 'ngang' \? 'left:0;top:' \+ kho\.rongDoc \+ 'mm;transform:rotate\(-90deg\);transform-origin:0 0;'/.test(hIn), "in ngang: xoay lưới −90°, đẩy xuống đúng bề rộng lưới (như BarTender 'Landscape')");
ok(/kho\.huong === 'ngang180' \? 'left:' \+ kho\.caoDoc \+ 'mm;top:0;transform:rotate\(90deg\);transform-origin:0 0;'/.test(hIn), "in ngang 180: xoay +90°, đẩy sang phải đúng chiều cao lưới ('Landscape 180')");
ok(/'@page\{size:' \+ kho\.rong \+ 'mm ' \+ kho\.cao \+ 'mm;margin:0;\}'/.test(hIn), '@page = khổ trang ĐÃ hoán chiều khi ngang, lề 0');
ok(/\.tn-trang-in\{position:relative;width:' \+ kho\.rong \+ 'mm;height:' \+ kho\.cao \+ 'mm;overflow:hidden;page-break-after:always/.test(hIn) && /\.tn-trang-in:last-child\{page-break-after:auto;break-after:auto;\}/.test(hIn),
   'mỗi trang in một tờ; tờ cuối không đẻ trang trắng (bài học v11.29)');
ok(/\.tn-luoi\{position:absolute;width:' \+ kho\.rongDoc \+ 'mm;height:' \+ kho\.caoDoc \+ 'mm;' \+ xoay \+ '\}'/.test(hIn), 'lưới đúng khổ dọc, mang chuỗi xoay');
ok(!/auto'/.test(hInCode) && !/inline-block/.test(hInCode) && !/tn-hang\{/.test(hInCode), 'KHÔNG còn size:auto / inline-block / .tn-hang cũ trong mã');
ok(/if \(kho\.donLe\) \{/.test(hIn) && /'@page\{size:' \+ W \+ 'mm ' \+ H \+ 'mm;margin:0;\}'/.test(hIn) && /\.tn-trang:last-child\{page-break-after:auto;break-after:auto;\}/.test(hIn), 'một tem / trang: nhánh cũ nguyên vẹn');
ok(/khongSoTrang: true/.test(hIn) && /noLetterhead: true/.test(hIn), 'vẫn khongSoTrang + noLetterhead');

console.log('\n=== 3. Màn thiết kế + xem trước ===');
['tnSoTem', 'tnSoHang', 'tnGapNgang', 'tnGapDoc', 'tnLeTrai', 'tnLeTren'].forEach(id => ok(new RegExp("oSoHtml\\('[^']+', '" + id + "', mauSua\\.").test(fT) && new RegExp("ganDoi\\('" + id + "', nho\\(").test(fT), 'ô ' + id + ' có trong Khổ tem và ghi vào mauSua'));
ok(/<select id="tnHuong">/.test(fT) && /value="ngang180"/.test(fT) && /ganDoi\('tnHuong', nho\(\(e\) => \{ mauSua\.HuongTrang = e\.target\.value;/.test(fT), 'ô Hướng trang in: Dọc / Ngang / Ngang 180, ghi vào mauSua.HuongTrang');
ok(/id="tnKhoTrang"/.test(fT) && /const capNhatKhoTrang = \(\) => \{/.test(fT) && (fT.match(/capNhatKhoTrang\(\)/g) || []).length >= 8, 'dòng "Khổ trang in" cập nhật khi đổi bất kỳ số nào (8 ô)');
ok(/như BarTender: Page ' \+ k\.rongDoc \+ ' × ' \+ k\.caoDoc \+ ', Landscape, Rows ' \+ k\.R \+ ' × Columns ' \+ k\.N/.test(fT), 'dòng khổ trang nói bằng ngôn ngữ Page Setup của BarTender để người dùng đối chiếu');
ok((fT.match(/SoTemMotHang: 1, SoHangMotTrang: 1, HuongTrang: 'doc', LeTrenMm: 0,/g) || []).length === 2, 'mẫu mới mặc định 1 hàng / trang, in dọc (hai chỗ tạo mẫu)');
ok(/tem \/ trang<\/b> \(' \+ k\.N \+ ' cột × ' \+ k\.R \+ ' hàng'/.test(fT), 'xem trước ghi "M tem / trang (N cột × R hàng) — máy in nhận trang R × C mm"');

console.log('\n=== 4. Backend: hai số mới nằm trong DuLieuJson.trang — chạy thật chuanHoaMau / mauTuDong ===');
ok(/SoHangMotTrang: 1, HuongTrang: 'doc'/.test(fB), 'MAU_MAC_DINH có SoHangMotTrang / HuongTrang');
/* v11.67: DuLieuJson.trang them kieuCuon (khe / lien / vach) — phep kiem doi theo (§5). */
ok(/JSON\.stringify\(\{ khoi: mau\.khoi, trang: \{ soHang: mau\.SoHangMotTrang, huong: mau\.HuongTrang, kieuCuon: mau\.KieuCuon \} \}\)/.test(fB), 'luuMau ghi DuLieuJson = { khoi, trang: { soHang, huong, kieuCuon } } — không cột mới');
let TN = null;
try { TN = require('./temNhan'); } catch (e) { ok(false, 'nạp utils/temNhan.js', e.message); }
if (TN && TN.chuanHoaMau && TN.mauTuDong) {
  const khoi1 = [{ id: 't1', loai: 'text', x: 2, y: 1, rong: 20, cao: 5, cuChuPt: 9, chuTinh: 'x' }];   // chuanHoaMau đòi ít nhất một khối
  const c = TN.chuanHoaMau({ TenMau: 'x', RongMm: 40, CaoMm: 30, SoTemMotHang: '1', SoHangMotTrang: '3', HuongTrang: 'ngang', khoi: khoi1 }).mau;
  ok(c.SoHangMotTrang === 3 && c.HuongTrang === 'ngang', "chuanHoaMau nhận '3' hàng/trang + 'ngang'");
  const c2 = TN.chuanHoaMau({ TenMau: 'x', RongMm: 40, CaoMm: 30, SoHangMotTrang: 999, HuongTrang: 'bay', khoi: khoi1 }).mau;
  ok(c2.SoHangMotTrang === 50 && c2.HuongTrang === 'doc', 'kẹp 50 hàng / trang; hướng lạ ⇒ dọc');
  const dong = { MauTemID: 1, TenMau: 'x', RongMm: 40, CaoMm: 30, SoTemMotHang: 1, LeTrenMm: 0, LeTraiMm: 0, GapNgangMm: 0, GapDocMm: 0, BoGocMm: 0, VienTem: 0, LaMacDinh: 0 };
  const cu = TN.mauTuDong(Object.assign({}, dong, { DuLieuJson: '[{"id":"t1","loai":"text"}]' }));
  ok(cu.khoi.length === 1 && cu.SoHangMotTrang === 1 && cu.HuongTrang === 'doc', 'mẫu CŨ (DuLieuJson là mảng khối) ⇒ đọc khối bình thường, 1 hàng / trang, dọc');
  const moi = TN.mauTuDong(Object.assign({}, dong, { DuLieuJson: '{"khoi":[{"id":"t1","loai":"text"}],"trang":{"soHang":3,"huong":"ngang180"}}' }));
  ok(moi.khoi.length === 1 && moi.SoHangMotTrang === 3 && moi.HuongTrang === 'ngang180', 'mẫu MỚI ({ khoi, trang }) ⇒ 3 hàng / trang, ngang 180');
  const hong = TN.mauTuDong(Object.assign({}, dong, { DuLieuJson: 'khong phai json' }));
  ok(hong.khoi.length === 0 && hong.SoHangMotTrang === 1, 'JSON hỏng ⇒ không nổ, mặc định');
} else ok(false, 'temNhan.js xuất chuanHoaMau + mauTuDong để chạy thật');

console.log('\n=== 5. Phiên bản + .bat + ký tự ===');
{
  const mau = /module\.temnhan\.js\?v=([\d.]+)/;
  const a = (idx.match(mau) || [])[1], b = (mob.match(mau) || [])[1];
  ok(!!a && a === b, 'module.temnhan.js: index.html và m.html CÙNG ?v=', `index=${a} m=${b}`);
}
ok(fBat.indexOf('set DS=!DS! frontend\\js\\module.temnhan.js') >= 0 && fBat.indexOf('set DS=!DS! backend\\utils\\temNhan.js') >= 0 && fBat.indexOf('set DS=!DS! backend\\utils\\kiem_tem_nhieu_cot.js') >= 0, '.bat chép module.temnhan.js + utils/temNhan.js + bộ kiểm này');
/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['module.temnhan.js', fT], ['temNhan.js', fB], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
