/* ==================================================================================================
   Bộ kiểm v11.09 — GIÁ BÁN TÍNH TỪ GIÁ THÀNH, NHIỀU CỘT THEO NHÓM KHÁCH

   Nguyen 22/12/2026: *"thêm phần tính giá bán từ giá thành sản phẩm … nhiều cột giá cho từng loại
   khách hàng, cách tính lấy giá vốn * % (tự gõ) … có thể thêm cột so sánh lãi xuất"*

   🔴 BA THỨ BỘ KIỂM NÀY CANH:

   (1) GIÁ VỐN KHÔNG ĐƯỢC NHIỄM. `GiaThanhCat` (chia SỔ CẮT) chỉ để BÁO GIÁ. Nó nằm ngay cạnh
       `GiaThanhChot` trong cùng một bảng nên rất dễ bị ai đó JOIN nhầm vào giá vốn / báo cáo lãi lỗ.
       v10.76 đã đo: chia sổ cắt làm giá thành THẤP hơn thực tế đúng bằng tỉ lệ hỏng.

   (2) MỘT CÔNG THỨC, MỘT CHỖ. Giá bán hiện ở danh sách, sẽ còn ra bản in và Excel. Phép nhân phải
       nằm ở utils/giaBanTheoNhom.js và CHỈ ở đó — frontend không được có phép nhân nào
       (bài học v9.86: phải-thu-khách lệch 640 triệu vì "một công thức, nhiều màn chép tay").

   (3) SỐ PHẢI ĐÚNG. Chạy THẬT công thức: làm tròn, hai cách tính lãi, bán dưới giá vốn, và cái bẫy
       lớn nhất — lãi phải so với GIÁ VỐN THẬT, không so với chính giá gốc vừa nhân %.

   Chạy:  cd backend && node utils/kiem_gia_ban_theo_nhom.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

/* Đọc hết ở ĐẦU (CLAUDE.md §2 — khai const giữa file rồi dùng ở mục trên là TDZ, bộ kiểm sập giữa chừng). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const srcUtil = doc('backend', 'utils', 'giaBanTheoNhom.js');
const srcQlsx = doc('backend', 'routes', 'qlsx.js');
const srcDm = doc('backend', 'routes', 'danhmuc.js');
const srcHd = doc('backend', 'utils', 'hangDoiGiaVon.js');
const srcFeQ = doc('frontend', 'js', 'module.qlsx.js');
const srcFeD = doc('frontend', 'js', 'module.danhmuc.js');
const mig = doc('database', 'migration_v934.sql');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const G = require('./giaBanTheoNhom');

let loi = 0;
const ok = (dung, ten, them) => {
  if (dung) console.log('  [OK] ' + ten);
  else { loi++; console.log('  [SAI] ' + ten + (them ? '  — ' + them : '')); }
};

/* Bỏ chú thích trước khi soi mã: chính các file này có khối ghi chú TRÍCH LẠI câu đang cấm, soi bản
   thô là đỏ oan vĩnh viễn (CLAUDE.md §2 — bẫy đã vấp 4 lần). */
const MO = '/' + '*', DONG = '*' + '/';
function boComment(x) {
  let s = String(x), ra = '', i = 0;
  while (i < s.length) {
    const a = s.indexOf(MO, i);
    if (a < 0) { ra += s.slice(i); break; }
    ra += s.slice(i, a);
    const b = s.indexOf(DONG, a + 2);
    if (b < 0) break;
    i = b + 2;
  }
  return ra.replace(/^\s*\/\/.*$/gm, '');
}

console.log('\n=== 1. CÔNG THỨC GIÁ BÁN (chạy thật) ===');
ok(G.tinhGiaBan(100000, 130) === 130000, 'vốn 100.000 × 130% = 130.000');
ok(G.tinhGiaBan(123456, 130) === 160492.8, 'số lẻ giữ 2 chữ số thập phân', String(G.tinhGiaBan(123456, 130)));
ok(G.tinhGiaBan(123456, 130, 1000) === 160000, 'làm tròn nghìn: 160.492,8 → 160.000', String(G.tinhGiaBan(123456, 130, 1000)));
ok(G.tinhGiaBan(123456, 130, 500) === 160500, 'làm tròn 500 → 160.500', String(G.tinhGiaBan(123456, 130, 500)));
ok(G.tinhGiaBan(100000, 100) === 100000, '100% = đúng bằng giá thành');
ok(G.tinhGiaBan(0, 130) === null, 'chưa có giá thành ⇒ null, KHÔNG ra 0 đồng');
ok(G.tinhGiaBan(null, 130) === null, 'giá thành null ⇒ null');
ok(G.tinhGiaBan(100000, null) === null, 'chưa khai % ⇒ null');
ok(G.tinhGiaBan(100000, 0) === null, '% = 0 ⇒ null, không phải bán 0 đồng');
/* Chia cho 0 ở bước làm tròn là ra Infinity rồi in lên màn thành "∞ đ" — phải tự lùi về không làm tròn. */
ok(G.tinhGiaBan(100000, 130, 0) === 130000, 'làm tròn = 0 ⇒ coi như không làm tròn (không chia cho 0)');
ok(G.tinhGiaBan(100000, 130, -5) === 130000, 'làm tròn âm ⇒ bỏ qua, không ra số vô nghĩa');
ok(Number.isFinite(G.tinhGiaBan(100000, 130, 0)), 'kết quả luôn hữu hạn, không Infinity');

console.log('\n=== 2. HAI CÁCH TÍNH LÃI ===');
ok(G.laiTrenGiaBan(130000, 100000) === 23.08, 'lãi trên GIÁ BÁN: (130−100)/130 = 23,08%', String(G.laiTrenGiaBan(130000, 100000)));
ok(G.laiTrenGiaVon(130000, 100000) === 30, 'lãi trên GIÁ VỐN: (130−100)/100 = 30%', String(G.laiTrenGiaVon(130000, 100000)));
ok(G.laiTrenGiaBan(130000, 100000) !== G.laiTrenGiaVon(130000, 100000),
   'HAI con số KHÁC nhau — đó là lý do Nguyen chốt hiện cả hai');
ok(G.laiTrenGiaBan(80000, 100000) === -25, 'bán dưới vốn ⇒ lãi ÂM, không được giấu', String(G.laiTrenGiaBan(80000, 100000)));
ok(G.laiTrenGiaVon(80000, 100000) === -20, 'bán dưới vốn trên giá vốn ⇒ −20%');
ok(G.laiTrenGiaBan(null, 100000) === null && G.laiTrenGiaVon(130000, 0) === null,
   'thiếu một vế ⇒ null, không chia cho 0');

console.log('\n=== 3. 🔴 LÃI PHẢI SO VỚI GIÁ VỐN THẬT, KHÔNG SO VỚI GIÁ GỐC VỪA NHÂN % ===');
{
  /* Cắt 1.000 / đạt 950. Chi phí 100 triệu.
       giá thành sổ cắt = 100.000   (số đem nhân % → giá bán)
       giá vốn thật     = 105.263   (số nạp vào GiaVonHangHoa)
     Gõ 130% ⇒ bán 130.000. Lãi THẬT trên vốn = (130.000−105.263)/105.263 = 23,5%, KHÔNG phải 30%. */
  const cot = G.cotGiaCua({ NhomKhachHangID: 1, TenNhom: 'Sỉ', PhanTramGiaBan: 130, HienCotGiaBan: 1 });
  const d = G.dongGiaBan(100000, 105263, cot);
  ok(d.giaBan === 130000, 'giá bán vẫn = giá thành SỔ CẮT × 130% = 130.000 (đúng ý Nguyen)', String(d.giaBan));
  ok(d.vonDungTinhLai === 105263, 'mẫu số tính lãi là GIÁ VỐN THẬT 105.263', String(d.vonDungTinhLai));
  ok(d.laiTrenVon === 23.5, '🔴 lãi trên vốn = 23,5% chứ KHÔNG phải 30% — phần hao hụt không bị giấu', String(d.laiTrenVon));
  ok(d.laiTrenVon !== 30, 'nếu lấy giá gốc làm mẫu số thì cột này ra đúng 30% = nhắc lại chính % vừa gõ');
  ok(d.laiTheoTam === false, 'lệnh đã chốt giá vốn ⇒ không phải số tạm');

  const chuaChot = G.dongGiaBan(100000, null, cot);
  ok(chuaChot.laiTrenVon === 30, 'chưa chốt giá vốn ⇒ đành lấy tạm giá gốc ⇒ ra đúng 30%', String(chuaChot.laiTrenVon));
  ok(chuaChot.laiTheoTam === true, '🔴 và PHẢI bật cờ laiTheoTam để màn hình nói ra là số tạm');
}

console.log('\n=== 4. NHÓM NÀO THÀNH CỘT ===');
ok(G.cotGiaCua({ TenNhom: 'A', PhanTramGiaBan: 130, HienCotGiaBan: 1 }) !== null, 'khai % + tích hiện ⇒ thành cột');
ok(G.cotGiaCua({ TenNhom: 'A', PhanTramGiaBan: 130, HienCotGiaBan: 0 }) === null, 'khai % nhưng chưa tích ⇒ KHÔNG thành cột');
ok(G.cotGiaCua({ TenNhom: 'A', HienCotGiaBan: 1 }) === null, 'tích hiện nhưng chưa khai % ⇒ không thành cột trống');
ok(G.cotGiaCua({ TenNhom: 'A', PhanTramGiaBan: 0, HienCotGiaBan: 1 }) === null, '% = 0 ⇒ không thành cột');
ok((G.cotGiaCua({ TenNhom: 'A', PhanTramGiaBan: 85, HienCotGiaBan: 1 }) || {}).duoiGiaVon === true,
   '🔴 % dưới 100 ⇒ gắn cờ duoiGiaVon (gõ 30 thay vì 130 là bán bằng 30% giá vốn)');
ok((G.cotGiaCua({ TenNhom: 'A', PhanTramGiaBan: 130, HienCotGiaBan: 1 }) || {}).duoiGiaVon === false, '130% ⇒ không gắn cờ');
ok(G.cacCotGia([{ TenNhom: 'A', PhanTramGiaBan: 130, HienCotGiaBan: 1 }, { TenNhom: 'B' }]).length === 1,
   'cacCotGia lọc bỏ nhóm chưa khai');
ok(G.cacCotGia(null).length === 0 && G.cacCotGia(undefined).length === 0, 'không có nhóm nào ⇒ mảng rỗng, không ném');

console.log('\n=== 5. 🔴 GIÁ VỐN KHÔNG ĐƯỢC NHIỄM ===');
{
  const qlsxSach = boComment(srcQlsx);
  const hdSach = boComment(srcHd);
  /* `GiaThanhCat` chỉ được xuất hiện trong: hàm ghi (luuGiaThanhCat) và câu đọc của danh sách.
     Không được nằm trong bất kỳ câu nào nhắc tới GiaVonHangHoa. */
  const dongCoCat = qlsxSach.split('\n').filter(d => d.indexOf('GiaThanhCat') >= 0);
  ok(dongCoCat.length > 0, 'qlsx.js có dùng GiaThanhCat', dongCoCat.length + ' dòng');
  ok(dongCoCat.every(d => d.indexOf('GiaVonHangHoa') < 0),
     '🔴 KHÔNG dòng nào vừa nhắc GiaThanhCat vừa nhắc GiaVonHangHoa');
  ok(boComment(doc('backend', 'utils', 'giaVonLenhSX.js')).indexOf('GiaThanhCat') < 0,
     '🔴 giaVonLenhSX.js (đường nạp giá vốn) KHÔNG hề biết tới GiaThanhCat');
  ok(boComment(doc('backend', 'routes', 'baocao.js')).indexOf('GiaThanhCat') < 0,
     '🔴 baocao.js (lãi/lỗ) KHÔNG hề biết tới GiaThanhCat');
  ok(boComment(doc('backend', 'routes', 'nhapkho.js')).indexOf('GiaThanhCat') < 0,
     '🔴 nhapkho.js KHÔNG hề biết tới GiaThanhCat');
  /* Hàng đợi vẫn phải nạp giá vốn bằng giaThanh1SP, không đổi sang số sổ cắt. */
  ok(hdSach.indexOf('gt.giaThanh1SP') >= 0, 'hàng đợi giá vốn VẪN đo bằng giaThanh1SP (chia nhập kho)');
  ok(hdSach.indexOf('gt.giaThanhCat1SP') < 0, '🔴 hàng đợi KHÔNG lấy giaThanhCat1SP làm giá vốn');
}

console.log('\n=== 6. MỘT CÔNG THỨC, MỘT CHỖ ===');
{
  const feSach = boComment(srcFeQ);
  /* Frontend chỉ được VẼ. Tìm dấu hiệu nó tự nhân %: phép chia 100 hoặc nhân phanTram. */
  ok(feSach.indexOf('phanTram / 100') < 0 && feSach.indexOf('phanTram/100') < 0,
     '🔴 module.qlsx.js KHÔNG tự nhân % ra giá bán');
  ok(feSach.indexOf('.phanTram *') < 0 && feSach.indexOf('* c.phanTram') < 0,
     '🔴 module.qlsx.js KHÔNG nhân phanTram với bất cứ gì');
  ok(feSach.indexOf('laiTrenBan') >= 0 && feSach.indexOf('laiTrenVon') >= 0,
     'module.qlsx.js chỉ ĐỌC hai cột lãi máy chủ gửi sang');
  /* Đếm số nơi khai công thức, phải đúng MỘT (§2: kiểm bằng SỐ ĐẾM, không bằng "câu cũ vắng mặt"). */
  const soNoiKhai = ['backend/utils/giaBanTheoNhom.js', 'backend/routes/qlsx.js', 'frontend/js/module.qlsx.js']
    .map(f => boComment(doc(...f.split('/'))))
    .filter(s => /function\s+laiTrenGiaBan/.test(s)).length;
  ok(soNoiKhai === 1, 'công thức lãi khai ở ĐÚNG MỘT file', soNoiKhai + ' nơi');
  ok(/giaBanNhom\.dongGiaBan\(/.test(boComment(srcQlsx)), 'route danh sách gọi util để tính từng ô');
}

console.log('\n=== 7. DÒ CỘT — CSDL CHƯA CHẠY MIGRATION VẪN PHẢI CHẠY ===');
{
  const q = boComment(srcQlsx);
  ok(/coCotQLSX\(pool, 'DonHangSanXuat', 'GiaThanhCat'\)/.test(q), 'dò cột GiaThanhCat trước khi đọc/ghi');
  ok(/coCotQLSX\(pool, 'NhomKhachHang', 'PhanTramGiaBan'\)/.test(q), 'dò cột PhanTramGiaBan trước khi hỏi danh mục');
  ok(/coBangQLSX\(pool, 'NhomKhachHang'\)/.test(q), 'dò cả BẢNG NhomKhachHang (CSDL chưa chạy migration_v903)');
  /* 🔴 crudFactory: cột mới PHẢI khai tuyChon, không thì máy chưa chạy migration bấm Lưu ở danh mục
     Nhóm khách hàng là "Invalid column name" — hỏng cả màn dù người dùng không đụng tới giá (v7.81). */
  const khoiNhom = srcDm.slice(srcDm.indexOf("table: 'NhomKhachHang'"));
  const khoiHet = khoiNhom.slice(0, khoiNhom.indexOf('}));'));
  ['PhanTramGiaBan', 'HienCotGiaBan', 'LamTronGiaBan'].forEach(c => {
    const d = khoiHet.split('\n').find(x => x.indexOf("'" + c + "'") >= 0) || '';
    ok(/tuyChon:\s*true/.test(d), `danhmuc.js: cột ${c} khai tuyChon (máy chưa chạy migration vẫn Lưu được)`, d.trim().slice(0, 70));
  });
}

console.log('\n=== 8. MIGRATION + BUMP ?v= ===');
ok(/COL_LENGTH\('dbo\.NhomKhachHang', 'PhanTramGiaBan'\) IS NULL/.test(mig), 'migration có cổng gác COL_LENGTH');
ok(/ADD PhanTramGiaBan DECIMAL\(9,2\) NULL/.test(mig) && /ADD HienCotGiaBan BIT NULL/.test(mig)
   && /ADD LamTronGiaBan INT NULL/.test(mig), 'ba cột của nhóm khách');
ok(/ADD GiaThanhCat DECIMAL\(14,2\) NULL/.test(mig) && /ADD GiaThanhCatNgay DATETIME2 NULL/.test(mig),
   'hai cột của lệnh SX (số + NGÀY tính — bảng giá phải nói được nó cũ hay mới)');
ok(/NhomKhachHang/.test(mig) && !/CREATE TABLE/.test(mig),
   '🔴 CHỈ THÊM CỘT — không đẻ bảng "loại khách" thứ hai cạnh NhomKhachHang đã có từ v9.77');
/* 🔴 KHÔNG gõ cứng số bản. Bộ kiểm v11.09 ghi cứng '11.09' rồi v11.12 bump lên là nó đỏ oan ngay
   bản sau — đúng bài học v10.74→v10.75 (§5: đổi hành vi thì sửa luôn phép kiểm của bản trước, và
   đổi thành phép kiểm NGƯỢC chứ đừng xoá).
   Bất biến THẬT của §1 là: hai trang phải mang CÙNG MỘT SỐ, và không được tụt lại dưới bản đã giao
   tính năng này (11.09). Số cụ thể là bao nhiêu thì không ai cần biết. */
const SO_TOI_THIEU = [11, 9];
const soBan = (s) => String(s || '0').split('.').map(x => parseInt(x, 10) || 0);
const khongNhoHon = (a, b) => { const x = soBan(a); return x[0] > b[0] || (x[0] === b[0] && (x[1] || 0) >= b[1]); };
['module.qlsx.js', 'module.danhmuc.js'].forEach(f => {
  const mau = new RegExp(f.replace(/\./g, '\\.') + '\\?v=([0-9.]+)');
  const a = (idx.match(mau) || [])[1];
  const b = (mob.match(mau) || [])[1];
  ok(!!a && a === b, `${f}: index.html và m.html CÙNG một ?v= (lệch là trang báo "có bản mới" rồi tải lại vô tận)`, `index=${a} m=${b}`);
  ok(!!a && khongNhoHon(a, SO_TOI_THIEU), `${f}: ?v= không tụt dưới 11.09 (bản giao tính năng giá bán)`, String(a));
});

console.log('\n=== 9. v11.10 — TỰ ĐỘNG TÍNH + TIÊU ĐỀ HAI TẦNG ===');
{
  const hd = boComment(srcHd);
  const q = boComment(srcQlsx);
  const fe = boComment(srcFeQ);
  /* 🔴 Thứ tự trong motLenh: ghi số BÁO GIÁ phải đứng TRƯỚC cổng gác "chưa từng chốt".
     Đặt sau là lệnh chưa chốt không bao giờ có giá — đúng lỗi Nguyen chỉ ở v11.09. */
  const than = hd.slice(hd.indexOf('async function motLenh'));
  const thanHet = than.slice(0, than.indexOf('\nasync function quyVeId'));
  const viTriCat = thanHet.indexOf('luuGiaThanhCat(pool, id, gt)');
  const viTriChot = thanHet.indexOf('d.GiaThanhChot == null');
  ok(viTriCat > 0 && viTriChot > 0, 'motLenh có cả hai mốc');
  ok(viTriCat > 0 && viTriChot > 0 && viTriCat < viTriChot,
     '🔴 ghi giá báo giá ĐẶT TRƯỚC cổng gác "chưa từng chốt" — lệnh chưa chốt vẫn có bảng giá');
  /* Nhưng LUẬT (1) của giá vốn phải còn nguyên: vẫn đúng MỘT chỗ chặn, và chặn trước khi nạp. */
  ok((thanHet.match(/d\.GiaThanhChot == null/g) || []).length === 1, 'luật "chưa chốt thì không nạp giá vốn" vẫn đúng MỘT chỗ');
  ok(thanHet.indexOf('napGiaVonTuLenhSX') > viTriChot, '🔴 và vẫn đứng TRƯỚC lệnh nạp giá vốn');
  ok(/function danhDauThieuGiaThanhCat/.test(hd) && /danhDauThieuGiaThanhCat/.test(boComment(srcHd).slice(boComment(srcHd).indexOf('module.exports'))),
     'có hàm bù lệnh cũ và đã xuất ra');
  ok(/const DA_THU = new Set\(\)/.test(hd), '🔴 có Set chống xếp hàng vô tận cho lệnh mãi mãi không ra số');
  ok(/hangDoiGiaVon\.danhDauThieuGiaThanhCat\(pool\)/.test(q), 'danh sách Giá thành gọi hàng đợi, KHÔNG tự tính tại chỗ');
  ok(!/await tinhGiaThanh\(pool, order\)/.test(q.slice(q.indexOf("router.get('/giathanh'"), q.indexOf("router.get('/giathanh/:maDH'"))),
     '🔴 route danh sách KHÔNG gọi tinhGiaThanh (13 truy vấn × N lệnh = treo màn)');
  /* Tiêu đề hai tầng — đúng kiểu Nguyen vẽ tay. */
  ok(/function tieuDeGiaTang1Html/.test(fe) && /function tieuDeGiaTang2Html/.test(fe), 'tiêu đề tách hai tầng');
  ok(/colspan="3"/.test(fe), 'tầng 1 trùm 3 cột con mỗi nhóm');
  ok(/rowspan="2"/.test(fe), 'cột gốc + Thao tác cao trọn hai hàng');
  ok(fe.indexOf('Lãi / giá bán') > 0 && fe.indexOf('Lãi / giá vốn') > 0, 'đúng chữ Nguyen vẽ');
  /* Không còn bắt người dùng đi bấm. */
  ok(fe.indexOf('đang tính…') > 0 && fe.indexOf('chưa ghi sổ cắt') > 0,
     '🔴 hai trạng thái phân biệt được: "đang tính…" vs "chưa ghi sổ cắt"');
  ok(fe.indexOf('>chưa tính<') < 0, '🔴 KHÔNG còn trạng thái "chưa tính" bắt người dùng bấm từng lệnh');
  ok(fe.indexOf('Lãi / giá bán = 23,1%') > 0 && fe.indexOf('Lãi / giá vốn = 30%') > 0,
     'giải thích hai cột lãi bằng SỐ, hiện ngay trên màn (không giấu trong tooltip)');
}

/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['giaBanTheoNhom.js', srcUtil], ['migration_v934.sql', mig], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
