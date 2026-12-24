/* ================================================================================================
   Bộ kiểm v10.96 — SỔ CÔNG NỢ BẤM SỐ PHIẾU BÁN HÀNG THÌ SỬA ĐƯỢC

   Nguyen 21/12/2026: *"quản lý công nợ, khi click vào phiếu bán hàng ra màn hình để sửa phiếu"*.

   Anh chốt: GIỮ popup XEM (nó có khối CK NPP / VAT / đã thu theo mẫu Word mà màn sửa không hiện —
   xem ghi chú v8.77 trong module.congno.js) và THÊM nút "✏️ Sửa phiếu" trong đó.

   Hai thứ bộ kiểm này canh, vì hỏng thì không ai thấy ngay:
     1. Luật "ai được sửa phiếu bán hàng" chỉ nằm ở MỘT nơi (module.khohang.js). Chép sang Công nợ
        là hai nơi giữ một luật, lệch lúc nào không biết (CLAUDE.md §0.2).
     2. Popup XEM không bị thay mất. Thay nó bằng màn sửa là mất đúng mấy số người xem sổ cần (§5).

   Chạy:  cd backend && node utils/kiem_sua_phieu_bh_tu_congno.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');

/* 🔴 Đọc HẾT file ở ĐẦU (CLAUDE.md §2): khai const giữa file rồi dùng ở mục trên là TDZ,
   bộ kiểm sập giữa chừng và các mục sau không bao giờ chạy. */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.readFileSync(path.join(GOC, ...p), 'utf8');

const fKho = doc('frontend', 'js', 'module.khohang.js');
const fCN = doc('frontend', 'js', 'module.congno.js');
const idx = doc('frontend', 'index.html');
const m = doc('frontend', 'm.html');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const cmpV = (a, b) => {
  const A = String(a || 0).split('.').map(Number), B = String(b || 0).split('.').map(Number);
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d; }
  return 0;
};

console.log('=== 1. module.khohang.js — nơi DUY NHẤT giữ luật "ai được sửa phiếu" ===');
ok(/function quyenSuaPhieuBanHang\(user\)/.test(fKho), 'có quyenSuaPhieuBanHang(user) để nơi khác hỏi trước khi vẽ nút');
ok(/effectivePerm\(u, 'KHOHANG', 'banhang', rawPerm\)/.test(fKho),
   "dùng ĐÚNG mã chức năng 'banhang' — cùng mã moPhieuTuDon() đang dùng, không tự đặt mã mới");
ok(/const u = user \|\| currentUser;/.test(fKho),
   '🔴 nhận `user` từ nơi gọi, chỉ lùi về currentUser — vào thẳng Công nợ thì currentUser của Thẻ kho còn null');
ok(/async function moSuaPhieuBanHang\(user, phieuBHID\)/.test(fKho), 'có moSuaPhieuBanHang(user, phieuBHID)');
ok(/if \(!perm \|\| !perm\.canEdit\) throw new Error\(/.test(fKho),
   'không có quyền thì NÓI RÕ, không im lặng mở form rồi để máy chủ trả 403');
ok(/=== 'Đã hủy'\) throw new Error\(/.test(fKho), 'phiếu đã huỷ thì từ chối sửa, nói rõ lý do');
ok(/await moPhieuBanHangNhieuTab\(perm, \[\], d\);/.test(fKho),
   '🔴 đi ĐÚNG form cũ (moPhieuBanHangNhieuTab) — không đẻ đường mở form thứ hai');
ok(/quyenSuaPhieuBanHang, moSuaPhieuBanHang \}/.test(fKho), 'export cả hai hàm');

console.log('\n=== 2. module.congno.js — chỉ HỎI, không tự dựng luật ===');
ok(/function nutSuaPhieuBH\(h\)/.test(fCN), 'có hàm dựng nút');
ok(/mk\.quyenSuaPhieuBanHang\(currentUser\)/.test(fCN),
   '🔴 hỏi quyền qua ModuleKhoHang — KHÔNG chép luật phân quyền sang Công nợ (§0.2)');
ok(/typeof mk\.moSuaPhieuBanHang !== 'function'/.test(fCN),
   '🔴 bản module.khohang.js CŨ ⇒ không hiện nút, popup y như cũ (§0.1-4: thiếu file thì lùi, không ném lỗi)');
ok(/window\.ModuleKhoHang\.moSuaPhieuBanHang\(currentUser, phieuId\)/.test(fCN), 'bấm nút thì gọi đúng hàm bên Thẻ kho');
ok(/\$\{nutSuaPhieuBH\(h\)\}/.test(fCN), 'nút nằm trong khối modal-actions của popup xem');

console.log('\n=== 3. Popup XEM phải CÒN NGUYÊN (đây là thứ dễ bị "dọn" nhất) ===');
ok(/CK NPP \(\$\{fmtNumber\(h\.PhanTramCKNPP\)\}%\)/.test(fCN), '🔴 khối CK NPP vẫn còn — màn sửa KHÔNG hiện số này');
ok(/GTGT \(\$\{fmtNumber\(h\.PhanTramVAT\)\}%\)/.test(fCN), '🔴 khối VAT vẫn còn');
ok(/Đã thu: <b>\$\{fmtNumber\(h\.DaThu\)\}<\/b>/.test(fCN), '🔴 dòng "Đã thu" vẫn còn');
ok(/async function xemPhieuBanHangTuCongNo\(phieuId, quayLai\)/.test(fCN), 'popup xem vẫn là đường bấm số phiếu');
ok(/btnDongPBH'\)\.addEventListener\('click', \(\) => \{ closeModal\(\); if \(quayLai\) quayLai\(\); \}\)/.test(fCN),
   'nút Đóng vẫn quay lại đúng sổ đang xem');

console.log('\n=== 4. Chung ===');
const v = (s, ten) => (s.match(new RegExp('module\\.' + ten + '\\.js\\?v=([0-9.]+)')) || [])[1];
['khohang', 'congno'].forEach(ten => {
  const a = v(idx, ten), b = v(m, ten);
  ok(a === b && cmpV(a, '10.96') >= 0, `?v= module.${ten}.js giống nhau ở hai trang và >= 10.96 (index=${a}, m=${b})`);
});
/* Lớp ký tự dựng bằng String.fromCharCode — KHÔNG gõ thẳng ký tự điều khiển vào chính file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['module.khohang.js', fKho], ['module.congno.js', fCN],
 ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]].forEach(([t, s]) =>
  ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
