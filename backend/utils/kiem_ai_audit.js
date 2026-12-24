/* ================================================================================================
   KIEM CHUNG v10.61 — TRO LY AI RA SOAT & BAO CAO (Gemini + ChatGPT)

   Chay:  node backend\utils\kiem_ai_audit.js   (tu thu muc goc QLNoiBo)

   Ba nhom phep kiem, theo thu tu quan trong:
     1. AN TOAN DU LIEU — lamSach() CHAY THAT voi mot doi tuong co khoa nhay cam; gomDuLieu khong
        co SELECT *, khong co UPDATE/INSERT/DELETE; nhan vien an danh.
     2. KHONG LAM LOI CAI KHAC — SDK nap luoi; server.js mount trong try/catch; routes/baocao.js va
        congno.js van `module.exports = router`; tab 'aiaudit' trung MaChucNang; script dung TRUOC app.js.
     3. CHAY THAT cac ham thuan: doanPhamVi, laModelSuyLuan, ghepDoiChieu, mdSangHtml (chong XSS).
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const G = path.join(__dirname, '..');
const doc = (p) => { try { return fs.readFileSync(path.join(G, p), 'utf8'); } catch (e) { return ''; } };
const sGom = doc('utils/aiAudit/gomDuLieu.js');
const sNcc = doc('utils/aiAudit/nhaCungCap.js');
const sCau = doc('utils/aiAudit/cauHinh.js');
const sCv = doc('utils/aiAudit/congViec.js');
const sLn = doc('utils/aiAudit/loiNhac.js');
const sRoute = doc('routes/aiaudit.js');
const sServer = doc('server.js');
const sBaoCao = doc('routes/baocao.js');
const sCongNo = doc('routes/congno.js');
const sPkg = doc('package.json');
const sMig = doc('../database/migration_v925.sql');
const sGop = doc('../database/tao_file_cai_dat.js');
const sFe = doc('../frontend/js/module.aiaudit.js');
const sBcFe = doc('../frontend/js/module.baocao.js');
const sIndex = doc('../frontend/index.html');
const sMHtml = doc('../frontend/m.html');

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m) => (dk ? OK(m) : NO(m));
setTimeout(() => { console.log('\n  SAI  QUA 20 GIAY — bo kiem treo'); process.exit(1); }, 20000).unref();

/* Bo comment don gian (co giu chuoi) — de kiem "KHONG duoc chua X" khong bat nham chu trong ghi chu. */
function boComment(s) {
  let r = '', i = 0; const n = s.length;
  while (i < n) {
    const c = s[i], d = s[i + 1];
    if (c === '/' && d === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(s[i] === '*' && s[i + 1] === '/')) i++; i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') { const q = c; r += c; i++; while (i < n) { if (s[i] === '\\') { r += s[i] + (s[i + 1] || ''); i += 2; continue; } if (s[i] === q) break; r += s[i]; i++; } r += q; i++; continue; }
    r += c; i++;
  }
  return r;
}

console.log('\n=== 0. Du file ===');
[['utils/aiAudit/gomDuLieu.js', sGom], ['utils/aiAudit/nhaCungCap.js', sNcc], ['utils/aiAudit/cauHinh.js', sCau], ['utils/aiAudit/congViec.js', sCv],
 ['utils/aiAudit/loiNhac.js', sLn], ['routes/aiaudit.js', sRoute], ['frontend/js/module.aiaudit.js', sFe], ['database/migration_v925.sql', sMig]]
  .forEach(([t, s]) => kiem(s.length > 500, 'co ' + t));

/* ================================================================================================
   1. AN TOAN DU LIEU
   ============================================================================================== */
console.log('\n=== 1. AN TOAN DU LIEU (gomDuLieu.js) ===');
const gomKC = boComment(sGom);
kiem(!/SELECT\s+\*/i.test(gomKC), '🔴 KHONG co SELECT * — chi chon cot da liet ke (luoi thu nhat)');
kiem(!/\b(UPDATE|INSERT|DELETE|MERGE|TRUNCATE|ALTER|DROP)\b/i.test(gomKC.replace(/'[^']*'/g, '')),
  '🔴 CHI DOC: khong co UPDATE/INSERT/DELETE/MERGE/ALTER/DROP trong bo gom');
kiem(/vw_TonTheoMau/.test(gomKC) && !/TheKhoChiTietMau\.TonCai|FROM TheKhoChiTietMau/.test(gomKC),
  '🔴 ton hang hoa lay tu vw_TonTheoMau (dung nguon cua bao cao, co hang nhap bang phieu), KHONG tu TheKhoChiTietMau.TonCai');
kiem(/vw_TonKhoVai/.test(gomKC), 'ton vai lay tu vw_TonKhoVai (dung view man Kho vai dang dung)');
kiem(/hamCuaRoute\('\.\.\/\.\.\/routes\/baocao', 'baoCaoTonHangHoa'\)/.test(gomKC) && /hamCuaRoute\('\.\.\/\.\.\/routes\/congno', 'congNoKhachHang'\)/.test(gomKC),
  '🔴 TAI DUNG baoCaoTonHangHoa / congNoKhachHang da co (luat §0.2), khong chep SQL');
kiem(/nv\.MaNhanVien/.test(gomKC) && !/nv\.HoTen|HoTen/.test(gomKC.replace(/u\.HoTen AS NguoiChay/g, '')),
  '🔴 NHAN VIEN AN DANH: chi MaNhanVien, KHONG HoTen');
['SDT', 'SoCCCD', 'DiaChi', 'NgaySinh', 'SoTaiKhoanNH', 'PasswordHash', 'MatKhauHash', 'MaSoThueCaNhan', 'SoSoBHXH', 'Email'].forEach(c =>
  kiem(!(new RegExp('\\b' + c + '\\b')).test(gomKC), 'khong cham cot ' + c));

/* CHAY THAT lamSach */
try {
  const G2 = require('./aiAudit/gomDuLieu');
  const vao = { a: 1, PasswordHash: 'x', ds: [{ TenKhach: 'A', SDT: '09', SoCCCD: '1', Email: 'e', DiaChi: 'd', ok: 2 }], lồng: { apiKey: 'k', token: 't', geminiKey: 'g', giu: 3 } };
  const ra = G2.lamSach(vao);
  const chuoi = JSON.stringify(ra);
  kiem(ra.a === 1 && ra.ds[0].TenKhach === 'A' && ra.ds[0].ok === 2 && ra['lồng'].giu === 3, 'lamSach GIU khoa thuong (a, TenKhach, ok, giu)');
  kiem(!/PasswordHash|SDT|SoCCCD|Email|DiaChi|apiKey|token|geminiKey/.test(chuoi),
    '🔴 lamSach BO het khoa nhay cam o moi tang (PasswordHash, SDT, CCCD, Email, DiaChi, apiKey, token, *Key)');
  kiem(G2.chuanPhamVi('kho, vai,xxx').join(',') === 'kho,vai' && G2.chuanPhamVi('all').length === 6 && G2.chuanPhamVi('').length === 6,
    'chuanPhamVi: loc gia tri la, rong/all = 6 pham vi');
  const ky = G2.chuanKy({ tuNgay: '2026-11-01', denNgay: '2026-11-30' });
  kiem(ky.tuNgay === '2026-11-01' && ky.denNgay === '2026-11-30' && /^\d{4}-\d{2}-\d{2}$/.test(ky.homNay), 'chuanKy giu ky hop le, co homNay');
  kiem(G2.chuanKy({ tuNgay: 'abc' }).tuNgay !== 'abc', 'chuanKy bo ngay rac');
} catch (e) { NO('require gomDuLieu.js: ' + e.message); }

/* ================================================================================================
   2. KHONG LAM LOI CAI KHAC
   ============================================================================================== */
console.log('\n=== 2. KHONG LAM LOI CAI KHAC ===');
const nccKC = boComment(sNcc);
kiem(!/^\s*const .*require\('@google\/genai'\)/m.test(nccKC) && !/^\s*const .*require\('openai'\)/m.test(nccKC)
  && /require\('@google\/genai'\)/.test(nccKC) && /require\('openai'\)/.test(nccKC),
  '🔴 SDK nap LUOI ben trong ham (co try/catch), KHONG require o dau file => chua npm install van khong sap server');
kiem(/app\.use\('\/api\/ai-audit', require\('\.\/routes\/aiaudit'\)\)/.test(sServer) && /\[ai-audit\] KHONG nap duoc/.test(sServer),
  '🔴 server.js mount trong try/catch (cung khuon chat / zalocanhan): hong thi chi tab AI chet');
kiem(/^module\.exports = router;/m.test(sBaoCao) && /^router\.baoCaoTonHangHoa = baoCaoTonHangHoa;/m.test(sBaoCao) && /^router\.baoCaoTonVai = baoCaoTonVai;/m.test(sBaoCao),
  'baocao.js: van module.exports = router, chi GAN THEM ham len router');
kiem(/^module\.exports = router;/m.test(sCongNo) && /^router\.congNoKhachHang = congNoKhachHang;/m.test(sCongNo) && /^router\.congNoNCC = congNoNCC;/m.test(sCongNo),
  'congno.js: van module.exports = router, chi gan them ham');
kiem(/function hamCuaRoute\(duong, ten\)/.test(gomKC) && /thieu\.push\('kho: máy chủ chưa copy routes\/baocao\.js/.test(sGom),
  '🔴 may chu chua copy baocao.js/congno.js ban moi => bo qua muc do + ghi `thieu`, KHONG chet ca goi (§0.1.4)');
kiem(/"@google\/genai"/.test(sPkg) && /"openai"/.test(sPkg), 'package.json co @google/genai + openai');
kiem(/"node": ">=18/.test(sPkg), 'engines node >= 18 (@google/genai can fetch)');

const bcFeKC = boComment(sBcFe);
kiem(/\{ key: 'aiaudit', label: '🤖 Rà soát AI' \}/.test(sBcFe) && /if \(activeTab === 'aiaudit'\)/.test(bcFeKC) && /if \(!window\.ModuleAIAudit\)/.test(bcFeKC),
  "module.baocao.js: tab 'aiaudit' + dispatch sang ModuleAIAudit, quen nap file thi bao ro");
kiem(/MaChucNang = s\.MaChucNang/.test(sMig) && /'aiaudit'/.test(sMig) && /MacDinhCho\)\s*\n\s*VALUES \(s\.ModuleCode, s\.MaChucNang, s\.TenChucNang, s\.ThuTu, s\.MacDinhCho\)/.test(sMig)
  && /\('BAOCAO', 'aiaudit', N'[^']+', 90, 0\)/.test(sMig),
  "🔴 migration_v925: ChucNang BAOCAO/aiaudit voi MacDinhCho = 0 (AN mac dinh, cap tay cho Giam doc) — key trung tab");
kiem(/IF OBJECT_ID\('dbo\.AIAuditReports', 'U'\) IS NULL/.test(sMig) && /TrangThai\s+VARCHAR\(20\)/.test(sMig) && /DuLieuGui\s+NVARCHAR\(MAX\)/.test(sMig),
  'migration_v925: bang AIAuditReports co gac, co TrangThai (poll) + DuLieuGui (kiem lai)');
kiem(/N'AI_AUDIT'/.test(sMig) && /"geminiKey":""/.test(sMig), 'migration_v925: seed CauHinh AI_AUDIT, khoa DE TRONG');
kiem(sGop.indexOf("'migration_v925.sql'") !== -1, 'v925 da khai trong BO_SUNG cua tao_file_cai_dat.js');
const layV = (html, f) => { const m = html.match(new RegExp('<script src="/js/' + f.replace(/\./g, '\\.') + '\\?v=([\\d.]+)"')); return m ? m[1] : null; };
['module.aiaudit.js', 'module.baocao.js'].forEach(f => { const a = layV(sIndex, f), b = layV(sMHtml, f); kiem(!!a && a === b, f + ': CA index.html va m.html, cung ?v= (' + a + ' / ' + b + ')'); });
const viAi = sIndex.indexOf('/js/module.aiaudit.js'), viApp = sIndex.indexOf('/js/app.js'), viAiM = sMHtml.indexOf('/js/module.aiaudit.js'), viAppM = sMHtml.indexOf('/js/app.js');
kiem(viAi > 0 && viAi < viApp && viAiM > 0 && viAiM < viAppM, '🔴 module.aiaudit.js dung TRUOC app.js o ca hai trang');
/* Dau nhay nguoc chi duoc nam trong COMMENT hoac trong BIEU THUC CHINH QUY (/`.../) — khong duoc mo
   template literal nao. Bo comment roi bo cac regex co chua ` roi dem. */
kiem(!/`/.test(boComment(sFe).replace(/\/[^\/\n]*`[^\/\n]*\//g, '')),
  '🔴 module.aiaudit.js KHONG mo template literal nao (noi dung AI co the chua ` va ${})');

/* ------------------------------------------------------------------------------------------------
   3b. BONG BONG TRO LY AI (v10.61a) — khong duoc de len nut chat, khong duoc hien voi nguoi
       khong co quyen, va phai dung chung route/CSS voi tab.
   ------------------------------------------------------------------------------------------------ */
const feKC2 = boComment(sFe);
kiem(/\.aiq-nut\{/.test(sFe) && /\.aiq-hop\{/.test(sFe), 'bong bong: co CSS rieng .aiq-nut / .aiq-hop');
/* Nut chat o z-index 9000/9001 (chat.js). Bong bong AI phai THAP hon de khong de len. */
const zNut = (sFe.match(/\.aiq-nut\{[^}]*z-index:(\d+)/) || [])[1];
const zHop = (sFe.match(/\.aiq-hop\{[^}]*z-index:(\d+)/) || [])[1];
kiem(zNut && zHop && Number(zNut) < 9000 && Number(zHop) < 9000,
  '🔴 bong bong AI z-index (' + zNut + '/' + zHop + ') THAP hon nut chat 9000/9001 — khong de len chat');
kiem(/right:84px/.test(sFe), 'bong bong AI dat BEN TRAI nut chat (right:84px), khong chong cho');
kiem(/@media \(max-width:700px\)/.test(sFe) && /bottom:70px/.test(sFe), 'dien thoai: nang len tren thanh .m-day');
kiem(/apiGet\(API \+ '\/cauhinh'\)/.test(feKC2.slice(feKC2.indexOf('async function khoiDongBong'))),
  '🔴 bong bong chi gan khi GET /cauhinh thanh cong => khong co quyen thi KHONG thay gi');
kiem(/catch \(e\) \{ return; \}\s*\/\/ khong co quyen/.test(sFe) || /catch \(e\) \{ return; \}/.test(feKC2.slice(feKC2.indexOf('async function khoiDongBong'))),
  'khoiDongBong nuot loi im lang (khong toast do cho nguoi khong co quyen)');
kiem(/apiPost\(API \+ '\/ask'/.test(feKC2.slice(feKC2.indexOf('async function hoiBong'))),
  '🔴 bong bong DUNG CHUNG route /ask cua tab — khong de them route/bang (§0.2)');
kiem(/let bongDaGan = false, bongMo = false, pollBong = null/.test(feKC2) && /function theoDoiBong/.test(feKC2),
  'bong bong co timer poll RIENG (pollBong), khong dung chung pollTimer cua tab');
kiem(/const QT_CSS = /.test(feKC2) && /function nhungCssChung/.test(feKC2)
  && /const CSS = '<style>' \+ QT_CSS \+ '<\/style>'/.test(feKC2),
  'CSS .ai-* nam o <head> (dung chung tab + bong bong), ban IN van co the <style> rieng');
kiem(!/container\.innerHTML = CSS/.test(feKC2), 'tab KHONG nhet CSS vao innerHTML nua (bong bong can CSS truoc khi mo tab)');
kiem(/moBong:/.test(feKC2), 'ModuleAIAudit.moBong() — man khac goi tro ly ra duoc');

/* ================================================================================================
   3. QUYEN + ROUTE
   ============================================================================================== */
console.log('\n=== 3. QUYEN + ROUTE ===');
const rKC = boComment(sRoute);
kiem(/const XEM = \[requireAuth, requirePermission\('BAOCAO', 'view'\), requireChucNang\('BAOCAO', 'aiaudit'\)\]/.test(rKC),
  'xem/chay/hoi: BAOCAO view + chuc nang aiaudit');
kiem(/router\.put\('\/cauhinh', requireAuth, chiAdmin/.test(rKC) && /router\.delete\('\/reports\/:id', requireAuth, chiAdmin/.test(rKC),
  '🔴 doi cau hinh / khoa API / xoa bao cao: CHI ADMIN');
kiem(/router\.get\('\/xemtruoc-dulieu'/.test(rKC), 'co route xem truoc goi du lieu (khong goi AI) — Giam doc thay dung thu roi khoi cong ty');
kiem(/router\.post\('\/full-scan'/.test(rKC) && /router\.post\('\/ask'/.test(rKC) && /router\.get\('\/reports\/:id\/excel'/.test(rKC),
  'co full-scan, ask, excel');
kiem(!/SELECT[\s\S]{0,120}FROM (TheKho|PhieuBanHang|NhanVien|DonHang)/.test(rKC), 'route KHONG tu viet SQL nghiep vu');
/* v10.61a: danh sach model TU CAP NHAT tu API nha cung cap. */
kiem(/router\.get\('\/models', requireAuth, chiAdmin/.test(rKC), '🔴 GET /models (tra danh sach model) CHI ADMIN — dung khoa API cong ty');
kiem(/nguon: 'goiy'/.test(rKC) && /catch \(e\) \{[\s\S]{0,200}tinh\.map/.test(rKC),
  'tra danh sach hong (het khoa/mat mang) => lui ve goi y tinh + ghi `loi`, KHONG lam hong man Cau hinh (§0.1.4)');
kiem(/NHO_MODEL_MS = 10 \* 60 \* 1000/.test(rKC), 'nho danh sach model 10 phut (khong goi lai moi lan mo hop)');
kiem(!/data: \{[^}]*apiKey/.test(rKC) && !/k\.gemini\b[^)]*res\.json/.test(rKC), 'route /models KHONG tra khoa API ra man hinh');
const cauKC = boComment(sCau);
kiem(/process\.env\.GEMINI_API_KEY/.test(cauKC) && /process\.env\.OPENAI_API_KEY/.test(cauKC) && /function cheKhoa\(k\)/.test(cauKC) && /'••••' \+ s\.slice\(-4\)/.test(cauKC),
  '🔴 khoa: .env thang CSDL; man hinh chi thay 4 ky tu cuoi');
kiem(/geminiKeyChe/.test(cauKC) && !/geminiKey: ch\.geminiKey/.test(cauKC.slice(cauKC.indexOf('async function choManHinh'))),
  'choManHinh KHONG tra khoa day du');
kiem(/'__XOA__'/.test(cauKC), 'o khoa de trong = GIU khoa cu (chi __XOA__ moi xoa)');
/* v10.61a: o model PHAI mo (go tu do). Danh sach dong = moi lan Google/OpenAI doi ten model
   la phai sua ma + copy + pm2 restart. Da vap that: Nguyen dung gemini-4-hydrogen, ban dau khong chon duoc. */
kiem(!/MODEL_GEMINI\.indexOf\(o\.geminiModel\) === -1/.test(cauKC) && /chuanModel\(o\.geminiModel/.test(cauKC),
  '🔴 o model MO (go tu do), danh sach chi la goi y — khong chan ten model moi');
try {
  const C = require('./aiAudit/cauHinh');
  kiem(C.chuanModel('gemini-4-hydrogen', 'X') === 'gemini-4-hydrogen' && C.chuanModel('gpt-5.1-mini', 'X') === 'gpt-5.1-mini',
    'chuanModel: nhan ten model moi chua tung co trong danh sach');
  kiem(C.chuanModel('a b/../c', 'X') === 'X' && C.chuanModel('', 'X') === 'X' && C.chuanModel(null, 'X') === 'X',
    'chuanModel: chan khoang trang / dau gach cheo / rong => ve mac dinh');
  kiem(C.MODEL_GEMINI.indexOf('gemini-4-hydrogen') >= 0, 'goi y Gemini co gemini-4-hydrogen (tra 5/12/2026)');
  kiem(C.MAC_DINH.geminiModel === 'gemini-4-hydrogen' && !/gemini-2\.0/.test(C.MODEL_GEMINI.join(',')),
    'mac dinh KHONG con model da bi Google ngat (gemini-2.0-flash)');
} catch (e) { NO('require cauHinh.js: ' + e.message); }
/* v10.61a: ham tra danh sach model tu API — phai co, phai loc model anh/giong/nhung. */
kiem(/async function dsModel\(ten, apiKey\)/.test(nccKC) && /generativelanguage\.googleapis\.com\/v1beta\/models/.test(nccKC)
  && /api\.openai\.com\/v1\/models/.test(nccKC),
  '🔴 dsModel: hoi THANG API cua Google + OpenAI => danh sach khong bao gio lac hau');
kiem(/RE_BO = \/\(embedding/.test(nccKC), 'dsModel loc bo model anh / giong noi / video / nhung (khong doc bao cao duoc)');
/* ------------------------------------------------------------------------------------------------
   v10.62a — HAI LOI THAT 5/12/2026 (bao cao #3):
     a) "Developer instruction is not enabled for api version v1. Use api version v1beta instead."
     b) Chon nham model TAC TU `antigravity-preview-09-2026` (Google tra no trong /v1beta/models).
   ------------------------------------------------------------------------------------------------ */
kiem(/httpOptions: \{ apiVersion:/.test(nccKC) && /'v1beta'/.test(nccKC),
  '🔴 Gemini client ep apiVersion v1beta (systemInstruction KHONG co o v1 => 400 moi lan chay)');
kiem(/RE_LOI_CHI_DAN/.test(nccKC) && /dungThamSo\(o, false\)/.test(nccKC),
  '🔴 loi ve chi dan he thong => goi lai MOT LAN khong kem systemInstruction (ghep vao dau noi dung), khong chet');
kiem(/RE_GIU_GEMINI = \/\^gemini-\/i/.test(nccKC) && /RE_GIU_GEMINI\.test\(m\.id\)/.test(nccKC),
  '🔴 danh sach goi y CHI giu model gemini-* (bo antigravity / deep-research — model tac tu)');
kiem(/function loiGemini\(o, e\)/.test(nccKC) && /không thuộc dòng/.test(sNcc),
  'bao loi co nhac khi model dang chon khong phai dong gemini-*');
kiem(/function canhBaoModel/.test(feKC2) && /antigravity/.test(sFe),
  'man Cau hinh canh bao NGAY khi go ten model khong thuoc dong chat');
kiem(/AI_AUDIT_GEMINI_APIVER/.test(nccKC), 'apiVersion doi duoc bang bien moi truong (Google doi ten thi khong phai sua ma)');

/* ------------------------------------------------------------------------------------------------
   v10.63 — (1) TOAN THOI GIAN, (2) BONG BONG CHO MOI USER (cat du lieu theo quyen),
            (3) ba loi that Nguyen bao tu bao cao chay 5/12/2026.
   ------------------------------------------------------------------------------------------------ */
kiem(/const NGAY_GOC = '2000-01-01'/.test(gomKC) && /toanThoiGian: tuNgay === NGAY_GOC/.test(gomKC),
  '🔴 mac dinh TOAN THOI GIAN (man hinh khong gui tuNgay/denNgay nua)');
kiem(/gan: \{ tuNgay: congNgay/.test(gomKC) && /ganTruoc: \{ tuNgay: congNgay/.test(gomKC),
  'co cua so truot 30 ngay de so sanh xu huong (ky lien truoc cua toan thoi gian la vo nghia)');
kiem(/const kyTruoc = toanBoKy \? ky\.ganTruoc : kyLienTruoc\(ky\)/.test(gomKC),
  '🔴 toan thoi gian => so sanh bang cua so truot, KHONG dung kyLienTruoc (loi that: doanh thu ky truoc = 0)');
kiem(/canhBaoSoSanh/.test(gomKC), 'cua so truoc rong => ghi canhBaoSoSanh, cam AI ket luan "khach giam mua"');
/* Loi that: Invalid object name 'CongDoan' — dung ten bang + khoa chinh. */
kiem(!/\bLEFT JOIN CongDoan\b/.test(gomKC) && /LEFT JOIN CongDoanSanXuat cd ON cd\.StageID = d\.CongDoanHienTaiID/.test(gomKC),
  "🔴 ten bang dung: CongDoanSanXuat.StageID (KHONG phai CongDoan.CongDoanID)");
kiem(/MIN\(t\.NgayGhiNhan\) FROM TienDoSanXuat/.test(gomKC), 'ngay bat dau SX thuc te = lan ghi tien do dau tien (DonHangSanXuat khong co cot nay)');
kiem(/tongLenhDangChay/.test(gomKC) && /ghiChuCatDanhSach/.test(gomKC),
  '🔴 dem TONG truoc + ghi chu cat danh sach (loi that: AI ket luan 20 lenh / thuc te 189)');
kiem(/lenhDaHoanThanh/.test(gomKC) && /tongLenhHoanThanh/.test(gomKC), 'co danh sach + tong lenh DA HOAN THANH');
kiem(/lenhChuaBatDauSX/.test(gomKC), 'chi ra lenh da dat ma CHUA bat dau san xuat');
/* Bong bong cho moi user — nhung du lieu cat theo quyen. */
kiem(/const QUYEN_PHAM_VI = \{/.test(rKC) && /nhansu: 'PAYROLL'/.test(rKC),
  '🔴 moi pham vi gan voi mot quyen phan he san co (khong de ai cung xem duoc luong/cong no)');
kiem(/router\.post\('\/ask', requireAuth, ah/.test(rKC) && /locPhamVi\(req\.session\.user/.test(rKC),
  '🔴 /ask mo cho moi nguoi dang nhap NHUNG loc pham vi theo quyen cua chinh ho');
kiem(/router\.get\('\/cauhinh', requireAuth, ah/.test(rKC), '/cauhinh mo cho moi nguoi (bong bong can biet nen hien gi) — khong tra khoa API');
kiem(/Number\(r\.NguoiChayID\) !== Number\(uid\(req\)\)/.test(rKC),
  '🔴 nguoi dung thuong CHI doc duoc bao cao cua CHINH MINH (khong doc cau hoi cua nguoi khac)');
kiem(/router\.post\('\/full-scan', XEM/.test(rKC) && /router\.get\('\/reports', XEM/.test(rKC),
  'ra soat toan dien + lich su VAN gioi han BAOCAO/aiaudit (khong mo cho tat ca)');
kiem(/phamViChoPhep/.test(boComment(sCv)) && /Array\.isArray\(o\.phamViChoPhep\)/.test(boComment(sCv)),
  '🔴 congViec cat lai pham vi lan nua (doanPhamVi doan theo tu khoa, khong duoc lot)');
/* Man hinh: bo o ky. */
kiem(!/id="aiTu"/.test(sFe) && !/id="aiqTu"/.test(sFe), '🔴 da BO o chon ky o ca tab va bong bong');
kiem(!/tuNgay: chon\.tuNgay/.test(feKC2) && !/tuNgay: tu, denNgay: den/.test(feKC2),
  'man hinh KHONG gui tuNgay/denNgay nua (may chu mac dinh toan thoi gian)');
kiem(/Toàn thời gian/.test(sFe), 'man hinh noi ro dang doc TOAN THOI GIAN');
kiem(/chưa được xem phân hệ nào/.test(sFe), 'user khong co pham vi nao => bong bong noi ro, khong tra loi bua');
/* Loi nhac: cam AI ket luan quy mo theo so dong nhin thay. */
kiem(/TUYỆT ĐỐI không kết luận quy mô theo số dòng nhìn thấy/.test(doc('utils/aiAudit/loiNhac.js')),
  '🔴 loi nhac cam AI ket luan quy mo theo so dong bi cat');

/* ------------------------------------------------------------------------------------------------
   v10.64 — MOC THOI GIAN DAT DUOC O CAU HINH (Nguyen 5/12/2026).
   ------------------------------------------------------------------------------------------------ */
kiem(/ngayGoc: ''/.test(cauKC) && /soNgaySoSanh: 30/.test(cauKC), 'CauHinh co ngayGoc + soNgaySoSanh');
kiem(/o\.ngayGoc = \/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(d\) \? d : ''/.test(cauKC),
  'ngayGoc chi nhan YYYY-MM-DD; sai/trong => rong (lui ve mac dinh)');
kiem(/ngayGoc: ch\.ngayGoc, soNgaySoSanh: ch\.soNgaySoSanh/.test(cauKC), 'choManHinh tra ngayGoc + soNgaySoSanh ra man hinh');
kiem(/const goc = hopLe\(q && q\.ngayGoc\)/.test(gomKC) && /toanThoiGian: tuNgay === goc/.test(gomKC),
  '🔴 chuanKy dung moc tu Cau hinh (NGAY_GOC chi la mac dinh)');
kiem(/parseInt\(q && q\.soNgaySoSanh, 10\)/.test(gomKC), 'cua so so sanh lay tu Cau hinh');
const cvKC2 = boComment(doc('utils/aiAudit/congViec.js'));
kiem(/ngayGoc: ch\.ngayGoc, soNgaySoSanh: ch\.soNgaySoSanh/.test(cvKC2),
  '🔴 congViec truyen moc tu Cau hinh xuong gomDuLieu (ca batDau va chayNen)');
kiem((cvKC2.match(/ch\.ngayGoc/g) || []).length >= 2, 'ca hai cho (chuanKy + gom) deu nhan ngayGoc — khong lech moc');
kiem(/ngayGoc: b\.ngayGoc, soNgaySoSanh: b\.soNgaySoSanh/.test(rKC), 'PUT /cauhinh nhan ngayGoc + soNgaySoSanh');
kiem(/id="chNgayGoc"/.test(sFe) && /id="chSoNgay"/.test(sFe) && /id="chXoaGoc"/.test(sFe),
  'man Cau hinh co o Moc dau + Cua so so sanh + nut Lay het');
kiem(/ngayGoc: v\('chNgayGoc'\)/.test(feKC2), 'man hinh GUI ngayGoc khi luu cau hinh');

/* ------------------------------------------------------------------------------------------------
   v10.65 — PHAM VI LUONG + ai co quyen gi thi ra soat trong quyen do (Nguyen 5/12/2026).
   ------------------------------------------------------------------------------------------------ */
kiem(/PHAM_VI_HOP_LE = \['kho', 'vai', 'banhang', 'congno', 'sanxuat', 'nhansu', 'luong'\]/.test(gomKC),
  "them pham vi 'luong' (truoc day AI bao 'khong co du lieu tien luong')");
kiem(/async function gomLuong/.test(gomKC) && /luong: gomLuong/.test(gomKC), 'co ham gom luong + dang ky trong GOM');
kiem(/FROM BangLuong bl JOIN BangLuongChiTiet ct/.test(gomKC) || /JOIN BangLuongChiTiet ct ON ct\.BangLuongID = bl\.BangLuongID/.test(gomKC),
  'dung dung bang BangLuong + BangLuongChiTiet');
/* 🔴 RIENG TU: luong gui di nhung KHONG duoc gui HO TEN nhan vien (luat §3). */
kiem(!/nv\.HoTen/.test(gomKC) && /nv\.MaNhanVien/.test(gomKC),
  '🔴 LUONG: chi gui MaNhanVien, TUYET DOI khong gui HoTen (luat §3 — luong + ten that cua 47 NV)');
kiem(!/ct\.BhxhNld|ct\.BhytNld|ct\.BhtnNld/.test(gomKC) || /AS BaoHiemTru/.test(gomKC),
  'khong dat khoa ten Bhxh* (trung luoi NHAY_CAM) — dung BaoHiemTru');
kiem(/<> N'Nháp'/.test(gomKC), '🔴 chi lay bang luong DA CHOT (bang Nhap dang sua do, phan tich la sai)');
kiem(/bangLuongConNhap/.test(gomKC), 'van bao co bang luong con Nhap (de biet dang treo)');
kiem(/luong: 'PAYROLL'/.test(rKC), '🔴 pham vi luong gan quyen PAYROLL (chat nhat)');
kiem(/\['luong', \//.test(boComment(sCv)), "doanPhamVi nhan tu khoa 'lương' => keo pham vi luong");
kiem(/router\.post\('\/full-scan', requireAuth, ah/.test(rKC) && /locPhamVi\(req\.session\.user, b\.phamVi\)/.test(rKC),
  '🔴 RA SOAT TOAN DIEN mo cho moi nguoi, pham vi cat theo quyen cua chinh ho');
kiem(/router\.get\('\/reports', requireAuth, ah/.test(rKC) && /coQuyenXemHet\(req\) \? null : uid\(req\)/.test(rKC),
  'lich su: nguoi thuong chi thay bao cao CUA MINH');
kiem(/\(@u IS NULL OR r\.NguoiChayID = @u\)/.test(boComment(sCv)), 'danhSach loc theo NguoiChayID khi duoc truyen');
kiem(/id="aiqRaSoat"/.test(sFe) && /async function raSoatBong/.test(feKC2),
  'bong bong co nut 🚀 ra soat (khong phai vao tab Bao cao moi chay duoc)');
kiem(/luong: 'Lương'/.test(sFe), 'man hinh co nhan pham vi Luong');

/* ================================================================================================
   4. CHAY THAT cac ham thuan
   ============================================================================================== */
console.log('\n=== 4. CHAY THAT ===');
try {
  const CV = require('./aiAudit/congViec');
  kiem(CV.doanPhamVi('Tồn vải còn bao nhiêu kg?').join(',') === 'vai', 'doanPhamVi: "ton vai" => vai (khong keo ca kho hang hoa)');
  kiem(CV.doanPhamVi('Khách nào giảm mua?').indexOf('banhang') >= 0, 'doanPhamVi: "khach" => banhang');
  kiem(CV.doanPhamVi('Bộ phận nào tăng ca nhiều?').indexOf('nhansu') >= 0, 'doanPhamVi: "tang ca" => nhansu');
  kiem(CV.doanPhamVi('Tình hình chung thế nào?').length === 6, 'doanPhamVi: khong khop gi => toan bo');
  kiem(CV.TOI_DA_SONG_SONG === 2, 'chan toi da 2 lan chay song song (chi phi API)');
} catch (e) { NO('require congViec.js: ' + e.message); }
try {
  const N = require('./aiAudit/nhaCungCap');
  kiem(N.laModelSuyLuan('o3-mini') && N.laModelSuyLuan('o1') && N.laModelSuyLuan('gpt-5.1') && !N.laModelSuyLuan('gpt-4o'),
    'laModelSuyLuan: o3-mini/o1/gpt-5.1 la suy luan, gpt-4o thi khong');
  /* v11.48: han muc chu thanh tham so (kiem vai hoi anh chi can 2048) — mac dinh VAN 32768 / 8192 (§5: doi hanh vi thi sua phep kiem) */
  kiem(/thamSo\.max_completion_tokens = Number\(o\.maxOutputTokens\) \|\| 32768/.test(nccKC) && /thamSo\.temperature = 0\.2; thamSo\.max_tokens = Number\(o\.maxOutputTokens\) \|\| 8192/.test(nccKC),
    '🔴 o-series/gpt-5+: max_completion_tokens, KHONG temperature (gui sai la 400)');
  /* v10.61a: model "suy nghi" tieu token vao phan suy nghi => co the tra RONG. Phai bao ro,
     khong duoc luu bao cao trang. */
  kiem(/Gemini trả về rỗng/.test(sNcc) && /ChatGPT trả về rỗng/.test(sNcc), 'chan ket qua RONG (model suy nghi het token) — khong luu trang trang');
  kiem(/maxOutputTokens: Number\(o\.maxOutputTokens\) \|\| 32768/.test(nccKC), 'Gemini maxOutputTokens mac dinh 32768 (token suy nghi tinh chung), truyen duoc so nho hon');
  kiem(/dichLoi\('Gemini', e\)/.test(nccKC) && /khoá API không đúng/.test(sNcc) && /hết hạn mức/.test(sNcc), 'loi SDK dich sang tieng Viet');
  const sdk = N.daCaiSDK();
  console.log('  i    SDK tren may nay: @google/genai=' + sdk.gemini + ' openai=' + sdk.openai + ' (chua cai thi tab AI tu bao, khong phai loi bo kiem)');
} catch (e) { NO('require nhaCungCap.js: ' + e.message); }
try {
  const L = require('./aiAudit/loiNhac');
  kiem(/KHÔNG bịa số/.test(L.HE_THONG) && /🔴/.test(L.HE_THONG) && /ẩn danh/.test(L.HE_THONG), 'HE_THONG: cam bia so, bat xep muc 🔴/🟡/🟢, nhac nhan vien an danh');
  const dc = L.ghepDoiChieu('## A\n- 🔴 Mã X tồn 90 ngày\n- 🟡 Khách Y giảm 40%', '## B\n- 🔴 Mã X tồn 90 ngày\n- 🟡 Lệnh Z quá hạn');
  kiem(/Trùng nhau[^|]*\| 1 \|/.test(dc) && /Chỉ Gemini nêu[\s\S]*Khách Y/.test(dc) && /Chỉ ChatGPT nêu[\s\S]*Lệnh Z/.test(dc),
    'ghepDoiChieu: dem trung 1, tach rieng phan chi mot ben neu');
} catch (e) { NO('require loiNhac.js: ' + e.message); }

/* mdSangHtml chay trong vm voi window gia — kiem CHONG XSS */
try {
  const ctx = { window: {}, document: { getElementById: () => null }, console };
  /* Trong trinh duyet, thuoc tinh cua window la bien toan cuc; trong vm thi khong — dat CA HAI. */
  ctx.escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  ctx.window.escapeHtml = ctx.escapeHtml;
  vm.createContext(ctx);
  vm.runInContext(sFe, ctx);
  const md = ctx.window.ModuleAIAudit.mdSangHtml;
  const h1 = md('## Tóm tắt\n- 🔴 Mã **A01** tồn\n| Mã | Tồn |\n|---|---|\n| A01 | 5 |\n<script>alert(1)</script>');
  kiem(h1.indexOf('<script>') === -1 && h1.indexOf('&lt;script&gt;') >= 0, '🔴 mdSangHtml ESCAPE <script> (chong XSS tu du lieu nguoi dung)');
  kiem(/<h3 class="ai-h[^"]*">Tóm tắt<\/h3>/.test(h1) && /<li class="ai-do">🔴 Mã <b>A01<\/b> tồn<\/li>/.test(h1), 'mdSangHtml: tieu de, gach dau dong, dam, lop mau 🔴');
  kiem(/<table>[\s\S]*<th>Mã<\/th><th>Tồn<\/th>[\s\S]*<td>A01<\/td><td>5<\/td>/.test(h1), 'mdSangHtml: bang Markdown => <table>');
  kiem(md('```\nx < y\n```').indexOf('<pre class="ai-code">') >= 0 && md('```\nx < y\n```').indexOf('x &lt; y') >= 0, 'mdSangHtml: khoi code giu nguyen va escape');
} catch (e) { NO('mdSangHtml trong vm: ' + e.message); }

console.log('\n=== KET QUA: ' + dat + ' dat, ' + truot + ' sai ===');
process.exit(truot ? 1 : 0);
