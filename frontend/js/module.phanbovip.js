/* ================================================================================================
   module.phanbovip.js — v11.34. PHÂN BỔ KHÁCH VIP / THÂN THIẾT THEO MỐC DOANH THU NHÀ PHÂN PHỐI.
   Tab của phân hệ Thẻ kho hàng hoá (uỷ quyền từ module.khohang.js như nhapkho / kygui / zalo).

   Nguyen 23/12/2026: *"Thẻ kho hàng hóa thêm chức năng phân bổ khách hàng vip, thân thiết tính theo mốc
   doanh thu của các nhà phân phối. thêm các khách được áp dụng theo chương trình này. Tính tổng doanh thu
   và phân chia. Có các mốc số tiền tự điền"* (ảnh quy chế: VIP 220tr / thân thiết 130tr, sau CK 33%).

   · Mọi phép tính ở máy chủ (utils/phanBoKhachVip.js) — màn này chỉ hiện, kể cả "ví dụ" trong hộp Mốc
     (POST /api/phanbovip/thu) để không có bản chép thứ hai của phép chia.
   · Doanh thu tính mốc = TongTienHang của phiếu: đã CK shop 33% ở từng dòng, TRƯỚC CK NPP 17% ở chân phiếu, trước VAT
     (v11.35, Nguyen: "đã CK 33% trước thuế, không phải sau 17%"); trừ hàng trả lại (tuỳ chọn). KHÁC Dashboard (sau cả 17%).
   · Hai hộp thoại: "Mốc & cách chia" (mốc tiền tự điền, thứ tự chia, ví dụ) và "Khách áp dụng" (tick khách).
   ================================================================================================ */
window.ModulePhanBoVip = (function () {
  'use strict';
  const API = '/api/phanbovip';
  let container = null, currentUser = null, perm = {}, cfg = null, kq = null;
  const esc = (s) => escapeHtml(s == null ? '' : String(s));
  const iso = (d) => d.toISOString().slice(0, 10);
  /* v11.36 (Nguyen 23/12: "thêm mốc thời gian để tính từ tháng nào đến tháng nào"): kỳ chọn theo THÁNG ('YYYY-MM'),
     lưu được vào cấu hình (kyTu/kyDen) để mọi người mở ra cùng một kỳ. thangSangNgay = hàm thuần (bộ kiểm chạy thật):
     tháng đầu ⇒ ngày 1, tháng cuối ⇒ ngày cuối tháng — tính bằng UTC để không lệch một ngày vì múi giờ. */
  const pad2 = (n) => String(n).padStart(2, '0');
  const thangNay = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); };
  const ky = { tu: new Date().getFullYear() + '-01', den: thangNay() };   // giữ qua các lần vẽ lại
  function thangSangNgay(kyTu, kyDen) {
    const ok = (s) => /^\d{4}-\d{2}$/.test(String(s || ''));
    const tu = ok(kyTu) ? kyTu : ky.tu, den = ok(kyDen) ? kyDen : ky.den;
    const [yD, mD] = den.split('-').map(Number);
    const cuoi = new Date(Date.UTC(yD, mD, 0)).getUTCDate();   // ngày 0 của tháng sau = ngày cuối tháng này
    return { tuNgay: tu + '-01', denNgay: den + '-' + pad2(cuoi) };
  }
  const nhanThang = (ym) => { const [y, m] = String(ym || '').split('-'); return m ? Number(m) + '/' + y : ''; };

  async function render(el, user) {
    container = el; currentUser = user;
    const rawPerm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : ((user.permissions && user.permissions.KHOHANG) || {});
    perm = effectivePerm(user, 'KHOHANG', 'phanbovip', rawPerm);
    const body = than();
    body.innerHTML = '<div class="empty-hint">Đang tải cấu hình chương trình...</div>';
    try { cfg = (await apiGet(API + '/cauhinh')).data; }
    catch (e) { body.innerHTML = '<div class="empty-hint" style="text-align:left;color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>'; return; }
    if (cfg.kyTu) ky.tu = cfg.kyTu;
    if (cfg.kyDen) ky.den = cfg.kyDen;
    veKhung();
    await tinh();
  }
  const than = () => container.querySelector('#khBody') || container;

  function tomTatCfg() {
    if (!cfg) return '';
    return cfg.muc.map(m => '<b>' + esc(m.ten) + '</b> ' + fmtTien(m.tien) + ' đ').join(' · ')
      + ' — chia <b>' + (cfg.thuTu === 'thapTruoc' ? 'mốc thấp trước' : 'mốc cao trước') + '</b>'
      + ' · doanh thu đã CK 33%, trước CK NPP, trước VAT' + (cfg.truTraLai ? ', trừ hàng trả lại' : '') + (cfg.boPhieuSale ? ', bỏ phiếu hàng sale (CK NPP = 0)' : '')
      + ' · <b>' + cfg.khach.length + '</b> khách áp dụng'
      + (cfg.kyTu && cfg.kyDen ? ' · kỳ đã lưu <b>' + nhanThang(cfg.kyTu) + ' → ' + nhanThang(cfg.kyDen) + '</b>' : '');
  }

  function veKhung() {
    const body = than();
    body.innerHTML = `
      <div class="toolbar" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <b>Phân bổ khách VIP / thân thiết</b>
        <span style="font-size:12.5px;">Từ tháng</span>${oThang('pbThangTu', ky.tu)}${oNam('pbNamTu', ky.tu)}
        <span style="font-size:12.5px;">đến tháng</span>${oThang('pbThangDen', ky.den)}${oNam('pbNamDen', ky.den)}
        <button type="button" class="btn small" id="pbTinh">🔄 Tính</button>
        ${perm.canEdit ? '<button type="button" class="btn small secondary" id="pbLuuKy" title="Ghi kỳ này vào cấu hình — mọi người mở ra cùng kỳ">💾 Lưu kỳ</button>' : ''}
        ${perm.canEdit ? '<button type="button" class="btn small secondary" id="pbMoc">⚙️ Mốc &amp; cách chia</button>' : ''}
        ${perm.canEdit ? '<button type="button" class="btn small secondary" id="pbKhach">👥 Khách áp dụng</button>' : ''}
        <button type="button" class="btn small secondary" id="pbIn">🖨️ In</button>
      </div>
      <div class="empty-hint" id="pbTomTat" style="text-align:left;padding:4px 0 8px;">${tomTatCfg()}</div>
      <div id="pbBang"><div class="empty-hint">Đang tính...</div></div>`;
    body.querySelector('#pbTinh').addEventListener('click', tinh);
    const docKy = () => {
      ky.tu = body.querySelector('#pbNamTu').value + '-' + pad2(body.querySelector('#pbThangTu').value);
      ky.den = body.querySelector('#pbNamDen').value + '-' + pad2(body.querySelector('#pbThangDen').value);
    };
    ['pbThangTu', 'pbNamTu', 'pbThangDen', 'pbNamDen'].forEach(id => body.querySelector('#' + id).addEventListener('change', docKy));
    const bLuuKy = body.querySelector('#pbLuuKy');
    if (bLuuKy) bLuuKy.addEventListener('click', async () => {
      docKy();
      if (ky.tu > ky.den) { toast('Tháng bắt đầu phải trước tháng kết thúc.', 'error'); return; }
      try { cfg = (await apiPut(API + '/cauhinh', { kyTu: ky.tu, kyDen: ky.den })).data; toast('Đã lưu kỳ ' + nhanThang(ky.tu) + ' → ' + nhanThang(ky.den) + '.', 'success'); veKhung(); await tinh(); }
      catch (e) { toast(e.message, 'error', 8000); }
    });
    const bMoc = body.querySelector('#pbMoc'); if (bMoc) bMoc.addEventListener('click', moHopMoc);
    const bKhach = body.querySelector('#pbKhach'); if (bKhach) bKhach.addEventListener('click', moHopKhach);
    body.querySelector('#pbIn').addEventListener('click', inBang);
  }

  /* Ô chọn tháng / năm — nằm trong .toolbar nên enhanceOneSelect tự thu ngắn vừa chữ (v11.18). */
  const oThang = (id, ym) => `<select id="${id}">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${Number(String(ym).split('-')[1]) === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>`;
  const oNam = (id, ym) => { const nay = new Date().getFullYear(), y = Number(String(ym).split('-')[0]) || nay; const ds = []; for (let n = Math.min(y, nay - 3); n <= Math.max(y, nay + 1); n++) ds.push(n);
    return `<select id="${id}">${ds.map(n => `<option value="${n}"${n === y ? ' selected' : ''}>${n}</option>`).join('')}</select>`; };

  async function tinh() {
    const o = than().querySelector('#pbBang'); if (!o) return;
    o.innerHTML = '<div class="empty-hint">Đang tính...</div>';
    if (ky.tu > ky.den) { o.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Tháng bắt đầu phải trước tháng kết thúc.</div>'; return; }
    const ng = thangSangNgay(ky.tu, ky.den);
    try {
      kq = (await apiGet(API + '/bang?tuNgay=' + encodeURIComponent(ng.tuNgay) + '&denNgay=' + encodeURIComponent(ng.denNgay))).data;
      o.innerHTML = bangHtml(kq, false);
    } catch (e) { o.innerHTML = '<div class="empty-hint" style="color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>'; }
  }

  /* Bảng: cột mốc sinh theo cfg.muc (hai hay nhiều hạng đều hiện đủ). `in` = bản in (không nút). */
  function bangHtml(d, in_) {
    if (!d) return '';
    const muc = d.cfg.muc;
    const dau = d.canhBao ? `<div class="empty-hint" style="color:#e65100;text-align:left;">${esc(d.canhBao)}</div>` : '';
    if (!d.dong.length) return dau || '<div class="empty-hint">Chưa có dữ liệu.</div>';
    const t = d.tong;
    return dau + `
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        ${the('Tổng doanh thu tính mốc', fmtTien(t.dtTinh) + ' đ', '#1565c0', `${fmtNumber(t.soKhach)} NPP · ${fmtNumber(t.soPhieu)} phiếu · kỳ ${fmtDate(d.tuNgay)} → ${fmtDate(d.denNgay)}`)}
        ${muc.map((m, i) => the(esc(m.ten), fmtNumber(t.soLuong[i]) + ' khách', i === 0 ? '#c62828' : '#2e7d32', 'mốc ' + fmtTien(m.tien) + ' đ / khách')).join('')}
        ${the('NPP đạt mốc', `${fmtNumber(t.soKhachDat)} / ${fmtNumber(t.soKhach)}`, '#455a64', '')}
      </div>
      <div class="table-wrap"><table class="data-table" data-nostt><thead><tr>
        <th style="width:44px;">STT</th><th>Nhà phân phối</th><th class="num">Số phiếu</th>
        ${d.cfg.boPhieuSale ? '<th class="num" title="Phiếu có CK NPP = 0 (hàng sale) — KHÔNG tính vào doanh thu mốc: số phiếu / tiền">Phiếu sale bỏ</th>' : ''}
        <th class="num" title="Dòng TỔNG CỘNG của phiếu: đã trừ CK shop ở từng dòng (quy chế ${esc(String(d.cfg.chietKhau))}%, khuyến mãi có thể khác), CHƯA trừ CK NPP, chưa VAT">Tổng cộng (đã CK shop)</th>
        ${d.cfg.truTraLai ? '<th class="num">Trả lại</th>' : ''}<th class="num">DT tính mốc</th>
        ${muc.map(m => `<th class="num">${esc(m.ten)}</th>`).join('')}<th class="num">Còn dư</th>
        <th class="num" title="Tiền CK NPP ở chân phiếu (và % trung bình) — chỉ để đối chiếu, KHÔNG trừ vào doanh thu tính mốc">CK NPP (đối chiếu)</th>
        <th class="num" title="Sau cả CK NPP, trước VAT — là số Dashboard kinh doanh gọi là doanh thu">DT trước VAT</th><th>Ghi chú</th>
      </tr></thead><tbody>
        ${d.dong.map((r, i) => `<tr${r.datMoc ? '' : ' style="color:#9e9e9e;"'}>
          <td>${i + 1}</td><td><b>${esc(r.ten)}</b></td><td class="num">${fmtNumber(r.soPhieu)}</td>
          ${d.cfg.boPhieuSale ? `<td class="num" style="color:#9e9e9e;">${r.soPhieuSale ? fmtNumber(r.soPhieuSale) + ' / ' + fmtTien(r.dtSale) : ''}</td>` : ''}
          <td class="num">${fmtTien(r.doanhThu)}</td>
          ${d.cfg.truTraLai ? `<td class="num">${r.traLai ? fmtTien(r.traLai) : ''}</td>` : ''}
          <td class="num" style="font-weight:700;">${fmtTien(r.dtTinh)}</td>
          ${r.soLuong.map((n, j) => `<td class="num" style="font-weight:700;color:${n ? (j === 0 ? '#c62828' : '#2e7d32') : '#9e9e9e'};">${n || ''}</td>`).join('')}
          <td class="num">${fmtTien(r.du)}</td>
          <td class="num" style="color:#78909c;">${fmtTien(r.tienCK)}${r.phanTramCK != null ? ` <span style="font-size:11px;">(${r.phanTramCK}%)</span>` : ''}</td>
          <td class="num" style="color:#78909c;">${fmtTien(r.truocVAT)}</td>
          <td style="font-size:12px;">${r.datMoc ? '' : (r.soPhieu ? 'chưa đạt mốc thấp nhất' : 'không có phiếu trong kỳ')}</td>
        </tr>`).join('')}
      </tbody><tfoot><tr data-tong style="font-weight:700;background:#f4f6f8;">
        <td colspan="2">TỔNG (${fmtNumber(t.soKhach)} NPP)</td><td class="num">${fmtNumber(t.soPhieu)}</td>
        ${d.cfg.boPhieuSale ? `<td class="num">${t.soPhieuSale ? fmtNumber(t.soPhieuSale) + ' / ' + fmtTien(t.dtSale) : ''}</td>` : ''}
        <td class="num">${fmtTien(t.doanhThu)}</td>
        ${d.cfg.truTraLai ? `<td class="num">${fmtTien(t.traLai)}</td>` : ''}<td class="num">${fmtTien(t.dtTinh)}</td>
        ${t.soLuong.map(n => `<td class="num">${fmtNumber(n)}</td>`).join('')}<td></td>
        <td class="num">${fmtTien(t.tienCK)}</td><td class="num">${fmtTien(t.truocVAT)}</td><td></td>
      </tr></tfoot></table></div>
      ${in_ ? '' : '<div class="empty-hint" style="text-align:left;font-size:12px;">Doanh thu tính mốc = "Tổng cộng" của phiếu bán hàng chưa huỷ trong kỳ — đã trừ CK shop ' + esc(String(d.cfg.chietKhau)) + '% ở từng dòng, CHƯA trừ CK NPP ở chân phiếu, chưa VAT' + (d.cfg.truTraLai ? ', trừ hàng trả lại' : '') + (d.cfg.boPhieuSale ? ', BỎ phiếu có CK NPP = 0 (hàng sale) và hàng trả lại của phiếu đó' : '') + '. (Dashboard kinh doanh dùng số sau cả CK NPP — nên thấp hơn cột này.) Chia theo mốc: ' + (d.cfg.thuTu === 'thapTruoc' ? 'dành một suất mốc thấp nhất trước, phần còn lại chia mốc cao' : 'mốc cao trước, phần dư chia xuống mốc thấp') + '.</div>'}`;
  }
  function the(nhan, gt, mau, phu) {
    return `<div style="flex:1;min-width:160px;border:1px solid #cfd8dc;border-radius:6px;padding:8px 12px;background:#fff;">
      <div style="font-size:12px;color:#5f6368;">${nhan}</div><div style="font-size:20px;font-weight:700;color:${mau};">${gt}</div>
      ${phu ? `<div style="font-size:12px;color:#78909c;">${phu}</div>` : ''}</div>`;
  }

  function inBang() {
    if (!kq || !kq.dong.length) { toast('Chưa có bảng để in.', 'error'); return; }
    printHtml('Phân bổ khách VIP - thân thiết', `
      <h2 style="text-align:center;margin:0 0 4px;">PHÂN BỔ KHÁCH VIP / THÂN THIẾT THEO DOANH THU NHÀ PHÂN PHỐI</h2>
      <div style="text-align:center;margin-bottom:6px;">Kỳ ${fmtDate(kq.tuNgay)} → ${fmtDate(kq.denNgay)} · ${cfg.muc.map(m => esc(m.ten) + ' ' + fmtTien(m.tien) + ' đ').join(' · ')}</div>
      ${bangHtml(kq, true)}`, { khoGiay: 'A4', chieuGiay: 'ngang', extraStyle: 'th,td{font-size:11.5px;padding:4px 6px;}' });
  }

  /* ---------- Hộp MỐC & CÁCH CHIA ---------- */
  function moHopMoc() {
    const dongMoc = (m) => `<tr><td><input type="text" class="pb-ten" value="${esc(m.ten)}" maxlength="60" style="width:100%;"></td>
      <td><input type="number" class="pb-tien" value="${m.tien}" min="0" step="1000000" style="width:100%;"></td>
      <td><button type="button" class="btn small danger pb-bo" title="Bỏ mốc này">✕</button></td></tr>`;
    const modal = openModal(`
      <div class="modal-head"><h3>⚙️ Mốc doanh thu &amp; cách chia</h3></div>
      <div class="modal-body">
        <table class="data-table" data-nostt data-khongtim><thead><tr><th>Hạng khách</th><th style="width:200px;">Doanh thu NPP cho 1 khách (đ)</th><th style="width:50px;"></th></tr></thead>
          <tbody id="pbDsMoc">${cfg.muc.map(dongMoc).join('')}</tbody></table>
        <button type="button" class="btn small secondary" id="pbThemMoc" style="margin:6px 0 10px;">➕ Thêm mốc</button>
        <div class="form-row"><label>Cách chia</label><div style="flex:1;font-size:13px;">
          <label><input type="radio" name="pbThuTu" value="caoTruoc"${cfg.thuTu !== 'thapTruoc' ? ' checked' : ''}> <b>Mốc cao trước</b> — đúng chữ quy chế: đạt 220tr ⇒ 1 VIP, đạt 130tr ⇒ 1 thân thiết; dư chia xuống mốc thấp</label><br>
          <label><input type="radio" name="pbThuTu" value="thapTruoc"${cfg.thuTu === 'thapTruoc' ? ' checked' : ''}> <b>Dành một suất mốc thấp trước</b> — đúng VÍ DỤ trong quy chế (2 tỷ ⇒ 8 VIP + 1 thân thiết)</label>
        </div></div>
        <div class="form-row"><label>Thử với doanh thu</label><div style="flex:1;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input type="number" id="pbThuDT" value="2000000000" step="10000000" style="width:170px;"><span id="pbViDu" style="font-size:13px;color:#1a73e8;"></span></div></div>
        <div class="form-row"><label>% CK đã trừ (quy chế)</label><input type="number" id="pbCK" value="${esc(String(cfg.chietKhau))}" min="0" max="100" step="0.5" style="width:100px;">
          <span class="empty-hint" style="padding:0 8px;font-size:12px;">chỉ để ghi nhớ — là CK shop trên giá bán lẻ ở từng dòng phiếu; doanh thu tính mốc lấy đúng "Tổng cộng" của phiếu (trước CK NPP, trước VAT), không nhân thêm</span></div>
        <div class="form-row"><label>Hàng trả lại</label><label style="font-size:13px;"><input type="checkbox" id="pbTruTraLai"${cfg.truTraLai ? ' checked' : ''}> trừ hàng khách trả lại trong kỳ khỏi doanh thu tính mốc</label></div>
        <div class="form-row"><label>Hàng sale</label><label style="font-size:13px;"><input type="checkbox" id="pbBoSale"${cfg.boPhieuSale ? ' checked' : ''}> bỏ phiếu bán hàng có <b>CK NPP = 0</b> (hàng sale) khỏi doanh thu tính mốc</label></div>
        <div class="form-row"><label>Ghi chú</label><textarea id="pbGhiChu" rows="2" maxlength="500" style="width:100%;">${esc(cfg.ghiChu || '')}</textarea></div>
      </div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="pbHuy">Huỷ</button><button type="button" class="btn" id="pbLuuMoc">💾 Lưu</button></div>`);
    const docMoc = () => Array.from(modal.querySelectorAll('#pbDsMoc tr')).map(tr => ({ ten: tr.querySelector('.pb-ten').value, tien: Number(tr.querySelector('.pb-tien').value) || 0 }));
    const thuTu = () => (modal.querySelector('input[name="pbThuTu"]:checked') || {}).value || 'caoTruoc';
    let hen = null;
    const viDu = () => {   // phép chia ở MÁY CHỦ — không chép công thức sang đây
      clearTimeout(hen);
      hen = setTimeout(async () => {
        const o = modal.querySelector('#pbViDu'); if (!o) return;
        try {
          const d = (await apiPost(API + '/thu', { muc: docMoc(), thuTu: thuTu(), doanhThu: Number(modal.querySelector('#pbThuDT').value) || 0 })).data;
          const k = d.ketQua[0];
          o.textContent = '⇒ ' + d.muc.map((m, i) => k.soLuong[i] + ' ' + m.ten).join(' + ') + ' · dư ' + fmtTien(k.du) + ' đ';
        } catch (e) { o.textContent = e.message; }
      }, 250);
    };
    const gan = () => modal.querySelectorAll('.pb-bo').forEach(b => { b.onclick = () => { if (modal.querySelectorAll('#pbDsMoc tr').length <= 1) { toast('Phải còn ít nhất một mốc.', 'error'); return; } b.closest('tr').remove(); viDu(); }; });
    gan();
    modal.querySelector('#pbThemMoc').addEventListener('click', () => { modal.querySelector('#pbDsMoc').insertAdjacentHTML('beforeend', dongMoc({ ten: '', tien: 0 })); gan(); });
    modal.addEventListener('input', viDu); modal.addEventListener('change', viDu);
    viDu();
    modal.querySelector('#pbHuy').addEventListener('click', () => closeModal());
    modal.querySelector('#pbLuuMoc').addEventListener('click', async () => {
      const muc = docMoc().filter(m => m.tien > 0);
      if (!muc.length) { toast('Phải có ít nhất một mốc tiền > 0.', 'error'); return; }
      try {
        cfg = (await apiPut(API + '/cauhinh', { muc, thuTu: thuTu(), chietKhau: Number(modal.querySelector('#pbCK').value) || 0,
          truTraLai: modal.querySelector('#pbTruTraLai').checked, boPhieuSale: modal.querySelector('#pbBoSale').checked, ghiChu: modal.querySelector('#pbGhiChu').value })).data;
        closeModal(); toast('Đã lưu mốc & cách chia.', 'success'); veKhung(); await tinh();
      } catch (e) { toast(e.message, 'error', 8000); }
    });
  }

  /* ---------- Hộp KHÁCH ÁP DỤNG ---------- */
  async function moHopKhach() {
    let ds = [];
    try { ds = (await apiGet(API + '/khach')).data || []; } catch (e) { toast(e.message, 'error'); return; }
    const chon = new Set(cfg.khach.map(k => k.ten.toLowerCase()));
    const modal = openModal(`
      <div class="modal-head"><h3>👥 Khách (nhà phân phối) được áp dụng chương trình</h3></div>
      <div class="modal-body">
        <input type="text" id="pbTim" placeholder="Gõ để tìm khách..." style="width:100%;margin-bottom:8px;">
        <div class="empty-hint" style="text-align:left;">Tick khách tham gia. Nút <b>Chọn hết / Bỏ hết</b> chỉ tác động các dòng đang hiện.
          Cột doanh thu là LŨY KẾ mọi phiếu (để nhận ra NPP), không phải số của kỳ.</div>
        <div style="margin:6px 0;"><button type="button" class="btn small secondary" id="pbChonHet">Chọn hết</button> <button type="button" class="btn small secondary" id="pbBoHet">Bỏ hết</button> <span id="pbDem" style="font-size:12.5px;color:#5f6368;"></span></div>
        <div class="table-wrap" style="max-height:52vh;overflow:auto;"><table class="data-table" data-nostt data-khongtim><thead><tr>
          <th style="width:40px;"></th><th>Khách hàng</th><th class="num">Số phiếu</th><th class="num">Doanh thu lũy kế</th></tr></thead>
          <tbody>${ds.map((k, i) => `<tr data-i="${i}" data-tim="${esc(boDau(k.ten))}"><td><input type="checkbox" class="pb-tick"${chon.has(k.ten.toLowerCase()) ? ' checked' : ''}></td>
            <td>${esc(k.ten)}${k.id ? '' : ' <span style="color:#9e9e9e;font-size:11px;">(chưa có trong danh mục)</span>'}</td>
            <td class="num">${fmtNumber(k.soPhieu)}</td><td class="num">${fmtTien(k.doanhThu)}</td></tr>`).join('')}</tbody></table></div>
      </div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="pbHuyK">Huỷ</button><button type="button" class="btn" id="pbLuuK">💾 Lưu danh sách</button></div>`);
    const dong = () => Array.from(modal.querySelectorAll('tbody tr'));
    const dem = () => { modal.querySelector('#pbDem').textContent = 'Đang chọn ' + modal.querySelectorAll('.pb-tick:checked').length + ' / ' + ds.length + ' khách'; };
    const hien = () => dong().filter(tr => tr.style.display !== 'none');
    modal.querySelector('#pbTim').addEventListener('input', (e) => { const q = boDau(e.target.value); dong().forEach(tr => { tr.style.display = !q || tr.dataset.tim.indexOf(q) !== -1 ? '' : 'none'; }); });
    modal.querySelector('#pbChonHet').addEventListener('click', () => { hien().forEach(tr => { tr.querySelector('.pb-tick').checked = true; }); dem(); });
    modal.querySelector('#pbBoHet').addEventListener('click', () => { hien().forEach(tr => { tr.querySelector('.pb-tick').checked = false; }); dem(); });
    modal.addEventListener('change', dem); dem();
    modal.querySelector('#pbHuyK').addEventListener('click', () => closeModal());
    modal.querySelector('#pbLuuK').addEventListener('click', async () => {
      const khach = dong().filter(tr => tr.querySelector('.pb-tick').checked).map(tr => { const k = ds[Number(tr.dataset.i)]; return { id: k.id, ten: k.ten }; });
      try {
        cfg = (await apiPut(API + '/cauhinh', { khach })).data;
        closeModal(); toast('Đã lưu ' + cfg.khach.length + ' khách áp dụng.', 'success'); veKhung(); await tinh();
      } catch (e) { toast(e.message, 'error', 8000); }
    });
  }

  return { render };
})();
