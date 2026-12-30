/* ================================================================================================
   kiem_cot_migration.js — KIỂM CÁC CỘT DO MIGRATION THÊM VÀO ĐÃ CÓ THẬT TRÊN CSDL CHƯA

   Vì sao cần: `coCotQLSX()` (và các hàm dò cột khác) **cache kết quả vĩnh viễn trong tiến trình**.
   Chạy migration SAU `pm2 restart` ⇒ cột có trong CSDL nhưng phần mềm vẫn nhớ là "không có" ⇒
   tính năng chết CÂM, không báo lỗi gì. Đây là cái bẫy đã ghi trong
   feedback_qlnoibo_chay_migration_sau_pm2_phai_restart.

   Dùng CHÍNH cấu hình CSDL của phần mềm (backend/db.js + backend/.env) nên không thể sai chuỗi kết
   nối như gõ tay `sqlcmd -S .`.

   Chạy:  cd D:\QLSX\backend  &&  node utils\kiem_cot_migration.js
   Chỉ ĐỌC, không sửa gì. KHÔNG cần copy sang D:\ — nhưng copy cũng vô hại.
   ================================================================================================ */
const path = require('path');
/* 🔴 Nạp .env bằng ĐƯỜNG DẪN TUYỆT ĐỐI TRƯỚC khi require('../db'): db.js đọc biến môi trường ngay
   lúc nạp module, và nó gọi dotenv.config() KHÔNG kèm path ⇒ phụ thuộc thư mục đang đứng. Chạy từ
   D:\QLSX thay vì D:\QLSX\backend là nó đọc nhầm file khác (hoặc không có file nào). */
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { getPool } = require('../db');

/* Mỗi dòng: [bản, bảng, cột, mô tả ngắn để biết hỏng thì MẤT TÍNH NĂNG GÌ]

   🔴 TÊN BẢNG PHẢI TRA TỪ FILE MIGRATION, ĐỪNG NHỚ THEO TRÍ NHỚ. Bản đầu của chính file này ghi
   `TheKhoHangHoa.TenSanPhamTem` và `PhieuBanHang.MauDaChotCai` — cả hai bảng đều CÓ THẬT nên công cụ
   báo "THIẾU CỘT" nghe rất thuyết phục, suýt đẩy Nguyen đi chạy migration trên CSDL thật (2026-11-09).
   Đúng phải là `DonHangSanXuat` và `PhieuBanHangChiTiet`.
   Thêm dòng mới thì mở `database\migration_vNNN.sql` ra chép đúng tên trong câu `ALTER TABLE`. */
const CAN_CO = [
  ['v885 (v9.23)', 'DonHangDaiSize', 'LoaiTach', 'tách theo MẪU cùng dải size — thiếu thì chỉ tách được theo DẢI'],
  ['v886 (v9.32)', 'PhieuChi', 'NhanVienID', 'phiếu chi cho nhân viên — thiếu thì không chọn được người'],
  ['v886 (v9.32)', 'PhieuChi', 'LoaiChiNV', 'phân biệt Tạm ứng / Khác'],
  ['v886 (v9.32)', 'PhieuChi', 'TruLuongNam', 'tháng-năm trừ lương của khoản tạm ứng'],
  ['v886 (v9.32)', 'PhieuChi', 'TruLuongThang', 'tháng-năm trừ lương của khoản tạm ứng'],
  ['v835', 'DonHangSanXuat', 'TenSanPhamTem', 'tên sản phẩm in lên tem'],
  ['v884', 'PhieuBanHangChiTiet', 'MauDaChotCai', 'hàng mẫu khách mua luôn'],
  ['migration_v931 (v10.93)', 'DonHangSoDoNhatKy', 'HanhDong', 'lịch sử sửa sơ đồ — thiếu thì lan toả vẫn chạy nhưng KHÔNG lưu vết'],
  ['migration_v931 (v10.93)', 'DonHangSoDoNhatKy', 'GiaTriCu', 'cột ghi "từ mã rập nào" — thiếu thì lịch sử không nói được đổi từ đâu'],
  ['migration_v931 (v10.93)', 'DonHangSoDoNhatKy', 'SoBanGhiGiuNguyen', 'đếm bản ghi gõ tay giữ nguyên — thiếu là đang chạy bản migration cũ'],
  ['migration_v932 (v10.99)', 'DonHangSanXuat', 'SLThanhPham', 'ô nhập SL thành phẩm của lệnh giao gia công đóng gói — thiếu thì giá thành lệnh đó không có mẫu số để chia'],
  ['migration_v933 (v11.07)', 'KhoanVayKyTra', 'LaiThucTe', 'số lãi NGÂN HÀNG BÁO — thiếu cột này thì chỉ còn số phần mềm ước, mà số ước không được dùng để ghi sổ'],
  ['migration_v933 (v11.08)', 'PhieuChi', 'KhoanVayID', 'tiền vay trả thẳng NCC — thiếu cột này thì không ghi được lần giải ngân, và báo cáo tài chính sẽ kêu "chuyển thẳng chưa thành cặp thu–chi" đúng bằng cả khoản vay'],
  ['migration_v934 (v11.09)', 'NhomKhachHang', 'PhanTramGiaBan', '% giá bán của nhóm khách — thiếu cột này thì màn Giá thành không có cột giá bán nào'],
  ['migration_v934 (v11.09)', 'DonHangSanXuat', 'GiaThanhCat', 'giá thành chia SỔ CẮT, số đem nhân % — CHỈ để báo giá, không bao giờ nạp vào giá vốn'],
  ['migration_v935 (v11.19)', 'PhieuThu', 'KhoanVayID', 'phiếu thu "thu từ vay" — thiếu thì giải ngân vẫn ghi được nhưng không tra ngược được khoản vay'],
  ['migration_v935 (v11.19)', 'KhoanVayKyTra', 'DaTraLai', 'tách trả LÃI / trả GỐC từng kỳ — thiếu thì chỉ trả được cả hai cùng lúc'],
  ['migration_v935 (v11.19)', 'KhoanVayKyTra', 'PhieuChiLaiID', 'nối kỳ → phiếu chi trả lãi — thiếu thì phiếu chi trả nợ xoá lẻ được, kỳ vẫn ghi đã trả'],
  /* 🔴 v11.56 (24/12/2026, vấp thật trên máy chủ): dòng trên từng THIẾU DẤU PHẨY cuối. JS không báo lỗi cú pháp: hai mảng kề nhau
     `[...]\n[...]` được hiểu là PHÉP LẤY CHỈ SỐ (toán tử phẩy ⇒ lấy phần tử theo chuỗi cuối) ⇒ một phần tử thành undefined ⇒
     bộ kiểm sập "Cannot read properties of undefined (reading '1')" ⇒ .bat tưởng THIẾU CỘT, không restart. Nay có gác ở dưới. */
  ['migration_v930 (v10.88)', 'CameraPCCC', 'RtspUrl', 'PCCC — danh mục camera; thiếu bảng thì màn PCCC báo phải chạy migration_v930'],
  ['migration_v930 (v10.88)', 'CanhBaoChay', 'LoaiCanhBao', 'PCCC — nhật ký cảnh báo cháy/khói; thiếu thì không ghi được cảnh báo'],
  ['migration_v937 (v11.32)', 'DanhMucMaRap', 'MaRap', 'danh mục mã rập — thiếu bảng thì tab Danh mục mã rập báo 503 bảo chạy migration'],
  ['migration_v937 (v11.32)', 'DanhMucMaRapAnh', 'TenFile', 'ảnh của mã rập (file ở backend/marap_files) — thiếu bảng thì không tải ảnh được'],
  ['migration_v939 (v11.40)', 'Users', 'FailedLoginAttempts', 'khoá tài khoản khi dò mật khẩu — thiếu thì chỉ còn lớp chặn theo IP trong RAM'],
  ['migration_v939 (v11.40)', 'Users', 'LockoutUntil', 'khoá tài khoản đến lúc nào — thiếu thì không khoá theo tài khoản, không báo Telegram'],
  ['migration_v940 (v11.48)', 'CameraPCCC', 'MucDich', 'tách camera soi vải khỏi camera cháy — thiếu thì Kho vải › Kiểm vải báo chạy migration_v940'],
  ['migration_v940 (v11.48)', 'PhienKiemVai', 'CameraIds', 'phiên kiểm vải — thiếu bảng thì không bắt đầu kiểm được'],
  ['migration_v940 (v11.48)', 'VaiLoi', 'PHash', 'lỗi vải + mã băm ảnh để tìm lỗi giống — thiếu bảng thì không ghi được lỗi'],
  ['migration_v941 (v11.54)', 'CanhBaoChay', 'AnhHash', 'PCCC học báo giả theo hình — thiếu thì không nhớ được mẫu và AI không xác minh (màn Kênh báo nói rõ)'],
  ['migration_v941 (v11.54)', 'CanhBaoChay', 'BoMau', 'mẫu báo giả bị bỏ khi từng làm sót cháy thật — thiếu là migration_v941 chưa chạy đủ'],
  ['migration_v943 (v11.60)', 'CanhBaoChay', 'TuLocSoLan', 'gom các lần tự lọc trùng vào một dòng — thiếu thì mỗi phút lại một dòng "Tự lọc" như trước v11.60'],
  ['migration_v943 (v11.60)', 'CanhBaoChay', 'TuLocLanCuoi', 'lúc tự lọc gần nhất của dòng gom — thiếu là migration_v943 chưa chạy đủ'],
  ['migration_v944 (v11.73)', 'TheKhoHangHoa', 'ViTriKho', 'vị trí dãy / kệ của mã hàng trong kho — thiếu thì tab Thẻ kho ghi "chưa có cột", không sửa được vị trí (sơ đồ kho bước 2 cũng cần)'],
  ['migration_v944 (v11.74)', 'DonHangSanXuat', 'ViTriKho', 'vị trí ghi ở công đoạn Kho nhập của lệnh — thiếu thì form Kho nhập báo thiếu cột, phiếu nhập kho không chép được vị trí sang thẻ kho mới sinh'],
  ['migration_v945 (v11.77)', 'DonHangAnhMau', 'MauVaiID', 'mối nối màu thành phẩm ↔ màu vải (một màu, bản đầu) — v11.78 đọc lùi về cột này khi chưa có bảng DonHangMauVai'],
  ['migration_v946 (v11.78)', 'DonHangMauVai', 'MauVaiID', 'bảng nối MỘT màu thành phẩm – NHIỀU màu vải của lệnh — thiếu bảng thì ô "Màu vải" ở Tem nhãn › 🎨 Màu khoá, phiếu nhập chỉ đối chiếu Kho nhập theo tổng'],
];

/* v11.56: tự kiểm hình dạng danh sách TRƯỚC khi nối CSDL — thiếu dấu phẩy / dòng hỏng thì nói thẳng là lỗi của chính file này,
   thoát mã 2 (KHÁC mã 1 = thiếu cột thật) để .bat không hiểu nhầm thành "thiếu cột, dừng restart". */
const dongHong = CAN_CO.map((c, i) => (Array.isArray(c) && c.length === 4 && c.every(x => typeof x === 'string' && x)) ? null : i).filter(i => i != null);
if (dongHong.length) {
  console.error('❌ LỖI CỦA CHÍNH kiem_cot_migration.js (không phải CSDL): dòng thứ ' + dongHong.map(i => i + 1).join(', ')
    + ' trong CAN_CO không phải mảng 4 chuỗi — thường do THIẾU DẤU PHẨY ở cuối dòng ngay trước. Sửa file rồi chạy lại.');
  process.exit(2);
}

(async () => {
  let pool;
  try { pool = await getPool(); }
  catch (e) {
    console.error('❌ Không kết nối được CSDL: ' + e.message);
    console.error('   Kiểm DB_SERVER / DB_USER / DB_PASSWORD trong backend\\.env.');
    process.exit(1);
  }

  /* Hỏi MỘT lần cho tất cả — mỗi cột một truy vấn là 7 vòng mạng không cần thiết.
     COL_LENGTH trả NULL khi bảng hoặc cột không tồn tại, nên phải tách hai ca đó ra:
     bảng không có là chuyện khác hẳn với cột chưa thêm. */
  const chon = CAN_CO.map((c, i) =>
    `COL_LENGTH('${c[1]}','${c[2]}') AS c${i}, OBJECT_ID('${c[1]}') AS t${i}`).join(', ');
  const r = (await pool.request().query('SELECT ' + chon)).recordset[0];

  let thieu = 0, khongCoBang = 0;
  console.log('');
  CAN_CO.forEach((c, i) => {
    const coBang = r['t' + i] != null;
    const coCot = r['c' + i] != null;
    if (!coBang) {
      khongCoBang++;
      console.log(`  ⚠️  ${c[0]}  ${c[1]}.${c[2]}  — KHÔNG CÓ BẢNG ${c[1]} (cài thiếu hẳn, không phải thiếu cột)`);
    } else if (!coCot) {
      thieu++;
      console.log(`  ❌ ${c[0]}  ${c[1]}.${c[2]}  — THIẾU CỘT. Mất: ${c[3]}`);
    } else {
      console.log(`  ✓  ${c[0]}  ${c[1]}.${c[2]}`);
    }
  });

  console.log('\n' + '='.repeat(78));
  if (thieu || khongCoBang) {
    console.log(`❌ THIẾU ${thieu} cột${khongCoBang ? ` và ${khongCoBang} bảng` : ''}.`);
    console.log('   Chạy đúng file ghi ở đầu mỗi dòng đỏ, trong thư mục database\\, RỒI `pm2 restart qlnoibo`.');
  } else {
    console.log('✅ Đủ cột. NHƯNG nhớ: nếu migration vừa chạy XONG SAU lần restart gần nhất thì');
    console.log('   tiến trình vẫn đang nhớ "không có cột" — phải `pm2 restart qlnoibo` một lần nữa.');
    console.log('   Không chắc thứ tự thì cứ restart, mất 2 giây và vô hại.');
  }
  console.log('='.repeat(78) + '\n');
  process.exit(thieu || khongCoBang ? 1 : 0);
/* v11.56: sập giữa chừng (lỗi mã / lỗi truy vấn) ⇒ mã 2 — "bộ kiểm hỏng", KHÁC mã 1 "thiếu cột thật". .bat xử lý hai mã khác nhau. */
})().catch(e => { console.error('❌ Bộ kiểm cột bị lỗi (không kết luận được thiếu cột hay không): ' + e.message); process.exit(2); });
