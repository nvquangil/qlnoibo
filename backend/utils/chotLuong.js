/* ================================================================================================
   v10.71 — CHỐT LƯƠNG TỪNG THÁNG CHO TỪNG BẢNG LƯƠNG (migration_v927)

   Nguyen 7/12/2026: *"Thêm chức năng chốt lương từng tháng với từng bảng lương để tháng sau có thay
   đổi cách tính thì không ảnh hưởng đến tháng đã thanh toán."*

   ------------------------------------------------------------------------------------------------
   VÌ SAO PHẢI CHỤP ẢNH, KHÔNG PHẢI CHỈ "KHOÁ TÍNH LẠI"

   "Lương công nhật" lưu kết quả xuống BangLuongChiTiet nên v9.32 khoá được bằng cách chặn tính lại.
   SÁU bảng còn lại KHÔNG lưu gì: mỗi lần mở tab là tính lại từ đầu bằng đơn giá HIỆN TẠI. Không có
   kết quả nào nằm sẵn để mà khoá. Sửa một đơn giá hôm nay ⇒ bảng tháng đã trả đổi số.
   ⇒ Lúc chốt phải CHỤP đúng payload màn hình đang hiện và lưu lại; tháng đã chốt thì ĐỌC ẢNH.
   Chỉ cách này mới sống sót khi MÃ NGUỒN đổi công thức — khoá dữ liệu không cứu được chuyện đó.

   ------------------------------------------------------------------------------------------------
   KHÔNG ĐẺ BẢNG MỚI (CLAUDE.md §0.2)

   `BangLuong` đã có `Loai` + UNIQUE (Nam, Thang, Loai) — tức đã thiết kế sẵn cho NHIỀU bảng lương
   trong một tháng, lâu nay chỉ dùng mỗi 'CongNhat'. Và đã có `TrangThai` ('Nháp' / 'Đã chốt') mà
   v9.32/v9.54 đang dùng. File này chỉ thêm ảnh chụp (DuLieuChot) + dấu vết (ChotLuc/ChotBoiID).

   ------------------------------------------------------------------------------------------------
   MỘT CÂU HỎI = MỘT HÀM (CLAUDE.md §7, bài học v10.66)

   Mọi nơi hỏi *"tháng này đã chốt chưa?"* đều gọi `thangDaChot()` / `chanNeuChot()` ở đây — KHÔNG ai
   tự viết `SELECT TrangThai FROM BangLuong` lần nữa. Thêm một bảng lương mới thì khai vào `LOAI`/`TEN`
   là mọi chỗ biết.

   Chưa chạy migration_v927 ⇒ `coCot()` false ⇒ chụp ảnh và khoá nguồn đều TẮT ÊM, phần mềm chạy y như
   trước (CLAUDE.md §0.1-3/0.1-4). Riêng chỗ người dùng CHỦ ĐỘNG bấm "Chốt" thì báo rõ tên file.
   ================================================================================================ */
const { sql } = require('../db');

const DA_CHOT = 'Đã chốt';
const NHAP = 'Nháp';

/* Khoá của từng bảng lương = giá trị cột BangLuong.Loai. 'CongNhat' giữ NGUYÊN chuỗi cũ — đổi là mất
   liên kết với mọi bảng đã chốt từ v9.32. */
const LOAI = {
  CongNhat: 'CongNhat',
  KhoanMay: 'KhoanMay',
  GCInThe: 'GCInThe',
  LaDongGoi: 'LaDongGoi',
  TraiVaiCat: 'TraiVaiCat',
  CTV: 'CTV',
  TongHop: 'TongHop'
};
const TEN = {
  CongNhat: 'Lương công nhật',
  KhoanMay: 'Lương khoán may',
  GCInThe: 'Lương GC / In thêu',
  LaDongGoi: 'Lương là / đóng gói',
  TraiVaiCat: 'Lương trải vải cắt',
  CTV: 'Lương CTV thiết kế',
  TongHop: 'Lương tổng hợp'
};
/* Bảng công nhật KHÔNG chụp ảnh ở đây — kết quả của nó nằm ở BangLuongChiTiet từ v9.32 và đã được
   chặn tính lại. Chụp thêm một bản thứ hai là hai nơi giữ một con số (đúng thứ §0.2 cấm). */
const LOAI_CHUP_ANH = [LOAI.KhoanMay, LOAI.GCInThe, LOAI.LaDongGoi, LOAI.TraiVaiCat, LOAI.CTV, LOAI.TongHop];

const laLoaiHopLe = (x) => Object.prototype.hasOwnProperty.call(TEN, String(x || ''));
const tenLoai = (x) => TEN[String(x || '')] || String(x || '');
const bayGio = () => new Date().toLocaleString('sv-SE').slice(0, 19).replace('T', ' ');

/* Dò cột MỖI LẦN, không nhớ kết quả: máy chạy migration giữa chừng phải nhận ra ngay (bài học chung
   của mọi cột mới trong dự án này). Lỗi truy vấn ⇒ false, không ném. */
async function coCot(pool) {
  try {
    return (await pool.request().query("SELECT COL_LENGTH('BangLuong', 'DuLieuChot') AS c")).recordset[0].c != null;
  } catch (e) { return false; }
}

/* Header của MỘT bảng lương trong MỘT tháng. Không có dòng ⇒ null (chưa từng tính/chốt). */
async function header(pool, nam, thang, loai) {
  const n = parseInt(nam, 10), t = parseInt(thang, 10);
  if (!n || !t || !laLoaiHopLe(loai)) return null;
  const co = await coCot(pool);
  const r = await pool.request().input('n', sql.Int, n).input('t', sql.Int, t).input('l', sql.NVarChar(30), String(loai)).query(`
    SELECT TOP 1 BangLuongID, Nam, Thang, Loai, TrangThai, GhiChu
           ${co ? ', ChotLuc, ChotBoiID' : ', CAST(NULL AS DATETIME2(0)) AS ChotLuc, CAST(NULL AS INT) AS ChotBoiID'}
    FROM BangLuong WHERE Nam=@n AND Thang=@t AND Loai=@l`);
  return r.recordset[0] || null;
}

const laChot = (h) => !!h && String(h.TrangThai || '').trim() === DA_CHOT;

/* Trạng thái của MỌI bảng lương trong một tháng — cho màn hình vẽ nhãn, và cho câu báo khi khoá nguồn.
   Trả { CongNhat: {...}, KhoanMay: {...} } chỉ gồm loại ĐÃ có dòng trong CSDL. */
async function dsTrangThai(pool, nam, thang) {
  const n = parseInt(nam, 10), t = parseInt(thang, 10);
  const kq = {};
  if (!n || !t) return kq;
  const co = await coCot(pool);
  const rows = (await pool.request().input('n', sql.Int, n).input('t', sql.Int, t).query(`
    SELECT BangLuongID, Loai, TrangThai
           ${co ? ', ChotLuc, ChotBoiID' : ', CAST(NULL AS DATETIME2(0)) AS ChotLuc, CAST(NULL AS INT) AS ChotBoiID'}
    FROM BangLuong WHERE Nam=@n AND Thang=@t`)).recordset;
  const uIds = [...new Set(rows.map(r => r.ChotBoiID).filter(x => x != null))];
  const tenNguoi = new Map();
  if (uIds.length) {
    try {
      (await pool.request().query(`SELECT UserID, HoTen, Username FROM Users WHERE UserID IN (${uIds.join(',')})`)).recordset
        .forEach(u => tenNguoi.set(Number(u.UserID), u.HoTen || u.Username || ('user #' + u.UserID)));
    } catch (e) { /* mất tên thì thôi, không mất trạng thái */ }
  }
  rows.forEach(r => {
    kq[r.Loai] = {
      BangLuongID: r.BangLuongID, Loai: r.Loai, Ten: tenLoai(r.Loai),
      TrangThai: String(r.TrangThai || NHAP).trim(), daChot: laChot(r),
      ChotLuc: r.ChotLuc ? String(r.ChotLuc).slice(0, 19).replace('T', ' ') : null,
      ChotBoi: r.ChotBoiID != null ? (tenNguoi.get(Number(r.ChotBoiID)) || ('user #' + r.ChotBoiID)) : null
    };
  });
  return kq;
}

/* Danh sách TÊN các bảng lương đã chốt của một tháng. [] = chưa chốt bảng nào ⇒ nguồn tự do sửa. */
async function thangDaChot(pool, nam, thang) {
  const tt = await dsTrangThai(pool, nam, thang);
  return Object.values(tt).filter(x => x.daChot).map(x => x.Ten);
}

/* 🔴 KHOÁ NGUỒN (Nguyen chọn "Khoá luôn nguồn của tháng đó").
   Gọi ở MỌI đường ghi dữ liệu có NGÀY thuộc về một tháng lương: sản lượng theo lệnh, ghi tiến độ,
   chấm công, đơn giá của lệnh đã tính vào tháng chốt.
   `ngay` nhận 'YYYY-MM-DD' (hoặc Date). Không đọc được ngày ⇒ KHÔNG chặn (thà cho qua còn hơn khoá
   nhầm một thao tác hợp lệ vì một chuỗi lạ).
   Ném Error có `.daChotLuong = true` để nơi gọi trả 409 kèm đúng câu này. */
function thangCuaNgay(ngay) {
  if (!ngay) return null;
  const s = (ngay instanceof Date) ? ngay.toISOString().slice(0, 10) : String(ngay).slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? { nam: +m[1], thang: +m[2] } : null;
}
async function chanNeuChot(pool, ngay, viec) {
  const k = thangCuaNgay(ngay);
  if (!k) return;
  if (!(await coCot(pool))) return;   // chưa chạy migration_v927 ⇒ chưa khoá gì, chạy như cũ
  const ds = await thangDaChot(pool, k.nam, k.thang);
  if (!ds.length) return;
  const e = new Error(`Tháng ${k.thang}/${k.nam} đã CHỐT LƯƠNG (${ds.join(', ')}) nên không ${viec || 'sửa dữ liệu của tháng đó'} được. `
    + 'Muốn sửa thì vào Nhân sự → bảng lương tương ứng, chọn đúng tháng rồi bấm "Bỏ chốt" (phải ghi lý do), sửa xong chốt lại.');
  e.daChotLuong = true;
  throw e;
}
/* Nhiều ngày một lượt (vd ghi sản lượng nhiều dòng): chặn ngay ngày đầu tiên dính tháng đã chốt. */
async function chanNeuChotNhieuNgay(pool, dsNgay, viec) {
  const da = new Set();
  for (const ng of (dsNgay || [])) {
    const k = thangCuaNgay(ng);
    if (!k) continue;
    const key = k.nam + '-' + k.thang;
    if (da.has(key)) continue;
    da.add(key);
    await chanNeuChot(pool, ng, viec);
  }
}

/* ------------------------------------------------------------------------------------------------
   ẢNH CHỤP
   ------------------------------------------------------------------------------------------------ */
/* Đọc ảnh của một bảng lương. Trả null khi: chưa chạy migration · chưa có dòng · chưa chốt · chưa chụp.
   null ⇒ nơi gọi cứ tính live như trước (hành vi cũ nguyên vẹn). */
async function docAnh(pool, nam, thang, loai) {
  if (!(await coCot(pool))) return null;
  const h = await header(pool, nam, thang, loai);
  if (!laChot(h) || !h.DuLieuChot) return null;
  let data = null;
  try { data = JSON.parse(h.DuLieuChot); }
  catch (e) { console.error('[chotLuong] anh chup hong (' + loai + ' ' + thang + '/' + nam + '): ' + e.message); return null; }
  return {
    data,
    chot: {
      Loai: loai, Ten: tenLoai(loai), daChot: true,
      ChotLuc: h.ChotLuc ? String(h.ChotLuc).slice(0, 19).replace('T', ' ') : null,
      ChotBoiID: h.ChotBoiID != null ? Number(h.ChotBoiID) : null,
      GhiChu: h.GhiChu || null
    }
  };
}

/* Chụp + chốt. `data` là ĐÚNG payload mà route GET của bảng đó trả về — không chế lại, không rút gọn:
   mục đích là mở lại tháng sau thấy y hệt tờ đã trả.
   Đã chốt rồi ⇒ ném (không chụp đè, tránh một cú bấm nhầm thay số đã trả). */
async function luuAnh(pool, nam, thang, loai, data, userId) {
  const n = parseInt(nam, 10), t = parseInt(thang, 10);
  if (!n || !t) throw new Error('Thiếu năm/tháng.');
  if (!laLoaiHopLe(loai)) throw new Error('Không biết bảng lương "' + loai + '".');
  if (!(await coCot(pool))) {
    const e = new Error('Máy chủ chưa có cột BangLuong.DuLieuChot nên chưa chốt được. '
      + 'Chạy: sqlcmd -S . -d QLNoiBo -i database\\migration_v927.sql rồi pm2 restart qlnoibo.');
    e.thieuCot = true;
    throw e;
  }
  const cu = await header(pool, n, t, loai);
  if (laChot(cu)) throw new Error(`${tenLoai(loai)} tháng ${t}/${n} đã chốt rồi — bỏ chốt trước nếu muốn chốt lại.`);
  const json = JSON.stringify(data == null ? {} : data);
  const rq = pool.request()
    .input('n', sql.Int, n).input('t', sql.Int, t).input('l', sql.NVarChar(30), String(loai))
    .input('tt', sql.NVarChar(30), DA_CHOT).input('js', sql.NVarChar(sql.MAX), json)
    .input('u', sql.Int, Number(userId) || null);
  /* MERGE: bảng này có thể CHƯA có dòng header (6 bảng mới chưa bao giờ ghi vào BangLuong). */
  await rq.query(`
    MERGE BangLuong AS tg
    USING (SELECT @n AS Nam, @t AS Thang, @l AS Loai) AS ng
      ON tg.Nam = ng.Nam AND tg.Thang = ng.Thang AND tg.Loai = ng.Loai
    WHEN MATCHED THEN UPDATE SET TrangThai = @tt, DuLieuChot = @js, ChotLuc = SYSDATETIME(), ChotBoiID = @u
    WHEN NOT MATCHED THEN INSERT (Nam, Thang, Loai, TrangThai, DuLieuChot, ChotLuc, ChotBoiID)
         VALUES (@n, @t, @l, @tt, @js, SYSDATETIME(), @u);`);
  return await header(pool, n, t, loai);
}

/* Bỏ chốt — CÙNG hàng rào với v9.54 của bảng công nhật: bắt buộc lý do, ghi dấu vết vào GhiChu.
   🔴 GIỮ NGUYÊN ảnh chụp (không xoá DuLieuChot): chốt lại mà không chụp mới thì vẫn còn ảnh cũ để
   đối chiếu, và nếu bỏ chốt nhầm thì không mất gì. Ảnh chỉ bị thay khi CHỐT LẠI. */
async function boChot(pool, nam, thang, loai, lyDo, user) {
  const ly = String(lyDo || '').trim();
  if (!ly) throw new Error('Bỏ chốt thì PHẢI ghi lý do (sẽ lưu vào ghi chú của bảng lương).');
  const h = await header(pool, nam, thang, loai);
  if (!h) throw new Error(`Chưa có bảng ${tenLoai(loai)} tháng ${thang}/${nam}.`);
  if (!laChot(h)) throw new Error(`${tenLoai(loai)} tháng ${thang}/${nam} đang là Nháp — không có gì để bỏ chốt.`);
  const u = user || {};
  const dong = `[${bayGio()}] Bỏ chốt — ${u.hoTen || u.username || ('user #' + u.userId)}: ${ly}`;
  /* GhiChu NVARCHAR(500): dấu vết MỚI đứng trước, cắt đuôi cũ nếu dài — mất dấu vết cũ nhất chứ
     không mất lý do vừa ghi (cùng luật với v9.54). */
  const ghiChu = (dong + (h.GhiChu ? '\n' + h.GhiChu : '')).slice(0, 500);
  const r = await pool.request().input('id', sql.Int, h.BangLuongID).input('gc', sql.NVarChar(500), ghiChu)
    .input('tt', sql.NVarChar(30), NHAP).input('dc', sql.NVarChar(30), DA_CHOT)
    .query('UPDATE BangLuong SET TrangThai=@tt, GhiChu=@gc WHERE BangLuongID=@id AND TrangThai=@dc');
  if (!r.rowsAffected[0]) throw new Error('Bảng vừa bị người khác đổi trạng thái — mở lại tab rồi thử lại.');
  return await header(pool, nam, thang, loai);
}

module.exports = {
  DA_CHOT, NHAP, LOAI, TEN, LOAI_CHUP_ANH,
  laLoaiHopLe, tenLoai, bayGio, thangCuaNgay,
  coCot, header, laChot, dsTrangThai, thangDaChot,
  chanNeuChot, chanNeuChotNhieuNgay,
  docAnh, luuAnh, boChot
};
