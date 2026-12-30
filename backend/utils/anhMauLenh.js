/* ================================================================================================
   anhMauLenh.js — v10.44. ẢNH SẢN PHẨM THEO TỪNG MÀU CỦA MỘT LỆNH SX — MỘT công thức, ba chỗ dùng.

   Nguyen 1/12: ghi sản lượng theo lệnh thì tải ảnh từng màu (+ thêm màu); phiếu nhập kho gắn lệnh và
   form Thẻ kho tự nhảy tên/mã/ảnh theo màu. Hai nguồn ảnh của một lệnh:
     (1) DonHangAnhMau (migration_v918) — ảnh sản phẩm theo màu, ghi từ màn Ghi sản lượng. ƯU TIÊN.
     (2) DonHangChiTietVai.AnhMau (Kieu = 'Chính') — ảnh ở dòng VẢI của form Ra lệnh SX (v5.2). Dự phòng.
   Màu của lệnh = HỢP hai nguồn (màu có ở dòng vải nhưng chưa có ảnh vẫn liệt kê, LinkAnh null — để màn
   sản lượng hiện ra cho người dùng tải ảnh vào). Chưa chạy v918 thì chỉ còn nguồn (2), không lỗi.

   Mã hàng / tên hàng cho thẻ kho (Nguyen 1/12): MaSanPham = mã hàng thẻ kho; TenSanPhamTem (tên trên tem,
   đặt ở Đơn giá công đoạn may) = tên hàng; thiếu thì lùi về TenSanPham của lệnh.
   ================================================================================================ */
'use strict';
const { sql } = require('../db');
const anhLenhSX = require('./anhLenhSX');

let _coBang = false;   // chỉ nhớ khi ĐÃ có — chạy migration xong không phải restart
async function coBang(pool) {
  if (!_coBang) {
    const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.DonHangAnhMau', 'U') AS id`)).recordset[0];
    _coBang = !!(r && r.id != null);
    if (_coBang) anhLenhSX.datCoAnhMau(true);   // từ đây cột ảnh của các bảng danh sách lệnh lùi thêm được về ảnh màu
  }
  return _coBang;
}
/* ------------------------------------------------------------------------------------------------
   🔴 v10.55 — DÒ XEM `LinkAnh` ĐÃ CHO PHÉP NULL CHƯA (migration_v924).

   Nguyen 4/12 gặp thật trên máy chạy: *"Cannot insert the value NULL into column 'LinkAnh' …"*.
   Nguyên nhân: mã v10.52 đã copy lên nhưng CSDL chưa chạy v924, mà hai hàm ghi lại chèn NULL thẳng.

   Luật của dự án là CHƯA CHẠY MIGRATION thì KHOÁ chức năng và nói rõ phải chạy file nào — không để
   SQL Server ném một câu tiếng Anh cho người dùng cuối đọc. Dò ở đây một lần, hai hàm ghi và màn
   hình đều hỏi qua nó.
   Chỉ nhớ khi ĐÃ cho NULL (giống `coBang`): chạy migration xong không phải restart pm2.
   ---------------------------------------------------------------------------------------------- */
let _choNull = false;
async function coChoNullLinkAnh(pool) {
  if (_choNull) return true;
  try {
    const r = (await pool.request().query(
      `SELECT is_nullable FROM sys.columns
        WHERE object_id = OBJECT_ID('dbo.DonHangAnhMau') AND name = 'LinkAnh'`)).recordset[0];
    _choNull = !!(r && r.is_nullable);
  } catch (e) { _choNull = false; }
  return _choNull;
}
const LOI_V924 = 'Chưa chạy database\\migration_v924.sql trên máy chủ — chưa khai được màu khi chưa có ảnh. '
  + 'Chạy: sqlcmd -S . -E -d QLNoiBo -i database\\migration_v924.sql rồi thử lại.';

/* v10.44b: cột DonHangSanXuat.TenHoaDonSP (tên viết hóa đơn của sản phẩm — ô thứ ba, đồng bộ với Danh mục › Hàng hóa).
   Cùng migration_v918 nhưng dò RIÊNG: ai đó chạy nửa file vẫn chạy đúng phần còn lại. Chỉ nhớ khi ĐÃ có. */
let _coTenHDSP = false;
async function coCotTenHoaDonSP(pool) {
  if (!_coTenHDSP) {
    const r = (await pool.request().query(`SELECT COL_LENGTH('dbo.DonHangSanXuat', 'TenHoaDonSP') AS c`)).recordset[0];
    _coTenHDSP = !!(r && r.c != null);
  }
  return _coTenHDSP;
}

/* Màu + ảnh của một lệnh: [{ MauSacID, TenMau, LinkAnh, Nguon: 'lenh' | 'vai' | null, ThuTu, KhaiOLenh, CoDongVai }]
   — thứ tự (v10.52): MÀU ĐÃ KHAI Ở LỆNH (có dòng DonHangAnhMau) đứng trước theo ThuTu, rồi màu
   chỉ có ở dòng vải, sắp theo tên.

   🔴 v10.52 ĐỔI ĐIỀU KIỆN SẮP XẾP: trước đây là `CASE WHEN a.LinkAnh IS NOT NULL` — tức màu đã
   khai nhưng CHƯA CÓ ẢNH bị đẩy xuống cuối cùng với màu vải. Từ khi màu khai được trước ảnh
   (migration_v924), thứ tự phải theo VIỆC ĐÃ KHAI (`a.MauSacID IS NOT NULL`), không theo việc đã
   có ảnh — nếu không thì cứ tải thêm một ảnh là cả danh sách đảo chỗ, mà danh sách này chính là
   SỐ THỨ TỰ MÀU in lên tem (…/1, …/2 — xem §57.1).
   ⚠️ ORDER BY KHÔNG được có hằng số (0 = vị trí cột ⇒ Msg 108; CASE toàn hằng ⇒ Msg 408) — nhánh
   chưa có bảng chỉ sắp theo tên màu (rà chéo 1/12). */
/* 🔴 v10.75 (Nguyen 7/12/2026): *"Tên màu BẮT BUỘC đặt tay, không lấy từ vải. Đặt từ Thông tin sản
   phẩm trong Tem nhãn."*

   ⇒ MỘT NGUỒN DUY NHẤT: `DonHangAnhMau` (khai tay ở Tem nhãn › Thông tin sản phẩm).
   Nhánh suy màu từ `DonHangChiTietVai` (Kiểu "Chính") **đã bỏ hẳn** — trước đây nó hợp hai nguồn, nên
   gỡ một màu ở Thông tin sản phẩm xong nó vẫn tự hiện lại, và tên màu vải (tên của *cây vải*) lẫn vào
   danh sách màu *thành phẩm*. Hai thứ đó không phải một.

   Hệ quả PHẢI biết (CLAUDE.md §0.1-1 — đây là hàm dùng chung):
     · Tem nhãn · Thẻ kho · Ghi sản lượng · Phiếu nhập kho đều chỉ còn màu đã khai tay.
     · Lệnh CŨ chưa khai ⇒ danh sách TRỐNG. Có nút "Chép màu từ vải xuống" ở Thông tin sản phẩm để
       điền một lượt rồi sửa tay — cố ý bấm, không tự động.
   `AnhVai` / `CoDongVai` GIỮ LẠI: ảnh của cây vải vẫn dùng làm ảnh gợi ý khi màu chưa có ảnh riêng,
   và `CoDongVai` nay chỉ còn ý nghĩa "màu này trùng tên một dòng vải" — KHÔNG còn nghĩa "gỡ xong sẽ
   tự hiện lại" (xem boMauKhoiLenh). */
/* v11.77 (Nguyen 31/12: *"cần một mối nối màu vải ↔ màu thành phẩm khai ở Tem nhãn › Thông tin sản phẩm (một ô chọn cạnh mỗi màu)"*):
   cột DonHangAnhMau.MauVaiID (migration_v945). Kho nhập ghi theo MÀU VẢI ở sổ Cắt, phiếu nhập / tem dùng MÀU THÀNH PHẨM — hai bộ
   MauSacID, không đoán theo tên (§5). Chỉ cache khi ĐÃ có cột (chạy migration xong không phải restart). */
let _coMV = false;
async function coCotMauVai(pool) {
  if (_coMV) return true;
  try {
    const r = (await pool.request().query("SELECT COL_LENGTH('dbo.DonHangAnhMau', 'MauVaiID') AS c")).recordset[0];
    _coMV = !!(r && r.c != null);
  } catch (e) { _coMV = false; }
  return _coMV;
}
async function anhMauCuaLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return [];
  const co = await coBang(pool);
  const coMV = await coCotMauVai(pool);   // v11.77
  /* Chưa chạy migration_v918 (chưa có bảng DonHangAnhMau) ⇒ không có nguồn nào ⇒ rỗng.
     KHÔNG lặng lẽ rơi về màu vải — đó chính là thứ anh yêu cầu bỏ. Màn hình đã có sẵn dòng đỏ
     "chưa chạy migration_v918" (temnhan.js) nên người dùng biết vì sao trống. */
  if (!co) return [];
  const r = await pool.request().input('id', sql.Int, id).query(`
    SELECT ms.MauSacID, ms.TenMau,
           a.LinkAnh AS AnhLenh, a.ThuTu AS ThuTuLenh, a.ID AS IDAnhMau,
           ${coMV ? 'a.MauVaiID' : 'CAST(NULL AS INT) AS MauVaiID'},
           v.AnhVai, CASE WHEN v2.MauSacID IS NULL THEN 0 ELSE 1 END AS CoDongVai
    FROM (
      SELECT MauSacID FROM DonHangAnhMau WHERE DonHangID = @id
    ) m
    JOIN MauSac ms ON ms.MauSacID = m.MauSacID
    LEFT JOIN DonHangAnhMau a ON a.DonHangID = @id AND a.MauSacID = m.MauSacID
    OUTER APPLY (SELECT TOP 1 ct2.AnhMau AS AnhVai FROM DonHangChiTietVai ct2
                 WHERE ct2.DonHangID = @id AND ct2.MauSacID = m.MauSacID AND ct2.Kieu = N'Chính'
                   AND ct2.AnhMau IS NOT NULL AND LTRIM(RTRIM(ct2.AnhMau)) <> '' ORDER BY ct2.ID) v
    OUTER APPLY (SELECT TOP 1 ct3.MauSacID FROM DonHangChiTietVai ct3
                 WHERE ct3.DonHangID = @id AND ct3.MauSacID = m.MauSacID AND ct3.Kieu = N'Chính') v2
    ORDER BY a.ThuTu, ms.TenMau`);
  return r.recordset.map((x, i) => ({
    MauSacID: Number(x.MauSacID), TenMau: x.TenMau,
    LinkAnh: x.AnhLenh || x.AnhVai || null,
    Nguon: x.AnhLenh ? 'lenh' : (x.AnhVai ? 'vai' : null),
    ThuTu: x.ThuTuLenh != null ? Number(x.ThuTuLenh) : i,
    /* KhaiOLenh = có dòng trong DonHangAnhMau. Từ v10.75 MỌI dòng trả về đều khai tay ⇒ luôn true;
       giữ trường này để màn hình cũ không vỡ.
       CoDongVai = màu này TRÙNG TÊN một dòng vải của lệnh. Từ v10.75 nó KHÔNG còn nghĩa "gỡ xong sẽ
       tự hiện lại" (đã bỏ nhánh suy màu từ vải) — chỉ còn là thông tin tham khảo. */
    KhaiOLenh: x.IDAnhMau != null,
    CoDongVai: !!Number(x.CoDongVai),
    MauVaiID: x.MauVaiID == null ? null : Number(x.MauVaiID)   // v11.77: màu vải đã nối (NULL = chưa)
  }));
}

/* ------------------------------------------------------------------------------------------------
   v10.52 — THÊM / GỠ MỘT MÀU CỦA LỆNH (màn Tem nhãn › Thông tin sản phẩm).
   Khai màu ở đây thì màn Ghi sản lượng và Phiếu nhập kho hiện ra sẵn danh sách đó.
   ---------------------------------------------------------------------------------------------- */
async function themMauChoLenh(pool, donHangId, tenMau, userId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) throw new Error('Thiếu lệnh sản xuất.');
  if (!(await coBang(pool))) throw new Error('Chưa chạy database\\migration_v918.sql (bảng DonHangAnhMau).');
  const ten = String(tenMau || '').trim();
  if (!ten) throw new Error('Chưa nhập tên màu.');
  if (ten.length > 100) throw new Error('Tên màu quá dài (tối đa 100 ký tự).');
  /* 🔴 GÁC TRƯỚC KHI ĐỘNG VÀO DỮ LIỆU: chưa chạy v924 thì câu INSERT dưới sẽ ném lỗi tiếng Anh,
     mà lúc đó `timHoacTaoMau` ĐÃ tạo một màu mới trong danh mục ⇒ để lại màu rác. */
  if (!(await coChoNullLinkAnh(pool))) throw new Error(LOI_V924);
  const msId = await timHoacTaoMau(pool, ten);
  /* Đã có rồi thì KHÔNG báo lỗi — bấm hai lần là chuyện thường, chỉ cần kết quả đúng.
     Dò trước bằng một câu riêng thay vì đọc `rowsAffected` của một lô IF…INSERT: lô nhiều câu trả
     về mảng rowsAffected nhiều phần tử, đọc phần tử [0] là đoán mò. */
  const daCo = !!(await pool.request().input('d', sql.Int, id).input('m', sql.Int, msId)
    .query('SELECT TOP 1 1 AS x FROM DonHangAnhMau WHERE DonHangID = @d AND MauSacID = @m')).recordset[0];
  if (!daCo) {
    await pool.request().input('d', sql.Int, id).input('m', sql.Int, msId).input('u', sql.Int, userId || null)
      .query(`INSERT INTO DonHangAnhMau (DonHangID, MauSacID, LinkAnh, ThuTu, NguoiTaoID)
              SELECT @d, @m, NULL, ISNULL(MAX(ThuTu), -1) + 1, @u FROM DonHangAnhMau WHERE DonHangID = @d`);
  }
  return { mauSacId: msId, tenMau: ten, daCo };
}

/* 🔴 v10.75 — CHÉP MÀU TỪ VẢI CỦA LỆNH XUỐNG DANH SÁCH KHAI TAY (một lượt, do người dùng CỐ Ý bấm).
   Từ v10.75 màu không còn tự suy từ vải nữa, nên mọi lệnh CŨ mở ra là danh sách trống. Bắt gõ lại
   tay từng màu cho hàng trăm lệnh cũ là không làm nổi — nút này điền sẵn một lượt rồi sửa/gỡ tay.
   KHÔNG tự chạy, KHÔNG migration backfill: "bắt buộc đặt tay" nghĩa là người dùng quyết định.
   Dùng LẠI themMauChoLenh() cho từng màu — không viết INSERT thứ hai (CLAUDE.md §0.2), nên mọi phép
   gác (migration_v918 / v924, trùng màu, tên quá dài) chạy y hệt đường gõ tay. */
async function chepMauTuVai(pool, donHangId, userId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) throw new Error('Thiếu lệnh sản xuất.');
  if (!(await coBang(pool))) throw new Error('Chưa chạy database\\migration_v918.sql (bảng DonHangAnhMau).');
  if (!(await coChoNullLinkAnh(pool))) throw new Error(LOI_V924);
  const dsVai = (await pool.request().input('id', sql.Int, id).query(`
    SELECT DISTINCT ms.TenMau
    FROM DonHangChiTietVai ct JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
    WHERE ct.DonHangID = @id AND ct.Kieu = N'Chính' AND ct.MauSacID IS NOT NULL
    ORDER BY ms.TenMau`)).recordset.map(x => String(x.TenMau || '').trim()).filter(Boolean);
  let them = 0, daCo = 0;
  for (const ten of dsVai) {
    const kq = await themMauChoLenh(pool, id, ten, userId);
    if (kq.daCo) daCo++; else them++;
  }
  return { soVai: dsVai.length, them, daCo };
}

async function boMauKhoiLenh(pool, donHangId, mauSacId) {
  const id = parseInt(donHangId, 10), ms = parseInt(mauSacId, 10);
  if (!(id > 0) || !(ms > 0)) throw new Error('Thiếu lệnh hoặc màu.');
  if (!(await coBang(pool))) throw new Error('Chưa chạy database\\migration_v918.sql (bảng DonHangAnhMau).');
  const r = await pool.request().input('d', sql.Int, id).input('m', sql.Int, ms)
    .query('DELETE FROM DonHangAnhMau WHERE DonHangID = @d AND MauSacID = @m');
  const soXoa = (r.rowsAffected && r.rowsAffected[0]) || 0;
  /* 🔴 v10.75: từ bản này danh sách màu CHỈ lấy từ DonHangAnhMau, nên gỡ xong là MẤT HẲN — kể cả khi
     màu đó còn ở dòng vải. Câu báo cũ ("vẫn hiện trong danh sách") nay SAI, phải đổi, không thì người
     dùng tưởng chưa gỡ được rồi bấm mãi. Vẫn KHÔNG đụng vào dòng vải: đó là dữ liệu của form Ra lệnh
     SX, xoá nhầm là hỏng giá thành / tỷ lệ vải. */
  const conVai = (await pool.request().input('d', sql.Int, id).input('m', sql.Int, ms)
    .query(`SELECT TOP 1 1 AS x FROM DonHangChiTietVai WHERE DonHangID = @d AND MauSacID = @m AND Kieu = N'Chính'`)).recordset[0];
  return {
    soXoa,
    conODongVai: !!conVai,
    nhan: !soXoa ? 'Màu này vốn không khai ở lệnh.'
      : (conVai
        ? 'Đã gỡ màu khỏi lệnh. (Dòng vải cùng màu vẫn còn ở form Ra lệnh SX — không đụng tới, và nó KHÔNG làm màu hiện lại.)'
        : 'Đã gỡ màu khỏi lệnh.')
  };
}

/* ------------------------------------------------------------------------------------------------
   v11.77 — MÀU VẢI CỦA LỆNH + MỐI NỐI màu thành phẩm → màu vải.
   Màu vải = ∪ (màu ở sổ Cắt — chính các MauSacID mà Kho nhập ghi theo, qua qlsx.__raSoat.getCatMauList) và (màu của
   dòng vải Chính ở Ra lệnh SX — để nối được trước khi Cắt). Mối nối lưu ở DonHangAnhMau.MauVaiID; màu thành phẩm nào
   CHÍNH LÀ một màu vải (chép từ vải, cùng MauSacID) thì nối ngầm, không cần ghi. Người dùng cố ý chọn — không tự đoán theo tên.
   ---------------------------------------------------------------------------------------------- */
async function mauVaiCuaLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return [];
  const ra = new Map();
  try {
    const rs = (require('../routes/qlsx') || {}).__raSoat || {};
    if (typeof rs.getCatStageId === 'function' && typeof rs.getCatMauList === 'function') {
      const st = await rs.getCatStageId(pool);
      if (st) (await rs.getCatMauList(pool, id, st) || []).forEach(m => ra.set(Number(m.MauSacID), { MauSacID: Number(m.MauSacID), TenMau: m.TenMau || '', tuCat: true }));
    }
  } catch (e) { console.error('[anhMauLenh mauVaiCuaLenh] khong doc duoc mau o so Cat (chi con dong vai): ' + e.message); }
  (await pool.request().input('id', sql.Int, id).query(`
    SELECT DISTINCT ms.MauSacID, ms.TenMau
    FROM DonHangChiTietVai ct JOIN MauSac ms ON ms.MauSacID = ct.MauSacID
    WHERE ct.DonHangID = @id AND ct.Kieu = N'Chính' AND ct.MauSacID IS NOT NULL`)).recordset
    .forEach(x => { const k = Number(x.MauSacID); if (!ra.has(k)) ra.set(k, { MauSacID: k, TenMau: x.TenMau || '', tuCat: false }); });
  return [...ra.values()].sort((a, b) => String(a.TenMau).localeCompare(String(b.TenMau), 'vi'));
}
async function datMauVaiChoMau(pool, donHangId, mauSacId, mauVaiId) {
  const id = parseInt(donHangId, 10), ms = parseInt(mauSacId, 10);
  if (!(id > 0) || !(ms > 0)) throw new Error('Thiếu lệnh hoặc màu.');
  if (!(await coBang(pool))) throw new Error('Chưa chạy database\\migration_v918.sql (bảng DonHangAnhMau).');
  if (!(await coCotMauVai(pool))) throw new Error('Chưa chạy database\\migration_v945.sql (cột DonHangAnhMau.MauVaiID) — chưa nối được màu vải.');
  const v = mauVaiId == null || mauVaiId === '' ? null : parseInt(mauVaiId, 10);
  if (v != null && !(v > 0)) throw new Error('Màu vải không hợp lệ.');
  if (v != null && !(await mauVaiCuaLenh(pool, id)).some(x => x.MauSacID === v)) throw new Error('Màu vải này không thuộc lệnh (không có ở sổ Cắt lẫn dòng vải Chính).');
  const r = await pool.request().input('d', sql.Int, id).input('m', sql.Int, ms).input('v', sql.Int, v)
    .query('UPDATE DonHangAnhMau SET MauVaiID = @v, UpdatedAt = SYSDATETIME() WHERE DonHangID = @d AND MauSacID = @m');
  if (!((r.rowsAffected && r.rowsAffected[0]) || 0)) throw new Error('Màu này không có trong danh sách màu của lệnh.');
  return { mauSacId: ms, mauVaiId: v };
}
/* Bản đồ cho phiếu nhập kho: { coCot, mauVai: { MauSacID thành phẩm → MauSacID vải }, tenMauVai: { MauSacID vải → tên } }.
   Nối NGẦM khi màu thành phẩm chính là một màu vải của lệnh. */
async function noiMauVai(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  const ra = { coCot: await coCotMauVai(pool), mauVai: {}, tenMauVai: {} };
  if (!(id > 0) || !(await coBang(pool))) return ra;
  const vai = await mauVaiCuaLenh(pool, id);
  const vaiIds = new Set(vai.map(v => v.MauSacID));
  vai.forEach(v => { ra.tenMauVai[v.MauSacID] = v.TenMau; });
  const rows = (await pool.request().input('id', sql.Int, id)
    .query(`SELECT MauSacID, ${ra.coCot ? 'MauVaiID' : 'CAST(NULL AS INT) AS MauVaiID'} FROM DonHangAnhMau WHERE DonHangID = @id`)).recordset;
  rows.forEach(r => {
    const ms = Number(r.MauSacID);
    if (r.MauVaiID != null) ra.mauVai[ms] = Number(r.MauVaiID);
    else if (vaiIds.has(ms)) ra.mauVai[ms] = ms;   // chép từ vải ⇒ nối ngầm
  });
  return ra;
}

/* Ghi lại TOÀN BỘ danh sách màu + ảnh của một lệnh từ màn sản lượng:
   rows = [{ mauSacId | tenMau, linkAnh }] — `linkAnh` có thể RỖNG.

   🔴 v10.52 ĐỔI NGHĨA (Nguyen chốt 3/12): dòng CÓ MÀU mà CHƯA CÓ ẢNH nay vẫn được ghi (LinkAnh
   NULL, cần migration_v924), nên **nút "bỏ ảnh" chỉ bỏ ảnh — màu vẫn là màu của lệnh**. Trước đây
   hàm này bỏ qua dòng không ảnh rồi `DELETE … NOT IN`, tức bỏ ảnh là màu biến mất khỏi lệnh luôn.
   Muốn gỡ hẳn một màu thì màn hình phải BỎ CẢ DÒNG ra khỏi `rows` (nút ✕ bỏ màu).

   Màu đang có ở DonHangAnhMau mà không còn trong rows → xoá (chỉ bảng này, KHÔNG đụng dòng vải).
   tenMau chưa có trong danh mục → tạo màu (MaMau = chính tên, cắt 30 — y hệt nhapkho.timHoacTaoMau). */
async function luuAnhMauLenh(pool, donHangId, rows, userId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) throw new Error('Thiếu lệnh sản xuất.');
  if (!(await coBang(pool))) throw new Error('Chưa chạy database\\migration_v918.sql (bảng DonHangAnhMau) — chưa lưu ảnh theo màu được.');
  const ds = Array.isArray(rows) ? rows : [];
  const giu = new Set();
  let thuTu = 0, soAnh = 0;
  const canhBao = [];
  /* 🔴 v10.55 — CHƯA CHẠY v924 thì cột LinkAnh còn NOT NULL: ghi màu chưa có ảnh sẽ ném
     "Cannot insert the value NULL into column 'LinkAnh'" (Nguyen gặp thật 4/12).
     Khi đó LÙI VỀ HÀNH VI CŨ — chỉ ghi dòng CÓ ảnh — và báo một dòng, chứ KHÔNG làm hỏng cả việc
     lưu ảnh: người dùng vừa tải ảnh lên xong, mất nó mới là thiệt hại thật. */
  const choNull = await coChoNullLinkAnh(pool);
  if (!choNull) canhBao.push(LOI_V924 + ' (Tạm thời: màu không có ảnh chưa giữ lại được — bỏ ảnh vẫn là bỏ màu như bản cũ.)');
  for (const r of ds) {
    const link = String((r && r.linkAnh) || '').trim();
    if (link && !/^\/uploads\/[^\s/]+$/.test(link)) throw new Error('Đường dẫn ảnh không hợp lệ: ' + link.slice(0, 60));
    if (!link && !choNull) continue;            // chưa chạy v924 ⇒ không ghi được màu chưa có ảnh
    let msId = parseInt(r && r.mauSacId, 10) || 0;
    if (!msId) {
      const ten = String((r && r.tenMau) || '').trim();
      /* Dòng TRỐNG HẲN (chưa gõ tên, chưa chọn ảnh) = người dùng bấm "+ Thêm màu" rồi bỏ đó — bỏ
         qua im lặng. Có ảnh mà chưa có màu thì vẫn phải báo: ảnh đó không biết gắn vào đâu. */
      if (!ten) { if (!link) continue; throw new Error('Dòng ảnh chưa chọn màu.'); }
      msId = await timHoacTaoMau(pool, ten);
    }
    if (giu.has(msId)) throw new Error('Màu bị lặp — mỗi màu chỉ một dòng.');
    giu.add(msId);
    await pool.request().input('d', sql.Int, id).input('m', sql.Int, msId)
      .input('a', sql.NVarChar(500), link || null).input('t', sql.Int, thuTu++).input('u', sql.Int, userId || null)
      .query(`UPDATE DonHangAnhMau SET LinkAnh = @a, ThuTu = @t, UpdatedAt = SYSDATETIME() WHERE DonHangID = @d AND MauSacID = @m;
              IF @@ROWCOUNT = 0 INSERT INTO DonHangAnhMau (DonHangID, MauSacID, LinkAnh, ThuTu, NguoiTaoID) VALUES (@d, @m, @a, @t, @u);`);
    if (link) soAnh++;
  }
  const rq = pool.request().input('d', sql.Int, id);
  const ids = [...giu];
  ids.forEach((m, i) => rq.input('g' + i, sql.Int, m));
  const xoa = await rq.query(`DELETE FROM DonHangAnhMau WHERE DonHangID = @d${ids.length ? ' AND MauSacID NOT IN (' + ids.map((x, i) => '@g' + i).join(',') + ')' : ''}`);
  /* `soMau` = số MÀU đã ghi (v10.51 trở về trước là số màu CÓ ẢNH) — `soAnh` tách riêng. */
  return {
    soMau: giu.size, soAnh, soXoa: xoa.rowsAffected && xoa.rowsAffected[0] ? xoa.rowsAffected[0] : 0,
    choNull, canhBao
  };
}

async function timHoacTaoMau(pool, ten) {
  const co = (await pool.request().input('t', sql.NVarChar, ten).query('SELECT MauSacID FROM MauSac WHERE TenMau = @t')).recordset[0];
  if (co) return Number(co.MauSacID);
  let ma = ten.slice(0, 30), i = 1;
  while ((await pool.request().input('m', sql.NVarChar, ma).query('SELECT 1 AS x FROM MauSac WHERE MaMau = @m')).recordset[0]) { i++; ma = (ten.slice(0, 28) + i).slice(0, 30); }
  return Number((await pool.request().input('MaMau', sql.NVarChar, ma).input('TenMau', sql.NVarChar, ten)
    .query('INSERT INTO MauSac (MaMau, TenMau) OUTPUT INSERTED.MauSacID VALUES (@MaMau, @TenMau)')).recordset[0].MauSacID);
}

/* Gợi ý mã hàng / tên hàng / ảnh của lệnh cho phiếu nhập kho và form thẻ kho (một chỗ, hai màn).
   Thẻ kho đã có (MaHang = MaSanPham, hoặc TheKhoHangHoa.DonHangID = lệnh) thì trả luôn mã đó + ảnh màu
   đang có trong thẻ kho (ưu tiên hơn ảnh lệnh — không ghi đè ảnh người ta đã chỉnh). */
async function goiYTheKhoTuLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  const coHDSP = await coCotTenHoaDonSP(pool);
  const d = (await pool.request().input('id', sql.Int, id)
    .query(`SELECT DonHangID, MaDH, TenSanPham, TenSanPhamTem, MaSanPham, AnhSanPham${coHDSP ? ', TenHoaDonSP' : ''} FROM DonHangSanXuat WHERE DonHangID = @id`)).recordset[0];
  if (!d) return null;
  const maSP = String(d.MaSanPham || '').trim().toUpperCase();
  /* v7.46: TheKhoHangHoa.TenHoaDon đến từ migration_v690 — dùng LẠI bản dò có sẵn (utils/maHangCapNhat), không viết hàm thứ hai. */
  const coHDThe = await require('./maHangCapNhat').coCotTenHoaDon(pool).catch(() => false);
  const cotThe = `MaHangID, MaHang, TenHang, AnhDaiDien, LoaiRi, DonViCoBan, DonViQuyDoi${coHDThe ? ', TenHoaDon' : ', CAST(NULL AS NVARCHAR(255)) AS TenHoaDon'}`;
  /* v11.74: luật "thẻ kho của lệnh" (MaHang = MaSanPham, rồi DonHangID = lệnh) chuyển sang utils/viTriKho.timTheKhoCuaLenh —
     Ghi tiến độ (ghi vị trí kho) và Phiếu nhập kho cùng dùng, một chỗ (§0.2). Truyền maSP đã đọc ở trên để khỏi hỏi lại lệnh. */
  const the = await require('./viTriKho').timTheKhoCuaLenh(pool, id, cotThe, maSP);
  const mau = await anhMauCuaLenh(pool, id);
  let anhThe = {};
  if (the) {
    const r = await pool.request().input('h', sql.Int, the.MaHangID).query('SELECT MauSacID, LinkAnh FROM TheKhoChiTietMau WHERE MaHangID = @h');
    r.recordset.forEach(x => { if (x.LinkAnh) anhThe[Number(x.MauSacID)] = x.LinkAnh; });
  }
  const mauRa = mau.map(m => ({ MauSacID: m.MauSacID, TenMau: m.TenMau, LinkAnh: anhThe[m.MauSacID] || m.LinkAnh || null, NguonAnh: anhThe[m.MauSacID] ? 'thekho' : m.Nguon }));
  const anhDauTien = (mauRa.find(m => m.LinkAnh) || {}).LinkAnh || null;
  return {
    donHangId: id, maDH: d.MaDH,
    maHang: the ? the.MaHang : (maSP || null), maHangId: the ? Number(the.MaHangID) : null, daCoTheKho: !!the,
    tenHang: the ? the.TenHang : (String(d.TenSanPhamTem || '').trim() || d.TenSanPham),
    /* v10.44b: TÊN VIẾT HÓA ĐƠN (ô thứ ba, đồng bộ với Danh mục › Hàng hóa) — thẻ kho đã khai thì giữ của thẻ kho
       (luật v6.99: phiếu nhập không sửa mã đã có), chưa có thì lấy của lệnh; cả hai trống = hóa đơn lấy Tên hàng. */
    tenHoaDon: (the && the.TenHoaDon) || (coHDSP ? (d.TenHoaDonSP || null) : null),
    tenSanPhamTem: d.TenSanPhamTem || null, tenSanPham: d.TenSanPham, maSanPham: d.MaSanPham || null,
    tenHoaDonSP: coHDSP ? (d.TenHoaDonSP || null) : null,
    loaiRi: the ? the.LoaiRi : null, donViCoBan: the ? the.DonViCoBan : null, donViQuyDoi: the ? the.DonViQuyDoi : null,
    anhDaiDien: (the && the.AnhDaiDien) || anhDauTien || d.AnhSanPham || null,
    mau: mauRa
  };
}

module.exports = {
  coBang, coCotTenHoaDonSP, anhMauCuaLenh, luuAnhMauLenh, goiYTheKhoTuLenh, timHoacTaoMau,
  themMauChoLenh, boMauKhoiLenh,  // v10.52
  chepMauTuVai,                   // v10.75
  coChoNullLinkAnh, LOI_V924,     // v10.55 — gác migration_v924
  coCotMauVai, mauVaiCuaLenh, datMauVaiChoMau, noiMauVai   // v11.77 — mối nối màu thành phẩm ↔ màu vải
};
