/* ==================================================================================================
   Bộ kiểm v11.34 — PHÂN BỔ KHÁCH VIP / THÂN THIẾT THEO MỐC DOANH THU NHÀ PHÂN PHỐI

   Nguyen 23/12/2026: *"Thẻ kho hàng hóa thêm chức năng phân bổ khách hàng vip, thân thiết tính theo mốc doanh
   thu của các nhà phân phối … Có các mốc số tiền tự điền"* (ảnh quy chế: VIP 220tr, thân thiết 130tr, sau CK 33%;
   ví dụ 2 tỷ ⇒ 8 VIP + 1 thân thiết).

   🔴 BA THỨ BỘ KIỂM NÀY CANH — bằng cách CHẠY THẬT utils/phanBoKhachVip.js:
     (1) Hai cách chia cho ra đúng con số: 'caoTruoc' 2 tỷ ⇒ 9 VIP + 0 TT (đúng chữ 2.1/2.2); 'thapTruoc' 2 tỷ ⇒
         8 VIP + 1 TT (đúng ví dụ). Mốc tự điền: xếp giảm dần, bỏ mốc ≤ 0, thêm hạng thứ ba vẫn chia được.
     (2) v11.35 (Nguyen: "đã CK 33% trước thuế, không phải sau 17%"): doanh thu tính mốc = SUM(TongTienHang) — đã CK shop
         33% từng dòng, TRƯỚC CK NPP 17%, trước VAT. Bản v11.34 lấy SUM(TienTruocVAT) (sau cả 17%) là SAI — phép kiểm
         ngược bảo đảm định nghĩa cũ đã biến mất khỏi mã. Hàng trả lại cùng lớp (TongTienHang). Không nhân % nào.
     (3) Màn hình không chép phép chia: ví dụ trong hộp Mốc gọi POST /thu của máy chủ.

   Chạy:  cd backend && node utils/kiem_phan_bo_vip.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const fR = doc('backend', 'routes', 'phanbovip.js');
const fFe = doc('frontend', 'js', 'module.phanbovip.js');
const fKH = doc('frontend', 'js', 'module.khohang.js');
const fS = doc('backend', 'server.js');
const fDB = doc('backend', 'routes', 'dashboard.js');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const mig = doc('database', 'migration_v938.sql');
const fZ = doc('frontend', 'js', 'module.zalo.js');   // v11.52: nút 📊 Doanh số ở Zalo bán hàng
/* v11.47: .bat chep sach xong tu xoa dong danh sach (ghi DA_CHEP.txt) => "da co trong danh sach" = .bat HOAC DA_CHEP.txt */
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const MO = '/' + '*', DONG = '*' + '/';
function boComment(x) { let s = String(x), ra = '', i = 0; while (i < s.length) { const a = s.indexOf(MO, i); if (a < 0) { ra += s.slice(i); break; } ra += s.slice(i, a); const b = s.indexOf(DONG, a + 2); if (b < 0) break; i = b + 2; } return ra.replace(/^\s*\/\/[^\n]*$/mg, ''); }

console.log('=== 1. CHẠY THẬT phanBo / chuanHoaCauHinh / tinhBang ===');
let PB = null;
try { PB = require('./phanBoKhachVip'); } catch (e) { ok(false, 'nạp utils/phanBoKhachVip.js', e.message); }
if (PB) {
  const { phanBo, chuanHoaCauHinh, tinhBang, MAC_DINH } = PB;
  const sl = (dt, thuTu, muc) => phanBo(dt, { muc: muc || MAC_DINH.muc, thuTu });
  let k = sl(2000000000, 'caoTruoc');
  ok(k.soLuong.join(',') === '9,0' && k.du === 20000000, "'caoTruoc': 2 tỷ ⇒ 9 VIP + 0 thân thiết, dư 20tr (đúng chữ mục 2.1/2.2)", JSON.stringify(k.soLuong) + ' du=' + k.du);
  k = sl(2000000000, 'thapTruoc');
  ok(k.soLuong.join(',') === '8,1' && k.du === 110000000, "'thapTruoc': 2 tỷ ⇒ 8 VIP + 1 thân thiết, dư 110tr (đúng VÍ DỤ trong quy chế)", JSON.stringify(k.soLuong) + ' du=' + k.du);
  ok(sl(220000000, 'caoTruoc').soLuong.join(',') === '1,0' && sl(130000000, 'caoTruoc').soLuong.join(',') === '0,1', "'caoTruoc': đúng 220tr ⇒ 1 VIP; đúng 130tr ⇒ 1 thân thiết");
  ok(sl(350000000, 'caoTruoc').soLuong.join(',') === '1,1' && sl(350000000, 'caoTruoc').du === 0, "'caoTruoc': 350tr ⇒ 1 VIP + 1 thân thiết (dư chia xuống mốc thấp)");
  ok(sl(220000000, 'thapTruoc').soLuong.join(',') === '0,1' && sl(220000000, 'thapTruoc').du === 90000000, "'thapTruoc': đúng 220tr chỉ được 1 thân thiết (điểm lệch với mục 2.1 — người dùng tự chọn)");
  ok(sl(100000000, 'caoTruoc').soLuong.join(',') === '0,0' && sl(100000000, 'caoTruoc').du === 100000000, 'chưa đạt mốc thấp nhất ⇒ 0 + 0, dư = toàn bộ');
  ok(sl(-5, 'caoTruoc').soLuong.join(',') === '0,0' && sl('abc', 'caoTruoc').soLuong.join(',') === '0,0' && sl(null, 'caoTruoc').du === 0, 'doanh thu âm / chữ / null ⇒ 0, không nổ');
  const ba = [{ ten: 'Kim cương', tien: 500000000 }, { ten: 'Thân thiết', tien: 130000000 }, { ten: 'VIP', tien: 220000000 }];
  k = sl(1000000000, 'caoTruoc', ba);
  ok(k.muc.map(m => m.tien).join(',') === '500000000,220000000,130000000' && k.soLuong.join(',') === '2,0,0', 'ba mốc nhập lộn thứ tự ⇒ tự xếp giảm dần; 1 tỷ ⇒ 2 Kim cương');
  k = sl(1000000000, 'thapTruoc', ba);
  ok(k.soLuong.join(',') === '1,1,2' && k.du === 20000000, "'thapTruoc' ba mốc: 1 tỷ ⇒ dành 1 TT (130), còn 870 ⇒ 1 KC (500) + 1 VIP (220) + thêm 1 TT (130), dư 20tr", JSON.stringify(k.soLuong) + ' du=' + k.du);
  const c = chuanHoaCauHinh({ muc: [{ ten: '', tien: '220000000' }, { ten: 'x', tien: 0 }, { ten: 'y', tien: -3 }], thuTu: 'bay', chietKhau: 250,
    khach: [{ id: 5, ten: ' Cty A ' }, { id: 6, ten: 'cty a' }, { id: 0, ten: 'B' }, { ten: '' }] });
  ok(c.muc.length === 1 && c.muc[0].ten === 'Mốc 1' && c.muc[0].tien === 220000000, 'chuẩn hoá mốc: bỏ mốc ≤ 0, tên trống ⇒ "Mốc 1", tiền chuỗi ⇒ số', JSON.stringify(c.muc));
  ok(c.thuTu === 'caoTruoc' && c.chietKhau === 100 && c.truTraLai === true, "thuTu lạ ⇒ 'caoTruoc'; % CK kẹp 0–100; mặc định trừ hàng trả lại");
  ok(c.khach.length === 2 && c.khach[0].ten === 'Cty A' && c.khach[0].id === 5 && c.khach[1].id === null, 'khách: trim tên, trùng (không phân biệt hoa thường) bỏ, id 0 ⇒ null, tên rỗng bỏ', JSON.stringify(c.khach));
  ok(chuanHoaCauHinh({ muc: [] }).muc.length === 2 && chuanHoaCauHinh(null).muc[0].tien === 220000000, 'không có mốc ⇒ mặc định VIP 220tr / thân thiết 130tr');
  const rows = [
    /* doanhThu = TongTienHang (đã CK 33%); tienCK = CK NPP 17% ở chân phiếu; truocVAT = doanhThu − tienCK. */
    { ten: 'NPP 1', soPhieu: 12, doanhThu: 2010000000, tienCK: 341700000, truocVAT: 1668300000, traLai: 10000000 },
    { ten: 'NPP 2', soPhieu: 3, doanhThu: 201000000, tienCK: 34170000, truocVAT: 166830000, traLai: 0 },
    { ten: 'NPP 3', soPhieu: 0, doanhThu: 0, tienCK: 0, truocVAT: 0, traLai: 0 },
  ];
  const b = tinhBang(rows, { thuTu: 'caoTruoc', truTraLai: true });
  ok(b.dong[0].dtTinh === 2000000000 && b.dong[0].soLuong.join(',') === '9,0' && b.dong[0].phanTramCK === 17, 'bảng: NPP1 TongTienHang 2,01 tỷ − trả 10tr = 2 tỷ ⇒ 9 VIP (mốc tính TRƯỚC CK NPP); % CK NPP đối chiếu = 17', JSON.stringify(b.dong[0].soLuong) + ' ck=' + b.dong[0].phanTramCK);
  ok(b.dong[0].truocVAT === 1668300000 && b.tong.tienCK === 375870000 && b.tong.truocVAT === 1835130000, 'bảng giữ cột đối chiếu CK NPP + DT trước VAT (không đem tính mốc)');
  ok(b.dong[1].soLuong.join(',') === '0,1' && b.dong[1].du === 71000000 && b.dong[2].datMoc === false && b.dong[2].phanTramCK === null, 'NPP2 201tr ⇒ 1 thân thiết dư 71tr; NPP3 không phiếu ⇒ không đạt, % CK trống');
  ok(b.tong.soLuong.join(',') === '9,1' && b.tong.dtTinh === 2201000000 && b.tong.soKhachDat === 2 && b.tong.soKhach === 3, 'tổng: 9 VIP + 1 TT, 2/3 NPP đạt mốc');
  const b2 = tinhBang(rows, { thuTu: 'caoTruoc', truTraLai: false });
  ok(b2.dong[0].dtTinh === 2010000000 && b2.dong[0].soLuong.join(',') === '9,0', 'tắt "trừ hàng trả lại" ⇒ tính trên 2,01 tỷ');
}

console.log('\n=== 2. routes/phanbovip.js — mốc tính trên TongTienHang (đã CK 33%, TRƯỚC CK NPP 17%, trước VAT) ===');
const rCode = boComment(fR);
ok(/requireChucNang\('KHOHANG', 'phanbovip', 'view'\)/.test(fR) && /requireChucNang\('KHOHANG', 'phanbovip'\)/.test(fR), 'XEM/SUA đi qua chức năng KHOHANG/phanbovip');
ok(/requirePermission\('KHOHANG', 'view'\)/.test(fR) && /requirePermission\('KHOHANG', 'edit'\)/.test(fR), 'quyền phân hệ KHOHANG view / edit');
["TrangThai <> N'Đã hủy'", 'LTRIM(RTRIM(TenKhach))'].forEach(t => ok(fR.indexOf(t) >= 0 && fDB.indexOf(t) >= 0, 'route và Dashboard cùng cách gom khách / lọc phiếu huỷ: ' + t));
ok((rCode.match(/SUM\(TongTienHang\) AS DoanhThu/g) || []).length === 2, '🔴 doanh thu tính mốc = SUM(TongTienHang) ở cả /bang lẫn /khach (đã CK 33%, TRƯỚC CK NPP 17%, trước VAT)');
ok(!/SUM\(TienTruocVAT\) AS DoanhThu/.test(rCode) && !/SUM\(ISNULL\(TienTruocVAT, 0\)\) AS TraLai/.test(rCode), 'phép kiểm NGƯỢC: định nghĩa cũ v11.34 (TienTruocVAT = sau cả 17%) đã biến mất khỏi mã');
ok(/SUM\(ISNULL\(TongTienHang, 0\)\) AS TraLai/.test(fR), 'hàng trả lại trừ cùng lớp (PhieuNhapLai.TongTienHang)');
ok(/SUM\(TienCKNPP\) AS TienCK, SUM\(TienTruocVAT\) AS TruocVAT/.test(fR), 'trả kèm CK NPP + DT trước VAT chỉ để đối chiếu');
ok(/SUM\(TienTruocVAT\) AS DoanhThu/.test(fDB), 'Dashboard vẫn tính doanh thu sau cả CK NPP (TienTruocVAT) — hai màn khác nhau CÓ CHỦ Ý, bộ kiểm ghi nhận để không ai "sửa cho khớp"');
ok(!/chietKhau\s*\/\s*100/.test(rCode) && !/\* 0\.67/.test(rCode) && !/\(1 - /.test(rCode), 'KHÔNG nhân % chiết khấu vào doanh thu (phiếu đã sau CK NPP)');
ok(/coBang\(pool, 'PhieuNhapLai'\)/.test(fR) && /NgayNhap >= @tu AND NgayNhap <= @den/.test(fR), 'hàng trả lại: gác bảng PhieuNhapLai, lọc theo NgayNhap (như Dashboard)');
ok(/NgayBan >= @tu AND NgayBan <= @den/.test(fR) && /laNgay\(req\.query\.tuNgay\)/.test(fR), 'kỳ theo NgayBan, ngày sai định dạng ⇒ mặc định đầu năm → hôm nay');
ok(/PB\.chuanHoaCauHinh\(Object\.assign\(\{\}, cu, b\)\)/.test(fR), 'PUT /cauhinh lưu TỪNG PHẦN (hộp Mốc và hộp Khách không ghi đè nhau)');
ok(/router\.post\('\/thu', XEM, /.test(fR) && /PB\.phanBo\(dt, cfg\)/.test(fR), 'POST /thu: ví dụ tính ở máy chủ bằng đúng phanBo');
ok(/KHOA_CAU_HINH/.test(fR) && /FROM CauHinh WHERE Khoa = @k/.test(fR) && /INSERT INTO CauHinh \(Khoa, GiaTri\)/.test(fR), 'cấu hình trong CauHinh (Khoa/GiaTri) — không bảng mới');
ok(/kq\.dong\.sort\(\(a, b\) => b\.dtTinh - a\.dtTinh\)/.test(fR), 'bảng xếp NPP doanh thu cao lên trước');

console.log('\n=== 3. module.phanbovip.js — không chép phép chia, in khổ ngang, cột mốc động ===');
const feCode = boComment(fFe);
ok(/window\.ModulePhanBoVip = \(function \(\) \{/.test(fFe) && /return \{ render \};/.test(fFe), 'module xuất render');
ok(/effectivePerm\(user, 'KHOHANG', 'phanbovip', rawPerm\)/.test(fFe), 'quyền theo chức năng KHOHANG/phanbovip (effectivePerm)');
ok(/apiPost\(API \+ '\/thu', \{ muc: docMoc\(\), thuTu: thuTu\(\)/.test(fFe) && !/Math\.floor\(/.test(feCode), 'ví dụ trong hộp Mốc gọi máy chủ — màn hình KHÔNG có bản chép phép chia');
ok(/khoGiay: 'A4', chieuGiay: 'ngang'/.test(fFe) && !/@page/.test(feCode), 'in: A4 ngang qua khoGiay/chieuGiay (ba chỗ một nguồn), không tự khai @page');
ok(/Tổng cộng \(đã CK shop\)<\/th>/.test(fFe) && /CK NPP \(đối chiếu\)/.test(fFe) && /DT trước VAT/.test(fFe) && /\$\{fmtTien\(r\.doanhThu\)\}/.test(fFe), 'bảng: cột "Tổng cộng (đã CK shop)" = dòng TỔNG CỘNG của phiếu là cơ sở tính; CK NPP và DT trước VAT chỉ đối chiếu');
ok(/CHƯA trừ CK NPP ở chân phiếu, chưa VAT/.test(fFe), 'chú thích dưới bảng nói rõ lớp chiết khấu nào đã trừ, lớp nào chưa');
ok(/muc\.map\(m => `<th class="num">\$\{esc\(m\.ten\)\}<\/th>`\)/.test(fFe) && /r\.soLuong\.map\(\(n, j\)/.test(fFe), 'cột theo từng mốc sinh động theo cfg.muc (thêm hạng không sửa mã)');
ok(/<table class="data-table" data-nostt>/.test(fFe), 'bảng tự vẽ STT (data-nostt)');
ok(/apiPut\(API \+ '\/cauhinh', \{ muc, thuTu: thuTu\(\)/.test(fFe) && /apiPut\(API \+ '\/cauhinh', \{ khach \}\)/.test(fFe), 'hai hộp lưu hai phần riêng (muc… / khach)');
ok(/name="pbThuTu" value="caoTruoc"/.test(fFe) && /name="pbThuTu" value="thapTruoc"/.test(fFe) && /8 VIP \+ 1 thân thiết/.test(fFe), 'hộp Mốc nêu rõ hai cách chia kèm con số để người dùng chọn');
ok(/const modal = openModal\(/.test(fFe) && !/document\.querySelectorAll/.test(feCode), 'tìm trong modal do openModal trả về (bài học v6.69.1)');

console.log('\n=== 4. Nối vào phần mềm ===');
ok(/\{ key: 'phanbovip', label: 'Phân bổ khách VIP' \}/.test(fKH), 'module.khohang.js: có tab phanbovip');
ok(/activeTab === 'phanbovip'/.test(fKH) && /window\.ModulePhanBoVip\.render\(container, user, activeTab\)/.test(fKH) && /Chưa nạp module\.phanbovip\.js/.test(fKH), 'khohang.js uỷ quyền sang ModulePhanBoVip, thiếu script thì nói rõ');
ok(/app\.use\('\/api\/phanbovip', require\('\.\/routes\/phanbovip'\)\)/.test(fS) && /Không nạp được routes\/phanbovip\.js/.test(fS), 'server.js mount /api/phanbovip trong try/catch');
['module.phanbovip.js', 'module.khohang.js'].forEach(f => {
  const mau = new RegExp(f.replace(/\./g, '\\.') + '\\?v=([\\d.]+)');
  const a = (idx.match(mau) || [])[1], b = (mob.match(mau) || [])[1];
  ok(!!a && a === b, `${f}: index.html và m.html CÙNG ?v=`, `index=${a} m=${b}`);
});
[idx, mob].forEach((h, i) => ok(h.indexOf('module.phanbovip.js?v=') > 0 && h.indexOf('module.phanbovip.js?v=') < h.indexOf('/js/app.js?v='), (i ? 'm.html' : 'index.html') + ': module.phanbovip.js đứng TRƯỚC app.js'));
ok(/MaChucNang = N'phanbovip'/.test(mig) && /VALUES \(N'KHOHANG', N'phanbovip', N'Phân bổ khách VIP \/ thân thiết'/.test(mig), 'migration_v938: ChucNang KHOHANG/phanbovip');
ok(/IF OBJECT_ID\('dbo\.CauHinh', 'U'\) IS NULL/.test(mig) && !/\/\*/.test(mig.slice(mig.indexOf('SET NOCOUNT ON'))), 'migration_v938: gác bảng CauHinh, phần chạy chỉ "--"');
['backend\\routes\\phanbovip.js', 'backend\\utils\\phanBoKhachVip.js', 'frontend\\js\\module.phanbovip.js', 'database\\migration_v938.sql', 'backend\\utils\\kiem_phan_bo_vip.js', 'frontend\\js\\module.khohang.js', 'backend\\server.js']
  .forEach(f => ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat chép ' + f));

console.log('\n=== 5. v11.36: kỳ theo THÁNG (từ tháng → đến tháng), lưu vào cấu hình ===');
if (PB) {
  const c = PB.chuanHoaCauHinh({ kyTu: '2026-01', kyDen: '2026-6' });
  ok(c.kyTu === '2026-01' && c.kyDen === '', "kyTu/kyDen chỉ nhận 'YYYY-MM' (2026-6 ⇒ bỏ)", JSON.stringify([c.kyTu, c.kyDen]));
  ok(PB.chuanHoaCauHinh({ kyTu: '2026-13' }).kyTu === '' && PB.chuanHoaCauHinh(null).kyTu === '', 'tháng 13 / không khai ⇒ rỗng');
}
{
  const vm = require('vm');
  const m = fFe.match(/  function thangSangNgay\(kyTu, kyDen\) \{[\s\S]*?\n  \}/);
  ok(!!m, 'cắt được thangSangNgay');
  if (m) {
    const ctx = vm.createContext({ Date, Number, String, RegExp });
    vm.runInContext("const pad2 = (n) => String(n).padStart(2, '0'); const ky = { tu: '2026-01', den: '2026-12' };\n" + m[0] + '\n;__ra = thangSangNgay;', ctx);
    const f = ctx.__ra;
    ok(JSON.stringify(f('2026-01', '2026-02')) === '{"tuNgay":"2026-01-01","denNgay":"2026-02-28"}', 'tháng 1 → tháng 2/2026 ⇒ 01/01 → 28/02', JSON.stringify(f('2026-01', '2026-02')));
    ok(f('2024-02', '2024-02').denNgay === '2024-02-29' && f('2026-11', '2026-12').denNgay === '2026-12-31', 'năm nhuận 29/02; tháng 12 ⇒ 31/12 (tính UTC, không lệch múi giờ)');
    ok(f('bay', 'cung bay').tuNgay === '2026-01-01' && f('bay', 'cung bay').denNgay === '2026-12-31', 'tham số bậy ⇒ dùng kỳ đang chọn');
  }
}
ok(['pbThangTu', 'pbNamTu', 'pbThangDen', 'pbNamDen'].every(id => fFe.indexOf("'" + id + "'") >= 0) && !/type="date"/.test(fFe), 'thanh công cụ: 4 ô chọn tháng/năm, không còn ô ngày');
ok(/apiPut\(API \+ '\/cauhinh', \{ kyTu: ky\.tu, kyDen: ky\.den \}\)/.test(fFe) && /if \(cfg\.kyTu\) ky\.tu = cfg\.kyTu;/.test(fFe), '💾 Lưu kỳ ghi kyTu/kyDen vào cấu hình; mở màn lấy lại kỳ đã lưu');
ok(/const ng = thangSangNgay\(ky\.tu, ky\.den\);/.test(fFe) && /encodeURIComponent\(ng\.tuNgay\)/.test(fFe), 'tính: tháng ⇒ ngày đầu / ngày cuối rồi mới gọi /bang (route vẫn theo ngày)');
ok(/ky\.tu > ky\.den/.test(fFe), 'chặn tháng bắt đầu sau tháng kết thúc');

console.log('\n=== 4. v11.49 — bỏ phiếu hàng sale (CK NPP = 0) khỏi doanh thu tính mốc ===');
{
  const { chuanHoaCauHinh, tinhBang } = require('./phanBoKhachVip');
  ok(chuanHoaCauHinh({}).boPhieuSale === true && chuanHoaCauHinh({ boPhieuSale: false }).boPhieuSale === false && chuanHoaCauHinh({ boPhieuSale: 'x' }).boPhieuSale === true, 'cấu hình boPhieuSale: mặc định bật, tắt được');
  /* NPP1: 14 phiếu 2,21 tỷ, trong đó 2 phiếu sale 200tr (CK NPP 0); trả lại 10tr thường + 5tr của phiếu sale */
  const rows = [{ ten: 'NPP 1', soPhieu: 14, doanhThu: 2210000000, tienCK: 341700000, truocVAT: 2210000000 - 341700000, traLai: 15000000, soPhieuSale: 2, dtSale: 200000000, traLaiSale: 5000000 }];
  const b = tinhBang(rows, { thuTu: 'caoTruoc', truTraLai: true, boPhieuSale: true });
  ok(b.dong[0].soPhieu === 12 && b.dong[0].doanhThu === 2010000000 && b.dong[0].traLai === 10000000 && b.dong[0].dtTinh === 2000000000 && b.dong[0].soLuong.join(',') === '9,0', 'bật: 2,21 tỷ − 200tr sale − (15tr − 5tr trả sale) = 2 tỷ ⇒ 9 VIP; số phiếu 12', JSON.stringify([b.dong[0].soPhieu, b.dong[0].doanhThu, b.dong[0].traLai, b.dong[0].dtTinh]));
  ok(b.dong[0].truocVAT === 2210000000 - 341700000 - 200000000 && b.dong[0].phanTramCK === 17 && b.dong[0].soPhieuSale === 2 && b.dong[0].dtSale === 200000000 && b.tong.soPhieuSale === 2 && b.tong.dtSale === 200000000, 'DT trước VAT bỏ phần sale; % CK NPP đối chiếu về đúng 17; tổng có soPhieuSale/dtSale', String(b.dong[0].truocVAT) + ' ' + b.dong[0].phanTramCK);
  const b2 = tinhBang(rows, { thuTu: 'caoTruoc', truTraLai: true, boPhieuSale: false });
  ok(b2.dong[0].soPhieu === 14 && b2.dong[0].dtTinh === 2195000000 && b2.dong[0].soLuong.join(',') === '9,1' && b2.dong[0].du === 85000000 && b2.dong[0].soPhieuSale === 0, 'tắt: tính cả sale: 2,21 tỷ − 15tr = 2,195 tỷ ⇒ 9 VIP + 1 thân thiết (dư 215tr còn đủ 1 suất 130tr), dư 85tr; soPhieuSale = 0 (không hiện)', JSON.stringify([b2.dong[0].soLuong, b2.dong[0].du]));
  const b3 = tinhBang([{ ten: 'x', soPhieu: 3, doanhThu: 300000000, tienCK: 51000000, truocVAT: 249000000, traLai: 0 }], { boPhieuSale: true });
  ok(b3.dong[0].doanhThu === 300000000 && b3.dong[0].soPhieu === 3 && b3.dong[0].truocVAT === 249000000, 'dòng không có số liệu sale (route cũ / thiếu cột) ⇒ y như trước');
  ok(/ISNULL\(PhanTramCKNPP, 0\) <= 0 THEN TongTienHang ELSE 0 END\) AS DtSale/.test(fR) && /ISNULL\(PhanTramCKNPP, 0\) <= 0 THEN 1 ELSE 0 END\) AS SoPhieuSale/.test(fR), 'route: đếm TÁCH phiếu CK NPP = 0 (SoPhieuSale, DtSale) — không trừ ở SQL');
  ok(/ISNULL\(PhanTramCKNPP, 0\) <= 0 THEN ISNULL\(TongTienHang, 0\) ELSE 0 END\) AS TraLaiSale/.test(fR) && /coCot\(pool, 'PhieuNhapLai', 'PhanTramCKNPP'\)/.test(fR), 'route: hàng trả lại của phiếu sale cũng tách (TraLaiSale), có gác cột');
  ok(/coCot\(pool, 'PhieuBanHang', 'PhanTramCKNPP'\)/.test(fR) && /không nhận ra phiếu hàng sale/.test(fR) && /, 0 AS SoPhieuSale, 0 AS DtSale/.test(fR), 'route: thiếu cột ⇒ 0 + cảnh báo, không chết');
  ok(/soPhieuSale: b \? so\(b\.SoPhieuSale\) : 0, dtSale: b \? so\(b\.DtSale\) : 0, traLaiSale: t \? so\(t\.TraLaiSale\) : 0/.test(fR), 'route truyền 3 số sale vào tinhBang (luật nằm MỘT chỗ)');
  ok(/id="pbBoSale"/.test(fFe) && /boPhieuSale: modal\.querySelector\('#pbBoSale'\)\.checked/.test(fFe) && /Phiếu sale bỏ/.test(fFe) && /bỏ phiếu hàng sale \(CK NPP = 0\)/.test(fFe), 'màn: ô tick Hàng sale, cột "Phiếu sale bỏ", tóm tắt cấu hình');
  const fI = doc('frontend', 'index.html'), fM = doc('frontend', 'm.html');
  const vI = (fI.match(/module\.phanbovip\.js\?v=([\d.]+)/) || [])[1], vM = (fM.match(/module\.phanbovip\.js\?v=([\d.]+)/) || [])[1];
  ok(vI && vI === vM && vI !== '11.36', 'index.html + m.html cùng ?v= cho module.phanbovip.js, đã bump khỏi 11.36 (' + vI + ')');
}

console.log('\n=== 6. v11.52 — Zalo bán hàng: nút 📊 Doanh số = dòng của khách trong ĐÚNG bảng phân bổ, dựng ảnh gửi khách ===');
if (PB) {
  ok(typeof PB.thangSangNgay === 'function', 'utils xuất thangSangNgay (bản máy chủ — màn Zalo gửi THÁNG, máy chủ đổi ra ngày)');
  if (typeof PB.thangSangNgay === 'function') {
    const f = PB.thangSangNgay;
    ok(JSON.stringify(f('2026-01', '2026-02')) === '{"kyTu":"2026-01","kyDen":"2026-02","tuNgay":"2026-01-01","denNgay":"2026-02-28"}', 'máy chủ: 2026-01 → 2026-02 ⇒ 01/01 → 28/02 (khớp bản màn hình ở mục 5)', JSON.stringify(f('2026-01', '2026-02')));
    ok(f('2024-02', '2024-02').denNgay === '2024-02-29' && f('2026-11', '2026-12').denNgay === '2026-12-31', 'năm nhuận 29/02; tháng 12 ⇒ 31/12');
    const nay = new Date(), bay = f('bay', '2026-13');
    ok(bay.kyTu === nay.getFullYear() + '-01' && bay.kyDen === nay.getFullYear() + '-' + String(nay.getMonth() + 1).padStart(2, '0'), 'tháng bậy / tháng 13 ⇒ đầu năm nay → tháng này', JSON.stringify(bay));
  }
}
ok(/async function tinhBangKy\(pool, tu, den, themKhach, cfgSan\)/.test(fR) && /await tinhBangKy\(pool, tu, den\)/.test(fR) && /await tinhBangKy\(pool, ky\.tuNgay, ky\.denNgay, /.test(fR), '/bang và /doanhso/:khachId cùng đi qua tinhBangKy (MỘT phép tính, §0.2)');
ok((rCode.match(/SUM\(TongTienHang\) AS DoanhThu/g) || []).length === 2 && (rCode.match(/PB\.tinhBang\(/g) || []).length === 2, 'tách hàm KHÔNG đẻ câu SQL / phép tính thứ hai (vẫn 2 SUM: /khach + tinhBangKy; tinhBang gọi 2 chỗ trong tinhBangKy)');
ok(/const ZALO_XEM = \[requireAuth, requirePermission\('KHOHANG', 'view'\), requireChucNang\('KHOHANG', 'zalo'\)\]/.test(fR) && /router\.get\('\/doanhso\/:khachId', ZALO_XEM, /.test(fR), 'route /doanhso/:khachId: quyền của người dùng Zalo bán hàng (KHOHANG/zalo), không đòi quyền xem cả bảng');
ok(/PB\.thangSangNgay\(req\.query\.kyTu \|\| cfg\.kyTu, req\.query\.kyDen \|\| cfg\.kyDen\)/.test(fR) && /if \(ky\.kyTu > ky\.kyDen\) return res\.status\(400\)/.test(fR), 'kỳ: ?kyTu/kyDen (tháng) > kỳ đã lưu trong cấu hình > đầu năm → tháng này; tháng đầu sau tháng cuối ⇒ 400');
ok(/cfg\.khach\.find\(k => k\.id === kh\.KhachHangID\)/.test(fR) && /trongDanhSach: !!trongCfg/.test(fR) && /ngoaiDanhSach: true/.test(fR) && /trongCfg \? \[\] : \[\{ id: kh\.KhachHangID, ten: kh\.Ten \}\]/.test(fR), 'khách ngoài danh sách áp dụng vẫn tính được (thêm tạm vào rows), trả cờ trongDanhSach; trong danh sách thì lấy tên của cấu hình');
ok(/WHERE KhachHangID = @id/.test(fR) && /Không thấy khách hàng #/.test(fR) && /sql\.Int, id\)/.test(fR), 'khách không có trong danh mục ⇒ 404 rõ ràng; id qua tham số');
ok(/id="zlDoanhSo"/.test(fZ) && /\$\{ht\.KhachHangID \? '' : ' disabled'\}/.test(fZ) && /moGuiDoanhSo\(\)\.catch/.test(fZ), 'module.zalo: nút 📊 Doanh số ở đầu khung chat, mờ khi hội thoại chưa gắn khách');
ok(/apiGet\('\/api\/phanbovip\/doanhso\/' \+ khachId\)/.test(fZ) && /'\?kyTu=' \+ encodeURIComponent\(tu\) \+ '&kyDen=' \+ encodeURIComponent\(den\)/.test(fZ), 'lấy số từ /api/phanbovip/doanhso/:id; đổi kỳ gửi THÁNG lên máy chủ (màn không chép phép đổi tháng → ngày)');
ok(/await guiAnhTuHtml\(htmlDoanhSo\(d\), 'DoanhSo_'/.test(fZ) && (fZ.match(/napHtml2Canvas\(\)/g) || []).length === 2, 'dựng + gửi ảnh qua ĐÚNG đường ảnh phiếu bán hàng (guiAnhTuHtml) — không mở đường html2canvas thứ hai');
ok(/id="zlDsXem"/.test(fZ) && /id="zlDsGui"/.test(fZ) && /if \(ht !== hThread\) throw new Error\('Đã chuyển sang hội thoại khác — không gửi\.'\);/.test(fZ), 'hộp xem trước ảnh rồi mới gửi; đổi hội thoại giữa chừng thì không gửi');
ok(/type="month" id="zlDsTu"/.test(fZ) && /type="month" id="zlDsDen"/.test(fZ) && /if \(tu > den\) throw/.test(fZ), 'chọn lại kỳ theo tháng, chặn tháng đầu sau tháng cuối');
{
  const a = fZ.indexOf('function htmlDoanhSo(d) {'), b = fZ.indexOf('const chuKemDoanhSo');
  ok(a > 0 && b > a && fZ.slice(a, b).indexOf(MO) < 0 && (fZ.slice(a, b).match(/`/g) || []).length % 2 === 0, 'thân htmlDoanhSo: không comment khối trong template, số dấu nháy ngược chẵn (bẫy §2)');
}
{
  const vm = require('vm');
  const mH = fZ.match(/  function htmlDoanhSo\(d\) \{[\s\S]*?\n  \}/);
  const mN = fZ.match(/  const nhanThangDs = [^\n]*\n/);
  const mK = fZ.match(/  const chuKemDoanhSo = [\s\S]*?\n  \};\n/);
  ok(!!mH && !!mN && !!mK, 'cắt được htmlDoanhSo / nhanThangDs / chuKemDoanhSo để chạy thật');
  if (mH && mN && mK) {
    const cham = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const ctx = vm.createContext({ Number, String, Array, Boolean, Math, esc: (s) => String(s == null ? '' : s), fmtTien: cham, fmtNumber: cham, fmtDate: (s) => String(s || '') });
    try {
      vm.runInContext(mN[0] + mH[0] + '\n' + mK[0] + '\n__h = htmlDoanhSo; __k = chuKemDoanhSo;', ctx);
      const d = { khach: { id: 7, ten: 'NPP Miền Bắc' }, kyTu: '2026-01', kyDen: '2026-12', tuNgay: '2026-01-01', denNgay: '2026-12-31', trongDanhSach: true,
        cfg: { muc: [{ ten: 'Khách hàng VIP', tien: 220000000 }, { ten: 'Khách hàng thân thiết', tien: 130000000 }], thuTu: 'caoTruoc', chietKhau: 33, truTraLai: true, boPhieuSale: true },
        dong: { ten: 'NPP Miền Bắc', soPhieu: 12, doanhThu: 2010000000, traLai: 10000000, dtTinh: 2000000000, soLuong: [9, 0], du: 20000000, soPhieuSale: 2, dtSale: 200000000 } };
      const h = ctx.__h(d);
      ok(/THÔNG BÁO DOANH SỐ BÁN HÀNG/.test(h) && h.indexOf('NPP Miền Bắc') > 0 && /1\/2026 → 12\/2026/.test(h), 'ảnh: tiêu đề, tên khách, kỳ theo tháng');
      ok(h.indexOf('2.010.000.000 đ') > 0 && /− 10\.000\.000 đ/.test(h) && /DOANH SỐ TÍNH MỐC[\s\S]*?2\.000\.000\.000 đ/.test(h), 'ảnh: doanh số đã CK shop, trả lại, DOANH SỐ TÍNH MỐC = 2 tỷ');
      ok(/9 suất Khách hàng VIP/.test(h) && !/suất Khách hàng thân thiết<\/b>/.test(h) && /còn dư 20\.000\.000 đ/.test(h), 'ảnh: đạt 9 suất VIP (mốc 0 suất không liệt kê), còn dư 20tr', h.replace(/\s+/g, ' ').slice(0, 400));
      ok(/Còn thiếu <b>110\.000\.000 đ<\/b> để thêm 1 suất Khách hàng thân thiết/.test(h), 'ảnh: còn thiếu 110tr (130tr − 20tr dư) để thêm 1 suất mốc thấp nhất');
      ok(/Không tính 2 phiếu hàng sale \(200\.000\.000 đ\) vào doanh số tính mốc/.test(h), 'ảnh: ghi rõ phiếu sale không tính');
      const h2 = ctx.__h(Object.assign({}, d, { trongDanhSach: false, dong: Object.assign({}, d.dong, { soLuong: [0, 0], du: 50000000, dtTinh: 50000000, soPhieuSale: 0 }) }));
      ok(!/Chương trình khách hàng/.test(h2) && !/Không tính/.test(h2) && /DOANH SỐ THUẦN[\s\S]*?50\.000\.000 đ/.test(h2), 'khách ngoài danh sách áp dụng ⇒ chỉ doanh số thuần, không khối mốc, không dòng sale');
      const h3 = ctx.__h(Object.assign({}, d, { dong: Object.assign({}, d.dong, { soLuong: [0, 0], du: 50000000, dtTinh: 50000000 }) }));
      ok(/chưa đạt mốc nào/.test(h3) && /Còn thiếu <b>80\.000\.000 đ<\/b> để đạt 1 suất Khách hàng thân thiết/.test(h3), 'trong danh sách nhưng chưa đạt ⇒ "chưa đạt mốc nào" + còn thiếu 80tr để đạt 1 suất');
      ok(ctx.__k(d) === 'Doanh số bán hàng kỳ 1/2026 → 12/2026: 2.000.000.000 đ — đạt 9 Khách hàng VIP', 'chữ kèm ảnh', ctx.__k(d));
    } catch (e) { ok(false, 'chạy thật htmlDoanhSo', e.message); }
  }
}
['frontend\\js\\module.zalo.js', 'backend\\utils\\phanBoKhachVip.js', 'backend\\routes\\phanbovip.js'].forEach(f => ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat chép ' + f));
{
  const vI = (idx.match(/module\.zalo\.js\?v=([\d.]+)/) || [])[1], vM = (mob.match(/module\.zalo\.js\?v=([\d.]+)/) || [])[1];
  ok(vI && vI === vM && vI !== '11.05', 'index.html + m.html cùng ?v= cho module.zalo.js, đã bump khỏi 11.05 (' + vI + ')');
}

/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['phanbovip.js', fR], ['module.phanbovip.js', fFe], ['migration_v938.sql', mig], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
