/* ================================================================================================
   dong_bo_ma_sp_tu_phieu_nhap.js — v11.75. CHẠY MỘT LƯỢT: gắn Mã sản phẩm cho các lệnh đã nhập kho mà chưa khai.

   Nguyen 30/12/2026: *"giờ chạy lại các phiếu nhập đã nhập để đồng bộ lại cả phần tem nhãn"*.
   Trước v11.75 phiếu nhập kho sinh mã hàng nhưng không ghi ngược MaSanPham về lệnh ⇒ tem nhãn / thẻ kho / vị trí kho
   của những lệnh đó không tra ra mã. Script này đi qua MỌI lệnh có phiếu nhập từ sản xuất (chưa huỷ) và áp đúng luật
   của utils/maSanPhamTuPhieu.js (cùng luật nhapkho.js dùng từ nay về sau).

   Chạy trên máy chủ (đọc .env của phần mềm, không gõ chuỗi kết nối tay):
       cd /d D:\QLSX\backend
       node utils\dong_bo_ma_sp_tu_phieu_nhap.js                  (XEM TRƯỚC — không ghi gì)
       node utils\dong_bo_ma_sp_tu_phieu_nhap.js --ghi            (ghi MaSanPham cho các lệnh kết luận "gắn")
       node utils\dong_bo_ma_sp_tu_phieu_nhap.js --lenh=DH2611145 [--ghi]   (chỉ một lệnh)
   Không cần pm2 restart: các màn tra MaSanPham mỗi lần mở.

   Thoát: 0 = xong; 1 = có lệnh LỆCH (lệnh khai mã khác phiếu) hoặc nhiều mã — cần người xem; 2 = script / CSDL hỏng.
   🔴 Chỉ ghi qua maSanPhamTuPhieu.ganMaSanPhamTuPhieu (→ thongTinSanPham.ghiThongTinSP). Không có câu UPDATE nào ở đây.
   ================================================================================================ */
'use strict';
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { getPool, sql } = require('../db');
const M = require('./maSanPhamTuPhieu');

const GHI = process.argv.includes('--ghi');
const chiLenh = (process.argv.find(a => a.startsWith('--lenh=')) || '').slice(7).trim().toUpperCase();

(async () => {
  let pool;
  try {
    pool = await getPool();
    if (!await M.coCotMaSanPham(pool)) { console.error('Máy chủ chưa có cột DonHangSanXuat.MaSanPham — không có gì để đồng bộ.'); process.exit(2); }
    const rq = pool.request();
    let loc = '';
    if (chiLenh) { rq.input('m', sql.NVarChar(50), chiLenh); loc = ' AND d.MaDH = @m'; }
    const ds = (await rq.query(`
      SELECT DISTINCT d.DonHangID, d.MaDH
      FROM PhieuNhapKhoHang p
      JOIN DonHangSanXuat d ON d.DonHangID = p.DonHangID
      WHERE p.DonHangID IS NOT NULL AND p.TrangThai <> N'Đã hủy' AND p.LoaiNhap = N'SanXuat'${loc}
      ORDER BY d.DonHangID`)).recordset;
    console.log((GHI ? '=== GHI ===' : '=== XEM TRƯỚC (thêm --ghi để ghi) ===') + ' ' + ds.length + ' lệnh có phiếu nhập từ sản xuất' + (chiLenh ? ' (lọc ' + chiLenh + ')' : ''));
    const dem = {};
    for (const d of ds) {
      const kq = await M.ganMaSanPhamTuPhieu(pool, d.DonHangID, { ghi: GHI });
      dem[kq.ketLuan] = (dem[kq.ketLuan] || 0) + 1;
      const dau = kq.ketLuan === 'gan' ? (GHI ? '  + ' : '  ~ ') : (kq.ketLuan === 'khop' ? '  = ' : '  ! ');
      if (kq.ketLuan !== 'khop' || chiLenh) console.log(dau + M.moTa(kq));
    }
    console.log('\nTỔNG: ' + Object.keys(dem).map(k => k + ' ' + dem[k]).join(' · ')
      + (dem.gan && !GHI ? '\n→ ' + dem.gan + ' lệnh sẽ được gắn Mã sản phẩm khi chạy lại với --ghi.' : '')
      + (dem.gan && GHI ? '\n→ Đã gắn ' + dem.gan + ' lệnh. Mở Tem nhãn › In tem theo lệnh để kiểm: Mã sản phẩm, giá, mã vạch lấy từ thẻ kho.' : '')
      + ((dem.lech || dem.nhieu_ma) ? '\n→ Lệnh LỆCH / nhiều mã: không tự sửa — vào Tem nhãn › Thông tin sản phẩm khai tay.' : '')
      + '\nLưu ý: số "SL kho nhập" trên phiếu chỉ có khi lệnh ĐÃ ghi công đoạn Kho nhập ở Ghi tiến độ — script này không tạo tiến độ.');
    process.exit((dem.lech || dem.nhieu_ma || dem.loi) ? 1 : 0);
  } catch (e) {
    console.error('LỖI script / CSDL: ' + (e && e.message));
    process.exit(2);
  }
})();
