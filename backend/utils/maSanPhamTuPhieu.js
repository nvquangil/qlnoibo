/* ================================================================================================
   maSanPhamTuPhieu.js — v11.75. GẮN MÃ SẢN PHẨM CỦA LỆNH TỪ PHIẾU NHẬP KHO (lệnh chưa khai MaSanPham).

   Nguyen 30/12/2026: *"sao lại lệch như này. có thể mã này đã nhập kho trước khi có tem nhãn và số kho nhập đối chiếu.
   giờ chạy lại các phiếu nhập đã nhập để đồng bộ lại cả phần tem nhãn"*.
   Ca thật: lệnh DH2611145 không có MaSanPham; phiếu NK260368 (từ sản xuất) sinh mã BC27CT05D nhưng không ai ghi
   ngược về lệnh ⇒ Tem nhãn báo "chưa khai Mã sản phẩm / mã vạch chưa có / chưa có giá", form phiếu nhập mới gợi ý
   "mã mới", vị trí kho (v11.74) không tìm ra thẻ kho — trong khi mọi thứ đều tra theo MaSanPham (thongTinSanPham.js,
   temNhan.js, anhMauLenh.goiYTheKhoTuLenh, viTriKho.timTheKhoCuaLenh).

   LUẬT (một chỗ, hai nơi gọi — nhapkho.js sau khi lưu phiếu, và CLI dong_bo_ma_sp_tu_phieu_nhap.js chạy một lượt):
     · lệnh CHƯA có MaSanPham + các phiếu nhập (từ SX, chưa huỷ) của lệnh dùng ĐÚNG MỘT mã  ⇒ 'gan'   (ghi khi tuyChon.ghi)
     · lệnh ĐÃ có MaSanPham = mã phiếu                                                    ⇒ 'khop'  (không làm gì)
     · lệnh ĐÃ có MaSanPham KHÁC mã phiếu                                                 ⇒ 'lech'  (KHÔNG đụng — người xem quyết)
     · phiếu của lệnh dùng ≥ 2 mã                                                          ⇒ 'nhieu_ma' (không đoán)
     · lệnh chưa có phiếu nào / không có lệnh / chưa có cột MaSanPham                      ⇒ 'khong_phieu' / 'khong_lenh' / 'thieu_cot'
   🔴 GHI qua `thongTinSanPham.ghiThongTinSP` — đường ghi DUY NHẤT của MaSanPham (chuẩn hoá hoa/50 ký tự, nhắc mã trùng
   lệnh khác). KHÔNG viết câu UPDATE DonHangSanXuat SET MaSanPham thứ hai ở đây hay ở CLI.
   Trả thêm `theKho` (có giá bán? có mã vạch?) để báo tem nhãn còn thiếu gì — tem lấy giá/mã vạch từ thẻ kho qua MaSanPham.
   ================================================================================================ */
'use strict';
const { sql } = require('../db');

let _coCot = false;
async function coCotMaSanPham(pool) {
  if (_coCot) return true;
  try {
    const r = (await pool.request().query("SELECT COL_LENGTH('dbo.DonHangSanXuat', 'MaSanPham') AS c")).recordset[0];
    _coCot = !!(r && r.c != null);
  } catch (e) { _coCot = false; }
  return _coCot;
}

/* Các mã hàng trên phiếu nhập (từ SX, chưa huỷ) của một lệnh — nhiều phiếu nhất / gần nhất lên đầu. */
async function maTrenPhieuCuaLenh(pool, donHangId) {
  const id = parseInt(donHangId, 10);
  if (!(id > 0)) return [];
  return (await pool.request().input('id', sql.Int, id).query(`
    SELECT h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.MaBarcode,
           COUNT(DISTINCT p.PhieuNKID) AS SoPhieu, MAX(p.NgayNhap) AS NgayGanNhat
    FROM PhieuNhapKhoHang p
    JOIN PhieuNhapKhoHangChiTiet ct ON ct.PhieuNKID = p.PhieuNKID
    JOIN TheKhoHangHoa h ON h.MaHangID = ct.MaHangID
    WHERE p.DonHangID = @id AND p.TrangThai <> N'Đã hủy' AND p.LoaiNhap = N'SanXuat'
    GROUP BY h.MaHangID, h.MaHang, h.TenHang, h.GiaBan, h.MaBarcode
    ORDER BY SoPhieu DESC, NgayGanNhat DESC, h.MaHangID DESC`)).recordset;
}

async function ganMaSanPhamTuPhieu(pool, donHangId, tuyChon) {
  const o = tuyChon || {};
  const id = parseInt(donHangId, 10);
  const kq = { DonHangID: id, MaDH: null, ketLuan: null, maCu: null, maMoi: null, dsMa: [], theKho: null, canhBao: null };
  if (!(id > 0)) { kq.ketLuan = 'khong_lenh'; return kq; }
  if (!await coCotMaSanPham(pool)) { kq.ketLuan = 'thieu_cot'; return kq; }
  const d = (await pool.request().input('id', sql.Int, id).query('SELECT MaDH, MaSanPham FROM DonHangSanXuat WHERE DonHangID = @id')).recordset[0];
  if (!d) { kq.ketLuan = 'khong_lenh'; return kq; }
  kq.MaDH = d.MaDH;
  kq.maCu = String(d.MaSanPham || '').trim().toUpperCase() || null;
  const ds = await maTrenPhieuCuaLenh(pool, id);
  kq.dsMa = ds.map(x => String(x.MaHang || '').trim().toUpperCase()).filter(Boolean);
  if (!ds.length) { kq.ketLuan = 'khong_phieu'; return kq; }
  const the = (t) => t ? { MaHangID: Number(t.MaHangID), MaHang: t.MaHang, TenHang: t.TenHang, coGia: Number(t.GiaBan) > 0, coMaVach: !!String(t.MaBarcode || '').trim() } : null;
  if (kq.maCu) {
    const khop = ds.find(x => String(x.MaHang || '').trim().toUpperCase() === kq.maCu);
    kq.theKho = the(khop || ds[0]);
    kq.ketLuan = khop ? 'khop' : 'lech';
    return kq;
  }
  if (kq.dsMa.length > 1) { kq.ketLuan = 'nhieu_ma'; kq.theKho = the(ds[0]); return kq; }
  kq.maMoi = kq.dsMa[0];
  kq.theKho = the(ds[0]);
  kq.ketLuan = 'gan';
  if (!o.ghi) return kq;
  const r = await require('./thongTinSanPham').ghiThongTinSP(pool, id, { maSanPham: kq.maMoi });
  if (r.loi) { kq.ketLuan = 'loi'; kq.canhBao = r.loi; return kq; }
  kq.canhBao = r.canhBao || null;
  return kq;
}

/* Một dòng chữ cho CLI / thông báo — cùng cách diễn đạt ở mọi nơi. */
function moTa(kq) {
  const tem = kq.theKho ? (kq.theKho.coGia ? '' : ' · tem: thẻ kho chưa có giá bán') + (kq.theKho.coMaVach ? '' : ' · tem: thẻ kho chưa có mã vạch') : '';
  switch (kq.ketLuan) {
    case 'gan': return `${kq.MaDH}: gắn Mã sản phẩm ${kq.maMoi}${tem}${kq.canhBao ? ' · ' + kq.canhBao : ''}`;
    case 'khop': return `${kq.MaDH}: đã khớp (${kq.maCu})${tem}`;
    case 'lech': return `${kq.MaDH}: LỆCH — lệnh khai ${kq.maCu}, phiếu dùng ${kq.dsMa.join(', ')} — không đụng, xem lại ở Tem nhãn › Thông tin sản phẩm`;
    case 'nhieu_ma': return `${kq.MaDH}: phiếu dùng ${kq.dsMa.length} mã (${kq.dsMa.join(', ')}) — không đoán, khai tay`;
    case 'khong_phieu': return `${kq.MaDH || '#' + kq.DonHangID}: chưa có phiếu nhập từ sản xuất`;
    case 'thieu_cot': return 'Máy chủ chưa có cột DonHangSanXuat.MaSanPham (migration v10.44)';
    case 'loi': return `${kq.MaDH}: KHÔNG ghi được — ${kq.canhBao}`;
    default: return `#${kq.DonHangID}: không có lệnh`;
  }
}

module.exports = { coCotMaSanPham, maTrenPhieuCuaLenh, ganMaSanPhamTuPhieu, moTa };
