/* ================================================================================================
   routes/kiemvai.js  (v11.48)  —  KIỂM VẢI BẰNG CAMERA: /api/kiemvai

   Quyền: module KHOVAI (view/edit/delete) + chức năng KHOVAI/kiemvai (migration_v940). Gắn requireAuth theo TỪNG route.
   Camera soi vải = CameraPCCC.MucDich = 'kiemvai' (dùng chung bảng, dùng chung pcccQuetMang/pcccAnhCamera với PCCC).
   Ảnh: backend\kiemvai_anh (không công khai) — chỉ qua /loi/:id/anh và /cameras/:id/snapshot có đăng nhập.
   ================================================================================================ */
'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const GS = require('../utils/kiemVaiGiamSat');
const cauHinh = require('../utils/kiemVaiCauHinh');
const PT = require('../utils/kiemVaiPhanTich');
const quet = require('../utils/pcccQuetMang');
const anhCam = require('../utils/pcccAnhCamera');

const router = express.Router();
const XEM = [requireAuth, requirePermission('KHOVAI', 'view'), requireChucNang('KHOVAI', 'kiemvai')];
const SUA = [requireAuth, requirePermission('KHOVAI', 'edit'), requireChucNang('KHOVAI', 'kiemvai')];
const XOA = [requireAuth, requirePermission('KHOVAI', 'delete'), requireChucNang('KHOVAI', 'kiemvai')];
const loi = (res, e, ma) => res.status(ma || 400).json({ success: false, message: (e && e.message) ? e.message : String(e) });
const uid = (req) => Number((req.session.user && (req.session.user.userId || req.session.user.UserID)) || 0) || null;
const COT_CAM = 'Id, TenCamera, RtspUrl, KhuVuc, TrangThai, IgnoreZones, NguongTinCay, CreatedAt, UpdatedAt';

/* Vùng loại trừ: mảng hộp [x1,y1,x2,y2] tỷ lệ 0..1 (cùng khuôn PCCC). */
function chuanZones(v) {
  let a = v;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { a = []; } }
  if (!Array.isArray(a)) return [];
  return a.filter(b => Array.isArray(b) && b.length === 4 && b.every(n => Number.isFinite(Number(n)) && Number(n) >= 0 && Number(n) <= 1))
    .map(b => b.map(Number)).filter(b => b[0] < b[2] && b[1] < b[3]).slice(0, 20);
}

/* ---------------------------------------------------------------- trạng thái + cây vải ---------- */
router.get('/trangthai', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    const coBang = await GS.coBang(pool);
    res.json({ success: true, data: Object.assign({ coBang, message: coBang ? null : GS.CHUA_MIGRATION }, GS.trangThai()) });
  } catch (e) { loi(res, e); }
});

router.get('/cay/tim', ...XEM, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 60);
    const pool = await getPool();
    const rq = pool.request();
    let dk = '';
    if (q) { rq.input('q', sql.NVarChar, '%' + q + '%'); dk = 'WHERE MaCay LIKE @q OR MaVai LIKE @q OR TenLoaiVai LIKE @q OR TenMau LIKE @q'; }
    const rows = (await rq.query(`SELECT TOP 30 CayID, MaCay, MaVai, TenLoaiVai, TenMau, KGNhap, KGCon, CONVERT(varchar(10), NgayNhap, 120) AS NgayNhap
      FROM vw_TonCayVai ${dk} ORDER BY NgayNhap DESC, CayID DESC`)).recordset;
    res.json({ success: true, data: rows });
  } catch (e) { loi(res, e); }
});

/* ---------------------------------------------------------------- phiên kiểm -------------------- */
router.post('/phien/batdau', ...SUA, express.json(), async (req, res) => {
  try {
    const b = req.body || {};
    const p = await GS.batDau({ cayId: parseInt(b.cayId, 10) || null, maCay: b.maCay, tenVai: b.tenVai, cameraIds: b.cameraIds,
      tocDoMetPhut: b.tocDoMetPhut, nguoiTao: uid(req), ghiChu: b.ghiChu });
    res.json({ success: true, data: p });
  } catch (e) { loi(res, e); }
});
router.post('/phien/dung', ...SUA, async (req, res) => {
  try { res.json({ success: true, data: await GS.dung() }); } catch (e) { loi(res, e); }
});
router.post('/phien/hoclai', ...SUA, (req, res) => { GS.hocLaiNen(); res.json({ success: true }); });
router.get('/phien', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await GS.coBang(pool))) return res.json({ success: true, data: [] });
    const rows = (await pool.request().query(`SELECT TOP 100 p.Id, p.CayID, p.MaCay, p.TenVai, p.CameraIds, p.TocDoMetPhut, p.SoKhung, p.SoLoi, p.GhiChu,
        CONVERT(varchar(19), p.BatDau, 120) AS BatDau, CONVERT(varchar(19), p.KetThuc, 120) AS KetThuc, u.HoTen AS NguoiTao,
        (SELECT COUNT(*) FROM VaiLoi v WHERE v.PhienId = p.Id AND v.DaXacNhan = 1 AND v.LaLoiThat = 1) AS SoLoiThat
      FROM PhienKiemVai p LEFT JOIN Users u ON u.UserID = p.NguoiTao ORDER BY p.Id DESC`)).recordset;
    res.json({ success: true, data: rows });
  } catch (e) { loi(res, e); }
});

/* ---------------------------------------------------------------- camera soi vải ---------------- */
router.get('/cameras', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await GS.coBang(pool))) return res.json({ success: true, data: { coBang: false, rows: [], message: GS.CHUA_MIGRATION } });
    const rows = (await pool.request().query(`SELECT ${COT_CAM} FROM CameraPCCC WHERE MucDich = 'kiemvai' ORDER BY KhuVuc, TenCamera`)).recordset
      .map(r => ({ ...r, RtspUrl: quet.cheMatKhau(r.RtspUrl), IgnoreZones: chuanZones(r.IgnoreZones),
        coSnapshot: fs.existsSync(path.join(GS.THU_MUC_ANH, `snap_${r.Id}.jpg`)) }));
    res.json({ success: true, data: { coBang: true, rows } });
  } catch (e) { loi(res, e); }
});
router.get('/hang', ...XEM, (req, res) => res.json({ success: true, data: quet.dsHang() }));

/* Thêm hàng loạt từ đầu ghi — y hệt PCCC v10.90 (dựng link từng kênh, thử thật, chỉ lưu kênh có luồng), chỉ khác MucDich. */
router.post('/cameras/daughi', ...SUA, express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await GS.coBang(pool))) return res.status(503).json({ success: false, message: GS.CHUA_MIGRATION });
    const b = req.body || {};
    const soKenh = Math.min(Math.max(parseInt(b.soKenh, 10) || 0, 1), 64);
    const tenGoc = String(b.tenDauGhi || 'Máy kiểm').trim().slice(0, 60);
    const ds = [];
    for (let k = 1; k <= soKenh; k++) {
      ds.push({ kenh: k, ten: `${tenGoc} — Kênh ${k}`,
        rtsp: quet.mauRtsp({ hang: b.hang || 'hikvision', ip: b.ip, cong: b.cong, user: b.user, pass: b.pass, kenh: k, duongDanRieng: b.duongDanRieng, dungPhu: b.dungPhu !== false }) });
    }
    const kq = await quet.thuNhieuKenh(ds, 6000);
    if (b.chiThu) return res.json({ success: true, data: { thu: kq.map(x => ({ kenh: x.kenh, ten: x.ten, ok: x.ok, ma: x.ma, thongBao: x.thongBao, rtsp: quet.cheMatKhau(x.rtsp) })) } });
    let them = 0; const boQua = [];
    for (const x of kq.filter(x => x.ok || b.luuCaKenhHong)) {
      const trung = (await pool.request().input('u', sql.NVarChar(500), x.rtsp).query('SELECT TOP 1 Id, MucDich FROM CameraPCCC WHERE RtspUrl = @u')).recordset[0];
      if (trung) { boQua.push(`Kênh ${x.kenh}: đã có (camera #${trung.Id}${trung.MucDich === 'kiemvai' ? '' : ', đang là camera PCCC'})`); continue; }
      await pool.request()
        .input('ten', sql.NVarChar(100), x.ten.slice(0, 100)).input('rtsp', sql.NVarChar(500), x.rtsp)
        .input('kv', sql.NVarChar(100), String(b.khuVuc || '').trim().slice(0, 100) || null)
        .input('ng', sql.Float, (Number(b.nguongTinCay) >= 0.1 && Number(b.nguongTinCay) <= 0.99) ? Number(b.nguongTinCay) : 0.5)
        .query(`INSERT INTO CameraPCCC (TenCamera, RtspUrl, KhuVuc, TrangThai, IgnoreZones, NguongTinCay, MucDich)
                VALUES (@ten, @rtsp, @kv, 1, '[]', @ng, 'kiemvai')`);
      them++;
    }
    GS.lamTuoiCamera();
    res.json({ success: true, data: { them, boQua, hong: kq.filter(x => !x.ok).map(x => ({ kenh: x.kenh, thongBao: x.thongBao })) } });
  } catch (e) { loi(res, e); }
});

router.post('/cameras', ...SUA, express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await GS.coBang(pool))) return res.status(503).json({ success: false, message: GS.CHUA_MIGRATION });
    const b = req.body || {};
    const ten = String(b.tenCamera || '').trim().slice(0, 100), rtsp = String(b.rtspUrl || '').trim().slice(0, 500);
    if (!ten) throw new Error('Thiếu tên camera.');
    if (!/^rtsps?:\/\//i.test(rtsp)) throw new Error('Link RTSP phải bắt đầu bằng rtsp://');
    const ng = Number(b.nguongTinCay);
    const r = (await pool.request().input('ten', sql.NVarChar(100), ten).input('rtsp', sql.NVarChar(500), rtsp)
      .input('kv', sql.NVarChar(100), String(b.khuVuc || '').trim().slice(0, 100) || null).input('ng', sql.Float, (ng >= 0.1 && ng <= 0.99) ? ng : 0.5)
      .query(`INSERT INTO CameraPCCC (TenCamera, RtspUrl, KhuVuc, TrangThai, IgnoreZones, NguongTinCay, MucDich) OUTPUT INSERTED.Id VALUES (@ten, @rtsp, @kv, 1, '[]', @ng, 'kiemvai')`)).recordset[0];
    GS.lamTuoiCamera();
    res.json({ success: true, data: { id: r.Id } });
  } catch (e) { loi(res, e); }
});

router.put('/cameras/:id', ...SUA, express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const b = req.body || {};
    const cu = (await pool.request().input('id', sql.Int, id).query("SELECT Id, RtspUrl FROM CameraPCCC WHERE Id = @id AND MucDich = 'kiemvai'")).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Camera soi vải không tồn tại.' });
    const ten = String(b.tenCamera || '').trim().slice(0, 100);
    if (!ten) throw new Error('Thiếu tên camera.');
    const rtsp = b.rtspUrl && !/\*\*\*/.test(String(b.rtspUrl)) ? String(b.rtspUrl).trim().slice(0, 500) : cu.RtspUrl;   // "***" = giữ mật khẩu cũ
    if (!/^rtsps?:\/\//i.test(rtsp)) throw new Error('Link RTSP phải bắt đầu bằng rtsp://');
    const ng = Number(b.nguongTinCay);
    await pool.request().input('id', sql.Int, id).input('ten', sql.NVarChar(100), ten).input('rtsp', sql.NVarChar(500), rtsp)
      .input('kv', sql.NVarChar(100), String(b.khuVuc || '').trim().slice(0, 100) || null)
      .input('tt', sql.Bit, b.trangThai === undefined ? 1 : (b.trangThai ? 1 : 0))
      .input('z', sql.NVarChar(sql.MAX), JSON.stringify(chuanZones(b.ignoreZones))).input('ng', sql.Float, (ng >= 0.1 && ng <= 0.99) ? ng : 0.5)
      .query('UPDATE CameraPCCC SET TenCamera=@ten, RtspUrl=@rtsp, KhuVuc=@kv, TrangThai=@tt, IgnoreZones=@z, NguongTinCay=@ng, UpdatedAt=SYSDATETIME() WHERE Id=@id');
    GS.lamTuoiCamera();
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});
router.put('/cameras/:id/trangthai', ...SUA, express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).input('tt', sql.Bit, req.body && req.body.trangThai ? 1 : 0)
      .query("UPDATE CameraPCCC SET TrangThai=@tt, UpdatedAt=SYSDATETIME() WHERE Id=@id AND MucDich = 'kiemvai'");
    if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Camera soi vải không tồn tại.' });
    GS.lamTuoiCamera();
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});
router.delete('/cameras/:id', ...XOA, async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const n = (await pool.request().input('id', sql.Int, id).query('SELECT COUNT(*) AS n FROM VaiLoi WHERE CameraId = @id')).recordset[0].n;
    if (n > 0) return res.status(409).json({ success: false, message: `Camera đã có ${n} lỗi vải ghi nhận — không xoá được, chỉ Tắt.` });
    const r = await pool.request().input('id', sql.Int, id).query("DELETE FROM CameraPCCC WHERE Id = @id AND MucDich = 'kiemvai'");
    if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Camera soi vải không tồn tại.' });
    GS.lamTuoiCamera();
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});
/* Thử kết nối: RTSP (có luồng không) + ảnh HTTP/ISAPI (thứ bộ soi dùng). */
router.post('/cameras/:id/thu', ...SUA, async (req, res) => {
  try {
    const pool = await getPool();
    const cam = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query("SELECT Id, TenCamera, RtspUrl FROM CameraPCCC WHERE Id = @id AND MucDich = 'kiemvai'")).recordset[0];
    if (!cam) return res.status(404).json({ success: false, message: 'Camera soi vải không tồn tại.' });
    const [rtsp, anh] = await Promise.all([quet.thuRtsp(cam.RtspUrl, 6000), anhCam.layAnh(cam, { msHetGio: 6000 })]);
    if (anh.ok) { try { fs.writeFileSync(path.join(GS.THU_MUC_ANH, `snap_${cam.Id}.jpg`), anh.buf); } catch (e) { /* đĩa */ } }
    res.json({ success: true, data: { rtsp, anh: { ok: anh.ok, thongBao: anh.thongBao || null, kichThuoc: anh.ok ? anh.buf.length : 0 } } });
  } catch (e) { loi(res, e); }
});
router.get('/cameras/:id/snapshot', ...XEM, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const f = path.join(GS.THU_MUC_ANH, `snap_${id}.jpg`);
  if (!Number.isInteger(id) || !fs.existsSync(f)) return res.status(404).json({ success: false, message: 'Chưa có ảnh — bật phiên kiểm hoặc bấm Thử kết nối.' });
  res.set('Cache-Control', 'no-store');
  try { res.set('x-snapshot-age', String(Math.round((Date.now() - fs.statSync(f).mtimeMs) / 1000))); } catch (e) { /* bỏ qua */ }
  res.sendFile(f);
});

/* ---------------------------------------------------------------- lỗi vải ---------------------- */
const COT_LOI = `v.Id, v.PhienId, v.CayID, v.MaCay, v.CameraId, cam.TenCamera, v.LoaiLoi, v.DoTinCay, v.Nguon, v.MoTa, v.DuongDanAnh, v.Hop, v.PHash, v.ViTriMet,
  CONVERT(varchar(19), v.ThoiGian, 120) AS ThoiGian, v.AIKetLuan, v.DaXacNhan, v.LaLoiThat, v.LoaiXacNhan, v.NguoiXacNhan, u.HoTen AS TenNguoiXacNhan,
  CONVERT(varchar(19), v.ThoiGianXacNhan, 120) AS ThoiGianXacNhan, v.GhiChuXuLy, p.TenVai`;
const TU_LOI = 'FROM VaiLoi v LEFT JOIN CameraPCCC cam ON cam.Id = v.CameraId LEFT JOIN Users u ON u.UserID = v.NguoiXacNhan LEFT JOIN PhienKiemVai p ON p.Id = v.PhienId';

router.get('/loi', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await GS.coBang(pool))) return res.json({ success: true, data: [] });
    const q = req.query || {};
    const rq = pool.request();
    const dk = [];
    if (parseInt(q.phienId, 10)) { rq.input('ph', sql.Int, parseInt(q.phienId, 10)); dk.push('v.PhienId = @ph'); }
    if (parseInt(q.cayId, 10)) { rq.input('cay', sql.Int, parseInt(q.cayId, 10)); dk.push('v.CayID = @cay'); }
    if (q.maCay) { rq.input('ma', sql.NVarChar, '%' + String(q.maCay).trim() + '%'); dk.push('v.MaCay LIKE @ma'); }
    if (q.loai && PT.LOAI.includes(String(q.loai))) { rq.input('loai', sql.VarChar(20), String(q.loai)); dk.push('ISNULL(v.LoaiXacNhan, v.LoaiLoi) = @loai'); }
    if (q.xacNhan === 'chua') dk.push('v.DaXacNhan = 0');
    if (q.xacNhan === 'that') dk.push('v.DaXacNhan = 1 AND v.LaLoiThat = 1');
    if (q.xacNhan === 'gia') dk.push('v.DaXacNhan = 1 AND v.LaLoiThat = 0');
    if (q.tu && /^\d{4}-\d{2}-\d{2}$/.test(q.tu)) { rq.input('tu', sql.Date, q.tu); dk.push('v.ThoiGian >= @tu'); }
    if (q.den && /^\d{4}-\d{2}-\d{2}$/.test(q.den)) { rq.input('den', sql.Date, q.den); dk.push('v.ThoiGian < DATEADD(DAY, 1, @den)'); }
    if (q.q) { rq.input('q', sql.NVarChar, '%' + String(q.q).trim().slice(0, 60) + '%'); dk.push('(v.MaCay LIKE @q OR v.MoTa LIKE @q OR v.AIKetLuan LIKE @q OR cam.TenCamera LIKE @q OR p.TenVai LIKE @q OR v.GhiChuXuLy LIKE @q)'); }
    const rows = (await rq.query(`SELECT TOP 300 ${COT_LOI} ${TU_LOI} ${dk.length ? 'WHERE ' + dk.join(' AND ') : ''} ORDER BY v.Id DESC`)).recordset;
    res.json({ success: true, data: rows });
  } catch (e) { loi(res, e); }
});
router.get('/thongke', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await GS.coBang(pool))) return res.json({ success: true, data: { theoLoai: [], theoCay: [] } });
    const ngay = Math.min(365, Math.max(1, parseInt(req.query.ngay, 10) || 30));
    const rq = pool.request().input('n', sql.Int, ngay);
    const theoLoai = (await rq.query(`SELECT ISNULL(LoaiXacNhan, LoaiLoi) AS Loai, COUNT(*) AS SoLuong,
        SUM(CASE WHEN DaXacNhan = 1 AND LaLoiThat = 1 THEN 1 ELSE 0 END) AS LoiThat, SUM(CASE WHEN DaXacNhan = 1 AND LaLoiThat = 0 THEN 1 ELSE 0 END) AS BaoGia
      FROM VaiLoi WHERE ThoiGian >= DATEADD(DAY, -@n, SYSDATETIME()) GROUP BY ISNULL(LoaiXacNhan, LoaiLoi) ORDER BY SoLuong DESC`)).recordset;
    const theoCay = (await pool.request().input('n', sql.Int, ngay).query(`SELECT TOP 20 MaCay, COUNT(*) AS SoLuong, SUM(CASE WHEN DaXacNhan = 1 AND LaLoiThat = 1 THEN 1 ELSE 0 END) AS LoiThat
      FROM VaiLoi WHERE ThoiGian >= DATEADD(DAY, -@n, SYSDATETIME()) AND MaCay IS NOT NULL GROUP BY MaCay ORDER BY LoiThat DESC, SoLuong DESC`)).recordset;
    res.json({ success: true, data: { ngay, theoLoai, theoCay } });
  } catch (e) { loi(res, e); }
});
router.get('/loi/:id', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    const row = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query(`SELECT ${COT_LOI} ${TU_LOI} WHERE v.Id = @id`)).recordset[0];
    if (!row) return res.status(404).json({ success: false, message: 'Không có lỗi này.' });
    const tuongTu = await GS.timTuongTu(pool, row, 6);
    res.json({ success: true, data: { loi: row, tuongTu } });
  } catch (e) { loi(res, e); }
});
router.get('/loi/:id/anh', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    const row = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query('SELECT DuongDanAnh FROM VaiLoi WHERE Id = @id')).recordset[0];
    if (!row || !row.DuongDanAnh) return res.status(404).json({ success: false, message: 'Không có ảnh.' });
    const ten = path.basename(String(row.DuongDanAnh));
    const f = path.join(GS.THU_MUC_ANH, (req.query.goc ? 'goc_' : '') + ten);
    if (!fs.existsSync(f)) return res.status(404).json({ success: false, message: 'File ảnh không còn trên máy chủ.' });
    res.set('Cache-Control', 'private, max-age=3600');
    res.sendFile(f);
  } catch (e) { loi(res, e); }
});
router.put('/loi/:id/xacnhan', ...SUA, express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    const laThat = b.laLoiThat === true || b.laLoiThat === 1 || b.laLoiThat === '1';
    const loaiXN = laThat && PT.LOAI.includes(String(b.loai || '')) ? String(b.loai) : null;
    const r = await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).input('t', sql.Bit, laThat ? 1 : 0)
      .input('loai', sql.VarChar(20), loaiXN).input('gc', sql.NVarChar(500), String(b.ghiChu || '').trim().slice(0, 500) || null).input('u', sql.Int, uid(req))
      .query(`UPDATE VaiLoi SET DaXacNhan = 1, LaLoiThat = @t, LoaiXacNhan = CASE WHEN @t = 1 THEN ISNULL(@loai, LoaiLoi) ELSE NULL END,
              NguoiXacNhan = @u, ThoiGianXacNhan = SYSDATETIME(), GhiChuXuLy = @gc WHERE Id = @id`);
    if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không có lỗi này.' });
    res.json({ success: true });
  } catch (e) { loi(res, e); }
});
/* Hỏi AI về MỘT lỗi theo yêu cầu (bỏ qua giới hạn tần suất). */
router.post('/loi/:id/hoiai', ...SUA, async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const row = (await pool.request().input('id', sql.Int, id).query('SELECT Id, DuongDanAnh, LoaiLoi, Hop FROM VaiLoi WHERE Id = @id')).recordset[0];
    if (!row || !row.DuongDanAnh) return res.status(404).json({ success: false, message: 'Không có ảnh để hỏi AI.' });
    const ch = await cauHinh.doc(pool);
    let hop = null; try { hop = JSON.parse(row.Hop); } catch (e) { hop = null; }
    const dong = { ds: [{ loai: row.LoaiLoi, hop: hop || [0, 0, 0, 0] }] };
    const kq = await GS.hoiAIChoLoi(pool, [id], path.basename(String(row.DuongDanAnh)), ch, dong, true);
    res.json({ success: true, data: kq });
  } catch (e) { loi(res, e); }
});

/* ---------------------------------------------------------------- cấu hình + AI + bộ dữ liệu --- */
router.get('/cauhinh', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    const ch = await cauHinh.doc(pool);
    let ai = null;
    try { ai = await require('../utils/aiAudit/cauHinh').choManHinh(pool); } catch (e) { ai = null; }
    const m = String(ch.modelOnnx || '').trim();
    const duongModel = m ? (path.isAbsolute(m) ? m : path.join(__dirname, '..', '..', m)) : '';
    res.json({ success: true, data: { cauHinh: ch, ai: ai ? { nhaCungCap: ai.nhaCungCap, geminiModel: ai.geminiModel, openaiModel: ai.openaiModel, coGemini: ai.coGemini, coOpenai: ai.coOpenai } : null,
      modelOnnxCo: !!(duongModel && fs.existsSync(duongModel)), tenLoai: PT.TEN_LOAI } });
  } catch (e) { loi(res, e); }
});
router.put('/cauhinh', ...SUA, express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    const ch = await cauHinh.luu(pool, req.body || {});
    GS.lamTuoiCauHinh(ch);
    res.json({ success: true, data: ch });
  } catch (e) { loi(res, e); }
});
/* Thử AI với ảnh mới nhất của một camera (không ghi CSDL). */
router.post('/cauhinh/thuai', ...SUA, express.json(), async (req, res) => {
  try {
    const pool = await getPool();
    const camId = parseInt((req.body || {}).cameraId, 10);
    const f = path.join(GS.THU_MUC_ANH, `snap_${camId}.jpg`);
    if (!Number.isInteger(camId) || !fs.existsSync(f)) return res.status(400).json({ success: false, message: 'Chưa có ảnh của camera này — bấm Thử kết nối ở mục Camera trước.' });
    const ch = await cauHinh.doc(pool);
    const kq = await require('../utils/kiemVaiAI').hoiAI(pool, fs.readFileSync(f), { modelOverride: ch.ai.model });
    res.json({ success: true, data: kq });
  } catch (e) { loi(res, e); }
});
router.get('/xuat-bo-du-lieu', ...XEM, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await GS.coBang(pool))) return res.status(503).json({ success: false, message: GS.CHUA_MIGRATION });
    await GS.xuatBoDuLieu(pool, res);
  } catch (e) { if (!res.headersSent) loi(res, e); else { try { res.end(); } catch (e2) { /* bỏ qua */ } } }
});

module.exports = router;
