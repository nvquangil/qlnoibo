/* ================================================================================================
   m.js — v10.35. Phần JS RIÊNG của bản di động /m.

   Chỉ làm HAI việc. Mọi thứ khác (đăng nhập, menu phân hệ, từng màn hình, chat) do `app.js` và các
   `module.*.js` lo — **y hệt bản máy tính, không sửa một dòng nào**. Đó là chủ ý: nghiệp vụ chỉ có
   một bản, sửa một lần.

     1. BẢNG → THẺ. Duyệt mọi `<table>` vừa được vẽ, đọc `<thead>` rồi gắn `data-nhan` cho từng `<td>`
        tương ứng; `mobile.css` lấy nhãn đó in ra trước mỗi ô. Nhờ cách này, **mọi bảng của mọi phân
        hệ** đọc được trên điện thoại mà không phải sửa 20 file module.
        Chạy lại sau MỖI lần `#content` hoặc một cửa sổ đổi nội dung (MutationObserver) — các màn
        vẽ lại bảng liên tục khi lọc/tìm, làm một lần lúc nạp trang là hụt.

     2. THANH PHÍM TẮT dưới đáy: 4 lối đi hay dùng nhất trên điện thoại. Dựng theo quyền thật của
        người đăng nhập — không có quyền thì không hiện, không dựng nút chết.

   ⚠️ Nạp TRƯỚC `app.js` (xem ghi chú trong m.html về "dấu vân phiên bản").
   ================================================================================================ */
(function () {
  'use strict';

  /* Chỉ chạy ở bản di động. Mở nhầm trên index.html thì im lặng thoát. */
  if (!document.body || !document.body.classList.contains('m-body')) return;

  /* ============================== 1. BẢNG → THẺ ============================== */
  /* Lấy nhãn cột từ hàng tiêu đề CUỐI CÙNG của thead (bảng có tiêu đề 2 tầng thì tầng dưới mới là
     tên cột thật). Bỏ qua bảng đã gắn tay data-nhan (vd #bhDong ở v10.14) để không đè lên. */
  function nhanCot(bang) {
    const hd = bang.tHead;
    if (!hd || !hd.rows.length) return null;
    const hang = hd.rows[hd.rows.length - 1];
    const ds = [];
    for (const th of hang.cells) {
      const n = parseInt(th.getAttribute('colspan'), 10) || 1;
      const chu = (th.textContent || '').trim().replace(/\s+/g, ' ');
      for (let i = 0; i < n; i++) ds.push(chu);
    }
    return ds;
  }

  /* Bảng KHÔNG thẻ-hoá. Thẻ-hoá nhầm một phiếu in là vỡ phiếu, nên thà bỏ sót còn hơn làm hỏng:
       · phiếu (nhập/xuất/thu/chi/kê/tổng) — bố cục của phiếu LÀ nội dung, xé ra là mất nghĩa;
       · `.lap-table` / `#bhDong` — bảng NHẬP dòng hàng, v10.14 đã có bố cục thẻ riêng làm tay;
       · khung chat tự lo bố cục của nó;
       · `data-khong-the` — lối thoát cho module nào về sau muốn tự quyết. */
  const KHONG_THE = '.phieu-form, .phieu-ke, .phieu-tong, .phieu-xem, .lap-table, [data-khong-the]';

  function theHoaMotBang(bang) {
    if (bang.closest('.chat-hop')) return;              // khung chat tự lo bố cục của nó
    if (bang.matches(KHONG_THE) || bang.id === 'bhDong') return;
    const nhan = nhanCot(bang);
    if (!nhan || !nhan.length) return;                  // không có <thead> thì không có nhãn để in
    const than = bang.tBodies && bang.tBodies[0];
    if (!than) return;
    /* 🔴 Dấu hiệu cho mobile.css biết ĐÚNG bảng nào được xếp thành thẻ. Bám vào class ở đây thay vì
       bám `.content` trong CSS là cách duy nhất phủ được cả bảng nằm trong cửa sổ (modal). */
    bang.classList.add('m-the');
    for (const tr of than.rows) {
      if (tr.hasAttribute('data-tong')) continue;       // dòng tổng giữ nguyên một khối
      let cot = 0;
      for (const td of tr.cells) {
        const rong = parseInt(td.getAttribute('colspan'), 10) || 1;
        /* Ô gộp nhiều cột (dòng thông báo "không có dữ liệu") thì không gắn nhãn. */
        if (rong === 1 && !td.hasAttribute('data-nhan') && nhan[cot]) {
          td.setAttribute('data-nhan', nhan[cot]);
        }
        /* Ô rỗng -> ẩn hẳn cho đỡ rác; có chữ lại thì bỏ cờ. */
        if (td.hasAttribute('data-nhan')) {
          const tr0 = (td.textContent || '').trim();
          const coO = td.querySelector('input,select,textarea,button,img,a');
          if (!tr0 && !coO) td.setAttribute('data-rong', '1'); else td.removeAttribute('data-rong');
        }
        cot += rong;
      }
    }
  }

  let hen = null;
  function theHoa(goc) {
    const vung = goc && goc.querySelectorAll ? goc : document;
    vung.querySelectorAll('table').forEach(theHoaMotBang);
  }
  function theHoaSom() {
    /* Gom nhiều thay đổi liên tiếp vào MỘT lần chạy — một màn lọc bảng có thể bắn hàng chục mutation
       trong vài mili giây, chạy từng cái là treo máy yếu. */
    clearTimeout(hen);
    hen = setTimeout(() => theHoa(document), 60);
  }

  function theoDoi() {
    const ct = document.getElementById('content');
    if (!ct) return;
    const mo = new MutationObserver(theHoaSom);
    mo.observe(ct, { childList: true, subtree: true });
    /* Cửa sổ (modal) được gắn thẳng vào <body>, không nằm trong #content. */
    const mo2 = new MutationObserver(theHoaSom);
    mo2.observe(document.body, { childList: true });
    theHoaSom();
  }

  /* ============================== 2. THANH PHÍM TẮT ============================== */
  const LOI_TAT = [
    { ma: 'KHOHANG',   tab: 'banhang', i: '🧾', ten: 'Bán hàng' },
    { ma: 'QLSX',      tab: 'orders',  i: '📋', ten: 'Lệnh SX' },
    { ma: 'MYPAY',     tab: '',        i: '💰', ten: 'Lương' },
    { ma: 'DASHBOARD', tab: '',        i: '📊', ten: 'Tổng quan' }
  ];

  /* 🔴 v10.35 — LỖI v10.34 Nguyen báo: *"phím tắt ở dưới chỉ có chat hoạt động"*.
     Nguyên nhân: nút cũ là thẻ <a href="#MA/tab">, tức chỉ ĐỔI HASH. Mà app.js **không hề nghe**
     'hashchange' — nó đọc hash đúng MỘT LẦN lúc khởi động (parseModuleHash trong init) rồi từ đó
     dùng history.replaceState để PHẢN ÁNH trạng thái lên URL. Đổi hash sau đó là vô nghĩa: thanh
     địa chỉ đổi, màn hình đứng yên. Chat chạy vì nó gọi thẳng ChatNoiBo.moDanhBa().

     Cách chữa KHÔNG đụng app.js: BẤM HỘ đúng cái link trong #navMenu mà người dùng vẫn bấm. App.js
     dựng các link đó (a.nav-fn[data-code][data-tab]) và tự gắn handler gọi switchModule() — ta đi
     đúng con đường cũ, không móc vào biến nội bộ, app.js đổi gì thì bản di động theo nấy.

     Quyền cũng khỏi tự tính: #navMenu đã được app.js lọc theo quyền thật, link nào không có nghĩa là
     người này không được vào — nút tương ứng không dựng. */
  function timLinkMenu(ma, tab) {
    const nav = document.getElementById('navMenu');
    if (!nav) return null;
    const an = (s) => (window.CSS && CSS.escape) ? CSS.escape(String(s)) : String(s);
    return (tab && nav.querySelector('a.nav-fn[data-code="' + an(ma) + '"][data-tab="' + an(tab) + '"]'))
      /* Sai tên tab (app.js đổi key) thì vẫn vào được phân hệ bằng màn đầu tiên — thà lệch tab còn
         hơn nút chết, và nút chết thì không ai biết vì sao. */
      || nav.querySelector('a.nav-fn[data-code="' + an(ma) + '"]')
      || nav.querySelector('a.nav-mod[data-code="' + an(ma) + '"]');
  }

  function veThanhDay() {
    const day = document.getElementById('mDay');
    if (!day) return;
    const ds = LOI_TAT.filter(x => !!timLinkMenu(x.ma, x.tab));
    /* Nút Chat luôn có — chat không gắn với quyền phân hệ nào. */
    day.innerHTML = ds.map(x => '<a href="#" data-ma="' + x.ma + '" data-tab="' + x.tab + '">'
        + '<span class="i">' + x.i + '</span><span>' + x.ten + '</span></a>').join('')
      + '<a href="#" id="mNutChat"><span class="i">💬</span><span>Chat</span></a>';

    day.querySelectorAll('a[data-ma]').forEach(a => a.addEventListener('click', (e) => {
      e.preventDefault();
      const lk = timLinkMenu(a.dataset.ma, a.dataset.tab);
      if (lk) { lk.click(); dongMenu(); setTimeout(danhDauDangXem, 0); }
      else if (typeof toast === 'function') toast('Phân hệ này chưa mở cho tài khoản của anh.', 'error');
    }));
    day.querySelector('#mNutChat').addEventListener('click', (e) => {
      e.preventDefault();
      if (window.ChatNoiBo && window.ChatNoiBo.moDanhBa) window.ChatNoiBo.moDanhBa();
      else if (typeof toast === 'function') toast('Chat chưa sẵn sàng trên máy này.', 'error');
    });
    danhDauDangXem();
  }

  /* Bấm phím tắt khi menu đang mở thì đóng menu lại cho thấy nội dung. */
  function dongMenu() {
    const sb = document.getElementById('sidebar');
    const ov = document.getElementById('mobileOverlay');
    if (sb) sb.classList.remove('open');
    if (ov) ov.classList.remove('show');
  }

  function danhDauDangXem() {
    const ma = decodeURIComponent((location.hash || '').replace(/^#/, '').split('/')[0] || '');
    document.querySelectorAll('#mDay a[data-ma]').forEach(a => {
      a.classList.toggle('chon', a.dataset.ma === ma);
    });
  }

  /* ============================== KHỞI ĐỘNG ============================== */
  /* `app.js` nạp phiên đăng nhập bằng async rồi mới vẽ #navMenu. Chờ menu có thật rồi mới dựng thanh
     đáy — dựng sớm thì mọi nút đều không tìm thấy link và biến mất hết. */
  function doiMenu(xong) {
    const nav = document.getElementById('navMenu');
    if (!nav) return;
    if (nav.querySelector('a.nav-mod')) { xong(); return; }
    const mo = new MutationObserver(() => {
      if (nav.querySelector('a.nav-mod')) { mo.disconnect(); xong(); }
    });
    mo.observe(nav, { childList: true, subtree: true });
    /* Chưa đăng nhập thì menu không bao giờ có gì (app.js chuyển sang /login.html) — thôi theo dõi. */
    setTimeout(() => mo.disconnect(), 20000);
  }

  function khoiDong() {
    theoDoi();
    doiMenu(veThanhDay);
    window.addEventListener('hashchange', danhDauDangXem);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', khoiDong);
  else khoiDong();

  window.MDiDong = { theHoa, __coThanhDay: () => !!document.getElementById('mDay') };
})();
