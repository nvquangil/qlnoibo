/* ==================================================================================================
   kiem_so_quy_phan_he.js  (v11.58)  —  PHÂN HỆ SỔ QUỸ tách khỏi Công nợ + CHUYỂN QUỸ NỘI BỘ nằm trong hai form

   Nguyen 25/12/2026: *"thêm phân hệ Sổ Quỹ chuyển chức năng phiếu thu, phiếu chi, sổ quỹ, khoản vay ngân hàng trong quản lý công nợ sang.
   phần chuyển nội quỹ nội bộ không làm chức năng riêng mà làm cả 2 trong phiếu thu và phiếu chi. phiếu thu chỗ loại đối tượng thêm chuyển
   quỹ nội bộ. phiếu chi chỗ lựa chọn chi cho thêm chuyển quỹ nội bộ"* + *"chuyển quỹ nội bộ đã có trong phiếu thu nhưng là nằm riêng"*.

   🔴 BA THỨ BỘ KIỂM NÀY CANH:
     (1) Quyền: 4 chức năng (phieuthu, phieuchi, soquy, khoanvay) gate bằng SOQUY ở máy chủ; migration_v942 SAO CHÉP quyền CONGNO → SOQUY
         (không ai mất phiếu thu/chi sau khi nâng cấp); chưa migration thì loadUserContext lùi SOQUY = CONGNO.
     (2) Một đường ghi: cả hai form gom tham số bằng thamSoChuyenQuy (THUẦN, chạy thật ở đây) rồi POST /chuyenquy — không POST /phieuthu,
         không INSERT thứ hai; nút/hộp "Chuyển quỹ" riêng (v7.95) đã biến mất về mặt CÚ PHÁP.
     (3) Hai mặt một file: ModuleCongNo (4 tab công nợ) và ModuleSoQuy (4 tab quỹ) cùng module.congno.js; app.js đăng ký SOQUY trước CONGNO
         và lọc mục thiếu mod.

   Chạy:  cd backend && node utils/kiem_so_quy_phan_he.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const fCN = doc('frontend', 'js', 'module.congno.js');
const fApp = doc('frontend', 'js', 'app.js');
const fDash = doc('frontend', 'js', 'module.dashboard.js');
const rCN = doc('backend', 'routes', 'congno.js');
const rKV = doc('backend', 'routes', 'khoanvay.js');
const mAuth = doc('backend', 'middleware', 'auth.js');
const uCtx = doc('backend', 'utils', 'loadUserContext.js');
const mig = doc('database', 'migration_v942.sql');
const caiDat = doc('database', 'tao_file_cai_dat.js');
const caiDatDD = doc('database', 'CAI_DAT_DAY_DU.sql');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');
const fBatGoc = fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '';
const fBat = fBatGoc + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');
const kDash = doc('backend', 'utils', 'kiem_so_quy_tren_dashboard.js');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const MO = '/' + '*', DONG = '*' + '/';
function boComment(x) { let s = String(x), ra = '', i = 0; while (i < s.length) { const a = s.indexOf(MO, i); if (a < 0) { ra += s.slice(i); break; } ra += s.slice(i, a); const b = s.indexOf(DONG, a + 2); if (b < 0) break; i = b + 2; } return ra.replace(/^\s*\/\/[^\n]*$/mg, ''); }
const cnS = boComment(fCN), rCNS = boComment(rCN), rKVS = boComment(rKV), appS = boComment(fApp);

console.log('=== 1. CHẠY THẬT thamSoChuyenQuy (hàm thuần gom tham số cho POST /chuyenquy) ===');
{
  const m = fCN.match(/  function thamSoChuyenQuy\(chung, nguon, dich\) \{[\s\S]*?\n  \}/);
  ok(!!m, 'cắt được thamSoChuyenQuy');
  if (m) {
    const ctx = vm.createContext({ Number, String });
    vm.runInContext(m[0] + '\n;__f = thamSoChuyenQuy;', ctx);
    const f = ctx.__f;
    const b1 = f({ ngay: '2026-12-25', soTien: '50000000', dienGiai: ' rút trả lương ' }, { loai: 'NganHang', tknh: '3' }, { loai: 'TienMat' });
    ok(b1.tuLoai === 'NganHang' && b1.tuTaiKhoanNHID === '3' && b1.denLoai === 'TienMat' && b1.denTaiKhoanNHID === null && b1.soTien === '50000000' && b1.dienGiai === 'rút trả lương' && !b1.loi,
      'ngân hàng #3 → két: tham số đúng khuôn route v7.95 (tuLoai/tuTaiKhoanNHID/denLoai/denTaiKhoanNHID), diễn giải trim', JSON.stringify(b1));
    const b2 = f({ ngay: '2026-12-25', soTien: 1 }, { loai: 'TienMat' }, { loai: 'NganHang', tknh: 7 });
    ok(b2.tuLoai === 'TienMat' && b2.tuTaiKhoanNHID === null && b2.denLoai === 'NganHang' && b2.denTaiKhoanNHID === '7', 'két → ngân hàng #7 (tknh số ⇒ chuỗi)');
    ok(/cùng một quỹ/.test(f({ soTien: 5 }, { loai: 'TienMat' }, { loai: 'TienMat' }).loi || ''), '🔴 két → két: chặn cùng quỹ');
    ok(/cùng một quỹ/.test(f({ soTien: 5 }, { loai: 'NganHang', tknh: 3 }, { loai: 'NganHang', tknh: '3' }).loi || ''), '🔴 cùng tài khoản ngân hàng: chặn');
    ok(!f({ soTien: 5 }, { loai: 'NganHang', tknh: 3 }, { loai: 'NganHang', tknh: 4 }).loi, 'hai tài khoản ngân hàng khác nhau: cho');
    ok(/quỹ nguồn/.test(f({ soTien: 5 }, { loai: 'NganHang', tknh: '' }, { loai: 'TienMat' }).loi || '') && /quỹ đích/.test(f({ soTien: 5 }, { loai: 'TienMat' }, { loai: 'NganHang' }).loi || ''), 'ngân hàng mà chưa chọn số TK ⇒ lỗi nói rõ nguồn/đích');
    ok(/lớn hơn 0/.test(f({ soTien: 0 }, { loai: 'TienMat' }, { loai: 'NganHang', tknh: 1 }).loi || '') && /lớn hơn 0/.test(f({}, { loai: 'TienMat' }, { loai: 'NganHang', tknh: 1 }).loi || ''), 'số tiền ≤ 0 / thiếu ⇒ lỗi');
    ok(f({ soTien: 5 }, { loai: 'bay' }, { loai: 'NganHang', tknh: 2 }).tuLoai === 'TienMat', 'loại lạ ⇒ coi là tiền mặt (giống route)');
  }
}

console.log('\n=== 2. Hai mặt một file: ModuleCongNo (công nợ) / ModuleSoQuy (quỹ) ===');
{
  const mT = fCN.match(/  function getTabs\(\) \{[\s\S]*?\n  \}/), mQ = fCN.match(/  function getTabsSoQuy\(\) \{[\s\S]*?\n  \}/);
  ok(!!mT && !!mQ, 'cắt được getTabs / getTabsSoQuy');
  if (mT && mQ) {
    const ctx = vm.createContext({});
    vm.runInContext(mT[0] + '\n' + mQ[0] + '\n;__a = getTabs(); __b = getTabsSoQuy();', ctx);
    const a = ctx.__a.map(t => t.key), b = ctx.__b.map(t => t.key);
    ok(a.join(',') === 'congnokh,congnoncc,congnogiacong,dieuchinh', 'CONGNO còn 4 tab công nợ: ' + a.join(','));
    ok(b.join(',') === 'phieuthu,phieuchi,soquy,khoanvay', 'SOQUY có đúng 4 tab theo thứ tự thu, chi, sổ quỹ, khoản vay: ' + b.join(','));
    ok(!a.some(k => b.includes(k)), 'không tab nào nằm ở cả hai phân hệ');
    ok(/\{ key: 'khoanvay', label: '🏦 Khoản vay ngân hàng' \}/.test(mQ[0]), 'nhãn tab khoản vay giữ nguyên (kiem_khoan_vay vẫn canh được)');
  }
  ok(/const TAB_SOQUY = \['phieuthu', 'phieuchi', 'soquy', 'khoanvay'\];/.test(fCN), 'TAB_SOQUY khai một chỗ');
  ok(/async function render\(el, user, tabKey, maPhanHe\)/.test(fCN) && /const ma = maPhanHe \|\| \(TAB_SOQUY\.includes\(activeTab\) \? 'SOQUY' : 'CONGNO'\);/.test(fCN)
    && /user\.permissions\[ma\] \|\| \{\}/.test(fCN) && /effectivePerm\(user, ma, activeTab, rawPerm\)/.test(fCN), 'render(el, user, tabKey, maPhanHe): quyền đọc theo phân hệ đang mở');
  ok(/if \(ma === 'CONGNO' && TAB_SOQUY\.includes\(activeTab\)\) activeTab = 'congnokh';/.test(fCN) && /if \(ma === 'SOQUY' && !TAB_SOQUY\.includes\(activeTab\)\) activeTab = 'phieuthu';/.test(fCN), 'mở nhầm tab của phân hệ kia ⇒ về tab đầu của phân hệ đang mở');
  ok(/const soQuy = \{ render: \(el, user, tabKey\) => render\(el, user, tabKey, 'SOQUY'\), getTabs: getTabsSoQuy, __kiem \};/.test(fCN)
    && /const renderCongNo = \(el, user, tabKey\) => render\(el, user, tabKey, 'CONGNO'\);/.test(fCN)
    && /return \{ render: renderCongNo, getTabs, getTabsSoQuy, soQuy, __kiem, nhanGuiMau, bangCongNoHtml, soChiTietKH, soChiTietQuy \};/.test(fCN)
    && /^window\.ModuleSoQuy = window\.ModuleCongNo\.soQuy;$/m.test(fCN), 'export: ModuleCongNo ép CONGNO, soQuy ép SOQUY, window.ModuleSoQuy; dòng return phẳng, các export cũ còn nguyên');
  ok(/\{ code: 'SOQUY', label: 'Sổ quỹ', icon: '🏦', mod: window\.ModuleCongNo && window\.ModuleCongNo\.soQuy \},\s*\n\s*\{ code: 'CONGNO'/.test(fApp), 'app.js: SOQUY đứng NGAY TRƯỚC CONGNO, mod = ModuleCongNo.soQuy');
  ok(/\]\.filter\(m => m\.mod\);/.test(fApp), 'app.js: lọc mục thiếu mod (cache cũ module.congno.js không làm sập menu)');
  ok(/location\.hash = '#SOQUY\/soquy'/.test(fDash) && !/location\.hash = '#CONGNO\/soquy'/.test(fDash), 'dashboard: thẻ quỹ lùi về #SOQUY/soquy (không còn #CONGNO/soquy)');
  ok(/location\.hash = '#CONGNO\/congnokh'/.test(fDash), 'dashboard: công nợ khách vẫn #CONGNO/congnokh');
}

console.log('\n=== 3. Máy chủ: quyền SOQUY cho 4 chức năng, route dùng chung nhận cả hai ===');
{
  const dongSQ = rCNS.split('\n').filter(l => l.startsWith('router.') && /requireChucNang\('SOQUY', '(phieuthu|phieuchi|soquy|khoanvay)'\)/.test(l));
  ok(dongSQ.length === 12 && dongSQ.every(l => /requirePermission\('SOQUY'/.test(l)), 'congno.js: 12 route phieuthu/chuyenquy/phieuchi/nhanvien/soquy gate SOQUY (cả requirePermission lẫn requireChucNang)', String(dongSQ.length));
  ok(!/requireChucNang\('CONGNO', '(phieuthu|phieuchi|soquy|khoanvay)'\)/.test(rCNS), 'phép kiểm NGƯỢC: không còn route nào gate 4 chức năng đó bằng CONGNO');
  ok(/router\.post\('\/chuyenquy', requireAuth, requirePermission\('SOQUY', 'create'\), requireChucNang\('SOQUY', 'phieuthu'\)/.test(rCN), 'POST /chuyenquy (v7.95) giữ nguyên, nay gate SOQUY/phieuthu');
  ok(/requireChucNang\('CONGNO', 'congnokh'\)/.test(rCN) && /requireChucNang\('CONGNO', 'congnoncc'\)/.test(rCN) && /requireChucNang\('CONGNO', 'congnogiacong'\)/.test(rCN), 'công nợ KH / NCC / gia công vẫn CONGNO');
  ['chungtu', 'so-ke-toan', 'export'].forEach(r => ok(new RegExp("router\\.get\\('/" + r + "', requireAuth, requirePermissionAny\\(\\['CONGNO', 'SOQUY'\\], 'view'\\)").test(rCN), '/' + r + ' phục vụ cả hai phân hệ ⇒ requirePermissionAny([CONGNO, SOQUY])'));
  ok(/const \{ requireAuth, requirePermission, requirePermissionAny, requireChucNang \} = require\('\.\.\/middleware\/auth'\);/.test(rCN), 'congno.js import requirePermissionAny');
  const kvSQ = rKVS.split('\n').filter(l => l.startsWith('router.') && /'SOQUY'/.test(l));
  ok(kvSQ.length === 9 && !/requirePermission\('CONGNO'|requireChucNang\('CONGNO'/.test(rKVS), 'khoanvay.js: 9 route gate SOQUY/khoanvay, không còn CONGNO', String(kvSQ.length));
  ok(/function requirePermissionAny\(moduleCodes, action\)/.test(mAuth) && /\(moduleCodes \|\| \[\]\)\.some\(mc => \{ const p = user\.permissions && user\.permissions\[mc\]; return !!\(p && p\[key\]\); \}\)/.test(mAuth)
    && /module\.exports = \{ requireAuth, requirePermission, requirePermissionAny, /.test(mAuth), 'auth.js: requirePermissionAny (qua nếu có quyền ở BẤT KỲ phân hệ nào trong danh sách), đã export');
  ok(/if \(!isAdmin && !permissions\.SOQUY && permissions\.CONGNO\) \{/.test(uCtx) && /SELECT 1 AS co FROM Modules WHERE ModuleCode = N'SOQUY'/.test(uCtx) && /if \(!coMod\) permissions\.SOQUY = Object\.assign\(\{\}, permissions\.CONGNO\);/.test(uCtx),
    '🔴 loadUserContext: chưa migration_v942 (Modules chưa có SOQUY) ⇒ SOQUY = CONGNO; đã có module ⇒ KHÔNG tự cấp (quản trị tách quyền thật)');
}

console.log('\n=== 4. Chuyển quỹ nội bộ nằm TRONG hai form — một đường ghi ===');
{
  ok(/<option value="ChuyenQuy" \$\{isEdit && Number\(row\.LaChuyenQuy\) === 1 \? 'selected' : ''\}>🔄 Chuyển quỹ nội bộ \(tiền từ quỹ khác chuyển vào\)<\/option>/.test(fCN), 'phiếu THU: option "Chuyển quỹ nội bộ" ở Loại đối tượng (sửa cặp cũ thì tự chọn)');
  ok(/<option value="ChuyenQuy" \$\{loai === 'ChuyenQuy' \? 'selected' : ''\}>🔄 Chuyển quỹ nội bộ \(chuyển sang quỹ khác của mình\)<\/option>/.test(fCN) && /Number\(row\.LaChuyenQuy\) === 1 \? 'ChuyenQuy' : \(row\.LoaiDoiTuong \|\| 'NhaCungCap'\)/.test(fCN), 'phiếu CHI: option "Chuyển quỹ nội bộ" ở Chi cho (sửa cặp cũ thì tự chọn)');
  ok(/id="thuOCQ" style="display:none;grid-column:1 \/ -1;"><label>TỪ quỹ \(bị trừ\) \*<\/label>\$\{oQuyHtml\('cqTu', 'NganHang'\)\}/.test(fCN), 'phiếu THU: ô "TỪ quỹ" (nguồn) dựng bằng oQuyHtml dùng chung, mặc định ngân hàng (rút về két)');
  ok(/id="chiOCQ" style="display:none;grid-column:1 \/ -1;"><label>ĐẾN quỹ \(được cộng\) \*<\/label>\$\{oQuyHtml\('cqDen', 'TienMat'\)\}/.test(fCN), 'phiếu CHI: ô "ĐẾN quỹ" (đích) dựng bằng oQuyHtml, mặc định két');
  ok(/ganDongBoQuy\(modal, 'cqTu'\);/.test(fCN) && /ganDongBoQuy\(modal, 'cqDen'\);/.test(fCN) && /function ganDongBoQuy\(modal, pre\)/.test(fCN), 'ô số TK ngân hàng ẩn/hiện theo loại quỹ — một hàm cho cả hai form');
  ok(/<div id="\$\{pre\}ONH" style="margin-top:6px;"><select name="\$\{pre\}TaiKhoanNHID" id="\$\{pre\}NH">/.test(fCN) && /oHop\.style\.display = hien \? '' : 'none';/.test(fCN) && !/oN\.style\.display/.test(cnS),
    '🔴 bật/tắt DIV bọc (#preONH), không đụng display của <select> (trang thay select bằng ô gõ tìm — chạm select là hiện hai lần)');
  ok(/const laCQ = l === 'ChuyenQuy';/.test(fCN) && (fCN.match(/const laCQ = l === 'ChuyenQuy';/g) || []).length === 2, 'cả hai hàm đồng bộ ô (dongBoLoaiThu / dongBoO) có nhánh chuyển quỹ');
  ok(/if \(laCQ\) oTenInp\.value = NHAN_CHUYEN_QUY; else if \(oTenInp\.value === NHAN_CHUYEN_QUY\) oTenInp\.value = '';/.test(fCN), 'phiếu THU: ô tên (required, bị ẩn) điền nhãn cố định; đổi loại thì xoá nhãn');
  ok(/if \(o\.value === HT_CHUYEN_THANG\) o\.disabled = laCQ;/.test(fCN) && /if \(selHT\.value === HT_CHUYEN_THANG\) \{ selHT\.value = HINH_THUC\[0\]; dongBoCT\(\); \}\s*\n\s*return;\s*\n\s*\}/.test(fCN), 'phiếu THU chuyển quỹ: không cho "Chuyển thẳng" (phải vào một quỹ của mình)');
  /* Cắt đúng nhánh trong TỪNG form (formPhieuChi đứng sau formPhieuThu; renderPhieuChi(perm) còn xuất hiện ở chỗ khác nên không được
     match lazy từ đầu file). */
  const tuThu = fCN.slice(fCN.indexOf('async function formPhieuThu('), fCN.indexOf('function formPhieuChi('));
  const tuChi = fCN.slice(fCN.indexOf('function formPhieuChi('));
  const nhanhThu = tuThu.match(/if \(payload\.loaiDoiTuong === 'ChuyenQuy'\) \{[\s\S]*?renderPhieuThu\(perm\);[\s\S]*?\n\s*\}/);
  const nhanhChi = tuChi.match(/if \(payload\.loaiDoiTuong === 'ChuyenQuy'\) \{[\s\S]*?renderPhieuChi\(perm\);[\s\S]*?\n\s*\}/);
  ok(!!nhanhThu && /\{ loai: fd\.get\('cqTuLoai'\), tknh: fd\.get\('cqTuTaiKhoanNHID'\) \},\s*\n\s*\{ loai: payload\.hinhThuc === 'Chuyển khoản' \? 'NganHang' : 'TienMat', tknh: payload\.taiKhoanNHID \}/.test(nhanhThu[0]),
    '🔴 phiếu THU: nguồn = ô "TỪ quỹ", đích = Hình thức + số TK của chính phiếu (thứ tự tham số đúng)');
  ok(!!nhanhChi && /\{ loai: payload\.hinhThuc === 'Chuyển khoản' \? 'NganHang' : 'TienMat', tknh: payload\.taiKhoanNHID \},\s*\n\s*\{ loai: fd\.get\('cqDenLoai'\), tknh: fd\.get\('cqDenTaiKhoanNHID'\) \}/.test(nhanhChi[0]),
    '🔴 phiếu CHI: nguồn = Hình thức + số TK của chính phiếu, đích = ô "ĐẾN quỹ" (thứ tự NGƯỢC với phiếu thu)');
  ok(!!nhanhThu && !!nhanhChi && /if \(isEdit\) \{ toast\(LOI_SUA_CQ, 'error'\); return; \}/.test(nhanhThu[0]) && /if \(isEdit\) \{ toast\(LOI_SUA_CQ, 'error'\); return; \}/.test(nhanhChi[0]), 'sửa cặp cũ ⇒ chặn ngay ở form, chỉ đường xoá rồi lập lại (backend cũng chặn)');
  ok((cnS.match(/apiPost\('\/api\/congno\/chuyenquy', b\)/g) || []).length === 1 && (cnS.match(/await guiChuyenQuy\(b\)/g) || []).length === 2 && /async function guiChuyenQuy\(b\)/.test(fCN),
    '🔴 MỘT đường ghi: chỉ guiChuyenQuy gọi POST /chuyenquy, hai form đều gọi nó — không POST /phieuthu, /phieuchi cho chuyển quỹ');
  ok(!!nhanhThu && !/apiPost\('\/api\/congno\/phieuthu'/.test(nhanhThu[0]) && !!nhanhChi && !/apiPost\('\/api\/congno\/phieuchi'/.test(nhanhChi[0]), 'nhánh chuyển quỹ không gọi route phiếu thường');
  ok(!/id="btnChuyenQuy"/.test(cnS) && !/function formChuyenQuy\(/.test(cnS) && !/#btnChuyenQuy/.test(cnS) && !/id="fCQ"/.test(cnS), 'phép kiểm NGƯỢC (cú pháp): nút / hộp "Chuyển quỹ nội bộ" riêng (v7.95) đã biến mất khỏi mã');
  ok(/INSERT INTO PhieuThu \(SoPhieu, NgayThu, LoaiDoiTuong, KhachHangID, TenDoiTuong, TaiKhoanID,\s*\n\s*PhieuBHID, SoTien, HinhThuc, DienGiai, NguoiTaoID, LaChuyenQuy/.test(rCN), 'máy chủ: route /chuyenquy vẫn tự sinh cặp phiếu (LaChuyenQuy = 1) — không viết lại');
  ok(/🔄 Chuyển quỹ<\/span>/.test(fCN), 'danh sách phiếu thu vẫn gắn nhãn 🔄 Chuyển quỹ cho vế thu của cặp');
}

console.log('\n=== 5. migration_v942 + cài đặt + .bat + ?v= ===');
{
  ok(/INSERT INTO Modules \(ModuleCode, TenModule, ThuTu\) VALUES \(N'SOQUY', N'Sổ quỹ', 11\);/.test(mig) && /IF NOT EXISTS \(SELECT 1 FROM Modules WHERE ModuleCode = N'SOQUY'\)/.test(mig), 'migration: Modules SOQUY có cổng gác');
  ok(/INSERT INTO Permissions \(GroupID, ModuleID, CanView, CanCreate, CanEdit, CanDelete\)\s*\n\s*SELECT p\.GroupID, ms\.ModuleID, p\.CanView, p\.CanCreate, p\.CanEdit, p\.CanDelete\s*\n\s*FROM Permissions p\s*\n\s*JOIN Modules mc ON mc\.ModuleID = p\.ModuleID AND mc\.ModuleCode = N'CONGNO'/.test(mig)
    && /WHERE NOT EXISTS \(SELECT 1 FROM Permissions x WHERE x\.GroupID = p\.GroupID AND x\.ModuleID = ms\.ModuleID\)/.test(mig), '🔴 migration: quyền NHÓM sao chép CONGNO → SOQUY, chỉ thêm nhóm chưa có (chạy lại không trùng)');
  ok(/INSERT INTO UserPermissions \(UserID, ModuleID, CanView, CanCreate, CanEdit, CanDelete\)/.test(mig) && /WHERE NOT EXISTS \(SELECT 1 FROM UserPermissions x WHERE x\.UserID = p\.UserID AND x\.ModuleID = ms\.ModuleID\)/.test(mig) && /IF OBJECT_ID\('dbo\.UserPermissions', 'U'\) IS NOT NULL/.test(mig), 'migration: quyền RIÊNG user cũng sao chép, gác bảng');
  ok(/UPDATE ChucNang\s*\n\s*SET ModuleCode = N'SOQUY',/.test(mig) && /WHERE ModuleCode = N'CONGNO' AND MaChucNang IN \(N'phieuthu', N'phieuchi', N'soquy', N'khoanvay'\);/.test(mig), 'migration: 4 dòng ChucNang đổi ModuleCode (giữ ChucNangID ⇒ quyền chi tiết đi theo)');
  ok(/DELETE c FROM ChucNang c/.test(mig) && /EXISTS \(SELECT 1 FROM ChucNang s WHERE s\.ModuleCode = N'SOQUY' AND s\.MaChucNang = c\.MaChucNang\)/.test(mig) && /MERGE ChucNang AS t/.test(mig) && /\(N'SOQUY', N'khoanvay', N'Khoản vay ngân hàng', 4\)/.test(mig), 'migration: chạy lại không vỡ UNIQUE (xoá dòng CONGNO thừa), CSDL thiếu dòng thì MERGE thêm');
  ok(!/\/\*/.test(mig) && /-d QLNoiBo/.test(mig) && /RAISERROR\(N'Khong thay bang Modules/.test(mig) && /DANG NHAP LAI/.test(mig), 'migration: chỉ chú thích --, gác bảng, nhắc -d QLNoiBo và đăng nhập lại');
  ok(/'migration_v942\.sql'/.test(caiDat) && /migration_v942/.test(caiDatDD), 'tao_file_cai_dat BO_SUNG + CAI_DAT_DAY_DU.sql đã gộp v942');
  ok(kDash.indexOf("'SOQUY', 'view'") >= 0 && kDash.indexOf("'SOQUY', 'soquy'") >= 0, 'kiem_so_quy_tren_dashboard đã đổi theo (§5): /soquy gate SOQUY');
  ['backend\\middleware\\auth.js', 'backend\\utils\\loadUserContext.js', 'backend\\routes\\congno.js', 'backend\\routes\\khoanvay.js', 'frontend\\js\\module.congno.js', 'frontend\\js\\app.js',
   'frontend\\js\\module.dashboard.js', 'frontend\\index.html', 'frontend\\m.html', 'database\\migration_v942.sql', 'database\\CAI_DAT_DAY_DU.sql', 'database\\tao_file_cai_dat.js',
   'backend\\utils\\kiem_so_quy_phan_he.js', 'backend\\utils\\kiem_so_quy_tren_dashboard.js']
    .forEach(f => ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat chép ' + f));
  ok(/kiem_so_quy_phan_he\.js\)/.test(fBatGoc), '.bat chạy kiem_so_quy_phan_he.js trong vòng bộ kiểm');
  [['module.congno.js', '11.38'], ['app.js', '10.88'], ['module.dashboard.js', '11.38']].forEach(([f, cu]) => {
    const re = new RegExp('/js/' + f.replace(/\./g, '\\.') + '\\?v=([\\d.]+)');
    const a = (idx.match(re) || [])[1], b = (mob.match(re) || [])[1];
    ok(!!a && a === b && a !== cu, f + ': index.html và m.html CÙNG ?v=, đã bump khỏi ' + cu + ' (' + a + ')');
  });
  [idx, mob].forEach((h, i) => ok(h.indexOf('/js/module.congno.js?v=') < h.indexOf('/js/app.js?v='), (i ? 'm.html' : 'index.html') + ': module.congno.js đứng TRƯỚC app.js (app.js đọc window.ModuleCongNo.soQuy lúc nạp)'));
}

/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11) + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['module.congno.js', fCN], ['app.js', fApp], ['congno.js', rCN], ['khoanvay.js', rKV], ['migration_v942.sql', mig], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
