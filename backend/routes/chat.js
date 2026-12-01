/* ================================================================================================
   routes/chat.js — v10.25. CHAT NỘI BỘ THỜI GIAN THỰC.

   Nguyen 26/11/2026: chat 1-1 và chat nhóm bộ phận cho văn phòng / kho / xưởng; đính kèm ảnh
   (mẫu vải, hàng lỗi, phiếu kho); gõ #MaDon / #MaHang để gắn link; đẩy thông báo khi người nhận
   không mở phần mềm.

   Đường truyền: SSE (`GET /api/chat/stream`) — xem phần đầu `utils/chatBus.js` giải thích vì sao
   không dùng socket.io và đổi lại thì sửa ở đâu.

   🔴 BA ĐIỀU VỀ AN TOÀN, ĐỪNG GỠ:
     1. MỌI route đều `requireAuth`, và mọi thao tác trong một phòng đều qua `laThanhVien()`. Không
        có cái nào tin vào RoomID do client gửi lên.
     2. File đính kèm KHÔNG nằm trong `/uploads` (thư mục đó công khai, không cần đăng nhập —
        server.js:174). File chat nằm ở `backend/uploads/chat/` và chỉ ra qua
        `GET /api/chat/file/:ten` — có kiểm tra đăng nhập VÀ kiểm tra người xem có ở trong phòng
        chứa file đó không.
     3. Nội dung tin lưu NGUYÊN VĂN, không lọc HTML ở backend. Chống XSS làm ở lúc hiển thị
        (escapeHtml rồi mới gắn link) — xem feedback "Lọc HTML: DỰNG LẠI theo danh sách trắng".
   ================================================================================================ */
'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { sql, getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const bus = require('../utils/chatBus');
const push = require('../utils/webpush');

const router = express.Router();

/* Bọc bắt lỗi async cấp router — giống notifications.js. Express 4 + Node ≥ 15: route async ném lỗi
   mà không ai bắt sẽ làm SẬP tiến trình (mọi người đang dùng bị văng). */
['get', 'post', 'put', 'delete'].forEach(method => {
  const original = router[method].bind(router);
  router[method] = function (p, ...handlers) {
    return original(p, ...handlers.map(h => {
      if (typeof h !== 'function' || h.length > 3) return h;
      return function (req, res, next) {
        try {
          const out = h(req, res, next);
          if (out && typeof out.catch === 'function') out.catch(next);
          return out;
        } catch (e) { next(e); }
      };
    }));
  };
});

/* ================================ CẤU HÌNH ================================ */
const THU_MUC = path.join(__dirname, '..', 'uploads', 'chat');
const GIOI_HAN_FILE = 15 * 1024 * 1024;        // 15 MB — ảnh điện thoại chụp cỡ 3–8 MB
const SO_TIN_MOI_LAN = 30;
const DAI_TOI_DA = 4000;                        // ký tự một tin nhắn
/* Đuôi file CHO PHÉP. Danh sách TRẮNG, không phải danh sách đen: thêm cái mới thì khai ở đây.
   ⛔ Không nhận .html/.svg — mở trong trình duyệt là chạy script dưới tên miền của phần mềm. */
const DUOI_CHO_PHEP = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.pdf',
  '.xlsx', '.xls', '.csv', '.docx', '.doc', '.txt', '.zip']);
const KIEU_THEO_DUOI = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.webp': 'image/webp', '.heic': 'image/heic', '.pdf': 'application/pdf', '.txt': 'text/plain',
  '.csv': 'text/csv', '.zip': 'application/zip',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword'
};
function batChat() { return String(process.env.CHAT_BAT || '1') !== '0'; }

try { fs.mkdirSync(THU_MUC, { recursive: true }); } catch (e) { console.warn('[chat] Khong tao duoc thu muc:', e.message); }

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: GIOI_HAN_FILE, files: 1 } });

/* ================================ TIỆN ÍCH ================================ */
const toiLa = (req) => Number(req.session.user.userId);

/* Khoá cặp cho phòng 1-1: luôn id nhỏ trước, để hai chiều ra CÙNG một khoá. */
function khoaCap(a, b) {
  const x = Math.min(Number(a), Number(b)), y = Math.max(Number(a), Number(b));
  return 'u' + x + '-u' + y;
}

async function laThanhVien(pool, roomId, userId) {
  const r = await pool.request()
    .input('r', sql.Int, roomId).input('u', sql.Int, userId)
    .query('SELECT LaQuanTri FROM ChatMembers WHERE RoomID=@r AND UserID=@u');
  return r.recordset.length ? r.recordset[0] : null;
}

async function thanhVienCuaPhong(pool, roomId) {
  const r = await pool.request().input('r', sql.Int, roomId)
    .query('SELECT UserID FROM ChatMembers WHERE RoomID=@r');
  return r.recordset.map(x => Number(x.UserID));
}

/* Phát sự kiện cho các thành viên (trừ người gây ra), và trả về ai KHÔNG online để đẩy push. */
function phatChoPhong(dsUserId, boQuaUserId, kieu, duLieu) {
  const nhan = dsUserId.filter(u => u !== Number(boQuaUserId));
  return bus.guiToi(nhan, kieu, duLieu);
}

/* Cắt nội dung dài cho dòng xem trước / nội dung thông báo đẩy. */
function tomTat(s, n) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
}

/* ================================================================================================
   🔴 v10.29 — GIỜ. Lỗi thật: tin gửi lúc 00:15 hiện ra 07:15 — LỆCH ĐÚNG +7 GIỜ.

   Vì sao: `CreatedAt` là DATETIME2, `SYSDATETIME()` ghi GIỜ MÁY CHỦ (giờ Việt Nam), KHÔNG kèm múi
   giờ. Driver `tedious` mặc định `useUTC: true` nên nó đọc "2026-11-27 00:15" rồi dựng một `Date`
   mà giá trị đó nằm ở phần **UTC**. `res.json()` serialize thành `"2026-11-27T00:15:00.000Z"`.
   Trình duyệt ở Việt Nam đọc chuỗi có `Z` ⇒ +7 ⇒ hiện **07:15**.

   Chữa ở NGUỒN: trả về chuỗi **không có `Z`** (`2026-11-27T00:15:00`) — trình duyệt hiểu là giờ địa
   phương, hiện đúng 00:15. Phải đọc bằng các hàm `getUTC*` vì giá trị đang nằm ở phần UTC.
   ⛔ KHÔNG dùng `toISOString()` (thêm `Z` lại) và KHÔNG `+/- 7` bằng tay (chết khi đổi múi giờ).
   Đây là cùng một bẫy đã ghi trong sổ ở v9.46–47 ("giờ máy chủ trả CHUỖI, fmtDateTime lệch +7").
   ================================================================================================ */
function gioMayChu(d) {
  if (!d) return null;
  if (typeof d === 'string') return d.replace(/Z$/, '');
  if (!(d instanceof Date) || isNaN(d)) return null;
  const p = (n) => String(n).padStart(2, '0');
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate())
    + 'T' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds());
}

/* ================================ DANH SÁCH PHÒNG ================================ */
/* GET /api/chat/rooms — mọi phòng tôi ở trong, kèm số chưa đọc và tin cuối.
   Một câu truy vấn duy nhất: màn hình này mở lên mỗi lần bấm vào bong bóng chat. */
router.get('/rooms', requireAuth, async (req, res) => {
  if (!batChat()) return res.json({ success: true, data: [], tat: true });
  const pool = await getPool();
  const uid = toiLa(req);
  const r = await pool.request().input('uid', sql.Int, uid).query(`
    SELECT
      p.RoomID, p.RoomName, p.RoomType, p.TinCuoiLuc,
      tv.LastReadMessageID,
      (SELECT COUNT(*) FROM ChatMessages m
         WHERE m.RoomID = p.RoomID AND m.DaXoa = 0 AND m.SenderID <> @uid
           AND m.MessageID > ISNULL(tv.LastReadMessageID, 0)) AS ChuaDoc,
      tc.Content   AS TinCuoiNoiDung,
      tc.SenderID  AS TinCuoiNguoiGui,
      tc.AttachmentName AS TinCuoiFile,
      (SELECT TOP 1 u2.UserID FROM ChatMembers tv2
         JOIN Users u2 ON u2.UserID = tv2.UserID
        WHERE tv2.RoomID = p.RoomID AND tv2.UserID <> @uid) AS DoiTacID,
      (SELECT TOP 1 u2.HoTen FROM ChatMembers tv2
         JOIN Users u2 ON u2.UserID = tv2.UserID
        WHERE tv2.RoomID = p.RoomID AND tv2.UserID <> @uid) AS DoiTacTen,
      (SELECT COUNT(*) FROM ChatMembers tv3 WHERE tv3.RoomID = p.RoomID) AS SoThanhVien
    FROM ChatMembers tv
    JOIN ChatRooms p ON p.RoomID = tv.RoomID
    OUTER APPLY (SELECT TOP 1 m.Content, m.SenderID, m.AttachmentName
                   FROM ChatMessages m
                  WHERE m.RoomID = p.RoomID AND m.DaXoa = 0
                  ORDER BY m.MessageID DESC) tc
    WHERE tv.UserID = @uid
    ORDER BY ISNULL(p.TinCuoiLuc, p.CreatedAt) DESC`);

  const data = r.recordset.map(x => ({
    roomId: x.RoomID,
    ten: x.RoomType === 'GROUP' ? (x.RoomName || 'Nhóm') : (x.DoiTacTen || 'Người dùng đã xoá'),
    loai: x.RoomType,
    doiTacId: x.DoiTacID || null,
    soThanhVien: x.SoThanhVien,
    chuaDoc: x.ChuaDoc,
    tinCuoi: tomTat(x.TinCuoiNoiDung || (x.TinCuoiFile ? '📎 ' + x.TinCuoiFile : ''), 80),
    tinCuoiLuc: gioMayChu(x.TinCuoiLuc),
    online: x.RoomType === 'PRIVATE' && x.DoiTacID ? bus.dangOnline(x.DoiTacID) : false
  }));
  res.json({ success: true, data, tongChuaDoc: data.reduce((s, x) => s + (x.chuaDoc || 0), 0) });
});

/* GET /api/chat/unread — CHỈ con số cho badge đỏ. Gọi lúc nạp trang, trước khi mở SSE. */
router.get('/unread', requireAuth, async (req, res) => {
  if (!batChat()) return res.json({ success: true, tong: 0, tat: true });
  const pool = await getPool();
  const r = await pool.request().input('uid', sql.Int, toiLa(req)).query(`
    SELECT COUNT(*) AS Tong
      FROM ChatMembers tv
      JOIN ChatMessages m ON m.RoomID = tv.RoomID
     WHERE tv.UserID = @uid AND m.DaXoa = 0 AND m.SenderID <> @uid
       AND m.MessageID > ISNULL(tv.LastReadMessageID, 0)`);
  res.json({ success: true, tong: r.recordset[0].Tong });
});

/* ================================ DANH BẠ ================================ */
/* GET /api/chat/danhba?q= — người để chat cùng. Chỉ tài khoản đang hoạt động, bỏ chính mình. */
router.get('/danhba', requireAuth, async (req, res) => {
  const pool = await getPool();
  const q = String(req.query.q || '').trim();
  const rq = pool.request().input('uid', sql.Int, toiLa(req));
  let loc = '';
  if (q) { rq.input('q', sql.NVarChar(100), '%' + q + '%'); loc = ' AND (u.HoTen LIKE @q OR u.Username LIKE @q OR b.TenBoPhan LIKE @q)'; }
  const r = await rq.query(`
    SELECT TOP 200 u.UserID, u.HoTen, u.Username, b.TenBoPhan
      FROM Users u
      LEFT JOIN BoPhan b ON b.BoPhanID = u.BoPhanID
     WHERE u.IsActive = 1 AND u.UserID <> @uid ${loc}
     ORDER BY b.TenBoPhan, u.HoTen`);
  res.json({
    success: true,
    data: r.recordset.map(x => ({
      userId: x.UserID, hoTen: x.HoTen || x.Username, boPhan: x.TenBoPhan || '',
      online: bus.dangOnline(x.UserID)
    }))
  });
});

/* ================================ MỞ / TẠO PHÒNG ================================ */
/* POST /api/chat/rooms/private { userId } — mở phòng 1-1, tạo nếu chưa có.
   🔴 Chống tạo trùng bằng KhoaCap + UNIQUE index: hai người cùng bấm một lúc thì người thua chạy
   lại câu SELECT và dùng phòng của người thắng, KHÔNG sinh ra hai phòng song song. */
router.post('/rooms/private', requireAuth, async (req, res) => {
  if (!batChat()) return res.status(403).json({ success: false, message: 'Chat đang tắt.' });
  const pool = await getPool();
  const toi = toiLa(req);
  const kia = Number(req.body && req.body.userId);
  if (!(kia > 0)) return res.status(400).json({ success: false, message: 'Thiếu người nhận.' });
  if (kia === toi) return res.status(400).json({ success: false, message: 'Không tự chat với chính mình.' });

  const coNguoi = await pool.request().input('u', sql.Int, kia)
    .query('SELECT UserID, HoTen, Username FROM Users WHERE UserID=@u AND IsActive=1');
  if (!coNguoi.recordset.length) return res.status(404).json({ success: false, message: 'Người này không còn hoạt động.' });

  const khoa = khoaCap(toi, kia);
  const timPhong = async () => (await pool.request().input('k', sql.VarChar(40), khoa)
    .query('SELECT RoomID FROM ChatRooms WHERE KhoaCap=@k')).recordset[0];

  let phong = await timPhong();
  if (!phong) {
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const ins = await new sql.Request(tx)
        .input('k', sql.VarChar(40), khoa).input('by', sql.Int, toi)
        .query(`INSERT INTO ChatRooms (RoomName, RoomType, KhoaCap, CreatedBy)
                OUTPUT INSERTED.RoomID VALUES (NULL, 'PRIVATE', @k, @by)`);
      const rid = ins.recordset[0].RoomID;
      await new sql.Request(tx).input('r', sql.Int, rid).input('a', sql.Int, toi).input('b', sql.Int, kia)
        .query(`INSERT INTO ChatMembers (RoomID, UserID) VALUES (@r, @a), (@r, @b)`);
      await tx.commit();
      phong = { RoomID: rid };
    } catch (e) {
      await tx.rollback().catch(() => {});
      /* 2601/2627 = đụng UNIQUE index: người kia vừa tạo xong trước mình vài mili giây. Dùng phòng
         của họ, KHÔNG báo lỗi ra màn hình — với người dùng thì chẳng có gì xảy ra cả. */
      const ma = e && e.number;
      if (ma !== 2601 && ma !== 2627) throw e;
      phong = await timPhong();
      if (!phong) throw e;
    }
  }
  const ten = coNguoi.recordset[0].HoTen || coNguoi.recordset[0].Username;
  res.json({ success: true, data: { roomId: phong.RoomID, ten, loai: 'PRIVATE', doiTacId: kia, online: bus.dangOnline(kia) } });
});

/* POST /api/chat/rooms/group { ten, members:[userId...] } — tạo nhóm. Người tạo là quản trị nhóm. */
router.post('/rooms/group', requireAuth, async (req, res) => {
  if (!batChat()) return res.status(403).json({ success: false, message: 'Chat đang tắt.' });
  const pool = await getPool();
  const toi = toiLa(req);
  const ten = String((req.body && req.body.ten) || '').trim();
  if (!ten) return res.status(400).json({ success: false, message: 'Chưa đặt tên nhóm.' });
  if (ten.length > 150) return res.status(400).json({ success: false, message: 'Tên nhóm quá dài (tối đa 150 ký tự).' });

  const ds = [...new Set((req.body.members || []).map(Number).filter(n => n > 0 && n !== toi))];
  if (!ds.length) return res.status(400).json({ success: false, message: 'Chọn ít nhất một người vào nhóm.' });
  if (ds.length > 200) return res.status(400).json({ success: false, message: 'Nhóm tối đa 200 người.' });

  const tx = new sql.Transaction(pool);
  await tx.begin();
  let rid;
  try {
    const ins = await new sql.Request(tx)
      .input('n', sql.NVarChar(150), ten).input('by', sql.Int, toi)
      .query(`INSERT INTO ChatRooms (RoomName, RoomType, KhoaCap, CreatedBy)
              OUTPUT INSERTED.RoomID VALUES (@n, 'GROUP', NULL, @by)`);
    rid = ins.recordset[0].RoomID;
    await new sql.Request(tx).input('r', sql.Int, rid).input('u', sql.Int, toi)
      .query('INSERT INTO ChatMembers (RoomID, UserID, LaQuanTri) VALUES (@r, @u, 1)');
    for (const u of ds) {
      /* Chỉ thêm tài khoản CÒN hoạt động — tránh nhóm có người đã nghỉ việc. */
      await new sql.Request(tx).input('r', sql.Int, rid).input('u', sql.Int, u)
        .query(`INSERT INTO ChatMembers (RoomID, UserID)
                SELECT @r, @u WHERE EXISTS (SELECT 1 FROM Users WHERE UserID=@u AND IsActive=1)`);
    }
    await tx.commit();
  } catch (e) { await tx.rollback().catch(() => {}); throw e; }

  bus.guiToi(ds, 'phong-moi', { roomId: rid, ten, loai: 'GROUP' });
  res.json({ success: true, data: { roomId: rid, ten, loai: 'GROUP', soThanhVien: ds.length + 1 } });
});

/* GET /api/chat/rooms/:id/members */
router.get('/rooms/:id/members', requireAuth, async (req, res) => {
  const pool = await getPool();
  const rid = Number(req.params.id);
  if (!await laThanhVien(pool, rid, toiLa(req))) return res.status(403).json({ success: false, message: 'Bạn không ở trong phòng này.' });
  const r = await pool.request().input('r', sql.Int, rid).query(`
    SELECT tv.UserID, tv.LaQuanTri, u.HoTen, u.Username, b.TenBoPhan
      FROM ChatMembers tv
      LEFT JOIN Users u ON u.UserID = tv.UserID
      LEFT JOIN BoPhan b ON b.BoPhanID = u.BoPhanID
     WHERE tv.RoomID = @r ORDER BY tv.LaQuanTri DESC, u.HoTen`);
  res.json({
    success: true,
    data: r.recordset.map(x => ({
      userId: x.UserID, hoTen: x.HoTen || x.Username || 'Người dùng đã xoá',
      boPhan: x.TenBoPhan || '', quanTri: !!x.LaQuanTri, online: bus.dangOnline(x.UserID)
    }))
  });
});

/* POST /api/chat/rooms/:id/members { members:[...] } — thêm người vào nhóm (chỉ quản trị nhóm). */
router.post('/rooms/:id/members', requireAuth, async (req, res) => {
  const pool = await getPool();
  const rid = Number(req.params.id), toi = toiLa(req);
  const tv = await laThanhVien(pool, rid, toi);
  if (!tv) return res.status(403).json({ success: false, message: 'Bạn không ở trong phòng này.' });
  const p = (await pool.request().input('r', sql.Int, rid).query('SELECT RoomType, RoomName FROM ChatRooms WHERE RoomID=@r')).recordset[0];
  if (!p || p.RoomType !== 'GROUP') return res.status(400).json({ success: false, message: 'Chỉ nhóm mới thêm được thành viên.' });
  if (!tv.LaQuanTri) return res.status(403).json({ success: false, message: 'Chỉ người tạo nhóm mới thêm được thành viên.' });

  const ds = [...new Set((req.body.members || []).map(Number).filter(n => n > 0))];
  let them = 0;
  for (const u of ds) {
    const kq = await pool.request().input('r', sql.Int, rid).input('u', sql.Int, u).query(`
      INSERT INTO ChatMembers (RoomID, UserID)
      SELECT @r, @u WHERE EXISTS (SELECT 1 FROM Users WHERE UserID=@u AND IsActive=1)
        AND NOT EXISTS (SELECT 1 FROM ChatMembers WHERE RoomID=@r AND UserID=@u)`);
    if (kq.rowsAffected[0]) them++;
  }
  if (them) bus.guiToi(ds, 'phong-moi', { roomId: rid, ten: p.RoomName, loai: 'GROUP' });
  res.json({ success: true, them });
});

/* DELETE /api/chat/rooms/:id/members/:uid — bớt người (quản trị), hoặc TỰ rời nhóm. */
router.delete('/rooms/:id/members/:uid', requireAuth, async (req, res) => {
  const pool = await getPool();
  const rid = Number(req.params.id), boAi = Number(req.params.uid), toi = toiLa(req);
  const tv = await laThanhVien(pool, rid, toi);
  if (!tv) return res.status(403).json({ success: false, message: 'Bạn không ở trong phòng này.' });
  const p = (await pool.request().input('r', sql.Int, rid).query('SELECT RoomType FROM ChatRooms WHERE RoomID=@r')).recordset[0];
  if (!p || p.RoomType !== 'GROUP') return res.status(400).json({ success: false, message: 'Phòng 1-1 không bớt người được.' });
  if (boAi !== toi && !tv.LaQuanTri) return res.status(403).json({ success: false, message: 'Chỉ người tạo nhóm mới bớt được thành viên.' });
  await pool.request().input('r', sql.Int, rid).input('u', sql.Int, boAi)
    .query('DELETE FROM ChatMembers WHERE RoomID=@r AND UserID=@u');
  bus.guiToi([boAi], 'roi-phong', { roomId: rid });
  res.json({ success: true });
});

/* ================================ TIN NHẮN ================================ */
/* GET /api/chat/rooms/:id/messages?truoc=<MessageID> — 30 tin, cũ dần khi cuộn lên. */
router.get('/rooms/:id/messages', requireAuth, async (req, res) => {
  const pool = await getPool();
  const rid = Number(req.params.id), toi = toiLa(req);
  if (!await laThanhVien(pool, rid, toi)) return res.status(403).json({ success: false, message: 'Bạn không ở trong phòng này.' });

  const truoc = Number(req.query.truoc) || 0;
  const rq = pool.request().input('r', sql.Int, rid);
  let loc = '';
  if (truoc > 0) { rq.input('t', sql.Int, truoc); loc = ' AND m.MessageID < @t'; }
  const r = await rq.query(`
    SELECT TOP ${SO_TIN_MOI_LAN}
           m.MessageID, m.SenderID, m.Content, m.AttachmentUrl, m.AttachmentName, m.AttachmentSize,
           m.RefType, m.RefCode, m.DaXoa, m.CreatedAt,
           u.HoTen, u.Username
      FROM ChatMessages m
      LEFT JOIN Users u ON u.UserID = m.SenderID
     WHERE m.RoomID = @r ${loc}
     ORDER BY m.MessageID DESC`);

  const data = r.recordset.map(x => ({
    id: x.MessageID, nguoiGui: x.SenderID,
    tenNguoiGui: x.HoTen || x.Username || 'Người dùng đã xoá',
    noiDung: x.DaXoa ? null : x.Content,
    daXoa: !!x.DaXoa,
    file: x.DaXoa ? null : x.AttachmentUrl,
    tenFile: x.DaXoa ? null : x.AttachmentName,
    coFile: x.DaXoa ? 0 : (x.AttachmentSize || 0),
    refType: x.RefType, refCode: x.RefCode,
    luc: gioMayChu(x.CreatedAt)          // v10.29: chuỗi KHÔNG có 'Z' — xem ghi chú ở gioMayChu()
  })).reverse();                 // trả về theo thứ tự CŨ → MỚI cho dễ vẽ

  /* 🔴 v10.31 — AI ĐÃ ĐỌC ĐẾN ĐÂU (Nguyen: *"chưa có trạng thái đã xem, chưa xem trong tin nhắn"*).
     Trả về mốc đọc của TỪNG người khác trong phòng, không phải một con số gộp:
       · phòng 1-1 → một phần tử, so là biết "đã xem" hay mới "đã gửi";
       · phòng nhóm → đếm được **bao nhiêu người đã xem** tin đó, thay vì chỉ biết có/không.
     Danh sách này nhỏ (số thành viên một phòng), tính ở trình duyệt rẻ hơn nhiều so với bắt máy chủ
     tính lại mỗi lần ai đó mở tin. */
  const docCua = (await pool.request().input('r', sql.Int, rid).input('u', sql.Int, toi).query(`
    SELECT tv.UserID, ISNULL(tv.LastReadMessageID, 0) AS LastRead, u.HoTen, u.Username
      FROM ChatMembers tv
      LEFT JOIN Users u ON u.UserID = tv.UserID
     WHERE tv.RoomID = @r AND tv.UserID <> @u`)).recordset
    .map(x => ({ userId: x.UserID, lastRead: x.LastRead, hoTen: x.HoTen || x.Username || 'Người dùng đã xoá' }));

  res.json({ success: true, data, conNua: r.recordset.length === SO_TIN_MOI_LAN, docCua });
});

/* POST /api/chat/rooms/:id/messages { noiDung, file?, tenFile?, cỡ?, refType?, refCode? } */
router.post('/rooms/:id/messages', requireAuth, async (req, res) => {
  if (!batChat()) return res.status(403).json({ success: false, message: 'Chat đang tắt.' });
  const pool = await getPool();
  const rid = Number(req.params.id), toi = toiLa(req);
  if (!await laThanhVien(pool, rid, toi)) return res.status(403).json({ success: false, message: 'Bạn không ở trong phòng này.' });

  const b = req.body || {};
  const noiDung = String(b.noiDung || '').trim();
  const fileUrl = String(b.file || '').trim();
  if (!noiDung && !fileUrl) return res.status(400).json({ success: false, message: 'Tin nhắn rỗng.' });
  if (noiDung.length > DAI_TOI_DA) return res.status(400).json({ success: false, message: `Tin nhắn quá dài (tối đa ${DAI_TOI_DA} ký tự).` });
  /* Chỉ nhận đường dẫn do CHÍNH route upload của chat sinh ra — không cho client trỏ đi đâu tuỳ ý. */
  if (fileUrl && !/^\/api\/chat\/file\/[A-Za-z0-9._-]+$/.test(fileUrl)) {
    return res.status(400).json({ success: false, message: 'Đường dẫn file không hợp lệ.' });
  }

  const refType = ['DONHANG', 'MAHANG', 'PHIEUKHO'].includes(b.refType) ? b.refType : null;
  const refCode = refType ? String(b.refCode || '').trim().slice(0, 50) : null;

  const tx = new sql.Transaction(pool);
  await tx.begin();
  let msg;
  try {
    const ins = await new sql.Request(tx)
      .input('r', sql.Int, rid).input('s', sql.Int, toi)
      .input('c', sql.NVarChar(sql.MAX), noiDung || null)
      .input('au', sql.NVarChar(400), fileUrl || null)
      .input('an', sql.NVarChar(200), b.tenFile ? String(b.tenFile).slice(0, 200) : null)
      .input('as', sql.Int, Number(b.coFile) > 0 ? Number(b.coFile) : null)
      .input('rt', sql.VarChar(20), refType).input('rc', sql.NVarChar(50), refCode)
      .query(`INSERT INTO ChatMessages (RoomID, SenderID, Content, AttachmentUrl, AttachmentName, AttachmentSize, RefType, RefCode)
              OUTPUT INSERTED.MessageID, INSERTED.CreatedAt
              VALUES (@r, @s, @c, @au, @an, @as, @rt, @rc)`);
    msg = ins.recordset[0];
    await new sql.Request(tx).input('r', sql.Int, rid).input('m', sql.Int, msg.MessageID)
      .query('UPDATE ChatRooms SET TinCuoiID=@m, TinCuoiLuc=SYSDATETIME() WHERE RoomID=@r');
    /* Người gửi hiển nhiên đã đọc tin của chính mình — đặt luôn để badge của họ không tự nhảy. */
    await new sql.Request(tx).input('r', sql.Int, rid).input('u', sql.Int, toi).input('m', sql.Int, msg.MessageID)
      .query('UPDATE ChatMembers SET LastReadMessageID=@m WHERE RoomID=@r AND UserID=@u AND ISNULL(LastReadMessageID,0) < @m');
    await tx.commit();
  } catch (e) { await tx.rollback().catch(() => {}); throw e; }

  const nguoiGui = req.session.user.hoTen || req.session.user.username || 'Nhân viên';
  const phong = (await pool.request().input('r', sql.Int, rid)
    .query('SELECT RoomName, RoomType FROM ChatRooms WHERE RoomID=@r')).recordset[0];
  const goi = {
    roomId: rid, id: msg.MessageID, nguoiGui: toi, tenNguoiGui: nguoiGui,
    noiDung: noiDung || null, file: fileUrl || null, tenFile: b.tenFile || null,
    coFile: Number(b.coFile) || 0, refType, refCode, luc: gioMayChu(msg.CreatedAt)
  };

  const tv = await thanhVienCuaPhong(pool, rid);
  const { khongOnline } = phatChoPhong(tv, toi, 'tin-moi', goi);

  /* Web Push cho người KHÔNG mở phần mềm. Dùng đúng hạ tầng đã có (utils/webpush.js) — lỗi push
     không bao giờ được làm hỏng việc gửi tin, nên .catch nuốt lỗi. */
  if (khongOnline.length) {
    const tieuDe = phong && phong.RoomType === 'GROUP' ? `${nguoiGui} · ${phong.RoomName || 'Nhóm'}` : nguoiGui;
    const than = noiDung ? tomTat(noiDung, 120) : (b.tenFile ? '📎 ' + b.tenFile : 'Đã gửi một tệp');
    push.guiPush(pool, khongOnline, {
      title: tieuDe, body: than, url: '/#chat/' + rid, tag: 'chat-' + rid
    }).catch(e => console.warn('[chat] push:', e.message));
  }
  res.json({ success: true, data: goi });
});

/* ================================================================================================
   v10.28 — HAI MỨC GỠ TIN, đừng gộp làm một (Nguyen 26/11: "thêm chức năng xóa, thu hồi tin nhắn"):

     ↩️ THU HỒI  (`DELETE /messages/:id`)      — giữ dòng, đặt `DaXoa=1`. Mọi người thấy ô xám
        "Tin nhắn đã thu hồi". Dùng khi gửi nhầm người / nhầm nội dung: ai đang đọc cũng biết là có
        một tin vừa bị rút, không ai thắc mắc "sao đang nói dở lại mất đoạn".
     🗑 XOÁ HẲN  (`DELETE /messages/:id/han`) — XOÁ DÒNG, kèm dọn file đính kèm trên đĩa nếu không
        còn tin nào dùng nữa. Không để lại dấu vết. Dùng khi lỡ gửi ảnh/thông tin không nên lưu.

   ⚠️ Xoá hẳn KHÔNG phá số "chưa đọc": `LastReadMessageID` chỉ là một con số để so lớn/nhỏ, dòng mất
   đi thì phép so vẫn đúng. Nhưng PHẢI tính lại `TinCuoiID` của phòng, nếu không danh sách phòng sẽ
   còn trỏ tới một tin không tồn tại.
   🔴 Route `/messages/:id/han` khai TRƯỚC `/messages/:id` — luật route literal trước `:param` (v5.59).
   ================================================================================================ */
router.delete('/messages/:id/han', requireAuth, async (req, res) => {
  const pool = await getPool();
  const mid = Number(req.params.id), toi = toiLa(req);
  const m = (await pool.request().input('m', sql.Int, mid)
    .query('SELECT MessageID, RoomID, SenderID, AttachmentUrl FROM ChatMessages WHERE MessageID=@m')).recordset[0];
  if (!m) return res.status(404).json({ success: false, message: 'Không thấy tin nhắn.' });
  if (Number(m.SenderID) !== toi) return res.status(403).json({ success: false, message: 'Chỉ xoá được tin của chính mình.' });

  const tv = await thanhVienCuaPhong(pool, m.RoomID);
  await pool.request().input('m', sql.Int, mid).query('DELETE FROM ChatMessages WHERE MessageID=@m');

  /* Tin cuối của phòng có thể vừa bị xoá -> tính lại, nếu không danh sách phòng trỏ vào khoảng không. */
  await pool.request().input('r', sql.Int, m.RoomID).query(`
    UPDATE ChatRooms
       SET TinCuoiID  = (SELECT MAX(MessageID) FROM ChatMessages WHERE RoomID=@r),
           TinCuoiLuc = (SELECT MAX(CreatedAt)  FROM ChatMessages WHERE RoomID=@r)
     WHERE RoomID=@r`);

  /* Dọn file: chỉ xoá khi KHÔNG còn tin nào trỏ tới (cùng một ảnh có thể đã được chuyển tiếp). */
  if (m.AttachmentUrl) {
    try {
      const conDung = await pool.request().input('url', sql.NVarChar(400), m.AttachmentUrl)
        .query('SELECT TOP 1 1 AS Co FROM ChatMessages WHERE AttachmentUrl=@url');
      if (!conDung.recordset.length) {
        const ten = String(m.AttachmentUrl).split('/').pop();
        if (/^[A-Za-z0-9._-]+$/.test(ten)) await fs.promises.unlink(path.join(THU_MUC, ten)).catch(() => {});
      }
    } catch (e) { console.warn('[chat] don file:', e.message); }
  }

  bus.guiToi(tv, 'tin-xoa-han', { roomId: m.RoomID, id: mid });
  res.json({ success: true });
});

/* DELETE /api/chat/messages/:id — thu hồi tin của CHÍNH MÌNH (đánh dấu, không xoá dòng). */
router.delete('/messages/:id', requireAuth, async (req, res) => {
  const pool = await getPool();
  const mid = Number(req.params.id), toi = toiLa(req);
  const m = (await pool.request().input('m', sql.Int, mid)
    .query('SELECT MessageID, RoomID, SenderID FROM ChatMessages WHERE MessageID=@m')).recordset[0];
  if (!m) return res.status(404).json({ success: false, message: 'Không thấy tin nhắn.' });
  if (Number(m.SenderID) !== toi) return res.status(403).json({ success: false, message: 'Chỉ thu hồi được tin của chính mình.' });
  await pool.request().input('m', sql.Int, mid).query('UPDATE ChatMessages SET DaXoa=1 WHERE MessageID=@m');
  const tv = await thanhVienCuaPhong(pool, m.RoomID);
  bus.guiToi(tv, 'tin-thu-hoi', { roomId: m.RoomID, id: mid });
  res.json({ success: true });
});

/* POST /api/chat/rooms/:id/read { messageId } — đánh dấu đã xem tới tin này. */
router.post('/rooms/:id/read', requireAuth, async (req, res) => {
  const pool = await getPool();
  const rid = Number(req.params.id), toi = toiLa(req);
  if (!await laThanhVien(pool, rid, toi)) return res.status(403).json({ success: false, message: 'Bạn không ở trong phòng này.' });
  const mid = Number(req.body && req.body.messageId) || 0;
  await pool.request().input('r', sql.Int, rid).input('u', sql.Int, toi).input('m', sql.Int, mid).query(`
    UPDATE ChatMembers
       SET LastReadMessageID = CASE WHEN @m > 0 THEN @m
                                    ELSE (SELECT ISNULL(MAX(MessageID),0) FROM ChatMessages WHERE RoomID=@r) END
     WHERE RoomID=@r AND UserID=@u
       AND ISNULL(LastReadMessageID,0) < CASE WHEN @m > 0 THEN @m
                                    ELSE (SELECT ISNULL(MAX(MessageID),0) FROM ChatMessages WHERE RoomID=@r) END`);
  /* Báo cho người khác biết tôi đã đọc tới đâu (dấu ✓✓).
     🔴 v10.31 — phát lại **mốc THẬT trong CSDL**, không phát lại con số client gửi lên: client có
     thể gửi 0 (nghĩa là "đọc hết"), lúc đó câu UPDATE ở trên tự lấy MAX — phát con số 0 đi thì bên
     kia tính ra "chưa ai xem" và dấu ✓✓ không bao giờ hiện. */
  const moc = (await pool.request().input('r', sql.Int, rid).input('u', sql.Int, toi)
    .query('SELECT ISNULL(LastReadMessageID, 0) AS M FROM ChatMembers WHERE RoomID=@r AND UserID=@u'))
    .recordset[0];
  const tv = await thanhVienCuaPhong(pool, rid);
  bus.guiToi(tv.filter(u => u !== toi), 'da-xem', {
    roomId: rid, userId: toi, messageId: (moc && moc.M) || 0
  });
  res.json({ success: true });
});

/* POST /api/chat/rooms/:id/typing — "đang gõ…". KHÔNG chạm CSDL: tín hiệu sống vài giây rồi thôi. */
router.post('/rooms/:id/typing', requireAuth, async (req, res) => {
  const pool = await getPool();
  const rid = Number(req.params.id), toi = toiLa(req);
  if (!await laThanhVien(pool, rid, toi)) return res.status(403).json({ success: false, message: 'Bạn không ở trong phòng này.' });
  const tv = await thanhVienCuaPhong(pool, rid);
  bus.guiToi(tv.filter(u => u !== toi), 'dang-go', {
    roomId: rid, userId: toi, ten: req.session.user.hoTen || req.session.user.username
  });
  res.json({ success: true });
});

/* ================================ FILE ĐÍNH KÈM ================================ */
/* POST /api/chat/upload — nhận MỘT file, trả về đường dẫn để gắn vào tin nhắn.
   Tên file trên đĩa do máy chủ sinh (ngẫu nhiên) — KHÔNG dùng tên người gửi đặt, tránh ../ và
   tránh hai người ghi đè file của nhau. Tên gốc lưu riêng ở cột AttachmentName để hiển thị. */
router.post('/upload', requireAuth, upload.single('file'), async (req, res) => {
  if (!batChat()) return res.status(403).json({ success: false, message: 'Chat đang tắt.' });
  if (!req.file) return res.status(400).json({ success: false, message: 'Chưa chọn tệp.' });
  const tenGoc = String(req.file.originalname || 'tep');
  const duoi = (path.extname(tenGoc) || '').toLowerCase();
  if (!DUOI_CHO_PHEP.has(duoi)) {
    return res.status(400).json({
      success: false,
      message: 'Không nhận loại tệp này (' + (duoi || 'không rõ') + '). Cho phép: ' + [...DUOI_CHO_PHEP].join(' ')
    });
  }
  const ten = Date.now().toString(36) + '-' + crypto.randomBytes(8).toString('hex') + duoi;
  await fs.promises.writeFile(path.join(THU_MUC, ten), req.file.buffer);
  res.json({
    success: true,
    data: { url: '/api/chat/file/' + ten, tenFile: tenGoc.slice(0, 200), coFile: req.file.size }
  });
});

/* GET /api/chat/file/:ten — 🔴 CỬA DUY NHẤT xem file chat. Phải đăng nhập, VÀ phải ở trong một
   phòng có tin nhắn chứa đúng file này. Không bao giờ phục vụ bằng express.static. */
router.get('/file/:ten', requireAuth, async (req, res) => {
  const ten = String(req.params.ten || '');
  /* Chỉ chữ-số-._- : chặn '..' và dấu '/' nên không thoát ra khỏi thư mục được. */
  if (!/^[A-Za-z0-9._-]+$/.test(ten) || ten.includes('..')) {
    return res.status(400).json({ success: false, message: 'Tên tệp không hợp lệ.' });
  }
  const url = '/api/chat/file/' + ten;
  const pool = await getPool();
  const ok = await pool.request().input('u', sql.Int, toiLa(req)).input('url', sql.NVarChar(400), url).query(`
    SELECT TOP 1 1 AS Co
      FROM ChatMessages m
      JOIN ChatMembers tv ON tv.RoomID = m.RoomID AND tv.UserID = @u
     WHERE m.AttachmentUrl = @url AND m.DaXoa = 0`);
  if (!ok.recordset.length) return res.status(403).json({ success: false, message: 'Bạn không có quyền xem tệp này.' });

  const duong = path.join(THU_MUC, ten);
  if (!fs.existsSync(duong)) return res.status(404).json({ success: false, message: 'Tệp không còn trên máy chủ.' });
  const duoi = (path.extname(ten) || '').toLowerCase();
  res.setHeader('Content-Type', KIEU_THEO_DUOI[duoi] || 'application/octet-stream');
  /* Nội dung không bao giờ đổi (tên sinh ngẫu nhiên) nhưng là tài liệu RIÊNG TƯ -> `private`:
     trình duyệt của người xem được nhớ đệm, proxy chung thì không. */
  res.setHeader('Cache-Control', 'private, max-age=604800');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  fs.createReadStream(duong).pipe(res);
});

/* ================================ DÒNG THỜI GIAN THỰC ================================ */
/* GET /api/chat/stream — kết nối SSE. Trình duyệt tự nối lại khi rớt mạng. */
router.get('/stream', requireAuth, async (req, res) => {
  if (!batChat()) return res.status(403).json({ success: false, message: 'Chat đang tắt.' });
  const toi = toiLa(req);
  /* Bỏ timeout mặc định của Node (2 phút) — kết nối này cố tình mở lâu. */
  if (req.socket && req.socket.setTimeout) req.socket.setTimeout(0);
  /* 🔴 v10.28 — ĐÃ GỠ `res.flushHeaders()` Ở ĐÂY. Đây là lỗi làm chết toàn bộ phần thời gian thực
     của v10.25–10.27 (triệu chứng: *"đang trong cuộc nói chuyện không cập nhật tin mới, phải quay
     ra mới báo"*).
     `flushHeaders()` ĐẨY HEADER ĐI NGAY với status 200 và các header MẶC ĐỊNH — tức là
     `Content-Type: text/html`, KHÔNG phải `text/event-stream`. Ngay sau đó `bus.themKetNoi()` gọi
     `res.writeHead(200, {Content-Type:'text/event-stream', ...})` thì header đã gửi rồi ⇒ Node ném
     ERR_HTTP_HEADERS_SENT ⇒ route chết ⇒ trình duyệt thấy kiểu nội dung sai, `EventSource` báo lỗi
     và nối lại vô ích mỗi 4 giây. Không có sự kiện nào tới nơi.
     ⇒ Để `themKetNoi()` tự `writeHead` rồi tự `write` 2KB đệm — nó đẩy header đi đúng lúc, đúng kiểu.
     ⛔ ĐỪNG thêm lại `flushHeaders()` ở trước dòng này. */

  const khiDoiOnline = (uid, online) => {
    /* Báo cho MỌI người đang mở chat. Danh bạ ít người (một công ty), phát rộng là đủ và đơn giản;
       lọc theo "ai có phòng chung với ai" sẽ phải truy vấn CSDL mỗi lần ai đó mở/đóng tab. */
    bus.guiToi(bus.danhSachOnline().filter(u => u !== uid), 'doi-online', { userId: uid, online });
  };
  bus.themKetNoi(toi, res, khiDoiOnline);
  /* Gửi ngay trạng thái ban đầu để giao diện không phải đoán. */
  bus.guiToi([toi], 'san-sang', { userId: toi, online: bus.danhSachOnline() });
});

/* GET /api/chat/trangthai — CHẨN ĐOÁN. Mở thẳng trên trình duyệt là thấy ngay chat đang sống hay
   chết, và Web Push đã cấu hình chưa — khỏi phải mò `pm2 logs`. */
router.get('/trangthai', requireAuth, async (req, res) => {
  const pool = await getPool();
  let soThietBiCuaToi = 0;
  try {
    soThietBiCuaToi = (await pool.request().input('u', sql.Int, toiLa(req))
      .query('SELECT COUNT(*) AS n FROM PushSubscription WHERE UserID=@u')).recordset[0].n;
  } catch (e) { soThietBiCuaToi = -1; }   // -1 = chưa có bảng PushSubscription
  res.json({
    success: true,
    bat: batChat(),
    ...bus.thongKe(),
    online: bus.danhSachOnline(),
    push: {
      sanSang: push.dangBat(),
      /* sanSang=false nghĩa là MỘT trong hai: chưa `npm install web-push`, hoặc chưa khai
         VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY trong .env (chạy node utils/taoVapidKeys.js). */
      thietBiDaDangKyCuaToi: soThietBiCuaToi,
      /* 0 = máy này (và mọi máy của bạn) CHƯA bấm "🔔 Bật trên máy này" ở khung thông báo 🔔.
         Chưa đăng ký thì dù push có cấu hình đúng cũng không có chỗ nào để gửi tới. */
      ghiChu: 'Muốn nhận thông báo: push.sanSang phải = true VÀ thietBiDaDangKyCuaToi > 0.'
    }
  });
});

/* Dùng cho bộ tự kiểm — không phải route. */
router.__kiemThu = { khoaCap, tomTat, DUOI_CHO_PHEP, GIOI_HAN_FILE, DAI_TOI_DA, SO_TIN_MOI_LAN, batChat };

module.exports = router;
