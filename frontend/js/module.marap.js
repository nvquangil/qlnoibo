/* ================================================================================================
   module.marap.js — v11.32. DANH MỤC MÃ RẬP — tab của phân hệ Quản lý sản xuất (như module.temnhan.js).

   Nguyen 23/12/2026: *"Quản lý sản xuất thêm chức năng: danh mục mã rập gồm các trường: Loại hàng (list
   từ danh mục loại hàng), Cột thẻ kho (list lấy từ danh mục thẻ kho), Mã rập, ảnh có thể kéo thả ảnh vào
   hoặc dán, tải ảnh lên. Chi tiết, ghi chú. Có chức năng lọc theo từng cột"*.

   · Loại hàng = danh mục "Loại hàng" (DanhMucNhomSanPham), Thẻ kho = "Danh mục thẻ kho" (TheKhoDanhMuc) —
     lấy qua /api/marap/danhmuc (quyền QLSX là đủ, không bắt người kỹ thuật phải có quyền phân hệ Danh mục).
   · Ảnh: ganNhanAnh() của common.js (kéo-thả / dán Ctrl+V / bấm chọn). Ảnh MỚI xếp hàng ở client, lưu xong
     dòng mới tải lên /api/marap/:id/anh (một lần, nhiều ảnh) — vì dòng mới chưa có ID để gắn ảnh.
   · Lọc theo từng cột: hàng ô lọc `tr.hang-loc` ngay dưới tiêu đề (chữ: chứa, không dấu; Loại hàng / Thẻ
     kho: chọn một giá trị). Lọc ở client trên danh sách đã tải; bộ lọc giữ nguyên qua mỗi lần lưu/xoá.
   · Bảng mang data-nostt (tự vẽ STT) + data-khongtim (đã có ô lọc từng cột, thêm ô tìm chung là rối).
   ================================================================================================ */
window.ModuleMaRap = (function () {
  'use strict';
  const API = '/api/marap';
  let container = null, currentUser = null, perm = {};
  let rows = [], dm = { nhom: [], theKho: [] };
  const boLoc = { tim: '', maRap: '', nhom: '', theKho: '', chiTiet: '', ghiChu: '' };   // giữ qua các lần vẽ lại
  const esc = (s) => escapeHtml(s == null ? '' : String(s));

  /* Lọc theo từng cột — hàm THUẦN để bộ kiểm chạy thật. Chữ: CHỨA, không phân biệt dấu/hoa thường (boDau
     của common.js); Loại hàng / Thẻ kho: theo ID ('' = tất cả, '0' = chưa gán). */
  /* v11.39 (Nguyen 23/12: "thêm chức năng tìm kiếm ký tự bất kỳ, khi gõ tự lọc luôn" — và luật chung: MỌI ô tìm đều
     thế): ô tìm chung `tim` so trên TẤT CẢ cột chữ (mã rập, loại hàng, thẻ kho, chi tiết, ghi chú), cùng luật "chứa,
     không dấu" với các ô lọc từng cột, và VÀ với chúng. */
  function locDong(ds, bl) {
    const co = (gt, tim) => !tim || boDau(gt).indexOf(boDau(tim)) !== -1;
    const chonId = (id, chon) => chon === '' || chon == null || (chon === '0' ? !id : String(id) === String(chon));
    const moiCot = (r) => [r.MaRap, r.TenNhom, r.TenTheKho, r.ChiTiet, r.GhiChu].map(x => x == null ? '' : String(x)).join(' | ');
    return (ds || []).filter(r => co(moiCot(r), bl.tim) && co(r.MaRap, bl.maRap) && chonId(r.NhomSanPhamID, bl.nhom)
      && chonId(r.TheKhoDanhMucID, bl.theKho) && co(r.ChiTiet, bl.chiTiet) && co(r.GhiChu, bl.ghiChu));
  }

  async function render(el, user) {
    container = el; currentUser = user;
    perm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true }
                        : ((user.permissions && user.permissions.QLSX) || {});
    container.innerHTML = '<div class="empty-hint">Đang tải danh mục mã rập...</div>';
    try {
      const [kqDm, kqDs] = await Promise.all([apiGet(API + '/danhmuc'), apiGet(API)]);
      dm = (kqDm && kqDm.data) || { nhom: [], theKho: [] };
      rows = (kqDs && kqDs.data) || [];
    } catch (e) {
      container.innerHTML = '<div class="empty-hint" style="text-align:left;color:#c0392b;">Lỗi: ' + esc(e.message)
        + '<br>Chưa chạy <b>database\\migration_v937.sql</b> thì chạy trước rồi <b>pm2 restart qlnoibo</b>.</div>';
      return;
    }
    veKhung();
  }

  async function napLai() {
    try { rows = (await apiGet(API)).data || []; veThan(); }
    catch (e) { toast(e.message, 'error'); }
  }

  function veKhung() {
    const optLoc = (ds, idCol, tenCol, chon) => '<option value="">— Tất cả —</option>'
      + '<option value="0"' + (chon === '0' ? ' selected' : '') + '>(chưa gán)</option>'
      + ds.map(x => '<option value="' + x[idCol] + '"' + (String(x[idCol]) === chon ? ' selected' : '') + '>' + esc(x[tenCol]) + '</option>').join('');
    container.innerHTML = `
      <style>
        .mr-anh-o { display:flex; gap:4px; flex-wrap:wrap; align-items:center; }
        .mr-anh-o img { width:44px; height:44px; object-fit:cover; border:1px solid #e0e0e0; border-radius:4px; cursor:zoom-in; background:#fafafa; }
        .mr-vung-anh { border:2px dashed #b0bec5; border-radius:8px; padding:14px 12px; text-align:center; color:#5f6368; cursor:pointer; background:#fafbfc; }
        .mr-vung-anh.dang-keo { border-color:#1a73e8; background:#e8f0fe; color:#1a73e8; }
        .mr-anh-sua { display:flex; gap:10px; flex-wrap:wrap; margin-top:8px; }
        .mr-anh-sua .o { position:relative; }
        .mr-anh-sua img { width:96px; height:96px; object-fit:cover; border:1px solid #e0e0e0; border-radius:6px; cursor:zoom-in; }
        .mr-anh-sua img.moi { outline:2px solid #2e7d32; }
        .mr-anh-sua .x { position:absolute; top:-6px; right:-6px; width:22px; height:22px; border-radius:50%; border:none; background:#c62828; color:#fff; cursor:pointer; font-size:12px; line-height:22px; padding:0; }
        .mr-ct { max-width:320px; white-space:pre-wrap; font-size:12.5px; }
        tr.hang-loc th { padding:3px 4px; }
        tr.hang-loc input, tr.hang-loc select { width:100%; box-sizing:border-box; font-size:12.5px; padding:3px 5px; }
      </style>
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <b>Danh mục mã rập</b>
        <span class="empty-hint" style="padding:0;" id="mrDem"></span>
        <input type="text" id="mrTim" placeholder="🔍 Tìm bất kỳ: mã rập, loại hàng, thẻ kho, chi tiết, ghi chú — gõ là lọc" value="${esc(boLoc.tim)}" autocomplete="off" style="flex:1;min-width:280px;">
        ${perm.canCreate ? '<button type="button" class="btn" id="mrThem">➕ Thêm mã rập</button>' : ''}
        <button type="button" class="btn small secondary" id="mrNapLai" title="Nạp lại từ máy chủ">🔄</button>
        <span class="empty-hint" style="padding:0;font-size:12px;">Gõ vào ô dưới tiêu đề cột để lọc. Loại hàng / Thẻ kho lấy từ phân hệ Danh mục.</span>
      </div>
      <div class="table-wrap">
      <table class="data-table" data-nostt data-khongtim><thead>
        <tr><th style="width:44px;">STT</th><th style="width:150px;">Ảnh</th><th>Mã rập</th><th>Loại hàng</th><th>Thẻ kho</th><th>Chi tiết</th><th>Ghi chú</th><th style="width:200px;">Thao tác</th></tr>
        <tr class="hang-loc"><th></th><th></th>
          <th><input type="text" data-loc="maRap" placeholder="Lọc mã rập" value="${esc(boLoc.maRap)}"></th>
          <th><select data-loc="nhom">${optLoc(dm.nhom, 'NhomSanPhamID', 'TenNhom', boLoc.nhom)}</select></th>
          <th><select data-loc="theKho">${optLoc(dm.theKho, 'TheKhoDanhMucID', 'TenTheKho', boLoc.theKho)}</select></th>
          <th><input type="text" data-loc="chiTiet" placeholder="Lọc chi tiết" value="${esc(boLoc.chiTiet)}"></th>
          <th><input type="text" data-loc="ghiChu" placeholder="Lọc ghi chú" value="${esc(boLoc.ghiChu)}"></th>
          <th><button type="button" class="btn small secondary" id="mrXoaLoc" title="Xoá mọi ô lọc">Xoá lọc</button></th></tr>
      </thead><tbody id="mrThan"></tbody></table></div>`;
    veThan();
    container.querySelectorAll('[data-loc]').forEach(o => {
      const bat = () => { boLoc[o.dataset.loc] = o.value; veThan(); };
      o.addEventListener('input', bat); o.addEventListener('change', bat);
    });
    container.querySelector('#mrXoaLoc').addEventListener('click', () => { Object.keys(boLoc).forEach(k => { boLoc[k] = ''; }); veKhung(); });
    container.querySelector('#mrTim').addEventListener('input', (e) => { boLoc.tim = e.target.value; veThan(); });   // lọc ngay từng phím
    container.querySelector('#mrNapLai').addEventListener('click', napLai);
    const nutThem = container.querySelector('#mrThem');
    if (nutThem) nutThem.addEventListener('click', () => moForm(null));
  }

  function veThan() {
    const than = container.querySelector('#mrThan'); if (!than) return;
    const ds = locDong(rows, boLoc);
    const dem = container.querySelector('#mrDem');
    if (dem) dem.textContent = ds.length === rows.length ? `${rows.length} mã rập` : `${ds.length} / ${rows.length} mã rập (đang lọc)`;
    than.innerHTML = ds.length ? ds.map((r, i) => `<tr data-id="${r.MaRapID}">
        <td>${i + 1}</td>
        <td><div class="mr-anh-o">${(r.anh || []).slice(0, 3).map(a => `<img src="${a.urlNho}" data-anh="${a.url}" title="${esc(a.TenGoc || r.MaRap)}" loading="lazy">`).join('')}${(r.anh || []).length > 3 ? `<span class="empty-hint" style="padding:0;">+${r.anh.length - 3}</span>` : ''}</div></td>
        <td><b>${esc(r.MaRap)}</b></td>
        <td>${esc(r.TenNhom || '')}</td>
        <td>${esc(r.TenTheKho || '')}</td>
        <td class="mr-ct">${esc(r.ChiTiet || '')}</td>
        <td class="mr-ct">${esc(r.GhiChu || '')}</td>
        <td><button type="button" class="btn small act-xem" ${(r.anh || []).length ? 'title="Xem ảnh to kèm mã rập, chi tiết, ghi chú"' : 'disabled title="Chưa có ảnh"'}>🖼️ Xem</button> ${perm.canEdit ? '<button type="button" class="btn small secondary act-sua">Sửa</button> ' : ''}${perm.canDelete ? '<button type="button" class="btn small danger act-xoa">Xoá</button>' : ''}</td>
      </tr>`).join('')
      : `<tr><td colspan="8" class="empty-hint">${rows.length ? 'Không có mã rập nào khớp bộ lọc.' : 'Chưa có mã rập nào — bấm "Thêm mã rập".'}</td></tr>`;
    than.querySelectorAll('img[data-anh]').forEach(im => im.addEventListener('click', () => xemAnh(im.dataset.anh, im.title)));
    than.querySelectorAll('.act-xem').forEach(b => b.addEventListener('click', () => {
      const r = rows.find(x => x.MaRapID === Number(b.closest('tr').dataset.id)); if (r) xemAnhMaRap(r);
    }));
    than.querySelectorAll('.act-sua').forEach(b => b.addEventListener('click', () => {
      const r = rows.find(x => x.MaRapID === Number(b.closest('tr').dataset.id)); if (r) moForm(r);
    }));
    than.querySelectorAll('.act-xoa').forEach(b => b.addEventListener('click', () => xoa(Number(b.closest('tr').dataset.id))));
  }

  /* v11.50 (Nguyen 24/12: "cột thao tác thêm xem ảnh: trên ảnh gồm ảnh, mã rập và thông tin chi tiết, ghi chú ở dưới ảnh").
     Một hộp: ảnh to ở trên (bấm vào ảnh = phóng toàn màn bằng xemAnh), dải ảnh nhỏ để chuyển (‹ › hoặc phím ← →),
     dưới ảnh là MÃ RẬP, loại hàng · thẻ kho, chi tiết, ghi chú. Dùng chung cho máy tính và điện thoại (m.html). */
  function xemAnhMaRap(r) {
    const ds = (r.anh || []).filter(a => a && a.url);
    if (!ds.length) { toast('Mã rập này chưa có ảnh.', 'error'); return; }
    let i = 0;
    const modal = openModal(`
      <div class="mr-xem">
        <div style="text-align:center;background:#111;border-radius:6px;padding:6px;">
          <img id="mrXemAnh" src="${esc(ds[0].url)}" alt="${esc(r.MaRap)}" title="Bấm để phóng to toàn màn" style="max-width:min(90vw,1100px);max-height:62vh;object-fit:contain;cursor:zoom-in;display:inline-block;">
        </div>
        ${ds.length > 1 ? `<div style="display:flex;gap:6px;justify-content:center;align-items:center;margin:6px 0;flex-wrap:wrap;">
          <button type="button" class="btn small secondary" id="mrXemTruoc" title="Ảnh trước (←)">‹</button>
          ${ds.map((a, j) => `<img class="mr-xem-nho" data-i="${j}" src="${esc(a.urlNho || a.url)}" alt="" style="height:56px;width:auto;border:2px solid ${j === 0 ? '#1a73e8' : 'transparent'};border-radius:3px;cursor:pointer;">`).join('')}
          <button type="button" class="btn small secondary" id="mrXemSau" title="Ảnh sau (→)">›</button>
          <span id="mrXemDem" style="font-size:12px;color:#5f6368;">1/${ds.length}</span></div>` : ''}
        <div class="mr-xem-tt" style="margin-top:8px;padding:10px 12px;background:#f4f6f8;border-radius:6px;">
          <div style="font-size:22px;font-weight:700;">${esc(r.MaRap)}</div>
          <div style="color:#5f6368;margin:2px 0 6px;">${esc(r.TenNhom || '')}${r.TenTheKho ? ' · ' + esc(r.TenTheKho) : ''}</div>
          <div><b>Chi tiết:</b> <span style="white-space:pre-wrap;">${esc(r.ChiTiet || '—')}</span></div>
          <div style="margin-top:4px;"><b>Ghi chú:</b> <span style="white-space:pre-wrap;">${esc(r.GhiChu || '—')}</span></div>
        </div>
        <div class="modal-actions"><button type="button" class="btn secondary" id="mrXemDong">Đóng</button></div>
      </div>`);
    modal.querySelector('.modal').style.maxWidth = 'min(1200px, 96vw)';
    const anh = modal.querySelector('#mrXemAnh');
    const chon = (j) => {
      if (!ds.length) return;
      i = ((j % ds.length) + ds.length) % ds.length;
      anh.src = ds[i].url;
      modal.querySelectorAll('.mr-xem-nho').forEach(im => { im.style.borderColor = Number(im.dataset.i) === i ? '#1a73e8' : 'transparent'; });
      const dem = modal.querySelector('#mrXemDem'); if (dem) dem.textContent = (i + 1) + '/' + ds.length;
    };
    modal.querySelectorAll('.mr-xem-nho').forEach(im => im.addEventListener('click', () => chon(Number(im.dataset.i))));
    const truoc = modal.querySelector('#mrXemTruoc'), sau = modal.querySelector('#mrXemSau');
    if (truoc) truoc.addEventListener('click', () => chon(i - 1));
    if (sau) sau.addEventListener('click', () => chon(i + 1));
    anh.addEventListener('click', () => xemAnh(ds[i].url, r.MaRap + (ds.length > 1 ? ` (${i + 1}/${ds.length})` : '')));
    const phim = (e) => {
      if (!document.body.contains(modal)) { document.removeEventListener('keydown', phim); return; }
      if (e.key === 'ArrowLeft') { chon(i - 1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { chon(i + 1); e.preventDefault(); }
    };
    document.addEventListener('keydown', phim);
    modal.querySelector('#mrXemDong').addEventListener('click', () => { document.removeEventListener('keydown', phim); closeModal(); });
  }

  async function xoa(id) {
    const r = rows.find(x => x.MaRapID === id); if (!r) return;
    if (!confirm(`Xoá mã rập "${r.MaRap}"${(r.anh || []).length ? ` cùng ${r.anh.length} ảnh` : ''}? Xoá là mất file ảnh trên máy chủ.`)) return;
    try { await apiDelete(`${API}/${id}`); toast('Đã xoá mã rập ' + r.MaRap + '.', 'success'); await napLai(); }
    catch (e) { toast(e.message, 'error', 8000); }
  }

  /* Form thêm / sửa. Ảnh đã có: xoá ngay trên máy chủ (hỏi lại). Ảnh mới: xếp hàng, lưu dòng xong mới tải. */
  function moForm(r) {
    const sua = !!r; const v = r || {};
    const optChon = (ds, idCol, tenCol, chon) => '<option value="">— Chọn —</option>'
      + ds.map(x => `<option value="${x[idCol]}"${Number(chon) === x[idCol] ? ' selected' : ''}>${esc(x[tenCol])}</option>`).join('');
    const modal = openModal(`
      <div class="modal-head"><h3>${sua ? '✏️ Sửa mã rập ' + esc(v.MaRap) : '➕ Thêm mã rập'}</h3></div>
      <div class="modal-body">
        <div class="form-row"><label>Mã rập *</label><input type="text" id="mrMa" maxlength="50" value="${esc(v.MaRap || '')}" placeholder="VD: BH7T065X"></div>
        <div class="form-row"><label>Loại hàng</label><select id="mrNhom">${optChon(dm.nhom, 'NhomSanPhamID', 'TenNhom', v.NhomSanPhamID)}</select></div>
        <div class="form-row"><label>Thẻ kho</label><select id="mrTheKho">${optChon(dm.theKho, 'TheKhoDanhMucID', 'TenTheKho', v.TheKhoDanhMucID)}</select></div>
        <div class="form-row"><label>Chi tiết</label><textarea id="mrChiTiet" rows="4" style="width:100%;">${esc(v.ChiTiet || '')}</textarea></div>
        <div class="form-row"><label>Ghi chú</label><textarea id="mrGhiChu" rows="2" maxlength="500" style="width:100%;">${esc(v.GhiChu || '')}</textarea></div>
        <div class="form-row"><label>Ảnh</label><div style="flex:1;min-width:0;">
          <div class="mr-vung-anh" id="mrVungAnh">📎 Kéo thả ảnh vào đây, dán (Ctrl+V) hoặc bấm để chọn ảnh — nhiều ảnh cũng được</div>
          <div class="mr-anh-sua" id="mrAnhSua"></div>
          <div class="empty-hint" style="text-align:left;padding:4px 0;font-size:12px;">Ảnh được thu nhỏ còn 1600px và lưu trong thư mục nội bộ — phải đăng nhập mới xem được.</div>
        </div></div>
      </div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="mrHuy">Huỷ</button><button type="button" class="btn" id="mrLuu">💾 Lưu</button></div>`);
    const anhCu = (v.anh || []).slice();   // ảnh đã nằm trên máy chủ (chỉ khi sửa)
    const anhMoi = [];                     // File chờ tải lên sau khi lưu dòng
    const vung = modal.querySelector('#mrVungAnh'), khung = modal.querySelector('#mrAnhSua');
    const boUrl = (f) => { if (f && f.__url) { try { URL.revokeObjectURL(f.__url); } catch (e) { /* thôi */ } } };
    function veAnh() {
      khung.innerHTML = anhCu.map(a => `<div class="o"><img src="${a.urlNho}" data-anh="${a.url}" title="${esc(a.TenGoc || '')}">`
          + (perm.canEdit ? `<button type="button" class="x" data-xoa-cu="${a.AnhID}" title="Xoá ảnh này trên máy chủ">✕</button>` : '') + '</div>').join('')
        + anhMoi.map((f, i) => `<div class="o"><img class="moi" src="${f.__url}" title="${esc(f.name || '')} (chưa lưu)"><button type="button" class="x" data-xoa-moi="${i}" title="Bỏ ảnh này">✕</button></div>`).join('');
      khung.querySelectorAll('img[data-anh]').forEach(im => im.addEventListener('click', () => xemAnh(im.dataset.anh, im.title)));
      khung.querySelectorAll('[data-xoa-moi]').forEach(b => b.addEventListener('click', () => { boUrl(anhMoi.splice(Number(b.dataset.xoaMoi), 1)[0]); veAnh(); }));
      khung.querySelectorAll('[data-xoa-cu]').forEach(b => b.addEventListener('click', async () => {
        if (!confirm('Xoá ảnh này khỏi mã rập? Xoá là mất file trên máy chủ.')) return;
        try {
          await apiDelete(`${API}/${v.MaRapID}/anh/${b.dataset.xoaCu}`);
          const i = anhCu.findIndex(a => String(a.AnhID) === b.dataset.xoaCu); if (i >= 0) anhCu.splice(i, 1);
          const goc = rows.find(x => x.MaRapID === v.MaRapID); if (goc) goc.anh = anhCu.slice();
          veAnh(); veThan();
        } catch (e) { toast(e.message, 'error'); }
      }));
    }
    veAnh();
    /* noiDan = cả modal: con trỏ đang ở ô Chi tiết mà Ctrl+V một ảnh thì vẫn nhận; dán CHỮ vào ô thì như thường. */
    const go = ganNhanAnh(vung, (files) => { files.forEach(f => { f.__url = URL.createObjectURL(f); anhMoi.push(f); }); veAnh(); }, { noiDan: modal });
    const dong = () => { go(); anhMoi.forEach(boUrl); closeModal(); };
    modal.querySelector('#mrHuy').addEventListener('click', dong);
    modal.querySelector('#mrLuu').addEventListener('click', async () => {
      const ma = modal.querySelector('#mrMa').value.trim();
      if (!ma) { toast('Phải nhập Mã rập.', 'error'); modal.querySelector('#mrMa').focus(); return; }
      const body = {
        maRap: ma,
        nhomSanPhamId: modal.querySelector('#mrNhom').value || null,
        theKhoDanhMucId: modal.querySelector('#mrTheKho').value || null,
        chiTiet: modal.querySelector('#mrChiTiet').value,
        ghiChu: modal.querySelector('#mrGhiChu').value
      };
      const nut = modal.querySelector('#mrLuu'); nut.disabled = true; nut.textContent = '⏳ Đang lưu…';
      try {
        let id = v.MaRapID;
        if (sua) await apiPut(`${API}/${id}`, body);
        else id = (await apiPost(API, body)).data.MaRapID;
        if (anhMoi.length) {
          const fd = new FormData();
          anhMoi.forEach(f => fd.append('anh', f, f.name || 'anh.png'));
          const res = await fetch(`${API}/${id}/anh`, { method: 'POST', credentials: 'include', body: fd });
          const kq = await res.json().catch(() => ({}));
          if (!kq.success) throw new Error((sua ? '' : `Đã tạo mã rập ${ma} nhưng `) + 'tải ảnh lỗi: ' + (kq.message || ('HTTP ' + res.status)));
          if (kq.canhBao) toast(kq.canhBao, 'info', 7000);
        }
        dong();
        toast(sua ? 'Đã cập nhật mã rập ' + ma + '.' : 'Đã thêm mã rập ' + ma + '.', 'success');
        await napLai();
      } catch (e) {
        nut.disabled = false; nut.textContent = '💾 Lưu';
        toast(e.message, 'error', 8000);
      }
    });
    const oMa = modal.querySelector('#mrMa'); if (oMa && !sua) oMa.focus();
  }

  return { render };
})();
