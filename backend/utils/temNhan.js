/* ================================================================================================
   temNhan.js — v10.47. THIẾT KẾ & IN TEM NHÃN (kiểu BarTender). MỘT công thức, mọi nơi dùng chung.

   Nguyen 2/12/2026 chốt bốn điểm, toàn bộ file này bám theo đó:
     1. Điểm vào in tem = **MỘT LỆNH SẢN XUẤT**. Mã SP / Tên SP / Tên hoá đơn / **Thành phần** lấy từ
        ô đã khai ở *Đơn giá công đoạn may* và *Đơn giá giao gia công* (v10.44b/c + v10.47).
     2. **BỎ Size** khỏi tem — size đã nằm trong tên sản phẩm ("… size 2-7").
     3. **Màu** = danh sách màu của lệnh, lấy ĐÚNG hàm màn Ghi sản lượng đang dùng
        (`utils/anhMauLenh.js → anhMauCuaLenh`). KHÔNG viết câu SQL màu thứ hai.
     4. Mã hàng chưa có mã vạch ⇒ sinh **EAN-13** theo dải GS1 của công ty, CÓ số kiểm tra.

   🔴 BA LUẬT CỦA FILE NÀY
     · Toạ độ mọi khối tính bằng **mm**, gốc = góc trên-trái con tem. Máy in tem nhiệt và AirPrint
       đều làm việc theo mm; quy về px là mỗi máy một cỡ.
     · Dữ liệu trống thì in **chuỗi rỗng hoặc giá trị mặc định của khối** — TUYỆT ĐỐI không in
       "<Empty>" như BarTender (con tem thật Nguyen gửi 2/12 bị đúng lỗi đó).
     · Mẫu mặc định nằm Ở ĐÂY, không chép vào SQL: một nguồn sự thật, sửa một chỗ.
   ================================================================================================ */
'use strict';
const { sql } = require('../db');
const anhMauLenh = require('./anhMauLenh');

/* ------------------------------------------------------------------------------------------------
   NGUỒN DỮ LIỆU gắn được vào một khối. `khoa` là thứ lưu trong JSON mẫu tem; `nhan` để hiện ở trình
   thiết kế. Thêm nguồn mới thì thêm ở ĐÂY và ở `duLieuTemTuLenh` — hai chỗ, cùng file, khỏi lạc.
   ---------------------------------------------------------------------------------------------- */
const NGUON_DU_LIEU = [
  { khoa: '',           nhan: '— Chữ tĩnh (tự gõ) —' },
  { khoa: 'MaSP',       nhan: 'Mã sản phẩm' },
  { khoa: 'TenSP',      nhan: 'Tên sản phẩm (trên tem)' },
  { khoa: 'TenHoaDon',  nhan: 'Tên viết hoá đơn' },
  { khoa: 'TenMau',     nhan: 'Tên màu' },
  { khoa: 'MaVach',     nhan: 'Mã vạch EAN-13' },
  { khoa: 'GiaBan',     nhan: 'Giá bán lẻ' },
  { khoa: 'ThanhPhan',  nhan: 'Thành phần vải' },
  { khoa: 'NamSX',      nhan: 'Năm sản xuất' },
  { khoa: 'MaLenh',     nhan: 'Mã lệnh sản xuất' },
  /* v10.48 (Nguyen 3/12: *"Thêm dải size nếu cần đưa vào"*) — size KHÔNG bắt buộc như v10.47 đã chốt,
     nhưng lệnh nào có dải size (bảng DonHangDaiSize, migration_v859) thì in được nếu muốn. */
  /* v10.54 (Nguyen 3/12): in TỪNG SIZE (2, 3, 4…) chứ không phải tên dải ("2-7") — con tem dán lên
     một sản phẩm có một size. Tách dải ở `utils/daiSize.js`. */
  { khoa: 'Size',       nhan: 'Size (2, 3, 4… — khi in tách theo size)' },
  /* v10.51 (Nguyen 3/12: *"ghép thêm mầu vào sau đuôi theo số thứ tự mầu: …3263/1, /2, /3"*).
     🔴 `MaVachMau` KHÔNG phải một mã vạch EAN-13 hợp lệ — EAN-13 đúng 13 CHỮ SỐ, dấu "/" không mã
     hoá được. Nó là CHUỖI ĐỂ IN RA CHỮ (hoặc để mã hoá bằng Code 128, xem tuỳ chọn của khối mã
     vạch). Gắn nó vào một khối mã vạch kiểu EAN-13 thì khối đó báo đỏ chứ không in bừa. */
  { khoa: 'SttMau',     nhan: 'Số thứ tự màu (1, 2, 3…)' },
  { khoa: 'MaVachMau',  nhan: 'Mã vạch + số màu (…3263/1) — CHỮ, không phải mã vạch' }
];
const KHOA_NGUON = NGUON_DU_LIEU.map(x => x.khoa);
const LOAI_KHOI = ['text', 'barcode', 'anh', 'khung', 'hopquy'];
const CAN_LE = ['trai', 'giua', 'phai'];

/* ------------------------------------------------------------------------------------------------
   EAN-13: 12 chữ số + 1 số kiểm tra. Số kiểm tra = (10 − (Σ lẻ×1 + Σ chẵn×3) mod 10) mod 10,
   đếm vị trí từ 1 bên TRÁI. Kiểm lại bằng mã thật trong ảnh Nguyen gửi: 893624169326|3.
   ---------------------------------------------------------------------------------------------- */
function soKiemTraEAN13(chuoi12) {
  const s = String(chuoi12 || '').replace(/\D/g, '');
  if (s.length !== 12) throw new Error('Phần thân mã vạch phải đúng 12 chữ số (đang có ' + s.length + ').');
  let tong = 0;
  for (let i = 0; i < 12; i++) tong += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (tong % 10)) % 10;
}
function laEAN13HopLe(ma) {
  const s = String(ma || '').replace(/\D/g, '');
  if (s.length !== 13) return false;
  try { return soKiemTraEAN13(s.slice(0, 12)) === Number(s[12]); } catch (e) { return false; }
}

/* ------------------------------------------------------------------------------------------------
   MẪU TEM MẶC ĐỊNH — dựng đúng bố cục con tem thật (ảnh Nguyen gửi 2/12), khổ 70 × 50 mm.
   Toạ độ mm, gốc góc trên-trái. Đổi bố cục thì sửa Ở ĐÂY; mẫu đã lưu trong CSDL không bị đụng.
   ---------------------------------------------------------------------------------------------- */
const MAU_MAC_DINH = {
  TenMau: 'Tem treo sản phẩm (mặc định)',
  MoTa: 'Dựng theo tem thật: mã SP + màu góc trái, mã vạch EAN-13 góc phải, tên SP giữa, giá, thành phần, nơi SX, dấu hợp quy CR.',
  RongMm: 70, CaoMm: 50, SoTemMotHang: 1, SoHangMotTrang: 1, HuongTrang: 'doc', KieuCuon: 'khe',   // v11.37: hàng/trang + hướng trang in; v11.67: loại cuộn — đều lưu trong DuLieuJson.trang
  LeTrenMm: 0, LeTraiMm: 0, GapNgangMm: 0, GapDocMm: 0,
  BoGocMm: 3, VienTem: 1,
  khoi: [
    { id: 't1', loai: 'text', x: 2,    y: 1.5,  rong: 26, cao: 5,   cuChuPt: 11,  dam: 1, can: 'trai', nguon: '',          chuTinh: 'Mã SP:' },
    { id: 't2', loai: 'text', x: 2,    y: 6.5,  rong: 27, cao: 6,   cuChuPt: 13,  dam: 1, can: 'trai', nguon: 'MaSP',      macDinh: '' },
    { id: 't3', loai: 'text', x: 2,    y: 12.5, rong: 27, cao: 4.5, cuChuPt: 9.5, dam: 1, can: 'trai', nguon: 'TenMau',    macDinh: '' },
    { id: 'b1', loai: 'barcode', x: 30, y: 1.5, rong: 38, cao: 13,  cuChuPt: 8,   nguon: 'MaVach', hienSo: 1 },
    /* cao 7.5 chứ KHÔNG 8.5: 18 + 8.5 = 26.5 sẽ ĐÈ lên khối hợp quy h1 (y 25.5) — tên sản phẩm chạm
       vào dấu CR trên tem thật. Bộ kiểm có mục "không khối nào đè lên nhau" bắt đúng chuyện này. */
    { id: 't4', loai: 'text', x: 2,    y: 18,   rong: 66, cao: 7.5, cuChuPt: 11,  dam: 1, can: 'giua', nguon: 'TenSP',     macDinh: '' },
    { id: 't5', loai: 'text', x: 2,    y: 27,   rong: 42, cao: 6,   cuChuPt: 12.5, dam: 1, can: 'trai', nguon: 'GiaBan',   truoc: 'Giá: ', sau: ' VNĐ', dinhDang: 'tien', macDinh: '' },
    { id: 't6', loai: 'text', x: 2,    y: 33.5, rong: 42, cao: 4,   cuChuPt: 7.5, dam: 1, can: 'trai', nguon: 'ThanhPhan', truoc: 'Thành phần: ', macDinh: '' },
    { id: 't7', loai: 'text', x: 2,    y: 38.5, rong: 44, cao: 4,   cuChuPt: 7.5, dam: 1, can: 'trai', nguon: '',          chuTinh: 'SX tại: Công ty TNHH thời trang MOYN' },
    { id: 't8', loai: 'text', x: 2,    y: 42.5, rong: 44, cao: 4,   cuChuPt: 7.5, dam: 1, can: 'trai', nguon: '',          chuTinh: 'thôn Đại Tự, xã Hoài Đức, TP Hà Nội' },
    { id: 'h1', loai: 'hopquy', x: 47, y: 25.5, rong: 21, cao: 13.5, quyChuan: 'QCVN 01:2017/BCT' },
    { id: 't9', loai: 'text', x: 47,   y: 39.5, rong: 21, cao: 4,   cuChuPt: 8,   dam: 1, can: 'giua', nguon: '',          chuTinh: 'TQC 7858' },
    { id: 't10', loai: 'text', x: 47,  y: 43.5, rong: 21, cao: 4,   cuChuPt: 8,   dam: 1, can: 'giua', nguon: 'NamSX',     truoc: 'Năm sx: ', macDinh: '' }
  ]
};

/* ------------------------------------------------------------------------------------------------
   CHUẨN HOÁ MẪU gửi từ trình thiết kế. Người dùng kéo thả nên toạ độ có thể âm / vượt khổ / NaN —
   kẹp hết ở đây, KHÔNG tin số từ trình duyệt. Trả { mau, canhBao[] }.
   ---------------------------------------------------------------------------------------------- */
function soTrong(v, mac, nho, lon) {
  const n = Number(v);
  if (!Number.isFinite(n)) return mac;
  return Math.min(lon, Math.max(nho, Math.round(n * 100) / 100));
}
/* v11.67 (Nguyen 30/12: "không có khe"): LOẠI CUỘN quyết định máy in canh đầu tem bằng gì — 'khe' = cảm biến dò khe giữa hai tem
   (TSPL GAP / ZPL ^MNY), 'lien' = tem liền không khe, máy kéo đúng Cao mỗi trang (GAP 0 / ^MNN — Cao phải là bước tem đo thật),
   'vach' = vạch đen mặt sau liner (BLINE / ^MNM). Lưu trong DuLieuJson.trang, không cột mới. */
const KIEU_CUON = ['khe', 'lien', 'vach'];
function chuanHoaMau(vao) {
  const v = vao || {};
  const canhBao = [];
  const ten = String(v.TenMau || '').trim();
  if (!ten) throw new Error('Mẫu tem phải có tên.');
  const rong = soTrong(v.RongMm, 70, 5, 300);
  const cao = soTrong(v.CaoMm, 50, 5, 300);
  const dsVao = Array.isArray(v.khoi) ? v.khoi : [];
  if (!dsVao.length) throw new Error('Mẫu tem chưa có khối nào.');
  if (dsVao.length > 60) throw new Error('Một mẫu tem tối đa 60 khối (đang có ' + dsVao.length + ').');

  const daDung = new Set();
  const khoi = dsVao.map((k0, i) => {
    const k = k0 || {};
    let id = String(k.id || '').trim().slice(0, 20) || ('k' + (i + 1));
    while (daDung.has(id)) id += '_';          // trùng id thì trình thiết kế chọn nhầm khối
    daDung.add(id);
    const loai = LOAI_KHOI.indexOf(k.loai) !== -1 ? k.loai : 'text';
    const nguon = KHOA_NGUON.indexOf(k.nguon) !== -1 ? k.nguon : '';
    if (k.nguon && KHOA_NGUON.indexOf(k.nguon) === -1) canhBao.push(`Khối ${id}: nguồn dữ liệu "${k.nguon}" không có thật — đã bỏ.`);
    const x = soTrong(k.x, 0, 0, rong);
    const y = soTrong(k.y, 0, 0, cao);
    const r = soTrong(k.rong, 20, 1, rong);
    const c = soTrong(k.cao, 5, 1, cao);
    if (x + r > rong + 0.01 || y + c > cao + 0.01) canhBao.push(`Khối ${id} tràn ra ngoài khổ tem ${rong}×${cao} mm — in ra sẽ bị cắt.`);
    const ra = {
      id, loai, x, y, rong: r, cao: c,
      cuChuPt: soTrong(k.cuChuPt, 9, 3, 72),
      dam: k.dam ? 1 : 0, nghieng: k.nghieng ? 1 : 0,
      /* 🔴 v11.01 — KHỐI KHÔNG PHẢI CHỮ chỉ nghe theo dam/nghieng khi người dùng ĐÃ TỰ TÍCH
         (cờ này, xem dinhDangCua() ở module.temnhan.js — v10.98 mở ô Đậm/Nghiêng cho Mã vạch /
         Hợp quy / Khung, mà mọi khối cũ đều mang sẵn dam:1 nên phải có cờ chọn-dùng, không thì
         mọi mẫu tem cũ đột nhiên đậm lên).
         Thiếu dòng khai này là người dùng tích xong, lưu, mở lại thấy MẤT TÍCH — đúng cái ghi chú
         v10.51 ngay bên dưới cảnh báo, và v10.98 đã vấp đúng vào đó (Nguyen báo 21/12/2026).
         Bản v10.98 còn đặt nhầm tên cờ là `dinhDang` — TRÙNG ô "Định dạng: Tiền" của khối chữ,
         nên giá trị bị chuẩn hoá về '' ngay dưới đây. v11.01 đổi tên thành daChonDamNghieng. */
      daChonDamNghieng: k.daChonDamNghieng ? 1 : 0,
      can: CAN_LE.indexOf(k.can) !== -1 ? k.can : 'trai',
      nguon,
      chuTinh: String(k.chuTinh == null ? '' : k.chuTinh).slice(0, 300),
      truoc: String(k.truoc == null ? '' : k.truoc).slice(0, 60),
      sau: String(k.sau == null ? '' : k.sau).slice(0, 60),
      dinhDang: k.dinhDang === 'tien' ? 'tien' : '',
      macDinh: String(k.macDinh == null ? '' : k.macDinh).slice(0, 120),
      xoay: [0, 90, 180, 270].indexOf(Number(k.xoay)) !== -1 ? Number(k.xoay) : 0
    };
    /* 🔴 v10.51 — BA THUỘC TÍNH MỚI PHẢI KHAI Ở ĐÂY. Hàm này DỰNG LẠI từng khối theo danh sách
       trắng, thuộc tính nào không liệt kê thì BIẾN MẤT lúc lưu — người dùng tick xong, lưu, mở lại
       thấy mất tick mà không hiểu vì sao. Thêm thuộc tính mới cho khối: nhớ thêm vào đây. */
    if (loai === 'barcode') {
      ra.hienSo = k.hienSo === 0 || k.hienSo === false ? 0 : 1;
      if (!ra.nguon) ra.nguon = 'MaVach';
      ra.ghepMau = k.ghepMau ? 1 : 0;                                  // in thêm "/1", "/2"… theo số thứ tự màu
      ra.kieuMa = k.kieuMa === 'code128' ? 'code128' : 'ean13';        // vạch mã hoá cái gì
      if (ra.ghepMau && ra.kieuMa === 'ean13') {
        canhBao.push(`Khối ${id}: vạch vẫn là EAN-13 của mã gốc, phần "/số màu" chỉ IN RA CHỮ dưới mã — máy quét đọc ra mã gốc, không phân biệt được màu. Muốn quét ra phân biệt màu thì chọn kiểu mã Code 128.`);
      }
    }
    /* Cỡ chữ co theo khung khi kéo co dãn (mặc định BẬT). Mẫu cũ không có thuộc tính này ⇒ bật. */
    if (loai === 'text') ra.coChuTheoKhung = (k.coChuTheoKhung === 0 || k.coChuTheoKhung === false) ? 0 : 1;
    if (loai === 'hopquy') ra.quyChuan = String(k.quyChuan || 'QCVN 01:2017/BCT').slice(0, 60);
    /* v10.48 — khối Ảnh VÀ khối Dấu hợp quy đều giữ `src`: hợp quy có ảnh thật thì dùng ảnh,
       không có thì phần mềm tự vẽ bằng SVG (mẫu cũ không phải khai lại). */
    if (loai === 'anh' || loai === 'hopquy') ra.src = String(k.src || '').slice(0, 500);
    /* Chữ tĩnh mà bỏ trống thì khối đó in ra khoảng trắng — nói luôn, đừng để người dùng tưởng mất khối. */
    if (loai === 'text' && !ra.nguon && !ra.chuTinh) canhBao.push(`Khối ${id}: chữ tĩnh đang để trống — tem sẽ không hiện gì ở vị trí đó.`);
    return ra;
  });

  return {
    mau: {
      TenMau: ten.slice(0, 150),
      MoTa: String(v.MoTa || '').slice(0, 300),
      RongMm: rong, CaoMm: cao,
      SoTemMotHang: Math.min(10, Math.max(1, parseInt(v.SoTemMotHang, 10) || 1)),
      SoHangMotTrang: Math.min(50, Math.max(1, parseInt(v.SoHangMotTrang, 10) || 1)),   // v11.37
      HuongTrang: v.HuongTrang === 'ngang' || v.HuongTrang === 'ngang180' ? v.HuongTrang : 'doc',
      KieuCuon: KIEU_CUON.indexOf(v.KieuCuon) !== -1 ? v.KieuCuon : 'khe',   // v11.67
      LeTrenMm: soTrong(v.LeTrenMm, 0, 0, 100), LeTraiMm: soTrong(v.LeTraiMm, 0, 0, 100),
      GapNgangMm: soTrong(v.GapNgangMm, 0, 0, 100), GapDocMm: soTrong(v.GapDocMm, 0, 0, 100),
      BoGocMm: soTrong(v.BoGocMm, 0, 0, 20),
      VienTem: v.VienTem ? 1 : 0,
      khoi
    },
    canhBao
  };
}

/* ------------------------------------------------------------------------------------------------
   DÒ CỘT — nhớ khi ĐÃ có, để chạy migration xong không phải restart pm2.
   ---------------------------------------------------------------------------------------------- */
const _coCot = {};
async function coCot(pool, bang, cot) {
  const k = bang + '.' + cot;
  if (!_coCot[k]) {
    const r = (await pool.request().query(`SELECT COL_LENGTH('dbo.${bang}', '${cot}') AS c`)).recordset[0];
    _coCot[k] = !!(r && r.c != null);
  }
  return _coCot[k];
}
let _coBangMau = false;
async function coBangMauTem(pool) {
  if (!_coBangMau) {
    const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.LabelTemplates', 'U') AS id`)).recordset[0];
    _coBangMau = !!(r && r.id != null);
  }
  return _coBangMau;
}

/* ------------------------------------------------------------------------------------------------
   DỮ LIỆU TEM CỦA MỘT LỆNH SẢN XUẤT.
   Trả { lenh:{...}, mau:[{MauSacID, TenMau, LinkAnh}], canhBao:[] }.
   🔴 Màu KHÔNG tự truy vấn — gọi đúng `anhMauCuaLenh` của màn Ghi sản lượng (một nghiệp vụ một luồng).
   ---------------------------------------------------------------------------------------------- */
async function duLieuTemTuLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) throw new Error('Thiếu lệnh sản xuất.');
  const coTenTem = await coCot(pool, 'DonHangSanXuat', 'TenSanPhamTem');
  const coTenHD = await coCot(pool, 'DonHangSanXuat', 'TenHoaDonSP');
  const coTP = await coCot(pool, 'DonHangSanXuat', 'ThanhPhanVai');
  const coMaSP = await coCot(pool, 'DonHangSanXuat', 'MaSanPham');
  const coIn = await coCot(pool, 'DonHangSanXuat', 'TemInLuc');   // v10.48: dấu vết đã in
  const coGiaLenh = await coCot(pool, 'DonHangSanXuat', 'GiaBanLe');   // v10.49: giá bán lẻ khai trên lệnh

  const r = (await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 1 d.DonHangID, d.MaDH, d.TenSanPham, d.NgayDat,
           ${/* 🔴 TemInLuc là DATETIME2 — ĐỪNG trả đối tượng Date: driver mssql gắn nhãn UTC, màn hình
                 cộng thêm 7 giờ và ngày nhảy sang hôm sau sau 17h. CONVERT 120 ra chuỗi 'YYYY-MM-DD HH:MM:SS'
                 ngay trong SQL — đúng luật "trả chuỗi không Z" của dự án. */''}
           ${coIn ? "CONVERT(varchar(19), d.TemInLuc, 120) AS TemInLuc, d.TemInSoLan"
                  : "CAST(NULL AS varchar(19)) AS TemInLuc, CAST(NULL AS INT) AS TemInSoLan"},
           ${coMaSP ? 'd.MaSanPham' : "CAST(NULL AS NVARCHAR(50)) AS MaSanPham"},
           ${coTenTem ? 'd.TenSanPhamTem' : "CAST(NULL AS NVARCHAR(255)) AS TenSanPhamTem"},
           ${coTenHD ? 'd.TenHoaDonSP' : "CAST(NULL AS NVARCHAR(255)) AS TenHoaDonSP"},
           ${coTP ? 'd.ThanhPhanVai' : "CAST(NULL AS NVARCHAR(255)) AS ThanhPhanVai"},
           ${coGiaLenh ? 'd.GiaBanLe' : 'CAST(NULL AS DECIMAL(14,2)) AS GiaBanLe'}
      FROM DonHangSanXuat d WHERE d.DonHangID = @id`)).recordset[0];
  if (!r) throw new Error('Không thấy lệnh sản xuất #' + id + '.');

  const maSP = String(r.MaSanPham || '').trim().toUpperCase();
  const canhBao = [];
  if (!maSP) canhBao.push('Lệnh này chưa khai Mã sản phẩm — đặt ở Tài liệu KT › Đơn giá công đoạn may (hoặc Đơn giá giao gia công).');
  if (!String(r.TenSanPhamTem || '').trim()) canhBao.push('Chưa khai Tên sản phẩm trên tem — tem sẽ dùng tên của lệnh.');
  if (coTP && !String(r.ThanhPhanVai || '').trim()) canhBao.push('Chưa khai Thành phần vải — dòng thành phần trên tem sẽ trống.');
  if (!coTP) canhBao.push('Máy chủ chưa chạy database\\migration_v921.sql — chưa có ô Thành phần vải.');

  /* Giá bán lẻ nằm ở THẺ KHO (TheKhoHangHoa.GiaBan), tra theo mã sản phẩm của lệnh — cùng luật
     "mã hàng thẻ kho = MaSanPham" của v10.44. Chưa có thẻ kho thì giá trống, nói rõ. */
  let theKho = null;
  if (maSP) {
    theKho = (await pool.request().input('m', sql.NVarChar(50), maSP)
      .query('SELECT TOP 1 MaHangID, MaHang, TenHang, GiaBan, MaBarcode FROM TheKhoHangHoa WHERE MaHang = @m')).recordset[0] || null;
    if (!theKho) canhBao.push(`Mã ${maSP} chưa có trong Thẻ kho hàng hoá — chưa lưu được mã vạch (giá lấy từ Giá bán lẻ khai trên lệnh).`);
  }
  /* 🔴 GIÁ BÁN LẺ TRÊN TEM (Nguyen 3/12: *"khi in tem chưa có nhập kho nên chưa có giá, vậy giá bán
     lẻ đang lấy ở đâu?"*). Tem in TRƯỚC khi nhập kho nên mã thường CHƯA có thẻ kho.
     Thứ tự: THẺ KHO (nếu đã khai) › GIÁ CỦA LỆNH (ô ở Tem nhãn › Thông tin sản phẩm).
     Giữ đúng luật v6.99 "thẻ kho đã khai thì thắng lệnh" đang dùng cho tên viết hoá đơn. */
  const giaTheKho = theKho && Number(theKho.GiaBan) > 0 ? Number(theKho.GiaBan) : null;
  const giaLenh = Number(r.GiaBanLe) > 0 ? Number(r.GiaBanLe) : null;
  const giaTem = giaTheKho != null ? giaTheKho : giaLenh;
  if (giaTem == null) canhBao.push('Chưa có giá bán: khai ô "Giá bán lẻ" ở tab Thông tin sản phẩm (hoặc khai Giá bán ở Thẻ kho) — không thì dòng giá trên tem để trống.');
  else if (giaTheKho != null && giaLenh != null && giaTheKho !== giaLenh)
    canhBao.push(`Giá thẻ kho (${giaTheKho}) khác giá khai trên lệnh (${giaLenh}) — tem in theo THẺ KHO.`);

  const mauGoc = await anhMauLenh.anhMauCuaLenh(pool, id);
  /* 🔴 v10.75: màu KHÔNG còn tự suy từ dòng vải nữa (Nguyen: *"Tên màu bắt buộc đặt tay"*), nên
     LỆNH CŨ mở ra là trống — câu cảnh báo phải chỉ đúng chỗ khai, không thì người dùng đi tìm ở Ra lệnh SX. */
  if (!mauGoc.length) canhBao.push('Lệnh này chưa khai màu nào — vào tab Thông tin sản phẩm, bấm 🎨 Màu, rồi "＋ Thêm màu" hoặc "⤓ Chép màu từ vải của lệnh xuống".');
  /* 🔴 v10.51 — SỐ THỨ TỰ MÀU (Nguyen 3/12: *"…3263/1, /2, /3"*). Số này = ĐÚNG VỊ TRÍ MÀU ĐANG
     HIỆN ở bảng nhập số tem — thấy sao in vậy, không có thứ tự ngầm nào khác.
     ⚠️ GIỚI HẠN PHẢI BIẾT: thứ tự do `anhMauCuaLenh` quyết định — từ v10.75 là `ORDER BY a.ThuTu,
     ms.TenMau` trên DonHangAnhMau, tức THỨ TỰ KHAI TAY ở Tem nhãn › Thông tin sản phẩm. Thêm/bớt màu
     là THỨ TỰ ĐỔI ⇒ đợt tem in sau đánh số khác đợt trước. Muốn khoá cứng số màu thì phải lưu nó
     xuống CSDL (một migration) — chưa làm, chờ Nguyen chốt. */
  const mau = mauGoc.map((m, i) => Object.assign({}, m, { Stt: i + 1 }));

  /* v10.48 — DẢI SIZE của lệnh (bảng DonHangDaiSize, migration_v859). Chỉ ĐƯA RA; màn in quyết định
     có tách tem theo size hay không ("thêm dải size NẾU CẦN"). Lệnh không khai dải thì mảng rỗng và
     màn in giữ nguyên cách cũ (mỗi màu một loại tem). */
  /* 🔴 `DonHangDaiSize` KHÔNG chỉ chứa dải size: từ v9.23 (migration_v885) nó có cột
     `LoaiTach IN (N'DAI', N'MAU')` — dòng 'MAU' là **tách MẪU cùng dải size** ("Mẫu 1 in chó",
     "Mẫu 2 in thỏ"), không phải size. Lấy cả hai thì tem in ra "Size: Mẫu 2 in thỏ" (rà chéo 3/12).
     Máy chưa chạy v885 thì chưa có cột ⇒ try/catch lùi về câu không lọc. */
  let daiSize = [];
  const docDai = async (coLoc) => (await pool.request().input('id', sql.Int, id)
    .query(`SELECT TenDai, HeSo, ThuTu FROM DonHangDaiSize
             WHERE DonHangID = @id${coLoc ? " AND ISNULL(LoaiTach, N'DAI') = N'DAI'" : ''}
             ORDER BY ISNULL(ThuTu, 2147483647), ID`)).recordset
    .map(x => ({ TenDai: x.TenDai, HeSo: Number(x.HeSo) || 0 }));
  try { daiSize = await docDai(true); }
  catch (e) {
    try { daiSize = await docDai(false); }     // chưa có cột LoaiTach
    catch (e2) { daiSize = []; }               // chưa chạy migration_v859 — không có dải, không vỡ màn
  }
  /* v10.54 (Nguyen 3/12: *"Dải size chỗ này hiện lên TỪNG SIZE, ví dụ: 2,3,4,5"*) — con tem dán
     lên MỘT sản phẩm có MỘT size, nên tách tên dải ("2-7") thành từng size. Luật tách để riêng ở
     `utils/daiSize.js`: màn khác cần tách y hệt thì gọi lại, không chép công thức thứ hai. */
  const tachSize = require('./daiSize').sizeCuaLenh(daiSize);
  tachSize.canhBao.forEach(c => canhBao.push(c));

  /* Năm SX: mặc định lấy NĂM CỦA LỆNH (NgayDat). Người in sửa được trước khi in.
     🔴 `NgayDat` là DATE ⇒ driver mssql trả về ĐỐI TƯỢNG Date, KHÔNG phải chuỗi. `String(Date).slice(0,4)`
     ra "Mon " — tem sẽ in "Năm sx: Mon " trên MỌI con tem (rà chéo 2/12 bắt được). Lấy năm bằng
     getFullYear của giờ máy (= giờ VN), KHÔNG cắt chuỗi, KHÔNG toISOString.
     ⚠️ GIẢ ĐỊNH — Nguyen chưa chốt: lệnh đặt cuối năm mà sản xuất sang năm sau thì phải sửa tay. */
  let namSX = String(new Date().getFullYear());
  if (r.NgayDat) {
    const d = r.NgayDat instanceof Date ? r.NgayDat : new Date(r.NgayDat);
    if (!isNaN(d.getTime())) namSX = String(d.getFullYear());
  }

  return {
    lenh: {
      DonHangID: r.DonHangID, MaLenh: r.MaDH || '',
      MaSP: maSP,
      TenSP: String(r.TenSanPhamTem || r.TenSanPham || '').trim(),
      TenHoaDon: String(r.TenHoaDonSP || '').trim(),
      ThanhPhan: String(r.ThanhPhanVai || '').trim(),
      GiaBan: giaTem, GiaTheKho: giaTheKho, GiaLenh: giaLenh,   // v10.49: tem dùng GiaBan (đã chọn nguồn)
      MaVach: theKho ? String(theKho.MaBarcode || '').trim() : '',
      NamSX: namSX,
      MaHangID: theKho ? theKho.MaHangID : null,
      /* Dấu vết in: hiện "đã in N lần, lần cuối …" ở màn in. KHÔNG khoá việc in lại. */
      TemInLuc: r.TemInLuc || null, TemInSoLan: Number(r.TemInSoLan) || 0
    },
    mau, daiSize,
    /* `sizeIn` = danh sách TỪNG SIZE để dựng lưới Màu × Size ở màn in (v10.54). `daiSize` vẫn giữ
       nguyên để màn hình còn nói được "lệnh này có 2 dải: 2-7, 8-12". */
    sizeIn: tachSize.sizes,
    canhBao
  };
}

/* ------------------------------------------------------------------------------------------------
   v10.48 — DANH SÁCH LỆNH để CHỌN ở màn in tem (Nguyen: *"list từ danh sách lệnh sx, cái nào in rồi
   tự đánh dấu đã in"*). Câu nhẹ: chỉ các cột cần cho ô chọn, có ô tìm, giới hạn số dòng.
   🔴 KHÔNG mượn `GET /api/qlsx/orders`: route đó không nhận tham số tìm (kéo về TOÀN BỘ lệnh kèm 6
   truy vấn con) và gác chức năng 'orders' nên người chỉ được in tem sẽ bị 403.
   ---------------------------------------------------------------------------------------------- */
async function danhSachLenhInTem(pool, tuyChon) {
  const o = tuyChon || {};
  const tim = String(o.tim || '').trim();
  const soDong = Math.min(200, Math.max(10, parseInt(o.soDong, 10) || 60));
  const coIn = await coCot(pool, 'DonHangSanXuat', 'TemInLuc');
  const coMaSP = await coCot(pool, 'DonHangSanXuat', 'MaSanPham');
  const coTenTem = await coCot(pool, 'DonHangSanXuat', 'TenSanPhamTem');
  /* 🔴 v10.81 — bật cờ ảnh-theo-màu TRƯỚC khi dựng câu: `COT_ANH_LENH` chỉ thêm bậc `DonHangAnhMau`
     khi cờ đã bật (anhMauLenh.coBang). Không gọi thì danh sách này mất một bậc ảnh so với các màn
     khác — cùng một lệnh mà hai màn ra hai ảnh. Hàm có nhớ kết quả nên gọi mỗi lần là rẻ. */
  try { await require('./anhMauLenh').coBang(pool); } catch (e) { /* chưa chạy v918: thang ảnh cũ, không lỗi */ }
  const rq = pool.request();
  let loc = '';
  if (tim) { rq.input('t', sql.NVarChar(200), '%' + tim + '%'); loc = ' WHERE (d.MaDH LIKE @t OR d.TenSanPham LIKE @t' + (coMaSP ? ' OR d.MaSanPham LIKE @t' : '') + ')'; }
  const r = await rq.query(`
    SELECT TOP (${soDong}) d.DonHangID, d.MaDH, d.TenSanPham, d.NgayDat,
           ${require('./anhLenhSX').COT_ANH_LENH('d')},
           ${coMaSP ? 'd.MaSanPham' : "CAST(NULL AS NVARCHAR(50)) AS MaSanPham"},
           ${coTenTem ? 'd.TenSanPhamTem' : "CAST(NULL AS NVARCHAR(255)) AS TenSanPhamTem"},
           ${coIn ? "CONVERT(varchar(19), d.TemInLuc, 120) AS TemInLuc, d.TemInSoLan"
                  : "CAST(NULL AS varchar(19)) AS TemInLuc, CAST(NULL AS INT) AS TemInSoLan"}
      FROM DonHangSanXuat d${loc}
     ORDER BY d.DonHangID DESC`);
  return r.recordset.map(x => ({
    DonHangID: x.DonHangID, MaLenh: x.MaDH || '',
    MaSP: String(x.MaSanPham || '').trim(),
    TenSP: String(x.TenSanPhamTem || x.TenSanPham || '').trim(),
    /* NgayDat là DATE (không giờ) ⇒ lấy năm/tháng/ngày của chính đối tượng Date là đúng.
       TemInLuc là DATETIME2 ⇒ ĐÃ được CONVERT thành chuỗi ngay trong SQL, KHÔNG đụng Date nữa
       (để Date thì driver gắn nhãn UTC và ngày nhảy sang hôm sau sau 17h — rà chéo 3/12). */
    NgayDat: x.NgayDat ? ngayVN(x.NgayDat) : '',
    TemInLuc: String(x.TemInLuc || ''),
    TemInSoLan: Number(x.TemInSoLan) || 0,
    Anh: x.Anh || null   // v10.81
  }));
}
function ngayVN(d) {
  const v = d instanceof Date ? d : new Date(d);
  if (isNaN(v.getTime())) return '';
  const h2 = (n) => String(n).padStart(2, '0');
  return `${v.getFullYear()}-${h2(v.getMonth() + 1)}-${h2(v.getDate())}`;
}

/* Đánh dấu ĐÃ IN — cộng thêm một lần, ghi giờ và người in. KHÔNG khoá: in lại bao nhiêu lần cũng
   được (xưởng in thiếu tem thì phải in bù). Chưa chạy migration_v922 thì bỏ qua, không báo lỗi:
   mất dấu vết còn hơn chặn người ta in. */
async function danhDauDaInTem(pool, donHangID, userId) {
  const id = parseInt(donHangID, 10);
  if (!(id > 0)) throw new Error('Thiếu lệnh sản xuất.');
  /* Dò CẢ BA cột: migration chạy nửa chừng (có TemInLuc, chưa có TemInBoi) thì câu UPDATE sẽ ném
     lỗi và việc in bị kêu oan. Thiếu cột nào thì bỏ cột đó ra khỏi câu ghi. */
  const coLuc = await coCot(pool, 'DonHangSanXuat', 'TemInLuc');
  const coLan = await coCot(pool, 'DonHangSanXuat', 'TemInSoLan');
  const coBoi = await coCot(pool, 'DonHangSanXuat', 'TemInBoi');
  if (!coLuc) return { ghi: false, lyDo: 'Chưa chạy database\\migration_v922.sql — không lưu được dấu vết đã in.' };
  await pool.request().input('id', sql.Int, id).input('u', sql.Int, userId || null)
    .query(`UPDATE DonHangSanXuat
               SET TemInLuc = SYSDATETIME()${coLan ? ', TemInSoLan = ISNULL(TemInSoLan, 0) + 1' : ''}${coBoi ? ', TemInBoi = @u' : ''}
             WHERE DonHangID = @id`);
  if (!coLan) return { ghi: true, soLan: 1 };
  const r = (await pool.request().input('id', sql.Int, id)
    .query('SELECT TOP 1 TemInSoLan FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
  return { ghi: true, soLan: Number(r && r.TemInSoLan) || 1 };
}

/* ------------------------------------------------------------------------------------------------
   SINH MÃ VẠCH EAN-13 theo dải GS1 của công ty (CauHinh khoá 'TEM_GS1').
   🔴 Số kế tiếp đọc THẲNG từ TheKhoHangHoa.MaBarcode đang có cùng tiền tố — không nuôi bộ đếm riêng
   (hai nguồn là sẽ có ngày lệch rồi cấp trùng mã). Ghi vào đúng dòng thẻ kho của mã sản phẩm.
   KHÔNG tự tạo thẻ kho: tạo mã hàng là việc của Thẻ kho / Nhập kho, không phải của màn in tem.
   ---------------------------------------------------------------------------------------------- */
const KHOA_GS1 = 'TEM_GS1';
async function docCauHinhGS1(pool) {
  const r = (await pool.request().input('k', sql.VarChar(50), KHOA_GS1)
    .query('SELECT TOP 1 GiaTri FROM CauHinh WHERE Khoa = @k')).recordset[0];
  let o = {};
  try { o = r && r.GiaTri ? JSON.parse(r.GiaTri) : {}; } catch (e) { o = {}; }
  return {
    tienTo: String(o.tienTo || '').replace(/\D/g, ''),
    batDau: Number(o.batDau) > 0 ? Math.floor(Number(o.batDau)) : 1,
    bat: !!o.bat
  };
}
async function luuCauHinhGS1(pool, vao) {
  const tienTo = String((vao && vao.tienTo) || '').replace(/\D/g, '');
  if (tienTo && (tienTo.length < 6 || tienTo.length > 11)) {
    throw new Error('Tiền tố GS1 phải dài 6–11 chữ số (mã quốc gia + mã doanh nghiệp). Đang nhập ' + tienTo.length + ' chữ số.');
  }
  const o = { tienTo, batDau: Number((vao && vao.batDau)) > 0 ? Math.floor(Number(vao.batDau)) : 1, bat: !!(vao && vao.bat) };
  const gt = JSON.stringify(o);
  await pool.request().input('k', sql.VarChar(50), KHOA_GS1).input('v', sql.NVarChar(sql.MAX), gt)
    .query(`IF EXISTS (SELECT 1 FROM CauHinh WHERE Khoa = @k) UPDATE CauHinh SET GiaTri = @v, UpdatedAt = SYSDATETIME() WHERE Khoa = @k;
            ELSE INSERT INTO CauHinh (Khoa, GiaTri) VALUES (@k, @v);`);
  return o;
}
/* Cấp mã vạch cho MỘT mã hàng. Trả { ma, moi:boolean }. Đã có mã hợp lệ thì GIỮ NGUYÊN. */
async function capMaVachChoMaHang(pool, maHangID) {
  const id = parseInt(maHangID, 10);
  if (!(id > 0)) throw new Error('Thiếu mã hàng thẻ kho.');
  const cf = await docCauHinhGS1(pool);
  if (!cf.bat || !cf.tienTo) throw new Error('Chưa bật / chưa khai dải GS1 của công ty — khai ở màn Tem nhãn › Dải mã vạch GS1 trước khi sinh mã.');
  const soLe = 12 - cf.tienTo.length;
  if (soLe < 1) throw new Error('Tiền tố GS1 quá dài, không còn chỗ cho số thứ tự sản phẩm.');

  const cu = (await pool.request().input('id', sql.Int, id)
    .query('SELECT TOP 1 MaHang, MaBarcode FROM TheKhoHangHoa WHERE MaHangID = @id')).recordset[0];
  if (!cu) throw new Error('Không thấy mã hàng #' + id + ' trong Thẻ kho.');
  if (laEAN13HopLe(cu.MaBarcode)) return { ma: String(cu.MaBarcode).replace(/\D/g, ''), moi: false };

  /* Số lớn nhất ĐÃ CẤP trong cùng dải: cắt phần thân (bỏ số kiểm tra) rồi lấy đuôi. */
  /* 🔴 ĐỌC SỐ LỚN NHẤT + GHI phải nằm TRONG MỘT GIAO DỊCH, và đọc bằng UPDLOCK/HOLDLOCK.
     Không thì HAI mã hàng KHÁC NHAU cấp cùng lúc sẽ cùng đọc được một MAX ⇒ cùng ra một EAN-13 ⇒
     cả hai UPDATE đều thành công (hai dòng khác nhau) ⇒ hai sản phẩm khác nhau MANG CÙNG MÃ VẠCH.
     Bán ra rồi thì không gỡ lại được (rà chéo 2/12). Lưới thứ hai là chỉ mục UNIQUE ở migration_v921.
     ⚠️ LEN() của SQL Server bỏ qua khoảng trắng cuối ⇒ cắt trắng trước khi đo. */
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const r = (await new sql.Request(tx).input('t', sql.NVarChar(20), cf.tienTo + '%')
      .query(`SELECT MAX(TRY_CONVERT(BIGINT, SUBSTRING(MaBarcode, ${cf.tienTo.length + 1}, ${soLe}))) AS Lon
                FROM TheKhoHangHoa WITH (UPDLOCK, HOLDLOCK)
               WHERE MaBarcode LIKE @t AND LEN(LTRIM(RTRIM(MaBarcode))) = 13`)).recordset[0];
    /* v10.48 (Nguyen 3/12: *"Mã vạch sinh ra check với mã hiện tại mã hàng trong tồn kho hàng hóa
       không được trùng"*): số kế tiếp theo MAX là chưa đủ — trong bảng có thể có mã NHẬP TAY đúng
       bằng số sắp cấp (khác cách viết, có khoảng trắng, hoặc khai ngoài dải). Đối chiếu TOÀN BỘ
       `TheKhoHangHoa.MaBarcode` cho từng số ứng viên, trùng thì nhảy số tiếp. */
    let ke = Math.max(cf.batDau, (Number(r && r.Lon) || 0) + 1);
    let ma = null, daDung = '';
    for (let lan = 0; lan < 50 && !ma; lan++, ke++) {
      if (String(ke).length > soLe) throw new Error('Dải GS1 đã dùng hết số (' + soLe + ' chữ số). Khai thêm dải mới.');
      const than = cf.tienTo + String(ke).padStart(soLe, '0');
      const thu = than + String(soKiemTraEAN13(than));
      const dung = (await new sql.Request(tx).input('m', sql.NVarChar(50), thu)
        .query(`SELECT TOP 1 MaHang FROM TheKhoHangHoa WITH (UPDLOCK, HOLDLOCK)
                 WHERE LTRIM(RTRIM(ISNULL(MaBarcode, ''))) = @m`)).recordset[0];
      if (!dung) ma = thu; else daDung = dung.MaHang;
    }
    if (!ma) throw new Error('Thử 50 số liên tiếp đều đã có mã hàng dùng (gần nhất: ' + daDung + ') — kiểm tra lại dải GS1 / số bắt đầu.');

    /* Ghi theo GIÁ TRỊ CŨ vừa đọc (khoá lạc quan), KHÔNG theo điều kiện "chưa hợp lệ":
       mã dài 13 nhưng SAI số kiểm tra thì `laEAN13HopLe` cho đi tiếp, mà điều kiện cũ
       (IS NULL / rỗng / LEN <> 13) lại đều sai ⇒ không ghi được dòng nào ⇒ nút "Sinh EAN-13" chết
       vĩnh viễn, bấm bao nhiêu lần cũng trả về đúng cái mã hỏng. */
    const cuStr = cu.MaBarcode == null ? '' : String(cu.MaBarcode);
    const kq = await new sql.Request(tx).input('id', sql.Int, id)
      .input('ma', sql.NVarChar(50), ma).input('cu', sql.NVarChar(50), cuStr)
      .query(`UPDATE TheKhoHangHoa SET MaBarcode = @ma
               WHERE MaHangID = @id AND ISNULL(MaBarcode, '') = @cu`);
    if (!kq.rowsAffected[0]) {
      await tx.rollback();
      const lai = (await pool.request().input('id', sql.Int, id)
        .query('SELECT TOP 1 MaBarcode FROM TheKhoHangHoa WHERE MaHangID = @id')).recordset[0];
      return { ma: String((lai && lai.MaBarcode) || '').replace(/\D/g, ''), moi: false };
    }
    await tx.commit();
    return { ma, moi: true };
  } catch (e) {
    try { await tx.rollback(); } catch (e2) { /* đã rollback */ }
    if (/UX_TheKhoHangHoa_MaVach|duplicate key/i.test(String(e.message || ''))) {
      throw new Error('Mã vạch vừa sinh đã có người khác dùng — bấm lại một lần nữa.');
    }
    throw e;
  }
}

/* ------------------------------------------------------------------------------------------------
   MẪU TEM: đọc / tạo mặc định lần đầu. Bảng rỗng ⇒ dựng MAU_MAC_DINH (một nguồn sự thật, không seed SQL).
   ---------------------------------------------------------------------------------------------- */
function mauTuDong(row) {
  let khoi = [], trang = {};
  try {
    const j = JSON.parse(row.DuLieuJson);
    khoi = Array.isArray(j) ? j : (Array.isArray(j.khoi) ? j.khoi : []);
    trang = (!Array.isArray(j) && j && typeof j.trang === 'object' && j.trang) || {};   // v11.37: { soHang, huong } — mẫu cũ (mảng) ⇒ mặc định
  } catch (e) { khoi = []; trang = {}; }
  return {
    MauTemID: row.MauTemID, TenMau: row.TenMau, MoTa: row.MoTa || '',
    RongMm: Number(row.RongMm), CaoMm: Number(row.CaoMm), SoTemMotHang: Number(row.SoTemMotHang),
    SoHangMotTrang: Math.min(50, Math.max(1, parseInt(trang.soHang, 10) || 1)),   // v11.37
    HuongTrang: trang.huong === 'ngang' || trang.huong === 'ngang180' ? trang.huong : 'doc',
    KieuCuon: KIEU_CUON.indexOf(trang.kieuCuon) !== -1 ? trang.kieuCuon : 'khe',   // v11.67: mẫu cũ ⇒ có khe
    LeTrenMm: Number(row.LeTrenMm), LeTraiMm: Number(row.LeTraiMm),
    GapNgangMm: Number(row.GapNgangMm), GapDocMm: Number(row.GapDocMm),
    BoGocMm: Number(row.BoGocMm), VienTem: row.VienTem ? 1 : 0,
    LaMacDinh: row.LaMacDinh ? 1 : 0, khoi
  };
}
async function danhSachMau(pool, userId) {
  if (!(await coBangMauTem(pool))) throw new Error('Chưa chạy database\\migration_v921.sql (bảng LabelTemplates).');
  let ds = (await pool.request().query(
    `SELECT MauTemID, TenMau, MoTa, RongMm, CaoMm, SoTemMotHang, LeTrenMm, LeTraiMm, GapNgangMm, GapDocMm,
            BoGocMm, VienTem, LaMacDinh, DuLieuJson
       FROM LabelTemplates WHERE NgungDung = 0 ORDER BY LaMacDinh DESC, TenMau`)).recordset;
  if (!ds.length) {
    /* 🔴 Bảng "rỗng" có thể là vì mẫu mặc định bị NGỪNG DÙNG chứ không phải chưa có: `UQ_LabelTemplates_Ten`
       khi đó sẽ chặn INSERT và màn Tem nhãn hỏng vĩnh viễn, không có đường gỡ từ giao diện (rà chéo 2/12).
       Có dòng cùng tên thì DÙNG LẠI nó thay vì chèn mới. */
    const cu = (await pool.request().input('t', sql.NVarChar(150), MAU_MAC_DINH.TenMau)
      .query('SELECT TOP 1 MauTemID FROM LabelTemplates WHERE TenMau = @t')).recordset[0];
    if (cu) await pool.request().input('id', sql.Int, cu.MauTemID)
      .query('UPDATE LabelTemplates SET NgungDung = 0, LaMacDinh = 1, UpdatedAt = SYSDATETIME() WHERE MauTemID = @id');
    else await luuMau(pool, Object.assign({}, MAU_MAC_DINH, { LaMacDinh: 1 }), null, userId);
    ds = (await pool.request().query(
      `SELECT MauTemID, TenMau, MoTa, RongMm, CaoMm, SoTemMotHang, LeTrenMm, LeTraiMm, GapNgangMm, GapDocMm,
              BoGocMm, VienTem, LaMacDinh, DuLieuJson
         FROM LabelTemplates WHERE NgungDung = 0 ORDER BY LaMacDinh DESC, TenMau`)).recordset;
  }
  return ds.map(mauTuDong);
}
/* Lưu (thêm mới khi mauTemID rỗng, sửa khi có). Trả { mauTemID, canhBao }. */
async function luuMau(pool, vao, mauTemID, userId) {
  if (!(await coBangMauTem(pool))) throw new Error('Chưa chạy database\\migration_v921.sql (bảng LabelTemplates).');
  const { mau, canhBao } = chuanHoaMau(vao);
  /* v11.37: DuLieuJson = { khoi, trang } — mauTuDong đọc được cả dạng cũ (mảng khối thuần). Hai số nhỏ, không đẻ cột mới. */
  const json = JSON.stringify({ khoi: mau.khoi, trang: { soHang: mau.SoHangMotTrang, huong: mau.HuongTrang, kieuCuon: mau.KieuCuon } });
  const id = parseInt(mauTemID, 10);
  const rq = pool.request()
    .input('ten', sql.NVarChar(150), mau.TenMau).input('mota', sql.NVarChar(300), mau.MoTa)
    .input('rong', sql.Decimal(7, 2), mau.RongMm).input('cao', sql.Decimal(7, 2), mau.CaoMm)
    .input('sotem', sql.Int, mau.SoTemMotHang)
    .input('ltren', sql.Decimal(7, 2), mau.LeTrenMm).input('ltrai', sql.Decimal(7, 2), mau.LeTraiMm)
    .input('gn', sql.Decimal(7, 2), mau.GapNgangMm).input('gd', sql.Decimal(7, 2), mau.GapDocMm)
    .input('bogoc', sql.Decimal(7, 2), mau.BoGocMm).input('vien', sql.Bit, mau.VienTem ? 1 : 0)
    .input('json', sql.NVarChar(sql.MAX), json).input('u', sql.Int, userId || null)
    .input('md', sql.Bit, vao && vao.LaMacDinh ? 1 : 0);
  let ra;
  try {
    if (id > 0) {
      ra = await rq.input('id', sql.Int, id).query(`
        UPDATE LabelTemplates SET TenMau=@ten, MoTa=@mota, RongMm=@rong, CaoMm=@cao, SoTemMotHang=@sotem,
               LeTrenMm=@ltren, LeTraiMm=@ltrai, GapNgangMm=@gn, GapDocMm=@gd, BoGocMm=@bogoc, VienTem=@vien,
               DuLieuJson=@json, UpdatedAt=SYSDATETIME()
         WHERE MauTemID=@id;
        SELECT @id AS MauTemID;`);
    } else {
      ra = await rq.query(`
        INSERT INTO LabelTemplates (TenMau, MoTa, RongMm, CaoMm, SoTemMotHang, LeTrenMm, LeTraiMm, GapNgangMm,
                                    GapDocMm, BoGocMm, VienTem, DuLieuJson, LaMacDinh, NguoiTaoID)
        OUTPUT INSERTED.MauTemID
        VALUES (@ten, @mota, @rong, @cao, @sotem, @ltren, @ltrai, @gn, @gd, @bogoc, @vien, @json, @md, @u);`);
    }
  } catch (e) {
    /* v10.50 — TÊN MẪU TRÙNG. `UQ_LabelTemplates_Ten` ném Msg 2627/2601 kèm nguyên câu tiếng Anh
       "Violation of UNIQUE KEY constraint..." — người dùng đọc xong không biết phải sửa cái gì.
       Trình thiết kế đã chặn trùng trước khi gửi, nhưng hai người cùng lưu một lúc (hoặc gọi API
       thẳng) vẫn rơi vào đây, nên phải dịch ở CẢ HAI đầu.
       `e.number` là của mssql; bản bọc qua tedious thì số nằm ở `originalError.info.number`. */
    const soLoi = Number((e && e.number) || (e && e.originalError && e.originalError.info && e.originalError.info.number) || 0);
    if (soLoi === 2627 || soLoi === 2601) {
      throw new Error('Đã có mẫu tem tên "' + mau.TenMau + '". Mỗi mẫu phải một tên khác nhau — đổi tên rồi lưu lại.');
    }
    throw e;
  }
  const moiID = ra.recordset && ra.recordset[0] ? Number(ra.recordset[0].MauTemID) : id;
  /* Đặt mặc định: chỉ MỘT mẫu được là mặc định, bỏ cờ của các mẫu khác. */
  if (vao && vao.LaMacDinh) {
    await pool.request().input('id', sql.Int, moiID)
      .query('UPDATE LabelTemplates SET LaMacDinh = CASE WHEN MauTemID = @id THEN 1 ELSE 0 END');
  }
  return { mauTemID: moiID, canhBao };
}

/* ================================================================================================
   v10.57 — IN TEM TỪ MÃ HÀNG CÓ SẴN TRONG THẺ KHO (không qua lệnh sản xuất)

   Nguyen 5/12: *"thêm in từ mã hàng có sẵn trong thẻ kho, có thể thay đổi được tên, thành phần,
   size, mã vạch (vì trong kho hàng hóa có những mã cần dán lại tem hoặc thay đổi thông tin)"*.

   🔴 TRẢ VỀ ĐÚNG HÌNH DẠNG của `duLieuTemTuLenh` — `{ lenh, mau, daiSize, sizeIn, canhBao }` — để
   màn in dùng CHUNG một hàm vẽ, một hàm dựng danh sách tem, một đường in. Trả hình dạng khác là
   màn in có hai nhánh song song, sửa một bên quên bên kia.
   Khác biệt duy nhất: `lenh.DonHangID = null` (không có lệnh) ⇒ màn in KHÔNG đánh dấu "đã in" và
   KHÔNG hiện dải size của lệnh. Mã hàng gắn với lệnh nào thì vẫn ghi `MaLenh` để nhìn cho biết.
   ---------------------------------------------------------------------------------------------- */
async function danhSachMaHangInTem(pool, tuyChon) {
  const o = tuyChon || {};
  const tim = String(o.tim || '').trim();
  const soDong = Math.min(200, Math.max(10, parseInt(o.soDong, 10) || 60));
  const rq = pool.request();
  let loc = '';
  if (tim) {
    rq.input('t', sql.NVarChar(200), '%' + tim + '%');
    loc = " WHERE (h.MaHang LIKE @t OR h.TenHang LIKE @t OR ISNULL(h.MaBarcode, '') LIKE @t)";
  }
  /* v10.81: cùng lý do như danhSachLenhInTem — bật cờ ảnh-theo-màu trước khi dựng câu. */
  try { await require('./anhMauLenh').coBang(pool); } catch (e) { /* chưa chạy v918 */ }
  const r = await rq.query(`
    SELECT TOP (${soDong}) h.MaHangID, h.MaHang, h.TenHang, h.MaBarcode, h.GiaBan, d.MaDH,
           ${require('./anhLenhSX').COT_ANH_MA_HANG('h', 'd')}
      FROM TheKhoHangHoa h
      LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID${loc}
     ORDER BY h.MaHangID DESC`);
  return r.recordset.map(x => ({
    MaHangID: Number(x.MaHangID), MaHang: x.MaHang || '', TenHang: x.TenHang || '',
    MaVach: String(x.MaBarcode || '').trim(), GiaBan: x.GiaBan == null ? null : Number(x.GiaBan),
    MaLenh: x.MaDH || '',
    Anh: x.Anh || null   // v10.81
  }));
}

async function duLieuTemTuMaHang(pool, maHangID) {
  const id = parseInt(maHangID, 10);
  if (!(id > 0)) throw new Error('Thiếu mã hàng.');
  const coHD = await require('./maHangCapNhat').coCotTenHoaDon(pool).catch(() => false);
  const coTP = await coCot(pool, 'DonHangSanXuat', 'ThanhPhanVai');
  const h = (await pool.request().input('id', sql.Int, id).query(`
    SELECT TOP 1 h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.MaBarcode, h.DonHangID,
           ${coHD ? 'h.TenHoaDon' : "CAST(NULL AS NVARCHAR(255)) AS TenHoaDon"},
           d.MaDH, d.TenSanPhamTem,
           ${coTP ? 'd.ThanhPhanVai' : "CAST(NULL AS NVARCHAR(255)) AS ThanhPhanVai"}
      FROM TheKhoHangHoa h
      LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID
     WHERE h.MaHangID = @id`)).recordset[0];
  if (!h) throw new Error('Không thấy mã hàng #' + id + ' trong Thẻ kho.');

  const canhBao = [];
  if (!String(h.MaBarcode || '').trim()) canhBao.push('Mã hàng này chưa có mã vạch — sửa tay ở ô Mã vạch, hoặc sang tab Dải mã vạch GS1 để cấp.');
  /* Màu lấy từ THẺ KHO CHI TIẾT MÀU (bảng của chính mã hàng), KHÔNG lấy theo lệnh: in lại tem cho
     hàng đang nằm trong kho thì màu phải là màu đang có trong kho. */
  const mau = (await pool.request().input('h', sql.Int, id).query(`
    SELECT ms.MauSacID, ms.TenMau, t.LinkAnh
      FROM TheKhoChiTietMau t JOIN MauSac ms ON ms.MauSacID = t.MauSacID
     WHERE t.MaHangID = @h ORDER BY ms.TenMau`)).recordset
    .map((x, i) => ({ MauSacID: Number(x.MauSacID), TenMau: x.TenMau, LinkAnh: x.LinkAnh || null, Nguon: x.LinkAnh ? 'thekho' : null, Stt: i + 1 }));
  if (!mau.length) canhBao.push('Mã hàng này chưa khai màu nào trong Thẻ kho — thêm màu ở Thẻ kho hàng hoá, hoặc in một loại tem chung không có tên màu.');

  return {
    lenh: {
      /* 🔴 DonHangID = null là DẤU HIỆU "in từ mã hàng": màn in dựa vào đó để KHÔNG đánh dấu đã in
         (dấu vết đã in nằm trên LỆNH, mã hàng không có chỗ ghi). */
      DonHangID: null, MaLenh: h.MaDH || '', TuMaHang: true,
      MaSP: h.MaHang || '',
      TenSP: String(h.TenSanPhamTem || h.TenHang || '').trim(),
      TenHoaDon: String(h.TenHoaDon || '').trim(),
      ThanhPhan: String(h.ThanhPhanVai || '').trim(),
      GiaBan: h.GiaBan == null ? null : Number(h.GiaBan),
      GiaTheKho: h.GiaBan == null ? null : Number(h.GiaBan), GiaLenh: null,
      MaVach: String(h.MaBarcode || '').trim(),
      NamSX: String(new Date().getFullYear()),
      MaHangID: Number(h.MaHangID),
      TemInLuc: null, TemInSoLan: 0
    },
    mau, daiSize: [], sizeIn: [], canhBao
  };
}

/* ================================================================================================
   v10.57 — DANH SÁCH MÃ VẠCH ĐÃ CẤP TRONG DẢI GS1 + THU HỒI

   Nguyen 5/12: *"Dải mã vạch khi mã được tạo thể hiện list ở dưới gắn với mã hàng nào lệnh sx nào,
   có thể xóa đi tạo lại được"*.

   🔴 "Xoá" ở đây = XOÁ MÃ VẠCH KHỎI MÃ HÀNG (`MaBarcode = NULL`), KHÔNG xoá mã hàng, KHÔNG xoá
   dòng nào. Và số vừa thu hồi KHÔNG được cấp lại cho ai: số kế tiếp vẫn tính theo MAX của dải.
   Cố tình như vậy — tái dùng một số đã từng in lên tem là hai sản phẩm khác nhau mang cùng mã vạch
   trong lịch sử bán hàng, không gỡ lại được.
   ---------------------------------------------------------------------------------------------- */
async function danhSachMaVachDaCap(pool, tuyChon) {
  const o = tuyChon || {};
  const cf = await docCauHinhGS1(pool);
  const soDong = Math.min(500, Math.max(10, parseInt(o.soDong, 10) || 200));
  const rq = pool.request();
  /* Khai dải rồi thì chỉ liệt kê mã TRONG dải; chưa khai thì liệt kê mọi mã 13 số (để vẫn nhìn
     được hiện trạng, không trả bảng rỗng khó hiểu). */
  let loc = "WHERE LEN(LTRIM(RTRIM(ISNULL(h.MaBarcode, '')))) = 13";
  if (cf.tienTo) { rq.input('t', sql.NVarChar(20), cf.tienTo + '%'); loc += ' AND h.MaBarcode LIKE @t'; }
  const r = await rq.query(`
    SELECT TOP (${soDong}) h.MaHangID, h.MaHang, h.TenHang, h.MaBarcode, h.DonHangID, d.MaDH
      FROM TheKhoHangHoa h
      LEFT JOIN DonHangSanXuat d ON d.DonHangID = h.DonHangID
      ${loc}
     ORDER BY h.MaBarcode`);
  return {
    tienTo: cf.tienTo || '',
    rows: r.recordset.map(x => ({
      MaHangID: Number(x.MaHangID), MaHang: x.MaHang || '', TenHang: x.TenHang || '',
      MaVach: String(x.MaBarcode || '').trim(),
      DonHangID: x.DonHangID == null ? null : Number(x.DonHangID), MaLenh: x.MaDH || '',
      HopLe: laEAN13HopLe(x.MaBarcode)
    }))
  };
}

async function thuHoiMaVach(pool, maHangID) {
  const id = parseInt(maHangID, 10);
  if (!(id > 0)) throw new Error('Thiếu mã hàng.');
  const cu = (await pool.request().input('id', sql.Int, id)
    .query('SELECT TOP 1 MaHang, MaBarcode FROM TheKhoHangHoa WHERE MaHangID = @id')).recordset[0];
  if (!cu) throw new Error('Không thấy mã hàng #' + id + ' trong Thẻ kho.');
  const ma = String(cu.MaBarcode || '').trim();
  if (!ma) return { ma: '', maHang: cu.MaHang, daTrong: true };
  /* Ghi theo GIÁ TRỊ CŨ (khoá lạc quan): người khác vừa đổi mã vạch trong lúc mình mở màn hình thì
     KHÔNG xoá nhầm mã mới của họ. */
  const kq = await pool.request().input('id', sql.Int, id).input('cu', sql.NVarChar(50), ma)
    .query(`UPDATE TheKhoHangHoa SET MaBarcode = NULL
             WHERE MaHangID = @id AND LTRIM(RTRIM(ISNULL(MaBarcode, ''))) = @cu`);
  if (!kq.rowsAffected[0]) throw new Error('Mã vạch của mã hàng này vừa được người khác đổi — tải lại danh sách rồi thử lại.');
  return { ma, maHang: cu.MaHang, daTrong: false };
}

module.exports = {
  chuanHoaMau, mauTuDong,   // v11.37: để bộ kiểm chạy thật
  NGUON_DU_LIEU, LOAI_KHOI, MAU_MAC_DINH,
  danhSachMaHangInTem, duLieuTemTuMaHang, danhSachMaVachDaCap, thuHoiMaVach,   // v10.57
  soKiemTraEAN13, laEAN13HopLe, chuanHoaMau,
  duLieuTemTuLenh, danhSachLenhInTem, danhDauDaInTem, danhSachMau, luuMau,
  docCauHinhGS1, luuCauHinhGS1, capMaVachChoMaHang,
  coBangMauTem
};
