/* ==================================================================================================
   routes/marap.js — DANH MỤC MÃ RẬP (tab "Danh mục mã rập" của Quản lý sản xuất)   (v11.32, 23/12/2026)

   Nguyen: *"Quản lý sản xuất thêm chức năng: danh mục mã rập gồm các trường: Loại hàng (list từ danh mục
   loại hàng), Cột thẻ kho (list lấy từ danh mục thẻ kho), Mã rập, ảnh có thể kéo thả ảnh vào hoặc dán,
   tải ảnh lên. Chi tiết, ghi chú. Có chức năng lọc theo từng cột"*.

   · Bảng DanhMucMaRap + DanhMucMaRapAnh (migration_v937). Chưa chạy migration ⇒ MỌI route trả 503 nói rõ
     file phải chạy (§0.1-3) — không ném lỗi SQL mù ra giao diện.
   · Ảnh: nhận vào bộ nhớ (multer) → nén bằng utils/nenAnh.js (CÙNG phép nén với /api/upload, không chép)
     → ghi backend\marap_files\<MaRapID>_<thời điểm>_<ngẫu nhiên>.jpg|png + bản _nho 160px cho ô ảnh trong
     bảng. Thư mục này KHÔNG công khai (CLAUDE.md §7: ảnh nội bộ không đặt dưới uploads/) — xem qua
     GET /anh/:ten có đăng nhập + quyền xem chức năng. Tên file mang thời điểm ⇒ không bao giờ đổi nội dung
     ⇒ cache 7 ngày được.
   · Quyền: phân hệ QLSX (view/create/edit/delete) + chức năng QLSX/marap (thiếu dòng cấu hình = cho phép).
   · Lọc theo cột làm ở client trên danh sách đã tải (danh mục cỡ vài trăm dòng) — máy chủ chỉ trả đủ cột.
   ================================================================================================== */
'use strict';
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const { nenAnh } = require('../utils/nenAnh');
const { dichLoiGhiDia, laHetCho } = require('../utils/loiGhiDia');

const router = express.Router();
const THU_MUC_ANH = path.join(__dirname, '..', 'marap_files');
const GIOI_HAN_TAI_LEN = 30 * 1024 * 1024;   // như /api/upload: ảnh điện thoại 8–25 MB, nén xong còn vài trăm KB
const SO_ANH_MOI_LAN = 10;
const CANH_NHO = 160;
/* Tên file do CHÍNH route này sinh: <id>_<ms>_<8 hex>[_nho].jpg|png — GET /anh/:ten chỉ nhận đúng dạng này,
   nên không có chuyện ../ hay đọc file khác trong thư mục. */
const TEN_HOP_LE = /^[0-9]+_[0-9]+_[0-9a-f]{8}(_nho)?\.(jpg|png)$/;

const XEM = [requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'marap', 'view')];
const THEM = [requireAuth, requirePermission('QLSX', 'create'), requireChucNang('QLSX', 'marap')];
const SUA = [requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'marap')];
const XOA = [requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'marap')];

const so = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const chuoi = (v, max) => { const s = String(v == null ? '' : v).trim(); return max ? s.slice(0, max) : s; };
const idHoacNull = (v) => { const n = parseInt(v, 10); return n > 0 ? n : null; };
function tenNho(ten) { const i = ten.lastIndexOf('.'); return ten.slice(0, i) + '_nho' + ten.slice(i); }
function duongDanAnh(a) {
  return { AnhID: a.AnhID, TenGoc: a.TenGoc || null, ThuTu: so(a.ThuTu),
    url: '/api/marap/anh/' + encodeURIComponent(a.TenFile), urlNho: '/api/marap/anh/' + encodeURIComponent(tenNho(a.TenFile)) };
}
function goFile(ten) {
  [ten, tenNho(ten)].forEach(t => { try { fs.unlinkSync(path.join(THU_MUC_ANH, t)); } catch (e) { /* file đã mất thì thôi */ } });
}
function loi(res, e) {
  if (e && e.number === 547) return res.status(400).json({ success: false, message: 'Loại hàng / Thẻ kho đã chọn không còn trong danh mục. Chọn lại.' });
  if (e && (e.number === 2627 || e.number === 2601)) return res.status(409).json({ success: false, message: 'Mã rập này đã có trong danh mục.' });
  console.error('[marap]', e);
  res.status(500).json({ success: false, message: e && e.message ? e.message : 'Lỗi máy chủ.' });
}

/* ---------- Cổng gác migration: thiếu bảng ⇒ 503 + nói rõ file phải chạy. Đã thấy bảng một lần thì không hỏi lại. ---------- */
let daCoBang = false;
async function coBang(pool, ten) {
  try { const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.${ten}','U') AS o`)).recordset[0] || {}; return r.o != null; }
  catch (e) { return false; }
}
async function canBang(req, res, next) {
  try {
    const pool = await getPool();
    if (!daCoBang) {
      daCoBang = (await coBang(pool, 'DanhMucMaRap')) && (await coBang(pool, 'DanhMucMaRapAnh'));
      if (!daCoBang) {
        return res.status(503).json({ success: false, chuaMigration: 'v937',
          message: 'Chưa có bảng Danh mục mã rập — chạy database\\migration_v937.sql (sqlcmd -S server -d QLNoiBo -i "database\\migration_v937.sql") rồi pm2 restart qlnoibo.' });
      }
    }
    req.pool = pool; next();
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
}
router.use(requireAuth, canBang);

/* 1. Hai danh mục cho ô chọn — quyền QLSX là đủ (kỹ thuật thường không có quyền phân hệ Danh mục). */
router.get('/danhmuc', XEM, async (req, res) => {
  try {
    const nhom = (await req.pool.request().query('SELECT NhomSanPhamID, TenNhom FROM DanhMucNhomSanPham ORDER BY TenNhom')).recordset;
    const theKho = (await req.pool.request().query('SELECT TheKhoDanhMucID, TenTheKho FROM TheKhoDanhMuc ORDER BY TenTheKho')).recordset;
    res.json({ success: true, data: { nhom, theKho } });
  } catch (e) { loi(res, e); }
});

const SQL_DS = `
  SELECT r.MaRapID, r.MaRap, r.NhomSanPhamID, n.TenNhom, r.TheKhoDanhMucID, t.TenTheKho, r.ChiTiet, r.GhiChu,
         CONVERT(varchar(19), r.CreatedAt, 120) AS CreatedAt, CONVERT(varchar(19), r.UpdatedAt, 120) AS UpdatedAt
  FROM DanhMucMaRap r
  LEFT JOIN DanhMucNhomSanPham n ON n.NhomSanPhamID = r.NhomSanPhamID
  LEFT JOIN TheKhoDanhMuc t ON t.TheKhoDanhMucID = r.TheKhoDanhMucID`;
const SQL_ANH = 'SELECT AnhID, MaRapID, TenFile, TenGoc, ThuTu FROM DanhMucMaRapAnh';

/* 2. Danh sách — kèm ảnh (gom theo mã rập ở JS, không STRING_AGG rồi tách chuỗi). */
router.get('/', XEM, async (req, res) => {
  try {
    const rows = (await req.pool.request().query(SQL_DS + ' ORDER BY r.MaRap')).recordset;
    const anh = (await req.pool.request().query(SQL_ANH + ' ORDER BY MaRapID, ThuTu, AnhID')).recordset;
    const theo = new Map();
    anh.forEach(a => { if (!theo.has(a.MaRapID)) theo.set(a.MaRapID, []); theo.get(a.MaRapID).push(duongDanAnh(a)); });
    rows.forEach(r => { r.anh = theo.get(r.MaRapID) || []; });
    res.json({ success: true, data: rows });
  } catch (e) { loi(res, e); }
});

router.get('/:id(\\d+)', XEM, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const r = (await req.pool.request().input('id', sql.Int, id).query(SQL_DS + ' WHERE r.MaRapID = @id')).recordset[0];
    if (!r) return res.status(404).json({ success: false, message: 'Không thấy mã rập.' });
    r.anh = (await req.pool.request().input('id', sql.Int, id).query(SQL_ANH + ' WHERE MaRapID = @id ORDER BY ThuTu, AnhID')).recordset.map(duongDanAnh);
    res.json({ success: true, data: r });
  } catch (e) { loi(res, e); }
});

function docBody(b) {
  return {
    maRap: chuoi(b.maRap, 50),
    nhomId: idHoacNull(b.nhomSanPhamId),
    theKhoId: idHoacNull(b.theKhoDanhMucId),
    chiTiet: chuoi(b.chiTiet) || null,
    ghiChu: chuoi(b.ghiChu, 500) || null
  };
}
async function trungMa(pool, maRap, boQuaId) {
  const r = (await pool.request().input('m', sql.NVarChar(50), maRap).input('id', sql.Int, boQuaId || 0)
    .query('SELECT MaRapID FROM DanhMucMaRap WHERE MaRap = @m AND MaRapID <> @id')).recordset[0];
  return !!r;
}

/* 3. Thêm */
router.post('/', THEM, async (req, res) => {
  try {
    const v = docBody(req.body || {});
    if (!v.maRap) return res.status(400).json({ success: false, message: 'Phải nhập Mã rập.' });
    if (await trungMa(req.pool, v.maRap)) return res.status(409).json({ success: false, message: `Mã rập "${v.maRap}" đã có trong danh mục.` });
    const kq = await req.pool.request()
      .input('m', sql.NVarChar(50), v.maRap).input('n', sql.Int, v.nhomId).input('t', sql.Int, v.theKhoId)
      .input('ct', sql.NVarChar(sql.MAX), v.chiTiet).input('gc', sql.NVarChar(500), v.ghiChu)
      .input('u', sql.Int, req.session.user.userId)
      .query(`INSERT INTO DanhMucMaRap (MaRap, NhomSanPhamID, TheKhoDanhMucID, ChiTiet, GhiChu, NguoiTaoID)
              OUTPUT INSERTED.MaRapID VALUES (@m, @n, @t, @ct, @gc, @u)`);
    res.json({ success: true, data: { MaRapID: kq.recordset[0].MaRapID } });
  } catch (e) { loi(res, e); }
});

/* 4. Sửa */
router.put('/:id(\\d+)', SUA, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const v = docBody(req.body || {});
    if (!v.maRap) return res.status(400).json({ success: false, message: 'Phải nhập Mã rập.' });
    if (await trungMa(req.pool, v.maRap, id)) return res.status(409).json({ success: false, message: `Mã rập "${v.maRap}" đã có ở dòng khác.` });
    const kq = await req.pool.request().input('id', sql.Int, id)
      .input('m', sql.NVarChar(50), v.maRap).input('n', sql.Int, v.nhomId).input('t', sql.Int, v.theKhoId)
      .input('ct', sql.NVarChar(sql.MAX), v.chiTiet).input('gc', sql.NVarChar(500), v.ghiChu)
      .query(`UPDATE DanhMucMaRap SET MaRap=@m, NhomSanPhamID=@n, TheKhoDanhMucID=@t, ChiTiet=@ct, GhiChu=@gc, UpdatedAt=SYSDATETIME()
              WHERE MaRapID=@id`);
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không thấy mã rập.' });
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});

/* 5. Xoá — xoá dòng (ảnh theo CASCADE) rồi mới gỡ file: lỡ gỡ file xong mà xoá dòng lỗi thì còn tệ hơn. */
router.delete('/:id(\\d+)', XOA, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const anh = (await req.pool.request().input('id', sql.Int, id).query('SELECT TenFile FROM DanhMucMaRapAnh WHERE MaRapID = @id')).recordset;
    const kq = await req.pool.request().input('id', sql.Int, id).query('DELETE FROM DanhMucMaRap WHERE MaRapID = @id');
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không thấy mã rập.' });
    anh.forEach(a => goFile(a.TenFile));
    res.json({ success: true, data: { daXoaAnh: anh.length } });
  } catch (e) { loi(res, e); }
});

/* ---------- ẢNH ---------- */
const nhan = multer({ storage: multer.memoryStorage(), limits: { fileSize: GIOI_HAN_TAI_LEN, files: SO_ANH_MOI_LAN } });
function nhanAnh(req, res, next) {
  nhan.array('anh', SO_ANH_MOI_LAN)(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ success: false, message: `Ảnh quá lớn (giới hạn ${Math.round(GIOI_HAN_TAI_LEN / 1024 / 1024)} MB một ảnh).` });
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') return res.status(400).json({ success: false, message: `Mỗi lần tối đa ${SO_ANH_MOI_LAN} ảnh.` });
    res.status(400).json({ success: false, message: 'Lỗi khi nhận ảnh: ' + err.message });
  });
}

/* 6. Tải ảnh lên (nhiều ảnh một lần, field "anh"). Ảnh hỏng/không đọc được thì BỎ QUA ảnh đó và báo, không hỏng cả lô. */
router.post('/:id(\\d+)/anh', SUA, nhanAnh, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const files = (req.files || []).filter(f => f && f.buffer && /^image\//i.test(f.mimetype || ''));
  if (!files.length) return res.status(400).json({ success: false, message: 'Không nhận được ảnh nào (chỉ nhận file ảnh).' });
  try {
    const co = (await req.pool.request().input('id', sql.Int, id).query('SELECT MaRapID FROM DanhMucMaRap WHERE MaRapID=@id')).recordset[0];
    if (!co) return res.status(404).json({ success: false, message: 'Không thấy mã rập.' });
    fs.mkdirSync(THU_MUC_ANH, { recursive: true });
    let thuTu = so((await req.pool.request().input('id', sql.Int, id).query('SELECT ISNULL(MAX(ThuTu),0) AS t FROM DanhMucMaRapAnh WHERE MaRapID=@id')).recordset[0].t);
    const them = [], boQua = [];
    for (const f of files) {
      let to, nho;
      try { to = await nenAnh(f.buffer); nho = await nenAnh(f.buffer, { canh: CANH_NHO }); }
      catch (e) { boQua.push(f.originalname || 'ảnh'); continue; }   // sharp không đọc được: định dạng lạ / ảnh hỏng
      const ten = `${id}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${to.ext}`;
      fs.writeFileSync(path.join(THU_MUC_ANH, ten), to.buf);
      fs.writeFileSync(path.join(THU_MUC_ANH, tenNho(ten)), nho.buf);
      thuTu += 1;
      const kq = await req.pool.request().input('id', sql.Int, id).input('f', sql.NVarChar(200), ten)
        .input('g', sql.NVarChar(255), chuoi(f.originalname, 255) || null).input('tt', sql.Int, thuTu)
        .query('INSERT INTO DanhMucMaRapAnh (MaRapID, TenFile, TenGoc, ThuTu) OUTPUT INSERTED.AnhID VALUES (@id, @f, @g, @tt)');
      them.push(duongDanAnh({ AnhID: kq.recordset[0].AnhID, TenFile: ten, TenGoc: f.originalname, ThuTu: thuTu }));
    }
    res.json({ success: true, data: them, canhBao: boQua.length ? `Bỏ qua ${boQua.length} ảnh không đọc được: ${boQua.join(', ')}` : '' });
  } catch (e) {
    if (laHetCho(e)) return res.status(507).json({ success: false, message: dichLoiGhiDia(e, 'Không lưu được ảnh') });
    loi(res, e);
  }
});

/* 7. Xoá một ảnh */
router.delete('/:id(\\d+)/anh/:anhId(\\d+)', SUA, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10), anhId = parseInt(req.params.anhId, 10);
    const a = (await req.pool.request().input('id', sql.Int, id).input('a', sql.Int, anhId)
      .query('SELECT TenFile FROM DanhMucMaRapAnh WHERE AnhID=@a AND MaRapID=@id')).recordset[0];
    if (!a) return res.status(404).json({ success: false, message: 'Không thấy ảnh.' });
    await req.pool.request().input('a', sql.Int, anhId).query('DELETE FROM DanhMucMaRapAnh WHERE AnhID=@a');
    goFile(a.TenFile);
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});

/* 8. Xem ảnh — thư mục KHÔNG công khai, đi qua đây mới có đăng nhập + quyền. Tên file phải đúng dạng mình sinh. */
router.get('/anh/:ten', XEM, (req, res) => {
  const ten = path.basename(String(req.params.ten || ''));
  if (!TEN_HOP_LE.test(ten)) return res.status(400).json({ success: false, message: 'Tên ảnh không hợp lệ.' });
  const fp = path.join(THU_MUC_ANH, ten);
  if (!fs.existsSync(fp)) return res.status(404).json({ success: false, message: 'Không còn ảnh này trên máy chủ.' });
  res.sendFile(fp, { maxAge: '7d' });
});

module.exports = router;
module.exports.TEN_HOP_LE = TEN_HOP_LE;   // để bộ kiểm chạy thật, không phải đoán bằng grep
module.exports.tenNho = tenNho;
