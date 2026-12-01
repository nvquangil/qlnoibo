/* ================================================================================================
   chat.js — v10.36. CHAT NỘI BỘ: danh bạ + NHIỀU CỬA SỔ chat cùng lúc + thông báo ra Windows.
   (v10.36: thêm ChatNoiBo.nghe() — Zalo bán hàng nghe chung đường SSE; không đổi gì khác.)

   Nguyen 27/11/2026: *"Khi mở chat lên hiện danh bạ. Click vào người cần chat mở cửa sổ chat mới.
   Mở được nhiều cửa sổ 1 lúc. Có thể cho hiện thông báo ra Windows luôn khi có tin mới."*

   ────────────────────────────────────────────────────────────────────────────────────────────────
   BỐ CỤC (kiểu Zalo PC / Messenger):
     · Nút tròn 💬 góc phải dưới, badge đỏ = tổng tin chưa đọc.
     · Bấm nút → mở **KHUNG DANH BẠ** (sát mép phải): ô tìm, các NHÓM của mình ở trên, rồi toàn bộ
       nhân viên — ai đang mở phần mềm có chấm xanh.
     · Bấm một người/nhóm → mở **MỘT CỬA SỔ CHAT RIÊNG**, xếp sang trái khung danh bạ.
     · Mở được tối đa 3 cửa sổ cùng lúc trên máy tính (hết bề ngang). Điện thoại: 1 cửa sổ, cả màn.

   🔴 BA NGUYÊN TẮC GIAO DIỆN, đừng đổi:
     1. Trên MÁY TÍNH mọi thứ **đè góc phải dưới** — không được đẩy/che bảng kho/đơn hàng đang làm.
     2. Trên ĐIỆN THOẠI chỉ một cửa sổ, chiếm cả màn.
     3. Mọi nội dung người khác gõ đều qua `escapeHtml` TRƯỚC khi gắn link #Mã.

   THÔNG BÁO WINDOWS: dùng `Notification` của chính trình duyệt (khác Web Push) — nó hiện được NGAY
   CẢ KHI đang mở phần mềm, nên bù đúng chỗ Web Push cố ý bỏ trống (push chỉ gửi khi người nhận
   không online). Chỉ báo khi người dùng **không đang nhìn** đúng cửa sổ đó.
   ⚠️ iPhone/iPad Safari không có `Notification` ngoài chế độ PWA — ở đó vẫn phải trông vào Web Push.
   ================================================================================================ */
(function () {
  'use strict';

  const duong = location.pathname || '/';
  if (/login\.html|catalogue\.html|ky\.html/i.test(duong)) return;

  const RONG_CUA_SO = 340, RONG_THU = 180, KHE = 8, RONG_DANH_BA = 320;
  /* v10.30 (Nguyen): tối đa 10 cửa sổ. Màn hình không đủ chỗ cho 10 cửa sổ MỞ, nên cái nào không
     còn chỗ sẽ TỰ THU GỌN thành thanh tiêu đề 180px — vẫn thấy tên và badge, bấm là mở lại. */
  const SO_CUA_SO_TOI_DA = 10;

  let toi = null;
  let danhBaMo = false;
  let cuaSo = [];              // [{ roomId, ten, loai, doiTacId, el, dsTin, conNua, thuGon }]
  let dsPhong = [];            // từ /api/chat/rooms
  let dsNguoi = [];            // từ /api/chat/danhba
  let nguoiOnline = new Set();
  let es = null;
  let tongChuaDoc = 0;
  let tieuDeGoc = document.title;
  let nhayTitle = null;

  const laDienThoai = () => window.innerWidth <= 700;

  /* ============================== CSS ============================== */
  function nhungCss() {
    if (document.getElementById('chatCss')) return;
    const st = document.createElement('style');
    st.id = 'chatCss';
    st.textContent = `
.chat-nut{position:fixed;right:18px;bottom:18px;width:54px;height:54px;border-radius:50%;background:#1a73e8;
  color:#fff;border:none;font-size:24px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.28);z-index:9000;
  display:flex;align-items:center;justify-content:center;}
.chat-nut:hover{background:#1557b0;}
.chat-badge{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;
  background:#d93025;color:#fff;font-size:11px;font-weight:700;display:none;align-items:center;justify-content:center;
  border:2px solid #fff;box-sizing:content-box;}
.chat-hop{position:fixed;background:#fff;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.26);
  z-index:9001;display:none;flex-direction:column;overflow:hidden;font-size:13px;}
.chat-hop.mo{display:flex;}
.chat-db{width:${RONG_DANH_BA}px;height:520px;max-height:calc(100vh - 110px);}
.chat-nut.dangkeo{cursor:grabbing;opacity:.85;}
.chat-nut{cursor:grab;touch-action:none;}
.chat-cs{width:${RONG_CUA_SO}px;height:440px;max-height:calc(100vh - 110px);}
.chat-cs.thu{height:auto;width:${RONG_THU}px;}
.chat-cs.thu .chat-than,.chat-cs.thu .chat-go,.chat-cs.thu .chat-soan{display:none;}
.chat-bao-noi{position:fixed;right:18px;bottom:82px;z-index:9100;max-width:300px;background:#202124;color:#fff;
  padding:10px 13px;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:13px;cursor:pointer;
  display:none;flex-direction:column;gap:2px;}
.chat-bao-noi.hien{display:flex;}
.chat-bao-noi b{font-size:13px;}
.chat-bao-noi span{opacity:.85;font-size:12px;word-break:break-word;}
.chat-dau{display:flex;align-items:center;gap:8px;padding:9px 11px;background:#1a73e8;color:#fff;flex:0 0 auto;cursor:pointer;}
.chat-dau b{font-size:13px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.chat-dau button{background:transparent;border:none;color:#fff;font-size:16px;cursor:pointer;padding:2px 5px;line-height:1;}
.chat-dau .cham{width:9px;height:9px;border-radius:50%;background:#9aa0a6;flex:0 0 auto;}
.chat-dau .cham.on{background:#5ce38b;}
.chat-than{flex:1 1 auto;overflow-y:auto;background:#f6f7f9;}
.chat-tim{padding:8px;background:#fff;border-bottom:1px solid #e3e5e8;display:flex;gap:6px;flex:0 0 auto;}
.chat-tim input{flex:1;padding:6px 8px;border:1px solid #cfd3d8;border-radius:6px;font-size:13px;min-width:0;}
.chat-tim button{padding:6px 9px;border:1px solid #cfd3d8;background:#fff;border-radius:6px;cursor:pointer;font-size:13px;}
.chat-nhan{padding:6px 11px 2px;font-size:11px;font-weight:700;color:#5f6368;text-transform:uppercase;background:#f6f7f9;}
.chat-dong{display:flex;gap:9px;padding:8px 11px;border-bottom:1px solid #eceef0;cursor:pointer;background:#fff;align-items:center;}
.chat-dong:hover{background:#f1f5fd;}
.chat-ava{width:32px;height:32px;border-radius:50%;background:#dbe6f7;color:#1a4b8c;font-weight:700;
  display:flex;align-items:center;justify-content:center;flex:0 0 auto;position:relative;font-size:13px;}
.chat-ava.nhom{background:#e5e0f7;color:#4b2a8c;}
.chat-cham{position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;background:#9aa0a6;border:2px solid #fff;}
.chat-cham.on{background:#1e8e3e;}
.chat-ten{flex:1;min-width:0;}
.chat-ten .t{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.chat-ten .p{color:#5f6368;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.chat-sl{background:#d93025;color:#fff;border-radius:9px;padding:0 6px;font-size:11px;font-weight:700;min-width:18px;text-align:center;}
.chat-tin{padding:10px 11px;display:flex;flex-direction:column;gap:7px;}
.chat-bong{max-width:85%;padding:7px 10px;border-radius:12px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.1);
  word-break:break-word;white-space:pre-wrap;line-height:1.4;}
.chat-bong.toi{align-self:flex-end;background:#d7e7ff;}
.chat-bong.xoa{font-style:italic;color:#80868b;background:#eceff1;}
.chat-bong .ng{font-size:11px;font-weight:700;color:#1a4b8c;margin-bottom:2px;}
.chat-bong .gio{font-size:10px;color:#80868b;margin-top:3px;text-align:right;position:relative;}
.chat-daxem{align-self:flex-end;font-size:11px;font-weight:600;padding:0 4px 2px;}
.chat-bong img{max-width:100%;border-radius:8px;display:block;margin-top:4px;cursor:pointer;}
.chat-bong a.tep{display:inline-block;margin-top:4px;padding:5px 8px;background:#f1f3f4;border-radius:6px;
  color:#1a73e8;text-decoration:none;font-size:12px;}
.chat-go-nut{border:1px solid #c7d2e0;background:#fff;color:#3c4043;cursor:pointer;font-size:11px;line-height:1;
  padding:2px 6px;border-radius:9px;float:left;margin-right:8px;font-weight:600;}
.chat-go-nut:hover{background:#1a73e8;color:#fff;border-color:#1a73e8;}
.chat-menu-go{position:absolute;right:0;bottom:16px;background:#fff;border:1px solid #d7dade;border-radius:8px;
  box-shadow:0 4px 14px rgba(0,0,0,.18);z-index:20;display:flex;flex-direction:column;min-width:130px;overflow:hidden;}
.chat-menu-go button{border:none;background:#fff;text-align:left;padding:8px 12px;font-size:13px;cursor:pointer;color:#3c4043;}
.chat-menu-go button:hover{background:#f1f5fd;}
.chat-menu-go button[data-l="han"]{color:#c0392b;}
.chat-go{padding:3px 11px;font-size:12px;color:#5f6368;font-style:italic;flex:0 0 auto;background:#f6f7f9;min-height:18px;}
.chat-soan{display:flex;gap:6px;padding:7px;border-top:1px solid #e3e5e8;background:#fff;flex:0 0 auto;align-items:flex-end;}
.chat-soan textarea{flex:1;resize:none;border:1px solid #cfd3d8;border-radius:8px;padding:6px 9px;font-size:13px;
  font-family:inherit;max-height:84px;min-height:32px;min-width:0;}
.chat-soan button{border:none;background:#1a73e8;color:#fff;border-radius:8px;padding:0 11px;height:32px;cursor:pointer;font-size:15px;}
.chat-soan button.phu{background:#f1f3f4;color:#3c4043;}
.chat-trong{padding:20px 14px;text-align:center;color:#80868b;}
.chat-bao{margin:6px 8px;padding:7px 9px;background:#fff8e1;border:1px solid #ffe08a;border-radius:8px;
  font-size:12px;color:#7a5b00;display:flex;gap:8px;align-items:center;}
.chat-bao button{border:none;background:#1a73e8;color:#fff;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:12px;}
@media (max-width:700px){
  .chat-hop{right:0 !important;left:0;bottom:0;top:0;width:auto !important;height:auto !important;max-height:none;border-radius:0;}
  .chat-nut{right:12px;bottom:12px;}
}`;
    document.head.appendChild(st);
  }

  /* ============================== NÚT + KHUNG DANH BẠ ============================== */
  function dungKhung() {
    nhungCss();
    const nut = document.createElement('button');
    nut.className = 'chat-nut'; nut.id = 'chatNut'; nut.type = 'button';
    nut.title = 'Chat nội bộ';
    nut.innerHTML = '💬<span class="chat-badge" id="chatBadge">0</span>';
    document.body.appendChild(nut);
    datViTriNut();
    ganKeoNut(nut);

    const db = document.createElement('div');
    db.className = 'chat-hop chat-db'; db.id = 'chatDanhBa';
    db.innerHTML = `
      <div class="chat-dau" id="chatDbDau">
        <b>Chat nội bộ</b>
        <button type="button" id="chatDbDong" title="Đóng">✕</button>
      </div>
      <div class="chat-tim">
        <input type="text" id="chatOTim" placeholder="Tìm tên nhân viên / bộ phận…" autocomplete="off">
        <button type="button" id="chatTaoNhom" title="Tạo nhóm">＋</button>
      </div>
      <div id="chatBaoTB"></div>
      <div class="chat-than" id="chatDbThan"><div class="chat-trong">Đang tải…</div></div>`;
    document.body.appendChild(db);

    db.querySelector('#chatDbDong').addEventListener('click', () => batTatDanhBa(false));
    db.querySelector('#chatTaoNhom').addEventListener('click', moTaoNhom);
    let t = null;
    db.querySelector('#chatOTim').addEventListener('input', (e) => {
      clearTimeout(t); const q = e.target.value.trim().toLowerCase();
      t = setTimeout(() => veDanhBa(q), 180);
    });
  }

  /* ================================================================================================
     v10.32 — KÉO BONG BÓNG ĐI KHẮP MÀN HÌNH (Nguyen 27/11).

     Nút nhớ chỗ đặt (`localStorage`), và khung danh bạ / cửa sổ chat **neo theo nút**: nút ở nửa
     phải thì mở sang trái, nửa trái thì mở sang phải; nút ở nửa dưới thì mở lên trên, nửa trên thì
     mở xuống dưới. Không neo theo nút thì kéo nút sang góc trái mà khung vẫn đứng góc phải — vô lý.

     Phân biệt KÉO với BẤM bằng quãng đường: dưới 5px coi là bấm. Thiếu mốc này thì mỗi lần bấm mà
     tay hơi rê một chút là cửa sổ không mở, người dùng tưởng nút hỏng.
     Vị trí lưu lại luôn được KẸP trong màn hình lúc dựng — đổi độ phân giải hay xoay máy thì nút
     vẫn còn trên màn, không văng ra ngoài không bao giờ lấy lại được.
     ================================================================================================ */
  const KHOA_VITRI = 'qlnb_chat_nut';
  function docViTri() {
    try { const v = JSON.parse(localStorage.getItem(KHOA_VITRI) || 'null'); return (v && isFinite(v.x) && isFinite(v.y)) ? v : null; }
    catch (e) { return null; }
  }
  function luuViTri(v) { try { localStorage.setItem(KHOA_VITRI, JSON.stringify(v)); } catch (e) { /* ẩn danh: thôi */ } }

  function datViTriNut() {
    const n = document.getElementById('chatNut');
    const v = docViTri();
    if (!n || !v) return;                     // chưa kéo bao giờ -> giữ góc phải dưới theo CSS
    const w = n.offsetWidth || 54, h = n.offsetHeight || 54;
    n.style.left = Math.min(Math.max(4, v.x), Math.max(4, window.innerWidth - w - 4)) + 'px';
    n.style.top = Math.min(Math.max(4, v.y), Math.max(4, window.innerHeight - h - 4)) + 'px';
    n.style.right = 'auto'; n.style.bottom = 'auto';
  }

  function ganKeoNut(nut) {
    let keo = null;
    nut.addEventListener('pointerdown', (e) => {
      const r = nut.getBoundingClientRect();
      keo = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, daDi: false };
      try { nut.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
    });
    nut.addEventListener('pointermove', (e) => {
      if (!keo) return;
      if (!keo.daDi && (Math.abs(e.clientX - keo.x0) + Math.abs(e.clientY - keo.y0)) < 5) return;
      keo.daDi = true;
      nut.classList.add('dangkeo');
      const w = nut.offsetWidth, h = nut.offsetHeight;
      nut.style.left = Math.min(Math.max(4, e.clientX - keo.dx), window.innerWidth - w - 4) + 'px';
      nut.style.top = Math.min(Math.max(4, e.clientY - keo.dy), window.innerHeight - h - 4) + 'px';
      nut.style.right = 'auto'; nut.style.bottom = 'auto';
      xepLai();
    });
    const xong = (e) => {
      if (!keo) return;
      const daDi = keo.daDi;
      keo = null;
      nut.classList.remove('dangkeo');
      try { nut.releasePointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
      if (daDi) { luuViTri({ x: parseFloat(nut.style.left), y: parseFloat(nut.style.top) }); xepLai(); }
      else batTatDanhBa();                    // không di chuyển = một cú bấm
    };
    nut.addEventListener('pointerup', xong);
    nut.addEventListener('pointercancel', xong);
    window.addEventListener('resize', () => { datViTriNut(); xepLai(); });
  }

  /* Khung chat mở ra từ phía nào của nút. */
  function neoTheoNut() {
    const n = document.getElementById('chatNut');
    const r = n ? n.getBoundingClientRect() : { left: window.innerWidth - 72, top: window.innerHeight - 72, right: window.innerWidth - 18, bottom: window.innerHeight - 18, width: 54, height: 54 };
    return {
      r,
      phai: (r.left + r.width / 2) > window.innerWidth / 2,
      duoi: (r.top + r.height / 2) > window.innerHeight / 2
    };
  }

  async function batTatDanhBa(muon) {
    danhBaMo = muon === undefined ? !danhBaMo : muon;
    document.getElementById('chatDanhBa').classList.toggle('mo', danhBaMo);
    xepLai();
    if (!danhBaMo) return;
    xinQuyenThongBao();
    await taiDanhBa();
  }

  async function taiDanhBa() {
    const than = document.getElementById('chatDbThan');
    try {
      const [p, n] = await Promise.all([apiGet('/api/chat/rooms'), apiGet('/api/chat/danhba')]);
      dsPhong = p.data || [];
      dsNguoi = n.data || [];
      datBadge(p.tongChuaDoc || 0);
      veDanhBa((document.getElementById('chatOTim').value || '').trim().toLowerCase());
    } catch (e) {
      than.innerHTML = `<div class="chat-trong">Không tải được danh bạ: ${escapeHtml(e.message)}</div>`;
    }
  }

  /* Danh bạ = NHÓM của tôi ở trên, rồi TẤT CẢ nhân viên. Mỗi dòng gắn số chưa đọc lấy từ /rooms. */
  function veDanhBa(q) {
    const than = document.getElementById('chatDbThan');
    if (!than) return;
    const nhom = dsPhong.filter(x => x.loai === 'GROUP')
      .filter(x => !q || x.ten.toLowerCase().includes(q));
    const chuaDocCuaNguoi = (uid) => {
      const p = dsPhong.find(x => x.loai === 'PRIVATE' && Number(x.doiTacId) === Number(uid));
      return p ? (p.chuaDoc || 0) : 0;
    };
    const phongCuaNguoi = (uid) => {
      const p = dsPhong.find(x => x.loai === 'PRIVATE' && Number(x.doiTacId) === Number(uid));
      return p ? p.roomId : 0;
    };
    const nguoi = dsNguoi.filter(n => !q || (n.hoTen + ' ' + n.boPhan).toLowerCase().includes(q))
      /* Ai đang mở phần mềm lên trước — hỏi nhanh thì gọi người đang ngồi máy. */
      .sort((a, b) => (nguoiOnline.has(Number(b.userId)) ? 1 : 0) - (nguoiOnline.has(Number(a.userId)) ? 1 : 0));

    let html = '';
    if (nhom.length) {
      html += '<div class="chat-nhan">Nhóm</div>';
      html += nhom.map(g => dongHtml({
        key: 'r' + g.roomId, roomId: g.roomId, loai: 'GROUP', ten: g.ten,
        phu: g.tinCuoi || (g.soThanhVien + ' thành viên'), chuaDoc: g.chuaDoc, online: false, nhom: true
      })).join('');
    }
    html += '<div class="chat-nhan">Nhân viên</div>';
    html += nguoi.length ? nguoi.map(n => dongHtml({
      key: 'u' + n.userId, roomId: phongCuaNguoi(n.userId), doiTacId: n.userId, loai: 'PRIVATE',
      ten: n.hoTen, phu: n.boPhan, chuaDoc: chuaDocCuaNguoi(n.userId),
      online: nguoiOnline.has(Number(n.userId))
    })).join('') : '<div class="chat-trong">Không tìm thấy ai.</div>';
    than.innerHTML = html;

    than.querySelectorAll('.chat-dong').forEach(d => d.addEventListener('click', () => {
      const loai = d.dataset.loai;
      if (loai === 'GROUP') moCuaSo({ roomId: Number(d.dataset.room), ten: d.dataset.ten, loai: 'GROUP' });
      else moChatRieng(Number(d.dataset.uid), d.dataset.ten);
    }));
  }

  function dongHtml(o) {
    return `<div class="chat-dong" data-loai="${o.loai}" data-room="${o.roomId || ''}" data-uid="${o.doiTacId || ''}" data-ten="${escapeHtml(o.ten)}">
      <div class="chat-ava ${o.nhom ? 'nhom' : ''}">${escapeHtml(chuDau(o.ten))}
        ${o.nhom ? '' : `<span class="chat-cham ${o.online ? 'on' : ''}"></span>`}</div>
      <div class="chat-ten"><div class="t">${escapeHtml(o.ten)}</div><div class="p">${escapeHtml(o.phu || '')}</div></div>
      ${o.chuaDoc ? `<span class="chat-sl">${o.chuaDoc}</span>` : ''}</div>`;
  }

  async function moChatRieng(userId, ten) {
    const co = cuaSo.find(c => Number(c.doiTacId) === Number(userId));
    if (co) { co.thuGon = false; capNhatThuGon(co); return; }
    try {
      const r = await apiPost('/api/chat/rooms/private', { userId });
      moCuaSo({ roomId: r.data.roomId, ten: r.data.ten || ten, loai: 'PRIVATE', doiTacId: userId });
    } catch (e) { toast(e.message, 'error'); }
  }

  /* ============================== CỬA SỔ CHAT ============================== */
  /* `tuDong = true` khi cửa sổ bật ra VÌ CÓ TIN MỚI (không phải người dùng bấm): lúc đó KHÔNG được
     cướp con trỏ khỏi ô đang gõ, và nếu hết chỗ mà mọi cửa sổ đều đang gõ dở thì thà không mở. */
  function moCuaSo(p, tuDong) {
    const co = cuaSo.find(c => Number(c.roomId) === Number(p.roomId));
    if (co) {
      co.thuGon = false; capNhatThuGon(co);
      if (!tuDong) { napTin(co); vaoOChat(co); }
      return co;
    }
    /* Hết chỗ: đóng cửa sổ cũ nhất **KHÔNG đang gõ dở**. Người ta gõ nửa chừng mà cửa sổ biến mất
       là mất chữ — tệ hơn nhiều so với việc một cửa sổ cũ ở lại. */
    const tran = laDienThoai() ? 1 : SO_CUA_SO_TOI_DA;
    while (cuaSo.length >= tran) {
      const nanNhan = cuaSo.find(c => !dangGoDo(c)) || (tuDong ? null : cuaSo[0]);
      if (!nanNhan) return null;        // tất cả đang gõ dở + tin tự tới -> để yên, chỉ báo badge
      dongCuaSo(nanNhan, true);
    }

    const el = document.createElement('div');
    el.className = 'chat-hop chat-cs mo';
    el.innerHTML = `
      <div class="chat-dau">
        <span class="cham ${p.loai === 'PRIVATE' && nguoiOnline.has(Number(p.doiTacId)) ? 'on' : ''}"></span>
        <b></b>
        ${p.loai === 'GROUP' ? '<button type="button" data-l="tv" title="Thành viên">👥</button>' : ''}
        <button type="button" data-l="thu" title="Thu gọn">–</button>
        <button type="button" data-l="dong" title="Đóng">✕</button>
      </div>
      <div class="chat-than"><div class="chat-trong">Đang tải…</div></div>
      <div class="chat-go"></div>
      <div class="chat-soan">
        <button type="button" class="phu" data-l="kem" title="Đính kèm ảnh/tệp">📎</button>
        <textarea rows="1" placeholder="Nhập tin nhắn…"></textarea>
        <button type="button" data-l="gui" title="Gửi">➤</button>
        <input type="file" style="display:none;">
      </div>`;
    document.body.appendChild(el);
    el.querySelector('.chat-dau b').textContent = p.ten;

    const c = Object.assign({ el, dsTin: [], conNua: false, thuGon: false, goCuoi: 0, goTimer: null }, p);
    cuaSo.push(c);

    el.querySelector('.chat-dau').addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) { c.thuGon = !c.thuGon; capNhatThuGon(c); return; }
      ev.stopPropagation();
      if (b.dataset.l === 'dong') dongCuaSo(c);
      else if (b.dataset.l === 'thu') { c.thuGon = !c.thuGon; capNhatThuGon(c); }
      else if (b.dataset.l === 'tv') xemThanhVien(c);
    });
    el.querySelector('[data-l="gui"]').addEventListener('click', () => guiTin(c));
    el.querySelector('[data-l="kem"]').addEventListener('click', () => el.querySelector('input[type=file]').click());
    el.querySelector('input[type=file]').addEventListener('change', (e) => chonTep(c, e));
    const o = el.querySelector('textarea');
    o.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !laDienThoai()) { e.preventDefault(); guiTin(c); }
    });
    o.addEventListener('input', () => {
      o.style.height = 'auto'; o.style.height = Math.min(84, o.scrollHeight) + 'px';
      baoDangGo(c);
    });

    xepLai();
    napTin(c);
    if (!tuDong) vaoOChat(c);
    return c;
  }

  /* v10.30 (Nguyen: *"khi click vào người cần chat con trỏ chuột nhảy vào ô chat luôn"*).
     Chỉ làm trên máy tính: trên điện thoại focus là bật bàn phím ảo che mất nửa màn, chưa kịp đọc gì. */
  function vaoOChat(c) {
    if (laDienThoai()) return;
    setTimeout(() => { try { c.el.querySelector('textarea').focus(); } catch (e) { /* bỏ qua */ } }, 60);
  }

  function dongCuaSo(c, im) {
    const i = cuaSo.indexOf(c);
    if (i >= 0) cuaSo.splice(i, 1);
    try { c.el.remove(); } catch (e) { /* bỏ qua */ }
    if (!im) xepLai();
    else xepLai();
  }

  function capNhatThuGon(c) {
    c.el.classList.toggle('thu', !!c.thuGon);
    if (!c.thuGon) { danhDauDaXem(c); cuonDay(c); }
  }

  /* Cửa sổ "đang gõ" = ô soạn có chữ, hoặc con trỏ đang ở trong nó. Dùng để ƯU TIÊN GIỮ LẠI. */
  function dangGoDo(c) {
    try {
      const o = c.el.querySelector('textarea');
      return !!(o && (o.value.trim() || document.activeElement === o));
    } catch (e) { return false; }
  }

  /* ================================================================================================
     v10.30 — XẾP CỬA SỔ (Nguyen: *"tối đa hiển thị 10 cửa sổ chat"*, *"ưu tiên cửa sổ đang gõ ở lại"*).

     10 cửa sổ MỞ × 348px = 3480px — không màn hình nào chứa nổi. Nên:
       · Duyệt theo THỨ TỰ ƯU TIÊN: cửa sổ **đang gõ dở** trước, rồi mới nhất → cũ nhất.
       · Còn chỗ thì để MỞ (340px); hết chỗ thì TỰ THU GỌN thành thanh tiêu đề (180px) — vẫn thấy
         tên và chấm online, bấm vào là mở lại.
       · Vị trí thì vẫn xếp theo thứ tự mở (mới nhất sát phải) để cửa sổ không nhảy lung tung.
     Nhờ vậy đang gõ dở cho ai thì cửa sổ người đó KHÔNG bao giờ bị thu mất chữ.
     ================================================================================================ */
  function xepLai() {
    const db = document.getElementById('chatDanhBa');
    if (laDienThoai()) {
      /* Điện thoại: chỉ hiện cái trên cùng — danh bạ nhường chỗ cho cửa sổ chat đang mở. */
      cuaSo.forEach((c, i) => { c.el.style.display = (i === cuaSo.length - 1) ? 'flex' : 'none'; });
      if (db) db.style.display = (danhBaMo && !cuaSo.length) ? 'flex' : 'none';
      return;
    }
    if (db) db.style.display = danhBaMo ? 'flex' : 'none';

    /* v10.32: mọi khung NEO THEO NÚT (nút kéo được đi khắp màn hình). */
    const neo = neoTheoNut();
    const datDoc = (el) => {
      if (neo.duoi) { el.style.bottom = Math.max(4, window.innerHeight - neo.r.top + KHE) + 'px'; el.style.top = 'auto'; }
      else { el.style.top = Math.max(4, neo.r.bottom + KHE) + 'px'; el.style.bottom = 'auto'; }
    };
    const datNgang = (el, lui) => {
      if (neo.phai) { el.style.right = Math.max(4, window.innerWidth - neo.r.right + lui) + 'px'; el.style.left = 'auto'; }
      else { el.style.left = Math.max(4, neo.r.left + lui) + 'px'; el.style.right = 'auto'; }
    };
    if (db) { datDoc(db); datNgang(db, 0); }

    const lech = danhBaMo ? (RONG_DANH_BA + KHE) : 0;
    const choCo = Math.max(RONG_THU + KHE,
      (neo.phai ? neo.r.right : (window.innerWidth - neo.r.left)) - lech - 16);

    const goDo = cuaSo.filter(dangGoDo);
    const uuTien = goDo.concat(cuaSo.slice().reverse().filter(c => goDo.indexOf(c) < 0));
    let dung = 0;
    uuTien.forEach(c => {
      const muonMo = !c.thuGon;                    // thuGon = người dùng TỰ bấm thu
      const canMo = RONG_CUA_SO + KHE, canThu = RONG_THU + KHE;
      if (muonMo && dung + canMo <= choCo) { c.el.classList.remove('thu'); dung += canMo; }
      else { c.el.classList.add('thu'); dung += canThu; }
    });

    let lui = lech;
    cuaSo.slice().reverse().forEach(c => {          // mới nhất sát nút nhất
      c.el.style.display = 'flex';
      datDoc(c); datNgang(c, lui);
      lui += (c.el.classList.contains('thu') ? RONG_THU : RONG_CUA_SO) + KHE;
    });
  }

  async function napTin(c) {
    const than = c.el.querySelector('.chat-than');
    try {
      const kq = await apiGet('/api/chat/rooms/' + c.roomId + '/messages');
      c.dsTin = kq.data || [];
      c.conNua = !!kq.conNua;
      c.docCua = kq.docCua || [];      // v10.31: ai đã đọc tới tin nào
      veTin(c);
      danhDauDaXem(c);
    } catch (e) { than.innerHTML = `<div class="chat-trong">${escapeHtml(e.message)}</div>`; }
  }

  function veTin(c, giuViTri) {
    const than = c.el.querySelector('.chat-than');
    const caoCu = than.scrollHeight, viTriCu = than.scrollTop;
    than.innerHTML =
      (c.conNua ? '<div class="chat-trong" data-l="them" style="cursor:pointer;color:#1a73e8;">↑ Xem tin cũ hơn</div>' : '') +
      '<div class="chat-tin">' + c.dsTin.map(m => veMotTin(c, m)).join('') + veDongDaXem(c) + '</div>';
    const them = than.querySelector('[data-l="them"]');
    if (them) them.addEventListener('click', () => taiTinCu(c));
    than.querySelectorAll('.chat-bong img').forEach(a => a.addEventListener('click', () => window.open(a.src, '_blank')));
    than.querySelectorAll('.chat-go-nut').forEach(b => b.addEventListener('click', (ev) => {
      ev.stopPropagation(); moMenuGoTin(c, b, Number(b.dataset.id));
    }));
    /* Lối tắt: nhấp đúp hoặc bấm giữ ~0,5 giây vào bong bóng CỦA MÌNH cũng ra menu gỡ tin. */
    than.querySelectorAll('.chat-bong[data-cuatoi]').forEach(bong => {
      const nut = bong.querySelector('.chat-go-nut');
      if (!nut) return;
      const id = Number(bong.dataset.id);
      bong.addEventListener('dblclick', (ev) => { ev.stopPropagation(); moMenuGoTin(c, nut, id); });
      let giu = null;
      const batDau = () => { giu = setTimeout(() => moMenuGoTin(c, nut, id), 500); };
      const thoi = () => { clearTimeout(giu); };
      bong.addEventListener('pointerdown', batDau);
      ['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach(e => bong.addEventListener(e, thoi));
    });
    if (giuViTri) than.scrollTop = than.scrollHeight - caoCu + viTriCu;
    else than.scrollTop = than.scrollHeight;
  }

  /* ================================================================================================
     v10.31 — TRẠNG THÁI "ĐÃ XEM / CHƯA XEM" (Nguyen 27/11).

     Vẽ MỘT dòng nhỏ dưới tin CUỐI CÙNG của mình, không dán vào từng tin: các tin trước đó đương
     nhiên cũng đã xem rồi, lặp lại mỗi bong bóng chỉ làm rối mắt (Zalo/Messenger cũng làm vậy).
       · 1-1  : "✓ Đã gửi"  →  "✓✓ Đã xem"
       · nhóm : "✓ Đã gửi"  →  "✓✓ n/N đã xem"  →  "✓✓ Mọi người đã xem"
     `c.docCua` = mốc đọc của từng người khác, máy chủ trả kèm khi nạp tin và cập nhật qua sự kiện
     `da-xem`. Tin của người khác KHÔNG hiện gì — mình đang đọc thì hiển nhiên là đã xem.
     ================================================================================================ */
  function veDongDaXem(c) {
    if (!toi || !c.dsTin.length) return '';
    let cuoi = null;
    for (let i = c.dsTin.length - 1; i >= 0; i--) {
      const m = c.dsTin[i];
      if (Number(m.nguoiGui) === Number(toi.userId) && !m.daXoa) { cuoi = m; break; }
    }
    if (!cuoi) return '';
    const ds = c.docCua || [];
    const tong = ds.length;
    const daXem = ds.filter(x => Number(x.lastRead) >= Number(cuoi.id));
    let chu, mau;
    if (!daXem.length) { chu = '✓ Đã gửi'; mau = '#9aa0a6'; }
    else if (c.loai === 'PRIVATE' || daXem.length >= tong) { chu = '✓✓ Đã xem'; mau = '#1a73e8'; }
    else { chu = '✓✓ ' + daXem.length + '/' + tong + ' đã xem'; mau = '#1a73e8'; }
    const ten = daXem.length && c.loai === 'GROUP'
      ? daXem.map(x => x.hoTen).join(', ') : '';
    return `<div class="chat-daxem" style="color:${mau};"${ten ? ` title="${escapeHtml(ten)}"` : ''}>${chu}</div>`;
  }

  function cuonDay(c) {
    const than = c.el.querySelector('.chat-than');
    if (than) than.scrollTop = than.scrollHeight;
  }

  function veMotTin(c, m) {
    const cuaToi = toi && Number(m.nguoiGui) === Number(toi.userId);
    if (m.daXoa) return `<div class="chat-bong xoa ${cuaToi ? 'toi' : ''}">Tin nhắn đã thu hồi</div>`;
    const noi = m.noiDung ? escapeHtml(m.noiDung) : '';
    let tep = '';
    if (m.file) {
      const laAnh = /\.(jpg|jpeg|png|gif|webp|heic)$/i.test(m.tenFile || m.file);
      tep = laAnh
        ? `<img src="${escapeHtml(m.file)}" alt="${escapeHtml(m.tenFile || 'ảnh')}" loading="lazy">`
        : `<a class="tep" href="${escapeHtml(m.file)}" target="_blank" rel="noopener">📎 ${escapeHtml(m.tenFile || 'tệp')}</a>`;
    }
    /* 🔴 v10.29 — nút gỡ tin PHẢI NHÌN THẤY ĐƯỢC. Bản v10.28 để dấu "⋯" xám nhạt lẫn vào dòng giờ,
       Nguyen báo "chưa thấy lựa chọn xóa, thu hồi". Nay: nút có chữ, viền rõ, nằm ngay cạnh giờ —
       và thêm hai lối tắt quen tay: **nhấp đúp** hoặc **bấm giữ** vào bong bóng của mình. */
    const nutGo = cuaToi
      ? `<button type="button" class="chat-go-nut" data-id="${m.id}" title="Thu hồi / xoá tin này">⋮ Gỡ</button>`
      : '';
    return `<div class="chat-bong ${cuaToi ? 'toi' : ''}" data-id="${m.id}"${cuaToi ? ' data-cuatoi="1"' : ''}>
      ${cuaToi || c.loai === 'PRIVATE' ? '' : `<div class="ng">${escapeHtml(m.tenNguoiGui)}</div>`}
      ${noi}${tep}
      <div class="gio">${nutGo}${gioNgan(m.luc)}</div></div>`;
  }

  /* ⛔ v10.30 — ĐÃ GỠ tính năng gõ `#MaDon` để gắn link (Nguyen 27/11: *"xóa #madon để gắn link"*).
     Lý do giữ lại ghi chú này thay vì xoá trắng: nó mới chỉ làm được một nửa — bấm vào thẻ chỉ
     CHUYỂN MÀN + chép mã chứ không mở thẳng chi tiết (hàm mở chi tiết nằm kín trong IIFE của từng
     module), nên dùng thì vướng mà không được việc. Muốn làm lại cho tử tế thì phải export
     `moTheKhoTheoMa` / `xemPhieuXuatCuaDon` ra trước.
     Nội dung tin nay chỉ qua `escapeHtml` — chống XSS vẫn nguyên, chỉ bớt phần dựng thẻ.
     Hai cột `RefType`/`RefCode` trong CSDL giữ nguyên (không migration), chỉ là không ai ghi nữa. */

  function moMenuGoTin(c, nut, id) {
    const cu = document.getElementById('chatMenuGo');
    if (cu) cu.remove();
    const m = document.createElement('div');
    m.id = 'chatMenuGo'; m.className = 'chat-menu-go';
    m.innerHTML = '<button type="button" data-l="thu">↩️ Thu hồi</button>'
      + '<button type="button" data-l="han">🗑 Xoá hẳn</button>'
      + '<button type="button" data-l="huy">Hủy</button>';
    nut.parentNode.appendChild(m);
    const dong = () => m.remove();
    m.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      ev.stopPropagation();
      const l = b.dataset.l;
      dong();
      if (l === 'huy') return;
      if (l === 'han' && !confirm('Xoá HẲN tin nhắn này?\n\nTin và tệp đính kèm sẽ biến mất khỏi máy chủ, KHÔNG lấy lại được.\n\n(Muốn giữ dấu vết "đã thu hồi" thì chọn Thu hồi.)')) return;
      try {
        await apiDelete('/api/chat/messages/' + id + (l === 'han' ? '/han' : ''));
        if (l === 'han') c.dsTin = c.dsTin.filter(x => Number(x.id) !== id);
        else { const t = c.dsTin.find(x => Number(x.id) === id); if (t) { t.daXoa = true; t.noiDung = null; t.file = null; } }
        veTin(c);
      } catch (e) { toast(e.message, 'error'); }
    });
    setTimeout(() => document.addEventListener('click', dong, { once: true }), 0);
  }

  async function taiTinCu(c) {
    if (!c.dsTin.length) return;
    try {
      const kq = await apiGet('/api/chat/rooms/' + c.roomId + '/messages?truoc=' + c.dsTin[0].id);
      c.dsTin = (kq.data || []).concat(c.dsTin);
      c.conNua = !!kq.conNua;
      veTin(c, true);
    } catch (e) { toast(e.message, 'error'); }
  }

  async function guiTin(c) {
    const o = c.el.querySelector('textarea');
    const noiDung = o.value.trim();
    if (!noiDung) return;
    o.value = ''; o.style.height = 'auto';
    try {
      /* v10.30: không còn gửi refType/refCode — tính năng gắn thẻ #Mã đã gỡ. */
      const kq = await apiPost('/api/chat/rooms/' + c.roomId + '/messages', { noiDung });
      c.dsTin.push(kq.data); veTin(c);
    } catch (e) { toast(e.message, 'error'); o.value = noiDung; }
  }

  async function chonTep(c, e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const fd = new FormData(); fd.append('file', f);
    toast('Đang gửi tệp…', 'info', 1500);
    try {
      const r = await fetch('/api/chat/upload', { method: 'POST', body: fd, credentials: 'same-origin' });
      const kq = await r.json();
      if (!r.ok || !kq.success) throw new Error(kq.message || 'Không gửi được tệp.');
      const tin = await apiPost('/api/chat/rooms/' + c.roomId + '/messages', {
        noiDung: '', file: kq.data.url, tenFile: kq.data.tenFile, coFile: kq.data.coFile
      });
      c.dsTin.push(tin.data); veTin(c);
    } catch (err) { toast(err.message, 'error'); }
  }

  async function danhDauDaXem(c) {
    if (!c.dsTin.length || c.thuGon) return;
    const cuoi = c.dsTin[c.dsTin.length - 1].id;
    try { await apiPost('/api/chat/rooms/' + c.roomId + '/read', { messageId: cuoi }); } catch (e) { /* bỏ qua */ }
    const p = dsPhong.find(x => Number(x.roomId) === Number(c.roomId));
    if (p && p.chuaDoc) { datBadge(tongChuaDoc - p.chuaDoc); p.chuaDoc = 0; if (danhBaMo) veDanhBa((document.getElementById('chatOTim').value || '').trim().toLowerCase()); }
  }

  function baoDangGo(c) {
    const gio = Date.now();
    if (gio - c.goCuoi < 2500) return;
    c.goCuoi = gio;
    apiPost('/api/chat/rooms/' + c.roomId + '/typing', {}).catch(() => {});
  }

  /* ============================== NHÓM ============================== */
  async function moTaoNhom() {
    let ds = [];
    try { ds = (await apiGet('/api/chat/danhba')).data || []; } catch (e) { toast(e.message, 'error'); return; }
    /* openModal TỰ bọc div.modal + div.modal-body (common.js:554) — chỉ truyền NỘI DUNG. */
    const bd = openModal(`<h3 style="margin-top:0;">Tạo nhóm chat</h3>
      <div class="form-row"><label>Tên nhóm *</label>
        <input type="text" id="nhTen" maxlength="150" placeholder="Nhóm Kho / Nhóm Xưởng May / Nhóm Kinh doanh B2B"></div>
      <div class="form-row"><label>Chọn thành viên</label>
        <input type="text" id="nhTim" placeholder="Lọc theo tên hoặc bộ phận…" style="margin-bottom:6px;">
        <div id="nhDs" style="max-height:260px;overflow:auto;border:1px solid #e3e5e8;border-radius:6px;padding:4px;">
          ${ds.map(n => `<label style="display:flex;gap:8px;align-items:center;padding:4px 6px;cursor:pointer;" data-tim="${escapeHtml((n.hoTen + ' ' + n.boPhan).toLowerCase())}">
            <input type="checkbox" value="${n.userId}"><span>${escapeHtml(n.hoTen)}</span>
            <span style="color:#5f6368;font-size:12px;">${escapeHtml(n.boPhan)}</span></label>`).join('')}
        </div></div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="nhHuy">Hủy</button>
        <button type="button" class="btn" id="nhTao">Tạo nhóm</button></div>`);
    bd.querySelector('#nhTim').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      bd.querySelectorAll('#nhDs label').forEach(l => { l.style.display = !q || l.dataset.tim.includes(q) ? '' : 'none'; });
    });
    bd.querySelector('#nhHuy').addEventListener('click', () => closeModal());
    bd.querySelector('#nhTao').addEventListener('click', async () => {
      const ten = bd.querySelector('#nhTen').value.trim();
      const members = [...bd.querySelectorAll('#nhDs input:checked')].map(i => Number(i.value));
      if (!ten) { toast('Chưa đặt tên nhóm.', 'error'); return; }
      if (!members.length) { toast('Chọn ít nhất một người.', 'error'); return; }
      try {
        const kq = await apiPost('/api/chat/rooms/group', { ten, members });
        closeModal();
        await taiDanhBa();
        moCuaSo({ roomId: kq.data.roomId, ten: kq.data.ten, loai: 'GROUP' });
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  async function xemThanhVien(c) {
    try {
      const kq = await apiGet('/api/chat/rooms/' + c.roomId + '/members');
      const ds = kq.data || [];
      const bd = openModal(`<h3 style="margin-top:0;">Thành viên — ${escapeHtml(c.ten)}</h3>
        <div style="max-height:320px;overflow:auto;">${ds.map(n => `<div style="display:flex;gap:8px;padding:5px 2px;align-items:center;">
          <span style="width:9px;height:9px;border-radius:50%;background:${nguoiOnline.has(Number(n.userId)) ? '#1e8e3e' : '#9aa0a6'};"></span>
          <b>${escapeHtml(n.hoTen)}</b><span style="color:#5f6368;font-size:12px;">${escapeHtml(n.boPhan)}</span>
          ${n.quanTri ? '<span style="font-size:11px;color:#1a73e8;">(quản trị nhóm)</span>' : ''}</div>`).join('')}</div>
        <div class="modal-actions"><button type="button" class="btn secondary" id="tvDong">Đóng</button></div>`);
      bd.querySelector('#tvDong').addEventListener('click', () => closeModal());
    } catch (e) { toast(e.message, 'error'); }
  }

  /* ============================== THÔNG BÁO RA WINDOWS ============================== */
  /* Khác Web Push: đây là `Notification` của CHÍNH trình duyệt, hiện được ngay cả khi đang mở phần
     mềm — bù đúng chỗ Web Push cố ý bỏ trống (push chỉ gửi khi người nhận KHÔNG online). */
  function coThongBao() { return typeof window.Notification !== 'undefined'; }

  function xinQuyenThongBao() {
    if (!coThongBao()) return;
    if (Notification.permission === 'granted' || Notification.permission === 'denied') { veBangXin(); return; }
    veBangXin();
  }

  /* Không tự bật hộp xin quyền lúc nạp trang: trình duyệt chặn nếu không có cử chỉ người dùng, và
     bật bất ngờ thì người ta bấm "Chặn" theo phản xạ — chặn rồi là rất khó mở lại. */
  function veBangXin() {
    const o = document.getElementById('chatBaoTB');
    if (!o) return;
    if (!coThongBao()) {
      o.innerHTML = '<div class="chat-bao">Máy/trình duyệt này không hiện được thông báo. Trên iPhone/iPad hãy thêm phần mềm ra màn hình chính rồi bật 🔔 ở thanh trên.</div>';
      return;
    }
    if (Notification.permission === 'granted') { o.innerHTML = ''; return; }
    if (Notification.permission === 'denied') {
      o.innerHTML = '<div class="chat-bao">Thông báo đang bị CHẶN. Bấm biểu tượng 🔒 cạnh địa chỉ trang → Thông báo → Cho phép.</div>';
      return;
    }
    o.innerHTML = '<div class="chat-bao"><span style="flex:1;">Bật thông báo để thấy tin mới ngay trên màn hình Windows.</span><button type="button" id="chatXinTB">Bật</button></div>';
    o.querySelector('#chatXinTB').addEventListener('click', () => {
      Notification.requestPermission().then(() => veBangXin()).catch(() => {});
    });
  }

  /* ================================================================================================
     🔴 v10.30 (Nguyen: *"thông báo có thể chạy bất kỳ đường dẫn nào"*).

     Nói thẳng sự thật kỹ thuật: **thông báo ra Windows BẮT BUỘC https** (hoặc localhost). Đó là luật
     của chính trình duyệt cho `Notification` và Service Worker — không có dòng mã nào bỏ qua được.
     Vào bằng `http://192.168.1.66:3000` thì Chrome/Edge chặn, không phải phần mềm từ chối.

     Nhưng "có báo hay không" thì **luôn chạy, ở mọi đường dẫn** — chỉ khác mức độ:
       · có https + đã cho phép  → hộp thông báo ra **màn hình Windows** (thấy cả khi thu nhỏ trình duyệt)
       · còn lại (http, hoặc chưa cho phép, hoặc Safari iOS) → **dải nổi NGAY TRONG TRANG** + badge đỏ
         + tiêu đề tab nhấp nháy. Bấm vào dải là mở đúng cửa sổ chat đó.
     ================================================================================================ */
  function baoTinMoi(m, tenHien) {
    if (coThongBao() && Notification.permission === 'granted') { baoWindows(m, tenHien); return; }
    baoTrongTrang(m, tenHien);
  }

  function baoTrongTrang(m, tenHien) {
    let o = document.getElementById('chatBaoNoi');
    if (!o) {
      o = document.createElement('div');
      o.id = 'chatBaoNoi';
      o.className = 'chat-bao-noi';
      document.body.appendChild(o);
    }
    o.innerHTML = `<b>${escapeHtml(tenHien || m.tenNguoiGui || 'Tin nhắn mới')}</b>
      <span>${escapeHtml(m.noiDung ? String(m.noiDung).slice(0, 90) : ('📎 ' + (m.tenFile || 'tệp')))}</span>`;
    o.classList.add('hien');
    clearTimeout(o.__t);
    o.__t = setTimeout(() => o.classList.remove('hien'), 6000);
    o.onclick = () => {
      o.classList.remove('hien');
      const p = dsPhong.find(x => Number(x.roomId) === Number(m.roomId));
      moCuaSo({ roomId: Number(m.roomId), ten: (p && p.ten) || m.tenNguoiGui, loai: (p && p.loai) || 'PRIVATE', doiTacId: p && p.doiTacId });
    };
  }

  function baoWindows(m, tenHien) {
    try {
      if (!coThongBao() || Notification.permission !== 'granted') return;
      const n = new Notification(tenHien || m.tenNguoiGui || 'Tin nhắn mới', {
        body: m.noiDung ? String(m.noiDung).slice(0, 160) : ('📎 ' + (m.tenFile || 'tệp')),
        tag: 'chat-' + m.roomId,          // cùng phòng thì THAY THẾ nhau, không xếp chồng
        icon: '/icons/icon-192.png',
        renotify: true
      });
      n.onclick = () => {
        window.focus();
        const p = dsPhong.find(x => Number(x.roomId) === Number(m.roomId));
        moCuaSo({ roomId: Number(m.roomId), ten: (p && p.ten) || m.tenNguoiGui, loai: (p && p.loai) || 'PRIVATE', doiTacId: p && p.doiTacId });
        n.close();
      };
    } catch (e) { /* một số trình duyệt chặn new Notification ngoài SW — bỏ qua */ }
  }

  /* Tiêu đề tab nhấp nháy khi còn tin chưa đọc mà tab đang ẩn. */
  function capNhatTitle() {
    if (nhayTitle) { clearInterval(nhayTitle); nhayTitle = null; }
    if (!tongChuaDoc) { document.title = tieuDeGoc; return; }
    let bat = false;
    document.title = '(' + tongChuaDoc + ') ' + tieuDeGoc;
    nhayTitle = setInterval(() => {
      bat = !bat;
      document.title = bat ? '💬 Tin nhắn mới' : '(' + tongChuaDoc + ') ' + tieuDeGoc;
    }, 1600);
  }

  /* ============================== ĐƯỜNG TRUYỀN (SSE) ============================== */
  /* v10.36: cho phân hệ khác (Zalo bán hàng) NGHE CHUNG đường truyền này thay vì mở thêm một
     EventSource nữa — máy chủ đẩy mọi sự kiện của một người vào cùng một kênh (chatBus.guiToi), nên
     'zalo-tin-moi' cũng về đây. Đăng ký TRƯỚC khi mở đường thì được xếp hàng, mở xong gắn sau. */
  const nguoiNgheNgoai = [];   // { kieu, fn }
  function nghe(kieu, fn) {
    if (!kieu || typeof fn !== 'function') return;
    nguoiNgheNgoai.push({ kieu, fn });
    if (es) es.addEventListener(kieu, fn);
  }

  function moDuong() {
    if (es) return;
    try { es = new EventSource('/api/chat/stream', { withCredentials: true }); }
    catch (e) { console.warn('[chat] khong mo duoc SSE:', e); return; }
    nguoiNgheNgoai.forEach(n => es.addEventListener(n.kieu, n.fn));

    let daSanSang = false;
    setTimeout(() => {
      if (daSanSang || !es) return;
      console.warn('[chat] CHUA noi duoc duong truyen thoi gian thuc (/api/chat/stream).');
      const n = document.getElementById('chatNut');
      if (n) n.title = 'Chat: chưa nối được đường truyền — tin mới sẽ không tự hiện.';
      cuaSo.forEach(c => { const g = c.el.querySelector('.chat-go'); if (g) { g.style.color = '#c0392b'; g.textContent = '⚠️ Chưa nối được máy chủ.'; } });
    }, 6000);

    es.addEventListener('san-sang', (ev) => {
      daSanSang = true;
      const d = JSON.parse(ev.data || '{}');
      nguoiOnline = new Set((d.online || []).map(Number));
      const n = document.getElementById('chatNut');
      if (n) n.title = 'Chat nội bộ';
      veLaiOnline();
    });
    es.addEventListener('doi-online', (ev) => {
      const d = JSON.parse(ev.data || '{}');
      if (d.online) nguoiOnline.add(Number(d.userId)); else nguoiOnline.delete(Number(d.userId));
      veLaiOnline();
    });
    es.addEventListener('tin-moi', (ev) => {
      const m = JSON.parse(ev.data || '{}');
      let c = cuaSo.find(x => Number(x.roomId) === Number(m.roomId));
      const p = dsPhong.find(x => Number(x.roomId) === Number(m.roomId));
      /* v10.30 (Nguyen: *"khi có tin nhắn mới nhảy ra cửa sổ mới luôn"*) — tự bật cửa sổ cho phòng
         chưa mở. `tuDong = true` nên KHÔNG cướp con trỏ khỏi ô đang gõ, và nếu hết chỗ mà mọi cửa
         sổ đều đang gõ dở thì thôi, chỉ báo badge + thông báo. */
      if (!c) {
        const ten = (p && p.ten) || m.tenNguoiGui || 'Tin nhắn mới';
        c = moCuaSo({ roomId: Number(m.roomId), ten, loai: (p && p.loai) || 'PRIVATE', doiTacId: p && p.doiTacId }, true);
      } else {
        c.dsTin.push(m); veTin(c);
      }
      const dangNhin = c && !c.el.classList.contains('thu') && document.visibilityState === 'visible'
        && document.activeElement === c.el.querySelector('textarea');
      if (dangNhin) { danhDauDaXem(c); return; }

      datBadge(tongChuaDoc + 1);
      if (p) { p.chuaDoc = (p.chuaDoc || 0) + 1; p.tinCuoi = m.noiDung || ('📎 ' + (m.tenFile || 'tệp')); }
      else taiDanhBa();                          // phòng mới chưa có trong danh sách
      if (danhBaMo) veDanhBa((document.getElementById('chatOTim').value || '').trim().toLowerCase());
      baoTinMoi(m, p && p.loai === 'GROUP' ? (m.tenNguoiGui + ' · ' + p.ten) : m.tenNguoiGui);
    });
    es.addEventListener('tin-thu-hoi', (ev) => {
      const d = JSON.parse(ev.data || '{}');
      const c = cuaSo.find(x => Number(x.roomId) === Number(d.roomId));
      if (!c) return;
      const m = c.dsTin.find(x => Number(x.id) === Number(d.id));
      if (m) { m.daXoa = true; m.noiDung = null; m.file = null; veTin(c); }
    });
    es.addEventListener('tin-xoa-han', (ev) => {
      const d = JSON.parse(ev.data || '{}');
      const c = cuaSo.find(x => Number(x.roomId) === Number(d.roomId));
      if (!c) return;
      const truoc = c.dsTin.length;
      c.dsTin = c.dsTin.filter(x => Number(x.id) !== Number(d.id));
      if (c.dsTin.length !== truoc) veTin(c);
    });
    /* v10.31: ai đó vừa đọc tới đâu -> cập nhật mốc rồi vẽ lại dòng "Đã xem". */
    es.addEventListener('da-xem', (ev) => {
      const d = JSON.parse(ev.data || '{}');
      const c = cuaSo.find(x => Number(x.roomId) === Number(d.roomId));
      if (!c) return;
      c.docCua = c.docCua || [];
      const n = c.docCua.find(x => Number(x.userId) === Number(d.userId));
      if (n) n.lastRead = Math.max(Number(n.lastRead) || 0, Number(d.messageId) || 0);
      else c.docCua.push({ userId: Number(d.userId), lastRead: Number(d.messageId) || 0, hoTen: '' });
      veTin(c);
    });
    es.addEventListener('dang-go', (ev) => {
      const d = JSON.parse(ev.data || '{}');
      const c = cuaSo.find(x => Number(x.roomId) === Number(d.roomId));
      if (!c) return;
      const g = c.el.querySelector('.chat-go');
      g.style.color = ''; g.textContent = (d.ten || 'Ai đó') + ' đang gõ…';
      clearTimeout(c.goTimer);
      c.goTimer = setTimeout(() => { g.textContent = ''; }, 3500);
    });
    es.addEventListener('phong-moi', () => { taiDanhBa(); });
    /* EventSource TỰ nối lại — không tự viết vòng lặp nối lại, dễ thành bão yêu cầu. */
    es.onerror = () => console.warn('[chat] duong truyen gian doan, trinh duyet se tu noi lai');
  }

  function veLaiOnline() {
    if (danhBaMo) veDanhBa((document.getElementById('chatOTim').value || '').trim().toLowerCase());
    cuaSo.forEach(c => {
      const ch = c.el.querySelector('.chat-dau .cham');
      if (ch && c.loai === 'PRIVATE') ch.classList.toggle('on', nguoiOnline.has(Number(c.doiTacId)));
    });
  }

  /* ============================== LẶT VẶT ============================== */
  function datBadge(n) {
    tongChuaDoc = Math.max(0, Number(n) || 0);
    const b = document.getElementById('chatBadge');
    if (b) {
      b.textContent = tongChuaDoc > 99 ? '99+' : tongChuaDoc;
      b.style.display = tongChuaDoc > 0 ? 'flex' : 'none';
    }
    capNhatTitle();
  }
  function chuDau(s) {
    const t = String(s || '?').trim().split(/\s+/);
    return ((t[t.length - 1] || '?')[0] || '?').toUpperCase();
  }
  /* 🔴 v10.29 — LƯỚI AN TOÀN CHO GIỜ. Máy chủ (gioMayChu trong routes/chat.js) nay trả chuỗi KHÔNG
     có 'Z'. Nhưng nếu ở đâu đó còn lọt chuỗi có 'Z' — dữ liệu cũ đang nằm trên màn, hay một đường
     khác chưa sửa — thì cắt 'Z' đi: giá trị đó là GIỜ MÁY CHỦ (giờ Việt Nam), KHÔNG phải UTC.
     Để nguyên 'Z' là trình duyệt cộng thêm 7 tiếng ⇒ tin gửi 00:15 hiện ra 07:15 (lỗi Nguyen gặp). */
  function gioNgan(d) {
    if (!d) return '';
    let s = String(d).replace(/Z$/, '').replace(/\.\d+$/, '');
    const t = new Date(s);
    if (isNaN(t)) return '';
    const cungNgay = t.toDateString() === new Date().toDateString();
    const gio = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
    return cungNgay ? gio : (String(t.getDate()).padStart(2, '0') + '/' + String(t.getMonth() + 1).padStart(2, '0') + ' ' + gio);
  }

  /* ============================== KHỞI ĐỘNG ============================== */
  async function khoiDong() {
    try {
      const s = await apiGet('/api/auth/session');
      toi = { userId: s.user.userId, hoTen: s.user.hoTen };
    } catch (e) { return; }
    let dem = null, loiKhoiDong = '';
    try { dem = await apiGet('/api/chat/unread'); }
    catch (e) {
      const m = String((e && e.message) || '');
      if (/Invalid object name|ChatM|ChatRooms/i.test(m)) loiKhoiDong = 'Chưa chạy database\\migration_v913.sql trên máy chủ (chưa có bảng chat).';
      else if (/404|Cannot GET|không tìm thấy|chưa nạp/i.test(m)) loiKhoiDong = 'Máy chủ chưa có /api/chat — chưa copy backend\\routes\\chat.js + utils\\chatBus.js + server.js, hoặc chưa pm2 restart.';
      else loiKhoiDong = m || 'Không hỏi được máy chủ.';
      console.error('[chat] khong khoi dong duoc:', e);
    }
    if (dem && dem.tat) return;
    dungKhung();
    if (loiKhoiDong) {
      const nut = document.getElementById('chatNut');
      nut.style.background = '#b06000';
      nut.title = 'Chat chưa chạy được — bấm để xem lý do';
      nut.innerHTML = '💬<span style="position:absolute;right:-2px;top:-2px;font-size:13px;">⚠️</span>';
      nut.addEventListener('click', (ev) => {
        ev.stopImmediatePropagation();
        toast('Chat chưa chạy được: ' + loiKhoiDong, 'error', 12000);
      }, true);
      return;
    }
    datBadge(dem.tong || 0);
    moDuong();
    /* Bấm vào thông báo đẩy -> '/#chat/<roomId>' -> mở thẳng cửa sổ đó. */
    const mo = (location.hash || '').match(/^#chat\/(\d+)$/);
    if (mo) {
      const rid = Number(mo[1]);
      try {
        const kq = await apiGet('/api/chat/rooms');
        dsPhong = kq.data || [];
        datBadge(kq.tongChuaDoc || 0);
        const p = dsPhong.find(x => Number(x.roomId) === rid);
        if (p) moCuaSo({ roomId: p.roomId, ten: p.ten, loai: p.loai, doiTacId: p.doiTacId });
        else batTatDanhBa(true);
      } catch (e) { batTatDanhBa(true); }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', khoiDong);
  else khoiDong();

  window.ChatNoiBo = {
    moDanhBa: () => batTatDanhBa(true),
    moCuaSo,
    nghe,                       // v10.36: nghe chung đường SSE (Zalo bán hàng dùng)
    duongDaMo: () => !!es,
    __trangThai: () => ({ toi, danhBaMo, soCuaSo: cuaSo.length, tongChuaDoc, quyenTB: coThongBao() ? Notification.permission : 'khong-ho-tro' })
  };
})();
