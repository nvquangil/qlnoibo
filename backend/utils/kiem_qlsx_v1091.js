/* ================================================================================================
   Bộ kiểm v10.91 — cột "Công đoạn" ở Danh sách lệnh SX: đổi chữ badge còn phải cắt.

   Nguyen 15/12/2026: *"ở danh sách lệnh sx cột công đoạn không còn hiển thị cắt bn sơ đồ mà ghi là
   có mấy sơ đồ cần cắt"*. Chữ cũ "Còn cắt 3/5 sơ đồ" đọc được theo HAI nghĩa ngược nhau (còn 3 chưa
   cắt, hay đã cắt 3 trong 5) nên tổ Cắt hiểu nhầm. Chữ mới: "Có 3 sơ đồ cần cắt".

   ⚠️ CHỈ ĐỔI CHỮ. `ConPhaiCat` (qlsx.js:429) còn là BỘ LỌC quyết định tổ Cắt có thấy lệnh hay không
   (qlsx.js:435) — đụng vào điều kiện đó là đổi danh sách việc của cả tổ, không phải đổi một dòng chữ.

   Chạy:  cd backend && node utils/kiem_qlsx_v1091.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const GOC = path.resolve(__dirname, '..', '..');            // .../QLNoiBo
const F_JS = path.join(GOC, 'frontend', 'js', 'module.qlsx.js');

/* So phiên bản theo SỐ chứ không so chuỗi ("10.9" < "10.10" nếu so chuỗi). Và KHÔNG ghim CỨNG một
   giá trị: ghim là mỗi lần bump bản sau, phép kiểm này lại đỏ oan (CLAUDE.md §2 — bộ kiểm luôn đỏ
   thì không ai đọc nữa). Chỉ cần: hai trang GIỐNG NHAU và KHÔNG THẤP HƠN bản đã giới thiệu thay đổi. */
const cmpV = (a, b) => {
  const A = String(a || 0).split(".").map(Number), B2 = String(b || 0).split(".").map(Number);
  for (let i = 0; i < Math.max(A.length, B2.length); i++) { const d = (A[i] || 0) - (B2[i] || 0); if (d) return d; }
  return 0;
};

let loi = 0;
const ok = (dieuKien, nhan) => { if (!dieuKien) loi++; console.log((dieuKien ? '[OK] ' : '[!!] ') + nhan); };

const js = fs.readFileSync(F_JS, 'utf8');
const idx = fs.readFileSync(path.join(GOC, 'frontend', 'index.html'), 'utf8');
const m = fs.readFileSync(path.join(GOC, 'frontend', 'm.html'), 'utf8');

/* 1–2. Kiểm CÂU MỚI CÓ MẶT + nhánh cũ biến mất về CÚ PHÁP (CLAUDE.md §2: đừng kiểm "câu cũ vắng
   mặt" theo nguyên văn — ghi chú trong mã CÓ trích lại câu cũ để giải thích vì sao đổi). */
ok((js.match(/✂️ Có \$\{o\.SoSoDoConLai\} sơ đồ cần cắt/g) || []).length === 1,
   'badge mới "Có N sơ đồ cần cắt" xuất hiện đúng 1 lần');
ok(!/\$\{o\.SoSoDoConLai\}\/\$\{o\.SoSoDo\}/.test(js),
   'không còn biểu thức "N/M" trong badge (cú pháp cũ đã mất)');

// 3. Số chi tiết không mất đi, chỉ lùi vào tooltip
ok(/title="Đơn có \$\{o\.SoSoDo\} sơ đồ, đã ghi sổ cắt \$\{o\.SoSoDoDaCat\} sơ đồ"/.test(js),
   'tooltip vẫn ghi tổng số sơ đồ và số đã ghi sổ cắt');

// 4. CHỈ đổi chữ: điều kiện hiện badge vẫn là o.ConPhaiCat và frontend không tự tính lại số
const lanDoc = (js.match(/o\.ConPhaiCat/g) || []).length;
ok(lanDoc === 1, `điều kiện hiện badge vẫn là o.ConPhaiCat, đọc ${lanDoc} lần (mong đợi 1) — không đụng bộ lọc quyền qlsx.js:435`);
ok(!/SoSoDoConLai\s*=/.test(js), 'frontend không tự tính lại SoSoDoConLai (vẫn lấy số của máy chủ)');

// 5. ?v= bump và BẰNG NHAU ở cả hai trang (CLAUDE.md §1 — lệch là trang báo "có bản mới" rồi tải lại vô tận)
const vIdx = (idx.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
const vM = (m.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
ok(vIdx === vM, `?v= module.qlsx.js giống nhau ở hai trang: index.html=${vIdx}, m.html=${vM}`);
ok(cmpV(vIdx, '10.91') >= 0, `?v= module.qlsx.js >= 10.91 (thấy ${vIdx}) — không ghim cứng`);

// 6. <script> module đứng TRƯỚC app.js ở cả hai trang (CLAUDE.md §1)
for (const [ten, noiDung] of [['index.html', idx], ['m.html', m]]) {
  const a = noiDung.indexOf('module.qlsx.js'), b = noiDung.search(/\bjs\/app\.js/);
  ok(a !== -1 && b !== -1 && a < b, `${ten}: module.qlsx.js đứng trước app.js`);
}

/* 7. v10.95 — PHÉP KIỂM NÀY ĐẢO LẠI. Trước đây chuoiTim() GÕ THẲNG U+0001 làm dấu ngăn cột,
   nên chỉ dám so với bản ĐÃ COMMIT (so với 0 là đỏ oan vĩnh viễn, mà đỏ thì không ai đọc nữa —
   CLAUDE.md §2). Từ v10.95 dấu ngăn dựng bằng String.fromCharCode (hằng NGAN trong module.qlsx.js)
   ⇒ đòi ĐÚNG 0. Vẫn giữ phép so với HEAD làm lưới chắn thứ hai (không bao giờ được THÊM), để
   lần sau có ai gõ thẳng lại là thấy ngay — xoá hẳn là mất bằng chứng (CLAUDE.md §5).

   Lớp ký tự dựng bằng String.fromCharCode, KHÔNG gõ thẳng ký tự điều khiển vào đây (CLAUDE.md §2):
   gõ thẳng thì chính file bộ kiểm lại là file bẩn, mà ký tự đó vô hình nên hỏng cũng không ai thấy. */
const LOP_CTRL = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8)
               + String.fromCharCode(11) + String.fromCharCode(12)
               + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
const ctrl = new RegExp(LOP_CTRL, 'g');
const nayCo = (js.match(ctrl) || []).length;
let headCo = null;
try {
  headCo = (execSync('git show HEAD:frontend/js/module.qlsx.js', { cwd: GOC, encoding: 'utf8', maxBuffer: 64e6 }).match(ctrl) || []).length;
} catch (e) { /* máy không có git / chưa commit ⇒ bỏ qua phép so, không báo đỏ */ }
ok(nayCo === 0, `module.qlsx.js không còn ký tự điều khiển thô (thấy ${nayCo}) — dấu ngăn dựng bằng hằng NGAN`);
if (headCo === null) ok(true, `(bỏ qua) không đọc được bản HEAD để so — bản hiện tại có ${nayCo} ký tự điều khiển`);
else ok(nayCo <= headCo, `ký tự điều khiển: bản sửa ${nayCo}, bản đã commit ${headCo} — lần sửa này không thêm cái nào`);

// 8. CHÍNH file bộ kiểm cũng phải sạch
ok(!new RegExp(LOP_CTRL).test(fs.readFileSync(__filename, 'utf8')),
   'bản thân bộ kiểm không chứa ký tự điều khiển');

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
