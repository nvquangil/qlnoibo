/* ================================================================================================
   kiem_he_so_ri_theo_cat.js — v8.92: hệ số Ri → cái ở Đóng gói / Kho nhập lấy theo SỔ CẮT
   ------------------------------------------------------------------------------------------------
   Chạy:  node backend\utils\kiem_he_so_ri_theo_cat.js        (không cần CSDL)

   Nguyen 2026-10-17: lệnh DH2609111 Cắt hệ số 11, Đóng gói / Kho nhập lại quy 1 ri = 1 cái.
   Kiểm: (1) hàm heSoCuaDong THẬT (cắt từ module.qlsx.js) ưu tiên đúng thứ tự dải → Cắt → lệnh;
         (2) mọi chỗ gọi đều truyền `ct`; (3) backend trả HeSoCat và danh sách lệnh SX dùng cùng luật.
   Hàm THẬT, không viết lại: viết lại là tự tay bỏ đi đúng cái mình định kiểm.

   ⚠️ SỬA 24/11: luật v8.92 ("lấy theo sổ Cắt") ĐÃ BỊ THAY ở v9.82/v9.85 — hệ số Ri→cái = số cái trong 1 ri
   (dải.HeSo hoặc DonHangSanXuat.HeSoQuyDoi), hệ số Cắt là cái/LỚP, không dùng nữa. Mục 1–2 và phép
   slKhoNhapTheoDon ở mục 3 kiểm theo luật MỚI; phần còn lại (HeSoCat/HeSoCatLech backend, cảnh báo
   tổng dải ≠ Cắt, file chẩn đoán) vẫn đúng như v8.92.
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const doc = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let dat = 0, truot = 0;
const kiem = (ok, ten, them) => { if (ok) { dat++; console.log('   ✓ ' + ten); } else { truot++; console.log('   ✗ ' + ten + (them ? '  → ' + them : '')); } };

const sFe = doc('../frontend/js/module.qlsx.js');
const sBe = doc('routes/qlsx.js');
const sIndex = doc('../frontend/index.html');
/* SỬA 24/11: module.qlsx.js có 7 chỗ accept="image/*" — dấu mở comment GIẢ, bản cũ bắt đầu "comment" ở
   đó và nuốt mã tới dấu đóng của comment thật kế tiếp (bẫy đã vấp ở kiem_mypay_*). Vô hiệu hoá trước. */
const boComment = (s) => s.replace(/image\/\*/g, 'image_ALL').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* SỬA 24/11: v9.82 (Nguyen 19/11) + v9.85 chốt lại — heSoCuaDong(dai, ct) ĐÃ GỠ, thay bằng caiMotRi(dai).
   Luật mới: hệ số Ri → cái là SỐ CÁI TRONG 1 RI (= số size): dải.HeSo khi tách dải, còn không thì
   DonHangSanXuat.HeSoQuyDoi (ô "Hệ số quy đổi" ở Ra lệnh SX; v9.88 bắt buộc và ≠ 1). Hệ số ở sổ CẮT là
   cái/LỚP — đại lượng KHÁC, KHÔNG còn được lấy làm hệ số Ri (v8.92 làm thế là lỗi gốc: bàn cắt 10 cái/lớp,
   5 size ⇒ 1 lớp = 2 ri chứ không phải 1). Thiếu số cái/ri ⇒ 0 ⇒ ô Ri bị KHOÁ, gõ thẳng Cái, KHÔNG lùi về
   lệnh hay Cắt. Xem khối ghi chú v9.82 ngay trên caiMotRi trong module.qlsx.js và §40/§44 TRIEN_KHAI. */
console.log('=== 1. caiMotRi THẬT (v9.82/v9.85): dải → lệnh.HeSoQuyDoi; KHÔNG lùi về hệ số Cắt ===');
const mHe = sFe.match(/function caiMotRi\(dai\) \{[\s\S]*?\n    \}/);
kiem(!!mHe, 'cắt được caiMotRi(dai) từ module.qlsx.js (heSoCuaDong đã gỡ ở v9.82)');
if (mHe) {
  const lam = (heSoLenh) => new Function('detail', 'return (' + mHe[0] + ')')({ HeSoQuyDoi: heSoLenh });
  const f = lam(11);   // lệnh khai 11 cái/ri
  kiem(f(null) === 11, 'không dải, lệnh khai 11 → 11 (số cái/ri lấy ở ô Hệ số quy đổi của lệnh)', String(f(null)));
  kiem(f({ HeSo: 6 }) === 6, 'có dải hệ số 6 → 6 (dải thắng lệnh)', String(f({ HeSo: 6 })));
  kiem(f({ HeSo: 0 }) === 0 && f({ HeSo: null }) === 0, 'dải chưa khai hệ số → 0 (khoá ô Ri), KHÔNG lùi về lệnh');
  kiem(lam(0)(null) === 0 && lam(null)(null) === 0 && lam(undefined)(null) === 0, 'lệnh chưa khai hệ số → 0 (khoá ô Ri, gõ thẳng cái), không ném lỗi');
  kiem(lam(5)(null) === 5, 'lệnh 5 → 5');
  kiem(!/HeSoCat|TongSoLop|BanCat/.test(mHe[0]), 'caiMotRi KHÔNG đụng hệ số Cắt / số lớp / bàn cắt (cái/lớp ≠ cái/ri — lỗi gốc v8.92)');
}

console.log('\n=== 2. Mọi chỗ quy đổi dùng caiMotRi(dai); heSoCuaDong không còn chỗ gọi ===');
const sachFe = boComment(sFe);
const goi = sachFe.match(/caiMotRi\(/g) || [];
kiem(goi.length >= 5, `có ≥ 5 chỗ dùng caiMotRi (đang ${goi.length}: khai báo + Đóng gói + bảng bàn cắt + soLuongRiLe + Kho nhập)`);
kiem(!/heSoCuaDong\s*\(/.test(sachFe), 'KHÔNG còn chỗ nào gọi heSoCuaDong (hàm cũ lấy hệ số Cắt đã gỡ)');
kiem(/function nhanHeSo\(dai, ct\)/.test(sFe), 'có nhanHeSo() — ghi chú nói rõ hệ số lấy từ đâu');
kiem((sFe.match(/nhanHeSo\(dai, ct\)/g) || []).length >= 2, 'ghi chú dưới dòng Đóng gói VÀ Kho nhập đều dùng nhanHeSo');
// Phép "KHÔNG được chứa" chạy trên bản ĐÃ LỌC COMMENT — bài học vấp 3 lần ở kiem_ho_so_nhan_su.js.
kiem(!/\(hệ số \$\{dai \? 'của dải '/.test(sachFe), 'không còn chuỗi ghi chú cũ "hệ số quy đổi của lệnh" viết cứng');
kiem(/tổng hệ số các dải = \$\{fmtNumber\(tongDai\)\} nhưng sổ cắt dùng/.test(sFe),
  'lệnh tách dải mà tổng hệ số dải ≠ Cắt thì cảnh báo đỏ (lỗ có sẵn từ v8.59, nay ít nhất phải nói ra)');
/* SỬA 24/11: v9.85 bỏ câu "lệnh khai X, Cắt dùng Y; lấy theo Cắt". Nay không tách dải thì nhãn nói
   "1 ri = N cái (hệ số quy đổi khai ở lệnh)"; thiếu thì cảnh báo đỏ + ô Ri hiện nhưng KHOÁ (disabled),
   không ẩn, không lùi về đâu (bài học "ẩn nút không nói lý do"). */
kiem(/1 ri = \$\{fmtNumber\(ss\)\} cái \(hệ số quy đổi khai ở lệnh\)/.test(sFe),
  'không tách dải: nhãn nói rõ hệ số lấy ở ô "Hệ số quy đổi" của lệnh');
kiem(/lệnh chưa khai .Hệ số quy đổi. nên chưa quy đổi được Ri/.test(sFe),
  'lệnh chưa khai hệ số → cảnh báo đỏ ngay dưới ô nhập, không đoán');
kiem((sFe.match(/class="(?:dg|kn)-ri-qty" \$\{dk\} placeholder="—" disabled/g) || []).length >= 2,
  'thiếu số cái/ri → ô Ri ở Đóng gói VÀ Kho nhập hiện nhưng KHOÁ (không ẩn, không lùi về lệnh)');

console.log('\n=== 3. Backend ===');
kiem(/HeSoCat: \(!lech && hMax > 0\) \? hMax : null/.test(sBe), 'getCatMauList trả HeSoCat (null khi các cây lệch nhau)');
kiem(/HeSoCatLech: lech \? 1 : 0/.test(sBe), 'getCatMauList trả cờ HeSoCatLech');
kiem(/MIN\(CASE WHEN ISNULL\(cc\.HeSoQuyDoi, 0\) > 0 THEN cc\.HeSoQuyDoi END\) AS HeSoMin/.test(sBe),
  'bỏ qua cây có hệ số NULL/0 khi tính MIN/MAX');
kiem(/TongSoLop: Number\(r\.TongSoLop\) \|\| 0/.test(sBe), 'TongSoLop vẫn trả như cũ (số ri cắt được)');
/* Danh sách lệnh SX ("Đã nhập 43 Ri") phải cùng luật với form — khác luật là hai màn ra hai số. */
/* SỬA 24/11: v9.85 — tách Ri ở danh sách lệnh dùng ĐÚNG số form dùng = DonHangSanXuat.HeSoQuyDoi (số
   cái/ri); bỏ hẳn ưu tiên "hệ số Cắt khi duy nhất" (hc.HMax là cái/LỚP — chia Ri bằng nó là danh sách
   "250 Ri" trong khi form "50 Ri"). CTE heCat vẫn còn, nhưng tongCai KHÔNG được đụng hc.HMin/HMax.
   Cắt riêng khối tongCai rồi mới lọc comment — tránh boComment nuốt đoạn khi gặp dấu mở comment
   trong chuỗi SQL ở chỗ khác của file. */
const iTC = sBe.indexOf('tongCai AS ('), jTC = iTC > -1 ? sBe.indexOf('FROM tongCai', iTC) : -1;
const khoiTongCai = iTC > -1 && jTC > iTC ? boComment(sBe.slice(iTC, jTC)) : '';
kiem(khoiTongCai.length > 0, 'cắt được CTE tongCai của slKhoNhapTheoDon');
kiem(/MAX\(CASE WHEN ISNULL\(d\.HeSoQuyDoi, 0\) > 0 THEN d\.HeSoQuyDoi ELSE 1 END\) AS HeSo/.test(khoiTongCai),
  'slKhoNhapTheoDon: HeSo = DonHangSanXuat.HeSoQuyDoi (số cái/ri) — cùng số với form Kho nhập');
kiem(!/hc\.HM(?:in|ax)/.test(khoiTongCai), 'slKhoNhapTheoDon: KHÔNG còn dùng hệ số Cắt (hc.HMin/HMax) để tách Ri');
kiem(/FLOOR\(SLCai \/ HeSo\)\s+AS SoRi/.test(sBe), 'SoRi dùng FLOOR (HeSo là DECIMAL, không có chia nguyên ngầm)');
kiem(/\.input\('cat', sql\.Int, catStage \|\| 0\)/.test(sBe), 'tham số @cat được khai (không thì câu SQL lỗi "Must declare")');
kiem(/\$\{cteHeCat\}\s*\n\s*tongCai AS/.test(sBe), 'CTE heCat chèn ngay trước tongCai');
/* Danh sách phải LỌC CÂY CHÍNH như form, không thì cây phối (hệ số mặc định 1) làm HMin ≠ HMax
   → lùi về lệnh → danh sách "55 Ri", form "5 Ri". Ba luật L1/L2/L3 phải có đủ. */
/* v8.93: luật chuyển về utils/cayThanhPham.js — kiểm trên CHUỖI SQL hàm đó sinh ra, không dò file. */
kiem(/dieuKienCayThanhPhamMoiLenh\('cc', 't'/.test(sBe), 'heCat gọi hàm dùng chung (bản mọi lệnh)');
const ctp = require('./cayThanhPham');
const heCatSql = ctp.dieuKienCayThanhPhamMoiLenh('cc', 't', true);
kiem(/px\.KieuVai = N'Chính'/.test(heCatSql), 'heCat L1: cây có dòng xuất khai Chính');
kiem(/NOT EXISTS \(SELECT 1 FROM PhieuXuatVaiChiTiet px2[\s\S]*?p2\.DonHangID = t\.DonHangID\)/.test(heCatSql), 'heCat L2: cây không có dòng xuất nào của lệnh');
kiem(/px3\.KieuVai IS NOT NULL/.test(heCatSql), 'heCat L3: lệnh chưa khai Kiểu thì không lọc');
kiem(/pxb\.KieuVai = N'Phối'/.test(heCatSql) && /pxc\.KieuVai = N'Chính'/.test(heCatSql), 'heCat luật B: bản ghi cắt phối bị loại');
kiem(/sd\.Kieu/.test(heCatSql), 'heCat luật sơ đồ (khi có cột Kieu)');
kiem(/heCat AS \([\s\S]*?\),`\s*\n\s*: `heCat AS \(SELECT CAST\(NULL AS INT\)/.test(sBe),
  'cả hai nhánh cteHeCat đều kết thúc bằng dấu phẩy');

console.log('\n=== 4. File chẩn đoán + bump ===');
const sKt = doc('../database/kiem_tra_v892_he_so_ri_lech_cat.sql');
kiem(!/\b(UPDATE|DELETE|INSERT|ALTER|DROP)\b/i.test(boComment(sKt).replace(/--.*$/gm, '')), 'kiem_tra_v892: CHỈ ĐỌC, không có lệnh sửa');
kiem(/DH2609111/.test(sKt), 'kiem_tra_v892: có truy vấn riêng cho DH2609111');
const v = (sIndex.match(/module\.qlsx\.js\?v=([\d.]+)/) || [])[1] || '';
kiem(parseFloat(v) >= 8.92, 'index.html: module.qlsx.js bump ≥ 8.92', 'đang ' + v);

console.log('\n=== 5. Cú pháp: backtick trong comment nằm trong template literal ===');
/* Khối ghi chú v8.92 của tôi có backtick (`.cat-heso`, `heSoCuaDong`) — PHẢI là comment JS trần ở
   cấp code, không được nằm trong template literal (bài học v7.98 / v8.73 sập máy thật). */
const viTri = sFe.indexOf('v8.92 — HỆ SỐ RI → CÁI LẤY THEO SỔ CẮT');
const truoc = sFe.slice(0, viTri);
const soBacktickTruoc = (truoc.match(/`/g) || []).length;
kiem(viTri > 0 && soBacktickTruoc % 2 === 0, 'khối ghi chú v8.92 nằm NGOÀI template literal (số backtick trước nó chẵn)', 'backtick trước: ' + soBacktickTruoc);

console.log(`\n================ KẾT QUẢ: ${dat} đạt / ${truot} sai ================`);
process.exit(truot ? 1 : 0);
