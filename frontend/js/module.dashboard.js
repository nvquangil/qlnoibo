/* ================================================================================================
   DASHBOARD KINH DOANH  (v6.70.1)
   Hiện NGAY khi đăng nhập cho ai được cấp quyền xem module DASHBOARD (app.js xếp phân hệ này lên
   đầu MODULES nên nó là phân hệ mặc định; ai không có quyền thì vào trang cũ như trước).

   Nội dung: doanh thu + tình hình công nợ của NHỮNG KHÁCH ĐƯỢC CHỌN theo dõi.

   DANH SÁCH KHÁCH THEO DÕI (v6.68) lưu theo TÀI KHOẢN ở máy chủ (bảng CauHinhNguoiDung) — chọn một
   lần là xong, đăng nhập ở máy nào cũng giữ nguyên. Chưa chọn ai = xem TẤT CẢ khách.

   ⚠️ Số "Còn nợ" ở đây PHẢI khớp màn "Công nợ khách hàng". Backend dùng đúng một công thức
   (routes/dashboard.js) — đừng tính lại ở client, hai bản tính rồi sẽ trôi khỏi nhau.
   ================================================================================================ */
(function () {
  const KHOA_LUU = 'dashboard_khach_theo_doi';
  let container = null, currentUser = null, dsKhachTatCa = [], soLieu = null;
  let soQuy = null;   // v7.78: số dư từng quỹ (null = chưa lấy được / không có quyền -> ẩn khối)
  let dsTheoDoi = [];   // nạp 1 lần khi mở màn, sau đó chỉ đổi khi người dùng bấm Áp dụng

  function getTabs() { return [{ key: 'kinhdoanh', label: 'Kinh doanh' }]; }

  function khachTheoDoi() { return dsTheoDoi; }

  /* v6.68: LƯU THEO TÀI KHOẢN (bảng CauHinhNguoiDung) — chọn 1 lần là xong, đăng nhập máy nào cũng
     thấy. localStorage chỉ còn là bản dự phòng cho trường hợp CHƯA chạy migration_v678, và cũng để
     lấy lại danh sách cũ mà người dùng đã chọn ở v6.67. */
  async function napKhachTheoDoi() {
    let tuMay = [];
    try { tuMay = locTrung(JSON.parse(localStorage.getItem(KHOA_LUU) || '[]')); } catch (e) { tuMay = []; }
    try {
      const kq = await apiGet('/api/dashboard/cauhinh/' + KHOA_LUU);
      if (kq.chuaCoBang) { dsTheoDoi = locTrung(tuMay); return; }
      if (Array.isArray(kq.data)) {
        /* Dọn dữ liệu đã bị nhân lên do lỗi v6.68 (tìm theo document trúng cả modal cũ còn trong DOM).
           Sạch xong thì GHI ĐÈ lại lên máy chủ luôn, để lần sau không phải dọn nữa. */
        const sach = locTrung(kq.data);
        dsTheoDoi = sach;
        if (sach.length !== kq.data.length) await luuKhachTheoDoi(sach);
        return;
      }
      /* Máy chủ chưa có gì mà máy này còn danh sách cũ (v6.67) -> ĐẨY LÊN luôn, để lần sau vào từ
         máy khác cũng thấy. Không làm bước này thì người dùng tưởng mất lựa chọn đã chọn hôm trước. */
      dsTheoDoi = tuMay;
      if (tuMay.length) await luuKhachTheoDoi(tuMay);
    } catch (e) { dsTheoDoi = tuMay; }
  }
  const locTrung = (ds) => [...new Set((Array.isArray(ds) ? ds : []).map(x => String(x || '').trim()).filter(Boolean))];
  async function luuKhachTheoDoi(ds) {
    dsTheoDoi = locTrung(ds);
    ds = dsTheoDoi;
    try { localStorage.setItem(KHOA_LUU, JSON.stringify(ds)); } catch (e) { /* chế độ riêng tư chặn */ }
    try { await apiPost('/api/dashboard/cauhinh/' + KHOA_LUU, { giaTri: ds }); }
    catch (e) { toast('Chưa lưu được lựa chọn lên máy chủ (' + e.message + ') — tạm nhớ trên máy này.', 'error'); }
  }

  // Mặc định: từ đầu tháng đến hôm nay
  /* v7.72 SỬA LỖI "tháng này lấy từ 31 tháng trước".
     Bản cũ dùng `d.toISOString()` — hàm đó đổi sang UTC, mà VN là UTC+7: ngày 1/9 lúc 00:00 giờ VN
     thành 2026-08-31T17:00Z ⇒ cắt ra "2026-08-31". Nên xem "tháng này" luôn kéo thêm ngày 31 của
     tháng trước. Nay dùng ngayISO() (lấy Y/M/D theo giờ máy — xem common.js). */
  function kyMacDinh() {
    const n = new Date();
    const dau = new Date(n.getFullYear(), n.getMonth(), 1);
    return { tu: ngayISO(dau), den: ngayISO(n) };
  }

  async function render(el, user) {
    container = el; currentUser = user;
    const k = kyMacDinh();
    container.innerHTML = `
      <div class="toolbar" style="gap:8px;flex-wrap:wrap;align-items:flex-end;">
        ${/* v7.76: quay lại `input type="date"` như MỌI màn hình khác — việc hiện dd/mm/yyyy do
             enhanceONgay() trong common.js tự lo cho toàn hệ thống. Một cơ chế duy nhất, khỏi có
             hai kiểu ô ngày song song. */''}
        <div><label>Từ ngày</label><input type="date" id="dbTu" value="${k.tu}"></div>
        <div><label>Đến ngày</label><input type="date" id="dbDen" value="${k.den}"></div>
        <button class="btn secondary" id="dbLoc">Xem</button>
        <button class="btn secondary" id="dbKy">Tháng này</button>
        <button class="btn secondary" id="dbKyThangTruoc">Tháng trước</button>
        <button class="btn secondary" id="dbKyNam">Năm nay</button>
        <button class="btn secondary" id="dbKyNamTruoc" title="01/01 → 31/12 năm trước">Năm trước</button>
        ${/* v9.77: lọc theo NHÓM khách hàng (Danh mục › Nhóm khách hàng). Danh sách nhóm nạp sau, ở napNhom(). */''}
        <div><label>Nhóm khách hàng</label><select id="dbNhom" style="min-width:170px;"><option value="">— Tất cả nhóm —</option></select></div>
        <div style="flex:1"></div>
        <button class="btn" id="dbChonKhach">👥 Chọn khách theo dõi</button>
      </div>
      <div id="dbBody"><div class="empty-hint">Đang tải...</div></div>`;
    enhanceONgay(container);   // v7.76: dashboard vẽ thẳng vào tab, gọi luôn cho chắc (gọi lại không bọc 2 lần)
    document.getElementById('dbLoc').onclick = taiSoLieu;
    document.getElementById('dbChonKhach').onclick = moChonKhach;
    document.getElementById('dbKy').onclick = () => { const x = kyMacDinh(); dat(x.tu, x.den); };
    document.getElementById('dbKyNam').onclick = () => {
      const n = new Date();
      dat(`${n.getFullYear()}-01-01`, ngayISO(n));   // v7.72: không qua UTC nữa
    };
    /* v9.65: Tháng trước / Năm trước (Nguyen 16/11). new Date(y, m-1, 1) tự lùi năm khi m = 0; ngày 0 tháng này = cuối tháng trước. */
    document.getElementById('dbKyThangTruoc').onclick = () => {
      const n = new Date();
      dat(ngayISO(new Date(n.getFullYear(), n.getMonth() - 1, 1)), ngayISO(new Date(n.getFullYear(), n.getMonth(), 0)));
    };
    document.getElementById('dbKyNamTruoc').onclick = () => {
      const y = new Date().getFullYear() - 1;
      dat(`${y}-01-01`, `${y}-12-31`);
    };
    function dat(tu, den) {
      document.getElementById('dbTu').value = tu;
      document.getElementById('dbDen').value = den;
      taiSoLieu();
    }
    document.getElementById('dbNhom').onchange = taiSoLieu;   // v9.77
    // Nạp danh sách khách theo dõi TRƯỚC khi gọi số liệu, không thì lần vẽ đầu ra "tất cả khách".
    await napKhachTheoDoi();
    const kqKhach = await apiGet('/api/dashboard/khach');
    dsKhachTatCa = kqKhach.data || [];
    /* v9.77: đổ danh sách nhóm vào ô lọc. Chưa chạy migration_v903 ⇒ `nhom` rỗng, chỉ còn "Chưa gán nhóm". */
    const selN = document.getElementById('dbNhom');
    selN.innerHTML = '<option value="">— Tất cả nhóm —</option>'
      + (kqKhach.nhom || []).map(n => `<option value="${n.id}">${escapeHtml(n.ten)}</option>`).join('')
      + '<option value="0">— Chưa gán nhóm —</option>';
    await taiSoLieu();
  }

  async function taiSoLieu() {
    const body = document.getElementById('dbBody');
    if (!body) return;
    body.innerHTML = '<div class="empty-hint">Đang tải...</div>';
    const p = new URLSearchParams();
    /* v7.75: gửi lên máy chủ vẫn là ISO 'yyyy-mm-dd' — chỉ phần NHÌN THẤY là dd/mm/yyyy. */
    p.set('tuNgay', document.getElementById('dbTu').value);
    p.set('denNgay', document.getElementById('dbDen').value);
    const ds = khachTheoDoi();
    if (ds.length) p.set('khach', ds.join('|'));
    const nhomChon = (document.getElementById('dbNhom') || {}).value || '';   // v9.77 ('' = tất cả, '0' = chưa gán)
    if (nhomChon !== '') p.set('nhom', nhomChon);
    /* ============================================================================================
       v7.78 — LẤY LUÔN SỔ QUỸ để xem cùng dashboard ("chỉ cần số tiền hiện tại").
       Gọi lại ĐÚNG route sẵn có `/api/congno/soquy` — KHÔNG viết lại phép tính số dư ở đây. Số dư
       quỹ = đầu kỳ + tổng thu − tổng chi, tính lại từ phiếu thu/chi (xem tinhSoQuy trong
       backend/routes/congno.js). Có hai bản tính rồi sẽ trôi khỏi nhau, và lúc đó không biết tin
       con số nào.
       ⚠️ Route đó đòi quyền phân hệ CÔNG NỢ + chức năng `soquy`. Ai không có quyền thì `catch` trả
       null và khối quỹ ĐƯỢC ẨN — tuyệt đối không mở đường xem tiền qua dashboard cho người chưa
       được cấp quyền, cũng không để lỗi 403 làm trắng cả trang.
       Gọi SONG SONG với số liệu kinh doanh cho khỏi cộng thêm thời gian chờ.
       ============================================================================================ */
    const [kq, kqQuy] = await Promise.all([
      apiGet('/api/dashboard/kinhdoanh?' + p.toString()),
      apiGet('/api/congno/soquy').catch(() => null)
    ]);
    if (!kq.success) { body.innerHTML = `<div class="empty-hint">Lỗi: ${escapeHtml(kq.message || '')}</div>`; return; }
    soLieu = kq.data;
    soQuy = (kqQuy && kqQuy.success && Array.isArray(kqQuy.data)) ? kqQuy.data : null;
    veBody();
  }

  /* Dải thẻ SỐ TIỀN ĐANG CÓ của từng quỹ. v7.78 Nguyen chốt "không cần chi tiết"; v11.38 (23/12) anh đổi ý:
     *"phần tiền các sổ quỹ click vào xem chi tiết"* ⇒ thẻ BẤM ĐƯỢC, mở ĐÚNG sổ quỹ của phân hệ Công nợ
     (ModuleCongNo.soChiTietQuy — có kỳ, in, Excel) đè lên dashboard — không vẽ sổ thứ hai (§0.2).
     Số dư quỹ là LŨY KẾ ĐẾN HIỆN TẠI, không theo kỳ lọc ở trên — phải ghi rõ kẻo hiểu là số của kỳ. */
  function daiSoQuy() {
    if (!soQuy || !soQuy.length) return '';
    /* 🔴 v10.13: route /api/congno/soquy nay tra them dong "Chuyển thẳng (không qua quỹ)" mang co
       `khongVaoTong` — tien khach tra THANG cho nha cung cap, chua bao gio vao ket hay tai khoan
       nao cua minh. Cong vao day la thoi phong "Tiền đang có" ngay tren trang chu.
       ⚠️ Bai hoc: them mot dong vao mot route dung chung thi phai ra SOAT MOI noi cong tong cua no —
       man So quy va dashboard la HAI cho cong, sua mot cho thi cho kia van sai. */
    const vaoTong = q => !q.khongVaoTong;
    const tongDu = soQuy.filter(vaoTong).reduce((s, q) => s + (Number(q.soDu) || 0), 0);
    const bieuTuong = q => q.loai === 'TienMat' ? '💵'
      : (q.loai === 'ChuaGan' ? '❓' : (q.loai === 'ChuyenThang' ? '↪️' : '🏦'));
    return `
      <div style="border:1px solid #cfd8dc;border-radius:6px;padding:10px 12px;background:#fff;margin-bottom:12px;">
        <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <b style="font-size:13px;">Tiền đang có (sổ quỹ)</b>
          <span style="font-size:18px;font-weight:700;color:#1a73e8;">${fmtTien(tongDu)} đ</span>
          <span style="font-size:12px;color:#78909c;">tính đến hiện tại, không theo kỳ đã chọn</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${soQuy.filter(vaoTong).map(q => `<div class="db-quy" data-loai="${escapeHtml(q.loai)}" data-id="${q.taiKhoanNHID || ''}" role="button" tabindex="0" title="Bấm để xem sổ quỹ: ${escapeHtml(q.ten)}" style="flex:1;min-width:150px;border:1px solid #e0e0e0;border-radius:6px;cursor:pointer;
              padding:6px 10px;background:${q.loai === 'TienMat' ? '#fff8e1' : (q.loai === 'ChuaGan' ? '#fdecea' : '#e8f0fe')};">
            <div style="font-size:12px;color:#5f6368;">${bieuTuong(q)} ${escapeHtml(q.ten)}</div>
            <div style="font-size:17px;font-weight:700;color:${Number(q.soDu) < 0 ? '#c0392b' : '#137333'};">${fmtTien(q.soDu)} đ</div>
          </div>`).join('')}
          ${/* Dong khong vao tong: hien RIENG, chu nho, de khong ai tuong day la tien cua cong ty —
               nhung van phai hien, giau di thi ke toan khong biet co khoan nay ma doi chieu. */''}
          ${soQuy.filter(q => q.khongVaoTong).map(q => `<div class="db-quy" data-loai="${escapeHtml(q.loai)}" data-id="" role="button" tabindex="0" style="flex:1;min-width:150px;border:1px dashed #cfd8dc;border-radius:6px;cursor:pointer;
              padding:6px 10px;background:#f1f3f4;" title="Khách trả thẳng cho nhà cung cấp — không vào két, không vào tài khoản, nên không cộng vào Tiền đang có. Bấm để xem danh sách.">
            <div style="font-size:12px;color:#5f6368;">${bieuTuong(q)} ${escapeHtml(q.ten)}</div>
            <div style="font-size:15px;font-weight:600;color:#5f6368;">${fmtTien(q.thu)} đ</div>
            <div style="font-size:11px;color:#78909c;">không cộng vào tiền đang có</div>
          </div>`).join('')}
        </div>
      </div>`;
  }

  /* v11.30 (Nguyen 23/12: "Dashboard kinh doanh các mục khi click vào ra chi tiết"): thẻ mang `khoa` thì
     bấm được — mở bảng CHI TIẾT THEO KHÁCH của đúng con số đó (moChiTietThe). Thẻ sổ quỹ (daiSoQuy)
     KHÔNG bấm — Nguyen đã chốt "không cần chi tiết" (v7.78), ai cần sổ thì vào Công nợ → Sổ quỹ. */
  function the(khoa, nhan, gt, mau, phu) {
    const bam = khoa ? ` class="db-the" data-the="${khoa}" role="button" tabindex="0" title="Bấm để xem chi tiết theo khách"` : '';
    return `<div${bam} style="flex:1;min-width:170px;border:1px solid #cfd8dc;border-radius:6px;padding:10px 12px;background:#fff;${khoa ? 'cursor:pointer;' : ''}">
      <div style="font-size:12px;color:#5f6368;">${nhan}</div>
      <div style="font-size:22px;font-weight:700;color:${mau};line-height:1.3;">${gt}</div>
      ${phu ? `<div style="font-size:12px;color:#78909c;">${phu}</div>` : ''}
      ${khoa ? '<div style="font-size:11px;color:#1a73e8;margin-top:2px;">▸ bấm xem chi tiết</div>' : ''}</div>`;
  }

  function veBody() {
    const t = soLieu.tong, rows = soLieu.rows || [];
    const body = document.getElementById('dbBody');
    /* 🔴 v9.87 (Nguyen 19–20/11): MỌI thẻ ở đây — kể cả "CÒN NỢ (lũy kế)" — đều CHỊU bộ lọc khách
       theo dõi / nhóm, nhưng trước nay màn hình KHÔNG nói ra. Hậu quả thật: đối chiếu với Báo cáo
       kinh doanh thấy lệch 416.320.577 đ, mất hai vòng truy nguyên mới ra là Dashboard đang xem
       142/174 khách. Nay đang lọc thì BÁO TO ngay đầu màn, kèm nút bỏ lọc. */
    const dangLoc = Number(t.dangLocKhach) > 0 || t.dangLocNhom;
    const bangLoc = !dangLoc ? '' : `
      <div class="empty-hint" style="color:#e65100;background:#fff8e1;border:1px solid #ffe0b2;border-radius:8px;padding:8px 10px;margin-bottom:10px;text-align:left;">
        ⚠️ <b>Đang LỌC — mọi số dưới đây chỉ của phần đang xem, không phải toàn bộ.</b>
        ${Number(t.dangLocKhach) > 0 ? `Đang theo dõi <b>${fmtNumber(t.soKhach)}</b>/<b>${fmtNumber(t.soKhachTatCa)}</b> khách. ` : ''}
        ${t.dangLocNhom ? 'Đang lọc theo nhóm khách. ' : ''}
        Muốn so với <b>Báo cáo kinh doanh</b> thì bỏ lọc trước.
        <button type="button" class="btn small secondary" id="dbBoLoc" style="margin-left:6px;">Bỏ lọc, xem tất cả</button>
      </div>`;
    body.innerHTML = `
      ${bangLoc}
      ${soLieu.canhBao ? `<div class="empty-hint" style="color:#e65100;">${escapeHtml(soLieu.canhBao)}</div>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
        ${/* v9.63: ba thẻ này CHƯA gồm VAT — cùng định nghĩa với Báo cáo kinh doanh; số gồm VAT (= số vào công nợ) ghi ở dòng phụ. */''}
        ${the('doanhThu', 'Doanh thu trong kỳ <span style="font-weight:normal;">(chưa VAT)</span>', fmtTien(t.doanhThu) + ' đ', '#1565c0', `${rows.reduce((s, r) => s + r.SoPhieu, 0)} phiếu bán · gồm VAT ${fmtTien(t.doanhThuGomVAT == null ? t.doanhThu : t.doanhThuGomVAT)} đ`)}
        ${the('traLai', 'Hàng khách trả <span style="font-weight:normal;">(chưa VAT)</span>', fmtTien(t.traLai) + ' đ', '#e65100', `trừ vào doanh thu${t.traLaiGomVAT ? ' · gồm VAT ' + fmtTien(t.traLaiGomVAT) + ' đ' : ''}`)}
        ${the('doanhThuThuan', 'Doanh thu thuần', fmtTien(t.doanhThuThuan) + ' đ', '#2e7d32', 'bán − trả lại, chưa VAT — khớp Báo cáo kinh doanh')}
        ${the('daThuKy', 'Đã thu trong kỳ', fmtTien(t.daThuKy) + ' đ', '#00838f', '')}
        ${/* v9.87: phụ đề phải nói rõ đây là số của phần ĐANG XEM, nếu không người đọc tưởng là tổng. */''}
        ${the('conNo', 'CÒN NỢ (lũy kế)', fmtTien(t.conNo) + ' đ', '#c62828',
          dangLoc ? '⚠️ CHỈ của phần đang lọc — không phải toàn bộ' : 'tính đến hiện tại, không theo kỳ — khớp Báo cáo kinh doanh')}
        ${the('soKhach', 'Số khách', dangLoc ? `${fmtNumber(t.soKhach)} / ${fmtNumber(t.soKhachTatCa)}` : fmtNumber(t.soKhach),
          '#455a64', dangLoc ? 'đang xem / tổng có phát sinh' : '')}
      </div>
      ${daiSoQuy()}
      ${/* v9.78: hai vòng theo NHÓM hiện LUÔN cạnh hai vòng theo khách — không phải chọn nhóm mới thấy. */''}
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        ${bieuDoTron(soLieu.theoNhom || [], 'DoanhThuThuan', 'Tỷ lệ doanh thu thuần theo NHÓM khách', 'nhóm')}
        ${bieuDoTron(soLieu.theoNhom || [], 'ConNo', 'Tỷ lệ công nợ theo NHÓM khách', 'nhóm')}
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        ${bieuDoTron(rows, 'DoanhThuThuan', 'Tỷ lệ doanh thu thuần theo khách')}
        ${bieuDoTron(rows, 'ConNo', 'Tỷ lệ công nợ theo khách')}
      </div>
      ${bieuDoThang()}
      ${bangNhom()}
      ${bangKhach(rows)}`;
    /* ============================================================================================
       v7.44: BẤM TÊN KHÁCH -> MỞ SỔ CHI TIẾT CÔNG NỢ CỦA CHÍNH KHÁCH ĐÓ.
       Trước đây chỉ đặt `location.hash = '#CONGNO/congnokh'` rồi reload, tức bấm khách NÀO cũng ra
       DANH SÁCH công nợ tất cả khách — mất luôn cái tên vừa bấm, người dùng phải tự tìm lại trong
       bảng. Nay gọi lại ĐÚNG popup sổ chi tiết của phân hệ Công nợ (ModuleCongNo.soChiTietKH), mở
       ĐÈ LÊN dashboard: không reload, không rời màn, đóng popup là về đúng chỗ đang xem.
       Tên khách khớp được vì CẢ HAI backend đều nhóm theo LTRIM(RTRIM(TenKhach)).
       ============================================================================================ */
    themOTimTuDong(body);   // v9.05: ô tìm Khách hàng trên bảng phát sinh của Dashboard
    /* v9.87: nút ở băng cảnh báo — xoá cả hai bộ lọc rồi nạp lại, để đối chiếu với Báo cáo KD ngay.
       Xoá danh sách theo dõi bằng luuKhachTheoDoi([]) (ghi cả máy chủ lẫn localStorage) chứ không
       chỉ gán biến, nếu không mở lại màn là bộ lọc cũ quay về. */
    const nutBoLoc = body.querySelector('#dbBoLoc');
    if (nutBoLoc) nutBoLoc.onclick = async () => {
      nutBoLoc.disabled = true;
      const oNhom = document.getElementById('dbNhom');
      if (oNhom) oNhom.value = '';
      await luuKhachTheoDoi([]);
      taiSoLieu();
    };
    ganMoSoCongNo(body);
    ganMoSoQuy(body);   // v11.38: thẻ quỹ ⇒ sổ quỹ chi tiết
    /* v11.30: thẻ số → bảng chi tiết theo khách (Enter / Space trên bàn phím cũng mở). */
    body.querySelectorAll('.db-the').forEach(el => {
      el.onclick = () => moChiTietThe(el.dataset.the);
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); moChiTietThe(el.dataset.the); } };
    });
  }

  /* v11.38: thẻ quỹ ⇒ sổ quỹ chi tiết — CÙNG hàm với tab Sổ quỹ của Công nợ (soChiTietQuy: có kỳ, in, Excel). Thẻ chỉ
     hiện khi /api/congno/soquy trả được (đã có quyền CONGNO/soquy) nên không kiểm quyền lại; module.congno.js còn cache
     cũ (chưa Ctrl+F5) thì lùi về mở tab Sổ quỹ. Enter / Space cũng mở. */
  function ganMoSoQuy(goc) {
    goc.querySelectorAll('.db-quy').forEach(el => {
      const mo = () => {
        if (!window.ModuleCongNo || typeof window.ModuleCongNo.soChiTietQuy !== 'function') {
          toast('Đang mở Sổ quỹ (bấm Ctrl+F5 một lần để mở thẳng sổ từng quỹ).', 'info');
          location.hash = '#SOQUY/soquy'; location.reload(); return;   // v11.58: sổ quỹ thuộc phân hệ Sổ quỹ
        }
        window.ModuleCongNo.soChiTietQuy(el.dataset.loai, el.dataset.id || null).catch(e => toast(e.message, 'error'));
      };
      el.onclick = mo;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mo(); } };
    });
  }

  /* v11.30: tách ra để DÙNG CHUNG cho bảng phát sinh lẫn bảng chi tiết trong modal (§0.2 — một đường). */
  function ganMoSoCongNo(goc) {
    goc.querySelectorAll('.db-congno').forEach(a => a.onclick = (e) => {
      e.preventDefault();
      const khach = a.dataset.khach || '';
      /* Chỉ mở khi người dùng CÓ quyền vào phân hệ Công nợ, không thì báo rõ thay vì màn trắng. */
      const coQuyen = currentUser.isAdmin || (currentUser.permissions.CONGNO && currentUser.permissions.CONGNO.canView);
      if (!coQuyen) return toast('Tài khoản của bạn chưa được cấp quyền xem phân hệ Công nợ.', 'error');
      if (!khach) return toast('Dòng này không có tên khách để mở sổ.', 'error');
      /* Trình duyệt còn giữ module.congno.js CŨ trong cache (chưa Ctrl+F5) thì chưa có hàm này —
         lùi về cách cũ thay vì im lặng không phản ứng. */
      if (!window.ModuleCongNo || typeof window.ModuleCongNo.soChiTietKH !== 'function') {
        toast('Đang mở danh sách công nợ (bấm Ctrl+F5 một lần để mở trực tiếp sổ từng khách).', 'info');
        location.hash = '#CONGNO/congnokh';
        location.reload();
        return;
      }
      window.ModuleCongNo.soChiTietKH(khach);
    });
  }

  /* ================================================================================================
     v11.30 — BẤM THẺ SỐ ⇒ CHI TIẾT THEO KHÁCH (Nguyen 23/12/2026: "Dashboard kinh doanh các mục khi
     click vào ra chi tiết").
     KHÔNG gọi thêm API, KHÔNG viết SQL mới: `soLieu.rows` đã là bảng theo khách của ĐÚNG kỳ + bộ lọc
     đang xem, và mọi con số trên thẻ đều là tổng của chính các dòng đó (route /kinhdoanh cộng `tong`
     từ `rows`). Bảng chi tiết vì thế KHỚP THẺ TỪNG ĐỒNG — hai phép tính là hai số lệch nhau (§0.2).
     Mức sâu hơn (từng phiếu của một khách) đã có sẵn: bấm tên khách ⇒ sổ chi tiết công nợ (v7.44).
     `dongChiTiet` là hàm THUẦN để bộ kiểm kiem_dashboard_the_chi_tiet.js chạy thật.
     ================================================================================================ */
  const CHI_TIET_THE = {
    doanhThu:      { tieuDe: 'Doanh thu trong kỳ theo khách', cotNhan: 'Doanh thu (chưa VAT)', cot: 'DoanhThu',      mau: '#1565c0' },
    traLai:        { tieuDe: 'Hàng khách trả theo khách',     cotNhan: 'Hàng trả (chưa VAT)',  cot: 'TraLai',        mau: '#e65100' },
    doanhThuThuan: { tieuDe: 'Doanh thu thuần theo khách',    cotNhan: 'Doanh thu thuần',      cot: 'DoanhThuThuan', mau: '#2e7d32' },
    daThuKy:       { tieuDe: 'Đã thu trong kỳ theo khách',    cotNhan: 'Đã thu trong kỳ',      cot: 'DaThuKy',       mau: '#00838f' },
    conNo:         { tieuDe: 'CÒN NỢ (lũy kế) theo khách',    cotNhan: 'CÒN NỢ',               cot: 'ConNo',         mau: '#c62828' },
    soKhach:       { tieuDe: 'Khách có phát sinh',            cotNhan: '',                     cot: '',              mau: '#455a64' }
  };
  function dongChiTiet(khoa, rows) {
    const cfg = CHI_TIET_THE[khoa];
    if (!cfg) return null;
    const ds = (rows || []).slice();
    if (!cfg.cot) {   // Số khách: liệt kê hết, xếp theo doanh thu thuần như bảng phát sinh
      ds.sort((a, b) => Number(b.DoanhThuThuan) - Number(a.DoanhThuThuan));
      return { cfg, dong: ds.map(r => ({ r, gt: null, tyLe: null })), tong: ds.length };
    }
    const co = ds.filter(r => Number(r[cfg.cot]) !== 0).sort((a, b) => Number(b[cfg.cot]) - Number(a[cfg.cot]));
    const tong = co.reduce((s, r) => s + Number(r[cfg.cot]), 0);
    /* Tỷ lệ chỉ trên phần DƯƠNG (cùng luật bieuDoTron): số âm (trả thừa, trả lại nhiều hơn mua) không có
       "phần trăm của miếng bánh". */
    const tongDuong = co.reduce((s, r) => s + Math.max(0, Number(r[cfg.cot])), 0);
    return { cfg, tong, dong: co.map(r => ({ r, gt: Number(r[cfg.cot]), tyLe: (Number(r[cfg.cot]) > 0 && tongDuong > 0) ? Number(r[cfg.cot]) / tongDuong * 100 : null })) };
  }
  function moChiTietThe(khoa) {
    if (!soLieu) return;
    const kq = dongChiTiet(khoa, soLieu.rows || []);
    if (!kq) return;
    const t = soLieu.tong || {};
    const dangLoc = Number(t.dangLocKhach) > 0 || t.dangLocNhom;
    const tu = (document.getElementById('dbTu') || {}).value, den = (document.getElementById('dbDen') || {}).value;
    const theoKy = khoa !== 'conNo';   // CÒN NỢ là lũy kế đến hiện tại, không theo kỳ (giống phụ đề trên thẻ)
    const coCot = !!kq.cfg.cot;
    const modal = openModal(`
      <div class="modal-head"><h3 style="color:${kq.cfg.mau};">${escapeHtml(kq.cfg.tieuDe)}</h3></div>
      <div class="modal-body">
        <div class="empty-hint" style="text-align:left;">
          ${theoKy ? `Kỳ <b>${escapeHtml(fmtDate(tu))}</b> → <b>${escapeHtml(fmtDate(den))}</b>. ` : 'Lũy kế đến hiện tại, không theo kỳ đã chọn. '}
          ${dangLoc ? '<span style="color:#e65100;">⚠️ Đang LỌC khách theo dõi / nhóm — chỉ phần đang xem.</span> ' : ''}
          Bấm tên khách để mở sổ chi tiết công nợ (từng phiếu).
        </div>
        ${kq.dong.length ? `
        <div class="table-wrap" style="max-height:60vh;overflow:auto;">
        <table class="data-table phieu-ke"><thead><tr>
          <th style="width:50px;">STT</th><th>Khách hàng</th><th style="width:150px;">Nhóm</th><th class="num">Số phiếu</th>
          ${coCot ? `<th class="num">${escapeHtml(kq.cfg.cotNhan)}</th><th class="num" style="width:70px;">Tỷ lệ</th>`
                  : '<th class="num">Doanh thu thuần</th><th class="num">CÒN NỢ</th>'}
        </tr></thead><tbody>
          ${kq.dong.map((d, i) => `<tr>
            <td>${i + 1}</td>
            <td><a href="#" class="db-congno" data-khach="${escapeHtml(d.r.TenKhach)}" title="Xem sổ chi tiết công nợ của ${escapeHtml(d.r.TenKhach)}"><b>${escapeHtml(d.r.TenKhach)}</b></a></td>
            <td${d.r.NhomID ? '' : ' style="color:#9e9e9e;"'}>${escapeHtml(d.r.TenNhom || 'Chưa gán nhóm')}</td>
            <td class="num">${fmtNumber(d.r.SoPhieu)}</td>
            ${coCot ? `<td class="num" style="font-weight:700;color:${d.gt < 0 ? '#2e7d32' : kq.cfg.mau};">${fmtTien(d.gt)}</td>
                       <td class="num">${d.tyLe == null ? '' : d.tyLe.toFixed(1) + '%'}</td>`
                    : `<td class="num">${fmtTien(d.r.DoanhThuThuan)}</td>
                       <td class="num" style="color:${d.r.ConNo > 0 ? '#c62828' : '#2e7d32'};font-weight:700;">${fmtTien(d.r.ConNo)}</td>`}
          </tr>`).join('')}
        </tbody>
        <tfoot><tr data-tong style="font-weight:700;background:#f4f6f8;">
          <td colspan="3">TỔNG CỘNG (${fmtNumber(kq.dong.length)} khách)</td>
          <td class="num">${fmtNumber(kq.dong.reduce((s, d) => s + Number(d.r.SoPhieu || 0), 0))}</td>
          ${coCot ? `<td class="num">${fmtTien(kq.tong)}</td><td></td>`
                  : `<td class="num">${fmtTien(kq.dong.reduce((s, d) => s + Number(d.r.DoanhThuThuan || 0), 0))}</td>
                     <td class="num">${fmtTien(kq.dong.reduce((s, d) => s + Number(d.r.ConNo || 0), 0))}</td>`}
        </tr></tfoot></table></div>` : '<div class="empty-hint">Không có khách nào có số ở mục này trong phần đang xem.</div>'}
      </div>
      <div class="modal-actions"><button type="button" class="btn secondary" onclick="closeModal()">Đóng</button></div>`);
    /* Tìm TRONG modal vừa mở (bài học v6.69.1), và gắn mở sổ công nợ bằng ĐÚNG hàm của bảng phát sinh. */
    themOTimTuDong(modal);
    ganMoSoCongNo(modal);
  }

  /* ================================================================================================
     v6.68: BIỂU ĐỒ TRÒN (donut) TỶ LỆ % THEO KHÁCH.
     Đây cũng là chỗ THAY dòng chữ "đang theo dõi N khách" — nhìn vòng tròn là biết đang theo dõi ai
     và mỗi người chiếm bao nhiêu, không cần đọc danh sách tên.

     Vẽ bằng SVG thuần (stroke-dasharray trên đường tròn), KHÔNG kéo thư viện từ CDN — máy trong
     xưởng nhiều khi không ra được internet, kéo CDN là dashboard trắng bảng.
     Chỉ tính phần DƯƠNG: khách trả lại nhiều hơn mua (doanh thu âm) hay đã trả thừa (nợ âm) thì
     không có "phần trăm của miếng bánh" nào cả — cộng số âm vào tổng sẽ ra tỷ lệ vô nghĩa (>100%).
     ================================================================================================ */
  const MAU_TRON = ['#1565c0', '#2e7d32', '#e65100', '#6a1b9a', '#00838f', '#c62828',
                    '#f9a825', '#4527a0', '#00695c', '#ad1457', '#37474f', '#558b2f'];
  /* v6.70: hết 12 màu khai sẵn thì SINH THÊM theo vòng màu, để chọn bao nhiêu khách cũng đủ màu.
     Bước 137° (gần góc vàng) nên hai màu cạnh nhau luôn khác hẳn, không ra một dải xanh na ná. */
  function mauThu(i) {
    if (i < MAU_TRON.length) return MAU_TRON[i];
    const k = i - MAU_TRON.length;
    return `hsl(${(k * 137) % 360}, 62%, ${k % 2 ? 38 : 52}%)`;
  }
  /* v9.78 (Nguyen 19/11: "làm thêm theo nhóm khách ở đây luôn, không phải chọn"): dùng chung cho cả vòng
     theo KHÁCH lẫn vòng theo NHÓM — `dv` là đơn vị đếm ở giữa vòng ('khách' / 'nhóm'), tên dòng lấy
     TenKhach hoặc TenNhom. Nhóm thì KHÔNG gộp đuôi (vài nhóm, gộp là mất ý nghĩa). */
  function bieuDoTron(rows, cot, tieuDe, dv) {
    const donVi = dv || 'khách';
    const laNhom = donVi === 'nhóm';
    const duong = rows.filter(r => Number(r[cot]) > 0)
      .map(r => ({ ten: laNhom ? r.TenNhom : r.TenKhach, gt: Number(r[cot]) }))
      .sort((a, b) => b.gt - a.gt);
    const tong = duong.reduce((s, x) => s + x.gt, 0);
    if (!tong) {
      return `<div style="flex:1;min-width:300px;border:1px solid #cfd8dc;border-radius:6px;padding:12px;background:#fff;">
        <b>${tieuDe}</b><div class="empty-hint">Chưa có số liệu để chia tỷ lệ.</div></div>`;
    }
    /* v6.70: ĐANG CHỌN KHÁCH THEO DÕI thì hiện ĐỦ, không gộp đuôi — biểu đồ chính là chỗ thể hiện
       "đang theo dõi những ai", gộp bớt đi là mất đúng thứ người dùng muốn nhìn.
       Chỉ khi xem TẤT CẢ khách (chưa chọn ai) mới gộp đuôi, vì lúc đó có thể hàng trăm khách và
       vòng tròn sẽ thành vụn màu vô nghĩa. */
    const dangChonKhach = khachTheoDoi().length > 0;
    const TOI_DA = 12;
    let mieng = duong;
    if (!laNhom && !dangChonKhach && duong.length > TOI_DA) {
      mieng = duong.slice(0, TOI_DA);
      const con = duong.slice(TOI_DA);
      mieng = mieng.concat([{ ten: `${con.length} khách khác`, gt: con.reduce((s, x) => s + x.gt, 0) }]);
    }

    const R = 60, C = 2 * Math.PI * R;   // bán kính & chu vi đường tròn
    let moc = 0;
    const vong = mieng.map((m, i) => {
      const dai = m.gt / tong * C;
      const el = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${mauThu(i)}"
        stroke-width="30" stroke-dasharray="${dai.toFixed(2)} ${(C - dai).toFixed(2)}"
        stroke-dashoffset="${(-moc).toFixed(2)}" transform="rotate(-90 80 80)"><title>${escapeHtml(m.ten)}: ${fmtTien(m.gt)} đ (${(m.gt / tong * 100).toFixed(1)}%)</title></circle>`;
      moc += dai;
      return el;
    }).join('');

    return `<div style="flex:1;min-width:300px;border:1px solid #cfd8dc;border-radius:6px;padding:12px;background:#fff;">
      <b>${tieuDe}</b>
      <div style="display:flex;gap:14px;align-items:center;margin-top:8px;flex-wrap:wrap;">
        <svg width="160" height="160" viewBox="0 0 160 160" style="flex:0 0 auto;">
          ${vong}
          <text x="80" y="76" text-anchor="middle" style="font-size:11px;fill:#5f6368;">${mieng.length} ${donVi}</text>
          <text x="80" y="92" text-anchor="middle" style="font-size:12px;font-weight:700;fill:#263238;">${fmtNumber(Math.round(tong / 1000000))} tr</text>
        </svg>
        <div style="flex:1;min-width:170px;font-size:12.5px;max-height:200px;overflow:auto;">
          ${mieng.map((m, i) => `<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
            <span style="width:11px;height:11px;border-radius:2px;background:${mauThu(i)};flex:0 0 auto;"></span>
            <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(m.ten)}">${escapeHtml(m.ten)}</span>
            <b>${(m.gt / tong * 100).toFixed(1)}%</b>
          </div>`).join('')}
        </div>
      </div>
    </div>`;
  }

  /* Biểu đồ cột doanh thu thuần 12 tháng — vẽ bằng div, KHÔNG kéo thư viện ngoài:
     máy trong xưởng nhiều khi không ra được internet, kéo CDN là dashboard trắng bảng. */
  function bieuDoThang() {
    const ds = (soLieu.theoThang || []).slice(-12);
    if (!ds.length) return '';
    const max = Math.max(...ds.map(x => Math.abs(x.DoanhThuThuan)), 1);
    return `
      <div style="border:1px solid #cfd8dc;border-radius:6px;padding:12px;background:#fff;margin-bottom:12px;">
        <b>Doanh thu thuần 12 tháng gần nhất</b>
        <div style="display:flex;align-items:flex-end;gap:6px;height:170px;margin-top:12px;">
          ${ds.map(x => {
            const cao = Math.round(Math.abs(x.DoanhThuThuan) / max * 130);
            const am = x.DoanhThuThuan < 0;
            return `<div style="flex:1;text-align:center;" title="${fmtTien(x.DoanhThuThuan)} đ">
              <div style="font-size:10px;color:#5f6368;">${fmtNumber(Math.round(x.DoanhThuThuan / 1000000))}tr</div>
              <div style="height:${cao}px;background:${am ? '#ef9a9a' : '#64b5f6'};border-radius:3px 3px 0 0;"></div>
              <div style="font-size:11px;color:#5f6368;">T${x.Thang}</div>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  /* ================================================================================================
     v9.77 — TỔNG HỢP THEO NHÓM KHÁCH HÀNG (Nguyen 19/11). Số cộng từ CHÍNH các dòng khách bên dưới
     (máy chủ gom từ `rows`), nên tổng nhóm luôn khớp tổng bảng — không có phép tính thứ hai để lệch.
     Nhóm gán ở Danh mục › Nhóm khách hàng (hoặc ô "Nhóm khách hàng" trên từng khách). Khách chưa gán
     nhóm, hoặc tên trên phiếu không có trong danh mục khách, rơi vào dòng "Chưa gán nhóm".
     ================================================================================================ */
  function bangNhom() {
    const ds = soLieu.theoNhom || [];
    if (!ds.length) return '';
    const t = soLieu.tong;
    const pct = (v) => (t.doanhThuThuan ? Math.round(v / t.doanhThuThuan * 100) : 0);
    return `
      <div class="table-wrap" style="margin-bottom:12px;">
      <table class="data-table phieu-ke"><thead><tr>
        <th>Nhóm khách hàng</th><th class="num" style="width:90px;">Số khách</th><th class="num" style="width:90px;">Số phiếu</th>
        <th class="num">Doanh thu <span style="font-weight:normal;font-size:11px;">(chưa VAT)</span></th><th class="num">Hàng trả</th>
        <th class="num">Doanh thu thuần</th><th class="num" style="width:70px;">Tỷ lệ</th><th class="num">Đã thu trong kỳ</th><th class="num">CÒN NỢ</th>
      </tr></thead><tbody>
        ${ds.map(n => `<tr>
          <td><b>${escapeHtml(n.TenNhom)}</b>${n.NhomID === 0 ? ' <span style="font-size:11px;color:#b06000;">(gán nhóm ở Danh mục › Khách hàng)</span>' : ''}</td>
          <td class="num">${fmtNumber(n.SoKhach)}</td><td class="num">${fmtNumber(n.SoPhieu)}</td>
          <td class="num" title="Gồm VAT: ${fmtTien(n.DoanhThuGomVAT)} đ">${fmtTien(n.DoanhThu)}</td>
          <td class="num">${n.TraLai ? fmtTien(n.TraLai) : ''}</td>
          <td class="num"><b>${fmtTien(n.DoanhThuThuan)}</b></td>
          <td class="num">${pct(n.DoanhThuThuan)}%</td>
          <td class="num">${fmtTien(n.DaThuKy)}</td>
          <td class="num" style="color:${n.ConNo > 0 ? '#c62828' : '#2e7d32'};font-weight:700;">${fmtTien(n.ConNo)}</td>
        </tr>`).join('')}
      </tbody>
      <tfoot><tr data-tong style="font-weight:700;background:#f4f6f8;">
        <td>TỔNG ${ds.length} nhóm</td><td class="num">${fmtNumber(t.soKhach)}</td>
        <td class="num">${fmtNumber(ds.reduce((s, n) => s + n.SoPhieu, 0))}</td>
        <td class="num">${fmtTien(t.doanhThu)}</td><td class="num">${fmtTien(t.traLai)}</td>
        <td class="num">${fmtTien(t.doanhThuThuan)}</td><td class="num">100%</td>
        <td class="num">${fmtTien(t.daThuKy)}</td><td class="num">${fmtTien(t.conNo)}</td>
      </tr></tfoot></table></div>`;
  }

  function bangKhach(rows) {
    if (!rows.length) return '<div class="empty-hint">Chưa có phát sinh nào trong kỳ đã chọn.</div>';
    return `
      <div class="table-wrap">
      <table class="data-table phieu-ke"><thead><tr>
        <th style="width:50px;">STT</th><th>Khách hàng</th><th style="width:150px;">Nhóm</th>
        <th class="num">Số phiếu</th><th class="num" title="Chưa gồm thuế GTGT (v9.63) — số gồm VAT xem tooltip từng ô">Doanh thu <span style="font-weight:normal;font-size:11px;">(chưa VAT)</span></th><th class="num">Hàng trả <span style="font-weight:normal;font-size:11px;">(chưa VAT)</span></th>
        <th class="num">Doanh thu thuần</th><th class="num">Đã thu trong kỳ</th><th class="num">CÒN NỢ</th>
      </tr></thead><tbody>
        ${rows.map((r, i) => `<tr>
          <td>${i + 1}</td>
          ${/* v7.44: data-khach để handler biết bấm vào KHÁCH NÀO (trước đây không mang tên đi nên
                bấm ai cũng ra danh sách chung). */''}
          <td><a href="#" class="db-congno" data-khach="${escapeHtml(r.TenKhach)}" title="Xem sổ chi tiết công nợ của ${escapeHtml(r.TenKhach)}"><b>${escapeHtml(r.TenKhach)}</b></a></td>
          ${/* v9.77: nhóm của khách (Danh mục › Nhóm khách hàng) — chưa gán thì nhạt đi để dễ thấy mà gán nốt. */''}
          <td${r.NhomID ? '' : ' style="color:#9e9e9e;"'}>${escapeHtml(r.TenNhom || 'Chưa gán nhóm')}</td>
          <td class="num">${fmtNumber(r.SoPhieu)}</td>
          <td class="num" title="Gồm VAT: ${fmtTien(r.DoanhThuGomVAT == null ? r.DoanhThu : r.DoanhThuGomVAT)} đ">${fmtTien(r.DoanhThu)}</td>
          <td class="num" title="${r.TraLaiGomVAT ? 'Gồm VAT: ' + fmtTien(r.TraLaiGomVAT) + ' đ' : ''}">${r.TraLai ? fmtTien(r.TraLai) : ''}</td>
          <td class="num">${fmtTien(r.DoanhThuThuan)}</td>
          <td class="num">${fmtTien(r.DaThuKy)}</td>
          <td class="num" style="color:${r.ConNo > 0 ? '#c62828' : '#2e7d32'};font-weight:700;">${fmtTien(r.ConNo)}</td>
        </tr>`).join('')}
      </tbody>
      <tfoot><tr data-tong style="font-weight:700;background:#f4f6f8;">
        ${/* v9.77: + cột Nhóm ⇒ colspan 3 → 4 (STT + Khách + Nhóm + Số phiếu). */''}
        <td colspan="4">TỔNG CỘNG</td>
        <td class="num">${fmtTien(soLieu.tong.doanhThu)}</td>
        <td class="num">${fmtTien(soLieu.tong.traLai)}</td>
        <td class="num">${fmtTien(soLieu.tong.doanhThuThuan)}</td>
        <td class="num">${fmtTien(soLieu.tong.daThuKy)}</td>
        <td class="num">${fmtTien(soLieu.tong.conNo)}</td>
      </tr></tfoot></table></div>`;
  }

  function moChonKhach() {
    const dangChon = new Set(khachTheoDoi());
    /* ⚠️ v6.69.1 — PHẢI hứng phần tử modal do openModal() trả về và TÌM TRONG NÓ, tuyệt đối không
       dùng document.querySelectorAll. Từ v5.97 modal có NGĂN XẾP: mở cái mới KHÔNG gỡ cái cũ khỏi
       DOM. Tìm theo `document` sẽ quét trúng cả những lần mở trước còn nằm lại -> mở n lần thì mỗi
       khách bị đếm n lần, danh sách nhân lên 2-3 lần đúng như lỗi đã gặp. */
    const modal = openModal(`
      <div class="modal-head"><h3>Chọn khách hàng hiển thị trên dashboard</h3></div>
      <div class="modal-body">
        <input type="text" id="dbTim" placeholder="Gõ để tìm khách..." style="width:100%;margin-bottom:8px;">
        <div class="empty-hint">Không tích khách nào = xem tất cả. Nút <b>Chọn hết / Bỏ chọn hết</b> chỉ tác động lên các dòng đang hiện sau khi gõ tìm. Lựa chọn lưu theo <b>tài khoản của anh/chị</b> — chọn một lần, đăng nhập ở máy nào cũng giữ nguyên.</div>
        <div class="table-wrap" style="max-height:400px;overflow:auto;">
        <table class="data-table phieu-ke"><thead><tr>
          <th style="width:40px;"></th><th>Khách hàng</th><th class="num">Số phiếu</th>
          <th class="num">Tổng đã mua</th><th>Mua lần cuối</th>
        </tr></thead><tbody>
          ${dsKhachTatCa.map(k => `<tr data-tim="${escapeHtml(String(k.TenKhach).toLowerCase())}">
            <td><input type="checkbox" class="db-tick" value="${escapeHtml(k.TenKhach)}" ${dangChon.has(k.TenKhach) ? 'checked' : ''}></td>
            <td>${escapeHtml(k.TenKhach)}</td>
            <td class="num">${fmtNumber(k.SoPhieu)}</td>
            <td class="num">${fmtTien(k.TongMua)}</td>
            <td>${fmtDate(k.LanCuoi)}</td>
          </tr>`).join('')}
        </tbody></table></div>
      </div>
      <div class="modal-foot">
        <button class="btn secondary" id="dbcHuy">Hủy</button>
        ${/* v6.70.1: thêm "Chọn hết" cho cân với "Bỏ chọn hết".
             CẢ HAI chỉ tác động lên các dòng ĐANG HIỆN (sau khi gõ tìm) — gõ tìm rồi bấm Chọn hết
             mà nó tích luôn cả những khách đang bị ẩn thì người dùng không hề thấy mình vừa chọn gì.
             Không gõ tìm thì "đang hiện" = tất cả, nên vẫn đúng nghĩa thông thường. */''}
        <button class="btn secondary" id="dbcChonHet">Chọn hết</button>
        <button class="btn secondary" id="dbcBoHet">Bỏ chọn hết</button>
        <button class="btn" id="dbcLuu">Áp dụng</button>
      </div>`, { rong: true });
    const tim = modal.querySelector('#dbTim');
    tim.oninput = () => {
      const q = tim.value.trim().toLowerCase();
      modal.querySelectorAll('tr[data-tim]').forEach(tr => {
        tr.style.display = !q || tr.dataset.tim.includes(q) ? '' : 'none';
      });
    };
    modal.querySelector('#dbcHuy').onclick = () => closeModal();
    // Chỉ lấy dòng ĐANG HIỆN: dòng bị ô tìm ẩn đi có style.display = 'none'.
    const oDangHien = () => Array.from(modal.querySelectorAll('tr[data-tim]'))
      .filter(tr => tr.style.display !== 'none')
      .map(tr => tr.querySelector('.db-tick')).filter(Boolean);
    modal.querySelector('#dbcChonHet').onclick = () => oDangHien().forEach(cb => { cb.checked = true; });
    modal.querySelector('#dbcBoHet').onclick = () => oDangHien().forEach(cb => { cb.checked = false; });
    modal.querySelector('#dbcLuu').onclick = async () => {
      // Set(): lưới an toàn thứ hai — dù có lọt trùng ở đâu thì mỗi khách vẫn chỉ còn đúng 1 lần.
      const chon = [...new Set(Array.from(modal.querySelectorAll('.db-tick:checked')).map(cb => cb.value))];
      await luuKhachTheoDoi(chon);
      closeModal();
      taiSoLieu();
    };
  }

  window.ModuleDashboard = { getTabs, render };
})();
