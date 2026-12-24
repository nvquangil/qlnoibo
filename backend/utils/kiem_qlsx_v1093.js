/* ================================================================================================
   Bộ kiểm v10.93 — SỬA SƠ ĐỒ Ở KỸ THUẬT THÌ BẢN GHI SAU ĐỔI THEO + CÓ LỊCH SỬ

   Nguyen 16/12/2026: *"khi công đoạn kỹ thuật thao tác sửa sơ đồ đã lưu ví dụ sửa mã rập thì các bản
   ghi sau liên quan đến lệnh đó cũng thay đổi theo ví dụ như thông số kỹ thuật, mô tả bản in, btp…
   và lịch sử ghi từ mã rập nào sang mã rập nào hoặc sửa cái gì"*

   Chạy:  cd backend && node utils/kiem_qlsx_v1093.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');

const GOC = path.resolve(__dirname, '..', '..');
const doc = (p) => fs.readFileSync(path.join(GOC, p), 'utf8');

const cmpV = (a, b) => {
  const A = String(a || 0).split('.').map(Number), B = String(b || 0).split('.').map(Number);
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d; }
  return 0;
};

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };

const qlsx = doc('backend/routes/qlsx.js');
const fe = doc('frontend/js/module.qlsx.js');
const mig = doc('database/migration_v931.sql');
const idx = doc('frontend/index.html');
const m = doc('frontend/m.html');
const lanToa = require('./lanToaMaRap');

/* ================================================================================================
   1. Hàm so sánh sơ đồ — CHẠY THẬT, không grep
   ================================================================================================ */
console.log('=== 1. soSanhSoDo: biet dung truong nao da doi ===');
const A = { MaRap: 'R1', MetSoDoDai: 5, KhoVaiSoDo: 1.5, Kieu: 'Chinh', GhiChu: '' };
let d = lanToa.soSanhSoDo(A, { ...A, MaRap: 'R2' });
ok(d.length === 1 && d[0].truong === 'MaRap' && d[0].cu === 'R1' && d[0].moi === 'R2',
   'đổi mã rập ⇒ đúng 1 trường, ghi được từ "R1" sang "R2"', JSON.stringify(d));
ok(d[0].nhan === 'Mã rập', 'có nhãn tiếng Việt của trường (màn hình không tự chế bản thứ hai)');
ok(lanToa.soSanhSoDo(A, { ...A }).length === 0, 'không đổi gì ⇒ không ghi vết rỗng');
d = lanToa.soSanhSoDo(A, { ...A, MaRap: 'R2', GhiChu: 'sua lai' });
ok(d.length === 2, 'đổi hai trường ⇒ hai dòng vết riêng (biết "sửa cái gì", không gộp một cục)');
ok(lanToa.soSanhSoDo({ MaRap: ' R1 ' }, { MaRap: 'R1' }).length === 0,
   'chỉ khác khoảng trắng thừa ⇒ KHÔNG coi là sửa (không đẻ vết rác)');
ok(lanToa.soSanhSoDo(null, { MaRap: 'R9' }).length === 1, 'bản ghi trước là null (thêm mới) vẫn so được, không ném lỗi');

/* ================================================================================================
   2. Năm bảng bản sao — khai MỘT chỗ, và KHÔNG có thẻ kho
   ================================================================================================ */
console.log('\n=== 2. Nam bang ban sao ===');
const ten = lanToa.BANG_BAN_SAO.map(b => b.bang);
ok(ten.length === 5, `khai đúng 5 bảng (thấy ${ten.length})`, ten.join(', '));
['TaiLieuKyThuatChung', 'TaiLieuThongSoDo', 'TaiLieuThongKeChiTiet', 'TaiLieuMoTaSanPham', 'BangKeBanThanhPham']
  .forEach(t => ok(ten.includes(t), `có ${t}`));
ok(!ten.includes('TheKhoHangHoa'),
   '🔴 KHÔNG đụng TheKhoHangHoa — mã hàng kho đã in mã vạch, đã vào phiếu nhập/xuất/bán, đổi là không hoàn lại được');
ok(/TheKhoHangHoa/.test(doc('backend/utils/lanToaMaRap.js')),
   'và lý do KHÔNG đụng thẻ kho được ghi thẳng trong mã, không để người sau "tiện tay" thêm vào');

/* ================================================================================================
   3. Luật ghi đè: chỉ đổi bản sao ĐANG BÁM THEO mã rập của lệnh
   ================================================================================================ */
console.log('\n=== 3. Luat ghi de (v10.94: bam Luu la ghi het) ===');
const src = doc('backend/utils/lanToaMaRap.js');
/* 🔴 PHEP KIEM NGUOC. v10.93 chi doi dong dang mang dung ma rap lien truoc; chay that cap nhat duoc
   0 dong va bao "5 giu ma rieng" moi lan (ho so lap tu truoc nen mang mot ma cu hon nua). Nguyen chot
   16/12/2026: "Chi can khi bam nut luu la ghi het cac bang co lien quan". Hai phep duoi bao dam luat
   cu da bien mat VE MAT CU PHAP, khong phai chi doi cau chu. */
ok(!/LTRIM\(RTRIM\(MaHang\)\) = @cu/.test(src),
   '🔴 KHÔNG còn so khớp với mã rập cũ — bấm Lưu là ghi hết (luật v10.93 cập nhật được 0 dòng)');
ok(!/if \(vCu === vMoi\) return out;/.test(src),
   '🔴 bỏ chặn "mã rập không đổi thì thôi" — hồ sơ cũ có thể đang giữ mã cũ hơn cả giá trị hiện tại');
ok(/UPDATE \$\{b\.bang\} SET MaHang = @moi WHERE DonHangID = @id/.test(src),
   'ghi đè MỌI dòng của lệnh, không kèm điều kiện so khớp');
ok(/if \(vMoi === ''\) \{ out\.boQua = 'ma rap moi rong'; return out; \}/.test(src),
   '🔴 chốt an toàn còn lại: mã rập mới RỖNG thì không quét trắng hồ sơ đã in');
ok(/SELECT COUNT\(\*\) AS n FROM \$\{b\.bang\}/.test(src) && /out\.ghiDe \+= gd/.test(src),
   'ĐẾM TRƯỚC khi ghi số bản ghi mang mã khác sắp bị ghi đè — phần không lấy lại được, phải báo ra');
ok(src.indexOf("SELECT COUNT(*) AS n FROM ${b.bang}") < src.indexOf('UPDATE ${b.bang} SET MaHang'),
   'câu ĐẾM phải đứng TRƯỚC câu UPDATE — đếm sau thì luôn ra 0');
ok(/catch \(e\) \{\s*\/\* Bảng thiếu cột/.test(src) || /} catch \(e\) \{/.test(src),
   'bảng thiếu ở bản cài cũ ⇒ bỏ qua bảng đó, các bảng khác vẫn chạy');

/* ================================================================================================
   4. Nối vào CẢ BA đường đổi sơ đồ: thêm / sửa / xoá
   ================================================================================================ */
console.log('\n=== 4. Noi vao ca ba duong doi so do ===');
/* 🔴 Phải nạp AN TOÀN, không `require` cứng: thiếu file trên máy chủ là MODULE_NOT_FOUND ném ngay lúc
   nạp mô-đun ⇒ server.js không khởi động ⇒ pm2 restart vòng lặp ⇒ SẬP TOÀN HỆ THỐNG (đã xảy ra thật
   16/12/2026). Luật CLAUDE.md §0.1-4: thiếu file thì lùi về hành vi cũ + báo một dòng. */
ok(/let lanToaMaRap = null;/.test(qlsx) && /lanToaMaRap = require\('\.\.\/utils\/lanToaMaRap'\);/.test(qlsx),
   'qlsx.js nạp util dùng chung');
ok(/try \{\s*lanToaMaRap = require\('\.\.\/utils\/lanToaMaRap'\);\s*\} catch \(e\) \{/.test(qlsx),
   '🔴 nạp trong try/catch — thiếu file KHÔNG làm sập server');
ok(/if \(!lanToaMaRap\) return null;/.test(qlsx), 'nhánh thêm/xoá: thiếu util ⇒ lùi về hành vi cũ');
ok(/if \(!lanToaMaRap\) throw new Error\('chua copy utils\/lanToaMaRap\.js'\);/.test(qlsx),
   'nhánh sửa: thiếu util ⇒ vẫn sửa được sơ đồ, chỉ không lan toả');
ok(/if \(!lanToaMaRap \|\| !\(await lanToaMaRap\.coBangNhatKy\(pool\)\)\)/.test(qlsx),
   'route lịch sử: thiếu util ⇒ trả coBang=false, không ném lỗi');
ok((qlsx.match(/maRapTruoc = await maRapCuaDon\(pool, sql, order\.DonHangID\)/g) || []).length === 3,
   'chụp mã rập TRƯỚC ở cả 3 route (thêm / sửa / xoá) — lấy sau là đã mất giá trị cũ');
ok(/lanToaMaRap\.lanToa\(pool, sql, order\.DonHangID, maRapTruoc, maRapSau\)/.test(qlsx), 'nhánh SỬA có gọi lan toả');
/* v10.94: hai nhánh phải gọi lan toả VÔ ĐIỀU KIỆN. Còn sót `if (maRapTruoc !== maRapSau)` đứng trước
   lời gọi là lại rơi về hành vi cũ: bấm Lưu mà mã không đổi thì hồ sơ cũ vẫn giữ mã cũ. */
ok(!/if \(maRapTruoc !== maRapSau\) lt = await/.test(qlsx),
   '🔴 nhánh SỬA gọi lan toả kể cả khi mã rập không đổi');
ok(!/if \(maRapTruoc === maRapSau\) return null;/.test(qlsx),
   '🔴 nhánh THÊM/XOÁ cũng không chặn sớm khi mã rập không đổi');
ok(/hanhDong: 'dongbo'/.test(qlsx),
   'bấm Lưu không đổi trường nào mà vẫn ghi lại hồ sơ ⇒ có một dòng vết "Đồng bộ"');
ok(/_lanToaSauKhiDoiSoDo\(pool, order, maRapTruoc, req, 'them', null\)/.test(qlsx), 'nhánh THÊM có gọi lan toả');
ok(/_lanToaSauKhiDoiSoDo\(pool, order, maRapTruoc, req, 'xoa', req\.params\.id\)/.test(qlsx), 'nhánh XOÁ có gọi lan toả');
ok(/lan toa\/ghi vet sua so do loi \(so do VAN da sua xong\)/.test(qlsx),
   '🔴 lan toả hỏng KHÔNG làm hỏng việc sửa sơ đồ vừa thành công (CLAUDE.md §0.1-4)');
ok(/router\.get\('\/orders\/:maDH\/sodo-lichsu'/.test(qlsx), 'có route đọc lịch sử');
ok(/coBang: false, rows: \[\]/.test(qlsx),
   'chưa chạy migration_v931 ⇒ trả cờ coBang=false để màn nói rõ, không im lặng như thể chưa ai sửa gì');

/* ================================================================================================
   5. Migration
   ================================================================================================ */
console.log('\n=== 5. migration_v931 ===');
ok(/IF OBJECT_ID\('dbo\.DonHangSoDoNhatKy', 'U'\) IS NULL/.test(mig), 'tạo bảng có guard (chạy lại không lỗi)');
['DonHangID', 'SoDoID', 'HanhDong', 'TruongDuLieu', 'GiaTriCu', 'GiaTriMoi', 'SoBanGhiLanToa', 'SoBanGhiGiuNguyen', 'NguoiSuaID', 'ThoiGian']
  .forEach(c => ok(new RegExp('\\b' + c + '\\b').test(mig), `bảng có cột ${c}`));
ok(/ON DELETE CASCADE/.test(mig), 'xoá lệnh thì vết đi theo, không để rác mồ côi');
ok(/NOT EXISTS \(SELECT 1 FROM sys\.indexes WHERE name = 'IX_DonHangSoDoNhatKy_DonHang'\)/.test(mig),
   'tạo index có guard');

/* ================================================================================================
   6. Màn hình
   ================================================================================================ */
console.log('\n=== 6. Man hinh ===');
ok(/async function napLichSuSoDo\(box\)/.test(fe), 'có hàm nạp lịch sử');
ok(/function nhanLanToa\(kq\)/.test(fe), 'có hàm dựng câu báo "đã cập nhật N bản ghi"');
/* Đếm LỜI GỌI (`+ nhanLanToa(kq)`), không đếm chuỗi trần — chuỗi trần dính luôn dòng `function
   nhanLanToa(kq) {` nên ra 4 và báo sai. */
ok((fe.match(/\+ nhanLanToa\(kq\)/g) || []).length === 3,
   'cả 3 thao tác (thêm / sửa / xoá) đều báo kết quả lan toả cho người dùng');
/* v10.94: nay ghi het, nen con so phai BAO RA doi nghia — tu "bao nhieu dong KHONG doi" thanh
   "bao nhieu dong truoc do mang ma khac va vua bi GHI DE". Do la phan khong lay lai duoc. */
ok(/bản ghi trước đó mang mã khác, đã bị ghi đè/.test(fe),
   '🔴 nói rõ số bản ghi vừa bị GHI ĐÈ — phần không lấy lại được, không được im lặng');
ok(/lt\.boQua === 'ma rap moi rong'/.test(fe),
   'lệnh chưa có mã rập ⇒ màn nói rõ hồ sơ giữ nguyên, không im lặng bỏ qua');
ok(/chưa chạy <b>migration_v931\.sql<\/b>/.test(fe), 'chưa chạy migration ⇒ màn nói rõ, không giấu');
/* Khong ghim nguyen van ca cau: v10.94 da chen them chu "van" vao giua. Kiem HAI manh roi nhau. */
ok(/Thẻ kho hàng hoá/.test(fe) && /KHÔNG đổi<\/b>/.test(fe),
   'màn nói rõ thẻ kho cố ý không đổi theo');
ok(/bấm <b>Lưu sơ đồ<\/b> là <b>ghi hết<\/b>/.test(fe),
   '🔴 màn giải thích LUẬT MỚI cho người dùng — đổi hành vi mà không nói là người ta tưởng máy hỏng');
ok(/<th>Từ<\/th><th>Sang<\/th>/.test(fe), 'bảng lịch sử có cột Từ và Sang (đúng yêu cầu "từ mã rập nào sang mã rập nào")');

/* ================================================================================================
   7. Chung
   ================================================================================================ */
console.log('\n=== 7. Chung ===');
const vIdx = (idx.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
const vM = (m.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
ok(vIdx === vM && cmpV(vIdx, '10.95') >= 0, `?v= module.qlsx.js giống nhau và >= 10.95 (index=${vIdx}, m=${vM})`);

const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
/* v10.95: thêm frontend/js/module.qlsx.js và routes/hrm.js vào danh sách. Cả hai TỪNG có ký tự
   điều khiển GÕ THẲNG vào mã nguồn — module.qlsx.js ở dấu ngăn chuỗi tìm của lệnh SX, hrm.js ở hai
   khối chú thích tham chiếu. Ký tự thô biến mất LẶNG LẼ khi file đi qua trình soạn thảo khác hoặc bị
   chuẩn hoá ⇒ hành vi đổi mà không ai biết vì sao. (Chưa có bộ kiểm riêng cho hrm.js nên gửi nhờ ở đây.) */
[['routes/qlsx.js', qlsx], ['routes/hrm.js', doc('backend/routes/hrm.js')],
 ['frontend/js/module.qlsx.js', fe], ['utils/lanToaMaRap.js', src], ['migration_v931.sql', mig],
 ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]].forEach(([t, s]) =>
  ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển`));

/* Phép kiểm DƯƠNG đi kèm (CLAUDE.md §2: kiểm CÁI MỚI CÓ MẶT, đừng chỉ kiểm cái cũ vắng):
   dấu ngăn phải DỰNG BẰNG String.fromCharCode và chuoiTim phải dùng chính hằng đó. Thiếu hai
   phép này thì phép kiểm ÂM ở trên vẫn XANH khi ai đó lỡ xoá hẳn dấu ngăn — lúc đó các trường
   dính liền nhau, gõ "thunxanh" khớp nhầm "Áo thun" + "Xanh" nằm cạnh nhau. */
ok(/const NGAN = ' ' \+ String\.fromCharCode\(1\) \+ ' ';/.test(fe),
   'module.qlsx.js khai NGAN bằng String.fromCharCode(1) — không gõ ký tự điều khiển thô');
ok(/\.join\(NGAN\)\)/.test(fe),
   'chuoiTim() dùng hằng NGAN làm dấu ngăn giữa các trường');

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
