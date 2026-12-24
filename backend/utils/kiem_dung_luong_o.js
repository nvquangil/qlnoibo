/* ================================================================================================
   kiem_dung_luong_o.js — v10.58. XEM Ổ ĐĨA MÁY CHỦ ĐANG BỊ GÌ CHIẾM CHỖ.

   Nguyen 5/12/2026 gặp thật: dán ảnh vào phần mềm báo
       "Không lưu được ảnh: ENOSPC: no space left on device, write"
   ⇒ ổ đĩa máy chủ đã đầy. Ổ đầy thì MỌI chức năng tải ảnh chết cùng lúc (ảnh sản phẩm, ảnh theo
   màu, ảnh khách gửi qua Zalo, ảnh chữ ký…), mà không chức năng nào nói được nguyên nhân.

   Script này CHỈ ĐỌC — không xoá gì, không sửa gì. Nó trả lời đúng ba câu:
     1. Ổ còn trống bao nhiêu?
     2. Ba nơi phình to của phần mềm đang chiếm bao nhiêu?
     3. File nào to nhất, cũ nhất — tức là dọn cái gì thì được nhiều chỗ nhất?

   CHẠY (từ thư mục gốc QLNoiBo):
       node backend\utils\kiem_dung_luong_o.js

   🔴 KHÔNG tự xoá: xoá nhầm một bản .bak là mất đường lùi của CSDL, xoá nhầm trong uploads là mất
   ảnh sản phẩm đang dùng. Script in ra, người quản trị quyết định và tự xoá.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const GOC = path.join(__dirname, '..');                 // backend/
const THU_MUC_ANH = path.join(GOC, 'uploads');

function mb(n) { return (Number(n) / 1024 / 1024).toFixed(1) + ' MB'; }
function gb(n) { return (Number(n) / 1024 / 1024 / 1024).toFixed(2) + ' GB'; }
function ngay(d) {
  try { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  catch (e) { return '?'; }
}

/* Quét một thư mục: tổng dung lượng, số file, và các file to nhất.
   KHÔNG đệ quy sâu: uploads là thư mục PHẲNG (tên file sinh từ `tenFileAnToan`), đệ quy chỉ làm
   chậm mà không thêm thông tin. */
function quet(thuMuc) {
  if (!thuMuc || !fs.existsSync(thuMuc)) return null;
  let tong = 0;
  const ds = [];
  let ten;
  try { ten = fs.readdirSync(thuMuc); } catch (e) { return { loi: e.message }; }
  ten.forEach(f => {
    const p = path.join(thuMuc, f);
    let st;
    try { st = fs.statSync(p); } catch (e) { return; }
    if (!st.isFile()) return;
    tong += st.size;
    ds.push({ ten: f, size: st.size, luc: st.mtime });
  });
  return { thuMuc, tong, soFile: ds.length, ds };
}

function inThuMuc(nhan, kq, soDong) {
  console.log('\n--- ' + nhan + ' ---');
  if (!kq) { console.log('  (không có thư mục này)'); return 0; }
  if (kq.loi) { console.log('  không đọc được: ' + kq.loi); return 0; }
  console.log('  ' + kq.thuMuc);
  console.log('  Tổng: ' + gb(kq.tong) + '  (' + kq.soFile + ' file)');
  const lon = kq.ds.slice().sort((a, b) => b.size - a.size).slice(0, soDong || 10);
  if (lon.length) {
    console.log('  File to nhất:');
    lon.forEach(x => console.log('    ' + mb(x.size).padStart(10) + '  ' + ngay(x.luc) + '  ' + x.ten));
  }
  /* Phân bố theo NĂM: thấy ngay "ảnh từ 2024 chiếm 12 GB" là biết dọn gì trước. */
  const theoNam = {};
  kq.ds.forEach(x => { const n = new Date(x.luc).getFullYear(); theoNam[n] = (theoNam[n] || 0) + x.size; });
  const nam = Object.keys(theoNam).sort();
  if (nam.length > 1) {
    console.log('  Theo năm:');
    nam.forEach(n => console.log('    ' + String(n) + ': ' + gb(theoNam[n])));
  }
  return kq.tong;
}

(async () => {
  console.log('================ DUNG LƯỢNG Ổ ĐĨA MÁY CHỦ ================');

  /* 1. Ổ còn trống bao nhiêu. `fs.statfs` có từ Node 18.15 — máy chạy Node cũ hơn thì bỏ qua,
     KHÔNG làm script chết (phần quan trọng hơn là hai mục dưới). */
  try {
    if (typeof fs.statfsSync === 'function') {
      const s = fs.statfsSync(GOC);
      const tong = s.blocks * s.bsize, con = s.bavail * s.bsize;
      const pt = tong > 0 ? Math.round(con / tong * 100) : 0;
      console.log('\nỔ chứa phần mềm: còn trống ' + gb(con) + ' / ' + gb(tong) + '  (' + pt + '%)');
      if (con < 1024 * 1024 * 1024) console.log('  🔴 CÒN DƯỚI 1 GB — tải ảnh sẽ hỏng (ENOSPC). Dọn ngay.');
      else if (pt < 10) console.log('  ⚠️ Còn dưới 10% — nên dọn trước khi hỏng.');
    } else {
      console.log('\n(Node cũ, không đọc được dung lượng trống — xem bằng File Explorer.)');
    }
  } catch (e) { console.log('\n(không đọc được dung lượng trống: ' + e.message + ')'); }

  /* 2. Thư mục ảnh — nghi can số một: từ v10.39 ảnh khách gửi qua Zalo cũng tải hết về đây. */
  const tongAnh = inThuMuc('ẢNH TẢI LÊN (backend\\uploads)', quet(THU_MUC_ANH), 10);

  /* 3. Thư mục sao lưu .bak — LẤY TỪ CẤU HÌNH CỦA CHÍNH PHẦN MỀM, không đoán đường dẫn
        (luật dự án: cái gì có rồi thì dùng lại). Chưa nạp được cấu hình thì bỏ qua, không chết.
     ℹ️ `saoLuuCSDL.js` đã có sẵn `donDeDuCho`, `uocKichThuocMB`, `danhSachODia` — tức phần sao lưu
        TỰ dọn bản cũ khi thiếu chỗ. Vậy nên nếu ổ đầy mà mục này không lớn, nghi can thật sự là
        THƯ MỤC ẢNH hoặc LOG PM2 ở dưới. */
  let tongBak = 0;
  try {
    const SL = require('./saoLuuCSDL');
    let tm = '';
    try { const ch = await SL.napCauHinh(); tm = ch && ch.thuMuc; }
    catch (e) { const ch = SL.cauHinh && SL.cauHinh(); tm = ch && ch.thuMuc; }
    if (tm) tongBak = inThuMuc('SAO LƯU CSDL (.bak)', quet(tm), 10);
    else console.log('\n--- SAO LƯU CSDL (.bak) ---\n  (chưa khai thư mục sao lưu trong phần mềm)');
  } catch (e) {
    console.log('\n--- SAO LƯU CSDL (.bak) ---\n  (không đọc được cấu hình sao lưu: ' + e.message + ')');
  }

  /* 4. Log pm2 — không ai dọn, rất hay lên hàng GB. Đường dẫn chuẩn của pm2 trên Windows. */
  const nhaRieng = process.env.USERPROFILE || process.env.HOME || '';
  const tmLog = nhaRieng ? path.join(nhaRieng, '.pm2', 'logs') : '';
  const tongLog = tmLog ? inThuMuc('LOG PM2 (~\\.pm2\\logs)', quet(tmLog), 6) : 0;

  console.log('\n================ TỔNG KẾT ================');
  console.log('  Ảnh tải lên : ' + gb(tongAnh));
  console.log('  Sao lưu .bak: ' + gb(tongBak));
  console.log('  Log pm2     : ' + gb(tongLog));
  console.log('\nDọn thế nào (KHÔNG xoá tự động — tự cân nhắc từng mục):');
  console.log('  · Log pm2   : an toàn nhất. `pm2 flush` là xoá sạch log, không ảnh hưởng dữ liệu.');
  console.log('  · Sao lưu   : giữ vài bản mới nhất, chuyển bản cũ sang ổ khác / máy khác.');
  console.log('              🔴 .bak chứa dữ liệu công ty — KHÔNG để trong uploads, KHÔNG gửi email.');
  console.log('  · Ảnh       : `node backend\\utils\\nen_anh_uploads.js` nén lại ảnh cũ (ảnh trước v6.07');
  console.log('                được ghi nguyên bản, có ảnh 24 MB). KHÔNG xoá file trong uploads nếu');
  console.log('                chưa chắc không còn mã hàng / phiếu nào đang trỏ tới.');
  console.log('==========================================\n');
})().catch(e => { console.error('Lỗi: ' + e.message); process.exit(1); });
