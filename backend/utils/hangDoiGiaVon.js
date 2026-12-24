/* ================================================================================================
   hangDoiGiaVon.js — v10.77. TỰ ĐỘNG NẠP LẠI GIÁ VỐN KHI GIÁ THÀNH ĐỔI.

   Nguyen 7/12/2026: *"Phần nạp giá thành vào giá vốn để tự động cập nhật khi có thay đổi giá thành."*

   ------------------------------------------------------------------------------------------------
   VẤN ĐỀ
   ------------------------------------------------------------------------------------------------
   `napGiaVonTuLenhSX()` (v8.90) chỉ chạy ở 6 chỗ, tất cả đều là "vừa có hàng vào kho" hoặc "vừa rời
   QC": lưu/sửa/huỷ/xoá phiếu nhập kho, ghi tiến độ qua QC, và nút Chốt bấm tay. Sau đó sửa BẤT KỲ
   chi phí nào — đơn giá vải, sổ cắt, đơn giá gia công / công đoạn may / in thêu, chi phí chung —
   giá vốn trong kho vẫn giữ số cũ. Màn giá thành có cảnh báo "tính lại bây giờ ra X", nhưng phải có
   người bấm.

   ------------------------------------------------------------------------------------------------
   VÌ SAO LÀ HÀNG ĐỢI, KHÔNG GỌI THẲNG
   ------------------------------------------------------------------------------------------------
   `tinhGiaThanh()` chạy ~8 câu SQL cho MỘT lệnh. Gọi thẳng trong route thì:
     · sửa một dòng chi phí chung MẶC ĐỊNH là phải nạp lại HÀNG TRĂM lệnh ⇒ request treo vài phút;
     · lưu tiến độ chậm thêm vài trăm ms mỗi lần, người dùng thấy "ứng dụng chậm đi";
     · lỗi ở bước nạp giá vốn làm hỏng luôn việc chính (CLAUDE.md §0.1-1).

   Nên mỗi route chỉ thêm **MỘT DÒNG** `hangDoiGiaVon.danhDau(donHangId)` — ghi tên vào sổ rồi đi
   tiếp. Worker chạy sau `TRE_MS` giây, gom nhiều lần sửa liên tiếp của cùng một lệnh thành MỘT lần
   tính (người dùng sửa 5 dòng chi phí = 1 lần nạp, không phải 5).

   ------------------------------------------------------------------------------------------------
   BỐN LUẬT AN TOÀN — đây là mã TỰ GHI VÀO TIỀN, không ai bấm nút
   ------------------------------------------------------------------------------------------------
   (1) CHỈ lệnh ĐÃ TỪNG nạp giá vốn (`DonHangSanXuat.GiaThanhChot IS NOT NULL`).
       Lần ĐẦU vẫn phải do phiếu nhập kho / rời QC / người bấm nút quyết định. Tự ý nạp giá vốn cho
       một lệnh chưa ai chốt bao giờ là vượt quyền.
   (2) Đi qua ĐÚNG `napGiaVonTuLenhSX()` — không viết đường ghi thứ hai (CLAUDE.md §0.2). Mọi luật
       của nó giữ nguyên: mẫu số phải là CÁI thật, "Khai tay" không bị đè, mã của lệnh khác không bị
       đè, nạp cho MỌI mã của cả lệnh.
   (3) Lệch dưới `NGUONG` đồng thì KHÔNG đụng gì — tránh ghi đè liên tục chỉ vì làm tròn, và tránh
       `GiaThanhChotNgay` nhảy mỗi nhịp làm mất dấu lần nạp thật.
   (4) KHÔNG BAO GIỜ ném lỗi ra ngoài. Hàng đợi hỏng thì chỉ mất việc tự động, không được làm sập
       request đang chạy hay tiến trình máy chủ.

   Nhật ký 50 lần gần nhất giữ trong bộ nhớ để màn hình/route chẩn đoán đọc — KHÔNG ghi bảng mới.
   ================================================================================================ */
'use strict';
const { sql, getPool } = require('../db');

const CHO = new Set();        // DonHangID đang chờ xét
const CHO_MA = new Set();     // MaDH (chuỗi) — route chỉ biết mã, worker tra ra ID
const CHO_CAY = new Set();    // CayID vải — đổi đơn giá cây ⇒ mọi lệnh ĐÃ CẮT cây đó đổi giá thành
let hen = null;               // setTimeout đang hẹn
let dangChay = false;
const TRE_MS = 8000;          // gộp các lần sửa trong 8 giây thành một
const MOI_NHIP = 20;          // mỗi nhịp xét tối đa 20 lệnh rồi nhường tiến trình
const NGUONG = 1;             // lệch < 1đ coi như không đổi

const thongKe = { daXet: 0, daNap: 0, boQua: 0, loi: 0, lanCuoi: null, nhatKy: [] };
function ghiNhatKy(dong) {
  thongKe.nhatKy.unshift({ luc: new Date().toISOString(), dong });
  if (thongKe.nhatKy.length > 50) thongKe.nhatKy.length = 50;
}

function henNhip() {
  if (hen) return;
  hen = setTimeout(() => { hen = null; chay().catch(() => {}); }, TRE_MS);
  if (hen.unref) hen.unref();   // không giữ event loop — bộ kiểm / script ngắn vẫn thoát được
}

/* MỘT DÒNG để gọi từ route. Không async, không throw, không chờ. */
function danhDau(donHangId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return;
  CHO.add(id);
  henNhip();
}
function danhDauTheoMaDH(maDH) {
  const ma = String(maDH || '').trim();
  if (!ma || ma.length > 50) return;
  CHO_MA.add(ma);
  henNhip();
}
/* Đổi đơn giá / phí vận chuyển của MỘT CÂY VẢI ⇒ giá thành của MỌI lệnh đã cắt cây đó đổi theo.
   Route chỉ biết CayID, không biết lệnh nào — worker tra ngược qua sổ cắt. */
function danhDauTheoCay(cayId) {
  const id = parseInt(cayId, 10);
  if (!(id > 0)) return;
  CHO_CAY.add(id);
  henNhip();
}
/* Sửa / xoá một PHIẾU NHẬP VẢI đổi đơn giá của mọi cây trong phiếu ⇒ mọi lệnh đã cắt các cây đó.
   Chỉ ghi ý định vào hàng đợi; truy ngược chạy ở worker (`quyVeId`). */
const CHO_PNV = new Set();
function danhDauTheoPhieuNhapVai(phieuNhapId) {
  const id = parseInt(phieuNhapId, 10);
  if (!(id > 0)) return;
  CHO_PNV.add(id);
  henNhip();
}

/* ------------------------------------------------------------------------------------------------
   MIDDLEWARE DÙNG CHUNG — gắn MỘT DÒNG vào router nào ghi thứ ảnh hưởng chi phí lệnh SX.

   Vì sao là middleware chứ không gọi trong từng handler: riêng routes/qlsx.js đã có ~20 route ghi
   (sổ cắt, đơn giá may, hạng mục gia công, in thêu, phụ kiện, định mức, chỉ định vải, chi phí chung
   riêng…). Sửa 20 chỗ trong một file đang chạy thật là 20 cơ hội gõ nhầm, mà CLAUDE.md §0.1-5 bảo
   sửa TỐI THIỂU. Một middleware phủ hết, và tự phủ luôn route mới viết sau này.

   Chỉ đánh dấu khi ghi THÀNH CÔNG (`res.statusCode < 400`), và chạy trong `res.on('finish')` nên
   KHÔNG làm chậm một mili-giây nào của request.
   ---------------------------------------------------------------------------------------------- */
const MAU_MADH = /^\/?(?:orders|giathanh|chidinhvaisx|dinhmuc)\/([^/?]+)/;
function datTuYeuCau(req) {
  const b = (req && req.body) || {};
  const id = b.donHangId || b.DonHangID || b.donHangID || (req.params && req.params.donHangId);
  if (id) { danhDau(id); return; }
  const m = MAU_MADH.exec(String((req && req.url) || ''));
  if (m) { danhDauTheoMaDH(decodeURIComponent(m[1])); return; }
  const ma = b.maDH || b.MaDH || (req.params && req.params.maDH);
  if (ma) danhDauTheoMaDH(ma);
}
function middleware(rutTrich) {
  return function (req, res, next) {
    const m = String(req.method || '').toUpperCase();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return next();
    res.on('finish', () => {
      try {
        if (res.statusCode >= 400) return;          // ghi hỏng thì không có gì đổi
        if (typeof rutTrich === 'function') rutTrich(req, {
          danhDau, danhDauTheoMaDH, danhDauTheoCay, danhDauTheoPhieuNhapVai, danhDauMoiLenhDaChot,
          danhDauTuYeuCau: datTuYeuCau   // cách mặc định, để hàm rút trích riêng gọi lại được
        });
        else datTuYeuCau(req);
      } catch (e) { /* LUẬT (4): không bao giờ làm hỏng request đã trả xong */ }
    });
    next();
  };
}

/* Dùng cho thứ ảnh hưởng MỌI lệnh (chi phí chung MẶC ĐỊNH). Chỉ lấy lệnh đã từng chốt — luật (1). */
async function danhDauMoiLenhDaChot(pool) {
  try {
    const p = pool || await getPool();
    const co = (await p.request().query(`SELECT COL_LENGTH('DonHangSanXuat','GiaThanhChot') AS a`)).recordset[0];
    if (!co || co.a == null) return 0;    // chưa chạy migration_v882 ⇒ chưa có mốc ⇒ không có gì để nạp lại
    const ds = (await p.request().query(
      `SELECT DonHangID FROM DonHangSanXuat WHERE GiaThanhChot IS NOT NULL`)).recordset;
    ds.forEach(x => CHO.add(Number(x.DonHangID)));
    if (ds.length) { ghiNhatKy(`đánh dấu ${ds.length} lệnh đã chốt (chi phí chung mặc định đổi)`); henNhip(); }
    return ds.length;
  } catch (e) { console.error('[hangDoiGiaVon] danhDauMoiLenhDaChot: ' + e.message); return 0; }
}

/* ================================================================================================
   v11.10 — BÙ SỐ BÁO GIÁ CHO LỆNH CŨ  (Nguyen: *"phải tự động chứ"*)

   `GiaThanhCat` chỉ được ghi từ v11.09 trở đi, nên mọi lệnh đã có từ trước đều trống. Màn Danh sách
   Giá thành gọi hàm này một lần khi mở ⇒ hàng đợi tự nghiền hết ở nền, không ai phải bấm gì.

   🔴 `DA_THU` — CHỐNG XẾP HÀNG VÔ TẬN. Lệnh không có sổ cắt (hoặc chi phí bằng 0) thì
   `giaThanhCat1SP` mãi mãi là null ⇒ `GiaThanhCat` mãi mãi NULL ⇒ lần mở màn sau lại xếp hàng lại,
   mỗi lần 13 truy vấn mỗi lệnh, mãi mãi. Nhớ đã thử trong TIẾN TRÌNH (không đẻ cột CSDL để ghi một
   chuyện tạm): tính được thì cột hết NULL nên câu dưới tự bỏ qua; không tính được thì thôi, tới lần
   restart sau mới thử lại một lượt.
   ================================================================================================ */
const DA_THU = new Set();
async function danhDauThieuGiaThanhCat(pool) {
  try {
    const p = pool || await getPool();
    const co = (await p.request().query(`SELECT COL_LENGTH('DonHangSanXuat','GiaThanhCat') AS a`)).recordset[0];
    if (!co || co.a == null) return 0;    // chưa chạy migration_v934
    const ds = (await p.request().query(
      `SELECT DonHangID FROM DonHangSanXuat WHERE GiaThanhCat IS NULL`)).recordset;
    let them = 0;
    ds.forEach(x => {
      const id = Number(x.DonHangID);
      if (!(id > 0) || DA_THU.has(id)) return;
      DA_THU.add(id); CHO.add(id); them++;
    });
    if (them) { ghiNhatKy(`đánh dấu ${them} lệnh chưa có giá thành sổ cắt (bảng giá bán)`); henNhip(); }
    return them;
  } catch (e) { console.error('[hangDoiGiaVon] danhDauThieuGiaThanhCat: ' + e.message); return 0; }
}

async function motLenh(pool, id) {
  const d = (await pool.request().input('id', sql.Int, id)
    .query('SELECT MaDH, GiaThanhChot FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
  if (!d || !d.MaDH) return;

  /* require TRONG HÀM — routes/qlsx.js là module lớn và chính nó require util này ⇒ require ở đầu
     file là vòng phụ thuộc, lỗi hiện ra thành "tinhGiaThanh is not a function" rất khó lần
     (cùng lý do đã ghi trong giaVonLenhSX.js). */
  const { tinhGiaThanh, getOrderByMaDH, luuGiaThanhCat } = require('../routes/qlsx');
  if (typeof tinhGiaThanh !== 'function' || typeof getOrderByMaDH !== 'function') return;

  const order = await getOrderByMaDH(pool, d.MaDH);
  if (!order) return;
  const gt = await tinhGiaThanh(pool, order);
  /* ================================================================================================
     🔴 v11.10 (Nguyen 22/12/2026: *"Sao lại có giá thành / sổ cắt chưa tính. phải tự động chứ"*).

     GHI SỐ BÁO GIÁ CHO **MỌI** LỆNH, kể cả lệnh chưa từng chốt giá vốn.
     v11.09 đặt dòng này sau cổng gác "chưa từng chốt ⇒ return" nên lệnh chưa chốt KHÔNG BAO GIỜ
     được hàng đợi tính hộ — bảng giá cứ trống và bắt người dùng đi bấm từng lệnh. Sai: báo giá cần
     được NHẤT là lúc hàng chưa làm xong.
     ⚠️ Vì thế `motLenh` nay chạy `tinhGiaThanh` cho cả lệnh chưa chốt — tốn hơn trước. Chấp nhận
     được vì hàng đợi đã gộp 8 giây và mỗi nhịp tối đa 20 lệnh; đổi lại bảng giá tự tươi mỗi khi
     có ai sửa chi phí (middleware đã đánh dấu sẵn mọi route ghi).
     ⛔ Số này KHÔNG đi vào giá vốn — `napGiaVonTuLenhSX` bên dưới vẫn chỉ dùng `giaThanh1SP`.
     ================================================================================================ */
  if (typeof luuGiaThanhCat === 'function') await luuGiaThanhCat(pool, id, gt);

  /* 🔴 LUẬT (1) GIỮ NGUYÊN, chỉ DỜI XUỐNG đây: chưa từng chốt ⇒ KHÔNG tự ý nạp giá vốn. Lần ĐẦU
     vẫn phải do phiếu nhập kho / rời QC / người bấm nút quyết định — tự nạp là vượt quyền.
     Cũng rơi vào đây khi chưa chạy migration_v882 (không có cột ⇒ câu SELECT trên ném, bắt ở
     `chay()`). Dời xuống KHÔNG nới luật: vẫn đúng một điều kiện, chỉ khác là số BÁO GIÁ ở trên
     không còn bị nó chặn oan. */
  if (d.GiaThanhChot == null) { thongKe.boQua++; return; }
  /* LUẬT (2) nhắc lại ở đây để không phí một lượt ghi: mẫu số phải là CÁI thật.
     ⚠️ `giaThanh1SP` (KHÔNG phải `giaThanhCat1SP` của v10.76) — giá vốn vẫn chia QC/nhập kho. */
  if (!gt || gt.donViSLDungTinh !== 'Cái' || !(Number(gt.giaThanh1SP) > 0)) { thongKe.boQua++; return; }

  const moi = Number(gt.giaThanh1SP), cu = Number(d.GiaThanhChot);
  if (Math.abs(moi - cu) < NGUONG) { thongKe.boQua++; return; }   // LUẬT (3)

  const { napGiaVonTuLenhSX } = require('./giaVonLenhSX');
  const kq = await napGiaVonTuLenhSX(pool, id, null, null);
  thongKe.daNap++;
  ghiNhatKy(`${d.MaDH}: giá vốn ${cu.toLocaleString('vi-VN')} → ${moi.toLocaleString('vi-VN')} đ`
    + ` (cập nhật ${kq.capNhat || 0} mã${kq.boQua ? `, bỏ qua ${kq.boQua}` : ''}${kq.lyDo ? ` — ${kq.lyDo}` : ''})`);
}

/* Quy MaDH và CayID về DonHangID trước khi xét — làm ở worker, không làm trong request. */
async function quyVeId(pool) {
  if (CHO_MA.size) {
    const ds = Array.from(CHO_MA); CHO_MA.clear();
    for (const ma of ds) {
      try {
        const r = (await pool.request().input('m', sql.NVarChar(50), ma)
          .query('SELECT TOP 1 DonHangID FROM DonHangSanXuat WHERE MaDH = @m')).recordset[0];
        if (r && r.DonHangID) CHO.add(Number(r.DonHangID));
      } catch (e) { /* bỏ qua một mã hỏng, không làm chết nhịp */ }
    }
  }
  if (CHO_PNV.size) {
    const ds = Array.from(CHO_PNV); CHO_PNV.clear();
    for (const p of ds) {
      try {
        const r = (await pool.request().input('p', sql.Int, p)
          .query('SELECT CayID FROM VaiCay WHERE PhieuNhapID = @p')).recordset;
        r.forEach(x => CHO_CAY.add(Number(x.CayID)));
      } catch (e) { /* phiếu đã xoá / bảng lạ — bỏ qua */ }
    }
  }
  if (CHO_CAY.size) {
    const ds = Array.from(CHO_CAY); CHO_CAY.clear();
    for (const cay of ds) {
      try {
        const r = (await pool.request().input('c', sql.Int, cay).query(`
          SELECT DISTINCT td.DonHangID
          FROM TienDoCatChiTietCay c JOIN TienDoSanXuat td ON td.TienDoID = c.TienDoID
          WHERE c.CayID = @c AND td.DonHangID IS NOT NULL`)).recordset;
        r.forEach(x => CHO.add(Number(x.DonHangID)));
      } catch (e) { /* chưa có bảng sổ cắt / cây lạ — bỏ qua */ }
    }
  }
}

function conViec() { return CHO.size || CHO_MA.size || CHO_CAY.size || CHO_PNV.size; }

async function chay() {
  if (dangChay) { henNhip(); return; }
  if (!conViec()) return;
  dangChay = true;
  try {
    const pool = await getPool();
    await quyVeId(pool);
    const ids = Array.from(CHO).slice(0, MOI_NHIP);
    for (const id of ids) {
      CHO.delete(id);
      thongKe.daXet++;
      try { await motLenh(pool, id); }
      catch (e) { thongKe.loi++; console.error('[hangDoiGiaVon] lệnh #' + id + ': ' + e.message); }
    }
    thongKe.lanCuoi = new Date().toISOString();
  } catch (e) {
    /* LUẬT (4): CSDL chưa lên / mất kết nối — trả các id về hàng đợi rồi hẹn lại, không ném. */
    console.error('[hangDoiGiaVon] nhịp lỗi: ' + e.message);
  }
  dangChay = false;
  if (conViec()) henNhip();
}

/* Cho route chẩn đoán / nút "Nạp lại giá vốn ngay": chạy hết hàng đợi, không chờ hẹn giờ. */
async function chayNgay() {
  if (hen) { clearTimeout(hen); hen = null; }
  let vong = 0;
  while (conViec() && vong++ < 200) await chay();
  return trangThai();
}

function trangThai() {
  return { dangCho: CHO.size + CHO_MA.size + CHO_CAY.size + CHO_PNV.size, dangChay, daXet: thongKe.daXet,
    daNap: thongKe.daNap, boQua: thongKe.boQua, loi: thongKe.loi, lanCuoi: thongKe.lanCuoi,
    treMs: TRE_MS, nguong: NGUONG, nhatKy: thongKe.nhatKy.slice(0, 20) };
}

module.exports = { danhDau, danhDauTheoMaDH, danhDauTheoCay, danhDauTheoPhieuNhapVai,
  danhDauMoiLenhDaChot, danhDauThieuGiaThanhCat, middleware, chayNgay, trangThai, TRE_MS, NGUONG };
