/* ==================================================================================================
   Bộ kiểm v11.30 — DASHBOARD KINH DOANH: BẤM THẺ SỐ ⇒ CHI TIẾT THEO KHÁCH

   Nguyen 23/12/2026: *"Dashboard kinh doanh các mục khi click vào ra chi tiết"*.

   🔴 HAI THỨ BỘ KIỂM NÀY CANH:
     (1) BẢNG CHI TIẾT PHẢI KHỚP THẺ TỪNG ĐỒNG. Chi tiết KHÔNG gọi API riêng, KHÔNG viết SQL mới —
         lấy từ chính `soLieu.rows` mà route /kinhdoanh đã cộng thành `tong` của thẻ. Phép kiểm chạy
         THẬT `dongChiTiet()` với dữ liệu giả và bắt: tổng các dòng = tổng cột của mọi dòng (kể cả
         dòng 0 đã bị giấu), dòng 0 không hiện, số âm (trả thừa) vẫn hiện, tỷ lệ chỉ tính phần dương.
     (2) MỘT ĐƯỜNG MỞ SỔ CÔNG NỢ. Bấm tên khách ở bảng phát sinh lẫn trong bảng chi tiết đều đi qua
         ganMoSoCongNo() — hai bản chép là hai cách kiểm quyền khác nhau.
   Thẻ sổ quỹ: v7.78 Nguyen chốt "không cần chi tiết"; v11.38 (23/12) anh đổi ý "click vào xem chi tiết" ⇒ thẻ bấm ⇒
   ModuleCongNo.soChiTietQuy (sổ quỹ sẵn có của Công nợ), KHÔNG đi qua chi tiết theo khách của thẻ số.

   Chạy:  cd backend && node utils/kiem_dashboard_the_chi_tiet.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const fD = doc('frontend', 'js', 'module.dashboard.js');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const fCN = doc('frontend', 'js', 'module.congno.js');   // v11.38

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const catTu = (dau, cuoi) => { const i = fD.indexOf(dau); if (i < 0) return ''; const j = fD.indexOf(cuoi, i + dau.length); return j < 0 ? fD.slice(i) : fD.slice(i, j); };

console.log('=== 1. THẺ SỐ bấm được ⇒ chi tiết theo khách; thẻ SỔ QUỸ bấm ⇒ sổ quỹ (v11.38) ===');
ok(/function the\(khoa, nhan, gt, mau, phu\)/.test(fD), 'the() nhận khoa ở ĐẦU (mọi lời gọi chỉ thêm một tham số)');
ok(/data-the="\$\{khoa\}"/.test(fD) && /class="db-the"/.test(fD), 'thẻ có khoa ⇒ class db-the + data-the');
const KHOA = ['doanhThu', 'traLai', 'doanhThuThuan', 'daThuKy', 'conNo', 'soKhach'];
KHOA.forEach(k => ok((fD.match(new RegExp("\\$\\{the\\('" + k + "', '")) || []).length === 1, `thẻ '${k}' gọi the('${k}', …) đúng một lần`));
ok((fD.match(/\$\{the\('/g) || []).length === 6, 'đúng 6 lời gọi the( — không thẻ nào thiếu khoa', String((fD.match(/\$\{the\('/g) || []).length));
const daiSoQuy = catTu('  function daiSoQuy() {', '\n  }\n');
ok(daiSoQuy && !/db-the|moChiTietThe/.test(daiSoQuy) && (daiSoQuy.match(/class="db-quy"/g) || []).length === 2, 'thẻ sổ quỹ (daiSoQuy): KHÔNG đi qua chi tiết theo khách; v11.38 bấm ⇒ sổ quỹ (db-quy, cả thẻ vào tổng lẫn thẻ chuyển thẳng)');
ok(/function ganMoSoQuy\(goc\)/.test(fD) && /ganMoSoQuy\(body\)/.test(fD) && /window\.ModuleCongNo\.soChiTietQuy\(el\.dataset\.loai, el\.dataset\.id \|\| null\)/.test(fD), 'v11.38: thẻ quỹ mở ĐÚNG sổ quỹ của Công nợ (soChiTietQuy), một hàm cho mọi thẻ, có đường lùi khi cache cũ');
ok(/soChiTietQuy \};/.test(fCN) && /async function soChiTietQuy\(loai, id, ky\)/.test(fCN), 'module.congno.js xuất soChiTietQuy (hàm sẵn có của tab Sổ quỹ — không viết sổ thứ hai)');
ok(/el\.onclick = \(\) => moChiTietThe\(el\.dataset\.the\)/.test(fD), 'bấm .db-the ⇒ moChiTietThe(khoa)');
ok(/e\.key === 'Enter' \|\| e\.key === ' '/.test(fD), 'Enter / Space trên thẻ cũng mở (role=button, tabindex=0)');

console.log('\n=== 2. CHẠY THẬT dongChiTiet() ===');
const khoi = catTu('  const CHI_TIET_THE = {', '  function moChiTietThe(');
ok(khoi.length > 200, 'cắt được CHI_TIET_THE + dongChiTiet để chạy thật');
let dongChiTiet = null;
try { const ctx = vm.createContext({}); vm.runInContext(khoi + '\n;__ra = { dongChiTiet, CHI_TIET_THE };', ctx); dongChiTiet = ctx.__ra.dongChiTiet; ok(Object.keys(ctx.__ra.CHI_TIET_THE).join(',') === KHOA.join(','), 'CHI_TIET_THE có đúng 6 khoá theo thứ tự thẻ'); }
catch (e) { ok(false, 'chạy được khối chi tiết trong vm', e.message); }
if (dongChiTiet) {
  const rows = [
    { TenKhach: 'A', SoPhieu: 3, DoanhThu: 1000, TraLai: 0,   DoanhThuThuan: 1000, DaThuKy: 500, ConNo: 200, NhomID: 1, TenNhom: 'Sỉ' },
    { TenKhach: 'B', SoPhieu: 1, DoanhThu: 0,    TraLai: 100, DoanhThuThuan: -100, DaThuKy: 0,   ConNo: -50 },
    { TenKhach: 'C', SoPhieu: 5, DoanhThu: 3000, TraLai: 200, DoanhThuThuan: 2800, DaThuKy: 0,   ConNo: 0 },
  ];
  const ten = kq => kq.dong.map(d => d.r.TenKhach).join('');
  const dt = dongChiTiet('doanhThu', rows);
  ok(ten(dt) === 'CA' && dt.tong === 4000, 'doanhThu: xếp giảm dần C, A; bỏ dòng 0 (B); tổng 4000', JSON.stringify({ ten: ten(dt), tong: dt.tong }));
  ok(dt.dong[0].tyLe === 75 && dt.dong[1].tyLe === 25, 'doanhThu: tỷ lệ 75% / 25%', JSON.stringify(dt.dong.map(d => d.tyLe)));
  const cn = dongChiTiet('conNo', rows);
  ok(ten(cn) === 'AB' && cn.tong === 150, 'conNo: giữ số ÂM (B trả thừa −50), bỏ dòng 0 (C); tổng 150 = 200 − 50', JSON.stringify({ ten: ten(cn), tong: cn.tong }));
  ok(cn.dong[0].tyLe === 100 && cn.dong[1].tyLe === null, 'conNo: tỷ lệ chỉ trên phần DƯƠNG (A 100%, B không có %)', JSON.stringify(cn.dong.map(d => d.tyLe)));
  const tl = dongChiTiet('traLai', rows);
  ok(ten(tl) === 'CB' && tl.tong === 300, 'traLai: C 200, B 100; tổng 300');
  const th = dongChiTiet('daThuKy', rows);
  ok(ten(th) === 'A' && th.tong === 500, 'daThuKy: chỉ A; tổng 500');
  const sk = dongChiTiet('soKhach', rows);
  ok(ten(sk) === 'CAB' && sk.tong === 3 && sk.dong.every(d => d.gt === null), 'soKhach: liệt kê HẾT (cả khách số 0), xếp theo doanh thu thuần, tổng = 3 khách');
  ok(dongChiTiet('khongCo', rows) === null, 'khoá lạ ⇒ null (không nổ)');
  /* 🔴 Bất biến quan trọng nhất: tổng bảng chi tiết = tổng cột trên TOÀN BỘ rows = con số trên thẻ
     (route cộng `tong` từ chính rows). Giấu dòng 0 không được làm lệch một đồng. */
  [['doanhThu', 'DoanhThu'], ['traLai', 'TraLai'], ['doanhThuThuan', 'DoanhThuThuan'], ['daThuKy', 'DaThuKy'], ['conNo', 'ConNo']].forEach(([k, cot]) => {
    const kq = dongChiTiet(k, rows), the = rows.reduce((s, r) => s + Number(r[cot] || 0), 0);
    ok(kq.tong === the, `${k}: tổng bảng chi tiết (${kq.tong}) = số trên thẻ (${the})`);
  });
  ok(dongChiTiet('doanhThu', []).dong.length === 0 && dongChiTiet('doanhThu', null).tong === 0, 'rows rỗng / null ⇒ bảng rỗng, tổng 0');
}

console.log('\n=== 3. MỘT ĐƯỜNG mở sổ công nợ + modal tìm trong chính nó ===');
ok((fD.match(/function ganMoSoCongNo\(goc\)/g) || []).length === 1, 'ganMoSoCongNo(goc) định nghĩa đúng một lần');
ok(/ganMoSoCongNo\(body\)/.test(fD) && /ganMoSoCongNo\(modal\)/.test(fD), 'gọi cho CẢ bảng phát sinh (body) lẫn bảng chi tiết (modal)');
ok((fD.match(/querySelectorAll\('\.db-congno'\)/g) || []).length === 1, 'chỉ MỘT chỗ gắn click .db-congno (trong ganMoSoCongNo) — không còn bản chép');
const moCT = catTu('  function moChiTietThe(khoa) {', '\n  }\n');
ok(moCT.length > 300 && /const modal = openModal\(/.test(moCT), 'moChiTietThe hứng phần tử modal do openModal trả về');
ok(moCT && !/document\.querySelectorAll/.test(moCT) && /themOTimTuDong\(modal\)/.test(moCT), 'tìm/gắn TRONG modal (bài học v6.69.1), có ô tìm khách');
ok(/dongChiTiet\(khoa, soLieu\.rows \|\| \[\]\)/.test(moCT), 'chi tiết lấy từ soLieu.rows — không gọi API riêng');
ok(/class="db-congno" data-khach="\$\{escapeHtml\(d\.r\.TenKhach\)\}"/.test(moCT), 'tên khách trong modal là link .db-congno (mở sổ chi tiết công nợ = từng phiếu)');
ok(/khoa !== 'conNo'/.test(moCT) && /Lũy kế đến hiện tại/.test(moCT), 'CÒN NỢ ghi rõ là lũy kế, không theo kỳ (giống phụ đề thẻ)');
ok(/dangLoc \?/.test(moCT) && /Đang LỌC/.test(moCT), 'đang lọc khách/nhóm thì bảng chi tiết cũng báo (bài học v9.87)');

console.log('\n=== 4. Phiên bản + ký tự ===');
{
  const mau = /module\.dashboard\.js\?v=([\d.]+)/;
  const a = (idx.match(mau) || [])[1], b = (mob.match(mau) || [])[1];
  ok(!!a && a === b, 'module.dashboard.js: index.html và m.html CÙNG một ?v=', `index=${a} m=${b}`);
}
/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['module.dashboard.js', fD], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
