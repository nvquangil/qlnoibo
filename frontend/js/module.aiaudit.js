/* ================================================================================================
   module.aiaudit.js — v10.61. TRUNG TAM RA SOAT AI (Gemini / ChatGPT / Doi chieu kep).
   Tab 'aiaudit' cua phan he BAO CAO. Nguyen 5/12/2026.

   🔴 BA LUAT CUA FILE NAY
     1. KHONG dung dau nhay nguoc (template literal) — noi dung AI tra ve co the chua ` va ${ }, nhet
        vao template literal la sap file (luat §2 CLAUDE.md). Toan bo HTML dung cong chuoi.
     2. Markdown cua AI -> HTML qua `mdSangHtml()` TU VIET, ESCAPE TRUOC roi moi chuyen: AI tra ve
        chu lay tu du lieu nguoi dung go (ten hang, ten khach) — co the chua <script>. Khong them
        thu vien markdown ngoai (them 2 CDN + DOMPurify chi de ve bang va dam).
     3. Goi AI chay NEN o may chu, man hinh POLL moi 3 giay (apiFetch cat o 30 giay, AI mat 20–120s).
   ================================================================================================ */
(function () {
  'use strict';
  const API = '/api/ai-audit';
  let container = null, currentUser = null, cauHinh = null;
  let chon = { ncc: 'gemini', phamVi: ['kho', 'vai', 'banhang', 'congno', 'sanxuat', 'nhansu', 'luong'], tuNgay: '', denNgay: '' };
  let baoCaoDangXem = null, pollTimer = null, dsLichSu = [], daChonNcc = false;

  const esc = (s) => (window.escapeHtml ? escapeHtml(s == null ? '' : s) : String(s == null ? '' : s));
  const NHAN_PV = { kho: 'Kho hàng hoá', vai: 'Kho vải', banhang: 'Bán hàng / NPP', congno: 'Công nợ', sanxuat: 'Sản xuất', nhansu: 'Nhân sự', luong: 'Lương' };

  /* v10.63: BỎ chọn kỳ. Máy chủ mặc định TOÀN THỜI GIAN khi không nhận tuNgay/denNgay.
     Giữ hàm rỗng để không phải đi sửa mọi nơi gọi (và để thấy rõ nó đã bị bỏ, không phải quên). */
  function macDinhKy() { chon.tuNgay = ''; chon.denNgay = ''; }

  /* ================================================================================================
     MARKDOWN -> HTML (an toan). Escape toan bo truoc, roi chi "mo" lai nhung mau markdown da biet.
     ============================================================================================== */
  function dongNoiTuyen(s) {
    return s
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^\w])_([^_]+)_(?=[^\w]|$)/g, '$1<i>$2</i>');
  }
  function mucDo(dong) {
    if (dong.indexOf('🔴') >= 0) return 'ai-do';
    if (dong.indexOf('🟡') >= 0) return 'ai-vang';
    if (dong.indexOf('🟢') >= 0) return 'ai-xanh';
    return '';
  }
  function mdSangHtml(md) {
    const dong = esc(String(md || '')).replace(/\r/g, '').split('\n');
    const ra = [];
    let i = 0, trongCode = false, bang = null, ds = null;
    const dongBang = () => { if (bang) { ra.push(bang.html + '</tbody></table></div>'); bang = null; } };
    const dongDs = () => { if (ds) { ra.push('</' + ds + '>'); ds = null; } };
    while (i < dong.length) {
      const l = dong[i]; i++;
      if (/^```/.test(l)) { dongBang(); dongDs(); if (trongCode) { ra.push('</pre>'); trongCode = false; } else { ra.push('<pre class="ai-code">'); trongCode = true; } continue; }
      if (trongCode) { ra.push(l); continue; }
      const h = /^(#{1,4})\s+(.*)$/.exec(l);
      if (h) { dongBang(); dongDs(); ra.push('<h' + (h[1].length + 1) + ' class="ai-h ' + mucDo(h[2]) + '">' + dongNoiTuyen(h[2]) + '</h' + (h[1].length + 1) + '>'); continue; }
      if (/^\s*\|/.test(l)) {
        const o = l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim());
        if (o.every(x => /^:?-{2,}:?$/.test(x))) continue;              // dong ke |---|---|
        if (!bang) { dongDs(); bang = { html: '<div class="ai-bang"><table><thead><tr>' + o.map(x => '<th>' + dongNoiTuyen(x) + '</th>').join('') + '</tr></thead><tbody>' }; }
        else bang.html += '<tr class="' + mucDo(l) + '">' + o.map(x => '<td>' + dongNoiTuyen(x) + '</td>').join('') + '</tr>';
        continue;
      }
      dongBang();
      const li = /^\s*([-*•]|\d+[.)])\s+(.*)$/.exec(l);
      if (li) {
        const loai = /^\d/.test(li[1]) ? 'ol' : 'ul';
        if (ds !== loai) { dongDs(); ra.push('<' + loai + ' class="ai-ds">'); ds = loai; }
        ra.push('<li class="' + mucDo(li[2]) + '">' + dongNoiTuyen(li[2]) + '</li>');
        continue;
      }
      dongDs();
      if (!l.trim()) continue;
      ra.push('<p class="' + mucDo(l) + '">' + dongNoiTuyen(l) + '</p>');
    }
    dongBang(); dongDs(); if (trongCode) ra.push('</pre>');
    return ra.join('\n');
  }

  /* 🔴 v10.61a: LUAT CSS CUA FILE NAY. Bo quy tac duoi day duoc DUNG O BA NOI: tab Ra soat AI,
     bong bong Tro ly AI, va ban IN (printHtml). Vi vay giu NGUYEN VAN mot ban `QT_CSS` (khong co
     the <style>), roi:
       · man hinh  -> `nhungCssChung()` nhet vao <head> MOT LAN (bong bong mo duoc truoc khi ai do
         vao tab, nen khong duoc de CSS nam trong innerHTML cua tab nua);
       · ban in    -> `CSS` (co the <style>) vi cua so in la document khac, khong thay <head> nay.
     Sua mot cho la ca ba noi doi theo — khong chep thanh hai ban (luat §0.2). */
  const QT_CSS = ''
    + '.ai-h{margin:14px 0 6px;color:#1a3d8f}.ai-ds{margin:4px 0 8px 18px}.ai-ds li{margin:3px 0}'
    + '.ai-bang{overflow:auto;margin:6px 0}.ai-bang table{font-size:12.5px;border-collapse:collapse}.ai-bang th,.ai-bang td{border:1px solid #dfe3e8;padding:4px 7px;vertical-align:top}'
    + '.ai-code{background:#f3f4f6;border:1px solid #e0e3e7;border-radius:6px;padding:8px;font-size:12px;white-space:pre-wrap;overflow:auto}'
    + '.ai-do{background:#fdecea;border-left:3px solid #c0392b;padding-left:6px}.ai-vang{background:#fff7e6;border-left:3px solid #e6a100;padding-left:6px}.ai-xanh{background:#e9f7ef;border-left:3px solid #137333;padding-left:6px}'
    + 'tr.ai-do td{background:#fdecea}tr.ai-vang td{background:#fff7e6}tr.ai-xanh td{background:#e9f7ef}'
    + '.ai-khung{border:1px solid #e0e3e7;border-radius:8px;padding:12px;background:#fff;min-height:120px}'
    + '.ai-cot2{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:900px){.ai-cot2{grid-template-columns:1fr}}'
    + '.ai-chat{display:flex;flex-direction:column;gap:8px}.ai-hoi{background:#e8f0fe;border-radius:8px;padding:8px 10px;align-self:flex-end;max-width:85%}.ai-dap{background:#f8f9fa;border:1px solid #e0e3e7;border-radius:8px;padding:8px 10px;max-width:95%}';

  const CSS = '<style>' + QT_CSS + '</style>';          // chi dung cho cua so IN

  function nhungCssChung() {
    if (document.getElementById('aiChungCss')) return;
    const st = document.createElement('style');
    st.id = 'aiChungCss';
    st.textContent = QT_CSS;
    document.head.appendChild(st);
  }

  /* ================================================================================================
     KHUNG MAN HINH
     ============================================================================================== */
  async function render(el, user) {
    container = el; currentUser = user;
    macDinhKy();
    container.innerHTML = '<div class="empty-hint">Đang tải cấu hình AI...</div>';
    try { cauHinh = (await apiGet(API + '/cauhinh')).data; }
    catch (e) {
      container.innerHTML = '<div class="empty-hint" style="text-align:left;color:#c0392b;">Lỗi: ' + esc(e.message) + '</div>';
      return;
    }
    /* Lan dau mo tab: lay che do mac dinh tu cau hinh. Nhung lan sau giu lua chon cua nguoi dung. */
    if (!daChonNcc) { chon.ncc = cauHinh.nhaCungCap || 'gemini'; daChonNcc = true; }
    veKhung();
    napLichSu();
  }

  function veKhung() {
    const c = cauHinh || {};
    const thieu = [];
    if (c.coBang === false) thieu.push('Chưa chạy <b>database\\migration_v925.sql</b> — chưa lưu được báo cáo.');
    if (c.sdk && (!c.sdk.gemini || !c.sdk.openai)) thieu.push('Máy chủ chưa cài SDK (' + (!c.sdk.gemini ? '@google/genai ' : '') + (!c.sdk.openai ? 'openai' : '') + ') — trong thư mục <code>backend</code> chạy <code>npm install @google/genai openai</code> rồi <code>pm2 restart qlnoibo</code>.');
    if (!c.coGemini && !c.coOpenai) thieu.push('Chưa có khoá API nào — bấm ⚙️ Cấu hình' + (c.laAdmin ? '' : ' (cần Admin)') + ' hoặc đặt <code>GEMINI_API_KEY</code> / <code>OPENAI_API_KEY</code> trong <code>backend\\.env</code>.');

    const nutNcc = (k, nhan, co) => '<button type="button" class="btn small ' + (chon.ncc === k ? '' : 'secondary') + '" data-ncc="' + k + '"'
      + (co ? '' : ' disabled title="Chưa có khoá / SDK"') + '>' + nhan + '</button>';
    const oPv = (k) => '<label style="font-size:12.5px;margin-right:10px;white-space:nowrap;"><input type="checkbox" class="ai-pv" value="' + k + '"'
      + (chon.phamVi.indexOf(k) >= 0 ? ' checked' : '') + '> ' + NHAN_PV[k] + '</label>';

    nhungCssChung();                 // v10.61a: CSS o <head> (bong bong can truoc khi mo tab)
    container.innerHTML = ''
      + '<div class="toolbar" style="display:block;">'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">'
      + '<b style="font-size:15px;">🤖 Trung tâm Rà soát AI</b>'
      + '<span style="font-size:12px;color:#5f6368;">Gemini: <b>' + esc(c.geminiModel || '—') + '</b> · ChatGPT: <b>' + esc(c.openaiModel || '—') + '</b></span>'
      + '<span style="margin-left:auto;display:flex;gap:6px;">'
      + '<button type="button" class="btn small secondary" id="aiXemDL" title="Xem đúng gói dữ liệu sẽ gửi cho AI — không tốn tiền">🔍 Dữ liệu sẽ gửi</button>'
      + (c.laAdmin ? '<button type="button" class="btn small secondary" id="aiCauHinh">⚙️ Cấu hình</button>' : '')
      + '</span></div>'
      + (thieu.length ? '<div style="color:#c0392b;font-size:13px;background:#fdecea;border:1px solid #f5c6c0;border-radius:6px;padding:8px 10px;margin-bottom:8px;">⚠️ ' + thieu.join('<br>⚠️ ') + '</div>' : '')
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">'
      + '<span style="font-size:12.5px;color:#5f6368;">Chế độ AI:</span>'
      + nutNcc('gemini', '✨ Gemini', c.coGemini && c.sdk && c.sdk.gemini)
      + nutNcc('openai', '💬 ChatGPT', c.coOpenai && c.sdk && c.sdk.openai)
      + nutNcc('cahai', '⚖️ Đối chiếu kép (cả hai)', c.coGemini && c.coOpenai && c.sdk && c.sdk.gemini && c.sdk.openai)
      + '<span style="border-left:1px solid #e0e3e7;height:22px;"></span>'
      /* v10.63: BỎ ô kỳ — luôn TOÀN THỜI GIAN. So sánh xu hướng (khách giảm mua) dùng cửa sổ
         30 ngày gần nhất vs 30 ngày liền trước, máy chủ tự tính. */
      + '<span style="font-size:12.5px;color:#5f6368;">🗓️ ' + (c.ngayGoc ? 'Từ <b>' + esc(c.ngayGoc) + '</b> đến nay' : '<b>Toàn thời gian</b>')
      + ' · so sánh xu hướng ' + esc(c.soNgaySoSanh || 30) + ' ngày'
      + (c.laAdmin ? ' <i>(đổi ở ⚙️ Cấu hình)</i>' : '') + '</span>'
      + '</div>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">'
      + '<span style="font-size:12.5px;color:#5f6368;margin-right:4px;">Phạm vi:</span>'
      + Object.keys(NHAN_PV).map(oPv).join('')
      + '<button type="button" class="btn small secondary" id="aiToanBo">Toàn bộ</button>'
      + '<button type="button" class="btn" id="aiChay" style="margin-left:auto;">🚀 Chạy rà soát ngay</button>'
      + '</div>'
      + '<div style="font-size:11.5px;color:#5f6368;">Dữ liệu gửi đi là <b>số liệu tổng hợp</b> (tối đa ' + esc(c.soDongToiDa || 40) + ' dòng mỗi danh sách); nhân viên chỉ gửi <b>mã</b>, không gửi tên / SĐT / CCCD / tài khoản. '
      + 'Bấm <b>🔍 Dữ liệu sẽ gửi</b> để xem trước. Mỗi lần chạy mất 20–120 giây và tốn phí API.</div>'
      + '</div>'
      + '<div id="aiKetQua" style="margin:12px 0;"></div>'
      + '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start;">'
      + '<div style="flex:2;min-width:360px;">'
      + '<h4 style="margin:6px 0;">💬 Hỏi nhanh về số liệu</h4>'
      + '<div id="aiChat" class="ai-chat ai-khung" style="max-height:420px;overflow:auto;"><div class="empty-hint">Ví dụ: "Khách nào giảm mua mạnh nhất tháng này?", "Mã nào tồn lâu mà giá trị lớn?", "Bộ phận nào tăng ca nhiều?"</div></div>'
      + '<div style="display:flex;gap:6px;margin-top:6px;"><input id="aiCauHoi" placeholder="Gõ câu hỏi tiếng Việt rồi Enter — AI tự chọn nhóm dữ liệu liên quan" style="flex:1;">'
      + '<button type="button" class="btn" id="aiHoi">Hỏi</button></div>'
      + '</div>'
      + '<div style="flex:1;min-width:300px;">'
      + '<h4 style="margin:6px 0;">🗂️ Lịch sử</h4><div id="aiLichSu" class="ai-khung"><div class="empty-hint">Đang tải...</div></div>'
      + '</div></div>';

    container.querySelectorAll('[data-ncc]').forEach(b => b.addEventListener('click', () => { chon.ncc = b.dataset.ncc; veKhung(); napLichSu(); }));
    container.querySelectorAll('.ai-pv').forEach(o => o.addEventListener('change', () => {
      chon.phamVi = Array.from(container.querySelectorAll('.ai-pv:checked')).map(x => x.value);
    }));
    document.getElementById('aiToanBo').addEventListener('click', () => { chon.phamVi = Object.keys(NHAN_PV); veKhung(); napLichSu(); });
    document.getElementById('aiChay').addEventListener('click', chayRaSoat);
    document.getElementById('aiXemDL').addEventListener('click', xemDuLieu);
    document.getElementById('aiHoi').addEventListener('click', hoi);
    document.getElementById('aiCauHoi').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); hoi(); } });
    const bCH = document.getElementById('aiCauHinh');
    if (bCH) bCH.addEventListener('click', moCauHinh);
    if (baoCaoDangXem) veBaoCao(baoCaoDangXem);
  }

  /* ================================================================================================
     CHAY / HOI / POLL
     ============================================================================================== */
  function dungPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }

  async function chayRaSoat() {
    if (!chon.phamVi.length) { toast('Chọn ít nhất một phạm vi.', 'error'); return; }
    const nhan = chon.ncc === 'cahai' ? 'CẢ HAI AI (tốn phí gấp đôi)' : (chon.ncc === 'gemini' ? 'Gemini' : 'ChatGPT');
    if (!confirm('Gửi số liệu tổng hợp TOÀN THỜI GIAN (' + chon.phamVi.map(k => NHAN_PV[k]).join(', ') + ') cho ' + nhan + ' để rà soát?\n\nMất 20–120 giây và tốn phí API.')) return;
    const nut = document.getElementById('aiChay'); nut.disabled = true; nut.textContent = '⏳ Đang gửi…';
    try {
      const kq = (await apiPost(API + '/full-scan', { phamVi: chon.phamVi.join(','), nhaCungCap: chon.ncc })).data;
      theoDoi(kq.reportId, 'full');
    } catch (e) { toast(e.message, 'error', 9000); }
    finally { nut.disabled = false; nut.textContent = '🚀 Chạy rà soát ngay'; }
  }

  async function hoi() {
    const o = document.getElementById('aiCauHoi');
    const cauHoi = String(o.value || '').trim();
    if (!cauHoi) { o.focus(); return; }
    const khung = document.getElementById('aiChat');
    if (khung.querySelector('.empty-hint')) khung.innerHTML = '';
    khung.insertAdjacentHTML('beforeend', '<div class="ai-hoi">' + esc(cauHoi) + '</div><div class="ai-dap" data-cho="1">⏳ Đang gom số liệu và hỏi ' + (chon.ncc === 'cahai' ? 'cả hai AI' : (chon.ncc === 'gemini' ? 'Gemini' : 'ChatGPT')) + '…</div>');
    khung.scrollTop = khung.scrollHeight;
    o.value = '';
    try {
      const kq = (await apiPost(API + '/ask', { cauHoi, nhaCungCap: chon.ncc })).data;
      theoDoi(kq.reportId, 'ask');
    } catch (e) {
      const cho = khung.querySelector('[data-cho]'); if (cho) { cho.removeAttribute('data-cho'); cho.innerHTML = '<span style="color:#c0392b;">' + esc(e.message) + '</span>'; }
    }
  }

  /* Poll moi 3 giay, toi da 5 phut. Container bi thay (doi tab) thi tu dung. */
  function theoDoi(id, loai) {
    dungPoll();
    let lan = 0;
    const kqO = document.getElementById('aiKetQua');
    if (loai === 'full' && kqO) kqO.innerHTML = '<div class="ai-khung"><div class="empty-hint">⏳ Báo cáo #' + id + ' đang chạy — AI đọc số liệu, thường 20–120 giây. Màn hình tự cập nhật.</div></div>';
    const mot = async () => {
      lan++;
      if (!document.body.contains(container) || lan > 100) { dungPoll(); return; }
      let r;
      try { r = (await apiGet(API + '/reports/' + id)).data; } catch (e) { return; }
      if (r.TrangThai === 'dang_chay') return;
      dungPoll();
      if (loai === 'ask') {
        const khung = document.getElementById('aiChat');
        const cho = khung && khung.querySelector('[data-cho]');
        if (cho) {
          cho.removeAttribute('data-cho');
          cho.innerHTML = noiDungTraLoi(r, true);
          khung.scrollTop = khung.scrollHeight;
        }
      } else { baoCaoDangXem = r; veBaoCao(r); }
      napLichSu();
    };
    pollTimer = setInterval(mot, 3000);
    setTimeout(mot, 1500);
  }

  function noiDungTraLoi(r, gon) {
    const khoi = (ten, vanBan, loi, token, ms) => {
      if (!vanBan && !loi) return '';
      return '<div><div style="font-size:12px;color:#5f6368;margin-bottom:4px;"><b>' + ten + '</b>'
        + (ms ? ' · ' + Math.round(ms / 1000) + 's' : '') + (token ? ' · ' + token + ' token' : '') + '</div>'
        + (loi ? '<div style="color:#c0392b;">' + esc(loi) + '</div>' : mdSangHtml(vanBan)) + '</div>';
    };
    const g = khoi('✨ Gemini · ' + esc(r.ModelGemini || ''), r.KetQuaGemini, r.LoiGemini, r.TokenGemini, r.MsGemini);
    const o = khoi('💬 ChatGPT · ' + esc(r.ModelOpenAI || ''), r.KetQuaOpenAI, r.LoiOpenAI, r.TokenOpenAI, r.MsOpenAI);
    if (g && o) return '<div class="ai-cot2">' + g + o + '</div>' + (r.DoiChieu && !gon ? '<div style="margin-top:10px;">' + mdSangHtml(r.DoiChieu) + '</div>' : '');
    return g || o || '<div class="empty-hint">Không có kết quả.</div>';
  }

  function veBaoCao(r) {
    const o = document.getElementById('aiKetQua');
    if (!o) return;
    const pv = String(r.PhamVi || '').split(',').map(k => NHAN_PV[k] || k).join(', ');
    o.innerHTML = '<div class="ai-khung">'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">'
      + '<b>Báo cáo #' + r.ReportID + '</b><span style="font-size:12px;color:#5f6368;">' + esc(r.BatDauLuc || '') + ' · ' + esc(pv) + '</span>'
      + '<span style="margin-left:auto;display:flex;gap:6px;">'
      + '<button type="button" class="btn small secondary" id="aiIn">🖨️ In / PDF</button>'
      + '<a class="btn small secondary" href="' + API + '/reports/' + r.ReportID + '/excel">📊 Excel</a>'
      + '<button type="button" class="btn small secondary" id="aiXemGoi">📦 Gói đã gửi</button>'
      + '</span></div>'
      + (r.TrangThai === 'loi' ? '<div style="color:#c0392b;margin-bottom:6px;">❌ Không có kết quả: ' + esc(r.LoiGemini || r.LoiOpenAI || '') + '</div>' : '')
      + '<div id="aiThan">' + noiDungTraLoi(r, false) + '</div></div>';
    document.getElementById('aiIn').addEventListener('click', () => {
      const than = document.getElementById('aiThan');
      /* Mot duong in cho ca phan mem: printHtml cua common.js (giay A4, co tieu de cong ty). */
      printHtml('Rà soát AI #' + r.ReportID + ' — ' + pv, CSS + '<h3>Rà soát AI #' + r.ReportID + '</h3><div style="font-size:12px;color:#5f6368;">' + esc(r.BatDauLuc || '') + ' · ' + esc(pv) + ' · ' + esc(r.NhaCungCap || '') + '</div>' + than.innerHTML);
    });
    document.getElementById('aiXemGoi').addEventListener('click', async () => {
      try {
        const d = (await apiGet(API + '/reports/' + r.ReportID + '?dulieu=1')).data;
        hienGoi(d.DuLieuGui, 'Gói dữ liệu ĐÃ GỬI cho AI — báo cáo #' + r.ReportID + ' (' + (d.SoKyTuGui || 0) + ' ký tự)');
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  /* ================================================================================================
     XEM DU LIEU SE GUI (khong goi AI)
     ============================================================================================== */
  async function xemDuLieu() {
    const nut = document.getElementById('aiXemDL'); nut.disabled = true;
    try {
      const d = (await apiGet(API + '/xemtruoc-dulieu?phamVi=' + encodeURIComponent(chon.phamVi.join(',')))).data;
      hienGoi(JSON.stringify(d.goi, null, 2), 'Gói dữ liệu SẼ GỬI (' + d.soKyTu + ' ký tự) — đây là TOÀN BỘ những gì rời khỏi công ty');
    } catch (e) { toast(e.message, 'error', 9000); }
    finally { nut.disabled = false; }
  }
  function hienGoi(chuoi, tieuDe) {
    let dep = String(chuoi || '');
    try { dep = JSON.stringify(JSON.parse(dep), null, 2); } catch (e) { /* da cat duoi => de nguyen */ }
    const m = openModal('<h3 style="margin:0 0 6px;">' + esc(tieuDe) + '</h3>'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:6px;">Nhân viên chỉ có mã. Không có mật khẩu, SĐT, CCCD, tài khoản ngân hàng. Mục <code>thieu</code> = phần không gom được.</div>'
      + '<pre class="ai-code" style="max-height:60vh;">' + esc(dep) + '</pre>'
      + '<div class="modal-actions"><button type="button" class="btn secondary" id="aiDongGoi">Đóng</button></div>');
    m.querySelector('#aiDongGoi').addEventListener('click', () => closeModal());
  }

  /* ================================================================================================
     LICH SU
     ============================================================================================== */
  async function napLichSu() {
    const o = document.getElementById('aiLichSu');
    if (!o) return;
    let kq;
    try { kq = await apiGet(API + '/reports?soDong=40'); } catch (e) { o.innerHTML = '<div class="empty-hint" style="color:#c0392b;">' + esc(e.message) + '</div>'; return; }
    dsLichSu = kq.data || [];
    if (kq.canhBao) { o.innerHTML = '<div class="empty-hint" style="color:#c0392b;text-align:left;">' + esc(kq.canhBao) + '</div>'; return; }
    if (!dsLichSu.length) { o.innerHTML = '<div class="empty-hint">Chưa có lần rà soát nào.</div>'; return; }
    o.innerHTML = dsLichSu.map(r => {
      const tt = r.TrangThai === 'xong' ? '✅' : (r.TrangThai === 'loi' ? '❌' : '⏳');
      const ncc = r.NhaCungCap === 'cahai' ? '⚖️' : (r.NhaCungCap === 'gemini' ? '✨' : '💬');
      return '<div class="ai-ls" data-id="' + r.ReportID + '" style="padding:6px 4px;border-bottom:1px solid #eef0f3;cursor:pointer;font-size:12.5px;">'
        + tt + ' ' + ncc + ' <b>#' + r.ReportID + '</b> ' + (r.Loai === 'ask' ? '💬 ' + esc(String(r.CauHoi || '').slice(0, 60)) : '🔎 ' + esc(String(r.PhamVi || '').split(',').map(k => NHAN_PV[k] || k).join(', ')))
        + '<div style="color:#5f6368;font-size:11px;">' + esc(r.BatDauLuc || '') + (r.NguoiChay ? ' · ' + esc(r.NguoiChay) : '') + (r.SoKyTuGui ? ' · ' + Math.round(r.SoKyTuGui / 1000) + 'k ký tự' : '') + '</div></div>';
    }).join('');
    o.querySelectorAll('.ai-ls').forEach(x => x.addEventListener('click', async () => {
      try {
        const r = (await apiGet(API + '/reports/' + x.dataset.id)).data;
        if (r.Loai === 'ask') {
          const khung = document.getElementById('aiChat');
          if (khung.querySelector('.empty-hint')) khung.innerHTML = '';
          khung.insertAdjacentHTML('beforeend', '<div class="ai-hoi">' + esc(r.CauHoi || '') + '</div><div class="ai-dap">' + noiDungTraLoi(r, true) + '</div>');
          khung.scrollTop = khung.scrollHeight;
        } else { baoCaoDangXem = r; veBaoCao(r); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        if (r.TrangThai === 'dang_chay') theoDoi(r.ReportID, r.Loai);
      } catch (e) { toast(e.message, 'error'); }
    }));
  }

  /* ================================================================================================
     CAU HINH (Admin)
     ============================================================================================== */
  function moCauHinh() {
    const c = cauHinh || {};
    /* v10.61a: Ô MODEL LÀ Ô GÕ TỰ DO + gợi ý (datalist), KHÔNG phải <select> đóng.
       Google/OpenAI ra model mới liên tục (Nguyen đang dùng gemini-4-hydrogen — bản v10.61 đầu
       không có trong danh sách nên không chọn được). Tên sai thì API trả 404 và màn hình đã
       dịch sẵn sang tiếng Việt; khoá cứng danh sách chỉ làm người dùng bí. */
    const oModel = (nhan, id, dsId, ds, dang) =>
      '<div><label style="font-size:12px;color:#5f6368;">' + nhan + '</label>'
      + '<input id="' + id + '" list="' + dsId + '" value="' + esc(dang || '') + '" spellcheck="false" autocomplete="off" style="width:190px;">'
      + '<datalist id="' + dsId + '">' + (ds || []).map(x => '<option value="' + esc(x) + '"></option>').join('') + '</datalist></div>';
    const oKhoa = (nhan, id, che, tuEnv) => '<div style="margin-bottom:8px;"><label style="font-size:12px;color:#5f6368;">' + nhan + '</label>'
      + (tuEnv ? '<div style="font-size:12.5px;">🔒 Đang dùng khoá trong <code>backend\\.env</code> (' + esc(che) + ') — .env thắng CSDL, ô dưới bị bỏ qua.</div>' : '')
      + '<input id="' + id + '" type="password" autocomplete="new-password" placeholder="' + (che ? 'Đã có (' + esc(che) + ') — để trống = giữ nguyên' : 'Dán khoá API vào đây') + '" style="width:100%;"' + (tuEnv ? ' disabled' : '') + '>'
      + (che && !tuEnv ? ' <label style="font-size:11.5px;"><input type="checkbox" id="' + id + 'Xoa"> xoá khoá này</label>' : '') + '</div>';
    const m = openModal('<h3 style="margin:0 0 8px;">⚙️ Cấu hình Trợ lý AI</h3>'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:8px;">Khoá API nhập ở đây lưu trong CSDL (bảng CauHinh) dạng <b>chữ thường</b>. An toàn hơn là đặt <code>GEMINI_API_KEY</code> / <code>OPENAI_API_KEY</code> trong <code>backend\\.env</code> — khi đó ô dưới bị bỏ qua. Màn hình không bao giờ hiện khoá đầy đủ.</div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px;">'
      + '<div><label style="font-size:12px;color:#5f6368;">Chế độ mặc định</label><select id="chNcc"><option value="gemini"' + (c.nhaCungCap === 'gemini' ? ' selected' : '') + '>Gemini</option><option value="openai"' + (c.nhaCungCap === 'openai' ? ' selected' : '') + '>ChatGPT</option><option value="cahai"' + (c.nhaCungCap === 'cahai' ? ' selected' : '') + '>Đối chiếu kép</option></select></div>'
      + oModel('Model Gemini', 'chMG', 'chMGds', c.modelGemini, c.geminiModel)
      + oModel('Model ChatGPT', 'chMO', 'chMOds', c.modelOpenai, c.openaiModel)
      + '<div style="align-self:flex-end;"><button type="button" class="btn small secondary" id="chTaiModel">🔄 Tải danh sách model</button></div>'
      + '<div><label style="font-size:12px;color:#5f6368;">Dòng tối đa / danh sách</label><input id="chSoDong" type="number" min="10" max="200" value="' + esc(c.soDongToiDa || 40) + '" style="width:90px;"></div>'
      + '</div>'
      /* v10.64: MỐC THỜI GIAN đặt được (Nguyen: "mốc thời gian để trong cấu hình cài đặt lại được"). */
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:4px;">'
      + '<div><label style="font-size:12px;color:#5f6368;">Mốc đầu dữ liệu (toàn thời gian tính từ)</label>'
      + '<input id="chNgayGoc" type="date" value="' + esc(c.ngayGoc || '') + '" style="width:160px;"></div>'
      + '<div><label style="font-size:12px;color:#5f6368;">Cửa sổ so sánh xu hướng (ngày)</label>'
      + '<input id="chSoNgay" type="number" min="7" max="365" value="' + esc(c.soNgaySoSanh || 30) + '" style="width:90px;"></div>'
      + '<button type="button" class="btn small secondary" id="chXoaGoc">↺ Lấy hết (bỏ mốc)</button>'
      + '</div>'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:8px;font-size:12px;">'
      + '<b>Mốc đầu</b> để trống = lấy <b>hết</b> dữ liệu từ đầu. Đặt muộn hơn (ví dụ <code>2024-01-01</code>) thì gói gửi AI <b>nhỏ hơn, rẻ hơn, nhanh hơn</b>, và bỏ qua dữ liệu cũ nhập thử / nhập sai thời mới dùng phần mềm.<br>'
      + '<b>Cửa sổ so sánh</b>: câu "khách nào giảm mua" so <i>N ngày gần nhất</i> với <i>N ngày liền trước</i>. Hàng may mặc theo mùa thì để 60–90 ngày sát thực tế hơn 30.</div>'
      + '<div class="empty-hint" style="text-align:left;margin-bottom:8px;font-size:12px;" id="chModelTt">Ô model <b>gõ được tự do</b> — bấm vào ô để xem gợi ý. Bấm <b>🔄 Tải danh sách model</b> để lấy danh sách <b>trực tiếp từ API</b> của Google / OpenAI bằng khoá đang dùng (không bao giờ lạc hậu).</div>'
      + oKhoa('Khoá Gemini (Google AI Studio)', 'chKG', c.geminiKeyChe, c.geminiTuEnv)
      + oKhoa('Khoá OpenAI', 'chKO', c.openaiKeyChe, c.openaiTuEnv)
      + '<div style="font-size:12px;color:#5f6368;">SDK trên máy chủ: @google/genai ' + (c.sdk && c.sdk.gemini ? '✅' : '❌ chưa cài') + ' · openai ' + (c.sdk && c.sdk.openai ? '✅' : '❌ chưa cài') + ' · migration_v925 ' + (c.coBang ? '✅' : '❌ chưa chạy') + '</div>'
      + '<div class="modal-actions"><button type="button" class="btn secondary" id="chHuy">Huỷ</button><button type="button" class="btn" id="chLuu">💾 Lưu</button></div>');
    m.querySelector('#chHuy').addEventListener('click', () => closeModal());
    if (m.querySelector('#chXoaGoc')) m.querySelector('#chXoaGoc').addEventListener('click', () => {
      const e = m.querySelector('#chNgayGoc'); if (e) e.value = '';      // trống = lấy hết từ đầu
    });

    /* 🔄 Tải danh sách model từ chính API của nhà cung cấp. Hỏng thì chỉ ghi một dòng vàng,
       ô model vẫn gõ tay được — không chặn việc lưu cấu hình. */
    const napDsModel = async (epMoi) => {
      const tt = m.querySelector('#chModelTt');
      const nut = m.querySelector('#chTaiModel');
      if (nut) { nut.disabled = true; nut.textContent = '⏳ Đang tra…'; }
      const dien = (dsId, d) => {
        const dl = m.querySelector('#' + dsId);
        if (!dl || !d || !d.ds) return;
        dl.innerHTML = d.ds.map(x => '<option value="' + esc(x.id) + '">'
          + esc(x.ten || '') + (x.vao ? ' · vào ' + Math.round(x.vao / 1000) + 'k' : '') + '</option>').join('');
      };
      const mot = async (ncc, dsId) => {
        try {
          const d = (await apiGet(API + '/models?ncc=' + ncc + (epMoi ? '&moi=1' : ''))).data;
          dien(dsId, d);
          return { ncc: ncc, n: (d.ds || []).length, nguon: d.nguon, loi: d.loi };
        } catch (e) { return { ncc: ncc, n: 0, nguon: 'loi', loi: e.message }; }
      };
      const kq = await Promise.all([mot('gemini', 'chMGds'), mot('openai', 'chMOds')]);
      if (tt) {
        tt.innerHTML = kq.map(r => {
          const ten = r.ncc === 'gemini' ? 'Gemini' : 'ChatGPT';
          if (r.nguon === 'api' || r.nguon === 'nho') return '✅ <b>' + ten + '</b>: ' + r.n + ' model từ API' + (r.nguon === 'nho' ? ' (bản nhớ 10 phút)' : '');
          return '⚠️ <b>' + ten + '</b>: không tra được danh sách — ' + esc(String(r.loi || '').slice(0, 160)) + ' <i>(vẫn gõ tay được)</i>';
        }).join('<br>');
      }
      if (nut) { nut.disabled = false; nut.textContent = '🔄 Tải lại danh sách'; }
    };
    if (m.querySelector('#chTaiModel')) m.querySelector('#chTaiModel').addEventListener('click', () => napDsModel(true));

    /* v10.62a: canh bao NGAY khi go ten model khong thuoc dong chat. Da vap that: chon
       `antigravity-preview-09-2026` (model TAC TU) => 400 kho hieu khi bam Chay. */
    const canhBaoModel = () => {
      const g = m.querySelector('#chMG'), c2 = m.querySelector('#chMO');
      const xau = [];
      if (g && g.value && !/^gemini-/i.test(g.value.trim())) xau.push('Gemini: "' + esc(g.value.trim()) + '" không thuộc dòng <b>gemini-*</b>');
      if (c2 && c2.value && !/^(gpt|o\d|chatgpt)/i.test(c2.value.trim())) xau.push('ChatGPT: "' + esc(c2.value.trim()) + '" không thuộc dòng <b>gpt-* / o*</b>');
      let o = m.querySelector('#chModelXau');
      if (!xau.length) { if (o) o.remove(); return; }
      if (!o) {
        o = document.createElement('div');
        o.id = 'chModelXau';
        o.style.cssText = 'background:#fff7e6;border-left:3px solid #e6a100;padding:6px 8px;margin-bottom:8px;font-size:12px;';
        const tt = m.querySelector('#chModelTt');
        if (tt && tt.parentNode) tt.parentNode.insertBefore(o, tt.nextSibling);
      }
      o.innerHTML = '⚠️ ' + xau.join('<br>⚠️ ')
        + '<br>Có thể là model tác tử / ảnh / giọng nói — <b>không đọc báo cáo được</b>. Vẫn lưu được nếu anh chắc chắn.';
    };
    ['#chMG', '#chMO'].forEach(id => { const e = m.querySelector(id); if (e) e.addEventListener('input', canhBaoModel); });
    canhBaoModel();
    /* Mở hộp là tra luôn (có bản nhớ 10 phút ở máy chủ nên không tốn gì). */
    if (c.laAdmin) napDsModel(false);

    m.querySelector('#chLuu').addEventListener('click', async () => {
      const v = (id) => { const e = m.querySelector('#' + id); return e ? String(e.value || '').trim() : ''; };
      const xoa = (id) => { const e = m.querySelector('#' + id + 'Xoa'); return !!(e && e.checked); };
      try {
        cauHinh = (await apiPut(API + '/cauhinh', {
          nhaCungCap: v('chNcc'), geminiModel: v('chMG'), openaiModel: v('chMO'), soDongToiDa: v('chSoDong'),
          ngayGoc: v('chNgayGoc'), soNgaySoSanh: v('chSoNgay'),
          geminiKey: xoa('chKG') ? '__XOA__' : v('chKG'), openaiKey: xoa('chKO') ? '__XOA__' : v('chKO')
        })).data;
        /* Giu lai cac co khong co trong ban tra ve cua PUT (sdk/coBang/laAdmin) bang cach nap lai. */
        cauHinh = (await apiGet(API + '/cauhinh')).data;
        closeModal(); toast('Đã lưu cấu hình AI.', 'success'); chon.ncc = cauHinh.nhaCungCap; veKhung(); napLichSu();
      } catch (e) { toast(e.message, 'error', 9000); }
    });
  }

  /* ================================================================================================
     BONG BONG TRO LY AI — v10.61a (Nguyen 5/12/2026: "Trợ lý AI làm bong bóng kiểu chát, khi cần
     gọi ra luôn").

     🔴 DUNG CHUNG, KHONG DE THEM (luat §0.2):
       · Cung route `POST /api/ai-audit/ask` va `GET /reports/:id` nhu tab Ra soat AI — KHONG them
         route, KHONG them bang. Hoi o bong bong hay o tab deu vao mot lich su `AIAuditReports`.
       · Cung `mdSangHtml` + `noiDungTraLoi` — tra loi hien y het hai noi.
       · Quyen: khong tu dung luat moi. Goi `GET /cauhinh` (da chan san bang BAOCAO view +
         ChucNang aiaudit). 403 ⇒ KHONG gan bong bong. Nguoi khong co quyen khong thay gi.

     🔴 KHONG DUNG CHO NGUOI KHAC (luat §0.1):
       · Nut chat (`.chat-nut`) o goc phai duoi, z-index 9000–9001. Bong bong AI dat BEN TRAI nut
         chat (right:84px) va z-index 8900–8901 — thap hon chat, khong bao gio de len.
       · Tren dien thoai nang len tren thanh `.m-day` (cao ~52px).
       · Co timer POLL RIENG (`pollBong`), khong dung chung `pollTimer` cua tab — mo ca hai cung luc
         van chay dung.
     ============================================================================================== */
  let bongDaGan = false, bongMo = false, pollBong = null, bongCauHinh = null;

  function cssBong() {
    nhungCssChung();                 // .ai-hoi / .ai-dap / .ai-bang… dung chung voi tab
    if (document.getElementById('aiBongCss')) return;
    const st = document.createElement('style');
    st.id = 'aiBongCss';
    st.textContent = [
      '.aiq-nut{position:fixed;right:84px;bottom:18px;width:54px;height:54px;border-radius:50%;',
      '  background:#6b3fa0;color:#fff;border:none;font-size:24px;cursor:pointer;z-index:8900;',
      '  box-shadow:0 4px 14px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;}',
      '.aiq-nut:hover{background:#56307f;}',
      '.aiq-hop{position:fixed;right:84px;bottom:82px;width:400px;height:520px;max-width:calc(100vw - 100px);',
      '  max-height:calc(100vh - 120px);background:#fff;border-radius:12px;z-index:8901;',
      '  box-shadow:0 8px 30px rgba(0,0,0,.26);display:none;flex-direction:column;overflow:hidden;font-size:13px;}',
      '.aiq-hop.mo{display:flex;}',
      '.aiq-dau{display:flex;align-items:center;gap:8px;padding:9px 11px;background:#6b3fa0;color:#fff;flex:0 0 auto;}',
      '.aiq-dau b{flex:1;font-size:13px;}',
      '.aiq-dau button{background:transparent;border:none;color:#fff;font-size:16px;cursor:pointer;padding:2px 5px;line-height:1;}',
      '.aiq-than{flex:1 1 auto;overflow-y:auto;padding:10px;background:#f6f7f9;}',
      '.aiq-soan{flex:0 0 auto;display:flex;gap:6px;padding:8px;border-top:1px solid #e3e5e8;background:#fff;}',
      '.aiq-soan textarea{flex:1;min-width:0;resize:none;height:38px;padding:8px;border:1px solid #cfd3d8;',
      '  border-radius:6px;font-size:13px;font-family:inherit;}',
      '.aiq-ky{flex:0 0 auto;display:flex;gap:6px;align-items:center;padding:6px 9px;background:#fff;',
      '  border-bottom:1px solid #eceef0;font-size:11.5px;color:#5f6368;flex-wrap:wrap;}',
      '.aiq-ky input[type=date]{font-size:11.5px;padding:2px 4px;border:1px solid #cfd3d8;border-radius:4px;}',
      '@media (max-width:700px){',
      '  .aiq-nut{right:76px;bottom:70px;width:48px;height:48px;font-size:21px;}',
      '  .aiq-hop{right:8px;left:8px;bottom:126px;width:auto;max-width:none;height:calc(100vh - 200px);}}',
      '@media print{.aiq-nut,.aiq-hop{display:none !important;}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function dungBong() {
    cssBong();
    const nut = document.createElement('button');
    nut.className = 'aiq-nut'; nut.id = 'aiqNut'; nut.type = 'button';
    nut.title = 'Trợ lý AI — hỏi về số liệu công ty';
    nut.textContent = '🤖';
    document.body.appendChild(nut);

    const hop = document.createElement('div');
    hop.className = 'aiq-hop'; hop.id = 'aiqHop';
    hop.innerHTML = '<div class="aiq-dau"><b>🤖 Trợ lý AI</b>'
      /* v10.65 (Nguyen: "ai có quyền chức năng nào thì rà soát và báo cáo trong quyền hạn của mình"):
         nút rà soát ngay trên bong bóng, không phải vào tab Báo cáo. */
      + '<button type="button" id="aiqRaSoat" title="Rà soát toàn bộ dữ liệu trong quyền của tôi">🚀</button>'
      + '<button type="button" id="aiqMoTab" title="Mở trang Rà soát AI đầy đủ">⤢</button>'
      + '<button type="button" id="aiqDong" title="Đóng">✕</button></div>'
      /* v10.63: BỎ ô kỳ — trợ lý đọc TOÀN THỜI GIAN (Nguyen: "bỏ kỳ đi để toàn thời gian").
         Dòng này nay chỉ ghi model đang dùng + phạm vi người này được hỏi. */
      + '<div class="aiq-ky"><span id="aiqPv"></span><span id="aiqNcc" style="margin-left:auto;"></span></div>'
      + '<div class="aiq-than ai-chat" id="aiqThan"></div>'
      + '<div class="aiq-soan"><textarea id="aiqO" placeholder="Hỏi về tồn kho, bán hàng, công nợ, sản xuất…  (Enter để gửi)"></textarea>'
      + '<button type="button" class="btn" id="aiqGui">Gửi</button></div>';
    document.body.appendChild(hop);

    nut.addEventListener('click', () => batTatBong(!bongMo));
    hop.querySelector('#aiqDong').addEventListener('click', () => batTatBong(false));
    hop.querySelector('#aiqMoTab').addEventListener('click', () => {
      batTatBong(false);
      location.hash = '#baocao';
      setTimeout(() => { try { toast('Vào Báo cáo › 🤖 Rà soát AI để chạy rà soát toàn diện.', 'info', 6000); } catch (e) {} }, 100);
    });
    hop.querySelector('#aiqRaSoat').addEventListener('click', raSoatBong);
    hop.querySelector('#aiqGui').addEventListener('click', hoiBong);
    hop.querySelector('#aiqO').addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); hoiBong(); }
    });
    bongDaGan = true;
  }

  function batTatBong(mo) {
    const hop = document.getElementById('aiqHop');
    if (!hop) return;
    bongMo = !!mo;
    hop.classList.toggle('mo', bongMo);
    if (!bongMo) { if (pollBong) { clearInterval(pollBong); pollBong = null; } return; }
    const than = document.getElementById('aiqThan');
    const duoc = (bongCauHinh && bongCauHinh.phamVi) || [];
    if (than && !than.innerHTML.trim()) {
      than.innerHTML = duoc.length
        ? ('<div class="empty-hint" style="text-align:left;">Hỏi thẳng về số liệu công ty — <b>toàn thời gian</b>, không phải chọn ngày. Ví dụ:<br>'
          + '· <i>Khách nào giảm mua mạnh nhất?</i><br>'
          + '· <i>Mã nào tồn lâu mà giá trị lớn?</i><br>'
          + '· <i>Lệnh nào quá hạn giao?</i><br><br>'
          + '<b>Lưu ý:</b> số liệu tổng hợp được gửi sang Google/OpenAI để phân tích (nhân viên chỉ còn mã, không có tên).</div>')
        : ('<div class="empty-hint" style="text-align:left;">Tài khoản của anh/chị chưa được xem phân hệ nào có số liệu để hỏi '
          + '(kho hàng, kho vải, công nợ, sản xuất, nhân sự).<br>Nhờ Admin cấp quyền <b>xem</b> phân hệ tương ứng.</div>');
    }
    const pv = document.getElementById('aiqPv');
    const goc = bongCauHinh && bongCauHinh.ngayGoc;
    if (pv) pv.innerHTML = duoc.length
      ? ('🗂️ ' + duoc.map(k => esc(NHAN_PV[k] || k)).join(', ') + ' · ' + (goc ? 'từ <b>' + esc(goc) + '</b>' : '<b>toàn thời gian</b>'))
      : '🚫 chưa có phạm vi nào';
    const n = document.getElementById('aiqNcc');
    if (n && bongCauHinh) {
      const ncc = bongCauHinh.nhaCungCap === 'cahai' ? 'Gemini + ChatGPT'
        : (bongCauHinh.nhaCungCap === 'openai' ? ('ChatGPT · ' + (bongCauHinh.openaiModel || '')) : ('Gemini · ' + (bongCauHinh.geminiModel || '')));
      n.textContent = ncc;
    }
    const o = document.getElementById('aiqO'); if (o) o.focus();
  }

  async function hoiBong() {
    const o = document.getElementById('aiqO');
    const than = document.getElementById('aiqThan');
    if (!o || !than) return;
    const cauHoi = String(o.value || '').trim();
    if (!cauHoi) { o.focus(); return; }
    if (than.querySelector('.empty-hint')) than.innerHTML = '';
    than.insertAdjacentHTML('beforeend', '<div class="ai-hoi">' + esc(cauHoi) + '</div>'
      + '<div class="ai-dap" data-cho="1">⏳ Đang gom số liệu và hỏi AI… (20–120 giây)</div>');
    than.scrollTop = than.scrollHeight;
    o.value = '';
    try {
      /* v10.63: KHÔNG gửi tuNgay/denNgay nữa — máy chủ mặc định TOÀN THỜI GIAN. */
      const kq = (await apiPost(API + '/ask', {
        cauHoi: cauHoi,
        nhaCungCap: (bongCauHinh && bongCauHinh.nhaCungCap) || 'gemini'
      })).data;
      theoDoiBong(kq.reportId);
    } catch (e) {
      const cho = than.querySelector('[data-cho]');
      if (cho) { cho.removeAttribute('data-cho'); cho.innerHTML = '<span style="color:#c0392b;">' + esc(e.message) + '</span>'; }
    }
  }

  /* 🚀 Rà soát toàn diện NGAY TRONG BONG BÓNG — phạm vi do máy chủ cắt theo quyền người bấm. */
  async function raSoatBong() {
    const than = document.getElementById('aiqThan');
    if (!than) return;
    const duoc = (bongCauHinh && bongCauHinh.phamVi) || [];
    if (!duoc.length) { toast('Tài khoản chưa có phân hệ nào để rà soát.', 'error', 7000); return; }
    const nhan = duoc.map(k => NHAN_PV[k] || k).join(', ');
    if (!confirm('Rà soát toàn bộ dữ liệu trong quyền của anh/chị (' + nhan + ')?\n\n'
      + 'Số liệu tổng hợp sẽ gửi sang AI. Mất 20–120 giây và tốn phí API.')) return;
    if (than.querySelector('.empty-hint')) than.innerHTML = '';
    than.insertAdjacentHTML('beforeend', '<div class="ai-hoi">🚀 Rà soát: ' + esc(nhan) + '</div>'
      + '<div class="ai-dap" data-cho="1">⏳ Đang gom số liệu và rà soát… (20–120 giây)</div>');
    than.scrollTop = than.scrollHeight;
    try {
      const kq = (await apiPost(API + '/full-scan', {
        nhaCungCap: (bongCauHinh && bongCauHinh.nhaCungCap) || 'gemini'
      })).data;
      theoDoiBong(kq.reportId);
    } catch (e) {
      const cho = than.querySelector('[data-cho]');
      if (cho) { cho.removeAttribute('data-cho'); cho.innerHTML = '<span style="color:#c0392b;">' + esc(e.message) + '</span>'; }
    }
  }

  /* Poll RIENG cua bong bong (tab co timer khac). Toi da 5 phut, dong bong bong la dung. */
  function theoDoiBong(id) {
    if (pollBong) { clearInterval(pollBong); pollBong = null; }
    let lan = 0;
    const mot = async () => {
      lan++;
      const than = document.getElementById('aiqThan');
      if (!than || lan > 100) { if (pollBong) { clearInterval(pollBong); pollBong = null; } return; }
      let r;
      try { r = (await apiGet(API + '/reports/' + id)).data; } catch (e) { return; }
      if (r.TrangThai === 'dang_chay') return;
      if (pollBong) { clearInterval(pollBong); pollBong = null; }
      const cho = than.querySelector('[data-cho]');
      if (cho) { cho.removeAttribute('data-cho'); cho.innerHTML = noiDungTraLoi(r, true); than.scrollTop = than.scrollHeight; }
    };
    pollBong = setInterval(mot, 3000);
    setTimeout(mot, 1500);
  }

  /* Khoi dong: chi gan bong bong khi NGUOI NAY CO QUYEN. `GET /cauhinh` da chan san bang
     BAOCAO view + ChucNang aiaudit ⇒ 403/404 la im lang bo qua, khong bao loi gi ra man hinh. */
  async function khoiDongBong() {
    if (bongDaGan) return;
    try { await apiGet('/api/auth/session'); } catch (e) { return; }   // chua dang nhap
    try { bongCauHinh = (await apiGet(API + '/cauhinh')).data; }
    catch (e) { return; }                                             // khong co quyen / chua co route
    if (!bongCauHinh) return;
    dungBong();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', khoiDongBong);
  else khoiDongBong();

  window.ModuleAIAudit = {
    render: render,
    mdSangHtml: mdSangHtml,
    moBong: () => batTatBong(true),           // de man khac goi: ModuleAIAudit.moBong()
    __trangThai: () => ({ daGan: bongDaGan, mo: bongMo, ncc: bongCauHinh && bongCauHinh.nhaCungCap })
  };
})();
