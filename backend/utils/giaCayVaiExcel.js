/* ================================================================================================
   GIÁ CÂY VẢI TỪ EXCEL — xuất danh sách cây CHƯA CÓ ĐƠN GIÁ, đọc file đã điền, ghi lại      v10.06
   ------------------------------------------------------------------------------------------------
   Nguyen 24/11/2026: "Rà soát các cây vải còn chưa có giá tiền để xuất ra excel xong cập nhật lại"

   Luồng (Kho vải › Nhập kho › nút "Cây chưa có giá"):
       1) xuất Excel — mỗi dòng MỘT CÂY (khoá = Mã cây), có sẵn cột "Đơn giá điền vào" để trống
       2) kế toán điền giá vào cột đó — đơn vị theo cột "Giá tính theo" (đ/kg hay đ/m, của PHIẾU)
       3) tải file lên → XEM TRƯỚC (không ghi gì) → bấm Ghi

   Luật ghi — kế thừa nguyên bộ của CLI v8.76 (utils/gia_vai_phukien_excel.js, Nguyen đã chốt Q1–Q4):
     · KHÔNG BAO GIỜ ghi đè: cây đã có DonGiaNhap > 0 thì bỏ qua và báo. Muốn sửa giá đã có thì vào
       Sửa phiếu nhập — cố ý làm khó, vì đó là sửa số liệu đã chốt.
     · Giá dưới NGUONG_GIA_THAP (10.000) bị chặn vì nghi gõ thiếu số 0 — trừ khi người dùng tick
       "cho phép giá thấp".
     · 🔴 CÔNG NỢ NCC: nợ phải trả = SUM(số lượng × DonGiaNhap) của MỌI cây thuộc phiếu CÓ NCC_ID
       (routes/congno.js dùng bieuThucTienCay của utils/tienVaiNhap.js). Điền giá cho cây thuộc phiếu
       có NCC là nợ TĂNG NGAY, dù cây đang nằm im trong kho. Bản xem trước PHẢI in con số đó theo
       từng NCC trước khi cho ghi. Cây thuộc phiếu KHÔNG gắn NCC (tồn đầu kỳ nhập bằng CLI
       nhap_ton_vai_excel.js) thì không đụng công nợ.
     · Trước khi ghi: lưu giá cũ ra backend/backup/ (1 file .json + 1 file .sql hoàn tác).
     · Toàn bộ ghi trong MỘT transaction; câu UPDATE có thêm "AND ISNULL(DonGiaNhap,0) = 0" nên cây
       vừa được ai đó điền tay giữa lúc xem trước và lúc ghi cũng không bị đè.
     · Phí vận chuyển (PhiVanChuyenDonGia) KHÔNG đụng tới — v9.36: phí là cột riêng, không bao giờ
       cộng vào DonGiaNhap.

   Đơn vị giá đi theo PhieuNhapVai.DonViTinhGia (v7.62): phiếu 'Met' thì tiền = SoMet × giá, còn lại
   KGNhap × giá. File xuất ghi rõ đơn vị từng dòng để kế toán điền đúng; bản xem trước cảnh báo cây
   có số lượng ở đơn vị đó = 0 (giá nhân với 0 — gần như chắc chắn là khai nhầm đơn vị).

   Mọi hàm thuần (boDau, soThuc, doCot, phanLoai, taoWorkbook, docFileGia) KHÔNG đụng CSDL — bộ kiểm
   kiem_cay_vai_chua_gia_excel.js chạy thật chúng với dữ liệu giả.
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');          // đọc file người dùng tải lên (cùng thư viện với payroll/qlsx)
const ExcelJS = require('exceljs');    // xuất file (cùng thư viện với các nút Xuất Excel của Kho vải)
const { coCotDonViTinhGia, soLuongTinhTien, nhanDonVi } = require('./tienVaiNhap');
const { conHangSQL } = require('./tonVai');

/* Cùng ngưỡng với CLI v8.76: vải thấp nhất thực tế ~45.000 đ/kg; "210" cho 36 kg là thiếu số 0. */
const NGUONG_GIA_THAP = 10000;
const NHOM_HOP_LE = ['tatca', 'conton', 'concc', 'khongncc'];
const TEN_NHOM = {
  tatca: 'tất cả cây chưa có giá',
  conton: 'cây chưa có giá CÒN TỒN',
  concc: 'cây chưa có giá thuộc phiếu CÓ nhà cung cấp',
  khongncc: 'cây chưa có giá thuộc phiếu KHÔNG gắn nhà cung cấp'
};
const KHONG_NCC = '(không gắn NCC)';

// ---------------------------------------------------------------------------------- tiện ích
const so = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const fmtSo = (n) => Math.round(so(n)).toLocaleString('vi-VN');

/* Dải dấu tổ hợp U+0300..U+036F dựng bằng fromCharCode để file nguồn không chứa ký tự vô hình
   (ký tự tổ hợp đứng trần trong regex dễ bị trình soạn thảo chuẩn hoá mất). */
const DAU_TO_HOP = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g');
function boDau(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(DAU_TO_HOP, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

/* Chuỗi số kiểu Việt ("1.234,5") lẫn kiểu Anh ("1,234.5") đều đọc được; số thật trả nguyên. */
function soThuc(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'object') {              // ô công thức / rich text của thư viện đọc
    if (v.result != null) return soThuc(v.result);
    if (Array.isArray(v.richText)) return soThuc(v.richText.map(x => x.text).join(''));
    return null;
  }
  let t = String(v).replace(/[^\d.,-]/g, '').trim();
  if (!t) return null;
  const cham = t.lastIndexOf('.'), phay = t.lastIndexOf(',');
  if (cham >= 0 && phay >= 0) {
    if (phay > cham) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
  } else if (phay >= 0) {
    t = t.replace(',', '.');
  }
  const n = parseFloat(t);
  return isFinite(n) ? n : null;
}

// ------------------------------------------------------------- dò cột theo TÊN TIÊU ĐỀ
/* Thứ tự khai = thứ tự ưu tiên. Vòng 1 khớp CHÍNH XÁC, vòng 2 khớp "chứa" cho trường còn thiếu. */
const TU_DIEN_COT = {
  maCay: ['ma cay', 'macay', 'ma cay vai', 'ma cuon'],
  cayId: ['id cay', 'cayid', 'id'],
  donGia: ['don gia dien vao', 'don gia nhap', 'don gia moi', 'don gia', 'gia nhap', 'gia']
};
/* Cột KHÔNG BAO GIỜ được hiểu là cột giá/khoá. File xuất của chính chức năng này có "Giá tính theo"
   (kg/m) và "Giá gần nhất cùng mã vải" (tham khảo) — hai cột đó mà lọt vào `donGia` là ghi nhầm giá
   tham khảo cho cả nghìn cây. */
const COT_CAM = ['gan nhat', 'tham khao', 'tinh theo', 'gia ban', 'don gia ban', 'gia xuat', 'gia von',
                 'gia goc', 'thanh tien', 'so luong', 'ghi chu', 'ton kho', 'ton dau', 'ma pm', 'ma vai',
                 'ma loai', 'trang thai', 'ngay nhap', 'so phieu'];
const biCam = (k) => k === 'stt' || COT_CAM.some(t => k.includes(t));
const CHI_KHOP_CHINH_XAC = ['id', 'gia'];
const khopTuKhoa = (k, t, khopChua) =>
  CHI_KHOP_CHINH_XAC.includes(t) ? k === t
  : !khopChua ? k === t
  : (t.length < 5 ? k.startsWith(t) : (k.startsWith(t) || k.includes(t)));

/* Trả về map trường -> CHỈ SỐ cột (không phải tên: tên có thể trùng giữa 2 cột). */
function doCot(headers) {
  const map = {};
  const dung = new Set();
  const duyet = (khopChua) => headers.forEach((h, idx) => {
    const k = boDau(h);
    if (!k || dung.has(idx) || biCam(k)) return;
    for (const [truong, ds] of Object.entries(TU_DIEN_COT)) {
      if (map[truong] != null) continue;          // chỉ số 0 là hợp lệ — so với null, không dùng !
      if (ds.some(t => khopTuKhoa(k, t, khopChua))) { map[truong] = idx; dung.add(idx); return; }
    }
  });
  duyet(false);
  duyet(true);
  return map;
}

// ------------------------------------------------------------- đọc file người dùng tải lên
/* Tìm bảng trong file: dòng tiêu đề KHÔNG bắt buộc ở dòng 1 (người dùng hay chèn tiêu đề/ghi chú
   phía trên). Quét 30 dòng đầu của từng sheet, lấy dòng đầu tiên dò được CẢ cột Mã cây LẪN cột giá.
   blankrows: true — giữ dòng trống để số dòng báo ra khớp ĐÚNG số dòng trong Excel. */
function docFileGia(buffer) {
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const tieuDeThay = [];
  for (const ten of wb.SheetNames) {
    const ws = wb.Sheets[ten];
    if (!ws) continue;
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true, blankrows: true });
    for (let i = 0; i < Math.min(aoa.length, 30); i++) {
      const headers = (aoa[i] || []).map(x => (x == null ? '' : String(x).trim()));
      if (headers.filter(Boolean).length < 2) continue;
      if (!tieuDeThay.length) tieuDeThay.push(ten + ': ' + headers.filter(Boolean).map(h => '"' + h + '"').join(' | '));
      const cot = doCot(headers);
      if (cot.maCay == null || cot.donGia == null) continue;
      const dong = [];
      aoa.slice(i + 1).forEach((row, j) => {
        const r = row || [];
        const maCay = String(r[cot.maCay] == null ? '' : r[cot.maCay]).trim();
        const giaRaw = r[cot.donGia];
        const giaTrong = giaRaw == null || String(giaRaw).trim() === '';
        if (!maCay && giaTrong) return;                      // dòng trống
        const idRaw = cot.cayId != null ? r[cot.cayId] : null;
        const cayId = (idRaw == null || String(idRaw).trim() === '') ? null : Number(idRaw);
        dong.push({ dong: i + 2 + j, maCay, cayId: Number.isFinite(cayId) ? cayId : null,
                    gia: giaTrong ? null : soThuc(giaRaw), giaRaw, giaTrong });
      });
      return {
        sheet: ten, dongTieuDe: i + 1, cot, dong,
        tenCot: { maCay: headers[cot.maCay], donGia: headers[cot.donGia],
                  cayId: cot.cayId != null ? headers[cot.cayId] : null }
      };
    }
  }
  /* In ra tiêu đề THẬT thấy trong file — không có dòng này thì người dùng không biết phải sửa tên
     cột thành gì. */
  const loi = new Error('Không dò được bảng trong file: cần một cột "Mã cây" và một cột "Đơn giá điền vào" '
    + '(hoặc "Đơn giá"). Tiêu đề thấy trong file: ' + (tieuDeThay[0] || '(không thấy dòng tiêu đề nào)'));
  loi.khongDoDuoc = true;
  throw loi;
}

// ------------------------------------------------------------- phân loại từng dòng
/* `dongFile` = kết quả docFileGia().dong; `mapCay` = Map(mã cây thường -> dòng VaiCay đọc từ CSDL
   bằng layCayTheoMa). Hàm thuần — bộ kiểm chạy thật với map giả. */
function phanLoai(dongFile, mapCay, opts) {
  const choGiaThap = !!(opts && opts.choGiaThap);
  const seGhi = [], boQua = [], loi = [];
  const khoaCua = (d) => String(d.maCay || '').trim().toLowerCase();

  /* Cùng một mã cây xuất hiện nhiều dòng với GIÁ KHÁC NHAU ⇒ không đoán, bắt sửa file. Cùng giá thì
     ghi một lần, dòng sau báo "trùng". */
  const nhomTheoMa = new Map();
  dongFile.forEach(d => {
    const k = khoaCua(d);
    if (!k || d.giaTrong || d.gia == null) return;
    if (!nhomTheoMa.has(k)) nhomTheoMa.set(k, []);
    nhomTheoMa.get(k).push(d);
  });
  const maXungDot = new Set();
  nhomTheoMa.forEach((ds, k) => {
    if (new Set(ds.map(d => Math.round(d.gia * 100))).size > 1) maXungDot.add(k);
  });

  const daGhi = new Map();
  dongFile.forEach(d => {
    const khoa = khoaCua(d);
    const goc = { dong: d.dong, maCay: d.maCay };
    if (!khoa) { loi.push({ ...goc, lyDo: 'Thiếu mã cây' }); return; }
    if (d.giaTrong) { boQua.push({ ...goc, loai: 'chuaDien', lyDo: 'Chưa điền giá' }); return; }
    if (d.gia == null || !(d.gia > 0)) {
      loi.push({ ...goc, lyDo: 'Đơn giá không hợp lệ: "' + String(d.giaRaw) + '"' }); return;
    }
    if (d.gia < NGUONG_GIA_THAP && !choGiaThap) {
      loi.push({ ...goc, lyDo: 'Đơn giá ' + fmtSo(d.gia) + ' quá thấp (dưới ' + fmtSo(NGUONG_GIA_THAP)
        + ') — nghi gõ thiếu số 0. Sửa file, hoặc tick "Cho phép giá dưới ' + fmtSo(NGUONG_GIA_THAP) + '" nếu giá này đúng thật' });
      return;
    }
    if (maXungDot.has(khoa)) {
      const cacDong = nhomTheoMa.get(khoa).map(x => 'dòng ' + x.dong + ' = ' + fmtSo(x.gia)).join(', ');
      loi.push({ ...goc, lyDo: 'Mã cây xuất hiện nhiều lần với giá KHÁC nhau (' + cacDong + ') — sửa file còn một dòng' });
      return;
    }
    const cay = mapCay.get(khoa);
    if (!cay) { loi.push({ ...goc, lyDo: 'Không có cây này trong kho (mã cây sai, hoặc cây đã bị xóa)' }); return; }
    if (d.cayId != null && Number(d.cayId) !== Number(cay.CayID)) {
      loi.push({ ...goc, lyDo: 'Cột ID cây (' + d.cayId + ') không khớp mã cây (ID thật ' + cay.CayID + ') — file bị xáo dòng?' });
      return;
    }
    const truoc = daGhi.get(khoa);
    if (truoc) { boQua.push({ ...goc, loai: 'trung', lyDo: 'Trùng dòng ' + truoc + ' (cùng giá) — chỉ ghi một lần' }); return; }
    daGhi.set(khoa, d.dong);
    if (so(cay.DonGiaNhap) > 0) {
      boQua.push({ ...goc, loai: 'daCoGia', giaCu: so(cay.DonGiaNhap), lyDo: 'Đã có giá ' + fmtSo(cay.DonGiaNhap) + ' — không ghi đè' });
      return;
    }
    const gia = Math.round(d.gia * 100) / 100;
    const donVi = nhanDonVi(cay.DonViTinhGia);
    const soLuong = soLuongTinhTien(cay, cay.DonViTinhGia);
    seGhi.push({
      dong: d.dong, CayID: Number(cay.CayID), MaCay: cay.MaCay, MaVai: cay.MaVai || '',
      TenLoaiVai: cay.TenLoaiVai || '', TenMau: cay.TenMau || '', PhieuNhapID: cay.PhieuNhapID,
      NCC_ID: cay.NCC_ID == null ? null : Number(cay.NCC_ID), TenNCC: cay.TenNCC || '',
      giaCu: cay.DonGiaNhap == null ? null : so(cay.DonGiaNhap),
      gia, donVi, soLuong, thanhTien: Math.round(soLuong * gia),
      canhBao: soLuong > 0 ? '' : ('Số ' + (donVi === 'm' ? 'mét' : 'kg') + ' của cây = 0 ⇒ thành tiền 0 '
        + '(phiếu tính giá theo ' + donVi + ' mà cây không có số ở đơn vị đó — khai nhầm đơn vị?)')
    });
  });

  const theoNCC = new Map();
  seGhi.forEach(x => {
    if (x.NCC_ID == null) return;
    const t = theoNCC.get(x.NCC_ID) || { NCC_ID: x.NCC_ID, TenNCC: x.TenNCC, soCay: 0, tien: 0 };
    t.soCay++; t.tien += x.thanhTien;
    theoNCC.set(x.NCC_ID, t);
  });
  const khongNCC = seGhi.filter(x => x.NCC_ID == null);
  const tongHop = {
    soDongFile: dongFile.length,
    soGhi: seGhi.length,
    soChuaDien: boQua.filter(x => x.loai === 'chuaDien').length,
    soDaCoGia: boQua.filter(x => x.loai === 'daCoGia').length,
    soTrung: boQua.filter(x => x.loai === 'trung').length,
    soLoi: loi.length,
    soCanhBao: seGhi.filter(x => x.canhBao).length,
    soCayCoNCC: seGhi.length - khongNCC.length,
    tienTangCongNo: [...theoNCC.values()].reduce((s, t) => s + t.tien, 0),
    soCayKhongNCC: khongNCC.length,
    tienKhongNCC: khongNCC.reduce((s, x) => s + x.thanhTien, 0),
    theoNCC: [...theoNCC.values()].sort((a, b) => b.tien - a.tien)
  };
  return { seGhi, boQua, loi, tongHop };
}

// ------------------------------------------------------------- CSDL: danh sách cây chưa giá
function tenNhom(nhom) { return TEN_NHOM[NHOM_HOP_LE.includes(nhom) ? nhom : 'tatca']; }

async function dsCayChuaGia(pool, sql, nhom) {
  const n = NHOM_HOP_LE.includes(nhom) ? nhom : 'tatca';
  const coDVT = await coCotDonViTinhGia(pool);
  const dvt = (bd) => coDVT ? `ISNULL(${bd}.DonViTinhGia, N'Kg')` : `CAST(N'Kg' AS NVARCHAR(10))`;
  const dk = n === 'conton' ? ` AND ${conHangSQL('t')}`
    : n === 'concc' ? ' AND pn.NCC_ID IS NOT NULL'
    : n === 'khongncc' ? ' AND pn.NCC_ID IS NULL' : '';
  /* tk = giá GẦN NHẤT của một cây CÙNG MÃ VẢI (cùng loại + màu) đã có giá — chỉ để tham khảo khi
     điền; đơn vị của giá đó là của PHIẾU chứa cây đó, có thể khác đơn vị dòng này nên in kèm. */
  return (await pool.request().query(`
    SELECT vc.CayID, vc.MaCay, dv.MaVai, lv.TenLoaiVai, ms.TenMau,
           vc.PhieuNhapID, vc.NgayNhap, pn.NCC_ID, ncc.TenNCC,
           ${dvt('pn')} AS DonViTinhGia,
           vc.KGNhap, vc.SoMet, vc.TrangThai,
           ISNULL(t.KGCon, 0) AS KGCon, ISNULL(t.MetCon, 0) AS MetCon,
           tk.DonGiaNhap AS GiaThamKhao, tk.DonViTinhGia AS DVTThamKhao,
           tk.NgayNhap AS NgayThamKhao, tk.PhieuNhapID AS PhieuThamKhao
    FROM VaiCay vc
    JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
    LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
    LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
    LEFT JOIN PhieuNhapVai pn ON pn.PhieuNhapID = vc.PhieuNhapID
    LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = pn.NCC_ID
    LEFT JOIN vw_TonCayVai t ON t.CayID = vc.CayID
    OUTER APPLY (
      SELECT TOP 1 v2.DonGiaNhap, v2.NgayNhap, v2.PhieuNhapID, ${dvt('p2')} AS DonViTinhGia
      FROM VaiCay v2
      LEFT JOIN PhieuNhapVai p2 ON p2.PhieuNhapID = v2.PhieuNhapID
      WHERE v2.VaiID = vc.VaiID AND ISNULL(v2.DonGiaNhap, 0) > 0
      ORDER BY v2.NgayNhap DESC, v2.CayID DESC) tk
    WHERE ISNULL(vc.DonGiaNhap, 0) = 0${dk}
    ORDER BY ISNULL(ncc.TenNCC, N''), vc.PhieuNhapID, vc.MaCay`)).recordset;
}

/* Tóm tắt cho đầu màn hình: bao nhiêu cây, bao nhiêu thuộc phiếu có NCC (điền giá = tăng nợ). */
function tongHopCayChuaGia(rows) {
  const r = { tong: rows.length, coNCC: 0, khongNCC: 0, conTon: 0, theoNCC: [] };
  const m = new Map();
  rows.forEach(x => {
    if (x.NCC_ID == null) r.khongNCC++; else r.coNCC++;
    if (so(x.KGCon) > 0 || so(x.MetCon) > 0) r.conTon++;
    const ten = x.NCC_ID == null ? KHONG_NCC : (x.TenNCC || ('NCC #' + x.NCC_ID));
    m.set(ten, (m.get(ten) || 0) + 1);
  });
  r.theoNCC = [...m.entries()].map(([TenNCC, soCay]) => ({ TenNCC, soCay })).sort((a, b) => b.soCay - a.soCay);
  return r;
}

// ------------------------------------------------------------- CSDL: tra cây theo mã (file tải lên)
async function layCayTheoMa(pool, sql, dsMa) {
  const kq = new Map();
  const ds = [...new Set((dsMa || []).map(m => String(m || '').trim().toLowerCase()).filter(Boolean))];
  if (!ds.length) return kq;
  const coDVT = await coCotDonViTinhGia(pool);
  const dvt = coDVT ? `ISNULL(pn.DonViTinhGia, N'Kg')` : `CAST(N'Kg' AS NVARCHAR(10))`;
  for (let i = 0; i < ds.length; i += 400) {          // mssql giới hạn ~2100 tham số / câu
    const phan = ds.slice(i, i + 400);
    const rq = pool.request();
    phan.forEach((m, k) => rq.input('m' + k, sql.NVarChar(200), m));
    const rs = (await rq.query(`
      SELECT vc.CayID, vc.MaCay, vc.DonGiaNhap, vc.KGNhap, vc.SoMet, vc.TrangThai, vc.PhieuNhapID,
             pn.NCC_ID, ncc.TenNCC, ${dvt} AS DonViTinhGia, dv.MaVai, lv.TenLoaiVai, ms.TenMau
      FROM VaiCay vc
      JOIN DanhMucVai dv ON dv.VaiID = vc.VaiID
      LEFT JOIN LoaiVai lv ON lv.LoaiVaiID = dv.LoaiVaiID
      LEFT JOIN MauSac ms ON ms.MauSacID = dv.MauSacID
      LEFT JOIN PhieuNhapVai pn ON pn.PhieuNhapID = vc.PhieuNhapID
      LEFT JOIN NhaCungCap ncc ON ncc.NCC_ID = pn.NCC_ID
      WHERE LOWER(LTRIM(RTRIM(vc.MaCay))) IN (${phan.map((_, k) => '@m' + k).join(',')})`)).recordset;
    rs.forEach(r => kq.set(String(r.MaCay).trim().toLowerCase(), r));
  }
  return kq;
}

// ------------------------------------------------------------- xuất Excel
function soPhieu(id) { return id == null ? '' : 'NKV-' + String(id).padStart(5, '0'); }
function ngayVN(d) {
  if (!d) return '';
  const x = d instanceof Date ? d : new Date(d);
  if (isNaN(x.getTime())) return '';
  return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear();
}
function chuThamKhao(r) {
  if (!(so(r.GiaThamKhao) > 0)) return '';
  return fmtSo(r.GiaThamKhao) + ' đ/' + nhanDonVi(r.DVTThamKhao)
    + ' (' + soPhieu(r.PhieuThamKhao) + (r.NgayThamKhao ? ', ' + ngayVN(r.NgayThamKhao) : '') + ')';
}
function tenFileXuat(nhom) {
  const d = new Date();
  const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  return 'cay_vai_chua_gia_' + (NHOM_HOP_LE.includes(nhom) ? nhom : 'tatca') + '_' + stamp + '.xlsx';
}

/* Cột "Đơn giá điền vào" tô vàng, dòng tiêu đề đóng băng. Tên cột là thứ docFileGia() dò lại, đổi
   tên là phải đổi TU_DIEN_COT — bộ kiểm làm vòng xuất → đọc để khoá chuyện này. */
function taoWorkbookCayChuaGia(rows, opts) {
  const nhom = opts && opts.nhom;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Cay chua gia');
  ws.columns = [
    { header: 'ID cây', key: 'CayID', width: 9 },
    { header: 'Mã cây', key: 'MaCay', width: 26 },
    { header: 'Mã vải', key: 'MaVai', width: 18 },
    { header: 'Loại vải', key: 'TenLoaiVai', width: 22 },
    { header: 'Màu', key: 'TenMau', width: 16 },
    { header: 'Số phiếu nhập', key: 'SoPhieu', width: 13 },
    { header: 'Ngày nhập', key: 'NgayNhap', width: 12 },
    { header: 'Nhà cung cấp', key: 'TenNCC', width: 26 },
    { header: 'Giá tính theo', key: 'DonVi', width: 12 },
    { header: 'KG nhập', key: 'KGNhap', width: 10 },
    { header: 'Số mét', key: 'SoMet', width: 10 },
    { header: 'Trạng thái', key: 'TrangThai', width: 12 },
    { header: 'Giá gần nhất cùng mã vải', key: 'ThamKhao', width: 36 },
    { header: 'Đơn giá điền vào', key: 'DonGia', width: 18, style: { numFmt: '#,##0' } },
    { header: 'Ghi chú', key: 'GhiChu', width: 24 }
  ];
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).getCell('DonGia').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE699' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  (rows || []).forEach(r => {
    const dong = ws.addRow({
      CayID: r.CayID, MaCay: r.MaCay, MaVai: r.MaVai || '', TenLoaiVai: r.TenLoaiVai || '', TenMau: r.TenMau || '',
      SoPhieu: soPhieu(r.PhieuNhapID), NgayNhap: ngayVN(r.NgayNhap),
      TenNCC: r.NCC_ID == null ? KHONG_NCC : (r.TenNCC || ''),
      DonVi: 'đ/' + nhanDonVi(r.DonViTinhGia),
      KGNhap: r.KGNhap == null ? null : so(r.KGNhap), SoMet: r.SoMet == null ? null : so(r.SoMet),
      TrangThai: r.TrangThai || '', ThamKhao: chuThamKhao(r), DonGia: null, GhiChu: null
    });
    dong.getCell('DonGia').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
  });

  const hd = wb.addWorksheet('Huong dan');
  hd.getColumn(1).width = 120;
  [
    'CÁCH ĐIỀN GIÁ CHO CÂY VẢI CHƯA CÓ ĐƠN GIÁ  (' + tenNhom(nhom) + ', xuất ngày ' + ngayVN(new Date()) + ')',
    '',
    '1. Điền đơn giá vào cột "Đơn giá điền vào" (ô vàng) ở sheet "Cay chua gia". Chỉ gõ SỐ, ví dụ 85000.',
    '2. Đơn vị của giá là cột "Giá tính theo": đ/kg thì tiền = KG nhập × giá; đ/m thì tiền = Số mét × giá (theo phiếu nhập).',
    '3. Dòng nào để trống giá thì KHÔNG bị đụng tới. Có thể điền một phần rồi tải lên, lần sau điền tiếp.',
    '4. KHÔNG đổi cột "Mã cây" và "ID cây" — phần mềm khớp theo hai cột đó. Có thể xóa bớt dòng, sắp xếp lại tuỳ ý.',
    '5. Cột "Giá gần nhất cùng mã vải" chỉ để tham khảo (giá của cây cùng loại + màu đã có giá, kèm đơn vị của phiếu đó).',
    '6. Tải file lên ở Kho vải › Nhập kho › "Cây chưa có giá" › "Tải file đã điền giá lên": phần mềm cho XEM TRƯỚC, chưa ghi gì.',
    '7. Cây đã có giá trong phần mềm sẽ KHÔNG bị ghi đè (muốn sửa thì vào Sửa phiếu nhập).',
    '8. Giá dưới ' + fmtSo(NGUONG_GIA_THAP) + ' bị chặn vì nghi gõ thiếu số 0 — nếu đúng thật thì tick "Cho phép giá dưới ' + fmtSo(NGUONG_GIA_THAP) + '" khi tải lên.',
    '9. LƯU Ý CÔNG NỢ: cây thuộc phiếu nhập CÓ nhà cung cấp mà điền giá thì công nợ phải trả NCC đó TĂNG đúng số tiền (bản xem trước sẽ in số này). Cây "(không gắn NCC)" không đụng công nợ.'
  ].forEach((t, i) => { const c = hd.getCell(i + 1, 1); c.value = t; if (i === 0) c.font = { bold: true }; c.alignment = { wrapText: true, vertical: 'top' }; });
  return wb;
}

// ------------------------------------------------------------- ghi thật
function luuBackup(seGhi, thongTin) {
  const thuMuc = (thongTin && thongTin.thuMucBackup) || path.join(__dirname, '..', 'backup');
  if (!fs.existsSync(thuMuc)) fs.mkdirSync(thuMuc, { recursive: true });
  const d = new Date();
  const dau = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    + `_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
  const fJson = path.join(thuMuc, `gia_cay_truoc_khi_sua_${dau}.json`);
  const fSql = path.join(thuMuc, `hoan_tac_gia_cay_${dau}.sql`);
  fs.writeFileSync(fJson, JSON.stringify({
    thoiGian: d.toISOString(), nguoiDung: (thongTin && thongTin.nguoiDung) || '', file: (thongTin && thongTin.tenFile) || '',
    cay: seGhi.map(x => ({ CayID: x.CayID, MaCay: x.MaCay, DonGiaNhapCu: x.giaCu, GiaMoi: x.gia }))
  }, null, 2), 'utf8');
  const lo = (arr, n) => { const o = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; };
  const dongSql = ['-- HOAN TAC lan dien gia cay vai tu Excel ' + d.toISOString(), '-- Chay TOAN BO file nay de tra gia ve nhu truoc (NULL / 0 nhu cu).', ''];
  [[seGhi.filter(x => x.giaCu == null).map(x => x.CayID), 'NULL'],
   [seGhi.filter(x => x.giaCu != null).map(x => x.CayID), '0']
  ].forEach(([ids, gt]) => lo(ids, 500).forEach(p => dongSql.push(`UPDATE VaiCay SET DonGiaNhap = ${gt} WHERE CayID IN (${p.join(',')});`)));
  fs.writeFileSync(fSql, dongSql.join('\n'), 'utf8');
  return { json: fJson, sql: fSql };
}

/* `sql` = module mssql (có Transaction/Request/Decimal) — truyền vào để bộ kiểm thay bằng bản giả.
   Chỉ SET DonGiaNhap. Không đụng PhiVanChuyenDonGia, KGNhap, SoMet hay bất kỳ cột nào khác. */
async function ghiGia(pool, sql, seGhi, thongTin) {
  const ds = (seGhi || []).filter(x => Number.isInteger(Number(x.CayID)) && so(x.gia) > 0);
  if (!ds.length) return { daGhi: 0, lech: false, backup: null };
  const backup = luuBackup(ds, thongTin);
  const theoGia = new Map();
  ds.forEach(x => {
    const k = so(x.gia).toFixed(2);
    if (!theoGia.has(k)) theoGia.set(k, []);
    theoGia.get(k).push(Number(x.CayID));
  });
  const tran = new sql.Transaction(pool);
  await tran.begin();
  let daGhi = 0;
  try {
    for (const [k, ids] of theoGia) {
      for (let i = 0; i < ids.length; i += 500) {
        const phan = ids.slice(i, i + 500);
        const kq = await new sql.Request(tran).input('g', sql.Decimal(14, 2), Number(k))
          .query(`UPDATE VaiCay SET DonGiaNhap = @g WHERE CayID IN (${phan.join(',')}) AND ISNULL(DonGiaNhap, 0) = 0`);
        daGhi += (kq && kq.rowsAffected && kq.rowsAffected[0]) || 0;
      }
    }
    await tran.commit();
  } catch (e) {
    try { await tran.rollback(); } catch (e2) { /* đã hỏng kết nối thì rollback cũng ném — giữ lỗi gốc */ }
    throw e;
  }
  return { daGhi, lech: daGhi !== ds.length, backup };
}

module.exports = {
  NGUONG_GIA_THAP, NHOM_HOP_LE, KHONG_NCC, tenNhom, tenFileXuat,
  boDau, soThuc, doCot, docFileGia, phanLoai,
  dsCayChuaGia, tongHopCayChuaGia, layCayTheoMa, taoWorkbookCayChuaGia, luuBackup, ghiGia
};
