// Cac ham dung chung cho toan bo frontend (goi API, thong bao, tien ich dinh dang)

// v5.56: TIMEOUT bắt buộc. Trước đây nếu backend KHÔNG trả lời (vd handler async ném lỗi mà thiếu
// try/catch — Express 4 không tự bắt nên request TREO vĩnh viễn) thì lời gọi này không bao giờ kết thúc:
// không lỗi, không thông báo, người dùng thấy "bấm nút không có gì xảy ra". Nay quá 30 giây sẽ báo lỗi rõ.
const API_TIMEOUT_MS = 30000;
async function apiFetch(url, options = {}) {
  const opts = Object.assign({ credentials: 'include', headers: {} }, options);
  if (opts.body && !(opts.body instanceof FormData)) {
    opts.headers['Content-Type'] = 'application/json';
  }
  let res;
  const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), API_TIMEOUT_MS) : null;
  if (ctrl) opts.signal = ctrl.signal;
  try {
    res = await fetch(url, opts);
  } catch (e) {
    if (e && e.name === 'AbortError') {
      throw new Error('Máy chủ không phản hồi sau 30 giây (' + url + '). Kiểm tra log backend: pm2 logs qlnoibo');
    }
    throw new Error('Không kết nối được máy chủ: ' + (e && e.message ? e.message : e));
  } finally {
    if (timer) clearTimeout(timer);
  }
  let data;
  try { data = await res.json(); } catch (e) { data = {}; }
  if (res.status === 401) {
    // Chi chuyen ve /login.html neu dang KHONG o san trang login - tranh vong lap tai lien tuc
    // (truoc day: check phien luc vua vao trang login cung tra ve 401 -> redirect ve chinh no -> reload -> lap vo han,
    // dong thoi dang nhap sai mat khau cung bi redirect thay vi hien thong bao loi that su).
    const onLoginPage = window.location.pathname.endsWith('/login.html');
    if (!onLoginPage) {
      window.location.href = '/login.html';
    }
    throw new Error(data.message || 'Chưa đăng nhập hoặc sai thông tin đăng nhập.');
  }
  if (!res.ok || data.success === false) {
    /* v7.27: GẮN status + body vào Error. Trước đây chỉ còn `message`, nên chỗ gọi không phân biệt
       được "sai/không được phép" (400) với "cần người dùng xác nhận rồi làm tiếp" (409) — muốn hỏi
       lại một câu là phải viết fetch riêng, tức là có hai đường gọi API song song. */
    const err = new Error(data.message || 'Có lỗi xảy ra (' + res.status + ')');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function apiGet(url) { return apiFetch(url); }
function apiPost(url, body) { return apiFetch(url, { method: 'POST', body: JSON.stringify(body) }); }
function apiPut(url, body) { return apiFetch(url, { method: 'PUT', body: JSON.stringify(body) }); }
function apiDelete(url) { return apiFetch(url, { method: 'DELETE' }); }

async function uploadFile(file, prefix) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('prefix', prefix || 'anh');
  const res = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
  const data = await res.json();
  if (!data.success) throw new Error(data.message || 'Lỗi tải ảnh lên.');
  return data.url;
}

/* v6.07 — ĐƯỜNG DẪN ẢNH XEM TRƯỚC CỠ NHỎ.
   anhNho('/uploads/x.jpg', 160) -> '/anh/160/x.jpg' (máy chủ tự tạo + ghi đệm, xem backend/routes/anh.js).
   Dùng cho MỌI ô ảnh nhỏ trong bảng/danh sách: ô 40px không có lý gì phải tải file gốc vài MB.
   Chỗ XEM ẢNH TO (lightbox, bản in) vẫn dùng đường dẫn GỐC để không giảm chất lượng.
   Đường dẫn không nằm trong /uploads/ (data:, http://...) được trả về NGUYÊN VẸN. */
const ANH_CANH_CHO_PHEP = [80, 160, 320, 640, 800, 1200];
function anhNho(url, canh) {
  const s = String(url == null ? '' : url).trim();
  if (!s || s.indexOf('/uploads/') !== 0) return s;
  const ten = s.slice('/uploads/'.length);
  if (!ten || ten.indexOf('/') !== -1) return s;   // file trong thư mục con -> để nguyên
  let c = Number(canh) || 160;
  if (ANH_CANH_CHO_PHEP.indexOf(c) === -1) c = ANH_CANH_CHO_PHEP.reduce((a, b) => (Math.abs(b - c) < Math.abs(a - c) ? b : a));
  return `/anh/${c}/${ten}`;
}

/* v8.94 — Ô ẢNH THU NHỎ dùng chung (ảnh màu vải ở danh mục, tồn kho vải, phiếu xuất...).
   Bấm vào mở ảnh gốc ở tab mới. Không có ảnh -> chuỗi rỗng (ô trống, không hiện khung vỡ). */
function anhMauThuNhoHtml(url, canh) {
  const s = String(url == null ? '' : url).trim();
  if (!s) return '';
  const c = Number(canh) || 48;
  return `<a href="${escapeHtml(s)}" target="_blank" title="Xem ảnh gốc"><img src="${escapeHtml(anhNho(s, c * 2))}" alt="" `
    + `style="width:${c}px;height:${c}px;object-fit:cover;border-radius:4px;border:1px solid #dce3ea;vertical-align:middle;"></a>`;
}

/* v9.73 — DÒNG THƯỞNG trên phiếu lương công nhật (dùng chung Tính lương + Bảng lương của tôi).
   Nguyen 17/11: "phiếu lương tách Thưởng KPI (100/100 điểm) + Thưởng chuyên cần (bậc thang) 2 dòng riêng biệt".
   Trả MẢNG { nhan, tien } — mỗi kiểu thưởng của hợp đồng một dòng, lấy từ ảnh chụp ThuongKPI/ThuongSP/ThuongCC
   (migration_v899). Dòng tính TRƯỚC v9.73 không có 3 cột đó ⇒ một dòng gộp nhãn ghép như cũ (không đoán cách chia).
   Hợp đồng không kiểu thưởng ⇒ một dòng "Thưởng" (tiền thường = 0, nơi gọi tự ẩn). */
function cacDongThuongPhieuLuong(r) {
  const kieu = String((r && r.KieuThuong) || '').split(/[,;|\s]+/).filter(Boolean);
  const diem = r && r.DiemKPI != null ? ` (${Number(r.DiemKPI)}/100 điểm)` : '';
  const nhanCua = (k) => k === 'SanPham' ? 'Thưởng theo sản phẩm' : k === 'ChuyenCan' ? 'Thưởng chuyên cần (bậc thang)' : 'Thưởng KPI' + diem;
  const coPhan = r && (r.ThuongKPI != null || r.ThuongSP != null || r.ThuongCC != null);
  if (!kieu.length || !coPhan) return [{ nhan: kieu.map(nhanCua).join(' + ') || 'Thưởng', tien: Number(r && r.Thuong) || 0 }];
  return kieu.map(k => ({ nhan: nhanCua(k), tien: Number(k === 'SanPham' ? r.ThuongSP : k === 'ChuyenCan' ? r.ThuongCC : r.ThuongKPI) || 0 }));
}

/* ==================================================================================================
   v10.46 — PHIẾU LƯƠNG TỔNG HỢP của MỘT người (Nguyen 2/12: *"Lương tổng hợp, click vào từng người
   để ra phiếu lương"*).

   Ở ĐÂY vì dùng chung HAI màn: PAYROLL › Lương tổng hợp (kế toán bấm vào tên) và MYPAY › Lương của
   tôi (người lao động tự xem). Phiếu lương công nhật trước nay bị CHÉP hai bản ở hai file và phải
   đồng bộ bằng tay — không lặp lại chuyện đó cho phiếu tổng hợp.

   Vào: object `phieu` do `GET /api/payroll/tonghop/nhanvien/:id` hoặc `/tonghop/cuatoi` trả về.
   `tuyChon.anCanhBao` = true ⇒ không in dòng cảnh báo nội bộ (bản in phát cho người lao động).
   MỘT TRANG: bốn khoản thu nhập − các khoản trừ = TỔNG THỰC NHẬN (đúng cột TỔNG PHẢI TRẢ của bảng).
   ================================================================================================== */
function phieuLuongTongHopHtml(phieu, tuyChon) {
  const p = phieu || {}, o = tuyChon || {};
  const money = (v) => (v == null || v === '' ? '0' : fmtNumber(Number(v)));
  const so = (v) => Number(v) || 0;
  const dong = (nhan, gt, an, dam) => an ? '' :
    `<tr><td style="width:62%;background:#f5f6f8;">${dam ? '<b>' + nhan + '</b>' : nhan}</td>`
    + `<td style="text-align:right;${dam ? 'font-weight:700;' : ''}">${gt}</td></tr>`;

  const thuNhap = so(p.ThuNhapCongNhat) + so(p.KhoanMay) + so(p.LaDongGoi) + so(p.TraiVaiCat)
    + so(p.DieuChinh) + so(p.LamTron);
  const khoanTru = so(p.TongBH) + so(p.ThueTru) + so(p.TamUng);
  /* Nhãn BH nói RÕ căn cứ: tiền BH tính trên MỨC ĐÓNG của hợp đồng, KHÔNG trên lương tháng này —
     không ghi ra thì người đọc lấy tiền BH chia cho lương rồi tưởng phần mềm tính sai. */
  const nhanBH = 'Bảo hiểm (BHXH + BHYT + BHTN)'
    + (so(p.tyLeBH) ? ` — ${String(p.tyLeBH).replace('.', ',')}%` : '')
    + (so(p.MucDongBH) ? ` × mức đóng ${money(p.MucDongBH)} đ` : '');

  return `<h2 style="text-align:center;margin:0 0 4px;">PHIẾU LƯƠNG TỔNG HỢP</h2>
    <p style="text-align:center;margin:0 0 10px;">Tháng ${so(p.thang)}/${so(p.nam)}</p>
    <p><b>Nhân viên:</b> ${escapeHtml(p.HoTen || '')}${p.MaNhanVien ? ' (' + escapeHtml(p.MaNhanVien) + ')' : ''}</p>
    ${!o.anCanhBao && p.CanhBaoBH ? `<p style="color:#c0392b;margin:0 0 8px;">⚠️ ${escapeHtml(p.CanhBaoBH)}</p>` : ''}
    ${!p.coBangCongNhat ? `<p style="color:#c0392b;margin:0 0 8px;">⚠️ Tháng này <b>chưa tính bảng lương công nhật</b> — phần công nhật và các khoản trừ đang là 0.</p>` : ''}
    <table style="width:100%;border-collapse:collapse;" border="1" cellpadding="6">
      <tr><td colspan="2" style="background:#e8f0fe;"><b>A. THU NHẬP</b></td></tr>
      ${/* v10.46 — kiểu KHOÁN không có lương theo công: phần công nhật của họ chỉ là chuyên cần +
           phụ cấp. Gọi nó là "lương công nhật" thì thợ may đọc phiếu sẽ đi hỏi "sao lương công
           nhật của tôi có 500k". */''}
      ${dong(p.KieuLuong === 'Khoan' ? 'Chuyên cần + phụ cấp (bảng lương công nhật)' : 'Lương công nhật (trước khấu trừ)',
        money(p.ThuNhapCongNhat), !p.CoDongCongNhat && !so(p.ThuNhapCongNhat))}
      ${dong('Khoán may', money(p.KhoanMay), !so(p.KhoanMay))}
      ${dong('Là / đóng gói', money(p.LaDongGoi), !so(p.LaDongGoi))}
      ${dong('Trải vải cắt', money(p.TraiVaiCat), !so(p.TraiVaiCat))}
      ${dong('Điều chỉnh', money(p.DieuChinh), !so(p.DieuChinh))}
      ${/* Làm tròn thực lĩnh (mặc định tròn nghìn) — hiện ra thì người đọc cộng tay vẫn ra đúng số
           cuối; giấu đi thì phiếu lệch vài trăm đồng mà không ai giải thích được. */''}
      ${dong('Làm tròn', money(p.LamTron), !so(p.LamTron))}
      ${dong('Cộng thu nhập', money(thuNhap), false, true)}
      <tr><td colspan="2" style="background:#fdecea;"><b>B. CÁC KHOẢN TRỪ</b></td></tr>
      ${dong(nhanBH, money(p.TongBH), !so(p.TongBH))}
      ${dong('Thuế TNCN', money(p.ThueTru), !so(p.ThueTru))}
      ${dong('Tạm ứng', money(p.TamUng), !so(p.TamUng))}
      ${dong('Cộng các khoản trừ', money(khoanTru), !khoanTru, true)}
      <tr><td style="background:#f5f6f8;"><b>TỔNG THỰC NHẬN</b></td>
          <td style="text-align:right;font-weight:700;font-size:16px;">${money(p.Tong)}</td></tr>
    </table>
    <p style="margin-top:8px;font-size:13px;">Hình thức trả lương:
      <b>${p.HinhThucTraLuong === 'CK' ? 'Chuyển khoản' : (p.HinhThucTraLuong === 'TM' ? 'Tiền mặt' : '— chưa khai')}</b>${
        p.SoTaiKhoanNH ? ` — ${escapeHtml(p.SoTaiKhoanNH)}${p.TenNganHang ? ' (' + escapeHtml(p.TenNganHang) + ')' : ''}` : ''}</p>
    <table style="width:100%;margin-top:18px;text-align:center;border:0;"><tr>
      <td style="width:50%;"><b>NGƯỜI LẬP</b><br><i>(Ký, ghi rõ họ tên)</i><br><br><br><br></td>
      <td style="width:50%;"><b>NGƯỜI NHẬN</b><br><i>(Ký, ghi rõ họ tên)</i><br><br><br><br></td>
    </tr></table>`;
}

/* v8.95: + tham số `ms` (thời gian hiện). Mặc định 3.200 ms như cũ; thông báo dài về TIỀN (giá thành
   vừa chốt + kết quả nạp giá vốn) cần lâu hơn. Toast là MỘT phần tử dùng chung — gọi hai lần liên
   tiếp là cái sau đè cái trước, nên nơi gọi phải GỘP nội dung chứ không gọi hai lần. */
function toast(message, type, ms) {
  let el = document.getElementById('__toast');
  if (!el) {
    el = document.createElement('div');
    el.id = '__toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(el.__timer);
  el.__timer = setTimeout(() => { el.className = 'toast'; }, Number(ms) > 0 ? Number(ms) : 3200);
}

function fmtDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt)) return String(d);
  return String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0') + '/' + dt.getFullYear();
}

function fmtNumber(n) {
  if (n === null || n === undefined || n === '') return '';
  return Number(n).toLocaleString('vi-VN');
}

/* ================================================================================================
   v7.72 — NGÀY DẠNG yyyy-mm-dd THEO **GIỜ VIỆT NAM**, KHÔNG QUA UTC.

   ⚠️ `new Date().toISOString().slice(0, 10)` LÀ SAI và đã gây lỗi thật:
     · `new Date(2026, 8, 1)` là 1/9 lúc 00:00 giờ VN. Đổi sang UTC (VN = UTC+7) thành
       2026-08-31T17:00Z ⇒ cắt 10 ký tự đầu ra **"2026-08-31"**. Đây đúng là lỗi Nguyen báo:
       "Dashboard xem tháng này đang lấy từ 31 tháng trước".
     · Với "hôm nay": từ 00:00 đến 06:59 giờ VN, UTC vẫn là ngày HÔM QUA ⇒ mọi ô Ngày mặc định
       (phiếu nhập/xuất/thu/chi/tiến độ...) bị **lùi 1 ngày**. Xưởng vào sớm là gặp ngay, mà lỗi
       không báo gì cả — cứ ghi sai ngày.

   Cách đúng: lấy năm/tháng/ngày theo GIỜ MÁY (getFullYear/getMonth/getDate), tự ghép chuỗi.
   Mọi chỗ cần "hôm nay" hoặc "đầu tháng" phải dùng 2 hàm này, KHÔNG gọi toISOString nữa.
   (Định dạng LẠI một giá trị đọc từ CSDL thì vẫn dùng `String(x).slice(0, 10)` như cũ — chuỗi
   ngày do SQL Server trả về không đi qua múi giờ nào.)
   ================================================================================================ */
function ngayISO(d) {
  /* Chặn rỗng TRƯỚC khi dựng Date: `new Date(null)` KHÔNG phải NaN mà là mốc 1970-01-01 — để lọt
     là ô ngày trên phiếu hiện "1970-01-01" thay vì để trống. */
  if (d === null || d === undefined || d === '') return '';
  const dt = (d instanceof Date) ? d : new Date(d);
  if (isNaN(dt)) return '';
  return dt.getFullYear() + '-'
    + String(dt.getMonth() + 1).padStart(2, '0') + '-'
    + String(dt.getDate()).padStart(2, '0');
}
function homNayISO() { return ngayISO(new Date()); }

/* ================================================================================================
   v7.75 — Ô NHẬP NGÀY HIỆN THEO KIỂU VIỆT NAM (dd/mm/yyyy).

   VÌ SAO PHẢI TỰ LÀM: `<input type="date">` hiển thị theo NGÔN NGỮ CỦA TRÌNH DUYỆT/WINDOWS, không
   theo trang web. Máy đặt tiếng Anh (Mỹ) là ô ngày hiện mm/dd/yyyy — đúng lỗi Nguyen báo — và
   KHÔNG có cách nào ép định dạng bằng CSS hay thuộc tính HTML. Đây là hạn chế của chính trình duyệt.

   Cách làm: ô CHỮ hiện dd/mm/yyyy (gõ tay được, tự chèn dấu /) + nút 📅 mở đúng bộ chọn ngày của
   trình duyệt (một `<input type="date">` ẩn). Giữ được cả hai thứ: đọc/gõ theo kiểu Việt Nam, mà
   vẫn có lịch bấm chọn — nhất là trên điện thoại.

   Ba hàm dùng chung: oNgayHtml() dựng ô, wireONgay() gắn sự kiện, docONgay() đọc ra 'yyyy-mm-dd'
   để gửi lên máy chủ. Giá trị TRAO ĐỔI VỚI MÁY CHỦ luôn là ISO — chỉ phần NHÌN THẤY là dd/mm/yyyy.
   ================================================================================================ */
function ngayVNTuISO(iso) {
  const m = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}
/* Nhận '7/9/26', '07/09/2026', '7-9-2026'... -> 'yyyy-mm-dd'. Không hợp lệ thì trả ''. */
function isoTuNgayVN(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})$/);
  if (!m) return '';
  const d = Number(m[1]), th = Number(m[2]);
  let nam = Number(m[3]);
  if (nam < 100) nam += 2000;                       // gõ tắt '26' -> 2026
  if (d < 1 || d > 31 || th < 1 || th > 12) return '';
  const dt = new Date(nam, th - 1, d);
  /* Chặn ngày không tồn tại (31/02): Date tự nhảy sang tháng sau nên so lại ngày/tháng. */
  if (dt.getDate() !== d || dt.getMonth() !== th - 1) return '';
  return ngayISO(dt);
}
/* ================================================================================================
   v7.76 — NÂNG CẤP **TẠI CHỖ** MỌI `<input type="date">` TRONG HỆ THỐNG (62 ô, 15 file).

   ⚠️ VÌ SAO KHÔNG SỬA TỪNG Ô: trong 62 ô đó có 25 ô mang `name=` (giá trị đi qua `FormData` lên
   API) và 19 ô `required`. Đổi từng ô sang ô chữ là phải sửa mọi chỗ `fd.get('ngay')`,
   `getElementById(...).value`, mọi handler 'change' — sai một chỗ là phiếu ghi ngày dạng
   "07/09/2026" vào cột DATE, hoặc nút Lưu im lặng không phản ứng.

   CÁCH LÀM (cùng lối với enhanceSelects/enhanceDatalists đã có sẵn): GIỮ NGUYÊN `<input type="date">`
   làm nguồn giá trị — nguyên `id`, `name`, `value`, `min`, `max` — chỉ ẩn nó đi và chèn thêm một ô
   CHỮ hiện dd/mm/yyyy ở trước. Nhờ vậy:
     · `fd.get('ngay')`, `.value`, `getElementById(id).value` VẪN trả 'yyyy-mm-dd' như cũ;
     · mọi `addEventListener('change')` sẵn có vẫn nhận sự kiện (ta bắn lại trên ô date gốc);
     · KHÔNG phải sửa file nào khác, và ô ngày vẽ ra sau này cũng tự được nâng cấp.

   `required` phải CHUYỂN sang ô chữ: để `required` trên một ô đang ẩn thì Chrome chặn submit với
   "An invalid form control is not focusable" — form đứng im mà không báo gì.

   Opt-out một ô: thêm `data-nosearch` (dùng chung cờ với các bộ nâng cấp khác).
   ================================================================================================ */
function enhanceONgay(root) {
  if (!root || root.nodeType !== 1) return;
  const ds = [];
  if (root.tagName === 'INPUT' && root.type === 'date') ds.push(root);
  if (root.querySelectorAll) root.querySelectorAll('input[type="date"]').forEach(i => ds.push(i));
  ds.forEach(enhanceOneONgay);
}
function enhanceOneONgay(oNgay) {
  if (!oNgay || oNgay.dataset.ngayEnhanced != null || oNgay.dataset.nosearch != null) return;
  oNgay.dataset.ngayEnhanced = '1';

  const oChu = document.createElement('input');
  oChu.type = 'text';
  oChu.className = 'o-ngay-chu ' + (oNgay.className || '');
  oChu.setAttribute('inputmode', 'numeric');
  oChu.setAttribute('maxlength', '10');
  oChu.setAttribute('autocomplete', 'off');
  oChu.placeholder = 'dd/mm/yyyy';
  /* Thừa hưởng bề rộng/kiểu của ô gốc — nhiều ô ngày đã được đặt width riêng cho vừa cột phiếu. */
  if (oNgay.getAttribute('style')) oChu.setAttribute('style', oNgay.getAttribute('style'));
  if (oNgay.disabled) oChu.disabled = true;
  /* Chuyển `required` sang ô chữ (xem cảnh báo "not focusable" ở đầu khối). */
  if (oNgay.required) { oChu.required = true; oNgay.required = false; }

  const nut = document.createElement('button');
  nut.type = 'button';
  nut.className = 'btn small secondary o-ngay-nut';
  nut.title = 'Chọn ngày trên lịch';
  nut.textContent = '📅';
  nut.setAttribute('style', 'padding:1px 5px;margin-left:2px;line-height:1.2;');
  if (oNgay.disabled) nut.disabled = true;

  oNgay.parentNode.insertBefore(oChu, oNgay);
  oNgay.parentNode.insertBefore(nut, oNgay);
  /* Ẩn ô date gốc mà GIỮ trong DOM: mọi code cũ đọc .value / FormData vẫn thấy nó. */
  oNgay.setAttribute('tabindex', '-1');
  oNgay.setAttribute('aria-hidden', 'true');
  oNgay.style.cssText = 'width:0;height:0;padding:0;margin:0;border:0;opacity:0;position:absolute;pointer-events:none;';

  const veLaiChu = () => { oChu.value = ngayVNTuISO(oNgay.value); };
  veLaiChu();

  /* Gõ: tự chèn dấu / sau ngày và sau tháng — khỏi phải với tay tìm dấu gạch trên điện thoại. */
  oChu.addEventListener('input', () => {
    const so = oChu.value.replace(/\D/g, '').slice(0, 8);
    if (so.length > 4) oChu.value = so.slice(0, 2) + '/' + so.slice(2, 4) + '/' + so.slice(4);
    else if (so.length > 2) oChu.value = so.slice(0, 2) + '/' + so.slice(2);
    else oChu.value = so;
  });
  /* Rời ô mới chuẩn hoá: đang gõ nửa vời mà đã sửa là giật con trỏ. Gõ sai thì TRẢ LẠI giá trị cũ
     chứ không xoá trắng — xoá trắng là mất luôn ngày đang có mà người dùng không hiểu vì sao. */
  const chuanHoa = () => {
    const iso = isoTuNgayVN(oChu.value);
    if (iso) {
      if (oNgay.value !== iso) {
        oNgay.value = iso;
        oNgay.dispatchEvent(new Event('change', { bubbles: true }));   // code cũ lắng nghe vẫn nhận
      }
      oChu.value = ngayVNTuISO(iso);
      return;
    }
    if (!oChu.value.trim()) {
      if (oNgay.value !== '') {
        oNgay.value = '';
        oNgay.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    veLaiChu();
    toast('Ngày phải theo dạng dd/mm/yyyy (ví dụ 07/09/2026).', 'error');
  };
  oChu.addEventListener('blur', chuanHoa);
  oChu.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') chuanHoa();
    /* Mũi tên xuống / F4: mở lịch — thói quen của người dùng Excel, khỏi phải rời bàn phím. */
    if (e.key === 'ArrowDown' || e.key === 'F4') { e.preventDefault(); moLich(); }
  });

  function moLich() {
    try { if (oNgay.showPicker) { oNgay.showPicker(); return; } } catch (e) { /* trình duyệt chặn */ }
    /* Không có showPicker (trình duyệt cũ): hiện ô date thật ra để bấm được. */
    oNgay.style.cssText = '';
    oNgay.removeAttribute('tabindex');
    oNgay.removeAttribute('aria-hidden');
    oNgay.focus();
    oNgay.click();
  }
  nut.addEventListener('click', moLich);

  /* Code cũ đặt lại `.value` bằng JS (nút "Tháng này", nạp lại phiếu...) -> ô chữ phải theo.
     Ô date không bắn sự kiện khi bị gán bằng JS nên phải theo dõi thuộc tính `value`. */
  oNgay.addEventListener('change', veLaiChu);
  oNgay.addEventListener('input', veLaiChu);
  try {
    new MutationObserver(() => {
      veLaiChu();
      const tat = !!oNgay.disabled;
      oChu.disabled = tat; nut.disabled = tat;
    }).observe(oNgay, { attributes: true, attributeFilter: ['value', 'disabled'] });
  } catch (e) { }
  /* MutationObserver KHÔNG bắt được `el.value = x` (đó là thuộc tính của đối tượng, không phải
     attribute). Nên chặn thêm ở tầng property: mọi lần code cũ gán .value là ô chữ vẽ lại. */
  try {
    const goc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (goc && goc.set) {
      Object.defineProperty(oNgay, 'value', {
        get() { return goc.get.call(this); },
        set(v) { goc.set.call(this, v); veLaiChu(); },
        configurable: true
      });
    }
  } catch (e) { }
}

/* v6.23: SỐ TIỀN BẰNG CHỮ cho phiếu bán hàng (mẫu Word có dòng "Số tiền bằng chữ").
   Quy tắc tiếng Việt: đọc theo nhóm 3 chữ số (tỷ / triệu / nghìn), "linh" cho hàng chục = 0,
   "mười" cho 10-19, "mốt/tư/lăm" ở hàng đơn vị khi hàng chục >= 2. Làm tròn về đồng. */
function docSoTienBangChu(n) {
  const soTien = Math.round(Number(n) || 0);
  if (!soTien) return 'Không đồng';
  if (soTien < 0) return 'Âm ' + docSoTienBangChu(-soTien).toLowerCase();
  const chuSo = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  // Đọc 1 nhóm 3 chữ số. `daydu` = true khi còn nhóm lớn hơn ở trước (phải đọc "không trăm").
  function docNhom(so, dayDu) {
    const tram = Math.floor(so / 100), chuc = Math.floor((so % 100) / 10), dv = so % 10;
    let s = '';
    if (tram > 0 || dayDu) s += chuSo[tram] + ' trăm';
    if (chuc === 0 && dv > 0 && (tram > 0 || dayDu)) s += ' linh';
    if (chuc === 1) s += ' mười';
    else if (chuc > 1) s += ' ' + chuSo[chuc] + ' mươi';
    if (dv > 0) {
      if (chuc >= 2 && dv === 1) s += ' mốt';
      else if (chuc >= 1 && dv === 5) s += ' lăm';
      else if (chuc >= 2 && dv === 4) s += ' tư';
      else s += ' ' + chuSo[dv];
    }
    return s.trim();
  }
  const donVi = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ', ' triệu tỷ'];
  const nhom = [];
  let x = soTien;
  while (x > 0) { nhom.push(x % 1000); x = Math.floor(x / 1000); }
  let ra = '';
  for (let i = nhom.length - 1; i >= 0; i--) {
    if (nhom[i] === 0) continue;
    ra += (ra ? ' ' : '') + docNhom(nhom[i], i < nhom.length - 1) + donVi[i];
  }
  ra = ra.replace(/\s+/g, ' ').trim();
  return ra.charAt(0).toUpperCase() + ra.slice(1) + ' đồng';
}

/* v6.25.1: TIỀN hiển thị KHÔNG có số sau dấu phẩy (VND không có xu). Dùng cho mọi ô tiền của
   phiếu bán hàng — phiếu cũ đã lỡ lưu số lẻ cũng hiện tròn đồng. */
function fmtTien(n) { return fmtNumber(Math.round(Number(n) || 0)); }

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

// v5.19 (muc 1.2/1.3): chuyen fmtDualUnit tu module.khohang.js (dinh nghia rieng, che khuat trong IIFE
// cua module do) sang day de module.qlsx.js (Cau truc vai/In lenh san xuat) cung dung CHUNG 1 cong
// thuc/dinh dang - sua bug "Tổng cộng" cu o qlsx dang NHAN (soLuong * heSo) thay vi CHIA LAY THUONG/DU
// dung quy uoc "N Ri5 dư M Cái" da dung o Bao gia Aloha/The kho hang hoa. Goi voi (soLuong, heSo,
// donViCoBan, donViQuyDoi) - vd fmtDualUnit(23, 5, 'Cái', 'Ri') => "23 Cái (4 Ri5 dư 3 Cái)".
/* ================================================================================================
   v6.31 — QUY TAC "DON VI GOP" DUNG CHUNG TOAN HE THONG  (thay cho viec so ten voi 'Ri')
   ------------------------------------------------------------------------------------------------
   TRUOC: he thong hoi "don vi nay co ten la Ri khong?" -> ai khai don vi gop ten khac (Tá, Thùng...)
          la KHONG nhan he so -> tru ton thieu gap <ty le> lan, khong bao loi gi.
   NAY:   hoi "don vi nay CO PHAI la DON VI QUY DOI cua CHINH ma hang do khong?"
          -> khai ten gi cung chay dung, va du lieu cu (DonViQuyDoi = 'Ri') cho ket qua Y HET nhu truoc.

   `laDonViGop(donVi, mh)`  : so luong ghi theo don vi nay co phai NHAN he so khong.
   `donViChinhLaGop(mh)`    : ton kho cua ma hang nay dang luu theo don vi GOP (phai CHIA khi quy tu goc).
   `mh` = object co { DonViCoBan, DonViQuyDoi }.

   NHANH TUONG THICH NGUOC: ma hang chua khai DonViQuyDoi thi van hieu 'Ri' la don vi gop —
   go bo duoc khi moi ma hang deu da khai day du DVT quy doi.
   ================================================================================================ */
function chuanDV(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
function laDonViGop(donVi, mh) {
  const dv = chuanDV(donVi), qd = chuanDV(mh && mh.DonViQuyDoi);
  if (qd) return dv === qd;
  return dv === 'ri';
}
function donViChinhLaGop(mh) {
  const cb = chuanDV(mh && mh.DonViCoBan), qd = chuanDV(mh && mh.DonViQuyDoi);
  if (qd) return cb === qd;
  return cb === 'ri';
}
/* Danh sach <option> don vi tinh LAY TU DANH MUC, nhung LUON GIU gia tri dang luu du no khong con
   trong danh muc — neu khong, mo form sua roi bam Luu la don vi bi doi am tham sang dong dau danh sach,
   keo theo ton kho bi dien giai lai sai gap <ty le> lan. */
function optDonVi(dsDonVi, dangChon, opts) {
  opts = opts || {};
  const ds = (dsDonVi || []).map(x => (typeof x === 'string' ? x : x.TenDonVi)).filter(Boolean);
  const chon = String(dangChon == null ? '' : dangChon).trim();
  if (chon && !ds.some(x => String(x).trim() === chon)) ds.unshift(chon);
  const dau = opts.choTrong ? `<option value="">${escapeHtml(opts.nhanTrong || '-- không chọn --')}</option>` : '';
  return dau + ds.map(x => `<option value="${escapeHtml(x)}" ${String(x).trim() === chon ? 'selected' : ''}>${escapeHtml(x)}</option>`).join('');
}

function fmtDualUnit(soLuong, heSo, donViCoBan, donViQuyDoi) {
  const n = Number(soLuong) || 0;
  const he = Number(heSo) || 1;
  const dvCoBan = escapeHtml(donViCoBan || 'Cái');
  const dvQuyDoi = escapeHtml(donViQuyDoi || 'Ri');
  if (he <= 1) return `${fmtNumber(n)} ${dvCoBan}`;
  // v5.46: nếu đơn vị chính là Ri (đơn vị LỚN) -> quy đổi ra Cái = NHÂN hệ số (chẵn), VD "50 Ri (= 300 Cái)".
  // (Trước đây luôn CHIA -> sai khi đơn vị chính là Ri, ra "8 Cái6 dư 2 Ri" vô nghĩa.)
  if (donViChinhLaGop({ DonViCoBan: donViCoBan, DonViQuyDoi: donViQuyDoi })) {
    return `${fmtNumber(n)} ${dvCoBan} (= ${fmtNumber(n * he)} ${dvQuyDoi})`;
  }
  // đơn vị chính là Cái (đơn vị NHỎ) -> quy đổi ra Ri = CHIA lấy thương + phần dư Cái.
  const soQuyDoi = Math.trunc(n / he);
  const du = n - soQuyDoi * he;
  const duPart = du !== 0 ? ` dư ${fmtNumber(du)} ${dvCoBan}` : '';
  return `${fmtNumber(n)} ${dvCoBan} (${fmtNumber(soQuyDoi)} ${dvQuyDoi}${he}${duPart})`;
}

// v5.21 (muc 1/2, yeu cau "Làm lại dòng tổng cộng... đơn vị tính chính là ri thì đơn vị quy đổi sẽ là
// ri x hệ số quy đổi (cái)"): dinh dang dong "Tong cong" CUA CAU TRUC VAI - KHAC ban chat voi fmtDualUnit()
// o tren (vay muon tu The kho hang hoa, LUON CHIA - dung cho N Cai -> M Ri). Cau truc vai thi NGUOC LAI:
// SL da la don vi CHINH (vd Ri, nguoi dung nhap truc tiep), can NHAN (hoac CHIA, tuy dong danh muc) voi
// He so de ra don vi QUY DOI - xem DanhMucDonViQuyDoi (migration_v521.sql). donViQuyDoi/phepTinh de
// trong/null (chua chon dong danh muc nao o Ra lenh SX) -> chi hien SL don vi chinh, khong quy doi gi ca.
function fmtQuyDoi(total, heSo, phepTinh, donViChinh, donViQuyDoi) {
  const n = Number(total) || 0;
  const he = Number(heSo) || 1;
  const dvChinh = escapeHtml(donViChinh || 'Cái');
  if (!donViQuyDoi || !phepTinh || he === 1) return `${fmtNumber(n)} ${dvChinh}`;
  const dvQuyDoi = escapeHtml(donViQuyDoi);
  const ketQua = phepTinh === 'Chia' ? (n / he) : (n * he);
  const dauPhep = phepTinh === 'Chia' ? '÷' : '×';
  /* v7.74: BỎ CẶP NGOẶC, giữ nguyên thông tin quy đổi (Nguyen chốt).
     Trước:  "240 Ri (×5 = 1.200 Cái)"      Nay:  "240 Ri × 5 = 1.200 Cái"
     Sửa ở ĐÂY nên đổi đồng loạt 10 chỗ đang dùng: bản in lệnh SX, dòng Tổng cộng trong form Ra lệnh
     SX (cả thêm mới lẫn sửa), danh sách lệnh SX, popup chi tiết đơn, sổ cắt — không để hai kiểu
     hiển thị lệch nhau giữa màn hình và tờ giấy in. */
  return `${fmtNumber(n)} ${dvChinh} ${dauPhep} ${fmtNumber(he)} = ${fmtNumber(ketQua)} ${dvQuyDoi}`;
}

function opt(list, valueKey, labelKey, selected) {
  return list.map(item => `<option value="${item[valueKey]}" ${String(item[valueKey]) === String(selected) ? 'selected' : ''}>${escapeHtml(item[labelKey])}</option>`).join('');
}

// v5.3: giao (AND) quyen cap PHAN HE (vd user.permissions.QLSX, da tinh san nhom+override user o
// backend) voi quyen RIENG theo TUNG CHUC NANG (user.chucNangPerm['QLSX:orders'] - xem migration_v53.sql
// + loadUserContext.js) de ra quyen CUOI CUNG cho DUNG 1 tab/man hinh dang mo. Chuc nang chi co the
// SIET CHAT THEM (an nut Sua/Xoa), khong the noi rong hon quyen cap phan he. Goi ham nay THAY CHO viec
// dung thang user.permissions[moduleCode] moi khi 1 man hinh con (renderX(perm)) quyet dinh hien nut
// Sua/Xoa - tham so maChucNang phai KHOP DUNG voi key cua tab dang mo (activeTab / getTabs()).
function effectivePerm(user, moduleCode, maChucNang, modulePerm) {
  if (user && user.isAdmin) return { canView: true, canCreate: true, canEdit: true, canDelete: true };
  const base = modulePerm || { canView: false, canCreate: false, canEdit: false, canDelete: false };
  const cn = user && user.chucNangPerm && user.chucNangPerm[moduleCode + ':' + maChucNang];
  if (!cn) return base; // khong co dong cau hinh rieng cho chuc nang nay -> khong bi han che them
  return {
    canView: !!base.canView && !!cn.canView,
    canCreate: !!base.canCreate && !!cn.canEdit, // "them" o cap chuc nang gop chung voi "sua" (xem auth.js actionFromMethod)
    canEdit: !!base.canEdit && !!cn.canEdit,
    canDelete: !!base.canDelete && !!cn.canDelete
  };
}

// Phim Esc dong moi popup form dang mo (dung 1 listener chung gan luc mo modal, tu go bo khi dong -
// khong dung listener toan cuc thuong truc de tranh xung dot voi cac o input/form khac tren trang).
let __modalEscHandler = null;
let __modalDragMoveHandler = null;
let __modalDragUpHandler = null;

// v5.3 (muc 1): form nhap lieu to gap doi mac dinh (xem .modal trong style.css) + keo di chuyen +
// resize (keo goc) + thu nho ("thu nho de xem cai khac xong tiep tuc lam"). Thanh keo (.modal-dragbar)
// duoc CHEN THEM boc ngoai innerHtml goc cua tung man hinh goi ham nay - KHONG doi cau truc ho da co
// (h3, form...) nen moi cho goi modal.querySelector('#id')/'.modal' hien tai van chay dung nhu cu.
// Khi THU NHO: modal co lai thanh 1 thanh nho goc man hinh + backdrop chuyen "trong suot, xuyen click"
// (pointer-events:none) de nguoi dung thao tac binh thuong voi man hinh phia sau, bam lai thanh de mo
// tiep - dung nhu yeu cau "xem cai khac xong tiep tuc lam", khong mat du lieu dang nhap do.
// Bam nen sau modal KHONG CON tu dong dong nhu truoc (de tranh mat du lieu nho tay); dong bang nut
// ✕ tren thanh keo hoac phim Esc.
// opts.onClose (tuy chon): ham duoc goi THAY VI dong han khi bam ✕/Esc - dung cho truong hop 1 modal
// con (vd "Dat hang nhanh") can QUAY VE modal cha (vd "Chi tiet ma hang") thay vi mat het luon (v5.3 muc 2).
/* ==================================================================================================
   v5.97 — CỬA SỔ LỒNG NHAU: ĐÓNG THÌ QUAY VỀ BẢNG TRƯỚC, KHÔNG THOÁT SẠCH
   Trước đây openModal() gọi closeModal() ở dòng đầu -> mở bảng con là XÓA HẲN bảng cha, nên đóng bảng
   con là mất hết, phải bấm lại từ đầu. Nay giữ 1 NGĂN XẾP (stack): mở bảng con thì bảng cha được ẨN
   (giữ nguyên DOM, giữ nguyên chỗ đang cuộn/đang gõ); đóng bảng con thì bảng cha HIỆN LẠI y như cũ.

   XỬ LÝ PATTERN "ĐÓNG RỒI MỞ LẠI DANH SÁCH": rất nhiều màn hình đang viết `closeModal(); openDanhSach()`
   (lưu xong thì vẽ lại danh sách). Nếu coi đó là "mở bảng con" thì ngăn xếp cứ dày lên và bảng cha cũ
   (dữ liệu lỗi thời) nằm bên dưới. Cách nhận biết: closeModal() ghi lại MỐC THỜI GIAN; nếu openModal()
   xảy ra trong vòng 600ms sau đó thì hiểu là MỞ THAY THẾ -> hủy bảng đang hiện thay vì đẩy xuống stack.
   Muốn chắc chắn thay thế: openModal(html, { thayThe: true }). Muốn thoát sạch: closeModal({ tatCa: true }).
   ================================================================================================== */
let __modalStack = [];          // các modal đang bị che (mới nhất ở cuối)
let __modalVuaDongLuc = 0;      // mốc closeModal() gần nhất (dùng cho quy tắc 600ms ở trên)
const __MODAL_TOI_DA = 8;       // chặn ngăn xếp dày vô hạn nếu có màn hình nào lỡ mở lồng liên tục

function __modalThaoHandlers(bd) {
  const h = bd && bd.__handlers;
  if (!h) return;
  if (h.esc) document.removeEventListener('keydown', h.esc);
  if (h.move) document.removeEventListener('pointermove', h.move);
  if (h.up) document.removeEventListener('pointerup', h.up);
}
function __modalGanHandlers(bd) {
  const h = bd && bd.__handlers;
  if (!h) return;
  if (h.esc) document.addEventListener('keydown', h.esc);
  if (h.move) document.addEventListener('pointermove', h.move);
  if (h.up) document.addEventListener('pointerup', h.up);
}
function __modalHuy(bd) {
  if (!bd) return;
  if (bd.__selObserver) { try { bd.__selObserver.disconnect(); } catch (e) { } }
  __modalThaoHandlers(bd);
  bd.remove();
}
// Đóng SẠCH mọi cửa sổ (dùng khi chuyển hẳn sang phân hệ/màn hình khác — xem switchModule ở app.js).
function closeAllModals() { closeModal({ tatCa: true }); }

function openModal(innerHtml, opts) {
  opts = opts || {};
  const dangHien = document.getElementById('__modal');
  if (dangHien) {
    const thayThe = opts.thayThe || (Date.now() - __modalVuaDongLuc) < 600;
    if (thayThe) {
      __modalHuy(dangHien);
    } else {
      dangHien.removeAttribute('id');       // chỉ modal TRÊN CÙNG mới mang id __modal
      dangHien.style.display = 'none';
      __modalThaoHandlers(dangHien);        // tránh Esc/kéo-thả của bảng cha ăn sự kiện của bảng con
      __modalStack.push(dangHien);
      while (__modalStack.length > __MODAL_TOI_DA) __modalHuy(__modalStack.shift());
    }
  }
  __modalVuaDongLuc = 0;
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.id = '__modal';
  backdrop.innerHTML = `<div class="modal">
      <div class="modal-dragbar" title="Kéo để di chuyển">
        <span class="modal-dragbar-grip">⠿⠿</span>
        <span class="modal-dragbar-spacer"></span>
        <button type="button" class="modal-btn-min" title="Thu nhỏ để xem màn hình khác, bấm lại để mở tiếp">–</button>
        <button type="button" class="modal-btn-close" title="Đóng (Esc)">✕</button>
      </div>
      <div class="modal-body">${innerHtml}</div>
    </div>`;
  document.body.appendChild(backdrop);
  const doClose = () => { if (opts.onClose) opts.onClose(); else closeModal(); };
  __modalEscHandler = (e) => { if (e.key === 'Escape') doClose(); };
  document.addEventListener('keydown', __modalEscHandler);

  const modalEl = backdrop.querySelector('.modal');
  const dragbar = backdrop.querySelector('.modal-dragbar');
  const btnMin = backdrop.querySelector('.modal-btn-min');
  const btnClose = backdrop.querySelector('.modal-btn-close');

  // v5.97: đang có bảng cha bên dưới -> nói rõ bấm ✕ là QUAY LẠI, không phải thoát hết.
  if (__modalStack.length) btnClose.title = 'Quay lại bảng trước (Esc)';
  btnClose.addEventListener('click', doClose);

  let minimized = false;
  btnMin.addEventListener('click', () => {
    minimized = !minimized;
    modalEl.classList.toggle('minimized', minimized);
    backdrop.classList.toggle('passthrough', minimized);
    btnMin.textContent = minimized ? '▢' : '–';
    btnMin.title = minimized ? 'Mở lại' : 'Thu nhỏ để xem màn hình khác, bấm lại để mở tiếp';
  });
  // Bam vao thanh keo luc dang thu nho = mo lai luon (khong can nham dung nut nho ti).
  dragbar.addEventListener('click', () => { if (minimized) btnMin.click(); });

  // Keo tha bang chuot/cham (Pointer Events gop chung ca 2) - dung transform:translate() de khong
  // pha vo canh giua flexbox cua backdrop luc chua keo lan nao; gioi han khong keo mat het ra ngoai
  // man hinh de luon con thay duoc thanh keo/nut dong.
  let dragging = false, startX = 0, startY = 0, curX = 0, curY = 0;
  dragbar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || minimized) return;
    dragging = true;
    startX = e.clientX - curX; startY = e.clientY - curY;
    modalEl.classList.add('dragging');
  });
  __modalDragMoveHandler = (e) => {
    if (!dragging) return;
    const margin = 40;
    curX = Math.min(Math.max(e.clientX - startX, margin - window.innerWidth), window.innerWidth - margin);
    curY = Math.min(Math.max(e.clientY - startY, margin - window.innerHeight), window.innerHeight - margin);
    modalEl.style.transform = `translate(${curX}px, ${curY}px)`;
  };
  __modalDragUpHandler = () => { dragging = false; modalEl.classList.remove('dragging'); };
  document.addEventListener('pointermove', __modalDragMoveHandler);
  document.addEventListener('pointerup', __modalDragUpHandler);
  // v5.97: giữ bộ handler NGAY TRÊN phần tử để lát nữa quay về bảng cha thì gắn lại đúng bộ của nó
  // (3 biến __modal*Handler chỉ giữ được của modal trên cùng).
  backdrop.__handlers = { esc: __modalEscHandler, move: __modalDragMoveHandler, up: __modalDragUpHandler };

  // v5.51: mọi <select> trong modal thành ô "gõ để tìm" + tự áp cho các dòng thêm động (Thêm cây/Thêm dòng...).
  const __mbody = backdrop.querySelector('.modal-body');
  // v7.63: bọc CẢ <select> LẪN <input list="..."> — xem enhanceDatalists().
  enhanceInputs(__mbody);
  try {
    backdrop.__selObserver = new MutationObserver(muts => {
      for (const m of muts) for (const n of m.addedNodes) if (n && n.nodeType === 1) enhanceInputs(n);
      // v5.61.1: nội dung trong modal đổi (thêm dòng, đổi bản...) -> đo lại chiều cao thanh công cụ dính.
      if (typeof capNhatThanhCongCuDinh === 'function') capNhatThanhCongCuDinh(modalEl);
    });
    backdrop.__selObserver.observe(__mbody, { childList: true, subtree: true });
  } catch (e) {}
  // v5.61.1: thanh công cụ ở đầu modal cũng đứng yên khi cuộn trong modal.
  if (typeof capNhatThanhCongCuDinh === 'function') {
    setTimeout(() => capNhatThanhCongCuDinh(modalEl), 0);
  }

  return backdrop;
}

/* ================================================================================================
   v5.61.1: THANH CÔNG CỤ ĐỨNG YÊN khi cuộn + đẩy dòng tiêu đề bảng xuống dưới thanh đó.
   Vì sao cần JS: chiều cao thanh công cụ THAY ĐỔI (nhiều nút thì xuống 2 dòng, màn hình hẹp thì
   xuống 3 dòng) nên không thể đặt cứng bằng CSS. Ở đây chỉ ĐO chiều cao rồi gán biến --bar-h cho
   vùng cuộn; CSS lo phần còn lại (xem style.css: .toolbar.sticky-bar và table thead th).
   Chỉ thanh Ở ĐẦU vùng cuộn mới được dính — tránh dính nhầm thanh nút nằm giữa form.
   ================================================================================================ */
function capNhatThanhCongCuDinh(scroller) {
  if (!scroller || scroller.nodeType !== 1) return;
  try {
    // Khoảng cách từ đỉnh phần tử tới đỉnh NỘI DUNG của vùng cuộn (không phụ thuộc đang cuộn tới đâu).
    const cachDau = (el) => el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    const hienDuoc = (el) => el && el.offsetParent !== null;

    scroller.querySelectorAll('.tabs.sticky-tabs').forEach(el => el.classList.remove('sticky-tabs'));
    scroller.querySelectorAll('.toolbar.sticky-bar').forEach(el => el.classList.remove('sticky-bar'));

    // v5.82 — ĐIỆN THOẠI/MÁY TÍNH BẢNG (≤900px): KHÔNG dính thanh tab và thanh công cụ. Lý do:
    //  (1) trên màn hình hẹp thanh công cụ xếp DỌC, cao 150–250px -> dính lại thì che gần hết bảng;
    //  (2) bảng rộng hơn màn hình nên vùng cuộn còn CUỘN NGANG; thanh công cụ chỉ rộng bằng màn hình
    //      nên khi cuộn ngang nó trượt ra ngoài, để lại khoảng TRONG SUỐT -> dòng dữ liệu lộ lên phía
    //      trên, trông như "tiêu đề bảng nằm giữa bảng" (đúng lỗi trong 2 ảnh người dùng gửi).
    // Bỏ dính 2 thanh này -> tiêu đề bảng dính ngay đỉnh vùng cuộn (--tabs-h/--bar-h = 0), không đè.
    const heHep = (window.innerWidth || document.documentElement.clientWidth || 0) <= 900;

    // 0) MỐC GỐC: trong cửa sổ bật lên, thanh tiêu đề cửa sổ (kéo/đóng) đã dính sẵn ở trên cùng
    //    -> mọi thứ dính bên dưới phải trừ đi chiều cao của nó, nếu không sẽ bị che.
    // v5.82: lấy ĐÚNG trị số `top` đang áp cho thanh tiêu đề (máy tính -22px, điện thoại -16px vì
    // modal đổi padding) thay vì cứng 22 — trước đây trên điện thoại lệch 6px nên có khe hở.
    const dragbar = scroller.querySelector(':scope > .modal-dragbar');
    let top0 = 0;
    if (dragbar && dragbar.offsetParent !== null) {
      const buTru = parseFloat(getComputedStyle(dragbar).top) || 0;   // số âm
      top0 = Math.max(0, dragbar.offsetHeight + buTru);
    }
    scroller.style.setProperty('--top0', top0 + 'px');

    // 1) THANH TAB — nằm trên cùng màn hình chức năng.
    let tabsH = 0;
    const tabs = scroller.querySelector('.tabs');
    if (!heHep && hienDuoc(tabs) && cachDau(tabs) < 120) {
      tabs.classList.add('sticky-tabs');
      tabsH = tabs.offsetHeight;
    }
    scroller.style.setProperty('--tabs-h', tabsH + 'px');

    // 2) THANH CÔNG CỤ (nút + bộ lọc) — ngay dưới thanh tab. Ngưỡng nới rộng vì có thể nằm sau tab.
    let barH = 0;
    const bar = scroller.querySelector('.toolbar');
    if (!heHep && hienDuoc(bar) && cachDau(bar) < tabsH + 220) {
      bar.classList.add('sticky-bar');
      barH = bar.offsetHeight;
    }
    scroller.style.setProperty('--bar-h', barH + 'px');

    // 3) BẢNG 2 DÒNG TIÊU ĐỀ (vd Đơn khách đặt hàng: dòng tên cột + dòng ô lọc): đo ĐÚNG chiều cao
    //    dòng 1 để dòng 2 dính khít bên dưới. Trước đây CSS đoán cứng 34px -> ô lọc cao hơn thì
    //    dòng 2 đè lên dòng 1 (hoặc hở 1 vạch). Chỉ đo bảng nào thật sự có 2 dòng tiêu đề.
    scroller.querySelectorAll('table').forEach(tb => {
      const dong = tb.querySelectorAll('thead tr');
      if (dong.length > 1 && dong[0].offsetHeight) tb.style.setProperty('--th-h', dong[0].offsetHeight + 'px');

      // v5.82 — VÙNG CUỘN LỒNG TRONG: rất nhiều màn hình bọc bảng bằng div có overflow:auto
      // (bảng lương, chấm công, sổ cắt, phân công may, bảng kê...). Bảng dính vào CHÍNH div đó, nhưng
      // 3 biến --top0/--tabs-h/--bar-h lại THỪA HƯỞNG của màn hình/cửa sổ bên ngoài -> tiêu đề bị đẩy
      // xuống 100–250px, ĐÈ LÊN các dòng đầu (nhìn như "tiêu đề nằm giữa bảng").
      // Xử lý CHUNG ở đây thay vì sửa từng màn hình: tìm vùng cuộn gần nhất của bảng, đặt lại = 0.
      // (class .lap-wrap/.bang-cuon trong style.css làm việc tương tự cho các bảng nhập liệu.)
      let cha = tb.parentElement;
      while (cha && cha !== scroller) {
        const st = getComputedStyle(cha);
        if (/(auto|scroll|overlay)/.test(st.overflowY) || /(auto|scroll|overlay)/.test(st.overflowX)) {
          cha.style.setProperty('--top0', '0px');
          cha.style.setProperty('--tabs-h', '0px');
          cha.style.setProperty('--bar-h', '0px');
          break;   // chỉ vùng cuộn GẦN NHẤT quyết định chỗ dính
        }
        cha = cha.parentElement;
      }
    });
    // 4) Dòng tiêu đề bảng tự dính dưới cùng chồng này (xem style.css: table thead th).
  } catch (e) { /* không để lỗi giao diện phụ làm hỏng màn hình */ }
}
function capNhatMoiThanhCongCuDinh() {
  capNhatThanhCongCuDinh(document.querySelector('.content'));
  const m = document.querySelector('#__modal .modal');
  if (m) capNhatThanhCongCuDinh(m);
}
// Nội dung màn hình được vẽ lại liên tục (mỗi lần đổi tab/lọc) -> theo dõi và đo lại, có gộp nhịp.
(function theoDoiThanhCongCu() {
  let hen = null;
  const chay = () => { clearTimeout(hen); hen = setTimeout(capNhatMoiThanhCongCuDinh, 60); };
  const batDau = () => {
    const c = document.querySelector('.content');
    if (c) { try { new MutationObserver(chay).observe(c, { childList: true, subtree: true }); } catch (e) {} }
    window.addEventListener('resize', chay);
    chay();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', batDau);
  else batDau();
})();

/* ==================================================================================================
   v7.63 — BỌC CẢ CÁC Ô NẰM NGOÀI MODAL.
   `openModal` đã bọc mọi ô trong `.modal-body`, nhưng có form vẽ thẳng vào vùng nội dung của tab
   (không qua modal). Thay vì đi soi từng màn xem cái nào trong modal cái nào không — soi kiểu đó
   sai một cái là màn đó lại "bấm không sổ danh sách" mà không ai biết — cứ theo dõi luôn `.content`.
   `enhanceOneSelect` / `enhanceOneDatalist` đều có cờ đánh dấu nên gọi lại KHÔNG bọc hai lần.
   ================================================================================================== */
(function boc0Ngoai() {
  const chay = () => { const c = document.querySelector('.content'); if (c) enhanceInputs(c); };
  const batDau = () => {
    const c = document.querySelector('.content');
    if (!c) return;
    let hen = null;
    const gopNhip = () => { clearTimeout(hen); hen = setTimeout(chay, 60); };
    try { new MutationObserver(gopNhip).observe(c, { childList: true, subtree: true }); } catch (e) { }
    chay();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', batDau);
  else batDau();
})();

// v5.51: Nâng cấp MỌI <select> trong 1 vùng thành ô "gõ để tìm trong danh sách" (combobox).
// GIỮ NGUYÊN <select> gốc (ẩn đi) làm nguồn giá trị -> mọi code đọc .value / lắng nghe 'change' /
// nạp lại <option> qua opt() vẫn chạy y như cũ. Opt-out 1 select: thêm thuộc tính data-nosearch.
function enhanceSelects(root) {
  if (!root || root.nodeType !== 1) return;
  const list = [];
  if (root.tagName === 'SELECT') list.push(root);
  if (root.querySelectorAll) root.querySelectorAll('select').forEach(s => list.push(s));
  list.forEach(enhanceOneSelect);
}
function enhanceOneSelect(sel) {
  if (!sel || sel.multiple || sel.dataset.ssEnhanced != null || sel.dataset.nosearch != null) return;
  sel.dataset.ssEnhanced = '1';
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'ss-input ss-combo';
  input.autocomplete = 'off';
  input.placeholder = 'Gõ để tìm...';
  if (sel.required) sel.required = false;   // <select> ẩn + required sẽ lỗi "not focusable"; validate bằng JS như cũ
  /* ================================================================================================
     🔴 v11.17 — Ô MỚI PHẢI THỪA HƯỞNG BỀ RỘNG CỦA <select> GỐC.

     Nguyen báo "ô chọn kỳ chiếm trọn một dòng" SÁU lượt. Năm bản vá trước đều trượt vì tôi nhắm vào
     thẻ `<select>` — mà hàm này ẨN nó đi (`display:none`) và dựng một `<input class="ss-input">`
     đứng trước. Ô người dùng NHÌN THẤY là cái input đó, và nó KHÔNG mang id, KHÔNG mang class của
     select gốc ⇒ mọi quy tắc CSS kiểu `#pNam` / `.o-ky` / `.toolbar select` đều bám vào phần tử
     đang bị ẩn, không ảnh hưởng gì tới thứ đang hiện. `.ss-input { width:100% }` thắng tuyệt đối.

     Nhận ra ô chọn kỳ bằng CẢ HAI đường: lớp `o-ky` (bản .js mới) HOẶC id quen thuộc (có trong mọi
     bản .js cũ) — để không lại phụ thuộc đúng một file phải tươi (§0.1-4).

     `size` = số ký tự của lựa chọn DÀI NHẤT: với <input>, `width:auto` đo theo `size` chứ không đo
     theo nội dung. Không gõ cứng px — thêm lựa chọn dài hơn thì ô tự rộng ra, không cắt chữ.
     ================================================================================================ */
  /* ------------------------------------------------------------------------------------------------
     v11.18 (Nguyen 22/12/2026: *"rà soát lại hết các chức năng có ô nào như vậy sửa lại hết"*).

     Không đi gắn lớp cho ~20 chỗ dựng ô lọc — làm vậy là 20 cơ hội gõ nhầm trong file đang chạy
     thật, và màn viết sau lại sót. Quyết ngay tại đây bằng NGỮ CẢNH DOM THẬT, nên đúng cho cả màn
     chưa viết (§0.2).

     RỘNG VỪA ĐỦ CHỮ cho mọi ô chọn, TRỪ bốn chỗ full width là CHỦ Ý:
       · `.form-row`   — ô của biểu mẫu, xếp thành cột đều nhau (122 ô)
       · `<td>`/`<th>` — ô nhập trong bảng, phải vừa đúng bề ngang cột (34 ô)
       · `.lap-table`  — lưới lập phiếu
       · `tr.hang-loc` — hàng lọc dưới tiêu đề bảng, phải THẲNG CỘT, co lại là lệch hết
     Lối thoát: thêm `data-rong` vào <select> nào muốn giữ full width.
     ------------------------------------------------------------------------------------------------ */
  const GIU_FULL = '.form-row, td, th, .lap-table, tr.hang-loc';
  let trongONhap = false;
  try { trongONhap = !!(sel.closest && sel.closest(GIU_FULL)); } catch (e) { trongONhap = false; }
  const laONgan = sel.classList.contains('o-ky') || (!trongONhap && sel.dataset.rong == null);
  if (laONgan) {
    input.classList.add('o-ky');
    const dai = Array.from(sel.options).reduce((a, o) => Math.max(a, String(o.text || '').length), 0);
    /* `width:auto` trên <input> đo theo `size`, không đo theo nội dung.
       Chặn trên 40 để một lựa chọn dài bất thường (tên khách, tên vải) không kéo ô ra cả dòng;
       chặn dưới 6 để ô rỗng vẫn bấm được. */
    input.size = Math.max(6, Math.min(40, dai + 1));
  }
  sel.style.display = 'none';
  sel.parentNode.insertBefore(input, sel);

  let panel = null, hi = -1, shown = [];
  function syncText() { const o = sel.options[sel.selectedIndex]; input.value = o ? o.text : ''; input.disabled = sel.disabled; }
  function reposition() { if (!panel) return; __ssDatPanel(panel, input.getBoundingClientRect(), 200); }   // v11.28: lật lên khi dưới hết chỗ
  function close() { if (panel) { panel.remove(); panel = null; window.removeEventListener('scroll', reposition, true); window.removeEventListener('resize', reposition); } hi = -1; }
  function build(showAll) {
    const typed = showAll ? '' : input.value.trim().toLowerCase();
    const all = Array.from(sel.options);
    /* v8.14: 60 -> 300. Nguyen bao mau "Trang" co san trong danh muc Mau sac nhung khong hien trong
       o chon mau luc "Tao phieu nhap kho vai". Danh sach sap XEP THEO BANG CHU CAI (backend ORDER BY
       TenMau) - danh muc nao vuot 60 dong la moi dong TU VI TRI 60 tro di (vd "Trang" thuong nam gan
       cuoi bang chu cai) BIEN MAT khoi goi y khi o CON TRONG (showAll), du van con nguyen trong <select>
       goc - chi hien lai duoc neu go dung chu de LOC xuong duoi 60. Nang gioi han len 300 (du choi voi
       moi danh muc kieu nay trong he thong) - render vai tram <div> van re, khong dang lo hieu nang. */
    shown = (typed ? all.filter(o => o.text.toLowerCase().includes(typed)) : all).slice(0, 300);
    if (!shown.length) { close(); return; }
    if (!panel) { panel = document.createElement('div'); panel.className = 'ss-dropdown'; document.body.appendChild(panel); window.addEventListener('scroll', reposition, true); window.addEventListener('resize', reposition); }
    reposition(); hi = -1;
    panel.innerHTML = shown.map((o, i) => `<div class="ss-option" data-i="${i}">${escapeHtml(o.text)}</div>`).join('');
    Array.from(panel.children).forEach((el, i) => el.addEventListener('mousedown', (e) => { e.preventDefault(); pick(shown[i]); }));
  }
  function pick(o) { if (!o) return; sel.value = o.value; input.value = o.text; close(); sel.dispatchEvent(new Event('change', { bubbles: true })); }
  function hl() { if (!panel) return; Array.from(panel.children).forEach((el, i) => el.classList.toggle('ss-option-active', i === hi)); if (panel.children[hi]) panel.children[hi].scrollIntoView({ block: 'nearest' }); }

  syncText();
  try { new MutationObserver(syncText).observe(sel, { childList: true, attributes: true, attributeFilter: ['disabled'] }); } catch (e) {}
  sel.addEventListener('change', syncText);
  input.addEventListener('focus', () => { syncText(); input.select(); build(true); });
  /* v7.63: BẤM CHUỘT VÀO LÀ SỔ DANH SÁCH RA — kể cả khi ô đang có sẵn giá trị và đang được focus.
     Trước đây chỉ có sự kiện `focus`, mà focus KHÔNG bắn lại khi ô đã được focus sẵn: chọn xong một
     giá trị rồi muốn đổi thì bấm vào không thấy gì, phải xóa chữ đi mới hiện danh sách.
     Đang mở panel thì bấm để đặt con trỏ giữa chữ vẫn được — không dựng lại. */
  input.addEventListener('click', () => { if (!panel) { input.select(); build(true); } });
  input.addEventListener('input', () => build(false));
  input.addEventListener('blur', () => setTimeout(() => { close(); syncText(); }, 150));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!panel) build(true); else { hi = Math.min(shown.length - 1, hi + 1); hl(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (panel) { hi = Math.max(0, hi - 1); hl(); } }
    /* v7.18 — SỬA LỖI MẤT DÒNG VỪA GÕ.
       Cũ: Enter chỉ chọn khi đã bấm mũi tên xuống (hi >= 0). Người dùng gõ mã rồi Enter luôn (thói
       quen bình thường) thì KHÔNG có option nào được chọn — <select> ẩn vẫn rỗng — mà vì ô nằm trong
       <form> nên Enter LƯU LUÔN PHIẾU. Dòng vừa gõ bị lọc bỏ (không có mã hàng) nên phiếu lưu thiếu
       dòng đó, không báo lỗi gì: "thêm hàng vào mà tồn kho không đổi".
       Nay: đang mở danh sách gợi ý thì Enter LUÔN chọn (dòng đang tô, hoặc gợi ý ĐẦU TIÊN) và chặn
       submit — muốn lưu thì bấm Enter lần nữa hoặc bấm nút Lưu. */
    else if (e.key === 'Enter') {
      if (panel && shown.length) { e.preventDefault(); pick(shown[hi >= 0 ? hi : 0]); }
    }
    else if (e.key === 'Escape') { close(); }
  });
}

/* ==================================================================================================
   v7.63 — Ô GÕ TỰ DO CÓ GỢI Ý (<input list="...">) : BẤM VÀO LÀ SỔ DANH SÁCH RA
   --------------------------------------------------------------------------------------------------
   VẤN ĐỀ: `<input list="dl">` dùng datalist SẴN CÓ của trình duyệt. Trình duyệt LỌC danh sách theo
   chữ đang có trong ô — ô đã có "Đen" thì bấm vào chỉ thấy các mục chứa "Đen", muốn xem cả danh sách
   phải XÓA chữ đi trước. Đó đúng là điều người dùng phàn nàn, và nó xảy ra ở MỌI phiếu:
     Ra lệnh SX (khách hàng, đơn vị công việc), Chỉ định vải (loại vải, màu), Tài liệu KT (đơn vị NPL),
     Phiếu nhập kho hàng (mã hàng, màu), Thẻ kho (mã hàng, màu, khách), Phụ kiện (mã phụ kiện).

   CÁCH LÀM: thay popup của trình duyệt bằng CHÍNH cái combobox mà `<select>` đang dùng (.ss-dropdown)
   — cùng giao diện, cùng phím tắt. Khác `enhanceOneSelect` một điểm quan trọng: ô này vẫn GÕ TỰ DO
   được (gõ tên màu mới, mã mới), nên KHÔNG ép phải chọn trong danh sách.

   ⚠️ Phải GỠ thuộc tính `list` sau khi bọc, kẻo hai danh sách chồng lên nhau (popup của trình duyệt
   + panel của mình). Tên datalist giữ ở `data-dl` để mỗi lần mở còn đọc lại — nhiều datalist được
   dựng lại sau khi tải dữ liệu, đọc một lần rồi nhớ là hiện danh sách cũ.
   ================================================================================================== */
function enhanceDatalists(root) {
  if (!root || root.nodeType !== 1) return;
  const ds = [];
  if (root.tagName === 'INPUT' && root.getAttribute('list')) ds.push(root);
  if (root.querySelectorAll) root.querySelectorAll('input[list]').forEach(i => ds.push(i));
  ds.forEach(enhanceOneDatalist);
}
function enhanceOneDatalist(input) {
  if (!input || input.dataset.dlEnhanced != null || input.dataset.nosearch != null) return;
  const id = input.getAttribute('list');
  if (!id) return;
  input.dataset.dlEnhanced = '1';
  input.dataset.dl = id;
  input.removeAttribute('list');      // tắt popup gốc của trình duyệt
  input.setAttribute('autocomplete', 'off');

  let panel = null, hi = -1, shown = [], dangChon = false;
  function docMuc() {
    const dl = document.getElementById(input.dataset.dl);
    if (!dl) return [];
    return Array.from(dl.options).map(o => {
      const val = (o.value != null && o.value !== '') ? o.value : (o.textContent || '');
      const mo = String(o.textContent || '').trim();
      return { val: String(val), mo: (mo && mo !== String(val)) ? mo : '' };
    }).filter(x => x.val !== '');
  }
  function reposition() {
    if (!panel) return;
    __ssDatPanel(panel, input.getBoundingClientRect(), 200);   // v11.28: lật lên khi dưới hết chỗ
  }
  function close() {
    if (panel) {
      panel.remove(); panel = null;
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    }
    hi = -1;
  }
  function build(showAll) {
    const typed = showAll ? '' : String(input.value || '').trim().toLowerCase();
    const all = docMuc();
    // v8.14: 60 -> 300, cung ly do voi enhanceOneSelect() o tren (xem comment tai do).
    shown = (typed ? all.filter(x => (x.val + ' ' + x.mo).toLowerCase().includes(typed)) : all).slice(0, 300);
    if (!shown.length) { close(); return; }
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'ss-dropdown';
      document.body.appendChild(panel);
      window.addEventListener('scroll', reposition, true);
      window.addEventListener('resize', reposition);
    }
    reposition(); hi = -1;
    panel.innerHTML = shown.map((x, i) => `<div class="ss-option" data-i="${i}"><b>${escapeHtml(x.val)}</b>${
      x.mo ? ` <span style="color:#5f6368;">· ${escapeHtml(x.mo)}</span>` : ''}</div>`).join('');
    Array.from(panel.children).forEach((el, i) =>
      el.addEventListener('mousedown', (e) => { e.preventDefault(); pick(shown[i]); }));
  }
  /* Chọn một mục: đặt giá trị rồi bắn CẢ `input` LẪN `change`. Các màn hình cũ nối tay bằng
     `.oninput` hoặc `.onchange` tùy chỗ — bắn thiếu một cái là có màn không cập nhật. `dangChon`
     chặn chính handler `input` của mình dựng lại panel vừa đóng. */
  function pick(x) {
    if (!x) return;
    dangChon = true;
    input.value = x.val;
    close();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    dangChon = false;
  }
  function hl() {
    if (!panel) return;
    Array.from(panel.children).forEach((el, i) => el.classList.toggle('ss-option-active', i === hi));
    if (panel.children[hi]) panel.children[hi].scrollIntoView({ block: 'nearest' });
  }

  input.addEventListener('focus', () => { input.select(); build(true); });
  // Bấm chuột vào ô ĐANG focus -> vẫn sổ đủ danh sách (focus không bắn lại lần hai).
  input.addEventListener('click', () => { if (!panel) { input.select(); build(true); } });
  input.addEventListener('input', () => { if (!dangChon) build(false); });
  input.addEventListener('blur', () => setTimeout(close, 150));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!panel) build(true); else { hi = Math.min(shown.length - 1, hi + 1); hl(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (panel) { hi = Math.max(0, hi - 1); hl(); } }
    /* Enter khi ĐANG tô một dòng thì chọn dòng đó và chặn submit. KHÁC ô <select>: ở đây KHÔNG tự
       chọn gợi ý đầu tiên — ô này gõ tự do được, người dùng gõ tên màu MỚI rồi Enter là hợp lệ,
       tự thay bằng gợi ý gần giống sẽ ghi sai dữ liệu. */
    else if (e.key === 'Enter') { if (panel && hi >= 0) { e.preventDefault(); pick(shown[hi]); } else close(); }
    else if (e.key === 'Escape') { close(); }
  });
}

/* ==================================================================================================
   v7.84 — CỘT STT TỰ ĐỘNG CHO MỌI BẢNG.

   Nguyen: "chỉ cần làm cột stt cho các bảng còn lại". Quét ra 215 bảng, 95 đã có STT, thiếu 120.

   VÌ SAO LÀM TỰ ĐỘNG THAY VÌ SỬA TAY 120 CHỖ:
     · 120 chỗ sửa tay là 120 cơ hội quên đổi `colspan` của dòng "chưa có dữ liệu" (lệch 1 ô, không
       vỡ JS, chỉ xô lệch bảng — đúng lớp lỗi vừa gặp ở v7.83);
     · bảng thêm mới sau này lại phải nhớ, mà không ai nhớ;
     · lọc / sắp xếp phải đánh lại số — sửa tay thì mỗi màn một kiểu.
   Đi cùng đường với `enhanceONgay` của v7.76 (mọi ô ngày dd/mm/yyyy): một bộ nâng cấp DOM tại chỗ,
   cưỡi trên đúng hai móc sẵn có (`openModal` bọc `.modal-body`, MutationObserver theo `.content`).

   QUY TẮC BỎ QUA — bảng nào KHÔNG nên có STT thì khai `data-nostt` ngay trên thẻ <table> (hoặc trên
   một thẻ bọc ngoài). Dùng cho ma trận phân quyền, bảng thống kê một dòng, bảng khai cấu hình.
   Chọn cách "mặc định CÓ, khai để BỎ" chứ không ngược lại: bảng mới sinh ra là tự có STT, còn nếu
   mặc định phải khai `data-stt` thì y như cũ — thêm bảng là quên.

   ⚠️ ĐÁNH LẠI SỐ THEO DÒNG ĐANG HIỆN (Nguyen chọn): lọc còn 5 dòng thì STT là 1..5, đọc liền mạch
   và đếm được ngay còn bao nhiêu dòng. `wireTableSearch` ẩn dòng bằng `style.display`, còn
   `wireTableSort` thì đổi thứ tự `<tr>` — nên phải theo dõi CẢ thuộc tính CẢ childList.
   ================================================================================================== */
const STT_NHAN = 'STT';
/* v7.90 — BỀ RỘNG Ô STT. Nguyen: "cột stt thể hiện mỗi số thôi để kích thước đủ 2 số là được".
   38px = đủ 2 chữ số + đúng chữ "STT" ở tiêu đề; padding bóp lại còn 4px hai bên (mặc định của ô
   trong `.phieu-ke` là 11px mỗi bên, tức riêng padding đã ăn 22px — hơn cả chỗ đặt 2 chữ số). */
const STT_RONG = '38px';
/* Ô "trải hết bảng" = dòng thông báo (chưa có dữ liệu / không tìm thấy) hoặc dòng ghi chú cuối bảng.
   Những dòng này KHÔNG được thêm ô mới — phải NỚI colspan, kẻo bảng lệch đúng 1 ô.

   ⚠️ `soCot > 1` là điều kiện BẮT BUỘC: bảng CHỈ CÓ MỘT CỘT (danh mục "Tên loại phụ kiện", "Tên
   mẫu"...) thì mọi dòng dữ liệu đều là "một ô, colspan 1 >= 1" — thiếu điều kiện này là cả bảng
   không dòng nào được thêm ô STT, mà lại còn bị nới colspan thành 2. Đã vỡ đúng như vậy khi làm. */
function __oTraiHet(tr, soCot) {
  const o = tr.children;
  if (o.length !== 1) return null;
  if (o[0].classList && o[0].classList.contains('empty-hint')) return o[0];   // dòng "chưa có dữ liệu"
  if (soCot > 1 && (parseInt(o[0].getAttribute('colspan'), 10) || 1) >= soCot) return o[0];
  return null;
}
/* Dòng TỔNG (`data-tong`, quy ước sẵn có của wireTableSort) vẫn cần một ô cho thẳng cột, nhưng
   KHÔNG được đánh số — nó không phải bản ghi thứ n của danh sách.

   ⚠️ v8.07 — BỎ kiểm `tr.querySelector('.empty-hint')` ở đây.
   Nguyen: màn "Lịch sử đặt hàng" (thẻ kho hàng hóa) — dòng có trạng thái "chưa lên phiếu" mất số
   STT, cả dòng dồn lệch sang trái một ô (ngày đặt hiện dưới cột STT, khách hàng hiện dưới cột
   Ngày...). KHÔNG phải lỗi thiếu `data-tong` như đợt v8.06 — đây là lỗi khác, nằm NGAY TRONG bộ
   này: `.empty-hint` còn được dùng làm KIỂU CHỮ MỜ cho MỘT Ô bên trong một dòng dữ liệu THẬT (vd:
   oPhieu() trả `<span class="empty-hint">chưa lên phiếu</span>`, oThaoTac() trả
   `<span class="empty-hint">—</span>` khi ẩn nút) — `querySelector` dò TẤT CẢ hậu duệ nên bắt
   NHẦM những dòng này là "không phải dữ liệu", làm `capNhatSttSauKhiDoi`/`themCotSttMotBang`
   bỏ qua, không chèn ô STT cho riêng dòng đó -> dòng đó hụt đúng 1 ô so với các dòng khác trong
   cùng bảng -> mọi cột từ đó trở đi lệch sang trái 1 ô. Đây là bug CHUNG của bộ đánh STT (ảnh
   hưởng MỌI bảng có ô `.empty-hint` lồng bên trong một dòng nhiều ô, không riêng một màn — rà
   được ~50 chỗ dùng kiểu này rải rác nhiều file), không phải lỗi của riêng module nào.
   Dòng "trải hết bảng" (nguyên dòng chỉ có một ô, và CHÍNH ô đó là `.empty-hint`) đã được
   `__oTraiHet()` kiểm RIÊNG, CHẶT hơn (bắt buộc đúng 1 ô) — nên không cần kiểm lại `.empty-hint`
   ở đây nữa; giữ lại chỉ làm hỏng oan các dòng dữ liệu nhiều ô như trên. */
function __dongKhongDanhSo(tr) {
  return tr.hasAttribute('data-tong');
}
/* ==================================================================================================
   ⚠️ v7.91 — "DÒNG NÀY CÓ PHẢI MỘT BẢN GHI KHÔNG?"

   Nguyen: bản in Phiếu xuất kho kiêm biên bản bàn giao — các dòng TỔNG ở cuối bảng MẤT SẠCH NHÃN,
   thay vào đó là 2, 3, 4, 5, 6.

   Vì sao: bản in đó TỰ CÓ cột STT, nên nhánh `__sttCoSan` đi đánh dấu `data-stt` lên ô đầu của MỌI
   dòng trong tbody rồi `danhLaiStt` GHI ĐÈ chữ trong ô đó bằng số thứ tự. Các dòng tổng ("Tổng
   cộng", "Cộng tiền hàng", "Thuế GTGT"...) có ô nhãn GỘP NHIỀU CỘT nằm ngay ở vị trí cột STT —
   thế là nhãn bị xoá, thay bằng số. Mất nhãn trên chứng từ GIAO CHO KHÁCH là lỗi nặng nhất trong
   nhóm này, và nó đã có từ v7.84 chứ không phải mới.

   `__oTraiHet` không bắt được vì dòng tổng có NHIỀU ô (nhãn + các cột tiền), không phải một ô.

   DẤU HIỆU CHẮC CHẮN của một dòng dữ liệu: ô đầu KHÔNG gộp cột, và cả dòng có ĐỦ số ô bằng số cột
   của bảng. Dòng tổng bao giờ cũng hụt ô (vì đã gộp) hoặc mở đầu bằng ô gộp.
   ================================================================================================== */
function __laDongDuLieu(tr, soCot) {
  if (__dongKhongDanhSo(tr)) return false;
  if (__oTraiHet(tr, soCot)) return false;
  const o0 = tr.children[0];
  if (!o0) return false;
  if ((parseInt(o0.getAttribute('colspan'), 10) || 1) > 1) return false;   // mở đầu bằng ô gộp
  const soO = [...tr.children].reduce((s, c) => s + (parseInt(c.getAttribute('colspan'), 10) || 1), 0);
  if (soCot > 0 && soO < soCot) return false;                              // hụt ô -> có ô gộp ở giữa
  return true;
}
function __soCotCuaBang(table) {
  const hd = table.querySelector(':scope > thead > tr');
  if (!hd) return 0;
  return [...hd.children].reduce((s, c) => s + (parseInt(c.getAttribute('colspan'), 10) || 1), 0);
}
/* Bảng đã có STT chưa? Nhận cả 'STT' / 'TT' / '#', và nhận cả khi cột đầu là ô TÍCH CHỌN (nhiều
   bảng chọn nhiều dòng có <th> rỗng đứng trước STT) -> soi 3 ô đầu, không chỉ ô số 1. */
function __daCoStt(table) {
  const hd = table.querySelector(':scope > thead > tr');
  if (!hd) return false;
  return [...hd.children].slice(0, 3).some(th => /^(STT|TT|#)$/i.test(th.textContent.trim()));
}
/* Đánh lại số theo các <tr> ĐANG HIỆN. Chỉ ghi khi khác -> hội tụ sau một lượt, observer không
   tự kích lại vô hạn (vẫn có cờ __dangDanhSo chặn tái nhập cho chắc). */
function danhLaiStt(table) {
  if (!table || table.__dangDanhSo) return;
  const cot = table.__cotStt;
  if (cot == null) return;
  table.__dangDanhSo = true;
  try {
    let i = 0;
    table.querySelectorAll(':scope > tbody > tr').forEach(tr => {
      const o = tr.children[cot];
      if (!o || !o.hasAttribute('data-stt')) return;              // dòng thông báo / dòng gộp ô
      if (tr.style.display === 'none' || tr.hidden) { if (o.textContent !== '') o.textContent = ''; return; }
      const s = String(++i);
      if (o.textContent !== s) o.textContent = s;
    });
  } finally { table.__dangDanhSo = false; }
}
/* Gắn (hoặc gắn lại) bộ theo dõi cho một bảng. Theo dõi CHÍNH `<tbody>`, mà nhiều màn hình vẽ lại
   bằng cách thay nguyên `tbody` -> node đang theo dõi bị bỏ khỏi cây và observer thành vô dụng.
   Nên mỗi lần quét lại đều kiểm: tbody đang theo dõi còn nằm trong bảng không, không thì gắn lại. */
function __gioTheoDoiStt(table) {
  const tbs = [...table.querySelectorAll(':scope > tbody')];
  const conNguyen = table.__obSttTbody && table.__obSttTbody.length === tbs.length
    && table.__obSttTbody.every((tb, i) => tb === tbs[i]);
  if (conNguyen) return;
  try {
    if (table.__obStt) table.__obStt.disconnect();
    let hen = null;
    const gopNhip = () => { clearTimeout(hen); hen = setTimeout(() => capNhatSttSauKhiDoi(table), 30); };
    const ob = new MutationObserver(gopNhip);
    tbs.forEach(tb => ob.observe(tb, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden']
    }));
    table.__obStt = ob;
    table.__obSttTbody = tbs;
  } catch (e) { /* trình duyệt không cho -> vẫn có STT, chỉ là không tự đánh lại khi lọc */ }
}
/* Chèn cột STT vào MỘT bảng. Chạy lại nhiều lần không chèn hai lần (cờ __cotStt). */
function themCotSttMotBang(table) {
  if (!table || table.__khongStt) return;
  if (table.hasAttribute('data-nostt') || table.closest('[data-nostt]')) { table.__khongStt = true; return; }
  if (table.__cotStt != null) {
    /* Đã xử lý rồi. NHƯNG nhiều màn vẽ lại bằng cách thay sạch innerHTML của <table> — lúc đó cờ
       còn mà cột STT đã bay mất, nếu chỉ tin cờ thì bảng đó vĩnh viễn không có STT nữa. Kiểm lại
       tiêu đề: còn STT thì chỉ soát lại bộ theo dõi, mất rồi thì xoá cờ để chèn lại từ đầu. */
    if (__daCoStt(table)) { __gioTheoDoiStt(table); capNhatSttSauKhiDoi(table); return; }
    table.__cotStt = null;
    if (table.__obStt) { try { table.__obStt.disconnect(); } catch (e) {} }
    table.__obSttTbody = null;
  }
  const thead = table.querySelector(':scope > thead');
  const hangDau = thead && thead.querySelector(':scope > tr');
  if (!hangDau || !hangDau.querySelector('th')) { table.__khongStt = true; return; }
  if (__daCoStt(table)) {
    /* Đã có STT sẵn (95 bảng cũ): KHÔNG chèn thêm, nhưng vẫn nhận việc đánh lại số khi lọc —
       trước đây các bảng đó in cứng i+1 nên lọc xong số nhảy cách quãng. */
    const iStt = [...hangDau.children].findIndex(th => /^(STT|TT|#)$/i.test(th.textContent.trim()));
    table.__cotStt = iStt;
    /* v7.90: nhớ rằng cột này CÓ SẴN trong mã nguồn -> về sau tuyệt đối không chèn ô vào dòng mới,
       chỉ đánh dấu lại (xem ghi chú ở capNhatSttSauKhiDoi). */
    table.__sttCoSan = true;
    const soCotCu = __soCotCuaBang(table);
    /* ⚠️ v7.91: CHỈ đánh dấu ô của DÒNG DỮ LIỆU. Dòng tổng có ô nhãn gộp cột nằm đúng vị trí cột
       STT — đánh dấu vào đó là danhLaiStt() ghi đè, XOÁ MẤT nhãn "TỔNG CỘNG" trên bản in. */
    table.querySelectorAll(':scope > tbody > tr').forEach(tr => {
      const o = tr.children[iStt];
      if (o && __laDongDuLieu(tr, soCotCu)) o.setAttribute('data-stt', '1');
    });
  } else {
    const soCot = __soCotCuaBang(table);
    table.__sttCoSan = false;   // v7.90: cột do CHÍNH bộ này sinh ra -> được phép chèn ô cho dòng mới
    /* ownerDocument, KHÔNG phải `document`: bản in nằm trong iframe (một document khác) — tạo thẻ
       bằng document của trang chính rồi nhét sang là trông chờ trình duyệt tự nhận nuôi. */
    const d = table.ownerDocument;
    /* ================================================================================================
       ⚠️ v7.90 — CHÈN CẢ <col> VÀO <colgroup>, KHÔNG CHỈ <th>/<td>.

       v7.84 quên mất chỗ này. `<colgroup>` gán bề rộng THEO VỊ TRÍ, nên chèn thêm một cột ở đầu mà
       không chèn `<col>` là TOÀN BỘ bề rộng lệch đi một cột: ở lưới phụ kiện, STT ăn 32% của ô Phụ
       kiện, ô Phụ kiện tụt xuống 10% của Số lượng, Quy đổi phình lên 36% của Ghi chú, còn Ghi chú
       nhận 42px của nút X. Đúng ba thứ Nguyen báo ("STT dài, ô phụ kiện hẹp, quy đổi rộng") — và nó
       vỡ ở MỌI bảng có colgroup (phụ kiện, kho vải, QLSX), không riêng một màn.
       ================================================================================================ */
    table.querySelectorAll(':scope > colgroup').forEach(cg => {
      const col = d.createElement('col');
      col.style.width = STT_RONG;
      cg.insertBefore(col, cg.firstChild);
    });
    const th = d.createElement('th');
    th.textContent = STT_NHAN;
    th.style.width = STT_RONG;
    /* Ô STT chỉ chứa 1–3 chữ số nên bóp padding lại, kẻo riêng padding đã rộng hơn phần chữ. */
    th.style.padding = '6px 4px';
    /* Sắp xếp theo STT là vô nghĩa (và đánh nhau với việc đánh lại số) -> wireTableSort bỏ qua. */
    th.setAttribute('data-nosort', '1');
    /* thead nhiều hàng (tiêu đề nhóm): ô STT phải cao trọn cả khối tiêu đề, không thì lệch. */
    const soHangTD = thead.querySelectorAll(':scope > tr').length;
    if (soHangTD > 1) th.rowSpan = soHangTD;
    hangDau.insertBefore(th, hangDau.firstChild);
    table.__cotStt = 0;
    /* tbody + tfoot: dòng thường thì THÊM ô, dòng trải hết bảng thì NỚI colspan. */
    table.querySelectorAll(':scope > tbody > tr, :scope > tfoot > tr').forEach(tr => {
      const oTrai = __oTraiHet(tr, soCot);
      if (oTrai) { oTrai.setAttribute('colspan', String((parseInt(oTrai.getAttribute('colspan'), 10) || 1) + 1)); return; }
      const td = d.createElement('td');
      /* v7.91: dòng tổng vẫn được THÊM ô cho thẳng cột, nhưng KHÔNG đánh dấu -> không bị ghi số. */
      if (__laDongDuLieu(tr, soCot)) td.setAttribute('data-stt', '1');
      td.style.textAlign = 'center';
      td.style.padding = '6px 4px';
      tr.insertBefore(td, tr.firstChild);
    });
  }
  danhLaiStt(table);
  /* Theo dõi chính bảng này: thêm/bớt/đổi thứ tự dòng (childList) và ẩn/hiện dòng (attributes). */
  __gioTheoDoiStt(table);
}
/* Dòng MỚI được thêm vào bảng thì chưa có ô STT -> vá rồi mới đánh lại số.

   ⚠️ v7.90 — CHỈ ĐƯỢC CHÈN Ô Ở BẢNG DO CHÍNH BỘ NÀY SINH RA CỘT STT (`__sttCoSan === false`).

   Bảng nào TỰ CÓ SẴN cột STT trong mã nguồn (Tồn cây vải, Thẻ kho, DMS... — 95 bảng) thì màn hình
   thường vẽ lại `tbody` khi lọc/tìm kiếm, và các ô mới KHÔNG mang dấu `data-stt`. Bản v7.84 lấy dấu
   đó làm căn cứ "dòng này thiếu ô STT" nên CHÈN THÊM một ô nữa: dòng thành 19 ô trong khi tiêu đề
   có 18 -> cả bảng xô lệch sang phải đúng một cột.
   Đúng lỗi Nguyen báo: "tồn cây vải, để không tìm kiếm thì phom đúng, tìm kiếm thì phom sai".
   Cột đã có sẵn thì việc duy nhất phải làm là ĐÁNH DẤU LẠI ô đó rồi đánh số — không đụng cấu trúc. */
function capNhatSttSauKhiDoi(table) {
  if (table.__dangDanhSo) return;
  const cot = table.__cotStt;
  if (cot == null) return;
  const soCot = __soCotCuaBang(table);
  /* ⚠️ v7.91: SỐ Ô KỲ VỌNG của một dòng dữ liệu KHÁC NHAU ở hai loại bảng.
     Bảng có STT sẵn: dòng đủ `soCot` ô. Bảng do bộ này chèn cột: dòng MỚI chưa có ô STT nên mới
     chỉ có `soCot - 1` ô — lấy `soCot` mà so là dòng nào cũng bị coi là "dòng tổng" và không được
     chèn ô nữa (đã làm vỡ đúng như vậy lúc đầu). */
  const soCotMong = table.__sttCoSan ? soCot : Math.max(1, soCot - 1);
  table.__dangDanhSo = true;
  try {
    table.querySelectorAll(':scope > tbody > tr, :scope > tfoot > tr').forEach(tr => {
      if (__oTraiHet(tr, soCot)) return;
      const o = tr.children[cot];
      if (o && o.hasAttribute('data-stt')) return;
      /* v7.91: dòng TỔNG / thông báo -> không đánh số, và tuyệt đối không ghi đè ô nhãn của nó. */
      if (!__laDongDuLieu(tr, soCotMong)) return;
      if (table.__sttCoSan) {
        /* Cột vốn có sẵn -> ô đã tồn tại, chỉ thiếu dấu. Vá dấu, TUYỆT ĐỐI không chèn ô. */
        if (o) o.setAttribute('data-stt', '1');
        return;
      }
      const td = table.ownerDocument.createElement('td');
      td.setAttribute('data-stt', '1');
      td.style.textAlign = 'center';
      td.style.padding = '6px 4px';
      tr.insertBefore(td, tr.children[cot] || null);
    });
  } finally { table.__dangDanhSo = false; }
  danhLaiStt(table);
}
// Quét mọi bảng trong 1 vùng. Gọi lại bao nhiêu lần cũng được.
function themCotStt(root) {
  if (!root || !root.querySelectorAll) return;
  try {
    if (root.tagName === 'TABLE') themCotSttMotBang(root);
    /* Gọi qua hàm mũi tên, KHÔNG truyền thẳng tên hàm: forEach còn đưa cả index + mảng vào tham số
       thứ 2/3, thêm tham số cho themCotSttMotBang sau này là dính bẫy im lặng. */
    root.querySelectorAll('table').forEach(t => themCotSttMotBang(t));
  } catch (e) { /* không để lỗi cột STT làm gián đoạn cả màn hình */ }
}

/* Gọi CẢ HAI ở mọi nơi đang gọi enhanceSelects — để không có màn nào được bọc nửa vời. */
function enhanceInputs(root) { enhanceSelects(root); enhanceDatalists(root); enhanceONgay(root); themCotStt(root); }

/* ================================================================================================
   v7.77 — XEM ẢNH TO CÓ NÚT ✕ (làm cho ĐIỆN THOẠI).

   Nguyen: "ghé thăm shop chụp ảnh bấm vào ảnh xem nhưng ko có nút thoát khi đang mở trên điện
   thoại ... có nút x để thoát ảnh ra về màn hình gần nhất".

   NGUYÊN NHÂN: các ô ảnh trong hệ thống mở ảnh bằng `<a target="_blank">` — tức mở TAB MỚI của
   trình duyệt. Trên máy tính còn đóng tab được, nhưng trên điện thoại thanh địa chỉ hay bị ẩn, người
   dùng không thấy nút nào để về, tưởng là bị kẹt trong ảnh.

   CÁCH LÀM: một lớp xem ảnh (lightbox) phủ toàn màn, có:
     · nút ✕ TO ở góc trên phải — 44px, đủ lớn để bấm bằng ngón tay (chuẩn tối thiểu của cảm ứng);
     · bấm ra nền tối cũng đóng;
     · Esc đóng (máy tính);
     · NÚT BACK của điện thoại cũng đóng ảnh chứ không rời khỏi trang — đây đúng phản xạ đầu tiên
       của người dùng điện thoại (dùng history.pushState + popstate).
   Lightbox nằm ĐỘC LẬP với openModal, nên mở đè lên modal đang xem được; đóng ra là thấy lại đúng
   màn hình cũ ("về màn hình gần nhất") mà không phải nạp lại gì.

   ⚠️ Bắt click ở TẦNG DOCUMENT thay vì đi sửa 11 chỗ mở ảnh ở 4 file: sửa từng chỗ thì ô ảnh thêm
   sau này lại quên, mà đây là thứ người dùng gặp ở mọi phân hệ. Chỉ chặn thẻ <a> CÓ CHỨA <img> và
   href trỏ tới ảnh — link chữ (vd "📍 xem" mở Google Maps của DMS) và link tải file KHÔNG bị chạm.
   Opt-out một link: thêm `data-khong-lightbox`.
   ================================================================================================ */
function laDuongDanAnh(href) {
  const s = String(href || '').trim();
  if (!s) return false;
  if (s.indexOf('data:image') === 0) return true;
  return /\.(jpe?g|png|gif|webp|bmp|svg)(\?|#|$)/i.test(s) || s.indexOf('/uploads/') === 0 || s.indexOf('/anh/') === 0;
}

let __xemAnhDong = null;   // hàm đóng của lớp đang mở (chỉ mở một lớp một lúc)
function xemAnh(src, tieuDe) {
  if (!src) return;
  if (__xemAnhDong) __xemAnhDong({ khongLuiHistory: true });

  const lop = document.createElement('div');
  lop.className = 'xem-anh-lop';
  lop.setAttribute('style', 'position:fixed;inset:0;z-index:12000;background:rgba(0,0,0,.92);'
    + 'display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px;');
  lop.innerHTML = `
    <div style="position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:8px;
                padding:8px 10px;background:linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,0));">
      <div style="flex:1;color:#fff;font-size:13px;overflow:hidden;text-overflow:ellipsis;
                  white-space:nowrap;">${escapeHtml(tieuDe || '')}</div>
      ${/* Nút ✕: 44×44 là cỡ tối thiểu bấm được bằng ngón tay; đặt trong vùng an toàn của tai thỏ. */''}
      <button type="button" class="xem-anh-dong" aria-label="Đóng ảnh"
              style="width:44px;height:44px;flex:none;border:0;border-radius:50%;cursor:pointer;
                     background:rgba(255,255,255,.92);color:#111;font-size:22px;line-height:44px;
                     padding:0;">✕</button>
    </div>
    <img class="xem-anh-hinh" src="${escapeHtml(src)}" alt="${escapeHtml(tieuDe || 'Ảnh')}"
         style="max-width:100%;max-height:100%;object-fit:contain;">
    <div style="position:absolute;bottom:10px;left:0;right:0;text-align:center;color:#cfd8dc;font-size:12px;">
      Bấm ✕ hoặc bấm ra ngoài ảnh để đóng
    </div>`;
  document.body.appendChild(lop);
  /* Chặn cuộn trang phía dưới trong lúc xem ảnh — kéo ảnh mà trang chạy theo là rất khó chịu. */
  const cuonCu = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  /* Nút BACK của điện thoại: thêm một mốc lịch sử để bấm Back là ĐÓNG ẢNH, không rời khỏi trang. */
  let daThemMoc = false;
  try { history.pushState({ xemAnh: 1 }, ''); daThemMoc = true; } catch (e) { }

  function dong(opt) {
    opt = opt || {};
    if (__xemAnhDong !== dong) return;
    __xemAnhDong = null;
    document.removeEventListener('keydown', onEsc);
    window.removeEventListener('popstate', onBack);
    document.body.style.overflow = cuonCu;
    if (lop.parentNode) lop.parentNode.removeChild(lop);
    /* Đóng bằng ✕ / nền / Esc thì phải lùi mốc lịch sử vừa thêm, kẻo Back sau đó không có tác dụng. */
    if (daThemMoc && !opt.tuHistory && !opt.khongLuiHistory) { try { history.back(); } catch (e) { } }
  }
  function onEsc(e) { if (e.key === 'Escape') { e.preventDefault(); dong(); } }
  function onBack() { dong({ tuHistory: true }); }

  lop.querySelector('.xem-anh-dong').addEventListener('click', (e) => { e.stopPropagation(); dong(); });
  /* Bấm ra NỀN thì đóng; bấm vào chính tấm ảnh thì không (để còn phóng/kéo xem). */
  lop.addEventListener('click', (e) => { if (e.target === lop) dong(); });
  document.addEventListener('keydown', onEsc);
  window.addEventListener('popstate', onBack);

  __xemAnhDong = dong;
  return dong;
}

/* Bắt click một lần cho cả trang. Dùng capture=false + kiểm tra kỹ để không giành link khác. */
(function () {
  const batDau = () => {
    document.addEventListener('click', (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || a.dataset.khongLightbox != null) return;
      if (a.hasAttribute('download')) return;              // link TẢI VỀ -> để nguyên
      const href = a.getAttribute('href') || '';
      /* Chỉ nhận link trỏ tới ẢNH. Link chữ mở trang khác (Google Maps của DMS, trang catalogue công
         khai) hay link tải file .xlsx/.pdf đều KHÔNG khớp nên không bị chạm.
         Nhận cả link CHỮ trỏ tới ảnh (vd "Xem QR" ở Kho vải): trên điện thoại đó cũng là ảnh mở ra
         tab mới rồi kẹt, đúng cái Nguyen nói. */
      if (!laDuongDanAnh(href)) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;   // người dùng cố ý mở tab mới
      e.preventDefault();
      const im = a.querySelector('img');
      xemAnh(href, a.getAttribute('title') || (im && im.getAttribute('alt')) || (a.textContent || '').trim());
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', batDau);
  else batDau();
})();

/* ================================================================================================
   v9.47 — RÊ CHUỘT VÀO ẢNH NHỎ LÀ HIỆN TO NGAY (Nguyen 12/11/2026: "thẻ kho hàng hóa, chi tiết hàng
   hóa, thẻ kho phụ kiện, thẻ kho vải có hình ảnh: hiện tại đang phải click vào ảnh mới hiện to. Sửa
   để khi di chuột vào hình ảnh là hiện to luôn").

   LUẬT: ảnh nhỏ nào trong hệ thống cũng vậy, không riêng bốn màn trên — bắt ở TẦNG DOCUMENT như
   lightbox v7.77 ở trên (sửa từng chỗ thì ô ảnh thêm sau lại quên). Một <img> được xem trước khi:
     · nằm trong <a href=ảnh> (phụ kiện, kho vải, danh mục màu…), hoặc có class "thumb" / data-src
       (thẻ kho hàng hóa, chi tiết theo màu), hoặc src là ảnh máy chủ phục vụ (/uploads/, /anh/);
     · VÀ đang hiện NHỎ (bề rộng ≤ 160px) — ảnh đã to rồi thì không có gì để "hiện to".
   Bấm vẫn mở lightbox toàn màn hình như cũ (nút ✕, Esc, Back điện thoại).
   · Khung xem trước là "chú giải": pointer-events:none, bám cạnh ảnh đang rê, rời ảnh là biến mất.
   · CHỈ bật trên máy có chuột thật (hover: hover + pointer: fine). Điện thoại không có "rê chuột":
     chạm sinh mouseover giả, khung hiện rồi kẹt — nên tắt hẳn ở đó, chạm vẫn mở lightbox như cũ.
   · Ảnh to lấy bản 800px (/anh/800/…) cho nhanh, không tải file gốc vài MB chỉ vì rê qua. Hiện ngay
     ảnh nhỏ phóng lên (đã có sẵn) cho khỏi trống, tải xong bản 800 thì thay — kích thước khung tính
     từ tỷ lệ ảnh nên không nhảy. Lightbox (bấm) vẫn dùng ảnh gốc.
   · Trễ 120 ms: rê lướt qua cột ảnh không nháy liên tục.
   · Trong lúc xem trước, tạm cất `title` của ảnh/link (kẻo chú giải nhỏ của trình duyệt "Bấm để
     phóng to" đè lên khung) — trả lại trước khi lightbox đọc nó làm tiêu đề (bắt click ở pha capture).
   Opt-out: data-khong-xem-truoc trên <img>, trên <a> bọc nó, hoặc trên một thẻ cha bất kỳ.
   ================================================================================================ */
/* '/anh/160/x.jpg' (bản thu nhỏ) -> '/uploads/x.jpg' (gốc); đường dẫn khác trả nguyên. */
function anhGocTuDuongDan(s) {
  s = String(s == null ? '' : s).trim();
  const m = /^\/anh\/\d+\/([^\/?#]+)/.exec(s);
  return m ? '/uploads/' + m[1] : s;
}
/* Ảnh này có được xem trước không? Trả { src (bản 800px), tieuDe, a } hoặc null. */
function anhXemTruocCua(img) {
  if (!img || img.tagName !== 'IMG') return null;
  if (img.closest('.xem-anh-lop, .xem-truoc-anh, [data-khong-xem-truoc]')) return null;
  const a = img.closest('a[href]');
  const hrefLaAnh = !!(a && a.dataset.khongLightbox == null && !a.hasAttribute('download') && laDuongDanAnh(a.getAttribute('href')));
  const src = img.getAttribute('src') || '';
  const srcMayChu = src.indexOf('/uploads/') === 0 || src.indexOf('/anh/') === 0;
  if (!hrefLaAnh && !img.dataset.src && !img.classList.contains('thumb') && !srcMayChu) return null;
  const rong = img.getBoundingClientRect().width;
  if (!(rong > 0) || rong > 160) return null;   // chưa vẽ, hoặc đã to sẵn
  const goc = anhGocTuDuongDan(img.dataset.src || (hrefLaAnh ? a.getAttribute('href') : src));
  if (!goc) return null;
  return { src: anhNho(goc, 800), tieuDe: img.dataset.title || img.getAttribute('alt') || '', a: hrefLaAnh ? a : null };
}
(function () {
  if (!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
  let khung = null, hinh = null, chuThich = null;
  let dangRe = null, hen = null, taiTo = null, titleCat = [];
  function taoKhung() {
    khung = document.createElement('div');
    khung.className = 'xem-truoc-anh';
    khung.setAttribute('style', 'position:fixed;z-index:11000;display:none;pointer-events:none;background:#fff;'
      + 'padding:6px;border-radius:8px;border:1px solid #cfd8dc;box-shadow:0 10px 32px rgba(0,0,0,.35);');
    khung.innerHTML = '<img alt="" style="display:block;object-fit:contain;border-radius:4px;background:#f1f3f4;">'
      + '<div class="xem-truoc-anh-tieude" style="font-size:12px;color:#333;text-align:center;margin-top:4px;'
      + 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>';
    document.body.appendChild(khung);
    hinh = khung.querySelector('img');
    chuThich = khung.querySelector('.xem-truoc-anh-tieude');
  }
  /* Cỡ khung theo TỶ LỆ ảnh, phóng cho vừa hộp tối đa (≤ 60% ngang, ≤ 80% dọc màn hình, ≤ 640px). */
  function coKhung(nw, nh) {
    const maxW = Math.min(640, Math.floor(window.innerWidth * 0.6)), maxH = Math.min(640, Math.floor(window.innerHeight * 0.8));
    const w0 = nw > 0 ? nw : 4, h0 = nh > 0 ? nh : 3;
    const ty = Math.min(maxW / w0, maxH / h0);
    const w = Math.max(120, Math.round(w0 * ty)), h = Math.max(90, Math.round(h0 * ty));
    hinh.style.width = w + 'px'; hinh.style.height = h + 'px';
    chuThich.style.maxWidth = w + 'px';
  }
  function datViTri() {
    if (!dangRe || !khung) return;
    if (!dangRe.isConnected) { an(); return; }   // bảng vừa vẽ lại dưới con chuột
    const r = dangRe.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight, KHE = 12, MEP = 8;
    const w = khung.offsetWidth, h = khung.offsetHeight;
    let left;
    if (r.right + KHE + w <= vw - MEP) left = r.right + KHE;          // bên phải ảnh nhỏ
    else if (r.left - KHE - w >= MEP) left = r.left - KHE - w;        // bên trái
    else left = Math.max(MEP, Math.min(vw - w - MEP, r.left));        // chật quá: đè lên, giữ trong màn
    let top = r.top + r.height / 2 - h / 2;                            // canh giữa theo ảnh nhỏ
    top = Math.max(MEP, Math.min(vh - h - MEP, top));
    khung.style.left = Math.round(left) + 'px';
    khung.style.top = Math.round(top) + 'px';
  }
  function catTitle(els) {
    titleCat = [];
    els.forEach(el => {
      if (el && el.hasAttribute('title')) { titleCat.push([el, el.getAttribute('title')]); el.removeAttribute('title'); }
    });
  }
  function traTitle() {
    titleCat.forEach(([el, t]) => { if (!el.hasAttribute('title')) el.setAttribute('title', t); });
    titleCat = [];
  }
  function hien(img, tt) {
    if (!khung) taoKhung();
    traTitle();                                    // rê thẳng từ ảnh này sang ảnh khác: trả title ảnh trước
    dangRe = img;
    catTitle([img, tt.a]);
    coKhung(img.naturalWidth, img.naturalHeight);
    hinh.src = img.currentSrc || img.src;          // bản nhỏ phóng lên, hiện NGAY
    chuThich.textContent = tt.tieuDe;
    chuThich.style.display = tt.tieuDe ? '' : 'none';
    khung.style.display = 'block';
    datViTri();
    if (taiTo) { taiTo.onload = null; taiTo = null; }
    const to = new Image();
    taiTo = to;
    to.onload = () => {
      if (dangRe !== img || taiTo !== to) return;
      coKhung(to.naturalWidth, to.naturalHeight);
      hinh.src = to.src;
      datViTri();
    };
    to.src = tt.src;
  }
  function an() {
    clearTimeout(hen); hen = null;
    if (taiTo) { taiTo.onload = null; taiTo = null; }
    traTitle();
    dangRe = null;
    if (khung) khung.style.display = 'none';
  }
  document.addEventListener('mouseover', (e) => {
    const img = e.target && e.target.closest ? e.target.closest('img') : null;
    const tt = anhXemTruocCua(img);
    if (!tt) { if (dangRe || hen) an(); return; }
    if (img === dangRe) return;
    if (__xemAnhDong) return;                      // lightbox đang mở thì thôi
    clearTimeout(hen);
    hen = setTimeout(() => { hen = null; hien(img, tt); }, 120);
  });
  /* Rời hẳn cửa sổ (relatedTarget null) thì mouseover không tới nữa — phải ẩn ở đây. */
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget && (dangRe || hen)) an(); });
  document.addEventListener('mousemove', () => { if (dangRe && !dangRe.isConnected) an(); });
  /* Bấm (mở lightbox), cuộn, gõ phím: ẩn. Click bắt ở pha CAPTURE để trả `title` TRƯỚC khi lightbox
     (listener pha bubble ở trên) đọc nó làm tiêu đề ảnh. */
  document.addEventListener('click', () => { if (dangRe || hen) an(); }, true);
  document.addEventListener('scroll', () => { if (dangRe || hen) an(); }, true);
  document.addEventListener('wheel', () => { if (dangRe || hen) an(); }, { passive: true, capture: true });
  document.addEventListener('keydown', () => { if (dangRe || hen) an(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && (dangRe || hen)) an(); });
  window.addEventListener('resize', datViTri);
})();

function closeModal(opts) {
  opts = opts || {};
  const el = document.getElementById('__modal');
  __modalHuy(el);   // v5.97: gộp việc ngắt observer + tháo handler + xóa DOM
  __modalEscHandler = null;
  __modalDragMoveHandler = null;
  __modalDragUpHandler = null;
  // v5.8: dong luon dropdown goi y (.ss-dropdown) neu con dang mo - panel nay duoc chen THANG vao
  // <body> (khong nam trong modal, xem __ssOpenDropdown trong file nay) nen KHONG tu mat theo khi modal
  // dong: neu modal dong trong luc dropdown dang mo MA KHONG qua 1 cu mousedown ra ngoai truoc do (vd
  // nguoi dung go Enter de submit form ngay trong luc dropdown dang mo nhung chua highlight dong nao -
  // xem onKeydown) thi panel se troi lai tren man hinh vinh vien, khong bao gio bi don. Goi don gian,
  // an toan ngay ca khi khong co dropdown nao dang mo (kiem tra null truoc trong ham).
  __ssCloseDropdown();

  /* v5.97: QUAY VỀ BẢNG TRƯỚC (nếu đang mở lồng nhau). `tatCa: true` = thoát sạch mọi cấp — dùng khi
     chuyển hẳn phân hệ/màn hình khác, để không còn cửa sổ nào treo lơ lửng trong DOM. */
  if (opts.tatCa) {
    while (__modalStack.length) __modalHuy(__modalStack.pop());
    __modalVuaDongLuc = 0;
    return;
  }
  const cha = __modalStack.pop();
  if (cha) {
    cha.id = '__modal';
    cha.style.display = '';               // trả về display mặc định của .modal-backdrop (flex)
    __modalGanHandlers(cha);
    const h = cha.__handlers || {};
    __modalEscHandler = h.esc || null;
    __modalDragMoveHandler = h.move || null;
    __modalDragUpHandler = h.up || null;
    // Đo lại thanh dính/tiêu đề bảng cho bảng cha vừa hiện lại (kích thước có thể đã đổi).
    if (typeof capNhatMoiThanhCongCuDinh === 'function') setTimeout(capNhatMoiThanhCongCuDinh, 0);
  }
  // Ghi mốc để openModal() ngay sau đây hiểu là "mở THAY THẾ" chứ không phải mở thêm bảng con
  // (pattern `closeModal(); openDanhSach()` sau khi lưu).
  __modalVuaDongLuc = Date.now();
}

function statusBadge(trangThai) {
  const map = {
    'Hoàn thành': 'ok', 'Đang sản xuất': 'info', 'Chưa bắt đầu': 'warn', 'Trễ hạn': 'danger',
    'Chờ xử lý': 'warn', 'Đã hủy': 'danger', 'Đã giao': 'ok',
    'Đã xuất hàng': 'ok'   // v6.23: đơn khách đặt đã có phiếu bán hàng (đã trừ tồn)
  };
  return `<span class="badge ${map[trangThai] || 'info'}">${escapeHtml(trangThai || '')}</span>`;
}

// Trang thai don hang kem cong doan hien tai, vd "Đang sản xuất - May" (chi ap dung khi dang san xuat;
// Hoan thanh/Chua bat dau/Tre han giu nguyen vi ghep them cong doan se khong co nghia).
// v5.0: tham so thu 3 (tenNhaGiaCong) tuy chon - khi dang o cong doan "May" thi ghi kem ten nha gia
// cong dang lam don nay (yeu cau Dashboard QLSX), vi don co the giao gia cong ngoai (khong theo doi
// tien do noi bo o cong doan nay). Bo qua tham so nay tren cac man hinh khong co du lieu nha gia cong.
// v5.9 (yeu cau "Mã công đoạn... mở rộng thành sửa lại toàn bộ các chỗ so sánh trực tiếp theo TÊN công
// đoạn... sang so sánh theo mã/StageID"): them tham so thu 4 maCongDoan (tuy chon) - kiem tra "dang o
// cong doan May" gio dua theo ma on dinh ('MAY', xem migration_v59.sql) thay vi tenCongDoan === 'May'
// (ten hien thi, tu do doi duoc qua Danh muc tu sau khi nang cap nay). tenCongDoan VAN dung de HIEN
// THI (khong doi) - chi doi cach SO SANH. Man hinh nao chua truyen maCongDoan se coi nhu khong khop
// (an toan - chi mat phan "(ten nha gia cong)" hien kem, khong gay loi).
function statusWithStage(trangThai, tenCongDoan, tenNhaGiaCong, maCongDoan) {
  const map = { 'Hoàn thành': 'ok', 'Đang sản xuất': 'info', 'Chưa bắt đầu': 'warn', 'Trễ hạn': 'danger' };
  let text = (trangThai === 'Đang sản xuất' && tenCongDoan) ? `${trangThai} - ${tenCongDoan}` : (trangThai || '');
  if (trangThai === 'Đang sản xuất' && maCongDoan === 'MAY' && tenNhaGiaCong) text += ` (${tenNhaGiaCong})`;
  return `<span class="badge ${map[trangThai] || 'info'}">${escapeHtml(text)}</span>`;
}

/* ================= MOBILE NAV (hamburger) ================= */
// Luu y: menu gio la accordion 2 cap (xem app.js) - bam vao TIEU DE phan he (.nav-mod) chi de
// so/cuon submenu, KHONG duoc dong sidebar (nguoi dung can thay duoc submenu vua mo). Chi dong
// sidebar khi bam dung 1 CHUC NANG la (.nav-fn) - luc do da chuyen man hinh xong, sidebar nen tu dong.
function initMobileNav() {
  const btn = document.getElementById('btnHamburger');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('mobileOverlay');
  if (!btn || !sidebar || !overlay) return;
  function close() { sidebar.classList.remove('open'); overlay.classList.remove('show'); }
  btn.addEventListener('click', () => { sidebar.classList.toggle('open'); overlay.classList.toggle('show'); });
  overlay.addEventListener('click', close);
  document.getElementById('navMenu').addEventListener('click', (e) => {
    if (e.target.closest('.nav-fn')) close();
  });
}

/* ================= THONG BAO (bell + panel + poll) ================= */
let __notifPollTimer = null;
function initNotifications() {
  const bell = document.getElementById('btnNotifBell');
  const panel = document.getElementById('notifPanel');
  const readAllBtn = document.getElementById('btnNotifReadAll');
  if (!bell || !panel) return;

  bell.addEventListener('click', (e) => {
    e.stopPropagation();
    const willShow = panel.style.display === 'none';
    panel.style.display = willShow ? 'block' : 'none';
    if (willShow) loadNotifications();
  });
  document.addEventListener('click', (e) => {
    if (panel.style.display !== 'none' && !panel.contains(e.target) && e.target !== bell) panel.style.display = 'none';
  });
  readAllBtn.addEventListener('click', async () => {
    try { await apiPut('/api/notifications/read-all', {}); loadNotifications(); } catch (e) { /* im lang */ }
  });

  initWebPush();          // v5.67: nút bật thông báo đẩy trên thiết bị này
  loadNotifications();
  clearInterval(__notifPollTimer);
  // v5.3 (muc 4): rut ngan chu ky kiem tra (45s -> 15s) de thong bao moi "day len" nhanh hon, gan
  // voi cam giac thoi gian thuc hon ma khong can nguoi dung tu lam moi trang.
  __notifPollTimer = setInterval(loadNotifications, 15000);
}

/* ================================================================================================
   v5.67 — WEB PUSH: bật thông báo đẩy cho CHÍNH thiết bị đang dùng.
   Điều kiện bắt buộc của trình duyệt:
     - Trang phải chạy HTTPS (hoặc localhost). Vào bằng http://<tên máy>:3000 trong LAN thì
       trình duyệt KHÔNG cho đăng ký -> nút sẽ báo rõ lý do thay vì im lặng.
     - iPhone/iPad: phải "Thêm vào MH chính" (cài như app) rồi mở từ biểu tượng đó mới bật được.
   Mỗi thiết bị đăng ký một lần; hỏi quyền đúng lúc người dùng BẤM NÚT (không tự hỏi khi vào trang
   — trình duyệt phạt nặng kiểu xin quyền tự động và người dùng hay bấm Chặn theo phản xạ).
   ================================================================================================ */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function initWebPush() {
  const box = document.getElementById('pushBox');
  const nhan = document.getElementById('pushTrangThai');
  const btnBat = document.getElementById('btnBatPush');
  const btnThu = document.getElementById('btnThuPush');
  if (!box || !nhan || !btnBat) return;
  box.style.display = 'flex';

  const hoTro = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  const antoan = window.isSecureContext;   // HTTPS hoặc localhost

  if (!antoan) {
    /* 🔴 v10.30 — câu cũ ghi "(tên miền công ty)" là MƠ HỒ: công ty không dùng tên miền, chỉ có địa
       chỉ IP nội bộ kèm cổng. Người đọc không biết phải gõ gì. Nay nói ĐÚNG địa chỉ cần mở, dựng
       thẳng từ địa chỉ đang xem, và cho luôn một nút bấm là sang. */
    const congHttps = 3443;      // cổng HTTPS của phần mềm (xem server.js / .env HTTPS_PORT)
    const dich = 'https://' + location.hostname + ':' + congHttps + location.pathname + location.hash;
    nhan.innerHTML = 'Thông báo đẩy chỉ chạy khi trang mở bằng <b>https</b> — trang này đang mở bằng <b>'
      + escapeHtml(location.protocol.replace(':', '')) + '</b>.<br>Mở lại bằng: <b>'
      + escapeHtml('https://' + location.hostname + ':' + congHttps) + '</b>';
    btnBat.style.display = '';
    btnBat.textContent = '🔒 Mở lại bằng https';
    btnBat.onclick = () => { location.href = dich; };
    if (btnThu) btnThu.style.display = 'none';
    return;
  }
  if (!hoTro) {
    nhan.textContent = 'Trình duyệt này không hỗ trợ thông báo đẩy. Dùng Chrome/Edge (máy tính, Android) hoặc Safari đã cài app (iPhone).';
    btnBat.style.display = 'none';
    return;
  }

  let cauHinh = null;
  try { cauHinh = (await apiGet('/api/notifications/push/config')).data; } catch (e) { cauHinh = null; }
  if (!cauHinh || !cauHinh.batDuoc || !cauHinh.publicKey) {
    nhan.textContent = 'Máy chủ chưa bật thông báo đẩy (xem HUONG_DAN_CAI_DAT.md — BƯỚC 2.86).';
    btnBat.style.display = 'none';
    return;
  }

  const reg = await navigator.serviceWorker.ready.catch(() => null);
  const dangCo = reg ? await reg.pushManager.getSubscription() : null;

  function veTrangThai(daBat) {
    if (daBat) {
      nhan.textContent = `Đang bật trên máy này (tài khoản của bạn có ${cauHinh.soThietBi || 1} thiết bị).`;
      btnBat.textContent = '🔕 Tắt trên máy này';
      btnThu.style.display = '';
    } else {
      nhan.textContent = Notification.permission === 'denied'
        ? 'Bạn đã CHẶN thông báo cho trang này. Mở biểu tượng ổ khóa trên thanh địa chỉ → Thông báo → Cho phép.'
        : 'Bật để nhận thông báo ngay trên màn hình, kể cả khi không mở phần mềm.';
      btnBat.textContent = '🔔 Bật trên máy này';
      btnThu.style.display = 'none';
    }
  }
  veTrangThai(!!dangCo);

  btnBat.onclick = async () => {
    btnBat.disabled = true;
    try {
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {                                   // ĐANG BẬT -> tắt
        await apiPost('/api/notifications/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
        veTrangThai(false);
        toast('Đã tắt thông báo trên máy này.', 'info');
      } else {                                     // ĐANG TẮT -> xin quyền + đăng ký
        const quyen = await Notification.requestPermission();
        if (quyen !== 'granted') {
          veTrangThai(false);
          toast('Bạn chưa cho phép hiện thông báo.', 'error');
          return;
        }
        const moi = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(cauHinh.publicKey)
        });
        const j = moi.toJSON();
        await apiPost('/api/notifications/push/subscribe', { endpoint: j.endpoint, keys: j.keys });
        veTrangThai(true);
        toast('Đã bật thông báo trên máy này.', 'success');
      }
    } catch (err) {
      toast('Không bật được thông báo: ' + err.message, 'error');
    } finally { btnBat.disabled = false; }
  };

  btnThu.onclick = async () => {
    btnThu.disabled = true;
    try { const r = await apiPost('/api/notifications/push/test', {}); toast(r.message || 'Đã gửi.', 'success'); }
    catch (err) { toast(err.message, 'error'); }
    finally { btnThu.disabled = false; }
  };
}

// So sanh giua 2 lan poll de biet thong bao nao la MOI thuc su (chua tung thay qua) - null = chua
// tai lan nao (vua dang nhap xong): lan dau chi gom 1 popup tong hop so luong chua doc (tranh spam
// nhieu popup cung luc neu co san nhieu thong bao cu chua doc tu truoc); tu lan poll thu 2 tro di,
// so sanh voi lan truoc de day popup rieng cho tung thong bao MOI phat sinh trong luc dang dung app.
let __lastNotifIds = null;

async function loadNotifications() {
  const badge = document.getElementById('notifBadge');
  const list = document.getElementById('notifList');
  if (!badge || !list) return;
  try {
    const res = await apiGet('/api/notifications');
    const rows = res.data || [];
    const unread = res.unread || 0;
    badge.style.display = unread > 0 ? 'inline-block' : 'none';
    badge.textContent = unread > 99 ? '99+' : String(unread);
    list.innerHTML = rows.length ? rows.map(r => `
      <div class="notif-item ${r.DaDoc ? '' : 'unread'}" data-id="${r.NotificationID}">
        <div class="notif-msg">${escapeHtml(r.NoiDung)}</div>
        <div class="notif-time">${fmtDateTime(r.CreatedAt)}</div>
      </div>`).join('') : '<div class="empty-hint">Không có thông báo nào</div>';
    list.querySelectorAll('.notif-item').forEach(el => el.addEventListener('click', async () => {
      try { await apiPut('/api/notifications/' + el.dataset.id + '/read', {}); } catch (e) { /* im lang */ }
      loadNotifications();
    }));

    if (__lastNotifIds === null) {
      if (unread > 0) showNotifPopup(`Bạn có ${unread} thông báo chưa đọc`);
    } else {
      const newOnes = rows.filter(r => !r.DaDoc && !__lastNotifIds.has(r.NotificationID));
      if (newOnes.length === 1) showNotifPopup(newOnes[0].NoiDung);
      else if (newOnes.length > 1) showNotifPopup(`Có ${newOnes.length} thông báo mới`);
    }
    __lastNotifIds = new Set(rows.map(r => r.NotificationID));
  } catch (e) { /* chua dang nhap hoac loi tam thoi - im lang, khong lam gian doan man hinh chinh */ }
}

// v5.3 (muc 4): popup thong bao gio hien TO O GIUA TRANG (truoc la toast nho goc man hinh), kem 1
// lop nen mo phia sau de noi bat - bam vao popup (hoac nen) se mo panel chuong thong bao ra luon.
// Tu dong an sau 6 giay neu khong bam vao. Goi lai ham nay khi popup DANG hien (vd co thong bao moi
// hon phat sinh truoc khi popup cu kip an) se THAY NOI DUNG + RESET GIO NGAY LAP TUC - dung yeu cau
// "tu dong day len khi co cai moi, khong can refresh trang".
function showNotifPopup(text) {
  let el = document.getElementById('__notifPopup');
  let backdrop = document.getElementById('__notifPopupBackdrop');
  if (!el) {
    backdrop = document.createElement('div');
    backdrop.id = '__notifPopupBackdrop';
    backdrop.className = 'notif-popup-backdrop';
    document.body.appendChild(backdrop);
    el = document.createElement('div');
    el.id = '__notifPopup';
    el.className = 'notif-popup';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="notif-popup-icon">🔔</div><div class="notif-popup-text">${escapeHtml(text)}</div>`;
  el.className = 'notif-popup show';
  backdrop.className = 'notif-popup-backdrop show';
  clearTimeout(el.__timer);
  function hide() {
    el.className = 'notif-popup';
    backdrop.className = 'notif-popup-backdrop';
  }
  el.onclick = () => { hide(); const bell = document.getElementById('btnNotifBell'); if (bell) bell.click(); };
  backdrop.onclick = hide;
  el.__timer = setTimeout(hide, 6000);
}

function fmtDateTime(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt)) return String(d);
  return fmtDate(d) + ' ' + String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
}

/* ================= COMBOBOX TIM KIEM (go ky tu bat ky, khong can dung framework) =================
   v5.8: thay <datalist> (trinh duyet TU VE, KHONG the chinh CSS - bi cat gon chu khi nhan dai, xem yeu
   cau v5.8 "ô tìm kiếm... list cây hiện phía dưới điều chỉnh để hiện hết thông tin của cây") bang 1
   dropdown TU DUNG: 1 <div class="ss-dropdown"> duoc "portal" thang vao <body> (khong nam long trong
   modal) va dinh vi bang getBoundingClientRect() cua o nhap - tranh bi .modal{overflow:auto} cat mat
   khi dropdown "tran" xuong duoi vung nhin cua modal, dong thoi cho phep CSS tuy chinh thoai mai (khac
   han <datalist> nguyen sinh). Giu NGUYEN 100% hop dong ben ngoai: 3 ham searchableSelectHtml/
   wireSearchableSelect/getSearchableValue cung id/tham so nhu truoc; #{id}_text (o nhap chu) va
   #{id}_val (input an luu ID that su) van dung DUNG id do - code ngoai dang doc/ghi truc tiep 2 o nay
   (vd QR scanner trong module.qlsx.js, dong gva_*) khong can sua gi. Loc theo ky tu go (truoc day hoan
   toan do trinh duyet dam nhiem qua <datalist>) nay chuyen sang loc kieu CHUA (substring, khong con
   doi hoi khop dung phan dau chuoi nhu 1 so trinh duyet lam voi datalist) ngay trong wireSearchableSelect. */
function searchableSelectHtml(id, list, valueKey, labelFn, selectedValue) {
  const selectedItem = selectedValue != null ? list.find(it => String(it[valueKey]) === String(selectedValue)) : null;
  return `<input type="text" class="ss-input" id="${id}_text" autocomplete="off"
      value="${escapeHtml(selectedItem ? labelFn(selectedItem) : '')}" placeholder="Gõ để tìm...">
    <input type="hidden" id="${id}_val" value="${selectedItem ? selectedItem[valueKey] : (selectedValue || '')}">`;
}

// Dropdown goi y dang mo (chi 1 cai TON TAI tren toan trang tai 1 thoi diem, dung chung cho MOI o
// searchable-select) - portal vao <body>, dinh vi bang JS thay vi position:absolute trong DOM tai cho
// (tranh bi modal/cac khoi cha co overflow:hidden|auto cat mat).
let __ssOpenDropdown = null; // { panel, textEl, reposition, items, highlighted }

function __ssCloseDropdown() {
  if (__ssOpenDropdown) {
    __ssOpenDropdown.panel.remove();
    window.removeEventListener('scroll', __ssOpenDropdown.reposition, true);
    window.removeEventListener('resize', __ssOpenDropdown.reposition);
    __ssOpenDropdown = null;
  }
}
/* v11.28: ĐẶT bảng gợi ý (.ss-dropdown, position:fixed) cạnh ô nhập — dùng chung cho CẢ BA chỗ dựng
   .ss-dropdown (enhanceOneSelect, ô số-có-danh-sách, ganGoiY): một luật một hàm (CLAUDE.md §0.2).
   Nguyen 23/12/2026, form trả nợ vay: *"ko kéo hết xuống đc"* — ô tài khoản nằm sát đáy màn, bảng mở
   XUỐNG rồi tràn khỏi màn hình, thanh cuộn của nó nằm ngoài tầm nhìn ⇒ không cách nào tới dòng cuối
   (bảng là position:fixed nên cuộn cửa sổ bật lên cũng không kéo nó lên được). Luật:
   · dưới đủ 260px ⇒ mở xuống như cũ (không nhảy lung tung);
   · dưới không đủ mà trên đủ 260px, hoặc dưới chật (<120px) mà trên rộng hơn ⇒ LẬT LÊN TRÊN —
     neo bằng `bottom` nên không cần biết bảng cao bao nhiêu (reposition chạy TRƯỚC khi đổ nội dung);
   · bên nào cũng chật ⇒ chọn bên rộng hơn và max-height co lại cho vừa (tối thiểu 60px).
   Trả về true khi đã lật lên (để bộ kiểm đo). */
function __ssDatPanel(panel, r, rongMin) {
  const CAO_MAX = 260, LE = 8;   // 260 = .ss-dropdown{max-height} trong style.css
  const vh = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
  const duoi = vh - r.bottom - LE, tren = r.top - LE;
  const lenTren = duoi < CAO_MAX && tren > duoi && (tren >= CAO_MAX || duoi < 120);
  const cao = Math.max(60, Math.min(CAO_MAX, lenTren ? tren : duoi));
  panel.style.left = r.left + 'px';
  panel.style.width = Math.max(r.width, rongMin) + 'px';
  panel.style.maxHeight = cao + 'px';
  if (lenTren) { panel.style.top = 'auto'; panel.style.bottom = (vh - r.top + 2) + 'px'; }
  else { panel.style.bottom = 'auto'; panel.style.top = (r.bottom + 2) + 'px'; }
  return lenTren;
}
// Bam ra ngoai ca o nhap lan panel goi y -> dong dropdown (gan 1 LAN DUY NHAT tren document, dung
// chung cho moi instance thay vi moi o nhap tu gan/go rieng mousedown cua minh).
document.addEventListener('mousedown', (e) => {
  if (!__ssOpenDropdown) return;
  if (e.target === __ssOpenDropdown.textEl || __ssOpenDropdown.panel.contains(e.target)) return;
  __ssCloseDropdown();
});

// Goi ngay sau khi chen HTML tren vao DOM, truyen dung list/valueKey/labelFn da dung luc render HTML.
// onResolve (tuy chon, v5.3): duoc goi voi item da khop (hoac null neu chua khop) MOI LAN nguoi dung
// go/doi gia tri - dung khi can lam gi them ngay luc chon xong (vd tu dien Don vi tinh theo phu kien
// vua chon trong pkRowTemplate cua module.phukien.js).
// anhFn (tuy chon, v5.88): ham nhan 1 item -> tra ve DUONG DAN ANH. Co thi moi dong trong danh sach
// so xuong hien kem anh nho ben trai (dung cho danh sach phu kien/NPL - nhin anh chon nhanh hon doc ten).
function wireSearchableSelect(id, list, valueKey, labelFn, onResolve, anhFn) {
  const textEl = document.getElementById(id + '_text');
  const hiddenEl = document.getElementById(id + '_val');
  if (!textEl || !hiddenEl) return;
  // v5.42: "list" có thể là MẢNG hoặc HÀM trả về mảng — cho phép lọc ĐỘNG tại thời điểm mở/gõ
  // (vd ẩn cây vải đã được chọn ở picker khác). Backward-compatible: mảng -> bọc thành hàm.
  const getList = typeof list === 'function' ? list : () => list;

  function resolve() {
    const typed = textEl.value.trim().toLowerCase();
    const match = getList().find(it => labelFn(it).trim().toLowerCase() === typed);
    hiddenEl.value = match ? match[valueKey] : '';
    textEl.classList.toggle('ss-invalid', !!typed && !match);
    if (onResolve) onResolve(match || null);
  }

  function pickItem(it) {
    textEl.value = labelFn(it);
    __ssCloseDropdown();
    resolve();
  }

  function openDropdown() {
    const typed = textEl.value.trim().toLowerCase();
    const arr = getList();
    const items = (typed ? arr.filter(it => labelFn(it).toLowerCase().includes(typed)) : arr).slice(0, 50);
    if (!items.length) { __ssCloseDropdown(); return; }
    let panel;
    if (__ssOpenDropdown && __ssOpenDropdown.textEl === textEl) {
      panel = __ssOpenDropdown.panel;
    } else {
      __ssCloseDropdown();
      panel = document.createElement('div');
      panel.className = 'ss-dropdown';
      document.body.appendChild(panel);
      const reposition = () => { __ssDatPanel(panel, textEl.getBoundingClientRect(), 260); };   // v11.28: lật lên khi dưới hết chỗ
      reposition();
      window.addEventListener('scroll', reposition, true);
      window.addEventListener('resize', reposition);
      __ssOpenDropdown = { panel, textEl, reposition, items: [], highlighted: -1 };
    }
    const st = __ssOpenDropdown;
    st.items = items;
    st.highlighted = -1;
    // v5.88: co anhFn thi moi dong hien ANH NHO ben trai + ten ben phai.
    panel.innerHTML = items.map((it, i) => {
      let url = '';
      try { url = anhFn ? (anhFn(it) || '') : ''; } catch (e) { url = ''; }
      return `<div class="ss-option${url ? ' ss-option-coanh' : ''}" data-i="${i}">${url ? `<img class="ss-option-anh" src="${escapeHtml(url)}" alt="">` : ''}<span>${escapeHtml(labelFn(it))}</span></div>`;
    }).join('');
    Array.from(panel.children).forEach((optEl, i) => {
      optEl.addEventListener('mousedown', (e) => { e.preventDefault(); pickItem(items[i]); });
    });
  }

  function moveHighlight(delta) {
    if (!__ssOpenDropdown || __ssOpenDropdown.textEl !== textEl || !__ssOpenDropdown.items.length) return;
    const st = __ssOpenDropdown;
    st.highlighted = Math.max(0, Math.min(st.items.length - 1, st.highlighted + delta));
    Array.from(st.panel.children).forEach((el, i) => el.classList.toggle('ss-option-active', i === st.highlighted));
    st.panel.children[st.highlighted].scrollIntoView({ block: 'nearest' });
  }

  function onKeydown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (__ssOpenDropdown && __ssOpenDropdown.textEl === textEl) moveHighlight(1); else openDropdown();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveHighlight(-1);
    } else if (e.key === 'Enter') {
      if (__ssOpenDropdown && __ssOpenDropdown.textEl === textEl && __ssOpenDropdown.highlighted >= 0) {
        e.preventDefault();
        pickItem(__ssOpenDropdown.items[__ssOpenDropdown.highlighted]);
      }
    } else if (e.key === 'Escape') {
      __ssCloseDropdown();
    }
  }

  // v5.3: mot so man hinh goi lai wireSearchableSelect nhieu lan tren CUNG 1 o input khi danh sach loc
  // thay doi (vd doi don hang trong Phieu Xuat phu kien -> refreshAllRowsPhuKienList). Neu khong go bo
  // listener cu, moi lan goi lai se cong don them 1 bo listener. Luu tung handler tren chinh element
  // de go DUNG no truoc khi gan lai (xoa bang tham chieu cu, TRUOC khi ghi de bang tham chieu moi).
  if (textEl.__ssInputHandler) textEl.removeEventListener('input', textEl.__ssInputHandler);
  if (textEl.__ssResolve) textEl.removeEventListener('change', textEl.__ssResolve);
  if (textEl.__ssKeydownHandler) textEl.removeEventListener('keydown', textEl.__ssKeydownHandler);
  if (textEl.__ssFocusOpenHandler) textEl.removeEventListener('focus', textEl.__ssFocusOpenHandler);

  const inputHandler = () => { resolve(); openDropdown(); };
  textEl.__ssResolve = resolve;
  textEl.__ssInputHandler = inputHandler;
  textEl.__ssKeydownHandler = onKeydown;
  textEl.__ssFocusOpenHandler = openDropdown;
  textEl.addEventListener('input', inputHandler);
  textEl.addEventListener('change', resolve);
  textEl.addEventListener('keydown', onKeydown);
  textEl.addEventListener('focus', textEl.__ssFocusOpenHandler);
  if (!textEl.__ssFocusWired) {
    textEl.addEventListener('focus', () => textEl.select());
    textEl.__ssFocusWired = true;
  }
}

function getSearchableValue(id) {
  const el = document.getElementById(id + '_val');
  return el ? el.value : '';
}

/* ================= O TIM KIEM CHO BANG DANH SACH (dung chung nhieu module) =================
   v5.10: yeu cau "các danh mục có thêm ô tìm kiếm, đánh ký ký tự bất kỳ để tìm" - loc THUAN CLIENT-SIDE
   tren cac dong <tr> da render san (danh sach danh muc la du lieu nho, da tai het 1 lan, khong can goi
   lai API/debounce), khop kieu CHUA (substring, khong phan biet hoa thuong, giong het cach loc cua
   wireSearchableSelect o tren) tren TOAN BO noi dung dong (moi cot cung luc, khong rieng 1 cot). Dung
   chung cho module.danhmuc.js (moi tab) va module.phukien.js (tab Danh muc phu kien) thay vi khai bao
   rieng tung noi. .toolbar da co san flex + style input/select (xem style.css) nen chi can chen <input>
   vao, khong can style rieng. */
/* ================================================================================================
   v6.66.1: BAM VAO DONG PHIEU DE MO CHI TIET (xem/in)
   Yeu cau: "danh sach phieu xuat nhap vai, phu kien click vao ra chi tiet nhu xem in".
   Cach lam: KHONG gan them handler rieng, ma bam dong = bam ho cai nut .act-view co san trong chinh
   dong do. Nho vay chi co MOT duong mo chi tiet - sua logic xem/in thi bam dong tu dung theo,
   khong the lech. Dong nao khong co nut .act-view (dong trong, dong tong) thi bo qua.
   Bam vao nut / link / o nhap trong dong thi KHONG mo - khong thi bam nut Xoa cung bung modal xem.
   ================================================================================================ */
function ganBamDongXemChiTiet(root) {
  if (!root) return;
  root.querySelectorAll('table tbody tr').forEach(tr => {
    const nut = tr.querySelector('.act-view');
    if (!nut || tr.dataset.bamDong) return;
    tr.dataset.bamDong = '1';
    tr.classList.add('dong-bam-duoc');
    tr.addEventListener('click', (e) => {
      if (e.target.closest('button, a, input, select, textarea, label')) return;
      nut.click();
    });
  });
}

/* v7.92 — BỎ DẤU TIẾNG VIỆT để so khớp tìm kiếm. Bản công thức DUY NHẤT của cả hệ thống.

   Người dùng gõ nhanh thường KHÔNG bỏ dấu ("ao thun", "hong kong"), mà dữ liệu trong máy thì có dấu
   đầy đủ — so khớp thẳng là gõ mãi không ra, rồi kết luận "tìm kiếm hỏng".

   ⚠️ Lọc dấu THEO MÃ KÝ TỰ (0x300–0x36F sau normalize('NFD')), KHÔNG viết regex chứa ký tự dấu:
   file lưu lại bằng bảng mã khác là lớp dấu trong regex thành rác, hàm im lặng trả sai.
   'đ' KHÔNG phải là 'd' + dấu nên NFD không tách được — phải thay tay. */
function boDau(s) {
  return Array.from(String(s == null ? '' : s).normalize('NFD'))
    .filter(c => { const m = c.codePointAt(0); return m < 0x300 || m > 0x36f; })
    .join('').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}

function searchBoxHtml(id, goiY) {
  return `<input type="text" id="${id || 'dmSearchBox'}" placeholder="${escapeHtml(goiY || '🔍 Gõ để tìm trong mọi cột...')}" autocomplete="off" style="min-width:260px;">`;
}

/* ================================================================================================
   v10.50 — Ô TÌM "GÕ ĐẾN ĐÂU LỌC ĐẾN ĐÓ" CHO Ô TÌM PHẢI GỌI MÁY CHỦ

   Nguyen 3/12/2026: *"khi gõ lọc ra lệnh luôn ko cần enter. Bạn nên lưu những cái chung cho mọi
   chỗ như này"*. Ô tìm lọc trên BẢNG ĐÃ VẼ thì `wireTableSearch` / `themOTim` lo rồi; hàm này
   dành cho ô tìm phải GỌI MÁY CHỦ (danh sách dài không tải hết về được) — trước v10.50 những ô
   đó bắt người dùng bấm Enter.

   Gọi máy chủ theo từng phím gõ có đúng BA cái bẫy. Viết tay ở từng màn thì mỗi màn sẽ dính một
   cái khác nhau, nên đóng cả ba ở MỘT chỗ:

     1. GÕ 8 KÝ TỰ = 8 LƯỢT GỌI. Đợi im phím `cho` mi-li-giây mới gọi (mặc định 320ms).

     2. TRẢ LỜI VỀ KHÔNG ĐÚNG THỨ TỰ. Lượt "đon" gọi trước hoàn toàn có thể về SAU lượt "đon hang"
        (truy vấn ngắn quét nhiều dòng hơn) ⇒ kết quả CŨ đè lên kết quả MỚI, người dùng thấy danh
        sách không khớp với chữ đang hiện trong ô tìm và không hiểu vì sao. Mỗi lượt mang một SỐ
        THỨ TỰ; nơi gọi hỏi `conMoi()` SAU MỖI `await`, sai thì vứt kết quả đó đi.

     3. BỘ GÕ TIẾNG VIỆT. Unikey/bàn phím điện thoại bắn `input` giữa chừng khi chữ chưa thành
        ("tie" của "tiếng") ⇒ gọi máy chủ bằng chuỗi rác. Bỏ qua trong lúc đang ghép chữ
        (`compositionstart` → `compositionend`), ghép xong mới gọi.

   DÙNG:
     ganTimSong('tnTim', (gt, conMoi) => napDsLenh(gt, conMoi));
     // trong napDsLenh:
     //   const ds = (await apiGet('...?tim=' + encodeURIComponent(gt))).data;
     //   if (conMoi && !conMoi()) return;      // ⬅️ BẮT BUỘC, nếu không là dính bẫy số 2
     //   dsLenh = ds; veBang();

   Enter vẫn chạy NGAY (không đợi hết `cho`) và bị chặn submit — ô tìm nằm trong <form> mà Enter
   nạp lại cả trang là mất hết thứ đang nhập dở. Esc = xoá ô và nạp lại danh sách đầy đủ.

   Trả { chayNgay(), huy() }. `huy()` khi rời màn để một lượt gọi muộn không vẽ vào DOM đã chết.
   ================================================================================================ */
function ganTimSong(o, chay, tuyChon) {
  const el = typeof o === 'string' ? document.getElementById(o) : o;
  const rong = { chayNgay: function () {}, huy: function () {} };
  if (!el || typeof chay !== 'function') return rong;
  const t = tuyChon || {};
  const cho = t.cho == null ? 320 : (Number(t.cho) || 0);
  const toiThieu = Number(t.toiThieu) || 0;
  let hen = null, luot = 0, cuoi = null, dangGhepChu = false;

  function goiThat(epBuoc) {
    const gt = String(el.value == null ? '' : el.value).trim();
    /* Phím mũi tên, Ctrl+C, bấm chuột... không làm đổi chữ — gọi lại máy chủ là phí một lượt. */
    if (!epBuoc && gt === cuoi) return;
    /* Ô có `toiThieu` (vd 2 ký tự) nhưng ô TRỐNG vẫn phải gọi: đó là "bỏ lọc, trả danh sách đầy đủ". */
    if (!epBuoc && gt.length > 0 && gt.length < toiThieu) return;
    cuoi = gt;
    const n = ++luot;
    chay(gt, function () { return n === luot && document.body.contains(el); });
  }
  function huyHen() { if (hen) { clearTimeout(hen); hen = null; } }
  function hoan() {
    huyHen();
    hen = setTimeout(function () { hen = null; if (!dangGhepChu) goiThat(false); }, cho);
  }
  el.addEventListener('input', hoan);
  el.addEventListener('compositionstart', function () { dangGhepChu = true; });
  el.addEventListener('compositionend', function () { dangGhepChu = false; hoan(); });
  el.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); huyHen(); goiThat(true); return; }
    if (e.key === 'Escape' && String(el.value || '') !== '') {
      e.preventDefault(); el.value = ''; huyHen(); goiThat(true);
    }
  });
  return {
    chayNgay: function () { huyHen(); goiThat(true); },
    /* Tăng `luot` là mọi lượt đang bay tự coi như cũ ⇒ `conMoi()` của chúng trả false. */
    huy: function () { huyHen(); luot++; }
  };
}

/* ================================================================================================
   v9.05 — CHUỖI TÌM CỦA MỘT DÒNG: BỎ CHỮ TRÊN NÚT

   Trước v9.05 mỗi màn phải tự nhớ gắn data-notim vào ô "Thao tác". 11 màn đã quên — gồm TOÀN BỘ
   20 tab Danh mục (chung hàm rowActions), Phiếu thu, Phiếu chi, Điều chỉnh công nợ, Danh mục phụ
   kiện, Bảng kê BTP — nên gõ "sửa" hay "xóa" ra NGUYÊN BẢNG và người dùng tưởng ô tìm hỏng.

   Bỏ nút ngay tại đây thì không ai phải nhớ nữa, và nó bắt được cả nút nằm LẪN trong cột dữ liệu
   (nút "↔ 2 chiều" trong cột Khách hàng của sổ công nợ) — thứ mà data-notim theo CỘT không bắt
   được. data-notim vẫn giữ nguyên tác dụng cũ.

   ⚠️ GIỮ thẻ a: số phiếu, mã hàng, mã đơn hầu hết là link mở chi tiết — bỏ chúng là tìm không ra
   chính thứ người ta tìm nhiều nhất. Chỉ bỏ nút bấm và ô nhập (select/input/textarea) vì nội dung
   của chúng giống nhau ở mọi dòng.
   ⚠️ Chỉ nhân bản ô khi ô ĐÓ có nút — bảng vài trăm dòng mà nhân bản mọi ô là render khựng.
   ================================================================================================ */
/* 🔴 v8.07 ĐÃ TRẢ GIÁ MỘT LẦN CHO ĐÚNG CHỖ NÀY (xem ghi chú dài ở themCotSttMotBang):
   `.empty-hint` KHÔNG chỉ là dòng "chưa có dữ liệu" — nó còn là KIỂU CHỮ MỜ cho MỘT Ô bên trong
   một dòng dữ liệu THẬT: "chưa ghé", "chưa lên phiếu", "chưa có toạ độ", "— chưa liên kết —",
   "bán trực tiếp", "chưa ghi sổ cắt"... `querySelector` dò MỌI hậu duệ nên bắt nhầm những dòng
   đó là "dòng thông báo", rồi loại chúng khỏi ô tìm ⇒ gõ gì chúng cũng vẫn hiện, và bảng mà MỌI
   dòng đều có một ô như thế thì bị đếm là 0 dòng nên KHÔNG ĐƯỢC GẮN ô tìm nào cả. Hỏng im lặng.
   Dòng thông báo thật = nguyên dòng chỉ có MỘT ô, và chính ô đó là .empty-hint. */
function laDongThongBao(tr) {
  const o = tr.children;
  return o.length === 1 && o[0].classList && o[0].classList.contains('empty-hint');
}

function chuoiTimCuaDong(tr) {
  const BO = 'button, select, input, textarea, [data-notim]';
  const o = Array.from(tr.children).filter(td => !td.hasAttribute('data-notim'));
  return boDau(o.map(td => {
    if (!td.querySelector(BO)) return td.textContent || '';
    const c = td.cloneNode(true);
    c.querySelectorAll(BO).forEach(e => e.remove());
    return c.textContent || '';
  }).join(' '));
}

/* ================================================================================================
   v9.05 — TỰ DỰNG Ô TÌM RỒI GẮN VÀO BẢNG ĐÃ VẼ

   Nguyen 2026-10-26: *"rà soát hết các danh sách chức năng chưa có tìm kiếm, bổ sung tìm kiếm ký
   tự bất kỳ"*. Kiểm kê ra 66 màn danh sách chưa có ô tìm trên 15 file.

   Hai hàm này dựng SẴN ô tìm và chèn ngay trên bảng, nên nơi gọi chỉ thêm MỘT dòng SAU khi vẽ
   xong — không phải đụng vào bên trong chuỗi HTML. Đó là cả lý do tồn tại của chúng: sửa 66 chỗ
   bên trong template literal là gần như chắc chắn có một lần đặt nhầm dấu nháy ngược hoặc ${},
   mà lỗi đó đã làm SẬP máy chạy thật hai lần (v7.98, v8.73).

   themOTim(goc, { table, id, goiY, ...optsCuaWireTableSearch })
     - table: phần tử bảng, hoặc chuỗi selector, hoặc bỏ trống = bảng đầu tiên trong goc.
     - Mọi tùy chọn khác (tongTheoLoc, tomTat...) chuyển thẳng cho wireTableSearch.

   themOTimTuDong(goc, { boQua, toiThieu, goiY })
     - Gắn cho MỌI bảng trong goc chưa có ai lo. Bảng nào đã gọi wireTableSearch rồi thì bỏ qua
       (wireTableSearch tự đánh dấu data-coOTim), nên gọi thêm dòng này ở màn đã có ô tìm là vô
       hại — không sinh ô thứ hai.
     - Bảng không muốn có ô tìm thì gắn thuộc tính data-khongtim lên chính thẻ table.
   ================================================================================================ */
function themOTim(goc, opts) {
  opts = opts || {};
  const table = typeof opts.table === 'string' ? goc.querySelector(opts.table)
    : (opts.table || goc.querySelector('table'));
  if (!table || !goc) return null;
  if (table.hasAttribute('data-khongtim')) return null;
  if (!table.querySelector('tbody')) return null;
  if (table.dataset.coOTim === '1') {
    /* ⚠️ Có màn VẼ LẠI tbody mà GIỮ NGUYÊN thẻ table (vd danh sách Shop của DMS khi đổi ô lọc:
       chỉ thay innerHTML của tbody). Dấu coOTim còn nguyên nên nhìn qua tưởng đã có ô tìm, nhưng
       ô tìm cũ đang giữ danh sách phần tử dòng CŨ — đã bị thay — nên gõ gì cũng không lọc được
       dòng nào. Đúng kiểu hỏng im lặng: ô vẫn đó, gõ vẫn được, chỉ là vô tác dụng.
       Nhận ra bằng dòng dữ liệu đầu CHƯA có data-tim (dòng mới tinh), rồi gỡ ô cũ gắn lại. */
    const dongDau = table.querySelector('tbody > tr:not([data-tong])');
    // hasAttribute chứ không phải giá trị: data-tim="" (mọi cột đều rỗng) vẫn là ĐÃ GẮN.
    if (!dongDau || dongDau.hasAttribute('data-tim') || laDongThongBao(dongDau)) return null;
    const hopCu = table.dataset.oTimHop ? goc.querySelector('#' + table.dataset.oTimHop) : null;
    if (hopCu && hopCu.parentNode) hopCu.parentNode.removeChild(hopCu);
    delete table.dataset.coOTim;
  }

  themOTim._dem = (themOTim._dem || 0) + 1;
  const id = opts.id || ('oTimTuDong' + themOTim._dem);

  /* Chèn ô tìm NGOÀI khung cuộn ngang của bảng: bảng rộng thường bọc trong một div overflow:auto,
     để ô tìm bên trong là nó trôi đi mất khi kéo ngang.
     ⚠️ Chỉ trèo qua lớp bọc THUẦN — thẻ cha phải có ĐÚNG MỘT con, và con đó là bảng. Thiếu điều
     kiện "đúng một con" là trèo quá tay: ra khỏi cả .card hay fieldset vốn còn chứa tiêu đề, làm
     ô tìm rơi lên TRÊN khung, trông như ô của khối phía trước (rà chéo v9.05 bắt 6 màn như vậy). */
  let neo = table;
  while (neo.parentNode && neo.parentNode !== goc && neo.parentNode.nodeType === 1
         && neo.parentNode.children.length === 1
         && neo.parentNode.querySelectorAll('table').length === 1) neo = neo.parentNode;
  if (!neo.parentNode) return null;

  const hop = document.createElement('div');
  hop.className = 'o-tim-bang';
  hop.id = id + 'Hop';
  hop.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0;';
  hop.innerHTML = searchBoxHtml(id, opts.goiY || '🔍 Gõ để tìm trong mọi cột...')
    + '<span id="' + id + 'Info" class="empty-hint" style="padding:0;"></span>';
  neo.parentNode.insertBefore(hop, neo);
  table.dataset.oTimHop = hop.id;   // để lần vẽ lại còn gỡ đúng ô cũ (xem khối coOTim ở trên)

  const tuyChon = {};
  Object.keys(opts).forEach(k => { if (k !== 'table' && k !== 'id' && k !== 'goiY') tuyChon[k] = opts[k]; });
  tuyChon.table = table;
  tuyChon.infoId = id + 'Info';
  wireTableSearch(goc, id, tuyChon);

  /* ⚠️ DÒNG TỔNG LÀ TIỀN. wireTableSearch chỉ cộng lại dòng tổng khi nơi gọi bật `tongTheoLoc`
     VÀ các ô tiền có khai data-cot/data-so. Phần lớn bảng cũ chưa khai, nên lọc xong thì thân
     bảng là của vài dòng mà dòng TỔNG vẫn là tổng của cả bảng — người đọc tưởng đó là số của
     phần đang xem. Chưa cộng lại được thì ít nhất phải NÓI RA, không để số tiền nói dối. */
  const dongTong = table.querySelector('tbody > tr[data-tong], tfoot tr');
  if (dongTong && !dongTong.querySelector('[data-cot][data-so]')) {
    const oGo = hop.querySelector('#' + id);
    const canh = document.createElement('span');
    canh.className = 'empty-hint';
    canh.style.cssText = 'padding:0;color:#c0392b;';
    hop.appendChild(canh);
    if (oGo) oGo.addEventListener('input', () => {
      canh.textContent = oGo.value.trim() ? '⚠️ Dòng TỔNG vẫn là tổng của CẢ bảng, không theo ô tìm.' : '';
    });
  }
  return hop;
}

function themOTimTuDong(goc, opts) {
  opts = opts || {};
  if (!goc) return 0;
  const toiThieu = opts.toiThieu == null ? 2 : opts.toiThieu;
  let dem = 0;
  Array.from(goc.querySelectorAll('table')).forEach((table, i) => {
    if (i < (opts.boQua || 0)) return;
    /* KHÔNG tự loại bảng đã có coOTim ở đây — chính themOTim phân biệt "đã có ô tìm còn dùng
       được" với "đã có ô tìm nhưng dòng đã bị vẽ lại, phải gắn lại". */
    if (table.hasAttribute('data-khongtim')) return;
    const tbody = table.querySelector('tbody');
    if (!tbody) return;
    /* Bảng chưa đủ dòng thì ô tìm chỉ làm rối màn hình. Dòng TỔNG và dòng "chưa có dữ liệu"
       không tính là dòng dữ liệu. */
    const soDong = Array.from(tbody.querySelectorAll(':scope > tr'))
      .filter(tr => !tr.hasAttribute('data-tong') && !laDongThongBao(tr)).length;
    if (soDong < toiThieu) return;
    if (themOTim(goc, { table, goiY: opts.goiY })) dem++;
  });
  return dem;
}
/* ================================================================================================
   TÌM KIẾM TRONG MỘT BẢNG ĐÃ VẼ — lọc bằng ẩn/hiện dòng, KHÔNG gọi lại API, KHÔNG vẽ lại bảng.
   Nhờ vậy giữ nguyên mọi sự kiện đã gắn trên dòng (nút Sửa/Xóa, link mở chi tiết) và giữ cột STT
   tự động (danhLaiStt đánh lại theo các dòng đang hiện).

   v8.72 — NÂNG CẤP BẢN DÙNG CHUNG, thay vì viết bản thứ ba:
     1. TÁCH TỪ, khớp HẾT (thay cho so nguyên chuỗi). Gõ "cotton do" ra được dòng có "cotton" ở cột
        này và "đỏ" ở cột kia. So nguyên chuỗi thì chỉ cần gõ thừa một dấu cách là mất sạch kết quả,
        người dùng tưởng không có dữ liệu. Cùng luật với ô tìm ở Danh sách lệnh SX (v7.92) và Báo
        cáo kinh doanh (v8.62) — ba nơi nay dùng CHUNG một luật, không còn lệch nhau.
        ⚠️ Chỉ NỚI RỘNG kết quả so với bản cũ: dòng nào khớp chuỗi liền thì cũng chứa đủ các từ.
     2. Dòng TỔNG (`data-tong`) LUÔN HIỆN — nó là tổng của cả bảng, không phải một dòng dữ liệu.
        Ẩn nó theo bộ lọc là người đọc mất mốc đối chiếu. Bản cũ ẩn luôn, đó là lỗi im lặng.
     3. Bỏ qua dòng rỗng có sẵn (.empty-hint) khi đếm — không thì bảng rỗng vẫn "tìm thấy 1 dòng".
   ================================================================================================ */
function wireTableSearch(body, id, opts) {
  const input = body.querySelector('#' + (id || 'dmSearchBox'));
  const table = (opts && opts.table) || body.querySelector('table');
  if (!input || !table) return;
  const tbody = table.querySelector('tbody');
  if (!tbody) return;
  /* Đánh dấu NGAY — kể cả khi bảng rỗng và hàm thoát sớm bên dưới — để themOTimTuDong() không gắn
     thêm ô tìm thứ hai lên bảng đã có người lo. */
  table.dataset.coOTim = '1';
  /* v9.05: laDongThongBao thay cho querySelector('.empty-hint') — xem ghi chú ở chính hàm đó.
     Bản cũ loại nhầm MỌI dòng dữ liệu có một ô chữ mờ ("chưa ghé", "chưa lên phiếu"...) khỏi bộ
     lọc, nên những dòng đó gõ gì cũng vẫn hiện. */
  const rows = Array.from(tbody.querySelectorAll(':scope > tr'))
    .filter(tr => !tr.hasAttribute('data-tong') && !laDongThongBao(tr));
  if (!rows.length) { input.disabled = true; return; }
  // Lay so cot tu <thead> (khong dung rows[0].children.length) - neu bang dang rong (chi co 1 dong
  // "Chua co du lieu" gom 1 <td colspan> duy nhat) thi rows[0].children.length se sai (ra 1 thay vi
  // dung so cot that), lam dong "khong tim thay" hien hep hon ca bang.
  /* v9.05: __soCotCuaBang chỉ đếm HÀNG ĐẦU của thead và có cộng colspan. Bản cũ đếm mọi <th> của
     cả thead, nên bảng có thead HAI hàng (vd Đơn khách đặt hàng: hàng tiêu đề + hàng ô lọc) ra số
     cột gấp đôi — dòng "không tìm thấy" khai colspan sai (trình duyệt tự kẹp nên chỉ sai ngầm). */
  const colCount = (typeof __soCotCuaBang === 'function' ? __soCotCuaBang(table) : 0)
    || table.querySelectorAll('thead th').length || rows[0].children.length;
  /* Dựng chuỗi tìm SẴN một lần: bảng vài trăm dòng mà normalize lại textContent mỗi lần gõ phím
     là gõ bị khựng.

     ⚠️ Ô nào gắn `data-notim` thì KHÔNG đưa vào chuỗi tìm. Dùng cho cột "Thao tác": chữ trên nút
     ("Xuất kho", "Lập/Sửa") giống hệt nhau ở mọi dòng, để lọt vào là gõ đúng chữ đó ra nguyên bảng
     — người dùng tưởng ô tìm hỏng. Đây đúng là lý do v7.92 ở Danh sách lệnh SX phải tự ghép chuỗi
     thay vì dùng textContent.
     Dòng nào đã tự gắn sẵn `data-tim` thì GIỮ NGUYÊN — nơi gọi biết rõ cần tìm theo gì hơn. */
  rows.forEach(tr => {
    if (tr.dataset.tim) return;
    tr.dataset.tim = chuoiTimCuaDong(tr);
  });

  /* Dòng "không tìm thấy" dựng NGAY BÂY GIỜ, trước khi themCotStt() chèn thêm cột STT — dựng sau
     là dòng này hụt đúng một ô (bài học v7.92). */
  const noResultRow = document.createElement('tr');
  noResultRow.style.display = 'none';
  noResultRow.innerHTML = `<td colspan="${colCount}" class="empty-hint">Không tìm thấy dòng nào khớp.</td>`;
  tbody.appendChild(noResultRow);

  const info = (opts && opts.infoId) ? body.querySelector('#' + opts.infoId) : null;

  /* ================================================================================================
     v8.89 — DÒNG TỔNG CỘNG LẠI THEO KẾT QUẢ ĐANG LỌC  (opts.tongTheoLoc)

     Nguyen 2026-10-12: *"khi gõ tìm kiếm phần tổng cộng có thể thay đổi theo hiển thị khách hàng
     hiện tại, đang cộng cố định tổng công nợ của tất cả các khách"*.
     Lọc còn 1 khách mà dòng TỔNG vẫn là tổng của toàn bộ ⇒ người đọc tưởng đó là số của khách đang
     xem. Đây là con số tiền, không phải cột trang trí.

     ⚠️ CỘNG THEO `data-so`, KHÔNG parse lại chuỗi đã định dạng. "163.031.698" parse ngược được,
     nhưng chỉ cần một ô đổi cách hiển thị (thêm đơn vị, thêm thẻ <b>, số âm trong ngoặc) là phép
     cộng ra số khác mà vẫn in đẹp. Ô nào muốn được cộng thì nơi gọi gắn:
         data-cot="<tên cột>" data-so="<số thô>"

     ⚠️ KHỚP THEO TÊN CỘT, KHÔNG theo vị trí. Khớp theo chỉ số ô thì hiện tại vẫn đúng, nhưng chỉ
     vì ô gộp (colspan) của dòng tổng đang nằm ở CUỐI. Ai thêm một ô gộp vào GIỮA dòng tổng — rất
     tự nhiên, kiểu <td colspan="2">TỔNG</td> — là tiền rơi nhầm cột, in ra vẫn đẹp, không báo lỗi
     gì. Đây là số tiền.

     `opts.tomTat(tt)` (tùy chọn): gọi sau mỗi lần lọc, để nơi nào có dòng tóm tắt NGOÀI bảng tự vẽ
     lại. Thiếu nó thì màn hình có hai con số tiền mâu thuẫn: trong bảng "TỔNG (đang lọc)" một kiểu,
     thanh công cụ phía trên một kiểu.
       tt = { hien, tong: { <tên cột>: <số> }, dangLoc }

     Mặc định TẮT: không truyền tongTheoLoc thì mọi bảng chạy y như trước.
     ================================================================================================ */
  const dongTong = (opts && opts.tongTheoLoc)
    ? tbody.querySelector(':scope > tr[data-tong]') : null;
  const nhanTong = dongTong ? dongTong.querySelector('[data-nhan-tong]') : null;
  const nhanTongGoc = nhanTong ? nhanTong.textContent : '';
  function congLaiTong(hien, dangLoc) {
    if (!dongTong) return;
    const tong = {};
    rows.forEach(tr => {
      if (tr.style.display === 'none') return;
      tr.querySelectorAll('[data-cot][data-so]').forEach(o => {
        tong[o.dataset.cot] = (tong[o.dataset.cot] || 0) + (Number(o.dataset.so) || 0);
      });
    });
    dongTong.querySelectorAll('[data-cot][data-so]').forEach(oTong => {
      const v = tong[oTong.dataset.cot] || 0;
      oTong.dataset.so = v;
      // Giữ nguyên lớp bọc (vd <b style="color:...">) nếu ô vốn có, chỉ thay phần số.
      const trong = oTong.firstElementChild;
      if (trong && !trong.nextElementSibling) trong.textContent = fmtNumber(v);
      else oTong.textContent = fmtNumber(v);
    });
    if (nhanTong) nhanTong.textContent = dangLoc ? nhanTongGoc + ' (đang lọc)' : nhanTongGoc;
    if (opts && typeof opts.tomTat === 'function') opts.tomTat({ hien, tong, dangLoc });
  }

  input.addEventListener('input', () => {
    const tu = boDau(input.value).split(/\s+/).filter(Boolean);
    let hien = 0;
    rows.forEach(tr => {
      const khop = !tu.length || tu.every(t => tr.dataset.tim.indexOf(t) !== -1);
      tr.style.display = khop ? '' : 'none';
      if (khop) hien++;
    });
    noResultRow.style.display = hien ? 'none' : '';
    congLaiTong(hien, tu.length > 0);
    if (info) info.textContent = tu.length ? `Hiện ${fmtNumber(hien)}/${fmtNumber(rows.length)} dòng` : '';
    // danhLaiStt tự bỏ qua bảng không có cột STT (table.__cotStt == null) và tự bỏ qua dòng đang ẩn.
    if (typeof danhLaiStt === 'function') danhLaiStt(table);
  });
}

/* ================= LUU NHAP DANG DO (localStorage) =================
   v5.3 (muc 3): chong mat du lieu khi dang nhap lieu dai (nhieu dong) ma tat/bat lai trinh duyet
   truoc khi bam Luu ("khi nhap lieu do neu chua luu, tat di bat lai se refresh trang moi nhap lai tu
   dau"). Day la 1 web app thong thuong chay trong trinh duyet cua nguoi dung (KHONG phai artifact
   Claude.ai) nen localStorage dung binh thuong, khong bi cam. Chi ap dung cho vai man hinh nhap lieu
   NHIEU DONG cu the (xem module.khovai.js) - KHONG dung de luu du lieu nhay cam. */
function saveDraft(key, data) {
  try { localStorage.setItem('qlnb_draft_' + key, JSON.stringify(data)); } catch (e) { /* vd trinh duyet chan localStorage - im lang, khong lam gian doan nhap lieu */ }
}
function loadDraft(key) {
  try {
    const raw = localStorage.getItem('qlnb_draft_' + key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function clearDraft(key) {
  try { localStorage.removeItem('qlnb_draft_' + key); } catch (e) { /* im lang */ }
}

/* ================= IN PHIEU (dung chung cho tat ca man hinh Nhap/Xuat) =================
   v5.8: doi tu window.open('', '_blank') (tao TAB/CUA SO moi) sang 1 <iframe> AN gan ngay vao trang
   hien tai + iframe.contentWindow.print() - fix loi "đang có lệnh in thì không thao tác được bên
   chính" (yeu cau v5.8). Dieu tra rieng cho thay goc van de: window.open('', '_blank') LUON kich hoat
   hanh vi CHUYEN TAB tu dong cua trinh duyet moi khi duoc goi tu 1 cu click that su cua nguoi dung -
   day la hanh vi trinh duyet, KHONG co flag/API JS nao tat duoc (v5.7 da ghi chu dieu nay khi bo
   w.focus(), nhung do la fix "sai vi tri" - van con tao tab moi, chi bot 1 phan nho cua trieu chung).
   Iframe AN (0x0, khong hien) khong tao browsing context/tab moi nen KHONG kich hoat hanh vi chuyen
   tab do - hop thoai in hien ra (native, do he dieu hanh/trinh duyet ve) nhung tab CHINH van nguyen,
   thao tac binh thuong duoc trong luc do. Iframe cung KHONG bi popup blocker chan (khac window.open)
   nen khong con can meo "mo cua so TRUOC khi await du lieu" nhu ban v5.5 cu (openPrintWindow +
   printPhieuInto tach roi) - gop lai thanh 1 ham duy nhat printHtml(), goi duoc o BAT KY dau (truoc
   hay sau await) deu an toan nhu nhau. */
// Tieu de cong ty in dau trang cho MOI phieu (dung chung, khong can sua tung man hinh Nhap/Xuat).
// v5.4: da nhan va doi chieu dung file "mau_phieu.docx" nguoi dung dinh kem - ten cong ty + dia chi
// khop voi dau trang cua ca 4 mau phieu (Nhap/Xuat kho vai, Nhap/Xuat kho phu kien). Khong con la
// placeholder/suy doan nhu cac ban truoc (xem lich su o v5.1) - neu mau that su thay doi sau nay
// (them logo/ma so thue...), can gui lai file moi de cap nhat.
const COMPANY_LETTERHEAD_HTML = `
  <div class="p-letterhead">
    <div class="p-company">CÔNG TY TNHH THỜI TRANG MOYN</div>
    <div class="p-address">Thôn Đại tự, xã Hoài Đức, TP Hà Nội</div>
  </div>`;

/* v6.25.1: ĐẦU PHIẾU CÓ LOGO (logo trái - tên/địa chỉ giữa, đúng khuôn mẫu Word).
   THAY LOGO: đặt file ảnh tên `logo.png` vào thư mục `frontend/` (cùng chỗ index.html) là xong;
   chưa có thì tự dùng icon của phần mềm (/icons/icon-192.png) nên phiếu không bao giờ vỡ bố cục.
   Chỉ phiếu nào truyền opts.logo = true mới hiện logo — các phiếu cũ giữ nguyên đầu phiếu như trước. */
const COMPANY_LOGO_SRC = '/logo.png';
const COMPANY_LETTERHEAD_LOGO_HTML = `
  <div class="p-letterhead" style="display:flex;align-items:center;gap:14px;text-align:left;">
    <img src="${COMPANY_LOGO_SRC}" alt=""
         onerror="this.onerror=null;this.src='/icons/icon-192.png';"
         style="height:62px;width:auto;max-width:130px;object-fit:contain;">
    <div style="flex:1;text-align:center;">
      <div class="p-company">CÔNG TY TNHH THỜI TRANG MOYN</div>
      <div class="p-address">Thôn Đại tự, xã Hoài Đức, TP Hà Nội</div>
    </div>
  </div>`;

// v5.4: dinh dang "Ngay D thang M nam YYYY" - dong tieu de ngay dung chung cho ca 4 mau phieu in
// (mau_phieu.docx: dong nay tach rieng, KHONG gop chung voi "So phieu" nhu cach lam truoc day).
function fmtNgayThangNam(dateVal) {
  if (!dateVal) return 'Ngày ..... tháng ..... năm .....';
  const d = new Date(dateVal);
  return `Ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;
}

// v5.43: đầu phiếu in kho (nhập/xuất vải + phụ kiện) — TÊN PHIẾU căn giữa; dòng dưới: ngày tháng
// căn giữa trang + Số phiếu căn phải CÙNG 1 dòng. Dùng chung cho cả 4 phiếu để đồng nhất.
function phieuHeaderHtml(title, dateVal, soVal) {
  return `<h2 style="text-align:center;margin:0 0 4px;">${escapeHtml(title)}</h2>
      <div style="display:flex;align-items:baseline;margin:0 0 10px;font-size:13px;">
        <span style="flex:1;"></span>
        <span style="flex:1;text-align:center;white-space:nowrap;">${fmtNgayThangNam(dateVal)}</span>
        <span style="flex:1;text-align:right;"><b>Số:</b> ${escapeHtml(String(soVal == null ? '' : soVal))}</span>
      </div>`;
}

// v5.8: ham IN DUY NHAT dung chung cho toan bo app (thay the printPhieu/openPrintWindow/printPhieuInto
// cua ban v5.5-v5.7). opts.extraStyle (tuy chon): CSS bo sung/ghi de rieng cho 1 loai phieu (vd @page
// kich thuoc rieng cho in tem A6 - xem printTemHangLoat trong module.khovai.js); opts.noLetterhead
// (tuy chon): bo qua dau trang cong ty (tem QR khong can dau trang).
/* ================================================================================================
   v11.03 — KHỔ GIẤY + CHIỀU GIẤY CHO BẢN IN  (Nguyen 21/12/2026: *"các bản in đều chọn được khổ
   giấy và chiều của giấy ngang, dọc"*; anh chốt cách làm: *"mỗi màn đặt sẵn + nút đổi khi cần"*).

   🔴 VÌ SAO KHÔNG ĐỂ HỘP IN CỦA TRÌNH DUYỆT LO: printHtml TỰ CHIA TRANG để in được dòng
   "Trang k / n" (Chrome không đánh số trang bằng CSS được). Đã tự chia trang thì PHẢI tự biết khổ
   giấy — ba chỗ dưới đây đang khoá cứng A4 dọc:
       @page{size:...}            · bề ngang iframe để ĐO · chiều cao một trang để CẮT
   Sửa một chỗ mà quên hai chỗ kia thì giấy xoay nhưng nội dung vẫn cắt theo A4 dọc ⇒ TRÀN TRANG và
   số trang sai. Nay cả ba lấy từ MỘT nguồn: kichThuocGiay().

   MẶC ĐỊNH A4 DỌC ⇒ mọi bản in đang chạy giữ nguyên từng milimét, không màn nào phải sửa gì.
   ================================================================================================ */
const KHO_GIAY = {
  A4: { ten: 'A4 (210×297)', rong: 210, cao: 297 },
  A5: { ten: 'A5 (148×210)', rong: 148, cao: 210 },
  A3: { ten: 'A3 (297×420)', rong: 297, cao: 420 },
  Letter: { ten: 'Letter (216×279)', rong: 216, cao: 279 }
};
/* Trả về { rong, cao } tính bằng mm, ĐÃ xoay nếu chọn giấy ngang. */
function kichThuocGiay(kho, chieu) {
  const k = KHO_GIAY[kho] || KHO_GIAY.A4;
  const ngang = String(chieu || '').toLowerCase() === 'ngang';
  return ngang ? { rong: k.cao, cao: k.rong } : { rong: k.rong, cao: k.cao };
}

/* Ô chọn khổ + chiều đặt cạnh nút In. `khoa` để NHỚ lựa chọn riêng cho từng màn: sổ công nợ hay in
   ngang, phiếu thu hay in dọc — nhớ chung một chỗ là màn này đổi thì màn kia cũng đổi theo.
   Nhớ bằng localStorage: chỉ là tuỳ chọn hiển thị, mất cũng không sao (lùi về `macDinh` của màn). */
function oChonKhoGiayHtml(khoa, macDinhKho, macDinhChieu) {
  const d = docChonKhoGiay(khoa, macDinhKho, macDinhChieu);
  const ops = Object.keys(KHO_GIAY).map(k =>
    '<option value="' + k + '"' + (d.kho === k ? ' selected' : '') + '>' + escapeHtml(KHO_GIAY[k].ten) + '</option>').join('');
  return '<select id="kg_' + escapeHtml(khoa) + '" class="kg-chon" data-khoa="' + escapeHtml(khoa) + '" '
    + 'title="Khổ giấy khi in" style="padding:2px 4px;font-size:12px;">' + ops + '</select>'
    + '<select id="kgc_' + escapeHtml(khoa) + '" class="kg-chon" data-khoa="' + escapeHtml(khoa) + '" '
    + 'title="Chiều giấy khi in" style="padding:2px 4px;font-size:12px;">'
    + '<option value="doc"' + (d.chieu === 'doc' ? ' selected' : '') + '>Dọc</option>'
    + '<option value="ngang"' + (d.chieu === 'ngang' ? ' selected' : '') + '>Ngang</option></select>';
}
function docChonKhoGiay(khoa, macDinhKho, macDinhChieu) {
  let kho = macDinhKho || 'A4', chieu = macDinhChieu || 'doc';
  const oK = document.getElementById('kg_' + khoa), oC = document.getElementById('kgc_' + khoa);
  if (oK && oC) { kho = oK.value; chieu = oC.value; }
  else {
    /* Chưa vẽ ô (hoặc màn không có ô) thì lấy lựa chọn đã nhớ, không có thì mặc định của màn. */
    try {
      const luu = JSON.parse(localStorage.getItem('khoGiay_' + khoa) || 'null');
      if (luu && luu.kho) { kho = luu.kho; chieu = luu.chieu || chieu; }
    } catch (e) { /* trình duyệt chặn localStorage: dùng mặc định, không được ném lỗi */ }
  }
  if (!KHO_GIAY[kho]) kho = 'A4';
  if (chieu !== 'ngang') chieu = 'doc';
  try { localStorage.setItem('khoGiay_' + khoa, JSON.stringify({ kho, chieu })); } catch (e) {}
  return { kho, chieu };
}

function printHtml(title, bodyHtml, opts) {
  opts = opts || {};
  /* v6.73: iframe phải RỘNG ĐÚNG BẰNG VÙNG IN (A4 210mm − lề 2×10mm = 190mm) thì đo chiều cao nội
     dung mới ra đúng số trang. Trước đây để 0×0 nên mọi phép đo đều vô nghĩa.
     Đẩy ra ngoài màn hình thay vì thu về 0 — người dùng vẫn không thấy gì, mà trình duyệt vẫn dàn
     trang thật để đo. Bản IN không đổi: lúc in trình duyệt dàn theo @page chứ không theo cỡ iframe. */
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  /* v11.03: bề ngang iframe = bề ngang giấy trừ hai lề. Sai chỗ này là mọi phép đo chiều cao sai
     theo, vì bảng co giãn theo bề ngang. */
  const giay = kichThuocGiay(opts.khoGiay, opts.chieuGiay);
  iframe.style.width = (giay.rong - 20) + 'mm';
  iframe.style.height = giay.cao + 'mm';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  /* v6.65: ĐẶT TÊN FILE KHI IN / CHIA SẺ TRÊN ĐIỆN THOẠI.
     Bản in dựng trong iframe, và <title> của iframe chỉ có tác dụng trên trình duyệt máy tính.
     Trên điện thoại (Chrome Android, Safari iOS) hộp "Chia sẻ / Lưu PDF" lấy tên từ TITLE CỦA TRANG
     CHÍNH — nên phiếu nào cũng ra tên kiểu "QLNoiBo.pdf", không phân biệt được phiếu nào của khách nào.
     Cách xử lý: đổi tạm title của trang chính trong lúc in, xong thì trả lại. Trả lại trong cleanup()
     nên dù người dùng bấm Hủy hay in lỗi, tiêu đề trang vẫn về đúng như cũ. */
  const titleGoc = document.title;
  if (title) document.title = String(title).replace(/[\\/:*?"<>|]/g, '-');

  let cleaned = false;
  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    document.title = titleGoc;
    // Doi 1 chut sau khi hop thoai in dong (afterprint) roi moi go iframe khoi trang - go NGAY LAP TUC
    // co the cat ngang qua trinh in tren 1 so trinh duyet.
    setTimeout(() => { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); }, 1000);
  }

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <html><head><title>${escapeHtml(title)}</title>
    <style>
      @page{size:${giay.rong}mm ${giay.cao}mm;margin:10mm;}
      body{font-family:Arial,sans-serif;padding:0;margin:0;color:#111;}
      table{border-collapse:collapse;width:100%;margin-top:10px;}
      th,td{border:1px solid #999;padding:6px 8px;font-size:13px;text-align:left;}
      th{background:#f0f2f5;}
      .p-letterhead{text-align:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:14px;}
      .p-company{font-size:16px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;}
      .p-address{font-size:12.5px;color:#333;margin-top:2px;}
      h2{margin:0 0 4px;} h3{margin:18px 0 4px;}
      .p-meta{font-size:13px;margin:2px 0;}
      .p-sign{display:flex;justify-content:space-between;margin-top:50px;text-align:center;font-size:13px;}
      .p-sign > div{flex:1;}
      .p-sign .line{margin-top:60px;border-top:1px solid #333;padding-top:4px;width:70%;margin-left:auto;margin-right:auto;}
      /* v6.73: SỐ TRANG "Trang k / n". body phải position:relative để các ô số trang đặt tuyệt đối
         tính mốc theo body. Ô số trang KHÔNG chiếm chiều cao (absolute) nên không đẩy nội dung. */
      /* v6.73.2: CẮT TRANG CỨNG. Mỗi .p-page cao đúng vùng nội dung dùng được, chừa sẵn dải trống
         cuối trang cho số trang — nhờ vậy số trang KHÔNG BAO GIỜ đè lên bảng dữ liệu.
         Cách cũ (đặt tuyệt đối theo toạ độ) không có dải trống nào nên luôn có nguy cơ chồng chữ. */
      .p-page{position:relative;overflow:visible;page-break-after:always;break-after:page;}
      .p-page:last-child{page-break-after:auto;break-after:auto;}
      .p-sotrang{position:absolute;bottom:2px;right:0;font-size:11px;color:#555;white-space:nowrap;}
      ${opts.extraStyle || ''}
    </style></head>
    <body>${opts.noLetterhead ? '' : (opts.logo ? COMPANY_LETTERHEAD_LOGO_HTML : COMPANY_LETTERHEAD_HTML)}${bodyHtml}</body></html>`);
  doc.close();

  /* v7.84 — CỘT STT trên bảng của BẢN IN. Bản in dựng trong iframe (một `document` KHÁC), nên
     MutationObserver theo `.content` của trang chính không với tới đây — phải gọi thẳng.
     Gọi NGAY SAU doc.close() và TRƯỚC khi đo trang: thêm một cột là đổi bề rộng/chiều cao bảng,
     đo trước rồi chèn sau thì số trang tính ra sai. Phiếu nào không muốn có thì <table data-nostt>. */
  try { themCotStt(doc); } catch (e) { /* thiếu cột STT không được làm hỏng bản in */ }

  /* ================================================================================================
     v6.73 — ĐÁNH SỐ TRANG "Trang k / n" CHO MỌI PHIẾU IN.
     Vì sao phải tự tính: Chrome KHÔNG hỗ trợ `@page { @bottom-right { content: counter(page) } }`
     (chỉ các bộ dàn trang chuyên dụng mới có), nên không có cách khai báo thuần CSS.
     Cách làm: đo chiều cao nội dung, chia cho chiều cao một trang in, rồi đặt ô số trang tuyệt đối
     tại đáy mỗi trang. Đặt ở ĐÂY (printHtml) nên MỌI phiếu của hệ thống đều có, không phiếu nào sót.

     ⚠️ HẠN CHẾ CẦN BIẾT: số trang tính theo chiều cao nội dung. Nếu trình duyệt đẩy nguyên một khối
     (dòng bảng, khối chữ ký) xuống trang sau để không cắt đôi, nội dung thật sẽ tụt so với mốc đã
     tính và ô số trang có thể lệch vài chục pixel. Tổng số trang thì vẫn đúng.
     ================================================================================================ */
  function chenSoTrang() {
    if (opts.khongSoTrang) return;                 // phiếu nào không muốn đánh số thì truyền cờ này
    const d2 = iframe.contentWindow.document;
    const b2 = d2.body;
    if (!b2 || !b2.children.length) return;

    const MM = 96 / 25.4;                          // 1mm ở 96dpi
    /* v11.03: lấy TỪ CÙNG kichThuocGiay() với @page và bề ngang iframe. Ba chỗ một nguồn — khoá
       cứng lại ở đây là giấy xoay mà nội dung vẫn cắt theo A4 dọc ⇒ tràn trang, số trang sai. */
    const caoTrang = Math.round((giay.cao - 20) * MM);   // trừ lề trên + dưới (10mm mỗi bên)
    const caoChan = 26;                            // dải trống DÀNH RIÊNG cho số trang, cuối mỗi trang
    const dung = caoTrang - caoChan;               // chiều cao nội dung thật sự dùng được mỗi trang

    /* Gom các khối đang có ra trước, rồi rót lại vào từng trang. Phải chụp danh sách con TRƯỚC khi
       bắt đầu chuyển, vì b2.children là danh sách SỐNG — vừa duyệt vừa gỡ phần tử sẽ nhảy cóc. */
    const khoi = Array.prototype.slice.call(b2.children);
    b2.innerHTML = '';

    const dsTrang = [];
    function trangMoi() {
      const t = d2.createElement('div');
      t.className = 'p-page';
      t.style.height = dung + 'px';
      b2.appendChild(t);
      dsTrang.push(t);
      return t;
    }
    let trang = trangMoi();
    const conLai = () => dung - trang.scrollHeight;

    /* Bảng cao hơn một trang thì CẮT THEO DÒNG: giữ nguyên <thead> ở mỗi phần để trang nào cũng có
       tiêu đề cột. Không cắt thì cả bảng bị đẩy sang trang sau, để lại nửa trang trống. */
    function rotBang(tb) {
      const than = tb.tBodies[0];
      if (!than || !than.rows.length) { trang.appendChild(tb); return; }
      const dong = Array.prototype.slice.call(than.rows);
      let phan = tb.cloneNode(true);
      const thanMoi = () => { const t = phan.tBodies[0]; t.innerHTML = ''; return t; };
      let than2 = thanMoi();
      const dsPhan = [phan];
      trang.appendChild(phan);
      dong.forEach(tr => {
        const them = () => than2.appendChild(tr.cloneNode(true));
        them();
        if (trang.scrollHeight <= dung) return;    // còn chỗ -> giữ nguyên
        than2.removeChild(than2.lastChild);        // trả lại dòng vừa làm tràn

        /* ================================================================================================
           v7.31 — SỬA LỖI MẤT DỮ LIỆU KHI IN (bảng nhỏ ở cuối phiếu biến mất).
           Bản cũ:  if (!than2.rows.length) return;   // "đành để tràn, không mất dữ liệu"
           Nhưng ngay TRƯỚC dòng đó đã `removeChild` dòng vừa thêm, rồi `return` -> DÒNG BỊ MẤT HẲN.
           Xảy ra khi trang hiện tại đã gần đầy: bảng mới vào chưa kịp có dòng nào thì đã tràn, nên
           MỌI dòng của bảng đó đều rơi vào nhánh này và mất sạch — bảng in ra rỗng.
           Đúng ca "khối công nợ cuối phiếu: xem phiếu thì có, in ra không có" (phiếu PX26093): trang 1
           gần đầy nên bảng công nợ 2 dòng bị bỏ trắng, trong khi phiếu khác còn chỗ nên vẫn in đủ.
           Nay: hết chỗ thì SANG TRANG MỚI rồi rót dòng vào đó. Chỉ khi đang ở TRANG MỚI CÒN TRỐNG mà
           một dòng vẫn tràn (dòng cao hơn cả trang in) thì mới để nó tràn — vẫn KHÔNG bỏ dòng nào.
           ================================================================================================ */
        const trangDangTrong = !than2.rows.length && trang.children.length <= 1;
        if (trangDangTrong) { them(); return; }    // dòng cao hơn cả trang: để tràn, KHÔNG bỏ

        trang = trangMoi();
        phan = tb.cloneNode(true);
        than2 = thanMoi();
        dsPhan.push(phan);
        trang.appendChild(phan);
        them();
      });
      /* Phần bảng nào không nhận được dòng nào (trang trước hết chỗ ngay từ đầu) thì gỡ đi, kẻo in ra
         một bảng chỉ có tiêu đề cột trống. */
      dsPhan.forEach(ph => {
        const t = ph.tBodies[0];
        if ((!t || !t.rows.length) && ph.parentNode) ph.parentNode.removeChild(ph);
      });
    }

    khoi.forEach(el => {
      trang.appendChild(el);
      if (trang.scrollHeight <= dung) return;      // vừa khít, giữ nguyên
      trang.removeChild(el);
      if (el.tagName === 'TABLE') {
        /* KHÔNG sang trang mới trước khi cắt bảng: rotBang() tự rót dòng vào CHỖ CÒN TRỐNG của trang
           hiện tại rồi mới sang trang. Sang trang trước là bỏ phí nửa trang, phiếu dài ra vô cớ —
           đã đo bằng mô phỏng: bảng 40 dòng ra 3 trang thay vì 2. */
        rotBang(el);
      } else {
        if (trang.children.length) trang = trangMoi();
        trang.appendChild(el);                     // khối đơn cao hơn trang: để tràn còn hơn cắt mất
      }
    });

    // Trang cuối rỗng (khối cuối vừa khít trang trước) thì bỏ đi, kẻo in ra một trang trắng.
    if (dsTrang.length > 1 && !dsTrang[dsTrang.length - 1].children.length) {
      b2.removeChild(dsTrang.pop());
    }
    dsTrang.forEach((t, i) => {
      const o = d2.createElement('div');
      o.className = 'p-sotrang';
      o.textContent = `Trang ${i + 1} / ${dsTrang.length}`;
      t.appendChild(o);                            // nằm TRONG dải trống cuối trang -> không đè dữ liệu
    });
  }

  /* ================================================================================================
     v7.67 — CHỜ ẢNH TẢI XONG RỒI MỚI ĐO TRANG VÀ IN.
     Trước đây in NGAY tại `iframe.onload`. Nhưng ảnh lấy từ /uploads/... có thể chưa tải xong ở thời
     điểm đó, gây HAI hậu quả cùng lúc:
       · bản in ra Ô ẢNH TRẮNG — đúng triệu chứng "phiếu có ảnh trên màn hình mà in ra không có";
       · chenSoTrang() đo chiều cao lúc ảnh còn cao 0 ⇒ số trang và chỗ ngắt trang sai.
     Chờ tối đa 5 giây rồi in bằng mọi giá: một ảnh hỏng / đường dẫn sai KHÔNG được phép treo lệnh in
     của cả phiếu. Ảnh lỗi cũng gọi tiếp (bắt cả 'error'), không đợi hết 5 giây vô ích.
     Áp ở ĐÂY nên mọi phiếu in của hệ thống đều được, không phiếu nào phải tự lo.
     ================================================================================================ */
  function choAnhTai(win, xong) {
    let d;
    try { d = win.document; } catch (e) { xong(); return; }
    const imgs = Array.prototype.slice.call(d.images || []);
    const chuaXong = imgs.filter(im => !im.complete);
    if (!chuaXong.length) { xong(); return; }
    let conLai = chuaXong.length, daGoi = false;
    const goi = () => { if (daGoi) return; daGoi = true; xong(); };
    const mot = () => { if (--conLai <= 0) goi(); };
    chuaXong.forEach(im => {
      im.addEventListener('load', mot, { once: true });
      im.addEventListener('error', mot, { once: true });
    });
    setTimeout(goi, 5000);
  }

  iframe.onload = () => {
    choAnhTai(iframe.contentWindow, () => {
      try {
        try { chenSoTrang(); } catch (e) { console.warn('[printHtml] khong danh so trang duoc:', e.message); }
        iframe.contentWindow.onafterprint = cleanup;
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (e) {
        toast('Không mở được hộp thoại in. Có thể thử Ctrl+P nếu cửa sổ in đã hiện nội dung.', 'error');
        cleanup();
      }
    });
  };
  // An toan: phong truong hop onload/afterprint khong bao gio fire (hiem) - khong de iframe rac vinh vien.
  setTimeout(cleanup, 120000);
}

/* ================= QUET QR BANG CAMERA (thu vien html5-qrcode qua CDN) =================
   onDecode(text) duoc goi 1 lan khi quet thanh cong, sau do (MAC DINH) tu dong dung camera va dong modal.
   v5.12: them tham so opts.continuous (mac dinh false - KHONG truyen = giu nguyen het hanh vi cu). Khi
   continuous=true, camera KHONG tu dung/dong sau moi lan quet duoc - cho phep quet lien tiep NHIEU ma QR
   (vd nhieu cay vai lien tuc) chi voi 1 lan mo camera, nguoi dung tu bam "Dong"/Esc khi quet xong (yeu
   cau v5.12: "công đoạn giao vải... Phiếu xuất kho vải: khi quét QR liên tục tự thêm cây tìm thấy"). Ben
   goi (caller) van chi nhan onDecode() cho MOI ma MOI phat hien - tu dong bo qua neu giai ma ra CUNG 1
   chuoi lien tiep nhu lan truoc (camera quet ~10 lan/giay, ma QR con nam trong khung hinh se bi doc lai
   nhieu lan/giay chu khong phai nguoi dung chu dinh "quet lai"), tranh caller tu them trung 1 cay nhieu
   lan chi vi camera chua kip roi khoi vi tri.
   v5.6: dung OVERLAY RIENG (id "__qrScanner"), KHONG di qua openModal()/closeModal() dung chung nua.
   Ly do (bug v5.6 "quét bằng QR để xuất kho không ra, bị out phiếu xuất"): openModal() luon closeModal()
   modal DANG MO truoc do (chi cho 1 modal id "__modal" ton tai cung luc - xem ghi chu tren openModal()).
   Neu goi openQrScanner() TU BEN TRONG 1 modal dang mo (form Xuat kho, Giao vai...), no se am tham GO
   BO modal cha ngay khi mo camera - bien "modal" cha (van con tro toi node vua bi go) khong con gan vao
   trang nua, khien field vua quet duoc ghi vao 1 ban sao vo hinh, ngoai man hinh chinh la "vi sao bi out
   phieu xuat". Overlay rieng nay khong dung/khong dung toi #__modal nen mo/dong khong dung cham gi den
   modal dang mo phia sau - cac diem goi (.x-qr, .xe-qr, .gva-qr trong module.khovai.js/qlsx.js va nut
   "Quét QR" o tab Tồn theo cây) deu khong can sua gi them, tu dong het loi vi dung chung ham nay. */
/* ================================================================================================
   v9.50 — MỞ RỘNG CHO QUÉT MÃ VẠCH ĐẾM RI Ở PHIẾU BÁN HÀNG (Nguyen 13/11/2026). Các tùy chọn MỚI, mọi
   chỗ gọi cũ (chỉ truyền onDecode + {continuous}) chạy y hệt như trước:
     opts.quetLai   : (chỉ khi continuous) cho phép ĐẾM LẠI CÙNG MỘT MÃ sau khi khung hình TRỐNG LIÊN TỤC
                      ≥ opts.nghiMs (mặc định 800 ms, chế độ mã vạch 1 200 ms). Cần cho việc đếm N ri cùng
                      mã hàng: tem nào cũng cùng một mã vạch, chế độ cũ chỉ nhận lần đầu rồi im. Vẫn chặn
                      được "camera đọc lại 10 lần/giây cùng một tem" vì tem còn trong khung thì chưa bao
                      giờ có chuỗi khung trống dài như vậy.
     opts.maVach    : chế độ mã vạch 1D — khung quét NGANG (rộng, thấp) thay cho khung vuông, và chỉ giải
                      các loại mã in trên tem (QR + Code128/39, EAN/UPC, ITF, Codabar) cho nhanh.
     opts.amThanh   : bíp (WebAudio) + rung khi gọi ctx.keu(ok) — người quét không phải nhìn màn hình.
     opts.tieuDe / opts.huongDan : tiêu đề và câu hướng dẫn (HTML nội bộ) thay cho chữ "Quét mã QR".
     opts.truocKhiDong() : gọi trước khi đóng (nút Đóng / Esc / ctx.dong); trả false = giữ camera mở.
   onDecode(text, ctx) nhận thêm `ctx` (tham số thứ hai, chỗ gọi cũ không dùng tới):
     ctx.baoCao(html, 'ok'|'loi'|'info')  : dòng trạng thái NGAY DƯỚI khung camera (kết quả lần quét)
     ctx.datKhuChon(html) -> phần tử      : khu nút bấm của bên gọi (nút chọn màu…) giữa trạng thái và tóm tắt
     ctx.datTomTat(html)                  : khối tóm tắt dưới cùng (đang có gì trên phiếu)
     ctx.keu(ok)                          : bíp/rung (chỉ khi opts.amThanh)
     ctx.dong()                           : đóng camera
   ================================================================================================ */
function openQrScanner(onDecode, opts) {
  opts = opts || {};
  const continuous = !!opts.continuous;
  const quetLai = continuous && !!opts.quetLai;
  const maVach = !!opts.maVach;
  /* Khoảng trống LIÊN TỤC tối thiểu trước khi cùng một mã được đếm lại. Mã vạch 1D qua ZXing hay hỏng
     vài khung liên tiếp (lấy nét, lóa, rung tay) dù tem chưa rời khung — để 1,2 s cho mã vạch, 0,8 s
     cho QR. Chỉnh bằng opts.nghiMs nếu đo thực tế thấy đếm trùng / đếm chậm. */
  const nghiMs = Number(opts.nghiMs) > 0 ? Number(opts.nghiMs) : (maVach ? 1200 : 800);
  const tieuDe = opts.tieuDe ? String(opts.tieuDe) : 'Quét mã QR';
  const coDongTrangThai = !!(opts.maVach || opts.tieuDe || opts.huongDan);   // chỗ gọi cũ: không thêm khoảng trắng
  if (typeof Html5Qrcode === 'undefined') {
    toast('Không tải được thư viện quét QR (kiểm tra kết nối internet).', 'error');
    return;
  }
  // Truy cap camera (getUserMedia) chi duoc trinh duyet cho phep tren "secure context": HTTPS, hoac
  // localhost/127.0.0.1. Neu may khac trong mang LAN mo bang dia chi IP qua HTTP thuan (vd
  // http://192.168.1.20:3000), trinh duyet se TU CHAN truy cap camera truoc ca khi hien hop thoai xin
  // quyen - loi nay KHONG phai do nguoi dung tu choi quyen, ma do thieu HTTPS. Kiem tra truoc va bao
  // dung nguyen nhan thay vi de Html5Qrcode nem loi chung chung roi doan sai la "chua cap quyen".
  if (!window.isSecureContext) {
    // v5.71: nói rõ 2 đường ra thay vì chỉ báo "cần HTTPS".
    toast('Trình duyệt CHẶN camera vì trang đang mở bằng http (không phải https).\n' +
      '• Cách nhanh: dùng MÁY QUÉT CẦM TAY (USB) — bấm vào ô mã rồi quét, không cần https.\n' +
      '• Cách gốc: mở phần mềm bằng địa chỉ https nội bộ (xem HUONG_DAN — bật HTTPS cho máy chủ).', 'error');
    return;
  }
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.id = '__qrScanner';
  backdrop.innerHTML = `<div class="modal">
      <div class="modal-dragbar" title="${escapeHtml(tieuDe)}">
        <span class="modal-dragbar-spacer"></span>
        <button type="button" class="modal-btn-close" title="Đóng (Esc)">✕</button>
      </div>
      <div class="modal-body">
        <h3>${escapeHtml(tieuDe)}</h3>
        ${/* v10.21: khung BỌC NGOÀI — chỗ để thu nhỏ khung xem trước cho vừa màn hình. Xem vuaKhungCam(). */''}
        <div id="qrKhungCam" style="width:100%;display:flex;justify-content:center;align-items:flex-start;overflow:hidden;background:#000;">
          <div id="qrReaderBox" style="width:100%;min-height:280px;"></div>
        </div>
        ${/* v10.15: thanh điều khiển camera — phóng to, đèn, nhập tay. Ẩn sẵn, chỉ
             hiện phần nào thiết bị THẬT SỰ hỗ trợ (đọc được từ track đang chạy). */''}
        <div id="qrDieuKhien" style="display:none;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0 2px;font-size:13px;"></div>
        ${coDongTrangThai ? `<div id="qrTrangThai" style="min-height:22px;font-size:14px;font-weight:600;margin:6px 0 2px;line-height:1.35;"></div>
        <div id="qrKhuChon"></div>
        <div id="qrTomTat" style="font-size:12px;color:#3c4043;line-height:1.4;"></div>` : ''}
        <p style="font-size:12px;color:#5f6368;">${opts.huongDan ? opts.huongDan : (continuous
          ? 'Chế độ quét liên tục: lần lượt đưa từng mã QR vào camera — mỗi cây tìm thấy sẽ tự thêm vào danh sách. Camera vẫn mở để quét cây tiếp theo, bấm "Đóng" khi quét xong.'
          : 'Đưa camera vào mã QR trên cây vải. Cần cấp quyền truy cập camera cho trình duyệt.')}</p>
        <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancelQr">Đóng</button></div>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  /* v9.50: bíp + rung. AudioContext phải được TẠO TRONG cú bấm của người dùng (iOS/Chrome chặn âm
     thanh tự phát) — openQrScanner luôn được gọi từ một nút bấm nên tạo ngay ở đây, KHÔNG đợi tới lúc
     giải mã (callback của camera không còn là cử chỉ người dùng). Thiếu WebAudio/bị chặn thì im lặng. */
  let amThanh = null;
  if (opts.amThanh) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { amThanh = new AC(); if (amThanh.state === 'suspended') amThanh.resume().catch(() => {}); }
    } catch (e) { amThanh = null; }
  }
  function keu(ok) {
    if (amThanh) {
      try {
        const o = amThanh.createOscillator(), g = amThanh.createGain();
        o.type = 'square'; o.frequency.value = ok ? 1300 : 300;
        g.gain.value = 0.08;
        o.connect(g); g.connect(amThanh.destination);
        const t = amThanh.currentTime;
        o.start(t); o.stop(t + (ok ? 0.09 : 0.32));
      } catch (e) { /* không có âm thanh thì thôi */ }
    }
    try { if (navigator.vibrate) navigator.vibrate(ok ? 60 : [120, 60, 120]); } catch (e) { /* bỏ qua */ }
  }
  const ctx = {
    baoCao(html, loai) {
      const o = backdrop.querySelector('#qrTrangThai');
      if (!o) return;
      o.style.color = loai === 'loi' ? '#c0392b' : (loai === 'ok' ? '#137333' : '#3c4043');
      o.innerHTML = html || '';
    },
    datTomTat(html) { const o = backdrop.querySelector('#qrTomTat'); if (o) o.innerHTML = html || ''; },
    /* Khu nút bấm của bên gọi (vd nút chọn MÀU cho tem vừa quét) — trả về phần tử để bên gọi tự nối sự
       kiện; null khi chỗ gọi cũ (không có khu này). */
    datKhuChon(html) { const o = backdrop.querySelector('#qrKhuChon'); if (o) o.innerHTML = html || ''; return o; },
    keu,
    dong() { stopAndClose(); }
  };

  // Bat capture-phase + stopPropagation de Esc chi dong overlay QR nay, khong lam kich hoat luon
  // __modalEscHandler cua modal cha (dang lang nghe bubble-phase tren cung document).
  const escHandler = (e) => { if (e.key === 'Escape') { e.stopPropagation(); stopAndClose(); } };
  document.addEventListener('keydown', escHandler, true);
  function removeOverlay() {
    document.removeEventListener('keydown', escHandler, true);
    backdrop.remove();
    if (amThanh) { try { amThanh.close().catch(() => {}); } catch (e) { /* bỏ qua */ } amThanh = null; }
  }

  /* v9.50: chế độ mã vạch chỉ giải các loại mã in trên tem (bớt việc cho bộ giải mã ZXing trên máy tính
     bảng). Thư viện cũ không có Html5QrcodeSupportedFormats thì dùng mặc định (mọi loại) như trước. */
  /* ================================================================================================
     🔴 v10.15 (Nguyen 26/11: *"Phần quét mã vạch tôi đưa camera máy tính bảng nhưng không quét được,
     ở điện thoại thì cái quét được cái không"*).

     Bốn nguyên nhân THẬT của kiểu lỗi "camera mở mà không đọc ra mã", xếp theo mức ảnh hưởng:
       1. Bộ giải mã. Thư viện mặc định dùng ZXing viết bằng JS — chậm và kén ảnh với mã vạch 1D.
          Chrome/Android (và Edge) có sẵn **BarcodeDetector** chạy bằng mã máy, nhanh và chịu được
          ảnh mờ/nghiêng hơn hẳn. Bật bằng `experimentalFeatures.useBarCodeDetectorIfSupported` —
          đây là thay đổi ăn tiền nhất, nhất là trên máy tính bảng yếu.
       2. Độ phân giải. Không xin gì thì trình duyệt hay trả 640×480; mã vạch nhỏ trên tem ở độ phân
          giải đó không đủ điểm ảnh cho một vạch ⇒ đọc mãi không ra. Xin `ideal 1920×1080`.
       3. Lấy nét. Nhiều camera máy tính bảng lấy nét cố định hoặc mặc định nét xa — xin
          `focusMode: continuous` (thiết bị nào không có thì bỏ qua, `ideal`/`advanced` không ném lỗi).
       4. Chọn nhầm ống kính. Máy tính bảng hay có 2–3 camera, `facingMode: 'environment'` có thể rơi
          vào ống góc rộng (nét kém ở gần) hoặc camera trước.
          ⚠️ v10.15 chữa mục 4 bằng Ô CHỌN ỐNG KÍNH, v10.19 thêm nút đổi + tự đổi — **cả hai đều đã
          bị gỡ ở v10.20** theo yêu cầu của Nguyen. Xem khối v10.20 bên dưới: nay ÉP camera sau, và
          máy không có camera sau thì lùi bậc, không hỏi người dùng nữa.
     ================================================================================================ */
  const cauHinhBo = { verbose: false, experimentalFeatures: { useBarCodeDetectorIfSupported: true } };
  if (maVach && typeof Html5QrcodeSupportedFormats !== 'undefined') {
    const F = Html5QrcodeSupportedFormats;
    cauHinhBo.formatsToSupport = [F.QR_CODE, F.CODE_128, F.CODE_39, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.ITF, F.CODABAR].filter(x => x != null);
  }
  const qr = new Html5Qrcode('qrReaderBox', cauHinhBo);
  let stopped = false;
  let lastCode = null; // v5.12: chi dung khi continuous=true - xem giai thich trong callback qr.start() ben duoi
  /* v9.50 (quetLai): mốc KHUNG TRỐNG ĐẦU TIÊN kể từ lần cuối thấy mã. Đo khoảng trống LIÊN TỤC giữa
     các khung trống, KHÔNG đo "kể từ lần thấy cuối": onDecode có thể chặn luồng vài giây (hộp confirm
     của phiếu bán hàng) — đo kiểu kia thì khung trống đầu tiên sau hộp thoại đã đủ "lâu" và tem vẫn
     trong tay bị đếm thêm một lần ma. */
  let trongTu = null;
  function stopAndClose() {
    if (stopped) return;
    /* v9.50: opts.truocKhiDong() trả false = chưa đóng (vd phiếu bán hàng còn tem đã quét nhưng chưa bấm
       màu — đóng là mất). Áp cho nút Đóng, phím Esc và ctx.dong(); lỗi mở camera thì gỡ thẳng, không hỏi. */
    if (typeof opts.truocKhiDong === 'function') {
      let choPhep = true;
      try { choPhep = opts.truocKhiDong() !== false; } catch (e) { choPhep = true; }
      if (!choPhep) return;
    }
    stopped = true;
    qr.stop().catch(() => {}).finally(removeOverlay);
  }
  /* ================================================================================================
     🔴 v10.17 — SỬA LỖI DO CHÍNH v10.15 GÂY RA: *"Không mở được camera (không rõ loại lỗi)"*.

     v10.15 nhét độ phân giải + lấy nét vào THAM SỐ THỨ NHẤT của `qr.start()`:
         { facingMode: { ideal: 'environment' }, width: {...}, height: {...}, advanced: [...] }
     Tham số đó của html5-qrcode KHÔNG phải MediaTrackConstraints tự do — thư viện tự kiểm và chỉ
     nhận: một chuỗi deviceId, `{ deviceId: { exact } }`, hoặc `{ facingMode: 'user'|'environment' }`
     (hoặc `{ facingMode: { exact } }`). Gặp `{ ideal: ... }` hay khóa lạ (width/height/advanced) là
     nó **`throw` một CHUỖI** chứ không phải `Error`.
     ⇒ Hệ quả kép: (a) camera không mở; (b) `err.name` và `err.message` đều `undefined` nên phần mềm
     in ra "không rõ loại lỗi" — **nuốt mất manh mối**, đúng ảnh Nguyen gửi 26/11.

     Cách đúng: tham số 1 giữ nguyên dạng ĐƠN GIẢN như bản v5.x đang chạy tốt; mọi ràng buộc nâng cao
     (1920×1080, focusMode) chuyển vào **`videoConstraints`** trong CONFIG THỨ HAI — đó mới là chỗ
     html5-qrcode truyền thẳng xuống `getUserMedia`.
     🔴 Và quan trọng không kém: nếu cấu hình nâng cao vì lý do gì đó vẫn hỏng, phải **tự lùi về cấu
     hình TỐI THIỂU** rồi mới báo lỗi. Tính năng mới không được phép làm chết cái đang chạy được.
     ================================================================================================ */
  /* ================================================================================================
     🔴 v10.20 (Nguyen 26/11: *"Vẫn lỗi như cũ. Trắng tinh. BỎ HẾT lựa chọn nhiều camera đi, CHỈ DÙNG
     CAMERA SAU thôi."*).

     Tôi đã làm chuyện này phức tạp quá: v10.15 thêm ô chọn ống kính + nhớ lựa chọn, v10.19 thêm tự
     đổi + nút đổi. Mỗi tầng là thêm một chỗ hỏng, và cuối cùng người dùng vẫn nhìn vào khung trắng.
     Nay CẮT HẾT: không ô chọn, không nút đổi, không nhớ `localStorage`, không tự đổi. Một đường duy
     nhất — **camera sau**.

     BA BẬC, thử lần lượt, bậc sau đơn giản hơn bậc trước. Bậc cuối giống HỆT bản v5.x đã chạy tốt
     nhiều tháng, nên dù hai bậc trên có hỏng vì máy lạ thì vẫn còn đường mở được camera:
       1. ÉP camera sau (`facingMode: { exact }`) + xin ảnh 1920×1080.
       2. ƯU TIÊN camera sau (`facingMode: 'environment'`), không ràng buộc thêm gì.
       3. Camera nào cũng được (`{ facingMode: 'user' }`) — máy bàn/laptop chỉ có webcam trước.
     ⛔ BỎ `advanced: [{ focusMode: 'continuous' }]`: iOS/Safari không nhận, và đó là nghi phạm số một
     của màn hình "trắng tinh" (track mở được nhưng không ra khung hình).
     ================================================================================================ */
  /* 🔴 v10.23 (Nguyen 26/11): *"Điều chỉnh lại độ phân giải camera lên 1920×1080."* ⇒ XIN LẠI
     1920×1080 (v10.22 đã bỏ theo yêu cầu trước đó, nay quay lại).
     ⚠️ Xin bằng `{ ideal: ... }` chứ KHÔNG `exact`: máy nào không có đúng cỡ đó thì trình duyệt tự
     chọn cỡ gần nhất, vẫn mở được camera. `exact` là mở không ra ở máy lạ.
     ⚠️ Và phải nằm trong `videoConstraints` (config thứ HAI), KHÔNG phải tham số 1 — nhét vào tham
     số 1 là html5-qrcode `throw` một chuỗi, camera chết (đúng lỗi v10.15).
     Dòng trạng thái dưới khung in cỡ THẬT đang chạy, nên xin xong có được hay không nhìn là biết. */
  const BAC_CAMERA = [
    { ten: 'camera sau', nguon: { facingMode: { exact: 'environment' } },
      them: { videoConstraints: { facingMode: { exact: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } } },
    { ten: 'camera sau (ưu tiên)', nguon: { facingMode: 'environment' }, them: null },
    { ten: 'camera của máy', nguon: { facingMode: 'user' }, them: null }
  ];
  /* Ô quét THẬT SỰ của lần chạy này (thư viện gọi hàm qrbox bên dưới và truyền vào kích thước khung
     video thật). Giữ lại để in lên dòng trạng thái — Nguyen hỏi "ô quét bao nhiêu" thì nhìn là biết,
     khỏi phải suy ra từ công thức. */
  let oQuet = null;
  const cauHinhQuet = {
      fps: 10,
      // v5.7: qrbox truoc day la SO PIXEL CO DINH (220) - tren dien thoai, khung video quet THUC TE co
      // the nho hon 220px (modal gioi han max-width:96vw o man hinh <=900px, xem style.css) khien vung
      // quet (crop box) roi RA NGOAI khung hinh that (camera van hien binh thuong vi phan xem-truoc
      // khong phu thuoc vao qrbox, chi vung DUOC QUET moi bi anh huong) - day la nguyen nhan gay loi
      // thuc te "camera mở nhưng không quét được" tren mobile. Doi sang HAM callback (viewfinderWidth/
      // Height la kich thuoc THAT SU cua khung video luc do, do thu vien tu truyen vao).
      /* ================================================================================================
         🔴 v10.24 (Nguyen 26/11): *"Làm ô vuông vì còn quét QR nữa."* ⇒ MỘT công thức cho cả hai loại
         mã: ô quét **VUÔNG**, cạnh = **86% bề ngang** khung video.

         Lịch sử để không quay vòng:
           · v5.7  ô vuông 70% cạnh NGẮN — với khung dọc thì 70% bề ngang, **hẹp hơn mã vạch** ⇒ cụt
                   hai đầu vạch, đọc mãi không ra.
           · v9.50 đổi sang khung NGANG 86%×32% — đọc được mã vạch, nhưng **thấp quá cho mã QR**.
           · v10.24 vuông 86% — giữ nguyên bề ngang của v9.50 (nên mã vạch vẫn đủ chỗ, KHÔNG lặp lại
                   lỗi v5.7) mà cao hơn hẳn, nên **quét được cả QR**.
         Kẹp thêm bằng cả hai cạnh khung video để ô quét không bao giờ lòi ra ngoài khung nhìn.
         ================================================================================================ */
      qrbox: (viewfinderWidth, viewfinderHeight) => {
        /* Kẹp thêm bằng TRẦN CHIỀU CAO: khung hiển thị bị cắt còn ngần ấy, ô quét cao hơn là lòi ra
           ngoài vùng nhìn thấy — người dùng canh tem vào chỗ không được giải mã (bẫy v5.7). */
        const tranHien = Math.max(260, Math.round(window.innerHeight * TRAN_CAO_KHUNG));
        const canh = Math.max(150, Math.min(
          viewfinderWidth, viewfinderHeight, tranHien, Math.floor(viewfinderWidth * 0.86)));
        oQuet = { w: canh, h: canh, khungW: viewfinderWidth, khungH: viewfinderHeight };
        return { width: canh, height: canh };
      }
  };
  const khiQuet = (decodedText) => {
      if (!continuous) { stopAndClose(); onDecode(decodedText, ctx); return; }
      // v5.12: che do quet lien tuc - KHONG dung/dong camera o day (khac nhanh mac dinh o tren). Bo qua
      // neu giai ma ra CUNG 1 chuoi nhu lan quet lien truoc do (xem giai thich o dau file).
      trongTu = null;   // v9.50: còn thấy mã (kể cả lần bị bỏ qua vì trùng) -> chuỗi khung trống bị cắt
      if (decodedText === lastCode) return;
      lastCode = decodedText;
      onDecode(decodedText, ctx);
  };
  const khiTrong = () => {
      /* v9.50 (quetLai): thư viện gọi hàm này cho MỖI khung hình KHÔNG có mã (~10 lần/giây). Khung
         trống LIÊN TỤC ≥ nghiMs thì quên "mã vừa thấy" — đưa tem kế tiếp CÙNG mã vào là tính thêm một
         lần. Tem còn nằm trong khung thì không bao giờ có chuỗi khung trống dài như vậy ⇒ không đếm
         trùng. Khung trống đầu tiên chỉ đặt mốc, chưa reset (xem ghi chú ở biến trongTu). */
      if (!quetLai || lastCode === null) return;
      const bayGio = Date.now();
      if (trongTu === null) { trongTu = bayGio; return; }
      if (bayGio - trongTu >= nghiMs) { lastCode = null; trongTu = null; }
  };
  /* 🔴 v10.17 — `err` CÓ THỂ LÀ MỘT CHUỖI. html5-qrcode `throw "..."` khi tham số không hợp lệ, nên
     `err.name` và `err.message` đều undefined và bản cũ in ra "không rõ loại lỗi" + KHÔNG in gì
     thêm — mất sạch manh mối, đúng cái bẫy đã làm mất một vòng chẩn đoán ngày 26/11. */
  const moTaLoi = (e) => {
    if (!e) return '';
    if (typeof e === 'string') return e;
    if (e.message) return (e.name ? e.name + ': ' : '') + e.message;
    try { return JSON.stringify(e); } catch (x) { return String(e); }
  };
  /* Nhật ký từng bậc đã thử — chỉ in ra khi CẢ BA bậc cùng hỏng, để biết hỏng ở đâu. */
  const loiBac = [];
  /* v10.20 — mở camera theo BẬC (xem bảng BAC_CAMERA ở trên). Bậc nào hỏng thì tự lùi xuống bậc sau;
     hết bậc mới báo lỗi. Không còn tham số ống kính — chỉ còn số thứ tự của bậc. */
  function batDau(i) {
    const bac = BAC_CAMERA[i] || BAC_CAMERA[0];
    /* ⚠️ Bọc riêng sauKhiChay(): nếu nó ném lỗi mà để rơi vào .catch chung thì phần mềm tưởng camera
       hỏng, lùi bậc rồi GỠ cửa sổ — trong khi camera đang chạy ngon lành, chỉ thanh điều khiển hỏng. */
    const xong = () => { try { sauKhiChay(bac); } catch (e) { console.error('[QR Scanner] dieu khien:', e); } };
    const cauHinh = bac.them ? Object.assign({}, cauHinhQuet, bac.them) : cauHinhQuet;
    const lui = (e) => {
      loiBac.push(bac.ten + ' → ' + (moTaLoi(e) || '(không rõ)'));
      if (BAC_CAMERA[i + 1]) {
        console.warn('[QR Scanner] bac "' + bac.ten + '" khong chay duoc, lui xuong "' + BAC_CAMERA[i + 1].ten + '":', e);
        return batDau(i + 1);
      }
      baoLoiCamera(e);
    };
    /* 🔴 try/catch BỌC NGOÀI: html5-qrcode có thể `throw` NGAY (đồng bộ, và ném CHUỖI) khi tham số
       không vừa ý nó — lúc đó không có Promise nào để `.catch`, lỗi bay thẳng ra khỏi openQrScanner
       và cửa sổ quét đứng im không báo gì. Bọc lại thì bậc sau vẫn được thử. */
    try {
      return qr.start(bac.nguon, cauHinh, khiQuet, khiTrong).then(xong).catch(lui);
    } catch (e) {
      return lui(e);
    }
  }
  function baoLoiCamera(err) {
    const chiTiet = loiBac.length ? loiBac.join(' | ') : moTaLoi(err);
    if (!(err && err.name)) {
      console.error('[QR Scanner] loi khong phai Error:', err, '| cac bac da thu:', loiBac);
      toast('Không mở được camera. Trình duyệt/thư viện báo: ' + (chiTiet || '(không có mô tả)')
        + '\nNếu máy này không có camera thì dùng máy quét cầm tay (USB): bấm vào ô mã rồi quét.', 'error', 12000);
      stopped = true;
      removeOverlay();
      return;
    }
    // Phan biet ro nguyen nhan thay vi 1 thong bao chung chung, de nguoi dung tu xu ly dung huong:
    // NotAllowedError = da tu choi quyen (hoac trinh duyet/OS chan quyen camera cho site nay) ->
    // vao cai dat trinh duyet cap lai quyen; NotFoundError = may khong co camera hoac camera dang
    // duoc app khac dung (NotReadableError) -> kiem tra thiet bi. SecurityError (phat hien qua thuc te
    // trien khai v5.3) = trinh duyet coi TRANG la secure context (isSecureContext=true, nen KHONG bi
    // chan o buoc kiem tra phia tren) nhung van TU CHOI cap quyen camera vi chuoi chung thuc HTTPS chua
    // duoc tin cay THAT SU - thuong gap khi thiet bi moi "bam qua canh bao do" chu CHUA cai rootCA.pem
    // (xem Buoc 2.7 phan (b) trong HUONG_DAN_CAI_DAT.md), hoac tren iOS thieu buoc bat "Tin cay hoan
    // toan" cho chung chi. Truong hop khong roi vao 4 loai tren, hien luon ten loi that (err.name) thay
    // vi chi 1 cau chung chung, de biet chinh xac trinh duyet dang bao gi ma khong can mo console.
    const name = err && err.name;
    let msg = 'Không mở được camera (' + (name || 'không rõ loại lỗi') + (err && err.message ? ': ' + err.message : '') + '). Kiểm tra quyền truy cập camera của trình duyệt.';
    if (name === 'NotAllowedError') msg = 'Trình duyệt đã CHẶN quyền camera cho trang này. Vào biểu tượng 🔒/ⓘ cạnh địa chỉ trang → Quyền của trang → Camera → Cho phép, rồi thử lại.';
    else if (name === 'NotFoundError' || name === 'OverconstrainedError') msg = 'Không tìm thấy camera dùng được trên thiết bị này. Đã thử lần lượt: ' + chiTiet;
    else if (name === 'NotReadableError') msg = 'Camera đang được ứng dụng khác sử dụng — đóng ứng dụng đó rồi thử lại.';
    else if (name === 'SecurityError') msg = 'Trình duyệt coi chứng chỉ HTTPS của trang này là CHƯA ĐỦ TIN CẬY để cấp quyền camera (dù trang vẫn mở xem được bình thường). Rất có thể thiết bị này mới "bấm qua cảnh báo đỏ" chứ CHƯA cài rootCA.pem — xem lại Bước 2.7 phần (b) trong HUONG_DAN_CAI_DAT.md; trên iPhone/iPad nhớ bật thêm "Tin cậy hoàn toàn" ở Cài đặt chung → Giới thiệu → Cài đặt về Chứng chỉ.';
    console.error('[QR Scanner] getUserMedia error:', err);
    toast(msg, 'error');
    stopped = true;
    removeOverlay();
  }

  /* ================================================================================================
     🔴 v10.21 (Nguyen 26/11, sau khi v10.20 quét được): *"điều chỉnh độ phân giải màn hình quét cho
     vừa màn hình iPad đang to quá."*

     Khung xem trước trên iPad cao gần hết màn, đẩy hàng nút chọn màu và phần tóm tắt xuống dưới —
     phải cuộn mới bấm được màu, trong khi đang cầm tem một tay.

     ⚠️ Việc thu này chỉ đụng tới **cỡ hiển thị**, không đụng tới cỡ ảnh camera cấp.

     🔴 TRẦN đã đổi ba lần: 40% (v10.21, Nguyen bảo nhỏ quá — **không quét được**) → 80% (v10.22) →
     **60% (v10.23, Nguyen chốt)**. Lý do bản 40% hỏng: trên iPad cầm DỌC, camera trả ảnh DỌC (tỉ lệ
     ~9:16), nên ép theo chiều cao kéo luôn bề ngang xuống còn ~1/4 — khung ngang để canh mã vạch bé
     tí, không ngắm nổi. Trần theo chiều cao chỉ an toàn với ảnh NGANG.
     💡 Mẹo thật sự hiệu quả, không tốn gì: **xoay iPad nằm ngang** — ảnh thành ngang, khung quét rộng
     mà vẫn thấp, không phải cuộn xuống bấm màu.

     🔴 v10.24 (Nguyen 26/11): *"Để phần hiển thị lên giữa màn hoặc làm ô vuông."* ⇒ Nay **CẮT** chứ
     không **THU**: khung bọc `#qrKhungCam` thành một **Ô VUÔNG**, video giữ nguyên cỡ và được dịch
     lên sao cho phần **GIỮA** lọt vào ô — phần thừa trên/dưới bị `overflow:hidden` che đi.

     Hai điều bắt buộc, đừng đổi:
       1. **KHÔNG BAO GIỜ cắt bề ngang.** Mã vạch nằm ngang; cắt hai bên là mất hai đầu vạch (đúng
          bẫy v5.7). Nên cạnh ô vuông lấy theo **bề ngang** video, và chỉ cắt theo chiều cao.
       2. Cắt bằng `height` + `margin-top` âm — **KHÔNG** `max-height` trên <video>, **KHÔNG** `zoom`,
          **KHÔNG** `transform: scale()`. html5-qrcode cắt vùng giải mã bằng tỉ lệ
          `videoWidth / video.clientWidth` so với `qrRegion` tính LÚC BẮT ĐẦU; mấy cách kia đổi số đo
          hoặc tỉ lệ ⇒ lệch vùng cắt, khung viền một đằng chỗ giải mã một nẻo.
          (v10.21–10.23 dùng `transform: scale()` — đúng về toán nhưng làm ảnh bé đi; cắt thì ảnh
          giữ nguyên độ nét, chỉ bớt phần trên/dưới vốn chẳng dùng để quét.)
     Ô quét (`qrbox`) nằm GIỮA video và cạnh chỉ 86% bề ngang, nên luôn lọt trong ô vuông.
     ================================================================================================ */
  /* 🔧 TRẦN CHIỀU CAO — ô vuông không được cao quá phần này của màn hình. Sửa đúng một số này.
     Lịch sử để khỏi quay vòng: 0.4 (v10.21, Nguyen: nhỏ quá) → 0.8 (v10.22) → 0.6 (v10.23) → giữ. */
  const TRAN_CAO_KHUNG = 0.6;
  function vuaKhungCam() {
    if (!backdrop.isConnected) { window.removeEventListener('resize', vuaKhungCam); return; }
    const khung = backdrop.querySelector('#qrKhungCam');
    const hop = backdrop.querySelector('#qrReaderBox');
    if (!khung || !hop) return;
    /* Đo lại từ trạng thái GỐC — nếu không, lần gọi thứ hai sẽ đo cái đã cắt rồi cắt tiếp. */
    hop.style.marginTop = '';
    khung.style.height = '';
    const cao = hop.offsetHeight, rong = hop.offsetWidth;
    if (!cao || !rong) return;
    /* Cạnh ô vuông = bề ngang video, nhưng không vượt trần chiều cao màn hình. */
    const tranCao = Math.max(260, Math.round(window.innerHeight * TRAN_CAO_KHUNG));
    const canh = Math.min(rong, tranCao);
    if (cao <= canh) return;              // ảnh đã thấp hơn ô vuông — để nguyên, KHÔNG độn thêm
    khung.style.height = canh + 'px';
    hop.style.marginTop = Math.round((canh - cao) / 2) + 'px';   // âm: kéo lên lấy phần GIỮA
  }

  /* ================================================================================================
     🔴 v10.20 — "TRẮNG TINH": `qr.start()` thành công (không ném lỗi gì) nhưng khung xem trước vẫn
     trắng/xám. Lúc đó phần mềm im lặng, người dùng ngồi nhìn ô trắng và không biết nên làm gì — đúng
     cảnh Nguyen gặp trên iPad hai lần liền.
     Phân biệt được bằng `video.videoWidth`: trình duyệt chỉ đặt số này KHÁC 0 khi đã có khung hình
     thật từ camera. Còn 0 sau mấy giây ⇒ track mở nhưng không ra hình (camera bị app khác giữ, iOS
     treo khi trang chạy trong PWA/nền, hoặc máy chỉ có camera ảo). Nói thẳng ra màn hình kèm đường đi
     tiếp, thay vì để ô trắng câm.
     ================================================================================================ */
  function canhBaoKhungTrang() {
    setTimeout(() => {
      if (stopped || !backdrop.isConnected) return;
      const v = backdrop.querySelector('#qrReaderBox video');
      if (v && v.videoWidth > 0 && v.videoHeight > 0) return;     // có hình rồi, không nói gì
      console.warn('[QR Scanner] camera mo nhung video chua co khung hinh (videoWidth=0)');
      ctx.baoCao('⚠️ Camera đã mở nhưng CHƯA ra hình (khung trắng).<br>'
        + '1) Đóng ứng dụng khác đang dùng camera (Camera, FaceTime, Zoom, Teams) rồi tải lại trang.<br>'
        + '2) Nếu đang mở từ biểu tượng ngoài màn hình chính, thử mở lại bằng Safari/Chrome.<br>'
        + '3) Vẫn trắng thì máy này dùng <b>máy quét cầm tay USB/Bluetooth</b>: bấm vào ô mã rồi quét.', 'loi');
    }, 3500);
  }

  /* ================================================================================================
     THANH ĐIỀU KHIỂN sau khi camera đã chạy: phóng to · đèn · nhập tay (+ dòng trạng thái).
     🔴 v10.20 — ĐÃ GỠ ô chọn ống kính (v10.15) và nút 🔄 Đổi camera (v10.19). Chỉ còn những nút KHÔNG
     đụng tới việc chọn camera.
     Chỉ dựng phần nào thiết bị THẬT SỰ hỗ trợ (hỏi `getRunningTrackCapabilities`), thiết bị không có
     thì không hiện nút chết. Mọi thao tác đều bọc try/catch: hỏng cái điều khiển KHÔNG được làm chết
     cái camera đang quét.
     ================================================================================================ */
  function sauKhiChay(bac) {
    const khu = backdrop.querySelector('#qrDieuKhien');
    if (!khu) return;
    let kn = {};
    try { kn = qr.getRunningTrackCapabilities() || {}; } catch (e) { kn = {}; }
    const phan = [];
    /* Nói thẳng đang chạy ống kính nào và ảnh bao nhiêu chấm — khi "trắng tinh" thì đây là manh mối
       đầu tiên, khỏi phải mở console trên máy tính bảng (iPad không mở console được). */
    phan.push('<span id="qrDangDung" style="font-size:12px;color:#5f6368;"></span>');
    if (kn.zoom && kn.zoom.max > (kn.zoom.min || 1)) {
      const b = kn.zoom.min || 1, t = kn.zoom.max, buoc = kn.zoom.step || 0.1;
      phan.push(`<label style="display:flex;align-items:center;gap:6px;">🔍 <input type="range" id="qrZoom" min="${b}" max="${t}" step="${buoc}" value="${b}" style="width:120px;"></label>`);
    }
    if (kn.torch) phan.push('<button type="button" class="btn small secondary" id="qrDen">💡 Đèn</button>');
    /* Lối thoát cuối: máy không đọc nổi thì gõ tay con số dưới mã vạch. Chỉ mở cho chế độ mã vạch —
       mã QR của cây vải là chuỗi dài, gõ tay không thực tế. */
    if (maVach) phan.push('<button type="button" class="btn small secondary" id="qrGoTay">⌨️ Nhập tay</button>');
    khu.innerHTML = phan.join(' ');
    khu.style.display = 'flex';

    /* Dòng trạng thái: ống kính nào + độ phân giải THẬT mà trình duyệt cấp. */
    let st = {};
    try { st = (qr.getRunningTrackSettings && qr.getRunningTrackSettings()) || {}; } catch (e) { st = {}; }
    const oDangDung = khu.querySelector('#qrDangDung');
    if (oDangDung) {
      const coAnh = (st.width && st.height) ? ' · ảnh ' + st.width + '×' + st.height : '';
      /* v10.24: in luôn Ô QUÉT thật (Nguyen hỏi "ô quét bao nhiêu"). Đây là số thư viện ĐANG dùng,
         không phải suy ra từ công thức. */
      const coO = oQuet ? ' · ô quét ' + oQuet.w + '×' + oQuet.h : '';
      oDangDung.textContent = '📷 ' + ((bac && bac.ten) || 'camera') + coAnh + coO;
    }
    canhBaoKhungTrang();

    /* v10.21 — thu khung cho vừa màn hình. Gọi nhiều mốc vì <video> có kích thước thật trễ hơn lúc
       qr.start() trả về; `loadedmetadata`/`resize` của chính thẻ video là mốc chắc nhất, hai cái
       setTimeout chỉ là lưới đỡ cho máy không bắn sự kiện. Xoay ngang/dọc máy thì tính lại. */
    const vid = backdrop.querySelector('#qrReaderBox video');
    if (vid) {
      vid.addEventListener('loadedmetadata', vuaKhungCam);
      vid.addEventListener('resize', vuaKhungCam);
    }
    setTimeout(vuaKhungCam, 300);
    setTimeout(vuaKhungCam, 1200);
    window.addEventListener('resize', vuaKhungCam);   // tự gỡ khi cửa sổ đóng (xem đầu vuaKhungCam)

    const oZoom = khu.querySelector('#qrZoom');
    if (oZoom) oZoom.addEventListener('input', () => {
      try { qr.applyVideoConstraints({ advanced: [{ zoom: Number(oZoom.value) }] }); } catch (e) { /* bỏ qua */ }
    });
    const oDen = khu.querySelector('#qrDen');
    if (oDen) {
      let bat = false;
      oDen.addEventListener('click', () => {
        bat = !bat;
        try { qr.applyVideoConstraints({ advanced: [{ torch: bat }] }); } catch (e) { bat = !bat; }
        oDen.textContent = bat ? '💡 Tắt đèn' : '💡 Đèn';
      });
    }
    const oGoTay = khu.querySelector('#qrGoTay');
    if (oGoTay) oGoTay.addEventListener('click', () => {
      const s = prompt('Gõ dãy số in dưới mã vạch:');
      if (!s || !String(s).trim()) return;
      const ma = String(s).trim();
      if (!continuous) { stopAndClose(); onDecode(ma, ctx); return; }
      lastCode = null;        // gõ tay thì lần quét sau dù trùng mã vẫn được tính
      onDecode(ma, ctx);
    });
  }

  batDau(0);        // v10.20: luôn bắt đầu từ bậc 1 = ÉP camera sau
  backdrop.querySelector('#btnCancelQr').addEventListener('click', stopAndClose);
}

/* ==================================================================================================
   v11.32 — NHẬN ẢNH BẰNG BA CÁCH: kéo-thả vào vùng, dán (Ctrl+V) khi con trỏ đang ở trong `noiDan`, hoặc
   bấm vùng để chọn file. Viết MỘT lần ở đây (Danh mục mã rập dùng trước; các màn dán ảnh cũ — ảnh màu lệnh,
   tài liệu kỹ thuật — vẫn chạy mã riêng của chúng, chưa đụng tới).
   `xuLy(files)` nhận MẢNG File (chỉ file ảnh, theo thứ tự người dùng đưa). Trả về hàm gỡ mọi listener.
   Dán: chỉ chặn mặc định khi clipboard CÓ ảnh — dán CHỮ vào ô nhập trong vùng vẫn như thường.
   tuyChon: nhapFile (<input type=file> có sẵn, không có thì tự tạo ẩn), nhieu (mặc định true), bamDeChon
   (mặc định true), noiDan (phần tử nghe 'paste', mặc định = vung; thường truyền cả modal).
   ================================================================================================== */
function ganNhanAnh(vung, xuLy, tuyChon) {
  tuyChon = tuyChon || {};
  if (!vung || typeof xuLy !== 'function') return () => {};
  const chiAnh = (ds) => Array.from(ds || []).filter(f => f && /^image\//i.test(f.type || ''));
  const dua = (ds) => { const fs = chiAnh(ds); if (fs.length) xuLy(fs); };
  let input = tuyChon.nhapFile || null;
  if (!input) {
    input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*';
    input.multiple = tuyChon.nhieu !== false; input.hidden = true; vung.appendChild(input);
  }
  const onInput = () => { dua(input.files); input.value = ''; };
  const onClick = (e) => { if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, .khong-chon-anh')) return; input.click(); };
  const onOver = (e) => { e.preventDefault(); vung.classList.add('dang-keo'); };
  const onLeave = () => vung.classList.remove('dang-keo');
  const onDrop = (e) => { e.preventDefault(); vung.classList.remove('dang-keo'); dua(e.dataTransfer && e.dataTransfer.files); };
  const onPaste = (e) => {
    const items = Array.from((e.clipboardData && e.clipboardData.items) || []);
    const fs = items.filter(it => it.kind === 'file' && /^image\//i.test(it.type || '')).map(it => it.getAsFile()).filter(Boolean);
    if (!fs.length) return;   // dán chữ: để nguyên cho ô nhập
    e.preventDefault(); xuLy(fs);
  };
  const noiDan = tuyChon.noiDan || vung;
  input.addEventListener('change', onInput);
  if (tuyChon.bamDeChon !== false) vung.addEventListener('click', onClick);
  vung.addEventListener('dragover', onOver); vung.addEventListener('dragleave', onLeave); vung.addEventListener('drop', onDrop);
  noiDan.addEventListener('paste', onPaste);
  return () => {
    input.removeEventListener('change', onInput); vung.removeEventListener('click', onClick);
    vung.removeEventListener('dragover', onOver); vung.removeEventListener('dragleave', onLeave); vung.removeEventListener('drop', onDrop);
    noiDan.removeEventListener('paste', onPaste);
  };
}

/* ================================================================================================
   v11.63 — nạp html2canvas (dựng ảnh từ HTML) từ cdnjs ĐÚNG MỘT LẦN, dùng chung: ảnh phiếu / doanh số /
   công nợ gửi Zalo (module.zalo.js) và ảnh tem gửi máy in tem (module.temnhan.js in trực tiếp). Trước
   nằm riêng trong module.zalo.js. Cùng CDN với html5-qrcode / JsBarcode ở index.html; không unpkg /
   jsdelivr. Trả Promise<html2canvas>; tải hỏng thì lần gọi sau thử lại.
   ================================================================================================ */
let _henHtml2Canvas = null;
function napHtml2Canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  if (_henHtml2Canvas) return _henHtml2Canvas;
  _henHtml2Canvas = new Promise((ok, loi) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    s.onload = () => ok(window.html2canvas);
    s.onerror = () => { _henHtml2Canvas = null; loi(new Error('Không tải được thư viện dựng ảnh (html2canvas) từ Internet — máy này có ra được mạng ngoài không?')); };
    document.head.appendChild(s);
  });
  return _henHtml2Canvas;
}
