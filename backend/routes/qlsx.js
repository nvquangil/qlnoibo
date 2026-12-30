const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, canUpdateStage, requireChucNang, requireChucNangAny, coQuyenChucNang } = require('../middleware/auth');
const { checkOverdueOrders } = require('../utils/checkOverdue');
const { raSoatXoaDonHang, cauBaoChan } = require('../utils/donHangThamChieu');   // v7.11: xoa lenh SX
const { conHangSQL } = require('../utils/tonVai');   // v7.36: "con hang" = con KG HOAC con MET
const { maRapCuaDon, maRapTheoDon } = require('../utils/maRapCuaDon');   // v7.67: 1 ban cong thuc ma rap (2 nguon)
/* v10.93: sua so do o Ky thuat -> cac ban ghi SAU cua lenh doi theo + ghi vet "tu gi sang gi".
   🔴 NAP AN TOAN (CLAUDE.md §0.1-4: "moi ban deu phai chay duoc tren may chu CHUA copy du file").
   `require` CUNG o day tung lam SAP ca server khi may chu thieu utils/lanToaMaRap.js — loi
   MODULE_NOT_FOUND nem ngay luc nap mo-dun, server.js khong khoi dong duoc, pm2 restart vong lap,
   KHONG MOT CHUC NANG NAO vao duoc (16/12/2026). Thieu file bay gio: lui ve hanh vi cu (khong lan
   toa, khong ghi vet) + bao MOT dong trong log, moi thu khac chay y nhu truoc. */
let lanToaMaRap = null;
try {
  lanToaMaRap = require('../utils/lanToaMaRap');
} catch (e) {
  console.warn('[v10.93] CHUA COPY backend/utils/lanToaMaRap.js — sua so do se KHONG tu cap nhat cac '
    + 'ban ghi sau (Tai lieu KT, Thong so KT, Bang ke BTP...) va KHONG ghi lich su. Copy file do roi '
    + 'pm2 restart la co. Moi chuc nang khac van chay binh thuong.');
}
/* v7.37: ba tang phong ve chong "lech ID trung ten" dung CHUNG mot ban chan doan. */
const { chanDoanDon, danhMucTrungTen, timIdTheoTen } = require('../utils/chanDoanChiDinhVai');
/* v11.09: giá bán = giá thành × % của nhóm khách. Phép tính nằm MỘT chỗ ở util này — danh sách,
   bản in và Excel đều gọi lại, không chép tay (§0.2). Xem đầu file utils/giaBanTheoNhom.js. */
const giaBanNhom = require('../utils/giaBanTheoNhom');
const { notifyStageUsers } = require('./notifications');
/* v9.36: phí vận chuyển vải — CHỈ dùng cho giá thành. Công nợ NCC tuyệt đối không đụng tới.
   Xem khối ghi chú v9.36 ở utils/tienVaiNhap.js trước khi sửa bất cứ thứ gì liên quan. */
const { coCotPhiVanChuyen, coCotDonViTinhGia } = require('../utils/tienVaiNhap');   // v10.97: + luat KG/met
/* v9.67: sản lượng theo lệnh (may mẫu / ảnh / video...) ⇒ thưởng theo sản phẩm tự động. Xem utils/sanLuongTheoLenh.js. */
const sanLuongLenh = require('../utils/sanLuongTheoLenh');
const bangLuongTuDong = require('../utils/bangLuongTuDong');
const chotLuong = require('../utils/chotLuong');   // v10.71: tháng đã chốt lương thì khoá nguồn
const { coKieu } = require('../utils/kieuThuong');   // v9.73: hợp đồng nhiều kiểu thưởng
/* v9.90: CHỈ lấy homNayVN() — ngày phải theo GIỜ VN. toISOString() lệch -7 giờ nên từ 00:00 tới
   07:00 là ghi lùi sang hôm trước, rơi nhầm cả KỲ LƯƠNG (bài học cũ: không dùng toISOString). */
const { homNayVN } = require('../utils/nghiPhep');
/* 🔴 v10.08: trần SL của công đoạn SAU CẮT (không được ghi quá sổ cắt của bàn đó). Bộ tính thuần ở
   utils/tranSauCat.js — bản sao của slCatCuaDong/slCatCuaMau trên màn hình, sửa một bên sửa cả hai. */
const tranSauCat = require('../utils/tranSauCat');

const router = express.Router();
const memUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

/* 🔴 v10.77 (Nguyen 7/12/2026: *"Phần nạp giá thành vào giá vốn để tự động cập nhật khi có thay đổi
   giá thành"*) — MỘT middleware thay cho ~20 lần sửa handler.

   Mọi ghi THÀNH CÔNG trên router này (sổ cắt, đơn giá may, hạng mục gia công, in thêu, phụ kiện của
   lệnh, định mức, chỉ định vải, chi phí chung riêng…) đều đánh dấu lệnh vào hàng đợi; worker tính
   lại giá thành sau ~8 giây và CHỈ nạp lại giá vốn khi thật sự lệch. Chạy trong `res.on('finish')`
   nên không làm chậm request; lỗi ở đó không bao giờ làm hỏng việc chính (CLAUDE.md §0.1-1).

   Riêng `/caidat-giathanh/chiphichung` là bộ chi phí chung MẶC ĐỊNH — đổi một dòng là MỌI lệnh đổi
   giá thành ⇒ đánh dấu toàn bộ lệnh đã từng chốt, worker xử lý dần 20 lệnh một nhịp. */
const hangDoiGiaVon = require('../utils/hangDoiGiaVon');
const khoNhapHieuLuc = require('../utils/khoNhapHieuLuc');   // v10.86a: luật "đợt nhập kho nào được tính"
/* v11.74 (Nguyen 30/12: "vị trí nhập khi công đoạn kho nhập ở ghi tiến độ nhập vào"): vị trí trong kho — utils/viTriKho.js
   (một luật với Thẻ kho). require CÓ GÁC: thiếu file thì ô vị trí ở form Kho nhập ẩn, route vẫn chạy (§0.1-4). */
const viTriKho = (() => { try { return require('../utils/viTriKho'); } catch (e) { console.error('[qlsx] thieu utils/viTriKho.js: ' + e.message); return null; } })();
router.use(hangDoiGiaVon.middleware((req, h) => {
  if (/^\/?caidat-giathanh\//.test(String(req.url || ''))) { h.danhDauMoiLenhDaChot(); return; }
  h.danhDauTuYeuCau(req);
}));

// v5.9 (yeu cau "Mã công đoạn... mở rộng thành sửa lại toàn bộ các chỗ đang so sánh trực tiếp theo TÊN
// công đoạn... sang so sánh theo mã/StageID"): MA_CONG_DOAN_MAY la MA ON DINH (CongDoanSanXuat.MaCongDoan,
// vd 'MAY'), KHONG con la TEN hien thi ('May') - ten hien thi (TenCongDoan) tu do doi duoc qua Danh muc
// tu sau khi nang cap nay (MaCongDoan cua 8 cong doan he thong da duoc KHOA qua cot LaHeThong, xem
// migration_v59.sql + backend/routes/danhmuc.js) ma KHONG lam gian doan logic ben duoi nua.
const MA_CONG_DOAN_MAY = 'MAY';

// Tinh cong doan KE TIEP thuc su, co xet bo qua "May" neu don hang giao gia cong ngoai (khong phai
// "Nha Lam") - theo yeu cau v5.0: "Neu giao don hang khac ten nha gia cong la nha lam thi khong nhay
// sang cong doan May (de do sang phan tinh luong nha gia cong)". Chi bo qua khi don hang DA co
// NhaGiaCongID (da lam buoc "Giao/nhan nha gia cong") va KHONG phai "Nha Lam"; neu chua giao cho ai thi
// van đi qua May như bình thường (gia dinh se lam noi bo, tranh nhay cong đoan sai khi chua ro).
// v5.8: doi tu so sanh CHUOI (order.TenNhaGiaCong !== 'Nhà Làm') sang co LaNoiBoNhaGiaCong (BIT, xem
// migration_v58.sql + getOrderByMaDH ben duoi) - khong con phu thuoc ten hien thi, tranh sai neu ai do
// doi ten/them khoang trang dong "Nhà Làm" trong Danh mục Nhà gia công.
// v5.9: doi tu so sanh TenCongDoan sang MaCongDoan (xem MA_CONG_DOAN_MAY o tren) - cung ly do, ap dung
// cho chinh cong doan "May".
// v5.18 (muc 1.2.1/1.2.2): bo "Chỉ định phụ kiện" (PK) va "Giao vải" (GV) ra khoi luong Ghi nhan tien
// do - 2 cong doan nay LUON bi bo qua khi tinh cong doan KE TIEP (khong con dieu kien gi, khac voi
// May chi bo qua CO DIEU KIEN o duoi). Van GIU NGUYEN 2 dong CongDoanSanXuat nay trong danh muc (khong
// xoa) de khong pha vo du lieu lich su (TienDoSanXuat.StageID cu, bao cao...) - chi khong con la diem
// dung tren duong di cua don hang MOI nua. Xem migration_v518.sql ve buoc chuyen cac don dang o dung
// GV/PK sang CAT khi nang cap.
// v5.20 (muc 1, "xac dinh lai luong ghi tien do san xuat"): them 'HT' (Hoan thien) vao danh sach bo qua
// KHONG DIEU KIEN - cong doan nay KHONG con trong luong moi (Ra lenh SX -> Tai lieu KT -> Ky thuat ->
// Chi dinh vai sx -> Xuat vai -> Cat -> Chi dinh phu kien -> Xuat phu kien -> Giao nha in theu -> Nhan
// nha in theu -> Giao nha gia cong -> Nhan nha gia cong -> May -> Nhat chi -> QC -> La -> Dong goi ->
// Kho nhap) - GIU NGUYEN dong CongDoanSanXuat (LaHeThong=1, khong xoa) cung ly do voi GV/PK o tren. Xem
// migration_v520.sql ve buoc chuyen cac don dang dung o HT sang "Nhat chi" (NCH, cong doan ke tiep thuc
// su trong danh muc moi) khi nang cap.
// v8.30: them 'NCH' (Nhat chi) vao danh sach bo qua KHONG DIEU KIEN - Nguyen cho biet cong doan "Nhat
// chi" nay da duoc GOP VAO "May" (nhan cong may lam luon, khong con tach rieng nguoi/buoc nhat chi
// nua): "May xong sang QC luon". GIU NGUYEN dong CongDoanSanXuat NCH (khong xoa) cung ly do voi GV/PK/
// HT o tren - chi khong con la diem dung tren duong di cua don hang MOI. Don dang SAN CO san o dung
// NCH tai thoi diem deploy KHONG bi ket lai: khi bam "Gửi" o dung NCH nhu cu, tinhNextStage() van tinh
// ke tiep tu SAU vi tri hien tai (NCH) - se nhay thang qua QC binh thuong, KHONG can migration doi
// CongDoanHienTaiID nhu truong hop HT (HT truoc day la diem CUOI, don o do se ket lai khong loi ra neu
// khong doi CongDoanHienTaiID - khac voi NCH la mot buoc GIUA con di tiep binh thuong).
// v8.33: them 'LA' (La) vao danh sach bo qua KHONG DIEU KIEN - Nguyen: "bo cong doan la, nhat chi ra
// khoi luong lenh san xuat. khong hien trong ghi nhan tien do". Cung ly do/cung cach lam voi NCH o
// v8.30 (GIU NGUYEN dong CongDoanSanXuat 'LA' de khong vo lich su TienDoSanXuat.StageID cu + tab luong
// "Luong la/dong goi" con doc duoc du lieu cu). Luong moi sau sua nay: ... May -> QC -> Dong goi ->
// Kho nhap. 'LA' la buoc GIUA (khong phai diem cuoi) nen KHONG can migration doi CongDoanHienTaiID -
// xem ghi chu NCH ngay tren. LUU Y: tu v8.29 cong doan 'LA' da khong con ghi PhanCongLaDongGoi nua
// (bo chon nhan vien), nen viec bo han 'LA' khoi luong o day khong lam mat them du lieu luong nao.
const MA_CONG_DOAN_BO_QUA = ['GV', 'PK', 'HT', 'NCH', 'LA', 'GNGC', 'NNGC', 'GNIT', 'NNIT'];   // v5.31: an GNGC/NNGC cu; v5.33: an GNIT/NNIT (in theu cu trung voi GIT/NIT moi); v8.30: an NCH (gop vao May); v8.33: an LA

/* ================================================================================================
   v8.50 — SUA LOI: "Nhặt chỉ" VAN DUOC CHUYEN SANG DU v8.30 DA BO NO KHOI LUONG.

   NGUYEN NHAN THAT (Nguyen xac nhan 2026-09-26 bang du lieu that): dong "Nhặt chỉ" trong
   CongDoanSanXuat co MaCongDoan = 'nhatchi', KHONG phai 'NCH'. Ca file nay lan frontend deu so
   chuoi CHINH XAC voi 'NCH' nen khong bao gio khop -> cong doan khong bi bo qua, va o chon Cong
   doan cung khong an duoc no. v8.30 va v8.33 that ra CHUA BAO GIO co tac dung voi NCH.

   Bai hoc: MaCongDoan la du lieu NGUOI DUNG go duoc qua man Danh muc, KHONG phai hang so do code
   bao dam. So chuoi chinh xac voi no la mot gia dinh, khong phai mot dam bao.

   CACH SUA — HAI LOP, co y lam ca hai:
     Lop 1 (that su dung): migration_v850.sql chuan hoa MaCongDoan cua dong do ve 'NCH'. Do moi la
       cach khoi phuc bat bien ma CA HE THONG dang dua vao (hang chuc cho so MaCongDoan voi
       'CAT'/'MAY'/'KN'/'DG'/'QC'...).
     Lop 2 (ham nay): so THEM theo TEN cong doan, da chuan hoa, de mot lan go sai ma nua khong am
       tham lam song lai mot cong doan da bo. Dung dung cach v5.31 da lam cho GNGC/NNGC o frontend.
   CHI liet ke ten cua 2 cong doan Nguyen DA NOI RO la bo ("Nhặt chỉ", "Là") — KHONG doan ten cua
   GV/PK/HT, vi doan sai ten la bo nham mot cong doan dang chay.
   ================================================================================================ */
const TEN_CONG_DOAN_BO_QUA = ['nhặt chỉ', 'là'];
function laCongDoanBoQua(candidate) {
  const ma = String(candidate.MaCongDoan || '').trim().toUpperCase();
  if (ma && MA_CONG_DOAN_BO_QUA.indexOf(ma) !== -1) return true;
  const ten = String(candidate.TenCongDoan || '').trim().toLowerCase();
  return !!ten && TEN_CONG_DOAN_BO_QUA.indexOf(ten) !== -1;
}

// v5.20 (muc 1/2/3): 2 cong doan MOI thay 1 phan modal "Giao/nhan nha gia cong & nha in" (openVendorForm)
// da bi XOA khoi Danh sach lenh san xuat (yeu cau muc 3) - nay la 2 CONG DOAN THAT trong chinh luong Ghi
// nhan tien do, GAN VOI cot da co san tren DonHangSanXuat (NhaGiaCongID/NgayGiaoGC/NgayNhanGC - KHONG doi
// schema). Cap Giao/Nhan chi BAT BUOC (khong bi bo qua) khi don hang THUC SU co dung dich vu gia cong ngoai.
// v5.21 (muc 8, "Tách Giao nhà in thêu, nhận nhà in thêu ra thành chức năng riêng... không phải trong ghi
// nhận tiến độ"): DAO NGUOC lai phan "Giao/Nhan nha in theu" cua v5.20 - GNIT/NNIT KHONG con la 2 cong
// doan trong CongDoanSanXuat nua (da XOA khoi migration_v520.sql truoc khi migration nay tung duoc trien
// khai - an toan sua truc tiep vi CHUA deploy, xem [[project_qlnoibo_v520_pending_deploy]]), thay bang 2
// chuc nang DOC LAP (tab rieng trong Quan ly san xuat, phan quyen rieng ChucNang 'giaonhaintheu'/
// 'nhannhaintheu') KHONG gate/chan luong Ghi nhan tien do nua - xem GET/POST /giaonhaintheu, /nhannhaintheu
// o duoi (dung LAI dung 3 cot DonHangSanXuat.NhaInID/NgayGiaoIn/NgayNhanIn, khong doi schema).
// v5.22 (muc 1.1, "xóa bỏ Giao nhà in thêu, nhận nhà in thêu, giao nhà gia công, nhận nhà gia công ở
// trong tiến độ sản xuất"): DAO NGUOC not GNGC/NNGC theo DUNG cach v5.21 da lam cho GNIT/NNIT - 2 cong
// doan nay CUNG KHONG con trong CongDoanSanXuat/tinhNextStage nua (da XOA khoi migration_v520.sql, van
// AN TOAN sua truc tiep vi CA CHUOI v5.20->v5.21->v5.22 chua tung deploy). Viec "giao/nhan nha gia cong"
// von da co san 1 co che RIENG, DAY DU hon nhieu tu v5.19 (DonHangChiTietNhaGiaCong + GiaoNhaGiaCongChiTiet/
// NhanNhaGiaCongChiTiet - nhieu nha gia cong, nhieu lan giao/nhan, gia/SL rieng tung lan) qua 2 tab doc
// lap /giaonhagiacong, /nhannhagiacong (ChucNang da co san tu v5.19, KHONG can them dong ChucNang moi) -
// nen viec BAT BUOC di qua 1 cong doan GNGC/NNGC rieng trong Ghi nhan tien do la THUA (2 co che song song
// cung ghi nhan 1 viec). 2 cot don-gia-tri NgayGiaoGC/NgayNhanGC tren DonHangSanXuat (khac voi NhaInID/
// NgayGiaoIn/NgayNhanIn ben nha in - cac cot do VAN con dung qua GNIT/NNIT) tu nay KHONG con noi nao ghi
// nua (khong xoa cot, chi thanh "mo coi" - xem POST /orders/:maDH/tiendo, da bo nhanh GNGC/NNGC). Muc
// 1.4 (yeu cau "Khi chọn chức năng hiện ra danh sách các lệnh sản xuất...") xay lai 2 tab nay theo dung
// mo hinh danh-sach-don-hang-truoc, giong GNIT/NNIT. (LICH SU - tab "Giao nhà gia công" + GET
// /giaonhagiacong/orders mo ta o day da bi XOA HAN tu v5.24, xem doan v5.24 ngay duoi day.)
// v5.23 (sua sai v5.21 muc 3 - user phan hoi "Sau công đoạn cắt có công đoạn giao gia công... Nếu giao
// gia công... Nếu giao nhà làm thì chuyển sang công đoạn may"): toggle "Kenh san xuat" (NhaLam/GiaCong)
// v5.21 dat SAI cho o Ky thuat (KT) - dung ra phai la 1 CONG DOAN THAT rieng, dung NGAY SAU Cat, TRUOC
// May. Them CongDoanSanXuat MOI MaCongDoan='GC' ("Giao gia công"), ThuTu=30 (giua CAT=20 va MAY=70, tai
// dung cho GNGC cu da bo o v5.22 - xem migration_v523.sql). tinhNextStage() KHONG can them dieu kien
// skip cho 'GC' - day la cong doan BAT BUOC, luon di qua dung 1 lan cho moi don (giong CAT/MAY/NCH...).
// v5.24 (sua tiep, phan hoi "có những công đoạn trùng nhau" - xem migration_v524.sql): thiet ke lai HOAN
// TOAN cong doan 'GC'. KHONG con la 1 RADIO (chon 1 trong 2 "NhaLam"/"GiaCong", cot DonHangSanXuat.
// KenhSanXuat) nhu v5.23 - doi thanh 2 CHECKBOX DOC LAP DaGiaoNhaLam/DaGiaoGiaCong (co the tick CA HAI -
// don hang chia mot phan lam noi bo mot phan thue ngoai). KenhSanXuat GIU NGUYEN cot (da them tu
// migration_v521.sql) nhung tu nay KHONG con noi nao ghi/doc nua ("mo coi", da backfill 1 lan sang 2 cot
// moi trong migration_v524.sql). "Nha gia cong dai dien" (searchable-select rieng, v5.21-v5.23) VA o
// "Don gia gia cong" rieng da bi XOA khoi form 'GC' - viec giao nha gia cong tu nay CHI con 1 co che DUY
// NHAT: "Nha gia cong chi tiet" (DonHangChiTietNhaGiaCong, da co san tu v5.19) nhung THEM cot SoLuong
// (moi, migration_v524.sql) nhap NGAY tai day, KHONG con phai qua tab rieng "Giao nha gia cong" nua (tab
// do da bi XOA - xem module.qlsx.js). Xem POST /orders/:maDH/tiendo nhanh 'GC' (gio CHI con ghi 2 co
// boolean, khong con ghi NhaGiaCongID/DonGiaGiaCongNgoai/KenhSanXuat nua - viec luu nha gia cong+SL da
// tach rieng qua nut "Lưu nhà gia công" instant-save, khong doi tu truoc).
/* 🔴 v10.86 — Những công đoạn CHỈ CÓ NGHĨA khi hàng được làm tại xưởng mình. Lệnh giao gia công
   trọn gói (`CatONha = 0`) bỏ qua hết.

   Nguyen 11/12/2026 chốt đường đi: *"kỹ thuật tích giao gia công theo luồng chỉ định vải, xuất vải,
   giao gia công chọn nhà gia công như cũ, khi đó từ giao gia công đến kho nhập luôn."*

       Kỹ thuật → (chỉ định vải · xuất vải — màn riêng, không phải công đoạn) → Giao gia công → Kho nhập

   🔴 'GC' (Giao gia công) CỐ Ý **KHÔNG** nằm trong danh sách — đó là nơi chọn nhà gia công, vẫn phải
   đi qua **như cũ**. Bỏ nó đi là không còn chỗ khai nhà gia công ⇒ mất công nợ gia công của lệnh.
   'KN' (đích đến) và 'KT' (nơi khai) cũng không nằm trong danh sách.
   'NGC' (Nhận gia công) thì CÓ: hàng về là nhập kho luôn, không có bước nhận riêng.
   GIT/NIT (giao/nhận in thêu) nằm trong danh sách vì in thêu làm trên bán thành phẩm đã cắt; nhà gia
   công cắt từ đầu thì phần in thêu cũng là việc của họ. Nếu thực tế vẫn tự đi in thêu thì bỏ 2 mã
   này ra khỏi mảng — một dòng. */
const CONG_DOAN_LAM_TAI_XUONG = ['CAT', 'NGC', 'MAY', 'QC', 'DG', 'GIT', 'NIT'];

function tinhNextStage(stages, curIndex, order) {
  let nextIndex = curIndex + 1;
  while (nextIndex < stages.length) {
    const candidate = stages[nextIndex];
    const ma = candidate.MaCongDoan;
    // v8.50: so qua laCongDoanBoQua() (khop ca MA da chuan hoa LAN TEN) thay vi so chuoi chinh xac
    // voi MaCongDoan — dong "Nhặt chỉ" that su co ma 'nhatchi' nen cach cu khong bao gio khop.
    if (laCongDoanBoQua(candidate)) { nextIndex++; continue; }
    /* ================================================================================================
       🔴 v10.86 — GIAO GIA CÔNG TRỌN GÓI: KỸ THUẬT NHẢY THẲNG SANG KHO NHẬP

       Nguyen 11/12/2026: *"công đoạn kỹ thuật: 2 ô tích cắt ở nhà hay giao gia công. nếu cắt ở nhà
       thì theo luồng hiện tại chuyển sang cắt. nếu giao gia công thì chọn nhà gia công và sang đoạn
       kho nhập luôn, khi đó kho nhập lấy số lượng màu khai tay ở tem nhãn."*

       Khác kênh 3 (v10.68) ở chỗ nào: kênh 3 vẫn **cắt ở nhà** rồi mới giao (nên vẫn đi qua Cắt →
       GC → NGC). Đây là nhà gia công làm **từ đầu**, kể cả cắt ⇒ ở nhà không có việc gì để ghi giữa
       Kỹ thuật và lúc hàng về kho.

       Dùng LẠI cờ `CatONha` của v10.85 (migration_v929) — KHÔNG đẻ cờ thứ hai cho cùng một câu hỏi
       "ai cắt" (CLAUDE.md §0.2). Cờ = 0 kéo theo HAI hệ quả, cùng một lý do:
         (1) ở đây: bỏ qua mọi công đoạn làm-tại-xưởng ⇒ Kỹ thuật → Kho nhập;
         (2) ở `GET /orders/:maDH`: danh sách màu lấy từ khai tay thay cho sổ cắt.

       Cột chưa có (chưa chạy migration_v929) ⇒ `order.CatONha` undefined ⇒ `Number(undefined) === 0`
       là false ⇒ luồng CŨ nguyên vẹn (CLAUDE.md §0.1-4).
       ================================================================================================ */
    if (order && Number(order.CatONha) === 0 && CONG_DOAN_LAM_TAI_XUONG.indexOf(ma) !== -1) { nextIndex++; continue; }
    // v5.24: doi tu 1 co "giaCongNgoai" suy ra tu KenhSanXuat (don gia tri) sang 2 co doc lap
    // DaGiaoNhaLam/DaGiaoGiaCong (co the CA HAI cung = 1, don hang chia mot phan lam noi bo mot phan
    // thue ngoai). Chi bo qua "May" khi 100% gia cong ngoai (DaGiaoGiaCong=1 VA DaGiaoNhaLam=0) - neu co
    // ca 2 (hoac chi Nha Lam), don VAN phai di qua May cho phan lam noi bo. Don CU chua tung mo lai "Giao
    // gia công" tu sau nang cap (ca 2 co van con gia tri mac dinh 0 truoc khi backfill/lan dau mo) - xem
    // migration_v524.sql cho buoc backfill 1 lan tu KenhSanXuat/suy luan NhaGiaCongID cu.
    /* 🔴 v10.68 (Nguyen 7/12/2026: "công đoạn giao gia công thêm lựa chọn Giao gia công đóng gói. Khi
       tích vào lựa chọn này thì khi nhận gia công sẽ sang kho nhập luôn vì gia công đóng gói luôn chỉ
       việc nhập kho" — và chốt lại: *"Đó là 1 KÊNH THỨ 3, GC + đóng gói, còn 2 kênh kia KHÔNG ĐỘNG
       CHẠM GÌ"*): cờ thứ ba DonHangSanXuat.DaGiaoGiaCongDongGoi (migration_v926).
       Nguyen giải thích rõ thêm: *"Thực chất nó VẪN LÀ giao gia công, nhưng thêm công đoạn QC và đóng
       gói ở gia công luôn, nên MỌI CÁI VẪN NHƯ GIA CÔNG — chỉ là khi hàng về kho luôn, không qua 2
       công đoạn QC và đóng gói ở nhà."*

       ⇒ NGHĨA: kênh 3 = kênh 2 + (nhà gia công QC + đóng gói hộ). Khác nhau ĐÚNG MỘT CHỖ: hai công
       đoạn 'QC' và 'DG' ở cuối. Mọi nơi khác phải đối xử với nó Y HỆT giao gia công.
       ⇒ CÁCH LÀM: "y hệt" thực hiện bằng **OR LÚC ĐỌC** (biến coGiaCongNgoai dưới đây; câu WHERE của
       tab Gia Công + Đóng gói trong tailieukythuat.js), KHÔNG bằng cách ghi đè DaGiaoGiaCong = 1 lúc
       ghi. Hai cách cho cùng kết quả ở đây, nhưng ghi đè thì bóp dữ liệu gốc: mọi báo cáo/bộ lọc đọc
       cờ đó về sau đều bị kéo theo mà không ai rà lại (CLAUDE.md §5, bài học chính v10.68).

       Cụ thể dùng chung với kênh 2:
         • 'NGC' (Nhận gia công) phải hiện      ⇒ coGiaCongNgoai = GC **hoặc** ĐÓNG GÓI
         • 'May' bỏ khi không có phần Nhà Làm   ⇒ chiGiaCongNgoai tính từ coGiaCongNgoai
       Khác kênh 2 đúng một chỗ: bỏ 'QC' + 'DG' khi kênh 3 là kênh DUY NHẤT. Tích kèm kênh 1 (Nhà làm)
       hoặc kênh 2 (gia công thường) nghĩa là CÓ phần hàng chưa được QC/đóng gói ở ngoài ⇒ vẫn phải
       giữ hai công đoạn đó cho phần hàng ấy. */
    const coGiaCongNgoai = !!order.DaGiaoGiaCong || !!order.DaGiaoGiaCongDongGoi;
    const chiGiaCongNgoai = coGiaCongNgoai && !order.DaGiaoNhaLam;
    const chiGiaCongDongGoi = !!order.DaGiaoGiaCongDongGoi && !order.DaGiaoNhaLam && !order.DaGiaoGiaCong;
    // May: bo qua NEU CHI gia cong ngoai (khong co phan Nha Lam nao) - viec giao nha gia cong THUC TE gio
    // nhap truc tiep tai chinh cong doan 'GC' (Nha gia cong chi tiet + SoLuong, xem tren), khong con 1
    // cong doan trung gian nao khac thay the.
    if (ma === MA_CONG_DOAN_MAY && chiGiaCongNgoai) { nextIndex++; continue; }
    /* v10.68: đơn CHỈ đi kênh 3 ⇒ bỏ qua luôn 'QC' và 'DG' (Đóng gói) ⇒ Nhận gia công nhảy THẲNG sang
       Kho nhập. Tích kèm kênh 1 (Nhà làm) hoặc kênh 2 (Giao gia công) thì KHÔNG bỏ — phần hàng đi theo
       hai kênh đó vẫn phải qua QC + Đóng gói như cũ. Cùng dạng điều kiện với "chiGiaCongNgoai" ngay trên. */
    if (chiGiaCongDongGoi && (ma === 'QC' || ma === 'DG')) { nextIndex++; continue; }
    // v5.31 (đã hết hiệu lực từ v8.30): dòng skip CÓ ĐIỀU KIỆN "bỏ NCH nếu chỉ gia công ngoài" không
    // còn cần nữa - từ v8.30 'NCH' đã nằm trong MA_CONG_DOAN_BO_QUA (bỏ KHÔNG ĐIỀU KIỆN cho MỌI đơn,
    // xem đầu file) nên nhánh check ở trên (dòng 97) đã chặn NCH trước khi chạy tới đây - giữ dòng
    // comment này để người đọc sau không thắc mắc "chiGiaCongNgoai" biến mất khỏi lịch sử NCH ở đâu.
    // v5.30: "Nhan gia cong" (NGC) chi ap dung don co giao gia cong ngoai - bo qua neu don khong giao gia cong.
    if (ma === 'NGC' && !coGiaCongNgoai) { nextIndex++; continue; }   // v10.68: + đóng gói cũng là gia công ngoài
    // v5.33: don KHONG in theu -> bo qua Giao/Nhan in theu (GIT/NIT), Cat nhay thang sang Giao gia cong.
    if ((ma === 'GIT' || ma === 'NIT') && !order.CoInTheu) { nextIndex++; continue; }
    break;
  }
  return nextIndex < stages.length ? nextIndex : -1;
}

// ============ DANH MUC DUNG CHO FORM (dropdowns) ============
// v4.0: bo sung donViTinh (dropdown Don vi trong cau truc vai/mau don hang), nhanVien (loc dang lam,
// dung cho cong doan Cat/May) va congDoanMay (dung cho khoi "Giao viec noi bo" o cong doan May).
router.get('/danhmuc', requireAuth, requirePermission('QLSX', 'view'), async (req, res) => {
  const pool = await getPool();
  const [loaiVai, mauSac, nhaGiaCong, nhaIn, congDoan, khachHang, donViTinh, nhanVien, congDoanMay, phuKien, loaiPhuKien, donViQuyDoi] = await Promise.all([
    pool.request().query('SELECT * FROM LoaiVai ORDER BY TenLoaiVai'),
    pool.request().query('SELECT * FROM MauSac ORDER BY TenMau'),
    pool.request().query("SELECT * FROM NhaGiaCong WHERE LoaiHinh = N'GiaCong' ORDER BY TenNha"),
    pool.request().query("SELECT * FROM NhaGiaCong WHERE LoaiHinh = N'InTheu' ORDER BY TenNha"),
    pool.request().query('SELECT * FROM CongDoanSanXuat ORDER BY ThuTu'),
    pool.request().query('SELECT * FROM KhachHang ORDER BY TenKhachHang'),
    pool.request().query('SELECT * FROM DanhMucDonViTinh ORDER BY TenDonVi'),
    pool.request().query("SELECT nv.*, bp.TenBoPhan FROM NhanVien nv LEFT JOIN BoPhan bp ON bp.BoPhanID=nv.BoPhanID WHERE nv.TrangThai=N'Đang làm' ORDER BY nv.HoTen"),
    pool.request().query('SELECT * FROM CongDoanMay ORDER BY TenCongDoan'),
    // v5.0: danh muc phu kien - dung cho khoi "Phu kien can dung (NPL)" trong form Ra lenh san xuat
    // v5.7: JOIN them LoaiPhuKien de co TenLoai (dung cho bo loc "Loai phu kien" o cong doan Phu kien -
    // yeu cau v5.7 "thêm lọc loại phụ kiện") - mirror dung pattern da co san trong phukien.js /danhmuc.
    pool.request().query(`
      SELECT dm.*, lpk.TenLoai FROM DanhMucPhuKien dm
      LEFT JOIN LoaiPhuKien lpk ON lpk.LoaiPhuKienID = dm.LoaiPhuKienID
      ORDER BY dm.MaPhuKien`),
    pool.request().query('SELECT * FROM LoaiPhuKien ORDER BY TenLoai'),
    // v5.21 (muc 1): danh muc CAP don vi quy doi - dung cho o chon "Don vi quy doi" o Ra lenh san xuat
    // (xem migration_v521.sql + renderLenhForm()/openEditOrderForm() trong module.qlsx.js).
    pool.request().query('SELECT * FROM DanhMucDonViQuyDoi ORDER BY DonViChinh')
  ]);
  /* v9.70: cộng tác viên thiết kế đang hợp tác (migration_v896) — bảng chưa có thì danh sách rỗng, form không vỡ. */
  let congTacVien = [];
  try { congTacVien = (await pool.request().query("SELECT CongTacVienID, TenCTV, DonGiaThietKe, SDT FROM CongTacVien WHERE ISNULL(TrangThai, N'Đang hợp tác') <> N'Ngừng' ORDER BY TenCTV")).recordset; } catch (e) { congTacVien = []; }
  res.json({
    success: true,
    data: {
      loaiVai: loaiVai.recordset, mauSac: mauSac.recordset,
      nhaGiaCong: nhaGiaCong.recordset, nhaIn: nhaIn.recordset,
      congDoan: congDoan.recordset, khachHang: khachHang.recordset,
      donViQuyDoi: donViQuyDoi.recordset,
      donViTinh: donViTinh.recordset, nhanVien: nhanVien.recordset, congDoanMay: congDoanMay.recordset,
      phuKien: phuKien.recordset, loaiPhuKien: loaiPhuKien.recordset,
      congTacVien
      /* v10.85 từng trả thêm `coCotCatONha` ở đây cho form "Ra lệnh SX". v10.85a đã chuyển ô
         "Cắt ở nhà" sang Ghi tiến độ › 'GC' — nơi đó có `detail.coCotCatONha` từ GET /orders/:maDH
         rồi, nên bỏ hẳn để không có hai nguồn trả lời cùng một câu hỏi. */
    }
  });
});

// ============ DANH SACH DON HANG (loc theo cong doan neu khong phai Admin/Quan ly/Giao nhan) ============
router.get('/orders', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  const pool = await getPool();
  /* v10.68: cờ "Giao gia công đóng gói" (migration_v926) — DÒ CỘT trước khi đọc. Chưa chạy migration
     thì trả 0, danh sách lệnh chạy y như trước thay vì ném "Invalid column name" (CLAUDE.md §0.1-3). */
  const coCotDongGoi = await coCotQLSX(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi');
  /* v10.92: cờ "Cắt ở nhà" (migration_v929) — cùng cách dò cột. Chưa chạy migration ⇒ coi MỌI lệnh là
     cắt ở nhà (= 1), đúng mặc định của chính cột đó, nên hành vi không đổi với máy chủ chưa nâng cấp. */
  const coCotCatONha = await coCotQLSX(pool, 'DonHangSanXuat', 'CatONha');
  const result = await pool.request().query(`
    /* v6.43: TÊN KHÁCH HIỂN THỊ = tên tự do gõ ở Ra lệnh SX (nếu có) -> nếu không thì tên trong
       Danh mục khách hàng. Đổi ngay tại nguồn đọc nên mọi danh sách/bản in tự đúng. */
    SELECT d.DonHangID, d.MaDH, d.TenSanPham,
           ISNULL(NULLIF(LTRIM(RTRIM(d.TenKhachHangTuDo)), ''), kh.TenKhachHang) AS TenKhachHang,
           d.NgayDat, d.NgayGiaoDuKien,
           d.TongSoLuong, d.PhanTramHoanThanh, d.TrangThai, c.TenCongDoan, c.StageID AS CongDoanID, c.MaCongDoan,
           d.AnhSanPham, d.NhaGiaCongID, ncc1.TenNha AS TenNhaGiaCong, d.NgayGiaoGC, d.NgayNhanGC, d.SoNgayGC,
           /* v8.54: 2 co cua cong doan 'GC' — frontend dung de ghi "May" khi don co phan NHA LAM. */
           d.DaGiaoNhaLam, d.DaGiaoGiaCong,
           ${coCotDongGoi ? 'd.DaGiaoGiaCongDongGoi' : 'CAST(0 AS BIT) AS DaGiaoGiaCongDongGoi'},
           ${coCotCatONha ? 'd.CatONha' : 'CAST(1 AS BIT) AS CatONha'},
           d.NhaInID, d.NgayGiaoIn, d.NgayNhanIn, d.SoNgayIn,
           /* v5.99: đơn NHIỀU SƠ ĐỒ cắt nhiều đợt — đếm số sơ đồ của đơn và số sơ đồ ĐÃ CÓ SỔ CẮT,
              để (1) hiện nhắc "còn phải cắt" và (2) tổ Cắt vẫn thấy đơn dù con trỏ công đoạn đã đi tiếp. */
           (SELECT COUNT(*) FROM DonHangChiTietSoDo sd WHERE sd.DonHangID = d.DonHangID) AS SoSoDo,
           (SELECT COUNT(DISTINCT td.SoDoID) FROM TienDoSanXuat td
              JOIN CongDoanSanXuat cc ON cc.StageID = td.StageID
              WHERE td.DonHangID = d.DonHangID AND cc.MaCongDoan = 'CAT' AND td.SoDoID IS NOT NULL
                AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID)) AS SoSoDoDaCat,
           ${COT_PHIEU_NHAP_KHO('d')},
           /* v8.54 — TEN NHA GIA CONG / NHA IN THEU DA CHON, de cot "Công đoạn" o Danh sach lenh SX
              ghi duoc "Nhận nhà gia công - Phương Quốc Oai" / "Nhận nhà in thêu - Đông Đại Tự".
              ⚠️ KHONG dung d.NhaGiaCongID (cot cu, tu v5.24 KHONG con noi nao ghi vao nua - "mo coi").
              Nguon THAT: DonHangChiTietNhaGiaCong (nhieu dong, moi dong 1 hang muc) va
              DonHangNhaInTheu (nhieu dong). Mot nha co the nhan NHIEU hang muc cua cung mot don ->
              DISTINCT de khong ghi ten lap lai.
              ⚠️ Subquery nam o COT SELECT, TUYET DOI khong long trong SUM/COUNT/AVG (Msg 130).
              Dung FOR XML PATH(''), TYPE + .value() chu khong phai FOR XML PATH('') tran: ten nha co
              dau '&' se ra '&amp;' tren man hinh neu khong boc qua .value(). */
           STUFF((SELECT DISTINCT N', ' + ncc2.TenNha
                    FROM DonHangChiTietNhaGiaCong ct2
                    JOIN NhaGiaCong ncc2 ON ncc2.NhaGiaCongID = ct2.NhaGiaCongID
                   WHERE ct2.DonHangID = d.DonHangID
                   FOR XML PATH(''), TYPE).value('.', 'NVARCHAR(MAX)'), 1, 2, '') AS TenNhaGiaCongDaChon,
           STUFF((SELECT DISTINCT N', ' + ncc3.TenNha
                    FROM DonHangNhaInTheu it2
                    JOIN NhaGiaCong ncc3 ON ncc3.NhaGiaCongID = it2.NhaInID
                   WHERE it2.DonHangID = d.DonHangID
                   FOR XML PATH(''), TYPE).value('.', 'NVARCHAR(MAX)'), 1, 2, '') AS TenNhaInTheuDaChon,
           /* v8.57 — NGAY GIAO, lay tu NGAY GHI NHAN CUA TIEN DO (Nguyen: "lấy ngày cập nhật của
              ghi tiến độ"), KHONG lay d.NgayGiaoGC / d.NgayGiaoIn: 2 cot do da "mo coi" tu v5.22,
              khong con noi nao ghi vao nua nen luon NULL voi don moi.
              Lay lan ghi GAN NHAT cua dung cong doan GIAO tuong ung:
                - don dang o 'GC' hoac 'NGC'  -> ngay ghi tien do cong doan 'GC'
                - don dang o 'GIT' hoac 'NIT' -> ngay ghi tien do cong doan 'GIT'
              Tra ve CA HAI cot, frontend chon theo cong doan hien tai — khong nhet CASE vao day de
              con dung lai duoc cho cho khac. */
           (SELECT MAX(t.NgayGhiNhan) FROM TienDoSanXuat t
              JOIN CongDoanSanXuat c ON c.StageID = t.StageID
             WHERE t.DonHangID = d.DonHangID AND c.MaCongDoan = N'GC')  AS NgayGiaoGCTienDo,
           (SELECT MAX(t.NgayGhiNhan) FROM TienDoSanXuat t
              JOIN CongDoanSanXuat c ON c.StageID = t.StageID
             WHERE t.DonHangID = d.DonHangID AND c.MaCongDoan = N'GIT') AS NgayGiaoITTienDo
    FROM DonHangSanXuat d
    LEFT JOIN KhachHang kh ON kh.KhachHangID = d.KhachHangID
    LEFT JOIN CongDoanSanXuat c ON c.StageID = d.CongDoanHienTaiID
    LEFT JOIN NhaGiaCong ncc1 ON ncc1.NhaGiaCongID = d.NhaGiaCongID
    /* v8.46: lenh DA XONG bi day XUONG CUOI danh sach — viec dang chay moi la thu can nhin truoc.
       BA bac: (0) dang chay -> (1) Hoàn thành -> (2) Đã hủy. Huy xuong duoi CUNG vi no khong con la
       ket qua san xuat, de lan giua cac lenh hoan thanh la nguoi doc de nham.
       Trong TUNG bac van giu nguyen thu tu cu (DonHangID giam dan = moi nhat len tren).
       Sap xep o SQL chu khong o frontend: danh sach nay chi ve MOT lan tu res.data, sap o day thi
       moi cho doc no (ke ca ban in / xuat file sau nay) tu dung, khong phai nho sap lai. */
    ORDER BY CASE d.TrangThai WHEN N'Hoàn thành' THEN 1 WHEN N'Đã hủy' THEN 2 ELSE 0 END,
             d.DonHangID DESC`);

  const user = req.session.user;
  let orders = result.recordset;
  /* v5.52: gộp Mã Rập của đơn — hiện ở Danh sách lệnh SX + các phiếu.
     v7.67: bản cũ ở đây chỉ đọc DonHangChiTietSoDo nên đơn nào Kỹ thuật khai mã rập lúc GHI TIẾN ĐỘ
     thì cột Mã rập trắng, dù getMaRapCuaDon() ngay dưới file này đã gộp 2 nguồn từ v6.06. */
  const _mrMap = await maRapTheoDon(pool);
  orders.forEach(o => { o.MaRap = _mrMap[o.DonHangID] || ''; });
  /* v8.48: SL da ghi nhan o Kho nhap (quy ve don vi chinh) + he so Ri, de cot Trang thai hien
     "Đã nhập: 40 ri 5 cái" cho lenh DANG o Kho nhap ma CHUA du so luong.
     MOT truy van cho CA danh sach (khong lap theo tung don) — danh sach nay toi 300+ dong. */
  const _knMap = await slKhoNhapTheoDon(pool);
  orders.forEach(o => {
    const k = _knMap[o.DonHangID];
    o.SLKhoNhapCai = k ? k.SLKhoNhapCai : 0;   // TONG CAI (de so voi TongSoLuong xem da du chua)
    o.SLKhoNhapRi = k ? k.SoRi : 0;            // v8.53: ri = tong cai / he so (chia nguyen)
    o.SLKhoNhapLe = k ? k.SoLe : 0;            // v8.53: le = phan du
  });
  /* v10.09: cột "Phiếu nhập kho" ĐÃ CÓ từ v7.87 (SoPhieuNhapKho / NgayNhapKho, dựng ngay trong câu
     SELECT ở trên — xem cotPhieuNhapKho). KHÔNG thêm truy vấn thứ hai ở đây: hai nguồn cho cùng một
     con số là sớm muộn lệch nhau, và `kiem_lenh_sx_phieu_nhap_kho.js` khoá đúng việc đó (đếm
     "AS SoPhieuNhapKho" phải bằng 1). Bản v10.09 chỉ thêm ĐƯỜNG XEM CHI TIẾT:
     GET /orders/:maDH/phieunhapkho. */
  // v5.18 (muc 1.1): nguoi dung KHONG duoc phan cong bat ky cong doan nao (UserCongDoan rong - dung
  // cho tai khoan "chi xem" thuan tuy, khong phai cong nhan thao tac 1 cong doan cu the) truoc day bi
  // loc con 0 dong (mang rong .indexOf(...) luon la -1 voi moi don) - danh sach trong khong nghia ly gi
  // vi ho khong bi gioi han o 1 cong doan nao ca, nen phai duoc thay TOAN BO thay vi thay trong. Nguoi
  // CO duoc phan cong (VD to Cat/May) van chi thay dung don hang o cong doan cua ho nhu truoc, khong doi.
  /* v7.10 — QUYEN RIENG 'QLSX/xemtatca' (migration_v684): TACH "pham vi xem" khoi "quyen ghi tien do".
     Truoc day muon cho ai xem het lenh SX thi buoc phai BO HET cong doan cua ho (UserCongDoan rong)
     - nhung chinh bang do la bang cap quyen GHI TIEN DO, nen xem het = mat quyen ghi, va nguoc lai.
     Nay tick 1 o o Ma tran phan quyen la xem het, danh sach cong doan giu nguyen cho viec ghi tien do.
     Cac dieu kien cu (isAdmin / Bo phan Quan ly, Giao nhan / khong duoc phan cong doan nao) GIU NGUYEN
     de khong lam mat quyen cua bat ky ai dang chay on. */
  const seesAll = user.isAdmin || user.boPhan === 'Quản lý' || user.boPhan === 'Giao nhận'
    || coQuyenChucNang(user, 'QLSX', 'xemtatca')
    || !Array.isArray(user.congDoanIds) || user.congDoanIds.length === 0;
  // v5.9: doi tu so sanh TEN cong doan (user.congDoan, mang chuoi) sang StageID (user.congDoanIds, xem
  // loadUserContext.js) - truoc day doi ten 1 cong doan trong Danh muc se khien user dang duoc phan cong
  // dung cong doan do BI MAT quyen nhin thay don hang (vi UserCongDoan.StageID khong doi, nhung so sanh
  // lai theo TEN da khac) ma khong co dong nao trong bang phan quyen thuc su thay doi - loi ngam, kho phat hien.
  /* v5.99 — ĐƠN TỪ 2 SƠ ĐỒ TRỞ LÊN CHƯA CẮT ĐỦ THÌ TỔ CẮT VẪN PHẢI THẤY.
     Trước đây user được phân công đoạn chỉ thấy đơn có CongDoanHienTaiID = công đoạn của mình; ghi sổ
     cắt sơ đồ 1 xong là con trỏ đi tiếp (sang giao in thêu / giao gia công — đúng, để bên đó làm luôn
     phần đã cắt) nên đơn BIẾN MẤT khỏi danh sách của tổ Cắt dù còn sơ đồ 2 chưa cắt.
     Nay: đơn còn sơ đồ chưa có sổ cắt (`ConPhaiCat`) vẫn hiện cho người được phân công đoạn Cắt.

     🔴 v10.92 (Nguyen 16/12/2026: *"lệnh sẽ không hiện ở cắt"*) — LỆNH GIAO GIA CÔNG TRỌN GÓI KHÔNG
     PHẢI VIỆC CỦA TỔ CẮT. Lệnh chọn "Giao gia công — nhà gia công làm từ đầu, kể cả cắt" ở Ghi tiến độ
     › Kỹ thuật (`CatONha = 0`, migration_v929) thì xưởng mình KHÔNG cắt sơ đồ nào. Trước đây `ConPhaiCat`
     chỉ đếm sơ đồ nên những lệnh đó vừa hiện badge "có N sơ đồ cần cắt", vừa lọt vào danh sách việc của
     tổ Cắt — tổ Cắt đi tìm việc không tồn tại.

     ⚠️ MỘT CỜ, MỘT CÂU TRẢ LỜI: dùng lại `CatONha` của v10.85/v10.86 (cùng cờ mà `tinhNextStage` dùng để
     bỏ qua công đoạn Cắt), KHÔNG đẻ cờ thứ hai cho cùng câu hỏi. Cột chưa có (chưa chạy migration_v929)
     ⇒ câu SELECT trả về 1 ⇒ `catONha = true` ⇒ hành vi y hệt trước, không ai mất việc đang thấy. */
  orders.forEach(o => {
    const soSoDo = Number(o.SoSoDo) || 0;
    const daCat = Number(o.SoSoDoDaCat) || 0;
    const catONha = Number(o.CatONha) !== 0;     // undefined (client/máy chủ cũ) ⇒ NaN !== 0 ⇒ true = cắt ở nhà
    /* v11.00: lệnh GIAO GIA CÔNG ĐÓNG GÓI cũng không cắt ở nhà — cùng một câu trả lời với
       lenhCatONha(). Thiếu dòng này thì danh sách vẫn treo badge "✂️ Có N sơ đồ cần cắt" cho lệnh
       mà tổ cắt không bao giờ phải cắt, và tổ cắt còn bị kéo vào bộ lọc ở ngay dưới.
       Đọc TỪ CỘT đã SELECT sẵn (không gọi lenhDongGoi) — đây là vòng lặp trên CẢ DANH SÁCH lệnh,
       gọi hàm dò từng dòng là N câu SQL cho một màn hình. */
    const laDongGoiDong = Number(o.DaGiaoGiaCongDongGoi) === 1;
    o.ConPhaiCat = catONha && !laDongGoiDong && soSoDo >= 2 && daCat < soSoDo;
    o.SoSoDoConLai = o.ConPhaiCat ? (soSoDo - daCat) : 0;
  });
  if (!seesAll) {
    const catStage = (await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan='CAT'")).recordset[0];
    const laToCat = !!catStage && user.congDoanIds.indexOf(catStage.StageID) !== -1;
    orders = orders.filter(o => user.congDoanIds.indexOf(o.CongDoanID) !== -1 || (laToCat && o.ConPhaiCat));
  }
  res.json({ success: true, data: orders });
});

// v5.55: danh sách lệnh SX ĐÃ QUA công đoạn Kỹ thuật (đã ghi tiến độ KT) — dùng cho "Bổ sung sơ đồ".
// KHÔNG lọc theo công đoạn được phân của user (bổ sung sơ đồ là chức năng XUYÊN công đoạn: thấy hết đơn đã qua KT).
router.get('/orders-quakythuat', requireAuth, requirePermission('QLSX', 'view'), async (req, res) => {
  const pool = await getPool();
  const rows = (await pool.request().query(`
    SELECT d.DonHangID, d.MaDH, d.TenSanPham,
           ISNULL(NULLIF(LTRIM(RTRIM(d.TenKhachHangTuDo)), ''), kh.TenKhachHang) AS TenKhachHang,   -- v6.43
           d.TrangThai, c.TenCongDoan,
      (SELECT COUNT(*) FROM DonHangChiTietSoDo sd WHERE sd.DonHangID = d.DonHangID) AS SoSoDo
    FROM DonHangSanXuat d
    LEFT JOIN KhachHang kh ON kh.KhachHangID = d.KhachHangID
    LEFT JOIN CongDoanSanXuat c ON c.StageID = d.CongDoanHienTaiID
    WHERE EXISTS (SELECT 1 FROM TienDoSanXuat td JOIN CongDoanSanXuat kt ON kt.StageID = td.StageID
                  WHERE td.DonHangID = d.DonHangID AND kt.MaCongDoan = N'KT')
    ORDER BY d.DonHangID DESC`)).recordset;
  const _mrMap = await maRapTheoDon(pool);   // v7.67: gộp cả mã rập khai lúc Ghi tiến độ
  rows.forEach(o => { o.MaRap = _mrMap[o.DonHangID] || ''; });
  res.json({ success: true, data: rows });
});

/* ==================================================================================================
   v10.09 — CHI TIẾT PHIẾU NHẬP KHO HÀNG HOÁ CỦA MỘT LỆNH (click vào cột "Phiếu nhập kho").

   🔴 ROUTE NẰM TRONG QLSX, GÁC BẰNG QUYỀN CỦA QLSX — cố ý KHÔNG gọi `/api/nhapkho/*`. Mượn route
   phân hệ khác là bắt tổ sản xuất phải được cấp thêm cả phân hệ Nhập kho chỉ để xem một phiếu
   (bài học v9.11, xem reference "màn không mượn route phân hệ khác").

   ⚠️ CỐ Ý KHÔNG TRẢ ĐƠN GIÁ / THÀNH TIỀN. Người ghi tiến độ cần biết ĐÃ NHẬP KHO BAO NHIÊU, không
   cần biết giá vốn; trả giá ở đây là mở giá vốn cho cả xưởng qua một màn không ai nghĩ tới.
   Ai cần giá thì vào chính phân hệ Nhập kho (đã có quyền riêng).
   Đặt TRƯỚC `/orders/:maDH` — route literal phải đứng trước :param (bài học v5.59).
   ================================================================================================== */
router.get('/orders/:maDH/phieunhapkho', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const phieu = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
      SELECT p.PhieuNKID, p.SoPhieu, p.NgayNhap, p.LoaiNhap, p.TrangThai, p.GhiChu,
             u.HoTen AS NguoiTao,
             (SELECT COUNT(*) FROM PhieuNhapKhoHangChiTiet ct WHERE ct.PhieuNKID = p.PhieuNKID) AS SoDong,
             ISNULL((SELECT SUM(ct.SoLuong) FROM PhieuNhapKhoHangChiTiet ct WHERE ct.PhieuNKID = p.PhieuNKID), 0) AS TongSL
      FROM PhieuNhapKhoHang p
      LEFT JOIN Users u ON u.UserID = p.NguoiTaoID
      WHERE p.DonHangID = @id
      ORDER BY p.PhieuNKID DESC`)).recordset;
    /* Phiếu ĐÃ HỦY vẫn trả về (kèm TrangThai) — ẩn đi thì người dùng thấy "đã lập phiếu" ở đâu đó mà
       mở ra trống, không hiểu vì sao. Màn hình gạch ngang và không cộng vào tổng. */
    const chiTiet = phieu.length ? (await pool.request().input('id', sql.Int, order.DonHangID).query(`
      SELECT ct.PhieuNKID, ct.MaHangID, tk.MaHang, tk.TenHang, ms.TenMau,
             ct.SoLuong, ct.DonVi, ct.GhiChu
      FROM PhieuNhapKhoHangChiTiet ct
      JOIN PhieuNhapKhoHang p ON p.PhieuNKID = ct.PhieuNKID
      LEFT JOIN TheKhoHangHoa tk ON tk.MaHangID = ct.MaHangID
      LEFT JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
      WHERE p.DonHangID = @id
      ORDER BY ct.PhieuNKID DESC, ct.ID`)).recordset : [];
    res.json({ success: true, data: { maDH: order.MaDH, tenSanPham: order.TenSanPham,
      tongSoLuongLenh: Number(order.TongSoLuong) || 0, phieu, chiTiet } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi đọc phiếu nhập kho của lệnh: ' + err.message });
  }
});

// ============ CHI TIET 1 DON (bao gom chi tiet vai) ============
// v4.0: bo sung slCatTheoMau (SL luy ke moi nhat tai cong doan "Cắt" theo TUNG mau - dung hien thi
// o form "Ghi nhan tien do" cong doan "Kho nhập") va theKho (nhan don vi + ty le quy doi lay tu
// TheKhoHangHoa da lien ket voi don hang nay, mac dinh Cái/Ri/1 neu chua co The kho).
router.get('/orders/:maDH', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const chiTietVai = await getChiTietVaiNested(pool, order.DonHangID);

  // v5.9: tra cuu StageID cong doan "Cắt" theo MA on dinh (MaCongDoan='CAT', xem migration_v59.sql)
  // thay vi TEN hien thi - doi ten "Cắt" trong Danh muc tu sau khi nang cap nay se khong con lam gian
  // doan bao cao SL cat/nhap kho (getStageActualQty... ben duoi van nhan StageID nhu cu, chi doi cach TRA
  // CUU ra StageID o day).
  const catStageResult = await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan=N'CAT'");
  const catStageId = catStageResult.recordset.length ? catStageResult.recordset[0].StageID : null;
  /* v8.71: lấy THẲNG từ slCatTheoMauTuCay để có kèm `soCayChuaRo` cho cảnh báo trên form.
     Con số `map` y hệt getStageActualQtyByColor(…, catStageId) trả về — cùng một hàm. */
  const catIdsHieuLuc = catStageId ? await effectiveTienDoIds(pool, order.DonHangID, catStageId) : [];
  const catTuCay = await slCatTheoMauTuCay(pool, order.DonHangID, catIdsHieuLuc);
  const slCatTheoMau = catTuCay.map;
  const soCayChuaRoKieu = catTuCay.soCayChuaRo;
  const slCatTong = Object.values(slCatTheoMau).reduce((s, v) => s + (Number(v) || 0), 0);
  // v5.2: tong so dong "ban cat" (cay vai) cua lan ghi tien do Cat gan nhat - hien tham khao o cong doan May.
  const slCatSoBan = await getStageBanCount(pool, order.DonHangID, catStageId);
  /* v6.12: + TỔNG số bàn cắt của CẢ ĐƠN (mọi lần cắt, mọi sơ đồ) để công đoạn May hiện "6/7" — biết ngay
     số đang tính là của mấy bàn trên tổng bao nhiêu bàn đã cắt. slCatSoBan ở trên chỉ đếm trong LẦN CẮT
     đang được tính (nhóm NhomTienDoID gần nhất), nên đơn cắt nhiều đợt thì 2 số này khác nhau. */
  const slCatSoBanTatCa = catStageId ? Number((await pool.request()
    .input('id', sql.Int, order.DonHangID).input('st', sql.Int, catStageId).query(`
      SELECT COUNT(*) AS c FROM TienDoSanXuat td
      WHERE td.DonHangID=@id AND td.StageID=@st
        AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID)`)).recordset[0].c) || 0 : 0;
  // v5.27.1 (Option 4): danh sach mau cho May/Kho nhap lay tu ket qua Cat (khong tu Cau truc vai - mau
  // o Ra lenh SX gio go tu do chi tham khao). Rong khi chua ghi tien do Cat (dung logic: chua cat thi
  // chua co mau de nhap SL May/Kho theo mau).
  let catMauList = await getCatMauList(pool, order.DonHangID, catStageId);
  /* 🔴 v10.85 (Nguyen 11/12/2026: *"phải có 2 lựa chọn cắt ở nhà hay không. nếu cắt ở nhà vẫn lấy sổ
     cắt. không cắt ở nhà thì lấy màu ở khai màu tem nhãn"*).
     ĐÂY LÀ CHỖ RẼ DUY NHẤT. Lệnh cắt ở nhà (mặc định, và mọi lệnh cũ) đi y nguyên dòng ngay trên —
     không một chữ nào đổi. Chỉ lệnh ĐƯỢC KHAI là không cắt ở nhà mới lấy màu khai tay.
     KHÔNG suy "không có sổ cắt ⇒ lấy khai tay": lệnh cắt ở nhà mà quên ghi sổ Cắt phải tiếp tục
     hiện lưới trống + cảnh báo, đó mới là cái cứu người dùng. */
  const catONha = await lenhCatONha(pool, order.DonHangID);
  /* v11.00: màn hình phải nói ĐÚNG LÝ DO không có sổ cắt. Khuyên "vào Kỹ thuật tích lại Cắt ở nhà"
     cho lệnh đóng gói là khuyên sai — tích lại cũng không đổi được, vì luật đọc từ cờ đóng gói. */
  const laDongGoiLenh = await lenhDongGoi(pool, order.DonHangID);
  if (!catONha) catMauList = await mauKhaiTayChoTienDo(pool, order.DonHangID);

  const theKhoResult = await pool.request().input('id', sql.Int, order.DonHangID)
    .query('SELECT TOP 1 DonViCoBan, DonViQuyDoi, LoaiRi FROM TheKhoHangHoa WHERE DonHangID=@id');
  const theKho = theKhoResult.recordset[0] || { DonViCoBan: 'Cái', DonViQuyDoi: 'Ri', LoaiRi: 1 };

  const chiTietPhuKien = await getChiTietPhuKien(pool, order.DonHangID);
  // v5.18 (muc 1.2.2/1.2.3): doi nguon du lieu tu GiaoVaiSanXuat ("giao tam") sang Phieu xuat kho vai
  // THAT (PhieuXuatVaiChiTiet) - xem getVaiCayDaXuatChoDon(). Giu nguyen ten field "giaoVai" tra ve o
  // res.json ben duoi de tuong thich voi frontend hien co (module.qlsx.js: detail.giaoVai/giaoVaiList).
  const giaoVai = await getVaiCayDaXuatChoDon(pool, order.DonHangID);
  // v5.2: danh sach cong doan may da gan rieng cho don hang nay (xem GET/PUT /orders/:maDH/congdoanmay)
  const congDoanMayDon = await getCongDoanMayDonHang(pool, order.DonHangID);
  // v5.6: mau chinh nao DA co tien do phu thuoc - dung o form Sua lenh san xuat de khoa/canh bao truoc
  // khi xoa mau do khoi cau truc vai (xem PUT /orders/:maDH).
  const mauSacsWithProgress = await getMauSacsWithProgress(pool, order.DonHangID);
  // v5.13: bo sung soDoList (DonHangChiTietSoDo) + nhaGiaCongChiTiet (DonHangChiTietNhaGiaCong) - tai
  // du lieu ngay tu dau (giong giaoVai/chiTietPhuKien o tren) de openProgressForm/openEditOrderForm
  // khong can goi API rieng luc mo form; sau khi them/xoa dong, frontend tu goi lai 2 endpoint rieng
  // (GET /orders/:maDH/sodo, /nhagiacongchitiet) de lam tuoi CHI danh sach do, khong phai tai lai ca form.
  const soDoList = await getSoDoList(pool, order.DonHangID);
  const nhaGiaCongChiTiet = await getNhaGiaCongChiTiet(pool, order.DonHangID);

  /* v7.56: SL ĐÃ NHẬP KHO LŨY KẾ theo màu — form Kho nhập cần hiện "đã nhập / còn lại" để nhập
     nhiều đợt. Dùng CHÍNH getStageActualQtyByColor + effectiveTienDoIds (quy tắc cộng dồn ở đó), nên
     con số trên form luôn khớp con số hệ thống đang tính. */
  const knStageIdForm = await getKhoNhapStageId(pool);
  const slKhoNhapTheoMau = knStageIdForm ? await getStageActualQtyByColor(pool, order.DonHangID, knStageIdForm) : {};

  /* v8.34 — SL LŨY KẾ THEO MÀU CỦA TỪNG CÔNG ĐOẠN, để form Ghi nhận tiến độ hiện cột đối chiếu
     "công đoạn trước" bên cạnh ô nhập (yêu cầu: "những công đoạn sau hiện thêm cột số lượng nhập
     của công đoạn trước và cột số lượng từ cắt").

     Dùng CHÍNH getStageActualQtyByColor — cùng hàm đang tính slCatTheoMau/slKhoNhapTheoMau ở trên,
     nên con số hiện trên form LUÔN khớp con số hệ thống đang tính (cùng quy tắc effectiveTienDoIds
     + cùng cách loại màu Phối). KHÔNG viết truy vấn gộp riêng để tránh lệch nguồn.

     CAT/KN lấy lại 2 biến đã tính ở trên (không truy vấn lại). Chỉ thêm MAY/QC/DG.
     Không đụng schema, không migration. */
  const slTheoMauCongDoan = { CAT: slCatTheoMau, KN: slKhoNhapTheoMau };
  const stageRowsDoiChieu = (await pool.request().query(
    "SELECT StageID, MaCongDoan FROM CongDoanSanXuat WHERE MaCongDoan IN (N'MAY', N'QC', N'DG')")).recordset;
  for (const s of stageRowsDoiChieu) {
    slTheoMauCongDoan[s.MaCongDoan] = await getStageActualQtyByColor(pool, order.DonHangID, s.StageID);
  }

  /* v8.59: danh sach DAI SIZE cua lenh. Rong = lenh KHONG tach -> moi form giu nguyen hinh dang cu. */
  const daiSizeList = await getDaiSizeList(pool, order.DonHangID);
  /* v8.59: SL luy ke tach theo MAU x DAI cho cac cong doan nhap theo dai (Q2: May, QC, Dong goi,
     Kho nhap). CHI truy van khi lenh THUC SU co dai — lenh khong tach thi bo qua han, khong ton
     them truy van nao va moi form giu nguyen duong cu. */
  const slTheoMauDai = {};
  if (daiSizeList.length) {
    const stageRowsDai = (await pool.request().query(
      "SELECT StageID, MaCongDoan FROM CongDoanSanXuat WHERE MaCongDoan IN (N'MAY', N'QC', N'DG', N'KN')")).recordset;
    for (const s of stageRowsDai) {
      slTheoMauDai[s.MaCongDoan] = await getStageQtyByColorDai(pool, order.DonHangID, s.StageID);
    }
  }
  /* v10.68: nói THẲNG cho màn hình biết máy chủ đã có cột DaGiaoGiaCongDongGoi hay chưa. KHÔNG để
     frontend tự đoán bằng `=== undefined`: danh sách lệnh trả sẵn cờ 0 khi thiếu cột, đoán kiểu đó là
     hai màn hiểu khác nhau về cùng một câu hỏi (bài học v10.67). */
  const coCotGiaCongDongGoi = await coCotQLSX(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi');
  /* v10.85: nói THẲNG cho màn hình biết (a) máy chủ đã có cột CatONha chưa, (b) lệnh này cắt ở nhà
     hay không, (c) danh sách màu đang lấy từ đâu. Để màn hình tự đoán bằng `=== undefined` là hai
     màn hiểu khác nhau về cùng một câu hỏi (bài học v10.67). */
  const coCotCatONha = await coCotQLSX(pool, 'DonHangSanXuat', 'CatONha');
  /* v11.74: vị trí trong kho cho ô ở form Kho nhập — thẻ kho của lệnh (nếu có) > lệnh; kèm gợi ý + cờ cột. Lỗi ⇒ null, form vẫn chạy. */
  let viTriKhoLenh = null;
  if (viTriKho) { try { viTriKhoLenh = await viTriKho.viTriKhoCuaLenh(pool, order.DonHangID); } catch (e) { console.error('[qlsx GET /orders/:maDH] vi tri kho: ', e); } }
  res.json({ success: true, data: { ...order, coCotGiaCongDongGoi,
    coCotCatONha, CatONha: catONha ? 1 : 0, nguonMauTienDo: catONha ? 'cat' : 'khaitay',
    khongCatONhaViDongGoi: laDongGoiLenh ? 1 : 0, chiTietVai, slCatTheoMau, slCatTong, slCatSoBan, slCatSoBanTatCa, soCayChuaRoKieu, catMauList, slKhoNhapTheoMau, slTheoMauCongDoan, theKho, chiTietPhuKien, giaoVai, congDoanMayDon, mauSacsWithProgress, soDoList, nhaGiaCongChiTiet, daiSizeList, slTheoMauDai, viTriKho: viTriKhoLenh } });
});

// v5.0: chi tiet vai LONG NHAU - moi dong "Chính" mang theo mang "phoi" cua chinh no (loc theo
// MauChinhLienKetID) - dung cho form "Ra lenh san xuat" (sua/xem lai) va phieu in "Lenh san xuat".
async function getChiTietVaiNested(pool, donHangId) {
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT ct.*, lv.TenLoaiVai, ms.TenMau FROM DonHangChiTietVai ct
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = ct.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
    WHERE ct.DonHangID = @id
    ORDER BY ct.ID`);
  const rows = result.recordset;
  const chinhRows = rows.filter(r => r.Kieu !== 'Phối' || !r.MauChinhLienKetID);
  return chinhRows.map(c => ({ ...c, phoi: rows.filter(p => p.MauChinhLienKetID === c.ID) }));
}

// v5.6: tra ve danh sach MauSacID (mau CHINH) cua don hang nay DA co tien do ghi nhan phu thuoc -
// hoac da duoc "Giao vai" (GiaoVaiSanXuat, qua VaiCay/DanhMucVai), hoac da co SL luy ke o Cat/May/...
// (TienDoChiTietMau). Dung de CHAN sua/xoa mau chinh nay khoi cau truc vai o form Sua lenh san xuat
// (yeu cau v5.6 "sua lenh sx sua ca phan chon vai") - tranh lech du lieu doi chieu theo mau da dung.
async function getMauSacsWithProgress(pool, donHangId) {
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT DISTINCT dv.MauSacID AS MauSacID
    FROM GiaoVaiSanXuat gv
    JOIN VaiCay vc ON vc.CayID = gv.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    WHERE gv.DonHangID = @id
    UNION
    -- v5.18 (muc 1.2.2): "Giao vai" (GiaoVaiSanXuat) khong con duoc ghi moi nua - bo sung nguon THAT
    -- (Phieu xuat kho vai) de mau da duoc xuat kho THAT cho don hang van bi khoa/canh bao dung nhu
    -- truoc, khong chi phu thuoc vao TienDoChiTietMau (tien do Cat...) o nhanh duoi.
    SELECT DISTINCT dv.MauSacID AS MauSacID
    FROM PhieuXuatVaiChiTiet ct
    JOIN PhieuXuatVai px ON px.PhieuXuatID = ct.PhieuXuatID
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    WHERE px.DonHangID = @id
    UNION
    SELECT DISTINCT tc.MauSacID AS MauSacID
    FROM TienDoChiTietMau tc
    JOIN TienDoSanXuat td ON td.TienDoID = tc.TienDoID
    WHERE td.DonHangID = @id`);
  return result.recordset.map(r => r.MauSacID);
}

async function getChiTietPhuKien(pool, donHangId, ten) {
  const rq = pool.request().input('id', sql.Int, donHangId);
  let where = 'ct.DonHangID = @id';
  if (ten != null) { rq.input('ten', sql.NVarChar, String(ten)); where += " AND ISNULL(ct.TenPhieu, N'') = @ten"; }   // v5.54: lọc theo BẢN
  // v5.88: + ảnh phụ kiện -> bảng "Đã chỉ định" và bản in Chỉ định NPL đều có cột Ảnh.
  const coAnhPK = await coCotQLSX(pool, 'DanhMucPhuKien', 'AnhDaiDien');
  const result = await rq.query(`
    SELECT ct.*, dm.MaPhuKien, dm.TenPhuKien, dm.DonViCoBan AS DonViGoc,
      ${coAnhPK ? 'dm.AnhDaiDien' : "CAST(NULL AS NVARCHAR(500)) AS AnhDaiDien"}
    FROM DonHangChiTietPhuKien ct
    JOIN DanhMucPhuKien dm ON dm.PhuKienID = ct.PhuKienID
    WHERE ${where} ORDER BY ct.ID`);
  return result.recordset;
}

// Danh sach cay vai da "giao tam" cho don hang (chua tru The kho vai - xem GiaoVaiSanXuat).
// v5.18 (muc 1.2.2): KHONG con duoc goi tu GET /orders/:maDH nua (xem getVaiCayDaXuatChoDon() ben
// duoi) - GIU LAI ham nay + route GET/POST/DELETE /orders/:maDH/giaovai CHI de khong pha vo du lieu
// lich su (GiaoVaiSanXuat cua cac don da qua giai doan nay truoc khi nang cap) - khong con duong nao
// trong UI moi ghi them du lieu vao bang nay nua.
async function getGiaoVaiSanXuat(pool, donHangId) {
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT gv.*, vc.MaCay, vc.KGNhap, dv.MaVai, lv.TenLoaiVai, ms.TenMau
    FROM GiaoVaiSanXuat gv
    JOIN VaiCay vc ON vc.CayID = gv.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    WHERE gv.DonHangID = @id ORDER BY gv.ID`);
  return result.recordset;
}

// v5.18 (muc 1.2.2/1.2.3): THAY THE getGiaoVaiSanXuat() lam nguon du lieu cho GET /orders/:maDH (van
// tra ve qua field ten "giaoVai" de khong phai doi frontend detail.giaoVai/giaoVaiList o nhieu noi) -
// liet ke cay vai đã THUC SU duoc xuat kho vai cho don hang nay qua Phieu xuat kho vai (PhieuXuatVai
// co DonHangID, PhieuXuatVaiChiTiet.KGXuat) - THAY vi ban ghi "giao tam" GiaoVaiSanXuat (buoc "Giao
// vai" da bi bo khoi Ghi nhan tien do - xem tinhNextStage()). Giu dung TEN cot dau ra (KGGiao/NgayGiao/
// MaCay/KGNhap/MaVai/TenLoaiVai/TenMau) nhu ham cu de renderStageFields('CAT')/catCayRowHtml o
// module.qlsx.js dung tiep duoc voi it thay doi nhat.
async function getVaiCayDaXuatChoDon(pool, donHangId) {
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT ct.ID, px.DonHangID, ct.CayID, ct.KGXuat AS KGGiao, px.NgayXuat AS NgayGiao,
           px.GhiChu, px.NguoiTaoID, px.CreatedAt, px.PhieuXuatID, px.MaDon,
           vc.MaCay, vc.KGNhap, dv.MaVai, lv.TenLoaiVai, ms.TenMau,
           /* v9.24: SỐ MÉT đi kèm KG để ô chọn cây ở công đoạn Cắt nói đủ hai đơn vị — vải quản lý
              theo kg hoặc theo mét tùy loại, chỉ có mã cây thì người cắt phải tra sang kho vải.
              ct.SoMet = mét ĐÃ XUẤT của chính dòng phiếu này, đi CẶP với ct.KGXuat ở trên.
              ⚠️ KHÔNG lấy vc.SoMet (mét lúc NHẬP cả cây) — cây nhập 300 m mới cấp 60 m mà hiện 300
              là người cắt tưởng còn thừa vải. */
           ct.SoMet AS MetGiao
    FROM PhieuXuatVaiChiTiet ct
    JOIN PhieuXuatVai px ON px.PhieuXuatID = ct.PhieuXuatID
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    WHERE px.DonHangID = @id
    ORDER BY px.NgayXuat, ct.ID`);
  return result.recordset;
}

// v5.13: danh sach "so do" (Met so do/Kho vai so do/Ma rap/Ghi chu) cua 1 don hang - THAY THE bo gia
// tri DUY NHAT truoc day nam thang tren TienDoSanXuat (MetSoDoDai/KhoVaiSoDo/MaRap, van giu nguyen
// cot cu de KHONG mat du lieu lich su cac lan Ghi tien do Ky thuat TRUOC nang cap) bang 1 danh sach
// NHIEU dong o CAP DON HANG (DonHangChiTietSoDo, xem migration_v513.sql) - dung CHUNG mo hinh voi
// Giao vai/Phu kien: danh sach rieng, them/xoa qua nut "Luu" rieng, doc lap voi lan "Gui" chinh cua
// Ghi tien do. Cong doan Cat doc lai danh sach nay de cho chon "So do nao" (neu > 1 dong) - xem
// POST /orders/:maDH/tiendo va renderStageFields('CAT') trong module.qlsx.js.
async function getSoDoList(pool, donHangId) {
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT * FROM DonHangChiTietSoDo WHERE DonHangID = @id ORDER BY ID`);
  return result.recordset;
}

// v5.13: danh sach nha gia cong CHI TIET (nhieu dong + ghi chu) cho cong doan Ky thuat - BO SUNG cho
// o chon don-nha-gia-cong hien co (DonHangSanXuat.NhaGiaCongID, qua searchableSelectHtml('ktNhaGiaCong')
// trong renderStageFields('KT')) - o do VAN LA nguon DUY NHAT quyet dinh co bo qua cong doan May hay
// khong (xem tinhNextStage() dau file nay) va hien o Dashboard/bao cao vendor, KHONG doi thanh nhieu
// gia tri duoc vi se pha vo logic dieu huong 1-doi-1 dang phu thuoc vao no. Danh sach nay chi de GHI
// NHAN/THEO DOI (vd don hang thuc te co lam viec voi nhieu xuong gia cong khac nhau cho cac phan
// khac nhau) - xem migration_v513.sql.
// v5.24 (bo TongDaGiao/TongDaNhan them tu v5.22): theo yeu cau nguoi dung "Trong nhận nhà gia công
// không hiện tổng đã nhận" - ham nay dung chung cho CA form 'GC' (Ghi nhan tien do, ghi duoc, xem
// PUT/POST /orders/:maDH/nhagiacongchitiet o tren) LAN man hinh XEM "Nhận nhà gia công" moi (chi doc) -
// ca 2 noi gio deu CHI hien dung nha gia cong + SoLuong CO DINH da gan, khong con tong hop giao/nhan
// tu bang ledger nao nua (GiaoNhaGiaCongChiTiet/NhanNhaGiaCongChiTiet da mo coi tu v5.24).
async function getNhaGiaCongChiTiet(pool, donHangId) {
  // v5.30: kem TenHangMuc + don gia CHUNG cua hang muc (DonHangHangMucGiaCong.DonGia, chi xem) - don gia
  // khong con nhap rieng tung nha nua. SoLuongNhan tra ve qua ct.* (cot moi migration_v530).
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT ct.*, ncc.TenNha, hm.TenHangMuc, dhg.DonGia AS DonGiaHangMuc,
           ds.TenDai   -- v8.59: ten dai size cua dong giao (NULL khi lenh khong tach)
    FROM DonHangChiTietNhaGiaCong ct
    JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = ct.NhaGiaCongID
    LEFT JOIN HangMucGiaCong hm ON hm.HangMucGiaCongID = ct.HangMucGiaCongID
    LEFT JOIN DonHangDaiSize ds ON ds.ID = ct.DaiSizeID
    -- v5.56: nhiều bản đơn giá gia công → TOP 1 (bản đầu tiên), tránh nhân dòng giao nhà gia công.
    OUTER APPLY (SELECT TOP 1 x.DonGia FROM DonHangHangMucGiaCong x
                 WHERE x.HangMucGiaCongID = ct.HangMucGiaCongID AND x.DonHangID = ct.DonHangID
                 ORDER BY ISNULL(x.TenPhieu, N''), x.ID) dhg
    WHERE ct.DonHangID = @id ORDER BY ct.ID`);
  return result.recordset;
}

// v5.2: dem so dong "cay/ban cat" (TienDoCatChiTietCay) cua lan ghi tien do MOI NHAT tai cong doan
// Cat - dung hien thi "Tong so ban cat" o cong doan May (tham khao, theo yeu cau v5.2 muc 6).
// v5.16 (muc 2.2.2, yeu cau "Số lượng tổng bàn cắt cộng tất cả ở các sơ đồ có vải chính vào"): 2 thay
// doi - (1) neu ban ghi MOI NHAT co NhomTienDoID (nop tu 1 lan Gửi co >= 2 so do trong 1 don hang, xem
// POST /orders/:maDH/tiendo + migration_v516.sql), dem GOM CA NHOM (moi ban ghi cung NhomTienDoID),
// khong chi rieng 1 ban ghi "moi nhat" nhu truoc (khi khong co nhom, NhomTienDoID rong -> hanh vi CU
// khong doi, chi 1 ban ghi duy nhat); (2) CHI dem cay co mau (qua VaiCay->DanhMucVai->MauSacID+LoaiVaiID)
// trung 1 dong "Chính" (Kieu <> 'Phối', cung quy uoc voi getChiTietVaiNested) trong DonHangChiTietVai cua
// don hang nay - cay thuoc mau PHOI van duoc luu binh thuong, chi khong tinh vao "bàn cắt" nay.
// v5.35: "Tổng số bàn cắt" = so BAN (so do) trong lan Cat gan nhat = so ban ghi TienDoSanXuat CO cay cat
// trong batch (moi lan "Gửi" 1 so do -> 1 ban ghi = 1 ban). TRUOC dem COUNT(*) cay -> SAI (2 ban x 2 cay
// hien 4). NAY COUNT(DISTINCT TienDoID) -> dung (2). (Doi ten tu getStageCayCount.)
// v5.48: tập bản ghi TienDoSanXuat "hiệu lực" để tổng hợp.
//  - Công đoạn CẮT: CỘNG DỒN theo từng SƠ ĐỒ — lấy bản ghi MỚI NHẤT của mỗi SoDoID (cắt lại 1 sơ đồ thì
//    lấy lần mới nhất; thêm sơ đồ mới thì cộng thêm). Bản ghi không gắn sơ đồ (SoDoID NULL) giữ tất cả.
//    Nhờ vậy cắt BỔ SUNG nhiều đợt (vải về từng phần) vẫn tính đúng tổng, không chỉ theo lần Gửi cuối.
//  - Kho nhập (v7.56), QC và Đóng gói (v8.74): CỘNG DỒN các đợt đã đánh cờ — xem khối giữa hàm.
//  - Công đoạn KHÁC (May, Là...): GIỮ NGUYÊN "batch gần nhất" (SoLuongLuyKe là luỹ kế, không cộng dồn).
async function effectiveTienDoIds(pool, donHangId, stageId) {
  if (!stageId) return [];
  const catId = await getCatStageId(pool);
  if (Number(stageId) === Number(catId)) {
    const r = await pool.request().input('id', sql.Int, donHangId).input('stage', sql.Int, stageId).query(`
      SELECT t.TienDoID FROM TienDoSanXuat t
      WHERE t.DonHangID=@id AND t.StageID=@stage
        AND (t.SoDoID IS NULL
             OR t.TienDoID = (SELECT MAX(t2.TienDoID) FROM TienDoSanXuat t2
                              WHERE t2.DonHangID=t.DonHangID AND t2.StageID=t.StageID AND t2.SoDoID=t.SoDoID))`);
    return r.recordset.map(x => x.TienDoID);
  }
  /* ================================================================================================
     GHI NHIEU DOT, CONG DON — Kho nhap (v7.56, migration_v692) + QC & Dong goi (v8.74, v874).

     Hang khong hoan thien mot luc: nhap 100 hom nay, mai nhap tiep 50 -> tong phai la 150. Truoc day
     nhanh nay chi lay LAN GHI GAN NHAT nen ghi lan 2 la THAY THE lan 1.

     ⚠️ CHI cong don cac lan ghi DA DUOC DANH CO (= 1, tuc ghi tu ban nang cap tro di) + CONG THEM
     lan ghi CU gan nhat. Ly do nguoi dung da chot: truoc cac ban do, "ghi lai" duoc hieu la GHI LAI
     DE SUA, nen cong don ca du lieu cu se lam moi lenh tung ghi lai bi CONG GAP LEN — doi "SL hoan
     thanh", gia thanh, bao cao nang suat ma khong ai biet.
     Giu lan CU gan nhat lam DIEM BAT DAU: do dung la con so ma he thong dang hien truoc khi nang cap,
     nen lenh dang nhap do (1 lan cu + cac dot moi) khong bi mat phan da nhap.

     Cong doan nao thuoc che do nay -> xem CHE_DO_CONG_DON / coCheDoCongDon() ben duoi (MOT noi duy nhat).
     ================================================================================================ */
  const congDon = await coCheDoCongDon(pool, stageId);
  if (congDon) {
    /* ⚠️ v8.74 SUA MOT LOI CO SAN CUA NHANH KN:
       ban cu viet `... UNION SELECT TOP 1 ... ORDER BY TienDoID DESC`. Trong T-SQL, ORDER BY dat sau
       UNION ap cho TOAN BO ket qua hop nhat, con SELECT TOP 1 o nhanh duoi KHONG co ORDER BY rieng
       => ban ghi CU duoc chon lam diem bat dau la KHONG XAC DINH (SQL Server thuong chon dung nen
       chua ai thay, nhung do la may man chu khong phai bao dam).
       Nay dung subquery MAX(TienDoID) — ro rang, dung chuan, va KHOP y het cach `slKhoNhapTheoDon()`
       dien ta cung luat nay bang SQL (xem ham do). Hai noi phai cung mot luat, neu khong danh sach
       lenh SX va form nhap lieu se ra hai con so khac nhau. */
    const r = await pool.request().input('id', sql.Int, donHangId).input('stage', sql.Int, stageId).query(`
      SELECT t.TienDoID FROM TienDoSanXuat t
      WHERE t.DonHangID=@id AND t.StageID=@stage
        AND (ISNULL(t.${congDon.cot}, 0) = 1
             OR t.TienDoID = (SELECT MAX(t2.TienDoID) FROM TienDoSanXuat t2
                               WHERE t2.DonHangID=@id AND t2.StageID=@stage
                                 AND t2.${congDon.cot} IS NULL))`);
    return r.recordset.map(x => x.TienDoID);
  }

  const latest = await pool.request().input('id', sql.Int, donHangId).input('stage', sql.Int, stageId)
    .query('SELECT TOP 1 TienDoID, NhomTienDoID FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@stage ORDER BY TienDoID DESC');
  if (!latest.recordset.length) return [];
  const batchTag = latest.recordset[0].NhomTienDoID || latest.recordset[0].TienDoID;
  const r = await pool.request().input('b', sql.Int, batchTag)
    .query('SELECT TienDoID FROM TienDoSanXuat WHERE TienDoID=@b OR NhomTienDoID=@b');
  return r.recordset.map(x => x.TienDoID);
}
/* v7.56: mot ban do cot CongDonKN (cache — cot khong bien mat giua cac request). */
let __coCongDonKN = null;
async function coCotCongDonKN(pool) {
  if (__coCongDonKN === null) {
    try {
      const r = (await pool.request().query("SELECT COL_LENGTH('TienDoSanXuat','CongDonKN') AS c")).recordset[0] || {};
      __coCongDonKN = r.c != null;
    } catch (e) { __coCongDonKN = false; }
  }
  return __coCongDonKN;
}
/* v8.74: tuong tu cho cot CongDonQCDG (migration_v874). */
let __coCongDonQCDG = null;
async function coCotCongDonQCDG(pool) {
  if (__coCongDonQCDG === null) {
    try {
      const r = (await pool.request().query("SELECT COL_LENGTH('TienDoSanXuat','CongDonQCDG') AS c")).recordset[0] || {};
      __coCongDonQCDG = r.c != null;
    } catch (e) { __coCongDonQCDG = false; }
  }
  return __coCongDonQCDG;
}

/* ================================================================================================
   v8.74 — MOT NOI DUY NHAT tra loi: "cong doan nay co ghi nhieu dot (cong don) khong, bang cot nao?"

   Tra ve { ma, cot } hoac null. Dung o CA BA cho can biet dieu nay:
     1. effectiveTienDoIds()  — doc: cong nhung dot nao
     2. POST /tiendo          — ghi : dat co = 1 cho dot moi
     3. slKhoNhapTheoDon()    — ban do theo don cho danh sach lenh SX

   ⚠️ Viet luat nay o ba noi roi roi la chac chan trong ra khoi nhau — dung bai hoc v6.47 / v7.53.
   Them cong doan moi vao che do cong don => sua DUNG MOT CHO nay.

   ⚠️ Chua chay migration -> tra null -> moi thu chay y nhu truoc, khong gay vo.
   ================================================================================================ */
const CHE_DO_CONG_DON = [
  { ma: 'KN', cot: 'CongDonKN' },    // v7.56
  { ma: 'QC', cot: 'CongDonQCDG' },  // v8.74
  { ma: 'DG', cot: 'CongDonQCDG' }   // v8.74 — dung CHUNG cot voi QC, StageID da phan biet roi
];
let __stageCongDon = null;
async function napBanDoCongDon(pool) {
  if (__stageCongDon) return __stageCongDon;
  const rows = (await pool.request().query(
    `SELECT StageID, MaCongDoan FROM CongDoanSanXuat
      WHERE MaCongDoan IN (${CHE_DO_CONG_DON.map(x => `N'${x.ma}'`).join(',')})`)).recordset;
  const map = new Map();
  rows.forEach(r => {
    const d = CHE_DO_CONG_DON.find(x => x.ma === String(r.MaCongDoan).trim().toUpperCase());
    if (d) map.set(Number(r.StageID), d);
  });
  __stageCongDon = map;
  return map;
}
async function coCheDoCongDon(pool, stageId) {
  if (!stageId) return null;
  const d = (await napBanDoCongDon(pool)).get(Number(stageId));
  if (!d) return null;
  const san = d.cot === 'CongDonKN' ? await coCotCongDonKN(pool) : await coCotCongDonQCDG(pool);
  return san ? d : null;
}
async function getStageBanCount(pool, donHangId, stageId) {
  const ids = await effectiveTienDoIds(pool, donHangId, stageId);
  if (!ids.length) return 0;
  const cnt = await pool.request()
    .query(`SELECT COUNT(DISTINCT td.TienDoID) AS Cnt
            FROM TienDoSanXuat td
            WHERE td.TienDoID IN (${ids.join(',')})
              AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID)`);
  return Number(cnt.recordset[0].Cnt) || 0;
}

// v5.27.1 (Option 4): danh sach MAU cho theo doi tien do May/Kho nhap - lay tu KET QUA CAT (cay vai da
// cat) chu KHONG tu DonHangChiTietVai (mau o Ra lenh SX gio go tu do, chi tham khao). Nho vay mau luon
// co gia tri THAT, va mau o Ra lenh SX hoan toan tach roi khoi cac cong doan sau.
// v8.71: nguon so lieu doi tu TienDoChiTietMau sang CHINH CAY VAI (slCatTheoMauTuCay) - bang do cong
// ca cay phoi vao nen khong dung lam nguon duoc. Moi phan tu: {MauSacID, TenMau, SoLuong, TongSoLop}.
async function getCatMauList(pool, donHangId, stageId) {
  const ids = await effectiveTienDoIds(pool, donHangId, stageId);
  if (!ids.length) return [];
  /* ================================================================================================
     v8.71 — DANH SACH MAU NAY GIO TINH THANG TU CAY, dung CHUNG slCatTheoMauTuCay() voi
     getStageActualQtyByColor(). Hai ham phai ra CUNG MOT SO; hai luat khac nhau thi "SL tu Cat"
     tren form va danh sach mau o day lech nhau, khong ai doi chieu noi (bai hoc v6.47/v7.53).

     ⚠️ BAN VA v6.60.1 (loc muc MAU qua PhieuXuatVai.KieuVai) DA GO HAN. No KHONG xu ly duoc ca vai
     phoi CUNG MAU than (BO2DA-NAU34 vs 2DA-NAU34, cung MauSacID 7456) — xem ghi chu dai o
     slCatTheoMauTuCay(). Dung "sua cho giong ban cu": ban cu SAI, chi la sai o truong hop it gap hon.
     ================================================================================================ */
  const { map: slMap } = await slCatTheoMauTuCay(pool, donHangId, ids);
  const maus = Object.keys(slMap);
  if (!maus.length) return [];
  const result = await pool.request()
    .query(`SELECT ms.MauSacID, ms.TenMau FROM MauSac ms
            WHERE ms.MauSacID IN (${maus.map(x => parseInt(x, 10)).filter(Number.isInteger).join(',') || '0'})`);
  const tenMap = new Map(result.recordset.map(r => [String(r.MauSacID), r.TenMau || '']));

  /* v8.31: TỔNG SỐ LỚP đã cắt CHO TỪNG MÀU — dùng làm hệ số quy đổi CÁI -> RI ở công đoạn Đóng gói
     (xem renderStageFields('DG') trong module.qlsx.js).
     ⚠️ v8.71: câu này PHẢI lọc cây y hệt slCatTheoMauTuCay(). Trước đây nó cộng MỌI cây (kể cả vải
     phối) trong khi SoLuong đã lọc — hai con số khác phạm vi, chia ra hệ số Ri sẽ sai. */
  const coKhaiKieu = await donCoKhaiKieuVai(pool, donHangId);
  const dkCayLop = await dieuKienCayChinhAsync(pool, 'cc', donHangId, coKhaiKieu);   // v8.93: + luat so do
  /* ================================================================================================
     v8.92 — HỆ SỐ QUY ĐỔI RI → CÁI PHẢI LÀ HỆ SỐ ĐÃ DÙNG THẬT Ở CẮT, không phải của lệnh.

     Nguyen 2026-10-17: *"Ghi tiến độ, công đoạn đóng gói và kho nhập 1 ri = 1 cái (hệ số quy đổi của
     lệnh) đang bị sai. Ví dụ lệnh DH2609111 ở công đoạn cắt đang hệ số 11 nhưng ra đóng gói và kho
     nhập là 1."*

     Vì sao lệch: từ v6.08 công đoạn Cắt cho sửa hệ số TỪNG CÂY (TienDoCatChiTietCay.HeSoQuyDoi) và
     SL cái ở Cắt = lớp × hệ số CỦA CÂY. Trong khi Đóng gói / Kho nhập (v8.52) lại quy đổi Ri bằng
     DonHangSanXuat.HeSoQuyDoi — ô "Hệ số quy đổi" ở Ra lệnh SX, mặc định 1, ít ai sửa. Lệnh ra với
     hệ số 1, tổ cắt gõ 11 trên từng cây: Cắt ra 11 cái/lớp, nhưng Đóng gói gõ "5 ri" thì hệ thống
     lưu 5 cái thay vì 55. Hai công đoạn đếm "ri" bằng hai thước khác nhau trên cùng một lệnh.

     Chốt: **"1 ri" ở mọi công đoạn sau Cắt = đúng số cái mà một lớp cắt đã cho ra** = HeSoQuyDoi
     đã ghi trên cây ở Cắt. Lệnh chỉ là giá trị mặc định khi Cắt chưa ghi gì.
     Mỗi màu trả thêm:
         HeSoCat      — hệ số ở Cắt của màu đó, khi MỌI cây của màu cùng một hệ số; NULL nếu lệch
         HeSoCatLech  — 1 khi các cây cùng màu mang hệ số khác nhau (không có cỡ ri duy nhất)
     Lọc cây y hệt câu TongSoLop ở trên (cây chính) — hệ số của cây phối không nói gì về ri thành phẩm.
     Bỏ qua cây có hệ số NULL/0 (dữ liệu trước v6.08 hoặc ghi dở).
     ================================================================================================ */
  const lopResult = await pool.request().query(`
    SELECT dv.MauSacID, SUM(cc.SoLuongLop) AS TongSoLop,
           MIN(CASE WHEN ISNULL(cc.HeSoQuyDoi, 0) > 0 THEN cc.HeSoQuyDoi END) AS HeSoMin,
           MAX(CASE WHEN ISNULL(cc.HeSoQuyDoi, 0) > 0 THEN cc.HeSoQuyDoi END) AS HeSoMax
    FROM TienDoCatChiTietCay cc
    JOIN VaiCay vc ON vc.CayID = cc.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    WHERE cc.TienDoID IN (${ids.join(',')})
      ${dkCayLop}
    GROUP BY dv.MauSacID`);
  const lopMap = new Map(lopResult.recordset.map(r => [String(r.MauSacID), r]));
  /* ================================================================================================
     v9.82 (Nguyen 19/11: "1 màu trải nhiều bàn cắt hệ số khác nhau… lấy hệ số của bàn cắt chia theo
     số size") — TRẢ CHI TIẾT TỪNG BÀN, không gộp nữa.

     Hai con số khác nhau, trước v9.82 bị gộp làm một (gốc của lỗi):
         CÁI / LỚP = hệ số của TỪNG BÀN  → cc.HeSoQuyDoi (bảng này)
         CÁI / RI  = số size             → DonHangDaiSize.HeSo, hoặc DonHangSanXuat.HeSoQuyDoi (v9.85)
     Số ri của một bàn = (cái/lớp ÷ cái/ri) × số lớp. Ví dụ Nguyen: bàn hệ số 10, dải 3-7 (5 size),
     5 lớp ⇒ 10/5 × 5 = 10 ri. Vì vậy chỗ này CHỈ trả nguyên liệu thô (hệ số + số lớp + số cái của
     từng bàn); phép chia cho số size do màn hình làm — nó mới biết người dùng đang ở dải nào.
     GROUP BY cả TienDoID: mất chiều này là mất luôn khả năng nói "bàn nào bao nhiêu".
     ================================================================================================ */
  const banResult = await pool.request().query(`
    SELECT dv.MauSacID, cc.TienDoID, t.SttSoCat, cc.HeSoQuyDoi AS HeSo,
           SUM(cc.SoLuongLop) AS SoLop, SUM(cc.SoLuongLop * cc.HeSoQuyDoi) AS SoCai
    FROM TienDoCatChiTietCay cc
    JOIN VaiCay vc ON vc.CayID = cc.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    JOIN TienDoSanXuat t ON t.TienDoID = cc.TienDoID
    WHERE cc.TienDoID IN (${ids.join(',')})
      AND ISNULL(cc.HeSoQuyDoi, 0) > 0
      ${dkCayLop}
    GROUP BY dv.MauSacID, cc.TienDoID, t.SttSoCat, cc.HeSoQuyDoi
    ORDER BY dv.MauSacID, t.SttSoCat, cc.TienDoID`);
  const banMap = new Map();
  banResult.recordset.forEach(r => {
    const k = String(r.MauSacID);
    if (!banMap.has(k)) banMap.set(k, []);
    banMap.get(k).push({ TienDoID: Number(r.TienDoID), SttSoCat: r.SttSoCat || null,
      HeSo: Number(r.HeSo) || 0, SoLop: Number(r.SoLop) || 0, SoCai: Number(r.SoCai) || 0 });
  });
  return maus.map(k => {
    const r = lopMap.get(String(k)) || {};
    const hMin = Number(r.HeSoMin) || 0, hMax = Number(r.HeSoMax) || 0;
    const lech = hMin > 0 && hMax > 0 && Math.abs(hMax - hMin) > 1e-9;
    const ban = banMap.get(String(k)) || [];
    return {
      MauSacID: Number(k), TenMau: tenMap.get(String(k)) || '', SoLuong: Number(slMap[k]) || 0,
      TongSoLop: Number(r.TongSoLop) || 0,
      HeSoCat: (!lech && hMax > 0) ? hMax : null,
      HeSoCatLech: lech ? 1 : 0,
      HeSoCatMin: hMin || null, HeSoCatMax: hMax || null,
      BanCat: ban,                                                  // v9.82: từng bàn một dòng
      SoBanCat: ban.length,
      TongCaiTuBan: ban.reduce((s, b) => s + b.SoCai, 0)            // = tổng cái đã cắt của màu, theo bàn
    };
  }).sort((a, b) => String(a.TenMau).localeCompare(String(b.TenMau), 'vi'));
}

/* ================================================================================================
   🔴 v9.88 — HE SO QUY DOI (SO CAI TRONG 1 RI) LA BAT BUOC VA PHAI KHAC 1

   Nguyen 21/11: *"He so quy doi (so cai trong 1 ri) them dieu kien bat buoc phai nhap khac 1"* —
   noi ro: o man **Chi dinh san xuat**.

   VI SAO 1 KHONG PHAI MOT GIA TRI HOP LE: tu v9.85 o nay mang MOT nghia duy nhat — SO CAI TRONG 1
   RI — va Dong goi / Kho nhap quy doi Ri -> Cai bang chinh no (caiMotRi o module.qlsx.js). De 1
   nghia la "1 ri = 1 cai", o Ri bi khoa va ca day chuyen phai go tay so Cai. Ma 1 lai dung la gia
   tri MAC DINH cu (xem khoi v9.12 ngay duoi: "cot do MAC DINH = 1"), nen "1" gan nhu luon la CHUA
   KHAI chu khong phai da khai.

   Ban sao cung luat o frontend (loiHeSoQuyDoi trong module.qlsx.js) de bao loi ngay truoc khi goi
   API — sua mot ben phai sua ca hai. Chan o day moi la chan THAT (goi API truc tiep cung bi chan).
   ================================================================================================ */
function loiHeSoQuyDoi(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return 'Chưa nhập "Hệ số quy đổi (số cái trong 1 ri)". Đây là SỐ CÁI TRONG 1 RI — VD dải 3-7 có 5 size thì nhập 5.';
  const n = Number(s);
  if (!(n > 0)) return 'Hệ số quy đổi phải là một số lớn hơn 0.';
  if (n === 1) return 'Hệ số quy đổi KHÔNG được để 1. Để 1 nghĩa là "1 ri = 1 cái", ô Ri ở Đóng gói / Kho nhập sẽ bị khoá. Nhập đúng SỐ CÁI TRONG 1 RI — VD dải 3-7 có 5 size thì nhập 5.';
  if (n < 1) return 'Hệ số quy đổi phải LỚN HƠN 1 — "số cái trong 1 ri" nhỏ hơn 1 là vô nghĩa.';
  return '';
}

/* ================================================================================================
   v9.12 — HE SO HIEU LUC CUA MOT LENH (dung cho bang DAI SIZE)

   🔴 LOI Nguyen bao 2026-10-31: *"lenh he so 10 hoac 11 toi muon tach ra ... nho truoc co lam roi
   ma gio khong nhin thay"*. Chuc nang Tach dai size (v8.59) VAN CON, nhung:
     - nut chi hien DAM khi DonHangSanXuat.HeSoQuyDoi > 6, va
     - backend rang "tong he so cac dai = DonHangSanXuat.HeSoQuyDoi".
   Ma cot do MAC DINH = 1 va chi khai o Chi dinh san xuat. Lenh thuc te cat he so 11 (ghi tren tung
   cay o So cat) nhung o he so cua LENH van la 1 => nut hien MO, va go 6+5=11 thi bi tu choi
   "tong 11 khong khop he so cua lenh (1)". Nguoi dung ket luan "tinh nang bien mat".

   Goc re: v8.59 (01/10) neo dai vao he so LENH, nhung v8.92 (17/10) da chot he so DUNG nam o SO CAT
   (xem khoi ghi chu dai trong getCatMauList). Hai ban ra cach nhau 2 tuan, khong ai noi lai v8.59.
   Chinh module.qlsx.js (ham nhanHeSo) da canh bao cai bay nay bang chu do tren man hinh.

   Ham nay la MOT NOI duy nhat quyet dinh "he so hieu luc", de form va backend khong the lech luat:
       1. Moi mau o So cat deu cung MOT he so > 0   -> lay he so do        (nguon 'cat')
       2. Con lai (chua cat / cac cay lech nhau)    -> he so cua lenh      (nguon 'lenh')
   Dung lai getCatMauList — KHONG viet lai bo loc cay chinh (da sai 3 lan: v8.31, v8.48, v8.52).
   ================================================================================================ */
function heSoHieuLuc(catMauList, order) {
  const lenh = Number(order && order.HeSoQuyDoi) || 0;
  const ds = (catMauList || []).filter(c => Number(c.TongSoLop) > 0);
  if (!ds.length) return { heSo: lenh, nguon: 'lenh', lyDo: 'Cắt chưa ghi sổ nào' };
  if (ds.some(c => Number(c.HeSoCatLech) === 1))
    return { heSo: lenh, nguon: 'lenh', lyDo: 'sổ cắt có màu mang nhiều hệ số khác nhau' };
  const hs = ds.map(c => Number(c.HeSoCat) || 0);
  if (hs.some(h => h <= 0)) return { heSo: lenh, nguon: 'lenh', lyDo: 'có màu chưa ghi hệ số ở sổ cắt' };
  if (hs.some(h => Math.abs(h - hs[0]) > 1e-9))
    return { heSo: lenh, nguon: 'lenh', lyDo: 'các màu ở sổ cắt dùng hệ số khác nhau' };
  return { heSo: hs[0], nguon: 'cat', lyDo: '' };
}

// v5.30: tong SL (mau chinh) tu ket qua Cat gan nhat = tong SoLuong tung mau (dung chung getCatMauList).
// Dung hien o Giao/Nhan nha in theu ("chi hien tong so luong mau chinh tu tat ca so do cat cua lenh SX").
let __catStageIdCache = null;
async function getCatStageId(pool) {
  if (__catStageIdCache != null) return __catStageIdCache;
  const r = await pool.request().query("SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan = 'CAT'");
  __catStageIdCache = r.recordset.length ? r.recordset[0].StageID : 0;
  return __catStageIdCache;
}
async function getTongSLCatForOrder(pool, donHangId) {
  const stageId = await getCatStageId(pool);
  if (!stageId) return 0;
  const list = await getCatMauList(pool, donHangId, stageId);
  return list.reduce((s, r) => s + (Number(r.SoLuong) || 0), 0);
}

/* ================================================================================================
   🔴 v10.08 — CÔNG ĐOẠN SAU CẮT KHÔNG ĐƯỢC GHI QUÁ SỐ CỦA BÀN CẮT ĐÓ

   Nguyen 24/11/2026: *"Thêm điều kiện các công đoạn sau công đoạn cắt không được nhập quá số lượng
   tổng sổ cắt của bàn đó."*

   TRƯỚC v10.08 chỉ có CẢNH BÁO Ở MÀN HÌNH (confirm "Vẫn ghi?" — v7.56 cho Kho nhập, v8.74 cho
   QC/Đóng gói) và KHÔNG có gì ở máy chủ; May / Là / Nhận gia công thì không kiểm gì cả. Bấm OK một
   cái là số vượt vào thẳng CSDL. Nay là ĐIỀU KIỆN CỨNG, chặn ở MÁY CHỦ — màn hình cũng chặn, nhưng
   bản JS cũ còn trong cache trình duyệt vẫn gửi được nên chặn thật phải nằm ở đây (bài học v9.88).

   TRẦN = "sổ cắt của bàn đó", tính Y HỆT màn hình (slCatCuaDong/slCatCuaMau trong module.qlsx.js):
     · lệnh KHÔNG tách dải      → trần của màu          = SL cắt của màu (catMauList.SoLuong)
     · tách DẢI size ('DAI')    → trần của từng dải     = TongSoLop × dải.HeSo
     · tách MẪU   ('MAU')       → hai mẫu ăn CHUNG một bàn ⇒ trần GỘP THEO MÀU = max các dải,
                                  và "đã ghi" cũng phải gộp theo màu (v9.23 — so từng mẫu với trần
                                  chung là ghi 108 + 108 cho một bàn 108 mà vẫn lọt).
   ⚠️ ĐÂY LÀ BẢN SAO của ba hàm trên ở module.qlsx.js — sửa một bên PHẢI sửa cả hai. Bộ kiểm
   `kiem_tran_sau_cat.js` chạy THẬT hàm này; `kiem_tach_mau_cung_dai.js` khoá bản màn hình.

   "ĐÃ GHI" so với cái gì (đây chính là chỗ đẻ ra lỗi "−5964" nếu gom sai):
     · công đoạn CỘNG DỒN (KN/QC/DG — CHE_DO_CONG_DON) : đã ghi + lần này
     · công đoạn KHÔNG cộng dồn (May, Là…)            : bản ghi mới THAY luỹ kế cũ ⇒ chỉ lần này
     · SỬA một đợt (PUT)                               : đã ghi của các đợt KHÁC + số mới của đợt này
   Không bao giờ cộng SL của NHIỀU CÔNG ĐOẠN với nhau — trần là của TỪNG công đoạn.

   KHÔNG chặn khi: công đoạn Cắt hoặc trước Cắt · lệnh CHƯA ghi sổ cắt nào (tổng cắt = 0 ⇒ không có
   mốc nào để so, giữ đúng tiền lệ v7.57) · lần ghi này không gửi số lượng theo màu.
   ================================================================================================ */
/* Phần ĐỌC CSDL của luật trên; phần TÍNH nằm ở utils/tranSauCat.js (bộ kiểm chạy thật bộ tính đó).
   Trả về [] khi hợp lệ, hoặc mảng { ten, tran, daGhi, them } các dòng VƯỢT.
   `opts.boQuaTienDoId` = đang SỬA đợt đó (trừ phần của chính nó ra khỏi "đã ghi"). */
async function kiemTranSauCat(pool, donHangId, stage, chiTietMau, opts) {
  const ds = (chiTietMau || []).filter(m => m && m.mauSacId != null && Number(m.soLuong) > 0);
  if (!ds.length) return [];
  const catStageId = await getCatStageId(pool);
  if (!catStageId || Number(stage.StageID) === Number(catStageId)) return [];
  /* Chỉ áp cho công đoạn ĐỨNG SAU Cắt theo ThuTu — công đoạn trước Cắt (Kỹ thuật, Giao gia công…)
     không có gì để so với sổ cắt. */
  const thuTu = (await pool.request().input('a', sql.Int, stage.StageID).input('b', sql.Int, catStageId)
    .query('SELECT StageID, ThuTu FROM CongDoanSanXuat WHERE StageID IN (@a, @b)')).recordset;
  const tCur = (thuTu.find(x => Number(x.StageID) === Number(stage.StageID)) || {}).ThuTu;
  const tCat = (thuTu.find(x => Number(x.StageID) === Number(catStageId)) || {}).ThuTu;
  if (!(Number(tCur) > Number(tCat))) return [];

  /* 🔴 v10.85: lệnh KHÔNG cắt ở nhà thì không có sổ cắt ⇒ KHÔNG CÓ TRẦN để so. Phải chặn ở đây,
     TRƯỚC khi gọi getCatMauList — vì màn hình của lệnh đó đang dùng danh sách màu khai tay, mà màu
     khai tay có SoLuong = 0; để chạy tiếp là trần = 0 ⇒ chặn sạch mọi dòng, không nhập được gì. */
  if (!(await lenhCatONha(pool, donHangId))) return [];
  const catMauList = await getCatMauList(pool, donHangId, catStageId);
  if (!catMauList.length) return [];                       // chưa ghi sổ cắt ⇒ không có mốc
  const daiList = await getDaiSizeList(pool, donHangId);

  /* "ĐÃ GHI" của CHÍNH công đoạn này — ba trường hợp, xem khối ghi chú v10.08 ở trên. */
  let daGhi = {};
  if (opts && opts.boQuaTienDoId) {
    const idsTinh = (await effectiveTienDoIds(pool, donHangId, stage.StageID)).map(Number);
    /* Đợt đang sửa KHÔNG nằm trong số đang được tính ⇒ sửa nó không làm đổi tổng nào của lệnh,
       không có gì để chặn (và chặn thì là chặn oan). */
    if (!idsTinh.includes(Number(opts.boQuaTienDoId))) return [];
    daGhi = await getStageQtyByColorDai(pool, donHangId, stage.StageID);
    const cuaDot = (await pool.request().input('id', sql.Int, opts.boQuaTienDoId).query(
      `SELECT MauSacID, DaiSizeID, SUM(SoLuongLuyKe) AS SL FROM TienDoChiTietMau
       WHERE TienDoID = @id GROUP BY MauSacID, DaiSizeID`)).recordset;
    cuaDot.forEach(r => {
      const k = tranSauCat.khoaDong(r.MauSacID, r.DaiSizeID, false);
      daGhi[k] = (Number(daGhi[k]) || 0) - (Number(r.SL) || 0);
    });
  } else if (await coCheDoCongDon(pool, stage.StageID)) {
    daGhi = await getStageQtyByColorDai(pool, donHangId, stage.StageID);
  }
  return tranSauCat.timDongVuotTran(catMauList, daiList, daGhi, ds);
}
const cauVuotTranSauCat = (stage, vuot) => tranSauCat.cauVuotTran(stage.TenCongDoan, vuot);

// v5.2: danh sach cong doan may DA GAN cho don hang nay (chon o cong doan "Ky thuat"), kem don gia/he
// so RIENG cua don hang (bang DonHangCongDoanMay) - dung loc dropdown "Cong doan may" o khoi giao viec
// noi bo cong doan May (chi hien cac cong doan da duoc gan cho don hang, khong hien full danh muc).
async function getCongDoanMayDonHang(pool, donHangId) {
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT dhg.CongDoanMayID, cd.TenCongDoan, cd.MaCongDoan, dhg.DonGia, dhg.HeSo
    FROM DonHangCongDoanMay dhg
    JOIN CongDoanMay cd ON cd.CongDoanMayID = dhg.CongDoanMayID
    WHERE dhg.DonHangID = @id ORDER BY cd.TenCongDoan`);
  return result.recordset;
}

/* v5.87 — GHI 1 DÒNG CÂY VẢI CỦA CÔNG ĐOẠN CẮT (dùng chung cho cả 2 nhánh: đơn 1 sơ đồ và đơn nhiều
   sơ đồ — trước đây 2 chỗ copy y hệt nhau, sửa 1 chỗ quên chỗ kia).
   Kèm ẢNH CHỤP CÂY VẢI (AnhCay, migration_v660): chỉ lưu ĐƯỜNG DẪN /uploads/... như mọi ảnh khác.
   Dò cột nên chưa chạy migration thì phần còn lại vẫn ghi bình thường, chỉ mất ảnh. */
const __cotQLSX = new Map();
async function coCotQLSX(pool, bang, cot) {
  const key = bang + '.' + cot;
  if (__cotQLSX.has(key)) return __cotQLSX.get(key);
  const r = (await pool.request().query(`SELECT COL_LENGTH('${bang}','${cot}') AS c`)).recordset[0] || {};
  __cotQLSX.set(key, r.c != null);
  return r.c != null;
}
/* v8.95: dò BẢNG (ChiPhiChungMacDinh, migration_v882). KHÔNG cache — chạy migration mà quên restart
   thì cache `false` giữ mãi, bảng chung khai rồi mà giá thành không thấy (bài học v8.91/v8.94). */
async function coBangQLSX(pool, bang) {
  try {
    const r = (await pool.request().query(`SELECT OBJECT_ID('${bang}', 'U') AS c`)).recordset[0] || {};
    return r.c != null;
  } catch (e) { return false; }
}
/* v6.01: GIẬT CẤP — số CÁI cắt giật cấp của từng cây. KHÔNG cộng vào số lớp, chỉ cộng vào TỔNG SL cái
   của bàn cắt (xem soCaiGiatCapCua() + 3 chỗ tính TienDoChiTietMau bên dưới). Cột SoLuongCai tính sẵn
   (= lớp × hệ số) GIỮ NGUYÊN — phần giật cấp được cộng ở tầng code, không sửa cột tính sẵn. */
function soCaiGiatCapCua(c) {
  const n = Number(c && c.soCaiGiatCap);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}
/* v6.08 — HỆ SỐ QUY ĐỔI SỬA ĐƯỢC TỪNG CÂY ở công đoạn Cắt.
   v5.13 đã bỏ ô nhập hệ số từng dòng và ép dùng DonHangSanXuat.HeSoQuyDoi; nay mở lại theo yêu cầu.
   Bảng TienDoCatChiTietCay vốn đã có cột HeSoQuyDoi riêng cho từng cây (và SoLuongCai là cột tính sẵn
   = SoLuongLop * HeSoQuyDoi) nên KHÔNG phải đổi CSDL — chỉ cần thôi ghi đè bằng hệ số của đơn.
   Client gửi số > 0 thì dùng; bỏ trống / ≤ 0 / không phải số -> vẫn lấy hệ số của ĐƠN (máy chủ là chốt
   chặn cuối, không bao giờ để hệ số = 0 làm SL cái thành 0). */
function heSoCuaDong(c, heSoDonHang) {
  const n = Number(c && c.heSoQuyDoi);
  return Number.isFinite(n) && n > 0 ? n : heSoDonHang;
}

/* ================================================================================================
   v9.42 — HỆ SỐ MẶC ĐỊNH CỦA MỘT CÂY Ở SỔ CẮT, KHI CLIENT KHÔNG GỬI SỐ
   ------------------------------------------------------------------------------------------------
   🔴 PHẢI khớp với `heSoMacDinhCay` ở frontend (module.qlsx.js, đầu openProgressForm). Từ v9.42 màn
   hình điền sẵn ô hệ số bằng TỔNG hệ số các dải; nếu máy chủ vẫn lùi về `DonHangSanXuat.HeSoQuyDoi`
   thì một dòng gửi lên với ô hệ số rỗng sẽ được GHI bằng một con số KHÁC con số người dùng vừa nhìn
   thấy trên màn hình — lệch im lặng, và lệch đúng vào SL cắt tức là vào lương cắt lẫn giá thành.
   Hai nơi cùng quyết một giá trị thì phải cùng một luật; đây là bản sao có chủ đích của luật đó.

     · tách DẢI SIZE → TỔNG hệ số các dải (một lớp cắt ra cả ri gồm mọi dải)
     · tách MẪU      → hệ số của một mẫu (các mẫu dùng CHUNG một dải size, KHÔNG cộng dồn)
     · không tách / khuyết hệ số → hệ số khai ở Ra lệnh SX, y như trước v9.42
   ================================================================================================ */
async function heSoMacDinhCayCat(pool, donHangId, order) {
  const heSoLenh = Number(order && order.HeSoQuyDoi) || 1;
  try {
    const ds = await getDaiSizeList(pool, donHangId);
    if (!ds.length) return heSoLenh;
    if (ds.some(d => !(Number(d.HeSo) > 0))) return heSoLenh;   // khuyết: không đoán
    const laMau = ds.some(d => String(d.LoaiTach || '').toUpperCase() === 'MAU');
    const v = laMau ? Number(ds[0].HeSo) : ds.reduce((s, d) => s + Number(d.HeSo), 0);
    return v > 0 ? v : heSoLenh;
  } catch (e) {
    /* Đọc dải hỏng thì lùi về hành vi trước v9.42 — không để một lỗi phụ chặn việc ghi sổ cắt. */
    console.error('[qlsx] heSoMacDinhCayCat: ' + (e && e.message));
    return heSoLenh;
  }
}
async function ghiChiTietCayCat(pool, tienDoId, c, soLuongLop, heSo) {
  const coAnh = await coCotQLSX(pool, 'TienDoCatChiTietCay', 'AnhCay');
  const coGiatCap = await coCotQLSX(pool, 'TienDoCatChiTietCay', 'SoCaiGiatCap');   // v6.01
  const rq = pool.request()
    .input('TienDoID', sql.Int, tienDoId)
    .input('CayID', sql.Int, c.cayId)
    .input('SttCay', sql.NVarChar, c.sttCay || null)
    .input('SoLuongLop', sql.Int, soLuongLop)
    .input('HeSoQuyDoi', sql.Decimal(10, 3), heSo)
    .input('SoKgMetSuDung', sql.Decimal(10, 2), c.kgMetSuDung || null);
  if (coAnh) rq.input('AnhCay', sql.NVarChar, c.anhCay || null);
  if (coGiatCap) rq.input('SoCaiGiatCap', sql.Int, soCaiGiatCapCua(c) || null);
  await rq.query(`INSERT INTO TienDoCatChiTietCay (TienDoID, CayID, SttCay, SoLuongLop, HeSoQuyDoi, SoKgMetSuDung${coAnh ? ', AnhCay' : ''}${coGiatCap ? ', SoCaiGiatCap' : ''})
                  VALUES (@TienDoID, @CayID, @SttCay, @SoLuongLop, @HeSoQuyDoi, @SoKgMetSuDung${coAnh ? ', @AnhCay' : ''}${coGiatCap ? ', @SoCaiGiatCap' : ''})`);
}

/* ================================================================================================
   v7.87 — PHIEU NHAP KHO CUA MOT LENH SX (2 cot: so phieu + ngay nhap gan nhat).

   Nguyen: "Danh sach lenh san xuat them cot phieu nhap kho ... Khi in phieu cua lenh san xuat do co
   phieu nhap kho va ngay nhap kho."

   MOT BAN CONG THUC DUY NHAT cho ca danh sach lenh (GET /orders) lan cho moi ban in (getOrderByMaDH).
   Viet hai lan la som muon hai cho lech nhau — vd mot ben quen loai phieu 'Đã hủy'.

   ⚠️ Subquery nam o COT SELECT, TUYET DOI khong long trong SUM/COUNT/AVG (SQL Server Msg 130 ->
   man hinh trang; da lam vo production o v7.62).
   Mot lenh nhap kho nhieu dot -> nhieu phieu, nen gop chuoi "NK0001, NK0007"; ngay lay lan GAN NHAT.
   ================================================================================================ */
const COT_PHIEU_NHAP_KHO = (bd) => `
           STUFF((SELECT N', ' + pk.SoPhieu FROM PhieuNhapKhoHang pk
                   WHERE pk.DonHangID = ${bd}.DonHangID AND pk.TrangThai <> N'Đã hủy'
                   ORDER BY pk.NgayNhap, pk.PhieuNKID FOR XML PATH('')), 1, 2, '') AS SoPhieuNhapKho,
           (SELECT MAX(pk2.NgayNhap) FROM PhieuNhapKhoHang pk2
             WHERE pk2.DonHangID = ${bd}.DonHangID AND pk2.TrangThai <> N'Đã hủy') AS NgayNhapKho`;

async function getOrderByMaDH(pool, maDH) {
  // v5.6: bo sung join lay TenNhaIn (thieu tu truoc - chi co TenNhaGiaCong) - dung cho phieu bao cao
  // (in phieu: hien ten nha gia cong/nha in trong bang lich su, yeu cau v5.6).
  // v5.8: bo sung LaNoiBoNhaGiaCong (tu NhaGiaCong.LaNoiBo, xem migration_v58.sql) - dung o tinhNextStage()
  // ben tren VA o frontend (module.qlsx.js isNhaLam()/showGiaoViec o cong doan May) thay cho so sanh
  // chuoi TenNhaGiaCong === 'Nhà Làm'.
  // v5.9: bo sung c.MaCongDoan (thay dung o frontend statusWithStage() de quyet dinh hien ten nha gia
  // cong canh trang thai khi don dang o dung cong doan "May", thay so sanh truoc day theo TenCongDoan).
  // v5.21 (muc 1/2): bo sung join DanhMucDonViQuyDoi (qua DonHangSanXuat.DonViQuyDoiID, xem
  // migration_v521.sql) - lay TenDonViQuyDoi/PhepTinhQuyDoi de frontend dinh dang dong "Tong cong" cua
  // Cau truc vai dung theo dong danh muc da chon (fmtQuyDoi() trong common.js), thay vi hardcode 'Ri'/Chia.
  /* v9.67: tên nhân viên may mẫu (cột NhanVienMayMauID, migration_v895) — dò cột để bản chưa migration vẫn chạy. */
  const coMayMau = await sanLuongLenh.coCotMayMau(pool);
  /* v10.69: SỐ LƯỢNG may mẫu đọc NGƯỢC từ chính dòng sản lượng (SanLuongTheoLenh.SoLuong, Nguon='MayMau')
     — không có cột thứ hai trên lệnh để khỏi hai nơi giữ một con số (CLAUDE.md §0.2). Chưa có bảng/cột
     (chưa chạy migration_v895) ⇒ trả NULL, form tự hiểu là 1. */
  const coBangSL = coMayMau && await sanLuongLenh.coBang(pool);
  const coCTV = await coCotQLSX(pool, 'DonHangSanXuat', 'CongTacVienID');   // v9.70
  const result = await pool.request().input('MaDH', sql.NVarChar, maDH).query(`
    SELECT d.*,
           ISNULL(NULLIF(LTRIM(RTRIM(d.TenKhachHangTuDo)), ''), kh.TenKhachHang) AS TenKhachHang,   -- v6.43
           c.TenCongDoan, c.MaCongDoan, ncc1.TenNha AS TenNhaGiaCong, ncc1.LaNoiBo AS LaNoiBoNhaGiaCong, ncc2.TenNha AS TenNhaIn,
           dvqd.DonViQuyDoi AS TenDonViQuyDoi, dvqd.PhepTinh AS PhepTinhQuyDoi,
           ${coBangSL
             ? "(SELECT TOP 1 slmm.SoLuong FROM SanLuongTheoLenh slmm WHERE slmm.DonHangID = d.DonHangID AND slmm.Nguon = N'MayMau') AS MayMauSoLuong,"
             : 'CAST(NULL AS DECIMAL(14,2)) AS MayMauSoLuong,'}
           ${coMayMau ? 'nvmm.HoTen AS TenNhanVienMayMau,' : 'CAST(NULL AS NVARCHAR(100)) AS TenNhanVienMayMau,'}
           ${coCTV ? 'ctv.TenCTV AS TenCongTacVien,' : 'CAST(NULL AS NVARCHAR(150)) AS TenCongTacVien,'}
           ${/* v7.87: đặt ở chỗ đọc lệnh DÙNG CHUNG nên MỌI bản in của lệnh đều có sẵn 2 cột này,
                không phải nhớ thêm vào từng bản in một. */''}
           ${COT_PHIEU_NHAP_KHO('d')}
    FROM DonHangSanXuat d
    LEFT JOIN KhachHang kh ON kh.KhachHangID = d.KhachHangID
    LEFT JOIN CongDoanSanXuat c ON c.StageID = d.CongDoanHienTaiID
    LEFT JOIN NhaGiaCong ncc1 ON ncc1.NhaGiaCongID = d.NhaGiaCongID
    LEFT JOIN NhaGiaCong ncc2 ON ncc2.NhaGiaCongID = d.NhaInID
    LEFT JOIN DanhMucDonViQuyDoi dvqd ON dvqd.ID = d.DonViQuyDoiID
    ${coMayMau ? 'LEFT JOIN NhanVien nvmm ON nvmm.NhanVienID = d.NhanVienMayMauID' : ''}
    ${coCTV ? 'LEFT JOIN CongTacVien ctv ON ctv.CongTacVienID = d.CongTacVienID' : ''}
    WHERE d.MaDH = @MaDH`);
  return result.recordset[0] || null;
}

// Lay SL luy ke thuc te cua 1 don hang tai 1 cong doan cu the (vd Cat, Kho nhap), dung cho bao cao nang suat.
// Lay ban ghi tien do MOI NHAT tai dung cong doan do, roi cong don SoLuongLuyKe qua tat ca mau trong ban ghi ay
// (vi moi lan "Ghi tien do" nguoi dung nhap lai SL luy ke cho tung mau cung luc, xem POST /orders/:maDH/tiendo).
// Luu y: doi chieu theo TEN cong doan ('Cắt', 'Kho nhập') - neu doi ten 2 cong doan nay trong Danh muc,
// bao cao se khong tinh duoc va tra ve 0, xem HUONG_DAN_CAI_DAT.md phan "Bao cao theo don hang".
// v5.21 (yeu cau "Tổng SL cắt... đang cộng sai. Đang chỉ lấy tổng của 1 bàn"): don hang co >= 2 so do
// (nop qua catGroups, xem POST /orders/:maDH/tiendo + migration_v516.sql) tao NHIEU ban ghi TienDoSanXuat
// CUNG mot lan "Gửi" - ban ghi MOI NHAT chi la 1 TRONG SO N ban ghi do (moi ban ghi = 1 "bàn cắt"/so do),
// khong phai toan bo. Truoc day ham nay CHI cong SoLuongLuyKe cua rieng ban ghi moi nhat (dung cho don
// 0/1 so do, SAI cho don >= 2 so do) - nay dong nhat CACH LAY voi getStageCayCount() (da dung dung tu
// v5.16): tim NhomTienDoID cua ban ghi moi nhat, coi ca nhom (TienDoID = batchTag HOAC NhomTienDoID =
// batchTag) la 1 lan ghi nhan DUY NHAT can cong don, thay vi chi rieng 1 ban ghi.
async function getStageActualQty(pool, donHangId, stageId) {
  const ids = await effectiveTienDoIds(pool, donHangId, stageId);
  if (!ids.length) return 0;
  const sumResult = await pool.request()
    .query(`SELECT ISNULL(SUM(ct.SoLuongLuyKe),0) AS Tong FROM TienDoChiTietMau ct
            WHERE ct.TienDoID IN (${ids.join(',')})`);
  return Number(sumResult.recordset[0].Tong) || 0;
}

// v4.0: giong getStageActualQty nhung tra ve theo TUNG mau (map MauSacID -> SoLuongLuyKe) thay vi cong
// don tat ca mau lai - dung cho form "Kho nhập" (hien thi "SL tong tu Cat" theo dung mau).
// ⚠️ v8.71 DINH CHINH: cau "va de tinh DELTA khi cap nhat The kho hang hoa" o ban cu DA SAI TU v6.91 -
// khoi cong DELTA vao TheKhoChiTietMau.NhapCai DA GO BO HAN (xem ghi chu v6.91 o POST /tiendo).
// Ham nay CHI phuc vu HIEN THI. Dung tin comment cu de ket luan ton kho bi anh huong.
// v5.21: cung sua bug gop nhom NhomTienDoID nhu getStageActualQty() o tren (cung ly do) - neu khong sua
// dong thoi, don >= 2 so do se hien SAI ca o "SL tong tu Cat theo mau" (form Kho nhap) LAN DELTA cong vao
// The kho hang hoa (chi tinh theo 1 bàn thay vi tat ca).
/* ================================================================================================
   v8.71 — MOT BAN DUY NHAT: "CAY VAI NAO DUOC TINH VAO SAN LUONG?"

   Nguyen chot 2026-10-07: "khong co ca nao vai phoi duoc tinh thanh san pham".

   🔴 VI SAO PHAI HOI THEO *CAY*, TUYET DOI KHONG HOI THEO *MAU*:
   Lenh DH2608064 dung HAI loai vai khac nhau MA CUNG MauSacID:
       2DA-NAU34    (vai than, Kieu 'Chính')   MauSacID = 7456
       BO2DA-NAU34  (vai BO,   Kieu 'Phối')    MauSacID = 7456   <-- cung so!
   MauSacID KHONG dinh danh duoc loai vai. Moi phep loc theo MauSacID deu tron hai cai lam mot:
     - giu MauSacID 7456  -> cong ca vai bo  => 420 thay vi 210 (dung loi dang sua)
     - bo  MauSacID 7456  -> mat luon 210 cai hang that
   Chi co `PhieuXuatVaiChiTiet.KieuVai` (khai o MUC CAY) phan biet duoc.

   ⚠️ Day cung la ly do ban va v6.60.1 cua getCatMauList() KHONG du: no loc o muc MAU
   ("giu mau nao co it nhat mot cay Chinh") nen voi lenh co vai phoi CUNG MAU than thi van sai.

   BA LUAT DA CHOT (Nguyen duyet 2026-10-07):
     L1. Cay co IT NHAT MOT dong xuat khai 'Chính' cho don nay  -> TINH.
         (Cay xuat nhieu lan, lan dau 'Chính' lan sau 'Phối' -> van tinh. Bao thu ve phia khong
          lam mat hang that.)
     L2. Cay KHONG co dong xuat nao cho don nay (cap vai tay)   -> VAN TINH, nhung dem vao
         `soCayChuaRo` de man hinh canh bao. Bo di thi don cap vai tay ra SL = 0.
     L3. Don KHONG co bat ky dong xuat nao khai KieuVai (du lieu cu truoc khi co cot nay)
         -> GIU NGUYEN MOI CAY. Cung luoi an toan voi getCatMauList.
   ================================================================================================ */
/* v8.93: ca hai ham nay CHUYEN SANG utils/cayThanhPham.js — mot luat, nam o mot cho, dung chung
   cho qlsx.js / khohang.js / bangke.js. Giu ten cu o day de cac cho goi khong phai doi.
   ⚠️ dieuKienCayChinh() nay da GOM THEM luat SO DO (DonHangChiTietSoDo.Kieu, migration_v880):
   so do khai 'Phoi' thi KHONG dong nao cua no vao thanh pham, du cay co dong phieu xuat 'Chinh'.
   Vi sao: DH2608073 — cung mot cay xuat hai lan (Chinh cho than, Phoi cho bo), luat theo CAY khong
   phan biet duoc hai lan cat. Xem ghi chu dai o dau utils/cayThanhPham.js. */
const cayThanhPham = require('../utils/cayThanhPham');
const donCoKhaiKieuVai = cayThanhPham.donCoKhaiKieuVai;
async function dieuKienCayChinhAsync(pool, aliasCay, donHangId, coKhaiKieu) {
  return cayThanhPham.dieuKienCayThanhPham(aliasCay, Number(donHangId), coKhaiKieu, await cayThanhPham.coKieuSoDo(pool));
}

/* ================================================================================================
   v8.71 — SL CAT THEO MAU, TINH THANG TU CAY VAI (khong doc TienDoChiTietMau nua).

   ⚠️ CHI DUNG CHO CONG DOAN CAT. Cac cong doan sau (May/QC/Dong goi/Kho nhap) nguoi dung GO TAY
   so luong theo mau, khong di qua cay nao — du lieu cua chung khong chua vai phoi, nen van doc
   TienDoChiTietMau nhu cu. Dung ham nay cho cong doan khac la ra 0.

   Cong thuc so cai PHAI khop y het luc GHI (xem vong lap qua grp.chiTietCay o POST /tiendo):
        soCai = SoLuongLop * HeSoQuyDoi + SoCaiGiatCap
   Lech mot thanh phan la "SL tu Cat" khac voi so da ghi, khong ai doi chieu noi.
   ================================================================================================ */
async function slCatTheoMauTuCay(pool, donHangId, ids) {
  if (!ids.length) return { map: {}, soCayChuaRo: 0 };
  const coKhaiKieu = await donCoKhaiKieuVai(pool, donHangId);
  const coGiatCap = await coCotQLSX(pool, 'TienDoCatChiTietCay', 'SoCaiGiatCap');   // v6.01
  const bieuThucCai = `cc.SoLuongLop * cc.HeSoQuyDoi${coGiatCap ? ' + ISNULL(cc.SoCaiGiatCap, 0)' : ''}`;
  const dkCay = await dieuKienCayChinhAsync(pool, 'cc', donHangId, coKhaiKieu);   // v8.93: + luat so do
  const r = await pool.request().query(`
    SELECT dv.MauSacID, SUM(${bieuThucCai}) AS SoCai
    FROM TienDoCatChiTietCay cc
    JOIN VaiCay vc ON vc.CayID = cc.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    WHERE cc.TienDoID IN (${ids.join(',')})
      ${dkCay}
    GROUP BY dv.MauSacID`);
  const map = {};
  r.recordset.forEach(x => { map[x.MauSacID] = Math.round(Number(x.SoCai) || 0); });

  /* L2 — dem cay chua ro de man hinh canh bao. Khong co canh bao thi con so cao hon su that ma
     khong ai biet: dung kieu sai AM THAM ma ca module nay da dinh nhieu lan. */
  let soCayChuaRo = 0;
  if (coKhaiKieu) {
    soCayChuaRo = Number((await pool.request().query(`
      SELECT COUNT(*) AS c FROM TienDoCatChiTietCay cc
      WHERE cc.TienDoID IN (${ids.join(',')})
        AND NOT EXISTS (SELECT 1 FROM PhieuXuatVaiChiTiet px
                        JOIN PhieuXuatVai p ON p.PhieuXuatID = px.PhieuXuatID
                        WHERE px.CayID = cc.CayID AND p.DonHangID = ${Number(donHangId)})`))
      .recordset[0].c) || 0;
  }
  return { map, soCayChuaRo };
}

async function getStageActualQtyByColor(pool, donHangId, stageId) {
  const ids = await effectiveTienDoIds(pool, donHangId, stageId);
  if (!ids.length) return {};
  /* v8.71: CONG DOAN CAT tinh thang tu CAY (loai vai phoi dung muc cay). Cong doan khac giu nguyen
     duong cu — du lieu cua chung go tay theo mau, khong co cay phoi de lan vao. */
  const catId = await getCatStageId(pool);
  if (catId && Number(stageId) === Number(catId)) {
    return (await slCatTheoMauTuCay(pool, donHangId, ids)).map;
  }
  const result = await pool.request().input('id', sql.Int, donHangId)
    .query(`SELECT ct.MauSacID, SUM(ct.SoLuongLuyKe) AS SoLuongLuyKe FROM TienDoChiTietMau ct
            WHERE ct.TienDoID IN (${ids.join(',')})
              -- v5.36: chỉ màu CHÍNH (bỏ màu Phối) - v6.12: đổi IN(Chính) -> NOT IN(Phối), xem getCatMauList.
              AND ct.MauSacID NOT IN (SELECT MauSacID FROM DonHangChiTietVai
                                      WHERE DonHangID=@id AND Kieu = N'Phối' AND MauSacID IS NOT NULL)
            GROUP BY ct.MauSacID`);
  const map = {};
  result.recordset.forEach(r => { map[r.MauSacID] = Number(r.SoLuongLuyKe) || 0; });
  return map;
}

/* ================================================================================================
   v8.59 — GIONG getStageActualQtyByColor() NHUNG TACH THEM THEO DAI SIZE.
   Khoa cua map la chuoi `MauSacID|DaiSizeID`, voi DaiSizeID rong khi dong do khong gan dai:
       "7|3"  = mau 7, dai 3        "7|"  = mau 7, khong gan dai (lenh khong tach / du lieu cu)
   CO Y de ham cu NGUYEN VEN: moi cho dang cong tong theo mau (bao cao nang suat, gia thanh, luong)
   van goi ham cu va van dung — tach dai chi lam nhieu DONG hon, tong khong doi.
   Ham nay CHI phuc vu man hinh nhap lieu, de hien "da nhap luy ke" cua DUNG o dang go.
   ================================================================================================ */
async function getStageQtyByColorDai(pool, donHangId, stageId) {
  const ids = await effectiveTienDoIds(pool, donHangId, stageId);
  if (!ids.length) return {};
  const result = await pool.request().input('id', sql.Int, donHangId)
    .query(`SELECT ct.MauSacID, ct.DaiSizeID, SUM(ct.SoLuongLuyKe) AS SoLuongLuyKe
            FROM TienDoChiTietMau ct
            WHERE ct.TienDoID IN (${ids.join(',')})
              -- cung quy uoc loc mau Phoi nhu getStageActualQtyByColor
              AND ct.MauSacID NOT IN (SELECT MauSacID FROM DonHangChiTietVai
                                      WHERE DonHangID=@id AND Kieu = N'Phối' AND MauSacID IS NOT NULL)
            GROUP BY ct.MauSacID, ct.DaiSizeID`);
  const map = {};
  result.recordset.forEach(r => {
    map[`${r.MauSacID}|${r.DaiSizeID == null ? '' : r.DaiSizeID}`] = Number(r.SoLuongLuyKe) || 0;
  });
  return map;
}

/* ================================================================================================
   v8.48 — SL DA GHI NHAN O CONG DOAN KHO NHAP, TACH RA RI CHAN + CAI LE, CHO CA DANH SACH LENH SX.
   Dung o GET /orders: lenh dang dung o Kho nhap ma CHUA DU so luong thi hien ngay tren danh sach
   "Đã nhập 40 Ri 5 Cái", khong phai mo tung lenh ra dem.

   v8.52 — VIET LAI CACH QUY DOI. Nguyen xac nhan 2026-09-26: **SO RI CHINH LA SO LOP** o cong doan
   Cat, va he so quy doi Ri -> Cai la **DonHangSanXuat.HeSoQuyDoi** (so san pham tren mot so do).
       so ri = so lop  ·  1 ri = HeSoQuyDoi cai  ·  cai = ri × HeSoQuyDoi
   Ban v8.48 lam NGUOC: lay TongSoLop lam he so roi CHIA. Da bo han khoi CTE 'lop'/'catTd' — khong
   con can den so lop o ham nay nua.

   ⚠️ BA DIEU PHAI GIU DUNG:

   1) v8.53 — TienDoChiTietMau.SoLuongLuyKe o cong doan KN la TONG CAI (da quy doi san luc ghi:
      Ri × he so + le), KHONG phai so ri. Ban v8.52 tuong la so ri roi nhan them he so -> phong len
      dung <he so> lan. Nguyen bat duoc: "ban dang lay so luong cot tong cai x he so".
      Nen: SLKhoNhapCai = tong tho; SoRi = tong / he so (chia nguyen); SoLe = tong % he so.
      Tach nguoc duoc chinh xac vi luc ghi, phan le luon nho hon mot ri.

   2) Tap ban ghi "hieu luc" phai GIONG HET effectiveTienDoIds() cua cong doan KN: cac lan ghi
      CongDonKN = 1 cong don voi nhau, CONG THEM dung MOT lan ghi cu (CongDonKN NULL) moi nhat lam
      diem bat dau (v7.56). Viet lai kieu khac la danh sach va man hinh Ghi tien do bao hai so khac
      nhau.

   3) CONG THO SoLuongLuyKe, KHONG loc theo DonViDaChon — de khop voi getStageActualQty() va voi o
      "Đã nhập" tren form Kho nhap, vi ca hai deu cong tho.
   ================================================================================================ */
async function slKhoNhapTheoDon(pool) {
  const knStage = await getKhoNhapStageId(pool);
  const catStage = await getCatStageId(pool);
  if (!knStage) return {};
  const coCongDon = await coCotCongDonKN(pool);
  /* Chua chay migration_v692 thi khong co cot CongDonKN -> quay ve dung quy tac cu cua
     effectiveTienDoIds(): lay ban ghi moi nhat VA ca nhom cung NhomTienDoID voi no. */
  /* 🔴 v10.86a: câu CTE này đã TÁCH sang `utils/khoNhapHieuLuc.js` — không còn bản chép tay ở đây.
     Lý do: v10.86a cần nơi THỨ BA đọc đúng luật "đợt nhập kho nào được tính" (tiền gia công của lệnh
     giao gia công trọn gói tính theo SL nhập kho), mà nơi thứ ba đó là TIỀN. Chuỗi trả về giữ y
     nguyên từng ký tự so với bản cũ nên con số ở đây KHÔNG đổi. */
  const cteKN = khoNhapHieuLuc.cteHieuLuc(coCongDon);
  /* v8.92: he so tach Ri phai la he so DA DUNG O CAT (TienDoCatChiTietCay.HeSoQuyDoi), cung luat
     voi getCatMauList() va form Ghi tien do — xem ghi chu dai o do. Chi lui ve DonHangSanXuat.HeSoQuyDoi
     khi Cat chua ghi he so nao, hoac cac cay cua lenh mang he so KHAC NHAU (khong co co ri duy nhat).
     Dung lech voi form: danh sach bao "43 Ri" ma mo lenh ra form bao "4 Ri" la khong ai doi chieu noi.
     Lay MOI ban ghi Cat cua lenh (khong loc effectiveTienDoIds): he so la thuoc tinh cua cay, ghi
     lai so cat cung khong doi he so; loc them chi lam cau CTE kho doc hon.

     🔴 PHAI LOC CAY CHINH y het dieuKienCayChinh() ma getCatMauList() dung — ban nhap dau khong loc,
     ra sao bay gio: cay PHOI thuong de he so mac dinh 1 trong khi cay chinh go 11 => HMin ≠ HMax =>
     lui ve lenh (= 1) => danh sach bao "55 Ri" ma mo form ra bao "5 Ri". Viet lai dang tuong quan
     theo t.DonHangID vi dieuKienCayChinh() nhan MOT donHangId cu the, con day la cau cho MOI lenh:
        L1  cay co dong xuat khai 'Chính' cho lenh nay
        L2  cay KHONG co dong xuat nao cho lenh nay (cap vai tay) -> van tinh
        L3  lenh chua khai KieuVai o bat ky dong xuat nao -> khong loc gi (giong coKhaiKieu = false)
     Gioi han con lai, CO Y: danh sach chi hien MOT con so cho ca lenh, nen lay he so chung cua moi
     mau chinh; lenh ma hai mau chinh dung hai he so khac nhau thi lui ve lenh — form (tinh theo
     tung mau) van dung, chi danh sach la "xap xi" va cung chi la dong chu nho duoi Trang thai. */
  // v8.93: luat L1/L2/L3 + so do chuyen ve utils/cayThanhPham.js (ban "moi lenh", tuong quan theo t.DonHangID).
  const dkHeCat = cayThanhPham.dieuKienCayThanhPhamMoiLenh('cc', 't', await cayThanhPham.coKieuSoDo(pool));
  const cteHeCat = catStage
    ? `heCat AS (
         SELECT t.DonHangID,
                MIN(cc.HeSoQuyDoi) AS HMin, MAX(cc.HeSoQuyDoi) AS HMax
         FROM TienDoSanXuat t
         JOIN TienDoCatChiTietCay cc ON cc.TienDoID = t.TienDoID
         WHERE t.StageID = @cat AND ISNULL(cc.HeSoQuyDoi, 0) > 0
           ${dkHeCat}
         GROUP BY t.DonHangID
       ),`
    : `heCat AS (SELECT CAST(NULL AS INT) AS DonHangID, CAST(NULL AS DECIMAL(10,3)) AS HMin, CAST(NULL AS DECIMAL(10,3)) AS HMax WHERE 1 = 0),`;
  const rows = (await pool.request().input('kn', sql.Int, knStage).input('cat', sql.Int, catStage || 0).query(`
    WITH ${cteKN},
    ${cteHeCat}
    tongCai AS (
      SELECT knTd.DonHangID,
             SUM(ct.SoLuongLuyKe) AS SLCai,
             ${/* 🔴 v9.85: tách Ri dùng ĐÚNG số mà form Đóng gói / Kho nhập dùng = DonHangSanXuat.HeSoQuyDoi
                   (số CÁI TRONG 1 RI). Bỏ hẳn ưu tiên "hệ số ở Cắt" của v8.92: hệ số cắt là số CÁI MỘT LỚP,
                   đại lượng khác — lấy nó chia Ri thì danh sách báo "250 Ri" trong khi form báo "50 Ri".
                   CTE heCat giữ lại (còn dùng cho cột khác), chỉ thôi dùng ở đây. */''}
             MAX(CASE WHEN ISNULL(d.HeSoQuyDoi, 0) > 0 THEN d.HeSoQuyDoi ELSE 1 END) AS HeSo
      FROM knTd
      JOIN TienDoChiTietMau ct ON ct.TienDoID = knTd.TienDoID
      JOIN DonHangSanXuat d    ON d.DonHangID = knTd.DonHangID
      LEFT JOIN heCat hc       ON hc.DonHangID = knTd.DonHangID
      GROUP BY knTd.DonHangID
    )
    SELECT DonHangID,
           SLCai                              AS SLKhoNhapCai,
           FLOOR(SLCai / HeSo)                AS SoRi,   -- HeSo la DECIMAL(10,3): phai FLOOR, khong co chia nguyen ngam
           SLCai - FLOOR(SLCai / HeSo) * HeSo AS SoLe
    FROM tongCai`)).recordset;
  const map = {};
  rows.forEach(r => {
    map[r.DonHangID] = {
      SLKhoNhapCai: Number(r.SLKhoNhapCai) || 0,
      SoRi: Number(r.SoRi) || 0,
      SoLe: Number(r.SoLe) || 0
    };
  });
  return map;
}

// Lich su cap vai cho 1 don hang (PhieuXuatVai co DonHangID gan voi don nay) - dung chung cho:
//  - GET /orders/:maDH/vaicap (xem rieng lich su)
//  - GET /orders/:maDH/print (hien thi khoi "Xuat vai" trong phieu bao cao, v4.0)
async function getVaiCapHistory(pool, donHangId) {
  const result = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT px.PhieuXuatID, px.NgayXuat, px.GhiChu, vc.MaCay, dv.MaVai, lv.TenLoaiVai, ms.TenMau, ct.KGXuat
    FROM PhieuXuatVai px
    JOIN PhieuXuatVaiChiTiet ct ON ct.PhieuXuatID = px.PhieuXuatID
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    WHERE px.DonHangID = @id
    ORDER BY px.NgayXuat DESC`);
  const tongKG = result.recordset.reduce((s, r) => s + (Number(r.KGXuat) || 0), 0);
  return { chiTiet: result.recordset, tongKG: Math.round(tongKG * 100) / 100 };
}

/* Ma don hang SX: DH + yy + mm + so thu tu.  VD DH2608015
   v6.22: SO THU TU CHAY SUOT CA NAM, KHONG reset dau moi thang (yeu cau nguoi dung).
     - Truoc: dem trong prefix 'DH'+yy+mm => sang thang lai ve 001 (DH2607014 -> DH2608001).
     - Nay:  dem trong prefix 'DH'+yy     => DH2607014 -> DH2608015.
   Van GIU nguyen dinh dang ma (co thang o giua) nen KHONG anh huong ma cu, khong can migration.
   Chi dem cac ma DUNG dinh dang DH+yy+mm+so (regex) - ma go tay kieu khac se bi bo qua thay vi
   parseInt lung tung ra so lon lam nhay so thu tu.
   Luu y: padStart(3) chi de dep so nho; qua 999 don/nam thi ra 1000, 1001... van dung thu tu. */
async function generateOrderId(pool) {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const prefixNam = 'DH' + yy;
  const result = await pool.request().input('prefix', sql.NVarChar, prefixNam + '%')
    .query('SELECT MaDH FROM DonHangSanXuat WHERE MaDH LIKE @prefix');
  const nums = result.recordset.map(r => {
    const m = /^DH(\d{2})(\d{2})(\d+)$/.exec(String(r.MaDH || '').trim());
    return m && m[1] === yy ? parseInt(m[3], 10) || 0 : 0;
  });
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return prefixNam + mm + String(next).padStart(3, '0');
}

// ============ TAO DON HANG MOI ============
// Xac nhan phan quyen (yeu cau v4.0 muc 2): route nay gate boi requirePermission('QLSX','create') - theo seed
// hien tai chi nhom Admin/Kinh doanh co CanCreate=1 tren module QLSX, cac bo phan khac (Ky thuat/Cat/May/Kho...)
// chi co CanEdit=1 (chi cap nhat tien do, khong tao duoc don hang moi). Logic nay da dung, khong can sua.
// v5.0: "Ra lenh san xuat" - tach rieng khoi "Danh sach don hang", bo sung Ma SP/Size/Thiet ke/Ky
// thuat rap/Dong hinh in/Ghi chu lenh + cau truc vai chinh LONG mau phoi ben trong (moi dong trong
// chiTietVai la 1 mau CHINH kem mang "phoi" cua rieng no) + phu kien can dung (chi dinh NPL, chua tru kho).
// v5.27.1 (yeu cau): xem truoc Ma DH tu sinh NGAY tren form Ra lenh (chua luu). Chi la XEM TRUOC -
// backend van sinh lai ma that luc POST /orders (phong khi co don khac tao xen giua). KHONG ghi DB.
router.get('/next-madh', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'ralenh'), async (req, res) => {
  try { const pool = await getPool(); res.json({ success: true, data: { maDH: await generateOrderId(pool) } }); }
  catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

router.post('/orders', requireAuth, requirePermission('QLSX', 'create'), requireChucNang('QLSX', 'ralenh'), async (req, res) => {
  try {
    const {
      tenSanPham, maSanPham, size, khachHangId, ngayDat, ngayGiao, anhSanPham,
      thietKeVien, kyThuatRap, dongHinhIn, anhHinhIn, ghiChuLenh, chiTietVai, chiTietPhuKien,
      heSoQuyDoi,
      // v8.35: ten san pham se IN LEN NHAN/TEM cua san pham - o ghi chep TU DO, co the khac
      // TenSanPham dung noi bo. Khong bat buoc. Xem migration_v835.sql.
      tenSanPhamTem,
      // v6.43: tên khách GÕ TỰ DO — chỉ khi tên đó KHÔNG có trong danh mục (frontend đã dò trước).
      // Không tạo bản ghi khách mới; tên chỉ sống trong chính lệnh SX này và các bản in của nó.
      tenKhachHangTuDo,
      // v5.21 (muc 1/2): dong "Danh mục đơn vị quy đổi" da chon (neu co, FK toi DanhMucDonViQuyDoi) -
      // xem migration_v521.sql + fmtQuyDoi() trong common.js.
      donViQuyDoiId,
      mac, phuLieu   // v5.42: Mác (tự do) + Phụ kiện (nhiều dòng, nối \n)
    } = req.body;
    if (!tenSanPham) {
      return res.status(400).json({ success: false, message: 'Thiếu tên sản phẩm.' });
    }
    // 🔴 v9.88: hệ số quy đổi BẮT BUỘC và phải KHÁC 1 — xem loiHeSoQuyDoi() ở qlsx.js dưới đây.
    const loiHS = loiHeSoQuyDoi(heSoQuyDoi);
    if (loiHS) return res.status(400).json({ success: false, message: loiHS });
    const pool = await getPool();
    const maDH = await generateOrderId(pool);
    const firstStage = await pool.request().query('SELECT TOP 1 StageID FROM CongDoanSanXuat ORDER BY ThuTu');
    const stageId = firstStage.recordset.length ? firstStage.recordset[0].StageID : null;

    // v5.13 (muc 1.1.1): bo o nhap tay "Tong so luong" - tinh THANG tu tong SL cac dong mau CHINH khai
    // bao trong Cau truc vai (chiTietVai la mang mau CHINH, phoi nam long ben trong .phoi va KHONG co SL
    // rieng - xem v5.7 ghi chu o module.qlsx.js) thay vi tin theo 1 con so nguoi dung tu go rieng, de
    // tranh 2 con so lech nhau (tong go tay khac tong thuc te cua tung mau).
    const tongSoLuongComputed = Array.isArray(chiTietVai)
      ? chiTietVai.reduce((s, c) => s + (Number(c.soLuong) || 0), 0)
      : 0;

    const result = await pool.request()
      .input('MaDH', sql.NVarChar, maDH)
      .input('TenSanPham', sql.NVarChar, tenSanPham)
      .input('TenSanPhamTem', sql.NVarChar(255), (tenSanPhamTem || '').trim() || null)   // v8.35: tên in lên nhãn/tem SP
      .input('MaSanPham', sql.NVarChar, maSanPham || null)
      .input('Size', sql.NVarChar, size || null)
      .input('KhachHangID', sql.Int, khachHangId || null)
      .input('TenKhachHangTuDo', sql.NVarChar(200), (tenKhachHangTuDo || '').trim() || null)   // v6.43
      .input('NgayDat', sql.Date, ngayDat || null)
      .input('NgayGiaoDuKien', sql.Date, ngayGiao || null)
      .input('TongSoLuong', sql.Int, tongSoLuongComputed)
      .input('CongDoanHienTaiID', sql.Int, stageId)
      .input('AnhSanPham', sql.NVarChar, anhSanPham || null)
      .input('ThietKeVien', sql.NVarChar, thietKeVien || null)
      .input('KyThuatRap', sql.NVarChar, kyThuatRap || null)
      .input('DongHinhIn', sql.NVarChar, dongHinhIn || null)
      // v6.02: NHIỀU ảnh hình in — các đường dẫn nối bằng '\n' (quy ước như PhuLieu) ⇒ phải là NVARCHAR(MAX),
      // để mặc định driver có thể cắt bớt và MẤT ảnh lặng lẽ. Cột đã nới rộng ở migration_v663.sql.
      .input('AnhHinhIn', sql.NVarChar(sql.MAX), anhHinhIn || null)
      .input('GhiChuLenh', sql.NVarChar, ghiChuLenh || null)
      // v5.13 (muc 1.1.2): "He so quy doi" (Cai/Ri) khai bao 1 LAN o day, dung CHUNG cho cong doan Cat
      // (xem POST /orders/:maDH/tiendo) thay vi nhap lai o tung cay vai moi lan Ghi tien do.
      .input('HeSoQuyDoi', sql.Decimal(10, 3), Number(heSoQuyDoi))   // v9.88: da qua loiHeSoQuyDoi() -> bo "|| 1" (chinh no giau loi chua khai)
      // v5.21 (muc 1/2): FK toi dong "Danh mục đơn vị quy đổi" da chon (chi dung de DINH DANG hien thi -
      // xem fmtQuyDoi()/getOrderByMaDH() - HeSoQuyDoi o tren VAN la con so THAT su dung cho Cat, khong doi).
      .input('DonViQuyDoiID', sql.Int, donViQuyDoiId || null)
      .input('CoInTheu', sql.Bit, req.body.coInTheu ? 1 : 0)   // v5.33
      .input('Mac', sql.NVarChar, mac || null)                  // v5.42
      .input('PhuLieu', sql.NVarChar(sql.MAX), phuLieu || null) // v5.42 (nhiều dòng phụ kiện, nối \n)
      .query(`INSERT INTO DonHangSanXuat
              (MaDH, TenSanPham, TenSanPhamTem, MaSanPham, Size, KhachHangID, TenKhachHangTuDo, NgayDat, NgayGiaoDuKien, TongSoLuong, CongDoanHienTaiID, AnhSanPham, ThietKeVien, KyThuatRap, DongHinhIn, AnhHinhIn, GhiChuLenh, HeSoQuyDoi, DonViQuyDoiID, CoInTheu, Mac, PhuLieu)
              OUTPUT INSERTED.DonHangID
              VALUES (@MaDH, @TenSanPham, @TenSanPhamTem, @MaSanPham, @Size, @KhachHangID, @TenKhachHangTuDo, @NgayDat, @NgayGiaoDuKien, @TongSoLuong, @CongDoanHienTaiID, @AnhSanPham, @ThietKeVien, @KyThuatRap, @DongHinhIn, @AnhHinhIn, @GhiChuLenh, @HeSoQuyDoi, @DonViQuyDoiID, @CoInTheu, @Mac, @PhuLieu)`);
    const donHangId = result.recordset[0].DonHangID;
    await ghiDonViTinhLenh(pool, donHangId, req.body.donViTinh);   // v10.72

    if (Array.isArray(chiTietVai)) {
      for (const ct of chiTietVai) {
        const insChinh = await pool.request()
          .input('DonHangID', sql.Int, donHangId)
          .input('LoaiVaiID', sql.Int, ct.loaiVaiId || null)
          .input('Kieu', sql.NVarChar, 'Chính')
          .input('MauSacID', sql.Int, ct.mauSacId || null)
          .input('DonViTinh', sql.NVarChar, ct.donVi || null)
          .input('SoLuong', sql.Int, Number(ct.soLuong) || 0)
          .input('AnhMau', sql.NVarChar, ct.anhMau || null)
          .input('TenLoaiVaiTuDo', sql.NVarChar, ct.tenLoaiVaiTuDo || null)
          .input('TenMauTuDo', sql.NVarChar, ct.tenMauTuDo || null)
          .input('GhiChu', sql.NVarChar, ct.ghiChu || null)
          .query(`INSERT INTO DonHangChiTietVai (DonHangID, LoaiVaiID, Kieu, MauSacID, DonViTinh, SoLuong, AnhMau, TenLoaiVaiTuDo, TenMauTuDo, GhiChu)
                  OUTPUT INSERTED.ID
                  VALUES (@DonHangID, @LoaiVaiID, @Kieu, @MauSacID, @DonViTinh, @SoLuong, @AnhMau, @TenLoaiVaiTuDo, @TenMauTuDo, @GhiChu)`);
        const chinhId = insChinh.recordset[0].ID;

        if (Array.isArray(ct.phoi)) {
          for (const p of ct.phoi) {
            await pool.request()
              .input('DonHangID', sql.Int, donHangId)
              .input('LoaiVaiID', sql.Int, p.loaiVaiId || ct.loaiVaiId || null)
              .input('Kieu', sql.NVarChar, 'Phối')
              .input('MauSacID', sql.Int, p.mauSacId || null)
              .input('DonViTinh', sql.NVarChar, p.donVi || null)
              .input('SoLuong', sql.Int, Number(p.soLuong) || 0)
              .input('MauChinhLienKetID', sql.Int, chinhId)
              .input('TenLoaiVaiTuDo', sql.NVarChar, p.tenLoaiVaiTuDo || null)
              .input('TenMauTuDo', sql.NVarChar, p.tenMauTuDo || null)
              // v6.58: BỔ SUNG GhiChu — dòng Chính có ghi lại, dòng Phối thì quên, nên mỗi lần lưu
              // lệnh là ghi chú của mọi dòng vải phối bay sạch (cả bảng bị xóa rồi chèn lại).
              .input('GhiChu', sql.NVarChar, p.ghiChu || null)
              .query(`INSERT INTO DonHangChiTietVai (DonHangID, LoaiVaiID, Kieu, MauSacID, DonViTinh, SoLuong, MauChinhLienKetID, TenLoaiVaiTuDo, TenMauTuDo, GhiChu)
                      VALUES (@DonHangID, @LoaiVaiID, @Kieu, @MauSacID, @DonViTinh, @SoLuong, @MauChinhLienKetID, @TenLoaiVaiTuDo, @TenMauTuDo, @GhiChu)`);
          }
        }
      }
    }

    if (Array.isArray(chiTietPhuKien)) {
      for (const pk of chiTietPhuKien) {
        if (!pk.phuKienId) continue;
        await pool.request()
          .input('DonHangID', sql.Int, donHangId)
          .input('PhuKienID', sql.Int, pk.phuKienId)
          .input('SoLuong', sql.Decimal(14, 2), Number(pk.soLuong) || 0)
          .input('DonVi', sql.NVarChar, pk.donVi || null)
          .input('GhiChu', sql.NVarChar, pk.ghiChu || null)
          .query(`INSERT INTO DonHangChiTietPhuKien (DonHangID, PhuKienID, SoLuong, DonVi, GhiChu)
                  VALUES (@DonHangID, @PhuKienID, @SoLuong, @DonVi, @GhiChu)`);
      }
    }
    /* v9.67: nhân viên may mẫu — ghi cột + đồng bộ dòng sản lượng 'MayMau' (thưởng theo SP tự động). */
    const mayMau = await ghiNhanVienMayMau(pool, donHangId, req.body.nhanVienMayMauId, ngayDat, req.session.user.userId, req.body.mayMauTenSP, req.body.mayMauSoLuong);   // v9.76 + tên SP · v10.69 + SL
    await ghiCongTacVien(pool, donHangId, req.body.congTacVienId);   // v9.70
    res.json({ success: true, data: { maDH, donHangId, mayMau } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi tạo đơn hàng: ' + err.message });
  }
});

/* ================================================================================================
   v9.67 — NHÂN VIÊN MAY MẪU CỦA LỆNH (migration_v895). Gọi SAU khi lệnh đã ghi.
   `nhanVienMayMauId` undefined (client cũ không gửi) ⇒ KHÔNG đụng cột, không đụng dòng sản lượng.
   '' / null / 0 ⇒ bỏ chỉ định (cột NULL, xóa dòng 'MayMau'). Cột chưa có (chưa migration) ⇒ bỏ qua êm.
   Trả về thông tin để màn hình cảnh báo: { ten, donGia, khop, kieuThuong } hoặc null.
   ================================================================================================ */
/* v9.82 từng thêm cột `DonHangSanXuat.SoSizeRi` (migration_v906) làm "số cái trong 1 ri" riêng.
   🔴 v9.85 (Nguyen chốt): BỎ — ô "Hệ số quy đổi" sẵn có ở Ra lệnh SX CHÍNH LÀ số đó, Đóng gói / Kho nhập
   đọc thẳng `HeSoQuyDoi` (xem caiMotRi ở module.qlsx.js). Không còn cột mới, không còn hàm lưu/bắt buộc.
   ⛔ migration_v906.sql do đó KHÔNG CẦN CHẠY (đầu file đã ghi chú). */

/* 🔴 v10.72 — ĐƠN VỊ TÍNH CỦA LỆNH (migration_v928). Ghi RIÊNG một câu UPDATE thay vì nhét vào câu
   INSERT/UPDATE chính: cột mới, máy chủ chưa chạy migration mà nhét vào câu chính là **cả việc ra
   lệnh sản xuất** ném "Invalid column name" — hỏng chức năng xương sống vì một ô phụ (CLAUDE.md §0.1-3,
   bài học LinkAnh). Tách ra thì thiếu cột chỉ mất riêng ô đơn vị, lệnh vẫn ra.
   `donViTinh` undefined (client cũ không gửi) ⇒ KHÔNG đụng cột, giữ nguyên giá trị đang có.
   '' / null ⇒ xoá về NULL (= 'Cái' khi đọc). Giá trị được cắt 30 ký tự cho khớp cột. */
async function ghiDonViTinhLenh(pool, donHangId, donViTinh) {
  if (donViTinh === undefined) return undefined;
  if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'DonViTinh'))) return null;
  /* 🔴 v10.74 (Nguyen 7/12: "Đơn vị tính của lệnh là BẮT BUỘC tránh bị quên"): client CÓ gửi ô này
     mà để trống ⇒ từ chối. Client CŨ không gửi (undefined) thì đã return ở trên — không chặn oan
     một tab mở từ trước (CLAUDE.md §0.1-4). */
  if (!String(donViTinh || '').trim()) {
    const e = new Error('Chưa chọn Đơn vị tính của lệnh — bắt buộc. Nó quyết định chi phí chung (Bộ / Cái) và cách ghi QC. Tải lại trang (Ctrl+F5) nếu không thấy ô này.');
    e.thieuDonViTinh = true;
    throw e;
  }
  const dv = String(donViTinh || '').trim().slice(0, 30) || null;
  await pool.request().input('id', sql.Int, donHangId).input('dv', sql.NVarChar(30), dv)
    .query('UPDATE DonHangSanXuat SET DonViTinh = @dv WHERE DonHangID = @id');
  return dv;
}

/* ================================================================================================
   🔴 v10.85 — LỆNH CÓ "CẮT Ở NHÀ" HAY KHÔNG (migration_v929)

   Nguyen 11/12/2026: *"phải có 2 lựa chọn cắt ở nhà hay không. nếu cắt ở nhà vẫn lấy sổ cắt.
   không cắt ở nhà thì lấy màu ở khai màu tem nhãn."*

   Triệu chứng gốc: lệnh giao gia công đóng gói ghi tiến độ tới Kho nhập thì **không ra màu và số
   lượng để nhập**. Nguyên nhân (đã grep): MỌI công đoạn sau Cắt lấy danh sách màu từ `getCatMauList`
   — suy từ **cây vải đã cắt**. Nhà gia công cắt hộ ⇒ không bao giờ có sổ cắt ⇒ lưới trống vĩnh viễn.

   🔴 VÌ SAO LÀ Ô KHAI, KHÔNG PHẢI SUY: Nguyen xác nhận **có lệnh cắt ở nhà, có lệnh không**. Suy
   "không có sổ cắt ⇒ lấy khai tay" thì lệnh cắt ở nhà mà QUÊN ghi sổ Cắt cũng lọt vào nhánh kia,
   nhập kho ngon lành, và mất luôn cái cảnh báo đang cứu người dùng (CLAUDE.md §5, bài học v10.68:
   thêm một lựa chọn = thêm MỘT CỜ).

   Mặc định CẮT Ở NHÀ (cột DEFAULT 1, và chưa chạy migration cũng trả true) ⇒ mọi lệnh đang chạy
   giữ nguyên hành vi, không lệnh nào đổi số.
   ================================================================================================ */
/* ================================================================================================
   v11.00 — "LỆNH NÀY CÓ TÍCH GIAO GIA CÔNG ĐÓNG GÓI KHÔNG?" — MỘT CÂU HỎI, MỘT CHỖ TRẢ LỜI.

   v10.97 hỏi câu này trong tinhGiaThanh bằng một câu SQL chép tay; nay lenhCatONha cũng cần hỏi.
   Hai bản chép tay của cùng một câu hỏi là chỗ sớm muộn lệch nhau (CLAUDE.md §0.2, và đúng bài học
   v10.66: "một câu hỏi nghiệp vụ = một câu SQL, viết MỘT lần"). Gom về đây.

   Chưa chạy migration_v926 ⇒ trả false ⇒ mọi thứ y như trước, không gãy (§0.1-4).
   ================================================================================================ */
async function lenhDongGoi(pool, donHangId) {
  if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi'))) return false;
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return false;
  const r = (await pool.request().input('id', sql.Int, id)
    .query('SELECT ISNULL(DaGiaoGiaCongDongGoi, 0) AS c FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
  return !!(r && Number(r.c) === 1);
}

async function lenhCatONha(pool, donHangId) {
  /* Chưa chạy migration_v929 ⇒ coi như CẮT Ở NHÀ = hành vi cũ. KHÔNG khoá chức năng, không ném lỗi
     — máy chủ copy thiếu file vẫn phải chạy đúng như trước (CLAUDE.md §0.1-4). */
  if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'CatONha'))) return true;
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return true;
  /* 🔴 v11.00 (Nguyen 21/12/2026: *"những lệnh sx gắn cờ gia công đóng gói, công đoạn nhập kho bỏ
     đối chiếu số lượng với sổ cắt"*): lệnh đóng gói là CẢ LÔ VẢI ĐI RA NGOÀI ⇒ ở nhà không cắt,
     không có sổ cắt, nên không có mốc nào để đối chiếu.
     OR LÚC ĐỌC, KHÔNG ghi đè cột CatONha (bài học v10.68): ghi đè là bóp dữ liệu gốc, và người
     dùng bỏ tích đóng gói thì CatONha vẫn mắc kẹt ở 0 mà không ai biết vì sao. */
  if (await lenhDongGoi(pool, id)) return false;
  const r = (await pool.request().input('id', sql.Int, id)
    .query('SELECT CatONha FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
  return r ? Number(r.CatONha) !== 0 : true;
}
/* Ghi RIÊNG một câu UPDATE y như `ghiDonViTinhLenh` (v10.72): cột mới, máy chủ chưa chạy migration
   mà nhét vào câu INSERT/UPDATE chính là **cả việc ra lệnh sản xuất** ném "Invalid column name". */
async function ghiCatONha(pool, donHangId, catONha) {
  if (catONha === undefined) return undefined;    // client cũ không gửi ⇒ KHÔNG đụng cột
  if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'CatONha'))) return null;
  const v = (catONha === false || catONha === 0 || catONha === '0' || catONha === 'false') ? 0 : 1;
  await pool.request().input('id', sql.Int, donHangId).input('v', sql.Bit, v)
    .query('UPDATE DonHangSanXuat SET CatONha = @v WHERE DonHangID = @id');
  return v;
}
/* Màu của lệnh KHÔNG cắt ở nhà = danh sách màu KHAI TAY của lệnh (`DonHangAnhMau`, v10.52/v10.75 —
   màn Tem nhãn › Thông tin sản phẩm). Nắn về ĐÚNG hình dạng `getCatMauList()` trả về để mọi màn sau
   Cắt dùng lại y nguyên, không phải sửa từng form (CLAUDE.md §0.2).
   Mọi con số đo-từ-sổ-cắt đều là 0/null — vì chúng KHÔNG TỒN TẠI, không phải vì chưa đo. `TuKhaiTay`
   để màn hình biết mà hiện "—" thay vì số 0 (số 0 đọc như "đã đo và bằng 0"). */
async function mauKhaiTayChoTienDo(pool, donHangId) {
  const ds = await anhMauLenh.anhMauCuaLenh(pool, donHangId);
  return (ds || []).map(m => ({
    MauSacID: Number(m.MauSacID), TenMau: m.TenMau || '', SoLuong: 0,
    TongSoLop: 0, HeSoCat: null, HeSoCatLech: 0, HeSoCatMin: null, HeSoCatMax: null,
    BanCat: [], SoBanCat: 0, TongCaiTuBan: 0,
    TuKhaiTay: 1
  }));
}

/* v9.70 — CỘNG TÁC VIÊN THIẾT KẾ của lệnh (migration_v896). `congTacVienId` undefined (client cũ) ⇒ không đụng;
   '' / null ⇒ bỏ (NULL). Khi có CTV: ghi FK + ghi đè ThietKeVien = tên CTV để mọi bản in cũ hiện đúng tên.
   Cột chưa có ⇒ bỏ qua êm. Trả tên CTV (hoặc null). */
async function ghiCongTacVien(pool, donHangId, congTacVienId) {
  if (congTacVienId === undefined) return undefined;
  if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'CongTacVienID'))) return null;
  const id = parseInt(congTacVienId, 10) || null;
  let ten = null;
  if (id) {
    const c = (await pool.request().input('id', sql.Int, id).query('SELECT TenCTV FROM CongTacVien WHERE CongTacVienID = @id')).recordset[0];
    if (!c) throw new Error('Cộng tác viên không tồn tại trong danh mục.');
    ten = c.TenCTV;
  }
  const rq = pool.request().input('id', sql.Int, donHangId).input('ctv', sql.Int, id);
  if (ten) rq.input('tk', sql.NVarChar, ten);
  await rq.query(`UPDATE DonHangSanXuat SET CongTacVienID = @ctv${ten ? ', ThietKeVien = @tk' : ''} WHERE DonHangID = @id`);
  return ten;
}
/* v9.76: + `mayMauTenSP` — sản phẩm (tên trong danh mục hợp đồng của người may mẫu) do người lập lệnh chọn; cột
   DonHangSanXuat.MayMauTenSP (migration_v902). Cột chưa có ⇒ không lưu, vẫn dùng luật cũ (tên có chữ "mẫu"). */
/* v10.69 (Nguyen 7/12/2026: "nhân viên may mẫu thêm trường số lượng, mặc định 1 nhưng một số lệnh có
   thể thay đổi"): + `mayMauSoLuong`. KHÔNG có cột mới trên DonHangSanXuat — số lượng nằm ở
   SanLuongTheoLenh.SoLuong (chỗ bộ tính lương đang SUM). Không gửi / sai / < 1 ⇒ 1 như cũ. */
async function ghiNhanVienMayMau(pool, donHangId, nhanVienMayMauId, ngayDat, userId, mayMauTenSP, mayMauSoLuong) {
  if (nhanVienMayMauId === undefined) return undefined;
  if (!(await sanLuongLenh.coCotMayMau(pool))) return null;
  const nv = parseInt(nhanVienMayMauId, 10) || null;
  const tenSP = nv ? (String(mayMauTenSP || '').trim().slice(0, 150) || null) : null;
  const coTenSP = await coCotQLSX(pool, 'DonHangSanXuat', 'MayMauTenSP');
  const rq = pool.request().input('id', sql.Int, donHangId).input('nv', sql.Int, nv);
  if (coTenSP) rq.input('sp', sql.NVarChar(150), tenSP);
  await rq.query(`UPDATE DonHangSanXuat SET NhanVienMayMauID = @nv${coTenSP ? ', MayMauTenSP = @sp' : ''} WHERE DonHangID = @id`);
  const ngay = (await pool.request().input('id', sql.Int, donHangId)
    .query('SELECT CONVERT(varchar(10), NgayDat, 23) AS NgayDat FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
  return sanLuongLenh.dongBoMayMau(pool, donHangId, nv, (ngay && ngay.NgayDat) || ngayDat, userId, coTenSP ? tenSP : null, mayMauSoLuong);
}
/* v9.76: danh mục sản phẩm của hợp đồng hiệu lực của NV (cho ô chọn cạnh "Nhân viên may mẫu" trên form lệnh).
   Gác bằng quyền lệnh SX (orders) chứ KHÔNG phải QLSX/sanluong (MacDinhCho = 0 — người lập lệnh thường không có). */
router.get('/maymau/sanpham', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'orders', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const nv = parseInt(req.query.nhanVienId, 10);
    if (!nv) return res.json({ success: true, data: { hopDongId: null, kieuThuong: null, sanPham: [] } });
    const hd = await sanLuongLenh.hopDongTaiNgay(pool, nv, req.query.ngay);
    res.json({ success: true, data: Object.assign(hd, { theoSanPham: coKieu(hd.kieuThuong, 'SanPham') }) });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

// ============ SUA / XOA LENH SAN XUAT (v5.2 - "Danh sach lenh san xuat", theo phan quyen) ============
// Chi sua cac truong THONG TIN CHUNG cua lenh - cau truc vai / phu kien chi dinh la du lieu goc luc
// tao lenh, KHONG sua o day (neu can dieu chinh vai/phu kien thuc te thi dung cong doan "Giao vai" /
// "Phu kien" trong Ghi tien do).
router.put('/orders/:maDH', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const {
      tenSanPham, maSanPham, size, khachHangId, tenKhachHangTuDo, ngayDat, ngayGiao,   // v6.43: + tên khách gõ tự do
      tenSanPhamTem,   // v8.35: tên in lên nhãn/tem SP (tự do, có thể để trống)
      thietKeVien, kyThuatRap, dongHinhIn, anhHinhIn, ghiChuLenh,
      // v5.6: chiTietVai nay la TUY CHON - chi gui khi nguoi dung THUC SU sua cau truc vai o form Sua
      // lenh san xuat (yeu cau v5.6 "sua lenh sx sua ca phan chon vai"). Khong gui (undefined) = giu
      // nguyen cau truc vai cu, tuong thich nguoc 100% voi cac ban truoc.
      chiTietVai,
      // v5.13 (muc 1.1.2): "He so quy doi" gio sua duoc ngay tai day (form Sua lenh san xuat luon gui
      // truong nay, xem module.qlsx.js).
      heSoQuyDoi,
      // v5.21 (muc 1/2): dong "Danh mục đơn vị quy đổi" da chon (neu co) - xem ghi chu tai POST /orders.
      donViQuyDoiId,
      mac, phuLieu,   // v5.42: Mác + Phụ kiện (form Sửa luôn gửi)
      anhSanPham   // v5.42: sửa ảnh sản phẩm ở form Sửa (gửi lại URL cũ nếu không đổi)
    } = req.body;
    if (!tenSanPham) {
      return res.status(400).json({ success: false, message: 'Thiếu tên sản phẩm.' });
    }
    /* 🔴 v9.88: cùng luật với POST /orders. Hệ quả CỐ Ý: lệnh CŨ đang mang hệ số mặc định 1 sẽ không
       lưu được ở form Sửa cho tới khi khai số cái/1 ri — đó chính là đường duy nhất để chữa dữ liệu cũ. */
    const loiHS = loiHeSoQuyDoi(heSoQuyDoi);
    if (loiHS) return res.status(400).json({ success: false, message: loiHS });
    // v5.13 (muc 1.1.1): bo o nhap tay "Tong so luong" - neu chiTietVai co gui kem (form Sua LUON gui,
    // xem ghi chu tren) thi tinh lai TongSoLuong tu tong SL cac dong mau CHINH; neu khong gui (goi tu
    // noi khac trong tuong lai, vd 1 API rieng chi sua thong tin chung) thi GIU NGUYEN gia tri cu qua
    // ISNULL, khong vo tinh ghi de ve 0.
    const tongSoLuongComputed = Array.isArray(chiTietVai)
      ? chiTietVai.reduce((s, c) => s + (Number(c.soLuong) || 0), 0)
      : null;

    // Chan xoa 1 mau CHINH da co tien do ghi nhan phu thuoc (Giao vai/Cat/May...) - xem getMauSacsWithProgress.
    // Van cho phep: them mau moi, sua SL/anh/don vi cua mau da co, sua tu do toan bo phoi (khong theo doi
    // tien do rieng theo mau phoi).
    /* v6.49: BO CHAN (yeu cau: "khong rang buoc du dang o cong doan nao"). Truoc day chan cung o day
       va khoa o nhap ben frontend.
       CAI GIA PHAI BIET: tien do da ghi (TienDoChiTietMau, so cat, luong khoan may) van tro toi
       MauSacID vua bi go khoi cau truc vai -> cac bang doi chieu theo mau se con dong "mo coi": so
       lieu KHONG mat, nhung khong con dong cau truc vai tuong ung de doi chieu. Van GHI LOG lai de
       con lan ra khi so lieu lech. */
    if (Array.isArray(chiTietVai)) {
      const protectedMauSacs = await getMauSacsWithProgress(pool, order.DonHangID);
      if (protectedMauSacs.length) {
        const submittedMauSacs = new Set(chiTietVai.map(c => String(c.mauSacId)));
        const missing = protectedMauSacs.filter(m => !submittedMauSacs.has(String(m)));
        if (missing.length) {
          console.warn(`[qlsx PUT /orders/${order.MaDH}] Da XOA khoi cau truc vai cac mau DA CO TIEN DO: ${missing.join(', ')} (nguoi sua: ${req.session.user.userId}). Tien do cua cac mau nay tro thanh mo coi.`);
        }
      }
    }

    await pool.request()
      .input('id', sql.Int, order.DonHangID)
      .input('TenSanPham', sql.NVarChar, tenSanPham)
      .input('TenSanPhamTem', sql.NVarChar(255), (tenSanPhamTem || '').trim() || null)   // v8.35: tên in lên nhãn/tem SP
      .input('MaSanPham', sql.NVarChar, maSanPham || null)
      .input('Size', sql.NVarChar, size || null)
      .input('KhachHangID', sql.Int, khachHangId || null)
      .input('TenKhachHangTuDo', sql.NVarChar(200), (tenKhachHangTuDo || '').trim() || null)   // v6.43
      .input('NgayDat', sql.Date, ngayDat || null)
      .input('NgayGiaoDuKien', sql.Date, ngayGiao || null)
      .input('TongSoLuong', sql.Int, tongSoLuongComputed)
      .input('ThietKeVien', sql.NVarChar, thietKeVien || null)
      .input('KyThuatRap', sql.NVarChar, kyThuatRap || null)
      .input('DongHinhIn', sql.NVarChar, dongHinhIn || null)
      // v6.02: NHIỀU ảnh hình in — các đường dẫn nối bằng '\n' (quy ước như PhuLieu) ⇒ phải là NVARCHAR(MAX),
      // để mặc định driver có thể cắt bớt và MẤT ảnh lặng lẽ. Cột đã nới rộng ở migration_v663.sql.
      .input('AnhHinhIn', sql.NVarChar(sql.MAX), anhHinhIn || null)
      .input('GhiChuLenh', sql.NVarChar, ghiChuLenh || null)
      .input('HeSoQuyDoi', sql.Decimal(10, 3), Number(heSoQuyDoi))   // v9.88: da qua loiHeSoQuyDoi() -> bo "|| 1" (chinh no giau loi chua khai)
      .input('DonViQuyDoiID', sql.Int, donViQuyDoiId || null)
      .input('CoInTheu', sql.Bit, req.body.coInTheu ? 1 : 0)   // v5.33
      .input('Mac', sql.NVarChar, mac || null)                  // v5.42
      .input('PhuLieu', sql.NVarChar(sql.MAX), phuLieu || null) // v5.42
      .input('AnhSanPham', sql.NVarChar, anhSanPham || null)    // v5.42
      .query(`UPDATE DonHangSanXuat SET TenSanPham=@TenSanPham, TenSanPhamTem=@TenSanPhamTem, MaSanPham=@MaSanPham, Size=@Size, KhachHangID=@KhachHangID, TenKhachHangTuDo=@TenKhachHangTuDo,
              NgayDat=@NgayDat, NgayGiaoDuKien=@NgayGiaoDuKien, TongSoLuong=ISNULL(@TongSoLuong, TongSoLuong), ThietKeVien=@ThietKeVien,
              KyThuatRap=@KyThuatRap, DongHinhIn=@DongHinhIn, AnhHinhIn=@AnhHinhIn, GhiChuLenh=@GhiChuLenh, HeSoQuyDoi=@HeSoQuyDoi,
              DonViQuyDoiID=@DonViQuyDoiID, CoInTheu=@CoInTheu, Mac=@Mac, PhuLieu=@PhuLieu, AnhSanPham=ISNULL(@AnhSanPham, AnhSanPham), UpdatedAt=SYSDATETIME()
              WHERE DonHangID=@id`);
    await ghiDonViTinhLenh(pool, order.DonHangID, req.body.donViTinh);   // v10.72

    // v5.6: thay toan bo cau truc vai cu bang bo moi (da qua kiem tra an toan o tren) - dung LAI dung
    // logic INSERT nhu luc tao lenh (POST /orders) de nhat quan.
    if (Array.isArray(chiTietVai)) {
      await pool.request().input('id', sql.Int, order.DonHangID).query('DELETE FROM DonHangChiTietVai WHERE DonHangID=@id');
      for (const ct of chiTietVai) {
        const insChinh = await pool.request()
          .input('DonHangID', sql.Int, order.DonHangID)
          .input('LoaiVaiID', sql.Int, ct.loaiVaiId || null)
          .input('Kieu', sql.NVarChar, 'Chính')
          .input('MauSacID', sql.Int, ct.mauSacId || null)
          .input('DonViTinh', sql.NVarChar, ct.donVi || null)
          .input('SoLuong', sql.Int, Number(ct.soLuong) || 0)
          .input('AnhMau', sql.NVarChar, ct.anhMau || null)
          .input('TenLoaiVaiTuDo', sql.NVarChar, ct.tenLoaiVaiTuDo || null)
          .input('TenMauTuDo', sql.NVarChar, ct.tenMauTuDo || null)
          .input('GhiChu', sql.NVarChar, ct.ghiChu || null)
          .query(`INSERT INTO DonHangChiTietVai (DonHangID, LoaiVaiID, Kieu, MauSacID, DonViTinh, SoLuong, AnhMau, TenLoaiVaiTuDo, TenMauTuDo, GhiChu)
                  OUTPUT INSERTED.ID
                  VALUES (@DonHangID, @LoaiVaiID, @Kieu, @MauSacID, @DonViTinh, @SoLuong, @AnhMau, @TenLoaiVaiTuDo, @TenMauTuDo, @GhiChu)`);
        const chinhId = insChinh.recordset[0].ID;

        if (Array.isArray(ct.phoi)) {
          for (const p of ct.phoi) {
            await pool.request()
              .input('DonHangID', sql.Int, order.DonHangID)
              .input('LoaiVaiID', sql.Int, p.loaiVaiId || ct.loaiVaiId || null)
              .input('Kieu', sql.NVarChar, 'Phối')
              .input('MauSacID', sql.Int, p.mauSacId || null)
              .input('DonViTinh', sql.NVarChar, p.donVi || null)
              .input('SoLuong', sql.Int, Number(p.soLuong) || 0)
              .input('MauChinhLienKetID', sql.Int, chinhId)
              .input('TenLoaiVaiTuDo', sql.NVarChar, p.tenLoaiVaiTuDo || null)
              .input('TenMauTuDo', sql.NVarChar, p.tenMauTuDo || null)
              // v6.58: BỔ SUNG GhiChu — dòng Chính có ghi lại, dòng Phối thì quên, nên mỗi lần lưu
              // lệnh là ghi chú của mọi dòng vải phối bay sạch (cả bảng bị xóa rồi chèn lại).
              .input('GhiChu', sql.NVarChar, p.ghiChu || null)
              .query(`INSERT INTO DonHangChiTietVai (DonHangID, LoaiVaiID, Kieu, MauSacID, DonViTinh, SoLuong, MauChinhLienKetID, TenLoaiVaiTuDo, TenMauTuDo, GhiChu)
                      VALUES (@DonHangID, @LoaiVaiID, @Kieu, @MauSacID, @DonViTinh, @SoLuong, @MauChinhLienKetID, @TenLoaiVaiTuDo, @TenMauTuDo, @GhiChu)`);
          }
        }
      }
    }

    /* v9.67: nhân viên may mẫu (form Sửa luôn gửi; đổi NgayDat cũng đồng bộ lại tháng của dòng sản lượng). */
    const mayMau = await ghiNhanVienMayMau(pool, order.DonHangID, req.body.nhanVienMayMauId, ngayDat, req.session.user.userId, req.body.mayMauTenSP, req.body.mayMauSoLuong);   // v9.76 + tên SP · v10.69 + SL
    await ghiCongTacVien(pool, order.DonHangID, req.body.congTacVienId);   // v9.70
    res.json({ success: true, data: { mayMau } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi cập nhật lệnh sản xuất: ' + err.message });
  }
});

router.delete('/orders/:maDH', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });

    /* v7.11 — TRUOC DAY: `DELETE FROM DonHangSanXuat` roi bat exception, tra ve 1 cau chung chung.
       Hau qua: lenh VUA RA XONG, CHUA BAT DAU gi cung khong xoa duoc — chi can 1 dong `ChiDinhVaiSX`
       (Chi dinh vai SX khai ngay luc ra lenh) hay 1 dong `ThongBao` ("co lenh SX moi") la khoa ngoai
       NO ACTION chan lai, ma nguoi dung khong biet vuong o dau. 17 bang con da ON DELETE CASCADE,
       chi 7 bang la NO ACTION -> tach lam 2 nhom: du lieu CUA CHINH LENH thi xoa kem, NGHIEP VU KHAC
       (phieu xuat vai / xuat vat tu / phu kien / nhap kho / the kho) thi CHAN VA NOI RO ten + so dong.
       Dò khoa ngoai luc chay, khong liet ke ten bang bang tay - xem utils/donHangThamChieu.js. */
    const { chan, xoaKem } = await raSoatXoaDonHang(pool, order.DonHangID);
    if (chan.length) return res.status(400).json({ success: false, message: cauBaoChan(chan) });

    const tran = new sql.Transaction(pool);
    await tran.begin();
    try {
      for (const f of xoaKem) {
        await new sql.Request(tran).input('id', sql.Int, order.DonHangID)
          .query(`DELETE FROM ${f.bang} WHERE ${f.cot} = @id`);
      }
      await new sql.Request(tran).input('id', sql.Int, order.DonHangID)
        .query('DELETE FROM DonHangSanXuat WHERE DonHangID=@id');
      await tran.commit();
    } catch (e) {
      await tran.rollback();
      throw e;
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    // Con vuong bang MOI chua co trong phan loai -> in ra loi that (co ten rang buoc) de sua tiep,
    // thay vi cau chung chung khong lan ra duoc nguyen nhan nhu truoc.
    res.status(400).json({ success: false, message: 'Không thể xóa lệnh SX: ' + err.message });
  }
});

/* ================================================================================================
   v9.67 — SẢN LƯỢNG THEO LỆNH (tab QLSX › "Sản lượng theo lệnh"; ChucNang QLSX/sanluong; migration_v895)
   Ảnh, video, may mẫu... của MỘT người cho MỘT lệnh: SL × đơn giá hợp đồng ⇒ thưởng theo sản phẩm
   (payroll đọc qua utils/sanLuongTheoLenh.thuongTheoThang — không nhập tay ở tab KPI nữa).
   Đường dẫn literal (/sanluong/...) đặt TRƯỚC mọi /:param cùng tiền tố — ở đây tiền tố riêng nên không đụng
   /orders/:maDH. Dòng Nguon='MayMau' là tự động: sửa/xóa ở ô "Nhân viên may mẫu" của lệnh, không sửa ở đây.
   ================================================================================================ */
const SL_LENH_CHUA_MIGRATION = 'Chưa chạy migration_v895.sql (bảng SanLuongTheoLenh).';
const chuoiNgayHoacHomNay = (v) => sanLuongLenh.ngayHopLe(v) || new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
/* v9.67d (Nguyen 16/11: "ảnh sản phẩm lấy từ ảnh hàng hóa, tự cập nhật khi có ảnh hàng hóa"): ảnh của một lệnh trong danh
   sách sản lượng = ẢNH ĐẠI DIỆN HÀNG HÓA của mã hàng thuộc lệnh (HỢP HAI NGUỒN như utils/giaVonLenhSX.maHangCuaLenh:
   TheKhoHangHoa.DonHangID ∪ PhieuNhapKhoHang.DonHangID không hủy), chưa có thì lùi về DonHangSanXuat.AnhSanPham.
   Tính lúc ĐỌC ⇒ thêm ảnh ở Thẻ kho là lần mở sau thấy ngay, không chép cột. Subquery ở cột SELECT, KHÔNG trong aggregate. */
const COT_ANH_SAN_LUONG = require('../utils/anhLenhSX').COT_ANH_LENH;   // v9.72: tách ra util, dùng chung với Lương CTV
/* Gắn mã rập (một công thức, hai nguồn — utils/maRapCuaDon.maRapTheoDon) vào các dòng theo DonHangID. */
async function ganMaRapSanLuong(pool, rows) {
  if (!rows.length) return rows;
  const mr = await maRapTheoDon(pool);
  rows.forEach(r => { r.MaRap = mr[r.DonHangID] || ''; });
  return rows;
}

/* Lệnh để chọn: 60 lệnh gần nhất khớp q (mã / tên SP / mã SP).
   v9.70 (Nguyen 16/11: "ghi sản lượng những lệnh đã cập nhật thì không hiện ra ở list lệnh sản xuất nữa"): LOẠI lệnh đã có
   dòng sản lượng ghi tay — của NGƯỜI đang chọn (nhanVienId) nếu biết, không biết thì của bất kỳ ai. `giu` = MaDH đang sửa,
   luôn giữ trong danh sách. Dòng may mẫu (tự động) KHÔNG tính là "đã cập nhật". */
/* 🔴 v10.77 (Nguyen 7/12/2026: *"Ghi sản lượng theo lệnh lấy cả những lệnh đã hoàn thành"*).
   Anh tưởng danh sách lọc theo TrangThai — KHÔNG. Câu này chưa bao giờ lọc `TrangThai`; thứ giấu
   lệnh đi là chính luật v9.70 ở trên (lệnh ĐÃ có dòng sản lượng ghi tay thì biến mất), và khi chưa
   chọn nhân viên thì nó loại lệnh BẤT KỲ AI đã ghi ⇒ lệnh mới nhất rơi hết khỏi danh sách.
   `tatCa = 1` ⇒ KHÔNG loại dòng nào, chỉ **gắn cờ** `DaGhi` để màn hình ghi nhãn, và trả thêm
   `TrangThai` để thấy lệnh nào Hoàn thành. Mặc định (MYPAY › Sản lượng của tôi) giữ nguyên hành vi
   v9.70 — đổi mặc định là đổi cả màn của thợ, mà anh chỉ yêu cầu màn QLSX (CLAUDE.md §0.1-1). */
async function timLenhChuaGhi(pool, q, nhanVienId, giu, tatCa) {
  const coSL = await sanLuongLenh.coBang(pool);
  const nv = parseInt(nhanVienId, 10) || 0;
  const het = tatCa === true || tatCa === 1 || tatCa === '1' || tatCa === 'true';
  /* 🔴 v10.77 — NGUYÊN NHÂN THỨ HAI Nguyen chỉ ra: *"lệnh trước tháng 10 cũng bị giấu"*.
     Không phải luật nào cả — chỉ là `TOP 60` + `ORDER BY NgayDat DESC`: 60 lệnh mới nhất chiếm hết
     chỗ, lệnh cũ rơi ra ngoài. Nâng lên 300 cho màn QLSX (datalist 300 dòng vẫn nhẹ); MYPAY giữ 60.
     Vẫn có trần: gõ mã/tên vào ô tìm thì câu lọc chạy TRƯỚC khi cắt TOP nên lệnh cũ bao nhiêu cũng ra. */
  const soDong = het ? 300 : 60;
  const dkDaGhi = `EXISTS (SELECT 1 FROM SanLuongTheoLenh s WHERE s.DonHangID = d.DonHangID AND s.Nguon = N'Tay'${nv ? ' AND s.NhanVienID = @nv' : ''})`;
  const rq = pool.request().input('q', sql.NVarChar(100), `%${String(q || '').trim()}%`).input('giu', sql.NVarChar(50), String(giu || '')).input('nv', sql.Int, nv);
  const r = await rq.query(`
    SELECT TOP ${soDong} d.DonHangID, d.MaDH, d.TenSanPham, d.MaSanPham, d.TrangThai,
           CONVERT(varchar(10), d.NgayDat, 23) AS NgayDat,
           ${coSL ? `CASE WHEN ${dkDaGhi} THEN 1 ELSE 0 END` : 'CAST(0 AS INT)'} AS DaGhi
    FROM DonHangSanXuat d
    WHERE (@q = N'%%' OR d.MaDH LIKE @q OR d.TenSanPham LIKE @q OR ISNULL(d.MaSanPham, N'') LIKE @q)
      ${coSL && !het ? `AND (d.MaDH = @giu OR NOT ${dkDaGhi})` : ''}
    ORDER BY d.NgayDat DESC, d.DonHangID DESC`);
  /* v9.78 (Nguyen 19/11: "sổ list danh sách lệnh thêm cả mã rập"): gắn MÃ RẬP vào từng dòng của ô chọn lệnh —
     cùng một bản công thức mã rập (hai nguồn) với bảng sản lượng và Lương CTV, không tự ghép lại. */
  const mrMap = await maRapTheoDon(pool);
  r.recordset.forEach(o => { o.MaRap = mrMap[o.DonHangID] || ''; });
  return r.recordset;
}
router.get('/sanluong/lenh', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    /* v10.77: `tatCa=1` (màn QLSX › Sản lượng theo lệnh) ⇒ hiện MỌI lệnh, kể cả đã ghi / đã Hoàn thành. */
    res.json({ success: true, data: await timLenhChuaGhi(pool, req.query.q, req.query.nhanVienId, req.query.giu, req.query.tatCa) });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* Danh mục sản phẩm (tên + đơn giá) của hợp đồng hiệu lực của một người tại một ngày — để ô "Sản phẩm" chỉ
   cho chọn đúng tên hợp đồng (tên khớp mới có đơn giá). */
router.get('/sanluong/hopdong', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nv = parseInt(req.query.nhanVienId, 10);
    if (!nv) return res.status(400).json({ success: false, message: 'Thiếu nhân viên.' });
    const hd = await sanLuongLenh.hopDongTaiNgay(pool, nv, chuoiNgayHoacHomNay(req.query.ngay));
    /* 🔴 v10.79 — trả kèm SP mà CHÍNH người này ĐÃ ghi cho lệnh đang chọn, để ô "Sản phẩm" ẩn chúng
       đi (Nguyen: *"1 lệnh sản xuất mỗi sp chỉ ghi 1 lần"*). Gắn vào ĐÂY chứ không đẻ route thứ hai:
       ô Sản phẩm vốn dựng từ đúng một lần gọi này, tách ra là hai câu trả lời có thể lệch nhau.
       Không gửi `donHangId` (lệnh chưa chọn / "Làm lại mã cũ") ⇒ mảng rỗng, hành vi y như trước. */
    hd.daGhi = await sanLuongLenh.spDaGhiCuaLenh(pool, req.query.donHangId, nv, req.query.boQua);
    res.json({ success: true, data: hd });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ------------------------------------------------------------------------------------------------
   v10.44 (Nguyen 1/12: "Ghi sản lượng theo lệnh — trường cập nhật ảnh thêm dấu +, thêm màu và tải ảnh theo từng màu
   lên, thêm được nhiều màu, tự tính số màu tải lên"): ẢNH SẢN PHẨM THEO MÀU CỦA LỆNH — bảng DonHangAnhMau
   (migration_v918), một công thức ở utils/anhMauLenh.js (nhập kho + thẻ kho cũng đọc từ đó).
   GET  /donhang/:id/anhmau → màu của lệnh (từ v10.75: CHỈ DonHangAnhMau — khai tay ở Tem nhãn) + ảnh hiện có.
   PUT  /donhang/:id/anhmau { rows: [{ mauSacId | tenMau, linkAnh }] } → ghi lại toàn bộ (upsert + xoá màu bỏ ảnh).
   Quyền: như form ghi sản lượng (QLSX create + chức năng sanluong) — ảnh là của lệnh, không phải của dòng sản lượng,
   nên lưu ĐỘC LẬP với POST /sanluong (lưu ảnh xong mà dòng sản lượng lỗi thì ảnh vẫn còn — đúng ý "cập nhật ảnh").
   ------------------------------------------------------------------------------------------------ */
const anhMauLenh = require('../utils/anhMauLenh');
router.get('/donhang/:id/anhmau', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    if (!(id > 0)) return res.status(400).json({ success: false, message: 'Thiếu lệnh sản xuất.' });
    /* v10.55: `coNull` = đã chạy migration_v924 chưa. Chưa thì màn Ghi sản lượng nói rõ "bỏ ảnh vẫn
       là bỏ màu như bản cũ" thay vì để người dùng bấm Lưu rồi nhận lỗi SQL tiếng Anh. */
    /* 🔴 v10.75 (Nguyen 7/12: *"Tên màu bắt buộc đặt tay, không lấy từ vải — đặt từ Thông tin sản
       phẩm trong Tem nhãn"*): `anhMauCuaLenh` nay CHỈ trả màu khai tay, cho MỌI màn. Không còn tham
       số, không còn nhánh suy màu từ vải. Lệnh chưa khai ⇒ danh sách trống. */
    res.json({ success: true, data: await anhMauLenh.anhMauCuaLenh(pool, id),
      coBang: await anhMauLenh.coBang(pool), coNull: await anhMauLenh.coChoNullLinkAnh(pool) });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.put('/donhang/:id/anhmau', requireAuth, requirePermission('QLSX', 'create'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    if (!(id > 0)) return res.status(400).json({ success: false, message: 'Thiếu lệnh sản xuất.' });
    const kq = await anhMauLenh.luuAnhMauLenh(pool, id, (req.body || {}).rows, req.session.user.userId);
    res.json({ success: true, data: Object.assign(kq, { mau: await anhMauLenh.anhMauCuaLenh(pool, id) }) });   // v10.75: cùng nguồn với GET, kẻo lưu xong danh sách lại khác
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* Danh sách dòng của một tháng (mọi nguồn) + tiền theo đơn giá hợp đồng (tra tại cuối tháng, cùng mốc bảng lương). */
router.get('/sanluong', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await sanLuongLenh.coBang(pool))) return res.status(400).json({ success: false, message: SL_LENH_CHUA_MIGRATION });
    await anhMauLenh.coBang(pool);   // v10.44: bật bậc "ảnh theo màu của lệnh" trong COT_ANH_SAN_LUONG khi đã có v918
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    if (!nam || !thang) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng.' });
    const rq = pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang);
    const dkDH = req.query.maDH ? ' AND d.MaDH = @ma' : '';
    if (req.query.maDH) rq.input('ma', sql.NVarChar(50), String(req.query.maDH));
    /* v9.81: LEFT JOIN — dòng "Làm lại mã cũ" không gắn lệnh nào (DonHangID NULL), JOIN thường sẽ NUỐT MẤT dòng
       (mất tiền thưởng im lặng). Cột ảnh/mã rập của dòng đó trống là đúng: không có lệnh thì không có ảnh lệnh. */
    const coMaCu = await sanLuongLenh.coCotMaHangCu(pool);
    const rows = (await rq.query(`
      SELECT s.ID, s.DonHangID, d.MaDH, d.TenSanPham AS TenSPLenh, d.MaSanPham, s.NhanVienID, nv.HoTen, nv.MaNhanVien,
             s.TenSanPham, s.SoLuong, CONVERT(varchar(10), s.Ngay, 23) AS Ngay, s.Nguon, s.GhiChu,
             CONVERT(varchar(16), s.CreatedAt, 120) AS TaoLuc,
             ${coMaCu ? 's.MaHangCu' : "CAST(NULL AS NVARCHAR(100)) AS MaHangCu"},
             ${COT_ANH_SAN_LUONG('d')}
      FROM SanLuongTheoLenh s
      LEFT JOIN DonHangSanXuat d ON d.DonHangID = s.DonHangID
      JOIN NhanVien nv ON nv.NhanVienID = s.NhanVienID
      WHERE YEAR(s.Ngay) = @n AND MONTH(s.Ngay) = @t${dkDH}
      ORDER BY s.Ngay DESC, s.ID DESC`)).recordset;
    await ganMaRapSanLuong(pool, rows);
    const tong = await sanLuongLenh.thuongTheoThang(pool, nam, thang);
    /* Đơn giá từng dòng: tra bảng tổng theo (NV, tên) — cùng một luật khớp tên. */
    rows.forEach(r => {
      const o = tong.get(r.NhanVienID);
      const d = o && o.dong.find(x => sanLuongLenh.khoaTen(x.TenSanPham) === sanLuongLenh.khoaTen(r.TenSanPham));
      r.DonGia = d ? d.DonGia : 0; r.khop = !!(d && d.khop); r.ThanhTien = Math.round((Number(r.SoLuong) || 0) * r.DonGia);
    });
    const tongTheoNV = [...tong.entries()].map(([NhanVienID, o]) => ({ NhanVienID, Tien: o.tien, dong: o.dong }));
    res.json({ success: true, data: { nam, thang, rows, tongTheoNV } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* v9.81 (Nguyen 19/11: "trường lệnh SX thêm dấu tích LÀM LẠI MÃ CŨ — nhập mã hàng"): làm lại một mã hàng cũ thì
   KHÔNG có lệnh sản xuất nào để chọn ⇒ dòng ghi với DonHangID = NULL + MaHangCu gõ tay (migration_v905).
   Mọi thứ còn lại y nguyên: vẫn phải chọn nhân viên + sản phẩm theo danh mục hợp đồng, vẫn vào thưởng SP. */
async function docDongSanLuong(pool, b, userId) {
  const lamLai = b.lamLaiMaCu === true || b.lamLaiMaCu === 'true' || b.lamLaiMaCu === 1 || b.lamLaiMaCu === '1';
  const maHangCu = String(b.maHangCu || '').trim().slice(0, 100);
  const dh = parseInt(b.donHangId, 10) || 0;
  let donHangId = dh;
  if (!donHangId && b.maDH) {
    const o = await getOrderByMaDH(pool, String(b.maDH));
    donHangId = o ? o.DonHangID : 0;
  }
  if (lamLai) {
    if (!(await sanLuongLenh.coCotMaHangCu(pool))) throw new Error('Chưa chạy migration_v905.sql — chưa ghi được dòng "Làm lại mã cũ" (thiếu cột SanLuongTheoLenh.MaHangCu).');
    if (!maHangCu) throw new Error('Đã tích "Làm lại mã cũ" thì phải nhập mã hàng.');
    donHangId = 0;   // cố ý bỏ lệnh: làm lại mã cũ không gắn lệnh SX nào
  }
  const nv = parseInt(b.nhanVienId, 10) || 0;
  const ten = String(b.tenSanPham || '').trim().slice(0, 150);
  const sl = Number(b.soLuong);
  if (!donHangId && !lamLai) throw new Error('Chưa chọn lệnh sản xuất (hoặc tích "Làm lại mã cũ" rồi nhập mã hàng).');
  if (!nv) throw new Error('Chưa chọn nhân viên.');
  if (!ten) throw new Error('Chưa chọn sản phẩm (theo danh mục hợp đồng).');
  if (!(sl > 0)) throw new Error('Số lượng phải > 0.');
  const ngay = chuoiNgayHoacHomNay(b.ngay);
  const hd = await sanLuongLenh.hopDongTaiNgay(pool, nv, ngay);
  const khop = hd.sanPham.find(x => sanLuongLenh.khoaTen(x.TenSanPham) === sanLuongLenh.khoaTen(ten));
  return { donHangId: lamLai ? null : donHangId, maHangCu: lamLai ? maHangCu : null,
    nv, ten: khop ? khop.TenSanPham : ten, sl, ngay, ghiChu: String(b.ghiChu || '').trim().slice(0, 255) || null, userId,
    canhBao: !hd.hopDongId ? 'Nhân viên chưa có hợp đồng hiệu lực tại ngày này — dòng ghi được nhưng 0 đồng.'
      : !coKieu(hd.kieuThuong, 'SanPham') ? `Hợp đồng của nhân viên không phải kiểu "Theo sản phẩm" (đang: ${hd.kieuThuong || 'Không'}) — bộ tính lương sẽ KHÔNG cộng thưởng này.`
      : !khop ? `"${ten}" không có trong danh mục sản phẩm của hợp đồng — 0 đồng cho tới khi thêm vào hợp đồng.` : null };
}

/* v9.67c (Nguyen 16/11: "Ghi sản lượng 1 lệnh thêm được nhiều dòng sản phẩm chọn từ list"): MỘT lệnh + MỘT người +
   MỘT ngày, NHIỀU dòng { tenSanPham, soLuong, ghiChu } trong b.rows. Không có rows ⇒ coi chính b là một dòng (client cũ).
   Kiểm hết các dòng TRƯỚC, sai một dòng là không ghi dòng nào; cùng tên SP lặp hai dòng ⇒ chặn (cộng gộp mới đúng). */
async function docCacDongSanLuong(pool, b, userId) {
  const ds = Array.isArray(b.rows) && b.rows.length ? b.rows : [b];
  const kq = [];
  const daCo = new Set();
  for (const r of ds) {
    const d = await docDongSanLuong(pool, { donHangId: b.donHangId, maDH: b.maDH, nhanVienId: b.nhanVienId, ngay: b.ngay,
      lamLaiMaCu: b.lamLaiMaCu, maHangCu: b.maHangCu,   // v9.81: cờ "làm lại mã cũ" dùng chung cho mọi dòng của lần ghi
      tenSanPham: r.tenSanPham, soLuong: r.soLuong, ghiChu: r.ghiChu }, userId);
    const k = sanLuongLenh.khoaTen(d.ten);
    if (daCo.has(k)) throw new Error(`Sản phẩm "${d.ten}" bị lặp hai dòng — gộp số lượng vào một dòng.`);
    daCo.add(k);
    kq.push(d);
  }
  return kq;
}
async function chenCacDongSanLuong(pool, ds, lyDo) {
  /* 🔴 v10.71 (Nguyen 7/12: chốt lương từng tháng, chọn "khoá luôn nguồn của tháng đó"): sản lượng là
     ĐẦU VÀO TIỀN của bảng lương — ghi thêm một dòng vào tháng đã chốt là tiền tháng đó đổi sau lưng
     người đã ký. Chặn Ở ĐÂY vì cả POST /sanluong lẫn POST /sanluong/cuatoi đều đi qua hàm này (một
     chỗ chặn, không phải hai). Chưa chạy migration_v927 ⇒ chanNeuChot không làm gì. */
  await chotLuong.chanNeuChotNhieuNgay(pool, (ds || []).map(d => d.ngay), 'ghi thêm sản lượng');
  const ids = [];
  const coMaCu = await sanLuongLenh.coCotMaHangCu(pool);   // v9.81: máy chưa chạy v905 vẫn ghi được dòng CÓ lệnh
  for (const d of ds) {
    const r = await pool.request().input('dh', sql.Int, d.donHangId || null).input('nv', sql.Int, d.nv).input('ten', sql.NVarChar(150), d.ten)
      .input('sl', sql.Decimal(12, 2), d.sl).input('ngay', sql.VarChar(10), d.ngay).input('gc', sql.NVarChar(255), d.ghiChu).input('u', sql.Int, d.userId)
      .input('mhc', sql.NVarChar(100), d.maHangCu || null)
      .query(`INSERT INTO SanLuongTheoLenh (DonHangID, NhanVienID, TenSanPham, SoLuong, Ngay, Nguon, GhiChu, NguoiTaoID${coMaCu ? ', MaHangCu' : ''})
              OUTPUT INSERTED.ID VALUES (@dh, @nv, @ten, @sl, CONVERT(date, @ngay, 23), N'Tay', @gc, @u${coMaCu ? ', @mhc' : ''})`);
    ids.push(r.recordset[0].ID);
  }
  if (ds.length) await bangLuongTuDong.danhDauTheoNgay(pool, ds[0].ngay, lyDo);
  const canhBao = [...new Set(ds.map(d => d.canhBao).filter(Boolean))];
  return { ids, soDong: ids.length, canhBao: canhBao.length ? canhBao.join(' ') : null };
}

router.post('/sanluong', requireAuth, requirePermission('QLSX', 'create'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await sanLuongLenh.coBang(pool))) return res.status(400).json({ success: false, message: SL_LENH_CHUA_MIGRATION });
    /* 🔴 v10.49 (Nguyen 3/12: *"chỗ nhân viên chỉ hiện nhân viên theo user của mình, không phải
       chọn"*). Màn hình đã bỏ ô chọn, nhưng LƯỚI THẬT phải ở máy chủ: ai KHÔNG được ghi hộ thì
       `nhanVienId` bị GHI ĐÈ bằng nhân viên của phiên, bất kể client gửi gì lên.
       "Được ghi hộ" = admin hoặc có chức năng QLSX/xemtatca — giữ nguyên đường quản lý ghi hộ.
       Chưa gắn hồ sơ nhân viên ⇒ 403 nói rõ, không để `docCacDongSanLuong` báo "Chưa chọn nhân viên". */
    const than = Object.assign({}, req.body || {});
    const duocGhiHo = !!(req.session.user.isAdmin || coQuyenChucNang(req.session.user, 'QLSX', 'xemtatca'));
    if (!duocGhiHo) {
      const nvToi = await nhanVienCuaPhien(pool, req);
      if (!nvToi) return res.status(403).json({ success: false, message: 'Tài khoản của bạn chưa được liên kết với hồ sơ nhân viên. Nhờ quản trị vào Quản lý User → sửa tài khoản → chọn "Liên kết nhân viên".' });
      than.nhanVienId = nvToi;
    }
    const ds = await docCacDongSanLuong(pool, than, req.session.user.userId);
    res.json({ success: true, data: await chenCacDongSanLuong(pool, ds, 'Ghi sản lượng theo lệnh SX') });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

router.put('/sanluong/:id', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await sanLuongLenh.coBang(pool))) return res.status(400).json({ success: false, message: SL_LENH_CHUA_MIGRATION });
    const id = parseInt(req.params.id, 10);
    const coMaCu = await sanLuongLenh.coCotMaHangCu(pool);   // v9.81
    const cu = (await pool.request().input('id', sql.Int, id)
      .query(`SELECT ID, DonHangID, Nguon, CONVERT(varchar(10), Ngay, 23) AS Ngay${coMaCu ? ', MaHangCu' : ''} FROM SanLuongTheoLenh WHERE ID = @id`)).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không thấy dòng sản lượng.' });
    if (cu.Nguon === 'MayMau') return res.status(409).json({ success: false, message: 'Dòng may mẫu là tự động — sửa ở ô "Nhân viên may mẫu" của lệnh (Danh sách lệnh SX → Sửa).' });
    /* v9.81: client cũ không gửi cờ ⇒ giữ nguyên trạng thái của dòng (đang làm lại mã cũ thì vẫn là làm lại). */
    const b = Object.assign({ donHangId: cu.DonHangID, lamLaiMaCu: !cu.DonHangID, maHangCu: cu.MaHangCu }, req.body || {});
    const d = await docDongSanLuong(pool, b, req.session.user.userId);
    /* v10.71: chặn CẢ HAI tháng — tháng dòng đang nằm (số của nó sẽ mất) và tháng định chuyển sang
       (số của tháng kia sẽ tăng). Chặn một bên là vẫn chuyển được tiền ra/vào tháng đã chốt. */
    await chotLuong.chanNeuChotNhieuNgay(pool, [cu.Ngay, d.ngay], 'sửa sản lượng');
    await pool.request().input('id', sql.Int, id).input('dh', sql.Int, d.donHangId || null).input('nv', sql.Int, d.nv).input('ten', sql.NVarChar(150), d.ten)
      .input('sl', sql.Decimal(12, 2), d.sl).input('ngay', sql.VarChar(10), d.ngay).input('gc', sql.NVarChar(255), d.ghiChu)
      .input('mhc', sql.NVarChar(100), d.maHangCu || null)
      .query(`UPDATE SanLuongTheoLenh SET DonHangID = @dh, NhanVienID = @nv, TenSanPham = @ten, SoLuong = @sl,
              Ngay = CONVERT(date, @ngay, 23), GhiChu = @gc${coMaCu ? ', MaHangCu = @mhc' : ''}, UpdatedAt = SYSDATETIME() WHERE ID = @id`);
    if (cu.Ngay !== d.ngay) await bangLuongTuDong.danhDauTheoNgay(pool, cu.Ngay, 'Sửa sản lượng theo lệnh SX');
    await bangLuongTuDong.danhDauTheoNgay(pool, d.ngay, 'Sửa sản lượng theo lệnh SX');
    res.json({ success: true, data: { canhBao: d.canhBao } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ------------------------------------------------------------------------------------------------
   v9.67b — TỰ PHỤC VỤ: nhân viên ghi SẢN LƯỢNG CỦA CHÍNH MÌNH (Nguyen 16/11: "Sản lượng theo lệnh gán với nhân
   viên luôn, nghĩa là tự cập nhật cho mình. Khi nhân viên ký hợp đồng theo sản phẩm thì sẽ hiện ở chức năng này").
   requireAuth + ChucNang MYPAY/sanluongcuatoi (migration_v895, mặc định tick — Quản trị → Phân quyền CẤM được cho
   nhóm/người): người = Users.NhanVienID của phiên, KHÔNG nhận nhanVienId từ client.
   Hợp đồng hiệu lực không phải kiểu 'SanPham' ⇒ theoSanPham:false, màn hình không vẽ mục này. Chỉ dòng Nguon='Tay'
   của chính mình mới sửa/xóa được. Đường dẫn 3 đoạn (/sanluong/cuatoi/:id) không đụng /sanluong/:id (2 đoạn).
   ------------------------------------------------------------------------------------------------ */
async function nhanVienCuaPhien(pool, req) {
  const u = (await pool.request().input('uid', sql.Int, req.session.user.userId).query('SELECT NhanVienID FROM Users WHERE UserID = @uid')).recordset[0];
  return u && u.NhanVienID ? Number(u.NhanVienID) : null;
}
router.get('/sanluong/cuatoi', requireAuth, requireChucNang('MYPAY', 'sanluongcuatoi', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const nv = await nhanVienCuaPhien(pool, req);
    if (!nv) return res.json({ success: true, data: { linked: false, theoSanPham: false, rows: [] } });
    if (!(await sanLuongLenh.coBang(pool))) return res.json({ success: true, data: { linked: true, theoSanPham: false, chuaMigration: true, rows: [] } });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const cuoi = `${nam}-${String(thang).padStart(2, '0')}-${new Date(nam, thang, 0).getDate()}`;
    const hd = await sanLuongLenh.hopDongTaiNgay(pool, nv, cuoi);
    const theoSanPham = coKieu(hd.kieuThuong, 'SanPham');   // v9.73: 'KPI,SanPham' cũng là theo sản phẩm
    const coMaCu = await sanLuongLenh.coCotMaHangCu(pool);   // v9.81
    const rows = (await pool.request().input('nv', sql.Int, nv).input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT s.ID, s.DonHangID, d.MaDH, d.TenSanPham AS TenSPLenh, d.MaSanPham, s.TenSanPham, s.SoLuong,
             CONVERT(varchar(10), s.Ngay, 23) AS Ngay, s.Nguon, s.GhiChu,
             ${coMaCu ? 's.MaHangCu' : "CAST(NULL AS NVARCHAR(100)) AS MaHangCu"},
             ${COT_ANH_SAN_LUONG('d')}
      FROM SanLuongTheoLenh s LEFT JOIN DonHangSanXuat d ON d.DonHangID = s.DonHangID
      WHERE s.NhanVienID = @nv AND YEAR(s.Ngay) = @n AND MONTH(s.Ngay) = @t
      ORDER BY s.Ngay DESC, s.ID DESC`)).recordset;
    await ganMaRapSanLuong(pool, rows);
    const o = (await sanLuongLenh.thuongTheoThang(pool, nam, thang)).get(nv);
    rows.forEach(r => {
      const d = o && o.dong.find(x => sanLuongLenh.khoaTen(x.TenSanPham) === sanLuongLenh.khoaTen(r.TenSanPham));
      r.DonGia = d ? d.DonGia : 0; r.khop = !!(d && d.khop); r.ThanhTien = Math.round((Number(r.SoLuong) || 0) * r.DonGia);
    });
    res.json({ success: true, data: { linked: true, theoSanPham, kieuThuong: hd.kieuThuong, sanPham: hd.sanPham, nam, thang, rows, tong: o ? o.tien : 0 } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.get('/sanluong/cuatoi/lenh', requireAuth, requireChucNang('MYPAY', 'sanluongcuatoi', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const nv = await nhanVienCuaPhien(pool, req);
    if (!nv) return res.status(403).json({ success: false, message: 'Tài khoản chưa liên kết nhân viên.' });
    /* v9.70: loại lệnh CHÍNH MÌNH đã ghi; đang sửa thì giữ lệnh đó (giu). */
    res.json({ success: true, data: await timLenhChuaGhi(pool, req.query.q, nv, req.query.giu) });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.post('/sanluong/cuatoi', requireAuth, requireChucNang('MYPAY', 'sanluongcuatoi'), async (req, res) => {
  try {
    const pool = await getPool();
    const nv = await nhanVienCuaPhien(pool, req);
    if (!nv) return res.status(403).json({ success: false, message: 'Tài khoản chưa liên kết nhân viên.' });
    if (!(await sanLuongLenh.coBang(pool))) return res.status(400).json({ success: false, message: SL_LENH_CHUA_MIGRATION });
    const ds = await docCacDongSanLuong(pool, Object.assign({}, req.body || {}, { nhanVienId: nv }), req.session.user.userId);
    const hd = await sanLuongLenh.hopDongTaiNgay(pool, nv, ds[0].ngay);
    if (!coKieu(hd.kieuThuong, 'SanPham')) return res.status(409).json({ success: false, message: 'Hợp đồng của bạn tại ngày này không phải kiểu "Theo sản phẩm" — không ghi được sản lượng.' });
    res.json({ success: true, data: await chenCacDongSanLuong(pool, ds, 'Nhân viên tự ghi sản lượng theo lệnh SX') });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
async function dongCuaToi(pool, req, res) {
  const nv = await nhanVienCuaPhien(pool, req);
  if (!nv) { res.status(403).json({ success: false, message: 'Tài khoản chưa liên kết nhân viên.' }); return null; }
  const id = parseInt(req.params.id, 10);
  const cu = (await pool.request().input('id', sql.Int, id)
    .query("SELECT ID, DonHangID, NhanVienID, Nguon, CONVERT(varchar(10), Ngay, 23) AS Ngay FROM SanLuongTheoLenh WHERE ID = @id")).recordset[0];
  if (!cu || Number(cu.NhanVienID) !== nv) { res.status(404).json({ success: false, message: 'Không thấy dòng sản lượng của bạn.' }); return null; }
  if (cu.Nguon === 'MayMau') { res.status(409).json({ success: false, message: 'Dòng may mẫu do lệnh sản xuất ghi tự động — không sửa ở đây.' }); return null; }
  return { nv, cu };
}
router.put('/sanluong/cuatoi/:id', requireAuth, requireChucNang('MYPAY', 'sanluongcuatoi'), async (req, res) => {
  try {
    const pool = await getPool();
    const x = await dongCuaToi(pool, req, res);
    if (!x) return;
    const d = await docDongSanLuong(pool, Object.assign({ donHangId: x.cu.DonHangID }, req.body || {}, { nhanVienId: x.nv }), req.session.user.userId);
    await chotLuong.chanNeuChotNhieuNgay(pool, [x.cu.Ngay, d.ngay], 'sửa sản lượng');   // v10.71
    await pool.request().input('id', sql.Int, x.cu.ID).input('dh', sql.Int, d.donHangId).input('ten', sql.NVarChar(150), d.ten)
      .input('sl', sql.Decimal(12, 2), d.sl).input('ngay', sql.VarChar(10), d.ngay).input('gc', sql.NVarChar(255), d.ghiChu)
      .query(`UPDATE SanLuongTheoLenh SET DonHangID = @dh, TenSanPham = @ten, SoLuong = @sl, Ngay = CONVERT(date, @ngay, 23), GhiChu = @gc, UpdatedAt = SYSDATETIME() WHERE ID = @id`);
    if (x.cu.Ngay !== d.ngay) await bangLuongTuDong.danhDauTheoNgay(pool, x.cu.Ngay, 'Nhân viên sửa sản lượng theo lệnh SX');
    await bangLuongTuDong.danhDauTheoNgay(pool, d.ngay, 'Nhân viên sửa sản lượng theo lệnh SX');
    res.json({ success: true, data: { canhBao: d.canhBao } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/sanluong/cuatoi/:id', requireAuth, requireChucNang('MYPAY', 'sanluongcuatoi'), async (req, res) => {
  try {
    const pool = await getPool();
    const x = await dongCuaToi(pool, req, res);
    if (!x) return;
    await chotLuong.chanNeuChot(pool, x.cu.Ngay, 'xoá sản lượng');   // v10.71
    await pool.request().input('id', sql.Int, x.cu.ID).query('DELETE FROM SanLuongTheoLenh WHERE ID = @id');
    await bangLuongTuDong.danhDauTheoNgay(pool, x.cu.Ngay, 'Nhân viên xóa sản lượng theo lệnh SX');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ================================================================================================
   🔴 v9.90 — THỢ MAY TỰ GHI CÔNG ĐOẠN MAY CỦA MÌNH (Nguyen 23/11)

   Nguyen: *"Công đoạn may phần cập nhật nhân viên và số lượng có thể cho nhân viên tự nhập khi phân
   quyền... hoặc nhân viên thuộc bộ phận may nhập công đoạn của mình. Khi nhân viên tự nhập thì chỉ
   hiện ra chọn công đoạn và điền số lượng. Để cả 2 cách cập nhật."* — chốt tiếp: *"chỉ cần thuộc bộ
   phận May, nhưng chỉ nhìn thấy của mình không thấy của người khác. Thêm tick quyền cho người khác
   như tổ trưởng nhìn thấy hết của mọi người."*

   HAI ĐƯỜNG GHI, CÙNG MỘT BẢNG `PhanCongMay` — cố ý để lương khoán may chỉ có MỘT nguồn:
     ① Quản lý ghi hộ: QLSX › Ghi tiến độ › May (POST /orders/:maDH/giaoviecmay) — GIỮ NGUYÊN.
     ② Thợ may tự ghi: các route dưới đây. NhanVienID ÉP = người đang đăng nhập, KHÔNG nhận từ
        client — y như luật đã dùng ở /sanluong/cuatoi.

   AI VÀO ĐƯỢC: không cần tick quyền gì — chỉ cần hồ sơ nhân viên thuộc BỘ PHẬN MAY (laBoPhanMay).
   AI THẤY HẾT: tick chức năng 'MYPAY/congdoanmaytatca' (MacDinhCho = 0 ⇒ mặc định TẮT, xem
   migration_v907.sql). Dùng coQuyenChucNang() — hàm opt-in: KHÔNG có dòng cấu hình = KHÔNG có
   quyền, ngược hẳn requireChucNang (thiếu cấu hình = cho qua). Ở đây phải là opt-in, vì "thấy số
   của người khác" mà mặc định bật cho mọi người là lộ lương chéo.
   ------------------------------------------------------------------------------------------------ */
/* 🔴 v10.49 — LUẬT "bộ phận May" nay nằm ở MỘT chỗ: `utils/boPhanMay.js`.
   Trước đó file này và `routes/payroll.js` có hai luật khác nhau (khớp theo TỪ vs. bằng nhau tuyệt
   đối) nên cùng một thợ, màn này cho tự ghi mà màn kia ẩn mục đi. Đừng khai lại luật ở đây. */
const { BO_PHAN_MAY, laTenBoPhanMay, boPhanCuaNhanVien, lyDoKhongPhaiMay } = require('../utils/boPhanMay');
async function thoMayCuaPhien(pool, req) {
  const nv = await nhanVienCuaPhien(pool, req);
  if (!nv) return { nv: null, laBoPhanMay: false, tenBoPhan: '', lyDo: 'Tài khoản của bạn chưa được liên kết với hồ sơ nhân viên. Nhờ quản trị vào Quản lý User → sửa tài khoản → chọn "Liên kết nhân viên".' };
  const bp = await boPhanCuaNhanVien(pool, nv);
  return {
    nv, hoTen: bp.hoTen, tenBoPhan: bp.tenBoPhan, laBoPhanMay: bp.laBoPhanMay,
    lyDo: lyDoKhongPhaiMay(bp)
  };
}
/* Chặn ở MỘT chỗ, mọi route ghi/đọc đều đi qua — nói rõ bộ phận đang khai để quản trị sửa được ngay,
   thay vì câu "không có quyền" chung chung (xem feedback_qlnoibo_an_nut_khong_noi_ly_do). */
async function chanNeuKhongPhaiThoMay(pool, req, res, choXem) {
  const t = await thoMayCuaPhien(pool, req);
  if (!t.nv) { res.status(403).json({ success: false, message: 'Tài khoản chưa liên kết hồ sơ nhân viên — nhờ quản trị gán nhân viên cho tài khoản này.' }); return null; }
  /* v9.96: `choXem` = route chỉ ĐỌC ⇒ tổ trưởng có tick congdoanmaytatca vào được dù không thuộc bộ
     phận May. Route GHI vẫn đòi đúng bộ phận May (trừ khi là tổ trưởng sửa dòng — xem dongMayDuocSua). */
  if (choXem && MAY_XEM_TAT_CA(req)) return t;
  if (!t.laBoPhanMay) {
    res.status(403).json({ success: false, message: `Chỉ nhân viên thuộc bộ phận "${BO_PHAN_MAY}" mới tự ghi công đoạn may. Hồ sơ của bạn đang thuộc bộ phận "${t.tenBoPhan || '(chưa khai)'}".` });
    return null;
  }
  return t;
}
const MAY_XEM_TAT_CA = (req) => coQuyenChucNang(req.session.user, 'MYPAY', 'congdoanmaytatca');

/* ================================================================================================
   🔴 v9.94 — ĐỦ SỐ THEO BÀN CẮT THÌ TỰ CHUYỂN CÔNG ĐOẠN (Nguyen 23/11)

   *"Khi cập nhật số lượng và các công đoạn đã tạo đơn giá. Nếu đủ số lượng theo bàn cắt tự chuyển
   công đoạn."*

   ĐIỀU KIỆN (phải đủ CẢ BỐN, thiếu một là không chuyển):
     ① Lệnh ĐANG ĐỨNG ở công đoạn May (không kéo con trỏ của lệnh đã đi xa hơn — luật v5.48).
     ② Tổng bàn cắt > 0 (chưa ghi sổ cắt thì không có mốc nào để nói là "đủ").
     ③ Lệnh có khai ít nhất MỘT công đoạn may trong bảng đơn giá.
     ④ MỌI công đoạn đã khai đơn giá đều có tổng SL ghi >= tổng bàn cắt.

   🔴 HAI ĐIỀU PHẢI BIẾT TRƯỚC KHI DÙNG:
   · Chuyển xong, lệnh BIẾN MẤT khỏi danh sách của thợ may (danh sách lọc theo CongDoanHienTaiID).
     Gõ nhầm 1000 thay vì 100 là cả tổ hết ghi tiếp được — nhưng gate "vượt tổng bàn cắt" ở POST đã
     chặn trước nên ca này rất khó xảy ra. Muốn kéo lại: quản lý ghi tiến độ công đoạn May như cũ.
   · Đường "Gửi" của quản lý ghi kèm SL LŨY KẾ THEO MÀU (TienDoChiTietMau) — số mà Đóng gói / Kho
     nhập / báo cáo đọc. Tự chuyển mà bỏ trống phần đó thì khâu sau thấy May = 0. Nên ở đây ghi
     luôn, lấy ĐÚNG số cắt theo màu (getStageActualQtyByColor của công đoạn CAT): điều kiện ④ nói
     May đã làm đủ bằng tổng cắt, nên theo màu cũng chính là số cắt theo màu — KHÔNG tự chia tỉ lệ,
     không bịa số. Và CHỈ ghi khi công đoạn May CHƯA có dòng nào: quản lý đã nhập tay thì giữ của họ.
   ================================================================================================ */
async function mayDaDuTheoBanCat(pool, donHangId, tongCat) {
  if (!(tongCat > 0)) return false;
  const ds = (await pool.request().input('dh', sql.Int, donHangId).query(`
    SELECT g.ID, ISNULL(SUM(p.SoLuong), 0) AS DaMay
    FROM DonHangDonGiaCongDoanMay g
    LEFT JOIN PhanCongMay p ON p.DonGiaCongDoanMayID = g.ID
    WHERE g.DonHangID = @dh
      -- cùng bộ lọc "bản đơn giá đầu tiên" (v5.56) với ô chọn công đoạn, kẻo đếm nhầm sang bản khác
      AND ISNULL(g.TenPhieu, N'') = (SELECT MIN(ISNULL(x.TenPhieu, N'')) FROM DonHangDonGiaCongDoanMay x WHERE x.DonHangID = @dh)
    GROUP BY g.ID`)).recordset;
  if (!ds.length) return false;                       // ③ chưa khai công đoạn nào
  return ds.every(x => Number(x.DaMay) >= tongCat);   // ④
}
async function tuChuyenKhoiCongDoanMay(pool, order, userId, tongCat) {
  const stages = (await pool.request().query(
    'SELECT StageID, MaCongDoan, TenCongDoan FROM CongDoanSanXuat ORDER BY ThuTu')).recordset;
  const iMay = stages.findIndex(s => s.MaCongDoan === 'MAY');
  if (iMay < 0) return null;
  const mayStage = stages[iMay];
  if (Number(order.CongDoanHienTaiID) !== Number(mayStage.StageID)) return null;   // ①
  if (!(await mayDaDuTheoBanCat(pool, order.DonHangID, tongCat))) return null;

  const sau = stages[iMay + 1] || null;               // null = May là công đoạn cuối (hiếm)
  /* Ghi SL lũy kế theo màu cho công đoạn May nếu chưa có dòng nào — xem khối ghi chú ở trên. */
  const idsMay = await effectiveTienDoIds(pool, order.DonHangID, mayStage.StageID);
  const daCoMau = idsMay.length
    ? Number((await pool.request().query(
        `SELECT COUNT(*) AS c FROM TienDoChiTietMau WHERE TienDoID IN (${idsMay.join(',')})`)).recordset[0].c) || 0
    : 0;
  if (!daCoMau) {
    const theoMau = await getStageActualQtyByColor(pool, order.DonHangID, await getCatStageId(pool));
    const cacMau = Object.keys(theoMau || {});
    if (cacMau.length) {
      const tienDoId = (await pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('StageID', sql.Int, mayStage.StageID)
        .input('NguoiCapNhatID', sql.Int, userId)
        .input('GhiChu', sql.NVarChar, 'Tự chốt công đoạn May: đã đủ số theo bàn cắt (thợ may tự ghi)')
        .query(`INSERT INTO TienDoSanXuat (DonHangID, NgayGhiNhan, StageID, NguoiCapNhatID, GhiChu)
                OUTPUT INSERTED.TienDoID
                VALUES (@DonHangID, CAST(GETDATE() AS date), @StageID, @NguoiCapNhatID, @GhiChu)`)).recordset[0].TienDoID;
      for (const m of cacMau) {
        await pool.request().input('td', sql.Int, tienDoId).input('ms', sql.Int, Number(m))
          .input('sl', sql.Decimal(18, 2), Number(theoMau[m]) || 0)
          .query('INSERT INTO TienDoChiTietMau (TienDoID, MauSacID, SoLuongLuyKe) VALUES (@td, @ms, @sl)');
      }
    }
  }
  const lenStages = stages.length;
  await pool.request()
    .input('id', sql.Int, order.DonHangID)
    .input('StageID', sql.Int, sau ? sau.StageID : null)
    .input('Percent', sql.Int, sau ? Math.round(((iMay + 1) / lenStages) * 100) : 100)
    .input('TrangThai', sql.NVarChar, sau ? 'Đang sản xuất' : 'Hoàn thành')
    .query(`UPDATE DonHangSanXuat SET CongDoanHienTaiID=@StageID, PhanTramHoanThanh=@Percent,
                   TrangThai=@TrangThai, UpdatedAt=SYSDATETIME() WHERE DonHangID=@id`);
  console.log(`[v9.94] Lenh ${order.MaDH}: May da du ${tongCat} theo ban cat -> tu chuyen sang ${sau ? sau.MaCongDoan : 'HOAN THANH'} (user ${userId}).`);
  /* Báo cho người của công đoạn sau — y như đường "Gửi". Lỗi gửi thông báo KHÔNG được làm hỏng
     việc đã ghi (cùng cách xử lý với POST /tiendo). */
  if (sau) {
    try { await notifyStageUsers(pool, { stageId: sau.StageID, stageName: sau.TenCongDoan, order, excludeUserId: userId }); }
    catch (e) { console.warn('[v9.94] khong gui duoc thong bao cong doan sau:', e.message); }
  }
  return { tu: mayStage.TenCongDoan, den: sau ? sau.TenCongDoan : null, tongCat };
}

/* Danh sách công đoạn may ĐÃ GHI — mặc định CHỈ của mình; có tick 'congdoanmaytatca' thì thấy hết. */
router.get('/congdoanmay/cuatoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const t = await thoMayCuaPhien(pool, req);
    const tatCa = MAY_XEM_TAT_CA(req);
    /* v9.93: KHÔNG trả về "rỗng không lý do" nữa — luôn kèm lyDo để màn hình nói ra. */
    if (!t.nv) return res.json({ success: true, data: { linked: false, laBoPhanMay: false, xemTatCa: tatCa, lyDo: t.lyDo, rows: [] } });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const rows = (await pool.request().input('nv', sql.Int, t.nv).input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT p.ID, p.SoLuong, p.NhanVienID, nv.HoTen,
             d.MaDH, d.TenSanPham, dg.TenCongDoan, dg.ThanhTien AS DonGia,
             CONVERT(varchar(10), td.NgayGhiNhan, 23) AS Ngay
      FROM PhanCongMay p
      JOIN TienDoSanXuat td ON td.TienDoID = p.TienDoID
      JOIN DonHangSanXuat d ON d.DonHangID = td.DonHangID
      LEFT JOIN NhanVien nv ON nv.NhanVienID = p.NhanVienID
      LEFT JOIN DonHangDonGiaCongDoanMay dg ON dg.ID = p.DonGiaCongDoanMayID
      WHERE YEAR(td.NgayGhiNhan) = @n AND MONTH(td.NgayGhiNhan) = @t
        ${tatCa ? '' : 'AND p.NhanVienID = @nv'}
      ORDER BY td.NgayGhiNhan DESC, p.ID DESC`)).recordset;
    rows.forEach(r => { r.ThanhTien = Math.round((Number(r.SoLuong) || 0) * (Number(r.DonGia) || 0)); r.cuaToi = Number(r.NhanVienID) === t.nv; });
    res.json({
      success: true,
      data: {
        linked: true, laBoPhanMay: t.laBoPhanMay, tenBoPhan: t.tenBoPhan, hoTen: t.hoTen,
        lyDo: t.lyDo, xemTatCa: tatCa,
        nam, thang, rows, tong: rows.reduce((s, r) => s + (r.cuaToi || tatCa ? r.ThanhTien : 0), 0)
      }
    });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* 🔴 v9.93 (Nguyen 23/11: "mọi nhân viên bộ phận may KHI CÓ LỆNH Ở CÔNG ĐOẠN MAY sẽ hiện ra đó"):
   KHÔNG bắt thợ may gõ tìm lệnh nữa — tự liệt kê lệnh ĐANG ĐỨNG ở công đoạn May.
   Kèm luôn TỔNG SL CẮT (màu chính) và SL MAY ĐÃ GHI của cả tổ, để đối chiếu ngay trên danh sách
   ("Vẫn so sánh số lượng với tổng bàn cắt như hiện tại").

   🔴 Tổng SL cắt lấy bằng getCatMauList() — ĐÚNG hàm mà màn Ghi tiến độ đang dùng để tính
   slCatTongChinh. Tự viết một câu SUM khác ở đây là hai màn ra hai con số, và đây là họ bẫy đã
   sai 3 lần (xem khối ghi chú Ri/hệ số ở đầu file). */
router.get('/congdoanmay/cuatoi/lenhmay', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await chanNeuKhongPhaiThoMay(pool, req, res, true))) return;   // v9.96: route ĐỌC, tổ trưởng cũng vào được
    const stage = (await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan = 'MAY'")).recordset[0];
    if (!stage) return res.status(400).json({ success: false, message: 'Hệ thống chưa khai công đoạn MAY.' });
    /* 🔴 v9.96 — Nguyen 23/11: *"Công nhân bộ phận May vẫn chưa thấy danh sách lệnh thuộc công đoạn may"*.
       Nguyên nhân: v9.93 lọc CỨNG `CongDoanHienTaiID = MAY`. Nhưng v9.94 vừa thêm luật TỰ CHUYỂN —
       lệnh may đủ là rời May ngay; và nhiều lệnh thực tế đã bị đẩy qua khâu sau trong khi thợ may
       vẫn còn phải ghi. Kết quả: danh sách rỗng, màn hình trông như hỏng.
       Nay lấy RỘNG hơn: mọi lệnh **đã khai đơn giá công đoạn may** và **chưa Hoàn thành**. Lệnh nào
       đang ĐỨNG ở May thì gắn cờ `DangOMay` và xếp LÊN ĐẦU — người dùng vẫn phân biệt được ngay.
       + Mã rập và ẢNH sản phẩm (Nguyen: "Thêm mã rập và hình ảnh") — ảnh dùng COT_ANH_SAN_LUONG,
       đúng bản công thức ảnh lệnh mà Sản lượng / Lương CTV đang dùng, không tự ghép lại. */
    const ds = (await pool.request().input('st', sql.Int, stage.StageID).query(`
      SELECT TOP 100 d.DonHangID, d.MaDH, d.TenSanPham, d.MaSanPham,
             CONVERT(varchar(10), d.NgayDat, 23) AS NgayDat,
             CONVERT(varchar(10), d.NgayGiaoDuKien, 23) AS NgayGiao,
             CASE WHEN d.CongDoanHienTaiID = @st THEN 1 ELSE 0 END AS DangOMay,
             cd.TenCongDoan AS CongDoanHienTai,
             ${COT_ANH_SAN_LUONG('d')},
             (SELECT COUNT(*) FROM DonHangDonGiaCongDoanMay g WHERE g.DonHangID = d.DonHangID) AS SoCongDoan
      FROM DonHangSanXuat d
      LEFT JOIN CongDoanSanXuat cd ON cd.StageID = d.CongDoanHienTaiID
      WHERE ISNULL(d.TrangThai, N'') <> N'Hoàn thành'
        AND EXISTS (SELECT 1 FROM DonHangDonGiaCongDoanMay g WHERE g.DonHangID = d.DonHangID)
      ORDER BY CASE WHEN d.CongDoanHienTaiID = @st THEN 0 ELSE 1 END, d.NgayGiaoDuKien, d.DonHangID DESC`)).recordset;
    /* 🔴 v9.97 (Nguyen 23/11: "số lượng so TỪNG CÔNG ĐOẠN chứ không so cả lệnh"):
       gom theo (lệnh × CÔNG ĐOẠN), không gom cả lệnh. Bản v9.96 cộng mọi công đoạn vào một số rồi
       đem trừ tổng bàn cắt ⇒ ra "còn lại −5964" vô nghĩa (lệnh 5 công đoạn thì tổng ghi đương nhiên
       gấp ~5 lần bàn cắt). Nay mỗi công đoạn so riêng, và trả về DANH SÁCH CÔNG ĐOẠN CÒN THIẾU. */
    const dsId = ds.map(o => o.DonHangID);
    const theoCD = new Map();   // DonHangID -> [{ten, daMay}]
    const dong = new Map();     // DonHangID -> tổng mọi công đoạn (chỉ để hiển thị, KHÔNG đem so)
    if (dsId.length) {
      (await pool.request().query(`
        SELECT g.DonHangID, g.TenCongDoan, ISNULL(SUM(p.SoLuong), 0) AS DaMay
        FROM DonHangDonGiaCongDoanMay g
        LEFT JOIN PhanCongMay p ON p.DonGiaCongDoanMayID = g.ID
        WHERE g.DonHangID IN (${dsId.map(x => Number(x)).join(',')})
          AND ISNULL(g.TenPhieu, N'') = (SELECT MIN(ISNULL(x.TenPhieu, N'')) FROM DonHangDonGiaCongDoanMay x WHERE x.DonHangID = g.DonHangID)
        GROUP BY g.DonHangID, g.TenCongDoan, g.ThuTu, g.ID
        ORDER BY g.DonHangID, g.ThuTu, g.ID`)).recordset.forEach(r => {
        const k = String(r.DonHangID);
        if (!theoCD.has(k)) theoCD.set(k, []);
        theoCD.get(k).push({ ten: r.TenCongDoan, daMay: Number(r.DaMay) || 0 });
        dong.set(k, (dong.get(k) || 0) + (Number(r.DaMay) || 0));
      });
    }
    const mrMap = await maRapTheoDon(pool);
    for (const o of ds) {
      /* 🔴 Dùng getTongSLCatForOrder — hàm SẴN CÓ, nó tự lấy StageID của 'CAT' rồi mới gọi
         getCatMauList. Bản v9.93 đầu tiên của tôi gọi getCatMauList(pool, id) THIẾU stageId ⇒
         effectiveTienDoIds nhận undefined, số cắt sai/rỗng. Đây cũng là hàm mà gate "chưa đủ số"
         của Kho nhập/QC/Đóng gói đang dùng ⇒ mọi nơi so cùng một mốc. */
      o.TongSLCat = await getTongSLCatForOrder(pool, o.DonHangID);
      o.DaMayCaTo = dong.get(String(o.DonHangID)) || 0;
      o.MaRap = mrMap[o.DonHangID] || '';
      /* v9.97: CÒN THIẾU theo TỪNG công đoạn — màn hình đổ thẳng vào cột Ghi chú
         ("Chưa đủ hiện cột ghi chú ghi công đoạn nào thiếu bao nhiêu cái"). */
      const cds = theoCD.get(String(o.DonHangID)) || [];
      o.SoCongDoan = cds.length;
      /* v9.98: trả về SL ĐÃ MAY CỦA TỪNG CÔNG ĐOẠN (Nguyen: "Cột đã may ghi rõ số lượng từng công
         đoạn, ko ghi tổng") — con số tổng chỉ gây hiểu nhầm vì nó cộng chéo các công đoạn. */
      o.CongDoan = cds.map(c => ({ ten: c.ten, daMay: c.daMay }));
      o.Thieu = o.TongSLCat > 0
        ? cds.filter(c => c.daMay < o.TongSLCat).map(c => ({ ten: c.ten, thieu: o.TongSLCat - c.daMay }))
        : [];
      o.DuHet = o.TongSLCat > 0 && cds.length > 0 && o.Thieu.length === 0;
    }
    res.json({ success: true, data: ds });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* 🔴 v9.95 (Nguyen 23/11: "Người khác cùng bộ phận may nhìn được số lượng của người khác từng công
   đoạn"): MỌI thợ may xem được, KHÔNG cần tick nữa. Tick MYPAY/congdoanmaytatca từ nay chỉ còn một
   tác dụng: cho phép SỬA/XÓA dòng của người khác (tổ trưởng).
   Trả kèm cờ `suaDuoc` cho từng dòng để màn hình không phải tự đoán luật. */
router.get('/congdoanmay/lenh/:maDH/moinguoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const t = await chanNeuKhongPhaiThoMay(pool, req, res, true);   // v9.96: route ĐỌC
    if (!t) return;
    const order = await getOrderByMaDH(pool, String(req.params.maDH || '').trim());
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy lệnh sản xuất.' });
    const conOMay = await lenhConODangCongDoanMay(pool, order);
    const toTruong = MAY_XEM_TAT_CA(req);
    const rows = (await pool.request().input('dh', sql.Int, order.DonHangID).query(`
      SELECT p.ID, p.SoLuong, p.NhanVienID, nv.HoTen, dg.ID AS CongDoanID, dg.TenCongDoan,
             dg.ThanhTien AS DonGia, dg.ThuTu AS ThuTuCD,
             CONVERT(varchar(10), td.NgayGhiNhan, 23) AS Ngay
      FROM PhanCongMay p
      JOIN TienDoSanXuat td ON td.TienDoID = p.TienDoID
      LEFT JOIN NhanVien nv ON nv.NhanVienID = p.NhanVienID
      LEFT JOIN DonHangDonGiaCongDoanMay dg ON dg.ID = p.DonGiaCongDoanMayID
      WHERE td.DonHangID = @dh
      ORDER BY dg.ThuTu, dg.ID, nv.HoTen, td.NgayGhiNhan, p.ID`)).recordset;
    rows.forEach(r => {
      r.ThanhTien = Math.round((Number(r.SoLuong) || 0) * (Number(r.DonGia) || 0));
      r.cuaToi = Number(r.NhanVienID) === t.nv;
      /* Sửa được khi: lệnh CÒN ở công đoạn May, VÀ (dòng của mình HOẶC mình là tổ trưởng). */
      r.suaDuoc = conOMay && (r.cuaToi || toTruong);
    });
    res.json({
      success: true,
      data: {
        maDH: order.MaDH, tenSanPham: order.TenSanPham,
        tongSLCat: await getTongSLCatForOrder(pool, order.DonHangID),
        conOMay, toTruong, nvToi: t.nv, rows
      }
    });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* Ô chọn CÔNG ĐOẠN của một lệnh. Dùng ĐÚNG câu lọc "bản đầu tiên" của GET /orders/:maDH/dongiacongdoanmay
   (v5.56) — hai nơi lệch nhau thì thợ may và quản lý nhìn thấy hai danh sách công đoạn khác nhau. */
router.get('/congdoanmay/cuatoi/congdoan', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await chanNeuKhongPhaiThoMay(pool, req, res))) return;
    const order = await getOrderByMaDH(pool, String(req.query.maDH || '').trim());
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy lệnh sản xuất.' });
    /* v9.95: kèm SL ĐÃ GHI của cả tổ cho TỪNG công đoạn + tổng bàn cắt, để form cảnh báo NGAY LÚC
       GÕ (Nguyen: "quá bàn cắt theo từng công đoạn cảnh báo luôn khi người cuối cùng nhập, không
       cho đi"). Máy chủ vẫn chặn 409 — cảnh báo sớm chỉ để người nhập khỏi gõ xong mới biết. */
    const r = await pool.request().input('id', sql.Int, order.DonHangID).query(`
      SELECT g.ID, g.TenCongDoan, g.GiayGio, g.ThanhTien, ISNULL(SUM(p.SoLuong), 0) AS DaMay
      FROM DonHangDonGiaCongDoanMay g
      LEFT JOIN PhanCongMay p ON p.DonGiaCongDoanMayID = g.ID
      WHERE g.DonHangID = @id
        AND ISNULL(g.TenPhieu, N'') = (SELECT MIN(ISNULL(x.TenPhieu, N'')) FROM DonHangDonGiaCongDoanMay x WHERE x.DonHangID = @id)
      GROUP BY g.ID, g.TenCongDoan, g.GiayGio, g.ThanhTien, g.ThuTu
      ORDER BY g.ThuTu, g.ID`);
    res.json({ success: true, data: r.recordset, tongSLCat: await getTongSLCatForOrder(pool, order.DonHangID) });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

router.post('/congdoanmay/cuatoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const t = await chanNeuKhongPhaiThoMay(pool, req, res);
    if (!t) return;
    const b = req.body || {};
    const { maDH, ngay, ghiChu } = b;
    const order = await getOrderByMaDH(pool, String(maDH || '').trim());
    if (!order) return res.status(400).json({ success: false, message: 'Chưa chọn lệnh sản xuất (hoặc mã lệnh không đúng).' });
    /* 🔴 v9.97 (Nguyen 23/11: "1 người có thể chọn được NHIỀU CÔNG ĐOẠN trong 1 lần cập nhật, thêm
       dòng"): nhận MẢNG `dong: [{donGiaCongDoanMayId, soLuong}]`. Vẫn nhận dạng 1 dòng cũ
       (donGiaCongDoanMayId/soLuong ở gốc) để bản JS còn trong cache trình duyệt không gãy. */
    const dsGui = Array.isArray(b.dong) && b.dong.length
      ? b.dong
      : [{ donGiaCongDoanMayId: b.donGiaCongDoanMayId, soLuong: b.soLuong }];
    const items = [];
    for (const g of dsGui) {
      const sl = Number(g && g.soLuong);
      if (!(sl > 0)) return res.status(400).json({ success: false, message: 'Mỗi dòng phải có số lượng lớn hơn 0.' });
      /* Công đoạn phải thuộc ĐÚNG lệnh đang chọn — không kiểm thì gửi thẳng API là ghi được số của
         lệnh này vào đơn giá của lệnh khác, lương ra sai mà không ai thấy. */
      const cd = (await pool.request().input('id', sql.Int, parseInt(g && g.donGiaCongDoanMayId, 10) || 0).input('dh', sql.Int, order.DonHangID)
        .query('SELECT ID, TenCongDoan FROM DonHangDonGiaCongDoanMay WHERE ID = @id AND DonHangID = @dh')).recordset[0];
      if (!cd) return res.status(400).json({ success: false, message: 'Có dòng chọn công đoạn may KHÔNG thuộc lệnh đang chọn — chọn lại công đoạn.' });
      items.push({ cd, sl: Math.round(sl) });
    }
    const ngayGhi = /^\d{4}-\d{2}-\d{2}$/.test(String(ngay || '')) ? String(ngay) : null;
    const stage = (await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan = 'MAY'")).recordset[0];
    if (!stage) return res.status(400).json({ success: false, message: 'Hệ thống chưa khai công đoạn MAY.' });
    /* 🔴 v9.93 (Nguyen: "Vẫn so sánh số lượng với tổng bàn cắt"): tổng SL đã ghi của MỘT CÔNG ĐOẠN
       (cả tổ, kể cả dòng do quản lý giao hộ) không được vượt tổng SL cắt màu chính. Chặn ở MÁY CHỦ
       nên gọi thẳng API cũng không lách được. Cắt chưa ghi sổ (tổng = 0) thì KHÔNG chặn — chặn lúc
       đó là khoá cả tổ vì khâu trước chưa nhập.
       🔴 v9.97: gửi NHIỀU dòng một lần thì phải CỘNG DỒN các dòng CÙNG công đoạn trong chính lần gửi
       này trước khi so — kiểm từng dòng riêng lẻ là lách được bằng cách tách 100 thành 2 dòng 50. */
    const tongCat = await getTongSLCatForOrder(pool, order.DonHangID);
    if (tongCat > 0) {
      const themTheoCD = new Map();
      items.forEach(it => themTheoCD.set(String(it.cd.ID), (themTheoCD.get(String(it.cd.ID)) || 0) + it.sl));
      for (const it of items) {
        const k = String(it.cd.ID);
        if (!themTheoCD.has(k)) continue;              // đã xét công đoạn này rồi
        const them = themTheoCD.get(k);
        themTheoCD.delete(k);
        const daCo = Number(((await pool.request().input('cd', sql.Int, it.cd.ID).query(`
          SELECT SUM(ISNULL(SoLuong, 0)) AS N FROM PhanCongMay WHERE DonGiaCongDoanMayID = @cd`)).recordset[0] || {}).N) || 0;
        if (daCo + them > tongCat) {
          return res.status(409).json({
            success: false,
            message: `Vượt tổng bàn cắt: công đoạn "${it.cd.TenCongDoan}" đã ghi ${daCo} cái, lần này thêm ${them} ⇒ ${daCo + them} > tổng SL cắt màu chính (${tongCat}). Kiểm lại số, hoặc báo tổ trưởng nếu sổ cắt chưa ghi đủ.`
          });
        }
      }
    }
    /* Gom vào MỘT dòng TienDoSanXuat cho mỗi (lệnh, ngày) — y luật của /giaoviecmay, để bảng tiến độ
       không phình ra mỗi lần một thợ bấm Lưu. */
    const rqNgay = pool.request().input('id', sql.Int, order.DonHangID).input('st', sql.Int, stage.StageID);
    let tienDoId = ((ngayGhi
      ? await rqNgay.input('ng', sql.Date, ngayGhi).query('SELECT TOP 1 TienDoID FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@st AND NgayGhiNhan=@ng ORDER BY TienDoID DESC')
      : await rqNgay.query('SELECT TOP 1 TienDoID FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@st AND NgayGhiNhan=CAST(GETDATE() AS date) ORDER BY TienDoID DESC')
    ).recordset[0] || {}).TienDoID;
    if (!tienDoId) {
      const rqIns = pool.request().input('DonHangID', sql.Int, order.DonHangID).input('StageID', sql.Int, stage.StageID)
        .input('NguoiCapNhatID', sql.Int, req.session.user.userId)
        .input('GhiChu', sql.NVarChar, 'Thợ may tự ghi công đoạn may');
      tienDoId = (ngayGhi
        ? await rqIns.input('NgayGhiNhan', sql.Date, ngayGhi).query(`INSERT INTO TienDoSanXuat (DonHangID, NgayGhiNhan, StageID, NguoiCapNhatID, GhiChu)
             OUTPUT INSERTED.TienDoID VALUES (@DonHangID, @NgayGhiNhan, @StageID, @NguoiCapNhatID, @GhiChu)`)
        : await rqIns.query(`INSERT INTO TienDoSanXuat (DonHangID, NgayGhiNhan, StageID, NguoiCapNhatID, GhiChu)
             OUTPUT INSERTED.TienDoID VALUES (@DonHangID, CAST(GETDATE() AS date), @StageID, @NguoiCapNhatID, @GhiChu)`)
      ).recordset[0].TienDoID;
    }
    for (const it of items) {   // v9.97: nhiều công đoạn trong một lần gửi
      await pool.request()
        .input('TienDoID', sql.Int, tienDoId)
        .input('NhanVienID', sql.Int, t.nv)                     // 🔴 ÉP = chính mình, KHÔNG lấy từ client
        .input('CongDoanMayID', sql.Int, null)
        .input('DonGiaCongDoanMayID', sql.Int, it.cd.ID)
        .input('MauSacID', sql.Int, null)
        .input('SoLuong', sql.Int, it.sl)
        .query(`INSERT INTO PhanCongMay (TienDoID, NhanVienID, CongDoanMayID, DonGiaCongDoanMayID, MauSacID, SoLuong)
                VALUES (@TienDoID, @NhanVienID, @CongDoanMayID, @DonGiaCongDoanMayID, @MauSacID, @SoLuong)`);
    }
    /* Dòng này vào lương khoán may ⇒ bảng lương tháng đó phải được đánh dấu tính lại, y như sản lượng. */
    await bangLuongTuDong.danhDauTheoNgay(pool, ngayGhi || homNayVN(), 'Thợ may tự ghi công đoạn may');
    /* 🔴 v9.94: ghi xong mới xét "đã đủ theo bàn cắt chưa" — đủ thì tự chuyển công đoạn.
       Lỗi ở bước này KHÔNG được nuốt mất dòng vừa ghi: dòng đã nằm trong CSDL rồi, nên bọc try/catch
       và chỉ cảnh báo. Im lặng nuốt lỗi cũng không được — trả `loiChuyen` để màn hình nói ra. */
    let daChuyen = null, loiChuyen = null;
    try { daChuyen = await tuChuyenKhoiCongDoanMay(pool, order, req.session.user.userId, tongCat); }
    catch (e) { loiChuyen = e.message; console.error('[v9.94] loi khi tu chuyen cong doan:', e); }
    res.json({ success: true, data: { tienDoId, soDong: items.length, tenCongDoan: items.map(i => i.cd.TenCongDoan).join(', '), ghiChu: ghiChu || null, daChuyen, loiChuyen } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ================================================================================================
   🔴 v9.95 — SỬA / XÓA DÒNG CÔNG ĐOẠN MAY (Nguyen 23/11 chốt)

   *"khi chưa chuyển công đoạn mọi người vẫn có thể sửa số lượng được"* — chốt phạm vi: **mình sửa
   của mình; tổ trưởng (tick MYPAY/congdoanmaytatca) sửa của mọi người.**

   BA CỔNG, thiếu một là từ chối:
     ① Người gọi thuộc bộ phận May.
     ② Lệnh CÒN ĐANG ĐỨNG ở công đoạn May. Đã chuyển sang khâu sau ⇒ KHOÁ — số đó đã chảy vào
        TienDoChiTietMau và vào lương; sửa lén sau lưng khâu sau là sai lệch dây chuyền. Muốn sửa
        thì tổ trưởng kéo lệnh về / sửa ở QLSX › Ghi tiến độ (đường có dấu vết đầy đủ).
     ③ Dòng của chính mình, HOẶC mình là tổ trưởng.

   Sửa dòng của NGƯỜI KHÁC luôn được GHI NHẬT KÝ (console) — đây là số ăn lương khoán của họ.
   ------------------------------------------------------------------------------------------------ */
async function lenhConODangCongDoanMay(pool, order) {
  const st = (await pool.request().query("SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan = 'MAY'")).recordset[0];
  return !!(st && Number(order.CongDoanHienTaiID) === Number(st.StageID));
}
/* Lấy dòng + kiểm đủ ba cổng. Trả null và ĐÃ tự trả lời HTTP nếu không qua được. */
async function dongMayDuocSua(pool, req, res) {
  const t = await chanNeuKhongPhaiThoMay(pool, req, res);
  if (!t) return null;
  const id = parseInt(req.params.id, 10) || 0;
  const cu = (await pool.request().input('id', sql.Int, id).query(`
    SELECT p.ID, p.NhanVienID, p.SoLuong, p.DonGiaCongDoanMayID, td.DonHangID,
           CONVERT(varchar(10), td.NgayGhiNhan, 23) AS Ngay,
           d.MaDH, d.CongDoanHienTaiID, nv.HoTen
    FROM PhanCongMay p
    JOIN TienDoSanXuat td ON td.TienDoID = p.TienDoID
    JOIN DonHangSanXuat d ON d.DonHangID = td.DonHangID
    LEFT JOIN NhanVien nv ON nv.NhanVienID = p.NhanVienID
    WHERE p.ID = @id`)).recordset[0];
  if (!cu) { res.status(404).json({ success: false, message: 'Không thấy dòng công đoạn may này.' }); return null; }
  const toTruong = MAY_XEM_TAT_CA(req);
  if (Number(cu.NhanVienID) !== t.nv && !toTruong) {
    res.status(403).json({ success: false, message: `Dòng này là của ${cu.HoTen || 'người khác'} — bạn chỉ sửa được dòng của chính mình. Nhờ tổ trưởng (có quyền MYPAY/congdoanmaytatca) sửa giúp.` });
    return null;
  }
  if (!(await lenhConODangCongDoanMay(pool, { CongDoanHienTaiID: cu.CongDoanHienTaiID }))) {
    res.status(409).json({ success: false, message: `Lệnh ${cu.MaDH} đã chuyển khỏi công đoạn May — không sửa được ở đây nữa. Nhờ tổ trưởng sửa ở QLSX › Ghi tiến độ.` });
    return null;
  }
  return { t, cu, toTruong };
}
router.put('/congdoanmay/cuatoi/:id', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const x = await dongMayDuocSua(pool, req, res);
    if (!x) return;
    const sl = Number((req.body || {}).soLuong);
    if (!(sl > 0)) return res.status(400).json({ success: false, message: 'Số lượng phải lớn hơn 0.' });
    /* Cùng gate "vượt tổng bàn cắt" với lúc ghi mới — nhưng TRỪ chính dòng đang sửa ra khỏi tổng cũ,
       không thì sửa 50 thành 60 lại bị tính thành 50 + 60. */
    const tongCat = await getTongSLCatForOrder(pool, x.cu.DonHangID);
    if (tongCat > 0) {
      const daCo = Number(((await pool.request().input('cd', sql.Int, x.cu.DonGiaCongDoanMayID).input('id', sql.Int, x.cu.ID)
        .query('SELECT SUM(ISNULL(SoLuong, 0)) AS N FROM PhanCongMay WHERE DonGiaCongDoanMayID = @cd AND ID <> @id')).recordset[0] || {}).N) || 0;
      if (daCo + Math.round(sl) > tongCat) {
        return res.status(409).json({ success: false, message: `Vượt tổng bàn cắt: công đoạn này đã có ${daCo} cái của người khác, sửa thành ${Math.round(sl)} ⇒ ${daCo + Math.round(sl)} > tổng SL cắt (${tongCat}).` });
      }
    }
    await pool.request().input('id', sql.Int, x.cu.ID).input('sl', sql.Int, Math.round(sl))
      .query('UPDATE PhanCongMay SET SoLuong = @sl WHERE ID = @id');
    if (Number(x.cu.NhanVienID) !== x.t.nv) {
      console.log(`[v9.95] ${x.t.hoTen} (NV ${x.t.nv}) SUA dong cong doan may cua ${x.cu.HoTen} (NV ${x.cu.NhanVienID}), lenh ${x.cu.MaDH}: ${x.cu.SoLuong} -> ${Math.round(sl)}.`);
    }
    await bangLuongTuDong.danhDauTheoNgay(pool, x.cu.Ngay, 'Sửa số lượng công đoạn may');
    /* Sửa xong có thể vừa đủ theo bàn cắt ⇒ xét tự chuyển, y như lúc ghi mới (v9.94). */
    let daChuyen = null, loiChuyen = null;
    try {
      const order = (await pool.request().input('id', sql.Int, x.cu.DonHangID)
        .query('SELECT DonHangID, MaDH, CongDoanHienTaiID FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
      if (order) daChuyen = await tuChuyenKhoiCongDoanMay(pool, order, req.session.user.userId, tongCat);
    } catch (e) { loiChuyen = e.message; console.error('[v9.95] loi khi tu chuyen cong doan sau khi sua:', e); }
    res.json({ success: true, data: { daChuyen, loiChuyen } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/congdoanmay/cuatoi/:id', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const x = await dongMayDuocSua(pool, req, res);
    if (!x) return;
    await pool.request().input('id', sql.Int, x.cu.ID).query('DELETE FROM PhanCongMay WHERE ID = @id');
    if (Number(x.cu.NhanVienID) !== x.t.nv) {
      console.log(`[v9.95] ${x.t.hoTen} (NV ${x.t.nv}) XOA dong cong doan may cua ${x.cu.HoTen} (NV ${x.cu.NhanVienID}), lenh ${x.cu.MaDH}, SL ${x.cu.SoLuong}.`);
    }
    await bangLuongTuDong.danhDauTheoNgay(pool, x.cu.Ngay, 'Xóa dòng công đoạn may');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

router.delete('/sanluong/:id', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'sanluong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await sanLuongLenh.coBang(pool))) return res.status(400).json({ success: false, message: SL_LENH_CHUA_MIGRATION });
    const id = parseInt(req.params.id, 10);
    const cu = (await pool.request().input('id', sql.Int, id)
      .query("SELECT ID, Nguon, CONVERT(varchar(10), Ngay, 23) AS Ngay FROM SanLuongTheoLenh WHERE ID = @id")).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không thấy dòng sản lượng.' });
    if (cu.Nguon === 'MayMau') return res.status(409).json({ success: false, message: 'Dòng may mẫu là tự động — bỏ chọn "Nhân viên may mẫu" ở lệnh thì dòng tự mất.' });
    await chotLuong.chanNeuChot(pool, cu.Ngay, 'xoá sản lượng');   // v10.71
    await pool.request().input('id', sql.Int, id).query('DELETE FROM SanLuongTheoLenh WHERE ID = @id');
    await bangLuongTuDong.danhDauTheoNgay(pool, cu.Ngay, 'Xóa sản lượng theo lệnh SX');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

// ============ IN PHIEU "LENH SAN XUAT" (theo mau file Chi dinh san xuat) ============
router.get('/orders/:maDH/lenh', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const chiTietVai = await getChiTietVaiNested(pool, order.DonHangID);
  const chiTietPhuKien = await getChiTietPhuKien(pool, order.DonHangID);
  const soDoList = await getSoDoList(pool, order.DonHangID);   // v5.52
  const MaRap = [...new Set(soDoList.map(s => s.MaRap).filter(Boolean))].join(', ');
  res.json({ success: true, data: { ...order, chiTietVai, chiTietPhuKien, soDoList, MaRap } });
});

// ============ GIAO / NHAN NHA GIA CONG & NHA IN ============
// v5.20 (muc 3): da XOA POST /orders/:maDH/vendor (backend cua modal openVendorForm da bi xoa o frontend
// - xem ghi chu tai module.qlsx.js). v5.24: NhaGiaCongID/DonGiaGiaCongNgoai tren DonHangSanXuat KHONG
// con duoc ghi o dau ca (mo coi, xem ghi chu dau file) - viec chon nha gia cong gio HOAN TOAN qua
// DonHangChiTietNhaGiaCong (nhieu dong, + SoLuong moi) nhap truc tiep tai cong doan 'GC', luu qua nut
// instant-save "Lưu nhà gia công" (POST /orders/:maDH/nhagiacongchitiet, xem duoi).
// v5.21 (muc 8): NhaInID/NgayGiaoIn/NgayNhanIn (nha in/theu) KHONG con ghi qua Ghi nhan tien do nua (xem
// ghi chu dau file) - chuyen sang 2 route DOC LAP duoi day, mirror dung mo hinh chuc nang con cua
// v5.14/v5.19 (tab rieng trong QLSX, KHONG phai 1 cong doan trong CongDoanSanXuat).
// v5.22 (muc 1.1): Giao/Nhan nha gia cong (NgayGiaoGC/NgayNhanGC) CUNG khong con ghi qua Ghi nhan tien
// do nua cung ly do (xem ghi chu dau file). v5.24: "Giao nha gia cong" (tab rieng v5.19-v5.22) da bi XOA
// HAN - viec giao nha gia cong gio CHI con qua cong doan 'GC' (khoi NHA GIA CONG CHI TIET o duoi); "Nhan
// nha gia cong" con lai la 1 tab XEM don gian (khoi NHAN NHA GIA CONG, cuoi file nay).
// "Giao nha in theu": chon 1 nha in/theu (dropdown LoaiHinh='InTheu') + ngay giao - CHO PHEP giao lai/doi
// nha bat ky luc nao (khong khoa sau khi da giao, khac voi nha gia cong o cho khong co "chi tiet" nhieu
// nha). "Nhan nha in theu": CHI hien don DA duoc giao (NhaInID IS NOT NULL) - chi ghi ngay nhan, KHONG can
// nhap so luong (dung y "Phân này không cần nhập số lượng" cua yeu cau).
router.get('/giaonhaintheu', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'giaonhaintheu'), async (req, res) => {
  const pool = await getPool();
  const rows = (await pool.request().query(`
    SELECT d.DonHangID, d.MaDH, d.TenSanPham, d.NhaInID, ncc.TenNha AS TenNhaIn, d.NgayGiaoIn, d.NgayNhanIn
    FROM DonHangSanXuat d
    LEFT JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = d.NhaInID
    ORDER BY d.DonHangID DESC`)).recordset;
  for (const r of rows) r.TongSLCat = await getTongSLCatForOrder(pool, r.DonHangID);   // v5.30
  res.json({ success: true, data: rows });
});

router.post('/orders/:maDH/giaonhaintheu', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'giaonhaintheu'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { nhaInId, ngayGiaoIn } = req.body;
    if (!nhaInId) return res.status(400).json({ success: false, message: 'Thiếu nhà in/thêu.' });
    await pool.request()
      .input('id', sql.Int, order.DonHangID)
      .input('nin', sql.Int, nhaInId)
      .input('ngay', sql.Date, ngayGiaoIn || new Date())
      .query('UPDATE DonHangSanXuat SET NhaInID=@nin, NgayGiaoIn=@ngay, UpdatedAt=SYSDATETIME() WHERE DonHangID=@id');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu: ' + err.message });
  }
});

router.get('/nhannhaintheu', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'nhannhaintheu'), async (req, res) => {
  const pool = await getPool();
  const rows = (await pool.request().query(`
    SELECT d.DonHangID, d.MaDH, d.TenSanPham, d.NhaInID, ncc.TenNha AS TenNhaIn, d.NgayGiaoIn, d.NgayNhanIn
    FROM DonHangSanXuat d
    JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = d.NhaInID
    WHERE d.NhaInID IS NOT NULL
    ORDER BY d.DonHangID DESC`)).recordset;
  for (const r of rows) r.TongSLCat = await getTongSLCatForOrder(pool, r.DonHangID);   // v5.30
  res.json({ success: true, data: rows });
});

router.post('/orders/:maDH/nhannhaintheu', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'nhannhaintheu'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    if (!order.NhaInID) return res.status(400).json({ success: false, message: 'Đơn hàng chưa được giao cho nhà in/thêu nào — vào "Giao nhà in thêu" trước.' });
    const { ngayNhanIn } = req.body;
    await pool.request()
      .input('id', sql.Int, order.DonHangID)
      .input('ngay', sql.Date, ngayNhanIn || new Date())
      .query('UPDATE DonHangSanXuat SET NgayNhanIn=@ngay, UpdatedAt=SYSDATETIME() WHERE DonHangID=@id');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu: ' + err.message });
  }
});

// ============ IN THEU v5.32: nhieu nha in theu/don + SL giao + SL nhan, 2 cong doan GIT (Giao) / NIT (Nhan) ============
// Thay cho 2 tab "Giao/Nhan nha in theu" cu (da bo o frontend). Bang DonHangNhaInTheu (migration_v532).
/* v6.01: mỗi dòng giao in thêu ghi thêm HẠNG MỤC IN THÊU — chọn trong danh sách hạng mục đã khai ở
   "Đơn giá in thêu" (Tài liệu kỹ thuật) của ĐÚNG đơn đó. Lưu dạng CHỮ (tên hạng mục) chứ không lưu
   khóa ngoại, vì màn Đơn giá in thêu khi Lưu là xóa hết dòng của bản rồi chèn lại (ID đổi mỗi lần sửa).
   Bảng lương gia công in thêu đọc cột này để lấy đơn giá của ĐÚNG hạng mục (xem payroll.js loadInThe). */
async function getInTheList(pool, donHangId) {
  const coHM = await coCotQLSX(pool, 'DonHangNhaInTheu', 'HangMucInThe');
  // v9.13: dải size của dòng giao in thêu (cột có từ migration_v859 nhưng tới nay chưa ai đọc/ghi).
  const coDai = await coCotQLSX(pool, 'DonHangNhaInTheu', 'DaiSizeID');
  const r = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT it.ID, it.NhaInID, it.SoLuongGiao, it.SoLuongNhan, it.GhiChu, ncc.TenNha,
           ${coHM ? 'it.HangMucInThe' : "CAST(NULL AS NVARCHAR(200)) AS HangMucInThe"},
           ${coDai ? 'it.DaiSizeID, ds.TenDai' : 'CAST(NULL AS INT) AS DaiSizeID, CAST(NULL AS NVARCHAR(100)) AS TenDai'}
    FROM DonHangNhaInTheu it JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = it.NhaInID
    ${coDai ? 'LEFT JOIN DonHangDaiSize ds ON ds.ID = it.DaiSizeID' : ''}
    WHERE it.DonHangID = @id ORDER BY it.ID`);
  return r.recordset;
}
/* ================================================================================================
   v6.01: danh sách hạng mục in/thêu của đơn (tên + đơn giá) để form Giao in thêu có ô chọn.

   🔴 v8.75 — SỬA LỖI: ô chọn chỉ hiện hạng mục của BẢN ĐẦU TIÊN (Nguyen báo 2026-10-09:
   "đơn giá in thêu có dòng hạng mục, NHIỀU BẢN, nhưng giao in thêu chỉ hiện 1 lựa chọn").

   Bản cũ có dòng:
       AND ISNULL(g.TenPhieu, N'') = (SELECT MIN(ISNULL(y.TenPhieu, N'')) ...)
   Dòng đó CHẶN mọi bản trừ bản đầu — trái hẳn với chính comment ở trên nó ("nhiều BẢN -> gộp theo
   TÊN hạng mục"). Comment mô tả đúng ý định, câu SQL làm ngược lại. Nay bỏ hẳn điều kiện đó.

   ⚠️ VẪN gộp theo TÊN, không trả mỗi bản một dòng. Lý do bắt buộc: cột lưu ở dòng giao là
   `DonHangNhaInTheu.HangMucInThe` — một chuỗi TÊN, KHÔNG có mã bản (migration_v662 cố ý lưu snapshot
   tên vì màn Đơn giá in thêu xóa-chèn lại nên ID đổi). Trả hai dòng cùng tên khác bản thì lưu xuống
   không phân biệt được, mà lương cũng khớp theo tên.

   ⚠️ ĐƠN GIÁ phải lấy ĐÚNG bản mà bảng lương sẽ lấy — luongGiaCongInThe.js dùng
   TOP 1 ... ORDER BY ISNULL(TenPhieu,N''), ID. Nên ROW_NUMBER ở đây phải sắp y hệt, nếu không ô
   chọn hiện một giá mà lương tính một giá khác.

   Trả thêm SoBan + GiaKhacNhau để màn hình CẢNH BÁO khi cùng tên hạng mục nhưng các bản khai giá
   khác nhau — trường hợp đó lương lấy giá bản đầu, im lặng là sai tiền mà không ai biết.
   ================================================================================================ */
async function getHangMucInTheList(pool, donHangId) {
  const r = await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT x.Ten, x.DonGia, g2.SoBan, g2.SoGiaKhac
    FROM (
      SELECT g.Ten, g.DonGia,
             ROW_NUMBER() OVER (PARTITION BY LTRIM(RTRIM(g.Ten))
                                ORDER BY ISNULL(g.TenPhieu, N''), g.ID) AS rn
      FROM DonHangDonGiaInThe g
      WHERE g.DonHangID = @id AND LTRIM(RTRIM(ISNULL(g.Ten, N''))) <> N''
    ) x
    JOIN (
      SELECT LTRIM(RTRIM(y.Ten)) AS TenChuan,
             COUNT(DISTINCT ISNULL(y.TenPhieu, N'')) AS SoBan,
             COUNT(DISTINCT ISNULL(CAST(y.DonGia AS NVARCHAR(50)), N'')) AS SoGiaKhac
      FROM DonHangDonGiaInThe y
      WHERE y.DonHangID = @id AND LTRIM(RTRIM(ISNULL(y.Ten, N''))) <> N''
      GROUP BY LTRIM(RTRIM(y.Ten))
    ) g2 ON g2.TenChuan = LTRIM(RTRIM(x.Ten))
    WHERE x.rn = 1 ORDER BY x.Ten`);
  return r.recordset.map(x => ({
    Ten: x.Ten,
    DonGia: x.DonGia == null ? null : Number(x.DonGia),
    SoBan: Number(x.SoBan) || 1,
    GiaKhacNhau: Number(x.SoGiaKhac) > 1   // cùng tên, các bản khai giá khác nhau
  }));
}
router.get('/orders/:maDH/inthe', requireAuth, requirePermission('QLSX', 'view'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  res.json({
    success: true,
    data: {
      rows: await getInTheList(pool, order.DonHangID),
      hangMucs: await getHangMucInTheList(pool, order.DonHangID),   // v6.01
      tongSLCat: await getTongSLCatForOrder(pool, order.DonHangID)
    }
  });
});
router.post('/orders/:maDH/inthe', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const rows = Array.isArray(req.body.rows) ? req.body.rows.filter(r => r.nhaInId) : [];
    const coHM = await coCotQLSX(pool, 'DonHangNhaInTheu', 'HangMucInThe');   // v6.01
    /* v9.13 — DẢI SIZE cho dòng giao in thêu (bước 5c của v8.59, phần SỐ LƯỢNG — đơn giá theo dải
       vẫn chưa làm). KHÁC với giao gia công (chỉ frontend chặn), ở đây BACKEND chặn thật: lệnh đã
       tách dải mà dòng không mang dải (hoặc mang dải của lệnh khác) thì từ chối — form không phải
       là nơi chặn thật. */
    const coDai = await coCotQLSX(pool, 'DonHangNhaInTheu', 'DaiSizeID');
    const dsDai = coDai ? await getDaiSizeList(pool, order.DonHangID) : [];
    if (dsDai.length && rows.length) {
      const hopLe = new Set(dsDai.map(d => String(d.ID)));
      if (rows.some(r => !r.daiSizeId || !hopLe.has(String(r.daiSizeId))))
        return res.status(400).json({ success: false,
          message: loaiTachCuaList(dsDai) === 'MAU'
            ? 'Lệnh này đã tách theo MẪU — mỗi dòng giao in thêu phải chọn đúng một mẫu của chính lệnh.'
            : 'Lệnh này đã tách dải size — mỗi dòng giao in thêu phải chọn đúng một dải của chính lệnh.' });
    }
    for (const r of rows) {
      const rq = pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('NhaInID', sql.Int, r.nhaInId)
        .input('SoLuongGiao', sql.Int, r.soLuongGiao || null)
        .input('GhiChu', sql.NVarChar, r.ghiChu || null);
      if (coHM) rq.input('HangMucInThe', sql.NVarChar(200), (r.hangMucInThe || '').trim() || null);
      if (coDai) rq.input('DaiSizeID', sql.Int, Number(r.daiSizeId) || null);
      await rq.query(`INSERT INTO DonHangNhaInTheu (DonHangID, NhaInID, SoLuongGiao, GhiChu${coHM ? ', HangMucInThe' : ''}${coDai ? ', DaiSizeID' : ''})
                      VALUES (@DonHangID, @NhaInID, @SoLuongGiao, @GhiChu${coHM ? ', @HangMucInThe' : ''}${coDai ? ', @DaiSizeID' : ''})`);
    }
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu nhà in thêu: ' + err.message }); }
});
router.put('/orders/:maDH/inthe/:id/nhan', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    await pool.request().input('id', sql.Int, req.params.id).input('donHangId', sql.Int, order.DonHangID).input('SoLuongNhan', sql.Int, req.body.soLuongNhan || null)
      .query('UPDATE DonHangNhaInTheu SET SoLuongNhan=@SoLuongNhan WHERE ID=@id AND DonHangID=@donHangId');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu số lượng nhận: ' + err.message }); }
});
/* v6.01: sửa HẠNG MỤC IN THÊU của 1 dòng ĐÃ GIAO — cần thiết vì các dòng giao từ trước v6.01 chưa có
   hạng mục, mà bảng lương lại đọc cột này; không có route này thì phải xóa dòng rồi giao lại. */
router.put('/orders/:maDH/inthe/:id/hangmuc', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    if (!(await coCotQLSX(pool, 'DonHangNhaInTheu', 'HangMucInThe')))
      return res.status(400).json({ success: false, message: 'Chưa chạy migration_v662.sql — chưa có cột Hạng mục in thêu.' });
    await pool.request().input('id', sql.Int, req.params.id).input('donHangId', sql.Int, order.DonHangID)
      .input('hm', sql.NVarChar(200), (req.body.hangMucInThe || '').trim() || null)
      .query('UPDATE DonHangNhaInTheu SET HangMucInThe=@hm WHERE ID=@id AND DonHangID=@donHangId');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu hạng mục in thêu: ' + err.message }); }
});
router.delete('/orders/:maDH/inthe/:id', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    await pool.request().input('id', sql.Int, req.params.id).input('donHangId', sql.Int, order.DonHangID)
      .query('DELETE FROM DonHangNhaInTheu WHERE ID=@id AND DonHangID=@donHangId');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi xóa: ' + err.message }); }
});

// ============ SO DO (Ky thuat, v5.13 muc 1.2.1.1/1.2.2.1) ============
// Danh sach NHIEU so do (Met so do/Kho vai so do/Ma rap/Ghi chu) cho 1 don hang - dung CHUNG mo hinh
// voi Giao vai/Phu kien: danh sach rieng cua don hang, them/xoa qua nut "Luu"/"Xoa" luu NGAY (khong
// doi lan "Gui" chinh cua Ghi tien do). Cong doan Cat doc lai danh sach nay de cho chon "So do nao"
// dang cat (chi hien o chon khi > 1 dong - xem module.qlsx.js), ghi vao TienDoSanXuat.SoDoID.
/* v8.93: chuan hoa Kieu cua so do — chi nhan dung hai chuoi, moi thu khac ve NULL (= chua khai,
   he thong lui ve luat theo cay). Cung tap gia tri voi PhieuXuatVaiChiTiet.KieuVai. */
function chuanKieuSoDo(v) {
  const s = String(v == null ? '' : v).trim();
  if (s === 'Chính' || s === 'Phối') return s;
  return null;
}

router.get('/orders/:maDH/sodo', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  res.json({ success: true, data: await getSoDoList(pool, order.DonHangID) });
});

router.post('/orders/:maDH/sodo', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { rows } = req.body;
    if (!Array.isArray(rows) || !rows.length) return res.status(400).json({ success: false, message: 'Thiếu dữ liệu sơ đồ.' });
    const maRapTruoc = await maRapCuaDon(pool, sql, order.DonHangID);   // v10.93: chụp trước khi thêm
    /* v8.93: Kieu cua so do (Chinh/Phoi/NULL). Do cot truoc — chua chay migration_v880 thi luu nhu cu
       va BAO LOI neu nguoi dung da chon Kieu (im lang la ho tuong da khai ma so van cong sai). */
    const coKieu = await cayThanhPham.coKieuSoDo(pool);
    if (!coKieu && rows.some(r => chuanKieuSoDo(r.kieu))) {
      return res.status(400).json({ success: false, message: 'Chưa chạy migration_v880 nên chưa lưu được Kiểu (Chính/Phối) của sơ đồ. Để trống Kiểu, hoặc chạy migration rồi pm2 restart.' });
    }
    for (const r of rows) {
      const rq = pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('MetSoDoDai', sql.Decimal(10, 2), r.metSoDoDai || null)
        .input('KhoVaiSoDo', sql.Decimal(10, 2), r.khoVaiSoDo || null)
        .input('MaRap', sql.NVarChar, r.maRap || null)
        .input('GhiChu', sql.NVarChar, r.ghiChu || null);
      if (coKieu) rq.input('Kieu', sql.NVarChar(10), chuanKieuSoDo(r.kieu));
      await rq.query(`INSERT INTO DonHangChiTietSoDo (DonHangID, MetSoDoDai, KhoVaiSoDo, MaRap, GhiChu${coKieu ? ', Kieu' : ''})
                      VALUES (@DonHangID, @MetSoDoDai, @KhoVaiSoDo, @MaRap, @GhiChu${coKieu ? ', @Kieu' : ''})`);
    }
    /* v10.93: thêm sơ đồ CÓ mã rập cũng làm mã rập của lệnh đổi ⇒ lan toả + ghi vết, y như lúc sửa. */
    const lt = await _lanToaSauKhiDoiSoDo(pool, order, maRapTruoc, req, 'them', null);
    res.json({ success: true, data: { lanToa: lt } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu sơ đồ: ' + err.message });
  }
});

/* ==================================================================================================
   v10.93 — Dùng chung cho THÊM và XOÁ sơ đồ: so mã rập của lệnh trước/sau, lan toả rồi ghi một dòng vết.
   (Nhánh SỬA ghi vết theo TỪNG TRƯỜNG nên có đoạn riêng, không gọi vào đây.)
   Không bao giờ ném lỗi — thao tác sơ đồ đã xong rồi, lan toả hỏng chỉ được ghi log.
   ================================================================================================== */
async function _lanToaSauKhiDoiSoDo(pool, order, maRapTruoc, req, hanhDong, soDoId) {
  if (!lanToaMaRap) return null;          // chưa copy utils/lanToaMaRap.js ⇒ lùi về hành vi cũ, không sập
  try {
    const maRapSau = await maRapCuaDon(pool, sql, order.DonHangID);
    /* v10.94: lan toả chạy KỂ CẢ khi mã rập không đổi — "bấm Lưu là ghi hết" (Nguyen 16/12/2026),
       vì hồ sơ phía sau có thể đang giữ một mã cũ hơn cả giá trị hiện tại. */
    const lt = await lanToaMaRap.lanToa(pool, sql, order.DonHangID, maRapTruoc, maRapSau);
    /* Nhưng CHỈ ghi vết khi thật sự có chuyện, kẻo mỗi lần bấm Lưu lại đẻ một dòng lịch sử rỗng. */
    if (maRapTruoc === maRapSau && !lt.capNhat) return lt;
    const nd = req.session.user || {};
    await lanToaMaRap.ghiVet(pool, sql, {
      donHangId: order.DonHangID, soDoId, hanhDong, truong: 'MaRap',
      /* Mã rập không đổi mà vẫn ghi được hồ sơ ⇒ đây là một lần ĐỒNG BỘ, để cột "Từ" trống. */
      cu: maRapTruoc === maRapSau ? '' : maRapTruoc, moi: maRapSau, lanToa: lt, nguoiSuaId: nd.userId,
    });
    console.log(`[v10.93] ${nd.hoTen || ('user#' + nd.userId)} ${hanhDong} so do lenh ${order.MaDH}: `
      + `ma rap "${maRapTruoc}" -> "${maRapSau}" | ghi ${lt.capNhat} ban ghi (ghi de ${lt.ghiDe} ban mang ma khac)`);
    return lt;
  } catch (e) {
    console.error('[v10.93] lan toa sau khi doi so do loi (thao tac so do VAN xong): ', e.message);
    return null;
  }
}

/* ================================================================================================
   v7.53 — SUA 1 dong "So do da khai bao" (truoc day chi co Xoa).
   Vi sao can: go sai met/kho vai/ma rap thi phai XOA roi KHAI LAI — ma xoa se KHONG duoc neu so do da
   duoc dung o Ghi tien do Cat (rang buoc khoa ngoai, xem thong bao loi cua DELETE ben duoi). Ket qua:
   dong sai nam vinh vien tren don hang.
   ⚠️ Cac o nay CO VAO PHEP TINH: so cat / luong trai vai cat doc MetSoDoDai/KhoVaiSoDo qua
   DonHangChiTietSoDo (xem v5.89 "So cat in du"). Sua so lieu cua so do DA CAT nghia la doi lai y nghia
   cua so cu, nen tra ve `soLanCat` de frontend canh bao TRUOC khi luu, khong sua im lang.
   ================================================================================================ */
router.put('/orders/:maDH/sodo/:id', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    /* v10.93: chụp TRẠNG THÁI TRƯỚC để (a) biết trường nào đổi, (b) biết mã rập CŨ của cả lệnh —
       hai thứ này phải lấy TRƯỚC câu UPDATE, lấy sau là đã mất. */
    const sdTruoc = (await pool.request().input('id', sql.Int, req.params.id).input('dh', sql.Int, order.DonHangID)
      .query('SELECT * FROM DonHangChiTietSoDo WHERE ID=@id AND DonHangID=@dh')).recordset[0] || null;
    const maRapTruoc = await maRapCuaDon(pool, sql, order.DonHangID);
    const b = req.body || {};
    /* v8.93: Kieu — CHI ghi khi body co khoa 'kieu' (cach 'donHangId' o PUT /xuat cua khovai.js).
       Noi goi cu khong gui khoa nay thi giu nguyen Kieu dang co, khong ghi de NULL. Chua chay
       migration_v880 ma gui Kieu khac rong thi bao loi, khong nuot. */
    const coKieu = await cayThanhPham.coKieuSoDo(pool);
    const coGuiKieu = Object.prototype.hasOwnProperty.call(b, 'kieu');
    if (!coKieu && coGuiKieu && chuanKieuSoDo(b.kieu)) {
      return res.status(400).json({ success: false, message: 'Chưa chạy migration_v880 nên chưa lưu được Kiểu (Chính/Phối) của sơ đồ.' });
    }
    const ghiKieu = coKieu && coGuiKieu;
    const rq = pool.request()
      .input('id', sql.Int, req.params.id)
      .input('donHangId', sql.Int, order.DonHangID)
      .input('MetSoDoDai', sql.Decimal(10, 2), b.metSoDoDai === '' || b.metSoDoDai == null ? null : b.metSoDoDai)
      .input('KhoVaiSoDo', sql.Decimal(10, 2), b.khoVaiSoDo === '' || b.khoVaiSoDo == null ? null : b.khoVaiSoDo)
      .input('MaRap', sql.NVarChar, b.maRap || null)
      .input('GhiChu', sql.NVarChar, b.ghiChu || null);
    if (ghiKieu) rq.input('Kieu', sql.NVarChar(10), chuanKieuSoDo(b.kieu));
    const kq = await rq
      /* KHONG boc ISNULL: form Sua luon gui DU 4 o (dien san gia tri cu), nen bo trong o nao la CO Y
         xoa o do. Boc ISNULL o day la nguoi dung khong bao gio xoa duoc mot o da go sai. */
      .query(`UPDATE DonHangChiTietSoDo
              SET MetSoDoDai=@MetSoDoDai, KhoVaiSoDo=@KhoVaiSoDo, MaRap=@MaRap, GhiChu=@GhiChu${ghiKieu ? ', Kieu=@Kieu' : ''}
              WHERE ID=@id AND DonHangID=@donHangId`);
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy sơ đồ này trong đơn hàng.' });
    /* v10.93 — LAN TOẢ + GHI VẾT. Sửa sơ đồ xong thì mọi bản ghi sau của lệnh phải đổi theo, và phải
       có lịch sử "đổi từ gì sang gì" (Nguyen 16/12/2026). Bọc try/catch: lan toả hỏng KHÔNG được làm
       hỏng việc sửa sơ đồ vừa thành công (CLAUDE.md §0.1-4). */
    let lt = null, doi = [];
    try {
      if (!lanToaMaRap) throw new Error('chua copy utils/lanToaMaRap.js');   // lùi về hành vi cũ, không sập
      const sdSau = (await pool.request().input('id', sql.Int, req.params.id)
        .query('SELECT * FROM DonHangChiTietSoDo WHERE ID=@id')).recordset[0] || null;
      doi = lanToaMaRap.soSanhSoDo(sdTruoc, sdSau);
      const maRapSau = await maRapCuaDon(pool, sql, order.DonHangID);
      lt = await lanToaMaRap.lanToa(pool, sql, order.DonHangID, maRapTruoc, maRapSau);   // v10.94: luôn ghi
      const nd = req.session.user || {};
      for (const d of doi) {
        await lanToaMaRap.ghiVet(pool, sql, {
          donHangId: order.DonHangID, soDoId: req.params.id, hanhDong: 'sua', truong: d.truong,
          cu: d.cu, moi: d.moi, lanToa: d.truong === 'MaRap' ? lt : null, nguoiSuaId: nd.userId,
        });
      }
      /* v10.94: không đổi trường nào mà vẫn ghi lại được hồ sơ phía sau (chúng đang giữ mã cũ)
         ⇒ vẫn phải có MỘT dòng vết, nếu không người dùng không biết vì sao bản in vừa đổi. */
      if (!doi.length && lt && lt.capNhat) {
        await lanToaMaRap.ghiVet(pool, sql, {
          donHangId: order.DonHangID, soDoId: req.params.id, hanhDong: 'dongbo', truong: 'MaRap',
          /* Để cột "Từ" TRỐNG: đây không phải một lần đổi giá trị, mà là ghi lại hồ sơ phía sau cho
             khớp mã rập đang có. Ghi "từ X sang X" đọc như không đổi gì mà vẫn sinh dòng lịch sử. */
          cu: '', moi: maRapTruoc, lanToa: lt, nguoiSuaId: nd.userId,
        });
      }
      if (doi.length) {
        console.log(`[v10.93] ${nd.hoTen || ('user#' + nd.userId)} sua so do #${req.params.id} lenh ${order.MaDH}: `
          + doi.map(d => `${d.truong} "${d.cu}" -> "${d.moi}"`).join('; ')
          + (lt ? ` | ghi ${lt.capNhat} ban ghi (ghi de ${lt.ghiDe} ban mang ma khac)` : ''));
      }
    } catch (e) {
      console.error('[v10.93] lan toa/ghi vet sua so do loi (so do VAN da sua xong): ', e.message);
    }
    res.json({ success: true, data: { doi, lanToa: lt } });
  } catch (err) {
    console.error('[qlsx PUT /orders/:maDH/sodo/:id] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi sửa sơ đồ: ' + err.message });
  }
});

/* ==================================================================================================
   🔴 v10.92 — MÃ RẬP CŨ CÒN SÓT Ở "GHI TIẾN ĐỘ" (TienDoSanXuat.MaRap): XEM VÀ SỬA / XOÁ   (16/12/2026)

   Vì sao phải có:
   Mã rập nằm ở HAI nơi (xem utils/maRapCuaDon.js). Từ v5.13, ô "Mã rập" đã chuyển hẳn sang bảng Sơ đồ
   (`DonHangChiTietSoDo`) — form Ghi tiến độ KHÔNG còn gửi `maRap` nữa, nên `TienDoSanXuat.MaRap` chỉ
   còn chứa DỮ LIỆU CŨ gõ trước v5.13. Nhưng **toàn bộ repo không có một đường UPDATE nào cho cột đó**:
   gõ sai một lần là nằm vĩnh viễn, sửa ở bảng Sơ đồ cũng không xoá được.

   Hậu quả THẬT (rà soát 15/12/2026): `maRapCuaDon` gộp hai nguồn bằng UNION ALL + DISTINCT, nên lệnh
   hiện CẢ mã sai lẫn mã đúng ("RAP-SAI, RAP-DUNG"). Mà **lương CTV thiết kế rập tính theo TỪNG MÃ RẬP**
   (payroll.js, "mỗi mã rập chỉ tính 1 lần") ⇒ một cái rập được trả tiền HAI LẦN.

   Hai route dưới đây là đường DUY NHẤT sửa cột này. CHỈ đụng đúng cột MaRap của đúng một dòng tiến độ
   — không đụng số lượng, ngày, người ghi, hay bất cứ cột nào khác của dòng đó.
   ================================================================================================== */
router.get('/orders/:maDH/marap-tiendo', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const rows = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
      SELECT td.TienDoID, td.NgayGhiNhan, LTRIM(RTRIM(td.MaRap)) AS MaRap,
             c.TenCongDoan, c.MaCongDoan, u.HoTen AS NguoiGhi
        FROM TienDoSanXuat td
        JOIN CongDoanSanXuat c ON c.StageID = td.StageID
        LEFT JOIN Users u ON u.UserID = td.NguoiCapNhatID
       WHERE td.DonHangID = @id AND td.MaRap IS NOT NULL AND LTRIM(RTRIM(td.MaRap)) <> ''
       ORDER BY td.TienDoID`)).recordset;
    /* Kèm mã rập của bảng Sơ đồ để màn hình chỉ ra ngay dòng nào LỆCH — người dùng không phải tự nhớ. */
    const soDo = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
      -- CO_Y_1_NGUON: đây KHÔNG phải "mã rập của lệnh" (cái đó luôn gọi utils/maRapCuaDon.js). Đây là
      -- TẬP ĐỐI CHIẾU của riêng bảng Sơ đồ, để màn hình chỉ ra dòng tiến độ nào lệch. Gộp thêm
      -- TienDoSanXuat vào đây là tự so chính nó với chính nó ⇒ mọi dòng đều "khớp", mất hết tác dụng.
      -- Dùng comment SQL (--) chứ không phải /* */: bộ kiểm xoá /* */ trước khi soi nên nhãn sẽ bay mất.
      SELECT DISTINCT LTRIM(RTRIM(MaRap)) AS MaRap FROM DonHangChiTietSoDo
       WHERE DonHangID = @id AND MaRap IS NOT NULL AND LTRIM(RTRIM(MaRap)) <> ''`)).recordset.map(x => x.MaRap);
    res.json({ success: true, data: { rows, maRapSoDo: soDo } });
  } catch (err) {
    console.error('[qlsx GET /orders/:maDH/marap-tiendo] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi đọc mã rập cũ: ' + err.message });
  }
});

router.put('/orders/:maDH/marap-tiendo/:tienDoId', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    /* Gửi chuỗi rỗng / null = CỐ Ý XOÁ. Không bọc ISNULL — bọc là người dùng không bao giờ xoá được
       mã gõ sai, đúng cái lỗi đang đi sửa (cùng lý do đã ghi ở PUT /sodo/:id ngay trên). */
    const moi = String((req.body || {}).maRap || '').trim();
    const cu = (await pool.request().input('tid', sql.Int, req.params.tienDoId).input('id', sql.Int, order.DonHangID)
      .query('SELECT MaRap FROM TienDoSanXuat WHERE TienDoID=@tid AND DonHangID=@id')).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không tìm thấy dòng tiến độ này trong lệnh.' });
    const kq = await pool.request()
      .input('tid', sql.Int, req.params.tienDoId)
      .input('id', sql.Int, order.DonHangID)
      .input('MaRap', sql.NVarChar, moi || null)
      .query('UPDATE TienDoSanXuat SET MaRap=@MaRap WHERE TienDoID=@tid AND DonHangID=@id');
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy dòng tiến độ này trong lệnh.' });
    /* Ghi NHẬT KÝ: cột này ăn vào lương CTV thiết kế rập, phải truy được ai đổi và đổi từ gì sang gì.
       Người dùng lấy từ `req.session.user` (chuẩn của dự án, xem utils/loadUserContext.js), KHÔNG phải req.user. */
    const nd = req.session.user || {};
    console.log(`[v10.92] ${nd.hoTen || ('user#' + nd.userId)} sua MaRap tien do TienDoID=${req.params.tienDoId} `
      + `lenh ${order.MaDH}: "${cu.MaRap || ''}" -> "${moi}"`);
    res.json({ success: true });
  } catch (err) {
    console.error('[qlsx PUT /orders/:maDH/marap-tiendo/:tienDoId] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi sửa mã rập cũ: ' + err.message });
  }
});

/* Dem so lan Ghi tien do Cat da dung so do nay — de form Sua canh bao truoc khi doi so lieu. */
router.get('/orders/:maDH/sodo/:id/soluongcat', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  /* ⚠️ Cot la `TienDoSanXuat.SoDoID` (migration v6.x, xem CAI_DAT_DAY_DU dong ~2089) — KHONG phai
     TienDoCatChiTietCay: bang chi tiet cay chi co TienDoID/CayID/SoLuongLop, khong giu so do.
     Do COL_LENGTH truoc: CSDL chua chay migration do thi tra 0 thay vi lam sap route. */
  const co = (await pool.request().query("SELECT COL_LENGTH('TienDoSanXuat','SoDoID') AS c")).recordset[0].c != null;
  if (!co) return res.json({ success: true, data: { soLanCat: 0 } });
  const r = (await pool.request().input('id', sql.Int, req.params.id).query(`
    SELECT COUNT(*) AS n FROM TienDoSanXuat WHERE SoDoID = @id`)).recordset[0];
  res.json({ success: true, data: { soLanCat: Number(r.n) || 0 } });
});

router.delete('/orders/:maDH/sodo/:id', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    /* v7.98: NÓI RÕ AI ĐANG GIỮ sơ đồ này thay vì để FK ném lỗi rồi đoán.
       Từ migration_v699, ChiDinhVaiSX.SoDoID cũng trỏ vào đây (trước chỉ có TienDoSanXuat.SoDoID),
       nên câu "có thể đã có lần Ghi tiến độ Cắt dùng sơ đồ này" ở nhánh catch cũ giờ có thể chỉ SAI
       CHỖ — người dùng đi tìm ở sổ cắt trong khi thứ đang giữ là một dòng chỉ định vải. */
    if (await coCotQLSX(pool, 'ChiDinhVaiSX', 'SoDoID')) {
      const nCD = (await pool.request().input('id', sql.Int, req.params.id)
        .query('SELECT COUNT(*) AS n FROM ChiDinhVaiSX WHERE SoDoID=@id')).recordset[0];
      if (Number(nCD.n) > 0) {
        return res.status(400).json({ success: false,
          message: `Không xóa được: có ${nCD.n} dòng Chỉ định vải SX đang dùng sơ đồ này để tính định lượng. `
            + 'Vào Chỉ định vải SX bỏ chọn sơ đồ ở các dòng đó (hoặc đổi sang sơ đồ khác) rồi xóa lại.' });
      }
    }
    const maRapTruoc = await maRapCuaDon(pool, sql, order.DonHangID);   // v10.93: chụp trước khi xoá
    await pool.request().input('id', sql.Int, req.params.id).input('donHangId', sql.Int, order.DonHangID)
      .query('DELETE FROM DonHangChiTietSoDo WHERE ID=@id AND DonHangID=@donHangId');
    /* v10.93: xoá sơ đồ cuối cùng mang một mã rập ⇒ mã rập của lệnh đổi ⇒ bản ghi sau phải đổi theo. */
    const lt = await _lanToaSauKhiDoiSoDo(pool, order, maRapTruoc, req, 'xoa', req.params.id);
    res.json({ success: true, data: { lanToa: lt } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Không thể xóa (có thể đã có lần Ghi tiến độ Cắt dùng sơ đồ này).' });
  }
});

/* ==================================================================================================
   v10.93 — LỊCH SỬ SỬA SƠ ĐỒ của một lệnh (Nguyen: *"lịch sử ghi từ mã rập nào sang mã rập nào
   hoặc sửa cái gì"*). CHỈ ĐỌC. Chưa chạy migration_v931 ⇒ trả rỗng + cờ `coBang=false` để màn hình
   nói rõ "chưa chạy migration", không im lặng như thể lệnh chưa từng bị sửa.
   ================================================================================================== */
router.get('/orders/:maDH/sodo-lichsu', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    /* Thiếu util (chưa copy) hoặc thiếu bảng (chưa chạy migration) ⇒ cùng một câu trả lời: chưa bật. */
    if (!lanToaMaRap || !(await lanToaMaRap.coBangNhatKy(pool))) return res.json({ success: true, data: { coBang: false, rows: [] } });
    const rows = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
      SELECT TOP 200 n.ID, n.SoDoID, n.HanhDong, n.TruongDuLieu, n.GiaTriCu, n.GiaTriMoi,
             n.SoBanGhiLanToa, n.SoBanGhiGiuNguyen, n.ThoiGian, u.HoTen AS NguoiSua
        FROM DonHangSoDoNhatKy n
        LEFT JOIN Users u ON u.UserID = n.NguoiSuaID
       WHERE n.DonHangID = @id
       ORDER BY n.ID DESC`)).recordset;
    res.json({ success: true, data: { coBang: true, rows, nhanTruong: lanToaMaRap.NHAN_TRUONG } });
  } catch (err) {
    console.error('[qlsx GET /orders/:maDH/sodo-lichsu] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi đọc lịch sử sửa sơ đồ: ' + err.message });
  }
});

/* ================================================================================================
   v8.59 — DAI SIZE CUA MOT LENH SAN XUAT (migration_v859.sql)

   Mot lenh cat chung mot so do nhieu size, nhung dong goi / nhap kho tach theo DAI SIZE.
   He so so cat 11 -> dai "2-7" (he so 6) + dai "8-12" (he so 5).

   ⚠️ BAT BIEN DUY NHAT, KIEM O DAY: TONG he so cac dai = DonHangSanXuat.HeSoQuyDoi cua lenh.
   Lech la so cat va so dong goi troi khoi nhau ma khong ai biet. Frontend cung khoa nut Luu, nhung
   BACKEND LA NOI CHAN THAT DUY NHAT (bai hoc v8.27: chan o form khong phai la chan).

   ⚠️ Lenh KHONG co dong dai nao = KHONG TACH = chay y het truoc v8.59.
   ================================================================================================ */
const BANG_THAM_CHIEU_DAI_SIZE = [
  { bang: 'TienDoChiTietMau', mo_ta: 'dòng ghi tiến độ theo màu' },
  { bang: 'PhanCongMay', mo_ta: 'dòng giao việc may cho công nhân' },
  { bang: 'DonHangChiTietNhaGiaCong', mo_ta: 'dòng giao nhà gia công' },
  { bang: 'DonHangNhaInTheu', mo_ta: 'dòng giao nhà in thêu' }
];
/* Dem xem mot dai dang bi nhung dau giu. Tra ve mang mo ta de bao bang TIENG NGUOI — tuyet doi
   khong de SQL Server nem ten khoa ngoai ra man hinh (bai hoc v8.55). */
async function dangGiuDaiSize(pool, daiIds) {
  if (!daiIds.length) return [];
  const ket = [];
  for (const t of BANG_THAM_CHIEU_DAI_SIZE) {
    if ((await pool.request().query(`SELECT COL_LENGTH('${t.bang}','DaiSizeID') AS c`)).recordset[0].c == null) continue;
    const r = (await pool.request().query(
      `SELECT COUNT(*) AS n FROM ${t.bang} WHERE DaiSizeID IN (${daiIds.join(',')})`)).recordset[0];
    if (Number(r.n) > 0) ket.push(`${r.n} ${t.mo_ta}`);
  }
  return ket;
}
/* v9.23: + LoaiTach ('DAI' | 'MAU') — xem migration_v885.sql.
     'DAI' (mặc định, như cũ) : tách DẢI SIZE, TỔNG hệ số các dòng = hệ số hiệu lực (2-7 + 8-12 = 11).
     'MAU'                    : tách MẪU/biến thể (in chó / in thỏ) CÙNG một dải size ⇒ MỖI dòng
                                mang ĐÚNG hệ số hiệu lực, không cộng dồn; vải cắt chung nên SL từ
                                Cắt của mỗi dòng là số CHUNG của cả màu (màn hình phải ghi rõ).
   Dò cột để CSDL chưa chạy migration vẫn chạy y như cũ (coi mọi dòng là 'DAI'). */
async function getDaiSizeList(pool, donHangId) {
  const coLoai = await coCotQLSX(pool, 'DonHangDaiSize', 'LoaiTach');
  /* v9.38: TyLeVai — căn cứ chia chi phí vải theo dải. Phải TRẢ RA, không thì hộp thoại tách mở lại
     là ô tỷ lệ trắng trơn, người dùng gõ lại từ đầu mỗi lần sửa (và lần lưu sau ghi đè bằng NULL). */
  const coMet = await coCotQLSX(pool, 'DonHangDaiSize', 'TyLeVai');
  return (await pool.request().input('id', sql.Int, donHangId).query(
    `SELECT ID, TenDai, HeSo, ThuTu,
            ${coLoai ? "ISNULL(NULLIF(LTRIM(RTRIM(LoaiTach)), N''), N'DAI')" : "N'DAI'"} AS LoaiTach,
            ${coMet ? 'TyLeVai' : 'CAST(NULL AS DECIMAL(10,4)) AS TyLeVai'}
     FROM DonHangDaiSize WHERE DonHangID=@id ORDER BY ISNULL(ThuTu, 9999), ID`)).recordset;
}
/* Kiểu tách của MỘT lệnh = kiểu của các dòng hiện có (một lệnh chỉ một kiểu — không trộn, vì trộn
   nghĩa là tổ hợp mẫu × dải, chưa ai cần và sẽ nhân đôi số dòng ở mọi công đoạn). */
function loaiTachCuaList(ds) {
  return (ds || []).some(d => String(d.LoaiTach || '').toUpperCase() === 'MAU') ? 'MAU' : 'DAI';
}

router.get('/orders/:maDH/daisize', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    res.json({ success: true, data: await getDaiSizeList(pool, order.DonHangID), heSoLenh: Number(order.HeSoQuyDoi) || 0 });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi đọc dải size: ' + err.message }); }
});

/* Luu CA DANH SACH mot lan, theo DIFF — KHONG xoa sach roi chen lai.
   Giu nguyen ID cua dai da co, vi 4 bang khac dang tro vao ID do (xem BANG_THAM_CHIEU_DAI_SIZE).
   Dung het bai hoc v8.55: chen lai sinh ID moi la dut sach lien ket ma khong bao loi gi. */
router.put('/orders/:maDH/daisize', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });

    /* 🔴 `tyLeVai` PHẢI được mang sang object mới. Bản đầu v9.38 quên, mà vẫn có dòng
       `rq.input('TyLeVai', …, metCuaDong(r.tyLeVai))` ở dưới nên nhìn qua tưởng chạy — thực tế
       `r.tyLeVai` là undefined ⇒ LUÔN ghi NULL, và câu UPDATE còn ĐÈ NULL lên số đã khai trước đó:
       chỉ cần mở hộp thoại sửa tên dải là mất sạch tỷ lệ, im lặng. Giữ giá trị THÔ ở đây —
       `metCuaDong()` mới là nơi lọc ''/null/≤0/NaN. */
    const rows = (Array.isArray(req.body.rows) ? req.body.rows : [])
      .map(r => ({ id: Number(r.id) || null, tenDai: String(r.tenDai || '').trim(), heSo: Number(r.heSo) || 0,
                   tyLeVai: r.tyLeVai }))
      .filter(r => r.tenDai !== '');
    /* v9.23: kiểu tách của CẢ lệnh — 'MAU' (biến thể cùng dải size) hay 'DAI' (dải size, như cũ).
       · CÓ gửi lên: giá trị lạ ⇒ 'DAI' (fail-safe về hành vi cũ, không nới lỏng ràng buộc vì gõ sai).
       · KHÔNG gửi (máy còn cache JS cũ ≤ v9.13): GIỮ kiểu đang có của lệnh. Nếu mặc định 'DAI' ở đây
         thì một lệnh đang tách MẪU (6 và 6) bị đem đi so tổng = 12 ≠ 6 và chặn bằng câu khó hiểu. */
    const dsCu = await getDaiSizeList(pool, order.DonHangID);
    const coGuiLoai = req.body.loaiTach != null && String(req.body.loaiTach).trim() !== '';
    const loaiTach = coGuiLoai
      ? (String(req.body.loaiTach).toUpperCase() === 'MAU' ? 'MAU' : 'DAI')
      : loaiTachCuaList(dsCu);
    const coCotLoai = await coCotQLSX(pool, 'DonHangDaiSize', 'LoaiTach');
    /* Chặn khi THẬT SỰ đang ghi dòng mẫu. Gửi rows rỗng là BỎ TÁCH — việc đó không cần cột LoaiTach,
       chặn nó bằng câu về migration là nói sai việc người dùng đang làm. */
    if (loaiTach === 'MAU' && !coCotLoai && rows.length)
      return res.status(400).json({ success: false,
        message: 'Máy chủ chưa chạy migration_v885.sql nên chưa tách theo MẪU được (cột DonHangDaiSize.LoaiTach chưa có). Chạy migration rồi restart pm2.' });

    /* v9.12: bất biến giờ so với HỆ SỐ HIỆU LỰC (ưu tiên sổ cắt), KHÔNG phải hệ số của lệnh nữa.
       Lý do dài ở khối ghi chú của heSoHieuLuc(). Lấy qua getCatMauList để dùng đúng bộ lọc cây
       chính + luật cộng dồn theo sơ đồ, không tự viết lại. */
    const catStageIdDai = await getCatStageId(pool);
    const catMauDai = await getCatMauList(pool, order.DonHangID, catStageIdDai);
    const hl = heSoHieuLuc(catMauDai, order);
    /* v9.23: người dùng vừa khai "mẫu" thì câu chặn cũng phải nói "mẫu" — đây là những câu DUY NHẤT
       họ nhìn thấy khi bị từ chối. */
    const tuDai = loaiTach === 'MAU' ? 'mẫu' : 'dải';
    if (rows.length) {
      if (rows.some(r => r.heSo <= 0))
        return res.status(400).json({ success: false, message: `Mỗi ${tuDai} phải có hệ số lớn hơn 0.` });
      const ten = rows.map(r => r.tenDai.toLowerCase());
      if (new Set(ten).size !== ten.length)
        return res.status(400).json({ success: false, message: `Có hai ${tuDai} trùng tên. Mỗi ${tuDai} phải có tên khác nhau.` });
      /* v9.12: DonHangDaiSize.HeSo la INT, tedious sql.Int se parseInt IM LANG — go 5.5 thanh 5 ma
         khong bao gi, roi Dong goi/Kho nhap quy doi ri bang 5 thay vi 5.5. Chan tai day. */
      if (rows.some(r => !Number.isInteger(r.heSo)))
        return res.status(400).json({ success: false,
          message: `Hệ số của mỗi ${tuDai} phải là SỐ NGUYÊN (số cái trong một ri).`
            + (loaiTach === 'MAU'
              ? ' Tách theo MẪU thì hệ số bắt buộc bằng hệ số hiệu lực — hệ số đó đang là số lẻ nên lệnh này chưa tách mẫu được; sửa hệ số ở sổ cắt về số nguyên rồi làm lại.' : '') });
      /* v9.12: viet CHIEU THUAN (fail-closed) — neu hl.heSo vi ly do gi thanh NaN/undefined thi phep
         `<= 0` va `> 1e-9` deu false va bat bien IM LANG cho qua het. Backend la noi chan that
         duy nhat nen phai khoa khi khong chac, giong het chieu cua form. */
      const coHeSoDoiChieu = Number.isFinite(hl.heSo) && hl.heSo > 0;
      if (!coHeSoDoiChieu)
        return res.status(400).json({ success: false,
          message: 'Chưa có hệ số nào để đối chiếu — lệnh chưa khai hệ số quy đổi và sổ cắt cũng chưa ghi. '
            + 'Ghi sổ cắt (có hệ số trên từng cây) hoặc khai hệ số ở Chỉ định sản xuất, rồi tách dải.' });
      const nguonChu = hl.nguon === 'cat' ? 'ở SỔ CẮT' : 'của LỆNH';
      const viSao = (hl.nguon === 'lenh' && hl.lyDo) ? ` — đang lấy theo lệnh vì ${hl.lyDo}` : '';
      if (loaiTach === 'MAU') {
        /* v9.23 — TÁCH MẪU: mọi mẫu dùng CHUNG một dải size nên MỖI dòng phải mang ĐÚNG hệ số hiệu
           lực (in chó 6 + in thỏ 6, không phải 6+6=12). Cộng dồn như dải là sai bản chất: dải chia
           NHỎ một lớp cắt, còn mẫu thì mỗi mẫu vẫn đủ cả dải. */
        const lech = rows.filter(r => !(Math.abs(r.heSo - hl.heSo) <= 1e-9));
        if (lech.length)
          return res.status(400).json({ success: false,
            message: `Tách theo MẪU thì mỗi mẫu phải mang đúng hệ số ${nguonChu} (${hl.heSo}) vì các mẫu dùng CHUNG một dải size`
              + ` — đang lệch ở: ${lech.map(r => `${r.tenDai} (${r.heSo})`).join(', ')}${viSao}.` });
      } else {
        const tong = rows.reduce((s, r) => s + r.heSo, 0);
        if (!(Math.abs(tong - hl.heSo) <= 1e-9))
          return res.status(400).json({ success: false,
            message: `Tổng hệ số các dải là ${tong}, không khớp hệ số ${nguonChu} (${hl.heSo})${viSao}`
              + '. Phải bằng nhau thì số cắt và số đóng gói mới khớp — sửa lại rồi lưu.' });
      }
    }

    const cu = dsCu.map(r => Number(r.ID));
    const idGuiLen = new Set(rows.map(r => r.id).filter(n => Number.isInteger(n) && n > 0));
    const canXoa = cu.filter(id => !idGuiLen.has(id));
    if (canXoa.length) {
      const vuong = await dangGiuDaiSize(pool, canXoa);
      if (vuong.length)
        return res.status(400).json({ success: false,
          message: 'Không xóa/sửa được dải đã dùng: còn ' + vuong.join(', ')
            + ' đang gắn vào dải đó. Gỡ các dòng đó trước rồi sửa lại. Chưa có thay đổi nào được lưu.' });
      await pool.request().query(`DELETE FROM DonHangDaiSize WHERE ID IN (${canXoa.join(',')})`);
    }

    /* ============================================================================================
       v9.38 — TỶ LỆ VẢI CỦA TỪNG DẢI (migration_v889), căn cứ chia chi phí vải theo dải.

       Nguyen 2026-11-10: *"Chỉ cần ghi tỷ lệ size này bao nhiêu tỷ lệ size kia bao nhiêu"*.

       🔴 KHÔNG phải "mét sơ đồ từng size" — bản nháp đầu của tôi đặt vậy và Nguyen bác bỏ, đúng:
       một sơ đồ chạy CHUNG, chi tiết của mọi size nằm LẪN LỘN trên cùng một lá vải, nên không đo
       được "size 2-7 chiếm bao nhiêu mét". Đặt tên cột theo một đại lượng không đo được chỉ mời
       người dùng điền bừa cho có.

       ĐƠN VỊ TỰ DO — hệ thống chỉ lấy TỶ LỆ: gõ 0.8/1.2 (mét) hay 40/60 (phần trăm) đều ra 40%/60%.
       🔴 DECIMAL, KHÔNG phải INT: tedious `sql.Int` parseInt IM LẶNG nên 1.25 thành 1 — sai 20% chi
       phí vải mà không báo gì (xem khối chặn số lẻ của HeSo ngay phía trên).
       Chưa khai (rỗng) ⇒ NULL ⇒ mọi nơi lùi về chia theo hệ số như trước.
       ============================================================================================ */
    const coCotMet = await coCotQLSX(pool, 'DonHangDaiSize', 'TyLeVai');
    const metCuaDong = (v) => {
      if (v === '' || v == null) return null;
      const n = Number(v);
      return isFinite(n) && n > 0 ? n : null;
    };

    let tt = 0;
    for (const r of rows) {
      const rq = pool.request().input('TenDai', sql.NVarChar(100), r.tenDai)
        .input('HeSo', sql.Int, r.heSo).input('ThuTu', sql.Int, tt++);
      if (coCotLoai) rq.input('LoaiTach', sql.NVarChar(10), loaiTach);   // v9.23
      if (coCotMet) rq.input('TyLeVai', sql.Decimal(10, 4), metCuaDong(r.tyLeVai));   // v9.38
      if (Number.isInteger(r.id) && r.id > 0 && cu.indexOf(r.id) !== -1) {
        await rq.input('ID', sql.Int, r.id).input('DonHangID', sql.Int, order.DonHangID)
          .query(`UPDATE DonHangDaiSize SET TenDai=@TenDai, HeSo=@HeSo, ThuTu=@ThuTu${coCotLoai ? ', LoaiTach=@LoaiTach' : ''}${coCotMet ? ', TyLeVai=@TyLeVai' : ''}
                  WHERE ID=@ID AND DonHangID=@DonHangID`);
      } else {
        await rq.input('DonHangID', sql.Int, order.DonHangID)
          .query(`INSERT INTO DonHangDaiSize (DonHangID, TenDai, HeSo, ThuTu${coCotLoai ? ', LoaiTach' : ''}${coCotMet ? ', TyLeVai' : ''})
                  VALUES (@DonHangID,@TenDai,@HeSo,@ThuTu${coCotLoai ? ', @LoaiTach' : ''}${coCotMet ? ', @TyLeVai' : ''})`);
      }
    }
    res.json({ success: true, data: await getDaiSizeList(pool, order.DonHangID) });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu dải size: ' + err.message }); }
});

// ============ NHA GIA CONG CHI TIET (Ky thuat -> chuyen sang cong doan 'GC' tu v5.23, v5.13 muc 1.2.1.2) ============
// Day la co che DUY NHAT con lai de gan nha gia cong cho don hang (thay the han "Nha gia cong (dai
// dien)" DonHangSanXuat.NhaGiaCongID - cot nay MO COI tu v5.24, xem ghi chu dau file). Nhap truc tiep
// tai cong doan 'GC' trong Ghi nhan tien do qua nut instant-save "Luu nha gia cong" - moi dong la 1 nha
// gia cong duoc giao cho don, voi DonGia + SoLuong (moi, v5.24) rieng, dung tinh luong sau nay.
// v5.24: 4 route nay (GET/POST/PUT/DELETE) tung la NOI DUNG CHUNG cho 2 man hinh - form 'GC' (Ghi nhan
// tien do) VA tab XEM rieng "Nhận nhà gia công" (ChucNang 'nhannhagiacong'). v5.26: tab XEM rieng do da
// bi XOA HAN (xem khoi "NHAN NHA GIA CONG" cu, da xoa, phia duoi) - 4 route nay tu nay CHI con phuc vu
// form 'GC'. Van KHONG gate requireChucNang rieng (chi quyen module QLSX view/edit co ban) - giu nguyen
// cho don gian, khong anh huong gi.
router.get('/orders/:maDH/nhagiacongchitiet', requireAuth, requirePermission('QLSX', 'view'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  res.json({ success: true, data: await getNhaGiaCongChiTiet(pool, order.DonHangID) });
});

router.post('/orders/:maDH/nhagiacongchitiet', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { rows } = req.body;
    if (!Array.isArray(rows) || !rows.length) return res.status(400).json({ success: false, message: 'Thiếu dữ liệu nhà gia công.' });
    /* v9.13: GIAO GIA CÔNG cũng chặn dải Ở SERVER — v8.59 chỉ chặn ở form, gọi API thẳng vẫn ghi
       được dòng KHÔNG dải trong khi LƯƠNG gia công đã tra đơn giá theo dải từ v8.60 (dòng không dải
       rơi về giá "áp mọi dải", sai tiền im lặng). Cùng luật với POST /inthe. */
    const dsDaiGC = await getDaiSizeList(pool, order.DonHangID);
    if (dsDaiGC.length) {
      const hopLeGC = new Set(dsDaiGC.map(d => String(d.ID)));
      const dongCoNha = rows.filter(r => r.nhaGiaCongId);
      if (dongCoNha.some(r => !r.daiSizeId || !hopLeGC.has(String(r.daiSizeId))))
        return res.status(400).json({ success: false,
          message: loaiTachCuaList(dsDaiGC) === 'MAU'
            ? 'Lệnh này đã tách theo MẪU — mỗi dòng giao gia công phải chọn đúng một mẫu của chính lệnh.'
            : 'Lệnh này đã tách dải size — mỗi dòng giao gia công phải chọn đúng một dải của chính lệnh.' });
    }
    for (const r of rows) {
      if (!r.nhaGiaCongId) continue;
      await pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('NhaGiaCongID', sql.Int, r.nhaGiaCongId)
        // v5.30: moi dong nha gia cong thuoc 1 HANG MUC gia cong (don gia dung chung cua hang muc - lay
        // tu Ky thuat, chi xem). Cot DonGia cu giu lai (mo coi), ghi null. SoLuong nhap tung nha.
        .input('HangMucGiaCongID', sql.Int, r.hangMucGiaCongId || null)
        .input('GhiChu', sql.NVarChar, r.ghiChu || null)
        .input('DonGia', sql.Decimal(14, 2), r.donGia || null)
        .input('SoLuong', sql.Int, r.soLuong || null)
        // v8.59: dai size cua dong giao nay. NULL = lenh khong tach dai -> y het truoc.
        .input('DaiSizeID', sql.Int, Number(r.daiSizeId) || null)
        .query(`INSERT INTO DonHangChiTietNhaGiaCong (DonHangID, NhaGiaCongID, HangMucGiaCongID, GhiChu, DonGia, SoLuong, DaiSizeID) VALUES (@DonHangID, @NhaGiaCongID, @HangMucGiaCongID, @GhiChu, @DonGia, @SoLuong, @DaiSizeID)`);
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu danh sách nhà gia công: ' + err.message });
  }
});

router.delete('/orders/:maDH/nhagiacongchitiet/:id', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    await pool.request().input('id', sql.Int, req.params.id).input('donHangId', sql.Int, order.DonHangID)
      .query('DELETE FROM DonHangChiTietNhaGiaCong WHERE ID=@id AND DonHangID=@donHangId');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xóa: ' + err.message });
  }
});

// v5.16 (muc 2.1.3, yeu cau "Đã ghi nhận: có thể sửa được"): truoc day danh sach nay chi Them/Xoa -
// bo sung PUT de sua 1 dong DA ghi nhan (doi nha gia cong va/hoac ghi chu) ma khong can xoa roi them lai.
router.put('/orders/:maDH/nhagiacongchitiet/:id', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { nhaGiaCongId, ghiChu, donGia, soLuong, hangMucGiaCongId } = req.body;
    if (!nhaGiaCongId) return res.status(400).json({ success: false, message: 'Thiếu nhà gia công.' });
    await pool.request()
      .input('id', sql.Int, req.params.id)
      .input('donHangId', sql.Int, order.DonHangID)
      .input('NhaGiaCongID', sql.Int, nhaGiaCongId)
      .input('HangMucGiaCongID', sql.Int, hangMucGiaCongId || null)   // v5.30
      .input('GhiChu', sql.NVarChar, ghiChu || null)
      .input('DonGia', sql.Decimal(14, 2), donGia || null)
      .input('SoLuong', sql.Int, soLuong || null)
      .query('UPDATE DonHangChiTietNhaGiaCong SET NhaGiaCongID=@NhaGiaCongID, HangMucGiaCongID=@HangMucGiaCongID, GhiChu=@GhiChu, DonGia=@DonGia, SoLuong=@SoLuong WHERE ID=@id AND DonHangID=@donHangId');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi cập nhật: ' + err.message });
  }
});

// v5.30: cong doan "Nhan gia cong" (NGC) - CHI cap nhat SO LUONG NHAN cho 1 dong nha gia cong da giao
// (khong doi nha/hang muc/SL giao). Nhap tai cong doan NGC, luu ngay qua nut "💾 Lưu số lượng nhận".
router.put('/orders/:maDH/nhagiacongchitiet/:id/nhan', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    await pool.request()
      .input('id', sql.Int, req.params.id)
      .input('donHangId', sql.Int, order.DonHangID)
      .input('SoLuongNhan', sql.Int, req.body.soLuongNhan || null)
      .query('UPDATE DonHangChiTietNhaGiaCong SET SoLuongNhan=@SoLuongNhan WHERE ID=@id AND DonHangID=@donHangId');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu số lượng nhận: ' + err.message });
  }
});

// v5.26 (phan hoi truc tiep qua AskUserQuestion: "bỏ hẳn 'Giao nhà gia công'/'Nhận nhà gia công'"): khoi
// route "NHAN NHA GIA CONG" (GET /nhannhagiacong/orders, phuc vu tab XEM rieng "Nhận nhà gia công" cua
// v5.24/v5.25) da bi XOA HAN - tab do khong con nua (xem module.qlsx.js). Nghiep vu nay tu nay CHI con o
// cong doan 'GC' (nhap, xem khoi NHA GIA CONG CHI TIET phia tren) + bao cao "Lịch sử cập nhật tiến độ"
// khi in lenh san xuat (xem khoi tiem log gan cuoi file nay). ChucNang 'nhannhagiacong' (seed tu
// migration_v519.sql) MO COI - giu nguyen lam checkbox phan quyen "chet", giong 'giaonhagiacong' da mo
// coi tu v5.24 (dung quy uoc chung, xem HUONG_DAN_CAI_DAT.md).

// ============ CHI DINH VAI SX (v5.47.1: BANG RIENG, doc lap Ra lenh SX) ============
// Nguoi dung CHON Loai vai + Mau TU DANH MUC (co ID) + ro Chinh/Phoi + KG yeu cau -> bang ChiDinhVaiSX.
// KHONG lien quan cau truc vai (go tu do) cua Ra lenh SX. La nguon KHOA xuat kho vai (xem khovai.js).
// v5.47.2: Loai vai/Mau GO TU DO — neu chua co trong danh muc thi TU TAO (mot so vai chua co, chi dinh
// xong moi di mua). Sau nay nhap cay vai voi dung Loai vai/Mau nay -> gate xuat kho khop duoc.
/* ================================================================================================
   v7.98 — BẢN DANH SÁCH "KIỂU VẢI CHỈ ĐỊNH" DUY NHẤT.

   Trước v7.98 cột này là NHỊ PHÂN Chính/Phối và chỗ ghi ép cứng bằng
       it.kieu === 'Phối' ? 'Phối' : 'Chính'
   nghĩa là gửi lên 'Phụ' thì backend âm thầm ghi thành 'Chính' — dòng vải phụ biến mất vào vải chính
   mà không báo gì. Nay Nguyen cần 3 kiểu (Chính / Phụ / Phối) nên danh sách phải nằm ĐÚNG MỘT CHỖ.

   ⚠️ THÊM KIỂU THỨ TƯ thì phải sửa kèm 3 chỗ nữa, KHÔNG chỉ mảng này (xem migration_v699.sql):
     - routes/khovai.js  : 4 cột tổng đang cộng riêng từng kiểu (thiếu kiểu = mất số, không báo lỗi)
     - frontend module.qlsx.js  : <select class="cdv-kieu">
     - frontend module.khovai.js: cờ `coChiDinh` + dòng "Vải ... yêu cầu"
   ChiDinhVaiSX.Kieu là NVARCHAR(10) và KHÔNG có CHECK constraint, nên CSDL sẽ nhận bất kỳ chuỗi nào —
   chặn duy nhất là hàm này. Giá trị lạ -> quy về 'Chính' (mặc định cũ), không ném lỗi làm hỏng cả
   lần lưu chỉ vì một ô chọn sai.
   ================================================================================================ */
const KIEU_VAI_HOP_LE = ['Chính', 'Phụ', 'Phối'];
function KIEU_VAI_CHI_DINH(v) {
  const s = String(v == null ? '' : v).trim();
  return KIEU_VAI_HOP_LE.includes(s) ? s : 'Chính';
}
function slugMaMauQ(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 26) || 'MAU';
}
/* ================================================================================================
   v7.37 TANG 2a — BIT DUONG TAO BAN GHI DANH MUC TRUNG TEN
   ------------------------------------------------------------------------------------------------
   Ban cu so ten CHINH XAC (`WHERE TenLoaiVai=@t`) roi INSERT neu truot. Go them MOT khoang trang la
   truot => tao ban thu hai cung ten khac ID. DAY CHINH LA CACH LoaiVaiID 2153 ra doi ben canh 2144
   ("Thô karo Thắng Liên 6111"), lam cay vai tro 2144 ma chi dinh tro 2153 => khong xuat kho duoc.

   ⚠️ Duong nay KHONG di qua utils/crudFactory.js, nen tang 1 (v7.36, chan trung ten o man Danh muc)
   KHONG bit duoc. Phai chan rieng o day.

   NAY: so theo ten CHUAN HOA (bo het khoang trang, khong phan biet hoa thuong) qua timIdTheoTen();
   nhieu ban trung ten thi UU TIEN ban DANG CO CAY VAI. Chi INSERT khi that su chua co ten do.
   ================================================================================================ */
async function resolveLoaiVaiId(pool, name) {
  const t = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const co = await timIdTheoTen(pool, sql, 'LoaiVai', 'LoaiVaiID', 'TenLoaiVai', 'LoaiVaiID', t);
  if (co) return co;
  const ins = await pool.request().input('t', sql.NVarChar, t)
    .query('INSERT INTO LoaiVai (TenLoaiVai) OUTPUT INSERTED.LoaiVaiID VALUES (@t)');
  return ins.recordset[0].LoaiVaiID;
}
async function resolveMauSacIdQ(pool, name) {
  const t = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const co = await timIdTheoTen(pool, sql, 'MauSac', 'MauSacID', 'TenMau', 'MauSacID', t);
  if (co) return co;
  let base = slugMaMauQ(t), code = base, i = 1;
  while ((await pool.request().input('m', sql.NVarChar, code).query('SELECT 1 AS x FROM MauSac WHERE MaMau=@m')).recordset[0]) { i++; code = (base + i).slice(0, 30); }
  const ins = await pool.request().input('m', sql.NVarChar, code).input('t', sql.NVarChar, t)
    .query('INSERT INTO MauSac (MaMau, TenMau) OUTPUT INSERTED.MauSacID VALUES (@m, @t)');
  return ins.recordset[0].MauSacID;
}
/* ==================================================================================================
   v7.37 TANG 3 — RA SOAT TOAN HE THONG
   --------------------------------------------------------------------------------------------------
   Tang 1 chan tao moi, tang 2 canh bao luc khai — nhung du lieu CU da lech thi khong tang nao thay.
   Route nay quet mot luot: danh muc trung ten khac ID (chi ro ID nao dang co cay vai — ban "thật"
   nen giu khi gop), va MOI dong chi dinh khong ghep duoc cay vai nao, nhom theo lenh SX.

   ⚠️ Route CU THE phai dat TRUOC route co tham so (`/chidinhvaisx/:maDH`), khong thi Express se coi
   'rasoat' la gia tri cua :maDH. Da tung mat nut "File mẫu" tu v5.38 vi dung loi nay
   (`/nhanvien/template` bi `/nhanvien/:id` an mat) — xem memory v5.59/v5.60.
   ================================================================================================== */
router.get('/chidinhvaisx/rasoat', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  try {
    const pool = await getPool();
    const trung = await danhMucTrungTen(pool);
    /* Chi quet cac lenh SX CO dong chi dinh — don chua khai thi khong phai loi. */
    const don = (await pool.request().query(`
      SELECT d.DonHangID, d.MaDH, d.TenSanPham
      FROM DonHangSanXuat d
      WHERE EXISTS (SELECT 1 FROM ChiDinhVaiSX v WHERE v.DonHangID = d.DonHangID)
      ORDER BY d.DonHangID DESC`)).recordset;
    const dsLoi = [];
    let tongDong = 0, tongXuatDuoc = 0;
    for (const o of don) {
      const cd = await chanDoanDon(pool, sql, o.DonHangID);
      tongDong += cd.length;
      tongXuatDuoc += cd.filter(x => x.xuatDuoc).length;
      const loi = cd.filter(x => !x.xuatDuoc);
      if (loi.length) {
        dsLoi.push({
          DonHangID: o.DonHangID, MaDH: o.MaDH, TenSanPham: o.TenSanPham,
          dong: loi.map(x => ({
            id: x.Id, tenPhieu: x.TenPhieu || '', kieu: x.Kieu,
            loaiVaiID: x.LoaiVaiID, mauSacID: x.MauSacID,
            tenLoaiVai: x.TenLoaiVai || '', tenMau: x.TenMau || '',
            soKG: x.SoKGYeuCau, soMet: x.SoMet, nhan: x.nhan, lyDo: x.lyDo
          }))
        });
      }
    }
    /* Gom so luong theo NHAN de biet benh nao la chinh, khong phai tu dem tay. */
    const theoNhan = {};
    dsLoi.forEach(d => d.dong.forEach(x => { theoNhan[x.nhan] = (theoNhan[x.nhan] || 0) + 1; }));
    res.json({
      success: true,
      data: {
        danhMucTrungTen: trung,
        lenhSXLoi: dsLoi,
        tong: {
          soLenhSXQuet: don.length, soLenhSXCoLoi: dsLoi.length,
          soDongChiDinh: tongDong, soDongXuatDuoc: tongXuatDuoc,
          soDongLoi: tongDong - tongXuatDuoc, theoNhan
        }
      }
    });
  } catch (err) {
    console.error('[qlsx GET /chidinhvaisx/rasoat] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi rà soát: ' + err.message });
  }
});

router.get('/chidinhvaisx', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  const pool = await getPool();
  /* v5.70: thêm TÌNH TRẠNG XUẤT KHO để ngay tại màn Chỉ định vải SX biết đơn nào đã xuất vải.
       SoPhieuXuat    - số phiếu xuất kho vải đã lập cho đơn (0 = chưa xuất gì)
       TongKGChiDinh  - tổng SL chỉ định của TẤT CẢ các bản (nhiều bản có tên -> cộng hết)
       TongKGDaXuat   - tổng KG đã xuất thực tế theo các phiếu xuất của đơn
     Frontend so 2 số này để hiện Chưa xuất / Xuất một phần / Đã xuất kho. */
  /* ================================================================================================
     v8.01 — SO ĐÚNG THỨ NGUYÊN. Truoc day cot "Xuat kho vai" so SUM(SoKGYeuCau) voi SUM(KGXuat)
     ma BO QUA DVTVaiYeuCau. Don vi ben chi dinh GO TU DO tu danh muc (Kg / Met / Ri / Cay...), nen
     khai "SL yeu cau = 500, don vi = Met" roi dem so voi 120 kg da xuat => "Xuat mot phan 120/500"
     VINH VIEN, khong bao gio het. Nguyen bao dung loi nay.

     Nay chia thanh RO theo thu nguyen, so tung ro rieng. Phieu xuat ghi CA kg CA met
     (PhieuXuatVaiChiTiet.KGXuat + .SoMet, ca hai co tu migration_v646) nen ro nao cung co so de so.

       ro MET  : chi dinh = SUM(v.SoMet)            <-> da xuat = SUM(ct.SoMet)
       ro KG   : chi dinh = SUM(v.SoKGYeuCau) cua dong co don vi LA KG  <-> da xuat = SUM(ct.KGXuat)
       ro KHAC : dong co SL nhung don vi khong phai kg va khong khai met -> KHONG SO DUOC, chi dem so
                 dong de frontend noi ro "khong co can cu", thay vi phan bua la thieu.

     ⚠️ Chi co DUNG MOT phep kiem chuoi: "don vi co phai kg khong". Mac dinh AN TOAN la KHONG so
     duoc — don vi la va thi thua nhan khong biet, chu khong doan roi xep nham ro.
     Cot mac dinh cua DVTVaiYeuCau la N'Kg' nen phan lon dong that se roi vao ro KG.
     ================================================================================================ */
  const DVT_LA_KG = "LOWER(LTRIM(RTRIM(ISNULL(v.DVTVaiYeuCau, N'Kg')))) IN (N'kg', N'kgs', N'kilo', N'kilogam', N'kilogram')";
  const rows = (await pool.request().query(`
    SELECT d.DonHangID, d.MaDH, d.TenSanPham,
      CASE WHEN EXISTS (SELECT 1 FROM ChiDinhVaiSX v WHERE v.DonHangID=d.DonHangID) THEN 1 ELSE 0 END AS DaChiDinh,
      (SELECT COUNT(*) FROM PhieuXuatVai p WHERE p.DonHangID = d.DonHangID) AS SoPhieuXuat,
      /* giu ten cu de khong lam vo cho nao khac dang doc field nay */
      ISNULL((SELECT SUM(v.SoKGYeuCau) FROM ChiDinhVaiSX v WHERE v.DonHangID = d.DonHangID), 0) AS TongKGChiDinh,
      ISNULL((SELECT SUM(ct.KGXuat) FROM PhieuXuatVaiChiTiet ct
              JOIN PhieuXuatVai p ON p.PhieuXuatID = ct.PhieuXuatID
              WHERE p.DonHangID = d.DonHangID), 0) AS TongKGDaXuat,
      /* --- v8.01: ba ro --- */
      ISNULL((SELECT SUM(v.SoKGYeuCau) FROM ChiDinhVaiSX v
              WHERE v.DonHangID = d.DonHangID AND ISNULL(v.SoKGYeuCau, 0) > 0 AND ${DVT_LA_KG}), 0) AS ChiDinhKg,
      ISNULL((SELECT SUM(v.SoMet) FROM ChiDinhVaiSX v
              WHERE v.DonHangID = d.DonHangID AND ISNULL(v.SoMet, 0) > 0), 0) AS ChiDinhMet,
      (SELECT COUNT(*) FROM ChiDinhVaiSX v
        WHERE v.DonHangID = d.DonHangID AND ISNULL(v.SoMet, 0) <= 0
          AND ISNULL(v.SoKGYeuCau, 0) > 0 AND NOT (${DVT_LA_KG})) AS SoDongKhongSoDuoc,
      ISNULL((SELECT SUM(ct.SoMet) FROM PhieuXuatVaiChiTiet ct
              JOIN PhieuXuatVai p ON p.PhieuXuatID = ct.PhieuXuatID
              WHERE p.DonHangID = d.DonHangID), 0) AS TongMetDaXuat,
      /* --- v8.01: trang thai SO DO do cong doan Ky thuat khai (DonHangChiTietSoDo) ---
         Tach rieng "co dong so do" va "dong DA KHAI MET": dinh luong vai (v7.98) can MetSoDoDai,
         co so do ma trong met thi mo form ra chi thay dong canh bao — cot nay noi truoc. */
      (SELECT COUNT(*) FROM DonHangChiTietSoDo sd WHERE sd.DonHangID = d.DonHangID) AS SoSoDo,
      (SELECT COUNT(*) FROM DonHangChiTietSoDo sd
        WHERE sd.DonHangID = d.DonHangID AND ISNULL(sd.MetSoDoDai, 0) > 0) AS SoSoDoCoMet
    FROM DonHangSanXuat d ORDER BY d.DonHangID DESC`)).recordset;
  res.json({ success: true, data: rows });
});
// v5.54: danh sách các BẢN chỉ định (nhóm theo TenPhieu) của 1 đơn.
/* ==================================================================================================
   v5.96 — SỬA / THÊM CÂY VÀO MỘT SỔ CẮT ĐÃ GHI
   Nhu cầu thật ở xưởng: bàn cắt làm dở, hôm sau cắt tiếp CÙNG sổ cắt đó — trước đây phải ghi tiến độ
   mới (thành 2 sổ) hoặc không sửa được STT/số lớp đã ghi.
   Cách làm: ghi đè toàn bộ danh sách cây của ĐÚNG 1 bản ghi tiến độ (xóa hết rồi ghi lại), sau đó
   TÍNH LẠI tổng SL cái theo màu của bản ghi đó (TienDoChiTietMau) — đây là số liệu mà "Kho nhập" và
   các báo cáo năng suất đọc, nên KHÔNG được bỏ bước này, nếu không sổ cắt và SL cắt sẽ lệch nhau.
   Chỉ cho sửa bản ghi thuộc ĐÚNG đơn hàng và ĐÚNG công đoạn Cắt.
   ================================================================================================== */
router.put('/orders/:maDH/socat/:tienDoId', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const td = (await pool.request().input('id', sql.Int, req.params.tienDoId).query(`
      SELECT td.TienDoID, td.DonHangID, c.MaCongDoan FROM TienDoSanXuat td
      JOIN CongDoanSanXuat c ON c.StageID = td.StageID WHERE td.TienDoID=@id`)).recordset[0];
    if (!td || td.DonHangID !== order.DonHangID) return res.status(404).json({ success: false, message: 'Không tìm thấy sổ cắt của đơn hàng này.' });
    if (td.MaCongDoan !== 'CAT') return res.status(400).json({ success: false, message: 'Bản ghi này không phải công đoạn Cắt.' });

    const chiTietCay = Array.isArray(req.body.chiTietCay) ? req.body.chiTietCay : [];
    const hopLe = chiTietCay.filter(c => c.cayId && Number(c.soLuongLop) > 0);
    if (!hopLe.length) return res.status(400).json({ success: false, message: 'Sổ cắt phải có ít nhất 1 cây vải với số lớp > 0.' });

    const tienDoId = Number(req.params.tienDoId);
    // v9.42: mặc định lấy từ TÁCH DẢI nếu lệnh có tách — phải khớp con số màn hình điền sẵn.
    const heSoDonHang = await heSoMacDinhCayCat(pool, order.DonHangID, order);

    // 1) Ghi lại danh sách cây (xóa hết dòng cũ rồi ghi mới — kiểm tra hợp lệ ở trên nên không sợ rỗng).
    await pool.request().input('id', sql.Int, tienDoId).query('DELETE FROM TienDoCatChiTietCay WHERE TienDoID=@id');
    const mauTongHop = {};
    for (const c of hopLe) {
      const soLuongLop = Number(c.soLuongLop) || 0;
      const cayInfo = await pool.request().input('id', sql.Int, c.cayId)
        .query('SELECT dv.MauSacID FROM VaiCay vc JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID WHERE vc.CayID=@id');
      const mauSacId = cayInfo.recordset.length ? cayInfo.recordset[0].MauSacID : null;
      const heSoDong = heSoCuaDong(c, heSoDonHang);   // v6.08: hệ số riêng từng cây (sửa được ở form)
      await ghiChiTietCayCat(pool, tienDoId, c, soLuongLop, heSoDong);
      // v6.01: + phần GIẬT CẤP (số cái) — không cộng vào lớp, nhưng cộng vào tổng SL cái theo màu.
      if (mauSacId != null) mauTongHop[mauSacId] = (mauTongHop[mauSacId] || 0) + soLuongLop * heSoDong + soCaiGiatCapCua(c);
    }

    // 2) Tính lại SL cái theo màu của CHÍNH bản ghi này (xóa dòng cũ + ghi lại theo tổng mới).
    await pool.request().input('id', sql.Int, tienDoId).query('DELETE FROM TienDoChiTietMau WHERE TienDoID=@id');
    for (const mauSacId of Object.keys(mauTongHop)) {
      await pool.request().input('TienDoID', sql.Int, tienDoId).input('MauSacID', sql.Int, mauSacId)
        .input('SoLuongLuyKe', sql.Int, Math.round(mauTongHop[mauSacId]))
        .query('INSERT INTO TienDoChiTietMau (TienDoID, MauSacID, SoLuongLuyKe) VALUES (@TienDoID, @MauSacID, @SoLuongLuyKe)');
    }

    // 3) Đầu sổ cắt: STT sổ cắt / NV cắt / NV trải vải (chỉ đổi khi client GỬI khóa tương ứng).
    const b = req.body;
    const co = (k) => Object.prototype.hasOwnProperty.call(b, k);
    if (co('sttSoCat') || co('nhanVienCatId')) {
      const rq = pool.request().input('id', sql.Int, tienDoId);
      const dat = [];
      if (co('sttSoCat')) { rq.input('Stt', sql.Int, b.sttSoCat || null); dat.push('SttSoCat=@Stt'); }
      if (co('nhanVienCatId')) { rq.input('NvCat', sql.Int, b.nhanVienCatId || null); dat.push('NhanVienCatID=@NvCat'); }
      if (dat.length) await rq.query(`UPDATE TienDoSanXuat SET ${dat.join(', ')} WHERE TienDoID=@id`);
    }
    if (co('nhanVienTraiVaiIds') && Array.isArray(b.nhanVienTraiVaiIds)) {
      await pool.request().input('id', sql.Int, tienDoId).query('DELETE FROM TienDoTraiVai WHERE TienDoID=@id');
      for (const nvId of b.nhanVienTraiVaiIds) {
        if (!nvId) continue;
        await pool.request().input('TienDoID', sql.Int, tienDoId).input('NhanVienID', sql.Int, nvId)
          .query('INSERT INTO TienDoTraiVai (TienDoID, NhanVienID) VALUES (@TienDoID, @NhanVienID)');
      }
      // Cột đơn lẻ giữ người ĐẦU TIÊN để tương thích dữ liệu/báo cáo cũ (giống lúc ghi mới).
      await pool.request().input('id', sql.Int, tienDoId)
        .input('nv', sql.Int, (b.nhanVienTraiVaiIds.find(x => x) || null))
        .query('UPDATE TienDoSanXuat SET NhanVienTraiVaiID=@nv WHERE TienDoID=@id');
    }

    res.json({ success: true, data: { tienDoId, soCay: hopLe.length } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi sửa sổ cắt: ' + err.message });
  }
});

/* ==================================================================================================
   v6.12 — SỬA / XÓA GHI NHẬN TIẾN ĐỘ **MAY** SAU KHI ĐÃ GỬI (làm giống sổ cắt ở công đoạn Cắt)
   Trước đây bấm "Gửi" ở công đoạn May là xong, gõ nhầm SL thì không sửa được, phải ghi thêm 1 lần nữa
   cho "bù" — lịch sử rối và số luỹ kế sai.
   1 lần ghi nhận May gồm: 1 dòng TienDoSanXuat + các dòng TienDoChiTietMau (SL luỹ kế theo màu)
   + (nếu có giao việc nội bộ) các dòng PhanCongMay.
   LƯU Ý: công đoạn May KHÔNG đụng tới Thẻ kho hàng hóa (chỉ 'KN' Kho nhập mới cộng thẻ kho), nên sửa/xóa
   ở đây không làm lệch tồn kho thành phẩm. Nhưng PhanCongMay là nguồn tính LƯƠNG KHOÁN MAY ⇒ xóa 1 lần
   ghi nhận là mất luôn phần giao việc/lương của lần đó (đã ghi rõ trong hộp xác nhận ở frontend).
   ================================================================================================== */
async function timTienDoMay(pool, tienDoId, donHangId) {
  /* v10.08: + StageID + TenCongDoan — PUT dùng để kiểm trần sổ cắt (kiemTranSauCat) mà không phải
     truy vấn lại công đoạn lần nữa. Thêm cột, không đổi gì cũ. */
  const td = (await pool.request().input('id', sql.Int, tienDoId).query(`
    SELECT td.TienDoID, td.DonHangID, td.StageID, c.MaCongDoan, c.TenCongDoan FROM TienDoSanXuat td
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID WHERE td.TienDoID=@id`)).recordset[0];
  if (!td || td.DonHangID !== donHangId) return { loi: 'Không tìm thấy ghi nhận của đơn hàng này.' };
  if (td.MaCongDoan !== MA_CONG_DOAN_MAY) return { loi: 'Bản ghi này không phải công đoạn May — không sửa ở đây.' };
  return { td };
}
router.get('/orders/:maDH/ghinhanmay', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const recs = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT td.TienDoID, td.NgayGhiNhan, td.ThoiGianNhap, td.GhiChu, u.HoTen AS NguoiCapNhat,
           (SELECT COUNT(*) FROM PhanCongMay pc WHERE pc.TienDoID = td.TienDoID) AS SoDongGiaoViec,
           /* v6.21.2: TONG SL DA GIAO cua lan nay. Lan tao boi nut "Luu giao viec (chua Gui)" KHONG co
              dong TienDoChiTietMau (SL theo mau chi ghi khi Gui) => truoc day nhan hien "0 cai", nguoi
              dung bao "lan giao khong hien ra so luong". */
           ISNULL((SELECT SUM(pc.SoLuong) FROM PhanCongMay pc WHERE pc.TienDoID = td.TienDoID), 0) AS TongSLGiaoViec
    FROM TienDoSanXuat td
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    LEFT JOIN Users u ON u.UserID = td.NguoiCapNhatID
    WHERE td.DonHangID = @id AND c.MaCongDoan = '${MA_CONG_DOAN_MAY}'
    ORDER BY td.TienDoID`)).recordset;
  if (!recs.length) return res.json({ success: true, data: { records: [] } });
  const mau = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT ct.TienDoID, ct.MauSacID, ms.TenMau, ct.SoLuongLuyKe
    FROM TienDoChiTietMau ct
    JOIN TienDoSanXuat td ON td.TienDoID = ct.TienDoID
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    LEFT JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
    WHERE td.DonHangID = @id AND c.MaCongDoan = '${MA_CONG_DOAN_MAY}'
    ORDER BY ms.TenMau`)).recordset;
  /* v6.21.2: kèm CHI TIẾT GIAO VIỆC của từng lần (ai - công đoạn may - màu - SL) để màn hình
     "Ghi nhận May đã gửi" xem được ngay số lượng đã giao, không phải mò xuống bảng lịch sử. */
  const giaoViec = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT pc.TienDoID, pc.ID, nv.HoTen AS TenNhanVien, pc.SoLuong,
           ISNULL(dm.TenCongDoan, cd.TenCongDoan) AS TenCongDoan, ms.TenMau
    FROM PhanCongMay pc
    JOIN TienDoSanXuat td ON td.TienDoID = pc.TienDoID
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    JOIN NhanVien nv ON nv.NhanVienID = pc.NhanVienID
    LEFT JOIN CongDoanMay cd ON cd.CongDoanMayID = pc.CongDoanMayID
    LEFT JOIN DonHangDonGiaCongDoanMay dm ON dm.ID = pc.DonGiaCongDoanMayID
    LEFT JOIN MauSac ms ON ms.MauSacID = pc.MauSacID
    WHERE td.DonHangID = @id AND c.MaCongDoan = '${MA_CONG_DOAN_MAY}'
    ORDER BY pc.ID`)).recordset;
  res.json({
    success: true,
    data: {
      records: recs.map(r => ({
        ...r,
        mau: mau.filter(m => m.TienDoID === r.TienDoID),
        giaoViec: giaoViec.filter(g => g.TienDoID === r.TienDoID)
      }))
    }
  });
});
router.put('/orders/:maDH/ghinhanmay/:tienDoId', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { loi, td: tdMay } = await timTienDoMay(pool, Number(req.params.tienDoId), order.DonHangID);
    if (loi) return res.status(400).json({ success: false, message: loi });
    const id = Number(req.params.tienDoId);
    const b = req.body;
    /* v10.08: sửa một đợt May cũng phải qua đúng trần sổ cắt như lúc Gửi — nếu không thì chỉ cần
       "Gửi số nhỏ rồi Sửa thành số to" là đi vòng qua gate. Trừ phần của CHÍNH đợt đang sửa ra khỏi
       "đã ghi" (xem kiemTranSauCat), nếu không thì sửa 100 → 100 cũng bị tính thành 200. */
    if (Array.isArray(b.chiTietMau) && tdMay) {
      const vuotTran = await kiemTranSauCat(pool, order.DonHangID, tdMay, b.chiTietMau, { boQuaTienDoId: id });
      if (vuotTran.length) return res.status(409).json({ success: false, message: cauVuotTranSauCat(tdMay, vuotTran), data: { vuotTran } });
    }
    if (Array.isArray(b.chiTietMau)) {
      const hopLe = b.chiTietMau.filter(m => m.mauSacId != null && Number(m.soLuong) >= 0);
      await pool.request().input('id', sql.Int, id).query('DELETE FROM TienDoChiTietMau WHERE TienDoID=@id');
      for (const m of hopLe) {
        await pool.request().input('TienDoID', sql.Int, id).input('MauSacID', sql.Int, m.mauSacId)
          .input('SoLuongLuyKe', sql.Int, Math.round(Number(m.soLuong) || 0))
          .query('INSERT INTO TienDoChiTietMau (TienDoID, MauSacID, SoLuongLuyKe) VALUES (@TienDoID, @MauSacID, @SoLuongLuyKe)');
      }
    }
    const co = (k) => Object.prototype.hasOwnProperty.call(b, k);
    if (co('ngayGhiNhan') || co('ghiChu')) {
      const rq = pool.request().input('id', sql.Int, id);
      const dat = [];
      if (co('ngayGhiNhan') && b.ngayGhiNhan) { rq.input('ng', sql.Date, b.ngayGhiNhan); dat.push('NgayGhiNhan=@ng'); }
      if (co('ghiChu')) { rq.input('gc', sql.NVarChar, b.ghiChu || null); dat.push('GhiChu=@gc'); }
      if (dat.length) await rq.query(`UPDATE TienDoSanXuat SET ${dat.join(', ')} WHERE TienDoID=@id`);
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi sửa ghi nhận May: ' + err.message });
  }
});
router.delete('/orders/:maDH/ghinhanmay/:tienDoId', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { loi } = await timTienDoMay(pool, Number(req.params.tienDoId), order.DonHangID);
    if (loi) return res.status(400).json({ success: false, message: loi });
    const id = Number(req.params.tienDoId);
    // Xóa con trước (PhanCongMay = giao việc nội bộ, nguồn tính lương khoán may), rồi mới xóa bản ghi.
    for (const q of ['DELETE FROM PhanCongMay WHERE TienDoID=@id', 'DELETE FROM TienDoChiTietMau WHERE TienDoID=@id']) {
      try { await pool.request().input('id', sql.Int, id).query(q); } catch (e) { /* bảng có thể chưa có ở DB cũ */ }
    }
    const kq = await pool.request().input('id', sql.Int, id).query('DELETE FROM TienDoSanXuat WHERE TienDoID=@id');
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Ghi nhận đã bị xóa trước đó.' });
    res.json({ success: true });   // KHÔNG kéo lùi công đoạn hiện tại của đơn (giống xóa sổ cắt v5.99)
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Không xóa được ghi nhận May: ' + err.message });
  }
});

/* ==================================================================================================
   v7.56 — KHO NHẬP ĐÃ GHI: xem / sửa / xóa TỪNG ĐỢT.
   Từ v7.56 các đợt Kho nhập CỘNG DỒN, nên phải có đường sửa/xóa từng đợt: gõ sai một đợt mà không
   sửa được thì con số sai vĩnh viễn (trước đây ghi lại là thay thế nên không cần).
   Dùng ĐÚNG khuôn của "Ghi nhận May đã gửi" (GET/PUT/DELETE ghinhanmay) — hai màn cùng việc thì
   cùng một cách làm, không phải học lại.
   ⚠️ XÓA một đợt làm TỔNG SL nhập kho của đơn GIẢM đúng phần đó -> đổi "SL hoàn thành", giá thành,
   báo cáo năng suất. Frontend phải nói rõ trong hộp xác nhận (giống xóa sổ cắt v5.99).
   ================================================================================================== */
/* ================================================================================================
   v8.74 — BA ROUTE NAY NAY DUNG CHUNG CHO KN / QC / DG, khong rieng Kho nhap nua.

   Duong dan MOI:  /orders/:maDH/ghinhandot/:ma      (ma = KN | QC | DG)
   Duong dan CU :  /orders/:maDH/ghinhankhonhap      -> GIU LAI, goi lai dung ham ben duoi.

   ⚠️ PHAI giu duong dan cu: trinh duyet dang cache ban module.qlsx.js v7.56; go route cu di la nguoi
   dung chua Ctrl+F5 bam "Kho nhap da ghi" se nhan 404 ma khong hieu vi sao.
   ================================================================================================ */
async function timTienDoDot(pool, tienDoId, donHangId, maChoPhep) {
  const td = (await pool.request().input('id', sql.Int, tienDoId).query(`
    SELECT td.TienDoID, td.DonHangID, td.StageID, td.NgayGhiNhan, c.MaCongDoan, c.TenCongDoan
    FROM TienDoSanXuat td
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID WHERE td.TienDoID=@id`)).recordset[0];
  if (!td || td.DonHangID !== donHangId) return { loi: 'Không tìm thấy ghi nhận của đơn hàng này.' };
  if (String(td.MaCongDoan).trim().toUpperCase() !== maChoPhep) {
    return { loi: `Bản ghi này không phải công đoạn ${maChoPhep} — không sửa ở đây.` };
  }
  return { td };
}
/* Ma cong doan hop le cho nhom route nay = dung cac cong doan dang o che do CONG DON. */
function maDotHopLe(ma) {
  const m = String(ma || '').trim().toUpperCase();
  return CHE_DO_CONG_DON.some(x => x.ma === m) ? m : null;
}
async function stageIdTheoMa(pool, ma) {
  const r = (await pool.request().input('m', sql.NVarChar, ma)
    .query('SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan = @m')).recordset[0];
  return r ? r.StageID : null;
}

async function docCacDot(pool, order, ma, res) {
  const stageId = await stageIdTheoMa(pool, ma);
  if (!stageId) return res.json({ success: true, data: { records: [], mau: [], dangTinh: [] } });
  /* `dangTinh` = danh sách TienDoID mà hệ thống ĐANG CỘNG vào tổng (theo quy tắc ở effectiveTienDoIds).
     Trả kèm để màn hình đánh dấu rõ đợt nào đang được tính — lệnh cũ có 2 đợt thì chỉ đợt cuối được
     tính, không nói ra thì người dùng cộng tay lại không khớp và tưởng hệ thống sai. */
  const dangTinh = await effectiveTienDoIds(pool, order.DonHangID, stageId);
  const cd = await coCheDoCongDon(pool, stageId);
  const recs = (await pool.request().input('id', sql.Int, order.DonHangID).input('s', sql.Int, stageId).query(`
    SELECT td.TienDoID, td.NgayGhiNhan, td.ThoiGianNhap, td.GhiChu, u.HoTen AS NguoiCapNhat,
           ${cd ? `ISNULL(td.${cd.cot}, 0)` : 'CAST(0 AS BIT)'} AS CongDonKN,
           ISNULL((SELECT SUM(ct.SoLuongLuyKe) FROM TienDoChiTietMau ct WHERE ct.TienDoID = td.TienDoID), 0) AS TongSL
    FROM TienDoSanXuat td
    LEFT JOIN Users u ON u.UserID = td.NguoiCapNhatID
    WHERE td.DonHangID = @id AND td.StageID = @s
    ORDER BY td.TienDoID`)).recordset;
  const mau = recs.length ? (await pool.request().input('id', sql.Int, order.DonHangID).input('s', sql.Int, stageId).query(`
    SELECT ct.TienDoID, ct.MauSacID, ms.TenMau, ct.SoLuongLuyKe
    FROM TienDoChiTietMau ct
    JOIN TienDoSanXuat td ON td.TienDoID = ct.TienDoID
    LEFT JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
    WHERE td.DonHangID = @id AND td.StageID = @s
    ORDER BY ms.TenMau`)).recordset : [];
  /* Cot `CongDonKN` giu NGUYEN TEN trong ket qua tra ve du nguon co the la CongDonQCDG — frontend
     v7.56 doc theo ten nay. Doi ten la ban JS dang nam trong cache hien sai nhan "khong duoc tinh". */
  res.json({ success: true, data: { records: recs, mau, dangTinh, maCongDoan: ma } });
}

router.get('/orders/:maDH/ghinhandot/:ma', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const ma = maDotHopLe(req.params.ma);
  if (!ma) return res.status(400).json({ success: false, message: 'Công đoạn này không ghi theo đợt.' });
  await docCacDot(pool, order, ma, res);
});
router.get('/orders/:maDH/ghinhankhonhap', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  await docCacDot(pool, order, 'KN', res);   // v8.74: đường dẫn cũ, giữ cho bản JS đang cache
});

async function suaMotDot(pool, order, ma, req, res) {
  try {
    const { loi, td: tdDot } = await timTienDoDot(pool, Number(req.params.tienDoId), order.DonHangID, ma);
    if (loi) return res.status(400).json({ success: false, message: loi });
    const id = Number(req.params.tienDoId);
    const b = req.body || {};
    /* v10.08: sửa một đợt KN/QC/DG cũng qua đúng trần sổ cắt như lúc Gửi — "Gửi số nhỏ rồi Sửa thành
       số to" không được là đường vòng. Trừ phần của CHÍNH đợt này ra khỏi "đã ghi". */
    if (Array.isArray(b.chiTietMau) && tdDot) {
      const vuotTran = await kiemTranSauCat(pool, order.DonHangID, tdDot, b.chiTietMau, { boQuaTienDoId: id });
      if (vuotTran.length) return res.status(409).json({ success: false, message: cauVuotTranSauCat(tdDot, vuotTran), data: { vuotTran } });
    }
    if (Array.isArray(b.chiTietMau)) {
      /* Ghi lại TOÀN BỘ dòng màu của ĐỢT NÀY (xóa rồi chèn) — giống PUT ghinhanmay. Đợt khác không
         bị đụng tới, nên tổng cộng dồn của đơn chỉ đổi đúng phần của đợt này. */
      const hopLe = b.chiTietMau.filter(m => m.mauSacId != null && Number(m.soLuong) >= 0);
      await pool.request().input('id', sql.Int, id).query('DELETE FROM TienDoChiTietMau WHERE TienDoID=@id');
      for (const m of hopLe) {
        await pool.request().input('TienDoID', sql.Int, id).input('MauSacID', sql.Int, m.mauSacId)
          .input('SoLuongLuyKe', sql.Int, Math.round(Number(m.soLuong) || 0))
          .query('INSERT INTO TienDoChiTietMau (TienDoID, MauSacID, SoLuongLuyKe) VALUES (@TienDoID, @MauSacID, @SoLuongLuyKe)');
      }
    }
    const co = (k) => Object.prototype.hasOwnProperty.call(b, k);
    if (co('ngayGhiNhan') || co('ghiChu')) {
      const rq = pool.request().input('id', sql.Int, id);
      const dat = [];
      if (co('ngayGhiNhan') && b.ngayGhiNhan) { rq.input('ng', sql.Date, b.ngayGhiNhan); dat.push('NgayGhiNhan=@ng'); }
      if (co('ghiChu')) { rq.input('gc', sql.NVarChar, b.ghiChu || null); dat.push('GhiChu=@gc'); }
      if (dat.length) await rq.query(`UPDATE TienDoSanXuat SET ${dat.join(', ')} WHERE TienDoID=@id`);
    }
    res.json({ success: true });
  } catch (err) {
    console.error('[qlsx PUT /ghinhandot] ', err);
    res.status(400).json({ success: false, message: 'Lỗi khi sửa đợt ghi nhận: ' + err.message });
  }
}

router.put('/orders/:maDH/ghinhandot/:ma/:tienDoId', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const ma = maDotHopLe(req.params.ma);
  if (!ma) return res.status(400).json({ success: false, message: 'Công đoạn này không ghi theo đợt.' });
  await suaMotDot(pool, order, ma, req, res);
});
router.put('/orders/:maDH/ghinhankhonhap/:tienDoId', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  await suaMotDot(pool, order, 'KN', req, res);   // v8.74: đường dẫn cũ
});

/* ================================================================================================
   🔴 v8.74 — XÓA MỘT ĐỢT: CHẶN XÓA ĐỢT QC ĐẦU TIÊN CỦA LỆNH.

   Nguyen chốt 2026-10-08. Lý do KHÔNG hiển nhiên nên ghi rõ ở đây:

   Tiền lương KHÔNG đọc số lượng QC — nó lấy MIN(NgayGhiNhan) của công đoạn QC làm MỐC KỲ:
       payroll.js (lương khoán may) · utils/luongGiaCongInThe.js (lương GC/in thêu VÀ công nợ nhà GC)
   MIN là CÓ Ý, không phải MAX (payroll.js v8.61): lấy MAX thì mỗi lần ghi bổ sung QC là cả cục tiền
   nhảy sang tháng khác, kể cả tháng ĐÃ CHỐT và ĐÃ TRẢ.

   => Ghi THÊM đợt QC : MIN không đổi -> kỳ lương đứng yên. An toàn.
   => XÓA đợt QC ĐẦU  : MIN dịch sang đợt sau -> tiền của tháng đã chốt nhảy tháng, ÂM THẦM.

   Chặn ở BACKEND chứ không chỉ ở giao diện — đây là nơi duy nhất bảo vệ được.
   Muốn sửa ngày của đợt đầu thì dùng PUT (sửa NgayGhiNhan), ở đó người dùng thấy rõ mình đang đổi gì.
   ================================================================================================ */
async function xoaMotDot(pool, order, ma, req, res) {
  try {
    const { loi, td } = await timTienDoDot(pool, Number(req.params.tienDoId), order.DonHangID, ma);
    if (loi) return res.status(400).json({ success: false, message: loi });
    const id = Number(req.params.tienDoId);

    if (ma === 'QC') {
      /* ⚠️ Chan theo MIN(NgayGhiNhan), KHONG phai MIN(TienDoID).
         Luong doc MIN(NgayGhiNhan) — xem payroll.js / luongGiaCongInThe.js. Dot ghi TRUOC khong chac
         co ngay som hon: nguoi dung hoan toan co the ghi dot 2 voi ngay LUI VE truoc dot 1. Khi do
         dot quyet dinh ky luong la dot 2, va chan theo TienDoID se bao ve nham ban ghi.

         Cach dung: so MIN(NgayGhiNhan) HIEN TAI voi MIN(NgayGhiNhan) SAU KHI bo ban ghi nay. Khac
         nhau (hoac het sach ban ghi) => xoa no lam ky luong dich => CHAN.
         Nho vay: nhieu dot CUNG ngay som nhat thi xoa mot cai van duoc, vi MIN khong doi. */
      const mc = (await pool.request().input('id', sql.Int, order.DonHangID)
        .input('s', sql.Int, td.StageID).input('td', sql.Int, id).query(`
        SELECT (SELECT MIN(NgayGhiNhan) FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@s) AS MinHienTai,
               (SELECT MIN(NgayGhiNhan) FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@s AND TienDoID<>@td) AS MinConLai,
               (SELECT COUNT(*) FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@s AND TienDoID<>@td) AS SoConLai
      `)).recordset[0] || {};
      const ngay = (v) => (v ? new Date(v).getTime() : null);
      const doiMoc = Number(mc.SoConLai || 0) === 0 || ngay(mc.MinHienTai) !== ngay(mc.MinConLai);
      if (doiMoc) {
        const hai = n => String(n).padStart(2, '0');
        const dd = (v) => { const x = new Date(v); return isNaN(x) ? '' : `${hai(x.getDate())}/${hai(x.getMonth() + 1)}/${x.getFullYear()}`; };
        return res.status(400).json({ success: false, message:
          'Không xóa được đợt QC này — nó đang giữ MỐC NGÀY QC SỚM NHẤT của lệnh'
          + (mc.MinHienTai ? ` (${dd(mc.MinHienTai)})` : '') + '.\n\n'
          + 'Ngày QC sớm nhất quyết định tiền lương gia công / in thêu và lương khoán may rơi vào THÁNG NÀO. '
          + 'Xóa nó là đẩy cả cục tiền sang tháng khác — kể cả tháng đã chốt và đã trả.\n\n'
          + 'Nếu ghi nhầm NGÀY: bấm Sửa đợt đó rồi đổi ngày.\n'
          + 'Nếu ghi nhầm SỐ LƯỢNG: bấm Sửa đợt đó rồi sửa số, không cần xóa.' });
      }
    }

    try { await pool.request().input('id', sql.Int, id).query('DELETE FROM TienDoChiTietMau WHERE TienDoID=@id'); }
    catch (e) { /* bảng có thể chưa có ở DB rất cũ */ }
    const kq = await pool.request().input('id', sql.Int, id).query('DELETE FROM TienDoSanXuat WHERE TienDoID=@id');
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Đợt ghi nhận đã bị xóa trước đó.' });
    res.json({ success: true });   // KHÔNG kéo lùi công đoạn hiện tại của đơn (giống xóa sổ cắt v5.99)
  } catch (err) {
    console.error('[qlsx DELETE /ghinhandot] ', err);
    res.status(400).json({ success: false, message: 'Không xóa được đợt ghi nhận: ' + err.message });
  }
}

router.delete('/orders/:maDH/ghinhandot/:ma/:tienDoId', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const ma = maDotHopLe(req.params.ma);
  if (!ma) return res.status(400).json({ success: false, message: 'Công đoạn này không ghi theo đợt.' });
  await xoaMotDot(pool, order, ma, req, res);
});
router.delete('/orders/:maDH/ghinhankhonhap/:tienDoId', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  await xoaMotDot(pool, order, 'KN', req, res);   // v8.74: đường dẫn cũ
});

/* v5.85: DANH SÁCH PHIẾU XUẤT KHO VẢI CỦA 1 ĐƠN — cho popup "bấm vào trạng thái Đã xuất kho ở màn
   Chỉ định vải SX để xem đã xuất những phiếu nào". Đặt ở qlsx.js (gate 'chidinhvaisx') thay vì gọi
   sang /api/khovai/xuat để người chỉ làm QLSX không cần thêm quyền phân hệ Kho vải mới xem được. */
router.get('/chidinhvaisx/:maDH/phieuxuat', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const rows = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT p.PhieuXuatID, p.NgayXuat, p.MaDon, p.NguoiNhan, p.GhiChu, u.HoTen AS NguoiTao,
      (SELECT COUNT(*) FROM PhieuXuatVaiChiTiet ct WHERE ct.PhieuXuatID = p.PhieuXuatID) AS SoLuongCay,
      ISNULL((SELECT SUM(ct.KGXuat) FROM PhieuXuatVaiChiTiet ct WHERE ct.PhieuXuatID = p.PhieuXuatID), 0) AS TongKGXuat,
      ISNULL((SELECT SUM(ct.SoMet) FROM PhieuXuatVaiChiTiet ct WHERE ct.PhieuXuatID = p.PhieuXuatID), 0) AS TongMet
    FROM PhieuXuatVai p
    LEFT JOIN Users u ON u.UserID = p.NguoiTaoID
    WHERE p.DonHangID = @id
    ORDER BY p.PhieuXuatID DESC`)).recordset;
  res.json({ success: true, data: rows });
});
/* v5.99 — XÓA 1 SỔ CẮT (1 bản ghi tiến độ công đoạn Cắt).
   Xóa hết cây của sổ + tổng SL cái theo màu của sổ + danh sách trải vải, rồi xóa bản ghi tiến độ.
   HỆ QUẢ (đã ghi rõ trong hộp xác nhận ở frontend): tổng SL cắt của đơn giảm đi đúng phần của sổ này,
   nên các con số phía sau đọc theo SL cắt (Kho nhập đối chiếu, lương trải vải cắt, báo cáo năng suất)
   sẽ đổi theo. KHÔNG kéo lùi con trỏ công đoạn của đơn — công đoạn sau vẫn đang làm dở phần đã cắt. */
router.delete('/orders/:maDH/socat/:tienDoId', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const td = (await pool.request().input('id', sql.Int, req.params.tienDoId).query(`
      SELECT td.TienDoID, td.DonHangID, c.MaCongDoan FROM TienDoSanXuat td
      JOIN CongDoanSanXuat c ON c.StageID = td.StageID WHERE td.TienDoID=@id`)).recordset[0];
    if (!td || td.DonHangID !== order.DonHangID) return res.status(404).json({ success: false, message: 'Không tìm thấy sổ cắt của đơn hàng này.' });
    if (td.MaCongDoan !== 'CAT') return res.status(400).json({ success: false, message: 'Bản ghi này không phải công đoạn Cắt — không xóa ở đây.' });

    const id = Number(req.params.tienDoId);
    // Xóa con trước rồi mới xóa cha (không phụ thuộc vào việc khóa ngoại có CASCADE hay không).
    for (const sql1 of [
      'DELETE FROM TienDoCatChiTietCay WHERE TienDoID=@id',
      'DELETE FROM TienDoChiTietMau WHERE TienDoID=@id',
      'DELETE FROM TienDoTraiVai WHERE TienDoID=@id'
    ]) {
      try { await pool.request().input('id', sql.Int, id).query(sql1); } catch (e) { /* bảng có thể không tồn tại ở DB cũ */ }
    }
    const kq = await pool.request().input('id', sql.Int, id).query('DELETE FROM TienDoSanXuat WHERE TienDoID=@id');
    if (!kq.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Sổ cắt đã bị xóa trước đó.' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Không xóa được sổ cắt: ' + err.message });
  }
});

/* v5.97: CHI TIẾT 1 PHIẾU XUẤT KHO VẢI — để bấm thẳng vào phiếu trong popup "đã xuất kho" là xem
   được nội dung phiếu, không phải sang phân hệ Quản lý kho vải. Cố ý đặt ở qlsx.js (gate
   'chidinhvaisx') để người chỉ làm QLSX cũng xem được mà không cần cấp quyền phân hệ Kho vải.
   Chỉ trả phiếu THUỘC ĐÚNG đơn hàng đó — không thành cửa xem mọi phiếu xuất trong kho. */
router.get('/chidinhvaisx/:maDH/phieuxuat/:phieuId', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const header = (await pool.request().input('id', sql.Int, req.params.phieuId).input('dh', sql.Int, order.DonHangID).query(`
    SELECT p.PhieuXuatID, p.NgayXuat, p.MaDon, p.Chuyen, p.NguoiNhan, p.MucDich, p.GhiChu,
           d.MaDH, d.TenSanPham, u.HoTen AS NguoiTao,
           ${/* v7.67: gộp cả mã rập khai lúc GHI TIẾN ĐỘ. Bảng dẫn xuất `z` KHÔNG tham chiếu cột
                ngoài (SQL Server chỉ cho phép việc đó qua APPLY) — điều kiện lọc theo đơn nằm ở
                WHERE của câu bao ngoài. */''}
           STUFF((SELECT DISTINCT ', ' + z.MaRap FROM
                    (SELECT sd.DonHangID, sd.MaRap FROM DonHangChiTietSoDo sd
                     UNION ALL
                     SELECT td.DonHangID, td.MaRap FROM TienDoSanXuat td) z
                  WHERE z.DonHangID = p.DonHangID AND z.MaRap IS NOT NULL AND LTRIM(RTRIM(z.MaRap)) <> ''
                  FOR XML PATH('')), 1, 2, '') AS MaRap
    FROM PhieuXuatVai p
    LEFT JOIN DonHangSanXuat d ON d.DonHangID = p.DonHangID
    LEFT JOIN Users u ON u.UserID = p.NguoiTaoID
    WHERE p.PhieuXuatID = @id AND p.DonHangID = @dh`)).recordset[0];
  if (!header) return res.status(404).json({ success: false, message: 'Không tìm thấy phiếu xuất của đơn hàng này.' });
  const lines = (await pool.request().input('id', sql.Int, req.params.phieuId).query(`
    SELECT ct.KGXuat, ct.SoMet, ct.KieuVai, vc.MaCay, vc.KhoVaiThucTe, dv.MaVai, lv.TenLoaiVai, ms.TenMau
    FROM PhieuXuatVaiChiTiet ct
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    LEFT JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    WHERE ct.PhieuXuatID = @id ORDER BY ct.ID`)).recordset;
  res.json({ success: true, data: { header, lines } });
});
router.get('/chidinhvaisx/:maDH/phieu', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const phieu = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT ISNULL(TenPhieu, N'') AS TenPhieu, COUNT(*) AS SoDong
    FROM ChiDinhVaiSX WHERE DonHangID=@id GROUP BY ISNULL(TenPhieu, N'') ORDER BY ISNULL(TenPhieu, N'')`)).recordset;
  const _sd = await getSoDoList(pool, order.DonHangID);
  const MaRap = [...new Set(_sd.map(s => s.MaRap).filter(Boolean))].join(', ');
  res.json({ success: true, data: { order: { MaDH: order.MaDH, TenSanPham: order.TenSanPham, MaRap }, phieu } });
});
router.get('/chidinhvaisx/:maDH', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const ten = req.query.ten != null ? String(req.query.ten) : '';   // v5.54: lọc theo BẢN
  /* v7.98: tra them SoDoID / SoLop / PhanTramHaoHut (dinh luong vai — migration_v699). Dung
     coCotQLSX() (helper CO SAN trong file nay, co cache) de man hinh KHONG TRANG khi CSDL chua chay
     migration: thieu cot thi tra NULL va frontend tu an dai "Dinh luong". */
  const coDL = await coCotQLSX(pool, 'ChiDinhVaiSX', 'SoDoID');
  const rows = (await pool.request().input('id', sql.Int, order.DonHangID).input('ten', sql.NVarChar, ten).query(`
    SELECT cd.Id, cd.Kieu, cd.LoaiVaiID, cd.MauSacID, cd.SoKGYeuCau, cd.SoMet, cd.DVTVaiYeuCau, lv.TenLoaiVai, ms.TenMau
      ${coDL ? ', cd.SoDoID, cd.SoLop, cd.PhanTramHaoHut'
             : ", CAST(NULL AS INT) AS SoDoID, CAST(NULL AS DECIMAL(10,2)) AS SoLop, CAST(NULL AS DECIMAL(6,2)) AS PhanTramHaoHut"}
    FROM ChiDinhVaiSX cd
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = cd.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = cd.MauSacID
    WHERE cd.DonHangID=@id AND ISNULL(cd.TenPhieu, N'')=@ten ORDER BY cd.Kieu, cd.Id`)).recordset;
  const _sd = await getSoDoList(pool, order.DonHangID);   // v5.52
  const MaRap = [...new Set(_sd.map(s => s.MaRap).filter(Boolean))].join(', ');
  /* v7.98: tra LUON ca danh sach so do — truoc day goi getSoDoList roi chi lay MaRap rot mat phan
     con lai. Form dinh luong can MetSoDoDai/KhoVaiSoDo cua tung so do de tinh, khong the goi API
     khac vi mo hinh so do la "nhieu dong o cap don hang" (migration_v513). */
  const soDo = _sd.map(s => ({ ID: s.ID, MetSoDoDai: s.MetSoDoDai, KhoVaiSoDo: s.KhoVaiSoDo, MaRap: s.MaRap, GhiChu: s.GhiChu }));
  res.json({ success: true, data: { order: { MaDH: order.MaDH, TenSanPham: order.TenSanPham, MaRap }, ten, rows, soDo, coDinhLuong: coDL } });
});
router.put('/chidinhvaisx/:maDH', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const ten = req.body.ten != null ? String(req.body.ten).trim() : '';       // v5.54: tên bản (mới)
    const oldTen = req.body.oldTen != null ? String(req.body.oldTen) : ten;     // bản đang sửa (để ghi đè/đổi tên)
    // Ghi đè theo BẢN: xóa dòng của bản cũ rồi chèn lại với tên bản mới (hỗ trợ đổi tên).
    await pool.request().input('id', sql.Int, order.DonHangID).input('ot', sql.NVarChar, oldTen)
      .query(`DELETE FROM ChiDinhVaiSX WHERE DonHangID=@id AND ISNULL(TenPhieu, N'')=@ot`);
    /* v7.98: co cot dinh luong hay chua (migration_v699). Chua chay migration thi VAN LUU BINH THUONG
       phan chi dinh, chi bo qua 3 cot moi — khong de man hinh chet vi thieu cot. */
    const coDL = await coCotQLSX(pool, 'ChiDinhVaiSX', 'SoDoID');
    const soHoacNull = (v) => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);
    for (const it of items) {
      const lv = await resolveLoaiVaiId(pool, it.tenLoaiVai);   // gõ tự do -> tự tạo trong danh mục nếu chưa có
      const ms = await resolveMauSacIdQ(pool, it.tenMau);
      if (!lv && !ms && (it.soKG === '' || it.soKG == null) && (it.soMet === '' || it.soMet == null)) continue;
      await pool.request()
        .input('dh', sql.Int, order.DonHangID)
        .input('ten', sql.NVarChar, ten)
        .input('kieu', sql.NVarChar, KIEU_VAI_CHI_DINH(it.kieu))
        .input('lv', sql.Int, lv)
        .input('ms', sql.Int, ms)
        .input('kg', sql.Decimal(10, 2), (it.soKG === '' || it.soKG == null) ? null : Number(it.soKG))
        .input('met', sql.Decimal(10, 2), (it.soMet === '' || it.soMet == null) ? null : Number(it.soMet))   // v5.50
        .input('dvt', sql.NVarChar, it.dvt || 'Kg')
        .input('sodo', sql.Int, coDL ? soHoacNull(it.soDoId) : null)
        .input('solop', sql.Decimal(10, 2), coDL ? soHoacNull(it.soLop) : null)
        .input('hh', sql.Decimal(6, 2), coDL ? soHoacNull(it.phanTramHaoHut) : null)
        .query(`INSERT INTO ChiDinhVaiSX (DonHangID, TenPhieu, Kieu, LoaiVaiID, MauSacID, SoKGYeuCau, SoMet, DVTVaiYeuCau
                  ${coDL ? ', SoDoID, SoLop, PhanTramHaoHut' : ''})
                VALUES (@dh, @ten, @kieu, @lv, @ms, @kg, @met, @dvt
                  ${coDL ? ', @sodo, @solop, @hh' : ''})`);
    }
    /* ============================================================================================
       v7.37 TANG 2b — CANH BAO NGAY LUC KHAI, khong de nguoi khai tu phat hien luc di xuat kho.
       Chan doan lai chinh cac dong vua luu: dong nao khong ghep duoc cay vai nao con hang thi tra
       ve ly do cu the (LECH-ID / THIEU-ID / CHUA-NHAP / HET-THAT...). Dung CHUNG ham voi tang 3 va
       CLI nen ba noi khong the ket luan khac nhau.
       KHONG chan viec luu: chi dinh truoc - mua vai sau la nghiep vu that (xem ghi chu v5.47.2).
       Chi bao de nguoi khai biet ngay. Bao loi o day cung khong duoc lam vo ket qua luu, nen boc
       try/catch rieng.
       ============================================================================================ */
    let canhBao = [];
    try {
      const cd = await chanDoanDon(pool, sql, order.DonHangID);
      canhBao = cd.filter(x => !x.xuatDuoc && (ten === '' ? true : String(x.TenPhieu || '') === ten))
        .map(x => ({ id: x.Id, nhan: x.nhan, lyDo: x.lyDo, kieu: x.Kieu }));
    } catch (e) {
      console.warn('[qlsx PUT /chidinhvaisx] khong chan doan duoc:', e.message);
    }
    res.json({ success: true, canhBao });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu chỉ định vải SX: ' + err.message }); }
});
router.delete('/chidinhvaisx/:maDH', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'chidinhvaisx'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const ten = req.query.ten != null ? String(req.query.ten) : '';   // v5.54: xóa 1 BẢN
    await pool.request().input('id', sql.Int, order.DonHangID).input('ten', sql.NVarChar, ten)
      .query(`DELETE FROM ChiDinhVaiSX WHERE DonHangID=@id AND ISNULL(TenPhieu, N'')=@ten`);
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ==================================================================================================
   v6.04 — ĐỊNH MỨC & HAO HỤT (chuyển từ phân hệ Kho vải sang đây)
   Khác bản cũ ở 4 điểm (đúng yêu cầu người dùng):
     1) Khai theo ĐÚNG 1 LỆNH SX chọn từ danh sách (DinhMucVai.DonHangID) — bỏ hẳn việc gõ "Tên mẫu hàng"
        phải khớp CHỮ với Tên sản phẩm (lệch 1 dấu cách là báo cáo trống, đây là gốc của mọi sai sót cũ).
     2) Khai theo LOẠI VẢI (LoaiVaiID) — không theo từng mã vải/mã cây.
     3) Chọn ĐƠN VỊ TÍNH cho định mức: Kg hoặc Mét (vải quản lý cả 2 kiểu).
     4) "SL hoàn thành" = SL NHẬP KHO thực tế (tiến độ công đoạn 'KN'), không phải TongSoLuong × %.
   Bảng DinhMucVai giữ nguyên + 3 cột mới (migration_v664.sql). Route cũ ở khovai.js còn nhưng tab đã bỏ.
   ================================================================================================== */
/* v6.06 — MÃ RẬP của 1 đơn: gộp CẢ 2 NGUỒN.
   Nguồn chính: bảng Sơ đồ (DonHangChiTietSoDo.MaRap) — công đoạn Kỹ thuật khai từ v5.13.
   Nguồn cũ: TienDoSanXuat.MaRap — các lần Ghi tiến độ Kỹ thuật TRƯỚC v5.13 ghi thẳng vào cột này.
   Chỉ đọc 1 nguồn là đơn cũ hiện TRỐNG mã rập dù Kỹ thuật đã cập nhật (đúng lỗi người dùng báo).
   Cùng tinh thần với cách sổ cắt lấy bù ISNULL(td.MaRap, sd.MaRap) ở v5.89.
   v7.67: công thức dời sang utils/maRapCuaDon.js để routes/tailieukythuat.js dùng CHUNG — trước đây
   file đó giữ bản chỉ đọc bảng Sơ đồ nên mọi bản in Tài liệu may/đóng gói trắng mã rập. */
async function getMaRapCuaDon(pool, donHangId) {
  return maRapCuaDon(pool, sql, donHangId);
}
/* v6.06 — ĐƠN VỊ TÍNH của đơn (theo ĐÚNG cái đã khai ở Ra lệnh sản xuất): lấy ĐVT của dòng Cấu trúc vải
   đầu tiên có khai (DonHangChiTietVai.DonViTinh — đúng nguồn mà bản in Lệnh SX đang dùng), thiếu thì lùi
   về "Đơn vị chính" của dòng Đơn vị quy đổi đã chọn, cuối cùng mới mặc định 'Cái'. */
async function getDonViTinhCuaDon(pool, donHangId) {
  const r = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT TOP 1 ct.DonViTinh FROM DonHangChiTietVai ct
    WHERE ct.DonHangID = @id AND LTRIM(RTRIM(ISNULL(ct.DonViTinh, N''))) <> N''
    ORDER BY ct.ID`)).recordset[0];
  if (r && r.DonViTinh) return String(r.DonViTinh).trim();
  const q = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT dvqd.DonViChinh FROM DonHangSanXuat d
    JOIN DanhMucDonViQuyDoi dvqd ON dvqd.ID = d.DonViQuyDoiID WHERE d.DonHangID = @id`)).recordset[0];
  return (q && q.DonViChinh) ? String(q.DonViChinh).trim() : 'Cái';
}
async function getKhoNhapStageId(pool) {
  const r = (await pool.request().query("SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan = 'KN'")).recordset[0];
  return r ? r.StageID : null;
}
// KG/mét đã cấp cho 1 đơn, gom theo LOẠI VẢI (nguồn duy nhất: phiếu xuất kho vải gắn đơn hàng này).
async function getVaiDaCapTheoLoai(pool, donHangId) {
  const rows = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT dv.LoaiVaiID, lv.TenLoaiVai,
           ISNULL(SUM(ct.KGXuat), 0) AS TongKG,
           ISNULL(SUM(ct.SoMet), 0) AS TongMet
    FROM PhieuXuatVai px
    JOIN PhieuXuatVaiChiTiet ct ON ct.PhieuXuatID = px.PhieuXuatID
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    WHERE px.DonHangID = @id
    GROUP BY dv.LoaiVaiID, lv.TenLoaiVai`)).recordset;
  return rows.map(r => ({
    LoaiVaiID: r.LoaiVaiID, TenLoaiVai: r.TenLoaiVai || '',
    TongKG: Math.round((Number(r.TongKG) || 0) * 100) / 100,
    TongMet: Math.round((Number(r.TongMet) || 0) * 100) / 100
  }));
}
async function getDinhMucRows(pool, donHangId) {
  return (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT dm.ID, dm.LoaiVaiID, lv.TenLoaiVai, dm.DinhMucKGTrenSP, dm.DonViTinh, dm.TyLeHaoHut, dm.GhiChu
    FROM DinhMucVai dm
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dm.LoaiVaiID
    WHERE dm.DonHangID = @id
    ORDER BY dm.ID`)).recordset;
}
// Danh sách lệnh SX để chọn (kèm: đã khai mấy dòng định mức, SL nhập kho, có vượt định mức không).
router.get('/dinhmuc', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'dinhmuc'), async (req, res) => {
  const pool = await getPool();
  /* v6.05: danh sách kèm MÃ RẬP + đơn vị quy đổi (cột số lượng hiện được ĐVT) + ảnh sản phẩm.
     v6.06: mã rập và ĐVT lấy qua getMaRapCuaDon/getDonViTinhCuaDon (gộp đủ nguồn — xem 2 hàm đó). */
  const orders = (await pool.request().query(`
    SELECT d.DonHangID, d.MaDH, d.TenSanPham, d.MaSanPham, d.TongSoLuong, d.TrangThai, d.AnhSanPham,
           d.HeSoQuyDoi, dvqd.DonViQuyDoi AS TenDonViQuyDoi, dvqd.PhepTinh AS PhepTinhQuyDoi,
           (SELECT COUNT(*) FROM DinhMucVai dm WHERE dm.DonHangID = d.DonHangID) AS SoDongDinhMuc
    FROM DonHangSanXuat d
    LEFT JOIN DanhMucDonViQuyDoi dvqd ON dvqd.ID = d.DonViQuyDoiID
    ORDER BY d.DonHangID DESC`)).recordset;
  const knStage = await getKhoNhapStageId(pool);
  for (const o of orders) {
    o.SLNhapKho = knStage ? await getStageActualQty(pool, o.DonHangID, knStage) : 0;
    o.MaRap = await getMaRapCuaDon(pool, o.DonHangID);              // v6.06
    o.DonViTinhLenh = await getDonViTinhCuaDon(pool, o.DonHangID);   // v6.06
  }
  res.json({ success: true, data: orders });
});
// Định mức + báo cáo hao hụt của ĐÚNG 1 lệnh SX.
router.get('/dinhmuc/:maDH', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'dinhmuc'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const knStage = await getKhoNhapStageId(pool);
  const slNhapKho = knStage ? await getStageActualQty(pool, order.DonHangID, knStage) : 0;
  const rows = await getDinhMucRows(pool, order.DonHangID);
  const daCap = await getVaiDaCapTheoLoai(pool, order.DonHangID);
  const capCua = (loaiVaiId) => daCap.find(x => String(x.LoaiVaiID) === String(loaiVaiId)) || null;

  const lam2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const baoCao = rows.map(r => {
    const laMet = String(r.DonViTinh || 'Kg').trim().toLowerCase().indexOf('m') === 0;   // 'Mét'/'m' -> mét
    const c = capCua(r.LoaiVaiID);
    const daCapSo = c ? (laMet ? c.TongMet : c.TongKG) : 0;
    const dinhMuc = Number(r.DinhMucKGTrenSP) || 0;
    const lyThuyet = lam2(dinhMuc * slNhapKho);
    const haoHut = dinhMuc > 0 ? lam2(daCapSo - lyThuyet) : null;
    const haoHutPT = (lyThuyet > 0) ? Math.round(((daCapSo - lyThuyet) / lyThuyet) * 1000) / 10 : null;
    const choPhep = r.TyLeHaoHut == null ? null : Number(r.TyLeHaoHut);
    return {
      ID: r.ID, LoaiVaiID: r.LoaiVaiID, TenLoaiVai: r.TenLoaiVai || '',
      DinhMuc: dinhMuc || null, DonViTinh: r.DonViTinh || 'Kg', TyLeHaoHut: choPhep, GhiChu: r.GhiChu || '',
      DaCap: lam2(daCapSo), LyThuyet: dinhMuc > 0 ? lyThuyet : null, HaoHut: haoHut, HaoHutPhanTram: haoHutPT,
      VuotDinhMuc: haoHutPT != null && choPhep != null && haoHutPT > choPhep
    };
  });
  // Loại vải ĐÃ CẤP nhưng CHƯA khai định mức — vẫn phải hiện ra, nếu không sẽ tưởng là đã tính hết.
  const thieu = daCap
    .filter(c => c.LoaiVaiID != null && !rows.some(r => String(r.LoaiVaiID) === String(c.LoaiVaiID)))
    .map(c => ({
      ID: null, LoaiVaiID: c.LoaiVaiID, TenLoaiVai: c.TenLoaiVai, DinhMuc: null, DonViTinh: null,
      TyLeHaoHut: null, GhiChu: '', DaCap: c.TongKG, DaCapMet: c.TongMet,
      LyThuyet: null, HaoHut: null, HaoHutPhanTram: null, VuotDinhMuc: false, ChuaKhai: true
    }));
  res.json({
    success: true,
    data: {
      order: {
        MaDH: order.MaDH, TenSanPham: order.TenSanPham, MaSanPham: order.MaSanPham,
        TongSoLuong: order.TongSoLuong, HeSoQuyDoi: order.HeSoQuyDoi,
        TenDonViQuyDoi: order.TenDonViQuyDoi, PhepTinhQuyDoi: order.PhepTinhQuyDoi,
        // v6.05: mã rập (Kỹ thuật cập nhật) + ảnh sản phẩm — hiện ở màn nhập liệu và bản in.
        // v6.06: mã rập gộp cả 2 nguồn + ĐVT lấy đúng theo Ra lệnh sản xuất (xem 2 hàm helper).
        MaRap: await getMaRapCuaDon(pool, order.DonHangID),
        DonViTinhLenh: await getDonViTinhCuaDon(pool, order.DonHangID),
        AnhSanPham: order.AnhSanPham || null,
        Size: order.Size || null
      },
      slNhapKho, rows: baoCao.concat(thieu), daCap
    }
  });
});
// Ghi đè toàn bộ dòng định mức của 1 lệnh SX (cùng cách làm với Chỉ định vải SX: xóa hết rồi chèn lại).
router.put('/dinhmuc/:maDH', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'dinhmuc'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const hopLe = items.filter(it => it.loaiVaiId);
    const trung = hopLe.map(it => String(it.loaiVaiId)).filter((v, i, a) => a.indexOf(v) !== i);
    if (trung.length) return res.status(400).json({ success: false, message: 'Có loại vải bị khai TRÙNG — mỗi loại vải chỉ 1 dòng định mức.' });

    await pool.request().input('id', sql.Int, order.DonHangID).query('DELETE FROM DinhMucVai WHERE DonHangID=@id');
    for (const it of hopLe) {
      await pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        // MauHang giữ lại để tương thích dữ liệu/route cũ (NOT NULL trong schema) — ghi Tên sản phẩm của đơn.
        .input('MauHang', sql.NVarChar, order.TenSanPham || order.MaDH)
        .input('LoaiVaiID', sql.Int, it.loaiVaiId)
        .input('DinhMuc', sql.Decimal(10, 4), (it.dinhMuc === '' || it.dinhMuc == null) ? null : Number(it.dinhMuc))
        .input('DonViTinh', sql.NVarChar(20), (String(it.donViTinh || 'Kg').trim().toLowerCase().indexOf('m') === 0) ? 'Mét' : 'Kg')
        .input('TyLeHaoHut', sql.Decimal(5, 2), (it.tyLeHaoHut === '' || it.tyLeHaoHut == null) ? null : Number(it.tyLeHaoHut))
        .input('GhiChu', sql.NVarChar, it.ghiChu || null)
        .query(`INSERT INTO DinhMucVai (DonHangID, MauHang, LoaiVaiID, DinhMucKGTrenSP, DonViTinh, TyLeHaoHut, GhiChu)
                VALUES (@DonHangID, @MauHang, @LoaiVaiID, @DinhMuc, @DonViTinh, @TyLeHaoHut, @GhiChu)`);
    }
    res.json({ success: true, data: { soDong: hopLe.length } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu định mức: ' + err.message });
  }
});

/* ==================================================================================================
   v6.15 — GIÁ THÀNH SẢN PHẨM CỦA 1 LỆNH SẢN XUẤT
   Gom mọi chi phí ĐÃ CÓ trong hệ thống về 1 chỗ, không nhập lại số liệu:
     1. VẢI      = với TỪNG CÂY đã cắt: (kg/mét đã dùng khi cắt) × (đơn giá nhập CỦA CHÍNH CÂY ĐÓ).
                   Cây nào chưa khai "KG/mét đã dùng" thì lùi về KG đã XUẤT cho đơn của cây đó và ĐÁNH DẤU
                   (thiếu số liệu) — thà báo thiếu chứ không âm thầm tính 0.
     2. PHỤ KIỆN = SL xuất cho đơn × đơn giá của LẦN NHẬP GẦN NHẤT có đơn giá (phiếu XUẤT không có cột
                   đơn giá — xem migration_v54.sql). Mã nào chưa từng nhập có giá thì đánh dấu thiếu.
     3. GIA CÔNG NGOÀI = SL nhận × đơn giá hạng mục gia công (giống bảng lương gia công).
        MAY NHÀ LÀM    = Σ(SL giao × thành tiền/cái) — DÙNG ĐÚNG công thức của bảng lương khoán may
                         (dual-path: đơn giá mới DonHangDonGiaCongDoanMay.ThanhTien, cũ = DonGia × HeSo).
                         ⚠ Sửa công thức lương ở payroll.js thì phải sửa đồng bộ ở đây, kẻo 2 nơi lệch nhau.
     4. IN THÊU  = SL nhận × đơn giá hạng mục in thêu (quy tắc v6.01).
     5. CHI PHÍ CHUNG = các dòng nhập tay (bảng ChiPhiChungDonHang, migration_v665).
   Giá thành 1 SP = TỔNG / SL hoàn thành (ưu tiên SL NHẬP KHO thực tế; chưa nhập kho thì lấy SL cắt).
   ================================================================================================== */
async function tinhGiaThanh(pool, order) {
  const donHangId = order.DonHangID;
  const lam2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

  // ---- 1. VẢI theo từng cây đã cắt ----
  const coGiatCap = await coCotQLSX(pool, 'TienDoCatChiTietCay', 'SoCaiGiatCap');
  /* ================================================================================================
     v9.36 — PHÍ VẬN CHUYỂN CỘNG VÀO ĐƠN GIÁ VẢI Ở ĐÂY, VÀ CHỈ Ở ĐÂY.

     Nguyen 2026-11-09: *"giá vận chuyển để tính giá thành sản phẩm"* — nên nó vào đúng chỗ này, chứ
     KHÔNG vào `VaiCay.DonGiaNhap` (cột đó là tiền phải trả NCC, dùng chung với công nợ — xem khối
     ghi chú v9.36 ở utils/tienVaiNhap.js).

     Vì sao đơn giá cộng thêm là mô hình ĐÚNG cho chỗ này: giá thành nhân với `SoKgMetSuDung` —
     lượng vải ĐÃ CẮT, không phải lượng đã nhập. Phí dạng "đ/kg" vì thế tự chảy đúng tỉ lệ: cắt 60%
     cây thì gánh 60% phí, 40% còn lại nằm lại ở vải tồn. Nếu khai phí dạng "trọn gói một cây" thì
     phải tự chia tiếp theo tỉ lệ đã dùng — phức tạp hơn mà ra cùng kết quả.
     ================================================================================================ */
  const coPhiVCGT = await coCotPhiVanChuyen(pool);
  const colPhiVC = coPhiVCGT ? 'vc.PhiVanChuyenDonGia' : 'CAST(0 AS DECIMAL(14,2)) AS PhiVanChuyenDonGia';
  /* ================================================================================================
     v10.97 — LỆNH GIAO GIA CÔNG ĐÓNG GÓI: TIỀN VẢI LẤY TỪ PHIẾU XUẤT KHO, KHÔNG TỪ SỔ CẮT.

     Nguyen 21/12/2026: *"những lệnh sx mà tích vào gia công đóng gói giá vải lấy từ phiếu xuất kho
     để tính"*, và chốt thêm: *"không bao giờ có trường hợp [pha kênh]. chỉ có nhà làm + gia công.
     còn gia công đóng gói sẽ nguyên 1 lệnh"* ⇒ cờ DaGiaoGiaCongDongGoi đứng MỘT MÌNH, không cần
     xét kèm hai cờ kia.

     VÌ SAO PHẢI ĐỔI NGUỒN: câu dưới đây đi TỪ `TienDoCatChiTietCay` (sổ cắt). Lệnh nào không ghi sổ
     cắt thì KHÔNG CÓ DÒNG NÀO ⇒ tiền vải = 0, giá thành thiếu hẳn tiền vải mà không báo gì. Lệnh
     giao gia công đóng gói là cả lô vải đi ra ngoài, sổ cắt ở nhà không có.

     🔴 ĐỌC CỜ TỪ CSDL, KHÔNG ĐỌC `order.DaGiaoGiaCongDongGoi`: tinhGiaThanh() được gọi từ NĂM nơi
     (qlsx.js ×2, baocao.js, giaVonLenhSX.js, hangDoiGiaVon.js) và mỗi nơi nạp `order` bằng một câu
     SELECT khác nhau — có nơi không lấy cột này. Dựa vào `order` là nhánh mới im lặng không chạy ở
     vài đường, mà con số chạy vào GiaVonHangHoa thì không ai soi lại (§0.1-1).
     ================================================================================================ */
  const laDongGoi = await lenhDongGoi(pool, donHangId);   // v11.00: dùng chung, không chép câu SQL

  /* 🔴 HAI LỖI CÓ SẴN Ở ĐƯỜNG CŨ — ĐƯỜNG MỚI LÀM ĐÚNG, ĐƯỜNG CŨ CỐ Ý KHÔNG ĐỤNG.

     Nguyen 21/12/2026 chốt: *"chỉ lệnh sx tích cờ gia công đóng gói. còn 2 cờ nhà làm, gia công
     ĐỂ NGUYÊN."* ⇒ `sqlVaiSoCat` bên dưới giữ NGUYÊN VĂN bản đã chạy, không một ký tự khác (có
     phép kiểm so với bản commit). Hai lỗi dưới đây vì thế VẪN CÒN ở đường cũ:

     (a) PHIẾU TRẢ NHÀ CUNG CẤP BỊ TÍNH LÀ VẢI ĐÃ DÙNG. Nhánh lùi `KgDaXuatChoDon` của đường cũ chỉ
         lọc `px.DonHangID = @id`. Phiếu "Trả nhà cung cấp" (LaTraNCC, v6.66) cũng là PhieuXuatVai
         của chính đơn đó ⇒ vải trả lại NCC bị CỘNG vào vải đã dùng ⇒ giá thành cao hơn thật.

     (b) VẢI MUA THEO MÉT NHÂN NHẦM ĐẠI LƯỢNG. `VaiCay.DonGiaNhap` là giá/KG **hoặc** giá/mét tuỳ
         `PhieuNhapVai.DonViTinhGia` (luật dùng chung ở utils/tienVaiNhap.js), nhưng nhánh lùi của
         đường cũ luôn nhân với KGXuat.

     Sửa hai lỗi đó ở đường cũ sẽ ĐỔI GIÁ THÀNH của các lệnh nhà làm / gia công đang chạy — mà con
     số này chảy vào GiaVonHangHoa. Đó là việc riêng, phải Nguyen gật, không gộp lén vào đây.
     Hai hằng dưới đây CHỈ dùng cho đường đóng gói. */
  const coTraNCC = await coCotQLSX(pool, 'PhieuXuatVai', 'LaTraNCC');
  const dkKhongTra = coTraNCC ? ' AND ISNULL(px.LaTraNCC, 0) = 0' : '';
  const coMetXuat = await coCotQLSX(pool, 'PhieuXuatVaiChiTiet', 'SoMet');
  const coDVTGia = await coCotDonViTinhGia(pool);
  /* JOIN PhieuNhapVai là INNER an toàn: VaiCay.PhieuNhapID khai NOT NULL + khoá ngoại, không có
     cây mồ côi. Đổi sang LEFT cũng không sai, nhưng INNER nói đúng ràng buộc đang có. */
  // Lượng xuất quy về ĐÚNG đại lượng mà DonGiaNhap đang tính theo.
  const luongXuat = (coDVTGia && coMetXuat)

    ? `CASE WHEN pn.DonViTinhGia = N'Met' THEN ISNULL(ct.SoMet, 0) ELSE ISNULL(ct.KGXuat, 0) END`
    : 'ISNULL(ct.KGXuat, 0)';

  /* Đường THƯỜNG: đi từ sổ cắt, lùi về phiếu xuất khi chưa khai KG/mét đã dùng (hành vi cũ). */
  const sqlVaiSoCat = `
    SELECT vc.CayID, vc.MaCay, dv.MaVai, lv.TenLoaiVai, ms.TenMau, vc.DonGiaNhap,
           ${colPhiVC},
           SUM(ISNULL(cay.SoKgMetSuDung, 0)) AS KgMetDaDung,
           SUM(cay.SoLuongLop) AS TongLop,
           ISNULL((SELECT SUM(ct.KGXuat) FROM PhieuXuatVaiChiTiet ct
                   JOIN PhieuXuatVai px ON px.PhieuXuatID = ct.PhieuXuatID
                   WHERE ct.CayID = vc.CayID AND px.DonHangID = @id), 0) AS KgDaXuatChoDon
    FROM TienDoCatChiTietCay cay
    JOIN TienDoSanXuat td ON td.TienDoID = cay.TienDoID
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID AND c.MaCongDoan = 'CAT'
    JOIN VaiCay vc ON vc.CayID = cay.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    WHERE td.DonHangID = @id
    GROUP BY vc.CayID, vc.MaCay, dv.MaVai, lv.TenLoaiVai, ms.TenMau, vc.DonGiaNhap${coPhiVCGT ? ', vc.PhiVanChuyenDonGia' : ''}
    ORDER BY vc.MaCay`;

  /* Đường GIAO GIA CÔNG ĐÓNG GÓI: đi THẲNG từ phiếu xuất kho. Trả `KgMetDaDung = 0` để nhánh
     `.map()` bên dưới tự lấy `KgDaXuatChoDon` — một bộ xử lý, không chép đôi.
     ĐƠN GIÁ vẫn là `DonGiaNhap + PhiVanChuyenDonGia` y hệt đường kia: đổi nguồn LƯỢNG, KHÔNG đổi
     công thức GIÁ (§0.2 — một nghiệp vụ một công thức). */
  const sqlVaiPhieuXuat = `
    SELECT vc.CayID, vc.MaCay, dv.MaVai, lv.TenLoaiVai, ms.TenMau, vc.DonGiaNhap,
           ${colPhiVC},
           CAST(0 AS DECIMAL(18,2)) AS KgMetDaDung,
           CAST(0 AS INT) AS TongLop,
           SUM(${luongXuat}) AS KgDaXuatChoDon
    FROM PhieuXuatVaiChiTiet ct
    JOIN PhieuXuatVai px ON px.PhieuXuatID = ct.PhieuXuatID
    JOIN VaiCay vc ON vc.CayID = ct.CayID
    JOIN PhieuNhapVai pn ON pn.PhieuNhapID = vc.PhieuNhapID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    WHERE px.DonHangID = @id${dkKhongTra}
    GROUP BY vc.CayID, vc.MaCay, dv.MaVai, lv.TenLoaiVai, ms.TenMau, vc.DonGiaNhap${coPhiVCGT ? ', vc.PhiVanChuyenDonGia' : ''}
    ORDER BY vc.MaCay`;

  const vai = (await pool.request().input('id', sql.Int, donHangId)
    .query(laDongGoi ? sqlVaiPhieuXuat : sqlVaiSoCat)).recordset.map(r => {
      const daDung = Number(r.KgMetDaDung) || 0;
      const thieuSL = daDung <= 0;
      const sl = thieuSL ? (Number(r.KgDaXuatChoDon) || 0) : daDung;
      const dgHang = Number(r.DonGiaNhap) || 0;
      const dgPhi = Number(r.PhiVanChuyenDonGia) || 0;
      const dg = dgHang + dgPhi;   // v9.36 — xem khối ghi chú trên
      return {
        MaCay: r.MaCay, MaVai: r.MaVai, TenLoaiVai: r.TenLoaiVai || '', TenMau: r.TenMau || '',
        SoLuong: lam2(sl), DonGia: dg, ThanhTien: lam2(sl * dg),
        /* Tách ra để bảng giá thành NÓI ĐƯỢC phí nằm ở đâu. Gộp vào một con số thì người xem thấy
           đơn giá khác hẳn giá trên phiếu nhập và tưởng hệ thống tính sai. */
        DonGiaHang: dgHang, DonGiaPhiVC: dgPhi, TienPhiVC: lam2(sl * dgPhi),
        TongLop: Number(r.TongLop) || 0,
        /* Lệnh đóng gói: KHÔNG có sổ cắt là ĐÚNG THEO THIẾT KẾ, nên "thiếu" chỉ khi xuất kho = 0. */
        ThieuSoLuong: laDongGoi ? (sl <= 0) : thieuSL, ThieuDonGia: dg <= 0,
        /* 🔴 Nói rõ số này ở đâu ra, ngay trên bảng giá thành. Đổi nguồn tiền mà không nói thì
           người xem không có cách nào biết vì sao con số khác hôm qua. */
        NguonSoLuong: laDongGoi
          ? 'KG/mét ĐÃ XUẤT KHO cho đơn (lệnh giao gia công đóng gói — không tính theo sổ cắt)'
          : (thieuSL ? 'KG đã xuất cho đơn (chưa khai KG/mét đã dùng ở sổ cắt)' : 'KG/mét đã dùng ở sổ cắt')
      };
    });

  // ---- 2. PHỤ KIỆN đã xuất cho đơn ----
  const phuKien = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.DonViCoBan,
           SUM(ct.SoLuong) AS SoLuong,
           (SELECT TOP 1 n.DonGia FROM PhieuPhuKienChiTiet n
              JOIN PhieuPhuKien pn ON pn.PhieuID = n.PhieuID
              WHERE n.PhuKienID = dm.PhuKienID AND pn.LoaiPhieu = N'Nhập' AND ISNULL(n.DonGia, 0) > 0
              ORDER BY pn.Ngay DESC, pn.PhieuID DESC) AS DonGia
    FROM PhieuPhuKienChiTiet ct
    JOIN PhieuPhuKien p ON p.PhieuID = ct.PhieuID
    JOIN DanhMucPhuKien dm ON dm.PhuKienID = ct.PhuKienID
    LEFT JOIN LoaiPhuKien lpk ON lpk.LoaiPhuKienID = dm.LoaiPhuKienID
    WHERE p.DonHangID = @id AND p.LoaiPhieu = N'Xuất'
    GROUP BY dm.PhuKienID, dm.MaPhuKien, dm.TenPhuKien, lpk.TenLoai, dm.DonViCoBan
    ORDER BY dm.MaPhuKien`)).recordset.map(r => {
      const sl = Number(r.SoLuong) || 0, dg = Number(r.DonGia) || 0;
      return {
        MaPhuKien: r.MaPhuKien, TenPhuKien: r.TenPhuKien, TenLoai: r.TenLoai || '', DonVi: r.DonViCoBan || '',
        SoLuong: lam2(sl), DonGia: dg, ThanhTien: lam2(sl * dg), ThieuDonGia: dg <= 0
      };
    });

  // ---- 3a. GIA CÔNG NGOÀI ----
  const giaCong = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT ncc.TenNha, hm.TenHangMuc, ISNULL(ct.SoLuongNhan, 0) AS SoLuong,
           ISNULL(ISNULL(dhg.DonGia, hm.DonGiaMacDinh), 0) AS DonGia
    FROM DonHangChiTietNhaGiaCong ct
    LEFT JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = ct.NhaGiaCongID
    LEFT JOIN HangMucGiaCong hm ON hm.HangMucGiaCongID = ct.HangMucGiaCongID
    OUTER APPLY (SELECT TOP 1 x.DonGia FROM DonHangHangMucGiaCong x
                 WHERE x.HangMucGiaCongID = ct.HangMucGiaCongID AND x.DonHangID = ct.DonHangID
                 ORDER BY ISNULL(x.TenPhieu, N''), x.ID) dhg
    WHERE ct.DonHangID = @id
    ORDER BY ncc.TenNha`)).recordset.map(r => ({
      TenNha: r.TenNha || '', TenHangMuc: r.TenHangMuc || '', SoLuong: Number(r.SoLuong) || 0,
      DonGia: Number(r.DonGia) || 0, ThanhTien: lam2((Number(r.SoLuong) || 0) * (Number(r.DonGia) || 0))
    }));

  // ---- 3b. MAY NHÀ LÀM (lương khoán may của chính đơn này) ----
  const mayNhaLam = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT ISNULL(dm.TenCongDoan, cm.TenCongDoan) AS TenCongDoan, nv.HoTen, pc.SoLuong,
           ISNULL(dm.ThanhTien, ISNULL(ISNULL(dhg.DonGia, g.DonGia), 0) * ISNULL(ISNULL(dhg.HeSo, g.HeSo), 1)) AS DonGia
    FROM PhanCongMay pc
    JOIN TienDoSanXuat td ON td.TienDoID = pc.TienDoID
    LEFT JOIN NhanVien nv ON nv.NhanVienID = pc.NhanVienID
    LEFT JOIN DonHangDonGiaCongDoanMay dm ON dm.ID = pc.DonGiaCongDoanMayID
    LEFT JOIN CongDoanMay cm ON cm.CongDoanMayID = pc.CongDoanMayID
    LEFT JOIN DonHangCongDoanMay dhg ON dhg.DonHangID = td.DonHangID AND dhg.CongDoanMayID = pc.CongDoanMayID
    LEFT JOIN DonGiaCongDoanMay g ON g.CongDoanMayID = pc.CongDoanMayID
    WHERE td.DonHangID = @id
    ORDER BY ISNULL(dm.TenCongDoan, cm.TenCongDoan), nv.HoTen`)).recordset.map(r => ({
      TenCongDoan: r.TenCongDoan || '', HoTen: r.HoTen || '', SoLuong: Number(r.SoLuong) || 0,
      DonGia: Number(r.DonGia) || 0, ThanhTien: lam2((Number(r.SoLuong) || 0) * (Number(r.DonGia) || 0))
    }));

  // ---- 4. IN THÊU ----
  const coHM = await coCotQLSX(pool, 'DonHangNhaInTheu', 'HangMucInThe');
  const hmCol = coHM ? 'it.HangMucInThe' : "CAST(NULL AS NVARCHAR(200))";
  const inThe = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT ncc.TenNha, ${hmCol} AS HangMucInThe, ISNULL(it.SoLuongNhan, 0) AS SoLuong,
           CASE WHEN LTRIM(RTRIM(ISNULL(${hmCol}, N''))) <> N'' THEN ISNULL(hm.DonGia, 0)
                ELSE ISNULL(dg.TongDonGia, 0) END AS DonGia
    FROM DonHangNhaInTheu it
    LEFT JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = it.NhaInID
    OUTER APPLY (SELECT SUM(x.DonGia) AS TongDonGia FROM DonHangDonGiaInThe x
                 WHERE x.DonHangID = it.DonHangID
                   AND ISNULL(x.TenPhieu, N'') = (SELECT MIN(ISNULL(y.TenPhieu, N'')) FROM DonHangDonGiaInThe y WHERE y.DonHangID = it.DonHangID)) dg
    OUTER APPLY (SELECT TOP 1 x.DonGia FROM DonHangDonGiaInThe x
                 WHERE x.DonHangID = it.DonHangID
                   AND LTRIM(RTRIM(ISNULL(x.Ten, N''))) = LTRIM(RTRIM(ISNULL(${hmCol}, N'')))
                 ORDER BY ISNULL(x.TenPhieu, N''), x.ID) hm
    WHERE it.DonHangID = @id
    ORDER BY ncc.TenNha`)).recordset.map(r => ({
      TenNha: r.TenNha || '', HangMucInThe: r.HangMucInThe || '', SoLuong: Number(r.SoLuong) || 0,
      DonGia: Number(r.DonGia) || 0, ThanhTien: lam2((Number(r.SoLuong) || 0) * (Number(r.DonGia) || 0))
    }));

  /* ---- 4b. BỘ PHẬN CẮT (tiền bàn cắt) ----
     Dùng ĐÚNG công thức của bảng "Lương trải vải cắt" (v5.91): mỗi sổ cắt = mét sơ đồ × khổ vải ×
     tổng số lớp × đơn giá (CauHinh['LUONG_CAT'].donGia, mặc định 1100). Mét/khổ lấy bù từ sơ đồ đã chọn
     (ISNULL(td.X, sd.X)) vì 2 cột đó chỉ được ghi ở công đoạn Kỹ thuật — xem GET /socat v5.89.
     ⚠ Sửa công thức lương cắt ở payroll.js thì phải sửa đồng bộ ở đây. */
  let donGiaCat = 1100;
  try {
    const r = (await pool.request().query("SELECT GiaTri FROM CauHinh WHERE Khoa = N'LUONG_CAT'")).recordset[0];
    if (r && r.GiaTri) { const j = JSON.parse(r.GiaTri); if (Number(j.donGia) > 0) donGiaCat = Number(j.donGia); }
  } catch (e) { /* chưa có bảng CauHinh / chưa khai -> dùng mặc định 1100 */ }
  const boPhanCat = (await pool.request().input('id', sql.Int, donHangId).input('g', sql.Decimal(18, 4), donGiaCat).query(`
    SELECT td.TienDoID, td.NgayGhiNhan, td.SttSoCat,
           ISNULL(td.MetSoDoDai, sd.MetSoDoDai) AS MetSoDo,
           ISNULL(td.KhoVaiSoDo, sd.KhoVaiSoDo) AS KhoVai,
           ISNULL((SELECT SUM(cay.SoLuongLop) FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID), 0) AS TongLop,
           ISNULL(td.MetSoDoDai, sd.MetSoDoDai) * ISNULL(td.KhoVaiSoDo, sd.KhoVaiSoDo)
             * ISNULL((SELECT SUM(cay.SoLuongLop) FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID), 0)
             * @g AS ThanhTien
    FROM TienDoSanXuat td
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID AND c.MaCongDoan = 'CAT'
    LEFT JOIN DonHangChiTietSoDo sd ON sd.ID = td.SoDoID
    WHERE td.DonHangID = @id
      AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID)
    ORDER BY td.TienDoID`)).recordset.map((r, i) => ({
      SoSo: i + 1, SttSoCat: r.SttSoCat, NgayGhiNhan: r.NgayGhiNhan,
      MetSoDo: r.MetSoDo == null ? null : Number(r.MetSoDo),
      KhoVai: r.KhoVai == null ? null : Number(r.KhoVai),
      TongLop: Number(r.TongLop) || 0,
      DonGia: donGiaCat,
      ThanhTien: lam2(r.ThanhTien),
      ThieuSoDo: r.MetSoDo == null || r.KhoVai == null   // chưa khai mét/khổ sơ đồ -> tiền = 0
    }));

  // ---- 5. CHI PHÍ CHUNG (nhập tay) ----
  /* v8.95: HAI NGUỒN, RIÊNG THẮNG CHUNG (Nguyen chốt 2026-10-22).
       · ChiPhiChungDonHang   — khai riêng cho lệnh này (có từ v6.15)
       · ChiPhiChungMacDinh   — cài đặt chung cho MỌI lệnh (migration_v882), tab "Chi phí chung" ở
                                màn Giá thành
     Lệnh CÓ ít nhất một dòng riêng → dùng riêng, BỎ HẲN bảng chung. Lệnh chưa khai gì → dùng chung.
     Không cộng hai nguồn: lệnh cũ đã khai "điện nước" riêng mà bảng chung cũng có "điện nước" là
     tính hai lần. Đổi lại, lệnh muốn THÊM một khoản riêng thì phải chép đủ bộ — cái giá đã chấp nhận.
     `nguonChiPhiChung` trả về để màn hình nói rõ đang dùng nguồn nào. Cả hai đều là đ/1 SP. */
  /* 🔴 v10.72 (Nguyen 7/12/2026): "Đóng gói: Bộ 2k, cái 1k. CFC bộ 6k, cái 3k" — chi phí chung nay
     khác nhau theo ĐƠN VỊ TÍNH của lệnh.
     Nguồn đơn vị: `DonHangSanXuat.DonViTinh`, khai ngay ở Ra lệnh SX (migration_v928). Phải là cột
     trên LỆNH chứ không phải `TheKhoHangHoa.DonViCoBan` — giá thành chốt lúc RỜI QC, trước khi có
     thẻ kho, nên lúc cần thì kho chưa biết gì (chính anh chỉ ra điều này).
     Chưa khai / chưa chạy migration ⇒ 'Cái' = đúng hành vi cũ, không lệnh nào đổi số. */
  /* 🔴 v10.83 ĐÃ THỬ VÀ GỠ BỎ — ghi lại để đừng ai làm lại (Nguyen 10–11/12/2026).
     Tôi từng cho chỗ này LÙI VỀ `getDonViTinhCuaDon()` (ĐVT khai ở dòng Cấu trúc vải, nguồn v6.06),
     tưởng lệnh cũ đã có sẵn Bộ/Cái ở đó. Nguyen bác: *"bộ cũng quy vào cái"*, *"đối với lệnh cũ đều
     là cái hết"*. Tức `DonHangChiTietVai.DonViTinh` KHÔNG phải đơn vị Bộ/Cái của thành phẩm —
     số lượng ở đó đã quy ra CÁI rồi. Lùi về nó vừa VÔ DỤNG (ra đúng 'Cái', y hành vi cũ), vừa NGUY:
     dòng nào lỡ ghi 'Kg'/'Mét' là `donViLenh` thành 'Kg' ⇒ MỌI dòng chi phí chung khai Bộ/Cái bị
     loại ⇒ chi phí chung về 0 ⇒ giá thành hụt nguyên khoản mà không ai báo.
     ⇒ Giữ nguyên luật v10.72: chỉ đọc cột của LỆNH; chưa khai ⇒ 'Cái'.
     Lệnh cũ muốn thành Bộ thì phải KHAI — xem hộp "Gán đơn vị tính hàng loạt" (v10.84). */
  const coCotDVTLenh = await coCotQLSX(pool, 'DonHangSanXuat', 'DonViTinh');
  const donViLenh = (coCotDVTLenh ? String(order.DonViTinh || '').trim() : '') || 'Cái';
  const coNhomRieng = await coCotQLSX(pool, 'ChiPhiChungDonHang', 'NhomChiPhi');
  const chiPhiChungRieng = (await pool.request().input('id', sql.Int, donHangId).query(`
    SELECT ID, TenChiPhi, SoTien, GhiChu${coNhomRieng ? ', NhomChiPhi' : ", CAST(NULL AS NVARCHAR(100)) AS NhomChiPhi"}
    FROM ChiPhiChungDonHang WHERE DonHangID=@id ORDER BY ISNULL(ThuTu, ID), ID`)).recordset
    .map(r => ({ ID: r.ID, TenChiPhi: r.TenChiPhi, SoTien: Number(r.SoTien) || 0, GhiChu: r.GhiChu || '', NhomChiPhi: r.NhomChiPhi || '' }));
  /* "CÓ riêng" = có ít nhất một dòng riêng SỐ TIỀN > 0. Dòng chỉ có tên, tiền 0 (PUT riêng vẫn lưu
     dòng như vậy) mà cũng tính là "có riêng" thì bộ chung bị bỏ ⇒ chi phí chung = 0 ⇒ giá vốn thiếu
     nguyên khoản chung, lãi gộp phình — rà soát chéo bắt được. */
  const coRiengThat = chiPhiChungRieng.some(r => r.SoTien > 0);
  let chiPhiChungMacDinh = [];
  let soDongChungKhacDonVi = 0;   // v10.72: để màn hình nói "bộ chung có N dòng cho đơn vị khác"
  if (!coRiengThat && await coBangQLSX(pool, 'ChiPhiChungMacDinh')) {
    const coDVT = await coCotQLSX(pool, 'ChiPhiChungMacDinh', 'DonViTinh');
    const coNhom = await coCotQLSX(pool, 'ChiPhiChungMacDinh', 'NhomChiPhi');
    const tatCa = (await pool.request().query(`
      SELECT ID, TenChiPhi, SoTien, GhiChu${coDVT ? ', DonViTinh' : ", CAST(NULL AS NVARCHAR(30)) AS DonViTinh"}${coNhom ? ', NhomChiPhi' : ", CAST(NULL AS NVARCHAR(100)) AS NhomChiPhi"}
      FROM ChiPhiChungMacDinh ORDER BY ISNULL(ThuTu, ID), ID`)).recordset;
    /* Dòng để TRỐNG đơn vị = áp cho MỌI lệnh (đúng toàn bộ dữ liệu khai trước v10.72 ⇒ không lệnh
       nào đổi số sau khi chạy migration). Dòng có khai đơn vị thì CHỈ áp cho lệnh cùng đơn vị.
       So sánh bỏ hoa/thường + khoảng trắng thừa: "bộ " và "Bộ" là một. */
    const khoaDV = (s) => String(s || '').trim().toLowerCase();
    const dvLenh = khoaDV(donViLenh);
    const hop = tatCa.filter(r => !khoaDV(r.DonViTinh) || khoaDV(r.DonViTinh) === dvLenh);
    soDongChungKhacDonVi = tatCa.length - hop.length;
    chiPhiChungMacDinh = hop.map(r => ({
      ID: r.ID, TenChiPhi: r.TenChiPhi, SoTien: Number(r.SoTien) || 0, GhiChu: r.GhiChu || '',
      DonViTinh: r.DonViTinh || '', NhomChiPhi: r.NhomChiPhi || '', MacDinh: true
    }));
  }
  const chiPhiChung = coRiengThat ? chiPhiChungRieng : chiPhiChungMacDinh;
  const nguonChiPhiChung = coRiengThat ? 'rieng' : (chiPhiChungMacDinh.length ? 'chung' : 'khong');

  const tong = (ds, k) => lam2(ds.reduce((s, x) => s + (Number(x[k]) || 0), 0));
  const tongVai = tong(vai, 'ThanhTien');
  const tongPK = tong(phuKien, 'ThanhTien');
  const tongGC = tong(giaCong, 'ThanhTien');
  const tongMay = tong(mayNhaLam, 'ThanhTien');
  const tongIn = tong(inThe, 'ThanhTien');
  const tongCat = tong(boPhanCat, 'ThanhTien');   // v6.17
  /* ================================================================================================
     ⚠️ v7.89 — CHI PHÍ CHUNG LÀ SỐ CHO **MỘT SẢN PHẨM**, KHÔNG CHIA NỮA.

     Nguyen: "hiện tại đang tính chung giá tổng số lượng xong mới chia ra thành giá thành 1 sản phẩm
     nhưng chi phí chung đang để cộng vào giá tổng số lượng. Thay đổi thành giá thành = giá 1 sản
     phẩm + chi phí chung".

         Trước:  giá thành 1 SP = (chi phí sản xuất + chi phí chung) ÷ SL
         Nay:    giá thành 1 SP = (chi phí sản xuất ÷ SL) + chi phí chung

     ⚠️ Ý NGHĨA CỦA DỮ LIỆU ĐÃ KHAI ĐỔI THEO. Các dòng ChiPhiChungDonHang cũ được khai với nghĩa
     "tổng cho cả lệnh"; từ bản này chúng được đọc là "cho 1 sản phẩm". Lệnh cũ nào đã khai chi phí
     chung sẽ thấy giá thành tăng vọt — phải khai lại theo đơn vị 1 sản phẩm.
     Giá vốn đã CHỐT trong GiaVonHangHoa thì KHÔNG đổi (đúng nguyên tắc kế toán: giá vốn chốt tại
     thời điểm bán) — muốn cập nhật thì bấm lại "Nạp từ lệnh SX".

     ⚠️ v7.89.1 — THỨ TỰ TRÌNH BÀY. Bản đầu để "chi phí chung × SL" cộng vào TỔNG, rồi dòng giá
     thành lại hiện "+ 6.000" -> Nguyen đọc ra là CỘNG HAI LẦN (số thì đúng, nhưng bảng số liệu mà
     đọc ra hiểu sai thì coi như sai). Nay đảo lại cho mỗi dòng suy ra từ dòng ngay trên:
         chi phí sản xuất  ->  GIÁ THÀNH 1 SP (= SX ÷ SL + chi phí chung)  ->  TỔNG = giá thành × SL
     Nên `tongCong` tính TỪ giá thành, để phép nhân hiện trên màn hình là ĐÚNG TỪNG ĐỒNG.
     Chưa có SL thì không nhân được -> chỉ có phần sản xuất, và giaThanh1SP để null như cũ.
     ================================================================================================ */
  const tongChung = tong(chiPhiChung, 'SoTien');        // = chi phí chung cho 1 SP
  const tongSanXuat = lam2(tongVai + tongPK + tongGC + tongMay + tongIn + tongCat);

  /* SL hoàn thành: ưu tiên SL NHẬP KHO thực tế; chưa nhập kho thì lấy SL cắt (báo rõ đang lấy nguồn nào).

     ⚠️ v6.91.1 — SL NHẬP KHO LẤY TỪ PHIẾU NHẬP KHO HÀNG HÓA, KHÔNG từ công đoạn "Kho nhập".
     Từ v6.91 mọi hàng vào kho đều phải qua phiếu; công đoạn KN chỉ khép quy trình SX. Nếu ở đây vẫn
     chia theo luỹ kế KN thì "Giá thành 1 sản phẩm" trên màn giá thành và "Giá nhập" trên báo cáo tồn
     kho ra hai con số khác nhau cho cùng một lệnh — không ai đối chiếu được.
     Quy về CÁI (× hệ số khi đơn vị chính của mã hàng là đơn vị GỘP) để giaThanh1SP luôn là GIÁ 1 CÁI,
     cùng đơn vị với GiaBan và GiaVonHangHoa.GiaVon. */
  const stages = (await pool.request().query("SELECT StageID, MaCongDoan, ThuTu FROM CongDoanSanXuat WHERE MaCongDoan IN ('KN','CAT','QC')")).recordset;
  const knStage = stages.find(s => s.MaCongDoan === 'KN');
  const catStage = stages.find(s => s.MaCongDoan === 'CAT');
  const qcStage = stages.find(s => s.MaCongDoan === 'QC');
  let slNhapKho = 0, nguonNhap = '';

  /* ================================================================================================
     v8.95 — MẪU SỐ ƯU TIÊN SỐ LƯỢNG QC  (Nguyen 2026-10-22: "sau khi cập nhật công đoạn QC lấy số
     lượng của QC để tính giá thành").

     QC đếm CÁI đạt, ghi nhiều đợt (v8.74). Chỉ dùng QC làm mẫu số khi QC ĐÃ XONG — tức lệnh đã rời
     công đoạn QC (con trỏ đứng ở công đoạn có ThuTu LỚN HƠN QC, hoặc lệnh Hoàn thành). Lý do: đợt 1
     QC 100/1.000 cái mà đã chia là giá gấp 10 lần, và v8.90 sẽ nạp đúng con số đó vào giá vốn.
     QC chưa xong → lùi về chuỗi cũ (phiếu nhập kho → luỹ kế KN → SL cắt) và `nguonSL` nói rõ.
     Đơn vị: QC là CÁI (cùng đơn vị Cắt/May), nên donViSLDungTinh = 'Cái' — cờ mà giaVonLenhSX.js
     dùng để quyết định có được ghi giá vốn hay không. */
  let slQC = 0, qcXong = false;
  if (qcStage) {
    const conTro = order.CongDoanHienTaiID
      ? (await pool.request().input('s', sql.Int, order.CongDoanHienTaiID)
          .query('SELECT ThuTu FROM CongDoanSanXuat WHERE StageID = @s')).recordset[0]
      : null;
    const daHoanThanh = !order.CongDoanHienTaiID || String(order.TrangThai || '') === 'Hoàn thành';
    qcXong = daHoanThanh || (!!conTro && Number(conTro.ThuTu) > Number(qcStage.ThuTu));
    if (qcXong) slQC = await getStageActualQty(pool, donHangId, qcStage.StageID);
  }
  /* `mauSoTinCay`: mẫu số là CÁI THẬT (QC đã xong, hoặc phiếu nhập kho) — cờ này quyết định có được
     ghi giá vốn hay không. Bản v8.90 suy cờ bằng cách TÌM CHỮ 'phiếu' trong câu nguonNhap, mà câu của
     nhánh KN lại là "…chưa có phiếu nhập kho" ⇒ KN cũng thành 'Cái' ⇒ lệnh cũ ghi giá vốn với mẫu số
     luỹ kế KN (trước v7.56 chỉ là lần ghi cuối) ⇒ giá vốn gấp N lần. Rà soát chéo 2026-10-22 bắt được. */
  let mauSoTinCay = false;
  if (slQC > 0) { slNhapKho = slQC; nguonNhap = 'SL QC đạt (công đoạn QC đã xong)'; mauSoTinCay = true; }
  if (slNhapKho <= 0) try {   // chưa có QC xong → chuỗi cũ: phiếu nhập kho → KN → cắt
    const r = (await pool.request().input('id', sql.Int, donHangId).query(`
      IF OBJECT_ID('PhieuNhapKhoHangChiTiet', 'U') IS NULL SELECT CAST(0 AS DECIMAL(18,4)) AS SL
      ELSE
        SELECT ISNULL(SUM(ct.SoLuongChinh * CASE
                 WHEN LOWER(LTRIM(RTRIM(h.DonViCoBan))) =
                      LOWER(LTRIM(RTRIM(ISNULL(NULLIF(LTRIM(RTRIM(h.DonViQuyDoi)), N''), N'ri'))))
                      AND ISNULL(h.LoaiRi, 1) > 0
                 THEN ISNULL(h.LoaiRi, 1) ELSE 1 END), 0) AS SL
        FROM PhieuNhapKhoHangChiTiet ct
        JOIN PhieuNhapKhoHang p ON p.PhieuNKID = ct.PhieuNKID
        JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
        WHERE p.DonHangID = @id AND p.TrangThai <> N'Đã hủy'`)).recordset[0];
    slNhapKho = Number(r && r.SL) || 0;
    if (slNhapKho > 0) { nguonNhap = 'SL nhập kho thực tế (phiếu nhập kho)'; mauSoTinCay = true; }
  } catch (e) { slNhapKho = 0; }
  /* Lệnh CŨ chưa có phiếu nhập kho thì lui về luỹ kế công đoạn KN — không thì mọi lệnh trước v6.89
     đột nhiên mất giá thành. */
  if (slNhapKho <= 0 && knStage) {
    slNhapKho = await getStageActualQty(pool, donHangId, knStage.StageID);
    if (slNhapKho > 0) nguonNhap = 'SL công đoạn Kho nhập (lệnh cũ, chưa có phiếu nhập kho)';
  }
  const slCat = catStage ? await getTongSLCatForOrder(pool, donHangId) : 0;
  /* ================================================================================================
     v10.99 — SỐ LƯỢNG THÀNH PHẨM GÕ TAY, CHỈ CHO LỆNH GIAO GIA CÔNG ĐÓNG GÓI
     (Nguyen 21/12/2026: *"tính giá thành lệnh sx gắn cờ gia công đóng gói vừa làm xong thêm dòng
     nhập số lượng hàng thành phẩm"*).

     VÌ SAO CHỈ LỆNH ĐÓNG GÓI MỚI CẦN: mẫu số đi theo chuỗi SL QC đạt → phiếu nhập kho → luỹ kế Kho
     nhập → SL cắt. Lệnh đóng gói **bỏ hẳn công đoạn QC** (v10.68) và **không có sổ cắt** (cả lô vải
     đi ra ngoài) ⇒ chưa lập phiếu nhập kho là cả bốn nguồn đều 0 ⇒ giá thành trống trơn.

     🔴 THỨ TỰ ƯU TIÊN — SỐ TỪ CHỨNG TỪ LUÔN THẮNG SỐ GÕ TAY:
         phiếu nhập kho / QC đạt   >   số gõ tay   >   SL cắt
     Lập phiếu nhập kho rồi thì phiếu thắng, số gõ tay tự lùi về làm số tạm. Để số gõ tay đè lên
     chứng từ là mở đường cho một con số không ai đối chiếu được chảy vào giá vốn.

     🔴 KHÔNG nhét số gõ tay vào `slNhapKho`: `donViSLDungTinh` (cờ mà giaVonLenhSX.js dùng để quyết
     định CÓ GHI giá vốn hay không) đọc `slNhapKho > 0 && mauSoTinCay`. Nhét vào là số gõ tay lặng lẽ
     trở thành căn cứ ghi `GiaVonHangHoa`. Giữ riêng một biến.

     Dò cột trước (§0.1-3): chưa chạy migration_v932 thì `slGoTay` = 0, mọi thứ y như trước.
     ================================================================================================ */
  const coCotSLTP = await coCotQLSX(pool, 'DonHangSanXuat', 'SLThanhPham');
  let slGoTay = 0;
  if (laDongGoi && coCotSLTP) {
    const rTP = (await pool.request().input('id', sql.Int, donHangId)
      .query('SELECT ISNULL(SLThanhPham, 0) AS c FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0] || {};
    slGoTay = Number(rTP.c) || 0;
  }
  const slDungTinh = slNhapKho > 0 ? slNhapKho : (slGoTay > 0 ? slGoTay : slCat);
  /* v8.95: QC chưa xong thì nói thẳng ở nguonSL — người đọc biết con số đang là tạm. */
  const nguonSL = slNhapKho > 0
    ? nguonNhap + (qcStage && !qcXong ? ' — QC chưa xong, giá thành sẽ chốt lại khi QC xong' : '')
    /* v10.99: số gõ tay phải TỰ NHẬN là số gõ tay. Người đọc bảng giá thành cần biết ngay con số này
       chưa có chứng từ nào đỡ, kẻo tưởng đã nhập kho xong. */
    : (slGoTay > 0 ? 'SL thành phẩm GÕ TAY (lệnh giao gia công đóng gói — chưa có phiếu nhập kho)'
      : (slCat > 0 ? 'SL cắt (chưa nhập kho' + (qcStage && !qcXong ? ', QC chưa xong' : '') + ')' : 'chưa có số liệu'));
  /* v7.89: giá thành 1 SP = chia PHẦN SẢN XUẤT rồi mới CỘNG chi phí chung (chi phí chung đã là số
     của 1 SP). v7.89.1: tính ra đây để `tongCong` dựng TỪ nó. */
  const giaThanh1SP = slDungTinh > 0 ? lam2(tongSanXuat / slDungTinh + tongChung) : null;
  /* v7.89.1: TỔNG CHI PHÍ CẢ LỆNH = giá thành × SL. Lấy đúng con số giá thành đang hiện (đã làm
     tròn) chứ không tính lại từ đầu — phép nhân in trên màn hình phải đúng từng đồng, kẻo lại
     thành một chỗ nữa để người đọc nghi ngờ. */
  const tongCong = giaThanh1SP != null ? lam2(giaThanh1SP * slDungTinh) : tongSanXuat;

  /* ================================================================================================
     🔴 v10.76 — HAI CON SỐ, HAI CÂU HỎI KHÁC NHAU (Nguyen 7/12/2026)

     > *"Giá thành sẽ tính lấy số lượng từ tổng cộng mầu chính để tính, còn phần cập nhật của QC chỉ
     >  là căn cứ theo dõi."* · *"Vì mình đã sử dụng vải cắt ra rồi nhưng lỗi vải hay lỗi in thì vẫn
     >  phải tính vào chi phí cho cả lô hàng đó, số lượng ở QC chỉ để căn cứ tính lương cho may,
     >  gia công."*

     `giaThanhCat1SP` = chi phí ÷ TỔNG SỔ CẮT MÀU CHÍNH  → "mỗi sản phẩm CẮT RA tốn bao nhiêu".
     `giaThanh1SP`    = chi phí ÷ SL QC đạt / nhập kho   → "mỗi sản phẩm BÁN ĐƯỢC tốn bao nhiêu".

     ⚠️ ĐÃ NÓI RÕ VỚI NGUYEN VÀ ANH CHỌN GIỮ: chia cho sổ cắt làm giá thành THẤP hơn thực tế đúng
     bằng tỉ lệ hỏng (cắt 1.000 / đạt 950, chi phí 100tr ⇒ 100.000đ thay vì 105.263đ; 5tr chi phí
     của 50 cái hỏng không cái nào gánh). Vì vậy màn hình phải hiện CẢ HAI kèm chênh lệch — bỏ một
     trong hai là có người lấy nhầm số đi báo giá.

     🔴 VÌ SAO KHÔNG ĐỔI `giaThanh1SP`/`slDungTinh`/`donViSLDungTinh` (CLAUDE.md §0.1-2):
     ba trường đó đang là ĐẦU VÀO GHI DỮ LIỆU THẬT — `giaVonLenhSX.js` nạp `giaThanh1SP` vào
     `GiaVonHangHoa`, `chotGiaThanh()` ghi `GiaThanhChot`, `baocao.js` tính lãi/lỗ. Nguyen chốt
     "giá vốn VẪN theo nhập kho/QC", nên đường ghi giữ NGUYÊN TỪNG BYTE. Phần thêm ở đây chỉ là
     CỘNG THÊM TRƯỜNG ⇒ máy chủ copy thiếu file frontend vẫn chạy y như cũ (§0.1-4).
     ================================================================================================ */
  const giaThanhCat1SP = slCat > 0 ? lam2(tongSanXuat / slCat + tongChung) : null;
  const tongCongCat = giaThanhCat1SP != null ? lam2(giaThanhCat1SP * slCat) : null;
  /* Hao hụt chỉ có nghĩa khi mẫu số kia là SỐ THẬT (QC xong hoặc phiếu nhập kho). Luỹ kế KN và
     chính sổ cắt thì không so được — để null, màn hình không hiện dòng chênh lệch. */
  const slHaoHut = (slCat > 0 && slNhapKho > 0 && mauSoTinCay) ? lam2(slCat - slNhapKho) : null;
  const tyLeHaoHut = (slHaoHut != null && slCat > 0) ? lam2(slHaoHut * 100 / slCat) : null;

  return {
    order: {
      MaDH: order.MaDH, TenSanPham: order.TenSanPham, MaSanPham: order.MaSanPham, Size: order.Size,
      TenKhachHang: order.TenKhachHang || null, TongSoLuong: order.TongSoLuong, AnhSanPham: order.AnhSanPham || null,
      HeSoQuyDoi: order.HeSoQuyDoi, TenDonViQuyDoi: order.TenDonViQuyDoi, PhepTinhQuyDoi: order.PhepTinhQuyDoi,
      /* 🔴 v10.84 — `DonViTinhLenh` ở khối này là ĐVT của **dòng Cấu trúc vải** (v6.06, dùng cho
         `fmtQuyDoi` của ô "Tổng SL chỉ định"), KHÁC HẲN `donViTinhLenh` ở ngoài (Bộ/Cái của lệnh,
         dùng lọc chi phí chung). Hai thứ TRÙNG TÊN mà khác nghĩa — v10.83 đã nhập chúng làm một và
         sai. Giữ nguyên hai nguồn, đừng gộp. */
      MaRap: await getMaRapCuaDon(pool, donHangId), DonViTinhLenh: await getDonViTinhCuaDon(pool, donHangId)
    },
    vai, phuKien, giaCong, mayNhaLam, inThe, boPhanCat, chiPhiChung, donGiaCat,
    tong: {
      vai: tongVai, phuKien: tongPK, giaCong: tongGC, mayNhaLam: tongMay, inThe: tongIn,
      boPhanCat: tongCat,
      /* v7.89: `chiPhiChung` = tiền cho MỘT sản phẩm. v7.89.1: bỏ `chiPhiChungCaLenh` — chính con
         số đó đặt cạnh dòng giá thành làm người đọc tưởng chi phí chung bị cộng hai lần. */
      chiPhiChung: tongChung, sanXuat: tongSanXuat, tongCong
    },
    slNhapKho, slCat, slDungTinh, nguonSL,
    /* v10.99: màn hình cần BA thứ để vẽ ô nhập — có cột chưa, đang là bao nhiêu, và lệnh này có
       phải lệnh đóng gói không. Thiếu cột thì màn nói rõ phải chạy migration nào (§0.1-3). */
    coCotSLThanhPham: coCotSLTP, slThanhPhamGoTay: slGoTay,
    /* v6.91.1: SL nhập kho từ phiếu ĐÃ quy về CÁI, nên nhãn đơn vị phải là "Cái" chứ không phải ĐVT
       của lệnh SX — để trống chỗ này là người đọc tưởng giá thành tính trên Ri.
       v8.95: SL QC cũng là CÁI. Cờ này là thứ giaVonLenhSX.js dựa vào để cho phép ghi giá vốn.
       Chỉ hai nguồn được 'Cái': QC đã xong, phiếu nhập kho. Luỹ kế KN và SL cắt là null (xem
       `mauSoTinCay` — đặt bằng cờ, KHÔNG dò chữ trong câu nguồn). */
    donViSLDungTinh: (slNhapKho > 0 && mauSoTinCay) ? 'Cái' : null,
    /* v8.95: cho giaVonLenhSX.js + màn giá thành biết QC đã xong chưa, và mốc đã chốt (nếu có). */
    qcXong, slQC, nguonChiPhiChung,
    /* v10.97: màn giá thành phải NÓI RA tiền vải lấy ở đâu. Lệnh giao gia công đóng gói lấy từ
       PHIẾU XUẤT KHO, không từ sổ cắt — đổi nguồn tiền mà im lặng thì người xem không có cách nào
       biết vì sao con số khác hôm qua. */
    nguonVai: laDongGoi ? 'phieuxuat' : 'socat',
    /* v10.72: màn giá thành phải nói RÕ đang tính theo đơn vị nào, và bộ chung còn bao nhiêu dòng
       dành cho đơn vị khác — không thì người xem tưởng mất khoản. `coCotDVTLenh` để màn hình biết
       có nên hiện ô Đơn vị tính hay phải nhắc chạy migration_v928. */
    donViTinhLenh: donViLenh, coCotDonViTinhLenh: coCotDVTLenh, soDongChungKhacDonVi,
    /* v10.84: lệnh CHƯA khai ô Đơn vị tính thì đang bị coi là 'Cái' — màn hình phải nói ra, kèm lối
       đi khai. Im lặng là người xem tưởng giá thành đã đúng cho lệnh Bộ. */
    chuaKhaiDonViTinh: coCotDVTLenh && !String(order.DonViTinh || '').trim(),
    giaThanhChot: order.GiaThanhChot != null ? Number(order.GiaThanhChot) : null,
    giaThanhChotSL: order.GiaThanhChotSL != null ? Number(order.GiaThanhChotSL) : null,
    giaThanhChotNgay: order.GiaThanhChotNgay || null,
    giaThanh1SP,
    /* v10.76 — dòng CHÍNH trên màn giá thành (chia tổng sổ cắt màu chính). Chỉ để XEM/báo giá:
       KHÔNG trường nào trong nhóm này đi vào giá vốn hay báo cáo lãi/lỗ. */
    giaThanhCat1SP, tongCongCat, slHaoHut, tyLeHaoHut
  };
}

/* ================================================================================================
   v11.09 — LƯU LẠI "GIÁ THÀNH 1 SP (CHIA SỔ CẮT)" ĐỂ DANH SÁCH GIÁ THÀNH ĐỌC ĐƯỢC

   Nguyen 22/12/2026 chốt: giá bán = **giá thành chia SỔ CẮT** × % của nhóm khách, hiện ở **Danh
   sách Giá thành**. Nhưng danh sách KHÔNG có con số đó — nó chỉ mang `GiaThanhChot`, là
   `giaThanh1SP` (chia SL nhập kho), con số KHÁC.

   Tính tại chỗ không được: `tinhGiaThanh()` tốn 13 truy vấn/lệnh, mà câu SELECT của danh sách
   KHÔNG có TOP ⇒ 300 lệnh = 3.900 truy vấn một lần mở màn. Đúng bẫy v10.77 ("tự động = hàng đợi,
   không phải gọi thẳng hàm tính trong route").

   ⇒ Ghi lại ở ĐÚNG những chỗ `tinhGiaThanh()` VỐN ĐÃ CHẠY — không tốn thêm truy vấn nào ngoài một
   lệnh UPDATE: (1) mở màn giá thành một lệnh, (2) chốt giá thành, (3) hàng đợi giá vốn v10.77.

   ⛔ `GiaThanhCat` CHỈ ĐỂ BÁO GIÁ. KHÔNG nạp vào `GiaVonHangHoa`, KHÔNG vào báo cáo lãi/lỗ — giá
   vốn VẪN chia nhập kho/QC (v10.76). Cột này nằm ngay cạnh `GiaThanhChot` nên rất dễ bị JOIN nhầm;
   `kiem_gia_ban_theo_nhom.js` canh đúng chuyện đó.

   KHÔNG BAO GIỜ throw: đây là việc phụ bám theo một việc chính (xem màn / chốt / chạy hàng đợi).
   Ghi hỏng thì bảng giá thiếu một dòng — không được phép làm hỏng việc chính.
   ================================================================================================ */
async function luuGiaThanhCat(pool, donHangId, gt) {
  try {
    const id = parseInt(donHangId, 10);
    if (!(id > 0) || !gt) return false;
    const v = Number(gt.giaThanhCat1SP);
    if (!Number.isFinite(v) || !(v > 0)) return false;          // chưa đủ số liệu thì KHÔNG ghi đè số cũ
    if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'GiaThanhCat'))) return false;   // chưa chạy migration_v934
    const coNgay = await coCotQLSX(pool, 'DonHangSanXuat', 'GiaThanhCatNgay');
    await pool.request().input('id', sql.Int, id).input('g', sql.Decimal(14, 2), v)
      .query(`UPDATE DonHangSanXuat SET GiaThanhCat = @g${coNgay ? ', GiaThanhCatNgay = SYSDATETIME()' : ''}
              WHERE DonHangID = @id`);
    return true;
  } catch (e) { console.error('[luuGiaThanhCat] #' + donHangId + ': ' + e.message); return false; }
}

/* ================================================================================================
   v8.95 — CHỐT GIÁ THÀNH + NẠP GIÁ VỐN. MỘT hàm cho hai đường gọi:
     (a) tự động, ngay sau khi lệnh RỜI công đoạn QC (POST /tiendo, khối `advanced`)
     (b) nút "Chốt giá thành" trên màn giá thành (POST /giathanh/:maDH/chot, epChot = true)

   Làm gì:
     1. tinhGiaThanh() — mẫu số là SL QC (xem ghi chú ở đó).
     2. Chưa đủ điều kiện (QC chưa xong khi không ép / không có SL / chưa có chi phí) → trả lý do,
        KHÔNG ghi gì. Ghi 0 là lãi gộp bằng doanh thu, rất đẹp và rất sai (bài học v8.90).
     3. napGiaVonTuLenhSX() của v8.90 — nó ghi MỐC DonHangSanXuat.GiaThanhChot* RỒI nạp giá vốn
        (luật "chỉ ghi đè khi cùng lệnh SX" giữ nguyên). Mốc ghi trong đó chứ không ở đây, vì hàm đó
        còn được gọi từ 4 chỗ của routes/nhapkho.js — ghi mốc ở một đường là các đường kia làm mốc lệch
        với giá vốn thật. ⇒ "Mốc chốt" = GIÁ VỐN LẦN NẠP GẦN NHẤT, theo chi phí tại thời điểm đó.
        Chi phí phát sinh sau QC (bao bì ở Đóng gói…) sẽ vào giá vốn ở lần nạp kế: phiếu nhập kho,
        hoặc bấm "Chốt giá thành".

   KHÔNG BAO GIỜ throw: hàm này chạy SAU khi tiến độ đã ghi; ném lỗi ra là người dùng thấy "Gửi thất
   bại" trong khi QC đã lưu, bấm lại là hai đợt. Mọi lỗi gói vào kết quả trả về.
   ================================================================================================ */
async function chotGiaThanhVaNapGiaVon(pool, order, userId, opts) {
  const ep = !!(opts && opts.epChot);
  const kq = { daChot: false, giaThanh1SP: null, slDungTinh: 0, nguonSL: '', lyDo: '', giaVon: null };
  try {
    const gt = await tinhGiaThanh(pool, order);
    kq.giaThanh1SP = gt.giaThanh1SP; kq.slDungTinh = gt.slDungTinh; kq.nguonSL = gt.nguonSL;
    /* v11.09: ghi giá thành chia SỔ CẮT ngay đây, TRƯỚC mọi cổng gác bên dưới. Ba cổng đó
       ("QC chưa xong", "chưa đủ số liệu", "mẫu số không phải Cái") là điều kiện của GIÁ VỐN — số
       báo giá không liên quan và vẫn dùng được. Đặt sau là lệnh chưa chốt mãi mãi trống bảng giá. */
    await luuGiaThanhCat(pool, order.DonHangID, gt);
    if (!ep && !gt.qcXong) { kq.lyDo = 'QC chưa xong'; return kq; }
    if (!(gt.giaThanh1SP > 0)) { kq.lyDo = 'chưa đủ số liệu (SL hoặc chi phí = 0)'; return kq; }
    if (gt.donViSLDungTinh !== 'Cái') {
      kq.lyDo = 'mẫu số đang là ' + gt.nguonSL + ' — không phải SL QC / phiếu nhập kho, không chốt';
      return kq;
    }
    const { napGiaVonTuLenhSX, loiNhanGiaVon } = require('../utils/giaVonLenhSX');
    const gv = await napGiaVonTuLenhSX(pool, order.DonHangID, null, userId);
    kq.giaVon = gv; kq.loiNhanGiaVon = loiNhanGiaVon(gv);
    kq.daChot = !!(gv && gv.moc && gv.moc.ghiDuoc);
    if (!kq.daChot && !kq.lyDo) kq.lyDo = (gv && gv.lyDo) || 'chưa chạy migration_v882 (không có cột GiaThanhChot)';
  } catch (e) {
    console.error('[chotGiaThanh] ' + (order && order.MaDH) + ': ', e);
    kq.lyDo = 'lỗi: ' + e.message;
  }
  return kq;
}
// Danh sách lệnh SX để chọn (kèm tổng chi phí nhanh — chỉ để nhìn, chi tiết mở từng lệnh).
router.get('/giathanh', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  const pool = await getPool();
  const rows = (await pool.request().query(`
    /* v7.93: kèm CÔNG ĐOẠN + NHÀ GIA CÔNG để cột Trạng thái ở màn Giá thành hiện y hệt Danh sách
       lệnh SX ("Đang sản xuất - May (Nhà A)") — cùng một hàm dựng statusWithStage, hai màn không
       được nói hai kiểu về cùng một lệnh. Cách JOIN chép nguyên của GET /orders. */
    SELECT d.DonHangID, d.MaDH, d.TenSanPham, d.MaSanPham, d.TongSoLuong, d.TrangThai,
           c.TenCongDoan, c.MaCongDoan, ncc1.TenNha AS TenNhaGiaCong,
           (SELECT COUNT(*) FROM ChiPhiChungDonHang cp WHERE cp.DonHangID = d.DonHangID AND ISNULL(cp.SoTien, 0) > 0) AS SoChiPhiChung
    FROM DonHangSanXuat d
    LEFT JOIN CongDoanSanXuat c ON c.StageID = d.CongDoanHienTaiID
    LEFT JOIN NhaGiaCong ncc1 ON ncc1.NhaGiaCongID = d.NhaGiaCongID
    ORDER BY d.DonHangID DESC`)).recordset;
  /* v7.89: MÃ RẬP thay cho Mã hàng — dùng util maRapTheoDon (bản công thức duy nhất từ v7.67, gộp
     cả nguồn "Ghi tiến độ"), lấy MỘT lần cho cả danh sách. */
  const mrMap = await maRapTheoDon(pool);
  /* v7.89: TỔNG SL = tổng SL SỔ CẮT theo VẢI CHÍNH, không phải TongSoLuong khai ở Ra lệnh SX.
     Nguyen: giá thành phải soi theo số CẮT THẬT. getTongSLCatForOrder() đã lọc đúng màu chính
     (nguồn KieuVai của phiếu xuất kho vải, cùng luật với Bảng kê BTP) — KHÔNG viết lại phép lọc đó
     ở đây, hai luật khác nhau là hai màn ra hai con số.
     ⚠️ Mỗi lệnh tốn ~2 truy vấn nên chạy theo LÔ song song, không tuần tự 300 lượt nối đuôi. */
  const LO = 8;
  for (let i = 0; i < rows.length; i += LO) {
    await Promise.all(rows.slice(i, i + LO).map(async (r) => {
      r.MaRap = mrMap[r.DonHangID] || '';
      try { r.TongSLCatChinh = await getTongSLCatForOrder(pool, r.DonHangID); }
      catch (e) { r.TongSLCatChinh = null; }   // lỗi 1 lệnh không được làm hỏng cả danh sách
    }));
  }
  /* v8.95: số dòng chi phí chung MẶC ĐỊNH (một số cho cả danh sách) — cột "Chi phí chung" phải nói
     "mặc định (N dòng)" cho lệnh chưa khai riêng, thay vì "Chưa khai" (dụ người dùng vào khai riêng và
     vô tình tách lệnh khỏi bộ chung). Kèm cờ đã chốt nếu đã chạy migration_v882. */
  let soMacDinh = 0;
  if (await coBangQLSX(pool, 'ChiPhiChungMacDinh')) {
    soMacDinh = Number((await pool.request().query('SELECT COUNT(*) AS c FROM ChiPhiChungMacDinh WHERE ISNULL(SoTien,0) > 0')).recordset[0].c) || 0;
  }
  if (await coCotQLSX(pool, 'DonHangSanXuat', 'GiaThanhChot')) {
    const chot = (await pool.request().query('SELECT DonHangID, GiaThanhChot, GiaThanhChotNgay FROM DonHangSanXuat WHERE GiaThanhChot IS NOT NULL')).recordset;
    const m = new Map(chot.map(x => [x.DonHangID, x]));
    rows.forEach(r => { const c = m.get(r.DonHangID); r.GiaThanhChot = c ? Number(c.GiaThanhChot) : null; r.GiaThanhChotNgay = c ? c.GiaThanhChotNgay : null; });
  }
  /* ================================================================================================
     v11.09 — BẢNG GIÁ BÁN THEO NHÓM KHÁCH (Nguyen 22/12/2026)

     Hai thứ gửi kèm, màn hình tự nhân ra cột — KHÔNG tính giá ở đây:
       · `GiaThanhCat`  = giá gốc để nhân % (chia SỔ CẮT), đã được lưu sẵn ở `luuGiaThanhCat`.
       · `cotGia`       = danh sách cột, lấy từ danh mục Nhóm khách hàng (v9.77, migration_v903).

     ⚠️ `GiaThanhCat` có thể CŨ: nó chỉ được ghi lại khi ai đó mở màn giá thành của lệnh, bấm chốt,
     hoặc hàng đợi giá vốn chạy qua. Vì vậy PHẢI gửi kèm `GiaThanhCatNgay` để màn hình nói ra ngày
     tính — bảng giá không được im lặng đưa ra một con số của ba tuần trước.

     Dò cột từng thứ một: CSDL chưa chạy migration_v934 thì danh sách chạy Y NHƯ CŨ, chỉ là không có
     cột giá (§0.1-4 — thiếu thì lùi về hành vi cũ, không ném lỗi, không trắng màn).
     ================================================================================================ */
  let cotGia = [];
  if (await coCotQLSX(pool, 'DonHangSanXuat', 'GiaThanhCat')) {
    const coNgay = await coCotQLSX(pool, 'DonHangSanXuat', 'GiaThanhCatNgay');
    const gtc = (await pool.request().query(
      `SELECT DonHangID, GiaThanhCat${coNgay ? ', GiaThanhCatNgay' : ''}
       FROM DonHangSanXuat WHERE GiaThanhCat IS NOT NULL`)).recordset;
    const m2 = new Map(gtc.map(x => [x.DonHangID, x]));
    rows.forEach(r => {
      const c = m2.get(r.DonHangID);
      r.GiaThanhCat = c ? Number(c.GiaThanhCat) : null;
      r.GiaThanhCatNgay = (c && coNgay) ? c.GiaThanhCatNgay : null;
    });
  }
  if (await coBangQLSX(pool, 'NhomKhachHang') && await coCotQLSX(pool, 'NhomKhachHang', 'PhanTramGiaBan')) {
    const coHien = await coCotQLSX(pool, 'NhomKhachHang', 'HienCotGiaBan');
    const coTron = await coCotQLSX(pool, 'NhomKhachHang', 'LamTronGiaBan');
    const nhom = (await pool.request().query(`
      SELECT NhomKhachHangID, TenNhom, PhanTramGiaBan,
             ${coHien ? 'HienCotGiaBan' : 'CAST(1 AS BIT) AS HienCotGiaBan'},
             ${coTron ? 'LamTronGiaBan' : 'CAST(NULL AS INT) AS LamTronGiaBan'}
      FROM NhomKhachHang ORDER BY ISNULL(ThuTu, 9999), TenNhom`)).recordset;
    /* Luật "nhóm nào thành cột" nằm ở utils/giaBanTheoNhom.js — màn hình, bản in và Excel đều hỏi
       cùng một chỗ, không ai chép tay điều kiện (§0.2). */
    cotGia = giaBanNhom.cacCotGia(nhom);
  }
  /* 🔴 TÍNH TỪNG Ô NGAY Ở ĐÂY, KHÔNG GỬI % VỀ CHO MÀN HÌNH TỰ NHÂN.
     Gửi % đi là màn hình phải có một bản công thức thứ hai bằng JS — rồi bản in có bản thứ ba, Excel
     bản thứ tư. Đó đúng là cái bẫy "một công thức, nhiều màn chép tay" đã làm phải-thu-khách sai 640
     triệu ở v9.86. Phép nhân là CPU thuần, không thêm một truy vấn nào.
     Mẫu số tính LÃI là `GiaThanhChot` (giá vốn thật, chia nhập kho) chứ không phải giá gốc nhân % —
     xem khối ghi chú đầu utils/giaBanTheoNhom.js: lấy giá gốc làm mẫu số thì cột lãi chỉ nhắc lại
     chính % vừa gõ và che mất đúng phần hao hụt. */
  if (cotGia.length) {
    rows.forEach(r => {
      r.GiaBan = cotGia.map(c => giaBanNhom.dongGiaBan(r.GiaThanhCat, r.GiaThanhChot, c));
    });
  }
  /* 🔴 v11.10 (Nguyen: *"Sao lại có giá thành / sổ cắt chưa tính. phải tự động chứ"*).
     Lệnh có từ TRƯỚC v11.09 thì chưa ai ghi `GiaThanhCat` bao giờ. Đẩy hết vào HÀNG ĐỢI đã có
     (v10.77) để nó nghiền ở nền — KHÔNG tính tại đây: 13 truy vấn × vài trăm lệnh là treo màn.
     Hàm chỉ thêm id vào một Set trong bộ nhớ rồi trả về ngay; nó tự nhớ đã thử lệnh nào để lần mở
     sau không xếp hàng lại từ đầu. */
  let dangTinh = 0;
  try { dangTinh = await hangDoiGiaVon.danhDauThieuGiaThanhCat(pool); } catch (e) { dangTinh = 0; }
  res.json({ success: true, data: rows, soChiPhiChungMacDinh: soMacDinh, cotGia, dangTinh,
    treHangDoiMs: hangDoiGiaVon.TRE_MS });
});
router.get('/giathanh/:maDH', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const gt = await tinhGiaThanh(pool, order);
    /* v11.09: tiện thể lưu lại giá thành chia sổ cắt cho Danh sách Giá thành đọc. Đặt TRƯỚC `res`
       nhưng KHÔNG `await` chặn câu trả lời thì không được — `luuGiaThanhCat` không bao giờ ném, và
       một lệnh UPDATE bé hơn hẳn 13 truy vấn vừa chạy xong ở trên. */
    await luuGiaThanhCat(pool, order.DonHangID, gt);
    res.json({ success: true, data: gt });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi tính giá thành: ' + err.message });
  }
});
// Ghi đè danh sách CHI PHÍ CHUNG của 1 lệnh SX (xóa hết rồi chèn lại — cùng cách với Chỉ định vải SX).
router.put('/giathanh/:maDH/chiphichung', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const items = (Array.isArray(req.body.items) ? req.body.items : [])
      .filter(it => String(it.tenChiPhi || '').trim() || Number(it.soTien) > 0);
    const coNhomCPC = await coCotQLSX(pool, 'ChiPhiChungDonHang', 'NhomChiPhi');   // v10.72
    await pool.request().input('id', sql.Int, order.DonHangID).query('DELETE FROM ChiPhiChungDonHang WHERE DonHangID=@id');
    let i = 0;
    for (const it of items) {
      i++;
      const rq = pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('TenChiPhi', sql.NVarChar(200), String(it.tenChiPhi || 'Chi phí chung').trim().slice(0, 200))
        .input('SoTien', sql.Decimal(18, 2), Number(it.soTien) || 0)
        .input('GhiChu', sql.NVarChar(255), it.ghiChu || null)
        .input('ThuTu', sql.Int, i);
      if (coNhomCPC) rq.input('NhomChiPhi', sql.NVarChar(100), String(it.nhomChiPhi || '').trim().slice(0, 100) || null);
      await rq.query(`INSERT INTO ChiPhiChungDonHang (DonHangID, TenChiPhi, SoTien, GhiChu, ThuTu${coNhomCPC ? ', NhomChiPhi' : ''})
                VALUES (@DonHangID, @TenChiPhi, @SoTien, @GhiChu, @ThuTu${coNhomCPC ? ', @NhomChiPhi' : ''})`);
    }
    res.json({ success: true, data: { soDong: items.length } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu chi phí chung: ' + err.message });
  }
});

/* ================================================================================================
   v8.95 — CHI PHÍ CHUNG MẶC ĐỊNH CHO MỌI LỆNH (ChiPhiChungMacDinh, migration_v882)
   Hai route literal này PHẢI đứng TRƯỚC `/giathanh/:maDH` theo thứ tự khai báo? Không — Express khớp
   theo thứ tự đăng ký, và `/giathanh/:maDH` đã đăng ký ở trên nên `/giathanh/chiphichung-macdinh`
   sẽ bị `:maDH` nuốt (maDH = 'chiphichung-macdinh') → 404 "Không tìm thấy đơn hàng" (bài học v5.59:
   route literal trước route :param). Vì vậy đặt dưới tiền tố KHÁC: `/caidat-giathanh/...`.
   ================================================================================================ */
router.get('/caidat-giathanh/chiphichung', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!await coBangQLSX(pool, 'ChiPhiChungMacDinh')) {
      return res.json({ success: true, data: [], chuaMigration: true });
    }
    /* v10.72: + DonViTinh (trống = áp mọi đơn vị) + NhomChiPhi. Dò cột để máy chưa chạy
       migration_v928 vẫn mở được màn cài đặt như cũ. */
    const coDVT = await coCotQLSX(pool, 'ChiPhiChungMacDinh', 'DonViTinh');
    const coNhom = await coCotQLSX(pool, 'ChiPhiChungMacDinh', 'NhomChiPhi');
    const rows = (await pool.request().query(`
      SELECT ID, TenChiPhi, SoTien, GhiChu${coDVT ? ', DonViTinh' : ", CAST(NULL AS NVARCHAR(30)) AS DonViTinh"}${coNhom ? ', NhomChiPhi' : ", CAST(NULL AS NVARCHAR(100)) AS NhomChiPhi"}
      FROM ChiPhiChungMacDinh ORDER BY ISNULL(ThuTu, ID), ID`)).recordset;
    res.json({ success: true, data: rows, coDonViTinh: coDVT, coNhom });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi tải chi phí chung mặc định: ' + err.message });
  }
});
// Ghi đè toàn bộ (xóa hết rồi chèn lại) — cùng cách với PUT /giathanh/:maDH/chiphichung ở trên.
router.put('/caidat-giathanh/chiphichung', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!await coBangQLSX(pool, 'ChiPhiChungMacDinh')) {
      return res.status(400).json({ success: false, message: 'Chưa chạy migration_v882 nên chưa có bảng chi phí chung mặc định.' });
    }
    const items = (Array.isArray(req.body.items) ? req.body.items : [])
      .filter(it => String(it.tenChiPhi || '').trim() || Number(it.soTien) > 0);
    /* TRANSACTION: bang nay ap cho MOI lenh. DELETE roi INSERT tung dong ma gay giua chung la bang
       rong/thieu ⇒ moi lenh dang dung mac dinh mat chi phi chung im lang. Mot giao dich, loi la rollback. */
    /* v10.72: + DonViTinh / NhomChiPhi, dò cột trước. Máy chưa chạy migration_v928 mà người dùng đã
       gõ đơn vị (tab mở từ trước) thì BÁO RÕ, không âm thầm nuốt — nuốt ở đây là mọi dòng mất đơn vị
       ⇒ cả hai dòng "Đóng gói" cùng áp cho mọi lệnh ⇒ chi phí chung gấp đôi (CLAUDE.md §0.1-3). */
    const coDVT = await coCotQLSX(pool, 'ChiPhiChungMacDinh', 'DonViTinh');
    const coNhom = await coCotQLSX(pool, 'ChiPhiChungMacDinh', 'NhomChiPhi');
    if (!coDVT && items.some(it => String(it.donViTinh || '').trim())) {
      return res.status(503).json({ success: false,
        message: 'Máy chủ chưa có cột ChiPhiChungMacDinh.DonViTinh nên chưa tách giá theo đơn vị được. '
          + 'Chạy: sqlcmd -S . -d QLNoiBo -i database\\migration_v928.sql rồi pm2 restart qlnoibo.' });
    }
    const tran = new sql.Transaction(pool);
    await tran.begin();
    try {
      await new sql.Request(tran).query('DELETE FROM ChiPhiChungMacDinh');
      let i = 0;
      for (const it of items) {
        i++;
        const rq = new sql.Request(tran)
          .input('TenChiPhi', sql.NVarChar(200), String(it.tenChiPhi || 'Chi phí chung').trim().slice(0, 200))
          .input('SoTien', sql.Decimal(18, 2), Number(it.soTien) || 0)
          .input('GhiChu', sql.NVarChar(500), it.ghiChu || null)
          .input('ThuTu', sql.Int, i);
        if (coDVT) rq.input('DonViTinh', sql.NVarChar(30), String(it.donViTinh || '').trim().slice(0, 30) || null);
        if (coNhom) rq.input('NhomChiPhi', sql.NVarChar(100), String(it.nhomChiPhi || '').trim().slice(0, 100) || null);
        await rq.query(`INSERT INTO ChiPhiChungMacDinh (TenChiPhi, SoTien, GhiChu, ThuTu${coDVT ? ', DonViTinh' : ''}${coNhom ? ', NhomChiPhi' : ''})
                  VALUES (@TenChiPhi, @SoTien, @GhiChu, @ThuTu${coDVT ? ', @DonViTinh' : ''}${coNhom ? ', @NhomChiPhi' : ''})`);
      }
      await tran.commit();
    } catch (e) { try { await tran.rollback(); } catch (_) { } throw e; }
    res.json({ success: true, data: { soDong: items.length } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu chi phí chung mặc định: ' + err.message });
  }
});

/* v8.95 — CHỐT GIÁ THÀNH BẰNG TAY (nút trên màn giá thành). Cùng một hàm với lúc QC xong tự chốt
   (chotGiaThanhVaNapGiaVon) để hai đường không bao giờ ra hai số. Dùng cho lệnh đã qua QC TRƯỚC khi
   có bản này, hoặc khi thêm chi phí sau QC và muốn chốt lại. */
router.post('/giathanh/:maDH/chot', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const kq = await chotGiaThanhVaNapGiaVon(pool, order, req.session && req.session.user && req.session.user.userId, { epChot: true });
    res.json({ success: true, data: kq });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi chốt giá thành: ' + err.message });
  }
});

/* ================================================================================================
   v10.99 — GHI SỐ LƯỢNG THÀNH PHẨM GÕ TAY (Nguyen 21/12/2026).

   CHỈ nhận cho lệnh đã tích **Giao gia công đóng gói**. Lệnh kênh khác có đủ chuỗi mẫu số
   (QC đạt → phiếu nhập kho → luỹ kế Kho nhập → SL cắt) nên không cần, và mở cửa cho chúng là
   mở một đường ghi đè mẫu số mà không ai yêu cầu.

   Ô trống ⇒ ghi NULL (xoá số đã gõ), KHÔNG ghi 0: 0 và "chưa khai" là hai nghĩa khác nhau —
   `tinhGiaThanh` chỉ dùng số gõ tay khi > 0, nên NULL trả mẫu số về đúng chuỗi cũ.
   ================================================================================================ */
router.put('/giathanh/:maDH/slthanhpham', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    /* Chưa chạy migration thì NÓI RÕ phải chạy file nào kèm câu lệnh — không để màn hình im lặng
       như đã lưu được (CLAUDE.md §0.1-3). */
    if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'SLThanhPham'))) {
      return res.status(503).json({ success: false, message: 'Máy chủ chưa có cột SLThanhPham nên chưa lưu được. Chạy: sqlcmd -S server -d QLNoiBo -i database\\migration_v932.sql rồi pm2 restart qlnoibo.' });
    }
    /* v11.00: hỏi qua lenhDongGoi() — KHÔNG chép lại câu SQL (bộ kiểm đếm đúng MỘT lần). */
    if (!(await lenhDongGoi(pool, order.DonHangID))) {
      return res.status(400).json({ success: false, message: 'Ô này chỉ dùng cho lệnh có tích "Giao gia công đóng gói". Lệnh khác lấy số lượng từ phiếu nhập kho / QC / sổ cắt.' });
    }
    const v = req.body ? req.body.soLuong : null;
    const trong = (v == null || String(v).trim() === '');
    const n = trong ? null : Number(v);
    if (!trong && (!isFinite(n) || n < 0)) {
      return res.status(400).json({ success: false, message: 'Số lượng thành phẩm phải là một số không âm.' });
    }
    await pool.request()
      .input('id', sql.Int, order.DonHangID)
      .input('sl', sql.Decimal(12, 2), n)
      .query('UPDATE DonHangSanXuat SET SLThanhPham = @sl, UpdatedAt = SYSDATETIME() WHERE DonHangID = @id');
    res.json({ success: true, data: { slThanhPhamGoTay: n || 0 } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu số lượng thành phẩm: ' + err.message });
  }
});

/* ================================================================================================
   🔴 v10.84 — GÁN ĐƠN VỊ TÍNH (Bộ / Cái) HÀNG LOẠT CHO LỆNH CŨ

   Nguyen 11/12/2026: *"làm cái chọn hoặc căn cứ theo tên lệnh. bộ = bộ. áo, quần = cái."*

   Vì sao cần: ô Đơn vị tính của lệnh chỉ có từ v10.72 và bắt buộc từ v10.74. Lệnh ra trước đó để
   trống ⇒ `tinhGiaThanh` coi là 'Cái' ⇒ lệnh thực tế là BỘ bị tính chi phí chung theo Cái
   (CFC 3.000 thay vì 6.000, đóng gói 1.000 thay vì 2.000) ⇒ giá thành thiếu.

   🔴 ĐÃ THỬ CÁCH KHÔNG PHẢI NHẬP TAY VÀ HỎNG — xem khối ghi chú v10.83 ở `tinhGiaThanh`: suy từ
   `DonHangChiTietVai.DonViTinh` là sai vì số lượng ở đó đã quy ra Cái. Nên đây là đường DUY NHẤT:
   người dùng khai, hệ thống chỉ GỢI Ý.

   Gợi ý tính Ở ĐÂY, không ở màn hình: hai nơi đoán theo hai bộ từ khoá là hai kết quả khác nhau
   cho cùng một lệnh (CLAUDE.md §0.2). Màn hình chỉ hiển thị `GoiY` và cho sửa.
   ================================================================================================ */
/* Bỏ dấu tiếng Việt để so khớp không phụ thuộc cách gõ ("Bộ"/"BO"/"bo" như nhau).
   🔴 Cố ý KHÔNG dùng `normalize('NFD') + /[dải dấu kết hợp]/`: dấu kết hợp là ký tự VÔ HÌNH trong
   mã nguồn — một lần lưu nhầm bảng mã là biểu thức câm lặng khớp sai mà nhìn mắt thường không thấy.
   Bảng tra dưới đây toàn chữ nhìn được. Hai chuỗi lệch độ dài ⇒ tắt hẳn việc bỏ dấu (gợi ý ra rỗng,
   người dùng tự chọn) chứ không trả chữ sai. */
const CHU_CO_DAU   = 'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ';
const CHU_KHONG_DAU = 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd';
const BANG_BO_DAU_OK = CHU_CO_DAU.length === CHU_KHONG_DAU.length;
function boDauVN(s) {
  const t = String(s || '').toLowerCase().trim();
  if (!BANG_BO_DAU_OK) return t;
  let r = '';
  for (const c of t) { const i = CHU_CO_DAU.indexOf(c); r += (i >= 0 ? CHU_KHONG_DAU[i] : c); }
  return r;
}
/* Luật Nguyen chốt 11/12/2026: *"bộ = bộ. áo, quần = cái"*. Tên bắt đầu bằng "bộ" ⇒ Bộ; bắt đầu bằng
   áo/quần/váy/chân váy… ⇒ Cái.
   🔴 KHÔNG đoán khi tên không rơi vào hai nhóm đó — trả '' để người dùng tự chọn. Đoán sai ở đây là
   sai CHI PHÍ CHUNG của cả lệnh (Bộ 6.000 vs Cái 3.000), thà để trống bắt người ta nhìn còn hơn điền
   sẵn một con số trông như đã kiểm. */
const TU_CAI = ['ao', 'quan', 'vay', 'chan vay', 'yem', 'mu', 'non', 'tat', 'khan', 'dam'];
function goiYDonViTinhTuTen(ten) {
  const t = boDauVN(ten);
  if (!t) return '';
  if (/^bo(\s|$)/.test(t)) return 'Bộ';
  if (TU_CAI.some(k => t === k || t.startsWith(k + ' '))) return 'Cái';
  return '';
}
/* Danh sách lệnh để gán. `chuaKhai=1` (mặc định) chỉ lấy lệnh còn trống — đó là việc cần làm;
   bỏ cờ thì xem/ sửa cả lệnh đã khai. */
router.get('/donvitinh-hangloat', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await coCotQLSX(pool, 'DonHangSanXuat', 'DonViTinh'))) {
      return res.json({ success: true, data: { coCot: false, dsDonVi: [], rows: [] } });
    }
    const chuaKhai = String(req.query.chuaKhai || '1') === '1';
    const tim = String(req.query.tim || '').trim();
    const rq = pool.request();
    let loc = chuaKhai ? " WHERE LTRIM(RTRIM(ISNULL(d.DonViTinh, N''))) = N''" : ' WHERE 1=1';
    if (tim) { rq.input('t', sql.NVarChar(200), '%' + tim + '%'); loc += ' AND (d.MaDH LIKE @t OR d.TenSanPham LIKE @t)'; }
    const rows = (await rq.query(`
      SELECT TOP 500 d.DonHangID, d.MaDH, d.TenSanPham, d.DonViTinh,
             CONVERT(varchar(10), d.NgayDat, 23) AS NgayDat, d.TrangThai
        FROM DonHangSanXuat d${loc}
       ORDER BY d.DonHangID DESC`)).recordset
      .map(r => ({
        DonHangID: r.DonHangID, MaDH: r.MaDH || '', TenSanPham: r.TenSanPham || '',
        NgayDat: r.NgayDat || '', TrangThai: r.TrangThai || '',
        DonViTinh: String(r.DonViTinh || '').trim(),
        GoiY: goiYDonViTinhTuTen(r.TenSanPham)
      }));
    /* Danh sách đơn vị lấy từ DanhMucDonViTinh — đúng luật v10.72 ("lấy list trong danh mục đvt"),
       không khoá cứng hai giá trị Bộ/Cái trong mã. */
    let dsDonVi = [];
    try {
      dsDonVi = (await pool.request().query('SELECT TenDonVi FROM DanhMucDonViTinh ORDER BY TenDonVi')).recordset
        .map(x => String(x.TenDonVi || '').trim()).filter(Boolean);
    } catch (e) { dsDonVi = []; }
    res.json({ success: true, data: { coCot: true, dsDonVi, rows } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* Ghi hàng loạt. Đi qua ĐÚNG `ghiDonViTinhLenh` của v10.72 — không viết câu UPDATE thứ hai. */
router.post('/donvitinh-hangloat', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  try {
    const pool = await getPool();
    const items = Array.isArray((req.body || {}).items) ? req.body.items.slice(0, 500) : [];
    if (!items.length) return res.status(400).json({ success: false, message: 'Chưa chọn dòng nào.' });
    let ghi = 0; const loi = [];
    for (const it of items) {
      const id = parseInt(it && it.donHangId, 10);
      const dv = String((it && it.donViTinh) || '').trim();
      if (!(id > 0) || !dv) continue;   // dòng chưa chọn đơn vị thì BỎ QUA, không ghi rỗng
      try {
        await ghiDonViTinhLenh(pool, id, dv);
        ghi++;
        /* v10.77: đẩy vào hàng đợi để giá vốn tự nạp lại — đổi đơn vị là đổi chi phí chung. */
        try { hangDoiGiaVon.danhDau(id); } catch (e) { /* hàng đợi hỏng không được chặn việc ghi */ }
      } catch (e) { loi.push('#' + id + ': ' + e.message); }
    }
    res.json({ success: true, data: { daGhi: ghi, soLoi: loi.length, loi: loi.slice(0, 10) } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* 🔴 v10.77 — HÀNG ĐỢI TỰ NẠP GIÁ VỐN: xem trạng thái + chạy ngay (không phải chờ 8 giây).
   `GET` chỉ ĐỌC (quyền view). `POST /napngay` quét hết hàng đợi ngay — dùng khi vừa sửa một loạt
   đơn giá và muốn thấy giá vốn mới lập tức; nó KHÔNG tạo thêm việc, chỉ chạy sớm việc đã xếp hàng.
   `POST /napngay?tatca=1` đánh dấu lại TOÀN BỘ lệnh đã từng chốt rồi chạy — dùng sau khi copy bản
   này lên lần đầu, hoặc khi nghi giá vốn đã lệch từ lâu. */
router.get('/giavon/hangdoi', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'giathanh'), (req, res) => {
  res.json({ success: true, data: hangDoiGiaVon.trangThai() });
});
router.post('/giavon/napngay', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'giathanh'), async (req, res) => {
  try {
    let danhDau = 0;
    if (String(req.query.tatca || '') === '1') danhDau = await hangDoiGiaVon.danhDauMoiLenhDaChot(await getPool());
    const kq = await hangDoiGiaVon.chayNgay();
    res.json({ success: true, data: Object.assign({ daDanhDau: danhDau }, kq) });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

// ============ MA CONG DOAN (MAY) + DON GIA CONG DOAN MAY ============
// v5.0: bo sung Ma cong doan / Bo phan cho danh muc CongDoanMay da co, + bang gia rieng dung tinh
// luong cong nhan may sau nay (1 cong doan = 1 don gia dang dung, sua de cap nhat gia moi).
router.get('/dongiamay', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'dongiamay'), async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT cd.CongDoanMayID, cd.MaCongDoan, cd.TenCongDoan, cd.BoPhanMay, cd.GhiChu,
           g.ID AS DonGiaID, g.DonGia, g.HeSo
    FROM CongDoanMay cd
    LEFT JOIN DonGiaCongDoanMay g ON g.CongDoanMayID = cd.CongDoanMayID
    ORDER BY cd.TenCongDoan`);
  res.json({ success: true, data: result.recordset });
});

router.post('/macongdoan', requireAuth, requirePermission('QLSX', 'create'), requireChucNang('QLSX', 'dongiamay'), async (req, res) => {
  try {
    const { maCongDoan, tenCongDoan, boPhanMay, ghiChu } = req.body;
    if (!tenCongDoan) return res.status(400).json({ success: false, message: 'Thiếu tên công đoạn.' });
    const pool = await getPool();
    const result = await pool.request()
      .input('MaCongDoan', sql.NVarChar, maCongDoan || null)
      .input('TenCongDoan', sql.NVarChar, tenCongDoan)
      .input('BoPhanMay', sql.NVarChar, boPhanMay || null)
      .input('GhiChu', sql.NVarChar, ghiChu || null)
      .query(`INSERT INTO CongDoanMay (MaCongDoan, TenCongDoan, BoPhanMay, GhiChu)
              OUTPUT INSERTED.* VALUES (@MaCongDoan, @TenCongDoan, @BoPhanMay, @GhiChu)`);
    res.json({ success: true, data: result.recordset[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi thêm công đoạn (tên có thể đã tồn tại): ' + err.message });
  }
});

router.put('/dongiamay/:congDoanMayId', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'dongiamay'), async (req, res) => {
  try {
    const { donGia, heSo } = req.body;
    const pool = await getPool();
    const cdId = req.params.congDoanMayId;
    const existing = await pool.request().input('id', sql.Int, cdId).query('SELECT ID FROM DonGiaCongDoanMay WHERE CongDoanMayID=@id');
    if (existing.recordset.length) {
      await pool.request().input('id', sql.Int, cdId).input('g', sql.Decimal(14, 2), Number(donGia) || 0).input('h', sql.Decimal(10, 4), Number(heSo) || 1)
        .query('UPDATE DonGiaCongDoanMay SET DonGia=@g, HeSo=@h, UpdatedAt=SYSDATETIME() WHERE CongDoanMayID=@id');
    } else {
      await pool.request().input('id', sql.Int, cdId).input('g', sql.Decimal(14, 2), Number(donGia) || 0).input('h', sql.Decimal(10, 4), Number(heSo) || 1)
        .query('INSERT INTO DonGiaCongDoanMay (CongDoanMayID, DonGia, HeSo) VALUES (@id, @g, @h)');
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu đơn giá: ' + err.message });
  }
});

// Tai file mau Excel (dung lam file de nhap lieu roi tai len lai qua /dongiamay/import)
router.get('/dongiamay/template', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'dongiamay'), async (req, res) => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Mã công đoạn', 'Tên công đoạn', 'Bộ phận', 'Đơn giá', 'Hệ số'],
    ['MC001', 'May cổ', '1 kim', 500, 1]
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'DonGiaCongDoanMay');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="Mau_DonGiaCongDoanMay.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// Tai file Excel len de nhap/cap nhat hang loat Ma cong doan + Don gia (theo dung cot cua file mau tren)
router.post('/dongiamay/import', requireAuth, requirePermission('QLSX', 'create'), requireChucNang('QLSX', 'dongiamay'), memUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Không nhận được file.' });
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: null });
    const pool = await getPool();
    let count = 0;
    for (const r of rows) {
      const maCongDoan = r['Mã công đoạn'] || r['MaCongDoan'] || null;
      const tenCongDoan = r['Tên công đoạn'] || r['TenCongDoan'];
      const boPhanMay = r['Bộ phận'] || r['BoPhanMay'] || null;
      const donGia = Number(r['Đơn giá'] || r['DonGia']) || 0;
      const heSo = Number(r['Hệ số'] || r['HeSo']) || 1;
      if (!tenCongDoan) continue;

      let cdResult = await pool.request().input('t', sql.NVarChar, tenCongDoan).query('SELECT CongDoanMayID FROM CongDoanMay WHERE TenCongDoan=@t');
      let cdId;
      if (cdResult.recordset.length) {
        cdId = cdResult.recordset[0].CongDoanMayID;
        await pool.request().input('id', sql.Int, cdId).input('ma', sql.NVarChar, maCongDoan).input('bp', sql.NVarChar, boPhanMay)
          .query('UPDATE CongDoanMay SET MaCongDoan=@ma, BoPhanMay=@bp WHERE CongDoanMayID=@id');
      } else {
        const ins = await pool.request().input('ma', sql.NVarChar, maCongDoan).input('t', sql.NVarChar, tenCongDoan).input('bp', sql.NVarChar, boPhanMay)
          .query('INSERT INTO CongDoanMay (MaCongDoan, TenCongDoan, BoPhanMay) OUTPUT INSERTED.CongDoanMayID VALUES (@ma, @t, @bp)');
        cdId = ins.recordset[0].CongDoanMayID;
      }

      const giaExisting = await pool.request().input('id', sql.Int, cdId).query('SELECT ID FROM DonGiaCongDoanMay WHERE CongDoanMayID=@id');
      if (giaExisting.recordset.length) {
        await pool.request().input('id', sql.Int, cdId).input('g', sql.Decimal(14, 2), donGia).input('h', sql.Decimal(10, 4), heSo)
          .query('UPDATE DonGiaCongDoanMay SET DonGia=@g, HeSo=@h, UpdatedAt=SYSDATETIME() WHERE CongDoanMayID=@id');
      } else {
        await pool.request().input('id', sql.Int, cdId).input('g', sql.Decimal(14, 2), donGia).input('h', sql.Decimal(10, 4), heSo)
          .query('INSERT INTO DonGiaCongDoanMay (CongDoanMayID, DonGia, HeSo) VALUES (@id, @g, @h)');
      }
      count++;
    }
    res.json({ success: true, data: { count } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi nhập Excel: ' + err.message });
  }
});

// ============ GIAO VAI SAN XUAT TAM (chua tru The kho vai - xem migration_v5_qlsx.sql) ============
// Proxy sang du lieu cay vai kho (vw_TonCayVai) de man hinh QLSX chon cay ma khong can quyen module KHOVAI.
router.get('/vaicay-kho', requireAuth, requirePermission('QLSX', 'edit'), async (req, res) => {
  const pool = await getPool();
  // v7.36: con KG HOAC con MET (vai nhap theo met/cay co KGNhap = 0) - xem utils/tonVai.js
  const result = await pool.request().query(
    `SELECT * FROM vw_TonCayVai t WHERE ${conHangSQL('t')} ORDER BY t.NgayNhap DESC`);
  res.json({ success: true, data: result.recordset });
});

// v5.2: giong /vaicay-kho nhung LOC theo dung loai vai + mau da khai bao o "Ra lenh san xuat" cho don
// hang nay (ca mau chinh va mau phoi) - dung cho cong doan "Giao vai" trong Ghi tien do, tranh hien het
// toan bo cay con ton trong kho (yeu cau v5.2 muc 4). Neu dong chi tiet vai chua chon Loai vai (loaiVaiId
// null luc Ra lenh), chi loc theo Mau de khong bo sot cay hop le.
router.get('/orders/:maDH/vaicay-kho-loc', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const result = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT DISTINCT vc.* FROM vw_TonCayVai vc
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    JOIN DonHangChiTietVai ct ON ct.DonHangID = @id AND ct.MauSacID = dv.MauSacID
      AND (ct.LoaiVaiID IS NULL OR ct.LoaiVaiID = dv.LoaiVaiID)
    WHERE ${conHangSQL('vc')}
    ORDER BY vc.NgayNhap DESC`);
  res.json({ success: true, data: result.recordset });
});

router.get('/orders/:maDH/giaovai', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const data = await getGiaoVaiSanXuat(pool, order.DonHangID);
  res.json({ success: true, data });
});

router.post('/orders/:maDH/giaovai', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const user = req.session.user;
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { ngayGiao, rolls } = req.body;
    if (!ngayGiao || !Array.isArray(rolls) || !rolls.length) {
      return res.status(400).json({ success: false, message: 'Thiếu ngày giao hoặc danh sách cây vải.' });
    }
    for (const r of rolls) {
      if (!r.cayId) continue;
      await pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('CayID', sql.Int, r.cayId)
        .input('KGGiao', sql.Decimal(10, 2), Number(r.kgGiao) || 0)
        .input('NgayGiao', sql.Date, ngayGiao)
        .input('GhiChu', sql.NVarChar, r.ghiChu || null)
        .input('NguoiTaoID', sql.Int, user.userId)
        .query(`INSERT INTO GiaoVaiSanXuat (DonHangID, CayID, KGGiao, NgayGiao, GhiChu, NguoiTaoID)
                VALUES (@DonHangID, @CayID, @KGGiao, @NgayGiao, @GhiChu, @NguoiTaoID)`);
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi giao vải sản xuất: ' + err.message });
  }
});

router.delete('/orders/:maDH/giaovai/:id', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM GiaoVaiSanXuat WHERE ID=@id');
  res.json({ success: true });
});

// ============ PHU KIEN CAN DUNG - NAY LA 1 CONG DOAN RIENG TRONG GHI TIEN DO (v5.2) ============
// Truoc day chi ghi duoc luc "Ra lenh san xuat" (tao 1 lan, khong sua/them duoc sau do). Tu v5.2, phan
// "Phu kien can dung" bi bo khoi form Ra lenh (xem POST /orders, frontend khong con gui chiTietPhuKien
// luc tao) va chuyen sang ghi nhan tai cong doan "Phu kien" trong Ghi tien do, dung 3 route CRUD nay
// (mirror dung pattern GET/POST/DELETE cua GiaoVaiSanXuat o tren).
router.get('/orders/:maDH/phukien', requireAuth, requirePermission('QLSX', 'view'), requireChucNangAny('QLSX', ['tiendo', 'chidinhnpl']), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const ten = req.query.ten != null ? String(req.query.ten) : undefined;   // v5.54: lọc theo bản (bỏ trống = tất cả)
  const data = await getChiTietPhuKien(pool, order.DonHangID, ten);
  res.json({ success: true, data });
});
// v5.54: danh sách BẢN chỉ định NPL của 1 đơn.
router.get('/orders/:maDH/phukien-phieu', requireAuth, requirePermission('QLSX', 'view'), requireChucNangAny('QLSX', ['tiendo', 'chidinhnpl']), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const phieu = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT ISNULL(TenPhieu, N'') AS TenPhieu, COUNT(*) AS SoDong
    FROM DonHangChiTietPhuKien WHERE DonHangID=@id GROUP BY ISNULL(TenPhieu, N'') ORDER BY ISNULL(TenPhieu, N'')`)).recordset;
  res.json({ success: true, data: phieu });
});
router.delete('/orders/:maDH/phukien-phieu', requireAuth, requirePermission('QLSX', 'edit'), requireChucNangAny('QLSX', ['tiendo', 'chidinhnpl']), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const ten = req.query.ten != null ? String(req.query.ten) : '';
  await pool.request().input('id', sql.Int, order.DonHangID).input('ten', sql.NVarChar, ten)
    .query("DELETE FROM DonHangChiTietPhuKien WHERE DonHangID=@id AND ISNULL(TenPhieu, N'')=@ten");
  res.json({ success: true });
});

router.post('/orders/:maDH/phukien', requireAuth, requirePermission('QLSX', 'edit'), requireChucNangAny('QLSX', ['tiendo', 'chidinhnpl']), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { rows } = req.body;
    const tenPhieu = req.body.tenPhieu != null ? String(req.body.tenPhieu) : null;   // v5.54: bản NPL
    if (!Array.isArray(rows) || !rows.length) {
      return res.status(400).json({ success: false, message: 'Thiếu danh sách phụ kiện.' });
    }
    for (const pk of rows) {
      if (!pk.phuKienId) continue;
      await pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('TenPhieu', sql.NVarChar, tenPhieu)
        .input('PhuKienID', sql.Int, pk.phuKienId)
        .input('SoLuong', sql.Decimal(14, 2), Number(pk.soLuong) || 0)
        .input('DonVi', sql.NVarChar, pk.donVi || null)
        .input('GhiChu', sql.NVarChar, pk.ghiChu || null)
        .query(`INSERT INTO DonHangChiTietPhuKien (DonHangID, TenPhieu, PhuKienID, SoLuong, DonVi, GhiChu)
                VALUES (@DonHangID, @TenPhieu, @PhuKienID, @SoLuong, @DonVi, @GhiChu)`);
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi ghi nhận phụ kiện: ' + err.message });
  }
});

router.delete('/orders/:maDH/phukien/:id', requireAuth, requirePermission('QLSX', 'edit'), requireChucNangAny('QLSX', ['tiendo', 'chidinhnpl']), async (req, res) => {
  const pool = await getPool();
  await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM DonHangChiTietPhuKien WHERE ID=@id');
  res.json({ success: true });
});

// ============ CONG DOAN MAY GAN RIENG CHO DON HANG + DON GIA RIENG (v5.2, dung o cong doan "Ky thuat") ============
// Khac DonGiaCongDoanMay (gia MAC DINH toan he thong, xem /dongiamay o tren): bang DonHangCongDoanMay
// luu dung gia/he so AP DUNG CHO DON HANG NAY (co the khac gia mac dinh tuy do phuc tap tung don), theo
// yeu cau v5.2: "cap nhat don gia tung cong doan de tinh luong sau nay". GET tra ve TOAN BO danh muc
// CongDoanMay kem co (DaChon) + gia dang ap dung (uu tien gia rieng don hang, fallback gia mac dinh) de
// ve checklist o form "Ky thuat"; PUT ghi de toan bo danh sach da chon (xoa het roi chen lai).
router.get('/orders/:maDH/congdoanmay', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const result = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT cd.CongDoanMayID, cd.MaCongDoan, cd.TenCongDoan, cd.BoPhanMay,
           ISNULL(dhg.DonGia, g.DonGia) AS DonGia, ISNULL(dhg.HeSo, g.HeSo) AS HeSo,
           CASE WHEN dhg.ID IS NULL THEN 0 ELSE 1 END AS DaChon
    FROM CongDoanMay cd
    LEFT JOIN DonGiaCongDoanMay g ON g.CongDoanMayID = cd.CongDoanMayID
    LEFT JOIN DonHangCongDoanMay dhg ON dhg.CongDoanMayID = cd.CongDoanMayID AND dhg.DonHangID = @id
    ORDER BY cd.TenCongDoan`);
  res.json({ success: true, data: result.recordset });
});

// v5.34c (Giai doan C, muc 6): May giao viec lay cong doan tu "Đơn giá công đoạn may" MOI (Tai lieu may),
// khong con tu DonHangCongDoanMay (KT) nua. Chi doc (ID/TenCongDoan/ThanhTien) - don gia sua o Tai lieu may.
router.get('/orders/:maDH/dongiacongdoanmay', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const result = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT ID, TenCongDoan, GiayGio, HeSoCongDoan, HeSoCongNhan, ThanhTien
    FROM DonHangDonGiaCongDoanMay WHERE DonHangID = @id
      -- v5.56: đơn giá may có thể có NHIỀU BẢN → chỉ lấy BẢN ĐẦU TIÊN cho ô chọn công đoạn khi giao việc May
      -- (nếu lấy hết, danh sách công đoạn bị lặp và giao việc dễ chọn sai bản).
      AND ISNULL(TenPhieu, N'') = (SELECT MIN(ISNULL(x.TenPhieu, N'')) FROM DonHangDonGiaCongDoanMay x WHERE x.DonHangID = @id)
    ORDER BY ThuTu, ID`);
  res.json({ success: true, data: result.recordset });
});

// v5.35: So cat DA GHI NHAN (lan Cat gan nhat) - de XEM LAI + IN so cat ke ca sau khi don da qua cong doan Cat.
router.get('/orders/:maDH/socat', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const catStage = (await pool.request().query("SELECT StageID FROM CongDoanSanXuat WHERE MaCongDoan='CAT'")).recordset[0];
  if (!catStage) return res.json({ success: true, data: { maDH: req.params.maDH, records: [] } });
  const latest = await pool.request().input('id', sql.Int, order.DonHangID).input('stage', sql.Int, catStage.StageID)
    .query('SELECT TOP 1 TienDoID, NhomTienDoID FROM TienDoSanXuat WHERE DonHangID=@id AND StageID=@stage ORDER BY TienDoID DESC');
  if (!latest.recordset.length) return res.json({ success: true, data: { maDH: req.params.maDH, records: [] } });
  const tag = latest.recordset[0].NhomTienDoID || latest.recordset[0].TienDoID;
  /* v5.98: ?tatCa=1 -> trả về MỌI sổ cắt của đơn (mọi lần cắt, mọi sơ đồ), không chỉ lần cắt gần nhất.
     Cần cho màn hình Cắt: vào lại chọn xem/in ĐÚNG sổ cắt nào, và đếm được đã ghi bao nhiêu sơ đồ.
     Không có tham số này thì giữ NGUYÊN hành vi cũ (chỉ lần cắt gần nhất) để không phá chỗ đang dùng. */
  const layTatCa = String(req.query.tatCa || '') === '1';
  const dieuKienTD = layTatCa
    ? 'td.DonHangID = @donId AND td.StageID = @stageId'
    : '(td.TienDoID=@tag OR td.NhomTienDoID=@tag)';
  const ganThamSo = (rq) => {
    if (layTatCa) rq.input('donId', sql.Int, order.DonHangID).input('stageId', sql.Int, catStage.StageID);
    else rq.input('tag', sql.Int, tag);
    return rq;
  };
  /* v5.89 — SỬA "Mét sơ đồ / Khổ / Mã rập KHÔNG hiện trên sổ cắt".
     Nguyên nhân: 3 cột đó nằm trên TienDoSanXuat và CHỈ được ghi ở công đoạn Kỹ thuật; khi ghi tiến độ
     CẮT (cả nhánh 1 sơ đồ lẫn nhánh nhiều sơ đồ) không ai ghi -> luôn NULL.
     Cách chữa ở ĐÂY (đọc) thay vì ở chỗ ghi: lấy bù từ chính SƠ ĐỒ đã chọn (td.SoDoID ->
     DonHangChiTietSoDo) — nhờ vậy các bản ghi CŨ cũng hiện đủ ngay, không phải sửa dữ liệu.
     Đồng thời gộp ĐẦY ĐỦ người trải vải (TienDoTraiVai có thể 2 người; cột đơn lẻ chỉ giữ người đầu). */
  const recs = (await ganThamSo(pool.request()).query(`
    SELECT td.TienDoID, td.NgayGhiNhan, td.SttSoCat, td.SoDoID,
           ISNULL(td.MetSoDoDai, sd.MetSoDoDai) AS MetSoDoDai,
           ISNULL(td.KhoVaiSoDo, sd.KhoVaiSoDo) AS KhoVaiSoDo,
           ISNULL(NULLIF(LTRIM(RTRIM(ISNULL(td.MaRap, N''))), N''), sd.MaRap) AS MaRap,
           nvc.HoTen AS NhanVienCat,
           ISNULL(STUFF((SELECT ', ' + nv2.HoTen FROM TienDoTraiVai tv
                         JOIN NhanVien nv2 ON nv2.NhanVienID = tv.NhanVienID
                         WHERE tv.TienDoID = td.TienDoID FOR XML PATH('')), 1, 2, ''), nvt.HoTen) AS NhanVienTraiVai
    FROM TienDoSanXuat td
    LEFT JOIN NhanVien nvc ON nvc.NhanVienID = td.NhanVienCatID
    LEFT JOIN NhanVien nvt ON nvt.NhanVienID = td.NhanVienTraiVaiID
    LEFT JOIN DonHangChiTietSoDo sd ON sd.ID = td.SoDoID
    WHERE ${dieuKienTD}
      AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay c WHERE c.TienDoID=td.TienDoID)
    ORDER BY td.TienDoID`)).recordset;
  const coAnhCay = await coCotQLSX(pool, 'TienDoCatChiTietCay', 'AnhCay');   // v5.87
  const coGiatCap = await coCotQLSX(pool, 'TienDoCatChiTietCay', 'SoCaiGiatCap');   // v6.01
  const cays = (await ganThamSo(pool.request()).query(`
    SELECT cay.TienDoID, cay.CayID, cay.SttCay, cay.SoLuongLop, cay.HeSoQuyDoi, cay.SoLuongCai, cay.SoKgMetSuDung,
           vc.MaCay, ms.TenMau, lv.TenLoaiVai,
           ${coGiatCap ? 'cay.SoCaiGiatCap' : 'CAST(NULL AS INT) AS SoCaiGiatCap'},
           ${coAnhCay ? 'cay.AnhCay' : "CAST(NULL AS NVARCHAR(500)) AS AnhCay"}
    FROM TienDoCatChiTietCay cay
    JOIN TienDoSanXuat td ON td.TienDoID = cay.TienDoID
    JOIN VaiCay vc ON vc.CayID = cay.CayID
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    WHERE ${dieuKienTD}
    ORDER BY cay.TienDoID, cay.ID`)).recordset;
  /* v5.90: SỐ THỨ TỰ SƠ ĐỒ dạng "1/2" — đơn có nhiều sơ đồ thì mỗi sổ cắt phải nói rõ đang cắt sơ đồ
     thứ mấy trên tổng bao nhiêu. Thứ tự lấy theo đúng thứ tự sơ đồ của đơn (DonHangChiTietSoDo.ID). */
  const soDoList = await getSoDoList(pool, order.DonHangID);
  const viTriSoDo = {};
  soDoList.forEach((s, i) => { viTriSoDo[s.ID] = i + 1; });
  const records = recs.map(r => ({
    ...r,
    SoDoThuTu: r.SoDoID != null ? (viTriSoDo[r.SoDoID] || null) : null,
    TongSoSoDo: soDoList.length,
    cays: cays.filter(c => c.TienDoID === r.TienDoID)
  }));
  // v5.89: kèm thông tin ĐƠN HÀNG để bản in sổ cắt có đầu phiếu đầy đủ (trước chỉ có mỗi Mã ĐH).
  const order4in = {
    MaDH: order.MaDH, MaSanPham: order.MaSanPham, TenSanPham: order.TenSanPham,
    TenKhachHang: order.TenKhachHang || null, TongSoLuong: order.TongSoLuong,
    NgayGiaoDuKien: order.NgayGiaoDuKien, Size: order.Size,
    AnhSanPham: order.AnhSanPham || null,   // v5.90: ảnh đơn hàng trên bản in sổ cắt
    TongSoSoDo: soDoList.length,
    MaRap: [...new Set(soDoList.map(s => s.MaRap).filter(Boolean))].join(', ')
  };
  res.json({ success: true, data: { maDH: req.params.maDH, order: order4in, records } });
});

// v5.38: đọc giao việc LA (là) / DG (đóng gói) đã ghi (theo màu) - hiện "đã giao" ở công đoạn LA/DG.
router.get('/orders/:maDH/phancongladonggoi', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const rows = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT pc.ID, pc.NhanVienID, nv.HoTen AS TenNhanVien, pc.MauSacID, ms.TenMau, pc.SoLuong, c.MaCongDoan, td.NgayGhiNhan
    FROM PhanCongLaDongGoi pc
    JOIN TienDoSanXuat td ON td.TienDoID = pc.TienDoID
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    JOIN NhanVien nv ON nv.NhanVienID = pc.NhanVienID
    LEFT JOIN MauSac ms ON ms.MauSacID = pc.MauSacID
    WHERE td.DonHangID = @id AND c.MaCongDoan IN ('LA','DG')
    ORDER BY td.NgayGhiNhan DESC, pc.ID DESC`)).recordset;
  res.json({ success: true, data: rows });
});

router.put('/orders/:maDH/congdoanmay', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { items } = req.body;
    // v5.7: loai TRUNG CongDoanMayID trong danh sach gui len - fix GOC loi thuc te da xay ra "Violation
    // of UNIQUE KEY constraint 'UQ_DonHangCongDoanMay'... duplicate key value is (1009, 6)". Nguyen nhan
    // o frontend: 1 loi hiem trong o-go-tim (wireSearchableSelect ve lai khu vuc NGAY luc dang xu ly su
    // kien chon ket qua, lam o input dang go bi go khoi DOM giua chung khien trinh duyet tu phat sinh
    // them 1 su kien 'change' phu, goi lai callback chon 1 lan nua cho CUNG 1 lan chon - xem
    // module.qlsx.js). Da them 1 lop chan o frontend (state) + doi render sang tick sau, nhung loc
    // lai o day la lop an toan THAT SU cuoi cung, khong phu thuoc frontend con loi tuong tu nao khac hay
    // khong trong tuong lai.
    const seen = new Set();
    const dedupedItems = Array.isArray(items) ? items.filter(it => {
      if (!it.congDoanMayId) return false;
      const key = String(it.congDoanMayId);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }) : [];

    // v5.7: boc DELETE+INSERT trong 1 SQL transaction (truoc day KHONG co - moi lenh la 1 giao dich rieng
    // le). Day la route TRUC TIEP gay ra loi that trong yeu cau v5.7: neu 1 INSERT giua chung loi (vi du
    // do 1 nguyen nhan khac chua luong truoc gay trung key), phan DA CHAY truoc do (DELETE + cac INSERT
    // truoc no) van bi giu lai rieng le, chi con LUU DUOC MOT PHAN danh sach - day chinh la nguyen nhan
    // giai thich vi sao "chọn 2 công đoạn may... nhưng sang May chỉ hiển thị công đoạn đầu tiên". Co
    // transaction, loi giua chung se ROLLBACK TOAN BO (giu nguyen danh sach cu), khong con tinh trang
    // "luu duoc 1 nua". Day la lan DAU TIEN dung sql.Transaction trong toan bo code nay (chua co route
    // nao khac dung) - co y CHI ap dung rieng cho route nay vi day la route DUY NHAT da co bao loi that
    // tu nguoi dung, khong ap dung dai tra cho cac route DELETE+INSERT khac trong cung file (xem
    // HUONG_DAN_CAI_DAT.md - phan quyet dinh v5.7 - de biet ly do khong mo rong dai tra).
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      await new sql.Request(transaction).input('id', sql.Int, order.DonHangID).query('DELETE FROM DonHangCongDoanMay WHERE DonHangID=@id');
      for (const it of dedupedItems) {
        await new sql.Request(transaction)
          .input('DonHangID', sql.Int, order.DonHangID)
          .input('CongDoanMayID', sql.Int, it.congDoanMayId)
          .input('DonGia', sql.Decimal(14, 2), Number(it.donGia) || 0)
          .input('HeSo', sql.Decimal(10, 4), Number(it.heSo) || 1)
          .query(`INSERT INTO DonHangCongDoanMay (DonHangID, CongDoanMayID, DonGia, HeSo) VALUES (@DonHangID, @CongDoanMayID, @DonGia, @HeSo)`);
      }
      await transaction.commit();
    } catch (txErr) {
      await transaction.rollback();
      throw txErr;
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu công đoạn may cho đơn hàng: ' + err.message });
  }
});

// ============ DON GIA GIA CONG (v5.24 muc 1.1.1, "thêm trường đơn giá Giao gia công. Thêm nhiều dòng
// đơn giá") ============ Mirror dung cap CongDoanMay/DonGiaCongDoanMay/DonHangCongDoanMay o tren, don
// gian hon 1 bang (DonGiaMacDinh/HeSoMacDinh nam thang tren HangMucGiaCong, khong tach rieng bang gia
// mac dinh) - danh muc khai bao o Ky thuat (nhieu dong), gia THUC TE cho DUNG don hang co the ghi de
// rieng (DonHangHangMucGiaCong, giong DonHangCongDoanMay). Day CHI la 1 bang gia THAM KHAO/ke hoach o
// Ky thuat - KHONG lien ket voi DonGia nhap rieng cho tung dong "Nha gia cong chi tiet" o cong doan
// "Giao gia công" (2 co che doc lap: 1 ben la don gia THEO HANG MUC lam viec, 1 ben la don gia da
// THUONG LUONG voi TUNG NHA GIA CONG cu the).
// v5.25 (phan hoi truc tiep "Đơn giá sẽ được nhập liệu ở chỗ này không cần thêm chức năng đơn giá gia
// công (xóa chức năng đơn giá gia công)"): BO HAN man hinh danh muc rieng "Đơn giá gia công" (tab do
// CHUA BAO GIO co ham render o frontend - loi ReferenceError neu bam vao, xem module.qlsx.js) - GET
// /dongiagiacong (danh sach toan bo danh muc) va PUT /dongiagiacong/:id (sua gia mac dinh CUA rieng
// danh muc) khong con ai goi nua, da XOA. POST /hangmucgiacong (them hang muc MOI) VAN GIU vi day la
// route dung boi nut "+ Mới" NGAY trong khu vuc "Đơn giá Giao gia công" o Ky thuat (khong con man hinh
// danh muc rieng nao goi ChucNang 'dongiagiacong' nua nen doi gate sang 'tiendo' cho dung boi canh su
// dung THUC TE - xem migration_v524.sql, da bo dong seed ChucNang 'dongiagiacong').
router.post('/hangmucgiacong', requireAuth, requirePermission('QLSX', 'create'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const { tenHangMuc, donGiaMacDinh, heSoMacDinh, ghiChu } = req.body;
    if (!tenHangMuc) return res.status(400).json({ success: false, message: 'Thiếu tên hạng mục.' });
    const pool = await getPool();
    const result = await pool.request()
      .input('Ten', sql.NVarChar, tenHangMuc)
      .input('DonGia', sql.Decimal(14, 2), donGiaMacDinh || null)
      .input('HeSo', sql.Decimal(10, 4), heSoMacDinh || 1)
      .input('GhiChu', sql.NVarChar, ghiChu || null)
      .query(`INSERT INTO HangMucGiaCong (TenHangMuc, DonGiaMacDinh, HeSoMacDinh, GhiChu)
              OUTPUT INSERTED.* VALUES (@Ten, @DonGia, @HeSo, @GhiChu)`);
    res.json({ success: true, data: result.recordset[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi thêm hạng mục (tên có thể đã tồn tại): ' + err.message });
  }
});

router.get('/orders/:maDH/hangmucgiacong', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const result = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT hm.HangMucGiaCongID, hm.TenHangMuc,
           ISNULL(dhg.DonGia, hm.DonGiaMacDinh) AS DonGia, ISNULL(dhg.HeSo, hm.HeSoMacDinh) AS HeSo,
           CASE WHEN dhg.ID IS NULL THEN 0 ELSE 1 END AS DaChon
    FROM HangMucGiaCong hm
    -- v5.56: nhiều bản đơn giá gia công → TOP 1 (bản đầu tiên), tránh nhân dòng hạng mục trong danh sách.
    OUTER APPLY (SELECT TOP 1 x.ID, x.DonGia, x.HeSo FROM DonHangHangMucGiaCong x
                 WHERE x.HangMucGiaCongID = hm.HangMucGiaCongID AND x.DonHangID = @id
                 ORDER BY ISNULL(x.TenPhieu, N''), x.ID) dhg
    ORDER BY hm.TenHangMuc`);
  res.json({ success: true, data: result.recordset });
});

router.put('/orders/:maDH/hangmucgiacong', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const { items } = req.body;
    // v5.7 (fix goc cho congdoanmay, ap dung cung phong ngua o day): loai TRUNG HangMucGiaCongID + boc
    // trong 1 transaction, tranh loi UNIQUE KEY / luu duoc 1 phan - xem ghi chu chi tiet tai PUT
    // /orders/:maDH/congdoanmay o tren.
    const seen = new Set();
    const dedupedItems = Array.isArray(items) ? items.filter(it => {
      if (!it.hangMucGiaCongId) return false;
      const key = String(it.hangMucGiaCongId);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }) : [];
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      // v5.56: màn Kỹ thuật này chỉ quản lý BẢN KHÔNG TÊN (bản mặc định) — KHÔNG xóa các bản có tên do
      // tab "Đơn giá giao gia công" (Tài liệu may) tạo, nếu không lưu ở đây sẽ NUỐT hết các bản kia.
      await new sql.Request(transaction).input('id', sql.Int, order.DonHangID)
        .query(`DELETE FROM DonHangHangMucGiaCong WHERE DonHangID=@id AND ISNULL(TenPhieu, N'')=N''`);
      for (const it of dedupedItems) {
        await new sql.Request(transaction)
          .input('DonHangID', sql.Int, order.DonHangID)
          .input('HangMucGiaCongID', sql.Int, it.hangMucGiaCongId)
          .input('DonGia', sql.Decimal(14, 2), Number(it.donGia) || 0)
          .input('HeSo', sql.Decimal(10, 4), Number(it.heSo) || 1)
          .query(`INSERT INTO DonHangHangMucGiaCong (DonHangID, HangMucGiaCongID, DonGia, HeSo) VALUES (@DonHangID, @HangMucGiaCongID, @DonGia, @HeSo)`);
      }
      await transaction.commit();
    } catch (txErr) {
      await transaction.rollback();
      throw txErr;
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu đơn giá gia công cho đơn hàng: ' + err.message });
  }
});

// ============ GIAO VIEC NOI BO (PhanCongMay) DA GHI NHAN - xem lai + Admin sua (v5.5) ============
// Truoc v5.5, khoi "Giao viec noi bo" o cong doan May la MOT CHIEU: them dong -> Gui -> INSERT vao
// PhanCongMay, nhung KHONG co API nao doc lai nhung gi da giao truoc do - moi lan mo lai form May la
// 1 form trang moi, khong thay lai lich su da giao. Route GET nay liet ke TOAN BO PhanCongMay cua don
// hang (qua moi lan ghi tien do May, khong chi lan gan nhat) de hien thi trong form; PUT chi Admin
// (yeu cau v5.5 "Quyen Admin co the sua ten nhan vien va so luong da giao") duoc sua lai 1 dong.
router.get('/orders/:maDH/phancongmay', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const result = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT pc.ID, pc.NhanVienID, nv.HoTen AS TenNhanVien, pc.CongDoanMayID, pc.DonGiaCongDoanMayID,
           ISNULL(dm.TenCongDoan, cd.TenCongDoan) AS TenCongDoan,
           pc.MauSacID, ms.TenMau, pc.SoLuong, td.NgayGhiNhan
    FROM PhanCongMay pc
    JOIN TienDoSanXuat td ON td.TienDoID = pc.TienDoID
    JOIN NhanVien nv ON nv.NhanVienID = pc.NhanVienID
    LEFT JOIN CongDoanMay cd ON cd.CongDoanMayID = pc.CongDoanMayID
    LEFT JOIN DonHangDonGiaCongDoanMay dm ON dm.ID = pc.DonGiaCongDoanMayID
    LEFT JOIN MauSac ms ON ms.MauSacID = pc.MauSacID
    WHERE td.DonHangID = @id
    ORDER BY td.NgayGhiNhan DESC, pc.ID DESC`);
  res.json({ success: true, data: result.recordset });
});

/* v6.18 — BỎ chặn cứng "chỉ Admin" ở sửa/xóa việc đã giao (v5.5/v5.30).
   Vì sao: chặn bằng cờ isAdmin thì KHÔNG PHÂN QUYỀN ĐƯỢC — admin phải tự làm hộ tổ May, còn cấp quyền
   trong Ma trận phân quyền cũng vô tác dụng. Nay 2 route này đi theo đúng ma trận như mọi route khác:
   requirePermission('QLSX','edit'/'delete') + requireChucNang('QLSX','tiendo'). Muốn giữ chặt thì chỉ cần
   KHÔNG cấp quyền Sửa/Xóa chức năng "Ghi nhận tiến độ" cho nhóm đó. */
router.put('/orders/:maDH/phancongmay/:id', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const { nhanVienId, soLuong } = req.body;
    if (!nhanVienId) return res.status(400).json({ success: false, message: 'Thiếu nhân viên.' });
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, req.params.id)
      .input('NhanVienID', sql.Int, nhanVienId)
      .input('SoLuong', sql.Int, Number(soLuong) || 0)
      .query('UPDATE PhanCongMay SET NhanVienID=@NhanVienID, SoLuong=@SoLuong WHERE ID=@id');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi sửa việc đã giao: ' + err.message });
  }
});

// v5.30 (muc 4): xoa 1 dong giao viec noi bo da ghi nhan (nut "Xóa" canh "Sửa" o cong doan May).
// v6.18: bo chan cung isAdmin, doi sang quyen XOA cua chuc nang 'tiendo' (xem ghi chu o PUT ben tren).
router.delete('/orders/:maDH/phancongmay/:id', requireAuth, requirePermission('QLSX', 'delete'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM PhanCongMay WHERE ID=@id');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi xóa việc đã giao: ' + err.message });
  }
});

/* ==================================================================================================
   v6.18 — LƯU NGAY "GIAO VIỆC NỘI BỘ" Ở CÔNG ĐOẠN MAY (không phải bấm "Gửi")
   Nhu cầu: giao việc cho công nhân rải rác trong ngày, giao được ai thì lưu người đó; "Gửi" để dành cho
   lúc CHỐT công đoạn (Gửi mới đẩy con trỏ công đoạn sang bước sau).
   Ràng buộc kỹ thuật: PhanCongMay.TienDoID là NOT NULL ⇒ phải có 1 bản ghi tiến độ May để gắn vào.
   Cách làm: DÙNG LẠI bản ghi tiến độ May của ĐÚNG NGÀY đó nếu đã có (không sinh thêm bản ghi mỗi lần
   bấm Lưu), chưa có thì tạo 1 bản ghi mới — và TUYỆT ĐỐI KHÔNG đụng tới CongDoanHienTaiID / % hoàn thành
   (đó là việc của "Gửi"). Nhờ vậy bấm Lưu nhiều lần trong ngày vẫn chỉ 1 lần ghi nhận May.
   ================================================================================================== */
router.post('/orders/:maDH/giaoviecmay', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const pool = await getPool();
    const user = req.session.user;
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    const items = (Array.isArray(req.body.items) ? req.body.items : [])
      .filter(g => g.nhanVienId && g.dongiaCongDoanMayId && g.soLuong !== '' && g.soLuong != null);
    if (!items.length) return res.status(400).json({ success: false, message: 'Chưa có dòng giao việc nào (cần chọn nhân viên và nhập số lượng).' });

    const stage = (await pool.request().query(`SELECT TOP 1 StageID FROM CongDoanSanXuat WHERE MaCongDoan = '${MA_CONG_DOAN_MAY}'`)).recordset[0];
    if (!stage) return res.status(400).json({ success: false, message: 'Chưa khai báo công đoạn May trong danh mục.' });
    const ngay = req.body.ngayGhiNhan || new Date();
    await chotLuong.chanNeuChot(pool, req.body.ngayGhiNhan || homNayVN(), 'giao việc may');   // v10.71

    // Tìm bản ghi tiến độ May CÙNG NGÀY để gắn thêm vào (tránh mỗi lần Lưu lại sinh 1 lần ghi nhận mới).
    let tienDoId = ((await pool.request().input('id', sql.Int, order.DonHangID).input('st', sql.Int, stage.StageID)
      .input('ng', sql.Date, ngay).query(`
        SELECT TOP 1 TienDoID FROM TienDoSanXuat
        WHERE DonHangID=@id AND StageID=@st AND NgayGhiNhan=@ng ORDER BY TienDoID DESC`)).recordset[0] || {}).TienDoID;
    if (!tienDoId) {
      tienDoId = (await pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('NgayGhiNhan', sql.Date, ngay)
        .input('StageID', sql.Int, stage.StageID)
        .input('NguoiCapNhatID', sql.Int, user.userId)
        .input('GhiChu', sql.NVarChar, req.body.ghiChu || 'Giao việc nội bộ (lưu riêng, chưa Gửi)')
        .query(`INSERT INTO TienDoSanXuat (DonHangID, NgayGhiNhan, StageID, NguoiCapNhatID, GhiChu)
                OUTPUT INSERTED.TienDoID
                VALUES (@DonHangID, @NgayGhiNhan, @StageID, @NguoiCapNhatID, @GhiChu)`)).recordset[0].TienDoID;
    }
    for (const g of items) {
      await pool.request()
        .input('TienDoID', sql.Int, tienDoId)
        .input('NhanVienID', sql.Int, g.nhanVienId)
        .input('CongDoanMayID', sql.Int, null)
        .input('DonGiaCongDoanMayID', sql.Int, g.dongiaCongDoanMayId)
        .input('MauSacID', sql.Int, g.mauSacId || null)
        .input('SoLuong', sql.Int, Number(g.soLuong) || 0)
        .query(`INSERT INTO PhanCongMay (TienDoID, NhanVienID, CongDoanMayID, DonGiaCongDoanMayID, MauSacID, SoLuong)
                VALUES (@TienDoID, @NhanVienID, @CongDoanMayID, @DonGiaCongDoanMayID, @MauSacID, @SoLuong)`);
    }
    res.json({ success: true, data: { tienDoId, soDong: items.length } });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi lưu giao việc nội bộ: ' + err.message });
  }
});

// ============ LICH SU CAP VAI CHO DON HANG (chi xem - v4.0: bo tao phieu cap vai tu QLSX) ============
// v4.0: bo route POST tao phieu cap vai (+ GET /rolls-available) khoi QLSX - cap vai cho don hang gio
// chi thuc hien tu phan he Kho vai (routes/khovai.js), noi da co day du nghiep vu chon cay/QR/kiem ke.
// GIU LAI route GET nay vi con dung de hien thi lich su "Xuất vải" trong phieu in bao cao don hang (/print).
router.get('/orders/:maDH/vaicap', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const data = await getVaiCapHistory(pool, order.DonHangID);
  res.json({ success: true, data });
});

// ============ GHI NHAN TIEN DO (chuyen sang cong doan tiep theo) ============
// v4.0: form thay doi theo TUNG cong doan (xem module.qlsx.js -> openProgressForm), route nay nhan them:
//  - nhanVienTraiVaiId / nhanVienCatId: rieng cong doan "Cắt"
//  - chiTietMau[].phu: chi tiet mau phu theo mau chinh, rieng cong doan "Cắt" -> luu TienDoChiTietMauPhu
//  - giaoViecMay: giao viec may noi bo (khi NhaGiaCong cua don la "Nhà Làm") -> luu PhanCongMay
//  - chiTietMau[].donViDaChon: rieng cong doan "Kho nhập" - dung tinh DELTA quy doi ve don vi co ban
//    truoc khi cong don vao The kho hang hoa (xem khoi try/catch rieng o cuoi route).
router.post('/orders/:maDH/tiendo', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  try {
    const user = req.session.user;
    const {
      congDoan, ngayGhiNhan, ghiChu, metSoDoDai, khoVaiSoDo, maRap, sttSoCat,
      nhanVienTraiVaiId, nhanVienTraiVaiIds, nhanVienCatId, chiTietMau, chiTietCay, giaoViecMay,
      // v5.24 (sua tiep v5.23, xem ghi chu dau file + migration_v524.sql): nhaGiaCongId/donGiaGiaCongNgoai/
      // kenhSanXuat KHONG con duoc doc o route nay nua - viec chon nha gia cong + SL/don gia gio HOAN TOAN
      // qua nut instant-save rieng "Lưu nhà gia công" (POST /orders/:maDH/nhagiacongchitiet, khong doi tu
      // truoc, chi them soLuong). "Kenh san xuat" tu 1 chuoi don (KenhSanXuat) doi thanh 2 co doc lap -
      // BAT BUOC gui kem o cong doan 'GC' (form luon gui ca 2, xem module.qlsx.js submit handler).
      daGiaoNhaLam, daGiaoGiaCong,
      /* v10.68 (Nguyen 7/12/2026): ô tick THỨ BA ở công đoạn 'GC' — "Giao gia công đóng gói".
         Form 'GC' luôn gửi cả ba (xem module.qlsx.js submit handler). */
      daGiaoGiaCongDongGoi,
      // v5.20 (muc 1/2): ngayGiaoGC/ngayNhanGC tung dung rieng cho 2 cong doan GNGC/NNGC. v5.21 (muc 8):
      // nhaInId/ngayGiaoIn/ngayNhanIn KHONG con duoc doc o route nay nua - da chuyen sang 2 route doc lap
      // POST /orders/:maDH/giaonhaintheu, /nhannhaintheu (xem khoi GIAO/NHAN NHA GIA CONG & NHA IN o tren).
      // v5.22 (muc 1.1): ngayGiaoGC/ngayNhanGC CUNG khong con duoc doc o route nay nua cung ly do (GNGC/
      // NNGC da bi xoa khoi day - xem dau file) - bo luon khoi destructure, KHONG chi don gian bo nhanh
      // xu ly (tranh 2 bien "mo coi" khong dung toi).
      // v5.13 (muc 1.2.2.1): so do DANG cat (DonHangChiTietSoDo.ID) - CHI co y nghia o cong doan Cat,
      // frontend chi gui khi don hang co > 1 dong so do da khai bao (xem module.qlsx.js renderStageFields
      // 'CAT') - de trong/khong gui neu don chi co 0 hoac 1 so do (khong co gi de chon).
      soDoId,
      /* v7.57 (cong doan 'KN'): nguoi dung TICH "Đã hoàn thành" de ket thuc lenh DU CHUA NHAP DU so
         so cat (hoan thien khong du la binh thuong: hang loi, hut, huy...). Khong tich + chua du ->
         don O LAI cong doan Kho nhap de nhap tiep dot sau. Xem khoi tinh `knChuaDu` ben duoi. */
      ketThucKhoNhap,
      /* v11.74 (cong doan 'KN'): vi tri trong kho (day / ke) — ghi vao lenh + the kho cua ma hang qua utils/viTriKho.
         Rong = KHONG dung (xoa thi xoa o man The kho). Ten bien khac `viTriKho` (util) o dau file. */
      viTriKho: viTriKhoVao,
      // v5.16 (muc 2.2.1/2.2.2): khi don hang co >= 2 sơ đồ, frontend gui mang catGroups (1 phan tu/so do
      // co du lieu) THAY VI cac field phang sttSoCat/nhanVienTraiVaiIds/nhanVienCatId/soDoId/chiTietCay o
      // tren - xem nhanh rieng ben duoi (isMultiCatGroups).
      catGroups
    } = req.body;

    const pool = await getPool();
    const order = await getOrderByMaDH(pool, req.params.maDH);
    if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
    /* 🔴 v10.71: ghi tiến độ là ĐẦU VÀO của Lương khoán may / Là–đóng gói / Trải vải cắt / GC–In thêu
       (các bảng đó lọc theo NgayGhiNhan). Ghi thêm vào tháng đã chốt lương là tiền tháng đó đổi sau
       khi đã trả. Chặn ngay đây, TRƯỚC mọi INSERT của route này.
       `ngayGhiNhan` trống ⇒ hôm nay ⇒ tháng hiện tại, vẫn phải kiểm (tháng này có thể đã chốt). */
    await chotLuong.chanNeuChot(pool, ngayGhiNhan || homNayVN(), 'ghi tiến độ');

    // v5.9 (yeu cau "Mã công đoạn... mở rộng thành sửa lại toàn bộ các chỗ so sánh trực tiếp theo TÊN
    // công đoạn sang so sánh theo mã/StageID"): congDoan gui tu frontend gio la StageID (so - xem
    // #pCongDoanSelect trong module.qlsx.js), KHONG con la TEN cong doan nhu truoc. Tra cuu stage TRUOC
    // khi kiem tra quyen (chuyen tu vi tri cu ben duoi len day) de canUpdateStage() so sanh theo StageID
    // (on dinh - xem duoi) thay vi TEN, ma van hien duoc TEN cong doan than thien trong thong bao loi qua
    // stage.TenCongDoan (thay vi hien thang so StageID cho nguoi dung).
    const stageResult = await pool.request().input('t', sql.Int, congDoan).query('SELECT * FROM CongDoanSanXuat WHERE StageID=@t');
    if (!stageResult.recordset.length) return res.status(400).json({ success: false, message: 'Công đoạn không hợp lệ.' });
    const stage = stageResult.recordset[0];

    // v5.9: canUpdateStage() gio nhan StageID, so sanh voi user.congDoanIds (mang StageID - xem
    // loadUserContext.js va middleware/auth.js) thay vi TEN cong doan - doi ten cong doan trong Danh muc
    // tu sau khi nang cap nay se KHONG con lam user dang duoc phan cong dung cong doan do bi mat quyen.
    if (!canUpdateStage(user, stage.StageID)) {
      return res.status(403).json({ success: false, message: `Tài khoản của bạn không có quyền cập nhật công đoạn "${stage.TenCongDoan}".` });
    }

    // v5.18 (muc 1.2.2, yeu cau "điều kiện cập nhật bên cắt khi có phiếu xuất kho vải"): tu khi bo
    // buoc "Giao vải" (GV) khoi Ghi nhan tien do, KHONG con gi bat buoc phai co truoc khi ghi Cat -
    // them dieu kien CUNG (chan o backend, khong chi canh bao o frontend) rang don hang phai co IT
    // NHAT 1 dong Phieu xuat kho vai (PhieuXuatVaiChiTiet qua PhieuXuatVai.DonHangID) truoc khi duoc
    // phep ghi nhan tien do cong doan "Cắt" - xem getVaiCayDaXuatChoDon() (nguon cay vai cho form Cat).
    if (stage.MaCongDoan === 'CAT') {
      const daXuatResult = await pool.request().input('id', sql.Int, order.DonHangID).query(`
        SELECT TOP 1 1 AS X FROM PhieuXuatVaiChiTiet ct
        JOIN PhieuXuatVai px ON px.PhieuXuatID = ct.PhieuXuatID
        WHERE px.DonHangID = @id`);
      if (!daXuatResult.recordset.length) {
        return res.status(400).json({
          success: false,
          message: 'Chưa có Phiếu xuất kho vải nào cho đơn hàng này — vào Kho vải > Xuất kho vải để xuất vải cho đơn hàng trước khi ghi nhận tiến độ công đoạn "Cắt".'
        });
      }
    }

    /* 🔴 v10.08 — CHẶN GHI QUÁ SỔ CẮT CỦA BÀN ĐÓ (Nguyen 24/11). Đặt TRƯỚC mọi lệnh ghi của route
       này: chặn sau khi đã INSERT là phải gỡ ra, mà route này ghi nhiều bảng nối tiếp nhau.
       Công đoạn Cắt / trước Cắt, hoặc lần ghi không gửi số theo màu ⇒ kiemTranSauCat trả [] ngay. */
    {
      const vuotTran = await kiemTranSauCat(pool, order.DonHangID, stage, chiTietMau, {});
      if (vuotTran.length) return res.status(409).json({ success: false, message: cauVuotTranSauCat(stage, vuotTran), data: { vuotTran } });
    }

    // v5.9: cac dieu kien duoi day (Ky thuat/May/Cat ben duoi) doi tu so sanh stage.TenCongDoan
    // (TEN hien thi, tu do doi duoc qua Danh muc tu sau khi nang cap nay) sang stage.MaCongDoan (MA on
    // dinh, da duoc KHOA cho 8 cong doan he thong qua cot LaHeThong - xem migration_v59.sql +
    // backend/routes/danhmuc.js).
    // v8.74: bo bien `isKhoNhap` — gate "chua du thi giu lai" nay ap cho CA KN/QC/DG, quyet dinh
    // bang `cheDoCongDon` (CHE_DO_CONG_DON) chu khong so sanh ma cong doan bang tay o day nua.
    /* v7.56 / v8.74: cong doan nao thuoc che do GHI NHIEU DOT - CONG DON (KN, QC, DG) thi danh co
       cho dot nay. Chua chay migration -> coCheDoCongDon() tra null -> khong ghi cot nao, he thong
       chay y nhu truoc (chi tinh lan gan nhat).
       ⚠️ MOT noi duy nhat quyet dinh "cong doan nao cong don" la CHE_DO_CONG_DON; dung so sanh
       MaCongDoan bang tay o day, se trong ra khoi nhanh doc trong effectiveTienDoIds(). */
    const cheDoCongDon = await coCheDoCongDon(pool, stage.StageID);

    // v5.24 (sua tiep v5.23 - checkbox doc lap thay radio): ghi 2 co DaGiaoNhaLam/DaGiaoGiaCong - nguon
    // THAT SU cho tinhNextStage() (May) va frontend showGiaoViec (module.qlsx.js), thay cho cot don gia
    // tri KenhSanXuat (v5.21-v5.23, tu nay "mo coi"). Form 'GC' luon gui ca 2 (khong con field nao de
    // trong = "giu nguyen" nhu nhaGiaCongId truoc day - day la 2 checkbox, gia tri gui len luon phan anh
    // dung trang thai HIEN TAI cua o tick). Viec chon nha gia cong + SL/don gia gio HOAN TOAN qua nut
    // instant-save rieng "Lưu nhà gia công" (POST /orders/:maDH/nhagiacongchitiet, xem duoi) - KHONG con
    // ghi NhaGiaCongID/DonGiaGiaCongNgoai o day nua.
    /* 🔴 v10.86 — "Cắt ở nhà / Giao gia công" khai ở công đoạn **Kỹ thuật** (Nguyen 11/12/2026).
       Gọi Ở NGOÀI mọi nhánh công đoạn, MỘT lần: `req.body.catONha` chỉ có khi đúng form đó gửi lên,
       còn lại là `undefined` ⇒ `ghiCatONha` không đụng cột. Đặt trong nhánh 'KT' thì mai mốt có màn
       khác muốn khai lại phải chép thêm một lần gọi — đúng cái bẫy §0.2.
       🔴 Cờ này đổi LUỒNG CÔNG ĐOẠN (xem CONG_DOAN_LAM_TAI_XUONG), nên phải ghi TRƯỚC khi
       tinhNextStage() chạy ở cuối route — ghi sau là lệnh nhảy theo luồng cũ thêm một bước. */
    await ghiCatONha(pool, order.DonHangID, req.body.catONha);
    if (Number(req.body.catONha) === 0) order.CatONha = 0;   // `order` đọc từ đầu route, phải làm tươi
    else if (Number(req.body.catONha) === 1) order.CatONha = 1;

    if (stage.MaCongDoan === 'GC' && (daGiaoNhaLam !== undefined || daGiaoGiaCong !== undefined || daGiaoGiaCongDongGoi !== undefined)) {
      /* 🔴 v10.68: "Giao gia công đóng gói" là KÊNH THỨ BA ĐỘC LẬP (Nguyen 7/12: *"2 kênh kia không
         động chạm gì"*). Ghi ĐÚNG ô người dùng tích, KHÔNG suy diễn, KHÔNG ép cờ của kênh khác lên 1
         — ép là đơn chui vào tab "Đơn giá gia công"/công nợ gia công của kênh 2 mà không ai bảo.
         Việc 'NGC' vẫn hiện cho kênh 3 do tinhNextStage() lo (coGiaCongNgoai = GC OR ĐÓNG GÓI), không
         phải do bóp dữ liệu ở đây.
         Dò cột trước khi ghi (CLAUDE.md §0.1-3): chưa chạy migration_v926 thì KHOÁ chức năng và nói rõ
         phải chạy file nào, KHÔNG âm thầm bỏ qua ô người dùng vừa tích. */
      const coCotDongGoiGC = await coCotQLSX(pool, 'DonHangSanXuat', 'DaGiaoGiaCongDongGoi');
      if (!coCotDongGoiGC && daGiaoGiaCongDongGoi) {
        return res.status(503).json({ success: false, message: 'Máy chủ chưa có cột DaGiaoGiaCongDongGoi nên chưa lưu được ô "Giao gia công đóng gói". Chạy: sqlcmd -S . -d QLNoiBo -i database\\migration_v926.sql rồi pm2 restart qlnoibo.' });
      }
      const vDongGoi = coCotDongGoiGC && !!daGiaoGiaCongDongGoi ? 1 : 0;
      const vGiaCong = daGiaoGiaCong ? 1 : 0;   // v10.68: KHÔNG OR với vDongGoi — ba kênh độc lập
      await pool.request()
        .input('id', sql.Int, order.DonHangID)
        .input('nl', sql.Bit, daGiaoNhaLam ? 1 : 0)
        .input('gc', sql.Bit, vGiaCong)
        .input('dg', sql.Bit, vDongGoi)
        .query(`UPDATE DonHangSanXuat SET DaGiaoNhaLam=@nl, DaGiaoGiaCong=@gc${coCotDongGoiGC ? ', DaGiaoGiaCongDongGoi=@dg' : ''}, UpdatedAt=SYSDATETIME() WHERE DonHangID=@id`);
      // v8.32 (SUA LOI Nguyen bao 2026-09-22: "khi chi tich chon giao gia cong thi trang thai phai la
      // giao gia cong, day lai bao la may"). Bien `order` duoc doc o DAU route (getOrderByMaDH, phia
      // tren) - tuc TRUOC lenh UPDATE vua chay ngay tren day - nen 2 co DaGiaoNhaLam/DaGiaoGiaCong trong
      // `order` van la GIA TRI CU (lan dau mo cong doan 'GC' thi ca 2 = 0). tinhNextStage() o cuoi route
      // lai doc DUNG 2 co nay => voi don chi tich "Giao gia cong": chiGiaCongNgoai tinh ra false nen
      // KHONG bo qua 'MAY', dong thoi nhanh "if (ma === 'NGC' && !order.DaGiaoGiaCong)" lai BO NHAM
      // 'NGC' => con tro nhay thang sang "May" - dung nhu trieu chung.
      // Dong bo lai NGAY tren bien `order` trong bo nho theo dung gia tri vua ghi xuong CSDL (khong
      // truy van lai - 2 gia tri da biet chac chan, doc lai chi ton them 1 round-trip). Sau sua nay:
      // chi tich "Giao gia cong" -> bo qua 'MAY', dung o 'NGC' (Nhan gia cong) dung thiet ke v5.30.
      order.DaGiaoNhaLam = daGiaoNhaLam ? 1 : 0;
      order.DaGiaoGiaCong = vGiaCong;
      /* v10.68: cờ thứ ba cũng phải đồng bộ lại tại đây — ĐÚNG lý do của v8.32 ở trên. Quên dòng này
         thì ngay lần bấm "Gửi" ở 'GC' đơn vẫn dừng ở QC/Đóng gói như cũ, lần sau mới đúng. */
      order.DaGiaoGiaCongDongGoi = vDongGoi;
    }

    // v5.21 (muc 8): khai bao nha in/theu tai "Ky thuat" da bi XOA (khong con can biet NhaInID tu som -
    // GNIT/NNIT khong con la dieu kien trong tinhNextStage() nua) - viec chon nha in/theu + ghi ngay
    // giao/nhan gio HOAN TOAN thuoc ve 2 route doc lap POST /orders/:maDH/giaonhaintheu, /nhannhaintheu
    // (xem khoi GIAO/NHAN NHA GIA CONG & NHA IN o tren).

    // v5.22 (muc 1.1): GNGC/NNGC (Giao/Nhan nha gia cong) da bi XOA khoi day - KHONG con la 2 cong doan
    // trong Ghi nhan tien do (xem ghi chu tai tinhNextStage() dau file). NgayGiaoGC/NgayNhanGC tren
    // DonHangSanXuat tu nay khong con noi nao ghi nua (khong xoa cot, chi "mo coi").
    // v5.24: viec giao nha gia cong THUC TE gio HOAN TOAN qua nhanh 'GC' o TREN (POST/PUT
    // /orders/:maDH/nhagiacongchitiet, nut instant-save "Luu nha gia cong") - khong con qua route
    // /giaonhagiacong*/log, /nhannhagiacong*/log nao ca (da XOA han cung ledger GiaoNhaGiaCongChiTiet/
    // NhanNhaGiaCongChiTiet, xem khoi NHAN NHA GIA CONG o duoi).

    /* v6.91: BO `oldQtyByColor` — no chi phuc vu khoi cong DELTA vao NhapCai da go bo (xem ghi chu
       "CONG DOAN KHO NHẬP KHONG CON GHI VAO TON KHO" o cuoi route nay). Giu lai la mot lenh truy van
       thua chay moi lan ghi tien do Kho nhap. */

    // v5.7: chup lai (snapshot) TEN nha gia cong HIEN TAI cua don hang NGAY LUC ghi nhan tien do "May" -
    // yeu cau v5.7 "Lịch sử cập nhật tiến độ - May hiển thị tên nhà gia công". NhaGiaCongID/TenNhaGiaCong
    // tren DonHangSanXuat la 1 gia tri DUY NHAT (khong co lich su rieng theo tung lan "May").
    // v5.24: nhanh 'GC' o tren KHONG con ghi NhaGiaCongID nua (da doi sang DonHangChiTietNhaGiaCong nhieu
    // dong qua nut instant-save rieng - xem ghi chu dau file) nen NhaGiaCongID/TenNhaGiaCong tren
    // DonHangSanXuat tu nay la "mo coi" (khong con noi nao ghi) - snapshot nay CHI con y nghia cho don
    // hang CU da tung co gia tri nay tu truoc v5.24, don MOI se snapshot ra NULL. Khong xoa co che nay vi
    // van an toan (khong loi), chi khong con phan anh dung thuc te nhieu-nha-gia-cong nua - can 1 dot rieng
    // neu muon nang cap tiep (vd noi cac ten nha gia cong tu DonHangChiTietNhaGiaCong).
    // v5.9: doi tu stage.TenCongDoan === 'May' sang stage.MaCongDoan === MA_CONG_DOAN_MAY.
    const tenNhaGiaCongTaiThoiDiem = stage.MaCongDoan === MA_CONG_DOAN_MAY ? (order.TenNhaGiaCong || null) : null;

    // v5.16 (muc 2.2.1/2.2.2): don hang co >= 2 sơ đồ gui payload.catGroups (mang, 1 phan tu/so do co du
    // lieu) THAY VI cac field phang - xu ly rieng ca nhanh nay (tao NHIEU ban ghi TienDoSanXuat, xem
    // khoi if ben duoi), KHONG di qua duong tao 1 ban ghi DUY NHAT nhu truoc (van GIU NGUYEN 100% o
    // nhanh else cho moi truong hop khac - 0/1 so do, hoac cong doan khac Cat).
    const isMultiCatGroups = stage.MaCongDoan === 'CAT' && Array.isArray(catGroups) && catGroups.length > 0;
    let tienDoId;
    let chiTietMauFinal = chiTietMau;

    if (isMultiCatGroups) {
      // v9.42: xem heSoMacDinhCayCat() — phải khớp mặc định mà màn hình điền sẵn.
      const heSoDonHang = await heSoMacDinhCayCat(pool, order.DonHangID, order);
      const createdIds = [];
      for (const grp of catGroups) {
        const grpResult = await pool.request()
          .input('DonHangID', sql.Int, order.DonHangID)
          .input('NgayGhiNhan', sql.Date, ngayGhiNhan || new Date())
          .input('StageID', sql.Int, stage.StageID)
          .input('NguoiCapNhatID', sql.Int, user.userId)
          .input('GhiChu', sql.NVarChar, ghiChu || null)
          .input('SttSoCat', sql.Int, grp.sttSoCat || null)
          .input('NhanVienTraiVaiID', sql.Int, (Array.isArray(grp.nhanVienTraiVaiIds) && grp.nhanVienTraiVaiIds.length ? grp.nhanVienTraiVaiIds[0] : null))
          .input('NhanVienCatID', sql.Int, grp.nhanVienCatId || null)
          .input('SoDoID', sql.Int, grp.soDoId || null)
          .query(`INSERT INTO TienDoSanXuat (DonHangID, NgayGhiNhan, StageID, NguoiCapNhatID, GhiChu, SttSoCat, NhanVienTraiVaiID, NhanVienCatID, SoDoID)
                  OUTPUT INSERTED.TienDoID
                  VALUES (@DonHangID, @NgayGhiNhan, @StageID, @NguoiCapNhatID, @GhiChu, @SttSoCat, @NhanVienTraiVaiID, @NhanVienCatID, @SoDoID)`);
        const grpTienDoId = grpResult.recordset[0].TienDoID;
        createdIds.push(grpTienDoId);
        tienDoId = grpTienDoId;

        if (Array.isArray(grp.nhanVienTraiVaiIds)) {
          for (const nvId of grp.nhanVienTraiVaiIds) {
            if (!nvId) continue;
            await pool.request().input('TienDoID', sql.Int, grpTienDoId).input('NhanVienID', sql.Int, nvId)
              .query('INSERT INTO TienDoTraiVai (TienDoID, NhanVienID) VALUES (@TienDoID, @NhanVienID)');
          }
        }

        const mauTongHop = {};
        if (Array.isArray(grp.chiTietCay)) {
          for (const c of grp.chiTietCay) {
            if (!c.cayId) continue;
            const soLuongLop = Number(c.soLuongLop) || 0;
            const heSoDong = heSoCuaDong(c, heSoDonHang);   // v6.08
            const soLuongCai = soLuongLop * heSoDong + soCaiGiatCapCua(c);   // v6.01: + giật cấp (cái)
            const cayInfo = await pool.request().input('id', sql.Int, c.cayId)
              .query('SELECT dv.MauSacID FROM VaiCay vc JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID WHERE vc.CayID=@id');
            const mauSacId = cayInfo.recordset.length ? cayInfo.recordset[0].MauSacID : null;

            await ghiChiTietCayCat(pool, grpTienDoId, c, soLuongLop, heSoDong);   // v5.87 (kèm ảnh cây)

            if (mauSacId != null) mauTongHop[mauSacId] = (mauTongHop[mauSacId] || 0) + soLuongCai;
          }
        }
        for (const mauSacId of Object.keys(mauTongHop)) {
          await pool.request()
            .input('TienDoID', sql.Int, grpTienDoId)
            .input('MauSacID', sql.Int, mauSacId)
            .input('SoLuongLuyKe', sql.Int, Math.round(mauTongHop[mauSacId]))
            .query('INSERT INTO TienDoChiTietMau (TienDoID, MauSacID, SoLuongLuyKe) VALUES (@TienDoID, @MauSacID, @SoLuongLuyKe)');
        }
      }
      // v5.16: gan chung NhomTienDoID (= TienDoID cua nhom DAU TIEN trong lan nop nay) cho MOI ban ghi
      // vua tao - dung de getStageCayCount() cong don DUNG qua ca N ban ghi (xem ham do).
      if (createdIds.length > 1) {
        const batchTag = createdIds[0];
        for (const id of createdIds) {
          await pool.request().input('id', sql.Int, id).input('nhom', sql.Int, batchTag)
            .query('UPDATE TienDoSanXuat SET NhomTienDoID=@nhom WHERE TienDoID=@id');
        }
      }
      // Da xu ly TienDoChiTietMau rieng cho TUNG nhom o tren (moi nhom 1 tienDoId khac nhau) - dat null
      // de KHONG di qua nhanh "if (Array.isArray(chiTietMauFinal))" chung ben duoi (tranh ghi trung/ghi
      // nham vao 1 tienDoId "dai dien" khong dung ngu nghia).
      chiTietMauFinal = null;
    } else {
      const tdResult = await pool.request()
        .input('DonHangID', sql.Int, order.DonHangID)
        .input('NgayGhiNhan', sql.Date, ngayGhiNhan || new Date())
        .input('StageID', sql.Int, stage.StageID)
        .input('NguoiCapNhatID', sql.Int, user.userId)
        .input('GhiChu', sql.NVarChar, ghiChu || null)
        .input('MetSoDoDai', sql.Decimal(10, 2), metSoDoDai || null)
        .input('KhoVaiSoDo', sql.Decimal(10, 2), khoVaiSoDo || null)
        .input('MaRap', sql.NVarChar, maRap || null)
        .input('SttSoCat', sql.Int, sttSoCat || null)
        // v5.2: neu co danh sach nhieu nhan vien trai vai (nhanVienTraiVaiIds, checkbox toi da 2 nguoi o
        // Cat), giu lai NGUOI DAU TIEN o cot don le nay de tuong thich nguoc voi bao cao/du lieu cu; danh
        // sach DAY DU duoc luu them o bang TienDoTraiVai ben duoi (sau khi co tienDoId).
        .input('NhanVienTraiVaiID', sql.Int, (Array.isArray(nhanVienTraiVaiIds) && nhanVienTraiVaiIds.length ? nhanVienTraiVaiIds[0] : nhanVienTraiVaiId) || null)
        .input('NhanVienCatID', sql.Int, nhanVienCatId || null)
        .input('TenNhaGiaCongTaiThoiDiem', sql.NVarChar, tenNhaGiaCongTaiThoiDiem)
        // v5.13 (muc 1.2.2.1): chi co y nghia o cong doan Cat (frontend chi gui khi don co > 1 so do) -
        // NULL cho moi cong doan khac hoac don chua khai bao/chi co 1 so do.
        .input('SoDoID', sql.Int, stage.MaCongDoan === 'CAT' ? (soDoId || null) : null)
        /* v7.56 (KN) / v8.74 (QC, DG): danh dau lan ghi nay thuoc che do CONG DON. Chi dat = 1 cho
           dung cong doan nam trong CHE_DO_CONG_DON; moi cong doan khac khong ghi cot nao. Cac lan
           ghi CU (= NULL) van chi tinh lan gan nhat -> so cua lenh cu KHONG doi.
           Xem quy tac doc o effectiveTienDoIds(). */
        .input('CoCongDon', sql.Bit, cheDoCongDon ? 1 : null)
        .query(`INSERT INTO TienDoSanXuat (DonHangID, NgayGhiNhan, StageID, NguoiCapNhatID, GhiChu, MetSoDoDai, KhoVaiSoDo, MaRap, SttSoCat, NhanVienTraiVaiID, NhanVienCatID, TenNhaGiaCongTaiThoiDiem, SoDoID${cheDoCongDon ? ', ' + cheDoCongDon.cot : ''})
                OUTPUT INSERTED.TienDoID
                VALUES (@DonHangID, @NgayGhiNhan, @StageID, @NguoiCapNhatID, @GhiChu, @MetSoDoDai, @KhoVaiSoDo, @MaRap, @SttSoCat, @NhanVienTraiVaiID, @NhanVienCatID, @TenNhaGiaCongTaiThoiDiem, @SoDoID${cheDoCongDon ? ', @CoCongDon' : ''})`);
      tienDoId = tdResult.recordset[0].TienDoID;

      // v5.2: luu DAY DU danh sach nhan vien trai vai (cho phep toi da 2 nguoi, xem TienDoTraiVai trong
      // migration_v52_qlsx.sql) - khong chan cung backend neu frontend gui > 2 (frontend da tu gioi han),
      // chi luu dung nhung gi nhan duoc.
      if (Array.isArray(nhanVienTraiVaiIds)) {
        for (const nvId of nhanVienTraiVaiIds) {
          if (!nvId) continue;
          await pool.request().input('TienDoID', sql.Int, tienDoId).input('NhanVienID', sql.Int, nvId)
            .query('INSERT INTO TienDoTraiVai (TienDoID, NhanVienID) VALUES (@TienDoID, @NhanVienID)');
        }
      }

      // v5.0 Cong doan "Cắt": UI moi ghi theo TUNG CAY vai (STT cay A/B/C, SL lop, he so quy doi ->
      // SL cai = lop*he so), thay cho cach cu nhap truc tiep theo mau+"mau phu" tu do. Mau cua tung cay
      // lay qua VaiCay -> DanhMucVai.MauSacID, roi cong don ve dung dinh dang chiTietMau (theo mau chinh)
      // nhu truoc de KHONG pha vo pipeline "SL tong tu Cat" (Kho nhap) / bao cao nang suat da co san.
      // v5.9: doi tu stage.TenCongDoan === 'Cắt' sang stage.MaCongDoan === 'CAT' (xem migration_v59.sql).
      if (stage.MaCongDoan === 'CAT' && Array.isArray(chiTietCay) && chiTietCay.length) {
        const mauTongHop = {};
        // v5.13 (muc 1.2.2.2): He so KHONG con nhap tay tung dong/tung cay (da bo o ".cat-heso" o
        // module.qlsx.js) - lay THANG tu DonHangSanXuat.HeSoQuyDoi (khai bao 1 lan o Ra lenh san xuat,
        // xem POST/PUT /orders), dung CHUNG cho MOI cay trong lan Ghi tien do Cat nay. Khong con tin theo
        // gia tri client gui (neu co gui vi ly do tuong thich nguoc, bo qua - server la nguon su that).
        // v9.42: xem heSoMacDinhCayCat() — phải khớp mặc định mà màn hình điền sẵn.
        const heSoDonHang = await heSoMacDinhCayCat(pool, order.DonHangID, order);
        for (const c of chiTietCay) {
          if (!c.cayId) continue;
          const soLuongLop = Number(c.soLuongLop) || 0;
          const heSo = heSoCuaDong(c, heSoDonHang);   // v6.08: hệ số riêng từng cây (mặc định = của đơn)
          const soLuongCai = soLuongLop * heSo + soCaiGiatCapCua(c);   // v6.01: + giật cấp (cái)
          const cayInfo = await pool.request().input('id', sql.Int, c.cayId)
            .query('SELECT dv.MauSacID FROM VaiCay vc JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID WHERE vc.CayID=@id');
          const mauSacId = cayInfo.recordset.length ? cayInfo.recordset[0].MauSacID : null;

          await ghiChiTietCayCat(pool, tienDoId, c, soLuongLop, heSo);   // v5.87 (kèm ảnh cây)

          if (mauSacId != null) mauTongHop[mauSacId] = (mauTongHop[mauSacId] || 0) + soLuongCai;
        }
        chiTietMauFinal = Object.keys(mauTongHop).map(mauSacId => ({ mauSacId, soLuong: mauTongHop[mauSacId] }));
      }
    }

    if (Array.isArray(chiTietMauFinal)) {
      for (const m of chiTietMauFinal) {
        const ctResult = await pool.request()
          .input('TienDoID', sql.Int, tienDoId)
          .input('MauSacID', sql.Int, m.mauSacId)
          .input('SoLuongLuyKe', sql.Int, Number(m.soLuong) || 0)
          // v5.7: luu lai don vi da chon (Cai/Ri...) NGAY tren dong lich su - yeu cau v5.7 "Lịch sử cập
          // nhật tiến độ - Kho nhập hiển thị đơn vị tính". Truoc day m.donViDaChon (gui tu frontend cho
          // cong doan "Kho nhap") chi dung TAM để tính delta cho The kho hang hoa roi bi bo, khong luu.
          // Voi cac cong doan khac m.donViDaChon la undefined -> NULL, khong anh huong.
          .input('DonViDaChon', sql.NVarChar, m.donViDaChon || null)
          /* v8.59: DAI SIZE cua dong nay. NULL = lenh khong tach dai (hoac cong doan khong nhap
             theo dai) -> moi truy van cu giu nguyen ket qua. */
          .input('DaiSizeID', sql.Int, Number(m.daiSizeId) || null)
          .query(`INSERT INTO TienDoChiTietMau (TienDoID, MauSacID, SoLuongLuyKe, DonViDaChon, DaiSizeID)
                  OUTPUT INSERTED.ID
                  VALUES (@TienDoID, @MauSacID, @SoLuongLuyKe, @DonViDaChon, @DaiSizeID)`);
        const chiTietMauId = ctResult.recordset[0].ID;

        // Chi tiet mau phu (rieng cong doan "Cắt") - moi mau chinh co the co nhieu dong mau phu
        if (Array.isArray(m.phu)) {
          for (const p of m.phu) {
            await pool.request()
              .input('TienDoChiTietMauID', sql.Int, chiTietMauId)
              .input('TenMauPhu', sql.NVarChar, p.tenMauPhu || null)
              .input('SoLuong', sql.Int, Number(p.soLuong) || 0)
              .query('INSERT INTO TienDoChiTietMauPhu (TienDoChiTietMauID, TenMauPhu, SoLuong) VALUES (@TienDoChiTietMauID, @TenMauPhu, @SoLuong)');
          }
        }
      }
    }

    // Giao viec may noi bo (rieng cong doan "May" khi NhaGiaCong cua don la "Nhà Làm")
    // v5.6: bo yeu cau BAT BUOC chon mau (g.mauSacId) - yeu cau v5.6 "không cần chọn mầu", tham khao
    // SL theo mau lay tu "SL cắt theo màu" (mauQtyRowsHtml, da co san) thay vi bat nhap lai o day.
    // MauSacID nay tro thanh optional (xem migration_v56.sql: ALTER COLUMN PhanCongMay.MauSacID NULL).
    if (Array.isArray(giaoViecMay)) {
      for (const g of giaoViecMay) {
        if (!g.nhanVienId) continue;
        await pool.request()
          .input('TienDoID', sql.Int, tienDoId)
          .input('NhanVienID', sql.Int, g.nhanVienId)
          .input('CongDoanMayID', sql.Int, g.congDoanMayId || null)
          .input('DonGiaCongDoanMayID', sql.Int, g.dongiaCongDoanMayId || null)   // v5.34c (muc 6): cong doan tu don gia MOI
          .input('MauSacID', sql.Int, g.mauSacId || null)
          .input('SoLuong', sql.Int, Number(g.soLuong) || 0)
          .query('INSERT INTO PhanCongMay (TienDoID, NhanVienID, CongDoanMayID, DonGiaCongDoanMayID, MauSacID, SoLuong) VALUES (@TienDoID, @NhanVienID, @CongDoanMayID, @DonGiaCongDoanMayID, @MauSacID, @SoLuong)');
      }
    }
    // v5.38: giao viec LA (là) / DG (đóng gói) theo MÀU - bang RIENG PhanCongLaDongGoi (KHONG dung PhanCongMay
    // de khong lan vao luong khoan may). Stage suy tu TienDoSanXuat.StageID cua tienDoId nay.
    const giaoViecLaDG = req.body.giaoViecLaDG;
    if (Array.isArray(giaoViecLaDG)) {
      for (const g of giaoViecLaDG) {
        if (!g.nhanVienId) continue;
        await pool.request()
          .input('TienDoID', sql.Int, tienDoId)
          .input('NhanVienID', sql.Int, g.nhanVienId)
          .input('MauSacID', sql.Int, g.mauSacId || null)
          .input('SoLuong', sql.Int, Number(g.soLuong) || 0)
          .query('INSERT INTO PhanCongLaDongGoi (TienDoID, NhanVienID, MauSacID, SoLuong) VALUES (@TienDoID, @NhanVienID, @MauSacID, @SoLuong)');
      }
    }

    const allStages = await pool.request().query('SELECT * FROM CongDoanSanXuat ORDER BY ThuTu');
    const stages = allStages.recordset;
    const curIndex = stages.findIndex(s => s.StageID === stage.StageID);
    // v5.0: bo qua cong doan "May" neu don hang giao gia cong ngoai (khac "Nha Lam") - xem tinhNextStage().
    const nextIndex = curIndex === -1 ? -1 : tinhNextStage(stages, curIndex, order);
    const isLast = curIndex === -1 || nextIndex === -1;

    /* ================================================================================================
       v7.57 — KHO NHẬP: CHƯA ĐỦ SỐ SỔ CẮT THÌ GIỮ LẠI Ở CÔNG ĐOẠN KHO NHẬP.
       Truoc day ghi KN mot lan la don chuyen sang "Hoan thanh" ngay, du moi nhap duoc mot phan — nen
       khong con cho nao de nhap tiep dot sau (don da roi khoi danh sach cong doan Kho nhap).
       Nay:
         · nhap CHUA DU so cat  -> GIU o Kho nhap (khong chuyen, khong "Hoan thanh")
         · nhap DU so cat       -> chuyen tiep nhu cu
         · nguoi dung tich "Đã hoàn thành" (`ketThucKhoNhap`) -> chuyen tiep DU CHUA DU
           (thuc te: hoan thien khong du theo so cat la binh thuong — hang loi, hut, huy...)
       ⚠️ So sanh sau khi DA GHI dot nay (khoi INSERT o tren da chay), va dung CHINH
       getStageActualQty + getTongSLCatForOrder — cung ham voi con so man hinh hien, khong tinh lai. */
    /* v8.74: gate nay MO CHO CA QC VA DONG GOI (Nguyen chot 2026-10-08), khong con rieng Kho nhap.
       Dung CHINH `cheDoCongDon` — cong doan nao ghi nhieu dot thi cong doan do phai co gate giu lai,
       neu khong thi ngay dot 1 da bi day sang cong doan sau va khong con cho nhap tiep (dung cai loi
       ma v7.57 phai sua cho KN).
       ⚠️ Moc so sanh la TONG SO CAT cho CA BA cong doan (Q1) — mot cong thuc duy nhat, de doi chieu. */
    const coGateGiuLai = !!cheDoCongDon;
    let knChuaDu = false, knDaNhap = 0, knSoCat = 0;
    if (coGateGiuLai) {
      /* ⚠️ Tinh CA KHI isLast: Kho nhap THUONG LA cong doan cuoi — do chinh la truong hop nguoi dung
         bao ("nhap xong ghi la chuyen sang hoan thanh"). Neu chi tinh khi !isLast thi khoi nay khong
         bao gio chay va sua nay vo tac dung. */
      knDaNhap = await getStageActualQty(pool, order.DonHangID, stage.StageID);
      knSoCat = await getTongSLCatForOrder(pool, order.DonHangID);
      /* So cat = 0 (chua ghi Cat) thi KHONG coi la "chua du" — khong co moc de so, giu hanh vi cu.
         Nguyen chot (Q4): QC/DG lam y het Kho nhap o diem nay. */
      knChuaDu = knSoCat > 0 && knDaNhap < knSoCat;
      /* ⚠️ KHONG dat `isLast = false` o day. Kho nhap thuong LA cong doan cuoi nen nextIndex = -1;
         ep isLast = false se lam dong duoi (`stages[nextIndex].StageID`) doc stages[-1] -> TypeError,
         moi lan ghi Kho nhap deu vang. Viec "giu lai" xu ly BANG `giuLaiOCongDoan` o khoi con tro ben
         duoi — khong can dung den isLast. */
    }
    const nextStageId = isLast ? null : stages[nextIndex].StageID;
    const nextStageName = isLast ? null : stages[nextIndex].TenCongDoan;

    // v5.48: KHÔNG kéo lùi con trỏ tiến độ khi ghi nhận LẠI công đoạn ĐÃ QUA (vd cắt bổ sung khi đơn đã
    // sang May). Chỉ dời con trỏ nếu điểm-đến (sau công đoạn vừa ghi) VƯỢT con trỏ hiện tại.
    const lenStages = stages.length;
    const curPointerIdx = order.CongDoanHienTaiID
      ? stages.findIndex(s => s.StageID === order.CongDoanHienTaiID)
      : lenStages;                                 // NULL = đã hoàn thành = coi như sau công đoạn cuối
    const wouldBeIdx = isLast ? lenStages : nextIndex;
    /* v7.57 (KN) / v8.74 (QC, DG): chua du va nguoi dung KHONG tich "Đã hoàn thành" -> KHONG tien
       con tro. Lenh o lai dung cong doan do de nhap tiep dot sau. */
    const giuLaiOCongDoan = coGateGiuLai && knChuaDu && !ketThucKhoNhap;
    const advanced = !giuLaiOCongDoan && wouldBeIdx > curPointerIdx;

    let finalStageId, finalPercent, finalTrangThai;
    if (advanced) {
      finalStageId = nextStageId;                  // null nếu isLast (hoàn thành)
      finalPercent = isLast ? 100 : Math.round(((curIndex + 1) / lenStages) * 100);
      finalTrangThai = isLast ? 'Hoàn thành' : 'Đang sản xuất';
    } else if (giuLaiOCongDoan) {
      /* v7.57 / v8.74: DUNG lai o CHINH cong doan vua ghi. Con tro phai tro vao no — neu giu nguyen
         con tro cu (co the dang o cong doan TRUOC) thi lenh khong hien o danh sach cong doan do va
         van khong nhap tiep duoc, tuc khong sua duoc gi. */
      finalStageId = stage.StageID;
      finalPercent = Math.round(((curIndex + 1) / lenStages) * 100);
      finalTrangThai = 'Đang sản xuất';
    } else {
      // Ghi bổ sung công đoạn đã qua -> GIỮ NGUYÊN con trỏ + trạng thái hiện tại (không lùi).
      finalStageId = order.CongDoanHienTaiID || null;
      finalPercent = order.CongDoanHienTaiID ? Math.round(((curPointerIdx + 1) / lenStages) * 100) : 100;
      finalTrangThai = order.CongDoanHienTaiID ? 'Đang sản xuất' : 'Hoàn thành';
    }

    await pool.request()
      .input('id', sql.Int, order.DonHangID)
      .input('StageID', sql.Int, finalStageId)
      .input('Percent', sql.Int, finalPercent)
      .input('TrangThai', sql.NVarChar, finalTrangThai)
      .query(`UPDATE DonHangSanXuat SET CongDoanHienTaiID=@StageID, PhanTramHoanThanh=@Percent, TrangThai=@TrangThai, UpdatedAt=SYSDATETIME()
              WHERE DonHangID=@id`);

    /* v11.74: công đoạn Kho nhập ghi VỊ TRÍ TRONG KHO — vào lệnh + thẻ kho của mã hàng (utils/viTriKho, một luật với
       Thẻ kho). Rỗng = không đụng. Chạy SAU khi tiến độ + con trỏ đã lưu: lỗi / thiếu cột KHÔNG làm hỏng lần ghi
       tiến độ — chỉ báo trong `viTri` để màn hình nói ra. */
    let ketQuaViTri = null;
    if (stage.MaCongDoan === 'KN' && viTriKho && viTriKho.chuanViTriKho(viTriKhoVao)) {
      try { ketQuaViTri = await viTriKho.ghiViTriKhoNhap(pool, order.DonHangID, viTriKhoVao); }
      catch (e) { console.error('[tiendo KN -> vi tri kho] ', e); ketQuaViTri = { viTri: viTriKho.chuanViTriKho(viTriKhoVao), loi: e.message }; }
    }

    /* v7.57: gom ket qua Kho nhap de tra ve cho frontend noi RO chuyen gi da xay ra — giu lai o Kho
       nhap de nhap tiep, hay da ket thuc lenh. Khong noi ra thi nguoi dung bam Gui, thay man hinh
       khong doi va khong biet la thanh cong hay khong. */
    /* v8.74: dung chung cho KN / QC / DG. Giu NGUYEN TEN truong `ketQuaKhoNhap` va cac khoa ben trong
       — frontend v7.57 da doc theo ten nay; doi ten la ban JS cu (dang nam trong cache trinh duyet)
       im lang mat thong bao, nguoi dung bam Gui ma khong biet chuyen gi xay ra. Them `maCongDoan` de
       frontend noi dung ten cong doan trong thong bao. */
    const ketQuaKhoNhap = coGateGiuLai
      ? { maCongDoan: stage.MaCongDoan, tenCongDoan: stage.TenCongDoan,
          daNhap: knDaNhap, soCat: knSoCat, chuaDu: knChuaDu, giuLai: giuLaiOCongDoan, ketThuc: !!ketThucKhoNhap }
      : null;

    /* ================================================================================================
       v8.95 — LỆNH VỪA RỜI CÔNG ĐOẠN QC → TỰ CHỐT GIÁ THÀNH + NẠP GIÁ VỐN.
       Nguyen 2026-10-22: "Khi công đoạn QC cập nhật tiến độ xong sẽ tự ra giá thành lệnh sản xuất đó."
       Chốt với Nguyen: chỉ khi QC XONG (đủ số cắt hoặc tích "Đã hoàn thành" ⇒ `advanced`), KHÔNG
       phải sau mỗi đợt — đợt 1 QC 100/1.000 cái mà chia là giá gấp 10 lần vào thẳng giá vốn.
       Con trỏ đã được UPDATE ở trên nên tinhGiaThanh() đọc lại lệnh sẽ thấy "đã qua QC" (qcXong).
       Hàm không throw; kết quả trả về `giaThanhQC` để frontend hiện số ngay trong thông báo. */
    let giaThanhQC = null;
    if (advanced && stage.MaCongDoan === 'QC') {
      try {
        const orderMoi = await getOrderByMaDH(pool, order.MaDH);   // đọc lại: con trỏ đã đổi
        giaThanhQC = await chotGiaThanhVaNapGiaVon(pool, orderMoi || order, user.userId, { epChot: false });
      } catch (e) {
        console.error('[tiendo QC -> gia thanh] ', e);
        giaThanhQC = { daChot: false, lyDo: 'lỗi: ' + e.message };
      }
    }

    // Bao cho cac user phu trach cong doan KE TIEP biet de cap nhat tien do (CHI khi thuc su tien toi cong doan moi).
    // Boc try/catch rieng - loi gui thong bao khong duoc lam hong ket qua ghi nhan tien do chinh.
    if (advanced && nextStageId) {
      try {
        await notifyStageUsers(pool, { stageId: nextStageId, stageName: nextStageName, order, excludeUserId: user.userId });
      } catch (notifyErr) {
        console.error('Lỗi khi gửi thông báo cho công đoạn tiếp theo:', notifyErr);
      }
    }

    /* ================================================================================================
       ⚠️ v6.91 — CONG DOAN "KHO NHẬP" KHONG CON GHI VAO TON KHO NUA.

       Truoc day khoi code o day cong DELTA vao TheKhoChiTietMau.NhapCai. Da GO BO HAN.
       Ly do (nguoi dung chot): cong doan "Kho nhập" cua QLSX chi de KHEP LAI QUY TRINH SAN XUAT va
       chuyen lenh SX sang trang thai Hoan thanh. MOI hang vao ton kho tu nay deu phai qua PHIEU NHAP
       KHO HANG HOA (chung tu, co so phieu / ngay / nguoi lap / gia).
       Duong ghi tam nay ra doi khi chua co phan he ban hang + cong no, chi de theo doi.

       Giu ca hai duong la mo dung mot cua dem hai lan, va bat moi nguoi sua sau phai nho mot dieu kien
       loai tru cheo giua qlsx.js va baocao.js — kieu rang buoc song mai cung se co ngay bi bo quen.

       So lieu CU da cong vao NhapCai VAN GIU NGUYEN (khong xoa) - no nam trong "Ton dau ky" cua bao
       cao ton kho. Tu nay NhapCai chi con thay doi khi nguoi dung tu go o man The kho.
       ================================================================================================ */

    res.json({ success: true, data: { khoNhap: ketQuaKhoNhap, giaThanhQC, viTri: ketQuaViTri } });   // v8.95: + giaThanhQC; v11.74: + viTri
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: 'Lỗi khi ghi nhận tiến độ: ' + err.message });
  }
});

// ============ ADMIN EP CHUYEN CONG DOAN THU CONG ============
router.put('/orders/:maDH/forcestage', requireAuth, requirePermission('QLSX', 'edit'), requireChucNang('QLSX', 'tiendo'), async (req, res) => {
  const user = req.session.user;
  if (!user.isAdmin) return res.status(403).json({ success: false, message: 'Chỉ Admin được phép ép công đoạn.' });

  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });

  const stages = (await pool.request().query('SELECT * FROM CongDoanSanXuat ORDER BY ThuTu')).recordset;
  const { stageId } = req.body;
  const curIndex = stages.findIndex(s => s.StageID === Number(stageId));
  const percent = curIndex === -1 ? 0 : Math.round(((curIndex + 1) / stages.length) * 100);
  const trangThai = curIndex === stages.length - 1 ? 'Hoàn thành' : 'Đang sản xuất';

  await pool.request()
    .input('id', sql.Int, order.DonHangID)
    .input('StageID', sql.Int, stageId)
    .input('Percent', sql.Int, percent)
    .input('TrangThai', sql.NVarChar, trangThai)
    .query(`UPDATE DonHangSanXuat SET CongDoanHienTaiID=@StageID, PhanTramHoanThanh=@Percent, TrangThai=@TrangThai, UpdatedAt=SYSDATETIME()
            WHERE DonHangID=@id`);
  res.json({ success: true });
});

// ============ IN PHIEU BAO CAO DON HANG ============
// v3.0: bo sung SL yeu cau cat (TongSoLuong), SL cat thuc te + SL nhap kho thuc te
// (lay tu tien do cong doan 'Cắt' / 'Kho nhập'), va SL tung phu kien da xuat kem don hang nay.
router.get('/orders/:maDH/print', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'orders'), async (req, res) => {
  const pool = await getPool();
  const order = await getOrderByMaDH(pool, req.params.maDH);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng.' });
  const _soDoIn = await getSoDoList(pool, order.DonHangID);
  order.MaRap = [...new Set(_soDoIn.map(s => s.MaRap).filter(Boolean))].join(', ');   // v5.52: Mã rập từ sơ đồ
  /* v6.03: phiếu báo cáo có thêm SỐ LƯỢNG SƠ ĐỒ (đã khai / đã có sổ cắt) — đơn nhiều sơ đồ cắt nhiều đợt
     thì đây là thông tin đọc phiếu là biết ngay còn sơ đồ nào chưa cắt (cùng nguồn với cột ở GET /orders). */
  order.SoSoDo = _soDoIn.length;
  const _demCat = (await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT COUNT(DISTINCT td.SoDoID) AS DaCat, COUNT(*) AS SoSoCat FROM TienDoSanXuat td
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    WHERE td.DonHangID = @id AND c.MaCongDoan = 'CAT'
      AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID)`)).recordset[0];
  order.SoSoDoDaCat = Number(_demCat.DaCat) || 0;
  /* v6.04: đơn CŨ (trước v5.13) không có dòng nào trong bảng Sơ đồ mà vẫn có sổ cắt — dùng số sổ cắt làm
     số sơ đồ để phiếu không ghi "Chưa khai báo sơ đồ" trong khi thực tế đã cắt. */
  order.SoSoDoTuSoCat = Number(_demCat.SoSoCat) || 0;

  // v5.7: them td.TenNhaGiaCongTaiThoiDiem (yeu cau "Lịch sử... May hiển thị tên nhà gia công", chi co
  // gia tri cho dong "May" tu sau khi nang cap - xem migration_v57.sql + POST .../tiendo).
  const logs = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT td.NgayGhiNhan, td.ThoiGianNhap, c.TenCongDoan, u.HoTen AS NguoiCapNhat, td.GhiChu,
           td.MetSoDoDai, td.KhoVaiSoDo, td.MaRap, td.SttSoCat, td.TienDoID, td.TenNhaGiaCongTaiThoiDiem
    FROM TienDoSanXuat td
    LEFT JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    LEFT JOIN Users u ON u.UserID = td.NguoiCapNhatID
    WHERE td.DonHangID = @id
    ORDER BY td.NgayGhiNhan, td.ThoiGianNhap`);

  const tienDoIds = logs.recordset.map(l => l.TienDoID);
  let chiTietMau = [];
  if (tienDoIds.length) {
    const idList = tienDoIds.join(',');
    // v5.7: them tc.DonViDaChon (yeu cau "Lịch sử... Kho nhập hiển thị đơn vị tính", chi co gia tri cho
    // dong "Kho nhập" tu sau khi nang cap - xem migration_v57.sql + POST .../tiendo).
    const ctResult = await pool.request().query(`
      SELECT tc.TienDoID, ms.TenMau, tc.SoLuongLuyKe, tc.DonViDaChon FROM TienDoChiTietMau tc
      JOIN MauSac ms ON ms.MauSacID = tc.MauSacID
      WHERE tc.TienDoID IN (${idList})`);
    chiTietMau = ctResult.recordset;
  }
  const logsWithMau = logs.recordset.map(l => ({
    ...l,
    chiTietMau: chiTietMau.filter(c => c.TienDoID === l.TienDoID)
  }));

  // v5.24 (bo han khoi tiem log tong hop GNGC/NNGC them tu v5.22): GiaoNhaGiaCongChiTiet/
  // NhanNhaGiaCongChiTiet da mo coi (khong con noi nao ghi tu v5.24 - xem ghi chu dau file), nen khoi
  // tiem "dong tong hop" KIEU CU (nhieu lan giao/nhan rieng) se LUON tra ve rong - da XOA han. 'GC' gio
  // la 1 cong doan THAT trong CongDoanSanXuat (tu v5.23) nen moi lan Ghi tien do tai day DA TU SINH 1
  // dong TienDoSanXuat binh thuong (nam trong logs/logsWithMau o tren, khong can them logic rieng cho
  // BAN THAN su kien "da nop cong doan Giao gia cong").
  // v5.25 (phan hoi "chức năng riêng vẫn phải cập nhật vào trong theo dõi lệnh sản xuất" - tab "Nhận nhà
  // gia công" van la 1 chuc nang DOC LAP, khong phai 1 cong doan, nhung du lieu cua no can hien lai o day
  // giong nhu Giao/Nhan nha in theu o duoi): them 1 dong TONG HOP CHO MOI dong "Nha gia cong chi tiet" DA
  // gan cho don hang - khac ban v5.22 cu (query tu 2 bang ledger MO COI da xoa), lan nay doc THANG tu
  // DonHangChiTietNhaGiaCong CON SONG (dung CreatedAt lam moc thoi gian "luc gan nha gia cong nay" - bang
  // nay khong con khai niem "nhieu lan giao/nhan" nua, moi dong chi tiet la 1 lan gan CO DINH nen chi can
  // 1 dong log/nha gia cong, khong phai 2 dong giao+nhan rieng nhu kieu cu).
  const ngcChiTietLogs = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT ct.CreatedAt, ct.SoLuong, ct.DonGia, ncc.TenNha
    FROM DonHangChiTietNhaGiaCong ct
    JOIN NhaGiaCong ncc ON ncc.NhaGiaCongID = ct.NhaGiaCongID
    WHERE ct.DonHangID = @id`);
  ngcChiTietLogs.recordset.forEach(r => {
    logsWithMau.push({
      NgayGhiNhan: r.CreatedAt, ThoiGianNhap: r.CreatedAt, TenCongDoan: 'Giao gia công',
      NguoiCapNhat: '',
      GhiChu: `Nhà gia công: ${r.TenNha}${r.SoLuong != null ? ' — SL: ' + r.SoLuong : ''}${r.DonGia != null ? ' — Đơn giá: ' + r.DonGia : ''}`,
      chiTietMau: []
    });
  });

  // v5.21 (muc 8, "Cập nhật tiến độ có ghi nhận giao nhận nhà gia công, giao nhận nhà in"): Giao/Nhan
  // nha in theu KHONG con la 1 cong doan (xem ghi chu tai dau file) nen KHONG tu sinh dong TienDoSanXuat
  // nao - chen THEM 2 dong TONG HOP (khong co TienDoID/StageID that, chi la thong tin hien thi) tu chinh
  // NgayGiaoIn/NgayNhanIn cua don hang, roi sap xep lai theo ngay, de bao cao "Lich su cap nhat tien do"
  // van phan anh du 2 su kien nay nhu yeu cau.
  if (order.NgayGiaoIn) {
    logsWithMau.push({
      NgayGhiNhan: order.NgayGiaoIn, ThoiGianNhap: order.NgayGiaoIn, TenCongDoan: 'Giao nhà in thêu',
      NguoiCapNhat: '', GhiChu: order.TenNhaIn ? ('Nhà in/thêu: ' + order.TenNhaIn) : '', chiTietMau: []
    });
  }
  if (order.NgayNhanIn) {
    logsWithMau.push({
      NgayGhiNhan: order.NgayNhanIn, ThoiGianNhap: order.NgayNhanIn, TenCongDoan: 'Nhận nhà in thêu',
      NguoiCapNhat: '', GhiChu: order.TenNhaIn ? ('Nhà in/thêu: ' + order.TenNhaIn) : '', chiTietMau: []
    });
  }
  logsWithMau.sort((a, b) => new Date(a.ThoiGianNhap || a.NgayGhiNhan) - new Date(b.ThoiGianNhap || b.NgayGhiNhan));

  // v5.9: tra cuu theo MaCongDoan (ma on dinh, xem migration_v59.sql) thay vi TenCongDoan (ten hien thi,
  // tu do doi duoc qua Danh muc tu sau khi nang cap nay ma khong lam gian doan bao cao nang suat nay nua).
  const stageLookup = await pool.request().query("SELECT StageID, MaCongDoan FROM CongDoanSanXuat WHERE MaCongDoan IN (N'CAT', N'KN')");
  const catStage = stageLookup.recordset.find(s => s.MaCongDoan === 'CAT');
  const khoNhapStage = stageLookup.recordset.find(s => s.MaCongDoan === 'KN');
  const slYeuCauCat = order.TongSoLuong || 0;
  const slCatThucTe = await getStageActualQty(pool, order.DonHangID, catStage ? catStage.StageID : null);
  // v5.7: uu tien SL nhap kho DA QUY DOI thuc su (TheKhoChiTietMau.NhapCai - da duoc cong don dung 1
  // don vi "Cai" qua tung lan delta*LoaiRi, xem POST .../tiendo) thay cho tong SoLuongLuyKe THO (co the
  // dang lan lon don vi Cai/Ri neu nguoi dung tung chon "Ri" luc ghi Kho nhap) - yeu cau v5.7 "Báo cáo
  // năng suất Cắt/Nhập kho - SL nhập kho thực tế hiển thị số lượng đã quy đổi". Chi ap dung DUOC neu don
  // hang DA co The kho hang hoa (v5.4+ khong con tu dong tao) - neu chua co, fallback ve cach tinh CU
  // (tong tho) vi day la du lieu DUY NHAT dang co, con hon khong hien gi.
  const theKhoRow = (await pool.request().input('id', sql.Int, order.DonHangID)
    .query('SELECT MaHangID FROM TheKhoHangHoa WHERE DonHangID=@id')).recordset[0];
  let slNhapKhoThucTe;
  let slNhapKhoQuyDoi = false;
  if (theKhoRow) {
    /* v6.89: cong ca 2 nguon nhap (migration_v682) — NhapCai cua the kho VA so luong tu phieu nhap
       kho hang hoa. Chi doc NhapCai thi don nao nhap bang phieu se hien "SL nhap kho thuc te" = 0. */
    const sumRow = (await pool.request().input('mh', sql.Int, theKhoRow.MaHangID)
      .query(`SELECT ISNULL(SUM(t.TongNhapCai), 0) AS Tong FROM vw_TonTheoMau t WHERE t.MaHangID=@mh`)).recordset[0];
    slNhapKhoThucTe = Number(sumRow.Tong) || 0;
    slNhapKhoQuyDoi = true;
  } else {
    slNhapKhoThucTe = await getStageActualQty(pool, order.DonHangID, khoNhapStage ? khoNhapStage.StageID : null);
  }

  // v5.7: them cot SLTheoChiDinh (mirror dung join da co san va dang hoat dong o phukien.js
  // getPhieuDetail()/printPhieuXuatPK()) - yeu cau v5.7 "Phụ kiện xuất kèm đơn hàng - thêm cột SL chỉ
  // định". Can them dm.PhuKienID vao SELECT + GROUP BY de subquery tham chieu dung (SQL Server khong
  // suy luan phu thuoc ham nhu MySQL).
  const phuKienResult = await pool.request().input('id', sql.Int, order.DonHangID).query(`
    SELECT dm.MaPhuKien, dm.TenPhuKien, ISNULL(ct.DonVi, dm.DonViCoBan) AS DonVi, SUM(ct.SoLuong) AS TongSoLuong,
      (SELECT SUM(dpk.SoLuong) FROM DonHangChiTietPhuKien dpk WHERE dpk.DonHangID = @id AND dpk.PhuKienID = dm.PhuKienID) AS SLTheoChiDinh
    FROM PhieuPhuKienChiTiet ct
    JOIN PhieuPhuKien p ON p.PhieuID = ct.PhieuID
    JOIN DanhMucPhuKien dm ON dm.PhuKienID = ct.PhuKienID
    WHERE p.DonHangID = @id AND p.LoaiPhieu = N'Xuất'
    GROUP BY dm.MaPhuKien, dm.TenPhuKien, ISNULL(ct.DonVi, dm.DonViCoBan), dm.PhuKienID
    ORDER BY dm.MaPhuKien`);

  // v4.0: bo sung khoi "Xuat vai" trong phieu in - tai su dung dung logic GET /orders/:maDH/vaicap
  const vaiXuat = await getVaiCapHistory(pool, order.DonHangID);
  // v5.7: them cau truc vai (chinh/phoi) cua CHINH don hang - yeu cau v5.7 "Xuất vải kèm đơn hàng in
  // hiển thị Vải chính: loại vải, Vải phối: loại vải". Khac voi vaiXuat (lich su TUNG lan xuat cay vai
  // that su, giu nguyen khong doi) - day la ban KHAI BAO cau truc vai cua don (giong khoi da lam o
  // printLenhSanXuat()), hien nhu 1 dong tom tat THAM KHAO ben canh bang lich su xuat.
  const chiTietVai = await getChiTietVaiNested(pool, order.DonHangID);

  res.json({
    success: true,
    data: {
      order, logs: logsWithMau,
      baoCaoNangSuat: { slYeuCauCat, slCatThucTe, slNhapKhoThucTe, slNhapKhoQuyDoi },
      phuKienXuat: phuKienResult.recordset,
      vaiXuat, chiTietVai
    }
  });
});

// ============ DASHBOARD ============
router.get('/dashboard', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'dashboard'), async (req, res) => {
  const pool = await getPool();
  const ordersResult = await pool.request().query(`
    SELECT d.MaDH, d.TenSanPham,
           ISNULL(NULLIF(LTRIM(RTRIM(d.TenKhachHangTuDo)), ''), kh.TenKhachHang) AS TenKhachHang,   -- v6.43
           d.PhanTramHoanThanh, d.TrangThai, c.TenCongDoan, c.MaCongDoan,
           d.NgayGiaoDuKien, d.TongSoLuong, d.AnhSanPham,
           d.NhaGiaCongID, ncc1.TenNha AS TenNhaGiaCong, d.NgayGiaoGC, d.NgayNhanGC, d.SoNgayGC,
           d.NhaInID, ncc2.TenNha AS TenNhaIn, d.NgayGiaoIn, d.NgayNhanIn, d.SoNgayIn
    FROM DonHangSanXuat d
    LEFT JOIN KhachHang kh ON kh.KhachHangID = d.KhachHangID
    LEFT JOIN CongDoanSanXuat c ON c.StageID = d.CongDoanHienTaiID
    LEFT JOIN NhaGiaCong ncc1 ON ncc1.NhaGiaCongID = d.NhaGiaCongID
    LEFT JOIN NhaGiaCong ncc2 ON ncc2.NhaGiaCongID = d.NhaInID`);
  const orders = ordersResult.recordset;

  const total = orders.length;
  const completed = orders.filter(o => o.TrangThai === 'Hoàn thành').length;
  const inProgress = orders.filter(o => o.TrangThai === 'Đang sản xuất').length;
  const notStarted = orders.filter(o => o.TrangThai === 'Chưa bắt đầu').length;
  /* v6.50 — SỬA Ô "TRỄ HẠN" LUÔN BẰNG 0.
     Trước đây đếm theo o.TrangThai === 'Trễ hạn'. Nhưng KHÔNG CÓ CHỖ NÀO ghi trạng thái đó vào CSDL:
     utils/checkOverdue.js chỉ đọc ngày giao rồi GỬI EMAIL, không UPDATE TrangThai. Nên cột này đứng
     im ở 0 kể cả khi có 19 lệnh đã quá ngày giao.
     Nay tính SỐNG từ NgayGiaoDuKien, đúng cùng một luật với danh sách lệnh SX (v6.48) — một định
     nghĩa duy nhất, hai màn hình không thể vênh nhau nữa.
     Gắn luôn nhóm hạn vào từng đơn để popup "bấm vào ô Trễ hạn" lọc theo đúng nhóm này. */
  const homNay = new Date(); homNay.setHours(0, 0, 0, 0);
  const nhomHan = (o) => {
    if (o.TrangThai === 'Hoàn thành' || o.TrangThai === 'Đã hủy') return '';
    if (!o.NgayGiaoDuKien) return '';
    const d = new Date(o.NgayGiaoDuKien);
    if (isNaN(d)) return '';
    d.setHours(0, 0, 0, 0);
    const con = Math.round((d - homNay) / 86400000);
    return con < 0 ? 'qua' : (con <= 5 ? 'sap' : '');
  };
  orders.forEach(o => { o.NhomHan = nhomHan(o); });
  const overdue = orders.filter(o => o.NhomHan === 'qua').length;
  const soonDue = orders.filter(o => o.NhomHan === 'sap').length;
  // v4.0: danh sach rieng cac don CHUA hoan thanh, dung hien thi bang o Dashboard (xem module.qlsx.js).
  // v5.6: mo rong tu CHI "Dang san xuat" sang moi trang thai CHUA "Hoan thanh" (bao gom ca "Chua bat
  // dau" va "Tre han") - yeu cau v5.6 "hien thi het cac lenh san xuat chua hoan thanh, ke ca chua bat dau".
  const ordersInProgress = orders.filter(o => o.TrangThai !== 'Hoàn thành');

  const stagesResult = await pool.request().query('SELECT * FROM CongDoanSanXuat ORDER BY ThuTu');
  const stageCounts = {};
  stagesResult.recordset.forEach(s => { stageCounts[s.TenCongDoan] = 0; });
  orders.forEach(o => { if (o.TenCongDoan && stageCounts.hasOwnProperty(o.TenCongDoan)) stageCounts[o.TenCongDoan]++; });

  function buildVendorSummary(field) {
    const isGC = field === 'GiaCong';
    const map = {};
    orders.forEach(o => {
      const ten = isGC ? o.TenNhaGiaCong : o.TenNhaIn;
      if (!ten) return;
      if (!map[ten]) map[ten] = { ten, tongDon: 0, hoanThanh: 0, dangGiu: 0, tongNgay: 0, soDonTinhNgay: 0 };
      map[ten].tongDon++;
      const ngayNhan = isGC ? o.NgayNhanGC : o.NgayNhanIn;
      const ngayGiao = isGC ? o.NgayGiaoGC : o.NgayGiaoIn;
      const soNgay = isGC ? o.SoNgayGC : o.SoNgayIn;
      if (ngayNhan) map[ten].hoanThanh++; else if (ngayGiao) map[ten].dangGiu++;
      if (ngayNhan && soNgay != null && soNgay >= 0) { map[ten].tongNgay += soNgay; map[ten].soDonTinhNgay++; }
    });
    return Object.values(map).map(m => ({
      ten: m.ten, tongDon: m.tongDon, hoanThanh: m.hoanThanh, dangGiu: m.dangGiu,
      ngayTB: m.soDonTinhNgay ? Math.round((m.tongNgay / m.soDonTinhNgay) * 10) / 10 : null
    }));
  }

  res.json({
    success: true,
    data: {
      total, completed, inProgress, notStarted, overdue, soonDue,   // v6.50: + soonDue
      stageCounts, stages: stagesResult.recordset.map(s => s.TenCongDoan),
      orders, ordersInProgress,
      reportGiaCong: buildVendorSummary('GiaCong'),
      reportIn: buildVendorSummary('InTheu')
    }
  });
});

// ============ CANH BAO TRE HAN THU CONG ============
router.post('/canhbao/chay-ngay', requireAuth, requirePermission('QLSX', 'view'), requireChucNang('QLSX', 'dashboard'), async (req, res) => {
  try {
    const result = await checkOverdueOrders();
    res.json({ success: true, data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Lỗi khi kiểm tra trễ hạn.' });
  }
});

module.exports = router;
/* v6.26: phân hệ Báo cáo kinh doanh nạp GIÁ VỐN từ chính hàm tính giá thành ở đây — 1 nguồn sự thật,
   sửa công thức giá thành là báo cáo tự đúng theo. Gắn kèm vào router (router là function nên nhận
   thuộc tính bình thường), không đổi kiểu export nên server.js giữ nguyên. */
module.exports.tinhGiaThanh = tinhGiaThanh;
module.exports.getOrderByMaDH = getOrderByMaDH;
/* v9.09: nhapkho.js GET /danhmuc can luy ke cong doan Kho nhap (CAI) cua MOI lenh de biet lenh nao
   da lap phieu du. Dung lai dung ham nay thay vi viet lai CTE knTd/heCat o nhapkho.js — tap ban ghi
   "hieu luc" cua KN (CongDonKN) va he so tach Ri da sai 3 lan trong qua khu, chep lai la sai lan 4. */
module.exports.slKhoNhapTheoDon = slKhoNhapTheoDon;
/* v11.74 (Nguyen 30/12: "phiếu nhập thêm cột sl kho nhập ở từng mầu, lấy số liệu từ công đoạn kho nhập để đối chiếu"):
   nhapkho.js cần SL kho nhập theo TỪNG MÀU của một lệnh. CÙNG getStageActualQtyByColor + effectiveTienDoIds mà form
   Ghi tiến độ đang hiện (slKhoNhapTheoMau) — không chép CTE, không viết SUM riêng. Trả { MauSacID: CÁI }. */
module.exports.slKhoNhapTheoMauCuaLenh = async (pool, donHangId) => {
  const st = await getKhoNhapStageId(pool);
  return st ? getStageActualQtyByColor(pool, donHangId, st) : {};
};
/* v11.09: hàng đợi giá vốn (utils/hangDoiGiaVon.js) đã gọi `tinhGiaThanh` cho từng lệnh rồi — nó
   ghi luôn giá thành chia sổ cắt ở đó thì bảng giá tự tươi mà không tốn thêm truy vấn nào.
   MỘT hàm ghi, ba đường gọi (mở màn / chốt / hàng đợi) — không ai được viết câu UPDATE thứ hai. */
module.exports.luuGiaThanhCat = luuGiaThanhCat;
/* 🔴 v10.08: CLI `utils/ra_soat_vuot_so_cat.js` rà các lệnh ĐÃ ghi vượt sổ cắt từ TRƯỚC khi có gate.
   Nó PHẢI đo bằng ĐÚNG mấy hàm này — viết lại bằng SQL là chép tay công thức sổ cắt (lọc cây chính,
   hệ số từng bàn, quy tắc "đợt nào đang được tính"), đúng loại sai đã trả giá 3 lần. Gắn kèm router
   như tinhGiaThanh/slKhoNhapTheoDon ở trên; không đổi kiểu export nên server.js giữ nguyên. */
module.exports.__raSoat = {
  getCatStageId, getCatMauList, getDaiSizeList, effectiveTienDoIds, getStageQtyByColorDai, coCheDoCongDon,
  lenhCatONha   // v11.79: anhMauLenh.mauVaiCuaLenhChiTiet — lệnh không cắt ở nhà thì màn 🎨 Màu nói "không cần nối"
};
