/* ================================================================================================
   QUAN LY CONG NO  (v6.23) — Phieu thu / Phieu chi / Cong no khach hang / Cong no nha cung cap
   ------------------------------------------------------------------------------------------------
   NGUYEN TAC: KHONG bat nhap lai nhung gi he thong da co.
     * Cong no KHACH HANG:  phai thu = SUM(PhieuBanHang.TongThanhToan cua khach, tru phieu 'Da huy')
                                     + SUM(CongNoDieuChinh khach)
                            da thu   = SUM(PhieuThu cua khach)
                            con no   = phai thu - da thu
       Nhom theo TEN KHACH (chuoi) vi ca he thong dung ten khach go tu do (DonKhachDatHang.TenKhach).
     * Cong no NHA CUNG CAP: phai tra = tien nhap VAI  (VaiCay.KGNhap x VaiCay.DonGiaNhap, theo
                                        PhieuNhapVai.NCC_ID)
                                      + tien nhap PHU KIEN (PhieuPhuKienChiTiet.SoLuong x DonGia,
                                        phieu LoaiPhieu = N'Nhập', theo PhieuPhuKien.NCC_ID)
                                      + SUM(CongNoDieuChinh NCC)   <- gia cong / in theu / no dau ky
                            da tra   = SUM(PhieuChi cua NCC)
       (Theo dung yeu cau: TU DONG chi tu vai + phu kien; gia cong/in theu nhap tay qua Dieu chinh.)
   Cot DonGia cua phu kien do migration_v54 them, DonGiaNhap cua cay vai co tu schema v4.0 -> deu do
   bang COL_LENGTH truoc khi dung de man hinh khong chet neu CSDL chua day du.
   ================================================================================================ */
const express = require('express');
const ExcelJS = require('exceljs');
const { sql, getPool } = require('../db');
/* v11.58 (Nguyen 25/12: "thêm phân hệ Sổ Quỹ chuyển chức năng phiếu thu, phiếu chi, sổ quỹ, khoản vay ngân hàng trong quản lý công nợ sang"):
   các route phieuthu / chuyenquy / phieuchi / nhanvien / soquy gate bằng quyền SOQUY (migration_v942 thêm module + sao chép quyền từ CONGNO,
   đổi 4 dòng ChucNang). Mount vẫn /api/congno (không đổi URL — màn hình, Dashboard, Zalo đang gọi). /export, /chungtu, /so-ke-toan phục vụ
   cả hai phân hệ ⇒ requirePermissionAny(['CONGNO', 'SOQUY']). */
const { requireAuth, requirePermission, requirePermissionAny, requireChucNang } = require('../middleware/auth');
/* v7.53: MOT ban cong thuc luong gia cong / in theu — dung CHUNG voi routes/payroll.js. So cong no
   nha gia cong phai ra DUNG con so cua bang luong; doc ghi chu dau file util truoc khi sua. */
const { loadGiaCong, loadInThe } = require('../utils/luongGiaCongInThe');
/* v7.61: MOT ban cong thuc "tien cua mot cay vai" — dung CHUNG voi routes/khovai.js (tong tien tren
   phieu nhap kho vai). Phieu va so cong no phai ra cung mot con so. */
const { bieuThucTienCay, bieuThucSoLuongTinhTien, bieuThucDonViSQL,
        bieuThucTienTraVai } = require('../utils/tienVaiNhap');   // v8.91: don gia tra NCC
/* v8.77: phan DOC chi tiet chung tu nam o utils/chungTu.js de Bao cao kinh doanh dung chung.
   Hang CT_LOAI trong file do la noi DUY NHAT khai danh sach loai chung tu doc duoc. */
const { docChungTu } = require('../utils/chungTu');
/* v11.08: luật đọc của tiền vay — giải ngân vay là 'Chuyển thẳng' CHỈ CÓ VẾ CHI (vế đối ứng là dư nợ
   ở bảng KhoanVay, không phải phiếu thu). Xem đầu file utils/khoanVay.js. */
const tienVay = require('../utils/khoanVay');

const router = express.Router();
['get', 'post', 'put', 'delete'].forEach(method => {
  const goc = router[method].bind(router);
  router[method] = (path, ...handlers) => goc(path, ...handlers.map(h => (
    h.length >= 4 ? h : (req, res, next) => Promise.resolve(h(req, res, next)).catch(next)
  )));
});

function so(v) { const n = Number(v); return isFinite(n) ? n : 0; }
// v7.53: lam tron 2 so le — dung dung quy tac `Math.round(x*100)/100` da dung khap file nay.
function lam2(v) { return Math.round(so(v) * 100) / 100; }
/* Chuan hoa 1 phieu THU: neu gan vao phieu ban hang thi BAT BUOC la khoan thu cua KHACH do va lay
   DUNG TenKhach cua phieu (cong no khach nhom theo TEN, go lech dau/khoang trang la mat tien).

   🔴 v8.78 — DOC KY TRUOC KHI SUA DONG `loai:` BEN DUOI
   Ban cu viet: `loai: b.loaiDoiTuong === 'Khac' ? 'Khac' : 'KhachHang'` — tuc la WHITELIST NGUOC:
   MOI gia tri khac 'Khac' deu bi ep thanh 'KhachHang'. Khi them loai NhaCungCap, neu de nguyen dong
   do thi phieu thu cua NCC se duoc LUU XUONG LA 'KhachHang' mang ten NCC, roi congNoKhachHang()
   (gom "Da thu" theo TEN voi dieu kien LoaiDoiTuong = N'KhachHang') cong thang so tien do vao cong
   no cua mot "khach hang" trung ten NCC. Khong bao loi, khong ai thay.
   Nang hon voi DOI TAC 2 CHIEU (v7.81, NhaCungCap.KhachHangID): tien se TRU no phai thu cua chinh
   doi tac do thay vi tac dong len no phai tra => lech GAP DOI.
   Nay dung whitelist XUOI nhu chuanHoaPhieuChi(): chi nhan dung 3 gia tri, la thi ve mac dinh. */
/* v11.19: 'VayNganHang' = THU TỪ VAY (giải ngân). Không vào công nợ khách (mọi câu công nợ khách
   lọc dương LoaiDoiTuong = N'KhachHang'), không vào công nợ NCC. Tiền về quỹ theo HinhThuc như
   phiếu thu thường; HinhThuc 'Chuyển thẳng' + NCC ⇒ cặp thu–chi, tiền không qua quỹ. */
const LOAI_DOI_TUONG_THU = ['KhachHang', 'NhaCungCap', 'Khac', 'VayNganHang'];
async function chuanHoaPhieuThu(pool, b) {
  const out = {
    loai: LOAI_DOI_TUONG_THU.includes(b.loaiDoiTuong) ? b.loaiDoiTuong : 'KhachHang',
    khachHangId: b.khachHangId || null,
    nccId: b.nccId || null,
    ten: (b.tenDoiTuong || '').trim() || null,
    phieuBHID: b.phieuBHID || null
  };
  if (out.phieuBHID) {
    const p = (await pool.request().input('id', sql.Int, out.phieuBHID)
      .query('SELECT TenKhach, KhachHangID, TrangThai FROM PhieuBanHang WHERE PhieuBHID=@id')).recordset[0];
    if (!p) return { loi: 'Phiếu bán hàng được gán không còn tồn tại.' };
    if (p.TrangThai === 'Đã hủy') return { loi: 'Phiếu bán hàng này ĐÃ HỦY — không gán phiếu thu vào được.' };
    out.loai = 'KhachHang';
    out.ten = String(p.TenKhach || '').trim();
    if (!out.khachHangId && p.KhachHangID) out.khachHangId = p.KhachHangID;
  }
  if (out.loai === 'KhachHang' && !out.ten) {
    return { loi: 'Thu của khách hàng thì phải có TÊN KHÁCH (công nợ nhóm theo tên khách).' };
  }
  /* v8.78: thu cua NCC thi BAT BUOC chon NCC tu danh muc — cong no NCC nhom theo NCC_ID (khong theo
     ten nhu ben khach), thieu id la khoan tien do khong vao so cua ai ca. */
  if (out.loai === 'NhaCungCap') {
    if (!out.nccId) return { loi: 'Thu của nhà cung cấp thì phải CHỌN nhà cung cấp từ danh mục.' };
    const n = (await pool.request().input('id', sql.Int, out.nccId)
      .query('SELECT TenNCC FROM NhaCungCap WHERE NCC_ID=@id')).recordset[0];
    if (!n) return { loi: 'Nhà cung cấp được chọn không còn tồn tại.' };
    if (!out.ten) out.ten = String(n.TenNCC || '').trim();
  }
  /* NULL hoa CHEO — y het chuanHoaPhieuChi(). Form an o chon van gui id cu: khong NULL hoa thi mot
     phieu thu cua khach van mang NCC_ID -> rot vao cong no NCC, va nguoc lai. */
  if (out.loai !== 'KhachHang') out.khachHangId = null;
  if (out.loai !== 'NhaCungCap') out.nccId = null;
  return out;
}
/* Chuan hoa 1 phieu CHI: chi giu NCC_ID khi that su chi cho NHA CUNG CAP, giu NhaGiaCongID khi chi cho
   nha gia cong. Neu khong NULL hoa, form an o chon van gui id cu -> tien tra nha gia cong lai tru vao
   cong no NCC. */
function chuanLoaiPhieu(v) {
  const s = String(v || '').trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  if (s === 'thu') return 'Thu';
  if (s === 'chi') return 'Chi';
  return 'Cả hai';
}
/* Tai khoan chon tren phieu phai DUNG loai phieu (thu / chi) - chan ca o backend, khong chi an tren form. */
async function kiemTaiKhoanTheoPhieu(pool, taiKhoanId, loaiPhieu) {
  if (!taiKhoanId) return null;
  if (!await coCotLoaiPhieu(pool)) return null;
  const r = (await pool.request().input('id', sql.Int, taiKhoanId).query(`
    SELECT tk.MaTK, tk.TenTK, ISNULL(l.LoaiPhieu, N'Cả hai') AS LoaiPhieu
    FROM DanhMucTaiKhoan tk LEFT JOIN DanhMucLoaiTaiKhoan l ON l.LoaiTKID = tk.LoaiTKID
    WHERE tk.TaiKhoanID = @id`)).recordset[0];
  if (!r) return 'Tài khoản không tồn tại.';
  /* v6.53: chi CHAN khi khai RO RANG la 'Thu' hoac 'Chi'. Moi gia tri khac ('Cả hai', 'Cả 2', rong,
     NULL du lieu cu...) deu coi la dung cho ca hai — khop voi tkTheoPhieu() ben frontend. */
  const lp = String(r.LoaiPhieu || '').trim();
  if ((lp === 'Thu' || lp === 'Chi') && lp !== loaiPhieu) {
    return `Tài khoản "${r.MaTK} - ${r.TenTK}" thuộc loại dùng cho PHIẾU ${lp.toUpperCase()}, không dùng cho phiếu ${loaiPhieu.toLowerCase()} được.`;
  }
  return null;
}
/* v9.32: thêm nhánh NHÂN VIÊN. Mỗi loại đối tượng chỉ giữ ĐÚNG id của mình, các id khác NULL hóa —
   nếu không, đổi "chi cho NCC" sang "chi cho nhân viên" mà id NCC còn sót là tiền trừ nhầm công nợ.
   LoaiChiNV: chỉ 'TamUng' mới trừ lương (xem utils/tamUngNhanVien.js). Giá trị lạ ⇒ 'Khac' — fail-safe
   về phía KHÔNG trừ lương, vì trừ nhầm lương là lấy mất tiền của người ta. */
const LOAI_CHI_NV = ['TamUng', 'HoanUng', 'CongTacPhi', 'ThuongTienMat', 'Khac'];
function chuanHoaPhieuChi(b) {
  const loai = ['NhaCungCap', 'NhaGiaCong', 'NhanVien', 'Khac'].includes(b.loaiDoiTuong) ? b.loaiDoiTuong : 'NhaCungCap';
  const laNV = loai === 'NhanVien';
  const nhanVienId = laNV ? (parseInt(b.nhanVienId, 10) || null) : null;
  const loaiChiNV = laNV ? (LOAI_CHI_NV.includes(b.loaiChiNV) ? b.loaiChiNV : 'Khac') : null;
  /* Tháng trừ lương: chỉ có nghĩa với tạm ứng. Không khai thì để NULL — utils/tamUngNhanVien.js lùi
     về tháng của NgayChi, nên phiếu vẫn vào đúng kỳ chứ không rơi mất. */
  const laTamUng = loaiChiNV === 'TamUng';
  const nam = laTamUng ? (parseInt(b.truLuongNam, 10) || null) : null;
  const thang = laTamUng ? (parseInt(b.truLuongThang, 10) || null) : null;
  return {
    loai,
    nccId: loai === 'NhaCungCap' ? (b.nccId || null) : null,
    nhaGiaCongId: loai === 'NhaGiaCong' ? (b.nhaGiaCongId || null) : null,
    nhanVienId, loaiChiNV,
    truLuongNam: (nam && nam >= 2000 && nam <= 2100) ? nam : null,
    truLuongThang: (thang && thang >= 1 && thang <= 12) ? thang : null
  };
}
/* Máy chưa chạy migration_v886 vẫn phải lập phiếu chi bình thường — chỉ là chưa gắn được nhân viên. */
const { coCotTamUng } = require('../utils/tamUngNhanVien');
/* === v9.53 PHIEU CHI TAM UNG DANH DAU BANG LUONG — BAT DAU === */
/* v9.53: phiếu chi TẠM ỨNG là đầu vào của bảng lương công nhật (v9.32) ⇒ lập/sửa/xóa phiếu thì tháng trừ
   lương cần tính lại — bảng tự tính khi mở tab Lương công nhật, kế toán không phải nhắc nhân sự bấm.
   🔴 Ba route phiếu chi không có try/catch riêng (lỗi ném ra đi vào next(err) ⇒ người dùng thấy "lỗi" dù
   phiếu ĐÃ ghi). Nên danhDau* không bao giờ ném; hàm đọc dưới cũng nuốt lỗi (đọc hỏng = không đánh
   dấu tháng cũ, phiếu vẫn ghi/xóa bình thường). */
const bangLuongTuDong = require('../utils/bangLuongTuDong');
/* Đọc phần tạm ứng của một phiếu TRƯỚC khi sửa/xóa (tháng trừ lương CŨ cũng phải tính lại). Ngày lấy
   CHUỖI yyyy-mm-dd — không qua Date của driver (useUTC). Trả null khi không có cột v886 / không tìm thấy / lỗi. */
async function docPhieuChiTamUng(pool, phieuChiId) {
  try {
    if (!(await coCotTamUng(pool))) return null;
    const r = (await pool.request().input('id', sql.Int, phieuChiId).query(`
      SELECT SoPhieu, LoaiDoiTuong, NhanVienID, LoaiChiNV, TruLuongNam, TruLuongThang, CONVERT(varchar(10), NgayChi, 23) AS NgayChi
      FROM PhieuChi WHERE PhieuChiID=@id`)).recordset[0];
    return r || null;
  } catch (e) { console.warn('[congno docPhieuChiTamUng] ' + e.message); return null; }
}
const laPhieuTamUng = (p) => !!p && String(p.LoaiDoiTuong || '') === 'NhanVien' && p.NhanVienID != null && String(p.LoaiChiNV || '') === 'TamUng';
/* Đánh dấu tháng trừ lương của một phiếu (cùng luật ISNULL(TruLuongThang, MONTH(NgayChi)) với utils/tamUngNhanVien.js). */
function danhDauThangTamUng(pool, p, lyDo) {
  const t = bangLuongTuDong.thangTruLuong(p.TruLuongNam, p.TruLuongThang, p.NgayChi);
  return bangLuongTuDong.danhDau(pool, t.nam, t.thang, lyDo);
}
/* === v9.53 PHIEU CHI TAM UNG DANH DAU BANG LUONG — KET THUC === */
/* v6.24: hinh thuc thanh toan + tai khoan ngan hang.
   - "Chuyển khoản" thi BAT BUOC chon so tai khoan (de so quy ngan hang biet tien vao/ra TK nao).
   - "Tiền mặt" thi NULL hoa TaiKhoanNHID (form an o chon van co the gui id cu). */
const HT_CHUYEN_THANG = 'Chuyển thẳng';
/* ================================================================================================
   v10.13 — MỘT PHIẾU THUỘC QUỸ NÀO: hai hàm THUẦN, để sổ quỹ / sổ chi tiết / báo cáo tài chính
   không ai chép tay điều kiện nữa (bài học "một công thức, nhiều màn chép tay": phải-thu-khách sai
   640 triệu ở v9.86, và chính lỗi 'Chuyển thẳng' vào quỹ tiền mặt này — baocao.js vá từ v7.94 mà
   congno.js thì không).
     · 'Chuyển khoản'  → quỹ ngân hàng (theo TaiKhoanNHID)
     · 'Chuyển thẳng'  → KHÔNG vào quỹ nào (khách trả thẳng cho NCC / trả hộ chi phí)
     · còn lại         → quỹ tiền mặt (két)
   ================================================================================================ */
const laChuyenThang = (h) => String(h || '').trim() === HT_CHUYEN_THANG;
const laQuyTienMat = (h) => {
  const s = String(h || '').trim();
  return s !== 'Chuyển khoản' && s !== HT_CHUYEN_THANG;
};
// v6.59: client CO gui truong nay khong? Gui roi thi ghi de (ke ca ghi ve rong); khong gui thi giu cu.
const coGui = (b, k) => Object.prototype.hasOwnProperty.call(b || {}, k) && (b || {})[k] !== undefined;
/* v6.54: do 1 lan roi nho — ban CSDL chua chay migration_v675 van chay binh thuong, chi la khong
   dung duoc "chuyen thang" (giong cach coCotLoaiPhieu/coBangTKNH da lam). */
let __coCotCT = null;
async function coCotChuyenThang(pool) {
  if (__coCotCT === null) {
    try {
      const r = (await pool.request().query(
        `SELECT COL_LENGTH('PhieuThu','PhieuChiKemID') AS t, COL_LENGTH('PhieuChi','PhieuThuKemID') AS c`)).recordset[0] || {};
      __coCotCT = r.t != null && r.c != null;
    } catch (e) { __coCotCT = false; }
  }
  return __coCotCT;
}
// Tra ve PhieuChiKemID cua 1 phieu thu (null neu khong phai cap chuyen thang / chua co cot).
async function phieuChiKem(pool, phieuThuId) {
  if (!await coCotChuyenThang(pool)) return null;
  const r = (await pool.request().input('id', sql.Int, phieuThuId)
    .query('SELECT PhieuChiKemID FROM PhieuThu WHERE PhieuThuID=@id')).recordset[0];
  return r ? r.PhieuChiKemID : null;
}
/* ================================================================================================
   v7.95 — CHUYEN QUY NOI BO (migration_v698).
   Do 1 lan roi nho, giong coCotChuyenThang: ban CSDL chua chay migration van chay binh thuong, chi
   la khong dung duoc chuyen quy.
   ================================================================================================ */
let __coCotCQ = null;
async function coCotChuyenQuy(pool) {
  if (__coCotCQ === null) {
    try {
      const r = (await pool.request().query(
        `SELECT COL_LENGTH('PhieuThu','LaChuyenQuy') AS t, COL_LENGTH('PhieuChi','LaChuyenQuy') AS c`)).recordset[0] || {};
      __coCotCQ = r.t != null && r.c != null;
    } catch (e) { __coCotCQ = false; }
  }
  return __coCotCQ;
}
/* Cap phieu nay la CHUYEN QUY hay CHUYEN THANG? Ca hai deu di thanh cap qua PhieuChiKemID/
   PhieuThuKemID nen cac thong bao "khong sua/xoa le duoc" phai goi dung ten, khong thi nguoi dung
   di tim phieu "chuyen thang" khong he ton tai. */
async function laCapChuyenQuy(pool, phieuThuId) {
  if (!await coCotChuyenQuy(pool)) return false;
  const r = (await pool.request().input('id', sql.Int, phieuThuId)
    .query('SELECT LaChuyenQuy FROM PhieuThu WHERE PhieuThuID=@id')).recordset[0];
  return !!(r && r.LaChuyenQuy);
}
async function chuanHoaHinhThuc(pool, b) {
  const goc = String(b.hinhThuc || '').trim();
  /* v6.54: 'Chuyển thẳng' = tiền KHÔNG qua quỹ mình (khách trả thẳng cho NCC / trả hộ chi phí).
     Không cần số tài khoản ngân hàng vì mình không nhận tiền vào tài khoản nào cả. */
  if (goc === HT_CHUYEN_THANG) return { hinhThuc: HT_CHUYEN_THANG, tknh: null };
  const hinhThuc = goc === 'Chuyển khoản' ? 'Chuyển khoản' : 'Tiền mặt';
  if (hinhThuc !== 'Chuyển khoản') return { hinhThuc, tknh: null };
  if (!await coBangTKNH(pool)) return { hinhThuc, tknh: null };   // chua chay migration_v669
  const tknh = b.taiKhoanNHID ? Number(b.taiKhoanNHID) : null;
  if (!tknh) return { hinhThuc, tknh: null, loiNH: 'Chọn CHUYỂN KHOẢN thì phải chọn số tài khoản ngân hàng (Danh mục → Tài khoản ngân hàng).' };
  return { hinhThuc, tknh };
}
/* v6.25: cot LoaiPhieu cua LOAI tai khoan (Thu / Chi / Cả hai) - do 1 lan roi nho, de ban CSDL chua
   chay migration_v670 van chay binh thuong (khi do coi nhu moi loai dung cho ca 2 phieu). */
let __coCotLoaiPhieu = null;
async function coCotLoaiPhieu(pool) {
  if (__coCotLoaiPhieu === null) {
    try {
      const r = (await pool.request().query(`SELECT COL_LENGTH('DanhMucLoaiTaiKhoan','LoaiPhieu') AS c`)).recordset[0] || {};
      __coCotLoaiPhieu = r.c != null;
    } catch (e) { __coCotLoaiPhieu = false; }
  }
  return __coCotLoaiPhieu;
}
/* ================================================================================================
   v7.33 — DO COT THAT CUA BANG TRUOC KHI SELECT.
   Hai lan lien tiep xuat Excel loi ("Invalid object name 'TaiKhoan'", "Invalid column name
   'LoaiPhieu'") deu vi mot ly do: DOAN ten bang/cot roi viet thang vao SQL. Rieng lan sau con te hon
   — co `coCotLoaiPhieu()` nhung ham do do cot `LoaiPhieu` cua bang DanhMucLoaiTaiKhoan, khong phai
   cua PhieuThu/PhieuChi, nen no tra `true` va SQL van no.
   Nay: doc TAP COT THAT tu sys.columns, roi CHI select cot co that; cot thieu tra NULL. Sai ten cot
   khong con lam vo ca file xuat — chi la mot o trong.
   ================================================================================================ */
const __capCot = new Map();
async function tapCot(pool, bang) {
  if (__capCot.has(bang)) return __capCot.get(bang);
  let set = new Set();
  try {
    const r = (await pool.request().input('b', sql.NVarChar, bang)
      .query('SELECT c.name AS n FROM sys.columns c WHERE c.object_id = OBJECT_ID(@b)')).recordset;
    set = new Set(r.map(x => x.n));
  } catch (e) {
    console.warn('[congno tapCot] khong doc duoc cot cua bang %s: %s', bang, e.message);
  }
  __capCot.set(bang, set);
  return set;
}
/* Tra ve manh SQL an toan: co cot thi `alias.Ten`, khong co thi NULL (van dung ten cot lam alias
   de tang code phia sau khong phai biet la thieu hay du). */
function cotAT(set, alias, ten, kieu) {
  return set.has(ten) ? `${alias}.${ten}` : `CAST(NULL AS ${kieu || 'NVARCHAR(50)'}) AS ${ten}`;
}

async function coCot(pool, bang, cot) {
  const r = (await pool.request().query(`SELECT COL_LENGTH('${bang}','${cot}') AS c`)).recordset[0] || {};
  return r.c != null;
}
/* So phieu PT/PC<yy><4 so> — chay suot ca nam (cung quy tac ma lenh SX v6.22 + phieu ban hang). */
async function sinhSoPhieu(pool, bang, cot, tienTo) {
  const yy = String(new Date().getFullYear()).slice(-2);
  const prefix = tienTo + yy;
  const rs = await pool.request().input('p', sql.NVarChar, prefix + '%')
    .query(`SELECT ${cot} AS S FROM ${bang} WHERE ${cot} LIKE @p`);
  const re = new RegExp('^' + tienTo + '(\\d{2})(\\d+)$');
  const nums = rs.recordset.map(r => {
    const m = re.exec(String(r.S || '').trim());
    return m && m[1] === yy ? parseInt(m[2], 10) || 0 : 0;
  });
  return prefix + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
}

/* ================================================================================================
   1. DANH MUC LOAI TAI KHOAN  (co "tinh chi phi KD" hay khong)
   ================================================================================================ */
router.get('/loaitaikhoan', requireAuth, requirePermission('DANHMUC', 'view'), async (req, res) => {
  const pool = await getPool();
  const coLP = await coCotLoaiPhieu(pool);
  const rows = (await pool.request().query(
    `SELECT LoaiTKID, TenLoai, TinhChiPhiKD, GhiChu, ${coLP ? 'LoaiPhieu' : "CAST(N'Cả hai' AS NVARCHAR(10)) AS LoaiPhieu"}
     FROM DanhMucLoaiTaiKhoan ORDER BY TenLoai`)).recordset;
  res.json({ success: true, data: rows });
});
router.post('/loaitaikhoan', requireAuth, requirePermission('DANHMUC', 'create'), async (req, res) => {
  const pool = await getPool();
  const { TenLoai, TinhChiPhiKD, GhiChu, LoaiPhieu } = req.body || {};
  if (!String(TenLoai || '').trim()) return res.status(400).json({ success: false, message: 'Chưa nhập tên loại tài khoản.' });
  const coLP = await coCotLoaiPhieu(pool);
  await pool.request().input('t', sql.NVarChar, String(TenLoai).trim())
    .input('c', sql.Bit, so(TinhChiPhiKD) ? 1 : 0).input('g', sql.NVarChar, GhiChu || null)
    .input('lp', sql.NVarChar, chuanLoaiPhieu(LoaiPhieu))
    .query(`INSERT INTO DanhMucLoaiTaiKhoan (TenLoai, TinhChiPhiKD, GhiChu${coLP ? ', LoaiPhieu' : ''})
            VALUES (@t, @c, @g${coLP ? ', @lp' : ''})`);
  res.json({ success: true });
});
router.put('/loaitaikhoan/:id', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res) => {
  const pool = await getPool();
  const { TenLoai, TinhChiPhiKD, GhiChu, LoaiPhieu } = req.body || {};
  const coLP = await coCotLoaiPhieu(pool);
  await pool.request().input('id', sql.Int, req.params.id).input('t', sql.NVarChar, TenLoai)
    .input('c', sql.Bit, so(TinhChiPhiKD) ? 1 : 0).input('g', sql.NVarChar, GhiChu || null)
    .input('lp', sql.NVarChar, chuanLoaiPhieu(LoaiPhieu))
    .query(`UPDATE DanhMucLoaiTaiKhoan SET TenLoai=@t, TinhChiPhiKD=@c, GhiChu=@g${coLP ? ', LoaiPhieu=@lp' : ''} WHERE LoaiTKID=@id`);
  res.json({ success: true });
});
router.delete('/loaitaikhoan/:id', requireAuth, requirePermission('DANHMUC', 'delete'), async (req, res) => {
  const pool = await getPool();
  const dung = (await pool.request().input('id', sql.Int, req.params.id)
    .query('SELECT COUNT(*) AS C FROM DanhMucTaiKhoan WHERE LoaiTKID=@id')).recordset[0].C;
  if (dung > 0) return res.status(400).json({ success: false, message: `Không xóa được: còn ${dung} tài khoản thuộc loại này.` });
  await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM DanhMucLoaiTaiKhoan WHERE LoaiTKID=@id');
  res.json({ success: true });
});

/* ================================================================================================
   2. DANH MUC TAI KHOAN
   ================================================================================================ */
router.get('/taikhoan', requireAuth, requirePermission('DANHMUC', 'view'), async (req, res) => {
  const pool = await getPool();
  const coLP = await coCotLoaiPhieu(pool);
  const rows = (await pool.request().query(`
    SELECT tk.TaiKhoanID, tk.MaTK, tk.TenTK, tk.LoaiTKID, l.TenLoai, l.TinhChiPhiKD, tk.GhiChu,
           ${coLP ? "ISNULL(l.LoaiPhieu, N'Cả hai') AS LoaiPhieu" : "CAST(N'Cả hai' AS NVARCHAR(10)) AS LoaiPhieu"}
    FROM DanhMucTaiKhoan tk LEFT JOIN DanhMucLoaiTaiKhoan l ON l.LoaiTKID = tk.LoaiTKID
    ORDER BY tk.MaTK`)).recordset;
  res.json({ success: true, data: rows });
});
router.post('/taikhoan', requireAuth, requirePermission('DANHMUC', 'create'), async (req, res) => {
  const pool = await getPool();
  const { MaTK, TenTK, LoaiTKID, GhiChu } = req.body || {};
  if (!String(MaTK || '').trim() || !String(TenTK || '').trim()) {
    return res.status(400).json({ success: false, message: 'Cần Mã TK và Tên tài khoản.' });
  }
  await pool.request().input('m', sql.NVarChar, String(MaTK).trim().toUpperCase())
    .input('t', sql.NVarChar, String(TenTK).trim()).input('l', sql.Int, LoaiTKID || null)
    .input('g', sql.NVarChar, GhiChu || null)
    .query('INSERT INTO DanhMucTaiKhoan (MaTK, TenTK, LoaiTKID, GhiChu) VALUES (@m, @t, @l, @g)');
  res.json({ success: true });
});
router.put('/taikhoan/:id', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res) => {
  const pool = await getPool();
  const { MaTK, TenTK, LoaiTKID, GhiChu } = req.body || {};
  await pool.request().input('id', sql.Int, req.params.id)
    .input('m', sql.NVarChar, MaTK ? String(MaTK).trim().toUpperCase() : null)
    .input('t', sql.NVarChar, TenTK).input('l', sql.Int, LoaiTKID || null).input('g', sql.NVarChar, GhiChu || null)
    .query(`UPDATE DanhMucTaiKhoan SET MaTK=ISNULL(@m, MaTK), TenTK=@t, LoaiTKID=@l, GhiChu=@g WHERE TaiKhoanID=@id`);
  res.json({ success: true });
});
router.delete('/taikhoan/:id', requireAuth, requirePermission('DANHMUC', 'delete'), async (req, res) => {
  const pool = await getPool();
  const dungThu = (await pool.request().input('id', sql.Int, req.params.id).query('SELECT COUNT(*) AS C FROM PhieuThu WHERE TaiKhoanID=@id')).recordset[0].C;
  const dungChi = (await pool.request().input('id', sql.Int, req.params.id).query('SELECT COUNT(*) AS C FROM PhieuChi WHERE TaiKhoanID=@id')).recordset[0].C;
  if (dungThu + dungChi > 0) {
    return res.status(400).json({ success: false, message: `Không xóa được: đang dùng ở ${dungThu} phiếu thu và ${dungChi} phiếu chi.` });
  }
  await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM DanhMucTaiKhoan WHERE TaiKhoanID=@id');
  res.json({ success: true });
});

/* ================================================================================================
   2b. DANH MUC TAI KHOAN NGAN HANG (v6.24) — dung khi phieu thu/chi chon hinh thuc "Chuyển khoản"
   ================================================================================================ */
let __coBangTKNH = null;
async function coBangTKNH(pool) {
  if (__coBangTKNH === null) {
    try {
      const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.DanhMucTaiKhoanNganHang') AS o`)).recordset[0] || {};
      __coBangTKNH = r.o != null;
    } catch (e) { __coBangTKNH = false; }
  }
  return __coBangTKNH;
}
router.get('/taikhoannganhang', requireAuth, requirePermission('DANHMUC', 'view'), async (req, res) => {
  const pool = await getPool();
  if (!await coBangTKNH(pool)) return res.json({ success: true, data: [], canhBao: 'Chưa chạy database/migration_v669.sql.' });
  const rows = (await pool.request().query(`
    SELECT TaiKhoanNHID, TenNganHang, SoTaiKhoan, ChuTaiKhoan, ChiNhanh, SoDuDauKy, MacDinh, GhiChu
    FROM DanhMucTaiKhoanNganHang ORDER BY MacDinh DESC, TenNganHang`)).recordset;
  res.json({ success: true, data: rows });
});
router.post('/taikhoannganhang', requireAuth, requirePermission('DANHMUC', 'create'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  if (!String(b.TenNganHang || '').trim() || !String(b.SoTaiKhoan || '').trim()) {
    return res.status(400).json({ success: false, message: 'Cần Tên ngân hàng và Số tài khoản.' });
  }
  await pool.request()
    .input('t', sql.NVarChar, String(b.TenNganHang).trim()).input('s', sql.NVarChar, String(b.SoTaiKhoan).trim())
    .input('c', sql.NVarChar, b.ChuTaiKhoan || null).input('cn', sql.NVarChar, b.ChiNhanh || null)
    .input('sd', sql.Decimal(18, 2), so(b.SoDuDauKy)).input('md', sql.Bit, so(b.MacDinh) ? 1 : 0)
    .input('g', sql.NVarChar, b.GhiChu || null)
    .query(`INSERT INTO DanhMucTaiKhoanNganHang (TenNganHang, SoTaiKhoan, ChuTaiKhoan, ChiNhanh, SoDuDauKy, MacDinh, GhiChu)
            VALUES (@t, @s, @c, @cn, @sd, @md, @g)`);
  res.json({ success: true });
});
router.put('/taikhoannganhang/:id', requireAuth, requirePermission('DANHMUC', 'edit'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  await pool.request().input('id', sql.Int, req.params.id)
    .input('t', sql.NVarChar, b.TenNganHang).input('s', sql.NVarChar, b.SoTaiKhoan)
    .input('c', sql.NVarChar, b.ChuTaiKhoan || null).input('cn', sql.NVarChar, b.ChiNhanh || null)
    .input('sd', sql.Decimal(18, 2), so(b.SoDuDauKy)).input('md', sql.Bit, so(b.MacDinh) ? 1 : 0)
    .input('g', sql.NVarChar, b.GhiChu || null)
    .query(`UPDATE DanhMucTaiKhoanNganHang SET TenNganHang=@t, SoTaiKhoan=@s, ChuTaiKhoan=@c,
              ChiNhanh=@cn, SoDuDauKy=@sd, MacDinh=@md, GhiChu=@g WHERE TaiKhoanNHID=@id`);
  res.json({ success: true });
});
router.delete('/taikhoannganhang/:id', requireAuth, requirePermission('DANHMUC', 'delete'), async (req, res) => {
  const pool = await getPool();
  const dungThu = (await pool.request().input('id', sql.Int, req.params.id).query('SELECT COUNT(*) AS C FROM PhieuThu WHERE TaiKhoanNHID=@id')).recordset[0].C;
  const dungChi = (await pool.request().input('id', sql.Int, req.params.id).query('SELECT COUNT(*) AS C FROM PhieuChi WHERE TaiKhoanNHID=@id')).recordset[0].C;
  if (dungThu + dungChi > 0) {
    return res.status(400).json({ success: false, message: `Không xóa được: đang dùng ở ${dungThu} phiếu thu và ${dungChi} phiếu chi.` });
  }
  await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM DanhMucTaiKhoanNganHang WHERE TaiKhoanNHID=@id');
  res.json({ success: true });
});

/* ================================================================================================
   3. PHIEU THU
   ================================================================================================ */
router.get('/phieuthu', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'phieuthu'), async (req, res) => {
  const pool = await getPool();
  const coNH = await coBangTKNH(pool);   // v6.24
  /* v7.83: phiếu thu "Chuyển thẳng" (v6.54) tự sinh một PHIẾU CHI đi kèm — cặp chứng từ đó phải
     nhìn thấy được ngay trên danh sách, không thì người dùng mở từng phiếu mới biết tiền đã đi đâu.
     Dò cột thay vì gõ cứng: bản CSDL chưa chạy migration_v675 vẫn chạy bình thường, chỉ là không
     có cột này (cùng quy tắc với coBangTKNH / coCotLoaiPhieu). */
  const coCT = await coCotChuyenThang(pool);
  const rows = (await pool.request().query(`
    SELECT t.*, tk.MaTK, tk.TenTK, l.TenLoai AS TenLoaiTK, p.SoPhieu AS SoPhieuBH, u.HoTen AS NguoiTao
           ${coNH ? ', nh.TenNganHang, nh.SoTaiKhoan' : ''}
           ${coCT ? `, pc.SoPhieu AS SoPhieuChiKem, pc.NgayChi AS NgayChiKem,
                       ISNULL(nccK.TenNCC, pc.TenDoiTuong) AS TenNhanChuyenThang` : ''}
    FROM PhieuThu t
    ${coNH ? 'LEFT JOIN DanhMucTaiKhoanNganHang nh ON nh.TaiKhoanNHID = t.TaiKhoanNHID' : ''}
    ${coCT ? `LEFT JOIN PhieuChi pc ON pc.PhieuChiID = t.PhieuChiKemID
              LEFT JOIN NhaCungCap nccK ON nccK.NCC_ID = pc.NCC_ID` : ''}
    LEFT JOIN DanhMucTaiKhoan tk ON tk.TaiKhoanID = t.TaiKhoanID
    LEFT JOIN DanhMucLoaiTaiKhoan l ON l.LoaiTKID = tk.LoaiTKID
    LEFT JOIN PhieuBanHang p ON p.PhieuBHID = t.PhieuBHID
    LEFT JOIN Users u ON u.UserID = t.NguoiTaoID
    ORDER BY t.NgayThu DESC, t.PhieuThuID DESC`)).recordset;
  res.json({ success: true, data: rows, soPhieuTiepTheo: await sinhSoPhieu(pool, 'PhieuThu', 'SoPhieu', 'PT') });
});
router.post('/phieuthu', requireAuth, requirePermission('SOQUY', 'create'), requireChucNang('SOQUY', 'phieuthu'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  if (so(b.soTien) <= 0) return res.status(400).json({ success: false, message: 'Số tiền phải lớn hơn 0.' });
  const { hinhThuc, tknh, loiNH } = await chuanHoaHinhThuc(pool, b);
  if (loiNH) return res.status(400).json({ success: false, message: loiNH });
  const coNH = await coBangTKNH(pool);
  const loiTK = await kiemTaiKhoanTheoPhieu(pool, b.taiKhoanId, 'Thu');
  if (loiTK) return res.status(400).json({ success: false, message: loiTK });
  const ch = await chuanHoaPhieuThu(pool, b);
  if (ch.loi) return res.status(400).json({ success: false, message: ch.loi });
  // v8.78: do cot truoc — CSDL chua chay migration_v875 van lap duoc phieu thu khach nhu cu.
  const coNCCThu = await coCot(pool, 'PhieuThu', 'NCC_ID');
  if (ch.loai === 'NhaCungCap' && !coNCCThu) {
    return res.status(400).json({ success: false,
      message: 'CSDL chưa chạy migration_v875 nên chưa lưu được phiếu thu của nhà cung cấp.' });
  }
  /* v8.78: CHAN to hop vo nghia "NCC hoan tien" + "Chuyen thang".
     Chuyen thang (v6.54) la: KHACH tra tien nhung chuyen thang cho NCC -> he thong tu sinh phieu chi
     di kem. Ap vao khoan NCC hoan tien thi dien giai thanh 'Khách "<tên NCC>" chuyển thẳng...', va
     neu chon dung chinh NCC do thi cong no +1tr roi -1tr, TRIET TIEU am tham. */
  if (ch.loai === 'NhaCungCap' && hinhThuc === HT_CHUYEN_THANG) {
    return res.status(400).json({ success: false,
      message: 'Khoản NCC hoàn tiền thì không dùng hình thức "Chuyển thẳng" — tiền này về quỹ của mình.' });
  }
  const soPhieu = await sinhSoPhieu(pool, 'PhieuThu', 'SoPhieu', 'PT');
  const kq = await pool.request()
    .input('SoPhieu', sql.NVarChar, soPhieu)
    .input('NgayThu', sql.Date, b.ngay || new Date())
    .input('Loai', sql.NVarChar, ch.loai)
    .input('KhachHangID', sql.Int, ch.khachHangId)
    .input('NCC_ID', sql.Int, ch.nccId)
    .input('Ten', sql.NVarChar, ch.ten)
    .input('TaiKhoanID', sql.Int, b.taiKhoanId || null)
    .input('PhieuBHID', sql.Int, ch.phieuBHID)
    .input('SoTien', sql.Decimal(18, 2), so(b.soTien))
    .input('HinhThuc', sql.NVarChar, hinhThuc)
    .input('DienGiai', sql.NVarChar, b.dienGiai || null)
    .input('NguoiTaoID', sql.Int, req.session.user.userId)
    .input('TaiKhoanNHID', sql.Int, tknh)
    .query(`INSERT INTO PhieuThu (SoPhieu, NgayThu, LoaiDoiTuong, KhachHangID, TenDoiTuong, TaiKhoanID,
              PhieuBHID, SoTien, HinhThuc, DienGiai, NguoiTaoID${coNH ? ', TaiKhoanNHID' : ''}${coNCCThu ? ', NCC_ID' : ''})
            OUTPUT INSERTED.PhieuThuID
            VALUES (@SoPhieu, @NgayThu, @Loai, @KhachHangID, @Ten, @TaiKhoanID,
              @PhieuBHID, @SoTien, @HinhThuc, @DienGiai, @NguoiTaoID${coNH ? ', @TaiKhoanNHID' : ''}${coNCCThu ? ', @NCC_ID' : ''})`);
  const phieuThuId = (kq.recordset[0] || {}).PhieuThuID;

  /* ================================================================================================
     🔴 v11.19 — THU TỪ VAY (Nguyen: *"ở phiếu thu thêm 1 lựa chọn vay ngân hàng có ngày vay, hạn
     trả, lãi suất rồi chọn vào quỹ tiền mặt hay ngân hàng hay trả ncc"*).

     Phiếu thu vừa ghi ở trên là CHỨNG TỪ của lần giải ngân. Ở đây chỉ làm hai việc:
       (1) khoản vay: chọn khoản ĐÃ CÓ (b.khoanVayId) hoặc TẠO MỚI từ b.vayMoi (tên, ngày vay, hạn
           trả, lãi suất, kỳ trả…) — tạo bằng taoKhoanVay() của routes/khoanvay.js, một hàm cho
           mọi đường tạo (§0.2); lịch trả sinh ngay lúc đó;
       (2) đóng dấu KhoanVayID lên phiếu thu (cột có từ migration_v935; chưa có thì thôi — phiếu
           vẫn hợp lệ, chỉ không tra ngược được khoản vay).
     Tiền ĐI ĐÂU do HinhThuc quyết, y như phiếu thu thường: 'Tiền mặt' → két, 'Chuyển khoản' → tài
     khoản đã chọn, 'Chuyển thẳng' + NCC → khối v6.54 bên dưới sinh vế chi, và vế chi đó cũng được
     đóng dấu KhoanVayID (đưa qua `khoanVayIdThu`).
     Hỏng ở bước này thì GỠ phiếu thu vừa ghi — không để một phiếu "thu từ vay" không có khoản vay.
     ================================================================================================ */
  let khoanVayIdThu = null;
  if (ch.loai === 'VayNganHang') {
    try {
      const { taoKhoanVay } = require('./khoanvay');
      if (b.khoanVayId) {
        khoanVayIdThu = parseInt(b.khoanVayId, 10) || null;
        const co = khoanVayIdThu && (await pool.request().input('id', sql.Int, khoanVayIdThu)
          .query('SELECT KhoanVayID FROM KhoanVay WHERE KhoanVayID=@id')).recordset[0];
        if (!co) throw new Error('Khoản vay đã chọn không còn tồn tại.');
      } else {
        const vm = b.vayMoi || {};
        if (!String(vm.tenKhoanVay || '').trim()) throw new Error('Thu từ vay thì phải chọn khoản vay có sẵn hoặc đặt tên khoản vay mới.');
        /* Số tiền vay mặc định = số tiền phiếu thu (một lần giải ngân trọn gói). Hợp đồng giải ngân
           nhiều lần thì khai SoTienVay riêng ở vayMoi.soTienVay. */
        const kq2 = await taoKhoanVay(pool, Object.assign({}, vm, {
          soTienVay: vm.soTienVay != null && String(vm.soTienVay) !== '' ? vm.soTienVay : b.soTien,
          ngayGiaiNgan: vm.ngayGiaiNgan || b.ngay,
          taiKhoanNHID: vm.taiKhoanNHID != null ? vm.taiKhoanNHID : (hinhThuc === 'Chuyển khoản' ? tknh : null)
        }), req.session.user.userId);
        khoanVayIdThu = kq2.khoanVayID;
      }
      if (await coCot(pool, 'PhieuThu', 'KhoanVayID')) {
        await pool.request().input('id', sql.Int, phieuThuId).input('v', sql.Int, khoanVayIdThu)
          .query('UPDATE PhieuThu SET KhoanVayID=@v WHERE PhieuThuID=@id');
      }
    } catch (e) {
      await pool.request().input('id', sql.Int, phieuThuId).query('DELETE FROM PhieuThu WHERE PhieuThuID=@id');
      return res.status(400).json({ success: false, message: e.message });
    }
  }

  /* v6.54: CHUYỂN THẲNG -> tự sinh PHIẾU CHI đi kèm, cùng ngày/số tiền/hình thức.
     Sổ quỹ cộng phiếu thu rồi trừ phiếu chi -> số dư KHÔNG đổi, mà công nợ hai đầu đều đúng và
     vẫn còn đủ chứng từ để đối chiếu. */
  let soPhieuChi = null;
  if (hinhThuc === HT_CHUYEN_THANG && await coCotChuyenThang(pool)) {
    const nccId = b.ctNccId ? Number(b.ctNccId) : null;
    const tkChi = b.ctTaiKhoanChiId ? Number(b.ctTaiKhoanChiId) : null;
    if (!nccId && !tkChi) {
      // Đã lỡ ghi phiếu thu -> gỡ luôn, không để lại phiếu thu "chuyển thẳng" mà chẳng chuyển cho ai.
      await pool.request().input('id', sql.Int, phieuThuId).query('DELETE FROM PhieuThu WHERE PhieuThuID=@id');
      return res.status(400).json({ success: false, message: 'Chọn "Chuyển thẳng" thì phải chọn Nhà cung cấp hoặc Loại chi phí nhận tiền.' });
    }
    const loiTKChi = await kiemTaiKhoanTheoPhieu(pool, tkChi, 'Chi');
    if (loiTKChi) {
      await pool.request().input('id', sql.Int, phieuThuId).query('DELETE FROM PhieuThu WHERE PhieuThuID=@id');
      return res.status(400).json({ success: false, message: loiTKChi });
    }
    let tenNhan = (b.ctTenDoiTuong || '').trim() || null;
    if (!tenNhan && nccId) {
      const n = (await pool.request().input('id', sql.Int, nccId).query('SELECT TenNCC FROM NhaCungCap WHERE NCC_ID=@id')).recordset[0];
      tenNhan = n ? n.TenNCC : null;
    }
    soPhieuChi = await sinhSoPhieu(pool, 'PhieuChi', 'SoPhieu', 'PC');
    const dienGiaiChi = `Khách "${ch.ten || ''}" chuyển thẳng theo phiếu thu ${soPhieu}`
      + (b.dienGiai ? ` — ${b.dienGiai}` : '');
    /* v11.19: vế CHI của cặp chuyển thẳng tách ra hàm dùng chung — routes/khoanvay.js GIẢI NGÂN
       cũng sinh đúng cặp này (thu từ vay → chi thẳng cho NCC). Hai nơi chép tay cùng một INSERT là
       hai nơi lệch cột ngay bản sau (§0.2). */
    await taoPhieuChiKemChuyenThang(pool, {
      soPhieuChi, ngay: b.ngay || new Date(), nccId, tenNhan, taiKhoanId: tkChi,
      soTien: so(b.soTien), dienGiai: dienGiaiChi, nguoiTaoId: req.session.user.userId, phieuThuId,
      khoanVayId: khoanVayIdThu   // v11.19: giải ngân thẳng NCC ⇒ vế chi cũng mang dấu khoản vay
    });
  }
  res.json({ success: true, data: { soPhieu, soPhieuChi } });
});
/* ================================================================================================
   v11.19 — VẾ CHI CỦA MỘT CẶP "CHUYỂN THẲNG" (v6.54), dùng chung.
   Ghi phiếu chi HinhThuc='Chuyển thẳng' nối ngược về phiếu thu (PhieuThuKemID), rồi nối xuôi
   (PhieuThu.PhieuChiKemID). Hai dây nối này là thứ chanPhieuChiKem()/DELETE /phieuthu dựa vào để
   cả cặp đi cùng nhau — ai sinh cặp mà quên một dây là xoá lẻ được một vế, quỹ lệch.
   `khoanVayId` (tuỳ chọn): phiếu chi này là một lần GIẢI NGÂN vay (migration_v933) — ghi khi CSDL có cột.
   ================================================================================================ */
async function taoPhieuChiKemChuyenThang(pool, o) {
  const coVay = o.khoanVayId ? await coCot(pool, 'PhieuChi', 'KhoanVayID') : false;
  const kqChi = await pool.request()
    .input('SoPhieu', sql.NVarChar, o.soPhieuChi)
    .input('NgayChi', sql.Date, o.ngay)
    .input('Loai', sql.NVarChar, o.nccId ? 'NhaCungCap' : 'Khac')
    .input('NCC_ID', sql.Int, o.nccId || null)
    .input('Ten', sql.NVarChar, o.tenNhan || null)
    .input('TaiKhoanID', sql.Int, o.taiKhoanId || null)
    .input('SoTien', sql.Decimal(18, 2), so(o.soTien))
    .input('HinhThuc', sql.NVarChar, HT_CHUYEN_THANG)
    .input('DienGiai', sql.NVarChar, o.dienGiai || null)
    .input('NguoiTaoID', sql.Int, o.nguoiTaoId)
    .input('PhieuThuKemID', sql.Int, o.phieuThuId)
    .input('Vay', sql.Int, coVay ? Number(o.khoanVayId) : null)
    .query(`INSERT INTO PhieuChi (SoPhieu, NgayChi, LoaiDoiTuong, NCC_ID, TenDoiTuong,
              TaiKhoanID, SoTien, HinhThuc, DienGiai, NguoiTaoID, PhieuThuKemID${coVay ? ', KhoanVayID' : ''})
            OUTPUT INSERTED.PhieuChiID
            VALUES (@SoPhieu, @NgayChi, @Loai, @NCC_ID, @Ten,
              @TaiKhoanID, @SoTien, @HinhThuc, @DienGiai, @NguoiTaoID, @PhieuThuKemID${coVay ? ', @Vay' : ''})`);
  const pcId = (kqChi.recordset[0] || {}).PhieuChiID;
  await pool.request()
    .input('id', sql.Int, o.phieuThuId)
    .input('pc', sql.Int, pcId)
    .query('UPDATE PhieuThu SET PhieuChiKemID=@pc WHERE PhieuThuID=@id');
  return pcId;
}
router.put('/phieuthu/:id', requireAuth, requirePermission('SOQUY', 'edit'), requireChucNang('SOQUY', 'phieuthu'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  /* v6.54: phiếu thu CHUYỂN THẲNG đi theo cặp với 1 phiếu chi. Cho sửa tay ở đây thì phải đồng bộ
     ngày/số tiền/đối tượng sang phiếu chi kia — sót một trường là hai phiếu lệch nhau, sổ quỹ hết
     triệt tiêu và công nợ NCC sai. Chặn lại và chỉ đường XÓA rồi LẬP LẠI: xóa đã tự gỡ cả cặp. */
  if (await phieuChiKem(pool, req.params.id)) {
    /* v7.95: cặp có thể là CHUYỂN THẲNG (v6.54) hoặc CHUYỂN QUỸ NỘI BỘ (v7.95) — gọi đúng tên,
       kẻo người dùng đi tìm một phiếu "chuyển thẳng" không hề tồn tại. */
    const cq = await laCapChuyenQuy(pool, req.params.id);
    return res.status(400).json({ success: false,
      message: `Phiếu thu ${cq ? 'CHUYỂN QUỸ NỘI BỘ' : 'CHUYỂN THẲNG'} đi kèm một phiếu chi. Muốn sửa thì XÓA phiếu thu này (phiếu chi đi kèm tự mất) rồi lập lại.` });
  }
  if (so(b.soTien) <= 0) return res.status(400).json({ success: false, message: 'Số tiền phải lớn hơn 0.' });
  const { hinhThuc, tknh, loiNH } = await chuanHoaHinhThuc(pool, b);
  if (loiNH) return res.status(400).json({ success: false, message: loiNH });
  const coNH = await coBangTKNH(pool);
  const loiTK = await kiemTaiKhoanTheoPhieu(pool, b.taiKhoanId, 'Thu');
  if (loiTK) return res.status(400).json({ success: false, message: loiTK });
  const ch = await chuanHoaPhieuThu(pool, b);
  if (ch.loi) return res.status(400).json({ success: false, message: ch.loi });
  const coNCCThu = await coCot(pool, 'PhieuThu', 'NCC_ID');
  if (ch.loai === 'NhaCungCap' && !coNCCThu) {
    return res.status(400).json({ success: false,
      message: 'CSDL chưa chạy migration_v875 nên chưa lưu được phiếu thu của nhà cung cấp.' });
  }
  await pool.request().input('id', sql.Int, req.params.id)
    .input('NgayThu', sql.Date, b.ngay || new Date())
    .input('Loai', sql.NVarChar, ch.loai)
    .input('KhachHangID', sql.Int, ch.khachHangId)
    .input('NCC_ID', sql.Int, ch.nccId)
    .input('Ten', sql.NVarChar, ch.ten)
    .input('TaiKhoanID', sql.Int, b.taiKhoanId || null)
    .input('PhieuBHID', sql.Int, ch.phieuBHID)
    .input('SoTien', sql.Decimal(18, 2), so(b.soTien))
    .input('HinhThuc', sql.NVarChar, hinhThuc)
    .input('DienGiai', sql.NVarChar, b.dienGiai || null)
    .input('TaiKhoanNHID', sql.Int, tknh)
    /* v6.59: trường nào client KHÔNG gửi thì GIỮ NGUYÊN (ISNULL), gửi rồi mới ghi đè — kể cả ghi về
       rỗng. Form hiện gửi đủ nên chưa lộ, nhưng chỉ cần một chỗ gọi API thiếu một trường là cột đó
       về NULL: mất tài khoản, mất liên kết phiếu bán hàng, mất diễn giải. */
    /* v8.78: NCC_ID ghi THANG (khong dung ISNULL giu cu) y het KhachHangID ngay tren — doi loai tu
       NhaCungCap sang KhachHang ma van giu NCC_ID cu thi tien van nam trong cong no NCC. */
    .query(`UPDATE PhieuThu SET NgayThu=@NgayThu, LoaiDoiTuong=@Loai, KhachHangID=@KhachHangID,
              ${coNCCThu ? 'NCC_ID=@NCC_ID,' : ''}
              TenDoiTuong=@Ten, SoTien=@SoTien, HinhThuc=@HinhThuc,
              ${coGui(b, 'taiKhoanId') ? 'TaiKhoanID=@TaiKhoanID' : 'TaiKhoanID=ISNULL(@TaiKhoanID, TaiKhoanID)'},
              ${coGui(b, 'phieuBHID') ? 'PhieuBHID=@PhieuBHID' : 'PhieuBHID=ISNULL(@PhieuBHID, PhieuBHID)'},
              ${coGui(b, 'dienGiai') ? 'DienGiai=@DienGiai' : 'DienGiai=ISNULL(@DienGiai, DienGiai)'}
              ${coNH ? (coGui(b, 'taiKhoanNHID') ? ', TaiKhoanNHID=@TaiKhoanNHID' : ', TaiKhoanNHID=ISNULL(@TaiKhoanNHID, TaiKhoanNHID)') : ''}
            WHERE PhieuThuID=@id`);
  res.json({ success: true });
});
router.delete('/phieuthu/:id', requireAuth, requirePermission('SOQUY', 'delete'), requireChucNang('SOQUY', 'phieuthu'), async (req, res) => {
  const pool = await getPool();
  /* v6.54: xóa phiếu thu CHUYỂN THẲNG thì xóa LUÔN phiếu chi đi kèm. Để lại phiếu chi mồ côi là
     công nợ NCC bị giảm bởi một khoản không còn nguồn — kiểu lệch không ai tự tìm ra. */
  const pcId = await phieuChiKem(pool, req.params.id);
  if (pcId) await pool.request().input('pc', sql.Int, pcId).query('DELETE FROM PhieuChi WHERE PhieuChiID=@pc');
  await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM PhieuThu WHERE PhieuThuID=@id');
  res.json({ success: true, data: { daXoaPhieuChiKem: !!pcId } });
});

/* ================================================================================================
   v7.95 — CHUYEN QUY NOI BO.
   Rut tien tu TKNH ve tien mat, CK giua 2 TKNH. Tien KHONG vao/ra cong ty, chi doi cho giua hai quy.

   MOT FORM -> BACKEND SINH CAP. Nguoi dung khai dung mot lan (quy nguon -> quy dich -> so tien),
   backend sinh 1 phieu chi + 1 phieu thu buoc vao nhau. Truoc day phai go hai phieu roi tay va
   khong gi rang buoc chung: xoa nham mot ve la lech quy vinh vien.
   Dung LAI co che ghep cap cua chuyen thang (PhieuChiKemID/PhieuThuKemID) nen xoa/chan sua da co san
   — xem ghi chu trong migration_v698.sql.

   ⚠️ HinhThuc cua TUNG VE phai theo DUNG quy cua ve do ('Chuyển khoản' + TaiKhoanNHID cho TKNH,
   'Tiền mặt' cho ket), KHONG dat mot hinh thuc rieng kieu 'Chuyển quỹ'. Muc A cua bao cao dinh tuyen
   phieu ve dung quy bang chinh HinhThuc + TaiKhoanNHID (xem `laTM`/`themQuy` trong baocao.js) — dat
   hinh thuc rieng la ca hai ve roi ra ngoai moi quy, so du hai quy deu sai. Dau nhan biet la cot
   LaChuyenQuy.
   ================================================================================================ */
const QUY_TIEN_MAT = 'TienMat', QUY_NGAN_HANG = 'NganHang';
router.post('/chuyenquy', requireAuth, requirePermission('SOQUY', 'create'), requireChucNang('SOQUY', 'phieuthu'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    if (!await coCotChuyenQuy(pool)) {
      return res.status(400).json({ success: false,
        message: 'Chưa chạy database/migration_v698.sql — chưa dùng được Chuyển quỹ nội bộ.' });
    }
    if (!await coCotChuyenThang(pool)) {
      return res.status(400).json({ success: false,
        message: 'Chưa chạy database/migration_v675.sql — thiếu cột ghép cặp phiếu thu/chi, chưa dùng được Chuyển quỹ nội bộ.' });
    }
    const tien = so(b.soTien);
    if (tien <= 0) return res.status(400).json({ success: false, message: 'Số tiền phải lớn hơn 0.' });

    const coNH = await coBangTKNH(pool);
    /* Doc ten quy tu danh muc de ghi vao dien giai + kiem tra tai khoan CO THAT.
       Khong tin id client gui: id sai thi phieu tru vao mot tai khoan khong ton tai. */
    async function docQuy(loai, tknhId, nhan) {
      const l = loai === QUY_NGAN_HANG ? QUY_NGAN_HANG : QUY_TIEN_MAT;
      if (l === QUY_TIEN_MAT) return { loai: l, tknh: null, ten: 'Quỹ tiền mặt' };
      if (!coNH) return { loi: `Chưa chạy migration_v669 (danh mục tài khoản ngân hàng) nên không chọn được ngân hàng cho ${nhan}.` };
      const id = tknhId ? Number(tknhId) : null;
      if (!id) return { loi: `Chọn NGÂN HÀNG cho ${nhan} thì phải chọn số tài khoản.` };
      const r = (await pool.request().input('id', sql.Int, id)
        .query('SELECT TaiKhoanNHID, TenNganHang, SoTaiKhoan FROM DanhMucTaiKhoanNganHang WHERE TaiKhoanNHID=@id')).recordset[0];
      if (!r) return { loi: `Tài khoản ngân hàng của ${nhan} không còn tồn tại.` };
      return { loi: null, loai: l, tknh: r.TaiKhoanNHID, ten: `${r.TenNganHang}${r.SoTaiKhoan ? ' - ' + r.SoTaiKhoan : ''}` };
    }
    const nguon = await docQuy(b.tuLoai, b.tuTaiKhoanNHID, 'quỹ nguồn');
    if (nguon.loi) return res.status(400).json({ success: false, message: nguon.loi });
    const dich = await docQuy(b.denLoai, b.denTaiKhoanNHID, 'quỹ đích');
    if (dich.loi) return res.status(400).json({ success: false, message: dich.loi });
    /* Nguon = dich thi cap phieu triet tieu nhau ngay trong CUNG MOT quy: khong doi so du, chi lam
       ban hai cot Thu/Chi va so phieu. Chan tu day, khong de lot vao so. */
    if (nguon.loai === dich.loai && String(nguon.tknh || '') === String(dich.tknh || '')) {
      return res.status(400).json({ success: false, message: 'Quỹ nguồn và quỹ đích đang là cùng một quỹ — chọn hai quỹ khác nhau.' });
    }

    const ngay = b.ngay || new Date();
    const ghiThem = (b.dienGiai || '').trim();
    const dienGiai = `Chuyển quỹ nội bộ: ${nguon.ten} → ${dich.ten}` + (ghiThem ? ` — ${ghiThem}` : '');
    const htCua = (q) => (q.loai === QUY_NGAN_HANG ? 'Chuyển khoản' : 'Tiền mặt');
    const NHAN_DT = 'Chuyển quỹ nội bộ';

    /* Thu tu: PhieuThu -> PhieuChi (co PhieuThuKemID) -> update PhieuThu.PhieuChiKemID.
       GIONG Y chuyen thang v6.54 de DELETE /phieuthu/:id (xoa ca cap, lai theo phia phieu thu) va
       chanPhieuChiKem() hoat dong y het, khong phai viet them nhanh nao. */
    const soPhieuThu = await sinhSoPhieu(pool, 'PhieuThu', 'SoPhieu', 'PT');
    const kqThu = await pool.request()
      .input('SoPhieu', sql.NVarChar, soPhieuThu)
      .input('NgayThu', sql.Date, ngay)
      .input('Ten', sql.NVarChar, NHAN_DT)
      .input('SoTien', sql.Decimal(18, 2), tien)
      .input('HinhThuc', sql.NVarChar, htCua(dich))
      .input('DienGiai', sql.NVarChar, dienGiai)
      .input('NguoiTaoID', sql.Int, req.session.user.userId)
      .input('TaiKhoanNHID', sql.Int, dich.tknh)
      .query(`INSERT INTO PhieuThu (SoPhieu, NgayThu, LoaiDoiTuong, KhachHangID, TenDoiTuong, TaiKhoanID,
                PhieuBHID, SoTien, HinhThuc, DienGiai, NguoiTaoID, LaChuyenQuy${coNH ? ', TaiKhoanNHID' : ''})
              OUTPUT INSERTED.PhieuThuID
              VALUES (@SoPhieu, @NgayThu, N'Khac', NULL, @Ten, NULL,
                NULL, @SoTien, @HinhThuc, @DienGiai, @NguoiTaoID, 1${coNH ? ', @TaiKhoanNHID' : ''})`);
    const phieuThuId = (kqThu.recordset[0] || {}).PhieuThuID;

    const soPhieuChi = await sinhSoPhieu(pool, 'PhieuChi', 'SoPhieu', 'PC');
    let phieuChiId = null;
    try {
      const kqChi = await pool.request()
        .input('SoPhieu', sql.NVarChar, soPhieuChi)
        .input('NgayChi', sql.Date, ngay)
        .input('Ten', sql.NVarChar, NHAN_DT)
        .input('SoTien', sql.Decimal(18, 2), tien)
        .input('HinhThuc', sql.NVarChar, htCua(nguon))
        .input('DienGiai', sql.NVarChar, dienGiai)
        .input('NguoiTaoID', sql.Int, req.session.user.userId)
        .input('TaiKhoanNHID', sql.Int, nguon.tknh)
        .input('PhieuThuKemID', sql.Int, phieuThuId)
        .query(`INSERT INTO PhieuChi (SoPhieu, NgayChi, LoaiDoiTuong, NCC_ID, TenDoiTuong,
                  TaiKhoanID, SoTien, HinhThuc, DienGiai, NguoiTaoID, PhieuThuKemID, LaChuyenQuy${coNH ? ', TaiKhoanNHID' : ''})
                OUTPUT INSERTED.PhieuChiID
                VALUES (@SoPhieu, @NgayChi, N'Khac', NULL, @Ten,
                  NULL, @SoTien, @HinhThuc, @DienGiai, @NguoiTaoID, @PhieuThuKemID, 1${coNH ? ', @TaiKhoanNHID' : ''})`);
      phieuChiId = (kqChi.recordset[0] || {}).PhieuChiID;
    } catch (e) {
      /* Ve chi that bai -> GO LUON ve thu. De lai mot phieu thu chuyen quy mo coi la cong khong tien
         vao quy dich ma khong tru quy nguon: lech quy dung bang so tien vua nhap. */
      await pool.request().input('id', sql.Int, phieuThuId).query('DELETE FROM PhieuThu WHERE PhieuThuID=@id');
      throw e;
    }
    await pool.request()
      .input('id', sql.Int, phieuThuId)
      .input('pc', sql.Int, phieuChiId)
      .query('UPDATE PhieuThu SET PhieuChiKemID=@pc WHERE PhieuThuID=@id');

    res.json({ success: true, data: { soPhieuThu, soPhieuChi, tuQuy: nguon.ten, denQuy: dich.ten } });
  } catch (err) {
    console.error('[congno POST /chuyenquy]', err);
    res.status(400).json({ success: false, message: 'Lỗi khi lập phiếu chuyển quỹ: ' + err.message });
  }
});

/* ================================================================================================
   4. PHIEU CHI
   ================================================================================================ */
router.get('/phieuchi', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'phieuchi'), async (req, res) => {
  const pool = await getPool();
  const coNH = await coBangTKNH(pool);   // v6.24
  /* v7.83: chiều NGƯỢC của cột "phiếu chi kèm" ở danh sách phiếu thu — cùng một cặp chứng từ, nhìn
     từ phía phiếu chi. Làm luôn cả hai chiều: chỉ một chiều thì người đứng ở màn phiếu chi vẫn
     không biết khoản này sinh ra từ phiếu thu nào, mà phiếu chi kiểu này KHÔNG sửa/xóa được từ đây
     (v6.54) nên càng cần chỉ rõ phải sang phiếu thu mà sửa. */
  const coCT = await coCotChuyenThang(pool);
  const coNVls = await coCotTamUng(pool);   // v9.32: máy chưa chạy migration_v886 vẫn xem được phiếu chi
  const rows = (await pool.request().query(`
    SELECT c.*, tk.MaTK, tk.TenTK, l.TenLoai AS TenLoaiTK, l.TinhChiPhiKD,
           ncc.TenNCC, ngc.TenNha AS TenNhaGiaCong, u.HoTen AS NguoiTao
           ${coNH ? ', nh.TenNganHang, nh.SoTaiKhoan' : ''}
           ${coCT ? ', pt.SoPhieu AS SoPhieuThuKem, pt.NgayThu AS NgayThuKem, pt.TenDoiTuong AS TenNguoiNopKem' : ''}
           ${coNVls ? ', nv.MaNhanVien, nv.HoTen AS TenNhanVien' : ''}
    FROM PhieuChi c
    ${coNH ? 'LEFT JOIN DanhMucTaiKhoanNganHang nh ON nh.TaiKhoanNHID = c.TaiKhoanNHID' : ''}
    ${coCT ? 'LEFT JOIN PhieuThu pt ON pt.PhieuThuID = c.PhieuThuKemID' : ''}
    ${coNVls ? 'LEFT JOIN NhanVien nv ON nv.NhanVienID = c.NhanVienID' : ''}
    LEFT JOIN DanhMucTaiKhoan tk ON tk.TaiKhoanID = c.TaiKhoanID
    LEFT JOIN DanhMucLoaiTaiKhoan l ON l.LoaiTKID = tk.LoaiTKID
    LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = c.NCC_ID
    LEFT JOIN NhaGiaCong ngc ON ngc.NhaGiaCongID = c.NhaGiaCongID
    LEFT JOIN Users u ON u.UserID = c.NguoiTaoID
    ORDER BY c.NgayChi DESC, c.PhieuChiID DESC`)).recordset;
  res.json({ success: true, data: rows, soPhieuTiepTheo: await sinhSoPhieu(pool, 'PhieuChi', 'SoPhieu', 'PC') });
});
router.post('/phieuchi', requireAuth, requirePermission('SOQUY', 'create'), requireChucNang('SOQUY', 'phieuchi'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  if (so(b.soTien) <= 0) return res.status(400).json({ success: false, message: 'Số tiền phải lớn hơn 0.' });
  const { hinhThuc, tknh, loiNH } = await chuanHoaHinhThuc(pool, b);
  if (loiNH) return res.status(400).json({ success: false, message: loiNH });
  const coNH = await coBangTKNH(pool);
  const loiTK = await kiemTaiKhoanTheoPhieu(pool, b.taiKhoanId, 'Chi');
  if (loiTK) return res.status(400).json({ success: false, message: loiTK });
  const chC = chuanHoaPhieuChi(b);
  const coNV = await coCotTamUng(pool);   // v9.32
  if (chC.loai === 'NhanVien' && !coNV)
    return res.status(400).json({ success: false,
      message: 'Máy chủ chưa chạy migration_v886.sql nên chưa chi cho nhân viên được. Chạy migration rồi restart pm2.' });
  if (chC.loai === 'NhanVien' && !chC.nhanVienId)
    return res.status(400).json({ success: false, message: 'Chi cho nhân viên thì phải chọn nhân viên.' });
  const soPhieu = await sinhSoPhieu(pool, 'PhieuChi', 'SoPhieu', 'PC');
  const rq = pool.request()
    .input('SoPhieu', sql.NVarChar, soPhieu)
    .input('NgayChi', sql.Date, b.ngay || new Date())
    .input('Loai', sql.NVarChar, chC.loai)
    .input('NCC_ID', sql.Int, chC.nccId)
    .input('NhaGiaCongID', sql.Int, chC.nhaGiaCongId)
    .input('Ten', sql.NVarChar, (b.tenDoiTuong || '').trim() || null)
    .input('TaiKhoanID', sql.Int, b.taiKhoanId || null)
    .input('SoTien', sql.Decimal(18, 2), so(b.soTien))
    .input('HinhThuc', sql.NVarChar, hinhThuc)
    .input('DienGiai', sql.NVarChar, b.dienGiai || null)
    .input('NguoiTaoID', sql.Int, req.session.user.userId)
    .input('TaiKhoanNHID', sql.Int, tknh);
  if (coNV) {
    rq.input('NhanVienID', sql.Int, chC.nhanVienId)
      .input('LoaiChiNV', sql.NVarChar(20), chC.loaiChiNV)
      .input('TruLuongNam', sql.SmallInt, chC.truLuongNam)
      .input('TruLuongThang', sql.TinyInt, chC.truLuongThang);
  }
  await rq.query(`INSERT INTO PhieuChi (SoPhieu, NgayChi, LoaiDoiTuong, NCC_ID, NhaGiaCongID, TenDoiTuong,
              TaiKhoanID, SoTien, HinhThuc, DienGiai, NguoiTaoID${coNH ? ', TaiKhoanNHID' : ''}${coNV ? ', NhanVienID, LoaiChiNV, TruLuongNam, TruLuongThang' : ''})
            VALUES (@SoPhieu, @NgayChi, @Loai, @NCC_ID, @NhaGiaCongID, @Ten,
              @TaiKhoanID, @SoTien, @HinhThuc, @DienGiai, @NguoiTaoID${coNH ? ', @TaiKhoanNHID' : ''}${coNV ? ', @NhanVienID, @LoaiChiNV, @TruLuongNam, @TruLuongThang' : ''})`);
  /* v9.53: tạm ứng ⇒ tháng trừ lương cần tính lại. Ngày lấy từ body (chuỗi yyyy-mm-dd); không gửi ⇒ tháng hiện tại. */
  if (coNV && chC.loai === 'NhanVien' && chC.loaiChiNV === 'TamUng')
    await danhDauThangTamUng(pool, { TruLuongNam: chC.truLuongNam, TruLuongThang: chC.truLuongThang, NgayChi: b.ngay || null }, 'Phiếu chi tạm ứng ' + soPhieu);
  res.json({ success: true, data: { soPhieu } });
});

/* v9.32: danh sách nhân viên cho ô chọn ở phiếu chi.
   🔴 KHÔNG bắt kế toán phải có quyền DANHMUC: `/api/danhmuc/nhanvien` gác bằng moduleCode 'DANHMUC',
   mà người lập phiếu chi thường chỉ có quyền CONGNO ⇒ danh sách rỗng, không chọn được ai, và không
   một thông báo nào. Cùng bài học v9.27 (màn hình khóa chặt hơn việc đang làm).
   Chỉ trả ba trường cần cho ô chọn — không phải lương, không phải hồ sơ. */
router.get('/nhanvien', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'phieuchi'), async (req, res) => {
  try {
    const pool = await getPool();
    /* 🔴 NhanVien KHÔNG có cột `BoPhan` — chỉ có `BoPhanID`; tên nằm ở bảng BoPhan (payroll.js và
       hrm.js đều JOIN như vậy). Viết thẳng `BoPhan` là SQL ném "Invalid column name", mà route
       không có try/catch thì request TREO luôn, kéo theo Promise.all ở màn Công nợ đứng mãi ⇒ cả
       phân hệ không mở được. Bản đầu mắc đúng lỗi này, rà chéo bắt.
       🔴 Và lọc nhân viên phải GIỐNG HỆT route tính lương (payroll.js POST /bangluong/tinh). Người
       chọn ứng được mà tháng đó KHÔNG có dòng lương ⇒ tiền ứng nằm im vĩnh viễn, không ai bị trừ.
       Hai nơi phải cùng một luật. v9.45 (13/11) đổi route tính lương sang
       `ISNULL(nv.TrangThaiLaoDong, N'') <> N'Đã nghỉ việc'` (trạng thái NULL = đang làm) — đây đổi
       theo, kẻo người trạng thái NULL có lương mà không ứng được. */
    const rows = (await pool.request().query(`
      SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, bp.TenBoPhan AS BoPhan
      FROM NhanVien nv
      LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      WHERE ISNULL(nv.TrangThaiLaoDong, N'') <> N'Đã nghỉ việc'
      ORDER BY nv.HoTen`)).recordset;
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('[congno nhanvien] ', err);
    res.status(500).json({ success: false, message: 'Lỗi khi tải danh sách nhân viên: ' + err.message });
  }
});
/* v6.54: phiếu chi SINH RA TỪ phiếu thu chuyển thẳng không được sửa/xóa từ phía này — mọi thao tác
   phải làm ở phiếu thu để cả cặp đi cùng nhau. */
async function chanPhieuChiKem(pool, phieuChiId) {
  /* ================================================================================================
     🔴 v11.08 — PHIẾU CHI GIẢI NGÂN VAY cũng không được sửa/xóa lẻ ở đây.
     Xóa nó thì nợ NCC bật tăng trở lại đúng bằng khoản đã trả, trong khi bảng KhoanVay vẫn ghi là đã
     giải ngân ⇒ hai sổ nói hai chuyện, mà không ai được báo. Sửa số tiền cũng vậy: số giải ngân của
     khoản vay là căn cứ tính LÃI, đổi lén ở màn phiếu chi là lãi sai từ kỳ đó trở đi.
     ⚠️ ĐẶT TRƯỚC `coCotChuyenThang` — hàm đó return null ngay khi CSDL chưa chạy migration_v675, để
     sau là bản nào chưa chạy v675 thì mất luôn cổng gác này (hai migration khác nhau, đừng buộc
     chung số phận).
     ================================================================================================ */
  /* v11.19 — PHIẾU CHI TRẢ NỢ VAY (lãi / gốc một kỳ) cũng không sửa/xoá lẻ ở đây. Nó được kỳ trả
     trỏ tới (KhoanVayKyTra.PhieuChiLaiID / PhieuChiGocID): xoá phiếu là kỳ vẫn ghi "đã trả" mà quỹ
     thì không mất tiền — hai sổ nói hai chuyện. Muốn gỡ thì "Bỏ đánh dấu đã trả" ở khoản vay, nó xoá
     cả phiếu lẫn dấu cùng lúc. Dò cột trước: chưa chạy migration_v935 thì bỏ qua lớp chặn này. */
  if (await coCot(pool, 'KhoanVayKyTra', 'PhieuChiLaiID')) {
    const k = (await pool.request().input('id', sql.Int, phieuChiId).query(`
      SELECT TOP 1 kt.Ky, v.TenKhoanVay, CASE WHEN kt.PhieuChiLaiID=@id THEN N'lãi' ELSE N'gốc' END AS Phan
      FROM KhoanVayKyTra kt JOIN KhoanVay v ON v.KhoanVayID = kt.KhoanVayID
      WHERE kt.PhieuChiLaiID=@id OR kt.PhieuChiGocID=@id`)).recordset[0];
    if (k) {
      return `Phiếu chi này là tiền trả ${k.Phan} kỳ ${k.Ky} của khoản vay "${k.TenKhoanVay}".`
        + ' Muốn sửa hoặc xoá thì vào khoản vay bấm "Bỏ đánh dấu đã trả" — phiếu chi và dấu đã trả đi cùng nhau.';
    }
  }
  if (await coCot(pool, 'PhieuChi', 'KhoanVayID')) {
    const v = (await pool.request().input('id', sql.Int, phieuChiId)
      .query('SELECT KhoanVayID FROM PhieuChi WHERE PhieuChiID=@id')).recordset[0];
    if (v && v.KhoanVayID) {
      let ten = '';
      if (await coBang(pool, 'KhoanVay')) {
        const k = (await pool.request().input('kv', sql.Int, v.KhoanVayID)
          .query('SELECT TenKhoanVay FROM KhoanVay WHERE KhoanVayID=@kv')).recordset[0];
        ten = (k && k.TenKhoanVay) ? ` "${k.TenKhoanVay}"` : '';
      }
      return `Phiếu chi này là tiền GIẢI NGÂN của khoản vay${ten} trả thẳng cho nhà cung cấp.`
        + ' Muốn sửa hoặc xóa thì vào màn Khoản vay — số giải ngân là căn cứ tính lãi, sửa ở đây là lãi sai.';
    }
  }
  if (!await coCotChuyenThang(pool)) return null;
  const r = (await pool.request().input('id', sql.Int, phieuChiId)
    .query('SELECT PhieuThuKemID FROM PhieuChi WHERE PhieuChiID=@id')).recordset[0];
  if (!r || !r.PhieuThuKemID) return null;
  const t = (await pool.request().input('id', sql.Int, r.PhieuThuKemID)
    .query('SELECT SoPhieu FROM PhieuThu WHERE PhieuThuID=@id')).recordset[0];
  const cq = await laCapChuyenQuy(pool, r.PhieuThuKemID);   // v7.95: gọi đúng tên loại cặp
  return `Phiếu chi này do phiếu thu ${cq ? 'CHUYỂN QUỸ NỘI BỘ' : 'CHUYỂN THẲNG'} ${t ? t.SoPhieu : ''} sinh ra. Muốn sửa hoặc xóa thì thao tác trên phiếu thu đó — cả cặp sẽ đi cùng nhau.`;
}
router.put('/phieuchi/:id', requireAuth, requirePermission('SOQUY', 'edit'), requireChucNang('SOQUY', 'phieuchi'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  const chan = await chanPhieuChiKem(pool, req.params.id);
  if (chan) return res.status(400).json({ success: false, message: chan });
  if (so(b.soTien) <= 0) return res.status(400).json({ success: false, message: 'Số tiền phải lớn hơn 0.' });
  const { hinhThuc, tknh, loiNH } = await chuanHoaHinhThuc(pool, b);
  if (loiNH) return res.status(400).json({ success: false, message: loiNH });
  const coNH = await coBangTKNH(pool);
  const loiTK = await kiemTaiKhoanTheoPhieu(pool, b.taiKhoanId, 'Chi');
  if (loiTK) return res.status(400).json({ success: false, message: loiTK });
  const chC = chuanHoaPhieuChi(b);
  const coNV = await coCotTamUng(pool);   // v9.32
  if (chC.loai === 'NhanVien' && !coNV)
    return res.status(400).json({ success: false,
      message: 'Máy chủ chưa chạy migration_v886.sql nên chưa chi cho nhân viên được. Chạy migration rồi restart pm2.' });
  if (chC.loai === 'NhanVien' && !chC.nhanVienId)
    return res.status(400).json({ success: false, message: 'Chi cho nhân viên thì phải chọn nhân viên.' });
  const pcCu = coNV ? await docPhieuChiTamUng(pool, req.params.id) : null;   // v9.53: đọc TRƯỚC khi ghi đè
  const rqU = pool.request().input('id', sql.Int, req.params.id)
    .input('NgayChi', sql.Date, b.ngay || new Date())
    .input('Loai', sql.NVarChar, chC.loai)
    .input('NCC_ID', sql.Int, chC.nccId)
    .input('NhaGiaCongID', sql.Int, chC.nhaGiaCongId)
    .input('Ten', sql.NVarChar, (b.tenDoiTuong || '').trim() || null)
    .input('TaiKhoanID', sql.Int, b.taiKhoanId || null)
    .input('SoTien', sql.Decimal(18, 2), so(b.soTien))
    .input('HinhThuc', sql.NVarChar, hinhThuc)
    .input('DienGiai', sql.NVarChar, b.dienGiai || null)
    .input('TaiKhoanNHID', sql.Int, tknh);
  if (coNV) {
    rqU.input('NhanVienID', sql.Int, chC.nhanVienId)
       .input('LoaiChiNV', sql.NVarChar(20), chC.loaiChiNV)
       .input('TruLuongNam', sql.SmallInt, chC.truLuongNam)
       .input('TruLuongThang', sql.TinyInt, chC.truLuongThang);
  }
  /* 🔴 Bốn cột nhân viên GHI ĐÈ THẲNG (không ISNULL giữ cũ) — đổi phiếu từ "tạm ứng" sang loại khác
     mà vẫn giữ NhanVienID/LoaiChiNV cũ là tiền tiếp tục bị trừ lương dù đã sửa. */
  await rqU
    // v6.59: xem ghi chú ở PUT /phieuthu/:id — không gửi thì giữ nguyên, gửi rồi mới ghi đè.
    .query(`UPDATE PhieuChi SET NgayChi=@NgayChi, LoaiDoiTuong=@Loai, NCC_ID=@NCC_ID,
              NhaGiaCongID=@NhaGiaCongID, TenDoiTuong=@Ten, SoTien=@SoTien, HinhThuc=@HinhThuc,
              ${coNV ? 'NhanVienID=@NhanVienID, LoaiChiNV=@LoaiChiNV, TruLuongNam=@TruLuongNam, TruLuongThang=@TruLuongThang,' : ''}
              ${coGui(b, 'taiKhoanId') ? 'TaiKhoanID=@TaiKhoanID' : 'TaiKhoanID=ISNULL(@TaiKhoanID, TaiKhoanID)'},
              ${coGui(b, 'dienGiai') ? 'DienGiai=@DienGiai' : 'DienGiai=ISNULL(@DienGiai, DienGiai)'}
              ${coNH ? (coGui(b, 'taiKhoanNHID') ? ', TaiKhoanNHID=@TaiKhoanNHID' : ', TaiKhoanNHID=ISNULL(@TaiKhoanNHID, TaiKhoanNHID)') : ''}
            WHERE PhieuChiID=@id`);
  /* v9.53: tháng CŨ (nếu phiếu từng là tạm ứng) và tháng MỚI (nếu còn/thành tạm ứng) đều cần tính lại —
     đổi tháng trừ lương, đổi nhân viên, đổi số tiền, hay đổi loại chi đều qua đây. */
  if (coNV) {
    const pcMoi = { LoaiDoiTuong: chC.loai, NhanVienID: chC.nhanVienId, LoaiChiNV: chC.loaiChiNV,
      TruLuongNam: chC.truLuongNam, TruLuongThang: chC.truLuongThang, NgayChi: b.ngay || null };   // không gửi ngày ⇒ UPDATE ghi hôm nay ⇒ tháng hiện tại
    const ly = 'Sửa phiếu chi tạm ứng ' + ((pcCu && pcCu.SoPhieu) || ('#' + req.params.id));
    if (laPhieuTamUng(pcCu)) await danhDauThangTamUng(pool, pcCu, ly);
    if (laPhieuTamUng(pcMoi)) await danhDauThangTamUng(pool, pcMoi, ly);
  }
  res.json({ success: true });
});
router.delete('/phieuchi/:id', requireAuth, requirePermission('SOQUY', 'delete'), requireChucNang('SOQUY', 'phieuchi'), async (req, res) => {
  const pool = await getPool();
  const chan = await chanPhieuChiKem(pool, req.params.id);   // v6.54
  if (chan) return res.status(400).json({ success: false, message: chan });
  const pcCu = await docPhieuChiTamUng(pool, req.params.id);   // v9.53: đọc TRƯỚC khi xóa
  const r = await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM PhieuChi WHERE PhieuChiID=@id');
  if (r.rowsAffected[0] && laPhieuTamUng(pcCu)) await danhDauThangTamUng(pool, pcCu, 'Xóa phiếu chi tạm ứng ' + (pcCu.SoPhieu || ('#' + req.params.id)));
  res.json({ success: true });
});

/* ================================================================================================
   5. DIEU CHINH CONG NO (nhap tay: no dau ky, tien gia cong / in theu, giam gia...)
   ================================================================================================ */
router.get('/dieuchinh', requireAuth, requirePermission('CONGNO', 'view'), async (req, res) => {
  const pool = await getPool();
  /* v7.53: + nha gia cong. Cot NhaGiaCongID den tu migration_v691 -> DO COT truoc khi JOIN, chua
     chay migration thi tra NULL de man Dieu chinh khong sap. */
  const coNGC = await coCot(pool, 'CongNoDieuChinh', 'NhaGiaCongID');
  const rows = (await pool.request().query(`
    SELECT d.*, ncc.TenNCC, kh.TenKhachHang, u.HoTen AS NguoiTao,
           ${coNGC ? 'ngc.TenNha AS TenNhaGiaCong' : "CAST(NULL AS NVARCHAR(150)) AS TenNhaGiaCong"}
    FROM CongNoDieuChinh d
    LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = d.NCC_ID
    LEFT JOIN KhachHang kh ON kh.KhachHangID = d.KhachHangID
    ${coNGC ? 'LEFT JOIN NhaGiaCong ngc ON ngc.NhaGiaCongID = d.NhaGiaCongID' : ''}
    LEFT JOIN Users u ON u.UserID = d.NguoiTaoID
    ORDER BY d.Ngay DESC, d.ID DESC`)).recordset;
  res.json({ success: true, data: rows });
});
/* ================================================================================================
   v7.53 — BA LOAI DOI TUONG cua dieu chinh cong no: KhachHang / NhaCungCap / NhaGiaCong.
   Gom vao MOT ham dung chung boi POST va PUT: truoc day moi ben tu viet `b.loaiDoiTuong === 'KhachHang'
   ? ... : 'NhaCungCap'`, them loai thu ba ma sua mot ben la ben kia am tham ghi sai loai.
   Cac khoa nói cua loai KHONG duoc chon phai ve NULL — doi loai ma con dinh doi tuong cu thi dong
   dieu chinh se hien o CA HAI so cong no.
   `NhaGiaCongID` chi ghi khi CSDL da co cot (migration_v691), keo INSERT/UPDATE bao Invalid column.
   ================================================================================================ */
const LOAI_DC = ['KhachHang', 'NhaCungCap', 'NhaGiaCong'];
async function dungLoaiDieuChinh(pool, b) {
  const loai = LOAI_DC.includes(b.loaiDoiTuong) ? b.loaiDoiTuong : 'NhaCungCap';
  const coNGC = await coCot(pool, 'CongNoDieuChinh', 'NhaGiaCongID');
  if (loai === 'NhaGiaCong' && !coNGC) {
    const e = new Error('Chưa chạy migration_v691 nên chưa điều chỉnh được công nợ nhà gia công.');
    e.__khongHopLe = true;
    throw e;
  }
  return {
    loai, coNGC,
    khachHangId: loai === 'KhachHang' ? (b.khachHangId || null) : null,
    nccId: loai === 'NhaCungCap' ? (b.nccId || null) : null,
    nhaGiaCongId: loai === 'NhaGiaCong' ? (b.nhaGiaCongId || null) : null
  };
}
router.post('/dieuchinh', requireAuth, requirePermission('CONGNO', 'create'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  if (!so(b.soTien)) return res.status(400).json({ success: false, message: 'Số tiền phải khác 0 (dương = tăng nợ, âm = giảm nợ).' });
  const dt = await dungLoaiDieuChinh(pool, b);
  await pool.request()
    .input('Ngay', sql.Date, b.ngay || new Date())
    .input('Loai', sql.NVarChar, dt.loai)
    .input('KhachHangID', sql.Int, dt.khachHangId)
    .input('NCC_ID', sql.Int, dt.nccId)
    .input('NhaGiaCongID', sql.Int, dt.nhaGiaCongId)
    .input('Ten', sql.NVarChar, (b.tenDoiTuong || '').trim() || null)
    .input('SoTien', sql.Decimal(18, 2), so(b.soTien))
    .input('DienGiai', sql.NVarChar, b.dienGiai || null)
    .input('NguoiTaoID', sql.Int, req.session.user.userId)
    .query(`INSERT INTO CongNoDieuChinh (Ngay, LoaiDoiTuong, KhachHangID, NCC_ID, TenDoiTuong, SoTien, DienGiai, NguoiTaoID${dt.coNGC ? ', NhaGiaCongID' : ''})
            VALUES (@Ngay, @Loai, @KhachHangID, @NCC_ID, @Ten, @SoTien, @DienGiai, @NguoiTaoID${dt.coNGC ? ', @NhaGiaCongID' : ''})`);
  res.json({ success: true });
});
/* v6.45: SỬA điều chỉnh. Trước chỉ có Thêm/Xóa — gõ sai một con số là phải xóa rồi nhập lại, mất
   luôn người tạo và thứ tự bản ghi. Cùng bộ kiểm tra với POST (số tiền khác 0, loại đối tượng hợp lệ,
   dọn khóa nối của loại KHÔNG được chọn về NULL để không còn dính đối tượng cũ khi đổi loại). */
router.put('/dieuchinh/:id', requireAuth, requirePermission('CONGNO', 'edit'), async (req, res) => {
  const pool = await getPool();
  const b = req.body || {};
  if (!so(b.soTien)) return res.status(400).json({ success: false, message: 'Số tiền phải khác 0 (dương = tăng nợ, âm = giảm nợ).' });
  const dt = await dungLoaiDieuChinh(pool, b);
  const r = await pool.request()
    .input('id', sql.Int, req.params.id)
    .input('Ngay', sql.Date, b.ngay || new Date())
    .input('Loai', sql.NVarChar, dt.loai)
    .input('KhachHangID', sql.Int, dt.khachHangId)
    .input('NCC_ID', sql.Int, dt.nccId)
    .input('NhaGiaCongID', sql.Int, dt.nhaGiaCongId)
    .input('Ten', sql.NVarChar, (b.tenDoiTuong || '').trim() || null)
    .input('SoTien', sql.Decimal(18, 2), so(b.soTien))
    .input('DienGiai', sql.NVarChar, b.dienGiai || null)
    .query(`UPDATE CongNoDieuChinh
               SET Ngay=@Ngay, LoaiDoiTuong=@Loai, KhachHangID=@KhachHangID, NCC_ID=@NCC_ID,
                   TenDoiTuong=@Ten, SoTien=@SoTien, DienGiai=@DienGiai${dt.coNGC ? ', NhaGiaCongID=@NhaGiaCongID' : ''}
             WHERE ID=@id`);
  if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy điều chỉnh này (có thể vừa bị xóa).' });
  res.json({ success: true });
});
router.delete('/dieuchinh/:id', requireAuth, requirePermission('CONGNO', 'delete'), async (req, res) => {
  const pool = await getPool();
  await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM CongNoDieuChinh WHERE ID=@id');
  res.json({ success: true });
});

/* ================================================================================================
   6. CONG NO KHACH HANG  (nhom theo TEN KHACH)
   ================================================================================================ */
/* v9.65 (Nguyen 16/11: "cong no chua co xem nam truoc"): `denNgay` tuy chon (YYYY-MM-DD) = SO DU TINH DEN
   NGAY DO — moi nguon chi cong chung tu co ngay <= denNgay (phieu ban NgayBan, phieu thu NgayThu, dieu chinh
   Ngay, nhap lai NgayNhap). Khong truyen = luy ke den hien tai, y nhu truoc. Cung cach voi soChiTietKH():
   "Du cuoi ky" cua so chi tiet den ngay D phai = "Con no" cua bang nay voi denNgay = D. */
const ngayDen = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
function rqDen(pool, den) { const r = pool.request(); if (den) r.input('den', sql.Date, den); return r; }
async function congNoKhachHang(pool, denNgay) {
  const den = ngayDen(denNgay);
  const dk = (cot) => den ? ` AND ${cot} <= @den` : '';
  const ban = (await rqDen(pool, den).query(`
    SELECT LTRIM(RTRIM(TenKhach)) AS Ten, SUM(TongThanhToan) AS PhaiThu, COUNT(*) AS SoPhieu,
           MAX(NgayBan) AS LanCuoi
    FROM PhieuBanHang WHERE TrangThai <> N'Đã hủy'${dk('NgayBan')}
    GROUP BY LTRIM(RTRIM(TenKhach))`)).recordset;
  const thu = (await rqDen(pool, den).query(`
    SELECT LTRIM(RTRIM(ISNULL(TenDoiTuong, ''))) AS Ten, SUM(SoTien) AS DaThu, COUNT(*) AS SoPhieuThu
    FROM PhieuThu WHERE LoaiDoiTuong = N'KhachHang'${dk('NgayThu')}
    GROUP BY LTRIM(RTRIM(ISNULL(TenDoiTuong, '')))`)).recordset;
  const dc = (await rqDen(pool, den).query(`
    SELECT LTRIM(RTRIM(ISNULL(TenDoiTuong, ''))) AS Ten, SUM(SoTien) AS DieuChinh
    FROM CongNoDieuChinh WHERE LoaiDoiTuong = N'KhachHang'${dk('Ngay')}
    GROUP BY LTRIM(RTRIM(ISNULL(TenDoiTuong, '')))`)).recordset;
  /* v6.66: PHIEU NHAP LAI (hang khach tra) -> GIAM cong no. Bang moi nen do ton tai truoc, khong thi
     he thong chua chay migration_v676 se trang ca man cong no. */
  let traLai = [];
  try {
    traLai = (await rqDen(pool, den).query(`
      SELECT LTRIM(RTRIM(TenKhach)) AS Ten, SUM(TongThanhToan) AS TraLai, COUNT(*) AS SoPhieuTraLai
      FROM PhieuNhapLai WHERE TrangThai <> N'Đã hủy'${dk('NgayNhap')}
      GROUP BY LTRIM(RTRIM(TenKhach))`)).recordset;
  } catch (err) {
    console.warn('[congno congNoKhachHang] chua co bang PhieuNhapLai (migration_v676) - bo qua phan tra lai:', err.message);
  }
  const map = new Map();
  const lay = t => {
    const k = t || '(không tên)';
    if (!map.has(k)) map.set(k, { TenKhach: k, PhaiThu: 0, DaThu: 0, DieuChinh: 0, TraLai: 0, SoPhieu: 0, SoPhieuThu: 0, SoPhieuTraLai: 0, LanCuoi: null });
    return map.get(k);
  };
  ban.forEach(r => { const x = lay(r.Ten); x.PhaiThu += so(r.PhaiThu); x.SoPhieu += r.SoPhieu; x.LanCuoi = r.LanCuoi; });
  thu.forEach(r => { const x = lay(r.Ten); x.DaThu += so(r.DaThu); x.SoPhieuThu += r.SoPhieuThu; });
  dc.forEach(r => { const x = lay(r.Ten); x.DieuChinh += so(r.DieuChinh); });
  traLai.forEach(r => { const x = lay(r.Ten); x.TraLai += so(r.TraLai); x.SoPhieuTraLai += r.SoPhieuTraLai; });
  return [...map.values()].map(x => ({ ...x, ConNo: Math.round((x.PhaiThu + x.DieuChinh - x.DaThu - x.TraLai) * 100) / 100 }))
    .sort((a, b) => b.ConNo - a.ConNo || String(a.TenKhach).localeCompare(String(b.TenKhach), 'vi'));
}
router.get('/congnokh', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnokh'), async (req, res) => {
  const pool = await getPool();
  const den = ngayDen(req.query.denNgay);   // v9.65: ?denNgay=YYYY-MM-DD -> so du tinh den ngay
  res.json({ success: true, data: await congNoKhachHang(pool, den), denNgay: den || null });
});
/* So chi tiet cong no 1 khach: phieu ban hang + phieu thu + dieu chinh.
   v6.47: tach thanh HAM RIENG de route xem va route xuat Excel dung CHUNG mot ban - hai ban tinh
   rieng se troi khoi nhau (bai hoc "Dat hang nhanh" v6.44).
   v6.47: tra ve NGAY MOI NHAT LEN TRUOC. Luu y: LUY KE VAN PHAI TINH TU CU DEN MOI roi moi lat
   nguoc - tinh trong khi da dao chieu se ra so vo nghia. */
async function soChiTietKH(pool, ten, tuNgay, denNgay) {
  const rq = () => pool.request().input('k', sql.NVarChar, ten);
  /* v7.59: đánh dấu dòng phiếu GỬI MẪU. Khi đối chiếu nợ với khách, khoản này thường là thứ khách
     cãi ("cái này là mẫu anh mượn mà") — phải nhìn ra ngay trên sổ, không phải mở từng phiếu.
     Số tiền KHÔNG đổi: phiếu gửi mẫu vẫn ghi nợ đủ; trả mẫu thì Phiếu nhập lại ghi âm để triệt tiêu. */
  const coMauCN = await coCot(pool, 'PhieuBanHang', 'LaHangMau');
  const ban = (await rq().query(`
    SELECT NgayBan AS Ngay, SoPhieu, TongThanhToan AS PhatSinh, 0 AS ThanhToan, N'Phiếu bán hàng' AS Loai, GhiChu AS DienGiai, PhieuBHID,
           N'PBH' AS CtLoai, PhieuBHID AS CtID,
           ${coMauCN ? 'ISNULL(LaHangMau, 0)' : 'CAST(0 AS BIT)'} AS LaHangMau
    FROM PhieuBanHang WHERE LTRIM(RTRIM(TenKhach)) = @k AND TrangThai <> N'Đã hủy'`)).recordset;
  const thu = (await rq().query(`
    SELECT NgayThu AS Ngay, SoPhieu, 0 AS PhatSinh, SoTien AS ThanhToan, N'Phiếu thu' AS Loai, DienGiai, PhieuBHID,
           N'PT' AS CtLoai, PhieuThuID AS CtID
    FROM PhieuThu WHERE LoaiDoiTuong = N'KhachHang' AND LTRIM(RTRIM(ISNULL(TenDoiTuong,''))) = @k`)).recordset;
  const dc = (await rq().query(`
    SELECT Ngay, N'' AS SoPhieu, SoTien AS PhatSinh, 0 AS ThanhToan, N'Điều chỉnh' AS Loai, DienGiai, NULL AS PhieuBHID,
           NULL AS CtLoai, NULL AS CtID
    FROM CongNoDieuChinh WHERE LoaiDoiTuong = N'KhachHang' AND LTRIM(RTRIM(ISNULL(TenDoiTuong,''))) = @k`)).recordset;
  /* v6.66: PHIEU NHAP LAI ghi PHAT SINH AM (giam no), KHONG ghi vao cot Thanh toan - cot do la
     TIEN khach da tra, tron vao se lam sai bao cao thu tien. */
  let traLai = [];
  try {
    traLai = (await rq().query(`
      SELECT NgayNhap AS Ngay, SoPhieu, -TongThanhToan AS PhatSinh, 0 AS ThanhToan,
             N'Phiếu nhập lại' AS Loai, ISNULL(LyDo, GhiChu) AS DienGiai, PhieuBHID,
             N'PNL' AS CtLoai, PhieuNLID AS CtID
      FROM PhieuNhapLai WHERE LTRIM(RTRIM(TenKhach)) = @k AND TrangThai <> N'Đã hủy'`)).recordset;
  } catch (err) {
    console.warn('[congno soChiTietKH] chua co bang PhieuNhapLai (migration_v676):', err.message);
  }
  const rows = [...ban, ...thu, ...dc, ...traLai].sort((a, b) => new Date(a.Ngay) - new Date(b.Ngay));
  let luy = 0;
  rows.forEach(r => { luy += so(r.PhatSinh) - so(r.ThanhToan); r.LuyKe = Math.round(luy * 100) / 100; });
  const conNo = Math.round(luy * 100) / 100;

  /* ================================================================================================
     v8.87 — CAT THEO KY (Nguyen 2026-10-12: "chon ky thi bang tong hop chua loc theo ky")

     ⚠️ LUY KE PHAI TINH TREN TOAN BO PHAT SINH TRUOC, ROI MOI CAT — khong duoc dua ky vao menh de
     WHERE cua cac cau SELECT ben tren. Loc o SQL thi cot "Con no luy ke" cong don lai tu 0, ra SO SAI
     ma van in dep de va van duoc mang di doi chieu voi khach. Day la so tien, khong phai cot hien thi.

     duDauKy = luy ke cua dong CUOI CUNG TRUOC tuNgay (khong co dong nao => 0).
     duCuoiKy = luy ke cua dong CUOI CUNG TRONG KY (ky rong => bang duDauKy).
     conNo    GIU NGUYEN NGHIA CU = con no tinh den HOM NAY. Khong doi nghia mot truong dang co:
              dashboard va man danh sach dang doc no. Khi denNgay lui ve qua khu thi duCuoiKy va
              conNo KHAC NHAU — frontend phai hien ca hai, dung de nguoi doc tu doan.
     ================================================================================================ */
  return Object.assign({ khach: ten, conNo }, catTheoKy(rows, conNo, tuNgay, denNgay));
}

/* Cat mot so cong no theo ky. DUNG CHUNG cho so khach hang va so nha cung cap — hai so cat khac
   nhau thi som muon mot ben tinh du dau ky kieu khac, ma lech o day la lech TIEN.
   `rows` phai la mang da sap xep CU -> MOI va DA co cot LuyKe. */
function catTheoKy(rows, conNo, tuNgay, denNgay) {
  const tu = chuanNgay(tuNgay), den = chuanNgay(denNgay, true);
  if (tu === undefined || den === undefined) {
    const e = new Error('Ngày lọc không hợp lệ (phải là YYYY-MM-DD).'); e.loiNhapLieu = true; throw e;
  }
  if (tu && den && tu > den) {
    const e = new Error('Từ ngày phải nhỏ hơn hoặc bằng đến ngày.'); e.loiNhapLieu = true; throw e;
  }
  if (!tu && !den) {
    return { rows: rows.slice().reverse(), tuNgay: null, denNgay: null, duDauKy: 0, duCuoiKy: conNo };
  }
  const truocKy = tu ? rows.filter(r => new Date(r.Ngay) < tu) : [];
  const duDauKy = truocKy.length ? truocKy[truocKy.length - 1].LuyKe : 0;
  const trongKy = rows.filter(r => {
    const d = new Date(r.Ngay);
    return (!tu || d >= tu) && (!den || d <= den);
  });
  const duCuoiKy = trongKy.length ? trongKy[trongKy.length - 1].LuyKe : duDauKy;
  return {
    rows: trongKy.slice().reverse(),
    tuNgay: vongNgay(tuNgay), denNgay: vongNgay(denNgay),
    duDauKy, duCuoiKy
  };
}

/* ⚠️ CHI NHAN DUNG 'YYYY-MM-DD' va dung Date.UTC — khong dua chuoi cho new Date() tu doan.
   Ly do (ra cheo 2026-10-12 bat duoc):
     - new Date('2026-10-31') parse thanh UTC 00:00Z, nhung new Date('2026-1-5') lai parse theo
       GIO MAY. Tron hai kieu la chung tu ngay dau ky bi tinh vao "Du dau ky" — tien chay nham o.
     - mssql de useUTC = true, nen r.Ngay tu CSDL ve cung la UTC. Moc so sanh phai cung he UTC.
   Chuoi sai dinh dang tra undefined (KHAC null) de ben goi phan biet "khong chon" voi "chon sai",
   thay vi am tham bo bo loc roi hien "Toan bo phat sinh" nhu the nguoi dung chua chon gi. */
function chuanNgay(v, cuoiNgay) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;                                  // khong chon
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return undefined;                             // chon sai
  const [, nam, thang, ngay] = m;
  /* 'Den ngay' phai lay HET ngay do (23:59:59.999 UTC). De nguyen 00:00 thi moi chung tu lap TRONG
     ngay cuoi ky deu bi rot ra ngoai — ky thang 10 mat sach phieu ngay 31/10 ma khong bao gi.
     Dung setUTCHours chu KHONG phai setHours: setHours sua theo gio may (+7) nen moc that lui ve
     16:59:59Z, cat mat phan cuoi ngay. */
  const t = Date.UTC(Number(nam), Number(thang) - 1, Number(ngay),
    cuoiNgay ? 23 : 0, cuoiNgay ? 59 : 0, cuoiNgay ? 59 : 0, cuoiNgay ? 999 : 0);
  const d = new Date(t);
  return isNaN(d.getTime()) ? undefined : d;
}
// Vong lai dung chuoi NGUOI DUNG GUI, khong dung toISOString() — xem feedback "ngay theo gio VN".
function vongNgay(v) {
  const s = String(v == null ? '' : v).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

/* Kiem ky NGAY O ROUTE, truoc khi chay truy van. So NCC chay 8 cau SQL roi moi toi catTheoKy() —
   go sai mot ky xong phai doi het 8 cau de nhan "ngay khong hop le" la vo ly.
   Tra chuoi loi, hoac null neu hop le. */
function loiKy(tuNgay, denNgay) {
  const tu = chuanNgay(tuNgay), den = chuanNgay(denNgay, true);
  if (tu === undefined || den === undefined) return 'Ngày lọc không hợp lệ (phải là YYYY-MM-DD).';
  if (tu && den && tu > den) return 'Từ ngày phải nhỏ hơn hoặc bằng đến ngày.';
  return null;
}

router.get('/congnokh/chitiet', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnokh'), async (req, res) => {
  const pool = await getPool();
  const ten = String(req.query.khach || '').trim();
  if (!ten) return res.status(400).json({ success: false, message: 'Thiếu tên khách.' });
  // Ky nhap sai -> 400 (loi nghiep vu), KHONG 401/500. Xem feedback "khong tra 401 cho loi nghiep vu".
  const lk = loiKy(req.query.tuNgay, req.query.denNgay);
  if (lk) return res.status(400).json({ success: false, message: lk });
  // Khong truyen ky => tra y nhu truoc v8.87. Dashboard va cac cho goi cu khong phai sua gi.
  res.json({ success: true, data: await soChiTietKH(pool, ten, req.query.tuNgay, req.query.denNgay) });
});

/* ================================================================================================
   7. CONG NO NHA CUNG CAP  (tu dong tu phieu nhap VAI + PHU KIEN, tru phieu chi, cong dieu chinh)
   ================================================================================================ */
/* v9.65: `denNgay` tuy chon -> so du tinh den ngay (cot ngay tung nguon LAY DUNG tu soChiTietNCC() ben duoi:
   PhieuNhapVai.NgayNhap, PhieuPhuKien.Ngay, PhieuChi.NgayChi, PhieuThu.NgayThu, CongNoDieuChinh.Ngay,
   PhieuXuatVai.NgayXuat, PhieuNhapKhoHang.NgayNhap). Khong truyen = luy ke den hien tai nhu truoc. */
async function congNoNCC(pool, denNgay) {
  const den = ngayDen(denNgay);
  const dk = (cot) => den ? ` AND ${cot} <= @den` : '';
  const coGiaVai = await coCot(pool, 'VaiCay', 'DonGiaNhap');
  const coGiaPK = await coCot(pool, 'PhieuPhuKienChiTiet', 'DonGia');
  const vai = coGiaVai ? (await rqDen(pool, den).query(`
    SELECT pn.NCC_ID, SUM(${await bieuThucTienCay(pool, 'vc', 'pn')}) AS Tien, COUNT(DISTINCT pn.PhieuNhapID) AS SoPhieu
    FROM PhieuNhapVai pn JOIN VaiCay vc ON vc.PhieuNhapID = pn.PhieuNhapID
    WHERE pn.NCC_ID IS NOT NULL${dk('pn.NgayNhap')} GROUP BY pn.NCC_ID`)).recordset : [];
  const pk = coGiaPK ? (await rqDen(pool, den).query(`
    SELECT p.NCC_ID, SUM(ISNULL(ct.SoLuong,0) * ISNULL(ct.DonGia,0)) AS Tien, COUNT(DISTINCT p.PhieuID) AS SoPhieu
    FROM PhieuPhuKien p JOIN PhieuPhuKienChiTiet ct ON ct.PhieuID = p.PhieuID
    WHERE p.LoaiPhieu = N'Nhập' AND p.NCC_ID IS NOT NULL${dk('p.Ngay')} GROUP BY p.NCC_ID`)).recordset : [];
  const chi = (await rqDen(pool, den).query(`
    SELECT NCC_ID, SUM(SoTien) AS Tien, COUNT(*) AS SoPhieu FROM PhieuChi
    WHERE NCC_ID IS NOT NULL AND LoaiDoiTuong = N'NhaCungCap'${dk('NgayChi')} GROUP BY NCC_ID`)).recordset;
  /* v8.78 — THU LAI TU NCC (NCC hoan tien thua / hang loi / chiet khau tra sau).
     Tien chay NGUOC chieu phieu chi: minh da tra IT DI => tru vao "Da tra" => CON NO TANG lai.
     ⚠️ Cong thuc nay phai KHOP voi soChiTietNCC() ben duoi (o do phieu thu vao cot ThanhToan voi
     DAU AM). Hai ban tinh song song ma lech nhau thi bang tong va so chi tiet ra hai con so khac
     nhau — dung lop loi da ghi o comment v6.78 ngay duoi. */
  const coNCCThu = await coCot(pool, 'PhieuThu', 'NCC_ID');
  const thuLai = coNCCThu ? (await rqDen(pool, den).query(`
    SELECT NCC_ID, SUM(SoTien) AS Tien, COUNT(*) AS SoPhieu FROM PhieuThu
    WHERE NCC_ID IS NOT NULL AND LoaiDoiTuong = N'NhaCungCap'${dk('NgayThu')} GROUP BY NCC_ID`)).recordset : [];
  const dc = (await rqDen(pool, den).query(`
    SELECT NCC_ID, SUM(SoTien) AS Tien FROM CongNoDieuChinh
    WHERE LoaiDoiTuong = N'NhaCungCap' AND NCC_ID IS NOT NULL${dk('Ngay')} GROUP BY NCC_ID`)).recordset;
  /* v6.66: TRA HANG VE NCC -> GIAM no phai tra.
     Vai:      v8.91 — don gia uu tien ct.DonGiaTra (go tay luc lap phieu), de trong thi lay
               VaiCay.DonGiaNhap cua chinh cay do nhu truoc. Xem bieuThucTienTraVai().
     Phu kien: PhieuPhuKienChiTiet.DonGia (form Xuat mo cot nay khi tich "Tra NCC").
     Co LaTraNCC do migration_v676 them - do cot truoc, chua chay migration thi coi nhu khong co. */
  const coTraVai = await coCot(pool, 'PhieuXuatVai', 'LaTraNCC');
  const coTraPK = await coCot(pool, 'PhieuPhuKien', 'LaTraNCC');
  const btTraVai = await bieuThucTienTraVai(pool);
  const traVai = (coTraVai && coGiaVai) ? (await rqDen(pool, den).query(`
    SELECT px.NCC_ID, SUM(${btTraVai}) AS Tien,
           COUNT(DISTINCT px.PhieuXuatID) AS SoPhieu
    FROM PhieuXuatVai px
    JOIN PhieuXuatVaiChiTiet ct ON ct.PhieuXuatID = px.PhieuXuatID
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    WHERE px.LaTraNCC = 1 AND px.NCC_ID IS NOT NULL${dk('px.NgayXuat')} GROUP BY px.NCC_ID`)).recordset : [];
  const traPK = (coTraPK && coGiaPK) ? (await rqDen(pool, den).query(`
    SELECT p.NCC_ID, SUM(ISNULL(ct.SoLuong,0) * ISNULL(ct.DonGia,0)) AS Tien,
           COUNT(DISTINCT p.PhieuID) AS SoPhieu
    FROM PhieuPhuKien p JOIN PhieuPhuKienChiTiet ct ON ct.PhieuID = p.PhieuID
    WHERE p.LoaiPhieu = N'Xuất' AND p.LaTraNCC = 1 AND p.NCC_ID IS NOT NULL${dk('p.Ngay')} GROUP BY p.NCC_ID`)).recordset : [];
  /* v6.78: NHAP KHO HANG HOA tu NCC -> TANG no phai tra (giong nhap vai / nhap phu kien).
     Bang PhieuNhapKhoHang do migration_v681 tao - do bang truoc, chua chay migration thi bo qua
     phan nay chu KHONG lam vo ca man cong no. */
  let coBangNKH = false;
  try {
    coBangNKH = (await pool.request().query(`SELECT OBJECT_ID('PhieuNhapKhoHang') AS c`)).recordset[0].c != null;
  } catch (e) { coBangNKH = false; }
  const nhapHH = coBangNKH ? (await rqDen(pool, den).query(`
    SELECT p.NCC_ID, SUM(ISNULL(p.TongTien, 0)) AS Tien, COUNT(*) AS SoPhieu
    FROM PhieuNhapKhoHang p
    WHERE p.LoaiNhap = N'NhaCungCap' AND p.NCC_ID IS NOT NULL AND p.TrangThai <> N'Đã hủy'${dk('p.NgayNhap')}
    GROUP BY p.NCC_ID`)).recordset : [];
  const ncc = (await pool.request().query('SELECT NCC_ID, TenNCC FROM NhaCungCap ORDER BY TenNCC')).recordset;

  const g = (arr, id) => so((arr.find(x => x.NCC_ID === id) || {}).Tien);
  const gp = (arr, id) => so((arr.find(x => x.NCC_ID === id) || {}).SoPhieu);
  const rows = ncc.map(n => {
    const tienVai = g(vai, n.NCC_ID), tienPK = g(pk, n.NCC_ID), dieuChinh = g(dc, n.NCC_ID);
    const traLai = g(traVai, n.NCC_ID) + g(traPK, n.NCC_ID);
    const tienHH = g(nhapHH, n.NCC_ID);                  // v6.78: nhap kho hang hoa tu NCC
    /* v8.78: "Da tra" = tien CHI ra TRU tien NCC HOAN lai. Thu lai cang nhieu thi da tra cang it,
       nen con no tang — dung chieu nghiep vu. Khop voi soChiTietNCC(): o do phieu thu la ThanhToan AM. */
    const thuLaiNCC = g(thuLai, n.NCC_ID);
    const daTra = g(chi, n.NCC_ID) - thuLaiNCC;
    const phaiTra = tienVai + tienPK + tienHH + dieuChinh - traLai;
    return {
      NCC_ID: n.NCC_ID, TenNCC: n.TenNCC,
      TienVai: Math.round(tienVai * 100) / 100, TienPhuKien: Math.round(tienPK * 100) / 100,
      TienHangHoa: Math.round(tienHH * 100) / 100,
      DieuChinh: Math.round(dieuChinh * 100) / 100, TraLai: Math.round(traLai * 100) / 100,
      ThuLai: Math.round(thuLaiNCC * 100) / 100,       // v8.78: tien NCC hoan lai, de doi chieu
      PhaiTra: Math.round(phaiTra * 100) / 100, DaTra: Math.round(daTra * 100) / 100,
      ConNo: Math.round((phaiTra - daTra) * 100) / 100,
      SoPhieuNhapVai: gp(vai, n.NCC_ID), SoPhieuNhapPK: gp(pk, n.NCC_ID), SoPhieuChi: gp(chi, n.NCC_ID),
      SoPhieuThu: gp(thuLai, n.NCC_ID),
      SoPhieuTraLai: gp(traVai, n.NCC_ID) + gp(traPK, n.NCC_ID),
      SoPhieuNhapHH: gp(nhapHH, n.NCC_ID)
    };
  });
  return { rows: rows.sort((a, b) => b.ConNo - a.ConNo), canhBao: (!coGiaVai || !coGiaPK) ? 'Thiếu cột đơn giá (VaiCay.DonGiaNhap / PhieuPhuKienChiTiet.DonGia) — phần đó tính bằng 0.' : null };
}
router.get('/congnoncc', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnoncc'), async (req, res) => {
  const pool = await getPool();
  const den = ngayDen(req.query.denNgay);   // v9.65
  const kq = await congNoNCC(pool, den);
  res.json({ success: true, data: kq.rows, canhBao: kq.canhBao, denNgay: den || null });
});
// So chi tiet 1 NCC: tung phieu nhap vai / nhap phu kien / phieu chi / dieu chinh
// v6.47: tach ham rieng (dung chung voi xuat Excel) + tra ve NGAY MOI NHAT LEN TRUOC.
async function soChiTietNCC(pool, id, tuNgay, denNgay) {
  const coGiaVai = await coCot(pool, 'VaiCay', 'DonGiaNhap');
  const coGiaPK = await coCot(pool, 'PhieuPhuKienChiTiet', 'DonGia');
  const rq = () => pool.request().input('id', sql.Int, id);
  const vai = coGiaVai ? (await rq().query(`
    /* v6.56.2: SỐ PHIẾU phải giống HỆT màn Phiếu nhập kho vải: 'NKV-' + PhieuNhapID đệm 5 chữ số (v6.57)
       (module.khovai.js). Trước đây ưu tiên SoHoaDon rồi mới lùi về 'PN#<id>' -> cùng một phiếu mà
       hai màn hình hiện hai chuỗi khác nhau, đối chiếu là lẫn ngay.
       Số hóa đơn NCC vẫn hữu ích nên đẩy sang cột Diễn giải, không chiếm chỗ số phiếu. */
    SELECT pn.NgayNhap AS Ngay,
           CONCAT(N'NKV-', RIGHT('00000' + CAST(pn.PhieuNhapID AS VARCHAR(10)), 5)) AS SoPhieu,
           SUM(${await bieuThucTienCay(pool, 'vc', 'pn')}) AS PhatSinh, 0 AS ThanhToan,
           N'Nhập vải' AS Loai,
           LTRIM(RTRIM(ISNULL(N'HĐ ' + pn.SoHoaDon, '') + ISNULL(N' · ' + pn.GhiChu, ''))) AS DienGiai,
           N'PNV' AS CtLoai, pn.PhieuNhapID AS CtID
    FROM PhieuNhapVai pn JOIN VaiCay vc ON vc.PhieuNhapID = pn.PhieuNhapID
    WHERE pn.NCC_ID = @id GROUP BY pn.PhieuNhapID, pn.NgayNhap, pn.SoHoaDon, pn.GhiChu`)).recordset : [];
  const pk = coGiaPK ? (await rq().query(`
    /* v6.56.2: giong man Phieu nhap kho phu kien: 'NPK-' + PhieuID dem 5 chu so. */
    SELECT p.Ngay,
           CONCAT(N'NPK-', RIGHT('00000' + CAST(p.PhieuID AS VARCHAR(10)), 5)) AS SoPhieu,
           SUM(ISNULL(ct.SoLuong,0) * ISNULL(ct.DonGia,0)) AS PhatSinh, 0 AS ThanhToan,
           N'Nhập phụ kiện' AS Loai,
           LTRIM(RTRIM(ISNULL(N'HĐ ' + p.SoHoaDon, '') + ISNULL(N' · ' + p.GhiChu, ''))) AS DienGiai,
           N'PNPK' AS CtLoai, p.PhieuID AS CtID
    FROM PhieuPhuKien p JOIN PhieuPhuKienChiTiet ct ON ct.PhieuID = p.PhieuID
    WHERE p.NCC_ID = @id AND p.LoaiPhieu = N'Nhập' GROUP BY p.PhieuID, p.Ngay, p.SoHoaDon, p.GhiChu`)).recordset : [];
  const chi = (await rq().query(`
    SELECT NgayChi AS Ngay, SoPhieu, 0 AS PhatSinh, SoTien AS ThanhToan, N'Phiếu chi' AS Loai, DienGiai,
           N'PC' AS CtLoai, PhieuChiID AS CtID
    FROM PhieuChi WHERE NCC_ID = @id AND LoaiDoiTuong = N'NhaCungCap'`)).recordset;
  /* v8.78 — THU LAI TU NCC: ghi vao cot ThanhToan voi DAU AM.
     Luy ke = PhatSinh - ThanhToan, nen ThanhToan am => luy ke TANG => con no tang. Dung chieu:
     NCC hoan tien tuc la minh da tra it di.
     ⚠️ VI SAO vao ThanhToan chu khong phai PhatSinh (am/duong): comment v6.66 ngay duoi noi ro cot
     ThanhToan la TIEN THUC, khong duoc tron hang tra vao. Phieu thu DUNG la tien thuc, chi khac
     chieu — nen no thuoc cot nay. PhatSinh danh cho gia tri HANG HOA.
     ⚠️ Cong thuc PHAI KHOP congNoNCC(): o tren daTra = SUM(chi) - SUM(thu). */
  const coNCCThu2 = await coCot(pool, 'PhieuThu', 'NCC_ID');
  const thuNCC = coNCCThu2 ? (await rq().query(`
    SELECT NgayThu AS Ngay, SoPhieu, 0 AS PhatSinh, -SoTien AS ThanhToan,
           N'Thu lại từ NCC' AS Loai, DienGiai,
           N'PT' AS CtLoai, PhieuThuID AS CtID
    FROM PhieuThu WHERE NCC_ID = @id AND LoaiDoiTuong = N'NhaCungCap'`)).recordset : [];
  const dc = (await rq().query(`
    SELECT Ngay, N'' AS SoPhieu, SoTien AS PhatSinh, 0 AS ThanhToan, N'Điều chỉnh' AS Loai, DienGiai,
           NULL AS CtLoai, NULL AS CtID
    FROM CongNoDieuChinh WHERE LoaiDoiTuong = N'NhaCungCap' AND NCC_ID = @id`)).recordset;
  /* v6.66: TRA HANG VE NCC -> PHAT SINH AM (giam no). Khong ghi vao cot Thanh toan: cot do la TIEN
     da chi, tron hang tra vao se lam sai bao cao dong tien. Cong thuc phai KHOP congNoNCC() o tren. */
  const coTraVai = await coCot(pool, 'PhieuXuatVai', 'LaTraNCC');
  const coTraPK = await coCot(pool, 'PhieuPhuKien', 'LaTraNCC');
  const btTraVai2 = await bieuThucTienTraVai(pool);   // v8.91: CUNG mot bieu thuc voi bang tong
  const traVai = (coTraVai && coGiaVai) ? (await rq().query(`
    SELECT px.NgayXuat AS Ngay,
           CONCAT(N'XKV-', RIGHT('00000' + CAST(px.PhieuXuatID AS VARCHAR(10)), 5)) AS SoPhieu,
           -SUM(${btTraVai2}) AS PhatSinh, 0 AS ThanhToan,
           N'Trả vải NCC' AS Loai, px.GhiChu AS DienGiai,
           N'PXV' AS CtLoai, px.PhieuXuatID AS CtID
    FROM PhieuXuatVai px
    JOIN PhieuXuatVaiChiTiet ct ON ct.PhieuXuatID = px.PhieuXuatID
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    WHERE px.LaTraNCC = 1 AND px.NCC_ID = @id
    GROUP BY px.PhieuXuatID, px.NgayXuat, px.GhiChu`)).recordset : [];
  const traPK = (coTraPK && coGiaPK) ? (await rq().query(`
    SELECT p.Ngay,
           CONCAT(N'XPK-', RIGHT('00000' + CAST(p.PhieuID AS VARCHAR(10)), 5)) AS SoPhieu,
           -SUM(ISNULL(ct.SoLuong,0) * ISNULL(ct.DonGia,0)) AS PhatSinh, 0 AS ThanhToan,
           N'Trả phụ kiện NCC' AS Loai, p.GhiChu AS DienGiai,
           N'PXPK' AS CtLoai, p.PhieuID AS CtID
    FROM PhieuPhuKien p JOIN PhieuPhuKienChiTiet ct ON ct.PhieuID = p.PhieuID
    WHERE p.LoaiPhieu = N'Xuất' AND p.LaTraNCC = 1 AND p.NCC_ID = @id
    GROUP BY p.PhieuID, p.Ngay, p.GhiChu`)).recordset : [];
  /* v6.78: dong NHAP KHO HANG HOA. Cong thuc phai KHOP congNoNCC() o tren - hai ban tinh song song
     ma lech nhau thi bang tong va so chi tiet ra hai con so khac nhau. */
  let coBangNKH2 = false;
  try {
    coBangNKH2 = (await pool.request().query(`SELECT OBJECT_ID('PhieuNhapKhoHang') AS c`)).recordset[0].c != null;
  } catch (e) { coBangNKH2 = false; }
  const nhapHH = coBangNKH2 ? (await rq().query(`
    SELECT p.NgayNhap AS Ngay, p.SoPhieu, ISNULL(p.TongTien, 0) AS PhatSinh, 0 AS ThanhToan,
           N'Nhập kho hàng hóa' AS Loai,
           LTRIM(RTRIM(ISNULL(N'HĐ ' + p.SoHoaDon, '') + ISNULL(N' · ' + p.GhiChu, ''))) AS DienGiai,
           N'PNKH' AS CtLoai, p.PhieuNKID AS CtID
    FROM PhieuNhapKhoHang p
    WHERE p.LoaiNhap = N'NhaCungCap' AND p.NCC_ID = @id AND p.TrangThai <> N'Đã hủy'`)).recordset : [];
  const rows = [...vai, ...pk, ...chi, ...thuNCC, ...dc, ...traVai, ...traPK, ...nhapHH]
    .sort((a, b) => new Date(a.Ngay) - new Date(b.Ngay));
  let luy = 0;
  rows.forEach(r => { luy += so(r.PhatSinh) - so(r.ThanhToan); r.LuyKe = Math.round(luy * 100) / 100; });
  const ten = (await rq().query('SELECT TenNCC FROM NhaCungCap WHERE NCC_ID=@id')).recordset[0] || {};
  const conNo = Math.round(luy * 100) / 100;
  // v8.89: cat ky bang CUNG mot ham voi so khach hang — xem catTheoKy().
  return Object.assign({ nccId: id, tenNCC: ten.TenNCC || '', conNo },
    catTheoKy(rows, conNo, tuNgay, denNgay));
}
router.get('/congnoncc/chitiet', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnoncc'), async (req, res) => {
  const pool = await getPool();
  const id = parseInt(req.query.nccId, 10);
  if (!id) return res.status(400).json({ success: false, message: 'Thiếu nhà cung cấp.' });
  const lk = loiKy(req.query.tuNgay, req.query.denNgay);
  if (lk) return res.status(400).json({ success: false, message: lk });
  // Khong truyen ky => tra y nhu truoc v8.89.
  res.json({ success: true, data: await soChiTietNCC(pool, id, req.query.tuNgay, req.query.denNgay) });
});

/* ================================================================================================
   7a-bis. v7.81 — CONG NO DOI TAC 2 CHIEU (khach hang DONG THOI la nha cung cap)
   ------------------------------------------------------------------------------------------------
   Co doi tac vua MUA cua minh (ho no minh = PHAI THU) vua BAN cho minh (minh no ho = PHAI TRA).
   Nguyen chot: gom phieu ban hang, phieu nhap kho, phieu thu, phieu chi cua doi tac do vao CUNG MOT
   BANG; hien du 3 so: phai thu, phai tra, chenh lech. CHI DE XEM — khong sinh chung tu bu tru.

   ⚠️ DUNG LAI soChiTietKH() + soChiTietNCC(), khong viet lai cau SQL nao. Hai so do da gom du moi
   nguon chung tu (ban hang, nhap lai, nhap vai/phu kien/hang hoa, tra hang NCC, thu, chi, dieu chinh)
   va da qua nhieu lan sua; viet ban thu hai la chac chan som muon lech so voi hai so goc.

   ⚠️⚠️ CAI DE SAI NHAT — DAU CUA `PhatSinh`/`ThanhToan` O HAI SO LA NGUOC NGHIA NHAU:
       so KHACH : PhatSinh = ban hang  -> tang PHAI THU ;  ThanhToan = minh THU tien  -> giam phai thu
       so NCC   : PhatSinh = mua hang  -> tang PHAI TRA ;  ThanhToan = minh CHI tien  -> giam phai tra
   Cong thang hai cot vao mot cot luy ke la SAI HOAN TOAN (tien ban hang tru vao tien mua hang).
   Nen bang chung giu HAI cot rieng: `PhaiThu` va `PhaiTra`, moi cot co luy ke rieng, va chenh lech
   = luy ke phai thu − luy ke phai tra (duong = ho no minh, am = minh no ho).
   ================================================================================================ */
async function coCotKhachHangIDcuaNCC(pool) {
  try {
    const r = (await pool.request().query(`SELECT COL_LENGTH('NhaCungCap','KhachHangID') AS c`)).recordset[0];
    return !!(r && r.c != null);
  } catch (e) { return false; }
}

/* Danh sach cac doi tac DA GHEP + 3 so tong cua tung doi tac. */
async function dsDoiTac2Chieu(pool) {
  if (!(await coCotKhachHangIDcuaNCC(pool))) return { chuaChayMigration: true, rows: [] };
  const cap = (await pool.request().query(`
    SELECT ncc.NCC_ID, ncc.TenNCC, kh.KhachHangID, kh.TenKhachHang
    FROM NhaCungCap ncc JOIN KhachHang kh ON kh.KhachHangID = ncc.KhachHangID
    WHERE ncc.KhachHangID IS NOT NULL
    ORDER BY kh.TenKhachHang`)).recordset;
  const rows = [];
  for (const c of cap) {
    const kq = await soDoiTac2Chieu(pool, c.KhachHangID, c);
    rows.push({
      khachHangID: c.KhachHangID, tenKhachHang: c.TenKhachHang,
      nccId: c.NCC_ID, tenNCC: c.TenNCC,
      phaiThu: kq.phaiThu, phaiTra: kq.phaiTra, chenhLech: kq.chenhLech, soDong: kq.rows.length
    });
  }
  return { chuaChayMigration: false, rows };
}

/* So gop cua MOT doi tac. `capBiet` (tuy chon) = dong ghep da tra cuu san, khoi hoi CSDL lai. */
async function soDoiTac2Chieu(pool, khachHangId, capBiet) {
  const cap = capBiet || (await pool.request().input('id', sql.Int, khachHangId).query(`
    SELECT ncc.NCC_ID, ncc.TenNCC, kh.KhachHangID, kh.TenKhachHang
    FROM KhachHang kh LEFT JOIN NhaCungCap ncc ON ncc.KhachHangID = kh.KhachHangID
    WHERE kh.KhachHangID = @id`)).recordset[0];
  if (!cap) return null;

  const soKH = await soChiTietKH(pool, String(cap.TenKhachHang || '').trim());
  const soNCC = cap.NCC_ID ? await soChiTietNCC(pool, cap.NCC_ID) : { rows: [] };

  /* Ca hai so tra ve MOI NHAT TRUOC (chung da .reverse()). Lat lai CU -> MOI de cong luy ke. */
  const dong = [
    ...(soKH.rows || []).slice().reverse().map(r => ({
      Ngay: r.Ngay, Loai: r.Loai, SoPhieu: r.SoPhieu, DienGiai: r.DienGiai,
      Ben: 'ThuVe', CtLoai: r.CtLoai, CtID: r.CtID,
      LaHangMau: Number(r.LaHangMau) === 1 ? 1 : 0,   // v9.10: khong de rot co gui mau khi map lai
      PhaiThu: so(r.PhatSinh) - so(r.ThanhToan), PhaiTra: 0
    })),
    ...(soNCC.rows || []).slice().reverse().map(r => ({
      Ngay: r.Ngay, Loai: r.Loai, SoPhieu: r.SoPhieu, DienGiai: r.DienGiai,
      Ben: 'TraDi', CtLoai: r.CtLoai, CtID: r.CtID,
      PhaiThu: 0, PhaiTra: so(r.PhatSinh) - so(r.ThanhToan)
    }))
  ].sort((a, b) => new Date(a.Ngay) - new Date(b.Ngay)
    || String(a.SoPhieu || '').localeCompare(String(b.SoPhieu || '')));

  let lkThu = 0, lkTra = 0;
  dong.forEach(r => {
    lkThu = lam2(lkThu + r.PhaiThu);
    lkTra = lam2(lkTra + r.PhaiTra);
    r.LuyKeThu = lkThu; r.LuyKeTra = lkTra; r.ChenhLech = lam2(lkThu - lkTra);
  });
  /* v7.79/v7.80: ngay MOI NHAT len dau — dao SAU khi cong luy ke. */
  return {
    khachHangID: cap.KhachHangID, tenKhachHang: cap.TenKhachHang,
    nccId: cap.NCC_ID || null, tenNCC: cap.TenNCC || '',
    rows: dong.slice().reverse(),
    phaiThu: lkThu, phaiTra: lkTra, chenhLech: lam2(lkThu - lkTra)
  };
}

router.get('/doitac', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnokh'), async (req, res) => {
  const pool = await getPool();
  const kq = await dsDoiTac2Chieu(pool);
  res.json({
    success: true, data: kq.rows,
    canhBao: kq.chuaChayMigration
      ? 'Chưa chạy database/migration_v696.sql — chưa khai được đối tác vừa là khách vừa là nhà cung cấp.'
      : null
  });
});

/* ================================================================================================
   v7.82 — XUAT EXCEL cong no 2 chieu.
   Hai sheet:
     · "Cong no 2 chieu" — so gop cua MOT doi tac: du 4 loai chung tu + 3 so tong.
     · "Tong hop"        — moi doi tac da ghep mot dong (chi khi xuat TAT CA).
   Dung lai dauTrang/dongTieuDeCot/ketBang nhu moi file Excel khac -> ke bang + dinh dang so giong het
   cac file dang co (quy tac: xem ghi chu o ketBang()).
   ⚠️ Cot "Chenh lech luy ke" doc TU DUOI LEN (file xep moi nhat len tren, giong man hinh) — phai ghi
   ro tren file, khong thi nguoi doc tuong cot do sai.
   ================================================================================================ */
function sheetDoiTac2Chieu(wb, tienIch, d) {
  const { dauTrang, dongTieuDeCot, ketBang, ngayVN } = tienIch;
  const ws = wb.addWorksheet('Công nợ 2 chiều');
  const cot = [
    { header: 'Ngày', key: 'Ngay', width: 11 },
    { header: 'Chiều', key: 'Ben', width: 12 },
    { header: 'Loại chứng từ', key: 'Loai', width: 20 },
    { header: 'Số phiếu', key: 'SoPhieu', width: 16 },
    { header: 'Phải thu (họ nợ mình)', key: 'PhaiThu', width: 20 },
    { header: 'Phải trả (mình nợ họ)', key: 'PhaiTra', width: 20 },
    { header: 'Chênh lệch lũy kế', key: 'ChenhLech', width: 18 },
    { header: 'Diễn giải', key: 'DienGiai', width: 34 }
  ];
  dauTrang(ws, cot.length, 'SỔ CÔNG NỢ 2 CHIỀU',
    `Đối tác: ${d.tenKhachHang || ''}${d.tenNCC ? '  ·  Nhà cung cấp: ' + d.tenNCC : ''}`);
  const gc = ws.addRow([]);
  gc.getCell(1).value = 'Xếp theo ngày MỚI NHẤT lên trên. Cột "Chênh lệch lũy kế" là số dư sau từng '
    + 'chứng từ, đọc từ dưới lên. Dương = họ còn nợ mình, âm = mình còn nợ họ.';
  gc.getCell(1).font = { italic: true, size: 9, color: { argb: 'FF5F6368' } };
  ws.mergeCells(gc.number, 1, gc.number, cot.length);

  const dongTD = dongTieuDeCot(ws, cot).number;
  (d.rows || []).forEach(r => ws.addRow({
    Ngay: ngayVN(r.Ngay),
    Ben: r.Ben === 'ThuVe' ? 'Bán / thu' : 'Mua / chi',
    // v9.10: cung cho, cung chu voi ban in so 2 chieu (COT_SO_2CHIEU gan nhan o cot Loai chung tu).
    Loai: (r.Loai || '') + (Number(r.LaHangMau) === 1 ? ' (Gửi mẫu)' : ''),
    SoPhieu: r.SoPhieu || '',
    /* Ghi 0 thanh o TRONG cho de doc — nhung van la SO o cac o co gia tri, de SUM duoc. */
    PhaiThu: so(r.PhaiThu) || null, PhaiTra: so(r.PhaiTra) || null,
    ChenhLech: so(r.ChenhLech), DienGiai: r.DienGiai || ''
  }));
  const tong = ws.addRow({
    Ngay: '', Ben: '', Loai: 'TỔNG', SoPhieu: '',
    PhaiThu: so(d.phaiThu), PhaiTra: so(d.phaiTra), ChenhLech: so(d.chenhLech),
    DienGiai: so(d.chenhLech) === 0 ? 'hai bên cân nhau'
      : (so(d.chenhLech) > 0 ? 'họ còn nợ mình' : 'mình còn nợ họ')
  });
  tong.font = { bold: true };
  ketBang(ws, cot.length, dongTD);
  return ws;
}

function sheetTongHopDoiTac(wb, tienIch, rows) {
  const { dauTrang, dongTieuDeCot, ketBang } = tienIch;
  const ws = wb.addWorksheet('Tổng hợp đối tác');
  const cot = [
    { header: 'Khách hàng', key: 'TenKhachHang', width: 30 },
    { header: 'Nhà cung cấp', key: 'TenNCC', width: 30 },
    { header: 'Phải thu (họ nợ mình)', key: 'PhaiThu', width: 20 },
    { header: 'Phải trả (mình nợ họ)', key: 'PhaiTra', width: 20 },
    { header: 'Chênh lệch', key: 'ChenhLech', width: 18 },
    { header: 'Ai còn nợ ai', key: 'Ket', width: 20 }
  ];
  dauTrang(ws, cot.length, 'CÔNG NỢ 2 CHIỀU — TỔNG HỢP', 'Các đối tác vừa là khách hàng vừa là nhà cung cấp');
  const dongTD = dongTieuDeCot(ws, cot).number;
  rows.forEach(r => ws.addRow({
    TenKhachHang: r.tenKhachHang || '', TenNCC: r.tenNCC || '',
    PhaiThu: so(r.phaiThu), PhaiTra: so(r.phaiTra), ChenhLech: so(r.chenhLech),
    Ket: so(r.chenhLech) === 0 ? 'cân nhau' : (so(r.chenhLech) > 0 ? 'họ nợ mình' : 'mình nợ họ')
  }));
  if (rows.length) {
    const t = ws.addRow({
      TenKhachHang: 'TỔNG', TenNCC: '',
      PhaiThu: lam2(rows.reduce((s, r) => s + so(r.phaiThu), 0)),
      PhaiTra: lam2(rows.reduce((s, r) => s + so(r.phaiTra), 0)),
      ChenhLech: lam2(rows.reduce((s, r) => s + so(r.chenhLech), 0)), Ket: ''
    });
    t.font = { bold: true };
  }
  ketBang(ws, cot.length, dongTD);
  return ws;
}

/* ?khachHangId=<id> -> so cua 1 doi tac (kem sheet tong hop);  khong kem -> chi sheet tong hop. */
router.get('/doitac/export', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnokh'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.query.khachHangId, 10) || 0;
    const wb = new ExcelJS.Workbook();
    const tienIch = taoTienIch();
    let ten = 'tat_ca';
    if (id) {
      const d = await soDoiTac2Chieu(pool, id);
      if (!d) return res.status(404).json({ success: false, message: 'Không tìm thấy khách hàng.' });
      sheetDoiTac2Chieu(wb, tienIch, d);
      ten = d.tenKhachHang || String(id);
    }
    const ds = await dsDoiTac2Chieu(pool);
    sheetTongHopDoiTac(wb, tienIch, ds.rows || []);
    return await guiFile(res, wb, `cong_no_2_chieu_${khongDau(ten)}.xlsx`);
  } catch (err) {
    console.error('[congno GET /doitac/export] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi xuất Excel: ' + err.message });
  }
});

router.get('/doitac/chitiet', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnokh'), async (req, res) => {
  const pool = await getPool();
  const id = parseInt(req.query.khachHangId, 10);
  if (!id) return res.status(400).json({ success: false, message: 'Thiếu khách hàng.' });
  const d = await soDoiTac2Chieu(pool, id);
  if (!d) return res.status(404).json({ success: false, message: 'Không tìm thấy khách hàng.' });
  res.json({ success: true, data: d });
});

/* ================================================================================================
   7b. SO QUY (v6.24) — TIEN MAT + TUNG TAI KHOAN NGAN HANG
   So du = So du dau ky + tong THU - tong CHI. KHONG luu bang so quy rieng: luon tinh lai tu chung tu
   nen khong bao gio lech voi phieu thu/chi.
     - Quy tien mat  : phieu co HinhThuc = N'Tiền mặt'      (dau ky: CauHinhHeThong.QUY_TIEN_MAT_DAU_KY)
     - Quy ngan hang : phieu co HinhThuc = N'Chuyển khoản'  (dau ky: tung dong DanhMucTaiKhoanNganHang)
   Phieu chuyen khoan CHUA gan tai khoan (du lieu truoc v6.24) gom vao 1 dong "(chưa gán tài khoản)".

   🔴 v10.13 (Nguyen 25/11: *"phieu thu tien hinh thuc chuyen khoan thang KHONG qua quy, nhung hien
   tai dang vao quy tien mat. Cai nay cho vao quy tk chung hoac quy ck thang"*).
   LOI THAT, DUNG NHU ANH NOI: `laTM` o day chi hoi "co phai 'Chuyển khoản' khong", nen hinh thuc
   **'Chuyển thẳng'** (v6.54 — khach tra THANG cho NCC, tien KHONG he vao ket cua minh) roi het vao
   **Quỹ tiền mặt**. `baocao.js` da vá chuyen nay tu **v7.94** (xem `quaQuy`) nhung MAN SO QUY nay
   thi CHUA — lai dung cai bay "mot cong thuc, nhieu man chep tay" (nhu vu phai-thu-khach v9.86).
   ⚠️ Vi sao truoc day khong ai thay: cap thu/chi cua chuyen thang triet tieu nhau nen SO DU van
   dung; chi hai cot TONG THU / TONG CHI (va so phieu) bi thoi phong. Nhung phieu thu chuyen thang
   MO COI (ghi khi CSDL chua chay migration_v675 nen khong sinh phieu chi di kem) thi lam **SO DU
   quy tien mat SAI** dung bang khoan do.
   ⛔ KHONG gom vao dong "Chuyển khoản (chưa gán tài khoản)" (phuong an "quy tk chung"): tien chuyen
   thang KHONG nam trong tai khoan ngan hang nao cua cong ty — gom vao do la khai khong so du ngan
   hang, sai nang hon cai dang sai. Nen tach thanh DONG RIENG "Chuyển thẳng (không qua quỹ)",
   `khongVaoTong = true` ⇒ khong cong vao "Tổng tiền đang có".
   ================================================================================================ */
async function tinhSoQuy(pool) {
  const coNH = await coBangTKNH(pool);
  const cfg = (await pool.request().query(
    `SELECT ConfigValue FROM CauHinhHeThong WHERE ConfigKey = 'QUY_TIEN_MAT_DAU_KY'`)).recordset[0];
  const dauKyTM = so(cfg && cfg.ConfigValue);
  const cot = coNH ? 'TaiKhoanNHID' : 'CAST(NULL AS INT)';
  const thu = (await pool.request().query(`
    SELECT HinhThuc, ${cot} AS TaiKhoanNHID, SUM(SoTien) AS Tien, COUNT(*) AS SoPhieu
    FROM PhieuThu GROUP BY HinhThuc, ${coNH ? 'TaiKhoanNHID' : 'CAST(NULL AS INT)'}`)).recordset;
  /* v11.08: chỉ PhieuChi mới có KhoanVayID (migration_v933). Dò cột — chưa chạy migration thì câu
     SQL KHÔNG nhắc tới cột đó một chữ nào, sổ quỹ chạy y như trước bản này. */
  /* v11.19: giải ngân nay là CẶP thu–chi ⇒ chỉ trừ phiếu chi giải ngân MỒ CÔI (không có vế thu). */
  const cotVay = (await coCot(pool, 'PhieuChi', 'KhoanVayID'))
    ? tienVay.sqlCoGiaiNganVay('', await coCotChuyenThang(pool)) : null;
  const chi = (await pool.request().query(`
    SELECT HinhThuc, ${cot} AS TaiKhoanNHID, ${cotVay || '0'} AS LaGiaiNganVay, SUM(SoTien) AS Tien, COUNT(*) AS SoPhieu
    FROM PhieuChi GROUP BY HinhThuc, ${coNH ? 'TaiKhoanNHID' : 'CAST(NULL AS INT)'}${cotVay ? ', ' + cotVay : ''}`)).recordset;
  const nh = coNH ? (await pool.request().query(
    'SELECT TaiKhoanNHID, TenNganHang, SoTaiKhoan, ChuTaiKhoan, SoDuDauKy FROM DanhMucTaiKhoanNganHang ORDER BY TenNganHang')).recordset : [];

  const laTM = h => String(h || '').trim() !== 'Chuyển khoản';
  const tong = (arr, dk) => arr.filter(dk).reduce((s, x) => s + so(x.Tien), 0);
  const dem = (arr, dk) => arr.filter(dk).reduce((s, x) => s + (x.SoPhieu || 0), 0);

  const quy = [{
    loai: 'TienMat', ten: 'Quỹ tiền mặt', soTaiKhoan: '', dauKy: dauKyTM,
    thu: tong(thu, x => laQuyTienMat(x.HinhThuc)), chi: tong(chi, x => laQuyTienMat(x.HinhThuc)),
    soPhieuThu: dem(thu, x => laQuyTienMat(x.HinhThuc)), soPhieuChi: dem(chi, x => laQuyTienMat(x.HinhThuc))
  }];
  nh.forEach(t => quy.push({
    loai: 'NganHang', taiKhoanNHID: t.TaiKhoanNHID, ten: t.TenNganHang,
    soTaiKhoan: t.SoTaiKhoan, chuTaiKhoan: t.ChuTaiKhoan, dauKy: so(t.SoDuDauKy),
    thu: tong(thu, x => !laTM(x.HinhThuc) && x.TaiKhoanNHID === t.TaiKhoanNHID),
    chi: tong(chi, x => !laTM(x.HinhThuc) && x.TaiKhoanNHID === t.TaiKhoanNHID),
    soPhieuThu: dem(thu, x => !laTM(x.HinhThuc) && x.TaiKhoanNHID === t.TaiKhoanNHID),
    soPhieuChi: dem(chi, x => !laTM(x.HinhThuc) && x.TaiKhoanNHID === t.TaiKhoanNHID)
  }));
  const thuLe = tong(thu, x => !laTM(x.HinhThuc) && !x.TaiKhoanNHID);
  const chiLe = tong(chi, x => !laTM(x.HinhThuc) && !x.TaiKhoanNHID);
  if (thuLe || chiLe) {
    quy.push({
      loai: 'ChuaGan', ten: 'Chuyển khoản (chưa gán tài khoản)', soTaiKhoan: '', dauKy: 0,
      thu: thuLe, chi: chiLe,
      soPhieuThu: dem(thu, x => !laTM(x.HinhThuc) && !x.TaiKhoanNHID),
      soPhieuChi: dem(chi, x => !laTM(x.HinhThuc) && !x.TaiKhoanNHID)
    });
  }
  /* v10.13 — DONG RIENG cho tien CHUYEN THANG. Chi hien khi co phat sinh, de so quy cua cong ty
     khong tu nhien moc them mot dong la.
     `khongVaoTong: true` ⇒ man hinh KHONG cong dong nay vao "Tổng tiền đang có": tien nay chua bao
     gio vao ket lan tai khoan nao cua minh. `soDu` cua no la PHAN LECH giua ve thu va ve chi — du
     cap thi = 0; khac 0 nghia la co phieu thu chuyen thang chua co phieu chi di kem (du lieu ghi
     truoc migration_v675), can ra soat. */
  const ctThu = tong(thu, x => laChuyenThang(x.HinhThuc)), ctChi = tong(chi, x => laChuyenThang(x.HinhThuc));
  /* 🔴 v11.08 (Nguyen 22/12/2026: *"tiền vay trả nợ thẳng ncc không về quỹ"*).
     Giải ngân vay cũng là 'Chuyển thẳng' nhưng CHỈ CÓ VẾ CHI — vế đối ứng là dư nợ ở bảng KhoanVay,
     không phải phiếu thu (xem utils/khoanVay.js). Không trừ ra thì `soDu` của dòng này âm đúng bằng
     khoản vay, mà ghi chú ngay trên kia lại bảo "khác 0 nghĩa là có phiếu thu chưa có phiếu chi đi
     kèm, cần rà soát" ⇒ người đọc đi tìm một lỗi không hề tồn tại.
     Hai cột thu/chi GIỮ NGUYÊN cả phần vay (tiền đó có đi thật, giấu đi là nói dối); chỉ `soDu` —
     tức PHẦN LỆCH CẶP — mới cộng bù lại. */
  const gnChi = tong(chi, x => laChuyenThang(x.HinhThuc) && tienVay.laGiaiNganVay(x));
  if (ctThu || ctChi) {
    quy.push({
      loai: 'ChuyenThang', ten: 'Chuyển thẳng (không qua quỹ)', soTaiKhoan: '', dauKy: 0,
      khongVaoTong: true, thu: ctThu, chi: ctChi, giaiNganVay: gnChi,
      soPhieuThu: dem(thu, x => laChuyenThang(x.HinhThuc)), soPhieuChi: dem(chi, x => laChuyenThang(x.HinhThuc)),
      soPhieuGiaiNganVay: dem(chi, x => laChuyenThang(x.HinhThuc) && tienVay.laGiaiNganVay(x))
    });
  }
  quy.forEach(q => { q.soDu = Math.round((q.dauKy + q.thu - q.chi + (q.giaiNganVay || 0)) * 100) / 100; });
  return { quy, coNH };
}
router.get('/soquy', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'soquy'), async (req, res) => {
  const pool = await getPool();
  const kq = await tinhSoQuy(pool);
  res.json({
    success: true, data: kq.quy,
    canhBao: kq.coNH ? null : 'Chưa chạy database/migration_v669.sql — chưa tách được quỹ theo từng tài khoản ngân hàng.'
  });
});
/* ================================================================================================
   SO CHI TIET 1 QUY: liet ke phieu thu/chi theo thoi gian + so du luy ke.

   v8.72 — TACH THANH HAM RIENG (truoc day tinh noi tuyen trong route).
   Ly do: tu nay co CA ban XEM tren man hinh LAN ban XUAT EXCEL. De moi ben tu tinh la som muon hai
   ben ra hai con so — dung bai hoc v6.47 / v7.53. Mot ham, hai noi goi.
   ================================================================================================ */
async function duLieuSoQuy(pool, opt) {
  opt = opt || {};
  const coNH = await coBangTKNH(pool);
  /* 🔴 v10.13: THEM 'ChuyenThang' vao danh sach trang. Quen buoc nay thi ?quy=ChuyenThang bi coi la
     'TienMat' (nhanh else cuoi cung) — bam vao dong moi lai ra so quy tien mat, dung cai bay da ghi
     o v8.72 ("khong ghi vao danh sach nay thi bi coi la 'kh'"). */
  const loai = ['NganHang', 'ChuaGan', 'ChuyenThang'].indexOf(opt.loai) !== -1 ? opt.loai : 'TienMat';
  const tknh = opt.taiKhoanNHID ? Number(opt.taiKhoanNHID) : null;
  let dk, dauKy = 0, ten = 'Quỹ tiền mặt';
  if (loai === 'TienMat') {
    /* v10.13 — loai CA 'Chuyển thẳng' khoi ket tien mat, y het `tinhSoQuy()` va `baocao.js`. Ba noi
       phai cung mot luat, khong thi bam vao the "Quỹ tiền mặt" ra so khac con so tren the. */
    dk = `ISNULL(HinhThuc, N'Tiền mặt') NOT IN (N'Chuyển khoản', N'${HT_CHUYEN_THANG}')`;
    const cfg = (await pool.request().query(`SELECT ConfigValue FROM CauHinhHeThong WHERE ConfigKey='QUY_TIEN_MAT_DAU_KY'`)).recordset[0];
    dauKy = so(cfg && cfg.ConfigValue);
  } else if (loai === 'ChuyenThang') {
    /* Dau ky = 0: day khong phai mot quy co so du, chi la so theo doi tien di thang qua minh. */
    dk = `HinhThuc = N'${HT_CHUYEN_THANG}'`;
    ten = 'Chuyển thẳng — không qua quỹ';
  } else if (loai === 'NganHang' && coNH && tknh) {
    dk = `HinhThuc = N'Chuyển khoản' AND TaiKhoanNHID = ${tknh}`;
    const t = (await pool.request().input('id', sql.Int, tknh)
      .query('SELECT TenNganHang, SoTaiKhoan, SoDuDauKy FROM DanhMucTaiKhoanNganHang WHERE TaiKhoanNHID=@id')).recordset[0] || {};
    dauKy = so(t.SoDuDauKy);
    ten = `${t.TenNganHang || ''} — ${t.SoTaiKhoan || ''}`;
  } else {
    dk = coNH ? `HinhThuc = N'Chuyển khoản' AND TaiKhoanNHID IS NULL` : `HinhThuc = N'Chuyển khoản'`;
    ten = 'Chuyển khoản (chưa gán tài khoản)';
  }
  /* v6.79: tra kem CtLoai + CtID de SO QUY bam duoc vao so phieu ra chi tiet phieu thu/chi.
     Truoc day so quy chi in chuoi so phieu -> nhin thay ma khong mo duoc, phai sang tab Phieu thu
     roi mo tay. Dung dung ten cot voi so cong no (oSoPhieu ben module.congno.js doc CtLoai/CtID). */
  const thu = (await pool.request().query(`
    SELECT NgayThu AS Ngay, SoPhieu, SoTien AS Thu, 0 AS Chi, N'Phiếu thu' AS Loai,
           ISNULL(TenDoiTuong, N'') AS DoiTuong, DienGiai,
           N'PT' AS CtLoai, PhieuThuID AS CtID
    FROM PhieuThu WHERE ${dk}`)).recordset;
  const chi = (await pool.request().query(`
    SELECT NgayChi AS Ngay, SoPhieu, 0 AS Thu, SoTien AS Chi, N'Phiếu chi' AS Loai,
           ISNULL(TenDoiTuong, N'') AS DoiTuong, DienGiai,
           N'PC' AS CtLoai, PhieuChiID AS CtID
    FROM PhieuChi WHERE ${dk}`)).recordset;
  const tatCa = [...thu, ...chi].sort((a, b) => new Date(a.Ngay) - new Date(b.Ngay) || String(a.SoPhieu).localeCompare(String(b.SoPhieu)));

  /* ================================================================================================
     v8.72 — LOC THEO KY (tu ngay / den ngay), KIEU SO KE TOAN.
     Nguyen chot 2026-10-07: "chi tiet so quy co loc theo ky tu ngay den ngay".

     🔴 PHAI CONG PHAT SINH TRUOC KY VAO SO DU DAU KY. `dauKy` lay tu cau hinh chi la so du o moc
     BAN DAU (ngay khai bao he thong), KHONG phai so du dau cua ky nguoi dung chon. Hien thang no
     khi loc ky la so du cuoi ky SAI het — va sai AM THAM, nhin bang van thay hop ly.
         so du dau ky = dauKyGoc + (thu - chi) cua MOI phieu truoc tuNgay

     ⚠️ So sanh ngay bang chuoi 'YYYY-MM-DD' (ngayCuaDong), KHONG dung new Date(...) roi so: cot Ngay
     la DATE, Date() se gan mui gio may chu vao va phieu ngay dau/cuoi ky co the roi nham ben.
     Cung ly do da ghi o feedback "Ngay theo GIO VN, khong toISOString()".
     ================================================================================================ */
  const ngayHopLe = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  const tuNgay = ngayHopLe(opt.tuNgay);
  const denNgay = ngayHopLe(opt.denNgay);
  const ngayCuaDong = (r) => {
    const d = r.Ngay instanceof Date ? r.Ngay : new Date(r.Ngay);
    if (isNaN(d)) return '';
    const h = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${h(d.getMonth() + 1)}-${h(d.getDate())}`;
  };

  const dauKyGoc = dauKy;
  let truocKy = 0;
  const rows = [];
  tatCa.forEach(r => {
    const n = ngayCuaDong(r);
    if (tuNgay && n && n < tuNgay) { truocKy += so(r.Thu) - so(r.Chi); return; }
    if (denNgay && n && n > denNgay) return;            // ngoai ky, khong tinh vao dau ky lan trong ky
    rows.push(r);
  });
  dauKy = Math.round((dauKyGoc + truocKy) * 100) / 100;

  let luy = dauKy;
  let tongThu = 0, tongChi = 0;
  rows.forEach(r => {
    tongThu += so(r.Thu); tongChi += so(r.Chi);
    luy += so(r.Thu) - so(r.Chi);
    r.SoDu = Math.round(luy * 100) / 100;
  });
  /* v7.80 — NGÀY MỚI NHẤT LÊN ĐẦU. Ba sổ còn lại của phân hệ này (công nợ khách / NCC / nhà gia
     công) đã `rows.slice().reverse()` từ trước; RIÊNG sổ quỹ bị sót — đúng lỗi Nguyen báo.
     ⚠️ Vẫn phải sắp TĂNG rồi cộng `SoDu` xong MỚI đảo: `SoDu` là số dư lũy kế, đổi `.sort` sang
     giảm là mỗi dòng ra một con số vô nghĩa. Đảo bằng `.slice()` để không sửa mảng đang cộng dở —
     dùng đúng cách của 3 sổ kia cho khỏi lệch lối làm. */
  /* v8.72: tra them tuNgay/denNgay + tong thu/chi trong ky de ban XEM va ban EXCEL in cung mot bo so.
     `dauKy` nay la SO DU DAU CUA KY DANG XEM (da cong phat sinh truoc ky), khong con la so du goc. */
  return {
    ten, dauKy, dauKyGoc, tuNgay, denNgay,
    tongThu: Math.round(tongThu * 100) / 100,
    tongChi: Math.round(tongChi * 100) / 100,
    rows: rows.slice().reverse(), soDu: Math.round(luy * 100) / 100
  };
}

router.get('/soquy/chitiet', requireAuth, requirePermission('SOQUY', 'view'), requireChucNang('SOQUY', 'soquy'), async (req, res) => {
  try {
    const pool = await getPool();
    res.json({ success: true, data: await duLieuSoQuy(pool, {
      loai: req.query.loai, taiKhoanNHID: req.query.taiKhoanNHID,
      tuNgay: req.query.tuNgay, denNgay: req.query.denNgay
    }) });
  } catch (err) {
    console.error('[congno GET /soquy/chitiet]', err);
    res.status(400).json({ success: false, message: 'Lỗi khi dựng sổ quỹ: ' + err.message });
  }
});

/* ================================================================================================
   7b. CONG NO NHA GIA CONG / IN THEU   (v7.53, migration_v691)
   ------------------------------------------------------------------------------------------------
   PHAI TRA lay tu CHINH so lieu Bang luong gia cong / in theu (utils/luongGiaCongInThe.js):
       SL NHAN x don gia hang muc.  MOC = da NHAN hang ve (nguoi dung da chot).
   ⚠️ KHONG viet lai cau SQL tinh tien o day. Bang luong va So cong no phai ra CUNG MOT con so; hai
   ban song song la som muon lech va khong ai biet ben nao dung (bai hoc v6.47).

   DA TRA  = PhieuChi co LoaiDoiTuong = N'NhaGiaCong' (bang PhieuChi da co NhaGiaCongID tu dau).
   DIEU CHINH = CongNoDieuChinh.NhaGiaCongID (cot moi cua migration_v691).

   GOP THEO NHA (nguoi dung da chot): mot nha co the lam CA gia cong VA in theu — hai viec dung chung
   bang danh muc `NhaGiaCong`, va phieu chi cung chi co MOT loai doi tuong 'NhaGiaCong'. Tach hai so du
   thi tien chi phai tu phan bo cho tung ben — khong co du lieu nao noi phan bo the nao.
   ================================================================================================ */
/* v9.65: `denNgay` tuy chon -> so du tinh den ngay. Dong gia cong / in theu loc theo r.Ngay (= qc.NgayQC,
   cung moc voi soChiTietNhaGiaCong()) bang chuoi YYYY-MM-DD dung local (khong toISOString). */
function ngayLocal(v) {
  const d = v instanceof Date ? v : new Date(v);
  if (isNaN(d)) return '';
  const h = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${h(d.getMonth() + 1)}-${h(d.getDate())}`;
}
async function congNoNhaGiaCong(pool, denNgay) {
  const den = ngayDen(denNgay);
  const dk = (cot) => den ? ` AND ${cot} <= @den` : '';
  const trongMoc = r => !den || !ngayLocal(r.Ngay) || ngayLocal(r.Ngay) <= den;
  const gc = (await loadGiaCong(pool, sql)).filter(trongMoc);      // khong truyen ky -> LAY TAT CA (cong no la luy ke)
  const it = (await loadInThe(pool, sql)).filter(trongMoc);
  const chi = (await rqDen(pool, den).query(`
    SELECT NhaGiaCongID, SUM(SoTien) AS Tien, COUNT(*) AS SoPhieu FROM PhieuChi
    WHERE LoaiDoiTuong = N'NhaGiaCong' AND NhaGiaCongID IS NOT NULL${dk('NgayChi')}
    GROUP BY NhaGiaCongID`)).recordset;
  /* Cot NhaGiaCongID cua CongNoDieuChinh den tu migration_v691 -> do cot, chua chay thi coi nhu chua
     co dieu chinh nao (khong lam sap ca man hinh). */
  const coDC = await coCot(pool, 'CongNoDieuChinh', 'NhaGiaCongID');
  const dc = coDC ? (await rqDen(pool, den).query(`
    SELECT NhaGiaCongID, SUM(SoTien) AS Tien FROM CongNoDieuChinh
    WHERE LoaiDoiTuong = N'NhaGiaCong' AND NhaGiaCongID IS NOT NULL${dk('Ngay')}
    GROUP BY NhaGiaCongID`)).recordset : [];

  const nha = (await pool.request().query('SELECT NhaGiaCongID, TenNha FROM NhaGiaCong')).recordset;
  const map = new Map();
  const lay = (id, ten) => {
    if (!map.has(id)) {
      map.set(id, {
        NhaGiaCongID: id, TenNha: ten || '', TienGiaCong: 0, TienInThe: 0,
        SoLuongGiaCong: 0, SoLuongInThe: 0, DieuChinh: 0, DaTra: 0, SoPhieuChi: 0
      });
    }
    const g = map.get(id);
    if (!g.TenNha && ten) g.TenNha = ten;
    return g;
  };
  gc.forEach(r => { const g = lay(r.NhaGiaCongID, r.TenNha); g.TienGiaCong += so(r.ThanhTien); g.SoLuongGiaCong += so(r.SoLuongNhan); });
  it.forEach(r => { const g = lay(r.NhaGiaCongID, r.TenNha); g.TienInThe += so(r.ThanhTien); g.SoLuongInThe += so(r.SoLuongNhan); });
  chi.forEach(r => { const g = lay(r.NhaGiaCongID, null); g.DaTra += so(r.Tien); g.SoPhieuChi += Number(r.SoPhieu) || 0; });
  dc.forEach(r => { const g = lay(r.NhaGiaCongID, null); g.DieuChinh += so(r.Tien); });
  /* Ten nha: dong den tu phieu chi/dieu chinh khong mang ten -> lay tu danh muc. */
  const tenTheoId = new Map(nha.map(n => [n.NhaGiaCongID, n.TenNha]));
  const rows = [...map.values()].map(g => {
    if (!g.TenNha) g.TenNha = tenTheoId.get(g.NhaGiaCongID) || '';
    g.PhaiTra = lam2(g.TienGiaCong + g.TienInThe + g.DieuChinh);
    g.TienGiaCong = lam2(g.TienGiaCong);
    g.TienInThe = lam2(g.TienInThe);
    g.DieuChinh = lam2(g.DieuChinh);
    g.DaTra = lam2(g.DaTra);
    g.ConNo = lam2(g.PhaiTra - g.DaTra);
    return g;
  });
  /* Bo cac nha khong co phat sinh gi (0 het) — danh sach dai vo ich. */
  return rows.filter(r => r.PhaiTra || r.DaTra)
    .sort((a, b) => String(a.TenNha).localeCompare(String(b.TenNha), 'vi'));
}
router.get('/congnogiacong', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnogiacong'), async (req, res) => {
  const pool = await getPool();
  const den = ngayDen(req.query.denNgay);   // v9.65
  res.json({ success: true, data: await congNoNhaGiaCong(pool, den), denNgay: den || null });
});

/* ================================================================================================
   So chi tiet cua MOT nha: tung dong gia cong / in theu + phieu chi + dieu chinh, luy ke theo ngay.

   v8.72 — THEM LOC THEO KY, KIEU SO KE TOAN (Nguyen chot 2026-10-07).
   Khong truyen ky -> giu Y NGUYEN hanh vi cu (toan bo luy ke), nen moi cho dang goi ham nay
   (bang tong hop, xuat Excel cu) khong doi mot so nao.

   🔴 CONG NO LA LUY KE. Loc ky ma chi lay phat sinh trong ky thi cot "con no" SAI — thieu phan no
   tu truoc ky. Vi vay phai theo mau SO KE TOAN: du dau ky (= cong don MOI dong truoc tuNgay)
   + phat sinh trong ky + du cuoi ky. Cung luat voi duLieuSoQuy() va duLieuSoKeToan() cua KH/NCC,
   de ba man doi chieu duoc voi nhau.
   ================================================================================================ */
async function soChiTietNhaGiaCong(pool, id, opt) {
  opt = opt || {};
  const gc = (await loadGiaCong(pool, sql)).filter(r => String(r.NhaGiaCongID) === String(id));
  const it = (await loadInThe(pool, sql)).filter(r => String(r.NhaGiaCongID) === String(id));
  const dongGC = gc.map(r => ({
    Ngay: r.Ngay, SoPhieu: r.MaDH || '', Loai: 'Gia công',
    PhatSinh: so(r.ThanhTien), ThanhToan: 0,
    /* v10.86a: lệnh giao gia công trọn gói tính theo SL NHẬP KHO, không phải SL nhận ở Nhận gia
       công (lệnh đó không đi qua công đoạn NGC). Ghi đúng tên con số, kẻo kế toán đi tìm "SL nhận"
       ở màn Nhận gia công và không thấy đâu. */
    DienGiai: [r.TenHangMuc, r.TenSanPham,
      `${Number(r.LaGiaoTronGoi) === 1 ? 'SL nhập kho' : 'SL nhận'} ${so(r.SoLuongNhan)} × ${so(r.DonGia)}`
    ].filter(Boolean).join(' · '),
    /* KHONG co CtLoai/CtID: day khong phai chung tu rieng, no la dong ghi nhan tren LENH SX.
       Dat CtLoai bua se lam o so phieu bam duoc roi bao "khong mo duoc chung tu". */
    CtLoai: null, CtID: null
  }));
  const dongIT = it.map(r => ({
    Ngay: r.Ngay, SoPhieu: r.MaDH || '', Loai: 'In thêu',
    PhatSinh: so(r.ThanhTien), ThanhToan: 0,
    DienGiai: [r.HangMucInThe, r.TenSanPham, `SL nhận ${so(r.SoLuongNhan)} × ${so(r.DonGia)}`].filter(Boolean).join(' · ')
      + (Number(r.ThieuDonGia) === 1 ? ' — ⚠️ THIẾU ĐƠN GIÁ hạng mục' : ''),
    CtLoai: null, CtID: null
  }));
  const chi = (await pool.request().input('id', sql.Int, id).query(`
    SELECT NgayChi AS Ngay, SoPhieu, 0 AS PhatSinh, SoTien AS ThanhToan, N'Phiếu chi' AS Loai, DienGiai,
           N'PC' AS CtLoai, PhieuChiID AS CtID
    FROM PhieuChi WHERE LoaiDoiTuong = N'NhaGiaCong' AND NhaGiaCongID = @id`)).recordset;
  const coDC = await coCot(pool, 'CongNoDieuChinh', 'NhaGiaCongID');
  const dc = coDC ? (await pool.request().input('id', sql.Int, id).query(`
    SELECT Ngay, N'' AS SoPhieu, SoTien AS PhatSinh, 0 AS ThanhToan, N'Điều chỉnh' AS Loai, DienGiai,
           NULL AS CtLoai, NULL AS CtID
    FROM CongNoDieuChinh WHERE LoaiDoiTuong = N'NhaGiaCong' AND NhaGiaCongID = @id`)).recordset : [];

  const tatCa = [...dongGC, ...dongIT, ...chi, ...dc].sort((a, b) => new Date(a.Ngay) - new Date(b.Ngay));

  /* ⚠️ So sanh ngay bang chuoi 'YYYY-MM-DD', KHONG dung new Date(...) roi so: cot Ngay la DATE,
     Date() se gan mui gio may chu vao va phieu ngay dau/cuoi ky co the roi nham ben ky. */
  const ngayHopLe = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  const tuNgay = ngayHopLe(opt.tuNgay);
  const denNgay = ngayHopLe(opt.denNgay);
  const ngayCuaDong = (r) => {
    const d = r.Ngay instanceof Date ? r.Ngay : new Date(r.Ngay);
    if (isNaN(d)) return '';
    const h = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${h(d.getMonth() + 1)}-${h(d.getDate())}`;
  };

  let duDau = 0, tongPhatSinh = 0, tongThanhToan = 0;
  const rows = [];
  tatCa.forEach(r => {
    const n = ngayCuaDong(r);
    if (tuNgay && n && n < tuNgay) { duDau += so(r.PhatSinh) - so(r.ThanhToan); return; }
    if (denNgay && n && n > denNgay) return;
    rows.push(r);
  });
  duDau = lam2(duDau);

  let luy = duDau;
  rows.forEach(r => {
    tongPhatSinh += so(r.PhatSinh); tongThanhToan += so(r.ThanhToan);
    luy += so(r.PhatSinh) - so(r.ThanhToan);
    r.LuyKe = lam2(luy);
  });
  const ten = (await pool.request().input('id', sql.Int, id)
    .query('SELECT TenNha FROM NhaGiaCong WHERE NhaGiaCongID=@id')).recordset[0] || {};
  return {
    nhaGiaCongId: Number(id), tenNha: ten.TenNha || '',
    tuNgay, denNgay, duDau,
    tongPhatSinh: lam2(tongPhatSinh), tongThanhToan: lam2(tongThanhToan),
    rows: rows.slice().reverse(), conNo: lam2(luy)
  };
}
router.get('/congnogiacong/chitiet', requireAuth, requirePermission('CONGNO', 'view'), requireChucNang('CONGNO', 'congnogiacong'), async (req, res) => {
  const pool = await getPool();
  const id = parseInt(req.query.nhaGiaCongId, 10);
  if (!id) return res.status(400).json({ success: false, message: 'Thiếu nhà gia công.' });
  // v8.72: nhan them ky; khong truyen thi ham tra toan bo luy ke y nhu truoc.
  res.json({ success: true, data: await soChiTietNhaGiaCong(pool, id,
    { tuNgay: req.query.tuNgay, denNgay: req.query.denNgay }) });
});

/* ================================================================================================
   v6.55 — XEM CHI TIET 1 CHUNG TU TU SO CONG NO
   ------------------------------------------------------------------------------------------------
   Tra ve { tieuDe, header, dong[] }; phieu thu/chi khong co dong nen dong = [].
   Quyen: chi can CONGNO/view — nguoi xem so cong no phai xem duoc chung tu tao ra so do, khong the
   bat ho phai co them quyen cua phan he Kho vai / Phu kien.

   v8.77 — PHAN DOC da chuyen sang utils/chungTu.js vi Bao cao kinh doanh cung can dung no, ma hai
   man hinh khong the dung chung route (quyen khac nhau: CONGNO/view vs BAOCAO/view). Route nay gio
   chi lam mot viec: gate quyen roi goi docChungTu(). Them loai chung tu moi thi sua utils/chungTu.js,
   KHONG sua o day — sua mot ben la lech ngay.
   ================================================================================================ */
router.get('/chungtu', requireAuth, requirePermissionAny(['CONGNO', 'SOQUY'], 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const kq = await docChungTu(pool, req.query.loai, req.query.id);
    if (kq.status) return res.status(kq.status).json({ success: false, message: kq.message });
    return res.json({ success: true, data: kq.data });
  } catch (err) {
    console.error('[congno GET /chungtu] ', err);
    return res.status(400).json({ success: false, message: 'Lỗi khi đọc chứng từ: ' + err.message });
  }
});


/* ================================================================================================
   8. XUAT EXCEL cong no (KH hoac NCC) — 1 route dung chung
   ================================================================================================ */
/* v6.53: KE BANG + DINH DANG SO cho file Excel cong no.
   - Moi o tu dong tieu de cot tro xuong: vien mong 4 canh.
   - O co gia tri SO: numFmt '#,##0' -> Excel tu hien 1.234.567 theo dau phan cach cua may.
     KHONG tu noi chuoi "1.234.567" vao o, vi lam vay o thanh CHU: khong cong duoc, khong loc duoc,
     va cong thuc SUM o dong TONG se ra 0.
   - Cot dau (ten khach/NCC hoac Ngay) can trai, con lai theo mac dinh cua kieu du lieu. */
function ketBang(ws, soCot, tuDong) {
  const vien = { style: 'thin', color: { argb: 'FFBBBBBB' } };
  for (let d = tuDong; d <= ws.rowCount; d++) {
    const row = ws.getRow(d);
    for (let c = 1; c <= soCot; c++) {
      const o = row.getCell(c);
      o.border = { top: vien, left: vien, bottom: vien, right: vien };
      if (typeof o.value === 'number') o.numFmt = '#,##0';
      // O cong thuc (dong TONG) cung phai dinh dang, no khong phai kieu number luc ghi file.
      else if (o.value && typeof o.value === 'object' && o.value.formula) o.numFmt = '#,##0';
      o.alignment = { vertical: 'middle', wrapText: false };
    }
  }
  ws.getRow(tuDong).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
}

// v6.47: gui workbook ve trinh duyet (dung chung cho moi nhanh xuat cua route /export)
async function guiFile(res, wb, tenFile) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${tenFile}"`);
  await wb.xlsx.write(res);
  res.end();
}
/* v6.47: bo dau tieng Viet + ky tu la cho TEN FILE. Ten file co dau/khoang trang di qua header
   Content-Disposition hay bi trinh duyet cat hoac bien thanh ky tu la. */
function khongDau(s) {
  /* Dung new RegExp voi ma ̀-ͯ (vung dau thanh to hop) - viet toan ASCII, khong phu thuoc
     vao viec file duoc luu bang bang ma nao. Sau khi go dau xong thi moi ky tu khong phai chu/so
     deu doi thanh '_', nen chu Viet nao sot lai cung khong lam hong ten file. */
  const boDau = new RegExp('[\\u0300-\\u036f]', 'g');
  return String(s || '').normalize('NFD').replace(boDau, '')
    .replace(new RegExp('đ', 'g'), 'd').replace(new RegExp('Đ', 'g'), 'D')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'cong_no';
}


/* ================================================================================================
   v7.32 — BA SHEET CHUNG TU KEM THEO FILE CONG NO
   Yeu cau: "xuat chi tiet cong no ra excel: chi tiet phieu ban hang, phieu thu, phieu chi".
   So chi tiet cong no chi co MOT DONG cho moi phieu (so phieu + so tien) — ke toan doi chieu voi
   khach thi can biet phieu do gom nhung mat hang nao, thu bang hinh thuc gi, chi cho viec gi.
   Nen file Excel cong no gio kem THEM cac sheet:
       "CT phiếu bán hàng"  -> MOI DONG HANG cua tung phieu (ma hang, mau, SL, gia, thanh tien)
       "Phiếu thu"          -> tung phieu thu (hinh thuc, tai khoan, gan phieu ban hang nao)
       "Phiếu chi"          -> tung phieu chi (cho NCC / chi khac)
   Loc theo DUNG doi tuong dang xem (1 khach / 1 NCC) hoac lay tat ca khi xuat tong hop — cung mot
   ham, khong viet hai ban.
   ================================================================================================ */
/* v10.43: + `denNgay` (YYYY-MM-DD, tuỳ chọn) — file công nợ "đến ngày" gửi khách qua Zalo chỉ kèm chứng từ tới ngày đó.
   Không truyền = toàn bộ như trước (mọi nút cũ không đổi). */
async function sheetChiTietPBH(pool, wb, tienIch, khach, denNgay) {
  const { dauTrang, dongTieuDeCot, ketBang, ngayVN } = tienIch;
  const cCT = await tapCot(pool, 'PhieuBanHangChiTiet');
  const cP = await tapCot(pool, 'PhieuBanHang');
  const rq = pool.request();
  if (khach) rq.input('k', sql.NVarChar, khach);
  const den = /^\d{4}-\d{2}-\d{2}$/.test(String(denNgay || '')) ? String(denNgay) : '';
  if (den) rq.input('den', sql.Date, den);
  const rows = (await rq.query(`
    SELECT p.SoPhieu, p.NgayBan, p.TenKhach,
           h.MaHang, h.TenHang, ms.TenMau,
           ${cotAT(cCT, 'ct', 'SoLuong', 'DECIMAL(14,2)')},
           ${cotAT(cCT, 'ct', 'DonVi', 'NVARCHAR(30)')},
           ${cotAT(cCT, 'ct', 'SoLuongCai', 'INT')},
           ${cotAT(cCT, 'ct', 'GiaBanLe', 'DECIMAL(14,2)')},
           ${cotAT(cCT, 'ct', 'PhanTramCKShop', 'DECIMAL(5,2)')},
           ${cotAT(cCT, 'ct', 'GiaBan', 'DECIMAL(14,2)')},
           ${cotAT(cCT, 'ct', 'ThanhTien', 'DECIMAL(18,2)')}
    FROM PhieuBanHangChiTiet ct
    JOIN PhieuBanHang p ON p.PhieuBHID = ct.PhieuBHID
    JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
    LEFT JOIN MauSac ms ON ms.MauSacID = ${cCT.has('MauSacID') ? 'ct.MauSacID' : 'NULL'}
    WHERE ${cP.has('TrangThai') ? "p.TrangThai <> N'Đã hủy'" : '1 = 1'}
      ${khach ? 'AND LTRIM(RTRIM(p.TenKhach)) = @k' : ''}
      ${den ? 'AND p.NgayBan <= @den' : ''}
    ORDER BY p.NgayBan DESC, p.PhieuBHID DESC, ct.ID`)).recordset;
  const ws = wb.addWorksheet('CT phiếu bán hàng');
  const cot = [
    { header: 'Số phiếu', key: 'SoPhieu', width: 14 },
    { header: 'Ngày', key: 'Ngay', width: 11 },
    ...(khach ? [] : [{ header: 'Khách hàng', key: 'TenKhach', width: 26 }]),
    { header: 'Mã hàng', key: 'MaHang', width: 14 },
    { header: 'Tên hàng', key: 'TenHang', width: 34 },
    { header: 'Màu', key: 'TenMau', width: 16 },
    { header: 'SL', key: 'SoLuong', width: 8 },
    { header: 'ĐVT', key: 'DonVi', width: 8 },
    { header: 'SL (cái)', key: 'SoLuongCai', width: 9 },
    { header: 'Giá bán lẻ', key: 'GiaBanLe', width: 13 },
    { header: '% CK shop', key: 'CK', width: 10 },
    { header: 'Giá bán', key: 'GiaBan', width: 13 },
    { header: 'Thành tiền', key: 'ThanhTien', width: 15 }
  ];
  dauTrang(ws, cot.length, 'CHI TIẾT PHIẾU BÁN HÀNG', khach ? ['Khách hàng: ' + khach, den ? 'Đến ngày: ' + ngayVN(den) : null] : null);
  const dongTD = dongTieuDeCot(ws, cot).number;
  rows.forEach(r => ws.addRow({
    SoPhieu: r.SoPhieu, Ngay: ngayVN(r.NgayBan), TenKhach: r.TenKhach,
    MaHang: r.MaHang, TenHang: r.TenHang, TenMau: r.TenMau || '',
    SoLuong: so(r.SoLuong), DonVi: r.DonVi || '', SoLuongCai: so(r.SoLuongCai),
    GiaBanLe: so(r.GiaBanLe), CK: so(r.PhanTramCKShop), GiaBan: so(r.GiaBan), ThanhTien: so(r.ThanhTien)
  }));
  if (rows.length) {
    const t = ws.addRow({ TenHang: 'TỔNG CỘNG', ThanhTien: rows.reduce((a, r) => a + so(r.ThanhTien), 0) });
    t.font = { bold: true };
  } else ws.addRow(['(không có dòng hàng nào)']);
  ketBang(ws, cot.length, dongTD);
}

async function sheetPhieuThu(pool, wb, tienIch, khach, denNgay) {   // v10.43: + denNgay tuỳ chọn (xem sheetChiTietPBH)
  const { dauTrang, dongTieuDeCot, ketBang, ngayVN } = tienIch;
  const cT = await tapCot(pool, 'PhieuThu');
  const cTK = await tapCot(pool, 'DanhMucTaiKhoan');
  const rq = pool.request();
  if (khach) rq.input('k', sql.NVarChar, khach);
  const den = /^\d{4}-\d{2}-\d{2}$/.test(String(denNgay || '')) && cT.has('NgayThu') ? String(denNgay) : '';
  if (den) rq.input('den', sql.Date, den);
  /* Moi cot deu qua cotAT(): thieu cot nao thi o do trong, KHONG lam vo ca file. */
  const rows = (await rq.query(`
    SELECT ${cotAT(cT, 't', 'SoPhieu', 'NVARCHAR(30)')},
           ${cotAT(cT, 't', 'NgayThu', 'DATE')},
           ${cotAT(cT, 't', 'LoaiDoiTuong', 'NVARCHAR(30)')},
           ${cotAT(cT, 't', 'TenDoiTuong', 'NVARCHAR(150)')},
           ${cotAT(cT, 't', 'SoTien', 'DECIMAL(18,2)')},
           ${cotAT(cT, 't', 'HinhThuc', 'NVARCHAR(30)')},
           ${cotAT(cT, 't', 'DienGiai', 'NVARCHAR(500)')},
           ${cotAT(cTK, 'tk', 'MaTK', 'NVARCHAR(30)')},
           ${cotAT(cTK, 'tk', 'TenTK', 'NVARCHAR(150)')},
           p.SoPhieu AS SoPhieuBH, u.HoTen AS NguoiTao,
           ${/* v7.83: phieu chi di kem cua phieu thu CHUYEN THANG (v6.54). Do cot nhu moi cot khac. */''}
           ${cT.has('PhieuChiKemID') ? 'pc.SoPhieu AS SoPhieuChiKem' : "CAST(NULL AS NVARCHAR(30)) AS SoPhieuChiKem"}
    FROM PhieuThu t
    LEFT JOIN DanhMucTaiKhoan tk ON tk.TaiKhoanID = t.TaiKhoanID
    LEFT JOIN PhieuBanHang p ON p.PhieuBHID = ${cT.has('PhieuBHID') ? 't.PhieuBHID' : 'NULL'}
    ${cT.has('PhieuChiKemID') ? 'LEFT JOIN PhieuChi pc ON pc.PhieuChiID = t.PhieuChiKemID' : ''}
    LEFT JOIN Users u ON u.UserID = ${cT.has('NguoiTaoID') ? 't.NguoiTaoID' : 'NULL'}
    ${khach ? "WHERE t.LoaiDoiTuong = N'KhachHang' AND LTRIM(RTRIM(ISNULL(t.TenDoiTuong,''))) = @k" + (den ? ' AND t.NgayThu <= @den' : '') : (den ? 'WHERE t.NgayThu <= @den' : '')}
    ORDER BY ${cT.has('NgayThu') ? 't.NgayThu DESC,' : ''} t.PhieuThuID DESC`)).recordset;
  const ws = wb.addWorksheet('Phiếu thu');
  const cot = [
    { header: 'Số phiếu', key: 'SoPhieu', width: 14 },
    { header: 'Ngày thu', key: 'Ngay', width: 11 },
    ...(khach ? [] : [{ header: 'Đối tượng', key: 'TenDoiTuong', width: 26 },
                      { header: 'Loại đối tượng', key: 'LoaiDoiTuong', width: 14 }]),
    { header: 'Số tiền', key: 'SoTien', width: 16 },
    { header: 'Hình thức', key: 'HinhThuc', width: 14 },
    { header: 'Tài khoản', key: 'TenTaiKhoan', width: 22 },
    { header: 'Thu cho phiếu BH', key: 'SoPhieuBH', width: 16 },
    { header: 'Phiếu chi kèm', key: 'SoPhieuChiKem', width: 15 },
    { header: 'Diễn giải', key: 'DienGiai', width: 34 },
    { header: 'Người lập', key: 'NguoiTao', width: 16 }
  ];
  dauTrang(ws, cot.length, 'CHI TIẾT PHIẾU THU', khach ? ['Khách hàng: ' + khach, den ? 'Đến ngày: ' + ngayVN(den) : null] : null);
  const dongTD = dongTieuDeCot(ws, cot).number;
  rows.forEach(r => ws.addRow({
    SoPhieu: r.SoPhieu, Ngay: ngayVN(r.NgayThu), TenDoiTuong: r.TenDoiTuong || '',
    LoaiDoiTuong: r.LoaiDoiTuong || '', SoTien: so(r.SoTien), HinhThuc: r.HinhThuc || '',
    TenTaiKhoan: [r.MaTK, r.TenTK].filter(Boolean).join(' - '), SoPhieuBH: r.SoPhieuBH || '',
    SoPhieuChiKem: r.SoPhieuChiKem || '', DienGiai: r.DienGiai || '',
    NguoiTao: r.NguoiTao || ''
  }));
  if (rows.length) {
    const t = ws.addRow({ HinhThuc: 'TỔNG THU', SoTien: rows.reduce((a, r) => a + so(r.SoTien), 0) });
    t.font = { bold: true };
  } else ws.addRow(['(không có phiếu thu nào)']);
  ketBang(ws, cot.length, dongTD);
}

/* v7.54: + tham so `nhaGiaCongId` de sheet nay loc duoc phieu chi cua NHA GIA CONG (tab cong no
   gia cong / in theu). Mot ham cho ca hai loai doi tuong; viet sheet thu hai la hai dinh dang phieu
   chi khac nhau trong cung mot he thong. */
async function sheetPhieuChi(pool, wb, tienIch, nccId, nhaGiaCongId) {
  const { dauTrang, dongTieuDeCot, ketBang, ngayVN } = tienIch;
  const cC = await tapCot(pool, 'PhieuChi');
  const cTK = await tapCot(pool, 'DanhMucTaiKhoan');
  const rq = pool.request();
  if (nccId) rq.input('n', sql.Int, nccId);
  if (nhaGiaCongId) rq.input('ngc', sql.Int, nhaGiaCongId);
  /* Cot NhaGiaCongID cua PhieuChi co tu dau, nhung van do de dong bo voi cach lam cua ca file. */
  const locNGC = nhaGiaCongId && cC.has('NhaGiaCongID');
  const rows = (await rq.query(`
    SELECT ${cotAT(cC, 'c', 'SoPhieu', 'NVARCHAR(30)')},
           ${cotAT(cC, 'c', 'NgayChi', 'DATE')},
           ${cotAT(cC, 'c', 'LoaiDoiTuong', 'NVARCHAR(30)')},
           ${cotAT(cC, 'c', 'SoTien', 'DECIMAL(18,2)')},
           ${cotAT(cC, 'c', 'HinhThuc', 'NVARCHAR(30)')},
           ${cotAT(cC, 'c', 'DienGiai', 'NVARCHAR(500)')},
           ${cotAT(cC, 'c', 'LoaiPhieu', 'NVARCHAR(30)')},
           ${cotAT(cTK, 'tk', 'MaTK', 'NVARCHAR(30)')},
           ${cotAT(cTK, 'tk', 'TenTK', 'NVARCHAR(150)')},
           ncc.TenNCC, ${cC.has('NhaGiaCongID') ? 'ngc.TenNha AS TenNhaGiaCong' : "CAST(NULL AS NVARCHAR(150)) AS TenNhaGiaCong"}, u.HoTen AS NguoiTao,
           ${/* v7.83: chieu nguoc — phieu thu da sinh ra phieu chi nay (cap chuyen thang v6.54). */''}
           ${cC.has('PhieuThuKemID') ? 'pt.SoPhieu AS SoPhieuThuKem' : "CAST(NULL AS NVARCHAR(30)) AS SoPhieuThuKem"}
    FROM PhieuChi c
    LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = ${cC.has('NCC_ID') ? 'c.NCC_ID' : 'NULL'}
    ${cC.has('NhaGiaCongID') ? 'LEFT JOIN NhaGiaCong ngc ON ngc.NhaGiaCongID = c.NhaGiaCongID' : ''}
    ${cC.has('PhieuThuKemID') ? 'LEFT JOIN PhieuThu pt ON pt.PhieuThuID = c.PhieuThuKemID' : ''}
    LEFT JOIN DanhMucTaiKhoan tk ON tk.TaiKhoanID = c.TaiKhoanID
    LEFT JOIN Users u ON u.UserID = ${cC.has('NguoiTaoID') ? 'c.NguoiTaoID' : 'NULL'}
    ${locNGC ? 'WHERE c.NhaGiaCongID = @ngc' : (nccId ? 'WHERE c.NCC_ID = @n' : '')}
    ORDER BY ${cC.has('NgayChi') ? 'c.NgayChi DESC,' : ''} c.PhieuChiID DESC`)).recordset;
  const ws = wb.addWorksheet('Phiếu chi');
  const cot = [
    { header: 'Số phiếu', key: 'SoPhieu', width: 14 },
    { header: 'Ngày chi', key: 'Ngay', width: 11 },
    ...((nccId || locNGC) ? [] : [{ header: 'Đối tượng', key: 'TenNCC', width: 26 },
                                 { header: 'Loại đối tượng', key: 'LoaiDoiTuong', width: 14 }]),
    { header: 'Số tiền', key: 'SoTien', width: 16 },
    { header: 'Hình thức', key: 'HinhThuc', width: 14 },
    { header: 'Tài khoản', key: 'TenTaiKhoan', width: 22 },
    { header: 'Loại phiếu', key: 'LoaiPhieu', width: 16 },
    { header: 'Phiếu thu kèm', key: 'SoPhieuThuKem', width: 15 },
    { header: 'Diễn giải', key: 'DienGiai', width: 34 },
    { header: 'Người lập', key: 'NguoiTao', width: 16 }
  ];
  dauTrang(ws, cot.length, 'CHI TIẾT PHIẾU CHI',
    locNGC ? 'Nhà gia công / in thêu: ' + ((rows[0] || {}).TenNhaGiaCong || '')
           : (nccId ? 'Nhà cung cấp: ' + ((rows[0] || {}).TenNCC || '') : null));
  const dongTD = dongTieuDeCot(ws, cot).number;
  rows.forEach(r => ws.addRow({
    /* Cot "Doi tuong" gom ca NCC va nha gia cong — mot phieu chi chi thuoc mot trong hai. */
    SoPhieu: r.SoPhieu, Ngay: ngayVN(r.NgayChi), TenNCC: r.TenNCC || r.TenNhaGiaCong || '',
    LoaiDoiTuong: r.LoaiDoiTuong || '', SoTien: so(r.SoTien), HinhThuc: r.HinhThuc || '',
    TenTaiKhoan: [r.MaTK, r.TenTK].filter(Boolean).join(' - '), LoaiPhieu: r.LoaiPhieu || '',
    SoPhieuThuKem: r.SoPhieuThuKem || '', DienGiai: r.DienGiai || '',
    NguoiTao: r.NguoiTao || ''
  }));
  if (rows.length) {
    const t = ws.addRow({ HinhThuc: 'TỔNG CHI', SoTien: rows.reduce((a, r) => a + so(r.SoTien), 0) });
    t.font = { bold: true };
  } else ws.addRow(['(không có phiếu chi nào)']);
  ketBang(ws, cot.length, dongTD);
}

/* ================================================================================================
   v7.34 — SO CHI TIET CONG NO THEO MAU SO KE TOAN (9 cot)
   ------------------------------------------------------------------------------------------------
   Nguoi dung dua mau "So chi tiet cong no" cua phan mem khac (2T Computer) va yeu cau xuat GIONG:

     Ma | Ngay | So | Dien giai | So luong | Don gia | Thanh tien | <cot no> | <cot co>
     ------------------------------------------------------------------------------------
     |    |    |  Du dau ky                                       |  261 735 200 |
     HD | 05/01 | 10 |                                            |    6 104 000 |
        |       |    |     Bo nu long khoa co quan  | 28 | 218 000 |  6 104 000  |   <- dong chi tiet
     PT | 07/01 | 13 | A Loi tt TM                                |              |  6 000 000
     ...
     |    |    |  Phat sinh trong ky                              | 1 350 480 810 | 1 410 918 884
     |    |    |  Du cuoi ky                                      |   201 297 126 |

   KHAC voi sheet "So chi tiet" cu (7 cot Ngay/Loai/So phieu/Phat sinh/Thanh toan/Luy ke/Dien giai):
     - Co DU DAU KY / PHAT SINH TRONG KY / DU CUOI KY theo mot KY (tu ngay - den ngay).
     - Duoi moi chung tu co cac DONG HANG (ten hang, SL, don gia, thanh tien) thut le.
     - Xep CU -> MOI (so ke toan doc tu tren xuong), nguoc voi man hinh xem.

   TEN 2 COT TIEN (yeu cau: "cho Ps no Ps co thay bang phieu thu phieu chi"):
     - Khach hang     : 'Bán hàng' | 'Phiếu thu'
     - Nha cung cap   : 'Mua hàng' | 'Phiếu chi'
   Dat ten theo CHUNG TU thuc su nam trong cot do. KHONG the de ca hai cot cua CUNG mot so la
   "Phieu thu" / "Phieu chi": tren so khach hang, cot dau chua PHIEU BAN HANG chu khong phai phieu
   chi -> ghi vay la sai chung tu.
   THU TU: cot 8 luon la HANG (lam tang no), cot 9 luon la TIEN (lam giam no) - GIONG NHAU o ca hai
   so. Ban dau tôi dao thu tu o so NCC theo quy uoc No/Co ke toan (Phieu chi | Mua hang), nhung nhu
   the hai so doc nguoc chieu nhau nen rat de nhin lan; nguoi dung da yeu cau doi lai.

   DUNG LAI soChiTietKH / soChiTietNCC — khong tinh lai cong no lan hai (mot nghiep vu = mot luong
   du lieu). Hai ban tinh song song chac chan se troi khoi nhau.
   ================================================================================================ */
/* ------------------------------------------------------------------------------------------------
   v7.34: DUA cac tien ich ve bang Excel LEN PHAM VI MODULE.
   Truoc day dauTrang / dongTieuDeCot / ngayVN nam BEN TRONG route /export, nen khong the kiem chung
   ham ve sheet ma khong goi ca route (can CSDL that). Nay taoTienIch() la mot ham dung chung: route
   goi, va utils/kiem_so_ke_toan.js cung goi -> kiem chung DUNG doan code se chay that.
   ------------------------------------------------------------------------------------------------ */
const CONG_TY = 'CÔNG TY TNHH THỜI TRANG MOYN';
const DIA_CHI = 'Thôn Đại tự, xã Hoài Đức, TP Hà Nội';
const hai = n => String(n).padStart(2, '0');
const ngayVN = d => { const x = new Date(d); return isNaN(x) ? '' : `${hai(x.getDate())}/${hai(x.getMonth() + 1)}/${x.getFullYear()}`; };
/* v6.52: DAU TRANG cho file Excel — ten cong ty, tieu de, ten doi tuong, ngay xuat.
   Dat TRUOC khi gan ws.columns thi header cua columns se de len dong 1; nen phai them cac dong nay
   roi moi tu tay ghi dong tieu de cot (xem dongTieuDeCot). */
function dauTrang(ws, soCot, tieuDe, doiTuong) {
  const gop = (giaTri, font) => {
    const r = ws.addRow([]);
    r.getCell(1).value = giaTri;
    if (font) r.getCell(1).font = font;
    r.getCell(1).alignment = { horizontal: 'center' };
    ws.mergeCells(r.number, 1, r.number, soCot);
    return r;
  };
  gop(CONG_TY, { bold: true, size: 13 });
  gop(DIA_CHI, { size: 10, color: { argb: 'FF444444' } });
  gop(tieuDe, { bold: true, size: 15 });
  /* v7.34: doiTuong nhan THEM dang MANG de ghi nhieu dong (ten doi tuong + ky bao cao). Truoc day
     chi nhan chuoi; noi '\n' vao mot o da gop KHONG xuong dong (o gop khong bat wrapText) nen ky
     bao cao bi mat hut. */
  (Array.isArray(doiTuong) ? doiTuong : [doiTuong]).filter(Boolean)
    .forEach((x, i) => gop(x, i === 0 ? { bold: true, size: 12 } : { size: 11 }));
  gop(`Ngày xuất: ${ngayVN(new Date())}`, { italic: true, size: 9, color: { argb: 'FF5F6368' } });
  ws.addRow([]);
}
// Ghi dong tieu de cot bang tay (khong dung ws.columns[].header vi header luon nam o DONG 1).
function dongTieuDeCot(ws, cot) {
  const r = ws.addRow(cot.map(c => c.header));
  r.font = { bold: true };
  cot.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; ws.getColumn(i + 1).key = c.key; });
  return r;
}
function taoTienIch() { return { dauTrang, dongTieuDeCot, ketBang, ngayVN }; }

/* Cot co the THIEU nhung can DOI TEN -> cotAT() khong dung duoc (no giu nguyen ten cot). */
function cotNhu(set, alias, ten, tenMoi, kieu) {
  return set.has(ten) ? `${alias}.${ten} AS ${tenMoi}` : `CAST(NULL AS ${kieu}) AS ${tenMoi}`;
}
async function coBang(pool, ten) {
  try {
    return (await pool.request().input('b', sql.NVarChar, ten)
      .query('SELECT OBJECT_ID(@b) AS c')).recordset[0].c != null;
  } catch (e) { return false; }
}
/* Ma viet tat o cot "Ma", dat theo mau nguoi dung dua (HD = hoa don ban hang, PT = phieu thu...).
   Co chu giai ngay duoi tieu de sheet nen nguoi doc khong phai doan. */
/* ⚠️ KHOA cua bang nay la chuoi `Loai` do soChiTietKH()/soChiTietNCC() sinh ra. Them mot nhan `Loai`
   moi o hai ham do ma quen them o day thi cot "Ma" cua dong do BO TRONG — moi dong khac deu co ma,
   rieng no trong, khong bao loi gi. (v8.78 them 'Thu lại từ NCC'.) */
const MA_CHUNG_TU = {
  'Phiếu bán hàng': 'HD', 'Phiếu thu': 'PT', 'Phiếu chi': 'PC',
  'Thu lại từ NCC': 'PT',
  'Phiếu nhập lại': 'NL', 'Điều chỉnh': 'DC',
  'Nhập vải': 'NV', 'Nhập phụ kiện': 'NPK', 'Nhập kho hàng hóa': 'NKH',
  'Trả vải NCC': 'TV', 'Trả phụ kiện NCC': 'TPK'
};
const CHU_GIAI_MA = 'HD = phiếu bán hàng · PT = phiếu thu · PC = phiếu chi · NL = phiếu nhập lại (khách trả hàng)'
  + ' · DC = điều chỉnh · NV = nhập vải · NPK = nhập phụ kiện · NKH = nhập kho hàng hóa · TV/TPK = trả hàng NCC';

/* Nap DONG HANG cua tung chung tu, tra ve Map 'CtLoai#CtID' -> [{Ten, SoLuong, DonVi, DonGia, ThanhTien}].
   Moi bang deu do bang OBJECT_ID va moi cot deu do sys.columns truoc khi dung: thieu bang/cot thi
   chung tu do khong co dong chi tiet, KHONG lam vo ca file xuat. */
async function dongHangTheoChungTu(pool, rows) {
  const nhom = new Map();
  rows.forEach(r => {
    const id = parseInt(r.CtID, 10);
    if (!r.CtLoai || !Number.isInteger(id)) return;
    if (!nhom.has(r.CtLoai)) nhom.set(r.CtLoai, new Set());
    nhom.get(r.CtLoai).add(id);
  });
  const kq = new Map();
  const dsId = loai => [...(nhom.get(loai) || [])];
  const nap = (loai, ds) => ds.forEach(x => {
    const k = loai + '#' + x.Id;
    if (!kq.has(k)) kq.set(k, []);
    kq.get(k).push({
      /* v8.05: + MaHang thanh CO T RIENG. Truoc day ma hang chi la PHUONG AN DU PHONG ben trong `Ten`
         (ISNULL(h.TenHang, h.MaHang)) nen chi hien khi ten hang bi TRONG — nhin so khong tra duoc ma.
         Chung tu khong phai hang hoa (phieu thu, nhap vai, nhap phu kien) de RONG: ma vai / ma phu
         kien la HE MA KHAC, don vao mot cot la nguoi doc tuong cung mot he. */
      MaHang: String(x.MaHang || '').trim(),
      Ten: String(x.Ten || '').trim(), SoLuong: so(x.SoLuong), DonVi: x.DonVi || '',
      DonGia: so(x.DonGia), ThanhTien: so(x.ThanhTien)
    });
  });
  const chay = async (sqlText) => (await pool.request().query(sqlText)).recordset;

  /* --- Phieu ban hang: SL theo CAI va don gia theo CAI, vi ThanhTien = GiaBan * SoLuongCai --- */
  const idPBH = dsId('PBH');
  if (idPBH.length) {
    const c = await tapCot(pool, 'PhieuBanHangChiTiet');
    const slCot = c.has('SoLuongCai') ? 'ct.SoLuongCai' : (c.has('SoLuong') ? 'ct.SoLuong' : 'CAST(NULL AS INT)');
    nap('PBH', await chay(`
      SELECT ct.PhieuBHID AS Id, h.MaHang AS MaHang,
             LTRIM(RTRIM(ISNULL(h.TenHang, h.MaHang) + ISNULL(N' - ' + ms.TenMau, ''))) AS Ten,
             ${slCot} AS SoLuong, N'Cái' AS DonVi,
             ${cotNhu(c, 'ct', 'GiaBan', 'DonGia', 'DECIMAL(14,2)')},
             ${cotNhu(c, 'ct', 'ThanhTien', 'ThanhTien', 'DECIMAL(18,2)')}
      FROM PhieuBanHangChiTiet ct
      JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
      LEFT JOIN MauSac ms ON ms.MauSacID = ${c.has('MauSacID') ? 'ct.MauSacID' : 'NULL'}
      WHERE ct.PhieuBHID IN (${idPBH.join(',')})
      ORDER BY ct.PhieuBHID, ct.ID`));
  }
  /* --- Phieu nhap lai (khach tra hang): cung hinh dang voi phieu ban hang --- */
  const idPNL = dsId('PNL');
  if (idPNL.length && await coBang(pool, 'PhieuNhapLaiChiTiet')) {
    const c = await tapCot(pool, 'PhieuNhapLaiChiTiet');
    const slCot = c.has('SoLuongCai') ? 'ct.SoLuongCai' : (c.has('SoLuong') ? 'ct.SoLuong' : 'CAST(NULL AS INT)');
    nap('PNL', await chay(`
      SELECT ct.PhieuNLID AS Id, h.MaHang AS MaHang,
             LTRIM(RTRIM(ISNULL(h.TenHang, h.MaHang) + ISNULL(N' - ' + ms.TenMau, ''))) AS Ten,
             ${slCot} AS SoLuong, N'Cái' AS DonVi,
             ${cotNhu(c, 'ct', 'GiaBan', 'DonGia', 'DECIMAL(14,2)')},
             ${cotNhu(c, 'ct', 'ThanhTien', 'ThanhTien', 'DECIMAL(18,2)')}
      FROM PhieuNhapLaiChiTiet ct
      JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
      LEFT JOIN MauSac ms ON ms.MauSacID = ${c.has('MauSacID') ? 'ct.MauSacID' : 'NULL'}
      WHERE ct.PhieuNLID IN (${idPNL.join(',')})
      ORDER BY ct.PhieuNLID, ct.ID`));
  }
  /* --- Nhap vai: tung CAY vai. Don gia lay DonGiaNhap cua chinh cay do - dung nguon voi congNoNCC(). */
  const idPNV = dsId('PNV');
  if (idPNV.length) {
    const c = await tapCot(pool, 'VaiCay');
    if (c.has('DonGiaNhap')) {
      nap('PNV', await chay(`
        SELECT vc.PhieuNhapID AS Id,
               LTRIM(RTRIM(ISNULL(lv.TenLoaiVai, v.MaVai) + ISNULL(N' - ' + ms.TenMau, '')
                     + N' · cây ' + vc.MaCay)) AS Ten,
               ${await bieuThucSoLuongTinhTien(pool, 'vc', 'pnv')} AS SoLuong,
               ${await bieuThucDonViSQL(pool, 'pnv')} AS DonVi, vc.DonGiaNhap AS DonGia,
               ${await bieuThucTienCay(pool, 'vc', 'pnv')} AS ThanhTien
        FROM VaiCay vc
        JOIN PhieuNhapVai pnv ON pnv.PhieuNhapID = vc.PhieuNhapID
        JOIN DanhMucVai v ON v.VaiID = vc.VaiID
        LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = v.LoaiVaiID
        LEFT JOIN MauSac ms ON ms.MauSacID = v.MauSacID
        WHERE vc.PhieuNhapID IN (${idPNV.join(',')})
        ORDER BY vc.PhieuNhapID, vc.CayID`));
    }
  }
  /* --- Nhap / tra phu kien: cung mot bang chi tiet, chi khac PhieuID --- */
  const idPK = [...dsId('PNPK'), ...dsId('PXPK')];
  if (idPK.length) {
    const c = await tapCot(pool, 'PhieuPhuKienChiTiet');
    if (c.has('DonGia')) {
      const ds = await chay(`
        SELECT ct.PhieuID AS Id,
               LTRIM(RTRIM(pk.TenPhuKien + ISNULL(N' (' + pk.Size + N')', ''))) AS Ten,
               ct.SoLuong, ${cotAT(c, 'ct', 'DonVi', 'NVARCHAR(30)')}, ct.DonGia,
               ISNULL(ct.SoLuong, 0) * ISNULL(ct.DonGia, 0) AS ThanhTien
        FROM PhieuPhuKienChiTiet ct
        JOIN DanhMucPhuKien pk ON pk.PhuKienID = ct.PhuKienID
        WHERE ct.PhieuID IN (${idPK.join(',')})
        ORDER BY ct.PhieuID, ct.ID`);
      /* Cung mot PhieuID co the la phieu NHAP hoac phieu XUAT tra NCC -> gan cho ca hai khoa, ben
         goi chi tra cuu dung khoa cua dong minh dang in nen khong the lan. */
      nap('PNPK', ds); nap('PXPK', ds);
    }
  }
  /* --- Nhap kho hang hoa tu NCC --- */
  const idNKH = dsId('PNKH');
  if (idNKH.length && await coBang(pool, 'PhieuNhapKhoHangChiTiet')) {
    const c = await tapCot(pool, 'PhieuNhapKhoHangChiTiet');
    nap('PNKH', await chay(`
      SELECT ct.PhieuNKID AS Id,
             LTRIM(RTRIM(ISNULL(h.TenHang, h.MaHang) + ISNULL(N' - ' + ms.TenMau, ''))) AS Ten,
             ${cotNhu(c, 'ct', 'SoLuong', 'SoLuong', 'DECIMAL(14,2)')},
             ${cotAT(c, 'ct', 'DonVi', 'NVARCHAR(30)')},
             ${cotNhu(c, 'ct', 'DonGia', 'DonGia', 'DECIMAL(14,2)')},
             ${cotNhu(c, 'ct', 'ThanhTien', 'ThanhTien', 'DECIMAL(18,2)')}
      FROM PhieuNhapKhoHangChiTiet ct
      JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
      LEFT JOIN MauSac ms ON ms.MauSacID = ${c.has('MauSacID') ? 'ct.MauSacID' : 'NULL'}
      WHERE ct.PhieuNKID IN (${idNKH.join(',')})
      ORDER BY ct.PhieuNKID, ct.ID`));
  }
  return kq;
}

/* Chia doi so tien cua mot dong so thanh (tang no / giam no).
   PhatSinh AM (phieu nhap lai, tra hang NCC, dieu chinh am) phai chay sang cot GIAM NO duoi dang so
   DUONG - de nguyen so am o cot tang no thi cot do vua cong vua tru, dong "Phat sinh trong ky" se ra
   con so khong doi chieu duoc voi bat ky chung tu nao.

   v8.78: THANH TOAN cung co the AM — phieu thu lai tu NCC (soChiTietNCC ghi ThanhToan = -SoTien).
   Ban cu chi xu ly PhatSinh am, nen so am do roi thang vao cot "Phieu chi" => cot do vua cong vua
   tru, Y HET lop loi ma doan tren mo ta, chi khac CHIEU. Nguy hiem o cho SO DU CUOI KY VAN DUNG
   (tangNo - giamNo tu triet tieu) nen canh bao "Lech" khong he no ra — sai im lang.
   Nay xu ly doi xung ca hai cot. */
function xeTien(r) {
  const ps = so(r.PhatSinh), tt = so(r.ThanhToan);
  return {
    tangNo: (ps > 0 ? ps : 0) + (tt < 0 ? -tt : 0),
    giamNo: (tt > 0 ? tt : 0) + (ps < 0 ? -ps : 0)
  };
}

/* Lay du lieu (can CSDL) roi giao cho veSoKeToan() ve ra sheet.
   Tach hai phan de VE duoc kiem chung bang du lieu gia, khong can CSDL that — bai hoc tu lan xuat
   Excel vo vi doan ten cot: node --check khong bat duoc loi logic bang bieu. */
async function sheetSoKeToan(pool, wb, tienIch, opt) {
  const laKH = opt.loai === 'kh';
  const d = laKH ? await soChiTietKH(pool, opt.ten) : await soChiTietNCC(pool, opt.nccId);
  const chiTiet = await dongHangTheoChungTu(pool, d.rows || []);
  return veSoKeToan(wb, tienIch, {
    laKH, tenDoiTuong: laKH ? opt.ten : (d.tenNCC || ''),
    rows: d.rows, chiTiet, tuNgay: opt.tuNgay, denNgay: opt.denNgay
  });
}

/* ================================================================================================
   v10.96 — TÓM TẮT CÔNG NỢ MỘT KHÁCH: MỘT CÔNG THỨC, MỌI NƠI DÙNG.

   Trước bản này bốn con số (tổng bán / điều chỉnh / đã thu / hàng trả lại) được viết HAI lần —
   một trong fileCongNoKhach() để dựng Excel, một trong GET /hoithoai/:tid/congno của zalocanhan.js
   để hiện "💰 Nợ:" cạnh tên khách. Bản này thêm đường thứ ba (ảnh công nợ gửi Zalo), mà ba bản
   chép tay của một công thức TIỀN thì sớm muộn lệch nhau (CLAUDE.md §0.2, và đúng bài học v10.66
   "một câu hỏi nghiệp vụ = một câu SQL, viết MỘT lần"). Nay gom về đây.

   `rows` phải là kết quả soChiTietKH (MỚI → CŨ, đã có cột LuyKe). KHÔNG tự truy vấn lại.
   ================================================================================================ */
function tomTatCongNoKH(rows, conNoDenNgay) {
  const ds = Array.isArray(rows) ? rows : [];
  const tongLoai = (loai, cotTien) => lam2(ds.filter(r => r.Loai === loai).reduce((s, r) => s + so(r[cotTien]), 0));
  /* Lũy kế theo tháng: duyệt CŨ → MỚI (ds đang MỚI → CŨ), lấy LuyKe của chứng từ cuối tháng. */
  const theoThang = new Map();
  ds.slice().reverse().forEach(r => {
    const x = new Date(r.Ngay); if (isNaN(x)) return;
    const k = `${x.getUTCFullYear()}-${hai(x.getUTCMonth() + 1)}`;
    if (!theoThang.has(k)) theoThang.set(k, { Thang: `${hai(x.getUTCMonth() + 1)}/${x.getUTCFullYear()}`, Tang: 0, Giam: 0, CuoiThang: 0 });
    const t = theoThang.get(k);
    const ps = so(r.PhatSinh);
    if (ps > 0) t.Tang += ps; else t.Giam += -ps;
    t.Giam += so(r.ThanhToan);
    t.CuoiThang = so(r.LuyKe);
  });
  return {
    ban: tongLoai('Phiếu bán hàng', 'PhatSinh'),
    dieuChinh: tongLoai('Điều chỉnh', 'PhatSinh'),
    daThu: tongLoai('Phiếu thu', 'ThanhToan'),
    traLai: -tongLoai('Phiếu nhập lại', 'PhatSinh'),
    conNo: lam2(conNoDenNgay),
    soChungTu: ds.length,
    theoThang: [...theoThang.values()].map(t => ({ Thang: t.Thang, Tang: lam2(t.Tang), Giam: lam2(t.Giam), CuoiThang: lam2(t.CuoiThang) }))
  };
}

/* v10.96 — DỮ LIỆU công nợ một khách cho màn Zalo dựng ẢNH (Nguyen 21/12: gửi ảnh chụp thay file Excel).
   Trả DỮ LIỆU chứ không trả HTML: phần chữ của khách (tên, số phiếu, diễn giải) phải đi qua
   escapeHtml của frontend như mọi màn khác — dựng HTML ở máy chủ là mở một đường chèn mã mới vào
   đúng chỗ trình duyệt gán innerHTML. Cùng nguồn soChiTietKH + tomTatCongNoKH với bản Excel nên
   ảnh và file không thể lệch số. */
async function soLieuCongNoKhach(pool, opt) {
  const ten = String((opt && opt.ten) || '').trim();
  if (!ten) throw new Error('Thiếu tên khách.');
  const denNgay = /^\d{4}-\d{2}-\d{2}$/.test(String((opt && opt.denNgay) || '')) ? String(opt.denNgay) : '';
  /* v11.59 (Nguyen 25/12: ảnh công nợ gửi Zalo "chọn thời gian từ ngày đến ngày"): + tuNgay. Cắt kỳ, dư đầu / cuối kỳ do soChiTietKH →
     catTheoKy (v8.87) — MỘT chỗ cắt cho màn Công nợ, sổ kế toán và ảnh Zalo. tu > den ⇒ catTheoKy ném lỗi nhập liệu (route trả 400). */
  const tuNgay = /^\d{4}-\d{2}-\d{2}$/.test(String((opt && opt.tuNgay) || '')) ? String(opt.tuNgay) : '';
  const kieu = (opt && opt.kieu) === 'tonghop' ? 'tonghop' : 'chitiet';
  const d = await soChiTietKH(pool, ten, tuNgay, denNgay);
  const rows = Array.isArray(d.rows) ? d.rows : [];
  const coKy = !!(tuNgay || denNgay);
  const t = tomTatCongNoKH(rows, coKy ? d.duCuoiKy : d.conNo);
  /* DATE qua useUTC = nửa đêm UTC ⇒ cắt chuỗi ISO là ĐÚNG ngày. KHÔNG dùng toLocaleDateString ở
     máy chủ (múi giờ tiến trình khác múi giờ người xem là lệch một ngày — bài học §5 về DATE). */
  const ngayChuoi = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10));
  /* 🔴 v11.05 — TRẢ ĐÚNG HÌNH DẠNG MÀ MÀN CÔNG NỢ ĐANG ĐỌC.
     Ảnh công nợ nay do ModuleCongNo.bangCongNoHtml() dựng (cùng hàm với bảng trên màn), nên câu
     trả lời ở đây phải khớp ĐÚNG các khoá nó đọc: rows / tuNgay / denNgay / duDauKy / duCuoiKy /
     conNo. Đổi tên một khoá ở đây là ảnh ra trống mà không ai báo lỗi.
     LUÔN trả `rows` (không còn phân biệt chi tiết / tổng hợp): ảnh gửi khách CHỈ CÓ MỘT kiểu —
     chụp bảng công nợ. Hai kiểu tổng hợp/chi tiết chỉ còn dùng cho FILE EXCEL tải về. */
  return {
    ten, kieu,
    tuNgay, denNgay,
    /* v11.59: conNo = còn nợ HÔM NAY (đúng nghĩa trường conNo của soChiTietKH — bangCongNoHtml in "Còn nợ hiện tại" khi có kỳ);
       duCuoiKy = còn nợ đến `denNgay` (= conNo khi không chọn ngày); duDauKy = luỹ kế trước `tuNgay` (0 khi không chọn). */
    conNo: lam2(d.conNo), conNoDenNgay: t.conNo, duDauKy: lam2(d.duDauKy || 0), duCuoiKy: lam2(d.duCuoiKy),
    soChungTu: t.soChungTu,
    ban: t.ban, dieuChinh: t.dieuChinh, daThu: t.daThu, traLai: t.traLai,
    theoThang: t.theoThang,
    rows: rows.map(r => ({
      Ngay: ngayChuoi(r.Ngay), Loai: r.Loai, SoPhieu: r.SoPhieu,
      PhatSinh: so(r.PhatSinh), ThanhToan: so(r.ThanhToan), LuyKe: so(r.LuyKe),
      DienGiai: r.DienGiai, LaHangMau: r.LaHangMau ? 1 : 0
    }))
  };
}

/* ================================================================================================
   v10.43 (Nguyen 1/12: "Từ hộp thoại Zalo có chỗ xuất file công nợ đến ngày. Lựa chọn chi tiết hay tổng
   hợp rồi gửi file luôn, không phải lưu ra"): FILE EXCEL CÔNG NỢ MỘT KHÁCH → Buffer (không có `res`) để
   routes/zalocanhan.js gửi thẳng cho khách qua Zalo hoặc trả về tải.
     kieu 'chitiet' : sổ chi tiết công nợ MẪU SỔ KẾ TOÁN (sheetSoKeToan, ĐÚNG hàm của nút "Xuất sổ" ?kieu=so)
                      + sheet CT phiếu bán hàng + sheet Phiếu thu — cả ba lọc tới `denNgay`.
     kieu 'tonghop' : MỘT sheet: tổng tiền hàng / điều chỉnh / đã thanh toán / hàng trả lại / CÒN NỢ đến ngày
                      + bảng theo THÁNG (phát sinh tăng, thanh toán & giảm, còn nợ cuối tháng).
   Số liệu đều từ soChiTietKH() — cùng nguồn với màn Công nợ, không có công thức thứ tư.
   ================================================================================================ */
async function fileCongNoKhach(pool, opt) {
  const ten = String((opt && opt.ten) || '').trim();
  if (!ten) throw new Error('Thiếu tên khách.');
  const denNgay = /^\d{4}-\d{2}-\d{2}$/.test(String(opt.denNgay || '')) ? String(opt.denNgay) : '';
  const kieu = opt.kieu === 'tonghop' ? 'tonghop' : 'chitiet';
  const wb = new ExcelJS.Workbook();
  const tienIch = taoTienIch();
  const { dauTrang, dongTieuDeCot, ketBang, ngayVN } = tienIch;
  const d = await soChiTietKH(pool, ten, '', denNgay);          // rows ≤ denNgay (MỚI → CŨ), duCuoiKy = còn nợ đến ngày
  const rows = Array.isArray(d.rows) ? d.rows : [];
  const conNoDenNgay = lam2(denNgay ? d.duCuoiKy : d.conNo);
  if (kieu === 'tonghop') {
    const ws = wb.addWorksheet('Tổng hợp công nợ');
    const cot = [
      { header: 'Tháng', key: 'Thang', width: 14 },
      { header: 'Phát sinh tăng (bán hàng, điều chỉnh +)', key: 'Tang', width: 30 },
      { header: 'Thanh toán & giảm (thu, trả hàng, điều chỉnh −)', key: 'Giam', width: 34 },
      { header: 'Còn nợ cuối tháng', key: 'CuoiThang', width: 20 }
    ];
    dauTrang(ws, cot.length, 'BẢNG TỔNG HỢP CÔNG NỢ KHÁCH HÀNG', ['Khách hàng: ' + ten, 'Tính đến ngày: ' + (denNgay ? ngayVN(denNgay) : ngayVN(new Date()))]);
    // v10.96: bốn số này lấy từ tomTatCongNoKH() — cùng hàm với ảnh công nợ gửi Zalo, không chép công thức.
    const tt = tomTatCongNoKH(rows, conNoDenNgay);
    const ban = tt.ban, dc = tt.dieuChinh, thu = tt.daThu, tra = tt.traLai;
    const dongTT = (nhan, tien, dam) => { const r = ws.addRow([nhan, '', '', tien]); ws.mergeCells(r.number, 1, r.number, 3); r.getCell(4).numFmt = '#,##0'; if (dam) r.font = { bold: true }; return r; };
    const dauTT = ws.rowCount + 1;
    dongTT('Tổng tiền hàng (phiếu bán hàng)', ban);
    dongTT('Điều chỉnh công nợ', dc);
    dongTT('Đã thanh toán (phiếu thu)', thu);
    dongTT('Hàng trả lại (phiếu nhập lại)', tra);
    dongTT('CÒN NỢ ĐẾN NGÀY', conNoDenNgay, true);
    ketBang(ws, 4, dauTT);
    ws.addRow([]);
    const r0 = ws.addRow(['Diễn biến theo tháng']); r0.font = { bold: true };
    const dongTD = dongTieuDeCot(ws, cot).number;
    // v10.96: bảng theo tháng cũng từ tomTatCongNoKH() — số đã làm tròn sẵn trong đó.
    const dsThang = tt.theoThang;
    if (dsThang.length) dsThang.forEach(t => ws.addRow({ Thang: t.Thang, Tang: t.Tang, Giam: t.Giam, CuoiThang: t.CuoiThang }));
    else ws.addRow(['(chưa có chứng từ nào)']);
    ketBang(ws, cot.length, dongTD);
  } else {
    await sheetSoKeToan(pool, wb, tienIch, { loai: 'kh', ten, nccId: 0, tuNgay: '', denNgay });
    await sheetChiTietPBH(pool, wb, tienIch, ten, denNgay);
    await sheetPhieuThu(pool, wb, tienIch, ten, denNgay);
  }
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  const tenFile = `cong_no_${kieu === 'tonghop' ? 'tong_hop' : 'chi_tiet'}_${khongDau(ten)}${denNgay ? '_den_' + denNgay.replace(/-/g, '') : ''}.xlsx`;
  return { buffer, tenFile, conNo: conNoDenNgay, soChungTu: rows.length, kieu, denNgay };
}

function veSoKeToan(wb, tienIch, opt) {
  const { dauTrang, dongTieuDeCot, ketBang, ngayVN } = tienIch;
  const laKH = opt.laKH;
  const tenDoiTuong = opt.tenDoiTuong || '';
  /* `opt.rows` nhan DUNG dang soChiTietKH/soChiTietNCC tra ve: MOI NHAT LEN TRUOC (cho man hinh xem).
     So ke toan doc tu tren xuong nen phai lat lai CU -> MOI, va viec lat nay chi lam O DAY - MOT cho
     duy nhat. Truoc do ham goi lat truoc roi truyen vao, nen ai goi ma quen lat thi Du dau/cuoi ky lay
     sai dong ma KHONG bao loi gi (bo kiem chung bat duoc chinh cai bay nay).
     KHONG sap xep lai theo ngay o day: cot LuyKe duoc tinh theo dung thu tu cua soChiTietKH/NCC, sap
     lai bang comparator khac se doi vi tri cac dong CUNG NGAY -> lay sai luy ke. */
  const tatCa = (opt.rows || []).slice().reverse();
  const chiTiet = opt.chiTiet || new Map();

  const mocTu = opt.tuNgay ? new Date(opt.tuNgay + 'T00:00:00') : null;
  const mocDen = opt.denNgay ? new Date(opt.denNgay + 'T23:59:59') : null;
  const truocKy = [], trongKy = [];
  tatCa.forEach(r => {
    const n = new Date(r.Ngay);
    if (mocTu && n < mocTu) { truocKy.push(r); return; }
    if (mocDen && n > mocDen) return;              // sau ky -> khong dua vao so
    trongKy.push(r);
  });
  /* Du dau ky = luy ke SAU chung tu cuoi cung TRUOC ky. Khong tu cong lai tay: LuyKe do
     soChiTietKH/NCC tinh, lay lai la chac chan khop voi man hinh xem. */
  const duDau = truocKy.length ? so(truocKy[truocKy.length - 1].LuyKe) : 0;

  /* v7.34.1: CUNG MOT THU TU cho ca hai so — cot 8 luon la HANG (tang no), cot 9 luon la TIEN
     (giam no). Ban dau tôi dao thu tu o so NCC theo dung quy uoc No/Co cua ke toan, nhung nhu the
     hai so doc nguoc nhau, rat de nhin lan. Nguoi dung yeu cau: "Mua hang, Phieu chi". */
  const nhanNo = laKH ? 'Bán hàng' : 'Mua hàng';
  const nhanCo = laKH ? 'Phiếu thu' : 'Phiếu chi';
  const cot = [
    { header: 'Mã', key: 'Ma', width: 6 },
    { header: 'Ngày', key: 'Ngay', width: 11 },
    { header: 'Số', key: 'So', width: 14 },
    { header: 'Diễn giải', key: 'DienGiai', width: 42 },
    /* v8.05: cot MA HANG dat NGAY SAU Dien giai — dong hang thut le nam o cot Dien giai, ma hang
       phai sat canh cai ten no giai thich. Chung tu (dong cha) de trong: ma hang thuoc ve TUNG DONG
       HANG, khong phai ca phieu. */
    { header: 'Mã hàng', key: 'MaHang', width: 16 },
    { header: 'Số lượng', key: 'SoLuong', width: 10 },
    { header: 'Đơn giá', key: 'DonGia', width: 12 },
    { header: 'Thành tiền', key: 'ThanhTien', width: 15 },
    { header: nhanNo, key: 'No', width: 16 },
    { header: nhanCo, key: 'Co', width: 16 }
  ];
  const ws = wb.addWorksheet('Sổ chi tiết công nợ');
  const kyChu = (opt.tuNgay || opt.denNgay)
    ? `Từ ngày ${ngayVN(opt.tuNgay) || '...'} đến ngày ${ngayVN(opt.denNgay) || '...'}`
    : 'Toàn bộ phát sinh (không giới hạn kỳ)';
  dauTrang(ws, cot.length, 'SỔ CHI TIẾT CÔNG NỢ',
    [(laKH ? 'Khách hàng: ' : 'Nhà cung cấp: ') + tenDoiTuong, kyChu]);
  const dongTD = dongTieuDeCot(ws, cot).number;
  const ghiChu = ws.addRow([]);
  ghiChu.getCell(1).value = CHU_GIAI_MA;
  ghiChu.getCell(1).font = { italic: true, size: 9, color: { argb: 'FF5F6368' } };
  ws.mergeCells(ghiChu.number, 1, ghiChu.number, cot.length);

  /* --- Du dau / cuoi ky. So du DUONG = con no -> dat o cot 8 (cot "hang", cung cot voi phat sinh
     tang no) cho ca hai so. So du AM (tra thua / da thu qua) -> cot 9, de doc thay ngay la nguoc dau. --- */
  const oDu = (giaTri) => (giaTri >= 0 ? { No: Math.abs(giaTri) } : { Co: Math.abs(giaTri) });
  const rDau = ws.addRow({ DienGiai: 'Dư đầu kỳ', ...oDu(duDau) });
  rDau.font = { bold: true };

  let tongNo = 0, tongCo = 0;
  trongKy.forEach(r => {
    const { tangNo, giamNo } = xeTien(r);
    tongNo += tangNo; tongCo += giamNo;
    /* v9.10: Excel khong co badge -> ghi THANG CHU "[Gửi mẫu]" vao dau Dien giai. Dat o DAU de doc
       luot cot van thay, va de loc/tim trong Excel ra ngay. Cung chu voi ban in va man hinh. */
    ws.addRow({
      Ma: MA_CHUNG_TU[r.Loai] || '', Ngay: ngayVN(r.Ngay), So: r.SoPhieu || '',
      DienGiai: (Number(r.LaHangMau) === 1 ? '[Gửi mẫu] ' : '') + (r.DienGiai || ''),
      No: tangNo || null, Co: giamNo || null
    });
    (chiTiet.get(r.CtLoai + '#' + r.CtID) || []).forEach(h => ws.addRow({
      DienGiai: '    ' + h.Ten,          // thut le 4 khoang trang, giong mau nguoi dung dua
      MaHang: h.MaHang || '',            // v8.05
      SoLuong: h.SoLuong || null, DonGia: h.DonGia || null, ThanhTien: h.ThanhTien || null
    }));
  });
  if (!trongKy.length) ws.addRow({ DienGiai: '(không có phát sinh nào trong kỳ)' });

  /* Du cuoi ky lay tu LuyKe cua chung tu cuoi ky (cung nguon voi man hinh xem), KHONG tu cong
     duDau + tongNo - tongCo. Neu hai cach ra hai so khac nhau la co dong bi xep sai cot -> in ra
     canh bao ngay tren so, khong am tham. */
  const duCuoiLuy = trongKy.length ? so(trongKy[trongKy.length - 1].LuyKe) : duDau;
  const duCuoiCong = Math.round((duDau + tongNo - tongCo) * 100) / 100;
  const rPS = ws.addRow({ DienGiai: 'Phát sinh trong kỳ', No: tongNo, Co: tongCo });
  rPS.font = { bold: true };
  const rCuoi = ws.addRow({ DienGiai: 'Dư cuối kỳ', ...oDu(duCuoiLuy) });
  rCuoi.font = { bold: true };
  if (Math.abs(duCuoiLuy - duCuoiCong) > 1) {
    const c = ws.addRow([]);
    c.getCell(1).value = `⚠️ Lệch ${fmtVN(duCuoiLuy - duCuoiCong)}: dư cuối theo lũy kế = ${fmtVN(duCuoiLuy)}`
      + `, còn dư đầu + phát sinh nợ − phát sinh có = ${fmtVN(duCuoiCong)}. Kiểm tra lại chứng từ trong kỳ.`;
    c.getCell(1).font = { bold: true, color: { argb: 'FFC0392B' }, size: 9 };
    ws.mergeCells(c.number, 1, c.number, cot.length);
  }
  ketBang(ws, cot.length, dongTD);
  return { tenDoiTuong, duDau, tongNo, tongCo, duCuoi: duCuoiLuy, soDong: trongKy.length };
}
function fmtVN(n) { return (Math.round(so(n))).toLocaleString('vi-VN'); }

/* ================================================================================================
   v8.05 — SO KE TOAN DANG DU LIEU (JSON) cho ban XEM TREN MAN HINH / in ra PDF.

   Nguyen: "doi xuat ra excel thanh xuat ra file pdf luon, mo ra xem chi tiet khong can luu file".
   Khong sinh PDF o may chu: Node o day khong co thu vien HTML->PDF, keo puppeteer ve chi de in mot
   cai so la them ~300MB Chromium. Frontend dung printHtml() co san (chinh la thu nut "In" ben canh
   dang dung) -> xem ngay tren man, Ctrl+P chon "Save as PDF" la ra PDF. Khong tai file nao ca.

   ⚠️ PHEP TINH KHONG DUOC CHEP LAI O FRONTEND. Chia ky / du dau ky / lat thu tu cu->moi la cho RAT
   de sai (xem ghi chu trong veSoKeToan ve viec quen lat mang). Route nay tra DU LIEU DA TINH, dung
   CHUNG nguon voi file Excel — hai ban khong the lech nhau.
   ================================================================================================ */
async function duLieuSoKeToan(pool, opt) {
  const laKH = opt.loai === 'kh';
  const d = laKH ? await soChiTietKH(pool, opt.ten) : await soChiTietNCC(pool, opt.nccId);
  const chiTiet = await dongHangTheoChungTu(pool, d.rows || []);

  /* Lat CU -> MOI giong veSoKeToan: so ke toan doc tu tren xuong. soChiTietKH/NCC tra MOI NHAT
     TRUOC (cho man hinh xem). Quen lat la Du dau ky lay sai dong ma KHONG bao loi gi. */
  const tatCa = (d.rows || []).slice().reverse();
  const mocTu = opt.tuNgay ? new Date(opt.tuNgay + 'T00:00:00') : null;
  const mocDen = opt.denNgay ? new Date(opt.denNgay + 'T23:59:59') : null;
  const truocKy = [], trongKy = [];
  tatCa.forEach(r => {
    const n = new Date(r.Ngay);
    if (mocTu && n < mocTu) { truocKy.push(r); return; }
    if (mocDen && n > mocDen) return;
    trongKy.push(r);
  });
  const duDau = truocKy.length ? so(truocKy[truocKy.length - 1].LuyKe) : 0;

  let tongNo = 0, tongCo = 0;
  const dong = trongKy.map(r => {
    const { tangNo, giamNo } = xeTien(r);
    tongNo += tangNo; tongCo += giamNo;
    return {
      Ma: MA_CHUNG_TU[r.Loai] || '', Ngay: r.Ngay, SoPhieu: r.SoPhieu || '',
      DienGiai: r.DienGiai || '', No: tangNo, Co: giamNo,
      /* v9.10: PHAI mang theo co GUI MAU. soChiTietKH() da tra ve LaHangMau tu v7.59, nhung moi noi
         "map lai tung field" nhu cho nay deu lam rot no — do la ly do so chi tiet / ban in / Excel
         khong co nhan trong khi man hinh thi co. Them field moi o soChiTietKH thi phai ra soat lai
         CA BON cho map: day, veSoKeToan(), doSo(), soDoiTac2Chieu(). */
      LaHangMau: Number(r.LaHangMau) === 1 ? 1 : 0,
      hang: (chiTiet.get(r.CtLoai + '#' + r.CtID) || [])
    };
  });
  const duCuoiLuy = trongKy.length ? so(trongKy[trongKy.length - 1].LuyKe) : duDau;
  const duCuoiCong = Math.round((duDau + tongNo - tongCo) * 100) / 100;
  return {
    laKH,
    tenDoiTuong: laKH ? opt.ten : (d.tenNCC || ''),
    nhanNo: laKH ? 'Bán hàng' : 'Mua hàng',
    nhanCo: laKH ? 'Phiếu thu' : 'Phiếu chi',
    tuNgay: opt.tuNgay || '', denNgay: opt.denNgay || '',
    chuGiaiMa: CHU_GIAI_MA,
    duDau, dong, tongNo, tongCo, duCuoi: duCuoiLuy,
    /* Lech = co dong bi xep sai cot. Tra ra de ban xem in canh bao y het file Excel, khong am tham. */
    lech: Math.abs(duCuoiLuy - duCuoiCong) > 1 ? { theoLuyKe: duCuoiLuy, theoCong: duCuoiCong } : null
  };
}

router.get('/so-ke-toan', requireAuth, requirePermissionAny(['CONGNO', 'SOQUY'], 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const loai = req.query.loai === 'ncc' ? 'ncc' : 'kh';
    const ten = String(req.query.khach || '').trim();
    const nccId = parseInt(req.query.nccId, 10) || 0;
    if (loai === 'kh' && !ten) return res.status(400).json({ success: false, message: 'Thiếu tên khách.' });
    if (loai === 'ncc' && !nccId) return res.status(400).json({ success: false, message: 'Thiếu nhà cung cấp.' });
    const ngayHopLe = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
    const data = await duLieuSoKeToan(pool, {
      loai, ten, nccId,
      tuNgay: ngayHopLe(req.query.tuNgay), denNgay: ngayHopLe(req.query.denNgay)
    });
    res.json({ success: true, data });
  } catch (err) {
    console.error('[congno GET /so-ke-toan]', err);
    res.status(400).json({ success: false, message: 'Lỗi khi dựng sổ chi tiết: ' + err.message });
  }
});

router.get('/export', requireAuth, requirePermissionAny(['CONGNO', 'SOQUY'], 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    /* v7.32: them 2 nhanh 'phieuthu' / 'phieuchi' — xuat THANG danh sach chung tu, khong kem cong no.
       ⚠️ Phai nhan dien TRUOC khi rot xuong nhanh 'kh': de nguyen 3 dong cu thi loai=phieuthu se bi
       coi la 'kh' va tra ve file cong no khach hang — nguoi dung bam nut nay lai ra file khac. */
    /* v7.54: + 'gc' = cong no NHA GIA CONG / IN THEU. Phai nam trong danh sach nhan dien nay, keo
       ?loai=gc bi coi la 'kh' va tra ve file cong no khach hang — dung cai bay da mac o v7.32. */
    /* v8.72: + 'soquy'. Cung cai bay cu — khong ghi vao danh sach nay thi ?loai=soquy bi coi la 'kh'
       va tra ve file cong no khach hang, nguoi dung bam nut So quy lai nhan file khac han. */
    const loai = ['ncc', 'gc', 'soquy', 'phieuthu', 'phieuchi'].indexOf(req.query.loai) !== -1 ? req.query.loai : 'kh';
    const wb = new ExcelJS.Workbook();

    /* v6.47: XUẤT SỔ CHI TIẾT.
         ?loai=kh&khach=<tên>   -> chỉ sổ chi tiết của 1 khách
         ?loai=ncc&nccId=<id>   -> chỉ sổ chi tiết của 1 nhà cung cấp
         ?loai=kh   (không kèm) -> sheet Tổng hợp + sheet Sổ chi tiết CỦA TẤT CẢ (có cột Đối tượng)
       Sổ chi tiết dùng CHUNG hàm với màn hình xem, nên số liệu không thể lệch nhau. */
    /* v7.34: hai / ngayVN da len pham vi module (dung chung voi bo kiem chung) - khong khai lai. */
    const cotSo = (coDoiTuong, nhanDoiTuong) => [
      ...(coDoiTuong ? [{ header: nhanDoiTuong, key: 'DoiTuong', width: 28 }] : []),
      { header: 'Ngày', key: 'Ngay', width: 11 },
      { header: 'Loại', key: 'Loai', width: 16 },
      { header: 'Số phiếu', key: 'SoPhieu', width: 16 },
      { header: 'Phát sinh (tăng nợ)', key: 'PhatSinh', width: 18 },
      { header: 'Thanh toán (giảm nợ)', key: 'ThanhToan', width: 19 },
      { header: 'Lũy kế còn nợ', key: 'LuyKe', width: 16 },
      { header: 'Diễn giải', key: 'DienGiai', width: 34 }
    ];
    /* v9.10: co GUI MAU vao cot "Loai" — DUNG CHO voi ban in (COT_SO_1CHIEU cung dat nhan o cot Loai),
       de hai ban doc giong het nhau. Excel khong co badge nen dung chu "(Gửi mẫu)". */
    const doSo = (ws, rows, doiTuong) => rows.forEach(r => ws.addRow({
      ...(doiTuong != null ? { DoiTuong: doiTuong } : {}),
      Ngay: ngayVN(r.Ngay),
      Loai: (r.Loai || '') + (Number(r.LaHangMau) === 1 ? ' (Gửi mẫu)' : ''),
      SoPhieu: r.SoPhieu || '',
      PhatSinh: so(r.PhatSinh), ThanhToan: so(r.ThanhToan), LuyKe: so(r.LuyKe), DienGiai: r.DienGiai || ''
    }));
    /* Dòng đầu ghi rõ đang xếp mới->cũ: cột "Lũy kế còn nợ" đọc từ DƯỚI LÊN mới đúng thứ tự phát
       sinh — không ghi ra thì người xem tưởng cột lũy kế bị sai. */
    const ghiChuThuTu = (ws, soCot) => {
      const r = ws.addRow([]);
      r.getCell(1).value = 'Xếp theo ngày MỚI NHẤT lên trên. Cột "Lũy kế còn nợ" là số dư sau từng chứng từ, đọc từ dưới lên.';
      r.getCell(1).font = { italic: true, size: 9, color: { argb: 'FF5F6368' } };
      ws.mergeCells(r.number, 1, r.number, soCot);
    };

    const khachMot = String(req.query.khach || '').trim();
    const nccMot = parseInt(req.query.nccId, 10) || 0;
    /* v7.32: gom cac helper lai de moi ham sheet dung CHUNG dinh dang (dau trang, ke bang, dinh dang
       so) — khong viet lai lan hai, khong the lech nhau ve hinh thuc.
       v7.34: cac helper nay da len PHAM VI MODULE (xem taoTienIch) de bo kiem chung goi duoc dung
       ban code that, khong phai ban sao. */
    const tienIch = taoTienIch();
    /* Hai nut "Xuat Excel" o tab Phieu thu / Phieu chi: chi mot sheet chung tu, khong co so cong no. */
    if (loai === 'phieuthu') { await sheetPhieuThu(pool, wb, tienIch, null); return await guiFile(res, wb, 'phieu_thu.xlsx'); }
    if (loai === 'phieuchi') { await sheetPhieuChi(pool, wb, tienIch, null); return await guiFile(res, wb, 'phieu_chi.xlsx'); }
    /* `?chungTu=0` de bo qua 3 sheet chung tu khi chi can so tong hop (file nho, tai nhanh). */
    const kemChungTu = String(req.query.chungTu || '1') !== '0';

    /* v7.34: `?kieu=so` -> SO CHI TIET CONG NO theo MAU SO KE TOAN (9 cot, co Du dau/cuoi ky va dong
       hang thut le). Khong co `kieu` thi giu Y NGUYEN cach xuat cu — nut "Xuat tong hop" va cac nut
       cu van ra dung file nhu truoc, khong ai bi doi file duoi chan. */
    const kieu = String(req.query.kieu || '').trim();
    const ngayHopLe = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
    const tuNgay = ngayHopLe(req.query.tuNgay), denNgay = ngayHopLe(req.query.denNgay);
    if (kieu === 'so' && (khachMot || nccMot)) {
      const laKH2 = loai === 'kh';
      if (laKH2 && !khachMot) return res.status(400).json({ success: false, message: 'Thiếu tên khách.' });
      if (!laKH2 && !nccMot) return res.status(400).json({ success: false, message: 'Thiếu nhà cung cấp.' });
      const kq = await sheetSoKeToan(pool, wb, tienIch,
        { loai, ten: khachMot, nccId: nccMot, tuNgay, denNgay });
      if (kemChungTu) {
        if (laKH2) { await sheetChiTietPBH(pool, wb, tienIch, khachMot); await sheetPhieuThu(pool, wb, tienIch, khachMot); }
        else await sheetPhieuChi(pool, wb, tienIch, nccMot);
      }
      return await guiFile(res, wb, `so_chi_tiet_cong_no_${khongDau(kq.tenDoiTuong || loai)}.xlsx`);
    }

    /* ============================================================================================
       v7.54 — XUAT EXCEL cong no NHA GIA CONG / IN THEU.
         ?loai=gc&nhaGiaCongId=<id> -> so chi tiet cua 1 nha (+ sheet phieu chi cua nha do)
         ?loai=gc                   -> bang tong hop + so chi tiet cua TAT CA nha
       Dung CHUNG moi helper (cotSo/doSo/dauTrang/ketBang) va CHUNG ham so chi tiet voi man hinh xem,
       nen so lieu file Excel khong the lech so tren giao dien.
       ============================================================================================ */
    const nhaMot = parseInt(req.query.nhaGiaCongId, 10) || 0;
    if (loai === 'gc' && nhaMot) {
      /* v8.72: truyen ky xuong. Khong chon ky -> tuNgay/denNgay rong -> ham tra toan bo nhu truoc. */
      const d = await soChiTietNhaGiaCong(pool, nhaMot, { tuNgay, denNgay });
      const ws = wb.addWorksheet('Sổ chi tiết');
      const cot = cotSo(false);
      const moTaKyGC = (d.tuNgay || d.denNgay)
        ? `Nhà: ${d.tenNha || ''} — Kỳ: ${d.tuNgay ? ngayVN(d.tuNgay) : '...'} → ${d.denNgay ? ngayVN(d.denNgay) : '...'}`
        : 'Nhà: ' + (d.tenNha || '');
      dauTrang(ws, cot.length, 'SỔ CHI TIẾT CÔNG NỢ NHÀ GIA CÔNG / IN THÊU', moTaKyGC);
      const dongTD = dongTieuDeCot(ws, cot).number;
      ghiChuThuTu(ws, cot.length);
      /* v8.72: co ky thi phai in DU DAU KY — thieu dong nay thi cot luy ke bat dau tu mot con so
         khong giai thich duoc, nguoi doc tuong file sai. */
      if (d.tuNgay || d.denNgay) {
        const rd = ws.addRow({ Loai: 'Dư đầu kỳ', LuyKe: d.duDau });
        rd.font = { bold: true };
      }
      doSo(ws, d.rows, null);
      const r = ws.addRow({ Loai: 'CÒN NỢ', LuyKe: d.conNo });
      r.font = { bold: true };
      ketBang(ws, cot.length, dongTD);
      /* Phieu chi cua nha gia cong dung CHUNG sheetPhieuChi (bang PhieuChi, loc theo doi tuong). */
      if (kemChungTu) await sheetPhieuChi(pool, wb, tienIch, null, nhaMot);
      return await guiFile(res, wb, `cong_no_gia_cong_${khongDau(d.tenNha || ('nha' + nhaMot))}.xlsx`);
    }
    if (loai === 'gc') {
      const rows = await congNoNhaGiaCong(pool, denNgay);   // v9.65: ?denNgay -> so du tinh den ngay
      const ws = wb.addWorksheet('Công nợ gia công - in thêu');
      const cot = [
        { header: 'Nhà gia công / in thêu', key: 'TenNha', width: 30 },
        { header: 'Tiền gia công', key: 'TienGiaCong', width: 18 },
        { header: 'Tiền in thêu', key: 'TienInThe', width: 18 },
        { header: 'Điều chỉnh', key: 'DieuChinh', width: 14 },
        { header: 'Phải trả', key: 'PhaiTra', width: 16 },
        { header: 'Đã trả', key: 'DaTra', width: 16 },
        { header: 'Còn nợ', key: 'ConNo', width: 16 },
        { header: 'Số phiếu chi', key: 'SoPhieuChi', width: 12 }
      ];
      dauTrang(ws, cot.length, 'BẢNG TỔNG HỢP CÔNG NỢ NHÀ GIA CÔNG / IN THÊU',
        'Phải trả = tiền gia công + tiền in thêu (SL đã nhận × đơn giá hạng mục) + điều chỉnh');
      const dongTDgc = dongTieuDeCot(ws, cot).number;
      const dongDau = ws.rowCount + 1;
      rows.forEach(r => ws.addRow(r));
      if (rows.length) {
        const c = k => ws.getColumn(k).letter, n = ws.rowCount;
        const tong = k => ({ formula: `SUM(${c(k)}${dongDau}:${c(k)}${n})` });
        const t = ws.addRow({
          TenNha: 'TỔNG', TienGiaCong: tong('TienGiaCong'), TienInThe: tong('TienInThe'),
          DieuChinh: tong('DieuChinh'), PhaiTra: tong('PhaiTra'), DaTra: tong('DaTra'), ConNo: tong('ConNo')
        });
        t.font = { bold: true };
      }
      ketBang(ws, cot.length, dongTDgc);

      const ws2gc = wb.addWorksheet('Sổ chi tiết (tất cả)');
      const cot2gc = cotSo(true, 'Nhà gia công / in thêu');
      dauTrang(ws2gc, cot2gc.length, 'SỔ CHI TIẾT CÔNG NỢ NHÀ GIA CÔNG / IN THÊU', 'Toàn bộ đối tượng');
      const dongTD2gc = dongTieuDeCot(ws2gc, cot2gc).number;
      ghiChuThuTu(ws2gc, cot2gc.length);
      for (const n of rows) {
        const d = await soChiTietNhaGiaCong(pool, n.NhaGiaCongID);
        doSo(ws2gc, d.rows, n.TenNha);
      }
      ketBang(ws2gc, cot2gc.length, dongTD2gc);
      if (kemChungTu) await sheetPhieuChi(pool, wb, tienIch, null);
      return await guiFile(res, wb, 'cong_no_gia_cong_in_theu.xlsx');
    }

    /* ============================================================================================
       v8.72 — XUAT EXCEL SO QUY (Nguyen chot 2026-10-07: "du ca Excel + In/PDF").
         ?loai=soquy&quy=TienMat|NganHang|ChuaGan[&taiKhoanNHID=<id>][&tuNgay=&denNgay=]

       ⚠️ Dung CHUNG duLieuSoQuy() voi man hinh xem — so trong file BANG so vua duyet tren man.
       ⚠️ Mang rows da bi DAO (moi nhat len dau) de hop voi man hinh; file Excel kieu so ke toan
       phai doc CU -> MOI nen phai dao lai. Quen buoc nay thi cot "So du" chay nguoc, nhin van ra
       so nhung vo nghia.
       ============================================================================================ */
    if (loai === 'soquy') {
      const d = await duLieuSoQuy(pool, {
        loai: req.query.quy, taiKhoanNHID: req.query.taiKhoanNHID, tuNgay, denNgay
      });
      const ws = wb.addWorksheet('Sổ quỹ');
      const cot = [
        { header: 'Ngày', key: 'Ngay', width: 12 },
        { header: 'Loại', key: 'Loai', width: 12 },
        { header: 'Số phiếu', key: 'SoPhieu', width: 14 },
        { header: 'Đối tượng', key: 'DoiTuong', width: 28 },
        { header: 'Diễn giải', key: 'DienGiai', width: 34 },
        { header: 'Thu', key: 'Thu', width: 16 },
        { header: 'Chi', key: 'Chi', width: 16 },
        { header: 'Số dư', key: 'SoDu', width: 18 }
      ];
      const moTaKy = (d.tuNgay || d.denNgay)
        ? `Kỳ: ${d.tuNgay ? ngayVN(d.tuNgay) : '...'} → ${d.denNgay ? ngayVN(d.denNgay) : '...'}`
        : 'Toàn bộ phát sinh (không giới hạn kỳ)';
      dauTrang(ws, cot.length, 'SỔ QUỸ — ' + (d.ten || ''), moTaKy);
      const dongTDq = dongTieuDeCot(ws, cot).number;
      const rDau = ws.addRow({ DienGiai: 'Số dư đầu kỳ', SoDu: d.dauKy });
      rDau.font = { bold: true };
      // Dao lai ve thu tu CU -> MOI cho dung mau so ke toan (xem canh bao o dau khoi).
      d.rows.slice().reverse().forEach(r => ws.addRow({
        Ngay: ngayVN(r.Ngay), Loai: r.Loai, SoPhieu: r.SoPhieu || '',
        DoiTuong: r.DoiTuong || '', DienGiai: r.DienGiai || '',
        Thu: Number(r.Thu) || 0, Chi: Number(r.Chi) || 0, SoDu: Number(r.SoDu) || 0
      }));
      const rPS = ws.addRow({ DienGiai: 'Phát sinh trong kỳ', Thu: d.tongThu, Chi: d.tongChi });
      rPS.font = { bold: true };
      const rCuoi = ws.addRow({ DienGiai: 'Số dư cuối kỳ', SoDu: d.soDu });
      rCuoi.font = { bold: true };
      ketBang(ws, cot.length, dongTDq);
      return await guiFile(res, wb, `so_quy_${khongDau(d.ten || 'quy')}.xlsx`);
    }

    if (loai === 'kh' && khachMot) {
      const d = await soChiTietKH(pool, khachMot);
      const ws = wb.addWorksheet('Sổ chi tiết');
      const cot = cotSo(false);
      dauTrang(ws, cot.length, 'SỔ CHI TIẾT CÔNG NỢ KHÁCH HÀNG', 'Khách hàng: ' + khachMot);
      const dongTD = dongTieuDeCot(ws, cot).number;
      ghiChuThuTu(ws, cot.length);
      doSo(ws, d.rows, null);
      const r = ws.addRow({ Loai: 'CÒN NỢ', LuyKe: d.conNo });
      r.font = { bold: true };
      ketBang(ws, cot.length, dongTD);   // v6.53: kẻ bảng + định dạng số
      if (kemChungTu) {                  // v7.32: chi tiết phiếu bán hàng + phiếu thu CỦA KHÁCH NÀY
        await sheetChiTietPBH(pool, wb, tienIch, khachMot);
        await sheetPhieuThu(pool, wb, tienIch, khachMot);
      }
      return await guiFile(res, wb, `cong_no_${khongDau(khachMot)}.xlsx`);
    }
    if (loai === 'ncc' && nccMot) {
      const d = await soChiTietNCC(pool, nccMot);
      const ws = wb.addWorksheet('Sổ chi tiết');
      const cot = cotSo(false);
      dauTrang(ws, cot.length, 'SỔ CHI TIẾT CÔNG NỢ NHÀ CUNG CẤP', 'Nhà cung cấp: ' + (d.tenNCC || ''));
      const dongTD = dongTieuDeCot(ws, cot).number;
      ghiChuThuTu(ws, cot.length);
      doSo(ws, d.rows, null);
      const r = ws.addRow({ Loai: 'CÒN NỢ', LuyKe: d.conNo });
      r.font = { bold: true };
      ketBang(ws, cot.length, dongTD);   // v6.53: kẻ bảng + định dạng số
      if (kemChungTu) await sheetPhieuChi(pool, wb, tienIch, nccMot);   // v7.32
      return await guiFile(res, wb, `cong_no_${khongDau(d.tenNCC || ('ncc' + nccMot))}.xlsx`);
    }

    /* v9.65: bang tong hop xuat theo ?denNgay (so du tinh den ngay) — khong truyen thi luy ke nhu truoc. */
    const ghiChuDen = denNgay ? 'Số dư tính đến ngày ' + denNgay.split('-').reverse().join('/') : '';
    if (loai === 'kh') {
      const rows = await congNoKhachHang(pool, denNgay);
      const ws = wb.addWorksheet('Công nợ khách hàng');
      const cot = [
        { header: 'Khách hàng', key: 'TenKhach', width: 28 },
        { header: 'Phải thu (phiếu bán hàng)', key: 'PhaiThu', width: 22 },
        { header: 'Điều chỉnh', key: 'DieuChinh', width: 14 },
        { header: 'Đã thu', key: 'DaThu', width: 16 },
        { header: 'Còn nợ', key: 'ConNo', width: 16 },
        { header: 'Số phiếu BH', key: 'SoPhieu', width: 12 },
        { header: 'Số phiếu thu', key: 'SoPhieuThu', width: 12 }
      ];
      dauTrang(ws, cot.length, 'BẢNG TỔNG HỢP CÔNG NỢ KHÁCH HÀNG', ghiChuDen);
      const dongTD = dongTieuDeCot(ws, cot).number;
      // v6.52: có khối đầu trang -> dòng dữ liệu KHÔNG còn bắt đầu từ dòng 2, phải lấy mốc động.
      const dongDau = ws.rowCount + 1;
      rows.forEach(r => ws.addRow(r));
      if (rows.length) {
        const c = k => ws.getColumn(k).letter, n = ws.rowCount;
        const t = ws.addRow({ TenKhach: 'TỔNG', PhaiThu: { formula: `SUM(${c('PhaiThu')}${dongDau}:${c('PhaiThu')}${n})` },
          DieuChinh: { formula: `SUM(${c('DieuChinh')}${dongDau}:${c('DieuChinh')}${n})` },
          DaThu: { formula: `SUM(${c('DaThu')}${dongDau}:${c('DaThu')}${n})` },
          ConNo: { formula: `SUM(${c('ConNo')}${dongDau}:${c('ConNo')}${n})` } });
        t.font = { bold: true };
      }
      ketBang(ws, cot.length, dongTD);   // v6.53
    } else {
      const kq = await congNoNCC(pool, denNgay);   // v9.65
      const ws = wb.addWorksheet('Công nợ nhà cung cấp');
      const cot = [
        { header: 'Nhà cung cấp', key: 'TenNCC', width: 28 },
        { header: 'Tiền nhập vải', key: 'TienVai', width: 18 },
        { header: 'Tiền nhập phụ kiện', key: 'TienPhuKien', width: 18 },
        { header: 'Điều chỉnh', key: 'DieuChinh', width: 14 },
        { header: 'Phải trả', key: 'PhaiTra', width: 16 },
        { header: 'Đã trả', key: 'DaTra', width: 16 },
        { header: 'Còn nợ', key: 'ConNo', width: 16 }
      ];
      dauTrang(ws, cot.length, 'BẢNG TỔNG HỢP CÔNG NỢ NHÀ CUNG CẤP', ghiChuDen);
      /* v7.34 SỬA LỖI: dòng này trước đây gọi dongTieuDeCot() mà KHÔNG gán, nhưng cuối nhánh lại
         `ketBang(ws, cot.length, dongTD)` -> dongTD chỉ tồn tại trong nhánh 'kh' (khai bằng const bên
         trong if) nên ở đây là ReferenceError: mọi lần bấm "Xuất Excel" ở tab Công nợ NHÀ CUNG CẤP
         (không chọn 1 NCC) đều ném lỗi. node --check không bắt được vì cú pháp vẫn hợp lệ. */
      const dongTDncc = dongTieuDeCot(ws, cot).number;
      const dongDau = ws.rowCount + 1;   // v6.52: mốc động, xem ghi chú ở nhánh khách hàng
      kq.rows.forEach(r => ws.addRow(r));
      if (kq.rows.length) {
        const c = k => ws.getColumn(k).letter, n = ws.rowCount;
        const t = ws.addRow({ TenNCC: 'TỔNG',
          TienVai: { formula: `SUM(${c('TienVai')}${dongDau}:${c('TienVai')}${n})` },
          TienPhuKien: { formula: `SUM(${c('TienPhuKien')}${dongDau}:${c('TienPhuKien')}${n})` },
          DieuChinh: { formula: `SUM(${c('DieuChinh')}${dongDau}:${c('DieuChinh')}${n})` },
          PhaiTra: { formula: `SUM(${c('PhaiTra')}${dongDau}:${c('PhaiTra')}${n})` },
          DaTra: { formula: `SUM(${c('DaTra')}${dongDau}:${c('DaTra')}${n})` },
          ConNo: { formula: `SUM(${c('ConNo')}${dongDau}:${c('ConNo')}${n})` } });
        t.font = { bold: true };
      }
      ketBang(ws, cot.length, dongTDncc);   // v6.53 (v7.34: dùng mốc của chính nhánh này)
    }
    /* v6.47: sheet thứ 2 — SỔ CHI TIẾT CỦA TẤT CẢ đối tượng, gộp vào cùng file với bảng tổng hợp.
       Có cột "Khách hàng"/"Nhà cung cấp" ở đầu để lọc/pivot lại được. */
    const ws2 = wb.addWorksheet('Sổ chi tiết (tất cả)');
    const cot2 = cotSo(true, loai === 'kh' ? 'Khách hàng' : 'Nhà cung cấp');
    dauTrang(ws2, cot2.length,
      loai === 'kh' ? 'SỔ CHI TIẾT CÔNG NỢ KHÁCH HÀNG' : 'SỔ CHI TIẾT CÔNG NỢ NHÀ CUNG CẤP',
      'Toàn bộ đối tượng');
    const dongTD2 = dongTieuDeCot(ws2, cot2).number;
    ghiChuThuTu(ws2, cot2.length);
    /* v9.65: co denNgay thi so chi tiet cung CAT den ngay do (soChiTietKH/NCC nhan denNgay) — cung moc voi bang tong hop. */
    if (loai === 'kh') {
      for (const k of await congNoKhachHang(pool, denNgay)) {
        const d = await soChiTietKH(pool, k.TenKhach, '', denNgay);
        doSo(ws2, d.rows, k.TenKhach);
      }
    } else {
      for (const n of (await congNoNCC(pool, denNgay)).rows) {
        const d = await soChiTietNCC(pool, n.NCC_ID, '', denNgay);
        doSo(ws2, d.rows, n.TenNCC);
      }
    }
    ketBang(ws2, cot2.length, dongTD2);   // v6.53
    /* v7.32: xuat TONG HOP thi kem luon chung tu cua TOAN BO doi tuong — ke toan mo mot file la co
       du: tong hop, so chi tiet, va tung dong hang / tung phieu thu (hoac phieu chi). */
    if (kemChungTu) {
      if (loai === 'kh') { await sheetChiTietPBH(pool, wb, tienIch, null); await sheetPhieuThu(pool, wb, tienIch, null); }
      else { await sheetPhieuChi(pool, wb, tienIch, null); }
    }
    await guiFile(res, wb, `cong_no_${loai}.xlsx`);
  } catch (err) {
    console.error('[congno GET /export] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi xuất Excel: ' + err.message });
  }
});

module.exports = router;
/* v10.61 — Trợ lý AI rà soát (utils/aiAudit/gomDuLieu.js) tái dùng hai công thức công nợ này.
   Gắn lên router, không đổi `module.exports`. */
router.congNoKhachHang = congNoKhachHang;
router.congNoNCC = congNoNCC;
/* v10.43: màn Zalo bán hàng (routes/zalocanhan.js) hiện "Công nợ hiện tại" của khách đã gắn — dùng ĐÚNG sổ chi tiết
   này (Bán + ĐC − Đã thu − Hàng trả lại, lọc theo TÊN khách như mọi màn), KHÔNG chép công thức thành bản thứ tư
   (bài học 19/11: ba bản chép tay lệch 640 triệu — xem reference phai_thu_khach_mot_cong_thuc_ba_man). */
/* v11.19: routes/khoanvay.js sinh SỐ PHIẾU CHI khi trả lãi/gốc và khi giải ngân. Dùng LẠI đúng
   hàm này — chép một bản thứ hai là hai nơi cùng cấp số, trùng số phiếu ngay lần đầu có hai người
   thao tác cùng lúc (§0.2). */
module.exports.sinhSoPhieu = sinhSoPhieu;
/* v11.19: GIẢI NGÂN vay = cặp chuyển thẳng (thu từ vay → chi thẳng NCC). Vế chi sinh bằng ĐÚNG hàm
   này — cùng cột, cùng hai dây nối PhieuThuKemID/PhieuChiKemID, nên xoá/chặn sửa đi theo cặp y như
   phiếu thu chuyển thẳng của khách (v6.54). */
module.exports.taoPhieuChiKemChuyenThang = taoPhieuChiKemChuyenThang;
module.exports.coCotChuyenThang = coCotChuyenThang;
module.exports.soChiTietKH = soChiTietKH;
module.exports.fileCongNoKhach = fileCongNoKhach;
// v10.96: dữ liệu công nợ một khách cho màn Zalo dựng ẢNH (cùng nguồn với file Excel — không thể lệch số).
module.exports.soLieuCongNoKhach = soLieuCongNoKhach;
module.exports.tomTatCongNoKH = tomTatCongNoKH;   // v10.43: file Excel công nợ một khách (Buffer) — gửi qua Zalo / tải về
/* v7.34: mo cho utils/kiem_so_ke_toan.js kiem chung phan VE bang du lieu gia (khong can CSDL).
   Chi de kiem thu - khong route nao dung den. */
module.exports.__kiemThu = {
  veSoKeToan, xeTien, MA_CHUNG_TU, taoTienIch, dongHangTheoChungTu,
  /* v10.13: hai hàm phân loại quỹ — bộ kiểm chạy THẬT, không so chuỗi trong mã nguồn. */
  laChuyenThang, laQuyTienMat, HT_CHUYEN_THANG,
  /* tapCot() cache tap cot theo TEN BANG cho ca doi song tien trinh - dung that thi chi co MOT CSDL
     nen dung. Bo kiem chung lai gia lap nhieu "CSDL" khac nhau trong cung tien trinh, nen phai xoa
     cache giua cac canh, khong thi canh sau doc cot cua canh truoc. */
  xoaCacheCot: () => __capCot.clear()
};
