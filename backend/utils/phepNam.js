/* ================================================================================================
   phepNam.js — v10.42. QUỸ PHÉP NĂM CỦA TỪNG NGƯỜI (Nguyen 30/11/2026).

   LUẬT (chốt qua phiếu hỏi 30/11):
     · Mốc bắt đầu tính phép = NGÀY HẾT THỬ VIỆC + 1 (hợp đồng, sớm nhất); không có thì hợp đồng
       loại "Thử việc" có Đến ngày ⇒ Đến ngày + 1; không có nữa thì NGÀY VÀO LÀM; không có gì ⇒ không
       tính (HR khai Ngày vào).
     · Mỗi THÁNG làm việc = 1 ngày phép, cộng vào ĐẦU THÁNG. Tháng m được tính khi mốc ≤ ngày 1 của
       tháng m (vào giữa tháng ⇒ tính từ tháng sau) và còn làm việc ngày 1 tháng m.
     · Thâm niên (BLLĐ 2019 Đ.114): đủ mỗi 5 năm làm việc (từ Ngày vào, kể cả thử việc) tính đến
       1/1 ⇒ +1 ngày, cộng ĐẦU NĂM. Chưa chính thức ngày 1/1 thì năm đó không có.
     · Mỗi năm tính lại từ đầu, KHÔNG cộng dồn phép chưa nghỉ sang năm sau.
     · HR nhập SỐ DƯ ĐẦU KỲ khi mới áp dụng: "còn X ngày đến hết tháng T" ⇒ máy chỉ cộng tháng từ
       T+1, chỉ trừ phép đã nghỉ từ T+1, và KHÔNG cộng thâm niên năm đó (coi như đã nằm trong X).
     · HR cộng PHÉP THƯỞNG / ĐIỀU CHỈNH ± có lý do, tính vào năm ghi trên dòng.
     · Đã dùng = số ngày mã P trong ChamCongNgay (NGUỒN bảng lương đang đọc — giấy HR, đơn nhân viên
       đã duyệt, sửa tay chấm công đều vào đây; cùng cách đếm soNgayNghiCuaDong: SoCong > 0 lấy chính
       nó, không thì trọn 1 ngày).
     · Vượt quỹ: ngày P vượt tự thành KHÔNG lương trên bảng lương (phần trong quỹ trả nguyên lương
       cơ bản theo ngày) — tính theo THỨ TỰ THÁNG: tháng trước dùng trước.

   KHÔNG CÓ BẢNG LƯU "SỐ PHÉP CÒN LẠI": mọi con số là HÀM của (mốc, năm, tháng, bảng điều chỉnh,
   chấm công) ⇒ sửa ngày vào / hết thử việc / giấy nghỉ là đúng lại ngay, không có số chết, không có
   cron nào "quên chạy" làm thiếu phép. Cron đầu tháng (batDauLich) chỉ GHI LOG + báo cho nhân viên,
   không phải nơi sinh ra số.

   Các hàm THUẦN (không CSDL) ở trên cùng để bộ kiểm gọi với số giả: mocBatDau, soThangTichLuy,
   ngayThamNien, tinhQuy, tachPhep, denThangCua.
   ================================================================================================ */
'use strict';
const { sql, getPool } = require('../db');

const NGAY_PHEP_MOI_THANG = 1;
const NAM_MOI_BAC_THAM_NIEN = 5;
const LOAI_DIEU_CHINH = { DauKy: 'Số dư đầu kỳ', Thuong: 'Phép thưởng', DieuChinh: 'Điều chỉnh' };
const MA_PHEP = 'P';

/* ============================== THUẦN ============================== */
const laNgay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').slice(0, 10));
const catNgay = (s) => (laNgay(s) ? String(s).slice(0, 10) : null);
const pad2 = (n) => String(n).padStart(2, '0');
function congNgay(s, n) {   // 'yyyy-mm-dd' + n ngày, làm trên UTC để không dính múi giờ
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
function homNayVN() { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }

/* Mốc bắt đầu tính phép. nv: { NgayHetThuViec, DenNgayThuViec, NgayVao } (chuỗi yyyy-mm-dd | null). */
function mocBatDau(nv) {
  nv = nv || {};
  if (laNgay(nv.NgayHetThuViec)) return { moc: congNgay(catNgay(nv.NgayHetThuViec), 1), nguon: 'Hết thử việc + 1' };
  if (laNgay(nv.DenNgayThuViec)) return { moc: congNgay(catNgay(nv.DenNgayThuViec), 1), nguon: 'Hết HĐ thử việc + 1' };
  if (laNgay(nv.NgayVao)) return { moc: catNgay(nv.NgayVao), nguon: 'Ngày vào làm (không khai thử việc)' };
  return { moc: null, nguon: 'Chưa có ngày vào / ngày hết thử việc' };
}
/* Số tháng được cộng phép của năm `nam` tính đến hết tháng `denThang`, bắt đầu từ `tuThang` (DauKy ⇒ T+1). */
function soThangTichLuy(o) {
  const nam = Number(o.nam), denThang = Math.min(12, Math.max(0, Number(o.denThang) || 0));
  const moc = catNgay(o.moc), nghi = catNgay(o.ngayNghiViec);
  if (!moc || !nam) return 0;
  let n = 0;
  for (let m = Math.max(1, Number(o.tuThang) || 1); m <= denThang; m++) {
    const dau = `${nam}-${pad2(m)}-01`;
    if (moc > dau) continue;                 // vào giữa tháng ⇒ tháng sau mới tính
    if (nghi && nghi < dau) continue;        // đã nghỉ việc trước đầu tháng
    n++;
  }
  return n;
}
/* Thâm niên đầu năm: floor(số năm tròn làm việc tính đến 1/1/nam ÷ 5). Từ Ngày vào (kể cả thử việc). */
function ngayThamNien(o) {
  const nam = Number(o.nam), ngayVao = catNgay(o.ngayVao), moc = catNgay(o.moc), nghi = catNgay(o.ngayNghiViec);
  if (!nam || !ngayVao || !moc) return 0;
  const dauNam = `${nam}-01-01`;
  if (moc > dauNam) return 0;
  if (nghi && nghi < dauNam) return 0;
  const [y, mo, d] = ngayVao.split('-').map(Number);
  let namTron = nam - y;
  if (mo > 1 || d > 1) namTron -= 1;         // kỷ niệm trong năm nay chưa tới ⇒ chưa tròn
  if (namTron < NAM_MOI_BAC_THAM_NIEN) return 0;
  return Math.floor(namTron / NAM_MOI_BAC_THAM_NIEN);
}
/* Tháng "đã cộng tới" khi nhìn năm `nam` vào ngày `homNay`: năm cũ = 12, năm sau = 0, năm nay = tháng hiện tại. */
function denThangCua(nam, homNay) {
  const h = catNgay(homNay) || homNayVN();
  const namNay = Number(h.slice(0, 4)), thangNay = Number(h.slice(5, 7));
  if (nam < namNay) return 12;
  if (nam > namNay) return 0;
  return thangNay;
}
/* QUỸ của một người cho năm `nam` tính đến hết tháng `denThang`.
   info: { moc, ngayVao, ngayNghiViec, dauKy: {SoNgay, DenHetThang}|null, dieuChinh: [{Loai, SoNgay, Ngay}], pTheoThang: [13] (chỉ số 1..12) }
   Trả: { tuThang, soThang, tichLuy, thamNien, dauKy, thuong, dieuChinh, duocHuong, daDung, conLai, vuot, daDungTheoThang } */
function tinhQuy(info, nam, denThang) {
  info = info || {};
  const dk = info.dauKy && Number(info.dauKy.SoNgay) >= 0 ? info.dauKy : null;
  const tuThang = dk && Number(dk.DenHetThang) >= 1 ? Math.min(12, Number(dk.DenHetThang)) + 1 : 1;
  const soThang = soThangTichLuy({ moc: info.moc, nam, denThang, tuThang, ngayNghiViec: info.ngayNghiViec });
  const tichLuy = soThang * NGAY_PHEP_MOI_THANG;
  const thamNien = dk ? 0 : ngayThamNien({ nam, ngayVao: info.ngayVao, moc: info.moc, ngayNghiViec: info.ngayNghiViec });
  const dauKy = dk ? Number(dk.SoNgay) || 0 : 0;
  const cuoiKy = `${nam}-${pad2(Math.max(1, denThang))}-31`;   // so chuỗi: mọi ngày của tháng denThang đều ≤ '…-31'
  let thuong = 0, dieuChinh = 0;
  (info.dieuChinh || []).forEach(r => {
    if (!r || denThang <= 0) return;
    const ngay = catNgay(r.Ngay);
    if (ngay && ngay > cuoiKy) return;       // ghi sau kỳ đang xét thì chưa tính vào kỳ đó (tính lại lương tháng cũ không đổi)
    if (r.Loai === 'Thuong') thuong += Number(r.SoNgay) || 0;
    else if (r.Loai === 'DieuChinh') dieuChinh += Number(r.SoNgay) || 0;
  });
  const duocHuong = tichLuy + thamNien + dauKy + thuong + dieuChinh;
  const p = Array.isArray(info.pTheoThang) ? info.pTheoThang : [];
  const daDungTheoThang = Array(13).fill(0);
  let daDung = 0;
  for (let m = tuThang; m <= denThang; m++) { const v = Number(p[m]) || 0; daDungTheoThang[m] = v; daDung += v; }
  const conLai = Math.round((duocHuong - daDung) * 100) / 100;
  return { tuThang, soThang, tichLuy, thamNien, dauKy, thuong, dieuChinh, duocHuong, daDung, conLai: Math.max(0, conLai), vuot: Math.max(0, -conLai), daDungTheoThang };
}
/* Tách số phép của THÁNG thành có lương / không lương theo quỹ còn trước tháng đó. */
function tachPhep(soPhep, conTruoc) {
  const sp = Math.max(0, Number(soPhep) || 0), ct = Math.max(0, Number(conTruoc) || 0);
  const coLuong = Math.min(sp, ct);
  return { phepCoLuong: Math.round(coLuong * 100) / 100, phepKhongLuong: Math.round((sp - coLuong) * 100) / 100 };
}

/* ============================== CSDL ============================== */
async function coBang(pool, ten) {
  try { return (await pool.request().input('t', sql.NVarChar, ten).query('SELECT OBJECT_ID(@t) AS o')).recordset[0].o != null; } catch (e) { return false; }
}
async function coCot(pool, bang, cot) {
  try { return (await pool.request().input('b', sql.NVarChar, bang).input('c', sql.NVarChar, cot).query('SELECT COL_LENGTH(@b, @c) AS c')).recordset[0].c != null; } catch (e) { return false; }
}
/* Thông tin tính phép của nhân viên đang làm (hoặc một người). Trả Map NhanVienID → info (đủ đầu vào cho tinhQuy). */
async function taiThongTin(pool, nam, opt) {
  opt = opt || {};
  const coHetTV = await coCot(pool, 'HopDongLaoDong', 'NgayHetThuViec');
  const coQL = await coCot(pool, 'NhanVien', 'QuanLyID');
  const rq = pool.request().input('n', sql.Int, nam);
  if (opt.nhanVienId) rq.input('nv', sql.Int, opt.nhanVienId);
  const dsNV = (await rq.query(`
    SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, nv.TrangThaiLaoDong, ISNULL(bp.TenBoPhan, N'') AS TenBoPhan,
           CONVERT(varchar(10), nv.NgayVao, 23) AS NgayVao,
           ${coQL ? 'nv.QuanLyID' : 'CAST(NULL AS INT) AS QuanLyID'},
           ${coHetTV ? '(SELECT CONVERT(varchar(10), MIN(h.NgayHetThuViec), 23) FROM HopDongLaoDong h WHERE h.NhanVienID = nv.NhanVienID AND h.NgayHetThuViec IS NOT NULL)' : 'CAST(NULL AS varchar(10))'} AS NgayHetThuViec,
           (SELECT CONVERT(varchar(10), MIN(h.DenNgay), 23) FROM HopDongLaoDong h WHERE h.NhanVienID = nv.NhanVienID AND h.LoaiHopDong LIKE N'%hử việc%' AND h.DenNgay IS NOT NULL) AS DenNgayThuViec,
           (SELECT CONVERT(varchar(10), MAX(t.NgayNghiViec), 23) FROM ThanhLyHopDong t WHERE t.NhanVienID = nv.NhanVienID) AS NgayNghiViec
    FROM NhanVien nv
    LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
    WHERE ${opt.nhanVienId ? 'nv.NhanVienID = @nv' : `ISNULL(nv.TrangThaiLaoDong, N'') <> N'Đã nghỉ việc'`}
    ORDER BY nv.HoTen`)).recordset;
  const ra = new Map();
  dsNV.forEach(nv => {
    const m = mocBatDau(nv);
    /* NgayNghiViec (ThanhLyHopDong) CHỈ áp cho người đang 'Đã nghỉ việc' — người nghỉ rồi quay lại làm (có thanh lý cũ)
       mà vẫn lấy mốc nghỉ cũ thì quỹ về 0 oan. */
    const daNghi = String(nv.TrangThaiLaoDong || '').trim() === 'Đã nghỉ việc';
    ra.set(nv.NhanVienID, Object.assign({}, nv, { moc: m.moc, nguonMoc: m.nguon, ngayVao: nv.NgayVao, ngayNghiViec: daNghi ? nv.NgayNghiViec : null, dauKy: null, dieuChinh: [], pTheoThang: Array(13).fill(0) }));
  });
  if (!ra.size) return ra;
  if (await coBang(pool, 'PhepNamDieuChinh')) {
    const rq2 = pool.request().input('n', sql.Int, nam);
    if (opt.nhanVienId) rq2.input('nv', sql.Int, opt.nhanVienId);
    (await rq2.query(`SELECT ID, NhanVienID, Loai, SoNgay, DenHetThang, CONVERT(varchar(10), Ngay, 23) AS Ngay, LyDo
      FROM PhepNamDieuChinh WHERE Nam = @n ${opt.nhanVienId ? 'AND NhanVienID = @nv' : ''} ORDER BY Ngay, ID`)).recordset.forEach(r => {
      const o = ra.get(r.NhanVienID); if (!o) return;
      if (r.Loai === 'DauKy') o.dauKy = { ID: r.ID, SoNgay: Number(r.SoNgay) || 0, DenHetThang: r.DenHetThang == null ? 0 : Number(r.DenHetThang), Ngay: r.Ngay, LyDo: r.LyDo };
      else o.dieuChinh.push({ ID: r.ID, Loai: r.Loai, SoNgay: Number(r.SoNgay) || 0, Ngay: r.Ngay, LyDo: r.LyDo });
    });
  }
  /* Phép đã nghỉ theo tháng — CÙNG công thức với bảng lương / báo cáo "Ngày nghỉ theo năm" (soNgayNghiCuaDong). */
  const rq3 = pool.request().input('n', sql.Int, nam).input('ma', sql.NVarChar(5), MA_PHEP);
  if (opt.nhanVienId) rq3.input('nv', sql.Int, opt.nhanVienId);
  (await rq3.query(`
    SELECT cc.NhanVienID, MONTH(cc.Ngay) AS Thang, SUM(CASE WHEN ISNULL(cc.SoCong, 0) > 0 THEN cc.SoCong ELSE 1 END) AS SoNgay
    FROM ChamCongNgay cc
    WHERE YEAR(cc.Ngay) = @n AND UPPER(LTRIM(RTRIM(ISNULL(cc.MaCham, N'')))) = @ma ${opt.nhanVienId ? 'AND cc.NhanVienID = @nv' : ''}
    GROUP BY cc.NhanVienID, MONTH(cc.Ngay)`)).recordset.forEach(r => {
    const o = ra.get(r.NhanVienID); if (!o) return;
    o.pTheoThang[Number(r.Thang)] = Number(r.SoNgay) || 0;
  });
  return ra;
}
/* Quỹ của MỌI người năm `nam` tính đến tháng `denThang` (mặc định: tới hôm nay). Trả mảng đã kèm quy. */
async function quyTheoNam(pool, nam, opt) {
  opt = opt || {};
  const denThang = opt.denThang != null ? Number(opt.denThang) : denThangCua(nam, homNayVN());
  const ds = await taiThongTin(pool, nam, opt);
  const ra = [];
  ds.forEach(info => ra.push(Object.assign({}, info, { denThang, quy: tinhQuy(info, nam, denThang) })));
  return ra;
}
/* Cho BẢNG LƯƠNG tháng (nam, thang): Map NhanVienID → { conTruoc, quyDenThang, daDungTruoc } —
   quỹ cộng tới hết tháng này TRỪ phép đã nghỉ các tháng TRƯỚC (thứ tự tháng: tháng trước dùng trước). */
async function conTruocThang(pool, nam, thang) {
  const ds = await taiThongTin(pool, nam, {});
  const ra = new Map();
  ds.forEach(info => {
    const q = tinhQuy(info, nam, thang);
    let daDungTruoc = 0;
    for (let m = q.tuThang; m < thang; m++) daDungTruoc += Number(info.pTheoThang[m]) || 0;
    ra.set(info.NhanVienID, { conTruoc: Math.max(0, Math.round((q.duocHuong - daDungTruoc) * 100) / 100), quyDenThang: q.duocHuong, daDungTruoc, moc: info.moc });
  });
  return ra;
}
/* Người mà tài khoản (Users.NhanVienID = quanLyNvId) là quản lý trực tiếp. */
async function dsNguoiDuoiQuyen(pool, quanLyNvId) {
  if (!(await coCot(pool, 'NhanVien', 'QuanLyID')) || !(Number(quanLyNvId) > 0)) return [];
  return (await pool.request().input('q', sql.Int, Number(quanLyNvId)).query(`
    SELECT NhanVienID, MaNhanVien, HoTen FROM NhanVien WHERE QuanLyID = @q AND ISNULL(TrangThaiLaoDong, N'') <> N'Đã nghỉ việc' ORDER BY HoTen`)).recordset;
}

/* ============================== LỊCH ĐẦU THÁNG (chỉ báo, không sinh số) ============================== */
/* 00:15 ngày 1 hằng tháng (giờ VN): ghi log số người được cộng phép tháng này + thông báo trong phần mềm
   cho từng người có tài khoản ("Tháng m bạn được cộng 1 ngày phép, còn X"). Đầu năm nói thêm thâm niên.
   Tính bằng chính quyTheoNam — số trên thông báo luôn bằng số trên màn hình. Lỗi chỉ ghi log. */
let _task = null;
async function chayDauThang(pool, homNay) {
  const h = catNgay(homNay) || homNayVN();
  const nam = Number(h.slice(0, 4)), thang = Number(h.slice(5, 7));
  const ds = await quyTheoNam(pool, nam, { denThang: thang });
  const coTB = await coBang(pool, 'ThongBao');
  const users = coTB ? (await pool.request().query('SELECT UserID, NhanVienID FROM Users WHERE NhanVienID IS NOT NULL')).recordset : [];
  const userCua = new Map(); users.forEach(u => { if (!userCua.has(u.NhanVienID)) userCua.set(u.NhanVienID, []); userCua.get(u.NhanVienID).push(u.UserID); });
  let soCong = 0, soBao = 0;
  for (const o of ds) {
    const q = o.quy;
    const duocThang = soThangTichLuy({ moc: o.moc, nam, denThang: thang, tuThang: Math.max(q.tuThang, thang), ngayNghiViec: o.ngayNghiViec }) > 0;
    if (!duocThang) continue;
    soCong++;
    const chu = thang === 1
      ? `Quỹ phép năm ${nam}: tháng 1 được cộng ${NGAY_PHEP_MOI_THANG} ngày${q.thamNien ? ', thâm niên +' + q.thamNien + ' ngày' : ''} — hiện còn ${q.conLai} ngày. Phép năm ${nam - 1} chưa nghỉ không chuyển sang.`
      : `Tháng ${thang}/${nam} bạn được cộng ${NGAY_PHEP_MOI_THANG} ngày phép — hiện còn ${q.conLai} ngày phép năm.`;
    for (const uid of (userCua.get(o.NhanVienID) || [])) {
      try { await pool.request().input('u', sql.Int, uid).input('nd', sql.NVarChar(500), chu).query('INSERT INTO ThongBao (UserID, NoiDung) VALUES (@u, @nd)'); soBao++; } catch (e) { /* bỏ qua */ }
    }
  }
  console.log(`[phep-nam] ${h}: cộng phép tháng ${thang}/${nam} cho ${soCong} người (tính tự động, ${soBao} thông báo).`);
  return { soCong, soBao, nam, thang };
}
function batDauLich() {
  try {
    const cron = require('node-cron');
    if (_task) return _task;
    _task = cron.schedule('15 0 1 * *', async () => { try { await chayDauThang(await getPool()); } catch (e) { console.error('[phep-nam] lịch đầu tháng lỗi: ' + e.message); } }, { timezone: 'Asia/Ho_Chi_Minh' });
    console.log('[phep-nam] Lịch báo cộng phép: 00:15 ngày 1 hằng tháng (quỹ vẫn tự tính, lịch chỉ báo).');
    return _task;
  } catch (e) { console.warn('[phep-nam] không đặt được lịch: ' + e.message); return null; }
}

module.exports = {
  NGAY_PHEP_MOI_THANG, NAM_MOI_BAC_THAM_NIEN, LOAI_DIEU_CHINH, MA_PHEP,
  mocBatDau, soThangTichLuy, ngayThamNien, denThangCua, tinhQuy, tachPhep, congNgay, homNayVN,
  taiThongTin, quyTheoNam, conTruocThang, dsNguoiDuoiQuyen, chayDauThang, batDauLich, coBang, coCot
};
