/* ==================================================================================================
   utils/phanBoKhachVip.js — PHÂN BỔ KHÁCH VIP / THÂN THIẾT THEO MỐC DOANH THU CỦA NHÀ PHÂN PHỐI
   (v11.34, Nguyen 23/12/2026). Hàm THUẦN — không CSDL — để route và bộ kiểm cùng dùng (CLAUDE.md §0.2).

   Quy chế (ảnh Nguyen gửi): NPP đạt doanh số 220.000.000 (tính SAU chiết khấu 33%) ⇒ 1 khách VIP; đạt
   130.000.000 ⇒ 1 khách thân thiết. Ví dụ trong quy chế: 2 tỷ ⇒ 08 VIP + 01 thân thiết.

   🔴 HAI CÁCH CHIA — quy chế viết không khớp ví dụ của chính nó, nên để người dùng CHỌN (CLAUDE.md §5,
   bài học v10.76 "lý do và cách làm mâu thuẫn thì đưa số ra bàn"):
     · 'caoTruoc'  — chia mốc CAO trước (đúng chữ mục 2.1/2.2): 2 tỷ = 9×220tr + 20tr dư ⇒ 9 VIP + 0 thân thiết;
                     220tr ⇒ 1 VIP; 130tr ⇒ 1 thân thiết.
     · 'thapTruoc' — dành MỘT suất mốc THẤP nhất trước, phần còn lại chia mốc cao (đúng VÍ DỤ 2 tỷ ⇒ 8 VIP +
                     1 thân thiết): 2 tỷ − 130tr = 1,87 tỷ ⇒ 8 VIP; nhưng NPP đúng 220tr chỉ được 1 thân thiết.
   Mặc định 'caoTruoc' (theo chữ của quy chế); đổi ở nút "Mốc & cách chia".

   Mốc là MẢNG {ten, tien} để sau này thêm hạng (vàng/bạc…) không phải sửa mã: luôn xếp giảm dần theo tiền.
   Doanh thu đưa vào = PhieuBanHang.TongTienHang: đã CK shop 33% trên từng dòng, TRƯỚC CK NPP 17% ở chân phiếu,
   trước VAT (v11.35, Nguyen: "đã CK 33% trước thuế, không phải sau 17%"). Không nhân thêm % nào ở đây.
   ================================================================================================== */
'use strict';

const KHOA_CAU_HINH = 'PHAN_BO_KHACH_VIP';
const MAC_DINH = {
  muc: [{ ten: 'Khách hàng VIP', tien: 220000000 }, { ten: 'Khách hàng thân thiết', tien: 130000000 }],
  thuTu: 'caoTruoc',
  chietKhau: 33,     // % CK shop đã trừ trên giá bán lẻ (quy chế) — chỉ để ghi nhớ, KHÔNG đem nhân vào doanh thu
  truTraLai: true,   // doanh thu thuần = bán − hàng trả lại (cùng Dashboard)
  boPhieuSale: true, // v11.49 (Nguyen 24/12: "cột CK NPP nếu = 0 thì loại"): phiếu không có CK NPP = hàng sale ⇒ không tính
  ghiChu: '',
  kyTu: '', kyDen: '',   // v11.36: kỳ tính theo THÁNG 'YYYY-MM' (rỗng = màn hình tự lấy đầu năm → tháng này)
  khach: []          // [{ id, ten }] — khách (nhà phân phối) được áp dụng chương trình
};

const so = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const chuoi = (v, max) => { const s = String(v == null ? '' : v).trim(); return max ? s.slice(0, max) : s; };

/* Đưa JSON lưu trong CauHinh (hoặc body người dùng gửi) về dạng chuẩn: mốc > 0, tên không rỗng, xếp giảm dần,
   khách không trùng (theo tên đã trim — PhieuBanHang nhóm theo LTRIM(RTRIM(TenKhach)) nên tên là khoá). */
function chuanHoaCauHinh(o) {
  o = o && typeof o === 'object' ? o : {};
  let muc = Array.isArray(o.muc) ? o.muc : MAC_DINH.muc;
  muc = muc.map((m, i) => ({ ten: chuoi(m && m.ten, 60) || ('Mốc ' + (i + 1)), tien: Math.round(so(m && m.tien)) }))
    .filter(m => m.tien > 0)
    .sort((a, b) => b.tien - a.tien);
  if (!muc.length) muc = MAC_DINH.muc.map(m => ({ ten: m.ten, tien: m.tien }));
  const daCo = new Set();
  const khach = (Array.isArray(o.khach) ? o.khach : []).map(k => ({ id: so(k && k.id) > 0 ? Math.floor(so(k.id)) : null, ten: chuoi(k && k.ten, 150) }))
    .filter(k => k.ten && !daCo.has(k.ten.toLowerCase()) && daCo.add(k.ten.toLowerCase()));
  return {
    muc,
    thuTu: o.thuTu === 'thapTruoc' ? 'thapTruoc' : 'caoTruoc',
    chietKhau: Math.min(100, Math.max(0, so(o.chietKhau == null ? MAC_DINH.chietKhau : o.chietKhau))),
    truTraLai: o.truTraLai == null ? true : !!o.truTraLai,
    boPhieuSale: o.boPhieuSale == null ? true : !!o.boPhieuSale,
    ghiChu: chuoi(o.ghiChu, 500),
    kyTu: /^\d{4}-(0[1-9]|1[0-2])$/.test(String(o.kyTu || '')) ? String(o.kyTu) : '',
    kyDen: /^\d{4}-(0[1-9]|1[0-2])$/.test(String(o.kyDen || '')) ? String(o.kyDen) : '',
    khach
  };
}

/* Chia một số doanh thu theo các mốc. Trả về { soLuong: [n theo từng mốc, cùng thứ tự cfg.muc], du }. */
function phanBo(doanhThu, cfg) {
  const c = chuanHoaCauHinh(cfg);
  let con = Math.max(0, Math.round(so(doanhThu)));
  const soLuong = c.muc.map(() => 0);
  if (c.thuTu === 'thapTruoc' && c.muc.length > 1) {
    const i = c.muc.length - 1;   // mốc thấp nhất (mảng đã xếp giảm dần)
    if (con >= c.muc[i].tien) { soLuong[i] += 1; con -= c.muc[i].tien; }
  }
  c.muc.forEach((m, i) => {
    const n = Math.floor(con / m.tien);
    if (n > 0) { soLuong[i] += n; con -= n * m.tien; }
  });
  return { soLuong, du: con, muc: c.muc };
}

/* Bảng cho từng nhà phân phối: rows = [{ ten, soPhieu, doanhThu (TongTienHang), tienCK (CK NPP), truocVAT, traLai,
   soPhieuSale, dtSale, traLaiSale (v11.49: phần thuộc phiếu KHÔNG có CK NPP — đã nằm trong các cột trên, bỏ ra khi boPhieuSale) }] (đã gom theo tên).
   phanTramCK = CK NPP thật trên phiếu (thường 17%) — chỉ hiện để đối chiếu. */
function tinhBang(rows, cfg) {
  const c = chuanHoaCauHinh(cfg);
  const dong = (rows || []).map(r => {
    /* v11.49 (Nguyen 24/12: "cột CK NPP nếu = 0 thì loại"): phiếu không có CK NPP = hàng sale ⇒ bỏ khỏi số phiếu, doanh thu,
       DT trước VAT (phiếu sale có TienCKNPP = 0 nên DT trước VAT của nó = TongTienHang) và cả hàng trả lại thuộc phiếu sale.
       MỘT chỗ áp luật — route chỉ đếm tách phần sale ra, không trừ ở hai nơi. */
    const boSale = c.boPhieuSale;
    const soPhieuSale = boSale ? so(r.soPhieuSale) : 0, dtSale = boSale ? so(r.dtSale) : 0, traLaiSale = boSale ? so(r.traLaiSale) : 0;
    const doanhThu = so(r.doanhThu) - dtSale, traLaiTinh = so(r.traLai) - traLaiSale;
    const traLai = c.truTraLai ? traLaiTinh : 0;
    const dtTinh = Math.max(0, Math.round(doanhThu - traLai));
    const pb = phanBo(dtTinh, c);
    return Object.assign({}, r, {
      soPhieu: so(r.soPhieu) - soPhieuSale, soPhieuSale, dtSale: Math.round(dtSale), traLaiSale: Math.round(traLaiSale),
      doanhThu: Math.round(doanhThu), traLai: Math.round(traLaiTinh), dtTinh, tienCK: Math.round(so(r.tienCK)), truocVAT: Math.round(so(r.truocVAT) - dtSale),
      phanTramCK: doanhThu > 0 ? Math.round(so(r.tienCK) / doanhThu * 1000) / 10 : null,
      soLuong: pb.soLuong, du: pb.du, datMoc: pb.soLuong.some(n => n > 0)
    });
  });
  const tong = {
    soKhach: dong.length, soPhieu: dong.reduce((s, d) => s + so(d.soPhieu), 0),
    soPhieuSale: dong.reduce((s, d) => s + so(d.soPhieuSale), 0), dtSale: dong.reduce((s, d) => s + so(d.dtSale), 0),
    doanhThu: dong.reduce((s, d) => s + d.doanhThu, 0), traLai: dong.reduce((s, d) => s + d.traLai, 0),
    dtTinh: dong.reduce((s, d) => s + d.dtTinh, 0),
    tienCK: dong.reduce((s, d) => s + d.tienCK, 0), truocVAT: dong.reduce((s, d) => s + d.truocVAT, 0),
    soLuong: c.muc.map((m, i) => dong.reduce((s, d) => s + d.soLuong[i], 0)),
    soKhachDat: dong.filter(d => d.datMoc).length
  };
  return { cfg: c, dong, tong };
}

/* v11.52: kỳ THÁNG ('YYYY-MM') ⇒ ngày đầu / ngày cuối — bản MÁY CHỦ của thangSangNgay (module.phanbovip.js có bản màn hình).
   Route /doanhso/:khachId nhận THÁNG từ màn Zalo bán hàng rồi tự đổi ở đây, màn Zalo không chép phép tính. Tháng sai / thiếu ⇒
   đầu năm nay → tháng này (như màn Phân bổ). Tính bằng UTC để không lệch một ngày vì múi giờ. */
function thangSangNgay(kyTu, kyDen) {
  const hopLe = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));
  const nay = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  const tu = hopLe(kyTu) ? String(kyTu) : nay.getFullYear() + '-01';
  const den = hopLe(kyDen) ? String(kyDen) : nay.getFullYear() + '-' + p2(nay.getMonth() + 1);
  const [yD, mD] = den.split('-').map(Number);
  const cuoi = new Date(Date.UTC(yD, mD, 0)).getUTCDate();   // ngày 0 của tháng sau = ngày cuối tháng này
  return { kyTu: tu, kyDen: den, tuNgay: tu + '-01', denNgay: den + '-' + p2(cuoi) };
}

module.exports = { KHOA_CAU_HINH, MAC_DINH, chuanHoaCauHinh, phanBo, tinhBang, thangSangNgay };
