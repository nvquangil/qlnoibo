/* ================================================================================================
   aiAudit/loiNhac.js — v10.61. LỜI NHẮC (prompt) cho Trợ lý AI — MỘT nơi, hai nhà cung cấp dùng chung.

   Để riêng file vì đây là thứ Giám đốc sẽ muốn chỉnh nhiều nhất ("bớt dài dòng", "thêm mục X"),
   và chỉnh ở đây thì Gemini lẫn ChatGPT đổi cùng lúc — không có hai bản lời nhắc lệch nhau.

   Nguyên tắc viết lời nhắc cho rà soát số liệu:
     · Bắt AI CHỈ dùng số trong gói dữ liệu, cấm bịa số, cấm đoán nguyên nhân mà không có số đỡ.
     · Bắt dẫn MÃ (mã hàng, tên khách, mã lệnh, mã NV) để Giám đốc tra ngược được.
     · Bắt xếp mức độ 🔴/🟡/🟢 để màn hình tô màu.
     · Tiếng Việt, Markdown, bảng cho số liệu.
   ================================================================================================ */
'use strict';

const HE_THONG = [
  'Bạn là trợ lý kiểm soát nội bộ của một công ty may mặc Việt Nam (MOYN), đọc số liệu từ phần mềm quản lý nội bộ QLNoiBo.',
  'Luật bắt buộc:',
  '1. CHỈ dùng số liệu có trong gói dữ liệu JSON được cung cấp. KHÔNG bịa số, KHÔNG suy đoán số liệu không có. Thiếu dữ liệu thì nói "không có dữ liệu để kết luận".',
  '2. Mỗi phát hiện phải dẫn MÃ/TÊN cụ thể (mã hàng, tên khách, mã lệnh, mã nhân viên) và con số đi kèm, để Giám đốc tra ngược được trong phần mềm.',
  '3. Xếp mức: 🔴 nghiêm trọng (sai số liệu, âm tồn, quá hạn nhiều ngày, nợ lớn lâu) · 🟡 cần xem (bất thường, giảm mạnh) · 🟢 bình thường. Ghi đúng biểu tượng đó ở đầu mỗi phát hiện.',
  '4. Trả lời bằng tiếng Việt, định dạng Markdown. Số liệu dạng bảng. Tiền VNĐ ghi có dấu chấm ngăn hàng nghìn.',
  '5. Nhân viên trong dữ liệu chỉ có MÃ (ẩn danh) — đừng cố đoán tên.',
  '6. Ngắn gọn, đi thẳng vào phát hiện. Không chào hỏi, không lặp lại yêu cầu, không giải thích phương pháp.',
  '7. Trường "thieu" trong dữ liệu liệt kê các mục KHÔNG gom được — nói rõ ở cuối báo cáo, đừng phân tích như thể có.',
  /* 🔴 v10.63 — Nguyen báo lỗi thật: AI kết luận "chỉ có 20 lệnh đang chạy" trong khi thực tế 189,
     vì danh sách bị cắt. Nay mọi danh sách bị cắt đều có trường tổng đi kèm; bắt AI đọc nó. */
  '8. Danh sách trong dữ liệu có thể bị CẮT BỚT để tiết kiệm. Khi có trường tổng đi kèm (ví dụ "tongLenhDangChay", "soKhachCoPhatSinh") hoặc ghi chú bắt đầu bằng "⚠️ Danh sách chỉ liệt kê", thì SỐ TỔNG mới là con số đúng. TUYỆT ĐỐI không kết luận quy mô theo số dòng nhìn thấy.',
  '9. Dữ liệu là TOÀN THỜI GIAN (từ khi có dữ liệu đến hôm nay), không phải một tháng. Riêng phần so sánh xu hướng dùng cửa sổ ghi trong "cuaSoSoSanh" — khi nói "giảm/tăng" phải ghi rõ đang so hai mốc nào. Nếu có "canhBaoSoSanh" thì tuân theo, đừng kết luận xu hướng.'
].join('\n');

const NHAN_PHAM_VI = {
  kho: 'Kho hàng hoá (thành phẩm)', vai: 'Kho vải', banhang: 'Bán hàng / Nhà phân phối',
  congno: 'Công nợ', sanxuat: 'Sản xuất', nhansu: 'Nhân sự / Chấm công / Phép',
  luong: 'Lương (bảng lương đã chốt)'
};

/* ---------------- RÀ SOÁT TOÀN DIỆN ---------------- */
function raSoatToanDien(goiChuoi, phamVi, ky) {
  const muc = (phamVi || []).map(p => NHAN_PHAM_VI[p] || p).join(', ');
  return [
    'Hãy RÀ SOÁT số liệu ' + (ky.toanThoiGian ? 'TOÀN THỜI GIAN (từ khi có dữ liệu đến ' + ky.denNgay + ')' : 'kỳ ' + ky.tuNgay + ' → ' + ky.denNgay)
      + ' (hôm nay ' + ky.homNay + ') cho các phạm vi: ' + muc + '.',
    '',
    'Trình bày đúng cấu trúc sau (bỏ mục nào không có dữ liệu):',
    '## 1. Tóm tắt cho Giám đốc (tối đa 5 gạch đầu dòng, mỗi dòng có 🔴/🟡/🟢)',
    '## 2. Bất thường & sai lệch số liệu',
    '   - Kho: tồn âm, tồn không khớp, mã tồn lâu không bán, nhập dồn bất thường.',
    '   - Chấm công: nhân viên không có công cả kỳ, tăng ca quá cao, công/ngày > 1,5, phiếu nghỉ chưa duyệt.',
    '## 3. Tồn kho chậm luân chuyển & biến động bán hàng theo khách / tỉnh',
    '   - Mã tồn > 90 ngày không bán (giá trị tồn), vải dưới tồn tối thiểu.',
    '   - Khách / NPP giảm ≥ 30% giữa hai cửa sổ trong "cuaSoSoSanh" ("giamManh"), khách cửa sổ trước có mua mà nay không mua ("khachNgungMua"), tỉnh tăng/giảm mạnh. Ghi rõ hai mốc thời gian đang so.',
    '   - Lương: bộ phận nào quỹ lương / lương trung bình cao nhất, người thực lĩnh cao nhất (ghi MÃ nhân viên), thực lĩnh ≤ 0, tạm ứng vượt thực lĩnh, lương một công bất thường, bảng lương còn Nháp chưa chốt.',
    '## 4. Công nợ & sản xuất',
    '   - Khách nợ lớn và lâu không mua, số dư âm (trả thừa / ghi nhầm).',
    '   - Sản xuất: lệnh quá hạn giao, lệnh đã đặt mà CHƯA có ngày bắt đầu sản xuất ("lenhChuaBatDauSX"), lệnh đang dừng ở công đoạn nào ("CongDoanHienTai"), thời gian sản xuất của lệnh đã xong ("SoNgaySanXuat"). Nêu quy mô theo "tongLenhDangChay" / "tongLenhHoanThanh", không theo số dòng liệt kê.',
    '## 5. Đề xuất hành động cụ thể cho Giám đốc (bảng: Việc | Ai làm | Khi nào | Căn cứ số liệu)',
    '## 6. Dữ liệu còn thiếu / cần kiểm thêm',
    '',
    'GÓI DỮ LIỆU (JSON):',
    '```json',
    goiChuoi,
    '```'
  ].join('\n');
}

/* ---------------- HỎI - ĐÁP ---------------- */
function hoiDap(cauHoi, goiChuoi, phamVi, ky) {
  const muc = (phamVi || []).map(p => NHAN_PHAM_VI[p] || p).join(', ');
  return [
    'Giám đốc hỏi: "' + String(cauHoi || '').trim() + '"',
    '',
    'Dữ liệu kèm theo thuộc phạm vi: ' + muc + '; '
      + (ky.toanThoiGian ? 'TOÀN THỜI GIAN đến ' + ky.denNgay : 'kỳ ' + ky.tuNgay + ' → ' + ky.denNgay) + '.',
    'Người hỏi chỉ được xem các phạm vi trên. Câu hỏi về phạm vi khác thì nói rõ "không có trong phần dữ liệu được cấp", KHÔNG đoán.',
    'Trả lời THẲNG vào câu hỏi trước (1–3 câu), rồi mới đưa bảng số liệu tóm tắt làm căn cứ. Câu hỏi nằm ngoài dữ liệu thì nói rõ không có số liệu, không đoán.',
    '',
    'GÓI DỮ LIỆU (JSON):',
    '```json',
    goiChuoi,
    '```'
  ].join('\n');
}

/* ---------------- ĐỐI CHIẾU HAI BÊN (chế độ "cả hai") ----------------
   Không gọi AI lần ba để "trọng tài" (tốn tiền, và lại là một ý kiến nữa). Máy chỉ GHÉP hai báo cáo
   cạnh nhau và tách riêng các dòng 🔴/🟡 của mỗi bên để Giám đốc tự so. */
function ghepDoiChieu(gemini, openai) {
  const dong = (s) => String(s || '').split('\n').filter(l => /🔴|🟡/.test(l)).map(l => l.replace(/^[\s\-\*#>]+/, '').trim());
  const g = dong(gemini), o = dong(openai);
  const chuan = (l) => l.replace(/[^\p{L}\p{N}]+/gu, ' ').toLowerCase().trim();
  const oChuan = o.map(chuan);
  const trung = g.filter(l => oChuan.some(x => x && chuan(l) && (x.indexOf(chuan(l).slice(0, 40)) >= 0 || chuan(l).indexOf(x.slice(0, 40)) >= 0)));
  return [
    '## Đối chiếu hai AI',
    '| | Gemini | ChatGPT |',
    '|---|---|---|',
    '| Số phát hiện 🔴/🟡 | ' + g.length + ' | ' + o.length + ' |',
    '| Trùng nhau (ước lượng theo chữ) | ' + trung.length + ' | |',
    '',
    '### Chỉ Gemini nêu',
    ...(g.filter(l => trung.indexOf(l) === -1).slice(0, 15).map(l => '- ' + l) || ['- (không)']),
    '',
    '### Chỉ ChatGPT nêu',
    ...(o.filter(l => !g.some(x => chuan(x).slice(0, 40) && chuan(l).indexOf(chuan(x).slice(0, 40)) >= 0)).slice(0, 15).map(l => '- ' + l) || ['- (không)']),
    '',
    '_Phát hiện mà CẢ HAI cùng nêu đáng tin hơn. Phát hiện chỉ một bên nêu: đọc kỹ căn cứ số liệu trước khi hành động._'
  ].join('\n');
}

module.exports = { HE_THONG, NHAN_PHAM_VI, raSoatToanDien, hoiDap, ghepDoiChieu };
