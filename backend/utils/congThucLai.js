/* ================================================================================================
   TIỀN LÃI CỦA MỘT KỲ VAY — CÔNG THỨC DO NGƯỜI DÙNG GÕ                              v11.07

   Nguyen 22/12/2026: *"tôi có khoản vay ngân hàng cần có báo hẹn đến kỳ trả lãi và trả gốc"*,
   *"và tính tiền lãi hàng tháng phải nộp luôn"*, chốt: *"lãi cố định từng khoản vay. bạn để công
   thức tính lãi tự gõ."*

   ================================================================================================
   🔴 VÌ SAO KHÔNG DÙNG eval() / new Function()
   ================================================================================================
   Công thức là chuỗi NGƯỜI DÙNG GÕ và được LƯU XUỐNG CSDL. Đưa chuỗi đó cho eval là bất kỳ ai sửa
   được khoản vay cũng chạy được mã tuỳ ý TRÊN MÁY CHỦ — đọc `.env`, đọc CSDL, gọi ra ngoài. Không
   có cách nào vá lại sau.
   Thay vào đó: tự tách token → shunting-yard → tính. Chỉ chấp nhận SỐ, bốn phép tính, ngoặc, và
   một danh sách TÊN BIẾN ĐÓNG. Tên lạ thì BÁO LỖI NÓI RÕ tên nào sai, không âm thầm coi là 0 —
   coi là 0 nghĩa là tiền lãi ra 0 mà không ai biết vì sao.

   ================================================================================================
   🔴 SỐ NÀY LÀ SỐ DỰ TÍNH, KHÔNG PHẢI SỐ NGÂN HÀNG BÁO
   ================================================================================================
   Ngân hàng có quy ước ngày riêng (thực tế/365 hay 30/360), ngày chốt lãi riêng, có khi làm tròn
   khác. Lệch vài chục nghìn là bình thường. Vì vậy mỗi kỳ có HAI cột:
       LaiDuTinh  — hàm này tính ra, để NHẮC và lên kế hoạch dòng tiền
       LaiThucTe  — số ngân hàng báo, người dùng gõ vào; CÓ thì nó THẮNG
   Chỗ nào ghi vào sổ quỹ / chi phí thì lấy `laiPhaiTra()` — hàm đó ưu tiên số thực tế.
   (Cùng một bài học với v10.76: số chảy vào ghi dữ liệu phải là số THẬT, không phải số máy ước.)
   ================================================================================================ */
'use strict';

/* Tên biến dùng được trong công thức. ĐÓNG — thêm tên mới phải sửa ở đây và nói cho màn hình biết. */
const BIEN = {
  DuNo: 'Dư nợ gốc đầu kỳ (đồng)',
  SoTienVay: 'Số tiền vay ban đầu (đồng)',
  LaiSuat: 'Lãi suất năm, gõ theo % (ví dụ 9.5)',
  SoNgay: 'Số ngày thực tế của kỳ này',
  SoThang: 'Số tháng của kỳ này (thường là 1)'
};
const CONG_THUC_MAC_DINH = 'DuNo * LaiSuat / 100 / 365 * SoNgay';

const so = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const lam2 = (v) => Math.round(so(v) * 100) / 100;
/* 🔴 v11.25 — TIỀN VIỆT KHÔNG CÓ XU. Nguyen thấy phiếu chi "1.015.780.821,91 đ": lịch tính lãi tới 2
   số lẻ rồi cộng thẳng vào phiếu. Mọi con số TIỀN ra khỏi file này (lãi kỳ, gốc kỳ, dư nợ, số phải
   trả) đều làm tròn về ĐỒNG — y như ngân hàng tính từng kỳ. Tổng 12 kỳ có thể lệch vài đồng so với
   phép nhân một lần (1 tỷ × 9,5% = 95.000.000 ⇒ 94.999.998): đó là đúng, không phải lỗi.
   `lam2` chỉ còn dùng cho PHẦN TRĂM (tỷ lệ), không dùng cho tiền. */
const lamDong = (v) => Math.round(so(v));

/* ------------------------------------------------------------------------------------------------
   Tách token. Chỉ ra: số (có thể có phần thập phân), tên biến, 4 phép tính, ngoặc.
   Ký tự lạ ⇒ ném lỗi NÓI RÕ ký tự nào, ở vị trí nào.
   ------------------------------------------------------------------------------------------------ */
function tachToken(ct) {
  const s = String(ct == null ? '' : ct);
  const ra = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
    if (c >= '0' && c <= '9') {
      let j = i;
      while (j < s.length && ((s[j] >= '0' && s[j] <= '9') || s[j] === '.')) j++;
      const chuoi = s.slice(i, j);
      if ((chuoi.match(/\./g) || []).length > 1) throw new Error('Số "' + chuoi + '" có nhiều hơn một dấu chấm thập phân.');
      ra.push({ loai: 'so', gt: Number(chuoi) });
      i = j; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
      const ten = s.slice(i, j);
      if (!Object.prototype.hasOwnProperty.call(BIEN, ten)) {
        throw new Error('Không có biến tên "' + ten + '". Dùng được: ' + Object.keys(BIEN).join(', ') + '.');
      }
      ra.push({ loai: 'bien', ten });
      i = j; continue;
    }
    if ('+-*/()'.indexOf(c) >= 0) { ra.push({ loai: c === '(' || c === ')' ? 'ngoac' : 'phep', gt: c }); i++; continue; }
    throw new Error('Công thức có ký tự không dùng được: "' + c + '" (vị trí ' + (i + 1) + '). Chỉ dùng số, tên biến, + - * / và ngoặc đơn.');
  }
  if (!ra.length) throw new Error('Công thức trống.');
  return ra;
}

/* Shunting-yard: hạ tầng → RPN. Dấu trừ ĐƠN (ví dụ "-DuNo") đổi thành "0 - DuNo" để khỏi phải
   xử lý toán tử một ngôi riêng — ít nhánh hơn thì ít chỗ sai hơn. */
function sangRPN(tokens) {
  const uuTien = { '+': 1, '-': 1, '*': 2, '/': 2 };
  const ra = [], ngan = [];
  let truoc = null;   // token liền trước, để nhận ra dấu trừ đơn
  for (const t of tokens) {
    if (t.loai === 'so' || t.loai === 'bien') { ra.push(t); truoc = t; continue; }
    if (t.loai === 'phep') {
      const donNgoi = (t.gt === '-' || t.gt === '+')
        && (truoc === null || truoc.loai === 'phep' || (truoc.loai === 'ngoac' && truoc.gt === '('));
      if (donNgoi) ra.push({ loai: 'so', gt: 0 });
      while (ngan.length) {
        const d = ngan[ngan.length - 1];
        if (d.loai === 'phep' && uuTien[d.gt] >= uuTien[t.gt]) ra.push(ngan.pop()); else break;
      }
      ngan.push(t); truoc = t; continue;
    }
    if (t.gt === '(') { ngan.push(t); truoc = t; continue; }
    /* ')' */
    let thay = false;
    while (ngan.length) { const d = ngan.pop(); if (d.loai === 'ngoac' && d.gt === '(') { thay = true; break; } ra.push(d); }
    if (!thay) throw new Error('Công thức thừa dấu ngoặc đóng ")".');
    truoc = t;
  }
  while (ngan.length) {
    const d = ngan.pop();
    if (d.loai === 'ngoac') throw new Error('Công thức thiếu dấu ngoặc đóng ")".');
    ra.push(d);
  }
  return ra;
}

function tinhRPN(rpn, bien) {
  const st = [];
  for (const t of rpn) {
    if (t.loai === 'so') { st.push(t.gt); continue; }
    if (t.loai === 'bien') { st.push(so(bien[t.ten])); continue; }
    const b = st.pop(), a = st.pop();
    if (a === undefined || b === undefined) throw new Error('Công thức sai cú pháp (thiếu số quanh dấu "' + t.gt + '").');
    if (t.gt === '+') st.push(a + b);
    else if (t.gt === '-') st.push(a - b);
    else if (t.gt === '*') st.push(a * b);
    else {
      if (b === 0) throw new Error('Công thức chia cho 0.');
      st.push(a / b);
    }
  }
  if (st.length !== 1) throw new Error('Công thức sai cú pháp.');
  const kq = st[0];
  if (!isFinite(kq)) throw new Error('Công thức ra số không hợp lệ.');
  return kq;
}

/* Kiểm công thức NGAY LÚC NGƯỜI DÙNG GÕ — trả { ok, loi, thu } với `thu` là số tính thử trên một bộ
   giá trị mẫu, để người gõ nhìn thấy ngay công thức của mình ra số cỡ nào. */
function kiemCongThuc(ct, mau) {
  try {
    const rpn = sangRPN(tachToken(ct));
    const m = Object.assign({ DuNo: 1000000000, SoTienVay: 1000000000, LaiSuat: 9.5, SoNgay: 31, SoThang: 1 }, mau || {});
    return { ok: true, loi: '', thu: lam2(tinhRPN(rpn, m)) };
  } catch (e) { return { ok: false, loi: e.message, thu: null }; }
}

/* Tính tiền lãi một kỳ. `ct` trống ⇒ dùng công thức mặc định (không im lặng trả 0). */
function tinhLai(ct, bien) {
  const chuoi = String(ct == null ? '' : ct).trim() || CONG_THUC_MAC_DINH;
  return lamDong(tinhRPN(sangRPN(tachToken(chuoi)), bien || {}));
}

/* 🔴 MỘT CỬA cho câu hỏi "kỳ này phải nộp bao nhiêu tiền lãi": số THỰC TẾ ngân hàng báo thắng số
   dự tính. Mọi nơi ghi sổ quỹ / chi phí phải gọi hàm này, đừng đọc thẳng cột nào. */
function laiPhaiTra(ky) {
  const thuc = ky && ky.LaiThucTe;
  return (thuc != null && String(thuc) !== '') ? lamDong(thuc) : lamDong(ky && ky.LaiDuTinh);
}
function gocPhaiTra(ky) {
  const thuc = ky && ky.GocThucTe;
  return (thuc != null && String(thuc) !== '') ? lamDong(thuc) : lamDong(ky && ky.GocPhaiTra);
}
/* ------------------------------------------------------------------------------------------------
   🔴 v11.24 — "XONG" = ĐÃ TRẢ **HOẶC** KHÔNG CÓ GÌ PHẢI TRẢ   (Nguyen 22/12/2026: *"trạng thái vẫn
   đang vay"* dù đã trả hết).
   Gốc trả cuối kỳ ⇒ mọi kỳ trước có GocPhaiTra = 0. Đòi "DaTraGoc = 1" ở những kỳ đó là đòi trả một
   khoản không tồn tại ⇒ khoản vay KHÔNG BAO GIỜ tất toán, "kỳ tới hạn" cứ chỉ vào kỳ 1 "lãi 0".
   Ba hàm này là ĐỊNH NGHĨA DUY NHẤT của "kỳ xong": trạng thái khoản vay, kỳ tới hạn, bảng kỳ trên
   màn hình, phiếu chi trả nợ, nhắc hẹn — tất cả hỏi ở đây, không ai tự so DaTraLai/DaTraGoc nữa.
   ------------------------------------------------------------------------------------------------ */
function laiXong(ky) { return Number(ky && ky.DaTraLai) === 1 || !(laiPhaiTra(ky) > 0); }
function gocXong(ky) { return Number(ky && ky.DaTraGoc) === 1 || !(gocPhaiTra(ky) > 0); }
function kyXong(ky) { return laiXong(ky) && gocXong(ky); }

/* ------------------------------------------------------------------------------------------------
   SINH LỊCH TRẢ NỢ.
   `kieuTraGoc`:
     'cuoiky'  — trả gốc MỘT LẦN vào ngày đáo hạn (vay vốn lưu động hay dùng kiểu này) — MẶC ĐỊNH
     'chiadeu' — chia đều gốc cho các kỳ
   Mỗi kỳ: ngày đến hạn, dư nợ đầu kỳ, số ngày thực tế kể từ mốc trước, lãi dự tính, gốc phải trả.

   ⚠️ NGÀY: nhận và trả chuỗi 'YYYY-MM-DD', tính bằng Date.UTC. KHÔNG đưa chuỗi cho new Date() tự
   đoán — '2026-1-5' parse theo giờ máy còn '2026-01-05' parse theo UTC, trộn hai kiểu là lệch ngày
   (bài học đã ghi trong routes/congno.js).
   ⚠️ Ngày trả trong tháng > số ngày của tháng đó (31 vào tháng 2) ⇒ lùi về NGÀY CUỐI THÁNG.
   ------------------------------------------------------------------------------------------------ */
function tachNgay(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}
function utc(y, m, d) { return Date.UTC(y, m - 1, d); }
function chuoiNgay(ms) {
  const d = new Date(ms);
  const hai = (n) => String(n).padStart(2, '0');
  return d.getUTCFullYear() + '-' + hai(d.getUTCMonth() + 1) + '-' + hai(d.getUTCDate());
}
function soNgayCuaThang(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function congThang(y, m, themThang, ngayTrong) {
  const tong = (y * 12 + (m - 1)) + themThang;
  const y2 = Math.floor(tong / 12), m2 = (tong % 12) + 1;
  const d2 = Math.min(ngayTrong, soNgayCuaThang(y2, m2));
  return { y: y2, m: m2, d: d2, ms: utc(y2, m2, d2) };
}

function sinhLich(vay) {
  const v = vay || {};
  const giai = tachNgay(v.NgayGiaiNgan);
  const dao = tachNgay(v.NgayDaoHan);
  if (!giai) throw new Error('Ngày giải ngân phải có dạng YYYY-MM-DD.');
  if (!dao) throw new Error('Ngày đáo hạn phải có dạng YYYY-MM-DD.');
  const msGiai = utc(giai.y, giai.m, giai.d), msDao = utc(dao.y, dao.m, dao.d);
  if (msDao <= msGiai) throw new Error('Ngày đáo hạn phải sau ngày giải ngân.');

  const soTien = so(v.SoTienVay);
  if (!(soTien > 0)) throw new Error('Số tiền vay phải lớn hơn 0.');
  const moiKyThang = Math.max(1, Math.round(so(v.KyTraLaiThang) || 1));
  const ngayTrong = Math.min(31, Math.max(1, Math.round(so(v.NgayTraTrongThang) || giai.d)));
  const kieuGoc = v.KieuTraGoc === 'chiadeu' ? 'chiadeu' : 'cuoiky';
  const ct = String(v.CongThucLai || '').trim() || CONG_THUC_MAC_DINH;
  const laiSuat = so(v.LaiSuatNam);

  /* Các mốc trả lãi: từ kỳ đầu tiên SAU ngày giải ngân, cách nhau `moiKyThang` tháng, đến đáo hạn. */
  const moc = [];
  for (let k = 1; k <= 1000; k++) {
    const t = congThang(giai.y, giai.m, k * moiKyThang, ngayTrong);
    if (t.ms <= msGiai) continue;
    if (t.ms >= msDao) break;
    moc.push(t.ms);
  }
  moc.push(msDao);   // kỳ cuối LUÔN rơi đúng ngày đáo hạn

  const soKy = moc.length;
  const gocMoiKy = kieuGoc === 'chiadeu' ? lamDong(soTien / soKy) : 0;

  const ds = [];
  let duNo = soTien, truoc = msGiai;
  for (let i = 0; i < soKy; i++) {
    const nay = moc[i];
    const soNgay = Math.round((nay - truoc) / 86400000);
    const lai = tinhLai(ct, { DuNo: duNo, SoTienVay: soTien, LaiSuat: laiSuat, SoNgay: soNgay, SoThang: moiKyThang });
    /* Kỳ CUỐI trả hết phần gốc còn lại — chia đều hay làm tròn thế nào cũng không được để sót đồng nào. */
    const goc = (i === soKy - 1) ? lamDong(duNo) : (kieuGoc === 'chiadeu' ? Math.min(gocMoiKy, lamDong(duNo)) : 0);
    ds.push({
      Ky: i + 1,
      NgayDenHan: chuoiNgay(nay),
      SoNgay: soNgay,
      DuNoDauKy: lamDong(duNo),
      LaiDuTinh: lamDong(lai),
      GocPhaiTra: lamDong(goc),
      DuNoCuoiKy: lamDong(duNo - goc)
    });
    duNo = lamDong(duNo - goc);
    truoc = nay;
  }
  return ds;
}

module.exports = {
  BIEN, CONG_THUC_MAC_DINH,
  tachToken, sangRPN, tinhRPN,
  kiemCongThuc, tinhLai, laiPhaiTra, gocPhaiTra, laiXong, gocXong, kyXong,
  sinhLich, chuoiNgay, congThang, soNgayCuaThang
};
