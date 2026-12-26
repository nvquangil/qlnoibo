/* ================================================================================================
   module.pccc.js  (v10.88)  —  PCCC: GIÁM SÁT & CẢNH BÁO CHÁY/KHÓI QUA CAMERA IP

   Hai phần, cùng file:
     A. CẢNH BÁO TOÀN CỤC — tự chạy khi tải trang, KHÔNG cần mở mục PCCC:
        nghe 'pccc_emergency' qua ĐƯỜNG SSE SẴN CÓ của chat (ChatNoiBo.nghe) — dự án không có
        Socket.io và cấm mở EventSource thứ hai (module.zalo.js:41). Popup đỏ toàn màn + còi (WebAudio,
        không cần file âm thanh) + nút xác nhận. Lúc tải trang hỏi /alerts/moi để người vào muộn vẫn thấy.
     B. TRANG QUẢN LÝ — mục menu PCCC, 3 tab: camera · lichsu · cauhinh (key = MaChucNang, migration_v930).
     v11.54 (Nguyen 24/12: "A+C — nhớ báo giả chỉ theo hình ảnh, ảnh gửi AI để xác minh"): cảnh báo bị máy TỰ LỌC (giống báo giả
        đã học / AI nói không) chỉ hiện toast nhẹ qua 'pccc_tu_loc' (không popup, không còi), nằm trong Lịch sử với badge "Tự lọc";
        bấm ✅ Cháy thật ở đó là máy bỏ mẫu đã lọc nhầm. Tab Kênh báo có mục 🧠 Học báo giả & AI; nút 🤖 Hỏi AI ở Lịch sử.

   Còi: trình duyệt chặn âm thanh khi chưa có thao tác người dùng. Mở AudioContext ở cú bấm/phím ĐẦU
   TIÊN trên trang để lúc cháy còi kêu được; vẫn bị chặn thì popup hiện nút "🔊 Bật còi" thật to.
   ================================================================================================ */
window.ModulePCCC = (function () {
  'use strict';
  let container = null, currentUser = null, activeTab = 'camera';

  function getTabs() {
    return [
      { key: 'camera', label: '📹 Camera' },
      { key: 'lichsu', label: '🔥 Lịch sử cảnh báo' },
      { key: 'cauhinh', label: '⚙️ Kênh báo' }
    ];
  }
  const nhanLoai = (l) => String(l).toUpperCase() === 'FIRE' ? '🔥 CHÁY' : '💨 KHÓI';
  const phanTram = (x) => Math.round(Number(x || 0) * 100) + '%';

  /* ============================== A. CÒI ============================== */
  let audioCtx = null, coiNodes = null;
  function moAudio() {
    try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { /* không có WebAudio */ }
  }
  ['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, moAudio, { once: true, passive: true }));
  function batCoi() {
    moAudio();
    if (!audioCtx || audioCtx.state !== 'running' || coiNodes) return audioCtx && audioCtx.state === 'running';
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), lfo = audioCtx.createOscillator(), lfoGain = audioCtx.createGain();
    osc.type = 'sawtooth'; osc.frequency.value = 800;
    lfo.type = 'triangle'; lfo.frequency.value = 0.9; lfoGain.gain.value = 350;   // quét 450–1150 Hz
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    gain.gain.value = 0.25;
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); lfo.start();
    coiNodes = { osc, lfo, gain };
    return true;
  }
  function tatCoi() {
    if (!coiNodes) return;
    try { coiNodes.osc.stop(); coiNodes.lfo.stop(); } catch (e) { /* đã dừng */ }
    coiNodes = null;
  }

  /* ============================== A. POPUP ============================== */
  let popupId = null;
  function hienCanhBao(d) {
    if (!d || !d.id) return;
    popupId = d.id;
    let el = document.getElementById('__pcccAlert');
    if (!el) {
      el = document.createElement('div');
      el.id = '__pcccAlert';
      el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(160,0,0,.96);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;font-family:inherit;';
      document.body.appendChild(el);
    }
    const coiBat = d.coi === false ? true : batCoi();   // cấu hình tắt còi ⇒ coi như "đã bật" để không hiện nút
    el.innerHTML = `
      <div style="font-size:clamp(28px,6vw,56px);font-weight:900;letter-spacing:2px;animation:pcccNhay 1s infinite;">🚨 ${nhanLoai(d.loai)} 🚨</div>
      <div style="font-size:clamp(18px,3vw,28px);margin:6px 0 2px;"><b>${escapeHtml(d.tenCamera || '')}</b>${d.khuVuc ? ' — ' + escapeHtml(d.khuVuc) : ''}</div>
      <div style="opacity:.9;margin-bottom:10px;">Độ tin cậy ${phanTram(d.doTinCay)} · ${escapeHtml(fmtDateTime(d.luc) || '')} · #${d.id}</div>
      ${d.aiKetLuan ? `<div style="opacity:.95;margin:-4px 0 10px;font-size:15px;background:rgba(0,0,0,.25);padding:4px 10px;border-radius:6px;">🤖 ${escapeHtml(d.aiKetLuan)}</div>` : ''}
      ${d.anhUrl ? `<img src="${escapeHtml(d.anhUrl)}" alt="Ảnh hiện trường" style="max-width:min(92vw,900px);max-height:52vh;border:4px solid #fff;border-radius:6px;background:#000;">` : '<div style="opacity:.8;">(không có ảnh)</div>'}
      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:16px;">
        ${coiBat ? '' : '<button id="pcccBatCoi" style="font-size:20px;padding:12px 22px;background:#ffd600;color:#000;border:0;border-radius:8px;font-weight:700;cursor:pointer;">🔊 Bật còi</button>'}
        <button id="pcccTatCoi" style="font-size:16px;padding:12px 18px;background:#444;color:#fff;border:0;border-radius:8px;cursor:pointer;">🔇 Tắt còi</button>
        <button id="pcccXuLy" style="font-size:18px;padding:12px 22px;background:#fff;color:#a00;border:0;border-radius:8px;font-weight:700;cursor:pointer;">✅ Đã xử lý — cháy thật</button>
        <button id="pcccGia" style="font-size:16px;padding:12px 18px;background:#ffe0b2;color:#5a3600;border:0;border-radius:8px;cursor:pointer;">🚫 Báo giả</button>
      </div>
      <div style="margin-top:10px;font-size:13px;opacity:.8;">Xác nhận ở đây sẽ tắt cảnh báo trên MỌI máy đang mở.</div>
      <style>@keyframes pcccNhay{0%,100%{opacity:1}50%{opacity:.35}}</style>`;
    const nutBat = el.querySelector('#pcccBatCoi');
    if (nutBat) nutBat.addEventListener('click', () => { if (batCoi()) nutBat.remove(); });
    el.querySelector('#pcccTatCoi').addEventListener('click', tatCoi);
    el.querySelector('#pcccXuLy').addEventListener('click', () => xacNhan(d.id, true));
    el.querySelector('#pcccGia').addEventListener('click', () => xacNhan(d.id, false));
    try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification(nhanLoai(d.loai) + ' — ' + (d.tenCamera || ''), { body: d.khuVuc || '', tag: 'pccc' }); } catch (e) { /* bỏ qua */ }
  }
  function dongPopup() {
    tatCoi(); popupId = null;
    const el = document.getElementById('__pcccAlert');
    if (el) el.remove();
  }
  async function xacNhan(id, laChayThat, ghiChu) {
    try {
      await apiPut(`/api/pccc/alerts/${id}/confirm`, { laChayThat, ghiChu: ghiChu || null });
      if (popupId === id) dongPopup();
      toast(laChayThat ? 'Đã ghi nhận: cháy thật, đã xử lý.' : 'Đã ghi nhận: báo giả.', 'success');
      return true;
    } catch (e) { toast('Không xác nhận được: ' + e.message, 'error'); return false; }
  }
  function khoiDongToanCuc() {
    const gan = () => {
      if (!window.ChatNoiBo || typeof window.ChatNoiBo.nghe !== 'function') return false;
      window.ChatNoiBo.nghe('pccc_emergency', (ev) => { try { hienCanhBao(JSON.parse(ev.data || '{}')); } catch (e) { console.error('[pccc]', e); } });
      window.ChatNoiBo.nghe('pccc_da_xac_nhan', (ev) => { try { const d = JSON.parse(ev.data || '{}'); if (popupId && Number(d.id) === Number(popupId)) dongPopup(); } catch (e) { /* bỏ qua */ } });
      /* v11.54: máy TỰ LỌC (giống báo giả đã học / AI nói không) — toast nhẹ, không popup, không còi; chỉ ai có mục PCCC trên menu. */
      window.ChatNoiBo.nghe('pccc_tu_loc', (ev) => {
        try {
          const d = JSON.parse(ev.data || '{}');
          if (!document.querySelector('#navMenu a.nav-fn[data-code="PCCC"]')) return;
          toast(`🛈 Tự lọc cảnh báo #${d.id} — ${d.tenCamera || ''}: ${d.lyDo || ''}. Xem PCCC › Lịch sử; nếu là cháy thật hãy bấm ✅ Cháy thật ở đó.`, 'info', 9000);
        } catch (e) { /* bỏ qua */ }
      });
      return true;
    };
    if (!gan()) { let n = 0; const t = setInterval(() => { if (gan() || ++n > 20) clearInterval(t); }, 500); }
    /* Người vào muộn: cảnh báo chưa xác nhận trong 24h vẫn phải thấy. Chưa đăng nhập ⇒ 401 ⇒ bỏ qua. */
    setTimeout(async () => {
      try {
        const ds = (await apiGet('/api/pccc/alerts/moi')).data || [];
        if (ds.length) { const c = ds[0]; hienCanhBao({ id: c.Id, tenCamera: c.TenCamera, khuVuc: c.KhuVuc, loai: c.LoaiCanhBao, doTinCay: c.DoTinCay, luc: c.ThoiGianPhatHien, anhUrl: c.DuongDanAnh ? `/api/pccc/alerts/${c.Id}/anh` : null }); }
      } catch (e) { /* chưa đăng nhập / chưa migration — im lặng */ }
    }, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', khoiDongToanCuc);
  else khoiDongToanCuc();

  /* ============================== B. TRANG QUẢN LÝ ============================== */
  async function render(el, user, tabKey) {
    container = el; currentUser = user;
    if (tabKey) activeTab = tabKey;
    const rawPerm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.PCCC || {});
    const perm = effectivePerm(user, 'PCCC', activeTab, rawPerm);
    container.innerHTML = '<div id="pcBody"><div class="empty-hint">Đang tải...</div></div>';
    if (activeTab === 'lichsu') return renderLichSu(perm);
    if (activeTab === 'cauhinh') return renderCauHinh(perm);
    return renderCamera(perm);
  }

  /* v10.90 — giám sát chạy NGAY TRONG Node (luồng phụ), không còn tiến trình Python. Ba trạng thái
     giữ nguyên nghĩa; lý do luôn hiện THẲNG ở đây, không bắt ai đi đọc `pm2 logs`. */
  function dongWorker(w) {
    if (!w) return '';
    const noi = w.trongNode === false ? 'worker ngoài' : 'trong QLNoiBo';
    if (!w.dangChay) {
      return `<span style="color:#c0392b;">● Giám sát KHÔNG chạy</span>`
        + (w.loi ? `<div style="color:#c0392b;background:#fdecea;border:1px solid #f5c6c2;border-radius:4px;padding:6px 8px;margin-top:4px;max-width:900px;">${escapeHtml(w.loi)}</div>`
                 : ` <span style="color:#5f6368;">(bấm <b>▶ Bật giám sát</b>, hoặc <code>pm2 restart qlnoibo</code>)</span>`);
    }
    if (w.sanSang === false) {
      return `<span style="color:#a06800;">● Đã bật nhưng CHƯA giám sát được</span>`
        + `<div style="color:#a06800;background:#fff8e1;border:1px solid #ffe082;border-radius:4px;padding:6px 8px;margin-top:4px;max-width:900px;">`
        + `${escapeHtml(w.loi || 'đang nạp model...')}`
        + `<div style="color:#5f6368;margin-top:3px;">Sửa xong <b>tự nhận trong 30 giây</b> — không cần <code>pm2 restart</code>.</div></div>`;
    }
    return `<span style="color:#137333;">● Đang giám sát (${escapeHtml(noi)})</span> <span style="color:#5f6368;">`
      + `(model ${escapeHtml(w.model || '')}${(w.tenLop || []).length ? ' · lớp: ' + escapeHtml((w.tenLop || []).join(', ')) : ''}`
      + `${w.soCanhBao ? ' · đã báo ' + w.soCanhBao : ''}${w.soLanDungLai ? ' · dựng lại ' + w.soLanDungLai + ' lần' : ''}`
      + `${w.soMauGia != null ? ' · nhớ ' + w.soMauGia + ' mẫu báo giả' + (w.hocBat === false ? ' (tắt)' : '') : ''}${w.aiBat ? ' · AI xác minh' : ''}${w.aiCuoi ? ' · AI lần gần nhất: ' + (w.aiCuoi.ok ? 'OK' : '<span style="color:#c0392b;">LỖI (xem Kênh báo)</span>') : ''}${w.soTuLocGom ? ' · gom ' + w.soTuLocGom + ' lần lọc trùng' : ''}${w.hocThieuCot ? ' · <span style="color:#c0392b;">chưa chạy migration_v941</span>' : ''})</span>`;
  }

  /* ---------- Tab Camera ---------- */
  async function renderCamera(perm) {
    const body = container.querySelector('#pcBody');
    let d;
    try { d = (await apiGet('/api/pccc/cameras')).data; } catch (e) { body.innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(e.message)}</div>`; return; }
    if (!d.coBang) { body.innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(d.message || '')}</div>`; return; }
    const rows = d.rows || [];
    const ttCam = (id) => (d.worker && d.worker.cameras && d.worker.cameras[String(id)]) || null;
    body.innerHTML = `
      <div class="toolbar" style="display:block;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          ${perm.canCreate ? '<button class="btn" id="pcDauGhi">📼 Thêm từ đầu ghi</button>' : ''}
          ${perm.canEdit ? '<button class="btn secondary" id="pcQuet">🔍 Quét mạng nội bộ</button>' : ''}
          ${perm.canCreate ? '<button class="btn secondary" id="pcThem">➕ Thêm thủ công</button>' : ''}
          <button class="btn secondary" id="pcTai">🔄 Tải lại</button>
          ${perm.canEdit ? `<button class="btn small secondary" id="pcBatGs">${d.worker && d.worker.dangChay ? '⏸ Dừng giám sát' : '▶ Bật giám sát'}</button>` : ''}
        </div>
        <div style="font-size:13px;margin-top:6px;">${dongWorker(d.worker)}</div>
        <div class="empty-hint" style="text-align:left;padding:4px 0 0;">Sửa/bật/tắt camera là giám sát nhận <b>ngay</b> (không đợi nhịp 5 phút). Ảnh lấy qua <b>HTTP/ISAPI</b> của camera — không cần RTSP cho việc nhận dạng.</div>
      </div>
      <table><thead><tr><th>Tên</th><th>Khu vực</th><th>RTSP</th><th>Ngưỡng</th><th>Vùng loại trừ</th><th>Kết nối</th><th>Trạng thái</th><th style="width:330px">Thao tác</th></tr></thead>
      <tbody>${rows.map(c => { const t = ttCam(c.Id); return `<tr>
        <td><b>${escapeHtml(c.TenCamera)}</b></td><td>${escapeHtml(c.KhuVuc || '')}</td>
        <td style="font-family:monospace;font-size:12px;max-width:260px;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(c.RtspUrl)}">${escapeHtml(c.RtspUrl.replace(/\/\/[^@]*@/, '//***@'))}</td>
        <td>${phanTram(c.NguongTinCay)}</td>
        <td>${c.IgnoreZones.length ? c.IgnoreZones.length + ' vùng' + (c.IgnoreZones.some(z => z[4]) ? ' (' + c.IgnoreZones.filter(z => z[4] === 'SMOKE').length + ' chỉ khói, ' + c.IgnoreZones.filter(z => z[4] === 'FIRE').length + ' chỉ lửa)' : '') : '<span style="color:#8a8a8a;">—</span>'}</td>
        <td>${!c.TrangThai ? '<span style="color:#8a8a8a;">tắt</span>' : (t ? (t.ketNoi ? '<span style="color:#137333;">● nối</span>' : `<span style="color:#c0392b;" title="${escapeHtml(t.loi || '')}">● mất</span>`) : '<span style="color:#a06800;">chờ worker</span>')}</td>
        <td>${c.TrangThai ? '<span class="badge success">Bật</span>' : '<span class="badge">Tắt</span>'}</td>
        <td>
          <button class="btn small secondary act-vung" data-id="${c.Id}" title="Vẽ vùng loại trừ trên ảnh chụp">🖼️ Vùng loại trừ</button>
          ${perm.canEdit ? `<button class="btn small secondary act-sua" data-id="${c.Id}">Sửa</button>
          <button class="btn small secondary act-bat" data-id="${c.Id}" data-tt="${c.TrangThai ? 0 : 1}">${c.TrangThai ? 'Tắt' : 'Bật'}</button>` : ''}
          ${perm.canDelete ? `<button class="btn small danger act-xoa" data-id="${c.Id}">Xoá</button>` : ''}
        </td></tr>`; }).join('') || '<tr><td colspan="8" class="empty-hint">Chưa có camera nào. Bấm ➕ Thêm camera.</td></tr>'}</tbody></table>`;
    body.querySelector('#pcTai').addEventListener('click', () => renderCamera(perm));
    const nutThem = body.querySelector('#pcThem');
    if (nutThem) nutThem.addEventListener('click', () => moFormCamera(null, perm));
    const nutDG = body.querySelector('#pcDauGhi');
    if (nutDG) nutDG.addEventListener('click', () => moFormDauGhi(perm));
    const nutQuet = body.querySelector('#pcQuet');
    if (nutQuet) nutQuet.addEventListener('click', () => moQuetMang(perm));
    const nutGs = body.querySelector('#pcBatGs');
    if (nutGs) nutGs.addEventListener('click', async () => {
      const dang = d.worker && d.worker.dangChay;
      nutGs.disabled = true;
      try {
        const r = (await apiPost('/api/pccc/giamsat/' + (dang ? 'dung' : 'bat'), {})).data || {};
        if (!dang && r.ok === false) toast(r.loi || 'Chưa bật được.', 'error');
        else toast(dang ? 'Đã dừng giám sát.' : 'Đã bật giám sát.', 'success');
      } catch (e) { toast(e.message, 'error'); }
      renderCamera(perm);
    });
    body.querySelectorAll('.act-sua').forEach(b => b.addEventListener('click', () => moFormCamera(rows.find(x => x.Id === Number(b.dataset.id)), perm)));
    body.querySelectorAll('.act-vung').forEach(b => b.addEventListener('click', () => moVungLoaiTru(rows.find(x => x.Id === Number(b.dataset.id)), perm)));
    body.querySelectorAll('.act-bat').forEach(b => b.addEventListener('click', async () => {
      try { await apiPut(`/api/pccc/cameras/${b.dataset.id}/trangthai`, { trangThai: Number(b.dataset.tt) }); renderCamera(perm); }
      catch (e) { toast(e.message, 'error'); }
    }));
    body.querySelectorAll('.act-xoa').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Xoá camera này? (Camera đã có cảnh báo sẽ không xoá được — hãy Tắt.)')) return;
      try { await apiDelete(`/api/pccc/cameras/${b.dataset.id}`); toast('Đã xoá.', 'success'); renderCamera(perm); }
      catch (e) { toast(e.message, 'error'); }
    }));
  }

  function moFormCamera(c, perm) {
    const m = openModal(`<h3 style="margin:0 0 8px;">${c ? 'Sửa camera' : 'Thêm camera'}</h3>
      <div class="form-row"><label>Tên camera *</label><input id="pcTen" value="${escapeHtml(c ? c.TenCamera : '')}" maxlength="100"></div>
      <div class="form-row"><label>Khu vực</label><input id="pcKhuVuc" value="${escapeHtml(c ? (c.KhuVuc || '') : '')}" maxlength="100" placeholder="VD: Xưởng may 1, Kho vải"></div>
      <div class="form-row"><label>Link RTSP (ưu tiên sub-stream) *</label><input id="pcRtsp" value="${escapeHtml(c ? c.RtspUrl : '')}" maxlength="500" placeholder="rtsp://user:pass@192.168.1.10:554/Streaming/Channels/102" style="font-family:monospace;">
        <span style="color:#5f6368;font-size:12px;">Hikvision: <code>/Streaming/Channels/102</code> (kênh 1, sub-stream) · Dahua: <code>/cam/realmonitor?channel=1&amp;subtype=1</code></span></div>
      <div class="form-row"><label>Ngưỡng tin cậy (0.10 – 0.99)</label><input id="pcNguong" type="number" step="0.01" min="0.1" max="0.99" value="${c ? c.NguongTinCay : 0.65}">
        <span style="color:#5f6368;font-size:12px;">Hay báo giả thì tăng (0.75). Bỏ sót thì giảm. Mặc định 0.65.</span></div>
      <div class="form-row"><label><input type="checkbox" id="pcBat" ${!c || c.TrangThai ? 'checked' : ''}> Bật giám sát</label></div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;"><button class="btn" id="pcLuu">💾 Lưu</button>
        <button class="btn secondary" id="pcThu">🔌 Thử kết nối</button><button class="btn secondary" id="pcHuy">Huỷ</button></div>
      <div id="pcKqThu" style="font-size:13px;margin-top:6px;"></div>`);
    m.querySelector('#pcHuy').addEventListener('click', () => closeModal());
    /* Thử TRƯỚC khi lưu: phân biệt được sai mật khẩu / sai kênh / không mở cổng, và cho biết ảnh
       HTTP có lấy được không — vì chính ảnh HTTP mới là thứ bộ nhận dạng dùng (phương án B). */
    m.querySelector('#pcThu').addEventListener('click', async () => {
      const o = m.querySelector('#pcKqThu');
      o.textContent = 'Đang thử (tối đa ~10 giây)...';
      try {
        const r = (await apiPost('/api/pccc/thu', { rtspUrl: m.querySelector('#pcRtsp').value.trim() })).data;
        o.innerHTML = `<div>RTSP: ${r.rtsp.ok ? '<b style="color:#137333;">● ' + escapeHtml(r.rtsp.thongBao) + '</b>' : '<b style="color:#c0392b;">● ' + escapeHtml(r.rtsp.thongBao) + '</b>'}</div>`
          + `<div>Ảnh HTTP (bộ nhận dạng dùng cái này): ${r.anh.ok ? '<b style="color:#137333;">● ' + escapeHtml(r.anh.thongBao) + '</b>' : '<b style="color:#c0392b;">● ' + escapeHtml(r.anh.thongBao) + '</b>'}</div>`
          + (r.anh.ok ? '' : '<div style="color:#a06800;">⚠️ Không có ảnh HTTP thì camera này <b>không giám sát được</b> (Node không giải mã RTSP). Kiểm tài khoản, hoặc camera EZVIZ phải bật trong app.</div>');
      } catch (e) { o.innerHTML = `<span style="color:#c0392b;">Lỗi: ${escapeHtml(e.message)}</span>`; }
    });
    m.querySelector('#pcLuu').addEventListener('click', async () => {
      const body = {
        tenCamera: m.querySelector('#pcTen').value, khuVuc: m.querySelector('#pcKhuVuc').value, rtspUrl: m.querySelector('#pcRtsp').value,
        nguongTinCay: Number(m.querySelector('#pcNguong').value), trangThai: m.querySelector('#pcBat').checked ? 1 : 0,
        ignoreZones: c ? c.IgnoreZones : []
      };
      try {
        if (c) await apiPut(`/api/pccc/cameras/${c.Id}`, body); else await apiPost('/api/pccc/cameras', body);
        toast('Đã lưu camera.', 'success'); closeModal(); renderCamera(perm);
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  /* ============================================================================================
     v10.90 — THÊM TỪ ĐẦU GHI (Nguyen 13/12: *"đầu ghi hkvision"*)

     Một đầu ghi = một IP + một tài khoản + N kênh. Máy chủ dựng link theo mẫu của hãng rồi THỬ THẬT
     từng kênh (RTSP OPTIONS+DESCRIBE có digest auth) — chỉ lưu kênh nào thật sự có luồng.
     Nhờ vậy không ai phải gõ 16 link bằng tay, và cũng không lưu nhầm 16 link chết.
     ============================================================================================ */
  async function moFormDauGhi(perm) {
    let dm;
    try { dm = (await apiGet('/api/pccc/hang')).data; } catch (e) { toast(e.message, 'error'); return; }
    const m = openModal(`<h3 style="margin:0 0 6px;">📼 Thêm camera từ đầu ghi</h3>
      <div class="empty-hint" style="text-align:left;margin:0 0 8px;">Khai <b>một lần</b> IP + tài khoản đầu ghi, hệ thống dựng link cho từng kênh rồi <b>thử thật</b> — chỉ lưu kênh nào có luồng.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div class="form-row"><label>Hãng</label><select id="dgHang">${(dm.hang || []).filter(h => h.ma !== 'tuNhap').map(h => `<option value="${h.ma}" ${h.ma === 'hikvision' ? 'selected' : ''}>${escapeHtml(h.ten)}</option>`).join('')}<option value="tuNhap">Khác — tự dán đường dẫn</option></select>
          <span id="dgGhiChu" style="color:#5f6368;font-size:12px;"></span></div>
        <div class="form-row"><label>IP đầu ghi *</label><input id="dgIp" placeholder="192.168.1.108" style="font-family:monospace;"></div>
        <div class="form-row"><label>Tài khoản *</label><input id="dgUser" value="admin"></div>
        <div class="form-row"><label>Mật khẩu *</label><input id="dgPass" type="password" autocomplete="new-password"></div>
        <div class="form-row"><label>Số kênh *</label><input id="dgSoKenh" type="number" min="1" max="64" value="8"></div>
        <div class="form-row"><label>Cổng RTSP</label><input id="dgCong" type="number" value="554"></div>
        <div class="form-row"><label>Tên gợi nhớ</label><input id="dgTen" value="Đầu ghi" maxlength="60"></div>
        <div class="form-row"><label>Khu vực</label><input id="dgKhuVuc" placeholder="VD: Xưởng may 1"></div>
      </div>
      <div class="form-row" id="dgDuongRieng" style="display:none;"><label>Đường dẫn riêng (dùng <code>{ch}</code> cho số kênh)</label><input id="dgDuong" placeholder="/cam/realmonitor?channel={ch}&amp;subtype=1" style="font-family:monospace;"></div>
      <div class="form-row"><label><input type="checkbox" id="dgPhu" checked> Dùng <b>sub-stream</b> (nhẹ CPU — nên bật)</label></div>
      <div id="dgKq" style="margin-top:8px;max-height:40vh;overflow:auto;"></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        <button class="btn secondary" id="dgThu">🔌 Thử các kênh</button>
        <button class="btn" id="dgLuu" disabled>💾 Lưu các kênh chạy được</button>
        <button class="btn secondary" id="dgDong">Đóng</button>
        <span id="dgTrangThai" style="color:#5f6368;font-size:13px;"></span>
      </div>`);
    const g = (id) => m.querySelector('#' + id);
    const ghiChuHang = () => {
      const h = (dm.hang || []).find(x => x.ma === g('dgHang').value);
      g('dgGhiChu').textContent = h ? (h.ghiChu || '') : '';
      g('dgDuongRieng').style.display = g('dgHang').value === 'tuNhap' ? '' : 'none';
    };
    g('dgHang').addEventListener('change', ghiChuHang); ghiChuHang();
    const than = () => ({
      hang: g('dgHang').value, ip: g('dgIp').value.trim(), cong: Number(g('dgCong').value) || 554,
      user: g('dgUser').value.trim(), pass: g('dgPass').value, soKenh: Number(g('dgSoKenh').value) || 1,
      tenDauGhi: g('dgTen').value.trim(), khuVuc: g('dgKhuVuc').value.trim(),
      duongDanRieng: g('dgHang').value === 'tuNhap' ? g('dgDuong').value.trim() : '',
      dungPhu: g('dgPhu').checked
    });
    g('dgDong').addEventListener('click', () => closeModal());
    g('dgThu').addEventListener('click', async () => {
      g('dgTrangThai').textContent = 'Đang thử từng kênh (có thể mất ~10–30 giây)...';
      g('dgThu').disabled = true;
      try {
        const r = (await apiPost('/api/pccc/cameras/daughi', Object.assign(than(), { chiThu: true }))).data;
        const ok = (r.thu || []).filter(x => x.ok).length;
        g('dgKq').innerHTML = `<table><thead><tr><th>Kênh</th><th>Kết quả</th><th>Link</th></tr></thead><tbody>${
          (r.thu || []).map(x => `<tr><td>${x.kenh}</td>
            <td>${x.ok ? '<span style="color:#137333;">● ' + escapeHtml(x.thongBao) + '</span>' : '<span style="color:#c0392b;">● ' + escapeHtml(x.thongBao) + '</span>'}</td>
            <td style="font-family:monospace;font-size:11px;">${escapeHtml(x.rtsp)}</td></tr>`).join('')}</tbody></table>`;
        g('dgTrangThai').innerHTML = `<b>${ok}/${(r.thu || []).length}</b> kênh có luồng.`;
        g('dgLuu').disabled = ok === 0;
      } catch (e) { g('dgTrangThai').textContent = 'Lỗi: ' + e.message; }
      g('dgThu').disabled = false;
    });
    g('dgLuu').addEventListener('click', async () => {
      g('dgLuu').disabled = true; g('dgTrangThai').textContent = 'Đang lưu...';
      try {
        const r = (await apiPost('/api/pccc/cameras/daughi', than())).data;
        toast(`Đã thêm ${r.them} camera.` + (r.boQua.length ? ` Bỏ qua ${r.boQua.length} (đã có).` : ''), 'success');
        closeModal(); renderCamera(perm);
      } catch (e) { g('dgTrangThai').textContent = 'Lỗi: ' + e.message; g('dgLuu').disabled = false; }
    });
  }

  /* v10.90 — QUÉT MẠNG NỘI BỘ: ONVIF WS-Discovery + quét cổng 554. Chỉ ra ĐỊA CHỈ IP (link RTSP cần
     tài khoản nên không quét ra được) — bấm một dòng là mở sang hộp "Thêm từ đầu ghi" điền sẵn IP. */
  async function moQuetMang(perm) {
    const m = openModal(`<h3 style="margin:0 0 6px;">🔍 Quét camera trong mạng nội bộ</h3>
      <div class="empty-hint" style="text-align:left;margin:0 0 8px;">Hỏi ONVIF (thiết bị tự khai hãng/model) <b>và</b> quét cổng 554 cả dải. Mất ~5–15 giây. Chỉ quét dải nội bộ.</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <label>Dải <input id="qmDai" placeholder="192.168.1" style="width:140px;font-family:monospace;"> <span style="color:#5f6368;font-size:12px;">(để trống = mọi dải của máy chủ)</span></label>
        <button class="btn" id="qmChay">🔍 Quét</button>
        <span id="qmTT" style="color:#5f6368;font-size:13px;"></span>
      </div>
      <div id="qmKq" style="margin-top:10px;max-height:52vh;overflow:auto;"></div>
      <div style="margin-top:10px;"><button class="btn secondary" id="qmDong">Đóng</button></div>`);
    m.querySelector('#qmDong').addEventListener('click', () => closeModal());
    m.querySelector('#qmChay').addEventListener('click', async () => {
      const tt = m.querySelector('#qmTT');
      tt.textContent = 'Đang quét...'; m.querySelector('#qmChay').disabled = true;
      try {
        const r = (await apiPost('/api/pccc/quet', { dai: m.querySelector('#qmDai').value.trim() })).data;
        tt.textContent = `Dải ${(r.dai || []).join(', ') || '—'} · thấy ${(r.thietBi || []).length} thiết bị.`;
        m.querySelector('#qmKq').innerHTML = (r.thietBi || []).length
          ? `<table><thead><tr><th>Địa chỉ IP</th><th>Hãng / model (ONVIF khai)</th><th>Cổng 554</th><th></th></tr></thead><tbody>${
            r.thietBi.map(d => `<tr><td style="font-family:monospace;"><b>${escapeHtml(d.ip)}</b></td>
              <td>${escapeHtml([d.hang, d.model].filter(Boolean).join(' · ')) || '<span style="color:#8a8a8a;">không khai (ONVIF tắt)</span>'}</td>
              <td>${d.cong554 ? '<span style="color:#137333;">● mở</span>' : '<span style="color:#8a8a8a;">—</span>'}</td>
              <td><button class="btn small secondary qmThem" data-ip="${escapeHtml(d.ip)}">Dùng IP này →</button></td></tr>`).join('')}</tbody></table>`
          : `<div class="empty-hint">Không thấy thiết bị nào. Camera có thể tắt ONVIF và đổi cổng RTSP — vẫn thêm tay được bằng <b>📼 Thêm từ đầu ghi</b>.</div>`;
        m.querySelectorAll('.qmThem').forEach(b => b.addEventListener('click', async () => {
          closeModal(); await moFormDauGhi(perm);
          const o = document.querySelector('#dgIp'); if (o) { o.value = b.dataset.ip; o.focus(); }
        }));
      } catch (e) { tt.textContent = 'Lỗi: ' + e.message; }
      m.querySelector('#qmChay').disabled = false;
    });
  }

  /* Vẽ vùng loại trừ: kéo chuột trên ảnh snapshot. Toạ độ lưu theo TỶ LỆ 0..1 của ảnh (không phụ thuộc
     kích thước hiển thị hay độ phân giải luồng). */
  function moVungLoaiTru(c, perm) {
    let zones = (c.IgnoreZones || []).map(z => z.slice());
    const m = openModal(`<h3 style="margin:0 0 6px;">🖼️ Vùng loại trừ — ${escapeHtml(c.TenCamera)}</h3>
      <div class="empty-hint" style="text-align:left;margin:0 0 6px;">Kéo chuột trên ảnh để khoanh vùng <b>bỏ qua</b> (bàn là hơi nước, cửa sổ nắng, đèn sưởi…). Phát hiện có <b>tâm</b> nằm trong vùng sẽ không báo — vùng gắn nhãn <b>chỉ KHÓI</b> / <b>chỉ LỬA</b> thì lớp kia trong vùng <b>vẫn báo</b> (v11.61). Ảnh chụp do worker cập nhật mỗi ~30 giây.</div>
      <div id="pcKhung" style="position:relative;display:inline-block;max-width:100%;border:1px solid #ccc;background:#000;">
        <img id="pcAnh" src="/api/pccc/cameras/${c.Id}/snapshot?t=${Date.now()}" style="display:block;max-width:min(90vw,960px);max-height:60vh;" alt="">
        <canvas id="pcVe" style="position:absolute;left:0;top:0;cursor:crosshair;"></canvas>
      </div>
      <div id="pcTuoi" style="font-size:12px;color:#5f6368;margin-top:4px;"></div>
      <div id="pcDsVung" style="margin-top:8px;font-size:13px;"></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        ${perm.canEdit ? '<button class="btn" id="pcLuuVung">💾 Lưu vùng</button>' : ''}
        ${/* v11.61: lớp cho VÙNG MỚI vẽ — "chỉ KHÓI" thì lửa thật trong vùng vẫn báo. Vùng cũ giữ nhãn (zones = c.IgnoreZones.map(z => z.slice())). */''}
        <select id="pcLoaiVungMoi" title="Áp cho vùng vẽ tiếp theo"><option value="">Vùng mới: bỏ MỌI phát hiện</option><option value="SMOKE" selected>Vùng mới: chỉ bỏ KHÓI (lửa vẫn báo)</option><option value="FIRE">Vùng mới: chỉ bỏ LỬA (khói vẫn báo)</option></select>
        <button class="btn secondary" id="pcXoaHet">🧹 Xoá hết vùng</button>
        <button class="btn secondary" id="pcTaiAnh">🔄 Ảnh mới</button>
        <button class="btn secondary" id="pcDong">Đóng</button>
      </div>`);
    const img = m.querySelector('#pcAnh'), cv = m.querySelector('#pcVe'), ds = m.querySelector('#pcDsVung'), tuoi = m.querySelector('#pcTuoi');
    let dangKeo = null;
    const ve = () => {
      cv.width = img.clientWidth; cv.height = img.clientHeight;
      const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
      zones.forEach((z, i) => {
        g.fillStyle = 'rgba(255,0,0,.25)'; g.strokeStyle = '#e53935'; g.lineWidth = 2;
        const x = z[0] * cv.width, y = z[1] * cv.height, w = (z[2] - z[0]) * cv.width, h = (z[3] - z[1]) * cv.height;
        g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h);
        g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText(String(i + 1) + (z[4] ? (z[4] === 'SMOKE' ? ' KHÓI' : ' LỬA') : ''), x + 6, y + 18);
      });
      if (dangKeo) { g.strokeStyle = '#ffd600'; g.setLineDash([6, 4]); g.strokeRect(dangKeo.x0, dangKeo.y0, dangKeo.x1 - dangKeo.x0, dangKeo.y1 - dangKeo.y0); g.setLineDash([]); }
      ds.innerHTML = zones.length ? zones.map((z, i) => `<span style="display:inline-block;margin:2px 6px 2px 0;padding:2px 8px;background:#fdecea;border-radius:10px;">#${i + 1} [${z.slice(0, 4).map(v => v.toFixed(2)).join(', ')}]${z[4] ? ' <b>' + (z[4] === 'SMOKE' ? 'chỉ khói' : 'chỉ lửa') + '</b>' : ' mọi lớp'} <a href="javascript:void(0)" data-i="${i}" class="pcBoVung" title="Bỏ vùng này">✕</a></span>`).join('')
        : '<span style="color:#8a8a8a;">Chưa có vùng nào.</span>';
      ds.querySelectorAll('.pcBoVung').forEach(a => a.addEventListener('click', () => { zones.splice(Number(a.dataset.i), 1); ve(); }));
    };
    const toaDo = (ev) => { const r = cv.getBoundingClientRect(); const p = ev.touches ? ev.touches[0] : ev; return { x: Math.min(Math.max(p.clientX - r.left, 0), cv.width), y: Math.min(Math.max(p.clientY - r.top, 0), cv.height) }; };
    const batDau = (ev) => { if (!perm.canEdit) return; const p = toaDo(ev); dangKeo = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; ev.preventDefault(); };
    const keo = (ev) => { if (!dangKeo) return; const p = toaDo(ev); dangKeo.x1 = p.x; dangKeo.y1 = p.y; ve(); ev.preventDefault(); };
    const tha = () => {
      if (!dangKeo) return;
      const x1 = Math.min(dangKeo.x0, dangKeo.x1) / cv.width, x2 = Math.max(dangKeo.x0, dangKeo.x1) / cv.width;
      const y1 = Math.min(dangKeo.y0, dangKeo.y1) / cv.height, y2 = Math.max(dangKeo.y0, dangKeo.y1) / cv.height;
      dangKeo = null;
      const lopMoi = (m.querySelector('#pcLoaiVungMoi') || {}).value || '';   // v11.61
      if ((x2 - x1) * cv.width > 8 && (y2 - y1) * cv.height > 8 && zones.length < 20) zones.push([...[x1, y1, x2, y2].map(v => Math.round(v * 10000) / 10000), ...(lopMoi ? [lopMoi] : [])]);
      ve();
    };
    cv.addEventListener('mousedown', batDau); cv.addEventListener('mousemove', keo); window.addEventListener('mouseup', tha);
    cv.addEventListener('touchstart', batDau, { passive: false }); cv.addEventListener('touchmove', keo, { passive: false }); cv.addEventListener('touchend', tha);
    const taiAnh = async () => {
      tuoi.textContent = 'Đang lấy ảnh...';
      try {
        const r = await fetch(`/api/pccc/cameras/${c.Id}/snapshot?t=${Date.now()}`, { credentials: 'same-origin' });
        if (!r.ok) { const j = await r.json().catch(() => ({})); tuoi.innerHTML = `<span style="color:#c0392b;">${escapeHtml(j.message || 'Chưa có ảnh chụp.')}</span>`; cv.width = 0; return; }
        const b = await r.blob(); img.src = URL.createObjectURL(b);
        const t = r.headers.get('x-snapshot-age'); tuoi.textContent = t != null ? `Ảnh chụp ${t} giây trước.` : '';
      } catch (e) { tuoi.textContent = 'Lỗi lấy ảnh: ' + e.message; }
    };
    img.addEventListener('load', ve);
    m.querySelector('#pcTaiAnh').addEventListener('click', taiAnh);
    m.querySelector('#pcXoaHet').addEventListener('click', () => { zones = []; ve(); });
    m.querySelector('#pcDong').addEventListener('click', () => { window.removeEventListener('mouseup', tha); closeModal(); });
    const nutLuu = m.querySelector('#pcLuuVung');
    if (nutLuu) nutLuu.addEventListener('click', async () => {
      try {
        await apiPut(`/api/pccc/cameras/${c.Id}`, { tenCamera: c.TenCamera, khuVuc: c.KhuVuc, rtspUrl: c.RtspUrl, nguongTinCay: c.NguongTinCay, trangThai: c.TrangThai ? 1 : 0, ignoreZones: zones });
        toast(`Đã lưu ${zones.length} vùng loại trừ — worker áp ở lần nạp kế tiếp (≤ 5 phút).`, 'success');
        window.removeEventListener('mouseup', tha); closeModal(); renderCamera(perm);
      } catch (e) { toast(e.message, 'error'); }
    });
    taiAnh();
  }

  /* ---------- Tab Lịch sử ---------- */
  /* v11.54: ô Trạng thái. Dòng bị máy TỰ LỌC (chưa ai xác nhận) không đỏ, ghi rõ lý do; "(mẫu đã bỏ)" = mẫu từng làm sót cháy thật. */
  function trangThaiHtml(r) {
    if (!r.DaXacNhan) {
      return r.TuLoc
        ? `<span class="badge" style="background:#eceff1;color:#455a64;">Tự lọc</span><div style="font-size:11px;color:#5f6368;max-width:240px;">${escapeHtml(r.TuLoc)}${Number(r.TuLocSoLan) > 1 ? ` · <b>lặp ${fmtNumber(r.TuLocSoLan)} lần</b>${r.TuLocLanCuoi ? ', đến ' + escapeHtml(String(r.TuLocLanCuoi).slice(11, 16)) : ''}` : ''}</div>`
        : '<span class="badge warn">Chưa xác nhận</span>';
    }
    if (r.LaChayThat) return '<span class="badge danger">Cháy thật</span>' + (r.TuLoc ? `<div style="font-size:11px;color:#c0392b;max-width:240px;">máy đã lọc nhầm: ${escapeHtml(r.TuLoc)}</div>` : '');
    return '<span class="badge">Báo giả</span>' + (r.BoMau ? ' <span style="font-size:11px;color:#a06800;" title="Mẫu này từng làm bỏ sót cháy thật — không dùng để lọc nữa">(mẫu đã bỏ)</span>' : '');
  }
  async function renderLichSu(perm) {
    const body = container.querySelector('#pcBody');
    let cams = [];
    try { cams = ((await apiGet('/api/pccc/cameras')).data || {}).rows || []; } catch (e) { /* không có quyền tab camera cũng được */ }
    const homNay = new Date(), truoc = new Date(Date.now() - 29 * 86400000);
    const iso = (d) => d.toISOString().slice(0, 10);
    body.innerHTML = `
      <div class="toolbar" style="display:block;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px;">
          <label>Từ <input type="date" id="lsTu" value="${iso(truoc)}"></label>
          <label>Đến <input type="date" id="lsDen" value="${iso(homNay)}"></label>
          <select id="lsCam"><option value="">Mọi camera</option>${cams.map(c => `<option value="${c.Id}">${escapeHtml(c.TenCamera)}</option>`).join('')}</select>
          <select id="lsTT"><option value="">Mọi trạng thái</option><option value="chua">Chưa xác nhận</option><option value="that">Cháy thật</option><option value="gia">Báo giả</option><option value="tuloc">Tự lọc (máy hạ cấp)</option></select>
          <button class="btn secondary" id="lsXem">Xem</button>
          <span id="lsDem" style="color:#5f6368;"></span>
        </div>
      </div>
      <div id="lsBang"></div>`;
    const taiBang = async () => {
      const q = new URLSearchParams({ tu: body.querySelector('#lsTu').value, den: body.querySelector('#lsDen').value, cameraId: body.querySelector('#lsCam').value, trangThai: body.querySelector('#lsTT').value, limit: 500 });
      let d;
      try { d = (await apiGet('/api/pccc/alerts?' + q)).data; } catch (e) { body.querySelector('#lsBang').innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(e.message)}</div>`; return; }
      if (!d.coBang) { body.querySelector('#lsBang').innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(d.message || '')}</div>`; return; }
      const rows = d.rows || [];
      body.querySelector('#lsDem').textContent = `${rows.length} cảnh báo`;
      body.querySelector('#lsBang').innerHTML = `<table><thead><tr><th>#</th><th>Lúc</th><th>Camera</th><th>Loại</th><th>Tin cậy</th><th>Ảnh</th><th>Trạng thái</th><th>Người xác nhận</th><th>Ghi chú</th><th style="width:220px">Thao tác</th></tr></thead>
        <tbody>${rows.map(r => `<tr${r.DaXacNhan ? '' : (r.TuLoc ? ' style="background:#f3f5f7;"' : ' style="background:#fff3f3;"')}>
          <td>${r.Id}</td><td>${escapeHtml(r.ThoiGianPhatHien)}</td><td><b>${escapeHtml(r.TenCamera)}</b>${r.KhuVuc ? '<div style="font-size:11px;color:#5f6368;">' + escapeHtml(r.KhuVuc) + '</div>' : ''}</td>
          <td>${nhanLoai(r.LoaiCanhBao)}</td><td>${phanTram(r.DoTinCay)}</td>
          <td>${r.DuongDanAnh ? `<a href="javascript:void(0)" class="ls-anh" data-id="${r.Id}"><img src="/api/pccc/alerts/${r.Id}/anh" style="width:72px;height:48px;object-fit:cover;border-radius:3px;" alt=""></a>` : '—'}${r.AnhGoc ? `<div><a href="/api/pccc/alerts/${r.Id}/anh?goc=1" target="_blank" rel="noopener" style="font-size:11px;">ảnh gốc</a></div>` : ''}</td>
          <td>${trangThaiHtml(r)}</td>
          <td>${escapeHtml(r.TenNguoiXacNhan || '')}${r.ThoiGianXacNhan ? '<div style="font-size:11px;color:#5f6368;">' + escapeHtml(r.ThoiGianXacNhan) + '</div>' : ''}</td>
          <td>${escapeHtml(r.GhiChuXuLy || '')}${r.AIKetLuan ? '<div style="font-size:11px;color:#5f6368;">🤖 ' + escapeHtml(r.AIKetLuan) + '</div>' : ''}</td>
          <td>${!r.DaXacNhan ? `<button class="btn small act-that" data-id="${r.Id}">✅ Cháy thật</button> <button class="btn small secondary act-gia" data-id="${r.Id}">🚫 Báo giả</button> ` : ''}${perm.canEdit && r.DuongDanAnh ? `<button class="btn small secondary act-ai" data-id="${r.Id}" title="Gửi ảnh này cho AI hỏi có lửa/khói thật không — chỉ ghi kết luận, không đổi trạng thái">🤖 Hỏi AI</button>` : ''}${perm.canEdit && r.Hop ? ` <button class="btn small secondary act-vung" data-id="${r.Id}" title="Thêm hộp phát hiện của cảnh báo này vào vùng loại trừ của camera — mặc định chỉ bỏ lớp này (khói/lửa), lớp kia trong vùng vẫn báo; có thể chọn bỏ mọi phát hiện">🚫 Loại trừ vùng này</button>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="10" class="empty-hint">Không có cảnh báo trong khoảng này.</td></tr>'}</tbody></table>`;
      body.querySelectorAll('.ls-anh').forEach(a => a.addEventListener('click', () => {
        const r = rows.find(x => x.Id === Number(a.dataset.id));
        openModal(`<h3 style="margin:0 0 6px;">${nhanLoai(r.LoaiCanhBao)} — ${escapeHtml(r.TenCamera)} · ${escapeHtml(r.ThoiGianPhatHien)}</h3><img src="/api/pccc/alerts/${r.Id}/anh" style="max-width:min(92vw,1100px);max-height:75vh;display:block;" alt="">`);
      }));
      const hoiGhiChu = (laThat) => laThat ? (prompt('Ghi chú xử lý (tuỳ chọn):') || '') : (prompt('Vì sao là báo giả? (tuỳ chọn — máy sẽ NHỚ hình này: lần sau thấy hình giống, ở bất kỳ đâu, sẽ hạ cấp cảnh báo)') || '');
      body.querySelectorAll('.act-that').forEach(b => b.addEventListener('click', async () => { if (await xacNhan(Number(b.dataset.id), true, hoiGhiChu(true))) taiBang(); }));
      body.querySelectorAll('.act-gia').forEach(b => b.addEventListener('click', async () => { if (await xacNhan(Number(b.dataset.id), false, hoiGhiChu(false))) taiBang(); }));
      /* v11.54: hỏi AI tay — thử AI với chính các ảnh báo giả cũ trước khi tin nó. Chỉ ghi kết luận. */
      /* v11.60 (Nguyen 26/12: "một điểm này đã báo cháy giả rất nhiều lần nhưng vẫn cảnh báo"): một nút thêm vùng loại trừ từ hộp của chính
         cảnh báo — cho vật cố định cứ báo giả mãi. Nói rõ hậu quả: MÙ cả cháy thật trong vùng đó; hộp quá lớn (≥ 50 % khung) thì cảnh báo thêm. */
      body.querySelectorAll('.act-vung').forEach(b => b.addEventListener('click', () => {
        const r = rows.find(x => x.Id === Number(b.dataset.id)); let hop = null;
        try { hop = JSON.parse((r && r.Hop) || 'null'); } catch (e) { hop = null; }
        if (!Array.isArray(hop) || hop.length !== 4) { toast('Cảnh báo này không có hộp phát hiện.', 'error'); return; }
        const pt = Math.round((hop[2] - hop[0]) * (hop[3] - hop[1]) * 100);
        const lopNay = String(r.LoaiCanhBao || '').toUpperCase() === 'FIRE' ? 'FIRE' : 'SMOKE';
        const tenLop = (l) => (l === 'FIRE' ? 'LỬA' : 'KHÓI');
        /* v11.61 (Nguyen 26/12: "nếu loại bỏ vùng đó, khi có khói thật, lửa thật ở vùng đó có báo được không"): mặc định chỉ bỏ LỚP của cảnh
           báo này — lớp kia (lửa thật khi vùng chỉ bỏ khói) vẫn báo. Bỏ mọi lớp = mù hẳn, phải tự chọn và được nói thẳng. */
        const m = openModal(`<h3 style="margin:0 0 6px;">🚫 Loại trừ vùng — ${escapeHtml(r.TenCamera)}</h3>
          <div style="font-size:13px;">Hộp của cảnh báo #${r.Id} chiếm ~<b>${pt}%</b> khung hình.${pt >= 50 ? ' <span style="color:#c0392b;">⚠️ Vùng rất lớn: gần như tắt phần phát hiện đó của camera. Nên để máy tự lọc theo mẫu, hoặc nâng ngưỡng tin cậy của camera (tab Camera › Sửa).</span>' : ''}</div>
          <label style="display:block;margin-top:8px;font-weight:400;"><input type="radio" name="pcLtLop" value="${lopNay}" checked> Chỉ bỏ qua <b>${tenLop(lopNay)}</b> trong vùng này — <b>${tenLop(lopNay === 'FIRE' ? 'SMOKE' : 'FIRE')} thật vẫn báo</b> (khuyên dùng)</label>
          <label style="display:block;margin-top:4px;font-weight:400;"><input type="radio" name="pcLtLop" value=""> Bỏ qua <b>mọi phát hiện</b> trong vùng — mù cả cháy thật ở đó (chỉ camera khác còn thấy mới báo)</label>
          <div class="empty-hint" style="text-align:left;margin-top:6px;">Xem / sửa lại ở tab Camera › 🖼️ Vùng loại trừ. Giám sát nhận ngay.</div>
          <div class="modal-actions"><button type="button" class="btn secondary" id="pcLtHuy">Huỷ</button><button type="button" class="btn" id="pcLtOk">Thêm vùng loại trừ</button></div>`);
        m.querySelector('#pcLtHuy').onclick = () => closeModal();
        m.querySelector('#pcLtOk').onclick = async () => {
          const loai = (m.querySelector('input[name="pcLtLop"]:checked') || {}).value || '';
          try {
            const kq = (await apiPut(`/api/pccc/cameras/${r.CameraId}/vungloaitru/them`, { hop, loai })).data || {};
            closeModal();
            toast(`Đã thêm vùng loại trừ${loai ? ' (chỉ ' + tenLop(loai) + ')' : ' (mọi phát hiện)'} — camera có ${kq.soVung || '?'} vùng. Giám sát nhận ngay.`, 'success', 6000);
          } catch (e) { toast(e.message, 'error'); }
        };
      }));
      body.querySelectorAll('.act-ai').forEach(b => b.addEventListener('click', async () => {
        b.disabled = true; b.textContent = '🤖 Đang hỏi…';
        try {
          const r = (await apiPost(`/api/pccc/alerts/${b.dataset.id}/ai`, {})).data;
          toast(`${r.chu} · ${r.nha || ''} ${r.model || ''} · ${Math.round((r.ms || 0) / 100) / 10}s${r.loc ? ' ⇒ cảnh báo kiểu này sẽ được HẠ CẤP' : ' ⇒ vẫn BÁO TO'}`, r.loc ? 'info' : 'success', 9000);
          taiBang();
        } catch (e) { toast('AI: ' + e.message, 'error'); b.disabled = false; b.textContent = '🤖 Hỏi AI'; }
      }));
    };
    body.querySelector('#lsXem').addEventListener('click', taiBang);
    taiBang();
  }

  /* ---------- v11.44: chọn người/nhóm nhận từ DANH SÁCH hội thoại Zalo ----------
     Nguyen 23/12/2026 hỏi "lấy threadId ở đâu": gợi ý cũ ("số ở thanh địa chỉ / nút ⋮ › Thông tin") SAI — Zalo bán hàng
     không có nút Thông tin và không ghi threadId lên thanh địa chỉ. Nay bấm 📋 là chọn từ danh sách.
     Dùng lại GET /api/zalocanhan/hoithoai (300 gần nhất, ?q= tìm xa hơn) — KHÔNG đẻ route thứ hai (§0.2). Route đó chỉ trả
     hội thoại của CHÍNH người đang đăng nhập (zalocanhan.js: không ai đọc hội thoại người khác, kể cả Admin) ⇒ chỉ chọn
     được khi "Gửi từ tài khoản Zalo của" = mình. Hai hàm thuần để bộ kiểm chạy thật. */
  function tenHoiThoai(h) { return String((h && (h.TenHienThi || h.TenZalo || h.TenKhachHang || h.ThreadID)) || '').trim(); }
  function locHoiThoai(ds, q) {
    const k = boDau(q);
    return (ds || []).filter(h => !k || boDau(h.TenHienThi).includes(k) || boDau(h.TenZalo).includes(k)
      || boDau(h.TenKhachHang).includes(k) || String(h.ThreadID || '').includes(k));
  }
  async function moChonHoiThoai(body, threads, veThreads) {
    const sel = body.querySelector('#chNguoiGui');
    const toi = Number(currentUser && (currentUser.userId || currentUser.UserID)) || 0;
    const nguoiGui = Number(sel && sel.value) || 0;
    if (nguoiGui && toi && nguoiGui !== toi) {
      const ten = (sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : '#' + nguoiGui).trim();
      toast('Chỉ chọn được từ hội thoại Zalo của CHÍNH BẠN. Người gửi đang là "' + ten + '": đổi về bạn, hoặc người đó tự vào đây chọn, hoặc gõ threadId tay.', 'error');
      return;
    }
    let ds;
    try { ds = (await apiGet('/api/zalocanhan/hoithoai')).data || []; }
    catch (e) { toast('Không tải được hội thoại Zalo: ' + e.message + ' — cần quyền Kho hàng › Zalo bán hàng và đã quét QR.', 'error'); return; }
    if (sel && !nguoiGui && toi && Array.from(sel.options).some(o => Number(o.value) === toi)) {
      sel.value = String(toi);
      toast('Đã đặt "Gửi từ tài khoản Zalo của" = bạn, vì hội thoại chọn là của bạn.', 'success');
    }
    const m = openModal(`<h3 style="margin:0 0 6px;">📋 Chọn người / nhóm nhận từ Zalo của bạn</h3>
      <input id="chqTim" placeholder="Gõ tên người / nhóm — ký tự bất kỳ, lọc ngay khi gõ" autocomplete="off" style="width:100%;box-sizing:border-box;margin-bottom:6px;">
      <div id="chqDs" style="max-height:60vh;overflow:auto;min-width:min(92vw,560px);"></div>
      <div style="color:#5f6368;font-size:12px;margin-top:6px;">Danh sách là hội thoại Zalo của <b>bạn</b> (300 gần nhất; gõ ≥ 2 ký tự để tìm xa hơn). Bấm một dòng để thêm, chọn xong bấm ✕ rồi 💾 Lưu.</div>`);
    const inp = m.querySelector('#chqTim'), o = m.querySelector('#chqDs');
    const ve = () => {
      const kq = locHoiThoai(ds, inp.value).slice(0, 200);
      o.innerHTML = kq.length ? kq.map(h => {
        const tid = String(h.ThreadID), co = threads.some(t => String(t.threadId) === tid);
        return `<div class="chq-dong" data-tid="${escapeHtml(tid)}" style="display:flex;gap:8px;align-items:center;padding:6px 8px;border-bottom:1px solid #eee;cursor:pointer;${co ? 'opacity:.55;' : ''}">
          <span style="width:22px;">${h.LaNhom ? '👥' : '👤'}</span>
          <span style="flex:1;"><b>${escapeHtml(tenHoiThoai(h))}</b>${h.TenKhachHang && h.TenKhachHang !== h.TenHienThi ? ' <span style="color:#5f6368;">· ' + escapeHtml(h.TenKhachHang) + '</span>' : ''}<br><code style="font-size:11px;color:#5f6368;">${escapeHtml(tid)}</code></span>
          <span style="font-size:12px;color:${co ? '#137333' : '#1a73e8'};">${co ? '✓ đã thêm' : '➕ thêm'}</span></div>`;
      }).join('') : '<div class="empty-hint">Không có hội thoại nào khớp.</div>';
      o.querySelectorAll('.chq-dong').forEach(d => d.addEventListener('click', () => {
        const tid = d.dataset.tid, h = ds.find(x => String(x.ThreadID) === tid);
        if (!h) return;
        if (threads.some(t => String(t.threadId) === tid)) { toast('Đã có trong danh sách nhận.', 'error'); return; }
        threads.push({ threadId: tid, ten: tenHoiThoai(h).slice(0, 100), laNhom: !!h.LaNhom });
        veThreads(); ve();
        toast('Đã thêm ' + tenHoiThoai(h) + ' — nhớ bấm 💾 Lưu.', 'success');
      }));
    };
    inp.addEventListener('input', ve);
    /* Gõ ≥ 2 ký tự thì hỏi thêm máy chủ (LIKE trên tên) để tìm hội thoại ngoài 300 gần nhất; trộn vào, không trùng. */
    ganTimSong(inp, async (q, conMoi) => {
      if (q.length < 2) return;
      try {
        const them = (await apiGet('/api/zalocanhan/hoithoai?q=' + encodeURIComponent(q))).data || [];
        if (!conMoi()) return;
        let moi = 0;
        for (const h of them) if (!ds.some(x => String(x.ThreadID) === String(h.ThreadID))) { ds.push(h); moi++; }
        if (moi) ve();
      } catch (e) { /* máy chủ không tìm được thì vẫn còn lọc tại chỗ */ }
    }, { cho: 300, toiThieu: 2 });
    ve(); inp.focus();
  }

  /* ---------- Tab Kênh báo ---------- */
  async function renderCauHinh(perm) {
    const body = container.querySelector('#pcBody');
    let d;
    try { d = (await apiGet('/api/pccc/cauhinh')).data; } catch (e) { body.innerHTML = `<div class="empty-hint" style="color:#c0392b;">${escapeHtml(e.message)}</div>`; return; }
    let threads = (d.zaloThreads || []).map(t => Object.assign({}, t));
    const users = d.users || [], phien = d.zaloPhien;
    /* v11.46: cấu hình gọi điện (kênh 5) + trạng thái khoá API từ máy chủ. */
    const g = Object.assign({ bat: false, nhaCungCap: '', soDienThoai: [], imGiay: 300, maSo: '114', esmsTemplateId: '' }, d.goi || {});
    const kg = (d.kenh && d.kenh.goi) || {};
    /* v11.54: học báo giả theo hình + AI xác minh — cấu hình và trạng thái (số mẫu đang nhớ, thiếu cột v941, khoá AI). */
    const h = Object.assign({ bat: true, nguongKhac: 10, soNgay: 30, gomPhut: 60 }, d.hoc || {});
    const a = Object.assign({ bat: true, nguongTinCay: 0.7, hetGioGiay: 25, model: '' }, d.ai || {});
    const kh = (d.kenh && d.kenh.hoc) || {}, ka = (d.kenh && d.kenh.ai) || {};
    const veThreads = () => {
      const el = body.querySelector('#chThreads');
      el.innerHTML = threads.length ? threads.map((t, i) => `<div style="display:flex;gap:8px;align-items:center;margin:3px 0;"><span>${t.laNhom ? '👥' : '👤'} <b>${escapeHtml(t.ten || '(không tên)')}</b> <code>${escapeHtml(t.threadId)}</code></span>${perm.canEdit ? `<a href="javascript:void(0)" data-i="${i}" class="chBo">✕</a>` : ''}</div>`).join('')
        : '<span style="color:#8a8a8a;">Chưa có người/nhóm nhận Zalo nào.</span>';
      el.querySelectorAll('.chBo').forEach(a => a.addEventListener('click', () => { threads.splice(Number(a.dataset.i), 1); veThreads(); }));
    };
    body.innerHTML = `
      <div style="max-width:820px;">
        <h3 style="margin:0 0 6px;">Kênh báo khi phát hiện cháy/khói</h3>
        <table style="margin:0 0 12px;"><tbody>
          <tr><td style="width:180px;"><b>Popup + còi</b> (trong app)</td><td><span style="color:#137333;">● luôn bật</span> — mọi người đang mở QLNoiBo. Người không mở nhận <b>thông báo đẩy</b> nếu đã bật.</td></tr>
          <tr><td><b>Telegram</b></td><td>${!(d.kenh && d.kenh.coToken) ? '<span style="color:#c0392b;">● chưa có <code>TELEGRAM_BOT_TOKEN</code> trong <code>backend\\.env</code></span>'
            : (d.kenh.telegram ? `<span style="color:#137333;">● gửi tới <code>${escapeHtml(d.kenh.telegramChatId)}</code></span> <span style="color:#5f6368;">(${d.kenh.telegramLaNhom ? 'nhóm — TELEGRAM_PCCC_GROUP_ID' : 'chat riêng với bot — TELEGRAM_CHAT_ID, không cần nhóm'})</span>`
              : '<span style="color:#c0392b;">● chưa có nơi nhận</span> — <code>.env</code> cần <code>TELEGRAM_CHAT_ID</code> (chat riêng: mở bot trong Telegram, bấm Start; id là số dương) hoặc <code>TELEGRAM_PCCC_GROUP_ID</code> (nhóm, số âm)')}
            ${d.kenh && d.kenh.telegramEnvHong ? ' <span style="color:#c0392b;">· <code>TELEGRAM_PCCC_GROUP_ID</code> trong <code>.env</code> không phải id (còn nguyên chữ mẫu?) — đang bỏ qua, xoá dòng đó cho sạch.</span>' : ''}
            <div style="color:#5f6368;font-size:12px;">Sửa <code>.env</code> xong phải <code>pm2 restart qlnoibo</code>. Bot Telegram <b>không gọi điện được</b> — muốn chuông to khi cháy: trong Telegram mở chat với bot › Thông báo › chọn âm báo dài, cho phép cả khi Không làm phiền.</div></td></tr>
          <tr><td><b>Webhook worker ngoài</b></td><td>${d.kenh && d.kenh.webhookKey ? '<span style="color:#137333;">● có khoá</span> (chỉ dùng khi chạy worker Python ngoài)' : '<span style="color:#8a8a8a;">○ không dùng</span> — giám sát chạy trong Node, không cần <code>PCCC_INTERNAL_KEY</code>'}</td></tr>
        </tbody></table>
        <h4 style="margin:12px 0 6px;">Zalo cá nhân</h4>
        <div class="form-row"><label>Gửi từ tài khoản Zalo của</label>
          <select id="chNguoiGui" ${perm.canEdit ? '' : 'disabled'}><option value="0">— Không gửi Zalo —</option>
            ${users.map(u => `<option value="${u.UserID}" ${Number(d.zaloNguoiGuiUserId) === Number(u.UserID) ? 'selected' : ''}>${escapeHtml(u.HoTen || u.Username)}${phien ? (phien[u.UserID] ? ' ● Zalo đang nối' : ' ○ chưa đăng nhập Zalo') : ''}</option>`).join('')}
          </select>
          <span style="color:#5f6368;font-size:12px;">Tài khoản này phải <b>đang đăng nhập Zalo</b> ở mục Kho hàng › Zalo bán hàng (quét QR). ${phien === null ? '<span style="color:#c0392b;">Máy chủ chưa cài zca-js — Zalo chưa dùng được.</span>' : ''}</span></div>
        <div class="form-row"><label>Người / nhóm nhận</label><div id="chThreads"></div>
          ${perm.canEdit ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center;">
            <button class="btn small" id="chChon">📋 Chọn từ hội thoại Zalo</button>
            <span style="color:#8a8a8a;">hoặc gõ tay:</span>
            <input id="chTid" placeholder="threadId (số)" style="width:200px;font-family:monospace;">
            <input id="chTen" placeholder="Tên gợi nhớ" style="width:180px;">
            <label style="font-weight:400;"><input type="checkbox" id="chNhom"> là nhóm</label>
            <button class="btn small secondary" id="chThem">➕ Thêm</button></div>
          <span style="color:#5f6368;font-size:12px;">Bấm <b>📋 Chọn từ hội thoại Zalo</b> để lấy từ danh sách Zalo của <b>chính bạn</b> (đang nối Zalo ở Kho hàng › Zalo bán hàng). Gõ tay <code>threadId</code> chỉ khi đã biết sẵn số.</span>` : ''}</div>
        <h4 style="margin:14px 0 6px;">📞 Gọi điện khi có cháy — eSMS / SpeedSMS <span style="font-weight:400;color:#5f6368;font-size:12px;">(chuông reo thật; Telegram và Zalo chỉ nhắn)</span></h4>
        <div class="form-row"><label><input type="checkbox" id="chGoiBat" ${g.bat ? 'checked' : ''} ${perm.canEdit ? '' : 'disabled'}> Bật gọi điện khi phát hiện cháy/khói</label></div>
        <div class="form-row"><label>Nhà cung cấp</label>
          <select id="chGoiNha" ${perm.canEdit ? '' : 'disabled'}>
            <option value="" ${!g.nhaCungCap ? 'selected' : ''}>Theo SMS_PROVIDER trong .env${kg.nhaMacDinh ? ' (' + escapeHtml(kg.nhaMacDinh) + ')' : ' (chưa khai)'}</option>
            <option value="esms" ${g.nhaCungCap === 'esms' ? 'selected' : ''}>eSMS.vn</option>
            <option value="speedsms" ${g.nhaCungCap === 'speedsms' ? 'selected' : ''}>SpeedSMS</option>
          </select>
          <span style="color:#5f6368;font-size:12px;">Khoá API: ${kg.khoa ? '<span style="color:#137333;">● đã có</span>' : '<span style="color:#c0392b;">● chưa có</span>'} — lấy từ <code>SMS_API_KEY</code>/<code>SMS_SECRET</code> (hoặc riêng <code>PCCC_GOI_API_KEY</code>/<code>PCCC_GOI_SECRET</code>) trong <code>backend\\.env</code>. Tài khoản phải <b>bật dịch vụ gọi thoại</b> và còn số dư.</span></div>
        <div class="form-row"><label>Số điện thoại nhận</label>
          <input id="chGoiSo" value="${escapeHtml((g.soDienThoai || []).map(s => '0' + String(s).slice(2)).join(', '))}" placeholder="0912345678, 0988123456" style="width:100%;font-family:monospace;" ${perm.canEdit ? '' : 'disabled'}>
          <span style="color:#5f6368;font-size:12px;">Tối đa 10 số, cách nhau dấu phẩy; gọi <b>lần lượt</b> từng số. Mỗi cảnh báo (kể cả báo giả) là một đợt gọi <b>tính tiền</b>.</span></div>
        <div class="form-row"><label>Mẫu kịch bản eSMS</label>
          <input id="chGoiTpl" value="${escapeHtml(g.esmsTemplateId || '')}" placeholder="TemplateId — chỉ eSMS" style="width:220px;font-family:monospace;" ${perm.canEdit ? '' : 'disabled'}>
          <span style="color:#5f6368;font-size:12px;">Tạo kịch bản trên account.esms.vn với <b>3 biến theo thứ tự</b>: <i>loại</i> (cháy/khói) · <i>tên camera</i> · <i>khu vực</i> — máy đọc thành câu. Trống ⇒ gọi kiểu Voice OTP đọc mã số bên dưới (SpeedSMS chỉ có kiểu này).</span></div>
        <div class="form-row"><label>Mã số máy đọc</label>
          <input id="chGoiMa" value="${escapeHtml(g.maSo || '114')}" style="width:100px;font-family:monospace;" ${perm.canEdit ? '' : 'disabled'}>
          <span style="color:#5f6368;font-size:12px;">3–8 chữ số, mặc định <b>114</b> (số cứu hoả): máy gọi tới và đọc "1-1-4" = có cháy.</span></div>
        <div class="form-row"><label>Im lặng giữa hai đợt gọi</label>
          <input id="chGoiIm" type="number" min="60" max="3600" value="${Number(g.imGiay) || 300}" style="width:100px;" ${perm.canEdit ? '' : 'disabled'}> giây
          <span style="color:#5f6368;font-size:12px;">— nhiều camera cùng thấy một đám cháy thì chỉ gọi một đợt.</span></div>
        ${perm.canEdit ? `<div class="form-row"><label>Gọi thử</label>
          <input id="chGoiSoThu" placeholder="số nhận cuộc gọi thử" style="width:180px;font-family:monospace;"> <button class="btn small secondary" id="chGoiThu">📞 Gọi thử</button> <span id="chGoiKq" style="font-size:13px;color:#5f6368;"></span>
          <span style="color:#5f6368;font-size:12px;">💾 Lưu trước rồi mới gọi thử. Gọi thử tính tiền như gọi thật, bỏ qua khoảng im lặng.</span></div>` : ''}
        <h4 style="margin:14px 0 6px;">🧠 Học báo giả &amp; AI xác minh <span style="font-weight:400;color:#5f6368;font-size:12px;">(chỉ HẠ CẤP: vẫn ghi Lịch sử + báo nhẹ trong app, không gọi / Telegram / Zalo / đẩy)</span></h4>
        ${kh.thieuCot ? '<div style="color:#c0392b;background:#fdecea;border:1px solid #f5c6c2;border-radius:4px;padding:6px 8px;margin:0 0 6px;">Máy chủ chưa chạy <code>database\\migration_v941.sql</code> — chưa nhớ được mẫu, AI chưa xác minh. Chạy: <code>sqlcmd -S . -E -d QLNoiBo -i database\\migration_v941.sql</code> (không cần restart).</div>' : ''}
        <div class="form-row"><label><input type="checkbox" id="chHocBat" ${h.bat ? 'checked' : ''} ${perm.canEdit ? '' : 'disabled'}> Nhớ ảnh báo giả — lần sau thấy <b>hình giống</b> (bất kỳ chỗ nào, camera nào) thì hạ cấp</label>
          <span style="color:#5f6368;font-size:12px;">Đang nhớ <b>${Number(kh.soMau) || 0}</b> mẫu = các dòng bạn bấm 🚫 Báo giả trong ${Number(h.soNgay)} ngày qua (so bằng mã băm VÙNG phát hiện trên ảnh gốc, không so vị trí). Bấm ✅ Cháy thật trên dòng bị tự lọc là mẫu đó bị bỏ.</span></div>
        <div class="form-row"><label>Độ giống tối đa</label><input id="chHocNguong" type="number" min="0" max="32" value="${Number(h.nguongKhac)}" style="width:80px;" ${perm.canEdit ? '' : 'disabled'}> bit khác / 64
          <span style="color:#5f6368;font-size:12px;">— 10 = khá giống (mặc định); 5 = rất chặt (ít lọc); 16 = lỏng (dễ lọc nhầm cháy thật).</span></div>
        <div class="form-row"><label>Nhớ mẫu trong</label><input id="chHocNgay" type="number" min="1" max="365" value="${Number(h.soNgay)}" style="width:80px;" ${perm.canEdit ? '' : 'disabled'}> ngày</div>
        <div class="form-row"><label>Gom lần lọc trùng trong</label><input id="chHocGom" type="number" min="5" max="1440" value="${Number(h.gomPhut)}" style="width:80px;" ${perm.canEdit ? '' : 'disabled'}> phút
          <span style="color:#5f6368;font-size:12px;">— cùng camera, cùng mẫu báo giả trong khoảng này chỉ ghi <b>một dòng</b> Lịch sử (đếm "lặp N lần"), không toast thêm, không lưu thêm ảnh. Vật cố định cứ báo mãi thì bấm <b>🚫 Loại trừ vùng này</b> ở dòng đó.</span></div>
        <div class="form-row"><label><input type="checkbox" id="chAiBat" ${a.bat ? 'checked' : ''} ${perm.canEdit ? '' : 'disabled'}> Gửi ảnh cho AI xác minh trước khi báo (Gemini / ChatGPT — khoá và model của Báo cáo › AI rà soát)</label>
          <span style="color:#5f6368;font-size:12px;">Khoá AI: ${ka.coKhoa ? '<span style="color:#137333;">● có (' + escapeHtml(ka.nha || '') + ' · ' + escapeHtml(ka.model || '') + ')</span>' : '<span style="color:#c0392b;">● chưa có</span> — nhập ở Báo cáo › AI rà soát › Cấu hình hoặc GEMINI_API_KEY / OPENAI_API_KEY trong .env'}. AI lỗi, hết giờ hay không chắc ⇒ <b>vẫn báo to</b>. Ảnh camera xưởng sẽ gửi ra Google/OpenAI; mỗi cảnh báo tốn một lần gọi API.</span>
          ${/* v11.61 (Nguyen: "AI phải bấm hỏi AI mới chạy"): AI tự động chỉ chạy với cảnh báo KHÔNG khớp mẫu; lỗi thì ghi vào Ghi chú của dòng và hiện ở đây. */''}
          <div style="font-size:12px;margin-top:4px;">AI tự động lần gần nhất: ${ka.aiCuoi
            ? (ka.aiCuoi.ok ? `<span style="color:#137333;">● OK (${Math.round((ka.aiCuoi.ms || 0) / 100) / 10} s, ${escapeHtml(String(ka.aiCuoi.luc || '').replace('T', ' '))})</span>`
              : `<span style="color:#c0392b;">● LỖI (${escapeHtml(String(ka.aiCuoi.luc || '').replace('T', ' '))}): ${escapeHtml(ka.aiCuoi.chu || '')}</span>`)
            : '<span style="color:#8a8a8a;">chưa chạy tự động lần nào từ khi khởi động máy chủ</span>'}
            <span style="color:#5f6368;"> — AI chỉ chạy tự động với cảnh báo <b>không khớp mẫu báo giả</b>; lỗi / hết giờ thì vẫn báo to và ghi "🤖 AI lỗi…" vào Ghi chú của dòng.</span></div></div>
        <div class="form-row"><label>AI phải chắc từ</label><input id="chAiNguong" type="number" step="0.05" min="0.5" max="1" value="${Number(a.nguongTinCay)}" style="width:80px;" ${perm.canEdit ? '' : 'disabled'}> mới được hạ cấp
          · chờ AI tối đa <input id="chAiGio" type="number" min="5" max="90" value="${Number(a.hetGioGiay)}" style="width:70px;" ${perm.canEdit ? '' : 'disabled'}> giây (gọi điện / Telegram chậm thêm chừng đó; hết giờ ⇒ vẫn báo to)
          · model riêng <input id="chAiModel" value="${escapeHtml(a.model || '')}" placeholder="(theo AI rà soát)" style="width:200px;font-family:monospace;" ${perm.canEdit ? '' : 'disabled'}></div>
        <div class="form-row"><label><input type="checkbox" id="chCoi" ${d.coiBaoDong !== false ? 'checked' : ''} ${perm.canEdit ? '' : 'disabled'}> Phát còi trên trình duyệt khi có cảnh báo</label></div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          ${perm.canEdit ? '<button class="btn" id="chLuu">💾 Lưu</button><button class="btn secondary" id="chTest">📨 Gửi thử Telegram + Zalo</button>' : ''}
          <span id="chKq" style="font-size:13px;color:#5f6368;"></span>
        </div>
      </div>`;
    veThreads();
    const nutThem = body.querySelector('#chThem');
    if (nutThem) nutThem.addEventListener('click', () => {
      const tid = body.querySelector('#chTid').value.trim();
      if (!/^\d{5,}$/.test(tid)) { toast('threadId phải là dãy số.', 'error'); return; }
      threads.push({ threadId: tid, ten: body.querySelector('#chTen').value.trim(), laNhom: body.querySelector('#chNhom').checked });
      body.querySelector('#chTid').value = ''; body.querySelector('#chTen').value = ''; body.querySelector('#chNhom').checked = false;
      veThreads();
    });
    const nutChon = body.querySelector('#chChon');
    if (nutChon) nutChon.addEventListener('click', () => moChonHoiThoai(body, threads, veThreads));
    const nutLuu = body.querySelector('#chLuu');
    if (nutLuu) nutLuu.addEventListener('click', async () => {
      try {
        const goi = {
          bat: body.querySelector('#chGoiBat').checked, nhaCungCap: body.querySelector('#chGoiNha').value,
          soDienThoai: body.querySelector('#chGoiSo').value, imGiay: Number(body.querySelector('#chGoiIm').value) || 300,
          maSo: body.querySelector('#chGoiMa').value.trim(), esmsTemplateId: body.querySelector('#chGoiTpl').value.trim()
        };
        const hoc = { bat: body.querySelector('#chHocBat').checked, nguongKhac: Number(body.querySelector('#chHocNguong').value), soNgay: Number(body.querySelector('#chHocNgay').value), gomPhut: Number(body.querySelector('#chHocGom').value) };
        const ai = { bat: body.querySelector('#chAiBat').checked, nguongTinCay: Number(body.querySelector('#chAiNguong').value), hetGioGiay: Number(body.querySelector('#chAiGio').value), model: body.querySelector('#chAiModel').value.trim() };
        await apiPut('/api/pccc/cauhinh', { zaloNguoiGuiUserId: Number(body.querySelector('#chNguoiGui').value), zaloThreads: threads, coiBaoDong: body.querySelector('#chCoi').checked, goi, hoc, ai });
        toast('Đã lưu kênh báo.', 'success');
      } catch (e) { toast(e.message, 'error'); }
    });
    /* v11.46: gọi thử MỘT số — hỏi lại vì tính tiền; bỏ qua khoảng im lặng. */
    const nutGoi = body.querySelector('#chGoiThu');
    if (nutGoi) nutGoi.addEventListener('click', async () => {
      const kq = body.querySelector('#chGoiKq'); const so = body.querySelector('#chGoiSoThu').value.trim();
      if (!so) { toast('Nhập số nhận cuộc gọi thử.', 'error'); return; }
      if (!confirm('Gọi thử tới ' + so + '? Cuộc gọi tính tiền như gọi thật.')) return;
      kq.textContent = 'Đang gọi...';
      try {
        const r = (await apiPost('/api/pccc/cauhinh/goithu', { so })).data;
        kq.innerHTML = r.ok ? `<b style="color:#137333;">Đã tạo cuộc gọi qua ${escapeHtml(r.nha || '')} (${escapeHtml(r.kieu || '')}${r.id ? ', id ' + escapeHtml(String(r.id)) : ''}) — máy sẽ đổ chuông trong vài giây.</b>`
          : `<b style="color:#c0392b;">LỖI — ${escapeHtml(r.loi || r.boQua || '')}</b>`;
      } catch (e) { kq.textContent = 'Lỗi: ' + e.message; }
    });
    const nutTest = body.querySelector('#chTest');
    if (nutTest) nutTest.addEventListener('click', async () => {
      const kq = body.querySelector('#chKq'); kq.textContent = 'Đang gửi thử (lưu cấu hình trước nếu vừa sửa)...';
      try {
        const r = (await apiPost('/api/pccc/cauhinh/test', {})).data;
        kq.innerHTML = `Telegram: <b>${r.telegram.ok ? 'OK' : (r.telegram.boQua ? 'chưa cấu hình' : 'LỖI — ' + escapeHtml(r.telegram.loi || ''))}</b> · Zalo: <b>${r.zalo.ok ? 'OK (' + r.zalo.gui + ')' : (r.zalo.boQua ? 'chưa cấu hình' : 'LỖI — ' + escapeHtml((r.zalo.loi || []).join('; ')))}</b>`;
      } catch (e) { kq.textContent = 'Lỗi: ' + e.message; }
    });
  }

  return { render, getTabs, hienCanhBao, __kiem: { batCoi, tatCoi, dongPopup, locHoiThoai, tenHoiThoai } };
})();
