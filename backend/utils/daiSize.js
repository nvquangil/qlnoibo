/* ================================================================================================
   daiSize.js — v10.54. TÁCH MỘT DẢI SIZE THÀNH TỪNG SIZE.

   Nguyen 3/12/2026: *"Dải size (nếu in tách theo size) chỗ này hiện lên TỪNG SIZE, ví dụ: 2,3,4,5."*

   Bảng `DonHangDaiSize` chỉ lưu TÊN DẢI ("2-7", "8-12") và `HeSo` = số cái trong một ri của dải
   đó — KHÔNG có bảng từng size. Con tem thì dán lên MỘT sản phẩm có MỘT size cụ thể, nên màn in
   tem phải tự tách tên dải ra.

   🔴 ĐỂ RIÊNG MỘT FILE vì đây là một LUẬT ĐỌC DỮ LIỆU, không phải việc của riêng tem nhãn: bảng kê
   BTP, phiếu giao hàng… sau này cần tách y hệt. Có hai bản tách khác nhau là hai màn in ra hai
   danh sách size khác nhau cho cùng một lệnh.

   LUẬT TÁCH (theo đúng thứ tự):
     1. Có dấu phẩy / chấm phẩy / gạch đứng → tách theo dấu đó:  "2,3,4,5" → 2 3 4 5
     2. Dạng "a-b" với a, b là SỐ NGUYÊN và a < b → liệt kê liên tiếp:  "2-7" → 2 3 4 5 6 7
     3. Còn lại (một size đơn "L", hay dải chữ "S-XL") → KHÔNG tách, giữ nguyên cả chuỗi.

   ⚠️ KHÔNG đoán bước nhảy. Dải "2-7" mà thực tế chỉ có size chẵn (2, 4, 6) thì luật 2 ra 6 size
   trong khi ri chỉ 3 cái — hàm trả kèm `lechHeSo` để nơi gọi CẢNH BÁO, chứ không tự sửa: đoán sai
   là in thừa cả nghìn con tem cho size không tồn tại.
   ⚠️ Chặn 60 size một dải: "1-9999" gõ nhầm mà tách thật thì màn hình đẻ 9999 cột rồi treo.
   ================================================================================================ */
'use strict';

const TOI_DA_SIZE = 60;

function tachDaiThanhSize(tenDai, heSo) {
  const ten = String(tenDai == null ? '' : tenDai).trim();
  const ra = { tenDai: ten, sizes: [], tachDuoc: false, lechHeSo: false, lyDo: '' };
  if (!ten) return ra;

  /* 1. Đã liệt kê sẵn */
  if (/[,;|]/.test(ten)) {
    const ds = ten.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
    if (ds.length > 1) {
      ra.sizes = ds.slice(0, TOI_DA_SIZE);
      ra.tachDuoc = true;
      if (ds.length > TOI_DA_SIZE) ra.lyDo = 'Dải này có ' + ds.length + ' size — chỉ lấy ' + TOI_DA_SIZE + ' size đầu.';
    }
  }

  /* 2. Dạng "a-b" toàn số. Chấp nhận cả gạch ngang dài "–" mà bộ gõ tiếng Việt hay tự đổi. */
  if (!ra.tachDuoc) {
    const m = /^(\d{1,4})\s*[-–—]\s*(\d{1,4})$/.exec(ten);
    if (m) {
      const a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      if (b > a && (b - a) < TOI_DA_SIZE) {
        for (let i = a; i <= b; i++) ra.sizes.push(String(i));
        ra.tachDuoc = true;
      } else if (b > a) {
        ra.lyDo = 'Dải ' + ten + ' trải ' + (b - a + 1) + ' size — quá ' + TOI_DA_SIZE + ', không tách.';
      }
    }
  }

  /* 3. Không tách được: giữ nguyên cả chuỗi làm MỘT "size" (đúng hành vi trước v10.54). */
  if (!ra.tachDuoc) {
    ra.sizes = [ten];
    if (!ra.lyDo) ra.lyDo = 'Không đọc được từng size từ tên dải "' + ten + '" — in nguyên tên dải lên tem.';
    return ra;
  }

  const hs = parseInt(heSo, 10) || 0;
  if (hs > 0 && hs !== ra.sizes.length) {
    ra.lechHeSo = true;
    ra.lyDo = 'Dải "' + ten + '" tách ra ' + ra.sizes.length + ' size nhưng hệ số ri là ' + hs
      + ' — kiểm tra lại dải trước khi in (có thể dải không liên tiếp).';
  }
  return ra;
}

/* Tách CẢ danh sách dải của một lệnh thành một mảng phẳng để màn in dựng lưới Màu × Size.
   Trả { sizes: [{ Size, TenDai }], canhBao: [] } — mỗi phần tử là MỘT CỘT của lưới.
   Size trùng nhau giữa hai dải (hiếm, nhưng "2-7" và "7-12" có chung size 7) chỉ lấy MỘT lần:
   hai cột cùng tên là người nhập không biết gõ vào cột nào. */
function sizeCuaLenh(dsDai) {
  const ds = Array.isArray(dsDai) ? dsDai : [];
  const sizes = [], canhBao = [], daCo = new Set();
  ds.forEach(d => {
    const t = tachDaiThanhSize(d && d.TenDai, d && d.HeSo);
    if (t.lyDo) canhBao.push(t.lyDo);
    t.sizes.forEach(s => {
      const k = s.toLowerCase();
      if (daCo.has(k)) return;
      daCo.add(k);
      sizes.push({ Size: s, TenDai: t.tenDai });
    });
  });
  return { sizes, canhBao };
}

module.exports = { tachDaiThanhSize, sizeCuaLenh, TOI_DA_SIZE };
