/* ==================================================================================================
   Bộ kiểm v11.73 → v11.74 — VỊ TRÍ TRONG KHO (dãy / kệ) + ĐỐI CHIẾU SL KHO NHẬP THEO MÀU TRÊN PHIẾU NHẬP

   Nguyen 30/12/2026: *"thẻ kho hàng hóa thêm cột vị trí dãy hàng. tôi sẽ đưa sơ đồ lên để đánh dấu vị trí"* (v11.73);
   *"vị trí theo mã hàng, vị trí nhập khi công đoạn kho nhập ở ghi tiến độ nhập vào"* và *"phiếu nhập thêm cột sl kho
   nhập ở từng mầu, lấy số liệu từ công đoạn kho nhập để đối chiếu"* (v11.74).

   🔴 THỨ BỘ KIỂM NÀY CANH:
     · MỘT luật ở utils/viTriKho.js (dò cột — chỉ cache khi ĐÃ có, chuẩn hoá, "thẻ kho của lệnh", ghi từ Kho nhập, chép
       từ lệnh sang thẻ kho). khohang.js / qlsx.js / nhapkho.js / anhMauLenh.js chỉ GỌI, không có bản riêng (§0.2); require có gác (§0.1-4).
     · Dò cột TRƯỚC khi đọc/ghi: GET trả NULL + cờ; POST/PUT bỏ qua + BÁO; /vitri 503 nêu file; Kho nhập trả thieuCot.
     · Route PUT /items/:id/vitri đứng TRƯỚC PUT /items/:id; PUT /items/:id chỉ ghi khi form CÓ gửi.
     · SL kho nhập theo màu trên phiếu = CÙNG getStageActualQtyByColor của form Ghi tiến độ (export qua qlsx.js), phiếu khác
       quy CÁI bằng CÙNG QUY_VE_CAI (slNhapKhoChungTu) — không chép CTE / công thức.
     · Màn hình: Thẻ kho (cột + sửa tại dòng + lọc + form), Ghi tiến độ KN (ô vị trí + payload + thông báo), Phiếu nhập
       (cột đối chiếu ở form + màn xem, không in); ?v= hai trang; .bat; kiem_cot_migration có 2 dòng v944.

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
const rQ = doc('backend', 'routes', 'qlsx.js');
const rN = doc('backend', 'routes', 'nhapkho.js');
const uV = doc('backend', 'utils', 'viTriKho.js');
const uA = doc('backend', 'utils', 'anhMauLenh.js');
const uS = doc('backend', 'utils', 'slNhapKhoChungTu.js');
const fK = doc('frontend', 'js', 'module.khohang.js');
const fQ = doc('frontend', 'js', 'module.qlsx.js');
const fN = doc('frontend', 'js', 'module.nhapkho.js');
const sqlM = doc('database', 'migration_v944.sql');
const kCot = doc('backend', 'utils', 'kiem_cot_migration.js');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let dat = 0, truot = 0;
const ok = (dk, nhan, them) => { if (dk) dat++; else truot++; console.log((dk ? '  OK   ' : '  !!   ') + nhan + (!dk && them ? '  -> ' + them : '')); };
/* Cắt hàm cấp file (đóng bằng "\n}") hoặc cấp module 2 khoảng trắng (đóng bằng "\n  }"). */
const catHam = (src, ten, lui) => { const l = lui || ''; const m = src.match(new RegExp('(?:^|\\n)' + l + '(?:async )?function ' + ten + '\\([^)]*\\) \\{[\\s\\S]*?\\n' + l + '\\}')); return m ? m[0].replace(/^\n/, '') : ''; };

console.log('=== 1. migration_v944.sql: HAI cột ViTriKho (thẻ kho + lệnh) ===');
ok(sqlM.length > 0, 'có database/migration_v944.sql');
ok(/IF COL_LENGTH\('dbo\.TheKhoHangHoa', 'ViTriKho'\) IS NULL/.test(sqlM) && /ALTER TABLE dbo\.TheKhoHangHoa ADD ViTriKho NVARCHAR\(100\) NULL;/.test(sqlM), 'TheKhoHangHoa.ViTriKho: gác COL_LENGTH rồi ALTER (chạy lại an toàn)');
ok(/IF COL_LENGTH\('dbo\.DonHangSanXuat', 'ViTriKho'\) IS NULL/.test(sqlM) && /ALTER TABLE dbo\.DonHangSanXuat ADD ViTriKho NVARCHAR\(100\) NULL;/.test(sqlM), 'v11.74: DonHangSanXuat.ViTriKho (vị trí ghi ở Kho nhập khi mã chưa có thẻ kho) — cùng file, cùng gác');
ok(/-d QLNoiBo -i database\\migration_v944\.sql/.test(sqlM) && !/\/\*/.test(sqlM), 'ghi câu sqlcmd có -d QLNoiBo; chỉ chú thích "--" (§5 v10.82)');
ok(/IF OBJECT_ID\('dbo\.TheKhoHangHoa', 'U'\) IS NULL/.test(sqlM) && /RAISERROR/.test(sqlM), 'nối nhầm CSDL (không có bảng) thì RAISERROR, không ALTER bừa');
ok(/migration_v944 \(v11\.73\)', 'TheKhoHangHoa', 'ViTriKho'/.test(kCot) && /migration_v944 \(v11\.74\)', 'DonHangSanXuat', 'ViTriKho'/.test(kCot), 'kiem_cot_migration.js có 2 dòng v944 (tên bảng chép từ ALTER TABLE)');

console.log('\n=== 2. utils/viTriKho.js — MỘT luật (chạy thật chuanViTriKho) ===');
ok(uV.length > 1500 && /module\.exports = \{ MIGRATION, coCotViTriKho, coCotViTriKhoLenh, chuanViTriKho, timTheKhoCuaLenh, dsViTriKhoDaDung, viTriKhoCuaLenh, ghiViTriKhoNhap, dongBoTuLenh \};/.test(uV), 'util có đủ 9 hàm/hằng export');
ok(/if \(!_coThe\) _coThe = await coCot\(pool, 'TheKhoHangHoa', 'ViTriKho'\); return _coThe;/.test(uV) && /if \(!_coLenh\) _coLenh = await coCot\(pool, 'DonHangSanXuat', 'ViTriKho'\); return _coLenh;/.test(uV), '🔴 dò cột chỉ cache khi ĐÃ CÓ — chạy migration sau pm2 restart vẫn nhận ra (bẫy kiem_cot_migration)');
const hChuan = catHam(uV, 'chuanViTriKho');
ok(hChuan.length > 50, 'cắt được chuanViTriKho');
if (hChuan) {
  const ctx = vm.createContext({ String });
  vm.runInContext(hChuan + '\n;__c = chuanViTriKho;', ctx);
  const c = ctx.__c;
  ok(c('  Dãy A  -  Kệ 3 ') === 'Dãy A - Kệ 3' && c('') === null && c(null) === null && c(undefined) === null, 'chuanViTriKho: gọt khoảng trắng thừa (cùng chỗ = cùng chuỗi cho sơ đồ kho), rỗng ⇒ NULL', JSON.stringify([c('  Dãy A  -  Kệ 3 '), c(''), c(null)]));
  ok(c('x'.repeat(150)).length === 100 && c(12) === '12', 'cắt 100 ký tự (khớp NVARCHAR(100)); số ⇒ chuỗi');
}
const hTim = catHam(uV, 'timTheKhoCuaLenh');
ok(/SELECT MaSanPham FROM DonHangSanXuat WHERE DonHangID = @id/.test(hTim) && /FROM TheKhoHangHoa WHERE MaHang = @m/.test(hTim) && /SELECT TOP 1 \$\{cotThe\} FROM TheKhoHangHoa WHERE DonHangID = @id ORDER BY MaHangID DESC/.test(hTim) && /if \(maSP === undefined\)/.test(hTim),
  'timTheKhoCuaLenh = luật v10.44 (MaHang = MaSanPham, rồi DonHangID = lệnh); nhận maSP đã biết để khỏi hỏi lại');
const hGhi = catHam(uV, 'ghiViTriKhoNhap');
ok(/const viTri = chuanViTriKho\(vao\);/.test(hGhi) && /if \(!viTri\) return kq;/.test(hGhi) && /UPDATE DonHangSanXuat SET ViTriKho = @v WHERE DonHangID = @id/.test(hGhi) && /UPDATE TheKhoHangHoa SET ViTriKho = @v WHERE MaHangID = @h/.test(hGhi)
  && /kq\.thieuCot\.push\('DonHangSanXuat\.ViTriKho'\)/.test(hGhi) && /kq\.thieuCot\.push\('TheKhoHangHoa\.ViTriKho'\)/.test(hGhi), '🔴 ghiViTriKhoNhap: rỗng = không đụng; ghi lệnh + thẻ kho của lệnh; thiếu cột ⇒ thieuCot (không ném lỗi)');
const hDongBo = catHam(uV, 'dongBoTuLenh');
ok(/if \(!the \|\| chuanViTriKho\(the\.ViTriKho\)\) return null;/.test(hDongBo) && /UPDATE TheKhoHangHoa SET ViTriKho = @v WHERE MaHangID = @h/.test(hDongBo), 'dongBoTuLenh: chỉ chép khi thẻ kho CHƯA có vị trí — không ghi đè cái người ta đã khai');
const hCua = catHam(uV, 'viTriKhoCuaLenh');
ok(/hienTai: \(the && coThe \? chuanViTriKho\(the\.ViTriKho\) : null\) \|\| cuaLenh \|\| null/.test(hCua) && /goiY: await dsViTriKhoDaDung\(pool\)/.test(hCua) && /coCot: coThe && coLenh/.test(hCua), 'viTriKhoCuaLenh: thẻ kho > lệnh, kèm gợi ý + cờ cột cho form Kho nhập');

console.log('\n=== 3. backend/routes/khohang.js: chỉ GỌI util, bốn đường ghi (v11.73, §5 v11.74) ===');
ok(/const VK = \(\(\) => \{ try \{ return require\('\.\.\/utils\/viTriKho'\); \} catch \(e\) \{[^}]*return null; \} \}\)\(\);/.test(rK) && /async function coCotViTriKho\(pool\) \{ return VK \? VK\.coCotViTriKho\(pool\) : false; \}/.test(rK) && /function chuanViTriKho\(v\) \{ return VK \? VK\.chuanViTriKho\(v\) : null; \}/.test(rK),
  '🔴 v11.74: khohang.js require util CÓ GÁC và uỷ quyền — không còn bản riêng (§0.2); thiếu file ⇒ tính năng tắt, route không sập (§0.1-4)');
ok(!/let __coViTriKho = false;/.test(rK) && !/COL_LENGTH\('TheKhoHangHoa','ViTriKho'\)/.test(rK), 'khohang.js KHÔNG còn câu dò cột riêng (phép v11.73 lật ngược — §5)');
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

console.log('\n=== 4. backend/routes/qlsx.js: Kho nhập ghi vị trí; export SL kho nhập theo màu ===');
ok(/const viTriKho = \(\(\) => \{ try \{ return require\('\.\.\/utils\/viTriKho'\); \} catch \(e\) \{[^}]*return null; \} \}\)\(\);/.test(rQ), 'qlsx.js require utils/viTriKho CÓ GÁC (thiếu file ⇒ ô vị trí ẩn, route vẫn chạy — §0.1-4)');
const hChiTiet = (rQ.match(/router\.get\('\/orders\/:maDH', requireAuth[\s\S]*?\n\}\);/) || [''])[0];
ok(/viTriKhoLenh = await viTriKho\.viTriKhoCuaLenh\(pool, order\.DonHangID\);/.test(hChiTiet) && /daiSizeList, slTheoMauDai, viTriKho: viTriKhoLenh \} \}\);/.test(hChiTiet), 'GET /orders/:maDH: trả viTriKho { hienTai, theKho, goiY, coCot } cho form Kho nhập (lỗi ⇒ null, màn vẫn chạy)');
const hTienDo = (rQ.match(/router\.post\('\/orders\/:maDH\/tiendo'[\s\S]*?\n\}\);/) || [''])[0];
ok(/viTriKho: viTriKhoVao,/.test(hTienDo) && /if \(stage\.MaCongDoan === 'KN' && viTriKho && viTriKho\.chuanViTriKho\(viTriKhoVao\)\)/.test(hTienDo) && /ketQuaViTri = await viTriKho\.ghiViTriKhoNhap\(pool, order\.DonHangID, viTriKhoVao\);/.test(hTienDo),
  '🔴 POST /tiendo: CHỈ công đoạn KN, vị trí rỗng = không đụng, ghi qua util (một luật)');
const iUpd = hTienDo.indexOf('UPDATE DonHangSanXuat SET CongDoanHienTaiID=@StageID'), iGhi = hTienDo.indexOf('ghiViTriKhoNhap(');
ok(iUpd > 0 && iGhi > iUpd, 'ghi vị trí SAU khi tiến độ + con trỏ lệnh đã lưu — lỗi vị trí không làm hỏng lần ghi tiến độ');
ok(/catch \(e\) \{ console\.error\('\[tiendo KN -> vi tri kho\] ', e\); ketQuaViTri = \{ viTri: viTriKho\.chuanViTriKho\(viTriKhoVao\), loi: e\.message \}; \}/.test(hTienDo) && /data: \{ khoNhap: ketQuaKhoNhap, giaThanhQC, viTri: ketQuaViTri \}/.test(hTienDo),
  'lỗi ghi vị trí ⇒ trả { loi } trong data.viTri, không 400 cả lần ghi; thành công ⇒ data.viTri = { viTri, lenh, theKho, thieuCot }');
ok(/module\.exports\.slKhoNhapTheoMauCuaLenh = async \(pool, donHangId\) => \{\s*\n\s*const st = await getKhoNhapStageId\(pool\);\s*\n\s*return st \? getStageActualQtyByColor\(pool, donHangId, st\) : \{\};\s*\n\};/.test(rQ),
  '🔴 export slKhoNhapTheoMauCuaLenh = CÙNG getStageActualQtyByColor của form Ghi tiến độ (không chép CTE — §0.2)');

console.log('\n=== 5. backend/routes/nhapkho.js + utils/slNhapKhoChungTu.js: đối chiếu theo màu, chép vị trí sang thẻ kho ===');
ok(/const viTriKho = \(\(\) => \{ try \{ return require\('\.\.\/utils\/viTriKho'\); \} catch \(e\) \{[^}]*return null; \} \}\)\(\);/.test(rN), 'nhapkho.js require utils/viTriKho CÓ GÁC');
const hSlKN = catHam(rN, 'slKhoNhapTheoMau');
ok(/return await require\('\.\/qlsx'\)\.slKhoNhapTheoMauCuaLenh\(pool, donHangId\);/.test(hSlKN) && /catch \(e\)/.test(hSlKN) && /return \{\};/.test(hSlKN), 'slKhoNhapTheoMau (nhapkho) gọi qlsx export; lỗi ⇒ {} — phiếu vẫn xem/lưu như cũ');
ok(/const \{ sql \} = require\('\.\.\/db'\);/.test(uS) && /async function slPhieuNhapTheoMauCuaDon\(pool, donHangId, tuyChon\)/.test(uS) && /ISNULL\(SUM\(\$\{QUY_VE_CAI\}\), 0\) AS SLCai/.test(catHam(uS, 'slPhieuNhapTheoMauCuaDon'))
  && /AND \(@p IS NULL OR p\.PhieuNKID <> @p\)/.test(catHam(uS, 'slPhieuNhapTheoMauCuaDon')) && /GROUP BY ct\.MauSacID/.test(catHam(uS, 'slPhieuNhapTheoMauCuaDon')) && /module\.exports = \{ slPhieuNhapTheoDon, slPhieuNhapTheoMauCuaDon, QUY_VE_CAI \};/.test(uS),
  '🔴 slPhieuNhapTheoMauCuaDon: CÙNG QUY_VE_CAI (không chép công thức quy CÁI), trừ được phiếu đang xem, theo màu');
ok(/const \{ slPhieuNhapTheoDon, slPhieuNhapTheoMauCuaDon \} = require\('\.\.\/utils\/slNhapKhoChungTu'\);/.test(rN), 'nhapkho.js nhập hàm mới từ util');
const hDoc = catHam(rN, 'docPhieu');
ok(/if \(h\.DonHangID\)/.test(hDoc) && /const kn = await slKhoNhapTheoMau\(pool, h\.DonHangID\);/.test(hDoc) && /slPhieuNhapTheoMauCuaDon\(pool, h\.DonHangID, \{ truPhieuNKID: h\.PhieuNKID \}\)/.test(hDoc)
  && /r\.SLKhoNhapCai = vai != null && kn\[vai\] != null \? Number\(kn\[vai\]\) : null;/.test(hDoc) && !/r\.SLKhoNhapCai = kn\[r\.MauSacID\]/.test(hDoc) && /r\.SLPhieuKhacCai = /.test(hDoc) && /return \{ h, ct, doiChieu \};/.test(hDoc),
  'docPhieu: phiếu gắn lệnh ⇒ mỗi dòng màu kèm SLKhoNhapCai của MÀU VẢI đã nối (v11.77 — §5 lật v11.74) + SLPhieuKhacCai; trả doiChieu');
ok(/res\.json\(\{ success: true, data: \{ header: h, chiTiet: ct, doiChieu \} \}\);/.test(rN), 'GET /phieu/:id trả doiChieu (form Sửa dùng)');
const hGoiY = (rN.match(/router\.get\('\/donhang\/:id\/goiy'[\s\S]*?\n\}\);/) || [''])[0];
/* v11.76 (§5 lật phép v11.74): goiy đóng gói qua dungDoiChieu (kèm tên màu + tổng), phiếu này = {} vì chưa có phiếu. */
ok(/kq\.doiChieu = await dungDoiChieu\(pool, req\.params\.id, await slKhoNhapTheoMau\(pool, req\.params\.id\), await slPhieuNhapTheoMauCuaDon\(pool, req\.params\.id, \{\}\)\.catch\(\(\) => \(\{\}\)\), \{\}\);/.test(hGoiY) && !/kq\.doiChieu = \{ khoNhap:/.test(hGoiY),
  'GET /donhang/:id/goiy kèm doiChieu qua dungDoiChieu (form Lập mới dùng khi chọn lệnh) — v11.76');
ok((rN.match(/await viTriKho\.dongBoTuLenh\(pool, b\.donHangId\)/g) || []).length === 2 && /gvMsg \+= ` Vị trí kho của \$\{vt\.MaHang\}: \$\{vt\.viTri\} \(lấy từ công đoạn Kho nhập\)\.`/.test(rN) && /gvMsg2 \+= ` Vị trí kho của \$\{vt\.MaHang\}: \$\{vt\.viTri\} \(lấy từ công đoạn Kho nhập\)\.`/.test(rN),
  'POST + PUT /phieu (SanXuat): sau commit, chép vị trí từ lệnh sang thẻ kho chưa có vị trí — báo trong message, lỗi không chặn phiếu');
ok(/const the = await require\('\.\/viTriKho'\)\.timTheKhoCuaLenh\(pool, id, cotThe, maSP\);/.test(uA) && !/SELECT TOP 1 \$\{cotThe\} FROM TheKhoHangHoa WHERE DonHangID = @id ORDER BY MaHangID DESC/.test(uA),
  '🔴 anhMauLenh.goiYTheKhoTuLenh dùng timTheKhoCuaLenh của util — luật "thẻ kho của lệnh" chỉ còn MỘT chỗ (§0.2)');

console.log('\n=== 5b. v11.75: thẻ kho của lệnh có NGUỒN THỨ BA (mã trên phiếu nhập); gắn Mã sản phẩm từ phiếu (một đường ghi) ===');
ok(/SELECT \$\{cotThe\} FROM TheKhoHangHoa WHERE MaHangID = \(/.test(hTim) && /WHERE p\.DonHangID = @id AND p\.TrangThai <> N'Đã hủy' AND ct\.MaHangID IS NOT NULL/.test(hTim) && /ORDER BY p\.NgayNhap DESC, p\.PhieuNKID DESC, ct\.ID\)/.test(hTim),
  '🔴 timTheKhoCuaLenh: MaSanPham → DonHangID → mã trên phiếu nhập gần nhất (ca DH2611145 / BC27CT05D) — goiYTheKhoTuLenh + vị trí kho cùng hưởng');
const iMaSP = hTim.indexOf('WHERE MaHang = @m'), iDonHang = hTim.indexOf('WHERE DonHangID = @id ORDER BY MaHangID DESC'), iPhieu = hTim.indexOf('FROM PhieuNhapKhoHang p');
ok(iMaSP > 0 && iDonHang > iMaSP && iPhieu > iDonHang, 'thứ tự ưu tiên giữ nguyên: MaSanPham trước, DonHangID sau, phiếu nhập cuối');
const uM = doc('backend', 'utils', 'maSanPhamTuPhieu.js'), cli = doc('backend', 'utils', 'dong_bo_ma_sp_tu_phieu_nhap.js');
ok(uM.length > 1500 && /module\.exports = \{ coCotMaSanPham, maTrenPhieuCuaLenh, ganMaSanPhamTuPhieu, moTa \};/.test(uM), 'có utils/maSanPhamTuPhieu.js (4 hàm)');
/* Bỏ chú thích TRƯỚC khi dò phủ định (§2: chú thích hay trích lại chính câu bị cấm — util có ghi "KHÔNG viết câu UPDATE … thứ hai"). */
const boCmt = (s) => String(s).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/mg, '');
ok(/require\('\.\/thongTinSanPham'\)\.ghiThongTinSP\(pool, id, \{ maSanPham: kq\.maMoi \}\)/.test(uM) && !/UPDATE DonHangSanXuat/.test(boCmt(uM)) && !/UPDATE DonHangSanXuat/.test(boCmt(cli)),
  '🔴 MaSanPham chỉ ghi qua ghiThongTinSP (đường ghi duy nhất) — util và CLI không có câu UPDATE thứ hai trong MÃ (§0.2)');
const hGan = catHam(uM, 'ganMaSanPhamTuPhieu');
ok(/kq\.ketLuan = khop \? 'khop' : 'lech';/.test(hGan) && /if \(kq\.dsMa\.length > 1\) \{ kq\.ketLuan = 'nhieu_ma';/.test(hGan) && /kq\.ketLuan = 'gan';\s*\n\s*if \(!o\.ghi\) return kq;/.test(hGan),
  'luật: đã khai khác phiếu ⇒ lech (không đụng); ≥ 2 mã ⇒ nhieu_ma (không đoán); gan chỉ ghi khi tuyChon.ghi');
ok(/p\.TrangThai <> N'Đã hủy' AND p\.LoaiNhap = N'SanXuat'/.test(catHam(uM, 'maTrenPhieuCuaLenh')), 'chỉ xét phiếu TỪ SẢN XUẤT chưa huỷ');
ok(/const maSanPhamTuPhieu = \(\(\) => \{ try \{ return require\('\.\.\/utils\/maSanPhamTuPhieu'\); \} catch \(e\) \{[^}]*return null; \} \}\)\(\);/.test(rN) && (rN.match(/ganMaSanPhamTuPhieu\(pool, b\.donHangId, \{ ghi: true \}\)/g) || []).length === 2,
  'nhapkho.js POST + PUT (SanXuat): sau commit gắn MaSanPham (require có gác, lỗi không chặn phiếu)');
ok(/Đã gắn Mã sản phẩm \$\{g\.maMoi\} cho lệnh \$\{g\.MaDH\} \(tem nhãn dùng mã này\)/.test(rN) && /⚠️ Lệnh \$\{g\.MaDH\} khai Mã sản phẩm \$\{g\.maCu\} nhưng phiếu dùng mã/.test(rN), 'message nói đã gắn / lệch');
const iGanP = rN.indexOf("ganMaSanPhamTuPhieu(pool, b.donHangId, { ghi: true })"), iVtP = rN.indexOf('await viTriKho.dongBoTuLenh(pool, b.donHangId)');
ok(iGanP > 0 && iVtP > iGanP, 'gắn MaSanPham TRƯỚC khi chép vị trí (thẻ kho của lệnh tìm chắc hơn)');
ok(cli.length > 1000 && /process\.argv\.includes\('--ghi'\)/.test(cli) && /--lenh=/.test(cli) && /M\.ganMaSanPhamTuPhieu\(pool, d\.DonHangID, \{ ghi: GHI \}\)/.test(cli) && /process\.exit\(2\)/.test(cli) && /dotenv'\)\.config\(\{ path: path\.join\(__dirname, '\.\.', '\.env'\) \}\)/.test(cli),
  'CLI dong_bo_ma_sp_tu_phieu_nhap.js: xem trước mặc định, --ghi mới ghi, --lenh= lọc, .env theo đường dẫn tuyệt đối, thoát 2 khi script hỏng');
ok(/script này không tạo tiến độ/.test(cli), 'CLI nói rõ KHÔNG tạo công đoạn Kho nhập từ phiếu (không bịa tiến độ)');

console.log('\n=== 6. frontend/js/module.khohang.js: cột + sửa tại dòng + lọc + form (v11.73) ===');
ok(/let coCotViTriKho = null, dsViTriKhoDaDung = \[\];/.test(fK), 'cờ coCotViTriKho (null = chưa hỏi, false = chưa có cột, true = có) + danh sách vị trí đã dùng');
const hRender = (fK.match(/  async function renderItems\(perm\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(hRender.length > 5000, 'cắt được renderItems', String(hRender.length));
ok(/coCotViTriKho = res\.data\.coViTriKho === undefined \? null : !!res\.data\.coViTriKho;/.test(hRender) && /dsViTriKhoDaDung = dsViTri;/.test(hRender), 'renderItems đọc cờ + danh sách vị trí từ /items');
ok(/<th style="width:120px;">Vị trí kho<div style="font-weight:400;font-size:11px;">\(dãy \/ kệ\)<\/div><\/th><th>Tổng nhập/.test(hRender), 'cột "Vị trí kho (dãy / kệ)" ngay sau Danh mục');
ok(/<td class="kh-vitri" data-id="\$\{r\.MaHangID\}" data-mahang="\$\{escapeHtml\(r\.MaHang\)\}" data-vitri="\$\{escapeHtml\(r\.ViTriKho \|\| ''\)\}">\$\{oViTriHtml\(r\.ViTriKho\)\}<\/td>/.test(hRender), 'ô vị trí mỗi dòng (data-vitri để lọc / sửa tại chỗ)');
ok(/data-vitri="\$\{escapeHtml\(r\.ViTriKho \|\| ''\)\}" data-search=/.test(hRender) && /\(r\.MaBarcode \|\| ''\) \+ ' ' \+ \(r\.ViTriKho \|\| ''\) \+ ' ' \+ chuoiLenh/.test(hRender), 'dòng có data-vitri; ô tìm khớp cả vị trí');
ok(/<select id="khViTri"><option value="">-- Vị trí kho --<\/option>/.test(hRender) && /<datalist id="dlViTriKho">/.test(hRender), 'bộ lọc Vị trí kho + datalist gợi ý ở toolbar');
ok(/const vt = body\.querySelector\('#khViTri'\) \? body\.querySelector\('#khViTri'\)\.value : '';/.test(hRender) && /\(!vt \|\| tr\.dataset\.vitri === vt\)/.test(hRender) && /\['#khSearch', '#khLoai', '#khDanhMuc', '#khViTri'\]/.test(hRender), 'applyKhFilter lọc theo vị trí');
ok(/function moSuaViTri\(td\)/.test(hRender) && /apiPut\('\/api\/khohang\/items\/' \+ td\.dataset\.id \+ '\/vitri', \{ viTriKho: inp\.value \}\)/.test(hRender) && /body\.querySelectorAll\('td\.kh-vitri'\)\.forEach\(noiNutViTri\);/.test(hRender), 'sửa tại dòng: ✎ → ô nhập (datalist) → PUT /items/:id/vitri');
ok(/coCotViTriKho === false \? '— chưa có cột —' : '— chưa có —'/.test(hRender) && /perm\.canEdit && coCotViTriKho !== false \? ' <button type="button" class="btn small secondary act-vitri"/.test(hRender), 'chưa có cột ⇒ "— chưa có cột —", không có ✎');
ok(/colspan="\$\{perm\.canEdit \? 19 : 18\}"/.test(hRender) && !/colspan="\$\{perm\.canEdit \? 18 : 17\}"/.test(hRender), 'colspan dòng trống 19/18');
const hForm = (fK.match(/  async function openItemForm\(row, perm, colors, tuPhieuNhap\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(/<input name="viTriKho" list="dlViTriKhoForm" maxlength="100"/.test(hForm) && /\$\{coCotViTriKho === false \? 'readonly style="background:#f5f6f8;"' : ''\}/.test(hForm) && /migration_v944\.sql/.test(hForm), 'form thẻ kho: ô "Vị trí trong kho" có gợi ý; chưa có cột ⇒ readonly + nhắc migration');
ok(/viTriKho: fd\.get\('viTriKho'\) \|\| '',/.test(hForm) && /if \(isEdit\) kq = await apiPut\('\/api\/khohang\/items\/' \+ row\.MaHangID, body\);/.test(hForm), 'submit gửi viTriKho cả khi rỗng; PUT giữ kq để hiện message');

console.log('\n=== 7. frontend/js/module.qlsx.js: form Ghi tiến độ — công đoạn Kho nhập có ô Vị trí ===');
ok(/const vtKho = detail\.viTriKho \|\| null;/.test(fQ), 'KN: đọc detail.viTriKho (null = máy chủ cũ ⇒ không vẽ ô, form chạy như cũ)');
ok(/<input type="text" id="knViTriKho" list="knDlViTriKho" maxlength="100" placeholder="VD: Dãy A - Kệ 3" value="\$\{escapeHtml\(vtKho\.hienTai \|\| ''\)\}" \$\{vtKho\.coCot === false \? 'readonly style="background:#f5f6f8;"' : ''\}>/.test(fQ)
  && /<datalist id="knDlViTriKho">\$\{\(vtKho\.goiY \|\| \[\]\)\.map\(x => `<option value="\$\{escapeHtml\(x\)\}">`\)\.join\(''\)\}<\/datalist>/.test(fQ), 'ô "Vị trí trong kho (dãy / kệ)" + gợi ý; chưa có cột ⇒ readonly');
ok(/vtKho\.theKho \? 'Ghi vào thẻ kho <b>' \+ escapeHtml\(vtKho\.theKho\.MaHang\) \+ '<\/b> \(và lệnh\)\. ' : 'Mã chưa có thẻ kho — ghi vào lệnh; phiếu nhập kho sinh thẻ kho sẽ chép sang\. '/.test(fQ), 'dòng gợi ý nói rõ sẽ ghi vào thẻ kho nào / chỉ vào lệnh');
const iVt = fQ.indexOf('id="knViTriKho"'), iKt = fQ.indexOf('<input type="checkbox" id="knKetThuc" name="ketThucKhoNhap">\n              <b>Đã hoàn thành</b> — kết thúc lệnh dù chưa nhập đủ số sổ cắt');
ok(iVt > 0 && iKt > 0 && iVt < iKt, 'ô vị trí nằm NGAY TRÊN ô "Đã hoàn thành" của nhánh KN (không đụng khối dùng chung QC/DG)');
ok(/payload\.viTriKho = \(\(modal\.querySelector\('#knViTriKho'\) \|\| \{\}\)\.value \|\| ''\)\.trim\(\);/.test(fQ), 'payload KN gửi viTriKho (rỗng = giữ nguyên)');
const hToast = (fQ.match(/const vtr = kq && kq\.data && kq\.data\.viTri;[\s\S]*?toast\(msg, loai, ms\);/) || [''])[0];
ok(/if \(vtr\.loi\) \{ loai = 'error'; msg \+= ` ⚠️ Vị trí kho "\$\{vtr\.viTri\}" CHƯA ghi được: \$\{vtr\.loi\}\.`; \}/.test(hToast) && /đã ghi vào thẻ kho \$\{vtr\.theKho\.MaHang\}/.test(hToast) && /mã chưa có thẻ kho — đã ghi vào lệnh, phiếu nhập kho sẽ chép sang/.test(hToast) && /thieuCot/.test(hToast),
  'sau Gửi: nói đã ghi vị trí vào đâu (thẻ kho nào / chỉ lệnh) hoặc vì sao chưa (lỗi / thiếu cột)');

console.log('\n=== 8. frontend/js/module.nhapkho.js: cột đối chiếu "SL kho nhập" theo màu ===');
const hOpen = (fN.match(/  async function openForm\(id\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(hOpen.length > 10000, 'cắt được openForm', String(hOpen.length));
ok(/let doiChieu = \(sua && sua\.doiChieu\) \? sua\.doiChieu : null;/.test(hOpen) && /doiChieu = g\.doiChieu \|\| null;/.test(hOpen), 'form: doiChieu từ phiếu (Sửa) hoặc từ gợi ý theo lệnh (Lập mới)');
ok(/function caiCuaDong\(d\)/.test(hOpen) && /return d\.donViQuyDoi && c\(d\.donVi\) === c\(d\.donViQuyDoi\) \? sl \* \(Number\(d\.loaiRi\) \|\| 1\) : sl;/.test(hOpen), 'dòng này quy CÁI: chọn ĐVT quy đổi ⇒ × tỷ lệ (cùng nghĩa QUY_VE_CAI)');
ok(/function oDoiChieuHtml\(d\)/.test(hOpen) && /const con = kn - khac - dongNay;/.test(hOpen) && /'THỪA ' \+ fmtNumber\(-con\)/.test(hOpen), 'ô đối chiếu: KN · phiếu khác · dòng này ⇒ còn / thừa / đủ');
/* v11.76 (§5 lật phép v11.74): không còn chữ "chưa ghi KN" cho màu không khớp — Kho nhập theo màu VẢI, phiếu theo màu THÀNH PHẨM. */
ok(/— chưa nối màu vải, xem tóm tắt —/.test(hOpen) && /— Kho nhập chưa ghi màu vải này —/.test(hOpen) && /— lệnh chưa ghi Kho nhập —/.test(hOpen) && !/— chưa ghi KN —/.test(hOpen) && !/— khác hệ màu, xem tóm tắt —/.test(hOpen) && /\(doiChieu\.khoNhapDs && doiChieu\.khoNhapDs\.length\)\s*\n?\s*\?/.test(hOpen),
  '🔴 v11.77 (§5 lật v11.76): màu chưa nối ⇒ "chưa nối màu vải, xem tóm tắt" (chỉ chỗ nối, không đoán theo tên); chỉ nói "chưa ghi Kho nhập" khi lệnh thật sự chưa ghi');

console.log('\n=== 8b. v11.77: mối nối màu thành phẩm ↔ màu vải (migration_v945) ===');
const sqlM5 = doc('database', 'migration_v945.sql'), rT = doc('backend', 'routes', 'temnhan.js'), fT = doc('frontend', 'js', 'module.temnhan.js');
ok(/IF COL_LENGTH\('dbo\.DonHangAnhMau', 'MauVaiID'\) IS NULL/.test(sqlM5) && /ALTER TABLE dbo\.DonHangAnhMau ADD MauVaiID INT NULL;/.test(sqlM5) && /FK_DonHangAnhMau_MauVai/.test(sqlM5) && /IF OBJECT_ID\('dbo\.DonHangAnhMau', 'U'\) IS NULL/.test(sqlM5) && !/\/\*/.test(sqlM5) && /-d QLNoiBo -i database\\migration_v945\.sql/.test(sqlM5),
  'migration_v945: gác bảng v918, COL_LENGTH, ALTER + FK MauSac, chỉ chú thích "--", câu sqlcmd -d QLNoiBo');
ok(/migration_v945 \(v11\.77\)', 'DonHangAnhMau', 'MauVaiID'/.test(kCot), 'kiem_cot_migration có dòng v945');
ok(/if \(_coMV\) return true;/.test(catHam(uA, 'coCotMauVai')) && /COL_LENGTH\('dbo\.DonHangAnhMau', 'MauVaiID'\)/.test(uA), 'anhMauLenh.coCotMauVai chỉ cache khi ĐÃ có cột');
ok(/\$\{coMV \? 'a\.MauVaiID' : 'CAST\(NULL AS INT\) AS MauVaiID'\},/.test(uA) && /MauVaiID: x\.MauVaiID == null \? null : Number\(x\.MauVaiID\)/.test(uA), 'anhMauCuaLenh trả MauVaiID (NULL khi chưa có cột)');
const hVai = catHam(uA, 'mauVaiCuaLenh');
ok(/rs\.getCatStageId\(pool\)/.test(hVai) && /rs\.getCatMauList\(pool, id, st\)/.test(hVai) && /ct\.Kieu = N'Chính' AND ct\.MauSacID IS NOT NULL/.test(hVai) && /tuCat: true/.test(hVai) && /tuCat: false/.test(hVai),
  'mauVaiCuaLenh = màu ở sổ Cắt (chính MauSacID Kho nhập ghi theo, qua qlsx.__raSoat) ∪ màu dòng vải Chính');
const hDat = catHam(uA, 'datMauVaiChoMau');
ok(/migration_v945\.sql/.test(hDat) && /\.some\(x => x\.MauSacID === v\)/.test(hDat) && /UPDATE DonHangAnhMau SET MauVaiID = @v, UpdatedAt = SYSDATETIME\(\) WHERE DonHangID = @d AND MauSacID = @m/.test(hDat) && /mauVaiId == null \|\| mauVaiId === '' \? null/.test(hDat),
  'datMauVaiChoMau: gác cột (nêu file), màu vải phải thuộc lệnh, rỗng = bỏ nối, UPDATE đúng một dòng màu của lệnh');
const hNoi = catHam(uA, 'noiMauVai');
ok(/if \(r\.MauVaiID != null\) ra\.mauVai\[ms\] = Number\(r\.MauVaiID\);/.test(hNoi) && /else if \(vaiIds\.has\(ms\)\) ra\.mauVai\[ms\] = ms;/.test(hNoi), 'noiMauVai: nối khai tay > nối ngầm khi màu thành phẩm chính là màu vải (chép từ vải)');
ok(/coCotMauVai, mauVaiCuaLenh, datMauVaiChoMau, noiMauVai/.test(uA), 'anhMauLenh export 4 hàm mới');
ok(/router\.put\('\/ttsp\/:id\/mau\/:mauSacID\/mau-vai', SUA, ah\(/.test(rT) && /AM\.datMauVaiChoMau\(pool, req\.params\.id, req\.params\.mauSacID, \(req\.body \|\| \{\}\)\.mauVaiId\)/.test(rT) && /mauVai: await AM\.mauVaiCuaLenh\(pool, req\.params\.id\),\s*\n\s*coCotMauVai: await AM\.coCotMauVai\(pool\)/.test(rT),
  'temnhan.js: GET …/mau kèm mauVai + coCotMauVai; PUT …/mau/:ms/mau-vai (quyền SUA) ghi qua util');
const hHop = (fT.match(/  async function moHopMau\(donHangID, maLenh\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(hHop.length > 3000 && /let ds = \[\], dsVai = \[\], coCotMauVai = null;/.test(hHop) && /dsVai = d\.mauVai \|\| \[\]; coCotMauVai = d\.coCotMauVai === undefined \? null : !!d\.coCotMauVai;/.test(hHop), '🎨 Màu: nạp màu vải + cờ cột');
ok(/Màu vải \(Cắt\)<div style="font-weight:400;font-size:11px;">để phiếu nhập kho đối chiếu Kho nhập<\/div><\/th>/.test(hHop) && /<select class="tm-vai" data-ms="' \+ x\.MauSacID \+ '"/.test(hHop) && /<option value="">— chưa nối —<\/option>/.test(hHop) && /colspan="6"/.test(hHop) && !/colspan="5"/.test(hHop),
  '🎨 Màu: cột "Màu vải (Cắt)" với ô chọn cạnh mỗi màu (— chưa nối — / danh sách màu vải), colspan 5 → 6');
ok(/const vaiChon = \(x\) => x\.MauVaiID != null \? x\.MauVaiID : \(dsVai\.some\(v => Number\(v\.MauSacID\) === Number\(x\.MauSacID\)\) \? x\.MauSacID : ''\);/.test(hHop) && /chưa có cột — chạy migration_v945/.test(hHop),
  'ô chọn: đã khai thì lấy, chép từ vải thì nối ngầm; chưa chạy v945 ⇒ nói rõ file');
ok(/apiPut\(API \+ '\/ttsp\/' \+ donHangID \+ '\/mau\/' \+ msId \+ '\/mau-vai', \{ mauVaiId: vaiId \|\| null \}\)/.test(hHop) && /\.tm-vai'\)\.forEach\(s => s\.addEventListener\('change'/.test(hHop), 'đổi ô chọn là ghi ngay qua PUT …/mau-vai (rỗng = bỏ nối)');
ok(/let noi = \{ coCot: false, mauVai: \{\}, tenMauVai: \{\} \};/.test(rN) && /noi = await AM\.noiMauVai\(pool, donHangId\);/.test(rN) && /phieuKhacTheoVai: theoVai\(phieuKhac\), phieuNayTheoVai: theoVai\(phieuNay\)/.test(rN) && /function vaiCuaMau\(dc, mauSacId\)/.test(rN)
  && /const vai = vaiCuaMau\(doiChieu, r\.MauSacID\);/.test(rN) && /r\.SLKhoNhapCai = vai != null && kn\[vai\] != null \? Number\(kn\[vai\]\) : null;/.test(rN) && /r\.SLPhieuKhacCai = vai != null \? \(Number\(doiChieu\.phieuKhacTheoVai\[vai\]\) \|\| 0\) : 0;/.test(rN),
  'nhapkho.js: doiChieu kèm bản đồ mauVai/tenMauVai + phiếu gộp theo màu vải; dòng phiếu so với Kho nhập của màu vải đã nối (thiếu util/cột ⇒ bản đồ rỗng ⇒ như v11.76)');
ok(/function vaiCua\(mauSacId\)/.test(hOpen) && /const cungVai = dongForm\.filter\(x => x\.mauSacId && vaiCua\(x\.mauSacId\) === vai\);/.test(hOpen) && /const khac = Number\(\(doiChieu\.phieuKhacTheoVai \|\| \{\}\)\[vai\]\) \|\| 0;/.test(hOpen) && /dòng cùng màu vải/.test(hOpen),
  'form phiếu: gộp mọi dòng cùng màu vải rồi so với Kho nhập của màu vải đó (hai màu thành phẩm cắt từ một màu vải)');
ok(/function tomTatDoiChieuHtml\(dc, phieuNayCai, khacHe, theoVaiNay\)/.test(fN) && /\(phiếu ' \+ fmtNumber\(p\) \+ ' ⇒ ' \+ nhan\(x\.cai - p\) \+ '\)'/.test(fN) && /theoVai\[v\] = \(theoVai\[v\] \|\| 0\) \+ caiCuaDong\(d\);/.test(hOpen) && /doiChieuXem\.phieuNayTheoVai\)/.test(fN),
  'tóm tắt: từng màu vải có dòng nối tới ghi "phiếu N ⇒ còn/đủ/THỪA" (form + xem)');
ok(/r\.TenMauVai && Number\(r\.MauVaiID\) !== Number\(r\.MauSacID\)/.test(fN), 'màn xem: ô SL kho nhập ghi tên màu vải khi khác tên màu thành phẩm');
ok(/function tomTatDoiChieuHtml\(dc, phieuNayCai, khacHe, theoVaiNay\)/.test(fN) && /Kho nhập đã ghi<\/b> \(lũy kế, theo màu ở công đoạn Cắt\)/.test(fN) && /, con = kn - khac - nay;/.test(catHam(fN, 'tomTatDoiChieuHtml', '  '))
  && /<div id="nkfDoiChieu"><\/div>/.test(hOpen) && /function capNhatTomTat\(\)/.test(hOpen) && (hOpen.match(/capNhatTomTat\(\);/g) || []).length >= 2 && /bangChiTietHtml\(ct, h, false, kq\.data\.doiChieu\)/.test(fN) && /tomTatDoiChieuHtml\(doiChieuXem, doiChieuXem\.phieuNayTong, ct\.some\(r => r\.SLKhoNhapCai == null\), doiChieuXem\.phieuNayTheoVai\)/.test(fN),
  'tóm tắt đối chiếu CẢ LỆNH (KN từng màu vải + tổng · phiếu khác · phiếu này ⇒ còn/thừa) ở form (tính lại khi gõ) và màn xem (không in)');
ok(/async function dungDoiChieu\(pool, donHangId, kn, phieuKhac, phieuNay\)/.test(rN) && /SELECT MauSacID, TenMau FROM MauSac WHERE MauSacID IN/.test(rN) && /khoNhapDs, khoNhapTong:/.test(rN) && /phieuKhacTong: tong\(phieuKhac\), phieuNayTong: tong\(phieuNay\)/.test(rN)
  && /chiPhieuNKID: h\.PhieuNKID/.test(rN) && /AND \(@c IS NULL OR p\.PhieuNKID = @c\)/.test(uS), 'máy chủ: doiChieu kèm TÊN màu KN + 3 tổng; "phiếu này" quy CÁI bằng CÙNG QUY_VE_CAI (chiPhieuNKID)');
ok(/\$\{sx && doiChieu \? '<th style="width:11%;" title="Lũy kế công đoạn Kho nhập của lệnh \(CÁI\), cùng số với form Ghi tiến độ">SL kho nhập/.test(hOpen) && /\$\{sx && doiChieu \? `<td class="nk-kn" style="font-size:12px;">\$\{oDoiChieuHtml\(d\)\}<\/td>` : ''\}/.test(hOpen),
  'cột "SL kho nhập (CÁI, đối chiếu)" chỉ khi phiếu TỪ SẢN XUẤT và có số đối chiếu');
ok(/const soCot = sx \? \(doiChieu \? 10 : 9\) : 11;/.test(hOpen) && /<tfoot><tr><td colspan="\$\{sx \? \(doiChieu \? 10 : 9\) : 11\}"/.test(hOpen), 'colspan dòng phụ / tfoot +1 khi có cột (§5)');
ok(/const oKn = tr\.querySelector\('\.nk-kn'\); if \(oKn\) oKn\.innerHTML = oDoiChieuHtml\(d\);/.test(hOpen), 'gõ số lượng là ô đối chiếu tính lại ngay');
const hBang = catHam(fN, 'bangChiTietHtml', '  ');
ok(/const coKN = sx && !choIn && ct\.some\(r => r\.SLKhoNhapCai != null\);/.test(hBang) && /SL KHO NHẬP/.test(hBang) && /phiếu khác \$\{fmtNumber\(r\.SLPhieuKhacCai\)\}/.test(hBang) && /\$\{coKN \? `<td style="\$\{P\}">\$\{fmtNumber\(ct\.reduce\(\(s, r\) => s \+ \(Number\(r\.SLKhoNhapCai\) \|\| 0\), 0\)\)\}<\/td>` : ''\}/.test(hBang),
  'màn xem phiếu: cột SL KHO NHẬP (+ phiếu khác) chỉ trên màn hình (choIn ⇒ bản in giữ nguyên), dòng tổng cộng theo');

console.log('\n=== 9. ?v= hai trang + .bat ===');
for (const [f, v] of [['module.khohang.js', '11.73'], ['module.qlsx.js', '11.74'], ['module.nhapkho.js', '11.77'], ['module.temnhan.js', '11.77']]) {
  const a = (idx.match(new RegExp('/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1], b = (mob.match(new RegExp('/js/' + f.replace('.', '\\.') + '\\?v=([\\d.]+)')) || [])[1];
  ok(a === v && b === v, f + ' ?v=' + v + ' ở cả index.html và m.html', a + ' / ' + b);
}
for (const f of ['database\\migration_v944.sql', 'backend\\utils\\viTriKho.js', 'backend\\utils\\anhMauLenh.js', 'backend\\utils\\slNhapKhoChungTu.js', 'backend\\routes\\khohang.js', 'backend\\routes\\qlsx.js', 'backend\\routes\\nhapkho.js',
  'backend\\utils\\maSanPhamTuPhieu.js', 'backend\\utils\\dong_bo_ma_sp_tu_phieu_nhap.js',
  'database\\migration_v945.sql', 'backend\\routes\\temnhan.js', 'frontend\\js\\module.temnhan.js', 'backend\\utils\\kiem_tem_in_truc_tiep.js',
  'backend\\utils\\kiem_cot_migration.js', 'backend\\utils\\kiem_vi_tri_kho.js', 'frontend\\js\\module.khohang.js', 'frontend\\js\\module.qlsx.js', 'frontend\\js\\module.nhapkho.js', 'frontend\\index.html', 'frontend\\m.html', 'docs\\TRIEN_KHAI_v936_v940.md']) {
  ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat có ' + f);
}

console.log('\n================================================================');
console.log('KET QUA: ' + dat + ' dat / ' + truot + ' truot');
process.exit(truot ? 1 : 0);
