/* ================================================================================================
   viTriKho.js — v11.74. VỊ TRÍ TRONG KHO (dãy / kệ / ô) CỦA MÃ HÀNG — MỘT luật, ba màn dùng.

   Nguyen 30/12/2026: "thẻ kho hàng hóa thêm cột vị trí dãy hàng. tôi sẽ đưa sơ đồ lên để đánh dấu vị trí" (v11.73),
   rồi: "vị trí theo mã hàng, vị trí nhập khi công đoạn kho nhập ở ghi tiến độ nhập vào" (v11.74).

   Hai cột (database/migration_v944.sql):
     TheKhoHangHoa.ViTriKho   — vị trí HIỆN TẠI của mã hàng: nguồn duy nhất cho màn Thẻ kho và sơ đồ kho (bước 2).
     DonHangSanXuat.ViTriKho  — vị trí ghi ở công đoạn Kho nhập của LỆNH. Cần vì lúc ghi Kho nhập, mã hàng có thể
                                CHƯA có thẻ kho (phiếu nhập kho lập sau mới sinh mã): giữ ở lệnh, phiếu nhập kho sinh
                                thẻ kho xong thì chép sang (dongBoTuLenh). Thẻ kho đã có thì ghi thẳng cả hai.
   Đọc cho form Kho nhập: thẻ kho (nếu có) > lệnh. Ghi từ Kho nhập: rỗng = KHÔNG đụng (xoá thì xoá ở màn Thẻ kho).
   "Thẻ kho của lệnh" = ĐÚNG luật anhMauLenh.goiYTheKhoTuLenh (v10.44): MaHang = DonHangSanXuat.MaSanPham, không có
   thì TOP 1 TheKhoHangHoa.DonHangID = lệnh. anhMauLenh gọi lại timTheKhoCuaLenh ở đây — không còn hai bản (§0.2).
   Dò cột TRƯỚC khi đọc/ghi (§0.1-3); chỉ cache khi ĐÃ CÓ cột — chạy migration sau pm2 restart vẫn nhận ra.
   Mọi chuỗi vị trí qua chuanViTriKho: gọt khoảng trắng thừa, ≤ 100 ký tự, rỗng = NULL — sơ đồ kho gắn toạ độ theo
   đúng chuỗi này nên "Dãy A - Kệ 3" và "Dãy A  -  Kệ 3 " phải là MỘT chỗ.
   🔴 Hàm ghi KHÔNG ném lỗi SQL ra người dùng: thiếu cột thì trả thieuCot để màn hình nói phải chạy migration nào.
   ================================================================================================ */
'use strict';
const { sql } = require('../db');

const MIGRATION = 'database\\migration_v944.sql';

let _coThe = false, _coLenh = false;
async function coCot(pool, bang, cot) {
  try {
    const r = (await pool.request().query(`SELECT COL_LENGTH('${bang}','${cot}') AS c`)).recordset[0] || {};
    return r.c != null;
  } catch (e) { return false; }
}
async function coCotViTriKho(pool) { if (!_coThe) _coThe = await coCot(pool, 'TheKhoHangHoa', 'ViTriKho'); return _coThe; }
async function coCotViTriKhoLenh(pool) { if (!_coLenh) _coLenh = await coCot(pool, 'DonHangSanXuat', 'ViTriKho'); return _coLenh; }

function chuanViTriKho(v) {
  const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, 100) : null;
}

/* Thẻ kho của một lệnh SX (luật v10.44, MỘT chỗ). `cot` = cột muốn lấy (mặc định MaHangID, MaHang);
   `maSP` = MaSanPham đã biết (chuỗi, kể cả '') để khỏi hỏi lại lệnh — undefined thì tự đọc. */
async function timTheKhoCuaLenh(pool, donHangId, cot, maSP) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return null;
  const cotThe = cot || 'MaHangID, MaHang';
  if (maSP === undefined) {
    const d = (await pool.request().input('id', sql.Int, id).query('SELECT MaSanPham FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
    if (!d) return null;
    maSP = d.MaSanPham;
  }
  const ma = String(maSP || '').trim().toUpperCase();
  let the = null;
  if (ma) the = (await pool.request().input('m', sql.NVarChar, ma)
    .query(`SELECT ${cotThe} FROM TheKhoHangHoa WHERE MaHang = @m`)).recordset[0] || null;
  if (!the) the = (await pool.request().input('id', sql.Int, id)
    .query(`SELECT TOP 1 ${cotThe} FROM TheKhoHangHoa WHERE DonHangID = @id ORDER BY MaHangID DESC`)).recordset[0] || null;
  /* v11.75 (Nguyen 30/12: "sao lại lệch như này" — lệnh DH2611145 không có MaSanPham, mã BC27CT05D sinh từ phiếu NK260368):
     NGUỒN THỨ BA = mã hàng trên phiếu nhập kho (từ SX, chưa huỷ) gần nhất của lệnh. Mã sinh từ phiếu mà không được ghi
     ngược về lệnh vẫn tìm ra thẻ kho — cùng mối nối mà cột "Nguồn hàng" ở Thẻ kho đang dùng (layNguonHangTheoMaHang).
     Nhờ vậy form phiếu nhập lần 2 gợi ý đúng mã cũ (goiYTheKhoTuLenh gọi hàm này), vị trí kho ghi đúng thẻ kho. */
  if (!the) the = (await pool.request().input('id', sql.Int, id)
    .query(`SELECT ${cotThe} FROM TheKhoHangHoa WHERE MaHangID = (
              SELECT TOP 1 ct.MaHangID FROM PhieuNhapKhoHang p
              JOIN PhieuNhapKhoHangChiTiet ct ON ct.PhieuNKID = p.PhieuNKID
              WHERE p.DonHangID = @id AND p.TrangThai <> N'Đã hủy' AND ct.MaHangID IS NOT NULL
              ORDER BY p.NgayNhap DESC, p.PhieuNKID DESC, ct.ID)`)).recordset[0] || null;
  return the;
}

/* Vị trí đã dùng (thẻ kho ∪ lệnh) — gợi ý để gõ THỐNG NHẤT. */
async function dsViTriKhoDaDung(pool) {
  const ra = new Set();
  const gom = (rows) => rows.forEach(r => { const v = chuanViTriKho(r.ViTriKho); if (v) ra.add(v); });
  if (await coCotViTriKho(pool)) gom((await pool.request().query('SELECT DISTINCT ViTriKho FROM TheKhoHangHoa WHERE ViTriKho IS NOT NULL')).recordset);
  if (await coCotViTriKhoLenh(pool)) gom((await pool.request().query('SELECT DISTINCT ViTriKho FROM DonHangSanXuat WHERE ViTriKho IS NOT NULL')).recordset);
  return [...ra].sort((a, b) => a.localeCompare(b, 'vi'));
}

/* Cho form Ghi tiến độ (công đoạn Kho nhập): vị trí hiện có + thẻ kho của lệnh + gợi ý + cờ cột. */
async function viTriKhoCuaLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  const coThe = await coCotViTriKho(pool), coLenh = await coCotViTriKhoLenh(pool);
  const the = await timTheKhoCuaLenh(pool, id, coThe ? 'MaHangID, MaHang, ViTriKho' : 'MaHangID, MaHang');
  let cuaLenh = null;
  if (coLenh) {
    const r = (await pool.request().input('id', sql.Int, id || 0).query('SELECT ViTriKho FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
    cuaLenh = r ? chuanViTriKho(r.ViTriKho) : null;
  }
  return {
    coCot: coThe && coLenh, coCotTheKho: coThe, coCotLenh: coLenh,
    theKho: the ? { MaHangID: Number(the.MaHangID), MaHang: the.MaHang } : null,
    hienTai: (the && coThe ? chuanViTriKho(the.ViTriKho) : null) || cuaLenh || null,
    cuaLenh,
    goiY: await dsViTriKhoDaDung(pool)
  };
}

/* GHI từ công đoạn Kho nhập: vào lệnh (nếu có cột) + vào thẻ kho của lệnh (nếu có cột và đã có thẻ kho).
   Rỗng = không đụng. Trả { viTri, lenh, theKho, thieuCot } — route gom vào thông báo, không ném lỗi. */
async function ghiViTriKhoNhap(pool, donHangId, vao) {
  const viTri = chuanViTriKho(vao);
  const kq = { viTri, lenh: false, theKho: null, thieuCot: [] };
  if (!viTri) return kq;
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return kq;
  if (await coCotViTriKhoLenh(pool)) {
    await pool.request().input('id', sql.Int, id).input('v', sql.NVarChar, viTri).query('UPDATE DonHangSanXuat SET ViTriKho = @v WHERE DonHangID = @id');
    kq.lenh = true;
  } else kq.thieuCot.push('DonHangSanXuat.ViTriKho');
  if (await coCotViTriKho(pool)) {
    const the = await timTheKhoCuaLenh(pool, id);
    if (the) {
      await pool.request().input('h', sql.Int, the.MaHangID).input('v', sql.NVarChar, viTri).query('UPDATE TheKhoHangHoa SET ViTriKho = @v WHERE MaHangID = @h');
      kq.theKho = { MaHangID: Number(the.MaHangID), MaHang: the.MaHang };
    }
  } else kq.thieuCot.push('TheKhoHangHoa.ViTriKho');
  return kq;
}

/* Phiếu nhập kho vừa lưu cho lệnh: thẻ kho của lệnh CHƯA có vị trí mà lệnh có ⇒ chép sang.
   KHÔNG ghi đè vị trí người ta đã khai ở thẻ kho. Trả { MaHang, viTri } khi có chép, null khi không. */
async function dongBoTuLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0) || !await coCotViTriKho(pool) || !await coCotViTriKhoLenh(pool)) return null;
  const r = (await pool.request().input('id', sql.Int, id).query('SELECT ViTriKho FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
  const viTri = r ? chuanViTriKho(r.ViTriKho) : null;
  if (!viTri) return null;
  const the = await timTheKhoCuaLenh(pool, id, 'MaHangID, MaHang, ViTriKho');
  if (!the || chuanViTriKho(the.ViTriKho)) return null;
  await pool.request().input('h', sql.Int, the.MaHangID).input('v', sql.NVarChar, viTri).query('UPDATE TheKhoHangHoa SET ViTriKho = @v WHERE MaHangID = @h');
  return { MaHang: the.MaHang, viTri };
}

module.exports = { MIGRATION, coCotViTriKho, coCotViTriKhoLenh, chuanViTriKho, timTheKhoCuaLenh, dsViTriKhoDaDung, viTriKhoCuaLenh, ghiViTriKhoNhap, dongBoTuLenh };
