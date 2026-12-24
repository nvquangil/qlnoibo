/* ==================================================================================================
   utils/giaBanTheoNhom.js — GIÁ BÁN TÍNH TỪ GIÁ THÀNH, THEO NHÓM KHÁCH   (v11.09, 22/12/2026)

   Nguyen: *"thêm phần tính giá bán từ giá thành sản phẩm … nhiều cột giá cho từng loại khách hàng,
   cách tính lấy giá vốn * % (tự gõ) … có thể thêm cột so sánh lãi xuất"*

   --------------------------------------------------------------------------------------------------
   MỘT NGHIỆP VỤ = MỘT LUỒNG (§0.2)
   --------------------------------------------------------------------------------------------------
   Giá bán hiện ở Danh sách Giá thành, in ra giấy, và xuất Excel — BA chỗ. Ba chỗ chép tay cùng một
   phép nhân là ba con số khác nhau khi ai đó sửa một chỗ (đúng vụ phải-thu-khách sai 640 triệu ở
   v9.86, và vụ "khách của hội thoại" ở v10.66). Vì vậy phép tính nằm ở ĐÂY, không ở route, không ở
   màn hình.

   KHÔNG phụ thuộc `mssql` — chỉ hàm thuần, để bộ kiểm chạy THẬT được chứ không phải đọc chữ.

   --------------------------------------------------------------------------------------------------
   🔴 HAI GIÁ GỐC, ĐỪNG LẪN — ĐÂY LÀ CHỖ DỄ MẤT TIỀN NHẤT CỦA TÍNH NĂNG NÀY
   --------------------------------------------------------------------------------------------------
   Màn Giá thành có HAI con số (v10.76, Nguyen đã chọn giữ cả hai):

     giaThanhCat  = chi phí ÷ TỔNG SỔ CẮT        → Nguyen chốt: ĐÂY là số đem nhân %  ⇒ RA GIÁ BÁN
     giaVonThat   = chi phí ÷ SL QC đạt/nhập kho → số nạp vào GiaVonHangHoa            ⇒ TÍNH LÃI

   Cắt 1.000 / đạt 950 thì `giaThanhCat` THẤP hơn giá vốn thật ~5%: 5 triệu chi phí của 50 cái hỏng
   không cái nào gánh (chính cảnh báo v10.76).

   ⇒ Nếu lấy `giaThanhCat` làm luôn mẫu số tính lãi thì cột "lãi trên giá vốn" sẽ LUÔN ra đúng bằng
   `% đã gõ − 100` — tức chỉ nhắc lại con số vừa gõ, và che mất đúng 5% đang thiếu. Gõ 130% tưởng
   lãi 30%, thực tế lãi ~23,5% trên giá vốn.
   ⇒ Nên LÃI tính theo GIÁ VỐN THẬT khi lệnh đã chốt. Chưa chốt thì đành lấy tạm `giaThanhCat` và
   PHẢI nói ra là tạm (`laiTheoTam = true`) — không được im lặng đưa ra một con số đẹp hơn sự thật.
   ================================================================================================== */

/* Số về dạng dùng được; thứ gì không ra số thì thành null chứ KHÔNG thành 0.
   0 và "chưa có" là hai chuyện khác nhau: giá bán 0 đồng là bán cho, còn chưa có giá thì để trống. */
function so(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
const lam2 = (n) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------------------------------------
   GIÁ BÁN = giá gốc × % ÷ 100, rồi làm tròn về bội số (nếu có khai).
   `phanTram` = 130 nghĩa là bán bằng 130% giá gốc — KHÔNG phải cộng thêm 130%.
   ------------------------------------------------------------------------------------------------ */
function tinhGiaBan(giaGoc, phanTram, lamTron) {
  const g = so(giaGoc), p = so(phanTram);
  if (g === null || p === null || !(g > 0) || !(p > 0)) return null;
  const thoCapNhat = g * p / 100;
  const b = so(lamTron);
  /* Làm tròn về bội số b. b không hợp lệ (âm, 0, không phải số) ⇒ coi như không làm tròn, chứ không
     chia cho 0 rồi ra Infinity. */
  if (b !== null && b > 0) return Math.round(thoCapNhat / b) * b;
  return lam2(thoCapNhat);
}

/* ------------------------------------------------------------------------------------------------
   HAI CÁCH TÍNH LÃI — Nguyen chốt hiện CẢ HAI.
     · trên GIÁ BÁN : (bán − vốn) / bán   — cùng công thức `TyLeLai` của Báo cáo kinh doanh
                                            (baocao.js: (doanhThu − giaVon) / doanhThu * 100).
     · trên GIÁ VỐN : (bán − vốn) / vốn   — kiểu "ăn mấy phần trăm vốn".
   Vốn = 100k, bán = 130k ⇒ 23,08% trên giá bán, 30% trên giá vốn. Hai con số đều đúng, khác mẫu số.
   ------------------------------------------------------------------------------------------------ */
function laiTrenGiaBan(giaBan, giaVon) {
  const b = so(giaBan), v = so(giaVon);
  if (b === null || v === null || !(b > 0)) return null;
  return lam2((b - v) / b * 100);
}
function laiTrenGiaVon(giaBan, giaVon) {
  const b = so(giaBan), v = so(giaVon);
  if (b === null || v === null || !(v > 0)) return null;
  return lam2((b - v) / v * 100);
}

/* ------------------------------------------------------------------------------------------------
   MỘT DÒNG NHÓM KHÁCH TRONG DANH MỤC  →  MỘT CỘT GIÁ (hoặc không).
   Chỉ nhóm có tích `HienCotGiaBan` VÀ đã khai % mới thành cột — nhóm khai nửa chừng mà vẫn hiện là
   một cột trống chình ình trên bảng báo giá.
   ------------------------------------------------------------------------------------------------ */
function cotGiaCua(nhom) {
  const n = nhom || {};
  const pt = so(n.PhanTramGiaBan);
  if (!Number(n.HienCotGiaBan)) return null;
  if (pt === null || !(pt > 0)) return null;
  return {
    nhomKhachHangID: Number(n.NhomKhachHangID) || null,
    tenNhom: String(n.TenNhom == null ? '' : n.TenNhom),
    phanTram: pt,
    lamTron: so(n.LamTronGiaBan) || null,
    /* Bán dưới giá vốn là chuyện có thật (xả hàng tồn, khách chiến lược) nên KHÔNG chặn — nhưng
       màn hình phải kêu lên, kẻo gõ nhầm 13 thành ra bán bằng 13% giá vốn mà không ai thấy. */
    duoiGiaVon: pt < 100
  };
}
function cacCotGia(dsNhom) {
  return (Array.isArray(dsNhom) ? dsNhom : []).map(cotGiaCua).filter(Boolean);
}

/* ------------------------------------------------------------------------------------------------
   TÍNH CẢ MỘT DÒNG BẢNG GIÁ CHO MỘT LỆNH.
     giaThanhCat = giá gốc để NHÂN %   (Nguyen chốt: chia sổ cắt)
     giaVonThat  = giá vốn đã chốt     (chia nhập kho/QC) — dùng để TÍNH LÃI; null thì lấy tạm giá gốc
   ------------------------------------------------------------------------------------------------ */
function dongGiaBan(giaThanhCat, giaVonThat, cot) {
  const goc = so(giaThanhCat);
  const vonChot = so(giaVonThat);
  /* 🔴 Mẫu số tính lãi: giá vốn THẬT nếu có. Không có thì lấy tạm giá gốc và GHI CỜ `laiTheoTam`
     để màn hình nói ra — xem khối ghi chú đầu file. */
  const von = (vonChot !== null && vonChot > 0) ? vonChot : goc;
  const giaBan = tinhGiaBan(goc, cot && cot.phanTram, cot && cot.lamTron);
  return {
    giaBan,
    laiTrenBan: laiTrenGiaBan(giaBan, von),
    laiTrenVon: laiTrenGiaVon(giaBan, von),
    vonDungTinhLai: von,
    laiTheoTam: !(vonChot !== null && vonChot > 0)
  };
}

module.exports = { so, tinhGiaBan, laiTrenGiaBan, laiTrenGiaVon, cotGiaCua, cacCotGia, dongGiaBan };
