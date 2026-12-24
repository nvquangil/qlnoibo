const express = require('express');
const bcrypt = require('bcryptjs');
const { sql, getPool } = require('../db');
const { loadUserContext } = require('../utils/loadUserContext');
const { lamMoiQuyen } = require('../middleware/auth');   // v11.31
const chongDo = require('../utils/chongDoMatKhau');   // v5.66.1: chặn dò mật khẩu tự động (theo IP, trong RAM)
const KT = require('../utils/khoaTaiKhoan');          // v11.40: khoá theo TÀI KHOẢN trong CSDL + báo Telegram

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập tên đăng nhập và mật khẩu.' });
    }
    /* v5.66.1: khoá tạm sau nhiều lần sai liên tiếp (theo IP và theo IP+tên đăng nhập).
       BẮT BUỘC khi cổng nội bộ mở ra ngoài LAN — xem backend/utils/chongDoMatKhau.js. */
    const keys = chongDo.kiemTraTruocKhiDangNhap(req, username);
    if (keys.biKhoa) {
      console.warn(`[login] KHOA TAM ${keys.ip} - con ${keys.phut} phut (tai khoan thu: "${String(username).trim()}")`);
      return res.status(429).json({ success: false,
        message: `Sai quá nhiều lần. Vui lòng thử lại sau ${keys.phut} phút.` });
    }

    const pool = await getPool();
    /* v11.40: dò cột migration_v939 trước khi dùng (§0.1-3) — chưa chạy thì chỉ còn lớp chặn theo IP, không ném lỗi. */
    const coKhoa = await KT.coCotKhoa(pool);
    const result = await pool.request()
      .input('Username', sql.NVarChar, String(username).trim())
      .query('SELECT UserID, PasswordHash, IsActive' + (coKhoa ? KT.COT_KHOA_SQL : '') + ' FROM Users WHERE Username = @Username');

    /* v11.40: MỘT câu trả lời chung cho "không có tài khoản" lẫn "sai mật khẩu" — không cho kẻ dò biết tên nào tồn tại. */
    const THONG_BAO_SAI = 'Sai tài khoản hoặc mật khẩu.';
    if (!result.recordset.length) {
      chongDo.ghiNhanDangNhapSai(keys);
      console.warn(`[login] SAI TEN "${String(username).trim()}" tu ${keys.ip}`);
      return res.status(401).json({ success: false, message: THONG_BAO_SAI });
    }
    const row = result.recordset[0];
    if (!row.IsActive) {
      return res.status(403).json({ success: false, message: 'Tài khoản đã bị khóa.' });
    }
    /* v11.40: đang trong thời gian khoá tạm (ConGiayKhoa do SQL tính) ⇒ chặn NGAY, không so mật khẩu, không đếm thêm. */
    const khoa = coKhoa ? KT.trangThaiKhoa(row) : { dangKhoa: false, conPhut: 0 };
    if (khoa.dangKhoa) {
      console.warn(`[login] TAI KHOAN DANG KHOA "${String(username).trim()}" - con ${khoa.conPhut} phut, tu ${keys.ip}`);
      return res.status(429).json({ success: false, message: `Tài khoản đang tạm khoá do sai mật khẩu nhiều lần. Thử lại sau ${khoa.conPhut} phút.` });
    }
    const ok = await bcrypt.compare(password, row.PasswordHash);
    if (!ok) {
      chongDo.ghiNhanDangNhapSai(keys);
      console.warn(`[login] SAI MAT KHAU "${String(username).trim()}" tu ${keys.ip}`);
      if (coKhoa) {
        const kq = await KT.ghiNhanSai(pool, row.UserID);
        if (kq.vuaKhoa) KT.baoKhoa(username, keys.ip, kq);   // log + Telegram, không await — mạng chậm không làm chậm câu trả lời
      }
      return res.status(401).json({ success: false, message: THONG_BAO_SAI });
    }

    chongDo.ghiNhanDangNhapDung(keys);
    if (coKhoa) await KT.ghiNhanDung(pool, row.UserID);   // v11.40: đúng mật khẩu ⇒ về 0, bỏ khoá
    const ctx = await loadUserContext(row.UserID);
    req.session.user = ctx;
    res.json({ success: true, user: ctx });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi đăng nhập.' });
  }
});

// Doi mat khau tu phuc vu (user dang nhap tu doi mat khau cua chinh minh - can nhap dung mat khau
// hien tai). Khac voi Admin reset mat khau cho nhan vien (PUT /api/users/:id, khong can biet mat
// khau cu - xem module.users.js openUserForm, da co san tu truoc).
router.put('/change-password', async (req, res) => {
  if (!req.session || !req.session.user) return res.status(401).json({ success: false, message: 'Chưa đăng nhập.' });
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.' });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
  }
  const pool = await getPool();
  const userId = req.session.user.userId;
  const result = await pool.request().input('id', sql.Int, userId).query('SELECT PasswordHash FROM Users WHERE UserID=@id');
  if (!result.recordset.length) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản.' });
  const ok = await bcrypt.compare(currentPassword, result.recordset[0].PasswordHash);
  if (!ok) return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không đúng.' });
  /* v9.71: mật khẩu mới không được trùng mật khẩu tạm (= tên đăng nhập) — "đổi" mà giữ nguyên thì cờ bắt đổi vô nghĩa. */
  if (String(newPassword).trim().toLowerCase() === String(req.session.user.username || '').trim().toLowerCase()) {
    return res.status(400).json({ success: false, message: 'Mật khẩu mới không được trùng tên đăng nhập.' });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  const coCo = (await pool.request().query("SELECT COL_LENGTH('Users','PhaiDoiMatKhau') AS c")).recordset[0].c != null;
  await pool.request().input('id', sql.Int, userId).input('h', sql.NVarChar, hash)
    .query(`UPDATE Users SET PasswordHash=@h, UpdatedAt=SYSDATETIME()${coCo ? ', PhaiDoiMatKhau=0' : ''} WHERE UserID=@id`);
  req.session.user.phaiDoiMatKhau = false;   // v9.71: hạ cờ trong phiên, không bắt đăng nhập lại
  res.json({ success: true, message: 'Đã đổi mật khẩu.' });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

router.get('/session', (req, res) => {
  if (!(req.session && req.session.user)) return res.status(401).json({ success: false });
  /* v11.31: nạp lại quyền nếu quản trị vừa đổi — app.js dựa vào đây để ẩn/hiện nút ngay lúc tải trang. */
  lamMoiQuyen(req).then(kq => {
    if (kq === 'mat') return res.status(401).json({ success: false });
    res.json({ success: true, user: req.session.user });
  }).catch(() => res.json({ success: true, user: req.session.user }));
});

module.exports = router;
