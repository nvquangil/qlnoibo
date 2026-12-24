/* ==================================================================================================
   utils/nenAnh.js — NÉN / THU NHỎ ẢNH TẢI LÊN, dùng chung   (v11.32, tách nguyên văn từ routes/upload.js v6.07)

   Luật của v6.07, giữ nguyên từng số: xoay đúng chiều theo EXIF → thu nhỏ cạnh dài tối đa 1600px (KHÔNG
   phóng to ảnh nhỏ) → JPEG q82 (mozjpeg); ảnh có nền trong suốt thì giữ PNG (đổi sang JPEG là nền đen).
   Tách ra đây vì ảnh mã rập (v11.32) lưu ở thư mục có đăng nhập, không đi qua /api/upload — mà vẫn phải
   nén Y HỆT (CLAUDE.md §0.2: một nghiệp vụ một luồng, không chép công thức sang file thứ hai).
   `tuyChon.canh` khác mặc định ⇒ ảnh xem trước cỡ nhỏ (vd 160 cho ô ảnh trong bảng).
   ================================================================================================== */
'use strict';
const sharp = require('sharp');   // đã có sẵn từ v5.18 (xuất Excel ảnh), không phải cài mới
sharp.cache(false);   // v6.07.1: không cho libvips giữ file ảnh đang mở (trên Windows sẽ chặn ghi/xoá file đó)

const CANH_TOI_DA = 1600;          // cạnh dài tối đa sau khi thu nhỏ
const CHAT_LUONG_JPEG = 82;        // đủ đẹp cho ảnh sản phẩm, dung lượng nhỏ

/* Trả về { buf, giuPng, ext }. Ném lỗi khi sharp không đọc được ảnh — bên gọi tự quyết (upload.js ghi nguyên bản). */
async function nenAnh(goc, tuyChon) {
  const canh = (tuyChon && Number(tuyChon.canh) > 0) ? Number(tuyChon.canh) : CANH_TOI_DA;
  const anh = sharp(goc, { failOn: 'none' });
  const meta = await anh.metadata();
  const giuPng = !!meta.hasAlpha;   // ảnh có nền trong suốt: đổi sang JPEG sẽ thành nền đen -> giữ PNG
  let xuLy = anh.rotate().resize({ width: canh, height: canh, fit: 'inside', withoutEnlargement: true });
  xuLy = giuPng ? xuLy.png({ compressionLevel: 9 }) : xuLy.jpeg({ quality: CHAT_LUONG_JPEG, mozjpeg: true });
  const buf = await xuLy.toBuffer();
  return { buf, giuPng, ext: giuPng ? '.png' : '.jpg' };
}

module.exports = { nenAnh, CANH_TOI_DA, CHAT_LUONG_JPEG };
