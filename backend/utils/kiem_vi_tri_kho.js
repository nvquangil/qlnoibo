/* ==================================================================================================
   Bộ kiểm v11.73 — THẺ KHO HÀNG HOÁ: CỘT "VỊ TRÍ TRONG KHO" (dãy / kệ) — TheKhoHangHoa.ViTriKho (migration_v944)

   Nguyen 30/12/2026: *"thẻ kho hàng hóa thêm cột vị trí dãy hàng. tôi sẽ đưa sơ đồ lên để đánh dấu vị trí"*.

   🔴 THỨ BỘ KIỂM NÀY CANH:
     · Dò cột TRƯỚC khi đọc/ghi (§0.1-3): GET /items trả NULL + cờ coViTriKho; POST/PUT bỏ qua + BÁO; route /vitri trả 503 nêu file.
     · Một cột, MỘT chuẩn hoá (chuanViTriKho) cho mọi đường ghi (POST, PUT, bổ sung mã đã có, /vitri) — chạy thật.
     · Route PUT /items/:id/vitri đứng TRƯỚC PUT /items/:id (Express khớp theo thứ tự) và chỉ đụng đúng một cột.
     · PUT /items/:id: ô xoá được (chỉ ghi khi form CÓ gửi) — màn khác gọi PUT mà không gửi viTriKho thì giữ nguyên.
     · Màn Thẻ kho: cột + sửa tại dòng + bộ lọc + ô trong form + colspan; ?v= hai trang; .bat; kiem_cot_migration có dòng v944.

   Chạy:  cd backend && node utils/kiem_vi_tri_kho.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const rK = doc('backend', 'routes', 'khohang.js');
const fK = doc('frontend', 'js', 'module.khohang.js');
const sqlM = doc('database', 'migration_v944.sql');
const kCot = doc('backend', 'utils', 'kiem_cot_migration.js');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let dat = 0, truot = 0;
const ok = (dk, nhan, them) => { if (dk) dat++; else truot++; console.log((dk ? '  OK   ' : '  !!   ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const catHam = (src, ten) => { const m = src.match(new RegExp('(?:^|\\n)(?:async )?function ' + ten + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}')); return m ? m[0].replace(/^\n/, '') : ''; };

console.log('=== 1. migration_v944.sql ===');
ok(sqlM.length > 0, 'có database/migration_v944.sql');
ok(/IF COL_LENGTH\('dbo\.TheKhoHangHoa', 'ViTriKho'\) IS NULL/.test(sqlM) && /ALTER TABLE dbo\.TheKhoHangHoa ADD ViTriKho NVARCHAR\(100\) NULL;/.test(sqlM), 'gác COL_LENGTH rồi ALTER TABLE TheKhoHangHoa ADD ViTriKho NVARCHAR(100) NULL (chạy lại an toàn)');
ok(/-d QLNoiBo -i database\\migration_v944\.sql/.test(sqlM) && !/\/\*/.test(sqlM), 'ghi câu sqlcmd có -d QLNoiBo; chỉ chú thích "--" (§5 v10.82)');
ok(/IF OBJECT_ID\('dbo\.TheKhoHangHoa', 'U'\) IS NULL/.test(sqlM) && /RAISERROR/.test(sqlM), 'nối nhầm CSDL (không có bảng) thì RAISERROR, không ALTER bừa');
ok(/migration_v944 \(v11\.73\)', 'TheKhoHangHoa', 'ViTriKho'/.test(kCot), 'kiem_cot_migration.js có dòng v944 TheKhoHangHoa.ViTriKho (tên bảng chép từ ALTER TABLE)');

console.log('\n=== 2. backend/routes/khohang.js: dò cột, một chuẩn hoá, bốn đường ghi ===');
const hDo = catHam(rK, 'coCotViTriKho'), hChuan = catHam(rK, 'chuanViTriKho');
ok(hDo.length > 100 && /COL_LENGTH\('TheKhoHangHoa','ViTriKho'\)/.test(hDo), 'coCotViTriKho dò COL_LENGTH TheKhoHangHoa.ViTriKho');
ok(/if \(__coViTriKho\) return true;/.test(hDo), '🔴 chỉ cache khi ĐÃ CÓ cột — chạy migration sau pm2 restart vẫn nhận ra (bẫy kiem_cot_migration)');
ok(hChuan.length > 50, 'cắt được chuanViTriKho');
if (hChuan) {
  const ctx = vm.createContext({ String });
  vm.runInContext(hChuan + '\n;__c = chuanViTriKho;', ctx);
  const c = ctx.__c;
  ok(c('  Dãy A  -  Kệ 3 ') === 'Dãy A - Kệ 3' && c('') === null && c(null) === null && c(undefined) === null, 'chuanViTriKho: gọt khoảng trắng thừa (cùng chỗ = cùng chuỗi cho sơ đồ kho), rỗng ⇒ NULL', JSON.stringify([c('  Dãy A  -  Kệ 3 '), c(''), c(null)]));
  ok(c('x'.repeat(150)).length === 100 && c(12) === '12', 'cắt 100 ký tự (khớp NVARCHAR(100)); số ⇒ chuỗi');
}
const hGet = (rK.match(/router\.get\('\/items', requireAuth[\s\S]*?\n\}\);/) || [''])[0];
ok(/const coViTri = await coCotViTriKho\(pool\);/.test(hGet) && /const cotViTri = coViTri \? 'h\.ViTriKho' : 'CAST\(NULL AS NVARCHAR\(100\)\)';/.test(hGet) && /\$\{cotViTri\} AS ViTriKho/.test(hGet) && /coViTriKho: coViTri/.test(hGet),
  'GET /items: cột ViTriKho (NULL khi chưa có cột) + cờ coViTriKho cho màn hình khoá ô');
const hXuat = (rK.match(/router\.get\('\/items\/export'[\s\S]*?\n\}\);/) || [''])[0];
ok(/JOIN TheKhoHangHoa h ON h\.MaHangID = v\.MaHangID/.test(hXuat) && /\$\{cotViTriX\} AS ViTriKho/.test(hXuat) && /header: 'Vị trí kho \(dãy \/ kệ\)', key: 'ViTriKho'/.test(hXuat), 'Xuất Excel: JOIN lấy ViTriKho, thêm cột "Vị trí kho (dãy / kệ)"');
const hPost = (rK.match(/router\.post\('\/items', requireAuth[\s\S]*?\n\}\);/) || [''])[0];
ok(/viTriKho/.test(hPost) && /const coViTri = await coCotViTriKho\(pool\);/.test(hPost) && /\.input\('ViTriKho', sql\.NVarChar, chuanViTriKho\(viTriKho\)\)/.test(hPost)
  && /\$\{coViTri \? ', ViTriKho' : ''\}\)/.test(hPost) && /\$\{coViTri \? ', @ViTriKho' : ''\}\)/.test(hPost), 'POST /items: nhận viTriKho, chỉ chèn cột khi đã có (dò cột trước khi ghi — §0.1-3)');
ok(/Vị trí kho CHƯA lưu được — chạy database\\\\migration_v944\.sql/.test(hPost), 'POST: gửi vị trí mà cột chưa có ⇒ message nói thẳng, không im lặng');
const hBoSung = catHam(rK, 'boSungTheKhoChoMaDaCo');
ok(/const guiViTri = Object\.prototype\.hasOwnProperty\.call\(b, 'viTriKho'\);/.test(hBoSung) && /const coViTri = guiViTri && await coCotViTriKho\(pool\);/.test(hBoSung)
  && /\.input\('ViTriKho', sql\.NVarChar, guiViTri \? chuanViTriKho\(b\.viTriKho\) : null\)/.test(hBoSung) && /\$\{coViTri \? ', ViTriKho = @ViTriKho' : ''\}/.test(hBoSung),
  'bổ sung thẻ kho cho mã đã có: ghi ViTriKho chỉ khi form CÓ gửi và cột có (xoá được như TenHoaDon)');
const iVitri = rK.indexOf("router.put('/items/:id/vitri'"), iPutId = rK.indexOf("router.put('/items/:id', requireAuth");
ok(iVitri > 0 && iPutId > 0 && iVitri < iPutId, '🔴 route PUT /items/:id/vitri khai TRƯỚC PUT /items/:id (Express khớp theo thứ tự — bài học /congkhai, /mavach)');
const hVitri = (rK.match(/router\.put\('\/items\/:id\/vitri'[\s\S]*?\n\}\);/) || [''])[0];
ok(/requirePermission\('KHOHANG', 'edit'\), requireChucNang\('KHOHANG', 'items'\)/.test(hVitri) && /requireAuth/.test(hVitri), '/vitri có requireAuth + quyền sửa KHOHANG/items (mọi route mới phải requireAuth — sau khi bỏ Cloudflare OTP)');
ok(/if \(!await coCotViTriKho\(pool\)\) return res\.status\(503\)\.json/.test(hVitri) && /migration_v944\.sql/.test(hVitri), '/vitri: chưa có cột ⇒ 503 nêu đúng file migration + câu lệnh');
ok(/const viTri = chuanViTriKho\(\(req\.body \|\| \{\}\)\.viTriKho\);/.test(hVitri) && /UPDATE TheKhoHangHoa SET ViTriKho = @v WHERE MaHangID = @id/.test(hVitri) && /data: \{ MaHangID: id, ViTriKho: viTri \}/.test(hVitri),
  '/vitri: chuẩn hoá chung, UPDATE đúng MỘT cột, trả giá trị đã lưu để màn hình vẽ lại dòng');
const hPut = (rK.match(/router\.put\('\/items\/:id', requireAuth[\s\S]*?\n\}\);/) || [''])[0];
ok(/const guiViTri = Object\.prototype\.hasOwnProperty\.call\(req\.body, 'viTriKho'\);/.test(hPut) && /const coViTri = guiViTri && await coCotViTriKho\(pool\);/.test(hPut)
  && /\.input\('ViTriKho', sql\.NVarChar, guiViTri \? chuanViTriKho\(viTriKho\) : null\)/.test(hPut) && /\$\{coViTri \? ', ViTriKho=@ViTriKho' : ''\}/.test(hPut),
  '🔴 PUT /items/:id: chỉ ghi khi form CÓ gửi viTriKho (màn khác gọi PUT không gửi ⇒ giữ nguyên), xoá được khi gửi rỗng');
ok(/if \(guiViTri && chuanViTriKho\(viTriKho\) && !coViTri\) return res\.json\(\{ success: true, message: 'Đã lưu thẻ kho\. Vị trí kho CHƯA lưu được/.test(hPut), 'PUT: gửi vị trí mà cột chưa có ⇒ message nói thẳng');
ok((rK.match(/chuanViTriKho\(/g) || []).length >= 5, 'chuanViTriKho dùng ở MỌI đường ghi (POST, bổ sung, /vitri, PUT) — một luật một chỗ (§0.2)', String((rK.match(/chuanViTriKho\(/g) || []).length));

console.log('\n=== 3. frontend/js/module.khohang.js: cột + sửa tại dòng + lọc + form ===');
ok(/let coCotViTriKho = null, dsViTriKhoDaDung = \[\];/.test(fK), 'cờ coCotViTriKho (null = chưa hỏi, false = chưa có cột, true = có) + danh sách vị trí đã dùng');
const hRender = (fK.match(/  async function renderItems\(perm\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(hRender.length > 5000, 'cắt được renderItems', String(hRender.length));
ok(/coCotViTriKho = res\.data\.coViTriKho === undefined \? null : !!res\.data\.coViTriKho;/.test(hRender) && /dsViTriKhoDaDung = dsViTri;/.test(hRender), 'renderItems đọc cờ + danh sách vị trí từ /items');
ok(/<th style="width:120px;">Vị trí kho<div style="font-weight:400;font-size:11px;">\(dãy \/ kệ\)<\/div><\/th><th>Tổng nhập/.test(hRender), 'cột "Vị trí kho (dãy / kệ)" ngay sau Danh mục');
ok(/<td class="kh-vitri" data-id="\$\{r\.MaHangID\}" data-mahang="\$\{escapeHtml\(r\.MaHang\)\}" data-vitri="\$\{escapeHtml\(r\.ViTriKho \|\| ''\)\}">\$\{oViTriHtml\(r\.ViTriKho\)\}<\/td>/.test(hRender), 'ô vị trí mỗi dòng (data-vitri để lọc / sửa tại chỗ)');
ok(/data-vitri="\$\{escapeHtml\(r\.ViTriKho \|\| ''\)\}" data-search=/.test(hRender) && /\(r\.MaBarcode \|\| ''\) \+ ' ' \+ \(r\.ViTriKho \|\| ''\) \+ ' ' \+ chuoiLenh/.test(hRender), 'dòng có data-vitri; ô tìm khớp cả vị trí (gõ "Kệ 3" là ra)');
ok(/<select id="khViTri"><option value="">-- Vị trí kho --<\/option>/.test(hRender) && /<datalist id="dlViTriKho">/.test(hRender), 'bộ lọc Vị trí kho + datalist gợi ý ở toolbar');
ok(/const vt = body\.querySelector\('#khViTri'\) \? body\.querySelector\('#khViTri'\)\.value : '';/.test(hRender) && /\(!vt \|\| tr\.dataset\.vitri === vt\)/.test(hRender) && /\['#khSearch', '#khLoai', '#khDanhMuc', '#khViTri'\]/.test(hRender), 'applyKhFilter lọc theo vị trí, gắn sự kiện change');
ok(/function moSuaViTri\(td\)/.test(hRender) && /apiPut\('\/api\/khohang\/items\/' \+ td\.dataset\.id \+ '\/vitri', \{ viTriKho: inp\.value \}\)/.test(hRender) && /body\.querySelectorAll\('td\.kh-vitri'\)\.forEach\(noiNutViTri\);/.test(hRender),
  'sửa tại dòng: ✎ → ô nhập (datalist) → PUT /items/:id/vitri — không vẽ lại cả bảng');
ok(/coCotViTriKho === false \? '— chưa có cột —' : '— chưa có —'/.test(hRender) && /perm\.canEdit && coCotViTriKho !== false \? ' <button type="button" class="btn small secondary act-vitri"/.test(hRender), 'chưa có cột ⇒ ghi "— chưa có cột —", không có nút ✎ (khoá chức năng + nói rõ — §0.1-3)');
ok(/colspan="\$\{perm\.canEdit \? 19 : 18\}"/.test(hRender) && !/colspan="\$\{perm\.canEdit \? 18 : 17\}"/.test(hRender), 'colspan dòng "Chưa có thẻ kho nào" 18/17 → 19/18 (+1 cột — §5)');
const hForm = (fK.match(/  async function openItemForm\(row, perm, colors, tuPhieuNhap\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(hForm.length > 3000, 'cắt được openItemForm', String(hForm.length));
ok(/<input name="viTriKho" list="dlViTriKhoForm" maxlength="100"/.test(hForm) && /\$\{coCotViTriKho === false \? 'readonly style="background:#f5f6f8;"' : ''\}/.test(hForm) && /migration_v944\.sql/.test(hForm),
  'form Sửa/Tạo thẻ kho: ô "Vị trí trong kho (dãy / kệ)" có gợi ý; chưa có cột ⇒ readonly + nói chạy migration_v944');
ok(/viTriKho: fd\.get\('viTriKho'\) \|\| '',/.test(hForm) && /if \(isEdit\) kq = await apiPut\('\/api\/khohang\/items\/' \+ row\.MaHangID, body\);/.test(hForm), 'submit gửi viTriKho cả khi rỗng (xoá được); PUT giữ kq để hiện message của máy chủ');

console.log('\n=== 4. ?v= hai trang + .bat ===');
for (const f of ['module.khohang.js']) {
  const a = (idx.match(new RegExp('/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1], b = (mob.match(new RegExp('/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1];
  ok(a === '11.73' && b === '11.73', f + ' ?v=11.73 ở cả index.html và m.html', a + ' / ' + b);
}
for (const f of ['database\\migration_v944.sql', 'backend\\routes\\khohang.js', 'backend\\utils\\kiem_cot_migration.js', 'backend\\utils\\kiem_vi_tri_kho.js', 'frontend\\js\\module.khohang.js', 'frontend\\index.html', 'frontend\\m.html', 'docs\\TRIEN_KHAI_v936_v940.md']) {
  ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat có ' + f);
}

console.log('\n================================================================');
console.log('KET QUA: ' + dat + ' dat / ' + truot + ' truot');
process.exit(truot ? 1 : 0);
