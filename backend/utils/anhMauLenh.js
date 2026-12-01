/* ================================================================================================
   anhMauLenh.js — v10.44. ẢNH SẢN PHẨM THEO TỪNG MÀU CỦA MỘT LỆNH SX — MỘT công thức, ba chỗ dùng.

   Nguyen 1/12: ghi sản lượng theo lệnh thì tải ảnh từng màu (+ thêm màu); phiếu nhập kho gắn lệnh và
   form Thẻ kho tự nhảy tên/mã/ảnh theo màu. Hai nguồn ảnh của một lệnh:
     (1) DonHangAnhMau (migration_v918) — ảnh sản phẩm theo màu, ghi từ màn Ghi sản lượng. ƯU TIÊN.
     (2) DonHangChiTietVai.AnhMau (Kieu = 'Chính') — ảnh ở dòng VẢI của form Ra lệnh SX (v5.2). Dự phòng.
   Màu của lệnh = HỢP hai nguồn (màu có ở dòng vải nhưng chưa có ảnh vẫn liệt kê, LinkAnh null — để màn
   sản lượng hiện ra cho người dùng tải ảnh vào). Chưa chạy v918 thì chỉ còn nguồn (2), không lỗi.

   Mã hàng / tên hàng cho thẻ kho (Nguyen 1/12): MaSanPham = mã hàng thẻ kho; TenSanPhamTem (tên trên tem,
   đặt ở Đơn giá công đoạn may) = tên hàng; thiếu thì lùi về TenSanPham của lệnh.
   ================================================================================================ */
'use strict';
const { sql } = require('../db');
const anhLenhSX = require('./anhLenhSX');

let _coBang = false;   // chỉ nhớ khi ĐÃ có — chạy migration xong không phải restart
async function coBang(pool) {
  if (!_coBang) {
    const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.DonHangAnhMau', 'U') AS id`)).recordset[0];
    _coBang = !!(r && r.id != null);
    if (_coBang) anhLenhSX.datCoAnhMau(true);   // từ đây cột ảnh của các bảng danh sách lệnh lùi thêm được về ảnh màu
  }
  return _coBang;
}
/* v10.44b: cột DonHangSanXuat.TenHoaDonSP (tên viết hóa đơn của sản phẩm — ô thứ ba, đồng bộ với Danh mục › Hàng hóa).
   Cùng migration_v918 nhưng dò RIÊNG: ai đó chạy nửa file vẫn chạy đúng phần còn lại. Chỉ nhớ khi ĐÃ có. */
let _coTenHDSP = false;
async function coCotTenHoaDonSP(pool) {
  if (!_coTenHDSP) {
    const r = (await pool.request().query(`SELECT COL_LENGTH('dbo.DonHangSanXuat', 'TenHoaDonSP') AS c`)).recordset[0];
    _coTenHDSP = !!(r && r.c != null);
  }
  return _coTenHDSP;
}

/* Màu + ảnh của một lệnh: [{ MauSacID, TenMau, LinkAnh, Nguon: 'lenh' | 'vai' | null, ThuTu }]
   — thứ tự: màu có ảnh ở DonHangAnhMau theo ThuTu, rồi màu vải chưa có ảnh. */
async function anhMauCuaLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return [];
  const co = await coBang(pool);
  const r = await pool.request().input('id', sql.Int, id).query(`
    SELECT ms.MauSacID, ms.TenMau,
           ${co ? 'a.LinkAnh AS AnhLenh, a.ThuTu AS ThuTuLenh,' : 'CAST(NULL AS NVARCHAR(500)) AS AnhLenh, CAST(NULL AS INT) AS ThuTuLenh,'}
           v.AnhVai
    FROM (
      ${co ? 'SELECT MauSacID FROM DonHangAnhMau WHERE DonHangID = @id UNION' : ''}
      SELECT DISTINCT ct.MauSacID FROM DonHangChiTietVai ct WHERE ct.DonHangID = @id AND ct.Kieu = N'Chính' AND ct.MauSacID IS NOT NULL
    ) m
    JOIN MauSac ms ON ms.MauSacID = m.MauSacID
    ${co ? 'LEFT JOIN DonHangAnhMau a ON a.DonHangID = @id AND a.MauSacID = m.MauSacID' : ''}
    OUTER APPLY (SELECT TOP 1 ct2.AnhMau AS AnhVai FROM DonHangChiTietVai ct2
                 WHERE ct2.DonHangID = @id AND ct2.MauSacID = m.MauSacID AND ct2.Kieu = N'Chính'
                   AND ct2.AnhMau IS NOT NULL AND LTRIM(RTRIM(ct2.AnhMau)) <> '' ORDER BY ct2.ID) v
    ORDER BY ${co ? 'CASE WHEN a.LinkAnh IS NOT NULL THEN 0 ELSE 1 END, a.ThuTu, ' : ''}ms.TenMau`);
  /* ⚠️ ORDER BY KHÔNG được có hằng số (0 = vị trí cột ⇒ Msg 108; CASE toàn hằng ⇒ Msg 408) — nhánh chưa có bảng chỉ sắp theo tên màu (rà chéo 1/12). */
  return r.recordset.map((x, i) => ({
    MauSacID: Number(x.MauSacID), TenMau: x.TenMau,
    LinkAnh: x.AnhLenh || x.AnhVai || null,
    Nguon: x.AnhLenh ? 'lenh' : (x.AnhVai ? 'vai' : null),
    ThuTu: x.ThuTuLenh != null ? Number(x.ThuTuLenh) : i
  }));
}

/* Ghi lại TOÀN BỘ ảnh theo màu của một lệnh từ màn sản lượng: rows = [{ mauSacId | tenMau, linkAnh }].
   Dòng có ảnh → upsert; màu đang có ở DonHangAnhMau mà không còn trong rows → xoá (chỉ bảng này, KHÔNG đụng
   dòng vải). tenMau chưa có trong danh mục → tạo màu (MaMau = chính tên, cắt 30 — y hệt nhapkho.timHoacTaoMau). */
async function luuAnhMauLenh(pool, donHangId, rows, userId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) throw new Error('Thiếu lệnh sản xuất.');
  if (!(await coBang(pool))) throw new Error('Chưa chạy database\\migration_v918.sql (bảng DonHangAnhMau) — chưa lưu ảnh theo màu được.');
  const ds = Array.isArray(rows) ? rows : [];
  const giu = new Set();
  let thuTu = 0, soGhi = 0;
  for (const r of ds) {
    const link = String((r && r.linkAnh) || '').trim();
    if (!link) continue;
    if (!/^\/uploads\/[^\s/]+$/.test(link)) throw new Error('Đường dẫn ảnh không hợp lệ: ' + link.slice(0, 60));
    let msId = parseInt(r.mauSacId, 10) || 0;
    if (!msId) {
      const ten = String(r.tenMau || '').trim();
      if (!ten) throw new Error('Dòng ảnh chưa chọn màu.');
      msId = await timHoacTaoMau(pool, ten);
    }
    if (giu.has(msId)) throw new Error('Màu bị lặp — mỗi màu chỉ một ảnh.');
    giu.add(msId);
    await pool.request().input('d', sql.Int, id).input('m', sql.Int, msId).input('a', sql.NVarChar(500), link).input('t', sql.Int, thuTu++).input('u', sql.Int, userId || null)
      .query(`UPDATE DonHangAnhMau SET LinkAnh = @a, ThuTu = @t, UpdatedAt = SYSDATETIME() WHERE DonHangID = @d AND MauSacID = @m;
              IF @@ROWCOUNT = 0 INSERT INTO DonHangAnhMau (DonHangID, MauSacID, LinkAnh, ThuTu, NguoiTaoID) VALUES (@d, @m, @a, @t, @u);`);
    soGhi++;
  }
  const rq = pool.request().input('d', sql.Int, id);
  const ids = [...giu];
  ids.forEach((m, i) => rq.input('g' + i, sql.Int, m));
  const xoa = await rq.query(`DELETE FROM DonHangAnhMau WHERE DonHangID = @d${ids.length ? ' AND MauSacID NOT IN (' + ids.map((x, i) => '@g' + i).join(',') + ')' : ''}`);
  return { soMau: soGhi, soXoa: xoa.rowsAffected && xoa.rowsAffected[0] ? xoa.rowsAffected[0] : 0 };
}

async function timHoacTaoMau(pool, ten) {
  const co = (await pool.request().input('t', sql.NVarChar, ten).query('SELECT MauSacID FROM MauSac WHERE TenMau = @t')).recordset[0];
  if (co) return Number(co.MauSacID);
  let ma = ten.slice(0, 30), i = 1;
  while ((await pool.request().input('m', sql.NVarChar, ma).query('SELECT 1 AS x FROM MauSac WHERE MaMau = @m')).recordset[0]) { i++; ma = (ten.slice(0, 28) + i).slice(0, 30); }
  return Number((await pool.request().input('MaMau', sql.NVarChar, ma).input('TenMau', sql.NVarChar, ten)
    .query('INSERT INTO MauSac (MaMau, TenMau) OUTPUT INSERTED.MauSacID VALUES (@MaMau, @TenMau)')).recordset[0].MauSacID);
}

/* Gợi ý mã hàng / tên hàng / ảnh của lệnh cho phiếu nhập kho và form thẻ kho (một chỗ, hai màn).
   Thẻ kho đã có (MaHang = MaSanPham, hoặc TheKhoHangHoa.DonHangID = lệnh) thì trả luôn mã đó + ảnh màu
   đang có trong thẻ kho (ưu tiên hơn ảnh lệnh — không ghi đè ảnh người ta đã chỉnh). */
async function goiYTheKhoTuLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  const coHDSP = await coCotTenHoaDonSP(pool);
  const d = (await pool.request().input('id', sql.Int, id)
    .query(`SELECT DonHangID, MaDH, TenSanPham, TenSanPhamTem, MaSanPham, AnhSanPham${coHDSP ? ', TenHoaDonSP' : ''} FROM DonHangSanXuat WHERE DonHangID = @id`)).recordset[0];
  if (!d) return null;
  const maSP = String(d.MaSanPham || '').trim().toUpperCase();
  /* v7.46: TheKhoHangHoa.TenHoaDon đến từ migration_v690 — dùng LẠI bản dò có sẵn (utils/maHangCapNhat), không viết hàm thứ hai. */
  const coHDThe = await require('./maHangCapNhat').coCotTenHoaDon(pool).catch(() => false);
  const cotThe = `MaHangID, MaHang, TenHang, AnhDaiDien, LoaiRi, DonViCoBan, DonViQuyDoi${coHDThe ? ', TenHoaDon' : ', CAST(NULL AS NVARCHAR(255)) AS TenHoaDon'}`;
  let the = null;
  if (maSP) the = (await pool.request().input('m', sql.NVarChar, maSP)
    .query(`SELECT ${cotThe} FROM TheKhoHangHoa WHERE MaHang = @m`)).recordset[0] || null;
  if (!the) the = (await pool.request().input('id', sql.Int, id)
    .query(`SELECT TOP 1 ${cotThe} FROM TheKhoHangHoa WHERE DonHangID = @id ORDER BY MaHangID DESC`)).recordset[0] || null;
  const mau = await anhMauCuaLenh(pool, id);
  let anhThe = {};
  if (the) {
    const r = await pool.request().input('h', sql.Int, the.MaHangID).query('SELECT MauSacID, LinkAnh FROM TheKhoChiTietMau WHERE MaHangID = @h');
    r.recordset.forEach(x => { if (x.LinkAnh) anhThe[Number(x.MauSacID)] = x.LinkAnh; });
  }
  const mauRa = mau.map(m => ({ MauSacID: m.MauSacID, TenMau: m.TenMau, LinkAnh: anhThe[m.MauSacID] || m.LinkAnh || null, NguonAnh: anhThe[m.MauSacID] ? 'thekho' : m.Nguon }));
  const anhDauTien = (mauRa.find(m => m.LinkAnh) || {}).LinkAnh || null;
  return {
    donHangId: id, maDH: d.MaDH,
    maHang: the ? the.MaHang : (maSP || null), maHangId: the ? Number(the.MaHangID) : null, daCoTheKho: !!the,
    tenHang: the ? the.TenHang : (String(d.TenSanPhamTem || '').trim() || d.TenSanPham),
    /* v10.44b: TÊN VIẾT HÓA ĐƠN (ô thứ ba, đồng bộ với Danh mục › Hàng hóa) — thẻ kho đã khai thì giữ của thẻ kho
       (luật v6.99: phiếu nhập không sửa mã đã có), chưa có thì lấy của lệnh; cả hai trống = hóa đơn lấy Tên hàng. */
    tenHoaDon: (the && the.TenHoaDon) || (coHDSP ? (d.TenHoaDonSP || null) : null),
    tenSanPhamTem: d.TenSanPhamTem || null, tenSanPham: d.TenSanPham, maSanPham: d.MaSanPham || null,
    tenHoaDonSP: coHDSP ? (d.TenHoaDonSP || null) : null,
    loaiRi: the ? the.LoaiRi : null, donViCoBan: the ? the.DonViCoBan : null, donViQuyDoi: the ? the.DonViQuyDoi : null,
    anhDaiDien: (the && the.AnhDaiDien) || anhDauTien || d.AnhSanPham || null,
    mau: mauRa
  };
}

module.exports = { coBang, coCotTenHoaDonSP, anhMauCuaLenh, luuAnhMauLenh, goiYTheKhoTuLenh, timHoacTaoMau };
