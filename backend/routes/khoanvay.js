/* ==================================================================================================
   routes/khoanvay.js — KHOẢN VAY NGÂN HÀNG: LỊCH TRẢ LÃI/GỐC + TRẢ NỢ   (v11.19, Nguyen 22/12/2026)

   Nguyen: *"tôi có khoản vay ngân hàng cần có báo hẹn đến kỳ trả lãi và trả gốc"*, *"lãi cố định
   từng khoản vay, công thức tự gõ"*, *"tôi thường vay ngân hàng trả thẳng ncc — thu từ vay, chi cho
   ncc; khi trả nợ thì phiếu chi"*, *"ở phiếu thu thêm 1 lựa chọn vay ngân hàng… chọn vào quỹ tiền
   mặt hay ngân hàng hay trả ncc"*, *"phiếu chi thì trả khoản vay nào, trả lãi tháng mấy — thêm dấu
   tích lựa chọn"*.

   --------------------------------------------------------------------------------------------------
   TIỀN VÀO / TIỀN RA ĐỀU ĐI QUA HAI PHIẾU ĐANG CÓ — FILE NÀY KHÔNG MỞ ĐƯỜNG TIỀN RIÊNG (§0.2)
   --------------------------------------------------------------------------------------------------
   · GIẢI NGÂN ("thu từ vay") = PHIẾU THU loại 'VayNganHang' — xem POST /congno/phieuthu. Tiền về
     két / tài khoản theo HinhThuc; 'Chuyển thẳng' + NCC thì v6.54 tự sinh vế chi, tiền không qua
     quỹ. File này KHÔNG có route giải ngân: bản nháp v11.19 từng có, đã gỡ vì là đường thứ hai.
   · TRẢ NỢ = PHIẾU CHI loại 'TraNoVay', sinh ở POST /:id/tra dưới đây, MỘT phiếu cho các kỳ đã tích,
     lãi và gốc tách riêng (migration_v935). Số phiếu cấp bằng sinhSoPhieu() của congno.js.
   · Khoản vay có thể TẠO ngay từ phiếu thu (taoKhoanVay() xuất ra cho congno.js) hoặc POST / ở đây —
     cùng một hàm.

   Quyền dùng LẠI module CONGNO (nơi phiếu thu/chi + sổ quỹ đang sống), chức năng con 'khoanvay'.
   `requireChucNang` mặc định CHO PHÉP khi chưa có dòng cấu hình, nên không cần seed gì thêm.
   ================================================================================================== */
'use strict';
const express = require('express');
const { sql, getPool } = require('../db');
/* v11.58: khoản vay thuộc phân hệ SỔ QUỸ (migration_v942) — gate bằng SOQUY/khoanvay; URL /api/khoanvay không đổi. */
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
const C = require('../utils/congThucLai');

const router = express.Router();
const so = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
/* 🔴 v11.20 — kiemCongThuc() trả OBJECT { ok, loi, thu }, KHÔNG trả chuỗi. Bản v11.19 viết
   `if (loiCT) throw new Error(loiCT)` — object luôn truthy ⇒ MỌI lần tạo khoản vay đều ném
   Error(object) ⇒ người dùng thấy "[object Object]" (Nguyen báo: "lưu lỗi"). Một cửa cho cả ba
   route: trả CHUỖI lỗi hoặc null. Công thức trống = dùng mặc định ⇒ không có gì để kiểm. */
function loiCongThuc(ct) {
  const s = String(ct == null ? '' : ct).trim();
  if (!s) return null;
  const kq = C.kiemCongThuc(s);
  return (kq && kq.ok) ? null : ((kq && kq.loi) || 'Công thức lãi không hợp lệ.');
}
const lam2 = (n) => Math.round(so(n) * 100) / 100;
const vnd = (n) => Math.round(so(n)).toLocaleString('vi-VN');   // v11.25: đồng, không xu

/* ------------------------------------------------------------------------------------------------
   DÒ BẢNG / CỘT — nhớ trong tiến trình. CSDL chưa chạy migration thì trả 400 nói rõ chạy file nào,
   không ném "Invalid object name" tiếng Anh (§0.1-3). pm2 restart sau migration để xoá bộ nhớ này.
   ------------------------------------------------------------------------------------------------ */
const __cot = new Map();
async function coCot(pool, bang, cot) {
  const k = bang + '.' + cot;
  if (!__cot.has(k)) {
    try {
      const r = (await pool.request().query(`SELECT COL_LENGTH('${bang}','${cot}') AS c`)).recordset[0] || {};
      __cot.set(k, r.c != null);
    } catch (e) { __cot.set(k, false); }
  }
  return __cot.get(k);
}
let __coBang = null;
async function coBangVay(pool) {
  if (__coBang === null) {
    try {
      const r = (await pool.request().query(
        `SELECT OBJECT_ID('dbo.KhoanVay','U') AS a, OBJECT_ID('dbo.KhoanVayKyTra','U') AS b`)).recordset[0] || {};
      __coBang = r.a != null && r.b != null;
    } catch (e) { __coBang = false; }
  }
  return __coBang;
}
const LOI_MIG = 'Chưa chạy database\\migration_v933.sql nên chưa có bảng Khoản vay. '
  + 'Chạy: sqlcmd -S server -d QLNoiBo -i "database\\migration_v933.sql" rồi pm2 restart qlnoibo.';
async function canBang(pool, res) {
  if (await coBangVay(pool)) return true;
  res.status(400).json({ success: false, message: LOI_MIG });
  return false;
}
/* migration_v935: tách lãi/gốc. Chưa có thì suy từ DaTra (cả hai cùng trạng thái). */
const coTach = (pool) => coCot(pool, 'KhoanVayKyTra', 'DaTraLai');

/* ================================================================================================
   ĐỌC — mọi con số "phải trả" đi qua laiPhaiTra()/gocPhaiTra(): NGÂN HÀNG BÁO thắng số ước.
   ================================================================================================ */
async function docVay(pool, id) {
  return (await pool.request().input('id', sql.Int, id).query(`
    SELECT KhoanVayID, TenKhoanVay, SoHopDong, TaiKhoanNHID, SoTienVay,
           CONVERT(varchar(10), NgayGiaiNgan, 23) AS NgayGiaiNgan,
           CONVERT(varchar(10), NgayDaoHan, 23) AS NgayDaoHan,
           LaiSuatNam, CongThucLai, KyTraLaiThang, NgayTraTrongThang, KieuTraGoc,
           NhacTruocNgay, TrangThai, GhiChu
    FROM KhoanVay WHERE KhoanVayID = @id`)).recordset[0] || null;
}
async function docKy(pool, id) {
  const tach = await coTach(pool);
  return (await pool.request().input('id', sql.Int, id).query(`
    SELECT KyTraID, KhoanVayID, Ky, CONVERT(varchar(10), NgayDenHan, 23) AS NgayDenHan, SoNgay,
           DuNoDauKy, LaiDuTinh, GocPhaiTra, LaiThucTe, GocThucTe, DaTra,
           CONVERT(varchar(10), NgayTra, 23) AS NgayTra, PhieuChiID, GhiChu
           ${tach ? ', DaTraLai, DaTraGoc, PhieuChiLaiID, PhieuChiGocID'
                  : ', DaTra AS DaTraLai, DaTra AS DaTraGoc, PhieuChiID AS PhieuChiLaiID, PhieuChiID AS PhieuChiGocID'}
    FROM KhoanVayKyTra WHERE KhoanVayID = @id ORDER BY Ky`)).recordset.map(ganCoXong);
}
/* v11.24: gắn ba cờ XONG lên từng kỳ — màn hình và phiếu chi chỉ ĐỌC cờ, không tự so DaTraLai/
   DaTraGoc (kỳ gốc = 0 mà so thẳng là sai, xem congThucLai.kyXong). */
function ganCoXong(k) {
  /* v11.26: dữ liệu ghi trước v11.25 còn 2 số lẻ trong CSDL — trả ra màn hình thì TRÒN ĐỒNG ngay ở
     đây (một chỗ), không để từng ô tự làm tròn. Giá trị NULL giữ NULL (ô NH báo trống ≠ 0). */
  const dong = (v) => (v == null || v === '' ? v : Math.round(Number(v) || 0));
  k.LaiDuTinh = dong(k.LaiDuTinh); k.GocPhaiTra = dong(k.GocPhaiTra); k.DuNoDauKy = dong(k.DuNoDauKy);
  k.LaiThucTe = dong(k.LaiThucTe); k.GocThucTe = dong(k.GocThucTe);
  return Object.assign(k, { LaiXong: C.laiXong(k) ? 1 : 0, GocXong: C.gocXong(k) ? 1 : 0, KyXong: C.kyXong(k) ? 1 : 0 });
}
/* Các lần GIẢI NGÂN = phiếu thu loại VayNganHang (migration_v935) — kèm vế chi nếu là chuyển thẳng.
   Chưa có cột thì lùi về đọc phiếu chi mang KhoanVayID (dữ liệu v11.08). */
async function docGiaiNgan(pool, id) {
  if (await coCot(pool, 'PhieuThu', 'KhoanVayID')) {
    const coKem = await coCot(pool, 'PhieuThu', 'PhieuChiKemID');
    return (await pool.request().input('id', sql.Int, id).query(`
      SELECT pt.PhieuThuID, pt.SoPhieu, CONVERT(varchar(10), pt.NgayThu, 23) AS Ngay, pt.SoTien, pt.HinhThuc, pt.DienGiai
             ${coKem ? ', pc.SoPhieu AS SoPhieuChi, ISNULL(ncc.TenNCC, pc.TenDoiTuong) AS TenNhan'
                     : ', CAST(NULL AS NVARCHAR(30)) AS SoPhieuChi, CAST(NULL AS NVARCHAR(150)) AS TenNhan'}
      FROM PhieuThu pt
      ${coKem ? 'LEFT JOIN PhieuChi pc ON pc.PhieuChiID = pt.PhieuChiKemID LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = pc.NCC_ID' : ''}
      WHERE pt.KhoanVayID = @id ORDER BY pt.NgayThu, pt.PhieuThuID`)).recordset;
  }
  if (await coCot(pool, 'PhieuChi', 'KhoanVayID')) {
    return (await pool.request().input('id', sql.Int, id).query(`
      SELECT NULL AS PhieuThuID, NULL AS SoPhieu, CONVERT(varchar(10), pc.NgayChi, 23) AS Ngay, pc.SoTien, pc.HinhThuc,
             pc.DienGiai, pc.SoPhieu AS SoPhieuChi, ISNULL(ncc.TenNCC, pc.TenDoiTuong) AS TenNhan
      FROM PhieuChi pc LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = pc.NCC_ID
      WHERE pc.KhoanVayID = @id ORDER BY pc.NgayChi, pc.PhieuChiID`)).recordset;
  }
  return [];
}
function tomTat(vay, kyList) {
  const ds = kyList || [];
  let laiPhaiTra = 0, gocPhaiTra = 0, laiDaTra = 0, gocDaTra = 0;
  ds.forEach(k => {
    const l = C.laiPhaiTra(k), g = C.gocPhaiTra(k);
    laiPhaiTra += l; gocPhaiTra += g;
    if (Number(k.DaTraLai) === 1) laiDaTra += l;
    if (Number(k.DaTraGoc) === 1) gocDaTra += g;
  });
  /* v11.24: kỳ tới hạn = kỳ đầu tiên CHƯA XONG theo congThucLai.kyXong (gốc = 0 không tính là nợ). */
  const chua = ds.filter(k => !C.kyXong(k));
  const toiHan = chua.length ? chua[0] : null;
  return {
    soKy: ds.length,
    laiPhaiTra: lam2(laiPhaiTra), gocPhaiTra: lam2(gocPhaiTra),
    laiDaTra: lam2(laiDaTra), gocDaTra: lam2(gocDaTra),
    /* Dư nợ gốc = số vay − gốc ĐÃ TRẢ, suy từ tiền đã trả thật, không từ DuNoDauKy dự tính. */
    duNoGoc: lam2(so(vay.SoTienVay) - gocDaTra),
    kyToiHan: toiHan ? { KyTraID: toiHan.KyTraID, Ky: toiHan.Ky, NgayDenHan: toiHan.NgayDenHan,
      Lai: C.laiXong(toiHan) ? 0 : C.laiPhaiTra(toiHan),
      Goc: C.gocXong(toiHan) ? 0 : C.gocPhaiTra(toiHan) } : null
  };
}

/* ================================================================================================
   TẠO KHOẢN VAY + SINH LỊCH — MỘT HÀM cho cả POST / lẫn phiếu thu "thu từ vay" (congno.js gọi).
   Ném Error với câu tiếng Việt khi dữ liệu sai; caller đổi thành 400.
   ================================================================================================ */
async function taoKhoanVay(pool, b, userId) {
  b = b || {};
  const ten = String(b.tenKhoanVay || '').trim();
  if (!ten) throw new Error('Phải đặt tên khoản vay.');
  const loiCT = loiCongThuc(b.congThucLai);
  if (loiCT) throw new Error(loiCT);
  const lich = C.sinhLich({
    SoTienVay: b.soTienVay, NgayGiaiNgan: b.ngayGiaiNgan, NgayDaoHan: b.ngayDaoHan,
    LaiSuatNam: b.laiSuatNam, CongThucLai: b.congThucLai, KyTraLaiThang: b.kyTraLaiThang,
    NgayTraTrongThang: b.ngayTraTrongThang, KieuTraGoc: b.kieuTraGoc
  });
  if (!(await coBangVay(pool))) throw new Error(LOI_MIG);
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const kq = await new sql.Request(tx)
      .input('Ten', sql.NVarChar(200), ten)
      .input('SoHD', sql.NVarChar(100), String(b.soHopDong || '').trim() || null)
      .input('TKNH', sql.Int, b.taiKhoanNHID ? Number(b.taiKhoanNHID) : null)
      .input('SoTien', sql.Decimal(18, 2), so(b.soTienVay))
      .input('NGN', sql.Date, b.ngayGiaiNgan)
      .input('NDH', sql.Date, b.ngayDaoHan)
      .input('LS', sql.Decimal(9, 4), so(b.laiSuatNam))
      .input('CT', sql.NVarChar(500), String(b.congThucLai || '').trim() || null)
      .input('KyThang', sql.Int, Math.max(1, Math.round(so(b.kyTraLaiThang) || 1)))
      .input('NgayTrong', sql.Int, Math.min(31, Math.max(1, Math.round(so(b.ngayTraTrongThang) || 1))))
      .input('KieuGoc', sql.NVarChar(20), b.kieuTraGoc === 'chiadeu' ? 'chiadeu' : 'cuoiky')
      .input('Nhac', sql.Int, Math.max(0, Math.round(so(b.nhacTruocNgay) || 5)))
      .input('GC', sql.NVarChar(500), String(b.ghiChu || '').trim() || null)
      .input('Nguoi', sql.Int, userId || null)
      .query(`INSERT INTO KhoanVay (TenKhoanVay, SoHopDong, TaiKhoanNHID, SoTienVay, NgayGiaiNgan,
                NgayDaoHan, LaiSuatNam, CongThucLai, KyTraLaiThang, NgayTraTrongThang, KieuTraGoc,
                NhacTruocNgay, GhiChu, NguoiTaoID)
              OUTPUT INSERTED.KhoanVayID
              VALUES (@Ten, @SoHD, @TKNH, @SoTien, @NGN, @NDH, @LS, @CT, @KyThang, @NgayTrong,
                @KieuGoc, @Nhac, @GC, @Nguoi)`);
    const id = kq.recordset[0].KhoanVayID;
    for (const k of lich) await chenKy(tx, id, k);
    await tx.commit();
    return { khoanVayID: id, soKy: lich.length };
  } catch (e) { try { await tx.rollback(); } catch (e2) { /* đã rollback */ } throw e; }
}
/* ================================================================================================
   🔴 v11.22 — TRẠNG THÁI KHOẢN VAY SUY TỪ LỊCH, KHÔNG GÕ TAY  (Nguyen 22/12/2026: *"đã chi nhưng
   tình trạng vẫn ghi đang vay"*).
   Mọi kỳ đã trả CẢ lãi lẫn gốc ⇒ 'Đã tất toán'. Còn một phần chưa trả ⇒ 'Đang vay'. Gọi trong CÙNG
   giao dịch với lúc ghi/gỡ phiếu chi — không để sổ kỳ nói "xong" mà bìa khoản vay nói "đang vay".
   Chỉ lật giữa HAI trạng thái đó: 'Đã huỷ' là người gõ tay, máy không được động vào.
   ================================================================================================ */
async function dongBoTrangThai(tx, id, tach) {
  /* v11.24: xét "xong" bằng ĐÚNG congThucLai.kyXong (đã trả HOẶC không có gì phải trả) — đọc các kỳ
     trong cùng giao dịch rồi quyết ở JS, KHÔNG chép luật đó thành một CASE trong SQL (v11.22 chép và
     sai ngay ở kỳ gốc = 0). Khoản CHƯA có kỳ nào không bao giờ bị coi là tất toán. */
  const ky = (await new sql.Request(tx).input('id', sql.Int, id).query(`
    SELECT LaiDuTinh, GocPhaiTra, LaiThucTe, GocThucTe, DaTra
           ${tach ? ', DaTraLai, DaTraGoc' : ', DaTra AS DaTraLai, DaTra AS DaTraGoc'}
    FROM KhoanVayKyTra WHERE KhoanVayID = @id`)).recordset;
  const xong = ky.length > 0 && ky.every(k => C.kyXong(k));
  const r = await new sql.Request(tx).input('id', sql.Int, id).input('tt', sql.NVarChar(30), xong ? 'Đã tất toán' : 'Đang vay').query(`
    UPDATE KhoanVay SET TrangThai = @tt, UpdatedAt = SYSDATETIME()
    OUTPUT INSERTED.TrangThai
    WHERE KhoanVayID = @id AND TrangThai IN (N'Đang vay', N'Đã tất toán')`);
  return r.recordset[0] ? r.recordset[0].TrangThai : null;
}
/* Đồng bộ MỌI khoản một lượt — gọi lúc khởi động để dữ liệu ghi trước bản này cũng đúng trạng thái.
   Mỗi khoản một giao dịch ngắn; lỗi một khoản không chặn khoản khác. Idempotent, chạy lại vô hại. */
async function dongBoTrangThaiTatCa(pool) {
  const kq = { xet: 0, doi: 0, loi: 0 };
  if (!(await coBangVay(pool))) return kq;
  const tach = await coTach(pool);
  const ds = (await pool.request().query(`SELECT KhoanVayID, TrangThai FROM KhoanVay WHERE TrangThai IN (N'Đang vay', N'Đã tất toán')`)).recordset;
  for (const v of ds) {
    kq.xet++;
    const tx = new sql.Transaction(pool);
    try {
      await tx.begin();
      const moi = await dongBoTrangThai(tx, v.KhoanVayID, tach);
      await tx.commit();
      if (moi && moi !== v.TrangThai) { kq.doi++; console.log(`[khoanvay] #${v.KhoanVayID}: ${v.TrangThai} → ${moi}`); }
    } catch (e) { kq.loi++; try { await tx.rollback(); } catch (e2) { /* đã rollback */ } console.error('[khoanvay] đồng bộ #' + v.KhoanVayID + ': ' + e.message); }
  }
  return kq;
}
async function chenKy(tx, id, k) {
  await new sql.Request(tx)
    .input('id', sql.Int, id).input('Ky', sql.Int, k.Ky)
    .input('Ngay', sql.Date, k.NgayDenHan).input('SoNgay', sql.Int, k.SoNgay)
    .input('DuNo', sql.Decimal(18, 2), k.DuNoDauKy)
    .input('Lai', sql.Decimal(18, 2), k.LaiDuTinh)
    .input('Goc', sql.Decimal(18, 2), k.GocPhaiTra)
    .query(`INSERT INTO KhoanVayKyTra (KhoanVayID, Ky, NgayDenHan, SoNgay, DuNoDauKy, LaiDuTinh, GocPhaiTra)
            VALUES (@id, @Ky, @Ngay, @SoNgay, @DuNo, @Lai, @Goc)`);
}

/* ================================================================================================
   1. DANH SÁCH  (cũng là nguồn cho ô "chọn khoản vay" ở phiếu thu / phiếu chi)
   ================================================================================================ */
router.get('/', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await canBang(pool, res))) return;
    const vays = (await pool.request().query(`
      SELECT v.KhoanVayID, v.TenKhoanVay, v.SoHopDong, v.SoTienVay, v.TaiKhoanNHID,
             CONVERT(varchar(10), v.NgayGiaiNgan, 23) AS NgayGiaiNgan,
             CONVERT(varchar(10), v.NgayDaoHan, 23) AS NgayDaoHan,
             v.LaiSuatNam, v.KyTraLaiThang, v.KieuTraGoc, v.TrangThai, v.NhacTruocNgay,
             nh.TenNganHang, nh.SoTaiKhoan
      FROM KhoanVay v LEFT JOIN DanhMucTaiKhoanNganHang nh ON nh.TaiKhoanNHID = v.TaiKhoanNHID
      ORDER BY CASE WHEN v.TrangThai = N'Đang vay' THEN 0 ELSE 1 END, v.NgayDaoHan`)).recordset;
    const tach = await coTach(pool);
    const kyAll = (await pool.request().query(`
      SELECT KyTraID, KhoanVayID, Ky, CONVERT(varchar(10), NgayDenHan, 23) AS NgayDenHan,
             LaiDuTinh, GocPhaiTra, LaiThucTe, GocThucTe, DaTra
             ${tach ? ', DaTraLai, DaTraGoc' : ', DaTra AS DaTraLai, DaTra AS DaTraGoc'}
      FROM KhoanVayKyTra ORDER BY KhoanVayID, Ky`)).recordset;
    const theoVay = new Map();
    kyAll.forEach(k => { const a = theoVay.get(k.KhoanVayID) || []; a.push(k); theoVay.set(k.KhoanVayID, a); });
    /* Đã giải ngân = tổng phiếu thu "thu từ vay" (không giữ cột tổng riêng — cột tổng lệch ngay lần
       đầu ai đó xoá một phiếu). Chưa có cột thì lùi về phiếu chi mang KhoanVayID (dữ liệu v11.08). */
    const dg = new Map();
    if (await coCot(pool, 'PhieuThu', 'KhoanVayID')) {
      (await pool.request().query(
        'SELECT KhoanVayID, SUM(SoTien) AS T FROM PhieuThu WHERE KhoanVayID IS NOT NULL GROUP BY KhoanVayID'
      )).recordset.forEach(r => dg.set(r.KhoanVayID, so(r.T)));
    } else if (await coCot(pool, 'PhieuChi', 'KhoanVayID')) {
      (await pool.request().query(
        'SELECT KhoanVayID, SUM(SoTien) AS T FROM PhieuChi WHERE KhoanVayID IS NOT NULL GROUP BY KhoanVayID'
      )).recordset.forEach(r => dg.set(r.KhoanVayID, so(r.T)));
    }
    const data = vays.map(v => Object.assign({}, v, { daGiaiNgan: lam2(dg.get(v.KhoanVayID) || 0) },
      tomTat(v, theoVay.get(v.KhoanVayID) || [])));
    res.json({ success: true, data, congThucMacDinh: C.CONG_THUC_MAC_DINH, bien: C.BIEN });
  } catch (e) { console.error('[khoanvay GET /]', e); res.status(500).json({ success: false, message: e.message }); }
});

/* ================================================================================================
   2. CHI TIẾT = khoản vay + lịch + các lần giải ngân
   ================================================================================================ */
router.get('/:id(\\d+)', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await canBang(pool, res))) return;
    const id = parseInt(req.params.id, 10);
    const vay = await docVay(pool, id);
    if (!vay) return res.status(404).json({ success: false, message: 'Không tìm thấy khoản vay.' });
    const ky = await docKy(pool, id);
    const giaiNgan = await docGiaiNgan(pool, id);
    res.json({ success: true, data: {
      vay, ky, giaiNgan,
      daGiaiNgan: lam2(giaiNgan.reduce((s, x) => s + so(x.SoTien), 0)),
      tomTat: tomTat(vay, ky),
      congThucMacDinh: C.CONG_THUC_MAC_DINH, bien: C.BIEN,
      tachLaiGoc: await coTach(pool)
    } });
  } catch (e) { console.error('[khoanvay GET /:id]', e); res.status(500).json({ success: false, message: e.message }); }
});

/* ================================================================================================
   3. XEM THỬ CÔNG THỨC — gõ tới đâu thấy số tới đó, KHÔNG ghi gì.
   ================================================================================================ */
router.post('/thu-cong-thuc', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  const b = req.body || {};
  const loi = loiCongThuc(b.congThucLai);
  if (loi) return res.status(400).json({ success: false, message: loi });
  try {
    const lich = C.sinhLich({
      SoTienVay: b.soTienVay, NgayGiaiNgan: b.ngayGiaiNgan, NgayDaoHan: b.ngayDaoHan,
      LaiSuatNam: b.laiSuatNam, CongThucLai: b.congThucLai, KyTraLaiThang: b.kyTraLaiThang,
      NgayTraTrongThang: b.ngayTraTrongThang, KieuTraGoc: b.kieuTraGoc
    });
    res.json({ success: true, data: {
      lich,
      tongLai: lam2(lich.reduce((s, k) => s + so(k.LaiDuTinh), 0)),
      tongGoc: lam2(lich.reduce((s, k) => s + so(k.GocPhaiTra), 0))
    } });
  } catch (e) { res.status(400).json({ success: false, message: e.message }); }
});

/* ================================================================================================
   4. TẠO KHOẢN VAY (không kèm phiếu thu — dùng khi khai lại khoản vay cũ đã giải ngân từ trước)
   ================================================================================================ */
router.post('/', requireAuth, requirePermission('SOQUY', 'create'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await canBang(pool, res))) return;
    const kq = await taoKhoanVay(pool, req.body || {}, req.session.user.userId);
    res.json({ success: true, data: kq });
  } catch (e) {
    const loiNguoiDung = /phải|không|sau ngày|dạng YYYY|lớn hơn 0|Công thức|biến|migration/i.test(e.message);
    console.error('[khoanvay POST /]', e.message);
    res.status(loiNguoiDung ? 400 : 500).json({ success: false, message: e.message });
  }
});

/* ================================================================================================
   5. SỬA — 🔴 ĐÃ TRẢ KỲ NÀO THÌ KHÔNG ĐƯỢC SINH LẠI LỊCH.
   Sinh lại là xoá sạch các kỳ, mà kỳ đã trả đang NỐI tới phiếu chi có thật ⇒ mất dấu tiền đã chi.
   Khi đó chỉ cho sửa phần không ảnh hưởng số: tên, số HĐ, tài khoản, nhắc trước, trạng thái, ghi chú.
   ================================================================================================ */
router.put('/:id(\\d+)', requireAuth, requirePermission('SOQUY', 'edit'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  const b = req.body || {};
  const id = parseInt(req.params.id, 10);
  const pool = await getPool();
  if (!(await canBang(pool, res))) return;
  try {
    const vay = await docVay(pool, id);
    if (!vay) return res.status(404).json({ success: false, message: 'Không tìm thấy khoản vay.' });
    const tach = await coTach(pool);
    const daTra = (await pool.request().input('id', sql.Int, id).query(
      `SELECT COUNT(*) AS c FROM KhoanVayKyTra WHERE KhoanVayID=@id AND (DaTra = 1${tach ? ' OR DaTraLai = 1 OR DaTraGoc = 1' : ''})`)).recordset[0].c;
    const KHOA = { soTienVay: 'SoTienVay', ngayGiaiNgan: 'NgayGiaiNgan', ngayDaoHan: 'NgayDaoHan', laiSuatNam: 'LaiSuatNam',
      congThucLai: 'CongThucLai', kyTraLaiThang: 'KyTraLaiThang', ngayTraTrongThang: 'NgayTraTrongThang', kieuTraGoc: 'KieuTraGoc' };
    const doiSoLieu = Object.keys(KHOA).some(k => b[k] !== undefined
      && String(b[k] == null ? '' : b[k]) !== String(vay[KHOA[k]] == null ? '' : vay[KHOA[k]]));
    if (doiSoLieu && daTra > 0) {
      return res.status(400).json({ success: false,
        message: `Khoản vay này đã trả ${daTra} kỳ nên không đổi được số tiền / ngày / lãi suất / công thức — `
          + 'sinh lại lịch sẽ xoá các kỳ đang nối tới phiếu chi có thật. Muốn đổi thì bỏ đánh dấu đã trả các kỳ đó trước.' });
    }
    let lich = null;
    if (doiSoLieu) {
      const lay = (k, cu) => (b[k] !== undefined ? b[k] : cu);
      const loiCT = loiCongThuc(lay('congThucLai', vay.CongThucLai));
      if (loiCT) return res.status(400).json({ success: false, message: loiCT });
      try {
        lich = C.sinhLich({
          SoTienVay: lay('soTienVay', vay.SoTienVay), NgayGiaiNgan: lay('ngayGiaiNgan', vay.NgayGiaiNgan),
          NgayDaoHan: lay('ngayDaoHan', vay.NgayDaoHan), LaiSuatNam: lay('laiSuatNam', vay.LaiSuatNam),
          CongThucLai: lay('congThucLai', vay.CongThucLai), KyTraLaiThang: lay('kyTraLaiThang', vay.KyTraLaiThang),
          NgayTraTrongThang: lay('ngayTraTrongThang', vay.NgayTraTrongThang), KieuTraGoc: lay('kieuTraGoc', vay.KieuTraGoc)
        });
      } catch (e) { return res.status(400).json({ success: false, message: e.message }); }
    }
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const rq = new sql.Request(tx).input('id', sql.Int, id);
      const dat = [];
      const g = (k, col, kieu, bd) => { if (b[k] !== undefined) { rq.input(col, kieu, bd(b[k])); dat.push(col + ' = @' + col); } };
      g('tenKhoanVay', 'TenKhoanVay', sql.NVarChar(200), v => String(v || '').trim() || vay.TenKhoanVay);
      g('soHopDong', 'SoHopDong', sql.NVarChar(100), v => String(v || '').trim() || null);
      g('taiKhoanNHID', 'TaiKhoanNHID', sql.Int, v => (v ? Number(v) : null));
      g('nhacTruocNgay', 'NhacTruocNgay', sql.Int, v => Math.max(0, Math.round(so(v))));
      g('trangThai', 'TrangThai', sql.NVarChar(30), v => String(v || '').trim() || vay.TrangThai);
      g('ghiChu', 'GhiChu', sql.NVarChar(500), v => String(v || '').trim() || null);
      if (doiSoLieu) {
        g('soTienVay', 'SoTienVay', sql.Decimal(18, 2), v => so(v));
        g('ngayGiaiNgan', 'NgayGiaiNgan', sql.Date, v => v);
        g('ngayDaoHan', 'NgayDaoHan', sql.Date, v => v);
        g('laiSuatNam', 'LaiSuatNam', sql.Decimal(9, 4), v => so(v));
        g('congThucLai', 'CongThucLai', sql.NVarChar(500), v => String(v || '').trim() || null);
        g('kyTraLaiThang', 'KyTraLaiThang', sql.Int, v => Math.max(1, Math.round(so(v) || 1)));
        g('ngayTraTrongThang', 'NgayTraTrongThang', sql.Int, v => Math.min(31, Math.max(1, Math.round(so(v) || 1))));
        g('kieuTraGoc', 'KieuTraGoc', sql.NVarChar(20), v => (v === 'chiadeu' ? 'chiadeu' : 'cuoiky'));
      }
      if (dat.length) await rq.query(`UPDATE KhoanVay SET ${dat.join(', ')}, UpdatedAt = SYSDATETIME() WHERE KhoanVayID = @id`);
      if (lich) {
        await new sql.Request(tx).input('id', sql.Int, id).query('DELETE FROM KhoanVayKyTra WHERE KhoanVayID=@id');
        for (const k of lich) await chenKy(tx, id, k);
      }
      await tx.commit();
      res.json({ success: true, data: { sinhLaiLich: !!lich, soKy: lich ? lich.length : null } });
    } catch (e) { try { await tx.rollback(); } catch (e2) { /* đã rollback */ } throw e; }
  } catch (e) { console.error('[khoanvay PUT]', e); res.status(500).json({ success: false, message: e.message }); }
});

/* ================================================================================================
   6. XOÁ — chặn khi đã có đường tiền thật nối vào (phiếu thu giải ngân / phiếu chi trả nợ).
   ================================================================================================ */
router.delete('/:id(\\d+)', requireAuth, requirePermission('SOQUY', 'delete'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const pool = await getPool();
  if (!(await canBang(pool, res))) return;
  try {
    const tach = await coTach(pool);
    const daTra = (await pool.request().input('id', sql.Int, id).query(
      `SELECT COUNT(*) AS c FROM KhoanVayKyTra WHERE KhoanVayID=@id AND (PhieuChiID IS NOT NULL${tach ? ' OR PhieuChiLaiID IS NOT NULL OR PhieuChiGocID IS NOT NULL' : ''})`)).recordset[0].c;
    let soGN = 0;
    if (await coCot(pool, 'PhieuThu', 'KhoanVayID')) {
      soGN += (await pool.request().input('id', sql.Int, id).query('SELECT COUNT(*) AS c FROM PhieuThu WHERE KhoanVayID=@id')).recordset[0].c;
    }
    if (await coCot(pool, 'PhieuChi', 'KhoanVayID')) {
      soGN += (await pool.request().input('id', sql.Int, id).query('SELECT COUNT(*) AS c FROM PhieuChi WHERE KhoanVayID=@id')).recordset[0].c;
    }
    if (daTra || soGN) {
      return res.status(400).json({ success: false,
        message: `Không xoá được: khoản vay đang nối tới ${soGN} phiếu giải ngân và ${daTra} kỳ đã trả. `
          + 'Xoá là bỏ lại mấy phiếu đó không có gốc. Gỡ từng phiếu trước, hoặc đổi Trạng thái sang "Đã huỷ".' });
    }
    await pool.request().input('id', sql.Int, id).query('DELETE FROM KhoanVay WHERE KhoanVayID=@id');
    res.json({ success: true });
  } catch (e) { console.error('[khoanvay DELETE]', e); res.status(500).json({ success: false, message: e.message }); }
});

/* ================================================================================================
   7. GÕ SỐ NGÂN HÀNG BÁO cho một kỳ (LaiThucTe / GocThucTe / GhiChu) — KHÔNG đụng tiền.
   🔴 Ô TRỐNG ≠ SỐ 0: rỗng ⇒ NULL ⇒ quay về số dự tính; gõ đúng 0 ⇒ ngân hàng miễn kỳ đó.
   ================================================================================================ */
const rong = (v) => v === undefined || v === null || String(v).trim() === '';
router.put('/:id(\\d+)/ky/:kyId(\\d+)', requireAuth, requirePermission('SOQUY', 'edit'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  const b = req.body || {};
  const pool = await getPool();
  if (!(await canBang(pool, res))) return;
  try {
    await pool.request()
      .input('ky', sql.Int, parseInt(req.params.kyId, 10)).input('id', sql.Int, parseInt(req.params.id, 10))
      .input('Lai', sql.Decimal(18, 2), rong(b.laiThucTe) ? null : so(b.laiThucTe))
      .input('Goc', sql.Decimal(18, 2), rong(b.gocThucTe) ? null : so(b.gocThucTe))
      .input('GC', sql.NVarChar(500), String(b.ghiChu || '').trim() || null)
      .query(`UPDATE KhoanVayKyTra SET LaiThucTe=@Lai, GocThucTe=@Goc, GhiChu=@GC, UpdatedAt=SYSDATETIME()
              WHERE KyTraID=@ky AND KhoanVayID=@id`);
    res.json({ success: true });
  } catch (e) { console.error('[khoanvay PUT ky]', e); res.status(500).json({ success: false, message: e.message }); }
});

/* ================================================================================================
   8. 🔴 TRẢ NỢ → MỘT PHIẾU CHI cho các kỳ đã TÍCH  (Nguyen: "trả khoản vay nào, trả lãi tháng mấy —
      thêm dấu tích lựa chọn")

   body: { kyIds: [..], phan: 'cahai' | 'lai' | 'goc', hinhThuc, taiKhoanNHID, taiKhoanId, ngayTra,
           dienGiai, laiThucTe: { kyId: số }, gocThucTe: { kyId: số } }
   · `laiThucTe`/`gocThucTe` gõ ngay lúc trả (ngân hàng báo bao nhiêu thì ghi bấy nhiêu) — ghi TRƯỚC
     rồi mới tính tiền, để số chi đúng bằng số ngân hàng báo (laiPhaiTra() ưu tiên số thật).
   · Kỳ nào đã trả phần đó rồi thì bỏ qua phần đó, không chi hai lần.
   · Tiền RA KHỎI QUỸ thật: 'Chuyển khoản' + TaiKhoanNHID trừ đúng tài khoản; 'Tiền mặt' trừ két.
   · ⛔ KHÔNG đặt KhoanVayID lên phiếu chi này — cột đó nghĩa là GIẢI NGÂN. Dấu vết trả nợ nằm ở
     KhoanVayKyTra.PhieuChiLaiID / PhieuChiGocID (chanPhieuChiKem() dùng để chặn xoá lẻ).
   · Ghi phiếu + đánh dấu kỳ trong MỘT giao dịch: hỏng nửa chừng là hai sổ nói hai chuyện.
   Chưa chạy migration_v935 (chưa tách lãi/gốc) thì chỉ nhận phan='cahai'.
   ================================================================================================ */
router.post('/:id(\\d+)/tra', requireAuth, requirePermission('SOQUY', 'create'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  const b = req.body || {};
  const id = parseInt(req.params.id, 10);
  const pool = await getPool();
  if (!(await canBang(pool, res))) return;
  try {
    const vay = await docVay(pool, id);
    if (!vay) return res.status(404).json({ success: false, message: 'Không tìm thấy khoản vay.' });
    const tach = await coTach(pool);
    const phan = ['lai', 'goc', 'cahai'].includes(b.phan) ? b.phan : 'cahai';
    if (!tach && phan !== 'cahai') {
      return res.status(400).json({ success: false, message: 'CSDL chưa chạy migration_v935.sql nên chưa tách được trả lãi / trả gốc riêng — chỉ trả cả hai được.' });
    }
    const kyIds = Array.from(new Set((Array.isArray(b.kyIds) ? b.kyIds : [b.kyId]).map(x => parseInt(x, 10)).filter(x => x > 0)));
    if (!kyIds.length) return res.status(400).json({ success: false, message: 'Chưa tích kỳ nào để trả.' });
    const hinhThuc = String(b.hinhThuc || '').trim() === 'Tiền mặt' ? 'Tiền mặt' : 'Chuyển khoản';
    const tknh = hinhThuc === 'Chuyển khoản' ? (b.taiKhoanNHID ? Number(b.taiKhoanNHID) : (vay.TaiKhoanNHID || null)) : null;
    if (hinhThuc === 'Chuyển khoản' && !tknh) {
      return res.status(400).json({ success: false, message: 'Trả bằng chuyển khoản thì phải chọn tài khoản ngân hàng bị trừ tiền.' });
    }
    const ngay = b.ngayTra || new Date();
    const { sinhSoPhieu } = require('./congno');
    const coNH = await coCot(pool, 'PhieuChi', 'TaiKhoanNHID');

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      /* (a) ghi số ngân hàng báo trước — chỉ ô CÓ gửi; ô trống không đụng (khác với route 7). */
      const ghiThuc = async (kyId, cot, v) => {
        await new sql.Request(tx).input('k', sql.Int, kyId).input('id', sql.Int, id).input('v', sql.Decimal(18, 2), so(v))
          .query(`UPDATE KhoanVayKyTra SET ${cot}=@v, UpdatedAt=SYSDATETIME() WHERE KyTraID=@k AND KhoanVayID=@id`);
      };
      for (const kyId of kyIds) {
        if (b.laiThucTe && !rong(b.laiThucTe[kyId])) await ghiThuc(kyId, 'LaiThucTe', b.laiThucTe[kyId]);
        if (b.gocThucTe && !rong(b.gocThucTe[kyId])) await ghiThuc(kyId, 'GocThucTe', b.gocThucTe[kyId]);
      }
      /* (b) đọc lại các kỳ trong CÙNG giao dịch để tính đúng số vừa ghi. */
      const rqK = new sql.Request(tx).input('id', sql.Int, id);
      kyIds.forEach((k, i) => rqK.input('k' + i, sql.Int, k));
      const ds = (await rqK.query(`
        SELECT KyTraID, Ky, CONVERT(varchar(10), NgayDenHan, 23) AS NgayDenHan, LaiDuTinh, GocPhaiTra, LaiThucTe, GocThucTe, DaTra
               ${tach ? ', DaTraLai, DaTraGoc' : ', DaTra AS DaTraLai, DaTra AS DaTraGoc'}
        FROM KhoanVayKyTra WHERE KhoanVayID=@id AND KyTraID IN (${kyIds.map((_, i) => '@k' + i).join(',')}) ORDER BY Ky`)).recordset;
      if (ds.length !== kyIds.length) throw Object.assign(new Error('Có kỳ không thuộc khoản vay này.'), { nguoiDung: true });
      const dong = [];
      let tongLai = 0, tongGoc = 0;
      for (const k of ds) {
        const traLai = phan !== 'goc' && !C.laiXong(k);   // v11.24: lãi = 0 cũng là "xong"
        const traGoc = phan !== 'lai' && !C.gocXong(k);
        const lai = traLai ? C.laiPhaiTra(k) : 0, goc = traGoc ? C.gocPhaiTra(k) : 0;
        if (!(lai > 0) && !(goc > 0)) continue;
        tongLai += lai; tongGoc += goc;
        dong.push({ k, traLai: traLai && lai > 0, traGoc: traGoc && goc > 0, lai, goc });
      }
      tongLai = Math.round(tongLai); tongGoc = Math.round(tongGoc);   // v11.25: đồng, không xu
      const tong = tongLai + tongGoc;
      if (!dong.length || !(tong > 0)) {
        throw Object.assign(new Error('Các kỳ đã tích không còn gì phải trả (đã trả rồi, hoặc số tiền = 0).'), { nguoiDung: true });
      }
      /* ==========================================================================================
         (c) 🔴 v11.25 — LÃI và GỐC là HAI PHIẾU CHI RIÊNG (Nguyen gửi ảnh phiếu 1.015.780.821 đ ghi
         tài khoản "CFL – Chi trả tiền lãi" cho cả 1 tỷ gốc).
         Lãi vay là CHI PHÍ; gốc là TRẢ NỢ, không phải chi phí. Gộp một phiếu thì tài khoản chi phí lãi
         gánh luôn 1 tỷ gốc ⇒ báo cáo lãi/lỗ sai đúng bằng số gốc. Vì thế:
           · phiếu LÃI  → TaiKhoanID = b.taiKhoanId    (tài khoản chi phí lãi vay người dùng chọn)
           · phiếu GỐC  → TaiKhoanID = b.taiKhoanGocId (tuỳ chọn; để trống = không vào chi phí)
         Bảng v935 vốn đã có PhieuChiLaiID / PhieuChiGocID RIÊNG — bản v11.19 thiết kế thế rồi lại ghi
         chung một phiếu. Chưa có v935 (không tách được) thì đành một phiếu, ghi rõ trong diễn giải.
         MỘT câu INSERT (ghiPC) dùng cho cả hai — không chép hai bản.
         ========================================================================================== */
      const moTaKy = dong.map(d => `kỳ ${d.k.Ky}` + (d.traLai && d.traGoc ? '' : d.traLai ? ' (lãi)' : ' (gốc)')).join(', ');
      const duoi = (b.dienGiai ? ` — ${String(b.dienGiai).trim()}` : '');
      const ghiPC = async (tien, tk, dienGiai) => {
        /* v11.28: cấp số TRONG giao dịch (mssql Transaction có .request(), sinhSoPhieu chỉ gọi nguon.request()).
           Trước đây cấp qua `pool` = KẾT NỐI KHÁC: phiếu LÃI vừa INSERT (chưa commit) giữ khoá trên PhieuChi
           ⇒ câu SELECT cấp số cho phiếu GỐC chờ khoá mãi ⇒ "Máy chủ không phản hồi sau 30 giây". Một phiếu
           (v11.19) không lộ vì cấp số xong mới INSERT; HAI phiếu (v11.25) là tự khoá. Cùng khuôn với
           banhang.js / nhapkho.js / kygui.js / nhaplai.js: số phiếu luôn cấp trong `tran`. */
        const soPhieu = await sinhSoPhieu(tx, 'PhieuChi', 'SoPhieu', 'PC');
        const kq = await new sql.Request(tx)
          .input('SoPhieu', sql.NVarChar, soPhieu).input('NgayChi', sql.Date, ngay)
          .input('Loai', sql.NVarChar, 'TraNoVay').input('Ten', sql.NVarChar, vay.TenKhoanVay)
          .input('TK', sql.Int, tk ? Number(tk) : null)
          .input('SoTien', sql.Decimal(18, 2), tien).input('HinhThuc', sql.NVarChar, hinhThuc)
          .input('DienGiai', sql.NVarChar, dienGiai.slice(0, 500)).input('Nguoi', sql.Int, req.session.user.userId)
          .input('TKNH', sql.Int, tknh)
          .query(`INSERT INTO PhieuChi (SoPhieu, NgayChi, LoaiDoiTuong, TenDoiTuong, TaiKhoanID, SoTien, HinhThuc,
                    DienGiai, NguoiTaoID${coNH ? ', TaiKhoanNHID' : ''})
                  OUTPUT INSERTED.PhieuChiID
                  VALUES (@SoPhieu, @NgayChi, @Loai, @Ten, @TK, @SoTien, @HinhThuc,
                    @DienGiai, @Nguoi${coNH ? ', @TKNH' : ''})`);
        return { soPhieu, phieuChiID: kq.recordset[0].PhieuChiID, soTien: tien };
      };
      const phieu = [];
      let pcLai = null, pcGoc = null;
      if (tach && tongLai > 0 && tongGoc > 0) {
        const a = await ghiPC(tongLai, b.taiKhoanId, `Trả LÃI vay "${vay.TenKhoanVay}" — ${moTaKy} · lãi ${vnd(tongLai)}${duoi}`);
        const g = await ghiPC(tongGoc, b.taiKhoanGocId, `Trả GỐC vay "${vay.TenKhoanVay}" — ${moTaKy} · gốc ${vnd(tongGoc)}${duoi}`);
        pcLai = a.phieuChiID; pcGoc = g.phieuChiID;
        phieu.push(Object.assign({ phan: 'lai' }, a), Object.assign({ phan: 'goc' }, g));
      } else {
        const chiLai = tongLai > 0 && !(tongGoc > 0), chiGoc = tongGoc > 0 && !(tongLai > 0);
        const p = await ghiPC(tong, chiGoc ? b.taiKhoanGocId : b.taiKhoanId,
          `Trả ${chiLai ? 'LÃI' : chiGoc ? 'GỐC' : 'nợ'} vay "${vay.TenKhoanVay}" — ${moTaKy}`
          + (tongLai > 0 ? ` · lãi ${vnd(tongLai)}` : '') + (tongGoc > 0 ? ` · gốc ${vnd(tongGoc)}` : '')
          + (!tach && tongLai > 0 && tongGoc > 0 ? ' (chưa chạy migration_v935 nên chưa tách lãi/gốc)' : '') + duoi);
        if (tongLai > 0) pcLai = p.phieuChiID;
        if (tongGoc > 0) pcGoc = p.phieuChiID;
        phieu.push(Object.assign({ phan: chiLai ? 'lai' : chiGoc ? 'goc' : 'cahai' }, p));
      }
      /* (d) đánh dấu từng kỳ — phần nào nối tới phiếu của phần đó. DaTra = cả hai đã trả, do mã đặt.
         PhieuChiID (cột v933 cũ) = phiếu lãi nếu có, không thì phiếu gốc. */
      for (const d of dong) {
        const setLai = d.traLai ? (tach ? 'DaTraLai=1, PhieuChiLaiID=@pcLai, ' : '') : '';
        const setGoc = d.traGoc ? (tach ? 'DaTraGoc=1, PhieuChiGocID=@pcGoc, ' : '') : '';
        const daTraCaHai = tach
          ? `CASE WHEN ${d.traLai ? '1' : 'DaTraLai'} = 1 AND ${d.traGoc ? '1' : 'DaTraGoc'} = 1 THEN 1 ELSE 0 END`
          : '1';
        await new sql.Request(tx).input('k', sql.Int, d.k.KyTraID)
          .input('pcLai', sql.Int, pcLai).input('pcGoc', sql.Int, pcGoc).input('pc', sql.Int, pcLai || pcGoc)
          .input('ngay', sql.Date, ngay)
          .query(`UPDATE KhoanVayKyTra SET ${setLai}${setGoc}DaTra=${daTraCaHai}, NgayTra=@ngay, PhieuChiID=@pc, UpdatedAt=SYSDATETIME()
                  WHERE KyTraID=@k`);
      }
      /* (e) v11.22: trả xong kỳ cuối ⇒ bìa khoản vay tự sang 'Đã tất toán'. */
      const trangThai = await dongBoTrangThai(tx, id, tach);
      await tx.commit();
      res.json({ success: true, data: { phieu, soPhieu: phieu.map(p => p.soPhieu).join(' + '), soTien: tong, lai: tongLai, goc: tongGoc, soKy: dong.length, trangThai } });
    } catch (e) { try { await tx.rollback(); } catch (e2) { /* đã rollback */ } throw e; }
  } catch (e) {
    if (e && e.nguoiDung) return res.status(400).json({ success: false, message: e.message });
    console.error('[khoanvay tra]', e); res.status(500).json({ success: false, message: e.message });
  }
});

/* ================================================================================================
   9. BỎ ĐÁNH DẤU ĐÃ TRẢ — theo PHIẾU CHI: gỡ dấu ở mọi kỳ phiếu đó đã trả, rồi xoá phiếu.
   Để lại phiếu chi mồ côi là quỹ thiếu tiền mà sổ vay bảo chưa trả.
   ================================================================================================ */
router.delete('/:id(\\d+)/tra/:pcId(\\d+)', requireAuth, requirePermission('SOQUY', 'delete'), requireChucNang('SOQUY', 'khoanvay'), async (req, res) => {
  const id = parseInt(req.params.id, 10), pcId = parseInt(req.params.pcId, 10);
  const pool = await getPool();
  if (!(await canBang(pool, res))) return;
  try {
    const tach = await coTach(pool);
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const r = await new sql.Request(tx).input('pc', sql.Int, pcId).input('id', sql.Int, id).query(tach
        ? `UPDATE KhoanVayKyTra SET
             DaTraLai = CASE WHEN PhieuChiLaiID=@pc THEN 0 ELSE DaTraLai END,
             PhieuChiLaiID = CASE WHEN PhieuChiLaiID=@pc THEN NULL ELSE PhieuChiLaiID END,
             DaTraGoc = CASE WHEN PhieuChiGocID=@pc THEN 0 ELSE DaTraGoc END,
             PhieuChiGocID = CASE WHEN PhieuChiGocID=@pc THEN NULL ELSE PhieuChiGocID END,
             DaTra = 0, NgayTra = NULL, PhieuChiID = CASE WHEN PhieuChiID=@pc THEN NULL ELSE PhieuChiID END,
             UpdatedAt = SYSDATETIME()
           WHERE KhoanVayID=@id AND (PhieuChiLaiID=@pc OR PhieuChiGocID=@pc OR PhieuChiID=@pc)`
        : `UPDATE KhoanVayKyTra SET DaTra=0, NgayTra=NULL, PhieuChiID=NULL, UpdatedAt=SYSDATETIME()
           WHERE KhoanVayID=@id AND PhieuChiID=@pc`);
      if (!r.rowsAffected[0]) throw Object.assign(new Error('Phiếu chi này không trả cho kỳ nào của khoản vay.'), { nguoiDung: true });
      await new sql.Request(tx).input('pc', sql.Int, pcId).query('DELETE FROM PhieuChi WHERE PhieuChiID=@pc');
      /* v11.22: gỡ một kỳ của khoản đã tất toán ⇒ tự quay về 'Đang vay'. */
      const trangThai = await dongBoTrangThai(tx, id, tach);
      await tx.commit();
      res.json({ success: true, data: { soKyGo: r.rowsAffected[0], trangThai } });
    } catch (e) { try { await tx.rollback(); } catch (e2) { /* đã rollback */ } throw e; }
  } catch (e) {
    if (e && e.nguoiDung) return res.status(400).json({ success: false, message: e.message });
    console.error('[khoanvay bo tra]', e); res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = router;
/* congno.js (phiếu thu "thu từ vay") và utils/nhacKhoanVay.js dùng lại — gắn lên router, không đổi kiểu export. */
module.exports.taoKhoanVay = taoKhoanVay;
module.exports.docKy = docKy;
module.exports.tomTat = tomTat;
module.exports.dongBoTrangThaiTatCa = dongBoTrangThaiTatCa;   // v11.24: server.js gọi một lượt lúc khởi động
