/* ==================================================================================================
   utils/khoanVay.js — LUẬT ĐỌC CỦA TIỀN VAY  (v11.08, Nguyen 22/12/2026)

   Nguyen chốt: *"tiền vay trả nợ thẳng ncc không về quỹ"*.

   --------------------------------------------------------------------------------------------------
   NGHIỆP VỤ
   --------------------------------------------------------------------------------------------------
   Ngân hàng giải ngân THẲNG vào tài khoản nhà cung cấp. Tiền không vào két, không vào tài khoản nào
   của công ty. Sau lần giải ngân đó:
       · nợ phải trả NGÂN HÀNG   TĂNG   (nằm ở bảng KhoanVay)
       · nợ phải trả NHÀ CUNG CẤP GIẢM  (nằm ở PhieuChi — đường đang chạy, không đẻ đường thứ hai)
       · quỹ tiền mặt / quỹ ngân hàng   KHÔNG ĐỔI
   Vay KHÔNG phải doanh thu, nên TUYỆT ĐỐI không sinh phiếu thu cho nó.

   --------------------------------------------------------------------------------------------------
   🔴 VÌ SAO DÙNG LẠI HinhThuc = 'Chuyển thẳng' CHỨ KHÔNG ĐẺ CHUỖI MỚI
   --------------------------------------------------------------------------------------------------
   congno.js có `laQuyTienMat(h)` = `h !== 'Chuyển khoản' && h !== 'Chuyển thẳng'` — tức là RƠI XUỐNG
   ĐÁY: mọi giá trị lạ đều thành QUỸ TIỀN MẶT. Thêm một hình thức mới kiểu 'Vay trả thẳng' là tiền vay
   âm thầm chui vào két, đúng y lỗi v10.13 (chính 'Chuyển thẳng' đã rơi vào quỹ tiền mặt suốt từ v6.54
   đến v10.13 mà không ai thấy, vì cặp thu/chi triệt tiêu nhau nên SỐ DƯ vẫn đúng).
   Dùng lại 'Chuyển thẳng' thì baocao.js (v7.94 `quaQuy`) và congno.js (v10.13 `laQuyTienMat`) đã loại
   nó khỏi quỹ sẵn — KHÔNG phải sửa gì ở phần tính số dư.

   --------------------------------------------------------------------------------------------------
   🔴 NHƯNG CÓ MỘT CHỖ PHẢI SỬA: LUẬT "CHUYỂN THẲNG PHẢI ĐI THÀNH CẶP"
   --------------------------------------------------------------------------------------------------
   'Chuyển thẳng' của v6.54 LUÔN là một CẶP: một phiếu thu (khách trả) sinh đúng một phiếu chi (trả
   NCC). baocao.js và congno.js đều đo phần LỆCH giữa hai vế và kêu lên khi khác 0 — vì lệch nghĩa là
   có phiếu mồ côi ghi từ hồi chưa chạy migration_v675.

   Giải ngân vay thì CHỈ CÓ VẾ CHI, không có vế thu — vế đối ứng của nó là dư nợ vay, nằm ở bảng
   KhoanVay chứ không phải ở PhieuThu. Để nguyên thì màn báo cáo tài chính sẽ kêu:
       "Có 1.000.000.000 đ tiền Chuyển thẳng chưa thành cặp thu–chi …"
   — sai hoàn toàn về bản chất, mà lại còn to bằng cả khoản vay.

   ⛔ ĐỪNG CHỮA BẰNG CÁCH SINH MỘT PHIẾU THU GIẢ cho đủ cặp. Phiếu thu nghĩa là "mình đã nhận tiền",
   mà mình không hề nhận. Đó là bóp dữ liệu lúc GHI để chiều một phép kiểm lúc ĐỌC — đúng cái bẫy
   v10.68 (CLAUDE.md §5: *cần dùng chung thì OR lúc ĐỌC, đừng bóp dữ liệu lúc GHI*).
   ⇒ Ghi đúng sự thật (một phiếu chi, không vế thu) rồi dạy phép đo biết loại giải ngân ra.

   --------------------------------------------------------------------------------------------------
   KHÔNG PHỤ THUỘC mssql — file này chỉ có hàm thuần + chuỗi SQL, để bộ kiểm chạy thật được.
   ================================================================================================== */

/* ⚠️ PHẢI GIỐNG TỪNG KÝ TỰ với HT_CHUYEN_THANG ở routes/congno.js và routes/baocao.js.
   Ba bản sao này là nợ kỹ thuật CỐ Ý GIỮ: gộp lại nghĩa là sửa hai file đang chạy thật chỉ để cho
   đẹp (§0.1-5 bảo sửa tối thiểu). Đổi lại, kiem_khoan_vay.js đối chiếu cả ba chuỗi — lệch một dấu
   là bộ kiểm đỏ ngay, không đợi tới lúc tiền chui nhầm quỹ. */
const HT_KHONG_QUA_QUY = 'Chuyển thẳng';

/* Phiếu này có đi qua quỹ nào của mình không? */
function laKhongQuaQuy(hinhThuc) {
  return String(hinhThuc == null ? '' : hinhThuc).trim() === HT_KHONG_QUA_QUY;
}

/* Biểu thức SQL trả 0/1: dòng phiếu chi này có phải một lần GIẢI NGÂN VAY không.
   `p` = bí danh bảng ('c', 'pc'...); để rỗng khi câu SQL không đặt bí danh.
   ⚠️ CHỈ gọi khi đã dò thấy cột PhieuChi.KhoanVayID (migration_v933). Gõ cứng vào câu SQL mà CSDL
   chưa chạy migration là "Invalid column name" ⇒ VỠ CẢ báo cáo tài chính, không chỉ mất một dòng
   (đúng cảnh báo đã viết sẵn cho LaChuyenQuy ở baocao.js). */
function sqlCoGiaiNganVay(p, coCotKem) {
  const tp = p ? String(p) + '.' : '';
  /* v11.19 (Nguyen: *"tôi muốn có nghiệp vụ THU từ vay, CHI cho ncc"*): giải ngân nay ghi thành
     CẶP chuyển thẳng (phiếu thu từ vay → phiếu chi thẳng NCC), tức có đủ hai vế như khách trả thẳng.
     Cặp đủ thì phép đo lệch tự ra 0 — KHÔNG được trừ vế chi ra nữa, trừ là tạo lệch ảo đúng bằng
     khoản vay (phần thu còn, phần chi bị bỏ).
     Chỉ còn phải trừ phiếu chi giải ngân MỒ CÔI — ghi khi CSDL chưa có cột ghép cặp (migration_v675)
     hoặc dữ liệu cũ của v11.08 (một phiếu chi đơn). Nhận ra bằng PhieuThuKemID IS NULL.
     `coCotKem` = CSDL đã có PhieuChi.PhieuThuKemID chưa — gõ cứng tên cột vào câu SQL khi chưa có là
     "Invalid column name" vỡ cả báo cáo (cùng bẫy đã ghi cho LaChuyenQuy). */
  if (coCotKem) {
    return 'CASE WHEN ' + tp + 'KhoanVayID IS NOT NULL AND ' + tp + 'PhieuThuKemID IS NULL THEN 1 ELSE 0 END';
  }
  return 'CASE WHEN ' + tp + 'KhoanVayID IS NULL THEN 0 ELSE 1 END';
}

/* Dòng đã gom (có cột LaGiaiNganVay) này là giải ngân vay? */
function laGiaiNganVay(row) {
  return Number((row || {}).LaGiaiNganVay || 0) === 1;
}

/* Dòng 'Chuyển thẳng' này có BẮT BUỘC phải có vế đối ứng bên phiếu thu không?
   Có  → khách trả thẳng cho NCC (v6.54): thiếu vế kia là dữ liệu hỏng, phải kêu.
   Không → giải ngân vay: vế đối ứng là dư nợ ở bảng KhoanVay, lệch là ĐÚNG. */
function canCapThuChi(row) {
  const r = row || {};
  return laKhongQuaQuy(r.HinhThuc) && !laGiaiNganVay(r);
}

/* Câu chữ dùng chung cho mọi màn, để sổ quỹ và báo cáo tài chính không gọi hai tên khác nhau. */
const TEN_DONG_GIAI_NGAN = 'Giải ngân vay trả thẳng NCC';

module.exports = {
  HT_KHONG_QUA_QUY, TEN_DONG_GIAI_NGAN,
  laKhongQuaQuy, sqlCoGiaiNganVay, laGiaiNganVay, canCapThuChi
};
