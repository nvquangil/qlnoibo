/* ==================================================================================================
   LAN TOẢ MÃ RẬP + GHI VẾT KHI KỸ THUẬT SỬA SƠ ĐỒ CỦA LỆNH SX                            v10.94
   --------------------------------------------------------------------------------------------------
   Nguyen 16/12/2026: *"khi công đoạn kỹ thuật thao tác sửa sơ đồ đã lưu ví dụ sửa mã rập thì các bản
   ghi sau liên quan đến lệnh đó cũng thay đổi theo ví dụ như thông số kỹ thuật, mô tả bản in, btp…
   và lịch sử ghi từ mã rập nào sang mã rập nào hoặc sửa cái gì"*

   VẤN ĐỀ THẬT (rà soát 15/12/2026): năm bảng dưới đây GIỮ BẢN SAO mã rập trong cột `MaHang`, chép lúc
   người dùng bấm Lưu. Sửa mã rập ở bảng Sơ đồ xong, các bản sao đó KHÔNG đổi, nên cả bộ hồ sơ giao
   xuống chuyền vẫn in mã rập CŨ. Nặng hơn: frontend `maRapDeIn()` cho bản sao THẮNG bản sống, nên
   người dùng không có cách nào thấy giá trị mới trên bản in.

        TaiLieuKyThuatChung · TaiLieuThongSoDo · TaiLieuThongKeChiTiet · TaiLieuMoTaSanPham · BangKeBanThanhPham

   🔴 LUẬT LAN TOẢ v10.94 (Nguyen 16/12/2026: *"Chỉ cần khi bấm nút lưu là ghi hết các bảng có liên
   quan"*): bấm Lưu ⇒ ghi `MaHang` của MỌI dòng thuộc lệnh đó, KHÔNG so với giá trị đang lưu nữa.

   Vì sao bỏ luật v10.93: bản đầu chỉ đổi dòng rỗng hoặc đang mang đúng mã rập LIỀN TRƯỚC, để khỏi xoá
   mã ai đó cố ý gõ tay. Chạy thật thì nó cập nhật được ĐÚNG 0 dòng và báo "5 giữ mã riêng" mọi lần:
   bộ hồ sơ lập từ trước nên mang một mã CŨ HƠN NỮA (Nguyen đổi mã rập 3 lần trong 10 phút), mà CSDL
   không hề ghi lại đâu là "người gõ tay" đâu là "tự điền rồi cũ đi". Không phân biệt được thì luật
   thận trọng hoá ra bảo vệ tất cả và không đổi gì — đúng ngược ý người đặt. Nguyen chốt: ghi hết.

   CÒN GIỮ ĐÚNG MỘT CHỐT AN TOÀN: mã rập mới RỖNG thì KHÔNG ghi gì cả. Xoá sơ đồ cuối cùng mà quét
   trắng mã rập trên cả bộ hồ sơ đã in là mất dữ liệu không lấy lại được, và không ai yêu cầu thế.

   ⚠️ CỐ Ý KHÔNG ĐỤNG `TheKhoHangHoa.MaHang`. Mã hàng thẻ kho đã sinh mã vạch, đã in tem, đã đi vào
   phiếu nhập/xuất/bán. Đổi nó là đổi danh tính một mặt hàng đang lưu thông — không hoàn lại được
   (xem ghi chú ở utils/temNhan.js: "đổi mã vạch của hàng đã bán ra là không gặp lại được").
   Lệnh nào cần đổi mã hàng kho thì làm tay ở Thẻ kho, có chủ đích.
   ================================================================================================== */

/* Năm bảng giữ bản sao. Khai MỘT chỗ để thêm bảng mới sau này không phải đi sửa ba nơi. */
const BANG_BAN_SAO = [
  { bang: 'TaiLieuKyThuatChung',  nhan: 'Tài liệu kỹ thuật chung' },
  { bang: 'TaiLieuThongSoDo',     nhan: 'Thông số kỹ thuật' },
  { bang: 'TaiLieuThongKeChiTiet', nhan: 'Thống kê chi tiết' },
  { bang: 'TaiLieuMoTaSanPham',   nhan: 'Mô tả SP / đóng gói / in thêu' },
  { bang: 'BangKeBanThanhPham',   nhan: 'Bảng kê bán thành phẩm' },
];

const chuan = (v) => String(v == null ? '' : v).trim();

/* Bảng có thật trong CSDL này không (bản cài cũ có thể thiếu) — thiếu thì bỏ qua, KHÔNG làm gãy route. */
async function coBang(pool, ten) {
  try {
    return (await pool.request().query(`SELECT OBJECT_ID('${ten}','U') AS c`)).recordset[0].c != null;
  } catch (e) { return false; }
}

async function coBangNhatKy(pool) { return coBang(pool, 'DonHangSoDoNhatKy'); }

/* ==================================================================================================
   Lan toả mã rập của MỘT lệnh sang năm bảng bản sao.
   `cu` / `moi` là chuỗi mã rập CỦA CẢ LỆNH (gộp nhiều sơ đồ, do utils/maRapCuaDon.js dựng).
   Trả { capNhat, giuNguyen, chiTiet: [{bang, nhan, capNhat, giuNguyen}] }.
   KHÔNG ném lỗi: lan toả hỏng thì việc sửa sơ đồ vẫn phải xong (CLAUDE.md §0.1-4).
   ================================================================================================== */
async function lanToa(pool, sql, donHangId, cu, moi) {
  /* `cu` không còn dùng để SO KHỚP (v10.94) — vẫn nhận vào vì ba nơi gọi đều có sẵn và còn dùng nó
     để ghi vết "từ mã nào sang mã nào". Đừng bỏ tham số: bỏ là phải đi sửa cả ba nơi gọi. */
  const out = { capNhat: 0, giuNguyen: 0, ghiDe: 0, boQua: '', chiTiet: [] };
  if (!donHangId) return out;
  const vMoi = chuan(moi);
  /* CHỐT AN TOÀN DUY NHẤT CÒN LẠI: không có mã rập mới thì không ghi gì. */
  if (vMoi === '') { out.boQua = 'ma rap moi rong'; return out; }
  for (const b of BANG_BAN_SAO) {
    if (!(await coBang(pool, b.bang))) continue;
    try {
      /* Đếm TRƯỚC khi ghi: bao nhiêu dòng đang mang một mã KHÁC và sắp bị ghi đè. Chỉ để BÁO RA,
         không để chặn — việc ghi đè là điều Nguyen đã chốt. Đếm sau câu UPDATE thì luôn ra 0. */
      const d = (await pool.request()
        .input('id', sql.Int, donHangId)
        .input('moi', sql.NVarChar(255), vMoi)
        .query(`SELECT COUNT(*) AS n FROM ${b.bang}
                 WHERE DonHangID = @id AND MaHang IS NOT NULL
                   AND LTRIM(RTRIM(MaHang)) <> '' AND LTRIM(RTRIM(MaHang)) <> @moi`)).recordset[0];
      /* Dòng mẫu (LaMau) không có DonHangID nên WHERE này đã loại sẵn — không đụng vào bảng mẫu. */
      const r = await pool.request()
        .input('id', sql.Int, donHangId)
        .input('moi', sql.NVarChar(255), vMoi)
        .query(`UPDATE ${b.bang} SET MaHang = @moi WHERE DonHangID = @id`);
      const n = Number(r.rowsAffected[0]) || 0, gd = Number(d.n) || 0;
      out.capNhat += n; out.ghiDe += gd;
      if (n) out.chiTiet.push({ bang: b.bang, nhan: b.nhan, capNhat: n, ghiDe: gd });
    } catch (e) {
      /* Bảng thiếu cột MaHang / DonHangID ở bản cài cũ — bỏ qua bảng đó, các bảng khác vẫn chạy. */
    }
  }
  return out;
}

/* ==================================================================================================
   Ghi MỘT dòng vết. Chưa chạy migration_v931 ⇒ im lặng bỏ qua (việc sửa sơ đồ vẫn xong).
   ================================================================================================== */
async function ghiVet(pool, sql, { donHangId, soDoId, hanhDong, truong, cu, moi, lanToa: lt, nguoiSuaId }) {
  try {
    if (!(await coBangNhatKy(pool))) return false;
    await pool.request()
      .input('DonHangID', sql.Int, donHangId)
      .input('SoDoID', sql.Int, soDoId || null)
      .input('HanhDong', sql.NVarChar(20), hanhDong)
      .input('TruongDuLieu', sql.NVarChar(50), truong || null)
      .input('GiaTriCu', sql.NVarChar(255), chuan(cu) || null)
      .input('GiaTriMoi', sql.NVarChar(255), chuan(moi) || null)
      .input('SoBanGhiLanToa', sql.Int, lt && lt.capNhat != null ? lt.capNhat : null)
      .input('SoBanGhiGiuNguyen', sql.Int, lt && lt.giuNguyen != null ? lt.giuNguyen : null)
      .input('NguoiSuaID', sql.Int, nguoiSuaId || null)
      .query(`INSERT INTO DonHangSoDoNhatKy
                (DonHangID, SoDoID, HanhDong, TruongDuLieu, GiaTriCu, GiaTriMoi, SoBanGhiLanToa, SoBanGhiGiuNguyen, NguoiSuaID)
              VALUES (@DonHangID, @SoDoID, @HanhDong, @TruongDuLieu, @GiaTriCu, @GiaTriMoi, @SoBanGhiLanToa, @SoBanGhiGiuNguyen, @NguoiSuaID)`);
    return true;
  } catch (e) { return false; }
}

/* Nhãn tiếng Việt của từng trường — dùng chung cho màn hình lịch sử, không để frontend tự chế bản thứ hai. */
const NHAN_TRUONG = {
  MaRap: 'Mã rập', MetSoDoDai: 'Mét sơ đồ dài', KhoVaiSoDo: 'Khổ vải sơ đồ', Kieu: 'Kiểu', GhiChu: 'Ghi chú',
};

/* ==================================================================================================
   So hai bản ghi sơ đồ (trước / sau khi sửa) ⇒ danh sách trường đã đổi. Hàm THUẦN để bộ kiểm chạy được.
   ================================================================================================== */
function soSanhSoDo(cu, moi) {
  const ra = [];
  for (const t of Object.keys(NHAN_TRUONG)) {
    const a = chuan(cu ? cu[t] : ''), b = chuan(moi ? moi[t] : '');
    if (a !== b) ra.push({ truong: t, nhan: NHAN_TRUONG[t], cu: a, moi: b });
  }
  return ra;
}

module.exports = { BANG_BAN_SAO, NHAN_TRUONG, lanToa, ghiVet, soSanhSoDo, coBangNhatKy, chuan };
