const express = require('express');
const ExcelJS = require('exceljs'); // v5.17 (muc 1.2): xuat Excel "Báo giá Aloha" co dinh dang (font/border/merge) - xem migration_v517.sql
const sharp = require('sharp'); // v5.18 (muc 2.1.2): chuan hoa MOI dinh dang anh dai dien ve PNG truoc khi nhung vao Excel
const path = require('path'); // v5.18.1: doc file anh dai dien tu dia (xem anhToPngBuffer/UPLOAD_DIR ben duoi)
const fs = require('fs');
const bcrypt = require('bcryptjs');   // v5.63: băm mật khẩu TÀI KHOẢN KHÁCH (đặt hàng trên web công khai)
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang } = require('../middleware/auth');
// v6.23: TỒN KHẢ DỤNG = tồn kho − hàng đang giữ cho đơn khách đặt. Định nghĩa nằm ở routes/banhang.js
// (nơi giữ luồng bán hàng) để CHỈ CÓ 1 chỗ tính — đừng viết lại công thức này ở file khác.
const { layHangDangGiu } = require('./banhang');
const cayThanhPham = require('../utils/cayThanhPham');   // v8.93: luat "cay nao vao thanh pham" dung chung
/* v7.38: nguon "nhap lai" (hang khach tra) — chi de HIEN THI, khong duoc cong vao ton.
   Doc ghi chu dau utils/nhapLaiHangHoa.js truoc khi sua. */
const nhapLai = require('../utils/nhapLaiHangHoa');
// v7.46: mot ban do cot TheKhoHangHoa.TenHoaDon (migration_v690) dung chung cho moi route.
const { coCotTenHoaDon } = require('../utils/maHangCapNhat');
const { coCotAnTheKho } = require('../utils/theKhoMau');   // v7.85: cờ ẩn khỏi danh sách Thẻ kho
/* v8.70: MỘT bản công thức "%CK của mã X vào ngày Y" — dùng chung với routes/banhang.js. */
const { layKhuyenMaiTheoNgay } = require('../utils/khuyenMai');

const router = express.Router();

/* v10.49 — bảng GiaVonHangHoa (migration_v672). CHỈ nhớ khi ĐÃ có ⇒ chạy migration xong không phải
   restart pm2. Chưa có bảng thì cột Giá vốn ở Thẻ kho ẩn đi, màn vẫn chạy bình thường. */
let _coBangGV = false;
async function coBangGiaVonHangHoa(pool) {
  if (_coBangGV) return true;
  try {
    const r = (await pool.request().query("SELECT OBJECT_ID('dbo.GiaVonHangHoa', 'U') AS id")).recordset[0];
    _coBangGV = !!(r && r.id != null);
  } catch (e) { _coBangGV = false; }
  return _coBangGV;
}

/* ================================================================================================
   v5.64.1 — LƯỚI AN TOÀN CHO HANDLER ASYNC (bắt buộc, đừng gỡ).
   Express 4 KHÔNG bắt lỗi handler `async`: 1 câu SQL lỗi mà route không try/catch thì KHÔNG có phản
   hồi nào -> request treo -> giao diện trắng + "Máy chủ không phản hồi sau 30 giây".
   Đây đúng là lỗi vừa xảy ra ở GET /api/khohang/orders. Đoạn dưới bọc MỌI route trong file này để
   lỗi luôn được trả về dạng JSON kèm nguyên văn thông báo SQL (dễ chẩn đoán ngay trên màn hình).
   Xem thêm ghi chú cùng loại ở backend/routes/tailieukythuat.js.
   ================================================================================================ */
['get', 'post', 'put', 'delete'].forEach(method => {
  const original = router[method].bind(router);
  router[method] = function (path, ...handlers) {
    return original(path, ...handlers.map(h => {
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

// ============ DANH MUC CHO FORM ============
router.get('/danhmuc', requireAuth, requirePermission('KHOHANG', 'view'), async (req, res) => {
  const pool = await getPool();
  const [theKho, mauSac, nhomSanPham] = await Promise.all([
    pool.request().query('SELECT * FROM TheKhoDanhMuc ORDER BY TenTheKho'),
    pool.request().query('SELECT * FROM MauSac ORDER BY TenMau'),
    // v5.4: danh muc "Loai hang" (nhom san pham) - dung cho dropdown moi trong form The kho hang hoa.
    pool.request().query('SELECT * FROM DanhMucNhomSanPham ORDER BY TenNhom')
  ]);
  res.json({ success: true, data: { theKhoDanhMuc: theKho.recordset, mauSac: mauSac.recordset, nhomSanPham: nhomSanPham.recordset } });
});

// ============ DON HANG SAN XUAT (goi y khi tao The kho loai Nha san xuat) ============
// v5.4: chi liet ke don hang DA CO tien do o cong doan "Kho nhập" (moi co du lieu de goi y so nhap -
// xem getSoNhapTheoMau) VA CHUA duoc gan voi the kho nao (danh sach nay dung de chon khi TAO MOI - don
// da co the kho roi thi khong con can/duoc tao them, tranh tao trung). Di kem voi viec bo tu dong tao
// The kho o qlsx.js (xem comment tai POST /orders/:maDH/tiendo) - tao the kho gio la thao tac tuong minh.
router.get('/donhang', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT d.DonHangID, d.MaDH, d.TenSanPham
    FROM DonHangSanXuat d
    WHERE EXISTS (
      SELECT 1 FROM TienDoSanXuat td
      JOIN CongDoanSanXuat cd ON cd.StageID = td.StageID
      WHERE td.DonHangID = d.DonHangID AND cd.MaCongDoan = N'KN'
    )
    AND NOT EXISTS (SELECT 1 FROM TheKhoHangHoa h WHERE h.DonHangID = d.DonHangID)
    ORDER BY d.DonHangID DESC`);
  res.json({ success: true, data: result.recordset });
});

// Sinh ma hang duy nhat tu 1 ma goc: neu ma goc da ton tai trong TheKhoHangHoa.MaHang thi them dan
// hau to -2, -3... cho toi khi khong trung. Dung khi goi y ma hang cho The kho loai Nha san xuat.
async function generateUniqueMaHang(pool, baseCode) {
  const base = String(baseCode || '').trim();
  let candidate = base;
  let suffix = 2;
  while (true) {
    const check = await pool.request().input('m', sql.NVarChar, candidate).query('SELECT MaHangID FROM TheKhoHangHoa WHERE MaHang=@m');
    if (!check.recordset.length) return candidate;
    candidate = base + '-' + suffix;
    suffix++;
  }
}

// v5.0: so luong da ghi nhan o cong doan "Cat" (so cat), theo TUNG mau - dung de dien san, KHONG cho
// sua, truong "So cat" khi tao The kho loai Nha san xuat (xem yeu cau muc 4a). Giong het logic
// getStageActualQtyByColor() ben qlsx.js nhung khai bao rieng o day de khong phai sua module.exports
// cua qlsx.js (tranh anh huong cac cho khac dang dung file do).
async function getSoCatTheoMau(pool, donHangId) {
  // v5.9: doi tu TenCongDoan=N'Cắt' sang MaCongDoan=N'CAT' (ma on dinh, xem migration_v59.sql) - doi ten
  // "Cắt" trong Danh muc tu sau khi nang cap nay se khong con lam ham nay tra ve rong nua.
  const stageResult = await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan=N'CAT'");
  if (!stageResult.recordset.length) return {};
  const stageId = stageResult.recordset[0].StageID;
  const latest = await pool.request().input('id', sql.Int, donHangId).input('stage', sql.Int, stageId)
    .query('SELECT TOP 1 TienDoID FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@stage ORDER BY TienDoID DESC');
  if (!latest.recordset.length) return {};
  /* ================================================================================================
     v8.71 — TINH THANG TU CAY VAI, loai vai PHOI o MUC CAY. Truoc day doc TienDoChiTietMau, ma bang
     do cong MOI cay cua ban cat (ke ca cay phoi) vao theo MauSacID.

     🔴 PHAI loc o muc CAY, khong duoc loc o muc MAU: hai loai vai khac nhau co the CUNG MauSacID
     (vd 2DA-NAU34 vai than va BO2DA-NAU34 vai bo deu la MauSacID 7456 o lenh DH2608064). Bo mau do
     di la mat luon hang that. Xem ghi chu day du o slCatTheoMauTuCay() trong routes/qlsx.js.

     ⚠️ GIU NGUYEN pham vi "TOP 1 ban cat moi nhat" nhu ban cu — co y. Ham nay chi DIEN SAN mot goi y
     cho form tao The kho, khong phai con so quyet toan; doi pham vi o day se lam no lech voi con so
     nguoi dung dang quen nhin.

     Luoi an toan: don khong co dong phieu xuat nao khai KieuVai -> giu nguyen moi cay (du lieu cu).
     Cay khong co dong xuat nao cua don -> van tinh (bao thu, tranh lam mat hang that).
     ================================================================================================ */
  const tienDoId = latest.recordset[0].TienDoID;
  /* v8.93: luat "cay nao vao thanh pham" chuyen ve utils/cayThanhPham.js — them luat SO DO
     (DonHangChiTietSoDo.Kieu). Truoc day chep tay o day mot ban L1/L2/L3 rieng.
     ⚠️ Van "TOP 1 ban cat moi nhat" nhu cu (xem ghi chu tren). Nhung neu ban moi nhat la so do
     khai PHOI (DH2608073: ban cuoi 14580 la so do bo) thi goi y nay ra rong — dung hon la ra so
     cua vai bo. Nguoi dung nhin thay rong thi tu biet phai chon lai; ra so sai thi khong. */
  const coKhaiKieu = await cayThanhPham.donCoKhaiKieuVai(pool, donHangId);
  const dkCay = cayThanhPham.dieuKienCayThanhPham('cc', '@id', coKhaiKieu, await cayThanhPham.coKieuSoDo(pool));
  const coGiatCap = (await pool.request()
    .query("SELECT COL_LENGTH('TienDoCatChiTietCay','SoCaiGiatCap') AS c")).recordset[0].c != null;
  const result = await pool.request().input('td', sql.Int, tienDoId).input('id', sql.Int, donHangId)
    .query(`
      SELECT dv.MauSacID,
             SUM(cc.SoLuongLop * cc.HeSoQuyDoi${coGiatCap ? ' + ISNULL(cc.SoCaiGiatCap, 0)' : ''}) AS SoCai
      FROM TienDoCatChiTietCay cc
      JOIN VaiCay vc ON vc.CayID = cc.CayID
      JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
      WHERE cc.TienDoID = @td
        ${dkCay}
      GROUP BY dv.MauSacID`);
  const map = {};
  result.recordset.forEach(r => { map[r.MauSacID] = Math.round(Number(r.SoCai) || 0); });
  return map;
}

// v5.4: tuong tu ham tren nhung lay so luong da ghi nhan o cong doan "Kho nhập" (so nhap), theo TUNG
// mau - dung de dien san, KHONG cho sua, truong "So nhap" khi tao The kho moi (muc 1 yeu cau v5.4:
// "Hiển thị số lượng sổ cắt, số lượng nhập, không được sửa các trường này").
async function getSoNhapTheoMau(pool, donHangId) {
  // v5.9: doi tu TenCongDoan=N'Kho nhập' sang MaCongDoan=N'KN' (ma on dinh, xem migration_v59.sql).
  const stageResult = await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan=N'KN'");
  if (!stageResult.recordset.length) return {};
  const stageId = stageResult.recordset[0].StageID;
  const latest = await pool.request().input('id', sql.Int, donHangId).input('stage', sql.Int, stageId)
    .query('SELECT TOP 1 TienDoID FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@stage ORDER BY TienDoID DESC');
  if (!latest.recordset.length) return {};
  const result = await pool.request().input('td', sql.Int, latest.recordset[0].TienDoID)
    .query('SELECT MauSacID, SoLuongLuyKe FROM TienDoChiTietMau WHERE TienDoID=@td');
  const map = {};
  result.recordset.forEach(r => { map[r.MauSacID] = Number(r.SoLuongLuyKe) || 0; });
  return map;
}

// Goi y tao The kho tu 1 don hang san xuat: ten hang = TenSanPham, ma hang = tu MaRap moi nhat cua
// don hang (hoac MaDH neu chua co MaRap) sinh duy nhat, mau chinh = cac mau Kieu='Chinh' trong don hang.
router.get('/donhang/:donHangId/goiy', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const pool = await getPool();
    const donHangId = req.params.donHangId;

    /* v10.44b: + TenHoaDonSP (ô "Tên viết hóa đơn" khai ở Đơn giá công đoạn may) — cột của migration_v918, chưa chạy thì NULL.
       try/catch CÓ kiểm typeof: chưa copy utils/anhMauLenh.js thì gọi hàm undefined là NÉM ĐỒNG BỘ, .catch() không đỡ. */
    let coHDSP = false;
    try {
      const am = require('../utils/anhMauLenh');
      if (typeof am.coCotTenHoaDonSP === 'function') coHDSP = await am.coCotTenHoaDonSP(pool);
    } catch (e) { coHDSP = false; }
    const dhResult = await pool.request().input('id', sql.Int, donHangId)
      .query(`SELECT DonHangID, MaDH, TenSanPham, TenSanPhamTem, MaSanPham, ${coHDSP ? 'TenHoaDonSP' : 'CAST(NULL AS NVARCHAR(255)) AS TenHoaDonSP'} FROM DonHangSanXuat WHERE DonHangID=@id`);
    if (!dhResult.recordset.length) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng sản xuất.' });
    const donHang = dhResult.recordset[0];

    /* v10.44 (Nguyen 1/12): mã hàng = DonHangSanXuat.MaSanPham (đặt ở Đơn giá công đoạn may) nếu có — chỉ khi mã đó CHƯA
       có thẻ kho (form này là TẠO MỚI; mã đã có thì người dùng được hỏi "mã đã tồn tại" như cũ); không có thì sinh từ
       mã rập / MaDH như trước. Tên = tên trên tem, thiếu thì tên lệnh. Màu kèm ẢNH theo màu của lệnh (utils/anhMauLenh). */
    const maSP = String(donHang.MaSanPham || '').trim().toUpperCase();
    let maHangGoiY = null;
    if (maSP) maHangGoiY = maSP;
    else {
      const rapResult = await pool.request().input('id', sql.Int, donHangId).query(`
        SELECT TOP 1 MaRap FROM TienDoSanXuat WHERE DonHangID=@id AND MaRap IS NOT NULL ORDER BY TienDoID DESC`);
      const baseCode = (rapResult.recordset.length && rapResult.recordset[0].MaRap) ? rapResult.recordset[0].MaRap : donHang.MaDH;
      maHangGoiY = await generateUniqueMaHang(pool, baseCode);
    }

    let mauChinh = [];
    let anhDaiDienGoiY = null;
    try {
      const am = await require('../utils/anhMauLenh').anhMauCuaLenh(pool, donHangId);
      mauChinh = am.map(m => ({ MauSacID: m.MauSacID, TenMau: m.TenMau, LinkAnh: m.LinkAnh || null }));
      anhDaiDienGoiY = (am.find(m => m.LinkAnh) || {}).LinkAnh || null;
    } catch (e) {
      /* util lỗi (chưa copy file?) thì vẫn trả màu như cũ, không ảnh */
      const mauChinhResult = await pool.request().input('id', sql.Int, donHangId).query(`
        SELECT DISTINCT ms.MauSacID, ms.TenMau FROM DonHangChiTietVai ct
        JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
        WHERE ct.DonHangID=@id AND ct.Kieu=N'Chính'`);
      mauChinh = mauChinhResult.recordset.map(m => ({ MauSacID: m.MauSacID, TenMau: m.TenMau, LinkAnh: null }));
    }
    const soCatTheoMau = await getSoCatTheoMau(pool, donHangId);
    const soNhapTheoMau = await getSoNhapTheoMau(pool, donHangId);

    res.json({
      success: true,
      data: { tenHangGoiY: String(donHang.TenSanPhamTem || '').trim() || donHang.TenSanPham, maHangGoiY, maHangTuLenh: !!maSP,
              tenHoaDonGoiY: donHang.TenHoaDonSP || null, anhDaiDienGoiY, mauChinh, soCatTheoMau, soNhapTheoMau }
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lấy gợi ý từ đơn hàng: ' + err.message });
  }
});

// ============ DANH SACH THE KHO (TONG HOP + CHI TIET MAU) ============
/* v5.65: THỨ TỰ HIỂN THỊ theo yêu cầu:
     1) Mã HẾT HÀNG (tồn <= 0) xuống DƯỚI CÙNG.
     2) Trong nhóm còn hàng: mã có LẦN LƯU CUỐI mới nhất lên TRÊN CÙNG
        (UpdatedAt do migration_v658 thêm; chưa chạy migration thì dùng CreatedAt).
   Cột UpdatedAt được dò bằng COL_LENGTH nên màn hình vẫn mở được khi chưa chạy migration. */
// v6.23: bảng phiếu bán hàng do migration_v668 tạo — dò trước để bản chưa chạy migration không lỗi.
let __coBangPBH = null;
async function coBangPBH(pool) {
  if (__coBangPBH === null) {
    try {
      const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.PhieuBanHangChiTiet') AS o`)).recordset[0] || {};
      __coBangPBH = r.o != null;
    } catch (e) { __coBangPBH = false; }
  }
  return __coBangPBH;
}
/* ================================================================================================
   v7.19 — ĐƠN NÀY CÒN NẰM TRONG PHIẾU BÁN HÀNG NÀO KHÔNG?  (kiểm bằng DỮ LIỆU, không tin cờ trạng thái)
   Trước đây mọi đường sửa/xóa/đổi trạng thái đơn đều chặn cứng theo `TrangThai = 'Đã xuất hàng'` hoặc
   `PhieuBHID IS NOT NULL`. Hai cờ đó có thể LỆCH với thực tế: xóa một dòng khỏi phiếu bán hàng thì
   dòng chi tiết mất, nhưng nếu vì lý do nào đó cờ trên đơn không được gỡ, đơn thành ĐƠN MỒ CÔI —
   nói "đã xuất hàng" mà KHÔNG có chứng từ nào, và người dùng KHÔNG CÒN ĐƯỜNG NÀO sửa hay hủy nó
   (giao diện bảo "hãy hủy phiếu bán hàng đó trước", nhưng phiếu đó không còn dòng của đơn này).
   Đúng ca "đã xóa màu xanh navy khỏi phiếu mà Thẻ kho vẫn còn màu đó cho khách".
   Hàm này trả về SỐ PHIẾU thật sự đang chứa đơn (phiếu chưa hủy), hoặc null nếu không còn ở đâu.
   Dò cả `DonID` (1 đơn) lẫn `DonIDs` (nhiều đơn gộp 1 dòng, migration_v671).
   ================================================================================================ */
async function phieuBHDangChuaDon(pool, donId) {
  if (!(await coBangPBH(pool))) return null;
  const coDonIDs = (await pool.request().query(`SELECT COL_LENGTH('PhieuBanHangChiTiet','DonIDs') AS c`)).recordset[0].c != null;
  const r = (await pool.request().input('don', sql.Int, donId).query(`
    SELECT TOP 1 p.SoPhieu, p.PhieuBHID
    FROM PhieuBanHangChiTiet ct
    JOIN PhieuBanHang p ON p.PhieuBHID = ct.PhieuBHID
    WHERE p.TrangThai <> N'Đã hủy'
      AND ( ct.DonID = @don
            ${coDonIDs ? "OR ',' + ISNULL(ct.DonIDs,'') + ',' LIKE '%,' + CAST(@don AS NVARCHAR(20)) + ',%'" : ''} )`)).recordset[0];
  return r || null;
}

/* v6.71: cot TheKhoHangHoa.CongKhai (migration_v679) — cong tac HIEN/AN tung ma hang tren catalogue.
   Do truoc khi dua vao SQL: chua chay migration ma ghi thang cot chua co la HONG CA duong luu the kho. */
let __coCongKhaiTheKho = null;
async function coCotCongKhaiTheKho(pool) {
  if (__coCongKhaiTheKho === null) {
    try {
      const r = (await pool.request().query(`SELECT COL_LENGTH('TheKhoHangHoa','CongKhai') AS c`)).recordset[0] || {};
      __coCongKhaiTheKho = r.c != null;
    } catch (e) { __coCongKhaiTheKho = false; }
  }
  return __coCongKhaiTheKho;
}

async function coCotUpdatedAtTheKho(pool) {
  const r = (await pool.request().query(`SELECT COL_LENGTH('TheKhoHangHoa','UpdatedAt') AS c`)).recordset[0] || {};
  return r.c != null;
}
/* v11.73 (Nguyen 30/12: "thẻ kho hàng hóa thêm cột vị trí dãy hàng. tôi sẽ đưa sơ đồ lên để đánh dấu vị trí"):
   cột TheKhoHangHoa.ViTriKho (migration_v944) — dãy / kệ / ô chứa mã hàng trong kho, chữ tự do ≤ 100 ký tự.
   Dò cột TRƯỚC khi đọc/ghi (§0.1-3): chưa chạy migration thì GET trả NULL + cờ coViTriKho=false để màn hình khoá ô
   và nói phải chạy file nào; POST/PUT bỏ qua và BÁO trong message; route /vitri trả 503. KHÔNG ném lỗi SQL ra người dùng.
   🔴 Chỉ cache khi ĐÃ CÓ cột: cache cả "không có" là chạy migration sau pm2 restart xong tính năng vẫn chết câm
   (bẫy ghi ở kiem_cot_migration.js). Hỏi COL_LENGTH mỗi lần khi chưa có là rẻ.
   Sơ đồ kho (bước 2, khi Nguyen đưa ảnh sơ đồ) gắn toạ độ theo đúng CHUỖI vị trí ⇒ chuanViTriKho gọt khoảng trắng
   thừa để "Dãy A - Kệ 3" và "Dãy A  -  Kệ 3 " là MỘT chỗ. Mọi đường ghi (POST, bổ sung, PUT, /vitri) đều qua nó (§0.2). */
let __coViTriKho = false;
async function coCotViTriKho(pool) {
  if (__coViTriKho) return true;
  try {
    const r = (await pool.request().query(`SELECT COL_LENGTH('TheKhoHangHoa','ViTriKho') AS c`)).recordset[0] || {};
    __coViTriKho = r.c != null;
  } catch (e) { __coViTriKho = false; }
  return __coViTriKho;
}
function chuanViTriKho(v) {
  const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, 100) : null;
}
/* ===== v6.21: TY LE CHIET KHAU SHOP / NPP - DUNG CHUNG 1 TY LE CHO MOI MA HANG =====
   v6.20 tung luu % theo TUNG ma hang (TheKhoHangHoa.PhanTramCKShop/PhanTramCKNPP, migration_v666);
   nguoi dung yeu cau "danh chung ty le chu khong tung ma hang" => nay luu o CauHinhHeThong:
     CK_SHOP = 33   (CK cho shop, % tren GIA BAN)
     CK_NPP  = 17   (CK cho NPP,  % tren GIA SAU CK CUA SHOP - chiet khau CHONG, khong phai tren gia ban)
   Gia SHOP = GiaBan x (1 - CK_SHOP/100)
   Gia NPP  = Gia SHOP x (1 - CK_NPP/100)          <-- vd 100.000 -> shop 67.000 -> NPP 55.610
   2 cot PhanTramCKShop/PhanTramCKNPP cua v666 KHONG con duoc doc/ghi (giu lai trong CSDL cho ban da
   chay v666, khong xoa de khong pha DB). Xem migration_v667.sql. */
const CK_KEY_SHOP = 'CK_SHOP', CK_KEY_NPP = 'CK_NPP';
const CK_MAC_DINH = { shop: 33, npp: 17 };
function soCK(v, macDinh) {
  if (v == null || String(v).trim() === '') return macDinh;
  const n = Number(v);
  return isFinite(n) ? n : macDinh;
}
/* Chua chay migration_v667 (chua co 2 dong cau hinh) van chay duoc: lay mac dinh 33/17.
   v6.21.1: BOC try/catch - ty le CK chi la thu PHU, khong duoc phep lam sap ca man hinh The kho /
   danh sach don / xuat Excel neu bang CauHinhHeThong thieu hoac khong doc duoc. */
async function layTyLeCK(pool) {
  try {
    const rs = (await pool.request()
      .input('a', sql.NVarChar, CK_KEY_SHOP).input('b', sql.NVarChar, CK_KEY_NPP)
      .query('SELECT ConfigKey, ConfigValue FROM CauHinhHeThong WHERE ConfigKey IN (@a, @b)')).recordset;
    const m = {};
    rs.forEach(r => { m[r.ConfigKey] = r.ConfigValue; });
    return { shop: soCK(m[CK_KEY_SHOP], CK_MAC_DINH.shop), npp: soCK(m[CK_KEY_NPP], CK_MAC_DINH.npp) };
  } catch (err) {
    console.error('[khohang layTyLeCK] khong doc duoc CauHinhHeThong, dung mac dinh: ', err.message);
    return { shop: CK_MAC_DINH.shop, npp: CK_MAC_DINH.npp };
  }
}
/* v6.21.1: "hien thi o ban in va xuat Excel GIA THEO CAI" - GiaBan la gia CUA 1 CAI, nen SL phai quy
   ve CAI truoc khi nhan ra thanh tien (don dat theo Ri ma nhan thang se thieu <LoaiRi> lan).
   KHAC orderQtyToBase(): ham do quy ve DON VI CHINH cua ma hang, day quy ve CAI. */
/* ================================================================================================
   v6.31: BO CHUOI 'Ri' KHOI PHEP TINH — xem giai thich day du o backend/routes/banhang.js.
   `mh` = ban ghi ma hang { DonViCoBan, DonViQuyDoi }. Thieu mh -> lui ve quy tac cu ('Ri').
   ⚠️ Ban sao: banhang.js, public.js, frontend/js/common.js — SUA PHAI SUA DONG BO CA 4 CHO.
   ================================================================================================ */
function chuanDV(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
function laDonViGop(donVi, mh) {
  const dv = chuanDV(donVi), qd = chuanDV(mh && mh.DonViQuyDoi);
  return qd ? dv === qd : dv === 'ri';
}
function donViChinhLaGop(mh) {
  const cb = chuanDV(mh && mh.DonViCoBan), qd = chuanDV(mh && mh.DonViQuyDoi);
  return qd ? cb === qd : cb === 'ri';
}
function slSangCai(soLuong, donVi, loaiRi, mh) {
  const n = Number(soLuong) || 0, he = Number(loaiRi) || 1;
  return Math.round(laDonViGop(donVi, mh) ? n * he : n);
}
// Gia KHONG luu trong CSDL - luon tinh o duong DOC tu GiaBan + ty le (sua gia ban la moi cho tu dung theo).
function giaShopSauCK(giaBan, ck) {
  return Math.round((Number(giaBan) || 0) * (1 - (Number(ck.shop) || 0) / 100) * 100) / 100;
}
function giaNPPSauCK(giaBan, ck) {
  return Math.round(giaShopSauCK(giaBan, ck) * (1 - (Number(ck.npp) || 0) / 100) * 100) / 100;
}

/* ===== v9.16: BAO GIA ALOHA — GIA BAN la gia SAU THUE, chia nguoc ra gia truoc thue =====
   Nguyen 2026-11-04: "lay cot gia ban dua vao cot gia sau thue, tu chia gia truoc thue dien vao
   cot gia ban truoc thue" — hoi lai bang vi du so (AskUserQuestion), Nguyen CHOT: "Gia ban 100.000
   (bo CK shop)":
       GiaAloha  = GiaBan           (100.000 — DA GOM thue)
       Sau VAT   = GiaAloha         (100.000)
       Truoc VAT = GiaAloha / (1+%VAT)  (92.593 voi VAT 8%)
   CK SHOP KHONG con xuat hien trong bao gia (bo cach tinh v8.37).

   🔴 LICH SU BA LAN DOI CHIEU — dung "sua lai cho giong" bat ky ban nao truoc:
     v6.62  goc GiaBan (da gom thue)      -> CHIA xuong ra truoc VAT
     v8.37  goc Gia sau CK shop (chua thue)-> NHAN len ra sau VAT (chot bang vi du so 67.000/72.360)
     v9.16  goc GiaBan (da gom thue)      -> CHIA xuong (chot bang vi du so 100.000/92.593)
   Moi lan deu la YEU CAU TUONG MINH cua Nguyen kem vi du so; muon doi tiep phai co vi du so moi.

   CACH LAM: doi ngay trong SQL, GIU ALIAS GiaAloha. Nho vay MOI noi doc phia sau
   (frontend popup, ban in, Excel xuat) tu dung ma KHONG phai sua theo - dung tinh
   than da ghi o v6.61. (v9.16: SQL khong con tham so @ckShop — cac route da bo .input('ckShop');
   ham layTyLeCK van con cho tab The kho, khong lien quan bao gia nua.)
   CHIEU TINH thue nam o HAI noi phai khop nhau: route /baogia/:id/export (backend) va
   baoGiaTruocVat()/baoGiaSauVat() (module.khohang.js) — lech la man hinh va file Excel ra so khac. */
const SQL_GIA_ALOHA = 'h.GiaBan AS GiaAloha';
/* Ghi chu dat TRONG cau SQL - dung /* *\/ cua SQL, TUYET DOI khong chua dau backtick
   vi chuoi nay duoc nhung vao template literal cua cau query (bai hoc v7.98). */
const SQL_GHI_CHU_GIA_ALOHA = '/* v9.16: GiaAloha = GiaBan, la gia SAU THUE cua bao gia - xem ghi chu SQL_GIA_ALOHA */';

// v6.21: doc/ghi ty le CK ngay tren tab The kho (khong bat vao Danh muc -> Cau hinh vi nguoi dung
// thao tac gia ban o day). Ghi bang MERGE nen KHONG can migration - lan luu dau tu tao dong.
router.get('/cauhinh-ck', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  const pool = await getPool();
  res.json({ success: true, data: await layTyLeCK(pool) });
});
router.put('/cauhinh-ck', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const shop = Number(req.body.shop), npp = Number(req.body.npp);
    if (!isFinite(shop) || !isFinite(npp)) return res.status(400).json({ success: false, message: 'Tỷ lệ CK phải là số.' });
    if (shop < 0 || shop > 100 || npp < 0 || npp > 100) return res.status(400).json({ success: false, message: 'Tỷ lệ CK phải trong khoảng 0 - 100%.' });
    const pool = await getPool();
    for (const [k, v] of [[CK_KEY_SHOP, shop], [CK_KEY_NPP, npp]]) {
      await pool.request().input('k', sql.NVarChar, k).input('v', sql.NVarChar, String(v))
        .query(`MERGE CauHinhHeThong AS t USING (SELECT @k AS ConfigKey) AS s ON t.ConfigKey = s.ConfigKey
                WHEN MATCHED THEN UPDATE SET ConfigValue = @v
                WHEN NOT MATCHED THEN INSERT (ConfigKey, ConfigValue) VALUES (@k, @v);`);
    }
    res.json({ success: true, data: { shop, npp } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu tỷ lệ chiết khấu: ' + err.message });
  }
});
/* ================================================================================================
   v8.97 — LỆNH SẢN XUẤT CỦA TỪNG MÃ HÀNG (Nguyen 2026-10-22: "thẻ kho hàng hóa, cột Nguồn hàng nếu
   là nhà SX điền thêm lệnh SX và có thể click vào xem được lệnh đó").

   Từ v6.82 thẻ kho KHÔNG gắn lệnh SX nữa: hàng xưởng làm ra vào kho bằng PHIẾU NHẬP KHO loại
   'SanXuat', và chính PHIẾU mới mang DonHangID. TheKhoHangHoa.DonHangID chỉ còn ở các thẻ tạo tay
   thời trước — nên vw_TonKhoHangHoa.MaDH trống với hầu hết mã, cột "Nguồn hàng" chỉ ghi "Nhà SX" trơn.

   Lệnh của một mã = HỢP của HAI nguồn — ĐÚNG công thức maHangCuaLenh() ở utils/giaVonLenhSX.js
   (chiều ngược lại), để màn thẻ kho và giá vốn không nói hai kiểu về "mã này thuộc lệnh nào":
     1. TheKhoHangHoa.DonHangID                      (thẻ tạo tay có chọn lệnh)
     2. PhieuNhapKhoHang.DonHangID của phiếu KHÔNG hủy có dòng mã này
   Một mã có thể ra từ NHIỀU lệnh (lệnh lặp lại cùng sản phẩm) → trả MẢNG, xếp theo NGÀY NHẬP KHO
   gần nhất trước (lệnh cũ vừa nhập bổ sung tuần trước đứng trên lệnh mới chưa nhập gì), cùng ngày
   hoặc chưa nhập (chỉ gắn ở thẻ tay, NgayNhap NULL → cuối) thì lệnh mới hơn trước.
   KHÔNG ghi gì vào TheKhoHangHoa.DonHangID: cột đó đang là khóa loại trừ của ô chọn lệnh khi tạo thẻ
   tay (GET /orders-for-thekho lọc NOT EXISTS) — điền tự động là lệnh biến mất khỏi ô đó.

   Nguyen 2026-10-23 (cùng v8.97): "cột nguồn hàng thêm số phiếu nhập kho, có thể mở xem luôn" ⇒ trả
   thêm danh sách PHIẾU NHẬP KHO không hủy của từng mã (cả phiếu SX lẫn phiếu NCC — "nguồn hàng" là
   hàng từ đâu về, mã Đặt ngoài thì nguồn chính là phiếu NCC), mới nhất trước. Cùng dữ liệu với
   GET /api/nhapkho/theo-mahang/:id (form Sửa thẻ kho), chỉ khác là lấy MỘT LẦN cho cả bảng và bỏ
   phiếu đã hủy cho đỡ rối (form kia vẫn liệt kê cả hủy, có badge).

   MỘT lần quét PhieuNhapKhoHangChiTiet cho cả hai danh sách (không quét hai lần): đọc từng cặp
   (mã, phiếu) kèm lệnh của phiếu, rồi gom lệnh bằng JS; cộng thêm lệnh gắn ở thẻ tay (câu nhỏ).

   Trả { lenh:  Map<MaHangID, [{DonHangID, MaDH, TenSanPham, TrangThai, NgayNhapGanNhat, SoPhieu}]>,
         phieu: Map<MaHangID, [{PhieuNKID, SoPhieu, NgayNhap, LoaiNhap, MaDH, TenNCC}]> }.
   Lỗi ⇒ hai Map rỗng + log, KHÔNG ném: /items đang nuôi 8 màn hình (Bán hàng, Đơn khách, Báo giá...),
   một cột phụ không được phép làm sập cả danh sách.
   ================================================================================================ */
async function layNguonHangTheoMaHang(pool) {
  const lenh = new Map(), phieu = new Map();
  try {
    /* Một dòng cho mỗi cặp (mã hàng, phiếu) — DISTINCT vì một phiếu có nhiều dòng màu của cùng mã.
       Mọi cột ORDER BY đều nằm trong SELECT (bắt buộc khi có DISTINCT). */
    const dsPhieu = (await pool.request().query(`
      SELECT DISTINCT ct.MaHangID, p.PhieuNKID, p.SoPhieu, p.NgayNhap, p.LoaiNhap,
             p.DonHangID, d.MaDH, d.TenSanPham, d.TrangThai AS TrangThaiLenh, ncc.TenNCC
      FROM PhieuNhapKhoHangChiTiet ct
      JOIN PhieuNhapKhoHang p ON p.PhieuNKID = ct.PhieuNKID
      LEFT JOIN DonHangSanXuat d ON d.DonHangID = p.DonHangID
      LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = p.NCC_ID
      WHERE p.TrangThai <> N'Đã hủy'
      ORDER BY ct.MaHangID, p.NgayNhap DESC, p.PhieuNKID DESC`)).recordset;
    const dsTheTay = (await pool.request().query(`
      SELECT h.MaHangID, d.DonHangID, d.MaDH, d.TenSanPham, d.TrangThai
      FROM TheKhoHangHoa h
      JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID`)).recordset;

    const lenhTheoKhoa = new Map();   // "MaHangID|DonHangID" -> bản ghi lệnh đang gom
    const ghiLenh = (maHangId, l) => {
      const k = maHangId + '|' + l.DonHangID;
      if (!lenhTheoKhoa.has(k)) {
        const moi = { DonHangID: l.DonHangID, MaDH: l.MaDH, TenSanPham: l.TenSanPham, TrangThai: l.TrangThai, NgayNhapGanNhat: null, SoPhieu: 0 };
        lenhTheoKhoa.set(k, moi);
        if (!lenh.has(maHangId)) lenh.set(maHangId, []);
        lenh.get(maHangId).push(moi);
      }
      return lenhTheoKhoa.get(k);
    };
    dsPhieu.forEach(x => {
      if (!phieu.has(x.MaHangID)) phieu.set(x.MaHangID, []);
      phieu.get(x.MaHangID).push({ PhieuNKID: x.PhieuNKID, SoPhieu: x.SoPhieu, NgayNhap: x.NgayNhap, LoaiNhap: x.LoaiNhap, MaDH: x.MaDH || null, TenNCC: x.TenNCC || null });
      if (x.DonHangID && x.MaDH) {
        const l = ghiLenh(x.MaHangID, { DonHangID: x.DonHangID, MaDH: x.MaDH, TenSanPham: x.TenSanPham, TrangThai: x.TrangThaiLenh });
        l.SoPhieu++;
        // dsPhieu đã xếp NgayNhap DESC nên lần gặp đầu là ngày gần nhất; vẫn so sánh cho chắc.
        if (x.NgayNhap && (!l.NgayNhapGanNhat || new Date(x.NgayNhap) > new Date(l.NgayNhapGanNhat))) l.NgayNhapGanNhat = x.NgayNhap;
      }
    });
    dsTheTay.forEach(x => ghiLenh(x.MaHangID, x));   // thẻ tay: chỉ thêm nếu chưa có từ phiếu; SoPhieu giữ 0
    /* Xếp: ngày nhập gần nhất trước (chưa nhập → cuối), cùng ngày thì lệnh mới hơn trước. */
    lenh.forEach(ds => ds.sort((a, b) => {
      const ta = a.NgayNhapGanNhat ? new Date(a.NgayNhapGanNhat).getTime() : -Infinity;
      const tb = b.NgayNhapGanNhat ? new Date(b.NgayNhapGanNhat).getTime() : -Infinity;
      return (tb - ta) || (b.DonHangID - a.DonHangID);
    }));
  } catch (e) {
    console.error('[khohang] layNguonHangTheoMaHang:', e.message);
    lenh.clear(); phieu.clear();
  }
  return { lenh, phieu };
}

router.get('/items', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  const pool = await getPool();
  const coUpdatedAt = await coCotUpdatedAtTheKho(pool);
  const lanLuu = coUpdatedAt ? 'ISNULL(h.UpdatedAt, h.CreatedAt)' : 'h.CreatedAt';
  // v6.71: cột CongKhai (migration_v679) — chưa chạy migration thì trả 1 (hiện) để giao diện chạy như cũ.
  const cotCongKhai = (await coCotCongKhaiTheKho(pool)) ? 'ISNULL(h.CongKhai, 1)' : 'CAST(1 AS BIT)';
  /* v7.46: TenHoaDon (migration_v690) — form Sửa thẻ kho điền lại từ đây; chưa chạy migration thì
     trả NULL để giao diện chạy như cũ. KHÔNG thêm vào view vw_TonKhoHangHoa: view đó là phép tính
     tồn kho, nhét thông tin danh mục vào là phải sửa view mỗi lần thêm một ô. */
  const cotTenHD = (await coCotTenHoaDon(pool)) ? 'h.TenHoaDon' : 'CAST(NULL AS NVARCHAR(255))';
  /* v7.85 (migration_v697): cờ ẩn khỏi danh sách Thẻ kho.
     ⚠️ TRẢ VỀ CHỨ KHÔNG LỌC Ở ĐÂY. Endpoint này đang được 8 màn hình dùng chung (Bán hàng, Đơn
     khách, Báo giá, Hàng mẫu...) — lọc ở backend là hàng vừa nhập biến mất khỏi màn Bán hàng, đúng
     cái Nguyen bảo phải giữ nguyên ("mã hàng, tồn kho vẫn còn nguyên"). Việc bỏ đi nằm ở ĐÚNG MỘT
     chỗ: hàm vẽ bảng của tab Thẻ kho (renderItems trong module.khohang.js). */
  const cotAn = (await coCotAnTheKho(pool)) ? 'ISNULL(h.AnTheKho, 0)' : 'CAST(0 AS BIT)';
  /* v11.73: vị trí trong kho (migration_v944) — chưa có cột thì NULL + cờ coViTriKho để màn Thẻ kho khoá ô Vị trí. */
  const coViTri = await coCotViTriKho(pool);
  const cotViTri = coViTri ? 'h.ViTriKho' : 'CAST(NULL AS NVARCHAR(100))';
  /* v10.49 (Nguyen 3/12: *"Thẻ kho hàng hóa thêm cột giá vốn"*).
     🔴 Giá vốn KHÔNG phải cột của TheKhoHangHoa — nó ở bảng riêng `GiaVonHangHoa` (migration_v672,
     1 mã = 1 dòng), được NẠP từ phiếu nhập NCC (`utils/giaNhapHangHoa.js`) hoặc từ lệnh SX
     (`utils/giaVonLenhSX.js`), hoặc khai tay. Đây đúng là nguồn mà màn Báo cáo › Giá vốn đang đọc —
     dùng lại, KHÔNG chế công thức thứ hai.
     🔴 CHỈ gắn khi `?nguon=1` (chỉ tab Thẻ kho gửi cờ này): endpoint này nuôi ~9 màn khác và đã là
     câu nặng nhất module — cùng lý do với LenhSX/PhieuNhap của v8.97.
     🔴 `GiaVon = NULL` nghĩa là CHƯA KHAI, khác hẳn khai đúng bằng 0 — giữ NULL, để màn hình hiện
     "chưa khai" (luật của baocao.js). */
  const canNguonGV = String(req.query.nguon || '') === '1';
  const coBangGiaVon = canNguonGV && (await coBangGiaVonHangHoa(pool));
  const joinGV = coBangGiaVon ? 'LEFT JOIN GiaVonHangHoa gv ON gv.MaHangID = h.MaHangID' : '';
  const cotGV = coBangGiaVon ? 'gv.GiaVon, gv.NguonGia AS GiaVonNguon' : '';
  const tongHop = await pool.request().query(`
    SELECT v.*, h.CreatedAt, ${lanLuu} AS LanLuuCuoi, ${cotCongKhai} AS CongKhai, ${cotTenHD} AS TenHoaDon,
           ${cotAn} AS AnTheKho, ${cotViTri} AS ViTriKho${cotGV ? ', ' + cotGV : ''}
    FROM vw_TonKhoHangHoa v
    JOIN TheKhoHangHoa h ON h.MaHangID = v.MaHangID
    ${joinGV}
    ORDER BY CASE WHEN ISNULL(v.TongTon, 0) <= 0 THEN 1 ELSE 0 END,
             ${lanLuu} DESC, v.MaHang`);
  /* v6.89 — MỘT ENDPOINT, HAI LOẠI SỐ. Đọc vw_TonTheoMau nên có cả các cặp mã/màu CHỈ tồn tại trên
     phiếu nhập (chưa tạo thẻ kho, `ID` = null); màn Bán hàng cần chúng để bán được hàng vừa nhập.
       - Màn THẺ KHO   dùng `TonTheKho` / `NhapCai` (chỉ phần thẻ kho) và BỎ QUA dòng có ID = null.
       - Màn BÁN HÀNG  dùng `TonCai` (tồn thật, gồm chứng từ).
     ⚠️ `NhapCai` PHẢI là con số THÔ của thẻ kho, TUYỆT ĐỐI KHÔNG gộp nguồn phiếu: form Sửa thẻ kho
     điền ô "Nhập" từ chính trường này và PUT /items/:id ghi ĐẶT TUYỆT ĐỐI — trả về số đã gộp thì chỉ
     cần mở form rồi bấm Lưu là phần của phiếu bị chép vào NhapCai, tồn ĐẾM HAI LẦN vĩnh viễn. */
  const chiTiet = await pool.request().query(`
    SELECT t.ChiTietID AS ID, t.MaHangID, t.MauSacID, t.LinkAnh, t.GhiChu,
           t.SoCatCai, t.NhapCai, t.NhapTuPhieu, t.TongNhapCai, t.XuatCai,
           t.TonTheKho, t.TonCai,
           ms.TenMau, h.MaHang
    FROM vw_TonTheoMau t
    JOIN MauSac ms ON ms.MauSacID = t.MauSacID
    JOIN TheKhoHangHoa h ON h.MaHangID = t.MaHangID`);
  /* v6.21: tỷ lệ CK dùng chung để frontend tính 2 cột giá (KHÔNG lưu giá trong CSDL).
     v6.23: kèm SL ĐANG GIỮ cho đơn khách đặt (Chờ xác nhận/Chờ xử lý) để bảng hiện thêm cột
     "Khả dụng" = tồn − đang giữ, đúng yêu cầu "ghi chú thẻ kho còn bao nhiêu đã trừ các đơn chờ xử lý". */
  const giu = await layHangDangGiu(pool);
  /* v8.97: CHỈ KHI ?nguon=1 (tab Thẻ kho gửi) mới gắn LenhSX/PhieuNhap. Endpoint này nuôi ~9 màn
     (Bán hàng, Đơn khách, Báo giá, Hàng mẫu...) và đã là câu nặng nhất module; danh sách phiếu theo mã
     là một dòng cho mỗi cặp (mã, phiếu), lớn dần theo năm — không nhét vào mọi lần gọi.
     Không có cờ ⇒ không có hai trường này (undefined, không phải []): frontend coi undefined là
     "backend chưa trả" và lùi về MaDH của view; [] mới là "đã hỏi, không có". */
  const canNguon = String(req.query.nguon || '') === '1';
  const nguon = canNguon ? await layNguonHangTheoMaHang(pool) : null;
  const tongHopRows = tongHop.recordset.map(r => {
    const dangGiu = giu.theoMaHang.get(r.MaHangID) || 0;
    return {
      ...r, DangGiu: dangGiu,
      // v8.97: mọi lệnh SX đã sinh ra mã này + mọi phiếu nhập kho (không hủy) có mã này — xem
      // layNguonHangTheoMaHang. Mảng rỗng khi không có.
      ...(nguon ? { LenhSX: nguon.lenh.get(r.MaHangID) || [], PhieuNhap: nguon.phieu.get(r.MaHangID) || [] } : {}),
      // Khả dụng của MÀN THẺ KHO — chỉ phần thẻ kho (TongTon đã là số của thẻ kho).
      TonKhaDung: (Number(r.TongTon) || 0) - dangGiu,
      // Khả dụng THỰC (gồm phiếu nhập kho) — dùng cho Bán hàng / Đặt hàng nhanh / catalogue.
      TonKhaDungThuc: (Number(r.TongTonThuc) || 0) - dangGiu
    };
  });
  const chiTietRows = chiTiet.recordset.map(c => {
    const dangGiu = giu.theoMau.get(c.MaHangID + '|' + c.MauSacID) || 0;
    return { ...c, DangGiu: dangGiu };
  });
  res.json({ success: true, data: { tongHop: tongHopRows, chiTiet: chiTietRows, tyLeCK: await layTyLeCK(pool), coViTriKho: coViTri } });
});

// v5.19 (muc 4, yeu cau "Tất cả các phân hệ thẻ kho, Tồn kho có chức năng xuất file excel"): xuat Excel
// don gian (khong phai template co dinh dang nhu Bao gia Aloha) cho man hinh "Thẻ kho / Tồn kho".
router.get('/items/export', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const pool = await getPool();
    const ck = await layTyLeCK(pool);   // v6.21: ty le CK dung chung
    /* v11.73: + cột Vị trí kho (TheKhoHangHoa.ViTriKho, migration_v944). View tồn kho là phép tính tồn, không nhét cột danh
       mục vào view (lý do ở GET /items v7.46) — JOIN lấy thêm; chưa có cột thì NULL. */
    const cotViTriX = (await coCotViTriKho(pool)) ? 'h.ViTriKho' : 'CAST(NULL AS NVARCHAR(100))';
    const result = await pool.request().query(`SELECT v.*, ${cotViTriX} AS ViTriKho FROM vw_TonKhoHangHoa v JOIN TheKhoHangHoa h ON h.MaHangID = v.MaHangID ORDER BY v.MaHang`);
    const nguon = await layNguonHangTheoMaHang(pool);   // v8.97: cột "Mã đơn hàng SX" ghi đủ mọi lệnh + cột phiếu nhập
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Thẻ kho hàng hóa');
    ws.columns = [
      { header: 'Mã hàng', key: 'MaHang', width: 16 },
      { header: 'Tên hàng', key: 'TenHang', width: 30 },
      { header: 'Danh mục thẻ kho', key: 'TenTheKho', width: 20 },
      { header: 'Vị trí kho (dãy / kệ)', key: 'ViTriKho', width: 18 },   // v11.73
      { header: 'Loại hàng', key: 'LoaiHang', width: 14 },
      { header: 'Mã đơn hàng SX', key: 'MaDH', width: 16 },
      { header: 'Phiếu nhập kho', key: 'PhieuNhap', width: 24 },   // v8.97
      { header: 'Đơn vị cơ bản', key: 'DonViCoBan', width: 12 },
      { header: 'Đơn vị quy đổi', key: 'DonViQuyDoi', width: 12 },
      { header: 'Tổng nhập', key: 'TongNhap', width: 12 },
      { header: 'Tổng xuất', key: 'TongXuat', width: 12 },
      { header: 'Tổng tồn', key: 'TongTon', width: 12 },
      { header: 'Giá bán (đ/Cái)', key: 'GiaBan', width: 15 },
      // v6.21: gia sau CK tinh tu GiaBan + ty le dung chung (ghi ty le vao tieu de cho ro dang dung %ao)
      { header: `Giá sau CK shop (đ/Cái, CK ${ck.shop}%)`, key: 'GiaSauCKShop', width: 22 },
      { header: `Giá sau CK NPP (đ/Cái, CK ${ck.npp}% trên giá shop)`, key: 'GiaSauCKNPP', width: 28 },
      // v6.61: bỏ cột "Giá Aloha" — trường này không còn nhập nữa, Báo giá Aloha lấy thẳng Giá bán.
      { header: 'Mã Barcode', key: 'MaBarcode', width: 16 }
    ];
    ws.getRow(1).font = { bold: true };
    result.recordset.forEach(r => {
      /* v8.97: trước chỉ có MaDH của thẻ tạo tay (hầu hết trống). Nay ghi mọi lệnh đã nhập mã này,
         nhập gần nhất trước, cách nhau dấu phẩy; không có lệnh nào thì giữ MaDH cũ của view (cùng
         nguồn, chỉ khác khi backend đọc lỗi). */
      const lenh = nguon.lenh.get(r.MaHangID) || [];
      const pn = nguon.phieu.get(r.MaHangID) || [];
      ws.addRow(Object.assign({}, r, {
        MaDH: lenh.length ? lenh.map(l => l.MaDH).join(', ') : (r.MaDH || ''),
        PhieuNhap: pn.map(p => p.SoPhieu).join(', '),
        GiaSauCKShop: giaShopSauCK(r.GiaBan, ck),
        GiaSauCKNPP: giaNPPSauCK(r.GiaBan, ck)
      }));
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="the_kho_hang_hoa.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xuất Excel: ' + err.message });
  }
});

// v8.16.1: ten file trong .zip khong duoc dinh ky tu he dieu hanh cam (Windows/macOS deu chan / \ : * ? " < > |).
function sachTenFileAnh(s) {
  return String(s || '').replace(/[\\/:*?"<>|]/g, '_').trim() || 'anh';
}

/* v8.16→v8.18 — Nguyen: "thẻ kho hàng hóa thêm chức năng tải ảnh các màu còn của các mã hàng còn
   trong kho về máy theo lựa chọn loại hàng, danh mục hàng" (v8.16), sau đổi sang 1 file .zip (v8.17),
   rồi ĐỔI TIÊU CHÍ (v8.18): "mã hàng nào còn đủ mầu chỉ tải ảnh đại diện chung. nếu không đủ mầu tải
   những mầu còn."

   Tiêu chí MỚI tính theo TỪNG MÃ HÀNG (không còn tính phẳng theo từng dòng Mã hàng+Màu như trước):
     - "Đủ màu" = MỌI màu mã đó từng ghi nhận (qua vw_TonTheoMau, gồm cả nguồn phiếu nhập kho, giống
       /items ở trên) đều đang CÒN TỒN (TonCai > 0) — hoặc mã đó KHÔNG theo dõi theo màu (0 dòng, vd
       hàng không phân màu) thì coi như "đủ màu" luôn (không có màu nào để thiếu). Trường hợp này chỉ
       lấy 1 ẢNH ĐẠI DIỆN CHUNG (TheKhoHangHoa.AnhDaiDien) — bỏ qua nếu mã đó chưa có ảnh đại diện
       (giữ đúng nguyên tắc cũ "thiếu ảnh thì bỏ qua, không báo lỗi").
     - "Thiếu màu" = ít nhất 1 màu đã hết (TonCai <= 0) trong khi màu khác vẫn còn — lấy ẢNH RIÊNG của
       CHỈ những màu CÒN TỒN (TheKhoChiTietMau/vw_TonTheoMau.LinkAnh, đúng logic v8.16/8.17 cũ).
   Mã hàng nào tổng thể đã HẾT HÀNG (TongTon <= 0, theo vw_TonKhoHangHoa) thì không xuất hiện ở cả 2
   nhánh trên — giữ nguyên tinh thần "chỉ tải ảnh mã CÒN TRONG KHO" từ đầu.

   ⚠️ Câu lệnh SQL này PHỨC TẠP hơn hẳn bản v8.16/8.17 (CTE + so sánh tổng số màu với số màu còn tồn) —
   phiên làm việc này KHÔNG kết nối được CSDL thật để chạy thử (không có bash), chỉ soát bằng mắt dựa
   trên tên bảng/cột đã xác nhận qua các route khác trong CHÍNH file này (vw_TonTheoMau, vw_TonKhoHangHoa,
   TheKhoHangHoa.AnhDaiDien đều đã dùng ở /items). Nguyen kiểm càng kỹ càng tốt sau khi deploy — xem
   mục CHƯA XÁC NHẬN trong project_qlnoibo_v816_tai_anh_ton_kho.md. */
async function layDsAnhTaiVe(pool, query) {
  const rq = pool.request();
  // v8.21: Nguyen báo JSON đếm 11 ảnh nhưng thực nhận có 9 — lệch 2. Nguyên nhân xác định được: bản
  // v8.18/v8.20 dùng `JOIN vw_TonKhoHangHoa vk ON vk.MaHangID = h.MaHangID` — nếu view này (không kiểm
  // tra được cấu trúc thật vì không có bash/DB trong các phiên trước) trả NHIỀU HƠN 1 dòng cho cùng 1
  // MaHangID (vd. theo kho/đơn vị tính khác nhau), phép JOIN sẽ nhân bản chính dòng `h` đó lên nhiều
  // lần — cùng 1 mã hàng "đủ màu" bị đẩy vào dsFile 2 lần, JSON đếm đúng 2 dòng trùng nhưng khi tải về
  // Files/Photos, 2 file TRÙNG TÊN (cùng sachTenFileAnh(MaHang), không qua bước khử trùng tên như route
  // .zip) có thể bị ghi đè thành 1 — khớp đúng hiện tượng "đếm nhiều hơn tải được". Sửa TẬN GỐC: đổi
  // `JOIN vw_TonKhoHangHoa` (có thể nhân dòng) thành `EXISTS (...)` trong WHERE — EXISTS chỉ LỌC, không
  // bao giờ nhân dòng của bảng ngoài, bất kể view đó có cấu trúc thật như thế nào.
  /* v8.26: Nguyen — áp luôn ngưỡng ">=1 Ri" (xem comment v8.25 bên dưới) CHO CẢ mã hàng KHÔNG phân màu
     (TongSoMau=0 — dùng thẳng ảnh đại diện, không qua CTE `tong` bên dưới nên phải chặn NGAY Ở ĐÂY, chỗ
     lọc tổng tồn toàn mã hàng). Đổi `ISNULL(vk.TongTon,0) > 0` thành `>= ISNULL(h.LoaiRi,1)`. An toàn cho
     cả mã hàng CÓ phân màu: TongTon là TỔNG cộng dồn tất cả màu, nên nếu tổng < LoaiRi thì chắc chắn
     KHÔNG màu nào riêng lẻ đạt >=LoaiRi — CTE/chiTiet phía dưới vốn dĩ cũng sẽ loại hết, siết ở đây chỉ
     là lọc sớm hơn, KHÔNG đổi kết quả cuối của nhóm có phân màu. */
  let where = `EXISTS (SELECT 1 FROM vw_TonKhoHangHoa vk WHERE vk.MaHangID = h.MaHangID AND ISNULL(vk.TongTon, 0) >= ISNULL(h.LoaiRi, 1))`;
  const loaiHang = (query.loaiHang || '').trim();
  const danhMuc = (query.danhMuc || '').trim();
  if (loaiHang) { rq.input('LoaiHang', sql.NVarChar, loaiHang); where += ' AND nsp.TenNhom = @LoaiHang'; }
  if (danhMuc) { rq.input('DanhMuc', sql.NVarChar, danhMuc); where += ' AND tk.TenTheKho = @DanhMuc'; }
  /* v8.25: Nguyen — "thêm điều kiện những màu số lượng còn tồn >= 1 Ri mới tải về". Trước đây một màu
     được coi là "còn tồn" (đưa vào danh sách tải ảnh) chỉ cần TonCai > 0 — còn 1-2 cái lẻ (chưa đủ 1 Ri)
     vẫn tính là còn tồn. Đổi ngưỡng sang TonCai >= LoaiRi (hệ số quy đổi Ri CỦA TỪNG MÃ HÀNG, cột
     TheKhoHangHoa.LoaiRi — ISNULL(...,1) vì mã hàng không quy đổi Ri thì LoaiRi=1, ngưỡng ">=1 Ri" suy
     biến về ">=1 cái" như cũ, đúng bản chất "không có khái niệm Ri thì không có gì đổi"). Áp DÙNG CHUNG
     1 NGƯỠNG ở CẢ 2 chỗ tính "còn tồn": (1) CTE dưới đây (quyết định "đủ màu" hay "thiếu màu"), và (2)
     câu SELECT chiTiet bên dưới (lọc màu nào được đưa ảnh riêng vào danh sách tải khi "thiếu màu") — hai
     nơi phải khớp NGƯỠNG NHAU, lệch 1 trong 2 sẽ tái diễn kiểu bug "đếm 11 tải 9" đã gặp ở v8.21/8.22. */
  const tongTheoMa = await rq.query(`
    ;WITH tong AS (
      SELECT t.MaHangID, COUNT(*) AS TongSoMau,
             SUM(CASE WHEN t.TonCai >= ISNULL(hh.LoaiRi, 1) THEN 1 ELSE 0 END) AS SoMauConTon
      FROM vw_TonTheoMau t
      JOIN TheKhoHangHoa hh ON hh.MaHangID = t.MaHangID
      GROUP BY t.MaHangID
    )
    SELECT h.MaHangID, h.MaHang, h.AnhDaiDien,
           ISNULL(tg.TongSoMau, 0) AS TongSoMau, ISNULL(tg.SoMauConTon, 0) AS SoMauConTon
    FROM TheKhoHangHoa h
    LEFT JOIN tong tg ON tg.MaHangID = h.MaHangID
    LEFT JOIN DanhMucNhomSanPham nsp ON nsp.NhomSanPhamID = h.NhomSanPhamID
    LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
    WHERE ${where}
    ORDER BY h.MaHang`);

  // v8.22: Nguyen dán JSON thật ra thấy 2/11 bản ghi có linkAnh = "/" (đúng 1 dấu gạch chéo — không
  // NULL, không rỗng, nên lọt qua điều kiện SQL cũ `LinkAnh IS NOT NULL AND LTRIM(RTRIM(...))<>''`) —
  // KHÔNG phải đường dẫn ảnh thật (ảnh thật luôn dạng /uploads/<file>). Route .zip (v8.17) tình cờ tránh
  // được vì đã có sẵn `rel.indexOf('/uploads/') !== 0` để chặn path traversal — route JSON đếm/Web Share
  // (v8.20) thì CHƯA có điều kiện này. Thêm hàm `laLinkAnhHopLe` dùng CHUNG 1 tiêu chí ở CẢ 2 nhánh, để
  // JSON đếm và thực tải luôn khớp nhau (không sửa lại điều kiện riêng lẻ từng chỗ nữa).
  function laLinkAnhHopLe(link) {
    return typeof link === 'string' && link.indexOf('/uploads/') === 0;
  }
  const idThieuMau = [];
  const dsFile = [];   // { ten, linkAnh } — danh sách cuối cùng để tải/nén
  for (const r of tongTheoMa.recordset) {
    const duMau = r.TongSoMau === 0 || r.SoMauConTon >= r.TongSoMau;
    if (duMau) { if (laLinkAnhHopLe(r.AnhDaiDien)) dsFile.push({ ten: sachTenFileAnh(r.MaHang), linkAnh: r.AnhDaiDien }); }
    else idThieuMau.push(r.MaHangID);
  }

  if (idThieuMau.length) {
    const rq2 = pool.request();
    const idParams = idThieuMau.map((id, i) => { rq2.input('id' + i, sql.Int, id); return '@id' + i; }).join(',');
    const chiTiet = await rq2.query(`
      SELECT h.MaHang, ms.TenMau, t.LinkAnh
      FROM vw_TonTheoMau t
      JOIN MauSac ms ON ms.MauSacID = t.MauSacID
      JOIN TheKhoHangHoa h ON h.MaHangID = t.MaHangID
      WHERE t.MaHangID IN (${idParams}) AND t.TonCai >= ISNULL(h.LoaiRi, 1) AND t.LinkAnh IS NOT NULL AND LTRIM(RTRIM(t.LinkAnh)) <> ''
      ORDER BY h.MaHang, ms.TenMau`);
    for (const c of chiTiet.recordset) {
      if (!laLinkAnhHopLe(c.LinkAnh)) continue;   // chặn rác kiểu "/" lọt qua điều kiện SQL phía trên
      dsFile.push({ ten: `${sachTenFileAnh(c.MaHang)}_${sachTenFileAnh(c.TenMau)}`, linkAnh: c.LinkAnh });
    }
  }
  return dsFile;   // đã lọc rỗng ảnh ở cả 2 nhánh — mọi phần tử ở đây CHẮC CHẮN có linkAnh
}

router.get('/items/anh-ton-kho', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const pool = await getPool();
    res.json({ success: true, data: await layDsAnhTaiVe(pool, req.query) });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lấy danh sách ảnh: ' + err.message });
  }
});

/* v8.17 — Nguyen test thực tế bản v8.16 (tải TỪNG ảnh một) thấy 3 vấn đề trên điện thoại: (1) Safari
   không tự lưu, phải bấm "Lưu ảnh" thủ công từng cái — chậm; (2) mở ảnh ra là ĐIỀU HƯỚNG cả trang
   sang xem ảnh đó, thoát khỏi vòng lặp JS đang chạy nên chỉ tải được ĐÚNG ảnh đầu tiên rồi dừng; (3)
   cần thêm nút thoát khi ảnh hiện ra. Cách sửa TẬN GỐC cho cả 3: đổi hẳn sang 1 file NÉN (.zip) DUY
   NHẤT chứa mọi ảnh — không còn mở/điều hướng ảnh nào giữa chừng, không còn vòng lặp nào để bị chặn
   giữa chừng, và không có "nút thoát" nào cần thêm vì không có ảnh nào tự mở ra nữa.
   Dùng thư viện `archiver` — vừa thêm vào package.json, CHƯA CÓ trong node_modules (không cài được
   qua npm trong phiên này). require() ĐẶT TRONG hàm (không phải đầu file) để thiếu thư viện chỉ làm
   ĐÚNG route này báo lỗi rõ ràng, không làm sập toàn bộ server lúc khởi động. */
router.get('/items/anh-ton-kho.zip', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  let archiver;
  try { archiver = require('archiver'); }
  catch (e) {
    return res.status(500).json({ success: false, message: 'Chưa cài thư viện nén (archiver). Vào thư mục backend chạy lệnh: npm install — rồi thử lại.' });
  }
  try {
    const pool = await getPool();
    const ds = await layDsAnhTaiVe(pool, req.query);
    if (!ds.length) return res.status(400).json({ success: false, message: 'Không có mã hàng nào còn tồn kho và có sẵn ảnh khớp bộ lọc đang chọn.' });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="anh_mau_con_ton_kho.zip"');
    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.on('warning', (e) => console.warn('[anh-ton-kho.zip]', e.message));
    archive.on('error', (err) => { console.error(err); try { if (!res.headersSent) res.status(500); res.end(); } catch (e2) {} });
    archive.pipe(res);

    const tenDaDung = new Set();   // tránh trùng tên file trong zip nếu 2 mục cùng ra 1 tên gốc
    for (const c of ds) {
      const rel = String(c.linkAnh || '');
      if (rel.indexOf('/uploads/') !== 0) continue;   // chỉ nhận đúng dạng đường dẫn nội bộ đã biết (an toàn)
      const tenFileGoc = path.basename(rel);           // path.basename tự chặn path traversal ("../..")
      const fileDisk = path.join(UPLOAD_DIR, tenFileGoc);
      if (!fs.existsSync(fileDisk)) continue;           // ảnh bị xóa thủ công khỏi ổ đĩa -> bỏ qua, không chặn cả zip
      const duoi = path.extname(tenFileGoc) || '.jpg';
      let ten = `${c.ten}${duoi}`;
      let dem = 2;
      while (tenDaDung.has(ten)) ten = `${c.ten}_${dem++}${duoi}`;
      tenDaDung.add(ten);
      archive.file(fileDisk, { name: ten });
    }
    await archive.finalize();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(400).json({ success: false, message: 'Lỗi khi tạo file nén ảnh: ' + err.message });
  }
});

// ============ TAO / CAP NHAT THE KHO ============
// v5.46: giải mã màu cho 1 dòng chi tiết — ưu tiên mauSacId; nếu chỉ có tenMau (người dùng gõ tự do)
// thì tìm theo tên, chưa có thì TẠO màu mới trong MauSac (sinh MaMau duy nhất từ tên, bỏ dấu + hoa).
function slugMaMau(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 26) || 'MAU';
}
async function resolveMauSacId(pool, c) {
  if (c.mauSacId != null && String(c.mauSacId).trim() !== '' && !isNaN(Number(c.mauSacId))) return Number(c.mauSacId);
  const ten = (c.tenMau || '').trim();
  if (!ten) return null;
  const found = (await pool.request().input('t', sql.NVarChar, ten).query('SELECT MauSacID FROM MauSac WHERE TenMau=@t')).recordset[0];
  if (found) return found.MauSacID;
  let base = slugMaMau(ten), code = base, i = 1;
  while ((await pool.request().input('m', sql.NVarChar, code).query('SELECT 1 AS x FROM MauSac WHERE MaMau=@m')).recordset[0]) {
    i++; code = (base + i).slice(0, 30);
  }
  const ins = await pool.request().input('MaMau', sql.NVarChar, code).input('TenMau', sql.NVarChar, ten)
    .query('INSERT INTO MauSac (MaMau, TenMau) OUTPUT INSERTED.MauSacID VALUES (@MaMau, @TenMau)');
  return ins.recordset[0].MauSacID;
}

/* ================================================================================================
   v6.93 — BO SUNG THE KHO CHO MA HANG DA CO SAN (MOT DUONG DUY NHAT).

   Goi tu POST /items MOI KHI ma hang da ton tai — KHONG con phu thuoc co `tuPhieuNKID`.
   ⚠️ v6.89 tung lam duong nay chi chay khi request den TU PHIEU NHAP KHO. Nhu vay cung mot viec
   "tao the kho" lai co HAI luong ghi khac nhau tuy cho bam vao: bam o tab The kho thi bao loi
   "Ma hang da ton tai", bam o phieu nhap thi lai bo sung duoc. Nguoi dung yeu cau: nghiep vu co
   tu 2 luong tro len PHAI dung chung MOT form nhap lieu va MOT luong du lieu.
   => Nay moi loi vao deu di qua day. Frontend chiu trach nhiem HOI XAC NHAN truoc khi gui (de nguoi
      dung go trung ma do vo y khong bi gop nham vao ma khac).

   Chi cap nhat cac truong "phan the kho" + THEM cac dong mau con thieu.

   ⚠️ CHI THEM MAU, KHONG XOA, KHONG DAT LAI NhapCai cua mau da co:
     - Xoa mau la mat luon NhapCai/XuatCai cua mau do (lich su ban hang di theo).
     - Dat lai NhapCai tu form nay la nguy hiem: form duoc mo o che do TAO MOI nen o "Nhap" thuong
       de trong/0. Ghi de 0 len mot mau dang co ton la lam bien ton ma khong ai biet.
   Muon SUA con so thi dung dung chuc nang Sua the kho (PUT /items/:id).
   ================================================================================================ */
async function boSungTheKhoChoMaDaCo(req, res, pool, maHangId) {
  const b = req.body || {};
  const coCongKhai = await coCotCongKhaiTheKho(pool);
  /* v7.46: TenHoaDon — KHONG boc ISNULL (o nay phai XOA duoc), chi ghi khi form CO gui truong. */
  const guiTenHD = Object.prototype.hasOwnProperty.call(b, 'tenHoaDon');
  const coTenHD = guiTenHD && await coCotTenHoaDon(pool);
  /* v11.73: ViTriKho — như TenHoaDon: chỉ ghi khi form CÓ gửi (xoá được), và chỉ khi đã có cột. */
  const guiViTri = Object.prototype.hasOwnProperty.call(b, 'viTriKho');
  const coViTri = guiViTri && await coCotViTriKho(pool);
  /* ISNULL o MOI truong: form co the khong gui het (vd khong doi anh, khong khai lai DVT). Khong boc
     ISNULL la gui thieu mot truong = xoa trang truong do — dung loi da tung co o PUT /items/:id. */
  await pool.request()
    .input('id', sql.Int, maHangId)
    .input('TenHoaDon', sql.NVarChar, guiTenHD ? (String(b.tenHoaDon || '').trim() || null) : null)
    .input('TenHang', sql.NVarChar, b.tenHang || null)
    .input('GiaBan', sql.Decimal(14, 2), b.giaBan === undefined || b.giaBan === null || b.giaBan === '' ? null : b.giaBan)
    .input('LoaiRi', sql.Int, b.loaiRi || null)
    .input('TheKhoDanhMucID', sql.Int, b.theKhoDanhMucId || null)
    .input('AnhDaiDien', sql.NVarChar, b.anhDaiDien || null)
    .input('GhiChu', sql.NVarChar, b.ghiChu || null)
    .input('DonViCoBan', sql.NVarChar, b.donViCoBan || null)
    .input('DonViQuyDoi', sql.NVarChar, b.donViQuyDoi || null)
    .input('NhomSanPhamID', sql.Int, b.nhomSanPhamId || null)
    .input('MaBarcode', sql.NVarChar, b.maBarcode || null)
    .input('CongKhai', sql.Bit, b.congKhai === undefined || b.congKhai === null ? null : (b.congKhai ? 1 : 0))
    .input('ViTriKho', sql.NVarChar, guiViTri ? chuanViTriKho(b.viTriKho) : null)
    .query(`UPDATE TheKhoHangHoa SET
              TenHang         = ISNULL(@TenHang, TenHang),
              GiaBan          = ISNULL(@GiaBan, GiaBan),
              LoaiRi          = ISNULL(@LoaiRi, LoaiRi),
              TheKhoDanhMucID = ISNULL(@TheKhoDanhMucID, TheKhoDanhMucID),
              AnhDaiDien      = ISNULL(@AnhDaiDien, AnhDaiDien),
              GhiChu          = ISNULL(@GhiChu, GhiChu),
              DonViCoBan      = ISNULL(@DonViCoBan, DonViCoBan),
              DonViQuyDoi     = ISNULL(@DonViQuyDoi, DonViQuyDoi),
              NhomSanPhamID   = ISNULL(@NhomSanPhamID, NhomSanPhamID),
              MaBarcode       = ISNULL(@MaBarcode, MaBarcode)
              ${coCongKhai ? ', CongKhai = ISNULL(@CongKhai, CongKhai)' : ''}
              ${coTenHD ? ', TenHoaDon = @TenHoaDon' : ''}
              ${coViTri ? ', ViTriKho = @ViTriKho' : ''}
            WHERE MaHangID = @id`);

  let themMau = 0;
  if (Array.isArray(b.colors)) {
    for (const c of b.colors) {
      const mid = await resolveMauSacId(pool, c);
      if (!mid) continue;
      /* ⚠️ NhapCai LUON = 0 tren duong nay, KHONG nhan c.nhap tu form.
         So luong cua phieu nhap kho DA nam trong ton qua nguon chung tu (vw_TonTheoMau). Neu form gui
         so len (nguoi dung go vao o "Nhap") va o day ghi vao NhapCai thi ton DEM HAI LAN. Frontend co
         khoa o do lai, nhung khong tin frontend — chan o backend moi chac. */
      const kq = await pool.request()
        .input('MaHangID', sql.Int, maHangId).input('MauSacID', sql.Int, mid)
        .input('LinkAnh', sql.NVarChar, c.linkAnh || null)
        .input('SoCatCai', sql.Int, Number(c.soCat || 0))
        .input('NhapCai', sql.Int, 0)
        .input('GhiChu', sql.NVarChar, c.ghiChu || null)
        .query(`IF NOT EXISTS (SELECT 1 FROM TheKhoChiTietMau WHERE MaHangID=@MaHangID AND MauSacID=@MauSacID)
                  INSERT INTO TheKhoChiTietMau (MaHangID, MauSacID, LinkAnh, SoCatCai, NhapCai, XuatCai, GhiChu)
                  VALUES (@MaHangID, @MauSacID, @LinkAnh, @SoCatCai, @NhapCai, 0, @GhiChu)
                ELSE
                  UPDATE TheKhoChiTietMau
                     SET LinkAnh = ISNULL(@LinkAnh, LinkAnh), GhiChu = ISNULL(@GhiChu, GhiChu)
                   WHERE MaHangID=@MaHangID AND MauSacID=@MauSacID`);
      themMau += kq.rowsAffected[0] || 0;
    }
  }
  return res.json({
    success: true,
    data: { maHangId, maHang: String(b.maHang || '').trim().toUpperCase(), boSung: true },
    message: `Mã ${String(b.maHang || '').trim().toUpperCase()} đã có trong danh mục — đã bổ sung thẻ kho (${themMau} dòng màu). Tồn kho không thay đổi.`
      + (guiViTri && chuanViTriKho(b.viTriKho) && !coViTri ? ' Vị trí kho CHƯA lưu được — chạy database\\migration_v944.sql rồi khai lại.' : '')
  });
}

router.post('/items', requireAuth, requirePermission('KHOHANG', 'create'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const {
      maHang, tenHang, giaBan, loaiRi, theKhoDanhMucId, anhDaiDien, ghiChu, colors,
      loaiHang, donHangId, donViCoBan, donViQuyDoi, nhomSanPhamId,
      // v7.46: ten ghi tren HOA DON GTGT (migration_v690). De trong = hoa don lay tenHang.
      tenHoaDon,
      // v5.17 (muc 1.1): 2 truong moi phuc vu chuc nang "Báo giá Aloha" - xem migration_v517.sql.
      giaAloha, maBarcode,
      // v6.71: cong tac HIEN ma hang nay tren catalogue cong khai. Khong gui = HIEN (giu thoi quen cu).
      congKhai,
      // v6.21: KHONG con nhan % CK theo tung ma hang (v6.20) - ty le CK nay dung chung, o CauHinhHeThong.
      viTriKho   // v11.73: vi tri trong kho (day / ke) — migration_v944
    } = req.body;
    if (!maHang || !tenHang) return res.status(400).json({ success: false, message: 'Thiếu mã hàng hoặc tên hàng.' });
    const pool = await getPool();

    /* ⚠️ So sanh PHAI chuan hoa giong luc INSERT (.trim().toUpperCase()). Ban cu so chuoi nguyen ban
       nen go khac hoa/thuong la lot qua check JS roi vo o UNIQUE cua SQL Server, ra cau loi kho hieu. */
    const maChuan = String(maHang).trim().toUpperCase();
    const exists = await pool.request().input('m', sql.NVarChar, maChuan)
      .query('SELECT MaHangID FROM TheKhoHangHoa WHERE MaHang=@m');
    /* v6.93: ma da ton tai -> BO SUNG the kho cho ma do, KHONG bao loi. Mot duong duy nhat cho moi
       loi vao (tab The kho, hay nut "Tao the kho" o phieu nhap kho). Xem ghi chu o
       boSungTheKhoChoMaDaCo(). Frontend hoi xac nhan truoc khi gui. */
    if (exists.recordset.length) {
      return boSungTheKhoChoMaDaCo(req, res, pool, exists.recordset[0].MaHangID);
    }

    // LoaiHang chi nhan 2 gia tri hop le; DonHangID chi luu khi la Nha san xuat (theo dung schema v4.0)
    const loaiHangVal = loaiHang === 'NhaSanXuat' ? 'NhaSanXuat' : 'DatNgoai';
    const coCongKhai = await coCotCongKhaiTheKho(pool);   // v6.71
    const coTenHD = await coCotTenHoaDon(pool);            // v7.46
    const coViTri = await coCotViTriKho(pool);             // v11.73: dò cột trước khi chèn (§0.1-3)

    const result = await pool.request()
      .input('MaHang', sql.NVarChar, maChuan)
      .input('TenHang', sql.NVarChar, tenHang)
      .input('TenHoaDon', sql.NVarChar, String(tenHoaDon || '').trim() || null)
      .input('GiaBan', sql.Decimal(14, 2), giaBan || 0)
      .input('LoaiRi', sql.Int, loaiRi || 1)
      .input('TheKhoDanhMucID', sql.Int, theKhoDanhMucId || null)
      .input('AnhDaiDien', sql.NVarChar, anhDaiDien || null)
      .input('GhiChu', sql.NVarChar, ghiChu || null)
      .input('LoaiHang', sql.NVarChar, loaiHangVal)
      .input('DonHangID', sql.Int, loaiHangVal === 'NhaSanXuat' ? (donHangId || null) : null)
      .input('DonViCoBan', sql.NVarChar, donViCoBan || 'Cái')
      .input('DonViQuyDoi', sql.NVarChar, donViQuyDoi || 'Ri')
      .input('NhomSanPhamID', sql.Int, nhomSanPhamId || null)
      .input('GiaAloha', sql.Decimal(14, 2), giaAloha || null)
      .input('MaBarcode', sql.NVarChar, maBarcode || null)
      .input('CongKhai', sql.Bit, congKhai === undefined || congKhai === null ? 1 : (congKhai ? 1 : 0))
      .input('ViTriKho', sql.NVarChar, chuanViTriKho(viTriKho))
      .query(`INSERT INTO TheKhoHangHoa (MaHang, TenHang, GiaBan, LoaiRi, TheKhoDanhMucID, AnhDaiDien, GhiChu, LoaiHang, DonHangID, DonViCoBan, DonViQuyDoi, NhomSanPhamID, GiaAloha, MaBarcode${coCongKhai ? ', CongKhai' : ''}${coTenHD ? ', TenHoaDon' : ''}${coViTri ? ', ViTriKho' : ''})
              OUTPUT INSERTED.MaHangID
              VALUES (@MaHang, @TenHang, @GiaBan, @LoaiRi, @TheKhoDanhMucID, @AnhDaiDien, @GhiChu, @LoaiHang, @DonHangID, @DonViCoBan, @DonViQuyDoi, @NhomSanPhamID, @GiaAloha, @MaBarcode${coCongKhai ? ', @CongKhai' : ''}${coTenHD ? ', @TenHoaDon' : ''}${coViTri ? ', @ViTriKho' : ''})`);
    const maHangId = result.recordset[0].MaHangID;

    // v5.9.1: DA XOA phep nhan "* (loaiRi || 1)" o day - BUG, khong phai thiet ke. schema.sql tu ghi ro
    // ngay tai cot LoaiRi: "cong thuc SoCatCai/NhapCai/XuatCai KHONG doi, chi doi nhan hien thi" - nghia
    // la SoCatCai/NhapCai LUON la so dem theo don vi CO BAN (Cai), LoaiRi CHI dung de hien thi quy doi
    // (xem fmtDualUnit() o module.khohang.js, da lam dung tu truoc). Nhan them loaiRi o day lam sai lech
    // ngay tu luc TAO MOI (vd nguoi dung go "Số cắt: 100" cho 1 hang LoaiRi=5 se bi luu thanh 500).
    if (Array.isArray(colors)) {
      for (const c of colors) {
        const mid = await resolveMauSacId(pool, c);   // v5.46: màu tự do -> tự tạo MauSac nếu chưa có
        if (!mid) continue;
        await pool.request()
          .input('MaHangID', sql.Int, maHangId)
          .input('MauSacID', sql.Int, mid)
          .input('LinkAnh', sql.NVarChar, c.linkAnh || null)
          .input('SoCatCai', sql.Int, Number(c.soCat || 0))
          .input('NhapCai', sql.Int, Number(c.nhap || 0))
          .input('GhiChu', sql.NVarChar, c.ghiChu || null)
          .query(`INSERT INTO TheKhoChiTietMau (MaHangID, MauSacID, LinkAnh, SoCatCai, NhapCai, XuatCai, GhiChu)
                  VALUES (@MaHangID, @MauSacID, @LinkAnh, @SoCatCai, @NhapCai, 0, @GhiChu)`);
      }
    }
    /* v11.73: gửi vị trí mà cột chưa có ⇒ nói thẳng trong message (frontend đang toast kq.message), không im lặng bỏ qua. */
    res.json({ success: true, data: { maHangId, maHang }, ...(chuanViTriKho(viTriKho) && !coViTri ? { message: 'Đã tạo thẻ kho. Vị trí kho CHƯA lưu được — chạy database\\migration_v944.sql trên máy chủ rồi khai lại.' } : {}) });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu thẻ kho: ' + err.message });
  }
});

/* ================================================================================================
   v6.71 — BẬT/TẮT CÔNG KHAI 1 MÃ HÀNG (route RIÊNG, chỉ đụng đúng 1 cột).

   ⚠️ TUYỆT ĐỐI KHÔNG dùng PUT /items/:id để làm việc này. Câu UPDATE ở đó đặt thẳng
   `TenHang=@TenHang, GiaBan=@GiaBan, LoaiRi=@LoaiRi, LoaiHang=..., DonViCoBan=...` KHÔNG bọc ISNULL,
   nên gửi thiếu trường nào là XÓA TRẮNG trường đó. Nút bật/tắt ở danh sách chỉ có mỗi cờ công khai
   trong tay -> gọi PUT chung là mất tên hàng, mất giá, mất đơn vị tính của mã đó.
   Route này chỉ chạm đúng cột CongKhai nên không thể làm hỏng gì khác.
   ⚠️ Phải khai TRƯỚC PUT /items/:id — Express khớp route theo thứ tự khai báo.
   ================================================================================================ */
router.put('/items/:id/congkhai', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  const pool = await getPool();
  if (!await coCotCongKhaiTheKho(pool)) {
    return res.status(400).json({ success: false, message: 'Chưa chạy migration_v679 nên chưa bật/tắt công khai theo mã hàng được.' });
  }
  const bat = !!(req.body || {}).congKhai;
  const kq = await pool.request()
    .input('id', sql.Int, req.params.id)
    .input('ck', sql.Bit, bat ? 1 : 0)
    .query('UPDATE TheKhoHangHoa SET CongKhai=@ck WHERE MaHangID=@id');
  if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy mã hàng.' });
  res.json({ success: true, data: { MaHangID: Number(req.params.id), CongKhai: bat ? 1 : 0 } });
});

/* ================================================================================================
   v9.51 — GHI MÃ VẠCH cho MỘT mã hàng ngay tại dòng Thẻ kho (Nguyen 13/11: "danh mục hàng hóa chưa có
   cột mã vạch"). Trước đây MaBarcode chỉ sửa được trong form Sửa thẻ kho (không thấy ở danh sách, không
   có cách điền nhanh cho hàng trăm mã trước khi dùng quét mã vạch v9.50).
   · Chỉ đụng ĐÚNG MỘT cột MaBarcode — KHÔNG đi qua PUT /items/:id (câu UPDATE 15 cột + vòng màu, đã
     từng làm mất ảnh màu — v9.03). Gửi rỗng = XÓA mã vạch (NULL); PUT /items/:id bọc ISNULL nên không
     xóa được, đây là đường xóa duy nhất.
   · Trùng với mã hàng khác ⇒ 409 kèm tên mã đang giữ. So TRÙNG bằng chuanHoa() của tra cứu Zalo (bỏ
     dấu, hoa, bỏ ký tự không phải chữ số) — cùng luật với quét v9.50 ("8938-000111" và "8938000111" là
     một); quét từ chối chọn khi trùng nên phải chặn từ lúc nhập.
   · Xóa chỉ mục tra cứu Zalo (traCuuHangCongKhai) để mã vạch mới dùng được ngay, không đợi 60 s.
   ================================================================================================ */
/* === v9.51 MA VACH THE KHO — BAT DAU === */
router.put('/items/:id/mavach', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    if (!(id > 0)) return res.status(400).json({ success: false, message: 'Thiếu mã hàng.' });
    const b = req.body || {};
    const maVach = String(b.maBarcode == null ? '' : b.maBarcode).trim();
    if (maVach.length > 50) return res.status(400).json({ success: false, message: 'Mã vạch tối đa 50 ký tự.' });
    const traCuu = require('../utils/traCuuHangCongKhai');
    if (maVach) {
      const chuan = traCuu.chuanHoa(maVach);
      if (!chuan) return res.status(400).json({ success: false, message: 'Mã vạch phải có chữ hoặc số.' });
      const khac = (await pool.request().input('id', sql.Int, id)
        .query('SELECT MaHangID, MaHang, MaBarcode FROM TheKhoHangHoa WHERE MaBarcode IS NOT NULL AND MaHangID <> @id')).recordset;
      const trung = khac.find(r => traCuu.chuanHoa(r.MaBarcode) === chuan);
      if (trung) {
        return res.status(409).json({ success: false, message: `Mã vạch "${maVach}" đang gắn cho mã hàng ${trung.MaHang} — một mã vạch chỉ thuộc một mã hàng. Sửa bên đó trước nếu muốn chuyển.` });
      }
    }
    const kq = await pool.request().input('id', sql.Int, id).input('b', sql.NVarChar, maVach || null)
      .query('UPDATE TheKhoHangHoa SET MaBarcode = @b WHERE MaHangID = @id');
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy mã hàng.' });
    try { traCuu.xoaChiMuc(); } catch (e) { /* tra cứu Zalo tự nạp lại sau 60 s */ }
    res.json({ success: true, data: { MaHangID: id, MaBarcode: maVach || null } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi ghi mã vạch: ' + err.message });
  }
});
/* === v9.51 MA VACH THE KHO — KET THUC === */

/* v11.73 — VỊ TRÍ TRONG KHO ngay tại dòng (route RIÊNG, chỉ đụng đúng cột ViTriKho — cùng lý do với /congkhai và /mavach:
   PUT /items/:id không bọc ISNULL ở nhiều cột, gửi thiếu là xoá trắng). Chưa chạy migration_v944 ⇒ 503 nói rõ file phải chạy.
   ⚠️ Phải khai TRƯỚC PUT /items/:id — Express khớp route theo thứ tự khai báo. */
router.put('/items/:id/vitri', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    if (!(id > 0)) return res.status(400).json({ success: false, message: 'Thiếu mã hàng.' });
    if (!await coCotViTriKho(pool)) return res.status(503).json({ success: false, message: 'Chưa có cột Vị trí kho trên máy chủ — chạy: sqlcmd -S . -E -d QLNoiBo -i database\\migration_v944.sql' });
    const viTri = chuanViTriKho((req.body || {}).viTriKho);
    const kq = await pool.request().input('id', sql.Int, id).input('v', sql.NVarChar, viTri)
      .query('UPDATE TheKhoHangHoa SET ViTriKho = @v WHERE MaHangID = @id');
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy mã hàng.' });
    res.json({ success: true, data: { MaHangID: id, ViTriKho: viTri } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi ghi vị trí kho: ' + err.message });
  }
});

// v8.24: Chuyển danh mục thẻ kho HÀNG LOẠT — Nguyen: đổi Danh mục thẻ kho (TheKhoDanhMucID) cho nhiều
// mã hàng cùng lúc từ danh sách Thẻ kho hàng hóa (tick checkbox), thay vì mở form Sửa từng mã một.
// LƯU Ý NGHIỆP VỤ: Danh mục thẻ kho CŨNG LÀ danh mục hiển thị trên Catalogue công khai (xem public.js,
// TheKhoDanhMuc.CongKhai/Slug) — đổi danh mục ở đây tức là đổi luôn mục khách xem online nhìn thấy mã
// hàng đó. Đây là hành vi ĐÚNG theo xác nhận của Nguyen (2026-09-21) — KHÔNG cảnh báo/chặn riêng khi
// danh mục đích đang ẩn khỏi Catalogue.
// 1 câu UPDATE DUY NHẤT (atomic) — không lặp N lần gọi PUT /items/:id từ frontend (tránh nửa chừng lỗi
// giữa chừng làm vài mã đổi, vài mã không). Route NÀY PHẢI đứng TRƯỚC `PUT /items/:id` bên dưới — 2
// route cùng 2 segment "/items/:x", đăng ký sau route :id thì Express nuốt "bulk-danhmuc" làm giá trị
// :id (đúng lỗi đã từng dính ở HIKVISION v5.59/60, xem reference_qlnoibo_... trong memory).
router.put('/items/bulk-danhmuc', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const body = req.body || {};
    const ids = Array.isArray(body.ids)
      ? [...new Set(body.ids.map(Number))].filter(n => Number.isInteger(n) && n > 0)
      : [];
    const dmId = Number(body.theKhoDanhMucId);
    if (!ids.length) return res.status(400).json({ success: false, message: 'Chưa chọn mã hàng nào để chuyển danh mục.' });
    if (!Number.isInteger(dmId) || dmId <= 0) return res.status(400).json({ success: false, message: 'Chưa chọn danh mục đích.' });

    const pool = await getPool();
    const dm = await pool.request().input('dm', sql.Int, dmId)
      .query('SELECT TenTheKho FROM TheKhoDanhMuc WHERE TheKhoDanhMucID=@dm');
    if (!dm.recordset.length) {
      return res.status(400).json({ success: false, message: 'Danh mục đích không tồn tại (có thể vừa bị xóa) — tải lại trang và thử lại.' });
    }

    // Tham số hóa TỪNG ID (không nối chuỗi trực tiếp) — ids đến từ body người dùng gửi lên qua API.
    const rq = pool.request().input('dm', sql.Int, dmId);
    const idParams = ids.map((id, i) => { rq.input('id' + i, sql.Int, id); return '@id' + i; }).join(',');
    const kq = await rq.query(`UPDATE TheKhoHangHoa SET TheKhoDanhMucID=@dm WHERE MaHangID IN (${idParams})`);

    res.json({ success: true, data: { soDaChon: ids.length, soDaCapNhat: kq.rowsAffected[0], tenDanhMuc: dm.recordset[0].TenTheKho } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi chuyển danh mục hàng loạt: ' + err.message });
  }
});

router.put('/items/:id', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const maHangId = req.params.id;
    const {
      maHang, tenHang, giaBan, loaiRi, theKhoDanhMucId, anhDaiDien, ghiChu, colors,
      loaiHang, donHangId, donViCoBan, donViQuyDoi, nhomSanPhamId,
      tenHoaDon,   // v7.46: ten ghi tren hoa don GTGT (gui '' = xoa, khong gui = giu nguyen)
      // v5.17 (muc 1.1): xem migration_v517.sql
      giaAloha, maBarcode,
      congKhai,   // v6.71: không gửi = giữ nguyên trạng thái hiện/ẩn trên catalogue
      // v6.21: bo % CK theo tung ma hang - xem ghi chu o dau file (CauHinhHeThong CK_SHOP/CK_NPP).
      viTriKho   // v11.73: vi tri trong kho — gui '' = xoa, khong gui = giu nguyen (nhu tenHoaDon)
    } = req.body;
    const pool = await getPool();

    // LoaiHang chi nhan 2 gia tri hop le; DonHangID chi luu khi la Nha san xuat (theo dung schema v4.0)
    const loaiHangVal = loaiHang === 'NhaSanXuat' ? 'NhaSanXuat' : 'DatNgoai';

    // v5.52: cho phép SỬA cả Mã hàng — kiểm tra không trùng thẻ kho khác trước khi lưu.
    if (maHang) {
      const dup = await pool.request().input('m', sql.NVarChar, maHang.trim().toUpperCase()).input('id', sql.Int, maHangId)
        .query('SELECT MaHangID FROM TheKhoHangHoa WHERE MaHang=@m AND MaHangID<>@id');
      if (dup.recordset.length) return res.status(400).json({ success: false, message: 'Mã hàng đã tồn tại ở thẻ kho khác.' });
    }

    // v5.65: đánh dấu LẦN LƯU CUỐI để danh sách xếp mã vừa sửa lên đầu (migration_v658).
    // Chưa chạy migration -> bỏ qua, không làm hỏng thao tác lưu.
    const capNhatLanLuu = (await coCotUpdatedAtTheKho(pool)) ? ', UpdatedAt=SYSDATETIME()' : '';
    const coCongKhai = await coCotCongKhaiTheKho(pool);   // v6.71
    /* v7.46: TenHoaDon — KHONG boc ISNULL vi day la o phai XOA duoc (khai sai roi muon bo trong de
       hoa don lay lai TenHang). Chi ghi khi form CO gui truong nay. */
    const guiTenHD = Object.prototype.hasOwnProperty.call(req.body, 'tenHoaDon');
    const coTenHD = guiTenHD && await coCotTenHoaDon(pool);
    /* v11.73: ViTriKho — như TenHoaDon: ô phải XOÁ được, chỉ ghi khi form CÓ gửi; màn khác gọi PUT này không gửi ⇒ giữ nguyên. */
    const guiViTri = Object.prototype.hasOwnProperty.call(req.body, 'viTriKho');
    const coViTri = guiViTri && await coCotViTriKho(pool);

    await pool.request()
      .input('TenHoaDon', sql.NVarChar, guiTenHD ? (String(tenHoaDon || '').trim() || null) : null)
      .input('ViTriKho', sql.NVarChar, guiViTri ? chuanViTriKho(viTriKho) : null)
      /* Không gửi `congKhai` = GIỮ NGUYÊN giá trị cũ (ISNULL trong câu UPDATE), không mặc định bật lại.
         Các màn khác cũng gọi PUT này mà không biết đến cờ công khai — mặc định bật là chúng vô tình
         bỏ ẩn những mã người dùng đã cố ý giấu. */
      .input('CongKhai', sql.Bit, congKhai === undefined || congKhai === null ? null : (congKhai ? 1 : 0))
      .input('id', sql.Int, maHangId)
      .input('MaHang', sql.NVarChar, maHang ? maHang.trim().toUpperCase() : null)
      .input('TenHang', sql.NVarChar, tenHang)
      .input('GiaBan', sql.Decimal(14, 2), giaBan || 0)
      .input('LoaiRi', sql.Int, loaiRi || 1)
      .input('TheKhoDanhMucID', sql.Int, theKhoDanhMucId || null)
      .input('AnhDaiDien', sql.NVarChar, anhDaiDien || null)
      .input('GhiChu', sql.NVarChar, ghiChu || null)
      .input('LoaiHang', sql.NVarChar, loaiHangVal)
      .input('DonHangID', sql.Int, loaiHangVal === 'NhaSanXuat' ? (donHangId || null) : null)
      .input('DonViCoBan', sql.NVarChar, donViCoBan || 'Cái')
      .input('DonViQuyDoi', sql.NVarChar, donViQuyDoi || 'Ri')
      .input('NhomSanPhamID', sql.Int, nhomSanPhamId || null)
      .input('GiaAloha', sql.Decimal(14, 2), giaAloha || null)
      .input('MaBarcode', sql.NVarChar, maBarcode || null)
      .query(`UPDATE TheKhoHangHoa SET MaHang=ISNULL(@MaHang, MaHang), TenHang=@TenHang, GiaBan=@GiaBan, LoaiRi=@LoaiRi,
              TheKhoDanhMucID=ISNULL(@TheKhoDanhMucID, TheKhoDanhMucID), AnhDaiDien=ISNULL(@AnhDaiDien, AnhDaiDien), GhiChu=ISNULL(@GhiChu, GhiChu),
              LoaiHang=@LoaiHang, DonHangID=@DonHangID, DonViCoBan=@DonViCoBan, DonViQuyDoi=@DonViQuyDoi,
              NhomSanPhamID=ISNULL(@NhomSanPhamID, NhomSanPhamID), GiaAloha=ISNULL(@GiaAloha, GiaAloha), MaBarcode=ISNULL(@MaBarcode, MaBarcode)
              ${coCongKhai ? ', CongKhai=ISNULL(@CongKhai, CongKhai)' : ''}
              ${coTenHD ? ', TenHoaDon=@TenHoaDon' : ''}
              ${coViTri ? ', ViTriKho=@ViTriKho' : ''}
              ${capNhatLanLuu}
              WHERE MaHangID=@id`);

    // v5.9.1: DA XOA phep nhan "* (loaiRi || 1)" o day - day chinh la nguyen nhan bug "sua thẻ kho la
    // so luong nhan len": form Sua dien san SoCatCai/NhapCai HIEN CO (dung don vi Cai) vao o nhap, nhung
    // luc luu lai NHAN THEM loaiRi mot lan nua - moi lan mo Sua roi bam Luu (ke ca khong doi gi) se lam
    // so luong tang gap loaiRi lan. Xac nhan qua chinh comment goc trong schema.sql (cot LoaiRi): "cong
    // thuc SoCatCai/NhapCai/XuatCai KHONG doi, chi doi nhan hien thi" - dung y la KHONG nhan/chia gi ca.
    if (Array.isArray(colors)) {
      const keepIds = [];
      for (const c of colors) {
        const mid = await resolveMauSacId(pool, c);   // v5.46: màu tự do -> tự tạo MauSac nếu chưa có
        if (!mid) continue;
        const existing = await pool.request()
          .input('id', sql.Int, maHangId).input('ms', sql.Int, mid)
          .query('SELECT ID, XuatCai FROM TheKhoChiTietMau WHERE MaHangID=@id AND MauSacID=@ms');
        const soCatCai = Number(c.soCat || 0);
        const nhapCai = Number(c.nhap || 0);
        if (existing.recordset.length) {
          await pool.request()
            .input('rowId', sql.Int, existing.recordset[0].ID)
            .input('SoCatCai', sql.Int, soCatCai).input('NhapCai', sql.Int, nhapCai)
            .input('LinkAnh', sql.NVarChar, c.linkAnh || null)
            .input('GhiChu', sql.NVarChar, c.ghiChu || null)
            .query(`UPDATE TheKhoChiTietMau SET SoCatCai=@SoCatCai, NhapCai=@NhapCai,
                    LinkAnh = ISNULL(@LinkAnh, LinkAnh), GhiChu=@GhiChu WHERE ID=@rowId`);
          keepIds.push(existing.recordset[0].ID);
        } else {
          const ins = await pool.request()
            .input('MaHangID', sql.Int, maHangId).input('MauSacID', sql.Int, mid)
            .input('LinkAnh', sql.NVarChar, c.linkAnh || null)
            .input('SoCatCai', sql.Int, soCatCai).input('NhapCai', sql.Int, nhapCai)
            .input('GhiChu', sql.NVarChar, c.ghiChu || null)
            .query(`INSERT INTO TheKhoChiTietMau (MaHangID, MauSacID, LinkAnh, SoCatCai, NhapCai, XuatCai, GhiChu)
                    OUTPUT INSERTED.ID VALUES (@MaHangID, @MauSacID, @LinkAnh, @SoCatCai, @NhapCai, 0, @GhiChu)`);
          keepIds.push(ins.recordset[0].ID);
        }
      }
      /* ================================================================================================
         🔴 v9.03 — KHÔNG XÓA DÒNG MÀU CÒN ĐANG ĐƯỢC DÙNG. Đây là thủ phạm của lỗi Nguyen báo
         2026-10-25: "một số mã hàng hóa khi làm phiếu nhập tải ảnh lên nhưng ở thẻ kho hàng hóa không
         có ảnh từng màu… trong thư mục upload của server CÓ ảnh".

         `vw_TonTheoMau` là UNION của TheKhoChiTietMau **và** vw_NhapKhoTuPhieu (migration_v682). Nên
         xóa dòng màu ở đây KHÔNG làm màu biến mất khỏi màn hình: màu vẫn hiện (vì phiếu nhập còn số
         lượng) nhưng `LinkAnh` thành NULL ⇒ thẻ kho và catalogue mất ảnh, file vẫn nằm trong /uploads.
         Không có thông báo nào. Chỉ cần một lần mở Sửa thẻ kho mà form gửi thiếu một dòng màu (vd màu
         đó chưa được vẽ ra trong form) là ảnh của màu đó mất vĩnh viễn.

         Nay CHỈ xóa dòng thật sự rỗng VÀ không còn nguồn nào dùng:
           - mọi số liệu khai tay = 0 (SoCat / Nhap / Xuat), VÀ
           - không có số lượng đến từ phiếu nhập kho (vw_NhapKhoTuPhieu), VÀ
           - không có ảnh / ghi chú đang lưu — xóa ảnh là mất dữ liệu người dùng đã tải lên.
         Dòng bị giữ lại được đếm và BÁO RA, không im lặng.
         ================================================================================================ */
      let giuLai = [];
      if (keepIds.length) {
        giuLai = (await pool.request().input('id', sql.Int, maHangId).query(`
          SELECT ms.TenMau,
                 CASE WHEN ISNULL(ct.LinkAnh, N'') <> N'' THEN 1 ELSE 0 END AS CoAnh
          FROM TheKhoChiTietMau ct
          LEFT JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
          WHERE ct.MaHangID = @id AND ct.ID NOT IN (${keepIds.join(',')})
            AND (ISNULL(ct.SoCatCai,0) <> 0 OR ISNULL(ct.NhapCai,0) <> 0 OR ISNULL(ct.XuatCai,0) <> 0
                 OR ISNULL(ct.LinkAnh, N'') <> N'' OR ISNULL(ct.GhiChu, N'') <> N''
                 OR EXISTS (SELECT 1 FROM vw_NhapKhoTuPhieu pk
                             WHERE pk.MaHangID = ct.MaHangID AND pk.MauSacID = ct.MauSacID))`)).recordset;
        await pool.request().input('id', sql.Int, maHangId).query(`
          DELETE FROM TheKhoChiTietMau
          WHERE MaHangID = @id AND ID NOT IN (${keepIds.join(',')})
            AND ISNULL(SoCatCai,0) = 0 AND ISNULL(NhapCai,0) = 0 AND ISNULL(XuatCai,0) = 0
            AND ISNULL(LinkAnh, N'') = N'' AND ISNULL(GhiChu, N'') = N''
            AND NOT EXISTS (SELECT 1 FROM vw_NhapKhoTuPhieu pk
                             WHERE pk.MaHangID = TheKhoChiTietMau.MaHangID
                               AND pk.MauSacID = TheKhoChiTietMau.MauSacID)`);
      }
      if (giuLai.length) {
        return res.json({ success: true, message: 'Đã lưu thẻ kho. GIỮ LẠI ' + giuLai.length + ' dòng màu không có trong form ('
          + giuLai.map(g => (g.TenMau || '?') + (g.CoAnh ? ' — có ảnh' : '')).join(', ')
          + ') vì còn số liệu / ảnh / hàng từ phiếu nhập kho. Muốn bỏ hẳn thì xóa số liệu của màu đó trước.' });
      }
    }
    /* v11.73: form gửi vị trí mà cột chưa có ⇒ nói thẳng, không im lặng bỏ qua. */
    if (guiViTri && chuanViTriKho(viTriKho) && !coViTri) return res.json({ success: true, message: 'Đã lưu thẻ kho. Vị trí kho CHƯA lưu được — chạy database\\migration_v944.sql trên máy chủ rồi khai lại.' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi cập nhật thẻ kho: ' + err.message });
  }
});

// v5.3 (muc 2): xoa the kho theo phan quyen (requirePermission 'delete' cap phan he + requireChucNang
// 'items' cap chuc nang - ca 2 deu phai cho phep). TheKhoChiTietMau tu xoa theo (ON DELETE CASCADE),
// nhung DonKhachDatHang.MaHangID KHONG cascade - kiem tra truoc de bao loi de hieu thay vi de SQL Server
// nem loi rang buoc FK kho hieu, giong dung cach lam voi Xoa lenh SX / Xoa phieu kho vai.
router.delete('/items/:id', requireAuth, requirePermission('KHOHANG', 'delete'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = req.params.id;
    const donCheck = await pool.request().input('id', sql.Int, id).query('SELECT COUNT(*) AS C FROM DonKhachDatHang WHERE MaHangID=@id');
    if (donCheck.recordset[0].C > 0) {
      return res.status(400).json({ success: false, message: 'Không thể xóa: mã hàng này đã có đơn khách đặt hàng liên kết. Hủy/xóa các đơn đó trước.' });
    }
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM TheKhoHangHoa WHERE MaHangID=@id');
    if (!result.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy thẻ kho.' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xóa thẻ kho: ' + err.message });
  }
});

// ============ DAT HANG (KHACH DAT HANG) ============
// v5.0 (Phase 4): truoc day route nay tang XuatCai vo dieu kien, khong doi chieu ton hien co
// (NhapCai-XuatCai) -> co the len don vuot ton thuc te, lam TongTon o vw_TonKhoHangHoa am, sai lech
// voi kho thuc. Nay kiem tra TRUOC (khong ghi gi) cho TAT CA dong trong don, neu co bat ky dong nao
// khong du ton thi tra loi 400 kem chi tiet, KHONG ghi don nao - tranh ghi mot phan don.
// v5.46.1: quy số lượng đơn (theo đơn vị người đặt) về ĐƠN VỊ CHÍNH của mã hàng.
// Nhập/Xuất/Tồn (TheKhoChiTietMau) lưu theo ĐƠN VỊ CHÍNH — nên trừ tồn phải theo đơn vị chính,
// KHÔNG nhân hệ số thành Cái (bug cũ làm hàng đơn vị chính = Ri bị trừ gấp hệ số).
function orderQtyToBase(soLuong, orderDonVi, donViCoBan, loaiRi, donViQuyDoi) {
  const n = Number(soLuong) || 0, he = Number(loaiRi) || 1;
  /* v6.31: dùng ĐVT quy đổi CỦA CHÍNH MÃ HÀNG thay cho chuỗi 'Ri' — xem ghi chú ở đầu file. */
  const mh = { DonViCoBan: donViCoBan, DonViQuyDoi: donViQuyDoi };
  const cai = laDonViGop(orderDonVi, mh) ? n * he : n;        // -> đơn vị GỐC
  const base = donViChinhLaGop(mh) ? cai / he : cai;          // -> ĐƠN VỊ CHÍNH (đơn vị lưu tồn)
  return Math.round(base);
}

router.post('/orders', requireAuth, requirePermission('KHOHANG', 'create'), requireChucNang('KHOHANG', 'orders'), async (req, res) => {
  try {
    const user = req.session.user;
    const { tenKhach, items } = req.body;
    if (!tenKhach || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ success: false, message: 'Thiếu tên khách hoặc danh sách sản phẩm đặt.' });
    }
    const pool = await getPool();

    // Buoc 1: quy ve DON VI CHINH cua tung ma hang (KHONG phai luon Cai) + doi chieu ton hien co cho
    // TUNG dong, gop theo MaHangID+MauSacID (1 don co the co nhieu dong cung 1 ma hang+mau).
    const need = new Map();          // key "maHangId:mauSacId" -> SL theo ĐƠN VỊ CHÍNH
    const baseByMaHang = new Map();  // maHangId -> DonViCoBan (để báo lỗi đúng đơn vị)
    const lineInfo = [];
    for (const item of items) {
      const infoResult = await pool.request().input('id', sql.Int, item.maHangId)
        .query(`SELECT h.LoaiRi, h.DonViCoBan, h.DonViQuyDoi, h.MaHang, h.TenHang FROM TheKhoHangHoa h WHERE h.MaHangID=@id`);
      if (!infoResult.recordset.length) return res.status(400).json({ success: false, message: 'Mã hàng không tồn tại.' });
      const rowH = infoResult.recordset[0];
      const donViCoBan = rowH.DonViCoBan || 'Cái';
      baseByMaHang.set(String(item.maHangId), donViCoBan);
      const slGoc = Number(item.soLuong) || 0;
      const slChinh = orderQtyToBase(slGoc, item.donVi, donViCoBan, rowH.LoaiRi, rowH.DonViQuyDoi);
      /* v6.24.1: mã QUẢN KHO THEO RI thì tồn chỉ lưu được số Ri nguyên — đặt lẻ vài cái sẽ bị LÀM TRÒN
         (1 Cái → 0 Ri: giữ hàng = 0; 7 Cái → 1 Ri: thiếu 1 cái). Chặn ngay từ lúc lên đơn cho khỏi
         lệch tồn về sau. Xem thông báo tương tự ở routes/banhang.js. */
      const heSoH = Number(rowH.LoaiRi) || 1;
      const soCaiH = laDonViGop(item.donVi, rowH) ? slGoc * heSoH : slGoc;
      if (donViChinhLaGop(rowH) && heSoH > 1 && soCaiH % heSoH !== 0) {
        return res.status(400).json({ success: false, message:
          `Mã ${rowH.MaHang} đang QUẢN KHO THEO RI (1 Ri = ${heSoH} Cái) nên chỉ đặt được bội số của ${heSoH} Cái — đang đặt ${soCaiH} Cái (= ${(soCaiH / heSoH).toFixed(2)} Ri).\n`
          + `Muốn bán lẻ theo cái: chuyển mã này sang quản kho theo CÁI bằng công cụ utils/sua_don_vi_the_kho.js (--den=Cai --quy-doi).` });
      }
      const key = item.maHangId + ':' + item.mauSacId;
      need.set(key, (need.get(key) || 0) + slChinh);
      lineInfo.push({ item, slGoc, maHang: rowH.MaHang, tenHang: rowH.TenHang });
    }

    /* v6.23: đối chiếu với TỒN KHẢ DỤNG = tồn kho − SL các đơn ĐANG GIỮ (Chờ xác nhận/Chờ xử lý,
       chưa xuất phiếu bán hàng). Từ v6.23 đơn đặt KHÔNG trừ tồn nữa (chỉ phiếu bán hàng mới trừ),
       nên nếu vẫn so với tồn kho thô thì cùng một lô hàng sẽ nhận được nhiều đơn hơn số có thật. */
    const giu = await layHangDangGiu(pool);
    const thieu = [];
    for (const [key, slCan] of need.entries()) {
      const [maHangId, mauSacId] = key.split(':');
      // v6.89: vw_TonTheoMau đã gồm nguồn PHIẾU NHẬP KHO (migration_v682).
      const tonResult = await pool.request().input('mh', sql.Int, maHangId).input('ms', sql.Int, mauSacId)
        .query('SELECT TonCai FROM vw_TonTheoMau WHERE MaHangID=@mh AND MauSacID=@ms');
      const tonKho = tonResult.recordset.length ? Number(tonResult.recordset[0].TonCai) : 0;
      const ton = tonKho - (giu.theoMau.get(maHangId + '|' + mauSacId) || 0);
      if (slCan > ton) {
        const line = lineInfo.find(l => String(l.item.maHangId) === maHangId && String(l.item.mauSacId) === mauSacId);
        const dv = baseByMaHang.get(maHangId) || 'ĐVT';
        thieu.push(`${line ? line.maHang + ' - ' + line.tenHang : 'Mã hàng #' + maHangId} (màu #${mauSacId}): cần ${slCan} ${dv}, khả dụng ${ton} ${dv} (tồn kho ${tonKho}, đang giữ cho đơn khác ${tonKho - ton})`);
      }
    }
    if (thieu.length) {
      return res.status(400).json({ success: false, message: 'Không đủ tồn khả dụng để lên đơn:\n' + thieu.join('\n') });
    }

    /* Buoc 2: da chac chan du ton cho tat ca dong, tien hanh ghi don.
       ⚠️ v6.23.2 (SUA LOI): cot DaTruTon co DEFAULT = 1 (migration_v657, thoi con tru ton ngay khi
       len don). Tu v6.23 don CHI GIU HANG nen phai ghi RO DaTruTon = 0, neu de mac dinh 1 thi:
         - don khong duoc tinh la "dang giu"  -> cot Kha dung KHONG tru don dang cho (loi da bao),
         - huy/xoa don lai HOAN TON mot luong chua tung tru -> ton kho PHONG len.
       Do bang COL_LENGTH de ban CSDL chua chay migration_v657 van chay duoc. */
    const coCotDaTruTon = (await pool.request().query(
      `SELECT COL_LENGTH('DonKhachDatHang','DaTruTon') AS c`)).recordset[0].c != null;
    /* v7.25 — MOT NGHIEP VU, MOT LUONG: nhan vien di tuyen (phan he DMS) dung CHINH route nay, chi
       truyen them shopId / nhanVienId / gheThamID. Truoc do co POST /api/dms/donhang la BAN THU HAI
       cua cung viec "len don" -> hai noi kiem ton khac nhau, som muon lech (bai hoc ghiXuatKho/cong no).
       Do cot truoc de ban CSDL chua chay migration_v687 van len don binh thuong. */
    const coCotShopNV = (await pool.request().query(
      `SELECT COL_LENGTH('DonKhachDatHang','ShopID') AS s, COL_LENGTH('DonKhachDatHang','NhanVienID') AS n`)).recordset[0];
    const coShop = coCotShopNV.s != null && coCotShopNV.n != null;
    const shopId = coShop && req.body.shopId ? Number(req.body.shopId) : null;
    const coTenShopDon = (await pool.request().query(
      `SELECT COL_LENGTH('DonKhachDatHang','TenShop') AS c`)).recordset[0].c != null;
    const nvId = coShop && req.body.nhanVienId ? Number(req.body.nhanVienId) : null;
    /* v10.36 — màn "Zalo bán hàng" cũng lên đơn qua ĐÚNG route này (một nghiệp vụ, một luồng — như
       DMS v7.25), chỉ gắn thêm nguồn 'Zalo' để tab Đơn khách đặt biết đơn từ đâu tới. Danh sách trắng:
       chỉ nhận 'Zalo'; giá trị lạ bỏ qua chứ không ghi. Dò cột trước — CSDL chưa có cột thì bỏ. */
    const nguonDat = String(req.body.nguonDat || '') === 'Zalo' ? 'Zalo' : null;
    const coCotNguon = nguonDat ? (await pool.request().query(
      `SELECT COL_LENGTH('DonKhachDatHang','NguonDat') AS c`)).recordset[0].c != null : false;
    const donIDs = [];
    for (const { item, slGoc } of lineInfo) {
      const cot = ['TenKhach', 'MaHangID', 'MauSacID', 'SoLuongDat', 'DonVi', 'NguoiTaoID'];
      const val = ['@TenKhach', '@MaHangID', '@MauSacID', '@SoLuongDat', '@DonVi', '@NguoiTaoID'];
      if (coCotDaTruTon) { cot.push('DaTruTon'); val.push('0'); }
      if (nguonDat && coCotNguon) { cot.push('NguonDat'); val.push("N'Zalo'"); }
      if (shopId) { cot.push('ShopID'); val.push('@ShopID'); }
      /* v7.28: snapshot ten shop de xoa shop ve sau van biet don nay lay o dau. */
      if (shopId && coTenShopDon) {
        cot.push('TenShop');
        val.push("(SELECT s2.MaShop + N' · ' + s2.TenShop FROM ShopBanLe s2 WHERE s2.ShopID = @ShopID)");
      }
      if (nvId) { cot.push('NhanVienID'); val.push('@NhanVienID'); }
      const rq = pool.request()
        .input('TenKhach', sql.NVarChar, tenKhach)
        .input('MaHangID', sql.Int, item.maHangId)
        .input('MauSacID', sql.Int, item.mauSacId)
        .input('SoLuongDat', sql.Int, slGoc)
        .input('DonVi', sql.NVarChar, item.donVi || 'Cái')
        .input('NguoiTaoID', sql.Int, user.userId);
      if (shopId) rq.input('ShopID', sql.Int, shopId);
      if (nvId) rq.input('NhanVienID', sql.Int, nvId);
      const r = await rq.query(`INSERT INTO DonKhachDatHang (${cot.join(', ')})
                                OUTPUT INSERTED.DonID VALUES (${val.join(', ')})`);
      donIDs.push(r.recordset[0].DonID);
    }
    /* Gan don dau tien vao LAN GHE THAM + danh dau 'Có đơn' — mo lan ghe la thay no ra don gi. */
    if (req.body.gheThamID && donIDs.length && (await pool.request()
        .query(`SELECT OBJECT_ID('GheTham') AS o`)).recordset[0].o != null) {
      await pool.request().input('g', sql.Int, req.body.gheThamID).input('d', sql.Int, donIDs[0])
        .query(`UPDATE GheTham SET DonID = @d, KetQua = N'Có đơn' WHERE GheThamID = @g`);
    }
    if (shopId) {
      await pool.request().input('id', sql.Int, shopId)
        .query(`UPDATE ShopBanLe SET TrangThai = N'Đang bán', UpdatedAt = SYSDATETIME()
                WHERE ShopID = @id AND TrangThai = N'Tiềm năng'`);
    }
    /* v6.23: ĐÃ BỎ đoạn trừ tồn ở đây (trước là XuatCai += SL ngay khi lên đơn, v5.65).
       Nay đơn chỉ GIỮ hàng; tồn kho chỉ giảm khi xuất PHIẾU BÁN HÀNG (routes/banhang.js) — chỗ trừ
       tồn DUY NHẤT của hệ thống. Vì vậy DaTruTon để 0 (mặc định của cột) và các đường hủy/xóa đơn
       vẫn chạy đúng vì chúng chỉ hoàn tồn khi DaTruTon = 1 (đơn cũ trước v6.23). */
    /* v10.36: trả luôn mã các dòng đơn vừa ghi — màn Zalo cần để dựng tin "chốt đơn" báo khách. Thêm
       trường, không đổi trường cũ: mọi nơi đang gọi route này chỉ đọc `success`. */
    res.json({ success: true, donIDs });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lên đơn: ' + err.message });
  }
});

router.get('/orders', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    /* v5.64.1: các cột NguonDat/GhiChuKhach/DaTruTon/TaiKhoanKhachID/ThoiGianXacNhan do
       migration_v657 thêm. Nếu máy chủ đã cập nhật code mà CHƯA chạy (hoặc chạy chưa xong)
       migration đó thì câu SELECT sẽ lỗi "Invalid column name" -> TRẮNG MÀN HÌNH.
       Nay: kiểm tra cột có tồn tại không rồi mới chọn -> màn hình LUÔN mở được, kèm cảnh báo
       nhắc chạy migration (thay vì chết cả tab). */
    const coCotMoi = (await pool.request().query(
      `SELECT COL_LENGTH('DonKhachDatHang','DaTruTon') AS DaTruTon,
              COL_LENGTH('DonKhachDatHang','NguonDat') AS NguonDat`)).recordset[0] || {};
    const duCot = coCotMoi.DaTruTon != null && coCotMoi.NguonDat != null;
    // v6.23: kèm PhieuBHID (frontend dùng để biết đơn đã lên phiếu bán hàng chưa) — dò cột như các cột mới khác.
    const coPhieuBH = (await pool.request().query(`SELECT COL_LENGTH('DonKhachDatHang','PhieuBHID') AS c`)).recordset[0].c != null;
    const cotPBH = coPhieuBH ? ', o.PhieuBHID' : ', CAST(NULL AS INT) AS PhieuBHID';
    const cotMoi = (duCot
      ? `, o.NguonDat, o.GhiChuKhach, o.DaTruTon, o.TaiKhoanKhachID, o.ThoiGianXacNhan`
      : `, CAST(N'NoiBo' AS NVARCHAR(20)) AS NguonDat, CAST(NULL AS NVARCHAR(500)) AS GhiChuKhach,
          CAST(1 AS BIT) AS DaTruTon, CAST(NULL AS INT) AS TaiKhoanKhachID, CAST(NULL AS DATETIME2) AS ThoiGianXacNhan`) + cotPBH;
    /* v8.07 — MẶC ĐỊNH CHỈ TRẢ ĐƠN CHƯA XỬ LÝ XONG (Chờ xác nhận / Chờ xử lý).
       Nguyen: hiện đã 6216 đơn cộng dồn — SELECT không lọc kéo cả lịch sử mỗi lần mở tab là nguyên
       nhân chính khiến màn "Đơn khách đặt hàng" chậm mỗi lần truy cập (xem
       memory: project_qlnoibo_donkhachdathang_cham.md). Cùng đúng 2 trạng thái đã dùng làm mốc
       "đang chờ xử lý" ở layHangDangGiu() (banhang.js) và uuTien() (module.khohang.js) — không bịa
       nhóm trạng thái mới. Muốn xem lại đơn cũ (Đã giao/Đã hủy/Đã xuất hàng) thì FE gọi kèm ?tatCa=1
       (checkbox "Xem tất cả" trên màn hình) — lúc đó mới trả đầy đủ như trước v8.07. */
    const xemTatCa = req.query.tatCa === '1' || req.query.tatCa === 'true';
    const dkTrangThai = xemTatCa ? '' : `WHERE o.TrangThai IN (N'Chờ xác nhận', N'Chờ xử lý')`;
    /* v8.07 — ĐƠN TỪ WEB: khớp về ĐÚNG khách trong Danh mục khách hàng qua liên kết
       TaiKhoanKhach.KhachHangID (wired lượt trước — xem project_qlnoibo_v807_taikhoankhach_khachhang.md),
       thay vì chỉ có chuỗi TenKhach do khách tự gõ lúc đặt (có thể lệch dấu/khoảng trắng với danh mục).
       Nguyen: "đơn khách đặt từ web ở đơn khách đặt hàng và lên phiếu bán hàng hiển thị theo tên danh mục."
       CHỈ trả thêm 2 cột để FE tự quyết định hiển thị/khớp — KHÔNG đụng TenKhach gốc ở đây, KHÔNG đụng
       cách công nợ gộp theo tên (xem đầu file congno.js) — đơn nội bộ (không qua tài khoản khách) thì
       TaiKhoanKhachID/KhachHangIDLienKet đều NULL, hành vi giữ nguyên như cũ. */
    const lkDanhMuc = duCot
      ? `LEFT JOIN TaiKhoanKhach tkk ON tkk.TaiKhoanKhachID = o.TaiKhoanKhachID
         LEFT JOIN KhachHang khtk ON khtk.KhachHangID = tkk.KhachHangID`
      : '';
    const cotDanhMuc = duCot
      ? `, khtk.KhachHangID AS KhachHangIDLienKet, khtk.TenKhachHang AS TenKhachDanhMuc`
      : `, CAST(NULL AS INT) AS KhachHangIDLienKet, CAST(NULL AS NVARCHAR(150)) AS TenKhachDanhMuc`;
    const result = await pool.request().query(`
      SELECT o.DonID, o.ThoiGian, o.TenKhach, o.MaHangID, o.MauSacID, h.MaHang, h.TenHang, ms.TenMau, o.SoLuongDat, o.DonVi, o.TrangThai,
             h.AnhDaiDien,   /* v5.65: cột Ảnh (ảnh đại diện chung của mã hàng) */
             h.GiaBan, h.LoaiRi, h.DonViCoBan, h.DonViQuyDoi   /* v6.21: bảng kê in cần giá + quy đổi SL ra Cái */
             ${cotMoi}${cotDanhMuc}
      FROM DonKhachDatHang o
      JOIN TheKhoHangHoa h ON h.MaHangID = o.MaHangID
      JOIN MauSac ms ON ms.MauSacID = o.MauSacID
      ${lkDanhMuc}
      ${dkTrangThai}
      /* v6.76: cùng thứ tự ưu tiên với frontend (nhomDon) — đơn CHƯA XỬ LÝ XONG lên trên cùng.
         Để backend trả một kiểu, frontend sắp một kiểu thì lúc phân trang/xuất Excel sẽ ra thứ tự khác
         với thứ tự người dùng đang nhìn trên màn hình. */
      ORDER BY CASE o.TrangThai WHEN N'Chờ xác nhận' THEN 0 WHEN N'Chờ xử lý' THEN 1 ELSE 2 END,
               o.ThoiGian DESC`);
    /* ============================================================================================
       v8.70 — KHUYẾN MÃI trên màn Đơn khách đặt hàng.
       ⚠️ `DonKhachDatHang` KHÔNG có cột giá/%CK nào (chỉ khách + mã + màu + SL + trạng thái), nên ở
       đây KHÔNG lưu gì — chỉ TRA SỐNG theo hôm nay để màn hình hiện nhãn "mã này đang khuyến mãi,
       chương trình nào, bao nhiêu %". Con số chỉ thực sự chốt khi lập Phiếu bán hàng.
       Nhờ vậy giá không nhảy bất ngờ ở bước lập phiếu — đúng ý "nó chung 1 chương trình".
       Dùng CHUNG utils/khuyenMai.js với phiếu bán hàng, không viết lại công thức. */
    let khuyenMai = {};
    try {
      khuyenMai = await layKhuyenMaiTheoNgay(pool, sql, new Date(),
        [...new Set(result.recordset.map(r => r.MaHangID))]);
    } catch (e) { khuyenMai = {}; }   // chưa chạy migration_v870 thì màn hình vẫn mở bình thường
    res.json({
      success: true, data: result.recordset,
      xemTatCa,   // v8.07: FE dùng để hiện đúng trạng thái ô "Xem tất cả" + thông báo phù hợp khi rỗng
      tyLeCK: await layTyLeCK(pool),   // v6.21: để bảng kê in tính giá sau CK shop/NPP
      khuyenMai,                       // v8.70: map MaHangID -> { PhanTramCK, ChuongTrinhID, TenChuongTrinh }
      canhBao: duCot ? null : 'Chưa chạy database/migration_v657.sql — chức năng khách tự đặt hàng trên web chưa dùng được (đang hiển thị theo dữ liệu cũ).'
    });
  } catch (err) {
    console.error('[khohang GET /orders] ', err);
    res.status(500).json({ success: false, message: 'Lỗi khi tải danh sách đơn đặt hàng: ' + err.message });
  }
});

/* v6.21: XUẤT EXCEL danh sách đơn khách đặt hàng.
   - GỘP theo (Khách + Mã hàng + Màu + Đơn vị + NGÀY): 1 mã hàng cùng màu khách đặt nhiều lần trong
     cùng 1 ngày -> 1 dòng, SL cộng dồn. Gộp thêm theo ĐƠN VỊ vì "10 Cái" và "10 Ri" KHÔNG được cộng.
   - Kèm Giá bán / Giá sau CK shop / Giá sau CK NPP + Thành tiền theo từng mức giá.
   - Nhận đúng 5 bộ lọc của màn hình (khach/maHang/mau/trangThai/tg) để file khớp những gì đang thấy;
     `tg` khớp KIỂU CHUỖI trên "dd/MM/yyyy" nên nhận cả tháng "MM/yyyy" y như ô lọc trên giao diện. */
router.get('/orders/export', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const ck = await layTyLeCK(pool);
    const rows = (await pool.request().query(`
      SELECT o.DonID, o.ThoiGian, o.TenKhach, o.MaHangID, o.MauSacID, h.MaHang, h.TenHang, ms.TenMau,
             o.SoLuongDat, o.DonVi, o.TrangThai, h.GiaBan, h.LoaiRi, h.DonViCoBan, h.DonViQuyDoi
      FROM DonKhachDatHang o
      JOIN TheKhoHangHoa h ON h.MaHangID = o.MaHangID
      JOIN MauSac ms ON ms.MauSacID = o.MauSacID
      ORDER BY o.ThoiGian DESC`)).recordset;

    const hai = n => String(n).padStart(2, '0');
    const ngayVN = d => { const x = new Date(d); return isNaN(x) ? '' : `${hai(x.getDate())}/${hai(x.getMonth() + 1)}/${x.getFullYear()}`; };
    const loc = { khach: req.query.khach || '', maHang: req.query.maHang || '', mau: req.query.mau || '', trangThai: req.query.trangThai || '', tg: (req.query.tg || '').trim().toLowerCase() };
    const daLoc = rows.filter(o => (!loc.khach || o.TenKhach === loc.khach)
      && (!loc.maHang || o.MaHang === loc.maHang)
      && (!loc.mau || o.TenMau === loc.mau)
      && (!loc.trangThai || o.TrangThai === loc.trangThai)
      && (!loc.tg || ngayVN(o.ThoiGian).toLowerCase().includes(loc.tg)));

    const nhom = new Map();
    daLoc.forEach(o => {
      const ngay = ngayVN(o.ThoiGian);
      const key = [ngay, o.TenKhach || '', o.MaHangID, o.MauSacID, o.DonVi || ''].join('|');
      if (!nhom.has(key)) nhom.set(key, { Ngay: ngay, TenKhach: o.TenKhach, MaHang: o.MaHang, TenHang: o.TenHang, TenMau: o.TenMau, DonVi: o.DonVi, GiaBan: o.GiaBan, LoaiRi: o.LoaiRi,
        DonViCoBan: o.DonViCoBan, DonViQuyDoi: o.DonViQuyDoi,   /* v6.31: để slSangCai nhận diện đơn vị gộp */
        SoLuongDat: 0, SoDon: 0, TrangThai: new Set(), ts: new Date(o.ThoiGian).getTime() || 0 });
      const g = nhom.get(key);
      g.SoLuongDat += Number(o.SoLuongDat) || 0;
      g.SoDon += 1;
      g.TrangThai.add(o.TrangThai);
    });
    const dsNhom = [...nhom.values()].sort((a, b) => b.ts - a.ts || String(a.TenKhach).localeCompare(String(b.TenKhach), 'vi'));

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Đơn khách đặt hàng');
    ws.columns = [
      { header: 'Ngày', key: 'Ngay', width: 12 },
      { header: 'Khách', key: 'TenKhach', width: 22 },
      { header: 'Mã hàng', key: 'MaHang', width: 16 },
      { header: 'Tên hàng', key: 'TenHang', width: 28 },
      { header: 'Màu', key: 'TenMau', width: 14 },
      { header: 'SL (đã gộp)', key: 'SoLuongDat', width: 12 },
      { header: 'Đơn vị', key: 'DonVi', width: 9 },
      // v6.21.1: giá là giá 1 CÁI -> phải có SL quy về Cái, thành tiền tính trên cột này.
      { header: 'SL quy đổi (Cái)', key: 'SoLuongCai', width: 15 },
      { header: 'Số đơn gộp', key: 'SoDon', width: 11 },
      { header: 'Trạng thái', key: 'TrangThai', width: 16 },
      { header: 'Giá bán (đ/Cái)', key: 'GiaBan', width: 15 },
      { header: `Giá sau CK shop (đ/Cái, CK ${ck.shop}%)`, key: 'GiaShop', width: 22 },
      { header: `Giá sau CK NPP (đ/Cái, CK ${ck.npp}% trên giá shop)`, key: 'GiaNPP', width: 28 },
      { header: 'Thành tiền (giá bán)', key: 'TTBan', width: 18 },
      { header: 'Thành tiền (giá shop)', key: 'TTShop', width: 18 },
      { header: 'Thành tiền (giá NPP)', key: 'TTNPP', width: 18 }
    ];
    ws.getRow(1).font = { bold: true };
    dsNhom.forEach(g => {
      const gShop = giaShopSauCK(g.GiaBan, ck), gNPP = giaNPPSauCK(g.GiaBan, ck);
      const slCai = slSangCai(g.SoLuongDat, g.DonVi, g.LoaiRi, g);
      ws.addRow({
        Ngay: g.Ngay, TenKhach: g.TenKhach, MaHang: g.MaHang, TenHang: g.TenHang, TenMau: g.TenMau,
        SoLuongDat: Number(g.SoLuongDat) || 0, DonVi: g.DonVi, SoLuongCai: slCai,
        SoDon: g.SoDon, TrangThai: [...g.TrangThai].join(', '),
        GiaBan: g.GiaBan, GiaShop: gShop, GiaNPP: gNPP,
        TTBan: Math.round((Number(g.GiaBan) || 0) * slCai), TTShop: Math.round(gShop * slCai), TTNPP: Math.round(gNPP * slCai)
      });
    });
    /* Dòng TỔNG: cộng SL quy đổi (Cái) — cộng được vì đã cùng đơn vị — và 3 cột tiền.
       Lấy chữ cái cột bằng ws.getColumn(key).letter, KHÔNG viết cứng 'M2:M...': thêm/bớt 1 cột là
       công thức viết cứng lệch ngay mà không báo lỗi gì. */
    if (dsNhom.length) {
      const dongCuoi = ws.rowCount;
      const cot = key => ws.getColumn(key).letter;
      const tong = key => ({ formula: `SUM(${cot(key)}2:${cot(key)}${dongCuoi})` });
      const r = ws.addRow({ TenKhach: 'TỔNG', SoLuongCai: tong('SoLuongCai'), TTBan: tong('TTBan'), TTShop: tong('TTShop'), TTNPP: tong('TTNPP') });
      r.font = { bold: true };
    }
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="don_khach_dat_hang.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('[khohang GET /orders/export] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi xuất Excel: ' + err.message });
  }
});

router.put('/orders/:id/status', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const { newStatus } = req.body;
    const current = await pool.request().input('id', sql.Int, req.params.id).query('SELECT * FROM DonKhachDatHang WHERE DonID=@id');
    if (!current.recordset.length) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn.' });
    const row = current.recordset[0];
    if (row.TrangThai === newStatus || row.TrangThai === 'Đã hủy') {
      return res.status(400).json({ success: false, message: 'Không thể thay đổi trạng thái.' });
    }
    /* v6.23 (CHẶN LỖ HỔNG TỒN KHO): 'Đã giao' là quy trình CŨ (in phiếu giao hàng → Đã giao) và nó
       KHÔNG trừ tồn. Từ v6.23 đơn chỉ giữ hàng, nên nếu cho chuyển sang 'Đã giao' thì hàng vừa không
       bị trừ khỏi kho, vừa thôi được tính là "đang giữ" ⇒ lô hàng đó bán được LẦN THỨ HAI.
       Vì vậy: chỉ cho 'Đã giao' khi tồn ĐÃ ra khỏi kho thật (đơn cũ DaTruTon=1, hoặc đã có phiếu bán hàng). */
    const tonDaRa = (row.DaTruTon === undefined || row.DaTruTon === null) ? true : !!row.DaTruTon;
    if (newStatus === 'Đã giao' && !tonDaRa && !row.PhieuBHID) {
      return res.status(400).json({ success: false,
        message: 'Đơn này chưa xuất hàng khỏi kho. Hãy dùng "🧾 Chuyển sang phiếu bán hàng" — phiếu bán hàng mới là chứng từ trừ tồn kho và ghi công nợ (từ v6.23).' });
    }
    /* v7.19: chặn theo DỮ LIỆU THẬT, không theo cờ. Đơn còn nằm trong phiếu chưa hủy -> chặn, nêu
       đúng số phiếu. Đơn MỒ CÔI (cờ nói 'Đã xuất hàng' mà không phiếu nào chứa nó — thường do một
       dòng đã bị xóa khỏi phiếu) -> CHO xử lý, và gỡ luôn cờ phiếu để dữ liệu thôi mâu thuẫn. */
    if (row.TrangThai === 'Đã xuất hàng' || row.PhieuBHID) {
      const pBH = await phieuBHDangChuaDon(pool, req.params.id);
      if (pBH) {
        return res.status(400).json({ success: false, message: `Đơn này đang nằm trong phiếu bán hàng ${pBH.SoPhieu} — muốn đổi thì hủy/sửa phiếu đó (hệ thống sẽ hoàn tồn đúng).` });
      }
      await pool.request().input('id', sql.Int, req.params.id)
        .query(`UPDATE DonKhachDatHang SET PhieuBHID = NULL WHERE DonID = @id`);
      console.warn('[khohang] don #%s la DON MO COI (co "Đã xuất hàng" nhung khong phieu nao chua) -> cho phep doi trang thai.', req.params.id);
    }

    await pool.request().input('id', sql.Int, req.params.id).input('s', sql.NVarChar, newStatus)
      .query('UPDATE DonKhachDatHang SET TrangThai=@s WHERE DonID=@id');

    if (newStatus === 'Đã hủy') {
      /* v5.63 QUAN TRỌNG: chỉ HOÀN TỒN khi đơn này THỰC SỰ đã trừ tồn (DaTruTon=1).
         Đơn khách đặt trên web ở trạng thái 'Chờ xác nhận' CHƯA trừ tồn — nếu vẫn cộng trả như
         trước thì tồn kho sẽ bị THỪA lên (cộng một lượng chưa từng trừ). Cột DaTruTon do
         migration_v657 thêm; đơn cũ mặc định = 1 nên hành vi với dữ liệu cũ KHÔNG đổi. */
      const daTru = row.DaTruTon === undefined || row.DaTruTon === null ? true : !!row.DaTruTon;
      if (daTru) {
        const itemInfo = await pool.request().input('id', sql.Int, row.MaHangID).query('SELECT LoaiRi, DonViCoBan, DonViQuyDoi FROM TheKhoHangHoa WHERE MaHangID=@id');
        const li = itemInfo.recordset[0] || {};
        const slChinh = orderQtyToBase(row.SoLuongDat, row.DonVi, li.DonViCoBan, li.LoaiRi, li.DonViQuyDoi);
        await pool.request().input('mh', sql.Int, row.MaHangID).input('ms', sql.Int, row.MauSacID).input('sl', sql.Int, slChinh)
          .query('UPDATE TheKhoChiTietMau SET XuatCai = XuatCai - @sl WHERE MaHangID=@mh AND MauSacID=@ms');
        await pool.request().input('id', sql.Int, req.params.id)
          .query('UPDATE DonKhachDatHang SET DaTruTon=0 WHERE DonID=@id');
      }
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi cập nhật trạng thái đơn.' });
  }
});

/* v5.63: XÁC NHẬN đơn khách đặt trên web ('Chờ xác nhận' -> 'Chờ xử lý').
   v6.23: KHÔNG còn trừ tồn ở đây. Cả 2 trạng thái 'Chờ xác nhận' và 'Chờ xử lý' đều là GIỮ HÀNG;
   tồn chỉ giảm khi xuất PHIẾU BÁN HÀNG. Xác nhận nay chỉ để nhân viên nhận đơn web vào luồng xử lý.
   Vẫn kiểm tra TỒN KHẢ DỤNG (đã trừ hàng đang giữ cho các đơn khác) để không nhận đơn không có hàng. */
router.put('/orders/:id/xacnhan', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const row = (await pool.request().input('id', sql.Int, req.params.id)
      .query('SELECT * FROM DonKhachDatHang WHERE DonID=@id')).recordset[0];
    if (!row) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn.' });
    if (String(row.TrangThai) === 'Đã hủy') return res.status(400).json({ success: false, message: 'Đơn đã hủy, không xác nhận được.' });
    if (String(row.TrangThai) !== 'Chờ xác nhận') return res.status(400).json({ success: false, message: 'Đơn này đã được xác nhận trước đó.' });

    const h = (await pool.request().input('id', sql.Int, row.MaHangID)
      .query('SELECT MaHang, TenHang, LoaiRi, DonViCoBan, DonViQuyDoi FROM TheKhoHangHoa WHERE MaHangID=@id')).recordset[0] || {};
    const slChinh = orderQtyToBase(row.SoLuongDat, row.DonVi, h.DonViCoBan, h.LoaiRi, h.DonViQuyDoi);

    // v6.89: đọc tồn từ vw_TonTheoMau (gồm nguồn phiếu nhập kho). ChiTietID có thể NULL nếu mã/màu
    // này chỉ có trên phiếu nhập, chưa tạo thẻ kho — vẫn hợp lệ để bán, nên KHÔNG chặn vì thiếu ID.
    const ct = (await pool.request().input('mh', sql.Int, row.MaHangID).input('ms', sql.Int, row.MauSacID)
      .query('SELECT ChiTietID AS ID, TonCai AS TonCon FROM vw_TonTheoMau WHERE MaHangID=@mh AND MauSacID=@ms')).recordset[0];
    if (!ct) return res.status(400).json({ success: false, message: 'Mã hàng/màu này chưa có tồn kho (không có thẻ kho, cũng không có phiếu nhập nào).' });
    // Hàng đang giữ cho các đơn KHÁC (trừ chính đơn này ra, vì nó cũng đang nằm trong danh sách giữ).
    const giu = await layHangDangGiu(pool);
    const giuKhac = (giu.theoMau.get(row.MaHangID + '|' + row.MauSacID) || 0) - slChinh;
    const khaDung = Number(ct.TonCon) - Math.max(0, giuKhac);
    if (khaDung < slChinh) {
      return res.status(400).json({ success: false,
        message: `Không đủ tồn khả dụng để xác nhận: ${h.MaHang || ''} cần ${slChinh} ${h.DonViCoBan || 'Cái'}, khả dụng ${khaDung} (tồn kho ${ct.TonCon}, đang giữ cho đơn khác ${Math.max(0, giuKhac)}).` });
    }
    await pool.request().input('id', sql.Int, req.params.id).input('u', sql.Int, req.session.user.userId)
      .query(`UPDATE DonKhachDatHang SET TrangThai=N'Chờ xử lý', NguoiXacNhanID=@u, ThoiGianXacNhan=SYSDATETIME() WHERE DonID=@id`);
    res.json({ success: true });
  } catch (err) {
    console.error('[orders xacnhan] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi xác nhận đơn: ' + err.message });
  }
});

/* ================================================================================================
   v5.63: TÀI KHOẢN KHÁCH (nhân viên tạo, gửi khách để đăng nhập đặt hàng trên trang công khai).
   KHÔNG có đăng ký tự do. Mật khẩu băm bằng bcrypt như tài khoản nội bộ; API KHÔNG bao giờ trả hash.
   ================================================================================================ */
router.get('/taikhoankhach', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'taikhoankhach'), async (req, res) => {
  try {
    const pool = await getPool();
    /* v8.07: + KhachHangID / TenKhachHang — gắn tài khoản khách với ĐÚNG khách trong Danh mục
       khách hàng (cột KhachHangID đã có từ migration_v657 nhưng chưa từng được đọc/ghi ở đây).
       Nguyen: "tài khoản khách thêm trường danh mục khách hàng ... để khi khách đặt sẽ khớp với
       khách hàng trong danh mục có sẵn". */
    const rows = (await pool.request().query(`
      SELECT k.TaiKhoanKhachID, k.TenDangNhap, k.TenKhach, k.SDT, k.Email, k.DiaChi, k.TrangThai, k.GhiChu,
             k.LanDangNhapCuoi, k.CreatedAt, k.KhachHangID, kh.TenKhachHang,
             (SELECT COUNT(*) FROM DonKhachDatHang d WHERE d.TaiKhoanKhachID = k.TaiKhoanKhachID) AS SoDon
      FROM TaiKhoanKhach k
      LEFT JOIN KhachHang kh ON kh.KhachHangID = k.KhachHangID
      ORDER BY k.TenKhach`)).recordset;
    res.json({ success: true, data: rows });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.post('/taikhoankhach', requireAuth, requirePermission('KHOHANG', 'create'), requireChucNang('KHOHANG', 'taikhoankhach'), async (req, res) => {
  try {
    const b = req.body || {};
    const tenDangNhap = String(b.tenDangNhap || '').trim();
    const matKhau = String(b.matKhau || '');
    const tenKhach = String(b.tenKhach || '').trim();
    if (!tenDangNhap || !tenKhach) return res.status(400).json({ success: false, message: 'Thiếu tên đăng nhập hoặc tên khách.' });
    if (matKhau.length < 4) return res.status(400).json({ success: false, message: 'Mật khẩu tối thiểu 4 ký tự.' });
    const pool = await getPool();
    const hash = await bcrypt.hash(matKhau, 10);
    // v8.07: khachHangId TÙY CHỌN (giống thiết kế gốc của cột — migration_v657) — khách mới lập tài
    // khoản trước khi có trong Danh mục khách hàng thì để trống, gán liên kết sau ở nút Sửa.
    const khId = (b.khachHangId !== undefined && b.khachHangId !== null && b.khachHangId !== '')
      ? parseInt(b.khachHangId, 10) : null;
    const r = await pool.request()
      .input('u', sql.NVarChar, tenDangNhap).input('h', sql.NVarChar, hash).input('t', sql.NVarChar, tenKhach)
      .input('sdt', sql.NVarChar, b.sdt || null).input('em', sql.NVarChar, b.email || null)
      .input('dc', sql.NVarChar, b.diaChi || null).input('tt', sql.NVarChar, b.trangThai || 'Hoạt động')
      .input('gc', sql.NVarChar, b.ghiChu || null).input('kh', sql.Int, Number.isInteger(khId) ? khId : null)
      .query(`INSERT INTO TaiKhoanKhach (TenDangNhap, MatKhauHash, TenKhach, SDT, Email, DiaChi, TrangThai, GhiChu, KhachHangID)
              OUTPUT INSERTED.TaiKhoanKhachID VALUES (@u,@h,@t,@sdt,@em,@dc,@tt,@gc,@kh)`);
    res.json({ success: true, data: { TaiKhoanKhachID: r.recordset[0].TaiKhoanKhachID } });
  } catch (err) {
    console.error(err);
    if (err.number === 2627 || err.number === 2601) return res.status(400).json({ success: false, message: 'Tên đăng nhập này đã có người dùng.' });
    res.status(400).json({ success: false, message: err.message });
  }
});
router.put('/taikhoankhach/:id', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'taikhoankhach'), async (req, res) => {
  try {
    const b = req.body || {};
    const pool = await getPool();
    // v8.07: khachHangId — GHI ĐÈ TRỰC TIẾP (không ISNULL-giữ-nguyên như TenKhach): form Sửa luôn
    // gửi đúng trạng thái ô chọn hiện tại, kể cả khi bỏ chọn để GỠ liên kết (giá trị rỗng -> NULL).
    const khId = (b.khachHangId !== undefined && b.khachHangId !== null && b.khachHangId !== '')
      ? parseInt(b.khachHangId, 10) : null;
    const rq = pool.request().input('id', sql.Int, parseInt(req.params.id, 10))
      .input('t', sql.NVarChar, String(b.tenKhach || '').trim() || null)
      .input('sdt', sql.NVarChar, b.sdt || null).input('em', sql.NVarChar, b.email || null)
      .input('dc', sql.NVarChar, b.diaChi || null).input('tt', sql.NVarChar, b.trangThai || 'Hoạt động')
      .input('gc', sql.NVarChar, b.ghiChu || null).input('kh', sql.Int, Number.isInteger(khId) ? khId : null);
    // Mật khẩu để TRỐNG khi sửa = giữ nguyên mật khẩu cũ (giống cách sửa máy chấm công).
    const matKhau = String(b.matKhau || '');
    rq.input('h', sql.NVarChar, matKhau ? await bcrypt.hash(matKhau, 10) : null);
    await rq.query(`UPDATE TaiKhoanKhach SET TenKhach=ISNULL(@t,TenKhach), SDT=@sdt, Email=@em, DiaChi=@dc,
                    TrangThai=@tt, GhiChu=@gc, MatKhauHash=ISNULL(@h, MatKhauHash), KhachHangID=@kh
                    WHERE TaiKhoanKhachID=@id`);
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/taikhoankhach/:id', requireAuth, requirePermission('KHOHANG', 'delete'), requireChucNang('KHOHANG', 'taikhoankhach'), async (req, res) => {
  try {
    const pool = await getPool();
    // Giữ lịch sử đơn: gỡ liên kết trước rồi mới xóa tài khoản (đơn vẫn còn tên khách).
    await pool.request().input('id', sql.Int, req.params.id)
      .query('UPDATE DonKhachDatHang SET TaiKhoanKhachID=NULL WHERE TaiKhoanKhachID=@id');
    await pool.request().input('id', sql.Int, req.params.id)
      .query('DELETE FROM TaiKhoanKhach WHERE TaiKhoanKhachID=@id');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

// v5.46: XÓA HẲN 1 đơn đặt hàng. Nếu đơn CHƯA "Đã hủy" (tức vẫn đang trừ tồn) thì HOÀN tồn trước khi xóa.
router.delete('/orders/:id', requireAuth, requirePermission('KHOHANG', 'delete'), requireChucNang('KHOHANG', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const cur = (await pool.request().input('id', sql.Int, req.params.id).query('SELECT * FROM DonKhachDatHang WHERE DonID=@id')).recordset[0];
    if (!cur) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn.' });
    /* v6.23: đơn đã lên PHIẾU BÁN HÀNG thì chặn trước, báo câu dễ hiểu — nếu để SQL tự nổ FK
       (PhieuBanHangChiTiet.DonID) người dùng chỉ thấy nguyên văn lỗi "REFERENCE constraint". */
    /* v7.19: dùng chung phieuBHDangChuaDon() — dò cả cột DonIDs (dòng gộp nhiều đơn) và BỎ QUA phiếu
       đã hủy. Bản cũ chỉ xét ct.DonID nên đơn nằm trong dòng gộp thì lọt, còn đơn thuộc phiếu ĐÃ HỦY
       thì bị chặn oan (phiếu hủy đã hoàn tồn, không có lý gì giữ đơn lại). */
    {
      const pBH = await phieuBHDangChuaDon(pool, req.params.id);
      if (pBH) {
        return res.status(400).json({ success: false, message: `Không xóa được: đơn này nằm trong phiếu bán hàng ${pBH.SoPhieu}. Hãy xóa/hủy phiếu bán hàng đó trước.` });
      }
    }
    // v5.63: chỉ hoàn tồn khi đơn ĐÃ TRỪ TỒN (đơn khách 'Chờ xác nhận' chưa trừ -> không cộng trả).
    const daTruTon = cur.DaTruTon === undefined || cur.DaTruTon === null ? (cur.TrangThai !== 'Đã hủy') : !!cur.DaTruTon;
    if (daTruTon) {
      const info = (await pool.request().input('id', sql.Int, cur.MaHangID).query('SELECT LoaiRi, DonViCoBan, DonViQuyDoi FROM TheKhoHangHoa WHERE MaHangID=@id')).recordset[0] || {};
      const slChinh = orderQtyToBase(cur.SoLuongDat, cur.DonVi, info.DonViCoBan, info.LoaiRi, info.DonViQuyDoi);
      await pool.request().input('mh', sql.Int, cur.MaHangID).input('ms', sql.Int, cur.MauSacID).input('sl', sql.Int, slChinh)
        .query('UPDATE TheKhoChiTietMau SET XuatCai = XuatCai - @sl WHERE MaHangID=@mh AND MauSacID=@ms');
    }
    /* v7.42: phieuBHDangChuaDon() o tren CO Y bo qua phieu DA HUY (phieu huy da hoan ton, khong co ly
       gi giu don lai). Nhung dong `PhieuBanHangChiTiet` cua phieu huy VAN CON va DonID cua no van tro
       toi don nay => khoa ngoai FK__PhieuBanH__DonID__... chan cau DELETE ben duoi, nguoi dung chi
       thay nguyen van "REFERENCE constraint". Go ve NULL truoc khi xoa. */
    await pool.request().input('id', sql.Int, req.params.id)
      .query('UPDATE PhieuBanHangChiTiet SET DonID = NULL WHERE DonID = @id');
    await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM DonKhachDatHang WHERE DonID=@id');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xóa đơn: ' + err.message });
  }
});

// v5.49: SỬA 1 đơn đặt hàng (tên khách / mã hàng / màu / SL / đơn vị). Tính lại tồn: hoàn số cũ + trừ số
// mới (theo đơn vị chính), validate đủ tồn TRƯỚC khi ghi. Đơn "Đã hủy" chỉ sửa thông tin, không đụng tồn.
router.put('/orders/:id', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const cur = (await pool.request().input('id', sql.Int, req.params.id).query('SELECT * FROM DonKhachDatHang WHERE DonID=@id')).recordset[0];
    if (!cur) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn.' });
    const { tenKhach, maHangId, mauSacId, soLuong, donVi } = req.body;
    if (!tenKhach || !maHangId || !mauSacId) return res.status(400).json({ success: false, message: 'Thiếu tên khách / mã hàng / màu.' });
    const newSL = Number(soLuong) || 0;
    if (newSL <= 0) return res.status(400).json({ success: false, message: 'Số lượng phải lớn hơn 0.' });
    /* v6.31: TRUOC day ep cung 2 gia tri -> moi don vi khac (Bộ, Tá...) bi NUOT thanh 'Cái'.
       Nay chi nhan don vi HOP LE cua chinh ma hang do (DVT chinh hoac DVT quy doi). */
    const itemDV = (await pool.request().input('id', sql.Int, maHangId)
      .query('SELECT DonViCoBan, DonViQuyDoi FROM TheKhoHangHoa WHERE MaHangID=@id')).recordset[0] || {};
    const dvGo = String(donVi || '').trim();
    const newDonVi = (dvGo && (dvGo === String(itemDV.DonViCoBan || '').trim()
                            || dvGo === String(itemDV.DonViQuyDoi || '').trim()))
      ? dvGo : (itemDV.DonViCoBan || 'Cái');
    const newItem = (await pool.request().input('id', sql.Int, maHangId).query('SELECT LoaiRi, DonViCoBan, DonViQuyDoi FROM TheKhoHangHoa WHERE MaHangID=@id')).recordset[0];
    if (!newItem) return res.status(400).json({ success: false, message: 'Mã hàng không tồn tại.' });
    /* v6.23: đơn ĐÃ XUẤT HÀNG (có phiếu bán hàng) thì KHÔNG sửa ở đây — sửa số lượng mà tồn đã trừ theo
       phiếu sẽ làm lệch cả tồn lẫn công nợ. Muốn sửa: hủy phiếu bán hàng để hệ thống hoàn tồn đúng. */
    if (String(cur.TrangThai) === 'Đã xuất hàng' || cur.PhieuBHID) {
      /* v7.16: nói rõ ĐƯỜNG SỬA thay vì chỉ chặn. Đổi MÀU là việc hay gặp nhất (khách đặt xanh, hết
         xanh nên giao đen) — sửa ngay trên phiếu bán hàng là đủ, đơn tự đồng bộ màu theo phiếu.
         v7.19: chỉ chặn khi đơn THỰC SỰ còn trong một phiếu chưa hủy; đơn mồ côi thì cho sửa. */
      const pBH = await phieuBHDangChuaDon(pool, req.params.id);
      if (pBH) {
        return res.status(400).json({ success: false, message: `Đơn này đang nằm trong PHIẾU BÁN HÀNG ${pBH.SoPhieu}.\n\n`
          + '• Chỉ đổi MÀU: vào Phiếu bán hàng → Sửa → đổi màu ngay trên dòng hàng (tồn kho và đơn này tự cập nhật theo).\n'
          + '• Đổi mã hàng / số lượng: hủy phiếu bán hàng đó trước để hệ thống hoàn tồn đúng, rồi mới sửa đơn.' });
      }
      await pool.request().input('id', sql.Int, req.params.id)
        .query(`UPDATE DonKhachDatHang SET TrangThai = N'Chờ xử lý', PhieuBHID = NULL WHERE DonID = @id`);
      cur.TrangThai = 'Chờ xử lý'; cur.PhieuBHID = null;
      console.warn('[khohang] don #%s MO COI -> tra ve "Chờ xử lý" de sua duoc.', req.params.id);
    }
    /* v6.23 (SỬA LỖI NẶNG): điều kiện cũ là `TrangThai !== 'Đã hủy'` — sai từ v6.23 vì đơn mới KHÔNG
       trừ tồn nữa. Với đơn DaTruTon = 0, "hoàn số cũ" là hoàn một lượng chưa bao giờ bị trừ ⇒ tồn PHỒNG.
       Nay chỉ đụng tồn khi đơn THỰC SỰ đã trừ (dữ liệu cũ trước v6.23); đơn mới chỉ kiểm TỒN KHẢ DỤNG. */
    const daTruTonCu = cur.DaTruTon === undefined || cur.DaTruTon === null
      ? (cur.TrangThai !== 'Đã hủy')     // CSDL chưa có cột (trước migration_v657): giữ hành vi cũ
      : !!cur.DaTruTon;
    const deducting = daTruTonCu;
    const newChinh = orderQtyToBase(newSL, newDonVi, newItem.DonViCoBan, newItem.LoaiRi, newItem.DonViQuyDoi);

    if (!deducting && cur.TrangThai !== 'Đã hủy') {
      // Đơn chỉ đang GIỮ hàng: kiểm tồn khả dụng, trừ phần chính đơn này đang giữ ra.
      const giu = await layHangDangGiu(pool);
      // v6.89: vw_TonTheoMau — gồm nguồn phiếu nhập kho (migration_v682).
      const rowNew = (await pool.request().input('mh', sql.Int, maHangId).input('ms', sql.Int, mauSacId)
        .query('SELECT TonCai FROM vw_TonTheoMau WHERE MaHangID=@mh AND MauSacID=@ms')).recordset[0];
      const tonNew = rowNew ? Number(rowNew.TonCai) : 0;
      const oldItem = (await pool.request().input('id', sql.Int, cur.MaHangID).query('SELECT LoaiRi, DonViCoBan, DonViQuyDoi FROM TheKhoHangHoa WHERE MaHangID=@id')).recordset[0] || {};
      const oldChinh = orderQtyToBase(cur.SoLuongDat, cur.DonVi, oldItem.DonViCoBan, oldItem.LoaiRi, oldItem.DonViQuyDoi);
      const sameMau = String(cur.MaHangID) === String(maHangId) && String(cur.MauSacID) === String(mauSacId);
      const giuKhac = Math.max(0, (giu.theoMau.get(maHangId + '|' + mauSacId) || 0) - (sameMau ? oldChinh : 0));
      const khaDung = tonNew - giuKhac;
      if (newChinh > khaDung) {
        return res.status(400).json({ success: false, message: `Không đủ tồn khả dụng cho mã/màu mới: cần ${newChinh}, khả dụng ${khaDung} (tồn kho ${tonNew}, đang giữ cho đơn khác ${giuKhac}) — theo đơn vị chính.` });
      }
    }

    if (deducting) {
      const oldItem = (await pool.request().input('id', sql.Int, cur.MaHangID).query('SELECT LoaiRi, DonViCoBan, DonViQuyDoi FROM TheKhoHangHoa WHERE MaHangID=@id')).recordset[0] || {};
      const oldChinh = orderQtyToBase(cur.SoLuongDat, cur.DonVi, oldItem.DonViCoBan, oldItem.LoaiRi, oldItem.DonViQuyDoi);
      const sameMau = String(cur.MaHangID) === String(maHangId) && String(cur.MauSacID) === String(mauSacId);
      const rowNew = (await pool.request().input('mh', sql.Int, maHangId).input('ms', sql.Int, mauSacId)
        .query('SELECT TonCai FROM vw_TonTheoMau WHERE MaHangID=@mh AND MauSacID=@ms')).recordset[0];
      const tonNew = rowNew ? Number(rowNew.TonCai) : 0;
      const available = tonNew + (sameMau ? oldChinh : 0);   // nếu cùng màu: hoàn số cũ sẽ trả lại phần này
      if (newChinh > available) return res.status(400).json({ success: false, message: `Không đủ tồn kho cho mã/màu mới: cần ${newChinh}, còn ${available} (đơn vị chính).` });
      // Hoàn số cũ rồi trừ số mới (đã validate ở trên nên không cần rollback).
      await pool.request().input('mh', sql.Int, cur.MaHangID).input('ms', sql.Int, cur.MauSacID).input('sl', sql.Int, oldChinh)
        .query('UPDATE TheKhoChiTietMau SET XuatCai = XuatCai - @sl WHERE MaHangID=@mh AND MauSacID=@ms');
      const existNew = (await pool.request().input('mh', sql.Int, maHangId).input('ms', sql.Int, mauSacId)
        .query('SELECT ID FROM TheKhoChiTietMau WHERE MaHangID=@mh AND MauSacID=@ms')).recordset[0];
      if (existNew) await pool.request().input('id', sql.Int, existNew.ID).input('sl', sql.Int, newChinh).query('UPDATE TheKhoChiTietMau SET XuatCai = XuatCai + @sl WHERE ID=@id');
      else await pool.request().input('mh', sql.Int, maHangId).input('ms', sql.Int, mauSacId).input('sl', sql.Int, newChinh).query('INSERT INTO TheKhoChiTietMau (MaHangID, MauSacID, SoCatCai, NhapCai, XuatCai) VALUES (@mh, @ms, 0, 0, @sl)');
    }
    await pool.request().input('id', sql.Int, req.params.id)
      .input('tk', sql.NVarChar, tenKhach).input('mh', sql.Int, maHangId).input('ms', sql.Int, mauSacId)
      .input('sl', sql.Int, newSL).input('dv', sql.NVarChar, newDonVi)
      .query('UPDATE DonKhachDatHang SET TenKhach=@tk, MaHangID=@mh, MauSacID=@ms, SoLuongDat=@sl, DonVi=@dv WHERE DonID=@id');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi sửa đơn: ' + err.message }); }
});

// Tra ve: thong tin the kho (de biet LoaiRi/DonViCoBan/DonViQuyDoi ma frontend dung quy doi nhan hien thi),
// chi tiet theo mau (Nhap/Xuat/Ton tung mau) va lich su don khach dat hang (giu nguyen nhu truoc).
router.get('/items/:maHang/history', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'items'), async (req, res) => {
  try {
    const pool = await getPool();
    const maHang = req.params.maHang;

    // v5.4 (muc 1): them AnhDaiDien de "chi tiet ma hang" hien duoc anh dai dien + cho phong to.
    const hangInfoResult = await pool.request().input('mh', sql.NVarChar, maHang)
      .query('SELECT MaHangID, MaHang, TenHang, LoaiRi, DonViCoBan, DonViQuyDoi, AnhDaiDien FROM TheKhoHangHoa WHERE MaHang=@mh');
    if (!hangInfoResult.recordset.length) return res.status(404).json({ success: false, message: 'Không tìm thấy mã hàng.' });
    const hangInfo = hangInfoResult.recordset[0];

    // v5.0: bo sung MauSacID (de goi "Dat hang nhanh" dung dung mau) + LinkAnh (de hien cot Anh theo
      // tung mau, xem yeu cau muc 4b) - truoc day query nay khong lay 2 cot nay.
    const colorDetailResult = await pool.request().input('mh', sql.NVarChar, maHang).query(`
      SELECT ct.MauSacID, ms.TenMau, ct.LinkAnh, ct.GhiChu,
             -- ⚠️ KHONG alias TongNhapCai thanh 'NhapCai': GET /items tra 'NhapCai' la SO THO cua the
             -- kho va form Sua dien o "Nhap" tu truong ten do. Hai endpoint dung cung mot ten cho hai
             -- y nghia khac nhau la bay dem-hai-lan cho nguoi sua sau.
             ct.NhapCai, ct.TongNhapCai, ct.NhapTuPhieu, ct.XuatCai, ct.TonCai
      FROM vw_TonTheoMau ct        -- v6.89: gồm cả nguồn phiếu nhập kho (migration_v682)
      JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
      JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
      WHERE h.MaHang = @mh ORDER BY ms.TenMau`);

    /* v7.20: THÊM SỐ PHIẾU BÁN HÀNG cho từng đơn — "màu đó được lập cho phiếu bán hàng nào".
       Lấy từ HAI đường rồi hiện cả hai khi lệch:
         p2 = phiếu ĐANG THẬT SỰ chứa đơn (dò PhieuBanHangChiTiet, cả cột DonIDs của dòng gộp,
              bỏ qua phiếu đã hủy)   ← chuẩn, đây mới là chứng từ
         p1 = phiếu theo cờ `o.PhieuBHID` ghi trên đơn                              ← có thể LỆCH
       Lệch giữa hai đường chính là ĐƠN MỒ CÔI (dòng đã bị xóa khỏi phiếu mà cờ còn) — trả về cả
       `SoPhieuTheoCo` để màn hình chỉ thẳng ra, thay vì để người dùng tự đoán. */
    const coPBH = await coBangPBH(pool);
    const coDonIDsCT = coPBH
      && (await pool.request().query(`SELECT COL_LENGTH('PhieuBanHangChiTiet','DonIDs') AS c`)).recordset[0].c != null;
    const ordersResult = await pool.request().input('mh', sql.NVarChar, maHang).query(`
      SELECT o.DonID, o.MaHangID, o.MauSacID, h.MaHang, o.ThoiGian, o.TenKhach, ms.TenMau, o.SoLuongDat, o.DonVi, o.TrangThai,
             h.GiaBan, h.LoaiRi, h.DonViCoBan, h.DonViQuyDoi,  /* v6.21.1: từ đây cũng in được bảng kê (giá + SL quy ra Cái) */
             ${coPBH ? 'p2.SoPhieu' : 'CAST(NULL AS NVARCHAR(30))'}    AS SoPhieuBH,
             ${coPBH ? 'p2.PhieuBHID' : 'CAST(NULL AS INT)'}           AS PhieuBHIDThuc,
             ${coPBH ? 'p2.NgayBan' : 'CAST(NULL AS DATE)'}            AS NgayPhieuBH,
             ${coPBH ? 'p1.SoPhieu' : 'CAST(NULL AS NVARCHAR(30))'}    AS SoPhieuTheoCo,
             ${coPBH ? 'p1.TrangThai' : 'CAST(NULL AS NVARCHAR(20))'}  AS TrangThaiPhieuTheoCo
      FROM DonKhachDatHang o
      JOIN TheKhoHangHoa h ON h.MaHangID = o.MaHangID
      JOIN MauSac ms ON ms.MauSacID = o.MauSacID
      ${coPBH ? 'LEFT JOIN PhieuBanHang p1 ON p1.PhieuBHID = o.PhieuBHID' : ''}
      ${coPBH ? `OUTER APPLY (
        SELECT TOP 1 p.SoPhieu, p.NgayBan, p.PhieuBHID
        FROM PhieuBanHangChiTiet ct JOIN PhieuBanHang p ON p.PhieuBHID = ct.PhieuBHID
        WHERE p.TrangThai <> N'Đã hủy'
          AND ( ct.DonID = o.DonID
                ${coDonIDsCT ? "OR ',' + ISNULL(ct.DonIDs,'') + ',' LIKE '%,' + CAST(o.DonID AS NVARCHAR(20)) + ',%'" : ''} )
        ORDER BY p.PhieuBHID DESC) p2` : ''}
      WHERE h.MaHang = @mh ORDER BY o.ThoiGian DESC`);

    /* v7.38: SỐ NHẬP LẠI (hàng khách trả) THEO TỪNG MÀU.
       Nhập lại không tạo bản ghi "nhập" — nó GIẢM `TheKhoChiTietMau.XuatCai` (xem đầu
       utils/nhapLaiHangHoa.js). Nên cột "Nhập" của bảng này không đổi, còn cột "Xuất" tự thấp đi mà
       không dòng nào giải thích ⇒ người dùng thấy "tồn đã cộng mà chi tiết không thể hiện ra".
       Đây là số ĐỌC-THUẦN để hiển thị, KHÔNG được cộng vào tồn (tồn đã tính rồi). */
    let nhapLaiTheoMau = [];
    if (await nhapLai.coBangNhapLai(pool)) {
      nhapLaiTheoMau = (await pool.request().input('id', sql.Int, hangInfo.MaHangID)
        .query(nhapLai.SQL_TONG_THEO_MAU)).recordset;
    }
    const mapNL = new Map(nhapLaiTheoMau.map(r => [r.MauSacID, Number(r.NhapLai) || 0]));
    const colorDetail = colorDetailResult.recordset.map(c => ({
      ...c, NhapLai: mapNL.get(c.MauSacID) || 0
    }));

    /* v7.39: XEN CÁC DÒNG NHẬP LẠI VÀO CHÍNH BẢNG "Lịch sử đặt hàng".
       Yêu cầu của người dùng: giữ đúng 7 cột hiện có, chỉ khác:
         Số lượng      -> ÂM (hàng đi ngược chiều với đơn bán)
         Trạng thái    -> 'Đã nhập kho'
         Phiếu bán hàng-> số PHIẾU NHẬP LẠI
       Cách này đơn giản hơn làm bảng/popup riêng, và đọc được ngay trong một mạch thời gian.
       `DonID` để NULL: frontend dựa vào đó để ẩn mọi nút Sửa/In/Xóa — dòng này không phải đơn khách,
       không sửa được ở đây (bấm vào sẽ là nút "im lặng" nếu không chặn). */
    let dongNhapLai = [];
    if (await nhapLai.coBangNhapLai(pool)) {
      const rs = (await pool.request().input('id', sql.Int, hangInfo.MaHangID)
        .query(nhapLai.SQL_DONG_THEO_MA)).recordset;
      dongNhapLai = rs.map(r => ({
        DonID: null, LaNhapLai: true, PhieuNLID: r.PhieuNLID,
        MaHangID: hangInfo.MaHangID, MaHang: hangInfo.MaHang,
        MauSacID: r.MauSacID, TenMau: r.TenMau || '',
        ThoiGian: r.NgayNhap, TenKhach: r.TenKhach || '',
        SoLuongDat: -(Number(r.SL) || 0),          // ÂM
        DonVi: r.DonViCoBan || 'Cái',
        /* Lấy TRẠNG THÁI THẬT của phiếu nhập lại ('Hoàn thành' / 'Đã hủy' — migration_v676) thay vì
           gán cứng một chuỗi: gán cứng là hai màn hình nói hai điều khác nhau về cùng một phiếu. */
        TrangThai: r.TrangThai || '',
        SoPhieuBH: r.SoPhieu,                       // cột "Phiếu bán hàng" hiện số phiếu nhập lại
        GhiChu: r.LyDo || ''
      }));
    }
    /* ================================================================================================
       v8.04 — XEN CÁC DÒNG PHIẾU BÁN HÀNG **KHÔNG QUA ĐƠN KHÁCH**.

       Nguyen: "mã BD26c0501 trên PBH PX26038 có nhưng chi tiết thẻ kho không có, vẫn trừ tồn kho đúng".
       Đúng vậy, và đây là lỗ hổng của chính bảng này: câu SQL ở trên chạy `FROM DonKhachDatHang`, tức
       nó liệt kê ĐƠN KHÁCH rồi mới gắn số phiếu vào từng đơn. Phiếu bán hàng lập THẲNG (không qua đơn)
       không có dòng nào trong DonKhachDatHang ⇒ KHÔNG BAO GIỜ hiện ra, dù từ v6.23 phiếu bán hàng mới
       là chứng từ DUY NHẤT trừ tồn. Bảng tên là "Lịch sử" mà bỏ sót đúng loại chứng từ trừ tồn thì
       không đối chiếu tồn được — người dùng thấy tồn giảm mà không dòng nào giải thích.

       Chỉ lấy dòng KHÔNG gắn đơn: dòng CÓ gắn đơn đã hiện ở câu trên rồi, thêm lần nữa là đếm hai lần.
       Giữ đúng 7 cột của bảng, DonID = NULL để frontend ẩn nút Sửa/In/Xóa (cùng cách v7.39 đã làm cho
       dòng nhập lại — dòng này không phải đơn khách, không sửa được ở đây).
       TrangThai lấy THẬT của phiếu (kể cả 'Đã hủy'): giấu phiếu đã hủy đi thì lại thành một chứng từ
       có thật mà lịch sử không nhắc — đúng cái lỗi đang sửa. Hủy thì hiện rõ là hủy.
       ================================================================================================ */
    let dongBanThang = [];
    if (coPBH) {
      const rsBT = (await pool.request().input('id', sql.Int, hangInfo.MaHangID).query(`
        SELECT p.PhieuBHID, p.SoPhieu, p.NgayBan, p.TenKhach, p.TrangThai,
               ct.MauSacID, ms.TenMau, ct.SoLuong, ct.DonVi, ct.GhiChu
        FROM PhieuBanHangChiTiet ct
        JOIN PhieuBanHang p ON p.PhieuBHID = ct.PhieuBHID
        LEFT JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
        WHERE ct.MaHangID = @id
          AND ct.DonID IS NULL
          ${coDonIDsCT ? "AND NULLIF(LTRIM(RTRIM(ISNULL(ct.DonIDs, ''))), '') IS NULL" : ''}
        ORDER BY p.NgayBan DESC, p.PhieuBHID DESC`)).recordset;
      dongBanThang = rsBT.map(r => ({
        DonID: null, LaBanThang: true,
        MaHangID: hangInfo.MaHangID, MaHang: hangInfo.MaHang,
        MauSacID: r.MauSacID, TenMau: r.TenMau || '',
        ThoiGian: r.NgayBan, TenKhach: r.TenKhach || '',
        SoLuongDat: Number(r.SoLuong) || 0,        // bán ra, cùng chiều với đơn khách
        DonVi: r.DonVi || hangInfo.DonViCoBan || 'Cái',
        TrangThai: r.TrangThai || '',
        SoPhieuBH: r.SoPhieu, PhieuBHIDThuc: r.PhieuBHID, NgayPhieuBH: r.NgayBan,
        GhiChu: r.GhiChu || ''
      }));
    }
    /* Trộn rồi sắp lại theo thời gian giảm dần — cùng thứ tự với câu SQL đơn khách (ThoiGian DESC),
       để dòng nhập lại nằm đúng vị trí trong mạch thời gian chứ không dồn xuống cuối. */
    const orders = [...ordersResult.recordset, ...dongNhapLai, ...dongBanThang]
      .sort((a, b) => new Date(b.ThoiGian) - new Date(a.ThoiGian));

    res.json({ success: true, data: { hangInfo, colorDetail, orders } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lấy lịch sử: ' + err.message });
  }
});


// ============ BAO GIA ALOHA (v5.17, muc 1.2) ============
// 12 cot "de trong" dung theo dung chu thich trong file mau nguoi dung cung cap (filebaogia.xlsx):
// Gia ban de xuat, Ty le tren gia von, Ty le tren gia ban, Ty le lai tham chieu (J-M) + 11 cot chi
// nhanh/huyen + Tong cong (Q-AB) - khong co nguon du lieu tuong ung trong QLNoiBo.
const BAOGIA_DISTRICT_COLS = [
  'Cẩm Khê', 'Thanh Sơn', 'Đoan Hùng', 'Phú Thọ', 'Hạ hòa', 'Lâm Thao',
  'Yên Lập', 'Đồng Bẩm', 'Sông Công', 'Đầm Hà', 'Đông Triều'
];

// Ma hang DA tung xuat hien trong BAT KY bao gia nao (khong chi bao gia gan nhat) se KHONG con trong
// danh sach nay - dung UNIQUE tren BaoGiaAlohaChiTiet.MaHangID, xem migration_v517.sql ve ly do chon
// "loai tru vinh vien trong toan bo lich su" thay vi "chi loai tru khoi bao gia gan nhat".
// v5.19 (muc 2.1, yeu cau "Sửa" báo giá): them query param excludeBaoGiaId TUY CHON - khi dang SUA 1
// bao gia co san, cac ma hang DA thuoc CHINH bao gia dang sua van phai hien ra trong danh sach chon
// (khong thi nguoi dung se "mat" nhung dong da chon tu truoc, tuong nhu bi loai bo trong khi thuc ra
// chi dang duoc sua). Tao moi (khong truyen excludeBaoGiaId) giu nguyen hanh vi cu.
router.get('/baogia/candidates', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'baogiaaloha'), async (req, res) => {
  try {
    const pool = await getPool();
    const excludeBaoGiaId = req.query.excludeBaoGiaId ? Number(req.query.excludeBaoGiaId) : null;
    /* v7.54: TEN VIET HOA DON (v7.46, migration_v690) — bao gia gui khach ngoai phai ghi ten thuong
       mai, khong ghi ten noi bo. Chua chay migration thi tra NULL, frontend tu lui ve TenHang. */
    const cotTenHDBG = (await coCotTenHoaDon(pool)) ? 'h.TenHoaDon' : 'CAST(NULL AS NVARCHAR(255))';
    // v9.16: bo .input('ckShop') — SQL_GIA_ALOHA khong con dung @ckShop (GiaAloha = GiaBan).
    const result = await pool.request().input('excludeBaoGiaId', sql.Int, excludeBaoGiaId).query(`
      /* v6.61: Bao gia Aloha lay thang GIA BAN cua the kho, bo han truong "Gia Aloha" rieng.
         Hai o gia song song luon lech nhau: sua gia ban ma quen sua gia Aloha la bao gia gui khach
         sai gia, khong co gi bao. Giu ALIAS GiaAloha de moi cho doc phia sau (frontend, Excel,
         ban in) khong phai sua theo. Cot TheKhoHangHoa.GiaAloha van con trong CSDL, khong xoa -
         du lieu cu giu nguyen, chi la khong dung va khong cho nhap nua.
         LUU Y: chu thich nay nam BEN TRONG chuoi template cua cau SQL -> TUYET DOI khong duoc go
         dau backtick vao day, no se ket thuc chuoi va lam sap ca file. */
      ${SQL_GHI_CHU_GIA_ALOHA}
      SELECT h.MaHangID, h.MaHang, h.TenHang, ${cotTenHDBG} AS TenHoaDon,
        ${SQL_GIA_ALOHA}, h.MaBarcode, h.AnhDaiDien, h.LoaiRi, h.DonViCoBan,
        ISNULL(v.TongTonThuc, 0) AS TongTon,
        /* v7.55: DANH MUC the kho + LOAI HANG de form loc duoc. Lay tu bang danh muc (khong go cung),
           LEFT JOIN vi ca hai truong deu co the de trong. */
        tk.TenTheKho, nsp.TenNhom,
        (SELECT COUNT(*) FROM TheKhoChiTietMau ct WHERE ct.MaHangID = h.MaHangID) AS SoMau
      FROM TheKhoHangHoa h
      /* v7.54: + TON KHO de nguoi lap bao gia thay ngay con bao nhieu, va CHI HIEN MA CON TON.
         LEFT JOIN chu khong INNER: ma khong co dong nao trong view van phai ra o cau nay de DIEU KIEN
         LOC ben duoi la cho DUY NHAT quyet dinh, khong bi an giau boi kieu JOIN.
         ⚠️ DUNG cot TongTonThuc, KHONG dung TongTon: TongTon = 0 voi ma CHUA CO THE KHO (chi ton qua
         phieu nhap kho) — lay cot do la ma vua nhap kho bi coi nhu HET va bien mat khoi bao gia.
         Chinh migration_v682 ghi ro: "Cac man khac (Bao cao ton kho, Ban hang, Catalogue, Don khach)
         LUON dung TongTonThuc".
         (Chu thich nay nam TRONG chuoi template -> khong duoc go dau backtick, xem canh bao o tren.) */
      LEFT JOIN vw_TonKhoHangHoa v ON v.MaHangID = h.MaHangID
      LEFT JOIN TheKhoDanhMuc tk ON tk.TheKhoDanhMucID = h.TheKhoDanhMucID
      LEFT JOIN DanhMucNhomSanPham nsp ON nsp.NhomSanPhamID = h.NhomSanPhamID
      WHERE NOT EXISTS (
        SELECT 1 FROM BaoGiaAlohaChiTiet bc WHERE bc.MaHangID = h.MaHangID
          AND (@excludeBaoGiaId IS NULL OR bc.BaoGiaAlohaID <> @excludeBaoGiaId)
      )
        AND ISNULL(v.TongTonThuc, 0) > 0
      ORDER BY h.MaHang`);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lấy danh sách mã hàng chưa báo giá: ' + err.message });
  }
});

router.get('/baogia', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'baogiaaloha'), async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT b.*, u.HoTen AS NguoiTao,
      (SELECT COUNT(*) FROM BaoGiaAlohaChiTiet WHERE BaoGiaAlohaID = b.ID) AS SoLuongMaHang
    FROM BaoGiaAloha b
    LEFT JOIN Users u ON u.UserID = b.NguoiTaoID
    ORDER BY b.CreatedAt DESC`);
  res.json({ success: true, data: result.recordset });
});

router.get('/baogia/:id', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'baogiaaloha'), async (req, res) => {
  try {
    const pool = await getPool();
    const headerResult = await pool.request().input('id', sql.Int, req.params.id).query(`
      SELECT b.*, u.HoTen AS NguoiTao FROM BaoGiaAloha b
      LEFT JOIN Users u ON u.UserID = b.NguoiTaoID WHERE b.ID = @id`);
    if (!headerResult.recordset.length) return res.status(404).json({ success: false, message: 'Không tìm thấy báo giá.' });
    /* v7.54: TEN VIET HOA DON (v7.46) cho bao gia — chua chay migration_v690 thi tra NULL, frontend
       tu lui ve TenHang. Dung `coCotTenHoaDon` DA CO SAN (utils/maHangCapNhat.js), khong tu viet ham
       do cot moi (bai hoc v7.49.1: goi ham cua file khac = ReferenceError giua route). */
    const cotTenHDCT = (await coCotTenHoaDon(pool)) ? 'h.TenHoaDon' : 'CAST(NULL AS NVARCHAR(255))';

    // v9.16: bo .input('ckShop') — SQL_GIA_ALOHA khong con dung @ckShop.
    const itemsResult = await pool.request().input('id', sql.Int, req.params.id).query(`
      ${SQL_GHI_CHU_GIA_ALOHA}
      SELECT ct.ID, ct.MaHangID, ct.PhanTramVAT, ct.ThuTu, h.MaHang, h.TenHang, ${cotTenHDCT} AS TenHoaDon, ${SQL_GIA_ALOHA}, h.MaBarcode, h.AnhDaiDien, h.LoaiRi,
        (SELECT COUNT(*) FROM TheKhoChiTietMau c2 WHERE c2.MaHangID = h.MaHangID) AS SoMau
      FROM BaoGiaAlohaChiTiet ct
      JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
      WHERE ct.BaoGiaAlohaID = @id ORDER BY ct.ThuTu, ct.ID`);
    res.json({ success: true, data: { header: headerResult.recordset[0], items: itemsResult.recordset } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lấy chi tiết báo giá: ' + err.message });
  }
});

router.post('/baogia', requireAuth, requirePermission('KHOHANG', 'create'), requireChucNang('KHOHANG', 'baogiaaloha'), async (req, res) => {
  const { tenBaoGia, tenCongTySanXuatNhapKhau, maNCC, tenNCC, ghiChu, items } = req.body;
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ success: false, message: 'Chưa chọn mã hàng nào cho báo giá.' });
  }
  const ids = items.map(i => Number(i.maHangId)).filter(Boolean);
  if (!ids.length) return res.status(400).json({ success: false, message: 'Danh sách mã hàng không hợp lệ.' });

  let transaction;
  try {
    const pool = await getPool();

    // Kiem tra TRUOC (khong ghi gi): ma hang nao trong danh sach chon da tung xuat hien o bao gia
    // khac - tra loi 400 kem ten ma hang cu the, tranh de SQL Server nem loi UNIQUE constraint kho
    // hieu (giong dung cach lam voi POST /orders o tren cho ton kho).
    const dupCheck = await pool.request().query(`
      SELECT h.MaHang FROM BaoGiaAlohaChiTiet bc JOIN TheKhoHangHoa h ON h.MaHangID = bc.MaHangID
      WHERE bc.MaHangID IN (${ids.join(',')})`);
    if (dupCheck.recordset.length) {
      return res.status(400).json({
        success: false,
        message: 'Các mã hàng sau đã có trong báo giá khác, không thể chọn lại: ' + dupCheck.recordset.map(r => r.MaHang).join(', ')
      });
    }

    transaction = new sql.Transaction(pool);
    await transaction.begin();
    const user = req.session.user;
    const headerIns = await new sql.Request(transaction)
      .input('TenBaoGia', sql.NVarChar, tenBaoGia || null)
      .input('TenCTy', sql.NVarChar, tenCongTySanXuatNhapKhau || null)
      .input('MaNCC', sql.NVarChar, maNCC || null)
      .input('TenNCC', sql.NVarChar, tenNCC || null)
      .input('GhiChu', sql.NVarChar, ghiChu || null)
      .input('NguoiTaoID', sql.Int, user.userId)
      .query(`INSERT INTO BaoGiaAloha (TenBaoGia, TenCongTySanXuatNhapKhau, MaNCC, TenNCC, GhiChu, NguoiTaoID)
              OUTPUT INSERTED.ID VALUES (@TenBaoGia, @TenCTy, @MaNCC, @TenNCC, @GhiChu, @NguoiTaoID)`);
    const baoGiaId = headerIns.recordset[0].ID;

    let thuTu = 0;
    for (const it of items) {
      const maHangId = Number(it.maHangId);
      if (!maHangId) continue;
      const vat = it.phanTramVAT !== undefined && it.phanTramVAT !== null && it.phanTramVAT !== '' ? Number(it.phanTramVAT) : 0.08;
      await new sql.Request(transaction)
        .input('BaoGiaAlohaID', sql.Int, baoGiaId)
        .input('MaHangID', sql.Int, maHangId)
        .input('PhanTramVAT', sql.Decimal(5, 4), vat)
        .input('ThuTu', sql.Int, thuTu++)
        .query(`INSERT INTO BaoGiaAlohaChiTiet (BaoGiaAlohaID, MaHangID, PhanTramVAT, ThuTu)
                VALUES (@BaoGiaAlohaID, @MaHangID, @PhanTramVAT, @ThuTu)`);
    }
    await transaction.commit();
    res.json({ success: true, data: { id: baoGiaId } });
  } catch (err) {
    if (transaction) { try { await transaction.rollback(); } catch (_) { /* transaction co the chua begin hoac da roi lack - bo qua loi rollback kep */ } }
    console.error(err);
    // Bay du phong cho truong hop dua (2 nguoi cung luu gan nhu dong thoi, trung 1 ma hang) - UNIQUE
    // constraint tren BaoGiaAlohaChiTiet.MaHangID se chan o tang DB du da kiem tra truoc o tren.
    const msg = /UNIQUE|duplicate/i.test(err.message)
      ? 'Một hoặc nhiều mã hàng vừa được báo giá bởi người khác, vui lòng tải lại danh sách và chọn lại.'
      : 'Lỗi khi lưu báo giá: ' + err.message;
    res.status(400).json({ success: false, message: msg });
  }
});

// v5.19 (muc 2.1, yeu cau "Tạo báo giá Aloha: thêm chức năng sửa"): thay THE header + XOA HET/ghi lai
// toan bo chi tiet (giong cach POST tao moi lam, don gian hon "diff" tung dong) - van trong 1
// transaction. Kiem tra trung LOAI TRU chinh bao gia dang sua (id nay) truoc khi ghi, giong dupCheck
// cua POST nhung co them "AND bc.BaoGiaAlohaID <> @id".
router.put('/baogia/:id', requireAuth, requirePermission('KHOHANG', 'edit'), requireChucNang('KHOHANG', 'baogiaaloha'), async (req, res) => {
  const { tenBaoGia, tenCongTySanXuatNhapKhau, maNCC, tenNCC, ghiChu, items } = req.body;
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ success: false, message: 'Chưa chọn mã hàng nào cho báo giá.' });
  }
  const ids = items.map(i => Number(i.maHangId)).filter(Boolean);
  if (!ids.length) return res.status(400).json({ success: false, message: 'Danh sách mã hàng không hợp lệ.' });

  let transaction;
  try {
    const pool = await getPool();
    const baoGiaId = Number(req.params.id);
    const existing = await pool.request().input('id', sql.Int, baoGiaId).query('SELECT ID FROM BaoGiaAloha WHERE ID=@id');
    if (!existing.recordset.length) return res.status(404).json({ success: false, message: 'Không tìm thấy báo giá.' });

    const dupCheck = await pool.request().input('id', sql.Int, baoGiaId).query(`
      SELECT h.MaHang FROM BaoGiaAlohaChiTiet bc JOIN TheKhoHangHoa h ON h.MaHangID = bc.MaHangID
      WHERE bc.MaHangID IN (${ids.join(',')}) AND bc.BaoGiaAlohaID <> @id`);
    if (dupCheck.recordset.length) {
      return res.status(400).json({
        success: false,
        message: 'Các mã hàng sau đã có trong báo giá khác, không thể chọn lại: ' + dupCheck.recordset.map(r => r.MaHang).join(', ')
      });
    }

    transaction = new sql.Transaction(pool);
    await transaction.begin();
    await new sql.Request(transaction)
      .input('id', sql.Int, baoGiaId)
      .input('TenBaoGia', sql.NVarChar, tenBaoGia || null)
      .input('TenCTy', sql.NVarChar, tenCongTySanXuatNhapKhau || null)
      .input('MaNCC', sql.NVarChar, maNCC || null)
      .input('TenNCC', sql.NVarChar, tenNCC || null)
      .input('GhiChu', sql.NVarChar, ghiChu || null)
      .query(`UPDATE BaoGiaAloha SET TenBaoGia=@TenBaoGia, TenCongTySanXuatNhapKhau=@TenCTy, MaNCC=@MaNCC, TenNCC=@TenNCC, GhiChu=@GhiChu WHERE ID=@id`);

    await new sql.Request(transaction).input('id', sql.Int, baoGiaId).query('DELETE FROM BaoGiaAlohaChiTiet WHERE BaoGiaAlohaID=@id');

    let thuTu = 0;
    for (const it of items) {
      const maHangId = Number(it.maHangId);
      if (!maHangId) continue;
      const vat = it.phanTramVAT !== undefined && it.phanTramVAT !== null && it.phanTramVAT !== '' ? Number(it.phanTramVAT) : 0.08;
      await new sql.Request(transaction)
        .input('BaoGiaAlohaID', sql.Int, baoGiaId)
        .input('MaHangID', sql.Int, maHangId)
        .input('PhanTramVAT', sql.Decimal(5, 4), vat)
        .input('ThuTu', sql.Int, thuTu++)
        .query(`INSERT INTO BaoGiaAlohaChiTiet (BaoGiaAlohaID, MaHangID, PhanTramVAT, ThuTu)
                VALUES (@BaoGiaAlohaID, @MaHangID, @PhanTramVAT, @ThuTu)`);
    }
    await transaction.commit();
    res.json({ success: true });
  } catch (err) {
    if (transaction) { try { await transaction.rollback(); } catch (_) { /* transaction co the chua begin hoac da roi lack - bo qua loi rollback kep */ } }
    console.error(err);
    const msg = /UNIQUE|duplicate/i.test(err.message)
      ? 'Một hoặc nhiều mã hàng vừa được báo giá bởi người khác, vui lòng tải lại danh sách và chọn lại.'
      : 'Lỗi khi cập nhật báo giá: ' + err.message;
    res.status(400).json({ success: false, message: msg });
  }
});

router.delete('/baogia/:id', requireAuth, requirePermission('KHOHANG', 'delete'), requireChucNang('KHOHANG', 'baogiaaloha'), async (req, res) => {
  try {
    const pool = await getPool();
    // ON DELETE CASCADE tren BaoGiaAlohaChiTiet.BaoGiaAlohaID (migration_v517.sql) tu xoa cac dong
    // chi tiet - vua xoa header vua "tra lai" cac ma hang do cho lan bao gia sau (dung y muc dich).
    const result = await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM BaoGiaAloha WHERE ID=@id');
    if (!result.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy báo giá.' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xóa báo giá: ' + err.message });
  }
});

// Xuat Excel 1 bao gia, dung lai bo cuc file mau nguoi dung cung cap (filebaogia.xlsx), doi chieu qua
// Python/openpyxl truoc khi code: dong 1-2 tieu de cong ty, dong 3 ten bao cao, dong 5 header 28 cot
// (A..AB), tu dong 6 la du lieu (1 dong/1 ma hang). Cot B/C/D (Tên Công ty SX/NK, Mã NCC, Tên NCC) gop
// o (merge) xuyen suot cac dong du lieu vi la thong tin CHUNG cho ca bao gia, khong doi tung dong -
// bang chung la file mau da merge san B6:B11/D6:D11 (gop C them cho dong bo, file mau chi gop B/D).
// Cot Sau VAT dung cong thuc chuan "giá trước VAT × (1 + %VAT)" (file mau ghi tat la "giá trước VAT x
// % VAT"). Cac cot KHONG co nguon du lieu tuong ung trong QLNoiBo (J-M, 11 cot chi nhanh, Tong cong)
// duoc de TRONG dung theo chinh chu thich "bỏ trống" trong file mau.
// v5.18 (muc 2.1.2): cot "Hình ảnh sp" gio NHUNG anh dai dien that (TheKhoHangHoa.AnhDaiDien) vao file
// xuat - truoc day (v5.17) de trong vi chua dieu tra ky dinh dang luu tru.
// v5.18.1 (SUA LOI THUC TE - anh KHONG nhung duoc, nguoi dung bao lai sau khi da deploy dung v5.18):
// gia dinh ban dau "AnhDaiDien la chuoi data URL (data:image/...;base64,...)" LA SAI - da suy ra tu
// cach doc (frontend hien <img src="${AnhDaiDien}">, ca 2 dang data-URL VA duong dan tuong doi deu hien
// dung nhu nhau qua <img src>, nen khong phan biet duoc chi bang cach do). Truy lai DUNG luong GHI (nguon
// su that) moi phat hien: module.khohang.js goi `anhDaiDien = await uploadFile(file, ...)`, va
// uploadFile() (common.js) POST multipart toi /api/upload (backend/routes/upload.js, dung multer luu
// FILE THAT xuong dia tai backend/uploads/<ten file>) roi CHI tra ve `data.url` = "/uploads/<ten file>"
// - 1 DUONG DAN TUONG DOI, khong phai chuoi anh nhung san. Voi gia dinh cu, regex data-URL khong khop,
// code roi vao nhanh "coi nhu chuoi base64 thuan" va base64-decode NGUYEN VAN chuoi "/uploads/xxx.jpg"
// -> ra du lieu rac -> sharp() luon throw -> catch() o duoi lam ROI VAO IM LANG cho MOI anh, khong 1
// anh nao nhung duoc - dung 100% trieu chung nguoi dung bao ("đã kiểm tra... file excel chưa có hình
// ảnh"), khong phai loi deploy/thieu du lieu. anhToPngBuffer() ben duoi da sua de doc THANG tu dia khi
// gap dung dang "/uploads/..." (nhanh chinh, THAT SU dung trong ung dung nay), van giu nhanh data-URL
// lam du phong (phong khi co nguon du lieu khac trong tuong lai).
//
// CHUAN HOA qua sharp (xem anhToPngBuffer() ben duoi) truoc khi giao cho exceljs - exceljs Workbook#
// addImage() ban than CHI thuc su ho tro 3 dinh dang (png/jpeg/gif); anh dai dien co the o dinh dang
// khac (webp, heif...) tuy nguoi dung tai len, va sharp.png() lam viec nay dang tin cay hon la tu gioi
// han danh sach dinh dang - decode ANH BAT KY sharp doc duoc roi ma hoa lai thanh PNG (KHONG resize/nen
// mat chi tiet - PNG von la dinh dang khong mat du lieu, chi doi "vo" dinh dang, giu nguyen chat luong
// anh goc). Van boc try/catch RIENG cho TUNG anh (file khong doc duoc/duong dan hong) - chi lam dong DO
// thieu anh, khong lam hong ca file xuat.
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads'); // khop dung backend/routes/upload.js

// v5.18 (muc 2.1.2, yeu cau "hàm bổ trợ... tự động nén/chuyển đổi bất kỳ ảnh nào thành PNG... nhưng
// chất lượng ảnh không được thay đổi"): chuan hoa 1 anh dai dien (BAT KY dinh dang sharp doc duoc - jpeg/
// png/webp/gif/tiff/svg/heif...) thanh 1 Buffer PNG de dua cho exceljs Workbook#addImage({buffer,...}).
// Nhan vao Buffer, duong dan tuong doi kieu "/uploads/xxx" (DANG THAT SU dung trong ung dung nay - xem
// ghi chu v5.18.1 o tren), hoac chuoi data URL day du (du phong, khong dung trong thuc te hien tai).
// KHONG tu fetch tu 1 URL http(s) ben ngoai - neu sau nay co nguon du lieu kieu do, can fetch() rieng
// truoc roi truyen Buffer vao day.
//
// "Không được thay đổi chất lượng": PNG la dinh dang KHONG MAT DU LIEU (lossless) - sharp() giai ma anh
// goc thanh pixel roi ma hoa lai nguyen ven sang PNG, KHONG resize/crop/giam do phan giai. compressionLevel
// CHI anh huong toc do nen/dung luong file, KHONG anh huong chat luong hien thi (van la cung 1 mang pixel,
// chi khac cach nen lossless o muc byte) - dat cao nhat (9) de file .xlsx sinh ra nho gon hon khi co nhieu anh.
async function anhToPngBuffer(input) {
  let buf;
  if (Buffer.isBuffer(input)) {
    buf = input;
  } else if (typeof input === 'string' && input.startsWith('/uploads/')) {
    // path.basename() chan path traversal (vd "/uploads/../../server.js") - luon chi doc dung trong
    // UPLOAD_DIR, khong cho phep chuoi du lieu (tu du lieu cu/bi sua tay trong DB) doc file ngoai y muon.
    buf = fs.readFileSync(path.join(UPLOAD_DIR, path.basename(input)));
  } else if (typeof input === 'string') {
    const m = /^data:image\/[a-z0-9.+-]+;base64,(.+)$/i.exec(input);
    if (!m) throw new Error('Không nhận diện được định dạng dữ liệu ảnh (không phải đường dẫn /uploads/... hay chuỗi data URL).');
    buf = Buffer.from(m[1], 'base64');
  } else {
    throw new Error('Định dạng dữ liệu ảnh không hợp lệ (không phải Buffer, đường dẫn hay chuỗi data URL).');
  }
  return sharp(buf).png({ compressionLevel: 9 }).toBuffer();
}

router.get('/baogia/:id/export', requireAuth, requirePermission('KHOHANG', 'view'), requireChucNang('KHOHANG', 'baogiaaloha'), async (req, res) => {
  try {
    const pool = await getPool();
    const headerResult = await pool.request().input('id', sql.Int, req.params.id).query('SELECT * FROM BaoGiaAloha WHERE ID=@id');
    if (!headerResult.recordset.length) return res.status(404).json({ success: false, message: 'Không tìm thấy báo giá.' });
    const header = headerResult.recordset[0];
    /* v7.54: TEN VIET HOA DON (v7.46) cho bao gia — chua chay migration_v690 thi tra NULL, frontend
       tu lui ve TenHang. Dung `coCotTenHoaDon` DA CO SAN (utils/maHangCapNhat.js), khong tu viet ham
       do cot moi (bai hoc v7.49.1: goi ham cua file khac = ReferenceError giua route). */
    const cotTenHDCT = (await coCotTenHoaDon(pool)) ? 'h.TenHoaDon' : 'CAST(NULL AS NVARCHAR(255))';

    // v9.16: bo .input('ckShop') — SQL_GIA_ALOHA khong con dung @ckShop.
    const itemsResult = await pool.request().input('id', sql.Int, req.params.id).query(`
      ${SQL_GHI_CHU_GIA_ALOHA}
      SELECT ct.PhanTramVAT, ct.ThuTu, h.MaHang, h.TenHang, ${cotTenHDCT} AS TenHoaDon, ${SQL_GIA_ALOHA}, h.MaBarcode, h.LoaiRi, h.AnhDaiDien,
        (SELECT COUNT(*) FROM TheKhoChiTietMau c2 WHERE c2.MaHangID = h.MaHangID) AS SoMau
      FROM BaoGiaAlohaChiTiet ct
      JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
      WHERE ct.BaoGiaAlohaID = @id ORDER BY ct.ThuTu, ct.ID`);
    const items = itemsResult.recordset;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('BaoGia');
    ws.pageSetup.orientation = 'landscape';
    ws.pageSetup.paperSize = 9;
    ws.pageSetup.fitToPage = true;
    ws.pageSetup.fitToWidth = 1;
    ws.pageSetup.fitToHeight = 0;

    /* v8.38: THEM cot "Mã hàng" NGAY TRUOC "Tên sản phẩm" (Nguyen chon vi tri nay - de doi chieu
       canh ten hang va ma barcode). Hau qua: MOI cot tu vi tri 5 tro di DICH PHAI 1 so voi mau goc
       cua khach (28 -> 29 cot, A..AC).
       ⚠️ Doi so cot o day thi PHAI sua DONG BO 5 cho ben duoi, bo sot 1 cho la du lieu/anh/dinh dang
       roi nham cot ma file van mo duoc binh thuong (khong bao loi):
         1) rowVals        2) numFmt cua tung cot so    3) o can trai (ten SP)
         4) toa do nhung ANH ("Hình ảnh sp")            5) mang WIDTHS + vong lap width con lai
       Cot 2/3/4 (Ten Cty SX-NK, Ma NCC, Ten NCC) KHONG doi vi nam TRUOC vi tri chen. */
    const HEADERS = [
      'STT', 'Tên Công ty Sản Xuất/ Nhập Khẩu', 'MÃ NCC', 'Tên NCC',
      'Mã hàng',
      'Tên sản phẩm (trên hóa đơn VAT)', 'Mã Barcode', 'Giá trước VAT', '% VAT',
      'Sau VAT ( áp dụng thuế suất 8%...10%)', 'Giá bán đề xuất', 'Tỷ lệ trên giá vốn',
      'Tỷ lệ trên giá bán', 'Tỷ lệ lãi tham chiếu', 'Hình ảnh sp', 'Số mầu', 'Số cái/ 1 ri',
      ...BAOGIA_DISTRICT_COLS, 'Tổng cộng'
    ];
    const COL_COUNT = HEADERS.length; // v8.38: 29 cot (A..AC) - truoc day 28
    const THIN = { style: 'thin' };
    const BORDER_ALL = { top: THIN, bottom: THIN, left: THIN, right: THIN };
    const FONT_NAME = 'Times New Roman';

    ws.mergeCells(1, 1, 1, COL_COUNT);
    ws.getCell(1, 1).value = 'Phòng mua hàng';
    ws.getCell(1, 1).font = { name: FONT_NAME, size: 12, bold: true, italic: true };
    ws.getCell(1, 1).alignment = { horizontal: 'left', vertical: 'center' };

    ws.mergeCells(2, 1, 2, COL_COUNT);
    ws.getCell(2, 1).value = 'CÔNG TY TNHH THÁI HƯNG';
    ws.getCell(2, 1).font = { name: FONT_NAME, size: 12, bold: true };
    ws.getCell(2, 1).alignment = { horizontal: 'left', vertical: 'center' };

    ws.mergeCells(3, 1, 3, COL_COUNT);
    ws.getCell(3, 1).value = 'DANH SÁCH CÁC MẶT HÀNG MỞ MÃ MỚI';
    ws.getCell(3, 1).font = { name: FONT_NAME, size: 16, bold: true };
    ws.getCell(3, 1).alignment = { horizontal: 'center', vertical: 'center' };

    const HEADER_ROW = 5;
    HEADERS.forEach((h, idx) => {
      const cell = ws.getCell(HEADER_ROW, idx + 1);
      cell.value = h;
      cell.font = { name: FONT_NAME, size: 12, bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'center', wrapText: true };
      cell.border = BORDER_ALL;
    });
    ws.getRow(HEADER_ROW).height = 46.5;

    const DATA_START = HEADER_ROW + 1;
    // v5.18: doi tu items.forEach(...) sang for-of THUONG - can await anhToPngBuffer() (sharp, bat dong
    // bo) o TRONG vong lap truoc khi ghi file (writeBuffer() ben duoi) - forEach() KHONG cho phep dung
    // await de "cho" callback bat dong bo hoan tat (forEach khong doi Promise callback tra ve), du co
    // dung tu khoa async truoc callback cung vay - se chay callback SONG SONG khong dong bo va co the
    // ghi file TRUOC khi anh kip nhung vao, gay mat/thieu anh ngau nhien (loi thuc te da tranh duoc nho
    // kiem tra ky truoc khi hoan thanh, khong phai da xay ra roi moi sua).
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const r = DATA_START + i;
      const vat = Number(it.PhanTramVAT) || 0;
      /* v9.16: GiaAloha = GiaBan (da gom thue). Nguyen 2026-11-04 chot qua hoi dap vi du so:
           "Gia ban 100.000 (bo CK shop)" => Sau VAT = 100.000, Truoc VAT = 100.000 / 1,08 = 92.593.
         CK shop khong con trong bao gia (bo cach tinh v8.37).
         ⚠️ Lich su BA lan doi chieu (v6.62 chia / v8.37 nhan / v9.16 chia) — xem bang o ghi chu
         SQL_GIA_ALOHA dau file; dung tu y "sua lai cho giong" ban nao, moi lan doi deu kem vi du so.
         ⚠️ Cong thuc nay phai KHOP voi baoGiaTruocVat()/baoGiaSauVat() trong module.khohang.js
         (popup Xem + ban in) — lech la man hinh va file Excel ra so khac nhau. */
      const sauVat = it.GiaAloha != null ? Number(it.GiaAloha) : null;
      const giaTruocVat = sauVat != null ? sauVat / (1 + vat) : null;
      /* v7.54: ten tren bao gia = TEN VIET HOA DON, lui ve TenHang neu chua khai. Bao gia gui ra ngoai
         phai ghi ten thuong mai; frontend (popup xem + ban in) dung cung quy tac qua tenBaoGia(). */
      const tenBG = String(it.TenHoaDon || it.TenHang || '').trim();
      // v8.38: 5 = Mã hàng (MOI); cac cot cu tu 5 tro di da dich phai 1.
      const rowVals = { 1: i + 1, 5: it.MaHang || null, 6: tenBG, 7: it.MaBarcode || null, 8: giaTruocVat, 9: vat, 10: sauVat, 16: it.SoMau, 17: it.LoaiRi };
      for (let c = 1; c <= COL_COUNT; c++) {
        const cell = ws.getCell(r, c);
        if (rowVals[c] !== undefined) cell.value = rowVals[c];
        cell.font = { name: FONT_NAME, size: 12 };
        cell.alignment = { horizontal: 'center', vertical: 'center', wrapText: true };
        cell.border = BORDER_ALL;
      }
      // v8.38: da dich phai 1 (7->8 gia truoc VAT, 8->9 %VAT, 9->10 sau VAT, 15->16 so mau, 16->17 so cai/ri)
      ws.getCell(r, 8).numFmt = '#,##0';
      ws.getCell(r, 9).numFmt = '0%';
      ws.getCell(r, 10).numFmt = '#,##0';
      ws.getCell(r, 16).numFmt = '#,##0';
      ws.getCell(r, 17).numFmt = '#,##0';
      ws.getCell(r, 6).alignment = { horizontal: 'left', vertical: 'center', wrapText: true };   // v8.38: Tên SP 5->6
      ws.getRow(r).height = 30;

      // v5.18 (muc 2.1.2): nhung anh dai dien vao dung o "Hình ảnh sp" (cot 15 tu v8.38) cua dong nay - xem ghi
      // chu chi tiet o dau route. anhToPngBuffer() lo phan chuan hoa dinh dang (sharp); o day chi lo
      // phan dat anh vao dung vi tri. Boc try/catch RIENG cho TUNG anh - 1 anh loi (du lieu AnhDaiDien
      // hong/sharp khong doc duoc) chi lam dong DO thieu anh, khong lam hong ca file xuat.
      if (it.AnhDaiDien) {
        try {
          const pngBuffer = await anhToPngBuffer(it.AnhDaiDien);
          const imageId = wb.addImage({ buffer: pngBuffer, extension: 'png' });
          // Cot 14 = "Hình ảnh sp" (1-based) -> tl/br cua exceljs dung chi so 0-based, hang cung 0-based.
          // v5.19 (muc 2.2, yeu cau "nếu thay đổi kích thước ô ảnh có thể thay đổi theo"): BAT BUOC truyen
          // editAs:'twoCell' tuong minh - da doi chieu source exceljs 4.4.0 (lib/xlsx/xform/drawing/
          // two-cell-anchor-xform.js): neu KHONG truyen editAs, thu vien tu gan mac dinh 'oneCell' (anh
          // di chuyen theo o nhung KHONG doi kich thuoc khi keo dan cot/hang - README cua chinh exceljs
          // ghi 'oneCell' la "mac dinh" nhung do la mac dinh cua PHIEN BAN NAY, khac mac dinh 'twoCell'
          // cua chuan OOXML). 'twoCell' la gia tri hop le theo chuan ST_EditAs (Microsoft OOXML) dù
          // khong duoc liet ke trong bang README cua exceljs - truyen thang se ghi dung "editAs=twoCell"
          // vao XML, cho anh vua di chuyen VUA co gian theo o dung yeu cau.
          // v8.38: "Hình ảnh sp" dich tu cot 14 -> 15 (1-based) => chi so 0-based 13 -> 14.
          ws.addImage(imageId, { tl: { col: 14, row: r - 1 }, br: { col: 15, row: r }, editAs: 'twoCell' });
        } catch (imgErr) {
          console.error(`Lỗi khi chèn ảnh đại diện vào Excel báo giá (mã hàng ${it.MaHang}):`, imgErr.message);
        }
      }
    }
    const DATA_END = items.length ? DATA_START + items.length - 1 : DATA_START;

    if (items.length > 1) {
      ws.mergeCells(DATA_START, 2, DATA_END, 2);
      ws.mergeCells(DATA_START, 3, DATA_END, 3);
      ws.mergeCells(DATA_START, 4, DATA_END, 4);
    }
    ws.getCell(DATA_START, 2).value = header.TenCongTySanXuatNhapKhau || null;
    ws.getCell(DATA_START, 3).value = header.MaNCC || null;
    ws.getCell(DATA_START, 4).value = header.TenNCC || null;

    const footerRow1 = DATA_END + 2;
    const footerRow2 = footerRow1 + 1;
    const d = new Date(header.NgayTao || header.CreatedAt || Date.now());
    ws.getCell(footerRow1, 15).value = `Việt Trì, ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;
    ws.getCell(footerRow1, 15).font = { name: FONT_NAME, size: 12, bold: true };
    ws.getCell(footerRow1, 15).alignment = { horizontal: 'center' };
    ws.getCell(footerRow2, 15).value = 'Người đề nghị';
    ws.getCell(footerRow2, 15).font = { name: FONT_NAME, size: 12, bold: true };
    ws.getCell(footerRow2, 15).alignment = { horizontal: 'center' };

    /* v8.38: chen be rong 14 cho cot "Mã hàng" o vi tri 5 -> mang tu 16 len 17 phan tu, va vong lap
       cac cot chi nhanh con lai bat dau tu 18 (truoc day 17). */
    const WIDTHS = [5.4, 21.4, 9.9, 20.1, 14, 20.4, 15, 11.9, 9.6, 17.1, 11.4, 10, 10, 10, 17.4, 16.4, 12.6];
    WIDTHS.forEach((w, idx) => { ws.getColumn(idx + 1).width = w; });
    for (let c = 18; c <= COL_COUNT; c++) ws.getColumn(c).width = 10;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const safeName = (header.TenBaoGia || ('BaoGia_' + header.ID)).replace(/[^\p{L}\p{N}_\-]/gu, '_');
    res.setHeader('Content-Disposition', `attachment; filename="BaoGiaAloha_${safeName}.xlsx"`);
    const buf = await wb.xlsx.writeBuffer();
    res.send(Buffer.from(buf));
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xuất Excel báo giá: ' + err.message });
  }
});

module.exports = router;
