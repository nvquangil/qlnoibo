/* ================================================================================================
   kiem_mobile_m.js — bo tu kiem v10.35 (BAN DI DONG /m).

   Chay:  node backend\utils\kiem_mobile_m.js        (KHONG can CSDL)

   🔴 MUC QUAN TRONG NHAT la muc 2: so DANH SACH SCRIPT giua index.html va m.html.
   Hai ban dung CHUNG toan bo module; them mot <script> vao index.html ma quen them vao m.html thi
   ban di dong THIEU HAN mot phan he — va khong bao loi gi ca, chi la "bam vao khong thay dau".
   Bo kiem nay la thu duy nhat bat duoc chuyen do.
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

/* 🔴 TRA GIA 27/11 — boComment() o tren NUOT MAT route '/m/*'.
   Chuoi route chua hai ky tu `/` va `*` lien nhau, dung bang dau mo comment khoi. Regex
   /\/\*[\s\S]*?\*\// khong biet dau la chuoi, nen no an tu GIUA dong `app.get(['/m', '/m/*'], ...)`
   den `*​/` cua comment ke tiep — xoa luon ca khoi code phia sau. Ket qua: muc 6 bao do BA LAN lien
   trong khi server.js hoan toan dung, va Nguyen phai copy lai file ba lan vo ich.
   (Cung ho voi bay `accept="image/*"` da ghi trong bo nho; boComment co va rieng cho image/* nhung
   khong co cho route wildcard — va se con cac truong hop khac: glob '*​/*', '/api/*'…)

   Cho nen: muc nao doc code co CHUOI chua `/*` thi dung ham nay — no quet tung ky tu, gap dau nhay
   thi chep nguyen ca chuoi, chi bo comment that. */
function boCommentJs(s) {
  let r = '', i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '"' || c === "'" || c === '`') {
      const q = c; r += c; i++;
      while (i < n) {
        if (s[i] === '\\') { r += s[i] + (s[i + 1] || ''); i += 2; continue; }
        r += s[i];
        if (s[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    if (c === '/' && s[i + 1] === '*') { i += 2; while (i < n && !(s[i] === '*' && s[i + 1] === '/')) i++; i += 2; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    r += c; i++;
  }
  return r;
}

console.log('\n=== 1. FILE + BIEN DICH ===');
const mHtml = doc('frontend', 'm.html');
const mCss = doc('frontend', 'css', 'mobile.css');
const mJs = doc('frontend', 'js', 'm.js');
const idx = doc('frontend', 'index.html');
const sv = doc('backend', 'server.js');
kiem('co frontend/m.html', mHtml.length > 500, mHtml.length);
kiem('co frontend/css/mobile.css', mCss.length > 500, mCss.length);
kiem('co frontend/js/m.js', mJs.length > 500, mJs.length);
try { new vm.Script(mJs, { filename: 'm.js' }); dat++; console.log('  ✓ m.js bien dich duoc'); }
catch (e) { sai++; console.log('  ❌ m.js VO CU PHAP: ' + e.message); }

console.log('\n=== 2. 🔴 DANH SACH SCRIPT index.html vs m.html ===');
const layScript = (html) => (html.match(/<script src="\/js\/([^"?]+)\?v=([\d.]+)"/g) || [])
  .map(s => s.replace(/<script src="\/js\//, '').replace(/"$/, ''));
const sIdx = layScript(idx), sM = layScript(mHtml);
const tenIdx = sIdx.map(s => s.split('?')[0]).filter(f => f !== 'app.js');
const tenM = sM.map(s => s.split('?')[0]).filter(f => f !== 'app.js' && f !== 'm.js');
const thieu = tenIdx.filter(f => tenM.indexOf(f) < 0);
const thua = tenM.filter(f => tenIdx.indexOf(f) < 0);
kiem('🔴 m.html co DU moi module nhu index.html (thieu = ban di dong mat phan he)',
  thieu.length === 0, { thieu });
kiem('m.html KHONG nap file la (thua = chua chac co that)', thua.length === 0, { thua });
/* Lech ?v= nghia la mot ban dang chay ma nguon CU hon — "sua roi ma van nhu cu" tren dien thoai. */
const lechV = [];
sIdx.forEach(s => {
  const [f, v] = s.split('?v=');
  const doi = sM.find(x => x.split('?v=')[0] === f);
  if (doi && doi.split('?v=')[1] !== v) lechV.push({ file: f, index: v, m: doi.split('?v=')[1] });
});
kiem('🔴 ?v= cua TUNG file GIONG NHAU o hai ban (lech = dien thoai chay ma cu)',
  lechV.length === 0, lechV);
kiem('m.html nap them js/m.js', sM.some(s => s.indexOf('m.js') === 0));
/* 🔴 Bay da tra gia o v10.26: script dat SAU app.js ⇒ "co ban cap nhat moi" + tai lai VO TAN. */
kiem('🔴 app.js dung CUOI CUNG trong m.html (dat script sau app.js = tai lai vo tan)',
  mHtml.lastIndexOf('/js/app.js') > mHtml.lastIndexOf('/js/m.js')
  && mHtml.lastIndexOf('/js/app.js') > mHtml.lastIndexOf('/js/chat.js'));

console.log('\n=== 3. m.html giu NGUYEN cac id cua index.html ===');
/* Giu du id thi app.js + moi module chay y nguyen, khong phai viet lai gi — do la ca y tuong. */
['sidebar', 'navMenu', 'content', 'pageTitle', 'userInfo', 'btnLogout', 'btnChangePassword',
 'btnHamburger', 'mobileOverlay', 'btnNotifBell', 'notifPanel', 'notifList', 'notifBadge',
 'pushBox', 'btnBatPush', 'pushTrangThai'].forEach(id =>
  kiem('m.html co id="' + id + '"', mHtml.indexOf('id="' + id + '"') >= 0));
kiem('body co class m-body (moc cho mobile.css)', /<body class="m-body">/.test(mHtml));
kiem('mobile.css nap SAU style.css (de de len)',
  mHtml.indexOf('mobile.css') > mHtml.indexOf('style.css'));
kiem('co loi quay ve ban may tinh', /m-sang-pc/.test(mHtml));

console.log('\n=== 4. mobile.css ===');
const sCss = boComment(doc('frontend', 'css', 'style.css'));
const mCssSach = boComment(mCss);
kiem('🔴 BANG -> THE: an thead, td thanh block',
  /table\.m-the thead \{ display: none; \}/.test(mCssSach)
  && /table\.m-the td \{ display: block/.test(mCssSach));
kiem('🔴 moi o in NHAN tu data-nhan', /td\[data-nhan\]::before \{\s*\n?\s*content: attr\(data-nhan\)/.test(mCssSach));
/* 🔴 BAY DA TRA GIA 27/11 ("giao dien mobile khac gi nhau dau van nhu cu"):
   style.css @media(max-width:900px) dat `table { min-width: 640px }` va `.lap-table { min-width: 720px }`.
   mobile.css chi dat width:100% ma KHONG dat min-width ⇒ the van rong 640px ⇒ VAN CUON NGANG ⇒ ban di
   dong trong y het ban may tinh. Muc nay doc THANG style.css nen style.css them tran ngang moi o dau
   cung bi bat — KHONG ghim con so 640/720. */
const khoiCss = (s) => (s.match(/[^{}]+\{[^{}]*\}/g) || []);
const tranNgang = khoiCss(sCss)
  .filter(k => /\btable\b/.test(k.slice(0, k.indexOf('{'))) && /min-width\s*:\s*[1-9]\d*px/.test(k.slice(k.indexOf('{'))))
  .map(k => k.slice(0, k.indexOf('{')).trim());
kiem('🔴 mobile.css VO HIEU HOA min-width cua bang trong style.css (thieu = van cuon ngang = "van nhu cu")',
  tranNgang.length === 0 || /table\.m-the[\s\S]{0,600}?min-width:\s*0/.test(mCssSach), { tranNgang });
/* Bam .content la bo sot dung noi hay xem du lieu nhat: cua so (modal) gan thang vao <body>. */
kiem('🔴 CSS the-hoa KHONG bam .content (bang trong cua so modal nam NGOAI #content)',
  !/\.m-body \.content (thead|tbody|tr|table) /.test(mCssSach));
kiem('tat cuon ngang cua .content khi da thanh the', /\.m-body \.content \{ overflow-x: visible/.test(mCssSach));
kiem('🔴 o nhap font-size 16px (duoi 16 la iOS TU PHONG TO trang khi cham vao o)',
  /font-size: 16px;/.test(mCss));
kiem('nut cao >= 44px (ngon tay, khong phai con tro chuot)', /min-height: 44px/.test(mCss));
kiem('chua cho thanh day, khong che nut cuoi trang', /padding: 10px 10px 86px/.test(mCss));
kiem('ton trong vung an toan cua iPhone', /env\(safe-area-inset-bottom\)/.test(mCss));
kiem('cua so (modal) chiem ca man tren dien thoai',
  /\.m-body \.modal \{[\s\S]{0,200}height: 100% !important/.test(mCss));
kiem('phieu 2 cot -> 1 cot', /\.m-body \.phieu-2cot/.test(mCss));

console.log('\n=== 5. m.js ===');
const mSach = boComment(mJs);
kiem('chi chay o ban di dong (mo nham index.html thi thoat)',
  /classList\.contains\('m-body'\)/.test(mSach));
kiem('🔴 gan data-nhan TU DONG tu <thead> (ap cho MOI bang, khong phai sua tung module)',
  /function nhanCot/.test(mSach) && /setAttribute\('data-nhan'/.test(mSach));
/* JS quyet dinh bang nao thanh the (no doc duoc ca class lan ngu canh), CSS chi nghe theo class do. */
kiem('🔴 gan class m-the len dung bang duoc the-hoa (moc cho mobile.css)',
  /classList\.add\('m-the'\)/.test(mSach));
kiem('🔴 KHONG the-hoa phieu in (xe bo cuc phieu ra la mat nghia)',
  /phieu-ke/.test(mSach) && /phieu-tong/.test(mSach) && /matches\(KHONG_THE\)/.test(mSach));
kiem('bo qua bang nhap dong hang da co bo cuc the lam tay (v10.14 #bhDong)', /bhDong/.test(mSach));
kiem('lay hang tieu de CUOI cung cua thead (bang tieu de 2 tang)',
  /hd\.rows\[hd\.rows\.length - 1\]/.test(mSach));
kiem('ton trong colspan khi do cot', /colspan/.test(mSach));
kiem('KHONG de len data-nhan da gan tay (vd #bhDong v10.14)',
  /!td\.hasAttribute\('data-nhan'\)/.test(mSach));
kiem('bo qua dong tong', /hasAttribute\('data-tong'\)/.test(mSach));
kiem('🔴 chay lai sau MOI lan ve lai bang (MutationObserver), khong chi 1 lan luc nap',
  /new MutationObserver/.test(mSach));
kiem('🔴 gom nhieu thay doi vao MOT lan chay (khong treo may yeu)',
  /clearTimeout\(hen\)/.test(mSach) && /setTimeout\(\(\) => theHoa\(document\), 60\)/.test(mSach));
kiem('theo doi ca modal (gan thang vao body, khong nam trong #content)',
  /mo2\.observe\(document\.body/.test(mSach));
/* 🔴 BAY DA TRA GIA 27/11 ("phim tat o duoi chi co chat hoat dong"): nut cu la <a href="#MA/tab">,
   tuc chi DOI HASH. Nhung app.js KHONG nghe 'hashchange' — no doc hash dung MOT LAN luc khoi dong
   (parseModuleHash) roi dung history.replaceState de phan anh trang thai. Doi hash sau do = thanh dia
   chi doi, man hinh dung yen. Muc nay doc THANG app.js: chung nao app.js con chua nghe hashchange thi
   m.js BAT BUOC phai bam ho link trong #navMenu. app.js sau nay them hashchange thi muc tu nhuong. */
const appSach = boComment(doc('frontend', 'js', 'app.js'));
const appNgheHash = /addEventListener\(\s*['"]hashchange['"]/.test(appSach);
kiem('🔴 nut phim tat BAM HO link trong #navMenu (app.js khong nghe hashchange nen doi hash la vo nghia)',
  appNgheHash || (/function timLinkMenu/.test(mSach) && /lk\.click\(\)/.test(mSach)),
  { appNgheHash });
kiem('tim link menu dung data-code/data-tab do app.js dung',
  /a\.nav-fn\[data-code=/.test(mSach) && /a\.nav-mod\[data-code=/.test(mSach));
/* Hai lan tim 'a.nav-fn[data-code=' = co duong lui: lan 1 kem data-tab, lan 2 khong — sai ten tab
   thi van vao duoc phan he thay vi de nut chet (nut chet thi khong ai biet vi sao). */
kiem('sai ten tab thi van vao duoc phan he (khong de nut chet)',
  (mSach.match(/a\.nav-fn\[data-code=/g) || []).length >= 2);
kiem('thanh day dung theo QUYEN THAT (#navMenu da duoc app.js loc theo quyen)',
  /LOI_TAT\.filter/.test(mSach) && /timLinkMenu/.test(mSach));
kiem('🔴 CHO #navMenu ve xong roi moi dung thanh day (dung som = moi nut deu bien mat)',
  /function doiMenu/.test(mSach) && /nav\.querySelector\('a\.nav-mod'\)/.test(mSach));
kiem('co nut Chat o thanh day', /mNutChat/.test(mSach) && /ChatNoiBo/.test(mSach));
kiem('KHONG moc vao bien noi bo cua app.js (hai file dinh nhau la vo ngam)',
  !/currentUser/.test(mSach) && !/switchModule/.test(mSach) && !/MODULES/.test(mSach));

console.log('\n=== 6. server.js ===');
/* 🔴 boCommentJs chu KHONG phai boComment — xem ghi chu dau file: route '/m/*' chua `/*` nen
   boComment() an mat chinh dong can kiem va bao do oan ba lan lien. */
const svSach = boCommentJs(sv);
/* Luoi tu kiem cua bo kiem: neu ham bo comment lai an mat route thi noi thang ra, dung de muc duoi
   bao "khong co route" — do la noi dung SAI HOAN TOAN ve nguyen nhan. */
kiem('bo kiem KHONG tu an mat dong route khi bo comment (bay /* trong chuoi)',
  sv.indexOf("'/m/*'") < 0 || svSach.indexOf("'/m/*'") >= 0,
  'ham bo comment da nuot dong route — sua boCommentJs, DUNG doc ket qua 3 dong duoi');
kiem('🔴 co route /m va /m/*', /app\.get\(\['\/m', '\/m\/\*'\]/.test(svSach));
kiem('🔴 /m khai TRUOC app.get(\'*\') (khong la bi catch-all nuot, tra ve index.html)',
  svSach.indexOf("'/m/*'") > 0 && svSach.indexOf("'/m/*'") < svSach.indexOf("app.get('*'"));
kiem('/m tra ve m.html', /sendFile\(path\.join\(frontendDir, 'm\.html'\)\)/.test(svSach));

clearTimeout(canhGac);
console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
process.exit(sai ? 1 : 0);
