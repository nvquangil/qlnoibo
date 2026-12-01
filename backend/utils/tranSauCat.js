/* ================================================================================================
   TRẦN SỐ LƯỢNG CỦA CÔNG ĐOẠN SAU CẮT — BỘ TÍNH THUẦN                                     v10.08
   ------------------------------------------------------------------------------------------------
   Nguyen 24/11/2026: *"Thêm điều kiện các công đoạn sau công đoạn cắt không được nhập quá số lượng
   tổng sổ cắt của bàn đó."*

   File này KHÔNG đụng CSDL: `routes/qlsx.js` đọc dữ liệu (sổ cắt theo màu, dải size, SL đã ghi của
   công đoạn) rồi gọi `timDongVuotTran()`. Nhờ vậy bộ kiểm `kiem_tran_sau_cat.js` chạy THẬT được mọi
   luật bằng dữ liệu giả — không cần CSDL, không cần dựng server.

   ⚠️ TRẦN PHẢI GIỐNG HỆT MÀN HÌNH. Bản trên màn hình là `slCatCuaDong` / `slCatCuaMau` /
   `conLaiCuaDong` trong `frontend/js/module.qlsx.js` — SỬA MỘT BÊN PHẢI SỬA CẢ HAI. Lệch nhau là
   người dùng thấy "còn 50" mà bấm Gửi lại bị máy chủ từ chối, không hiểu vì sao.

       · lệnh KHÔNG tách dải    → trần của màu      = SL đã cắt của màu đó (catMauList.SoLuong)
       · tách DẢI size ('DAI')  → trần của từng dải = TongSoLop × dải.HeSo
       · tách MẪU   ('MAU')     → hai mẫu ăn CHUNG một bàn cắt ⇒ trần GỘP THEO MÀU = MAX các dải,
                                  và SL đã ghi / đang nhập cũng phải gộp theo màu.
         (v9.23 đã trả giá đúng chỗ này: so từng mẫu với trần chung 108 thì ghi 108 cho mẫu 1 và 108
          cho mẫu 2 đều "không vượt", tổng 216 cái cho một bàn 108 cái mà hệ thống im lặng.)

   🔴 KHÔNG BAO GIỜ cộng SL của NHIỀU CÔNG ĐOẠN rồi đem trừ tổng sổ cắt — trần là của TỪNG công đoạn.
   Lệnh 5 công đoạn thì tổng ghi đương nhiên gấp 5 lần sổ cắt; trừ kiểu đó ra "còn lại −5964" vô
   nghĩa (lỗi đã gặp, xem ghi chú CONG_DOAN_CONG_DON trong routes/qlsx.js).
   ================================================================================================ */
'use strict';

const so = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };

/* Lệnh có tách MẪU hay không — 'MAU' là biến thể cùng một dải size, cắt chung một bàn (migration_v885).
   Bản sao của `loaiTachCuaList()` trong routes/qlsx.js, viết lại ở đây để file này không phải require
   ngược vào route (vòng require). Một dòng, cùng một luật. */
function laTachMau(daiList) {
  return (daiList || []).some(d => String(d && d.LoaiTach || '').toUpperCase() === 'MAU');
}

/* Khoá gộp của một dòng nhập. Tách MẪU ⇒ gộp theo MÀU; còn lại ⇒ theo "màu|dải". */
function khoaDong(mauSacId, daiSizeId, gomTheoMau) {
  if (gomTheoMau) return String(mauSacId);
  const d = (daiSizeId == null || daiSizeId === '') ? '' : daiSizeId;
  return `${mauSacId}|${d}`;
}

/* Trần của MỘT dòng = "sổ cắt của bàn đó". Xem bảng ba trường hợp ở đầu file. */
function tranCuaDong(ct, dai, daiList, gomTheoMau) {
  if (!ct) return 0;
  if (!daiList || !daiList.length) return so(ct.SoLuong);
  if (gomTheoMau) {
    /* Mọi mẫu PHẢI cùng hệ số (ràng buộc lúc lưu dải) ⇒ lấy MAX thay vì phần tử đầu: dữ liệu cũ /
       sửa tay lệch nhau thì trần chỉ RỘNG ra, không bao giờ hụt — hụt là chặn oan người ghi tiến độ. */
    return Math.max.apply(null, daiList.map(d => so(ct.TongSoLop) * so(d.HeSo)));
  }
  if (!dai) return so(ct.SoLuong);     // dòng không gắn dải (bản JS cũ) ⇒ lấy trần cả màu, rộng hơn
  return so(ct.TongSoLop) * so(dai.HeSo);
}

/* Gộp map "màu|dải" → "màu" khi lệnh tách MẪU (SL đã ghi đọc từ CSDL luôn có khoá màu|dải). */
function gopTheoMau(map) {
  const ket = {};
  Object.keys(map || {}).forEach(k => {
    const mau = String(k).split('|')[0];
    ket[mau] = so(ket[mau]) + so(map[k]);
  });
  return ket;
}

/* ================================================================================================
   TÌM CÁC DÒNG VƯỢT TRẦN.
     catMauList : [{ MauSacID, TenMau, SoLuong, TongSoLop }]  — sổ cắt theo màu (getCatMauList)
     daiList    : [{ ID, TenDai, HeSo, LoaiTach }]            — rỗng = lệnh không tách
     daGhi      : map SL ĐÃ GHI của CHÍNH công đoạn đó, khoá "màu|dải" (getStageQtyByColorDai);
                  truyền {} khi công đoạn KHÔNG cộng dồn (bản ghi mới thay luỹ kế cũ)
     chiTietMau : [{ mauSacId, soLuong, daiSizeId }] — số của LẦN GHI NÀY
   Trả về [] nếu hợp lệ, hoặc [{ ten, tran, daGhi, them }] các dòng vượt.
   Màu KHÔNG có trong sổ cắt thì bỏ qua ở đây (không có mốc để so) — chỗ gọi tự quyết.
   ================================================================================================ */
function timDongVuotTran(catMauList, daiList, daGhi, chiTietMau) {
  const ds = (chiTietMau || []).filter(m => m && m.mauSacId != null && so(m.soLuong) > 0);
  if (!ds.length) return [];
  const dsCat = catMauList || [];
  if (!dsCat.length) return [];
  const tongCat = dsCat.reduce((s, c) => s + so(c.SoLuong), 0);
  if (!(tongCat > 0)) return [];                 // chưa ghi sổ cắt nào ⇒ không có mốc, không chặn

  const dai = daiList || [];
  const gom = laTachMau(dai);
  const daGhiTheoKhoa = gom ? gopTheoMau(daGhi) : (daGhi || {});

  const theoKhoa = new Map();
  ds.forEach(m => {
    const ct = dsCat.find(c => String(c.MauSacID) === String(m.mauSacId));
    if (!ct) return;
    const d = dai.find(x => String(x.ID) === String(m.daiSizeId)) || null;
    const k = khoaDong(m.mauSacId, m.daiSizeId, gom);
    const item = theoKhoa.get(k) || {
      ten: (ct.TenMau || ('màu #' + m.mauSacId))
        + (gom ? ` (cả ${dai.length} mẫu — chung một bàn cắt)` : (d ? ' · ' + d.TenDai : '')),
      tran: tranCuaDong(ct, d, dai, gom),
      daGhi: Math.max(0, so(daGhiTheoKhoa[k])),
      them: 0
    };
    item.them += so(m.soLuong);
    theoKhoa.set(k, item);
  });
  return Array.from(theoKhoa.values()).filter(x => x.daGhi + x.them > x.tran);
}

/* Câu báo lỗi dùng chung cho cả ba đường ghi (Gửi tiến độ · sửa đợt May · sửa đợt KN/QC/DG) — một
   cách nói duy nhất, đủ ba số để người nhập tự sửa được ngay mà không phải đi hỏi ai. */
function cauVuotTran(tenCongDoan, vuot) {
  return `Vượt sổ cắt: công đoạn "${tenCongDoan}" không được ghi quá số đã cắt của bàn đó.\n`
    + (vuot || []).map(v => `• ${v.ten}: đã ghi ${Math.round(so(v.daGhi))} + lần này ${Math.round(so(v.them))}`
        + ` = ${Math.round(so(v.daGhi) + so(v.them))} > sổ cắt ${Math.round(so(v.tran))}`
        + ` (còn ${Math.max(0, Math.round(so(v.tran) - so(v.daGhi)))})`).join('\n')
    + '\nKiểm lại số, hoặc ghi thêm sổ cắt cho bàn đó trước nếu sổ cắt chưa ghi đủ.';
}

module.exports = { laTachMau, khoaDong, tranCuaDong, gopTheoMau, timDongVuotTran, cauVuotTran };
