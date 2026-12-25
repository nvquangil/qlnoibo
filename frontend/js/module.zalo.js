/* ================================================================================================
   module.zalo.js — v10.45. ZALO BÁN HÀNG (tab KHOHANG/zalo).
   v10.45 (Nguyen 1/12: "đồng bộ các trạng thái nguyên bản từ Zalo mobile… Zalo mobile như nào đồng bộ sang như thế",
   migration_v919): máy chủ đọc getMute / getPinConversations / getLabels / getArchivedChatList của Zalo ⇒ danh sách
   hiện ĐÚNG như điện thoại — 📌 ghim lên đầu · 🔕 tắt thông báo (QLNoiBo cũng không báo Windows / Web Push) ·
   nhãn "Phân loại" màu của Zalo · 🗄️ lưu trữ thì ẩn (có link hiện lại). MỘT CHIỀU: chỉ đọc, không ghi ngược lên Zalo.
   v10.44 (Nguyen 1/12, migration_v917): tên hội thoại = BIỆT DANH như trên điện thoại (máy chủ đồng bộ; nút
   "Đồng bộ tên" trong hộp Đồng bộ; tên Zalo gốc hiện nhỏ bên dưới khi khác) · tab ƯU TIÊN / KHÁC trên danh sách
   như Zalo điện thoại (bạn bè + nhóm = Ưu tiên, người lạ = Khác; chuyển tay ở đầu cuộc chat) · link khách gửi
   MỞ ĐƯỢC: URL trong chữ thành link, thẻ link (Shopee/Facebook…) vẽ thành thẻ bấm được · cuộc gọi đọc đúng
   "đi/đến · m:ss / nhỡ" từ máy chủ · tệp gửi đi luôn hiện (máy chủ trả dòng đã có + tải lại đuôi hội thoại nếu
   thiếu) · nhóm "🚫 không nhận ảnh" (ảnh/video không tải về máy chủ, chỉ hiện dòng bấm-mới-xem) ·
   "↩️ Nhập lại hàng" ở cột phải: mở ĐÚNG form phiếu nhập lại (module.nhaplai.js) với khách điền sẵn, lưu xong
   dựng ảnh phiếu gửi vào hội thoại (cùng cách gửi ảnh phiếu bán hàng).
   v10.43 (Nguyen 1/12): cuộc gọi đi/đến từng hiện "sendBubbleMessage" (tên hành động Zalo) ⇒ máy chủ đổi thành
   "📞 Cuộc gọi …", tin cũ đổi lúc vẽ; bong bóng xám nghiêng · "💰 Công nợ hiện tại" của khách đã gắn ở đầu cuộc
   chat + cột phải (GET /hoithoai/:tid/congno → sổ công nợ của phân hệ Công nợ), ↻ tính lại, cache 2 phút.
   v10.41 (Nguyen 30/11): đơn đặt LUÔN đồng bộ — máy chủ canh bảng đơn (utils/canhDonDat.js) và đẩy
   SSE 'don-dat-doi' ⇒ "Đơn chờ xuất" + khả dụng từng màu tự tải lại dù đơn được đặt/xoá/lên phiếu
   ở màn Đơn khách đặt hàng, ở máy khác hay từ web khách; giỏ "Đơn đặt đang gom" theo TỪNG hội thoại
   (trước đây dùng chung ⇒ đổi chat vẫn thấy dòng của khách trước); ô tìm hội thoại/khách chuyển lên
   ĐẦU cột danh sách, cố định khi cuộn, khớp tên/khách xếp trước.
   v10.40 (Nguyen 30/11: "không gửi chốt đặt hàng với ảnh pbh vào nhóm được"): NHÓM cũng gắn được khách
   ⇒ gửi sang đơn đặt, kết thúc đơn → phiếu BH + ảnh phiếu gửi thẳng vào nhóm. Nhóm = ĐÚNG MỘT khách.
   v10.39: gắn/tạo khách dưới quyền KHOHANG (sale không cần DANHMUC) · ảnh khách gửi tải về máy chủ.

   v10.37 (Nguyen 27/11, sau khi chạy thử thành công): bong bóng Zalo ngoài màn hình + thông báo tin
   đến (Windows / Web Push) · thu hồi / xoá tin · gợi ý mã hàng hiện từng màu còn bao nhiêu.
   v10.38: ĐỒNG BỘ TỪ ĐIỆN THOẠI (api.syncMessages của zca-js ≥ 2.4.0 — điện thoại xác nhận rồi đẩy
   lên, đúng nút "Đồng bộ tin nhắn" của Zalo Web) · dấu ⋮ thu hồi màu đỏ cạnh giờ tin (§49.7).

   Nguyen 27/11/2026: mỗi sale nối Zalo CÁ NHÂN của mình; trong MỘT màn: trái = hội thoại Zalo (như
   Zalo Web), giữa = cuộc chat, phải = tra thẻ kho (gõ mã hàng ⇒ gợi ý + khả dụng từng màu) → gom
   thành ĐƠN ĐẶT của khách → "Lên phiếu bán hàng" mở ĐÚNG phiếu bán hàng có sẵn với khách điền sẵn →
   lưu phiếu xong TỰ GỬI ẢNH PHIẾU vào hội thoại.
   v11.53 (Nguyen 24/12/2026: "phần đặt hàng nhắn tin xác nhận bỏ đi ko cần, chỉ gửi ảnh phiếu bán hàng khi lập phiếu"):
   bỏ hai hộp soạn chữ (sau lên đơn, sau lập phiếu) và ô "gửi kèm ảnh"; route tóm tắt đơn ở máy chủ không còn màn nào gọi.

   🔴 Ba nguyên tắc (đã chốt với Nguyen 27/11):
     1. KHÔNG luồng ghi thứ hai: lên đơn = POST /api/khohang/orders (route DMS cũng dùng, v7.25);
        phiếu BH = ModuleKhoHang.moPhieuTuDon() → openChonDonModal() → phiếu nhiều tab (v9.91).
        File này chỉ CHỌN và GỌI, không tự ghi tồn/công nợ bao giờ.
     2. Đẩy tin thời gian thực qua ĐƯỜNG SSE CÓ SẴN của chat nội bộ (ChatNoiBo.nghe), không mở
        EventSource thứ hai, không socket.io.
     3. Ảnh/tệp từ Zalo đi qua /api/zalocanhan/anh?u=… (chỉ host của Zalo) — không nhúng thẳng link
        CDN vào trang.

   Nhịp sống của màn: render() → tải trạng thái → nếu đã nối: tải hội thoại + thẻ kho → vẽ 3 cột.
   Tin mới về qua sự kiện 'zalo-tin-moi' → cập nhật danh sách + cuộc chat đang mở, không tải lại gì.
   ================================================================================================ */
window.ModuleZalo = (function () {
  'use strict';
  const API = '/api/zalocanhan';
  let container = null, currentUser = null, perm = null;
  let tt = null;                  // trạng thái kết nối (từ /trangthai hoặc SSE 'zalo-trang-thai')
  let ds = [];                    // hội thoại
  let ht = null;                  // hội thoại đang mở
  let tin = [];                   // tin của hội thoại đang mở
  let conCu = false;              // còn tin cũ hơn để tải
  let hang = null;                // { tongHop, chiTiet, luc, maSet }
  let gio = [];                   // dòng đơn đặt đang gom CỦA HỘI THOẠI ĐANG MỞ: { maHangId, maHang, tenHang, mauSacId, tenMau, soLuong, donVi }
  const gioTheoThread = new Map(); // v10.41: ThreadID → giỏ; đổi hội thoại là đổi giỏ (trước đây dùng chung một giỏ cho mọi khách)
  let hangChon = null;            // mã hàng đang xem ở cột phải
  let donCho = [];                // đơn chờ xuất của khách đang gắn
  const congNoTheoThread = new Map();   // v10.43: ThreadID → { luc, d } công nợ hiện tại của khách đã gắn (cache 2 phút)
  let pollQR = null;
  let daNghe = false;
  let dangGui = false;
  let tabDs = (function () { try { return localStorage.getItem('zlTabDs') === 'khac' ? 'khac' : 'uutien'; } catch (e) { return 'uutien'; } })();   // v10.44: tab Ưu tiên / Khác
  let hienLuuTru = false;         // v10.45: hội thoại đã LƯU TRỮ trên Zalo — ẩn như Zalo, bấm mới hiện
  let tongChuaDoc = 0;            // tổng chưa đọc — cho bong bóng ngoài màn hình (v10.37)
  let nutBB = null;               // bong bóng
  /* Đường dẫn sâu '#KHOHANG/zalo/<threadId>' (từ thông báo đẩy / thông báo Windows). Phải đọc NGAY LÚC
     NẠP SCRIPT: app.js dùng replaceState về '#KHOHANG/zalo' TRƯỚC khi gọi render() nên tới lúc đó
     đoạn <threadId> đã mất. */
  let moSauKhiVao = (function () { const m = (location.hash || '').match(/^#KHOHANG\/zalo\/([^/]+)/); return m ? decodeURIComponent(m[1]) : null; })();

  /* ============================== CSS (tự chèn một lần) ============================== */
  function css() {
    if (document.getElementById('zlCss')) return;
    const st = document.createElement('style');
    st.id = 'zlCss';
    st.textContent = `
      .zl-mtab{display:none;gap:4px;margin-bottom:6px;}
      .zl-khung{display:grid;grid-template-columns:300px minmax(0,1fr) 400px;gap:10px;height:calc(100vh - 150px);min-height:480px;}
      .zl-cot{border:1px solid #e0e3e7;border-radius:10px;background:#fff;display:flex;flex-direction:column;min-height:0;overflow:hidden;}
      .zl-timds{flex:none;padding:8px 8px 0;border-bottom:1px solid #e0e3e7;background:#fff;}
      .zl-timds input{width:100%;box-sizing:border-box;min-height:36px;}
      .zl-tabs{display:flex;gap:14px;margin-top:6px;}
      .zl-tabs button{background:none;border:0;border-bottom:2px solid transparent;padding:6px 2px;font-weight:600;color:#5f6368;cursor:pointer;font-size:14px;display:flex;align-items:center;gap:6px;}
      .zl-tabs button.chon{color:#202124;border-bottom-color:#202124;}
      .zl-ht .tz{font-size:11px;color:#9aa0a6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .zl-nhan{display:inline-block;font-size:10px;line-height:15px;padding:0 6px;border-radius:8px;margin-right:3px;color:#fff;vertical-align:middle;}
      .zl-ht .ten .zl-im, #zlDau .zl-im{color:#9aa0a6;font-weight:400;font-size:12px;}
      .zl-b a.lk{display:block;max-width:300px;border:1px solid #dadce0;border-radius:8px;overflow:hidden;background:#fff;color:inherit;text-decoration:none;margin-top:4px;}
      .zl-b a.lk img{width:100%;max-height:160px;object-fit:cover;border-radius:0;display:block;cursor:pointer;}
      .zl-b a.lk .t{padding:6px 8px;font-weight:600;font-size:13px;}
      .zl-b a.lk .d{padding:0 8px 6px;font-size:11px;color:#1a73e8;word-break:break-all;}
      .zl-b a.url{color:#1a73e8;text-decoration:underline;word-break:break-all;}
      .zl-ds{overflow:auto;flex:1;}
      .zl-ht{display:flex;gap:10px;padding:8px 10px;border-bottom:1px solid #f0f2f5;cursor:pointer;align-items:center;}
      .zl-ht:hover{background:#f6f8fb;} .zl-ht.chon{background:#e8f0fe;}
      .zl-ht .tt{min-width:0;flex:1;}
      .zl-ht .ten{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px;}
      .zl-ht .cuoi{font-size:12px;color:#5f6368;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .zl-ht .kh{font-size:11px;color:#137333;}
      .zl-ava{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#dfe3e8;flex:none;display:flex;align-items:center;justify-content:center;font-weight:700;color:#5f6368;overflow:hidden;}
      .zl-ava img{width:100%;height:100%;object-fit:cover;}
      .zl-badge{background:#d93025;color:#fff;border-radius:10px;font-size:11px;padding:1px 6px;min-width:18px;text-align:center;}
      .zl-dau{padding:8px 12px;border-bottom:1px solid #f0f2f5;display:flex;gap:10px;align-items:center;min-height:52px;}
      .zl-tin{flex:1;overflow:auto;padding:10px 12px;background:#f5f7fa;display:flex;flex-direction:column;gap:6px;}
      .zl-b{max-width:72%;padding:7px 10px;border-radius:12px;background:#fff;box-shadow:0 1px 1px rgba(0,0,0,.06);white-space:pre-wrap;word-break:break-word;font-size:14px;align-self:flex-start;position:relative;}
      .zl-b.toi{align-self:flex-end;background:#dbeafe;}
      .zl-b.thuhoi{color:#9aa0a6;font-style:italic;}
      .zl-b.goi{background:#f1f3f4;border:1px dashed #dadce0;box-shadow:none;}
      .zl-b.goi.toi{background:#e8f0fe;border-color:#c7d2fe;}
      .zl-b .ai{font-size:11px;color:#1a73e8;font-weight:600;margin-bottom:2px;}
      .zl-b .gio{font-size:11px;color:#5f6368;margin-top:3px;text-align:right;}
      .zl-b img{max-width:260px;max-height:260px;border-radius:8px;display:block;cursor:zoom-in;}
      .zl-b .tep{display:inline-block;padding:6px 10px;border:1px solid #c7d2fe;border-radius:8px;background:#fff;color:#1a73e8;text-decoration:none;}
      .zl-ngay{align-self:center;font-size:11px;color:#5f6368;background:#e9ecef;border-radius:10px;padding:2px 10px;margin:4px 0;}
      .zl-go{display:flex;gap:6px;padding:8px;border-top:1px solid #f0f2f5;align-items:flex-end;}
      .zl-go textarea{flex:1;min-height:42px;max-height:140px;resize:vertical;}
      .zl-phai{overflow:auto;padding:10px;}
      .zl-khoi{border:1px solid #e0e3e7;border-radius:8px;padding:8px 10px;margin-bottom:10px;background:#fff;}
      .zl-khoi h4{margin:0 0 6px;font-size:13px;color:#1f2430;display:flex;align-items:center;gap:6px;}
      .zl-khoi h4 .sp{flex:1;}
      .zl-timhang{position:relative;}
      .zl-goiy{position:absolute;left:0;right:0;top:100%;z-index:60;background:#fff;border:1px solid #ccd;box-shadow:0 4px 14px rgba(0,0,0,.12);max-height:320px;overflow:auto;}
      .zl-goiy > div{padding:6px 8px;cursor:pointer;font-size:13px;border-bottom:1px solid #f0f2f5;}
      .zl-goiy > div:hover{background:#eef3ff;} .zl-goiy > div.het{color:#9aa0a6;}
      .zl-goiy .zl-gy-1{display:flex;gap:8px;align-items:center;}
      .zl-goiy .zl-gy-1 .tenh{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .zl-goiy img{width:28px;height:28px;object-fit:cover;border-radius:4px;flex:none;}
      .zl-goiy .zl-gy-mau{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 0 36px;}
      .zl-gm{font-size:11px;background:#e8f0fe;color:#174ea6;border-radius:8px;padding:1px 7px;white-space:nowrap;}
      .zl-gm.het{background:#f1f3f4;color:#9aa0a6;text-decoration:line-through;}
      .zl-b .gio{display:flex;justify-content:flex-end;align-items:center;gap:6px;}
      .zl-b .zl-menu{font-size:16px;line-height:1;color:#d93025;font-weight:700;cursor:pointer;padding:1px 6px;border-radius:6px;}
      .zl-b .zl-menu:hover{background:rgba(217,48,37,.12);}
      #zlNut{position:fixed;right:18px;bottom:84px;width:54px;height:54px;border-radius:50%;background:#0068ff;color:#fff;display:flex;align-items:center;justify-content:center;font:700 24px/1 Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer;z-index:1150;user-select:none;}
      #zlNut.tat{background:#9aa0a6;}
      #zlNut .zl-bd{position:absolute;top:-4px;right:-4px;background:#d93025;color:#fff;border-radius:11px;font:700 11px/20px Arial,sans-serif;min-width:20px;height:20px;text-align:center;padding:0 5px;display:none;}
      #zlNut .zl-cham{position:absolute;bottom:2px;right:2px;width:12px;height:12px;border-radius:50%;border:2px solid #fff;background:#34a853;}
      #zlNut.tat .zl-cham{background:#d93025;}
      .m-body #zlNut{bottom:150px;right:12px;width:48px;height:48px;font-size:22px;}
      .zl-mau{width:100%;border-collapse:collapse;font-size:13px;}
      .zl-mau th,.zl-mau td{border:1px solid #e0e3e7;padding:4px 6px;}
      .zl-mau input{width:64px;min-height:30px;padding:2px 4px;} .zl-mau select{min-height:30px;padding:2px;}
      .zl-mau tr.het td{color:#9aa0a6;}
      .zl-gio{font-size:13px;} .zl-gio .d{display:flex;gap:6px;align-items:center;padding:3px 0;border-bottom:1px dashed #eef0f2;}
      .zl-gio .d .n{flex:1;min-width:0;}
      .zl-ma{color:#1a73e8;cursor:pointer;text-decoration:underline dotted;}
      .zl-phieu{color:#137333;font-weight:600;cursor:pointer;text-decoration:underline dotted;}
      .zl-anhphieu{position:absolute;left:0;top:0;z-index:-1;width:794px;background:#fff;color:#111;font-family:Arial,sans-serif;padding:24px 28px;box-sizing:border-box;pointer-events:none;}
      .zl-anhphieu table{border-collapse:collapse;width:100%;margin-top:10px;table-layout:fixed;}
      .zl-anhphieu th,.zl-anhphieu td{border:1px solid #999;padding:3px 4px;font-size:11.5px;text-align:left;word-wrap:break-word;overflow-wrap:anywhere;}
      .zl-anhphieu th{background:#f0f2f5;}
      /* v10.46 - BANG DAU PHIEU PHAI THOAT table-layout:fixed (Nguyen 2/12: "anh gui vao tin nhan bi loi cot").
         table-layout:fixed o tren la de TEN HANG dai trong bang chi tiet xuong dong thay vi keo gian bang.
         Nhung .phieu-form th (style.css) khai width:1% + white-space:nowrap - meo "co dung be rong chu"
         CHI chay voi table-layout:auto. Dinh fixed thi 1% la 1% THAT cua 794px ~ 7px, nowrap het tac dung noi,
         nhan "So phieu / Khach hang / Dia chi..." bi cat con mot net. Ban in khong dinh vi khong co fixed.
         => tra rieng bang dau phieu ve auto, de anh giong het ban in.
         !!! KHOI NAY NAM TRONG TEMPLATE LITERAL: tuyet doi KHONG dat dau backtick trong comment
             (backtick dong chuoi lai, chu tieng Viet thanh ma JS => ca file khong parse duoc,
              man Zalo bao "Chua nap module.zalo.js"). Da tra gia 2/12. */
      .zl-anhphieu table.phieu-form{table-layout:auto;}
      .zl-anhphieu .phieu-form th{width:auto;white-space:nowrap;}
      /* Hop dung anh LUON rong 794px, nhung no nam trong trang that nen van an @media cua style.css:
         cua so hep (laptop nho / ban /m) co luat "th,td {display:block}" lam anh gui khach xep doc va
         mat vien. Huy luat do trong hop dung anh - be rong anh khong lien quan gi toi be rong cua so. */
      @media (max-width:760px){
        .zl-anhphieu .phieu-form th,.zl-anhphieu .phieu-form td{display:table-cell;width:auto;border:1px solid #999;}
        .zl-anhphieu .phieu-form th{width:1%;white-space:nowrap;}
      }
      .zl-anhphieu h2{margin:0 0 4px;font-size:17px;} .zl-anhphieu h3{margin:18px 0 4px;}
      .zl-anhphieu .p-letterhead{text-align:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:14px;}
      .zl-anhphieu .p-company{font-size:16px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;}
      .zl-anhphieu .p-address{font-size:12.5px;color:#333;margin-top:2px;}
      .zl-anhphieu .p-sign{display:flex;justify-content:space-between;margin-top:26px;text-align:center;font-size:13px;}
      .zl-anhphieu .p-sign > div{flex:1;}
      .zl-anhphieu .p-sign .line{margin-top:60px;border-top:1px solid #333;padding-top:4px;width:70%;margin-left:auto;margin-right:auto;}
      .zl-tt{font-size:12px;padding:3px 10px;border-radius:12px;background:#eee;white-space:nowrap;}
      .zl-tt.ok{background:#e6f4ea;color:#137333;} .zl-tt.loi{background:#fce8e6;color:#c5221f;} .zl-tt.cho{background:#fef7e0;color:#b06000;}
      .zl-card{max-width:520px;margin:30px auto;padding:18px 20px;border:1px solid #e0e3e7;border-radius:12px;background:#fff;text-align:center;}
      .zl-card img.qr{width:240px;height:240px;border:1px solid #eee;border-radius:8px;margin:10px auto;display:block;}
      .zl-card .canh{font-size:12px;color:#b06000;background:#fef7e0;border-radius:8px;padding:8px 10px;text-align:left;margin-top:10px;}
      .zl-cho{text-align:center;color:#5f6368;padding:30px 10px;font-size:13px;}
      .m-body .zl-mtab{display:flex;}
      .m-body .zl-mtab .btn{flex:1;}
      .m-body .zl-khung{display:block;height:auto;min-height:0;}
      .m-body .zl-cot{display:none;height:calc(100vh - 230px);min-height:360px;}
      .m-body .zl-khung[data-xem="ds"] .zl-trai,.m-body .zl-khung[data-xem="chat"] .zl-giua,.m-body .zl-khung[data-xem="don"] .zl-phai{display:flex;}
      .m-body .zl-b{max-width:88%;}
      @media (max-width: 1100px){ .zl-khung{grid-template-columns:260px minmax(0,1fr) 340px;} }
    `;
    document.head.appendChild(st);
  }

  /* ============================== TIỆN ÍCH ============================== */
  const esc = (s) => escapeHtml(s == null ? '' : String(s));
  function anhZalo(u) {
    if (!u) return '';
    if (String(u).startsWith('/api/')) return u;
    return API + '/anh?u=' + encodeURIComponent(u);
  }
  function chuCaiDau(ten) { const t = String(ten || '?').trim(); return esc(t.charAt(0).toUpperCase() || '?'); }
  function avaHtml(anh, ten) {
    return `<div class="zl-ava">${anh ? `<img loading="lazy" src="${esc(anhZalo(anh))}" alt="">` : chuCaiDau(ten)}</div>`;
  }
  function gioTin(ts) {
    const d = new Date(Number(ts) || 0);
    if (!(d.getTime() > 0)) return '';
    const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
    return hh + ':' + mm;
  }
  function ngayTin(ts) {
    const d = new Date(Number(ts) || 0);
    if (!(d.getTime() > 0)) return '';
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  function gioNgan(ts) {
    const d = new Date(Number(ts) || 0);
    if (!(d.getTime() > 0)) return '';
    const homNay = new Date();
    return d.toDateString() === homNay.toDateString() ? gioTin(ts) : (String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'));
  }
  /* Ngày của DATETIME2 từ máy chủ: cắt THẲNG 10 ký tự đầu của chuỗi, KHÔNG qua Date() — driver mssql
     trả '...Z' nên Date() cộng thêm 7 giờ, sau 17h là nhảy sang ngày hôm sau (bẫy v9.46 / v10.29). */
  function ngayChuoi(s) {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }
  const chuanTen = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  function tenKhachCua(h) { return h && h.KhachHangID ? h.TenKhachHang : null; }
  /* v10.43: tin lưu trước v10.43 còn nguyên tên hành động của Zalo ("sendBubbleMessage") — nhận ra để vẽ thành cuộc gọi. */
  const laChuCuocGoi = (s) => /^\s*sendBubbleMessage\s*$/i.test(String(s || ''));
  const chuTinCuoi = (s) => (laChuCuocGoi(s) ? '📞 Cuộc gọi' : String(s || ''));

  /* ============================== KHUNG ============================== */
  function khungHtml() {
    return `
      <div class="toolbar zl-toolbar">
        <h3 style="margin:0;">💬 Zalo bán hàng</h3>
        <span id="zlTT" class="zl-tt">…</span>
        <span style="flex:1;"></span>
        <button type="button" class="btn small secondary" id="zlNutDongBo" title="Đồng bộ tin nhắn từ điện thoại (như Zalo Web) hoặc kéo lại tin gần đây từ máy chủ Zalo">🔄 Đồng bộ</button>
        <button type="button" class="btn small secondary" id="zlNutMoi" title="Nhắn cho một người trong danh bạ Zalo">＋ Nhắn người mới</button>
        <button type="button" class="btn small" id="zlNutNoi">Kết nối Zalo</button>
        <button type="button" class="btn small secondary" id="zlNutNgat" style="display:none;">Ngắt kết nối</button>
      </div>
      <div class="zl-mtab">
        <button type="button" class="btn small" data-xem="ds">💬 Hội thoại</button>
        <button type="button" class="btn small secondary" data-xem="chat">✉️ Chat</button>
        <button type="button" class="btn small secondary" data-xem="don">🧾 Đơn</button>
      </div>
      <div class="zl-khung" id="zlKhung" data-xem="ds">
        ${/* v10.41 (Nguyen 30/11): ô tìm nằm NGAY ĐẦU cột danh sách và đứng yên khi cuộn — cột là flex
             dọc, ô tìm flex:none, chỉ #zlDs cuộn (không cần sticky). */''}
        <div class="zl-cot zl-trai">
          <div class="zl-timds"><input type="text" id="zlTim" placeholder="🔍 Tìm hội thoại / khách…" autocomplete="off">
            ${/* v10.44 (Nguyen 1/12: "thêm tab Ưu tiên, Khác đang phân loại như ở Zalo mobile"): bạn bè + nhóm = Ưu tiên,
                 người lạ = Khác (LaBanBe đồng bộ từ danh bạ); sale chuyển tay thì PhanLoai thắng. Đang tìm thì tìm cả hai tab. */''}
            <div class="zl-tabs" id="zlTabs"><button type="button" data-tab="uutien" class="chon">Ưu tiên</button><button type="button" data-tab="khac">Khác</button></div></div>
          <div id="zlDs" class="zl-ds"></div>
        </div>
        <div class="zl-cot zl-giua">
          <div id="zlDau" class="zl-dau"></div>
          <div id="zlTin" class="zl-tin"></div>
          <div id="zlGo" class="zl-go"></div>
        </div>
        <div class="zl-cot zl-phai" id="zlPhai"></div>
      </div>`;
  }

  async function render(el, user, tabKey) {
    container = el; currentUser = user;
    const raw = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.KHOHANG || {});
    perm = effectivePerm(user, 'KHOHANG', 'zalo', raw);
    css();
    const body = document.getElementById('khBody') || container;
    body.innerHTML = khungHtml();
    ganKhung(body);
    ngheSSE();
    await taiTrangThai();
    veDau();
    if (tt && tt.dangNoi) { await taiHoiThoai(); taiHang().catch(() => {}); }
    veTrai(); veGiua(); vePhai();
    /* v10.37: vào từ thông báo (đẩy / Windows / bong bóng) thì mở luôn đúng hội thoại. */
    if (moSauKhiVao) {
      const tid = moSauKhiVao; moSauKhiVao = null;
      if (ds.some(h => h.ThreadID === tid)) moHoiThoai(tid);
    }
  }

  function ganKhung(body) {
    body.querySelector('#zlNutNoi').addEventListener('click', () => { batDauQR().catch(e => toast(e.message, 'error')); });
    body.querySelector('#zlNutNgat').addEventListener('click', () => { ngat().catch(e => toast(e.message, 'error')); });
    body.querySelector('#zlNutMoi').addEventListener('click', () => { moDanhBa().catch(e => toast(e.message, 'error')); });
    body.querySelector('#zlNutDongBo').addEventListener('click', () => {
      if (!tt || !tt.dangNoi) { toast('Chưa nối Zalo.', 'error'); return; }
      moHopDongBo().catch(e => toast(e.message, 'error'));
    });
    body.querySelector('#zlTim').addEventListener('input', () => veTrai());
    body.querySelectorAll('.zl-mtab [data-xem]').forEach(b => b.addEventListener('click', () => doiXem(b.dataset.xem)));
    body.querySelectorAll('#zlTabs [data-tab]').forEach(b => b.addEventListener('click', () => {
      tabDs = b.dataset.tab;
      try { localStorage.setItem('zlTabDs', tabDs); } catch (e) { /* bỏ qua */ }
      veTrai();
    }));
  }
  /* ============================== v10.45: TRẠNG THÁI NGUYÊN BẢN TỪ ZALO ĐIỆN THOẠI ==============================
     Nguyen 1/12: *"đồng bộ các trạng thái nguyên bản từ Zalo mobile như tắt thông báo, tên, phân loại… Zalo mobile
     như nào đồng bộ sang như thế."* Máy chủ đọc getMute / getPinConversations / getLabels / getArchivedChatList
     (utils/zaloCaNhan.dongBoTrangThaiZalo) → cột TatThongBao·TatTBDen·DaGhim·NhanZalo·LuuTru. Ở đây CHỈ VẼ. */
  const laGhim = (h) => !!(h && (h.DaGhim === true || Number(h.DaGhim) === 1));
  const laLuuTru = (h) => !!(h && (h.LuuTru === true || Number(h.LuuTru) === 1));
  function tatTB(h) {
    if (!h || !(h.TatThongBao === true || Number(h.TatThongBao) === 1)) return false;
    const den = Number(h.TatTBDen) || 0;
    return den <= 0 || den > Date.now();        // hết hạn tắt rồi thì coi như đang bật (máy chủ sẽ xoá ở lần đồng bộ sau)
  }
  function tatTBHtml(h) {
    if (!tatTB(h)) return '';
    const den = Number(h.TatTBDen) || 0;
    const tip = den > 0 ? ('Tắt thông báo tới ' + ngayTin(den) + ' ' + gioTin(den) + ' (đặt trên Zalo điện thoại)') : 'Tắt thông báo (đặt trên Zalo điện thoại)';
    return ` <span class="zl-im" title="${esc(tip)}">🔕</span>`;
  }
  /* Nhãn "Phân loại" của Zalo — máy chủ lưu JSON [{id, ten, mau, emoji}]; hỏng JSON thì bỏ qua, không làm vỡ danh sách. */
  function docNhan(h) {
    if (!h || !h.NhanZalo) return [];
    try { const a = JSON.parse(h.NhanZalo); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function nhanZaloHtml(h, khongBoc) {
    const ds = docNhan(h);
    if (!ds.length) return '';
    const chip = ds.slice(0, 3).map(n => {
      const mau = /^#[0-9a-fA-F]{3,8}$/.test(String(n.mau || '')) ? n.mau : '#5f6368';   // chỉ nhận mã màu, không nhét chuỗi lạ vào style
      return `<span class="zl-nhan" style="background:${esc(mau)};" title="Phân loại trên Zalo">${n.emoji ? esc(n.emoji) + ' ' : ''}${esc(n.ten || '')}</span>`;
    }).join('');
    return khongBoc ? chip : '<div style="margin-top:1px;">' + chip + '</div>';
  }
  /* v10.44: Ưu tiên / Khác của một hội thoại — chuyển tay (PhanLoai) thắng; nhóm và bạn bè = Ưu tiên; người lạ = Khác;
     chưa biết (LaBanBe NULL — chưa đồng bộ danh bạ / chưa chạy v917) = Ưu tiên, không giấu ai. */
  function phanLoaiCua(h) {
    if (h.PhanLoai === 'uutien' || h.PhanLoai === 'khac') return h.PhanLoai;
    if (h.LaNhom) return 'uutien';
    return (h.LaBanBe === false || Number(h.LaBanBe) === 0) && h.LaBanBe != null ? 'khac' : 'uutien';
  }
  function veTabs() {
    const o = document.getElementById('zlTabs'); if (!o) return;
    const dem = { uutien: 0, khac: 0 };
    for (const h of ds) dem[phanLoaiCua(h)] += Number(h.ChuaDoc) > 0 ? 1 : 0;
    o.querySelectorAll('[data-tab]').forEach(b => {
      const k = b.dataset.tab;
      b.classList.toggle('chon', k === tabDs);
      b.innerHTML = (k === 'uutien' ? 'Ưu tiên' : 'Khác') + (dem[k] ? ` <span class="zl-badge">${dem[k]}</span>` : '');
    });
  }
  function doiXem(xem) {
    const k = document.getElementById('zlKhung');
    if (!k) return;
    k.dataset.xem = xem;
    document.querySelectorAll('.zl-mtab [data-xem]').forEach(b => { b.classList.toggle('secondary', b.dataset.xem !== xem); });
  }

  /* ============================== TRẠNG THÁI / KẾT NỐI ============================== */
  async function taiTrangThai() {
    try { tt = (await apiGet(API + '/trangthai')).data; }
    catch (e) { tt = { trangThai: 'Lỗi', dangNoi: false, loiCuoi: e.message }; }
  }
  function veDau() {
    const o = document.getElementById('zlTT'); if (!o || !tt) return;
    const noi = document.getElementById('zlNutNoi'), ngatB = document.getElementById('zlNutNgat'), moi = document.getElementById('zlNutMoi');
    let lop = 'cho', chu = tt.trangThai || '';
    if (tt.dangNoi) { lop = 'ok'; chu = '🟢 ' + (tt.tenZalo || 'Đã nối') + ' · Đang nối'; }
    else if (/Mất kết nối|Bị đè/.test(chu)) { lop = 'loi'; chu = '🔴 ' + chu; }
    else if (/Cần quét|Chưa nối|Đã ngắt|Lỗi/.test(chu)) { lop = 'cho'; chu = '⚪ ' + chu; }
    o.className = 'zl-tt ' + lop;
    o.textContent = chu;
    o.title = tt.loiCuoi || '';
    if (noi) {
      noi.style.display = tt.dangNoi ? 'none' : '';
      noi.textContent = /Mất kết nối|Bị đè/.test(tt.trangThai || '') ? 'Nối lại' : 'Kết nối Zalo';
      noi.dataset.cach = /Mất kết nối|Bị đè/.test(tt.trangThai || '') ? 'noilai' : 'qr';
    }
    if (ngatB) ngatB.style.display = (tt.dangNoi || /Mất kết nối|Bị đè|Cần quét/.test(tt.trangThai || '')) ? '' : 'none';
    if (moi) moi.disabled = !tt.dangNoi;
  }

  async function batDauQR() {
    const nut = document.getElementById('zlNutNoi');
    if (nut && nut.dataset.cach === 'noilai') {
      nut.disabled = true; nut.textContent = 'Đang nối lại…';
      try {
        const r = (await apiPost(API + '/noilai', {})).data;
        tt = r.trangThai; veDau();
        if (r.daNoi) { toast('Đã nối lại Zalo.', 'success'); await taiHoiThoai(); taiHang().catch(() => {}); veTrai(); veGiua(); vePhai(); }
        else toast('Chưa nối lại được: ' + (tt.loiCuoi || tt.trangThai), 'error');
      } finally { nut.disabled = false; veDau(); }
      return;
    }
    const r = (await apiPost(API + '/qr', {})).data;
    veTheQR(r);
    if (pollQR) clearInterval(pollQR);
    pollQR = setInterval(async () => {
      try {
        const d = (await apiGet(API + '/qr')).data;
        veTheQR(d.qr);
        if (d.qr.buoc === 'xong') {
          clearInterval(pollQR); pollQR = null;
          tt = d.trangThai; veDau();
          toast('Đã nối Zalo ' + (tt.tenZalo || '') + '.', 'success');
          await taiHoiThoai(); taiHang().catch(() => {});
          veTrai(); veGiua(); vePhai();
        } else if (!d.qr.dangCho && d.qr.buoc !== 'cho-quet' && d.qr.buoc !== 'dang-tao' && d.qr.buoc !== 'da-quet') {
          clearInterval(pollQR); pollQR = null;
        }
      } catch (e) { clearInterval(pollQR); pollQR = null; toast(e.message, 'error'); }
    }, 2000);
  }
  function veTheQR(q) {
    const o = document.getElementById('zlTin'); if (!o) return;
    const dau = document.getElementById('zlDau'); if (dau) dau.innerHTML = '<b>Kết nối Zalo cá nhân</b>';
    const go = document.getElementById('zlGo'); if (go) go.innerHTML = '';
    let than = '';
    const b = q ? q.buoc : 'khong';
    if (b === 'dang-tao') than = '<div class="zl-cho">Đang xin mã QR từ Zalo…</div>';
    else if (b === 'cho-quet') than = `<img class="qr" src="data:image/png;base64,${q.anh}" alt="QR">
      <div>Mở <b>Zalo trên điện thoại</b> → biểu tượng <b>QR</b> ở góc trên → quét mã này → bấm <b>Đăng nhập</b>.</div>
      <div style="font-size:12px;color:#5f6368;margin-top:4px;">Mã sống 100 giây, tự đổi mã mới (tối đa 4 lần). Lần ${q.soLan || 1}.</div>`;
    else if (b === 'da-quet') than = `<div style="font-size:15px;">✅ Đã quét — tài khoản <b>${esc(q.ten || '')}</b>.<br>Bấm <b>Xác nhận đăng nhập</b> trên điện thoại.</div>`;
    else if (b === 'xong') than = '<div style="font-size:15px;">🎉 Đã nối. Đang tải hội thoại…</div>';
    else if (b === 'het-han') than = '<div>⌛ Mã QR đã hết hạn.</div><button type="button" class="btn" id="zlQRLai" style="margin-top:8px;">Tạo mã mới</button>';
    else if (b === 'tu-choi') than = '<div>❌ Điện thoại đã <b>từ chối</b> đăng nhập.</div><button type="button" class="btn" id="zlQRLai" style="margin-top:8px;">Thử lại</button>';
    else if (b === 'huy') than = '<div>Đã huỷ.</div><button type="button" class="btn" id="zlQRLai" style="margin-top:8px;">Quét lại</button>';
    else if (b === 'loi') than = `<div style="color:#c5221f;">Lỗi: ${esc(q.loi || '')}</div><button type="button" class="btn" id="zlQRLai" style="margin-top:8px;">Thử lại</button>`;
    else than = '<div class="zl-cho">Chưa bắt đầu.</div>';
    o.innerHTML = `<div class="zl-card">${than}
      ${b === 'cho-quet' || b === 'dang-tao' || b === 'da-quet' ? '<button type="button" class="btn small secondary" id="zlQRHuy" style="margin-top:10px;">Huỷ</button>' : ''}
      <div class="canh">⚠️ Zalo cá nhân nối qua đường <b>không chính thức</b> — tài khoản có thể bị Zalo khoá. Thử bằng tài khoản phụ trước.
      Khi đã nối ở đây, <b>không mở Zalo Web trên máy tính</b> (mở là kết nối này rớt); điện thoại vẫn dùng bình thường.</div></div>`;
    const lai = o.querySelector('#zlQRLai'); if (lai) lai.onclick = () => batDauQR().catch(e => toast(e.message, 'error'));
    const huy = o.querySelector('#zlQRHuy'); if (huy) huy.onclick = async () => { try { await apiPost(API + '/qr/huy', {}); } catch (e) { /* bỏ qua */ } if (pollQR) { clearInterval(pollQR); pollQR = null; } veGiua(); };
  }

  async function ngat() {
    if (!confirm('Ngắt kết nối Zalo khỏi QLNoiBo?\nLịch sử tin nhắn vẫn giữ. Nối lại sẽ phải quét QR.')) return;
    await apiPost(API + '/ngat', {});
    await taiTrangThai(); veDau(); veGiua(); vePhai();
    toast('Đã ngắt kết nối Zalo.', 'success');
  }

  /* ============================== SSE ============================== */
  function ngheSSE() {
    if (daNghe) return;
    if (!window.ChatNoiBo || typeof window.ChatNoiBo.nghe !== 'function') {
      console.warn('[zalo] chat.js chưa có ChatNoiBo.nghe — tin mới sẽ không tự hiện (copy chat.js ?v=10.36).');
      return;
    }
    daNghe = true;
    window.ChatNoiBo.nghe('zalo-tin-moi', (ev) => { try { nhanTinMoi(JSON.parse(ev.data || '{}')); } catch (e) { console.warn('[zalo] tin-moi:', e); } });
    window.ChatNoiBo.nghe('zalo-trang-thai', (ev) => {
      try {
        const cu = tt && tt.dangNoi;
        tt = JSON.parse(ev.data || '{}'); veDau();
        if (!cu && tt.dangNoi) { taiHoiThoai().then(() => { veTrai(); veGiua(); vePhai(); }); }
        if (cu && !tt.dangNoi) toast('Zalo: ' + tt.trangThai + (tt.loiCuoi ? ' — ' + tt.loiCuoi : ''), 'error');
      } catch (e) { /* bỏ qua */ }
    });
    window.ChatNoiBo.nghe('zalo-thu-hoi', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        const t = tin.find(x => Number(x.ID) === Number(d.id));
        if (t) { t.DaThuHoi = true; veTin(false); }
      } catch (e) { /* bỏ qua */ }
    });
    window.ChatNoiBo.nghe('zalo-dong-bo', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (hopDongBo && document.body.contains(hopDongBo)) veTienDoDongBo(d);
        else if (!d.dangChay && d.buoc === 'xong') { toast('Đồng bộ từ điện thoại xong: ' + (d.chu || ''), 'success'); if (document.getElementById('zlDs')) taiLaiSauDongBo().catch(() => {}); }
        else if (!d.dangChay && d.buoc === 'loi') toast('Đồng bộ từ điện thoại lỗi: ' + (d.loi || ''), 'error');
      } catch (e) { /* bỏ qua */ }
    });
    /* v10.39: ảnh/tệp khách gửi đã tải về máy chủ → đổi link trong tin đang hiện (không tải lại gì). */
    window.ChatNoiBo.nghe('zalo-dinh-kem', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        const t = tin.find(x => Number(x.ID) === Number(d.id));
        if (t) { t.DinhKemUrl = d.url || t.DinhKemUrl; t.DinhKemThumb = d.thumb || t.DinhKemThumb; veTin(false); }
      } catch (e) { /* bỏ qua */ }
    });
    window.ChatNoiBo.nghe('zalo-xoa', (ev) => {
      try {
        const d = JSON.parse(ev.data || '{}');
        const i = tin.findIndex(x => Number(x.ID) === Number(d.id));
        if (i >= 0) { tin.splice(i, 1); veTin(false); }
      } catch (e) { /* bỏ qua */ }
    });
    /* v10.41 (Nguyen 30/11: "luôn luôn đồng bộ đơn đặt"): máy chủ canh bảng đơn khách đặt hàng
       (utils/canhDonDat.js), bất kỳ ai đặt / sửa / xoá / lên phiếu ở bất kỳ màn nào ⇒ 'don-dat-doi'
       ⇒ tải lại "Đơn chờ xuất" + khả dụng từng màu (DangGiu đổi theo đơn). Gộp nhiều sự kiện dồn dập
       thành một lần tải. Chỉ làm khi đang ở trong tab Zalo. */
    /* v10.45: máy chủ vừa chép trạng thái từ Zalo điện thoại (tắt thông báo / ghim / phân loại / lưu trữ) ⇒ tải lại
       DANH SÁCH (đầu cuộc chat vẽ lại theo, không mất chữ đang gõ). Lượt tự động không đi qua 'zalo-trang-thai'. */
    window.ChatNoiBo.nghe('zalo-hoithoai-doi', () => {
      if (!document.getElementById('zlDs')) return;
      taiHoiThoai().then(() => { veTrai(); if (ht) veLaiGiuaGiuChu(); }).catch(() => {});
    });
    window.ChatNoiBo.nghe('don-dat-doi', () => taiLaiDonDat());
    /* Lưới an toàn: tab ẩn / máy ngủ thì có thể lỡ sự kiện ⇒ hiện lại là tải lại một lần. */
    document.addEventListener('visibilitychange', () => { if (!document.hidden && ht) taiLaiDonDat(); });
  }
  let henTaiDon = null;
  function taiLaiDonDat() {
    const phai = document.getElementById('zlPhai');
    if (!phai || !tt || !tt.dangNoi) return;
    clearTimeout(henTaiDon);
    henTaiDon = setTimeout(() => {
      /* Đang gõ số lượng / mã hàng ở cột phải thì vẽ lại sẽ xoá mất — đợi thêm, thử lại sau. */
      const a = document.activeElement;
      if (a && phai.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { henTaiDon = setTimeout(taiLaiDonDat, 3000); return; }
      Promise.all([taiHang(true).catch(() => {}), taiDonCho().catch(() => {})]).then(vePhai);
    }, 400);
  }
  /* Thông báo ra Windows / điện thoại khi KHÔNG đang nhìn vào đúng cuộc chat đó (giống chat nội bộ v10.29).
     Bấm vào → về QLNoiBo và mở đúng hội thoại. Quyền được xin lúc bấm bong bóng lần đầu. */
  function thongBaoWindows(d, t, dangMo) {
    if (typeof Notification !== 'function' || Notification.permission !== 'granted') return;
    if (dangMo && !document.hidden) return;
    const h = ds.find(x => x.ThreadID === d.threadId);
    const ten = (h && h.TenHienThi) || t.TenNguoiGui || 'Zalo';
    try {
      const n = new Notification('Zalo: ' + ten, { body: String(t.NoiDung || '').slice(0, 120), tag: 'zalo-' + d.threadId, icon: '/icons/icon-192.png' });
      n.onclick = () => {
        try { window.focus(); } catch (e) { /* bỏ qua */ }
        if (document.getElementById('zlDs')) { if (ds.some(x => x.ThreadID === d.threadId)) moHoiThoai(d.threadId); }
        else { moSauKhiVao = d.threadId; const a = linkTabZalo(); if (a) a.click(); }
        n.close();
      };
    } catch (e) { /* trình duyệt không cho */ }
  }
  function nhanTinMoi(d) {
    if (!d || !d.threadId) return;
    const t = d.tin || {};
    const trongTab = !!document.getElementById('zlDs');
    const dangMo = trongTab && ht && ht.ThreadID === d.threadId;
    /* Bong bóng + thông báo chạy ở MỌI màn, không chỉ trong tab Zalo.
       v10.45: hội thoại đang TẮT THÔNG BÁO trên Zalo điện thoại (d.tatTB do máy chủ tính) ⇒ không bật thông báo
       Windows, vẫn cộng bong bóng chưa đọc (đúng như Zalo: vẫn thấy số, chỉ không kêu). */
    if (!d.cu && !t.TuToi && Number(d.them) > 0) {
      if (!dangMo || document.hidden) { tongChuaDoc += Number(d.them); veBadge(); }
      if (!d.tatTB) thongBaoWindows(d, t, dangMo);
    }
    if (!trongTab) return;
    let h = ds.find(x => x.ThreadID === d.threadId);
    if (!h) {
      h = { ThreadID: d.threadId, LaNhom: !!d.laNhom, TenHienThi: (!t.TuToi && !d.laNhom) ? t.TenNguoiGui : null, AnhDaiDien: null,
        TinCuoi: t.NoiDung, TinCuoiLuc: t.ThoiGianZalo, ChuaDoc: 0, KhachHangID: null, TenKhachHang: null,
        TenZalo: null, LaBanBe: null, PhanLoai: null, NhanAnh: true,   // v10.44: chưa biết bạn bè hay lạ ⇒ Ưu tiên; danh sách tải lại sau 9s sẽ đúng
        TatThongBao: !!d.tatTB, TatTBDen: null, DaGhim: false, NhanZalo: null, LuuTru: false };   // v10.45
      ds.unshift(h);
      /* Tên/ảnh được máy chủ điền sau vài giây — tải lại danh sách một lần cho chắc. */
      setTimeout(() => taiHoiThoai().then(veTrai).catch(() => {}), 9000);
    }
    if (!d.cu) {
      if (!h.TinCuoiLuc || Number(h.TinCuoiLuc) <= Number(t.ThoiGianZalo)) { h.TinCuoi = t.NoiDung; h.TinCuoiLuc = t.ThoiGianZalo; }
      if (!h.TenHienThi && !t.TuToi && !h.LaNhom && t.TenNguoiGui) h.TenHienThi = t.TenNguoiGui;
      if (!dangMo) h.ChuaDoc = (Number(h.ChuaDoc) || 0) + (Number(d.them) || 0);
      else if (d.them) apiPost(API + '/hoithoai/' + encodeURIComponent(d.threadId) + '/doc', {}).catch(() => {});
      ds.sort((a, b) => (Number(b.TinCuoiLuc) || 0) - (Number(a.TinCuoiLuc) || 0));
    }
    veTrai();
    if (dangMo && !tin.some(x => Number(x.ID) === Number(t.ID))) {
      tin.push(t);
      tin.sort((a, b) => Number(a.ID) - Number(b.ID));
      veTin(true);
    }
  }

  /* ============================== CỘT TRÁI: HỘI THOẠI ============================== */
  async function taiHoiThoai() {
    try { ds = (await apiGet(API + '/hoithoai')).data || []; }
    catch (e) { ds = []; toast('Không tải được hội thoại: ' + e.message, 'error'); }
    if (ht) { const m = ds.find(x => x.ThreadID === ht.ThreadID); if (m) ht = m; }
  }
  function veTrai() {
    const o = document.getElementById('zlDs'); if (!o) return;
    const q = chuanTen((document.getElementById('zlTim') || {}).value);
    /* v10.41: đang tìm thì hội thoại khớp TÊN / KHÁCH ĐÃ GẮN xếp lên ĐẦU (bắt đầu bằng từ khoá trước,
       chứa từ khoá sau), khớp theo nội dung tin cuối xếp dưới cùng; không tìm thì theo tin mới nhất. */
    const xepHang = (h) => {   // (không đặt tên "hang" — trùng biến thẻ kho ở đầu file)
      if (!q) return 0;
      const ten = chuanTen(h.TenHienThi), kh = chuanTen(h.TenKhachHang), tz = chuanTen(h.TenZalo);   // v10.44: tìm được cả tên Zalo gốc
      if (ten.startsWith(q) || kh.startsWith(q) || tz.startsWith(q)) return 1;
      if (ten.includes(q) || kh.includes(q) || tz.includes(q)) return 2;
      if (chuanTen(h.TinCuoi).includes(q)) return 3;
      return 0;
    };
    veTabs();
    /* v10.44: không tìm thì chỉ hiện tab đang chọn (Ưu tiên / Khác); đang tìm thì tìm trong cả hai.
       v10.45: hội thoại ĐÃ LƯU TRỮ trên Zalo điện thoại thì ẩn khỏi danh sách (đúng như Zalo), trừ khi đang tìm
       hoặc bật "hiện lưu trữ"; hội thoại GHIM trên điện thoại luôn đứng đầu (máy chủ đã ORDER BY DaGhim DESC). */
    /* v10.45: GHIM lên đầu phải sắp Ở ĐÂY, không chỉ dựa ORDER BY của máy chủ — `ds` bị sắp lại theo ngày mỗi khi có
       tin mới (nhanTinMoi) hay mình gửi tin (guiTin), ghim sẽ tụt xuống. Sort ổn định ⇒ trong cùng bậc vẫn theo ngày. */
    const l = ds.map(h => ({ h, r: xepHang(h) }))
      .filter(x => q ? x.r > 0 : (phanLoaiCua(x.h) === tabDs && (hienLuuTru || !laLuuTru(x.h))))
      .sort((a, b) => (a.r - b.r) || ((laGhim(b.h) ? 1 : 0) - (laGhim(a.h) ? 1 : 0))).map(x => x.h);
    const soLuuTru = ds.filter(h => laLuuTru(h) && phanLoaiCua(h) === tabDs).length;
    const linkLuuTru = (!q && soLuuTru) ? `<div style="padding:8px 10px;"><a href="#" id="zlHienLuuTru" style="font-size:12px;">${hienLuuTru ? '🗄️ Ẩn ' : '🗄️ Hiện '}${soLuuTru} hội thoại đã lưu trữ trên Zalo</a></div>` : '';
    const ganLinkLuuTru = () => { const a = o.querySelector('#zlHienLuuTru'); if (a) a.addEventListener('click', (e) => { e.preventDefault(); hienLuuTru = !hienLuuTru; veTrai(); }); };
    if (!tt || !tt.dangNoi) {
      if (!l.length) { o.innerHTML = '<div class="zl-cho">Chưa nối Zalo.<br>Bấm <b>Kết nối Zalo</b> ở trên để quét QR.</div>'; return; }
    }
    if (!l.length) {
      /* v10.45: tất cả hội thoại của tab này đều đang LƯU TRỮ ⇒ vẫn phải có link hiện lại, không thì không còn đường nào. */
      o.innerHTML = '<div class="zl-cho">' + (q ? 'Không có hội thoại nào khớp.' : (soLuuTru ? 'Mọi hội thoại ở tab này đang <b>lưu trữ</b> trên Zalo.' : (tabDs === 'khac' ? 'Không có hội thoại nào ở "Khác" (người lạ — chưa có trong danh bạ Zalo).' : 'Chưa có hội thoại nào. Tin đến sẽ hiện ở đây; hoặc bấm <b>＋ Nhắn người mới</b>.'))) + '</div>' + linkLuuTru;
      ganLinkLuuTru();
      return;
    }
    o.innerHTML = l.map(h => `<div class="zl-ht${ht && ht.ThreadID === h.ThreadID ? ' chon' : ''}" data-tid="${esc(h.ThreadID)}">
        ${avaHtml(h.AnhDaiDien, h.TenHienThi || (h.LaNhom ? 'Nhóm' : '?'))}
        <div class="tt">
          <div class="ten">${laGhim(h) ? '<span class="zl-im" title="Ghim trên Zalo">📌</span> ' : ''}${esc(h.TenHienThi || (h.LaNhom ? 'Nhóm ' + h.ThreadID : 'Người dùng ' + h.ThreadID))}${tatTBHtml(h)}${laLuuTru(h) ? ' <span class="zl-im" title="Đã lưu trữ trên Zalo">🗄️</span>' : ''}</div>
          ${h.TenZalo && chuanTen(h.TenZalo) !== chuanTen(h.TenHienThi) ? `<div class="tz" title="Tên Zalo của người này (tên trên là biệt danh bạn đặt)">Zalo: ${esc(h.TenZalo)}</div>` : ''}
          <div class="cuoi">${esc(chuTinCuoi(h.TinCuoi))}</div>
          ${nhanZaloHtml(h)}${h.KhachHangID ? `<div class="kh">🏷️ ${esc(h.TenKhachHang)}${h.KhachSuyRa ? ' <span style="opacity:.7;font-weight:400;">(theo nhóm cùng tên)</span>' : ''}</div>` : ''}
        </div>
        <div style="text-align:right;font-size:11px;color:#5f6368;flex:none;">${esc(gioNgan(h.TinCuoiLuc))}${Number(h.ChuaDoc) > 0 ? `<div class="zl-badge" style="margin-top:3px;${tatTB(h) ? 'background:#9aa0a6;' : ''}">${Number(h.ChuaDoc)}</div>` : ''}</div>
      </div>`).join('') + linkLuuTru;
    o.querySelectorAll('.zl-ht').forEach(el => el.addEventListener('click', () => moHoiThoai(el.dataset.tid)));
    ganLinkLuuTru();
  }

  /* v10.41: mỗi hội thoại một giỏ "Đơn đặt đang gom". Cất giỏ của hội thoại đang mở, lấy giỏ của hội
     thoại sắp mở (chưa có thì rỗng) — dòng gom cho khách A không bao giờ hiện (và bị gửi) ở chat khách B. */
  function doiGio(tidMoi) {
    if (ht) gioTheoThread.set(ht.ThreadID, gio);
    gio = gioTheoThread.get(tidMoi) || [];
  }
  async function moHoiThoai(tid) {
    const h = ds.find(x => x.ThreadID === tid); if (!h) return;
    doiGio(tid);
    ht = h; tin = []; conCu = false; donCho = [];
    veTrai(); veGiua(); vePhai();
    doiXem('chat');
    try {
      const r = await apiGet(API + '/hoithoai/' + encodeURIComponent(tid) + '/tin?soLuong=40');
      if (ht !== h) return;
      tin = r.data || []; conCu = !!r.conNua;
      veTin(true);
    } catch (e) { toast(e.message, 'error'); }
    if (Number(h.ChuaDoc) > 0) {
      tongChuaDoc = Math.max(0, tongChuaDoc - Number(h.ChuaDoc)); veBadge();
      h.ChuaDoc = 0; veTrai();
      apiPost(API + '/hoithoai/' + encodeURIComponent(tid) + '/doc', {}).catch(() => {});
    }
    taiDonCho().then(vePhai).catch(() => {});
    taiCongNo(false);   // v10.43: công nợ hiện tại của khách đã gắn (cache 2 phút)
  }
  async function taiTinCu() {
    if (!ht || !tin.length) return;
    const h = ht;
    const r = await apiGet(API + '/hoithoai/' + encodeURIComponent(h.ThreadID) + '/tin?soLuong=40&truoc=' + tin[0].ID);
    if (ht !== h) return;
    const o = document.getElementById('zlTin');
    const caoCu = o ? o.scrollHeight : 0;
    tin = (r.data || []).concat(tin); conCu = !!r.conNua;
    veTin(false);
    if (o) o.scrollTop = o.scrollHeight - caoCu;
  }

  /* ============================== CỘT GIỮA: CUỘC CHAT ============================== */
  function veGiua() {
    const dau = document.getElementById('zlDau'), o = document.getElementById('zlTin'), go = document.getElementById('zlGo');
    if (!dau || !o || !go) return;
    if (!tt || !tt.dangNoi) {
      dau.innerHTML = '<b>Zalo bán hàng</b>';
      let chu;
      if (!tt) chu = 'Đang tải…';
      else if (/Mất kết nối|Bị đè/.test(tt.trangThai || '')) chu = `🔴 <b>${esc(tt.trangThai)}</b>${tt.loiCuoi ? '<br><small>' + esc(tt.loiCuoi) + '</small>' : ''}<br>Máy chủ sẽ tự nối lại; hoặc bấm <b>Nối lại</b> ở trên.`
        + (/Bị đè/.test(tt.trangThai) ? '<br><small>Có ai đó vừa mở Zalo Web bằng tài khoản này — đóng Zalo Web rồi bấm Nối lại.</small>' : '');
      else if (tt.loiNap) chu = '⚠️ ' + esc(tt.loiNap);
      else if (tt.coKhoa === false) chu = '⚠️ Máy chủ chưa đặt <b>ZALO_SESSION_KEY</b> trong backend\\.env — xem TRIEN_KHAI §49.';
      else if (/Cần quét/.test(tt.trangThai || '')) chu = `⚠️ <b>Cần quét QR lại</b>${tt.loiCuoi ? '<br><small>' + esc(tt.loiCuoi) + '</small>' : ''}<br>Bấm <b>Kết nối Zalo</b> ở trên.`;
      else chu = 'Chưa nối Zalo cá nhân.<br>Bấm <b>Kết nối Zalo</b> ở trên để quét QR bằng điện thoại.';
      o.innerHTML = `<div class="zl-card">${chu}</div>`;
      go.innerHTML = '';
      return;
    }
    if (!ht) {
      dau.innerHTML = '<span style="color:#5f6368;">Chọn một hội thoại bên trái, hoặc <b>＋ Nhắn người mới</b>.</span>';
      o.innerHTML = '<div class="zl-cho">Tin nhắn sẽ hiện ở đây.</div>';
      go.innerHTML = '';
      return;
    }
    const kh = tenKhachCua(ht);
    const khacTenZalo = !!(ht.TenZalo && chuanTen(ht.TenZalo) !== chuanTen(ht.TenHienThi));
    const khongNhanAnh = ht.NhanAnh === false || Number(ht.NhanAnh) === 0;
    const pl = phanLoaiCua(ht);
    dau.innerHTML = `${avaHtml(ht.AnhDaiDien, ht.TenHienThi)}
      <div style="min-width:0;flex:1;">
        ${/* v10.45: trạng thái nguyên bản từ Zalo điện thoại hiện ngay cạnh tên (chỉ xem — đổi thì đổi trên điện thoại). */''}
        <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${laGhim(ht) ? '<span class="zl-im" title="Ghim trên Zalo">📌</span> ' : ''}${esc(ht.TenHienThi || ht.ThreadID)}${ht.LaNhom ? ' <small style="color:#5f6368;">(nhóm)</small>' : ''}${tatTBHtml(ht)}${laLuuTru(ht) ? ' <span class="zl-im" title="Đã lưu trữ trên Zalo">🗄️</span>' : ''}${khacTenZalo ? ` <small style="color:#9aa0a6;font-weight:400;" title="Tên Zalo gốc — tên đậm là biệt danh bạn đặt trên điện thoại">· Zalo: ${esc(ht.TenZalo)}</small>` : ''}${docNhan(ht).length ? ' ' + nhanZaloHtml(ht, true) : ''}</div>
        <div style="font-size:12px;">${kh ? '🏷️ Khách: <b>' + esc(kh) + '</b>' : '<span style="color:#b06000;">Chưa gắn với danh mục khách hàng</span>'}
          · <a href="#" id="zlGanKhach" style="font-size:12px;">${kh ? 'đổi' : 'gắn khách'}</a>${khungCongNo('dau')}
          ${/* v10.44: chuyển Ưu tiên/Khác (như giữ-tay trên điện thoại) + nhóm bật/tắt nhận ảnh */''}
          · <a href="#" id="zlPhanLoai" style="font-size:12px;color:#5f6368;" title="Đang ở tab ${pl === 'khac' ? 'Khác' : 'Ưu tiên'} — bấm để chuyển sang tab kia">${pl === 'khac' ? '📥 Khác → chuyển sang Ưu tiên' : '📤 chuyển sang Khác'}</a>
          ${ht.LaNhom ? ` · <a href="#" id="zlNhanAnh" style="font-size:12px;color:${khongNhanAnh ? '#c5221f' : '#5f6368'};" title="${khongNhanAnh ? 'Nhóm này đang TẮT nhận ảnh: ảnh/video không tải về máy chủ, khung chat chỉ hiện dòng bấm-mới-xem. Bấm để bật lại.' : 'Nhóm này đang nhận ảnh (tải về máy chủ như bình thường). Bấm để tắt với nhóm hay rải ảnh.'}">${khongNhanAnh ? '🚫 không nhận ảnh' : '🖼️ nhận ảnh'}</a>` : ''}</div>
      </div>
      <button type="button" class="btn small secondary" id="zlSangDon" title="Sang phần tra tồn / lên đơn">🧾 Đơn</button>
      <button type="button" class="btn small secondary" id="zlDoanhSo" title="${ht.KhachHangID ? 'Gửi ảnh doanh số bán hàng của khách này (số liệu bảng Phân bổ khách VIP) vào hội thoại' : 'Gắn khách cho hội thoại trước (bấm gắn khách)'}"${ht.KhachHangID ? '' : ' disabled'}>📊 Doanh số</button>`;
    const g = dau.querySelector('#zlGanKhach'); if (g) g.addEventListener('click', (e) => { e.preventDefault(); ganKhach().catch(err => toast(err.message, 'error')); });
    ganCongNoLai(dau);   // v10.43
    const aPl = dau.querySelector('#zlPhanLoai'); if (aPl) aPl.addEventListener('click', (e) => { e.preventDefault(); doiPhanLoai().catch(err => toast(err.message, 'error')); });
    const aNa = dau.querySelector('#zlNhanAnh'); if (aNa) aNa.addEventListener('click', (e) => { e.preventDefault(); doiNhanAnh().catch(err => toast(err.message, 'error')); });
    dau.querySelector('#zlSangDon').addEventListener('click', () => doiXem('don'));
    const bDs = dau.querySelector('#zlDoanhSo'); if (bDs) bDs.addEventListener('click', () => moGuiDoanhSo().catch(e => toast(e.message, 'error')));   // v11.52
    veTin(true);
    go.innerHTML = `
      <label class="btn small secondary" title="Gửi ảnh / tệp" style="margin:0;">📎<input type="file" id="zlTep" accept="image/*,.pdf,.xlsx,.xls,.docx,.doc,.zip" style="display:none;"></label>
      <textarea id="zlNhap" placeholder="Nhập tin… (Enter gửi, Shift+Enter xuống dòng)"></textarea>
      <button type="button" class="btn" id="zlGuiNut">Gửi</button>`;
    const ta = go.querySelector('#zlNhap');
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); guiTin().catch(err => toast(err.message, 'error')); } });
    go.querySelector('#zlGuiNut').addEventListener('click', () => guiTin().catch(err => toast(err.message, 'error')));
    go.querySelector('#zlTep').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) guiTep(f).catch(err => toast(err.message, 'error')); e.target.value = ''; });
    if (!document.body.classList.contains('m-body')) ta.focus();
  }

  /* v10.44: vẽ lại đầu cuộc chat mà không mất chữ đang gõ. */
  function veLaiGiuaGiuChu() {
    const ta = document.getElementById('zlNhap'); const giu = ta ? ta.value : '';
    veGiua();
    const ta2 = document.getElementById('zlNhap'); if (ta2 && giu) ta2.value = giu;
  }
  async function doiPhanLoai() {
    if (!ht) return;
    const h = ht;
    const moi = phanLoaiCua(h) === 'khac' ? 'uutien' : 'khac';
    await apiPut(API + '/hoithoai/' + encodeURIComponent(h.ThreadID) + '/phanloai', { phanLoai: moi });
    h.PhanLoai = moi;
    const trongDs = ds.find(x => x.ThreadID === h.ThreadID); if (trongDs) trongDs.PhanLoai = moi;
    toast('Đã chuyển "' + (h.TenHienThi || h.ThreadID) + '" sang tab ' + (moi === 'khac' ? 'Khác' : 'Ưu tiên') + '.', 'success');
    veTrai(); if (ht === h) veLaiGiuaGiuChu();
  }
  async function doiNhanAnh() {
    if (!ht) return;
    const h = ht;
    const dangNhan = !(h.NhanAnh === false || Number(h.NhanAnh) === 0);
    if (dangNhan && !confirm('Tắt nhận ảnh với nhóm "' + (h.TenHienThi || h.ThreadID) + '"?\nẢnh/video nhóm này gửi sẽ KHÔNG tải về máy chủ; khung chat chỉ hiện dòng "[Ảnh]" bấm mới xem (link Zalo, có hạn). Tệp PDF/Excel vẫn nhận bình thường. Bật lại bất cứ lúc nào.')) return;
    await apiPut(API + '/hoithoai/' + encodeURIComponent(h.ThreadID) + '/nhananh', { nhanAnh: !dangNhan });
    h.NhanAnh = !dangNhan;
    const trongDs = ds.find(x => x.ThreadID === h.ThreadID); if (trongDs) trongDs.NhanAnh = !dangNhan;
    toast(dangNhan ? 'Đã tắt nhận ảnh với nhóm này.' : 'Đã bật nhận ảnh lại.', 'success');
    if (ht === h) veLaiGiuaGiuChu();
  }

  /* #MaDon = SỐ PHIẾU BÁN HÀNG (Nguyen 27/11): dạng PX26001 / PBH26001 (sinhSoPhieu: tiền tố + 2 số năm
     + số thứ tự). Bắt theo dạng, không cần tra CSDL lúc vẽ; bấm vào mới tra. #MaHang thì phải có
     thật trong thẻ kho mới thành link. */
  const RE_SO_PHIEU = /#((?:PX|PBH)\d{3,})\b(?![^<]*<\/a>)/gi;   // v10.44: không chui vào trong <a> (URL có #PX… đã thành link)
  /* v10.44 (Nguyen 1/12: "Khách gửi link nhưng không mở được"): URL trong chữ thành link mở tab mới. Chạy trên chuỗi ĐÃ
     escape (nên & đã là &amp; — trình duyệt tự giải mã trong href), chỉ http(s)/www, cắt dấu câu cuối, bỏ qua phần
     đã nằm trong <a>. */
  const RE_URL = /https?:\/\/[^\s<>"']+/gi;   // KHÔNG dùng lookbehind — Safari/iPad cũ ném SyntaxError lúc parse ⇒ sập cả file
  const LA_URL_AN_TOAN = (u) => /^https?:\/\//i.test(u) && !/[<>"']/.test(u);
  function lienKetHoa(s) {
    return String(s).split(/(<a\b[^>]*>[\s\S]*?<\/a>)/i).map((doan, i) => {
      if (i % 2 === 1) return doan;   // đã là link
      return doan.replace(RE_URL, (m0) => {
        const duoi = (m0.match(/[.,;:!?)\]]+$/) || [''])[0];
        const u = m0.slice(0, m0.length - duoi.length);
        if (!LA_URL_AN_TOAN(u.replace(/&amp;/g, '&'))) return m0;
        return `<a class="url" href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>${duoi}`;
      });
    }).join('');
  }
  function laHostZalo(u) {
    try { const h = new URL(String(u)).hostname.toLowerCase(); return h === 'zalo.me' || h.endsWith('.zalo.me') || h.endsWith('.zdn.vn') || h.endsWith('.zadn.vn') || h.endsWith('.zaloapp.com'); }
    catch (e) { return false; }
  }
  function noiDungHtml(nd) {
    let s = esc(nd);
    s = lienKetHoa(s);
    s = s.replace(RE_SO_PHIEU, (m0, so) => `<a class="zl-phieu" data-so="${esc(so.toUpperCase())}">#${esc(so.toUpperCase())}</a>`);
    if (hang && hang.maSet && hang.maSet.size) {
      s = s.replace(/#([A-Za-z0-9][A-Za-z0-9_\-\.]{1,39})(?![^<]*<\/a>)/g, (m0, ma) => hang.maSet.has(ma.toUpperCase()) ? `<a class="zl-ma" data-ma="${esc(ma)}">#${esc(ma)}</a>` : m0);
    }
    return s;
  }
  /* v10.44: thẻ link Zalo (Shopee, Facebook, bài viết…): máy chủ lưu href vào DinhKemUrl, tiêu đề vào NoiDung, LoaiTin
     chat.recommended / chat.link / share.link… — không phải ảnh/tệp. Vẽ thành thẻ bấm mở tab mới; ảnh xem trước chỉ
     qua proxy khi nằm trên host Zalo (anhZalo), host khác thì bỏ ảnh. Tin lưu trước v10.44 vẽ y hệt — không sửa CSDL. */
  function laTheLink(t, loai) {
    return !!t.DinhKemUrl && /^https?:\/\//i.test(String(t.DinhKemUrl)) && !/photo|file|video|voice|sticker|gif|call/i.test(loai);
  }
  function theLinkHtml(t) {
    const href = String(t.DinhKemUrl);
    let host = ''; try { host = new URL(href).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
    const thumb = t.DinhKemThumb && laHostZalo(t.DinhKemThumb) ? anhZalo(t.DinhKemThumb) : '';   // host khác Zalo thì proxy từ chối ⇒ không vẽ ảnh
    const tieuDe = t.NoiDung && !/^\[.*\]$/.test(t.NoiDung) ? t.NoiDung : href;
    return `<a class="lk" href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="Mở ${esc(href)}">${thumb ? `<img loading="lazy" src="${esc(thumb)}" alt="">` : ''}<div class="t">🔗 ${esc(tieuDe)}</div><div class="d">${esc(host || href)}</div></a>`;
  }
  function tinHtml(t) {
    const toi = !!t.TuToi;
    if (t.DaThuHoi) return `<div class="zl-b thuhoi${toi ? ' toi' : ''}">Tin nhắn đã được thu hồi<div class="gio">${esc(gioTin(t.ThoiGianZalo))}</div></div>`;
    let than = '';
    const loai = String(t.LoaiTin || 'text');
    if (/^chat\.undo$/i.test(loai)) return '';   // v10.44: thông báo thu hồi lưu nhầm trước v10.44 — không phải tin
    /* v10.43: cuộc gọi — máy chủ đã đổi thành "📞 Cuộc gọi …"; tin lưu TRƯỚC v10.43 còn nguyên chữ "sendBubbleMessage"
       thì đổi lúc vẽ (không sửa CSDL). Bong bóng xám nghiêng, vẫn có ⋮ để xoá phía tôi. */
    const laGoi = /call/i.test(loai) || laChuCuocGoi(t.NoiDung);
    if (laGoi) {
      than = `<span style="font-style:italic;color:#3c4043;">${esc(laChuCuocGoi(t.NoiDung) ? '📞 Cuộc gọi' : t.NoiDung)}</span>`;
      return `<div class="zl-b goi${toi ? ' toi' : ''}" data-id="${esc(t.ID)}">${than}<div class="gio">${esc(gioTin(t.ThoiGianZalo))}<span class="zl-menu" data-id="${esc(t.ID)}" title="Xoá tin ở phía tôi">⋮</span></div></div>`;
    }
    const khongNhanAnh = !!(ht && (ht.NhanAnh === false || Number(ht.NhanAnh) === 0));
    const chuaTaiVe = (u) => !/^\/api\//.test(String(u || ''));
    if (/photo/i.test(loai) && (t.DinhKemUrl || t.DinhKemThumb)) {
      if (khongNhanAnh && !toi && chuaTaiVe(t.DinhKemUrl)) {
        /* v10.44: nhóm tắt nhận ảnh — không tải ảnh (kể cả qua proxy) cho tới khi bấm. */
        than = `<a class="tep" href="${esc(anhZalo(t.DinhKemUrl || t.DinhKemThumb))}" target="_blank" rel="noopener" title="Nhóm này đang tắt nhận ảnh — bấm để mở ảnh (link Zalo, có thể hết hạn)">🖼️ Ảnh (nhóm tắt nhận ảnh — bấm để xem)</a>`;
      } else {
        than = `<img loading="lazy" src="${esc(anhZalo(t.DinhKemThumb || t.DinhKemUrl))}" data-goc="${esc(anhZalo(t.DinhKemUrl || t.DinhKemThumb))}" alt="ảnh">`
          + (t.NoiDung && !/^\[Ảnh\]$/.test(t.NoiDung) ? `<div style="margin-top:4px;">${noiDungHtml(t.NoiDung)}</div>` : '');
      }
    } else if (/file|video|voice/i.test(loai) && t.DinhKemUrl) {
      than = `<a class="tep" href="${esc(anhZalo(t.DinhKemUrl))}" target="_blank" rel="noopener">📄 ${esc(t.NoiDung || 'Tệp đính kèm')}</a>`;
    } else if (laTheLink(t, loai)) {
      than = theLinkHtml(t);
    } else than = noiDungHtml(t.NoiDung);
    /* v10.38 (Nguyen): dấu ⋮ thu hồi/xoá MÀU ĐỎ, nằm ngay cạnh giờ của tin đó. */
    return `<div class="zl-b${toi ? ' toi' : ''}" data-id="${esc(t.ID)}">${(!toi && ht && ht.LaNhom && t.TenNguoiGui) ? `<div class="ai">${esc(t.TenNguoiGui)}</div>` : ''}${than}<div class="gio">${esc(gioTin(t.ThoiGianZalo))}<span class="zl-menu" data-id="${esc(t.ID)}" title="${toi ? 'Thu hồi / xoá tin' : 'Xoá tin ở phía tôi'}">⋮</span></div></div>`;
  }

  /* v10.37: thu hồi (chỉ tin mình, gỡ CẢ HAI phía — Zalo giới hạn thời gian) / xoá phía tôi (tin nào
     cũng được, khách vẫn thấy). Cả hai hỏi lại một câu rồi mới gọi máy chủ; lỗi Zalo trả về nguyên văn. */
  function moMenuTin(id) {
    const t = tin.find(x => Number(x.ID) === Number(id)); if (!t) return;
    const m = openModal(`<h3>Tin nhắn ${t.TuToi ? 'của tôi' : 'của khách'} · ${esc(gioTin(t.ThoiGianZalo))}</h3>
      <div class="empty-hint" style="text-align:left;max-height:30vh;overflow:auto;white-space:pre-wrap;">${noiDungHtml(t.NoiDung || '[đính kèm]')}</div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="zlTmDong">Đóng</button><span style="flex:1;"></span>
        ${t.TuToi ? '<button type="button" class="btn" id="zlTmThuHoi" title="Gỡ ở cả phía khách — Zalo chỉ cho thu hồi trong thời gian ngắn sau khi gửi">↩️ Thu hồi</button>' : ''}
        <button type="button" class="btn danger" id="zlTmXoa" title="Chỉ mất ở phía tôi, khách vẫn thấy">🗑️ Xoá phía tôi</button></div>`);
    m.querySelector('#zlTmDong').onclick = () => closeModal();
    const th = m.querySelector('#zlTmThuHoi');
    if (th) th.onclick = async () => {
      if (!confirm('Thu hồi tin này ở cả phía khách?')) return;
      th.disabled = true;
      try {
        await apiPost(API + '/tin/' + encodeURIComponent(t.ID) + '/thuhoi', {});
        t.DaThuHoi = true; closeModal(); veTin(false); toast('Đã thu hồi.', 'success');
      } catch (e) { th.disabled = false; toast('Zalo không cho thu hồi: ' + e.message, 'error'); }
    };
    m.querySelector('#zlTmXoa').onclick = async () => {
      if (!confirm('Xoá tin này ở phía tôi? (khách vẫn thấy)')) return;
      try {
        await apiPost(API + '/tin/' + encodeURIComponent(t.ID) + '/xoa', {});
        const i = tin.findIndex(x => Number(x.ID) === Number(t.ID));
        if (i >= 0) tin.splice(i, 1);
        closeModal(); veTin(false); toast('Đã xoá ở phía tôi.', 'success');
      } catch (e) { toast(e.message, 'error'); }
    };
  }
  function veTin(cuonXuong) {
    const o = document.getElementById('zlTin'); if (!o || !ht) return;
    const ganDay = o.scrollHeight - o.scrollTop - o.clientHeight < 80;
    let html = conCu ? '<button type="button" class="btn small secondary" id="zlTinCu" style="align-self:center;">↑ Tải tin cũ hơn</button>' : '';
    let ngayTruoc = '';
    for (const t of tin) {
      const n = ngayTin(t.ThoiGianZalo);
      if (n && n !== ngayTruoc) { html += `<div class="zl-ngay">${esc(n)}</div>`; ngayTruoc = n; }
      html += tinHtml(t);
    }
    if (!tin.length) html += '<div class="zl-cho">Chưa có tin nào từ lúc nối Zalo. Tin cũ hơn xem trên điện thoại.</div>';
    o.innerHTML = html;
    const cu = o.querySelector('#zlTinCu'); if (cu) cu.addEventListener('click', () => taiTinCu().catch(e => toast(e.message, 'error')));
    o.querySelectorAll('.zl-b img[data-goc]').forEach(im => im.addEventListener('click', () => xemAnh(im.dataset.goc)));
    o.querySelectorAll('.zl-ma').forEach(a => a.addEventListener('click', () => { chonHangTheoMa(a.dataset.ma); doiXem('don'); }));
    o.querySelectorAll('.zl-phieu').forEach(a => a.addEventListener('click', () => moPhieuTheoSo(a.dataset.so).catch(e => toast(e.message, 'error'))));
    o.querySelectorAll('.zl-menu').forEach(s => s.addEventListener('click', (e) => { e.stopPropagation(); moMenuTin(s.dataset.id); }));
    if (cuonXuong || ganDay) o.scrollTop = o.scrollHeight;
  }

  /* ============================== #SỐ PHIẾU BH: xem / gửi ảnh ============================== */
  async function moPhieuTheoSo(so) {
    const p = (await apiGet(API + '/phieubh/tim?so=' + encodeURIComponent(so))).data;
    const m = openModal(`<h3>Phiếu bán hàng ${esc(p.SoPhieu)}${p.TrangThai === 'Đã hủy' ? ' <span class="badge danger">Đã hủy</span>' : ''}</h3>
      <div class="form-grid">
        <div><b>Khách:</b> ${esc(p.TenKhach || '')}</div><div><b>Ngày:</b> ${esc(ngayChuoi(p.NgayBan))}</div>
        <div><b>Tổng thanh toán:</b> ${fmtTien(p.TongThanhToan)} đ</div><div><b>Trạng thái:</b> ${esc(p.TrangThai || '')}</div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="zlPbDong">Đóng</button>
        <span style="flex:1;"></span>
        <button type="button" class="btn secondary" id="zlPbXem">🔍 Xem phiếu</button>
        <button type="button" class="btn" id="zlPbAnh" ${ht ? '' : 'disabled title="Chọn hội thoại trước"'}>🖼️ Gửi ảnh phiếu qua Zalo</button>
      </div>`);
    m.querySelector('#zlPbDong').onclick = () => closeModal();
    m.querySelector('#zlPbXem').onclick = () => {
      const mk = window.ModuleKhoHang;
      if (!mk || typeof mk.moXemPhieuBanHang !== 'function') { toast('module.khohang.js chưa có moXemPhieuBanHang — copy bản ?v=10.36.', 'error'); return; }
      closeModal();
      mk.moXemPhieuBanHang(p.PhieuBHID).catch(e => toast(e.message, 'error'));
    };
    m.querySelector('#zlPbAnh').onclick = () => { closeModal(); guiAnhPhieu(p.PhieuBHID).catch(e => toast(e.message, 'error')); };
  }

  /* Nạp html2canvas từ CDN đúng một lần (cùng CDN với html5-qrcode đã dùng ở index.html). */
  let henH2c = null;
  function napHtml2Canvas() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (henH2c) return henH2c;
    henH2c = new Promise((ok, loi) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
      s.onload = () => ok(window.html2canvas);
      s.onerror = () => { henH2c = null; loi(new Error('Không tải được thư viện dựng ảnh (html2canvas) từ Internet — máy này có ra được mạng ngoài không?')); };
      document.head.appendChild(s);
    });
    return henH2c;
  }

  /* Dựng ẢNH phiếu bán hàng từ ĐÚNG HTML bản in (ModuleKhoHang.htmlPhieuBanHangDayDu) rồi gửi như một
     ảnh thường vào hội thoại đang mở. Dựng ở trình duyệt — không dựng Chrome trên máy chủ. */
  async function guiAnhPhieu(phieuBHID) {
    if (!ht) throw new Error('Chọn hội thoại cần gửi trước.');
    const mk = window.ModuleKhoHang;
    if (!mk || typeof mk.htmlPhieuBanHangDayDu !== 'function') throw new Error('module.khohang.js chưa có htmlPhieuBanHangDayDu — copy bản ?v=10.36.');
    const d = (await apiGet('/api/banhang/phieu/' + phieuBHID)).data;
    const h = d.header, ct = d.chiTiet || [];
    const { than } = mk.htmlPhieuBanHangDayDu(h, ct);
    await guiAnhTuHtml(than, 'PhieuBanHang_' + String(h.SoPhieu || phieuBHID).replace(/[^\w\-]+/g, '_') + '.png',
      'Phiếu bán hàng số ' + (h.SoPhieu || '') + (h.TongThanhToan != null ? ' — tổng ' + fmtTien(h.TongThanhToan) + ' đ' : ''));
    toast('Đã gửi ảnh phiếu ' + (h.SoPhieu || '') + ' cho khách.', 'success');
    doiXem('chat');
  }
  /* v10.44: dùng chung cho phiếu bán hàng (v10.36) và phiếu nhập lại — dựng ảnh từ HTML bản in (+ tiêu đề công ty)
     rồi gửi như một ảnh thường vào hội thoại đang mở. Trả về tin đã lưu. */
  async function guiAnhTuHtml(than, tenFile, chuKem) {
    if (!ht) throw new Error('Chọn hội thoại cần gửi trước.');
    const hThread = ht;
    toast('Đang dựng ảnh phiếu…', 'info');
    const h2c = await napHtml2Canvas();
    const hop = document.createElement('div');
    hop.className = 'zl-anhphieu';
    hop.innerHTML = (typeof COMPANY_LETTERHEAD_LOGO_HTML === 'string' ? COMPANY_LETTERHEAD_LOGO_HTML : (typeof COMPANY_LETTERHEAD_HTML === 'string' ? COMPANY_LETTERHEAD_HTML : '')) + than;
    document.body.appendChild(hop);
    let blob;
    try {
      /* Chờ logo (nếu có) tải xong — html2canvas chụp ảnh chưa tải là ô trắng. */
      await Promise.all(Array.from(hop.querySelectorAll('img')).map(im => im.complete ? null : new Promise(r => { im.onload = im.onerror = r; })));
      /* Hộp đặt ở (0,0) dưới mọi thứ (z-index âm) chứ KHÔNG đẩy ra ngoài màn hình hay opacity:0 —
         html2canvas chụp phần tử ngoài khung nhìn hay ra ảnh trắng, còn opacity:0 thì ra ảnh trong suốt.
         scrollY âm bù lại lúc trang đang cuộn (lỗi hay gặp của html2canvas 1.x). */
      const canvas = await h2c(hop, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: 794, scrollX: -window.scrollX, scrollY: -window.scrollY });
      blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    } finally { hop.remove(); }
    if (!blob) throw new Error('Không dựng được ảnh phiếu.');
    if (ht !== hThread) throw new Error('Đã chuyển sang hội thoại khác — không gửi.');
    const f = new File([blob], tenFile, { type: 'image/png' });
    return guiTepLenHoiThoai(f, chuKem || '');
  }
  /* ============================== v11.52: 📊 GỬI DOANH SỐ BÁN HÀNG CHO KHÁCH ============================== */
  /* Nguyen 24/12/2026: "zalo bán hàng thêm nút gửi doanh số bán hàng lấy ở dữ liệu bảng phân bổ khách vip. chụp ảnh gửi cho khách".
     Số lấy từ GET /api/phanbovip/doanhso/:khachId — CÙNG phép tính với tab Phân bổ khách VIP (mốc, trừ trả lại, bỏ phiếu sale,
     kỳ đã lưu); màn này không chép công thức nào. Đổi kỳ thì gửi THÁNG lên máy chủ. Ảnh dựng bằng đúng đường ảnh phiếu bán hàng
     (guiAnhTuHtml: tiêu đề công ty + html2canvas + gửi tệp vào hội thoại). Có hộp xem trước — gửi cho khách là việc không rút lại được. */
  const nhanThangDs = (ym) => { const [y, mm] = String(ym || '').split('-'); return mm ? Number(mm) + '/' + y : ''; };
  async function moGuiDoanhSo() {
    if (!ht) throw new Error('Chọn hội thoại cần gửi trước.');
    if (!ht.KhachHangID) throw new Error('Hội thoại chưa gắn với khách hàng — bấm "gắn khách" ở đầu khung chat trước.');
    const hThread = ht;
    const khachId = ht.KhachHangID;
    let d = (await apiGet('/api/phanbovip/doanhso/' + khachId)).data;
    const m = openModal(`<h3>📊 Doanh số bán hàng — ${esc(d.khach.ten)}</h3>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;">
        <label style="display:flex;flex-direction:column;font-size:12.5px;">Từ tháng<input type="month" id="zlDsTu" value="${esc(d.kyTu)}"></label>
        <label style="display:flex;flex-direction:column;font-size:12.5px;">Đến tháng<input type="month" id="zlDsDen" value="${esc(d.kyDen)}"></label>
        <button type="button" class="btn small secondary" id="zlDsTinh">Tính lại</button>
      </div>
      <div id="zlDsNhac" style="font-size:12.5px;margin-top:6px;"></div>
      <div id="zlDsXem" style="margin:10px 0;border:1px solid #dadce0;border-radius:8px;overflow:auto;max-height:55vh;background:#fff;"></div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="zlDsDong">Đóng</button>
        <span style="flex:1;"></span>
        <button type="button" class="btn" id="zlDsGui">🖼️ Gửi ảnh doanh số qua Zalo</button>
      </div>`, { rong: true });
    const ve = () => {
      m.querySelector('#zlDsXem').innerHTML = htmlDoanhSo(d);
      m.querySelector('#zlDsNhac').innerHTML = (d.trongDanhSach ? '' : '<span style="color:#b06000;">Khách này KHÔNG nằm trong danh sách áp dụng chương trình VIP (Thẻ kho hàng hoá › Phân bổ khách VIP › Khách áp dụng) — ảnh chỉ có doanh số, không chia mốc.</span> ')
        + (d.canhBao ? '<span style="color:#c5221f;">' + esc(d.canhBao) + '</span>' : '');
    };
    ve();
    m.querySelector('#zlDsDong').onclick = () => closeModal();
    m.querySelector('#zlDsTinh').onclick = async () => {
      try {
        const tu = m.querySelector('#zlDsTu').value, den = m.querySelector('#zlDsDen').value;
        if (!/^\d{4}-\d{2}$/.test(tu) || !/^\d{4}-\d{2}$/.test(den)) throw new Error('Chọn tháng bắt đầu và tháng kết thúc.');
        if (tu > den) throw new Error('Tháng bắt đầu sau tháng kết thúc.');
        d = (await apiGet('/api/phanbovip/doanhso/' + khachId + '?kyTu=' + encodeURIComponent(tu) + '&kyDen=' + encodeURIComponent(den))).data;
        ve();
      } catch (e) { toast(e.message, 'error'); }
    };
    m.querySelector('#zlDsGui').onclick = async () => {
      try {
        if (ht !== hThread) throw new Error('Đã chuyển sang hội thoại khác — không gửi.');
        closeModal();
        const ten = String(d.khach.ten).replace(/[^\w\-]+/g, '_');
        await guiAnhTuHtml(htmlDoanhSo(d), 'DoanhSo_' + ten + '_' + d.kyTu + '_' + d.kyDen + '.png', chuKemDoanhSo(d));
        toast('Đã gửi ảnh doanh số kỳ ' + nhanThangDs(d.kyTu) + ' → ' + nhanThangDs(d.kyDen) + ' cho khách.', 'success');
        doiXem('chat');
      } catch (e) { toast(e.message, 'error'); }
    };
  }
  /* Thân ảnh doanh số (tiêu đề công ty do guiAnhTuHtml thêm phía trên). Mốc lấy theo cfg.muc (động, đã xếp giảm dần) — thêm hạng
     không sửa mã. Style ghi thẳng vào thẻ vì .zl-anhphieu td có viền + cỡ chữ riêng cho bảng phiếu. */
  function htmlDoanhSo(d) {
    const r = d.dong || {}, c = d.cfg || {}, muc = Array.isArray(c.muc) ? c.muc : [];
    const sl = Array.isArray(r.soLuong) ? r.soLuong : [];
    const dat = muc.map((mm, i) => (Number(sl[i]) || 0) > 0 ? fmtNumber(sl[i]) + ' suất ' + esc(mm.ten) : '').filter(Boolean);
    const thap = muc.length ? muc[muc.length - 1] : null;
    const conThieu = thap ? Math.max(0, Number(thap.tien) - (Number(r.du) || 0)) : 0;
    const o = 'padding:7px 10px;border:0;border-bottom:1px solid #e0e0e0;font-size:15px;';
    const dong = (nhan, gt, dam) => '<tr><td style="' + o + 'text-align:left;">' + nhan + '</td><td style="' + o + 'text-align:right;white-space:nowrap;' + (dam ? 'font-weight:700;font-size:18px;' : '') + '">' + gt + '</td></tr>';
    return `<div style="font-family:Arial,Helvetica,sans-serif;color:#202124;padding:6px 18px 18px;">
      <h2 style="text-align:center;margin:8px 0 2px;font-size:20px;">THÔNG BÁO DOANH SỐ BÁN HÀNG</h2>
      <div style="text-align:center;margin-bottom:12px;">Kỳ <b>${nhanThangDs(d.kyTu)} → ${nhanThangDs(d.kyDen)}</b> (${fmtDate(d.tuNgay)} – ${fmtDate(d.denNgay)})</div>
      <div style="font-size:16px;margin-bottom:8px;">Khách hàng / nhà phân phối: <b>${esc(d.khach.ten)}</b></div>
      <table style="width:100%;border-collapse:collapse;table-layout:auto;margin:0;">
        ${dong('Số phiếu bán hàng', fmtNumber(r.soPhieu || 0))}
        ${dong('Doanh số bán hàng (đã trừ chiết khấu ' + esc(String(c.chietKhau != null ? c.chietKhau : 33)) + '%)', fmtTien(r.doanhThu || 0) + ' đ')}
        ${c.truTraLai ? dong('Hàng trả lại', (r.traLai ? '− ' + fmtTien(r.traLai) : '0') + ' đ') : ''}
        ${dong(d.trongDanhSach ? 'DOANH SỐ TÍNH MỐC' : 'DOANH SỐ THUẦN', fmtTien(r.dtTinh || 0) + ' đ', true)}
      </table>
      ${d.trongDanhSach && muc.length ? `<div style="margin-top:14px;padding:10px 12px;background:#f1f8e9;border:1px solid #c5e1a5;border-radius:8px;font-size:14.5px;">
        <div><b>Chương trình khách hàng:</b> ${muc.map(mm => esc(mm.ten) + ' — mốc ' + fmtTien(mm.tien) + ' đ').join(' · ')}</div>
        <div style="margin-top:4px;font-size:16px;">Đạt: <b style="color:#2e7d32;">${dat.length ? dat.join(' + ') : 'chưa đạt mốc nào'}</b>${r.du ? ' · còn dư ' + fmtTien(r.du) + ' đ' : ''}</div>
        ${conThieu > 0 && thap ? `<div style="margin-top:2px;color:#5f6368;">Còn thiếu <b>${fmtTien(conThieu)} đ</b> để ${dat.length ? 'thêm' : 'đạt'} 1 suất ${esc(thap.ten)}.</div>` : ''}
      </div>` : ''}
      ${c.boPhieuSale && r.soPhieuSale ? `<div style="margin-top:8px;font-size:12.5px;color:#5f6368;">Không tính ${fmtNumber(r.soPhieuSale)} phiếu hàng sale (${fmtTien(r.dtSale)} đ) vào doanh số${d.trongDanhSach ? ' tính mốc' : ''}.</div>` : ''}
      <div style="margin-top:14px;font-size:12.5px;color:#5f6368;">Số liệu tính đến hết ngày ${fmtDate(d.denNgay)}. Cảm ơn quý khách đã đồng hành cùng chúng tôi!</div>
    </div>`;
  }
  const chuKemDoanhSo = (d) => {
    const r = d.dong || {}, muc = (d.cfg && d.cfg.muc) || [];
    const dat = muc.map((mm, i) => (r.soLuong && r.soLuong[i] > 0) ? r.soLuong[i] + ' ' + mm.ten : '').filter(Boolean).join(' + ');
    return 'Doanh số bán hàng kỳ ' + nhanThangDs(d.kyTu) + ' → ' + nhanThangDs(d.kyDen) + ': ' + fmtTien(r.dtTinh || 0) + ' đ' + (dat ? ' — đạt ' + dat : '');
  };
  /* v10.44: đẩy một File lên hội thoại đang mở (dùng cho 📎, ảnh phiếu BH, ảnh phiếu nhập lại). Máy chủ trả tin đã lưu;
     Zalo vọng lại trước thì máy chủ trả đúng dòng đã có (không còn null) — vẫn tải lại đuôi hội thoại nếu không thấy. */
  async function guiTepLenHoiThoai(f, chuKem) {
    const hThread = ht;
    const fd = new FormData();
    fd.append('tep', f, f.name);
    fd.append('laNhom', hThread.LaNhom ? '1' : '');
    if (chuKem) fd.append('noiDung', chuKem);
    const res = await fetch(API + '/hoithoai/' + encodeURIComponent(hThread.ThreadID) + '/tep', { method: 'POST', credentials: 'include', body: fd });
    const kq = await res.json().catch(() => ({}));
    if (!res.ok || kq.success === false) throw new Error(kq.message || 'HTTP ' + res.status);
    if (ht !== hThread) return kq.data || null;
    if (kq.data && kq.data.ID != null) {
      const i = tin.findIndex(x => Number(x.ID) === Number(kq.data.ID));
      if (i >= 0) tin[i] = kq.data; else tin.push(kq.data);
      tin.sort((a, b) => Number(a.ID) - Number(b.ID));
      veTin(true);
    } else {
      /* Không có tin trả về (máy chủ bản cũ, hoặc dòng bị lọc) — tải lại 40 tin cuối để chắc chắn tệp hiện ra. */
      try {
        const r = await apiGet(API + '/hoithoai/' + encodeURIComponent(hThread.ThreadID) + '/tin?soLuong=40');
        if (ht === hThread) { tin = r.data || []; conCu = !!r.conNua; veTin(true); }
      } catch (e) { /* bỏ qua */ }
    }
    return kq.data || null;
  }
  function xemAnh(src) {
    const m = openModal(`<div style="text-align:center;"><img src="${esc(src)}" style="max-width:100%;max-height:80vh;border-radius:8px;"></div>
      <div class="modal-actions"><a class="btn secondary" href="${esc(src)}" target="_blank" rel="noopener">Mở tab mới</a><button type="button" class="btn" id="zlAnhDong">Đóng</button></div>`, { rong: true });
    m.querySelector('#zlAnhDong').onclick = () => closeModal();
  }

  async function guiTin(chuSan) {
    if (!ht || dangGui) return;
    const ta = document.getElementById('zlNhap');
    const nd = (chuSan != null ? chuSan : (ta ? ta.value : '')).trim();
    if (!nd) return;
    dangGui = true;
    const nut = document.getElementById('zlGuiNut'); if (nut) nut.disabled = true;
    try {
      const r = await apiPost(API + '/hoithoai/' + encodeURIComponent(ht.ThreadID) + '/tin', { noiDung: nd, laNhom: !!ht.LaNhom });
      if (ta && chuSan == null) ta.value = '';
      if (r.data && !tin.some(x => Number(x.ID) === Number(r.data.ID))) { tin.push(r.data); veTin(true); }
      const h = ds.find(x => x.ThreadID === ht.ThreadID); if (h) { h.TinCuoi = nd; h.TinCuoiLuc = Date.now(); ds.sort((a, b) => (Number(b.TinCuoiLuc) || 0) - (Number(a.TinCuoiLuc) || 0)); veTrai(); }
    } finally { dangGui = false; if (nut) nut.disabled = false; if (ta) ta.focus(); }
  }
  async function guiTep(f) {
    if (!ht) return;
    if (f.size > 10 * 1024 * 1024) throw new Error('Tệp quá 10 MB.');
    if (!/\.(jpe?g|png|webp|gif|pdf|xlsx|xls|docx|doc|zip)$/i.test(f.name || '')) throw new Error('Chỉ gửi được ảnh (jpg/png/webp/gif), PDF, Excel, Word, zip — tệp "' + (f.name || '') + '" không thuộc loại này.');
    const nut = document.getElementById('zlGuiNut'); if (nut) { nut.disabled = true; nut.textContent = 'Đang gửi…'; }
    try {
      await guiTepLenHoiThoai(f, '');   // v10.44: thay thế/chèn tin trả về, thiếu thì tải lại đuôi hội thoại
      toast('Đã gửi ' + (f.name || 'tệp') + '.', 'success');
    } catch (e) {
      throw new Error('Không gửi được tệp: ' + e.message);
    } finally { if (nut) { nut.disabled = false; nut.textContent = 'Gửi'; } }
  }

  /* ============================== ĐỒNG BỘ (v10.38) ==============================
     Hai đường, nói rõ trên màn: (1) TỪ ĐIỆN THOẠI — đúng chức năng "Đồng bộ tin nhắn" của Zalo Web:
     máy chủ gửi yêu cầu, điện thoại hiện hộp xác nhận "QLNoiBo (máy chủ)", bấm Xác nhận là điện thoại
     đẩy hội thoại + tin lên (zca-js ≥ 2.4.0, api.syncMessages). (2) TỪ MÁY CHỦ ZALO — chỉ tin gần đây
     Zalo còn giữ cho web, không cần điện thoại. Tiến độ về qua SSE 'zalo-dong-bo'. */
  let hopDongBo = null;
  function veTienDoDongBo(d) {
    if (!hopDongBo) return;
    const o = hopDongBo.querySelector('#zlDbTienDo'); if (!o) return;
    const mau = d.buoc === 'loi' ? '#c5221f' : (d.buoc === 'xong' ? '#137333' : '#1a73e8');
    const phan = d.tongHoiThoai ? Math.round(100 * (d.daHoiThoai || 0) / d.tongHoiThoai) : 0;
    o.innerHTML = `<div style="color:${mau};font-weight:600;">${esc(d.chu || d.buoc || '')}</div>
      ${d.buoc === 'tin' || d.buoc === 'luu' ? `<div style="height:8px;background:#e8eaed;border-radius:4px;margin-top:6px;overflow:hidden;"><div style="height:100%;width:${phan}%;background:#1a73e8;"></div></div>` : ''}
      ${d.buoc === 'dien-thoai' ? '<div style="font-size:12px;color:#5f6368;margin-top:4px;">Điện thoại phải đang mở Zalo. Nếu không thấy hộp xác nhận: vào Zalo → Cài đặt → Thiết bị / Đồng bộ.</div>' : ''}`;
    const nut = hopDongBo.querySelector('#zlDbBatDau'); if (nut) nut.disabled = !!d.dangChay;
    if (!d.dangChay && (d.buoc === 'xong' || d.buoc === 'loi')) {
      if (d.buoc === 'xong') taiLaiSauDongBo();
    }
  }
  async function taiLaiSauDongBo() {
    await taiHoiThoai(); veTrai();
    if (ht) {
      const h = ht;
      veLaiGiuaGiuChu();   // v10.44: tên/biệt danh ở đầu cuộc chat đổi theo
      const r = await apiGet(API + '/hoithoai/' + encodeURIComponent(h.ThreadID) + '/tin?soLuong=40').catch(() => null);
      if (r && ht === h) { tin = r.data || []; conCu = !!r.conNua; veTin(true); }
    }
    capNhatBongBong();
  }
  async function moHopDongBo() {
    const m = openModal(`<h3>🔄 Đồng bộ tin nhắn Zalo</h3>
      <div class="zl-khoi"><h4>📱 Từ điện thoại <span class="sp"></span></h4>
        <div style="font-size:13px;">Giống nút <b>Đồng bộ tin nhắn</b> của Zalo Web: máy chủ gửi yêu cầu, <b>điện thoại hiện hộp xác nhận "QLNoiBo (máy chủ)"</b> — bấm <b>Xác nhận</b> trong 2 phút, điện thoại sẽ đẩy hội thoại và tin nhắn lên. Điện thoại phải đang mở Zalo và có mạng.</div>
        <div class="form-row" style="margin-top:8px;"><label>Lấy tin trong</label>
          <select id="zlDbNgay"><option value="7">7 ngày gần đây</option><option value="14" selected>14 ngày gần đây</option><option value="30">30 ngày</option><option value="90">90 ngày</option><option value="365">1 năm</option></select></div>
        <button type="button" class="btn" id="zlDbBatDau" style="width:100%;">📱 Gửi yêu cầu tới điện thoại</button>
        <div id="zlDbTienDo" style="margin-top:8px;min-height:20px;"></div></div>
      <div class="zl-khoi"><h4>☁️ Từ máy chủ Zalo <span class="sp"></span></h4>
        <div style="font-size:13px;color:#5f6368;">Chỉ kéo lại tin <b>gần đây</b> mà Zalo còn giữ cho bản web (không cần điện thoại); điền tên/ảnh thiếu; tải lại danh bạ.</div>
        <button type="button" class="btn secondary small" id="zlDbMayChu" style="margin-top:6px;">↻ Kéo tin gần đây</button></div>
      ${/* v10.44: tên như điện thoại — biệt danh (tên gợi nhớ) + bạn bè/người lạ cho tab Ưu tiên/Khác
           v10.45 (Nguyen 1/12: "Zalo mobile như nào đồng bộ sang như thế"): + tắt thông báo · ghim · Phân loại (nhãn) · lưu trữ */''}
      <div class="zl-khoi"><h4>🏷️ Tên + trạng thái như trên điện thoại <span class="sp"></span></h4>
        <div style="font-size:13px;color:#5f6368;">Chép sang <b>đúng như Zalo trên điện thoại</b>: <b>biệt danh</b> (tên gợi nhớ) làm tên hội thoại · <b>🔕 tắt thông báo</b> (QLNoiBo cũng không báo) · <b>📌 ghim</b> (lên đầu danh sách) · <b>Phân loại</b> (nhãn màu của Zalo) · <b>🗄️ lưu trữ</b> (ẩn khỏi danh sách) · ai là bạn bè / người lạ cho tab Ưu tiên / Khác. Máy chủ tự làm khi nối và mỗi 6 giờ; bấm để làm ngay. <b>Một chiều</b> — sửa trên điện thoại, QLNoiBo chép theo; QLNoiBo không đụng vào tài khoản Zalo của bạn.</div>
        <button type="button" class="btn secondary small" id="zlDbTen" style="margin-top:6px;">🏷️ Đồng bộ tên + trạng thái ngay</button></div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="zlDbDong">Đóng</button></div>`);
    m.querySelector('#zlDbTen').onclick = async () => {
      const b = m.querySelector('#zlDbTen'); b.disabled = true; b.textContent = 'Đang đồng bộ…';
      try {
        const r = (await apiPost(API + '/dongbo-ten', {})).data || {};
        const tth = r.trangThai || {};   // (không đặt tên `tt` — trùng biến trạng thái kết nối ở đầu file)
        let chu = 'Đã đồng bộ: ' + (r.soBietDanh || 0) + ' biệt danh, đổi tên ' + (r.daDoi || 0) + ' hội thoại';
        if (tth.boQua) chu += ' · trạng thái: ' + tth.boQua;
        else if (tth.soHoiThoai != null) chu += ` · 🔕 ${tth.tatTB || 0} · 📌 ${tth.ghim || 0} · 🏷️ ${tth.nhan || 0} · 🗄️ ${tth.luuTru || 0}`;
        toast(chu + '.', 'success', 7000);
        if (tth.loi && tth.loi.length) toast('Phần chưa lấy được: ' + tth.loi.join(' · '), 'error', 9000);
        await taiLaiSauDongBo();
      } catch (e) { toast(e.message, 'error'); }
      finally { b.disabled = false; b.textContent = '🏷️ Đồng bộ tên + trạng thái ngay'; }
    };
    hopDongBo = m;
    m.querySelector('#zlDbDong').onclick = () => { hopDongBo = null; closeModal(); };
    m.querySelector('#zlDbBatDau').onclick = async () => {
      const b = m.querySelector('#zlDbBatDau'); b.disabled = true;
      try {
        const d = (await apiPost(API + '/dongbo-dienthoai', { soNgay: Number(m.querySelector('#zlDbNgay').value) || 14 })).data;
        veTienDoDongBo(d);
      } catch (e) { b.disabled = false; veTienDoDongBo({ buoc: 'loi', chu: e.message, dangChay: false }); }
    };
    m.querySelector('#zlDbMayChu').onclick = async () => {
      const b = m.querySelector('#zlDbMayChu'); b.disabled = true; b.textContent = 'Đang kéo…';
      try { await apiPost(API + '/dongbo', {}); toast('Đang kéo tin gần đây — vài giây nữa danh sách tự cập nhật.', 'info'); setTimeout(() => taiLaiSauDongBo().catch(() => {}), 7000); }
      catch (e) { toast(e.message, 'error'); }
      finally { setTimeout(() => { b.disabled = false; b.textContent = '↻ Kéo tin gần đây'; }, 3000); }
    };
    /* Đang có lượt chạy dở (vd mở lại hộp) thì hiện ngay tiến độ hiện tại. */
    try { const d = (await apiGet(API + '/dongbo-dienthoai')).data; if (d && d.buoc && d.buoc !== 'khong') veTienDoDongBo(d); } catch (e) { /* bỏ qua */ }
  }

  /* ============================== NHẮN NGƯỜI MỚI (danh bạ Zalo) ============================== */
  async function moDanhBa() {
    if (!tt || !tt.dangNoi) throw new Error('Chưa nối Zalo.');
    const m = openModal(`<h3>Nhắn cho người trong danh bạ Zalo</h3>
      <input type="text" id="zlDbTim" placeholder="Gõ tên hoặc số điện thoại…" autocomplete="off">
      <div id="zlDbKq" style="max-height:50vh;overflow:auto;margin-top:8px;"><div class="zl-cho">Gõ để tìm.</div></div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="zlDbDong">Đóng</button></div>`);
    m.querySelector('#zlDbDong').onclick = () => closeModal();
    const inp = m.querySelector('#zlDbTim'), kq = m.querySelector('#zlDbKq');
    let hen = null;
    const tim = async () => {
      const q = inp.value.trim();
      try {
        const l = (await apiGet(API + '/banbe?q=' + encodeURIComponent(q))).data || [];
        kq.innerHTML = l.length ? l.map(b => `<div class="zl-ht" data-uid="${esc(b.userId)}" data-ten="${esc(b.ten)}" data-tenzalo="${esc(b.tenZalo || '')}" data-anh="${esc(b.anh || '')}">
            ${avaHtml(b.anh, b.ten)}<div class="tt"><div class="ten">${esc(b.ten)}</div>${b.tenZalo && chuanTen(b.tenZalo) !== chuanTen(b.ten) ? `<div class="tz">Zalo: ${esc(b.tenZalo)}</div>` : ''}<div class="cuoi">${esc(b.sdt || '')}</div></div></div>`).join('')
          : '<div class="zl-cho">Không thấy ai khớp trong danh bạ Zalo.</div>';
        kq.querySelectorAll('.zl-ht').forEach(el => el.addEventListener('click', async () => {
          try {
            const r = (await apiPost(API + '/hoithoai/moi', { zaloUid: el.dataset.uid, ten: el.dataset.ten, tenZalo: el.dataset.tenzalo || null, anh: el.dataset.anh || null })).data;
            closeModal();
            if (!ds.some(x => x.ThreadID === r.ThreadID)) ds.unshift(r);
            veTrai(); moHoiThoai(r.ThreadID);
          } catch (e) { toast(e.message, 'error'); }
        }));
      } catch (e) { kq.innerHTML = `<div class="zl-cho" style="color:#c5221f;">${esc(e.message)}</div>`; }
    };
    inp.addEventListener('input', () => { clearTimeout(hen); hen = setTimeout(tim, 250); });
    inp.focus();
    tim();
  }

  /* ============================== GẮN KHÁCH (Zalo ↔ Danh mục khách hàng) ============================== */
  async function ganKhach() {
    /* v10.40: nhóm cũng gắn được (trước đây "|| ht.LaNhom" chặn ở đây ⇒ nhóm không bao giờ lên được đơn). */
    if (!ht) return;
    const tid = ht.ThreadID;
    /* v10.39: danh sách khách lấy qua /api/zalocanhan/khachhang (quyền KHOHANG) — trước đây gọi
       /api/danhmuc/khachhang (quyền DANHMUC) rồi nuốt lỗi ⇒ sale thấy ô chọn TRỐNG, tưởng chỉ admin gắn
       được (Nguyen 28/11). Nay lỗi thì NÓI, không nuốt. */
    let loiDs = null;
    const [goiY, dsKhach] = await Promise.all([
      apiGet(API + '/hoithoai/' + encodeURIComponent(tid) + '/goiykhach').then(r => r.data).catch(() => ({ goiY: [] })),
      apiGet(API + '/khachhang').then(r => r.data || []).catch(e => { loiDs = e.message; return []; })
    ]);
    const duocTao = !!(currentUser && (currentUser.isAdmin || (currentUser.permissions && currentUser.permissions.KHOHANG && currentUser.permissions.KHOHANG.canCreate)));
    const coFormDanhMuc = !!(currentUser && (currentUser.isAdmin || (currentUser.permissions && currentUser.permissions.DANHMUC && currentUser.permissions.DANHMUC.canCreate)))
      && window.ModuleDanhMuc && typeof window.ModuleDanhMuc.moFormKhachHang === 'function';
    const m = openModal(`<h3>Gắn ${ht.LaNhom ? 'nhóm' : 'hội thoại'} "${esc(ht.TenHienThi || tid)}" với khách hàng</h3>
      ${ht.LaNhom ? '<div class="empty-hint" style="text-align:left;">Nhóm gắn với <b>đúng một</b> khách hàng: đơn đặt, phiếu bán hàng và ảnh phiếu chốt trong nhóm này đều ghi cho khách đó. Dùng cho nhóm riêng với từng khách; nhóm nội bộ công ty thì đừng gắn.</div>' : ''}
      ${goiY.sdtZalo ? `<div class="empty-hint" style="text-align:left;">SĐT trên Zalo: <b>${esc(goiY.sdtZalo)}</b></div>` : ''}
      ${goiY.goiY && goiY.goiY.length ? `<div style="margin:6px 0;"><b>Gợi ý:</b> ${goiY.goiY.map(k => `<button type="button" class="btn small ${k.KhopSDT || k.QuaThanhVien ? '' : 'secondary'} zl-gy" data-id="${k.KhachHangID}">${esc(k.TenKhachHang)}${k.SDT ? ' · ' + esc(k.SDT) : ''}${k.KhopSDT ? ' ✓SĐT' : ''}${k.QuaThanhVien ? ' ✓thành viên nhóm' : ''}</button>`).join(' ')}</div>` : ''}
      <div class="form-row"><label>Chọn trong danh mục${loiDs ? ` <span style="color:#c5221f;font-weight:400;">— không tải được: ${esc(loiDs)}</span>` : ''}</label>
        <input type="text" id="zlKhTim" placeholder="Gõ tên / SĐT để lọc…" autocomplete="off">
        <select id="zlKhChon" size="8" style="width:100%;margin-top:4px;">${dsKhach.map(k => `<option value="${k.KhachHangID}">${esc(k.TenKhachHang)}${k.SDT ? ' · ' + esc(k.SDT) : ''}</option>`).join('')}</select></div>
      <div class="modal-actions">
        ${duocTao ? '<button type="button" class="btn secondary" id="zlKhMoi">+ Tạo khách mới từ Zalo</button>' : '<span style="font-size:12px;color:#5f6368;" title="Cần quyền KHOHANG › Thêm">Tạo khách mới: cần quyền Thêm ở Thẻ kho hàng hóa</span>'}
        ${ht.KhachHangID ? '<button type="button" class="btn danger" id="zlKhBo">Bỏ gắn</button>' : ''}
        <span style="flex:1;"></span>
        <button type="button" class="btn secondary" id="zlKhHuy">Huỷ</button>
        <button type="button" class="btn" id="zlKhLuu">Gắn</button></div>`);
    const sel = m.querySelector('#zlKhChon'), tim = m.querySelector('#zlKhTim');
    tim.addEventListener('input', () => {
      const q = chuanTen(tim.value);
      Array.from(sel.options).forEach(op => { op.hidden = !!q && !chuanTen(op.textContent).includes(q); });
    });
    const luu = async (id) => {
      const r = await apiPost(API + '/hoithoai/' + encodeURIComponent(tid) + '/khach', { khachHangId: id, sdtZalo: goiY.sdtZalo || null });
      /* v10.67: bỏ gắn ở nhóm mà NGƯỜI KHÁC đã gắn thì máy chủ trả `suyRa` — nhóm vẫn còn khách đó.
         Hiện lại đúng sự thật ngay (đừng để trống rồi tải lại thấy hiện nguyên) và nói rõ bằng toast. */
      const sr = r.suyRa || null;
      ht.KhachHangID = r.data ? r.data.KhachHangID : (sr ? sr.KhachHangID : null);
      ht.TenKhachHang = r.data ? r.data.TenKhachHang : (sr ? sr.TenKhachHang : null);
      ht.KhachSuyRa = !r.data && !!sr;
      ds.forEach(h => { if (h.ThreadID === tid) { h.KhachHangID = ht.KhachHangID; h.TenKhachHang = ht.TenKhachHang; h.KhachSuyRa = ht.KhachSuyRa; } });
      congNoTheoThread.delete(tid);   // v10.43: khách đổi ⇒ công nợ cũ vô nghĩa
      closeModal(); veTrai(); veGiua(); donCho = []; taiDonCho().then(vePhai).catch(() => {}); vePhai();
      taiCongNo(true);
      if (id) toast('Đã gắn khách ' + ht.TenKhachHang + '.', 'success');
      else toast(r.canhBao || 'Đã bỏ gắn.', r.canhBao ? 'error' : 'success');
    };
    m.querySelectorAll('.zl-gy').forEach(b => b.addEventListener('click', () => luu(Number(b.dataset.id)).catch(e => toast(e.message, 'error'))));
    m.querySelector('#zlKhHuy').onclick = () => closeModal();
    m.querySelector('#zlKhLuu').onclick = () => { if (!sel.value) { toast('Chưa chọn khách.', 'error'); return; } luu(Number(sel.value)).catch(e => toast(e.message, 'error')); };
    const bo = m.querySelector('#zlKhBo'); if (bo) bo.onclick = () => luu(0).catch(e => toast(e.message, 'error'));
    const nutMoi = m.querySelector('#zlKhMoi');
    if (nutMoi) nutMoi.onclick = async () => {
      closeModal();
      /* Có quyền DANHMUC thì mở ĐÚNG form đầy đủ của Danh mục (đủ MST, nhóm khách…); sale thường thì
         form gọn 5 ô, ghi qua /api/zalocanhan/khachhang — cùng bộ cột + kiểm trùng tên của Danh mục. */
      if (coFormDanhMuc) {
        await window.ModuleDanhMuc.moFormKhachHang(ht.TenHienThi || '', (k) => { if (k && k.KhachHangID) luu(Number(k.KhachHangID)).catch(e => toast(e.message, 'error')); });
        return;
      }
      taoKhachNhanh(ht.TenHienThi || '', goiY.sdtZalo || '', (k) => luu(Number(k.KhachHangID)).catch(e => toast(e.message, 'error')));
    };
  }
  /* v10.39: tạo khách gọn cho sale không có quyền DANHMUC — ghi qua bộ CRUD của Danh mục dưới quyền KHOHANG. */
  function taoKhachNhanh(tenGoiY, sdtGoiY, xong) {
    const m = openModal(`<h3>Tạo khách hàng mới từ Zalo</h3>
      <div class="form-row"><label>Tên khách hàng *</label><input type="text" id="zlKmTen" value="${esc(tenGoiY)}" maxlength="150"></div>
      <div class="form-row"><label>Số điện thoại</label><input type="text" id="zlKmSdt" value="${esc(sdtGoiY)}" maxlength="30"></div>
      <div class="form-row"><label>Địa chỉ</label><input type="text" id="zlKmDc" maxlength="255"></div>
      <div class="form-row"><label>Email</label><input type="text" id="zlKmEmail" maxlength="100"></div>
      <div class="form-row"><label>Ghi chú</label><input type="text" id="zlKmGc" maxlength="255"></div>
      <div class="empty-hint" style="text-align:left;">Thông tin hoá đơn (MST, địa chỉ hoá đơn), nhóm khách… bổ sung sau ở Danh mục › Khách hàng.</div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="zlKmHuy">Huỷ</button><button type="button" class="btn" id="zlKmLuu">Lưu & gắn</button></div>`);
    m.querySelector('#zlKmHuy').onclick = () => closeModal();
    m.querySelector('#zlKmLuu').onclick = async () => {
      const ten = m.querySelector('#zlKmTen').value.trim();
      if (!ten) { toast('Thiếu tên khách hàng.', 'error'); return; }
      const b = m.querySelector('#zlKmLuu'); b.disabled = true;
      try {
        const r = await apiPost(API + '/khachhang', {
          TenKhachHang: ten, SDT: m.querySelector('#zlKmSdt').value.trim() || null, DiaChi: m.querySelector('#zlKmDc').value.trim() || null,
          Email: m.querySelector('#zlKmEmail').value.trim() || null, GhiChu: m.querySelector('#zlKmGc').value.trim() || null
        });
        closeModal();
        if (r.data && r.data.KhachHangID) xong(r.data); else toast('Đã tạo nhưng máy chủ không trả mã khách — gắn lại bằng tay.', 'error');
      } catch (e) { b.disabled = false; toast(e.message, 'error'); }
    };
    m.querySelector('#zlKmTen').focus();
  }

  /* ============================== CỘT PHẢI: THẺ KHO + ĐƠN ĐẶT ============================== */
  async function taiHang(ep) {
    if (hang && !ep && Date.now() - hang.luc < 5 * 60e3) return hang;
    const d = (await apiGet('/api/khohang/items')).data;
    const maSet = new Set((d.tongHop || []).map(h => String(h.MaHang || '').toUpperCase()).filter(Boolean));
    hang = { tongHop: d.tongHop || [], chiTiet: d.chiTiet || [], luc: Date.now(), maSet };
    return hang;
  }
  function mauCua(maHangId) { return (hang ? hang.chiTiet : []).filter(c => String(c.MaHangID) === String(maHangId)); }
  function khaDungCua(c) { return (Number(c.TonCai) || 0) - (Number(c.DangGiu) || 0); }
  function dvtCua(h) {
    const co = h.DonViCoBan || 'Cái', qd = h.DonViQuyDoi, hs = Number(h.LoaiRi) || 1;
    const l = [{ v: co, n: co }];
    if (qd && qd !== co && hs > 1) l.push({ v: qd, n: qd + ' (1 ' + qd + ' = ' + hs + ' ' + co + ')' });
    return l;
  }
  function chonHangTheoMa(ma) {
    if (!hang) return;
    const h = hang.tongHop.find(x => String(x.MaHang || '').toUpperCase() === String(ma || '').toUpperCase());
    if (!h) { toast('Không có mã ' + ma + ' trong thẻ kho.', 'error'); return; }
    hangChon = h; vePhai();
    const inp = document.getElementById('zlTimHang'); if (inp) inp.value = h.MaHang;
  }

  /* v10.43 (Nguyen 1/12: "Thêm công nợ hiện tại ở bên cạnh khách hàng"): phải thu của khách đã gắn, từ ĐÚNG sổ
     công nợ (GET /hoithoai/:tid/congno → congno.js soChiTietKH). Cache 2 phút theo hội thoại; tải lại khi mở hội
     thoại, gắn/đổi khách, lập phiếu BH từ đây, hoặc bấm ↻. Vẽ vào MỌI chỗ có #zlCongNo (đầu cuộc chat + cột phải)
     để không phải vẽ lại cả cột. Lỗi thì nói ngay tại chỗ, không nuốt. */
  function chuCongNo(d) {
    if (!d) return '<span style="color:#9aa0a6;">—</span>';
    const n = Number(d.conNo) || 0;
    const mau = n > 0 ? '#c0392b' : (n < 0 ? '#137333' : '#5f6368');
    const tip = `Bán ${fmtTien(d.ban)} + điều chỉnh ${fmtTien(d.dieuChinh)} − đã thu ${fmtTien(d.daThu)} − hàng trả lại ${fmtTien(d.traLai)} · ${d.soChungTu} chứng từ${d.lanCuoi ? ' · gần nhất ' + ngayChuoi(d.lanCuoi) : ''}`;
    return `<b style="color:${mau};" title="${esc(tip)}">${fmtTien(n)} đ</b>${n < 0 ? ' <small style="color:#137333;">(khách trả dư)</small>' : ''}`;
  }
  function veCongNo(tid, html) {
    if (!ht || ht.ThreadID !== tid) return;
    document.querySelectorAll('.zl-congno').forEach(o => { o.innerHTML = html; });
  }
  async function taiCongNo(ep) {
    if (!ht || !tenKhachCua(ht)) return;
    const tid = ht.ThreadID;
    const c = congNoTheoThread.get(tid);
    if (!ep && c && Date.now() - c.luc < 2 * 60e3) { veCongNo(tid, chuCongNo(c.d)); return; }
    veCongNo(tid, '<span style="color:#9aa0a6;">đang tính…</span>');
    try {
      const d = (await apiGet(API + '/hoithoai/' + encodeURIComponent(tid) + '/congno')).data;
      congNoTheoThread.set(tid, { luc: Date.now(), d });
      veCongNo(tid, chuCongNo(d));
    } catch (e) { veCongNo(tid, `<span style="color:#c5221f;" title="${esc(e.message)}">không tải được</span>`); }
  }
  function khungCongNo(kieu) {   // kieu: 'dau' (đầu chat, một dòng) | 'phai' (cột phải)
    if (!ht || !tenKhachCua(ht)) return '';
    const c = congNoTheoThread.get(ht.ThreadID);
    const than = `<span class="zl-congno">${c ? chuCongNo(c.d) : '<span style="color:#9aa0a6;">đang tính…</span>'}</span> <a href="#" class="zl-congno-lai" title="Tính lại công nợ" style="font-size:12px;text-decoration:none;">↻</a>`;
    return kieu === 'dau' ? ` · 💰 Nợ: ${than} · <a href="#" class="zl-congno-gui" style="font-size:12px;" title="Chụp ảnh sổ công nợ (tổng hợp / chi tiết, đến ngày) gửi thẳng cho khách qua Zalo">📸 gửi ảnh công nợ</a>` : `<div style="font-size:13px;margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">💰 Công nợ hiện tại: ${than}
      <span style="flex:1;"></span><button type="button" class="btn small secondary zl-congno-gui" title="Chụp ảnh sổ công nợ (tổng hợp / chi tiết, đến ngày) và gửi thẳng cho khách qua Zalo">📸 Gửi ảnh công nợ</button></div>`;
  }
  function ganCongNoLai(o) {
    o.querySelectorAll('.zl-congno-lai').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); taiCongNo(true); }));
    o.querySelectorAll('.zl-congno-gui').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); moGuiCongNo(); }));
  }
  /* v10.43 (Nguyen 1/12: "Từ hộp thoại Zalo có chỗ xuất file công nợ đến ngày. Lựa chọn chi tiết hay tổng hợp rồi gửi
     file luôn không phải lưu ra"): hộp chọn đến ngày + kiểu + lời nhắn → máy chủ dựng Excel (congno.js) và gửi thẳng
     vào hội thoại; có thêm nút tải về xem trước (không bắt buộc). */
  /* ================================================================================================
     v11.05 — ẢNH CÔNG NỢ = CHỤP ĐÚNG BẢNG CỦA MÀN CÔNG NỢ, KHÔNG DỰNG LẠI.

     Nguyen 21/12/2026: *"ảnh phiếu bán hàng có sẵn rồi sao phải dựng lại ảnh cno. dùng chức năng
     chụp màn hình bảng thể hiện công nợ rồi gửi"*.

     🔴 ĐÚNG. v10.96 dựng một bảng HTML THỨ HAI ngay tại đây (~70 dòng) trong khi màn Công nợ đã có
     bảng của nó. Hậu quả lộ ra trong vòng một ngày: màn tô nền vàng dòng gửi mẫu + có câu chú
     thích, bảng kia thì không — phải đi vá riêng ở v11.04. Nay bỏ hẳn, đi đúng đường mà ẢNH PHIẾU
     BÁN HÀNG vẫn đi: gọi hàm dựng của phân hệ sở hữu nó rồi chụp.
         ảnh phiếu BH : ModuleKhoHang.htmlPhieuBanHangDayDu() → guiAnhTuHtml()
         ảnh công nợ  : ModuleCongNo.bangCongNoHtml()        → guiAnhTuHtml()

     Máy còn bản module.congno.js cũ (chưa export) ⇒ nói THẲNG phải copy lại file nào, không dựng
     tạm một bảng khác — dựng tạm là lại đẻ ra đúng cái vừa bỏ (§0.1-4 + §0.2).
     ================================================================================================ */
  function htmlCongNoKhach(d) {
    const mcn = window.ModuleCongNo;
    if (!mcn || typeof mcn.bangCongNoHtml !== 'function') {
      throw new Error('module.congno.js chưa có bangCongNoHtml — copy lại frontend\\js\\module.congno.js (v11.05) rồi Ctrl+F5.');
    }
    return mcn.bangCongNoHtml(d, d.ten, { choAnh: true });
  }

  /* v11.59 (Nguyen 25/12/2026: "gửi công nợ cho khách thêm chọn thời gian từ ngày đến ngày xong mới bấm chụp ảnh gửi"):
     hộp có TỪ NGÀY + ĐẾN NGÀY, bảng XEM TRƯỚC ngay trong hộp = đúng HTML sẽ chụp (ModuleCongNo.bangCongNoHtml), rồi mới 📸 Chụp ảnh gửi.
     Số theo kỳ (dư đầu kỳ / phát sinh trong kỳ / dư cuối kỳ / còn nợ hiện tại) do soChiTietKH → catTheoKy (v8.87) cắt ở MÁY CHỦ qua
     GET …/congno/du-lieu?tuNgay=&denNgay= — màn này không cắt, không cộng. Gửi dùng ĐÚNG số liệu đang xem (không lấy lại): đổi ngày là
     bảng tải lại và nút gửi khoá cho tới khi có bảng mới. kyGuiCongNo là hàm THUẦN (bộ kiểm chạy thật). */
  function kyGuiCongNo(tu, den, homNay) {
    const hl = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
    const d = hl(den) ? String(den) : String(homNay || '');
    const t = hl(tu) ? String(tu) : '';
    if (t && t > d) return { loi: 'Từ ngày phải nhỏ hơn hoặc bằng đến ngày.' };
    if (homNay && d > homNay) return { loi: 'Đến ngày không được sau hôm nay.' };
    return { tu: t, den: d };
  }
  function moGuiCongNo() {
    if (!ht || !tenKhachCua(ht)) { toast('Gắn khách hàng cho hội thoại này trước.', 'error'); return; }
    const hThread = ht;
    const d0 = new Date(); const pad = (n) => String(n).padStart(2, '0');
    const homNay = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
    const kh = tenKhachCua(ht);
    const ddmmyyyy = (s) => { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return x ? `${x[3]}/${x[2]}/${x[1]}` : ''; };
    const m = openModal(`<h3>📊 Gửi ảnh công nợ — ${esc(kh)}</h3>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
        <label style="display:flex;flex-direction:column;font-size:12.5px;">Từ ngày<input type="date" id="zlCnTu" value="" max="${homNay}"></label>
        <label style="display:flex;flex-direction:column;font-size:12.5px;">Đến ngày<input type="date" id="zlCnDen" value="${homNay}" max="${homNay}"></label>
        <button type="button" class="btn small secondary" id="zlCnXemLai" title="Tải lại bảng theo kỳ đang chọn">👁️ Xem</button>
      </div>
      <div class="empty-hint" style="text-align:left;margin:4px 0;">Để trống <b>Từ ngày</b> = từ đầu. Chọn kỳ thì ảnh có <b>dư đầu kỳ</b>, phát sinh trong kỳ, <b>dư cuối kỳ</b> và còn nợ hiện tại — đúng bảng sổ công nợ của phân hệ Công nợ. Xem bảng dưới đây rồi mới bấm chụp gửi.</div>
      <div id="zlCnXem" style="margin:6px 0 10px;border:1px solid #dadce0;border-radius:8px;overflow:auto;max-height:46vh;background:#fff;padding:8px;"><span style="color:#9aa0a6;">đang tải bảng…</span></div>
      <div class="form-row"><label>Lời nhắn gửi kèm</label><textarea id="zlCnChu" style="width:100%;min-height:70px;"></textarea></div>
      <div class="form-row"><label>Kiểu file Excel <span style="font-weight:400;color:#5f6368;">(chỉ cho nút ⬇️ tải về; file tính <b>đến ngày</b>, không theo kỳ)</span></label>
        <label style="font-weight:normal;display:inline-block;margin-right:12px;"><input type="radio" name="zlCnKieu" value="tonghop" checked> Tổng hợp</label>
        <label style="font-weight:normal;display:inline-block;"><input type="radio" name="zlCnKieu" value="chitiet"> Chi tiết</label></div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="zlCnHuy">Đóng</button>
        <a class="btn secondary" id="zlCnTai" href="#" target="_blank" rel="noopener" title="Tải file Excel về máy để xem (không gửi cho khách)">⬇️ Tải Excel (mình xem)</a>
        <span style="flex:1;"></span>
        <button type="button" class="btn" id="zlCnGui" disabled>📸 Chụp ảnh gửi</button></div>`, { rong: true });
    const oTu = m.querySelector('#zlCnTu'), oDen = m.querySelector('#zlCnDen'), oXem = m.querySelector('#zlCnXem');
    const oChu = m.querySelector('#zlCnChu'), aTai = m.querySelector('#zlCnTai'), bGui = m.querySelector('#zlCnGui');
    const kieu = () => (m.querySelector('input[name="zlCnKieu"]:checked') || {}).value || 'tonghop';
    let d = null, chuTuSoan = false, dangTai = 0;
    oChu.addEventListener('input', () => { chuTuSoan = true; });
    const capNhatExcel = () => {
      const ky = kyGuiCongNo(oTu.value, oDen.value, homNay);
      aTai.href = API + '/hoithoai/' + encodeURIComponent(hThread.ThreadID) + '/congno/excel?denNgay=' + encodeURIComponent(ky.den || oDen.value || homNay) + '&kieu=' + kieu();
    };
    async function taiXem() {
      d = null; bGui.disabled = true;
      const ky = kyGuiCongNo(oTu.value, oDen.value, homNay);
      if (ky.loi) { oXem.innerHTML = `<span style="color:#c5221f;">${esc(ky.loi)}</span>`; return; }
      const lan = ++dangTai;
      oXem.innerHTML = '<span style="color:#9aa0a6;">đang tải bảng…</span>';
      try {
        const kq = (await apiGet(API + '/hoithoai/' + encodeURIComponent(hThread.ThreadID)
          + '/congno/du-lieu?tuNgay=' + encodeURIComponent(ky.tu) + '&denNgay=' + encodeURIComponent(ky.den) + '&kieu=' + kieu())).data;
        if (lan !== dangTai) return;   // người dùng đã đổi ngày trong lúc chờ — bỏ kết quả cũ
        if (!kq) throw new Error('Không lấy được số liệu công nợ của khách này.');
        d = kq;
        oXem.innerHTML = htmlCongNoKhach(d);
        if (!chuTuSoan) oChu.value = ky.tu
          ? `Em gửi anh/chị sổ công nợ từ ngày ${ddmmyyyy(ky.tu)} đến ngày ${ddmmyyyy(ky.den)}: dư đầu kỳ ${fmtTien(d.duDauKy)} đ, dư cuối kỳ ${fmtTien(d.duCuoiKy)} đ. Anh/chị kiểm tra giúp em ạ.`
          : `Em gửi anh/chị sổ công nợ tính đến ngày ${ddmmyyyy(ky.den)}: còn nợ ${fmtTien(d.duCuoiKy)} đ. Anh/chị kiểm tra giúp em ạ.`;
        bGui.disabled = false;
      } catch (e) { if (lan === dangTai) oXem.innerHTML = `<span style="color:#c5221f;">${esc(e.message)}</span>`; }
    }
    [oTu, oDen].forEach(o => o.addEventListener('change', () => { capNhatExcel(); taiXem(); }));
    m.querySelectorAll('input[name="zlCnKieu"]').forEach(r => r.addEventListener('change', capNhatExcel));
    m.querySelector('#zlCnXemLai').onclick = () => taiXem();
    m.querySelector('#zlCnHuy').onclick = () => closeModal();
    capNhatExcel();
    taiXem();
    /* Gửi ĐÚNG số liệu đang xem — đường đi y hệt ảnh phiếu bán hàng: HTML của ModuleCongNo → guiAnhTuHtml() chụp và gửi. */
    bGui.onclick = async () => {
      if (!d) { toast('Chưa có bảng để chụp — chọn kỳ rồi bấm 👁️ Xem.', 'error'); return; }
      if (ht !== hThread) { toast('Đã chuyển sang hội thoại khác — không gửi.', 'error'); return; }
      bGui.disabled = true; bGui.textContent = 'Đang dựng ảnh và gửi…';
      try {
        const tenFile = 'SoCongNo_' + boDau(String(d.ten || '')).replace(/[^\w]+/g, '_')
          + (d.tuNgay ? '_' + String(d.tuNgay).replace(/-/g, '') : '') + '_' + String(d.denNgay || homNay).replace(/-/g, '') + '.png';
        await guiAnhTuHtml(htmlCongNoKhach(d), tenFile, oChu.value.trim());
        closeModal();
        toast(`Đã gửi ảnh công nợ cho khách — ${d.tuNgay ? 'dư cuối kỳ ' : 'còn nợ đến '}${ddmmyyyy(d.denNgay || homNay)}: ${fmtTien(d.duCuoiKy)} đ (${d.soChungTu || 0} chứng từ).`, 'success');
        doiXem('chat');
      } catch (e) { bGui.disabled = false; bGui.textContent = '📸 Chụp ảnh gửi'; toast(e.message, 'error'); }
    };
  }

  async function taiDonCho() {
    donCho = [];
    const kh = tenKhachCua(ht);
    if (!kh) return;
    try {
      const l = (await apiGet('/api/banhang/donchoxuat')).data || [];
      const k = chuanTen(kh);
      donCho = l.filter(d => chuanTen(d.TenKhachDanhMuc || d.TenKhach) === k);
    } catch (e) { donCho = []; }
  }

  /* v10.44: quyền chức năng Nhập lại (KHOHANG/nhaplai) — quyền của TAB Zalo không phải quyền của chức năng này. */
  function permNhapLai() {
    if (!currentUser) return {};
    if (currentUser.isAdmin) return { canView: true, canCreate: true, canEdit: true, canDelete: true };
    return effectivePerm(currentUser, 'KHOHANG', 'nhaplai', (currentUser.permissions && currentUser.permissions.KHOHANG) || {});
  }
  /* v10.44: "gọi NGUYÊN luồng phiếu nhập lại" — không viết form thứ hai: ModuleNhapLai.moPhieuNhapLaiTuZalo(tenKhach, sauKhiLuu)
     mở đúng openForm() với khách chọn sẵn; lưu xong (phiếu đã ghi tồn + trừ công nợ ở backend nhaplai.js) thì đọc lại phiếu,
     dựng ảnh từ HTML bản in (htmlPhieuNhapLaiDayDu) và gửi vào hội thoại, rồi tính lại công nợ hiện tại. */
  async function moNhapLaiTuZalo() {
    if (!ht) throw new Error('Chọn hội thoại trước.');
    const kh = tenKhachCua(ht);
    if (!kh) throw new Error('Gắn khách hàng cho hội thoại này trước.');
    const mn = window.ModuleNhapLai;
    if (!mn || typeof mn.moPhieuNhapLaiTuZalo !== 'function' || typeof mn.htmlPhieuNhapLaiDayDu !== 'function') throw new Error('module.nhaplai.js chưa có moPhieuNhapLaiTuZalo — copy bản ?v=10.44 (cả index.html và m.html).');
    const hThread = ht;
    await mn.moPhieuNhapLaiTuZalo(kh, async (kq) => {
      try {
        const id = kq && kq.phieuNLID;
        if (!id) throw new Error('không có mã phiếu trả về');
        if (ht !== hThread) { toast('Phiếu nhập lại ' + (kq.soPhieu || '') + ' đã lưu — nhưng bạn đã chuyển hội thoại nên KHÔNG gửi ảnh. Mở lại hội thoại cũ để gửi tay.', 'error', 9000); return; }
        const d = (await apiGet('/api/nhaplai/phieu/' + id)).data;
        const h = d.header, ct = d.chiTiet || [];
        const { than } = mn.htmlPhieuNhapLaiDayDu(h, ct);
        await guiAnhTuHtml(than, 'PhieuNhapLai_' + String(h.SoPhieu || id).replace(/[^\w\-]+/g, '_') + '.png',
          'Phiếu nhập lại hàng (khách trả) số ' + (h.SoPhieu || '') + (h.TongThanhToan != null ? ' — trừ công nợ ' + fmtTien(h.TongThanhToan) + ' đ' : ''));
        toast('Đã gửi ảnh phiếu nhập lại ' + (h.SoPhieu || '') + ' cho khách.', 'success');
        congNoTheoThread.delete(hThread.ThreadID);
        taiCongNo(true);
        doiXem('chat');
      } catch (e) {
        toast('Phiếu nhập lại ĐÃ LƯU, nhưng không gửi được ảnh: ' + e.message + ' — mở Thẻ kho › Nhập lại để xem/in phiếu.', 'error', 10000);
      }
    });
  }

  function vePhai() {
    const o = document.getElementById('zlPhai'); if (!o) return;
    if (!tt || !tt.dangNoi) { o.innerHTML = '<div class="zl-cho">Nối Zalo để tra tồn và lên đơn ngay trong cuộc chat.</div>'; return; }
    const kh = tenKhachCua(ht);
    /* v10.44 (Nguyen 1/12: "thêm chức năng phiếu nhập lại, gọi nguyên luồng phiếu nhập lại, khi xong gửi ảnh cho khách"):
       nút mở ĐÚNG form của module.nhaplai.js (khách điền sẵn), lưu xong tự dựng ảnh phiếu gửi vào hội thoại. Không có
       quyền nhập lại thì nút vẫn hiện nhưng khoá và nói lý do (không giấu). */
    const pNL = permNhapLai();
    const nutNhapLai = kh ? `<button type="button" class="btn small secondary" id="zlNhapLai" style="margin-top:6px;width:100%;" ${pNL.canCreate ? '' : 'disabled'} title="${pNL.canCreate ? 'Lập phiếu nhập lại hàng khách trả (đúng form Thẻ kho › Nhập lại), lưu xong gửi ảnh phiếu cho khách' : 'Bạn chưa có quyền Thêm ở chức năng Nhập lại (KHOHANG/nhaplai) — Admin cấp trong Phân quyền'}">↩️ Nhập lại hàng (khách trả) → gửi ảnh phiếu</button>` : '';
    const khoiKhach = `<div class="zl-khoi"><h4>🏷️ Khách hàng <span class="sp"></span>${ht ? `<a href="#" id="zlPhaiGan" style="font-size:12px;font-weight:400;">${kh ? 'đổi' : 'gắn'}</a>` : ''}</h4>
      ${!ht ? '<div style="font-size:13px;color:#5f6368;">Chọn hội thoại trước.</div>'
        : kh ? `<div style="font-size:14px;"><b>${esc(kh)}</b>${ht.SDTKhach ? ' · ' + esc(ht.SDTKhach) : ''}</div>${khungCongNo('phai')}${nutNhapLai}`
        : `<div style="font-size:13px;color:#b06000;">Chưa gắn khách — cần gắn mới lên được đơn đặt${ht.LaNhom ? ' (nhóm cũng gắn được, từ v10.40)' : ''}.</div>`}</div>`;
    const khoiTra = `<div class="zl-khoi"><h4>🔎 Tra thẻ kho <span class="sp"></span><a href="#" id="zlTaiLai" style="font-size:12px;font-weight:400;" title="Tải lại tồn kho">↻</a></h4>
      <div class="zl-timhang"><input type="text" id="zlTimHang" placeholder="Gõ mã hàng / tên hàng…" autocomplete="off" value="${esc(hangChon ? hangChon.MaHang : '')}"><div class="zl-goiy" id="zlGoiY" style="display:none;"></div></div>
      <div id="zlMau" style="margin-top:6px;">${hangChon ? mauHtml(hangChon) : (hang ? '<div style="font-size:12px;color:#5f6368;">Gõ mã hàng để xem khả dụng từng màu.</div>' : '<div style="font-size:12px;color:#5f6368;">Đang tải thẻ kho…</div>')}</div></div>`;
    const tongGio = gio.length;
    const khoiGio = `<div class="zl-khoi"><h4>🧾 Đơn đặt đang gom <span class="sp"></span>${tongGio ? `<a href="#" id="zlXoaGio" style="font-size:12px;font-weight:400;">xoá hết</a>` : ''}</h4>
      <div class="zl-gio">${tongGio ? gio.map((g, i) => `<div class="d"><div class="n"><b>${esc(g.maHang)}</b> ${esc(g.tenMau)}<br><small>${esc(g.tenHang)}</small></div>
          <div><b>${g.soLuong}</b> ${esc(g.donVi)}</div><button type="button" class="btn small danger zl-bo" data-i="${i}" title="Bỏ dòng">✕</button></div>`).join('')
        : '<div style="font-size:12px;color:#5f6368;">Chưa có dòng nào. Chọn màu + số lượng ở trên rồi bấm Thêm.</div>'}</div>
      <button type="button" class="btn" id="zlGuiDon" style="width:100%;margin-top:8px;" ${tongGio && kh && perm.canCreate ? '' : 'disabled'}>📤 Gửi sang đơn đặt của khách${kh ? '' : ' (gắn khách trước)'}</button></div>`;
    const khoiCho = `<div class="zl-khoi"><h4>📋 Đơn chờ xuất của khách${kh ? ' (' + donCho.length + ')' : ''}</h4>
      ${!kh ? '<div style="font-size:12px;color:#5f6368;">Gắn khách để xem.</div>'
        : donCho.length ? `<div class="zl-gio">${donCho.map(d => `<div class="d"><div class="n"><b>${esc(d.MaHang)}</b> ${esc(d.TenMau || '')}<br><small>#${d.DonID} · ${esc(ngayChuoi(d.ThoiGian))}</small></div><div><b>${Number(d.SoLuongDat)}</b> ${esc(d.DonVi || '')}</div></div>`).join('')}</div>`
        : '<div style="font-size:12px;color:#5f6368;">Không có đơn nào đang chờ.</div>'}
      <button type="button" class="btn secondary" id="zlKetThuc" style="width:100%;margin-top:8px;" ${kh && donCho.length ? '' : 'disabled'} title="Mở phiếu bán hàng với khách điền sẵn, lấy các đơn chờ xuất; lưu phiếu xong tự gửi ảnh phiếu vào hội thoại này">🧾 Lên phiếu bán hàng</button></div>`;
    o.innerHTML = khoiKhach + khoiTra + khoiGio + khoiCho;

    const g1 = o.querySelector('#zlPhaiGan'); if (g1) g1.addEventListener('click', (e) => { e.preventDefault(); ganKhach().catch(err => toast(err.message, 'error')); });
    ganCongNoLai(o);   // v10.43
    const nl = o.querySelector('#zlNhapLai'); if (nl) nl.addEventListener('click', () => moNhapLaiTuZalo().catch(err => toast(err.message, 'error')));   // v10.44
    o.querySelector('#zlTaiLai').addEventListener('click', (e) => { e.preventDefault(); taiHang(true).then(() => { toast('Đã tải lại tồn kho.', 'success'); vePhai(); }).catch(err => toast(err.message, 'error')); });
    ganTimHang(o);
    ganMau(o);
    o.querySelectorAll('.zl-bo').forEach(b => b.addEventListener('click', () => { gio.splice(Number(b.dataset.i), 1); vePhai(); }));
    const xg = o.querySelector('#zlXoaGio'); if (xg) xg.addEventListener('click', (e) => { e.preventDefault(); gio = []; vePhai(); });
    o.querySelector('#zlGuiDon').addEventListener('click', () => guiDonDat().catch(err => toast(err.message, 'error')));
    o.querySelector('#zlKetThuc').addEventListener('click', () => ketThucDon().catch(err => toast(err.message, 'error')));
    if (!hang) taiHang().then(() => vePhai()).catch(err => { const m = document.getElementById('zlMau'); if (m) m.innerHTML = `<div style="color:#c5221f;font-size:12px;">Không tải được thẻ kho: ${esc(err.message)}</div>`; });
  }

  function mauHtml(h) {
    const l = mauCua(h.MaHangID);
    const dvt = dvtCua(h);
    if (!l.length) return `<div style="font-size:12px;color:#5f6368;"><b>${esc(h.MaHang)}</b> — ${esc(h.TenHang || '')}<br>Chưa có màu nào trong thẻ kho.</div>`;
    return `<div style="font-size:12px;margin-bottom:4px;">${h.AnhDaiDien ? `<img src="${esc(anhNho(h.AnhDaiDien, 80))}" style="width:36px;height:36px;object-fit:cover;border-radius:4px;vertical-align:middle;margin-right:6px;">` : ''}<b>${esc(h.MaHang)}</b> — ${esc(h.TenHang || '')} <small>(ĐVT: ${esc(h.DonViCoBan || 'Cái')}${Number(h.LoaiRi) > 1 && h.DonViQuyDoi ? ', 1 ' + esc(h.DonViQuyDoi) + ' = ' + Number(h.LoaiRi) + ' ' + esc(h.DonViCoBan || 'Cái') : ''})</small></div>
      <table class="zl-mau"><thead><tr><th>Màu</th><th>Khả dụng</th><th>SL</th><th>ĐVT</th><th></th></tr></thead><tbody>
      ${l.map(c => { const kd = khaDungCua(c); return `<tr class="${kd <= 0 ? 'het' : ''}" data-ms="${c.MauSacID}">
          <td>${c.LinkAnh ? `<img src="${esc(anhNho(c.LinkAnh, 80))}" style="width:22px;height:22px;object-fit:cover;border-radius:3px;vertical-align:middle;margin-right:4px;">` : ''}${esc(c.TenMau)}</td>
          <td style="text-align:right;"><b>${kd}</b> ${esc(h.DonViCoBan || 'Cái')}</td>
          <td><input type="number" class="zl-sl" min="1" step="1" value="1" ${kd <= 0 ? 'disabled' : ''}></td>
          <td><select class="zl-dvt" ${kd <= 0 ? 'disabled' : ''}>${dvt.map(d => `<option value="${esc(d.v)}">${esc(d.n)}</option>`).join('')}</select></td>
          <td><button type="button" class="btn small zl-them" ${kd <= 0 ? 'disabled' : ''}>＋</button></td></tr>`; }).join('')}
      </tbody></table>`;
  }
  function ganTimHang(o) {
    const inp = o.querySelector('#zlTimHang'), gy = o.querySelector('#zlGoiY');
    if (!inp || !gy) return;
    let hen = null;
    const ve = () => {
      if (!hang) return;
      const q = chuanTen(inp.value);
      if (!q) { gy.style.display = 'none'; return; }
      const l = hang.tongHop.filter(h => !h.AnTheKho && (chuanTen(h.MaHang).includes(q) || chuanTen(h.TenHang).includes(q)))
        .sort((a, b) => (chuanTen(a.MaHang).startsWith(q) ? 0 : 1) - (chuanTen(b.MaHang).startsWith(q) ? 0 : 1)).slice(0, 12);
      if (!l.length) { gy.innerHTML = '<div class="het">Không có mã nào khớp.</div>'; gy.style.display = ''; return; }
      /* v10.37 (Nguyen): "khi đánh mã hiện list rõ từng màu số lượng còn" — mỗi gợi ý kèm dải màu + khả
         dụng (TonCai − DangGiu, đơn vị chính). Màu hết thì gạch xám. Bấm vào vẫn mở bảng màu để chọn SL. */
      gy.innerHTML = l.map(h => {
        const kd = Number(h.TonKhaDungThuc != null ? h.TonKhaDungThuc : h.TonKhaDung) || 0;
        const dv = esc(h.DonViCoBan || 'Cái');
        const mau = mauCua(h.MaHangID).map(c => { const k = khaDungCua(c); return `<span class="zl-gm${k <= 0 ? ' het' : ''}">${esc(c.TenMau)} <b>${k}</b></span>`; }).join('');
        return `<div class="${kd <= 0 ? 'het' : ''}" data-id="${h.MaHangID}">
          <div class="zl-gy-1">${h.AnhDaiDien ? `<img src="${esc(anhNho(h.AnhDaiDien, 80))}" alt="">` : ''}<b>${esc(h.MaHang)}</b> <span class="tenh">${esc(h.TenHang || '')}</span><small>${kd} ${dv}</small></div>
          <div class="zl-gy-mau">${mau || '<i style="color:#9aa0a6;font-size:11px;">chưa có màu trong thẻ kho</i>'}</div></div>`;
      }).join('');
      gy.style.display = '';
      gy.querySelectorAll('[data-id]').forEach(d => d.addEventListener('mousedown', (e) => { e.preventDefault(); hangChon = hang.tongHop.find(h => String(h.MaHangID) === d.dataset.id) || null; gy.style.display = 'none'; vePhai(); }));
    };
    inp.addEventListener('input', () => { clearTimeout(hen); hen = setTimeout(ve, 120); });
    inp.addEventListener('focus', ve);
    inp.addEventListener('blur', () => setTimeout(() => { gy.style.display = 'none'; }, 150));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const d = gy.querySelector('[data-id]'); if (d) { hangChon = hang.tongHop.find(h => String(h.MaHangID) === d.dataset.id) || null; gy.style.display = 'none'; vePhai(); } } });
  }
  function ganMau(o) {
    o.querySelectorAll('.zl-them').forEach(b => b.addEventListener('click', () => {
      const tr = b.closest('tr'); if (!tr || !hangChon) return;
      const c = mauCua(hangChon.MaHangID).find(x => String(x.MauSacID) === tr.dataset.ms); if (!c) return;
      const sl = Number(tr.querySelector('.zl-sl').value) || 0;
      const dv = tr.querySelector('.zl-dvt').value;
      if (sl <= 0) { toast('Số lượng phải > 0.', 'error'); return; }
      const kd = khaDungCua(c);
      const hs = Number(hangChon.LoaiRi) || 1;
      const slChinh = (dv !== (hangChon.DonViCoBan || 'Cái') && hs > 1) ? sl * hs : sl;
      if (slChinh > kd) toast(`⚠️ Đặt ${slChinh} ${hangChon.DonViCoBan || 'Cái'} nhưng khả dụng chỉ ${kd} — máy chủ sẽ chặn khi gửi.`, 'error');
      const cu = gio.find(g => String(g.maHangId) === String(hangChon.MaHangID) && String(g.mauSacId) === String(c.MauSacID) && g.donVi === dv);
      if (cu) cu.soLuong += sl;
      else gio.push({ maHangId: hangChon.MaHangID, maHang: hangChon.MaHang, tenHang: hangChon.TenHang, mauSacId: c.MauSacID, tenMau: c.TenMau, soLuong: sl, donVi: dv });
      vePhai();
    }));
  }

  /* ---- Gửi sang ĐƠN ĐẶT của khách (POST /api/khohang/orders — đúng route cũ) rồi báo khách qua Zalo ---- */
  async function guiDonDat() {
    const kh = tenKhachCua(ht);
    if (!kh) throw new Error('Gắn khách hàng cho hội thoại này trước.');
    if (!gio.length) throw new Error('Chưa có dòng nào.');
    const nut = document.getElementById('zlGuiDon'); if (nut) { nut.disabled = true; nut.textContent = 'Đang lên đơn…'; }
    let r;
    try {
      r = await apiPost('/api/khohang/orders', {
        tenKhach: kh, nguonDat: 'Zalo',
        items: gio.map(g => ({ maHangId: g.maHangId, mauSacId: g.mauSacId, soLuong: g.soLuong, donVi: g.donVi }))
      });
    } catch (e) {
      if (nut) { nut.disabled = false; nut.textContent = '📤 Gửi sang đơn đặt của khách'; }
      throw e;
    }
    const ids = (r && r.donIDs) || [];
    gio = [];
    toast('Đã lên đơn đặt cho ' + kh + (ids.length ? ' (#' + ids.join(', #') + ')' : '') + ' — hàng được giữ.', 'success');
    taiHang(true).catch(() => {});
    await taiDonCho(); vePhai();
    /* v11.53: KHÔNG nhắn gì cho khách ở bước này (Nguyen: "nhắn tin xác nhận bỏ đi ko cần") — khách nhận ảnh phiếu khi lập phiếu. */
  }
  /* ---- Lên phiếu bán hàng → mở ĐÚNG phiếu bán hàng có sẵn (ModuleKhoHang.moPhieuTuDon); lưu xong tự gửi ảnh phiếu ---- */
  async function ketThucDon() {
    const kh = tenKhachCua(ht);
    if (!kh) throw new Error('Gắn khách hàng trước.');
    const mk = window.ModuleKhoHang;
    if (!mk || typeof mk.moPhieuTuDon !== 'function') throw new Error('module.khohang.js chưa có moPhieuTuDon — copy bản ?v=10.36.');
    const hThread = ht;
    await mk.moPhieuTuDon(kh, (kq) => {
      taiHang(true).catch(() => {});
      donCho = []; taiDonCho().then(vePhai).catch(() => {});
      if (hThread && ht === hThread) taiCongNo(true);   // v10.43: phiếu BH vừa lập ⇒ nợ tăng ngay
      /* v11.53 (Nguyen 24/12: "chỉ gửi ảnh phiếu bán hàng khi lập phiếu"): lưu phiếu xong gửi THẲNG ảnh phiếu bằng đúng đường
         của nút 🖼️ ở #SốPhiếu (guiAnhPhieu → guiAnhTuHtml → guiTepLenHoiThoai), không hộp soạn chữ, không ô tích. Phiếu đã lưu
         rồi mới tới đây nên gửi hỏng chỉ mất ảnh — nói rõ cách gửi lại tay (gõ #SốPhiếu trong chat). */
      const soPh = kq && kq.soPhieu ? String(kq.soPhieu) : '';
      if (!hThread || ht !== hThread) { toast('Phiếu ' + soPh + ' đã lưu nhưng đã chuyển hội thoại — không tự gửi ảnh. Gõ #' + (soPh || 'SốPhiếu') + ' trong chat của khách để gửi.', 'error'); return; }
      if (!kq || !kq.phieuBHID) { toast('Phiếu ' + soPh + ' đã lưu nhưng máy chủ không trả mã phiếu — gõ #' + (soPh || 'SốPhiếu') + ' trong chat để gửi ảnh.', 'error'); return; }
      guiAnhPhieu(kq.phieuBHID).catch(e => toast('Phiếu ' + soPh + ' đã lưu nhưng chưa gửi được ảnh: ' + e.message + ' — gõ #' + soPh + ' trong chat để gửi lại.', 'error'));
    });
  }

  /* ============================== BONG BÓNG NGOÀI MÀN HÌNH (v10.37) ==============================
     Nguyen: "Làm bong bóng zalo như chat nội bộ, thông báo tin nhắn đến". Cùng kiểu với bong bóng chat
     nội bộ (chat.js): nằm cố định góc phải, chấm xanh = đang nối, số đỏ = chưa đọc, bấm = vào tab Zalo.
     Chỉ dựng cho người CÓ quyền KHOHANG/zalo — biết bằng cách nhìn #navMenu (app.js đã lọc theo quyền),
     không gọi thêm API nào, không móc vào biến nội bộ của app.js (cùng cách m.js v10.35). */
  function linkTabZalo() { return document.querySelector('#navMenu a.nav-fn[data-code="KHOHANG"][data-tab="zalo"]'); }
  function xinQuyenThongBao() {
    if (typeof Notification === 'function' && Notification.permission === 'default') {
      try { Notification.requestPermission(); } catch (e) { /* bỏ qua */ }
    }
  }
  function veBadge() {
    if (!nutBB) return;
    const b = nutBB.querySelector('.zl-bd');
    b.textContent = tongChuaDoc > 99 ? '99+' : String(tongChuaDoc);
    b.style.display = tongChuaDoc > 0 ? '' : 'none';
  }
  async function capNhatBongBong() {
    if (!nutBB) return;
    try {
      const d = (await apiGet(API + '/chuadoc')).data;
      tongChuaDoc = Number(d.tong) || 0;
      nutBB.classList.toggle('tat', !d.dangNoi);
      nutBB.title = 'Zalo bán hàng — ' + (d.dangNoi ? (d.tenZalo || 'đang nối') : (d.trangThai || 'chưa nối'));
      veBadge();
    } catch (e) { nutBB.title = 'Zalo bán hàng — ' + e.message; }
  }
  function taoBongBong() {
    if (nutBB || document.getElementById('zlNut')) return;
    css();
    nutBB = document.createElement('div');
    nutBB.id = 'zlNut'; nutBB.className = 'tat'; nutBB.title = 'Zalo bán hàng';
    nutBB.innerHTML = 'Z<span class="zl-bd"></span><span class="zl-cham"></span>';
    document.body.appendChild(nutBB);
    nutBB.addEventListener('click', () => {
      xinQuyenThongBao();
      if (document.getElementById('zlDs')) { doiXem('ds'); return; }    // đang ở ngay trong tab
      const a = linkTabZalo();
      if (a) a.click(); else toast('Tài khoản này chưa được cấp "Zalo bán hàng".', 'error');
    });
    ngheSSE();
    capNhatBongBong();
    /* Trạng thái nối đổi (SSE) → đổi màu chấm; tin mới → nhanTinMoi() đã cộng badge. */
    if (window.ChatNoiBo && typeof window.ChatNoiBo.nghe === 'function') {
      window.ChatNoiBo.nghe('zalo-trang-thai', (ev) => { try { const d = JSON.parse(ev.data || '{}'); nutBB.classList.toggle('tat', !d.dangNoi); } catch (e) { /* bỏ qua */ } });
    }
  }
  function khoiDongBongBong() {
    const nav = document.getElementById('navMenu');
    if (!nav) return;
    const thu = () => { if (linkTabZalo()) { taoBongBong(); return true; } return false; };
    if (thu()) return;
    const mo = new MutationObserver(() => { if (thu()) mo.disconnect(); });
    mo.observe(nav, { childList: true, subtree: true });
    setTimeout(() => mo.disconnect(), 20000);     // chưa đăng nhập thì menu không bao giờ có gì
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', khoiDongBongBong);
  else khoiDongBongBong();

  return { render, __trangThai: () => ({ tt, soHoiThoai: ds.length, dangMo: ht ? ht.ThreadID : null, gio: gio.length, tongChuaDoc, coBongBong: !!nutBB }) };
})();
