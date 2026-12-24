/* ================================================================================================
   Bộ kiểm v11.07 — KHOẢN VAY NGÂN HÀNG: CÔNG THỨC LÃI GÕ TAY + LỊCH TRẢ NỢ

   Nguyen 22/12/2026: *"lãi cố định từng khoản vay. bạn để công thức tính lãi tự gõ."*

   🔴 HAI THỨ BỘ KIỂM NÀY CANH:

   (1) AN TOÀN. Công thức là chuỗi NGƯỜI DÙNG GÕ và được LƯU XUỐNG CSDL. Nếu có ngày nào đó ai đó
       "cho gọn" bằng eval()/new Function() thì bất kỳ ai sửa được khoản vay cũng chạy được mã tuỳ ý
       TRÊN MÁY CHỦ. Phép kiểm dưới đây ném thẳng `process.exit(1)`, `require("fs")` vào và đòi
       chúng bị TỪ CHỐI, đồng thời soi mã nguồn: không được có eval / new Function.

   (2) TIỀN PHẢI KHỚP. Lịch trả nợ CHẠY THẬT: tổng gốc phải đúng bằng số vay (không sót một đồng),
       dư nợ kỳ cuối về 0, kỳ cuối rơi ĐÚNG ngày đáo hạn, và "trả ngày 31" phải tự lùi về ngày cuối
       tháng ngắn.

   Chạy:  cd backend && node utils/kiem_khoan_vay.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');

/* Đọc hết ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.readFileSync(path.join(GOC, ...p), 'utf8');
const src = doc('backend', 'utils', 'congThucLai.js');
const mig = doc('database', 'migration_v933.sql');
/* v11.19 — đọc ở ĐẦU cùng các file khác (§2). */
const mig935 = doc('database', 'migration_v935.sql');
const srcKVR = doc('backend', 'routes', 'khoanvay.js');
const srcFeCN = doc('frontend', 'js', 'module.congno.js');
const KV_KQ = require('./congThucLai');   // v11.20: chạy thật kiemCongThuc để chứng minh kiểu trả về
const srcHd2 = doc('backend', 'utils', 'nhacKhoanVay.js');   // v11.24
let srcTx = '';   // v11.28: mssql Transaction.request() — node_modules có thể vắng trên máy kiểm, vắng thì bỏ qua
try { srcTx = doc('backend', 'node_modules', 'mssql', 'lib', 'base', 'transaction.js'); } catch (e) { srcTx = ''; }
const C = require('./congThucLai');

/* 🔴 BỎ CHÚ THÍCH TRƯỚC KHI SOI. Chính congThucLai.js có khối ghi chú giải thích VÌ SAO không
   dùng eval — soi bản thô là phép kiểm bắt nhầm đúng câu nói rằng mình không dùng nó, rồi đỏ oan
   vĩnh viễn (CLAUDE.md §2: phép kiểm phủ định theo nguyên văn một câu là bẫy). */
const MO = "/*", DONG = "*/";
const boComment = (x) => {
  let s = String(x), ra = '', i = 0;
  while (i < s.length) {
    const a = s.indexOf(MO, i);
    if (a < 0) { ra += s.slice(i); break; }
    ra += s.slice(i, a);
    const b = s.indexOf(DONG, a + 2);
    if (b < 0) break;
    i = b + 2;
  }
  return ra.split("\n").map(l => {
    const k = l.indexOf("//");
    return k >= 0 ? l.slice(0, k) : l;
  }).join("\n");
};
const srcS = boComment(src);

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const lam0 = (n) => Math.round(Number(n) || 0);

console.log('=== 1. 🔴 AN TOÀN — công thức là chuỗi người dùng gõ, LƯU xuống CSDL ===');
ok(!/\beval\s*\(/.test(srcS) && !/new\s+Function\s*\(/.test(srcS),
   '🔴 KHÔNG có eval / new Function trong congThucLai.js — có là mở đường chạy mã tuỳ ý trên máy chủ');
[['process.exit(1)', 'process'], ['require("fs")', 'require'], ['global.x', 'global'],
 ['this.constructor', 'this'], ['DuNo.toString', 'toString']].forEach(([x]) => {
  const k = C.kiemCongThuc(x);
  ok(!k.ok, 'từ chối công thức nguy hiểm: ' + JSON.stringify(x), JSON.stringify(k));
});
ok(!C.kiemCongThuc('DuNo @ 2').ok, 'từ chối ký tự lạ');
ok(!C.kiemCongThuc('DuNo * (LaiSuat').ok, 'từ chối thiếu ngoặc đóng');
ok(!C.kiemCongThuc('DuNo / 0').ok, 'từ chối chia cho 0 (không trả Infinity ra bảng tiền)');
ok(!C.kiemCongThuc('').ok, 'công thức trống thì BÁO, không âm thầm ra 0');
ok(/Không có biến tên/.test(C.kiemCongThuc('DuNo * Lai').loi),
   '🔴 tên biến sai thì nói RÕ tên nào — coi là 0 thì tiền lãi ra 0 mà không ai biết vì sao');

console.log('\n=== 2. CHẠY THẬT công thức người dùng gõ ===');
/* v11.25: tinhLai trả về ĐỒNG — tiền Việt không có xu (Nguyen thấy phiếu chi "…,91 đ"). Kỳ vọng cũ
   8.068.493,15 / 7.916.666,67 đổi thành số tròn; không xoá phép kiểm, chỉ đổi số (§5). */
ok(C.tinhLai('', { DuNo: 1e9, LaiSuat: 9.5, SoNgay: 31 }) === 8068493,
   'mặc định (thực tế/365): 1 tỷ · 9,5%/năm · 31 ngày = 8.068.493 đ (tròn đồng)');
ok(C.tinhLai('DuNo * LaiSuat / 100 / 12', { DuNo: 1e9, LaiSuat: 9.5 }) === 7916667,
   'gõ tay kiểu 30/360: = 7.916.667 đ (tròn đồng)');
ok(C.tinhLai('(SoTienVay - DuNo) * LaiSuat / 100', { SoTienVay: 1e9, DuNo: 4e8, LaiSuat: 10 }) === 60000000,
   'có ngoặc + phép trừ: ra đúng 60.000.000 đ');
ok(C.tinhLai('-DuNo * LaiSuat / 100', { DuNo: 1e8, LaiSuat: 10 }) === -10000000,
   'dấu trừ ĐƠN ở đầu công thức tính đúng (đổi thành 0 - x)');

console.log('\n=== 3. CHẠY THẬT lịch trả nợ — tiền không được sót một đồng ===');
const vay = { SoTienVay: 1e9, NgayGiaiNgan: '2027-01-15', NgayDaoHan: '2028-01-15',
  LaiSuatNam: 9.5, KyTraLaiThang: 1, NgayTraTrongThang: 15 };
['cuoiky', 'chiadeu'].forEach(kieu => {
  const ds = C.sinhLich(Object.assign({}, vay, { KieuTraGoc: kieu }));
  ok(ds.length === 12, `${kieu}: vay 1 năm trả lãi hàng tháng ⇒ 12 kỳ`, 'ra ' + ds.length);
  ok(lam0(ds.reduce((s, k) => s + k.GocPhaiTra, 0)) === 1e9,
     `🔴 ${kieu}: TỔNG GỐC đúng bằng số vay — không sót đồng nào do làm tròn`);
  ok(ds[ds.length - 1].DuNoCuoiKy === 0, `${kieu}: dư nợ sau kỳ cuối về 0`);
  ok(ds[ds.length - 1].NgayDenHan === '2028-01-15', `${kieu}: kỳ CUỐI rơi ĐÚNG ngày đáo hạn`);
});
const dsC = C.sinhLich(Object.assign({}, vay, { KieuTraGoc: 'cuoiky' }));
/* v11.25: lãi từng kỳ làm tròn về ĐỒNG (tiền Việt không có xu, ngân hàng cũng tính thế) ⇒ tổng 12 kỳ
   lệch tối đa 1 đ/kỳ so với phép nhân một lần (đo thật: 94.999.998, lệch −2 đ). Phép kiểm cũ đòi
   bằng ĐÚNG 95.000.000 đổi thành dung sai ≤ số kỳ — không xoá, vẫn canh "tổng đúng 365 ngày". */
const tongLaiC = dsC.reduce((s, k) => s + k.LaiDuTinh, 0);
ok(Math.abs(tongLaiC - 95000000) <= dsC.length,
   `🔴 gốc cuối kỳ ⇒ tổng lãi cả năm ≈ 1 tỷ × 9,5% = 95.000.000 đ, lệch ≤ ${dsC.length} đ do làm tròn từng kỳ về đồng (đang: ${tongLaiC})`);
ok(dsC.every(k => Number.isInteger(k.LaiDuTinh) && Number.isInteger(k.GocPhaiTra) && Number.isInteger(k.DuNoDauKy)),
   '🔴 mọi con số tiền trong lịch là SỐ NGUYÊN đồng — không còn xu');
ok(dsC.every(k => k.GocPhaiTra === 0 || k.Ky === dsC.length), 'gốc cuối kỳ: chỉ kỳ CUỐI mới trả gốc');
const dsD = C.sinhLich(Object.assign({}, vay, { KieuTraGoc: 'chiadeu' }));
ok(dsD[1].DuNoDauKy < dsD[0].DuNoDauKy && dsD[1].LaiDuTinh < dsD[0].LaiDuTinh,
   'chia đều: dư nợ giảm dần ⇒ tiền lãi kỳ sau NHỎ HƠN kỳ trước');

console.log('\n=== 4. Bẫy NGÀY ===');
const d31 = C.sinhLich({ SoTienVay: 1e8, NgayGiaiNgan: '2027-01-05', NgayDaoHan: '2027-05-05',
  LaiSuatNam: 12, KyTraLaiThang: 1, NgayTraTrongThang: 31, KieuTraGoc: 'cuoiky' });
ok(d31[0].NgayDenHan === '2027-02-28', '🔴 trả "ngày 31" vào tháng 2 ⇒ tự lùi về 28/02, không nhảy sang 03/03');
ok(d31[2].NgayDenHan === '2027-04-30', 'tháng 4 chỉ có 30 ngày ⇒ lùi về 30/04');
ok(d31[d31.length - 1].NgayDenHan === '2027-05-05', 'kỳ cuối vẫn đúng ngày đáo hạn');
ok(d31.reduce((s, k) => s + k.SoNgay, 0) === 120,
   'tổng số ngày các kỳ = đúng số ngày từ giải ngân tới đáo hạn (05/01 → 05/05/2027)');
let neLoi = '';
try { C.sinhLich({ SoTienVay: 1e8, NgayGiaiNgan: '2027-05-05', NgayDaoHan: '2027-01-05' }); } catch (e) { neLoi = e.message; }
ok(/đáo hạn phải sau/.test(neLoi), 'đáo hạn trước giải ngân ⇒ BÁO LỖI, không sinh lịch rác');
neLoi = '';
try { C.sinhLich({ SoTienVay: 0, NgayGiaiNgan: '2027-01-05', NgayDaoHan: '2027-05-05' }); } catch (e) { neLoi = e.message; }
ok(/lớn hơn 0/.test(neLoi), 'số tiền vay 0 ⇒ BÁO LỖI');

console.log('\n=== 5. MỘT CỬA cho câu hỏi "kỳ này phải nộp bao nhiêu" ===');
ok(C.laiPhaiTra({ LaiDuTinh: 8068493.15, LaiThucTe: 8070000 }) === 8070000,
   '🔴 có số NGÂN HÀNG BÁO thì nó THẮNG số dự tính');
/* v11.25: laiPhaiTra trả về ĐỒNG (làm tròn) — dữ liệu cũ còn lưu 2 số lẻ thì đọc ra cũng tròn đồng. */
ok(C.laiPhaiTra({ LaiDuTinh: 8068493.15, LaiThucTe: null }) === 8068493,
   'chưa có số ngân hàng thì dùng số dự tính (làm tròn về đồng: 8.068.493,15 → 8.068.493)');
ok(C.laiPhaiTra({ LaiDuTinh: 8068493.15, LaiThucTe: '' }) === 8068493,
   'ô trống (chuỗi rỗng) KHÁC số 0 — không được coi là ngân hàng báo 0 đồng');
ok(C.laiPhaiTra({ LaiDuTinh: 8068493.15, LaiThucTe: 0 }) === 0,
   'ngân hàng báo ĐÚNG 0 đồng (miễn lãi) thì phải là 0, không lùi về số dự tính');

console.log('\n=== 6. migration_v933 ===');
ok(/CREATE TABLE dbo\.KhoanVay \(/.test(mig) && /CREATE TABLE dbo\.KhoanVayKyTra \(/.test(mig), 'tạo đúng hai bảng');
ok(/IF OBJECT_ID\('dbo\.KhoanVay', 'U'\) IS NULL/.test(mig), 'có cổng gác — chạy lại lần hai không nổ');
ok(/LaiDuTinh/.test(mig) && /LaiThucTe/.test(mig) && /GocPhaiTra/.test(mig) && /GocThucTe/.test(mig),
   '🔴 mỗi kỳ có CẢ số dự tính lẫn số ngân hàng báo — gộp một cột là số máy ước lặng lẽ thành số ghi sổ');
ok(/PhieuChiID/.test(mig), 'nối với phiếu chi đang có — không đẻ đường tiền thứ hai');
ok(/DaNhacNgay/.test(mig), 'có cột đánh dấu đã nhắc hôm nay (khỏi nhắc lại nhiều lần một ngày)');
ok(!/\/\*/.test(mig.slice(mig.indexOf('SET NOCOUNT ON'))),
   '🔴 phần chạy chỉ dùng chú thích "--", không có chú thích khối (bài học v10.82)');

/* ==================================================================================================
   7. v11.08 — TIỀN VAY TRẢ THẲNG NCC, KHÔNG VỀ QUỸ   (Nguyen 22/12/2026)

   Ngân hàng giải ngân thẳng cho nhà cung cấp: nợ ngân hàng TĂNG, nợ NCC GIẢM, quỹ KHÔNG ĐỔI.
   Ghi bằng ĐÚNG MỘT phiếu chi `HinhThuc = 'Chuyển thẳng'` + `KhoanVayID`, KHÔNG sinh phiếu thu.
   ================================================================================================== */
console.log('\n=== 7. v11.08 — tiền vay trả thẳng NCC, không về quỹ ===');
const KV = require('./khoanVay');
const srcKV = doc('backend', 'utils', 'khoanVay.js');
const srcBC = doc('backend', 'routes', 'baocao.js');
const srcCN = doc('backend', 'routes', 'congno.js');

ok(/COL_LENGTH\('dbo\.PhieuChi', 'KhoanVayID'\) IS NULL/.test(mig)
   && /ALTER TABLE dbo\.PhieuChi ADD KhoanVayID INT NULL/.test(mig),
   'migration thêm PhieuChi.KhoanVayID, có cổng gác COL_LENGTH (chạy lại lần hai không nổ)');
ok(/IX_PhieuChi_KhoanVay/.test(mig) && /FK_PhieuChi_KhoanVay/.test(mig),
   'có khoá ngoại + chỉ số lọc cho cột mới');

/* 🔴 Trọng tâm: KHÔNG được đẻ hình thức thanh toán mới. congno.js có
   `laQuyTienMat(h) = h !== 'Chuyển khoản' && h !== 'Chuyển thẳng'` — RƠI XUỐNG ĐÁY là quỹ tiền mặt,
   nên một chuỗi lạ kiểu 'Vay trả thẳng' sẽ âm thầm thành tiền trong két (đúng lỗi v10.13). */
const layHT = (s) => { const m = s.match(/const HT_(?:CHUYEN_THANG|KHONG_QUA_QUY) = '([^']*)'/); return m ? m[1] : null; };
const htCN = layHT(srcCN), htBC = layHT(srcBC), htKV = layHT(srcKV);
ok(htKV === 'Chuy' + String.fromCharCode(0x1EC3) + 'n th' + String.fromCharCode(0x1EB3) + 'ng',
   'khoanVay.js dùng LẠI đúng chuỗi "Chuyển thẳng", không đẻ hình thức mới');
ok(htCN && htCN === htBC && htBC === htKV,
   '🔴 ba bản sao chuỗi (congno / baocao / khoanVay) GIỐNG TỪNG KÝ TỰ — lệch một dấu là tiền chui nhầm quỹ');

ok(typeof KV.sqlCoGiaiNganVay === 'function' && typeof KV.laGiaiNganVay === 'function',
   'utils/khoanVay.js xuất đủ luật đọc dùng chung');
ok(KV.sqlCoGiaiNganVay('c') === 'CASE WHEN c.KhoanVayID IS NULL THEN 0 ELSE 1 END'
   && KV.sqlCoGiaiNganVay('') === 'CASE WHEN KhoanVayID IS NULL THEN 0 ELSE 1 END',
   'biểu thức SQL đúng cả khi có và không có bí danh bảng');
ok(KV.laGiaiNganVay({ LaGiaiNganVay: 1 }) === true && KV.laGiaiNganVay({ LaGiaiNganVay: 0 }) === false
   && KV.laGiaiNganVay(null) === false, 'laGiaiNganVay phân biệt đúng 1 / 0 / thiếu');
ok(KV.canCapThuChi({ HinhThuc: htKV }) === true
   && KV.canCapThuChi({ HinhThuc: htKV, LaGiaiNganVay: 1 }) === false,
   '🔴 khách trả thẳng thì BẮT BUỘC có cặp thu–chi, giải ngân vay thì KHÔNG (vế đối ứng là dư nợ vay)');

/* baocao.js — phần lệch cặp phải CỘNG BÙ phần giải ngân, không thì báo cáo kêu oan cả tỷ. */
/* v11.19: câu này nay hai dòng và truyền thêm cờ "có cột ghép cặp" (PhieuThuKemID). Kiểm bằng hai
   mảnh thay vì nguyên văn một dòng — gõ lại nguyên văn là phép kiểm vỡ mỗi lần xuống dòng khác đi. */
ok(/const cotVay = \(await coCot\(pool, 'PhieuChi', 'KhoanVayID'\)\)/.test(srcBC)
   && /tienVay\.sqlCoGiaiNganVay\('', await coCot\(pool, 'PhieuChi', 'PhieuThuKemID'\)\)/.test(srcBC),
   'baocao.js DÒ CỘT trước (cả KhoanVayID lẫn PhieuThuKemID) — chưa chạy migration thì câu SQL không nhắc tới cột chưa có');
ok(/\+ \(gnChiTruoc \+ gnChiKy\)\);/.test(srcBC),
   '🔴 lechCT cộng bù phần giải ngân vay — không thì màn báo cáo kêu "chưa thành cặp thu–chi" đúng bằng cả khoản vay');
ok(/sqlPS\('PhieuThu', 'NgayThu'\)/.test(srcBC) && /sqlPS\('PhieuChi', 'NgayChi', cotVay\)/.test(srcBC),
   'chỉ PhieuChi được truyền cột vay — PhieuThu không bao giờ có cột đó');
ok(/GiaiNganVay: tien\(gnChiKy\)/.test(srcBC),
   'trả riêng con số giải ngân để màn hình ghi "trong đó…" — ẩn thì phải nói đã ẩn cái gì (§5)');

/* congno.js — sổ quỹ. */
ok(/\$\{cotVay \|\| '0'\} AS LaGiaiNganVay/.test(srcCN), 'sổ quỹ gom thêm cờ giải ngân vay');
ok(/q\.soDu = Math\.round\(\(q\.dauKy \+ q\.thu - q\.chi \+ \(q\.giaiNganVay \|\| 0\)\) \* 100\) \/ 100;/.test(srcCN),
   '🔴 soDu dòng "Chuyển thẳng" cộng bù phần vay; mọi dòng quỹ khác không có trường này nên công thức KHÔNG đổi');

/* Cổng gác xoá/sửa phiếu chi giải ngân — và phải đặt TRƯỚC cổng gác của migration_v675. */
const than = srcCN.slice(srcCN.indexOf('async function chanPhieuChiKem'));
const thanHet = than.slice(0, than.indexOf('\nrouter.'));
const viTriVay = thanHet.indexOf("coCot(pool, 'PhieuChi', 'KhoanVayID')");
const viTriCT = thanHet.indexOf('coCotChuyenThang(pool)');
ok(viTriVay > 0, 'chanPhieuChiKem có chặn phiếu chi giải ngân vay (xoá nó là nợ NCC bật tăng mà khoản vay vẫn ghi đã giải ngân)');
ok(viTriVay > 0 && viTriCT > 0 && viTriVay < viTriCT,
   '🔴 chặn vay đặt TRƯỚC `coCotChuyenThang` — hàm đó return null ngay khi CSDL chưa chạy migration_v675, để sau là mất luôn cổng gác');

/* ⛔ TUYỆT ĐỐI KHÔNG sinh phiếu thu cho tiền vay: vay không phải doanh thu, mình không nhận đồng nào.
   Đếm số lệnh INSERT INTO PhieuThu trong congno.js — v11.08 KHÔNG được thêm cái nào.
   (Kiểm bằng SỐ ĐẾM chứ không bằng "vắng mặt một câu", theo §2.) */
const soInsertThu = (srcCN.match(/INSERT INTO PhieuThu/g) || []).length;
ok(soInsertThu === 2, `congno.js vẫn đúng 2 lệnh INSERT INTO PhieuThu (phiếu thu + chuyển quỹ), không đẻ thêm cho tiền vay — đang có ${soInsertThu}`);
ok(!/INSERT INTO PhieuThu/.test(srcKV) && !/INSERT INTO PhieuThu/.test(src),
   'utils của khoản vay không hề sinh phiếu thu');

/* ==================================================================================================
   8. v11.19 — GIẢI NGÂN = CẶP THU–CHI QUA PHIẾU THU; TRẢ NỢ = PHIẾU CHI TÁCH LÃI/GỐC
   Nguyen: *"thu từ vay, chi cho ncc; khi trả nợ thì phiếu chi"*, *"ở phiếu thu thêm 1 lựa chọn vay
   ngân hàng…"*, *"phiếu chi thì trả khoản vay nào, trả lãi tháng mấy — thêm dấu tích"*.
   ================================================================================================== */
console.log('\n=== 8. v11.19 — cặp thu–chi qua phiếu thu, trả nợ tách lãi/gốc ===');
{
  const kvr = boComment(srcKVR);
  const cn = boComment(srcCN);
  const fe = boComment(srcFeCN);
  /* 🔴 MỘT ĐƯỜNG GIẢI NGÂN: qua POST /phieuthu. routes/khoanvay.js KHÔNG được có route giải ngân
     riêng, KHÔNG được tự INSERT phiếu thu — bản nháp v11.19 từng có, đã gỡ (§0.2). Kiểm bằng ĐẾM
     trên bản đã bỏ chú thích (§2: khối ghi chú trích lại chính chuyện này). */
  ok((kvr.match(/\/giaingan/g) || []).length === 0, 'routes/khoanvay.js KHÔNG có route /giaingan (giải ngân đi qua phiếu thu)');
  ok((kvr.match(/INSERT INTO PhieuThu/g) || []).length === 0, 'routes/khoanvay.js KHÔNG tự INSERT phiếu thu');
  ok(/LOAI_DOI_TUONG_THU = \['KhachHang', 'NhaCungCap', 'Khac', 'VayNganHang'\]/.test(cn),
     "phiếu thu nhận loại 'VayNganHang'");
  ok((cn.match(/INSERT INTO PhieuThu/g) || []).length === 2,
     'congno.js vẫn đúng 2 INSERT INTO PhieuThu — thu từ vay DÙNG LẠI câu insert của phiếu thu thường');
  ok(/const \{ taoKhoanVay \} = require\('\.\/khoanvay'\)/.test(cn), 'phiếu thu tạo khoản vay bằng taoKhoanVay() của khoanvay.js (một hàm tạo)');
  ok(/async function taoKhoanVay\(pool, b, userId\)/.test(kvr) && /module\.exports\.taoKhoanVay = taoKhoanVay/.test(kvr),
     'khoanvay.js định nghĩa + xuất taoKhoanVay');
  /* Vế CHI của cặp: MỘT hàm dùng chung, hai nơi gọi (phiếu thu khách v6.54 + thu từ vay). */
  ok((cn.match(/async function taoPhieuChiKemChuyenThang/g) || []).length === 1, 'taoPhieuChiKemChuyenThang khai đúng MỘT lần');
  ok(/khoanVayId: khoanVayIdThu/.test(cn), 'thu từ vay chuyển thẳng ⇒ vế chi được đóng dấu KhoanVayID qua hàm dùng chung');
  ok(/module\.exports\.taoPhieuChiKemChuyenThang = taoPhieuChiKemChuyenThang/.test(cn), 'hàm vế chi được xuất ra');
  /* Luật đọc: cặp đủ thì KHÔNG trừ; chỉ trừ phiếu chi giải ngân MỒ CÔI. */
  ok(KV.sqlCoGiaiNganVay('c', true) === 'CASE WHEN c.KhoanVayID IS NOT NULL AND c.PhieuThuKemID IS NULL THEN 1 ELSE 0 END',
     '🔴 có cột ghép cặp ⇒ chỉ đánh dấu giải ngân KHÔNG CÓ VẾ THU (cặp đủ thì lệch tự = 0)');
  ok(KV.sqlCoGiaiNganVay('c') === 'CASE WHEN c.KhoanVayID IS NULL THEN 0 ELSE 1 END',
     'chưa có cột ghép cặp ⇒ giữ câu cũ (không gõ cứng cột chưa tồn tại)');
  ok(/tienVay\.sqlCoGiaiNganVay\('', await coCotChuyenThang\(pool\)\)/.test(cn), 'sổ quỹ (congno.js) truyền cờ ghép cặp');
  /* TRẢ NỢ: một phiếu chi cho nhiều kỳ, loại 'TraNoVay', KHÔNG mang KhoanVayID (cột đó = giải ngân). */
  const dauTra = kvr.indexOf("router.post('/:id(\\\\d+)/tra'");
  const cuoiTra = kvr.indexOf("router.delete('/:id(\\\\d+)/tra/");
  const thanTra = (dauTra >= 0 && cuoiTra > dauTra) ? kvr.slice(dauTra, cuoiTra) : '';
  ok(thanTra.length > 0, 'có route POST /:id/tra (nhiều kỳ) và DELETE /:id/tra/:pcId');
  ok(/'TraNoVay'/.test(thanTra), "phiếu chi trả nợ ghi LoaiDoiTuong 'TraNoVay' (danh sách phiếu chi đọc được là trả vay)");
  /* Soi ĐÚNG câu INSERT INTO PhieuChi, không soi cả thân route: thân route còn `WHERE KhoanVayID=@id`
     khi đọc KhoanVayKyTra — hợp lệ. Quét chữ trên cả thân là phép kiểm bắt nhầm (§2). */
  const viTriIns = thanTra.indexOf('INSERT INTO PhieuChi');
  const cauInsert = viTriIns >= 0 ? thanTra.slice(viTriIns, thanTra.indexOf('`', viTriIns + 20)) : '';
  ok(cauInsert.length > 0 && cauInsert.indexOf('KhoanVayID') < 0,
     '🔴 câu INSERT phiếu chi TRẢ NỢ KHÔNG có cột KhoanVayID — cột đó nghĩa là GIẢI NGÂN');
  /* 🔴 v11.25 — PHÉP KIỂM NGƯỢC của v11.19 "một phiếu chi cho mọi kỳ": nay LÃI và GỐC là HAI phiếu
     (lãi = chi phí, gốc = trả nợ). Vẫn đúng MỘT câu INSERT (helper ghiPC) dùng cho cả hai. */
  ok(/PhieuChiLaiID=@pcLai/.test(thanTra) && /PhieuChiGocID=@pcGoc/.test(thanTra),
     '🔴 kỳ nối tới phiếu LÃI và phiếu GỐC RIÊNG (@pcLai / @pcGoc), không còn chung @pc');
  ok(/new sql\.Transaction\(pool\)/.test(thanTra), 'ghi phiếu + đánh dấu kỳ trong MỘT giao dịch');
  ok((thanTra.match(/INSERT INTO PhieuChi/g) || []).length === 1 && /const ghiPC = async \(tien, tk, dienGiai\)/.test(thanTra),
     'đúng MỘT câu INSERT (helper ghiPC) — gọi hai lần, không chép hai bản');
  ok(/if \(tach && tongLai > 0 && tongGoc > 0\) \{/.test(thanTra) && /b\.taiKhoanGocId/.test(thanTra),
     '🔴 có cả lãi lẫn gốc ⇒ HAI phiếu, phiếu gốc theo tài khoản riêng (taiKhoanGocId) — không gánh vào chi phí lãi');
  ok(/tongLai = Math\.round\(tongLai\); tongGoc = Math\.round\(tongGoc\);/.test(thanTra), '🔴 số tiền phiếu chi làm tròn về ĐỒNG — hết "…,91 đ"');
  ok(/const lamDong = \(v\) => Math\.round\(so\(v\)\);/.test(src) && /lamDong\(thuc\) : lamDong\(ky && ky\.LaiDuTinh\)/.test(src),
     'congThucLai: tiền ra khỏi util đều lamDong');
  ok(/name="taiKhoanGocId"/.test(srcFeCN) && /taiKhoanGocId: fd\.get\('taiKhoanGocId'\)/.test(srcFeCN),
     'form phiếu chi có ô tài khoản riêng cho phần gốc và gửi lên');
  /* chanPhieuChiKem chặn xoá lẻ phiếu chi trả nợ. */
  ok(/kt\.PhieuChiLaiID=@id OR kt\.PhieuChiGocID=@id/.test(cn), 'chanPhieuChiKem: phiếu chi trả nợ vay không sửa/xoá lẻ');
  /* Frontend: chỉ VẼ, tiền do máy chủ tính. */
  ok(/value="VayNganHang"/.test(fe) && /value="TraNoVay"/.test(fe), 'form thu/chi có hai lựa chọn mới');
  ok(/apiPost\(`\/api\/khoanvay\/\$\{vayId\}\/tra`/.test(fe), 'phiếu chi trả nợ gọi route /tra, KHÔNG POST /phieuchi');
  ok(/oTien\.readOnly = !!la/.test(fe), 'ô số tiền KHOÁ khi trả nợ vay — số do các kỳ đã tích quyết, không gõ tay');
  /* 🔴 v11.20 — kiemCongThuc() trả OBJECT, route phải đọc .ok/.loi. v11.19 viết `if (loiCT) throw`
     thẳng trên object ⇒ mọi lần tạo khoản vay ra "[object Object]". Kiểm bằng CHẠY THẬT helper qua
     chính kiểu trả về của util, và đếm: không còn chỗ nào trong route gọi kiemCongThuc trực tiếp. */
  ok(typeof KV_KQ.kiemCongThuc('DuNo * 2') === 'object' && KV_KQ.kiemCongThuc('DuNo * 2').ok === true,
     'xác nhận: kiemCongThuc trả object {ok, loi, thu} (đây là nguồn của lỗi [object Object])');
  ok(/function loiCongThuc\(ct\)/.test(kvr), 'khoanvay.js có helper loiCongThuc() trả CHUỖI hoặc null');
  ok(/const kq = C\.kiemCongThuc\(s\);\s*return \(kq && kq\.ok\) \? null : \(\(kq && kq\.loi\)/.test(kvr),
     '🔴 helper đọc đúng .ok / .loi của object');
  ok((kvr.match(/C\.kiemCongThuc\(/g) || []).length === 1,
     '🔴 route chỉ gọi C.kiemCongThuc ĐÚNG MỘT chỗ (trong helper) — không còn chỗ nào throw thẳng object');
  ok((kvr.match(/loiCongThuc\(/g) || []).length >= 4, 'ba route (tạo / thử / sửa) đều đi qua helper');
  ok(/if \(!s\) return null;/.test(kvr), 'công thức trống ⇒ null (dùng mặc định), không bắt lỗi oan');
  /* Bố cục: hai ô khoản vay trùm cả hai cột của .form-grid. */
  ok(/id="thuOVay" style="display:none;grid-column:1 \/ -1;"/.test(srcFeCN), 'phiếu thu: ô khoản vay trùm 2 cột (không còn nửa trái kéo dài, nửa phải trống)');
  ok(/id="oVayChi" style="display:none;grid-column:1 \/ -1;"/.test(srcFeCN), 'phiếu chi: ô khoản vay trùm 2 cột');
  /* v11.21 — tab theo dõi khoản vay trong Công nợ (Nguyen: "vậy theo dõi các khoản vay ở đâu"). */
  const mig936 = doc('database', 'migration_v936.sql');
  ok(/\{ key: 'khoanvay', label: '🏦 Khoản vay ngân hàng' \}/.test(srcFeCN), 'getTabs() có tab khoanvay');
  ok(/if \(activeTab === 'khoanvay'\) return renderKhoanVay\(perm\);/.test(srcFeCN), 'render() điều hướng tới renderKhoanVay');
  ['async function renderKhoanVay', 'async function xemKhoanVay', 'function formSuaKhoanVay', 'function formKhoanVayCu']
    .forEach(h => ok(srcFeCN.indexOf(h) > 0, 'có ' + h));
  ok(/apiGet\('\/api\/khoanvay'\)/.test(srcFeCN) && /apiGet\('\/api\/khoanvay\/' \+ id\)/.test(srcFeCN), 'màn đọc qua route đã có, không tính gì ở client');
  ok(/apiPut\(`\/api\/khoanvay\/\$\{id\}\/ky\/\$\{tr\.dataset\.ky\}`/.test(srcFeCN), 'gõ số NH báo → PUT /ky/:kyId');
  ok(/apiDelete\(`\/api\/khoanvay\/\$\{id\}\/tra\/\$\{b\.dataset\.pc\}`\)/.test(srcFeCN), 'bỏ đánh dấu đã trả → DELETE /tra/:pcId (gỡ kỳ + xoá phiếu chi)');
  ok(/noiDaySoPhieu\(modal, quayLai\)/.test(srcFeCN.slice(srcFeCN.indexOf('async function xemKhoanVay'))), 'bấm số phiếu thu/chi mở chứng từ bằng helper đang có');
  ok(/khoGiay: 'A4', chieuGiay: 'doc'/.test(srcFeCN.slice(srcFeCN.indexOf('async function xemKhoanVay'))), 'in lịch qua printHtml có khổ giấy (v11.03)');
  ok(/IF NOT EXISTS \(SELECT 1 FROM ChucNang WHERE ModuleCode = N'CONGNO' AND MaChucNang = N'khoanvay'\)/.test(mig936),
     'migration_v936 seed ChucNang CONGNO/khoanvay có cổng gác');
  ok(!/\/\*/.test(mig936.slice(mig936.indexOf('SET NOCOUNT ON'))), 'v936: phần chạy chỉ dùng chú thích "--"');
  /* 🔴 v11.22 — trạng thái suy từ lịch (Nguyen: "đã chi nhưng tình trạng vẫn ghi đang vay"). */
  const thanDB = kvr.slice(kvr.indexOf('async function dongBoTrangThai'), kvr.indexOf('async function chenKy'));
  ok(thanDB.length > 0, 'có dongBoTrangThai()');
  /* 🔴 v11.24 — PHÉP KIỂM NGƯỢC của v11.22 (§5: đổi hành vi thì sửa phép kiểm bản trước thành phép
     kiểm ngược, đừng xoá). v11.22 chép luật "xong" thành một CASE trong SQL và sai ngay ở kỳ gốc = 0
     (Nguyen: "trạng thái vẫn đang vay"). Nay luật chỉ nằm ở congThucLai.kyXong; SQL KHÔNG được có
     CASE đó nữa. */
  ok(!/N'Đã tất toán' ELSE N'Đang vay'/.test(thanDB), '🔴 KHÔNG còn CASE "xong" viết trong SQL (bản v11.22 sai ở kỳ gốc = 0)');
  ok(/ky\.length > 0 && ky\.every\(k => C\.kyXong\(k\)\)/.test(thanDB), '🔴 "xong" hỏi congThucLai.kyXong — khoản chưa có kỳ nào không bị coi là tất toán');
  ok(/TrangThai IN \(N'Đang vay', N'Đã tất toán'\)/.test(thanDB), "chỉ lật giữa hai trạng thái — 'Đã huỷ' gõ tay, máy không đụng");
  ok(/xong \? 'Đã tất toán' : 'Đang vay'/.test(thanDB), 'mọi kỳ xong ⇒ Đã tất toán, còn kỳ ⇒ Đang vay');
  /* Chạy THẬT định nghĩa "xong" trên đúng ca của Nguyen: gốc trả cuối kỳ ⇒ kỳ 1 gốc = 0, đã trả lãi. */
  const ky1 = { LaiDuTinh: 8383562, GocPhaiTra: 0, LaiThucTe: null, GocThucTe: null, DaTraLai: 1, DaTraGoc: 0 };
  const ky2 = { LaiDuTinh: 7397260, GocPhaiTra: 1e9, LaiThucTe: null, GocThucTe: null, DaTraLai: 1, DaTraGoc: 1 };
  ok(C.kyXong(ky1) === true, '🔴 kỳ 1 (gốc = 0, đã trả lãi) là XONG — đây chính là ca "vẫn đang vay"');
  ok(C.kyXong(ky2) === true, 'kỳ 2 (đã trả cả hai) là xong ⇒ khoản vay TẤT TOÁN');
  ok(C.kyXong({ LaiDuTinh: 8383562, GocPhaiTra: 0, DaTraLai: 0, DaTraGoc: 0 }) === false, 'kỳ chưa trả lãi thì CHƯA xong dù gốc = 0');
  ok(C.kyXong({ LaiDuTinh: 0, GocPhaiTra: 0, GocThucTe: 50000, DaTraLai: 0, DaTraGoc: 0 }) === false,
     'NH báo thu gốc 50.000 ở kỳ lịch bảo 0 ⇒ thành nợ thật, CHƯA xong (số NH báo thắng)');
  ok(C.kyXong({ LaiDuTinh: 100, GocPhaiTra: 100, LaiThucTe: 0, GocThucTe: 0, DaTraLai: 0, DaTraGoc: 0 }) === true,
     'NH miễn cả lãi lẫn gốc (báo đúng 0) ⇒ xong mà không cần phiếu chi');
  ok(/module\.exports\.dongBoTrangThaiTatCa/.test(kvr) && /dongBoTrangThaiTatCa\(await require\('\.\/db'\)\.getPool\(\)\)/.test(boComment(doc('backend', 'server.js'))),
     'server.js chạy đồng bộ MỘT lượt lúc khởi động — khoản đã trả từ trước bản này tự đúng trạng thái');
  ok(/\.map\(ganCoXong\)/.test(kvr) && /LaiXong: C\.laiXong\(k\) \? 1 : 0, GocXong: C\.gocXong\(k\) \? 1 : 0, KyXong: C\.kyXong\(k\) \? 1 : 0/.test(kvr),
     'docKy gắn cờ LaiXong/GocXong/KyXong cho màn hình');
  ok(/filter\(k => !Number\(k\.KyXong\)\)/.test(srcFeCN) && /const xong = \(k\) => !!Number\(k\.KyXong\);/.test(srcFeCN),
     '🔴 màn hình + phiếu chi chỉ ĐỌC cờ KyXong, không tự so DaTraLai/DaTraGoc');
  ok(/const traLai = phan !== 'goc' && !C\.laiXong\(k\);/.test(kvr) && /const traGoc = phan !== 'lai' && !C\.gocXong\(k\);/.test(kvr),
     'POST /tra cũng xét theo laiXong/gocXong');
  ok(/if \(C\.kyXong\(r\)\) continue;/.test(boComment(srcHd2)), 'nhắc hẹn bỏ qua kỳ xong theo cùng định nghĩa');
  const viTriTra = kvr.indexOf("router.post('/:id(\\\\d+)/tra'"), viTriBo = kvr.indexOf("router.delete('/:id(\\\\d+)/tra/");
  const thanTraFull = kvr.slice(viTriTra, viTriBo), thanBoFull = kvr.slice(viTriBo, kvr.indexOf('module.exports = router'));
  ok(/const trangThai = await dongBoTrangThai\(tx, id, tach\);\s*await tx\.commit\(\);/.test(thanTraFull), '🔴 POST /tra gọi dongBoTrangThai TRONG giao dịch, trước commit');
  ok(/const trangThai = await dongBoTrangThai\(tx, id, tach\);\s*await tx\.commit\(\);/.test(thanBoFull), '🔴 DELETE /tra/:pcId cũng gọi — gỡ kỳ thì quay về Đang vay');
  ok(/trangThai \}/.test(thanTraFull) && /trangThai \}/.test(thanBoFull), 'cả hai route trả trangThai về cho màn hình báo');
  ok(/Khoản vay đã TẤT TOÁN/.test(srcFeCN), 'phiếu chi báo "đã TẤT TOÁN" khi trả kỳ cuối');
  /* v11.23 — bấm ô nào cũng ra chi tiết (Nguyen: "khi click vào các ô ra chi tiết"). */
  ok(/<tr class="act-hang-vay" data-id="\$\{v\.KhoanVayID\}" style="cursor:pointer;"/.test(srcFeCN), 'cả HÀNG bấm được, con trỏ tay');
  ok(/tr\.act-hang-vay'\)\.forEach\(tr => tr\.addEventListener\('click', \(\) => xemKhoanVay\(tr\.dataset\.id, perm\)\)\)/.test(srcFeCN), 'bấm hàng → chi tiết khoản');
  ok(/\.act-xem-vay'\)\.forEach\(a => a\.addEventListener\('click', \(e\) => \{ e\.stopPropagation\(\);/.test(srcFeCN), '🔴 link/nút trong hàng stopPropagation — không mở chi tiết hai lần');
  ok(/class="act-the" data-the="\$\{khoa\}"/.test(srcFeCN) && /function xemTheKhoanVay\(khoa, ds, perm\)/.test(srcFeCN), '4 thẻ tóm tắt bấm được → bảng liệt kê theo khoản');
  ['dangvay', 'duno', 'laicon', 'quahan'].forEach(k => ok(new RegExp("the\\('" + k + "',").test(srcFeCN), 'thẻ ' + k + ' có khoá'));
  ok(/khoa === 'quahan'/.test(srcFeCN) && /ngày<\/b>/.test(srcFeCN), 'thẻ Kỳ quá hạn liệt kê kỳ nào, quá mấy ngày');
  /* 🔴 v11.26 — tổng xem trước ở form phiếu chi đọc theo data- của hàng, không theo chỉ số cột.
     Bản trước đọc tds[5]/tds[7]; common.js chèn cột STT ⇒ lệch 1 ⇒ Nguyen thấy "lãi 2 tỷ". */
  const thanTong = srcFeCN.slice(srcFeCN.indexOf('function tinhTongTraVay'), srcFeCN.indexOf('async function formPhieuThu'));
  ok(thanTong.length > 0, 'có tinhTongTraVay');
  ok(!/tds\[\d+\]/.test(boComment(thanTong)) && !/querySelectorAll\('td'\)/.test(boComment(thanTong)),
     '🔴 KHÔNG còn đọc ô theo chỉ số cột (tds[n]) — cột STT tự chèn làm lệch');
  ok(/Number\(tr\.dataset\.laidt \|\| 0\)/.test(thanTong) && /Number\(tr\.dataset\.gocdt \|\| 0\)/.test(thanTong),
     'đọc số dự tính từ data-laidt / data-gocdt');
  ok(/data-laidt="\$\{Math\.round\(Number\(k\.LaiDuTinh\) \|\| 0\)\}" data-gocdt="\$\{Math\.round\(Number\(k\.GocPhaiTra\) \|\| 0\)\}"/.test(srcFeCN),
     'hàng kỳ mang data-laidt / data-gocdt (tròn đồng)');
  ok(/k\.LaiDuTinh = dong\(k\.LaiDuTinh\); k\.GocPhaiTra = dong\(k\.GocPhaiTra\); k\.DuNoDauKy = dong\(k\.DuNoDauKy\);/.test(kvr),
     'docKy trả tiền tròn đồng cho dữ liệu cũ còn 2 số lẻ; NULL giữ NULL');
  ok(/selHT\.value = 'Chuyển khoản';/.test(srcFeCN) && /selNH\.value = String\(v\.TaiKhoanNHID\);/.test(srcFeCN),
     'chọn khoản vay ⇒ mặc định Chuyển khoản từ tài khoản của khoản vay');
  /* v11.27 — tích kỳ ⇒ ô NH báo tự điền số dự tính; số bằng dự tính KHÔNG gửi lên thành "NH báo". */
  ok(/function dienDuTinh\(tr, tick\)/.test(srcFeCN), 'có dienDuTinh(tr, tick)');
  ok(/el\.addEventListener\('change', \(\) => dienDuTinh\(el\.closest\('tr'\), el\.checked\)\)/.test(srcFeCN), 'tích kỳ ⇒ gọi dienDuTinh');
  ok(/const soKhacDuTinh = \(v, dt\) =>/.test(srcFeCN) && /soKhacDuTinh\(tr\.querySelector\('\.ky-laithuc'\)\.value, tr\.dataset\.laidt\)/.test(srcFeCN),
     '🔴 lúc lưu: số BẰNG dự tính gửi rỗng ⇒ CSDL giữ NULL ("dự tính"), chỉ số KHÁC mới thành "NH báo"');
  ok(/oL\.value === '' && tr\.dataset\.lai !== '1'/.test(srcFeCN), 'chỉ điền khi ô trống và phần đó chưa trả — không đè số người gõ / NH báo đã lưu');
  /* migration_v935 */
  ok(/ADD KhoanVayID INT NULL/.test(mig935) && /COL_LENGTH\('dbo\.PhieuThu', 'KhoanVayID'\) IS NULL/.test(mig935), 'v935: PhieuThu.KhoanVayID có cổng gác');
  ['DaTraLai', 'DaTraGoc', 'PhieuChiLaiID', 'PhieuChiGocID'].forEach(c =>
    ok(new RegExp("COL_LENGTH\\('dbo\\.KhoanVayKyTra', '" + c + "'\\) IS NULL").test(mig935), 'v935: KhoanVayKyTra.' + c + ' có cổng gác'));
  ok(!/\/\*/.test(mig935.slice(mig935.indexOf('SET NOCOUNT ON'))), 'v935: phần chạy chỉ dùng chú thích "--" (bài học v10.82)');
}

/* ---------- v11.28: cấp số phiếu TRONG giao dịch — treo 30 giây khi tách hai phiếu lãi/gốc ---------- */
{
  const dau = srcKVR.indexOf("router.post('/:id(\\\\d+)/tra'"), cuoi = srcKVR.indexOf('9. BỎ ĐÁNH DẤU ĐÃ TRẢ');
  const tra = (dau >= 0 && cuoi > dau) ? srcKVR.slice(dau, cuoi) : '';
  ok(tra.length > 500, 'trích được thân route POST /:id/tra', `dau=${dau} cuoi=${cuoi}`);
  ok((tra.match(/sinhSoPhieu\(tx, 'PhieuChi', 'SoPhieu', 'PC'\)/g) || []).length === 1,
     '🔴 /tra: cấp số phiếu bằng tx — CÙNG kết nối với INSERT — đúng MỘT chỗ (ghiPC dùng chung cho lãi lẫn gốc)');
  ok((srcKVR.match(/sinhSoPhieu\(pool/g) || []).length === 0,
     'khoanvay.js: không còn sinhSoPhieu(pool…) — cấp số ngoài giao dịch sau khi đã INSERT là tự khoá (v11.25 → treo 30 giây)');
  ok(/await tx\.begin\(\);[\s\S]*sinhSoPhieu\(tx, 'PhieuChi'[\s\S]*await tx\.commit\(\);/.test(tra), 'cấp số nằm GIỮA tx.begin() và tx.commit()');
  const hamSSP = (srcCN.match(/async function sinhSoPhieu\(pool, bang, cot, tienTo\) \{[\s\S]*?\n\}/) || [''])[0];
  ok(hamSSP.length > 0 && /pool\.request\(\)/.test(hamSSP) && !/getPool\(|new sql\.Request\(/.test(hamSSP),
     'sinhSoPhieu(congno.js) chỉ gọi nguon.request() ⇒ nhận Transaction được');
  ok(!srcTx || /^\s*request \(\) \{\s*\n\s*return new shared\.driver\.Request\(this\)/m.test(srcTx), 'node_modules/mssql: Transaction.request() tồn tại', 'khác phiên bản mssql?');
  /* Khuôn chung của dự án: các route khác đều cấp số trong tran — khoanvay.js từng là chỗ duy nhất lệch. */
  ['banhang.js', 'nhapkho.js', 'kygui.js', 'nhaplai.js'].forEach(f => {
    let s = ''; try { s = doc('backend', 'routes', f); } catch (e) { s = ''; }
    ok(!s || /sinhSoPhieu\(new sql\.Request\(tran\)/.test(s), `${f}: cấp số phiếu trong tran (khuôn chung)`);
  });
}

/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['congThucLai.js', src], ['migration_v933.sql', mig], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
