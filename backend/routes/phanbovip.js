/* ==================================================================================================
   routes/phanbovip.js — PHÂN BỔ KHÁCH VIP / THÂN THIẾT THEO MỐC DOANH THU NHÀ PHÂN PHỐI   (v11.34, 23/12/2026)
   Tab "Phân bổ khách VIP / thân thiết" trong Thẻ kho hàng hoá. Mount: /api/phanbovip.

   · Cấu hình (mốc tiền tự điền, cách chia, khách áp dụng) = một JSON trong CauHinh (Khoa PHAN_BO_KHACH_VIP) —
     không bảng mới (§0.2). Phép chia ở utils/phanBoKhachVip.js (hàm thuần, bộ kiểm chạy thật).
   · 🔴 v11.35 (Nguyen 23/12: *"doanh thu tính mốc là doanh thu trên phiếu bán hàng đã CK 33% trước thuế, không
     phải sau 17%"*). Phiếu bán hàng có HAI lớp chiết khấu: từng dòng trừ CK shop (CK_SHOP mặc định 33%:
     GiaBan = GiaBanLe − 33%) ⇒ TongTienHang; rồi chân phiếu trừ CK NPP (CK_NPP mặc định 17%) ⇒ TienTruocVAT.
     Doanh thu TÍNH MỐC = SUM(TongTienHang): đã CK 33%, TRƯỚC CK NPP 17%, trước VAT. Hàng trả lại cùng lớp
     (PhieuNhapLai.TongTienHang). KHÁC Dashboard kinh doanh (Dashboard đọc TienTruocVAT = sau cả 17%) — cố ý,
     theo quy chế. Trả kèm TienCKNPP + TienTruocVAT để đối chiếu, không đem tính.
   · v11.49 (Nguyen 24/12: *"thêm điều kiện doanh số trừ các phiếu bán hàng là hàng sale đi. các phiếu không có ck 17%"* →
     *"cột CK NPP nếu = 0 thì loại"*): phiếu có PhanTramCKNPP = 0 (hoặc NULL) là HÀNG SALE ⇒ không tính (số phiếu, doanh thu,
     DT trước VAT, hàng trả lại của phiếu đó). SQL chỉ ĐẾM TÁCH phần sale (SoPhieuSale / DtSale / TraLaiSale); luật bỏ hay
     không nằm MỘT chỗ ở utils/phanBoKhachVip.tinhBang (cấu hình boPhieuSale, mặc định bật). Thiếu cột ⇒ tính cả + cảnh báo.
   · Quyền: phân hệ KHOHANG (view / edit) + chức năng KHOHANG/phanbovip (migration_v938; thiếu dòng = cho phép).
   ================================================================================================== */
'use strict';
const express = require('express');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const PB = require('../utils/phanBoKhachVip');

const router = express.Router();
const XEM = [requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'phanbovip', 'view')];
const SUA = [requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'phanbovip')];

const so = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const laNgay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
function loi(res, e) { console.error('[phanbovip]', e); res.status(500).json({ success: false, message: e && e.message ? e.message : 'Lỗi máy chủ.' }); }

async function coBang(pool, ten) {
  try { const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.${ten}','U') AS o`)).recordset[0] || {}; return r.o != null; }
  catch (e) { return false; }
}
/* v11.49: dò cột PhanTramCKNPP (có từ migration_v668 / v676) — máy chủ cũ thiếu thì không nhận ra phiếu sale, báo rõ. */
async function coCot(pool, bang, cot) {
  try { const r = (await pool.request().query(`SELECT COL_LENGTH('dbo.${bang}', '${cot}') AS c`)).recordset[0] || {}; return r.c != null; }
  catch (e) { return false; }
}
async function docCauHinh(pool) {
  if (!(await coBang(pool, 'CauHinh'))) return PB.chuanHoaCauHinh(null);
  const r = (await pool.request().input('k', sql.NVarChar(80), PB.KHOA_CAU_HINH)
    .query('SELECT TOP 1 GiaTri FROM CauHinh WHERE Khoa = @k')).recordset[0];
  let o = null;
  try { o = r && r.GiaTri ? JSON.parse(r.GiaTri) : null; } catch (e) { o = null; }
  return PB.chuanHoaCauHinh(o);
}
async function luuCauHinh(pool, cfg) {
  if (!(await coBang(pool, 'CauHinh'))) throw new Error('Máy chủ chưa có bảng CauHinh — chạy database\\migration_v938.sql rồi pm2 restart qlnoibo.');
  await pool.request().input('k', sql.NVarChar(80), PB.KHOA_CAU_HINH).input('v', sql.NVarChar(sql.MAX), JSON.stringify(cfg))
    .query(`IF EXISTS (SELECT 1 FROM CauHinh WHERE Khoa = @k) UPDATE CauHinh SET GiaTri = @v, UpdatedAt = SYSDATETIME() WHERE Khoa = @k;
            ELSE INSERT INTO CauHinh (Khoa, GiaTri) VALUES (@k, @v);`);
}

/* 1. Cấu hình */
router.get('/cauhinh', XEM, async (req, res) => {
  try { res.json({ success: true, data: await docCauHinh(await getPool()) }); } catch (e) { loi(res, e); }
});
/* Lưu TỪNG PHẦN: body có `muc`/`thuTu`/… thì thay phần đó, có `khach` thì thay danh sách khách — hai hộp thoại
   khác nhau (Mốc & cách chia / Khách áp dụng) không ghi đè lên nhau. */
router.put('/cauhinh', SUA, async (req, res) => {
  try {
    const pool = await getPool();
    const cu = await docCauHinh(pool);
    const b = req.body || {};
    const moi = PB.chuanHoaCauHinh(Object.assign({}, cu, b));
    if (!moi.muc.length) return res.status(400).json({ success: false, message: 'Phải có ít nhất một mốc tiền > 0.' });
    await luuCauHinh(pool, moi);
    res.json({ success: true, data: moi });
  } catch (e) { loi(res, e); }
});

/* 2. Danh sách khách để chọn áp dụng — cả KhachHang lẫn tên đã có trên phiếu bán hàng (khách lẻ chưa vào danh mục). */
router.get('/khach', XEM, async (req, res) => {
  try {
    const pool = await getPool();
    const dm = (await pool.request().query('SELECT KhachHangID, LTRIM(RTRIM(TenKhachHang)) AS Ten FROM KhachHang WHERE NULLIF(LTRIM(RTRIM(TenKhachHang)), \'\') IS NOT NULL ORDER BY TenKhachHang')).recordset;
    const ban = (await pool.request().query(`SELECT LTRIM(RTRIM(TenKhach)) AS Ten, COUNT(*) AS SoPhieu, SUM(TongTienHang) AS DoanhThu
      FROM PhieuBanHang WHERE TrangThai <> N'Đã hủy' GROUP BY LTRIM(RTRIM(TenKhach))`)).recordset;
    const theoTen = new Map(ban.map(r => [String(r.Ten || '').toLowerCase(), r]));
    const daCo = new Set();
    const ds = [];
    dm.forEach(k => { const t = String(k.Ten).toLowerCase(); if (daCo.has(t)) return; daCo.add(t); const b = theoTen.get(t); ds.push({ id: k.KhachHangID, ten: k.Ten, soPhieu: b ? so(b.SoPhieu) : 0, doanhThu: b ? Math.round(so(b.DoanhThu)) : 0 }); });
    ban.forEach(r => { const t = String(r.Ten || '').toLowerCase(); if (!t || daCo.has(t)) return; daCo.add(t); ds.push({ id: null, ten: r.Ten, soPhieu: so(r.SoPhieu), doanhThu: Math.round(so(r.DoanhThu)) }); });
    res.json({ success: true, data: ds });
  } catch (e) { loi(res, e); }
});

/* 3. Thử phép chia (không CSDL) — hộp "Mốc & cách chia" gọi khi gõ để xem ví dụ ngay. */
router.post('/thu', XEM, (req, res) => {
  const b = req.body || {};
  const cfg = PB.chuanHoaCauHinh({ muc: b.muc, thuTu: b.thuTu });
  const ds = (Array.isArray(b.doanhThu) ? b.doanhThu : [b.doanhThu]).map(so);
  res.json({ success: true, data: { muc: cfg.muc, thuTu: cfg.thuTu, ketQua: ds.map(dt => Object.assign({ doanhThu: Math.round(dt) }, PB.phanBo(dt, cfg))) } });
});

/* 4. Bảng phân bổ trong kỳ.
   v11.52 (Nguyen 24/12: "zalo bán hàng thêm nút gửi doanh số bán hàng lấy ở dữ liệu bảng phân bổ khách vip. chụp ảnh gửi cho khách"):
   phần TÍNH tách ra tinhBangKy() để /bang (cả bảng) và /doanhso/:khachId (MỘT khách, nút 📊 Doanh số ở Zalo bán hàng) đi CÙNG MỘT
   đường (§0.2 — không câu SQL / phép tính thứ hai). themKhach = khách cần tính dù không nằm trong danh sách áp dụng (đánh dấu
   ngoaiDanhSach để màn hình biết). cfgSan = cấu hình đã đọc (khỏi đọc hai lần). */
async function tinhBangKy(pool, tu, den, themKhach, cfgSan) {
  const cfg = cfgSan || await docCauHinh(pool);
  const khach = cfg.khach.slice();
  const daCo = new Set(khach.map(k => k.ten.toLowerCase()));
  (themKhach || []).forEach(k => {
    const t = String((k && k.ten) || '').trim();
    if (t && !daCo.has(t.toLowerCase())) { daCo.add(t.toLowerCase()); khach.push({ id: k.id, ten: t, ngoaiDanhSach: true }); }
  });
  if (!khach.length) return Object.assign({ tuNgay: tu, denNgay: den, canhBao: 'Chưa chọn khách (nhà phân phối) nào được áp dụng chương trình — bấm "Khách áp dụng".' }, PB.tinhBang([], cfg));
  /* Cùng cách gom khách / lọc phiếu huỷ / lọc ngày với Dashboard (routes/dashboard.js CTE ban/tra), nhưng CỘT khác:
     mốc tính trên TongTienHang (đã CK 33%, trước CK NPP 17%), Dashboard tính TienTruocVAT (sau cả 17%). */
  /* v11.49: đếm TÁCH phần thuộc phiếu không có CK NPP (hàng sale) — bỏ hay không do tinhBang quyết theo cấu hình. */
  const coSaleBan = await coCot(pool, 'PhieuBanHang', 'PhanTramCKNPP');
  const colSaleBan = coSaleBan
    ? ", SUM(CASE WHEN ISNULL(PhanTramCKNPP, 0) <= 0 THEN 1 ELSE 0 END) AS SoPhieuSale, SUM(CASE WHEN ISNULL(PhanTramCKNPP, 0) <= 0 THEN TongTienHang ELSE 0 END) AS DtSale"
    : ', 0 AS SoPhieuSale, 0 AS DtSale';
  const ban = (await pool.request().input('tu', sql.Date, tu).input('den', sql.Date, den).query(`
    SELECT LTRIM(RTRIM(TenKhach)) AS Ten, COUNT(*) AS SoPhieu, SUM(TongTienHang) AS DoanhThu, SUM(TienCKNPP) AS TienCK, SUM(TienTruocVAT) AS TruocVAT${colSaleBan}
    FROM PhieuBanHang WHERE TrangThai <> N'Đã hủy' AND NgayBan >= @tu AND NgayBan <= @den
    GROUP BY LTRIM(RTRIM(TenKhach))`)).recordset;
  let tra = [];
  if (cfg.truTraLai && await coBang(pool, 'PhieuNhapLai')) {
    const coSaleTra = await coCot(pool, 'PhieuNhapLai', 'PhanTramCKNPP');
    const colSaleTra = coSaleTra
      ? ', SUM(CASE WHEN ISNULL(PhanTramCKNPP, 0) <= 0 THEN ISNULL(TongTienHang, 0) ELSE 0 END) AS TraLaiSale'
      : ', 0 AS TraLaiSale';
    tra = (await pool.request().input('tu', sql.Date, tu).input('den', sql.Date, den).query(`
      SELECT LTRIM(RTRIM(TenKhach)) AS Ten, SUM(ISNULL(TongTienHang, 0)) AS TraLai${colSaleTra}
      FROM PhieuNhapLai WHERE TrangThai <> N'Đã hủy' AND NgayNhap >= @tu AND NgayNhap <= @den
      GROUP BY LTRIM(RTRIM(TenKhach))`)).recordset;
  }
  const mBan = new Map(ban.map(r => [String(r.Ten || '').toLowerCase(), r]));
  const mTra = new Map(tra.map(r => [String(r.Ten || '').toLowerCase(), r]));
  const rows = khach.map(k => {
    const b = mBan.get(k.ten.toLowerCase()), t = mTra.get(k.ten.toLowerCase());
    return { id: k.id, ten: k.ten, soPhieu: b ? so(b.SoPhieu) : 0, doanhThu: b ? so(b.DoanhThu) : 0,
      tienCK: b ? so(b.TienCK) : 0, truocVAT: b ? so(b.TruocVAT) : 0, traLai: t ? so(t.TraLai) : 0,
      soPhieuSale: b ? so(b.SoPhieuSale) : 0, dtSale: b ? so(b.DtSale) : 0, traLaiSale: t ? so(t.TraLaiSale) : 0, ngoaiDanhSach: !!k.ngoaiDanhSach };
  });
  const kq = PB.tinhBang(rows, cfg);
  kq.dong.sort((a, b) => b.dtTinh - a.dtTinh);
  const canhBao = cfg.boPhieuSale && !coSaleBan ? 'Máy chủ chưa có cột PhieuBanHang.PhanTramCKNPP nên không nhận ra phiếu hàng sale — đang tính CẢ phiếu không có CK NPP.' : undefined;
  return Object.assign({ tuNgay: tu, denNgay: den, canhBao }, kq);
}
router.get('/bang', XEM, async (req, res) => {
  try {
    const pool = await getPool();
    const nay = new Date(); const iso = (d) => d.toISOString().slice(0, 10);
    const tu = laNgay(req.query.tuNgay) ? req.query.tuNgay : nay.getFullYear() + '-01-01';
    const den = laNgay(req.query.denNgay) ? req.query.denNgay : iso(nay);
    res.json({ success: true, data: await tinhBangKy(pool, tu, den) });
  } catch (e) { loi(res, e); }
});

/* 5. v11.52 — MỘT khách cho nút 📊 Doanh số ở Zalo bán hàng: dòng của khách đó trong ĐÚNG bảng trên (cùng tinhBangKy: cùng mốc,
   trừ trả lại, bỏ phiếu sale). Quyền = người dùng được Zalo bán hàng (KHOHANG/zalo) — chỉ thấy số của khách đang chat, không thấy
   cả bảng. Kỳ: ?kyTu=YYYY-MM&kyDen=YYYY-MM (màn Zalo gửi THÁNG, máy chủ đổi ra ngày bằng PB.thangSangNgay), thiếu thì lấy kỳ đã
   lưu trong cấu hình, chưa lưu thì đầu năm → tháng này. Khách KHÔNG nằm trong danh sách áp dụng vẫn tính được (trongDanhSach =
   false — màn hình không in phần chia mốc). Tên dùng để gom phiếu = tên trong cấu hình nếu khách có trong danh sách (có thể là tên
   trên phiếu), không thì tên trong danh mục KhachHang. */
const ZALO_XEM = [requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'zalo')];
router.get('/doanhso/:khachId', ZALO_XEM, async (req, res) => {
  try {
    const pool = await getPool();
    const id = Math.floor(so(req.params.khachId));
    if (!(id > 0)) return res.status(400).json({ success: false, message: 'Thiếu mã khách hàng.' });
    const kh = (await pool.request().input('id', sql.Int, id).query('SELECT KhachHangID, LTRIM(RTRIM(TenKhachHang)) AS Ten FROM KhachHang WHERE KhachHangID = @id')).recordset[0];
    if (!kh || !kh.Ten) return res.status(404).json({ success: false, message: 'Không thấy khách hàng #' + id + ' trong danh mục.' });
    const cfg = await docCauHinh(pool);
    const ky = PB.thangSangNgay(req.query.kyTu || cfg.kyTu, req.query.kyDen || cfg.kyDen);
    if (ky.kyTu > ky.kyDen) return res.status(400).json({ success: false, message: 'Tháng bắt đầu sau tháng kết thúc.' });
    const trongCfg = cfg.khach.find(k => k.id === kh.KhachHangID) || cfg.khach.find(k => k.ten.toLowerCase() === kh.Ten.toLowerCase()) || null;
    const tenTinh = trongCfg ? trongCfg.ten : kh.Ten;
    const kq = await tinhBangKy(pool, ky.tuNgay, ky.denNgay, trongCfg ? [] : [{ id: kh.KhachHangID, ten: kh.Ten }], cfg);
    const dong = kq.dong.find(d => String(d.ten || '').toLowerCase() === tenTinh.toLowerCase()) || null;
    res.json({ success: true, data: { khach: { id: kh.KhachHangID, ten: tenTinh }, kyTu: ky.kyTu, kyDen: ky.kyDen, tuNgay: kq.tuNgay, denNgay: kq.denNgay,
      cfg: { muc: kq.cfg.muc, thuTu: kq.cfg.thuTu, chietKhau: kq.cfg.chietKhau, truTraLai: kq.cfg.truTraLai, boPhieuSale: kq.cfg.boPhieuSale },
      trongDanhSach: !!trongCfg, dong, canhBao: kq.canhBao } });
  } catch (e) { loi(res, e); }
});

module.exports = router;
