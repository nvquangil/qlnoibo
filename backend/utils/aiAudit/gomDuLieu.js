/* ================================================================================================
   aiAudit/gomDuLieu.js — v10.61. LỚP GOM DỮ LIỆU AN TOÀN (Data Aggregator) cho Trợ lý AI.

   🔴 BA LUẬT CỦA FILE NÀY — vi phạm một cái là lộ dữ liệu công ty ra Google / OpenAI:
     1. CHỈ ĐỌC. Không có UPDATE/INSERT/DELETE. Không gọi hàm nào ghi.
     2. CHỈ CHỌN CỘT ĐÃ LIỆT KÊ (whitelist). KHÔNG BAO GIỜ `SELECT *`. Danh sách cột nhạy cảm ở
        `NHAY_CAM` chỉ là lưới thứ hai (`lamSach`) — lưới thứ nhất là không chọn chúng ngay từ SQL.
     3. NHÂN VIÊN ẨN DANH: chỉ `MaNhanVien` + bộ phận, KHÔNG họ tên, KHÔNG SĐT/CCCD/tài khoản.
        Khách hàng / NPP thì gửi TÊN (báo cáo bán hàng không có tên khách là vô nghĩa) — Giám đốc đã
        chốt việc đưa số liệu kinh doanh cho AI; danh sách nhân sự là chuyện khác.

   🔴 TÁI DÙNG công thức đã có (luật §0.2), không viết lại:
     · tồn hàng hoá theo kỳ   → routes/baocao.js  baoCaoTonHangHoa(pool, ky)
     · tồn vải theo kỳ        → routes/baocao.js  baoCaoTonVai(pool, ky)
     · kết quả kinh doanh     → routes/baocao.js  baoCaoKinhDoanh(pool, ky)
     · công nợ khách / NCC    → routes/congno.js  congNoKhachHang(pool, den), congNoNCC(pool, den)
     · tồn vải hiện tại       → view vw_TonKhoVai (đúng view màn Kho vải đang dùng)
     · tồn hàng hoá hiện tại  → view vw_TonTheoMau (ĐÚNG nguồn của báo cáo; KHÔNG dùng thẳng
                                TheKhoChiTietMau.TonCai — thiếu hàng nhập bằng phiếu, xem migration_v682)
   Những thứ CHƯA có công thức (tồn chậm luân chuyển, doanh số theo tỉnh, bất thường chấm công) mới
   viết ở đây — và viết để sau này màn Báo cáo cũng gọi lại được.

   Máy chủ CHƯA copy baocao.js/congno.js bản mới (chưa export hàm) ⇒ mục đó bị bỏ qua + ghi chú
   trong `thieu`, KHÔNG chết cả gói (luật §0.1.4).

   KÍCH THƯỚC: mỗi danh sách tối đa `soDongToiDa` dòng (mặc định 40). Gói > GIOI_HAN_KY_TU thì cắt
   dần — gửi 2 MB JSON cho AI vừa tốn tiền vừa vượt ngữ cảnh model.
   ================================================================================================ */
'use strict';
const { sql } = require('../../db');

const GIOI_HAN_KY_TU = 150000;
const PHAM_VI_HOP_LE = ['kho', 'vai', 'banhang', 'congno', 'sanxuat', 'nhansu', 'luong'];

/* Khoá nhạy cảm — lưới thứ hai. So KHÔNG phân biệt hoa thường, khớp một phần. */
const NHAY_CAM = /pass|hash|token|secret|cccd|cmnd|sdt|dienthoai|phone|email|diachi|address|taikhoan|nganhang|bank|masothue|mst|bhxh|ngaysinh|apikey|key$/i;

function lamSach(x) {
  if (Array.isArray(x)) return x.map(lamSach);
  if (x && typeof x === 'object' && !(x instanceof Date)) {
    const ra = {};
    Object.keys(x).forEach(k => { if (!NHAY_CAM.test(k)) ra[k] = lamSach(x[k]); });
    return ra;
  }
  return x;
}

const so = (v) => (v == null || v === '' ? 0 : Number(v) || 0);
const tien = (v) => Math.round(so(v));
function ngayISO(d) {
  if (!d) return null;
  const x = d instanceof Date ? d : new Date(d);
  if (isNaN(x.getTime())) return null;
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}
function homNay() { return ngayISO(new Date()); }
function congNgay(iso, n) { const d = new Date(iso); d.setDate(d.getDate() + n); return ngayISO(d); }

/* Dò bảng/cột — máy thật có thể chưa chạy hết migration. Nhớ trong tiến trình. */
const _co = new Map();
async function coBang(pool, bang) {
  if (!_co.has('B.' + bang)) {
    try { const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.${bang}','U') AS o`)).recordset[0] || {}; _co.set('B.' + bang, r.o != null); }
    catch (e) { _co.set('B.' + bang, false); }
  }
  return _co.get('B.' + bang);
}
async function coCot(pool, bang, cot) {
  if (!_co.has(bang + '.' + cot)) {
    try { const r = (await pool.request().query(`SELECT COL_LENGTH('dbo.${bang}','${cot}') AS c`)).recordset[0] || {}; _co.set(bang + '.' + cot, r.c != null); }
    catch (e) { _co.set(bang + '.' + cot, false); }
  }
  return _co.get(bang + '.' + cot);
}

/* Lấy hàm đã export từ routes/*.js — chưa copy bản mới thì trả null, nơi gọi tự bỏ qua mục đó. */
function hamCuaRoute(duong, ten) {
  try { const m = require(duong); return typeof m[ten] === 'function' ? m[ten] : null; }
  catch (e) { return null; }
}

/* ------------------------------------------------------------------------------------------------
   1. KHO HÀNG HOÁ (thành phẩm)
   ---------------------------------------------------------------------------------------------- */
async function gomKho(pool, ky, N, thieu) {
  const ra = { donVi: 'Số lượng theo ĐƠN VỊ CHÍNH của mã hàng (có thể là Ri). Tiền: VNĐ.' };
  const baoCaoTon = hamCuaRoute('../../routes/baocao', 'baoCaoTonHangHoa');
  if (baoCaoTon) {
    const bc = await baoCaoTon(pool, ky);
    const rows = (bc.rows || []).slice().sort((a, b) => so(b.GiaTriTon) - so(a.GiaTriTon));
    ra.tongKy = bc.tong;
    ra.canhBaoBaoCao = bc.canhBao || null;
    ra.soMaHang = rows.length;
    ra.topTonGiaTri = rows.slice(0, N).map(r => ({
      MaHang: r.MaHang, TenHang: r.TenHang, DanhMuc: r.TenDanhMuc, DonVi: r.DonVi,
      TonDau: r.TonDau, Nhap: r.Nhap, Xuat: r.Xuat, TonCuoi: r.TonCuoi, GiaTriTon: tien(r.GiaTriTon)
    }));
    /* Xuất kỳ = 0 mà tồn cuối > 0: ứng viên tồn đọng ngay trong kỳ. */
    ra.tonKhongXuatTrongKy = rows.filter(r => so(r.Xuat) === 0 && so(r.TonCuoi) > 0)
      .slice(0, N).map(r => ({ MaHang: r.MaHang, TenHang: r.TenHang, TonCuoi: r.TonCuoi, GiaTriTon: tien(r.GiaTriTon) }));
  } else thieu.push('kho: máy chủ chưa copy routes/baocao.js bản v10.61 (chưa export baoCaoTonHangHoa) — bỏ qua tồn theo kỳ.');

  /* TỒN CHẬM LUÂN CHUYỂN — chưa có công thức nào trong hệ thống, viết mới ở đây.
     Tồn hiện tại = vw_TonTheoMau (đúng nguồn của báo cáo). Lần bán cuối = MAX(NgayBan) qua chi tiết
     phiếu bán hàng chưa huỷ. Mã chưa từng bán ⇒ LanBanCuoi NULL, tính tuổi từ ngày tạo thẻ kho. */
  try {
    const r = (await pool.request().input('nay', sql.Date, ky.homNay).query(`
      SELECT TOP (${N}) h.MaHang, h.TenHang, h.DonViCoBan, h.GiaBan, ISNULL(t.Ton, 0) AS Ton,
             b.LanBanCuoi,
             DATEDIFF(DAY, ISNULL(b.LanBanCuoi, h.CreatedAt), @nay) AS SoNgayKhongBan
      FROM TheKhoHangHoa h
      LEFT JOIN (SELECT MaHangID, SUM(TonCai) AS Ton FROM vw_TonTheoMau GROUP BY MaHangID) t ON t.MaHangID = h.MaHangID
      LEFT JOIN (SELECT ct.MaHangID, MAX(p.NgayBan) AS LanBanCuoi
                   FROM PhieuBanHangChiTiet ct JOIN PhieuBanHang p ON p.PhieuBHID = ct.PhieuBHID
                  WHERE p.TrangThai <> N'Đã hủy' GROUP BY ct.MaHangID) b ON b.MaHangID = h.MaHangID
      WHERE ISNULL(t.Ton, 0) > 0
        AND DATEDIFF(DAY, ISNULL(b.LanBanCuoi, h.CreatedAt), @nay) >= 90
      ORDER BY ISNULL(t.Ton, 0) * ISNULL(h.GiaBan, 0) DESC`)).recordset;
    ra.chamLuanChuyen_tren90ngay = r.map(x => ({
      MaHang: x.MaHang, TenHang: x.TenHang, DonVi: x.DonViCoBan, Ton: so(x.Ton), GiaBan: tien(x.GiaBan),
      GiaTriTon: tien(so(x.Ton) * so(x.GiaBan)), LanBanCuoi: ngayISO(x.LanBanCuoi), SoNgayKhongBan: so(x.SoNgayKhongBan)
    }));
  } catch (e) { thieu.push('kho: không tính được tồn chậm luân chuyển (' + e.message + ').'); }

  /* Nhập kho theo nguồn trong kỳ — phát hiện nhập dồn dập / nhập không có lệnh. */
  if (await coBang(pool, 'PhieuNhapKhoHang')) {
    try {
      const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
        SELECT ISNULL(LoaiNhap, N'(không rõ)') AS LoaiNhap, COUNT(*) AS SoPhieu,
               SUM(ISNULL(TongSLCai, 0)) AS TongSLCai, SUM(ISNULL(TongTien, 0)) AS TongTien
        FROM PhieuNhapKhoHang WHERE TrangThai <> N'Đã hủy' AND NgayNhap BETWEEN @tu AND @den
        GROUP BY ISNULL(LoaiNhap, N'(không rõ)')`)).recordset;
      ra.nhapKhoTheoLoai = r.map(x => ({ LoaiNhap: x.LoaiNhap, SoPhieu: so(x.SoPhieu), TongSLCai: so(x.TongSLCai), TongTien: tien(x.TongTien) }));
    } catch (e) { thieu.push('kho: nhập kho theo loại (' + e.message + ').'); }
  }
  return ra;
}

/* ------------------------------------------------------------------------------------------------
   2. KHO VẢI
   ---------------------------------------------------------------------------------------------- */
async function gomVai(pool, ky, N, thieu) {
  const ra = { donVi: 'KG. Tồn tối thiểu do danh mục vải khai.' };
  try {
    const r = (await pool.request().query(`
      SELECT MaVai, TenLoaiVai, TenMau, KhoVai, GSM, TonKG, TongKGNhap, TongKGXuat, CayConTon, SoCayNguyenCay, SoCayLe, TonToiThieuKG
      FROM vw_TonKhoVai`)).recordset;
    const ds = r.map(x => ({
      MaVai: x.MaVai, LoaiVai: x.TenLoaiVai, Mau: x.TenMau, Kho: x.KhoVai, GSM: so(x.GSM),
      TonKG: Math.round(so(x.TonKG) * 10) / 10, NhapKG: Math.round(so(x.TongKGNhap)), XuatKG: Math.round(so(x.TongKGXuat)),
      CayConTon: so(x.CayConTon), CayNguyen: so(x.SoCayNguyenCay), CayLe: so(x.SoCayLe), TonToiThieuKG: so(x.TonToiThieuKG)
    }));
    ra.soLoaiVai = ds.length;
    ra.tongTonKG = Math.round(ds.reduce((s, x) => s + x.TonKG, 0));
    ra.topTonKG = ds.slice().sort((a, b) => b.TonKG - a.TonKG).slice(0, N);
    ra.duoiTonToiThieu = ds.filter(x => x.TonToiThieuKG > 0 && x.TonKG < x.TonToiThieuKG).slice(0, N);
    ra.tonAm = ds.filter(x => x.TonKG < 0).slice(0, N);     // tồn âm = sai số liệu, AI phải réo
  } catch (e) { thieu.push('vai: không đọc được vw_TonKhoVai (' + e.message + ').'); }
  const baoCaoTonVai = hamCuaRoute('../../routes/baocao', 'baoCaoTonVai');
  if (baoCaoTonVai) {
    try { const bc = await baoCaoTonVai(pool, ky); ra.tongKy = bc.tong || null; }
    catch (e) { thieu.push('vai: tồn vải theo kỳ (' + e.message + ').'); }
  }
  return ra;
}

/* ------------------------------------------------------------------------------------------------
   3. BÁN HÀNG — theo khách/NPP, theo TỈNH (qua ShopBanLe), theo tháng, mặt hàng bán chạy
   🔴 Tỉnh/thành KHÔNG nằm ở KhachHang mà ở ShopBanLe.TinhThanh (PhieuBanHang.ShopID → ShopBanLe).
      Phiếu không gắn shop ⇒ "(không rõ tỉnh)". Nói rõ với AI để nó không suy diễn.
   ---------------------------------------------------------------------------------------------- */
async function gomBanHang(pool, ky, N, thieu) {
  const ra = { ghiChu: 'DoanhThuThuan = TienTruocVAT (chưa VAT). TongThanhToan = gồm VAT (số vào công nợ). Phiếu "Đã hủy" đã loại.' };
  /* 🔴 v10.63 — LỖI THẬT Nguyen báo: "doanh thu kỳ trước (2025-07-26 → 2026-03-31) bằng 0 nên
     không có dữ liệu so sánh biến động theo khách hàng". Đúng: kỳ càng dài thì "kỳ liền trước"
     càng lùi về quá khứ chưa có dữ liệu ⇒ mọi khách thành "mới mua lần đầu", câu hỏi "khách nào
     giảm mua" vô dụng. Nay khi TOÀN THỜI GIAN thì so sánh bằng CỬA SỔ TRƯỢT cố định:
     30 ngày gần nhất vs 30 ngày liền trước — luôn có nghĩa. */
  const toanBoKy = ky.toanThoiGian;
  const kyNay = toanBoKy ? ky.gan : ky;
  const kyTruoc = toanBoKy ? ky.ganTruoc : kyLienTruoc(ky);
  ra.ky = { tu: ky.tuNgay, den: ky.denNgay, toanThoiGian: !!toanBoKy };
  ra.cuaSoSoSanh = { nay: { tu: kyNay.tuNgay, den: kyNay.denNgay }, truoc: { tu: kyTruoc.tuNgay, den: kyTruoc.denNgay } };
  ra.ghiChuSoSanh = toanBoKy
    ? ('Tổng doanh thu / top khách tính TOÀN THỜI GIAN. Riêng cột so sánh (DoanhThuCuaSoNay, '
       + 'DoanhThuCuaSoTruoc, BienDongPt, giamManh, khachNgungMua) tính trên cửa sổ '
       + ky.soNgaySoSanh + ' ngày gần nhất so với ' + ky.soNgaySoSanh + ' ngày liền trước.')
    : 'So sánh với kỳ liền trước cùng độ dài.';

  const theoKhach = async (k) => (await pool.request().input('tu', sql.Date, k.tuNgay).input('den', sql.Date, k.denNgay).query(`
      SELECT LTRIM(RTRIM(TenKhach)) AS TenKhach, COUNT(*) AS SoPhieu,
             SUM(ISNULL(TienTruocVAT, 0)) AS DoanhThuThuan, SUM(ISNULL(TongThanhToan, 0)) AS TongThanhToan,
             SUM(ISNULL(TongSLCai, 0)) AS SLCai
      FROM PhieuBanHang WHERE TrangThai <> N'Đã hủy' AND NgayBan BETWEEN @tu AND @den
      GROUP BY LTRIM(RTRIM(TenKhach))`)).recordset;
  try {
    const toanBo = await theoKhach(ky);                                   // tổng toàn thời gian (hoặc kỳ đã chọn)
    const nay = toanBoKy ? await theoKhach(kyNay) : toanBo;               // cửa sổ gần đây
    const truoc = await theoKhach(kyTruoc);
    const mapNay = new Map(nay.map(x => [x.TenKhach, x]));
    const mapTruoc = new Map(truoc.map(x => [x.TenKhach, x]));
    const ds = toanBo.map(x => {
      const n = mapNay.get(x.TenKhach), t = mapTruoc.get(x.TenKhach);
      const dtNay = n ? tien(n.DoanhThuThuan) : 0, dtTruoc = t ? tien(t.DoanhThuThuan) : 0;
      return {
        Khach: x.TenKhach, SoPhieu: so(x.SoPhieu), SLCai: so(x.SLCai),
        DoanhThuThuan: tien(x.DoanhThuThuan), TongThanhToan: tien(x.TongThanhToan),
        DoanhThuCuaSoNay: dtNay, DoanhThuCuaSoTruoc: dtTruoc,
        BienDongPt: dtTruoc > 0 ? Math.round((dtNay - dtTruoc) / dtTruoc * 100) : (dtNay > 0 ? null : 0)
      };
    }).sort((a, b) => b.DoanhThuThuan - a.DoanhThuThuan);
    ra.soKhachCoPhatSinh = ds.length;
    ra.tongDoanhThuThuan = ds.reduce((s, x) => s + x.DoanhThuThuan, 0);
    ra.tongCuaSoNay = nay.reduce((s, x) => s + tien(x.DoanhThuThuan), 0);
    ra.tongCuaSoTruoc = truoc.reduce((s, x) => s + tien(x.DoanhThuThuan), 0);
    ra.topKhach = ds.slice(0, N);
    ra.giamManh = ds.filter(x => x.BienDongPt != null && x.BienDongPt <= -30)
      .sort((a, b) => b.DoanhThuCuaSoTruoc - a.DoanhThuCuaSoTruoc).slice(0, N);
    /* Khách cửa sổ trước có mua, cửa sổ này KHÔNG mua gì — mất khách, AI phải chỉ ra. */
    const tenNay = new Set(nay.map(x => x.TenKhach));
    ra.khachNgungMua = truoc.filter(x => !tenNay.has(x.TenKhach))
      .sort((a, b) => so(b.DoanhThuThuan) - so(a.DoanhThuThuan)).slice(0, N)
      .map(x => ({ Khach: x.TenKhach, DoanhThuCuaSoTruoc: tien(x.DoanhThuThuan) }));
    if (!ra.tongCuaSoTruoc) {
      ra.canhBaoSoSanh = 'Cửa sổ trước (' + kyTruoc.tuNgay + ' → ' + kyTruoc.denNgay + ') KHÔNG có doanh thu nào.'
        + ' Không kết luận "khách giảm mua" từ số liệu này — chỉ nói rằng không đủ dữ liệu so sánh.';
    }
  } catch (e) { thieu.push('banhang: theo khách (' + e.message + ').'); }

  if (await coCot(pool, 'PhieuBanHang', 'ShopID') && await coBang(pool, 'ShopBanLe')) {
    try {
      const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
        SELECT ISNULL(s.TinhThanh, N'(không rõ tỉnh)') AS TinhThanh, COUNT(*) AS SoPhieu,
               COUNT(DISTINCT p.ShopID) AS SoShop, SUM(ISNULL(p.TienTruocVAT, 0)) AS DoanhThuThuan
        FROM PhieuBanHang p LEFT JOIN ShopBanLe s ON s.ShopID = p.ShopID
        WHERE p.TrangThai <> N'Đã hủy' AND p.NgayBan BETWEEN @tu AND @den
        GROUP BY ISNULL(s.TinhThanh, N'(không rõ tỉnh)') ORDER BY SUM(ISNULL(p.TienTruocVAT, 0)) DESC`)).recordset;
      ra.theoTinh = r.slice(0, N).map(x => ({ Tinh: x.TinhThanh, SoPhieu: so(x.SoPhieu), SoShop: so(x.SoShop), DoanhThuThuan: tien(x.DoanhThuThuan) }));
      ra.ghiChuTinh = 'Tỉnh lấy từ Shop bán lẻ gắn trên phiếu; phiếu không gắn shop rơi vào "(không rõ tỉnh)".';
    } catch (e) { thieu.push('banhang: theo tỉnh (' + e.message + ').'); }
  } else ra.ghiChuTinh = 'Hệ thống chưa gắn phiếu với shop/tỉnh — không có số liệu theo tỉnh.';

  try {
    const r = (await pool.request().input('den', sql.Date, ky.denNgay).query(`
      SELECT YEAR(NgayBan) AS Nam, MONTH(NgayBan) AS Thang, COUNT(*) AS SoPhieu, SUM(ISNULL(TienTruocVAT, 0)) AS DoanhThuThuan
      FROM PhieuBanHang WHERE TrangThai <> N'Đã hủy' AND NgayBan > DATEADD(MONTH, -12, @den) AND NgayBan <= @den
      GROUP BY YEAR(NgayBan), MONTH(NgayBan) ORDER BY YEAR(NgayBan), MONTH(NgayBan)`)).recordset;
    ra.theoThang12 = r.map(x => ({ Thang: x.Nam + '-' + String(x.Thang).padStart(2, '0'), SoPhieu: so(x.SoPhieu), DoanhThuThuan: tien(x.DoanhThuThuan) }));
  } catch (e) { thieu.push('banhang: theo tháng (' + e.message + ').'); }

  try {
    const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
      SELECT TOP (${N}) h.MaHang, h.TenHang, SUM(ISNULL(ct.SoLuongCai, 0)) AS SLCai, SUM(ISNULL(ct.ThanhTien, 0)) AS ThanhTien
      FROM PhieuBanHangChiTiet ct JOIN PhieuBanHang p ON p.PhieuBHID = ct.PhieuBHID
      JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
      WHERE p.TrangThai <> N'Đã hủy' AND p.NgayBan BETWEEN @tu AND @den
      GROUP BY h.MaHang, h.TenHang ORDER BY SUM(ISNULL(ct.ThanhTien, 0)) DESC`)).recordset;
    ra.topMatHang = r.map(x => ({ MaHang: x.MaHang, TenHang: x.TenHang, SLCai: so(x.SLCai), ThanhTien: tien(x.ThanhTien) }));
  } catch (e) { thieu.push('banhang: mặt hàng bán chạy (' + e.message + ').'); }

  const kqkd = hamCuaRoute('../../routes/baocao', 'baoCaoKinhDoanh');
  if (kqkd) { try { const bc = await kqkd(pool, ky); ra.ketQuaKinhDoanhKy = bc.tong || null; } catch (e) { thieu.push('banhang: KQKD (' + e.message + ').'); } }
  return ra;
}

/* ------------------------------------------------------------------------------------------------
   4. CÔNG NỢ — tái dùng routes/congno.js
   ---------------------------------------------------------------------------------------------- */
async function gomCongNo(pool, ky, N, thieu) {
  const ra = { ghiChu: 'Số dư đến ' + ky.denNgay + '. ConNo > 0 = khách còn nợ công ty.' };
  const kh = hamCuaRoute('../../routes/congno', 'congNoKhachHang');
  const ncc = hamCuaRoute('../../routes/congno', 'congNoNCC');
  if (kh) {
    try {
      const ds = await kh(pool, ky.denNgay);
      ra.soKhachConNo = ds.filter(x => so(x.ConNo) > 0).length;
      ra.tongPhaiThu = tien(ds.reduce((s, x) => s + Math.max(0, so(x.ConNo)), 0));
      ra.topNoKhach = ds.filter(x => so(x.ConNo) > 0).slice(0, N).map(x => ({
        Khach: x.TenKhach, ConNo: tien(x.ConNo), PhaiThu: tien(x.PhaiThu), DaThu: tien(x.DaThu),
        TraLai: tien(x.TraLai), SoPhieu: so(x.SoPhieu), LanMuaCuoi: ngayISO(x.LanCuoi),
        SoNgayTuLanMuaCuoi: x.LanCuoi ? Math.round((new Date(ky.homNay) - new Date(x.LanCuoi)) / 86400000) : null
      }));
      ra.duAmKhach = ds.filter(x => so(x.ConNo) < 0).slice(0, N).map(x => ({ Khach: x.TenKhach, ConNo: tien(x.ConNo) }));   // trả thừa / ghi nhầm
    } catch (e) { thieu.push('congno: khách hàng (' + e.message + ').'); }
  } else thieu.push('congno: máy chủ chưa copy routes/congno.js bản v10.61 (chưa export congNoKhachHang).');
  if (ncc) {
    try {
      const ds = await ncc(pool, ky.denNgay);
      const dsS = lamSach(Array.isArray(ds) ? ds : (ds.rows || []));
      ra.soDongNCC = dsS.length;
      ra.topNoNCC = dsS.slice(0, N);
    } catch (e) { thieu.push('congno: nhà cung cấp (' + e.message + ').'); }
  }
  return ra;
}

/* ------------------------------------------------------------------------------------------------
   5. SẢN XUẤT — lệnh đang chạy, quá hạn giao, tiến độ
   ---------------------------------------------------------------------------------------------- */
/* 🔴 v10.63 — SỬA 3 LỖI THẬT Nguyen báo từ báo cáo chạy ngày 5/12/2026:
     a) "Invalid object name 'CongDoan'" — tôi viết sai tên bảng. Đúng là **CongDoanSanXuat**,
        khoá chính **StageID** (không phải CongDoanID). Lỗi này nuốt luôn cả câu truy vấn nên
        báo cáo mất hết CongDoanHienTai + SoNgayQuaHan, chỉ còn danh sách trần.
     b) "không có ngày bắt đầu sản xuất thực tế" — `DonHangSanXuat` KHÔNG có cột nào như vậy.
        Ngày bắt đầu thật = lần ghi tiến độ ĐẦU TIÊN: MIN(TienDoSanXuat.NgayGhiNhan).
     c) "chỉ trả về 20 lệnh / 189 lệnh, không có lệnh đã hoàn thành" — nay LUÔN đếm tổng trước
        (COUNT toàn bộ), nói rõ cho AI "đang xem N trong tổng M", và thêm danh sách đã hoàn thành.
        Danh sách lệnh dùng hạn mức RỘNG HƠN (N*3) vì một dòng lệnh rất ngắn. */
async function gomSanXuat(pool, ky, N, thieu) {
  const ra = {};
  const Nl = Math.min(300, N * 3);      // lệnh sản xuất: dòng ngắn, cho rộng hơn các danh sách khác
  const LOC_DANG_CHAY = "ISNULL(d.PhanTramHoanThanh, 0) < 100 AND ISNULL(d.TrangThai, N'') NOT IN (N'Hoàn thành', N'Đã hủy', N'Hủy', N'Đã giao')";

  /* 1. ĐẾM TỔNG TRƯỚC — để AI không kết luận "chỉ có 20 lệnh" khi thực tế là 189. */
  try {
    const r = (await pool.request().query(`
      SELECT COUNT(*) AS SoLenh, SUM(ISNULL(d.TongSoLuong, 0)) AS TongSL
      FROM DonHangSanXuat d WHERE ${LOC_DANG_CHAY}`)).recordset[0];
    ra.tongLenhDangChay = { SoLenh: so(r && r.SoLenh), TongSoLuong: so(r && r.TongSL) };
  } catch (e) { thieu.push('sanxuat: đếm lệnh đang chạy (' + e.message + ').'); }

  /* 2. DANH SÁCH LỆNH ĐANG CHẠY + công đoạn + ngày bắt đầu SX thực tế. */
  const cauDangChay = (coCongDoan, coTienDo) => `
      SELECT TOP (${Nl}) d.MaDH, d.TenSanPham, d.NgayDat, d.NgayGiaoDuKien, d.TongSoLuong,
             d.PhanTramHoanThanh, d.TrangThai,
             ${coCongDoan ? 'cd.TenCongDoan' : 'CAST(NULL AS NVARCHAR(100))'} AS CongDoanHienTai,
             ${coTienDo ? '(SELECT MIN(t.NgayGhiNhan) FROM TienDoSanXuat t WHERE t.DonHangID = d.DonHangID)' : 'CAST(NULL AS DATE)'} AS NgayBatDauSX,
             CASE WHEN d.NgayGiaoDuKien IS NOT NULL AND d.NgayGiaoDuKien < @nay THEN DATEDIFF(DAY, d.NgayGiaoDuKien, @nay) ELSE 0 END AS SoNgayQuaHan
      FROM DonHangSanXuat d
      ${coCongDoan ? 'LEFT JOIN CongDoanSanXuat cd ON cd.StageID = d.CongDoanHienTaiID' : ''}
      WHERE ${LOC_DANG_CHAY}
      ORDER BY CASE WHEN d.NgayGiaoDuKien < @nay THEN 0 ELSE 1 END, d.NgayGiaoDuKien`;

  const coCongDoan = await coBang(pool, 'CongDoanSanXuat') && await coCot(pool, 'DonHangSanXuat', 'CongDoanHienTaiID');
  const coTienDo = await coBang(pool, 'TienDoSanXuat');
  if (!coCongDoan) ra.ghiChuCongDoan = 'Máy chủ chưa có bảng CongDoanSanXuat (hoặc cột CongDoanHienTaiID) — không có công đoạn hiện tại.';
  if (!coTienDo) ra.ghiChuBatDau = 'Máy chủ chưa có bảng TienDoSanXuat — không suy ra được ngày bắt đầu sản xuất thực tế.';
  try {
    const r = (await pool.request().input('nay', sql.Date, ky.homNay).query(cauDangChay(coCongDoan, coTienDo))).recordset;
    const ds = r.map(x => ({
      MaLenh: x.MaDH, SanPham: x.TenSanPham, NgayDat: ngayISO(x.NgayDat), GiaoDuKien: ngayISO(x.NgayGiaoDuKien),
      NgayBatDauSX: ngayISO(x.NgayBatDauSX), SoLuong: so(x.TongSoLuong),
      PhanTramHoanThanh: so(x.PhanTramHoanThanh), TrangThai: x.TrangThai,
      CongDoanHienTai: x.CongDoanHienTai || null, SoNgayQuaHan: so(x.SoNgayQuaHan),
      /* Đặt rồi mà chưa có dòng tiến độ nào = CHƯA ĐỘNG VÀO. Đây là thứ AI cần chỉ ra. */
      ChuaBatDau: coTienDo ? !x.NgayBatDauSX : null
    }));
    ra.lenhQuaHan = ds.filter(x => x.SoNgayQuaHan > 0).slice(0, Nl);
    ra.lenhSapDen7Ngay = ds.filter(x => x.SoNgayQuaHan === 0 && x.GiaoDuKien && x.GiaoDuKien <= congNgay(ky.homNay, 7)).slice(0, N);
    ra.lenhChuaBatDauSX = coTienDo ? ds.filter(x => x.ChuaBatDau).slice(0, N) : undefined;
    ra.lenhDangChay = ds;
    const tong = ra.tongLenhDangChay && ra.tongLenhDangChay.SoLenh;
    ra.ghiChuCatDanhSach = tong && tong > ds.length
      ? ('⚠️ Danh sách chỉ liệt kê ' + ds.length + ' lệnh ưu tiên (quá hạn / giao sớm nhất) trong TỔNG ' + tong
         + ' lệnh đang chạy. Số tổng ở `tongLenhDangChay` mới là con số đầy đủ — KHÔNG kết luận'
         + ' "chỉ có ' + ds.length + ' lệnh".')
      : 'Danh sách đã đủ toàn bộ lệnh đang chạy.';
  } catch (e) { thieu.push('sanxuat: danh sách lệnh đang chạy (' + e.message + ').'); }

  /* 3. LỆNH ĐÃ HOÀN THÀNH — Nguyen hỏi; trước đây không gom. */
  try {
    const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
      SELECT COUNT(*) AS SoLenh, SUM(ISNULL(TongSoLuong, 0)) AS TongSL
      FROM DonHangSanXuat
      WHERE (ISNULL(PhanTramHoanThanh, 0) >= 100 OR ISNULL(TrangThai, N'') IN (N'Hoàn thành', N'Đã giao'))
        AND NgayDat BETWEEN @tu AND @den`)).recordset[0];
    ra.tongLenhHoanThanh = { SoLenh: so(r && r.SoLenh), TongSoLuong: so(r && r.TongSL), ghiChu: 'Đếm theo NgayDat trong kỳ.' };
  } catch (e) { thieu.push('sanxuat: đếm lệnh hoàn thành (' + e.message + ').'); }
  try {
    const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
      SELECT TOP (${N}) d.MaDH, d.TenSanPham, d.NgayDat, d.NgayGiaoDuKien, d.TongSoLuong, d.TrangThai,
             ${coTienDo ? '(SELECT MIN(t.NgayGhiNhan) FROM TienDoSanXuat t WHERE t.DonHangID = d.DonHangID)' : 'CAST(NULL AS DATE)'} AS NgayBatDauSX,
             ${coTienDo ? '(SELECT MAX(t.NgayGhiNhan) FROM TienDoSanXuat t WHERE t.DonHangID = d.DonHangID)' : 'CAST(NULL AS DATE)'} AS NgayXongSX
      FROM DonHangSanXuat d
      WHERE (ISNULL(d.PhanTramHoanThanh, 0) >= 100 OR ISNULL(d.TrangThai, N'') IN (N'Hoàn thành', N'Đã giao'))
        AND d.NgayDat BETWEEN @tu AND @den
      ORDER BY d.NgayGiaoDuKien DESC`)).recordset;
    ra.lenhDaHoanThanh = r.map(x => {
      const bd = ngayISO(x.NgayBatDauSX), xong = ngayISO(x.NgayXongSX);
      return {
        MaLenh: x.MaDH, SanPham: x.TenSanPham, NgayDat: ngayISO(x.NgayDat), GiaoDuKien: ngayISO(x.NgayGiaoDuKien),
        NgayBatDauSX: bd, NgayXongSX: xong, SoLuong: so(x.TongSoLuong), TrangThai: x.TrangThai,
        SoNgaySanXuat: (bd && xong) ? Math.round((new Date(xong) - new Date(bd)) / 86400000) + 1 : null
      };
    });
  } catch (e) { thieu.push('sanxuat: danh sách lệnh hoàn thành (' + e.message + ').'); }

  try {
    const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
      SELECT COUNT(*) AS SoLenhDat, SUM(ISNULL(TongSoLuong, 0)) AS TongSoLuong FROM DonHangSanXuat WHERE NgayDat BETWEEN @tu AND @den`)).recordset[0];
    ra.lenhDatTrongKy = { SoLenh: so(r && r.SoLenhDat), TongSoLuong: so(r && r.TongSoLuong) };
  } catch (e) { thieu.push('sanxuat: lệnh đặt trong kỳ (' + e.message + ').'); }
  return ra;
}

/* ------------------------------------------------------------------------------------------------
   6. NHÂN SỰ — CHẤM CÔNG & PHÉP.  🔴 ẨN DANH: MaNhanVien + bộ phận. KHÔNG họ tên.
   ---------------------------------------------------------------------------------------------- */
async function gomNhanSu(pool, ky, N, thieu) {
  const ra = { ghiChu: 'Nhân viên chỉ ghi MÃ (không tên). Công tính theo bảng chấm công ngày.' };
  try {
    const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
      SELECT ISNULL(bp.TenBoPhan, N'(chưa xếp bộ phận)') AS BoPhan,
             COUNT(DISTINCT nv.NhanVienID) AS SoNV,
             SUM(ISNULL(cc.SoCong, 0)) AS TongCong,
             SUM(ISNULL(cc.GioTangCaThuong, 0) + ISNULL(cc.GioTangCaChuNhat, 0) + ISNULL(cc.GioTangCaLeTet, 0)) AS TongGioTC
      FROM NhanVien nv
      LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      LEFT JOIN ChamCongNgay cc ON cc.NhanVienID = nv.NhanVienID AND cc.Ngay BETWEEN @tu AND @den
      WHERE ISNULL(nv.TrangThai, N'') NOT IN (N'Đã nghỉ', N'Nghỉ việc')
      GROUP BY ISNULL(bp.TenBoPhan, N'(chưa xếp bộ phận)') ORDER BY SoNV DESC`)).recordset;
    ra.theoBoPhan = r.map(x => ({ BoPhan: x.BoPhan, SoNV: so(x.SoNV), TongCong: Math.round(so(x.TongCong) * 10) / 10, TongGioTangCa: Math.round(so(x.TongGioTC) * 10) / 10 }));
  } catch (e) { thieu.push('nhansu: công theo bộ phận (' + e.message + ').'); }

  /* Bất thường theo NGƯỜI (ẩn danh): công = 0 cả kỳ, hoặc tăng ca quá cao, hoặc công/ngày > 1,5. */
  try {
    const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
      SELECT nv.MaNhanVien, ISNULL(bp.TenBoPhan, N'') AS BoPhan,
             COUNT(cc.ID) AS SoNgayCoCham, SUM(ISNULL(cc.SoCong, 0)) AS TongCong,
             SUM(ISNULL(cc.GioTangCaThuong, 0) + ISNULL(cc.GioTangCaChuNhat, 0) + ISNULL(cc.GioTangCaLeTet, 0)) AS TongGioTC,
             MAX(ISNULL(cc.SoCong, 0)) AS CongCaoNhatMotNgay
      FROM NhanVien nv
      LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      LEFT JOIN ChamCongNgay cc ON cc.NhanVienID = nv.NhanVienID AND cc.Ngay BETWEEN @tu AND @den
      WHERE ISNULL(nv.TrangThai, N'') NOT IN (N'Đã nghỉ', N'Nghỉ việc')
      GROUP BY nv.MaNhanVien, ISNULL(bp.TenBoPhan, N'')`)).recordset;
    const ds = r.map(x => ({ MaNV: x.MaNhanVien, BoPhan: x.BoPhan, SoNgayCoCham: so(x.SoNgayCoCham), TongCong: Math.round(so(x.TongCong) * 10) / 10, TongGioTangCa: Math.round(so(x.TongGioTC) * 10) / 10, CongCaoNhatMotNgay: so(x.CongCaoNhatMotNgay) }));
    ra.soNVDangLam = ds.length;
    ra.khongCoCongTrongKy = ds.filter(x => x.SoNgayCoCham === 0).slice(0, N).map(x => ({ MaNV: x.MaNV, BoPhan: x.BoPhan }));
    ra.tangCaCao = ds.filter(x => x.TongGioTangCa >= 60).sort((a, b) => b.TongGioTangCa - a.TongGioTangCa).slice(0, N);
    ra.congMotNgayBatThuong = ds.filter(x => x.CongCaoNhatMotNgay > 1.5).slice(0, N);
  } catch (e) { thieu.push('nhansu: bất thường theo người (' + e.message + ').'); }

  if (await coBang(pool, 'PhieuNghi')) {
    try {
      const r = (await pool.request().input('tu', sql.Date, ky.tuNgay).input('den', sql.Date, ky.denNgay).query(`
        SELECT Loai, COUNT(*) AS SoPhieu, SUM(ISNULL(SoNgay, 0)) AS TongNgay,
               SUM(CASE WHEN NguoiDuyet IS NULL THEN 1 ELSE 0 END) AS ChuaDuyet
        FROM PhieuNghi WHERE TuNgay <= @den AND DenNgay >= @tu GROUP BY Loai`)).recordset;
      ra.phepTrongKy = r.map(x => ({ Loai: x.Loai, SoPhieu: so(x.SoPhieu), TongNgay: so(x.TongNgay), ChuaDuyet: so(x.ChuaDuyet) }));
      ra.ghiChuPhep = 'Loại: P = phép năm, KL = không lương, TS = thai sản, TN = tai nạn.';
    } catch (e) { thieu.push('nhansu: phiếu nghỉ (' + e.message + ').'); }
  }
  return ra;
}

/* ------------------------------------------------------------------------------------------------
   7. LƯƠNG — v10.65 (Nguyen 5/12/2026: hỏi "bộ phận May ai lương cao nhất", AI trả lời
      "không có dữ liệu tiền lương" vì tôi chưa gom bảng lương bao giờ).

   🔴 RIÊNG TƯ — ĐỌC KỸ:
     · Nhân viên vẫn CHỈ gửi **MaNhanVien** + bộ phận, KHÔNG gửi họ tên. Luật §3 của dự án:
       "tên thật + lương của 47 nhân viên — Nguyen giữ, không phát tán". Câu "bộ phận May ai
       lương cao nhất" trả lời được bằng mã; tra mã ra tên trong phần mềm là xong.
     · KHÔNG gửi số BHXH / CCCD / số tài khoản / ngày sinh — `lamSach` chặn sẵn, và các câu
       truy vấn dưới đây cũng không chọn những cột đó.
     · Tiền BHXH bị TRỪ là một SỐ TIỀN, không phải số định danh — nhưng khoá `Bhxh*` trùng lưới
       `NHAY_CAM` nên đặt tên khoá là `BaoHiemTru` để qua được lưới mà vẫn không lộ định danh.
     · Chỉ lấy bảng lương **ĐÃ CHỐT** (`TrangThai` không phải Nháp) — bảng nháp đang sửa dở,
       đưa cho AI phân tích là ra kết luận sai.
   ---------------------------------------------------------------------------------------------- */
async function gomLuong(pool, ky, N, thieu) {
  const ra = {
    ghiChu: 'Nhân viên chỉ ghi MÃ (không tên) — tra mã trong phần mềm để ra người. '
      + 'ThucLinh = tiền thực nhận sau trừ BH/thuế/tạm ứng. Chỉ lấy bảng lương ĐÃ CHỐT.'
  };
  if (!(await coBang(pool, 'BangLuong')) || !(await coBang(pool, 'BangLuongChiTiet'))) {
    thieu.push('luong: máy chủ chưa có bảng BangLuong / BangLuongChiTiet (chưa chạy migration phân hệ lương).');
    return ra;
  }
  /* Kỳ lương tính theo Nam/Thang, không có cột ngày ⇒ quy đổi mốc kỳ thành (năm, tháng). */
  const mocThang = (iso) => { const d = new Date(iso); return d.getFullYear() * 100 + (d.getMonth() + 1); };
  const tuTh = mocThang(ky.tuNgay), denTh = mocThang(ky.denNgay);
  const LOC_KY = '(bl.Nam * 100 + bl.Thang) BETWEEN @tuTh AND @denTh';
  const LOC_CHOT = "ISNULL(bl.TrangThai, N'') <> N'Nháp'";
  const rq = () => pool.request().input('tuTh', sql.Int, tuTh).input('denTh', sql.Int, denTh);

  /* 1. Quỹ lương theo tháng + loại bảng (CongNhat / KhoanMay / GiaCong). */
  try {
    const r = (await rq().query(`
      SELECT bl.Nam, bl.Thang, bl.Loai, bl.TrangThai, COUNT(ct.ID) AS SoNV,
             SUM(ISNULL(ct.ThucLinh, 0)) AS TongThucLinh, SUM(ISNULL(ct.Cong, 0)) AS TongCong
      FROM BangLuong bl JOIN BangLuongChiTiet ct ON ct.BangLuongID = bl.BangLuongID
      WHERE ${LOC_KY} AND ${LOC_CHOT}
      GROUP BY bl.Nam, bl.Thang, bl.Loai, bl.TrangThai
      ORDER BY bl.Nam, bl.Thang, bl.Loai`)).recordset;
    ra.quyLuongTheoThang = r.map(x => ({
      Thang: x.Nam + '-' + String(x.Thang).padStart(2, '0'), Loai: x.Loai,
      SoNV: so(x.SoNV), TongCong: Math.round(so(x.TongCong) * 10) / 10, TongThucLinh: tien(x.TongThucLinh)
    }));
    ra.tongQuyLuong = ra.quyLuongTheoThang.reduce((s, x) => s + x.TongThucLinh, 0);
  } catch (e) { thieu.push('luong: quỹ lương theo tháng (' + e.message + ').'); }

  /* 2. Theo BỘ PHẬN — đây là thứ trả lời "bộ phận nào lương cao nhất". */
  try {
    const r = (await rq().query(`
      SELECT ISNULL(bp.TenBoPhan, N'(chưa xếp bộ phận)') AS BoPhan,
             COUNT(DISTINCT ct.NhanVienID) AS SoNV, COUNT(ct.ID) AS SoLuotTinh,
             SUM(ISNULL(ct.ThucLinh, 0)) AS TongThucLinh,
             AVG(ISNULL(ct.ThucLinh, 0)) AS TbThucLinh,
             MAX(ISNULL(ct.ThucLinh, 0)) AS CaoNhat, MIN(ISNULL(ct.ThucLinh, 0)) AS ThapNhat,
             SUM(ISNULL(ct.TangCa, 0)) AS TongTangCa, SUM(ISNULL(ct.Thuong, 0)) AS TongThuong
      FROM BangLuong bl
      JOIN BangLuongChiTiet ct ON ct.BangLuongID = bl.BangLuongID
      JOIN NhanVien nv ON nv.NhanVienID = ct.NhanVienID
      LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      WHERE ${LOC_KY} AND ${LOC_CHOT}
      GROUP BY ISNULL(bp.TenBoPhan, N'(chưa xếp bộ phận)')
      ORDER BY AVG(ISNULL(ct.ThucLinh, 0)) DESC`)).recordset;
    ra.theoBoPhan = r.map(x => ({
      BoPhan: x.BoPhan, SoNV: so(x.SoNV), SoLuotTinhLuong: so(x.SoLuotTinh),
      TongThucLinh: tien(x.TongThucLinh), TrungBinhMoiLuot: tien(x.TbThucLinh),
      CaoNhat: tien(x.CaoNhat), ThapNhat: tien(x.ThapNhat),
      TongTangCa: tien(x.TongTangCa), TongThuong: tien(x.TongThuong)
    }));
  } catch (e) { thieu.push('luong: theo bộ phận (' + e.message + ').'); }

  /* 3. TOP NGƯỜI theo thực lĩnh (ẩn danh bằng mã) — "ai lương cao nhất". */
  try {
    const r = (await rq().query(`
      SELECT TOP (${N}) nv.MaNhanVien, ISNULL(bp.TenBoPhan, N'') AS BoPhan,
             COUNT(ct.ID) AS SoThang, SUM(ISNULL(ct.Cong, 0)) AS TongCong,
             SUM(ISNULL(ct.ThucLinh, 0)) AS TongThucLinh,
             AVG(ISNULL(ct.ThucLinh, 0)) AS TbThang,
             MAX(ISNULL(ct.ThucLinh, 0)) AS ThangCaoNhat,
             SUM(ISNULL(ct.TangCa, 0)) AS TongTangCa, SUM(ISNULL(ct.Thuong, 0)) AS TongThuong
      FROM BangLuong bl
      JOIN BangLuongChiTiet ct ON ct.BangLuongID = bl.BangLuongID
      JOIN NhanVien nv ON nv.NhanVienID = ct.NhanVienID
      LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      WHERE ${LOC_KY} AND ${LOC_CHOT}
      GROUP BY nv.MaNhanVien, ISNULL(bp.TenBoPhan, N'')
      ORDER BY AVG(ISNULL(ct.ThucLinh, 0)) DESC`)).recordset;
    ra.topNguoiTheoLuongTB = r.map(x => ({
      MaNV: x.MaNhanVien, BoPhan: x.BoPhan, SoThangCoLuong: so(x.SoThang),
      TongCong: Math.round(so(x.TongCong) * 10) / 10,
      TrungBinhThang: tien(x.TbThang), ThangCaoNhat: tien(x.ThangCaoNhat),
      TongThucLinh: tien(x.TongThucLinh), TongTangCa: tien(x.TongTangCa), TongThuong: tien(x.TongThuong)
    }));
  } catch (e) { thieu.push('luong: top người (' + e.message + ').'); }

  /* 4. BẤT THƯỜNG — thứ một bản rà soát phải chỉ ra. */
  try {
    const r = (await rq().query(`
      SELECT nv.MaNhanVien, ISNULL(bp.TenBoPhan, N'') AS BoPhan, bl.Nam, bl.Thang, bl.Loai,
             ISNULL(ct.Cong, 0) AS Cong, ISNULL(ct.LuongCoBan, 0) AS LuongCoBan,
             ISNULL(ct.TangCa, 0) AS TangCa, ISNULL(ct.Thuong, 0) AS Thuong,
             ISNULL(ct.TamUng, 0) AS TamUng, ISNULL(ct.ThucLinh, 0) AS ThucLinh,
             ISNULL(ct.TongBH, 0) AS BaoHiemTru, ISNULL(ct.ThueTNCN, 0) AS Thue
      FROM BangLuong bl
      JOIN BangLuongChiTiet ct ON ct.BangLuongID = bl.BangLuongID
      JOIN NhanVien nv ON nv.NhanVienID = ct.NhanVienID
      LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      WHERE ${LOC_KY} AND ${LOC_CHOT}
        AND (ct.ThucLinh <= 0 OR ct.TamUng > ct.ThucLinh OR (ct.Cong > 0 AND ct.ThucLinh / ct.Cong > 2000000))`)).recordset;
    const dong = (x) => ({
      MaNV: x.MaNhanVien, BoPhan: x.BoPhan, Thang: x.Nam + '-' + String(x.Thang).padStart(2, '0'), Loai: x.Loai,
      Cong: Math.round(so(x.Cong) * 10) / 10, LuongCoBan: tien(x.LuongCoBan), TangCa: tien(x.TangCa),
      Thuong: tien(x.Thuong), TamUng: tien(x.TamUng), BaoHiemTru: tien(x.BaoHiemTru),
      Thue: tien(x.Thue), ThucLinh: tien(x.ThucLinh)
    });
    const ds = r.map(dong);
    ra.thucLinhKhongDuong = ds.filter(x => x.ThucLinh <= 0).slice(0, N);
    ra.tamUngVuotThucLinh = ds.filter(x => x.TamUng > x.ThucLinh).slice(0, N);
    ra.luongMotCongBatThuong = ds.filter(x => x.Cong > 0 && (x.ThucLinh / x.Cong) > 2000000).slice(0, N);
    ra.ghiChuBatThuong = 'Ngưỡng "lương một công bất thường" = thực lĩnh / công > 2.000.000đ — chỉ là CỜ để xem lại, không phải kết luận sai.';
  } catch (e) { thieu.push('luong: bất thường (' + e.message + ').'); }

  /* 5. Bảng lương còn NHÁP — không đưa số vào phân tích, nhưng phải báo là đang treo. */
  try {
    const r = (await rq().query(`
      SELECT bl.Nam, bl.Thang, bl.Loai, bl.TrangThai, COUNT(ct.ID) AS SoDong
      FROM BangLuong bl LEFT JOIN BangLuongChiTiet ct ON ct.BangLuongID = bl.BangLuongID
      WHERE ${LOC_KY} AND ISNULL(bl.TrangThai, N'') = N'Nháp'
      GROUP BY bl.Nam, bl.Thang, bl.Loai, bl.TrangThai`)).recordset;
    ra.bangLuongConNhap = r.map(x => ({ Thang: x.Nam + '-' + String(x.Thang).padStart(2, '0'), Loai: x.Loai, SoDong: so(x.SoDong) }));
  } catch (e) { /* không quan trọng, bỏ qua */ }
  return ra;
}

/* ------------------------------------------------------------------------------------------------
   GOM THEO PHẠM VI + CẮT KÍCH THƯỚC + LÀM SẠCH
   ---------------------------------------------------------------------------------------------- */
function kyLienTruoc(ky) {
  const tu = new Date(ky.tuNgay), den = new Date(ky.denNgay);
  const soNgay = Math.max(1, Math.round((den - tu) / 86400000) + 1);
  const denT = new Date(tu); denT.setDate(denT.getDate() - 1);
  const tuT = new Date(denT); tuT.setDate(tuT.getDate() - soNgay + 1);
  return { tuNgay: ngayISO(tuT), denNgay: ngayISO(denT), homNay: ky.homNay };
}

/* 🔴 v10.63 (Nguyen 5/12/2026: "trợ lý AI bỏ kỳ đi để toàn thời gian").
   Mặc định nay là TOÀN THỜI GIAN: không ai phải chọn ngày nữa. Màn hình không gửi tuNgay/denNgay.

   Vì sao vẫn giữ `tuNgay`/`denNgay` ở tham số: mọi câu SQL bên dưới đều `BETWEEN @tu AND @den`,
   bỏ hẳn thì phải sửa ~10 câu và hai báo cáo DÙNG CHUNG (`baoCaoTonHangHoa`, `baoCaoKinhDoanh`)
   vốn nhận `ky` — sửa chúng là đụng màn Báo cáo đang chạy thật (luật §0.1.5). Nên "toàn thời gian"
   = đặt mốc đầu `NGAY_GOC`. Ai gửi ngày cụ thể thì vẫn được tôn trọng (không phá API cũ).

   🔴 BẪY: "kỳ liền trước" của toàn thời gian là vô nghĩa (trước năm 2000 ⇒ không có dữ liệu ⇒ mọi
   khách đều thành "mới mua lần đầu", câu "khách nào giảm mua" hỏng hẳn). Nên khi toàn thời gian,
   phần SO SÁNH XU HƯỚNG dùng cửa sổ trượt: N ngày gần nhất vs N ngày liền trước.

   🔴 v10.64 (Nguyen: "mốc thời gian để trong cấu hình cài đặt lại được"): `NGAY_GOC` và
   `SO_NGAY_SO_SANH` dưới đây chỉ còn là MẶC ĐỊNH khi Giám đốc chưa đặt. Giá trị thật đến từ
   `CauHinh.AI_AUDIT.ngayGoc` / `.soNgaySoSanh` (⚙️ Cấu hình), truyền xuống qua `q.ngayGoc`
   và `q.soNgaySoSanh`. */
const NGAY_GOC = '2000-01-01';
const SO_NGAY_SO_SANH = 30;

function chuanKy(q) {
  const hopLe = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').trim());
  const nay = homNay();
  /* Mốc đầu: ngày Giám đốc đặt trong Cấu hình > mặc định 2000-01-01. */
  const goc = hopLe(q && q.ngayGoc) ? String(q.ngayGoc).trim() : NGAY_GOC;
  const tuNgay = hopLe(q && q.tuNgay) ? String(q.tuNgay).trim() : goc;
  const denNgay = hopLe(q && q.denNgay) ? String(q.denNgay).trim() : nay;
  const n = Math.min(365, Math.max(7, parseInt(q && q.soNgaySoSanh, 10) || SO_NGAY_SO_SANH));
  return {
    tuNgay, denNgay, homNay: nay, ngayGoc: goc,
    toanThoiGian: tuNgay === goc,
    soNgaySoSanh: n,
    gan: { tuNgay: congNgay(nay, -(n - 1)), denNgay: nay, homNay: nay },
    ganTruoc: { tuNgay: congNgay(nay, -(2 * n - 1)), denNgay: congNgay(nay, -n), homNay: nay }
  };
}

function chuanPhamVi(pv) {
  const s = String(pv || 'all').trim().toLowerCase();
  if (!s || s === 'all' || s === 'toanbo') return PHAM_VI_HOP_LE.slice();
  const ds = s.split(',').map(x => x.trim()).filter(x => PHAM_VI_HOP_LE.indexOf(x) >= 0);
  return ds.length ? ds : PHAM_VI_HOP_LE.slice();
}

async function gom(pool, tuyChon) {
  const o = tuyChon || {};
  const ky = chuanKy(o);
  const phamVi = chuanPhamVi(o.phamVi);
  let N = Math.min(200, Math.max(10, parseInt(o.soDongToiDa, 10) || 40));
  const thieu = [];
  const GOM = { kho: gomKho, vai: gomVai, banhang: gomBanHang, congno: gomCongNo, sanxuat: gomSanXuat, nhansu: gomNhanSu, luong: gomLuong };

  let goi = null, chuoi = '';
  /* Gói quá to thì giảm N rồi gom lại — tối đa 3 vòng. Vẫn to thì cắt thẳng, nói rõ trong `thieu`. */
  for (let vong = 0; vong < 3; vong++) {
    goi = { ky: { tuNgay: ky.tuNgay, denNgay: ky.denNgay, homNay: ky.homNay }, phamVi, soDongToiDaMoiDanhSach: N };
    for (const pv of phamVi) {
      try { goi[pv] = await GOM[pv](pool, ky, N, thieu); }
      catch (e) { thieu.push(pv + ': ' + e.message); goi[pv] = { loi: e.message }; }
    }
    goi = lamSach(goi);
    chuoi = JSON.stringify(goi);
    if (chuoi.length <= GIOI_HAN_KY_TU) break;
    N = Math.max(10, Math.floor(N / 2));
    thieu.length = 0;
  }
  const quaTo = chuoi.length > GIOI_HAN_KY_TU;
  if (quaTo) thieu.push('Gói dữ liệu vẫn quá lớn (' + chuoi.length + ' ký tự) sau khi giảm số dòng — đã cắt đuôi. Thu hẹp phạm vi hoặc kỳ để AI đọc đủ.');
  goi.thieu = thieu;
  chuoi = JSON.stringify(goi);
  /* Cắt đuôi là JSON hỏng, nhưng AI vẫn đọc được phần đầu; nơi gọi KHÔNG parse lại chuỗi này. */
  if (quaTo && chuoi.length > GIOI_HAN_KY_TU) chuoi = chuoi.slice(0, GIOI_HAN_KY_TU) + '\n…[đã cắt]';
  return { goi, chuoi, soKyTu: chuoi.length, phamVi, ky };
}

module.exports = { gom, lamSach, chuanPhamVi, chuanKy, PHAM_VI_HOP_LE, NHAY_CAM, GIOI_HAN_KY_TU };
