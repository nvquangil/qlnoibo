/* ==================================================================================================
   Bộ kiểm v11.32 — DANH MỤC MÃ RẬP (tab Quản lý sản xuất → Danh mục mã rập)

   Nguyen 23/12/2026: *"danh mục mã rập gồm: Loại hàng (list từ danh mục loại hàng), Cột thẻ kho (list lấy
   từ danh mục thẻ kho), Mã rập, ảnh có thể kéo thả / dán / tải lên, Chi tiết, ghi chú. Có chức năng lọc
   theo từng cột"*.

   🔴 BỐN THỨ BỘ KIỂM NÀY CANH (chạy thật, không chỉ grep):
     (1) Ảnh rập KHÔNG nằm dưới /uploads công khai (CLAUDE.md §7): file ở backend/marap_files, xem qua
         GET /api/marap/anh/:ten có đăng nhập; tên file chỉ nhận đúng dạng route tự sinh — chạy thật regex.
     (2) Phép nén ảnh là MỘT: utils/nenAnh.js (tách từ upload.js, số y hệt 1600/82); upload.js gọi lại nó
         và KHÔNG còn gọi sharp trực tiếp. Chạy thật nenAnh với ảnh do sharp sinh ra.
     (3) Lọc theo từng cột: chạy thật locDong() với boDau() thật của common.js.
     (4) ganNhanAnh() của common.js: dán CHỮ không bị chặn, dán ẢNH mới nhận; kéo-thả lọc chỉ file ảnh;
         hàm trả về gỡ sạch listener. Chạy thật với DOM giả.
   Và: migration gác cổng + FK đúng chiều, ChucNang QLSX/marap, tab + uỷ quyền ở qlsx.js, mount server.js,
   script ở hai trang cùng ?v=, .gitignore, .bat, kiem_cot_migration có mục v937.

   Chạy:  cd backend && node utils/kiem_danh_muc_ma_rap.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const fR = doc('backend', 'routes', 'marap.js');
const fN = doc('backend', 'utils', 'nenAnh.js');
const fUp = doc('backend', 'routes', 'upload.js');
const fFe = doc('frontend', 'js', 'module.marap.js');
const fQ = doc('frontend', 'js', 'module.qlsx.js');
const fC = doc('frontend', 'js', 'common.js');
const fS = doc('backend', 'server.js');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const mig = doc('database', 'migration_v937.sql');
const gi = doc('.gitignore');
const fKM = doc('backend', 'utils', 'kiem_cot_migration.js');
/* v11.47: .bat chep sach xong tu xoa dong danh sach (ghi DA_CHEP.txt) => "da co trong danh sach" = .bat HOAC DA_CHEP.txt */
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
/* Bỏ chú thích khối trước khi soi những câu "không được có" (CLAUDE.md §2 — chú thích hay trích lại câu đang cấm). */
const MO = '/' + '*', DONG = '*' + '/';
function boComment(x) { let s = String(x), ra = '', i = 0; while (i < s.length) { const a = s.indexOf(MO, i); if (a < 0) { ra += s.slice(i); break; } ra += s.slice(i, a); const b = s.indexOf(DONG, a + 2); if (b < 0) break; i = b + 2; } return ra.replace(/^\s*\/\/[^\n]*$/mg, ''); }

console.log('=== 1. migration_v937 ===');
ok(/CREATE TABLE dbo\.DanhMucMaRap \(/.test(mig) && /CREATE TABLE dbo\.DanhMucMaRapAnh \(/.test(mig), 'tạo DanhMucMaRap + DanhMucMaRapAnh (gác IF OBJECT_ID)');
ok(/CONSTRAINT UQ_DanhMucMaRap_MaRap UNIQUE \(MaRap\)/.test(mig), 'MaRap là UNIQUE');
ok(/REFERENCES dbo\.DanhMucNhomSanPham\(NhomSanPhamID\) ON DELETE SET NULL/.test(mig) && /REFERENCES dbo\.TheKhoDanhMuc\(TheKhoDanhMucID\) ON DELETE SET NULL/.test(mig),
   'Loại hàng = DanhMucNhomSanPham, Thẻ kho = TheKhoDanhMuc; xoá danh mục cha ⇒ SET NULL (không mất mã rập)');
ok(/REFERENCES dbo\.DanhMucMaRap\(MaRapID\) ON DELETE CASCADE/.test(mig), 'xoá mã rập ⇒ ảnh đi theo (CASCADE)');
ok(/MaChucNang = N'marap'/.test(mig) && /VALUES \(N'QLSX', N'marap', N'Danh mục mã rập'/.test(mig), 'ChucNang QLSX/marap');
ok(!/\/\*/.test(mig.slice(mig.indexOf('SET NOCOUNT ON'))), 'phần chạy chỉ dùng chú thích "--" (bài học v10.82)');
ok((fKM.match(/migration_v937 \(v11\.32\)/g) || []).length === 2, 'kiem_cot_migration.js có 2 mục v937');

console.log('\n=== 2. routes/marap.js — ảnh nội bộ, quyền, cổng gác ===');
const rCode = boComment(fR);
ok(/const THU_MUC_ANH = path\.join\(__dirname, '\.\.', 'marap_files'\)/.test(fR), 'ảnh ở backend/marap_files');
ok(!/\/uploads/.test(rCode), 'KHÔNG đụng /uploads công khai (§7)');
ok(/requireChucNang\('QLSX', 'marap', 'view'\)/.test(fR) && (fR.match(/requireChucNang\('QLSX', 'marap'\)/g) || []).length === 3, 'XEM/THEM/SUA/XOA đều qua chức năng QLSX/marap');
ok(/router\.use\(requireAuth, canBang\)/.test(fR) && /chuaMigration: 'v937'/.test(fR) && /migration_v937\.sql/.test(fR), 'cổng gác: chưa migration ⇒ 503 nói rõ file phải chạy');
ok(/router\.get\('\/anh\/:ten', XEM, /.test(fR) && /path\.basename\(String\(req\.params\.ten/.test(fR) && /TEN_HOP_LE\.test\(ten\)/.test(fR), 'GET /anh/:ten: có đăng nhập + basename + regex tên file');
ok(/res\.sendFile\(fp, \{ maxAge: '7d' \}\)/.test(fR), 'ảnh cache 7 ngày (tên file mang thời điểm, không đổi nội dung)');
ok((fR.match(/await nenAnh\(f\.buffer/g) || []).length === 2 && /canh: CANH_NHO/.test(fR), 'mỗi ảnh nén 2 bản: to (1600) + nhỏ (160) bằng nenAnh dùng chung');
ok(/multer\.memoryStorage\(\)/.test(fR) && /nhan\.array\('anh', SO_ANH_MOI_LAN\)/.test(fR) && /\^image\\\/\/i\.test\(f\.mimetype/.test(fR), 'multer bộ nhớ, field "anh", chỉ nhận file ảnh');
ok(/laHetCho\(e\)/.test(fR) && /dichLoiGhiDia\(e, 'Không lưu được ảnh'\)/.test(fR), 'ổ đĩa đầy ⇒ 507 bằng utils/loiGhiDia dùng chung');
ok(/anh\.forEach\(a => goFile\(a\.TenFile\)\)/.test(fR) && fR.indexOf('DELETE FROM DanhMucMaRap WHERE') < fR.indexOf('anh.forEach(a => goFile(a.TenFile))'), 'xoá mã rập: xoá dòng trước, gỡ file sau');
ok(/trungMa\(req\.pool, v\.maRap\)/.test(fR) && /trungMa\(req\.pool, v\.maRap, id\)/.test(fR), 'thêm/sửa đều kiểm trùng mã (sửa bỏ qua chính nó)');
{
  let R = null;
  try { R = require('../routes/marap'); } catch (e) { R = null; ok(false, 'nạp được routes/marap.js', e.message); }
  if (R && R.TEN_HOP_LE) {
    const re = R.TEN_HOP_LE;
    ok(re.test('12_1700000000000_ab12cd34.jpg') && re.test('7_1700000000000_0a0b0c0d_nho.png'), 'tên file hợp lệ: <id>_<ms>_<8hex>[_nho].jpg|png');
    ok(!re.test('../x.jpg') && !re.test('12_17_ab12cd34.exe') && !re.test('x.jpg') && !re.test('12_1700000000000_ab12cd34.jpg/..') && !re.test('12_1700000000000_AB12CD34.jpg'), 'từ chối ../, .exe, tên lạ, hex hoa');
    ok(R.tenNho('5_1_abcdef01.jpg') === '5_1_abcdef01_nho.jpg' && R.tenNho('5_1_abcdef01.png') === '5_1_abcdef01_nho.png', 'tenNho chèn _nho trước đuôi');
  }
}

console.log('\n=== 3. utils/nenAnh.js — MỘT phép nén, upload.js dùng lại ===');
ok(/const CANH_TOI_DA = 1600;/.test(fN) && /const CHAT_LUONG_JPEG = 82;/.test(fN) && /withoutEnlargement: true/.test(fN) && /mozjpeg: true/.test(fN) && /\.rotate\(\)/.test(fN), 'nenAnh giữ đúng luật v6.07: rotate, 1600, không phóng to, JPEG q82 mozjpeg');
ok(/sharp\.cache\(false\)/.test(fN), 'sharp.cache(false) chuyển sang nenAnh.js');
const upCode = boComment(fUp);
ok(/const \{ nenAnh \} = require\('\.\.\/utils\/nenAnh'\)/.test(fUp) && /const \{ buf, giuPng \} = await nenAnh\(goc\)/.test(fUp), 'upload.js gọi nenAnh(goc)');
ok(!/sharp\(/.test(upCode) && !/require\('sharp'\)/.test(upCode) && !/CANH_TOI_DA/.test(upCode), 'upload.js không còn gọi sharp / hằng riêng — không còn bản chép thứ hai');
ok(/tenFileAnToan\(req\.body\.prefix, giuPng \? '\.png' : '\.jpg'\)/.test(fUp), 'upload.js vẫn đặt tên .png/.jpg theo giuPng như cũ');
(async () => {
  try {
    const sharp = require('sharp');
    const { nenAnh } = require('./nenAnh');
    const pngAlpha = await sharp({ create: { width: 2400, height: 1200, channels: 4, background: { r: 10, g: 20, b: 30, alpha: 0.5 } } }).png().toBuffer();
    const a = await nenAnh(pngAlpha); const ma = await sharp(a.buf).metadata();
    ok(a.giuPng === true && a.ext === '.png' && ma.width === 1600 && ma.height === 800, 'PNG 2400×1200 có alpha ⇒ giữ PNG, thu còn 1600×800', JSON.stringify({ giuPng: a.giuPng, w: ma.width, h: ma.height }));
    const jpgNho = await sharp({ create: { width: 500, height: 300, channels: 3, background: { r: 200, g: 100, b: 50 } } }).jpeg().toBuffer();
    const b = await nenAnh(jpgNho); const mb = await sharp(b.buf).metadata();
    ok(b.giuPng === false && b.ext === '.jpg' && mb.width === 500 && mb.format === 'jpeg', 'JPEG 500×300 ⇒ không phóng to, ra JPEG', JSON.stringify({ w: mb.width, f: mb.format }));
    const c = await nenAnh(jpgNho, { canh: 160 }); const mc = await sharp(c.buf).metadata();
    ok(mc.width === 160 && mc.height === 96, 'canh 160 ⇒ bản nhỏ 160×96 cho ô ảnh trong bảng', JSON.stringify({ w: mc.width, h: mc.height }));
    let nem = false; try { await nenAnh(Buffer.from('khong phai anh')); } catch (e) { nem = true; }
    ok(nem, 'không phải ảnh ⇒ ném lỗi (route marap bỏ qua ảnh đó, upload.js ghi nguyên bản)');
  } catch (e) { ok(false, 'chạy thật nenAnh (cần sharp)', e.message); }

  console.log('\n=== 4. module.marap.js — lọc từng cột chạy thật, ảnh, form ===');
  ok(/window\.ModuleMaRap = \(function \(\) \{/.test(fFe) && /return \{ render \};/.test(fFe), 'module xuất render');
  ok(/<table class="data-table" data-nostt data-khongtim>/.test(fFe), 'bảng data-nostt (tự vẽ STT) + data-khongtim (đã có ô lọc từng cột)');
  ok((fFe.match(/data-loc="(maRap|nhom|theKho|chiTiet|ghiChu)"/g) || []).length === 5 && /<tr class="hang-loc">/.test(fFe), 'hàng lọc tr.hang-loc có đủ 5 ô (mã rập, loại hàng, thẻ kho, chi tiết, ghi chú)');
  ok(/apiGet\(API \+ '\/danhmuc'\)/.test(fFe), 'Loại hàng / Thẻ kho lấy từ /api/marap/danhmuc (quyền QLSX là đủ)');
  ok(/id="mrTim"/.test(fFe) && /querySelector\('#mrTim'\)\.addEventListener\('input', \(e\) => \{ boLoc\.tim = e\.target\.value; veThan\(\); \}\)/.test(fFe), 'v11.39: ô tìm chung lọc NGAY khi gõ (sự kiện input, không Enter) — luật chung mọi ô tìm');
  ok(/ganNhanAnh\(vung, /.test(fFe) && /\{ noiDan: modal \}/.test(fFe), 'ảnh nhận qua ganNhanAnh dùng chung, dán ở bất kỳ ô nào trong modal');
  ok(/fd\.append\('anh', f, /.test(fFe) && /fetch\(`\$\{API\}\/\$\{id\}\/anh`, \{ method: 'POST', credentials: 'include', body: fd \}\)/.test(fFe), 'ảnh mới tải lên SAU khi lưu dòng (cần ID), nhiều ảnh một lần');
  ok(/xemAnh\(im\.dataset\.anh, im\.title\)/.test(fFe), 'bấm ảnh ⇒ xemAnh (lightbox dùng chung)');
  ok(/confirm\(`Xoá mã rập/.test(fFe) && /confirm\('Xoá ảnh này/.test(fFe), 'xoá mã rập / xoá ảnh đều hỏi lại');
  ok(/const modal = openModal\(/.test(fFe) && !/document\.querySelectorAll/.test(fFe), 'tìm trong modal do openModal trả về (bài học v6.69.1)');
  {
    const mB = fC.match(/function boDau\(s\) \{[\s\S]*?\n\}/);
    const mL = fFe.match(/function locDong\(ds, bl\) \{[\s\S]*?\n  \}/);
    ok(!!mB && !!mL, 'cắt được boDau (common.js) + locDong (module.marap.js) để chạy thật');
    if (mB && mL) {
      const ctx = vm.createContext({});
      vm.runInContext(mB[0] + '\n' + mL[0] + '\n;__ra = locDong;', ctx);
      const locDong = ctx.__ra;
      const ds = [
        { MaRap: 'BH7T065X', NhomSanPhamID: 1, TheKhoDanhMucID: 10, ChiTiet: 'Bộ cộc bé gái 13-15Y', GhiChu: 'rập mới' },
        { MaRap: 'AO2026', NhomSanPhamID: 2, TheKhoDanhMucID: null, ChiTiet: 'Áo thun', GhiChu: '', TenNhom: 'Áo trẻ em', TenTheKho: 'Thẻ kho áo' },
        { MaRap: 'QN01', NhomSanPhamID: null, TheKhoDanhMucID: 10, ChiTiet: 'Quần ngố', GhiChu: 'Đã dùng' },
      ];
      const rong = { tim: '', maRap: '', nhom: '', theKho: '', chiTiet: '', ghiChu: '' };
      const ten = (kq) => kq.map(r => r.MaRap).join(',');
      ok(ten(locDong(ds, rong)) === 'BH7T065X,AO2026,QN01', 'không lọc ⇒ đủ 3 dòng');
      ok(ten(locDong(ds, Object.assign({}, rong, { maRap: 'bh7' }))) === 'BH7T065X', 'mã rập: chứa, không phân biệt hoa thường');
      ok(ten(locDong(ds, Object.assign({}, rong, { chiTiet: 'be gai' }))) === 'BH7T065X', 'chi tiết: "be gai" khớp "bé gái" (không dấu)');
      ok(ten(locDong(ds, Object.assign({}, rong, { nhom: '2' }))) === 'AO2026' && ten(locDong(ds, Object.assign({}, rong, { nhom: '0' }))) === 'QN01', 'loại hàng theo ID; "0" = chưa gán');
      ok(ten(locDong(ds, Object.assign({}, rong, { theKho: '10', ghiChu: 'dung' }))) === 'QN01', 'nhiều cột cùng lúc = VÀ');
      ok(locDong(null, rong).length === 0 && locDong(ds, Object.assign({}, rong, { maRap: 'zzz' })).length === 0, 'rows null / không khớp ⇒ rỗng');
      /* v11.39: ô tìm chung — ký tự bất kỳ, mọi cột chữ, không dấu, VÀ với lọc cột. */
      ok(ten(locDong(ds, Object.assign({}, rong, { tim: 'ngo' }))) === 'QN01', 'tìm chung "ngo" ⇒ khớp Chi tiết "Quần ngố"');
      ok(ten(locDong(ds, Object.assign({}, rong, { tim: 'tre em' }))) === 'AO2026', 'tìm chung "tre em" ⇒ khớp Loại hàng "Áo trẻ em" (cột không có ô lọc riêng vẫn tìm được)');
      ok(ten(locDong(ds, Object.assign({}, rong, { tim: 'the kho ao' }))) === 'AO2026', 'tìm chung khớp tên Thẻ kho');
      ok(ten(locDong(ds, Object.assign({}, rong, { tim: '7T06' }))) === 'BH7T065X', 'tìm chung khớp mẩu giữa mã rập (ký tự bất kỳ, không cần từ đầu)');
      ok(ten(locDong(ds, Object.assign({}, rong, { tim: 'a', theKho: '10' }))) === 'BH7T065X,QN01', 'tìm chung VÀ lọc cột: "a" + thẻ kho 10');
      ok(locDong(ds, Object.assign({}, rong, { tim: 'khong co dau' })).length === 0, 'không khớp ⇒ rỗng');
    }
  }

  console.log('\n=== 5. common.js ganNhanAnh — chạy thật với DOM giả ===');
  ok((fC.match(/^function ganNhanAnh\(vung, xuLy, tuyChon\)/mg) || []).length === 1, 'common.js có ĐÚNG MỘT ganNhanAnh');
  {
    const m = fC.match(/function ganNhanAnh\(vung, xuLy, tuyChon\) \{[\s\S]*?\n\}/);
    const fake = () => ({ _h: {}, addEventListener(t, fn) { (this._h[t] = this._h[t] || []).push(fn); }, removeEventListener(t, fn) { this._h[t] = (this._h[t] || []).filter(x => x !== fn); }, classList: { add() {}, remove() {} }, files: [], value: '', click() { this.daClick = (this.daClick || 0) + 1; } });
    let f = null; try { f = m && vm.runInNewContext('(' + m[0] + ')', { Array, document: null }); } catch (e) { f = null; }
    ok(typeof f === 'function', 'trích được ganNhanAnh để chạy thử');
    if (f) {
      const vung = fake(), noiDan = fake(), input = fake(); let nhan = [];
      const go = f(vung, (fs) => { nhan.push(fs); }, { nhapFile: input, noiDan });
      const phat = (el, t, e) => (el._h[t] || []).forEach(fn => fn(e));
      let chan = 0; const ev = (them) => Object.assign({ preventDefault() { chan++; } }, them);
      const anh = (type) => ({ kind: 'file', type, getAsFile: () => ({ type, name: 'a' }) });
      phat(noiDan, 'paste', ev({ clipboardData: { items: [{ kind: 'string', type: 'text/plain' }] } }));
      ok(nhan.length === 0 && chan === 0, 'dán CHỮ ⇒ không chặn, không gọi xuLy (ô nhập vẫn dán được)');
      phat(noiDan, 'paste', ev({ clipboardData: { items: [{ kind: 'string', type: 'text/plain' }, anh('image/png')] } }));
      ok(nhan.length === 1 && nhan[0].length === 1 && chan === 1, 'dán ẢNH ⇒ chặn mặc định, xuLy nhận 1 file');
      phat(vung, 'drop', ev({ dataTransfer: { files: [{ type: 'image/jpeg' }, { type: 'application/pdf' }, { type: 'image/png' }] } }));
      ok(nhan.length === 2 && nhan[1].length === 2 && chan === 2, 'kéo-thả 3 file (1 pdf) ⇒ chỉ 2 ảnh');
      phat(vung, 'click', { target: { closest: () => null } });
      ok(input.daClick === 1, 'bấm vùng ⇒ mở hộp chọn file');
      phat(vung, 'click', { target: { closest: (s) => ({}) } });
      ok(input.daClick === 1, 'bấm vào nút/ô bên trong vùng ⇒ KHÔNG mở hộp chọn');
      input.files = [{ type: 'image/png' }]; phat(input, 'change', {});
      ok(nhan.length === 3 && input.value === '', 'chọn file ⇒ xuLy nhận, ô file được xoá để chọn lại cùng ảnh được');
      go();
      ok(Object.values(vung._h).every(a => !a.length) && Object.values(noiDan._h).every(a => !a.length) && Object.values(input._h).every(a => !a.length), 'hàm trả về gỡ sạch listener');
    }
  }

  console.log('\n=== 6. Nối vào phần mềm: qlsx.js, server.js, hai trang, .gitignore, .bat ===');
  ok(/chucNangPerm\['QLSX:marap'\]/.test(fQ) && /tabs\.push\(\{ key: 'marap', label: 'Danh mục mã rập' \}\)/.test(fQ), 'qlsx.js: tab Danh mục mã rập, ẩn được bằng ChucNang');
  ok(/activeTab === 'marap'/.test(fQ) && /window\.ModuleMaRap\.render\(document\.getElementById\('qBody'\), currentUser\)/.test(fQ) && /Chưa nạp module\.marap\.js/.test(fQ), 'qlsx.js uỷ quyền sang ModuleMaRap, thiếu script thì nói rõ');
  ok(/app\.use\('\/api\/marap', require\('\.\/routes\/marap'\)\)/.test(fS) && /Không nạp được routes\/marap\.js/.test(fS), 'server.js mount /api/marap trong try/catch');
  ['module.marap.js', 'common.js', 'module.qlsx.js'].forEach(f => {
    const mau = new RegExp(f.replace('.', '\\.') + '\\?v=([\\d.]+)');
    const a = (idx.match(mau) || [])[1], b = (mob.match(mau) || [])[1];
    ok(!!a && a === b, `${f}: index.html và m.html CÙNG ?v=`, `index=${a} m=${b}`);
  });
  [idx, mob].forEach((h, i) => ok(h.indexOf('module.marap.js?v=') > 0 && h.indexOf('module.marap.js?v=') < h.indexOf('/js/app.js?v='), (i ? 'm.html' : 'index.html') + ': module.marap.js đứng TRƯỚC app.js'));
  ok(/^backend\/marap_files\/$/m.test(gi), '.gitignore: backend/marap_files/ (dữ liệu, không phải mã)');
  ['backend\\routes\\marap.js', 'backend\\utils\\nenAnh.js', 'backend\\routes\\upload.js', 'frontend\\js\\module.marap.js', 'database\\migration_v937.sql', 'backend\\utils\\kiem_danh_muc_ma_rap.js', 'backend\\utils\\kiem_cot_migration.js', 'frontend\\js\\module.qlsx.js', 'frontend\\js\\common.js', 'backend\\server.js']
    .forEach(f => ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat chép ' + f));

  console.log('\n=== 7. v11.36: ô Mã rập của sơ đồ (Ghi tiến độ → Kỹ thuật) chọn từ Danh mục mã rập ===');
  ok(/async function napDsMaRap\(\)/.test(fQ) && /apiGet\('\/api\/marap'\)/.test(fQ) && /function sdMaRapOHtml\(cls, giaTri\)/.test(fQ), 'qlsx.js: napDsMaRap + sdMaRapOHtml');
  ok(/\$\{sdMaRapOHtml\('sd-marap', ''\)\}/.test(fQ) && /\$\{sdMaRapOHtml\('sd-e-marap', row\.MaRap\)\}/.test(fQ), 'cả dòng THÊM lẫn dòng SỬA sơ đồ đều dùng ô chọn (một hàm)');
  ok(/napDsMaRap\(\)\.then\(\(\) => renderSoDoBox\(oSoDo\)\)/.test(fQ) && /if \(daNapMaRap\) renderSoDoBox\(oSoDo\);/.test(fQ), 'nạp danh mục xong mới vẽ khối sơ đồ, lần sau không nạp lại');
  {
    const m = fQ.match(/    function sdMaRapOHtml\(cls, giaTri\) \{[\s\S]*?\n    \}/);
    ok(!!m, 'cắt được sdMaRapOHtml để chạy thật');
    if (m) {
      const chay = (ds, cls, gt) => { const ctx = vm.createContext({ String, escapeHtml: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') }); vm.runInContext('let dsMaRapDM = ' + JSON.stringify(ds) + ';\n' + m[0] + '\n;__ra = sdMaRapOHtml(' + JSON.stringify(cls) + ', ' + JSON.stringify(gt) + ');', ctx); return ctx.__ra; };
      const dm = [{ ma: 'BH7T065X', nhan: 'BH7T065X — Bộ bé gái' }, { ma: 'AO01', nhan: 'AO01' }];
      ok(/^<input class="sd-marap" value=""/.test(chay(null, 'sd-marap', '')), 'danh mục nạp lỗi (null) ⇒ ô gõ tay như cũ');
      const a = chay(dm, 'sd-e-marap', 'AO01');
      ok(/^<select class="sd-e-marap">/.test(a) && /<option value="AO01" selected>AO01<\/option>/.test(a) && /— chọn mã rập —/.test(a) && !/không có trong danh mục/.test(a), 'có danh mục ⇒ ô chọn, mã hiện tại được chọn sẵn');
      const b = chay(dm, 'sd-e-marap', 'CU-99');
      ok(/<option value="CU-99" selected>CU-99 \(không có trong danh mục\)<\/option>/.test(b), 'mã cũ không có trong danh mục ⇒ vẫn giữ, ghi rõ');
      ok(/<option value="BH7T065X">BH7T065X — Bộ bé gái<\/option>/.test(chay(dm, 'sd-marap', '')), 'nhãn option = mã — loại hàng');
      ok(/^<select class="sd-marap"><option value="">— chọn mã rập —<\/option><\/select>$/.test(chay([], 'sd-marap', '')), 'danh mục trống ⇒ ô chọn chỉ có dòng trống (không gõ tay — tạo mã ở Danh mục mã rập)');
    }
  }

  console.log('\n=== v11.50 — nút 🖼️ Xem: ảnh to + mã rập, chi tiết, ghi chú DƯỚI ảnh ===');
  {
    ok(/class="btn small act-xem"/.test(fFe) && /disabled title="Chưa có ảnh"/.test(fFe), 'cột Thao tác có nút 🖼️ Xem; chưa có ảnh thì mờ (không ẩn — người dùng biết là có nút)');
    ok(/\.act-xem'\)\.forEach\(b => b\.addEventListener\('click'/.test(fFe) && /if \(r\) xemAnhMaRap\(r\);/.test(fFe) && /function xemAnhMaRap\(r\)/.test(fFe), 'bấm Xem ⇒ xemAnhMaRap(dòng)');
    const m = fFe.match(/function xemAnhMaRap\(r\) \{[\s\S]*?\n  \}\n/);
    ok(!!m, 'cắt được thân xemAnhMaRap');
    if (m) {
      const t = m[0];
      const vt = (s) => t.indexOf(s);
      ok(vt('id="mrXemAnh"') > 0 && vt('${esc(r.MaRap)}</div>') > vt('id="mrXemAnh"') && vt('Chi tiết:') > vt('${esc(r.MaRap)}</div>') && vt('Ghi chú:') > vt('Chi tiết:'), '🔴 thứ tự trên hộp: ẢNH trước, rồi MÃ RẬP, chi tiết, ghi chú ở DƯỚI ảnh (đúng lời Nguyen)');
      ok(/r\.TenNhom \|\| ''/.test(t) && /r\.TenTheKho \? ' · '/.test(t), 'dưới mã rập có loại hàng · thẻ kho');
      ok(/class="mr-xem-nho"/.test(t) && /id="mrXemTruoc"/.test(t) && /id="mrXemSau"/.test(t) && /ArrowLeft/.test(t) && /ArrowRight/.test(t), 'nhiều ảnh: dải ảnh nhỏ, nút ‹ ›, phím ← →');
      ok(/i = \(\(j % ds\.length\) \+ ds\.length\) % ds\.length;/.test(t), 'chuyển ảnh vòng tròn (qua ảnh cuối về ảnh đầu, không âm)');
      ok(/anh\.addEventListener\('click', \(\) => xemAnh\(ds\[i\]\.url/.test(t), 'bấm ảnh to ⇒ phóng toàn màn bằng xemAnh (dùng chung, không viết lightbox mới)');
      ok(/document\.removeEventListener\('keydown', phim\)/.test(t) && /if \(!document\.body\.contains\(modal\)\)/.test(t), 'gỡ listener phím khi đóng hộp (kể cả đóng bằng ✕ / Esc)');
      ok(/white-space:pre-wrap/.test(t), 'chi tiết / ghi chú giữ xuống dòng');
    }
    const fI = doc('frontend', 'index.html'), fM = doc('frontend', 'm.html');
    const vI = (fI.match(/module\.marap\.js\?v=([\d.]+)/) || [])[1], vM = (fM.match(/module\.marap\.js\?v=([\d.]+)/) || [])[1];
    ok(vI && vI === vM && vI !== '11.39', 'index.html + m.html cùng ?v= cho module.marap.js, đã bump khỏi 11.39 (' + vI + ')');
  }

  /* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
  const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
            + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
  [['marap.js', fR], ['nenAnh.js', fN], ['module.marap.js', fFe], ['migration_v937.sql', mig], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
    .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

  console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
  process.exit(loi ? 1 : 0);
})().catch(e => { console.error('VO: ' + (e && e.stack || e)); process.exit(1); });
