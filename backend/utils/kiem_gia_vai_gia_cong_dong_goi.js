/* ================================================================================================
   Bộ kiểm v10.97 — LỆNH GIAO GIA CÔNG ĐÓNG GÓI: TIỀN VẢI LẤY TỪ PHIẾU XUẤT KHO

   Nguyen 21/12/2026: *"những lệnh sx mà tích vào gia công đóng gói giá vải lấy từ phiếu xuất kho
   để tính"* → *"lấy số lượng vải xuất nhân giá thành để ra chi phí vải của lệnh đó"*
   → và chốt: *"chỉ lệnh sx tích cờ gia công đóng gói. còn 2 cờ nhà làm, gia công ĐỂ NGUYÊN."*

   BỐN THỨ BỘ KIỂM NÀY CANH — hỏng cái nào cũng là LỖI TIỀN, mà tiền thì chảy vào GiaVonHangHoa:

   (1) ĐƯỜNG CŨ KHÔNG ĐƯỢC ĐỤNG. `sqlVaiSoCat` phải giữ nguyên văn bản đang chạy: không lọc
       LaTraNCC, không dùng biểu thức KG/mét. Anh dặn "2 cờ kia để nguyên" — sửa thêm ở đó là đổi
       giá thành của lệnh nhà làm / gia công đang chạy mà không ai yêu cầu.

   (2) CHỈ MỘT CỜ. `laDongGoi` chỉ đọc DaGiaoGiaCongDongGoi, KHÔNG OR với DaGiaoNhaLam /
       DaGiaoGiaCong. OR vào là kéo cả lệnh hai kênh kia sang nguồn số mới.

   (3) ĐỌC CỜ TỪ CSDL, KHÔNG TỪ `order`. tinhGiaThanh() được gọi từ NĂM nơi, mỗi nơi nạp `order`
       bằng một câu SELECT khác nhau — có nơi không lấy cột này. Dựa vào `order` là nhánh mới im
       lặng không chạy ở vài đường (CLAUDE.md §0.1-1).

   (4) MÀN HÌNH PHẢI NÓI RA. Đổi nguồn tiền mà bảng vẫn ghi "Vải theo từng cây đã cắt" thì người
       xem không có cách nào biết vì sao con số khác hôm qua.

   Chạy:  cd backend && node utils/kiem_gia_vai_gia_cong_dong_goi.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');

/* Đọc HẾT file ở ĐẦU (CLAUDE.md §2) — khai const giữa file rồi dùng ở mục trên là TDZ. */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.readFileSync(path.join(GOC, ...p), 'utf8');

const rQ = doc('backend', 'routes', 'qlsx.js');
const fQ = doc('frontend', 'js', 'module.qlsx.js');
const idx = doc('frontend', 'index.html');
const m = doc('frontend', 'm.html');
const mig932 = doc('database', 'migration_v932.sql');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const cmpV = (a, b) => {
  const A = String(a || 0).split('.').map(Number), B = String(b || 0).split('.').map(Number);
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d; }
  return 0;
};
/* Cắt đúng thân của một template literal `const <ten> = ` ... `;` để soi riêng từng câu SQL. */
const catSql = (ten) => {
  const d = rQ.indexOf('const ' + ten + ' = `');
  if (d < 0) return null;
  const a = d + ('const ' + ten + ' = `').length;
  const b = rQ.indexOf('`;', a);
  return b < 0 ? null : rQ.slice(a, b);
};
const sqlCu = catSql('sqlVaiSoCat');
const sqlMoi = catSql('sqlVaiPhieuXuat');

console.log('=== 1. Đường CŨ (sổ cắt) KHÔNG ĐƯỢC ĐỤNG — "2 cờ nhà làm, gia công để nguyên" ===');
ok(!!sqlCu, 'tách được câu SQL đường cũ (sqlVaiSoCat)');
ok(!!sqlCu && sqlCu.indexOf('TienDoCatChiTietCay') >= 0, 'đường cũ vẫn đi từ sổ cắt');
ok(!!sqlCu && sqlCu.indexOf('SUM(ct.KGXuat)') >= 0,
   '🔴 nhánh lùi của đường cũ vẫn là SUM(ct.KGXuat) nguyên văn — KHÔNG đổi sang biểu thức KG/mét');
ok(!!sqlCu && sqlCu.indexOf('dkKhongTra') < 0,
   '🔴 đường cũ KHÔNG lọc LaTraNCC — giữ đúng hành vi đang chạy, không sửa lén giá thành lệnh cũ');
ok(!!sqlCu && sqlCu.indexOf('luongXuat') < 0, '🔴 đường cũ không dùng biểu thức lượng xuất mới');

console.log('\n=== 2. Đường MỚI (phiếu xuất kho) ===');
ok(!!sqlMoi, 'có câu SQL riêng cho lệnh đóng gói (sqlVaiPhieuXuat)');
ok(!!sqlMoi && sqlMoi.indexOf('PhieuXuatVaiChiTiet') >= 0 && sqlMoi.indexOf('TienDoCatChiTietCay') < 0,
   '🔴 đi THẲNG từ phiếu xuất kho, không qua sổ cắt');
ok(!!sqlMoi && sqlMoi.indexOf('${dkKhongTra}') >= 0,
   '🔴 loại phiếu TRẢ NHÀ CUNG CẤP — vải trả lại NCC không phải vải đã dùng');
ok(!!sqlMoi && sqlMoi.indexOf('${luongXuat}') >= 0, 'lượng xuất quy đúng đại lượng của đơn giá (KG hay mét)');
ok(/const luongXuat = \(coDVTGia && coMetXuat\)/.test(rQ)
   && /CASE WHEN pn\.DonViTinhGia = N'Met' THEN ISNULL\(ct\.SoMet, 0\) ELSE ISNULL\(ct\.KGXuat, 0\) END/.test(rQ),
   '🔴 vải mua theo MÉT nhân số mét, mua theo KG nhân KG — cùng luật với utils/tienVaiNhap.js');
ok(/coCotQLSX\(pool, 'PhieuXuatVai', 'LaTraNCC'\)/.test(rQ) && /coCotQLSX\(pool, 'PhieuXuatVaiChiTiet', 'SoMet'\)/.test(rQ),
   'dò cột TRƯỚC khi đưa vào câu SQL — máy chủ chưa chạy migration thì lùi, không "Invalid column name" (§0.1-3)');
ok(!!sqlMoi && sqlMoi.indexOf('vc.DonGiaNhap') >= 0 && /const dg = dgHang \+ dgPhi;/.test(rQ),
   '🔴 ĐƠN GIÁ vẫn là DonGiaNhap + phí vận chuyển y hệt đường cũ — đổi nguồn LƯỢNG, không đẻ công thức GIÁ thứ hai (§0.2)');

console.log('\n=== 3. Chỉ MỘT cờ, và đọc cờ từ CSDL ===');
ok(/SELECT ISNULL\(DaGiaoGiaCongDongGoi, 0\) AS c FROM DonHangSanXuat WHERE DonHangID = @id/.test(rQ),
   '🔴 đọc cờ bằng câu SQL riêng — KHÔNG phụ thuộc `order` do 5 nơi gọi nạp khác nhau');
ok(/async function lenhDongGoi\(pool, donHangId\)/.test(rQ)
   && /const laDongGoi = await lenhDongGoi\(pool, donHangId\);/.test(rQ)
   && (rQ.split('SELECT ISNULL(DaGiaoGiaCongDongGoi, 0) AS c FROM DonHangSanXuat').length - 1) === 1,
   '🔴 v11.00: câu hỏi "lệnh này có phải đóng gói không" hỏi ở ĐÚNG MỘT chỗ (lenhDongGoi) — không chép câu SQL');
ok(!/laDongGoi[^\n]*DaGiaoNhaLam/.test(rQ) && !/laDongGoi[^\n]*DaGiaoGiaCong\b/.test(rQ),
   '🔴 KHÔNG OR với DaGiaoNhaLam / DaGiaoGiaCong — hai kênh kia giữ nguyên đường cũ');
ok(/coCotQLSX\(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi'\)/.test(rQ),
   'chưa chạy migration_v926 thì coi như không tích, chạy đường cũ — không gãy');

console.log('\n=== 4. Màn hình phải NÓI RA nguồn số ===');
ok(/nguonVai: laDongGoi \? 'phieuxuat' : 'socat',/.test(rQ), 'máy chủ trả nguonVai cho màn hình');
ok(/d\.nguonVai === 'phieuxuat' \? '1\. Vải theo PHIẾU XUẤT KHO'/.test(fQ),
   '🔴 tiêu đề bảng đổi theo — không còn ghi "đã cắt" trong khi số lấy từ phiếu xuất');
ok(/d\.nguonVai === 'phieuxuat' \? 'KG-mét đã xuất' : 'KG-mét dùng'/.test(fQ), 'tên cột đổi theo');
ok(/giao gia công đóng gói<\/b> nên tiền vải/.test(fQ), 'có một dòng giải thích ngay dưới bảng');
ok(/chưa xuất kho KG\/mét nào cho cây này/.test(fQ), 'cảnh báo dòng thiếu số cũng nói đúng nguồn');

console.log('\n=== 5. Chung ===');
const vI = (idx.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
const vM = (m.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
ok(vI === vM && cmpV(vI, '11.01') >= 0, `?v= module.qlsx.js giống nhau và >= 11.01 (index=${vI}, m=${vM})`);
/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng ký tự điều khiển vào chính file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['routes/qlsx.js', rQ], ['module.qlsx.js', fQ], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));


console.log('\n=== 6. v10.99 — SỐ LƯỢNG THÀNH PHẨM GÕ TAY (chỉ lệnh đóng gói) ===');
ok(/const coCotSLTP = await coCotQLSX\(pool, 'DonHangSanXuat', 'SLThanhPham'\);/.test(rQ),
   'dò cột SLThanhPham trước — chưa chạy migration_v932 thì lùi về chuỗi cũ, không gãy');
ok(/if \(laDongGoi && coCotSLTP\) \{/.test(rQ),
   '🔴 CHỈ đọc số gõ tay khi lệnh có cờ đóng gói — lệnh nhà làm / gia công không đụng tới');
ok(/const slDungTinh = slNhapKho > 0 \? slNhapKho : \(slGoTay > 0 \? slGoTay : slCat\);/.test(rQ),
   '🔴 thứ tự ưu tiên: phiếu nhập kho / QC > số gõ tay > SL cắt — chứng từ luôn thắng số gõ tay');
ok(!/slNhapKho = slGoTay/.test(rQ) && !/slNhapKho \+= slGoTay/.test(rQ),
   '🔴 KHÔNG nhét số gõ tay vào slNhapKho — nếu nhét thì donViSLDungTinh bật lên và số gõ tay lặng lẽ thành căn cứ ghi GiaVonHangHoa');
ok(/donViSLDungTinh: \(slNhapKho > 0 && mauSoTinCay\) \? 'Cái' : null,/.test(rQ),
   'cờ quyết định CÓ ghi giá vốn hay không giữ nguyên công thức cũ');
ok(/SL thành phẩm GÕ TAY \(lệnh giao gia công đóng gói/.test(rQ),
   'nguonSL tự nhận là số gõ tay — người đọc biết con số chưa có chứng từ nào đỡ');
ok(/router\.put\('\/giathanh\/:maDH\/slthanhpham', requireAuth, requirePermission\('QLSX', 'edit'\), requireChucNang\('QLSX', 'giathanh'\)/.test(rQ),
   'route lưu gác đúng quyền như các route giá thành khác');
ok(/chưa có cột SLThanhPham nên chưa lưu được\. Chạy: sqlcmd/.test(rQ),
   '🔴 chưa chạy migration thì route NÓI RÕ phải chạy file nào kèm câu lệnh (§0.1-3)');
ok(/Ô này chỉ dùng cho lệnh có tích "Giao gia công đóng gói"/.test(rQ),
   '🔴 lệnh kênh khác gọi route này thì bị từ chối kèm lý do — không ghi bừa vào cột');
ok(/const trong = \(v == null \|\| String\(v\)\.trim\(\) === ''\);/.test(rQ) && /\.input\('sl', sql\.Decimal\(12, 2\), n\)/.test(rQ),
   'ô trống ghi NULL (xoá số), không ghi 0 — "0" và "chưa khai" là hai nghĩa khác nhau');
ok(/function oSLThanhPhamHtml\(d, choIn\)/.test(fQ) && /if \(choIn \|\| d\.nguonVai !== 'phieuxuat'\) return '';/.test(fQ),
   'màn hình: ô nhập chỉ hiện cho lệnh đóng gói, và KHÔNG hiện ở bản in');
ok(/migration_v932\.sql/.test(fQ), 'thiếu cột thì màn hình chỉ thẳng câu lệnh phải chạy');
ok(/đã có phiếu nhập kho<\/b>/.test(fQ),
   '🔴 đã có phiếu nhập kho thì màn NÓI RÕ số gõ tay không được dùng nữa — không để người dùng tưởng mình đang điều khiển mẫu số');
ok(/closeModal\(\); openGiaThanhModal\(maDH, perm\);/.test(fQ),
   'lưu xong mở lại modal để mọi con số tính lại từ máy chủ, không tự sửa số trên màn');
ok(/migration_v932/.test(mig932) && /ALTER TABLE dbo\.DonHangSanXuat ADD SLThanhPham DECIMAL\(12, 2\) NULL;/.test(mig932)
   && /IF COL_LENGTH\('dbo\.DonHangSanXuat', 'SLThanhPham'\) IS NULL/.test(mig932),
   'migration_v932 có cổng gác COL_LENGTH, cột NULL, chạy lại lần hai không nổ');
ok(!/\/\*/.test(mig932.slice(mig932.indexOf('SET NOCOUNT ON'))),
   '🔴 phần chạy của file SQL chỉ dùng chú thích "--", không có chú thích khối (bài học v10.82)');


console.log('\n=== 7. v11.00 — LỆNH ĐÓNG GÓI: KHO NHẬP BỎ ĐỐI CHIẾU VỚI SỔ CẮT ===');
ok(/if \(await lenhDongGoi\(pool, id\)\) return false;/.test(rQ),
   '🔴 lenhCatONha trả FALSE cho lệnh đóng gói ⇒ kiemTranSauCat bỏ qua, danh sách màu lấy từ khai tay');
ok(/OR LÚC ĐỌC, KHÔNG ghi đè cột CatONha/.test(rQ),
   '🔴 OR lúc ĐỌC — không ghi đè cột CatONha (bài học v10.68: bỏ tích đóng gói thì CatONha không được mắc kẹt ở 0)');
ok((rQ.split('UPDATE DonHangSanXuat SET CatONha').length - 1) === 1
   && rQ.indexOf('UPDATE DonHangSanXuat SET CatONha') > rQ.indexOf('async function ghiCatONha'),
   '🔴 chỉ có ĐÚNG MỘT câu UPDATE CatONha và nó nằm trong ghiCatONha() (người dùng tự bấm) — cờ đóng gói không bóp cột đó');
ok(/if \(!\(await lenhCatONha\(pool, donHangId\)\)\) return \[\];/.test(rQ),
   'cổng trần sau cắt vẫn đi qua ĐÚNG lenhCatONha — một cửa, không có đường vòng thứ hai');
ok(/const laDongGoiDong = Number\(o\.DaGiaoGiaCongDongGoi\) === 1;/.test(rQ)
   && /o\.ConPhaiCat = catONha && !laDongGoiDong && soSoDo >= 2 && daCat < soSoDo;/.test(rQ),
   '🔴 danh sách lệnh KHÔNG treo badge "còn phải cắt" cho lệnh đóng gói, và tổ cắt không bị kéo vào bộ lọc');
ok(/Đọc TỪ CỘT đã SELECT sẵn \(không gọi lenhDongGoi\)/.test(rQ),
   'vòng lặp trên cả danh sách đọc từ cột đã SELECT — không gọi hàm dò từng dòng (N câu SQL cho một màn)');
ok(/khongCatONhaViDongGoi: laDongGoiLenh \? 1 : 0,/.test(rQ), 'máy chủ nói cho màn hình biết LÝ DO không có sổ cắt');
ok(/const khongCatViDongGoi = Number\(detail\.khongCatONhaViDongGoi\) === 1;/.test(fQ)
   && /Muốn có đối chiếu thì bỏ tích <b>Giao gia công đóng gói<\/b>/.test(fQ),
   '🔴 băng báo trên màn khuyên ĐÚNG việc: lệnh đóng gói thì bỏ tích đóng gói, KHÔNG phải đi tích lại "Cắt ở nhà" (tích lại cũng vô ích)');
ok(/Kho nhập không đối chiếu số lượng với sổ cắt<\/b>/.test(fQ), 'băng báo nói thẳng điều người dùng vừa yêu cầu');
/* 🔴 v11.01 — LOP CHAN O MAN HINH cung phai bo qua. v10.85 bo chan o MAY CHU va doi o "Con lai"
   thanh "—", nhung QUEN chanVuotSoCat() ⇒ man hinh hien "—" ma bam Luu van bi chan "chi con 0".
   Nguyen gui anh dung canh do. Mot co (mauTuKhaiTay), mot cau tra loi o CA HAI noi. */
ok((() => {
  const a = fQ.indexOf('function chanVuotSoCat(chiTietMau, ma) {');
  const b = fQ.indexOf('if (mauTuKhaiTay) return true;', a);
  return a >= 0 && b > a && (b - a) < 2000;   // nam NGAY trong than ham, khong phai cho khac
})(),
   '🔴 chanVuotSoCat() bỏ qua khi lệnh KHÔNG có sổ cắt — không thì máy chủ cho ghi mà trình duyệt vẫn chặn "chỉ còn 0"');
ok(fQ.indexOf('if (mauTuKhaiTay) return true;') < fQ.indexOf('const vuot = Array.from(theoKhoa.values())'),
   'câu bỏ qua đứng TRƯỚC mọi tính toán trần — không tính rồi mới bỏ');

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
