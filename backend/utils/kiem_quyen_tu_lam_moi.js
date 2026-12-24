/* ==================================================================================================
   Bộ kiểm v11.31 — ĐỔI PHÂN QUYỀN CÓ HIỆU LỰC NGAY, KHÔNG PHẢI ĐĂNG NHẬP LẠI

   Nguyen 23/12/2026: *"đã phân quyền sao ko tạo được"* — Hoài (Kỹ thuật) vừa được cấp quyền vẫn bị
   403 "không có quyền sửa ở chức năng này" khi Tạo mã hàng từ Tem nhãn (POST /api/khohang/items).
   Nguyên nhân: quyền tính MỘT lần lúc đăng nhập, nằm trong session; đổi quyền xong phải đăng nhập lại
   (ghi ngay đầu middleware/auth.js từ bản đầu) — nhưng chẳng ai biết.

   🔴 BỐN THỨ BỘ KIỂM NÀY CANH — bằng cách CHẠY THẬT requireAuth với loadUserContext giả:
     (1) quyền còn mới ⇒ KHÔNG đụng CSDL (request thường không tốn thêm truy vấn);
     (2) quản trị vừa lưu (bump) ⇒ nạp lại ĐÚNG MỘT lần rồi thôi;
     (3) nạp lỗi ⇒ giữ quyền cũ, vẫn đi tiếp — không được vì một lần đọc CSDL hỏng mà chặn cả phần mềm;
     (4) tài khoản bị xoá / khoá ⇒ huỷ phiên, 401 — khoá người phải có hiệu lực ngay.
   Và: routes/users.js bump bằng MỘT router.use (phủ mọi route), GET /api/auth/session cũng nạp lại,
   pm2 vẫn fork/1 instance (số phiên bản sống trong RAM), đủ file trong COPY_LEN_MAY_CHU.bat
   (middleware/auth.js chưa từng có trong .bat — máy chủ đang chạy bản cũ hơn v9.11).

   Chạy:  cd backend && node utils/kiem_quyen_tu_lam_moi.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const fA = doc('backend', 'middleware', 'auth.js');
const fL = doc('backend', 'utils', 'loadUserContext.js');
const fU = doc('backend', 'routes', 'users.js');
const fR = doc('backend', 'routes', 'auth.js');
const fP = doc('backend', 'utils', 'phienBanQuyen.js');
const fE = doc('ecosystem.config.js');
/* v11.47: .bat chep sach xong tu xoa dong danh sach (ghi DA_CHEP.txt) => "da co trong danh sach" = .bat HOAC DA_CHEP.txt */
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };

console.log('=== 1. Tĩnh: các mảnh phải có mặt ===');
ok(/function lamMoiQuyen\(req\)/.test(fA) && /lamMoiQuyen \};/.test(fA), 'middleware/auth.js: có lamMoiQuyen và export nó');
ok(/lamMoiQuyen\(req\)\.then\(kq => \{/.test(fA) && /if \(kq === 'mat'\) return res\.status\(401\)/.test(fA), 'requireAuth đi qua lamMoiQuyen; mất tài khoản ⇒ 401');
ok(/KHONG can dang nhap lai/.test(fA), 'đầu auth.js nói rõ: đổi quyền KHÔNG cần đăng nhập lại (câu cũ nói ngược đã thay)');
ok(/require\('\.\.\/utils\/loadUserContext'\)/.test(fA) && fA.indexOf("require('../utils/loadUserContext')") > fA.indexOf('function lamMoiQuyen('), 'loadUserContext nạp LƯỜI trong hàm (không kéo db lúc nạp middleware)');
ok(/get: \(\) => phienBan|function get\(\)/.test(fP) && /function bump\(\)/.test(fP) && /module\.exports = \{ get, bump \}/.test(fP), 'utils/phienBanQuyen.js: get / bump');
ok(/u\.IsActive/.test(fL) && /isActive: u\.IsActive == null \? true : !!u\.IsActive/.test(fL), 'loadUserContext: đọc IsActive ⇒ ctx.isActive');
ok(/phienBanQuyen: phienBanQuyen\.get\(\)/.test(fL), 'loadUserContext: ctx mang phienBanQuyen (đăng nhập xong không nạp lại vô ích)');
{
  const iUse = fU.indexOf('router.use((req, res, next) => {'), iGet = fU.indexOf("router.get('/'");
  ok(iUse > 0 && iGet > iUse, 'routes/users.js: router.use bump đứng TRƯỚC route đầu tiên (phủ mọi route)');
  ok(/res\.on\('finish', \(\) => \{ if \(res\.statusCode < 400\) phienBanQuyen\.bump\(\); \}\)/.test(fU), 'bump sau khi trả lời, chỉ khi ghi thành công');
  ok((fU.match(/phienBanQuyen\.bump\(\)/g) || []).length === 1, 'đúng MỘT chỗ bump — không rải vào từng handler');
}
ok(/lamMoiQuyen\(req\)\.then/.test(fR) && /router\.get\('\/session'/.test(fR), 'routes/auth.js: GET /session cũng nạp lại quyền (app.js ẩn/hiện nút theo đây)');
ok(/exec_mode: 'fork'/.test(fE) && /instances: 1/.test(fE), 'ecosystem.config.js: qlnoibo fork + 1 instance (số phiên bản sống trong RAM)');
['backend\\middleware\\auth.js', 'backend\\utils\\loadUserContext.js', 'backend\\utils\\phienBanQuyen.js', 'backend\\routes\\users.js', 'backend\\routes\\auth.js', 'backend\\utils\\kiem_quyen_tu_lam_moi.js']
  .forEach(f => ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat chép ' + f));

console.log('\n=== 2. CHẠY THẬT requireAuth với loadUserContext giả ===');
const PB = require('./phienBanQuyen');
let goi = [], ketQua = null;
{
  /* Chèn bản giả vào require.cache TRƯỚC khi auth.js nạp lười — cùng đường dẫn tuyệt đối mà auth.js resolve ra. */
  const pL = path.join(__dirname, 'loadUserContext.js');
  const m = new Module(pL); m.filename = pL; m.loaded = true;
  m.exports = { loadUserContext: async (id) => { goi.push(id); const r = typeof ketQua === 'function' ? ketQua() : ketQua; if (r instanceof Error) throw r; return r; } };
  require.cache[pL] = m;
}
const auth = require('../middleware/auth');
const ctxMoi = () => ({ userId: 7, isAdmin: false, isActive: true, permissions: { KHOHANG: { canCreate: true } }, chucNangPerm: { 'KHOHANG:items': { canEdit: true } }, phienBanQuyen: PB.get() });
const req0 = (user) => ({ session: { user, daHuy: false, destroy(cb) { this.daHuy = true; this.user = null; cb && cb(); } } });
const res0 = () => ({ code: 200, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; } });
const chay = (req) => new Promise(resolve => { const res = res0(); let xong = false;
  auth.requireAuth(req, res, () => { if (!xong) { xong = true; resolve({ next: true, res }); } });
  setTimeout(() => { if (!xong) { xong = true; resolve({ next: false, res }); } }, 60); });

(async () => {
  let r = await chay({ session: null });
  ok(!r.next && r.res.code === 401, 'không có phiên ⇒ 401, không gọi next');

  const user = { userId: 7, isAdmin: false, permissions: { KHOHANG: { canCreate: false } }, chucNangPerm: { 'KHOHANG:items': { canEdit: false } }, phienBanQuyen: PB.get() };
  let req = req0(user);
  r = await chay(req);
  ok(r.next && goi.length === 0, '(1) quyền còn mới ⇒ đi tiếp, KHÔNG gọi loadUserContext', 'goi=' + goi.length);

  const truoc = PB.get(); const sau = PB.bump();
  ok(sau > truoc && PB.bump() > sau, 'bump tăng chặt (hai lần trong cùng mili-giây vẫn khác nhau)');
  ketQua = ctxMoi;
  r = await chay(req);
  ok(r.next && goi.length === 1 && goi[0] === 7, '(2) quản trị vừa lưu ⇒ nạp lại ĐÚNG một lần cho đúng userId', 'goi=' + JSON.stringify(goi));
  ok(req.session.user.permissions.KHOHANG.canCreate === true && req.session.user.chucNangPerm['KHOHANG:items'].canEdit === true,
     '(2) session mang quyền MỚI ngay request đó — Hoài tạo được mã hàng mà không đăng nhập lại');
  ok(req.session.user.phienBanQuyen >= sau, '(2) session ghi mốc phiên bản đã nạp');
  r = await chay(req);
  ok(r.next && goi.length === 1, '(2) request kế tiếp KHÔNG nạp lại nữa', 'goi=' + goi.length);

  PB.bump(); ketQua = () => new Error('CSDL rớt');
  const cu = req.session.user;
  r = await chay(req);
  ok(r.next && goi.length === 2 && req.session.user === cu, '(3) nạp lỗi ⇒ giữ nguyên quyền cũ, vẫn đi tiếp (không chặn phần mềm)');
  ketQua = ctxMoi;
  r = await chay(req);
  ok(r.next && goi.length === 3 && req.session.user !== cu, '(3) request sau thử lại và nạp được');

  PB.bump(); ketQua = null;
  r = await chay(req);
  ok(!r.next && r.res.code === 401 && req.session.daHuy, '(4) tài khoản đã xoá (ctx null) ⇒ huỷ phiên + 401');

  const req2 = req0({ userId: 9, phienBanQuyen: 0 });
  ketQua = () => Object.assign(ctxMoi(), { userId: 9, isActive: false });
  r = await chay(req2);
  ok(!r.next && r.res.code === 401 && req2.session.daHuy, '(4) tài khoản bị KHOÁ (isActive=false) ⇒ huỷ phiên + 401');

  ok(typeof auth.lamMoiQuyen === 'function' && (await auth.lamMoiQuyen({ session: null })) === 'mat', "lamMoiQuyen không phiên ⇒ 'mat'");

  console.log('\n=== 3. CHẠY THẬT router.use của users.js với res giả ===');
  {
    const i = fU.indexOf('router.use((req, res, next) => {');
    const j = fU.indexOf('\n});', i);
    const than = i >= 0 && j > i ? fU.slice(i + 'router.use('.length, j + 2) : '';   // tới hết dấu "}" đóng hàm, bỏ ");"
    let dem = 0;
    const ctx = vm.createContext({ phienBanQuyen: { bump: () => { dem++; } } });
    let mw = null;
    try { mw = vm.runInContext('(' + than + ')', ctx); } catch (e) { mw = null; }
    ok(typeof mw === 'function', 'cắt được middleware bump để chạy thật');
    if (mw) {
      const thu = (method, status) => new Promise(resolve => {
        const res = { statusCode: status, _fn: null, on(ev, fn) { if (ev === 'finish') this._fn = fn; } };
        mw({ method }, res, () => { if (res._fn) res._fn(); resolve(); });
      });
      const d0 = dem; await thu('POST', 200); ok(dem === d0 + 1, 'POST 200 ⇒ bump');
      const d1 = dem; await thu('GET', 200); ok(dem === d1, 'GET ⇒ không bump');
      const d2 = dem; await thu('PUT', 403); ok(dem === d2, 'PUT 403 (bị từ chối) ⇒ không bump');
      const d3 = dem; await thu('DELETE', 200); ok(dem === d3 + 1, 'DELETE 200 ⇒ bump');
    }
  }

  /* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
  const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
            + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
  [['auth.js', fA], ['loadUserContext.js', fL], ['users.js', fU], ['phienBanQuyen.js', fP], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
    .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

  console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
  process.exit(loi ? 1 : 0);
})().catch(e => { console.error('VO: ' + (e && e.stack || e)); process.exit(1); });
