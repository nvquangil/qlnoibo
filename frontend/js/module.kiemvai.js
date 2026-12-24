/* ================================================================================================
   module.kiemvai.js  (v11.48)  —  KHO VẢI › KIỂM VẢI BẰNG CAMERA

   Nguyen 24/12/2026: "kết nối nhiều camera để soi vào cây vải đang chạy qua phát hiện khác thường như rút sợi,
   sọc, bẩn để cảnh báo. tìm kiếm dữ liệu vải lỗi để so sánh hoặc học dần để so. kết hợp API AI để soi báo".

   Bốn mục trên một tab (Kho vải › Kiểm vải, tab do module.khovai.js uỷ quyền sang đây — khuôn ModulePhanBoVip):
     1. Kiểm trực tiếp — chọn cây vải (gõ ký tự bất kỳ, lọc ngay), chọn camera, tốc độ ⇒ ▶ Bắt đầu; ảnh từng camera
        cập nhật, lỗi mới hiện ngay kèm tiếng bíp; bấm ✅ Lỗi thật / ❌ Báo giả ngay tại chỗ (= dữ liệu "học dần").
     2. Lịch sử & so sánh — tìm theo cây/loại/ngày/chữ; mở một lỗi ⇒ ảnh, kết luận AI, các lỗi GIỐNG đã xác nhận trước đó.
     3. Camera — thêm từ đầu ghi Hikvision / thủ công, thử kết nối, ngưỡng, vùng loại trừ (vẽ trên ảnh).
     4. Cấu hình & AI — nền vải (ngưỡng, lưới, học), AI (bật, chế độ, model), model YOLO .onnx, xuất bộ dữ liệu.
   Trình duyệt tự hỏi máy chủ mỗi 3 giây khi đang kiểm (người đứng máy đang mở màn này) — không mở SSE thứ hai.
   ================================================================================================ */
window.ModuleKiemVai = (function () {
  'use strict';
  const API = '/api/kiemvai';
  const TEN_LOAI = { RUT_SOI: 'Rút sợi', SOC: 'Sọc', BAN: 'Bẩn / đốm', LO: 'Lỗ / rách', KHAC: 'Khác' };
  const MAU_LOAI = { RUT_SOI: '#d32f2f', SOC: '#f57c00', BAN: '#6d4c41', LO: '#7b1fa2', KHAC: '#455a64' };
  let container = null, currentUser = null, perm = null, muc = 'truc', henPoll = null, daBip = new Set(), audioCtx = null, timSong = null;

  /* Bíp ngắn khi có lỗi mới — WebAudio, mở ở cú bấm đầu (trình duyệt chặn tự phát). */
  function moAudio() { try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { /* không có */ } }
  function bip(soLan) {
    try {
      moAudio(); if (!audioCtx) return;
      for (let i = 0; i < (soLan || 2); i++) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'square'; o.frequency.value = 1200; g.gain.value = 0.08;
        o.connect(g); g.connect(audioCtx.destination);
        const t = audioCtx.currentTime + i * 0.22; o.start(t); o.stop(t + 0.12);
      }
    } catch (e) { /* bỏ qua */ }
  }
  const nhan = (loai) => `<span style="background:${MAU_LOAI[loai] || '#455a64'};color:#fff;border-radius:3px;padding:1px 6px;font-size:12px;">${escapeHtml(TEN_LOAI[loai] || loai || '?')}</span>`;
  const pct = (v) => Math.round((Number(v) || 0) * 100) + '%';
  /* v11.51: chuỗi ISO có Z (Date của Node qua JSON) ⇒ đổi về giờ máy; chuỗi SQL CONVERT 120 ('2026-12-24 09:10:00') ⇒ cắt như cũ. */
  const gioNgan = (s) => {
    const t = String(s || '');
    if (/Z$|[+-]\d\d:\d\d$/.test(t)) {
      const d = new Date(t);
      if (!isNaN(d)) { const p = (n) => String(n).padStart(2, '0'); return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; }
    }
    return t.replace('T', ' ').slice(5, 19);
  };
  function dungPoll() { if (henPoll) { clearInterval(henPoll); henPoll = null; } if (timSong) { timSong.huy(); timSong = null; } }

  async function render(el, user, tabKey) {
    container = el; currentUser = user;
    const rawPerm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.KHOVAI || {});
    perm = effectivePerm(user, 'KHOVAI', 'kiemvai', rawPerm);
    dungPoll();
    container.innerHTML = `
      <div class="toolbar" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button class="btn ${muc === 'truc' ? '' : 'secondary'} kvk-muc" data-m="truc">🔍 Kiểm trực tiếp</button>
        <button class="btn ${muc === 'lichsu' ? '' : 'secondary'} kvk-muc" data-m="lichsu">📚 Lịch sử & so sánh</button>
        <button class="btn ${muc === 'camera' ? '' : 'secondary'} kvk-muc" data-m="camera">📷 Camera</button>
        <button class="btn ${muc === 'cauhinh' ? '' : 'secondary'} kvk-muc" data-m="cauhinh">⚙️ Cấu hình & AI</button>
        <span id="kvkTrangThai" style="font-size:13px;color:#5f6368;margin-left:8px;"></span>
      </div>
      <div id="kvkBody"><div class="empty-hint">Đang tải...</div></div>`;
    container.querySelectorAll('.kvk-muc').forEach(b => b.addEventListener('click', () => { muc = b.dataset.m; moAudio(); render(container, currentUser, tabKey); }));
    const body = container.querySelector('#kvkBody');
    let tt;
    try { tt = (await apiGet(API + '/trangthai')).data; }
    catch (e) { body.innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(e.message)}</div>`; return; }
    if (!tt.coBang) { body.innerHTML = `<div class="empty-hint" style="color:#c0392b;text-align:left;">${escapeHtml(tt.message || 'Chưa chạy migration_v940.')}</div>`; return; }
    if (muc === 'lichsu') return renderLichSu(body);
    if (muc === 'camera') return renderCamera(body);
    if (muc === 'cauhinh') return renderCauHinh(body);
    return renderTruc(body, tt);
  }

  /* ============================== 1. KIỂM TRỰC TIẾP ============================== */
  function dongTrangThai(tt) {
    if (!tt.phien) return '<span style="color:#8a8a8a;">● chưa kiểm</span>';
    if (tt.loi) return `<span style="color:#c0392b;">● ${escapeHtml(tt.loi)}</span>`;
    if (!tt.sanSang) return '<span style="color:#a06800;">● đang khởi động luồng soi vải...</span>';
    return `<span style="color:#137333;">● đang soi</span> <span style="color:#5f6368;">(${escapeHtml(tt.ghiChuModel || '')})</span>`;
  }
  async function renderTruc(body, tt) {
    if (!tt.phien) return renderBatDau(body, tt);
    const p = tt.phien;
    body.innerHTML = `
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
        <b style="font-size:16px;">Đang kiểm cây ${escapeHtml(p.maCay || '#' + p.id)}</b> ${p.tenVai ? '<span style="color:#5f6368;">' + escapeHtml(p.tenVai) + '</span>' : ''}
        <span id="kvkTomTat" style="color:#5f6368;font-size:13px;"></span>
        ${perm.canEdit ? '<button class="btn secondary small" id="kvkHocLai" title="Khi vừa chỉnh đèn/đổi cây mà chưa dừng phiên">🔁 Học lại nền</button><button class="btn small" id="kvkDung" style="background:#c0392b;">⏹ Dừng phiên</button>' : ''}
      </div>
      <div id="kvkCams" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;margin-bottom:10px;"></div>
      <h4 style="margin:8px 0 4px;">Lỗi phát hiện trong phiên <span id="kvkSoLoi" style="color:#5f6368;font-weight:400;"></span></h4>
      <div id="kvkLoiMoi" class="empty-hint" style="text-align:left;">Chưa có lỗi nào.</div>`;
    const nutDung = body.querySelector('#kvkDung');
    if (nutDung) nutDung.addEventListener('click', async () => {
      if (!confirm('Dừng phiên kiểm cây ' + (p.maCay || '#' + p.id) + '?')) return;
      try { await apiPost(API + '/phien/dung', {}); toast('Đã dừng phiên kiểm.', 'success'); render(container, currentUser); } catch (e) { toast(e.message, 'error'); }
    });
    const nutHoc = body.querySelector('#kvkHocLai');
    if (nutHoc) nutHoc.addEventListener('click', async () => { try { await apiPost(API + '/phien/hoclai', {}); toast('Đang học lại nền vải từng camera.', 'success'); } catch (e) { toast(e.message, 'error'); } });
    const ve = (t) => {
      container.querySelector('#kvkTrangThai').innerHTML = dongTrangThai(t);
      const q = t.phien || p;
      body.querySelector('#kvkTomTat').textContent = `bắt đầu ${gioNgan(q.batDau)} · ${q.soKhung || 0} khung · ${q.soLoi || 0} lỗi${q.tocDoMetPhut ? ' · ' + q.tocDoMetPhut + ' m/phút' : ''}`;
      const cams = body.querySelector('#kvkCams');
      const ts = Date.now();
      cams.innerHTML = (t.cameras || []).map(c => `<div style="border:1px solid #ddd;border-radius:6px;padding:6px;background:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;"><b>${escapeHtml(c.ten)}</b>
            <span style="font-size:12px;color:${c.ketNoi ? '#137333' : '#c0392b'};">${c.ketNoi ? '● nối' : '● mất ảnh'}</span></div>
          <img src="${API}/cameras/${c.id}/snapshot?t=${ts}" alt="" style="width:100%;height:auto;display:block;margin:4px 0;background:#eee;min-height:120px;" onerror="this.style.opacity=.3">
          <div style="font-size:12px;color:#5f6368;">${c.hocXong ? `đã học nền · ${c.khungDaXet} khung · bất thường ${c.tyLeBatThuong || 0}% · ${c.soLoi || 0} lỗi` : escapeHtml(c.ghiChu || 'đang học nền...')}${c.loi ? ` · <span style="color:#c0392b;">${escapeHtml(c.loi)}</span>` : ''}${c.ghiChu && c.hocXong ? ` · <span style="color:#a06800;">${escapeHtml(c.ghiChu)}</span>` : ''}</div>
        </div>`).join('') || '<div class="empty-hint">Không có camera nào trong phiên.</div>';
      const ds = t.loiMoi || [];
      body.querySelector('#kvkSoLoi').textContent = ds.length ? `(${ds.length} gần nhất)` : '';
      let moi = false;
      for (const d of ds) for (const id of d.ids) if (!daBip.has(id)) { daBip.add(id); moi = true; }
      if (moi) bip(2);
      const o = body.querySelector('#kvkLoiMoi');
      o.className = ds.length ? '' : 'empty-hint';
      o.innerHTML = ds.length ? ds.map(d => `<div style="display:flex;gap:10px;align-items:flex-start;border:1px solid #eee;border-left:4px solid ${MAU_LOAI[d.ds[0] && d.ds[0].loai] || '#999'};padding:6px 8px;margin:4px 0;background:#fff;">
          <a href="javascript:void(0)" class="kvk-xem" data-id="${d.ids[0]}"><img src="${API}/loi/${d.ids[0]}/anh" alt="" style="width:160px;height:auto;display:block;background:#eee;"></a>
          <div style="flex:1;font-size:13px;">
            <div><b>${gioNgan(d.luc)}</b> · ${escapeHtml(d.tenCamera)}${d.viTriMet != null ? ' · ≈ ' + d.viTriMet + ' m' : ''}</div>
            <div style="margin:3px 0;">${d.ds.map(x => `${nhan(x.loai)} ${pct(x.doTinCay)} <span style="color:#5f6368;">${escapeHtml(x.moTa || '')}</span>`).join('<br>')}</div>
            ${d.aiKetLuan ? `<div style="color:${d.aiCoLoi ? '#c0392b' : '#137333'};">🤖 ${escapeHtml(d.aiKetLuan)}</div>` : ''}
            ${perm.canEdit ? `<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
              <select class="kvk-loai" data-ids="${d.ids.join(',')}" style="width:130px;">${Object.keys(TEN_LOAI).map(k => `<option value="${k}" ${k === (d.ds[0] && d.ds[0].loai) ? 'selected' : ''}>${TEN_LOAI[k]}</option>`).join('')}</select>
              <button class="btn small kvk-that" data-ids="${d.ids.join(',')}">✅ Lỗi thật</button>
              <button class="btn small secondary kvk-gia" data-ids="${d.ids.join(',')}">❌ Báo giả</button>
              <button class="btn small secondary kvk-ai" data-id="${d.ids[0]}">🤖 Hỏi AI</button>
              <span class="kvk-kq" style="font-size:12px;color:#5f6368;"></span></div>` : ''}
          </div></div>`).join('') : 'Chưa có lỗi nào.';
      ganNutXacNhan(o, () => {});
    };
    ve(tt);
    henPoll = setInterval(async () => {
      if (!document.body.contains(body)) { dungPoll(); return; }
      try { const t = (await apiGet(API + '/trangthai')).data; if (!t.phien) { dungPoll(); render(container, currentUser); return; } ve(t); } catch (e) { /* mạng chập chờn */ }
    }, 3000);
  }

  /* Nút ✅/❌/🤖 trong danh sách lỗi (dùng ở cả Kiểm trực tiếp và Lịch sử). */
  function ganNutXacNhan(goc, sauKhiXong) {
    goc.querySelectorAll('.kvk-xem').forEach(a => a.addEventListener('click', () => moChiTiet(Number(a.dataset.id))));
    const xacNhan = async (b, laThat) => {
      const ids = b.dataset.ids.split(',').map(Number);
      const sel = b.parentElement.querySelector('.kvk-loai');
      const kq = b.parentElement.querySelector('.kvk-kq');
      try {
        for (const id of ids) await apiPut(API + '/loi/' + id + '/xacnhan', { laLoiThat: laThat, loai: sel ? sel.value : null });
        if (kq) kq.innerHTML = laThat ? '<b style="color:#137333;">đã chốt: lỗi thật</b>' : '<b style="color:#8a8a8a;">đã chốt: báo giả</b>';
        b.parentElement.querySelectorAll('button').forEach(x => x.disabled = true);
        sauKhiXong();
      } catch (e) { toast(e.message, 'error'); }
    };
    goc.querySelectorAll('.kvk-that').forEach(b => b.addEventListener('click', () => xacNhan(b, true)));
    goc.querySelectorAll('.kvk-gia').forEach(b => b.addEventListener('click', () => xacNhan(b, false)));
    goc.querySelectorAll('.kvk-ai').forEach(b => b.addEventListener('click', async () => {
      const kq = b.parentElement.querySelector('.kvk-kq'); if (kq) kq.textContent = 'đang hỏi AI...';
      b.disabled = true;
      try { const r = (await apiPost(API + '/loi/' + b.dataset.id + '/hoiai', {})).data; if (kq) kq.innerHTML = `<span style="color:${r.coLoi ? '#c0392b' : '#137333'};">🤖 ${escapeHtml(r.ketLuan || '')}</span> <span style="color:#8a8a8a;">(${escapeHtml(r.nha || '')} ${escapeHtml(r.model || '')}, ${Math.round((r.ms || 0) / 100) / 10}s)</span>`; }
      catch (e) { if (kq) kq.innerHTML = `<span style="color:#c0392b;">${escapeHtml(e.message)}</span>`; }
      finally { b.disabled = false; }
    }));
  }

  async function renderBatDau(body, tt) {
    let cams = [];
    try { cams = ((await apiGet(API + '/cameras')).data.rows || []).filter(c => c.TrangThai); } catch (e) { /* hiện lỗi ở dưới */ }
    container.querySelector('#kvkTrangThai').innerHTML = dongTrangThai(tt);
    body.innerHTML = `
      <div style="max-width:860px;">
        <h3 style="margin:0 0 6px;">Bắt đầu kiểm một cây vải</h3>
        <div class="form-row"><label>Cây vải</label>
          <input id="kvkTimCay" placeholder="Gõ mã cây / loại vải / màu — ký tự bất kỳ, lọc ngay" autocomplete="off" style="width:100%;">
          <div id="kvkDsCay" style="max-height:200px;overflow:auto;border:1px solid #ddd;display:none;background:#fff;"></div>
          <div id="kvkCayChon" style="font-size:13px;color:#137333;margin-top:3px;"></div>
          <span style="color:#5f6368;font-size:12px;">Cây chưa nhập kho thì gõ mã tay: </span><input id="kvkMaCayTay" placeholder="mã cây (tuỳ chọn)" style="width:200px;font-family:monospace;"></div>
        <div class="form-row"><label>Camera soi</label><div id="kvkChonCam">${cams.length ? cams.map(c => `<label style="font-weight:400;margin-right:12px;"><input type="checkbox" class="kvk-cam" value="${c.Id}" checked> ${escapeHtml(c.TenCamera)}${c.KhuVuc ? ' <span style="color:#5f6368;">(' + escapeHtml(c.KhuVuc) + ')</span>' : ''}</label>`).join('') : '<span style="color:#c0392b;">Chưa có camera soi vải nào đang bật — vào mục 📷 Camera thêm từ đầu ghi.</span>'}</div></div>
        <div class="form-row"><label>Tốc độ vải</label><input id="kvkTocDo" type="number" min="0" step="0.5" style="width:100px;" placeholder="m/phút"> <span style="color:#5f6368;font-size:12px;">m/phút — để quy vị trí lỗi ra mét từ đầu cây (trống = theo cấu hình).</span></div>
        <div class="form-row"><label>Ghi chú</label><input id="kvkGhiChu" style="width:100%;" maxlength="500"></div>
        ${perm.canEdit ? '<button class="btn" id="kvkBatDau" style="font-size:15px;">▶ Bắt đầu kiểm</button>' : '<span style="color:#8a8a8a;">Bạn chỉ có quyền xem.</span>'}
        <div style="margin-top:12px;color:#5f6368;font-size:12px;">Cách đặt camera: cố định, vuông góc mặt vải, đèn LED đều (không nắng/đèn nhấp nháy), khung hình <b>chỉ có vải</b>, chiều vải chạy ${'' /* huớng */}khai ở Cấu hình. Đầu phiên máy học nền vải ~20 khung rồi mới báo.</div>
      </div>`;
    let cayChon = null;
    const ds = body.querySelector('#kvkDsCay'), inp = body.querySelector('#kvkTimCay');
    const veDs = (rows) => {
      ds.style.display = rows.length ? '' : 'none';
      ds.innerHTML = rows.map(r => `<div class="kvk-cay" data-id="${r.CayID}" data-ma="${escapeHtml(r.MaCay)}" data-ten="${escapeHtml((r.TenLoaiVai || '') + (r.TenMau ? ' · ' + r.TenMau : ''))}" style="padding:5px 8px;border-bottom:1px solid #eee;cursor:pointer;">
          <b>${escapeHtml(r.MaCay)}</b> <span style="color:#5f6368;">${escapeHtml(r.TenLoaiVai || '')} · ${escapeHtml(r.TenMau || '')} · ${fmtNumber(r.KGCon)} kg còn · nhập ${escapeHtml(r.NgayNhap || '')}</span></div>`).join('');
      ds.querySelectorAll('.kvk-cay').forEach(d => d.addEventListener('click', () => {
        cayChon = { cayId: Number(d.dataset.id), maCay: d.dataset.ma, tenVai: d.dataset.ten };
        body.querySelector('#kvkCayChon').textContent = `✔ ${cayChon.maCay} — ${cayChon.tenVai}`;
        inp.value = cayChon.maCay; ds.style.display = 'none';
      }));
    };
    timSong = ganTimSong(inp, async (q, conMoi) => {
      try { const rows = (await apiGet(API + '/cay/tim?q=' + encodeURIComponent(q))).data; if (conMoi()) veDs(rows); } catch (e) { /* bỏ qua */ }
    }, { cho: 250 });
    inp.addEventListener('focus', () => { if (!inp.value) timSong.chayNgay(); });
    const nut = body.querySelector('#kvkBatDau');
    if (nut) nut.addEventListener('click', async () => {
      moAudio();
      const cameraIds = [...body.querySelectorAll('.kvk-cam:checked')].map(c => Number(c.value));
      if (!cameraIds.length) { toast('Chọn ít nhất một camera.', 'error'); return; }
      const maTay = body.querySelector('#kvkMaCayTay').value.trim();
      try {
        await apiPost(API + '/phien/batdau', { cayId: cayChon ? cayChon.cayId : null, maCay: cayChon ? cayChon.maCay : (maTay || null), tenVai: cayChon ? cayChon.tenVai : null,
          cameraIds, tocDoMetPhut: Number(body.querySelector('#kvkTocDo').value) || null, ghiChu: body.querySelector('#kvkGhiChu').value.trim() });
        daBip = new Set();
        toast('Bắt đầu kiểm. Máy đang học nền vải...', 'success');
        render(container, currentUser);
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  /* ============================== 2. LỊCH SỬ & SO SÁNH ============================== */
  async function renderLichSu(body) {
    body.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
        <input id="lsQ" placeholder="Tìm: mã cây, mô tả, camera, kết luận AI — gõ là lọc" autocomplete="off" style="min-width:280px;">
        <input id="lsMaCay" placeholder="Mã cây" style="width:150px;font-family:monospace;">
        <select id="lsLoai"><option value="">— Mọi loại —</option>${Object.keys(TEN_LOAI).map(k => `<option value="${k}">${TEN_LOAI[k]}</option>`).join('')}</select>
        <select id="lsXN"><option value="">— Mọi trạng thái —</option><option value="chua">Chưa xác nhận</option><option value="that">Lỗi thật</option><option value="gia">Báo giả</option></select>
        <input id="lsTu" type="date"> <input id="lsDen" type="date">
        <button class="btn secondary small" id="lsThongKe">📊 Thống kê 30 ngày</button>
        <a class="btn secondary small" href="${API}/xuat-bo-du-lieu" target="_blank" title="Ảnh + nhãn YOLO của lỗi đã chốt là lỗi thật — để huấn luyện model riêng">📦 Xuất bộ dữ liệu đã gán nhãn</a>
      </div>
      <div id="lsTK"></div>
      <div id="lsBang"><div class="empty-hint">Đang tải...</div></div>`;
    const g = (id) => body.querySelector('#' + id);
    const nap = async () => {
      const qs = new URLSearchParams();
      for (const [k, id] of [['q', 'lsQ'], ['maCay', 'lsMaCay'], ['loai', 'lsLoai'], ['xacNhan', 'lsXN'], ['tu', 'lsTu'], ['den', 'lsDen']]) { const v = g(id).value.trim(); if (v) qs.set(k, v); }
      try {
        const rows = (await apiGet(API + '/loi?' + qs.toString())).data;
        g('lsBang').innerHTML = rows.length ? `<table data-khongtim><thead><tr><th>Lúc</th><th>Cây</th><th>Camera</th><th>Loại</th><th>Tin cậy</th><th>Nguồn</th><th>AI</th><th>Vị trí</th><th>Trạng thái</th><th></th></tr></thead><tbody>
          ${rows.map(r => `<tr>
            <td style="white-space:nowrap;">${escapeHtml(gioNgan(r.ThoiGian))}</td>
            <td><b>${escapeHtml(r.MaCay || '')}</b>${r.TenVai ? '<br><span style="color:#5f6368;font-size:12px;">' + escapeHtml(r.TenVai) + '</span>' : ''}</td>
            <td>${escapeHtml(r.TenCamera || '#' + r.CameraId)}</td>
            <td>${nhan(r.LoaiXacNhan || r.LoaiLoi)}${r.LoaiXacNhan && r.LoaiXacNhan !== r.LoaiLoi ? `<br><span style="font-size:11px;color:#8a8a8a;">máy đoán: ${escapeHtml(TEN_LOAI[r.LoaiLoi] || r.LoaiLoi)}</span>` : ''}</td>
            <td>${pct(r.DoTinCay)}</td><td>${escapeHtml(r.Nguon)}</td>
            <td style="max-width:260px;font-size:12px;">${r.AIKetLuan ? escapeHtml(r.AIKetLuan) : '<span style="color:#bbb;">—</span>'}</td>
            <td>${r.ViTriMet != null ? '≈ ' + r.ViTriMet + ' m' : ''}</td>
            <td>${r.DaXacNhan ? (r.LaLoiThat ? '<b style="color:#137333;">lỗi thật</b>' : '<span style="color:#8a8a8a;">báo giả</span>') + (r.TenNguoiXacNhan ? '<br><span style="font-size:11px;color:#8a8a8a;">' + escapeHtml(r.TenNguoiXacNhan) + '</span>' : '') : '<span style="color:#a06800;">chưa xác nhận</span>'}</td>
            <td><button class="btn small secondary kvk-xem" data-id="${r.Id}">Xem / so sánh</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty-hint">Không có lỗi nào khớp.</div>';
        g('lsBang').querySelectorAll('.kvk-xem').forEach(b => b.addEventListener('click', () => moChiTiet(Number(b.dataset.id), nap)));
      } catch (e) { g('lsBang').innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(e.message)}</div>`; }
    };
    timSong = ganTimSong(g('lsQ'), () => nap(), { cho: 300 });
    ['lsMaCay', 'lsLoai', 'lsXN', 'lsTu', 'lsDen'].forEach(id => g(id).addEventListener('change', nap));
    g('lsMaCay').addEventListener('input', () => nap());
    g('lsThongKe').addEventListener('click', async () => {
      try {
        const t = (await apiGet(API + '/thongke?ngay=30')).data;
        g('lsTK').innerHTML = `<div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:8px;font-size:13px;">
          <div><b>Theo loại (${t.ngay} ngày)</b><table data-khongtim data-nostt><tr><th>Loại</th><th>Phát hiện</th><th>Lỗi thật</th><th>Báo giả</th></tr>${t.theoLoai.map(x => `<tr><td>${nhan(x.Loai)}</td><td>${x.SoLuong}</td><td>${x.LoiThat}</td><td>${x.BaoGia}</td></tr>`).join('') || '<tr><td colspan="4">—</td></tr>'}</table></div>
          <div><b>Cây nhiều lỗi nhất</b><table data-khongtim data-nostt><tr><th>Mã cây</th><th>Phát hiện</th><th>Lỗi thật</th></tr>${t.theoCay.map(x => `<tr><td>${escapeHtml(x.MaCay)}</td><td>${x.SoLuong}</td><td>${x.LoiThat}</td></tr>`).join('') || '<tr><td colspan="3">—</td></tr>'}</table></div></div>`;
      } catch (e) { toast(e.message, 'error'); }
    });
    nap();
  }

  async function moChiTiet(id, sauKhiXong) {
    let d;
    try { d = (await apiGet(API + '/loi/' + id)).data; } catch (e) { toast(e.message, 'error'); return; }
    const r = d.loi;
    const m = openModal(`<h3 style="margin:0 0 6px;">${nhan(r.LoaiXacNhan || r.LoaiLoi)} — cây ${escapeHtml(r.MaCay || '?')} · ${escapeHtml(r.TenCamera || '')} · ${escapeHtml(r.ThoiGian || '')}</h3>
      <div style="display:flex;gap:12px;flex-wrap:wrap;">
        <div style="flex:2;min-width:320px;"><img src="${API}/loi/${r.Id}/anh" alt="" style="max-width:100%;max-height:60vh;display:block;background:#eee;">
          <div style="font-size:12px;color:#5f6368;margin-top:3px;">Máy đoán: ${escapeHtml(TEN_LOAI[r.LoaiLoi] || r.LoaiLoi)} ${pct(r.DoTinCay)} (${escapeHtml(r.Nguon)}) · ${escapeHtml(r.MoTa || '')}${r.ViTriMet != null ? ' · vị trí ≈ ' + r.ViTriMet + ' m' : ''}</div>
          ${r.AIKetLuan ? `<div style="font-size:13px;margin-top:3px;">🤖 ${escapeHtml(r.AIKetLuan)}</div>` : ''}
          ${perm.canEdit ? `<div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
            <select class="kvk-loai" data-ids="${r.Id}" style="width:130px;">${Object.keys(TEN_LOAI).map(k => `<option value="${k}" ${k === (r.LoaiXacNhan || r.LoaiLoi) ? 'selected' : ''}>${TEN_LOAI[k]}</option>`).join('')}</select>
            <button class="btn small kvk-that" data-ids="${r.Id}">✅ Lỗi thật</button><button class="btn small secondary kvk-gia" data-ids="${r.Id}">❌ Báo giả</button>
            <button class="btn small secondary kvk-ai" data-id="${r.Id}">🤖 Hỏi AI</button><span class="kvk-kq" style="font-size:12px;color:#5f6368;">${r.DaXacNhan ? (r.LaLoiThat ? 'đã chốt: lỗi thật' : 'đã chốt: báo giả') : ''}</span></div>` : ''}
        </div>
        <div style="flex:1;min-width:220px;"><b>Lỗi giống đã xác nhận trước đó</b> <span style="color:#8a8a8a;font-size:12px;">(so bằng mã băm ảnh)</span>
          ${d.tuongTu.length ? d.tuongTu.map(t => `<div style="display:flex;gap:6px;align-items:center;margin:4px 0;"><img src="${API}/loi/${t.Id}/anh" alt="" style="width:90px;height:auto;background:#eee;">
            <div style="font-size:12px;">${nhan(t.LoaiXacNhan || t.LoaiLoi)} ${t.LaLoiThat ? '<b style="color:#137333;">lỗi thật</b>' : '<span style="color:#8a8a8a;">báo giả</span>'}<br>cây ${escapeHtml(t.MaCay || '?')} · ${escapeHtml(gioNgan(t.ThoiGian))}<br><span style="color:#8a8a8a;">khác ${t.khoangCach}/64</span></div></div>`).join('')
            : '<div class="empty-hint" style="text-align:left;">Chưa có lỗi đã xác nhận nào giống. Càng chốt ✅/❌ nhiều, phần so sánh càng có ích.</div>'}
        </div></div>`);
    m.querySelector('.modal').style.maxWidth = 'min(1100px, 96vw)';
    ganNutXacNhan(m, () => { if (sauKhiXong) sauKhiXong(); });
  }

  /* ============================== 3. CAMERA ============================== */
  async function renderCamera(body) {
    let d;
    try { d = (await apiGet(API + '/cameras')).data; } catch (e) { body.innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(e.message)}</div>`; return; }
    body.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        ${perm.canEdit ? '<button class="btn" id="cmDauGhi">📼 Thêm từ đầu ghi</button><button class="btn secondary" id="cmThem">➕ Thêm thủ công</button>' : ''}
        <button class="btn secondary" id="cmTai">🔄 Tải lại</button>
        <span style="color:#5f6368;font-size:12px;align-self:center;">Camera soi vải nằm chung bảng với camera PCCC, tách bằng mục đích. Ảnh lấy qua HTTP/ISAPI của đầu ghi.</span>
      </div>
      <table data-khongtim><thead><tr><th>Tên</th><th>Khu vực / máy</th><th>RTSP</th><th>Ngưỡng</th><th>Vùng loại trừ</th><th>Trạng thái</th><th style="width:330px;">Thao tác</th></tr></thead><tbody>
        ${(d.rows || []).map(c => `<tr><td><b>${escapeHtml(c.TenCamera)}</b></td><td>${escapeHtml(c.KhuVuc || '')}</td><td style="font-family:monospace;font-size:12px;">${escapeHtml(c.RtspUrl)}</td><td>${pct(c.NguongTinCay)}</td>
          <td>${c.IgnoreZones.length ? c.IgnoreZones.length + ' vùng' : '—'}</td><td>${c.TrangThai ? 'Bật' : '<span style="color:#8a8a8a;">Tắt</span>'}</td>
          <td style="white-space:nowrap;">${perm.canEdit ? `<button class="btn small secondary cm-thu" data-id="${c.Id}">🔌 Thử</button> <button class="btn small secondary cm-vung" data-id="${c.Id}">🖼️ Vùng loại trừ</button> <button class="btn small secondary cm-sua" data-id="${c.Id}">Sửa</button> <button class="btn small secondary cm-tt" data-id="${c.Id}" data-tt="${c.TrangThai ? 0 : 1}">${c.TrangThai ? 'Tắt' : 'Bật'}</button>` : ''} ${perm.canDelete ? `<button class="btn small cm-xoa" data-id="${c.Id}" style="background:#c0392b;">Xoá</button>` : ''}<span class="cm-kq" style="font-size:12px;color:#5f6368;margin-left:6px;"></span></td></tr>`).join('') || '<tr><td colspan="7" class="empty-hint">Chưa có camera soi vải. Bấm 📼 Thêm từ đầu ghi.</td></tr>'}
      </tbody></table>`;
    const rows = d.rows || [];
    body.querySelector('#cmTai').addEventListener('click', () => renderCamera(body));
    body.querySelectorAll('.cm-thu').forEach(b => b.addEventListener('click', async () => {
      const kq = b.parentElement.querySelector('.cm-kq'); kq.textContent = 'đang thử...';
      try { const r = (await apiPost(API + '/cameras/' + b.dataset.id + '/thu', {})).data;
        kq.innerHTML = `RTSP ${r.rtsp.ok ? '<b style="color:#137333;">✓</b>' : '<b style="color:#c0392b;">✗</b> ' + escapeHtml(r.rtsp.thongBao || '')} · Ảnh HTTP ${r.anh.ok ? '<b style="color:#137333;">✓ ' + Math.round(r.anh.kichThuoc / 1024) + ' KB</b>' : '<b style="color:#c0392b;">✗</b> ' + escapeHtml(r.anh.thongBao || '')}`;
      } catch (e) { kq.innerHTML = `<span style="color:#c0392b;">${escapeHtml(e.message)}</span>`; }
    }));
    body.querySelectorAll('.cm-tt').forEach(b => b.addEventListener('click', async () => { try { await apiPut(API + '/cameras/' + b.dataset.id + '/trangthai', { trangThai: Number(b.dataset.tt) }); renderCamera(body); } catch (e) { toast(e.message, 'error'); } }));
    body.querySelectorAll('.cm-xoa').forEach(b => b.addEventListener('click', async () => { if (!confirm('Xoá camera này?')) return; try { await apiDelete(API + '/cameras/' + b.dataset.id); renderCamera(body); } catch (e) { toast(e.message, 'error'); } }));
    body.querySelectorAll('.cm-sua').forEach(b => b.addEventListener('click', () => moFormCamera(body, rows.find(c => c.Id === Number(b.dataset.id)))));
    body.querySelectorAll('.cm-vung').forEach(b => b.addEventListener('click', () => moVungLoaiTru(body, rows.find(c => c.Id === Number(b.dataset.id)))));
    const nutThem = body.querySelector('#cmThem'); if (nutThem) nutThem.addEventListener('click', () => moFormCamera(body, null));
    const nutDG = body.querySelector('#cmDauGhi'); if (nutDG) nutDG.addEventListener('click', () => moFormDauGhi(body));
  }
  function moFormCamera(body, c) {
    const m = openModal(`<h3 style="margin:0 0 6px;">${c ? 'Sửa camera soi vải' : 'Thêm camera soi vải'}</h3>
      <div class="form-row"><label>Tên camera *</label><input id="cfTen" value="${escapeHtml(c ? c.TenCamera : '')}" maxlength="100" style="width:100%;"></div>
      <div class="form-row"><label>Khu vực / máy kiểm</label><input id="cfKV" value="${escapeHtml(c ? (c.KhuVuc || '') : '')}" maxlength="100" placeholder="VD: Máy kiểm vải số 1" style="width:100%;"></div>
      <div class="form-row"><label>Link RTSP *</label><input id="cfRtsp" value="${escapeHtml(c ? c.RtspUrl : '')}" placeholder="rtsp://user:pass@192.168.1.10:554/Streaming/Channels/102" style="width:100%;font-family:monospace;">
        <span style="color:#5f6368;font-size:12px;">Mật khẩu đang che "***" — giữ nguyên là không đổi. Ảnh nhận dạng lấy qua HTTP/ISAPI, cổng 80.</span></div>
      <div class="form-row"><label>Ngưỡng tin cậy (0.10–0.99)</label><input id="cfNg" type="number" step="0.05" min="0.1" max="0.99" value="${c ? c.NguongTinCay : 0.5}" style="width:100px;"> <span style="color:#5f6368;font-size:12px;">Hay báo giả thì tăng, bỏ sót thì giảm.</span></div>
      <div class="modal-actions"><button class="btn" id="cfLuu">💾 Lưu</button><button class="btn secondary" id="cfHuy">Huỷ</button></div>`);
    m.querySelector('#cfHuy').addEventListener('click', () => closeModal());
    m.querySelector('#cfLuu').addEventListener('click', async () => {
      const b = { tenCamera: m.querySelector('#cfTen').value.trim(), khuVuc: m.querySelector('#cfKV').value.trim(), rtspUrl: m.querySelector('#cfRtsp').value.trim(), nguongTinCay: Number(m.querySelector('#cfNg').value) || 0.5, trangThai: c ? c.TrangThai : 1, ignoreZones: c ? c.IgnoreZones : [] };
      try { if (c) await apiPut(API + '/cameras/' + c.Id, b); else await apiPost(API + '/cameras', b); closeModal(); toast('Đã lưu camera.', 'success'); renderCamera(body); } catch (e) { toast(e.message, 'error'); }
    });
  }
  async function moFormDauGhi(body) {
    let hang = [];
    try { hang = (await apiGet(API + '/hang')).data || []; } catch (e) { hang = []; }
    const m = openModal(`<h3 style="margin:0 0 6px;">📼 Thêm camera soi vải từ đầu ghi</h3>
      <div class="form-row"><label>Hãng</label><select id="dgHang">${hang.filter(h => h.ma !== 'tuNhap').map(h => `<option value="${h.ma}" ${h.ma === 'hikvision' ? 'selected' : ''}>${escapeHtml(h.ten)}</option>`).join('') || '<option value="hikvision">Hikvision</option>'}</select></div>
      <div class="form-row"><label>IP đầu ghi *</label><input id="dgIp" placeholder="192.168.1.238" style="font-family:monospace;"> cổng <input id="dgCong" type="number" value="554" style="width:80px;"></div>
      <div class="form-row"><label>Tài khoản *</label><input id="dgUser" value="admin"></div>
      <div class="form-row"><label>Mật khẩu *</label><input id="dgPass" type="password" autocomplete="new-password"></div>
      <div class="form-row"><label>Số kênh *</label><input id="dgSoKenh" type="number" min="1" max="64" value="4" style="width:80px;"> <span style="color:#5f6368;font-size:12px;">thử thật từng kênh, chỉ lưu kênh có luồng</span></div>
      <div class="form-row"><label>Tên gợi nhớ</label><input id="dgTen" value="Máy kiểm" maxlength="60"></div>
      <div class="form-row"><label>Khu vực / máy</label><input id="dgKV" placeholder="VD: Máy kiểm vải số 1"></div>
      <div id="dgKq" style="font-size:13px;color:#5f6368;margin:6px 0;"></div>
      <div class="modal-actions"><button class="btn secondary" id="dgThu">🔌 Thử các kênh</button><button class="btn" id="dgLuu">💾 Thử rồi lưu kênh có luồng</button><button class="btn secondary" id="dgHuy">Huỷ</button></div>`);
    const g = (id) => m.querySelector('#' + id);
    const than = () => ({ hang: g('dgHang').value, ip: g('dgIp').value.trim(), cong: Number(g('dgCong').value) || 554, user: g('dgUser').value.trim(), pass: g('dgPass').value, soKenh: Number(g('dgSoKenh').value) || 1, tenDauGhi: g('dgTen').value.trim(), khuVuc: g('dgKV').value.trim() });
    g('dgHuy').addEventListener('click', () => closeModal());
    const chay = async (chiThu) => {
      g('dgKq').textContent = 'Đang thử từng kênh (vài giây/kênh)...';
      try {
        const r = (await apiPost(API + '/cameras/daughi', Object.assign(than(), { chiThu }))).data;
        if (chiThu) g('dgKq').innerHTML = r.thu.map(x => `Kênh ${x.kenh}: ${x.ok ? '<b style="color:#137333;">có luồng</b>' : '<span style="color:#c0392b;">' + escapeHtml(x.thongBao || 'hỏng') + '</span>'}`).join('<br>');
        else { g('dgKq').innerHTML = `Đã thêm <b>${r.them}</b> camera.${r.boQua.length ? '<br>Bỏ qua: ' + r.boQua.map(escapeHtml).join('; ') : ''}${r.hong.length ? '<br>Kênh hỏng: ' + r.hong.map(x => 'Kênh ' + x.kenh + ' (' + escapeHtml(x.thongBao || '') + ')').join('; ') : ''}`; if (r.them) { toast('Đã thêm ' + r.them + ' camera soi vải.', 'success'); renderCamera(body); } }
      } catch (e) { g('dgKq').innerHTML = `<span style="color:#c0392b;">${escapeHtml(e.message)}</span>`; }
    };
    g('dgThu').addEventListener('click', () => chay(true));
    g('dgLuu').addEventListener('click', () => chay(false));
  }
  /* Vẽ vùng loại trừ bằng kéo chuột trên ảnh mới nhất (hộp tỷ lệ 0..1 — cùng khuôn PCCC). */
  function moVungLoaiTru(body, c) {
    let zones = (c.IgnoreZones || []).map(z => z.slice());
    const m = openModal(`<h3 style="margin:0 0 6px;">🖼️ Vùng loại trừ — ${escapeHtml(c.TenCamera)}</h3>
      <div style="color:#5f6368;font-size:12px;margin-bottom:4px;">Kéo chuột trên ảnh để khoanh vùng KHÔNG soi (mép bàn, thanh dẫn, nhãn, ánh đèn chói). Chưa có ảnh thì bấm 🔌 Thử ở bảng camera trước.</div>
      <div id="vzKhung" style="position:relative;display:inline-block;max-width:100%;"><img id="vzAnh" src="${API}/cameras/${c.Id}/snapshot?t=${Date.now()}" alt="" style="max-width:min(90vw,900px);display:block;user-select:none;-webkit-user-drag:none;" draggable="false"><div id="vzLop" style="position:absolute;left:0;top:0;right:0;bottom:0;cursor:crosshair;"></div></div>
      <div id="vzDs" style="font-size:12px;margin:6px 0;"></div>
      <div class="modal-actions"><button class="btn" id="vzLuu">💾 Lưu</button><button class="btn secondary" id="vzXoa">Xoá hết vùng</button><button class="btn secondary" id="vzHuy">Huỷ</button></div>`);
    const lop = m.querySelector('#vzLop'), anh = m.querySelector('#vzAnh');
    const ve = () => {
      lop.querySelectorAll('.vz-hop').forEach(x => x.remove());
      zones.forEach((z, i) => { const d = document.createElement('div'); d.className = 'vz-hop'; d.title = 'Bấm để xoá vùng ' + (i + 1);
        d.style.cssText = `position:absolute;left:${z[0] * 100}%;top:${z[1] * 100}%;width:${(z[2] - z[0]) * 100}%;height:${(z[3] - z[1]) * 100}%;border:2px solid #ff1744;background:rgba(255,23,68,.18);cursor:pointer;`;
        d.addEventListener('click', (e) => { e.stopPropagation(); zones.splice(i, 1); ve(); }); lop.appendChild(d); });
      m.querySelector('#vzDs').textContent = zones.length ? zones.map((z, i) => `vùng ${i + 1}: ${z.map(v => v.toFixed(2)).join(', ')}`).join(' · ') : 'Chưa có vùng nào.';
    };
    let bd = null, moi = null;
    const tyLe = (e) => { const r = lop.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
    lop.addEventListener('mousedown', (e) => { bd = tyLe(e); moi = document.createElement('div'); moi.style.cssText = 'position:absolute;border:2px dashed #ff1744;background:rgba(255,23,68,.1);'; lop.appendChild(moi); e.preventDefault(); });
    lop.addEventListener('mousemove', (e) => { if (!bd || !moi) return; const p = tyLe(e); const x1 = Math.min(bd[0], p[0]), y1 = Math.min(bd[1], p[1]), x2 = Math.max(bd[0], p[0]), y2 = Math.max(bd[1], p[1]); moi.style.cssText += `left:${x1 * 100}%;top:${y1 * 100}%;width:${(x2 - x1) * 100}%;height:${(y2 - y1) * 100}%;`; });
    const ket = (e) => { if (!bd) return; const p = tyLe(e); const z = [Math.min(bd[0], p[0]), Math.min(bd[1], p[1]), Math.max(bd[0], p[0]), Math.max(bd[1], p[1])].map(v => Math.round(v * 1000) / 1000); if (z[2] - z[0] > 0.01 && z[3] - z[1] > 0.01) zones.push(z); bd = null; if (moi) moi.remove(); moi = null; ve(); };
    lop.addEventListener('mouseup', ket); lop.addEventListener('mouseleave', (e) => { if (bd) ket(e); });
    anh.addEventListener('error', () => { m.querySelector('#vzDs').innerHTML = '<span style="color:#c0392b;">Chưa có ảnh của camera này — bấm 🔌 Thử ở bảng camera rồi mở lại.</span>'; });
    m.querySelector('#vzHuy').addEventListener('click', () => closeModal());
    m.querySelector('#vzXoa').addEventListener('click', () => { zones = []; ve(); });
    m.querySelector('#vzLuu').addEventListener('click', async () => {
      try { await apiPut(API + '/cameras/' + c.Id, { tenCamera: c.TenCamera, khuVuc: c.KhuVuc, rtspUrl: c.RtspUrl, nguongTinCay: c.NguongTinCay, trangThai: c.TrangThai, ignoreZones: zones }); closeModal(); toast('Đã lưu vùng loại trừ.', 'success'); renderCamera(body); } catch (e) { toast(e.message, 'error'); }
    });
    ve();
  }

  /* ============================== 4. CẤU HÌNH & AI ============================== */
  async function renderCauHinh(body) {
    let d, cams = [];
    try { d = (await apiGet(API + '/cauhinh')).data; cams = ((await apiGet(API + '/cameras')).data.rows || []); } catch (e) { body.innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(e.message)}</div>`; return; }
    const c = d.cauHinh, ai = d.ai;
    const o = (id, nhan, gt, extra, hint) => `<div class="form-row"><label>${nhan}</label><input id="${id}" type="number" ${extra || ''} value="${gt}" style="width:110px;" ${perm.canEdit ? '' : 'disabled'}> <span style="color:#5f6368;font-size:12px;">${hint || ''}</span></div>`;
    body.innerHTML = `
      <div style="max-width:900px;">
        <h3 style="margin:0 0 6px;">Nền vải (phát hiện bất thường, không cần model)</h3>
        <div class="form-row"><label>Chiều vải chạy trong khung hình</label><select id="chHuong" ${perm.canEdit ? '' : 'disabled'}><option value="doc" ${c.huongVai === 'doc' ? 'selected' : ''}>Dọc (từ trên xuống)</option><option value="ngang" ${c.huongVai === 'ngang' ? 'selected' : ''}>Ngang (trái sang phải)</option></select> <span style="color:#5f6368;font-size:12px;">để phân biệt rút sợi / sọc dọc với vết ngang</span></div>
        ${o('chFps', 'Khung xét mỗi giây / camera', c.fps, 'step="0.1" min="0.2" max="4"', 'đầu ghi cho ~2–4 ảnh/giây; nhiều camera thì giảm')}
        ${o('chZ', 'Ngưỡng bất thường (σ)', c.nguongZ, 'step="0.1" min="2" max="8"', 'nhỏ = nhạy (báo giả nhiều), lớn = bỏ sót. Mặc định 3.5')}
        ${o('chHoc', 'Số khung học nền đầu phiên', c.khungHoc, 'min="5" max="100"', 'đầu phiên để vải chạy đoạn đẹp qua camera')}
        ${o('chAlpha', 'Tốc độ nền tự cập nhật (alpha)', c.alpha, 'step="0.005" min="0.005" max="0.3"', '"học dần": ánh sáng trôi, vải hơi đổi tông vẫn không báo')}
        ${o('chLienTiep', 'Thấy ở mấy khung liên tiếp mới báo', c.lienTiep, 'min="1" max="3"', 'vải chạy nhanh thì để 1')}
        ${o('chIm', 'Im sau khi báo (giây / camera)', c.imGiay, 'step="0.5" min="0.5" max="30"', 'một lỗi trôi qua khung hình không báo 5 lần')}
        <div class="form-row"><label>Lưới ô</label><input id="chCot" type="number" min="8" max="48" value="${c.luoiCot}" style="width:70px;" ${perm.canEdit ? '' : 'disabled'}> × <input id="chHang" type="number" min="6" max="36" value="${c.luoiHang}" style="width:70px;" ${perm.canEdit ? '' : 'disabled'}> <span style="color:#5f6368;font-size:12px;">ô; ảnh phân tích rộng</span> <input id="chRong" type="number" min="160" max="960" step="32" value="${c.rongXuLy}" style="width:80px;" ${perm.canEdit ? '' : 'disabled'}> <span style="color:#5f6368;font-size:12px;">px (lớn = thấy sợi mảnh hơn, nặng CPU hơn)</span></div>
        ${o('chTocDo', 'Tốc độ vải mặc định (m/phút)', c.tocDoMetPhut, 'step="0.5" min="0" max="200"', 'quy vị trí lỗi ra mét')}
        <h3 style="margin:14px 0 6px;">🤖 AI xem ảnh (Gemini / ChatGPT)</h3>
        <div style="font-size:13px;color:#5f6368;margin-bottom:4px;">${ai ? `Khoá API lấy từ <b>Báo cáo › AI rà soát › Cấu hình</b>: Gemini ${ai.coGemini ? '<span style="color:#137333;">● có</span>' : '<span style="color:#c0392b;">● chưa</span>'} (${escapeHtml(ai.geminiModel || '')}) · ChatGPT ${ai.coOpenai ? '<span style="color:#137333;">● có</span>' : '<span style="color:#c0392b;">● chưa</span>'} (${escapeHtml(ai.openaiModel || '')}) · đang ưu tiên <b>${escapeHtml(ai.nhaCungCap)}</b>.` : 'Chưa nạp được cấu hình AI rà soát.'} Ảnh vải đi ra máy chủ của Google/OpenAI — mỗi lần hỏi tính tiền theo ảnh.</div>
        <div class="form-row"><label><input type="checkbox" id="chAiBat" ${c.ai.bat ? 'checked' : ''} ${perm.canEdit ? '' : 'disabled'}> Bật AI</label></div>
        <div class="form-row"><label>Chế độ</label><select id="chAiCheDo" ${perm.canEdit ? '' : 'disabled'}><option value="xacnhan" ${c.ai.cheDo === 'xacnhan' ? 'selected' : ''}>Chỉ hỏi khi máy nghi (rẻ)</option><option value="dinhky" ${c.ai.cheDo === 'dinhky' ? 'selected' : ''}>Hỏi đều theo chu kỳ (soi độc lập, tốn hơn)</option></select>
          cách nhau tối thiểu <input id="chAiGiay" type="number" min="5" max="600" value="${c.ai.moiGiay}" style="width:80px;" ${perm.canEdit ? '' : 'disabled'}> giây</div>
        <div class="form-row"><label>Model riêng cho kiểm vải</label><input id="chAiModel" value="${escapeHtml(c.ai.model || '')}" placeholder="trống = model của AI rà soát" style="width:260px;font-family:monospace;" ${perm.canEdit ? '' : 'disabled'}> <span style="color:#5f6368;font-size:12px;">cần model nhận ảnh (gemini-*-flash/pro, gpt-4o/gpt-5…)</span></div>
        <div class="form-row"><label><input type="checkbox" id="chAiLoc" ${c.ai.locBaoGia ? 'checked' : ''} ${perm.canEdit ? '' : 'disabled'}> AI nói không có lỗi thì tự đánh dấu "báo giả"</label> <span style="color:#5f6368;font-size:12px;">mặc định tắt: để người đứng máy chốt</span></div>
        <div class="form-row"><label>Thử AI với ảnh camera</label><select id="chAiCam">${cams.map(x => `<option value="${x.Id}">${escapeHtml(x.TenCamera)}</option>`).join('')}</select> <button class="btn small secondary" id="chAiThu">🧪 Hỏi thử</button> <span id="chAiKq" style="font-size:12px;color:#5f6368;"></span></div>
        <h3 style="margin:14px 0 6px;">Model YOLO lỗi vải (.onnx, tuỳ chọn)</h3>
        <div class="form-row"><label>Đường dẫn model</label><input id="chOnnx" value="${escapeHtml(c.modelOnnx || '')}" placeholder="services/kiemvai/models/vai_loi.onnx" style="width:100%;font-family:monospace;" ${perm.canEdit ? '' : 'disabled'}>
          <span style="color:#5f6368;font-size:12px;">${c.modelOnnx ? (d.modelOnnxCo ? '<span style="color:#137333;">● có file</span>' : '<span style="color:#c0392b;">● không thấy file trên máy chủ</span>') : 'Chưa khai — chỉ dùng phát hiện trên nền + AI.'} Tên lớp của model có chữ hole / stain / thread / stripe thì tự ánh xạ sang Lỗ / Bẩn / Rút sợi / Sọc. Huấn luyện từ chính lỗi đã chốt: 📚 Lịch sử › 📦 Xuất bộ dữ liệu.</span></div>
        <div style="display:flex;gap:8px;margin-top:10px;">${perm.canEdit ? '<button class="btn" id="chLuu">💾 Lưu cấu hình</button>' : ''}<span id="chKq" style="font-size:13px;color:#5f6368;"></span></div>
      </div>`;
    const g = (id) => body.querySelector('#' + id);
    const nutLuu = g('chLuu');
    if (nutLuu) nutLuu.addEventListener('click', async () => {
      const moi = { huongVai: g('chHuong').value, fps: Number(g('chFps').value), nguongZ: Number(g('chZ').value), khungHoc: Number(g('chHoc').value), alpha: Number(g('chAlpha').value),
        lienTiep: Number(g('chLienTiep').value), imGiay: Number(g('chIm').value), luoiCot: Number(g('chCot').value), luoiHang: Number(g('chHang').value), rongXuLy: Number(g('chRong').value),
        tocDoMetPhut: Number(g('chTocDo').value), modelOnnx: g('chOnnx').value.trim(),
        ai: { bat: g('chAiBat').checked, cheDo: g('chAiCheDo').value, moiGiay: Number(g('chAiGiay').value), model: g('chAiModel').value.trim(), locBaoGia: g('chAiLoc').checked } };
      try { await apiPut(API + '/cauhinh', moi); toast('Đã lưu cấu hình kiểm vải (phiên đang chạy nhận ngay).', 'success'); renderCauHinh(body); } catch (e) { toast(e.message, 'error'); }
    });
    g('chAiThu').addEventListener('click', async () => {
      const kq = g('chAiKq'); kq.textContent = 'đang hỏi AI (vài giây)...';
      try { const r = (await apiPost(API + '/cauhinh/thuai', { cameraId: Number(g('chAiCam').value) })).data;
        kq.innerHTML = `<span style="color:${r.coLoi ? '#c0392b' : '#137333'};">${r.coLoi ? 'CÓ lỗi: ' + escapeHtml(r.loi.map(l => (TEN_LOAI[l.loai] || l.loai) + (l.moTa ? ' (' + l.moTa + ')' : '')).join('; ')) : 'không thấy lỗi'}</span> — ${escapeHtml(r.nhanXet || '')} <span style="color:#8a8a8a;">(${escapeHtml(r.nha)} ${escapeHtml(r.model)}, ${Math.round((r.ms || 0) / 100) / 10}s${r.token ? ', ' + r.token + ' token' : ''})</span>`;
      } catch (e) { kq.innerHTML = `<span style="color:#c0392b;">${escapeHtml(e.message)}</span>`; }
    });
  }

  return { render, __kiem: { TEN_LOAI, MAU_LOAI } };
})();
