/* ================================================================================================
   kiem_cat_o_nha.js  (v10.85)  —  LENH CO "CAT O NHA" HAY KHONG

   Nguyen 11/12/2026: *"phai co 2 lua chon cat o nha hay khong. neu cat o nha van lay so cat.
   khong cat o nha thi lay mau o khai mau tem nhan."*

   Chay:  node backend\utils\kiem_cat_o_nha.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const G = path.join(__dirname, '..');
const doc = (p) => fs.readFileSync(path.join(G, p), 'utf8');

/* CLAUDE.md §2: doc HET file o DAU, khong khai const giua file (TDZ lam bo kiem sap giua chung). */
const sQlsx = doc('routes/qlsx.js');
const sFe = doc('../frontend/js/module.qlsx.js');
const sIndex = doc('../frontend/index.html');
const sM = doc('../frontend/m.html');
const sMig = doc('../database/migration_v929.sql');

let dat = 0, truot = 0;
const OK = (m) => { dat++; console.log('  OK   ' + m); };
const NO = (m) => { truot++; console.log('  SAI  ' + m); };
const kiem = (dk, m, them) => (dk ? OK(m) : NO(m + (them ? '  -> ' + them : '')));

console.log('=== 1. migration_v929 ===');
kiem(/ALTER TABLE dbo\.DonHangSanXuat\s+ADD CatONha BIT NOT NULL/.test(sMig)
  && /DEFAULT 1/.test(sMig),
  '🔴 CatONha BIT NOT NULL DEFAULT 1 — mac dinh CAT O NHA = hanh vi cu cho moi lenh dang co');
kiem(/IF COL_LENGTH\('dbo\.DonHangSanXuat', 'CatONha'\) IS NULL/.test(sMig),
  'gac COL_LENGTH — chay lai an toan');
kiem(/OBJECT_ID\('dbo\.DonHangAnhMau', 'U'\) IS NULL/.test(sMig),
  'doi bang DonHangAnhMau phai co truoc (nguon mau cua lenh khong cat o nha)');
kiem(/-d QLNoiBo/.test(sMig), 'ghi ro -d QLNoiBo');
kiem(!/UPDATE dbo\.DonHangSanXuat SET CatONha/i.test(sMig),
  '🔴 KHONG backfill — ke ca lenh "giao gia cong dong goi" (van co lenh cat o nha)');
kiem(!/CREATE TABLE/i.test(sMig), 'KHONG de bang moi');

console.log('\n=== 2. Backend: doc / ghi co ===');
kiem(/async function lenhCatONha\(pool, donHangId\)/.test(sQlsx)
  && /if \(!\(await coCotQLSX\(pool, 'DonHangSanXuat', 'CatONha'\)\)\) return true;/.test(sQlsx),
  '🔴 chua chay migration ⇒ coi nhu CAT O NHA (hanh vi cu), KHONG khoa chuc nang');
kiem(/return r \? Number\(r\.CatONha\) !== 0 : true;/.test(sQlsx),
  'khong tim thay lenh cung tra true — khong bao gio tu dong chuyen sang nguon mau khac');
kiem(/async function ghiCatONha\(pool, donHangId, catONha\)/.test(sQlsx)
  && /if \(catONha === undefined\) return undefined;/.test(sQlsx),
  '🔴 client CU khong gui ⇒ KHONG dung cot (tab mo tu truoc khong xoa khai bao cua ai)');
kiem(/UPDATE DonHangSanXuat SET CatONha = @v WHERE DonHangID = @id/.test(sQlsx),
  'ghi bang cau UPDATE RIENG — chua chay migration thi chi mat o do, LENH VAN RA DUOC');
/* 🔴 v10.86 (Nguyen 11/12/2026 chot cuoi): khai o cong doan **Ky thuat**. MOT cho hoi = MOT cho ghi. */
kiem((sQlsx.match(/await ghiCatONha\(pool, /g) || []).length === 1,
  '🔴 CHI MOT cho ghi co — khong con ghi o POST/PUT /orders (hai cho ghi la hai cho quen)');
kiem(/await ghiCatONha\(pool, order\.DonHangID, req\.body\.catONha\);/.test(sQlsx)
  && sQlsx.indexOf('await ghiCatONha(pool, order.DonHangID, req.body.catONha);')
     < sQlsx.indexOf("stage.MaCongDoan === 'GC' && (daGiaoNhaLam !== undefined"),
  '🔴 ghi co NGOAI moi nhanh cong doan — khong nhet vao nhanh KT/GC rieng');
kiem(/if \(Number\(req\.body\.catONha\) === 0\) order\.CatONha = 0;/.test(sQlsx),
  '🔴 lam TUOI `order` sau khi ghi — `order` doc tu dau route, khong lam tuoi thi tinhNextStage() '
  + 'chay theo luong CU them mot buoc (lenh ket o Cat thay vi sang Kho nhap)');
kiem(!/coCotCatONha: await coCotQLSX/.test(sQlsx),
  'da bo coCotCatONha khoi /danhmuc — form doc tu detail, khong de hai nguon tra loi mot cau');

console.log('\n=== 3b. v10.86 — Ky thuat nhay THANG sang Kho nhap ===');
kiem(/const CONG_DOAN_LAM_TAI_XUONG = \['CAT', 'NGC', 'MAY', 'QC', 'DG', 'GIT', 'NIT'\];/.test(sQlsx),
  '🔴 danh sach cong doan bi bo qua la MOT HANG CO TEN — khong rai dieu kien trong vong lap');
/* 🔴 Nguyen 11/12/2026: *"giao gia cong chon nha gia cong NHU CU, khi do tu giao gia cong den kho
   nhap luon"* ⇒ 'GC' PHAI di qua. Bo no la mat cho khai nha gia cong ⇒ mat cong no gia cong. */
kiem(!/CONG_DOAN_LAM_TAI_XUONG = \[[^\]]*'GC'[^\]]*\]/.test(sQlsx),
  "🔴 'GC' (Giao gia cong) KHONG duoc bo qua — do la noi chon nha gia cong");
kiem(!/CONG_DOAN_LAM_TAI_XUONG = \[[^\]]*'KN'[^\]]*\]/.test(sQlsx)
  && !/CONG_DOAN_LAM_TAI_XUONG = \[[^\]]*'KT'[^\]]*\]/.test(sQlsx),
  "🔴 'KN' (dich den) va 'KT' (noi khai) KHONG nam trong danh sach bo qua");
kiem(/if \(order && Number\(order\.CatONha\) === 0 && CONG_DOAN_LAM_TAI_XUONG\.indexOf\(ma\) !== -1\) \{ nextIndex\+\+; continue; \}/.test(sQlsx),
  'tinhNextStage bo qua dung nhom do khi CatONha = 0');
kiem(sQlsx.indexOf('const CONG_DOAN_LAM_TAI_XUONG') < sQlsx.indexOf('function tinhNextStage'),
  'hang khai TRUOC tinhNextStage (const khong hoist — TDZ)');

console.log('\n=== 3. Backend: cho RE nguon mau — DUY NHAT mot cho ===');
kiem(/const catONha = await lenhCatONha\(pool, order\.DonHangID\);/.test(sQlsx)
  && /if \(!catONha\) catMauList = await mauKhaiTayChoTienDo\(pool, order\.DonHangID\);/.test(sQlsx),
  '🔴 CHI MOT cho re: catMauList cua lenh khong cat o nha doi sang mau khai tay');
kiem((sQlsx.match(/await mauKhaiTayChoTienDo\(pool, /g) || []).length === 1,
  '🔴 mauKhaiTayChoTienDo goi DUNG MOT lan — nhieu cho goi la nhieu luat');
kiem(/async function mauKhaiTayChoTienDo\(pool, donHangId\)/.test(sQlsx)
  && /anhMauLenh\.anhMauCuaLenh\(pool, donHangId\)/.test(sQlsx),
  '🔴 dung LAI anhMauCuaLenh (DonHangAnhMau) — khong viet cau SQL thu hai (CLAUDE.md §0.2)');
kiem(/TuKhaiTay: 1/.test(sQlsx) && /TongSoLop: 0, HeSoCat: null/.test(sQlsx),
  'nan ve dung hinh dang getCatMauList, moi so do-tu-so-cat = 0/null');
/* 🔴 PHEP KIEM CHONG HOI QUY — day la cho de chet nhat cua ban nay. */
kiem(/if \(!\(await lenhCatONha\(pool, donHangId\)\)\) return \[\];/.test(sQlsx),
  '🔴 lenh khong cat o nha ⇒ KHONG CO TRAN: chan TRUOC getCatMauList trong chanVuotSoCat. '
  + 'Bo dong nay la tran = 0 ⇒ chan sach moi dong ⇒ khong nhap kho duoc gi');
const iTran = sQlsx.indexOf('if (!(await lenhCatONha(pool, donHangId))) return [];');
const iCatList = sQlsx.indexOf('const catMauList = await getCatMauList(pool, donHangId, catStageId);');
kiem(iTran > 0 && iCatList > 0 && iTran < iCatList,
  'dong chan nam TRUOC cau getCatMauList cua chanVuotSoCat');

console.log('\n=== 4. Backend: noi ro trang thai cho man hinh ===');
kiem(/coCotCatONha, CatONha: catONha \? 1 : 0, nguonMauTienDo: catONha \? 'cat' : 'khaitay'/.test(sQlsx),
  '🔴 tra ca 3: co cot chua, lenh co cat o nha khong, mau dang lay tu dau');
kiem(/coCotCatONha: await coCotQLSX\(pool, 'DonHangSanXuat', 'CatONha'\)/.test(sQlsx),
  'form Ra lenh SX biet duoc may chu da chay migration chua (qua /danhmuc, khong de route moi)');

console.log('\n=== 5. Man hinh: o khai + doc o ===');
kiem(/function oCatONhaHtml\(id, catONha, coCot\)/.test(sFe)
  && /const o1 = catONha === undefined \|\| catONha === null \? true : Number\(catONha\) !== 0;/.test(sFe),
  '🔴 mac dinh "Cat o nha" khi chua biet — khong bao gio mac dinh sang nhanh giao gia cong');
kiem(/const khoa = coCot === false;/.test(sFe) && /migration_v929\.sql/.test(sFe),
  'chua chay migration ⇒ o bi khoa + noi ro ten file, KHONG giau o di');
kiem(/function docCatONha\(root, id\)/.test(sFe)
  && /if \(!chon \|\| chon\.disabled\) return undefined;/.test(sFe),
  '🔴 bi khoa / man hinh khong hoi ⇒ tra undefined = KHONG gui len (JSON.stringify bo key undefined)');
/* 🔴 v10.86 — 2 O TICH NAM O GHI TIEN DO › cong doan **KY THUAT**. */
kiem(/oCatONhaHtml\('inpCatONhaKT', detail\.CatONha, detail\.coCotCatONha\)/.test(sFe),
  '🔴 2 o tich nam o cong doan Ky thuat');
kiem((sFe.match(/oCatONhaHtml\(/g) || []).length === 2,
  '🔴 o chi duoc VE o DUNG MOT noi (1 dinh nghia + 1 cho goi)');
/* 🔴 v10.87 (Nguyen 12/12/2026: *"khong hien ra nha gia cong de chon"*): o chon nha HIEN LUON o Ky
   thuat khi chon "Giao gia cong". KHONG phai cho khai thu hai — cung component, cung bang. */
kiem(/function renderKtNhaGiaCongTronGoi\(\)/.test(sFe)
  && /if \(docCatONha\(box, 'inpCatONhaKT'\) !== 0\) \{ area\.innerHTML = ''; return; \}/.test(sFe)
  && /renderNhaGiaCongChiTietBox\(box\.querySelector\('#ktNhaGiaCongChiTietArea'\)\)/.test(sFe),
  '🔴 chon "Giao gia cong" la hien o chon NHA GIA CONG ngay tai Ky thuat');
kiem((sFe.match(/renderNhaGiaCongChiTietBox\(/g) || []).length === 3,
  '🔴 CUNG MOT component cho ca Ky thuat lan Giao gia cong (1 dinh nghia + 2 cho goi) — '
  + 'khong co ban chep tay thu hai');
kiem(/box\.querySelectorAll\('input\[name="inpCatONhaKT"\]'\)\.forEach\(r => r\.addEventListener\('change', renderKtNhaGiaCongTronGoi\)\);/.test(sFe),
  'doi lua chon la o chon nha hien/an ngay, khong phai dong form mo lai');
/* 🔴 CHU PHAI KHOP VOI MAN HINH — chinh cho da sai o v10.86: chu hua "chon ngay duoi day" ma o thi
   da bi go ra. Kiem ca hai dau cua loi hua. */
kiem(/Chọn nhà gia công ở ô ngay dưới\./.test(sFe) && /ktNhaGiaCongTronGoiArea/.test(sFe),
  '🔴 dong huong dan hua co o chon nha THI PHAI co khoi do that');
kiem(!/Chọn nhà gia công ngay dưới đây/.test(sFe),
  '🔴 PHEP KIEM NGUOC: bo cau cu hua sai (v10.86 go o nhung quen sua chu)');
kiem(/payload\.catONha = docCatONha\(modal, 'inpCatONhaKT'\);/.test(sFe)
  && (sFe.match(/payload\.catONha = /g) || []).length === 1,
  '🔴 CHI form Ky thuat gui catONha');
/* 🔴 PHEP KIEM NGUOC — ba lan doi cho, khoa lai de khong ai "khoi phuc" nham. */
kiem(!/inpCatONhaEdit/.test(sFe) && !/oCatONhaHtml\('inpCatONha',/.test(sFe),
  '🔴 da BIEN MAT khoi form Ra lenh / Sua lenh (v10.85, da go)');
kiem(!/inpCatONhaGC/.test(sFe) && !/renderGcCatONhaArea/.test(sFe) && !/gcCatONhaArea/.test(sFe),
  '🔴 da BIEN MAT khoi cong doan Giao gia cong (v10.85a/b, da go)');

console.log('\n=== 6. Man hinh: Ghi tien do noi ro khong co moc ===');
kiem(/const mauTuKhaiTay = String\(detail\.nguonMauTienDo \|\| ''\) === 'khaitay';/.test(sFe),
  'man hinh doc co tu may chu, KHONG tu doan bang catMauList.length');
kiem(/const oMocHtml = \(v\) => mauTuKhaiTay \? '<span style="color:#8a8a8a;" title="Lệnh không cắt ở nhà/.test(sFe),
  '🔴 moc hien "—" chu KHONG hien so 0 (so 0 doc nhu "da do va bang 0")');
kiem((sFe.match(/\$\{oMocHtml\(/g) || []).length === 2,
  'ca hai o moc cua Kho nhap ("SL tong tu Cat" + "Con lai") dung chung oMocHtml');
kiem(/Lệnh này khai là <b>không cắt ở nhà<\/b> nên không có sổ cắt/.test(sFe),
  'co bang canh bao vang noi ro nguon mau o man Kho nhap');
kiem(/chưa khai màu nào<\/b>\. Mở màn Tem nhãn của lệnh này/.test(sFe),
  'luoi rong vi chua khai mau ⇒ chi dung cho di khai, khong de nguoi dung treo');

console.log('\n=== 6b. v10.86a — tien gia cong tinh theo SL NHAP KHO ===');
const sLuong = doc('utils/luongGiaCongInThe.js');
const sKN = doc('utils/khoNhapHieuLuc.js');
const sCongNo = doc('routes/congno.js');
/* 🔴 §0.2 — luat "dot nhap kho nao duoc tinh" phai o MOT noi. */
kiem(/const cteKN = khoNhapHieuLuc\.cteHieuLuc\(coCongDon\);/.test(sQlsx),
  '🔴 slKhoNhapTheoDon() dung CTE tu util — khong con ban chep tay trong qlsx.js');
kiem(!/knTd AS \(/.test(sQlsx), '🔴 PHEP KIEM NGUOC: cau CTE da BIEN MAT khoi qlsx.js');
kiem(/knTd AS \(/.test(sKN) && /knMax AS \(/.test(sKN) && /CongDonKN/.test(sKN),
  'util giu CA HAI nhanh (da/chua chay migration_v692)');
kiem(/SUM\(ISNULL\(m\.SoLuongLuyKe, 0\)\) AS SLNhapKho/.test(sKN)
  && /MAX\(t\.NgayGhiNhan\)\s+AS NgayNhapCuoi/.test(sKN),
  'CTE_TONG: tong CAI + ngay nhap kho CUOI');
kiem(/LEFT JOIN TienDoChiTietMau m ON m\.TienDoID = k\.TienDoID/.test(sKN),
  '🔴 LEFT JOIN — dot nhap kho khong co dong mau van cho ra NgayNhapCuoi (khong lam lenh bien mat)');
/* Cach chia Nguyen chot "1a". */
kiem(/CASE WHEN tgc\.SoDong = 1 THEN ISNULL\(knTong\.SLNhapKho, 0\)/.test(sLuong)
  && /WHEN ISNULL\(tgc\.TongSLGiao, 0\) > 0/.test(sLuong)
  && /\* ISNULL\(ct\.SoLuong, 0\) \/ tgc\.TongSLGiao, 2\)/.test(sLuong),
  '🔴 1a: MOT dong -> tron SL nhap kho; NHIEU dong -> chia theo ty le SL giao');
kiem(/ELSE 0 END/.test(sLuong),
  '🔴 nhieu dong ma tong SL giao = 0 -> tra 0 (thieu tien va thay ngay), KHONG chia bua');
/* Moc ky Nguyen chot "2e". */
kiem(/THEN knTong\.NgayNhapCuoi ELSE qc\.NgayQC END/.test(sLuong),
  '🔴 2e: ky lay ngay nhap kho CUOI CUNG (khong rai theo tung dot)');
kiem(/function dieuKienKy\(bieuThucNgay, ky\)/.test(sLuong)
  && /const ng = bieuThucNgay \|\| 'qc\.NgayQC';/.test(sLuong),
  '🔴 dieuKienKy THAT SU dung tham so dau (truoc day bi bo qua, hardcode qc.NgayQC)');
kiem(/dieuKienKy\(null, ky\)/.test(sLuong),
  'nhanh IN THEU van truyen null -> van loc theo qc.NgayQC, KHONG doi');
/* Cong gac — cho de chet nhat. */
kiem(/\$\{dungNhanhMoi \? OUTER_APPLY_NGAY_QC\('ct'\) : APPLY_NGAY_QC\('ct'\)\}/.test(sLuong),
  '🔴 doi sang OUTER APPLY khi bat nhanh moi — CROSS APPLY + HAVING loai sach lenh chua QC');
kiem(/\$\{laTronGoi\} = 0 AND qc\.NgayQC IS NOT NULL AND ISNULL\(ct\.SoLuongNhan, 0\) > 0/.test(sLuong),
  '🔴 lenh CAT O NHA: cong gac y HET cap CROSS APPLY + WHERE cu (khong doi hanh vi)');
kiem(/const dungNhanhMoi = coCatONha && !!knStage;/.test(sLuong),
  '🔴 thieu cot CatONha HOAC thieu cong doan KN -> TAT nhanh moi, cau tro ve y nhu cu');
/* Lam tron CHI o nhanh moi. */
kiem(/ELSE ISNULL\(ct\.SoLuongNhan,0\) \* ISNULL\(ISNULL\(dhg\.DonGia, hm\.DonGiaMacDinh\),0\) END/.test(sLuong),
  '🔴 nhanh CU giu NGUYEN bieu thuc tien, KHONG boc ROUND (bai hoc "lam tron nghin ro vao phieu luong")');
kiem(/LaGiaoTronGoi/.test(sLuong) && /Number\(r\.LaGiaoTronGoi\) === 1 \? 'SL nhập kho' : 'SL nhận'/.test(sCongNo),
  'so cong no ghi dung ten con so (SL nhap kho vs SL nhan)');

console.log('\n=== 7. Bump ?v= ===');
const v = (sIndex.match(/module\.qlsx\.js\?v=([\d.]+)/) || [])[1];
const vM = (sM.match(/module\.qlsx\.js\?v=([\d.]+)/) || [])[1];
kiem(!!v && v === vM, '🔴 module.qlsx.js CUNG ?v= o ca index.html va m.html', v + ' / ' + vM);
kiem(v && parseFloat(v) >= 10.87, 'index.html: module.qlsx.js?v= >= 10.87', String(v));

console.log('\n================================================================');
console.log(`KET QUA: ${dat} dat / ${truot} truot`);
process.exit(truot ? 1 : 0);
