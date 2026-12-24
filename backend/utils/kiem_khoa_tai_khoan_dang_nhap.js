/* ==================================================================================================
   Bộ kiểm v11.40 — CHỐNG DÒ MẬT KHẨU KHI BỎ OTP CLOUDFLARE ACCESS: chặn theo IP + KHOÁ THEO TÀI KHOẢN + Telegram

   Nguyen 23/12/2026: bỏ lớp OTP 30 ngày của Cloudflare Access ⇒ trang đăng nhập qlnb.thoitrangmoyn.id.vn nhìn thẳng ra
   internet; cần: rate limit 10 lần/15 phút/IP (IP thật từ cf-connecting-ip), khoá tài khoản 5 lần/15 phút trong CSDL,
   một câu trả lời chung "Sai tài khoản hoặc mật khẩu", cookie phiên đúng cờ + sống 1 năm, Telegram khi khoá.

   🔴 BỐN THỨ BỘ KIỂM NÀY CANH — bằng cách CHẠY THẬT:
     (1) utils/chongDoMatKhau.js: 10 lần sai ⇒ chặn 15 phút; đúng ⇒ xoá đếm; cf-connecting-ip CHỈ được tin khi hop
         là proxy đáng tin theo TRUST_PROXY ('trust proxy fn' của Express) — LAN gắn header giả không né được bộ đếm.
     (2) utils/khoaTaiKhoan.js: trangThaiKhoa (giây do SQL tính), ghiNhanSai với pool giả ⇒ vừa khoá khi SoLan = 5,
         câu Telegram có tên + phút + IP, baoKhoa không ném dù Telegram lỗi; mọi câu SQL tham số hoá.
     (3) routes/auth.js: dò cột trước khi dùng; thứ tự: chặn IP → tìm user → IsActive → ĐANG KHOÁ (429, không so mật
         khẩu) → bcrypt → sai ⇒ ghiNhanSai → đúng ⇒ ghiNhanDung; MỘT thông báo cho cả "không có tên" lẫn "sai mật khẩu".
     (4) server.js: httpOnly + sameSite lax + secure 'auto' GIỮ NGUYÊN, maxAge theo SESSION_MAX_AGE_DAYS (365), rolling.

   Chạy:  cd backend && node utils/kiem_khoa_tai_khoan_dang_nhap.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const Module = require('module');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const fA = doc('backend', 'routes', 'auth.js');
const fS = doc('backend', 'server.js');
const fU = doc('backend', 'routes', 'users.js');
const fC = doc('backend', 'utils', 'chongDoMatKhau.js');
const fK = doc('backend', 'utils', 'khoaTaiKhoan.js');
const fT = doc('backend', 'utils', 'telegram.js');
const mig = doc('database', 'migration_v939.sql');
const env = doc('backend', '.env.example');
const fKM = doc('backend', 'utils', 'kiem_cot_migration.js');
/* v11.47: .bat chep sach xong tu xoa dong danh sach (ghi DA_CHEP.txt) => "da co trong danh sach" = .bat HOAC DA_CHEP.txt */
const fBat = (fs.existsSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat')) ? fs.readFileSync(path.join(GOC, 'COPY_LEN_MAY_CHU.bat'), 'latin1') : '')
  + (fs.existsSync(path.join(GOC, 'DA_CHEP.txt')) ? fs.readFileSync(path.join(GOC, 'DA_CHEP.txt'), 'latin1') : '');

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const MO = '/' + '*', DONG = '*' + '/';
function boComment(x) { let s = String(x), ra = '', i = 0; while (i < s.length) { const a = s.indexOf(MO, i); if (a < 0) { ra += s.slice(i); break; } ra += s.slice(i, a); const b = s.indexOf(DONG, a + 2); if (b < 0) break; i = b + 2; } return ra.replace(/^\s*\/\/[^\n]*$/mg, ''); }

/* Chèn bản giả của utils/telegram.js vào require.cache TRƯỚC khi nạp khoaTaiKhoan (nó require ở đầu). */
const daGui = [];
{
  const pT = path.join(__dirname, 'telegram.js');
  const m = new Module(pT); m.filename = pT; m.loaded = true;
  m.exports = { guiTinNhan: async (text) => { daGui.push(text); if (/LOI-MANG/.test(text)) throw new Error('mang rot'); return { ok: true }; }, cauHinh: () => ({ token: '', chatId: '' }), HET_GIO_MS: 1 };
  require.cache[pT] = m;
}

console.log('=== 1. CHẠY THẬT utils/chongDoMatKhau.js — 10 lần / 15 phút / IP, IP thật từ cf-connecting-ip khi hop đáng tin ===');
delete process.env.CHONG_DO_SO_LAN; delete process.env.CHONG_DO_PHUT;
const CD = require('./chongDoMatKhau');
ok(CD.SO_LAN_TOI_DA === 10 && CD.THOI_GIAN_KHOA_MS === 15 * 60 * 1000, 'mặc định 10 lần, khoá 15 phút', CD.SO_LAN_TOI_DA + '/' + CD.THOI_GIAN_KHOA_MS);
const reqGia = (ip, cf, tin) => ({ ip, headers: cf ? { 'cf-connecting-ip': cf } : {}, socket: { remoteAddress: '127.0.0.1' }, app: { get: (k) => k === 'trust proxy fn' ? (() => tin) : undefined } });
ok(CD.layIP(reqGia('127.0.0.1', '203.0.113.9', true)) === '203.0.113.9', 'hop đáng tin (cloudflared loopback) + cf-connecting-ip ⇒ lấy IP thật của khách');
ok(CD.layIP(reqGia('192.168.1.50', '203.0.113.9', false)) === '192.168.1.50', 'hop KHÔNG đáng tin (máy LAN tự gắn header giả) ⇒ bỏ qua header, dùng req.ip');
ok(CD.layIP(reqGia('192.168.1.50', '', true)) === '192.168.1.50' && CD.layIP({}) === '?', 'không có header ⇒ req.ip; req rỗng ⇒ "?"');
{
  const r = reqGia('198.51.100.7', '', false);
  let k = CD.kiemTraTruocKhiDangNhap(r, 'admin');
  for (let i = 0; i < 9; i++) CD.ghiNhanDangNhapSai(k);
  k = CD.kiemTraTruocKhiDangNhap(r, 'admin');
  ok(!k.biKhoa, '9 lần sai ⇒ chưa chặn');
  CD.ghiNhanDangNhapSai(k);
  k = CD.kiemTraTruocKhiDangNhap(r, 'admin');
  ok(k.biKhoa && k.phut === 15, 'lần sai thứ 10 ⇒ chặn 15 phút', JSON.stringify({ biKhoa: k.biKhoa, phut: k.phut }));
  ok(CD.kiemTraTruocKhiDangNhap(r, 'khac').biKhoa, 'cùng IP đổi sang tên khác vẫn bị chặn (chìa theo IP)');
  CD.ghiNhanDangNhapDung(k);
  ok(!CD.kiemTraTruocKhiDangNhap(r, 'admin').biKhoa, 'đăng nhập đúng ⇒ xoá bộ đếm');
}

console.log('\n=== 2. CHẠY THẬT utils/khoaTaiKhoan.js ===');
delete process.env.KHOA_TK_SO_LAN; delete process.env.KHOA_TK_PHUT;
const KT = require('./khoaTaiKhoan');
ok(KT.SO_LAN_KHOA === 5 && KT.PHUT_KHOA === 15, 'mặc định 5 lần ⇒ khoá 15 phút');
ok(KT.trangThaiKhoa({ ConGiayKhoa: 0 }).dangKhoa === false && KT.trangThaiKhoa({}).dangKhoa === false, 'ConGiayKhoa 0 / thiếu ⇒ không khoá');
ok(JSON.stringify(KT.trangThaiKhoa({ ConGiayKhoa: 61 })) === '{"dangKhoa":true,"conPhut":2}' && KT.trangThaiKhoa({ ConGiayKhoa: 5 }).conPhut === 1, 'còn 61 giây ⇒ 2 phút; còn 5 giây ⇒ 1 phút (không bao giờ ra "0 phút")');
ok(/CASE WHEN LockoutUntil > SYSDATETIME\(\) THEN DATEDIFF\(SECOND, SYSDATETIME\(\), LockoutUntil\) ELSE 0 END AS ConGiayKhoa/.test(KT.COT_KHOA_SQL), 'số giây còn khoá tính NGAY TRONG SQL (không so Date của Node với giờ SQL)');
ok(/@max/.test(KT.SQL_GHI_SAI) && /@phut/.test(KT.SQL_GHI_SAI) && /@id/.test(KT.SQL_GHI_SAI) && /OUTPUT INSERTED\.FailedLoginAttempts AS SoLan/.test(KT.SQL_GHI_SAI), 'SQL ghi sai: tham số hoá, một câu UPDATE có OUTPUT');
ok(/LockoutUntil <= SYSDATETIME\(\) THEN 1 ELSE FailedLoginAttempts \+ 1/.test(KT.SQL_GHI_SAI), 'khoá đã hết hạn ⇒ đếm lại từ 1 (không khoá lại ngay sau một lần sai)');
{
  /* pool giả: trả SoLan theo kịch bản, ghi lại tham số đã input */
  const nhan = [];
  const poolGia = (soLan, lockout) => ({ request: () => { const o = { _in: {}, input(k, t, v) { o._in[k] = v; return o; }, async query(q) { nhan.push({ q, in: o._in }); return { recordset: [{ SoLan: soLan, LockoutUntil: lockout }] }; } }; return o; } });
  (async () => {
    let r = await KT.ghiNhanSai(poolGia(4, null), 7);
    ok(r.soLan === 4 && r.vuaKhoa === false && nhan[0].in.id === 7 && nhan[0].in.max === 5 && nhan[0].in.phut === 15, 'sai lần 4 ⇒ chưa khoá; @id/@max/@phut đi qua input()');
    r = await KT.ghiNhanSai(poolGia(5, new Date(Date.now() + 900000)), 7);
    ok(r.soLan === 5 && r.vuaKhoa === true && r.phut === 15, 'sai lần 5 ⇒ vuaKhoa');
    r = await KT.ghiNhanSai(poolGia(5, null), 7);
    ok(r.vuaKhoa === false, 'SoLan 5 mà SQL không đặt LockoutUntil ⇒ không coi là vừa khoá (không báo giả)');
    await KT.ghiNhanDung(poolGia(0, null), 7);
    ok(/FailedLoginAttempts = 0, LockoutUntil = NULL WHERE UserID = @id/.test(nhan[nhan.length - 1].q), 'đúng mật khẩu ⇒ UPDATE về 0 / NULL, tham số @id');
    const cau = KT.cauCanhBao('hoai', '203.0.113.9', 15, 5);
    ok(/hoai/.test(cau) && /15 phút/.test(cau) && /203\.0\.113\.9/.test(cau) && /5 lần/.test(cau), 'câu Telegram có tên tài khoản, số lần, thời gian khoá, IP thật');
    const kq = await KT.baoKhoa('hoai', '203.0.113.9', { soLan: 5, phut: 15 });
    ok(kq.ok === true && daGui.length === 1 && /hoai/.test(daGui[0]), 'baoKhoa gửi Telegram đúng một tin');
    const kq2 = await KT.baoKhoa('LOI-MANG', '1.2.3.4', { soLan: 5, phut: 15 });
    ok(kq2 && kq2.ok === false, 'Telegram ném lỗi ⇒ baoKhoa nuốt lỗi, không làm hỏng đăng nhập');
    ok(/if \(!token \|\| !toi\) return \{ ok: false, boQua: 'chua-cau-hinh' \}/.test(fT) && /chatIdHopLe\(process\.env\.TELEGRAM_CHAT_ID\) \|\| chatIdHopLe\(process\.env\.TELEGRAM_PCCC_GROUP_ID\)/.test(fT) /* v11.45: uu tien giu nguyen, them loc id hop le */ && /AbortSignal\.timeout\(HET_GIO_MS\)/.test(fT),
       'utils/telegram.js: thiếu token/chat ⇒ bỏ qua êm; lùi về nhóm PCCC; có timeout');

    console.log('\n=== 3. routes/auth.js — thứ tự kiểm, một thông báo, tham số hoá ===');
    const code = boComment(fA);
    const i = (s) => code.indexOf(s);
    ok(i("const coKhoa = await KT.coCotKhoa(pool)") > 0 && /\(coKhoa \? KT\.COT_KHOA_SQL : ''\)/.test(code), 'dò cột migration_v939 trước khi SELECT (chưa migration ⇒ vẫn đăng nhập được)');
    ok((code.match(/message: THONG_BAO_SAI/g) || []).length === 2 && /const THONG_BAO_SAI = 'Sai tài khoản hoặc mật khẩu\.'/.test(code), 'MỘT thông báo "Sai tài khoản hoặc mật khẩu." cho cả không có tên lẫn sai mật khẩu');
    ok(!/Sai tên đăng nhập hoặc mật khẩu/.test(code), 'câu cũ (lộ tên có tồn tại hay không) đã biến mất khỏi mã');
    ok(i('chongDo.kiemTraTruocKhiDangNhap') < i("SELECT UserID, PasswordHash, IsActive") && i('if (!row.IsActive)') < i('KT.trangThaiKhoa(row)') && i('KT.trangThaiKhoa(row)') < i('bcrypt.compare('), 'thứ tự: chặn IP → tìm user → IsActive → đang khoá → bcrypt');
    ok(/res\.status\(429\)\.json\(\{ success: false, message: `Tài khoản đang tạm khoá do sai mật khẩu nhiều lần\. Thử lại sau \$\{khoa\.conPhut\} phút\.` \}\)/.test(code), 'đang khoá ⇒ 429 + số phút còn lại, KHÔNG so mật khẩu');
    ok(/const kq = await KT\.ghiNhanSai\(pool, row\.UserID\);\s*\n\s*if \(kq\.vuaKhoa\) KT\.baoKhoa\(username, keys\.ip, kq\);/.test(code), 'sai mật khẩu ⇒ ghiNhanSai; vừa khoá ⇒ baoKhoa (không await)');
    ok(/if \(coKhoa\) await KT\.ghiNhanDung\(pool, row\.UserID\);/.test(code) && i('KT.ghiNhanDung') > i('bcrypt.compare('), 'đúng mật khẩu ⇒ ghiNhanDung sau bcrypt');
    ok(/\.input\('Username', sql\.NVarChar, String\(username\)\.trim\(\)\)/.test(code) && !/WHERE Username = '\s*\+/.test(code), 'tên đăng nhập đi qua input() — không nối chuỗi SQL');
    ok(/bcrypt\.compare\(password, row\.PasswordHash\)/.test(code), 'mật khẩu so bằng bcrypt (đã băm, không plaintext)');
    ok(/router\.post\('\/logout'/.test(fA) && /req\.session\.destroy/.test(fA), 'luồng đăng xuất giữ nguyên');

    console.log('\n=== 4. server.js — cookie phiên + trust proxy; users.js — đặt lại mật khẩu mở khoá ===');
    const sv = boComment(fS);
    ok(/httpOnly: true/.test(sv) && /sameSite: 'lax'/.test(sv) && /secure: 'auto'/.test(sv), "cookie: httpOnly + sameSite lax + secure 'auto' (HTTPS qua Cloudflare có Secure, LAN http vẫn vào)");
    ok(/rolling: true/.test(sv) && /const SESSION_NGAY = Math\.max\(1, parseInt\(process\.env\.SESSION_MAX_AGE_DAYS, 10\) \|\| 365\)/.test(sv) && /maxAge: SESSION_NGAY \* 24 \* 60 \* 60 \* 1000/.test(sv), 'phiên 365 ngày (SESSION_MAX_AGE_DAYS), gia hạn mỗi request');
    ok(/app\.set\('trust proxy', \/\^\\d\+\$\/\.test\(tp\) \? Number\(tp\) : tp\)/.test(sv) && /TRUST_PROXY=loopback/.test(env), 'trust proxy theo TRUST_PROXY (.env.example khuyên loopback cho Cloudflare Tunnel)');
    ok(/FailedLoginAttempts=0, LockoutUntil=NULL/.test(fU) && /await KT\.coCotKhoa\(pool\)/.test(fU), 'quản trị đặt lại mật khẩu ⇒ bỏ khoá tạm luôn (dò cột trước)');
    ok(/COL_LENGTH\('dbo\.Users', 'FailedLoginAttempts'\) IS NULL/.test(mig) && /COL_LENGTH\('dbo\.Users', 'LockoutUntil'\) IS NULL/.test(mig) && /ADD FailedLoginAttempts INT NOT NULL CONSTRAINT DF_Users_FailedLoginAttempts DEFAULT 0/.test(mig) && /ADD LockoutUntil DATETIME2 NULL/.test(mig), 'migration_v939: gác COL_LENGTH, INT NOT NULL DEFAULT 0 + DATETIME2 NULL');
    ok(!/\/\*/.test(mig.slice(mig.indexOf('SET NOCOUNT ON'))), 'migration: phần chạy chỉ "--"');
    ok((fKM.match(/migration_v939 \(v11\.40\)/g) || []).length === 2, 'kiem_cot_migration.js có 2 mục v939');
    ['TELEGRAM_CHAT_ID', 'SESSION_MAX_AGE_DAYS', 'CHONG_DO_SO_LAN', 'KHOA_TK_SO_LAN', 'KHOA_TK_PHUT'].forEach(k => ok(env.indexOf(k) >= 0, '.env.example ghi ' + k));
    ['backend\\utils\\chongDoMatKhau.js', 'backend\\utils\\telegram.js', 'backend\\utils\\khoaTaiKhoan.js', 'backend\\routes\\auth.js', 'backend\\routes\\users.js', 'backend\\server.js', 'database\\migration_v939.sql', 'backend\\utils\\kiem_khoa_tai_khoan_dang_nhap.js']
      .forEach(f => ok(fBat.indexOf('set DS=!DS! ' + f) >= 0, '.bat chép ' + f));

    /* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
    const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
              + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
    [['auth.js', fA], ['khoaTaiKhoan.js', fK], ['telegram.js', fT], ['chongDoMatKhau.js', fC], ['migration_v939.sql', mig], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
      .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

    console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
    process.exit(loi ? 1 : 0);
  })().catch(e => { console.error('VO: ' + (e && e.stack || e)); process.exit(1); });
}
