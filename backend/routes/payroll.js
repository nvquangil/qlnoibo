// ================================================================
// PHAN HE TINH LUONG (PAYROLL) - v6.1 Phase 2
// ----------------------------------------------------------------
// Phase 2: Cau hinh luong (hang so, bieu thue, cong chuan), Cham cong (ket noi may
// cham cong IP/Port + tong hop + sua tay), Bang luong CONG NHAT (tinh theo dung cong
// thuc BANG LUONG cua file luong.xlsm, config-driven), xuat Excel + file chuyen khoan CK.
// Cac mo hinh luong khac (khoan may / gia cong / in theu) o Phase 3-4.
// ================================================================
const express = require('express');
const { sql, getPool } = require('../db');
const { requireAuth, requirePermission, requireChucNang, requireChucNangAny } = require('../middleware/auth');
const multer = require('multer');
const XLSX = require('xlsx');
const upload = multer({ storage: multer.memoryStorage() });   // v5.37: import file chấm công (fallback khi máy không kéo được)
/* v9.32: tạm ứng của bảng lương = TỔNG PHIẾU CHI loại 'TamUng' của tháng — xem khối ghi chú dài
   trong utils/tamUngNhanVien.js về lý do KHÔNG ghi thẳng vào BangLuongChiTiet. */
const { tongTamUngTheoThang, chiTietTamUng } = require('../utils/tamUngNhanVien');
/* v9.45: bộ tính công nhật mới, thuần túy, viết từ bảng lương THỰC TẾ T10/2026 — xem đầu file util.
   v9.55: + demKhongPhep (cột Không phép), dsNgayLamViec (số ngày của phiếu nghỉ). */
const { tinhLuongV945, gomChamCong, demKhongPhep, dsNgayLamViec, dsNgayKhongPhep, dsChuNhatTrongKhoang } = require('../utils/luongCongNhat');
/* v9.55: lịch nghỉ lễ chung + phiếu nghỉ (phép / không lương / thai sản / tai nạn) → ChamCongNgay. Xem đầu file util. */
const nghiPhep = require('../utils/nghiPhep');
/* v10.42: quỹ phép năm (1 ngày/tháng từ hết thử việc, thâm niên, đầu kỳ/thưởng HR) — phép trong quỹ trả nguyên lương CB. Xem đầu file util. */
const phepNam = require('../utils/phepNam');
/* v9.53: bảng lương công nhật TỰ TÍNH LẠI khi có biến động — cờ bẩn + tính lúc xem, xem đầu file util.
   File util nạp payroll.js MUỘN (bên trong hàm) nên không vòng lặp require. */
const bangLuongTuDong = require('../utils/bangLuongTuDong');
const sanLuongTheoLenh = require('../utils/sanLuongTheoLenh');   // v9.67: thưởng SP tự động từ lệnh SX
const chotLuong = require('../utils/chotLuong');   // v10.71: chốt từng bảng lương từng tháng (ảnh chụp + khoá nguồn)

const router = express.Router();
const nn = (v) => (v === '' || v === undefined ? null : v);

// Bo dau tieng Viet (dung cho ten nguoi nhan trong file CK - ngan hang yeu cau khong dau).
function khongDau(s) {
  return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}
const round0 = (x) => Math.round(Number(x) || 0);

async function getConfig(pool) {
  const r = (await pool.request().query('SELECT * FROM CauHinhLuong WHERE ID=1')).recordset[0];
  return r || {};
}
async function getCongChuan(pool, nam, thang) {
  const r = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
    .query('SELECT SoNgayCong FROM CongChuanThang WHERE Nam=@n AND Thang=@t')).recordset[0];
  return r ? Number(r.SoNgayCong) : 26;   // fallback 26 neu chua khai bao
}
async function getBrackets(pool) {
  return (await pool.request().query('SELECT * FROM BacThueTNCN ORDER BY Bac')).recordset;
}
// Thue TNCN theo bieu bac (MAX-of-lines: thue = TNtinhthue*suat - trudi, khong am).
function calcThueTNCN(tn, brackets) {
  if (tn <= 0 || !brackets.length) return 0;
  const b = brackets.find(x => tn > Number(x.TuMuc) && (x.DenMuc == null || tn <= Number(x.DenMuc))) || brackets[brackets.length - 1];
  return Math.max(0, round0(tn * Number(b.ThueSuat) - Number(b.TruDi)));
}

/* ================================================================
   1. CAU HINH LUONG
   ================================================================ */
router.get('/config', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'cauhinh'), async (req, res) => {
  try {
    const pool = await getPool();
    const cauHinh = await getConfig(pool);
    const bacThue = await getBrackets(pool);
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const congChuan = (await pool.request().input('n', sql.Int, nam)
      .query('SELECT Nam, Thang, SoNgayCong FROM CongChuanThang WHERE Nam=@n ORDER BY Thang')).recordset;
    res.json({ success: true, data: { cauHinh, bacThue, congChuan, nam } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

router.put('/config', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'cauhinh'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body;
    const dec = (v, d) => (nn(v) == null ? d : Number(v));
    await pool.request()
      .input('BhxhNld', sql.Decimal(5, 2), dec(b.bhxhNld, 8)).input('BhytNld', sql.Decimal(5, 2), dec(b.bhytNld, 1.5)).input('BhtnNld', sql.Decimal(5, 2), dec(b.bhtnNld, 1))
      .input('BhxhDn', sql.Decimal(5, 2), dec(b.bhxhDn, 17.5)).input('BhytDn', sql.Decimal(5, 2), dec(b.bhytDn, 3)).input('BhtnDn', sql.Decimal(5, 2), dec(b.bhtnDn, 1))
      .input('GiamTruBanThan', sql.Decimal(14, 2), dec(b.giamTruBanThan, 15500000)).input('GiamTruNPT', sql.Decimal(14, 2), dec(b.giamTruNPT, 6200000))
      .input('GioChuanNgay', sql.Decimal(4, 1), dec(b.gioChuanNgay, 8))
      .input('HsTangCaThuong', sql.Decimal(4, 2), dec(b.hsTangCaThuong, 1.5)).input('HsTangCaChuNhat', sql.Decimal(4, 2), dec(b.hsTangCaChuNhat, 2)).input('HsTangCaLeTet', sql.Decimal(4, 2), dec(b.hsTangCaLeTet, 3))
      .input('PcCaDem', sql.Decimal(4, 2), dec(b.pcCaDem, 0.3)).input('PcTangCaDem', sql.Decimal(4, 2), dec(b.pcTangCaDem, 0.2))
      .input('NgayTraLuong', sql.Int, dec(b.ngayTraLuong, 10))
      .query(`UPDATE CauHinhLuong SET BhxhNld=@BhxhNld,BhytNld=@BhytNld,BhtnNld=@BhtnNld,BhxhDn=@BhxhDn,BhytDn=@BhytDn,BhtnDn=@BhtnDn,
        GiamTruBanThan=@GiamTruBanThan,GiamTruNPT=@GiamTruNPT,GioChuanNgay=@GioChuanNgay,HsTangCaThuong=@HsTangCaThuong,
        HsTangCaChuNhat=@HsTangCaChuNhat,HsTangCaLeTet=@HsTangCaLeTet,PcCaDem=@PcCaDem,PcTangCaDem=@PcTangCaDem,
        NgayTraLuong=@NgayTraLuong,UpdatedAt=SYSDATETIME() WHERE ID=1`);
    /* v9.45: bốn tham số mới (migration_v890) — UPDATE riêng, chỉ khi cột đã có, để màn Cấu hình vẫn
       lưu được các mục cũ trên máy chưa chạy migration. Không cache kết quả probe (quy tắc coCot…V890). */
    const coV890 = (await pool.request().query("SELECT COL_LENGTH('CauHinhLuong','TruThueTNCN') AS c")).recordset[0].c != null;
    if (coV890 && (b.truThueTNCN !== undefined || b.tyLeThuViec !== undefined || b.lamTronThucLinh !== undefined || b.diMuonChamChuocPhut !== undefined)) {
      await pool.request()
        .input('TruThue', sql.Bit, b.truThueTNCN === true || b.truThueTNCN === 1 || b.truThueTNCN === '1' ? 1 : 0)
        .input('TyLeTV', sql.Decimal(5, 2), Math.min(100, Math.max(0, dec(b.tyLeThuViec, 85))))
        .input('LamTron', sql.Int, Math.max(1, Math.round(dec(b.lamTronThucLinh, 1000))))
        .input('ChamChuoc', sql.Int, Math.max(0, Math.round(dec(b.diMuonChamChuocPhut, 5))))
        .query('UPDATE CauHinhLuong SET TruThueTNCN=@TruThue, TyLeThuViec=@TyLeTV, LamTronThucLinh=@LamTron, DiMuonChamChuocPhut=@ChamChuoc, UpdatedAt=SYSDATETIME() WHERE ID=1');
    }
    /* v9.78 (migration_v904): tiền xăng hỗ trợ ĐỒNG / 1 KM. v9.79 Nguyen chốt lại xăng = đ/NGÀY trên hợp đồng
       ⇒ màn Cấu hình lương KHÔNG còn gửi `xangXeDonGiaKm`, khối dưới không bao giờ chạy. Giữ lại (không xoá cột,
       không xoá nhánh) phòng khi quay lại cách km — bỏ hẳn thì mất số đã khai. */
    const coV904 = (await pool.request().query("SELECT COL_LENGTH('CauHinhLuong','XangXeDonGiaKm') AS c")).recordset[0].c != null;
    if (coV904 && b.xangXeDonGiaKm !== undefined) {
      await pool.request().input('km', sql.Decimal(14, 2), nn(b.xangXeDonGiaKm) == null ? null : Math.max(0, Number(b.xangXeDonGiaKm)))
        .query('UPDATE CauHinhLuong SET XangXeDonGiaKm=@km, UpdatedAt=SYSDATETIME() WHERE ID=1');
    }
    await bangLuongTuDong.danhDauGanDay(pool, 'Đổi cấu hình lương');   // v9.53: tháng này + tháng trước
    res.json({ success: true, data: { coV890 } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

// Cap nhat bieu thue TNCN (thay toan bo 5 bac).
router.put('/config/bacthue', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'cauhinh'), async (req, res) => {
  try {
    const pool = await getPool();
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    await pool.request().query('DELETE FROM BacThueTNCN');
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      await pool.request().input('Bac', sql.Int, i + 1)
        .input('TuMuc', sql.Decimal(14, 2), Number(r.tuMuc) || 0)
        .input('DenMuc', sql.Decimal(14, 2), nn(r.denMuc) == null ? null : Number(r.denMuc))
        .input('ThueSuat', sql.Decimal(6, 4), Number(r.thueSuat) || 0)
        .input('TruDi', sql.Decimal(14, 2), Number(r.truDi) || 0)
        .query('INSERT INTO BacThueTNCN (Bac,TuMuc,DenMuc,ThueSuat,TruDi) VALUES (@Bac,@TuMuc,@DenMuc,@ThueSuat,@TruDi)');
    }
    await bangLuongTuDong.danhDauGanDay(pool, 'Đổi biểu thuế TNCN');   // v9.53
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

// Upsert cong chuan 1 thang.
router.put('/config/congchuan', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'cauhinh'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body;
    await pool.request().input('Nam', sql.Int, b.nam).input('Thang', sql.Int, b.thang).input('So', sql.Decimal(4, 1), Number(b.soNgayCong) || 26)
      .query(`MERGE CongChuanThang AS t USING (SELECT @Nam AS Nam,@Thang AS Thang) AS s ON t.Nam=s.Nam AND t.Thang=s.Thang
        WHEN MATCHED THEN UPDATE SET SoNgayCong=@So WHEN NOT MATCHED THEN INSERT (Nam,Thang,SoNgayCong) VALUES (@Nam,@Thang,@So);`);
    await bangLuongTuDong.danhDau(pool, b.nam, b.thang, 'Đổi công chuẩn tháng');   // v9.53
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ================================================================
   2. MAY CHAM CONG (ket noi IP/Port)
   ================================================================ */
router.get('/maychamcong', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const rows = (await pool.request().query('SELECT * FROM MayChamCong ORDER BY MayChamCongID')).recordset;
    res.json({ success: true, data: rows });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

function bindMay(reqDb, b) {
  // v5.59: Hikvision (ISAPI) mặc định cổng 80 + cần tài khoản/mật khẩu của máy; ZKTeco vẫn 4370.
  const giaoThuc = nn(b.loaiGiaoThuc) || 'ZKTeco';
  const portMacDinh = giaoThuc === 'Hikvision' ? 80 : 4370;
  reqDb.input('TenMay', sql.NVarChar, nn(b.tenMay))
    .input('DiaChiIP', sql.NVarChar, nn(b.diaChiIP))
    .input('Port', sql.Int, nn(b.port) || portMacDinh)
    .input('LoaiGiaoThuc', sql.NVarChar, giaoThuc)
    .input('ViTri', sql.NVarChar, nn(b.viTri))
    .input('TrangThai', sql.NVarChar, nn(b.trangThai) || 'Hoạt động')
    .input('GhiChu', sql.NVarChar, nn(b.ghiChu))
    .input('TenDangNhap', sql.NVarChar, nn(b.tenDangNhap))
    .input('MatKhau', sql.NVarChar, nn(b.matKhau))
    .input('DungHTTPS', sql.Bit, b.dungHTTPS ? 1 : 0);
}
router.post('/maychamcong', requireAuth, requirePermission('PAYROLL', 'create'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!nn(req.body.tenMay) || !nn(req.body.diaChiIP)) return res.status(400).json({ success: false, message: 'Thiếu Tên máy hoặc Địa chỉ IP.' });
    const reqDb = pool.request(); bindMay(reqDb, req.body);
    const r = await reqDb.query(`INSERT INTO MayChamCong (TenMay,DiaChiIP,Port,LoaiGiaoThuc,ViTri,TrangThai,GhiChu,TenDangNhap,MatKhau,DungHTTPS)
      OUTPUT INSERTED.MayChamCongID VALUES (@TenMay,@DiaChiIP,@Port,@LoaiGiaoThuc,@ViTri,@TrangThai,@GhiChu,@TenDangNhap,@MatKhau,@DungHTTPS)`);
    res.json({ success: true, data: { MayChamCongID: r.recordset[0].MayChamCongID } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.put('/maychamcong/:id', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const reqDb = pool.request().input('id', sql.Int, parseInt(req.params.id, 10)); bindMay(reqDb, req.body);
    // MatKhau: để TRỐNG khi sửa = GIỮ NGUYÊN mật khẩu cũ (không bắt gõ lại mỗi lần sửa máy).
    await reqDb.query(`UPDATE MayChamCong SET TenMay=@TenMay,DiaChiIP=@DiaChiIP,Port=@Port,LoaiGiaoThuc=@LoaiGiaoThuc,
      ViTri=@ViTri,TrangThai=@TrangThai,GhiChu=@GhiChu,TenDangNhap=@TenDangNhap,
      MatKhau=ISNULL(@MatKhau, MatKhau), DungHTTPS=@DungHTTPS WHERE MayChamCongID=@id`);
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/maychamcong/:id', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query('DELETE FROM MayChamCong WHERE MayChamCongID=@id');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* v5.59: LƯU PUNCH DÙNG CHUNG cho MỌI loại máy (ZKTeco / Hikvision).
   Nhận mảng { deviceId, when } đã chuẩn hoá; lọc theo khoảng ngày + 1 mã; chống trùng bằng
   NOT EXISTS (MayChamCongID, MaChamMay, ThoiGian). Trả về đúng shape mà giao diện đang dùng. */
// v5.60.1: đổi Date -> chuỗi 'YYYY-MM-DD HH:mm:ss' theo ĐỒNG HỒ ĐỊA PHƯƠNG (không qua UTC).
function chuoiThoiGianCucBo(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
async function luuPunches(pool, may, records, { tuNgay, denNgay, loMa }) {
  const map = new Map();
  (await pool.request().query(`SELECT NhanVienID, MaChamCong FROM NhanVien WHERE MaChamCong IS NOT NULL AND MaChamCong <> ''`)).recordset
    .forEach(r => map.set(String(r.MaChamCong).trim(), r.NhanVienID));
  let inserted = 0, filtered = 0, matched = 0, unmatched = 0;
  for (const r of records) {
    const deviceId = String(r.deviceId || '').trim();
    const when = r.when;
    if (!deviceId || !when || isNaN(when.getTime())) continue;
    if (loMa && deviceId !== loMa) continue;
    if (tuNgay && when < tuNgay) continue;
    if (denNgay && when > denNgay) continue;
    filtered++;
    const nvId = map.get(deviceId) || null;
    if (nvId) matched++; else unmatched++;
    /* v5.60.1 SỬA LỆCH 7 TIẾNG: trước đây bind sql.DateTime2 với 1 đối tượng Date -> driver mssql
       quy đổi sang UTC nên 08:40 trên máy chấm công lưu thành 01:40 => tính công/tăng ca SAI.
       Nay ghi bằng CHUỖI giờ địa phương (whenStr do máy trả, hoặc suy từ Date) -> SQL Server nhận
       đúng nguyên văn, không đổi múi giờ. */
    const thoiGianStr = r.whenStr || chuoiThoiGianCucBo(when);
    const q = await pool.request()
      .input('MayChamCongID', sql.Int, may.MayChamCongID).input('MaChamMay', sql.NVarChar, deviceId)
      .input('NhanVienID', sql.Int, nvId).input('ThoiGian', sql.NVarChar, thoiGianStr)
      .query(`INSERT INTO ChamCongRaw (MayChamCongID,MaChamMay,NhanVienID,ThoiGian,Nguon)
        SELECT @MayChamCongID,@MaChamMay,@NhanVienID,CAST(@ThoiGian AS DATETIME2),N'May'
        WHERE NOT EXISTS (SELECT 1 FROM ChamCongRaw c WHERE c.MayChamCongID=@MayChamCongID AND c.MaChamMay=@MaChamMay AND c.ThoiGian=CAST(@ThoiGian AS DATETIME2))`);
    inserted += q.rowsAffected[0];
  }
  await pool.request().input('id', sql.Int, may.MayChamCongID).query('UPDATE MayChamCong SET LanDongBoCuoi=SYSDATETIME() WHERE MayChamCongID=@id');
  return { total: records.length, filtered, inserted, matched, unmatched };
}

/* v9.49: KÉO DỮ LIỆU MỘT MÁY — tách thành hàm để LỊCH TỰ ĐỘNG (utils/lichChamCong.js) dùng chung với
   nút "Kéo dữ liệu". Ném Error có `message` người đọc được; route bọc lại thành HTTP.
   Ho tro 2 giao thuc:
   - ZKTeco   : node-zklib, cong 4370 (lazy-require de thieu thu vien khong lam hong tab khac)
   - Hikvision: ISAPI qua HTTP + Digest, cong 80 (backend/utils/hikvision.js, KHONG can cai them gi) */
async function keoDuLieuMay(pool, may, { tuNgay, denNgay, loMa } = {}) {
  if (String(may.LoaiGiaoThuc || '') === 'Hikvision') {
    const hik = require('../utils/hikvision');
    const records = await hik.layLichSuChamCong(may, { tuNgay, denNgay });
    return luuPunches(pool, may, records, { tuNgay, denNgay, loMa });
  }
  let ZKLib;
  try { ZKLib = require('node-zklib'); }
  catch (e) { throw new Error('Máy chủ chưa cài thư viện kết nối máy chấm công. Chạy: npm install node-zklib rồi thử lại.'); }
  const zk = new ZKLib(may.DiaChiIP, may.Port || 4370, 10000, 4000);
  try {
    await zk.createSocket();
    const att = await zk.getAttendances();
    try { await zk.disconnect(); } catch (_) { }
    const records = ((att && att.data) || []).map(r => ({
      deviceId: String(r.deviceUserId != null ? r.deviceUserId : (r.userId != null ? r.userId : (r.uid != null ? r.uid : ''))).trim(),
      when: r.recordTime ? new Date(r.recordTime) : (r.timestamp ? new Date(r.timestamp) : null)
    }));
    return luuPunches(pool, may, records, { tuNgay, denNgay, loMa });
  } catch (err) {
    try { await zk.disconnect(); } catch (_) { }
    throw new Error('Không kết nối được máy chấm công (' + may.DiaChiIP + ':' + (may.Port || 4370) + '): ' + err.message);
  }
}

router.post('/maychamcong/:id/keodulieu', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const may = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query('SELECT * FROM MayChamCong WHERE MayChamCongID=@id')).recordset[0];
    if (!may) return res.status(404).json({ success: false, message: 'Không tìm thấy máy chấm công.' });
    // v5.37: lọc theo khoảng thời gian tự chọn + theo 1 mã chấm công (rỗng = tất cả).
    const b = req.body || {};
    const tuNgay = b.tuNgay ? new Date(b.tuNgay + 'T00:00:00') : null;
    const denNgay = b.denNgay ? new Date(b.denNgay + 'T23:59:59') : null;
    const loMa = b.maChamCong ? String(b.maChamCong).trim() : null;
    try {
      const data = await keoDuLieuMay(pool, may, { tuNgay, denNgay, loMa });
      res.json({ success: true, data });
    } catch (err) {
      console.error('[chamcong] ', err.message);
      res.status(500).json({ success: false, message: err.message });
    }
  } catch (err) {   // v5.59: bọc ngoài — route async lỗi mà không bắt sẽ làm SẬP tiến trình (Express 4 + Node >=15)
    console.error('[chamcong] ', err);
    res.status(500).json({ success: false, message: 'Lỗi kéo dữ liệu chấm công: ' + err.message });
  }
});

/* ================================================================================================
   v9.11 — DANH SACH NHAN VIEN CHO MAN CHAM CONG

   🔴 LOI THAT Nguyen bao 2026-10-31: tai khoan `huongns` co DU quyen Quan ly nhan su + Tinh luong
   (ghi de rieng, tick het Xem/Them/Sua/Xoa) va DU het chuc nang PAYROLL, nhung bam "Tải NV từ máy"
   van bao "khong co quyen thuc hien thao tac nay". Vi man Cham cong di MUON
   `GET /api/danhmuc/nhanvien` — route cua PHAN HE DANH MUC. Tai khoan do khong duoc cap Danh muc
   (o "Ghi de rieng" cua Danh muc khong tick) nen requirePermission('DANHMUC','view') chan.

   Bat nguoi lam cham cong phai co quyen DANH MUC la sai ve nghiep vu: danh muc con chua khach hang,
   nha cung cap, ma hang, mau sac... Cham cong chi can TEN va MA cua nhan vien.

   Nen route rieng nay tra dung BON cot man cham cong dung — khong kem luong, khong kem so CCCD hay
   bat ky thong tin nhan su nhay cam nao. Cap quyen HEP HON han ban cu, khong phai noi rong.
   ⚠️ KHONG loc trang thai nghi viec: giu Y HET tap du lieu cua /api/danhmuc/nhanvien de khong lam
   mat dong nao dang hien, vi nhan vien da nghi van con ban ghi cham cong cu can doi chieu.
   ================================================================================================ */
/* v9.57: tab "Tạo giấy nghỉ phép / Nghỉ cá nhân" (chức năng 'nghiphep') cũng cần danh sách này để chọn người —
   requireChucNangAny: có MỘT trong hai chức năng là được (cùng dữ liệu, cùng cấp độ nhạy cảm). */
router.get('/nhanvien', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNangAny('PAYROLL', ['chamcong', 'nghiphep'], 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const rs = (await pool.request().query(
      'SELECT NhanVienID, MaNhanVien, HoTen, MaChamCong FROM NhanVien ORDER BY HoTen')).recordset;
    res.json({ success: true, data: rs });
  } catch (err) {
    console.error('[payroll /nhanvien] ', err.message);
    res.status(500).json({ success: false, message: 'Lỗi đọc danh sách nhân viên: ' + err.message });
  }
});

// v5.59: KIỂM TRA KẾT NỐI nhanh (chỉ Hikvision — ZKTeco dùng luôn nút "Tải NV từ máy").
// v9.11: ép kiểm 'view' — route POST này CHỈ ping máy, không ghi gì. Xem ghi chú ở middleware/auth.js.
router.post('/maychamcong/:id/test', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const may = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query('SELECT * FROM MayChamCong WHERE MayChamCongID=@id')).recordset[0];
    if (!may) return res.status(404).json({ success: false, message: 'Không tìm thấy máy chấm công.' });
    if (String(may.LoaiGiaoThuc || '') !== 'Hikvision') {
      return res.status(400).json({ success: false, message: 'Nút kiểm tra này dành cho máy Hikvision. Với máy ZKTeco hãy bấm "Tải NV từ máy".' });
    }
    const hik = require('../utils/hikvision');
    const r = await hik.kiemTraKetNoi(may);
    res.json({ success: true, data: r });
  } catch (err) {
    console.error('[chamcong-test] ', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// v5.37: "Tải nhân viên từ máy" (getUsers) - lấy danh sách người đã đăng ký trên máy để MAP sang NhanVien.
/* v9.11 — ÉP 'view'. Route CHỈ ĐỌC máy, không ghi một dòng nào, và đã khai requirePermission
   (...,'view') — nhưng requireChucNang suy hành động TỪ HTTP METHOD, POST => 'edit', nên người chỉ
   được XEM tab Chấm công bị chặn. Ép 'view' cho khớp đúng việc route làm.
   Việc GHI nằm ở route /maychamcong/mapnhanvien bên dưới — chỗ đó mới đáng đòi quyền sửa.
   ⚠️ ĐỪNG nhầm: đây là một lỗi thiết kế TÌM THẤY DỌC ĐƯỜNG, **KHÔNG** phải nguyên nhân ca
   "Tải NV từ máy" của Nguyen (2026-10-31). Thủ phạm ca đó là màn Chấm công đi mượn
   `GET /api/danhmuc/nhanvien` — xem ghi chú dài ở route `GET /nhanvien` phía trên. Lỗi ở route này
   còn bị `catch` rỗng của frontend nuốt, không bao giờ hiện ra màn hình. */
router.post('/maychamcong/:id/nhanvien-tumay', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong', 'view'), async (req, res) => {
  const pool = await getPool();
  const may = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query('SELECT * FROM MayChamCong WHERE MayChamCongID=@id')).recordset[0];
  if (!may) return res.status(404).json({ success: false, message: 'Không tìm thấy máy chấm công.' });
  // v5.59: máy Hikvision lấy danh sách qua ISAPI (UserInfo/Search) — trả cùng shape {enrollId, ten}.
  if (String(may.LoaiGiaoThuc || '') === 'Hikvision') {
    try {
      const hik = require('../utils/hikvision');
      const ds = await hik.layDanhSachNhanVien(may);
      return res.json({ success: true, data: ds.map(x => ({ enrollId: x.maChamCong, ten: x.tenTrenMay })) });
    } catch (err) {
      console.error('[chamcong-hik getUsers] ', err.message);
      return res.status(500).json({ success: false, message: err.message });
    }
  }
  let ZKLib; try { ZKLib = require('node-zklib'); } catch (e) { return res.status(500).json({ success: false, message: 'Máy chủ chưa cài node-zklib. Chạy: npm install node-zklib.' }); }
  const zk = new ZKLib(may.DiaChiIP, may.Port || 4370, 10000, 4000);
  try {
    await zk.createSocket();
    const u = await zk.getUsers();
    try { await zk.disconnect(); } catch (_) { }
    const list = ((u && u.data) || []).map(x => ({ enrollId: String(x.userId != null ? x.userId : (x.uid != null ? x.uid : '')).trim(), ten: x.name || '' })).filter(x => x.enrollId);
    res.json({ success: true, data: list });
  } catch (err) {
    try { await zk.disconnect(); } catch (_) { }
    console.error('[chamcong getUsers] ', err.message);
    res.status(500).json({ success: false, message: 'Không lấy được nhân viên từ máy (' + may.DiaChiIP + ':' + (may.Port || 4370) + '): ' + err.message });
  }
});
// Lưu map enroll-id (máy) -> NhanVien.MaChamCong. body {maps:[{nhanVienId, maChamCong}]}. Đây là phần khắc phục
// lỗi "kéo được nhưng không map ai" - trước đây NhanVien.MaChamCong không có đường ghi.
router.post('/maychamcong/mapnhanvien', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const maps = Array.isArray(req.body.maps) ? req.body.maps : [];
    let n = 0;
    let backfilled = 0;
    for (const m of maps) {
      if (!m.nhanVienId) continue;
      const maNorm = m.maChamCong != null && String(m.maChamCong).trim() !== '' ? String(m.maChamCong).trim() : null;
      await pool.request().input('nv', sql.Int, m.nhanVienId).input('ma', sql.NVarChar, maNorm)
        .query('UPDATE NhanVien SET MaChamCong=@ma WHERE NhanVienID=@nv');
      // v5.37.1: gán LẠI các bản ghi ĐÃ KÉO trước đó (NhanVienID null) theo mã này → dùng được ngay, không phải kéo lại.
      if (maNorm) {
        const q = await pool.request().input('nv', sql.Int, m.nhanVienId).input('ma', sql.NVarChar, maNorm)
          .query('UPDATE ChamCongRaw SET NhanVienID=@nv WHERE MaChamMay=@ma AND (NhanVienID IS NULL OR NhanVienID <> @nv)');
        backfilled += q.rowsAffected[0];
      }
      n++;
    }
    res.json({ success: true, data: { updated: n, backfilled } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
// v5.37.1: danh sách MÃ chấm công ĐÃ KÉO VỀ (distinct từ ChamCongRaw) + số lần + khoảng ngày + NV đang gán -
// để HIỂN THỊ kiểm tra + gán (không phụ thuộc getUsers - nhiều máy trả rỗng).
router.get('/maychamcong/:id/machamcong-list', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  const pool = await getPool();
  const rows = (await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).query(`
    SELECT r.MaChamMay, COUNT(*) AS SoLan, MIN(r.ThoiGian) AS TuNgay, MAX(r.ThoiGian) AS DenNgay,
           MAX(nvm.NhanVienID) AS NhanVienID, MAX(nvm.HoTen) AS HoTen
    FROM ChamCongRaw r
    LEFT JOIN NhanVien nvm ON nvm.MaChamCong = r.MaChamMay
    WHERE r.MayChamCongID = @id
    GROUP BY r.MaChamMay
    ORDER BY COUNT(*) DESC`)).recordset;
  res.json({ success: true, data: rows });
});
// v5.37.2: chi tiết chấm công ĐÃ KÉO theo tháng - mỗi NV (hoặc mã chưa gán) / mỗi ngày: giờ VÀO (min) / giờ RA (max) / số lần.
router.get('/chamcong/chitiet', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const rows = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT CAST(r.ThoiGian AS DATE) AS Ngay, r.MaChamMay, nv.MaNhanVien, nv.HoTen,
             CONVERT(varchar(5), MIN(r.ThoiGian), 108) AS GioVao,
             CONVERT(varchar(5), MAX(r.ThoiGian), 108) AS GioRa, COUNT(*) AS SoLan
      FROM ChamCongRaw r
      LEFT JOIN NhanVien nv ON nv.NhanVienID = r.NhanVienID
      WHERE YEAR(r.ThoiGian) = @n AND MONTH(r.ThoiGian) = @t
      GROUP BY CAST(r.ThoiGian AS DATE), r.MaChamMay, nv.MaNhanVien, nv.HoTen
      ORDER BY CAST(r.ThoiGian AS DATE) DESC, nv.HoTen`)).recordset;
    res.json({ success: true, data: rows });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
// v5.37: "Tải lên" file chấm công (Excel) - fallback khi máy không kéo được. Cột: MaChamCong | ThoiGian.
router.post('/chamcong/import', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Chưa chọn file.' });
    const wb = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const pool = await getPool();
    const map = new Map();
    (await pool.request().query(`SELECT NhanVienID, MaChamCong FROM NhanVien WHERE MaChamCong IS NOT NULL AND MaChamCong <> ''`)).recordset
      .forEach(r => map.set(String(r.MaChamCong).trim(), r.NhanVienID));
    let inserted = 0, skipped = 0;
    for (const r of rows) {
      const deviceId = String(r.MaChamCong != null ? r.MaChamCong : (r['Mã chấm công'] != null ? r['Mã chấm công'] : '')).trim();
      const rawT = r.ThoiGian != null && r.ThoiGian !== '' ? r.ThoiGian : (r['Thời gian'] != null ? r['Thời gian'] : '');
      const when = rawT instanceof Date ? rawT : (rawT ? new Date(rawT) : null);
      if (!deviceId || !when || isNaN(when.getTime())) { skipped++; continue; }
      const nvId = map.get(deviceId) || null;
      // v5.60.1: ghi bằng chuỗi giờ địa phương (giống nhánh kéo từ máy) — tránh lệch 7 tiếng do quy đổi UTC.
      const q = await pool.request().input('MaChamMay', sql.NVarChar, deviceId).input('NhanVienID', sql.Int, nvId)
        .input('ThoiGian', sql.NVarChar, chuoiThoiGianCucBo(when))
        .query(`INSERT INTO ChamCongRaw (MayChamCongID,MaChamMay,NhanVienID,ThoiGian,Nguon)
          SELECT NULL,@MaChamMay,@NhanVienID,CAST(@ThoiGian AS DATETIME2),N'Import'
          WHERE NOT EXISTS (SELECT 1 FROM ChamCongRaw c WHERE c.MaChamMay=@MaChamMay AND c.ThoiGian=CAST(@ThoiGian AS DATETIME2) AND c.Nguon=N'Import')`);
      inserted += q.rowsAffected[0];
    }
    res.json({ success: true, data: { total: rows.length, inserted, skipped } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi import: ' + err.message }); }
});
// v5.38: file mẫu Excel để điền chấm công rồi tải lên (cột Mã chấm công, Thời gian).
router.get('/chamcong/template', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), (req, res) => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([['Mã chấm công', 'Thời gian'], ['5', '2026-07-01 07:55'], ['5', '2026-07-01 17:05']]);
  XLSX.utils.book_append_sheet(wb, ws, 'ChamCong');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="Mau_ChamCong.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

/* ================================================================================================
   3. CHAM CONG NGAY — CAI DAT + TONG HOP THEO GIO VAO/RA/TANG CA (v5.60)
   ================================================================================================ */
const CC_KEY = 'CHAM_CONG';
const CC_DEFAULT = {
  gioVao: '08:00',            // giờ vào chuẩn
  gioRa: '17:00',             // giờ ra chuẩn
  nghiTruaTu: '12:00',        // nghỉ trưa (trừ khỏi giờ làm) — để trống 2 ô này = không trừ
  nghiTruaDen: '13:00',
  soGioMotCong: 8,            // làm đủ bao nhiêu giờ = 1 công
  // v5.60.1: MẶC ĐỊNH = 0 (chia ĐÚNG theo giờ, vd 7.33/8 = 0.92 công). Trước đây mặc định 0.5 làm
  // người làm 7.33 giờ chỉ được 0.5 công — sai tinh thần "chia ra số tiếng nếu không đủ 1 công".
  lamTronCong: 0,             // 0 = không làm tròn; 0.25 / 0.5 = làm tròn xuống theo mức đó
  toiThieuTinhCongPhut: 30,   // làm dưới mức này thì tính 0 công
  otBatDauSauPhut: 30,        // chỉ tính tăng ca khi làm quá giờ ra ít nhất bấy nhiêu phút
  otLamTronGio: 0.5,          // làm tròn xuống tăng ca theo 0.5 giờ
  otToiDaGioNgay: 6,          // chặn trên, tránh 1 lần quét sai làm tăng ca vô lý
  tinhOtTruocGioVao: false,   // có tính tăng ca phần đến sớm trước giờ vào không
  ngayLe: []                  // ['2026-09-02', ...] -> giờ ngoài giờ chuẩn tính vào cột LỄ/TẾT
};
async function getCauHinhChamCong(pool) {
  try {
    const r = (await pool.request().input('k', sql.NVarChar, CC_KEY)
      .query('SELECT GiaTri FROM CauHinh WHERE Khoa=@k')).recordset[0];
    const saved = r && r.GiaTri ? JSON.parse(r.GiaTri) : {};
    const cfg = Object.assign({}, CC_DEFAULT, saved);
    if (!Array.isArray(cfg.ngayLe)) cfg.ngayLe = [];
    /* v9.55: ngày lễ nay quản lý ở bảng NgayLeChung (nút 📅 Lịch nghỉ lễ). Hợp nhất với ô cũ để tổng hợp /
       OT lễ / không phép đều nhìn MỘT danh sách; lần đầu bảng trống thì ô cũ được chép sang (xem util). */
    cfg.ngayLe = (await nghiPhep.dongBoNgayLe(pool, cfg.ngayLe)).ds;
    return cfg;
  } catch (e) { return Object.assign({}, CC_DEFAULT); }
}

/* ================================================================================================
   v8.00 — NHOM CHAM CONG (migration_v700).

   Truoc v8.00 ca cong ty dung MOT bo gio vao/ra. Xuong nhieu ca => ai lech ca thi SO CONG sai,
   phai sua tay tung ngay.

   THU TU UU TIEN:   CC_DEFAULT  <-  cau hinh CHUNG  <-  cau hinh NHOM
   Nhom chi khai nhung gi KHAC (thuong la gioVao/gioRa); o de trong roi ve cau hinh chung.
   Nhan vien CHUA gan nhom -> dung y nguyen cau hinh chung (du lieu dang chay khong doi hanh vi).

   ⚠️ ngayLe LAY TU CAU HINH CHUNG, nhom KHONG duoc ghi de — le la le chung ca cong ty. Neu de nhom
   ghi de thi mot nhom quen khai ngayLe la ngay le cua ho thanh ngay thuong, tang ca tinh sai bac.

   ⚠️ Ham do cot co CACHE theo tien trinh (__coCotNhomCC). Chay migration_v700 SAU khi pm2 da chay
   thi phai pm2 restart, khong thi cache giu `false` va tinh nang an sach khong bao loi. Da vo dung
   nhu vay o v7.95/v7.98.
   ================================================================================================ */
let __coCotNhomCC = null;
async function coBangNhomChamCong(pool) {
  if (__coCotNhomCC === null) {
    try {
      const r = (await pool.request().query(
        "SELECT OBJECT_ID('NhomChamCong') AS b, COL_LENGTH('NhanVien','NhomChamCongID') AS c")).recordset[0] || {};
      __coCotNhomCC = r.b != null && r.c != null;
    } catch (e) { __coCotNhomCC = false; }
  }
  return __coCotNhomCC;
}
/* Gop 1 cau hinh nhom len tren cau hinh chung. Chi nhan cac o CO GIA TRI THAT cua nhom:
   '' / null / undefined deu coi la "khong khai" -> giu cua chung.
   Rieng nghiTruaTu/nghiTruaDen: chuoi rong LA MOT LUA CHON CO NGHIA ("khong tru nghi trua"), nen
   phai phan biet '' voi undefined -> dung hasOwnProperty, cung cach da lam cho TenHoaDon (v7.46). */
function gopCfgNhom(cfgChung, jsonNhom) {
  let n = {};
  try { n = jsonNhom ? JSON.parse(jsonNhom) : {}; } catch (e) { n = {}; }
  const ra = Object.assign({}, cfgChung);
  const coKhai = (k) => Object.prototype.hasOwnProperty.call(n, k) && n[k] !== null && n[k] !== undefined;
  ['gioVao', 'gioRa'].forEach(k => { if (coKhai(k) && String(n[k]).trim() !== '') ra[k] = n[k]; });
  ['nghiTruaTu', 'nghiTruaDen'].forEach(k => { if (coKhai(k)) ra[k] = n[k]; });
  ['soGioMotCong', 'lamTronCong', 'toiThieuTinhCongPhut', 'otBatDauSauPhut', 'otLamTronGio', 'otToiDaGioNgay']
    .forEach(k => { if (coKhai(k) && String(n[k]).trim() !== '' && !isNaN(Number(n[k]))) ra[k] = Number(n[k]); });
  if (coKhai('tinhOtTruocGioVao')) ra.tinhOtTruocGioVao = !!n.tinhOtTruocGioVao;
  ra.ngayLe = Array.isArray(cfgChung.ngayLe) ? cfgChung.ngayLe : [];   // LUON tu cau hinh chung
  return ra;
}
/* Tra { chung, theoNhanVien: Map(NhanVienID -> cfg) }.
   Chi nap MOT lan cho ca thang roi tra cuu trong vong lap tong hop — khong goi CSDL trong vong lap. */
async function getCfgChamCongTheoNhom(pool) {
  const chung = await getCauHinhChamCong(pool);
  const theoNhanVien = new Map();
  if (!await coBangNhomChamCong(pool)) return { chung, theoNhanVien };
  try {
    const rs = (await pool.request().query(`
      SELECT nv.NhanVienID, n.CauHinh
      FROM NhanVien nv
      JOIN NhomChamCong n ON n.NhomID = nv.NhomChamCongID`)).recordset;
    const capTheoJson = new Map();   // gop 1 lan cho moi nhom, khong gop lai cho tung nguoi
    rs.forEach(r => {
      const khoa = r.CauHinh == null ? '' : String(r.CauHinh);
      if (!capTheoJson.has(khoa)) capTheoJson.set(khoa, gopCfgNhom(chung, r.CauHinh));
      theoNhanVien.set(r.NhanVienID, capTheoJson.get(khoa));
    });
  } catch (e) {
    console.warn('[payroll getCfgChamCongTheoNhom] khong doc duoc nhom:', e.message);
  }
  return { chung, theoNhanVien };
}
// 'HH:mm' -> số phút từ 0h. Trả null nếu rỗng/không hợp lệ.
function phutTuGio(s) {
  if (s == null || s === '') return null;
  const m = String(s).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]), p = Number(m[2]);
  if (isNaN(h) || isNaN(p)) return null;
  return h * 60 + p;
}
const phanGiao = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));   // phút giao nhau
const lamTronXuong = (v, buoc) => (buoc > 0 ? Math.floor(v / buoc) * buoc : v);

/* TÍNH CÔNG 1 NGÀY từ giờ vào/ra thực tế.
   - Công: chỉ tính phần giờ NẰM TRONG khung chuẩn (gioVao→gioRa), TRỪ nghỉ trưa.
     Đủ soGioMotCong = 1 công; thiếu thì chia theo tỉ lệ giờ (làm tròn xuống theo lamTronCong).
   - Tăng ca: phần làm SAU giờ ra (và trước giờ vào nếu bật), phải vượt ngưỡng otBatDauSauPhut.
     Ngày Lễ -> cột LeTet; Chủ nhật -> ChuNhat; còn lại -> Thuong.
   Trả { soCong, soGioLam, otThuong, otChuNhat, otLeTet, maCham }. */
function tinhCongMotNgay(cfg, ngayStr, gioVaoStr, gioRaStr) {
  const vao = phutTuGio(gioVaoStr), ra = phutTuGio(gioRaStr);
  const kq = { soCong: 0, soGioLam: 0, otThuong: 0, otChuNhat: 0, otLeTet: 0, maCham: 'KL' };
  if (vao == null || ra == null || ra <= vao) {
    // Chỉ có 1 lần quét (vào = ra) -> KHÔNG đủ căn cứ tính công, để 0 và đánh dấu để người dùng sửa tay.
    kq.maCham = (vao != null) ? 'x?' : 'KL';
    return kq;
  }
  const cVao = phutTuGio(cfg.gioVao) != null ? phutTuGio(cfg.gioVao) : 480;
  const cRa = phutTuGio(cfg.gioRa) != null ? phutTuGio(cfg.gioRa) : 1020;
  const tTu = phutTuGio(cfg.nghiTruaTu), tDen = phutTuGio(cfg.nghiTruaDen);

  // ---- giờ làm trong khung chuẩn ----
  let phutChuan = phanGiao(vao, ra, cVao, cRa);
  if (tTu != null && tDen != null && tDen > tTu) {
    phutChuan -= phanGiao(Math.max(vao, cVao), Math.min(ra, cRa), tTu, tDen);
  }
  phutChuan = Math.max(0, phutChuan);
  kq.soGioLam = Math.round((phutChuan / 60) * 100) / 100;

  const soGioMotCong = Number(cfg.soGioMotCong) > 0 ? Number(cfg.soGioMotCong) : 8;
  if (phutChuan < (Number(cfg.toiThieuTinhCongPhut) || 0)) {
    kq.soCong = 0;
  } else if (phutChuan / 60 >= soGioMotCong) {
    kq.soCong = 1;
  } else {
    const tho = (phutChuan / 60) / soGioMotCong;                       // vd 4h/8h = 0.5 công
    const buoc = Number(cfg.lamTronCong) || 0;
    kq.soCong = buoc > 0 ? lamTronXuong(tho, buoc) : Math.round(tho * 100) / 100;
  }

  // ---- tăng ca ----
  const nguong = Number(cfg.otBatDauSauPhut) || 0;
  let otPhut = 0;
  const sau = Math.max(0, ra - cRa);
  if (sau >= nguong) otPhut += sau;
  if (cfg.tinhOtTruocGioVao) {
    const truoc = Math.max(0, cVao - vao);
    if (truoc >= nguong) otPhut += truoc;
  }
  let otGio = lamTronXuong(otPhut / 60, Number(cfg.otLamTronGio) || 0);
  const capOt = Number(cfg.otToiDaGioNgay) > 0 ? Number(cfg.otToiDaGioNgay) : 24;
  otGio = Math.min(otGio, capOt);
  otGio = Math.round(otGio * 100) / 100;

  if (otGio > 0) {
    const laLe = (cfg.ngayLe || []).map(String).indexOf(String(ngayStr).slice(0, 10)) !== -1;
    const thu = new Date(String(ngayStr).slice(0, 10) + 'T00:00:00').getDay();   // 0 = Chủ nhật
    if (laLe) kq.otLeTet = otGio;
    else if (thu === 0) kq.otChuNhat = otGio;
    else kq.otThuong = otGio;
  }
  if (kq.soCong >= 1) kq.maCham = 'x';
  else if (kq.soCong > 0) kq.maCham = 'x';
  else if (otGio > 0) kq.maCham = 'x';
  return kq;
}

// XEM/LƯU cài đặt chấm công
router.get('/chamcong/cauhinh', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nhomId = req.query.nhomId ? parseInt(req.query.nhomId, 10) : null;
    if (!nhomId) return res.json({ success: true, data: await getCauHinhChamCong(pool) });
    /* v8.00: cau hinh cua MOT NHOM. Tra ve ban DA GOP (chung + nhom) chu khong tra ban tho cua nhom.
       Ly do: form khai gio dien san tu day, nen nhung gi Nguyen NHIN THAY chinh la nhung gi se duoc
       luu. Tra ban tho thi o nao nhom chua khai se hien mac dinh CC_DEFAULT (vd 8 gio/cong) trong
       khi cong ty dang dat 7.5 — bam Luu la am tham doi 7.5 thanh 8 cho nhom do. */
    if (!await coBangNhomChamCong(pool)) {
      return res.status(400).json({ success: false, message: 'Chưa chạy database/migration_v700.sql — chưa dùng được Nhóm chấm công.' });
    }
    const r = (await pool.request().input('id', sql.Int, nhomId)
      .query('SELECT NhomID, TenNhom, CauHinh FROM NhomChamCong WHERE NhomID=@id')).recordset[0];
    if (!r) return res.status(404).json({ success: false, message: 'Không tìm thấy nhóm chấm công.' });
    const chung = await getCauHinhChamCong(pool);
    res.json({ success: true, data: gopCfgNhom(chung, r.CauHinh), nhom: { NhomID: r.NhomID, TenNhom: r.TenNhom }, daKhaiRieng: r.CauHinh != null });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ================================================================================================
   v8.00 — NHOM CHAM CONG: danh muc + gan nhan vien.

   ⚠️ CAC ROUTE NAY PHAI DUNG TRUOC `/chamcong/:nhanVienId` (dat o phia duoi file). `/chamcong/nhom`
   va `/chamcong/:nhanVienId` DEU LA 2 DOAN => neu route co tham so dung truoc thi Express hieu
   "nhom" la mot nhanVienId va tra ve bang cham cong rong. Dung loi `/nhanvien/template` chet tu
   v5.38 (xem HUONG_DAN_CAI_DAT.md).
   ================================================================================================ */
async function chanChuaCoNhom(pool, res) {
  if (await coBangNhomChamCong(pool)) return false;
  res.status(400).json({ success: false, message: 'Chưa chạy database/migration_v700.sql — chưa dùng được Nhóm chấm công.' });
  return true;
}
router.get('/chamcong/nhom', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (await chanChuaCoNhom(pool, res)) return;
    const rows = (await pool.request().query(`
      SELECT n.NhomID, n.TenNhom, n.GhiChu, n.CauHinh,
             (SELECT COUNT(*) FROM NhanVien nv WHERE nv.NhomChamCongID = n.NhomID) AS SoNhanVien
      FROM NhomChamCong n ORDER BY n.TenNhom`)).recordset;
    /* Tra kem gio dang ap dung THAT (da gop) de danh sach nhin la biet nhom nao dang chay gio nao,
       khong phai mo tung nhom ra xem. */
    const chung = await getCauHinhChamCong(pool);
    const data = rows.map(r => {
      const c = gopCfgNhom(chung, r.CauHinh);
      return {
        NhomID: r.NhomID, TenNhom: r.TenNhom, GhiChu: r.GhiChu, SoNhanVien: r.SoNhanVien,
        DaKhaiRieng: r.CauHinh != null, GioVao: c.gioVao, GioRa: c.gioRa
      };
    });
    res.json({ success: true, data, cauHinhChung: { gioVao: chung.gioVao, gioRa: chung.gioRa } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.post('/chamcong/nhom', requireAuth, requirePermission('PAYROLL', 'create'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (await chanChuaCoNhom(pool, res)) return;
    const ten = String((req.body || {}).tenNhom || '').trim();
    if (!ten) return res.status(400).json({ success: false, message: 'Nhập tên nhóm.' });
    const r = await pool.request().input('t', sql.NVarChar, ten.slice(0, 100))
      .input('g', sql.NVarChar, nn((req.body || {}).ghiChu))
      .query(`INSERT INTO NhomChamCong (TenNhom, GhiChu) OUTPUT INSERTED.NhomID VALUES (@t, @g)`);
    res.json({ success: true, data: { NhomID: (r.recordset[0] || {}).NhomID } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.put('/chamcong/nhom/:id', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (await chanChuaCoNhom(pool, res)) return;
    const ten = String((req.body || {}).tenNhom || '').trim();
    if (!ten) return res.status(400).json({ success: false, message: 'Nhập tên nhóm.' });
    await pool.request().input('id', sql.Int, req.params.id).input('t', sql.NVarChar, ten.slice(0, 100))
      .input('g', sql.NVarChar, nn((req.body || {}).ghiChu))
      .query('UPDATE NhomChamCong SET TenNhom=@t, GhiChu=@g WHERE NhomID=@id');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/chamcong/nhom/:id', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (await chanChuaCoNhom(pool, res)) return;
    /* Go nhan vien ra khoi nhom TRUOC roi moi xoa nhom: FK chan xoa, va quan trong hon la KHONG
       duoc xoa nguoi chi vi xoa nhom. Nguoi ve NULL = tinh theo cau hinh chung. */
    const g = await pool.request().input('id', sql.Int, req.params.id)
      .query('UPDATE NhanVien SET NhomChamCongID = NULL WHERE NhomChamCongID=@id');
    await pool.request().input('id', sql.Int, req.params.id)
      .query('DELETE FROM NhomChamCong WHERE NhomID=@id');
    res.json({ success: true, data: { goRaKhoiNhom: g.rowsAffected[0] } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* Danh sach nhan vien de TICH CHON vao nhom. Tra ca nguoi dang thuoc nhom KHAC (kem ten nhom do) de
   Nguyen thay ro minh dang keo nguoi tu nhom nao sang — mot nguoi chi thuoc DUNG MOT nhom. */
router.get('/chamcong/nhom/:id/nhanvien', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (await chanChuaCoNhom(pool, res)) return;
    const rows = (await pool.request().input('id', sql.Int, req.params.id).query(`
      SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, bp.TenBoPhan,
             nv.NhomChamCongID, n.TenNhom AS TenNhomHienTai,
             CASE WHEN nv.NhomChamCongID = @id THEN 1 ELSE 0 END AS DangThuocNhomNay
      FROM NhanVien nv
      LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      LEFT JOIN NhomChamCong n ON n.NhomID = nv.NhomChamCongID
      WHERE nv.TrangThaiLaoDong <> N'Đã nghỉ việc'
      ORDER BY nv.HoTen`)).recordset;
    res.json({ success: true, data: rows });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.post('/chamcong/nhom/:id/nhanvien', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (await chanChuaCoNhom(pool, res)) return;
    const nhomId = parseInt(req.params.id, 10);
    const ids = Array.isArray((req.body || {}).nhanVienIds)
      ? req.body.nhanVienIds.map(x => parseInt(x, 10)).filter(x => x > 0) : [];
    /* Ghi de TRON BO thanh vien cua nhom nay: bo tich ai la nguoi do ve NULL (theo cau hinh chung).
       Lam 2 buoc trong 1 transaction — nua duong la co nguoi khong thuoc nhom nao ma cung khong con
       o nhom cu, so cong thang do tinh sai ma khong ai biet. */
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      await new sql.Request(tx).input('id', sql.Int, nhomId)
        .query('UPDATE NhanVien SET NhomChamCongID = NULL WHERE NhomChamCongID=@id');
      for (const nv of ids) {
        await new sql.Request(tx).input('nv', sql.Int, nv).input('id', sql.Int, nhomId)
          .query('UPDATE NhanVien SET NhomChamCongID=@id WHERE NhanVienID=@nv');
      }
      await tx.commit();
    } catch (e) { await tx.rollback(); throw e; }
    res.json({ success: true, data: { soNguoi: ids.length } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.post('/chamcong/cauhinh', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    /* v8.00: `nhomId` co thi luu vao NhomChamCong.CauHinh, khong co thi luu cau hinh CHUNG nhu cu.
       MOT form phuc vu ca hai (frontend goi lai dung openCauHinhChamCong) — khong viet ban thu hai,
       kheo hai ban troi khoi nhau. */
    const nhomId = b.nhomId ? parseInt(b.nhomId, 10) : null;
    if (nhomId && await chanChuaCoNhom(pool, res)) return;
    /* Goc de roi ve khi mot o khong hop le: luu cho NHOM thi goc la cau hinh CONG TY (khong phai
       CC_DEFAULT) — nhom la ban chinh sua tren nen cong ty, khong phai bat dau lai tu mac dinh nha
       may. Luu cau hinh chung thi goc van la CC_DEFAULT, giu nguyen hanh vi truoc v8.00. */
    const goc = nhomId ? await getCauHinhChamCong(pool) : CC_DEFAULT;
    const soDuong = (v, mac) => { const n = Number(v); return isNaN(n) || n < 0 ? mac : n; };
    const gio = (v, mac) => (phutTuGio(v) != null ? String(v).trim().slice(0, 5) : mac);
    const cfg = {
      gioVao: gio(b.gioVao, goc.gioVao),
      gioRa: gio(b.gioRa, goc.gioRa),
      nghiTruaTu: b.nghiTruaTu === '' ? '' : gio(b.nghiTruaTu, goc.nghiTruaTu),
      nghiTruaDen: b.nghiTruaDen === '' ? '' : gio(b.nghiTruaDen, goc.nghiTruaDen),
      soGioMotCong: soDuong(b.soGioMotCong, goc.soGioMotCong) || 8,
      lamTronCong: soDuong(b.lamTronCong, goc.lamTronCong),
      toiThieuTinhCongPhut: soDuong(b.toiThieuTinhCongPhut, goc.toiThieuTinhCongPhut),
      otBatDauSauPhut: soDuong(b.otBatDauSauPhut, goc.otBatDauSauPhut),
      otLamTronGio: soDuong(b.otLamTronGio, goc.otLamTronGio),
      otToiDaGioNgay: soDuong(b.otToiDaGioNgay, goc.otToiDaGioNgay),
      tinhOtTruocGioVao: !!b.tinhOtTruocGioVao,
      /* v9.55: form không còn ô ngày lễ (chuyển sang 📅 Lịch nghỉ lễ). Client KHÔNG gửi / gửi rỗng ⇒ GIỮ danh sách đang
         có, kẻo máy chưa chạy migration_v892 mà lưu cài đặt một lần là mất sạch ngày lễ đã gõ. */
      ngayLe: Array.isArray(b.ngayLe) && b.ngayLe.length
        ? b.ngayLe.map(x => String(x).slice(0, 10)).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x))
        : (nhomId ? [] : (await getCauHinhChamCong(pool)).ngayLe)
    };
    if (phutTuGio(cfg.gioRa) <= phutTuGio(cfg.gioVao)) {
      return res.status(400).json({ success: false, message: 'Giờ ra phải sau giờ vào.' });
    }
    const json = JSON.stringify(cfg);
    if (nhomId) {
      /* ngayLe KHONG luu o nhom: le la le chung ca cong ty (xem gopCfgNhom — no luon lay ngayLe cua
         cau hinh chung). Luu vao day chi lam nguoi doc CSDL sau nay tuong nhom co ngay le rieng. */
      const cfgNhom = Object.assign({}, cfg); delete cfgNhom.ngayLe;
      const r = await pool.request().input('id', sql.Int, nhomId)
        .input('v', sql.NVarChar(sql.MAX), JSON.stringify(cfgNhom))
        .query('UPDATE NhomChamCong SET CauHinh=@v WHERE NhomID=@id');
      if (!r.rowsAffected[0]) return res.status(404).json({ success: false, message: 'Không tìm thấy nhóm chấm công.' });
      return res.json({ success: true, data: cfg, nhomId });
    }
    const up = await pool.request().input('k', sql.NVarChar, CC_KEY).input('v', sql.NVarChar(sql.MAX), json)
      .query('UPDATE CauHinh SET GiaTri=@v, UpdatedAt=SYSDATETIME() WHERE Khoa=@k');
    if (!up.rowsAffected[0]) {
      await pool.request().input('k', sql.NVarChar, CC_KEY).input('v', sql.NVarChar(sql.MAX), json)
        .query('INSERT INTO CauHinh (Khoa, GiaTri, UpdatedAt) VALUES (@k, @v, SYSDATETIME())');
    }
    res.json({ success: true, data: cfg });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ================================================================================================
   v9.49 — KÉO CHẤM CÔNG TỰ ĐỘNG THEO GIỜ (Nguyen 13/11: "phần tải về chấm công từ máy chấm công cho
   tải tự động vào 1 thời gian cài đặt").
   Cấu hình ở CauHinh khóa CHAM_CONG_TU_DONG: { bat, gioChay 'HH:mm', soNgayLui, tongHop }.
   Lịch thật nằm ở utils/lichChamCong.js (node-cron, cùng khuôn lichSaoLuu). Ở đây: đọc/ghi cấu hình,
   trạng thái lần chạy cuối, và nút "Chạy ngay" (chạy đúng hàm lịch gọi — thử được không phải chờ giờ).
   ================================================================================================ */
const CCTD_KEY = 'CHAM_CONG_TU_DONG';
const CCTD_DEFAULT = { bat: false, gioChay: '23:30', soNgayLui: 3, tongHop: true };
async function getCauHinhChamCongTuDong(pool) {
  try {
    const r = (await pool.request().input('k', sql.NVarChar, CCTD_KEY).query('SELECT GiaTri FROM CauHinh WHERE Khoa=@k')).recordset[0];
    return Object.assign({}, CCTD_DEFAULT, r && r.GiaTri ? JSON.parse(r.GiaTri) : {});
  } catch (e) { return Object.assign({}, CCTD_DEFAULT); }
}
router.get('/chamcong/tudong', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const lich = require('../utils/lichChamCong');
    res.json({ success: true, data: { cauHinh: await getCauHinhChamCongTuDong(pool), lich: lich.trangThai() } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.post('/chamcong/tudong', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    const gioChay = phutTuGio(b.gioChay) != null ? String(b.gioChay).trim().slice(0, 5) : CCTD_DEFAULT.gioChay;
    const soNgayLui = Math.min(31, Math.max(1, parseInt(b.soNgayLui, 10) || CCTD_DEFAULT.soNgayLui));
    const cfg = { bat: !!b.bat, gioChay, soNgayLui, tongHop: b.tongHop !== false };
    const json = JSON.stringify(cfg);
    const up = await pool.request().input('k', sql.NVarChar, CCTD_KEY).input('v', sql.NVarChar(sql.MAX), json)
      .query('UPDATE CauHinh SET GiaTri=@v, UpdatedAt=SYSDATETIME() WHERE Khoa=@k');
    if (!up.rowsAffected[0]) {
      await pool.request().input('k', sql.NVarChar, CCTD_KEY).input('v', sql.NVarChar(sql.MAX), json)
        .query('INSERT INTO CauHinh (Khoa, GiaTri, UpdatedAt) VALUES (@k, @v, SYSDATETIME())');
    }
    /* Đặt lại lịch NGAY — lưu mà lịch vẫn theo giờ cũ tới lần restart là hỏng im lặng (bài học v9.37). */
    const lich = require('../utils/lichChamCong');
    const tt = await lich.datLaiLich();
    res.json({ success: true, data: { cauHinh: cfg, lich: tt } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.post('/chamcong/tudong/chayngay', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const lich = require('../utils/lichChamCong');
    const kq = await lich.chayMotLan('tay');
    res.json({ success: true, data: kq });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

// Tong hop punch tho -> cham cong ngay cho 1 thang. v5.60: tinh SO CONG + TANG CA theo CAI DAT
// (truoc day co punch la 1 cong, khong biet lam it gio hay tang ca).
// KHONG ghi de dong da sua tay (Nguon='ThuCong').
router.post('/chamcong/tonghop', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.body.nam, 10), thang = parseInt(req.body.thang, 10);
    const data = await tongHopChamCongThang(pool, nam, thang);
    res.json({ success: true, data });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* v9.49: tách thành hàm — lịch tự động gọi sau khi kéo. Nội dung GIỮ NGUYÊN, chỉ đổi chỗ bọc. */
async function tongHopChamCongThang(pool, nam, thang) {
  {
    /* v8.00: cfg theo NHOM. Nap MOT lan cho ca thang (khong goi CSDL trong vong lap), roi tra cuu
       theo tung NhanVienID. Nguoi chua gan nhom -> `chung`, dung y nhu truoc v8.00.
       ⚠️ tinhCongMotNgay() KHONG SUA MOT DONG NAO — day la phep tinh ra SO CONG roi ra LUONG, doi
       no la doi tien tra cho cong nhan. v8.00 chi doi CHO NAP cfg. */
    const { chung: cfgChung, theoNhanVien: cfgTheoNV } = await getCfgChamCongTheoNhom(pool);
    const agg = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT NhanVienID, CAST(ThoiGian AS DATE) AS Ngay,
             CONVERT(varchar(5), MIN(ThoiGian), 108) AS GioVao,
             CONVERT(varchar(5), MAX(ThoiGian), 108) AS GioRa,
             COUNT(*) AS SoLan
      FROM ChamCongRaw
      WHERE NhanVienID IS NOT NULL AND YEAR(ThoiGian)=@n AND MONTH(ThoiGian)=@t
      GROUP BY NhanVienID, CAST(ThoiGian AS DATE)`)).recordset;

    let affected = 0, thieuQuet = 0;
    for (const a of agg) {
      const ngayStr = a.Ngay instanceof Date ? a.Ngay.toISOString().slice(0, 10) : String(a.Ngay).slice(0, 10);
      const k = tinhCongMotNgay(cfgTheoNV.get(a.NhanVienID) || cfgChung, ngayStr, a.GioVao, a.GioRa);   // v8.00
      if (a.SoLan < 2) thieuQuet++;
      const rq = pool.request()
        .input('nv', sql.Int, a.NhanVienID).input('ngay', sql.Date, ngayStr)
        .input('GioVao', sql.NVarChar, a.GioVao).input('GioRa', sql.NVarChar, a.GioRa)
        .input('SoCong', sql.Decimal(4, 2), k.soCong).input('SoGioLam', sql.Decimal(5, 2), k.soGioLam)
        .input('OtThuong', sql.Decimal(5, 2), k.otThuong).input('OtCN', sql.Decimal(5, 2), k.otChuNhat)
        .input('OtLe', sql.Decimal(5, 2), k.otLeTet).input('MaCham', sql.NVarChar, k.maCham);
      /* v9.55: dòng do PHIẾU NGHỈ sinh ra (Nguon='PhieuNghi') cũng bị máy ghi đè — người có phiếu mà vẫn đi
         làm (về sớm hơn phiếu) thì MÁY THẮNG, dòng đổi nguồn thành 'May'. Dòng sửa tay (ThuCong) vẫn giữ. */
      const r = await rq.query(`
        MERGE ChamCongNgay AS t
        USING (SELECT @nv AS NhanVienID, @ngay AS Ngay) AS s
          ON t.NhanVienID = s.NhanVienID AND t.Ngay = s.Ngay
        WHEN MATCHED AND t.Nguon IN (N'May', N'PhieuNghi') THEN UPDATE SET
             GioVao = CAST(@GioVao AS TIME), GioRa = CAST(@GioRa AS TIME), SoCong = @SoCong, SoGioLam = @SoGioLam,
             GioTangCaThuong = @OtThuong, GioTangCaChuNhat = @OtCN, GioTangCaLeTet = @OtLe, MaCham = @MaCham, Nguon = N'May'
        WHEN NOT MATCHED THEN INSERT (NhanVienID,Ngay,MaCham,SoCong,SoGioLam,GioVao,GioRa,
             GioTangCaThuong,GioTangCaChuNhat,GioTangCaLeTet,Nguon)
          VALUES (@nv,@ngay,@MaCham,@SoCong,@SoGioLam,CAST(@GioVao AS TIME),CAST(@GioRa AS TIME),
             @OtThuong,@OtCN,@OtLe,N'May');`);
      affected += r.rowsAffected[0];
    }
    /* v9.55: áp lại phiếu nghỉ của tháng — "Xóa bảng công tháng" rồi tổng hợp lại không được làm mất phép/nghỉ. */
    let phieuNghi = { phieu: 0, ngay: 0 };
    try { phieuNghi = await nghiPhep.apDungPhieuNghiThang(pool, nam, thang); }
    catch (e) { console.warn('[payroll tongHop] áp lại phiếu nghỉ lỗi: ' + e.message); }
    /* v9.53: công đổi ⇒ bảng lương tháng đó cần tính lại (nút Tổng hợp lẫn lịch 23:30 đều qua đây). */
    if (agg.length || phieuNghi.ngay) await bangLuongTuDong.danhDau(pool, nam, thang, `Tổng hợp chấm công ${thang}/${nam}`);
    return { affected, ngay: agg.length, thieuQuet, phieuNghi };
  }
}

/* v5.60: XÓA DỮ LIỆU CHẤM CÔNG.
   - /chamcong/ngay-thang : xóa BẢNG CHẤM CÔNG của tháng (mặc định chỉ xóa dòng do máy tổng hợp,
     giữ dòng sửa tay; truyền xoaCaThuCong=true để xóa hết).
   - /chamcong/raw        : xóa dữ liệu ĐÃ KÉO VỀ (theo tháng/máy/mã) để KÉO LẠI từ đầu. */
router.delete('/chamcong/ngay-thang', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    if (!nam || !thang) return res.status(400).json({ success: false, message: 'Thiếu tháng/năm.' });
    const xoaHet = String(req.query.xoaCaThuCong || '') === 'true';
    const r = await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      DELETE FROM ChamCongNgay WHERE YEAR(Ngay)=@n AND MONTH(Ngay)=@t ${xoaHet ? '' : `AND Nguon = N'May'`}`);
    if (r.rowsAffected[0]) await bangLuongTuDong.danhDau(pool, nam, thang, `Xóa bảng chấm công ${thang}/${nam}`);   // v9.53
    res.json({ success: true, data: { deleted: r.rowsAffected[0] } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/chamcong/raw', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    if (!nam || !thang) return res.status(400).json({ success: false, message: 'Thiếu tháng/năm.' });
    const mayId = req.query.mayId ? parseInt(req.query.mayId, 10) : null;
    const ma = req.query.maChamCong ? String(req.query.maChamCong).trim() : null;
    const r = await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
      .input('may', sql.Int, mayId).input('ma', sql.NVarChar, ma).query(`
      DELETE FROM ChamCongRaw
      WHERE YEAR(ThoiGian)=@n AND MONTH(ThoiGian)=@t
        AND (@may IS NULL OR MayChamCongID=@may)
        AND (@ma IS NULL OR MaChamMay=@ma)`);
    res.json({ success: true, data: { deleted: r.rowsAffected[0] } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* v5.60: CHI TIẾT TỪNG LẦN QUẸT đã kéo về (không gộp) — để kiểm tra vì sao 1 ngày thiếu giờ ra,
   và để xóa đúng phần cần kéo lại. Lọc theo tháng + (tùy chọn) mã chấm công / nhân viên. */
router.get('/chamcong/raw', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const ma = req.query.maChamCong ? String(req.query.maChamCong).trim() : null;
    const rows = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).input('ma', sql.NVarChar, ma).query(`
      SELECT TOP 3000 r.ID, r.MaChamMay, r.ThoiGian, r.Nguon, r.MayChamCongID, m.TenMay,
             nv.MaNhanVien, nv.HoTen
      FROM ChamCongRaw r
      LEFT JOIN NhanVien nv ON nv.NhanVienID = r.NhanVienID
      LEFT JOIN MayChamCong m ON m.MayChamCongID = r.MayChamCongID
      WHERE YEAR(r.ThoiGian)=@n AND MONTH(r.ThoiGian)=@t AND (@ma IS NULL OR r.MaChamMay=@ma)
      ORDER BY r.ThoiGian DESC`)).recordset;
    res.json({ success: true, data: rows });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.delete('/chamcong/raw/:id', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    await pool.request().input('id', sql.BigInt, req.params.id).query('DELETE FROM ChamCongRaw WHERE ID=@id');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* === v9.55 LICH NGHI LE + PHIEU NGHI — BAT DAU === */
/* v9.55 (Nguyen 14/11): "Chấm công thêm chức năng tạo lịch nghỉ lễ chung cho cả công ty. Tạo lịch nghỉ không
   lương, thai sản, tai nạn theo từng cá nhân" + "tạo phiếu nghỉ phép chọn nhân viên, chọn ngày nghỉ phép để đưa
   vào bảng lương. Chữ ký có người xin nghỉ và trưởng bộ phận".
   Quyền: cùng tab Chấm công (xem/sửa/xóa + chức năng 'chamcong') — không thêm ChucNang mới.
   ⚠️ Các route CHỮ (/chamcong/ngayle, /chamcong/phieunghi) phải đứng TRƯỚC /chamcong/:nhanVienId (bài học v5.38). */
router.get('/chamcong/ngayle', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coBang(pool, 'NgayLeChung'))) return res.json({ success: true, data: { rows: [], chuaMigration: true } });
    const cfg = await getCauHinhChamCong(pool);   // chép ô cũ sang bảng nếu bảng trống (một lần)
    const nam = parseInt(req.query.nam, 10) || null;
    const rq = pool.request();
    let where = '';
    if (nam) { rq.input('n', sql.Int, nam); where = 'WHERE YEAR(Ngay) = @n'; }
    const rows = (await rq.query(`SELECT ID, CONVERT(varchar(10), Ngay, 23) AS Ngay, TenLe, GhiChu FROM NgayLeChung ${where} ORDER BY Ngay`)).recordset;
    res.json({ success: true, data: { rows, tongCaNam: cfg.ngayLe.length } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.post('/chamcong/ngayle', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coBang(pool, 'NgayLeChung'))) return res.status(400).json({ success: false, message: 'Chưa chạy database/migration_v892.sql — chưa có bảng Lịch nghỉ lễ.' });
    const b = req.body || {};
    const ngay = nghiPhep.catNgay(b.ngay);
    if (!nghiPhep.laNgay(ngay)) return res.status(400).json({ success: false, message: 'Ngày lễ không hợp lệ (cần dạng yyyy-mm-dd).' });
    const co = (await pool.request().input('d', sql.Date, ngay).query('SELECT ID FROM NgayLeChung WHERE Ngay=@d')).recordset[0];
    if (co) return res.status(409).json({ success: false, message: `Ngày ${bangLuongTuDong.ddmmyyyy(ngay)} đã có trong lịch nghỉ lễ.` });
    const r = await pool.request().input('d', sql.Date, ngay).input('t', sql.NVarChar(100), nn(String(b.tenLe || '').trim().slice(0, 100)))
      .input('g', sql.NVarChar(255), nn(String(b.ghiChu || '').trim().slice(0, 255)))
      .query('INSERT INTO NgayLeChung (Ngay, TenLe, GhiChu) OUTPUT INSERTED.ID VALUES (@d, @t, @g)');
    /* Lễ đổi ⇒ số "không phép" và số ngày của phiếu nghỉ tháng đó đổi ⇒ bảng lương cần tính lại (v9.53). */
    await bangLuongTuDong.danhDauTheoNgay(pool, ngay, 'Thêm ngày lễ ' + bangLuongTuDong.ddmmyyyy(ngay));
    res.json({ success: true, data: { ID: r.recordset[0].ID } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/chamcong/ngayle/:id', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const cu = (await pool.request().input('id', sql.Int, id).query('SELECT CONVERT(varchar(10), Ngay, 23) AS Ngay FROM NgayLeChung WHERE ID=@id')).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không tìm thấy ngày lễ.' });
    await pool.request().input('id', sql.Int, id).query('DELETE FROM NgayLeChung WHERE ID=@id');
    await bangLuongTuDong.danhDauTheoNgay(pool, cu.Ngay, 'Xóa ngày lễ ' + bangLuongTuDong.ddmmyyyy(cu.Ngay));
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* Phiếu nghỉ: P (phép, KHÔNG lương — Nguyen giữ luật v9.45) / KL / TS / TN. Một bảng cho cả "phiếu nghỉ phép"
   (in, ký) lẫn "lịch nghỉ cá nhân". Lưu xong ghi thẳng các ngày làm việc vào ChamCongNgay (utils/nghiPhep.js). */
const SELECT_PHIEU_NGHI = `
  SELECT p.PhieuNghiID, p.SoPhieu, p.NhanVienID, p.Loai, CONVERT(varchar(10), p.TuNgay, 23) AS TuNgay,
         CONVERT(varchar(10), p.DenNgay, 23) AS DenNgay, p.SoNgay, p.LyDo, p.NguoiDuyet, p.GhiChu,
         CONVERT(varchar(16), p.CreatedAt, 120) AS CreatedAt, nv.MaNhanVien, nv.HoTen, nv.ChucVu, bp.TenBoPhan, u.HoTen AS NguoiTao
  FROM PhieuNghi p
  JOIN NhanVien nv ON nv.NhanVienID = p.NhanVienID
  LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
  LEFT JOIN Users u ON u.UserID = p.NguoiTaoID`;
/* v9.57 (Nguyen 14/11): phiếu nghỉ là TAB RIÊNG "Tạo giấy nghỉ phép / Nghỉ cá nhân" dưới phân hệ Tính lương
   ⇒ chức năng riêng 'nghiphep' (dòng ChucNang trong migration_v892; không có dòng cấu hình = được phép). */
router.get('/chamcong/phieunghi', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'nghiphep'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coBang(pool, 'PhieuNghi'))) return res.json({ success: true, data: { rows: [], chuaMigration: true } });
    const rq = pool.request();
    const dk = [];
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    if (nam && thang) {   // phiếu CHẠM tới tháng (kể cả phiếu dài nhiều tháng)
      rq.input('dau', sql.Date, `${nam}-${String(thang).padStart(2, '0')}-01`).input('cuoi', sql.Date, nghiPhep.cuoiThangCua(nam, thang));
      dk.push('p.TuNgay <= @cuoi AND p.DenNgay >= @dau');
    }
    if (parseInt(req.query.nhanVienId, 10)) { rq.input('nv', sql.Int, parseInt(req.query.nhanVienId, 10)); dk.push('p.NhanVienID = @nv'); }
    /* v9.73: + NuaNgay (migration_v899) — chưa có cột thì trả 0. v10.42: + TrangThai/NguoiDuyetID… (migration_v916) qua selPhieuNghiDayDu. */
    const { sel: selPN, coTT } = await selPhieuNghiDayDu(pool);
    const rows = (await rq.query(`${selPN} ${dk.length ? 'WHERE ' + dk.join(' AND ') : ''} ORDER BY p.TuNgay DESC, p.PhieuNghiID DESC`)).recordset;
    res.json({ success: true, data: { rows, loai: nghiPhep.LOAI_NGHI, coDuyet: coTT } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
/* Kiểm + chuẩn hóa thân phiếu; trả { loi } hoặc { nhanVienId, loai, tuNgay, denNgay, lyDo, nguoiDuyet, ghiChu, soNgay }. */
async function chuanHoaPhieuNghi(pool, b) {
  const nhanVienId = parseInt(b.nhanVienId, 10);
  const loai = String(b.loai || '').trim().toUpperCase();
  const tuNgay = nghiPhep.catNgay(b.tuNgay), denNgay = nghiPhep.catNgay(b.denNgay || b.tuNgay);
  if (!nhanVienId) return { loi: 'Chọn nhân viên.' };
  if (!nghiPhep.LOAI_NGHI[loai]) return { loi: 'Loại nghỉ không hợp lệ (P / KL / TS / TN).' };
  if (!nghiPhep.laNgay(tuNgay) || !nghiPhep.laNgay(denNgay)) return { loi: 'Ngày nghỉ không hợp lệ.' };
  if (denNgay < tuNgay) return { loi: 'Đến ngày phải từ Từ ngày trở đi.' };
  const nv = (await pool.request().input('id', sql.Int, nhanVienId).query('SELECT NhanVienID, HoTen FROM NhanVien WHERE NhanVienID=@id')).recordset[0];
  if (!nv) return { loi: 'Không tìm thấy nhân viên.' };
  const ngayLe = await nghiPhep.docNgayLe(pool, null);
  const dsNgay = dsNgayLamViec(tuNgay, denNgay, ngayLe);
  if (dsNgay.length > 366) return { loi: 'Khoảng nghỉ quá dài (trên một năm) — tách thành nhiều phiếu.' };
  if (!dsNgay.length) return { loi: 'Khoảng ngày chọn không có ngày làm việc nào (toàn Chủ nhật / ngày lễ).' };
  /* Trưởng bộ phận ký phiếu: không gõ thì lấy "Quản lý trực tiếp" của hợp đồng hiệu lực (ô v8.82). */
  let nguoiDuyet = String(b.nguoiDuyet || '').trim().slice(0, 100);
  if (!nguoiDuyet) {
    try {
      const coCot = (await pool.request().query("SELECT COL_LENGTH('HopDongLaoDong','QuanLyTrucTiep') AS c")).recordset[0].c != null;
      if (coCot) {
        const hd = (await pool.request().input('id', sql.Int, nhanVienId).query(`SELECT TOP 1 QuanLyTrucTiep FROM HopDongLaoDong
          WHERE NhanVienID=@id AND TrangThai=N'Hiệu lực' ORDER BY TuNgay DESC, HopDongID DESC`)).recordset[0];
        nguoiDuyet = String((hd && hd.QuanLyTrucTiep) || '').trim().slice(0, 100);
      }
    } catch (e) { nguoiDuyet = ''; }
  }
  /* v9.73 (Nguyen 17/11): nghỉ NỬA ngày — chỉ giấy 1 ngày; SoNgay = 0,5; cột PhieuNghi.NuaNgay (migration_v899). */
  const nuaNgay = !!b.nuaNgay;
  if (nuaNgay && tuNgay !== denNgay) return { loi: 'Nghỉ nửa ngày chỉ áp dụng cho giấy MỘT ngày (Từ ngày = Đến ngày).' };
  if (nuaNgay && !(await coCotPhieuNghiNuaNgay(pool))) return { loi: 'Chưa chạy migration_v899.sql — chưa ghi được giấy nghỉ nửa ngày.' };
  return { nhanVienId, loai, tuNgay, denNgay, soNgay: nuaNgay ? 0.5 : dsNgay.length, nuaNgay, lyDo: nn(String(b.lyDo || '').trim().slice(0, 255)),
    nguoiDuyet: nguoiDuyet || null, ghiChu: nn(String(b.ghiChu || '').trim().slice(0, 255)), hoTen: nv.HoTen };
}
async function coCotPhieuNghiNuaNgay(pool) {
  try { return (await pool.request().query("SELECT COL_LENGTH('PhieuNghi','NuaNgay') AS c")).recordset[0].c != null; } catch (e) { return false; }
}
/* Sau khi ghi phiếu: áp vào chấm công các tháng bị đụng (cũ + mới) rồi đánh dấu bảng lương (v9.53). */
async function apVaDanhDauPhieuNghi(pool, dsKhoang, lyDo) {
  const thang = new Map();
  dsKhoang.forEach(k => nghiPhep.dsThangCua(k.tu, k.den).forEach(t => thang.set(`${t.nam}-${t.thang}`, t)));
  for (const t of thang.values()) await nghiPhep.apDungPhieuNghiThang(pool, t.nam, t.thang);
  await bangLuongTuDong.danhDauNhieu(pool, Array.from(thang.values()), lyDo);
}
router.post('/chamcong/phieunghi', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'nghiphep'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coBang(pool, 'PhieuNghi'))) return res.status(400).json({ success: false, message: 'Chưa chạy database/migration_v892.sql — chưa có bảng Phiếu nghỉ.' });
    const p = await chuanHoaPhieuNghi(pool, req.body || {});
    if (p.loi) return res.status(400).json({ success: false, message: p.loi });
    const soPhieu = await nghiPhep.sinhSoPhieuNghi(pool);
    const coNua = await coCotPhieuNghiNuaNgay(pool);   // v9.73
    const coTT = await nghiPhep.coCotTrangThai(pool);  // v10.42: giấy HR tạo = Đã duyệt ngay, ghi người duyệt + nguồn HR
    const r = await pool.request().input('so', sql.NVarChar(20), soPhieu).input('nv', sql.Int, p.nhanVienId).input('loai', sql.NVarChar(5), p.loai)
      .input('tu', sql.Date, p.tuNgay).input('den', sql.Date, p.denNgay).input('sn', sql.Decimal(5, 1), p.soNgay)
      .input('ly', sql.NVarChar(255), p.lyDo).input('nd', sql.NVarChar(100), p.nguoiDuyet).input('gc', sql.NVarChar(255), p.ghiChu)
      .input('u', sql.Int, req.session.user.userId).input('nua', sql.Bit, p.nuaNgay ? 1 : 0).input('tt', sql.NVarChar(20), nghiPhep.TT_DA_DUYET)
      .query(`INSERT INTO PhieuNghi (SoPhieu, NhanVienID, Loai, TuNgay, DenNgay, SoNgay, LyDo, NguoiDuyet, GhiChu, NguoiTaoID${coNua ? ', NuaNgay' : ''}${coTT ? ', TrangThai, NguoiDuyetID, DuyetLuc, NguonTao' : ''})
              OUTPUT INSERTED.PhieuNghiID VALUES (@so, @nv, @loai, @tu, @den, @sn, @ly, @nd, @gc, @u${coNua ? ', @nua' : ''}${coTT ? ", @tt, @u, SYSDATETIME(), N'HR'" : ''})`);
    const id = r.recordset[0].PhieuNghiID;
    await apVaDanhDauPhieuNghi(pool, [{ tu: p.tuNgay, den: p.denNgay }], `${nghiPhep.LOAI_NGHI[p.loai]} ${soPhieu} — ${p.hoTen}`);
    /* v10.42: giấy P — nói luôn quỹ còn / vượt để HR biết ngày nào sẽ không lương. Lỗi tính quỹ không chặn việc lưu giấy. */
    let quyPhep = null;
    if (p.loai === 'P') {
      try {
        const nam = Number(p.tuNgay.slice(0, 4));
        const ds = await phepNam.quyTheoNam(pool, nam, { nhanVienId: p.nhanVienId, denThang: Math.max(Number(p.denNgay.slice(5, 7)), phepNam.denThangCua(nam, nghiPhep.homNayVN())) });
        if (ds[0]) quyPhep = { conLai: ds[0].quy.conLai, vuot: ds[0].quy.vuot, duocHuong: ds[0].quy.duocHuong };
      } catch (e) { quyPhep = null; }
    }
    res.json({ success: true, data: { PhieuNghiID: id, SoPhieu: soPhieu, SoNgay: p.soNgay, quyPhep } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.put('/chamcong/phieunghi/:id', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'nghiphep'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const cu = (await pool.request().input('id', sql.Int, id).query(`SELECT PhieuNghiID, SoPhieu, NhanVienID, Loai,
      CONVERT(varchar(10), TuNgay, 23) AS TuNgay, CONVERT(varchar(10), DenNgay, 23) AS DenNgay FROM PhieuNghi WHERE PhieuNghiID=@id`)).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không tìm thấy phiếu nghỉ.' });
    const p = await chuanHoaPhieuNghi(pool, req.body || {});
    if (p.loi) return res.status(400).json({ success: false, message: p.loi });
    const coNua = await coCotPhieuNghiNuaNgay(pool);   // v9.73
    await pool.request().input('id', sql.Int, id).input('nv', sql.Int, p.nhanVienId).input('loai', sql.NVarChar(5), p.loai)
      .input('tu', sql.Date, p.tuNgay).input('den', sql.Date, p.denNgay).input('sn', sql.Decimal(5, 1), p.soNgay)
      .input('ly', sql.NVarChar(255), p.lyDo).input('nd', sql.NVarChar(100), p.nguoiDuyet).input('gc', sql.NVarChar(255), p.ghiChu)
      .input('nua', sql.Bit, p.nuaNgay ? 1 : 0)
      .query(`UPDATE PhieuNghi SET NhanVienID=@nv, Loai=@loai, TuNgay=@tu, DenNgay=@den, SoNgay=@sn, LyDo=@ly, NguoiDuyet=@nd, GhiChu=@gc, UpdatedAt=SYSDATETIME()${coNua ? ', NuaNgay=@nua' : ''}
              WHERE PhieuNghiID=@id`);
    /* Gỡ dòng của khoảng CŨ (người cũ) rồi áp lại mọi phiếu của các tháng cũ + mới. */
    await nghiPhep.goDongPhieuNghi(pool, cu.NhanVienID, cu.TuNgay, cu.DenNgay);
    await apVaDanhDauPhieuNghi(pool, [{ tu: cu.TuNgay, den: cu.DenNgay }, { tu: p.tuNgay, den: p.denNgay }], `Sửa ${nghiPhep.LOAI_NGHI[p.loai].toLowerCase()} ${cu.SoPhieu || ('#' + id)} — ${p.hoTen}`);
    res.json({ success: true, data: { SoNgay: p.soNgay } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/chamcong/phieunghi/:id', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'nghiphep'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const cu = (await pool.request().input('id', sql.Int, id).query(`SELECT p.PhieuNghiID, p.SoPhieu, p.NhanVienID, p.Loai,
      CONVERT(varchar(10), p.TuNgay, 23) AS TuNgay, CONVERT(varchar(10), p.DenNgay, 23) AS DenNgay, nv.HoTen
      FROM PhieuNghi p JOIN NhanVien nv ON nv.NhanVienID = p.NhanVienID WHERE p.PhieuNghiID=@id`)).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không tìm thấy phiếu nghỉ.' });
    await pool.request().input('id', sql.Int, id).query('DELETE FROM PhieuNghi WHERE PhieuNghiID=@id');
    await nghiPhep.goDongPhieuNghi(pool, cu.NhanVienID, cu.TuNgay, cu.DenNgay);
    await apVaDanhDauPhieuNghi(pool, [{ tu: cu.TuNgay, den: cu.DenNgay }], `Xóa ${(nghiPhep.LOAI_NGHI[cu.Loai] || 'phiếu nghỉ').toLowerCase()} ${cu.SoPhieu || ('#' + id)} — ${cu.HoTen}`);
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* === v9.55 LICH NGHI LE + PHIEU NGHI — KET THUC === */

// Bang cham cong thang: 1 dong / nhan vien, kem tong cong + so ngay co cham.
router.get('/chamcong', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    /* v8.00: + TenNhom (nhom cham cong). Do bang truoc khi JOIN — ban CSDL chua chay migration_v700
       van chay binh thuong, chi la cot Nhom tra NULL. */
    const coNhom = await coBangNhomChamCong(pool);
    const rows = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, bp.TenBoPhan,
        ${coNhom ? 'ncc.TenNhom' : "CAST(NULL AS NVARCHAR(100)) AS TenNhom"},
        ISNULL(SUM(cc.SoCong),0) AS TongCong,
        SUM(ISNULL(cc.GioTangCaThuong,0)+ISNULL(cc.GioTangCaChuNhat,0)+ISNULL(cc.GioTangCaLeTet,0)) AS TongGioTangCa,
        COUNT(cc.ID) AS SoNgay
      FROM NhanVien nv
      LEFT JOIN BoPhan bp ON bp.BoPhanID=nv.BoPhanID
      ${coNhom ? 'LEFT JOIN NhomChamCong ncc ON ncc.NhomID = nv.NhomChamCongID' : ''}
      LEFT JOIN ChamCongNgay cc ON cc.NhanVienID=nv.NhanVienID AND YEAR(cc.Ngay)=@n AND MONTH(cc.Ngay)=@t
      WHERE nv.TrangThaiLaoDong <> N'Đã nghỉ việc'
      GROUP BY nv.NhanVienID, nv.MaNhanVien, nv.HoTen, bp.TenBoPhan${coNhom ? ', ncc.TenNhom' : ''}
      ORDER BY nv.HoTen`)).recordset;
    res.json({ success: true, data: { nam, thang, rows } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ==================================================================================================
   v10.01 — NGÀY NGHỈ CỦA NHÂN VIÊN THEO NĂM (Nguyen 23/11: "Thêm chức năng xem ngày nghỉ phép của
   nhân viên trong 1 năm. Tổng cộng bao nhiêu ngày đã nghỉ.")
   --------------------------------------------------------------------------------------------------
   NGUỒN SỐ = `ChamCongNgay` (KHÔNG phải `PhieuNghi`). Lý do: phiếu nghỉ CHỈ là một trong các đường
   ghi — máy chấm công và sửa tay cũng đặt mã P/KL/TS/TN thẳng vào chấm công, và chính `ChamCongNgay`
   là cái bảng lương đọc. Đếm theo PhieuNghi sẽ ra con số thứ hai, lệch với bảng lương.

   🔴 ĐẾM ĐÚNG MỘT LUẬT với bảng lương: `soNgayNghiCuaDong()` trong utils/luongCongNhat.js —
   `SoCong > 0` thì lấy chính nó (giấy nửa ngày ⇒ 0,5), không thì TRỌN 1 ngày (phiếu nghỉ cả ngày ghi
   SoCong = 0). Biểu thức CASE dưới đây là BẢN SAO SQL của hàm đó; sửa một bên phải sửa cả hai.

   Trả CẢ BỐN loại nghỉ (P / KL / TS / TN) tách cột + tổng, vì "tổng cộng bao nhiêu ngày đã nghỉ"
   gồm cả nghỉ không lương; cột Phép vẫn là cột chính theo đúng chữ Nguyen dùng.
   ⚠️ Route CHỮ ⇒ phải đứng TRƯỚC /chamcong/:nhanVienId (bài học /nhanvien/template v5.38).
   ================================================================================================== */
const MA_NGHI_NAM = ['P', 'KL', 'TS', 'TN'];
/* v10.02 — KHÔNG PHÉP + NGHỈ CN cho CẢ NĂM của một hoặc nhiều người.
   Nguyen 23/11: *"không phép sẽ tính theo máy kéo về không chấm công nếu ko có giấy nghỉ phép.
   Nếu bộ phận nghỉ CN thì tính nghỉ cn."*
   ⇒ KHÔNG viết luật mới: dùng ĐÚNG `dsNgayKhongPhep()` mà bảng lương v9.55 đang dùng — ngày LÀM VIỆC
   (T2…T7, trừ lễ chung) nằm trong [max(đầu tháng, ngày vào), min(cuối tháng, hôm nay)] mà KHÔNG có
   MỘT DÒNG chấm công nào (x / P / KL / TS / TN / LT đều tính là "có dòng"). Chạy 12 lần, mỗi tháng
   một lần, để con số tháng nào cũng khớp cột "Không phép" trên bảng lương tháng đó.
   Chủ nhật: `dsNgayKhongPhep` vốn đã loại CN. Người có hợp đồng `ChuyenCanTinhCN = 0` (bộ phận nghỉ
   CN, migration_v900) thì CN được đếm riêng thành "nghỉ CN"; người `= 1` (khối sản xuất làm cả CN)
   thì CN không phải ngày nghỉ ⇒ nghiCN = 0 và cờ `lamCaCN` để màn hình nói rõ. */
async function nghiKhongPhepCaNam(pool, nam, dsNV, dsNgayCoDongTheoNV) {
  const ngayLe = await nghiPhep.docNgayLe(pool, null);
  const homNay = nghiPhep.homNayVN();
  const ra = new Map();
  dsNV.forEach(nv => {
    const co = dsNgayCoDongTheoNV.get(nv.NhanVienID) || new Set();
    const lamCaCN = !(Number(nv.ChuyenCanTinhCN) === 0);
    const kp = [], cn = [];
    for (let t = 1; t <= 12; t++) {
      kp.push(...dsNgayKhongPhep({ nam, thang: t, homNay, ngayVao: nv.NgayVao, ngayLe, dsNgayCoDong: co }));
      if (lamCaCN) continue;
      const dau = `${nam}-${String(t).padStart(2, '0')}-01`;
      const cuoiT = `${nam}-${String(t).padStart(2, '0')}-${String(new Date(Date.UTC(nam, t, 0)).getUTCDate()).padStart(2, '0')}`;
      let tu = dau, den = cuoiT;
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(nv.NgayVao || '')) && String(nv.NgayVao) > tu) tu = String(nv.NgayVao);
      if (homNay < den) den = homNay;
      if (tu <= den) cn.push(...dsChuNhatTrongKhoang(tu, den));
    }
    ra.set(nv.NhanVienID, { khongPhep: kp, nghiCN: cn, lamCaCN });
  });
  return ra;
}
/* Nhân viên + cờ ChuyenCanTinhCN của hợp đồng hiệu lực mới nhất tính đến cuối năm đang xem.
   (Hợp đồng đổi giữa năm thì lấy bản mới nhất — nói rõ trên màn hình, không âm thầm trộn hai luật.) */
async function dsNhanVienNghiNam(pool, nam, nvId) {
  const coTinhCN = (await pool.request().query("SELECT COL_LENGTH('HopDongLaoDong','ChuyenCanTinhCN') AS c")).recordset[0].c != null;
  const cotTinhCN = coTinhCN ? 'ISNULL(hd.ChuyenCanTinhCN, 1) AS ChuyenCanTinhCN' : 'CAST(1 AS BIT) AS ChuyenCanTinhCN';
  const rq = pool.request().input('cuoi', sql.VarChar(10), `${nam}-12-31`);
  if (nvId) rq.input('nv', sql.Int, nvId);
  return (await rq.query(`
    SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, ISNULL(bp.TenBoPhan, N'') AS TenBoPhan,
           CONVERT(varchar(10), nv.NgayVao, 23) AS NgayVao, ${cotTinhCN}
    FROM NhanVien nv
    LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
    OUTER APPLY (SELECT TOP 1 * FROM HopDongLaoDong h
                 WHERE h.NhanVienID = nv.NhanVienID AND h.TrangThai = N'Hiệu lực'
                   AND (h.TuNgay IS NULL OR h.TuNgay <= @cuoi)
                 ORDER BY h.TuNgay DESC, h.HopDongID DESC) hd
    WHERE ISNULL(nv.TrangThaiLaoDong, N'') <> N'Đã nghỉ việc' ${nvId ? 'AND nv.NhanVienID = @nv' : ''}
    ORDER BY nv.HoTen`)).recordset;
}
/* Mọi NGÀY đã có dòng chấm công trong năm, theo người — đầu vào `dsNgayCoDong` của dsNgayKhongPhep. */
async function ngayCoChamCongCaNam(pool, nam, nvId) {
  const rq = pool.request().input('n', sql.Int, nam);
  if (nvId) rq.input('nv', sql.Int, nvId);
  const rows = (await rq.query(`
    SELECT NhanVienID, CONVERT(varchar(10), Ngay, 23) AS Ngay
    FROM ChamCongNgay WHERE YEAR(Ngay) = @n ${nvId ? 'AND NhanVienID = @nv' : ''}`)).recordset;
  const m = new Map();
  rows.forEach(r => { if (!m.has(r.NhanVienID)) m.set(r.NhanVienID, new Set()); m.get(r.NhanVienID).add(r.Ngay); });
  return m;
}
router.get('/chamcong/nghiphepnam', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'nghiphepnam'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const nvId = parseInt(req.query.nhanVienId, 10) || null;
    const rq = pool.request().input('n', sql.Int, nam);
    if (nvId) rq.input('nv', sql.Int, nvId);
    /* Gộp ngay trong SQL (năm × 47 người ~ 14.000 dòng nếu trả thô) — chỉ trả (người × tháng × mã). */
    const rows = (await rq.query(`
      SELECT cc.NhanVienID, MONTH(cc.Ngay) AS Thang, UPPER(LTRIM(RTRIM(cc.MaCham))) AS Ma,
             SUM(CASE WHEN ISNULL(cc.SoCong, 0) > 0 THEN cc.SoCong ELSE 1 END) AS SoNgay
      FROM ChamCongNgay cc
      WHERE YEAR(cc.Ngay) = @n
        AND UPPER(LTRIM(RTRIM(ISNULL(cc.MaCham, N'')))) IN (${MA_NGHI_NAM.map(m => `N'${m}'`).join(', ')})
        ${nvId ? 'AND cc.NhanVienID = @nv' : ''}
      GROUP BY cc.NhanVienID, MONTH(cc.Ngay), UPPER(LTRIM(RTRIM(cc.MaCham)))`)).recordset;
    /* Danh sách người: lấy MỌI nhân viên đang làm (kể cả người chưa nghỉ ngày nào — "0 ngày" cũng là
       thông tin), cùng bộ lọc đã nghỉ việc như bảng lương v9.45. */
    const dsNV = await dsNhanVienNghiNam(pool, nam, nvId);
    /* v10.02: không phép + nghỉ CN — tính bằng chính bộ của bảng lương, xem khối ghi chú ở trên. */
    const kpMap = await nghiKhongPhepCaNam(pool, nam, dsNV, await ngayCoChamCongCaNam(pool, nam, nvId));
    const theoNguoi = new Map();
    dsNV.forEach(nv => {
      const kp = kpMap.get(nv.NhanVienID) || { khongPhep: [], nghiCN: [], lamCaCN: true };
      theoNguoi.set(nv.NhanVienID, Object.assign({}, nv, {
        thangPhep: Array(12).fill(0), theoMa: { P: 0, KL: 0, TS: 0, TN: 0 }, tong: 0,
        khongPhep: kp.khongPhep.length, nghiCN: kp.nghiCN.length, lamCaCN: kp.lamCaCN
      }));
    });
    rows.forEach(r => {
      const o = theoNguoi.get(r.NhanVienID);
      /* Người ĐÃ NGHỈ VIỆC vẫn có dòng chấm công trong năm — không dựng hàng mới cho họ ở đây
         (danh sách lấy theo nhân sự đang làm), nhưng cũng KHÔNG im: đếm vào `boQua` để màn hình nói. */
      if (!o) return;
      const sn = Number(r.SoNgay) || 0;
      if (o.theoMa[r.Ma] == null) return;
      o.theoMa[r.Ma] += sn;
      o.tong += sn;
      if (r.Ma === 'P') o.thangPhep[Math.max(0, Math.min(11, Number(r.Thang) - 1))] += sn;
    });
    const ds = Array.from(theoNguoi.values());
    /* `tong` = nghỉ CÓ MÃ trong chấm công (P/KL/TS/TN). `tongTatCa` = + không phép.
       Nghỉ CN KHÔNG cộng vào: đó là ngày nghỉ theo LỊCH của bộ phận, không phải ngày người đó nghỉ việc riêng. */
    ds.forEach(o => { o.tongTatCa = o.tong + o.khongPhep; });
    const boQua = rows.filter(r => !theoNguoi.has(r.NhanVienID)).reduce((s, r) => s + (Number(r.SoNgay) || 0), 0);
    res.json({
      success: true,
      data: {
        nam, rows: ds, loai: nghiPhep.LOAI_NGHI,
        tongCong: {
          P: ds.reduce((s, x) => s + x.theoMa.P, 0), KL: ds.reduce((s, x) => s + x.theoMa.KL, 0),
          TS: ds.reduce((s, x) => s + x.theoMa.TS, 0), TN: ds.reduce((s, x) => s + x.theoMa.TN, 0),
          khongPhep: ds.reduce((s, x) => s + x.khongPhep, 0),
          nghiCN: ds.reduce((s, x) => s + x.nghiCN, 0),
          tong: ds.reduce((s, x) => s + x.tong + x.khongPhep, 0)
        },
        ngayNghiViecBoQua: boQua
      }
    });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* Chi tiết TỪNG NGÀY nghỉ trong năm của MỘT người — bấm vào một hàng ở bảng trên. */
router.get('/chamcong/nghiphepnam/:nhanVienId', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'nghiphepnam'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const id = parseInt(req.params.nhanVienId, 10);
    if (!id) return res.status(400).json({ success: false, message: 'Thiếu nhân viên.' });
    const rows = (await pool.request().input('n', sql.Int, nam).input('nv', sql.Int, id).query(`
      SELECT CONVERT(varchar(10), cc.Ngay, 23) AS Ngay, UPPER(LTRIM(RTRIM(cc.MaCham))) AS Ma,
             CASE WHEN ISNULL(cc.SoCong, 0) > 0 THEN cc.SoCong ELSE 1 END AS SoNgay,
             cc.Nguon, cc.GhiChu
      FROM ChamCongNgay cc
      WHERE YEAR(cc.Ngay) = @n AND cc.NhanVienID = @nv
        AND UPPER(LTRIM(RTRIM(ISNULL(cc.MaCham, N'')))) IN (${MA_NGHI_NAM.map(m => `N'${m}'`).join(', ')})
      ORDER BY cc.Ngay`)).recordset;
    const dsNV = await dsNhanVienNghiNam(pool, nam, id);
    const nv = dsNV[0] || {};
    /* v10.02 (Nguyen 23/11: "khi click vào 1 người hiện rõ phép, ko phép"): ghép thêm NGÀY KHÔNG PHÉP
       (máy không kéo về dòng nào + không có giấy nghỉ) và NGÀY NGHỈ CN vào CÙNG MỘT danh sách, sắp
       theo ngày — để đọc một mạch thấy ngay ngày nào là phép, ngày nào là nghỉ tự do. */
    const kp = dsNV.length ? (await nghiKhongPhepCaNam(pool, nam, dsNV, await ngayCoChamCongCaNam(pool, nam, id))).get(id)
      : { khongPhep: [], nghiCN: [], lamCaCN: true };
    const theoMa = { P: 0, KL: 0, TS: 0, TN: 0 };
    rows.forEach(r => { if (theoMa[r.Ma] != null) theoMa[r.Ma] += Number(r.SoNgay) || 0; });
    const tatCa = rows.map(r => ({ Ngay: r.Ngay, Ma: r.Ma, SoNgay: Number(r.SoNgay) || 0, Nguon: r.Nguon, GhiChu: r.GhiChu }))
      .concat((kp.khongPhep || []).map(d => ({ Ngay: d, Ma: 'KP', SoNgay: 1, Nguon: '', GhiChu: 'Máy không kéo về dòng chấm công nào và không có giấy nghỉ' })))
      .concat((kp.nghiCN || []).map(d => ({ Ngay: d, Ma: 'CN', SoNgay: 1, Nguon: '', GhiChu: 'Chủ nhật — bộ phận nghỉ CN theo hợp đồng' })))
      .sort((a, b) => (a.Ngay < b.Ngay ? -1 : a.Ngay > b.Ngay ? 1 : 0));
    res.json({
      success: true,
      data: {
        nam, nhanVien: { MaNhanVien: nv.MaNhanVien, HoTen: nv.HoTen, TenBoPhan: nv.TenBoPhan },
        rows: tatCa, loai: Object.assign({}, nghiPhep.LOAI_NGHI, { KP: 'Nghỉ KHÔNG PHÉP', CN: 'Nghỉ chủ nhật' }),
        theoMa, khongPhep: (kp.khongPhep || []).length, nghiCN: (kp.nghiCN || []).length, lamCaCN: !!kp.lamCaCN,
        tong: rows.reduce((s, r) => s + (Number(r.SoNgay) || 0), 0),
        tongTatCa: rows.reduce((s, r) => s + (Number(r.SoNgay) || 0), 0) + (kp.khongPhep || []).length
      }
    });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ==================================================================================================
   v10.42 — QUỸ PHÉP NĂM + ĐƠN XIN NGHỈ TỰ PHỤC VỤ CÓ DUYỆT (Nguyen 30/11/2026). Luật ở utils/phepNam.js.
   --------------------------------------------------------------------------------------------------
   · GET  /chamcong/phepnam?nam=            HR (PAYROLL xem + nghiphepnam): quỹ mọi người (được hưởng / đã dùng / còn / vượt)
   · GET  /chamcong/phepnam/cuatoi?nam=     tự phục vụ (MYPAY/nghiphepcuatoi): quỹ của mình + đơn của mình + đơn chờ mình duyệt
   · GET  /chamcong/phepnam/:nhanVienId     HR: chi tiết một người (đầu kỳ, thưởng, từng tháng)
   · POST /chamcong/phepnam/dieuchinh       HR (PAYROLL sửa + nghiphepnam): DauKy / Thuong / DieuChinh
   · DELETE /chamcong/phepnam/dieuchinh/:id
   · GET/POST /chamcong/phieunghi/cuatoi    nhân viên gửi đơn (P / KL) — TrangThai 'Chờ duyệt', KHÔNG vào chấm công
   · DELETE /chamcong/phieunghi/cuatoi/:id  rút đơn đang chờ
   · GET  /chamcong/phieunghi/choduyet      đơn chờ tôi duyệt (HR: tất cả; quản lý: người có QuanLyID = tôi)
   · POST /chamcong/phieunghi/:id/duyet | /tuchoi
   ⚠️ Mọi đường literal /chamcong/phepnam/* và /chamcong/phieunghi/cuatoi|choduyet phải đứng TRƯỚC /chamcong/:nhanVienId.
   Duyệt = HR (quyền sửa PAYROLL + chức năng nghiphep không bị tắt) HOẶC quản lý trực tiếp (NhanVien.QuanLyID
   = nhân viên của tài khoản đang đăng nhập). Duyệt xong mới áp vào ChamCongNgay (apVaDanhDauPhieuNghi — bảng
   lương tự tính lại); vượt quỹ vẫn duyệt được, phần vượt bảng lương tự để không lương (Nguyen chốt).
   ================================================================================================== */
function laHRDuyet(user) {
  if (!user) return false;
  if (user.isAdmin) return true;
  const p = user.permissions && user.permissions.PAYROLL;
  if (!(p && p.canEdit)) return false;
  const cn = user.chucNangPerm && user.chucNangPerm['PAYROLL:nghiphep'];
  return !(cn && cn.canEdit === false);   // không có dòng cấu hình = được (cùng luật requireChucNang)
}
async function nhanVienCuaPhien(pool, req) {
  const u = (await pool.request().input('uid', sql.Int, req.session.user.userId).query('SELECT NhanVienID FROM Users WHERE UserID=@uid')).recordset[0];
  return u && u.NhanVienID ? Number(u.NhanVienID) : null;
}
/* SELECT phiếu nghỉ có cột trạng thái (v916) hoặc giá trị giả khi chưa migration — dùng chung mọi route phiếu. */
async function selPhieuNghiDayDu(pool) {
  const coNua = await coCotPhieuNghiNuaNgay(pool);
  const coTT = await nghiPhep.coCotTrangThai(pool);
  let s = SELECT_PHIEU_NGHI.replace('p.SoNgay,', 'p.SoNgay,' + (coNua ? ' p.NuaNgay,' : ' CAST(0 AS BIT) AS NuaNgay,')
    + (coTT ? ' p.TrangThai, p.NguoiDuyetID, CONVERT(varchar(16), p.DuyetLuc, 120) AS DuyetLuc, p.LyDoTuChoi, p.NguonTao, ud.HoTen AS TenNguoiDuyetTK,'
      : ` N'${nghiPhep.TT_DA_DUYET}' AS TrangThai, CAST(NULL AS INT) AS NguoiDuyetID, CAST(NULL AS varchar(16)) AS DuyetLuc, CAST(NULL AS NVARCHAR(255)) AS LyDoTuChoi, CAST(NULL AS NVARCHAR(10)) AS NguonTao, CAST(NULL AS NVARCHAR(100)) AS TenNguoiDuyetTK,`));
  if (coTT) s += '\n  LEFT JOIN Users ud ON ud.UserID = p.NguoiDuyetID';
  return { sel: s, coTT, coNua };
}
async function thongBaoChoNhanVien(pool, nhanVienId, noiDung, url, tag) {
  try {
    const us = (await pool.request().input('nv', sql.Int, nhanVienId).query('SELECT UserID FROM Users WHERE NhanVienID=@nv')).recordset.map(r => r.UserID);
    for (const uid of us) await pool.request().input('u', sql.Int, uid).input('nd', sql.NVarChar(500), String(noiDung).slice(0, 500)).query('INSERT INTO ThongBao (UserID, NoiDung) VALUES (@u, @nd)');
    if (us.length) { try { await require('../utils/webpush').guiPush(pool, us, { title: 'Nghỉ phép', body: String(noiDung).slice(0, 160), url: url || '/#MYPAY/nghiphepcuatoi', tag: tag || 'phepnam' }); } catch (e) { /* push lỗi không chặn */ } }
    return us.length;
  } catch (e) { console.warn('[phep-nam] thông báo: ' + e.message); return 0; }
}
/* Quỹ MỌI người (HR). */
router.get('/chamcong/phepnam', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'nghiphepnam'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const coBangDC = await phepNam.coBang(pool, 'PhepNamDieuChinh');
    const ds = await phepNam.quyTheoNam(pool, nam, {});
    res.json({ success: true, data: { nam, chuaMigration: !coBangDC, denThang: ds.length ? ds[0].denThang : phepNam.denThangCua(nam, phepNam.homNayVN()),
      luat: { ngayMoiThang: phepNam.NGAY_PHEP_MOI_THANG, namMoiBacThamNien: phepNam.NAM_MOI_BAC_THAM_NIEN },
      rows: ds.map(o => ({ NhanVienID: o.NhanVienID, MaNhanVien: o.MaNhanVien, HoTen: o.HoTen, TenBoPhan: o.TenBoPhan, NgayVao: o.NgayVao, moc: o.moc, nguonMoc: o.nguonMoc,
        dauKy: o.dauKy, dieuChinh: o.dieuChinh, pTheoThang: o.pTheoThang, quy: o.quy })) } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
/* Quỹ + đơn CỦA TÔI (+ đơn chờ tôi duyệt). */
router.get('/chamcong/phepnam/cuatoi', requireAuth, requireChucNang('MYPAY', 'nghiphepcuatoi', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const nvId = await nhanVienCuaPhien(pool, req);
    const hr = laHRDuyet(req.session.user);
    const { sel, coTT } = await selPhieuNghiDayDu(pool);
    const duoiQuyen = nvId ? await phepNam.dsNguoiDuoiQuyen(pool, nvId) : [];
    let quy = null, donCuaToi = [];
    if (nvId) {
      const ds = await phepNam.quyTheoNam(pool, nam, { nhanVienId: nvId });
      const o = ds[0];
      if (o) quy = { nam, denThang: o.denThang, moc: o.moc, nguonMoc: o.nguonMoc, dauKy: o.dauKy, dieuChinh: o.dieuChinh, pTheoThang: o.pTheoThang, q: o.quy };
      donCuaToi = (await pool.request().input('nv', sql.Int, nvId).input('n', sql.Int, nam)
        .query(`${sel} WHERE p.NhanVienID = @nv AND (YEAR(p.TuNgay) = @n OR YEAR(p.DenNgay) = @n) ORDER BY p.TuNgay DESC, p.PhieuNghiID DESC`)).recordset;
    }
    let choDuyet = [];
    if (coTT && (hr || duoiQuyen.length)) {
      const rq = pool.request();
      let dk = `p.TrangThai = N'${nghiPhep.TT_CHO_DUYET}'`;
      if (!hr) dk += ` AND p.NhanVienID IN (${duoiQuyen.map(x => Number(x.NhanVienID)).join(',') || '0'})`;
      choDuyet = (await rq.query(`${sel} WHERE ${dk} ORDER BY p.CreatedAt`)).recordset;
    }
    res.json({ success: true, data: { linked: !!nvId, nam, quy, donCuaToi, choDuyet, laHR: hr, laQuanLy: duoiQuyen.length > 0, duoiQuyen, coDuyet: coTT, loai: nghiPhep.LOAI_NGHI } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
/* HR: điều chỉnh quỹ — DauKy ("còn X đến hết tháng T", mỗi năm một dòng), Thuong, DieuChinh. */
router.post('/chamcong/phepnam/dieuchinh', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'nghiphepnam'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await phepNam.coBang(pool, 'PhepNamDieuChinh'))) return res.status(400).json({ success: false, message: 'Chưa chạy database/migration_v916.sql — chưa có bảng điều chỉnh quỹ phép.' });
    const b = req.body || {};
    const nhanVienId = parseInt(b.nhanVienId, 10), nam = parseInt(b.nam, 10) || new Date().getFullYear();
    const loai = String(b.loai || '').trim();
    const soNgay = Number(b.soNgay);
    if (!nhanVienId) return res.status(400).json({ success: false, message: 'Chọn nhân viên.' });
    if (!phepNam.LOAI_DIEU_CHINH[loai]) return res.status(400).json({ success: false, message: 'Loại không hợp lệ (DauKy / Thuong / DieuChinh).' });
    if (!Number.isFinite(soNgay) || Math.abs(soNgay) > 60) return res.status(400).json({ success: false, message: 'Số ngày không hợp lệ (tối đa 60).' });
    if (loai !== 'DieuChinh' && soNgay < 0) return res.status(400).json({ success: false, message: 'Số dư đầu kỳ / phép thưởng không âm — dùng Điều chỉnh (−) nếu cần trừ.' });
    const lyDo = String(b.lyDo || '').trim().slice(0, 255);
    if (loai !== 'DauKy' && !lyDo) return res.status(400).json({ success: false, message: 'Ghi lý do (vì sao cộng / trừ).' });
    let denHetThang = null;
    if (loai === 'DauKy') {
      denHetThang = parseInt(b.denHetThang, 10);
      if (!(denHetThang >= 0 && denHetThang <= 12)) return res.status(400).json({ success: false, message: 'Số dư đầu kỳ phải ghi "đến hết tháng" (0–12; 0 = từ đầu năm máy tự cộng).' });
      /* Một người một năm một dòng đầu kỳ: có rồi thì GHI ĐÈ (HR sửa số), không chèn thêm. */
      await pool.request().input('nv', sql.Int, nhanVienId).input('n', sql.Int, nam).input('sn', sql.Decimal(5, 1), soNgay).input('t', sql.TinyInt, denHetThang)
        .input('ly', sql.NVarChar(255), lyDo || null).input('u', sql.Int, req.session.user.userId).query(`
        IF EXISTS (SELECT 1 FROM PhepNamDieuChinh WHERE NhanVienID=@nv AND Nam=@n AND Loai=N'DauKy')
          UPDATE PhepNamDieuChinh SET SoNgay=@sn, DenHetThang=@t, LyDo=@ly, NguoiTaoID=@u, Ngay=CAST(SYSDATETIME() AS DATE) WHERE NhanVienID=@nv AND Nam=@n AND Loai=N'DauKy'
        ELSE INSERT INTO PhepNamDieuChinh (NhanVienID, Nam, Loai, SoNgay, DenHetThang, LyDo, NguoiTaoID) VALUES (@nv, @n, N'DauKy', @sn, @t, @ly, @u)`);
    } else {
      await pool.request().input('nv', sql.Int, nhanVienId).input('n', sql.Int, nam).input('loai', sql.NVarChar(12), loai).input('sn', sql.Decimal(5, 1), soNgay)
        .input('ly', sql.NVarChar(255), lyDo).input('u', sql.Int, req.session.user.userId)
        .query('INSERT INTO PhepNamDieuChinh (NhanVienID, Nam, Loai, SoNgay, LyDo, NguoiTaoID) VALUES (@nv, @n, @loai, @sn, @ly, @u)');
    }
    /* Quỹ đổi ⇒ phần phép có lương của các tháng trong năm có thể đổi ⇒ đánh dấu bảng lương tháng này tính lại (v9.53). */
    try { await bangLuongTuDong.danhDauGanDay(pool, `Điều chỉnh quỹ phép năm ${nam}: ${phepNam.LOAI_DIEU_CHINH[loai]} ${soNgay} ngày`); } catch (e) { /* bỏ qua */ }
    const ds = await phepNam.quyTheoNam(pool, nam, { nhanVienId });
    res.json({ success: true, data: { quy: ds[0] ? ds[0].quy : null } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.delete('/chamcong/phepnam/dieuchinh/:id', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'nghiphepnam'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const cu = (await pool.request().input('id', sql.Int, id).query('SELECT ID, NhanVienID, Nam, Loai, SoNgay FROM PhepNamDieuChinh WHERE ID=@id')).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không tìm thấy dòng điều chỉnh.' });
    await pool.request().input('id', sql.Int, id).query('DELETE FROM PhepNamDieuChinh WHERE ID=@id');
    try { await bangLuongTuDong.danhDauGanDay(pool, `Xoá điều chỉnh quỹ phép năm ${cu.Nam}: ${phepNam.LOAI_DIEU_CHINH[cu.Loai] || cu.Loai} ${cu.SoNgay} ngày`); } catch (e) { /* bỏ qua */ }
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* HR: chi tiết một người. */
router.get('/chamcong/phepnam/:nhanVienId', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'nghiphepnam'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const id = parseInt(req.params.nhanVienId, 10);
    if (!id) return res.status(400).json({ success: false, message: 'Thiếu nhân viên.' });
    const ds = await phepNam.quyTheoNam(pool, nam, { nhanVienId: id });
    const o = ds[0];
    if (!o) return res.status(404).json({ success: false, message: 'Không tìm thấy nhân viên.' });
    const { sel } = await selPhieuNghiDayDu(pool);
    const don = (await pool.request().input('nv', sql.Int, id).input('n', sql.Int, nam)
      .query(`${sel} WHERE p.NhanVienID = @nv AND p.Loai = N'P' AND (YEAR(p.TuNgay) = @n OR YEAR(p.DenNgay) = @n) ORDER BY p.TuNgay DESC`)).recordset;
    res.json({ success: true, data: { nam, nhanVien: { NhanVienID: o.NhanVienID, MaNhanVien: o.MaNhanVien, HoTen: o.HoTen, TenBoPhan: o.TenBoPhan, NgayVao: o.NgayVao, NgayHetThuViec: o.NgayHetThuViec, QuanLyID: o.QuanLyID },
      moc: o.moc, nguonMoc: o.nguonMoc, denThang: o.denThang, dauKy: o.dauKy, dieuChinh: o.dieuChinh, pTheoThang: o.pTheoThang, quy: o.quy, don } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
/* Nhân viên gửi đơn (P / KL) — chờ duyệt. Vượt quỹ vẫn gửi, trả về số vượt để màn hình nói "x ngày sẽ không lương". */
router.get('/chamcong/phieunghi/cuatoi', requireAuth, requireChucNang('MYPAY', 'nghiphepcuatoi', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const nvId = await nhanVienCuaPhien(pool, req);
    if (!nvId) return res.json({ success: true, data: { linked: false, rows: [] } });
    const { sel } = await selPhieuNghiDayDu(pool);
    const rows = (await pool.request().input('nv', sql.Int, nvId).query(`${sel} WHERE p.NhanVienID = @nv ORDER BY p.TuNgay DESC, p.PhieuNghiID DESC`)).recordset.slice(0, 200);
    res.json({ success: true, data: { linked: true, rows, loai: nghiPhep.LOAI_NGHI } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.post('/chamcong/phieunghi/cuatoi', requireAuth, requireChucNang('MYPAY', 'nghiphepcuatoi'), async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coCotTrangThai(pool))) return res.status(400).json({ success: false, message: 'Máy chủ chưa chạy migration_v916.sql — chưa gửi đơn xin nghỉ được. Báo HR tạo giấy giúp.' });
    const nvId = await nhanVienCuaPhien(pool, req);
    if (!nvId) return res.status(400).json({ success: false, message: 'Tài khoản chưa liên kết hồ sơ nhân viên — báo quản trị gắn (Quản lý User → Liên kết nhân viên).' });
    const b = Object.assign({}, req.body || {}, { nhanVienId: nvId, nguoiDuyet: '' });
    const loai = String(b.loai || 'P').trim().toUpperCase();
    if (loai !== 'P' && loai !== 'KL') return res.status(400).json({ success: false, message: 'Nhân viên chỉ tự gửi đơn Nghỉ phép (P) hoặc Nghỉ không lương (KL); thai sản / tai nạn do HR lập.' });
    b.loai = loai;
    const p = await chuanHoaPhieuNghi(pool, b);
    if (p.loi) return res.status(400).json({ success: false, message: p.loi });
    const homNay = nghiPhep.homNayVN();
    if (p.denNgay < homNay) return res.status(400).json({ success: false, message: 'Đơn tự gửi chỉ cho ngày nghỉ từ hôm nay trở đi — ngày đã qua thì báo HR tạo giấy.' });
    /* Trùng đơn: cùng người, chạm khoảng, chưa bị từ chối / huỷ. */
    const trung = (await pool.request().input('nv', sql.Int, nvId).input('tu', sql.Date, p.tuNgay).input('den', sql.Date, p.denNgay)
      .query(`SELECT TOP 1 SoPhieu, TrangThai FROM PhieuNghi WHERE NhanVienID=@nv AND TuNgay <= @den AND DenNgay >= @tu AND TrangThai IN (N'${nghiPhep.TT_CHO_DUYET}', N'${nghiPhep.TT_DA_DUYET}')`)).recordset[0];
    if (trung) return res.status(400).json({ success: false, message: `Đã có giấy ${trung.SoPhieu || ''} (${trung.TrangThai}) chạm khoảng ngày này.` });
    /* Quỹ còn lại tính đến tháng CUỐI của đơn (phép tháng sau đã được cộng khi tới tháng đó). */
    let vuot = 0, conLai = null;
    if (loai === 'P') {
      const nam = Number(p.tuNgay.slice(0, 4)), thangCuoi = Number(p.denNgay.slice(5, 7));
      const ds = await phepNam.quyTheoNam(pool, nam, { nhanVienId: nvId, denThang: Math.max(thangCuoi, phepNam.denThangCua(nam, homNay)) });
      const q = ds[0] && ds[0].quy;
      if (q) { conLai = q.conLai; vuot = Math.max(0, Math.round((p.soNgay - q.conLai) * 10) / 10); }
    }
    const soPhieu = await nghiPhep.sinhSoPhieuNghi(pool);
    const coNua = await coCotPhieuNghiNuaNgay(pool);
    const r = await pool.request().input('so', sql.NVarChar(20), soPhieu).input('nv', sql.Int, nvId).input('loai', sql.NVarChar(5), loai)
      .input('tu', sql.Date, p.tuNgay).input('den', sql.Date, p.denNgay).input('sn', sql.Decimal(5, 1), p.soNgay)
      .input('ly', sql.NVarChar(255), p.lyDo).input('nd', sql.NVarChar(100), p.nguoiDuyet).input('u', sql.Int, req.session.user.userId).input('nua', sql.Bit, p.nuaNgay ? 1 : 0)
      .input('tt', sql.NVarChar(20), nghiPhep.TT_CHO_DUYET)
      .query(`INSERT INTO PhieuNghi (SoPhieu, NhanVienID, Loai, TuNgay, DenNgay, SoNgay, LyDo, NguoiDuyet, NguoiTaoID, TrangThai, NguonTao${coNua ? ', NuaNgay' : ''})
              OUTPUT INSERTED.PhieuNghiID VALUES (@so, @nv, @loai, @tu, @den, @sn, @ly, @nd, @u, @tt, N'NV'${coNua ? ', @nua' : ''})`);
    /* Báo quản lý trực tiếp (có tài khoản) — HR xem ở tab Giấy nghỉ phép. */
    try {
      if (await phepNam.coCot(pool, 'NhanVien', 'QuanLyID')) {
        const ql = (await pool.request().input('nv', sql.Int, nvId).query('SELECT QuanLyID FROM NhanVien WHERE NhanVienID=@nv')).recordset[0];
        if (ql && ql.QuanLyID) await thongBaoChoNhanVien(pool, ql.QuanLyID, `${p.hoTen} gửi đơn ${nghiPhep.LOAI_NGHI[loai].toLowerCase()} ${soPhieu}: ${p.tuNgay.split('-').reverse().join('/')} → ${p.denNgay.split('-').reverse().join('/')} (${p.soNgay} ngày) — chờ bạn duyệt.`, '/#MYPAY/nghiphepcuatoi', 'phep-duyet');
      }
    } catch (e) { /* bỏ qua */ }
    res.json({ success: true, data: { PhieuNghiID: r.recordset[0].PhieuNghiID, SoPhieu: soPhieu, SoNgay: p.soNgay, conLai, vuot } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* Rút đơn = đổi trạng thái (không xoá dòng) ⇒ gác hành động 'edit' như lúc gửi — loadUserContext chỉ ép canView,
   nhóm từng Lưu ma trận với ô Xoá bỏ tick mà để mặc định DELETE→canDelete là 403 oan. */
router.delete('/chamcong/phieunghi/cuatoi/:id', requireAuth, requireChucNang('MYPAY', 'nghiphepcuatoi', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const nvId = await nhanVienCuaPhien(pool, req);
    const id = parseInt(req.params.id, 10);
    if (!nvId) return res.status(400).json({ success: false, message: 'Tài khoản chưa liên kết hồ sơ nhân viên.' });
    const cu = (await pool.request().input('id', sql.Int, id).query('SELECT PhieuNghiID, NhanVienID, TrangThai, SoPhieu FROM PhieuNghi WHERE PhieuNghiID=@id')).recordset[0];
    if (!cu || Number(cu.NhanVienID) !== nvId) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn của bạn.' });
    if (cu.TrangThai !== nghiPhep.TT_CHO_DUYET) return res.status(400).json({ success: false, message: `Đơn đang "${cu.TrangThai}" — chỉ rút được đơn đang chờ duyệt; đã duyệt thì báo HR sửa giấy.` });
    await pool.request().input('id', sql.Int, id).input('tt', sql.NVarChar(20), nghiPhep.TT_DA_HUY).query('UPDATE PhieuNghi SET TrangThai=@tt, UpdatedAt=SYSDATETIME() WHERE PhieuNghiID=@id');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.get('/chamcong/phieunghi/choduyet', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coCotTrangThai(pool))) return res.json({ success: true, data: { rows: [], coDuyet: false } });
    const hr = laHRDuyet(req.session.user);
    const nvId = await nhanVienCuaPhien(pool, req);
    const duoiQuyen = nvId ? await phepNam.dsNguoiDuoiQuyen(pool, nvId) : [];
    if (!hr && !duoiQuyen.length) return res.json({ success: true, data: { rows: [], coDuyet: true, laHR: false, laQuanLy: false } });
    const { sel } = await selPhieuNghiDayDu(pool);
    let dk = `p.TrangThai = N'${nghiPhep.TT_CHO_DUYET}'`;
    if (!hr) dk += ` AND p.NhanVienID IN (${duoiQuyen.map(x => Number(x.NhanVienID)).join(',')})`;
    const rows = (await pool.request().query(`${sel} WHERE ${dk} ORDER BY p.CreatedAt`)).recordset;
    res.json({ success: true, data: { rows, coDuyet: true, laHR: hr, laQuanLy: duoiQuyen.length > 0 } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
async function quyenDuyetDon(pool, req, don) {
  if (laHRDuyet(req.session.user)) return true;
  const nvId = await nhanVienCuaPhien(pool, req);
  if (!nvId) return false;
  return (await phepNam.dsNguoiDuoiQuyen(pool, nvId)).some(x => Number(x.NhanVienID) === Number(don.NhanVienID));
}
router.post('/chamcong/phieunghi/:id/duyet', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coCotTrangThai(pool))) return res.status(400).json({ success: false, message: 'Chưa chạy migration_v916.sql.' });
    const id = parseInt(req.params.id, 10);
    const cu = (await pool.request().input('id', sql.Int, id).query(`SELECT p.PhieuNghiID, p.SoPhieu, p.NhanVienID, p.Loai, p.SoNgay, p.TrangThai,
      CONVERT(varchar(10), p.TuNgay, 23) AS TuNgay, CONVERT(varchar(10), p.DenNgay, 23) AS DenNgay, nv.HoTen FROM PhieuNghi p JOIN NhanVien nv ON nv.NhanVienID = p.NhanVienID WHERE p.PhieuNghiID=@id`)).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn.' });
    if (cu.TrangThai !== nghiPhep.TT_CHO_DUYET) return res.status(400).json({ success: false, message: `Đơn đang "${cu.TrangThai}", không duyệt lại được.` });
    if (!(await quyenDuyetDon(pool, req, cu))) return res.status(403).json({ success: false, message: 'Bạn không phải HR (Tính lương › Giấy nghỉ phép) và không phải quản lý trực tiếp của người này.' });
    /* Kiểm quỹ LÚC DUYỆT (số có thể đã đổi từ lúc gửi) — vượt vẫn duyệt, nhưng NÓI rõ cho cả hai bên. */
    let vuot = 0, conLai = null;
    if (cu.Loai === 'P') {
      const nam = Number(cu.TuNgay.slice(0, 4)), thangCuoi = Number(cu.DenNgay.slice(5, 7));
      const ds = await phepNam.quyTheoNam(pool, nam, { nhanVienId: cu.NhanVienID, denThang: Math.max(thangCuoi, phepNam.denThangCua(nam, phepNam.homNayVN())) });
      const q = ds[0] && ds[0].quy;
      if (q) { conLai = q.conLai; vuot = Math.max(0, Math.round((Number(cu.SoNgay) - q.conLai) * 10) / 10); }
    }
    /* Người duyệt ký tên trên giấy in: tên người đang đăng nhập (ô NguoiDuyet là CHỮ, dùng cho bản in). */
    const tenDuyet = String(req.session.user.hoTen || req.session.user.username || '').slice(0, 100);
    await pool.request().input('id', sql.Int, id).input('u', sql.Int, req.session.user.userId).input('tt', sql.NVarChar(20), nghiPhep.TT_DA_DUYET).input('ten', sql.NVarChar(100), tenDuyet || null)
      .query('UPDATE PhieuNghi SET TrangThai=@tt, NguoiDuyetID=@u, DuyetLuc=SYSDATETIME(), NguoiDuyet=ISNULL(NguoiDuyet, @ten), UpdatedAt=SYSDATETIME() WHERE PhieuNghiID=@id');
    /* Duyệt xong MỚI vào chấm công (máy thắng giấy như cũ) + đánh dấu bảng lương tính lại. */
    await apVaDanhDauPhieuNghi(pool, [{ tu: cu.TuNgay, den: cu.DenNgay }], `Duyệt ${(nghiPhep.LOAI_NGHI[cu.Loai] || 'giấy nghỉ').toLowerCase()} ${cu.SoPhieu || ('#' + id)} — ${cu.HoTen}`);
    await thongBaoChoNhanVien(pool, cu.NhanVienID, `Đơn ${cu.SoPhieu || ''} (${cu.TuNgay.split('-').reverse().join('/')} → ${cu.DenNgay.split('-').reverse().join('/')}, ${Number(cu.SoNgay)} ngày) đã được DUYỆT.${vuot > 0 ? ` Lưu ý: vượt quỹ phép ${vuot} ngày — phần vượt KHÔNG lương.` : ''}`, '/#MYPAY/nghiphepcuatoi', 'phep-kq');
    res.json({ success: true, data: { SoPhieu: cu.SoPhieu, SoNgay: Number(cu.SoNgay), conLai, vuot } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.post('/chamcong/phieunghi/:id/tuchoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    if (!(await nghiPhep.coCotTrangThai(pool))) return res.status(400).json({ success: false, message: 'Chưa chạy migration_v916.sql.' });
    const id = parseInt(req.params.id, 10);
    const lyDo = String((req.body || {}).lyDo || '').trim().slice(0, 255);
    if (!lyDo) return res.status(400).json({ success: false, message: 'Ghi lý do từ chối để nhân viên biết.' });
    const cu = (await pool.request().input('id', sql.Int, id).query(`SELECT p.PhieuNghiID, p.SoPhieu, p.NhanVienID, p.TrangThai, CONVERT(varchar(10), p.TuNgay, 23) AS TuNgay, CONVERT(varchar(10), p.DenNgay, 23) AS DenNgay FROM PhieuNghi p WHERE p.PhieuNghiID=@id`)).recordset[0];
    if (!cu) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn.' });
    if (cu.TrangThai !== nghiPhep.TT_CHO_DUYET) return res.status(400).json({ success: false, message: `Đơn đang "${cu.TrangThai}".` });
    if (!(await quyenDuyetDon(pool, req, cu))) return res.status(403).json({ success: false, message: 'Bạn không có quyền duyệt đơn của người này.' });
    await pool.request().input('id', sql.Int, id).input('u', sql.Int, req.session.user.userId).input('tt', sql.NVarChar(20), nghiPhep.TT_TU_CHOI).input('ly', sql.NVarChar(255), lyDo)
      .query('UPDATE PhieuNghi SET TrangThai=@tt, NguoiDuyetID=@u, DuyetLuc=SYSDATETIME(), LyDoTuChoi=@ly, UpdatedAt=SYSDATETIME() WHERE PhieuNghiID=@id');
    await thongBaoChoNhanVien(pool, cu.NhanVienID, `Đơn ${cu.SoPhieu || ''} (${cu.TuNgay.split('-').reverse().join('/')} → ${cu.DenNgay.split('-').reverse().join('/')}) bị TỪ CHỐI: ${lyDo}`, '/#MYPAY/nghiphepcuatoi', 'phep-kq');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* === v10.42 PHEP NAM — KET THUC === */

/* v9.69 (Nguyen 16/11: "Bảng lương của tôi thêm bảng chấm công của nhân viên đó bên cạnh — lấy bảng giờ vào giờ ra"):
   TỰ PHỤC VỤ, chỉ requireAuth, người = Users.NhanVienID của phiên (như /bangluong/cuatoi). Trả ngày/giờ dạng CHUỖI
   (CONVERT) — driver useUTC=true, trả Date là lệch +7 (bài học /chamcong/:id/excel). Đường literal /chamcong/cuatoi
   phải đứng TRƯỚC /chamcong/:nhanVienId.
   v9.99 (Nguyen 23/11: "Sửa thành 1 chức năng bảng chấm công trong bảng lương của tôi. Vẫn auto có khi tạo user"):
   bảng này nay là CHỨC NĂNG riêng MYPAY/chamcongcuatoi ⇒ gác thêm requireChucNang cho khớp với màn hình
   (bỏ tick ở Ma trận phân quyền thì vừa mất menu vừa chặn ở máy chủ — không để màn hình khóa chặt hơn máy chủ).
   KHÔNG dùng coQuyenChucNang: chức năng này MacDinhCho = 1 (ai cũng có), thiếu dòng cấu hình = CHO QUA. */
router.get('/chamcong/cuatoi', requireAuth, requireChucNang('MYPAY', 'chamcongcuatoi', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const u = (await pool.request().input('uid', sql.Int, req.session.user.userId).query('SELECT NhanVienID FROM Users WHERE UserID=@uid')).recordset[0];
    if (!u || !u.NhanVienID) return res.json({ success: true, data: { linked: false, rows: [] } });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const rows = (await pool.request().input('id', sql.Int, u.NhanVienID).input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT CONVERT(varchar(10), Ngay, 23) AS Ngay, MaCham, SoCong, SoGioLam,
             CONVERT(varchar(5), GioVao, 108) AS GioVao, CONVERT(varchar(5), GioRa, 108) AS GioRa,
             ISNULL(GioTangCaThuong,0) AS GioTangCaThuong, ISNULL(GioTangCaChuNhat,0) AS GioTangCaChuNhat, ISNULL(GioTangCaLeTet,0) AS GioTangCaLeTet,
             Nguon, GhiChu
      FROM ChamCongNgay WHERE NhanVienID=@id AND YEAR(Ngay)=@n AND MONTH(Ngay)=@t ORDER BY Ngay`)).recordset;
    const tong = rows.reduce((s, r) => { s.cong += Number(r.SoCong) || 0; s.ot += (Number(r.GioTangCaThuong) || 0) + (Number(r.GioTangCaChuNhat) || 0) + (Number(r.GioTangCaLeTet) || 0); return s; }, { cong: 0, ot: 0 });
    res.json({ success: true, data: { linked: true, nam, thang, rows, tongCong: tong.cong, tongGioTangCa: tong.ot } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

// Chi tiet cham cong theo ngay cua 1 nhan vien trong thang (de sua tay).
router.get('/chamcong/:nhanVienId', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    const rows = (await pool.request().input('id', sql.Int, parseInt(req.params.nhanVienId, 10)).input('n', sql.Int, nam).input('t', sql.Int, thang)
      .query(`SELECT * FROM ChamCongNgay WHERE NhanVienID=@id AND YEAR(Ngay)=@n AND MONTH(Ngay)=@t ORDER BY Ngay`)).recordset;
    res.json({ success: true, data: rows });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

// Luu (upsert) 1 dong cham cong ngay - sua tay (danh dau Nguon='ThuCong' de tong hop khong ghi de).
router.post('/chamcong/ngay', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body;
    /* v10.71: chấm công là đầu vào của Lương công nhật ⇒ tháng đã chốt thì không sửa tay nữa
       (Nguyen chọn "khoá luôn nguồn của tháng đó"). Cùng một hàm chặn với sản lượng/tiến độ. */
    await chotLuong.chanNeuChot(pool, b.ngay, 'sửa chấm công');
    await pool.request()
      .input('NhanVienID', sql.Int, b.nhanVienId).input('Ngay', sql.Date, b.ngay)
      .input('MaCham', sql.NVarChar, nn(b.maCham)).input('SoCong', sql.Decimal(4, 2), Number(b.soCong) || 0)
      .input('GioTC', sql.Decimal(5, 2), Number(b.gioTangCaThuong) || 0).input('GioCN', sql.Decimal(5, 2), Number(b.gioTangCaChuNhat) || 0).input('GioLe', sql.Decimal(5, 2), Number(b.gioTangCaLeTet) || 0)
      .input('CaDem', sql.Bit, b.caDem ? 1 : 0).input('GhiChu', sql.NVarChar, nn(b.ghiChu))
      .query(`MERGE ChamCongNgay AS t USING (SELECT @NhanVienID AS NhanVienID, @Ngay AS Ngay) AS s
        ON t.NhanVienID=s.NhanVienID AND t.Ngay=s.Ngay
        WHEN MATCHED THEN UPDATE SET MaCham=@MaCham,SoCong=@SoCong,GioTangCaThuong=@GioTC,GioTangCaChuNhat=@GioCN,GioTangCaLeTet=@GioLe,CaDem=@CaDem,GhiChu=@GhiChu,Nguon=N'ThuCong'
        WHEN NOT MATCHED THEN INSERT (NhanVienID,Ngay,MaCham,SoCong,GioTangCaThuong,GioTangCaChuNhat,GioTangCaLeTet,CaDem,GhiChu,Nguon)
          VALUES (@NhanVienID,@Ngay,@MaCham,@SoCong,@GioTC,@GioCN,@GioLe,@CaDem,@GhiChu,N'ThuCong');`);
    // v9.53: sửa tay một ngày ⇒ tháng của ngày đó cần tính lại.
    await bangLuongTuDong.danhDauTheoNgay(pool, b.ngay, 'Sửa tay chấm công ngày ' + bangLuongTuDong.ddmmyyyy(b.ngay));
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ================================================================
   4. BANG LUONG CONG NHAT (engine - theo cong thuc BANG LUONG cua luong.xlsm)
   ================================================================ */
// Tinh cho 1 (nhan vien, contract, cham cong) 1 dong luong. Config-driven.
// Cong thuc (khop file): LuongNgayCong = round(LuongCB * Cong / CongChuan);
//   phu cap chia theo cong; TN mien thue = an ca + trang phuc; TN chiu thue = luong ngay cong +
//   xang xe + dien thoai + thuong; BH NLD = LuongCB * (8+1.5+1)%; giam tru ban than + NPT;
//   thue TNCN theo bieu bac; Thuc linh = TN chiu thue - BH - thue + TN mien thue - tam ung.
/* v9.45: bộ tính v6.1 (`tinhLuongCongNhat`) ĐÃ GỠ — nó chép từ luong.xlsm tháng 7 và SAI MÔ HÌNH so
   với bảng lương thực tế (có thuế + giảm trừ mà thực tế không áp; thiếu thử việc/KPI/chức vụ/chuyên
   cần; OT không cộng). Thay bằng `tinhLuongV945` ở utils/luongCongNhat.js — thuần túy, có bộ kiểm chạy
   thật trên 47 dòng của bảng T10/2026. */

/* Dò cột v890 trên HopDongLaoDong — KHÔNG cache (bài học v9.35: cache sống qua migration). Có cột
   `KieuLuong` là có cả bộ. Chưa migration thì các cột mới đọc NULL ⇒ bộ tính lùi về 'Thang', không BH,
   không thưởng — vẫn chạy, nhưng màn hình phải nói "chưa chạy migration_v890". */
async function coCotHopDongV890(pool) {
  const r = (await pool.request().query("SELECT COL_LENGTH('HopDongLaoDong','KieuLuong') AS c")).recordset[0] || {};
  return r.c != null;
}
async function coBang(pool, ten) {
  const r = (await pool.request().input('t', sql.NVarChar, ten).query('SELECT OBJECT_ID(@t) AS o')).recordset[0] || {};
  return r.o != null;
}

// Tinh & luu bang luong cong nhat cho 1 thang (ghi de snapshot chi tiet).
router.post('/bangluong/tinh', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.body.nam, 10), thang = parseInt(req.body.thang, 10);
    if (!nam || !thang) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng.' });
    /* v9.53: đọc mốc cờ TRƯỚC khi tính, ghi nhận SAU — bấm tay xong thì nợ "cần tính lại" đã trả, lần
       mở tab sau không tính thêm lần nữa (trừ khi có biến động đến đúng lúc đang tính — mốc `lan` lệch). */
    const moc = await bangLuongTuDong.docMoc(pool, nam, thang);
    const kq = await tinhBangLuongThang(pool, nam, thang, req.session.user.userId);
    kq.lanCuoi = await bangLuongTuDong.ghiNhanDaTinh(pool, nam, thang, kq, moc, 'tay');
    res.json({ success: true, data: kq });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* === v9.53 TINH BANG LUONG THANG — BAT DAU === */
/* v9.53: ruột của nút "Tính lương" tách thành hàm để utils/bangLuongTuDong.js gọi lại khi có biến động
   (một nghiệp vụ, một luồng — như v9.49 tách tongHopChamCongThang). NỘI DUNG GIỮ NGUYÊN, chỉ đổi:
   · res.status(400) khi đã chốt → ném Error có cờ `daChot` (route trả 400 cùng câu như cũ);
   · req.session.user.userId → tham số `userId`; null = tự tính ⇒ GIỮ NguoiLapID cũ của bảng
     (bảng tự tính lại lúc nhân viên mở "Lương của tôi" không được ghi tên nhân viên đó là người lập).
   Trả về đúng `data` route từng trả: { bangLuongID, soNhanVien, thieuHopDong, canhBao, truThue }. */
async function tinhBangLuongThang(pool, nam, thang, userId) {
  {
    /* 🔴 v9.32 — CHẶN TÍNH LẠI KHI ĐÃ CHỐT, Ở MÁY CHỦ.
       Màn hình vốn chỉ GIẤU nút khi đã chốt (module.payroll.js), và câu xác nhận lúc chốt hứa
       "sau khi chốt sẽ không tính lại được" — nhưng máy chủ chưa bao giờ chặn: một tab mở từ trước
       lúc chốt vẫn còn nút. Trước v9.32 lỗ này tương đối lành (tính lại ra cùng số). Nay đầu vào
       tiền nằm ở phân hệ KHÁC: kế toán công nợ sửa/xóa một phiếu chi tạm ứng, rồi ai đó bên nhân sự
       bấm Tính lương lại ⇒ bảng lương ĐÃ CHỐT đổi tiền, hai người không biết nhau đang làm gì. */
    const dcHeader = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
      .query(`SELECT TrangThai FROM BangLuong WHERE Nam=@n AND Thang=@t AND Loai=N'CongNhat'`)).recordset[0];
    if (dcHeader && String(dcHeader.TrangThai || '').trim() === 'Đã chốt') {
      const eChot = new Error(`Bảng lương tháng ${thang}/${nam} ĐÃ CHỐT nên không tính lại được. `
          + 'Muốn sửa thì bỏ chốt trước — và nhớ là tính lại sẽ lấy số tạm ứng MỚI NHẤT từ phiếu chi.');
      eChot.daChot = true;
      throw eChot;
    }
    const cfg = await getConfig(pool);
    const congChuan = await getCongChuan(pool, nam, thang);
    const brackets = await getBrackets(pool);
    const coV890 = await coCotHopDongV890(pool);
    const coV882 = (await pool.request().query("SELECT COL_LENGTH('HopDongLaoDong','QuyKPI') AS c")).recordset[0].c != null;
    const coBLv890 = (await pool.request().query("SELECT COL_LENGTH('BangLuongChiTiet','KieuLuong') AS c")).recordset[0].c != null;
    const coBLKhongPhep = (await pool.request().query("SELECT COL_LENGTH('BangLuongChiTiet','SoKhongPhep') AS c")).recordset[0].c != null;   // v9.55
    /* v10.42: phép trong quỹ năm trả nguyên lương CB (migration_v916). Cột chưa có ⇒ tính như cũ (phép không lương) và nói. */
    const coBLPhepCL = (await pool.request().query("SELECT COL_LENGTH('BangLuongChiTiet','SoPhepCoLuong') AS c")).recordset[0].c != null;
    let quyPhepMap = new Map(), loiQuyPhep = null;
    if (coBLPhepCL) { try { quyPhepMap = await phepNam.conTruocThang(pool, nam, thang); } catch (ePN) { console.warn('[payroll] quỹ phép năm: ' + ePN.message); quyPhepMap = new Map(); loiQuyPhep = ePN.message; } }
    /* v9.73: snapshot KieuThuong nhiều kiểu cần cột ≥ NVARCHAR(50) (migration_v899). Cột cũ 10 ký tự ⇒ ghi kiểu ĐẦU + cảnh báo,
       không để INSERT vỡ (tiền vẫn đúng — chỉ nhãn trên phiếu thiếu). */
    const doDaiBLKieu = (await pool.request().query("SELECT COL_LENGTH('BangLuongChiTiet','KieuThuong') AS c")).recordset[0].c;
    /* v9.73 (Nguyen 17/11: "phiếu lương tách Thưởng KPI + Thưởng chuyên cần 2 dòng riêng"): ảnh chụp từng phần
       ThuongKPI / ThuongSP / ThuongCC (migration_v899) — Thuong vẫn là tổng, cột cũ không đổi nghĩa. */
    const coBLThuongPhan = (await pool.request().query("SELECT COL_LENGTH('BangLuongChiTiet','ThuongKPI') AS c")).recordset[0].c != null;
    let daBaoKieuHep = false;
    const ktSnapshot = (s) => {
      const v = String(s || '');
      if (!v) return null;
      if (doDaiBLKieu == null || doDaiBLKieu >= 100 || v.length <= 10) return v;
      if (!daBaoKieuHep) { daBaoKieuHep = true; canhBao.push('Chưa chạy migration_v899.sql — cột Kiểu thưởng của bảng lương chỉ ghi được MỘT kiểu, phiếu lương sẽ thiếu nhãn (tiền vẫn đủ).'); }
      return v.split(',')[0];
    };
    const cuoiThang = `${nam}-${String(thang).padStart(2, '0')}-${new Date(nam, thang, 0).getDate()}`;

    /* ================================================================================================
       v9.45 — HỢP ĐỒNG LÀ NGUỒN THÔNG SỐ LƯƠNG (Nguyen: "ký hợp đồng có lựa chọn theo KPI hay theo SP").
       Lấy hợp đồng Hiệu lực có TuNgay ≤ cuối tháng, mới nhất. KHÔNG CÓ HỢP ĐỒNG = KHÔNG TÍNH — liệt kê
       riêng để nhân sự thấy ai còn thiếu, thay vì chèn một dòng toàn số 0 vào bảng lương (bản v6.1 làm
       thế, và dòng 0 đồng trông như "người này không có lương" chứ không phải "chưa khai").
       Cột v890 chưa có (chưa migration) ⇒ CAST NULL để câu SQL vẫn chạy.
       ================================================================================================ */
    const cotV890 = coV890
      ? 'hd.KieuLuong, hd.DonGiaNgay, hd.MucDongBH, hd.LuongCoDinhThang, CONVERT(varchar(10), hd.NgayHetThuViec, 23) AS NgayHetThuViec, hd.KieuThuong'
      : "CAST(NULL AS NVARCHAR(10)) AS KieuLuong, CAST(NULL AS DECIMAL(14,2)) AS DonGiaNgay, CAST(NULL AS DECIMAL(14,2)) AS MucDongBH, CAST(NULL AS DECIMAL(14,2)) AS LuongCoDinhThang, CAST(NULL AS varchar(10)) AS NgayHetThuViec, CAST(NULL AS NVARCHAR(10)) AS KieuThuong";
    const dauThang = `${nam}-${String(thang).padStart(2, '0')}-01`;
    /* v9.74 (migration_v900): ChuyenCanTinhCN — 1 (mặc định, khối sản xuất) = đếm mọi ngày của tháng kể cả CN;
       0 (văn phòng nghỉ CN) = CN không phải ngày phải đi làm. Cột chưa có ⇒ 1 (luật v9.72 giữ nguyên). */
    const coTinhCN = (await pool.request().query("SELECT COL_LENGTH('HopDongLaoDong','ChuyenCanTinhCN') AS c")).recordset[0].c != null;
    const cotTinhCN = coTinhCN ? 'ISNULL(hd.ChuyenCanTinhCN, 1) AS ChuyenCanTinhCN' : 'CAST(1 AS BIT) AS ChuyenCanTinhCN';
    /* v9.78 (migration_v904) thêm SoKmDiLam để tính xăng theo km; v9.79 Nguyen CHỐT LẠI xăng = đ/NGÀY × công
       ⇒ cột này KHÔNG còn dùng để tính. Vẫn SELECT ra để màn hình/hợp đồng hiển thị số cũ, không xóa dữ liệu. */
    const coKm = (await pool.request().query("SELECT COL_LENGTH('HopDongLaoDong','SoKmDiLam') AS c")).recordset[0].c != null;
    const cotKm = coKm ? 'hd.SoKmDiLam' : 'CAST(NULL AS DECIMAL(6,2)) AS SoKmDiLam';
    const cotV882 = coV882
      ? 'hd.PhuCapChucVu, hd.PhuCapChuyenCan, hd.QuyKPI, hd.SoCongXangXe, hd.SoCongAnTrua, hd.TyLeThuViec'
      : 'CAST(NULL AS DECIMAL(14,2)) AS PhuCapChucVu, CAST(NULL AS DECIMAL(14,2)) AS PhuCapChuyenCan, CAST(NULL AS DECIMAL(14,2)) AS QuyKPI, CAST(NULL AS DECIMAL(6,2)) AS SoCongXangXe, CAST(NULL AS DECIMAL(6,2)) AS SoCongAnTrua, CAST(NULL AS DECIMAL(5,2)) AS TyLeThuViec';
    const emps = (await pool.request().input('cuoi', sql.VarChar(10), cuoiThang).query(`
      SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, ISNULL(nv.SoNguoiPhuThuoc,0) AS SoNguoiPhuThuoc,
        CONVERT(varchar(10), nv.NgayVao, 23) AS NgayVao,
        hd.HopDongID, hd.LuongCoBan, hd.PhuCapAnCa, hd.PhuCapTrangPhuc, hd.PhuCapXangXe, hd.PhuCapDienThoai,
        CONVERT(varchar(10), hd.DenNgay, 23) AS DenNgay,
        ${cotV882}, ${cotV890}, ${cotTinhCN}, ${cotKm}
      FROM NhanVien nv
      OUTER APPLY (SELECT TOP 1 * FROM HopDongLaoDong h
                   WHERE h.NhanVienID=nv.NhanVienID AND h.TrangThai=N'Hiệu lực'
                     AND (h.TuNgay IS NULL OR h.TuNgay <= @cuoi)
                   ORDER BY h.TuNgay DESC, h.HopDongID DESC) hd
      ${/* ISNULL: NULL <> N'…' là UNKNOWN ⇒ người chưa khai trạng thái sẽ bị LOẠI mà không vào cả danh
           sách "thiếu hợp đồng" — biến mất không dấu vết (rà chéo v9.45). */''}
      WHERE ISNULL(nv.TrangThaiLaoDong, N'') <> N'Đã nghỉ việc'
      ORDER BY nv.HoTen`)).recordset;
    const coHopDong = emps.filter(e => e.HopDongID != null);
    const thieuHopDong = emps.filter(e => e.HopDongID == null).map(e => ({ NhanVienID: e.NhanVienID, MaNhanVien: e.MaNhanVien, HoTen: e.HoTen }));

    /* Chấm công cả tháng, MỘT truy vấn. Ngày và giờ lấy dạng CHUỖI (CONVERT) — driver useUTC=true làm
       Date lệch +7 nếu đọc getDate()/getHours(); xem ghi chú ở /chamcong/:id/excel. */
    const ccRows = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT NhanVienID, CONVERT(varchar(10), Ngay, 23) AS ngay, MaCham AS maCham, SoCong AS soCong,
             CONVERT(varchar(5), GioVao, 108) AS gioVao,
             ISNULL(GioTangCaThuong,0)+ISNULL(GioTangCaChuNhat,0)+ISNULL(GioTangCaLeTet,0) AS gioOT
      FROM ChamCongNgay WHERE YEAR(Ngay)=@n AND MONTH(Ngay)=@t`)).recordset;
    const ccTheoNV = new Map();
    ccRows.forEach(r => { if (!ccTheoNV.has(r.NhanVienID)) ccTheoNV.set(r.NhanVienID, []); ccTheoNV.get(r.NhanVienID).push(r); });
    const { chung: cfgCCChung, theoNhanVien: cfgCCTheoNV } = await getCfgChamCongTheoNhom(pool);

    /* KPI tháng + thưởng theo sản phẩm (bảng mới v890 — chưa có thì coi như trống). */
    const kpiMap = new Map(), spMap = new Map();
    if (await coBang(pool, 'DanhGiaKPI')) {
      (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
        .query('SELECT NhanVienID, DiemKPI, TienGhiDe FROM DanhGiaKPI WHERE Nam=@n AND Thang=@t')).recordset
        .forEach(r => kpiMap.set(r.NhanVienID, r));
    }
    if (await coBang(pool, 'ThuongSanPhamThang')) {
      (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
        .query('SELECT NhanVienID, SUM(SoLuong*DonGia) AS Tien FROM ThuongSanPhamThang WHERE Nam=@n AND Thang=@t GROUP BY NhanVienID')).recordset
        .forEach(r => spMap.set(r.NhanVienID, Number(r.Tien) || 0));
    }
    /* v9.67: + thưởng theo sản phẩm TỪ LỆNH SX (may mẫu / ảnh / video — bảng SanLuongTheoLenh, migration_v895;
       đơn giá tra từ hợp đồng hiệu lực cuối tháng, tên không khớp = 0). Cộng với phần nhập tay ở trên. */
    (await sanLuongTheoLenh.thuongTheoThang(pool, nam, thang))
      .forEach((o, nvId) => spMap.set(nvId, (spMap.get(nvId) || 0) + (Number(o.tien) || 0)));
    /* v9.55: bậc thưởng chuyên cần của từng hợp đồng (KieuThuong='ChuyenCan'; bảng HopDongChuyenCan, migration_v892). */
    const bacMap = new Map();
    const hdIdsBac = coHopDong.filter(e => coKieu(e.KieuThuong, 'ChuyenCan')).map(e => Number(e.HopDongID) || 0).filter(Boolean);   // v9.73: nhiều kiểu
    if (hdIdsBac.length && await coBang(pool, 'HopDongChuyenCan')) {
      /* v9.72: + SoNgayNghiToiDa (migration_v898) — bậc theo SỐ NGÀY NGHỈ; cột chưa có ⇒ NULL ⇒ luật cũ. */
      const coNghi = (await pool.request().query("SELECT COL_LENGTH('HopDongChuyenCan','SoNgayNghiToiDa') AS c")).recordset[0].c != null;
      (await pool.request().query(`SELECT HopDongID, SoCong, TienThuong, ${coNghi ? 'SoNgayNghiToiDa' : 'CAST(NULL AS DECIMAL(5,1)) AS SoNgayNghiToiDa'} FROM HopDongChuyenCan WHERE HopDongID IN (${hdIdsBac.join(',')})`)).recordset
        .forEach(r => { if (!bacMap.has(r.HopDongID)) bacMap.set(r.HopDongID, []); bacMap.get(r.HopDongID).push({ SoCong: Number(r.SoCong), TienThuong: Number(r.TienThuong), SoNgayNghiToiDa: r.SoNgayNghiToiDa == null ? null : Number(r.SoNgayNghiToiDa) }); });
    }
    /* v9.72/v9.74: số ngày của tháng, lễ, có mặt cho chuyên cần theo ngày nghỉ — tính từng người ở ngayChuyenCanThang (CN theo hợp đồng). */
    /* v9.55: "không phép" = ngày làm việc (bỏ CN + lễ chung, từ ngày vào, tới hôm nay) không có dòng chấm công nào.
       Lễ lấy từ cấu hình chấm công đã hợp nhất với bảng NgayLeChung (getCauHinhChamCong). */
    const ngayLeSet = new Set((cfgCCChung.ngayLe || []).map(s => String(s).slice(0, 10)));
    const homNay = nghiPhep.homNayVN();

    // Upsert header. v9.53: @u NULL (tự tính) thì GIỮ người lập cũ.
    await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).input('u', sql.Int, userId == null ? null : userId)
      .query(`MERGE BangLuong AS t USING (SELECT @n AS Nam,@t AS Thang) AS s ON t.Nam=s.Nam AND t.Thang=s.Thang AND t.Loai=N'CongNhat'
        WHEN MATCHED THEN UPDATE SET NgayLap=CAST(SYSDATETIME() AS DATE), NguoiLapID=ISNULL(@u, t.NguoiLapID)
        WHEN NOT MATCHED THEN INSERT (Nam,Thang,Loai,NgayLap,NguoiLapID) VALUES (@n,@t,N'CongNhat',CAST(SYSDATETIME() AS DATE),@u);`);
    const header = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
      .query(`SELECT BangLuongID FROM BangLuong WHERE Nam=@n AND Thang=@t AND Loai=N'CongNhat'`)).recordset[0];
    const blId = header.BangLuongID;

    /* 🔴 v9.45 — GIỮ ĐIỀU CHỈNH TAY QUA LẦN TÍNH LẠI. Dòng DELETE dưới xóa sạch chi tiết; điều chỉnh
       (+/− có lý do, ví dụ Ngọc −200k nghỉ không phép) là số kế toán gõ, tính lại mà mất là cùng một họ
       lỗi với tạm ứng trước v9.32. Đọc ra trước, ghi lại sau. */
    const dieuChinhCu = new Map();
    if (coBLv890) {
      (await pool.request().input('id', sql.Int, blId)
        .query('SELECT NhanVienID, DieuChinh, LyDoDieuChinh FROM BangLuongChiTiet WHERE BangLuongID=@id')).recordset
        .forEach(r => dieuChinhCu.set(r.NhanVienID, { dieuChinh: Number(r.DieuChinh) || 0, lyDo: r.LyDoDieuChinh || null }));
    }
    /* 🔴 v9.32 — TẠM ỨNG LẤY TỪ PHIẾU CHI, KHÔNG PHẢI SỐ GÕ TAY. Tính bao nhiêu lần cũng ra một số. */
    const tamUngMap = await tongTamUngTheoThang(pool, nam, thang);

    /* DELETE + vòng INSERT trong MỘT giao dịch: lỗi giữa chừng (tràn decimal, mất kết nối) mà không có
       giao dịch thì bảng lương mất sạch dòng cũ, chỉ còn một phần dòng mới — bảng rác đang hiện trên
       màn (rà chéo v9.45). Mẫu `new sql.Request(tran)` theo dms.js. */
    const tran = new sql.Transaction(pool);
    await tran.begin();
    const canhBao = [];
    /* v9.79 (chốt lại: xăng = đ/NGÀY × công): hai danh sách gom cảnh báo, mỗi loại MỘT dòng thay vì 47 dòng rời. */
    const thieuXangNgay = [];      // có công mà hợp đồng chưa khai đơn giá xăng ⇒ xăng 0
    const nghiXangSoThang = [];    // đơn giá >= 100.000/ngày ⇒ gần như chắc còn là SỐ THÁNG của thời ≤ v9.68
    try {
    await new sql.Request(tran).input('id', sql.Int, blId).query('DELETE FROM BangLuongChiTiet WHERE BangLuongID=@id');
    for (const e of coHopDong) {
      const cfgCC = cfgCCTheoNV.get(e.NhanVienID) || cfgCCChung;
      const g = gomChamCong(ccTheoNV.get(e.NhanVienID) || [], e.NgayHetThuViec, cfgCC && cfgCC.gioVao, cfg.DiMuonChamChuocPhut);
      const kpi = kpiMap.get(e.NhanVienID);
      const dc = dieuChinhCu.get(e.NhanVienID) || { dieuChinh: 0, lyDo: null };
      const inp = Object.assign({}, e, g, {
        conThuViec: !!(e.NgayHetThuViec && String(e.NgayHetThuViec) >= cuoiThang),
        diemKPI: kpi ? kpi.DiemKPI : null,
        tienKPIGhiDe: kpi && kpi.TienGhiDe != null ? kpi.TienGhiDe : null,
        thuongSanPham: spMap.get(e.NhanVienID) || 0,
        bacChuyenCan: bacMap.get(e.HopDongID) || [],   // v9.55
        /* v9.72: chuyên cần theo ngày nghỉ — số ngày có mặt = số dòng chấm công có công > 0 (CN đi làm cũng tính).
           v9.74: hợp đồng ChuyenCanTinhCN = 0 (văn phòng nghỉ CN) ⇒ bỏ CN khỏi cả ba số (xem ngayChuyenCanThang). */
        ...ngayChuyenCanThang(nam, thang, ngayLeSet, ccTheoNV.get(e.NhanVienID) || [], e.ChuyenCanTinhCN !== false && Number(e.ChuyenCanTinhCN) !== 0),
        soKhongPhep: demKhongPhep({ nam, thang, homNay, ngayVao: e.NgayVao, ngayLe: ngayLeSet,
          dsNgayCoDong: (ccTheoNV.get(e.NhanVienID) || []).map(r => r.ngay) }),   // v9.55
        /* v10.42: phép có lương = min(P tháng này, quỹ còn TRƯỚC tháng này) — thứ tự tháng, phepNam.conTruocThang. */
        phepCoLuong: quyPhepMap.has(e.NhanVienID) ? phepNam.tachPhep(g.soPhep, quyPhepMap.get(e.NhanVienID).conTruoc).phepCoLuong : 0,
        tamUng: Number(tamUngMap.get(Number(e.NhanVienID))) || 0,
        dieuChinh: dc.dieuChinh
      });
      const c = tinhLuongV945(inp, cfg, congChuan, brackets);
      if (c.chuaDanhGiaKPI) canhBao.push(`${e.HoTen}: hợp đồng thưởng theo KPI nhưng tháng này CHƯA chấm điểm — đang tính 0.`);
      if (coKieu(c.kieuThuong, 'ChuyenCan') && !(bacMap.get(e.HopDongID) || []).length) canhBao.push(`${e.HoTen}: hợp đồng thưởng chuyên cần BẬC THANG nhưng chưa khai bậc nào — đang tính 0.`);
      if (coKieu(c.kieuThuong, 'ChuyenCan') && Number(e.PhuCapChuyenCan) > 0) canhBao.push(`${e.HoTen}: hợp đồng vừa khai phụ cấp chuyên cần cố định ${Number(e.PhuCapChuyenCan).toLocaleString('vi-VN')} vừa chọn thưởng chuyên cần bậc thang — chỉ tính BẬC THANG (khoản cố định bỏ qua).`);
      /* Hợp đồng còn "Hiệu lực" nhưng DenNgay đã qua trước đầu tháng: vẫn dùng (đổi nguồn im lặng là tệ
         hơn), nhưng phải nói — "quên đổi trạng thái" là chuyện thường ở xưởng đông người. */
      if (e.DenNgay && String(e.DenNgay) < dauThang) canhBao.push(`${e.HoTen}: hợp đồng đang dùng đã HẾT HẠN ${String(e.DenNgay).split('-').reverse().join('/')} nhưng còn trạng thái Hiệu lực — kiểm lại ở Nhân sự → Hợp đồng.`);
      if (c.kieuLuong === 'Ngay' && !(Number(e.DonGiaNgay) > 0)) canhBao.push(`${e.HoTen}: lương NGÀY nhưng hợp đồng chưa khai đơn giá ngày — lương = 0.`);
      if (c.kieuLuong === 'Thang' && !(Number(e.LuongCoBan) > 0) && !(Number(e.LuongCoDinhThang) > 0)) canhBao.push(`${e.HoTen}: hợp đồng chưa khai lương cơ bản — lương = 0.`);
      /* v10.46 — kiểu KHOÁN cố ý KHÔNG tính lương theo công (hai dòng trên vì thế không réo). Nhưng
         nếu hợp đồng vẫn còn số ở ba ô lương thì phải nói: người khai tưởng đã trả, thực tế bị bỏ qua. */
      if (c.kieuLuong === 'Khoan' && (Number(e.LuongCoBan) > 0 || Number(e.DonGiaNgay) > 0 || Number(e.LuongCoDinhThang) > 0))
        canhBao.push(`${e.HoTen}: hợp đồng kiểu KHOÁN nhưng vẫn khai lương cơ bản / đơn giá ngày / lương cố định — những ô đó KHÔNG được tính (tiền may lấy ở màn Lương khoán may). Xoá các ô đó cho khỏi hiểu nhầm.`);
      /* v9.79: xăng = đơn giá đ/NGÀY × công. Hai cái sai im lặng phải réo tên:
         (1) chưa khai đơn giá ⇒ mất xăng; (2) đơn giá to bất thường = còn là SỐ THÁNG ⇒ TRẢ THỪA cả chục triệu. */
      if (c.thieuXangNgay) thieuXangNgay.push(e.HoTen);
      if (c.xangNghiSoThang) nghiXangSoThang.push(`${e.HoTen} (${Number(e.PhuCapXangXe).toLocaleString('vi-VN')}/ngày ⇒ ${Number(c.pcXangXe).toLocaleString('vi-VN')})`);

      const rq = new sql.Request(tran).input('BangLuongID', sql.Int, blId).input('NhanVienID', sql.Int, e.NhanVienID)
        .input('Cong', sql.Decimal(6, 2), c.cong).input('LuongCoBan', sql.Decimal(14, 2), c.luongCB).input('LuongNgayCong', sql.Decimal(14, 2), c.luongNgayCong)
        .input('PcAnCa', sql.Decimal(14, 2), c.pcAnCa).input('PcTrangPhuc', sql.Decimal(14, 2), c.pcTrangPhuc).input('PcXangXe', sql.Decimal(14, 2), c.pcXangXe).input('PcDienThoai', sql.Decimal(14, 2), c.pcDienThoai)
        .input('TangCa', sql.Decimal(14, 2), c.tangCa).input('Thuong', sql.Decimal(14, 2), c.thuong).input('TnMienThue', sql.Decimal(14, 2), c.tnMienThue).input('TnChiuThue', sql.Decimal(14, 2), c.tnChiuThue)
        .input('BhxhNld', sql.Decimal(14, 2), c.bhxh).input('BhytNld', sql.Decimal(14, 2), c.bhyt).input('BhtnNld', sql.Decimal(14, 2), c.bhtn).input('TongBH', sql.Decimal(14, 2), c.tongBH)
        .input('GiamTruBanThan', sql.Decimal(14, 2), c.giamTruBanThan).input('GiamTruNPT', sql.Decimal(14, 2), c.giamTruNPT).input('TnTinhThue', sql.Decimal(14, 2), c.tnTinhThue)
        .input('ThueTNCN', sql.Decimal(14, 2), c.thue).input('TamUng', sql.Decimal(14, 2), c.tamUng).input('ThucLinh', sql.Decimal(14, 2), c.thucLinh);
      let cotThem = '', giaTriThem = '';
      if (coBLv890) {
        rq.input('KieuLuong', sql.NVarChar(10), c.kieuLuong).input('DonGiaNgay', sql.Decimal(14, 2), c.donGiaNgay)
          .input('CongThuViec', sql.Decimal(6, 2), c.congThuViec).input('CongChinhThuc', sql.Decimal(6, 2), c.congChinhThuc + c.congLe)
          .input('SoPhep', sql.Decimal(6, 2), c.soPhep).input('SoNgayMuon', sql.Int, c.soNgayMuon)
          .input('GioOT', sql.Decimal(7, 2), c.gioOT).input('DonGiaGioOT', sql.Decimal(14, 2), c.donGiaGioOT)
          .input('PcChucVu', sql.Decimal(14, 2), c.pcChucVu).input('ChuyenCan', sql.Decimal(14, 2), c.chuyenCan)
          .input('DieuChinh', sql.Decimal(14, 2), c.dieuChinh).input('LyDoDieuChinh', sql.NVarChar(255), dc.lyDo)
          .input('MucDongBH', sql.Decimal(14, 2), c.mucDongBH).input('DiemKPI', sql.Decimal(5, 2), c.diemKPI)
          .input('KieuThuong', sql.NVarChar(50), ktSnapshot(c.kieuThuong)).input('ThueDaTru', sql.Bit, c.thueDaTru ? 1 : 0);   // v9.73: 'KPI,SanPham' (BLCT.KieuThuong nới ở migration_v899)
        cotThem = ',KieuLuong,DonGiaNgay,CongThuViec,CongChinhThuc,SoPhep,SoNgayMuon,GioOT,DonGiaGioOT,PcChucVu,ChuyenCan,DieuChinh,LyDoDieuChinh,MucDongBH,DiemKPI,KieuThuong,ThueDaTru';
        giaTriThem = ',@KieuLuong,@DonGiaNgay,@CongThuViec,@CongChinhThuc,@SoPhep,@SoNgayMuon,@GioOT,@DonGiaGioOT,@PcChucVu,@ChuyenCan,@DieuChinh,@LyDoDieuChinh,@MucDongBH,@DiemKPI,@KieuThuong,@ThueDaTru';
      }
      if (coBLKhongPhep) {   // v9.55 (migration_v892) — cột riêng, dò riêng: máy chưa chạy v892 vẫn tính được
        rq.input('SoKhongPhep', sql.Decimal(6, 2), c.soKhongPhep);
        cotThem += ',SoKhongPhep'; giaTriThem += ',@SoKhongPhep';
      }
      if (coBLThuongPhan) {   // v9.73 (migration_v899) — từng phần thưởng để phiếu lương tách dòng
        rq.input('ThuongKPI', sql.Decimal(14, 2), Number(c.thuongKPI) || 0).input('ThuongSP', sql.Decimal(14, 2), Number(c.thuongSP) || 0).input('ThuongCC', sql.Decimal(14, 2), Number(c.thuongCC) || 0);
        cotThem += ',ThuongKPI,ThuongSP,ThuongCC'; giaTriThem += ',@ThuongKPI,@ThuongSP,@ThuongCC';
      }
      if (coBLPhepCL) {   // v10.42 (migration_v916) — ảnh chụp phép có lương + tiền, phiếu lương tách dòng
        rq.input('SoPhepCoLuong', sql.Decimal(6, 2), Number(c.phepCoLuong) || 0).input('LuongPhep', sql.Decimal(14, 2), Number(c.luongPhep) || 0);
        cotThem += ',SoPhepCoLuong,LuongPhep'; giaTriThem += ',@SoPhepCoLuong,@LuongPhep';
      }
      await rq.query(`INSERT INTO BangLuongChiTiet (BangLuongID,NhanVienID,Cong,LuongCoBan,LuongNgayCong,PcAnCa,PcTrangPhuc,PcXangXe,PcDienThoai,TangCa,Thuong,TnMienThue,TnChiuThue,BhxhNld,BhytNld,BhtnNld,TongBH,GiamTruBanThan,GiamTruNPT,TnTinhThue,ThueTNCN,TamUng,ThucLinh${cotThem})
          VALUES (@BangLuongID,@NhanVienID,@Cong,@LuongCoBan,@LuongNgayCong,@PcAnCa,@PcTrangPhuc,@PcXangXe,@PcDienThoai,@TangCa,@Thuong,@TnMienThue,@TnChiuThue,@BhxhNld,@BhytNld,@BhtnNld,@TongBH,@GiamTruBanThan,@GiamTruNPT,@TnTinhThue,@ThueTNCN,@TamUng,@ThucLinh${giaTriThem})`);
    }
    await tran.commit();
    } catch (eTran) {
      try { await tran.rollback(); } catch (_) { /* đã rollback sẵn khi kết nối rơi */ }
      throw eTran;
    }
    /* Không có cột v890: KieuLuong null ⇒ ai cũng tính kiểu THÁNG; MucDongBH null ⇒ không BH; KieuThuong
       null ⇒ không thưởng; không tách thử việc; châm chước đi muộn lấy mặc định 5 phút. Chức vụ / chuyên
       cần / xăng (cột v8.82) VẪN tính. */
    if (!coV890) canhBao.unshift('🔴 Máy chủ CHƯA chạy migration_v890.sql: mọi người đang tính theo kiểu lương THÁNG, không BH, không thưởng KPI/SP, không tách thử việc; các cột mới KHÔNG được lưu. Chạy migration rồi tính lại.');
    if (!coBLKhongPhep) canhBao.push('Máy chủ CHƯA chạy migration_v892.sql: cột "Không phép" chưa lưu được; lịch nghỉ lễ / phiếu nghỉ / thưởng chuyên cần bậc thang chưa dùng được.');
    if (!coBLPhepCL) canhBao.push('Máy chủ CHƯA chạy migration_v916.sql: phép năm đang tính KHÔNG LƯƠNG như cũ (chưa có quỹ phép / phép có lương).');
    /* v10.42: tính quỹ lỗi ⇒ mọi ngày P tháng này thành KHÔNG lương — phải nói, không im (tiền thật). */
    if (loiQuyPhep) canhBao.unshift(`🔴 Không tính được quỹ phép năm (${loiQuyPhep}) — tháng này MỌI ngày phép đang tính KHÔNG lương. Sửa lỗi rồi tính lại.`);
    /* v9.79 — xăng = đơn giá đ/NGÀY (hợp đồng) × ngày công thực tế. Hai dòng dưới là lưới chắn TIỀN THẬT:
       số tháng cũ chưa chia (540.000 × 27 = 14,58 triệu một người) đứng trước, vì sai kiểu đó tốn tiền ngay. */
    if (nghiXangSoThang.length) canhBao.unshift(`🔴 TRẢ THỪA: ${nghiXangSoThang.length} hợp đồng khai xăng ≥ 100.000 đ/NGÀY — gần như chắc đang là SỐ THÁNG kiểu cũ (≤ v9.68). Chạy database\\sua_phu_cap_xang_xe_theo_ngay_v972.sql (hoặc sửa tay về đơn giá ngày) rồi tính lại. ${nghiXangSoThang.join('; ')}`);
    if (thieuXangNgay.length) canhBao.push(`${thieuXangNgay.length} người có ngày công nhưng hợp đồng chưa khai phụ cấp xăng xe (đ/ngày) ⇒ xăng = 0: ${thieuXangNgay.join(', ')}.`);
    return { bangLuongID: blId, soNhanVien: coHopDong.length, thieuHopDong, canhBao, truThue: !!cfg.TruThueTNCN };
  }
}
/* === v9.53 TINH BANG LUONG THANG — KET THUC === */

async function loadBangLuong(pool, nam, thang) {
  const header = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
    .query(`SELECT * FROM BangLuong WHERE Nam=@n AND Thang=@t AND Loai=N'CongNhat'`)).recordset[0];
  if (!header) return null;
  const rows = (await pool.request().input('id', sql.Int, header.BangLuongID).query(`
    SELECT ct.*, nv.MaNhanVien, nv.HoTen, nv.SoTaiKhoanNH, nv.TenNganHang, nv.ChiNhanhNH
    FROM BangLuongChiTiet ct JOIN NhanVien nv ON nv.NhanVienID=ct.NhanVienID
    WHERE ct.BangLuongID=@id ORDER BY nv.HoTen`)).recordset;
  return { header, rows };
}

/* v9.74 (Nguyen 17/11: "văn phòng nghỉ chủ nhật, tháng 4–5 CN thì làm thế nào; chỉ khối sản xuất tính nghỉ 2 ngày/tháng"):
   ba con số cho chuyên cần theo SỐ NGÀY NGHỈ của MỘT người. Thuần, không CSDL — bộ kiểm gọi thẳng.
     tinhCN = true  (mặc định, khối sản xuất): soNgayThang = mọi ngày của tháng; lễ = mọi lễ trong tháng; có mặt = mọi dòng công > 0.
     tinhCN = false (văn phòng nghỉ CN): CN không phải ngày phải đi — bỏ CN khỏi soNgayThang, bỏ lễ rơi vào CN (khỏi trừ hai lần),
                    và CN đi làm KHÔNG tính là có mặt (không bù cho ngày thường nghỉ).
   ccRows: [{ ngay:'yyyy-mm-dd', soCong }]; ngayLeSet: Set 'yyyy-mm-dd'. Số ngày nghỉ = soNgayThang − soNgayLeThang − soNgayCoMat (luongCongNhat). */
function ngayChuyenCanThang(nam, thang, ngayLeSet, ccRows, tinhCN) {
  const tongNgay = new Date(nam, thang, 0).getDate();
  const ky = `${nam}-${String(thang).padStart(2, '0')}-`;
  const laCN = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return !!m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() === 0; };
  let soCN = 0;
  if (!tinhCN) for (let d = 1; d <= tongNgay; d++) if (laCN(ky + String(d).padStart(2, '0'))) soCN++;
  const le = [...(ngayLeSet || [])].filter(s => String(s).startsWith(ky) && (tinhCN || !laCN(s))).length;
  /* 🔴 v10.73 (Nguyen 7/12/2026: *"Thưởng chuyên cần dựa theo số công để tính thưởng, có thể bạn đang
     lấy số ngày chấm để tính thưởng"* — ANH ĐÚNG).
     `soNgayCoMat` ở đây ĐẾM SỐ DÒNG có công > 0, nên một ngày làm NỬA BUỔI (SoCong = 0,5) vẫn được
     tính tròn 1 ngày có mặt ⇒ số ngày nghỉ ra THIẾU ⇒ thưởng chuyên cần CAO HƠN thực tế, mà không
     màn nào báo. Ví dụ tháng 30 ngày: đi 28 ngày đủ + 2 ngày nửa buổi = 29 công, nhưng máy đếm 30
     "ngày có mặt" ⇒ nghỉ 0 ⇒ hưởng bậc cao nhất.
     Nay trả THÊM `soCongCoMat` = TỔNG SỐ CÔNG (nửa ngày = 0,5) — đó mới là thước đo chuyên cần.
     GIỮ `soNgayCoMat` (đếm dòng) vì nó vẫn đúng cho câu hỏi "có mặt mấy ngày" trên màn hình và các
     bộ kiểm cũ; chỉ đổi thứ mà bảng lương DÙNG ĐỂ TÍNH TIỀN. */
  const duocTinh = (ccRows || []).filter(r => Number(r.soCong) > 0 && (tinhCN || !laCN(r.ngay)));
  const coMat = duocTinh.length;
  const congCoMat = duocTinh.reduce((s, r) => s + (Number(r.soCong) || 0), 0);
  return { soNgayThang: tongNgay - soCN, soNgayLeThang: le, soNgayCoMat: coMat, soCongCoMat: congCoMat };
}
router.ngayChuyenCanThang = ngayChuyenCanThang;

/* v9.73: bảng tính TRƯỚC migration_v899 có Thuong > 0 nhưng ThuongKPI/SP/CC NULL ⇒ phiếu lương không tách dòng được.
   Bảng chưa chốt thì đánh dấu để tinhLaiNeuCan (v9.53) tính lại ngay lần xem này — người dùng không phải bấm Tính lương.
   Không bao giờ ném: thiếu cột (chưa chạy v899) hay lỗi truy vấn thì bỏ qua. */
async function danhDauNeuThieuPhanThuong(pool, nam, thang) {
  try {
    const co = (await pool.request().query("SELECT COL_LENGTH('BangLuongChiTiet','ThuongKPI') AS c")).recordset[0].c != null;
    if (!co) return;
    const r = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT COUNT(*) AS n FROM BangLuongChiTiet ct JOIN BangLuong bl ON bl.BangLuongID = ct.BangLuongID
      WHERE bl.Nam = @n AND bl.Thang = @t AND bl.Loai = N'CongNhat' AND ISNULL(bl.TrangThai, N'') <> N'Đã chốt'
        AND ISNULL(ct.Thuong, 0) <> 0 AND ct.ThuongKPI IS NULL`)).recordset[0].n;
    if (r > 0) await bangLuongTuDong.danhDau(pool, nam, thang, 'Tách từng phần thưởng trên phiếu lương (v9.73)');
  } catch (e) { console.error('danhDauNeuThieuPhanThuong:', e.message); }
}

router.get('/bangluong', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    /* v9.53: TÍNH LẠI TRƯỚC KHI ĐỌC nếu có biến động (hoặc tháng này/tháng trước chưa có bảng). Không bao
       giờ ném — lỗi tính thì `tuDong.loi` nói, bảng cũ vẫn trả về. Đã chốt ⇒ chỉ báo, không tính. */
    await danhDauNeuThieuPhanThuong(pool, nam, thang);   // v9.73
    const tuDong = await bangLuongTuDong.tinhLaiNeuCan(pool, nam, thang, req.session.user.userId);
    const data = await loadBangLuong(pool, nam, thang);
    if (data && data.rows.length) await ganNgayKhongPhep(pool, nam, thang, data.rows);   // v9.58
    res.json({ success: true, data: { nam, thang, header: data ? data.header : null, rows: data ? data.rows : [], tuDong } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
/* v9.58 (Nguyen 14/11: "không phép đang đưa cả ngày chủ nhật vào"): gắn vào từng dòng DANH SÁCH NGÀY bị đếm là
   không phép (r.ngayKhongPhep = ['2026-11-05', ...]) — tính tại chỗ từ chấm công + lễ chung + ngày vào, CÙNG hàm
   với lúc tính lương (dsNgayKhongPhep) nên liệt kê đúng những ngày tạo nên con số. Rê chuột vào số là thấy; Chủ nhật
   không bao giờ nằm trong đó (dsNgayLamViec bỏ getUTCDay()===0). Lỗi ở đây chỉ mất tooltip, không mất bảng. */
async function ganNgayKhongPhep(pool, nam, thang, rows) {
  try {
    const ids = rows.map(r => Number(r.NhanVienID) || 0).filter(Boolean);
    if (!ids.length) return;
    const nv = new Map();
    (await pool.request().query(`SELECT NhanVienID, CONVERT(varchar(10), NgayVao, 23) AS NgayVao FROM NhanVien WHERE NhanVienID IN (${ids.join(',')})`)).recordset
      .forEach(x => nv.set(Number(x.NhanVienID), x.NgayVao));
    const cc = new Map();
    (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
      .query('SELECT NhanVienID, CONVERT(varchar(10), Ngay, 23) AS ngay FROM ChamCongNgay WHERE YEAR(Ngay)=@n AND MONTH(Ngay)=@t')).recordset
      .forEach(x => { const k = Number(x.NhanVienID); if (!cc.has(k)) cc.set(k, []); cc.get(k).push(x.ngay); });
    const cfg = await getCauHinhChamCong(pool);
    const ngayLe = new Set((cfg.ngayLe || []).map(s => String(s).slice(0, 10)));
    const homNay = nghiPhep.homNayVN();
    rows.forEach(r => {
      const k = Number(r.NhanVienID);
      r.ngayKhongPhep = dsNgayKhongPhep({ nam, thang, homNay, ngayVao: nv.get(k) || null, ngayLe, dsNgayCoDong: cc.get(k) || [] });
    });
  } catch (e) { console.warn('[payroll ganNgayKhongPhep] ' + e.message); }
}

/* v9.45 — SỬA ĐIỀU CHỈNH (+/−) CỦA MỘT DÒNG, BẮT BUỘC CÓ LÝ DO.
   Bảng T10 có Ngọc bị trừ 200k "nghỉ nhiều không xin phép" — trừ thẳng vào Thành tiền, không cột,
   tháng sau không ai biết vì sao số không khớp công thức. Nay: cột riêng + lý do, và `POST /tinh`
   GIỮ nó qua lần tính lại (xem khối ghi chú ở đó).
   🔴 Tạm ứng vẫn KHÔNG sửa tay ở đây (v9.32) — nguồn là phiếu chi. */
router.put('/bangluong/chitiet/:id', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    if (b.tamUng !== undefined) {
      return res.status(400).json({ success: false,
        message: 'Tạm ứng nay lấy tự động từ phiếu chi (Công nợ → Phiếu chi → Chi cho: Nhân viên → loại Tạm ứng). '
          + 'Sửa số ở phiếu chi — bảng lương tự tính lại khi mở lại tab.' });
    }
    const coCot = (await pool.request().query("SELECT COL_LENGTH('BangLuongChiTiet','DieuChinh') AS c")).recordset[0].c != null;
    if (!coCot) return res.status(400).json({ success: false, message: 'Chưa chạy migration_v890.sql nên chưa có cột Điều chỉnh.' });
    const id = parseInt(req.params.id, 10);
    const dieuChinh = Math.round(Number(b.dieuChinh) || 0);
    const lyDo = String(b.lyDoDieuChinh || '').trim();
    if (dieuChinh !== 0 && !lyDo) return res.status(400).json({ success: false, message: 'Điều chỉnh khác 0 thì PHẢI ghi lý do.' });
    const ct = (await pool.request().input('id', sql.Int, id).query(`
      SELECT ct.*, bl.TrangThai FROM BangLuongChiTiet ct JOIN BangLuong bl ON bl.BangLuongID=ct.BangLuongID WHERE ct.ID=@id`)).recordset[0];
    if (!ct) return res.status(404).json({ success: false, message: 'Không tìm thấy dòng lương.' });
    if (String(ct.TrangThai || '').trim() === 'Đã chốt') return res.status(400).json({ success: false, message: 'Bảng lương đã chốt — bỏ chốt trước khi sửa.' });
    /* Tính lại thực lĩnh TỪ CÁC CỘT ĐÃ LƯU, cùng công thức với bộ tính — không gọi lại bộ tính vì
       thiếu dữ liệu chấm công ở đây; mọi khoản khác không đổi nên chỉ dịch đúng phần chênh. */
    const cfg = await getConfig(pool);
    const lamTron = Number(cfg.LamTronThucLinh) > 0 ? Number(cfg.LamTronThucLinh) : 1;
    const thueDaTru = ct.ThueDaTru ? Number(ct.ThueTNCN) || 0 : 0;
    const tho = (Number(ct.TnChiuThue) || 0) + (Number(ct.TnMienThue) || 0) - (Number(ct.TongBH) || 0) - thueDaTru - (Number(ct.TamUng) || 0) + dieuChinh;
    const thucLinh = Math.round(tho / lamTron) * lamTron;
    await pool.request().input('id', sql.Int, id).input('dc', sql.Decimal(14, 2), dieuChinh)
      .input('ly', sql.NVarChar(255), lyDo || null).input('tl', sql.Decimal(14, 2), thucLinh)
      .query('UPDATE BangLuongChiTiet SET DieuChinh=@dc, LyDoDieuChinh=@ly, ThucLinh=@tl WHERE ID=@id');
    res.json({ success: true, data: { thucLinh } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* ================================================================================================
   v9.45 — ĐÁNH GIÁ KPI THÁNG + THƯỞNG THEO SẢN PHẨM (Nguyen 11/11: "thêm chức năng đánh giá KPI
   từng người", "theo sản phẩm: tên, đơn giá, số lượng = thành tiền", "người có thể nhiều SP, mỗi SP
   một đơn giá").
   Quyền: chức năng 'kpi' (ChucNang mới trong migration_v890).
   ================================================================================================ */
router.get('/kpi', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'kpi'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    if (!nam || !thang) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng.' });
    if (!(await coCotHopDongV890(pool))) return res.status(400).json({ success: false, message: 'Chưa chạy migration_v890.sql.' });
    const cuoiThang = `${nam}-${String(thang).padStart(2, '0')}-${new Date(nam, thang, 0).getDate()}`;
    /* Chỉ người có hợp đồng khai KieuThuong — người không có thưởng thì không có gì để chấm. */
    const ds = (await pool.request().input('cuoi', sql.VarChar(10), cuoiThang).input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, hd.HopDongID, hd.KieuThuong, hd.QuyKPI,
             k.DiemKPI, k.TienGhiDe, k.NhanXet
      FROM NhanVien nv
      OUTER APPLY (SELECT TOP 1 * FROM HopDongLaoDong h WHERE h.NhanVienID=nv.NhanVienID AND h.TrangThai=N'Hiệu lực'
                   AND (h.TuNgay IS NULL OR h.TuNgay <= @cuoi) ORDER BY h.TuNgay DESC, h.HopDongID DESC) hd
      LEFT JOIN DanhGiaKPI k ON k.NhanVienID=nv.NhanVienID AND k.Nam=@n AND k.Thang=@t
      ${/* v9.55: kiểu 'ChuyenCan' (bậc thang theo công) không có gì để chấm ở tab này — tự tính từ chấm công. */''}
      ${/* v9.73: nhiều kiểu 'KPI,SanPham,ChuyenCan' ⇒ LIKE thay IN. */''}
      WHERE ISNULL(nv.TrangThaiLaoDong, N'') <> N'Đã nghỉ việc' AND (hd.KieuThuong LIKE N'%KPI%' OR hd.KieuThuong LIKE N'%SanPham%')
      ORDER BY nv.HoTen`)).recordset;
    const hdIds = ds.filter(r => coKieu(r.KieuThuong, 'SanPham')).map(r => r.HopDongID);
    const dmSP = new Map();
    if (hdIds.length) {
      (await pool.request().query(`SELECT HopDongID, TenSanPham, DonGia FROM HopDongSanPham WHERE HopDongID IN (${hdIds.join(',')}) ORDER BY ThuTu, ID`)).recordset
        .forEach(r => { if (!dmSP.has(r.HopDongID)) dmSP.set(r.HopDongID, []); dmSP.get(r.HopDongID).push(r); });
    }
    const spThang = new Map();
    (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang)
      .query('SELECT ID, NhanVienID, TenSanPham, DonGia, SoLuong, ThanhTien, GhiChu FROM ThuongSanPhamThang WHERE Nam=@n AND Thang=@t ORDER BY ID')).recordset
      .forEach(r => { if (!spThang.has(r.NhanVienID)) spThang.set(r.NhanVienID, []); spThang.get(r.NhanVienID).push(r); });
    /* v9.67: phần TỰ ĐỘNG từ lệnh SX (may mẫu / ảnh / video) — chỉ xem ở đây, sửa ở QLSX › Sản lượng theo lệnh. */
    const tuLenh = await sanLuongTheoLenh.thuongTheoThang(pool, nam, thang);
    ds.forEach(r => {
      r.danhMucSanPham = dmSP.get(r.HopDongID) || []; r.sanPhamThang = spThang.get(r.NhanVienID) || [];
      const o = tuLenh.get(r.NhanVienID);
      r.sanPhamTuLenh = o ? o.dong : []; r.tienTuLenh = o ? o.tien : 0;
    });
    res.json({ success: true, data: { nam, thang, rows: ds } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* 🔴 v10.70 (Nguyen 7/12/2026: "Đánh giá KPI: sản phẩm khi mở ra hiện list danh sách lệnh liên quan đến
   người được gắn vào"): từng DÒNG sản lượng của một người trong tháng — mã lệnh, sản phẩm, SL, ngày.
   Nạp LÚC MỞ hộp (không nhét vào GET /kpi): /kpi trả cả bảng lương ~47 người, kèm mọi dòng lệnh của mọi
   người là phình payload cho thứ chỉ xem một người một lúc.
   Gác Y HỆT GET /kpi (PAYROLL view + ChucNang kpi) — đây là cùng một màn hình, không nới quyền.
   Dữ liệu lấy từ CÙNG bảng mà thuongTheoThang() tính tiền, chỉ khác mức gom (xem dongChiTietThang). */
router.get('/kpi/sanluong', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'kpi'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10), nv = parseInt(req.query.nhanVienId, 10);
    if (!nam || !thang || !nv) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng/nhân viên.' });
    res.json({ success: true, data: await sanLuongTheoLenh.dongChiTietThang(pool, nv, nam, thang) });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

router.put('/kpi/diem', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'kpi'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    const nam = parseInt(b.nam, 10), thang = parseInt(b.thang, 10), nv = parseInt(b.nhanVienId, 10);
    if (!nam || !thang || !nv) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng/nhân viên.' });
    const diem = Math.max(0, Math.min(100, Number(b.diemKPI) || 0));
    const ghiDe = b.tienGhiDe === '' || b.tienGhiDe == null ? null : Math.round(Number(b.tienGhiDe) || 0);
    await pool.request().input('nv', sql.Int, nv).input('n', sql.Int, nam).input('t', sql.Int, thang)
      .input('d', sql.Decimal(5, 2), diem).input('g', sql.Decimal(14, 2), ghiDe)
      .input('nx', sql.NVarChar(500), nn(b.nhanXet)).input('u', sql.Int, req.session.user.userId)
      .query(`MERGE DanhGiaKPI AS t USING (SELECT @nv AS NhanVienID, @n AS Nam, @t AS Thang) AS s
              ON t.NhanVienID=s.NhanVienID AND t.Nam=s.Nam AND t.Thang=s.Thang
              WHEN MATCHED THEN UPDATE SET DiemKPI=@d, TienGhiDe=@g, NhanXet=@nx, NguoiDanhGiaID=@u, UpdatedAt=SYSDATETIME()
              WHEN NOT MATCHED THEN INSERT (NhanVienID,Nam,Thang,DiemKPI,TienGhiDe,NhanXet,NguoiDanhGiaID) VALUES (@nv,@n,@t,@d,@g,@nx,@u);`);
    await bangLuongTuDong.danhDau(pool, nam, thang, `Chấm KPI tháng ${thang}/${nam}`);   // v9.53
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* Thưởng theo sản phẩm: ghi lại TOÀN BỘ dòng của một người trong tháng (xóa hết rồi chèn) — bảng tháng
   của một người chỉ vài dòng, cách này không lệch trạng thái giữa màn hình và CSDL. */
router.put('/kpi/sanpham', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'kpi'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    const nam = parseInt(b.nam, 10), thang = parseInt(b.thang, 10), nv = parseInt(b.nhanVienId, 10);
    if (!nam || !thang || !nv) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng/nhân viên.' });
    const ds = Array.isArray(b.rows) ? b.rows : [];
    await pool.request().input('nv', sql.Int, nv).input('n', sql.Int, nam).input('t', sql.Int, thang)
      .query('DELETE FROM ThuongSanPhamThang WHERE NhanVienID=@nv AND Nam=@n AND Thang=@t');
    let tong = 0;
    for (const r of ds) {
      const ten = String(r.tenSanPham || '').trim();
      const sl = Number(r.soLuong) || 0, dg = Number(r.donGia) || 0;
      if (!ten || sl <= 0) continue;
      tong += sl * dg;
      await pool.request().input('nv', sql.Int, nv).input('n', sql.Int, nam).input('t', sql.Int, thang)
        .input('ten', sql.NVarChar(150), ten).input('dg', sql.Decimal(14, 2), dg).input('sl', sql.Decimal(12, 2), sl)
        .input('gc', sql.NVarChar(255), nn(r.ghiChu))
        .query('INSERT INTO ThuongSanPhamThang (NhanVienID,Nam,Thang,TenSanPham,DonGia,SoLuong,GhiChu) VALUES (@nv,@n,@t,@ten,@dg,@sl,@gc)');
    }
    await bangLuongTuDong.danhDau(pool, nam, thang, `Ghi thưởng sản phẩm ${thang}/${nam}`);   // v9.53
    res.json({ success: true, data: { tong: Math.round(tong) } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

/* v9.32 — XEM TỪNG PHIẾU tạo nên con số tạm ứng của một nhân viên trong tháng.
   🔴 Bắt buộc phải có: "tự tính" mà không soi được từng phiếu thì với kế toán nó là hộp đen, và khi
   nhân viên thắc mắc "sao trừ tôi ngần này" thì không ai trả lời được. */
router.get('/bangluong/tamung/:nhanVienId', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    if (!nam || !thang) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng.' });
    const rows = await chiTietTamUng(pool, parseInt(req.params.nhanVienId, 10), nam, thang);
    res.json({ success: true, data: { rows, tong: rows.reduce((s, r) => s + Number(r.SoTien || 0), 0) } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

// Chot bang luong.
router.put('/bangluong/:id/chot', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    /* v10.71: ghi thêm DẤU VẾT ai chốt lúc nào (migration_v927). v9.54 đã bắt "bỏ chốt" ghi lý do,
       nhưng "chốt" thì lâu nay không lưu gì — tháng sau hỏi "bảng này chốt hồi nào" là chịu.
       Chưa chạy migration ⇒ chỉ đổi TrangThai như cũ, KHÔNG ném. */
    const coDauVet = await chotLuong.coCot(pool);
    await pool.request().input('id', sql.Int, parseInt(req.params.id, 10)).input('u', sql.Int, req.session.user.userId)
      .query(`UPDATE BangLuong SET TrangThai=N'Đã chốt'${coDauVet ? ', ChotLuc=SYSDATETIME(), ChotBoiID=@u' : ''} WHERE BangLuongID=@id`);
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* === v9.54 BO CHOT — BAT DAU === */
/* v9.54 (Nguyen 14/11: "thêm nút Bỏ chốt"). Từ v9.32 máy chủ chặn tính lại bảng đã chốt và câu báo nói
   "bỏ chốt trước" — nhưng chưa từng có đường bỏ chốt (phải sửa CSDL). Nay có, với hai hàng rào:
   · LÝ DO bắt buộc, ghi vào BangLuong.GhiChu kèm giờ + người (cột có sẵn, không migration) — tháng sau
     ai hỏi "bảng này sao đổi" thì có dấu vết, không phải nhớ.
   · Chỉ bỏ được bảng ĐANG chốt (0 dòng ảnh hưởng ⇒ 404), và bỏ chốt KHÔNG tự tính lại ngay — mở lại tab
     mới tính (nếu có cờ biến động v9.53), kế toán nhìn thấy dòng "đã tự tính lại vì ..." rồi mới chốt lại. */
router.put('/bangluong/:id/bochot', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    const lyDo = String((req.body || {}).lyDo || '').trim();
    if (!id) return res.status(400).json({ success: false, message: 'Thiếu mã bảng lương.' });
    if (!lyDo) return res.status(400).json({ success: false, message: 'Bỏ chốt thì PHẢI ghi lý do (sẽ lưu vào ghi chú của bảng lương).' });
    const bl = (await pool.request().input('id', sql.Int, id).query('SELECT BangLuongID, Nam, Thang, TrangThai, GhiChu FROM BangLuong WHERE BangLuongID=@id')).recordset[0];
    if (!bl) return res.status(404).json({ success: false, message: 'Không tìm thấy bảng lương.' });
    if (String(bl.TrangThai || '').trim() !== 'Đã chốt') return res.status(400).json({ success: false, message: `Bảng lương tháng ${bl.Thang}/${bl.Nam} đang là Nháp — không có gì để bỏ chốt.` });
    const u = req.session.user || {};
    const dong = `[${bangLuongTuDong.bayGio()}] Bỏ chốt — ${u.hoTen || u.username || ('user #' + u.userId)}: ${lyDo}`;
    /* GhiChu NVARCHAR(500): dấu vết mới đứng trước, cắt đuôi cũ nếu dài — mất dấu vết CŨ nhất chứ không mất lý do vừa ghi. */
    const ghiChu = (dong + (bl.GhiChu ? '\n' + bl.GhiChu : '')).slice(0, 500);
    const r = await pool.request().input('id', sql.Int, id).input('gc', sql.NVarChar(500), ghiChu)
      .query(`UPDATE BangLuong SET TrangThai=N'Nháp', GhiChu=@gc WHERE BangLuongID=@id AND TrangThai=N'Đã chốt'`);
    if (!r.rowsAffected[0]) return res.status(409).json({ success: false, message: 'Bảng lương vừa đổi trạng thái bởi người khác — tải lại rồi thử lại.' });
    console.log('[payroll] ' + dong + ` (bảng T${bl.Thang}/${bl.Nam} #${id})`);
    res.json({ success: true, data: { ghiChu } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* === v9.54 BO CHOT — KET THUC === */

// Bang luong CUA TOI (nhan vien tu xem) - dua tren Users.NhanVienID (Phase 5 se gan lien ket day du).
router.get('/bangluong/cuatoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const u = (await pool.request().input('uid', sql.Int, req.session.user.userId).query('SELECT NhanVienID FROM Users WHERE UserID=@uid')).recordset[0];
    if (!u || !u.NhanVienID) return res.json({ success: true, data: { linked: false, rows: [] } });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    /* v9.53: nhân viên mở xem cũng được số MỚI NHẤT (cùng hàm tính, userId null = không ghi tên người lập).
       Chỉ trả "đã tự tính lại lúc ..." — KHÔNG trả lý do: lý do nhắc tên phiếu chi / hợp đồng của NGƯỜI KHÁC. */
    await danhDauNeuThieuPhanThuong(pool, nam, thang);   // v9.73
    const tdDay = await bangLuongTuDong.tinhLaiNeuCan(pool, nam, thang, null);
    const tuDong = { daTinhLai: !!tdDay.daTinhLai, luc: tdDay.luc || (tdDay.lanCuoi && tdDay.lanCuoi.luc) || null, daChot: !!tdDay.daChot };
    const rows = (await pool.request().input('nv', sql.Int, u.NhanVienID).input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
      SELECT ct.*, bl.Nam, bl.Thang, bl.TrangThai FROM BangLuongChiTiet ct
      JOIN BangLuong bl ON bl.BangLuongID=ct.BangLuongID
      WHERE ct.NhanVienID=@nv AND bl.Nam=@n AND bl.Thang=@t`)).recordset;
    res.json({ success: true, data: { linked: true, rows, tuDong } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ================================================================
   5. XUAT EXCEL bang luong + XUAT FILE CHUYEN KHOAN CK (BIDV)
   ================================================================ */
const ExcelJS = require('exceljs');

router.get('/bangluong/excel', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    const data = await loadBangLuong(pool, nam, thang);
    if (!data) return res.status(404).json({ success: false, message: 'Chưa có bảng lương tháng này.' });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`Luong T${thang}-${nam}`);
    /* v9.45: cột theo bảng thực tế (sheet 2 T10/2026) — kiểu lương, thử việc/chính thức, phép, OT,
       KPI, chức vụ, chuyên cần, điều chỉnh có lý do. Thuế vẫn hiện; cột "Thuế đã trừ" nói nó có vào
       thực lĩnh hay không. */
    /* v9.55: + cột "Không phép" sau "Muộn" (29 cột, A..AC). Vị trí dòng TỔNG / định dạng tính theo TÊN cột, không ghim số. */
    const head = ['STT', 'Mã NV', 'Họ và tên', 'Kiểu', 'Công TV', 'Công CT (gồm lễ)', 'Phép', 'Muộn', 'Không phép', 'Lương CB / Đơn giá ngày', 'Lương',
      'Giờ OT', 'Tiền OT', 'Điểm KPI', 'Thưởng KPI/SP/CC', 'Xăng xe', 'Chức vụ', 'Chuyên cần', 'Ăn ca', 'Trang phục', 'Điện thoại',
      'Mức đóng BH', 'BH 10,5%', 'Thuế TNCN', 'Thuế đã trừ', 'Tạm ứng', 'Điều chỉnh', 'Lý do', 'Thực lĩnh'];
    const cotCuoi = ws.getColumn(head.length).letter;
    ws.mergeCells('A1', cotCuoi + '1'); ws.getCell('A1').value = `BẢNG LƯƠNG CÔNG NHẬT — THÁNG ${thang}/${nam}`;
    ws.getCell('A1').font = { bold: true, size: 14 }; ws.getCell('A1').alignment = { horizontal: 'center' };
    ws.addRow([]); const hr = ws.addRow(head); hr.font = { bold: true }; hr.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF7' } }; c.border = { bottom: { style: 'thin' } }; });
    const N = (v) => Number(v) || 0;
    data.rows.forEach((r, i) => ws.addRow([i + 1, r.MaNhanVien, r.HoTen,
      /* v10.46: kiểu thứ ba "Khoán" — in đúng chữ, và ô Lương CB/Đơn giá để TRỐNG (khoán không có
         hai thứ đó; in 0 thì người đọc tưởng khai thiếu). */
      r.KieuLuong === 'Ngay' ? 'Ngày' : (r.KieuLuong === 'Khoan' ? 'Khoán' : 'Tháng'), N(r.CongThuViec), N(r.CongChinhThuc), N(r.SoPhep), N(r.SoNgayMuon), r.SoKhongPhep == null ? '' : N(r.SoKhongPhep),
      r.KieuLuong === 'Ngay' ? N(r.DonGiaNgay) : (r.KieuLuong === 'Khoan' ? '' : N(r.LuongCoBan)), N(r.LuongNgayCong),
      N(r.GioOT), N(r.TangCa), r.DiemKPI == null ? '' : N(r.DiemKPI), N(r.Thuong), N(r.PcXangXe), N(r.PcChucVu), N(r.ChuyenCan),
      N(r.PcAnCa), N(r.PcTrangPhuc), N(r.PcDienThoai),
      N(r.MucDongBH), N(r.TongBH), N(r.ThueTNCN), r.ThueDaTru ? 'Có' : 'Không', N(r.TamUng), N(r.DieuChinh), r.LyDoDieuChinh || '', N(r.ThucLinh)]));
    const tong = data.rows.reduce((s, r) => s + N(r.ThucLinh), 0);
    const tongTU = data.rows.reduce((s, r) => s + N(r.TamUng), 0);
    const viTri = (ten) => head.indexOf(ten);
    const trRow = new Array(head.length).fill(''); trRow[2] = 'TỔNG CỘNG'; trRow[viTri('Tạm ứng')] = tongTU; trRow[viTri('Thực lĩnh')] = tong;
    const tr = ws.addRow(trRow); tr.font = { bold: true };
    const cotChu = new Set([viTri('Thuế đã trừ'), viTri('Lý do')]);
    ws.columns.forEach((c, i) => { c.numFmt = (i >= 4 && !cotChu.has(i)) ? '#,##0.##' : undefined; c.width = i === 2 ? 24 : (i === viTri('Lý do') ? 28 : 12); });
    const buf = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="BangLuong_T${thang}_${nam}.xlsx"`);
    res.end(Buffer.from(buf));
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* v7.97 — XUAT EXCEL CHI TIET CHAM CONG CUA 1 NHAN VIEN TRONG THANG.
   Mo tu man Cham cong: bam HO TEN -> modal chi tiet -> nut "Xuat Excel".

   Quyen: 'view' + chuc nang 'chamcong' — GIONG route GET /chamcong/:nhanVienId da co san, vi day
   chi la ban xuat ra file cua DUNG bang ma nguoi dung dang xem. Khong doi thanh 'edit': nguoi chi
   duoc XEM cham cong van phai xuat duoc bang cua chinh minh/nhan vien minh quan ly.

   ⚠️ Route nay 3 doan (/chamcong/:id/excel) nen KHONG dam nhau voi /chamcong/:nhanVienId (2 doan)
   dat o tren — nhung van phai nam SAU cac route CHU (/chamcong/chitiet, /chamcong/raw,
   /chamcong/cauhinh, /chamcong/template). Xem loi /nhanvien/template chet tu v5.38.

   ⚠️ Ngay/GioVao/GioRa doc TU CSDL nen phai dinh dang bang getUTC* — driver mssql cau hinh
   useUTC=true, dung getHours()/getDate() la lech +7 (07:55 thanh 14:55, ngay 01 thanh ngay 31). */
router.get('/chamcong/:nhanVienId/excel', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'chamcong'), async (req, res) => {
  try {
    const pool = await getPool();
    const nvId = parseInt(req.params.nhanVienId, 10);
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    if (!nvId) return res.status(400).json({ success: false, message: 'Thiếu mã nhân viên.' });

    const nv = (await pool.request().input('id', sql.Int, nvId).query(`
      SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, bp.TenBoPhan
      FROM NhanVien nv LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
      WHERE nv.NhanVienID = @id`)).recordset[0];
    if (!nv) return res.status(404).json({ success: false, message: 'Không tìm thấy nhân viên.' });

    const rows = (await pool.request().input('id', sql.Int, nvId).input('n', sql.Int, nam).input('t', sql.Int, thang)
      .query(`SELECT * FROM ChamCongNgay WHERE NhanVienID=@id AND YEAR(Ngay)=@n AND MONTH(Ngay)=@t ORDER BY Ngay`)).recordset;

    const ngayDMY = (v) => {
      if (!v) return '';
      const d = new Date(v); if (isNaN(d)) return '';
      return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
    };
    const gioHM = (v) => {
      if (!v) return '';
      if (typeof v === 'string') return v.slice(0, 5);
      const d = new Date(v); if (isNaN(d)) return '';
      return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    };
    const s = (v) => Number(v) || 0;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`ChamCong T${thang}-${nam}`);
    const SO_COT = 12;
    const cotCuoi = String.fromCharCode(64 + SO_COT); // 12 -> 'L'

    ws.mergeCells(`A1:${cotCuoi}1`);
    ws.getCell('A1').value = `CHI TIẾT CHẤM CÔNG — THÁNG ${thang}/${nam}`;
    ws.getCell('A1').font = { bold: true, size: 14 };
    ws.getCell('A1').alignment = { horizontal: 'center' };
    ws.mergeCells(`A2:${cotCuoi}2`);
    ws.getCell('A2').value = `Nhân viên: ${nv.MaNhanVien ? nv.MaNhanVien + ' — ' : ''}${nv.HoTen}`
      + (nv.TenBoPhan ? `    ·    Bộ phận: ${nv.TenBoPhan}` : '');
    ws.getCell('A2').alignment = { horizontal: 'center' };
    ws.addRow([]);

    const head = ['STT', 'Ngày', 'Mã', 'Giờ vào', 'Giờ ra', 'Giờ làm', 'Số công',
      'Giờ TC thường', 'Giờ TC chủ nhật', 'Giờ TC lễ', 'Nguồn', 'Ghi chú'];
    const hr = ws.addRow(head);
    hr.font = { bold: true };
    hr.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    hr.eachCell(c => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF7' } };
      c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });

    rows.forEach((r, i) => ws.addRow([
      i + 1, ngayDMY(r.Ngay), r.MaCham || '', gioHM(r.GioVao), gioHM(r.GioRa),
      r.SoGioLam != null ? s(r.SoGioLam) : null, s(r.SoCong),
      s(r.GioTangCaThuong), s(r.GioTangCaChuNhat), s(r.GioTangCaLeTet),
      r.Nguon || '', r.GhiChu || ''
    ]));
    if (!rows.length) {
      const tr0 = ws.addRow(['', 'Chưa có ngày chấm công nào trong tháng này.']);
      ws.mergeCells(`B${tr0.number}:${cotCuoi}${tr0.number}`);
      tr0.getCell(2).alignment = { horizontal: 'center' };
      tr0.font = { italic: true };
    }

    // Dong TONG — cong dung `rows` dang xuat, khong goi lai truy van khac (khoi lech voi bang tren).
    const tong = rows.reduce((a, r) => ({
      gioLam: a.gioLam + s(r.SoGioLam), cong: a.cong + s(r.SoCong),
      tcT: a.tcT + s(r.GioTangCaThuong), tcCN: a.tcCN + s(r.GioTangCaChuNhat), tcLe: a.tcLe + s(r.GioTangCaLeTet)
    }), { gioLam: 0, cong: 0, tcT: 0, tcCN: 0, tcLe: 0 });
    const tr = ws.addRow(['', 'TỔNG CỘNG', '', '', '', tong.gioLam, tong.cong, tong.tcT, tong.tcCN, tong.tcLe, '', '']);
    tr.font = { bold: true };
    tr.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F3F4' } }; });

    // Ke bang toan bo vung du lieu + dinh dang so (chuan phieu: bang phai co ke, so phai co dinh dang).
    for (let r = 4; r <= tr.number; r++) {
      for (let c = 1; c <= SO_COT; c++) {
        ws.getCell(r, c).border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
      }
    }
    ws.columns.forEach((col, i) => {
      if (i >= 5 && i <= 9) col.numFmt = '#,##0.00';   // Gio lam ... Gio TC le
      col.width = i === 1 ? 12 : (i === 11 ? 26 : (i >= 7 && i <= 9 ? 14 : 11));
      if (i >= 2 && i <= 4) col.alignment = { horizontal: 'center' };
    });

    const buf = await wb.xlsx.writeBuffer();
    // Ten file = ten doi tuong + ky (chuan xuat file da chot). Bo dau vi Content-Disposition ASCII.
    const tenFile = `ChamCong_${khongDau(nv.HoTen || '').replace(/[^A-Za-z0-9]+/g, '')}_T${thang}_${nam}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${tenFile}"`);
    res.end(Buffer.from(buf));
  } catch (err) { console.error('[payroll GET /chamcong/:id/excel]', err); res.status(500).json({ success: false, message: err.message }); }
});

// File chuyen khoan CK theo mau BIDV (ck luong.xlsx Sheet 1, cot A-I).
router.get('/bangluong/ck', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongcongnhat'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    const data = await loadBangLuong(pool, nam, thang);
    if (!data) return res.status(404).json({ success: false, message: 'Chưa có bảng lương tháng này.' });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Sheet 1');
    ws.addRow(['Txn Reference\nSố tham chiếu', 'Amount (VND)\nSố tiền chuyển', 'Beneficiary Name\nTên người nhận', 'Account Number\nTài khoản nhận', 'Remarks\nNội dung', 'Ben Bank\nNgân hàng chuyển', 'Province\nĐịa bàn', 'Branch\nChi nhánh', 'Validation\nKiểm tra']).font = { bold: true };
    /* 🔴 v9.32 — AI BỊ LOẠI KHỎI FILE CK THÌ PHẢI NÓI RA.
       Dòng `ThucLinh <= 0` bị bỏ khỏi file ngân hàng. Trước đây hiếm (tạm ứng luôn = 0 lúc tính);
       nay tạm ứng tự chảy vào nên ứng quá lương là ÂM, và người đó biến mất khỏi file mà kế toán
       không hề biết — up lên ngân hàng xong mới phát hiện có người không nhận được gì. */
    const biLoai = [];
    data.rows.forEach((r, i) => {
      if (!(Number(r.ThucLinh) > 0)) {
        biLoai.push(`${r.MaNhanVien || ''} ${r.HoTen} (${Number(r.ThucLinh) < 0 ? 'ÂM ' : ''}${Number(r.ThucLinh).toLocaleString('vi-VN')}đ`
          + `${Number(r.TamUng) > 0 ? ', đã ứng ' + Number(r.TamUng).toLocaleString('vi-VN') + 'đ' : ''})`);
        return;
      }
      ws.addRow([
        'REF' + String(i + 1).padStart(4, '0'),
        Number(r.ThucLinh),
        khongDau(r.HoTen || '').toLowerCase(),
        r.SoTaiKhoanNH || '',
        'T' + thang,
        r.TenNganHang || '',
        '', '', ''
      ]);
    });
    /* Ghi ngay trong file, dưới bảng — kế toán mở file là thấy, không phải đi tìm ở đâu khác. */
    if (biLoai.length) {
      ws.addRow([]);
      const d = ws.addRow(['⚠️ KHÔNG CHUYỂN KHOẢN ' + biLoai.length + ' người (thực lĩnh <= 0, thường do tạm ứng nhiều hơn lương):']);
      d.font = { bold: true, color: { argb: 'FFC00000' } };
      biLoai.forEach(x => ws.addRow(['', x]));
      ws.addRow(['', 'Kiểm lại ở Công nợ → Phiếu chi (loại Tạm ứng) trước khi gửi ngân hàng.']);
    }
    ws.getColumn(1).width = 16; ws.getColumn(2).width = 16; ws.getColumn(2).numFmt = '#,##0';
    ws.getColumn(3).width = 26; ws.getColumn(4).width = 20; ws.getColumn(6).width = 28;
    const buf = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="CK_Luong_T${thang}_${nam}.xlsx"`);
    res.end(Buffer.from(buf));
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ================================================================
   6. LUONG KHOAN MAY (Phase 3) - tinh tu PhanCongMay x don gia cong doan may cua don hang.
   CHI DOC du lieu QLSX (khong doi schema). Thanh tien = SoLuong * DonGia * HeSo; don gia uu tien
   theo don hang (DonHangCongDoanMay), fallback don gia he thong (DonGiaCongDoanMay).
   ⚠️ v8.61: KY LUONG loc theo THANG GHI TIEN DO QC (xem khoi CROSS APPLY trong cau SQL), KHONG con
   theo thang ghi tien do May nhu truoc. Lenh chua qua QC KHONG vao bang luong.
   ================================================================ */
/* ================================================================================================
   v11.12 — NGÀY CÔNG CỦA THÁNG, THEO NHÂN VIÊN   (Nguyen 22/12/2026: *"lương khoán may: thêm cột
   số ngày công"*)

   🔴 "MẤY NGÀY" VÀ "MẤY CÔNG" LÀ HAI CON SỐ KHÁC NHAU — tiền thì luôn theo CÔNG (CLAUDE.md §5).
   v10.73 đã trả giá đúng chỗ này: thưởng chuyên cần đếm SỐ DÒNG chấm công (`.length`) thay vì cộng
   `SoCong`, nên nửa buổi tính tròn một ngày ⇒ thưởng cao hơn thực tế, chạy sai nhiều tháng.
   Vì vậy hàm này trả CẢ HAI và gọi đúng tên:
     · `NgayCong`  = SUM(SoCong)  — nửa buổi là 0,5. ĐÂY là con số đi cạnh tiền.
     · `SoNgayCham`= COUNT(dòng)  — chỉ để đối chiếu/hiện trong chú giải, không bao giờ nhân với tiền.

   Dùng CHUNG một câu cho màn Khoán may và file Excel của chính màn đó — không chép hai bản (§0.2).
   ⚠️ Kỳ của bảng khoán may suy từ NGÀY QC (`bieuThucNgayKy`), còn công thì theo THÁNG DƯƠNG LỊCH của
   `ChamCongNgay`. Hai mốc khác nhau là CỐ Ý: "tháng 12 đi làm mấy công" là câu hỏi của lịch, không
   phụ thuộc lệnh nào qua QC lúc nào. Nói rõ trên màn để không ai cộng trừ hai thứ khác mốc.
   ================================================================================================ */
async function ngayCongTheoThang(pool, nam, thang) {
  const r = (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
    SELECT cc.NhanVienID,
           ISNULL(SUM(cc.SoCong), 0) AS NgayCong,
           COUNT(cc.ID) AS SoNgayCham
    FROM ChamCongNgay cc
    WHERE YEAR(cc.Ngay) = @n AND MONTH(cc.Ngay) = @t
    GROUP BY cc.NhanVienID`)).recordset;
  const m = new Map();
  r.forEach(x => m.set(Number(x.NhanVienID), { NgayCong: Number(x.NgayCong) || 0, SoNgayCham: Number(x.SoNgayCham) || 0 }));
  return m;
}
/* Gắn ngày công vào bảng TỔNG HỢP đã dựng xong.
   🔴 CỐ Ý KHÔNG sửa `tongHopKhoanMay()`: hàm đó còn 5 nơi gọi khác, trong đó hai nơi chảy thẳng vào
   BẢNG LƯƠNG TỔNG HỢP và hai nơi vào Excel (xem §0.1-1 — liệt kê hết nơi gọi trước khi đổi). Thêm
   trường ở ngoài thì các đường kia không nhìn thấy gì, không thể lệch tiền. */
async function themNgayCong(pool, nam, thang, tongHop) {
  try {
    const m = await ngayCongTheoThang(pool, nam, thang);
    (tongHop || []).forEach(t => {
      const c = m.get(Number(t.NhanVienID));
      t.NgayCong = c ? c.NgayCong : 0;
      t.SoNgayCham = c ? c.SoNgayCham : 0;
    });
  } catch (e) {
    /* Hỏng phần chấm công thì bảng lương vẫn phải ra — cột ngày công để trống, không làm chết màn. */
    console.error('[themNgayCong] ' + e.message);
    (tongHop || []).forEach(t => { if (t.NgayCong === undefined) t.NgayCong = null; });
  }
  return tongHop;
}

async function loadLuongKhoanMay(pool, nam, thang, nhanVienId) {
  const reqDb = pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang);
  let extra = '';
  if (nhanVienId) { reqDb.input('nv', sql.Int, nhanVienId); extra = 'AND pc.NhanVienID = @nv'; }
  // v5.34c (Giai doan C): luong khoan may = SL x "Thanh tien/cai". Dual-path (uu tien don gia MOI):
  //   - Dong MOI: pc.DonGiaCongDoanMayID -> DonHangDonGiaCongDoanMay.ThanhTien (Giay gio x He so CD x He so CN).
  //   - Dong CU (khong co DonGiaCongDoanMayID): fallback model cu = DonGia x HeSo (per-order -> he thong).
  // Cot "DonGia" xuat ra = don gia MOT CAI thuc dung (de man hinh/Excel hien nguyen shape cu); HeSo=1 vi
  // he so da gop vao ThanhTien o model moi.
  return (await reqDb.query(`
    SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, d.MaDH, d.TenSanPham,
      ISNULL(dm.TenCongDoan, cm.TenCongDoan) AS TenCongDoan, td.NgayGhiNhan, pc.SoLuong,
      ISNULL(dm.ThanhTien, ISNULL(ISNULL(dhg.DonGia,g.DonGia),0) * ISNULL(ISNULL(dhg.HeSo,g.HeSo),1)) AS DonGia,
      CAST(1 AS DECIMAL(10,4)) AS HeSo,
      pc.SoLuong * ISNULL(dm.ThanhTien, ISNULL(ISNULL(dhg.DonGia,g.DonGia),0) * ISNULL(ISNULL(dhg.HeSo,g.HeSo),1)) AS ThanhTien
    FROM PhanCongMay pc
    JOIN TienDoSanXuat td ON td.TienDoID = pc.TienDoID
    JOIN DonHangSanXuat d ON d.DonHangID = td.DonHangID
    JOIN NhanVien nv ON nv.NhanVienID = pc.NhanVienID
    LEFT JOIN DonHangDonGiaCongDoanMay dm ON dm.ID = pc.DonGiaCongDoanMayID
    LEFT JOIN CongDoanMay cm ON cm.CongDoanMayID = pc.CongDoanMayID
    LEFT JOIN DonHangCongDoanMay dhg ON dhg.DonHangID = d.DonHangID AND dhg.CongDoanMayID = pc.CongDoanMayID
    LEFT JOIN DonGiaCongDoanMay g ON g.CongDoanMayID = pc.CongDoanMayID
    /* ============================================================================================
       v8.61 — KY LUONG TINH THEO THANG GHI TIEN DO QC, KHONG PHAI THANG GHI TIEN DO MAY.
       Nguyen chot 2026-10-01: "Lenh qua QC. QC ghi nhan o thang nao thi tinh tien thang do.
       Vi du hang giao thang 8 nhung QC ghi tien do T9 thi luong tinh vao thang 9."
       + "Dieu kien QC ap cho ca GC/in theu, ca luong khoan may."

       CROSS APPLY (khong phai LEFT): lenh CHUA qua QC se khong co dong nao -> tu dong bi loai khoi
       bang luong. Dung bang dieu kien "qua QC moi tinh vao luong", khong can viet them EXISTS.

       MIN(q.NgayGhiNhan) = LAN GHI QC DAU TIEN, CO Y khong dung MAX: lay MAX thi moi lan ai do ghi
       bo sung QC la CA CUC TIEN NHAY SANG THANG KHAC, ke ca thang da chot va da tra. MIN thi ghi
       QC lan dau xong la thang do chot cung.

       ⚠️ Khop CA MaCongDoan LAN TenCongDoan, da chuan hoa. Ly do: MaCongDoan la DU LIEU nguoi dung
       go duoc o man Danh muc, khong phai hang so — cong doan "Nhat chi" tung co ma that la 'nhatchi'
       chu khong phai 'NCH', lam v8.30/v8.33 KHONG BAO GIO chay (xem v8.50). Khong lap lai loi do.

       v9.02 — (a) khoi CROSS APPLY nay chuyen sang dung CHUNG APPLY_NGAY_QC (co HAVING COUNT(*) > 0,
       xem ghi chu o utils/luongGiaCongInThe.js: MIN() khong GROUP BY luon tra 1 dong, CROSS APPLY
       tran KHONG loai gi — o day van an toan nho WHERE YEAR(qc.NgayQC), nhung dung mot khoi cho ca
       bon bang). (b) Ky = THANG MUON HON giua ngay ghi May va ngay QC dau (bieuThucNgayKy) thay vi
       thang QC thuan: tu v8.74 QC ghi NHIEU DOT, dot May ghi SAU dot QC dau (lo 2 may thang 10, lo 1
       QC 28/9) ma lay thang QC la tien roi vao thang 9 da tra. Voi dong May ghi TRUOC QC (binh thuong)
       ket qua y het v8.61.
       ============================================================================================ */
    ${APPLY_NGAY_QC('td')}
    WHERE qc.NgayQC IS NOT NULL
      AND YEAR(${bieuThucNgayKy('td.NgayGhiNhan')}) = @n AND MONTH(${bieuThucNgayKy('td.NgayGhiNhan')}) = @t ${extra}
    ORDER BY nv.HoTen, d.MaDH`)).recordset;
}
function tongHopKhoanMay(rows) {
  const m = {};
  rows.forEach(r => { const k = r.NhanVienID; if (!m[k]) m[k] = { NhanVienID: k, MaNhanVien: r.MaNhanVien, HoTen: r.HoTen, SoLuong: 0, ThanhTien: 0 }; m[k].SoLuong += Number(r.SoLuong) || 0; m[k].ThanhTien += Number(r.ThanhTien) || 0; });
  return Object.values(m);
}

/* ================================================================================================
   v9.70 — LƯƠNG CỘNG TÁC VIÊN THIẾT KẾ (Nguyen 16/11: "thêm chức năng lương CTV, đơn giá, danh mục CTV").
   v9.71 (Nguyen 16/11): "Tính lương CTV căn cứ vào MÃ RẬP bộ phận kỹ thuật cập nhật; nếu đã tính rồi, lệnh SX sau sẽ không
   tính nữa — mỗi mã rập chỉ tính 1 lần."
   ĐƠN VỊ TÍNH = MÃ RẬP (không phải lệnh). Mã rập của lệnh lấy bằng MỘT công thức hai nguồn (utils/maRapCuaDon.maRapTheoDon:
   sơ đồ + tiến độ Kỹ thuật) — do Kỹ thuật gõ vào. Duyệt MỌI lệnh gắn CTV theo thứ tự NgayDat, DonHangID; mã rập gặp LẦN ĐẦU
   ⇒ tính cho CTV của lệnh đó, tháng = tháng NgayDat của lệnh đó, tiền = đơn giá HIỆN TẠI của CTV; gặp lại ở lệnh sau (cùng
   hoặc khác CTV) ⇒ 0 đ, hiện dòng "đã tính ở lệnh X" để đối chiếu. Lệnh gắn CTV mà Kỹ thuật CHƯA cập nhật mã rập ⇒ chưa
   tính (dòng "chưa có mã rập") — cập nhật mã rập xong, mở lại là có. Mỗi mã rập chỉ tính một lần TOÀN HỆ THỐNG, không
   phải một lần mỗi CTV. Đơn giá tra lúc đọc; không vào bảng lương công nhật, chi bằng phiếu chi.
   ================================================================================================ */
const { maRapTheoDon: maRapTheoDonCTV } = require('../utils/maRapCuaDon');
const { COT_ANH_LENH } = require('../utils/anhLenhSX');   // v9.72
const { coKieu } = require('../utils/kieuThuong');   // v9.73: nhiều kiểu thưởng
/* Thuần: rows = mọi lệnh gắn CTV (đã sắp theo NgayDat, DonHangID), maRapCua = { DonHangID: 'MR01, MR02' }.
   Trả { tinh: [{...lệnh, MaRap, DonGia, ThanhTien, NgayDat}], trung: [{...lệnh, MaRap, DaTinhO: MaDH}], chuaCoMaRap: [lệnh] } — CHƯA lọc tháng. */
function tinhLuongCTVTheoMaRap(rows, maRapCua) {
  const daTinh = new Map();   // khóa mã rập (upper, trim) -> MaDH đã tính
  const tinh = [], trung = [], chuaCoMaRap = [];
  rows.forEach(r => {
    const ds = String(maRapCua[r.DonHangID] || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!ds.length) { chuaCoMaRap.push(r); return; }
    ds.forEach(mr => {
      const k = mr.toUpperCase();
      if (daTinh.has(k)) { trung.push(Object.assign({}, r, { MaRap: mr, DaTinhO: daTinh.get(k), DonGia: 0, ThanhTien: 0 })); return; }
      daTinh.set(k, r.MaDH);
      const dg = Number(r.DonGiaThietKe) || 0;
      tinh.push(Object.assign({}, r, { MaRap: mr, DonGia: dg, ThanhTien: dg }));
    });
  });
  return { tinh, trung, chuaCoMaRap };
}
const thangCua = (ngay) => String(ngay || '').slice(0, 7);
/* ==================================================================================================
   🔴 v10.71 — THÁNG ĐÃ CHỐT THÌ ĐỌC ẢNH CHỤP, KHÔNG TÍNH LẠI
   (Nguyen 7/12/2026: *"chốt lương từng tháng với từng bảng lương để tháng sau có thay đổi cách tính
   thì không ảnh hưởng đến tháng đã thanh toán"*).

   SÁU bảng dưới đây (Khoán may · GC/In thêu · Là–đóng gói · Trải vải cắt · CTV · Tổng hợp) vốn TÍNH
   LẠI TỪ ĐẦU mỗi lần mở tab, bằng ĐƠN GIÁ HIỆN TẠI. Sửa một đơn giá hôm nay là tháng đã trả đổi số.
   Nay: chốt ⇒ chụp payload, mở lại ⇒ trả đúng ảnh đó. Chưa chốt / chưa chạy migration_v927 ⇒ `docAnh`
   trả null ⇒ chạy y hệt trước đây, không đổi một dòng hành vi nào.

   Một dòng gọi ở ĐẦU mỗi route GET — cố ý để lần sau thêm bảng lương mới thì chỉ việc chép một dòng.
   ================================================================================================== */
async function traAnhNeuChot(res, pool, nam, thang, loai) {
  const anh = await chotLuong.docAnh(pool, nam, thang, loai);
  if (!anh) return false;
  res.json({ success: true, data: Object.assign({ nam, thang }, anh.data, { chot: anh.chot }) });
  return true;
}

router.get('/luongctv', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongctv'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    if (await traAnhNeuChot(res, pool, nam, thang, chotLuong.LOAI.CTV)) return;   // v10.71
    const coCot = (await pool.request().query("SELECT COL_LENGTH('DonHangSanXuat','CongTacVienID') AS c")).recordset[0].c != null;
    if (!coCot) return res.status(400).json({ success: false, message: 'Chưa chạy migration_v896.sql (cộng tác viên).' });
    /* MỌI lệnh gắn CTV (không lọc tháng) — "mã rập đã tính ở tháng trước" phải nhìn thấy quá khứ. */
    /* v9.72 (Nguyen 17/11: "Lương CTV thêm hình ảnh giống Sản lượng theo lệnh") — cùng công thức ảnh (utils/anhLenhSX). */
    const tatCa = (await pool.request().query(`
      SELECT c.CongTacVienID, c.TenCTV, c.SDT, c.NganHang, c.DonGiaThietKe,
             d.DonHangID, d.MaDH, d.TenSanPham, d.MaSanPham, CONVERT(varchar(10), d.NgayDat, 23) AS NgayDat,
             ${COT_ANH_LENH('d')}
      FROM DonHangSanXuat d
      JOIN CongTacVien c ON c.CongTacVienID = d.CongTacVienID
      ORDER BY d.NgayDat, d.DonHangID`)).recordset;
    const kq = tinhLuongCTVTheoMaRap(tatCa, await maRapTheoDonCTV(pool));
    const kyNay = `${nam}-${String(thang).padStart(2, '0')}`;
    const rows = kq.tinh.filter(r => thangCua(r.NgayDat) === kyNay);
    const trung = kq.trung.filter(r => thangCua(r.NgayDat) === kyNay);
    const chuaCoMaRap = kq.chuaCoMaRap.filter(r => thangCua(r.NgayDat) === kyNay);
    const m = new Map();
    rows.forEach(r => {
      if (!m.has(r.CongTacVienID)) m.set(r.CongTacVienID, { CongTacVienID: r.CongTacVienID, TenCTV: r.TenCTV, SDT: r.SDT, NganHang: r.NganHang, DonGia: r.DonGia, SoMaRap: 0, SoLenh: 0, ThanhTien: 0, _lenh: new Set() });
      const o = m.get(r.CongTacVienID); o.SoMaRap += 1; o._lenh.add(r.DonHangID); o.ThanhTien += r.ThanhTien;
    });
    const tongHop = [...m.values()].map(o => { o.SoLenh = o._lenh.size; delete o._lenh; return o; });
    res.json({ success: true, data: { nam, thang, rows, trung, chuaCoMaRap, tongHop, tong: tongHop.reduce((s, x) => s + x.ThanhTien, 0) } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
router.tinhLuongCTVTheoMaRap = tinhLuongCTVTheoMaRap;   // cho bộ kiểm (export mặc định vẫn là router — xem cuối file)

router.get('/luongmay', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongmay'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    if (await traAnhNeuChot(res, pool, nam, thang, chotLuong.LOAI.KhoanMay)) return;   // v10.71
    const rows = await loadLuongKhoanMay(pool, nam, thang, null);
    /* v11.12: cột Ngày công — gắn SAU khi tongHopKhoanMay() dựng xong, không sửa hàm đó. */
    const tongHop = await themNgayCong(pool, nam, thang, tongHopKhoanMay(rows));
    res.json({ success: true, data: { nam, thang, rows, tongHop } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

router.get('/luongmay/excel', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongmay'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10), thang = parseInt(req.query.thang, 10);
    const rows = await loadLuongKhoanMay(pool, nam, thang, null);
    const wb = new ExcelJS.Workbook();
    /* ================================================================================================
       v11.12 — TỜ "Tổng hợp" ĐỨNG TRƯỚC, mang cột NGÀY CÔNG.
       Vì sao KHÔNG nhét ngày công vào từng dòng chi tiết: ngày công là con số của MỘT NGƯỜI TRONG
       THÁNG, lặp lại trên mỗi dòng đơn hàng là mời người đọc bôi cả cột rồi bấm Sum — ra một con số
       vô nghĩa gấp mấy lần sự thật. Để ở tờ tổng hợp thì mỗi người đúng một dòng, cộng kiểu gì cũng đúng.
       ================================================================================================ */
    const wsTH = wb.addWorksheet('Tong hop');
    wsTH.mergeCells('A1', 'E1'); wsTH.getCell('A1').value = `LƯƠNG KHOÁN MAY — TỔNG HỢP THÁNG ${thang}/${nam}`;
    wsTH.getCell('A1').font = { bold: true, size: 14 }; wsTH.getCell('A1').alignment = { horizontal: 'center' };
    wsTH.addRow([]);
    const hrTH = wsTH.addRow(['Mã NV', 'Họ tên', 'Ngày công', 'Tổng SL hoàn thành', 'Thành tiền']);
    hrTH.font = { bold: true };
    const tongHopX = await themNgayCong(pool, nam, thang, tongHopKhoanMay(rows));
    tongHopX.forEach(r => wsTH.addRow([r.MaNhanVien, r.HoTen,
      (r.NgayCong == null ? '' : Number(r.NgayCong)), Number(r.SoLuong), Number(r.ThanhTien)]));
    const trTH = wsTH.addRow(['', 'TỔNG', '', '', tongHopX.reduce((s, r) => s + Number(r.ThanhTien || 0), 0)]);
    trTH.font = { bold: true };
    wsTH.columns.forEach((c, i) => { c.width = i === 1 ? 22 : 16; if (i >= 2) c.numFmt = '#,##0.##'; });
    const ws = wb.addWorksheet(`Khoan may T${thang}-${nam}`);
    ws.mergeCells('A1', 'G1'); ws.getCell('A1').value = `LƯƠNG KHOÁN MAY — THÁNG ${thang}/${nam}`;
    ws.getCell('A1').font = { bold: true, size: 14 }; ws.getCell('A1').alignment = { horizontal: 'center' };
    ws.addRow([]); const hr = ws.addRow(['Mã NV', 'Họ tên', 'Mã ĐH', 'Công đoạn', 'Số lượng', 'Đơn giá', 'Thành tiền']); hr.font = { bold: true };
    rows.forEach(r => ws.addRow([r.MaNhanVien, r.HoTen, r.MaDH, r.TenCongDoan, Number(r.SoLuong), Number(r.DonGia), Number(r.ThanhTien)]));
    const tong = rows.reduce((s, r) => s + Number(r.ThanhTien), 0);
    const tr = ws.addRow(['', '', '', '', '', 'TỔNG', tong]); tr.font = { bold: true };
    ws.columns.forEach((c, i) => { c.width = i === 1 ? 22 : 14; if (i >= 4) c.numFmt = '#,##0'; });
    const buf = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="LuongKhoanMay_T${thang}_${nam}.xlsx"`);
    res.end(Buffer.from(buf));
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

// Self-service: luong khoan may CUA TOI (chi can dang nhap; loc theo Users.NhanVienID).
/* v9.60 — Nguyen 14/11/2026: "Lương khoán may chỉ những người thuộc bộ phận may mới hiện ra".
   Trả thêm boPhan (tên bộ phận của nhân viên) + boPhanMay (thuộc bộ phận "May" — so TÊN như luật
   bộ phận "Cắt" ở loadGioCongCat và module.qlsx.js; tên là dữ liệu Danh mục, đổi tên bộ phận là đổi
   luật). Màn "Bảng lương của tôi" chỉ vẽ mục Lương khoán may khi boPhanMay — HOẶC khi tháng đó có dòng
   khoán may thật (tiền có thì không được giấu, dù người đó không thuộc bộ phận May). */
/* 🔴 v10.49 — DÙNG CHUNG luật với Công đoạn may (`utils/boPhanMay.js`).
   Bản cũ ở đây so BẰNG NHAU TUYỆT ĐỐI ('may'), trong khi routes/qlsx.js khớp theo TỪ ⇒ thợ ở
   "Tổ may" tự ghi được công đoạn nhưng màn Lương khoán may lại ẩn mục đi. Một nghiệp vụ, một luật. */
const { laTenBoPhanMay: laBoPhanMay } = require('../utils/boPhanMay');
router.get('/luongmay/cuatoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const u = (await pool.request().input('uid', sql.Int, req.session.user.userId).query('SELECT NhanVienID FROM Users WHERE UserID=@uid')).recordset[0];
    if (!u || !u.NhanVienID) return res.json({ success: true, data: { linked: false, rows: [] } });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const rows = await loadLuongKhoanMay(pool, nam, thang, u.NhanVienID);
    const bp = (await pool.request().input('nv', sql.Int, u.NhanVienID)
      .query('SELECT bp.TenBoPhan FROM NhanVien nv LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID WHERE nv.NhanVienID=@nv')).recordset[0] || {};
    res.json({ success: true, data: { linked: true, rows, boPhan: bp.TenBoPhan || null, boPhanMay: laBoPhanMay(bp.TenBoPhan) } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

// ============ v5.36 (Payroll P4): LƯƠNG/CHI PHÍ GIA CÔNG NGOÀI + IN THÊU (tổng hợp từ QLSX) ============
// Gia công: SoLuongNhan × đơn giá hạng mục (DonHangHangMucGiaCong.DonGia, fallback HangMucGiaCong.DonGiaMacDinh).
// In thêu:  SoLuongNhan × TỔNG đơn giá in thêu của đơn (SUM DonHangDonGiaInThe.DonGia). Lọc theo tháng tạo
// dòng giao (CreatedAt) vì SL nhận không có cột ngày riêng. Tổng hợp theo từng Nhà (gia công / in thêu).
/* v7.53 — HAI CAU SQL NAY DA CHUYEN sang utils/luongGiaCongInThe.js.
   Ly do: SO CONG NO NHA GIA CONG (routes/congno.js) phai dung DUNG con so cua bang luong. Giu ban thu
   hai la Bang luong va So cong no ra HAI CON SO cho cung mot viec ma khong ai biet ben nao dung.
   Doc ghi chu dau file util TRUOC KHI SUA cong thuc (moc "SL NHAN", bay nhieu-ban-don-gia). */
const { loadGiaCong: __loadGiaCong, loadInThe: __loadInThe, tongHopTheoNha, APPLY_NGAY_QC, OUTER_APPLY_NGAY_QC, bieuThucNgayKy } = require('../utils/luongGiaCongInThe');
const loadGiaCong = (pool, nam, thang) => __loadGiaCong(pool, sql, { nam, thang });
const loadInThe = (pool, nam, thang) => __loadInThe(pool, sql, { nam, thang });
router.get('/giacong-inthe', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luonggcinthe'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    if (await traAnhNeuChot(res, pool, nam, thang, chotLuong.LOAI.GCInThe)) return;   // v10.71
    const gc = await loadGiaCong(pool, nam, thang);
    const it = await loadInThe(pool, nam, thang);
    res.json({ success: true, data: { nam, thang, giaCong: { rows: gc, tongHop: tongHopTheoNha(gc) }, inThe: { rows: it, tongHop: tongHopTheoNha(it) } } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

// v5.38 (Payroll P4b): LƯƠNG LÀ (LA) + ĐÓNG GÓI (DG) = SL giao (PhanCongLaDongGoi) × đơn giá là/đóng gói
// (DonHangDonGiaLaDongGoi theo Loai = MaCongDoan). Bảng RIÊNG nên KHÔNG lẫn lương khoán may.
/* v9.02 — GẮN ĐIỀU KIỆN QC (Nguyen 2026-10-24: "tất cả các lệnh SX khi công đoạn QC ghi nhận tiến độ
   mới tính lương"). Trước v9.02 bảng này lọc trần theo tháng ghi Đóng gói, không nhìn QC — là bảng
   lương theo lệnh DUY NHẤT (cùng Trải vải cắt) còn sót sau v8.61.
     · CROSS APPLY ngày QC đầu (APPLY_NGAY_QC, dùng chung với gia công/in thêu): lệnh CHƯA QC không
       có dòng → không vào bảng lương.
     · Kỳ = tháng MUỘN HƠN giữa ngày ghi Đóng gói và ngày QC đầu (bieuThucNgayKy). Đóng gói làm SAU
       QC nên thường = tháng ghi như cũ; chỉ khác khi ai đó ghi Đóng gói TRƯỚC QC (chọn tay công
       đoạn) — khi đó tiền chờ tới tháng QC, không mất.
   Trả thêm NgayQC + NgayKy để màn hình giải thích được vì sao một dòng nằm ở tháng này. */
async function loadLuongLaDongGoi(pool, nam, thang) {
  const ngayKy = bieuThucNgayKy('td.NgayGhiNhan');
  return (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
    SELECT c.MaCongDoan AS Loai, nv.NhanVienID, nv.MaNhanVien, nv.HoTen, d.MaDH, d.TenSanPham,
           ms.TenMau, td.NgayGhiNhan, qc.NgayQC, ${ngayKy} AS NgayKy, pc.SoLuong,
           ISNULL(dg.DonGia,0) AS DonGia,
           pc.SoLuong * ISNULL(dg.DonGia,0) AS ThanhTien
    FROM PhanCongLaDongGoi pc
    JOIN TienDoSanXuat td ON td.TienDoID = pc.TienDoID
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    JOIN DonHangSanXuat d ON d.DonHangID = td.DonHangID
    JOIN NhanVien nv ON nv.NhanVienID = pc.NhanVienID
    LEFT JOIN MauSac ms ON ms.MauSacID = pc.MauSacID
    -- v5.56: nhiều bản đơn giá là/đóng gói → TOP 1 (bản đầu tiên) thay vì JOIN (tránh nhân dòng lương).
    OUTER APPLY (SELECT TOP 1 x.DonGia FROM DonHangDonGiaLaDongGoi x
                 WHERE x.DonHangID = d.DonHangID AND x.Loai = c.MaCongDoan
                 ORDER BY ISNULL(x.TenPhieu, N''), x.ID) dg
    ${APPLY_NGAY_QC('td')}
    WHERE c.MaCongDoan IN ('LA','DG') AND qc.NgayQC IS NOT NULL
      AND YEAR(${ngayKy})=@n AND MONTH(${ngayKy})=@t
    ORDER BY nv.HoTen, c.MaCongDoan`)).recordset;
}
router.get('/luongladonggoi', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongladonggoi'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    if (await traAnhNeuChot(res, pool, nam, thang, chotLuong.LOAI.LaDongGoi)) return;   // v10.71
    const rows = await loadLuongLaDongGoi(pool, nam, thang);
    res.json({ success: true, data: { nam, thang, rows, tongHop: tongHopKhoanMay(rows) } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ==================================================================================================
   v5.91 — LƯƠNG TRẢI VẢI CẮT (quỹ lương cắt tháng chia cho nhân viên bộ phận Cắt theo giờ công)

   CÁCH TÍNH (theo đúng yêu cầu đã chốt):
     1. Mỗi SỔ CẮT (1 bản ghi tiến độ công đoạn Cắt) = 1 sơ đồ:
            tiền 1 sơ đồ = mét sơ đồ × TỔNG SỐ LỚP của sơ đồ đó × khổ vải × đơn giá (mặc định 1100)
        LƯU Ý QUAN TRỌNG: mét sơ đồ / khổ vải nằm trên bản ghi tiến độ NHƯNG chỉ được ghi ở công đoạn
        Kỹ thuật; ghi tiến độ Cắt KHÔNG ghi 2 cột này. Vì vậy phải LẤY BÙ từ sơ đồ đã chọn
        (TienDoSanXuat.SoDoID -> DonHangChiTietSoDo) — giống cách sổ cắt hiển thị từ v5.89.
        Nếu không lấy bù, mọi sơ đồ sẽ ra 0 đồng.
     2. Cộng các sơ đồ theo lệnh SX -> tiền của lệnh SX. Cộng tất cả -> QUỸ LƯƠNG CẮT tháng.
     3. Giờ công lấy từ chấm công (ChamCongNgay.SoGioLam) của nhân viên bộ phận Cắt trong tháng.
     4. Đơn giá 1 giờ = QUỸ / TỔNG GIỜ của toàn bộ nhân viên cắt.
     5. Lương từng người = giờ công × hệ số lương (CauHinhLuongCat, mặc định 1) × đơn giá 1 giờ.
        => Tổng lương trả ra CÓ THỂ khác quỹ khi có hệ số ≠ 1 (người dùng đã chọn cách này) nên
           luôn trả về `chenhLech` để bảng lương in ra nói rõ vượt/thiếu bao nhiêu.
   ================================================================================================== */
const LC_KEY = 'LUONG_CAT';
const LC_DEFAULT = { donGia: 1100 };
async function getCauHinhLuongCat(pool) {
  try {
    const r = (await pool.request().input('k', sql.NVarChar, LC_KEY)
      .query('SELECT GiaTri FROM CauHinh WHERE Khoa=@k')).recordset[0];
    const saved = r && r.GiaTri ? JSON.parse(r.GiaTri) : {};
    const cfg = Object.assign({}, LC_DEFAULT, saved);
    cfg.donGia = Number(cfg.donGia) || LC_DEFAULT.donGia;
    return cfg;
  } catch (e) { return Object.assign({}, LC_DEFAULT); }
}

// Danh sách SƠ ĐỒ đã cắt THUỘC KỲ + tiền từng sơ đồ.
/* v9.18 — BỎ ĐIỀU KIỆN QC CHO RIÊNG QUỸ CẮT (Nguyen 2026-11-04: "sửa lại lương bộ phận cắt —
   tính theo ngày cập nhật tiến độ trong tháng"; chốt qua hỏi đáp: "Bỏ hẳn chờ QC", phạm vi CHỈ
   bảng Lương trải vải cắt):
     · Kỳ của một sổ cắt = THÁNG GHI SỔ CẮT (td.NgayGhiNhan) — cắt tháng nào ăn quỹ tháng đó.
     · Lệnh CHƯA QC vẫn vào quỹ. Cột NgayQC giữ lại CHỈ ĐỂ HIỂN THỊ (OUTER_APPLY_NGAY_QC — bản
       OUTER không gate; trống = lệnh chưa QC).
   ⚠️ BA BẢNG CÒN LẠI (khoán may, GC/in thêu, là/đóng gói) GIỮ NGUYÊN luật v9.02 chờ QC — đây là
   ngoại lệ có chủ đích cho mỗi bộ phận cắt, đừng "đồng bộ cho giống nhau" chiều nào.
   Lịch sử: trước v9.02 quỹ cắt vốn tính theo tháng ghi (y như bây giờ); v9.02 chuyển sang chờ QC
   kỳ-tháng-muộn-hơn (quỹ T8 85,6tr→22,4tr, T9 48,9tr→73,2tr); v9.18 quay về theo tháng ghi —
   quỹ các tháng đổi lại, đối chiếu bằng database/kiem_tra_v918_quy_cat_theo_thang.sql TRƯỚC khi
   tin bảng lương; tháng đã trả theo số v9.02 thì xử lý nghiệp vụ, không truy thu tự động.
   GIỜ CÔNG chia quỹ vẫn theo tháng chấm công (loadGioCongCat) — không đổi. */
async function loadSoDoCat(pool, nam, thang, donGia) {
  return (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).input('g', sql.Decimal(18, 4), donGia).query(`
    SELECT td.TienDoID, td.NgayGhiNhan, td.SttSoCat, td.SoDoID, qc.NgayQC, td.NgayGhiNhan AS NgayKy,
           d.DonHangID, d.MaDH, d.TenSanPham, d.MaSanPham,
           ISNULL(td.MetSoDoDai, sd.MetSoDoDai) AS MetSoDoDai,
           ISNULL(td.KhoVaiSoDo, sd.KhoVaiSoDo) AS KhoVaiSoDo,
           ISNULL(NULLIF(LTRIM(RTRIM(ISNULL(td.MaRap, N''))), N''), sd.MaRap) AS MaRap,
           ISNULL((SELECT SUM(cay.SoLuongLop) FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID), 0) AS TongLop,
           ISNULL(td.MetSoDoDai, sd.MetSoDoDai) * ISNULL(td.KhoVaiSoDo, sd.KhoVaiSoDo)
             * ISNULL((SELECT SUM(cay.SoLuongLop) FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID), 0)
             * @g AS ThanhTien,
           nvc.HoTen AS NhanVienCat,
           ISNULL(STUFF((SELECT ', ' + nv2.HoTen FROM TienDoTraiVai tv
                         JOIN NhanVien nv2 ON nv2.NhanVienID = tv.NhanVienID
                         WHERE tv.TienDoID = td.TienDoID FOR XML PATH('')), 1, 2, ''), nvt.HoTen) AS NhanVienTraiVai,
           /* v9.20: ID người cắt + danh sách ID người trải vải — để phiếu lương của MỘT nhân viên
              lọc ra đúng bàn cắt người đó tham gia. 🔴 Lọc theo ID, KHÔNG theo tên: hai người trùng
              họ tên là phiếu lương hiện nhầm bàn của nhau mà không ai biết.
              Lùi về td.NhanVienTraiVaiID y như cột tên ở trên (bàn ghi trước khi có bảng
              TienDoTraiVai nhiều người). */
           td.NhanVienCatID,
           ISNULL(STUFF((SELECT ',' + CAST(tv.NhanVienID AS NVARCHAR(20)) FROM TienDoTraiVai tv
                         WHERE tv.TienDoID = td.TienDoID FOR XML PATH('')), 1, 1, ''),
                  CAST(td.NhanVienTraiVaiID AS NVARCHAR(20))) AS NhanVienTraiVaiIDs
    FROM TienDoSanXuat td
    JOIN CongDoanSanXuat c ON c.StageID = td.StageID
    JOIN DonHangSanXuat d ON d.DonHangID = td.DonHangID
    LEFT JOIN DonHangChiTietSoDo sd ON sd.ID = td.SoDoID
    LEFT JOIN NhanVien nvc ON nvc.NhanVienID = td.NhanVienCatID
    LEFT JOIN NhanVien nvt ON nvt.NhanVienID = td.NhanVienTraiVaiID
    ${OUTER_APPLY_NGAY_QC('td')}
    WHERE c.MaCongDoan = 'CAT'
      AND YEAR(td.NgayGhiNhan)=@n AND MONTH(td.NgayGhiNhan)=@t
      AND EXISTS (SELECT 1 FROM TienDoCatChiTietCay cay WHERE cay.TienDoID = td.TienDoID)
    ORDER BY d.MaDH, td.TienDoID`)).recordset;
}

// Giờ công + hệ số của nhân viên BỘ PHẬN CẮT trong tháng.
async function loadGioCongCat(pool, nam, thang) {
  return (await pool.request().input('n', sql.Int, nam).input('t', sql.Int, thang).query(`
    SELECT nv.NhanVienID, nv.MaNhanVien, nv.HoTen, bp.TenBoPhan,
           ISNULL(SUM(cc.SoGioLam), 0) AS TongGioLam,
           ISNULL(SUM(cc.SoCong), 0) AS TongCong,
           COUNT(cc.ID) AS SoNgay,
           ISNULL((SELECT TOP 1 h.HeSoLuong FROM CauHinhLuongCat h WHERE h.NhanVienID = nv.NhanVienID), 1) AS HeSoLuong
    FROM NhanVien nv
    LEFT JOIN BoPhan bp ON bp.BoPhanID = nv.BoPhanID
    LEFT JOIN ChamCongNgay cc ON cc.NhanVienID = nv.NhanVienID AND YEAR(cc.Ngay)=@n AND MONTH(cc.Ngay)=@t
    WHERE bp.TenBoPhan = N'Cắt'
    GROUP BY nv.NhanVienID, nv.MaNhanVien, nv.HoTen, bp.TenBoPhan
    ORDER BY nv.HoTen`)).recordset;
}

/* v9.19 — NGAY CAT cua mot LENH tren bang "Ban cat theo lenh san xuat" (Nguyen 2026-11-04:
   "doi ten cot ngay QC thanh ngay cat, cap nhat theo ngay ghi tien do").
   Mot lenh co NHIEU so do, moi so do ghi mot ngay khac nhau => gop thanh KHOANG dau–cuoi; cung mot
   ngay thi hien MOT ngay. KHONG lay dai dien mot ngay (vd ngay dau) roi im lang: nguoi xem se tuong
   ca lenh cat trong dung ngay do. Ham THUAN de bo tu kiem chay duoc ca dong du lieu that. */
const ddmmyyyy = (d) => {
  if (!d) return '';
  const x = new Date(d);
  if (isNaN(x.getTime())) return '';
  return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`;
};
function chuoiNgayCat(o) {
  const a = ddmmyyyy(o && o.NgayCatDau), b = ddmmyyyy(o && o.NgayCatCuoi);
  if (!a && !b) return '';
  if (!a || !b || a === b) return a || b;
  return a + ' – ' + b;
}

function tongHopLuongCat(soDo, nhanVien) {
  // Gộp theo lệnh SX (mỗi lệnh có bao nhiêu sơ đồ + tổng tiền).
  const theoDon = [];
  const map = {};
  soDo.forEach(s => {
    const k = s.DonHangID;
    if (!map[k]) {
      /* v9.02: NgayQC cua lenh (moi so do cua cung lenh co cung NgayQC) — tu v9.18 chi con la thong
         tin tham khao (quy khong cho QC nua).
         v9.19: + NgayCatDau/NgayCatCuoi (MIN/MAX ngay ghi so cat) cho cot "Ngay cat"; + MaRap gop
         tu cac so do cua lenh — route con doi chieu them voi maRapTheoDon() (nguon Ky thuat day du). */
      map[k] = { DonHangID: k, MaDH: s.MaDH, MaSanPham: s.MaSanPham, TenSanPham: s.TenSanPham, NgayQC: s.NgayQC || null,
                 NgayCatDau: null, NgayCatCuoi: null, MaRap: '', SoSoDo: 0, TongLop: 0, ThanhTien: 0 };
      theoDon.push(map[k]);
    }
    map[k].SoSoDo += 1;
    map[k].TongLop += Number(s.TongLop) || 0;
    map[k].ThanhTien += Number(s.ThanhTien) || 0;
    const ng = s.NgayGhiNhan ? new Date(s.NgayGhiNhan) : null;
    if (ng && !isNaN(ng.getTime())) {
      if (!map[k].NgayCatDau || ng < new Date(map[k].NgayCatDau)) map[k].NgayCatDau = s.NgayGhiNhan;
      if (!map[k].NgayCatCuoi || ng > new Date(map[k].NgayCatCuoi)) map[k].NgayCatCuoi = s.NgayGhiNhan;
    }
    const mr = String(s.MaRap || '').trim();
    if (mr && !map[k].MaRap.split(', ').filter(Boolean).includes(mr)) {
      map[k].MaRap = map[k].MaRap ? map[k].MaRap + ', ' + mr : mr;
    }
  });
  const quy = soDo.reduce((t, s) => t + (Number(s.ThanhTien) || 0), 0);
  const tongGio = nhanVien.reduce((t, n) => t + (Number(n.TongGioLam) || 0), 0);
  // Theo phương án đã chốt: đơn giá giờ chia cho TỔNG GIỜ (chưa nhân hệ số).
  const donGiaGio = tongGio > 0 ? quy / tongGio : 0;
  const rowsNV = nhanVien.map(n => {
    const gio = Number(n.TongGioLam) || 0;
    const heSo = Number(n.HeSoLuong) || 1;
    return Object.assign({}, n, { TongGioLam: gio, HeSoLuong: heSo, ThanhTien: gio * heSo * donGiaGio });
  });
  const tongLuong = rowsNV.reduce((t, n) => t + n.ThanhTien, 0);
  return { theoDon, quy, tongGio, donGiaGio, nhanVien: rowsNV, tongLuong, chenhLech: tongLuong - quy };
}

/* v9.19 — MÃ RẬP của lệnh trên bảng "Bàn cắt theo lệnh sản xuất" (Nguyen: "sửa mã hàng thành mã
   rập, điền mã rập từ công đoạn kỹ thuật sang").
   🔴 Mã rập nằm ở HAI nơi, cả hai đều do Kỹ thuật gõ: DonHangChiTietSoDo.MaRap (bảng Sơ đồ) và
   TienDoSanXuat.MaRap (ghi tiến độ Kỹ thuật) — đọc MỘT nguồn là trống oan, đã vấp hai lần (v6.06,
   v7.67). Dùng CHUNG utils/maRapCuaDon.js, KHÔNG chép tay câu SQL lần thứ ba.
   Lùi về mã rập gộp từ các sơ đồ trong kỳ (tongHopLuongCat đã gom) khi util không trả gì. */
const { maRapTheoDon } = require('../utils/maRapCuaDon');
/* ⚠️ THỨ TỰ ƯU TIÊN (rà chéo v9.19 chỉ ra): mã rập của CÁC SƠ ĐỒ ĐÃ CẮT TRONG KỲ đi TRƯỚC
   (tongHopLuongCat đã gom), chỉ khi trống mới lùi về mã rập của CẢ LỆNH (util, mọi sơ đồ + mọi lần
   ghi tiến độ KT). Lấy ngược lại thì lệnh cắt dở nhiều tháng hiện "Số sơ đồ: 2" mà cột Mã rập ra
   đủ 5 mã của cả lệnh — người đối chiếu tưởng thiếu sơ đồ. */
async function ganMaRapChoLenh(pool, theoDon) {
  const mr = await maRapTheoDon(pool);   // tự nuốt lỗi, trả {} — không chặn bảng lương
  (theoDon || []).forEach(o => { o.MaRap = o.MaRap || mr[o.DonHangID] || ''; });
  return theoDon;
}

router.get('/luongtraivaicat', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtraivaicat'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    if (await traAnhNeuChot(res, pool, nam, thang, chotLuong.LOAI.TraiVaiCat)) return;   // v10.71
    const cfg = await getCauHinhLuongCat(pool);
    const soDo = await loadSoDoCat(pool, nam, thang, cfg.donGia);
    const nvRaw = await loadGioCongCat(pool, nam, thang);
    const th = tongHopLuongCat(soDo, nvRaw);
    await ganMaRapChoLenh(pool, th.theoDon);   // v9.19
    res.json({ success: true, data: Object.assign({ nam, thang, donGia: cfg.donGia, soDo }, th) });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* v9.19 — XUẤT EXCEL lương trải vải cắt (Nguyen: "thêm chức năng xuất excel").
   BA sheet đúng ba bảng đang xem trên màn, cùng một bộ số (gọi lại chính các loader của route GET
   ở trên — không viết câu SQL thứ hai, kẻo file Excel và màn hình ra hai con số). */
router.get('/luongtraivaicat/excel', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtraivaicat'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const cfg = await getCauHinhLuongCat(pool);
    const soDo = await loadSoDoCat(pool, nam, thang, cfg.donGia);
    const nvRaw = await loadGioCongCat(pool, nam, thang);
    const th = tongHopLuongCat(soDo, nvRaw);
    await ganMaRapChoLenh(pool, th.theoDon);
    const maRapTheoLenh = {};
    (th.theoDon || []).forEach(o => { maRapTheoLenh[o.DonHangID] = o.MaRap || ''; });

    const wb = new ExcelJS.Workbook();
    const dauTrang = (ws, tieuDe, soCot) => {
      ws.mergeCells(1, 1, 1, soCot);
      ws.getCell('A1').value = tieuDe;
      ws.getCell('A1').font = { bold: true, size: 14 };
      ws.getCell('A1').alignment = { horizontal: 'center' };
      ws.addRow([]);
    };

    // Sheet 1 — bảng lương nhân viên bộ phận Cắt
    const ws1 = wb.addWorksheet(`Luong NV cat T${thang}-${nam}`);
    dauTrang(ws1, `BẢNG LƯƠNG NHÂN VIÊN BỘ PHẬN CẮT — THÁNG ${thang}/${nam}`, 6);
    ws1.addRow(['Mã NV', 'Họ tên', 'Giờ công', 'Hệ số', 'Lương 1 giờ', 'Lương khoán tháng']).font = { bold: true };
    (th.nhanVien || []).forEach(n => ws1.addRow([n.MaNhanVien || '', n.HoTen || '', Number(n.TongGioLam) || 0,
      Number(n.HeSoLuong) || 0, Number(th.donGiaGio) || 0, Number(n.ThanhTien) || 0]));
    ws1.addRow(['', 'TỔNG', Number(th.tongGio) || 0, '', '', Number(th.tongLuong) || 0]).font = { bold: true };
    ws1.columns.forEach((c, i) => { c.width = i === 1 ? 26 : 15; if (i >= 2) c.numFmt = '#,##0.##'; });

    // Sheet 2 — bàn cắt theo lệnh sản xuất (đúng cột của màn: Mã rập + Ngày cắt — v9.19)
    const ws2 = wb.addWorksheet(`Ban cat theo lenh`);
    dauTrang(ws2, `BÀN CẮT THEO LỆNH SẢN XUẤT — THÁNG ${thang}/${nam}`, 7);
    ws2.addRow(['Mã ĐH', 'Mã rập', 'Tên sản phẩm', 'Ngày cắt', 'Số sơ đồ', 'Tổng lớp', 'Thành tiền']).font = { bold: true };
    (th.theoDon || []).forEach(o => ws2.addRow([o.MaDH || '', o.MaRap || '', o.TenSanPham || '', chuoiNgayCat(o),
      Number(o.SoSoDo) || 0, Number(o.TongLop) || 0, Number(o.ThanhTien) || 0]));
    ws2.addRow(['', '', 'TỔNG BÀN CẮT', '', (soDo || []).length, '', Number(th.quy) || 0]).font = { bold: true };
    ws2.columns.forEach((c, i) => { c.width = i === 2 ? 30 : (i === 3 ? 22 : 16); if (i >= 4) c.numFmt = '#,##0.##'; });

    // Sheet 3 — chi tiết từng sơ đồ
    const ws3 = wb.addWorksheet(`Chi tiet so do`);
    dauTrang(ws3, `CHI TIẾT SƠ ĐỒ ĐÃ CẮT — THÁNG ${thang}/${nam}`, 10);
    ws3.addRow(['Mã ĐH', 'Mã rập', 'Ngày cắt', 'STT sổ cắt', 'Mét sơ đồ', 'Khổ vải', 'Tổng lớp', 'Người trải vải', 'Người cắt', 'Thành tiền']).font = { bold: true };
    (soDo || []).forEach(s => ws3.addRow([s.MaDH || '', String(s.MaRap || '').trim() || maRapTheoLenh[s.DonHangID] || '',
      ddmmyyyy(s.NgayGhiNhan), s.SttSoCat != null ? String(s.SttSoCat) : '',
      Number(s.MetSoDoDai) || 0, Number(s.KhoVaiSoDo) || 0, Number(s.TongLop) || 0,
      s.NhanVienTraiVai || '', s.NhanVienCat || '', Number(s.ThanhTien) || 0]));
    ws3.addRow(['', '', '', '', '', '', '', '', 'TỔNG', Number(th.quy) || 0]).font = { bold: true };
    ws3.columns.forEach((c, i) => { c.width = (i === 7 || i === 8) ? 24 : 16; if (i >= 4 && i <= 6) c.numFmt = '#,##0.##'; });
    ws3.getColumn(10).numFmt = '#,##0';

    const buf = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="LuongTraiVaiCat_T${thang}_${nam}.xlsx"`);
    res.end(Buffer.from(buf));
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ==================================================================================================
   v9.60 — Nguyen 14/11/2026: "Bảng lương của tôi, nhân viên bộ phận cắt thể hiện bảng lương cắt trải
   vải. Chỉ thể hiện bảng lương của nhân viên được gắn vào."
   Route TỰ PHỤC VỤ, cùng kiểu /bangluong/cuatoi và /luongmay/cuatoi: chỉ requireAuth, lọc theo
   Users.NhanVienID của chính phiên — KHÔNG gác PAYROLL/luongtraivaicat (nhân viên không có tab đó).
   Dùng đúng bộ loader + tongHopLuongCat của tab kế toán (một nghiệp vụ, một luồng) rồi CẮT về một người:
     · nhanVien = MỘT dòng của chính người đó — không gửi bảng lương cả bộ phận xuống trình duyệt,
       cũng không gửi tongLuong / chenhLech của bộ phận;
     · soDo / theoDon = chỉ bàn cắt người đó trải vải hoặc cắt (luật v9.20, lọc theo ID — đây là BẢN
       BACKEND của laBanCuaNV trong module.payroll.js; đổi luật thì đổi CẢ HAI, bộ kiểm so hai bản);
     · quỹ / tổng giờ / lương 1 giờ của cả bộ phận GIỮ — phiếu phải nói lương được chia thế nào.
   Không thuộc bộ phận Cắt (không có trong loadGioCongCat) ⇒ boPhanCat:false và KHÔNG tải sổ cắt.
   ================================================================================================== */
/* === v9.60 LUONG CAT CUA TOI — BAT DAU === */
function laBanCuaNV(s, nvId) {
  const id = String(nvId || '');
  if (!id) return false;   // khác bản màn hình (trống = không lọc): ở route tự phục vụ, trống = KHÔNG trả gì
  if (String(s.NhanVienCatID || '') === id) return true;
  return String(s.NhanVienTraiVaiIDs || '').split(',').map(x => x.trim()).includes(id);
}
router.get('/luongtraivaicat/cuatoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const u = (await pool.request().input('uid', sql.Int, req.session.user.userId).query('SELECT NhanVienID FROM Users WHERE UserID=@uid')).recordset[0];
    if (!u || !u.NhanVienID) return res.json({ success: true, data: { linked: false } });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const toi = String(u.NhanVienID);
    const nvRaw = await loadGioCongCat(pool, nam, thang);
    if (!nvRaw.some(n => String(n.NhanVienID) === toi)) return res.json({ success: true, data: { linked: true, boPhanCat: false, nam, thang } });
    const cfg = await getCauHinhLuongCat(pool);
    const soDo = await loadSoDoCat(pool, nam, thang, cfg.donGia);
    const th = tongHopLuongCat(soDo, nvRaw);
    await ganMaRapChoLenh(pool, th.theoDon);   // mã rập trên dòng lệnh — như phiếu ở tab kế toán
    const nv = th.nhanVien.find(n => String(n.NhanVienID) === toi);
    const soDoToi = soDo.filter(s => laBanCuaNV(s, toi));
    const donToi = th.theoDon.filter(o => soDoToi.some(s => String(s.DonHangID) === String(o.DonHangID)));
    res.json({ success: true, data: {
      linked: true, boPhanCat: true, nam, thang, donGia: cfg.donGia,
      quy: th.quy, tongGio: th.tongGio, donGiaGio: th.donGiaGio,
      nhanVien: nv, soDo: soDoToi, theoDon: donToi
    } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
/* === v9.60 LUONG CAT CUA TOI — KET THUC === */

// Lưu đơn giá cắt + hệ số lương từng nhân viên (màn hình cấu hình ngay trong tab).
router.post('/luongtraivaicat/cauhinh', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongtraivaicat'), async (req, res) => {
  try {
    const pool = await getPool();
    const donGia = Number(req.body.donGia);
    if (donGia != null && !isNaN(donGia) && donGia > 0) {
      const json = JSON.stringify({ donGia });
      const up = await pool.request().input('k', sql.NVarChar, LC_KEY).input('v', sql.NVarChar(sql.MAX), json)
        .query('UPDATE CauHinh SET GiaTri=@v, UpdatedAt=SYSDATETIME() WHERE Khoa=@k');
      if (!up.rowsAffected[0]) {
        await pool.request().input('k', sql.NVarChar, LC_KEY).input('v', sql.NVarChar(sql.MAX), json)
          .query('INSERT INTO CauHinh (Khoa, GiaTri, UpdatedAt) VALUES (@k, @v, SYSDATETIME())');
      }
    }
    // Hệ số từng nhân viên: MERGE theo NhanVienID (không gửi = giữ nguyên).
    const heSo = Array.isArray(req.body.heSo) ? req.body.heSo : [];
    for (const h of heSo) {
      const nvId = Number(h.nhanVienId);
      if (!nvId) continue;
      const hs = Number(h.heSoLuong);
      await pool.request().input('nv', sql.Int, nvId).input('hs', sql.Decimal(10, 3), isNaN(hs) || hs <= 0 ? 1 : hs)
        .query(`MERGE CauHinhLuongCat AS t
                USING (SELECT @nv AS NhanVienID) AS s ON t.NhanVienID = s.NhanVienID
                WHEN MATCHED THEN UPDATE SET HeSoLuong=@hs, UpdatedAt=SYSDATETIME()
                WHEN NOT MATCHED THEN INSERT (NhanVienID, HeSoLuong, UpdatedAt) VALUES (@nv, @hs, SYSDATETIME());`);
    }
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu cấu hình lương cắt: ' + err.message }); }
});

/* ==================================================================================================
   🔴 v10.10 — BẢNG LƯƠNG TỔNG HỢP CẢ CÔNG TY + FILE CHUYỂN KHOẢN MẪU TECHCOMBANK (migration_v910)

   Nguyen 24/11/2026: *"Thêm bảng lương tổng hợp của cả công ty bỏ qua GC/in thêu, CTV thiết kế.
   Xuất ra file CK theo mẫu của Techcombank (tên người thụ hưởng không dấu)."*

   ----------------------------------------------------------------------------------------------
   GỒM ĐÚNG BỐN NGUỒN (Nguyen chốt 24/11 qua câu hỏi chọn phương án):
       1. Lương công nhật      — `BangLuongChiTiet.ThucLinh` của bảng lương tháng đó
       2. Lương khoán may      — loadLuongKhoanMay + tongHopKhoanMay
       3. Lương là / đóng gói  — loadLuongLaDongGoi + tongHopKhoanMay
       4. Lương trải vải cắt   — loadSoDoCat + loadGioCongCat + tongHopLuongCat
   ⛔ KHÔNG gồm **Lương GC / In thêu** và **Lương CTV thiết kế**: hai khoản đó trả cho BÊN NGOÀI
      (nhà gia công, nhà in thêu, cộng tác viên), không phải nhân viên công ty — gộp vào file chuyển
      lương là chuyển nhầm đối tượng. Hai tab đó vẫn giữ nguyên, xem riêng.

   🔴 KHÔNG CỘNG THÊM "THƯỞNG THEO SẢN PHẨM" (SL × đơn giá). Nó ĐÃ nằm trong cột Thưởng của lương
   công nhật từ v9.67 (xem `thuongSanPham` trong tinhBangLuongThang) ⇒ cộng lần nữa là TRẢ GẤP ĐÔI.
   Nguyen xác nhận 24/11: *"tôi nhầm, vậy bỏ qua"*. Ai định thêm cột "theo sản phẩm" vào bảng này
   thì dừng lại — nó là CHI TIẾT của cột lương công nhật, không phải khoản thứ năm.

   ⚠️ LƯƠNG CÔNG NHẬT LÀ SỐ **THỰC LĨNH** (đã trừ BH, thuế, tạm ứng, đã cộng điều chỉnh tay); ba
   khoản khoán là tiền **CHƯA trừ gì** (vốn trả bằng phiếu chi). Vì vậy TỔNG = thực lĩnh + 3 khoản
   khoán, và đây đúng là số phải chuyển cho người lao động trong tháng. Đừng "chuẩn hoá" bằng cách
   trừ thêm lần nữa ở đây.

   ⚠️ Chưa bấm "Tính lương" tháng đó ⇒ không có bảng công nhật ⇒ cột 1 = 0 cho mọi người, KHÔNG
   phải lỗi. Route nói rõ bằng cờ `coBangCongNhat` để màn hình cảnh báo, không im lặng trả 0.
   ================================================================================================== */
/* Chuẩn hoá tên ngân hàng để khớp danh mục mã: bỏ dấu, thường hoá, bỏ mọi ký tự không phải chữ/số.
   Nhờ vậy "MB", "mb bank", "MBBank", "Quân Đội" khai một dòng là khớp được nhiều cách gõ. */
function khoaNganHang(s) {
  return khongDau(String(s || '')).toLowerCase().replace(/[^a-z0-9]/g, '');
}
/* Ba điều khiến một dòng ĐI VÀO FILE CK SẼ BỊ NGÂN HÀNG TRẢ VỀ.
   🔴 v10.11 (Nguyen: *"Không ràng buộc"*): đây là **CẢNH BÁO**, KHÔNG phải điều kiện loại. Trước đó
   (v10.10) phần mềm tự loại ba nhóm này khỏi file — nay người dùng tick ai thì xuất người đó, phần
   mềm chỉ nói trước "dòng này ngân hàng sẽ trả về" rồi để người quyết định.
   Tách thành hàm THUẦN để bộ tự kiểm chạy thật được và để màn hình + 2 file Excel dùng CHUNG một luật. */
function canhBaoCK(r) {
  if (!(Number(r.Tong) > 0)) return 'Tổng = 0 (hoặc âm do tạm ứng nhiều hơn lương)';
  if (!String(r.SoTaiKhoanNH || '').trim()) return 'Chưa khai số tài khoản ở hồ sơ nhân sự';
  if (!String(r.MaNganHang || '').trim()) return `Chưa khai mã ngân hàng cho "${r.TenNganHang || '(trống)'}"`;
  return '';
}
/* ==================================================================================================
   v10.12 — CÁC Ô CỦA MỘT TÀI KHOẢN NHẬN LƯƠNG, thêm dần qua migration v911 + v912.
   🔴 Dò cột CÓ THẬT trước khi SELECT / UPDATE: máy thật có thể mới chạy tới v911, hoặc chạy v912 mà
   chưa v911 — chạy thiếu một cái thì phần còn lại VẪN phải xem và lưu được, không trắng cả bảng
   tiền chỉ vì một cột phụ. Danh sách là HẰNG SỐ trong mã (danh sách trắng), không nhận từ người
   dùng, nên ghép thẳng vào câu SQL là an toàn.
   ================================================================================================== */
const COT_NH_TUY_CHON = ['HinhThucTraLuong', 'TenChuTaiKhoan', 'TinhThanhNH', 'MaNganHangNV'];
const _cacheCot = new Map();   // bang|cot -> có / không; hết phiên pm2 là quên, đủ để khỏi hỏi lại mỗi lần vẽ bảng
async function cotCoThat(pool, bang, ds) {
  const chuaBiet = ds.filter(c => !_cacheCot.has(bang + '|' + c));
  if (chuaBiet.length) {
    try {
      const co = new Set((await pool.request().query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = '${bang}'`)).recordset
        .map(r => String(r.COLUMN_NAME)));
      chuaBiet.forEach(c => _cacheCot.set(bang + '|' + c, co.has(c)));
    } catch (e) { chuaBiet.forEach(c => _cacheCot.set(bang + '|' + c, false)); }
  }
  return ds.filter(c => _cacheCot.get(bang + '|' + c));
}
/* v10.11 — tên hiển thị của hình thức trả lương. Chỉ hai giá trị + "chưa khai"; chưa khai KHÔNG phải
   lỗi (migration_v911 cố ý không DEFAULT, không CHECK — "không ràng buộc"). */
const HINH_THUC = { CK: 'Chuyển khoản', TM: 'Tiền mặt' };
function tenHinhThuc(v) { return HINH_THUC[String(v || '').trim().toUpperCase()] || '(chưa khai)'; }
/* MỘT dòng của file CK Techcombank — ĐÚNG thứ tự tám cột của mẫu. Thuần, không CSDL, để bộ tự kiểm
   khẳng định được hai điều nguy hiểm nhất: cột D không dấu, cột E/G giữ nguyên chuỗi. */
function dongCKTechcombank(r, cfg) {
  const c = cfg || {};
  return [
    c.soThamChieu || '',                       // A Reference number
    c.tkCongTy || '',                          // B From Account
    round0(r.Tong),                            // C Amount (VND) — kiểu SỐ
    tenThuHuong(r),                            // D Beneficiary name — KHÔNG DẤU, tên trên TÀI KHOẢN
    String(r.SoTaiKhoanNH || '').trim(),       // E Beneficiary Account — CHUỖI
    c.dienGiai || '',                          // F Description
    String(r.MaNganHang || '').trim(),         // G Beneficiary Bank code — CHUỖI
    r.TenNganHangCK || r.TenNganHang || ''     // H Beneficiary Bank name
  ];
}
/* 🔴 v10.12 — TÊN NGƯỜI THỤ HƯỞNG = tên trên TÀI KHOẢN, không phải tên trong hồ sơ.
   `TenChuTaiKhoan` (migration_v912) có thì dùng; để trống mới lùi về `HoTen` như cũ. Sai tên là
   ngân hàng TRẢ VỀ dòng đó — mà tên hồ sơ khác tên tài khoản là chuyện thường (đổi tên sau khi lấy
   chồng, tên gọi khác giấy tờ, nhận lương qua tài khoản người thân).
   Bỏ dấu + viết thường ở ĐÂY, không bắt kế toán gõ sẵn không dấu khi khai hồ sơ. */
function tenThuHuong(r) {
  const ten = String((r && r.TenChuTaiKhoan) || '').trim() || String((r && r.HoTen) || '').trim();
  return khongDau(ten).toLowerCase();
}
async function loadMaNganHang(pool) {
  const map = new Map();
  try {
    (await pool.request().query('SELECT TenNganHang, MaNganHang, TenNganHangCK FROM DanhMucMaNganHang')).recordset
      .forEach(r => map.set(khoaNganHang(r.TenNganHang), { ma: String(r.MaNganHang || '').trim(), tenCK: r.TenNganHangCK || '' }));
  } catch (e) { /* chưa chạy migration_v910 ⇒ map rỗng, màn hình báo "chưa khai mã ngân hàng" */ }
  return map;
}

/* MỘT nguồn số cho cả màn hình LẪN file CK — gọi lại ĐÚNG các loader của từng tab, không viết câu
   SQL thứ hai (bài học "ba màn chép tay ba câu SQL"). */
/* 🔴 v10.71: BẢNG CON ĐÃ CHỐT THÌ TỔNG HỢP PHẢI LẤY SỐ TỪ ẢNH CHỤP CỦA NÓ.
   Không có bước này thì chốt Khoán may xong, Tổng hợp vẫn tính lại bằng đơn giá mới ⇒ hai bảng của
   CÙNG một tháng ra hai con số khác nhau, mà Tổng hợp mới là bảng đem đi trả. Chưa chốt ⇒ `docAnh`
   trả null ⇒ tính live y như trước. */
async function soConDaChot(pool, nam, thang, loai, nhat) {
  const a = await chotLuong.docAnh(pool, nam, thang, loai);
  if (!a || !a.data) return null;
  const v = nhat(a.data);
  return v == null ? null : v;
}
async function loadLuongTongHop(pool, nam, thang) {
  const bl = await loadBangLuong(pool, nam, thang);
  const khoanMay = (await soConDaChot(pool, nam, thang, chotLuong.LOAI.KhoanMay, (d) => d.tongHop))
    || tongHopKhoanMay(await loadLuongKhoanMay(pool, nam, thang));
  const laDG = (await soConDaChot(pool, nam, thang, chotLuong.LOAI.LaDongGoi, (d) => d.tongHop))
    || tongHopKhoanMay(await loadLuongLaDongGoi(pool, nam, thang));
  let thCat = await soConDaChot(pool, nam, thang, chotLuong.LOAI.TraiVaiCat, (d) => (Array.isArray(d.nhanVien) ? d : null));
  if (!thCat) {
    const cfgCat = await getCauHinhLuongCat(pool);
    thCat = tongHopLuongCat(await loadSoDoCat(pool, nam, thang, cfgCat.donGia),
                            await loadGioCongCat(pool, nam, thang));
  }

  const m = new Map();
  const lay = (nvId, hoTen, maNV) => {
    const k = Number(nvId);
    if (!m.has(k)) m.set(k, { NhanVienID: k, MaNhanVien: maNV || '', HoTen: hoTen || '',
      SoTaiKhoanNH: '', TenNganHang: '', ChiNhanhNH: '', HinhThucTraLuong: '',
      TenChuTaiKhoan: '', TinhThanhNH: '', MaNganHangNV: '',   // v10.12
      CongNhat: 0, KhoanMay: 0, LaDongGoi: 0, TraiVaiCat: 0, Tong: 0,
      /* v10.46 — ảnh chụp các khoản TRỪ của dòng lương công nhật. Phiếu lương tổng hợp cần tách
         "thu nhập" khỏi "khoản trừ"; chỉ nhìn ThucLinh (có thể ÂM) thì không ai biết trừ cái gì. */
      CoDongCongNhat: false, CoCotMucDongBH: false, KieuLuong: '',
      MucDongBH: 0, TongBH: 0, ThueTru: 0, TamUng: 0, DieuChinh: 0, ThuNhapGoc: 0 });
    const r = m.get(k);
    if (!r.HoTen && hoTen) r.HoTen = hoTen;
    if (!r.MaNhanVien && maNV) r.MaNhanVien = maNV;
    return r;
  };
  (bl ? bl.rows : []).forEach(r => {
    const x = lay(r.NhanVienID, r.HoTen, r.MaNhanVien);
    x.CongNhat = Number(r.ThucLinh) || 0;
    x.SoTaiKhoanNH = r.SoTaiKhoanNH || '';
    x.TenNganHang = r.TenNganHang || '';
    /* v10.46 — các khoản trừ nằm sẵn trong ThucLinh (luongCongNhat.js:300):
         ThucLinh = thu nhập − TongBH − thuế đã trừ − TamUng + DieuChinh
       Giữ lại từng phần để phiếu lương dựng ngược được "trước khấu trừ".
       🔴 Thuế chỉ TRỪ khi ThueDaTru = 1; không thì nó chỉ là số tính để xem.
       `CoCotMucDongBH`: CSDL chưa chạy migration_v890 thì SELECT ct.* không có khoá này ⇒ KHÔNG
       được kết luận "chưa khai mức đóng" (báo động giả cho cả bảng). */
    x.CoDongCongNhat = true;
    x.CoCotMucDongBH = Object.prototype.hasOwnProperty.call(r, 'MucDongBH');
    x.KieuLuong = r.KieuLuong || '';   // v10.46: 'Khoan' ⇒ phiếu đổi nhãn (không có lương theo công)
    x.MucDongBH = Number(r.MucDongBH) || 0;
    x.TongBH = Number(r.TongBH) || 0;
    x.ThueTru = r.ThueDaTru ? (Number(r.ThueTNCN) || 0) : 0;
    x.TamUng = Number(r.TamUng) || 0;
    x.DieuChinh = Number(r.DieuChinh) || 0;
    /* 🔴 THU NHẬP GỐC LẤY TỪ CỘT ĐÃ LƯU, KHÔNG DỰNG NGƯỢC TỪ ThucLinh.
       `ThucLinh` đã bị LÀM TRÒN (`luongCongNhat.js`: Math.round(thô / LamTronThucLinh) * LamTronThucLinh,
       mặc định 1.000 đ). Dựng ngược "trước khấu trừ = ThucLinh + BH + thuế + tạm ứng − điều chỉnh"
       thì phần làm tròn δ (|δ| ≤ 500) dính vào đó: thợ may khoán 0 công có thu nhập gốc = 0 nhưng
       phiếu in ra −350 đ. Rà chéo 2/12 bắt được. TnChiuThue + TnMienThue là thu nhập gốc THẬT
       (luongCongNhat.js: thucLinhTho = tnChiuThue + tnMienThue − BH − thuế − tạm ứng + điều chỉnh),
       có trong BangLuongChiTiet từ v610. Phần làm tròn tách thành một dòng riêng để phiếu vẫn khép. */
    x.ThuNhapGoc = (Number(r.TnChiuThue) || 0) + (Number(r.TnMienThue) || 0);
  });
  khoanMay.forEach(r => { lay(r.NhanVienID, r.HoTen, r.MaNhanVien).KhoanMay = Number(r.ThanhTien) || 0; });
  laDG.forEach(r => { lay(r.NhanVienID, r.HoTen, r.MaNhanVien).LaDongGoi = Number(r.ThanhTien) || 0; });
  (thCat.nhanVien || []).forEach(r => { lay(r.NhanVienID, r.HoTen, r.MaNhanVien).TraiVaiCat = Number(r.ThanhTien) || 0; });

  /* Đọc hồ sơ nhân viên cho MỌI người trong bảng (v10.11), không chỉ người thiếu số tài khoản:
       · người CHỈ có lương khoán không nằm trong bảng công nhật ⇒ số tài khoản phải đọc bù, nếu
         không thì họ rơi khỏi file CK mà không ai biết;
       · `HinhThucTraLuong` (v10.11 — CK / TM / chưa khai) và `ChiNhanhNH` chỉ có ở hồ sơ.
     🔴 `HinhThucTraLuong` đọc bằng khối try riêng: chưa chạy migration_v911 thì cột không tồn tại,
     cả câu SELECT sẽ lỗi và bảng lương TRẮNG — một cột phụ không được phép làm hỏng bảng tiền. */
  const dsId = [...m.values()].map(r => r.NhanVienID).filter(Number.isInteger);
  if (dsId.length) {
    /* v10.12: DÒ cột có thật rồi mới dựng SELECT, thay cho try/catch hai câu của v10.11 — chạy
       migration_v911 mà chưa v912 (hoặc ngược lại) vẫn đọc được đúng phần có. */
    const coCot = await cotCoThat(pool, 'NhanVien', COT_NH_TUY_CHON);
    const theM = coCot.length ? ', ' + coCot.join(', ') : '';
    (await pool.request().query(
      `SELECT NhanVienID, MaNhanVien, HoTen, SoTaiKhoanNH, TenNganHang, ChiNhanhNH${theM}
         FROM NhanVien WHERE NhanVienID IN (${dsId.join(',')})`)).recordset
      .forEach(nv => {
        const r = m.get(Number(nv.NhanVienID));
        if (!r) return;
        r.SoTaiKhoanNH = r.SoTaiKhoanNH || nv.SoTaiKhoanNH || '';
        r.TenNganHang = r.TenNganHang || nv.TenNganHang || '';
        r.ChiNhanhNH = nv.ChiNhanhNH || '';
        r.HinhThucTraLuong = nv.HinhThucTraLuong || '';     // v10.11
        r.TenChuTaiKhoan = nv.TenChuTaiKhoan || '';         // v10.12
        r.TinhThanhNH = nv.TinhThanhNH || '';               // v10.12
        r.MaNganHangNV = nv.MaNganHangNV || '';             // v10.12
        if (!r.HoTen) r.HoTen = nv.HoTen || '';
        if (!r.MaNhanVien) r.MaNhanVien = nv.MaNhanVien || '';
      });
  }

  const maNH = await loadMaNganHang(pool);
  /* 🔴 BỎ người KHÔNG CÓ KHOẢN NÀO trong tháng (cả bốn cột đều 0). `loadGioCongCat` trả về MỌI nhân
     viên bộ phận Cắt kể cả người không có giờ công nào, nên nếu giữ lại thì bảng đầy dòng 0 đ và
     băng cảnh báo réo "n người sẽ không có trong file CK" cho những người vốn chẳng phải trả đồng
     nào — báo động giả làm kế toán bỏ qua cảnh báo thật. Vẫn GIỮ dòng có tổng ÂM (tạm ứng nhiều hơn
     lương) vì đó là việc phải xử lý, và đếm số dòng đã bỏ để không giấu. */
  const toanBo = [...m.values()];
  const boQua = toanBo.filter(r => !r.CongNhat && !r.KhoanMay && !r.LaDongGoi && !r.TraiVaiCat).length;
  const rows = toanBo.filter(r => r.CongNhat || r.KhoanMay || r.LaDongGoi || r.TraiVaiCat).map(r => {
    r.Tong = r.CongNhat + r.KhoanMay + r.LaDongGoi + r.TraiVaiCat;
    const hit = maNH.get(khoaNganHang(r.TenNganHang));
    /* v10.12 — mã khai RIÊNG cho người này đè lên mã tra theo tên ngân hàng: ai gõ tên ngân hàng lạ
       quá thì khai thẳng mã cho người đó, khỏi phải đi sửa danh mục. Nói rõ mã lấy từ đâu để lúc
       đối chiếu không phải đoán. */
    r.MaNganHang = String(r.MaNganHangNV || '').trim() || (hit ? hit.ma : '');
    r.NguonMaNH = String(r.MaNganHangNV || '').trim() ? 'nv' : (hit && hit.ma ? 'dm' : '');
    r.TenNganHangCK = hit ? hit.tenCK : '';
    r.TenThuHuongCK = tenThuHuong(r);   // tên sẽ in vào cột D của file CK, để màn hình soi trước
    r.CanhBaoCK = canhBaoCK(r);   // một luật dùng chung cho màn hình + 2 file Excel
    /* v10.11 — GỢI Ý tick sẵn, KHÔNG phải luật chặn: trả lương tiền mặt hoặc tổng ≤ 0 thì bỏ tick,
       còn lại tick sẵn. Người dùng tick/bỏ tick tuỳ ý, kể cả người ghi "Tiền mặt" (Nguyen: "không
       ràng buộc"). Thiếu số tài khoản / thiếu mã ngân hàng VẪN tick sẵn — chỉ cảnh báo, vì bỏ tick
       hộ là lại rơi về đúng cái "tự loại người ra khỏi file" mà anh không muốn. */
    r.MacDinhChon = r.HinhThucTraLuong !== 'TM' && r.Tong > 0;
    /* ================================================================================================
       v10.46 — BẢO HIỂM: hai chỗ "SAI IM LẶNG" (Nguyen 2/12: *"công nhân may hiện tại chỉ có lương
       khoán may vậy họ đóng BHXH thì cấu hình ở đâu, hay như nào để trừ tiền họ"*).
       Tiền BH CHỈ đi qua DÒNG LƯƠNG CÔNG NHẬT: BH = HopDongLaoDong.MucDongBH × (BHXH+BHYT+BHTN %)
       (`utils/luongCongNhat.js`), trừ vào ThucLinh — thợ may không công nhật thì ThucLinh ÂM đúng
       bằng tiền BH, và cột TỔNG PHẢI TRẢ ở đây bù trừ sang khoán may. Hỏng ở hai chỗ, trước nay
       KHÔNG có cảnh báo nào:
         1. không có dòng lương công nhật (hết hạn / chưa khai hợp đồng hiệu lực) ⇒ trả đủ, không trừ;
         2. có dòng nhưng MucDongBH trống ⇒ trừ 0 đồng.
       Chỉ xét khi THÁNG ĐÓ ĐÃ TÍNH bảng lương công nhật — chưa tính thì ai cũng "không có dòng",
       réo lên là báo động giả (bài học "đỏ oan"). ================================================ */
    r.CanhBaoBH = '';
    if (bl && !r.CoDongCongNhat && (r.KhoanMay || r.LaDongGoi || r.TraiVaiCat))
      r.CanhBaoBH = 'Không có dòng lương công nhật ⇒ CHƯA trừ bảo hiểm (xem hợp đồng còn hiệu lực?)';
    /* 🔴 CHỈ réo cho người CÓ tiền sản xuất (khoán may / là-đóng gói / trải vải cắt) — tức đúng
       nhóm Nguyen hỏi. "Mức đóng trống = không đóng" là trạng thái HỢP LỆ (thử việc, người không
       thuộc diện); réo cả những người đó thì băng cảnh báo đầy vài chục tên và chẳng ai đọc nữa —
       đúng cái bẫy báo động giả mà màn này đã tránh ở chỗ bỏ dòng 0 đồng. */
    else if (r.CoDongCongNhat && r.CoCotMucDongBH && !r.MucDongBH && r.TongBH === 0
             && (r.KhoanMay || r.LaDongGoi || r.TraiVaiCat))
      r.CanhBaoBH = 'Chưa khai Mức đóng BHXH trên hợp đồng ⇒ không trừ bảo hiểm';
    /* Dòng công nhật ÂM mà KHÔNG có tạm ứng thì gọi "tạm ứng nhiều hơn lương" là sai nghĩa —
       thợ may 0 công chỉ có đúng khoản trừ BH. */
    r.ChiCoKhoanTru = r.CongNhat < 0 && !r.TamUng;
    return r;
  }).sort((a, b) => String(a.HoTen).localeCompare(String(b.HoTen), 'vi'));

  const tong = rows.reduce((s, r) => ({
    CongNhat: s.CongNhat + r.CongNhat, KhoanMay: s.KhoanMay + r.KhoanMay,
    LaDongGoi: s.LaDongGoi + r.LaDongGoi, TraiVaiCat: s.TraiVaiCat + r.TraiVaiCat, Tong: s.Tong + r.Tong
  }), { CongNhat: 0, KhoanMay: 0, LaDongGoi: 0, TraiVaiCat: 0, Tong: 0 });
  return { nam, thang, rows, tong, coBangCongNhat: !!bl, soNguoiKhongCoKhoanNao: boQua,
    soCanhBao: rows.filter(r => r.CanhBaoCK).length,
    soCanhBaoBH: rows.filter(r => r.CanhBaoBH).length,   // v10.46
    soTienMat: rows.filter(r => r.HinhThucTraLuong === 'TM').length,
    soChuaKhaiHinhThuc: rows.filter(r => !r.HinhThucTraLuong).length };
}

router.get('/tonghop', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    if (await traAnhNeuChot(res, pool, nam, thang, chotLuong.LOAI.TongHop)) return;   // v10.71
    const d = await loadLuongTongHop(pool, nam, thang);
    const cfg = await getConfig(pool);
    res.json({ success: true, data: Object.assign(d, {
      ck: { taiKhoanCongTy: cfg.CKTaiKhoanCongTy || '', soThamChieu: cfg.CKSoThamChieu || '', dienGiai: cfg.CKDienGiai || '' }
    }) });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ==================================================================================================
   v10.46 — PHIẾU LƯƠNG TỔNG HỢP CỦA MỘT NGƯỜI (Nguyen 2/12: *"Lương tổng hợp, click vào từng người
   để ra phiếu lương"*).

   🔴 MỘT NGHIỆP VỤ = MỘT LUỒNG: KHÔNG viết lại công thức. Hai route dưới đây đều gọi đúng
   `loadLuongTongHop` của màn Lương tổng hợp rồi NHẶT một người ra — số trên phiếu lương không bao
   giờ lệch số trên bảng, kể cả khi sau này sửa cách tính.
   Phiếu dựng NGƯỢC phần "trước khấu trừ" từ chính các cột đã lưu, nên luôn khép kín:
       ThuNhapCongNhat = ThucLinh + TongBH + thuế đã trừ + TamUng − DieuChinh
       Tổng thực nhận  = ThuNhapCongNhat + khoán may + là/đóng gói + trải vải cắt
                         + DieuChinh − TongBH − thuế đã trừ − TamUng   ( = cột TỔNG PHẢI TRẢ)
   ================================================================================================== */
function phieuTongHopCuaNguoi(d, nvId, tyLeBH) {
  const r = (d.rows || []).find(x => Number(x.NhanVienID) === Number(nvId));
  if (!r) return null;
  return {
    nam: d.nam, thang: d.thang, coBangCongNhat: !!d.coBangCongNhat, tyLeBH: Number(tyLeBH) || 0,
    NhanVienID: r.NhanVienID, MaNhanVien: r.MaNhanVien, HoTen: r.HoTen,
    CoDongCongNhat: !!r.CoDongCongNhat, KieuLuong: r.KieuLuong || '',
    /* Thu nhập của phần công nhật TRƯỚC khấu trừ — lấy THẲNG cột đã lưu (xem ghi chú ThuNhapGoc). */
    ThuNhapCongNhat: r.ThuNhapGoc,
    /* Chênh lệch do LÀM TRÒN thực lĩnh (±500 đ). Tách thành dòng riêng thì phiếu vừa khép kín vừa
       không nhét con số lẻ vào dòng thu nhập. Không có dòng công nhật ⇒ 0. */
    LamTron: r.CongNhat - (r.ThuNhapGoc + r.DieuChinh - r.TongBH - r.ThueTru - r.TamUng),
    KhoanMay: r.KhoanMay, LaDongGoi: r.LaDongGoi, TraiVaiCat: r.TraiVaiCat,
    DieuChinh: r.DieuChinh, MucDongBH: r.MucDongBH, TongBH: r.TongBH,
    ThueTru: r.ThueTru, TamUng: r.TamUng,
    CongNhat: r.CongNhat, Tong: r.Tong,
    HinhThucTraLuong: r.HinhThucTraLuong || '', SoTaiKhoanNH: r.SoTaiKhoanNH || '',
    TenNganHang: r.TenNganHang || '', CanhBaoBH: r.CanhBaoBH || ''
  };
}
async function tyLeBHNguoiLaoDong(pool) {
  const cfg = await getConfig(pool);
  return (Number(cfg.BhxhNld) || 0) + (Number(cfg.BhytNld) || 0) + (Number(cfg.BhtnNld) || 0);
}
/* 🔴 Route CHỮ đứng TRƯỚC route :param (luật v5.59) — '/tonghop/cuatoi' không được để Express
   đem khớp vào '/tonghop/nhanvien/:id' hay bất kỳ :param nào thêm sau này. */
router.get('/tonghop/cuatoi', requireAuth, async (req, res) => {
  try {
    const pool = await getPool();
    const u = (await pool.request().input('uid', sql.Int, req.session.user.userId)
      .query('SELECT NhanVienID FROM Users WHERE UserID=@uid')).recordset[0];
    if (!u || !u.NhanVienID) return res.json({ success: true, data: { linked: false, phieu: null } });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const d = await loadLuongTongHop(pool, nam, thang);
    const phieu = phieuTongHopCuaNguoi(d, u.NhanVienID, await tyLeBHNguoiLaoDong(pool));
    /* 🔴 Người lao động KHÔNG được thấy lời cảnh báo nội bộ ("chưa khai mức đóng BHXH", "xem hợp
       đồng còn hiệu lực") — đó là việc của nhân sự, hiện ra chỉ gây hoang mang. */
    if (phieu) phieu.CanhBaoBH = '';
    res.json({ success: true, data: { linked: true, phieu } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.get('/tonghop/nhanvien/:id', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(400).json({ success: false, message: 'Thiếu mã nhân viên.' });
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const d = await loadLuongTongHop(pool, nam, thang);
    const phieu = phieuTongHopCuaNguoi(d, id, await tyLeBHNguoiLaoDong(pool));
    if (!phieu) return res.status(404).json({ success: false, message: `Tháng ${thang}/${nam} người này không có khoản lương nào.` });
    res.json({ success: true, data: { phieu } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ==================================================================================================
   FILE CHUYỂN KHOẢN — ĐÚNG MẪU TECHCOMBANK (ảnh mẫu Nguyen gửi 24/11).
   Tám cột, tiêu đề hai dòng Anh/Việt ở DÒNG 1, dữ liệu từ DÒNG 2:
     A Reference number / Số tham chiếu          — hằng số của lô (cấu hình, mẫu ghi "AX04")
     B From Account / Tài khoản chuyển tiền      — tài khoản công ty (cấu hình), tối đa 14 ký tự số
     C Amount (VND) / Số tiền                    — CHỈ ký tự số ⇒ ghi kiểu SỐ, không định dạng tiền tệ
     D Beneficiary name / Tên người thụ hưởng    — 🔴 KHÔNG DẤU (yêu cầu của Nguyen + của ngân hàng)
     E Beneficiary Account / Tài khoản đích      — 🔴 kiểu CHUỖI: số TK bắt đầu bằng 0 mà ghi kiểu số
                                                   là mất số 0 đầu ⇒ sai tài khoản
     F Description / Diễn giải                   — mẫu ghi "T9" ⇒ mặc định "T<tháng>"
     G Beneficiary Bank code / Mã ngân hàng hưởng— 8 ký tự số, lấy từ DanhMucMaNganHang (CHUỖI)
     H Beneficiary Bank name / Tên ngân hàng hưởng— không bắt buộc
   ⚠️ Mẫu KHÔNG có cột Validation/Province/Branch như file CK cũ (/bangluong/ck) — giữ nguyên route
   cũ, KHÔNG sửa đè: hai ngân hàng hai mẫu, đè nhau là tháng sau không xuất được cho bên kia.

   🔴 v10.11 — NGƯỜI DÙNG CHỌN AI VÀO FILE, PHẦN MỀM KHÔNG TỰ LOẠI AI (Nguyen: *"Xuất file CK chọn
   người xuất file chứ không xuất hết… Không ràng buộc"*):
     · `?ids=1,2,3` ⇒ xuất **đúng** những người đó, theo đúng thứ tự của bảng. Thiếu số tài khoản hay
       thiếu mã ngân hàng thì ô đó **để trống** chứ không bỏ dòng — màn hình đã hỏi trước khi tải.
     · Không truyền `ids` (gọi thẳng URL) ⇒ lùi về mặc định an toàn: mọi người **không** có cảnh báo
       và **không** ghi "trả tiền mặt".
     · Thiếu Số tham chiếu / Tài khoản công ty ⇒ **vẫn xuất**, để trống hai ô đó và ghi cảnh báo
       trong file (v10.10 chặn 400, nay bỏ chặn theo yêu cầu "không ràng buộc"; màn hình vẫn hỏi
       một câu trước khi tải để không ai lỡ tay).
   🔴 DÒNG NÀO SẼ BỊ NGÂN HÀNG TRẢ VỀ THÌ PHẢI NÓI RA (bài học v9.32) — ghi ngay dưới bảng, trong
   chính file, kèm lý do từng người; nhưng **vẫn nằm trong file** nếu người dùng đã chọn.
   ================================================================================================== */
router.get('/tonghop/ck-techcombank', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const d = await loadLuongTongHop(pool, nam, thang);
    const cfg = await getConfig(pool);
    const soThamChieu = String(cfg.CKSoThamChieu || '').trim();
    const tkCongTy = String(cfg.CKTaiKhoanCongTy || '').trim();
    const dienGiai = String(cfg.CKDienGiai || '').trim().replace(/\{thang\}/gi, String(thang)).replace(/\{nam\}/gi, String(nam))
      || ('T' + thang);
    /* v10.11: KHÔNG chặn nữa (Nguyen: "không ràng buộc"). Thiếu cấu hình thì vẫn xuất, để trống ô đó
       và ghi cảnh báo trong file; màn hình đã hỏi một câu trước khi tải nên không ai lỡ tay. */
    const thieuCauHinh = [!soThamChieu ? 'Số tham chiếu (cột A)' : null,
      !tkCongTy ? 'Tài khoản chuyển tiền của công ty (cột B)' : null].filter(Boolean);
    /* ids = đúng những người người dùng đã tick trên màn hình. Lọc theo DANH SÁCH đã tải (d.rows)
       chứ không truy vấn riêng theo id — cùng một nguồn số, không có đường thứ hai. */
    const chon = String(req.query.ids || '').split(',').map(x => parseInt(x, 10)).filter(Number.isInteger);
    const dsXuat = chon.length
      ? d.rows.filter(r => chon.indexOf(Number(r.NhanVienID)) !== -1)
      : d.rows.filter(r => !r.CanhBaoCK && r.HinhThucTraLuong !== 'TM');
    if (!dsXuat.length) {
      return res.status(400).json({ success: false, message: 'Không có người nào để xuất — chưa tick ai, hoặc những người đã tick không còn trong bảng của kỳ này.' });
    }
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Sheet1');
    const td = ws.addRow([
      'Reference number\nSố tham chiếu\n(Nhập ký tự số/chữ. Tránh các ký tự đặc biệt)',
      'From Account\nTài khoản chuyển tiền\n(Nhập tối đa 14 ký tự số)',
      'Amount (VND)\nSố tiền\n(Chỉ nhập ký tự số)',
      'Beneficiary name\nTên người thụ hưởng\n(Nhập ký tự số và chữ)',
      'Beneficiary Account\nTài khoản đích\n(Nhập ký tự số và chữ)',
      'Description\nDiễn giải\n(Nhập tối đa 100 ký tự. Tránh các ký tự đặc biệt)',
      'Beneficiary Bank code\nMã ngân hàng hưởng\n(Nhập 8 ký tự số)',
      'Beneficiary Bank name\nTên ngân hàng hưởng\n(Không bắt buộc nhập)'
    ]);
    td.font = { bold: true };
    td.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
    ws.getRow(1).height = 52;
    /* v10.11: MỌI người đã chọn đều có dòng trong file — kể cả người đang thiếu thông tin (ô đó để
       trống). Cái danh sách dưới bảng đổi nghĩa: từ "những người BỊ LOẠI" thành "những dòng NGÂN
       HÀNG SẼ TRẢ VỀ, sửa rồi xuất lại". */
    const canhBao = [];
    dsXuat.forEach(r => {
      if (r.CanhBaoCK) {
        canhBao.push(`${r.MaNhanVien || ''} ${r.HoTen} — ${r.CanhBaoCK}`
          + (r.Tong ? ` (tổng ${Math.round(r.Tong).toLocaleString('vi-VN')}đ)` : ''));
      }
      const dong = ws.addRow(dongCKTechcombank(r, { soThamChieu, tkCongTy, dienGiai }));
      /* Ép CHUỖI cho B / E / G — Excel tự nuốt số 0 đầu nếu để kiểu số, và ngân hàng đọc ra sai
         tài khoản / sai mã. Đây là lỗi im lặng nhất của mọi file CK. */
      ['B', 'E', 'G'].forEach(c => { dong.getCell(c).numFmt = '@'; });
      dong.getCell('C').numFmt = '#,##0';
      /* Dòng thiếu thông tin tô đỏ nhạt ngay trong file — mở ra là thấy, khỏi dò theo tên. */
      if (r.CanhBaoCK) dong.eachCell(c => { c.font = { color: { argb: 'FFC00000' } }; });
    });
    if (thieuCauHinh.length) {
      ws.addRow([]);
      const h0 = ws.addRow(['⚠️ CHƯA KHAI: ' + thieuCauHinh.join(' và ')
        + ' — các ô đó đang TRỐNG. Khai ở Tính lương → Lương tổng hợp → "Cấu hình chuyển khoản" rồi xuất lại.']);
      h0.font = { bold: true, color: { argb: 'FFC00000' } };
    }
    if (canhBao.length) {
      ws.addRow([]);
      const h = ws.addRow(['⚠️ ' + canhBao.length + ' dòng THIẾU THÔNG TIN, ngân hàng sẽ trả về — sửa rồi xuất lại:']);
      h.font = { bold: true, color: { argb: 'FFC00000' } };
      canhBao.forEach(x => ws.addRow(['', x]));
    }
    ws.addRow([]);
    ws.addRow(['', `Đã xuất ${dsXuat.length} người · tổng ${Math.round(dsXuat.reduce((s, r) => s + Number(r.Tong || 0), 0)).toLocaleString('vi-VN')}đ · kỳ lương T${thang}/${nam}`]);
    [18, 20, 16, 28, 24, 16, 20, 34].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    const buf = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="CK_Techcombank_T${thang}_${nam}.xlsx"`);
    res.end(Buffer.from(buf));
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* Excel của chính bảng tổng hợp đang xem (để lưu / đối chiếu, KHÔNG phải file gửi ngân hàng). */
router.get('/tonghop/excel', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    const d = await loadLuongTongHop(pool, nam, thang);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`Luong tong hop T${thang}`);
    ws.addRow([`BẢNG LƯƠNG TỔNG HỢP THÁNG ${thang}/${nam} — không gồm GC/In thêu và CTV thiết kế`]).font = { bold: true, size: 13 };
    ws.addRow([]);
    ws.addRow(['STT', 'Mã NV', 'Họ tên', 'Lương công nhật (thực lĩnh)', 'Khoán may', 'Là / đóng gói',
      'Trải vải cắt', 'TỔNG PHẢI TRẢ', 'Hình thức', 'Tên thụ hưởng (in vào file CK)', 'Số tài khoản',
      'Ngân hàng', 'Chi nhánh', 'Mã NH', 'Ghi chú']).font = { bold: true };
    d.rows.forEach((r, i) => {
      const dong = ws.addRow([i + 1, r.MaNhanVien, r.HoTen, round0(r.CongNhat), round0(r.KhoanMay),
        round0(r.LaDongGoi), round0(r.TraiVaiCat), round0(r.Tong), tenHinhThuc(r.HinhThucTraLuong),
        r.TenThuHuongCK || '', String(r.SoTaiKhoanNH || ''), r.TenNganHang || '', r.ChiNhanhNH || '',
        String(r.MaNganHang || ''), r.CanhBaoCK || '']);
      ['K', 'N'].forEach(c => { dong.getCell(c).numFmt = '@'; });
      if (r.CanhBaoCK) dong.getCell('O').font = { color: { argb: 'FFC00000' } };
    });
    const t = ws.addRow(['', '', 'TỔNG CỘNG', round0(d.tong.CongNhat), round0(d.tong.KhoanMay),
      round0(d.tong.LaDongGoi), round0(d.tong.TraiVaiCat), round0(d.tong.Tong), '', '', '', '', '', '', '']);
    t.font = { bold: true };
    ['D', 'E', 'F', 'G', 'H'].forEach(c => { ws.getColumn(c).numFmt = '#,##0'; });
    [6, 12, 26, 20, 14, 14, 14, 18, 14, 26, 20, 26, 20, 12, 40].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    const buf = await wb.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Luong_tong_hop_T${thang}_${nam}.xlsx"`);
    res.end(Buffer.from(buf));
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});

/* ---------------- Cấu hình chuyển khoản (3 ô) ---------------- */
router.put('/tonghop/cauhinh-ck', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    await pool.request()
      .input('tk', sql.VarChar(20), nn(String(b.taiKhoanCongTy || '').trim()))
      .input('tc', sql.NVarChar(50), nn(String(b.soThamChieu || '').trim()))
      .input('dg', sql.NVarChar(100), nn(String(b.dienGiai || '').trim()))
      .query('UPDATE CauHinhLuong SET CKTaiKhoanCongTy=@tk, CKSoThamChieu=@tc, CKDienGiai=@dg, UpdatedAt=SYSDATETIME() WHERE ID=1');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu cấu hình chuyển khoản: ' + err.message }); }
});

/* ==================================================================================================
   v10.11 — ĐẶT HÌNH THỨC TRẢ LƯƠNG HÀNG LOẠT + BỔ SUNG THÔNG TIN NGÂN HÀNG NGAY TRÊN MÀN LƯƠNG
   Nguyen 24/11: *"Tạo được nhóm người kiểu trả lương tài khoản hay tiền mặt. Chọn người và bổ sung
   thông tin. Không ràng buộc."*

   🔴 Hai route này GHI VÀO HỒ SƠ NHÂN SỰ (`NhanVien`) từ phân hệ Tính lương. Cố ý giới hạn đúng các
   cột của MỘT TÀI KHOẢN NHẬN LƯƠNG — `SoTaiKhoanNH`, `TenNganHang`, `ChiNhanhNH`, `HinhThucTraLuong`
   (v911), `TenChuTaiKhoan`, `TinhThanhNH`, `MaNganHangNV` (v912).
   KHÔNG đụng lương, bộ phận, trạng thái lao động: người làm lương không nên sửa được hợp đồng của
   người khác chỉ vì đang ở màn này. Ai muốn sửa phần còn lại thì vào Nhân sự như cũ.
   ================================================================================================== */
router.put('/tonghop/hinhthuc', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(x => parseInt(x, 10)).filter(Number.isInteger);
    if (!ids.length) return res.status(400).json({ success: false, message: 'Chưa chọn người nào.' });
    /* '' (rỗng) = XOÁ hình thức, trả về "chưa khai" — phải cho đường lùi, lỡ tay đặt nhầm cả nhóm
       thì còn gỡ ra được. */
    const ht = String(b.hinhThuc || '').trim().toUpperCase();
    if (ht && !HINH_THUC[ht]) return res.status(400).json({ success: false, message: 'Hình thức không hợp lệ (chỉ CK / TM / để trống).' });
    const r = await pool.request().input('ht', sql.VarChar(10), nn(ht))
      .query(`UPDATE NhanVien SET HinhThucTraLuong = @ht WHERE NhanVienID IN (${ids.join(',')})`);
    res.json({ success: true, data: { capNhat: r.rowsAffected && r.rowsAffected[0] ? r.rowsAffected[0] : ids.length, hinhThuc: ht } });
  } catch (err) {
    console.error(err);
    /* Chưa chạy migration_v911 thì nói thẳng tên file, đừng để người dùng đoán "sao bấm không ăn". */
    const thieuCot = /HinhThucTraLuong/i.test(String(err.message || ''));
    res.status(400).json({ success: false, message: thieuCot
      ? 'Chưa có cột NhanVien.HinhThucTraLuong — chạy database\\migration_v911.sql rồi pm2 restart.'
      : 'Lỗi khi đặt hình thức trả lương: ' + err.message });
  }
});
router.put('/tonghop/nhanvien/:id', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(400).json({ success: false, message: 'Thiếu mã nhân viên.' });
    const b = req.body || {};
    const ht = String(b.hinhThucTraLuong || '').trim().toUpperCase();
    if (ht && !HINH_THUC[ht]) return res.status(400).json({ success: false, message: 'Hình thức không hợp lệ (chỉ CK / TM / để trống).' });
    /* ⛔ KHÔNG kiểm "số tài khoản phải toàn số" / "phải đủ n chữ số": Nguyen chốt KHÔNG RÀNG BUỘC.
       Số tài khoản vài ngân hàng có chữ, có gạch; chặn ở đây là lại không nhập được. Sai thì file CK
       báo ở cột cảnh báo. Chỉ cắt khoảng trắng thừa. */
    const chuoi = (v) => String(v == null ? '' : v).trim();
    /* v10.12 — ĐỦ các ô của một tài khoản nhận lương. Ba ô đầu có từ lâu; bốn ô sau là cột THÊM DẦN
       (v911, v912) nên chỉ ghi khi CSDL thật đã có cột — máy mới chạy tới v911 vẫn lưu được phần của
       nó, không vỡ cả nút Lưu vì một cột chưa kịp thêm. */
    const dat = {
      SoTaiKhoanNH:     { kieu: sql.NVarChar(50), gt: chuoi(b.soTaiKhoanNH) },
      TenNganHang:      { kieu: sql.NVarChar(200), gt: chuoi(b.tenNganHang) },
      ChiNhanhNH:       { kieu: sql.NVarChar(200), gt: chuoi(b.chiNhanhNH) },
      HinhThucTraLuong: { kieu: sql.VarChar(10), gt: ht, tuyChon: true },
      TenChuTaiKhoan:   { kieu: sql.NVarChar(200), gt: chuoi(b.tenChuTaiKhoan), tuyChon: true },
      TinhThanhNH:      { kieu: sql.NVarChar(200), gt: chuoi(b.tinhThanhNH), tuyChon: true },
      MaNganHangNV:     { kieu: sql.VarChar(20), gt: chuoi(b.maNganHangNV), tuyChon: true }
    };
    const coCot = await cotCoThat(pool, 'NhanVien', COT_NH_TUY_CHON);
    const ghi = Object.keys(dat).filter(c => !dat[c].tuyChon || coCot.indexOf(c) !== -1);
    const rq = pool.request().input('id', sql.Int, id);
    ghi.forEach((c, i) => rq.input('p' + i, dat[c].kieu, nn(dat[c].gt)));
    await rq.query(`UPDATE NhanVien SET ${ghi.map((c, i) => c + '=@p' + i).join(', ')} WHERE NhanVienID=@id`);
    /* Trả về cột nào CHƯA có để màn hình nói thẳng tên file migration còn thiếu, thay vì im lặng
       nuốt mất ô người dùng vừa gõ. */
    res.json({ success: true, data: { thieuCot: COT_NH_TUY_CHON.filter(c => coCot.indexOf(c) === -1) } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu thông tin ngân hàng: ' + err.message }); }
});

/* ---------------- Danh mục MÃ NGÂN HÀNG ----------------
   🔴 Mã 8 số là dữ liệu của ngân hàng — phần mềm KHÔNG đoán. Hai đường khai:
     · gõ tay từng dòng
     · "Nhập từ file CK cũ": đọc đúng hai cột G (mã) + H (tên ngân hàng) của chính file mẫu
       Techcombank, ghép với tên ngân hàng đang gõ trong hồ sơ nhân viên. Không transcribe bằng tay
       ⇒ không sai một chữ số nào. */
router.get('/manganhang', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const rows = (await pool.request().query(
      'SELECT ID, TenNganHang, MaNganHang, TenNganHangCK, GhiChu FROM DanhMucMaNganHang ORDER BY TenNganHang')).recordset;
    /* Kèm danh sách tên ngân hàng ĐANG DÙNG trong hồ sơ nhân viên mà CHƯA có mã — đó chính là việc
       còn phải làm, hiện ngay cạnh bảng thay vì bắt người dùng tự đối chiếu 47 hồ sơ. */
    const dangDung = (await pool.request().query(
      `SELECT TenNganHang, COUNT(*) AS SoNV FROM NhanVien
        WHERE ISNULL(LTRIM(RTRIM(TenNganHang)), N'') <> N''
          AND ISNULL(TrangThaiLaoDong, N'') <> N'Đã nghỉ việc'
        GROUP BY TenNganHang ORDER BY COUNT(*) DESC`)).recordset;
    const co = new Set(rows.map(r => khoaNganHang(r.TenNganHang)));
    res.json({ success: true, data: { rows, chuaCoMa: dangDung.filter(x => !co.has(khoaNganHang(x.TenNganHang))) } });
  } catch (err) { console.error(err); res.status(500).json({ success: false, message: err.message }); }
});
router.put('/manganhang', requireAuth, requirePermission('PAYROLL', 'edit'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    const ds = Array.isArray(req.body && req.body.rows) ? req.body.rows : [];
    let luu = 0;
    for (const r of ds) {
      const ten = String(r.tenNganHang || '').trim();
      const ma = String(r.maNganHang || '').trim();
      if (!ten || !ma) continue;
      /* MERGE theo TÊN (có UNIQUE index) — gửi lại cùng tên là SỬA, không đẻ dòng thứ hai. */
      await pool.request()
        .input('ten', sql.NVarChar(200), ten).input('ma', sql.VarChar(20), ma)
        .input('tenCK', sql.NVarChar(200), nn(String(r.tenNganHangCK || '').trim()))
        .input('gc', sql.NVarChar(255), nn(String(r.ghiChu || '').trim()))
        .query(`MERGE DanhMucMaNganHang AS t USING (SELECT @ten AS TenNganHang) AS s ON t.TenNganHang = s.TenNganHang
                WHEN MATCHED THEN UPDATE SET MaNganHang=@ma, TenNganHangCK=@tenCK, GhiChu=@gc
                WHEN NOT MATCHED THEN INSERT (TenNganHang, MaNganHang, TenNganHangCK, GhiChu)
                     VALUES (@ten, @ma, @tenCK, @gc);`);
      luu++;
    }
    res.json({ success: true, data: { luu } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi lưu mã ngân hàng: ' + err.message }); }
});
router.delete('/manganhang/:id', requireAuth, requirePermission('PAYROLL', 'delete'), requireChucNang('PAYROLL', 'luongtonghop'), async (req, res) => {
  try {
    const pool = await getPool();
    await pool.request().input('id', sql.Int, req.params.id).query('DELETE FROM DanhMucMaNganHang WHERE ID=@id');
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});
/* Đọc hai cột G + H của một file CK Techcombank CŨ (file mẫu kế toán đang dùng) rồi ghép vào tên
   ngân hàng của nhân viên — XEM TRƯỚC, chưa ghi. Người dùng đối chiếu rồi bấm Lưu (PUT ở trên). */
router.post('/manganhang/doc-file-ck', requireAuth, requirePermission('PAYROLL', 'view'), requireChucNang('PAYROLL', 'luongtonghop', 'view'),
  upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Chưa chọn file.' });
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws) return res.status(400).json({ success: false, message: 'File không có sheet nào.' });
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: false, blankrows: false });
    /* Cột G = chỉ số 6, H = 7 theo đúng mẫu. Bỏ dòng tiêu đề (chứa chữ "Bank code"). */
    const cap = new Map();
    aoa.forEach(row => {
      const r = row || [];
      const ma = String(r[6] == null ? '' : r[6]).trim();
      const ten = String(r[7] == null ? '' : r[7]).trim();
      if (!/^\d{6,12}$/.test(ma)) return;          // chỉ nhận ô mã toàn chữ số
      if (!ten) return;
      if (!cap.has(ma)) cap.set(ma, ten);
    });
    const pool = await getPool();
    const dangDung = (await pool.request().query(
      `SELECT TenNganHang, COUNT(*) AS SoNV FROM NhanVien
        WHERE ISNULL(LTRIM(RTRIM(TenNganHang)), N'') <> N''
          AND ISNULL(TrangThaiLaoDong, N'') <> N'Đã nghỉ việc'
        GROUP BY TenNganHang`)).recordset;
    /* Ghép tên ngân hàng trong hồ sơ với tên trong file theo TỪ KHOÁ viết tắt trong ngoặc (BIDV, VCB,
       MB...) hoặc theo chuỗi đã chuẩn hoá chứa nhau. KHÔNG tự lưu: chỉ gợi ý để người dùng xác nhận —
       ghép nhầm ngân hàng là chuyển tiền sai, phải có người nhìn. */
    const goiY = dangDung.map(nv => {
      const k = khoaNganHang(nv.TenNganHang);
      let hit = null;
      cap.forEach((tenFile, ma) => {
        if (hit) return;
        const kf = khoaNganHang(tenFile);
        const vietTat = (String(tenFile).match(/\(([^)]+)\)/) || [])[1];
        const kvt = vietTat ? khoaNganHang(vietTat) : '';
        if ((kvt && (k === kvt || k.includes(kvt) || kvt.includes(k))) || kf.includes(k) || k.includes(kf)) {
          hit = { ma, tenFile };
        }
      });
      return { tenNganHang: nv.TenNganHang, soNV: Number(nv.SoNV) || 0,
               maNganHang: hit ? hit.ma : '', tenNganHangCK: hit ? hit.tenFile : '' };
    });
    res.json({ success: true, data: { soCapTrongFile: cap.size,
      capTrongFile: [...cap.entries()].map(([ma, ten]) => ({ ma, ten })), goiY } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: 'Lỗi khi đọc file CK: ' + err.message }); }
});

/* ==================================================================================================
   v10.71 — CHỐT / BỎ CHỐT TỪNG BẢNG LƯƠNG (Nguyen 7/12/2026)

   MỘT bộ route cho CẢ SÁU bảng, không đẻ sáu cặp route giống nhau (CLAUDE.md §0.2):
       GET  /api/payroll/chotluong?nam&thang          trạng thái MỌI bảng lương của tháng
       POST /api/payroll/chotluong                    { nam, thang, loai } → chụp ảnh + chốt
       PUT  /api/payroll/chotluong/bochot             { nam, thang, loai, lyDo } → về Nháp

   🔴 Ảnh chụp lấy từ ĐÚNG hàm mà route GET của bảng đó đang dùng — bản đồ NGUON_BANG_LUONG dưới đây.
   Không chép lại công thức: số trên ảnh chụp không bao giờ lệch số màn hình vừa hiện, kể cả sau này
   sửa cách tính (MỘT NGHIỆP VỤ = MỘT LUỒNG).

   ⚠️ Bản đồ đặt Ở CUỐI FILE là CỐ Ý: nó gọi loadLuongKhoanMay / loadGiaCong / loadLuongTongHop…, mà
   mấy cái đó khai bằng `const … = require(...)` ở giữa file. Đặt bản đồ lên trên = TDZ lúc nạp module.
   Route chạy lúc có request, tức sau khi module nạp xong, nên để đây là an toàn tuyệt đối.
   ================================================================================================== */
const NGUON_BANG_LUONG = {
  [chotLuong.LOAI.KhoanMay]: async (pool, nam, thang) => {
    const rows = await loadLuongKhoanMay(pool, nam, thang, null);
    return { rows, tongHop: tongHopKhoanMay(rows) };
  },
  [chotLuong.LOAI.GCInThe]: async (pool, nam, thang) => {
    const gc = await loadGiaCong(pool, nam, thang);
    const it = await loadInThe(pool, nam, thang);
    return { giaCong: { rows: gc, tongHop: tongHopTheoNha(gc) }, inThe: { rows: it, tongHop: tongHopTheoNha(it) } };
  },
  [chotLuong.LOAI.LaDongGoi]: async (pool, nam, thang) => {
    const rows = await loadLuongLaDongGoi(pool, nam, thang);
    return { rows, tongHop: tongHopKhoanMay(rows) };
  },
  [chotLuong.LOAI.TraiVaiCat]: async (pool, nam, thang) => {
    const cfg = await getCauHinhLuongCat(pool);
    const soDo = await loadSoDoCat(pool, nam, thang, cfg.donGia);
    const nvRaw = await loadGioCongCat(pool, nam, thang);
    const th = tongHopLuongCat(soDo, nvRaw);
    await ganMaRapChoLenh(pool, th.theoDon);
    return Object.assign({ donGia: cfg.donGia, soDo }, th);
  },
  [chotLuong.LOAI.CTV]: async (pool, nam, thang) => {
    /* Gọi lại CHÍNH route GET /luongctv qua HTTP thì vòng vo; nó không tách thành hàm nên dựng lại
       bằng đúng hai hàm gốc (tinhLuongCTVTheoMaRap + maRapTheoDonCTV) — vẫn là một luồng, không có
       công thức thứ hai. */
    const tatCa = (await pool.request().query(`
      SELECT c.CongTacVienID, c.TenCTV, c.SDT, c.NganHang, c.DonGiaThietKe,
             d.DonHangID, d.MaDH, d.TenSanPham, d.MaSanPham, CONVERT(varchar(10), d.NgayDat, 23) AS NgayDat,
             ${COT_ANH_LENH('d')}
      FROM DonHangSanXuat d
      JOIN CongTacVien c ON c.CongTacVienID = d.CongTacVienID
      ORDER BY d.NgayDat, d.DonHangID`)).recordset;
    const kq = tinhLuongCTVTheoMaRap(tatCa, await maRapTheoDonCTV(pool));
    const kyNay = `${nam}-${String(thang).padStart(2, '0')}`;
    const rows = kq.tinh.filter(r => thangCua(r.NgayDat) === kyNay);
    const m = new Map();
    rows.forEach(r => {
      if (!m.has(r.CongTacVienID)) m.set(r.CongTacVienID, { CongTacVienID: r.CongTacVienID, TenCTV: r.TenCTV, SDT: r.SDT, NganHang: r.NganHang, DonGia: r.DonGia, SoMaRap: 0, SoLenh: 0, ThanhTien: 0, _lenh: new Set() });
      const o = m.get(r.CongTacVienID); o.SoMaRap += 1; o._lenh.add(r.DonHangID); o.ThanhTien += r.ThanhTien;
    });
    const tongHop = [...m.values()].map(o => { o.SoLenh = o._lenh.size; delete o._lenh; return o; });
    return {
      rows,
      trung: kq.trung.filter(r => thangCua(r.NgayDat) === kyNay),
      chuaCoMaRap: kq.chuaCoMaRap.filter(r => thangCua(r.NgayDat) === kyNay),
      tongHop, tong: tongHop.reduce((s, x) => s + x.ThanhTien, 0)
    };
  },
  [chotLuong.LOAI.TongHop]: async (pool, nam, thang) => {
    const d = await loadLuongTongHop(pool, nam, thang);
    const cfg = await getConfig(pool);
    return Object.assign({}, d, {
      ck: { taiKhoanCongTy: cfg.CKTaiKhoanCongTy || '', soThamChieu: cfg.CKSoThamChieu || '', dienGiai: cfg.CKDienGiai || '' }
    });
  }
};

router.get('/chotluong', requireAuth, requirePermission('PAYROLL', 'view'), async (req, res) => {
  try {
    const pool = await getPool();
    const nam = parseInt(req.query.nam, 10) || new Date().getFullYear();
    const thang = parseInt(req.query.thang, 10) || (new Date().getMonth() + 1);
    res.json({ success: true, data: { nam, thang, coCot: await chotLuong.coCot(pool), trangThai: await chotLuong.dsTrangThai(pool, nam, thang) } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

router.post('/chotluong', requireAuth, requirePermission('PAYROLL', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    const nam = parseInt(b.nam, 10), thang = parseInt(b.thang, 10), loai = String(b.loai || '');
    if (!nam || !thang) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng.' });
    const lam = NGUON_BANG_LUONG[loai];
    if (!lam) return res.status(400).json({ success: false, message: `Bảng lương "${loai}" không chốt được ở đây (lương công nhật dùng nút Chốt riêng của nó).` });
    /* Chụp SỐ ĐANG HIỆN bằng chính hàm của tab đó, rồi mới chốt. Lỗi lúc tính ⇒ KHÔNG chốt
       (thà không chốt còn hơn chốt một cái ảnh rỗng rồi tháng sau mở ra trắng bảng). */
    const data = await lam(pool, nam, thang);
    const h = await chotLuong.luuAnh(pool, nam, thang, loai, data, req.session.user.userId);
    res.json({ success: true, data: { nam, thang, loai, ten: chotLuong.tenLoai(loai), header: h } });
  } catch (err) {
    console.error(err);
    res.status(err && err.thieuCot ? 503 : 400).json({ success: false, message: err.message });
  }
});

router.put('/chotluong/bochot', requireAuth, requirePermission('PAYROLL', 'edit'), async (req, res) => {
  try {
    const pool = await getPool();
    const b = req.body || {};
    const nam = parseInt(b.nam, 10), thang = parseInt(b.thang, 10), loai = String(b.loai || '');
    if (!nam || !thang || !chotLuong.laLoaiHopLe(loai)) return res.status(400).json({ success: false, message: 'Thiếu năm/tháng/loại bảng lương.' });
    const h = await chotLuong.boChot(pool, nam, thang, loai, b.lyDo, req.session.user);
    res.json({ success: true, data: { nam, thang, loai, ten: chotLuong.tenLoai(loai), header: h } });
  } catch (err) { console.error(err); res.status(400).json({ success: false, message: err.message }); }
});

module.exports = router;
/* v10.42: lịch 00:15 ngày 1 hằng tháng báo "đã cộng phép tháng này" (utils/phepNam.js batDauLich) — khởi động từ đây,
   KHÔNG sửa server.js. Quỹ vẫn tự tính khi xem; lịch chỉ ghi log + thông báo. Chờ 10 giây cho pool CSDL sẵn sàng.
   KHÔNG đặt lịch khi tiến trình là bộ kiểm (kiem_*.js require payroll.js thật): node-cron giữ event loop ⇒ bộ kiểm chạy quá 10 giây sẽ treo. */
try {
  if (!/kiem_/i.test(String(process.argv[1] || ''))) {
    const henPhep = setTimeout(() => { try { phepNam.batDauLich(); } catch (e) { console.warn('[phep-nam] ' + e.message); } }, 10000);
    if (henPhep.unref) henPhep.unref();
  }
} catch (e) { console.warn('[phep-nam] không đặt được lịch: ' + (e && e.message)); }
/* v9.49: cho utils/lichChamCong.js dùng lại đúng hàm của nút "Kéo dữ liệu" + "Tổng hợp" — một nghiệp vụ,
   một luồng. Gắn lên router (export mặc định vẫn là router nên server.js không đổi). */
router.keoDuLieuMay = keoDuLieuMay;
router.tongHopChamCongThang = tongHopChamCongThang;
router.getCauHinhChamCongTuDong = getCauHinhChamCongTuDong;
/* v9.53: cho utils/bangLuongTuDong.js gọi đúng hàm của nút "Tính lương" khi có biến động. */
router.tinhBangLuongThang = tinhBangLuongThang;
/* v10.10: cho bộ tự kiểm chạy THẬT các hàm thuần của bảng lương tổng hợp / file CK Techcombank
   (chuẩn hoá tên ngân hàng · cảnh báo chuyển khoản · một dòng tám cột của file CK).
   v10.11: + tenHinhThuc (CK / TM / chưa khai). */
router.__kiemThu = Object.assign(router.__kiemThu || {}, { khoaNganHang, canhBaoCK, dongCKTechcombank, tenHinhThuc, tenThuHuong });
