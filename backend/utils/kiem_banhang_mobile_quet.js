/* ================================================================================================
   kiem_banhang_mobile_quet.js — bo tu kiem v10.14 → v10.20 (Nguyen 26/11/2026):
     "Co the thay doi giao dien o mobile phan lap phieu ban hang de hien thi het duoc cac truong
      thong tin khong. Phan quet ma vach toi dua camera may tinh bang nhung khong quet duoc, o dien
      thoai thi cai quet duoc cai khong."

   Chay:  node backend\utils\kiem_banhang_mobile_quet.js        (KHONG can CSDL)

   Muc kiem:
     1. Bien dich common.js + module.khohang.js; doc duoc style.css.
     2. v10.14 — man hep: .phieu-2cot.co-dinh THOI nowrap, hai cot 100%, bo cuon rieng; bang dong
        hang doi sang THE (an thead, moi <td> mot dong co nhan tu data-nhan).
     3. v10.14 — module.khohang.js gan data-nhan cho DU 9 o co nhan (o nut +/x khong can).
     4. v10.20 → v10.24 — quet ma vach CHI CAMERA SAU: KHONG con o chon / nut doi / nho localStorage /
        getCameras; bang BAC_CAMERA 3 bac lui dan; bat BarcodeDetector; canh bao khi camera mo ma
        video "trang tinh"; khung hien thi la O VUONG cat lay phan GIUA (KHONG transform/zoom/
        max-height); O QUET cung VUONG 86% be ngang (quet duoc ca ma vach lan QR); in so o quet that
        len dong trang thai; va KHONG de loi thanh dieu khien lam chet camera.
        (Lich su: v10.15 them o chon ong kinh, v10.17 va loi nhet rang buoc vao tham so 1, v10.19
         them tu doi — v10.20 go het phan chon camera; v10.21–23 thu khung bang transform —
         v10.24 doi sang CAT va o quet vuong.)
     5. ?v= cua style.css / common.js / module.khohang.js da bump.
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
['frontend/js/common.js', 'frontend/js/module.khohang.js'].forEach(f => {
  const s = doc(...f.split('/'));
  if (!s) { sai++; console.log('  ❌ ' + f + ' KHONG DOC DUOC'); return; }
  try { new vm.Script(s, { filename: f }); dat++; console.log('  ✓ ' + f); }
  catch (e) { sai++; console.log('  ❌ ' + f + ' VO CU PHAP: ' + e.message); }
});
const css = doc('frontend', 'css', 'style.css');
kiem('doc duoc style.css', css.length > 1000);

console.log('\n=== 2. v10.14 — MAN HEP: MOT COT + BANG DONG HANG THANH THE ===');
/* Cat DUNG khoi media query cua v10.14 (tu "@media (max-width: 860px)" toi dau khoi ke tiep). */
const mq = (css.match(/@media \(max-width: 860px\) \{[\s\S]*?\n\}/) || [''])[0];
kiem('co khoi @media (max-width: 860px)', mq.length > 300, mq.length);
/* 🔴 v9.91 chot "2 cot CO DINH moi do phan giai" — v10.14 chi noi long O MAN HEP, va PHAI lam bang
   media query chu khong go class trong JS (man rong van phai 2 cot). */
kiem('🔴 man hep: .co-dinh thoi nowrap, thoi cuon ngang',
  /\.phieu-2cot\.co-dinh \{ flex-wrap: wrap; overflow-x: visible; \}/.test(mq));
kiem('hai cot deu 100% be ngang, bo cuon rieng tung cot',
  /flex: 1 1 100%;[\s\S]{0,80}max-height: none;[\s\S]{0,40}overflow-y: visible;/.test(mq));
kiem('ban "bh-rong" cung bo tran chieu cao o man hep', /\.modal-backdrop\.bh-rong[\s\S]{0,160}max-height: none;/.test(mq));
kiem('ghi chu thoi ghim day (cot khong con tu cuon)', /\.p2-ghichu \{ position: static;/.test(mq));
kiem('nut Luu ghim day man de luon bam duoc', /\.p2-phai \.p2-luu \{ position: sticky; bottom: 0;/.test(mq));
/* 🔴 Bang 10 cot ≈ 940px — tren dien thoai 390px la cuon ngang 2,4 lan. The thi het cuon ngang. */
kiem('🔴 bang dong hang doi sang THE: an thead, td thanh block', /#bhDong thead \{ display: none; \}/.test(mq)
  && /#bhDong > table, #bhDong tbody, #bhDong tr, #bhDong td \{ display: block/.test(mq));
kiem('🔴 moi o in NHAN tu data-nhan', /td\[data-nhan\]::before \{\s*\n?\s*content: attr\(data-nhan\)/.test(mq));
kiem('o nhap/chon chiem het dong (de len be ngang px cung bang !important)',
  /width: 100% !important/.test(mq) && /min-width: 0 !important/.test(mq));
kiem('bo cuon ngang cua #bhDong o man hep', /#bhDong \{ overflow-x: visible !important; \}/.test(mq));

console.log('\n=== 3. v10.14 — data-nhan tren tung o ===');
const fe = doc('frontend', 'js', 'module.khohang.js');
const thanDong = (fe.match(/function dongHtml\(r, i\) \{[\s\S]*?\n    \}/) || [''])[0];
kiem('cat duoc than dongHtml', thanDong.length > 500, thanDong.length);
['Dòng', 'Mã hàng', 'Màu', 'Số lượng', 'Quy đổi', 'Giá bán lẻ', '% CK shop', 'Giá bán', 'Thành tiền']
  .forEach(n => kiem(`o "${n}" co data-nhan`, thanDong.indexOf('data-nhan="' + n + '"') !== -1));
const soNhan = (thanDong.match(/data-nhan="/g) || []).length;
kiem('du 9 nhan (o nut +/x khong can nhan)', soNhan === 9, 'dang ' + soNhan);

console.log('\n=== 4. v10.20 + v10.21 — QUET MA VACH: CHI CAMERA SAU, KHUNG VUA MAN HINH ===');
const cm = doc('frontend', 'js', 'common.js');
const cmSach = boComment(cm);
const thanQuet = (cmSach.match(/function openQrScanner\(onDecode, opts\)[\s\S]*?\n\}/) || [''])[0];
kiem('cat duoc than openQrScanner', thanQuet.length > 2000, thanQuet.length);
/* 🔴 Thay doi an tien nhat: dung BarcodeDetector cua trinh duyet thay ZXing JS. */
kiem('🔴 bat BarcodeDetector cua trinh duyet (nhanh + chiu anh mo hon ZXing JS)',
  /experimentalFeatures: \{ useBarCodeDetectorIfSupported: true \}/.test(thanQuet));
kiem('bat cho CA QR lan ma vach (khong chi che do maVach)',
  /const cauHinhBo = \{ verbose: false, experimentalFeatures:/.test(thanQuet));

/* ================================================================================================
   🔴 v10.20 (Nguyen 26/11): "Van loi nhu cu. Trang tinh. BO HET lua chon nhieu camera di, CHI DUNG
   CAMERA SAU thoi."  ⇒ Phan nay kiem DUNG mot chuyen: khong con CHO NAO chon camera nua.
   (v10.15 them o chon + nho lua chon, v10.19 them tu doi + nut doi — ca hai da bi go.)
   ================================================================================================ */
kiem('🔴 ⛔ KHONG con O CHON camera', !/qrChonCam/.test(thanQuet));
kiem('🔴 ⛔ KHONG con NUT doi camera', !/qrDoiCam/.test(thanQuet));
kiem('🔴 ⛔ KHONG con liet ke camera (Html5Qrcode.getCameras)', !/getCameras/.test(thanQuet));
kiem('🔴 ⛔ KHONG con NHO lua chon camera trong localStorage',
  !/localStorage/.test(thanQuet) && !/KHOA_CAM/.test(thanQuet));
kiem('🔴 ⛔ KHONG con logic tu doi ong kinh theo nhan', !/daTuDoiCam/.test(thanQuet) && !/laCamTruoc/.test(thanQuet));

/* 🔴 EP camera sau, va phai co DUONG LUI: may khong co camera sau van mo duoc cai gi do. */
kiem('🔴 co bang BAC_CAMERA (thu lan luot, bac sau don gian hon bac truoc)',
  /const BAC_CAMERA = \[/.test(thanQuet));
const bang = (thanQuet.match(/const BAC_CAMERA = \[[\s\S]*?\n  \];/) || [''])[0];
/* It nhat 2 bac = CO DUONG LUI. Khong ghim dung 3 de sau nay them bac khong bi do oan. */
kiem('bang co tu 2 bac tro len (co duong lui)', (bang.match(/\{ ten:/g) || []).length >= 2, (bang.match(/\{ ten:/g) || []).length);
kiem('🔴 bac 1 EP camera sau (facingMode exact environment)',
  /nguon: \{ facingMode: \{ exact: 'environment' \} \}/.test(bang));
kiem('bac 2 UU TIEN camera sau, khong rang buoc them (giong het ban v5.x da chay tot)',
  /nguon: \{ facingMode: 'environment' \}, them: null/.test(bang));
kiem('bac 3 la loi thoat cho may chi co camera truoc (laptop/may ban)',
  /nguon: \{ facingMode: 'user' \}, them: null/.test(bang));
kiem('🔴 hong bac nay thi LUI xuong bac sau, het bac moi bao loi',
  /if \(BAC_CAMERA\[i \+ 1\]\)/.test(thanQuet) && /return batDau\(i \+ 1\);/.test(thanQuet));
/* 🔴 v10.17 — tham so 1 cua qr.start() KHONG phai MediaTrackConstraints tu do; neu sau nay can rang
   buoc nang cao thi phai di qua videoConstraints, KHONG duoc nhet vao tham so 1 (thu vien `throw`
   MOT CHUOI va camera chet). */
kiem('🔴 ⛔ KHONG nhet width/height/advanced vao tham so 1 cua qr.start()',
  !/nguon: \{ facingMode[\s\S]{0,60}(width|height|advanced)/.test(bang));
/* 🔴 v10.23 (Nguyen): "Dieu chinh lai do phan giai camera len 1920x1080." (v10.22 da bo, nay quay lai) */
kiem('🔴 xin 1920x1080, va xin qua videoConstraints (KHONG phai tham so 1)',
  /videoConstraints: \{/.test(bang) && /width: \{ ideal: 1920 \}, height: \{ ideal: 1080 \}/.test(bang));
kiem('⛔ xin kieu UU TIEN (ideal), KHONG ep (exact) — may khong co co do van mo duoc camera',
  !/width: \{ exact/.test(bang) && !/height: \{ exact/.test(bang));
/* ⛔ focusMode: iOS/Safari khong nhan — va la nghi pham so 1 cua man hinh "trang tinh". */
kiem('⛔ KHONG con advanced focusMode (iOS khong nuot, nghi pham gay khung trang)',
  !/focusMode/.test(thanQuet));
/* 🔴 Thu vien co the nem DONG BO ⇒ khong co Promise nao de .catch ⇒ cua so quet dung im. */
kiem('🔴 qr.start() duoc boc try/catch (phong thu vien nem DONG BO)',
  /try \{[\s\S]{0,40}qr\.start\(bac\.nguon[\s\S]{0,120}\} catch \(e\) \{/.test(thanQuet));
/* 🔴 html5-qrcode nem CHUOI ⇒ err.name undefined ⇒ ban cu in "khong ro loai loi" va nuot sach manh moi. */
kiem('🔴 bao duoc ca loi dang CHUOI (khong con "khong ro loai loi" tron tru)',
  /typeof e === 'string'/.test(thanQuet) && /if \(!\(err && err\.name\)\)/.test(thanQuet));
kiem('bao loi liet ke DA THU NHUNG BAC NAO', /loiBac\.push/.test(thanQuet) && /loiBac\.join/.test(thanQuet));

/* 🔴 "TRANG TINH" = qr.start() KHONG nem loi gi nhung video khong ra khung hinh. Phai noi ra. */
kiem('🔴 phat hien KHUNG TRANG bang video.videoWidth roi bao ra man hinh',
  /videoWidth > 0 && v\.videoHeight > 0/.test(thanQuet) && /canhBaoKhungTrang\(\)/.test(thanQuet));
kiem('loi khung trang chi duong di tiep (may quet cam tay USB/Bluetooth)',
  /máy quét cầm tay USB\/Bluetooth/.test(thanQuet));
kiem('canh bao khung trang KHONG ban ra khi da dong cua so',
  /if \(stopped \|\| !backdrop\.isConnected\) return;/.test(thanQuet));

kiem('noi ro dang chay ong kinh nao + do phan giai that (de chan doan khong can console)',
  /getRunningTrackSettings/.test(thanQuet) && /qrDangDung/.test(thanQuet));

/* ================================================================================================
   🔴 v10.24 (Nguyen 26/11): "De phan hien thi len giua man hoac lam o vuong" + "Lam o vuong vi con
   quet QR nua."  ⇒ Khung hien thi la O VUONG, video giu NGUYEN co va bi CAT bot tren/duoi, lay phan
   GIUA (v10.21–23 thu nho bang transform — dung toan nhung anh be di).
   ⚠️ KHONG BAO GIO cat be ngang: ma vach nam ngang, cat hai ben la mat hai dau vach (bay v5.7).
   ⚠️ Cat bang height + margin-top am. KHONG max-height tren <video>, KHONG CSS zoom, KHONG transform
   scale — html5-qrcode cat vung giai ma bang ti le videoWidth/clientWidth so voi qrRegion tinh LUC
   BAT DAU; may cach kia doi so do hoac ti le ⇒ lech vung cat.
   ================================================================================================ */
kiem('🔴 co khung boc #qrKhungCam de cat khung xem truoc', /id="qrKhungCam"/.test(thanQuet));
kiem('🔴 khung hien thi la O VUONG, canh lay theo BE NGANG (khong bao gio cat be ngang)',
  /const canh = Math\.min\(rong, tranCao\);/.test(thanQuet));
kiem('🔴 cat lay phan GIUA bang margin-top am (khong phai cat tu dinh)',
  /hop\.style\.marginTop = Math\.round\(\(canh - cao\) \/ 2\)/.test(thanQuet));
kiem('⛔ KHONG max-height tren <video>, KHONG CSS zoom, KHONG transform scale',
  !/video[\s\S]{0,60}max-?[Hh]eight/.test(thanQuet) && !/\.zoom\s*=/.test(thanQuet)
  && !/style\.zoom/.test(thanQuet) && !/transform = 'scale\(/.test(thanQuet));
/* 🔴 Tran 0.4 lam be ngang tut con ~1/4 tren iPad cam DOC (anh camera DOC 9:16) ⇒ khung ngang canh
   ma vach be ti, khong quet duoc. Lich su: 0.4 (v10.21) → 0.8 (v10.22) → 0.6 (v10.23, Nguyen chot).
   ⚠️ KHONG ghim dung con so — Nguyen con chinh tiep; chi kiem no khai MOT CHO va trong khoang dung
   duoc (bai hoc "ghim so = do oan hang loat" ngay 24/11). */
const tran = (thanQuet.match(/const TRAN_CAO_KHUNG = ([\d.]+);/) || [])[1];
kiem('🔴 tran chieu cao khung khai MOT CHO, sua mot so la xong', tran !== undefined, tran);
kiem('🔴 tran nam trong khoang dung duoc (0.5 – 1.0); duoi 0.5 la khung be khong quet noi',
  Number(tran) >= 0.5 && Number(tran) <= 1, tran);
kiem('do lai tu trang thai GOC truoc khi cat (goi lan 2 khong cat chong len nhau)',
  /hop\.style\.marginTop = '';[\s\S]{0,80}khung\.style\.height = '';/.test(thanQuet));
kiem('anh da thap hon o vuong thi KHONG dung toi (khong don them khoang den)',
  /if \(cao <= canh\) return;/.test(thanQuet));
kiem('tinh lai khi xoay ngang hay doc may, va TU GO listener khi dong cua so',
  /window\.addEventListener\('resize', vuaKhungCam\)/.test(thanQuet)
  && /window\.removeEventListener\('resize', vuaKhungCam\)/.test(thanQuet));
kiem('co zoom + den, CHI khi thiet bi ho tro', /kn\.zoom/.test(thanQuet) && /kn\.torch/.test(thanQuet)
  && /getRunningTrackCapabilities/.test(thanQuet));
/* Nut "Nhap tay" CHI cho che do ma vach: ma QR cua cay vai la chuoi dai, go tay khong thuc te. */
kiem('co loi thoat NHAP TAY, chi bat cho che do ma vach',
  /qrGoTay/.test(thanQuet) && /if \(maVach\) phan\.push/.test(thanQuet));
/* 🔴 Loi o thanh dieu khien KHONG duoc lam chet camera dang chay. */
kiem('🔴 loi thanh dieu khien khong roi vao catch "khong mo duoc camera"',
  /try \{ sauKhiChay\(bac\); \} catch \(e\) \{ console\.error/.test(thanQuet));
kiem('van giu nguyen hanh vi cu: continuous / quetLai / nghiMs / truocKhiDong',
  /opts\.continuous/.test(thanQuet) && /opts\.quetLai/.test(thanQuet)
  && /opts\.nghiMs/.test(thanQuet) && /opts\.truocKhiDong/.test(thanQuet));
kiem('van chan som khi trang khong phai https (bao dung nguyen nhan)', /window\.isSecureContext/.test(thanQuet));
/* ================================================================================================
   🔴 v10.24 — O QUET (qrbox): Nguyen "Lam o vuong vi con quet QR nua."
   Lich su de khong quay vong: v5.7 o vuong 70% canh NGAN ⇒ voi khung DOC la 70% be ngang, HEP HON
   ma vach ⇒ cut hai dau vach. v9.50 doi sang khung NGANG 86%x32% ⇒ doc duoc ma vach nhung THAP qua
   cho QR. v10.24 vuong 86% ⇒ giu nguyen be ngang cua v9.50 (khong lap lai loi v5.7) ma cao hon han.
   ⇒ Luat: canh o quet phai lay theo 0.86 BE NGANG, KHONG duoc quay ve "canh ngan" hay 0.7.
   ================================================================================================ */
kiem('🔴 o quet la O VUONG (mot cong thuc cho ca ma vach lan QR)',
  /const canh = Math\.max\(150, Math\.min\(/.test(thanQuet)
  && /return \{ width: canh, height: canh \};/.test(thanQuet));
kiem('🔴 canh o quet = 86% BE NGANG (khong quay ve 0.7 canh ngan nhu v5.7)',
  /Math\.floor\(viewfinderWidth \* 0\.86\)/.test(thanQuet) && !/minEdge \* 0\.7/.test(thanQuet));
kiem('o quet bi kep boi CA HAI canh khung video VA tran chieu cao (khong loi ra ngoai vung nhin)',
  /viewfinderWidth, viewfinderHeight, tranHien, Math\.floor/.test(thanQuet));
kiem('🔴 in SO O QUET THAT len dong trang thai (khong bat Nguyen suy tu cong thuc)',
  /oQuet = \{ w: canh, h: canh/.test(thanQuet) && /ô quét ' \+ oQuet\.w/.test(thanQuet));

console.log('\n=== 5. ?v= da bump ===');
const idx = doc('frontend', 'index.html');
const lay = (re) => { const m = re.exec(idx); return m ? parseFloat(m[1]) : null; };
kiem('style.css ?v >= 10.14', lay(/style\.css\?v=([\d.]+)/) >= 10.14, lay(/style\.css\?v=([\d.]+)/));
kiem('common.js ?v >= 10.24', lay(/common\.js\?v=([\d.]+)/) >= 10.24, lay(/common\.js\?v=([\d.]+)/));
kiem('module.khohang.js ?v >= 10.14', lay(/module\.khohang\.js\?v=([\d.]+)/) >= 10.14, lay(/module\.khohang\.js\?v=([\d.]+)/));

clearTimeout(canhGac);
console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
process.exit(sai ? 1 : 0);
