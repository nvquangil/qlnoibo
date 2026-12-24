/* ================================================================================================
   Bộ kiểm v10.98 — ĐẬM / NGHIÊNG CHO MỌI LOẠI KHỐI CỦA TEM

   Nguyen 21/12/2026: *"chỉnh sửa tem mã vạch thêm chức năng đậm nhạt của khối. tất cả các khối,
   chữ đều có đậm, nhạt, nghiêng"* → chốt bỏ "nhạt": *"chỉ là chỉnh chữ đậm hay không đậm"*.

   🔴 THỨ NGUY HIỂM NHẤT Ở BẢN NÀY, và là lý do chính có bộ kiểm:
   mọi khối tạo ra từ trước tới nay đều mang sẵn `dam: 1` (mặc định lúc tạo — xem themKhoi), trong
   khi ô tích CHƯA BAO GIỜ hiện cho Khung / Mã vạch / Hợp quy. Mở ô ra mà đọc thẳng `k.dam` là MỌI
   MẪU TEM CŨ đột nhiên viền dày gấp đôi, dãy số mã vạch thành đậm — tem in ra khác hẳn mà không ai
   đụng vào gì. Vì thế có cờ `dinhDang`: khối KHÔNG PHẢI CHỮ chỉ nghe theo Đậm/Nghiêng khi người
   dùng đã TỰ TÍCH. Phép kiểm dưới đây CHẠY THẬT hàm đó, không grep.

   Chạy:  cd backend && node utils/kiem_dinh_dang_khoi_tem.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2) — khai const giữa file rồi dùng ở mục trên là TDZ. */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.readFileSync(path.join(GOC, ...p), 'utf8');
const fT = doc('frontend', 'js', 'module.temnhan.js');
const fK = doc('frontend', 'js', 'module.tailieukythuat.js');
const idx = doc('frontend', 'index.html');
const m = doc('frontend', 'm.html');
const uT = doc('backend', 'utils', 'temNhan.js');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const cmpV = (a, b) => {
  const A = String(a || 0).split('.').map(Number), B = String(b || 0).split('.').map(Number);
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d; }
  return 0;
};
/* Cắt hàm ra chạy THẬT trong vm — grep chỉ chứng minh "có chữ đó", không chứng minh nó ra số đúng. */
const catHam = (dau, cuoi) => { const i = fT.indexOf(dau); const j = fT.indexOf(cuoi, i); return i < 0 || j < 0 ? null : fT.slice(i, j + cuoi.length); };
const hDD = catHam('  function dinhDangCua(k) {', '\n  }\n');
const ctx = { console };
if (hDD) { vm.createContext(ctx); vm.runInContext(hDD, ctx); }

console.log('=== 1. CHẠY THẬT dinhDangCua() — mẫu tem CŨ phải in Y NHƯ TRƯỚC ===');
ok(!!hDD, 'cắt được hàm dinhDangCua để chạy thật');
if (hDD) {
  ['barcode', 'hopquy', 'khung', 'anh'].forEach(loai => {
    const d = ctx.dinhDangCua({ loai, dam: 1, nghieng: 1 });   // mẫu cũ: có dam=1 nhưng CHƯA có cờ dinhDang
    ok(d.dam === false && d.nghieng === false,
      `🔴 khối "${loai}" của mẫu CŨ (dam=1, chưa tích) ⇒ KHÔNG đậm, KHÔNG nghiêng`,
      JSON.stringify(d));
  });
  const t = ctx.dinhDangCua({ loai: 'text', dam: 1, nghieng: 1 });
  ok(t.dam === true && t.nghieng === true, 'khối CHỮ giữ nguyên hành vi cũ (ô tích của nó đã có từ lâu)');
  ['text', 'barcode', 'hopquy', 'khung'].forEach(loai => {
    const d = ctx.dinhDangCua({ loai, dam: 1, nghieng: 1, daChonDamNghieng: 1 });
    ok(d.dam === true && d.nghieng === true, `người dùng ĐÃ TÍCH ⇒ khối "${loai}" ăn theo`, JSON.stringify(d));
  });
  ok(ctx.dinhDangCua({ loai: 'khung', dam: 0, daChonDamNghieng: 1 }).dam === false, 'bỏ tích thì thôi đậm (không dính vĩnh viễn)');
  /* 🔴 v11.01: cờ KHÔNG được tên `dinhDang` — tên đó là ô "Định dạng: Tiền" của khối chữ, và
     chuanHoaMau() chuẩn hoá nó về 'tien'/'' nên số 1 bị xoá lúc lưu (lỗi Nguyen báo 21/12). */
  ok(ctx.dinhDangCua({ loai: 'barcode', dam: 1, dinhDang: 'tien' }).dam === false,
     '🔴 `dinhDang` (ô Định dạng Tiền) KHÔNG còn bật đậm cho khối mã vạch — hai việc khác nhau, hai cờ khác nhau');
}

console.log('\n=== 2. Renderer đi qua dinhDangCua, không đọc thẳng k.dam ===');
ok(/\+ '\|' \+ \(dinhDangCua\(k\)\.dam \? 'd' : ''\)/.test(fT),
   '🔴 KHOÁ CACHE mã vạch gồm cả đậm/nghiêng — thiếu là bật Đậm xong SVG cũ được dùng lại, bấm không thấy gì đổi');
ok(/fontOptions: \(\(dinhDangCua\(k\)\.dam \? 'bold ' : ''\)/.test(fT), 'dãy số dưới vạch nhận bold/italic qua JsBarcode');
ok(!/width: 2,[\s\S]{0,200}k\.dam/.test(fT), '🔴 KHÔNG đụng độ dày VẠCH — vạch đổi nét là máy quét đọc sai');
ok(/\(dinhDangCua\(k\)\.dam \? ' font-weight="700"' : ''\)/.test(fT), 'hợp quy: chữ quy chuẩn nhận đậm');
ok(/'border:' \+ \(dinhDangCua\(k\)\.dam \? 2 : 1\) \+ 'px solid #000;/.test(fT), 'khung: đậm = viền dày gấp đôi');

console.log('\n=== 3. Ô tích hiện đúng cho từng loại ===');
ok(/function dinhDangKhoiHtml\(k\)/.test(fT), 'có hàm dựng ô tích dùng chung cho mọi loại');
ok(/\+ rieng\n      \+ dinhDangKhoiHtml\(k\)/.test(fT), 'gọi ở phần CHUNG — không nằm trong nhánh riêng của khối chữ');
ok(/const dd = dinhDangCua\(k\);/.test(fT), '🔴 trạng thái ô tích lấy theo dinhDangCua — không hiện "đã tích" trong khi tem in ra không đậm');
ok(/if \(k\.loai === 'anh'\)[\s\S]{0,200}không có chữ nên không có/.test(fT),
   'khối ẢNH: không vẽ ô nào, nói rõ vì sao (không để nút bấm mà không có gì xảy ra)');
ok(/Khung không có chữ nên không có <b>Nghiêng<\/b>/.test(fT), 'khối KHUNG: chỉ có Đậm, nói rõ vì sao không có Nghiêng');
ok(/Vạch luôn giữ nguyên<\/b>/.test(fT), '🔴 màn hình cảnh báo NGAY TẠI CHỖ rằng vạch không đổi');
ok(/if \(k\.loai !== 'text'\) k\.daChonDamNghieng = 1;/.test(fT),
   '🔴 tích ô của khối không phải chữ ⇒ bật cờ daChonDamNghieng (khối đó "chọn dùng" định dạng mới)');

console.log('\n=== 3b. 🔴 DANH SÁCH TRẮNG lúc LƯU — chỗ v10.98 đã vấp ===');
/* chuanHoaMau() DỰNG LẠI từng khối theo danh sách trắng: thuộc tính nào không khai ở đó thì BIẾN
   MẤT lúc lưu — người dùng tích xong, lưu, mở lại thấy mất tích mà không hiểu vì sao. Chính file
   temNhan.js có ghi chú cảnh báo điều này từ v10.51, mà v10.98 vẫn vấp. Nay có phép kiểm. */
ok(/daChonDamNghieng: k\.daChonDamNghieng \? 1 : 0,/.test(uT),
   '🔴 chuanHoaMau() CÓ khai daChonDamNghieng — thiếu là tích Đậm xong lưu lại mất tích');
ok(/dam: k\.dam \? 1 : 0, nghieng: k\.nghieng \? 1 : 0,/.test(uT),
   'dam / nghieng vẫn nằm trong danh sách trắng cho MỌI loại khối');
ok(/dinhDang: k\.dinhDang === 'tien' \? 'tien' : '',/.test(uT),
   'ô "Định dạng: Tiền" của khối chữ giữ nguyên nghĩa cũ — không bị cờ mới giẫm lên');
ok(!/dinhDang: k\.dinhDang \? 1 : 0/.test(uT), 'không có ai biến dinhDang thành cờ 0/1');

console.log('\n=== 3c. 🔴 IN RA PHẢI ĐEN TUYỀN ===');
/* printHtml đặt body{color:#111} — gần đen nhưng KHÔNG phải đen. Máy in tem nhiệt chỉ có đen/trắng
   nên #111 bị PHÁ NỬA TÔNG (in chấm thưa) thay vì tô đặc ⇒ chữ ra xám, nhoè (Nguyen báo 21/12).
   Sửa ở BỌC NGOÀI CON TEM, không sửa printHtml — hàm đó dùng chung cho mọi bản in (§0.1-1). */
ok(/background:#fff;color:#000;overflow:hidden;/.test(fT),
   '🔴 con tem ép màu chữ ĐEN TUYỀN, không thừa kế #111 của printHtml');

console.log('\n=== 4. Ký tự điều khiển thô — grep -P KHÔNG bắt được NUL, phải kiểm bằng JS ===');
/* Lớp ký tự dựng bằng String.fromCharCode, KHÔNG gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['module.temnhan.js', fT], ['module.tailieukythuat.js', fK], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));
ok(/const KHOA_CHUA_KHAI = String\.fromCharCode\(0\) \+ 'chuakhai';/.test(fK),
   '🔴 khoá "chưa khai vật liệu" dựng bằng String.fromCharCode, không gõ thẳng NUL (CLAUDE.md §2)');

console.log('\n=== 5. Chung ===');
// Sàn theo TỪNG module: file nào không sửa ở bản này thì giữ nguyên sàn cũ.
Object.entries({ temnhan: '11.01', tailieukythuat: '10.98' }).forEach(([ten, san]) => {
  const a = (idx.match(new RegExp('module\\.' + ten + '\\.js\\?v=([0-9.]+)')) || [])[1];
  const b = (m.match(new RegExp('module\\.' + ten + '\\.js\\?v=([0-9.]+)')) || [])[1];
  ok(a === b && cmpV(a, san) >= 0, `?v= module.${ten}.js giống nhau và >= ${san} (index=${a}, m=${b})`);
});

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
