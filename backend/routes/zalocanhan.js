/* ================================================================================================
   routes/zalocanhan.js — v10.44. API cho màn "Zalo bán hàng" (KHOHANG/zalo).
   v10.44: /hoithoai trả thêm TenZalo / LaBanBe / PhanLoai / NhanAnh (migration_v917) · PUT /hoithoai/:tid/nhananh ·
   PUT /hoithoai/:tid/phanloai · POST /dongbo-ten (tên như điện thoại) · /tin và /tep: tên người gửi theo biệt danh.

   ⚠️ Đường dẫn là /api/zalocanhan — KHÔNG phải /api/zalo: /api/zalo đã là webhook Zalo OA (v9.30,
   routes/zalo.js, không qua requireAuth). Hai thứ khác hẳn nhau: OA là tài khoản doanh nghiệp chính
   thức; đây là Zalo CÁ NHÂN của từng nhân viên.

   Mọi route: requireAuth + quyền KHOHANG + chức năng 'zalo'. Mọi thứ đều theo req.session.user.userId —
   không ai đọc được hội thoại của người khác, kể cả Admin (Admin chỉ xem được trang chẩn đoán đếm số).

   Hai lối ra ngoài phải cẩn thận:
     · GET /anh?u=…  : ảnh/file khách gửi nằm trên CDN của Zalo. Trình duyệt không nên gọi thẳng (lộ
                       cookie? không — nhưng CORS/referer làm ảnh không hiện). Proxy ở đây CHỈ cho host
                       của Zalo (*.zdn.vn, *.zalo.me) — không phải là proxy mở ra Internet.
     · GET /file/:ten: tệp MÌNH gửi, lưu ở backend\zalo_files\<userId>\ (KHÔNG phải /uploads công khai).
   ================================================================================================ */
'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const Zc = require('../utils/zaloCaNhan');

const router = express.Router();
const BAO_VE = [requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'zalo')];
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
const DUOI_CHO_PHEP = /\.(jpe?g|png|webp|gif|pdf|xlsx|xls|docx|doc|zip)$/i;

const uidCua = (req) => Number(req.session.user.userId);
const loi = (res, e, ma) => res.status(ma || 400).json({ success: false, message: (e && e.message) ? e.message : String(e) });

/* ============================== KẾT NỐI ============================== */
router.get('/trangthai', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.trangThaiDayDu(uidCua(req)) }); }
  catch (e) { loi(res, e); }
});

router.post('/qr', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.batDauQR(uidCua(req)) }); }
  catch (e) { loi(res, e); }
});
router.get('/qr', BAO_VE, (req, res) => {
  try { res.json({ success: true, data: { qr: Zc.trangThaiQR(uidCua(req)), trangThai: Zc.trangThai(uidCua(req)) } }); }
  catch (e) { loi(res, e); }
});
router.post('/qr/huy', BAO_VE, (req, res) => {
  try { Zc.huyQR(uidCua(req)); res.json({ success: true }); }
  catch (e) { loi(res, e); }
});
router.post('/noilai', BAO_VE, async (req, res) => {
  try {
    const ok = await Zc.khoiPhucMot(uidCua(req));
    res.json({ success: true, data: { daNoi: ok, trangThai: await Zc.trangThaiDayDu(uidCua(req)) } });
  } catch (e) { loi(res, e); }
});
router.post('/ngat', BAO_VE, async (req, res) => {
  try { await Zc.ngat(uidCua(req)); res.json({ success: true }); }
  catch (e) { loi(res, e); }
});

/* ============================== HỘI THOẠI ============================== */
/* v10.40 (Nguyen 30/11: "không gửi chốt đặt hàng với ảnh pbh vào nhóm được"): NHÓM cũng gắn được khách.
   v10.36 cố ý lọc `AND t.LaNhom = 0` ở JOIN KhachHangZalo vì "đơn là của một khách" — nhưng ngoài đời
   mỗi khách sỉ thường có MỘT nhóm Zalo riêng (sale + người của khách), chốt đơn và phiếu đều gửi vào
   đó. Nhóm gắn với đúng một khách ⇒ KhachHangZalo.ZaloUID giữ mã nhóm như mã người, không đổi bảng. */
/* v10.44 (migration_v917): + TenZalo (tên Zalo gốc khi TenHienThi là biệt danh), LaBanBe / PhanLoai (tab Ưu tiên /
   Khác như điện thoại), NhanAnh (nhóm tắt nhận ảnh). Chưa chạy v917 thì các cột này trả NULL/1 — màn vẫn chạy. */

/* ================= KHÁCH CỦA MỘT HỘI THOẠI — MỘT LUẬT, VIẾT MỘT LẦN (v10.67) =================
   Nguyen 5/12/2026: *"nhóm mà 1 user đã gắn khách thì các user khác vào nhóm đó cũng thấy đã gắn
   và dùng được chức năng bán hàng, công nợ với khách đó."*

   Vì sao gắn không tự lan: `KhachHangZalo` khoá theo `ZaloUID = ThreadID` và KHÔNG có cột UserID —
   gắn ĐÃ là toàn cục. Nhưng CÙNG MỘT NHÓM THẬT nằm dưới 2–3 ThreadID khác nhau (mỗi tài khoản Zalo
   một mã), nên "toàn cục theo ThreadID" chẳng giúp được ai. Vậy phải nhận ra hai ThreadID là MỘT
   nhóm thật — điều kiện đó là `DK_CUNG_NHOM` dưới đây, và CHỈ Ở ĐÂY.

   🔴 v10.66 mới suy ở DANH SÁCH hội thoại; `/congno` và `dungFileCongNo` vẫn tra thẳng ZaloUID ⇒
   user B thấy tên khách trên danh sách nhưng bấm Công nợ ra TRỐNG và gửi file thì báo "chưa gắn
   khách hàng nào" — đúng cái Nguyen báo. Ba chỗ hỏi cùng một câu bằng ba câu SQL khác nhau thì sớm
   muộn cũng lệch (CLAUDE.md §0.1). Nay cả ba đi qua `DK_CUNG_NHOM` + `khachCuaThread`.

   Vẫn CHỈ SUY LÚC ĐỌC, KHÔNG ghi CSDL: sai thì sửa một dòng mã, không phải đi dọn dữ liệu thật. */
const DK_CUNG_NHOM = `t2.LaNhom = 1 AND t2.ThreadID <> t.ThreadID
        AND LTRIM(RTRIM(t2.TenHienThi)) = LTRIM(RTRIM(t.TenHienThi))`;
/* Chỉ áp cho NHÓM: hai hội thoại 1-1 trùng tên là chuyện thường ngày, gắn nhầm khách là sai số tiền. */
const DK_NHOM_CO_TEN = `t.LaNhom = 1 AND LTRIM(RTRIM(ISNULL(t.TenHienThi, N''))) <> N''`;

/* Trả { KhachHangID, TenKhachHang, SuyRa, ThreadGoc } hoặc null.
   SuyRa = true ⇒ khách không gắn trực tiếp vào thread này mà lấy từ một thread CÙNG NHÓM THẬT. */
async function khachCuaThread(pool, tid, uid) {
  const thang = (await pool.request().input('tid', sql.VarChar, String(tid)).query(`
    SELECT TOP 1 kh.KhachHangID, kh.TenKhachHang
    FROM KhachHangZalo kz JOIN KhachHang kh ON kh.KhachHangID = kz.KhachHangID
    WHERE kz.ZaloUID = @tid`)).recordset[0];
  if (thang) return { KhachHangID: thang.KhachHangID, TenKhachHang: thang.TenKhachHang, SuyRa: false, ThreadGoc: String(tid) };
  /* Chưa gắn trực tiếp: tìm thread cùng nhóm thật đã có người gắn. Lái từ KhachHangZalo (bảng nhỏ,
     chỉ các thread ĐÃ gắn) để không quét chéo cả UserZaloThreads. */
  const suy = (await pool.request().input('tid', sql.VarChar, String(tid)).input('u', sql.Int, uid > 0 ? uid : null).query(`
    SELECT TOP 1 kh.KhachHangID, kh.TenKhachHang, t2.ThreadID AS ThreadGoc
    FROM KhachHangZalo kz
    JOIN KhachHang kh ON kh.KhachHangID = kz.KhachHangID
    JOIN UserZaloThreads t2 ON t2.ThreadID = kz.ZaloUID
    JOIN UserZaloThreads t ON t.ThreadID = @tid AND (@u IS NULL OR t.UserID = @u)
    WHERE ${DK_NHOM_CO_TEN} AND ${DK_CUNG_NHOM}
    ORDER BY kh.KhachHangID`)).recordset[0];
  return suy ? { KhachHangID: suy.KhachHangID, TenKhachHang: suy.TenKhachHang, SuyRa: true, ThreadGoc: String(suy.ThreadGoc) } : null;
}

router.get('/hoithoai', BAO_VE, async (req, res) => {
  try {
    const pool = await getPool();
    const coV917 = await Zc.coCotV917(pool);
    const coV919 = await Zc.coCotV919(pool);   // v10.45: tắt thông báo / ghim / nhãn Zalo / lưu trữ
    const q = String(req.query.q || '').trim();
    const rq = pool.request().input('u', sql.Int, uidCua(req));
    let dk = '';
    if (q) { rq.input('q', sql.NVarChar, '%' + q + '%'); dk = ' AND (t.TenHienThi LIKE @q OR kh.TenKhachHang LIKE @q' + (coV917 ? ' OR t.TenZalo LIKE @q' : '') + ')'; }
    const rs = (await rq.query(`
      SELECT TOP 300 t.ThreadID, t.LaNhom, t.TenHienThi, t.AnhDaiDien, t.TinCuoi, t.TinCuoiLuc, t.ChuaDoc,
             ${coV917 ? 't.TenZalo, t.LaBanBe, t.PhanLoai, t.NhanAnh' : 'CAST(NULL AS NVARCHAR(150)) AS TenZalo, CAST(NULL AS BIT) AS LaBanBe, CAST(NULL AS VARCHAR(10)) AS PhanLoai, CAST(1 AS BIT) AS NhanAnh'},
             ${coV919 ? 't.TatThongBao, t.TatTBDen, t.DaGhim, t.NhanZalo, t.LuuTru' : 'CAST(0 AS BIT) AS TatThongBao, CAST(NULL AS BIGINT) AS TatTBDen, CAST(0 AS BIT) AS DaGhim, CAST(NULL AS NVARCHAR(400)) AS NhanZalo, CAST(0 AS BIT) AS LuuTru'},
             kz.KhachHangID, kh.TenKhachHang, kh.SDT AS SDTKhach,
             /* v10.66 → v10.67: suy khách từ thread CÙNG NHÓM THẬT. Điều kiện nhận biết "cùng nhóm
                thật" nằm ở DK_CUNG_NHOM phía trên — y hệt câu mà khachCuaThread() dùng cho Công nợ
                và gửi file, nên danh sách không thể nói khác hai chỗ kia nữa. */
             kzs.KhachHangID AS KhachHangSuyRa, khs.TenKhachHang AS TenKhachSuyRa
      FROM UserZaloThreads t
      LEFT JOIN KhachHangZalo kz ON kz.ZaloUID = t.ThreadID
      LEFT JOIN KhachHang kh ON kh.KhachHangID = kz.KhachHangID
      OUTER APPLY (
        SELECT TOP 1 k2.KhachHangID
        FROM KhachHangZalo k2
        JOIN UserZaloThreads t2 ON t2.ThreadID = k2.ZaloUID
        WHERE kz.KhachHangID IS NULL AND ${DK_NHOM_CO_TEN} AND ${DK_CUNG_NHOM}
        ORDER BY k2.KhachHangID
      ) kzs
      LEFT JOIN KhachHang khs ON khs.KhachHangID = kzs.KhachHangID
      WHERE t.UserID = @u ${dk}
      ORDER BY ${coV919 ? 't.DaGhim DESC, ' : ''}t.TinCuoiLuc DESC`)).recordset;
    /* TatTBDen là BIGINT ⇒ driver trả CHUỖI (bẫy v9.46) — đổi về số ngay tại đây cho màn khỏi so chuỗi. */
    for (const r of rs) if (r.TatTBDen != null) r.TatTBDen = Number(r.TatTBDen);
    /* v10.66: nhóm chưa gắn mà suy ra được khách thì DÙNG LUÔN, kèm cờ `KhachSuyRa` để màn hình
       ghi "(theo nhóm cùng tên)" — người dùng vẫn gắn đè được như thường. */
    for (const r of rs) {
      if (!r.KhachHangID && r.KhachHangSuyRa) {
        r.KhachHangID = r.KhachHangSuyRa;
        r.TenKhachHang = r.TenKhachSuyRa;
        r.KhachSuyRa = true;
      }
      delete r.KhachHangSuyRa; delete r.TenKhachSuyRa;
    }
    res.json({ success: true, data: rs, coV917, coV919 });
  } catch (e) { loi(res, e); }
});

/* Mở hội thoại mới với một người trong danh bạ Zalo (chưa từng nhắn qua đây). */
router.post('/hoithoai/moi', BAO_VE, async (req, res) => {
  try {
    const uid = uidCua(req);
    const zuid = String(req.body.zaloUid || '').trim();
    if (!/^\d{3,30}$/.test(zuid)) return res.status(400).json({ success: false, message: 'Thiếu mã Zalo của người cần nhắn.' });
    let ten = req.body.ten || null, anh = req.body.anh || null, tenZalo = req.body.tenZalo || null;
    if (!ten) { try { const h = await Zc.thongTinNguoi(uid, zuid); if (h) { ten = h.ten; tenZalo = tenZalo || h.tenZalo; anh = anh || h.anh; } } catch (e) { /* bỏ qua */ } }
    const pool = await getPool();
    const coV917 = await Zc.coCotV917(pool);
    await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, zuid).input('ten', sql.NVarChar, ten).input('anh', sql.NVarChar, anh).input('tz', sql.NVarChar, tenZalo)
      .query(`IF NOT EXISTS (SELECT 1 FROM UserZaloThreads WHERE UserID = @u AND ThreadID = @tid)
                INSERT INTO UserZaloThreads (UserID, ThreadID, LaNhom, TenHienThi, AnhDaiDien, TinCuoiLuc${coV917 ? ', TenZalo, LaBanBe' : ''}) VALUES (@u, @tid, 0, @ten, @anh, ${Date.now()}${coV917 ? ', @tz, 1' : ''})
              ELSE UPDATE UserZaloThreads SET TenHienThi = COALESCE(TenHienThi, @ten), AnhDaiDien = COALESCE(AnhDaiDien, @anh)${coV917 ? ', TenZalo = COALESCE(TenZalo, @tz)' : ''} WHERE UserID = @u AND ThreadID = @tid`);
    res.json({ success: true, data: { ThreadID: zuid, LaNhom: false, TenHienThi: ten, TenZalo: tenZalo, AnhDaiDien: anh, ChuaDoc: 0, LaBanBe: true, NhanAnh: true } });
  } catch (e) { loi(res, e); }
});

/* v10.44: hội thoại bật/tắt nhận ảnh (nhóm hay rải ảnh) · chuyển tay Ưu tiên/Khác · đồng bộ tên theo điện thoại. */
router.put('/hoithoai/:tid/nhananh', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.datNhanAnh(uidCua(req), String(req.params.tid), !!req.body.nhanAnh) }); }
  catch (e) { loi(res, e); }
});
router.put('/hoithoai/:tid/phanloai', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.datPhanLoai(uidCua(req), String(req.params.tid), req.body.phanLoai || null) }); }
  catch (e) { loi(res, e); }
});
router.post('/dongbo-ten', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.dongBoTen(uidCua(req)) }); }
  catch (e) { loi(res, e); }
});
/* v10.45: chỉ kéo TRẠNG THÁI nguyên bản (tắt thông báo / ghim / Phân loại / lưu trữ) — một chiều Zalo → QLNoiBo. */
router.post('/dongbo-trangthai', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.dongBoTrangThaiZalo(uidCua(req)) }); }
  catch (e) { loi(res, e); }
});

router.get('/hoithoai/:tid/tin', BAO_VE, async (req, res) => {
  try {
    const pool = await getPool();
    const coV915 = await Zc.coCotV915(pool);
    const truoc = Number(req.query.truoc) || 0;
    const soLuong = Math.min(Math.max(Number(req.query.soLuong) || 40, 1), 200);
    const rq = pool.request().input('u', sql.Int, uidCua(req)).input('tid', sql.VarChar, String(req.params.tid)).input('n', sql.Int, soLuong);
    let dk = '';
    if (truoc > 0) { rq.input('truoc', sql.BigInt, truoc); dk = ' AND ID < @truoc'; }
    /* v10.37: tin đã "xoá phía tôi" không hiện (DaXoa) — có cột thì lọc, chưa chạy v915 thì như cũ. */
    const rs = (await rq.query(`
      SELECT TOP (@n) ID, ThreadID, MsgID, TuToi, NguoiGuiUID, TenNguoiGui, LoaiTin, NoiDung, DinhKemUrl, DinhKemThumb, ThoiGianZalo, DaThuHoi
             ${coV915 ? ', CliMsgID, DaXoa' : ', CAST(NULL AS VARCHAR(40)) AS CliMsgID, CAST(0 AS BIT) AS DaXoa'}
      FROM UserZaloMessages WHERE UserID = @u AND ThreadID = @tid ${dk} ${coV915 ? 'AND DaXoa = 0' : ''}
      ORDER BY ID DESC`)).recordset.reverse();
    /* v10.44: tên người gửi trong nhóm cũng theo biệt danh (như điện thoại) — tra trong RAM, không đụng CSDL. */
    const uid = uidCua(req);
    for (const r of rs) r.TenNguoiGui = Zc.tenNguoiHienThi(uid, r.NguoiGuiUID, r.TenNguoiGui);
    res.json({ success: true, data: rs, conNua: rs.length === soLuong });
  } catch (e) { loi(res, e); }
});

/* v10.37: thu hồi (cả hai phía, chỉ tin mình) / xoá phía tôi. */
router.post('/tin/:id/thuhoi', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.thuHoi(uidCua(req), Number(req.params.id)) }); }
  catch (e) { loi(res, e); }
});
router.post('/tin/:id/xoa', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.xoaPhiaToi(uidCua(req), Number(req.params.id)) }); }
  catch (e) { loi(res, e); }
});
/* v10.37: đồng bộ lại từ máy chủ Zalo (tin gần đây + tên + danh bạ) — KHÔNG phải từ điện thoại. */
router.post('/dongbo', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.dongBoLai(uidCua(req)) }); }
  catch (e) { loi(res, e); }
});
/* v10.38: ĐỒNG BỘ TỪ ĐIỆN THOẠI (api.syncMessages, zca-js ≥ 2.4.0) — điện thoại phải mở Zalo và bấm
   xác nhận. Chạy nền; tiến độ qua SSE 'zalo-dong-bo' + GET để hỏi lại. */
router.post('/dongbo-dienthoai', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.dongBoTuDienThoai(uidCua(req), { soNgay: req.body.soNgay }) }); }
  catch (e) { loi(res, e); }
});
router.get('/dongbo-dienthoai', BAO_VE, (req, res) => {
  try { res.json({ success: true, data: Zc.trangThaiDongBo(uidCua(req)) }); }
  catch (e) { loi(res, e); }
});
/* v10.37: cho bong bóng Zalo ngoài màn hình — tổng chưa đọc + trạng thái, một lần gọi. */
router.get('/chuadoc', BAO_VE, async (req, res) => {
  try {
    const uid = uidCua(req);
    const [cd, tt] = await Promise.all([Zc.tongChuaDoc(uid), Zc.trangThaiDayDu(uid)]);
    res.json({ success: true, data: { tong: cd.tong, soHoiThoai: cd.soHoiThoai, trangThai: tt.trangThai, dangNoi: tt.dangNoi, tenZalo: tt.tenZalo } });
  } catch (e) { loi(res, e); }
});

router.post('/hoithoai/:tid/tin', BAO_VE, async (req, res) => {
  try {
    const nd = String(req.body.noiDung || '').trim();
    if (!nd) return res.status(400).json({ success: false, message: 'Tin nhắn trống.' });
    if (nd.length > 4000) return res.status(400).json({ success: false, message: 'Tin quá dài (tối đa 4000 ký tự).' });
    const tin = await Zc.guiTin(uidCua(req), String(req.params.tid), !!req.body.laNhom, nd, null);
    res.json({ success: true, data: tin });
  } catch (e) { loi(res, e); }
});

router.post('/hoithoai/:tid/tep', BAO_VE, upload.single('tep'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Chưa chọn tệp.' });
    const ten = req.file.originalname || 'tep';
    if (!DUOI_CHO_PHEP.test(ten)) return res.status(400).json({ success: false, message: 'Chỉ gửi được ảnh (jpg/png/webp/gif), PDF, Excel, Word, zip.' });
    const tin = await Zc.guiTin(uidCua(req), String(req.params.tid), !!req.body.laNhom, String(req.body.noiDung || ''),
      { buffer: req.file.buffer, filename: ten, mime: req.file.mimetype });
    res.json({ success: true, data: tin });
  } catch (e) { loi(res, e); }
});

router.post('/hoithoai/:tid/doc', BAO_VE, async (req, res) => {
  try { await Zc.danhDauDoc(uidCua(req), String(req.params.tid)); res.json({ success: true }); }
  catch (e) { loi(res, e); }
});

/* ============================== DANH MỤC KHÁCH HÀNG DƯỚI QUYỀN KHOHANG (v10.39) ==============================
   Nguyen 28/11: "gắn khách hàng phân quyền user như nào, hiện tại mỗi user admin có quyền gắn".
   Nguyên nhân: danh sách + tạo khách đi qua /api/danhmuc/khachhang = quyền DANHMUC — sale không có.
   Cách chữa: dựng ĐÚNG bộ CRUD khách hàng của danhmuc.js (cùng cột, cùng kiểm trùng tên) ở đây dưới
   quyền KHOHANG: Xem → chọn khách để gắn; Thêm → tạo khách mới từ Zalo. CHỈ GET + POST — sửa/xoá
   khách vẫn ở Danh mục › Khách hàng (không mở DELETE cho người có quyền xoá phiếu). */
try {
  const { KHACH_HANG_CRUD } = require('./danhmuc');
  const { buildCrudRouter } = require('../utils/crudFactory');
  if (KHACH_HANG_CRUD) {
    router.use('/khachhang', requireAuth, requireChucNang('KHOHANG', 'zalo'), (req, res, next) => {
      if (req.method === 'GET' || req.method === 'POST') return next();
      return res.status(405).json({ success: false, message: 'Sửa / xoá khách hàng làm ở Danh mục › Khách hàng.' });
    }, buildCrudRouter(Object.assign({}, KHACH_HANG_CRUD, { moduleCode: 'KHOHANG' })));
  }
} catch (e) {
  console.error('[zalo-ca-nhan] khong dung duoc /khachhang (danhmuc.js chua export KHACH_HANG_CRUD?): ' + (e && e.message));
  router.use('/khachhang', (req, res) => res.status(503).json({ success: false, message: 'Danh mục khách hàng cho màn Zalo chưa sẵn sàng — copy lại backend\\routes\\danhmuc.js (v10.39) rồi pm2 restart.' }));
}

/* ============================== KHÁCH ZALO ↔ DANH MỤC KHÁCH HÀNG ============================== */
router.get('/hoithoai/:tid/goiykhach', BAO_VE, async (req, res) => {
  try {
    const uid = uidCua(req);
    const tid = String(req.params.tid);
    const pool = await getPool();
    const t = (await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, tid)
      .query('SELECT TenHienThi, LaNhom FROM UserZaloThreads WHERE UserID = @u AND ThreadID = @tid')).recordset[0];
    /* v10.40: NHÓM thì KHÔNG hỏi Zalo thông tin người (tid là mã nhóm — gọi getUserInfo bằng mã nhóm
       là một cú gọi lạ trên tài khoản không chính thức, không cần thiết). Nhóm gợi ý theo TÊN NHÓM và
       theo khách ĐÃ GẮN với thành viên từng nhắn trong nhóm — chỉ tra CSDL. */
    const laNhom = !!(t && t.LaNhom);
    let sdt = null, ten = null;
    if (!laNhom) { try { const h = await Zc.thongTinNguoi(uid, tid); if (h) { sdt = h.sdt; ten = h.ten; } } catch (e) { /* chưa nối cũng vẫn gợi ý theo tên */ } }
    if (!ten) ten = t ? t.TenHienThi : null;
    const soSach = sdt ? String(sdt).replace(/\D/g, '').replace(/^84/, '0') : '';
    const rq = pool.request();
    const dk = [];
    if (soSach.length >= 9) { rq.input('sdt', sql.NVarChar, '%' + soSach.slice(-9) + '%'); dk.push(`REPLACE(REPLACE(REPLACE(ISNULL(kh.SDT,''),' ',''),'.',''),'-','') LIKE @sdt`); }
    if (ten) { rq.input('ten', sql.NVarChar, '%' + String(ten).trim() + '%'); dk.push('kh.TenKhachHang LIKE @ten'); }
    let rs = dk.length ? (await rq.query(`
      SELECT TOP 10 kh.KhachHangID, kh.TenKhachHang, kh.SDT, kh.DiaChi,
             CASE WHEN ${soSach.length >= 9 ? `REPLACE(REPLACE(REPLACE(ISNULL(kh.SDT,''),' ',''),'.',''),'-','') LIKE @sdt` : '1 = 0'} THEN 1 ELSE 0 END AS KhopSDT
      FROM KhachHang kh WHERE ${dk.join(' OR ')}
      ORDER BY KhopSDT DESC, kh.TenKhachHang`)).recordset : [];
    if (laNhom) {
      const tv = (await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, tid).query(`
        SELECT TOP 10 kh.KhachHangID, kh.TenKhachHang, kh.SDT, kh.DiaChi
        FROM KhachHang kh
        WHERE kh.KhachHangID IN (SELECT kz.KhachHangID FROM KhachHangZalo kz WHERE kz.ZaloUID IN (SELECT m.NguoiGuiUID FROM UserZaloMessages m WHERE m.UserID = @u AND m.ThreadID = @tid AND m.TuToi = 0 AND m.NguoiGuiUID IS NOT NULL))
        ORDER BY kh.TenKhachHang`)).recordset;
      const daCo = new Set(tv.map(k => k.KhachHangID));
      rs = tv.map(k => Object.assign({ KhopSDT: 0, QuaThanhVien: 1 }, k)).concat(rs.filter(k => !daCo.has(k.KhachHangID)));
    }
    res.json({ success: true, data: { sdtZalo: sdt, tenZalo: ten, laNhom, goiY: rs } });
  } catch (e) { loi(res, e); }
});

router.post('/hoithoai/:tid/khach', BAO_VE, async (req, res) => {
  try {
    const uid = uidCua(req);
    const tid = String(req.params.tid);
    const khId = Number(req.body.khachHangId);
    const pool = await getPool();
    if (!(khId > 0)) {
      await pool.request().input('tid', sql.VarChar, tid).query('DELETE FROM KhachHangZalo WHERE ZaloUID = @tid');
      /* v10.67: bỏ gắn chỉ xoá dòng của CHÍNH thread này. Nhóm có thể vẫn nhận khách suy ra từ một
         thread cùng nhóm thật do người khác gắn — NÓI RA, đừng để người dùng tưởng đã bỏ rồi tải lại
         thấy tên khách hiện nguyên. KHÔNG tự xoá dòng của người khác: đó là dữ liệu của họ, xoá hộ là
         việc không hoàn lại được (CLAUDE.md §2). */
      const con = await khachCuaThread(pool, tid, uid);
      return res.json({
        success: true, data: null,
        suyRa: con && con.SuyRa ? { KhachHangID: con.KhachHangID, TenKhachHang: con.TenKhachHang } : null,
        canhBao: con && con.SuyRa
          ? 'Đã bỏ gắn ở nhóm này, nhưng nhóm vẫn nhận khách "' + con.TenKhachHang + '" từ một tài khoản Zalo khác trong cùng nhóm. Muốn bỏ hẳn thì người gắn bên đó phải bỏ, hoặc gắn đè khách khác ở đây.'
          : null
      });
    }
    const kh = (await pool.request().input('id', sql.Int, khId).query('SELECT KhachHangID, TenKhachHang, SDT FROM KhachHang WHERE KhachHangID = @id')).recordset[0];
    if (!kh) return res.status(400).json({ success: false, message: 'Không tìm thấy khách hàng #' + khId + ' trong danh mục.' });
    const t = (await pool.request().input('u', sql.Int, uid).input('tid', sql.VarChar, tid)
      .query('SELECT TenHienThi FROM UserZaloThreads WHERE UserID = @u AND ThreadID = @tid')).recordset[0];
    await pool.request().input('tid', sql.VarChar, tid).input('kh', sql.Int, khId).input('ten', sql.NVarChar, t ? t.TenHienThi : null)
      .input('sdt', sql.NVarChar, req.body.sdtZalo ? String(req.body.sdtZalo).slice(0, 30) : null).input('u', sql.Int, uid)
      .query(`IF EXISTS (SELECT 1 FROM KhachHangZalo WHERE ZaloUID = @tid)
                UPDATE KhachHangZalo SET KhachHangID = @kh, TenZalo = @ten, SoDienThoai = COALESCE(@sdt, SoDienThoai), GanBoiUserID = @u, GanLuc = SYSDATETIME() WHERE ZaloUID = @tid
              ELSE INSERT INTO KhachHangZalo (ZaloUID, KhachHangID, TenZalo, SoDienThoai, GanBoiUserID) VALUES (@tid, @kh, @ten, @sdt, @u)`);
    res.json({ success: true, data: kh });
  } catch (e) { loi(res, e); }
});

/* v10.43 (Nguyen 1/12: "Thêm công nợ hiện tại ở bên cạnh khách hàng"): PHẢI THU của khách đã gắn — gọi ĐÚNG
   sổ chi tiết công nợ của phân hệ Công nợ (routes/congno.js soChiTietKH: Bán + Điều chỉnh − Đã thu − Hàng trả
   lại, khớp theo TÊN khách như mọi màn), không chép công thức. Quyền: như mọi route màn Zalo (KHOHANG + chức
   năng zalo) — sale xem được nợ của khách mình đang chat; KHÔNG cần quyền CONGNO. require lười để không đổi
   thứ tự nạp của server.js. */
router.get('/hoithoai/:tid/congno', BAO_VE, async (req, res) => {
  try {
    const pool = await getPool();
    const tid = String(req.params.tid);
    /* v10.67: DÙNG CHUNG khachCuaThread — trước đây chỗ này tra thẳng ZaloUID nên nhóm mà người
       khác gắn khách thì danh sách hiện tên khách còn ô Công nợ trống trơn. */
    const kh = await khachCuaThread(pool, tid, uidCua(req));
    if (!kh) return res.json({ success: true, data: null });
    let soChiTietKH = null;
    try { soChiTietKH = require('./congno').soChiTietKH; } catch (e) { soChiTietKH = null; }
    if (typeof soChiTietKH !== 'function') return res.status(503).json({ success: false, message: 'routes/congno.js trên máy chủ chưa có soChiTietKH — copy lại backend\\routes\\congno.js (v10.43) rồi pm2 restart.' });
    const ten = String(kh.TenKhachHang || '').trim();
    const so = await soChiTietKH(pool, ten);
    const rows = Array.isArray(so.rows) ? so.rows : [];
    const tong = (loai, cot) => Math.round(rows.filter(r => r.Loai === loai).reduce((s, r) => s + (Number(r[cot]) || 0), 0) * 100) / 100;
    const ngayChuoi = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10));   // DATE qua useUTC = nửa đêm UTC ⇒ cắt ISO là đúng ngày
    res.json({ success: true, data: {
      KhachHangID: kh.KhachHangID, TenKhachHang: ten, SuyRa: !!kh.SuyRa,
      conNo: Number(so.conNo) || 0,
      ban: tong('Phiếu bán hàng', 'PhatSinh'), dieuChinh: tong('Điều chỉnh', 'PhatSinh'), daThu: tong('Phiếu thu', 'ThanhToan'),
      traLai: -tong('Phiếu nhập lại', 'PhatSinh'),
      soChungTu: rows.length, lanCuoi: rows.length ? ngayChuoi(rows[0].Ngay) : null   // rows mới nhất lên trước
    } });
  } catch (e) { loi(res, e); }
});
/* v10.43 (Nguyen 1/12: "Từ hộp thoại Zalo có chỗ xuất file công nợ đến ngày. Lựa chọn chi tiết hay tổng hợp rồi
   gửi file luôn không phải lưu ra"): file Excel do congno.js fileCongNoKhach dựng (cùng số với màn Công nợ).
     POST /hoithoai/:tid/congno/gui  { denNgay, kieu: 'tonghop'|'chitiet', noiDung }  → gửi THẲNG cho khách qua Zalo
     GET  /hoithoai/:tid/congno/excel?denNgay=&kieu=                                 → tải về xem trước (tuỳ chọn) */
async function dungFileCongNo(pool, tid, q, uid) {
  const kh = await khachCuaThread(pool, tid, uid);   /* v10.67: cùng luật với danh sách + ô Công nợ */
  if (!kh) throw new Error('Hội thoại này chưa gắn với khách hàng nào — gắn khách trước.');
  let fileCongNoKhach = null;
  try { fileCongNoKhach = require('./congno').fileCongNoKhach; } catch (e) { fileCongNoKhach = null; }
  if (typeof fileCongNoKhach !== 'function') { const e = new Error('routes/congno.js trên máy chủ chưa có fileCongNoKhach — copy lại backend\\routes\\congno.js (v10.43) rồi pm2 restart.'); e.ma = 503; throw e; }
  const denNgay = /^\d{4}-\d{2}-\d{2}$/.test(String(q.denNgay || '')) ? String(q.denNgay) : '';
  const kieu = q.kieu === 'tonghop' ? 'tonghop' : 'chitiet';
  const f = await fileCongNoKhach(pool, { ten: String(kh.TenKhachHang || '').trim(), denNgay, kieu });
  return Object.assign(f, { tenKhach: String(kh.TenKhachHang || '').trim() });
}
/* v10.96 (Nguyen 21/12/2026: ở hộp "Gửi file công nợ" thì GỬI ẢNH CHỤP thay cho file Excel — "giống
   ảnh phiếu bán hàng"): trả DỮ LIỆU để màn Zalo dựng ảnh ở trình duyệt.

   Vì sao trả dữ liệu chứ không trả HTML: ảnh dựng bằng html2canvas trên chính trình duyệt (máy chủ
   KHÔNG có Chrome — xem §7), và frontend gán chuỗi đó vào innerHTML. Dựng HTML ở máy chủ là mở một
   đường chèn mã vào đúng chỗ nguy hiểm nhất; để frontend escapeHtml như mọi màn khác thì an toàn.

   Cùng khachCuaThread() và cùng soLieuCongNoKhach() với file Excel ⇒ ảnh và file KHÔNG THỂ lệch số. */
router.get('/hoithoai/:tid/congno/du-lieu', BAO_VE, async (req, res) => {
  try {
    const pool = await getPool();
    const kh = await khachCuaThread(pool, String(req.params.tid), uidCua(req));
    if (!kh) throw new Error('Hội thoại này chưa gắn với khách hàng nào — gắn khách trước.');
    let soLieuCongNoKhach = null;
    try { soLieuCongNoKhach = require('./congno').soLieuCongNoKhach; } catch (e) { soLieuCongNoKhach = null; }
    /* Máy chủ mới copy thiếu routes\congno.js thì nói THẲNG phải copy file nào, không để màn trắng (§0.1-4). */
    if (typeof soLieuCongNoKhach !== 'function') return res.status(503).json({ success: false, message: 'routes/congno.js trên máy chủ chưa có soLieuCongNoKhach — copy lại backend\\routes\\congno.js (v10.96) rồi pm2 restart.' });
    const q = req.query || {};
    /* v11.59: + tuNgay — kỳ từ ngày → đến ngày cho ảnh gửi khách; cắt kỳ ở congno.js (catTheoKy), route chỉ chuyển tham số. */
    const d = await soLieuCongNoKhach(pool, { ten: String(kh.TenKhachHang || '').trim(), tuNgay: q.tuNgay, denNgay: q.denNgay, kieu: q.kieu });
    res.json({ success: true, data: d });
  } catch (e) { loi(res, e, e.ma); }
});
router.get('/hoithoai/:tid/congno/excel', BAO_VE, async (req, res) => {
  try {
    const f = await dungFileCongNo(await getPool(), String(req.params.tid), req.query || {}, uidCua(req));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${f.tenFile}"`);
    res.end(f.buffer);
  } catch (e) { loi(res, e, e.ma); }
});
router.post('/hoithoai/:tid/congno/gui', BAO_VE, async (req, res) => {
  try {
    const pool = await getPool();
    const tid = String(req.params.tid);
    const b = req.body || {};
    const th = (await pool.request().input('u', sql.Int, uidCua(req)).input('tid', sql.VarChar, tid)
      .query('SELECT LaNhom FROM UserZaloThreads WHERE UserID = @u AND ThreadID = @tid')).recordset[0];
    if (!th) return res.status(404).json({ success: false, message: 'Không thấy hội thoại này trong danh sách của bạn.' });
    const f = await dungFileCongNo(pool, tid, b, uidCua(req));
    const nd = String(b.noiDung || '').trim().slice(0, 4000);
    const tin = await Zc.guiTin(uidCua(req), tid, !!th.LaNhom, nd, { buffer: f.buffer, filename: f.tenFile, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    res.json({ success: true, data: { tin, tenFile: f.tenFile, conNo: f.conNo, soChungTu: f.soChungTu, kieu: f.kieu, denNgay: f.denNgay } });
  } catch (e) { loi(res, e, e.ma); }
});

/* ============================== DANH BẠ ============================== */
router.get('/banbe', BAO_VE, async (req, res) => {
  try { res.json({ success: true, data: await Zc.timBanBe(uidCua(req), req.query.q) }); }
  catch (e) { loi(res, e); }
});

/* ============================== ĐƠN ĐẶT: TÓM TẮT ĐỂ BÁO KHÁCH ============================== */
/* Dựng chữ tóm tắt từ CSDL (không tin số của trình duyệt) — sale xem, sửa rồi mới bấm gửi. */
router.get('/dondat/tomtat', BAO_VE, async (req, res) => {
  try {
    const ids = String(req.query.ids || '').split(',').map(Number).filter(n => n > 0).slice(0, 100);
    if (!ids.length) return res.status(400).json({ success: false, message: 'Thiếu mã đơn đặt.' });
    const pool = await getPool();
    const rs = (await pool.request().query(`
      SELECT o.DonID, o.TenKhach, o.SoLuongDat, o.DonVi, o.ThoiGian, h.MaHang, h.TenHang, ms.TenMau
      FROM DonKhachDatHang o JOIN TheKhoHangHoa h ON h.MaHangID = o.MaHangID JOIN MauSac ms ON ms.MauSacID = o.MauSacID
      WHERE o.DonID IN (${ids.join(',')}) ORDER BY o.DonID`)).recordset;
    if (!rs.length) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đặt.' });
    const dong = rs.map((r, i) => `${i + 1}. ${r.MaHang} – ${r.TenHang} – màu ${r.TenMau}: ${Number(r.SoLuongDat)} ${r.DonVi || 'Cái'}`);
    const chu = `Em xác nhận đơn đặt của ${rs[0].TenKhach} (số ${ids.join(', ')}):\n` + dong.join('\n')
      + `\nAnh/chị kiểm tra giúp em tên hàng, màu, số lượng đúng chưa ạ. Em cảm ơn!`;
    res.json({ success: true, data: { chu, dong: rs } });
  } catch (e) { loi(res, e); }
});

/* ============================== PHIẾU BÁN HÀNG theo SỐ (#MaDon) ============================== */
/* Nguyen 27/11: "#MaDon là số phiếu BH". Gõ #PX26001 trong chat → bấm → xem phiếu / gửi ảnh phiếu.
   Thêm quyền chức năng 'banhang' vì đây là dữ liệu của phiếu bán hàng (cùng cổng với GET /api/banhang/phieu/:id). */
router.get('/phieubh/tim', BAO_VE, requireChucNang('KHOHANG', 'banhang'), async (req, res) => {
  try {
    const so = String(req.query.so || '').trim().toUpperCase();
    if (!/^(PX|PBH)\d{3,}$/.test(so)) return res.status(400).json({ success: false, message: 'Số phiếu không đúng dạng (PX26001 / PBH26001).' });
    const pool = await getPool();
    const r = (await pool.request().input('so', sql.NVarChar, so).query(`
      SELECT TOP 1 PhieuBHID, SoPhieu, TenKhach, CONVERT(varchar(10), NgayBan, 23) AS NgayBan, TongThanhToan, TrangThai
      FROM PhieuBanHang WHERE SoPhieu = @so`)).recordset[0];
    if (!r) return res.status(404).json({ success: false, message: 'Không có phiếu bán hàng số ' + so + '.' });
    res.json({ success: true, data: r });
  } catch (e) { loi(res, e); }
});

/* ============================== ẢNH / TỆP ============================== */
function hopLeHostZalo(u) {
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:') return false;
    const h = url.hostname.toLowerCase();
    /* zdn.vn = ảnh/tệp trong chat · zadn.vn = ảnh đại diện · zalo.me / zaloapp.com = dịch vụ. Không gì khác. */
    return h === 'zalo.me' || h.endsWith('.zalo.me') || h.endsWith('.zdn.vn') || h.endsWith('.zadn.vn') || h.endsWith('.zaloapp.com');
  } catch (e) { return false; }
}
router.get('/anh', BAO_VE, async (req, res) => {
  try {
    const u = String(req.query.u || '');
    if (!hopLeHostZalo(u)) return res.status(400).json({ success: false, message: 'Chỉ tải được ảnh/tệp từ máy chủ của Zalo.' });
    const r = await fetch(u, { headers: { Referer: 'https://chat.zalo.me/', 'User-Agent': 'Mozilla/5.0' }, redirect: 'follow' });
    if (!r.ok) return res.status(502).json({ success: false, message: 'Zalo trả ' + r.status + ' — link có thể đã hết hạn.' });
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    const buf = Buffer.from(await r.arrayBuffer());
    res.end(buf);
  } catch (e) { loi(res, e, 502); }
});

router.get('/file/:ten', BAO_VE, async (req, res) => {
  try {
    const ten = path.basename(String(req.params.ten || ''));
    if (!ten || ten.startsWith('.')) return res.status(400).json({ success: false, message: 'Tên tệp không hợp lệ.' });
    const fp = path.join(Zc.THU_MUC_FILE, String(uidCua(req)), ten);
    if (!fs.existsSync(fp)) return res.status(404).json({ success: false, message: 'Không còn tệp này trên máy chủ.' });
    res.sendFile(fp);
  } catch (e) { loi(res, e); }
});

/* ============================== CHẨN ĐOÁN (Admin) ============================== */
router.get('/thongke', requireAuth, (req, res) => {
  if (!req.session.user.isAdmin) return res.status(403).json({ success: false, message: 'Chỉ Admin.' });
  res.json({ success: true, data: Zc.thongKe() });
});

/* v10.41: bộ canh đơn đặt (utils/canhDonDat.js) khởi động từ ĐÂY chứ không từ server.js — người
   dùng duy nhất của sự kiện 'don-dat-doi' là màn Zalo; file này không nạp được thì màn Zalo cũng
   không có, và server.js khỏi phải copy lại. Chờ 8 giây cho pool CSDL sẵn sàng. */
try {
  const canh = require('../utils/canhDonDat');
  const henCanh = setTimeout(() => { try { canh.batDau(); } catch (e) { console.error('[zalo-ca-nhan] canh don dat: ' + (e && e.message)); } }, 8000);
  if (henCanh.unref) henCanh.unref();
} catch (e) { console.error('[zalo-ca-nhan] khong nap duoc utils/canhDonDat.js: ' + (e && e.message)); }

module.exports = router;
module.exports.__kiem = { hopLeHostZalo, DUOI_CHO_PHEP };
