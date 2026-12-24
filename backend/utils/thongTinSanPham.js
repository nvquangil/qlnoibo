/* ================================================================================================
   thongTinSanPham.js — v10.49. THÔNG TIN SẢN PHẨM CỦA LỆNH SẢN XUẤT — MỘT công thức, mọi nơi dùng.

   Năm trường đi liền nhau vì cùng một nghiệp vụ "khai thông tin sản phẩm của lệnh", và cùng là
   nguồn dữ liệu của TEM NHÃN:
     · MaSanPham      — mã hàng thẻ kho (v10.44)
     · TenSanPhamTem  — tên hàng nội bộ = tên in trên tem (v10.44)
     · TenHoaDonSP    — tên viết hóa đơn GTGT (v10.44b, migration_v918)
     · ThanhPhanVai   — thành phần vải in lên tem (v10.47, migration_v921)
     · GiaBanLe       — giá bán lẻ in lên tem (v10.49, migration_v923)

   Nguyen 3/12/2026: *"tách khỏi hộp Đơn giá công đoạn may, tạo thành chức năng riêng ghi thông tin
   sản phẩm: list lệnh sx ra để nhập các trường"* ⇒ màn riêng QLSX › Thông tin sản phẩm.

   🔴 VÌ SAO GIÁ BÁN LẺ Ở LỆNH chứ không chỉ ở thẻ kho: tem được in TRƯỚC khi nhập kho, lúc đó mã
   hàng chưa chắc có thẻ kho ⇒ không có giá để in (Nguyen 3/12 hỏi đúng chỗ này). Khi in tem, thứ tự
   ưu tiên là THẺ KHO (nếu đã khai GiaBan) › GIÁ CỦA LỆNH — giữ đúng luật v6.99 "thẻ kho đã khai thì
   thắng lệnh" đang dùng cho tên viết hóa đơn.

   🔴 MỘT ĐƯỜNG GHI DUY NHẤT: `routes/tailieukythuat.js` (hộp đơn giá, nếu còn gửi) và
   `routes/ttsanpham.js` (màn mới) đều gọi `ghiThongTinSP`. Đừng viết câu UPDATE thứ hai.
   ================================================================================================ */
'use strict';
const { sql } = require('../db');

/* Dò cột — chỉ nhớ khi ĐÃ có ⇒ chạy migration xong không phải restart pm2. Mỗi cột dò RIÊNG: ai đó
   chạy nửa file migration vẫn ghi được phần còn lại. */
const _co = {};
async function coCot(pool, cot) {
  if (_co[cot]) return true;
  try {
    const r = (await pool.request().query(`SELECT COL_LENGTH('dbo.DonHangSanXuat', '${cot}') AS c`)).recordset[0];
    _co[cot] = !!(r && r.c != null);
  } catch (e) { _co[cot] = false; }
  return _co[cot];
}

/* Chuẩn hoá một giá tiền gửi lên: '' / null ⇒ null (XOÁ giá), số hợp lệ ⇒ số, rác ⇒ ném lỗi.
   KHÔNG tự đổi rác thành 0: 0 nghĩa là "hàng cho không", khác hẳn "gõ nhầm". */
function tienHopLe(v, nhan) {
  if (v === undefined) return undefined;
  const s = String(v == null ? '' : v).replace(/[^\d.-]/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${nhan} không hợp lệ: "${v}".`);
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------------------------------------
   GHI năm trường vào một lệnh. Chỉ ghi trường nào CÓ TRONG body (`!== undefined`) — gọi từ màn chỉ
   sửa một ô cũng không xoá mất các ô khác.
   Trả { canhBao, loi }: `loi` ⇒ caller trả 400 và KHÔNG ghi gì; `canhBao` ⇒ vẫn ghi, màn hình nhắc.
   ---------------------------------------------------------------------------------------------- */
async function ghiThongTinSP(pool, donHangID, body) {
  const b = body || {};
  const id = parseInt(donHangID, 10);
  if (!(id > 0)) return { canhBao: null, loi: 'Thiếu lệnh sản xuất.' };

  const coGui = ['maSanPham', 'tenSanPhamTem', 'tenHoaDon', 'thanhPhan', 'giaBanLe']
    .some(k => b[k] !== undefined);
  if (!coGui) return { canhBao: null, loi: null };

  const maSP = b.maSanPham !== undefined ? String(b.maSanPham || '').trim().toUpperCase().slice(0, 50) : undefined;
  const tenTem = b.tenSanPhamTem !== undefined ? String(b.tenSanPhamTem || '').trim().slice(0, 255) : undefined;

  /* Ba cột đến sau phải dò migration: gửi lên mà cột chưa có thì TỪ CHỐI cả lần lưu và nói rõ tên
     file migration — nuốt im lặng là người dùng gõ xong tưởng đã lưu. */
  const coHD = await coCot(pool, 'TenHoaDonSP');
  const coTP = await coCot(pool, 'ThanhPhanVai');
  const coGia = await coCot(pool, 'GiaBanLe');
  if (b.tenHoaDon !== undefined && !coHD && String(b.tenHoaDon || '').trim())
    return { canhBao: null, loi: 'Chưa chạy database\\migration_v918.sql (cột TenHoaDonSP) — chưa lưu được ô "Tên viết hóa đơn".' };
  if (b.thanhPhan !== undefined && !coTP && String(b.thanhPhan || '').trim())
    return { canhBao: null, loi: 'Chưa chạy database\\migration_v921.sql (cột ThanhPhanVai) — chưa lưu được ô "Thành phần vải".' };
  if (b.giaBanLe !== undefined && !coGia && String(b.giaBanLe || '').trim())
    return { canhBao: null, loi: 'Chưa chạy database\\migration_v923.sql (cột GiaBanLe) — chưa lưu được ô "Giá bán lẻ".' };

  const tenHD = (b.tenHoaDon !== undefined && coHD) ? String(b.tenHoaDon || '').trim().slice(0, 255) : undefined;
  const thanhPhan = (b.thanhPhan !== undefined && coTP) ? String(b.thanhPhan || '').trim().slice(0, 255) : undefined;
  let giaBanLe;
  try { giaBanLe = (b.giaBanLe !== undefined && coGia) ? tienHopLe(b.giaBanLe, 'Giá bán lẻ') : undefined; }
  catch (e) { return { canhBao: null, loi: e.message }; }

  /* Mã trùng lệnh khác chỉ NHẮC, KHÔNG chặn: sản xuất lại cùng một mã là chuyện thật (luật v9.81
     "làm lại mã cũ"), và nhập kho sẽ cộng tồn vào cùng một thẻ kho — đúng ý. */
  let canhBao = null;
  if (maSP) {
    const trung = (await pool.request().input('m', sql.NVarChar(50), maSP).input('id', sql.Int, id)
      .query('SELECT TOP 3 MaDH FROM DonHangSanXuat WHERE MaSanPham = @m AND DonHangID <> @id ORDER BY DonHangID DESC')).recordset;
    if (trung.length) canhBao = `Mã sản phẩm "${maSP}" cũng là mã của lệnh ${trung.map(x => x.MaDH).join(', ')} — nhập kho sẽ cộng tồn vào cùng một thẻ kho (đúng nếu là sản xuất lại cùng mã).`;
  }

  const dat = [];
  const rq = pool.request().input('id', sql.Int, id);
  if (maSP !== undefined) { rq.input('m', sql.NVarChar(50), maSP || null); dat.push('MaSanPham = @m'); }
  if (tenTem !== undefined) { rq.input('t', sql.NVarChar(255), tenTem || null); dat.push('TenSanPhamTem = @t'); }
  if (tenHD !== undefined) { rq.input('hd', sql.NVarChar(255), tenHD || null); dat.push('TenHoaDonSP = @hd'); }
  if (thanhPhan !== undefined) { rq.input('tp', sql.NVarChar(255), thanhPhan || null); dat.push('ThanhPhanVai = @tp'); }
  if (giaBanLe !== undefined) { rq.input('g', sql.Decimal(14, 2), giaBanLe); dat.push('GiaBanLe = @g'); }
  if (!dat.length) return { canhBao, loi: null };
  await rq.query(`UPDATE DonHangSanXuat SET ${dat.join(', ')}, UpdatedAt = SYSDATETIME() WHERE DonHangID = @id`);
  return { canhBao, loi: null };
}

/* ------------------------------------------------------------------------------------------------
   DANH SÁCH LỆNH + năm trường, cho màn nhập. Câu nhẹ: chỉ cột cần, có ô tìm, giới hạn số dòng.
   ---------------------------------------------------------------------------------------------- */
async function danhSachLenhTTSP(pool, tuyChon) {
  const o = tuyChon || {};
  const tim = String(o.tim || '').trim();
  const soDong = Math.min(300, Math.max(10, parseInt(o.soDong, 10) || 80));
  const chuaKhai = !!o.chuaKhai;
  const coMaSP = await coCot(pool, 'MaSanPham');
  const coTen = await coCot(pool, 'TenSanPhamTem');
  const coHD = await coCot(pool, 'TenHoaDonSP');
  const coTP = await coCot(pool, 'ThanhPhanVai');
  const coGia = await coCot(pool, 'GiaBanLe');

  const rq = pool.request();
  const dkLoc = [];
  if (tim) {
    rq.input('t', sql.NVarChar(200), '%' + tim + '%');
    dkLoc.push(`(d.MaDH LIKE @t OR d.TenSanPham LIKE @t${coMaSP ? ' OR d.MaSanPham LIKE @t' : ''}${coTen ? ' OR d.TenSanPhamTem LIKE @t' : ''})`);
  }
  /* "Chưa khai đủ" = thiếu BẤT KỲ trường nào trong số các cột ĐÃ CÓ trong CSDL. Cột chưa chạy
     migration thì không tính là thiếu — không thì cả bảng đỏ vì một migration chưa chạy. */
  if (chuaKhai) {
    const thieu = [];
    if (coMaSP) thieu.push("ISNULL(d.MaSanPham, '') = ''");
    if (coTen) thieu.push("ISNULL(d.TenSanPhamTem, '') = ''");
    if (coHD) thieu.push("ISNULL(d.TenHoaDonSP, '') = ''");
    if (coTP) thieu.push("ISNULL(d.ThanhPhanVai, '') = ''");
    if (coGia) thieu.push('d.GiaBanLe IS NULL');
    if (thieu.length) dkLoc.push('(' + thieu.join(' OR ') + ')');
  }
  const loc = dkLoc.length ? ' WHERE ' + dkLoc.join(' AND ') : '';

  /* v10.53 (Nguyen 3/12: *"di chuột vào ô cột mã lệnh hiện lên ảnh của lệnh sx đó"*) — ảnh của
     lệnh KHÔNG tự viết lại ở đây mà dùng `anhLenhSX.COT_ANH_LENH`, đúng biểu thức mà danh sách
     lệnh SX / bảng kê đang dùng: thẻ kho › ảnh theo màu của lệnh › AnhSanPham. Một công thức ảnh
     lệnh cho mọi màn — sửa thứ tự ưu tiên thì sửa một chỗ.
     🔴 Phải gọi `anhMauLenh.coBang(pool)` TRƯỚC: cờ đó quyết định biểu thức có bậc "ảnh theo màu"
     hay không. Chưa gọi thì lần tải đầu sau khi khởi động pm2 trả ảnh thiếu một bậc. */
  try { await require('./anhMauLenh').coBang(pool); } catch (e) { /* chưa copy file / chưa có bảng: giữ biểu thức cũ */ }
  const cotAnh = require('./anhLenhSX').COT_ANH_LENH('d');
  const r = await rq.query(`
    SELECT TOP (${soDong}) d.DonHangID, d.MaDH, d.TenSanPham,
           ${coMaSP ? 'd.MaSanPham' : "CAST(NULL AS NVARCHAR(50)) AS MaSanPham"},
           ${coTen ? 'd.TenSanPhamTem' : "CAST(NULL AS NVARCHAR(255)) AS TenSanPhamTem"},
           ${coHD ? 'd.TenHoaDonSP' : "CAST(NULL AS NVARCHAR(255)) AS TenHoaDonSP"},
           ${coTP ? 'd.ThanhPhanVai' : "CAST(NULL AS NVARCHAR(255)) AS ThanhPhanVai"},
           ${coGia ? 'd.GiaBanLe' : 'CAST(NULL AS DECIMAL(14,2)) AS GiaBanLe'},
           ${cotAnh}
      FROM DonHangSanXuat d${loc}
     ORDER BY d.DonHangID DESC`);
  return {
    /* Màn hình cần biết cột nào CHƯA CÓ để khoá ô và nói rõ phải chạy migration nào — khoá ô mà
       không nói lý do là "ô chết không hiểu vì sao". */
    coCot: { MaSanPham: coMaSP, TenSanPhamTem: coTen, TenHoaDonSP: coHD, ThanhPhanVai: coTP, GiaBanLe: coGia },
    rows: r.recordset.map(x => ({
      DonHangID: x.DonHangID, MaLenh: x.MaDH || '', TenLenh: x.TenSanPham || '',
      MaSanPham: x.MaSanPham || '', TenSanPhamTem: x.TenSanPhamTem || '',
      TenHoaDonSP: x.TenHoaDonSP || '', ThanhPhanVai: x.ThanhPhanVai || '',
      GiaBanLe: x.GiaBanLe == null ? null : Number(x.GiaBanLe),
      Anh: x.Anh || null            // v10.53: rê chuột vào ô Mã lệnh là hiện ảnh lệnh
    }))
  };
}

module.exports = { ghiThongTinSP, danhSachLenhTTSP, tienHopLe };
