/* ================================================================================================
   KIEM CHUNG v10.68 — "GIAO GIA CONG DONG GOI": NHAN GIA CONG XONG VAO THANG KHO NHAP
   ------------------------------------------------------------------------------------------------
   Nguyen 7/12/2026: "Ghi tien do: cong doan giao gia cong them lua chon Giao gia cong dong goi.
   Khi tich vao lua chon nay thi khi nhan gia cong se sang kho nhap luon vi gia cong dong goi luon
   chi viec nhap kho."

   🔴 Nguyen chot lai 7/12/2026: *"Do la 1 KENH THU 3, GC + dong goi, con 2 KENH KIA KHONG DONG CHAM
   GI"*. Ba o tick DOC LAP HOAN TOAN. Ban dau viet sai thanh "mot dang cua giao gia cong" (tich kenh 3
   thi ep DaGiaoGiaCong = 1) — da go bo.

   SAU CHO DE SAI (tat ca deu da tung vap o dung phan he nay):
     1. Tich kenh 3 ma GHI DE sang co cua kenh 1/kenh 2 -> don chui vao tab "Don gia gia cong" va cong
        no gia cong cua kenh 2 (v8.99 loc theo dung co DaGiaoGiaCong) = "dong cham" kenh 2.
     2. Kenh 3 khong duoc cong vao coGiaCongNgoai -> tinhNextStage() bo qua 'NGC' -> don nhay thang
        sang May. Dung trieu chung v8.32.
     3. Quen dong bo 3 co tren bien `order` trong bo nho sau lenh UPDATE -> lan bam "Gui" dau tien
        van di duong cu. Cung bai hoc v8.32.
     4. Bo qua QC/DG cho CA don tick kem kenh 1 hoac kenh 2 -> mat QC cua phan hang di hai kenh do.
     5. Doc cot moi ma khong DO COT -> may chu chua chay migration_v926 thi SQL nem "Invalid column
        name" lam sap ca danh sach lenh (bai hoc LinkAnh 4/12/2026, CLAUDE.md §0.1-3).
     6. Frontend va backend hieu khac nhau ve "da co cot chua" -> mot ben hien o tick, ben kia am
        tham bo (bai hoc v10.67: mot cau hoi nghiep vu phai co MOT cau tra loi).

   Chay:  node backend\utils\kiem_giao_gia_cong_dong_goi.js   (tu thu muc goc QLNoiBo)
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m) => (dk ? OK(m) : NO(m));

/* 🔴 CLAUDE.md §2: doc HET file o DAU — khai const giua file roi dung o muc tren = TDZ = bo kiem
   sap giua chung, cac muc sau khong bao gio chay. */
const sBE = doc('routes/qlsx.js');
const sFE = doc('../frontend/js/module.qlsx.js');
const sMig = doc('../database/migration_v926.sql');
const sIndex = doc('../frontend/index.html');
const sM = doc('../frontend/m.html');

console.log('\n=== 1. migration_v926.sql ===');
kiem(/ADD DaGiaoGiaCongDongGoi BIT NOT NULL/.test(sMig) && /DEFAULT 0/.test(sMig),
  'them cot DonHangSanXuat.DaGiaoGiaCongDongGoi BIT NOT NULL DEFAULT 0');
kiem(/IF COL_LENGTH\('dbo\.DonHangSanXuat', 'DaGiaoGiaCongDongGoi'\) IS NULL/.test(sMig),
  'gac COL_LENGTH — chay lai an toan');
kiem(/IF COL_LENGTH\('dbo\.DonHangSanXuat', 'DaGiaoGiaCong'\) IS NULL/.test(sMig) && /RAISERROR/.test(sMig),
  'chan neu chua co co cu DaGiaoGiaCong (migration_v524) — khong de cot moi mo coi');
kiem(/-d QLNoiBo/.test(sMig), 'ghi ro phai chay voi -d QLNoiBo');
kiem(!/UPDATE dbo\.DonHangSanXuat SET DaGiaoGiaCongDongGoi/i.test(sMig),
  '🔴 KHONG backfill — khong doan bua don cu nao la "dong goi" (doi luong di cua don dang chay)');

console.log('\n=== 2. tinhNextStage() — duong di cua don ===');
kiem(/const coGiaCongNgoai = !!order\.DaGiaoGiaCong \|\| !!order\.DaGiaoGiaCongDongGoi;/.test(sBE),
  '🔴 dong goi CUNG la gia cong ngoai (OR) — khong de mot dong du lieu lech lam bo qua NGC');
kiem(/const chiGiaCongNgoai = coGiaCongNgoai && !order\.DaGiaoNhaLam;/.test(sBE),
  'chiGiaCongNgoai tinh tu coGiaCongNgoai (khong con doc thang DaGiaoGiaCong)');
kiem(/if \(ma === 'NGC' && !coGiaCongNgoai\)/.test(sBE),
  "'NGC' hien khi co gia cong ngoai HOAC dong goi");
kiem(/const chiGiaCongDongGoi = !!order\.DaGiaoGiaCongDongGoi && !order\.DaGiaoNhaLam && !order\.DaGiaoGiaCong;/.test(sBE)
  && /if \(chiGiaCongDongGoi && \(ma === 'QC' \|\| ma === 'DG'\)\)/.test(sBE),
  "🔴 don di DUY NHAT kenh 3 -> bo qua 'QC' va 'DG' => NGC nhay thang Kho nhap");
kiem(/chiGiaCongDongGoi = !!order\.DaGiaoGiaCongDongGoi && !order\.DaGiaoNhaLam && !order\.DaGiaoGiaCong/.test(sBE),
  '🔴 tick KEM kenh 1 hoac kenh 2 thi KHONG bo QC/DG — hai kenh do giu nguyen duong di cua chung');

console.log('\n=== 3. POST /orders/:maDH/tiendo — nhanh GC ===');
kiem(/daGiaoNhaLam, daGiaoGiaCong,[\s\S]{0,400}daGiaoGiaCongDongGoi,/.test(sBE),
  'route nhan them daGiaoGiaCongDongGoi tu form');
kiem(/const coCotDongGoiGC = await coCotQLSX\(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi'\);/.test(sBE),
  '🔴 DO COT truoc khi ghi (chua chay migration thi khong nem Invalid column name)');
kiem(/if \(!coCotDongGoiGC && daGiaoGiaCongDongGoi\)[\s\S]{0,400}migration_v926\.sql/.test(sBE),
  '🔴 thieu cot MA nguoi dung van tich -> bao 503 kem TEN FILE migration, KHONG am tham bo qua');
kiem(/const vGiaCong = daGiaoGiaCong \? 1 : 0;/.test(sBE)
  && !/vGiaCong = \(daGiaoGiaCong \|\| vDongGoi\)/.test(sBE),
  '🔴 KENH DOC LAP: tich dong goi KHONG ep DaGiaoGiaCong = 1 (ep la don chui vao don gia/cong no cua kenh 2)');
kiem(/DaGiaoGiaCongDongGoi=@dg/.test(sBE) && /\$\{coCotDongGoiGC \? ', DaGiaoGiaCongDongGoi=@dg' : ''\}/.test(sBE),
  'cau UPDATE chi them cot moi khi cot that su ton tai');
kiem(/order\.DaGiaoGiaCong = vGiaCong;/.test(sBE) && /order\.DaGiaoGiaCongDongGoi = vDongGoi;/.test(sBE),
  '🔴 dong bo lai CA BA co tren bien `order` ngay sau UPDATE (bai hoc v8.32)');

console.log('\n=== 4. Doc cot — danh sach lenh + chi tiet lenh ===');
kiem(/const coCotDongGoi = await coCotQLSX\(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi'\);/.test(sBE)
  && /\$\{coCotDongGoi \? 'd\.DaGiaoGiaCongDongGoi' : 'CAST\(0 AS BIT\) AS DaGiaoGiaCongDongGoi'\}/.test(sBE),
  'GET /orders: do cot, thieu cot thi tra 0 — danh sach lenh van chay');
kiem(/const coCotGiaCongDongGoi = await coCotQLSX\(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi'\);/.test(sBE)
  && /data: \{ \.\.\.order, coCotGiaCongDongGoi,/.test(sBE),
  '🔴 GET /orders/:maDH tra CO TUONG MINH coCotGiaCongDongGoi — frontend khong phai doan (bai hoc v10.67)');

console.log('\n=== 5. frontend — form cong doan GC ===');
kiem(/const coODongGoi = !!detail\.coCotGiaCongDongGoi;/.test(sFE),
  'form doc co tuong minh tu may chu, khong doan bang === undefined');
kiem(/name="gcDongGoi"/.test(sFE) && /Giao gia công đóng gói/.test(sFE),
  'co o tick "Giao gia công đóng gói"');
kiem(/migration_v926\.sql/.test(sFE),
  'chua chay migration thi hien dong noi ro phai chay file nao (khong an lang le)');
kiem(!/oDongGoi\.checked\) oGiaCong\.checked = true/.test(sFE)
  && !/!oGiaCong\.checked && oDongGoi\) oDongGoi\.checked = false/.test(sFE),
  '🔴 BA O DOC LAP — khong tu tich cheo, khong tu bo cheo ("2 kenh kia khong dong cham gi")');
kiem(/box\.querySelector\('input\[name="gcGiaCong"\]'\)\.checked \|\| \(oDG_ && oDG_\.checked\)/.test(sFE),
  'bang "Nha gia cong chi tiet" hien cho CA kenh 2 lan kenh 3 (NGC doc dung cac dong nay de nhan hang ve)');
kiem(/payload\.daGiaoGiaCongDongGoi = !!\(oDG && oDG\.checked\);/.test(sFE)
  && !/if \(payload\.daGiaoGiaCongDongGoi\) payload\.daGiaoGiaCong = true;/.test(sFE),
  '🔴 submit gui DUNG trang thai o tick, KHONG suy dien sang hai o kia');

console.log('\n=== 6. frontend — o chon Cong doan + nhan tren danh sach ===');
kiem(/const coGiaCongNgoaiFE = !!detail\.DaGiaoGiaCong \|\| !!detail\.DaGiaoGiaCongDongGoi;/.test(sFE),
  'coGiaCongNgoaiFE gop bang OR — dung y backend');
kiem(/const chiDongGoiFE = !!detail\.DaGiaoGiaCongDongGoi && !detail\.DaGiaoNhaLam && !detail\.DaGiaoGiaCong;/.test(sFE)
  && /!\(chiDongGoiFE && !canOverrideMayHide && \(s\.MaCongDoan === 'QC' \|\| s\.MaCongDoan === 'DG'\)\)/.test(sFE),
  "🔴 an 'QC'/'DG' khoi o chon Cong doan CHI khi don di duy nhat kenh 3 — Y HET dieu kien backend");
kiem(/!\(!coGiaCongNgoaiFE && !canOverrideMayHide && s\.MaCongDoan === 'NGC'\)/.test(sFE),
  "'NGC' hien cho ca don dong goi");
kiem(/if \(o\.DaGiaoGiaCongDongGoi\) phan\.push\('đóng gói'\);/.test(sFE),
  'danh sach lenh ghi them "đóng gói" o noi giu hang');

console.log('\n=== 7. index.html / m.html ===');
const v = (s) => (s.match(/module\.qlsx\.js\?v=([\d.]+)/) || [])[1] || '';
kiem(!!v(sIndex) && v(sIndex) === v(sM), '🔴 module.qlsx.js CUNG ?v= o ca index.html va m.html');
console.log('       index=' + v(sIndex) + '  m=' + v(sM));

console.log('\n===================== KET QUA: ' + dat + ' dat / ' + truot + ' sai =====================');
process.exit(truot ? 1 : 0);
