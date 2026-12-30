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
/* v11.78: ba file dưới từng khai `const` giữa file (mục 8b) rồi được dùng ở mục 8c đứng TRƯỚC ⇒ TDZ sập giữa chừng (bẫy CLAUDE.md §2) — đưa lên đầu. */
const rT = doc('backend', 'routes', 'temnhan.js');
const fT = doc('frontend', 'js', 'module.temnhan.js');
const sqlM5 = doc('database', 'migration_v945.sql');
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
/* v11.80b (Nguyen 31/12: "nhớ viết các migration vào cài đầy đủ"): ba migration phải nằm trong BO_SUNG của tao_file_cai_dat.js VÀ đã được gộp
   thật vào CAI_DAT_DAY_DU.sql (nội dung nguyên văn, đúng thứ tự v944 < v945 < v946). Không được lọt script sửa dữ liệu một lần. */
{
  const sTao = doc('database', 'tao_file_cai_dat.js'), sDD = doc('database', 'CAI_DAT_DAY_DU.sql');
  ok(/'migration_v944\.sql', 'migration_v945\.sql', 'migration_v946\.sql'/.test(sTao), 'tao_file_cai_dat.js: BO_SUNG có v944, v945, v946 (đúng thứ tự)');
  const i4 = sDD.indexOf('/* [') >= 0 ? sDD.search(/\/\* \[\s*\d+\/\d+\]\s+migration_v944\.sql\s+\*\//) : -1;
  const i5 = sDD.search(/\/\* \[\s*\d+\/\d+\]\s+migration_v945\.sql\s+\*\//), i6 = sDD.search(/\/\* \[\s*\d+\/\d+\]\s+migration_v946\.sql\s+\*\//);
  ok(i4 > 0 && i5 > i4 && i6 > i5, 'CAI_DAT_DAY_DU.sql đã gộp v944 → v945 → v946 theo thứ tự', JSON.stringify([i4, i5, i6]));
  const thanDD = (t) => doc('database', t).replace(/\r\n/g, '\n').replace(/\s+$/, '');
  ok(['migration_v944.sql', 'migration_v945.sql', 'migration_v946.sql'].every(t => thanDD(t) && sDD.replace(/\r\n/g, '\n').indexOf(thanDD(t)) !== -1), 'nội dung ba migration có mặt NGUYÊN VĂN trong file cài đặt');
  ok(!/dong_bo_ma_sp_tu_phieu_nhap|sua_gio_canhbao/.test(sDD.match(/^\/\* \[\s*\d+\/\d+\]\s+(\S+)\s+\*\/$/gm).join(' ')), 'file cài đặt không lẫn script chạy một lần');
}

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
  && /r\.SLKhoNhapCai = nh && nh\.knTong != null \? nh\.knTong : null;/.test(hDoc) && !/r\.SLKhoNhapCai = kn\[r\.MauSacID\]/.test(hDoc) && !/r\.SLKhoNhapCai = vai != null/.test(hDoc) && /r\.SLPhieuKhacCai = /.test(hDoc) && /return \{ h, ct, doiChieu \};/.test(hDoc),
  'docPhieu: phiếu gắn lệnh ⇒ mỗi dòng màu kèm SLKhoNhapCai của NHÓM màu vải đã nối (v11.78 — §5 lật v11.77) + SLPhieuKhacCai; trả doiChieu');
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

console.log('\n=== 8c. v11.78: MỘT màu thành phẩm nối NHIỀU màu vải — bảng DonHangMauVai (migration_v946), ô tích, gom nhóm (chạy thật nhomHoa) ===');
{
  const sqlM6 = doc('database', 'migration_v946.sql');
  ok(/IF OBJECT_ID\('dbo\.DonHangMauVai', 'U'\) IS NULL/.test(sqlM6) && /CREATE TABLE dbo\.DonHangMauVai/.test(sqlM6) && /CONSTRAINT UQ_DonHangMauVai UNIQUE \(DonHangID, MauSacID, MauVaiID\)/.test(sqlM6) && /ON DELETE CASCADE/.test(sqlM6)
    && /IF COL_LENGTH\('dbo\.DonHangAnhMau', 'MauVaiID'\) IS NOT NULL/.test(sqlM6) && /NOT EXISTS \(SELECT 1 FROM dbo\.DonHangMauVai v/.test(sqlM6) && !/DROP COLUMN/.test(sqlM6) && !/\/\*/.test(sqlM6) && /-d QLNoiBo -i database\\migration_v946\.sql/.test(sqlM6),
    'migration_v946: bảng DonHangMauVai (UNIQUE lệnh+màu+vải, cascade theo lệnh), chép mối nối từ cột v945 không nhân đôi, KHÔNG xoá cột cũ, chỉ "--"');
  ok(/migration_v946 \(v11\.78\)', 'DonHangMauVai', 'MauVaiID'/.test(kCot), 'kiem_cot_migration có dòng v946');
  ok(/if \(_coBangMV\) return true;/.test(catHam(uA, 'coBangMauVai')) && /OBJECT_ID\('dbo\.DonHangMauVai', 'U'\)/.test(uA), 'anhMauLenh.coBangMauVai chỉ cache khi ĐÃ có bảng');
  const hLK = catHam(uA, 'lienKetMauVai');
  ok(/SELECT MauSacID, MauVaiID FROM DonHangMauVai WHERE DonHangID = @id ORDER BY ID/.test(hLK) && /SELECT MauSacID, MauVaiID FROM DonHangAnhMau WHERE DonHangID = @id AND MauVaiID IS NOT NULL/.test(hLK), 'lienKetMauVai: đọc bảng v946, chưa có bảng thì lùi về cột v945');
  ok(/MauVaiIDs: dsVai,/.test(uA) && /MauVaiID: dsVai\.length \? dsVai\[0\] : null/.test(uA) && /\(await lienKetMauVai\(pool, id\)\)\.forEach/.test(catHam(uA, 'anhMauCuaLenh')), 'anhMauCuaLenh trả MauVaiIDs (mảng) + MauVaiID (tương thích)');
  ok(/Q\.slKhoNhapTheoMauCuaLenh\(pool, id\)/.test(catHam(uA, 'mauVaiCuaLenhChiTiet')) && /khong doc duoc mau Kho nhap/.test(uA), '🔴 "sao lại mờ không nối được": màu vải của lệnh có thêm nguồn = màu Kho nhập ĐÃ GHI (cùng hàm qlsx của phiếu)');
  const hDat2 = catHam(uA, 'datMauVaiChoMau');
  ok(/async function datMauVaiChoMau\(pool, donHangId, mauSacId, mauVaiIds\)/.test(hDat2) && /migration_v946\.sql/.test(hDat2) && /const vao = Array\.isArray\(mauVaiIds\) \? mauVaiIds :/.test(hDat2) && /new sql\.Transaction\(pool\)/.test(hDat2)
    && /DELETE FROM DonHangMauVai WHERE DonHangID = @d AND MauSacID = @m/.test(hDat2) && /INSERT INTO DonHangMauVai \(DonHangID, MauSacID, MauVaiID\) VALUES \(@d, @m, @v\)/.test(hDat2) && !/UPDATE DonHangAnhMau SET MauVaiID/.test(hDat2),
    '🔴 datMauVaiChoMau: nhận MẢNG (hay một giá trị), gác bảng v946, màu vải phải thuộc lệnh, thay cả bộ trong transaction, KHÔNG ghi cột v945 nữa');
  ok(/WHERE v\.DonHangID = @d AND v\.MauSacID <> @m/.test(hDat2) && /— bỏ nối ở đó trước\./.test(hDat2) && /chính là một màu thành phẩm khác của lệnh \(đã nối ngầm\)/.test(hDat2),
    '🔴 "mầu vải tích nối màu này rồi thì không nối vào mầu khác nữa": máy chủ chặn màu vải đã thuộc màu khác (kể cả nối ngầm)');
  /* v11.78c (lỗi thật 31/12: "Ambiguous column name 'MauSacID'"): câu JOIN hai bảng cùng cột phải ghi rõ bí danh — bắt mọi SELECT trong util có JOIN MauSac
     mà cột MauSacID / TenMau không có tiền tố. */
  const cauJoin = (uA.match(/SELECT[^;`]*?FROM DonHangAnhMau a JOIN MauSac s[^;`]*/g) || []);
  ok(cauJoin.length >= 1 && cauJoin.every(c => !/SELECT MauSacID/.test(c) && /SELECT a\.MauSacID, s\.TenMau/.test(c)), '🔴 v11.78c: SELECT a.MauSacID, s.TenMau — không còn cột mơ hồ khi JOIN MauSac', cauJoin.join(' | '));
  const hNh = catHam(uA, 'nhomHoa');
  ok(hNh.length > 300, 'cắt được nhomHoa (hàm thuần)');
  if (hNh) {
    const ctxN = vm.createContext({ Map, Set, Number });
    vm.runInContext(hNh + '\n;__n = nhomHoa;', ctxN);
    const n1 = ctxN.__n([10, 11, 12], [1, 2, 3, 12], [{ MauSacID: 10, MauVaiID: 1 }, { MauSacID: 10, MauVaiID: 2 }]);
    const g10 = n1.nhomDs.find(x => x.tp.includes(10));
    ok(g10 && g10.vai.join(',') === '1,2' && g10.id === 'n1' && n1.nhomTP[10] === 'n1' && n1.nhomVai[2] === 'n1', '🔴 một màu thành phẩm (10) nối 2 màu vải (1, 2) ⇒ một nhóm n1 gồm cả hai', JSON.stringify(n1));
    ok(n1.nhomTP[12] === 'n12' && n1.nhomVai[12] === 'n12' && n1.nhomTP[11] === undefined && n1.nhomVai[3] === 'n3' && n1.nhomDs.find(x => x.id === 'n3').tp.length === 0,
      'màu 12 chính là màu vải ⇒ nối ngầm; màu 11 chưa nối ⇒ không nhóm; màu vải 3 không ai nối ⇒ nhóm riêng không màu thành phẩm');
    const n2 = ctxN.__n([20, 21], [5], [{ MauSacID: 20, MauVaiID: 5 }, { MauSacID: 21, MauVaiID: 5 }]);
    ok(n2.nhomDs.length === 1 && n2.nhomDs[0].tp.join(',') === '20,21' && n2.nhomTP[20] === n2.nhomTP[21], 'dữ liệu cũ hai màu thành phẩm chung một màu vải ⇒ vẫn gom cùng nhóm (không vỡ)');
  }
  const hNoi2 = catHam(uA, 'noiMauVai');
  ok(/async function noiMauVai\(pool, donHangId, vaiThem\)/.test(hNoi2) && /Object\.assign\(ra, nhomHoa\(tpIds, \[\.\.\.vaiIds\], ra\.lienKet\)\);/.test(hNoi2) && /\(vaiThem \|\| \[\]\)\.forEach/.test(hNoi2), 'noiMauVai gom nhóm bằng nhomHoa, nhận thêm màu Kho nhập làm nút');
  ok(/coBangMauVai, lienKetMauVai, nhomHoa/.test(uA), 'anhMauLenh export 3 hàm v11.78');
  ok(/coBangMauVai: await AM\.coBangMauVai\(pool\)/.test(rT) && /b\.mauVaiIds !== undefined \? b\.mauVaiIds : b\.mauVaiId/.test(rT), 'temnhan.js: GET kèm coBangMauVai; PUT nhận mauVaiIds (mảng) hoặc mauVaiId cũ');
  ok(/noi = await AM\.noiMauVai\(pool, donHangId, ids\);/.test(rN) && /phieuKhacTheoNhom: theoNhom\(phieuKhac\), phieuNayTheoNhom: theoNhom\(phieuNay\)/.test(rN) && /function nhomCuaMau\(dc, mauSacId\)/.test(rN)
    && /knTong: coKN \? n\.vai\.reduce/.test(rN) && /r\.TenNhomVai = nh \? nh\.ten : null;/.test(rN) && /r\.SLKhoNhapCai = nh && nh\.knTong != null \? nh\.knTong : null;/.test(rN) && !/phieuKhacTheoVai/.test(rN),
    'nhapkho.js: doiChieu theo NHÓM (nhomDs/nhomTP, KN nhóm = Σ màu vải, phiếu nhóm = Σ màu thành phẩm); dòng phiếu so với nhóm; không còn theoVai (§5)');
  const hHop2 = (fT.match(/  async function moHopMau\(donHangID, maLenh\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(/const vaiDaNoi = \(x\) => Array\.isArray\(x\.MauVaiIDs\)/.test(hHop2) && /class="tm-vai-tick"/.test(hHop2) && /\(chính nó\)/.test(hHop2) && /Đã nối với màu ' \+ esc\(giu\) \+ ' — bỏ tích ở đó trước/.test(hHop2) && /chưa có bảng — chạy migration_v946/.test(hHop2)
    && /\{ mauVaiIds: dsVaiMoi \}/.test(hHop2) && /c\.checked \? da\.concat\(da\.includes\(id\) \? \[\] : \[id\]\) : da\.filter\(v => v !== id\)/.test(hHop2) && !/class="tm-vai-bo"/.test(hHop2) && !/<select class="tm-vai"/.test(hHop2),
    '🎨 Màu: dãy ô TÍCH màu vải cho mỗi màu; màu vải đã thuộc màu khác thì mờ + ghi tên màu đang giữ; "(chính nó)" cho màu chép từ vải; ghi cả bộ qua { mauVaiIds }');
  ok(/const aiGiu = \(x, vaiId\) => \{ const o = ds\.find\(y => Number\(y\.MauSacID\) !== Number\(x\.MauSacID\) && \(vaiDaNoi\(y\)\.includes\(Number\(vaiId\)\) \|\| Number\(y\.MauSacID\) === Number\(vaiId\)\)\);/.test(hHop2), 'màn hình tính "ai đang giữ màu vải" từ chính danh sách (kể cả nối ngầm) — cùng luật với máy chủ');
  ok(/function nhomCua\(mauSacId\)/.test(hOpen) && /const cungNhom = dongForm\.filter\(x => x\.mauSacId && nhomCua\(x\.mauSacId\) === nh\);/.test(hOpen) && /dòng cùng nhóm màu vải/.test(hOpen) && /theoNhom\[nh\.id\] = \(theoNhom\[nh\.id\] \|\| 0\) \+ caiCuaDong\(d\);/.test(hOpen) && !/function vaiCua\(/.test(hOpen),
    'form phiếu: gộp theo NHÓM (nhomCua), không còn vaiCua (§5)');
  ok(/const dsNhom = \(dc\.nhomDs && dc\.nhomDs\.length\) \? dc\.nhomDs : dc\.khoNhapDs\.map/.test(fN) && /r\.TenNhomVai && r\.TenNhomVai !== \(r\.TenMau \|\| ''\)/.test(fN), 'tóm tắt liệt kê theo nhóm ("Đen + Đen 02"), máy chủ cũ lùi về từng màu; màn xem ghi tên nhóm');
}

console.log('\n=== 8d. v11.79: màu vải của lệnh — thêm nguồn trước khi cắt (vải đã xuất, chỉ định vải, dòng vải gõ tự do khớp tên) + lý do từng nguồn ===');
{
  const hCT = catHam(uA, 'mauVaiCuaLenhChiTiet');
  ok(hCT.length > 1500 && /const nguon = \{ cat: 0, kn: 0, vaiXuat: 0, vaiXuatChiChinh: null, chiDinh: 0, dongVai: 0, dongVaiTuDo: \[\], catONha: null \};/.test(hCT) && /return \{ ds: \[\.\.\.ra\.values\(\)\]/.test(hCT), 'mauVaiCuaLenhChiTiet trả { ds, nguon } (đếm từng nguồn, cờ chỉ-vải-chính)');
  ok(/FROM PhieuXuatVaiChiTiet ct\s*\n\s*JOIN PhieuXuatVai px ON px\.PhieuXuatID = ct\.PhieuXuatID\s*\n\s*JOIN VaiCay vc ON vc\.CayID = ct\.CayID\s*\n\s*JOIN DanhMucVai dv ON dv\.VaiID = vc\.VaiID/.test(hCT) && /WHERE px\.DonHangID = @id AND dv\.MauSacID IS NOT NULL\$\{coKhaiKieu \? " AND ct\.KieuVai = N'Chính'" : ''\}/.test(hCT) && /nguon\.vaiXuat\+\+/.test(hCT),
    '🔴 nguồn "vải đã xuất cho lệnh" (cây vải → danh mục vải → màu) — có TRƯỚC khi cắt; v11.80: CHỈ dòng KieuVai Chính khi lệnh đã khai Kiểu');
  ok(/const coKhaiKieu = await require\('\.\/cayThanhPham'\)\.donCoKhaiKieuVai\(pool, id\);/.test(hCT) && /nguon\.vaiXuatChiChinh = coKhaiKieu;/.test(hCT),
    '🔴 v11.80: mốc "lệnh chưa khai Kiểu vải ⇒ lấy hết" dùng LẠI cayThanhPham.donCoKhaiKieuVai (L3) — không chép bộ lọc vải chính riêng (§0.2)');
  ok(/FROM ChiDinhVaiSX c JOIN MauSac ms ON ms\.MauSacID = c\.MauSacID/.test(hCT) && /ISNULL\(c\.Kieu, N'Chính'\) = N'Chính'/.test(hCT) && /nguon\.chiDinh\+\+/.test(hCT), 'nguồn "chỉ định vải SX" (Chính, có màu danh mục); thiếu bảng thì bỏ qua');
  ok(/LEFT JOIN MauSac ms ON ct\.MauSacID IS NULL AND LTRIM\(RTRIM\(ISNULL\(ct\.TenMauTuDo, N''\)\)\) <> N'' AND ms\.TenMau = LTRIM\(RTRIM\(ct\.TenMauTuDo\)\)/.test(hCT) && /nguon\.dongVaiTuDo\.push\(t\)/.test(hCT),
    'dòng vải Chính gõ màu TỰ DO: khớp ĐÚNG TÊN danh mục thì dùng (cùng miền màu vải — §5), không khớp thì ghi tên để báo');
  ok(/rs\.lenhCatONha === 'function'/.test(hCT) && /nguon\.catONha = !!\(await rs\.lenhCatONha\(pool, id\)\)/.test(hCT) && /coCheDoCongDon,\s*\n\s*lenhCatONha/.test(rQ), 'cờ "cắt ở nhà" qua qlsx.__raSoat.lenhCatONha (export thêm một dòng)');
  ok(/const mv = await AM\.mauVaiCuaLenhChiTiet\(pool, req\.params\.id\);/.test(rT) && /mauVai: mv\.ds,\s*\n\s*mauVaiNguon: mv\.nguon,/.test(rT), 'GET /ttsp/:id/mau trả mauVai + mauVaiNguon');
  const hHop3 = (fT.match(/  async function moHopMau\(donHangID, maLenh\) \{[\s\S]*?\n  \}/) || [''])[0];
  ok(/nguonVai = d\.mauVaiNguon \|\| null;/.test(hHop3) && /const oTrongHtml = \(\) => \{/.test(hHop3) && !/không cắt ở nhà — không cần nối/.test(hHop3) && /nối theo vải chính trên phiếu xuất kho vải/.test(hHop3)
    && /vải chính đã xuất \(PXK kho vải\)/.test(hHop3) && /chưa có màu vải để nối — sổ Cắt: /.test(hHop3) && /không khớp tên màu nào trong danh mục/.test(hHop3) && /\(dsVai\.length \? oVaiHtml\(x\) : oTrongHtml\(\)\)/.test(hHop3) && !/lệnh chưa có màu vải<\/span>/.test(hHop3),
    '🎨 Màu: ô trống nói đúng vì sao theo từng nguồn + việc phải làm; v11.80: lệnh không cắt ở nhà CŨNG nối theo vải chính PXK (nhánh "không cần nối" v11.79 đã bỏ — §5)');
}

console.log('\n=== 8b. v11.77: mối nối màu thành phẩm ↔ màu vải (migration_v945) — phép còn đúng giữ, phép đổi hành vi đã lật ở 8c ===');
/* rT / fT / sqlM5 đọc ở ĐẦU file (v11.78). */
ok(/IF COL_LENGTH\('dbo\.DonHangAnhMau', 'MauVaiID'\) IS NULL/.test(sqlM5) && /ALTER TABLE dbo\.DonHangAnhMau ADD MauVaiID INT NULL;/.test(sqlM5) && /FK_DonHangAnhMau_MauVai/.test(sqlM5) && /IF OBJECT_ID\('dbo\.DonHangAnhMau', 'U'\) IS NULL/.test(sqlM5) && !/\/\*/.test(sqlM5) && /-d QLNoiBo -i database\\migration_v945\.sql/.test(sqlM5),
  'migration_v945: gác bảng v918, COL_LENGTH, ALTER + FK MauSac, chỉ chú thích "--", câu sqlcmd -d QLNoiBo');
ok(/migration_v945 \(v11\.77\)', 'DonHangAnhMau', 'MauVaiID'/.test(kCot), 'kiem_cot_migration có dòng v945');
ok(/if \(_coMV\) return true;/.test(catHam(uA, 'coCotMauVai')) && /COL_LENGTH\('dbo\.DonHangAnhMau', 'MauVaiID'\)/.test(uA), 'anhMauLenh.coCotMauVai chỉ cache khi ĐÃ có cột');
ok(/\$\{coMV \? 'a\.MauVaiID' : 'CAST\(NULL AS INT\) AS MauVaiID'\},/.test(uA) && !/MauVaiID: x\.MauVaiID == null \? null : Number\(x\.MauVaiID\)/.test(uA), 'anhMauCuaLenh đọc cột v945 chỉ để lùi; MauVaiID đơn nay suy từ mảng MauVaiIDs (v11.78 — §5)');
const hVai = catHam(uA, 'mauVaiCuaLenhChiTiet');
ok(/rs\.getCatStageId\(pool\)/.test(hVai) && /rs\.getCatMauList\(pool, id, st\)/.test(hVai) && /ISNULL\(ct\.Kieu, N'Chính'\) = N'Chính'/.test(hVai) && /tuCat: !!tuCat/.test(hVai) && /them\(m, true\)/.test(hVai) && /, false\); \}/.test(hVai)
  && /async function mauVaiCuaLenh\(pool, donHangId\) \{ return \(await mauVaiCuaLenhChiTiet\(pool, donHangId\)\)\.ds; \}/.test(uA),
  'mauVaiCuaLenhChiTiet = màu ở sổ Cắt (chính MauSacID Kho nhập ghi theo, qua qlsx.__raSoat) ∪ … ∪ dòng vải Chính; mauVaiCuaLenh = .ds (v11.79)');
ok(/coCotMauVai, mauVaiCuaLenh, datMauVaiChoMau, noiMauVai/.test(uA), 'anhMauLenh export 4 hàm v11.77');
ok(/router\.put\('\/ttsp\/:id\/mau\/:mauSacID\/mau-vai', SUA, ah\(/.test(rT) && /mauVai: mv\.ds,\s*\n\s*mauVaiNguon: mv\.nguon,\s*\n\s*coCotMauVai: await AM\.coCotMauVai\(pool\)/.test(rT),
  'temnhan.js: GET …/mau kèm mauVai + mauVaiNguon + coCotMauVai (v11.79); PUT …/mau/:ms/mau-vai (quyền SUA) ghi qua util');
const hHop = (fT.match(/  async function moHopMau\(donHangID, maLenh\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(hHop.length > 3000 && /let ds = \[\], dsVai = \[\], coCotMauVai = null, coBangMauVai = null, nguonVai = null;/.test(hHop) && /dsVai = d\.mauVai \|\| \[\]; coCotMauVai = d\.coCotMauVai === undefined \? null : !!d\.coCotMauVai;/.test(hHop), '🎨 Màu: nạp màu vải + cờ cột + cờ bảng + lý do nguồn (v11.79)');
ok(/Màu vải \(Cắt\)<div style="font-weight:400;font-size:11px;">để phiếu nhập kho đối chiếu Kho nhập<\/div><\/th>/.test(hHop) && /colspan="6"/.test(hHop) && !/colspan="5"/.test(hHop), '🎨 Màu: cột "Màu vải (Cắt)" cạnh mỗi màu, colspan 5 → 6');
ok(/\.tm-vai-tick'\)\.forEach\(c => c\.addEventListener\('change'/.test(hHop) && /apiPut\(API \+ '\/ttsp\/' \+ donHangID \+ '\/mau\/' \+ msId \+ '\/mau-vai'/.test(hHop) && /oTrongHtml\(\)/.test(hHop), 'tích ô là ghi ngay qua PUT …/mau-vai; lệnh không có màu vải nào thì oTrongHtml nói rõ vì sao (v11.79) thay vì ô mờ');
ok(/function tomTatDoiChieuHtml\(dc, phieuNayCai, khacHe, theoNhomNay\)/.test(fN) && /Kho nhập đã ghi<\/b> \(lũy kế, theo màu ở công đoạn Cắt\)/.test(fN) && /, con = kn - khac - nay;/.test(catHam(fN, 'tomTatDoiChieuHtml', '  '))
  && /<div id="nkfDoiChieu"><\/div>/.test(hOpen) && /function capNhatTomTat\(\)/.test(hOpen) && (hOpen.match(/capNhatTomTat\(\);/g) || []).length >= 2 && /bangChiTietHtml\(ct, h, false, kq\.data\.doiChieu\)/.test(fN) && /tomTatDoiChieuHtml\(doiChieuXem, doiChieuXem\.phieuNayTong, ct\.some\(r => r\.SLKhoNhapCai == null\), doiChieuXem\.phieuNayTheoNhom\)/.test(fN),
  'tóm tắt đối chiếu CẢ LỆNH (KN từng màu vải + tổng · phiếu khác · phiếu này ⇒ còn/thừa) ở form (tính lại khi gõ) và màn xem (không in)');
ok(/async function dungDoiChieu\(pool, donHangId, kn, phieuKhac, phieuNay\)/.test(rN) && /SELECT MauSacID, TenMau FROM MauSac WHERE MauSacID IN/.test(rN) && /khoNhapDs, khoNhapTong:/.test(rN) && /phieuKhacTong: tong\(phieuKhac\), phieuNayTong: tong\(phieuNay\),/.test(rN)
  && /chiPhieuNKID: h\.PhieuNKID/.test(rN) && /AND \(@c IS NULL OR p\.PhieuNKID = @c\)/.test(uS), 'máy chủ: doiChieu kèm TÊN màu KN + 3 tổng; "phiếu này" quy CÁI bằng CÙNG QUY_VE_CAI (chiPhieuNKID)');
ok(/\$\{sx && doiChieu \? '<th style="width:11%;" title="Lũy kế công đoạn Kho nhập của lệnh \(CÁI\), cùng số với form Ghi tiến độ">SL kho nhập/.test(hOpen) && /\$\{sx && doiChieu \? `<td class="nk-kn" style="font-size:12px;">\$\{oDoiChieuHtml\(d\)\}<\/td>` : ''\}/.test(hOpen),
  'cột "SL kho nhập (CÁI, đối chiếu)" chỉ khi phiếu TỪ SẢN XUẤT và có số đối chiếu');
ok(/const soCot = sx \? \(doiChieu \? 10 : 9\) : 11;/.test(hOpen) && /<tfoot><tr><td colspan="\$\{sx \? \(doiChieu \? 10 : 9\) : 11\}"/.test(hOpen), 'colspan dòng phụ / tfoot +1 khi có cột (§5)');
ok(/const oKn = tr\.querySelector\('\.nk-kn'\); if \(oKn\) oKn\.innerHTML = oDoiChieuHtml\(d\);/.test(hOpen), 'gõ số lượng là ô đối chiếu tính lại ngay');
const hBang = catHam(fN, 'bangChiTietHtml', '  ');
ok(/const coKN = sx && !choIn && ct\.some\(r => r\.SLKhoNhapCai != null\);/.test(hBang) && /SL KHO NHẬP/.test(hBang) && /phiếu khác \$\{fmtNumber\(r\.SLPhieuKhacCai\)\}/.test(hBang) && /\$\{coKN \? `<td style="\$\{P\}">\$\{fmtNumber\(ct\.reduce\(\(s, r\) => s \+ \(Number\(r\.SLKhoNhapCai\) \|\| 0\), 0\)\)\}<\/td>` : ''\}/.test(hBang),
  'màn xem phiếu: cột SL KHO NHẬP (+ phiếu khác) chỉ trên màn hình (choIn ⇒ bản in giữ nguyên), dòng tổng cộng theo');

console.log('\n=== 9. ?v= hai trang + .bat ===');
for (const [f, v] of [['module.khohang.js', '11.73'], ['module.qlsx.js', '11.74'], ['module.nhapkho.js', '11.78'], ['module.temnhan.js', '11.80']]) {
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
