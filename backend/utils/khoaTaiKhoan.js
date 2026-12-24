/* ==================================================================================================
   utils/khoaTaiKhoan.js — KHOÁ TÀI KHOẢN TẠM THỜI KHI SAI MẬT KHẨU NHIỀU LẦN   (v11.40, Nguyen 23/12/2026)

   Lớp thứ HAI của chống dò mật khẩu, nằm trong CSDL (migration_v939: Users.FailedLoginAttempts, LockoutUntil):
     · utils/chongDoMatKhau.js (v5.66.1) đếm theo IP trong RAM — chặn bot quét; kẻ dò đổi IP hoặc pm2 restart là thoát.
     · Lớp này đếm THEO TÀI KHOẢN trong CSDL — đổi IP, restart đều không thoát; sai đủ KHOA_TK_SO_LAN (5) lần ⇒ khoá
       KHOA_TK_PHUT (15) phút + báo Telegram (tên tài khoản, thời gian khoá, IP thật). Đúng mật khẩu ⇒ về 0.
   Mọi câu SQL tham số hoá (request.input). Thời gian so trong SQL (SYSDATETIME) — không đem Date của Node ra so.
   Chưa chạy migration_v939 ⇒ coCotKhoa() = false ⇒ route đăng nhập bỏ qua lớp này, không ném lỗi (CLAUDE.md §0.1-3).
   Các hàm thuần (trangThaiKhoa, cauCanhBao) để bộ kiểm chạy thật.
   ================================================================================================== */
'use strict';
const { sql } = require('../db');
const telegram = require('./telegram');

const SO_LAN_KHOA = Math.max(2, parseInt(process.env.KHOA_TK_SO_LAN, 10) || 5);     // sai liên tiếp bao nhiêu lần thì khoá
const PHUT_KHOA = Math.max(1, parseInt(process.env.KHOA_TK_PHUT, 10) || 15);        // khoá bao nhiêu phút

/* Dò cột MỘT lần, nhớ khi ĐÃ có (chạy migration xong không phải restart). */
let _coCot = null;
async function coCotKhoa(pool) {
  if (_coCot === true) return true;
  try {
    const r = (await pool.request().query("SELECT COL_LENGTH('dbo.Users', 'FailedLoginAttempts') AS a, COL_LENGTH('dbo.Users', 'LockoutUntil') AS b")).recordset[0] || {};
    _coCot = r.a != null && r.b != null;
    if (!_coCot && !coCotKhoa.daNhac) { coCotKhoa.daNhac = true; console.warn('[login] Chua chay database\\migration_v939.sql — chua co lop khoa tai khoan theo CSDL, chi con lop chan theo IP.'); }
  } catch (e) { _coCot = false; }
  return _coCot;
}

/* Cột SQL thêm vào câu SELECT lúc đăng nhập: số giây còn bị khoá, tính NGAY TRONG SQL. */
const COT_KHOA_SQL = ', FailedLoginAttempts, LockoutUntil, CASE WHEN LockoutUntil > SYSDATETIME() THEN DATEDIFF(SECOND, SYSDATETIME(), LockoutUntil) ELSE 0 END AS ConGiayKhoa';

/* Hàm THUẦN: từ dòng Users (ConGiayKhoa do SQL tính) ⇒ { dangKhoa, conPhut }. */
function trangThaiKhoa(row) {
  const giay = Number(row && row.ConGiayKhoa) || 0;
  return { dangKhoa: giay > 0, conPhut: giay > 0 ? Math.max(1, Math.ceil(giay / 60)) : 0 };
}

/* Sai mật khẩu: +1 (khoá đã HẾT HẠN thì đếm lại từ 1), đủ SO_LAN_KHOA ⇒ khoá PHUT_KHOA phút. Một câu UPDATE — không có
   khoảng hở đọc-rồi-ghi giữa hai request song song. Trả { soLan, vuaKhoa, lockoutUntil }. */
const SQL_GHI_SAI = `
  UPDATE Users SET
    FailedLoginAttempts = CASE WHEN LockoutUntil IS NOT NULL AND LockoutUntil <= SYSDATETIME() THEN 1 ELSE FailedLoginAttempts + 1 END,
    LockoutUntil = CASE WHEN (CASE WHEN LockoutUntil IS NOT NULL AND LockoutUntil <= SYSDATETIME() THEN 1 ELSE FailedLoginAttempts + 1 END) >= @max
                        THEN DATEADD(MINUTE, @phut, SYSDATETIME()) ELSE NULL END,
    UpdatedAt = SYSDATETIME()
  OUTPUT INSERTED.FailedLoginAttempts AS SoLan, INSERTED.LockoutUntil AS LockoutUntil
  WHERE UserID = @id`;
async function ghiNhanSai(pool, userId) {
  const r = (await pool.request().input('id', sql.Int, userId).input('max', sql.Int, SO_LAN_KHOA).input('phut', sql.Int, PHUT_KHOA)
    .query(SQL_GHI_SAI)).recordset[0] || {};
  const soLan = Number(r.SoLan) || 0;
  return { soLan, vuaKhoa: soLan >= SO_LAN_KHOA && r.LockoutUntil != null, lockoutUntil: r.LockoutUntil || null, max: SO_LAN_KHOA, phut: PHUT_KHOA };
}

/* Đúng mật khẩu ⇒ xoá dấu vết sai. */
async function ghiNhanDung(pool, userId) {
  await pool.request().input('id', sql.Int, userId)
    .query('UPDATE Users SET FailedLoginAttempts = 0, LockoutUntil = NULL WHERE UserID = @id AND (FailedLoginAttempts <> 0 OR LockoutUntil IS NOT NULL)');
}

/* Hàm THUẦN: câu cảnh báo Telegram. */
function cauCanhBao(username, ip, phut, soLan) {
  const luc = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
  return [
    '🔒 QLNoiBo — KHOÁ TÀI KHOẢN TẠM THỜI',
    `Tài khoản: ${String(username || '').trim()}`,
    `Sai mật khẩu ${soLan || SO_LAN_KHOA} lần liên tiếp ⇒ khoá ${phut || PHUT_KHOA} phút`,
    `IP thật: ${ip || '?'}`,
    `Lúc: ${luc}`,
    'Nếu không phải nhân viên đang gõ nhầm, kiểm tra ngay: Người dùng → đổi mật khẩu tài khoản này.'
  ].join('\n');
}

/* Báo khi VỪA khoá: log + Telegram. Không await ở route (mạng chậm không được làm chậm câu trả lời đăng nhập). */
function baoKhoa(username, ip, kq) {
  const phut = (kq && kq.phut) || PHUT_KHOA;
  console.warn(`[login] 🔒 KHOA TAI KHOAN "${String(username).trim()}" ${phut} phut — sai ${(kq && kq.soLan) || SO_LAN_KHOA} lan, IP ${ip}`);
  return telegram.guiTinNhan(cauCanhBao(username, ip, phut, kq && kq.soLan)).then(r => {
    if (!r.ok && !r.boQua) console.error('[login] telegram khong gui duoc:', r.loi);
    return r;
  }).catch(() => ({ ok: false }));
}

module.exports = { SO_LAN_KHOA, PHUT_KHOA, COT_KHOA_SQL, SQL_GHI_SAI, coCotKhoa, trangThaiKhoa, ghiNhanSai, ghiNhanDung, cauCanhBao, baoKhoa };
