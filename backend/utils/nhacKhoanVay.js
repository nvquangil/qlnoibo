/* ==================================================================================================
   utils/nhacKhoanVay.js — NHẮC KỲ TRẢ LÃI / GỐC KHOẢN VAY   (v11.19, Nguyen 22/12/2026)

   Nguyen: *"tôi có khoản vay ngân hàng cần có báo hẹn đến kỳ trả lãi và trả gốc"*.

   ĐÚNG KHUÔN utils/nhacHanKy.js (v9.62): node-cron chạy mỗi sáng, `chay(pool)` tách riêng để bộ kiểm
   gọi được với CSDL giả, mọi lỗi chỉ ghi log — KHÔNG đẻ cơ chế mới (CLAUDE.md §7).
   Kênh báo = bảng ThongBao đang có (chuông 🔔 trên mọi trang, index.html lẫn m.html) — không email,
   không SMS: tiền trả nợ là việc của người trong công ty, chuông là đủ và không tốn gì.

   --------------------------------------------------------------------------------------------------
   LUẬT
   --------------------------------------------------------------------------------------------------
   · Kỳ CHƯA TRẢ HẾT (lãi hoặc gốc còn), đến hạn trong vòng `KhoanVay.NhacTruocNgay` ngày (kể cả đã
     QUÁ hạn — quá hạn càng phải nhắc), và HÔM NAY chưa nhắc (`DaNhacNgay` ≠ hôm nay).
   · Người nhận: mọi tài khoản thuộc nhóm có IsAdmin = 1 (kế toán/giám đốc ở công ty này đều là
     admin). Không có bảng "ai phụ trách khoản vay" — thêm bảng cho một người nhận là thừa (§0.2).
   · Số tiền trong câu nhắc đi qua laiPhaiTra()/gocPhaiTra(): NGÂN HÀNG BÁO thắng số ước.
   · Ghi `DaNhacNgay = hôm nay` sau khi nhắc ⇒ mỗi kỳ mỗi ngày đúng MỘT thông báo, kể cả khi cron
     chạy lại (pm2 restart giữa ngày).
   ================================================================================================== */
'use strict';
const { sql, getPool } = require('../db');
const C = require('./congThucLai');

let _task = null;
const GIO_NHAC = '0 8 * * *';   // 08:00 mỗi ngày, giờ Việt Nam

const so = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const vnd = (n) => Math.round(so(n)).toLocaleString('vi-VN');   // v11.25: đồng, không xu

async function coBang(pool, ten) {
  try { const r = (await pool.request().query(`SELECT OBJECT_ID('dbo.${ten}','U') AS o`)).recordset[0] || {}; return r.o != null; }
  catch (e) { return false; }
}
async function coCot(pool, bang, cot) {
  try { const r = (await pool.request().query(`SELECT COL_LENGTH('${bang}','${cot}') AS c`)).recordset[0] || {}; return r.c != null; }
  catch (e) { return false; }
}

/* Câu nhắc — hàm THUẦN để bộ kiểm so chữ được. `conNgay` âm = đã quá hạn. */
function cauNhac(vay, ky, conNgay, lai, goc) {
  const phan = [];
  if (lai > 0) phan.push('lãi ' + vnd(lai) + ' đ');
  if (goc > 0) phan.push('gốc ' + vnd(goc) + ' đ');
  const han = conNgay < 0 ? `ĐÃ QUÁ HẠN ${-conNgay} ngày` : (conNgay === 0 ? 'ĐẾN HẠN HÔM NAY' : `còn ${conNgay} ngày`);
  return `🏦 Khoản vay "${vay.TenKhoanVay}" — kỳ ${ky.Ky} ${han} (${ky.NgayDenHan}): phải trả ${phan.join(' + ')}.`
    + ' Vào Công nợ → Phiếu chi → "Trả nợ vay ngân hàng" để lập phiếu.';
}

async function chay(pool, tuyChon) {
  const kq = { xet: 0, nhac: 0, nguoiNhan: 0, loi: [] };
  if (!(await coBang(pool, 'KhoanVay')) || !(await coBang(pool, 'KhoanVayKyTra'))) return Object.assign(kq, { chuaMigration: 'v933' });
  if (!(await coBang(pool, 'ThongBao'))) return Object.assign(kq, { chuaMigration: 'ThongBao' });
  const tach = await coCot(pool, 'KhoanVayKyTra', 'DaTraLai');
  const coDaNhac = await coCot(pool, 'KhoanVayKyTra', 'DaNhacNgay');

  let nguoiNhan = [];
  try {
    nguoiNhan = (await pool.request().query(`
      SELECT DISTINCT ug.UserID FROM UserGroups ug JOIN Groups g ON g.GroupID = ug.GroupID WHERE g.IsAdmin = 1`)).recordset.map(r => r.UserID);
  } catch (e) { kq.loi.push('người nhận: ' + e.message); return kq; }
  kq.nguoiNhan = nguoiNhan.length;
  if (!nguoiNhan.length) return kq;

  let ds = [];
  try {
    /* Kỳ sắp/đã đến hạn của khoản ĐANG VAY, chưa trả hết, hôm nay chưa nhắc. So ngày bằng DATE của
       SQL Server (giờ máy chủ) — không đem Date của Node ra so, lệch múi giờ là nhắc sớm/muộn một ngày. */
    ds = (await pool.request().query(`
      SELECT v.KhoanVayID, v.TenKhoanVay, v.NhacTruocNgay,
             kt.KyTraID, kt.Ky, CONVERT(varchar(10), kt.NgayDenHan, 23) AS NgayDenHan,
             kt.LaiDuTinh, kt.GocPhaiTra, kt.LaiThucTe, kt.GocThucTe, kt.DaTra,
             ${tach ? 'kt.DaTraLai, kt.DaTraGoc' : 'kt.DaTra AS DaTraLai, kt.DaTra AS DaTraGoc'},
             DATEDIFF(day, CAST(SYSDATETIME() AS DATE), kt.NgayDenHan) AS ConNgay
      FROM KhoanVayKyTra kt JOIN KhoanVay v ON v.KhoanVayID = kt.KhoanVayID
      WHERE v.TrangThai = N'Đang vay'
        AND NOT (${tach ? 'kt.DaTraLai = 1 AND kt.DaTraGoc = 1' : 'kt.DaTra = 1'})
        AND kt.NgayDenHan <= DATEADD(day, ISNULL(v.NhacTruocNgay, 5), CAST(SYSDATETIME() AS DATE))
        ${coDaNhac ? 'AND (kt.DaNhacNgay IS NULL OR kt.DaNhacNgay < CAST(SYSDATETIME() AS DATE))' : ''}
      ORDER BY kt.NgayDenHan, v.KhoanVayID, kt.Ky`)).recordset;
  } catch (e) { kq.loi.push('đọc kỳ: ' + e.message); return kq; }
  kq.xet = ds.length;

  for (const r of ds) {
    try {
      if (C.kyXong(r)) continue;   // v11.24: cùng một định nghĩa "xong" với mọi nơi khác
      const lai = C.laiXong(r) ? 0 : C.laiPhaiTra(r);
      const goc = C.gocXong(r) ? 0 : C.gocPhaiTra(r);
      if (!(lai > 0) && !(goc > 0)) continue;
      const chu = cauNhac({ TenKhoanVay: r.TenKhoanVay }, { Ky: r.Ky, NgayDenHan: r.NgayDenHan }, Number(r.ConNgay), lai, goc).slice(0, 500);
      for (const uid of nguoiNhan) {
        try {
          await pool.request().input('u', sql.Int, uid).input('nd', sql.NVarChar(500), chu)
            .query('INSERT INTO ThongBao (UserID, NoiDung) VALUES (@u, @nd)');
        } catch (e) { kq.loi.push(`#${r.KyTraID}→user ${uid}: ${e.message}`); }
      }
      if (coDaNhac) {
        await pool.request().input('k', sql.Int, r.KyTraID)
          .query('UPDATE KhoanVayKyTra SET DaNhacNgay = CAST(SYSDATETIME() AS DATE) WHERE KyTraID = @k');
      }
      kq.nhac++;
    } catch (e) { kq.loi.push('#' + r.KyTraID + ': ' + e.message); }
  }
  return kq;
}

async function schedule() {
  const cron = require('node-cron');
  if (_task) { try { _task.stop(); } catch (e) { /* bỏ qua */ } _task = null; }
  _task = cron.schedule(GIO_NHAC, async () => {
    try {
      const kq = await chay(await getPool());
      if (kq.nhac || (kq.loi && kq.loi.length)) console.log('[khoanvay] nhắc hẹn:', JSON.stringify(kq));
    } catch (e) { console.error('[khoanvay] nhắc hẹn lỗi: ' + e.message); }
  }, { timezone: 'Asia/Ho_Chi_Minh' });
  /* Chạy một lượt ngay lúc khởi động (trễ 30 giây cho CSDL lên): máy chủ restart sau 8 giờ sáng thì
     hôm đó vẫn có nhắc. DaNhacNgay chống nhắc đúp nếu cron đã kịp chạy. */
  const t = setTimeout(async () => { try { await chay(await getPool()); } catch (e) { /* đã log trong chay */ } }, 30 * 1000);
  if (t.unref) t.unref();
  return _task;
}

module.exports = { chay, schedule, cauNhac, GIO_NHAC };
