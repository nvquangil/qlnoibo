// Phan he QUAN LY SAN XUAT
window.ModuleQLSX = (function () {
  let activeTab = 'dashboard';
  let container, currentUser, dm = null;

  /* 🔴 v9.88 (Nguyen 21/11: "Hệ số quy đổi (số cái trong 1 ri) thêm điều kiện bắt buộc phải nhập khác 1"
     — nói rõ: ở màn CHỈ ĐỊNH SẢN XUẤT).

     VÌ SAO 1 KHÔNG PHẢI MỘT GIÁ TRỊ HỢP LỆ: từ v9.85 ô này mang MỘT nghĩa duy nhất — SỐ CÁI TRONG 1 RI —
     và Đóng gói / Kho nhập quy đổi Ri → Cái bằng chính nó (xem caiMotRi). Để 1 nghĩa là "1 ri = 1 cái",
     ô Ri bị khoá và cả dây chuyền phải gõ tay số Cái. Mà 1 lại đúng là giá trị MẶC ĐỊNH cũ, nên "1" gần
     như luôn là CHƯA KHAI chứ không phải đã khai. Vì vậy: trống / <= 0 / = 1 đều bị chặn.

     KHÔNG dựa vào required+min của HTML: khi submit được gọi bằng tay thì trình duyệt bỏ qua constraint
     validation, và thông báo mặc định của trình duyệt không nói được "vì sao phải khác 1".

     Trả về CHUỖI LỖI, hoặc '' nếu hợp lệ. Backend có bản sao cùng luật (POST/PUT /orders trong qlsx.js)
     — sửa một bên phải sửa cả hai. */
  function loiHeSoQuyDoi(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return 'Chưa nhập "Hệ số quy đổi (số cái trong 1 ri)". Đây là SỐ CÁI TRONG 1 RI — VD dải 3-7 có 5 size thì nhập 5.';
    const n = Number(s);
    if (!(n > 0)) return 'Hệ số quy đổi phải là một số lớn hơn 0 — đang nhập "' + s + '".';
    if (n === 1) return 'Hệ số quy đổi KHÔNG được để 1. Để 1 nghĩa là "1 ri = 1 cái", ô Ri ở Đóng gói / Kho nhập sẽ bị khoá. Nhập đúng SỐ CÁI TRONG 1 RI — VD dải 3-7 có 5 size thì nhập 5.';
    if (n < 1) return 'Hệ số quy đổi phải LỚN HƠN 1 — "số cái trong 1 ri" nhỏ hơn 1 là vô nghĩa. Đang nhập "' + s + '".';
    return '';
  }

  // v5.0: them tab "Ra lenh san xuat" (tach rieng khoi "Danh sach don hang", chi hien voi nguoi co
  // quyen tao don) va "Don gia cong doan may" (man hinh danh muc/dinh gia, xem duoc voi ai co quyen
  // xem QLSX, chinh sua can quyen tao/sua tuong ung o tung nut).
  /* v10.49 — ô "Nhân viên" của form Ghi sản lượng. Trả HTML; dù nhánh nào cũng có phần tử `#slfNV`
     mang `.value` là NhanVienID, để chỗ lọc lệnh và chỗ Lưu đọc y như trước. */
  function oNhanVienSanLuongHtml(nvAll, r) {
    const ds = nvAll || [];
    /* "Được ghi hộ" = admin, hoặc có chức năng QLSX/xemtatca (MacDinhCho = 0 — phải tick mới có).
       Đọc `chucNangPerm` y như getTabs ở trên; KHÔNG có hàm coQuyenChucNang ở frontend.
       Máy chủ bản cũ không trả chucNangPerm ⇒ coi như KHÔNG được ghi hộ — mặc định an toàn, và
       đúng cái Nguyen yêu cầu ("chỉ hiện nhân viên theo user của mình"). */
    const cnXTC = currentUser && currentUser.chucNangPerm ? currentUser.chucNangPerm['QLSX:xemtatca'] : null;
    const ghiHo = !!(currentUser && (currentUser.isAdmin || (cnXTC && cnXTC.canView !== false)));
    /* Sửa một dòng đã có thì GIỮ nhân viên của dòng đó, không ép về người đang đăng nhập — không thì
       mở ra sửa ghi chú là đổi luôn chủ của dòng sản lượng (và đổi cả tiền công). */
    const idGiu = r && r.NhanVienID != null ? Number(r.NhanVienID) : null;
    const idToi = currentUser && currentUser.nhanVienId != null ? Number(currentUser.nhanVienId) : null;
    const idChon = idGiu != null ? idGiu : idToi;
    if (ghiHo) {
      return `<select id="slfNV" style="width:100%;"><option value="">-- Chọn --</option>
        ${ds.map(nv => `<option value="${nv.NhanVienID}" ${idChon != null && Number(nv.NhanVienID) === idChon ? 'selected' : ''}>${escapeHtml(nv.HoTen)}${nv.MaNhanVien ? ' (' + escapeHtml(nv.MaNhanVien) + ')' : ''}${nv.TenBoPhan ? ' — ' + escapeHtml(nv.TenBoPhan) : ''}</option>`).join('')}</select>
        <div style="font-size:12px;color:#5f6368;margin-top:2px;">Bạn được ghi hộ người khác — mặc định đang là chính bạn.</div>`;
    }
    if (idChon == null) {
      return `<input type="hidden" id="slfNV" value="">
        <div style="color:#c0392b;font-size:13px;">Tài khoản của bạn <b>chưa được liên kết</b> với hồ sơ nhân viên nên chưa ghi sản lượng được.
        Nhờ quản trị vào <i>Quản lý User → sửa tài khoản của bạn → chọn "Liên kết nhân viên"</i>.</div>`;
    }
    const nv = ds.find(x => Number(x.NhanVienID) === idChon);
    return `<input type="hidden" id="slfNV" value="${idChon}">
      <div style="padding:7px 10px;background:#f1f3f4;border-radius:6px;font-weight:600;">${escapeHtml(nv ? nv.HoTen : ('#' + idChon))}${nv && nv.MaNhanVien ? ' <span style="font-weight:400;color:#5f6368;">(' + escapeHtml(nv.MaNhanVien) + ')</span>' : ''}${nv && nv.TenBoPhan ? ' <span style="font-weight:400;color:#5f6368;">— ' + escapeHtml(nv.TenBoPhan) + '</span>' : ''}</div>`;
  }

  function getTabs(user) {
    const perm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.QLSX || {});
    const tabs = [{ key: 'dashboard', label: 'Dashboard' }];
    if (perm.canCreate) tabs.push({ key: 'ralenh', label: 'Chỉ định sản xuất' });   // v5.34: đổi tên từ "Ra lệnh sản xuất"
    tabs.push({ key: 'bosungsodo', label: 'Bổ sung sơ đồ' });   // v5.54: shortcut vào Kỹ thuật ghi sơ đồ. v5.55: đẩy KHÔNG điều kiện (ẩn/hiện theo ChucNang 'bosungsodo' như các tab khác, không phụ thuộc quyền TẠO phân hệ)
    // v5.2: doi ten "Danh sach don hang" -> "Danh sach lenh san xuat" (yeu cau v5.2 muc 3d).
    tabs.push({ key: 'orders', label: 'Danh sách lệnh sản xuất' });
    // v5.35: tab standalone "Đơn giá công đoạn may" (danh mục hệ thống cũ CongDoanMay/DonGiaCongDoanMay) ĐÃ BỎ —
    // đơn giá công đoạn may nay khai THEO ĐƠN ở "Tài liệu may/Đóng gói" > "Đơn giá công đoạn may".
    // v5.24 (muc 1.1.1, "thêm trường đơn giá Giao gia công. Thêm nhiều dòng đơn giá"): dinh ban dau la
    // tab danh muc rieng mirror "Đơn giá công đoạn may" - nhung tab 'dongiagiacong' CHUA BAO GIO co ham
    // render (renderDonGiaGiaCong khong ton tai -> bam vao se loi ReferenceError). v5.25 (phan hoi truc
    // tiep "Đơn giá sẽ được nhập liệu ở chỗ này không cần thêm chức năng đơn giá gia công (xóa chức năng
    // đơn giá gia công)"): BO HAN tab nay - hang muc gia cong khai bao/them moi ("+ Mới") truc tiep NGAY
    // tai khu vuc "Đơn giá Giao gia công" trong Ky thuat (xem hangMucGiaCongChonHtml() duoi), khong can
    // man hinh danh muc rieng nua.
    // v5.14: các tài liệu (render bởi window.ModuleTaiLieuKyThuat) hiện thành tab trên menu QLSX.
    // v5.44.4: ĐÃ ẨN tab "Tài liệu kỹ thuật" (tài liệu chung) theo yêu cầu — chỉ IN qua nút "In tài liệu KT"
    // ở Danh sách lệnh SX. Nhập/sửa thông số đo / mô tả / quy cách vẫn ở tab "Tài liệu may/Đóng gói".
    // (Nhánh route 'tailieukythuat' trong render() vẫn giữ nhưng không còn lối vào từ menu.)
    tabs.push({ key: 'tailieumay', label: 'Tài liệu may/Đóng gói' });   // v5.34 (Giai doan B)
    tabs.push({ key: 'tailieuinthe', label: 'Tài liệu in thêu' });   // v5.34c (muc 7)
    tabs.push({ key: 'bangkebtp', label: 'Bảng kê BTP' });   // v5.34 (Giai doan A)
    tabs.push({ key: 'chidinhvaisx', label: 'Chỉ định vải SX' });   // v5.47: KHÔI PHỤC (ẩn/hiện theo phân quyền ChucNang 'chidinhvaisx')
    tabs.push({ key: 'chidinhnpl', label: 'Chỉ định NPL' });   // v5.50: TÁCH RA tab riêng (trước là mục con của "Tài liệu may/Đóng gói"); ẩn/hiện theo ChucNang 'chidinhnpl'
    // v6.04: "Định mức & Hao hụt" CHUYỂN từ phân hệ Kho vải sang đây (ChucNang QLSX/dinhmuc, migration_v664).
    tabs.push({ key: 'dinhmuc', label: 'Định mức & Hao hụt' });
    tabs.push({ key: 'giathanh', label: 'Giá thành sản phẩm' });   // v6.15 (ChucNang QLSX/giathanh, migration_v665)
    /* v9.67 (ChucNang QLSX/sanluong, migration_v895): ảnh/video/may mẫu ⇒ thưởng SP tự động.
       v9.67d (Nguyen: "mặc định không có, phân quyền ai có quyền mới hiển thị"): MacDinhCho = 0 ⇒ loadUserContext điền
       canView=false vào chucNangPerm nhưng KHÔNG đưa vào hiddenChucNang (tính trước) — nên phải tự hỏi chucNangPerm ở đây,
       visibleTabsOf() của app.js không ẩn hộ. */
    const cnSL = user.isAdmin ? null : (user.chucNangPerm && user.chucNangPerm['QLSX:sanluong']);
    if (!cnSL || cnSL.canView !== false) tabs.push({ key: 'sanluong', label: 'Sản lượng theo lệnh' });
    /* v10.47: Thiết kế & in TEM NHÃN. Nằm ở QLSX vì mọi dữ liệu của tem đều từ LỆNH SX (mã SP, tên SP
       trên tem, thành phần — khai ở hộp Đơn giá công đoạn may; màu — lấy đúng danh sách của màn Ghi
       sản lượng). Mã nguồn ở module.temnhan.js cho file này khỏi phình (như nhaplai / nhapkho). */
    tabs.push({ key: 'temnhan', label: 'Tem nhãn' });
    /* v11.32 (ChucNang QLSX/marap, migration_v937): Danh mục mã rập — sổ tra cứu rập theo Loại hàng / Thẻ kho, có
       ảnh. Mã ở module.marap.js (như temnhan). Thiếu dòng ChucNang = cho phép; có dòng mà canView=false = ẩn tab. */
    const cnMR = user.isAdmin ? null : (user.chucNangPerm && user.chucNangPerm['QLSX:marap']);
    if (!cnMR || cnMR.canView !== false) tabs.push({ key: 'marap', label: 'Danh mục mã rập' });
    // v5.19 (muc 1.1.2 + 1.4): chuc nang con MOI "Chỉ định vải SX" - man hinh khai bao KG vai yeu cau
    // (tai su dung Cau truc vai cua Ra lenh san xuat). An/hien qua Ma tran phan quyen (ChucNangPermissions)
    // nhu moi tab khac - xem visibleTabsOf() trong app.js.
    // v5.24: "Giao nhà gia công" (tab rieng tu v5.19) da BO HAN - viec giao nha gia cong (chon nha +
    // don gia + so luong) gio la 1 phan cua cong doan 'GC' trong Ghi nhan tien do, khong con 2 noi song
    // song lam CUNG 1 viec nua (phan hoi nguoi dung "có những công đoạn trùng nhau"). v5.24/v5.25 tam
    // thoi giu lai "Nhận nhà gia công" nhu 1 tab THUAN XEM rieng.
    // v5.26 (phan hoi truc tiep, xac nhan qua AskUserQuestion: "Giữ lại Giao gia công... bỏ hẳn 'Giao nhà
    // gia công'/'Nhận nhà gia công'"): BO HAN NOT tab "Nhận nhà gia công" - gio KHONG con tab/chuc nang
    // rieng nao cho nha gia cong nua, TOAN BO (gan + xem lai) chi con o dung 1 noi DUY NHAT: cong doan
    // 'GC' trong Ghi nhan tien do (nhap tai cho) + bao cao "Lịch sử cập nhật tiến độ" khi in lenh san xuat
    // (xem khoi tiem log o qlsx.js, da phuc hoi tu v5.25 - gio la NGUON XEM LAI DUY NHAT, khong con du
    // thua voi 1 tab rieng nua).
    // v5.27 (1.2): tab "Chỉ định vải SX" da BO - loai vai o Ra lenh SX gio go tu do, khong con rang buoc
    // xuat vai theo don (xem khovai.js GET /orders + /vaichophep da noi long). ChucNang 'chidinhvaisx'
    // mo coi (giu nguyen quy uoc); cot DonHangChiTietVai.DVTVaiYeuCau/SoKGYeuCau mo coi (khong xoa).
    // v5.21 (muc 8, "Tách Giao nhà in thêu, nhận nhà in thêu ra thành chức năng riêng trong Quản lý sản
    // xuất... không phải trong ghi nhận tiến độ"): 2 tab MOI, doc lap voi luong Ghi nhan tien do (tu
    // v5.22, "Giao/Nhận nhà gia công" o tren CUNG doc lap tuong tu, khong con la cong doan trong luong
    // do nua) - xem renderGiaoNhanNhaInTheu() o duoi.
    // v5.32: 2 tab "Giao/Nhận nhà in thêu" da BO - in theu gio la 2 CONG DOAN (GIT/NIT) trong Ghi nhan
    // tien do (chen giua Cat va Giao gia cong). renderGiaoNhanNhaInTheu() giu lai nhung khong con loi vao (mo coi).
    return tabs;
  }

  async function render(el, user, tabKey) {
    container = el; currentUser = user;
    if (tabKey) activeTab = tabKey;
    // v5.3: giao voi quyen rieng theo chuc nang (tab dang mo) - xem effectivePerm() trong common.js.
    const rawPerm = user.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : (user.permissions.QLSX || {});
    const perm = effectivePerm(user, 'QLSX', activeTab, rawPerm);
    /* v8.13: BỎ cache "chỉ tải 1 lần" (`if (!dm)`) — CÙNG LỖI đã vá ở module.khohang.js (v5.6) và
       module.khovai.js (v8.13, Nguyen báo "danh mục màu sắc có Trắng nhưng nhập kho không có Trắng
       để chọn"): render() chạy lại MỖI LẦN chuyển vào tab QLSX, nhưng cache giữ mãi khiến Loại
       vải/Màu/Khách hàng mới thêm ở phân hệ Danh mục không hiện cho tới khi F5 lại cả trang. Chi phí
       gọi lại API này không đáng kể (bảng danh mục nhỏ) nên đổi lấy dữ liệu luôn mới là hợp lý hơn. */
    dm = (await apiGet('/api/qlsx/danhmuc')).data;

    container.innerHTML = `<div id="qBody"></div>`;

    if (activeTab === 'ralenh') return renderRaLenh(perm);
    if (activeTab === 'bosungsodo') return renderBoSungSoDo(perm);   // v5.54
    if (activeTab === 'dashboard') return renderDashboard(perm);
    // v5.32: routing 'giaonhaintheu'/'nhannhaintheu' da bo (in theu -> cong doan GIT/NIT trong Ghi nhan tien do).
    // v5.14: giao toan bo tab nay cho module rieng (window.ModuleTaiLieuKyThuat) - chuc nang con
    // (tailieuchung/thongsodo/chidinhnpl/motasp) tu quan ly UI/quyen rieng ben trong module do.
    if (activeTab === 'tailieukythuat') return window.ModuleTaiLieuKyThuat.render(document.getElementById('qBody'), currentUser, 'tlkt');
    if (activeTab === 'tailieumay') return window.ModuleTaiLieuKyThuat.render(document.getElementById('qBody'), currentUser, 'tlmay');   // v5.34 (Giai doan B)
    if (activeTab === 'tailieuinthe') return window.ModuleTaiLieuKyThuat.render(document.getElementById('qBody'), currentUser, 'tlinthue');   // v5.34c (muc 7)
    if (activeTab === 'bangkebtp') return window.ModuleBangKeBTP.render(document.getElementById('qBody'), currentUser);   // v5.34
    if (activeTab === 'chidinhvaisx') return renderChiDinhVaiSX(perm);   // v5.47: KHÔI PHỤC "Chỉ định vải SX"
    if (activeTab === 'dinhmuc') return renderDinhMucHaoHut(perm);   // v6.04: chuyển từ Kho vải sang
    if (activeTab === 'giathanh') return renderGiaThanh(perm);       // v6.15
    if (activeTab === 'sanluong') return renderSanLuongTheoLenh(perm);   // v9.67
    /* v10.47: tab Tem nhãn ở file riêng. Quên nạp script thì nói rõ, đừng để trang trắng. */
    if (activeTab === 'temnhan') {
      if (!window.ModuleTemNhan) {
        document.getElementById('qBody').innerHTML =
          '<div class="empty-hint">Chưa nạp module.temnhan.js — copy file này lên, thêm &lt;script&gt; vào index.html + m.html (TRƯỚC app.js) rồi Ctrl+F5.</div>';
        return;
      }
      return window.ModuleTemNhan.render(document.getElementById('qBody'), currentUser);
    }
    /* v11.32: tab Danh mục mã rập ở file riêng — cùng khuôn với Tem nhãn. */
    if (activeTab === 'marap') {
      if (!window.ModuleMaRap) {
        document.getElementById('qBody').innerHTML =
          '<div class="empty-hint">Chưa nạp module.marap.js — copy file này lên, thêm &lt;script&gt; vào index.html + m.html (TRƯỚC app.js) rồi Ctrl+F5.</div>';
        return;
      }
      return window.ModuleMaRap.render(document.getElementById('qBody'), currentUser);
    }
    if (activeTab === 'chidinhnpl') return window.ModuleTaiLieuKyThuat.render(document.getElementById('qBody'), currentUser, 'chidinhnpl');   // v5.50: tab riêng, dùng nhóm 'chidinhnpl' của ModuleTaiLieuKyThuat
    // v5.6: "Danh sách lệnh sản xuất" gio gom 2 nhom quyen KHAC NHAU tu khi tach chuc nang o backend -
    // "Sửa"/"Xóa" (lenh san xuat, van chuc nang 'orders' - dung "perm" nhu cu) va "Ghi tiến độ"/"Giao
    // nhận nhà gia công" (nay la chuc nang 'tiendo' rieng, xem migration_v56.sql + backend qlsx.js) -
    // phai tinh RIENG permTiendo, khong the dung chung "perm" (dang bi khoa theo 'orders') cho 2 nut do.
    const permTiendo = effectivePerm(user, 'QLSX', 'tiendo', rawPerm);
    // v5.15: dung de an/hien nut "In tài liệu kỹ thuật" o Danh sach lenh san xuat - xem renderOrders().
    const permTLKT = effectivePerm(user, 'QLSX', 'tailieukythuat', rawPerm);
    return renderOrders(perm, permTiendo, permTLKT);
  }

  // v5.47: KHÔI PHỤC "Chỉ định vải SX" — khai KG vải yêu cầu theo từng loại vải/màu của đơn (+ sửa/xóa).
  async function renderChiDinhVaiSX(perm) {
    const body = document.getElementById('qBody');
    const orders = (await apiGet('/api/qlsx/chidinhvaisx')).data || [];
    body.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <h3 style="margin:0;">Chỉ định vải SX</h3>
        ${/* v7.37 TẦNG 3: rà soát toàn hệ thống — tìm dòng chỉ định không ghép được cây vải nào
             (thường do danh mục có 2 bản trùng tên khác ID) mà không phải mở từng đơn. */''}
        <button class="btn small secondary" id="btnRaSoatCdv"
          title="Quét mọi lệnh SX: dòng chỉ định nào không ghép được cây vải nào trong kho, và danh mục nào bị trùng tên khác ID">🔍 Rà soát dữ liệu</button>
        ${/* v8.72: ô tìm gõ ký tự bất kỳ, quét mọi cột DỮ LIỆU (mã ĐH, tên SP, trạng thái sơ đồ /
             chỉ định / xuất kho). Cột Thao tác gắn data-notim nên chữ trên nút không lọt vào. */''}
        ${searchBoxHtml('cdvTim', '🔍 Gõ để tìm mã ĐH, tên sản phẩm, trạng thái...')}
        <span class="empty-hint" style="padding:0;" id="cdvTimInfo"></span>
      </div>
      <p class="empty-hint">Khai KG vải yêu cầu theo từng loại vải/màu của đơn. Chỉ đơn ĐÃ chỉ định mới được chọn khi lập Phiếu xuất kho vải.</p>
      ${/* v8.01: cot "So do (KT)" dat TRUOC cot "Chi dinh" — dung thu tu nghiep vu that:
           Ky thuat khai so do -> chi dinh vai -> xuat kho. Nhin mot hang la biet dang tac o buoc nao. */''}
      <table><thead><tr><th>Mã ĐH</th><th>Tên sản phẩm</th><th>Sơ đồ (KT)</th><th>Chỉ định</th><th>Xuất kho vải</th><th style="width:330px">Thao tác</th></tr></thead>
      <tbody>${orders.map(o => `<tr>
        <td><a href="#" class="act-cdv-lenh" data-madh="${escapeHtml(o.MaDH)}" title="Xem phiếu In lệnh SX">${escapeHtml(o.MaDH)}</a></td><td>${escapeHtml(o.TenSanPham || '')}</td>
        <td>${trangThaiSoDoHtml(o)}</td>
        <td>${o.DaChiDinh ? '<span class="badge green">Đã chỉ định</span>' : '<span class="badge">Chưa</span>'}</td>
        <td>${trangThaiXuatKhoHtml(o)}</td>
        <td data-notim><button class="btn small secondary act-cdv" data-madh="${escapeHtml(o.MaDH)}">Chỉ định vải (các bản)</button>
          ${/* v5.69: đã chỉ định thì xuất kho được luôn tại đây */''}
          ${o.DaChiDinh && coQuyenXuatVai() ? `<button class="btn small act-cdv-xuat" data-madh="${escapeHtml(o.MaDH)}" title="Lập Phiếu xuất kho vải cho đơn này">📦 Xuất kho</button>` : ''}</td>
      </tr>`).join('') || '<tr><td colspan="6" class="empty-hint">Chưa có đơn hàng</td></tr>'}</tbody></table>`;   // v8.01: 5 -> 6 cột
    body.querySelectorAll('.act-cdv').forEach(b => b.addEventListener('click', () => openCdvBanList(b.dataset.madh, perm)));   // v5.54: mở danh sách BẢN chỉ định
    body.querySelectorAll('.act-cdv-lenh').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); printLenhSanXuat(b.dataset.madh); }));   // v5.53: click Mã ĐH → In lệnh SX
    body.querySelectorAll('.act-cdv-xuat').forEach(b => b.addEventListener('click', () => xuatKhoTheoChiDinh(b.dataset.madh)));   // v5.69
    body.querySelectorAll('.act-xem-phieuxuat').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); xemPhieuXuatCuaDon(a.dataset.madh); }));   // v5.85
    body.querySelector('#btnRaSoatCdv').addEventListener('click', () => moRaSoatChiDinh(perm));   // v7.37
    wireTableSearch(body, 'cdvTim', { infoId: 'cdvTimInfo' });   // v8.72
  }

  /* ================================================================================================
     v7.37 TẦNG 3 — MÀN RÀ SOÁT
     Tầng 1 (Danh mục chặn tạo trùng tên) và tầng 2 (cảnh báo lúc khai) chỉ chặn từ nay trở đi. Dữ
     liệu CŨ đã lệch thì không tầng nào thấy — nên cần một chỗ quét lại một lượt.
     Nhãn nguyên nhân do backend gán (utils/chanDoanChiDinhVai.js), frontend chỉ hiển thị — không tự
     suy diễn lại, tránh hai nơi kết luận khác nhau.
     ================================================================================================ */
  const NHAN_MO_TA = {
    'LECH-ID': 'Lệch ID trùng tên — kho CÓ hàng đúng tên loại+màu nhưng bản ghi danh mục khác ID',
    'THIEU-ID': 'Chưa chọn Loại vải / Màu từ danh mục (gõ tự do)',
    'CON-MET-KG-0': 'Còn mét nhưng KG = 0 — máy chủ chưa cập nhật bản v7.36',
    'LECH-MAU': 'Cùng tên loại vải nhưng khác màu — kiểm tra lại tên màu',
    'LECH-LOAI': 'Cùng tên màu nhưng khác loại vải — kiểm tra lại tên loại vải',
    'HET-THAT': 'Khớp đúng danh mục nhưng đã xuất hết (không phải lỗi)',
    'CHUA-NHAP': 'Kho chưa có cây vải nào loại+màu này (không phải lỗi)'
  };
  const NHAN_MAU = { 'LECH-ID': '#c0392b', 'THIEU-ID': '#c0392b', 'CON-MET-KG-0': '#c0392b' };
  const nhanMauCua = n => NHAN_MAU[n] || '#5f6368';

  /* Bảng "dòng chỉ định không ghép được cây vải". Tách thành hàm riêng thay vì nhúng thẳng vào
     template của modal: khối cũ lồng backtick 3 tầng (map trong map trong ternary) rất dễ sai một
     dấu mà không ai thấy. 7 cột — đúng bằng số <th> khai bên dưới. */
  function bangDongLoi(dsLenh) {
    if (!dsLenh.length) return '<p class="empty-hint">Mọi dòng chỉ định đều ghép được cây vải trong kho.</p>';
    const oDon = (o) => `<td rowspan="${o.dong.length}">`
      + `<a href="#" class="act-rs-cdv" data-madh="${escapeHtml(o.MaDH)}"><b>${escapeHtml(o.MaDH)}</b></a>`
      + `<div style="font-size:11px;color:#5f6368;">${escapeHtml(o.TenSanPham || '')}</div></td>`;
    const oId = (id) => `<span style="color:#5f6368;">#${id == null ? 'NULL' : id}</span>`;
    const motDong = (o, x, i) => '<tr>'
      + (i === 0 ? oDon(o) : '')
      + `<td>${escapeHtml(x.tenPhieu) || '<i style="color:#5f6368;">(không tên)</i>'}</td>`
      + `<td>${escapeHtml(x.kieu || '')}</td>`
      + `<td>${escapeHtml(x.tenLoaiVai) || '<i>—</i>'} ${oId(x.loaiVaiID)}</td>`
      + `<td>${escapeHtml(x.tenMau) || '<i>—</i>'} ${oId(x.mauSacID)}</td>`
      + `<td><b style="color:${nhanMauCua(x.nhan)};">${escapeHtml(x.nhan)}</b></td>`
      + `<td style="font-size:12px;">${escapeHtml(x.lyDo)}</td></tr>`;
    const than = dsLenh.map(o => o.dong.map((x, i) => motDong(o, x, i)).join('')).join('');
    return '<table><thead><tr>'
      + '<th>Mã ĐH</th><th>Bản</th><th>Kiểu</th><th>Loại vải (ID)</th><th>Màu (ID)</th><th>Nhãn</th><th>Lý do</th>'
      + `</tr></thead><tbody>${than}</tbody></table>`;
  }

  async function moRaSoatChiDinh(perm) {
    let d;
    try { d = (await apiGet('/api/qlsx/chidinhvaisx/rasoat')).data; }
    catch (err) { return toast('Không rà soát được: ' + err.message, 'error'); }
    const t = d.tong || {};
    const dsNhan = Object.keys(t.theoNhan || {}).sort((a, b) => t.theoNhan[b] - t.theoNhan[a]);
    const dmL = (d.danhMucTrungTen && d.danhMucTrungTen.loaiVai) || [];
    const dmM = (d.danhMucTrungTen && d.danhMucTrungTen.mauSac) || [];

    /* Gộp các bản trùng tên thành nhóm theo TÊN để đọc được ngay "tên này có mấy ID". */
    const nhomTheoTen = (ds) => {
      const m = new Map();
      ds.forEach(x => { if (!m.has(x.Ten)) m.set(x.Ten, []); m.get(x.Ten).push(x); });
      return [...m.entries()];
    };
    const bangTrung = (ds, nhan) => {
      const nhom = nhomTheoTen(ds);
      if (!nhom.length) return `<p class="empty-hint">Không có ${nhan} nào trùng tên. Danh mục sạch.</p>`;
      return `<table><thead><tr><th>Tên ${nhan}</th><th>Các ID trùng tên</th></tr></thead><tbody>${
        nhom.map(([ten, ds2]) => `<tr>
          <td><b>${escapeHtml(ten)}</b></td>
          <td>${ds2.map(x => `<span style="display:inline-block;margin:2px 6px 2px 0;padding:2px 6px;border:1px solid ${x.SoCay > 0 ? '#137333' : '#ccc'};border-radius:4px;">
              #${x.Id}${x.MaMau ? ' (' + escapeHtml(x.MaMau) + ')' : ''}
              · ${x.SoCay} cây · ${x.SoMaVai} mã vải · ${x.SoChiDinh} chỉ định
              ${x.SoCay > 0 ? '<b style="color:#137333;"> ← bản có hàng, GIỮ bản này</b>' : ''}
            </span>`).join('')}</td></tr>`).join('')
      }</tbody></table>`;
    };

    const md = openModal(`
      <h3>Rà soát Chỉ định vải SX</h3>
      <div style="margin-bottom:10px;">
        Quét <b>${t.soLenhSXQuet || 0}</b> lệnh SX · <b>${t.soDongChiDinh || 0}</b> dòng chỉ định ·
        xuất được <b style="color:#137333;">${t.soDongXuatDuoc || 0}</b> ·
        <b style="color:#c0392b;">${t.soDongLoi || 0}</b> dòng không ghép được cây vải nào
        (ở <b>${t.soLenhSXCoLoi || 0}</b> lệnh SX)
      </div>
      ${dsNhan.length ? '<div style="margin-bottom:10px;">' + dsNhan.map(n =>
        `<div style="font-size:12px;color:${nhanMauCua(n)};"><b>${escapeHtml(n)}</b> × ${t.theoNhan[n]} — ${escapeHtml(NHAN_MO_TA[n] || '')}</div>`
      ).join('') + '</div>' : ''}

      <h4 style="margin:14px 0 6px;">1. Danh mục trùng tên khác ID</h4>
      <p class="empty-hint" style="text-align:left;margin:0 0 6px;">Đây là gốc của lỗi "có tồn đúng loại đúng màu mà không xuất được": chỉ định trỏ bản này, cây vải trỏ bản kia.
        Gộp bằng: <code>node utils/doi_ma_loai_vai.js --tu-id=&lt;bản không có hàng&gt; --den-id=&lt;bản có hàng&gt; --gop --ghi</code></p>
      <div style="max-height:26vh;overflow:auto;">
        ${bangTrung(dmL, 'loại vải')}
        ${bangTrung(dmM, 'màu')}
      </div>

      <h4 style="margin:14px 0 6px;">2. Dòng chỉ định không ghép được cây vải</h4>
      <div style="max-height:34vh;overflow:auto;">${bangDongLoi(d.lenhSXLoi || [])}</div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="btnDongRS">Đóng</button></div>`);
    md.querySelector('#btnDongRS').addEventListener('click', closeModal);
    /* Bấm Mã ĐH -> mở luôn danh sách bản chỉ định của đơn đó để sửa ngay. */
    md.querySelectorAll('.act-rs-cdv').forEach(a => a.addEventListener('click', (e) => {
      e.preventDefault(); openCdvBanList(a.dataset.madh, perm);
    }));
  }

  /* ================================================================================================
     v5.69 — TỪ "CHỈ ĐỊNH VẢI SX" LẬP LUÔN PHIẾU XUẤT KHO VẢI
     Trước đây phải tự sang phân hệ Quản lý kho vải → tab Xuất kho → tìm lại đơn trong danh sách dài.
     Nay bấm "📦 Xuất kho" là chuyển sang đó với form mở sẵn, đơn hàng đã chọn, kèm bảng "Chỉ định vải
     SX (tham khảo)" từng màu (SL chỉ định / mét / đã xuất / còn lại) — thủ kho chỉ việc chọn cây + KG.
     Nút chỉ hiện khi (a) đơn ĐÃ chỉ định và (b) người dùng có quyền SỬA ở phân hệ Quản lý kho vải
     (tab Xuất kho vốn yêu cầu canEdit — xem getTabs trong module.khovai.js).
     ================================================================================================ */
  /* v5.70: trạng thái xuất kho vải của đơn, hiện ngay ở màn Chỉ định vải SX.
     So TỔNG SL chỉ định (mọi bản) với TỔNG KG đã xuất theo các phiếu xuất của đơn:
       chưa có phiếu xuất nào          -> "Chưa xuất"
       đã xuất nhưng còn thiếu so chỉ định -> "Xuất một phần" (kèm số)
       đã xuất >= chỉ định             -> "Đã xuất kho"
     Lưu ý: chỉ định có thể khai theo kg HOẶC mét tùy dòng, còn kho xuất theo KG — nên con số này là
     ĐỐI CHIẾU THAM KHẢO, không phải căn cứ kế toán. Xem chi tiết từng màu ở form Tạo phiếu xuất. */
  /* ================================================================================================
     v8.01 — SO ĐÚNG THỨ NGUYÊN, KHÔNG CÒN ÉP HẾT VỀ KG.

     Nguyen: "phiếu chỉ định vải theo mét nhưng cột xuất kho vải vẫn thể hiện theo kg nên nhiều lệnh
     sẽ ghi xuất 1 phần" — đúng. Bản cũ so `TongKGChiDinh` (SUM SoKGYeuCau, BỎ QUA đơn vị) với
     `TongKGDaXuat`. Khai "SL yêu cầu 500, đơn vị Mét" là đem 500 mét so với 120 kg ⇒ "Xuất một phần"
     vĩnh viễn, không bao giờ hết.

     Nay backend chia sẵn 3 rổ (xem GET /chidinhvaisx). Phiếu xuất ghi CẢ kg CẢ mét nên rổ nào cũng
     có số để so. Ở đây chỉ việc so từng rổ CÓ YÊU CẦU:
       · rổ nào chỉ định = 0 thì KHÔNG xét (đơn khai theo mét thì đừng đòi kg, và ngược lại)
       · còn rổ thiếu  -> "Xuất một phần", ghi số theo ĐÚNG đơn vị của rổ đó
       · mọi rổ có yêu cầu đều đạt -> "Đã xuất kho"
       · chỉ định TOÀN đơn vị lạ (Ri/Cây/Kiện, không khai mét) -> "Đã xuất N phiếu", KHÔNG phán
         đủ/thiếu. Thừa nhận không có căn cứ thì đúng hơn là phán bừa.
     ================================================================================================ */
  function trangThaiXuatKhoHtml(o) {
    const soPhieu = Number(o.SoPhieuXuat) || 0;
    const cdKg = Number(o.ChiDinhKg) || 0, cdMet = Number(o.ChiDinhMet) || 0;
    const xKg = Number(o.TongKGDaXuat) || 0, xMet = Number(o.TongMetDaXuat) || 0;
    const soDongLa = Number(o.SoDongKhongSoDuoc) || 0;
    if (!soPhieu && !xKg && !xMet) return '<span class="badge">Chưa xuất</span>';

    const ro = [];
    if (cdMet > 0) ro.push({ ten: 'm', cd: cdMet, da: xMet });
    if (cdKg > 0) ro.push({ ten: 'kg', cd: cdKg, da: xKg });
    const thieu = ro.filter(r => r.da < r.cd);

    let nhan, chiTiet;
    if (!ro.length) {
      /* Không rổ nào so được: hoặc chưa chỉ định gì, hoặc chỉ định toàn đơn vị lạ. */
      nhan = '<span class="badge green">Đã xuất kho</span>';
      chiTiet = `${soPhieu} phiếu`
        + (soDongLa ? ` · <span style="color:#b06000;">${soDongLa} dòng chỉ định đơn vị khác, không đối chiếu được</span>` : '')
        + (xMet ? ` · ${fmtNumber(xMet)} m` : '') + (xKg ? ` · ${fmtNumber(xKg)} kg` : '');
    } else {
      nhan = thieu.length ? '<span class="badge warn">Xuất một phần</span>' : '<span class="badge green">Đã xuất kho</span>';
      chiTiet = ro.map(r => `${fmtNumber(r.da)} / ${fmtNumber(r.cd)} ${r.ten}`).join(' · ')
        + ` · ${soPhieu} phiếu`
        + (soDongLa ? ` · <span style="color:#b06000;">+${soDongLa} dòng đơn vị khác</span>` : '');
    }
    const so = `<div style="font-size:11px;color:#5f6368;">${chiTiet}</div>`;
    // v5.85: bấm vào trạng thái -> xem DANH SÁCH PHIẾU XUẤT đã lập cho đơn này.
    return `<a href="#" class="act-xem-phieuxuat" data-madh="${escapeHtml(o.MaDH)}" title="Xem các phiếu xuất kho vải của đơn này" style="text-decoration:none;">${nhan}${so}</a>`;
  }

  /* v8.01 — TRẠNG THÁI SƠ ĐỒ do công đoạn KỸ THUẬT khai (DonHangChiTietSoDo).
     Tách riêng mức giữa "có sơ đồ nhưng chưa khai mét" vì ĐỊNH LƯỢNG VẢI (v7.98) cần `MetSoDoDai`:
     thiếu mét thì mở form chỉ định ra chỉ thấy một dòng cam, mà không biết vì sao. Cột này nói trước. */
  function trangThaiSoDoHtml(o) {
    const n = Number(o.SoSoDo) || 0, coMet = Number(o.SoSoDoCoMet) || 0;
    if (!n) return '<span class="badge">Chưa có sơ đồ</span>';
    if (!coMet) return `<span class="badge warn">Có sơ đồ · chưa khai mét</span>`
      + `<div style="font-size:11px;color:#5f6368;">${n} sơ đồ — chưa tính định lượng được</div>`;
    return `<span class="badge green">${n} sơ đồ</span>`
      + (coMet < n ? `<div style="font-size:11px;color:#b06000;">${n - coMet} sơ đồ chưa khai mét</div>` : '');
  }

  /* v5.85 — POPUP "CÁC PHIẾU ĐÃ XUẤT" của 1 đơn (bấm vào trạng thái Đã xuất kho / Xuất một phần).
     Lấy qua /api/qlsx/chidinhvaisx/:maDH/phieuxuat (gate theo chức năng 'chidinhvaisx') nên người chỉ
     làm QLSX cũng xem được, không cần thêm quyền phân hệ Kho vải. */
  async function xemPhieuXuatCuaDon(maDH) {
    let rows = [];
    try { rows = (await apiGet('/api/qlsx/chidinhvaisx/' + encodeURIComponent(maDH) + '/phieuxuat')).data || []; }
    catch (err) { toast(err.message, 'error'); return; }
    const modal = openModal(`
      <h3>Phiếu xuất kho vải — ${escapeHtml(maDH)}</h3>
      <table><thead><tr><th>Số phiếu</th><th>Ngày xuất</th><th>Người nhận</th><th>Số cây</th><th style="text-align:right;">Tổng KG</th><th style="text-align:right;">Tổng mét</th><th>Người lập</th><th>Ghi chú</th></tr></thead>
      ${/* v5.97: bấm 1 phiếu để xem chi tiết NGAY TẠI ĐÂY (đóng chi tiết sẽ quay lại danh sách này) */''}
      <tbody>${rows.map(r => `<tr class="act-xem-1px" data-id="${r.PhieuXuatID}" style="cursor:pointer;">
        <td>PXV-${String(r.PhieuXuatID).padStart(5, '0')}</td>
        <td>${fmtDate(r.NgayXuat)}</td><td>${escapeHtml(r.NguoiNhan || '')}</td>
        <td>${fmtNumber(r.SoLuongCay)}</td>
        <td style="text-align:right;">${fmtNumber(r.TongKGXuat)}</td>
        <td style="text-align:right;">${fmtNumber(r.TongMet)}</td>
        <td>${escapeHtml(r.NguoiTao || '')}</td><td>${escapeHtml(r.GhiChu || '')}</td>
      </tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Chưa có phiếu xuất nào cho đơn này.</td></tr>'}</tbody></table>
      <p class="empty-hint">Bấm vào một phiếu để xem / in chi tiết phiếu đó.</p>
      <div class="modal-actions"><button type="button" class="btn secondary" id="pxClose">Đóng</button></div>`);
    modal.querySelector('#pxClose').addEventListener('click', closeModal);
    modal.querySelectorAll('.act-xem-1px').forEach(tr => tr.addEventListener('click', () => xemChiTietPhieuXuatVai(maDH, tr.dataset.id)));
  }

  /* v5.97 — CHI TIẾT 1 PHIẾU XUẤT KHO VẢI mở ngay từ popup "đã xuất kho" (không phải sang phân hệ
     Quản lý kho vải). Đọc qua route của QLSX nên không cần thêm quyền Kho vải; đóng lại là QUAY VỀ
     danh sách phiếu (cơ chế cửa sổ lồng nhau v5.97). */
  async function xemChiTietPhieuXuatVai(maDH, phieuId) {
    let d;
    try { d = (await apiGet(`/api/qlsx/chidinhvaisx/${encodeURIComponent(maDH)}/phieuxuat/${phieuId}`)).data; }
    catch (err) { toast(err.message, 'error'); return; }
    const h = d.header || {}, lines = d.lines || [];
    const tongKg = lines.reduce((t, r) => t + (Number(r.KGXuat) || 0), 0);
    const tongMet = lines.reduce((t, r) => t + (Number(r.SoMet) || 0), 0);
    const body = `<h2 style="text-align:center;">PHIẾU XUẤT KHO VẢI</h2>
      <p class="p-meta"><b>Số phiếu:</b> PXV-${String(h.PhieuXuatID).padStart(5, '0')} &nbsp; <b>Ngày xuất:</b> ${fmtDate(h.NgayXuat)}</p>
      <p class="p-meta"><b>Đơn hàng:</b> ${escapeHtml(h.MaDH || h.MaDon || '')}${h.MaRap ? ` &nbsp; <b>Mã rập:</b> ${escapeHtml(h.MaRap)}` : ''}${h.TenSanPham ? ` &nbsp; <b>Tên SP:</b> ${escapeHtml(h.TenSanPham)}` : ''}</p>
      <p class="p-meta"><b>Chuyền:</b> ${escapeHtml(h.Chuyen || '')} &nbsp; <b>Người nhận:</b> ${escapeHtml(h.NguoiNhan || '')} &nbsp; <b>Mục đích:</b> ${escapeHtml(h.MucDich || '')}</p>
      ${h.GhiChu ? `<p class="p-meta"><b>Ghi chú:</b> ${escapeHtml(h.GhiChu)}</p>` : ''}
      <table style="width:100%;border-collapse:collapse;" border="1" cellpadding="5">
        <thead><tr><th style="width:38px;">STT</th><th>Kiểu</th><th>Mã cây</th><th>Mã vải</th><th>Loại vải</th><th>Màu</th><th>Khổ vải</th><th>KG xuất</th><th>Số mét</th></tr></thead>
        <tbody>${lines.map((r, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(r.KieuVai || 'Chính')}</td><td>${escapeHtml(r.MaCay || '')}</td>
          <td>${escapeHtml(r.MaVai || '')}</td><td>${escapeHtml(r.TenLoaiVai || '')}</td><td>${escapeHtml(r.TenMau || '')}</td>
          <td style="text-align:right;">${r.KhoVaiThucTe != null ? fmtNumber(r.KhoVaiThucTe) : ''}</td>
          <td style="text-align:right;">${fmtNumber(r.KGXuat)}</td>
          <td style="text-align:right;">${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td></tr>`).join('') || '<tr><td colspan="8" style="text-align:center;">(phiếu chưa có dòng nào)</td></tr>'}
          ${/* v8.06: data-tong — ô đầu dòng TỔNG là placeholder TRỐNG (cho thẳng cột STT có sẵn của
               bảng), không phải ô gộp. __laDongDuLieu() chỉ nhận ra ô GỘP Ở VỊ TRÍ ĐẦU, nên dòng này
               lọt lưới và bị đánh STT như một dòng dữ liệu thật. */''}
          <tr data-tong style="font-weight:700;background:#f1f3f4;"><td></td><td colspan="6" style="text-align:right;">TỔNG CỘNG</td>
            <td style="text-align:right;">${fmtNumber(Math.round(tongKg * 100) / 100)}</td>
            <td style="text-align:right;">${tongMet ? fmtNumber(Math.round(tongMet * 100) / 100) : ''}</td></tr>
        </tbody></table>`;
    const modal = openModal(`<h3>Chi tiết phiếu xuất kho vải</h3>
      <div style="max-height:60vh;overflow:auto;">${body}</div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="px1In">🖨️ In phiếu</button>
        <button type="button" class="btn" id="px1Dong">← Quay lại danh sách</button>
      </div>`);
    modal.querySelector('#px1Dong').addEventListener('click', closeModal);
    modal.querySelector('#px1In').addEventListener('click', () => printHtml('Phieu xuat kho vai PXV-' + h.PhieuXuatID, body));
  }

  function coQuyenXuatVai() {
    if (!currentUser) return false;
    if (currentUser.isAdmin) return true;
    const p = (currentUser.permissions || {}).KHOVAI;
    return !!(p && p.canEdit);
  }
  /* v6.18: quyền SỬA / XÓA của chức năng "Ghi nhận tiến độ" (QLSX/tiendo) — dùng cho nút Sửa/Xóa việc đã
     giao ở công đoạn May. Trước đây 2 nút đó khoá cứng theo cờ isAdmin nên cấp quyền trong Ma trận phân
     quyền không có tác dụng; nay ai được cấp Sửa/Xóa chức năng 'tiendo' là làm được (backend gate y hệt). */
  function permTienDo() {
    if (!currentUser) return {};
    const raw = currentUser.isAdmin ? { canView: true, canCreate: true, canEdit: true, canDelete: true } : ((currentUser.permissions || {}).QLSX || {});
    return effectivePerm(currentUser, 'QLSX', 'tiendo', raw) || {};
  }
  function coQuyenSuaTienDo() { return !!permTienDo().canEdit; }
  function coQuyenXoaTienDo() { return !!permTienDo().canDelete; }
  async function xuatKhoTheoChiDinh(maDH) {
    if (!window.ModuleKhoVai || !window.ModuleKhoVai.openXuatFormChoDon) {
      toast('Không mở được màn hình Xuất kho vải (thiếu quyền hoặc chưa tải xong).', 'error');
      return;
    }
    try { closeModal(); } catch (e) { /* không có modal nào đang mở thì bỏ qua */ }
    await switchModule('KHOVAI', 'xuat');
    await window.ModuleKhoVai.openXuatFormChoDon(maDH);
  }

  // v5.54: 1 đơn có NHIỀU bản chỉ định (mỗi bản 1 tên) — danh sách bản + Thêm/Sửa/Xóa/Xem/In từng bản.
  async function openCdvBanList(maDH, perm) {
    const res = await apiGet('/api/qlsx/chidinhvaisx/' + encodeURIComponent(maDH) + '/phieu');
    const { order, phieu } = res.data;
    const rowsHtml = (phieu && phieu.length ? phieu : []).map(p => `<tr>
        <td>${p.TenPhieu ? escapeHtml(p.TenPhieu) : '<i>(không tên)</i>'}</td>
        <td style="text-align:center;">${p.SoDong}</td>
        <td>
          <button class="btn small secondary cdvb-view" data-ten="${escapeHtml(p.TenPhieu)}">Xem</button>
          <button class="btn small secondary cdvb-print" data-ten="${escapeHtml(p.TenPhieu)}">In</button>
          ${perm.canEdit ? `<button class="btn small secondary cdvb-edit" data-ten="${escapeHtml(p.TenPhieu)}">Sửa</button>` : ''}
          ${perm.canDelete ? `<button class="btn small danger cdvb-del" data-ten="${escapeHtml(p.TenPhieu)}">Xóa</button>` : ''}
        </td></tr>`).join('') || '<tr><td colspan="3" class="empty-hint">Chưa có bản chỉ định nào</td></tr>';
    const modal = openModal(`
      <h3>Chỉ định vải SX — ${escapeHtml(order.MaDH)}${order.TenSanPham ? ' · ' + escapeHtml(order.TenSanPham) : ''}${order.MaRap ? ' · Mã rập: ' + escapeHtml(order.MaRap) : ''}</h3>
      <p class="empty-hint">1 đơn có thể có NHIỀU bản chỉ định — đặt tên để phân biệt (vd Áo / Quần / Đợt 1).</p>
      <table><thead><tr><th>Tên bản</th><th>Số dòng</th><th style="width:240px">Thao tác</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="cdvbClose">Đóng</button>
        ${/* v5.69: xuất kho ngay từ đây (chỉ khi đã có ít nhất 1 bản chỉ định) */''}
        ${(phieu && phieu.length && coQuyenXuatVai()) ? '<button type="button" class="btn secondary" id="cdvbXuat">📦 Xuất kho theo chỉ định</button>' : ''}
        ${perm.canEdit ? '<button type="button" class="btn" id="cdvbAdd">+ Thêm chỉ định</button>' : ''}
      </div>`);
    modal.querySelector('#cdvbClose').addEventListener('click', closeModal);
    const xuatBtn = modal.querySelector('#cdvbXuat');
    if (xuatBtn) xuatBtn.addEventListener('click', () => xuatKhoTheoChiDinh(maDH));
    const addBtn = modal.querySelector('#cdvbAdd');
    if (addBtn) addBtn.addEventListener('click', () => openChiDinhVaiSXForm(maDH, '', perm, () => openCdvBanList(maDH, perm)));
    modal.querySelectorAll('.cdvb-edit').forEach(b => b.addEventListener('click', () => openChiDinhVaiSXForm(maDH, b.dataset.ten, perm, () => openCdvBanList(maDH, perm))));
    modal.querySelectorAll('.cdvb-view').forEach(b => b.addEventListener('click', () => openChiDinhVaiSXView(maDH, b.dataset.ten)));
    modal.querySelectorAll('.cdvb-print').forEach(b => b.addEventListener('click', () => printChiDinhVaiSX(maDH, b.dataset.ten)));
    modal.querySelectorAll('.cdvb-del').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Xóa bản chỉ định này?')) return;
      try { await apiDelete('/api/qlsx/chidinhvaisx/' + encodeURIComponent(maDH) + '?ten=' + encodeURIComponent(b.dataset.ten)); toast('Đã xóa bản.', 'success'); openCdvBanList(maDH, perm); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }
  /* v6.43: gợi ý ĐVT cho các ô GÕ TỰ DO ở Ra lệnh SX. Datalist phải nằm một bản duy nhất trong trang
     (id trùng nhau thì trình duyệt chỉ dùng bản đầu), nên gắn thẳng vào <body> và cập nhật nội dung
     mỗi lần gọi. Trả '' để nhúng được vào chuỗi template ngay chỗ dựng dòng. */
  function ensureDlCvDonVi() {
    let el = document.getElementById('dlCvDonVi');
    if (!el) { el = document.createElement('datalist'); el.id = 'dlCvDonVi'; document.body.appendChild(el); }
    el.innerHTML = (dm && dm.donViTinh || []).map(x => `<option value="${escapeHtml(x.TenDonVi)}">`).join('');
    return '';
  }

  /* v6.43: ô Khách hàng ở Ra lệnh SX giờ là CHỮ. Tách ra 2 đường lưu:
       - gõ TRÙNG tên một khách trong danh mục (không phân biệt hoa/thường, bỏ khoảng trắng thừa)
         -> vẫn lưu khóa nối KhachHangID như trước, công nợ và lọc theo khách không đứt liên kết;
       - gõ tên LẠ -> lưu chữ vào cột riêng của lệnh, Danh mục khách hàng KHÔNG bị thêm gì.
     Để ở mức module vì cả form Ra lệnh SX lẫn form Sửa lệnh đều gọi. */
  /* v6.44: ô SỐ ở Ra lệnh SX cho GÕ TỰ DO.
     `type="number"` không khai `step` thì mặc định step=1 -> chặn luôn số lẻ ("1,5" và cả "1.5" đều
     bị báo "hai giá trị hợp lệ gần nhất là 1 và 2"), lại còn không nhận dấu PHẨY thập phân là kiểu gõ
     quen của bàn phím tiếng Việt. Đổi ô sang chữ và tự đọc số ở đây.
     Quy ước Việt Nam: '.' phân cách nghìn, ',' phân cách thập phân -> "1.234,5" = 1234.5.
     Chỉ có MỘT dấu '.' và không có ',' thì hiểu là dấu thập phân (người gõ "1.5" ý là một rưỡi). */
  function soTuDo(v) {
    let s = String(v == null ? '' : v).trim().replace(/\s+/g, '');
    if (!s) return 0;
    if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }

  function tachKhachHang(ten) {
    const t = String(ten || '').trim();
    if (!t) return { khachHangId: null, tenKhachHangTuDo: null };
    const chuan = s => String(s || '').trim().toLowerCase();
    const kh = ((dm && dm.khachHang) || []).find(k => chuan(k.TenKhachHang) === chuan(t));
    return kh
      ? { khachHangId: kh.KhachHangID, tenKhachHangTuDo: null }
      : { khachHangId: null, tenKhachHangTuDo: t };
  }

  /* ================================================================================================
     v7.98 — ĐỊNH LƯỢNG VẢI. BẢN CÔNG THỨC DUY NHẤT.

     Nguyen chốt:  Tổng mét = (Mét sơ đồ + 0.03) × Số lớp × (1 + hao hụt%)
     0.03 là MÉT (3cm đầu bàn mỗi lớp), KHÔNG phải cm — Nguyen đã xác nhận lại "(Mét sơ đồ + 0.03m)".
     Mét sơ đồ = DonHangChiTietSoDo.MetSoDoDai, do công đoạn Kỹ thuật khai. Số lớp nhập tay.

     Trả về CẢ 3 con số (cơ bản / hao hụt / tổng) chứ không chỉ tổng: form hiện đủ 3 để người khai
     nhìn là biết máy hiểu "×2%" theo nghĩa CỘNG THÊM 2%, không phải lấy riêng 2%. Con số hiện ra tự
     nó là bản kiểm chứng công thức — không cần tin lời ai.
     ================================================================================================ */
  const DAU_BAN_MET = 0.03;          // đầu bàn cộng vào chiều dài sơ đồ, mỗi lớp
  const HAO_HUT_MAC_DINH = 2;        // %
  /* Ô rỗng phải ra '' chứ không phải 0 — soTuDo() trả 0 cho ô rỗng (đúng cho ô SL, sai cho ô mà
     "chưa nhập" và "nhập 0" khác nghĩa nhau). Nhận cả dấu phẩy như mọi ô số của form này. */
  function soTuDoHoacRong(el) {
    const s = el ? String(el.value == null ? '' : el.value).trim() : '';
    return s === '' ? '' : soTuDo(s);
  }
  function tinhDinhLuongVai(metSoDo, soLop, phanTramHaoHut) {
    const dai = Number(metSoDo) || 0;
    const lop = Number(soLop) || 0;
    const hhRaw = Number(phanTramHaoHut);
    const hh = Number.isFinite(hhRaw) ? hhRaw : HAO_HUT_MAC_DINH;
    const tron = (x) => Math.round((Number(x) || 0) * 100) / 100;
    const coBan = (dai + DAU_BAN_MET) * lop;
    const haoHut = coBan * hh / 100;
    return { coBan: tron(coBan), haoHut: tron(haoHut), tong: tron(coBan + haoHut), phanTram: hh, hopLe: dai > 0 && lop > 0 };
  }

  async function openChiDinhVaiSXForm(maDH, tenPhieu, perm, onDone) {
    tenPhieu = tenPhieu || '';
    const res = await apiGet('/api/qlsx/chidinhvaisx/' + encodeURIComponent(maDH) + '?ten=' + encodeURIComponent(tenPhieu));
    const { order, rows } = res.data;
    const _rows = rows;
    // v7.98: danh sách sơ đồ của đơn + cờ CSDL đã chạy migration_v699 chưa (chưa thì ẩn dải định lượng).
    const soDoList = Array.isArray(res.data.soDo) ? res.data.soDo : [];
    const coDinhLuong = res.data.coDinhLuong !== false;
    let cdvIdx = 0;
    /* v7.98: ô chọn Kiểu có 3 giá trị. Danh sách này phải khớp KIEU_VAI_HOP_LE ở routes/qlsx.js —
       backend quy giá trị lạ về 'Chính', nên lệch tên ở đây là lặng lẽ mất kiểu khi lưu. */
    const KIEU_VAI = ['Chính', 'Phụ', 'Phối'];
    function kieuOptionsHtml(kieuHienTai) {
      const dangChon = KIEU_VAI.includes(kieuHienTai) ? kieuHienTai : 'Chính';
      return KIEU_VAI.map(k => `<option value="${k}"${k === dangChon ? ' selected' : ''}>${k}</option>`).join('');
    }
    /* Dải "Định lượng" nằm ở DÒNG THỨ HAI trong cùng một [data-cdvrow], không phải thêm cột.
       Lý do: hàng trên đã 7 cột; nhồi thêm 4 ô nhập + 3 số + 1 nút nữa là ô nào cũng bị bóp đến mức
       không đọc được số. Gộp vào cùng data-cdvrow để nút X xóa cả cụm và querySelector('.cdv-*')
       của phần lưu KHÔNG phải đổi một dòng nào. */
    function dinhLuongHtml(r) {
      if (!coDinhLuong) return '';
      if (!soDoList.length) {
        return `<div class="cdv-dl" style="font-size:11px;color:#b06000;padding:4px 0 2px 2px;">
          ⚠️ Đơn này chưa khai sơ đồ ở công đoạn Kỹ thuật (Ghi tiến độ → Kỹ thuật → Sơ đồ) nên chưa tính định lượng được.</div>`;
      }
      const sdChon = r && r.SoDoID != null ? String(r.SoDoID) : '';
      /* v8.02: ô chọn sơ đồ TO LÊN cho dễ nhìn, GIỮ ĐẦY ĐỦ mét sơ đồ + khổ vải như ban đầu.
         Bản v8.02 trước của tôi bóp còn 92px và dồn khổ vải vào tooltip — hiểu sai yêu cầu
         ("ngắn lại" là nói dải định lượng, không phải bóp hẹp ô này). Nay: chữ 13px (bằng ô nhập
         thường, không còn 11px), rộng 300px để nhãn dài nhất vẫn đọc trọn. */
      const opts = soDoList.map((s, i) => {
        const nhan = `SĐ ${i + 1}${s.Kieu === 'Phối' ? ' PHỐI' : (s.Kieu === 'Chính' ? ' THÂN' : '')}: ${s.MetSoDoDai != null ? fmtNumber(s.MetSoDoDai) + ' m' : '(chưa có mét)'}`
          + (s.KhoVaiSoDo != null ? ` · khổ ${fmtNumber(s.KhoVaiSoDo)}` : '')
          + (s.MaRap ? ` · rập ${s.MaRap}` : '');
        return `<option value="${s.ID}"${String(s.ID) === sdChon ? ' selected' : ''}>${escapeHtml(nhan)}</option>`;
      }).join('');
      const soLop = r && r.SoLop != null ? escapeHtml(String(r.SoLop)) : '';
      const hh = r && r.PhanTramHaoHut != null ? escapeHtml(String(r.PhanTramHaoHut)) : String(HAO_HUT_MAC_DINH);
      return `<div class="cdv-dl" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:14px;color:#5f6368;background:#f7f9fc;border:1px dashed #dce3ea;border-radius:4px;padding:4px 6px;margin:2px 0 0;">
        <b style="color:#1a73e8;">Định lượng</b>
        ${/* v8.03: o nay dang GIAN HET CHIEU NGANG va chiem tron mot dong (xem anh Nguyen gui) —
             do quy tac CSS chung dat width:100% cho select, de len inline style thuong.
             Nen phai dat width bang px KEM !important thi moi thang duoc. flex:0 0 auto de flexbox
             khong keo gian lai. 300px du doc tron nhan dai nhat (SD 1: 5.20 m - kho 1.50 - rap ABC). */''}
        <select class="cdv-sodo" title="Sơ đồ do công đoạn Kỹ thuật khai" style="font-size:13px;padding:4px 6px;width:300px !important;flex:0 0 auto;"><option value="">— chọn sơ đồ —</option>${opts}</select>
        <span>×</span><input type="text" inputmode="decimal" class="cdv-solop" placeholder="số lớp" style="width:100px;font-size:11px;padding:4px 8px;" value="${soLop}">
        <span>lớp · hao hụt</span><input type="text" inputmode="decimal" class="cdv-hh" style="width:46px;font-size:14px;padding:4px 8px;" value="${hh}"><span>%</span>
        <span class="cdv-dl-ket" style="margin-left:4px;"></span>
        <button type="button" class="btn small secondary cdv-dl-ap" style="font-size:14px;padding:4px 10px;" title="Ghi TỔNG vào ô &quot;SL yêu cầu (mét)&quot; của dòng này">= Áp dụng</button>
      </div>`;
    }
    function rowHtml(r) {
      const id = ++cdvIdx;
      return `<div data-cdvrow data-idx="${id}" style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px dashed #eee;">
      <div class="form-grid" style="grid-template-columns:110px 1.4fr 1.4fr 1fr .8fr 1fr auto;gap:8px;align-items:end;">
        <div><label>Kiểu</label><select class="cdv-kieu">${kieuOptionsHtml(r && r.Kieu)}</select></div>
        <div><label>Loại vải</label><input class="cdv-lv" list="dlCdvLoaiVai" value="${r ? escapeHtml(r.TenLoaiVai || '') : ''}" placeholder="Gõ tìm / gõ mới" autocomplete="off"></div>
        <div><label>Màu</label><input class="cdv-ms" list="dlCdvMau" value="${r ? escapeHtml(r.TenMau || '') : ''}" placeholder="Gõ tìm / gõ mới" autocomplete="off"></div>
        ${/* v6.44: GÕ TỰ DO cả 3 ô — màn này chỉ ĐƯA RA CHỈ ĐỊNH, chưa ràng buộc vào tồn kho hay
             phép tính nào. Ô số nhận cả dấu phẩy lẫn dấu chấm (soTuDo). */''}
        <div><label>SL yêu cầu</label><input type="text" inputmode="decimal" class="cdv-kg" placeholder="Gõ tự do" value="${r && r.SoKGYeuCau != null ? escapeHtml(String(r.SoKGYeuCau)) : ''}"></div>
        <div><label>Đơn vị</label>${ensureDlCvDonVi()}<input class="cdv-dvt" list="dlCvDonVi" placeholder="Gõ tự do" autocomplete="off" value="${escapeHtml((r && r.DVTVaiYeuCau) || 'Kg')}"></div>
        <div><label>SL yêu cầu (mét)</label><input type="text" inputmode="decimal" class="cdv-met" placeholder="Gõ tự do" value="${r && r.SoMet != null ? escapeHtml(String(r.SoMet)) : ''}"></div>
        <div><button type="button" class="btn small danger cdv-remove">X</button></div>
      </div>
      ${dinhLuongHtml(r)}
      </div>`;
    }
    const modal = openModal(`
      <h3>Chỉ định vải SX — ${escapeHtml(order.MaDH)}${order.TenSanPham ? ' · ' + escapeHtml(order.TenSanPham) : ''}${order.MaRap ? ' · Mã rập: ' + escapeHtml(order.MaRap) : ''}</h3>
      <p class="empty-hint">Loại vải/Màu: <b>gõ để tìm</b> trong danh mục HOẶC <b>gõ tên mới</b> (vải chưa có — chỉ định trước, mua sau; hệ thống tự thêm vào danh mục). Rõ <b>Chính / Phụ / Phối</b> + SL yêu cầu. Độc lập với Ra lệnh SX.
        ${coDinhLuong && soDoList.length ? 'Dải <b>Định lượng</b> dưới mỗi dòng tính hộ số mét: (mét sơ đồ + 0.03) × số lớp, cộng % hao hụt — bấm <b>= Áp dụng</b> mới ghi vào ô mét.' : ''}</p>
      <datalist id="dlCdvLoaiVai">${dm.loaiVai.map(x => `<option value="${escapeHtml(x.TenLoaiVai)}"></option>`).join('')}</datalist>
      <datalist id="dlCdvMau">${dm.mauSac.map(x => `<option value="${escapeHtml(x.TenMau)}"></option>`).join('')}</datalist>
      <div class="form-row"><label>Tên bản chỉ định</label><input id="cdvTen" value="${escapeHtml(tenPhieu)}" placeholder="VD: Áo / Quần / Đợt 1 (để trống nếu chỉ 1 bản)" ${perm.canEdit ? '' : 'disabled'}></div>
      <div id="cdvRows">${(_rows && _rows.length ? _rows.map(rowHtml) : [rowHtml(null)]).join('')}</div>
      ${perm.canEdit ? '<button type="button" class="btn small secondary" id="cdvAdd">+ Thêm dòng</button>' : ''}
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="cdvClose">Đóng</button>
        ${perm.canEdit ? '<button type="button" class="btn" id="cdvSave">💾 Lưu</button>' : ''}
      </div>`);
    function wireRow(rowEl) {
      const rm = rowEl.querySelector('.cdv-remove');
      if (rm) rm.addEventListener('click', () => { if (modal.querySelectorAll('#cdvRows > [data-cdvrow]').length > 1) rowEl.remove(); });
      wireDinhLuong(rowEl);   // v7.98
    }
    /* v7.98 — nối dây dải Định lượng của MỘT dòng.
       Kết quả hiện ngay lúc gõ (3 con số), nhưng CHỈ ghi vào ô mét khi bấm "= Áp dụng": ô mét là ô
       gõ tự do, người khai có quyền tự nhập số khác định lượng (vải tồn, vải ghép đợt...). Tự động
       ghi đè mỗi lần gõ số lớp là xóa mất con số họ vừa nhập tay — im lặng và không lấy lại được. */
    function wireDinhLuong(rowEl) {
      const oSoDo = rowEl.querySelector('.cdv-sodo');
      if (!oSoDo) return;                       // chưa chạy migration, hoặc đơn chưa khai sơ đồ
      const oLop = rowEl.querySelector('.cdv-solop');
      const oHH = rowEl.querySelector('.cdv-hh');
      const oKet = rowEl.querySelector('.cdv-dl-ket');
      const bAp = rowEl.querySelector('.cdv-dl-ap');
      function metCuaSoDoDangChon() {
        const sd = soDoList.find(s => String(s.ID) === String(oSoDo.value));
        return sd ? sd.MetSoDoDai : null;
      }
      function tinh() {
        return tinhDinhLuongVai(metCuaSoDoDangChon(), soTuDo(oLop.value), soTuDo(oHH.value));
      }
      function ve() {
        const met = metCuaSoDoDangChon();
        if (!oSoDo.value) { oKet.innerHTML = '<i>chọn sơ đồ để tính</i>'; return; }
        if (met == null || Number(met) <= 0) {
          oKet.innerHTML = '<span style="color:#b06000;">sơ đồ này chưa khai "Mét sơ đồ dài" ở Kỹ thuật</span>';
          return;
        }
        const k = tinh();
        if (!k.hopLe) { oKet.innerHTML = '<i>nhập số lớp</i>'; return; }
        /* Hiện ĐỦ 3 số: cơ bản → hao hụt → tổng. Người khai đọc một lượt là thấy "×2%" nghĩa là
           cộng thêm 2%, không phải lấy riêng 2%. */
        oKet.innerHTML = `= (${fmtNumber(met)} + ${DAU_BAN_MET}) × ${fmtNumber(soTuDo(oLop.value))}`
          + ` = <b>${fmtNumber(k.coBan)}</b> m &nbsp;+ hao hụt ${k.phanTram}% = <b>${fmtNumber(k.haoHut)}</b> m`
          + ` &nbsp;⇒ <b style="color:#137333;">${fmtNumber(k.tong)} m</b>`;
      }
      [oSoDo, oLop, oHH].forEach(o => { o.addEventListener('input', ve); o.addEventListener('change', ve); });
      if (bAp) bAp.addEventListener('click', () => {
        if (!oSoDo.value) { toast('Chọn sơ đồ trước khi áp dụng.', 'error'); return; }
        const met = metCuaSoDoDangChon();
        if (met == null || Number(met) <= 0) { toast('Sơ đồ đang chọn chưa khai "Mét sơ đồ dài" ở công đoạn Kỹ thuật.', 'error'); return; }
        const k = tinh();
        if (!k.hopLe) { toast('Nhập số lớp (> 0) trước khi áp dụng.', 'error'); return; }
        const oMet = rowEl.querySelector('.cdv-met');
        oMet.value = String(k.tong);
        oMet.style.background = '#e6f4ea';
        setTimeout(() => { oMet.style.background = ''; }, 900);
        toast(`Đã ghi ${fmtNumber(k.tong)} m vào dòng này.`, 'success');
      });
      ve();
    }
    modal.querySelectorAll('#cdvRows > [data-cdvrow]').forEach(wireRow);
    modal.querySelector('#cdvClose').addEventListener('click', closeModal);
    const addBtn = modal.querySelector('#cdvAdd');
    if (addBtn) addBtn.addEventListener('click', () => {
      const box = modal.querySelector('#cdvRows');
      box.insertAdjacentHTML('beforeend', rowHtml(null));
      wireRow(box.lastElementChild);
    });
    const saveBtn = modal.querySelector('#cdvSave');
    if (saveBtn) saveBtn.addEventListener('click', async () => {
      const items = Array.from(modal.querySelectorAll('#cdvRows > [data-cdvrow]')).map(rowEl => {
        return {
          kieu: rowEl.querySelector('.cdv-kieu').value,
          tenLoaiVai: (rowEl.querySelector('.cdv-lv').value || '').trim(),
          tenMau: (rowEl.querySelector('.cdv-ms').value || '').trim(),
          soKG: soTuDo(rowEl.querySelector('.cdv-kg').value),     // v6.44: ô chữ, hiểu cả dấu phẩy
          soMet: soTuDo(rowEl.querySelector('.cdv-met').value),
          dvt: rowEl.querySelector('.cdv-dvt') ? rowEl.querySelector('.cdv-dvt').value : 'Kg',   // v5.53: đơn vị chọn theo list
          /* v7.98: gửi kèm ĐẦU VÀO định lượng để lần sau mở lại tính lại được (backend bỏ qua nếu
             CSDL chưa chạy migration_v699).
             ⚠️ Phải qua soTuDoHoacRong(), KHÔNG gửi thẳng .value: hai ô này gõ tự do như mọi ô số
             khác của form nên "100,5" là hợp lệ, mà Number("100,5") = NaN -> backend ghi NULL và
             số lớp vừa nhập biến mất không một tiếng báo.
             Ô rỗng giữ nguyên '' -> backend ghi NULL, KHÔNG ghi 0: "0 lớp" và "chưa dùng định lượng"
             là hai chuyện khác nhau. */
          soDoId: rowEl.querySelector('.cdv-sodo') ? rowEl.querySelector('.cdv-sodo').value : '',
          soLop: soTuDoHoacRong(rowEl.querySelector('.cdv-solop')),
          phanTramHaoHut: soTuDoHoacRong(rowEl.querySelector('.cdv-hh'))
        };
      });
      const tenMoi = (modal.querySelector('#cdvTen') ? modal.querySelector('#cdvTen').value : '').trim();   // v5.54: tên bản
      try {
        const kq = await apiPut('/api/qlsx/chidinhvaisx/' + encodeURIComponent(maDH), { ten: tenMoi, oldTen: tenPhieu, items });
        toast('Đã lưu chỉ định vải SX.', 'success');
        closeModal();
        /* v7.37 TẦNG 2: backend chẩn đoán ngay các dòng vừa lưu. Dòng nào không ghép được cây vải
           nào trong kho thì hiện lý do LUÔN TẠI ĐÂY — trước đây phải đến lúc lập phiếu xuất mới
           phát hiện, mà form xuất chỉ nói chung "Không tìm thấy cây vải phù hợp".
           KHÔNG chặn lưu: chỉ định trước rồi mua vải sau là nghiệp vụ thật (v5.47.2). */
        if (Array.isArray(kq.canhBao) && kq.canhBao.length) baoCanhBaoChiDinh(maDH, kq.canhBao, perm);
        else if (onDone) onDone(); else render(container, currentUser);
      }
      catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ================================================================================================
     v7.37 TẦNG 2 — POPUP CẢNH BÁO SAU KHI LƯU CHỈ ĐỊNH VẢI SX
     Đã LƯU rồi mới báo (không chặn), vì "chỉ định trước - mua vải sau" là nghiệp vụ thật. Mục đích
     là để người khai biết NGAY dòng nào sẽ không xuất kho được và vì sao, thay vì đến lúc thủ kho
     lập phiếu xuất mới phát hiện.
     Nhãn + lý do do backend gán (utils/chanDoanChiDinhVai.js) — frontend không tự suy diễn lại.
     ================================================================================================ */
  function baoCanhBaoChiDinh(maDH, canhBao, perm) {
    const nang = canhBao.filter(x => NHAN_MAU[x.nhan]);       // LECH-ID / THIEU-ID / CON-MET-KG-0
    const nhe = canhBao.filter(x => !NHAN_MAU[x.nhan]);       // HET-THAT / CHUA-NHAP: không phải lỗi
    const md = openModal(`
      <h3>Đã lưu — nhưng ${canhBao.length} dòng chưa xuất kho được</h3>
      <p class="empty-hint" style="text-align:left;">Chỉ định đã lưu xong. Các dòng dưới đây hiện <b>không ghép được cây vải nào còn hàng</b> trong kho,
        nên khi lập Phiếu xuất kho vải sẽ không thấy cây để chọn.</p>
      ${nang.length ? `<div style="border-left:3px solid #c0392b;padding:8px 10px;margin-bottom:10px;background:#fdf3f2;">
        <b style="color:#c0392b;">Cần xử lý (${nang.length})</b>
        ${nang.map(x => `<div style="margin-top:6px;font-size:13px;">
          <b>${escapeHtml(x.nhan)}</b> · ${escapeHtml(x.kieu || '')} — ${escapeHtml(x.lyDo)}</div>`).join('')}
      </div>` : ''}
      ${nhe.length ? `<div style="border-left:3px solid #bbb;padding:8px 10px;margin-bottom:10px;">
        <b>Chỉ để biết (${nhe.length})</b> — chưa có hàng, không phải lỗi khai báo
        ${nhe.map(x => `<div style="margin-top:6px;font-size:13px;color:#5f6368;">
          <b>${escapeHtml(x.nhan)}</b> · ${escapeHtml(x.kieu || '')} — ${escapeHtml(x.lyDo)}</div>`).join('')}
      </div>` : ''}
      ${nang.some(x => x.nhan === 'LECH-ID') ? `<p class="empty-hint" style="text-align:left;">
        <b>LECH-ID</b> nghĩa là danh mục đang có <b>hai bản ghi trùng tên khác ID</b> — hàng trong kho trỏ bản này,
        chỉ định trỏ bản kia. Bấm <b>🔍 Rà soát dữ liệu</b> ở màn Chỉ định vải SX để xem bản nào đang giữ hàng, rồi gộp lại.</p>` : ''}
      <div class="modal-actions">
        <button type="button" class="btn small secondary" id="btnRSTuCanhBao">🔍 Rà soát dữ liệu</button>
        <button type="button" class="btn secondary" id="btnDongCB">Đóng</button></div>`);
    const dong = () => { closeModal(); render(container, currentUser); };
    md.querySelector('#btnDongCB').addEventListener('click', dong);
    md.querySelector('#btnRSTuCanhBao').addEventListener('click', () => { closeModal(); moRaSoatChiDinh(perm); });
    void maDH;
  }

  // v5.51: bản Xem/In "Chỉ định vải SX" (dùng chung 1 HTML) — cột SL yêu cầu (kg) + (mét).
  function buildChiDinhVaiSXHtml(order, rows, ten) {
    const body = (rows && rows.length ? rows.map((r, i) => `<tr>
        <td>${i + 1}</td><td>${escapeHtml(r.Kieu || 'Chính')}</td>
        <td>${escapeHtml(r.TenLoaiVai || '')}</td><td>${escapeHtml(r.TenMau || '')}</td>
        <td style="text-align:right;">${r.SoKGYeuCau != null ? fmtNumber(r.SoKGYeuCau) + ' (' + escapeHtml(r.DVTVaiYeuCau || 'Kg') + ')' : ''}</td>
        <td style="text-align:right;">${r.SoMet != null ? fmtNumber(r.SoMet) : ''}</td>
      </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;">Chưa có chỉ định</td></tr>');
    return `<h2 style="text-align:center;margin:0 0 4px;">CHỈ ĐỊNH VẢI SẢN XUẤT</h2>
      <p style="text-align:center;margin:0 0 10px;">${fmtNgayThangNam(new Date())}</p>
      <p><b>Mã ĐH:</b> ${escapeHtml(order.MaDH || '')} &nbsp; <b>Sản phẩm:</b> ${escapeHtml(order.TenSanPham || '')} &nbsp; <b>Mã rập:</b> ${escapeHtml(order.MaRap || '')}${ten ? ' &nbsp; <b>Bản:</b> ' + escapeHtml(ten) : ''}</p>
      <table><thead><tr><th>STT</th><th>Kiểu</th><th>Loại vải</th><th>Màu</th><th>SL yêu cầu</th><th>SL yêu cầu (mét)</th></tr></thead>
      <tbody>${body}</tbody></table>`;
  }
  async function openChiDinhVaiSXView(maDH, ten) {
    ten = ten || '';
    const res = await apiGet('/api/qlsx/chidinhvaisx/' + encodeURIComponent(maDH) + '?ten=' + encodeURIComponent(ten));
    const { order, rows } = res.data;
    const modal = openModal(`${buildChiDinhVaiSXHtml(order, rows, ten)}
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="cdvvClose">Đóng</button>
        <button type="button" class="btn" id="cdvvPrint">🖨️ In</button>
      </div>`);
    modal.querySelector('#cdvvClose').addEventListener('click', closeModal);
    modal.querySelector('#cdvvPrint').addEventListener('click', () => printHtml('Chỉ định vải SX - ' + maDH, buildChiDinhVaiSXHtml(order, rows, ten)));
  }
  async function printChiDinhVaiSX(maDH, ten) {
    ten = ten || '';
    const res = await apiGet('/api/qlsx/chidinhvaisx/' + encodeURIComponent(maDH) + '?ten=' + encodeURIComponent(ten));
    const { order, rows } = res.data;
    printHtml('Chỉ định vải SX - ' + maDH, buildChiDinhVaiSXHtml(order, rows, ten));
  }

  /* v11.38 (Nguyen 23/12: "dashboard sản xuất thêm cột ảnh"): ô ảnh nhỏ của lệnh trong hai bảng của Dashboard —
     ảnh đã nằm sẵn trong /api/qlsx/dashboard (d.AnhSanPham) từ v5.42, chỉ chưa vẽ. Bấm ảnh ⇒ xem to (xemAnh dùng
     chung), KHÔNG mở chi tiết lệnh (stopPropagation — cả dòng đang là clickable-row). Ảnh nhỏ qua anhNho() 160px. */
  function anhLenhTd(o) {
    return o.AnhSanPham ? `<img src="${escapeHtml(anhNho(o.AnhSanPham, 160))}" class="act-anh-lenh" data-anh="${escapeHtml(o.AnhSanPham)}" alt="" loading="lazy" style="width:40px;height:40px;object-fit:cover;border-radius:4px;cursor:zoom-in;display:block;">` : '';
  }
  function ganXemAnhLenh(goc) {
    goc.querySelectorAll('.act-anh-lenh').forEach(im => im.addEventListener('click', (e) => { e.stopPropagation(); xemAnh(im.dataset.anh, im.closest('tr') ? im.closest('tr').dataset.madh : ''); }));
  }
  async function renderDashboard(perm) {
    const body = document.getElementById('qBody');
    const res = await apiGet('/api/qlsx/dashboard');
    const d = res.data;
    // v5.5: "orders" (toan bo don hang, khong loc) da co san trong response tu truoc nhung frontend
    // chua tung dung - dung lai NGAY DAY de loc phia trinh duyet cho cac the/so co the bam (trang
    // thai, cong doan, nha gia cong/in) MA KHONG can goi them API nao (yeu cau v5.5: cac bao cao/the
    // deu bam vao xem chi tiet duoc).
    const allOrders = d.orders || [];
    const inProgressOrders = d.ordersInProgress || [];
    body.innerHTML = `
      <div class="stat-row">
        <div class="stat-box act-stat" data-status="" style="cursor:pointer;"><div class="num">${d.total}</div><div class="label">Tổng đơn hàng</div></div>
        <div class="stat-box green act-stat" data-status="Hoàn thành" style="cursor:pointer;"><div class="num">${d.completed}</div><div class="label">Hoàn thành</div></div>
        <div class="stat-box purple act-stat" data-status="Đang sản xuất" style="cursor:pointer;"><div class="num">${d.inProgress}</div><div class="label">Đang sản xuất</div></div>
        <div class="stat-box orange act-stat" data-status="Chưa bắt đầu" style="cursor:pointer;"><div class="num">${d.notStarted}</div><div class="label">Chưa bắt đầu</div></div>
        ${/* v6.50: đếm sống theo ngày giao (data-han), không theo cột TrangThai — xem ghi chú ở
             routes/qlsx.js. Thêm ô "Sắp đến hạn" cho khớp danh sách lệnh SX. */''}
        <div class="stat-box red act-stat" data-han="qua" style="cursor:pointer;"><div class="num">${d.overdue}</div><div class="label">Trễ hạn</div></div>
        <div class="stat-box orange act-stat" data-han="sap" style="cursor:pointer;"><div class="num">${d.soonDue || 0}</div><div class="label">Sắp đến hạn (≤5 ngày)</div></div>
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Đơn hàng đang sản xuất</h3>
        <p style="font-size:12px;color:#5f6368;margin-top:-6px;">Bấm vào 1 dòng để xem chi tiết đơn hàng.</p>
        <div style="max-height:360px;overflow-y:auto;">
        <table><thead><tr><th>Mã ĐH</th><th style="width:48px;">Ảnh</th><th>Sản phẩm</th><th>Khách hàng</th><th>Công đoạn hiện tại</th><th>%</th><th>Ngày giao dự kiến</th><th>Trạng thái</th></tr></thead>
        <tbody>${inProgressOrders.map(o => `<tr class="clickable-row" data-madh="${o.MaDH}" style="cursor:pointer;">
          <td>${escapeHtml(o.MaDH)}</td><td>${anhLenhTd(o)}</td><td>${escapeHtml(o.TenSanPham)}</td><td>${escapeHtml(o.TenKhachHang || '')}</td>
          <td>${escapeHtml(o.TenCongDoan || '')}</td><td>${o.PhanTramHoanThanh}%</td><td>${fmtDate(o.NgayGiaoDuKien)}</td>
          <td>${statusWithStage(o.TrangThai, o.TenCongDoan, o.TenNhaGiaCong, o.MaCongDoan)}</td>
        </tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Không có đơn hàng đang sản xuất</td></tr>'}</tbody></table>
        </div>
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Số đơn theo công đoạn hiện tại</h3>
        <p style="font-size:12px;color:#5f6368;margin-top:-6px;">Bấm vào 1 số để xem danh sách đơn hàng.</p>
        <table><thead><tr>${d.stages.map(s => `<th>${escapeHtml(s)}</th>`).join('')}</tr></thead>
        <tbody><tr>${d.stages.map(s => `<td class="act-stage" data-stage="${escapeHtml(s)}" style="cursor:pointer;text-decoration:underline;">${d.stageCounts[s] || 0}</td>`).join('')}</tr></tbody></table>
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Báo cáo Nhà gia công</h3>
        <p style="font-size:12px;color:#5f6368;margin-top:-6px;">Bấm vào 1 dòng để xem danh sách đơn hàng. "Số ngày xử lý TB" chỉ tính được khi đã nhập cả Ngày giao lẫn Ngày nhận (Giao/nhận nhà gia công).</p>
        ${vendorTable(d.reportGiaCong, 'GiaCong')}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">Báo cáo Nhà in / thêu</h3>
        ${vendorTable(d.reportIn, 'InTheu')}
      </div>
      ${perm.canEdit ? '<div class="toolbar"><button class="btn secondary" id="btnCheckOverdue">🔔 Kiểm tra & gửi cảnh báo trễ hạn ngay</button></div>' : ''}`;
    // v5.39b: nut "gui canh bao tre han ngay" = hanh dong gui email -> chi user co quyen Sua moi thay.
    const btnCheckOverdue = document.getElementById('btnCheckOverdue');
    if (btnCheckOverdue) btnCheckOverdue.addEventListener('click', async () => {
      try { const r = await apiPost('/api/qlsx/canhbao/chay-ngay', {}); toast(`Đã kiểm tra. Trễ hạn: ${r.data.overdue}, sắp đến hạn: ${r.data.soon}.`, 'success'); }
      catch (err) { toast(err.message, 'error'); }
    });
    // v5.2: click 1 dong trong bang "Dang san xuat" de xem chi tiet don hang (yeu cau v5.2 muc 1).
    body.querySelectorAll('tr.clickable-row').forEach(tr => tr.addEventListener('click', () => openOrderDetail(tr.dataset.madh)));
    ganXemAnhLenh(body);   // v11.38
    /* v9.05: ô tìm cho 3 bảng của Dashboard (Đơn hàng đang SX, Nhà gia công, Nhà in thêu).
       Lọc bằng ẩn/hiện dòng nên sự kiện click mở chi tiết vừa gắn ở trên vẫn còn nguyên. */
    themOTimTuDong(body);
    // v5.5: click 1 the trang thai -> loc allOrders (khong goi API moi) roi hien popup danh sach (yeu
    // cau v5.5: "Click vao trang thai chi hien thi cac lenh san xuat dang o trang thai do"). The "Tong
    // don hang" (data-status rong) hien TOAN BO, khong loc gi.
    /* v6.50: 2 ô "Trễ hạn"/"Sắp đến hạn" lọc theo NhomHan (backend tính sống từ ngày giao), không
       theo TrangThai — vì không có chỗ nào ghi TrangThai='Trễ hạn' vào CSDL, lọc theo nó ra rỗng. */
    body.querySelectorAll('.act-stat').forEach(el => el.addEventListener('click', () => {
      const status = el.dataset.status;
      const han = el.dataset.han;
      const filtered = han ? allOrders.filter(o => o.NhomHan === han)
        : (status ? allOrders.filter(o => o.TrangThai === status) : allOrders);
      showOrderListPopup(filtered, el.querySelector('.label').textContent);
    }));
    // v5.5: click 1 so trong bang "So don theo cong doan" -> loc theo dung cong doan do.
    body.querySelectorAll('.act-stage').forEach(el => el.addEventListener('click', () => {
      const stage = el.dataset.stage;
      showOrderListPopup(allOrders.filter(o => o.TenCongDoan === stage), 'Công đoạn: ' + stage);
    }));
    // v5.5: click 1 dong trong bao cao Nha gia cong/Nha in -> loc theo dung ten do (field phan biet
    // loc theo TenNhaGiaCong hay TenNhaIn, xem vendorTable).
    body.querySelectorAll('.act-vendor-row').forEach(tr => tr.addEventListener('click', () => {
      const field = tr.dataset.field, ten = tr.dataset.ten;
      const filtered = allOrders.filter(o => (field === 'GiaCong' ? o.TenNhaGiaCong : o.TenNhaIn) === ten);
      showOrderListPopup(filtered, ten);
    }));
  }

  // v5.5: popup dung chung cho moi cach loc tren Dashboard (trang thai/cong doan/nha gia cong) - dung
  // lai du lieu DA fetch (khong goi API rieng), bam 1 dong mo tiep Chi tiet don hang nhu bang chinh.
  function showOrderListPopup(rows, title) {
    const html = `<h3>${escapeHtml(title)} (${rows.length})</h3>
      <div style="max-height:60vh;overflow-y:auto;">
      <table><thead><tr><th>Mã ĐH</th><th style="width:48px;">Ảnh</th><th>Sản phẩm</th><th>Khách hàng</th><th>Công đoạn</th><th>%</th><th>Ngày giao dự kiến</th><th>Trạng thái</th></tr></thead>
      <tbody>${rows.map(o => `<tr class="clickable-row" data-madh="${o.MaDH}" style="cursor:pointer;">
        <td>${escapeHtml(o.MaDH)}</td><td>${anhLenhTd(o)}</td><td>${escapeHtml(o.TenSanPham)}</td><td>${escapeHtml(o.TenKhachHang || '')}</td>
        <td>${escapeHtml(o.TenCongDoan || '')}</td><td>${o.PhanTramHoanThanh}%</td><td>${fmtDate(o.NgayGiaoDuKien)}</td>
        <td>${statusWithStage(o.TrangThai, o.TenCongDoan, o.TenNhaGiaCong, o.MaCongDoan)}</td>
      </tr>`).join('') || '<tr><td colspan="8" class="empty-hint">Không có đơn hàng nào</td></tr>'}</tbody></table>
      </div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="btnClosePopupList">Đóng</button></div>`;
    const modal = openModal(html);
    modal.querySelector('#btnClosePopupList').addEventListener('click', closeModal);
    modal.querySelectorAll('tr.clickable-row').forEach(tr => tr.addEventListener('click', () => openOrderDetail(tr.dataset.madh)));
    ganXemAnhLenh(modal);   // v11.38
  }

  // v5.2: modal "xem chi tiet don hang" tu Dashboard - tai su dung dung du lieu cua phieu bao cao
  // (GET /orders/:maDH/print) nhung hien ngay trong app (khong mo cua so in moi).
  async function openOrderDetail(maDH) {
    const res = await apiGet(`/api/qlsx/orders/${maDH}/print`);
    const { order, logs, baoCaoNangSuat, vaiXuat } = res.data;
    const ns = baoCaoNangSuat || { slYeuCauCat: 0, slCatThucTe: 0, slNhapKhoThucTe: 0 };
    const vx = vaiXuat || { chiTiet: [], tongKG: 0 };
    const html = `
      <h3>Chi tiết đơn hàng — ${escapeHtml(maDH)}</h3>
      <table><tbody>
        <tr><td style="width:35%"><b>Sản phẩm:</b> ${escapeHtml(order.TenSanPham)}</td><td><b>Khách hàng:</b> ${escapeHtml(order.TenKhachHang || '')}</td></tr>
        <tr><td><b>Ngày giao dự kiến:</b> ${fmtDate(order.NgayGiaoDuKien)}</td><td><b>Tổng SL:</b> ${fmtNumber(order.TongSoLuong)}</td></tr>
        <tr><td><b>Công đoạn hiện tại:</b> ${escapeHtml(order.TenCongDoan || '')}</td><td><b>Trạng thái:</b> ${statusWithStage(order.TrangThai, order.TenCongDoan, order.TenNhaGiaCong, order.MaCongDoan)} (${order.PhanTramHoanThanh}%)</td></tr>
      </tbody></table>
      <h4>Báo cáo năng suất Cắt / Nhập kho</h4>
      ${/* v7.84: data-nostt — bảng năng suất chỉ có ĐÚNG MỘT dòng số, không phải danh sách. */''}
      <table data-nostt><thead><tr><th>SL yêu cầu cắt</th><th>SL cắt thực tế</th><th>SL nhập kho thực tế</th></tr></thead>
      <tbody><tr><td>${fmtNumber(ns.slYeuCauCat)}</td><td>${fmtNumber(ns.slCatThucTe)}</td><td>${ns.slNhapKhoThucTe > 0 ? fmtNumber(ns.slNhapKhoThucTe) : 'Chưa nhập kho'}</td></tr></tbody></table>
      <h4>Xuất vải kèm đơn hàng (tổng ${fmtNumber(vx.tongKG)} KG)</h4>
      <table><thead><tr><th style="width:38px;">STT</th><th>Ngày xuất</th><th>Mã cây</th><th>Loại vải</th><th>Màu</th><th>KG xuất</th></tr></thead>
      <tbody>${vx.chiTiet.map((v, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${fmtDate(v.NgayXuat)}</td><td>${escapeHtml(v.MaCay)}</td><td>${escapeHtml(v.TenLoaiVai)}</td><td>${escapeHtml(v.TenMau)}</td><td>${fmtNumber(v.KGXuat)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-hint">Chưa xuất vải nào</td></tr>'}</tbody></table>
      <h4>Lịch sử cập nhật tiến độ</h4>
      <table><thead><tr><th style="width:38px;">STT</th><th>Ngày giờ cập nhật</th><th>Công đoạn</th><th>Người cập nhật</th><th>Chi tiết màu</th><th>Ghi chú</th></tr></thead>
      <tbody>${logs.map((l, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${fmtDateTime(l.ThoiGianNhap)}</td><td>${escapeHtml(l.TenCongDoan)}</td><td>${escapeHtml(l.NguoiCapNhat)}</td>
        <td>${l.chiTietMau.map(c => `${escapeHtml(c.TenMau)}: ${c.SoLuongLuyKe}`).join(', ')}</td><td>${escapeHtml(l.GhiChu || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-hint">Chưa có lịch sử cập nhật</td></tr>'}</tbody></table>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnCancel">Đóng</button>
        <button type="button" class="btn" id="btnPrintFromDetail">🖨️ In phiếu</button>
      </div>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    modal.querySelector('#btnPrintFromDetail').addEventListener('click', () => openPrint(maDH));
  }

  // v5.5: them param "field" ('GiaCong'/'InTheu') + data-ten de Dashboard biet loc theo TenNhaGiaCong
  // hay TenNhaIn khi bam vao 1 dong (xem renderDashboard). "Số ngày xử lý TB" khong phai loi/chua lam
  // - da tinh dung tu DATEDIFF (schema.sql, cot computed SoNgayGC/SoNgayIn) NHUNG chi co gia tri khi
  // ca Ngay giao LAN Ngay nhan cua nha gia cong/in do da duoc nhap (qua "Giao/nhan nha gia cong") -
  // doi chu "-" mo ho sang "Chưa đủ dữ liệu" de ro nguyen nhan hon, khong phai sua loi tinh toan.
  function vendorTable(rows, field) {
    if (!rows.length) return '<div class="empty-hint">Chưa có dữ liệu</div>';
    return `<table><thead><tr><th>Tên</th><th>Tổng đơn</th><th>Hoàn thành</th><th>Đang giữ</th><th>Số ngày xử lý TB</th></tr></thead>
      <tbody>${rows.map(r => `<tr class="act-vendor-row" data-field="${field}" data-ten="${escapeHtml(r.ten)}" style="cursor:pointer;">
        <td>${escapeHtml(r.ten)}</td><td>${r.tongDon}</td><td>${r.hoanThanh}</td><td>${r.dangGiu}</td>
        <td>${r.ngayTB != null ? r.ngayTB : '<span style="color:#9aa0a6;">Chưa đủ dữ liệu</span>'}</td></tr>`).join('')}</tbody></table>`;
  }

  // v5.2: doi ten "Danh sach don hang" -> "Danh sach lenh san xuat". Bo nut "Giao vai SX" rieng (nay la
  // 1 cong doan trong Ghi tien do, xem renderStageFields). Them Sua/Xoa theo phan quyen; o muc thao
  // tac CHI hien nut ung voi quyen thuc te cua user (yeu cau v5.2 muc 3d: "chi hien quyen cua user do
  // duoc giao") - Ghi tien do/Giao nhan NCC/Sua can canEdit, Xoa can canDelete, In luon hien (chi xem).
  // v5.6: nhan them "permTiendo" (chuc nang QLSX.'tiendo' - xem migration_v56.sql) RIENG voi "perm"
  // (chuc nang QLSX.'orders') - "Ghi tiến độ"/"Giao/nhận nhà gia công" gate theo permTiendo.canEdit,
  // "Sửa"/"Xóa" lenh van gate theo perm (khong doi). Truoc day ca 2 nhom deu dung chung 1 "perm" nen
  // tach quyen o backend khong the phan anh len UI (nguoi chi duoc giao 'tiendo' se KHONG thay nut nao).
  /* v6.48: CẢNH BÁO DEADLINE trên danh sách lệnh SX.
       còn ≤ 5 ngày tới Ngày giao -> nền VÀNG
       đã quá Ngày giao          -> nền ĐỎ
     Lệnh đã Hoàn thành / Đã hủy thì KHÔNG tô: đơn giao xong đúng hạn mà vẫn đỏ thì bảng đỏ quạch,
     nhìn mãi thành quen rồi bỏ qua luôn cả lệnh đang trễ thật.
     So sánh theo NGÀY (cắt giờ về 0) — để nguyên giờ thì lệnh giao hôm nay lúc 0h00 bị tính là quá hạn. */
  function tinhDeadline(o) {
    const tt = String(o.TrangThai || '').toLowerCase();
    if (tt.includes('hoàn thành') || tt.includes('hủy')) return null;
    if (!o.NgayGiaoDuKien) return null;
    const d = new Date(o.NgayGiaoDuKien);
    if (isNaN(d)) return null;
    d.setHours(0, 0, 0, 0);
    const homNay = new Date(); homNay.setHours(0, 0, 0, 0);
    const con = Math.round((d - homNay) / 86400000);
    if (con < 0) return { nen: '#fdecea', chu: '#c0392b', nhan: `Quá hạn ${-con} ngày` };
    if (con <= 5) return { nen: '#fff8e1', chu: '#a06800', nhan: con === 0 ? 'Đến hạn hôm nay' : `Còn ${con} ngày` };
    return null;
  }

  /* v10.95 — DẤU NGĂN GIỮA CÁC TRƯỜNG TRONG CHUỖI TÌM.
     Dùng SOH (U+0001) vì nó KHÔNG THỂ xuất hiện trong dữ liệu người dùng gõ vào, nên từ khoá tìm
     không bao giờ vắt qua hai trường (gõ "thunxanh" không khớp "Áo thun" + "Xanh" nằm liền nhau).
     Dựng bằng String.fromCharCode chứ KHÔNG gõ thẳng ký tự điều khiển vào mã nguồn (CLAUDE.md §2):
     ký tự thô biến mất LẶNG LẼ khi file đi qua trình soạn thảo khác hoặc bị chuẩn hoá — lúc đó
     các trường dính liền nhau, tìm kiếm đổi hành vi mà không ai biết vì sao.
     boDau() giữ nguyên ký tự này (chỉ lọc 0x300-0x36f; trim() không cắt U+0001). */
  const NGAN = ' ' + String.fromCharCode(1) + ' ';

  /* ================================================================================================
     v7.92 — TÌM KIẾM TOÀN DANH SÁCH LỆNH SX
     Nguyen: "Danh sách lệnh sản xuất thêm chức năng tìm kiếm, gõ ký tự bất kỳ tìm kiếm trong toàn bộ
     danh sách bất kể cột nào".

     ⚠️ KHÔNG dùng `tr.textContent` (cách của wireTableSearch) cho bảng NÀY. Cột Thao tác của nó chứa
     6 nút chữ — "Ghi tiến độ / In lệnh SX / In phiếu / In tài liệu KT / Sửa / Xóa" — nên gõ "in",
     "s", "o"... là KHỚP HẾT MỌI DÒNG, tìm kiếm thành vô dụng. Cột STT cũng vậy: gõ "1" ra gần hết
     bảng. Vì thế dựng sẵn chuỗi tìm từ ĐÚNG CÁC TRƯỜNG DỮ LIỆU của lệnh, cất vào `data-tim`.
     Nhớ: thêm cột hiển thị mới thì thêm luôn trường tương ứng vào đây. */
  function chuoiTim(o) {
    return boDau([
      o.MaDH, o.TenSanPham, o.MaRap, o.TenKhachHang,
      o.TongSoLuong, fmtNumber(o.TongSoLuong),
      fmtDate(o.NgayDat), fmtDate(o.NgayGiaoDuKien),
      // v8.54: gõ tên nhà gia công / nhà in thêu là ra đúng lệnh đang nằm ở đó — đúng cái cột
      // "Công đoạn" vừa hiện thêm (noiGiuHang). Thiếu dòng này là nhìn thấy mà tìm không ra.
      o.TenCongDoan, o.TenNhaGiaCong, o.TenNhaGiaCongDaChon, o.TenNhaInTheuDaChon,
      fmtDate(o.NgayGiaoGCTienDo), fmtDate(o.NgayGiaoITTienDo),   // v8.57: ngày giao cũng tìm được
      o.PhanTramHoanThanh + '%', o.TrangThai,
      o.SoPhieuNhapKho, fmtDate(o.NgayNhapKho)
    ].filter(x => x != null && x !== '').join(NGAN));
  }

  /* v8.48 — LỆNH ĐANG Ở KHO NHẬP MÀ CHƯA ĐỦ SỐ LƯỢNG: ghi ngay dưới Trạng thái đã nhập được bao
     nhiêu, tách RI CHẴN và CÁI LẺ ("Đã nhập 40 Ri 5 Cái").
     v8.53: số đã nhập lưu là TỔNG CÁI; backend tách sẵn ra Ri (chia nguyên cho hệ số) và lẻ (phần
     dư) — xem slKhoNhapTheoDon(). Viết giống hệt cách form Kho nhập đang viết: "43 Ri (215 cái) +
     3 cái lẻ", để hai màn hình đọc lên cùng một câu.
     Ba trường hợp KHÔNG hiện gì: không ở công đoạn Kho nhập / đã nhập đủ (≥ tổng SL) / chưa nhập
     được gì (0 — lúc đó chữ "Kho nhập" ở trạng thái đã nói đủ, thêm "Đã nhập 0" chỉ tổ rối). */
  function ghiChuKhoNhap(o) {
    if (o.MaCongDoan !== 'KN') return '';
    const daNhap = Number(o.SLKhoNhapCai) || 0;
    const can = Number(o.TongSoLuong) || 0;
    if (daNhap <= 0) return '';
    if (can > 0 && daNhap >= can) return '';
    const ri = Number(o.SLKhoNhapRi) || 0;
    const le = Number(o.SLKhoNhapLe) || 0;
    const so = ri > 0
      ? `${fmtNumber(ri)} Ri (${fmtNumber(daNhap - le)} cái)${le > 0 ? ' + ' + fmtNumber(le) + ' cái lẻ' : ''}`
      : `${fmtNumber(daNhap)} cái`;
    return `<div style="font-size:11px;color:#a06800;" title="Đã ghi nhận ${fmtNumber(daNhap)} cái / cần ${fmtNumber(can)} cái">Đã nhập ${so}</div>`;
  }

  /* v8.54 — CỘT "CÔNG ĐOẠN" GHI KÈM NƠI ĐANG GIỮ HÀNG.
     Yêu cầu Nguyen: lệnh đang ở Nhận nhà gia công / Nhận nhà in thêu thì ghi rõ nhà nào —
       "Nhận nhà gia công - Phương Quốc Oai"   ·   "Nhận nhà in thêu - Đông Đại Tự"
     và nếu lệnh có tích "Nhà làm" thì ghi "May" (phần đó làm nội bộ, không có nhà ngoài nào).

     Tên nhà lấy từ TenNhaGiaCongDaChon / TenNhaInTheuDaChon (backend gộp sẵn từ
     DonHangChiTietNhaGiaCong / DonHangNhaInTheu) — KHÔNG dùng o.TenNhaGiaCong, vì cột nguồn của nó
     (DonHangSanXuat.NhaGiaCongID) đã "mồ côi" từ v5.24, không nơi nào ghi vào nữa.

     Áp cho CẢ cặp Giao (GC/GIT) lẫn Nhận (NGC/NIT): đơn đang ở bước Giao mà không biết giao cho ai
     thì cột này vẫn vô dụng đúng như trước. Đơn tích CẢ "Nhà làm" lẫn "Giao gia công" (chia đôi
     một phần nội bộ một phần thuê ngoài — v5.24 cho phép) hiện cả hai, ngăn bằng " · ".

     v8.56 (Nguyen): phần TÊN NƠI GIỮ HÀNG tô XANH NƯỚC BIỂN để tách khỏi tên công đoạn.
     ⚠️ Vì thế hàm này TRẢ VỀ HTML, không phải chữ thuần — nơi gọi phải nhúng THẲNG, và tự
     escapeHtml() riêng phần TenCongDoan. Bọc cả cụm qua escapeHtml() là hiện ra nguyên thẻ span.
     Tên nhà vẫn được escape BÊN TRONG hàm này, không có đường nào lọt HTML từ danh mục ra. */
  function noiGiuHang(o) {
    const ma = o.MaCongDoan;
    const phan = [];
    let ngayGiao = null;
    if (ma === 'GC' || ma === 'NGC') {
      if (o.DaGiaoNhaLam) phan.push('May');
      // v10.68: kênh 3 cũng là hàng đang ở nhà gia công ⇒ tên nhà hiện cho CẢ hai kênh thuê ngoài.
      if ((o.DaGiaoGiaCong || o.DaGiaoGiaCongDongGoi) && o.TenNhaGiaCongDaChon) phan.push(o.TenNhaGiaCongDaChon);
      // v10.68: lệnh giao gia công ĐÓNG GÓI — nhận xong vào thẳng Kho nhập, kho nhìn là biết.
      if (o.DaGiaoGiaCongDongGoi) phan.push('đóng gói');
      /* Đơn cũ (trước v5.24) chưa có 2 cờ này: vẫn hiện tên nhà nếu đã chọn, còn hơn bỏ trống. */
      if (!phan.length && o.TenNhaGiaCongDaChon) phan.push(o.TenNhaGiaCongDaChon);
      ngayGiao = o.NgayGiaoGCTienDo;
    } else if (ma === 'GIT' || ma === 'NIT') {
      if (o.TenNhaInTheuDaChon) phan.push(o.TenNhaInTheuDaChon);
      ngayGiao = o.NgayGiaoITTienDo;
    }
    if (!phan.length) return '';
    /* v8.57: ngày giao = ngày GHI TIẾN ĐỘ của công đoạn Giao tương ứng (backend trả sẵn). Chưa ghi
       tiến độ bước Giao thì KHÔNG hiện gì — không bịa ngày, cũng không ghi "—" cho rối. */
    const ngay = ngayGiao ? ` · giao ${fmtDate(ngayGiao)}` : '';
    return ` - <span style="color:#0d47a1;font-weight:600;">${escapeHtml(phan.join(' · ') + ngay)}</span>`;
  }

  /* ================================================================================================
     🔴 v10.84 — GÁN ĐƠN VỊ TÍNH (Bộ / Cái) HÀNG LOẠT CHO LỆNH CŨ

     Nguyen 11/12/2026: *"làm cái chọn hoặc căn cứ theo tên lệnh. bộ = bộ. áo, quần = cái."*

     Ô "Đơn vị tính" của lệnh chỉ có từ v10.72 và bắt buộc từ v10.74 ⇒ lệnh ra trước đó để trống,
     giá thành coi là 'Cái' ⇒ lệnh thật ra là BỘ bị tính thiếu chi phí chung. Đây là màn khai bù.

     🔴 CỐ Ý KHÔNG TỰ GHI. Gợi ý chỉ ĐIỀN SẴN vào ô chọn; người dùng nhìn, sửa, tích, rồi mới bấm Lưu.
     Backfill ngầm theo tên sản phẩm là sửa dữ liệu thật bằng một phép đoán chuỗi — xem v10.83 trong
     TRIEN_KHAI (đã thử suy đơn vị tự động và phải gỡ bỏ).

     Gợi ý do MÁY CHỦ tính (`GoiY` trong API), màn hình không tự đoán lần hai: hai nơi đoán theo hai
     bộ từ khoá là cùng một lệnh ra hai kết quả (CLAUDE.md §0.2). */
  async function moGanDonViTinhHangLoat(sauKhiLuu) {
    let d = null;
    const docDS = async (chuaKhai, tim) => {
      const q = '?chuaKhai=' + (chuaKhai ? '1' : '0') + (tim ? '&tim=' + encodeURIComponent(tim) : '');
      return (await apiGet('/api/qlsx/donvitinh-hangloat' + q)).data || {};
    };
    try { d = await docDS(true, ''); }
    catch (e) { alert('Không đọc được danh sách lệnh: ' + (e.message || e)); return; }
    if (!d.coCot) {
      alert('Máy chủ chưa có cột DonHangSanXuat.DonViTinh.\n\nChạy: sqlcmd -S . -d QLNoiBo -i database\\migration_v928.sql');
      return;
    }
    /* Danh mục ĐVT đọc không được thì vẫn phải dùng được — phao Bộ/Cái, đúng hai giá trị anh nêu. */
    const dsDonVi = (Array.isArray(d.dsDonVi) && d.dsDonVi.length) ? d.dsDonVi : ['Bộ', 'Cái'];
    const m = openModal(`<h3 style="margin:0 0 6px;">⚖️ Gán đơn vị tính (Bộ / Cái) cho lệnh cũ</h3>
      <div class="empty-hint" style="text-align:left;margin:0 0 8px;">
        Lệnh ra trước bản v10.72 chưa có ô này nên giá thành đang coi là <b>Cái</b>.
        Lệnh thật là <b>Bộ</b> thì chi phí chung đang tính thiếu một nửa.
        Nút <b>Điền gợi ý theo tên</b> chỉ <i>điền sẵn</i> — <b>bấm Lưu mới ghi</b>.
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 8px;">
        <input type="text" id="dvtTim" placeholder="🔍 Tìm mã lệnh / tên sản phẩm..." autocomplete="off" style="min-width:240px;flex:1;max-width:360px;">
        <label style="font-size:13px;"><input type="checkbox" id="dvtCaDaKhai"> Hiện cả lệnh ĐÃ khai</label>
        <button class="btn small secondary" id="dvtGoiY">✨ Điền gợi ý theo tên</button>
        <button class="btn small secondary" id="dvtBoChon">Bỏ chọn hết</button>
      </div>
      <div id="dvtBang" style="max-height:52vh;overflow:auto;border:1px solid #e0e0e0;border-radius:4px;"></div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:10px;">
        <button class="btn" id="dvtLuu">💾 Lưu</button>
        <button class="btn secondary" id="dvtDong">Đóng</button>
        <span id="dvtTrangThai" style="color:#5f6368;font-size:13px;"></span>
      </div>`);
    const oBang = m.querySelector('#dvtBang');
    const oTim = m.querySelector('#dvtTim');
    const oCa = m.querySelector('#dvtCaDaKhai');
    const oTrangThai = m.querySelector('#dvtTrangThai');

    const optionsHtml = (dangChon) => {
      const ds = dsDonVi.slice();
      if (dangChon && ds.indexOf(dangChon) < 0) ds.push(dangChon);
      return '<option value="">— chưa chọn —</option>' +
        ds.map(x => `<option value="${escapeHtml(x)}"${x === dangChon ? ' selected' : ''}>${escapeHtml(x)}</option>`).join('');
    };
    const ve = (rows) => {
      if (!rows.length) {
        oBang.innerHTML = '<div class="empty-hint" style="padding:12px;">Không còn lệnh nào trống đơn vị tính. 👍</div>';
        return;
      }
      oBang.innerHTML = `<table style="margin:0;"><thead><tr>
          <th style="width:34px"><input type="checkbox" id="dvtTatCa" title="Chọn/bỏ tất cả dòng đang hiện"></th>
          <th>Mã lệnh</th><th>Tên sản phẩm</th><th style="width:96px">Ngày ra lệnh</th>
          <th style="width:92px">ĐVT hiện tại</th><th style="width:150px">Gán thành</th></tr></thead>
        <tbody>${rows.map(r => `<tr data-id="${r.DonHangID}">
          <td><input type="checkbox" class="dvtTick"></td>
          <td>${escapeHtml(r.MaDH)}</td>
          <td>${escapeHtml(r.TenSanPham)}</td>
          <td>${fmtDate(r.NgayDat)}</td>
          <td>${r.DonViTinh ? escapeHtml(r.DonViTinh) : '<span style="color:#b06000;">(trống)</span>'}</td>
          <td><select class="dvtChon" data-goiy="${escapeHtml(r.GoiY || '')}" style="width:100%;">${optionsHtml(r.DonViTinh || '')}</select></td>
        </tr>`).join('')}</tbody></table>`;
      /* Chọn đơn vị xong thì tự tích luôn — không ai chọn rồi lại muốn bỏ dòng đó ra. */
      oBang.querySelectorAll('.dvtChon').forEach(s => s.addEventListener('change', () => {
        const tr = s.closest('tr'); const tick = tr && tr.querySelector('.dvtTick');
        if (tick) tick.checked = !!s.value;
        demLai();
      }));
      oBang.querySelectorAll('.dvtTick').forEach(c => c.addEventListener('change', demLai));
      const tatCa = oBang.querySelector('#dvtTatCa');
      if (tatCa) tatCa.addEventListener('change', () => {
        oBang.querySelectorAll('tbody tr').forEach(tr => {
          if (tr.style.display === 'none') return;
          const c = tr.querySelector('.dvtTick'); if (c) c.checked = tatCa.checked;
        });
        demLai();
      });
      demLai();
    };
    const demLai = () => {
      const chon = Array.from(oBang.querySelectorAll('tbody tr'))
        .filter(tr => { const c = tr.querySelector('.dvtTick'); const s = tr.querySelector('.dvtChon'); return c && c.checked && s && s.value; });
      oTrangThai.textContent = chon.length ? `Sẽ ghi ${chon.length} lệnh.` : 'Chưa dòng nào vừa được tích vừa có đơn vị.';
      return chon;
    };
    /* Ô tìm lọc TẠI CHỖ trên danh sách đã tải (nhanh, không gọi lại máy chủ). Danh sách bị chặn
       TOP 500 ở máy chủ nên gõ tìm cũng gọi lại một lần để với tới lệnh nằm ngoài 500 dòng đầu. */
    let henTim = null;
    const locTaiCho = () => {
      const t = (oTim.value || '').trim().toLowerCase();
      oBang.querySelectorAll('tbody tr').forEach(tr => {
        tr.style.display = (!t || tr.textContent.toLowerCase().includes(t)) ? '' : 'none';
      });
    };
    const taiLai = async () => {
      oTrangThai.textContent = 'Đang tải...';
      try { d = await docDS(!oCa.checked, (oTim.value || '').trim()); ve(d.rows || []); }
      catch (e) { oTrangThai.textContent = 'Lỗi: ' + (e.message || e); }
    };
    oTim.addEventListener('input', () => {
      locTaiCho();
      clearTimeout(henTim);
      henTim = setTimeout(taiLai, 400);
    });
    oCa.addEventListener('change', taiLai);
    m.querySelector('#dvtGoiY').addEventListener('click', () => {
      let n = 0;
      oBang.querySelectorAll('tbody tr').forEach(tr => {
        if (tr.style.display === 'none') return;
        const s = tr.querySelector('.dvtChon'); if (!s || s.value) return;
        const g = s.dataset.goiy || ''; if (!g) return;
        s.value = g;
        if (s.value !== g) return;   // gợi ý không có trong danh mục ĐVT thì bỏ qua, không ghi bừa
        const c = tr.querySelector('.dvtTick'); if (c) c.checked = true;
        n++;
      });
      const chon = demLai();
      oTrangThai.textContent = `Đã điền gợi ý cho ${n} dòng. Sẽ ghi ${chon.length} lệnh — xem lại rồi bấm Lưu.`;
    });
    m.querySelector('#dvtBoChon').addEventListener('click', () => {
      oBang.querySelectorAll('.dvtTick').forEach(c => { c.checked = false; });
      demLai();
    });
    m.querySelector('#dvtDong').addEventListener('click', () => closeModal());
    m.querySelector('#dvtLuu').addEventListener('click', async () => {
      const chon = demLai();
      if (!chon.length) { alert('Chưa có dòng nào vừa được tích vừa chọn đơn vị tính.'); return; }
      if (!confirm(`Ghi đơn vị tính cho ${chon.length} lệnh?\n\nĐổi đơn vị là đổi chi phí chung (Bộ / Cái) ⇒ giá thành các lệnh này sẽ được tính lại.`)) return;
      const items = chon.map(tr => ({ donHangId: parseInt(tr.dataset.id, 10), donViTinh: tr.querySelector('.dvtChon').value }));
      const nut = m.querySelector('#dvtLuu');
      nut.disabled = true; oTrangThai.textContent = 'Đang ghi...';
      try {
        const r = (await apiPost('/api/qlsx/donvitinh-hangloat', { items })).data || {};
        alert(`Đã ghi ${r.daGhi || 0} lệnh.` + (r.soLoi ? `\nLỗi ${r.soLoi} dòng:\n` + (r.loi || []).join('\n') : '')
          + '\n\nGiá vốn của các lệnh này đã vào hàng đợi, tự nạp sau ~8 giây.'
          + '\nMuốn chạy ngay: Ctrl + bấm nút 🔄 Nạp lại giá vốn ngay ở màn Giá thành.');
        closeModal();
        if (typeof sauKhiLuu === 'function') sauKhiLuu();
      } catch (e) {
        oTrangThai.textContent = 'Lỗi: ' + (e.message || e);
        nut.disabled = false;
      }
    });
    ve(d.rows || []);
  }

  async function renderOrders(perm, permTiendo, permTLKT) {
    const body = document.getElementById('qBody');
    const res = await apiGet('/api/qlsx/orders');
    const rows = res.data;
    /* v6.48.1: đếm sẵn số lệnh quá hạn / sắp đến hạn để hiện ngay dưới dòng chú giải, và cho BẤM VÀO
       CON SỐ để lọc bảng còn đúng nhóm đó. Gắn `data-dl` lên từng dòng để lọc bằng cách ẩn/hiện,
       không phải vẽ lại bảng — giữ nguyên mọi nút thao tác đã gắn sự kiện. */
    const nhomCua = o => { const d = tinhDeadline(o); return d ? (d.nhan.startsWith('Quá hạn') ? 'qua' : 'sap') : ''; };
    const soQua = rows.filter(o => nhomCua(o) === 'qua').length;
    const soSap = rows.filter(o => nhomCua(o) === 'sap').length;
    const chip = (loc, mau, chu, n, nhan) =>
      `<a href="javascript:void(0)" class="dl-loc" data-loc="${loc}" style="background:${mau};color:${chu};padding:2px 8px;border-radius:10px;font-weight:bold;text-decoration:none;">${nhan}: ${n}</a>`;
    /* v6.48.2: bọc trong <div class="toolbar"> để dùng LUÔN cơ chế thanh dính sẵn có (common.js
       capNhatThanhCongCuDinh): nó tự gắn .sticky-bar và đo chiều cao gán vào biến --bar-h, nhờ đó
       dòng tiêu đề bảng tự tụt xuống dưới thanh này thay vì bị đè. Tự viết position:sticky ở đây thì
       thanh và tiêu đề bảng cùng dính một mốc -> tiêu đề chui xuống dưới, mất hút. */
    body.innerHTML = `
      <div class="toolbar" style="display:block;">
        <div class="empty-hint" style="text-align:left;padding:0 0 4px;">
          <span style="background:#fff8e1;padding:1px 6px;border-radius:3px;">Vàng</span> = còn ≤ 5 ngày tới ngày giao ·
          <span style="background:#fdecea;padding:1px 6px;border-radius:3px;">Đỏ</span> = đã quá ngày giao ·
          lệnh Hoàn thành / Đã hủy không tô màu.
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px;">
          ${chip('qua', '#fdecea', '#c0392b', soQua, 'Quá hạn')}
          ${chip('sap', '#fff8e1', '#a06800', soSap, 'Sắp đến hạn (≤5 ngày)')}
          ${chip('', '#f1f3f4', '#3c4043', rows.length, 'Tất cả')}
          ${/* v7.92: ô tìm kiếm nằm CÙNG hàng với các chip lọc để thấy ngay là hai thứ này ăn khớp
               với nhau (lọc Quá hạn xong gõ tìm là tìm TRONG nhóm quá hạn, không phải bỏ lọc). */''}
          <input type="text" id="qTim" placeholder="🔍 Gõ để tìm trong toàn bộ danh sách..."
                 autocomplete="off" style="min-width:280px;flex:1;max-width:420px;">
          <span id="dlDangLoc" style="color:#1a73e8;"></span>
          ${/* v10.84: lệnh ra trước v10.72 chưa có Đơn vị tính ⇒ giá thành coi là Cái. Nút khai bù
               đặt ở ĐÂY vì đây là nơi duy nhất nhìn thấy toàn bộ lệnh cũ. Cùng quyền với nút Sửa —
               đổi đơn vị là đổi chi phí chung của lệnh, không phải việc của người chỉ xem. */''}
          ${perm.canEdit ? '<button class="btn small secondary" id="btnDVTHangLoat" title="Lệnh ra trước bản v10.72 chưa có ô Đơn vị tính (Bộ / Cái) nên giá thành đang coi là Cái — khai bù hàng loạt ở đây">⚖️ Gán đơn vị tính hàng loạt</button>' : ''}
        </div>
      </div>
      ${/* v7.87: cột PHIẾU NHẬP KHO — nhìn danh sách là biết lệnh nào đã nhập kho, phiếu số mấy,
           ngày nào; không phải sang phân hệ Kho hàng hóa dò lại. Lệnh nhập nhiều đợt thì hiện đủ
           các số phiếu, ngày lấy lần nhập GẦN NHẤT. */''}
      <table><thead><tr><th style="width:56px">Ảnh SP</th><th>Mã ĐH</th><th>Tên SP</th><th>Mã Rập</th><th>Khách hàng</th><th>SL</th><th>Ngày ra lệnh</th><th>Ngày giao</th><th>Công đoạn</th><th>%</th><th>Trạng thái</th><th>Phiếu nhập kho</th><th style="width:460px">Thao tác</th></tr></thead>
      ${/* v6.48.2: tô màu bằng CLASS (.dl-qua/.dl-sap trong style.css) chứ không đặt style thẳng vào
           <tr>. Nền vẽ ở <td>, mà quy tắc :hover của bảng cũng nhắm vào <td> — nền đặt ở <tr> nằm
           DƯỚI nền của <td> nên rê chuột vào là màu cảnh báo biến mất. */''}
      <tbody>${rows.map(o => { const n = nhomCua(o); const dl = tinhDeadline(o); return `<tr data-dl="${n}" data-tim="${escapeHtml(chuoiTim(o))}" class="${n ? 'dl-' + n : ''}">
        <td>${o.AnhSanPham ? `<a href="${escapeHtml(o.AnhSanPham)}" target="_blank" rel="noopener" title="Bấm để xem ảnh lớn"><img src="${escapeHtml(o.AnhSanPham)}" style="width:44px;height:44px;object-fit:cover;border-radius:4px;"></a>` : ''}</td>
        ${/* Danh sách CHỈ HIỂN THỊ — sửa thì bấm nút Sửa để mở form chi tiết. */''}
        <td>${escapeHtml(o.MaDH)}</td><td>${escapeHtml(o.TenSanPham)}</td><td>${escapeHtml(o.MaRap || '')}</td><td>${escapeHtml(o.TenKhachHang)}</td>
        <td>${fmtNumber(o.TongSoLuong)}</td>
        <td>${fmtDate(o.NgayDat)}</td>
        <td>${fmtDate(o.NgayGiaoDuKien)}${dl ? `<div style="font-size:11px;font-weight:bold;color:${dl.chu};">${dl.nhan}</div>` : ''}</td>
        ${/* v5.99: đơn nhiều sơ đồ chưa cắt đủ -> nhắc ngay cạnh công đoạn (tổ Cắt vẫn thấy đơn này).
             v10.91 (Nguyen 15/12): đổi chữ "Còn cắt 3/5 sơ đồ" thành "Có 3 sơ đồ cần cắt". Dạng "3/5"
             đọc được theo HAI nghĩa ngược nhau (còn 3, hay đã cắt 3) nên tổ Cắt hiểu nhầm. Số tổng và
             số đã cắt vẫn giữ nguyên trong tooltip. CHỈ đổi CHỮ: `ConPhaiCat` còn là bộ lọc quyết định
             tổ Cắt có thấy lệnh hay không (qlsx.js:435) — đụng vào là đổi danh sách việc của họ. */''}
        <td>${escapeHtml(o.TenCongDoan || '')}${noiGiuHang(o)}${o.ConPhaiCat ? `<div><span class="badge warn" title="Đơn có ${o.SoSoDo} sơ đồ, đã ghi sổ cắt ${o.SoSoDoDaCat} sơ đồ">✂️ Có ${o.SoSoDoConLai} sơ đồ cần cắt</span></div>` : ''}</td>
        <td>${o.PhanTramHoanThanh}%</td><td>${statusWithStage(o.TrangThai, o.TenCongDoan, o.TenNhaGiaCong, o.MaCongDoan)}${ghiChuKhoNhap(o)}</td>
        ${/* Chưa nhập kho thì để TRỐNG, không ghi "—": cột này trống ở phần lớn lệnh đang chạy.
             v10.09 (Nguyen 24/11: "click vào phiếu nhập kho xem chi tiết"): số phiếu thành link mở
             popup chi tiết — đọc qua route của CHÍNH QLSX, không mượn /api/nhapkho (người ghi tiến độ
             không được cấp phân hệ Kho hàng hoá, xem bài học v9.11). */''}
        <td>${o.SoPhieuNhapKho
          ? `<a href="javascript:void(0)" class="act-xem-pnk" data-madh="${escapeHtml(o.MaDH)}" title="Bấm để xem chi tiết các phiếu nhập kho của lệnh này"><b>${escapeHtml(o.SoPhieuNhapKho)}</b></a><div style="font-size:11px;color:#5f6368;">Nhập ${fmtDate(o.NgayNhapKho)}</div>`
          : ''}</td>
        <td>
          ${permTiendo.canEdit ? `<button class="btn small secondary act-progress" data-madh="${o.MaDH}">Ghi tiến độ</button>` : ''}
          <button class="btn small secondary act-printlenh" data-madh="${o.MaDH}">In lệnh SX</button>
          <button class="btn small secondary act-print" data-madh="${o.MaDH}">In phiếu</button>
          <button class="btn small secondary act-printtlkt" data-madh="${o.MaDH}">In tài liệu KT</button>${''/* v5.44.5: LUÔN hiện nút In tài liệu KT (bỏ gate quyền tailieukythuat) theo yêu cầu */}
          ${perm.canEdit ? `<button class="btn small secondary act-edit" data-madh="${o.MaDH}">Sửa</button>` : ''}
          ${perm.canDelete ? `<button class="btn small danger act-delete" data-madh="${o.MaDH}">Xóa</button>` : ''}
        </td></tr>`; }).join('') || '<tr><td colspan="13" class="empty-hint">Chưa có lệnh sản xuất nào trong phạm vi quyền của bạn</td></tr>'}</tbody></table>`;

    /* v6.48.1: bấm con số để lọc bảng. Bấm lại đúng nhóm đang lọc thì bỏ lọc — không phải đi tìm
       nút "Tất cả" mỗi lần. Dòng "chưa có lệnh nào" không có data-dl nên luôn hiện, không bị lọc mất. */
    let dangLoc = '';
    /* Tách thành TỪNG TỪ và bắt buộc khớp HẾT: gõ "hong kong ao" ra được lệnh áo của khách Hồng Kông
       dù trong dữ liệu hai mẩu đó nằm ở hai cột khác nhau. So nguyên chuỗi thì chỉ cần gõ thừa một
       dấu cách giữa hai cột là mất sạch kết quả, người dùng tưởng "không có lệnh nào". */
    let tuTim = [];
    /* v7.92: dòng "Không tìm thấy" dựng SẴN lúc này (trước khi themCotStt chạy) — bộ cột STT tự động
       nới `colspan` cho các dòng trải hết bảng, dựng sau là dòng này hụt đúng một ô. */
    const oTrong = document.createElement('tr');
    oTrong.style.display = 'none';
    oTrong.innerHTML = '<td colspan="13" class="empty-hint">Không tìm thấy lệnh sản xuất nào khớp.</td>';
    const tb = body.querySelector('table tbody');
    if (tb) tb.appendChild(oTrong);

    /* ⚠️ MỘT HÀM DUY NHẤT quyết định dòng nào hiện — chip deadline VÀ ô tìm kiếm cùng ghi vào
       `tr.style.display`. Tách thành hai bộ lọc chạy riêng thì bộ nào chạy sau sẽ HIỆN LẠI những dòng
       bộ kia vừa ẩn (vd đang lọc "Quá hạn", gõ tìm rồi xóa hết chữ là bảng bung ra đủ mọi lệnh). */
    const apLoc = () => {
      let hien = 0;
      body.querySelectorAll('table tbody tr[data-dl]').forEach(tr => {
        const hopNhom = !dangLoc || tr.dataset.dl === dangLoc;
        const kho = tr.dataset.tim || '';
        const hopChu = tuTim.every(t => kho.includes(t));
        const ok = hopNhom && hopChu;
        tr.style.display = ok ? '' : 'none';
        if (ok) hien++;
      });
      const dangCoLoc = !!dangLoc || tuTim.length > 0;
      oTrong.style.display = (dangCoLoc && !hien) ? '' : 'none';
      body.querySelectorAll('.dl-loc').forEach(a => {
        a.style.outline = (a.dataset.loc === dangLoc && dangLoc) ? '2px solid #1a73e8' : '';
      });
      const el = body.querySelector('#dlDangLoc');
      if (el) el.textContent = dangCoLoc
        ? `(hiện ${hien}/${rows.length} lệnh${dangLoc ? ' — bấm lại con số để bỏ lọc' : ''})`
        : '';
    };
    body.querySelectorAll('.dl-loc').forEach(a => a.addEventListener('click', () => {
      const l = a.dataset.loc;
      dangLoc = (l && l === dangLoc) ? '' : l;
      apLoc();
    }));
    /* v10.84: KHÔNG vẽ lại bảng sau khi lưu — cột Đơn vị tính không có trên danh sách này, vẽ lại
       chỉ làm mất bộ lọc / ô tìm người dùng đang gõ dở. */
    const nutDVT = body.querySelector('#btnDVTHangLoat');
    if (nutDVT) nutDVT.addEventListener('click', () => moGanDonViTinhHangLoat(null));
    const oTim = body.querySelector('#qTim');
    if (oTim) oTim.addEventListener('input', () => {
      tuTim = boDau(oTim.value).split(/\s+/).filter(Boolean);
      apLoc();
    });

    body.querySelectorAll('.act-progress').forEach(b => b.addEventListener('click', () => openProgressForm(b.dataset.madh, perm)));
    body.querySelectorAll('.act-printlenh').forEach(b => b.addEventListener('click', () => printLenhSanXuat(b.dataset.madh)));
    body.querySelectorAll('.act-print').forEach(b => b.addEventListener('click', () => openPrint(b.dataset.madh)));
    body.querySelectorAll('.act-printtlkt').forEach(b => b.addEventListener('click', () => openPrintTaiLieuKyThuatChooser(b.dataset.madh)));
    body.querySelectorAll('.act-edit').forEach(b => b.addEventListener('click', () => openEditOrderForm(b.dataset.madh)));
    body.querySelectorAll('.act-delete').forEach(b => b.addEventListener('click', () => doDeleteOrder(b.dataset.madh)));
    body.querySelectorAll('.act-xem-pnk').forEach(a => a.addEventListener('click', () => moPhieuNhapKhoCuaLenh(a.dataset.madh)));   // v10.09
  }

  /* ================================================================================================
     v10.09 — XEM CHI TIẾT PHIẾU NHẬP KHO CỦA MỘT LỆNH (bấm số phiếu ở cột "Phiếu nhập kho").
     Nguyen 24/11: *"Danh sách lệnh sản xuất cột phiếu nhập kho, click vào phiếu nhập kho xem chi tiết."*

     CHỈ ĐỌC. Lấy từ route của chính QLSX (`/orders/:maDH/phieunhapkho`) — không mượn /api/nhapkho,
     vì người ghi tiến độ thường KHÔNG được cấp phân hệ Kho hàng hoá (bài học v9.11).
     ⚠️ Máy chủ CỐ Ý không trả đơn giá / thành tiền: màn này để biết "đã nhập kho bao nhiêu", không
     phải để xem giá vốn. Muốn xem giá thì vào phân hệ Nhập kho (quyền riêng) — đừng "tiện tay" thêm
     cột giá vào đây.
     ================================================================================================ */
  async function moPhieuNhapKhoCuaLenh(maDH) {
    let d;
    try { d = (await apiGet(`/api/qlsx/orders/${encodeURIComponent(maDH)}/phieunhapkho`)).data; }
    catch (err) { toast('Không đọc được phiếu nhập kho: ' + err.message, 'error'); return; }
    const phieu = d.phieu || [], chiTiet = d.chiTiet || [];
    /* Phiếu đã hủy KHÔNG cộng vào tổng (view tồn kho cũng loại nó) nhưng VẪN hiện, gạch ngang — ẩn đi
       thì người dùng thấy "đã lập phiếu" mà mở ra không có gì, không hiểu vì sao. */
    const conHieuLuc = phieu.filter(p => String(p.TrangThai || '') !== 'Đã hủy');
    const tongSL = conHieuLuc.reduce((s, p) => s + (Number(p.TongSL) || 0), 0);
    const can = Number(d.tongSoLuongLenh) || 0;
    const modal = openModal(`
      <div class="toolbar" style="display:block;">
        <h3 style="margin:0 0 4px;">Phiếu nhập kho — ${escapeHtml(d.maDH || maDH)}${d.tenSanPham ? ' · ' + escapeHtml(d.tenSanPham) : ''}</h3>
        <div class="empty-hint" style="padding:0;">
          ${fmtNumber(conHieuLuc.length)} phiếu còn hiệu lực · tổng đã nhập <b>${fmtNumber(tongSL)}</b>${can > 0 ? ` / SL lệnh ${fmtNumber(can)}` : ''}
          ${can > 0 && tongSL < can ? ` · <span style="color:#c0392b;">còn thiếu ${fmtNumber(can - tongSL)}</span>` : ''}
          ${phieu.length > conHieuLuc.length ? ` · ${phieu.length - conHieuLuc.length} phiếu đã hủy (không tính)` : ''}
        </div>
      </div>
      ${phieu.length ? phieu.map(p => {
        const huy = String(p.TrangThai || '') === 'Đã hủy';
        const ds = chiTiet.filter(c => Number(c.PhieuNKID) === Number(p.PhieuNKID));
        return `<div style="border:1px solid #dadce0;border-radius:6px;padding:8px 10px;margin:8px 0;${huy ? 'background:#fafafa;' : ''}">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <b style="${huy ? 'text-decoration:line-through;color:#9aa0a6;' : ''}">${escapeHtml(p.SoPhieu || '')}</b>
            <span>${fmtDate(p.NgayNhap)}</span>
            ${huy ? '<span class="badge danger">Đã hủy</span>' : ''}
            <span class="empty-hint" style="padding:0;">${escapeHtml(p.NguoiTao || '')}</span>
            <span style="flex:1;"></span>
            <span>SL: <b>${fmtNumber(p.TongSL)}</b> · ${fmtNumber(p.SoDong)} dòng</span>
          </div>
          ${p.GhiChu ? `<div class="empty-hint" style="padding:2px 0 0;">Ghi chú: ${escapeHtml(p.GhiChu)}</div>` : ''}
          ${ds.length ? `<table style="margin-top:6px;"><thead><tr><th>Mã hàng</th><th>Tên hàng</th><th>Màu</th><th style="text-align:right;">SL</th><th>ĐVT</th><th>Ghi chú</th></tr></thead>
            <tbody>${ds.map(c => `<tr><td>${escapeHtml(c.MaHang || '')}</td><td>${escapeHtml(c.TenHang || '')}</td><td>${escapeHtml(c.TenMau || '')}</td>
              <td style="text-align:right;">${fmtNumber(c.SoLuong)}</td><td>${escapeHtml(c.DonVi || '')}</td><td>${escapeHtml(c.GhiChu || '')}</td></tr>`).join('')}</tbody></table>`
            : '<div class="empty-hint" style="padding:4px 0;">Phiếu không có dòng hàng nào.</div>'}
        </div>`;
      }).join('') : '<div class="empty-hint">Lệnh này chưa có phiếu nhập kho hàng hoá nào.</div>'}
      <div class="modal-actions"><button class="btn secondary" id="pnkDong">Đóng</button></div>`);
    modal.querySelector('.modal').style.maxWidth = 'min(1000px, 96vw)';
    modal.querySelector('#pnkDong').addEventListener('click', closeModal);
  }

  // v5.15: yeu cau "Danh sách lệnh sản xuất thêm chức năng in Tài liệu kỹ thuật, lựa chọn in tất cả
  // hoặc từng loại" - popup chon nhanh roi giao het cho window.ModuleTaiLieuKyThuat.printOrderDocs()
  // (module.tailieukythuat.js) xu ly, vi noi do da nam san toan bo logic doc/build noi dung 4 loai tai
  // lieu - man hinh nay KHONG tu doc/build gi, chi la 1 lop chon loai mong.
  function openPrintTaiLieuKyThuatChooser(maDH) {
    const html = `
      <h3>In Tài liệu kỹ thuật — ${escapeHtml(maDH)}</h3>
      <p style="color:var(--text-muted);font-size:13px;">Chọn in gộp tất cả (mỗi loại 1 trang riêng, bỏ qua loại chưa có dữ liệu) hoặc in đúng 1 loại.</p>
      <div class="form-row"><button type="button" class="btn" id="btnPrintTlktAll" style="width:100%;">🖨️ In tất cả</button></div>
      <div class="form-row" style="display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="btn small secondary act-printtlkt-one" data-loai="thongsodo">Thông số kỹ thuật</button>
        <button type="button" class="btn small secondary act-printtlkt-one" data-loai="motasp">Mô tả đường may</button>
        <button type="button" class="btn small secondary act-printtlkt-one" data-loai="quycach">Quy cách đóng gói</button>
        <button type="button" class="btn small secondary act-printtlkt-one" data-loai="hinhanhinthue">Hình ảnh mô tả in/thêu</button>
        <button type="button" class="btn small secondary act-printtlkt-one" data-loai="bangkebtp">Bảng kê BTP</button>
      </div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="btnCancelPrintTlkt">Đóng</button></div>`;
    // v5.16 (muc 3, yeu cau "khi thoát lệnh in quay trở về màn hình In Tài liệu kỹ thuật đang mở"):
    // KHONG con dong modal truoc khi in - printHtml() in qua <iframe> an rieng, khong dung/thay the
    // modal nay, nen chi can KHONG chu dong dong la modal se van con nguyen o do trong suot + sau khi
    // hop thoai in duoc dong (kha nang la vao chinh man hinh chon-loai-in nay, dung y yeu cau).
    const modal = openModal(html);
    modal.querySelector('#btnCancelPrintTlkt').addEventListener('click', closeModal);
    modal.querySelector('#btnPrintTlktAll').addEventListener('click', () => { window.ModuleTaiLieuKyThuat.printOrderDocs(maDH, 'all'); });
    modal.querySelectorAll('.act-printtlkt-one').forEach(btn => btn.addEventListener('click', () => {
      window.ModuleTaiLieuKyThuat.printOrderDocs(maDH, btn.dataset.loai);
    }));
  }

  // v5.2: sua thong tin chung cua lenh san xuat.
  // v5.6: MO RONG cho sua duoc ca cau truc vai (yeu cau v5.6 "sửa lệnh sx sửa cả phần chọn vải") - truoc
  // day cau truc vai KHONG sua duoc o day vi lo vo du lieu tien do phu thuoc (Giao vai/Cat/May theo
  // mau). Gio cho sua NHUNG khoa (🔒, disabled) rieng Loai vai + Mau cua tung khoi mau chinh DA co tien
  // do ghi nhan (detail.mauSacsWithProgress - xem getMauSacsWithProgress() backend) - van sua tu do
  // duoc Don vi/So luong/Anh mau, va them moi/xoa tu do mau phoi (phoi khong theo doi tien do rieng).
  // Nut xoa 1 khoi mau chinh DA khoa van bam duoc nhung se bi CHAN lai (toast giai thich) - kem 1 lop
  // kiem tra AN TOAN THAT SU o backend (PUT /orders/:maDH) phong truong hop code frontend co sai sot.
  async function openEditOrderForm(maDH) {
    const detail = (await apiGet('/api/qlsx/orders/' + maDH)).data;
    const protectedMauSacs = new Set((detail.mauSacsWithProgress || []).map(String));
    let chinhIdxEdit = 0;
    let phoiRowIdxEdit = 0;

    // v5.13: cung 2 ham them-nhanh-vao-danh-muc dung o form Tao moi (renderLenhForm) - xem ghi chu chi
    // tiet o do (khong tai su dung truc tiep duoc vi la closure rieng cua tung form, nhung logic y het).
    async function addLoaiVaiInlineEdit(searchId) {
      const ten = prompt('Tên loại vải mới:');
      if (!ten || !ten.trim()) return;
      try {
        const res = await apiPost('/api/danhmuc/loaivai', { TenLoaiVai: ten.trim() });
        dm.loaiVai.push(res.data);
        document.getElementById(searchId + '_text').value = res.data.TenLoaiVai;
        document.getElementById(searchId + '_val').value = res.data.LoaiVaiID;
        toast('Đã thêm loại vải "' + res.data.TenLoaiVai + '" vào danh mục.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    }
    async function addMauSacInlineEdit(searchId) {
      const ten = prompt('Tên màu mới (dùng luôn làm mã màu):');
      if (!ten || !ten.trim()) return;
      try {
        const res = await apiPost('/api/danhmuc/mausac', { MaMau: ten.trim(), TenMau: ten.trim() });
        dm.mauSac.push(res.data);
        document.getElementById(searchId + '_text').value = res.data.TenMau;
        document.getElementById(searchId + '_val').value = res.data.MauSacID;
        toast('Đã thêm màu "' + res.data.TenMau + '" vào danh mục.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    }
    // v5.21 (muc 1/2): THAY THE fmtDualUnit() bang fmtQuyDoi() - xem ghi chu chi tiet tai recalcCvTongCong()
    // (form Tao moi, cung logic) - don vi co ban lay tu o Don vi cua khoi mau chinh DAU TIEN dang co tren
    // form (thuong nhat quan ca don).
    function recalcCvTongCongEdit() {
      const area = document.getElementById('editForm');
      if (!area) return;
      const slInputs = Array.from(area.querySelectorAll('#cvChinhRowsEdit .cv-sl'));
      const total = slInputs.reduce((s, i) => s + soTuDo(i.value), 0);   // v6.44: ô chữ -> soTuDo()
      const heSoEl = document.getElementById('inpHeSoQuyDoiEdit');
      const heSo = Number(heSoEl ? heSoEl.value : 1) || 1;
      const firstDonViEl = area.querySelector('#cvChinhRowsEdit .cv-donvi');
      const donVi = firstDonViEl ? firstDonViEl.value : 'Cái';
      /* v9.85: ô chọn "Đơn vị quy đổi" đã bỏ ⇒ lấy thẳng đơn vị ĐÃ LƯU của lệnh (lệnh cũ vẫn hiện
         "240 Ri × 5 = 1.200 Cái"; lệnh mới không gắn đơn vị thì fmtQuyDoi tự rút về "240 Ri"). */
      const totalEl = document.getElementById('cvTongCongValEdit');
      if (totalEl) totalEl.innerHTML = fmtQuyDoi(total, heSo, detail.PhepTinhQuyDoi || null, donVi, detail.TenDonViQuyDoi || null);
    }

    function phoiRowHtmlEdit(prefill) {
      const myIdx = phoiRowIdxEdit++;
      return `<div class="sub-row-item" data-phoirow data-phoiidx="${myIdx}" style="flex-wrap:wrap;">
        <div style="flex:1.3;"><input class="ph-loaitudo" type="text" placeholder="Loại vải phối (tự do)" value="${escapeHtml(prefill ? (prefill.TenLoaiVaiTuDo || prefill.TenLoaiVai || '') : '')}"></div>
        <div style="flex:1.3;"><input class="ph-mautudo" type="text" placeholder="Màu phối (tự do)" value="${escapeHtml(prefill ? (prefill.TenMauTuDo || prefill.TenMau || '') : '')}"></div>
        <select class="phoi-donvi" style="flex:1;">${opt(dm.donViTinh, 'TenDonVi', 'TenDonVi', prefill ? prefill.DonViTinh : '')}</select>
        ${/* v6.44: ô chữ + soTuDo() — cùng lý do với ô Số lượng của màu chính. */''}
        <input type="text" inputmode="decimal" class="phoi-sl" placeholder="SL (gõ tự do)" style="flex:.8;" value="${prefill && prefill.SoLuong != null ? escapeHtml(String(prefill.SoLuong)) : ''}">
        <button type="button" class="btn small danger phoi-remove">X</button>
      </div>`;
    }
    // v5.13 (muc 1.1.3.2/1.1.3.3/1.1.3.4): Loai vai/Mau chinh doi sang o go-tim + nut "+ Mới" (giong form
    // Tao moi); o "protected" (da co tien do) dung readonly (khong con la <select disabled> - o go-tim
    // la input text+hidden, "readonly" giu nguyen gia tri submit duoc nhung khoa khong cho go lai). Anh
    // mau cu doi tu 32x32 object-fit:cover (ep vuong, cat mat anh) sang tu co gian theo anh that.
    function chinhBlockHtmlEdit(prefill) {
      const myIdx = chinhIdxEdit++;
      const isProtected = !!(prefill && protectedMauSacs.has(String(prefill.MauSacID)));
      const roOrDisabled = isProtected ? 'readonly disabled-look' : '';
      return `<div class="card" data-chinh="${myIdx}" data-protected="${isProtected ? '1' : ''}" style="margin-bottom:10px;">
        <div class="form-grid" style="grid-template-columns:1.3fr 1.3fr .8fr .7fr 1.3fr auto;align-items:end;gap:8px;">
          <div><label>Loại vải (chính)</label>
            ${/* v6.49: BỎ readonly — sửa được kể cả khi màu đã có tiến độ, lệnh đang ở công đoạn nào
                 cũng vậy. Vẫn giữ dấu 🔒 nhắc là màu này đã có tiến độ, để người sửa biết mình đang
                 đụng vào dữ liệu đã dùng ở sổ cắt / lương khoán. */''}
            <input class="cv-loaitudo" type="text" placeholder="Nhập loại vải (tự do)" value="${escapeHtml(prefill ? (prefill.TenLoaiVaiTuDo || prefill.TenLoaiVai || '') : '')}"></div>
          <div><label>Màu chính (tham khảo)</label>
            <input class="cv-mautudo" type="text" placeholder="Nhập màu (tự do)" value="${escapeHtml(prefill ? (prefill.TenMauTuDo || prefill.TenMau || '') : '')}"></div>
          ${/* v6.43: GÕ TỰ DO (danh mục chỉ còn là gợi ý). Ra lệnh SX là bước chỉ định, chưa cần khớp
                với danh mục — bắt chọn đúng danh mục làm nghẽn lúc khai lệnh. */''}
          ${ensureDlCvDonVi()}<div><label>Đơn vị</label><input class="cv-donvi" list="dlCvDonVi" value="${prefill && prefill.DonViTinh ? escapeHtml(prefill.DonViTinh) : ''}" placeholder="Gõ tự do" autocomplete="off"></div>
          ${/* v6.44: ô chữ + soTuDo() — xem ghi chú ở soTuDo(). Nhận cả 1,5 và 1.5. */''}
          <div><label>Số lượng</label><input class="cv-sl" type="text" inputmode="decimal" placeholder="Gõ tự do (1,5 hoặc 1.5)" value="${prefill && prefill.SoLuong != null ? escapeHtml(String(prefill.SoLuong)) : ''}"></div>
          <div><label>Ảnh màu</label><input type="file" class="cv-anh" accept="image/*"><input type="hidden" class="cv-anh-url">
            <div class="cv-anh-preview" tabindex="0" title="Dán ảnh (Ctrl+V) hoặc chọn file" style="margin-top:4px;min-height:22px;outline:1px dashed var(--border);border-radius:4px;padding:3px;">${prefill && prefill.AnhMau ? `<img src="${escapeHtml(prefill.AnhMau)}" style="max-width:100px;max-height:100px;width:auto;height:auto;border-radius:4px;border:1px solid var(--border);">` : '<span style="font-size:11px;color:#9aa0a6;">Dán ảnh (Ctrl+V)</span>'}</div>
            ${prefill && prefill.AnhMau ? `<input type="hidden" class="cv-anh-old" value="${escapeHtml(prefill.AnhMau)}">` : ''}
          </div>
          <div><button type="button" class="btn small danger cv-remove-chinh">X</button></div>
        </div>
        <div style="margin-top:6px;"><input class="cv-ghichu" type="text" placeholder="Ghi chú (dòng màu chính này)" value="${escapeHtml(prefill ? (prefill.GhiChu || '') : '')}" style="width:100%;"></div>
        <div class="sub-row-box" data-phoibox>
          <div class="sub-rows">${((prefill && prefill.phoi) || []).map(p => phoiRowHtmlEdit(p)).join('')}</div>
          <button type="button" class="btn small secondary btn-add-phoi">+ Thêm màu phối (nằm trong màu chính này)</button>
        </div>
      </div>`;
    }
    function wireRowImagePreviewEdit(cardEl) {
      const fileInput = cardEl.querySelector('.cv-anh');
      const previewEl = cardEl.querySelector('.cv-anh-preview');
      const urlEl = cardEl.querySelector('.cv-anh-url');
      if (!fileInput || !previewEl) return;
      const showImg = (src) => { previewEl.innerHTML = `<img src="${src}" style="max-width:100px;max-height:100px;width:auto;height:auto;border-radius:4px;border:1px solid var(--border);">`; };
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (urlEl) urlEl.value = '';
        if (file) showImg(URL.createObjectURL(file));
      });
      // v5.27 (1.1e): dan anh (Ctrl+V) - upload NGAY, luu URL vao hidden field (.cv-anh-url).
      previewEl.addEventListener('paste', async (e) => {
        const items = (e.clipboardData && e.clipboardData.items) || [];
        const imgItem = Array.from(items).find(it => it.type && it.type.indexOf('image/') === 0);
        if (!imgItem) return;
        e.preventDefault();
        const file = imgItem.getAsFile();
        if (!file) return;
        try { const url = await uploadFile(file, 'mausac'); if (urlEl) urlEl.value = url; fileInput.value = ''; showImg(url); }
        catch (err) { toast(err.message, 'error'); }
      });
    }
    function wireChinhCardEdit(cardEl) {
      const myIdx = cardEl.dataset.chinh;
      const isProtected = cardEl.dataset.protected === '1';
      // v5.27.1: mau go tu do (khong con searchableSelect/wiring). Loai vai readonly khi isProtected da
      // xu ly bang thuoc tinh HTML trong chinhBlockHtmlEdit.
      wireRowImagePreviewEdit(cardEl);
      cardEl.querySelector('.cv-sl').addEventListener('input', recalcCvTongCongEdit);
      // v5.19: xem ghi chu tuong tu tren wireChinhCard() (form Tao moi).
      // v6.43: ô là <input> -> bắt cả 'input' để tổng cộng cập nhật ngay lúc gõ, không đợi rời ô.
      cardEl.querySelector('.cv-donvi').addEventListener('change', recalcCvTongCongEdit);
      cardEl.querySelector('.cv-donvi').addEventListener('input', recalcCvTongCongEdit);
    }
    function wirePhoiBoxEdit(cardEl) {
      const box = cardEl.querySelector('[data-phoibox]');
      function wireRow(rowEl) {
        const idx = rowEl.dataset.phoiidx;
        rowEl.querySelector('.phoi-remove').addEventListener('click', () => rowEl.remove());
      }
      box.querySelectorAll('[data-phoirow]').forEach(wireRow);
      box.querySelector('.btn-add-phoi').addEventListener('click', () => {
        box.querySelector('.sub-rows').insertAdjacentHTML('beforeend', phoiRowHtmlEdit());
        wireRow(box.querySelector('.sub-rows').lastElementChild);
      });
    }
    function wireChinhRemoveEdit(areaEl) {
      areaEl.querySelectorAll('.cv-remove-chinh').forEach(btn => btn.onclick = () => {
        const card = btn.closest('[data-chinh]');
        /* v6.49: cho xóa cả màu ĐÃ CÓ TIẾN ĐỘ — nhưng hỏi lại một câu, vì tiến độ đã ghi (sổ cắt,
           lương khoán may) sẽ mất dòng cấu trúc vải để đối chiếu. Chặn cứng thì không sửa nổi lệnh
           khai sai màu; im lặng cho xóa thì số liệu lệch mà không ai biết vì sao. */
        if (card.dataset.protected === '1'
          && !confirm('Màu này ĐÃ CÓ TIẾN ĐỘ ghi nhận (Giao vải / Cắt / May...).\n\nXóa khỏi cấu trúc vải thì tiến độ đó vẫn còn trong sổ cắt và lương khoán, nhưng không còn dòng cấu trúc vải để đối chiếu.\n\nVẫn xóa?')) return;
        if (areaEl.querySelectorAll('#cvChinhRowsEdit > [data-chinh]').length > 1) { card.remove(); recalcCvTongCongEdit(); }
      });
    }

    const chinhRowsHtml = (detail.chiTietVai && detail.chiTietVai.length ? detail.chiTietVai : [null]).map(c => chinhBlockHtmlEdit(c)).join('');

    const html = `
      <h3>Sửa lệnh sản xuất — ${escapeHtml(maDH)}</h3>
      <form id="editForm">
        <div class="form-grid">
          <div class="form-row"><label>Tên sản phẩm *</label><input name="tenSanPham" value="${escapeHtml(detail.TenSanPham || '')}" required></div>
          ${/* v8.35: tên IN LÊN NHÃN/TEM của sản phẩm - gõ tự do, có thể khác "Tên sản phẩm" dùng nội bộ.
               Không bắt buộc; để trống thì bản in vẫn in nhãn với ô trống để ghi tay. */''}
          <div class="form-row"><label>Tên sản phẩm trên tem</label><input name="tenSanPhamTem" value="${escapeHtml(detail.TenSanPhamTem || '')}" placeholder="Tên sẽ in lên nhãn/tem sản phẩm"></div>
          <div class="form-row"><label>Mã đơn hàng</label><input value="${escapeHtml(maDH)}" disabled></div>
          <div class="form-row"><label>Size</label><input name="size" value="${escapeHtml(detail.Size || '')}"></div>
          ${/* v6.43: xem ghi chú ở form Ra lệnh SX. detail.TenKhachHang đã là tên hiển thị (tự do nếu
                có, không thì tên danh mục) do backend gộp sẵn -> đổ thẳng vào ô là đúng cả 2 trường hợp. */''}
          <div class="form-row"><label>Khách hàng</label>
            <div style="display:flex;gap:4px;align-items:center;">
              <input name="khachHangText" id="inpKhachHangEdit" list="dlKhachHangLenhEdit" style="flex:1;" value="${escapeHtml(detail.TenKhachHang || '')}" placeholder="Gõ tên khách (có sẵn hoặc tên mới)" autocomplete="off">
              <button type="button" class="btn small secondary" id="btnAddKHEdit" title="Thêm hẳn khách này vào Danh mục khách hàng">+ Mới</button>
            </div>
            <datalist id="dlKhachHangLenhEdit">${dm.khachHang.map(k => `<option value="${escapeHtml(k.TenKhachHang)}">`).join('')}</datalist>
            <div class="empty-hint" style="padding:2px 0 0;">Tên chưa có trong danh mục vẫn lưu được — chỉ hiện ở lệnh này và các bản in, không thêm vào danh mục.</div></div>
          <div class="form-row"><label>Ngày đặt</label><input type="date" name="ngayDat" value="${detail.NgayDat ? String(detail.NgayDat).slice(0, 10) : ''}"></div>
          <div class="form-row"><label>Deadline ra hàng *</label><input type="date" name="ngayGiao" value="${detail.NgayGiaoDuKien ? String(detail.NgayGiaoDuKien).slice(0, 10) : ''}" required></div>
          <!-- v5.13 (muc 1.1.2): "He so quy doi" sua duoc ngay tai day, thay cho o "Tong so luong" nhap
               tay da bo (muc 1.1.1 - xem hang Tong cong duoi Cau truc vai). -->
          ${/* 🔴 v9.85 (Nguyen 19/11: "Ra lệnh sản xuất bỏ trường hệ số quy đổi và đơn vị quy đổi vì có
               trường số size/1 ri rồi" → chốt lại: GIỮ "Hệ số quy đổi", BỎ ô "Số size" vừa thêm và BỎ ô
               "Đơn vị quy đổi"). Ô này giờ mang MỘT nghĩa duy nhất: SỐ CÁI TRONG 1 RI — Đóng gói / Kho
               nhập quy đổi Ri bằng chính nó (caiMotRi). Nhãn đổi cho khỏi ai hiểu nhầm là hệ số cắt. */''}
          ${/* 🔴 v9.88: cùng luật với Chỉ định sản xuất — bắt buộc, phải khác 1. Lệnh CŨ phần lớn đang
               mang giá trị mặc định 1 (= chưa khai): để TRỐNG ô thay vì hiện "1", kèm dòng đỏ nói rõ,
               vì hiện "1" thì người sửa tưởng đã khai rồi và bấm Lưu sẽ bị chặn mà không hiểu vì sao. */''}
          <div class="form-row"><label>Hệ số quy đổi (số cái trong 1 ri) <span style="color:#c62828;">*</span></label><input id="inpHeSoQuyDoiEdit" name="heSoQuyDoi" type="number" min="0" step="0.001" value="${Number(detail.HeSoQuyDoi) > 1 ? detail.HeSoQuyDoi : ''}" placeholder="Bắt buộc — VD: 5" required>
            <span style="color:#5f6368;font-size:12px;">Dùng quy đổi Ri → Cái ở Đóng gói / Kho nhập. VD dải 3-7 có 5 size → 5. <b style="color:#c62828;">Bắt buộc nhập và phải khác 1</b> — để 1 nghĩa là 1 ri = 1 cái, ô Ri sẽ bị khoá.</span>
            ${Number(detail.HeSoQuyDoi) > 1 ? '' : `<div style="color:#c62828;font-size:12px;padding-top:2px;">🔴 Lệnh này chưa khai số cái trong 1 ri (đang là ${detail.HeSoQuyDoi == null ? 'trống' : fmtNumber(detail.HeSoQuyDoi)}) — khai vào đây thì Đóng gói / Kho nhập mới gõ được theo Ri.</div>`}</div>
          ${oDonViTinhLenhHtml('inpDonViTinhEdit', detail.DonViTinh)}
          ${/* v10.85a: ô "Cắt ở nhà" KHÔNG đặt ở đây. Nó chỉ có nghĩa với lệnh đã giao gia công
               đóng gói, nên nằm ở Ghi tiến độ › công đoạn "Giao gia công", ngay cạnh ô đẻ ra nó. */''}
          ${/* v9.85: ô "Đơn vị quy đổi" đã BỎ khỏi form. Bảng DanhMucDonViQuyDoi + cột DonViQuyDoiID GIỮ
               NGUYÊN (lệnh cũ vẫn in được "240 Ri × 5 = 1.200 Cái"); form Sửa chỉ chép lại giá trị cũ. */''}
          ${oThietKeHtml('Edit', detail)}
          <div class="form-row"><label>Kỹ thuật rập</label>
            <div style="display:flex;gap:4px;"><input name="kyThuatRap" id="inpKyThuatRapEdit" value="${escapeHtml(detail.KyThuatRap || '')}" style="flex:1;"><select id="selKyThuatRapEdit" title="Chọn từ danh sách nhân viên bộ phận Kỹ thuật" style="max-width:130px;"><option value="">↧ NV</option>${opt(nhanVienBoPhan('ky thuat'), 'HoTen', 'HoTen')}</select></div></div>
          ${/* v9.67: nhân viên may mẫu — FK NhanVien (không phải tên tự do như Thiết kế/Rập) vì sinh thưởng theo SP. */''}
          <div class="form-row"><label>Nhân viên may mẫu <span style="font-weight:normal;color:#5f6368;">(thưởng theo SP tự động)</span></label>
            ${oNhanVienMayMauHtml('inpNhanVienMayMauEdit', detail.NhanVienMayMauID, detail.MayMauTenSP, detail.MayMauSoLuong)}</div>   ${/* v10.69: + SL */''}
        </div>
        <div class="form-row"><label>Có in thêu</label><label style="font-weight:normal;"><input type="checkbox" id="chkCoInTheuEdit" ${detail.CoInTheu ? 'checked' : ''}> Đơn hàng này có công đoạn in/thêu</label></div>
        <div class="form-row"><label>Dòng hình in</label><input name="dongHinhIn" value="${escapeHtml(detail.DongHinhIn || '')}"></div>
        <div class="form-row"><label>Ảnh sản phẩm ${detail.AnhSanPham ? '(đang có ảnh — chọn file mới nếu muốn thay)' : '(mới)'}</label>
          ${detail.AnhSanPham ? `<div style="margin-bottom:6px;"><img src="${escapeHtml(detail.AnhSanPham)}" style="width:64px;height:64px;object-fit:cover;border-radius:4px;border:1px solid var(--border);"></div>` : ''}
          <input type="file" name="anhSanPhamFile" accept="image/*"></div>
        ${/* v5.92: ảnh hình in có nút XÓA (trước chỉ thay được ảnh mới).
             v6.02: NHIỀU ảnh — thêm/xóa từng ảnh, lưu chung 1 cột nối bằng '\n' (xem anhHinhInBoxHtml). */''}
        <div class="form-row"><label>Ảnh hình in thêu (thêm được nhiều ảnh)</label>${anhHinhInBoxHtml('ahiEdit')}</div>
        <div class="form-row"><label>Ghi chú (LƯU Ý)</label><textarea name="ghiChuLenh" rows="2">${escapeHtml(detail.GhiChuLenh || '')}</textarea></div>
        <div class="form-row"><label>Mác</label><input name="mac" value="${escapeHtml(detail.Mac || '')}" placeholder="VD: Mác MQ sườn áo, thẻ bài MQ... (nhập tự do)"></div>
        <div class="form-row"><label>Phụ kiện (nhập tự do, mỗi dòng 1 loại — có thể thêm nhiều dòng)</label>${phuKienBoxHtml(detail.PhuLieu)}</div>

        <div class="form-row"><label>Cấu trúc vải (mỗi khối là 1 màu chính, màu phối nằm trong khối đó)</label>
          <div id="cvChinhRowsEdit">${chinhRowsHtml}</div>
          <button type="button" class="btn small secondary" id="btnAddChinhEdit">+ Thêm màu chính</button>
          <!-- v5.13 (muc 1.1.3.1): hang Tong cong - xem recalcCvTongCongEdit(). Tu v5.19: 1 span duy
               nhat (khong con 2 span rieng voi don vi hardcode "Cái"/"Ri") - noi dung day du do
               fmtDualUnit() sinh ra (vd "200 Cái (40 Ri5 dư 0 Cái)"). -->
          <div class="sub-total" style="margin-top:8px;">Tổng cộng: <span id="cvTongCongValEdit">0 Cái</span></div>
        </div>
        <p style="font-size:12px;color:#5f6368;">🔒 = màu đã có tiến độ ghi nhận (Giao vải/Cắt/May...) — chỉ sửa được số lượng/ảnh, không đổi loại vải/màu hay xóa được. Phụ kiện chỉ định vẫn không sửa được ở đây — điều chỉnh qua công đoạn "Phụ kiện" ở Ghi tiến độ.</p>

        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Lưu</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);

    modal.querySelectorAll('#cvChinhRowsEdit > [data-chinh]').forEach(card => { wireChinhCardEdit(card); wirePhoiBoxEdit(card); });
    wireChinhRemoveEdit(modal);
    wirePhuKienBox(modal);   // v5.42
    // v5.27 (1.1b/1.1c): them khach hang moi + chon NV thiet ke/ra rap tu danh sach nhan vien (giong form Tao moi).
    const btnKHE = modal.querySelector('#btnAddKHEdit');
    if (btnKHE) btnKHE.addEventListener('click', async () => {
      const ten = prompt('Tên khách hàng mới:'); if (!ten || !ten.trim()) return;
      const sdt = prompt('Số điện thoại (bỏ trống nếu chưa có):') || '';
      const diaChi = prompt('Địa chỉ (bỏ trống nếu chưa có):') || '';
      try {
        const res = await apiPost('/api/danhmuc/khachhang', { TenKhachHang: ten.trim(), SDT: sdt.trim() || null, DiaChi: diaChi.trim() || null }); dm.khachHang.push(res.data);
        // v6.43: ô là input + datalist.
        const dl = modal.querySelector('#dlKhachHangLenhEdit');
        if (dl) { const o = document.createElement('option'); o.value = res.data.TenKhachHang; dl.appendChild(o); }
        const inp = modal.querySelector('#inpKhachHangEdit');
        if (inp) inp.value = res.data.TenKhachHang;
        toast('Đã thêm khách hàng.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });
    const wireNvPickE = (selId, inpId) => { const s = modal.querySelector('#' + selId); if (s) s.addEventListener('change', () => { if (s.value) { modal.querySelector('#' + inpId).value = s.value; s.value = ''; } }); };
    wireNvPickE('selThietKeEdit', 'inpThietKeEdit');
    wireNvPickE('selKyThuatRapEdit', 'inpKyThuatRapEdit');
    wireThietKeCTV(modal, 'Edit');   // v9.70
    wireMayMauSP(modal, 'inpNhanVienMayMauEdit', modal.querySelector('input[name="ngayDat"]'));   // v9.76
    /* v6.02: hộp NHIỀU ảnh hình in (thay khối 1-ảnh + nút "Xóa ảnh" của v5.92). Xóa/thêm ảnh chỉ đổi
       danh sách trên form; chỉ thực sự ghi khi bấm Lưu (bấm nhầm thì đóng form là xong). */
    const wAnhHinhInEdit = wireAnhHinhInBox('ahiEdit', tachAnhHinhIn(detail.AnhHinhIn));
    modal.querySelector('#inpHeSoQuyDoiEdit').addEventListener('input', recalcCvTongCongEdit);
    /* v9.85: ô "Đơn vị quy đổi" đã bỏ khỏi form ⇒ không còn listener tự điền hệ số. Hệ số gõ tay. */
    modal.querySelector('#btnAddChinhEdit').addEventListener('click', () => {
      modal.querySelector('#cvChinhRowsEdit').insertAdjacentHTML('beforeend', chinhBlockHtmlEdit());
      const newCard = modal.querySelector('#cvChinhRowsEdit').lastElementChild;
      wireChinhCardEdit(newCard);
      wirePhoiBoxEdit(newCard);
      wireChinhRemoveEdit(modal);
      recalcCvTongCongEdit();
    });
    recalcCvTongCongEdit();

    modal.querySelector('#editForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      /* 🔴 v9.88: chặn TRƯỚC mọi việc khác (kể cả upload ảnh) — nói rõ lý do rồi đưa con trỏ về đúng ô. */
      const loiHS = loiHeSoQuyDoi(fd.get('heSoQuyDoi'));
      if (loiHS) {
        toast(loiHS, 'error');
        const oHS = modal.querySelector('#inpHeSoQuyDoiEdit');
        if (oHS) { oHS.focus(); oHS.select(); }
        return;
      }
      try {
        /* v6.02: ảnh hình in = danh sách trên form nối bằng '\n' (ảnh đã tải lên lúc chọn). Gửi thẳng cả
           danh sách, kể cả rỗng -> xóa hết ảnh (SQL ghi đè trực tiếp cột AnhHinhIn). */
        const anhHinhIn = noiAnhHinhIn(wAnhHinhInEdit.layDanhSach());
        // v5.42: cho SỬA ảnh sản phẩm — upload nếu chọn file mới, không thì giữ ảnh cũ (gửi lại URL cũ ở payload).
        let anhSanPham;
        const anhSanPhamFile = fd.get('anhSanPhamFile');
        if (anhSanPhamFile && anhSanPhamFile.size) anhSanPham = await uploadFile(anhSanPhamFile, 'donhang');

        // v5.6: build lai chiTietVai tu #cvChinhRowsEdit - upload anh MOI neu co chon file, giu anh CU
        // (.cv-anh-old) neu khong chon file moi cho khoi da co san tu truoc (khong bi mat anh khi luu
        // lai ma khong doi anh). Luon gui chiTietVai (kich hoat co che reconcile o PUT /orders/:maDH).
        // v5.13: Loai vai/Mau chinh+phoi doc qua getSearchableValue() (o go-tim, khong con la <select>).
        const chiTietVai = await Promise.all(Array.from(modal.querySelectorAll('#cvChinhRowsEdit > [data-chinh]')).map(async card => {
          // v5.27 (1.1e): uu tien anh vua paste (.cv-anh-url) > file moi chon > anh cu (.cv-anh-old).
          let anhMau = (card.querySelector('.cv-anh-url') && card.querySelector('.cv-anh-url').value) || '';
          const anhFile = card.querySelector('.cv-anh').files[0];
          const anhOldEl = card.querySelector('.cv-anh-old');
          if (!anhMau && anhFile) anhMau = await uploadFile(anhFile, 'mausac');
          else if (!anhMau && anhOldEl) anhMau = anhOldEl.value;
          return {
            // v5.27/v5.27.1: loai vai + mau deu go tu do (chi tham khao); MauSacID/LoaiVaiID = null.
            tenLoaiVaiTuDo: (card.querySelector('.cv-loaitudo').value || '').trim() || null,
            loaiVaiId: null,
            tenMauTuDo: (card.querySelector('.cv-mautudo').value || '').trim() || null,
            mauSacId: null,
            ghiChu: (card.querySelector('.cv-ghichu').value || '').trim() || null,
            donVi: card.querySelector('.cv-donvi').value,
            soLuong: soTuDo(card.querySelector('.cv-sl').value),   // v6.44: ô chữ, hiểu cả dấu phẩy
            anhMau,
            phoi: Array.from(card.querySelectorAll('[data-phoirow]')).map(r => ({
              tenLoaiVaiTuDo: (r.querySelector('.ph-loaitudo').value || '').trim() || null,
              loaiVaiId: null,
              tenMauTuDo: (r.querySelector('.ph-mautudo').value || '').trim() || null,
              mauSacId: null,
              donVi: r.querySelector('.phoi-donvi').value,
              soLuong: soTuDo(r.querySelector('.phoi-sl').value)   // v6.44
            }))
          };
        }));

        const dvtEdit = docDonViTinhLenh(modal, 'inpDonViTinhEdit');   // v10.74: BẮT BUỘC
        if (!dvtEdit) return;
        // v5.13 (muc 1.1.1/1.1.2): bo gui "tongSoLuong" (backend tu tinh tu chiTietVai, xem PUT
        // /orders/:maDH trong qlsx.js) - them gui "heSoQuyDoi".
        const kqSua = await apiPut(`/api/qlsx/orders/${maDH}`, {
          tenSanPham: fd.get('tenSanPham'), size: fd.get('size'),
          tenSanPhamTem: fd.get('tenSanPhamTem'),   // v8.35: tên in lên nhãn/tem SP (tự do, được để trống)
          ...tachKhachHang(fd.get('khachHangText')),   // v6.43: -> { khachHangId, tenKhachHangTuDo }
          ngayDat: fd.get('ngayDat'), ngayGiao: fd.get('ngayGiao'),
          heSoQuyDoi: Number(fd.get('heSoQuyDoi')),   // v9.88: đã qua loiHeSoQuyDoi() ở trên — KHÔNG còn "|| 1" (chính nó giấu lỗi chưa khai)
          /* v9.85: ô "Đơn vị quy đổi" đã bỏ khỏi form — CHÉP LẠI giá trị cũ của lệnh, KHÔNG gửi null,
             nếu không mỗi lần sửa lệnh là xoá mất đơn vị quy đổi (bản in mất phần "× 5 = 1.200 Cái"). */
          donViQuyDoiId: detail.DonViQuyDoiID || null,
          thietKeVien: fd.get('thietKeVien'), kyThuatRap: fd.get('kyThuatRap'),
          nhanVienMayMauId: modal.querySelector('#inpNhanVienMayMauEdit').value || null,   // v9.67: '' = bỏ chỉ định
          mayMauTenSP: modal.querySelector('#inpNhanVienMayMauEditSP').value || null,   // v9.76
          mayMauSoLuong: docSLMayMau(modal, 'inpNhanVienMayMauEdit'),   // v10.69
          donViTinh: dvtEdit,   // v10.72 · v10.74: BẮT BUỘC (đã kiểm ở trên)
          congTacVienId: docCongTacVien(modal, 'Edit'),   // v9.70: null = không phải CTV
          dongHinhIn: fd.get('dongHinhIn'), anhHinhIn,   // v6.02: chuỗi nhiều ảnh nối '\n' ('' = bỏ hết ảnh)
          coInTheu: modal.querySelector('#chkCoInTheuEdit') ? modal.querySelector('#chkCoInTheuEdit').checked : false,   // v5.33
          ghiChuLenh: fd.get('ghiChuLenh'), mac: fd.get('mac') || null, phuLieu: readPhuKien(modal),   // v5.42
          anhSanPham: anhSanPham !== undefined ? anhSanPham : (detail.AnhSanPham || null),   // v5.42: giữ ảnh cũ nếu không chọn ảnh mới
          chiTietVai
        });
        closeModal(); toast('Đã lưu.', 'success'); baoMayMau(kqSua); render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* v9.67: sau khi lưu lệnh có chỉ định may mẫu — máy chủ trả { ten, donGia, khop, kieuThuong }. Người may mẫu mà
     hợp đồng không phải "Theo sản phẩm" hoặc hợp đồng không có SP "May mẫu" thì thưởng = 0: nói ngay, đừng im. */
  function baoMayMau(kq) {
    const mm = kq && kq.data && kq.data.mayMau;
    if (!mm) return;
    if (!String(mm.kieuThuong || '').includes('SanPham')) toast(`Nhân viên may mẫu: hợp đồng không phải kiểu "Theo sản phẩm" (đang: ${mm.kieuThuong || 'không có HĐ / Không'}) — bộ tính lương sẽ không cộng thưởng may mẫu.`, 'error');
    else if (!mm.khop) toast(`Nhân viên may mẫu: hợp đồng chưa có sản phẩm "${mm.ten}" — thưởng may mẫu 0 đ cho tới khi thêm vào hợp đồng (Nhân sự → Hợp đồng).`, 'error');
    /* v10.69: nói rõ SL × đơn giá — người lập lệnh gõ SL khác 1 phải thấy ngay tổng, không đoán. */
    else if (Number(mm.soLuong) > 1) toast(`Thưởng may mẫu: ${mm.ten} — ${fmtNumber(mm.soLuong)} × ${fmtNumber(mm.donGia)} đ = ${fmtNumber(mm.thanhTien)} đ (tự vào lương tháng của ngày đặt lệnh).`, 'success');
    else toast(`Thưởng may mẫu: ${mm.ten} — ${fmtNumber(mm.donGia)} đ/lệnh (tự vào lương tháng của ngày đặt lệnh).`, 'success');
  }

  async function doDeleteOrder(maDH) {
    if (!confirm(`Xác nhận xóa lệnh sản xuất ${maDH}? Thao tác này không thể hoàn tác.`)) return;
    try {
      await apiDelete(`/api/qlsx/orders/${maDH}`);
      toast('Đã xóa lệnh sản xuất.', 'success');
      render(container, currentUser);
    } catch (err) { toast(err.message, 'error'); }
  }

  // ================= RA LENH SAN XUAT (v5.0 - tach rieng khoi Danh sach don hang) =================
  // Cau truc vai: moi "mau chinh" la 1 khoi (card), mau PHOI nam LONG BEN TRONG khoi do (khac ban
  // cu: 2 dong Chinh/Phoi nam roi nhau khong lien ket). Phu kien can dung (chi dinh NPL) la 1 khoi
  // rieng, chon tu danh muc Quan ly phu kien - CHUA tru kho, chi la ke hoach/chi dinh.
  async function renderRaLenh(perm) {
    const body = document.getElementById('qBody');
    body.innerHTML = `<div id="ralenhArea"></div>`;
    renderLenhForm();
  }

  // v5.42: khối "Phụ kiện" nhập tự do nhiều dòng (dùng chung cho form Tạo + form Sửa lệnh SX).
  // Lưu trong cột PhuLieu dạng chuỗi các dòng nối bằng \n.
  function phuKienRowHtml(val) {
    return `<div class="sub-row-item" data-pkrow style="display:flex;gap:6px;margin-bottom:6px;"><input class="pk-text" type="text" style="flex:1;" placeholder="VD: Mác sườn áo, dây cổ MQ, túi zip, giấy nến..." value="${escapeHtml(val || '')}"><button type="button" class="btn small danger pk-remove">X</button></div>`;
  }
  function phuKienBoxHtml(phuLieuStr) {
    const lines = (phuLieuStr || '').split('\n').map(s => s.trim()).filter(Boolean);
    const rows = (lines.length ? lines : ['']).map(phuKienRowHtml).join('');
    return `<div id="phuKienRows">${rows}</div>
      <button type="button" class="btn small secondary" id="btnAddPhuKien">+ Thêm dòng phụ kiện</button>`;
  }
  function wirePhuKienBox(root) {
    const box = root.querySelector('#phuKienRows');
    const addBtn = root.querySelector('#btnAddPhuKien');
    if (!box) return;
    function wireRow(rowEl) {
      const rm = rowEl.querySelector('.pk-remove');
      if (rm) rm.addEventListener('click', () => {
        if (box.querySelectorAll('[data-pkrow]').length > 1) rowEl.remove();
        else rowEl.querySelector('.pk-text').value = '';
      });
    }
    box.querySelectorAll('[data-pkrow]').forEach(wireRow);
    if (addBtn) addBtn.addEventListener('click', () => { box.insertAdjacentHTML('beforeend', phuKienRowHtml('')); wireRow(box.lastElementChild); });
  }
  function readPhuKien(root) {
    return Array.from(root.querySelectorAll('#phuKienRows [data-pkrow] .pk-text'))
      .map(i => i.value.trim()).filter(Boolean).join('\n') || null;
  }

  function renderLenhForm() {
    const area = document.getElementById('ralenhArea');
    let chinhIdx = 0;
    let phoiRowIdx = 0;

    // v5.13 (muc 1.1.3.2): them nhanh 1 dong Loai vai/Mau MOI ngay tai cho (khong roi form dang dien),
    // luu thang vao danh muc qua API CRUD chung san co (buildCrudRouter, xem backend/routes/danhmuc.js)
    // roi tu chon lai dong vua tao trong dung o go-tim vua bam nut. Dung prompt() don gian (khong dung
    // modal long modal - he thong modal cua app nay la SINGLETON, mo 1 modal moi se dong mat form dang
    // dien) - danh cho thao tac phu, hiem khi dung, khong dang de xay 1 UI rieng phuc tap hon.
    async function addLoaiVaiInline(searchId) {
      const ten = prompt('Tên loại vải mới:');
      if (!ten || !ten.trim()) return;
      try {
        const res = await apiPost('/api/danhmuc/loaivai', { TenLoaiVai: ten.trim() });
        dm.loaiVai.push(res.data);
        document.getElementById(searchId + '_text').value = res.data.TenLoaiVai;
        document.getElementById(searchId + '_val').value = res.data.LoaiVaiID;
        toast('Đã thêm loại vải "' + res.data.TenLoaiVai + '" vào danh mục.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    }
    // v5.13: Mau sac can 2 truong (MaMau + TenMau, ca 2 deu required o danh muc - xem danhmuc.js) - dung
    // luon ten nguoi dung go lam ca 2 de giu nhanh/don gian cho thao tac "them tam", co the vao Danh
    // mục → Màu sắc sua lai Ma mau rieng sau neu can chuan hoa.
    async function addMauSacInline(searchId) {
      const ten = prompt('Tên màu mới (dùng luôn làm mã màu):');
      if (!ten || !ten.trim()) return;
      try {
        const res = await apiPost('/api/danhmuc/mausac', { MaMau: ten.trim(), TenMau: ten.trim() });
        dm.mauSac.push(res.data);
        document.getElementById(searchId + '_text').value = res.data.TenMau;
        document.getElementById(searchId + '_val').value = res.data.MauSacID;
        toast('Đã thêm màu "' + res.data.TenMau + '" vào danh mục.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    }
    // v5.27 (muc 1.1b): them nhanh 1 khach hang MOI ngay tai form Ra lenh (neu chua co trong danh muc).
    async function addKhachHangInline() {
      const ten = prompt('Tên khách hàng mới:');
      if (!ten || !ten.trim()) return;
      const sdt = prompt('Số điện thoại (bỏ trống nếu chưa có):') || '';
      const diaChi = prompt('Địa chỉ (bỏ trống nếu chưa có):') || '';
      try {
        const res = await apiPost('/api/danhmuc/khachhang', { TenKhachHang: ten.trim(), SDT: sdt.trim() || null, DiaChi: diaChi.trim() || null });
        dm.khachHang.push(res.data);
        // v6.43: ô là input + datalist -> bổ sung gợi ý rồi điền thẳng tên vào ô.
        const dl = document.getElementById('dlKhachHangLenh');
        if (dl) { const o = document.createElement('option'); o.value = res.data.TenKhachHang; dl.appendChild(o); }
        const inp = document.getElementById('inpKhachHang');
        if (inp) inp.value = res.data.TenKhachHang;
        toast('Đã thêm khách hàng "' + res.data.TenKhachHang + '" vào danh mục.', 'success');
      } catch (err) { toast(err.message, 'error'); }
    }

    // v5.13 (muc 1.1.1/1.1.3.1): "Tong so luong" khong con o nhap tay rieng (backend gio tu tinh tong
    // luc luu, xem POST /orders trong qlsx.js) - thay bang 1 hang "Tong cong" doc ngay duoi Cau truc
    // vai, TU CONG DON SL tung mau chinh + nhan voi "He so quy doi" (muc 1.1.2) ra SL sau quy doi, tinh
    // truc tiep tren trinh duyet de nguoi dung thay NGAY khi go (gia tri luu that su van do backend tu
    // tinh lai tu chiTietVai, o day chi de XEM TRUOC).
    // v5.21 (muc 1/2, yeu cau "Làm lại dòng tổng cộng... đơn vị tính chính là ri thì đơn vị quy đổi sẽ
    // là ri x hệ số quy đổi (cái)"): THAY THE fmtDualUnit() (v5.19 - vay tu The kho hang hoa, luon CHIA,
    // sai ban chat) bang fmtQuyDoi() - doc PhepTinh/TenDonViQuyDoi tu dong "Danh mục đơn vị quy đổi" dang
    // duoc chon (#inpDonViQuyDoi, xem migration_v521.sql), khong con hardcode 'Ri'/chia.
    function recalcCvTongCong() {
      const total = Array.from(area.querySelectorAll('#cvChinhRows .cv-sl')).reduce((s, i) => s + soTuDo(i.value), 0);   // v6.44
      const heSoEl = document.getElementById('inpHeSoQuyDoi');
      const heSo = Number(heSoEl ? heSoEl.value : 1) || 1;
      const firstDonViEl = area.querySelector('#cvChinhRows .cv-donvi');
      const donVi = firstDonViEl ? firstDonViEl.value : 'Cái';
      /* v9.85: lệnh MỚI không gắn đơn vị quy đổi nữa ⇒ fmtQuyDoi rút gọn về "<số> <đơn vị chính>". */
      const totalEl = document.getElementById('cvTongCongVal');
      if (totalEl) totalEl.innerHTML = fmtQuyDoi(total, heSo, null, donVi, null);
    }

    // v5.2: them o tai anh RIENG cho tung mau chinh (moi vai chinh 1 anh, yeu cau v5.2 muc 3b) - anh mau
    // phoi khong co (chi mau chinh), luu vao DonHangChiTietVai.AnhMau.
    // v5.13 (muc 1.1.3.2/1.1.3.3): Loai vai/Mau chinh doi sang o go-tim (searchableSelectHtml, dung
    // CHUNG voi Cat/Giao vai...) kem nut "+ Mới" them nhanh vao danh muc.
    function chinhBlockHtml() {
      const myIdx = chinhIdx++;
      return `<div class="card" data-chinh="${myIdx}" style="margin-bottom:10px;">
        <div class="form-grid" style="grid-template-columns:1.3fr 1.3fr .8fr .7fr 1.3fr auto;align-items:end;gap:8px;">
          <div><label>Loại vải (chính)</label>
            <input class="cv-loaitudo" type="text" placeholder="Nhập loại vải (tự do)"></div>
          <div><label>Màu chính (tham khảo)</label>
            <input class="cv-mautudo" type="text" placeholder="Nhập màu (tự do)"></div>
          ${/* v6.43: GÕ TỰ DO — xem ghi chú ở form Sửa lệnh. */''}
          ${ensureDlCvDonVi()}<div><label>Đơn vị</label><input class="cv-donvi" list="dlCvDonVi" placeholder="Gõ tự do" autocomplete="off"></div>
          ${/* v6.44: ô chữ + soTuDo() — nhận cả 1,5 và 1.5. */''}
          <div><label>Số lượng</label><input class="cv-sl" type="text" inputmode="decimal" placeholder="Gõ tự do (1,5 hoặc 1.5)"></div>
          <!-- v5.13 (muc 1.1.3.4): xem truoc anh ngay khi chon, kich thuoc TU CO GIAN theo anh that
               (max-width/max-height lam gioi han, khong ep cung 1 khung vuong nho) - xem wireRowImagePreview(). -->
          <div><label>Ảnh màu</label><input type="file" class="cv-anh" accept="image/*"><input type="hidden" class="cv-anh-url">
            <div class="cv-anh-preview" tabindex="0" title="Bấm vào đây rồi dán ảnh (Ctrl+V), hoặc chọn file" style="margin-top:4px;min-height:22px;outline:1px dashed var(--border);border-radius:4px;padding:3px;font-size:11px;color:#9aa0a6;">Dán ảnh (Ctrl+V)</div></div>
          <div><button type="button" class="btn small danger cv-remove-chinh">X</button></div>
        </div>
        <div style="margin-top:6px;"><input class="cv-ghichu" type="text" placeholder="Ghi chú (dòng màu chính này)" style="width:100%;"></div>
        <div class="sub-row-box" data-phoibox>
          <div class="sub-rows"></div>
          <button type="button" class="btn small secondary btn-add-phoi">+ Thêm màu phối (nằm trong màu chính này)</button>
        </div>
      </div>`;
    }
    // v5.7: bo o "Số lượng"/"Đơn vị" khoi dong vai PHOI luc RA LENH (yeu cau v5.7 "Phần vải phối không
    // cần đánh số lượng, đơn vị tính chỉ chọn loại vải và mầu") - phoi von khong theo doi tien do rieng
    // (xem v5.6), SL/DVT it y nghia o day. CHI ap dung cho form TAO MOI nay - form SUA (phoiRowHtmlEdit)
    // CO Y GIU NGUYEN 2 o nay, vi PUT /orders/:maDH luon reconcile lai TOAN BO chiTietVai moi lan luu,
    // neu bo o nhap o ca form Sua se vo tinh XOA TRANG so lieu SL/DVT phoi da co san tu don hang cu.
    // v5.13: Loai vai/Mau phoi cung doi sang o go-tim + nut "+ Mới", dung 1 bo dem GLOBAL (phoiRowIdx,
    // khong theo chinhIdx) cho id duy nhat - mirror pattern sdAddRowIdx/catPickIdx da dung san.
    function phoiRowHtml() {
      const myIdx = phoiRowIdx++;
      return `<div class="sub-row-item" data-phoirow data-phoiidx="${myIdx}" style="flex-wrap:wrap;">
        <div style="flex:1.3;"><input class="ph-loaitudo" type="text" placeholder="Loại vải phối (tự do)"></div>
        <div style="flex:1.3;"><input class="ph-mautudo" type="text" placeholder="Màu phối (tự do)"></div>
        <button type="button" class="btn small danger phoi-remove">X</button>
      </div>`;
    }
    function wireRowImagePreview(cardEl) {
      const fileInput = cardEl.querySelector('.cv-anh');
      const previewEl = cardEl.querySelector('.cv-anh-preview');
      const urlEl = cardEl.querySelector('.cv-anh-url');
      if (!fileInput || !previewEl) return;
      const showImg = (src) => { previewEl.innerHTML = `<img src="${src}" style="max-width:120px;max-height:120px;width:auto;height:auto;border-radius:4px;border:1px solid var(--border);">`; };
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (urlEl) urlEl.value = '';   // chon file moi -> bo URL da paste truoc do (luc luu se upload file nay)
        if (file) showImg(URL.createObjectURL(file)); else previewEl.textContent = 'Dán ảnh (Ctrl+V)';
      });
      // v5.27 (muc 1.1e): dan anh (Ctrl+V) giong Mo ta san pham - upload NGAY, luu URL vao hidden field.
      previewEl.addEventListener('paste', async (e) => {
        const items = (e.clipboardData && e.clipboardData.items) || [];
        const imgItem = Array.from(items).find(it => it.type && it.type.indexOf('image/') === 0);
        if (!imgItem) return;
        e.preventDefault();
        const file = imgItem.getAsFile();
        if (!file) return;
        try { const url = await uploadFile(file, 'mausac'); if (urlEl) urlEl.value = url; fileInput.value = ''; showImg(url); }
        catch (err) { toast(err.message, 'error'); }
      });
    }
    function wireChinhCard(cardEl) {
      const myIdx = cardEl.dataset.chinh;
      wireRowImagePreview(cardEl);
      cardEl.querySelector('.cv-sl').addEventListener('input', recalcCvTongCong);
      // v5.19: don vi cua khoi mau chinh DAU TIEN gio anh huong nhan hien thi "Tổng cộng" (fmtDualUnit) -
      // can tinh lai neu nguoi dung doi Don vi, khong chi khi doi So luong.
      // v6.43: ô là <input> -> bắt cả 'input'.
      cardEl.querySelector('.cv-donvi').addEventListener('change', recalcCvTongCong);
      cardEl.querySelector('.cv-donvi').addEventListener('input', recalcCvTongCong);
    }
    function wirePhoiBox(cardEl) {
      const box = cardEl.querySelector('[data-phoibox]');
      function wireRow(rowEl) {
        const idx = rowEl.dataset.phoiidx;
        rowEl.querySelector('.phoi-remove').addEventListener('click', () => rowEl.remove());
      }
      box.querySelectorAll('[data-phoirow]').forEach(wireRow);
      box.querySelector('.btn-add-phoi').addEventListener('click', () => {
        box.querySelector('.sub-rows').insertAdjacentHTML('beforeend', phoiRowHtml());
        wireRow(box.querySelector('.sub-rows').lastElementChild);
      });
    }
    function wireChinhRemove() {
      area.querySelectorAll('.cv-remove-chinh').forEach(btn => btn.onclick = () => {
        if (area.querySelectorAll('#cvChinhRows > [data-chinh]').length > 1) { btn.closest('[data-chinh]').remove(); recalcCvTongCong(); }
      });
    }

    area.innerHTML = `
      <div class="card" id="lenhFormCard">
        <h3 style="margin-top:0;">Chỉ định sản xuất</h3>
        <form id="lenhForm">
          <div class="form-grid">
            <div class="form-row"><label>Tên sản phẩm *</label><input name="tenSanPham" required></div>
            ${/* v8.35: tên IN LÊN NHÃN/TEM của sản phẩm - gõ tự do, có thể khác "Tên sản phẩm" dùng nội bộ.
                 Không bắt buộc; để trống thì bản in vẫn in nhãn với ô trống để xưởng ghi tay. */''}
            <div class="form-row"><label>Tên sản phẩm trên tem</label><input name="tenSanPhamTem" placeholder="Tên sẽ in lên nhãn/tem sản phẩm"></div>
            <div class="form-row"><label>Mã đơn hàng</label><input id="inpMaDHPreview" value="(đang tạo mã...)" disabled title="Mã đơn hàng do hệ thống tự sinh — chỉ ghi vào CSDL khi bấm Lưu"></div>
            <div class="form-row"><label>Size</label><input name="size" placeholder="VD: 9M - 4Y"></div>
            ${/* v6.43: Khách hàng GÕ TỰ DO. Gõ trùng tên có trong danh mục -> vẫn lưu khóa nối như cũ
                  (công nợ/lọc theo khách không đứt). Gõ tên lạ -> lưu chữ vào riêng lệnh này, KHÔNG
                  đẻ thêm bản ghi trong Danh mục khách hàng. Nút "+ Mới" giữ lại cho ai muốn thêm hẳn
                  vào danh mục. */''}
            <div class="form-row"><label>Khách hàng</label>
              <div style="display:flex;gap:4px;align-items:center;">
                <input name="khachHangText" id="inpKhachHang" list="dlKhachHangLenh" style="flex:1;" placeholder="Gõ tên khách (có sẵn hoặc tên mới)" autocomplete="off">
                <button type="button" class="btn small secondary" id="btnAddKH" title="Thêm hẳn khách này vào Danh mục khách hàng">+ Mới</button>
              </div>
              <datalist id="dlKhachHangLenh">${dm.khachHang.map(k => `<option value="${escapeHtml(k.TenKhachHang)}">`).join('')}</datalist>
              <div class="empty-hint" style="padding:2px 0 0;">Tên chưa có trong danh mục vẫn lưu được — chỉ hiện ở lệnh này và các bản in, không thêm vào danh mục.</div></div>
            <div class="form-row"><label>Ngày đặt</label><input type="date" name="ngayDat" value="${homNayISO()}"></div>
            <div class="form-row"><label>Deadline ra hàng *</label><input type="date" name="ngayGiao" required></div>
            <!-- v5.13 (muc 1.1.2): "He so quy doi" MOI, khai bao 1 lan o day - dung CHUNG cho cong doan
                 Cat sau nay thay vi nhap tay tung cay/tung lan Ghi tien do - xem renderStageFields('CAT'). -->
            ${/* 🔴 v9.85 — xem khối ghi chú ở form Sửa lệnh. Ô này là SỐ CÁI TRONG 1 RI; ô "Đơn vị quy đổi"
                 đã bỏ khỏi form (bảng danh mục và cột trong CSDL vẫn giữ nguyên cho lệnh cũ). */''}
            ${/* 🔴 v9.88: BẮT BUỘC nhập và phải KHÁC 1 (xem loiHeSoQuyDoi ở đầu file). Bỏ value="1" —
                 giá trị mặc định cũ chính là thứ làm ai cũng bấm Lưu mà không khai. */''}
            <div class="form-row"><label>Hệ số quy đổi (số cái trong 1 ri) <span style="color:#c62828;">*</span></label><input id="inpHeSoQuyDoi" name="heSoQuyDoi" type="number" min="0" step="0.001" value="" placeholder="Bắt buộc — VD: 5" required>
              <span style="color:#5f6368;font-size:12px;">Dùng quy đổi Ri → Cái ở Đóng gói / Kho nhập. VD dải 3-7 có 5 size → 5. <b style="color:#c62828;">Bắt buộc nhập và phải khác 1</b> — để 1 nghĩa là 1 ri = 1 cái, ô Ri sẽ bị khoá.</span></div>
            ${oDonViTinhLenhHtml('inpDonViTinh', null)}
            <div class="form-row"><label>Ảnh sản phẩm</label><input type="file" name="anhFile" accept="image/*"></div>
            ${oThietKeHtml('', null)}
            <div class="form-row"><label>Kỹ thuật rập</label>
              <div style="display:flex;gap:4px;"><input name="kyThuatRap" id="inpKyThuatRap" placeholder="Chọn NV hoặc gõ tên" style="flex:1;"><select id="selKyThuatRap" title="Chọn từ danh sách nhân viên bộ phận Kỹ thuật" style="max-width:130px;"><option value="">↧ NV</option>${opt(nhanVienBoPhan('ky thuat'), 'HoTen', 'HoTen')}</select></div></div>
            ${/* v9.67: nhân viên may mẫu — chọn trong danh sách NV (FK), 1 lệnh = 1 sản phẩm "May mẫu" vào thưởng theo SP. */''}
            <div class="form-row"><label>Nhân viên may mẫu <span style="font-weight:normal;color:#5f6368;">(thưởng theo SP tự động)</span></label>
              ${oNhanVienMayMauHtml('inpNhanVienMayMau', null, null, 1)}</div>   ${/* v10.69: lệnh mới mặc định SL = 1 */''}
          </div>
          <div class="form-row"><label>Có in thêu</label><label style="font-weight:normal;"><input type="checkbox" id="chkCoInTheu"> Đơn hàng này có công đoạn in/thêu (bỏ trống = bỏ qua 2 công đoạn Giao/Nhận in thêu)</label></div>
          <div class="form-row"><label>Dòng hình in</label><input name="dongHinhIn" placeholder="VD: In ngực trái logo ABC, in lưng sau chữ XYZ..."></div>
          ${/* v5.92: xem trước + xóa ảnh ngay khi chọn. v6.02: NHIỀU ảnh (xem anhHinhInBoxHtml). */''}
          <div class="form-row"><label>Ảnh hình in thêu (tuỳ chọn — thêm được nhiều ảnh)</label>${anhHinhInBoxHtml('ahiMoi')}</div>
          <div class="form-row"><label>Ghi chú (LƯU Ý)</label><textarea name="ghiChuLenh" rows="2"></textarea></div>
          <div class="form-row"><label>Mác</label><input name="mac" placeholder="VD: Mác MQ sườn áo, thẻ bài MQ... (nhập tự do)"></div>
          <div class="form-row"><label>Phụ kiện (nhập tự do, mỗi dòng 1 loại — có thể thêm nhiều dòng)</label>${phuKienBoxHtml('')}</div>

          <div class="form-row"><label>Cấu trúc vải (mỗi khối là 1 màu chính, màu phối nằm trong khối đó)</label>
            <div id="cvChinhRows">${chinhBlockHtml()}</div>
            <button type="button" class="btn small secondary" id="btnAddChinh">+ Thêm màu chính</button>
            <!-- v5.13 (muc 1.1.3.1): hang Tong cong - xem recalcCvTongCong(). Tu v5.19: 1 span duy nhat
                 (xem ghi chu tai chinhBlockHtmlEdit/cvTongCongValEdit ve ly do bo 2-span hardcode don vi). -->
            <div class="sub-total" style="margin-top:8px;">Tổng cộng: <span id="cvTongCongVal">0 Cái</span></div>
          </div>

          <div style="margin-top:14px;"><button type="submit" class="btn">LƯU LỆNH SẢN XUẤT</button></div>
        </form>
      </div>
      <div id="lenhResult"></div>`;

    wireChinhCard(area.querySelector('[data-chinh]'));
    wirePhoiBox(area.querySelector('[data-chinh]'));
    wireChinhRemove();
    wirePhuKienBox(area);   // v5.42
    document.getElementById('inpHeSoQuyDoi').addEventListener('input', recalcCvTongCong);
    // v5.27 (1.1b): them khach hang moi ngay tren form Ra lenh.
    document.getElementById('btnAddKH').addEventListener('click', addKhachHangInline);
    // v5.27 (1.1c): chon NV thiet ke / ra rap tu danh sach nhan vien (HRM) -> dien vao o ten (van go tay duoc).
    const wireNvPick = (selId, inpId) => { const s = document.getElementById(selId); if (s) s.addEventListener('change', () => { if (s.value) { document.getElementById(inpId).value = s.value; s.value = ''; } }); };
    wireNvPick('selThietKe', 'inpThietKe');
    wireNvPick('selKyThuatRap', 'inpKyThuatRap');
    wireThietKeCTV(area, '');   // v9.70
    wireMayMauSP(area, 'inpNhanVienMayMau', area.querySelector('input[name="ngayDat"]'));   // v9.76
    // v6.02: hộp NHIỀU ảnh hình in ở form RA LỆNH (ảnh tải lên ngay khi chọn, xóa từng ảnh bằng nút ×).
    const wAnhHinhInMoi = wireAnhHinhInBox('ahiMoi', []);
    // v5.27.1: xem truoc Ma DH tu sinh NGAY (chua luu). Chi hien thi - ma that sinh lai luc Luu.
    apiGet('/api/qlsx/next-madh').then(r => { const el = document.getElementById('inpMaDHPreview'); if (el && r.data && r.data.maDH) el.value = r.data.maDH + ' (tự sinh khi lưu)'; }).catch(() => { const el = document.getElementById('inpMaDHPreview'); if (el) el.value = '(tự động sinh khi lưu)'; });
    /* v9.85: ô "Đơn vị quy đổi" đã bỏ khỏi form ⇒ không còn listener tự điền hệ số. Hệ số gõ tay. */
    document.getElementById('btnAddChinh').addEventListener('click', () => {
      document.getElementById('cvChinhRows').insertAdjacentHTML('beforeend', chinhBlockHtml());
      const newCard = document.getElementById('cvChinhRows').lastElementChild;
      wireChinhCard(newCard);
      wirePhoiBox(newCard);
      wireChinhRemove();
      recalcCvTongCong();
    });

    document.getElementById('lenhForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      /* 🔴 v9.88: chặn TRƯỚC mọi việc khác (kể cả upload ảnh) — nói rõ lý do rồi đưa con trỏ về đúng ô. */
      const loiHS = loiHeSoQuyDoi(fd.get('heSoQuyDoi'));
      if (loiHS) {
        toast(loiHS, 'error');
        const oHS = document.getElementById('inpHeSoQuyDoi');
        if (oHS) { oHS.focus(); oHS.select(); }
        return;
      }
      try {
        let anhSanPham = '';
        const file = fd.get('anhFile');
        if (file && file.size) anhSanPham = await uploadFile(file, 'donhang');

        // v5.5: "Hinh in" them chuc nang tai anh len - van giu nguyen o chu DongHinhIn.
        // v6.02: NHIỀU ảnh — lấy danh sách từ hộp ảnh (đã tải lên lúc chọn), nối bằng '\n'.
        const anhHinhIn = noiAnhHinhIn(wAnhHinhInMoi.layDanhSach());

        // v5.2: upload anh RIENG cho tung mau chinh (tuan tu, Promise.all de khong cho nhau qua lau).
        // v5.13: Loai vai/Mau chinh+phoi doc qua getSearchableValue() (o go-tim, khong con la <select>).
        const chiTietVai = await Promise.all(Array.from(area.querySelectorAll('#cvChinhRows > [data-chinh]')).map(async card => {
          // v5.27 (1.1e): anh mau da paste san (upload -> .cv-anh-url) hoac chon file (upload luc luu).
          let anhMau = (card.querySelector('.cv-anh-url') && card.querySelector('.cv-anh-url').value) || '';
          const anhFile = card.querySelector('.cv-anh').files[0];
          if (!anhMau && anhFile) anhMau = await uploadFile(anhFile, 'mausac');
          return {
            // v5.27/v5.27.1: loai vai + mau deu go tu do (chi tham khao); MauSacID/LoaiVaiID = null.
            tenLoaiVaiTuDo: (card.querySelector('.cv-loaitudo').value || '').trim() || null,
            loaiVaiId: null,
            tenMauTuDo: (card.querySelector('.cv-mautudo').value || '').trim() || null,
            mauSacId: null,
            ghiChu: (card.querySelector('.cv-ghichu').value || '').trim() || null,
            donVi: card.querySelector('.cv-donvi').value,
            soLuong: soTuDo(card.querySelector('.cv-sl').value),   // v6.44: ô chữ, hiểu cả dấu phẩy
            anhMau,
            // v5.7: phoi khong co o SL/DVT o form nay - gui co dinh donVi:null, soLuong:0.
            phoi: Array.from(card.querySelectorAll('[data-phoirow]')).map(r => ({
              tenLoaiVaiTuDo: (r.querySelector('.ph-loaitudo').value || '').trim() || null,
              loaiVaiId: null,
              tenMauTuDo: (r.querySelector('.ph-mautudo').value || '').trim() || null,
              mauSacId: null,
              donVi: null,
              soLuong: 0
            }))
          };
        }));

        const dvtMoi = docDonViTinhLenh(document, 'inpDonViTinh');   // v10.74: BẮT BUỘC
        if (!dvtMoi) return;
        // v5.13 (muc 1.1.1/1.1.2): bo gui "tongSoLuong" (backend tu tinh tu chiTietVai, xem POST /orders
        // trong qlsx.js) - them gui "heSoQuyDoi".
        const res = await apiPost('/api/qlsx/orders', {
          tenSanPham: fd.get('tenSanPham'), size: fd.get('size'),
          tenSanPhamTem: fd.get('tenSanPhamTem'),   // v8.35: tên in lên nhãn/tem SP (tự do, được để trống)
          ...tachKhachHang(fd.get('khachHangText')),   // v6.43: -> { khachHangId, tenKhachHangTuDo }
          ngayDat: fd.get('ngayDat'), ngayGiao: fd.get('ngayGiao'),
          anhSanPham, heSoQuyDoi: Number(fd.get('heSoQuyDoi')),   // v9.88: đã qua loiHeSoQuyDoi() ở trên — KHÔNG còn "|| 1"
          donViQuyDoiId: null,   // v9.85: ô đã bỏ khỏi form Ra lệnh; lệnh mới không gắn đơn vị quy đổi
          thietKeVien: fd.get('thietKeVien'), kyThuatRap: fd.get('kyThuatRap'),
          nhanVienMayMauId: document.getElementById('inpNhanVienMayMau').value || null,   // v9.67
          mayMauTenSP: document.getElementById('inpNhanVienMayMauSP').value || null,   // v9.76
          mayMauSoLuong: docSLMayMau(document, 'inpNhanVienMayMau'),   // v10.69
          donViTinh: dvtMoi,   // v10.72 · v10.74: BẮT BUỘC (đã kiểm ở trên)
          congTacVienId: docCongTacVien(area, ''),   // v9.70
          dongHinhIn: fd.get('dongHinhIn'), anhHinhIn, ghiChuLenh: fd.get('ghiChuLenh'),
          coInTheu: document.getElementById('chkCoInTheu') ? document.getElementById('chkCoInTheu').checked : false,   // v5.33
          mac: fd.get('mac') || null, phuLieu: readPhuKien(area),   // v5.42
          chiTietVai
        });

        toast('Đã tạo lệnh sản xuất ' + res.data.maDH + '.', 'success');
        baoMayMau(res);   // v9.67
        // v5.8: an form vua nop (khong chi hien ket qua BEN CANH no) - fix "refresh về trang trắng,
        // hiện tại đang lưu lại cấu trúc vải từ phiên trước" (yeu cau v5.8): truoc day #lenhForm van
        // hien nguyen voi du lieu VUA nop ngay canh khung "Đã tạo lệnh", de nguoi dung de hieu nham la
        // trang "không refresh". renderLenhForm() (goi khi bam "Tạo lệnh mới") thay THE TOAN BO
        // area.innerHTML nen tu ve lai form trang - khong can sua gi them o do.
        const oldFormCard = document.getElementById('lenhFormCard');
        if (oldFormCard) oldFormCard.style.display = 'none';
        document.getElementById('lenhResult').innerHTML = `<div class="card" style="background:#eef8ee;border-color:#c8e6c9;">
          <h3 style="margin-top:0;">Đã tạo lệnh sản xuất ${escapeHtml(res.data.maDH)}</h3>
          <button type="button" class="btn" id="btnPrintLenhMoi">🖨️ In lệnh sản xuất</button>
          <button type="button" class="btn secondary" id="btnLenhTiep">Tạo lệnh mới</button>
        </div>`;
        document.getElementById('btnPrintLenhMoi').addEventListener('click', () => printLenhSanXuat(res.data.maDH));
        document.getElementById('btnLenhTiep').addEventListener('click', renderLenhForm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // In "Lệnh sản xuất" theo bố cục mẫu file "CHỈ ĐỊNH SẢN XUẤT.docx" - phần "Vải áo"/"Vải quần + cổ +
  // túi" cố định của file mẫu được tổng quát thành 1 bảng "Cấu trúc vải" động (hệ thống hiện chưa có
  // trường phân biệt vị trí sử dụng áo/quần theo từng dòng vải), và "Hình in" hiển thị dạng dòng chữ
  // (dòng hình in) theo đúng nội dung nhập ở form, không phải 4 ô ảnh như bản mẫu gốc.
  async function printLenhSanXuat(maDH) {
    // v5.8: khong con can meo "mo cua so TRUOC khi goi API" (chi de phong popup blocker cua
    // window.open() - xem ghi chu printHtml() trong common.js) vi in nay qua <iframe> an, khong bi
    // popup blocker chi phoi bat ke goi truoc hay sau await.
    let res;
    try {
      res = await apiGet(`/api/qlsx/orders/${maDH}/lenh`);
    } catch (e) {
      toast('Lỗi khi lấy dữ liệu lệnh sản xuất: ' + e.message, 'error');
      return;
    }
    const o = res.data;
    const chiTietVai = o.chiTietVai || [];
    // v5.40: THAY bố cục in .docx cũ — in "Chỉ định sản xuất" theo 2 mẫu Excel, TỰ CHỌN theo SỐ MÀU CHÍNH
    // (mỗi phần tử chiTietVai = 1 màu chính; phối lồng bên trong): 1 màu -> buildForm1Mau; >1 -> buildFormNhieuMau.
    // (Bố cục in .docx cũ đã gỡ bỏ; xem 2 hàm buildForm1Mau/buildFormNhieuMau ngay bên dưới hàm này.)
    if (chiTietVai.length > 1) return printHtml('Chỉ định sản xuất - ' + maDH, buildFormNhieuMau(o, chiTietVai));
    return printHtml('Chỉ định sản xuất - ' + maDH, buildForm1Mau(o, chiTietVai));
  }

  // v5.40: 2 hàm dựng form in "Chỉ định sản xuất" theo bố cục FORM CHỈ ĐỊNH SẢN XUẤT.xlsx.
  // Dùng chung nguồn dữ liệu /orders/:maDH/lenh. Field không có nguồn (Phụ liệu, Nhà in) để trống cho ghi tay.
  function joinLoaiMau(loai, mau) {
    return [loai, mau].filter(x => x != null && String(x).trim() !== '').map(escapeHtml).join(' - ');
  }
  function lenhFabricPhoi(c) {
    return (c.phoi && c.phoi.length)
      ? c.phoi.map(p => joinLoaiMau(p.TenLoaiVaiTuDo || p.TenLoaiVai, p.TenMauTuDo || p.TenMau)).filter(Boolean).join(', ')
      : '';
  }
  /* v5.92: ô chọn "Nhân viên thiết kế" và "Kỹ thuật rập" CHỈ liệt kê nhân viên BỘ PHẬN KỸ THUẬT
     (trước đây đổ toàn bộ nhân viên công ty nên rất dài và dễ chọn nhầm).
     So khớp bỏ dấu + chữ thường nên "Kỹ thuật", "Ky thuat", "Phòng Kỹ Thuật"... đều nhận.
     AN TOÀN: nếu công ty CHƯA khai bộ phận nào tên kỹ thuật thì trả về TOÀN BỘ danh sách như cũ —
     tránh trường hợp danh sách rỗng làm không nhập nổi lệnh sản xuất. */
  /* v9.70 (Nguyen 16/11): Thiết kế chọn NV bộ phận THIẾT KẾ, Kỹ thuật rập chọn NV bộ phận KỸ THUẬT — trước đây cả hai
     ô cùng lọc "ky thuat". Lọc theo TÊN bộ phận không dấu (boDau của common.js); bộ phận không có ai ⇒ lùi về toàn bộ
     (không để ô chọn trống câm). Tên bộ phận là DỮ LIỆU (Danh mục → Bộ phận): "Thiết kế", "Kỹ thuật". */
  function nhanVienBoPhan(tuKhoa) {
    const ds = (dm.nhanVien || []).filter(nv => boDau(nv.TenBoPhan).includes(tuKhoa));
    return ds.length ? ds : (dm.nhanVien || []);
  }
  function nhanVienKyThuat() { return nhanVienBoPhan('ky thuat'); }
  /* v9.70 — Ô "Thiết kế" + dấu tích "Cộng tác viên": tích ⇒ chọn trong danh mục CTV (dm.congTacVien, đang hợp tác);
     không tích ⇒ NV bộ phận Thiết kế (hoặc gõ tay như cũ). CTV được chọn thì ô tên (thietKeVien) tự = tên CTV để
     bản in / danh sách lệnh vẫn hiện tên. sfx = '' (form Ra lệnh) | 'Edit' (form Sửa). */
  function oThietKeHtml(sfx, detail) {
    const ctvId = detail && detail.CongTacVienID ? String(detail.CongTacVienID) : '';
    const dsCTV = dm.congTacVien || [];
    const coTrongDS = dsCTV.some(c => String(c.CongTacVienID) === ctvId);
    return `<div class="form-row"><label for="inpThietKe${sfx}">Thiết kế
        <span style="font-weight:normal;margin-left:10px;"><input type="checkbox" id="chkCTV${sfx}" ${ctvId ? 'checked' : ''}> <label for="chkCTV${sfx}" style="display:inline;font-weight:normal;">Cộng tác viên</label></span></label>
      <div id="tkNV${sfx}" style="display:${ctvId ? 'none' : 'flex'};gap:4px;"><input name="thietKeVien" id="inpThietKe${sfx}" value="${escapeHtml((detail && detail.ThietKeVien) || '')}" placeholder="Chọn NV bộ phận Thiết kế hoặc gõ tên" style="flex:1;"><select id="selThietKe${sfx}" title="Chọn từ danh sách nhân viên bộ phận Thiết kế" style="max-width:130px;"><option value="">↧ NV</option>${opt(nhanVienBoPhan('thiet ke'), 'HoTen', 'HoTen')}</select></div>
      <div id="tkCTV${sfx}" style="display:${ctvId ? 'block' : 'none'};"><select id="selCTV${sfx}" style="width:100%;"><option value="">-- Chọn cộng tác viên (Danh mục → Cộng tác viên thiết kế) --</option>
        ${dsCTV.map(c => `<option value="${c.CongTacVienID}" ${String(c.CongTacVienID) === ctvId ? 'selected' : ''}>${escapeHtml(c.TenCTV)}${c.DonGiaThietKe ? ' — ' + fmtNumber(c.DonGiaThietKe) + ' đ/lệnh' : ''}</option>`).join('')}
        ${ctvId && !coTrongDS ? `<option value="${ctvId}" selected>${escapeHtml((detail && detail.TenCongTacVien) || ('CTV #' + ctvId))} (đã ngừng hợp tác)</option>` : ''}</select></div></div>`;
  }
  function wireThietKeCTV(root, sfx) {
    const chk = root.querySelector('#chkCTV' + sfx), khungNV = root.querySelector('#tkNV' + sfx), khungCTV = root.querySelector('#tkCTV' + sfx), sel = root.querySelector('#selCTV' + sfx), inp = root.querySelector('#inpThietKe' + sfx);
    if (!chk || !khungNV || !khungCTV || !sel || !inp) return;
    const ap = () => { khungNV.style.display = chk.checked ? 'none' : 'flex'; khungCTV.style.display = chk.checked ? 'block' : 'none'; };
    chk.addEventListener('change', () => { ap(); if (!chk.checked) sel.value = ''; });
    sel.addEventListener('change', () => { const o = sel.options[sel.selectedIndex]; if (sel.value && o) inp.value = o.textContent.split(' — ')[0].replace(/ \(đã ngừng hợp tác\)$/, '').trim(); });
    ap();
  }
  /* Giá trị congTacVienId gửi lên: tích + có chọn ⇒ id; còn lại null (= không phải CTV, máy chủ ghi NULL). */
  function docCongTacVien(root, sfx) {
    const chk = root.querySelector('#chkCTV' + sfx), sel = root.querySelector('#selCTV' + sfx);
    return chk && chk.checked && sel && sel.value ? sel.value : null;
  }
  /* ================================================================================================
     🔴 v10.72 — ĐƠN VỊ TÍNH CỦA LỆNH (Nguyen 7/12/2026)

     Chuyện: chi phí chung nay khác nhau theo đơn vị — *"đóng gói: Bộ 2k, cái 1k. CFC bộ 6k, cái 3k"*.
     Nhưng giá thành CHỐT LÚC RỜI QC, tức TRƯỚC khi có thẻ kho; mà "Bộ / Cái" lâu nay chỉ nằm ở
     `TheKhoHangHoa.DonViCoBan` — đúng lúc cần thì kho chưa biết gì (chính anh chỉ ra).
     ⇒ Khai ngay tại Ra lệnh SX. Đây là nguồn DUY NHẤT có mặt từ lúc ra lệnh.

     Danh sách lấy từ `DanhMucDonViTinh` (dm.donViTinh — Cái · Bộ · Mét · Kg · Cuộn · Ri · Chiếc),
     KHÔNG gõ cứng hai lựa chọn "Bộ/Cái": mai có "Chiếc" thì khai ở Danh mục là xong (CLAUDE.md §7).
     Để trống = **Cái** — đúng hành vi của mọi lệnh đang chạy, nên lệnh cũ không đổi một đồng nào.
     Lệnh cũ có đơn vị lạ (không còn trong danh mục) vẫn giữ nguyên, thêm option riêng để không mất.
     ================================================================================================ */
  /* 🔴 v10.74 — CẤU PHẦN CỦA MỘT BỘ (Nguyen 7/12 chốt qua AskUserQuestion: cố định Áo + Quần).
     Phần tử ĐẦU TIÊN là CHUẨN ĐẾM BỘ: số của nó chính là số bộ ghi nhận cho màu đó (anh chọn "lấy
     dòng Áo làm chuẩn"). Các cấu phần sau chỉ lưu để đối chiếu.
     Bộ 3 món thì thêm vào mảng này — nhưng nhớ: thêm xong phải xem lại ô "Đã ghi / Còn lại" và trần
     SL sau Cắt, vì chúng đọc ô CHUẨN. */
  const CAU_PHAN_BO = ['Áo', 'Quần'];
  const TEN_DVT_BO = 'bộ';   // so khớp đã bỏ hoa/thường — CÙNG luật với backend (tinhGiaThanh)

  /* 🔴 v10.74 (Nguyen 7/12): *"Đơn vị tính của lệnh là BẮT BUỘC tránh bị quên"* — bỏ lựa chọn trống
     "(mặc định)". Ô trống là `disabled` nên không chọn lại được, `required` chặn lúc Gửi.
     Lệnh CŨ chưa khai thì ô để trống + dòng đỏ: mở form Sửa ra là buộc phải chọn mới lưu được —
     đúng ý "tránh quên", và cũng là cách duy nhất điền dần cho dữ liệu cũ.
     ⚠️ Vẫn KHÔNG đoán hộ ("tên có chữ bộ ⇒ Bộ"): đoán sai là đổi giá thành của lệnh đã chốt. */
  function oDonViTinhLenhHtml(id, chon) {
    const ds = (dm && dm.donViTinh) || [];
    const dv = String(chon || '').trim();
    const co = ds.some(x => String(x.TenDonVi || '').trim().toLowerCase() === dv.toLowerCase());
    return `<div class="form-row"><label>Đơn vị tính của lệnh <span style="color:#c62828;">*</span></label>
      <select id="${id}" name="donViTinh" required>
        <option value="" disabled ${dv ? '' : 'selected'}>-- Chọn đơn vị tính --</option>
        ${ds.map(x => `<option value="${escapeHtml(x.TenDonVi)}" ${dv && String(x.TenDonVi || '').trim().toLowerCase() === dv.toLowerCase() ? 'selected' : ''}>${escapeHtml(x.TenDonVi)}</option>`).join('')}
        ${dv && !co ? `<option value="${escapeHtml(dv)}" selected>${escapeHtml(dv)} (không còn trong danh mục)</option>` : ''}
      </select>
      <span style="color:#5f6368;font-size:12px;">Quyết định <b>chi phí chung</b> nào áp cho lệnh này (vd Đóng gói: Bộ 2.000đ / Cái 1.000đ), và <b>Bộ</b> thì công đoạn QC tách <b>${CAU_PHAN_BO.join(' / ')}</b>. Thêm đơn vị mới ở <b>Danh mục → Đơn vị tính</b>.</span>
      ${dv ? '' : '<div style="color:#c62828;font-size:12px;padding-top:2px;">🔴 Lệnh này chưa khai đơn vị tính — chọn rồi mới lưu được.</div>'}</div>`;
  }
  /* ================================================================================================
     🔴 v10.85 — Ô "CẮT Ở NHÀ" (migration_v929)

     Nguyen 11/12/2026: *"phải có 2 lựa chọn cắt ở nhà hay không. nếu cắt ở nhà vẫn lấy sổ cắt.
     không cắt ở nhà thì lấy màu ở khai màu tem nhãn."*

     Ô này quyết định NGUỒN DANH SÁCH MÀU của mọi công đoạn sau Cắt (May, QC, Đóng gói, Kho nhập):
       Cắt ở nhà (mặc định)  → sổ cắt, y như từ trước tới nay
       Không cắt ở nhà        → danh sách màu KHAI TAY ở Tem nhãn › Thông tin sản phẩm
     Lệnh giao cho nhà gia công cắt luôn thì không bao giờ có sổ cắt — không có ô này thì lưới nhập
     kho trống vĩnh viễn.

     Mặc định TÍCH (cắt ở nhà) cho lệnh mới và cho mọi lệnh cũ ⇒ không lệnh nào đổi hành vi.
     ================================================================================================ */
  /* 🔴 v10.85b (Nguyen 11/12/2026: *"nếu không cắt ở nhà thì công đoạn kỹ thuật SX chọn giao gia công
     (ghi chú là không cắt ở nhà)"*): HAI LỰA CHỌN TƯỜNG MINH, không phải một ô tích.
     Ô tích đơn ("Cắt ở nhà" có/không) đọc mập mờ khi chưa ai đụng vào — người dùng không phân biệt
     được "đã chọn cắt ở nhà" với "chưa trả lời". Hai nút tròn thì nhìn là biết đang ở trạng thái nào.
     `coCot === false` (chưa chạy migration_v929) ⇒ vẫn HIỆN nhưng khoá + nói rõ, không giấu đi
     (giấu thì người dùng tưởng phần mềm không có chức năng này — CLAUDE.md §0.1-4). */
  function oCatONhaHtml(id, catONha, coCot) {
    const o1 = catONha === undefined || catONha === null ? true : Number(catONha) !== 0;
    const khoa = coCot === false;
    const nut = (giaTri, nhan, mo) => `<label style="display:flex;gap:6px;align-items:flex-start;font-weight:400;flex:1;min-width:280px;">
        <input type="radio" name="${id}" value="${giaTri}" ${((giaTri === '1') === o1) ? 'checked' : ''} ${khoa ? 'disabled' : ''} style="margin-top:3px;">
        <span>${nhan}<br><span style="color:#5f6368;font-size:12px;">${mo}</span></span>
      </label>`;
    return `<div class="form-row" style="background:#f8f9fa;border:1px solid #e0e0e0;border-radius:4px;padding:8px 10px;">
      <label>Lệnh này làm ở đâu?</label>
      <div style="display:flex;gap:24px;flex-wrap:wrap;">
        ${nut('1', '<b>Cắt ở nhà</b>', 'Luồng như hiện tại: Kỹ thuật → <b>Cắt</b> → … → Kho nhập. Màu lấy từ <b>sổ cắt</b>.')}
        ${nut('0', '<b>Giao gia công</b> — nhà gia công làm từ đầu, kể cả cắt', 'Chọn nhà gia công ở ô ngay dưới. Bấm Gửi: lệnh sang <b>Giao gia công</b> (bỏ Cắt), rồi từ đó sang <b>thẳng Kho nhập</b> (bỏ Nhận GC / May / QC / Đóng gói / In thêu). Kho nhập lấy màu từ <b>Khai màu ở Tem nhãn › Thông tin sản phẩm</b>; tiền gia công tính theo <b>SL nhập kho</b>.')}
      </div>
      ${khoa ? '<div style="color:#c62828;font-size:12px;padding-top:4px;">🔴 Máy chủ chưa chạy <b>migration_v929.sql</b> nên lựa chọn này chưa lưu được — mọi lệnh đang được coi là <b>cắt ở nhà</b>.</div>' : ''}</div>`;
  }
  /* Đọc lựa chọn. Chưa chạy migration (bị khoá) hoặc màn hình không hiện khối này ⇒ trả `undefined`
     = KHÔNG gửi lên ⇒ máy chủ giữ nguyên giá trị đang lưu. Phải phân biệt được "người dùng chọn cắt
     ở nhà" với "màn hình không hỏi" — nhập nhèm hai thứ đó là âm thầm đổi nguồn màu của lệnh. */
  function docCatONha(root, id) {
    const r = root && root.querySelector ? root : document;
    const chon = r.querySelector(`input[name="${id}"]:checked`);
    if (!chon || chon.disabled) return undefined;
    return chon.value === '1' ? 1 : 0;
  }

  /* Đọc + kiểm ô ĐVT trước khi gửi. Trả '' và báo đỏ nếu chưa chọn (nơi gọi `return`). */
  function docDonViTinhLenh(root, id) {
    const o = root.querySelector ? root.querySelector('#' + id) : document.getElementById(id);
    const v = String((o && o.value) || '').trim();
    if (!v) { toast('Chưa chọn Đơn vị tính của lệnh — bắt buộc (quyết định chi phí chung và cách ghi QC).', 'error'); if (o) o.focus(); }
    return v;
  }

  /* v9.67: ô chọn "Nhân viên may mẫu" — TOÀN BỘ nhân viên đang làm (dm.nhanVien), giá trị = NhanVienID (FK),
     có mã + bộ phận để không nhầm người trùng tên. Người đã nghỉ mà lệnh cũ còn gắn: thêm option riêng để không mất. */
  function oNhanVienMayMauHtml(id, chonId, tenSPChon, slChon) {
    const ds = dm.nhanVien || [];
    const co = ds.some(nv => String(nv.NhanVienID) === String(chonId || ''));
    /* v9.76: + ô chọn SẢN PHẨM theo danh mục hợp đồng của người may mẫu (vd "May mẫu áo" / "May mẫu quần" đơn giá khác).
       Nạp qua wireMayMauSP() sau khi vẽ; giá trị = TenSanPham (khóa khớp đơn giá). Trống = luật cũ (dòng có chữ "mẫu").
       v10.69 (Nguyen 7/12): + ô SỐ LƯỢNG, mặc định 1. Thưởng = SL × đơn giá của sản phẩm đã chọn. Lệnh cũ
       không có số nào ⇒ hiện 1, đúng hành vi trước đây. */
    const sl = Number(slChon) >= 1 ? Math.floor(Number(slChon)) : 1;
    return `<select id="${id}" style="width:100%;">
      <option value="">-- Không chỉ định --</option>
      ${ds.map(nv => `<option value="${nv.NhanVienID}" ${String(nv.NhanVienID) === String(chonId || '') ? 'selected' : ''}>${escapeHtml(nv.HoTen)}${nv.MaNhanVien ? ' (' + escapeHtml(nv.MaNhanVien) + ')' : ''}${nv.TenBoPhan ? ' — ' + escapeHtml(nv.TenBoPhan) : ''}</option>`).join('')}
      ${chonId && !co ? `<option value="${chonId}" selected>NV #${chonId} (không còn trong danh sách đang làm)</option>` : ''}
    </select>
    <div style="display:flex;gap:6px;margin-top:4px;align-items:center;">
      <select id="${id}SP" data-chon="${escapeHtml(tenSPChon || '')}" style="flex:1;min-width:0;" title="Sản phẩm may mẫu theo danh mục hợp đồng của người này — quyết định đơn giá thưởng"><option value="">-- Sản phẩm may mẫu: theo hợp đồng (tự chọn dòng có chữ "mẫu") --</option></select>
      <span style="white-space:nowrap;color:#5f6368;">SL</span>
      <input type="number" id="${id}SL" value="${sl}" min="1" step="1" style="width:80px;" title="Số lượng mẫu của lệnh này — thưởng = SL × đơn giá. Mặc định 1.">
    </div>
    <div class="empty-hint" id="${id}TT" style="text-align:left;margin-top:2px;"></div>`;
  }
  /* v9.76: nạp danh mục SP của hợp đồng người may mẫu vào ô #<id>SP mỗi khi đổi người; giữ lựa chọn cũ nếu còn trong danh mục. */
  function wireMayMauSP(root, id, oNgay) {
    const selNV = root.querySelector('#' + id), selSP = root.querySelector('#' + id + 'SP');
    if (!selNV || !selSP) return;
    const oSL = root.querySelector('#' + id + 'SL');          // v10.69
    const oTT = root.querySelector('#' + id + 'TT');          // v10.69: dòng "SL × đơn giá = tổng"
    let giaCua = new Map();                                   // tên SP -> đơn giá (của người đang chọn)
    /* v10.69: tính nhẩm NGAY trên form — người lập lệnh thấy tiền trước khi bấm Lưu, không phải đợi
       toast sau khi lưu rồi mới biết gõ nhầm số lượng. Chỉ hiển thị, tiền thật vẫn do bảng lương tính. */
    const veTien = () => {
      if (!oTT) return;
      const sl = Math.max(1, Math.floor(Number(oSL && oSL.value) || 1));
      if (!selNV.value) { oTT.textContent = ''; return; }
      const ten = selSP.value || '';
      if (!ten || !giaCua.has(ten)) { oTT.textContent = 'Số lượng ' + fmtNumber(sl) + ' — đơn giá lấy theo hợp đồng lúc tính lương.'; return; }
      const dg = giaCua.get(ten);
      oTT.textContent = `Thưởng tạm tính: ${fmtNumber(sl)} × ${fmtNumber(dg)} đ = ${fmtNumber(Math.round(sl * dg))} đ`;
    };
    const nap = async () => {
      const nv = selNV.value, cu = selSP.value || selSP.dataset.chon || '';
      selSP.innerHTML = '<option value="">-- Sản phẩm may mẫu: theo hợp đồng (tự chọn dòng có chữ "mẫu") --</option>';
      giaCua = new Map();
      if (!nv) { veTien(); return; }
      try {
        const hd = (await apiGet(`/api/qlsx/maymau/sanpham?nhanVienId=${nv}&ngay=${(oNgay && oNgay.value) || ''}`)).data;
        if (!hd.hopDongId) { selSP.innerHTML += '<option value="" disabled>(người này chưa có hợp đồng hiệu lực)</option>'; veTien(); return; }
        if (!hd.theoSanPham) selSP.innerHTML += '<option value="" disabled>(hợp đồng không có kiểu thưởng Theo sản phẩm — sẽ không tính tiền)</option>';
        hd.sanPham.forEach(sp => {
          giaCua.set(sp.TenSanPham, Number(sp.DonGia) || 0);
          selSP.innerHTML += `<option value="${escapeHtml(sp.TenSanPham)}" ${sp.TenSanPham === cu ? 'selected' : ''}>${escapeHtml(sp.TenSanPham)} — ${fmtNumber(sp.DonGia)} đ</option>`;
        });
        if (cu && selSP.value !== cu) selSP.innerHTML += `<option value="${escapeHtml(cu)}" selected>${escapeHtml(cu)} (không còn trong danh mục hợp đồng — 0 đ)</option>`;
      } catch (e) { toast('Không nạp được danh mục sản phẩm may mẫu: ' + e.message, 'error'); }
      veTien();
    };
    selNV.addEventListener('change', nap);
    selSP.addEventListener('change', veTien);                 // v10.69
    if (oSL) oSL.addEventListener('input', veTien);           // v10.69
    if (oNgay) oNgay.addEventListener('change', nap);
    nap();
  }
  /* v10.69: đọc ô SL của một form may mẫu — chuẩn hoá Y HỆT backend (slMayMau trong
     utils/sanLuongTheoLenh.js): trống / sai / < 1 ⇒ 1. Hai bên lệch luật là người dùng thấy một đằng,
     lương tính một nẻo. */
  function docSLMayMau(root, id) {
    const o = root.querySelector('#' + id + 'SL');
    const n = Math.floor(Number(o && o.value));
    return Number.isFinite(n) && n >= 1 ? n : 1;
  }

  /* ================================================================================================
     v9.67 — TAB "SẢN LƯỢNG THEO LỆNH" (ảnh, video, may mẫu... ⇒ thưởng theo sản phẩm TỰ ĐỘNG)
     Nguyen 16/11: "cập nhật ảnh, video gán theo lệnh sản xuất — số lượng ảnh, video theo danh mục trong
     ký hợp đồng KPI theo sản phẩm (SL × đơn giá), phần tính lương cập nhật từ đây, không cập nhật tay."
     Một dòng = lệnh + người + sản phẩm (CHỈ tên trong danh mục hợp đồng hiệu lực của người đó — tên khớp
     mới có đơn giá) + SL + ngày (quyết định tháng lương). Dòng Nguon='MayMau' tự sinh từ ô "Nhân viên
     may mẫu" của lệnh — hiện để đối chiếu, không sửa/xóa ở đây. Ghi xong, bảng lương tháng đó tự tính
     lại (v9.53) — tab Tính lương › Đánh giá KPI / sản phẩm chỉ còn xem phần này.
     ================================================================================================ */
  async function renderSanLuongTheoLenh(perm) {
    const body = document.getElementById('qBody');
    const h = new Date();
    const st = renderSanLuongTheoLenh.st || (renderSanLuongTheoLenh.st = { nam: h.getFullYear(), thang: h.getMonth() + 1 });
    const nvAll = dm.nhanVien || [];
    body.innerHTML = `<div class="card">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <label>Tháng <select id="slThang">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${st.thang === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>
        <label>Năm <input type="number" id="slNam" value="${st.nam}" style="width:80px;"></label>
        ${perm.canCreate ? '<button type="button" class="btn" id="slThem">＋ Ghi sản lượng</button>' : ''}
        <span style="color:#5f6368;font-size:12px;">Đơn giá tra từ <b>danh mục sản phẩm của hợp đồng</b> (Nhân sự → Hợp đồng, kiểu thưởng "Theo sản phẩm"). Tên không khớp = 0 đ.</span>
      </div>
      <div id="slBang" style="margin-top:10px;"><div class="empty-hint">Đang tải...</div></div>
    </div>`;
    const taiLai = async () => {
      st.thang = parseInt(body.querySelector('#slThang').value, 10); st.nam = parseInt(body.querySelector('#slNam').value, 10) || h.getFullYear();
      const khung = body.querySelector('#slBang');
      let d;
      try { d = (await apiGet(`/api/qlsx/sanluong?nam=${st.nam}&thang=${st.thang}`)).data; }
      catch (e) { khung.innerHTML = `<div class="empty-hint">${escapeHtml(e.message)}</div>`; return; }
      const rows = d.rows || [];
      const tongNV = (d.tongTheoNV || []).map(x => ({ ...x, HoTen: (nvAll.find(n => String(n.NhanVienID) === String(x.NhanVienID)) || {}).HoTen || ('NV #' + x.NhanVienID) }));
      khung.innerHTML = `
        ${tongNV.length ? `<div style="margin-bottom:8px;font-size:13px;"><b>Tổng tháng ${st.thang}/${st.nam}:</b> ${tongNV.map(x => `${escapeHtml(x.HoTen)}: <b>${fmtNumber(x.Tien)}</b> đ`).join(' · ')}</div>` : ''}
        <div style="overflow:auto;"><table style="font-size:13px;min-width:900px;"><thead><tr>
          <th style="width:36px;">STT</th><th>Ngày</th><th style="width:48px;">Ảnh</th><th>Lệnh SX</th><th>Mã rập</th><th>Nhân viên</th><th>Sản phẩm</th><th style="text-align:right;">SL</th><th style="text-align:right;">Đơn giá HĐ</th><th style="text-align:right;">Thành tiền</th><th>Nguồn</th><th>Ghi chú</th><th style="width:110px;"></th>
        </tr></thead><tbody>
        ${rows.map((r, i) => `<tr data-id="${r.ID}">
          <td style="text-align:center;">${i + 1}</td><td>${fmtDate(r.Ngay)}</td>
          <td>${anhSanLuongHtml(r.Anh)}</td>
          <td>${oLenhSanLuongHtml(r)}</td>
          <td>${escapeHtml(r.MaRap || '')}</td>
          <td>${escapeHtml(r.HoTen)}${r.MaNhanVien ? ` <span style="color:#5f6368;">(${escapeHtml(r.MaNhanVien)})</span>` : ''}</td>
          <td>${escapeHtml(r.TenSanPham)}${r.khop ? '' : ' <span style="color:#c0392b;" title="Không có trong danh mục sản phẩm của hợp đồng hiệu lực — 0 đ">(không khớp HĐ)</span>'}</td>
          <td style="text-align:right;">${fmtNumber(r.SoLuong)}</td><td style="text-align:right;">${fmtNumber(r.DonGia)}</td><td style="text-align:right;"><b>${fmtNumber(r.ThanhTien)}</b></td>
          <td>${r.Nguon === 'MayMau' ? '<span title="Tự sinh từ ô Nhân viên may mẫu của lệnh — sửa ở Danh sách lệnh SX → Sửa">🧵 May mẫu (tự động)</span>' : 'Ghi tay'}</td>
          <td>${escapeHtml(r.GhiChu || '')}</td>
          <td>${r.Nguon === 'MayMau' ? '' : `${perm.canEdit ? `<button type="button" class="btn small secondary sl-sua">Sửa</button>` : ''} ${perm.canDelete ? `<button type="button" class="btn small danger sl-xoa">Xóa</button>` : ''}`}</td>
        </tr>`).join('') || `<tr><td colspan="13" class="empty-hint">Chưa có dòng sản lượng nào trong tháng ${st.thang}/${st.nam}.</td></tr>`}
        </tbody></table></div>`;
      themOTimTuDong(khung);
      khung.querySelectorAll('.sl-sua').forEach(b => b.addEventListener('click', () => {
        const r = rows.find(x => String(x.ID) === b.closest('tr').dataset.id);
        if (r) moFormSanLuong(r, taiLai);
      }));
      khung.querySelectorAll('.sl-xoa').forEach(b => b.addEventListener('click', async () => {
        const r = rows.find(x => String(x.ID) === b.closest('tr').dataset.id);
        if (!r || !confirm(`Xóa dòng ${r.TenSanPham} × ${fmtNumber(r.SoLuong)} của ${r.HoTen} (${r.MaDH ? 'lệnh ' + r.MaDH : 'làm lại mã cũ ' + (r.MaHangCu || '')})? Lương tháng ${st.thang}/${st.nam} sẽ tính lại.`)) return;
        try { await apiDelete(`/api/qlsx/sanluong/${r.ID}`); toast('Đã xóa.', 'success'); taiLai(); } catch (e) { toast(e.message, 'error'); }
      }));
    };
    body.querySelector('#slThang').addEventListener('change', taiLai);
    body.querySelector('#slNam').addEventListener('change', taiLai);
    const bThem = body.querySelector('#slThem');
    if (bThem) bThem.addEventListener('click', () => moFormSanLuong(null, taiLai));
    taiLai();
  }

  /* v9.81: ô "Lệnh SX" của một dòng sản lượng — dòng LÀM LẠI MÃ CŨ không có lệnh nào, hiện mã hàng gõ tay.
     Nói rõ "Làm lại mã cũ" chứ không để trống: nhìn bảng phải biết ngay vì sao dòng này không có lệnh. */
  function oLenhSanLuongHtml(r) {
    if (!r.MaDH) {
      return `<span style="color:#b26a00;">♻️ Làm lại mã cũ</span><div style="font-size:12px;"><b>${escapeHtml(r.MaHangCu || '(chưa ghi mã hàng)')}</b></div>`;
    }
    return `<b>${escapeHtml(r.MaDH)}</b><div style="color:#5f6368;font-size:12px;">${escapeHtml(r.TenSPLenh || '')}${r.MaSanPham ? ' · ' + escapeHtml(r.MaSanPham) : ''}</div>`;
  }

  /* Form ghi / sửa MỘT dòng sản lượng. Lệnh: gõ mã/tên → danh sách 60 lệnh gần nhất. Sản phẩm: lấy theo hợp
     đồng hiệu lực của người được chọn tại ngày ghi (đổi người/ngày là nạp lại). */
  function moFormSanLuong(r, sauKhiLuu) {
    const nvAll = dm.nhanVien || [];
    const m = openModal(`<h3>${r ? 'Sửa' : 'Ghi'} sản lượng theo lệnh</h3>
      <div class="form-row"><label>Ngày (quyết định tháng lương)</label><input type="date" id="slfNgay" value="${r ? String(r.Ngay).slice(0, 10) : homNayISO()}"></div>
      ${/* v9.81 (Nguyen 19/11: "trường lệnh SX thêm dấu tích làm lại mã cũ nhập mã hàng"): tích ⇒ bỏ hẳn ô chọn
           lệnh, gõ tay mã hàng cũ. Dòng ghi KHÔNG gắn lệnh nào (cần migration_v905). Mọi thứ khác giữ nguyên:
           vẫn chọn nhân viên + sản phẩm theo danh mục hợp đồng, vẫn vào thưởng theo sản phẩm. */''}
      <div class="form-row"><label>Lệnh sản xuất</label>
        <label style="font-weight:400;display:block;margin-bottom:4px;"><input type="checkbox" id="slfLamLai" ${r && !r.MaDH ? 'checked' : ''}> ♻️ Làm lại mã cũ (không có lệnh sản xuất — nhập mã hàng)</label>
        <div id="slfOLenh">
          <input type="text" id="slfLenhTim" list="slfLenhDS" placeholder="Gõ mã lệnh hoặc tên sản phẩm rồi chọn" value="${r && r.MaDH ? escapeHtml(r.MaDH) : ''}" autocomplete="off">
          <datalist id="slfLenhDS"></datalist>
          ${/* v10.77: nói rõ danh sách có trần 300 lệnh mới nhất — lệnh cũ hơn thì GÕ để tìm. */''}
          <div style="font-size:11.5px;color:#5f6368;margin-top:2px;">Danh sách thả xuống hiện <b>300 lệnh mới nhất</b> (kể cả lệnh <b>đã ghi</b> và <b>đã Hoàn thành</b>). Lệnh cũ hơn: gõ mã hoặc tên để tìm.</div>
          <div id="slfLenhChon" style="font-size:12px;color:#5f6368;margin-top:2px;">${r && r.MaDH ? escapeHtml(r.MaDH + ' — ' + (r.TenSPLenh || '')) : 'Chưa chọn lệnh'}</div>
        </div>
        <div id="slfOMaCu" style="display:none;">
          <input type="text" id="slfMaCu" placeholder="Mã hàng cũ (vd MH-2305-01)" maxlength="100" value="${r && r.MaHangCu ? escapeHtml(r.MaHangCu) : ''}" autocomplete="off">
          <div style="font-size:12px;color:#5f6368;margin-top:2px;">Gõ đúng mã hàng để sau còn tra lại — dòng này không gắn lệnh sản xuất nào.</div>
        </div></div>
      ${/* v10.44 (Nguyen 1/12: "trường cập nhật ảnh thêm dấu +, thêm màu và tải ảnh theo từng màu lên, thêm được nhiều
           màu, tự tính số màu tải lên"): ẢNH SẢN PHẨM THEO MÀU của LỆNH (bảng DonHangAnhMau, v918). Hiện khi đã chọn lệnh;
           màu của lệnh (dòng vải Chính) liệt kê sẵn, "+ Thêm màu" gõ tên màu (danh mục, gõ mới cũng được). Ảnh tải lên
           NGAY khi chọn (uploadFile), bấm Lưu mới ghi vào lệnh. Số màu = số dòng có ảnh. Nhập kho / thẻ kho lấy ảnh từ đây. */''}
      <div class="form-row" id="slfKhoiAnh" style="display:none;"><label>🖼️ Ảnh sản phẩm theo màu của lệnh <span id="slfSoMau" style="font-weight:400;color:#5f6368;"></span></label>
        <table style="font-size:13px;"><tbody id="slfAnhMau"></tbody></table>
        <button type="button" class="btn small secondary" id="slfThemMau" style="margin-top:4px;">＋ Thêm màu</button>
        ${/* 🔴 v10.78 (Nguyen 7/12: *"Khi vào mầu thì để trắng tự thêm tay"*): dọn một cú cho lệnh
             CŨ đã lỡ ghi tên cây vải vào danh sách màu (trước v10.75 màn này liệt kê cả màu suy từ
             vải, bấm Lưu là ghi xuống thật). Chỉ xoá TRÊN FORM — bấm Lưu mới có hiệu lực. */''}
        <button type="button" class="btn small secondary" id="slfXoaHetMau" style="margin-top:4px;" title="Xoá hết màu trên form để gõ lại tay. Chỉ có hiệu lực khi bấm Lưu.">🧹 Xoá hết màu</button>
        <datalist id="slfMauDS">${(dm.mauSac || []).map(x => `<option value="${escapeHtml(x.TenMau)}"></option>`).join('')}</datalist>
        <div id="slfAnhGhiChu" style="font-size:12px;color:#5f6368;margin-top:2px;"></div></div>
      ${/* 🔴 v10.49 (Nguyen 3/12: *"chỗ nhân viên chỉ hiện nhân viên theo user của mình, không phải
           chọn"*). Người thường: KHÔNG còn ô chọn — tự điền chính mình (ô ẩn giữ id để phần lọc lệnh
           và lúc Lưu đọc như cũ). Người ghi hộ (admin / có quyền "xem tất cả" của QLSX) vẫn giữ ô
           chọn, vì quản lý ghi hộ là đường có thật (xem qlsx.js POST /sanluong).
           Tài khoản chưa gắn hồ sơ nhân viên thì NÓI RÕ, không để ô trống im lặng. */''}
      <div class="form-row"><label>Nhân viên</label>${oNhanVienSanLuongHtml(nvAll, r)}</div>
      ${/* v9.67c: NHIỀU dòng sản phẩm cho một lệnh (Nguyen 16/11) — mỗi dòng = SP chọn từ list hợp đồng + SL + ghi chú. Sửa (r) = 1 dòng. */''}
      <div class="form-row"><label>Sản phẩm (theo danh mục hợp đồng của nhân viên) — số lượng — ghi chú</label>
        <table style="font-size:13px;"><tbody id="slfDong">${dongSanLuongHtml(r)}</tbody></table>
        ${r ? '' : '<button type="button" class="btn small secondary" id="slfThemDong" style="margin-top:4px;">＋ Thêm dòng sản phẩm</button>'}
        <div id="slfSPGhiChu" style="font-size:12px;color:#5f6368;margin-top:2px;"></div></div>
      <div class="modal-actions"><button type="button" class="btn secondary" id="slfHuy">Hủy</button><button type="button" class="btn" id="slfLuu">💾 Lưu</button></div>`);
    let lenhChon = r && r.MaDH ? { DonHangID: r.DonHangID, MaDH: r.MaDH, TenSanPham: r.TenSPLenh } : null;
    let dsLenh = [];
    const oTim = m.querySelector('#slfLenhTim'), dl = m.querySelector('#slfLenhDS'), oChon = m.querySelector('#slfLenhChon');
    /* v9.81: tích/bỏ tích ⇒ đổi hẳn ô nhập. Dùng hidden của khối bao, KHÔNG xoá khỏi DOM — bỏ tích là số cũ còn đó. */
    const oLamLai = m.querySelector('#slfLamLai'), oKhoiLenh = m.querySelector('#slfOLenh'), oKhoiMaCu = m.querySelector('#slfOMaCu'), oMaCu = m.querySelector('#slfMaCu');
    const doiKieuLenh = () => {
      const lam = oLamLai.checked;
      oKhoiLenh.style.display = lam ? 'none' : '';
      oKhoiMaCu.style.display = lam ? '' : 'none';
      if (lam) oMaCu.focus();
    };
    oLamLai.addEventListener('change', doiKieuLenh);
    doiKieuLenh();
    let timer = null;
    const timLenh = async () => {
      if (oLamLai.checked) return;   // đang làm lại mã cũ thì không cần tìm lệnh
      const q = oTim.value.trim();
      /* 🔴 v10.77 (Nguyen 7/12: "lấy cả những lệnh đã hoàn thành", "lệnh trước tháng 10 cũng bị giấu"):
         `tatCa=1` ⇒ máy chủ KHÔNG giấu lệnh đã ghi nữa (luật v9.70 chỉ còn ở màn MYPAY), và lấy 300
         lệnh thay vì 60. Lệnh đã ghi / đã Hoàn thành vẫn hiện, chỉ gắn NHÃN để phân biệt. */
      const nvDangChon = (m.querySelector('#slfNV') || {}).value || '';
      try { dsLenh = (await apiGet(`/api/qlsx/sanluong/lenh?tatCa=1&q=${encodeURIComponent(q)}&nhanVienId=${encodeURIComponent(nvDangChon)}&giu=${encodeURIComponent(r ? r.MaDH : '')}`)).data || []; } catch (e) { dsLenh = []; }
      /* v9.78 (Nguyen 19/11: "sổ list danh sách lệnh thêm cả mã rập") — mã rập đứng ĐẦU phần mô tả để nhìn thấy ngay. */
      dl.innerHTML = dsLenh.map(l => `<option value="${escapeHtml(l.MaDH)}">${l.MaRap ? 'Rập ' + escapeHtml(l.MaRap) + ' · ' : ''}${escapeHtml(l.TenSanPham || '')} · ${fmtDate(l.NgayDat)}${
        Number(l.DaGhi) ? ' · ✔ đã ghi' : ''}${String(l.TrangThai || '') === 'Hoàn thành' ? ' · ✅ Hoàn thành' : (String(l.TrangThai || '') === 'Đã hủy' ? ' · ⛔ Đã hủy' : '')}</option>`).join('');
      const hit = dsLenh.find(l => l.MaDH === q);
      if (hit) { lenhChon = hit; oChon.textContent = `${hit.MaDH} — ${hit.TenSanPham || ''}${hit.MaRap ? ' — rập ' + hit.MaRap : ''} (${fmtDate(hit.NgayDat)})`; }
      else if (q !== (lenhChon && lenhChon.MaDH)) { lenhChon = null; oChon.textContent = 'Chưa chọn lệnh'; }
    };
    /* ---- v10.44: ảnh theo màu của lệnh đang chọn ---- */
    const oKhoiAnh = m.querySelector('#slfKhoiAnh'), oAnhMau = m.querySelector('#slfAnhMau'), oSoMau = m.querySelector('#slfSoMau'), oAnhGc = m.querySelector('#slfAnhGhiChu');
    let anhMau = [];              // [{ mauSacId, tenMau, linkAnh, nguon }] — trạng thái đang sửa trên form
    let anhMauLenhId = null;      // lệnh mà anhMau đang thuộc về
    let anhMauDaDoi = false;      // có đụng vào (tải ảnh / thêm / bỏ) thì Lưu mới gọi PUT
    let anhMauCoBang = true;
    let anhMauChoNull = true;     // v10.55: migration_v924 (LinkAnh cho phép NULL) đã chạy chưa
    const demMauCoAnh = () => anhMau.filter(x => x.linkAnh).length;
    const veAnhMau = () => {
      oSoMau.textContent = anhMau.length ? `— ${demMauCoAnh()} màu có ảnh / ${anhMau.length} màu` : '— chưa có màu nào';
      oAnhMau.innerHTML = anhMau.map((x, i) => `<tr data-i="${i}">
          <td style="min-width:150px;">${x.mauSacId ? `<b>${escapeHtml(x.tenMau)}</b><input type="hidden" class="slf-am-id" value="${x.mauSacId}">` : `<input type="text" class="slf-am-ten" list="slfMauDS" value="${escapeHtml(x.tenMau || '')}" placeholder="Tên màu (gõ hoặc chọn)" style="width:100%;">`}${x.nguon === 'vai' && !anhMauDaDoi ? '<div style="font-size:11px;color:#5f6368;">ảnh ở dòng vải của lệnh</div>' : ''}</td>
          <td style="width:64px;">${x.linkAnh ? `<a href="${escapeHtml(x.linkAnh)}" target="_blank"><img class="thumb" src="${escapeHtml(anhNho(x.linkAnh, 160))}" style="width:44px;height:44px;object-fit:cover;border-radius:4px;border:1px solid var(--border);"></a>` : '<span style="color:#bbb;">—</span>'}</td>
          <td><input type="file" class="slf-am-file" accept="image/*" style="max-width:220px;"></td>
          <td style="white-space:nowrap;">${x.linkAnh ? `<button type="button" class="btn small secondary slf-am-boanh" title="Bỏ ảnh — MÀU vẫn là màu của lệnh">🖼️✕</button> ` : ''}${/* 🔴 v10.75 bỏ nguồn màu suy từ vải ⇒ câu "màu này còn ở dòng vải nên sẽ hiện lại" nay SAI, bỏ hẳn. */''}<button type="button" class="btn small secondary slf-am-bomau" title="Gỡ hẳn MÀU này khỏi lệnh (gỡ xong KHÔNG tự hiện lại)">✕ màu</button></td></tr>`).join('')
        || '<tr><td colspan="4" style="color:#5f6368;font-size:12px;">Lệnh chưa có màu nào — bấm "+ Thêm màu".</td></tr>';
      oAnhMau.querySelectorAll('tr[data-i]').forEach(tr => {
        const i = Number(tr.dataset.i);
        const oTen = tr.querySelector('.slf-am-ten');
        if (oTen) oTen.addEventListener('input', () => { anhMau[i].tenMau = oTen.value; anhMauDaDoi = true; });
        tr.querySelector('.slf-am-file').addEventListener('change', async (e) => {
          const f = e.target.files && e.target.files[0]; if (!f) return;
          const nut = m.querySelector('#slfLuu'); nut.disabled = true; nut.textContent = '⏳ Đang tải ảnh…';
          try {
            anhMau[i].linkAnh = await uploadFile(f, 'lenh' + (lenhChon ? lenhChon.DonHangID : '') + '_mau' + (anhMau[i].mauSacId || ''));
            anhMau[i].nguon = 'moi'; anhMauDaDoi = true; veAnhMau();
          } catch (err) { toast('Không tải được ảnh: ' + err.message, 'error'); }
          finally { nut.disabled = false; nut.textContent = '💾 Lưu'; }
        });
        /* 🔴 v10.52 (Nguyen chốt 3/12) — HAI NÚT RIÊNG, không còn một nút đoán ý:
             🖼️✕ bỏ ẢNH  → màu VẪN là màu của lệnh (trước v10.52 bỏ ảnh là màu biến mất luôn,
                            vì chỉ dòng có ảnh mới được gửi lên và phần còn lại bị xoá).
             ✕ màu       → gỡ hẳn MÀU khỏi lệnh.
           Cần migration_v924 (DonHangAnhMau.LinkAnh cho phép NULL) mới giữ được màu chưa có ảnh. */
        const bAnh = tr.querySelector('.slf-am-boanh');
        if (bAnh) bAnh.addEventListener('click', () => {
          anhMau[i].linkAnh = null; anhMau[i].nguon = null; anhMauDaDoi = true; veAnhMau();
        });
        tr.querySelector('.slf-am-bomau').addEventListener('click', () => {
          const ten = String(anhMau[i].tenMau || '').trim();
          if (ten && !confirm(`Gỡ màu "${ten}" khỏi lệnh này?\n\nChỉ gỡ khỏi DANH SÁCH MÀU CỦA LỆNH — không xoá màu khỏi danh mục, không đụng số sản lượng đã ghi.`)) return;
          anhMau.splice(i, 1); anhMauDaDoi = true; veAnhMau();
        });
      });
    };
    let lenhCuaAnh = null;        // đối tượng lệnh mà anhMau đang thuộc về (để quay lại khi người dùng huỷ đổi lệnh)
    const napAnhMau = async () => {
      const idLenh = (!oLamLai.checked && lenhChon) ? lenhChon.DonHangID : null;
      if (!idLenh) { oKhoiAnh.style.display = 'none'; return; }
      if (idLenh === anhMauLenhId) { oKhoiAnh.style.display = ''; return; }
      if (anhMauDaDoi && anhMau.length && !confirm('Đổi lệnh thì ảnh màu đang sửa dở (chưa Lưu) sẽ bỏ — tiếp tục?')) {
        /* Huỷ ⇒ QUAY LẠI lệnh cũ (timLenh đã đổi lenhChon rồi) — không thì Lưu sẽ ghi ảnh của lệnh A vào lệnh B (rà chéo 1/12). */
        if (lenhCuaAnh) { lenhChon = lenhCuaAnh; oTim.value = lenhCuaAnh.MaDH; oChon.textContent = `${lenhCuaAnh.MaDH} — ${lenhCuaAnh.TenSanPham || ''}`; }
        return;
      }
      anhMauLenhId = idLenh; lenhCuaAnh = lenhChon; anhMauDaDoi = false; anhMau = [];
      oKhoiAnh.style.display = '';
      oAnhGc.textContent = 'Đang tải màu của lệnh…';
      try {
        const kq = await apiGet(`/api/qlsx/donhang/${idLenh}/anhmau`);
        if (lenhChon && lenhChon.DonHangID !== idLenh) return;   // người dùng đã đổi lệnh khác trong lúc chờ
        anhMauCoBang = kq.coBang !== false;
        anhMauChoNull = kq.coNull !== false;   // v10.55: đã chạy migration_v924 chưa
        anhMau = (kq.data || []).map(x => ({ mauSacId: x.MauSacID, tenMau: x.TenMau, linkAnh: x.LinkAnh || null, nguon: x.Nguon }));
        /* 🔴 v10.55 — chưa chạy v924 thì màu KHÔNG CÓ ẢNH chưa giữ lại được: nói thẳng ở đây, vì
           nút 🖼️✕ khi đó vẫn cư xử như bản cũ (bỏ ảnh = mất màu lúc Lưu). */
        oAnhGc.innerHTML = !anhMauCoBang
          ? '<span style="color:#c0392b;">Chưa chạy database\\migration_v918.sql — ảnh theo màu chưa lưu được (vẫn ghi sản lượng bình thường).</span>'
          : ('🔴 Từ v10.75 màu <b>KHÔNG tự suy từ vải</b> nữa — lệnh chưa khai thì danh sách <b>để trắng</b>, gõ tay bằng <b>＋ Thêm màu</b> (hoặc khai ở <b>Tem nhãn › Thông tin sản phẩm</b>, hai nơi dùng chung một danh sách). '
            + 'Lệnh cũ còn sót tên <i>cây vải</i> thì bấm <b>🧹 Xoá hết màu</b> rồi gõ lại. '
            + 'Ảnh tải lên ngay khi chọn; bấm <b>Lưu</b> mới ghi vào lệnh. <b>🖼️✕</b> bỏ ảnh — màu vẫn giữ; <b>✕ màu</b> mới gỡ màu. Phiếu nhập kho gắn lệnh này sẽ tự lấy ảnh theo màu.'
            + (anhMauChoNull ? '' : '<div style="color:#c0392b;margin-top:4px;">⚠️ Chưa chạy <b>database\\migration_v924.sql</b> — màu <b>chưa có ảnh</b> chưa giữ lại được, nên <b>🖼️✕ bỏ ảnh vẫn là bỏ màu</b> như bản cũ. Chạy migration rồi Ctrl+F5 là đúng như mô tả ở trên.</div>'));
      } catch (e) { oAnhGc.innerHTML = `<span style="color:#c0392b;">Không tải được màu của lệnh: ${escapeHtml(e.message)}</span>`; }
      veAnhMau();
    };
    m.querySelector('#slfThemMau').addEventListener('click', () => {
      anhMau.push({ mauSacId: null, tenMau: '', linkAnh: null, nguon: null }); anhMauDaDoi = true; veAnhMau();
      const l = oAnhMau.querySelector('tr:last-child .slf-am-ten'); if (l) l.focus();
    });
    /* v10.78 — xoá hết màu trên form rồi gõ lại tay. KHÔNG gọi máy chủ: bấm Lưu thì
       `luuAnhMauLenh` (ghi đè toàn bộ danh sách) mới xoá thật. Hủy / đóng form là không mất gì. */
    m.querySelector('#slfXoaHetMau').addEventListener('click', () => {
      if (!anhMau.length) { toast('Danh sách màu đang trống rồi.', 'info'); return; }
      const coAnh = demMauCoAnh();
      if (!confirm('Xoá hết ' + anhMau.length + ' màu của lệnh này khỏi danh sách?\n\n'
        + (coAnh ? '⚠️ Trong đó có ' + coAnh + ' màu ĐÃ CÓ ẢNH — ảnh đó sẽ mất khi bấm Lưu.\n' : '')
        + 'Chỉ xoá trên form — bấm Lưu mới ghi. Không đụng vào dòng vải của lệnh, không đụng số sản lượng đã ghi.')) return;
      anhMau = []; anhMauDaDoi = true; veAnhMau();
      toast('Đã xoá hết màu trên form. Gõ lại bằng ＋ Thêm màu, rồi bấm Lưu.', 'success', 6000);
    });
    const luuAnhMauNeuCan = async () => {
      if (oLamLai.checked || !lenhChon || !anhMauDaDoi || !anhMauCoBang) return null;
      if (anhMauLenhId !== lenhChon.DonHangID) throw new Error('Ảnh màu đang sửa thuộc lệnh khác với lệnh đang chọn — chọn lại lệnh (hoặc bấm Hủy rồi mở lại) trước khi Lưu.');   // lưới cuối, không ghi chéo lệnh
      /* 🔴 v10.52 — GỬI LÊN MỌI DÒNG CÓ MÀU, kể cả chưa có ảnh. Trước đây chỉ gửi dòng CÓ ẢNH nên
         máy chủ xoá sạch phần còn lại ⇒ bỏ ảnh = mất màu. Nay màu chỉ mất khi dòng bị BỎ HẲN khỏi
         bảng (nút "✕ màu"). Dòng trống hẳn (bấm + Thêm màu rồi bỏ đó) không gửi. */
      const rows = anhMau
        .filter(x => x.mauSacId || String(x.tenMau || '').trim())
        .map(x => ({ mauSacId: x.mauSacId, tenMau: x.tenMau, linkAnh: x.linkAnh || '' }));
      const thieuTen = anhMau.some(x => x.linkAnh && !x.mauSacId && !String(x.tenMau || '').trim());
      if (thieuTen) throw new Error('Có ảnh chưa ghi tên màu — gõ tên màu rồi Lưu.');
      const kq = await apiPut(`/api/qlsx/donhang/${lenhChon.DonHangID}/anhmau`, { rows });
      anhMauDaDoi = false;
      /* Máy chủ báo lại "chưa chạy v924" thì đẩy lên màn hình — lưu VẪN thành công (ảnh đã ghi),
         chỉ là màu không ảnh chưa giữ được. Nuốt im lặng là người dùng tưởng đã giữ. */
      ((kq.data && kq.data.canhBao) || []).forEach(c => toast(c, 'info', 10000));
      return kq.data;
    };
    /* 🔴 v10.79 — đổi LỆNH thì ô "Sản phẩm" cũng phải nạp lại (danh sách SP đã ghi là THEO TỪNG LỆNH).
       Dùng móc nối khai TRƯỚC, gán SAU khi `napSP` đã có — gọi thẳng `napSP()` ở đây là TDZ, vì
       `const napSP` khai bên dưới (CLAUDE.md §2). Cũng tránh được đua giữa hai bộ debounce. */
    let sauKhiDoiLenh = null;
    const timLenhVaAnh = async () => { await timLenh(); await napAnhMau(); if (sauKhiDoiLenh) await sauKhiDoiLenh(); };
    oTim.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(timLenhVaAnh, 250); });
    oTim.addEventListener('change', timLenhVaAnh);
    oLamLai.addEventListener('change', () => { napAnhMau(); });
    timLenhVaAnh();
    const oNV = m.querySelector('#slfNV'), oSPgc = m.querySelector('#slfSPGhiChu'), oNgay = m.querySelector('#slfNgay'), oDong = m.querySelector('#slfDong');
    let dsSP = [];
    const napSP = async () => {
      const nv = oNV.value;
      if (!nv) { dsSP = []; oDong.querySelectorAll('.slf-sp').forEach(s => { s.innerHTML = '<option value="">-- Chọn nhân viên trước --</option>'; }); oSPgc.textContent = ''; return; }
      let hd;
      /* 🔴 v10.79 — gửi kèm lệnh đang chọn + ID dòng đang sửa, để máy chủ trả về SP đã ghi cho lệnh đó. */
      const idLenhSP = (!oLamLai.checked && lenhChon) ? lenhChon.DonHangID : '';
      try {
        hd = (await apiGet(`/api/qlsx/sanluong/hopdong?nhanVienId=${nv}&ngay=${oNgay.value || ''}`
          + `&donHangId=${encodeURIComponent(idLenhSP)}&boQua=${encodeURIComponent(r && r.ID ? r.ID : '')}`)).data;
      } catch (e) { toast(e.message, 'error'); return; }
      const spHD = hd.sanPham || [];
      /* 🔴 v10.79 (Nguyen 7/12: *"1 lệnh sản xuất mỗi sp chỉ ghi 1 lần… thì không hiện lên"*):
         ẩn khỏi ô chọn những SP mà CHÍNH người này đã ghi cho CHÍNH lệnh này.
         ⚠️ Nhưng PHẢI nói ra là đã ẩn cái gì và vì sao — bài học v9.70/v10.77: giấu im lặng là người
         dùng tưởng hệ thống hỏng (CLAUDE.md §5). Danh sách ẩn hiện ngay dưới ô. */
      const daGhi = hd.daGhi || [];
      const khoaSP = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const bo = new Set(daGhi.map(x => khoaSP(x.TenSanPham)));
      dsSP = spHD.filter(x => !bo.has(khoaSP(x.TenSanPham)));
      oDong.querySelectorAll('.slf-sp').forEach(s => { s.innerHTML = optSanLuongSP(dsSP, s.value || (r ? r.TenSanPham : '')); });
      const nhanDaGhi = daGhi.length
        ? `<div style="color:#b06000;margin-top:2px;">🔒 Lệnh này đã ghi (của chính nhân viên đang chọn), <b>đã ẩn khỏi ô Sản phẩm</b>: `
          + daGhi.map(x => `<b>${escapeHtml(x.TenSanPham)}</b> — SL ${fmtNumber(x.SoLuong)}, tháng ${x.Thang}/${x.Nam}`).join(' · ')
          + `. Cần ghi lại thì sửa/xoá dòng cũ ở bảng dưới.</div>` : '';
      if (!hd.hopDongId) oSPgc.innerHTML = '<span style="color:#c0392b;">Nhân viên chưa có hợp đồng hiệu lực tại ngày này — ghi được nhưng 0 đ.</span>' + nhanDaGhi;
      else if (!String(hd.kieuThuong || '').includes('SanPham')) oSPgc.innerHTML = `<span style="color:#c0392b;">Hợp đồng kiểu thưởng "${escapeHtml(hd.kieuThuong || 'Không')}", không phải "Theo sản phẩm" — bộ tính lương sẽ không cộng.</span>` + nhanDaGhi;
      else if (!spHD.length) oSPgc.innerHTML = '<span style="color:#c0392b;">Hợp đồng chưa khai danh mục sản phẩm — thêm ở Nhân sự → Hợp đồng (vd "Ảnh", "Video", "May mẫu").</span>';
      else if (!dsSP.length) oSPgc.innerHTML = '<span style="color:#c0392b;">Mọi sản phẩm của hợp đồng đều đã ghi cho lệnh này rồi — không còn gì để chọn.</span>' + nhanDaGhi;
      else oSPgc.innerHTML = `${dsSP.length}/${spHD.length} sản phẩm còn ghi được — mỗi sản phẩm một dòng.` + nhanDaGhi;
    };
    const noiDong = (tr) => { const x = tr.querySelector('.slf-xoa'); if (x) x.addEventListener('click', () => { if (oDong.children.length > 1) tr.remove(); }); };
    oDong.querySelectorAll('tr').forEach(noiDong);
    const bThem = m.querySelector('#slfThemDong');
    if (bThem) bThem.addEventListener('click', () => {
      oDong.insertAdjacentHTML('beforeend', dongSanLuongHtml(null));
      const tr = oDong.lastElementChild; tr.querySelector('.slf-sp').innerHTML = optSanLuongSP(dsSP, ''); noiDong(tr); tr.querySelector('.slf-sp').focus();
    });
    oNV.addEventListener('change', () => { napSP(); timLenhVaAnh(); });   // v9.70: đổi người ⇒ danh sách lệnh chưa ghi của người đó
    oNgay.addEventListener('change', napSP);
    sauKhiDoiLenh = () => (oNV.value ? napSP() : null);   // v10.79: gán SAU khi napSP đã khai
    oLamLai.addEventListener('change', () => { if (oNV.value) napSP(); });   // v10.79: "Làm lại mã cũ" ⇒ bỏ lọc theo lệnh
    if (oNV.value) napSP();
    m.querySelector('#slfHuy').addEventListener('click', closeModal);
    m.querySelector('#slfLuu').addEventListener('click', async () => {
      const lamLai = oLamLai.checked;   // v9.81
      if (!lamLai && !lenhChon) { toast('Chưa chọn lệnh sản xuất (gõ mã rồi chọn trong danh sách), hoặc tích "Làm lại mã cũ".', 'error'); return; }
      if (lamLai && !oMaCu.value.trim()) { toast('Đã tích "Làm lại mã cũ" thì phải nhập mã hàng.', 'error'); return; }
      const rows = docDongSanLuongForm(oDong);
      if (!rows.length) { toast('Chưa có dòng sản phẩm nào có số lượng.', 'error'); return; }
      const payload = { donHangId: lamLai ? null : lenhChon.DonHangID, lamLaiMaCu: lamLai, maHangCu: lamLai ? oMaCu.value.trim() : null,
        nhanVienId: oNV.value, ngay: oNgay.value, rows, tenSanPham: rows[0].tenSanPham, soLuong: rows[0].soLuong, ghiChu: rows[0].ghiChu };
      try {
        /* v10.44: ảnh theo màu ghi vào LỆNH trước (độc lập với dòng sản lượng) — lỗi ảnh thì dừng, chưa ghi sản lượng. */
        const kqAnh = await luuAnhMauNeuCan();
        const kq = r ? await apiPut(`/api/qlsx/sanluong/${r.ID}`, payload) : await apiPost('/api/qlsx/sanluong', payload);
        closeModal();
        toast((r ? 'Đã sửa.' : `Đã ghi ${(kq.data && kq.data.soDong) || rows.length} dòng sản lượng.`) + (kqAnh ? ` Ảnh theo màu: ${kqAnh.soMau} màu.` : ''), 'success');
        if (kq.data && kq.data.canhBao) toast(kq.data.canhBao, 'error');
        sauKhiLuu();
      } catch (e) { toast(e.message, 'error'); }
    });
  }
  /* v9.67d: ô ảnh nhỏ — máy chủ đã chọn ảnh hàng hóa (ưu tiên) hoặc ảnh lệnh; class thumb ⇒ rê chuột hiện to (v9.47), bấm mở lớn. */
  function anhSanLuongHtml(url) {
    if (!url) return '<span style="color:#bbb;" title="Chưa có ảnh hàng hóa / ảnh lệnh">—</span>';
    return `<a href="${escapeHtml(url)}" target="_blank"><img class="thumb" src="${escapeHtml(anhNho(url, 160))}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;border:1px solid var(--border);"></a>`;
  }
  /* Một dòng sản phẩm của form ghi sản lượng (dùng chung QLSX; module.mypay.js có bản riêng cùng khuôn). */
  function dongSanLuongHtml(r) {
    return `<tr><td style="min-width:200px;"><select class="slf-sp" style="width:100%;"><option value="">-- Chọn nhân viên trước --</option></select></td>
      <td><input type="number" class="slf-sl" min="0" step="1" value="${r ? Number(r.SoLuong) || '' : ''}" placeholder="SL" style="width:80px;"></td>
      <td><input type="text" class="slf-gc" maxlength="255" value="${r ? escapeHtml(r.GhiChu || '') : ''}" placeholder="Ghi chú" style="width:100%;min-width:120px;"></td>
      <td>${r ? '' : '<button type="button" class="btn small secondary slf-xoa" title="Bỏ dòng">✕</button>'}</td></tr>`;
  }
  function optSanLuongSP(ds, dangChon) {
    const k = (s) => String(s || '').trim().toLowerCase();
    return '<option value="">-- Chọn --</option>' + ds.map(x => `<option value="${escapeHtml(x.TenSanPham)}" ${dangChon && k(dangChon) === k(x.TenSanPham) ? 'selected' : ''}>${escapeHtml(x.TenSanPham)} — ${fmtNumber(x.DonGia)} đ</option>`).join('')
      + (dangChon && !ds.some(x => k(x.TenSanPham) === k(dangChon)) ? `<option value="${escapeHtml(dangChon)}" selected>${escapeHtml(dangChon)} (không có trong HĐ — 0 đ)</option>` : '');
  }
  function docDongSanLuongForm(oDong) {
    return [...oDong.querySelectorAll('tr')].map(tr => ({ tenSanPham: tr.querySelector('.slf-sp').value, soLuong: tr.querySelector('.slf-sl').value, ghiChu: tr.querySelector('.slf-gc').value }))
      .filter(x => x.tenSanPham || Number(x.soLuong) > 0);
  }

  /* ================================================================================================
     v6.02 — NHIỀU ẢNH HÌNH IN THÊU (Ra lệnh sản xuất + Sửa lệnh)
     Lưu trong ĐÚNG 1 cột DonHangSanXuat.AnhHinhIn, các đường dẫn nối bằng '\n' — cùng quy ước với
     PhuLieu (v5.42), nên mọi chỗ ĐỌC chỉ cần tách chuỗi, không phải thêm bảng con + JOIN.
     Ảnh được tải lên NGAY khi chọn (giống ảnh cây vải ở công đoạn Cắt v5.87), form chỉ giữ đường dẫn.
     Dữ liệu cũ (1 ảnh, không có '\n') vẫn đọc ra đúng 1 ảnh — không cần chuyển đổi dữ liệu.
     ================================================================================================ */
  function tachAnhHinhIn(s) {
    return String(s == null ? '' : s).split('\n').map(x => x.trim()).filter(Boolean);
  }
  function noiAnhHinhIn(arr) {
    return (arr || []).map(x => String(x || '').trim()).filter(Boolean).join('\n');
  }
  function anhHinhInBoxHtml(idPrefix) {
    return `<div data-anhinbox="${idPrefix}">
        <div id="${idPrefix}List" style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;margin-bottom:6px;"></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input type="file" id="${idPrefix}File" accept="image/*" capture="environment" multiple style="max-width:260px;">
          <span class="empty-hint" style="padding:0;">Chọn được NHIỀU ảnh cùng lúc · bấm × trên ảnh để xóa</span>
        </div>
      </div>`;
  }
  // Trả về { layDanhSach() } để lúc Lưu đọc danh sách đường dẫn ảnh hiện có trên form.
  function wireAnhHinhInBox(idPrefix, danhSachBanDau) {
    const arr = (danhSachBanDau || []).slice();
    const listEl = document.getElementById(idPrefix + 'List');
    const fileEl = document.getElementById(idPrefix + 'File');
    const ve = () => {
      if (!listEl) return;
      listEl.innerHTML = arr.map((u, i) => `<div style="position:relative;">
          <a href="${escapeHtml(u)}" target="_blank" title="Bấm để xem ảnh to"><img src="${escapeHtml(u)}" style="width:78px;height:78px;object-fit:cover;border-radius:4px;border:1px solid var(--border);"></a>
          <button type="button" class="btn small danger anh-in-xoa" data-i="${i}" title="Xóa ảnh này"
                  style="position:absolute;top:-7px;right:-7px;padding:0 6px;line-height:17px;border-radius:50%;">×</button>
        </div>`).join('') || '<span class="empty-hint" style="padding:0;">Chưa có ảnh hình in</span>';
      listEl.querySelectorAll('.anh-in-xoa').forEach(b => b.addEventListener('click', () => {
        arr.splice(Number(b.dataset.i), 1);
        ve();
      }));
    };
    ve();
    if (fileEl) fileEl.addEventListener('change', async () => {
      const files = Array.from(fileEl.files || []);
      if (!files.length) return;
      let soOK = 0;
      for (const f of files) {
        try { arr.push(await uploadFile(f, 'donhang')); soOK++; }
        catch (err) { toast('Không tải được ảnh ' + f.name + ': ' + err.message, 'error'); }
      }
      fileEl.value = '';   // cho phép chọn lại đúng file đó lần sau
      ve();
      if (soOK) toast(`Đã thêm ${soOK} ảnh hình in (bấm Lưu để áp dụng).`, 'success');
    });
    return { layDanhSach: () => arr.slice() };
  }

  function lenhAnhBlock(o) {
    const a = o.AnhSanPham ? `<img src="${escapeHtml(o.AnhSanPham)}" style="max-width:375px;max-height:375px;object-fit:cover;border-radius:4px;border:1px solid #ccc;">` : '';
    // v6.02: in HẾT các ảnh hình in (trước chỉ in 1 ảnh). Nhiều ảnh thì thu nhỏ lại để vẫn vừa 1 hàng.
    const dsIn = tachAnhHinhIn(o.AnhHinhIn);
    const coCV = dsIn.length > 1 ? Math.max(150, Math.round(375 / Math.min(dsIn.length, 3))) : 375;
    const b = dsIn.map(u => `<img src="${escapeHtml(u)}" style="max-width:${coCV}px;max-height:${coCV}px;object-fit:cover;border-radius:4px;border:1px solid #ccc;">`).join(' ');
    if (!a && !b) return '';
    return `<div style="display:flex;gap:16px;margin:10px 0;">${a ? `<div style="text-align:center;"><div style="font-size:12px;color:#555;margin-bottom:4px;">Ảnh sản phẩm</div>${a}</div>` : ''}${b ? `<div style="text-align:center;"><div style="font-size:12px;color:#555;margin-bottom:4px;">Ảnh hình in${dsIn.length > 1 ? ` (${dsIn.length} ảnh)` : ''}</div><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">${b}</div></div>` : ''}</div>`;
  }
  function lenhSignBlock() {
    const n = new Date();
    return `<p class="p-meta" style="text-align:right;margin-top:18px;">Ngày ${n.getDate()} tháng ${n.getMonth() + 1} năm ${n.getFullYear()}</p>
      <div class="p-sign"><div><div class="line">Duyệt sản xuất</div></div><div><div class="line">Người lập phiếu</div></div></div>`;
  }
  // FORM 1 MÀU: đơn chỉ 1 màu chính — bố cục dọc như sheet "Form 1 màu".
  function buildForm1Mau(o, chiTietVai) {
    const c = chiTietVai[0] || {};
    const heSo = Number(o.HeSoQuyDoi) || 1;
    const dvt = c.DonViTinh || (chiTietVai.find(x => x.DonViTinh) || {}).DonViTinh || 'Cái';
    const sl = fmtQuyDoi(o.TongSoLuong, heSo, o.PhepTinhQuyDoi, dvt, o.TenDonViQuyDoi);
    const vaiChinh = joinLoaiMau(c.TenLoaiVaiTuDo || c.TenLoaiVai, c.TenMauTuDo || c.TenMau);
    const vaiPhoi = lenhFabricPhoi(c);
    return `
      <h2 style="text-align:center;margin:0 0 2px;">CHỈ ĐỊNH SẢN XUẤT</h2>
      <div style="text-align:right;font-weight:600;margin-bottom:6px;">Mã ĐH: ${escapeHtml(o.MaDH || '')}</div>
      <table style="margin-top:8px;"><tbody>
        <tr><td><b>Mã sản phẩm:</b> ${escapeHtml(o.MaSanPham || o.MaDH || '')}</td><td><b>Kỹ thuật rập:</b> ${escapeHtml(o.KyThuatRap || '')}</td></tr>
        <tr><td colspan="2"><b>Mã rập (sơ đồ):</b> ${escapeHtml(o.MaRap || '')}</td></tr>
        <tr><td><b>Tên sản phẩm:</b> ${escapeHtml(o.TenSanPham || '')}</td><td><b>Thiết kế:</b> ${escapeHtml(o.ThietKeVien || '')}${o.TenCongTacVien ? ' (CTV)' : ''}</td></tr>
        ${o.TenNhanVienMayMau ? `<tr><td colspan="2"><b>May mẫu:</b> ${escapeHtml(o.TenNhanVienMayMau)}${Number(o.MayMauSoLuong) > 1 ? ` — SL ${fmtNumber(o.MayMauSoLuong)}` : ''}</td></tr>` : ''}
        ${/* v8.35: LUÔN in dòng này kể cả khi trống (Nguyen: "luôn in nhãn với ô trống để ghi tay") -
             đơn cũ chưa có dữ liệu sẽ ra ô trống, xưởng điền tay, bố cục phiếu không đổi. */''}
        <tr><td colspan="2"><b>Tên sản phẩm trên tem:</b> ${escapeHtml(o.TenSanPhamTem || '')}</td></tr>
        <tr><td colspan="2"><b>Khách hàng:</b> ${escapeHtml(o.TenKhachHang || '')}</td></tr>
        <tr><td><b>Size:</b> ${escapeHtml(o.Size || '')}</td><td><b>Ngày Deadline:</b> ${fmtDate(o.NgayGiaoDuKien)}</td></tr>
        <tr><td><b>Vải chính:</b> ${vaiChinh || '—'}${c.GhiChu ? ` <i>(${escapeHtml(c.GhiChu)})</i>` : ''}</td><td><b>Vải phối:</b> ${vaiPhoi || '—'}</td></tr>
        <tr><td colspan="2"><b>Số lượng:</b> ${sl}</td></tr>
        <tr><td colspan="2"><b>Hình in:</b> ${escapeHtml(o.DongHinhIn || '')}</td></tr>
        <tr><td colspan="2"><b>Mác:</b> ${escapeHtml(o.Mac || '')}</td></tr>
        <tr><td colspan="2"><b>Phụ kiện:</b> ${escapeHtml(o.PhuLieu || '').replace(/\n/g, '<br>')}</td></tr>
        <tr><td colspan="2"><b>Ghi chú:</b> ${escapeHtml(o.GhiChuLenh || '')}</td></tr>
      </tbody></table>
      ${lenhAnhBlock(o)}
      ${lenhSignBlock()}`;
  }
  // FORM NHIỀU MÀU: nhiều màu chính — bảng vải + số lượng theo từng màu như sheet "Form nhiều màu".
  function buildFormNhieuMau(o, chiTietVai) {
    const heSo = Number(o.HeSoQuyDoi) || 1;
    const th = chiTietVai.map((c, i) => `<th>Màu ${i + 1}${c.AnhMau ? `<br><img src="${escapeHtml(c.AnhMau)}" style="max-width:100px;max-height:100px;object-fit:contain;border-radius:4px;">` : ''}</th>`).join('');
    const rChinh = chiTietVai.map(c => `<td>${joinLoaiMau(c.TenLoaiVaiTuDo || c.TenLoaiVai, c.TenMauTuDo || c.TenMau) || '—'}</td>`).join('');
    const rPhoi = chiTietVai.map(c => `<td>${lenhFabricPhoi(c) || '—'}</td>`).join('');
    const rSL = chiTietVai.map(c => `<td>${fmtQuyDoi(c.SoLuong, heSo, o.PhepTinhQuyDoi, c.DonViTinh || 'Cái', o.TenDonViQuyDoi)}</td>`).join('');
    const rGhiChu = chiTietVai.map(c => `<td>${c.GhiChu ? escapeHtml(c.GhiChu) : ''}</td>`).join('');   // v5.47: ghi chú theo từng màu chính
    const hasGhiChu = chiTietVai.some(c => c.GhiChu);
    return `
      <h2 style="text-align:center;margin:0 0 2px;">CHỈ ĐỊNH SẢN XUẤT</h2>
      <div style="text-align:right;font-weight:600;margin-bottom:6px;">Mã ĐH: ${escapeHtml(o.MaDH || '')}</div>
      <table style="margin-top:8px;"><tbody>
        <tr><td><b>Tên sản phẩm:</b> ${escapeHtml(o.TenSanPham || '')}</td><td><b>Mã SP:</b> ${escapeHtml(o.MaSanPham || o.MaDH || '')}</td><td><b>Size:</b> ${escapeHtml(o.Size || '')}</td></tr>
        <tr><td><b>Thiết kế:</b> ${escapeHtml(o.ThietKeVien || '')}${o.TenCongTacVien ? ' (CTV)' : ''}</td><td><b>Kỹ thuật rập:</b> ${escapeHtml(o.KyThuatRap || '')}</td><td><b>Deadline ra hàng:</b> ${fmtDate(o.NgayGiaoDuKien)}</td></tr>
        ${o.TenNhanVienMayMau ? `<tr><td colspan="3"><b>May mẫu:</b> ${escapeHtml(o.TenNhanVienMayMau)}${Number(o.MayMauSoLuong) > 1 ? ` — SL ${fmtNumber(o.MayMauSoLuong)}` : ''}</td></tr>` : ''}
        ${/* v8.35: LUÔN in dòng này kể cả khi trống (Nguyen: "luôn in nhãn với ô trống để ghi tay"). */''}
        <tr><td colspan="3"><b>Tên sản phẩm trên tem:</b> ${escapeHtml(o.TenSanPhamTem || '')}</td></tr>
        <tr><td colspan="3"><b>Khách hàng:</b> ${escapeHtml(o.TenKhachHang || '')}</td></tr>
        <tr><td colspan="3"><b>Mã rập (sơ đồ):</b> ${escapeHtml(o.MaRap || '')}</td></tr>
      </tbody></table>
      ${lenhAnhBlock(o)}
      ${/* v7.84: data-nostt — MA TRẬN size × (vải chính/phối/số lượng), dòng là loại thông tin chứ
           không phải bản ghi. */''}
      <table data-nostt style="margin-top:8px;"><thead><tr><th style="width:120px;"></th>${th}</tr></thead><tbody>
        <tr><td><b>Vải chính</b></td>${rChinh}</tr>
        <tr><td><b>Vải phối</b></td>${rPhoi}</tr>
        <tr><td><b>Số lượng</b></td>${rSL}</tr>
        ${hasGhiChu ? `<tr><td><b>Ghi chú</b></td>${rGhiChu}</tr>` : ''}
      </tbody></table>
      <div style="font-size:13px;line-height:1.9;margin-top:8px;">
        <b>Hình in:</b> ${escapeHtml(o.DongHinhIn || '')}<br>
        <b>Mác:</b> ${escapeHtml(o.Mac || '')}<br>
        <b>Phụ kiện:</b> ${escapeHtml(o.PhuLieu || '').replace(/\n/g, '<br>')}<br>
        <b>LƯU Ý:</b> ${escapeHtml(o.GhiChuLenh || '')}
      </div>
      ${lenhSignBlock()}`;
  }

  // ---- Ghi nhan tien do: form thay doi theo TUNG cong doan (v4.0, mo rong v5.0/v5.2) ----
  // Ky thuat: Met so do / Kho vai so do / Ma rap + (v5.2) chon Cong doan may ap dung cho don nay kem
  // don gia/he so RIENG cua don hang (DonHangCongDoanMay) - dung tinh luong sau nay.
  // Giao vai (v5.2 - MOI, thay cho nut "Giao vai SX" rieng truoc day): chi hien cay con ton trong kho
  // DUNG loai vai/mau da khai bao o Ra lenh san xuat, ghi KG giao, ma cay hien dang the linh dong.
  // Phu kien (v5.2 - MOI, thay cho khoi "Phu kien can dung" o form Ra lenh): ghi nhan tung dong phu kien.
  // Cat (v5.0/v5.2): ghi theo TUNG CAY vai da duoc "Giao vai" (STT cay A/B/C, SL lop, he so quy doi ->
  // SL cai tu tinh, + v5.2: KG/met da dung tung cay, nhan vien trai vai chon TOI DA 2 nguoi bang checkbox).
  // May: SL luy ke theo mau CHINH (tham khao Don gia + Tong SL cat theo mau va tong so ban cat) +
  // (neu NhaGiaCong = "Nhà Làm") khoi Giao viec noi bo, dropdown Cong doan may CHI hien cong doan da
  // duoc gan cho don hang nay o Ky thuat (v5.2).
  // Kho nhap: SL thuc te nhap kho theo mau CHINH (kem doi chieu SL tong tu Cat, chon Don vi co ban/quy doi).
  // Cong doan khac (Hoan thien, Dong goi...): SL luy ke theo mau CHINH nhu May, co tham khao SL tu Cat.
  // v5.35: "Sổ cắt đã ghi nhận" (read-only) + nút "In sổ cắt" tại công đoạn Cắt — xem lại được kể cả sau khi
  // đã ghi tiến độ. Đọc lần Cắt gần nhất qua GET /orders/:maDH/socat. buildSoCatHtml dùng chung màn hình + in.
  /* v5.89 — SỔ CẮT dựng lại theo yêu cầu:
       - Tiêu đề "SỔ CẮT" CĂN GIỮA trang, số thứ tự sổ nằm RIÊNG 1 DÒNG bên phải phía dưới.
       - Đầu phiếu có thông tin ĐƠN HÀNG (mã lệnh SX, mã hàng, tên SP, khách, size, SL, ngày giao).
       - Dòng thông số: Mét sơ đồ / Khổ vải / Mã rập nay LẤY BÙ từ sơ đồ ở backend nên hiện đủ.
       - Có người trải vải (có thể 2 người) + nhân viên cắt.
       - Bảng thêm cột KG/mét đã dùng (+ Loại vải) và dòng tổng cộng cho cả 2 cột số. */
  function buildSoCatHtml(data) {
    const o = data.order || {};
    /* v5.90: đầu phiếu chuyển thành BẢNG 2 cột nhãn–giá trị cho dễ đọc (trước là 1 dòng dài ngăn bởi
       dấu ·), kèm ẢNH ĐƠN HÀNG bên phải. Ô nào không có dữ liệu thì bỏ hẳn dòng đó. */
    const oCap = (nhan, giaTri) => (giaTri == null || giaTri === ''
      ? '' : `<tr><td style="width:34%;background:#f5f6f8;"><b>${nhan}</b></td><td>${giaTri}</td></tr>`);
    function bangThongTin(r) {
      const hang = [
        oCap('Mã lệnh SX', escapeHtml(o.MaDH || data.maDH || '')),
        oCap('Mã hàng', escapeHtml(o.MaSanPham || '')),
        oCap('Tên sản phẩm', escapeHtml(o.TenSanPham || '')),
        oCap('Khách hàng', escapeHtml(o.TenKhachHang || '')),
        oCap('Size', escapeHtml(o.Size || '')),
        oCap('Tổng SL chỉ định', o.TongSoLuong != null ? fmtNumber(o.TongSoLuong) : ''),
        oCap('Ngày giao dự kiến', o.NgayGiaoDuKien ? fmtDate(o.NgayGiaoDuKien) : ''),
        oCap('Ngày cắt', fmtDate(r.NgayGhiNhan)),
        // v6.01: bỏ dòng "STT sơ đồ" ở đây — số sơ đồ đã nằm ở dòng "Sơ đồ: 1/2" ngay dưới tiêu đề.
        oCap('Mét sơ đồ', r.MetSoDoDai != null ? fmtNumber(r.MetSoDoDai) : ''),
        oCap('Khổ vải', r.KhoVaiSoDo != null ? fmtNumber(r.KhoVaiSoDo) : ''),
        oCap('Mã rập', escapeHtml(r.MaRap || o.MaRap || '')),
        oCap('Người trải vải', escapeHtml(r.NhanVienTraiVai || '')),
        oCap('Người cắt', escapeHtml(r.NhanVienCat || ''))
      ].filter(Boolean).join('');
      const anh = o.AnhSanPham
        ? `<td style="width:130px;vertical-align:top;padding-left:10px;"><img src="${escapeHtml(o.AnhSanPham)}" style="max-width:125px;max-height:160px;object-fit:contain;border:1px solid #ccc;"></td>`
        : '';
      return `<table style="width:100%;border-collapse:collapse;margin-bottom:8px;"><tr>
          <td style="vertical-align:top;padding:0;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">${hang}</table>
          </td>${anh}
        </tr></table>`;
    }

    return (data.records || []).map((r, i) => {
      /* v6.01: cột GIẬT CẤP chỉ hiện khi sổ này THỰC SỰ có giật cấp — sổ không giật cấp thì bản in giữ
         nguyên như cũ (đúng yêu cầu "nếu cần, không thì không thể hiện ra"). SL cái của dòng = SoLuongCai
         (lớp × hệ số, cột tính sẵn trong DB) + giật cấp. */
      const coGiatCap = (r.cays || []).some(c => Number(c.SoCaiGiatCap) > 0);
      const caiCuaDong = (c) => Number(c.SoLuongCai || 0) + Number(c.SoCaiGiatCap || 0);
      // v5.87: cột Ảnh cây vải. v5.89: + Loại vải + KG/mét đã dùng.
      const rows = (r.cays || []).map(c => `<tr>
        <td>${escapeHtml(c.MaCay || '')}</td><td>${escapeHtml(c.TenLoaiVai || '')}</td><td>${escapeHtml(c.TenMau || '')}</td>
        <td style="text-align:center;">${escapeHtml(c.SttCay || '')}</td>
        <td style="text-align:right;">${fmtNumber(c.SoLuongLop)}</td>
        <td style="text-align:right;">${fmtNumber(c.HeSoQuyDoi)}</td>
        ${coGiatCap ? `<td style="text-align:right;">${Number(c.SoCaiGiatCap) > 0 ? fmtNumber(c.SoCaiGiatCap) : ''}</td>` : ''}
        <td style="text-align:right;">${fmtNumber(caiCuaDong(c))}</td>
        <td style="text-align:right;">${c.SoKgMetSuDung != null ? fmtNumber(c.SoKgMetSuDung) : ''}</td>
        <td style="text-align:center;">${c.AnhCay ? `<img src="${escapeHtml(c.AnhCay)}" style="max-width:70px;max-height:70px;object-fit:contain;">` : ''}</td></tr>`).join('');
      const tongCai = (r.cays || []).reduce((s, c) => s + caiCuaDong(c), 0);
      const tongGiatCap = (r.cays || []).reduce((s, c) => s + Number(c.SoCaiGiatCap || 0), 0);
      const tongKgMet = (r.cays || []).reduce((s, c) => s + Number(c.SoKgMetSuDung || 0), 0);
      const tongLop = (r.cays || []).reduce((s, c) => s + Number(c.SoLuongLop || 0), 0);   // v5.90
      /* v5.98: khi in/xem RIÊNG 1 sổ, vẫn phải biết đó là sổ thứ mấy trên tổng bao nhiêu sổ của đơn —
         nơi gọi truyền kèm __soHienThi/__tongSo (xem renderSoCatDaGhi). */
      const soSo = r.__soHienThi != null ? r.__soHienThi : (data.records.length > 1 ? (i + 1) : null);
      const tongSoSo = r.__tongSo != null ? r.__tongSo : data.records.length;
      // v6.01: ưu tiên SỐ THỨ TỰ SƠ ĐỒ thật của đơn; không có thì dùng số hiệu sổ cắt.
      const soDoHienThi = r.SoDoThuTu
        ? `${r.SoDoThuTu}${Number(r.TongSoSoDo) > 1 ? '/' + r.TongSoSoDo : ''}`
        : (soSo ? `${soSo}${tongSoSo > 1 ? '/' + tongSoSo : ''}` : '');
      return `${i > 0 ? '<div style="page-break-before:always;height:10px;"></div>' : ''}
        <h2 style="text-align:center;margin:8px 0 2px;text-transform:uppercase;">Sổ cắt</h2>
        ${/* v6.01: dòng này ghi "Sơ đồ: 1/2" (không còn "Sổ số") — lấy ĐÚNG số thứ tự sơ đồ của đơn
             (r.SoDoThuTu); sổ cắt cũ không gắn sơ đồ thì lùi về số hiệu sổ để không bỏ trống. Nhờ vậy
             bảng thông tin bên dưới KHÔNG cần dòng "STT sơ đồ" nữa (trước bị lặp 2 chỗ). */''}
        <div style="text-align:right;font-size:13px;margin-bottom:6px;">
          ${soDoHienThi ? `Sơ đồ: <b>${soDoHienThi}</b>${r.SttSoCat != null ? ' · ' : ''}` : ''}${r.SttSoCat != null ? `STT sổ cắt: <b>${escapeHtml(String(r.SttSoCat))}</b>` : ''}
        </div>
        ${bangThongTin(r)}
        <table style="width:100%;border-collapse:collapse;" border="1" cellpadding="4">
          <thead><tr><th>Mã cây</th><th>Loại vải</th><th>Màu</th><th>STT</th><th>Số lớp</th><th>Hệ số</th>${coGiatCap ? '<th>Giật cấp (cái)</th>' : ''}<th>SL cái</th><th>KG/mét đã dùng</th><th style="width:80px;">Ảnh</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="${coGiatCap ? 10 : 9}" style="text-align:center;">(chưa có cây)</td></tr>`}
            ${/* v5.90: tổng cộng cho CẢ cột Số lớp (không chỉ SL cái / KG-mét). v6.01: + cột giật cấp. */''}
            <tr style="font-weight:bold;"><td colspan="4" style="text-align:right;">Tổng cộng</td><td style="text-align:right;">${fmtNumber(tongLop)}</td><td></td>${coGiatCap ? `<td style="text-align:right;">${fmtNumber(tongGiatCap)}</td>` : ''}<td style="text-align:right;">${fmtNumber(tongCai)}</td><td style="text-align:right;">${tongKgMet ? fmtNumber(tongKgMet) : ''}</td><td></td></tr></tbody>
        </table>`;
    }).join('');
  }
  /* v5.98 — SỔ CẮT ĐÃ GHI: lấy TẤT CẢ các lần cắt (?tatCa=1, trước chỉ lấy lần gần nhất nên cắt 3 hôm
     thì chỉ thấy hôm cuối) + Ô CHỌN xem/in ĐÚNG một sổ. Đồng thời cập nhật dòng "đã ghi bao nhiêu sơ đồ"
     cho khu vực nhập liệu bên dưới (#catDaGhiInfo). */
  async function renderSoCatDaGhi(box, maDH, perm) {
    /* v6.01: dòng "Tổng SL cái" của form Cắt phải gồm CẢ phần ĐÃ GHI ở các sổ cắt trước, không chỉ phần
       đang gõ — nên hàm này ghi số đã ghi vào box.__catDaGhiCai rồi gọi lại box.__recalcCatTong() (hook do
       form Cắt gắn vào). GỐC của "Tổng SL cái (tất cả sơ đồ): 0": đơn đã cắt xong vẫn hiện 0 vì trước đây
       ô này chỉ cộng những dòng đang gõ trong form. */
    const capNhatHook = () => { if (typeof box.__recalcCatTong === 'function') box.__recalcCatTong(); };
    const timInfoEl = (id) => box.querySelector('#' + id) || (box.parentElement && box.parentElement.querySelector('#' + id));
    let data;
    try { data = (await apiGet('/api/qlsx/orders/' + maDH + '/socat?tatCa=1')).data; } catch (e) { return; }
    if (!data || !data.records || !data.records.length) {
      box.__catDaGhiCai = 0;
      const el0 = timInfoEl('catDaGhiInfo');
      if (el0) el0.innerHTML = '<b>Đã ghi:</b> chưa có sổ cắt nào';
      capNhatHook();
      return;
    }
    const recs = data.records;
    /* 🔴 v9.27 — CÙNG LỖI với nút Tách dải size: `perm` ở đây là quyền theo TAB đang mở, còn backend
       `PUT /orders/:maDH/socat/:tienDoId` gác bằng requirePermission('QLSX','edit') +
       requireChucNang('QLSX','tiendo'). Tổ cắt ghi được sổ cắt thì PHẢI sửa được sổ cắt — ẩn nút ở
       đây là màn hình khóa chặt hơn máy chủ. Xóa cũng vậy: theo quyền XÓA của chức năng tiến độ. */
    const suaDuoc = coQuyenSuaTienDo();
    const xoaDuoc = coQuyenXoaTienDo();

    // v6.01: tổng SL cái của 1 sổ = (lớp × hệ số) + giật cấp — dùng chung cho nhãn ô chọn, dòng tổng và hộp xác nhận xóa.
    const tongCaiCuaSo = (r) => (r.cays || []).reduce((s, c) => s + Number(c.SoLuongCai || 0) + Number(c.SoCaiGiatCap || 0), 0);

    // Số sơ đồ ĐÃ GHI (đếm theo sơ đồ khác nhau; sổ không gắn sơ đồ thì tính riêng theo từng sổ).
    const soDoDaGhi = new Set();
    recs.forEach(r => soDoDaGhi.add(r.SoDoID != null ? 'sd' + r.SoDoID : 'td' + r.TienDoID));
    const caiDaGhi = recs.reduce((s, r) => s + tongCaiCuaSo(r), 0);
    box.__catDaGhiCai = caiDaGhi;
    const infoEl = timInfoEl('catDaGhiInfo');
    if (infoEl) infoEl.innerHTML = `<b>Đã ghi:</b> ${fmtNumber(caiDaGhi)} cái · ${soDoDaGhi.size}${recs[0].TongSoSoDo ? '/' + recs[0].TongSoSoDo : ''} sơ đồ · ${recs.length} sổ cắt`;
    capNhatHook();
    const nhanSo = (r, i) => `Sổ ${i + 1}`
      + (r.SttSoCat != null ? ` · STT ${r.SttSoCat}` : '')
      + (Number(r.TongSoSoDo) > 1 && r.SoDoThuTu ? ` · sơ đồ ${r.SoDoThuTu}/${r.TongSoSoDo}` : '')
      + ` · ${fmtDate(r.NgayGhiNhan)} · ${(r.cays || []).length} cây`
      + ` · ${fmtNumber(tongCaiCuaSo(r))} cái`;
    /* v9.13: (a) TỰ DỌN khối cũ — nhánh "đã có sổ cắt hết" của renderCatMultiSoDo và nhánh CAT của
       renderStageFields CÙNG gọi hàm này, hai fetch chạy đua nên trước đây thi thoảng hai khối
       "Sổ cắt đã ghi nhận" chồng nhau (trùng id #soCatXem). (b) chèn SAU khung Dải size nếu có —
       giữ đúng chủ đích v8.59.1 "dải size nằm ĐẦU form".
       v9.26: khung Dải size đã dời ra NGOÀI #pStageFields (#daiSizeHost) nên nhánh (b) gần như không
       còn chạy — giữ lại vì hàm này cũng được gọi với box khác, và rơi về nhánh cuối là đúng chỗ. */
    const khoiCu = box.querySelector('#soCatKhoi');
    if (khoiCu) khoiCu.remove();
    const wrap = document.createElement('div');
    wrap.id = 'soCatKhoi';
    wrap.className = 'form-row';
    wrap.innerHTML = `<label>Sổ cắt đã ghi nhận (${recs.length} sổ) &nbsp;
        <button type="button" class="btn small secondary" id="btnInSoCat">🖨️ In sổ đang chọn</button>
        ${recs.length > 1 ? '<button type="button" class="btn small secondary" id="btnInTatCaSoCat">🖨️ In tất cả</button>' : ''}
        ${suaDuoc ? '<button type="button" class="btn small secondary" id="btnSuaSoCat">✏️ Sửa / thêm cây</button>' : ''}
        ${xoaDuoc ? '<button type="button" class="btn small danger" id="btnXoaSoCat">🗑️ Xóa sổ này</button>' : ''}</label>
      ${recs.length > 1 ? `<select id="soCatPicker" style="margin-bottom:6px;">${recs.map((r, i) => `<option value="${r.TienDoID}">${escapeHtml(nhanSo(r, i))}</option>`).join('')}</select>` : ''}
      <div id="soCatXem" style="border:1px solid var(--border);border-radius:6px;padding:8px 10px;background:#fafafa;max-height:340px;overflow:auto;"></div>`;
    const thanhDai = box.querySelector('#daiSizeBar');
    if (thanhDai && thanhDai.nextSibling) box.insertBefore(wrap, thanhDai.nextSibling);
    else if (thanhDai) box.appendChild(wrap);
    else box.insertBefore(wrap, box.firstChild);

    const picker = wrap.querySelector('#soCatPicker');
    const chonHienTai = () => {
      const id = picker ? picker.value : String(recs[recs.length - 1].TienDoID);   // 1 sổ: lấy luôn sổ đó
      const i = Math.max(0, recs.findIndex(r => String(r.TienDoID) === String(id)));
      // Gắn số hiệu sổ để bản xem/in riêng vẫn ghi "Sổ số 2/3".
      return Object.assign({}, recs[i], { __soHienThi: i + 1, __tongSo: recs.length });
    };
    const veXem = () => {
      wrap.querySelector('#soCatXem').innerHTML = buildSoCatHtml({ order: data.order, maDH: data.maDH, records: [chonHienTai()] });
    };
    if (picker) {
      picker.value = String(recs[recs.length - 1].TienDoID);   // mặc định mở sổ MỚI NHẤT
      picker.addEventListener('change', veXem);
    }
    veXem();

    wrap.querySelector('#btnInSoCat').addEventListener('click', () =>
      printHtml('Sổ cắt - ' + maDH, buildSoCatHtml({ order: data.order, maDH: data.maDH, records: [chonHienTai()] })));
    const bTatCa = wrap.querySelector('#btnInTatCaSoCat');
    if (bTatCa) bTatCa.addEventListener('click', () => printHtml('Sổ cắt (tất cả) - ' + maDH, buildSoCatHtml(data)));
    const bSua = wrap.querySelector('#btnSuaSoCat');
    if (bSua) bSua.addEventListener('click', () => {
      const r = chonHienTai();
      if (r) openSuaSoCatModal(maDH, r, () => { wrap.remove(); renderSoCatDaGhi(box, maDH, perm); });
    });
    /* v5.99: XÓA SỔ CẮT — nói rõ hệ quả trước khi xóa vì SL cắt của sổ này đang được các công đoạn sau
       và bảng lương trải vải cắt đọc; xóa là mấy con số đó đổi theo. */
    const bXoa = wrap.querySelector('#btnXoaSoCat');
    if (bXoa) bXoa.addEventListener('click', async () => {
      const r = chonHienTai();
      if (!r) return;
      const tongCai = tongCaiCuaSo(r);   // v6.01: gồm cả giật cấp
      const nd = `XÓA sổ cắt số ${r.__soHienThi}/${r.__tongSo}`
        + (r.SttSoCat != null ? ` (STT sổ cắt ${r.SttSoCat})` : '')
        + ` ngày ${fmtDate(r.NgayGhiNhan)}?\n\n`
        + `Sổ này có ${(r.cays || []).length} cây vải, ${fmtNumber(tongCai)} SL cái.\n`
        + `Xóa xong: tổng SL cắt của đơn GIẢM đúng phần này -> ảnh hưởng đối chiếu Kho nhập, lương trải vải cắt và báo cáo năng suất.\n`
        + `Công đoạn hiện tại của đơn KHÔNG bị kéo lùi. Thao tác này KHÔNG hoàn lại được.`;
      if (!confirm(nd)) return;
      try {
        await apiDelete(`/api/qlsx/orders/${encodeURIComponent(maDH)}/socat/${r.TienDoID}`);
        toast('Đã xóa sổ cắt.', 'success');
        wrap.remove();
        renderSoCatDaGhi(box, maDH, perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ================================================================================================
     v6.15 — GIÁ THÀNH SẢN PHẨM CỦA 1 LỆNH SẢN XUẤT
     Chọn lệnh SX từ danh sách -> xem bảng bóc tách 5 nhóm chi phí (vải theo từng cây / phụ kiện / gia công
     ngoài + may nhà làm / in thêu / chi phí chung nhập tay) -> ra giá thành 1 sản phẩm. In được.
     Số liệu lấy từ dữ liệu ĐÃ CÓ, không nhập lại; chỗ nào thiếu đơn giá hay thiếu KG/mét đã dùng thì
     ĐÁNH DẤU ĐỎ chứ không âm thầm tính 0 — nhìn là biết phải đi khai thêm ở đâu.
     ================================================================================================ */
  /* ==============================================================================================
     v11.09 — BẢNG GIÁ BÁN THEO NHÓM KHÁCH trên Danh sách Giá thành.

     🔴 BA HÀM NÀY CHỈ VẼ. Mọi con số (giá bán, hai cột lãi) do máy chủ tính sẵn ở
     `utils/giaBanTheoNhom.js`. Đừng bao giờ thêm một phép nhân vào đây — thêm là có bản công thức
     thứ hai, rồi bản in có bản thứ ba (bài học v9.86: phải-thu-khách lệch 640 triệu vì đúng chuyện
     này).
     ============================================================================================== */
  function nutBangGiaHtml(cotGia, hienGia) {
    if (!cotGia.length) {
      /* Chưa khai nhóm nào thì KHÔNG hiện nút — nhưng phải chỉ đường, không thì người dùng chạy
         migration xong mở màn ra thấy y như cũ và tưởng bản mới không có gì. */
      return `<div class="empty-hint" style="margin-bottom:8px;">💲 <b>Bảng giá bán theo nhóm khách</b>:
        chưa có nhóm nào khai giá. Vào <b>Danh mục → Nhóm khách hàng</b>, gõ <b>% giá bán</b> và tích
        <b>“Hiện thành một cột giá”</b> cho nhóm nào muốn hiện cột.</div>`;
    }
    return `<div class="toolbar" style="margin-bottom:8px;">
      <button type="button" class="btn small ${hienGia ? '' : 'secondary'}" id="btnHienGia">💲 ${hienGia ? 'Ẩn' : 'Hiện'} bảng giá bán (${cotGia.length} nhóm)</button>
      <span class="empty-hint" style="padding:0;">Giá bán = <b>Giá thành chia sổ cắt × %</b> của nhóm.</span>
    </div>
    ${/* 🔴 v11.10 — GIẢI THÍCH HAI CỘT LÃI NGAY TRÊN MÀN, không giấu trong tooltip.
         Nguyen hỏi thẳng "lãi trên giá bán với lãi trên giá vốn là như nào" — câu hỏi đó mà phải di
         chuột lên tiêu đề mới có lời đáp thì thiết kế sai. Đặt ví dụ bằng SỐ, không định nghĩa suông. */''}
    ${hienGia ? `<div class="empty-hint" style="margin-bottom:8px;line-height:1.6;">
      <b>Hai cột lãi khác nhau ở MẪU SỐ — cùng một số tiền lãi, chia cho hai thứ khác nhau.</b>
      Vốn <b>100.000</b>, bán <b>130.000</b> ⇒ lãi <b>30.000 đ</b>:<br>
      · <b>Lãi / giá bán = 23,1%</b> — trong 100 đồng <i>khách trả</i> thì 23,1 đồng là lãi. Đây là số
      kế toán dùng, và là số <b>Báo cáo kinh doanh</b> đang hiện.<br>
      · <b>Lãi / giá vốn = 30%</b> — bỏ ra 100 đồng <i>vốn</i> thì lãi 30 đồng. Đây là số hay nói miệng
      khi bảo "ăn 30%". <b>Luôn lớn hơn</b> cột bên trái.<br>
      ⚠️ Cả hai so với <b>giá vốn đã chốt</b> (chia nhập kho), không so với giá thành sổ cắt — nên lãi
      thật thường <b>thấp hơn</b> % đã gõ. Dấu <b style="color:#ef6c00;">*</b> = lệnh chưa chốt giá vốn, số còn là tạm.
    </div>` : ''}`;
  }
  /* 🔴 v11.10 — TIÊU ĐỀ HAI TẦNG (Nguyen vẽ tay: tên nhóm trùm lên các cột con).
     Bản v11.09 để một tầng phẳng nên "NPP 130% | lãi/bán | lãi/vốn | Siêu Thị 125% | lãi/bán |
     lãi/vốn" nhìn không ra cột nào thuộc nhóm nào — chính chỗ anh chỉ.
     `common.js` đã có sẵn luật cho thead nhiều hàng (xem dòng "thead nhiều hàng (tiêu đề nhóm)"):
     `__soCotCuaBang` chỉ đếm HÀNG ĐẦU và có cộng colspan, bản in cho ô STT cao trọn khối tiêu đề.
     ⇒ TẦNG MỘT phải khai đủ colspan/rowspan, không thì mọi thứ ăn theo số cột đều lệch. */
  function tieuDeGiaTang1Html(cotGia) {
    return `<th class="num" rowspan="2" style="width:110px;background:#fff8e1;vertical-align:bottom;" title="Giá thành 1 SP chia TỔNG SỔ CẮT — đây là số đem nhân %. Khác với cột Giá thành đã chốt (chia nhập kho).">Giá thành<br>(sổ cắt)</th>`
      + cotGia.map(c => `
        <th colspan="3" style="text-align:center;background:#e8f5e9;border-left:2px solid #a5d6a7;" title="${escapeHtml(c.tenNhom)}: bán bằng ${c.phanTram}% giá thành sổ cắt${c.lamTron ? `, làm tròn ${c.lamTron}` : ''}">
          ${escapeHtml(c.tenNhom)}
          <span style="font-weight:400;font-size:11px;${c.duoiGiaVon ? 'color:#c62828;' : 'color:#5f6368;'}">· ${c.phanTram}%${c.duoiGiaVon ? ' ⚠ dưới vốn' : ''}</span></th>`).join('');
  }
  function tieuDeGiaTang2Html(cotGia) {
    return cotGia.map(() => `
        <th class="num" style="background:#e8f5e9;border-left:2px solid #a5d6a7;">Giá bán</th>
        <th class="num" style="background:#e8f5e9;font-weight:400;font-size:11px;" title="(giá bán − giá vốn) ÷ GIÁ BÁN. Trong 100 đồng thu của khách thì bao nhiêu đồng là lãi. Cùng công thức Tỷ lệ lãi của Báo cáo kinh doanh.">Lãi / giá bán</th>
        <th class="num" style="background:#e8f5e9;font-weight:400;font-size:11px;" title="(giá bán − giá vốn) ÷ GIÁ VỐN. Bỏ ra 100 đồng vốn thì lãi bao nhiêu đồng. Luôn LỚN HƠN cột bên trái.">Lãi / giá vốn</th>`).join('');
  }
  function oGiaHtml(o, cotGia) {
    const mo = '<span class="empty-hint" style="padding:0;">—</span>';
    const goc = (o.GiaThanhCat === null || o.GiaThanhCat === undefined) ? null : Number(o.GiaThanhCat);
    /* 🔴 v11.10 (Nguyen: *"Sao lại có giá thành / sổ cắt chưa tính. phải tự động chứ"*).
       Không còn trạng thái "chưa tính" bắt người dùng đi bấm — hàng đợi tự nghiền. Chỉ còn HAI ca,
       và phải phân biệt được, vì chúng khác hẳn nhau:
         · chưa ghi sổ cắt → KHÔNG CÓ mẫu số, tính mấy cũng không ra. Chờ là chờ vô ích.
         · còn lại         → đang trong hàng đợi, tải lại là có.
       Dùng `TongSLCatChinh` danh sách vốn đã có sẵn, không hỏi thêm máy chủ câu nào. */
    const coSoCat = Number(o.TongSLCatChinh) > 0;
    const oGoc = goc != null && goc > 0
      ? `<b>${fmtNumber(goc)}</b>${o.GiaThanhCatNgay ? `<div style="font-size:11px;color:#5f6368;">${fmtDate(o.GiaThanhCatNgay)}</div>` : ''}`
      : (coSoCat
        ? `<span style="font-size:12px;color:#ef6c00;" title="Máy chủ đang tính ở nền. Tải lại trang sau ít giây.">đang tính…</span>`
        : `<span class="empty-hint" style="padding:0;" title="Chưa ghi sổ cắt thì không có mẫu số để chia — không phải lỗi, và chờ cũng không ra số.">chưa ghi sổ cắt</span>`);
    const ds = Array.isArray(o.GiaBan) ? o.GiaBan : [];
    const oLai = (v, tam) => {
      if (v === null || v === undefined) return mo;
      const n = Number(v);
      return `<span style="font-size:12px;color:${n < 0 ? '#c62828' : '#137333'};">${n}%${tam ? '<span title="Lệnh chưa chốt giá vốn — lãi đang tính tạm theo chính giá thành sổ cắt, nên CAO hơn lãi thật." style="color:#ef6c00;">*</span>' : ''}</span>`;
    };
    return `<td class="num" style="background:#fffdf5;">${oGoc}</td>`
      + cotGia.map((c, i) => {
        const g = ds[i] || {};
        return `<td class="num" style="background:#f6fbf6;">${g.giaBan == null ? mo : `<b>${fmtNumber(g.giaBan)}</b>`}</td>`
          + `<td class="num" style="background:#f6fbf6;">${oLai(g.laiTrenBan, g.laiTheoTam)}</td>`
          + `<td class="num" style="background:#f6fbf6;">${oLai(g.laiTrenVon, g.laiTheoTam)}</td>`;
      }).join('');
  }

  async function renderGiaThanh(perm) {
    const body = document.getElementById('qBody');
    const resGT = await apiGet('/api/qlsx/giathanh');
    const orders = resGT.data || [];
    const soMacDinh = Number(resGT.soChiPhiChungMacDinh) || 0;   // v8.95
    /* ============================================================================================
       v11.09 (Nguyen 22/12/2026) — BẢNG GIÁ BÁN THEO NHÓM KHÁCH.
       `cotGia` + từng ô giá ĐỀU do máy chủ tính sẵn (utils/giaBanTheoNhom.js). Màn này CHỈ VẼ —
       không có một phép nhân nào ở đây, và đừng thêm vào: thêm là có bản công thức thứ hai.
       Rỗng (chưa chạy migration_v934 / chưa khai nhóm nào) ⇒ bảng hiện y như trước bản này.
       ============================================================================================ */
    const cotGia = resGT.cotGia || [];
    /* v11.10: máy chủ vừa đẩy bao nhiêu lệnh vào hàng đợi tính giá thành ở nền. Nói ra + tự tải lại
       MỘT lần, để người dùng không phải tự đoán khi nào số hiện. Chỉ một lần: `dangTinh` lần sau sẽ
       là 0 (hàng đợi nhớ đã thử lệnh nào) nên không có vòng lặp tải vô tận. */
    const dangTinh = Number(resGT.dangTinh) || 0;
    const treGiay = Math.max(8, Math.ceil((Number(resGT.treHangDoiMs) || 8000) / 1000));
    /* Bảng vốn đã 8 cột; mỗi nhóm khách thêm 3 cột nữa nên 3 nhóm là 17 cột — gập lại được, và nhớ
       lựa chọn của người dùng cho lần mở sau. */
    const KHOA_HIEN_GIA = 'qlsxHienBangGia';
    let hienGia = false;
    try { hienGia = localStorage.getItem(KHOA_HIEN_GIA) === '1'; } catch (e) { hienGia = false; }
    const veGia = cotGia.length > 0 && hienGia;
    body.innerHTML = `
      <h3 style="margin-top:0;">Giá thành sản phẩm</h3>
      ${/* v7.89: giá thành 1 SP = (chi phí sản xuất ÷ SL) + chi phí chung. Chi phí chung nay là số
           của MỘT sản phẩm, không chia nữa — nói rõ ngay đây để không ai khai nhầm tổng cả lệnh. */''}
      <p class="empty-hint">Chọn 1 lệnh sản xuất để bóc tách chi phí: <b>vải đã cắt × đơn giá từng cây</b> · <b>phụ kiện × đơn giá</b>
        · <b>gia công ngoài / may nhà làm</b> · <b>in thêu</b> · <b>chi phí chung</b> (nhập tay).<br>
        <b>Giá thành 1 SP = (chi phí sản xuất ÷ SL QC đạt) + chi phí chung.</b>
        Chi phí chung khai theo <b>1 sản phẩm</b>, không phải tổng cả lệnh.</p>
      ${/* v8.95: cài đặt chi phí chung MỘT LẦN cho mọi lệnh (ChiPhiChungMacDinh). Lệnh nào khai riêng
           thì dùng riêng, bỏ chung — nói rõ ngay ở nút để không ai tưởng là cộng dồn. */''}
      <div class="toolbar" style="margin-bottom:8px;">
        <button type="button" class="btn small secondary" id="btnCaiDatCPC">⚙️ Chi phí chung mặc định (áp cho mọi lệnh)</button>
        <span class="empty-hint" style="padding:0;">Lệnh <b>chưa khai</b> chi phí chung riêng sẽ dùng bộ này. Lệnh đã khai riêng thì dùng riêng, <b>không cộng</b> thêm.
        Giá thành <b>tự chốt</b> và nạp vào Giá vốn hàng hóa khi lệnh <b>rời công đoạn QC</b>.</span>
      </div>
      ${/* v7.89: cột "Mã hàng" đổi thành "Mã rập"; "Tổng SL" lấy SỔ CẮT theo vải chính, không lấy
           TongSoLuong khai ở Ra lệnh SX (số khai chỉ là kế hoạch, giá thành phải soi số cắt thật). */''}
      ${/* v7.93: cột TRẠNG THÁI của lệnh SX. Danh sách này liệt kê MỌI lệnh (kể cả Đã hủy, kể cả
           lệnh mới ra chưa cắt), mà giá thành chỉ có nghĩa khi lệnh đã chạy xong — không nhìn thấy
           trạng thái thì phải mở từng lệnh ra mới biết con số đang tính là của lệnh còn dở.
           Dùng ĐÚNG statusWithStage của Danh sách lệnh SX để hai màn cùng một màu, một cách gọi. */''}
      ${dangTinh > 0 ? `<div class="empty-hint" style="margin-bottom:8px;color:#ef6c00;">⏳ Đang tính giá thành (sổ cắt) cho <b>${dangTinh}</b> lệnh ở nền — không phải bấm gì. Màn hình tự tải lại sau khoảng ${treGiay * 2} giây.</div>` : ''}
      ${nutBangGiaHtml(cotGia, hienGia)}
      ${/* v11.10: khi có bảng giá thì thead có HAI hàng — 7 cột gốc + Thao tác phải rowspan="2",
            không thì chúng chỉ cao một nửa và hàng hai đội lên. */''}
      <table><thead><tr>${['Mã ĐH', 'Tên sản phẩm', 'Mã rập', 'Trạng thái', 'Tổng SL (sổ cắt — vải chính)', 'Chi phí chung', 'Giá thành đã chốt']
          .map(t => `<th${veGia ? ' rowspan="2" style="vertical-align:bottom;"' : ''}>${t}</th>`).join('')}${
        veGia ? tieuDeGiaTang1Html(cotGia) : ''}<th style="width:210px${veGia ? ';vertical-align:bottom' : ''}"${veGia ? ' rowspan="2"' : ''}>Thao tác</th></tr>${
        veGia ? `<tr>${tieuDeGiaTang2Html(cotGia)}</tr>` : ''}</thead>
      <tbody>${orders.map(o => `<tr>
        <td><a href="#" class="act-gt-lenh" data-madh="${escapeHtml(o.MaDH)}" title="Xem/in Lệnh sản xuất">${escapeHtml(o.MaDH)}</a></td>
        <td>${escapeHtml(o.TenSanPham || '')}</td><td>${escapeHtml(o.MaRap || '')}</td>
        <td>${statusWithStage(o.TrangThai, o.TenCongDoan, o.TenNhaGiaCong, o.MaCongDoan)}</td>
        ${/* Chưa ghi sổ cắt thì nói rõ, KHÔNG lùi về số khai ở Ra lệnh SX — lùi âm thầm là người
             đọc tưởng đã cắt xong đủ số đó. */''}
        <td style="text-align:right;">${Number(o.TongSLCatChinh) > 0
          ? fmtNumber(o.TongSLCatChinh)
          : '<span class="empty-hint" style="padding:0;">chưa ghi sổ cắt</span>'}</td>
        ${/* v8.95: riêng thắng chung — chưa khai riêng thì nói "mặc định", không nói "Chưa khai". */''}
        <td>${Number(o.SoChiPhiChung) > 0 ? `<span class="badge green">riêng: ${o.SoChiPhiChung} dòng</span>`
            : (soMacDinh > 0 ? `<span class="badge" style="background:#e3f2fd;color:#0d47a1;">mặc định (${soMacDinh} dòng)</span>` : '<span class="badge">Chưa khai</span>')}</td>
        <td style="text-align:right;">${o.GiaThanhChot != null
            ? `<b>${fmtNumber(o.GiaThanhChot)}</b><div style="font-size:11px;color:#5f6368;">${o.GiaThanhChotNgay ? fmtDate(o.GiaThanhChotNgay) : ''}</div>`
            : '<span class="empty-hint" style="padding:0;">—</span>'}</td>
        ${veGia ? oGiaHtml(o, cotGia) : ''}
        <td><button class="btn small secondary act-gt" data-madh="${escapeHtml(o.MaDH)}">💰 Tính giá thành</button></td>
      </tr>`).join('') || `<tr><td colspan="${8 + (veGia ? cotGia.length * 3 + 1 : 0)}" class="empty-hint">Chưa có lệnh sản xuất nào</td></tr>`}</tbody></table>`;
    themOTimTuDong(body);   // v9.05: ô tìm Mã ĐH / Tên SP / Mã rập / Trạng thái
    body.querySelectorAll('.act-gt').forEach(b => b.addEventListener('click', () => openGiaThanhModal(b.dataset.madh, perm)));
    body.querySelectorAll('.act-gt-lenh').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); printLenhSanXuat(a.dataset.madh); }));
    const bCD = body.querySelector('#btnCaiDatCPC');
    if (bCD) bCD.addEventListener('click', () => openCaiDatChiPhiChungModal(perm));
    /* v11.09: bật/tắt bảng giá. Vẽ lại cả màn thay vì giấu cột bằng CSS — giấu bằng CSS thì ô tìm
       (`themOTimTuDong`) vẫn soi vào các cột đang ẩn và lọc ra những dòng người dùng không thấy lý do. */
    /* v11.10: tự tải lại MỘT lần sau khi hàng đợi kịp chạy. `dangTinh` lần sau = 0 nên không lặp.
       Kiểm `document.body.contains(body)` — người dùng chuyển tab trong lúc chờ thì đừng vẽ đè. */
    if (dangTinh > 0) setTimeout(() => {
      if (document.body.contains(body)) renderGiaThanh(perm).catch(() => {});
    }, treGiay * 2000);
    const bG = body.querySelector('#btnHienGia');
    if (bG) bG.addEventListener('click', () => {
      try { localStorage.setItem(KHOA_HIEN_GIA, hienGia ? '0' : '1'); } catch (e) { /* chế độ ẩn danh */ }
      renderGiaThanh(perm);
    });
  }

  let __cpcIdx = 0;
  /* Một dòng nhập chi phí chung — dùng chung cho form RIÊNG từng lệnh và form MẶC ĐỊNH (v8.95). */
  /* v10.72: + cột NHÓM (anh nói "CFC là nhóm gồm nhiều khoản con") và + cột ĐƠN VỊ (chỉ ở bộ MẶC
     ĐỊNH — `coDV`). Form RIÊNG của một lệnh KHÔNG có cột đơn vị: dòng riêng vốn đã thuộc về đúng một
     lệnh, mà lệnh thì đã có đơn vị của nó; thêm ô nữa chỉ tạo chỗ để khai mâu thuẫn. */
  function dongChiPhiChungHtml(p, coDV) {
    const i = ++__cpcIdx;
    p = p || {};
    const dv = String(p.DonViTinh || '').trim();
    const dsDV = (dm && dm.donViTinh) || [];
    const coTrongDM = dsDV.some(x => String(x.TenDonVi || '').trim().toLowerCase() === dv.toLowerCase());
    return `<tr data-cpcrow data-idx="${i}">
      <td><input class="cpc-nhom" value="${escapeHtml(p.NhomChiPhi || '')}" placeholder="VD: CFC"></td>
      <td><input class="cpc-ten" value="${escapeHtml(p.TenChiPhi || '')}" placeholder="VD: Đóng gói, điện nước, khấu hao..."></td>
      ${coDV ? `<td><select class="cpc-dv" title="Để trống = áp cho MỌI lệnh. Chọn đơn vị = chỉ áp cho lệnh cùng đơn vị tính.">
        <option value="">-- mọi đơn vị --</option>
        ${dsDV.map(x => `<option value="${escapeHtml(x.TenDonVi)}" ${dv && String(x.TenDonVi || '').trim().toLowerCase() === dv.toLowerCase() ? 'selected' : ''}>${escapeHtml(x.TenDonVi)}</option>`).join('')}
        ${dv && !coTrongDM ? `<option value="${escapeHtml(dv)}" selected>${escapeHtml(dv)} (ngoài danh mục)</option>` : ''}
      </select></td>` : ''}
      <td class="col-so"><input class="cpc-tien" type="number" min="0" step="0.01" value="${p.SoTien != null ? p.SoTien : ''}"></td>
      <td><input class="cpc-ghichu" value="${escapeHtml(p.GhiChu || '')}"></td>
      <td class="col-nut"><button type="button" class="btn small danger cpc-xoa" title="Xóa dòng">X</button></td></tr>`;
  }
  function docChiPhiChungTuForm(root) {
    return Array.from(root.querySelectorAll('[data-cpcrow]')).map(r => ({
      tenChiPhi: r.querySelector('.cpc-ten').value || '',
      soTien: r.querySelector('.cpc-tien').value || 0,
      ghiChu: r.querySelector('.cpc-ghichu').value || null,
      nhomChiPhi: (r.querySelector('.cpc-nhom') || {}).value || null,   // v10.72
      donViTinh: (r.querySelector('.cpc-dv') || {}).value || ''          // v10.72: '' = mọi đơn vị
    })).filter(x => String(x.tenChiPhi).trim() || Number(x.soTien) > 0);
  }

  /* ============================================================================================
     v8.95 — CÀI ĐẶT CHI PHÍ CHUNG MẶC ĐỊNH (ChiPhiChungMacDinh, migration_v882).
     Nguyen 2026-10-22: "bên tính giá thành sẽ có cài đặt phần chi phí chung chung tất cả lệnh SX".
     Số tiền là đ / 1 SẢN PHẨM — cùng nghĩa với chi phí chung riêng từng lệnh (v7.89).
     Luật kết hợp (Nguyen chốt): lệnh CÓ khai riêng → dùng riêng, bỏ chung. Không cộng hai nguồn.
     ============================================================================================ */
  async function openCaiDatChiPhiChungModal(perm) {
    let ds = [], chuaMigration = false, coDVT = false;
    try {
      const r = await apiGet('/api/qlsx/caidat-giathanh/chiphichung');
      ds = r.data || []; chuaMigration = !!r.chuaMigration; coDVT = !!r.coDonViTinh;   // v10.72
    } catch (err) { toast('Không tải được chi phí chung mặc định: ' + err.message, 'error'); return; }
    const suaDuoc = !perm || perm.canEdit;
    const modal = openModal(`
      <h3>Chi phí chung mặc định — áp cho MỌI lệnh sản xuất</h3>
      <p class="empty-hint" style="text-align:left;">Số tiền tính cho <b>1 sản phẩm</b>. Lệnh nào <b>chưa khai</b> chi phí chung riêng sẽ cộng bộ này vào giá thành.
        Lệnh <b>đã khai riêng</b> thì dùng phần riêng, <b>không</b> cộng bộ này. Sửa ở đây là mọi lệnh đang dùng bộ mặc định đổi theo ngay
        (giá vốn đã chốt trong Báo cáo kinh doanh thì <b>không</b> tự đổi — bấm "Chốt giá thành" ở từng lệnh nếu muốn cập nhật).</p>
      ${chuaMigration ? '<div class="empty-hint" style="color:#c62828;text-align:left;">⚠️ Chưa chạy <b>migration_v882.sql</b> — chưa lưu được.</div>' : ''}
      ${/* v10.72: chưa chạy migration_v928 thì KHÔNG hiện cột Đơn vị — hiện mà lưu không được là người
           dùng khai xong mới biết mất (CLAUDE.md §0.1-3). */''}
      ${coDVT ? `<div class="empty-hint" style="text-align:left;color:#0d47a1;">🆕 Cột <b>Đơn vị</b>: để trống = áp cho <b>mọi</b> lệnh (như cũ). Chọn đơn vị = chỉ áp cho lệnh có <b>cùng đơn vị tính</b>.
        VD khai hai dòng "Đóng gói": <b>Bộ</b> 2.000 và <b>Cái</b> 1.000 — lệnh tự nhặt dòng khớp đơn vị của nó.</div>`
        : '<div class="empty-hint" style="text-align:left;color:#b06000;">Chưa tách được giá theo đơn vị (Bộ / Cái): máy chủ chưa chạy <b>migration_v928.sql</b>.</div>'}
      <div class="lap-wrap"><table class="lap-table">
        <colgroup><col style="width:14%"><col style="width:30%">${coDVT ? '<col style="width:14%">' : ''}<col style="width:16%"><col><col style="width:42px"></colgroup>
        <thead><tr><th>Nhóm</th><th>Tên chi phí</th>${coDVT ? '<th>Đơn vị</th>' : ''}<th>Số tiền / 1 SP</th><th>Ghi chú</th><th></th></tr></thead>
        <tbody id="cpcMdRows">${ds.length ? ds.map(x => dongChiPhiChungHtml(x, coDVT)).join('') : dongChiPhiChungHtml(null, coDVT)}</tbody></table></div>
      <div class="toolbar" style="margin-top:6px;">
        <button type="button" class="btn small secondary" id="cpcMdThem">+ Thêm dòng</button>
        <span class="empty-hint" style="padding:0;">Tổng / 1 SP: <b id="cpcMdTong">0</b></span>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="cpcMdDong">Đóng</button>
        ${suaDuoc && !chuaMigration ? '<button type="button" class="btn" id="cpcMdLuu">💾 Lưu</button>' : ''}
      </div>`);
    const tinhTong = () => {
      let t = 0;
      modal.querySelectorAll('#cpcMdRows [data-cpcrow]').forEach(r => { t += Number(r.querySelector('.cpc-tien').value) || 0; });
      modal.querySelector('#cpcMdTong').textContent = fmtNumber(t);
    };
    const wire = (r) => {
      if (!r) return;
      r.querySelector('.cpc-tien').addEventListener('input', tinhTong);
      r.querySelector('.cpc-xoa').addEventListener('click', () => {
        if (modal.querySelectorAll('#cpcMdRows [data-cpcrow]').length > 1) r.remove();
        else r.querySelectorAll('input').forEach(i => { i.value = ''; });
        tinhTong();
      });
    };
    modal.querySelectorAll('#cpcMdRows [data-cpcrow]').forEach(wire);
    tinhTong();
    modal.querySelector('#cpcMdDong').addEventListener('click', closeModal);
    modal.querySelector('#cpcMdThem').addEventListener('click', () => {
      modal.querySelector('#cpcMdRows').insertAdjacentHTML('beforeend', dongChiPhiChungHtml(null, coDVT));
      wire(modal.querySelector('#cpcMdRows [data-cpcrow]:last-child'));
    });
    const bLuu = modal.querySelector('#cpcMdLuu');
    if (bLuu) bLuu.addEventListener('click', async () => {
      const items = docChiPhiChungTuForm(modal.querySelector('#cpcMdRows'));
      try {
        await apiPut('/api/qlsx/caidat-giathanh/chiphichung', { items });
        toast(`Đã lưu ${items.length} dòng chi phí chung mặc định.`, 'success');
        closeModal();
      } catch (err) { toast(err.message, 'error'); }
    });
  }
  async function openGiaThanhModal(maDH, perm) {
    let d;
    try { d = (await apiGet('/api/qlsx/giathanh/' + encodeURIComponent(maDH))).data; }
    catch (err) { toast('Không tính được giá thành: ' + err.message, 'error'); return; }
    const suaDuoc = !perm || perm.canEdit;
    const dongCPC = dongChiPhiChungHtml;
    /* v8.95: `d.chiPhiChung` có thể là BỘ MẶC ĐỊNH (nguonChiPhiChung = 'chung'). KHÔNG đổ bộ đó vào ô
       nhập riêng — người dùng bấm Lưu không sửa gì là bộ mặc định bị chép thành "riêng" của lệnh, từ
       đó lệnh này không còn đổi theo cài đặt chung nữa mà không ai biết. Ô riêng để TRỐNG, kèm nút
       "Chép từ mặc định" cho ai cố ý muốn tách ra sửa. */
    const dangDungChung = d.nguonChiPhiChung === 'chung';
    const cpcRieng = dangDungChung ? [] : (d.chiPhiChung || []);
    const modal = openModal(`
      <h3>Giá thành sản phẩm — ${escapeHtml(maDH)}</h3>
      <div id="gtXem">${buildGiaThanhBody(d)}</div>
      ${suaDuoc ? `<h4 style="margin:14px 0 4px;">Chi phí chung RIÊNG của lệnh này (đ / 1 SP)</h4>
      ${dangDungChung ? `<div class="empty-hint" style="text-align:left;color:#0d47a1;">Lệnh này đang dùng <b>bộ chi phí chung mặc định</b> (${(d.chiPhiChung || []).length} dòng, ${fmtNumber(d.tong && d.tong.chiPhiChung)} đ/SP).
        Khai ở đây là <b>thay thế hẳn</b> bộ mặc định cho riêng lệnh này. <button type="button" class="btn small secondary" id="cpcChepMacDinh">Chép bộ mặc định xuống để sửa</button></div>` : ''}
      <div class="lap-wrap"><table class="lap-table">
        ${/* v10.72: form RIÊNG không có cột Đơn vị — dòng riêng đã thuộc về đúng một lệnh, mà lệnh đã
             có đơn vị của nó; thêm ô nữa chỉ tạo chỗ khai mâu thuẫn. */''}
        <colgroup><col style="width:14%"><col style="width:30%"><col style="width:18%"><col><col style="width:42px"></colgroup>
        <thead><tr><th>Nhóm</th><th>Tên chi phí</th><th>Số tiền / 1 SP</th><th>Ghi chú</th><th></th></tr></thead>
        <tbody id="cpcRows">${cpcRieng.length ? cpcRieng.map(x => dongCPC(x, false)).join('') : dongCPC(null, false)}</tbody></table></div>
      <div class="toolbar" style="margin-top:6px;">
        <button type="button" class="btn small secondary" id="cpcThem">+ Thêm dòng chi phí</button>
        <button type="button" class="btn small" id="cpcLuu">💾 Lưu chi phí chung &amp; tính lại</button>
        <span class="empty-hint" style="padding:0;">Tổng riêng / 1 SP: <b id="cpcTong">0</b></span>
      </div>` : ''}
      <div class="modal-actions">
        ${suaDuoc ? '<button type="button" class="btn secondary" id="gtChot" title="Ghi mốc giá thành lên lệnh và nạp vào Giá vốn hàng hóa (luật: chỉ ghi đè giá vốn cùng lệnh SX)">📌 Chốt giá thành &amp; nạp giá vốn</button>' : ''}
        ${/* v10.77: từ bản này giá vốn TỰ nạp lại sau ~8 giây mỗi khi sửa chi phí. Nút này chỉ để
             KHÔNG PHẢI CHỜ, và để quét lại toàn bộ lệnh cũ sau lần copy đầu tiên. */''}
        ${suaDuoc ? '<button type="button" class="btn secondary" id="gtQuet" title="Chạy ngay hàng đợi tự nạp giá vốn (bình thường nó tự chạy sau ~8 giây). Giữ Ctrl khi bấm để quét lại TOÀN BỘ lệnh đã từng chốt.">🔄 Nạp lại giá vốn ngay</button>' : ''}
        <button type="button" class="btn secondary" id="gtIn">🖨️ In bảng giá thành</button>
        <button type="button" class="btn" id="gtDong">Đóng</button>
      </div>`);
    const bChep = modal.querySelector('#cpcChepMacDinh');
    if (bChep) bChep.addEventListener('click', () => {
      const tb = modal.querySelector('#cpcRows');
      tb.innerHTML = (d.chiPhiChung || []).map(x => dongCPC(x, false)).join('') || dongCPC(null, false);
      modal.querySelectorAll('#cpcRows [data-cpcrow]').forEach(wireCPC);
      tinhTongCPC();
      bChep.disabled = true;
    });
    /* v10.77 — chạy ngay hàng đợi tự nạp giá vốn. Ctrl+bấm = quét lại MỌI lệnh đã từng chốt
       (dùng một lần sau khi copy bản này lên, để các lệnh cũ bắt kịp). */
    const bQuet = modal.querySelector('#gtQuet');
    if (bQuet) bQuet.addEventListener('click', async (ev) => {
      const tatCa = ev.ctrlKey || ev.metaKey;
      if (tatCa && !confirm('Quét lại giá vốn cho TOÀN BỘ lệnh đã từng chốt?\n\n'
        + 'Chỉ nạp lại những lệnh có giá thành đã lệch; luật ghi đè giữ nguyên (không đụng mã Khai tay / mã của lệnh khác).\n'
        + 'Có thể mất vài phút nếu nhiều lệnh.')) return;
      bQuet.disabled = true; const cu = bQuet.textContent; bQuet.textContent = '⏳ Đang nạp...';
      try {
        const kq = (await apiPost('/api/qlsx/giavon/napngay' + (tatCa ? '?tatca=1' : ''), {})).data || {};
        toast(`Đã xét ${fmtNumber(kq.daXet || 0)} lệnh, nạp lại giá vốn ${fmtNumber(kq.daNap || 0)} lệnh`
          + (kq.loi ? `, ${fmtNumber(kq.loi)} lỗi (xem log pm2)` : '') + '.', kq.loi ? 'warning' : 'success', 7000);
        closeModal(); openGiaThanhModal(maDH, perm);
      } catch (err) { toast(err.message, 'error', 8000); bQuet.disabled = false; bQuet.textContent = cu; }
    });
    /* v10.99 — lưu SỐ LƯỢNG THÀNH PHẨM gõ tay (chỉ hiện với lệnh giao gia công đóng gói).
       Lưu xong mở lại modal để mọi con số tính lại từ máy chủ — KHÔNG tự sửa số trên màn, vì mẫu số
       đổi thì giá thành, tổng chi phí và dòng giá vốn đối chiếu đều đổi theo. */
    const bSLTP = modal.querySelector('#gtSLTPLuu');
    if (bSLTP) bSLTP.addEventListener('click', async () => {
      const o = modal.querySelector('#gtSLTP');
      bSLTP.disabled = true; const cu = bSLTP.textContent; bSLTP.textContent = '⏳ Đang lưu...';
      try {
        await apiPut('/api/qlsx/giathanh/' + encodeURIComponent(maDH) + '/slthanhpham', { soLuong: o ? o.value : '' });
        toast((o && String(o.value).trim() !== '') ? 'Đã lưu số lượng thành phẩm.' : 'Đã xoá số lượng thành phẩm gõ tay.', 'success');
        closeModal(); openGiaThanhModal(maDH, perm);
      } catch (err) { toast(err.message, 'error', 8000); bSLTP.disabled = false; bSLTP.textContent = cu; }
    });
    const bChot = modal.querySelector('#gtChot');
    if (bChot) bChot.addEventListener('click', async () => {
      if (!confirm('Chốt giá vốn của lệnh ' + maDH + ' và nạp vào Giá vốn hàng hóa?\n\n'
        + '🔴 Lấy dòng "Giá vốn nhập kho" (chia SL QC đạt / phiếu nhập kho), KHÔNG lấy dòng "GIÁ THÀNH 1 SẢN PHẨM" (chia sổ cắt).\n\n'
        + 'Giá vốn chỉ bị ghi đè cho mã hàng thuộc CHÍNH lệnh này (hoặc chưa có giá vốn). Mã đang khai tay / thuộc lệnh khác giữ nguyên.')) return;
      try {
        const kq = (await apiPost(`/api/qlsx/giathanh/${encodeURIComponent(maDH)}/chot`, {})).data || {};
        /* v10.76: nói rõ đây là số GIÁ VỐN (chia SL QC/nhập kho), KHÔNG phải dòng "Giá thành 1 SP"
           trên bảng (chia sổ cắt) — hai số khác nhau, không nói rõ là người dùng tưởng máy tính sai. */
        if (kq.daChot) toast(`Đã chốt GIÁ VỐN ${fmtNumber(kq.giaThanh1SP)} đ/cái (SL ${fmtNumber(kq.slDungTinh)} — ${kq.nguonSL || ''}).` + (kq.loiNhanGiaVon || ''), 'success');
        else toast('Chưa chốt được: ' + (kq.lyDo || 'không rõ') + (kq.loiNhanGiaVon || ''), 'error');
        closeModal(); openGiaThanhModal(maDH, perm);
      } catch (err) { toast(err.message, 'error'); }
    });
    const tinhTongCPC = () => {
      let t = 0;
      modal.querySelectorAll('[data-cpcrow]').forEach(r => { t += Number(r.querySelector('.cpc-tien').value) || 0; });
      const el = modal.querySelector('#cpcTong');
      if (el) el.textContent = fmtNumber(t);
    };
    const wireCPC = (r) => {
      if (!r) return;
      r.querySelector('.cpc-tien').addEventListener('input', tinhTongCPC);
      r.querySelector('.cpc-xoa').addEventListener('click', () => {
        if (modal.querySelectorAll('[data-cpcrow]').length > 1) r.remove();
        else r.querySelectorAll('input').forEach(i => { i.value = ''; });
        tinhTongCPC();
      });
    };
    modal.querySelectorAll('[data-cpcrow]').forEach(wireCPC);
    tinhTongCPC();
    modal.querySelector('#gtDong').addEventListener('click', closeModal);
    modal.querySelector('#gtIn').addEventListener('click', () => printHtml('Gia thanh - ' + maDH, buildGiaThanhBody(d, true)));
    const bThem = modal.querySelector('#cpcThem');
    if (bThem) bThem.addEventListener('click', () => {
      modal.querySelector('#cpcRows').insertAdjacentHTML('beforeend', dongCPC(null, false));
      wireCPC(modal.querySelector('#cpcRows [data-cpcrow]:last-child'));
    });
    const bLuu = modal.querySelector('#cpcLuu');
    if (bLuu) bLuu.addEventListener('click', async () => {
      /* v10.72: dùng CHUNG docChiPhiChungTuForm() thay vì bản chép tay ở đây — thêm cột Nhóm mà quên
         chỗ này là ô Nhóm gõ xong không lưu, không ai báo (CLAUDE.md §0.2). */
      const items = docChiPhiChungTuForm(modal);
      try {
        await apiPut(`/api/qlsx/giathanh/${encodeURIComponent(maDH)}/chiphichung`, { items });
        toast('Đã lưu chi phí chung.', 'success');
        closeModal();
        openGiaThanhModal(maDH, perm);   // mở lại để thấy giá thành tính lại ngay
      } catch (err) { toast(err.message, 'error'); }
    });
  }
  /* v8.95: khối MỐC — "giá vốn đã nạp lần gần nhất là X; tính lại bây giờ là Y".
     Mốc được ghi ở MỌI lần nạp giá vốn (rời QC, mỗi phiếu nhập kho của lệnh, nút Chốt) nên mốc luôn
     bằng giá vốn đang nằm trong Báo cáo kinh doanh. Hai số khác nhau = có chi phí thêm/sửa sau lần nạp
     (bao bì ở Đóng gói, chi phí chung đổi…) — bấm "Chốt" để cập nhật, hoặc chờ phiếu nhập kho kế. */
  function khoiChotHtml(d) {
    if (d.giaThanhChot == null) {
      return d.qcXong
        ? '<br><span style="color:#b06000;">⚠️ Lệnh đã qua QC nhưng <b>chưa nạp giá vốn</b> (qua QC trước khi có tính năng này) — bấm "Chốt giá thành &amp; nạp giá vốn".</span>'
        : (d.qcXong === false ? '<br><span style="color:#5f6368;">Giá thành sẽ <b>tự chốt</b> và nạp vào Giá vốn hàng hóa khi lệnh rời công đoạn QC; sau đó mỗi phiếu nhập kho của lệnh sẽ nạp lại theo chi phí mới nhất.</span>' : '');
    }
    const lech = d.giaThanh1SP != null && Math.abs(Number(d.giaThanh1SP) - Number(d.giaThanhChot)) >= 0.5;
    const ngay = d.giaThanhChotNgay ? new Date(d.giaThanhChotNgay).toLocaleString('vi-VN') : '';
    return `<br>📌 Giá vốn đã nạp lần gần nhất: <b>${fmtNumber(d.giaThanhChot)} đ/cái</b> (SL ${fmtNumber(d.giaThanhChotSL)}${ngay ? ', ' + escapeHtml(ngay) : ''})`
      + (lech ? ` — <span style="color:#c62828;">tính lại bây giờ ra <b>${fmtNumber(d.giaThanh1SP)}</b>: chi phí đã đổi sau lần nạp. Bấm "Chốt giá thành &amp; nạp giá vốn" để cập nhật.</span>`
        : ' <span style="color:#137333;">— khớp số đang tính.</span>');
  }

  // Bảng bóc tách giá thành — dùng CHUNG cho màn hình và bản in (choIn = thêm đầu phiếu).
  /* ================================================================================================
     v10.99 — Ô NHẬP SỐ LƯỢNG HÀNG THÀNH PHẨM, chỉ cho lệnh GIAO GIA CÔNG ĐÓNG GÓI
     (Nguyen 21/12/2026). Lệnh kênh 3 bỏ công đoạn QC và không có sổ cắt, nên chưa lập phiếu nhập
     kho là cả chuỗi mẫu số về 0 ⇒ giá thành trống. Gõ số vào đây để ra được giá tạm.

     KHÔNG hiện ở BẢN IN (`choIn`): tờ in là chứng từ để đọc, không phải chỗ bấm.
     Thiếu cột thì nói thẳng phải chạy migration nào kèm câu lệnh — không hiện ô rồi để người dùng
     bấm Lưu và nhận một câu lỗi SQL (CLAUDE.md §0.1-3). */
  function oSLThanhPhamHtml(d, choIn) {
    if (choIn || d.nguonVai !== 'phieuxuat') return '';
    if (!d.coCotSLThanhPham) {
      return '<div style="border:1px solid #f0d9a8;background:#fff7e6;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:12.5px;color:#b06000;">'
        + '⚠️ Chưa nhập được <b>số lượng hàng thành phẩm</b> vì máy chủ chưa có cột <b>SLThanhPham</b>.<br>'
        + 'Chạy: <code>sqlcmd -S server -d QLNoiBo -i database\migration_v932.sql</code> rồi <code>pm2 restart qlnoibo</code>.</div>';
    }
    const coPhieu = Number(d.slNhapKho) > 0;
    const dangGo = Number(d.slThanhPhamGoTay) > 0;
    return '<div style="border:1px solid #cfe3ff;background:#f3f8ff;border-radius:8px;padding:8px 10px;margin:8px 0;">'
      + '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">'
      + '<label style="font-size:13px;font-weight:600;" for="gtSLTP">Số lượng hàng thành phẩm</label>'
      + '<input type="number" id="gtSLTP" min="0" step="1" style="width:150px;" placeholder="gõ số rồi Lưu"'
      + ' value="' + (dangGo ? fmtNumber(d.slThanhPhamGoTay).replace(/\./g, '') : '') + '">'
      + '<button type="button" class="btn small" id="gtSLTPLuu">💾 Lưu</button>'
      + '<span style="font-size:12px;color:#5f6368;">Lệnh <b>giao gia công đóng gói</b> không qua QC và không có sổ cắt — chưa có phiếu nhập kho thì không có mẫu số để chia.</span>'
      + '</div>'
      + (coPhieu
        ? '<div style="font-size:12px;color:#b06000;margin-top:5px;">⚠️ Lệnh này <b>đã có phiếu nhập kho</b> (' + fmtNumber(d.slNhapKho)
          + '). Giá thành đang chia theo <b>phiếu</b> — số gõ tay chỉ còn là số dự phòng, không được dùng.</div>'
        : '<div style="font-size:12px;color:#5f6368;margin-top:5px;">Để trống rồi Lưu là <b>xoá</b> số đã gõ. Lập phiếu nhập kho xong thì phiếu tự thắng số này.</div>')
      + '</div>';
  }

  function buildGiaThanhBody(d, choIn) {
    const o = d.order || {};
    const t = d.tong || {};
    const tien = (n) => fmtNumber(Math.round((Number(n) || 0) * 100) / 100);
    const canhBao = (dieuKien, chu) => dieuKien ? ` <span style="color:#c0392b;">⚠️ ${chu}</span>` : '';
    const bang = (tieuDe, cot, dong, tongTien) => `<h4 style="margin:12px 0 4px;">${tieuDe} — <b>${tien(tongTien)}</b></h4>
      <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
        <thead><tr>${cot.map(c => `<th>${c}</th>`).join('')}</tr></thead>
        <tbody>${dong || `<tr><td colspan="${cot.length}" style="text-align:center;color:#5f6368;">(không có)</td></tr>`}</tbody></table>`;

    const dongVai = (d.vai || []).map(r => `<tr>
      <td>${escapeHtml(r.MaCay)}${canhBao(r.ThieuSoLuong, d.nguonVai === 'phieuxuat' ? 'chưa xuất kho KG/mét nào cho cây này' : 'chưa khai KG/mét đã dùng')}</td>
      <td>${escapeHtml(r.TenLoaiVai)} ${escapeHtml(r.TenMau)}</td>
      <td style="text-align:right;">${fmtNumber(r.SoLuong)}</td>
      ${/* v9.36: đơn giá ở cột này ĐÃ GỒM phí vận chuyển. Phải nói rõ phí bao nhiêu, nếu không người
           xem so với đơn giá trên phiếu nhập thấy lệch và tưởng hệ thống tính sai.
           Chỉ hiện khi cây đó THỰC SỰ có phí — không thì mọi dòng dính thêm chữ thừa. */''}
      <td style="text-align:right;">${tien(r.DonGia)}${canhBao(r.ThieuDonGia, 'chưa có đơn giá nhập')}${
        Number(r.DonGiaPhiVC) > 0
          ? `<div style="font-size:11px;color:#5f6368;" title="Đơn giá hàng ${tien(r.DonGiaHang)} + phí vận chuyển ${tien(r.DonGiaPhiVC)}. Phí vận chuyển KHÔNG tính vào công nợ nhà cung cấp.">gồm phí VC ${tien(r.DonGiaPhiVC)}</div>` : ''}</td>
      <td style="text-align:right;">${tien(r.ThanhTien)}</td></tr>`).join('');
    const dongPK = (d.phuKien || []).map(r => `<tr>
      <td>${escapeHtml(r.MaPhuKien)}</td><td>${escapeHtml(r.TenPhuKien)}</td>
      <td style="text-align:right;">${fmtNumber(r.SoLuong)} ${escapeHtml(r.DonVi)}</td>
      <td style="text-align:right;">${tien(r.DonGia)}${canhBao(r.ThieuDonGia, 'chưa có đơn giá ở phiếu nhập')}</td>
      <td style="text-align:right;">${tien(r.ThanhTien)}</td></tr>`).join('');
    const dongGC = (d.giaCong || []).map(r => `<tr><td>${escapeHtml(r.TenNha)}</td><td>${escapeHtml(r.TenHangMuc)}</td>
      <td style="text-align:right;">${fmtNumber(r.SoLuong)}</td><td style="text-align:right;">${tien(r.DonGia)}</td>
      <td style="text-align:right;">${tien(r.ThanhTien)}</td></tr>`).join('');
    const dongMay = (d.mayNhaLam || []).map(r => `<tr><td>${escapeHtml(r.TenCongDoan)}</td><td>${escapeHtml(r.HoTen)}</td>
      <td style="text-align:right;">${fmtNumber(r.SoLuong)}</td><td style="text-align:right;">${tien(r.DonGia)}</td>
      <td style="text-align:right;">${tien(r.ThanhTien)}</td></tr>`).join('');
    const dongIn = (d.inThe || []).map(r => `<tr><td>${escapeHtml(r.TenNha)}</td><td>${escapeHtml(r.HangMucInThe) || '<span style="color:#5f6368;">(tổng tất cả hạng mục)</span>'}</td>
      <td style="text-align:right;">${fmtNumber(r.SoLuong)}</td><td style="text-align:right;">${tien(r.DonGia)}</td>
      <td style="text-align:right;">${tien(r.ThanhTien)}</td></tr>`).join('');
    const dongCat = (d.boPhanCat || []).map(r => `<tr>
      <td>Sổ ${r.SoSo}${r.SttSoCat != null ? ' · STT ' + escapeHtml(String(r.SttSoCat)) : ''}${canhBao(r.ThieuSoDo, 'chưa khai mét/khổ sơ đồ')}</td>
      <td>${fmtDate(r.NgayGhiNhan)}</td>
      <td style="text-align:right;">${r.MetSoDo != null ? fmtNumber(r.MetSoDo) : ''}</td>
      <td style="text-align:right;">${r.KhoVai != null ? fmtNumber(r.KhoVai) : ''}</td>
      <td style="text-align:right;">${fmtNumber(r.TongLop)}</td>
      <td style="text-align:right;">${tien(r.DonGia)}</td>
      <td style="text-align:right;">${tien(r.ThanhTien)}</td></tr>`).join('');
    const dongCPC = (d.chiPhiChung || []).map(r => `<tr><td>${escapeHtml(r.TenChiPhi)}</td><td>${escapeHtml(r.GhiChu)}</td>
      <td style="text-align:right;">${tien(r.SoTien)}</td></tr>`).join('');

    /* ============================================================================================
       🔴 v10.76 — HAI MẪU SỐ, HIỆN CẢ HAI (Nguyen 7/12/2026)

       Dòng CHÍNH  = chi phí ÷ TỔNG SỔ CẮT MÀU CHÍNH  ("mỗi sản phẩm CẮT RA tốn bao nhiêu").
       Dòng đối chiếu = chi phí ÷ SL QC đạt / nhập kho ("mỗi sản phẩm BÁN ĐƯỢC tốn bao nhiêu") —
       đây mới là số được NẠP VÀO GIÁ VỐN tồn kho (anh chốt: giá vốn vẫn theo nhập kho/QC).

       Hai số lệch nhau đúng bằng tỉ lệ hao hụt, nên PHẢI hiện cả hai: bỏ một cái là sớm muộn có
       người lấy nhầm số sổ cắt đi báo giá và bán hụt đúng bằng tỉ lệ hỏng.

       `coCat = false` khi (a) máy chủ chưa copy qlsx.js mới, hoặc (b) lệnh chưa ghi sổ cắt nào.
       Cả hai trường hợp đều lùi về cách hiện CŨ — không trắng màn, không NaN (CLAUDE.md §0.1-4). */
    const coCat = d.giaThanhCat1SP != null;
    const slChinh = coCat ? Number(d.slCat) : Number(d.slDungTinh);
    const gtChinh = coCat ? d.giaThanhCat1SP : d.giaThanh1SP;
    const tongChinh = coCat ? d.tongCongCat : t.tongCong;
    const dvChinh = coCat ? (o.DonViTinhLenh || 'Cái') : (d.donViSLDungTinh || o.DonViTinhLenh || 'Cái');
    const nguonChinh = coCat ? 'tổng sổ cắt màu chính' : (d.nguonSL || '');
    /* Chỉ đối chiếu khi mẫu số kia là SỐ THẬT và khác sổ cắt — bằng nhau thì thêm một dòng trùng số
       chỉ làm rối. */
    const coDoiChieu = coCat && d.giaThanh1SP != null
      && Number(d.slDungTinh) > 0 && Number(d.slDungTinh) !== slChinh;

    const dauPhieu = choIn ? `
      <h2 style="text-align:center;margin:8px 0 2px;text-transform:uppercase;">Bảng tính giá thành sản phẩm</h2>
      <div style="text-align:right;font-size:13px;margin-bottom:6px;">Mã ĐH: <b>${escapeHtml(o.MaDH || '')}</b></div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;"><tr>
        <td style="vertical-align:top;padding:0;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
            <tr><td style="width:34%;background:#f5f6f8;"><b>Tên sản phẩm</b></td><td>${escapeHtml(o.TenSanPham || '')}</td></tr>
            ${o.MaSanPham ? `<tr><td style="background:#f5f6f8;"><b>Mã hàng</b></td><td>${escapeHtml(o.MaSanPham)}</td></tr>` : ''}
            ${o.Size ? `<tr><td style="background:#f5f6f8;"><b>Size</b></td><td>${escapeHtml(o.Size)}</td></tr>` : ''}
            <tr><td style="background:#f5f6f8;"><b>Mã rập</b></td><td>${escapeHtml(o.MaRap || '')}</td></tr>
            <tr><td style="background:#f5f6f8;"><b>Tổng SL chỉ định</b></td><td>${o.TongSoLuong != null ? fmtQuyDoi(o.TongSoLuong, o.HeSoQuyDoi, o.PhepTinhQuyDoi, o.DonViTinhLenh || 'Cái', o.TenDonViQuyDoi) : ''}</td></tr>
            <tr><td style="background:#f5f6f8;"><b>SL dùng để tính</b></td><td><b>${fmtNumber(slChinh)} ${escapeHtml(dvChinh)}</b> (${escapeHtml(nguonChinh)})${
              coDoiChieu ? `<br><span style="font-size:12px;color:#5f6368;">Giá vốn nhập kho tính theo ${fmtNumber(d.slDungTinh)} ${escapeHtml(d.donViSLDungTinh || dvChinh)} (${escapeHtml(d.nguonSL || '')})</span>` : ''}</td></tr>
          </table>
        </td>${o.AnhSanPham ? `<td style="width:130px;vertical-align:top;padding-left:10px;text-align:center;">
          <img src="${escapeHtml(o.AnhSanPham)}" style="max-width:125px;max-height:150px;object-fit:contain;border:1px solid #ccc;"></td>` : ''}
      </tr></table>` : `
      <div class="empty-hint" style="padding:0 0 6px;">
        ${escapeHtml(o.TenSanPham || '')}${o.MaSanPham ? ' · Mã hàng ' + escapeHtml(o.MaSanPham) : ''}${o.MaRap ? ' · Mã rập ' + escapeHtml(o.MaRap) : ''}<br>
        SL dùng để tính: <b>${fmtNumber(slChinh)} ${escapeHtml(dvChinh)}</b> (${escapeHtml(nguonChinh)})
        ${coCat ? '' : (Number(d.slNhapKho) > 0 ? '' : ' — <span style="color:#b06000;">chưa có SL QC / nhập kho nên đang lấy SL cắt</span>')}
        ${coCat && !coDoiChieu && Number(d.slDungTinh) <= 0 ? ' — <span style="color:#b06000;">chưa có SL QC / nhập kho nên chưa nạp được giá vốn</span>' : ''}
        ${khoiChotHtml(d)}
      </div>`;

    return `${dauPhieu}
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:6px;" border="1" cellpadding="6">
        <tr><td style="width:60%;background:#f5f6f8;"><b>1. Vải (đã cắt × đơn giá từng cây)</b></td><td style="text-align:right;">${tien(t.vai)}</td></tr>
        <tr><td style="background:#f5f6f8;"><b>2. Phụ kiện</b></td><td style="text-align:right;">${tien(t.phuKien)}</td></tr>
        <tr><td style="background:#f5f6f8;"><b>3. Gia công ngoài</b></td><td style="text-align:right;">${tien(t.giaCong)}</td></tr>
        <tr><td style="background:#f5f6f8;"><b>4. May nhà làm (lương khoán may)</b></td><td style="text-align:right;">${tien(t.mayNhaLam)}</td></tr>
        <tr><td style="background:#f5f6f8;"><b>5. In thêu</b></td><td style="text-align:right;">${tien(t.inThe)}</td></tr>
        ${/* v6.17: + tiền bàn cắt (bộ phận cắt) — cùng công thức bảng lương trải vải cắt. */''}
        <tr><td style="background:#f5f6f8;"><b>6. Bộ phận cắt (tiền bàn cắt)</b></td><td style="text-align:right;">${tien(t.boPhanCat)}</td></tr>
        ${/* ⚠️ v7.89.1 — THỨ TỰ ĐỌC. Bản trước để "chi phí chung × SL" cộng vào TỔNG rồi dòng giá
             thành lại "+ 6.000" -> đọc ra là cộng hai lần (số vẫn đúng, nhưng bảng số liệu mà đọc ra
             hiểu sai thì coi như sai). Nay MỖI DÒNG SUY RA TỪ DÒNG NGAY TRÊN:
               chi phí sản xuất -> GIÁ THÀNH 1 SP -> TỔNG CẢ LỆNH = giá thành × SL
             Không còn chỗ nào hiện chi phí chung hai lần. */''}
        <tr style="font-weight:700;background:#eef3f8;"><td>CHI PHÍ SẢN XUẤT (1+…+6)</td><td style="text-align:right;">${tien(t.sanXuat)}</td></tr>
        ${/* v8.95: nói rõ nguồn — riêng lệnh này hay bộ mặc định (riêng thắng chung, không cộng). */''}
        <tr><td style="background:#f5f6f8;"><b>7. Chi phí chung</b> <span style="font-weight:400;font-size:12px;color:#5f6368;">— khai cho <b>1 sản phẩm</b>${
            d.nguonChiPhiChung === 'chung' ? ' · <span style="color:#0d47a1;">đang dùng <b>bộ mặc định</b> (áp cho mọi lệnh)</span>'
            : d.nguonChiPhiChung === 'rieng' ? ' · khai <b>riêng</b> cho lệnh này (bỏ bộ mặc định)'
            : ' · <span style="color:#b06000;">chưa khai, bộ mặc định cũng trống</span>'}${
            /* 🔴 v10.72: nói RÕ đang lấy đơn giá theo đơn vị nào, và bộ chung còn bao nhiêu dòng
               dành cho đơn vị khác — không nói thì người xem tưởng khoản đó bị mất. */
            d.nguonChiPhiChung === 'chung'
              ? ` · theo đơn vị <b>${escapeHtml(d.donViTinhLenh || 'Cái')}</b>${
                  /* 🔴 v10.84: lệnh CŨ chưa khai ô "Đơn vị tính" đang bị coi là Cái. Phải nói ra —
                     im lặng là người xem tưởng giá thành của lệnh Bộ đã đúng. KHÔNG tự suy từ chỗ
                     khác: ĐVT ở Cấu trúc vải đã quy ra Cái, suy từ đó là sai (xem ghi chú v10.83
                     trong qlsx.js). */
                  d.chuaKhaiDonViTinh
                    ? ' <span style="color:#b06000;" title="Lệnh này chưa khai Đơn vị tính nên đang tính theo Cái. Nếu thực tế là Bộ thì chi phí chung đang thiếu. Khai ở Sửa lệnh, hoặc dùng hộp Gán đơn vị tính hàng loạt ở danh sách lệnh.">⚠️ chưa khai — đang coi là Cái</span>' : ''}${Number(d.soDongChungKhacDonVi) > 0
                  ? ` <span style="color:#5f6368;">(bỏ ${fmtNumber(d.soDongChungKhacDonVi)} dòng của đơn vị khác)</span>` : ''}${
                  d.coCotDonViTinhLenh === false ? ' <span style="color:#b06000;">— chưa chạy migration_v928, mọi lệnh đang coi là Cái</span>' : ''}`
              : ''}</span></td>
          <td style="text-align:right;">${tien(t.chiPhiChung)}</td></tr>
        ${/* 🔴 v10.76 — dòng CHÍNH chia TỔNG SỔ CẮT MÀU CHÍNH. Xem khối ghi chú ở trên. */''}
        <tr style="font-weight:700;background:#fff8e1;"><td>GIÁ THÀNH 1 SẢN PHẨM${slChinh > 0
            ? ` <span style="font-weight:400;font-size:12px;">= ${tien(t.sanXuat)} ÷ ${fmtNumber(slChinh)} + ${tien(t.chiPhiChung)}</span>` : ''}${
            coCat ? `<div style="font-weight:400;font-size:12px;color:#5f6368;">chia <b>tổng sổ cắt màu chính</b> — vải/in hỏng vẫn nằm trong chi phí, nên đây là chi phí trên mỗi sản phẩm <b>cắt ra</b></div>` : ''}</td>
          <td style="text-align:right;">${gtChinh != null ? tien(gtChinh) : '<span style="color:#c0392b;">chưa có SL hoàn thành</span>'}</td></tr>
        <tr style="font-weight:700;background:#e8f5e9;"><td>TỔNG CHI PHÍ CẢ LỆNH${gtChinh != null
            ? ` <span style="font-weight:400;font-size:12px;">= ${tien(gtChinh)} × ${fmtNumber(slChinh)}</span>`
            : ' <span style="font-weight:400;font-size:12px;">(chưa có SL — mới có phần sản xuất)</span>'}</td>
          <td style="text-align:right;">${tien(tongChinh != null ? tongChinh : t.tongCong)}</td></tr>
        ${/* 🔴 Dòng ĐỐI CHIẾU: con số thật sự được nạp vào Giá vốn hàng hoá. Không bỏ dòng này. */''}
        ${coDoiChieu ? `<tr style="background:#eceff1;"><td><b>Giá vốn nhập kho</b> — để đối chiếu
            <div style="font-weight:400;font-size:12px;color:#5f6368;">= ${tien(t.sanXuat)} ÷ ${fmtNumber(d.slDungTinh)} + ${tien(t.chiPhiChung)} · ${escapeHtml(d.nguonSL || '')}.
              <b>Đây là số nạp vào Giá vốn hàng hoá</b>, không phải dòng trên.${
              d.slHaoHut != null ? ` Hao hụt ${fmtNumber(d.slHaoHut)} ${escapeHtml(dvChinh)} (${fmtNumber(d.tyLeHaoHut)}%).` : ''}</div></td>
          <td style="text-align:right;font-weight:700;">${tien(d.giaThanh1SP)}</td></tr>` : ''}
      </table>
      ${oSLThanhPhamHtml(d, choIn)}
      ${/* v10.97 — lệnh GIAO GIA CÔNG ĐÓNG GÓI tính tiền vải theo PHIẾU XUẤT KHO, không theo sổ cắt
           (Nguyen 21/12/2026). Tiêu đề + tên cột + ghi chú phải đổi theo, nếu không bảng vẫn ghi
           "đã cắt" trong khi số lấy từ chỗ khác — người xem không có cách nào biết. */''}
      ${bang(d.nguonVai === 'phieuxuat' ? '1. Vải theo PHIẾU XUẤT KHO' : '1. Vải theo từng cây đã cắt',
        ['Mã cây', 'Loại vải / màu', d.nguonVai === 'phieuxuat' ? 'KG-mét đã xuất' : 'KG-mét dùng', 'Đơn giá', 'Thành tiền'], dongVai, t.vai)}
      ${d.nguonVai === 'phieuxuat'
        ? '<div style="font-size:12px;color:#5f6368;margin:-2px 0 6px;">Lệnh này <b>giao gia công đóng gói</b> nên tiền vải = <b>số lượng vải đã xuất kho cho lệnh × đơn giá nhập của cây</b> (đã trừ phiếu trả nhà cung cấp), <b>không</b> lấy theo sổ cắt.</div>'
        : ''}
      ${bang('2. Phụ kiện đã xuất cho lệnh', ['Mã PK', 'Tên phụ kiện', 'Số lượng', 'Đơn giá', 'Thành tiền'], dongPK, t.phuKien)}
      ${bang('3. Gia công ngoài', ['Nhà gia công', 'Hạng mục', 'SL nhận', 'Đơn giá', 'Thành tiền'], dongGC, t.giaCong)}
      ${bang('4. May nhà làm', ['Công đoạn', 'Nhân viên', 'SL giao', 'Đơn giá/cái', 'Thành tiền'], dongMay, t.mayNhaLam)}
      ${bang('5. In thêu', ['Nhà in thêu', 'Hạng mục', 'SL nhận', 'Đơn giá', 'Thành tiền'], dongIn, t.inThe)}
      ${bang(`6. Bộ phận cắt — tiền bàn cắt (mét sơ đồ × khổ vải × số lớp × ${fmtNumber(d.donGiaCat || 0)})`,
    ['Sổ cắt', 'Ngày cắt', 'Mét sơ đồ', 'Khổ vải', 'Tổng lớp', 'Đơn giá', 'Thành tiền'], dongCat, t.boPhanCat)}
      ${bang('7. Chi phí chung — số tiền khai cho MỘT sản phẩm', ['Tên chi phí', 'Ghi chú', 'Số tiền / 1 SP'], dongCPC, t.chiPhiChung)}
      <p style="font-size:11px;color:#666;margin-top:8px;">Vải: KG/mét đã dùng khai ở sổ cắt × đơn giá nhập của chính cây đó (cây chưa khai thì tạm lấy KG đã xuất cho lệnh — có dấu ⚠️).
        Phụ kiện: SL đã xuất cho lệnh × đơn giá của lần nhập gần nhất (phiếu xuất không có cột đơn giá).
        May nhà làm dùng đúng công thức bảng lương khoán may; in thêu theo đơn giá hạng mục đã chọn ở Giao in thêu.</p>`;
  }

  /* ================================================================================================
     v7.56 — "KHO NHẬP ĐÃ GHI": xem / sửa / xóa TỪNG ĐỢT nhập kho.
     Từ v7.56 các đợt Kho nhập CỘNG DỒN (nhập nhiều đợt cho đủ số sổ cắt), nên bắt buộc phải có đường
     sửa/xóa từng đợt — gõ sai một đợt mà không sửa được thì con số sai vĩnh viễn (trước đây ghi lại là
     thay thế nên không cần). Dùng ĐÚNG khuôn "Ghi nhận May đã gửi" ngay dưới.
     `dangTinh` = các đợt hệ thống ĐANG CỘNG vào tổng. Lệnh CŨ (ghi trước v7.56) chỉ đợt cuối được
     tính — phải đánh dấu rõ, không thì người dùng cộng tay lại không khớp và tưởng hệ thống sai.
     ================================================================================================ */
  /* ================================================================================================
     v8.59 — TÁCH DẢI SIZE. Một lệnh cắt chung một sơ đồ nhiều size, nhưng đóng gói / nhập kho tách
     theo dải: hệ số 11 → dải "2-7" (hệ số 6) + dải "8-12" (hệ số 5).

     ⚠️ BẤT BIẾN (v9.12): tổng hệ số các dải = HỆ SỐ ĐỐI CHIẾU — ưu tiên hệ số ở SỔ CẮT, lùi về hệ
     số của lệnh khi Cắt chưa ghi (xem heSoHieuLucLenh ngay dưới). Nút Lưu khoá tới khi khớp.
     Backend CHẶN LẠI LẦN NỮA (PUT /orders/:maDH/daisize) — form không phải là nơi chặn thật.

     v9.12 bỏ ngưỡng làm mờ nút (NGUONG_TACH_DAI = 6 của v8.59): Nguyen 2026-10-31 chốt nút LUÔN
     hiện đậm ở Cắt — chính cái nút mờ làm anh ấy tưởng tính năng đã biến mất.
     ================================================================================================ */
  /* ================================================================================================
     v9.12 — HỆ SỐ HIỆU LỰC. Bản sao CÓ CHỦ ĐÍCH của `heSoHieuLuc()` trong backend/routes/qlsx.js
     (dự án không có bundler, frontend không require được backend). Đổi luật một bên phải đổi cả hai;
     `kiem_he_so_hieu_luc.js` có phép so khớp hai nơi.

     🔴 Vì sao phải có: v8.59 neo bảng dải vào `DonHangSanXuat.HeSoQuyDoi` (mặc định 1, ít ai khai),
     còn v8.92 đã chốt hệ số ĐÚNG nằm ở SỔ CẮT. Lệnh cắt hệ số 11 mà ô hệ số của lệnh vẫn là 1 thì
     nút "Tách dải size" hiện MỜ và gõ 6+5 bị từ chối — Nguyen tưởng tính năng biến mất (2026-10-31).
     ================================================================================================ */
  function heSoHieuLucLenh(detail) {
    const lenh = Number(detail && detail.HeSoQuyDoi) || 0;
    const ds = ((detail && detail.catMauList) || []).filter(c => Number(c.TongSoLop) > 0);
    if (!ds.length) return { heSo: lenh, nguon: 'lenh', lyDo: 'Cắt chưa ghi sổ nào' };
    if (ds.some(c => Number(c.HeSoCatLech) === 1))
      return { heSo: lenh, nguon: 'lenh', lyDo: 'sổ cắt có màu mang nhiều hệ số khác nhau' };
    const hs = ds.map(c => Number(c.HeSoCat) || 0);
    if (hs.some(h => h <= 0)) return { heSo: lenh, nguon: 'lenh', lyDo: 'có màu chưa ghi hệ số ở sổ cắt' };
    if (hs.some(h => Math.abs(h - hs[0]) > 1e-9))
      return { heSo: lenh, nguon: 'lenh', lyDo: 'các màu ở sổ cắt dùng hệ số khác nhau' };
    return { heSo: hs[0], nguon: 'cat', lyDo: '' };
  }

  /* `cheDo` (v9.38): 'DAI' = công đoạn Kỹ thuật (chỉ nút tách dải size) · 'MAU' = công đoạn Cắt
     (chỉ nút tách mẫu). Bỏ trống = hiện đủ cả hai (dành cho nơi gọi khác, nếu sau này có). */
  function renderDaiSizeBar(box, maDH, perm, detail, cheDo) {
    const hl = heSoHieuLucLenh(detail);
    /* v9.12: đổi tên — con số này KHÔNG còn là "hệ số của lệnh" mà là hệ số ĐỐI CHIẾU (ưu tiên sổ
       cắt). Giữ tên cũ là mồi cho lần trôi dạt v8.59→v8.92 tái diễn. */
    const heSoDoiChieu = hl.heSo;
    const heSoKhaiOLenh = Number(detail && detail.HeSoQuyDoi) || 0;
    const ds = (detail && detail.daiSizeList) || [];
    /* v9.12 (Nguyen 2026-10-31): *"ở công đoạn cắt luôn hiện tách dải, để bàn nào cần thì tích vào
       tách — các trường thông tin ở lệnh SX không gắn liền với công đoạn nào, chỉ để tham khảo"*.
       Bỏ ngưỡng làm mờ nút theo hệ số (NGUONG_TACH_DAI của v8.59) — nút LUÔN hiện đậm ở Cắt;
       lệnh không cần tách thì đơn giản là không bấm. Chính cái nút mờ là lý do anh ấy tưởng
       tính năng đã biến mất. */
    const noiBat = true;
    /* v9.13: khung có ID + tự dọn bản cũ trước khi chèn — nhánh Cắt nay vẽ khung này ở NHIỀU thời
       điểm (đồng bộ lúc mở form + vẽ lại sau mỗi lần renderCatMultiSoDo ghi đè innerHTML), không
       idempotent là có ngày hai khung chồng nhau. */
    const cu = box.querySelector('#daiSizeBar');
    if (cu) cu.remove();
    const wrap = document.createElement('div');
    wrap.id = 'daiSizeBar';
    wrap.className = 'form-row';
    /* v8.59.1 (Nguyen): đặt lên ĐẦU form Cắt cho dễ nhìn — dải size quyết định cách nhập của mọi
       công đoạn sau, nên phải thấy ngay chứ không nằm lẫn dưới khối "Sổ cắt đã ghi". */
    wrap.style.margin = '0 0 10px';
    wrap.style.background = '#f1f6ff';
    wrap.style.border = '1px solid #c9dcff';
    wrap.style.borderRadius = '6px';
    wrap.style.padding = '8px 10px';
    // v9.23: lệnh có thể tách theo DẢI SIZE (cũ) hoặc theo MẪU/biến thể cùng dải size — đổi nhãn theo.
    const laTachMau = ds.some(d => String(d.LoaiTach || '').toUpperCase() === 'MAU');
    /* v9.38: tỷ lệ chia vải — người dùng tự khai, đơn vị tự do. Đủ số cho MỌI dải mới tính; khuyết
       một dải thì không hiện gì, vì tỷ lệ tính trên dữ liệu khuyết là con số sai mà nhìn vẫn như đúng.
       🔴 Kiểu MẪU KHÔNG cần tỷ lệ: các mẫu dùng chung một dải size nên tỷ lệ vải giống hệt nhau
       (Nguyen 2026-11-10: *"tách mẫu thì tỷ lệ size giống nhau, chỉ là tách 50% cho mẫu 1 50% cho
       mẫu 2"*) — hỏi thêm một con số ai cũng biết trước là làm phiền vô ích. */
    const tongMet = ds.reduce((s, d) => s + (Number(d.TyLeVai) || 0), 0);
    const duMet = !laTachMau && ds.length > 0 && ds.every(d => Number(d.TyLeVai) > 0);
    const tomTat = ds.length
      ? ds.map(d => `<b>${escapeHtml(d.TenDai)}</b>${laTachMau ? '' : ` (hệ số ${fmtNumber(d.HeSo)})`}`
          + (duMet ? ` <span style="color:#0d47a1;">${(Number(d.TyLeVai) / tongMet * 100).toFixed(1)}% vải</span>` : '')).join(' · ')
        + (laTachMau ? ` <span style="color:#5f6368;">— ${ds.length} mẫu, cùng một dải size (hệ số ${fmtNumber(ds[0].HeSo)}); vải cắt chung nên “SL từ Cắt” là số chung cả ${ds.length} mẫu</span>` : '')
        /* 🔴 KHÔNG được viết "giá thành chia vải theo tỷ lệ trên". tinhGiaThanh() (backend) hiện
           KHÔNG đọc TyLeVai — nó vẫn gộp toàn bộ tiền vải của lệnh rồi chia cho SL hoàn thành, ra
           MỘT con số chung. Câu cũ hứa một cơ chế chưa tồn tại, mà đây là chữ Nguyen đọc để quyết
           định về tiền. Chia giá thành theo dải là việc riêng (cần tách cả MẪU SỐ theo dải, không
           thì ra đơn giá vô nghĩa) — xem phần "nợ" trong PRD v9.39. */
        + (laTachMau ? ''
          : duMet
            ? ' <span style="color:#5f6368;">— đã khai đủ tỷ lệ vải (chưa dùng vào giá thành)</span>'
            : ' <span style="color:#b06000;">— chưa khai <b>tỷ lệ vải</b></span>')
      : '<span style="color:#8a8a8a;">Chưa tách — cả lệnh tính chung một dải</span>';
    /* 🔴 v9.27 — QUYỀN: dùng ĐÚNG quyền mà BACKEND đòi, không phải quyền của tab đang mở.
       Nguyen 2026-11-06: *"nhân viên tổ cắt đang không thấy chức năng tách dải size, mẫu mà chỉ có
       user admin thấy"*.
       `perm` truyền vào đây là quyền theo TAB đang mở (effectivePerm(user,'QLSX', activeTab, …)) —
       tổ cắt mở từ tab danh sách nên canEdit = false ⇒ nút bị ẩn. Trong khi backend
       `PUT /orders/:maDH/daisize` gác bằng requirePermission('QLSX','edit') + requireChucNang('QLSX',
       'tiendo') — ĐÚNG BẰNG gác của POST /tiendo, tức ai ghi được sổ cắt thì tách được dải.
       Màn hình khóa chặt hơn máy chủ = người đủ quyền vẫn không làm được việc, mà không ai báo gì.
       permTienDo() là bản sao chính xác của cặp gác đó. */
    const tachDuoc = coQuyenSuaTienDo();
    /* v9.27 — HAI VIỆC KHÁC NHAU, HAI NÚT KHÁC NHAU (Nguyen: *"đang bị lẫn lộn ở chỗ tách size và
       mẫu"*). Một nút "Tách dải size / mẫu" rồi bắt chọn kiểu trong hộp thoại là bắt người dùng đoán
       trước khi thấy. Chưa tách thì hiện đủ hai nút, bấm nút nào là vào thẳng kiểu đó. */
    /* ============================================================================================
       🔴 v9.38 — HAI VIỆC, HAI CÔNG ĐOẠN KHÁC NHAU.

       Nguyen 2026-11-10: *"chỉ tách DẢI SIZE ở công đoạn kỹ thuật, còn TÁCH MẪU vẫn ở công đoạn
       cắt, vì tách mẫu thì tỷ lệ size giống nhau chỉ là tách 50% cho mẫu 1 50% cho mẫu 2"*.

       Lý do hợp với bản chất hai việc:
         · DẢI SIZE — quyết định lúc làm sơ đồ, cần khai tỷ lệ vải ⇒ việc của KỸ THUẬT.
         · MẪU      — chia một bàn cắt cho hai biến thể, tỷ lệ vải như nhau, quyết lúc trải ⇒ CẮT.

       `cheDo` do capNhatKhungDaiSize truyền vào ('DAI' ở KT, 'MAU' ở CAT). Tóm tắt hiện ở CẢ HAI
       nơi (ai cũng cần biết lệnh đang tách thế nào), chỉ NÚT là gác theo công đoạn.
       🔴 Lệnh đã tách rồi thì nút Sửa chỉ hiện ở ĐÚNG công đoạn của kiểu đó — để ở cả hai là mở ra
       sửa nhầm kiểu, mà đổi kiểu là đổi hệ số của mọi dòng tiến độ đang trỏ vào (xem cảnh báo
       trong openTachDaiSizeModal).
       ============================================================================================ */
    const hopCheDo = (kieu) => !cheDo || cheDo === kieu;
    const nutTach = !tachDuoc ? ''
      : ds.length
        ? (hopCheDo(laTachMau ? 'MAU' : 'DAI')
            ? `<button type="button" class="btn small" id="btnTachDai">${laTachMau ? '🧩 Sửa mẫu' : '📏 Sửa dải size'}</button>`
            : `<span style="font-size:12px;color:#8a8a8a;">— sửa ở công đoạn ${laTachMau ? 'Cắt' : 'Kỹ thuật'}</span>`)
        : [hopCheDo('DAI') ? '<button type="button" class="btn small" id="btnTachDai">📏 Tách dải size</button>' : '',
           hopCheDo('MAU') ? '<button type="button" class="btn small" id="btnTachMau">🧩 Tách mẫu</button>' : ''
          ].join(' ');
    wrap.innerHTML = `<label>${laTachMau ? 'Mẫu của lệnh (cùng dải size)' : 'Dải size của lệnh'} &nbsp;${nutTach}</label>
      <div class="empty-hint" style="text-align:left;">${tomTat}
        ${heSoDoiChieu > 0
          ? ` &nbsp;·&nbsp; Hệ số đang dùng để đối chiếu: <b>${fmtNumber(heSoDoiChieu)}</b>`
            + (hl.nguon === 'cat'
                ? ' <span style="color:#0d47a1;">(theo SỔ CẮT)</span>'
                  + (heSoKhaiOLenh > 0 && Math.abs(heSoKhaiOLenh - heSoDoiChieu) > 1e-9
                      ? ` <span style="color:#b06000;">— lệnh khai ${fmtNumber(heSoKhaiOLenh)}, lấy theo Cắt</span>` : '')
                : ' (theo lệnh)' + (hl.lyDo ? ` <span style="color:#8a8a8a;">— ${escapeHtml(hl.lyDo)}</span>` : ''))
          : ` &nbsp;·&nbsp; <span style="color:#c62828;">Chưa có hệ số nào — ghi sổ cắt (có hệ số trên cây) hoặc khai hệ số ở Chỉ định sản xuất rồi mới tách được.</span>`}
        ${tachDuoc ? '' : ' &nbsp;·&nbsp; <span style="color:#8a8a8a;">Bạn không có quyền ghi tiến độ nên chỉ xem được, không tách/sửa được.</span>'}
        ${(tachDuoc && !ds.length) ? `<div style="margin-top:4px;color:#5f6368;">
            <b>📏 Dải size</b>: chia MỘT lớp cắt thành nhiều dải, hệ số CỘNG lại bằng hệ số Cắt (2-7 có 6 + 8-12 có 5 = 11).
            &nbsp;·&nbsp; <b>🧩 Mẫu</b>: nhiều biến thể dùng CHUNG một dải size (in chó / in thỏ), mỗi mẫu mang ĐỦ hệ số, vải cắt chung một bàn.</div>` : ''}</div>`;
    box.insertBefore(wrap, box.firstChild);   // v8.59.1: lên ĐẦU form, không phải cuối
    /* v9.27: nút nào mở thẳng kiểu đó; lệnh đã tách rồi thì giữ nguyên kiểu đang có. */
    const moModal = (kieu) => openTachDaiSizeModal(maDH, heSoDoiChieu, ds, perm, hl.nguon, kieu);
    const btn = wrap.querySelector('#btnTachDai');
    if (btn) btn.addEventListener('click', () => moModal(ds.length ? null : 'DAI'));
    const btnMau = wrap.querySelector('#btnTachMau');
    if (btnMau) btnMau.addEventListener('click', () => moModal('MAU'));
  }

  function openTachDaiSizeModal(maDH, heSoDoiChieu, dsBanDau, perm, nguonHeSo, kieuMoSan) {
    /* Bản sao để sửa trong modal — KHÔNG đụng vào detailHienTai cho tới khi lưu thành công. */
    let rows = (dsBanDau || []).map(d => ({
      id: d.ID, tenDai: d.TenDai || '', heSo: d.HeSo != null ? d.HeSo : '',
      tyLeVai: d.TyLeVai != null ? d.TyLeVai : ''   // v9.38
    }));
    if (!rows.length) rows = [{ id: null, tenDai: '', heSo: '', tyLeVai: '' },
                              { id: null, tenDai: '', heSo: '', tyLeVai: '' }];
    /* ============================================================================================
       v9.23 — HAI KIỂU TÁCH (Nguyen 2026-11-05: *"một số lệnh muốn tách làm 2 mẫu từ khâu cắt
       nhưng vẫn cùng dải size"* — ví dụ: áo cộc size 2-7, mẫu 1 in chó, mẫu 2 in thỏ):
         · DAI — tách DẢI SIZE (như cũ): một lớp cắt chia nhỏ cho từng dải ⇒ TỔNG hệ số = hệ số hiệu lực.
         · MAU — tách MẪU/biến thể: mọi mẫu dùng CHUNG một dải size ⇒ MỖI mẫu mang ĐÚNG hệ số hiệu lực.
       Vải cắt chung (Nguyen chốt) nên ở kiểu MẪU, "SL từ Cắt" của mỗi dòng là số CHUNG của cả màu —
       form ghi tiến độ phải nói ra điều đó, xem nhãn ở slCatCuaDong/nhanDong.
       ============================================================================================ */
    /* v9.27: `kieuMoSan` = kiểu người dùng vừa bấm ở thanh ngoài ("📏 Tách dải size" / "🧩 Tách mẫu").
       Lệnh ĐÃ tách rồi thì bỏ qua, giữ đúng kiểu đang có — đổi kiểu phải là hành động cố ý trong
       hộp thoại (có hỏi lại), không phải hệ quả của việc bấm nhầm nút ở ngoài. */
    const kieuDangCo = (dsBanDau || []).some(d => String(d.LoaiTach || '').toUpperCase() === 'MAU') ? 'MAU' : 'DAI';
    let loaiTach = (dsBanDau || []).length ? kieuDangCo
      : (String(kieuMoSan || '').toUpperCase() === 'MAU' ? 'MAU' : 'DAI');
    const laMau = () => loaiTach === 'MAU';
    /* Kiểu MẪU chỉ có MỘT giá trị hệ số hợp lệ — điền sẵn luôn, khỏi bắt gõ đi gõ lại (giống nhánh
       đổi radio ở dưới). */
    if (laMau() && heSoDoiChieu > 0) rows.forEach(x => { if (!(Number(x.heSo) > 0)) x.heSo = heSoDoiChieu; });
    const modal = openModal(`<h3>${laMau() ? 'Tách MẪU' : 'Tách DẢI SIZE'} — ${escapeHtml(maDH)}</h3>
      <div class="form-row" style="margin-bottom:8px;">
        <label style="display:block;margin-bottom:4px;">Kiểu tách</label>
        <label style="margin-right:16px;"><input type="radio" name="dsLoai" value="DAI" ${laMau() ? '' : 'checked'}> 📏 <b>Dải size</b> — chia một lớp cắt thành nhiều dải (2-7 + 8-12)</label>
        <label><input type="radio" name="dsLoai" value="MAU" ${laMau() ? 'checked' : ''}> 🧩 <b>Mẫu</b> — nhiều biến thể CÙNG một dải size (in chó / in thỏ)</label>
      </div>
      <p class="empty-hint" style="text-align:left;" id="dsGiaiThich"></p>
      <div id="dsBox"></div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="btnHuyDS">Hủy</button>
        <button type="button" class="btn" id="btnLuuDS">💾 Lưu</button>
      </div>`);
    modal.querySelector('#btnHuyDS').addEventListener('click', closeModal);
    const box = modal.querySelector('#dsBox');

    function sync() {
      box.querySelectorAll('[data-dsrow]').forEach(el => {
        const r = rows[Number(el.dataset.i)]; if (!r) return;
        r.tenDai = el.querySelector('.ds-ten').value;
        r.heSo = el.querySelector('.ds-heso').value;
        const om = el.querySelector('.ds-met');
        if (om) r.tyLeVai = om.value;   // v9.38
      });
    }
    function tongHeSo() { return rows.reduce((s, r) => s + (Number(r.heSo) || 0), 0); }
    /* ============================================================================================
       v9.38 — TỶ LỆ CHIA VẢI GIỮA CÁC DẢI.

       Nguyen 2026-11-10: *"Chỉ cần ghi tỷ lệ size này bao nhiêu tỷ lệ size kia bao nhiêu. Ví dụ
       tổng size 2-12 là 2 mét thì size 2-7 là bao nhiêu size 8-12 là bao nhiêu"*.

       🔴 KHÔNG phải "mét sơ đồ từng size" — bản nháp đầu của tôi đặt vậy và Nguyen bác bỏ, ĐÚNG:
       một sơ đồ chạy CHUNG, chi tiết của mọi size nằm LẪN LỘN trên cùng một lá vải, nên không ai đo
       được "size 2-7 chiếm bao nhiêu mét". Hỏi một con số không tồn tại chỉ mời người dùng điền bừa.
       Đây là TỶ LỆ NGƯỜI DÙNG TỰ KHAI.

       🔴 VÌ SAO KHÔNG DÙNG HỆ SỐ: hệ số là SỐ CÁI. Chia 10kg theo hệ số 6 và 5 ra 5,45kg và 4,55kg
       — tức 0,909 kg/cái ở CẢ HAI dải, y hệt nhau. Tách dải xong không biết thêm được gì, trong khi
       áo size 12 tốn vải hơn size 2 rõ rệt.

       ĐƠN VỊ TỰ DO, chỉ lấy tỷ lệ: gõ 0.8/1.2 (mét) hay 40/60 (%) hay 4/6 đều ra 40% và 60%.
       Khuyết một dải ⇒ trả null ⇒ mọi nơi LÙI VỀ chia theo hệ số. Không tự suy ra tỷ lệ nửa vời từ
       dữ liệu khuyết — sai lặng lẽ trên giá thành tệ hơn là giữ nguyên cách cũ.
       ============================================================================================ */
    function tyLeTheoMet() {
      /* 🔴 Kiểu MẪU KHÔNG có cột này. Nguyen 2026-11-10: *"tách mẫu thì tỷ lệ size giống nhau, chỉ
         là tách 50% cho mẫu 1 50% cho mẫu 2"* — các mẫu dùng CHUNG một dải size nên tỷ lệ vải của
         chúng bằng nhau theo định nghĩa. Hỏi thêm một con số mà câu trả lời đã biết trước là mời
         người dùng gõ bừa rồi lấy số bừa đó đi tính giá thành. */
      if (laMau()) return null;
      const ds = rows.filter(r => String(r.tenDai || '').trim() !== '');
      if (!ds.length) return null;
      if (ds.some(r => !(Number(r.tyLeVai) > 0))) return null;   // khuyết một dải = không dùng
      const tong = ds.reduce((s, r) => s + Number(r.tyLeVai), 0);
      if (!(tong > 0)) return null;
      const m = new Map();
      ds.forEach(r => m.set(r, Number(r.tyLeVai) / tong));
      return { map: m, tong };
    }
    /* v9.23: luật kiểm theo KIỂU — bản sao có chủ đích của luật backend (PUT /daisize). Đổi một bên
       phải đổi bên kia; bộ kiểm `kiem_tach_mau_cung_dai.js` chạy cả hai trên cùng bộ dữ liệu. */
    function dungLuat() {
      if (!(heSoDoiChieu > 0)) return false;
      const ds = rows.filter(r => String(r.tenDai || '').trim() !== '');
      if (!ds.length) return true;   // bỏ trống hết = bỏ tách (hỏi lại ở nút Lưu)
      if (ds.some(r => !(Number(r.heSo) > 0))) return false;
      /* v9.23: DonHangDaiSize.HeSo là INT và backend chặn số lẻ (v9.12). Thiếu phép này thì ở kiểu
         MẪU — nơi hệ số hiệu lực là giá trị hợp lệ DUY NHẤT — hệ số lẻ (5.5 từ sổ cắt) làm nút Lưu
         sáng xanh rồi server trả 400, không có đường nào gõ khác đi. */
      if (ds.some(r => !Number.isInteger(Number(r.heSo)))) return false;
      return laMau()
        ? ds.every(r => Math.abs(Number(r.heSo) - heSoDoiChieu) <= 1e-9)
        : Math.abs(ds.reduce((s, r) => s + (Number(r.heSo) || 0), 0) - heSoDoiChieu) <= 1e-9;
    }
    function veLai() {
      const tong = tongHeSo();
      const khop = dungLuat();
      const tl = tyLeTheoMet();   // v9.38
      box.innerHTML = `<table border="1" cellpadding="4" style="border-collapse:collapse;width:100%;">
        <thead><tr><th style="width:38px;">STT</th><th>${laMau() ? 'Tên mẫu' : 'Tên dải'}</th><th style="width:110px;">Hệ số (cái/ri)</th>
          ${/* v9.38: ô NHẬP tỷ lệ (đơn vị tự do) + cột % tự tính, chỉ xem. Kiểu MẪU KHÔNG có hai
               cột này — các mẫu chung một dải size nên tỷ lệ vải bằng nhau theo định nghĩa. */''}
          ${laMau() ? '' : `<th style="width:120px;" title="Gõ tỷ lệ vải của dải này. Đơn vị tự do — 0.8 / 1.2 (mét) hay 40 / 60 (%) đều cho cùng kết quả, hệ thống chỉ lấy tỷ lệ giữa các dải.">Tỷ lệ vải</th>
          <th style="width:90px;" title="Phần trăm chi phí vải mà dải này gánh khi tính giá thành.">= %</th>`}
          <th style="width:40px;"></th></tr></thead>
        <tbody>${rows.map((r, i) => {
          const p = tl && tl.map.get(r);
          return `<tr data-dsrow data-i="${i}">
          <td style="text-align:center;">${i + 1}</td>
          <td><input class="ds-ten" value="${escapeHtml(r.tenDai || '')}" placeholder="${laMau() ? 'VD: Mẫu 1 in chó' : 'VD: 2-7'}" style="width:100%;"></td>
          <td><input class="ds-heso" type="number" min="1" step="1" value="${r.heSo}" style="width:100%;"></td>
          ${laMau() ? '' : `<td><input class="ds-met" type="number" min="0" step="0.0001" value="${r.tyLeVai}" placeholder="VD: 0.8" style="width:100%;"></td>
          <td class="ds-tyle" style="text-align:center;font-weight:600;color:${p != null ? '#0d47a1' : '#8a8a8a'};">${p != null ? (p * 100).toFixed(1) + '%' : '—'}</td>`}
          <td><button type="button" class="btn small danger ds-del" data-i="${i}">X</button></td></tr>`;
        }).join('')}</tbody>
        <tfoot><tr>
          <td></td><td style="text-align:right;font-weight:700;">${laMau() ? 'Hệ số mỗi mẫu' : 'Tổng hệ số'}</td>
          <td style="text-align:center;font-weight:700;color:${khop ? '#137333' : '#c0392b'};">${laMau() ? 'phải = ' + fmtNumber(heSoDoiChieu) : fmtNumber(tong) + ' / ' + fmtNumber(heSoDoiChieu)} ${khop ? '✓' : ''}</td>
          ${laMau() ? '' : `<td style="text-align:center;font-weight:700;">${tl ? fmtNumber(Math.round(tl.tong * 10000) / 10000) : ''}</td><td></td>`}
          <td></td></tr></tfoot>
      </table>
      ${/* Nói rõ hệ quả của việc BỎ TRỐNG — không thì người dùng tưởng để trống là hệ thống tự tính. */''}
      ${laMau() ? '' : `<div class="empty-hint" style="text-align:left;margin-top:4px;">
        <b>Tỷ lệ vải</b> là căn cứ chia chi phí vải cho từng dải.
        <b>Đơn vị tự do</b> — gõ <code>0.8</code> và <code>1.2</code> (mét), hay <code>40</code> và <code>60</code> (%),
        hay <code>4</code> và <code>6</code> đều cho cùng kết quả; hệ thống chỉ lấy tỷ lệ giữa các dải.
        ${tl ? '<b style="color:#137333;">Đã đủ số — giá thành sẽ chia vải theo cột “= %”.</b>'
             : '<span style="color:#b06000;">Chưa khai đủ cho mọi dải — giá thành sẽ chia theo <b>hệ số</b> như trước (mọi size ra cùng một số kg/cái, không phản ánh được size to tốn vải hơn).</span>'}
      </div>`}
      <button type="button" class="btn small secondary" id="dsAdd" style="margin-top:6px;">+ Thêm ${laMau() ? 'mẫu' : 'dải'}</button>
      ${khop ? '' : `<div class="empty-hint" style="text-align:left;color:#c0392b;margin-top:4px;">Chưa lưu được: ${
        rows.some(r => String(r.tenDai || '').trim() !== '' && Number(r.heSo) > 0 && !Number.isInteger(Number(r.heSo)))
        ? `hệ số phải là <b>số nguyên</b> (số cái trong một ri)${laMau() && !Number.isInteger(heSoDoiChieu)
            ? ` — mà hệ số đang dùng để đối chiếu là <b>${fmtNumber(heSoDoiChieu)}</b>, số lẻ. <b>Lệnh này chưa tách MẪU được</b>: sửa hệ số ở sổ cắt về số nguyên rồi quay lại.` : '.'}`
        : (laMau()
          ? `mỗi mẫu phải mang đúng hệ số <b>${fmtNumber(heSoDoiChieu)}</b> (các mẫu dùng chung một dải size nên không cộng dồn).`
          : `tổng hệ số các dải phải bằng <b>${fmtNumber(heSoDoiChieu)}</b>.`)}</div>`}`;
      box.querySelectorAll('.ds-ten, .ds-heso, .ds-met').forEach(inp => inp.addEventListener('input', () => { sync(); capNhatTong(); }));
      box.querySelectorAll('.ds-del').forEach(b => b.addEventListener('click', () => {
        sync(); rows.splice(Number(b.dataset.i), 1);
        if (!rows.length) rows.push({ id: null, tenDai: '', heSo: '', tyLeVai: '' });
        veLai();
      }));
      box.querySelector('#dsAdd').addEventListener('click', () => { sync(); rows.push({ id: null, tenDai: '', heSo: '', tyLeVai: '' }); veLai(); });
      capNhatTong();
    }
    /* Chỉ cập nhật DÒNG TỔNG + trạng thái nút, KHÔNG vẽ lại bảng — vẽ lại khi đang gõ là mất con trỏ. */
    function capNhatTong() {
      const khop = dungLuat();
      const o = box.querySelector('tfoot td:nth-child(3)');
      if (o) {
        o.textContent = laMau() ? `phải = ${fmtNumber(heSoDoiChieu)} ${khop ? '✓' : ''}`
                                : `${fmtNumber(tongHeSo())} / ${fmtNumber(heSoDoiChieu)} ${khop ? '✓' : ''}`;
        o.style.color = khop ? '#137333' : '#c0392b';
      }
      /* v9.38: cột Tỷ lệ cập nhật THEO TỪNG DÒNG, không vẽ lại bảng — vẽ lại là mất con trỏ đang gõ
         (đúng lý do capNhatTong tồn tại tách khỏi veLai). */
      const tl = tyLeTheoMet();
      box.querySelectorAll('[data-dsrow]').forEach(el => {
        const r = rows[Number(el.dataset.i)];
        const o2 = el.querySelector('.ds-tyle');
        if (!r || !o2) return;
        const p = tl && tl.map.get(r);
        o2.textContent = p != null ? (p * 100).toFixed(1) + '%' : '—';
        o2.style.color = p != null ? '#0d47a1' : '#8a8a8a';
      });
      const oTongMet = box.querySelector('tfoot td:nth-child(4)');
      // v9.39: BỎ hậu tố " m" — đơn vị do người dùng tự chọn, gắn chữ "m" vào là nói dối dữ liệu.
      if (oTongMet) oTongMet.textContent = tl ? fmtNumber(Math.round(tl.tong * 10000) / 10000) : '';
      const btn = modal.querySelector('#btnLuuDS');
      if (btn) { btn.disabled = !khop; btn.style.opacity = khop ? '' : '.5'; }
    }
    /* v9.23: đổi kiểu tách ⇒ vẽ lại cả bảng (đổi nhãn/placeholder) + gợi ý hệ số cho kiểu MẪU. */
    function veGiaiThich() {
      const el = modal.querySelector('#dsGiaiThich');
      if (!el) return;
      const nguon = nguonHeSo === 'cat' ? '<span style="color:#0d47a1;">(hệ số theo SỔ CẮT)</span>' : '(hệ số theo lệnh — Cắt chưa ghi)';
      el.innerHTML = laMau()
        ? `Mỗi lớp cắt ra <b>${fmtNumber(heSoDoiChieu)}</b> cái ${nguon}. Các mẫu dùng <b>CHUNG một dải size</b> nên
           <b>mỗi mẫu đều mang hệ số ${fmtNumber(heSoDoiChieu)}</b> — không cộng dồn.
           Vải cắt chung một bàn, vì vậy ở các công đoạn sau, ô <b>“SL từ Cắt”</b> của mỗi mẫu là
           <b>số chung của cả màu</b> (cả ${Math.max(2, rows.length)} mẫu) — tự nhập số thật của từng mẫu.`
        : `Mỗi lớp cắt ra <b>${fmtNumber(heSoDoiChieu)}</b> cái ${nguon}, chia thành các dải dưới đây.
           <b>Tổng hệ số các dải phải đúng bằng ${fmtNumber(heSoDoiChieu)}</b> — có vậy số cắt và số đóng gói mới khớp nhau.
           Hệ số mỗi dải là <b>số nguyên</b>.`;
    }
    /* v9.23: đổi KIỂU trên lệnh đã lưu bảng dải/mẫu là đổi luôn HỆ SỐ của chính những dòng đó, mà
       tiến độ May/QC/Đóng gói/Kho nhập/In thêu/Gia công đang trỏ vào theo ID — số đã ghi giữ nguyên
       còn mốc đối chiếu nhảy. Không chặn (có thể là đúng ý), nhưng phải nói trước. */
    const daLuuDong = (dsBanDau || []).filter(d => Number(d.ID) > 0).length;
    modal.querySelectorAll('input[name="dsLoai"]').forEach(r => r.addEventListener('change', () => {
      sync();
      if (daLuuDong > 0 && !confirm(`Lệnh này đã lưu ${daLuuDong} dòng ${laMau() ? 'mẫu' : 'dải size'}.\n\n`
        + 'Đổi kiểu sẽ đổi HỆ SỐ của chính các dòng đó, nên mọi ô "SL từ Cắt" / "Còn lại" ở các công '
        + 'đoạn sau tính lại theo hệ số mới (số đã ghi không đổi). Tiếp tục?')) {
        modal.querySelector(`input[name="dsLoai"][value="${laMau() ? 'MAU' : 'DAI'}"]`).checked = true;
        return;
      }
      loaiTach = r.value === 'MAU' ? 'MAU' : 'DAI';
      /* Sang kiểu MẪU: điền sẵn hệ số = hệ số hiệu lực cho mọi dòng (đó là giá trị DUY NHẤT hợp lệ)
         — đỡ bắt người dùng gõ đi gõ lại cùng một số rồi mới được bấm Lưu. */
      if (laMau() && heSoDoiChieu > 0) rows.forEach(x => { x.heSo = heSoDoiChieu; });
      veGiaiThich();
      veLai();
    }));
    veGiaiThich();
    veLai();

    modal.querySelector('#btnLuuDS').addEventListener('click', async () => {
      sync();
      /* Xoá HẾT dải = bỏ tách, quay về tính chung cả lệnh. Hỏi lại cho chắc. */
      const coDuLieu = rows.some(r => (r.tenDai || '').trim());
      if (!coDuLieu && !confirm('Bỏ trống hết = BỎ TÁCH, lệnh quay về tính chung một dải. Tiếp tục?')) return;
      try {
        await apiPut(`/api/qlsx/orders/${encodeURIComponent(maDH)}/daisize`, { rows, loaiTach });   // v9.23
        closeModal();
        toast(laMau() ? 'Đã lưu các mẫu (cùng dải size).' : 'Đã lưu dải size.', 'success');
        /* ⚠️ Đóng NỐT modal Ghi tiến độ rồi mở lại, để mọi công đoạn nạp lại danh sách dải mới —
           các form Đóng gói / Kho nhập nở dòng theo dải nên phải dựng lại từ dữ liệu mới.
           openModal có NGĂN XẾP (xem [[reference_qlnoibo_modal_stack]]) nên phải đóng đủ 2 lớp. */
        closeModal();
        openProgressForm(maDH, perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ================================================================================================
     v8.74 — DÙNG CHUNG cho Kho nhập / QC / Đóng gói (trước chỉ Kho nhập).
     `ma` = 'KN' | 'QC' | 'DG'. Gọi route tổng quát /ghinhandot/:ma.
     Giữ nguyên tên hàm renderKhoNhapDaGhi và các id #knPicker/#knXem/#btnSuaKN/#btnXoaKN — ba màn
     dùng chung một khuôn, đổi id theo công đoạn chỉ làm phình code mà không thêm giá trị gì.
     ================================================================================================ */
  const TEN_CONG_DOAN_DOT = { KN: 'Kho nhập', QC: 'QC', DG: 'Đóng gói' };
  async function renderKhoNhapDaGhi(box, maDH, perm, ma) {
    if (!box) return;
    ma = ma || 'KN';
    const tenCD = TEN_CONG_DOAN_DOT[ma] || ma;
    let data;
    try { data = (await apiGet(`/api/qlsx/orders/${encodeURIComponent(maDH)}/ghinhandot/${ma}`)).data; }
    catch (e) { return; }
    const recs = (data && data.records) || [];
    if (!recs.length) return;
    const mauTheoTienDo = new Map();
    ((data && data.mau) || []).forEach(m => {
      if (!mauTheoTienDo.has(m.TienDoID)) mauTheoTienDo.set(m.TienDoID, []);
      mauTheoTienDo.get(m.TienDoID).push(m);
    });
    const dangTinh = new Set(((data && data.dangTinh) || []).map(String));
    const tongCua = (r) => (mauTheoTienDo.get(r.TienDoID) || []).reduce((s, m) => s + (Number(m.SoLuongLuyKe) || 0), 0);
    const tongDangTinh = recs.filter(r => dangTinh.has(String(r.TienDoID))).reduce((s, r) => s + tongCua(r), 0);
    const nhan = (r, i) => `Đợt ${i + 1} · ${fmtDate(r.NgayGhiNhan)} · ${fmtNumber(tongCua(r))}`
      + ` · ${(mauTheoTienDo.get(r.TienDoID) || []).length} màu`
      + (dangTinh.has(String(r.TienDoID)) ? '' : ' · KHÔNG được tính (đợt cũ đã bị đợt sau thay thế)');

    const wrap = document.createElement('div');
    wrap.className = 'form-row';
    wrap.innerHTML = `<label>${escapeHtml(tenCD)} đã ghi (${recs.length} đợt · đang tính <b>${fmtNumber(tongDangTinh)}</b>) &nbsp;
        ${(!perm || perm.canEdit) ? '<button type="button" class="btn small secondary" id="btnSuaKN">✏️ Sửa đợt đang chọn</button>' : ''}
        ${(perm && perm.canDelete) ? '<button type="button" class="btn small danger" id="btnXoaKN">🗑️ Xóa đợt này</button>' : ''}</label>
      ${recs.length > 1 ? `<select id="knPicker" style="margin-bottom:6px;">${recs.map((r, i) => `<option value="${r.TienDoID}">${escapeHtml(nhan(r, i))}</option>`).join('')}</select>` : ''}
      <div id="knXem" style="border:1px solid var(--border);border-radius:6px;padding:8px 10px;background:#fafafa;max-height:260px;overflow:auto;"></div>`;
    box.innerHTML = '';
    box.appendChild(wrap);

    const picker = wrap.querySelector('#knPicker');
    const chonHienTai = () => {
      const id = picker ? picker.value : String(recs[recs.length - 1].TienDoID);
      const i = Math.max(0, recs.findIndex(r => String(r.TienDoID) === String(id)));
      return Object.assign({}, recs[i], { __lan: i + 1, mau: mauTheoTienDo.get(recs[i].TienDoID) || [] });
    };
    const veXem = () => {
      const r = chonHienTai();
      const duocTinh = dangTinh.has(String(r.TienDoID));
      wrap.querySelector('#knXem').innerHTML = `
        <div style="font-size:13px;margin-bottom:4px;">Đợt ${r.__lan} · Ngày ${fmtDate(r.NgayGhiNhan)}${r.NguoiCapNhat ? ' · ' + escapeHtml(r.NguoiCapNhat) : ''}${r.GhiChu ? ' · ' + escapeHtml(r.GhiChu) : ''}</div>
        ${duocTinh ? '' : '<div class="empty-hint" style="color:#c0392b;text-align:left;">Đợt này <b>KHÔNG</b> được cộng vào tổng: nó ghi TRƯỚC bản nâng cấp cộng dồn, khi đó "ghi lại" nghĩa là <b>thay thế</b> nên chỉ đợt cũ cuối cùng được tính. Muốn tính cả thì xóa đợt cũ rồi ghi lại thành đợt mới.</div>'}
        <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
          <thead><tr><th style="width:38px;">STT</th><th>Màu</th><th style="width:150px;">SL đợt này</th></tr></thead>
          <tbody>${(r.mau || []).map((m, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(m.TenMau || '')}</td><td style="text-align:right;">${fmtNumber(m.SoLuongLuyKe)}</td></tr>`).join('')
            || '<tr><td colspan="3" style="text-align:center;">(đợt này không có dòng màu nào)</td></tr>'}
            <tr style="font-weight:bold;"><td colspan="2" style="text-align:right;">Tổng đợt này</td><td style="text-align:right;">${fmtNumber(tongCua(r))}</td></tr></tbody>
        </table>`;
    };
    if (picker) { picker.value = String(recs[recs.length - 1].TienDoID); picker.addEventListener('change', veXem); }
    veXem();

    const lamMoi = () => renderKhoNhapDaGhi(box, maDH, perm, ma);
    const bSua = wrap.querySelector('#btnSuaKN');
    if (bSua) bSua.addEventListener('click', () => openSuaDotKhoNhapModal(maDH, chonHienTai(), lamMoi, ma, tenCD));
    const bXoa = wrap.querySelector('#btnXoaKN');
    if (bXoa) bXoa.addEventListener('click', async () => {
      const r = chonHienTai();
      /* ⚠️ v8.74: đợt QC đang giữ NGÀY SỚM NHẤT bị backend CHẶN xóa — ngày đó là mốc quyết định tiền
         lương gia công/in thêu và lương khoán may rơi vào THÁNG NÀO (MIN(NgayGhiNhan) của QC).
         Nói trước ở đây để người dùng khỏi bấm rồi nhận lỗi; BACKEND vẫn là nơi chặn thật.
         ⚠️ Xét theo NGÀY, không theo thứ tự đợt: đợt 2 hoàn toàn có thể được ghi với ngày lùi về
         trước đợt 1, khi đó chính đợt 2 mới là đợt giữ mốc. */
      if (ma === 'QC') {
        const t = (v) => (v ? new Date(v).getTime() : Infinity);
        const minHienTai = Math.min(...recs.map(x => t(x.NgayGhiNhan)));
        const conLai = recs.filter(x => String(x.TienDoID) !== String(r.TienDoID));
        const minConLai = conLai.length ? Math.min(...conLai.map(x => t(x.NgayGhiNhan))) : Infinity;
        if (minConLai !== minHienTai) {
          alert(`Không xóa được đợt QC này — nó đang giữ MỐC NGÀY QC SỚM NHẤT của lệnh (${fmtDate(r.NgayGhiNhan)}).\n\n`
            + 'Ngày QC sớm nhất quyết định tiền lương gia công / in thêu và lương khoán may rơi vào THÁNG NÀO. '
            + 'Xóa nó là đẩy cả cục tiền sang tháng khác — kể cả tháng đã chốt và đã trả.\n\n'
            + 'Ghi nhầm NGÀY thì bấm "Sửa đợt đang chọn" rồi đổi ngày.\n'
            + 'Ghi nhầm SỐ LƯỢNG thì bấm Sửa rồi sửa số, không cần xóa.');
          return;
        }
      }
      /* Nói rõ HỆ QUẢ: các con số phía sau đọc theo SL công đoạn này (SL hoàn thành, giá thành, báo
         cáo năng suất) sẽ đổi theo — giống hộp xác nhận xóa sổ cắt (v5.99). */
      if (!confirm(`XÓA đợt ${tenCD} ${r.__lan} ngày ${fmtDate(r.NgayGhiNhan)}?\n\n`
        + `Đợt này có ${fmtNumber(tongCua(r))} (${(r.mau || []).length} màu).\n`
        + `Tổng SL ${tenCD} của lệnh sẽ GIẢM đúng phần này.\n`
        + 'Công đoạn hiện tại của đơn KHÔNG bị kéo lùi. Thao tác này KHÔNG hoàn lại được.')) return;
      try {
        await apiDelete(`/api/qlsx/orders/${encodeURIComponent(maDH)}/ghinhandot/${ma}/${r.TienDoID}`);
        toast(`Đã xóa đợt ${tenCD}.`, 'success');
        lamMoi();
      } catch (err) { toast(err.message, 'error'); }
    });
  }
  // Sửa 1 đợt nhập kho: SL theo từng màu CỦA ĐÚNG ĐỢT NÀY + ngày + ghi chú (không tạo đợt mới).
  function openSuaDotKhoNhapModal(maDH, rec, onDone, ma, tenCD) {
    ma = ma || 'KN';
    tenCD = tenCD || TEN_CONG_DOAN_DOT[ma] || ma;
    const rows = rec.mau || [];
    const modal = openModal(`
      <h3>Sửa đợt ${escapeHtml(tenCD)} — ${escapeHtml(maDH)} · đợt ${rec.__lan}</h3>
      <p class="empty-hint">Sửa SL của <b>đúng đợt này</b>. Các đợt khác không đổi, nên tổng lũy kế của
        lệnh chỉ thay đổi đúng phần chênh của đợt này.</p>
      <div class="form-grid">
        <div class="form-row"><label>Ngày ghi nhận</label><input type="date" id="knNgay" value="${rec.NgayGhiNhan ? String(rec.NgayGhiNhan).slice(0, 10) : ''}"></div>
        <div class="form-row"><label>Ghi chú</label><input id="knGhiChu" value="${escapeHtml(rec.GhiChu || '')}"></div>
      </div>
      <div class="lap-wrap"><table class="lap-table">
        ${/* v7.90: THIẾU MỘT <col>. Bảng 3 cột mà colgroup chỉ có 2 -> 170px rơi vào cột "Màu" thay
             vì ô nhập số. Cột STT chỉ chứa 1–3 chữ số nên 38px là đủ (chuẩn chung v7.90). */''}
        <colgroup><col style="width:38px"><col><col style="width:170px"></colgroup>
        <thead><tr><th style="width:38px;">STT</th><th>Màu</th><th>SL nhập đợt này</th></tr></thead>
        <tbody>${rows.map((m, __i) => `<tr data-knrow data-mau="${m.MauSacID}"><td style="text-align:center;">${__i + 1}</td>
          <td>${escapeHtml(m.TenMau || '')}</td>
          <td class="col-so"><input class="kn-sl" type="number" min="0" value="${m.SoLuongLuyKe != null ? m.SoLuongLuyKe : ''}"></td></tr>`).join('')
          || '<tr><td colspan="3" class="empty-hint">Đợt này không có dòng màu nào.</td></tr>'}</tbody></table></div>
      <div class="toolbar" style="margin-top:6px;"><span class="empty-hint" style="padding:0;">Tổng đợt này: <b id="knTong">0</b></span></div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="knHuy">Hủy</button>
        <button type="button" class="btn" id="knLuu">💾 Lưu</button>
      </div>`);
    const tinhLai = () => {
      let t = 0;
      modal.querySelectorAll('[data-knrow]').forEach(r => { t += Number(r.querySelector('.kn-sl').value) || 0; });
      modal.querySelector('#knTong').textContent = fmtNumber(t);
    };
    modal.querySelectorAll('.kn-sl').forEach(i => i.addEventListener('input', tinhLai));
    tinhLai();
    modal.querySelector('#knHuy').addEventListener('click', closeModal);
    modal.querySelector('#knLuu').addEventListener('click', async () => {
      const chiTietMau = Array.from(modal.querySelectorAll('[data-knrow]')).map(r => ({
        mauSacId: Number(r.dataset.mau), soLuong: Number(r.querySelector('.kn-sl').value) || 0
      }));
      try {
        await apiPut(`/api/qlsx/orders/${encodeURIComponent(maDH)}/ghinhandot/${ma}/${rec.TienDoID}`, {
          chiTietMau, ngayGhiNhan: modal.querySelector('#knNgay').value || null,
          ghiChu: modal.querySelector('#knGhiChu').value || null
        });
        closeModal();
        toast('Đã lưu đợt nhập kho.', 'success');
        if (onDone) onDone();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ================================================================================================
     v6.12 — GHI NHẬN MAY ĐÃ GỬI: XEM / SỬA / XÓA (làm giống khối "Sổ cắt đã ghi nhận" ở công đoạn Cắt)
     Trước đây bấm "Gửi" ở May là xong, gõ nhầm SL thì phải ghi thêm 1 lần "bù" -> lịch sử rối, luỹ kế sai.
     ================================================================================================ */
  async function renderMayDaGhi(box, maDH, perm) {
    let data;
    try { data = (await apiGet('/api/qlsx/orders/' + encodeURIComponent(maDH) + '/ghinhanmay')).data; } catch (e) { return; }
    const recs = (data && data.records) || [];
    if (!recs.length) return;
    const suaDuoc = !perm || perm.canEdit;
    const tongCua = (r) => (r.mau || []).reduce((s, m) => s + (Number(m.SoLuongLuyKe) || 0), 0);
    /* v6.21.2: lần tạo bởi nút "💾 Lưu giao việc (chưa Gửi)" KHÔNG có dòng SL theo màu (chỉ "Gửi" mới
       ghi TienDoChiTietMau) ⇒ nhãn cũ luôn hiện "0 cái". Nay:
         - có SL theo màu  -> "<tổng> cái"
         - chưa có, nhưng đã giao việc -> "đã giao <tổng SL giao việc> cái (chưa Gửi)"
       để không bao giờ có lần nào hiện ra mà KHÔNG có số lượng. */
    const slGiaoViec = (r) => Number(r.TongSLGiaoViec) || 0;
    const nhan = (r, i) => {
      const tong = tongCua(r);
      const phanSL = tong > 0
        ? `${fmtNumber(tong)} cái`
        : (slGiaoViec(r) > 0 ? `đã giao ${fmtNumber(slGiaoViec(r))} cái (chưa Gửi)` : '0 cái');
      return `Lần ${i + 1} · ${fmtDate(r.NgayGhiNhan)} · ${phanSL}`
        + ((r.mau || []).length ? ` · ${r.mau.length} màu` : '')
        + (Number(r.SoDongGiaoViec) ? ` · ${r.SoDongGiaoViec} dòng giao việc` : '');
    };

    const wrap = document.createElement('div');
    wrap.className = 'form-row';
    wrap.innerHTML = `<label>Ghi nhận May đã gửi (${recs.length} lần) &nbsp;
        ${suaDuoc ? '<button type="button" class="btn small secondary" id="btnSuaMay">✏️ Sửa lần đang chọn</button>' : ''}
        ${(perm && perm.canDelete) ? '<button type="button" class="btn small danger" id="btnXoaMay">🗑️ Xóa lần này</button>' : ''}</label>
      ${recs.length > 1 ? `<select id="mayPicker" style="margin-bottom:6px;">${recs.map((r, i) => `<option value="${r.TienDoID}">${escapeHtml(nhan(r, i))}</option>`).join('')}</select>` : ''}
      <div id="mayXem" style="border:1px solid var(--border);border-radius:6px;padding:8px 10px;background:#fafafa;max-height:260px;overflow:auto;"></div>`;
    box.insertBefore(wrap, box.firstChild);

    const picker = wrap.querySelector('#mayPicker');
    const chonHienTai = () => {
      const id = picker ? picker.value : String(recs[recs.length - 1].TienDoID);
      const i = Math.max(0, recs.findIndex(r => String(r.TienDoID) === String(id)));
      return Object.assign({}, recs[i], { __lan: i + 1 });
    };
    const veXem = () => {
      const r = chonHienTai();
      wrap.querySelector('#mayXem').innerHTML = `
        <div style="font-size:13px;margin-bottom:4px;">Lần ${r.__lan} · Ngày ${fmtDate(r.NgayGhiNhan)}${r.NguoiCapNhat ? ' · ' + escapeHtml(r.NguoiCapNhat) : ''}${r.GhiChu ? ' · ' + escapeHtml(r.GhiChu) : ''}</div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
          <thead><tr><th style="width:38px;">STT</th><th>Màu</th><th style="width:140px;">SL lũy kế (cái)</th></tr></thead>
          <tbody>${(r.mau || []).map((m, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(m.TenMau || '')}</td><td style="text-align:right;">${fmtNumber(m.SoLuongLuyKe)}</td></tr>`).join('')
            || `<tr><td colspan="2" style="text-align:center;">(chưa Gửi — lần này chỉ có giao việc, chưa ghi SL theo màu)</td></tr>`}
            <tr style="font-weight:bold;"><td style="text-align:right;">Tổng</td><td style="text-align:right;">${fmtNumber(tongCua(r))}</td></tr></tbody>
        </table>
        ${/* v6.21.2: hiện LUÔN chi tiết giao việc + SL của lần này (trước chỉ ghi "có N dòng" rồi bắt
             người dùng mò xuống bảng lịch sử, nên lần chỉ-giao-việc trông như không có số lượng). */''}
        ${(r.giaoViec || []).length ? `
          <div style="font-size:13px;margin:8px 0 4px;"><b>Giao việc của lần này</b> — tổng <b>${fmtNumber(slGiaoViec(r))}</b> cái / ${r.giaoViec.length} dòng</div>
          <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
            <thead><tr><th style="width:38px;">STT</th><th>Nhân viên</th><th>Công đoạn may</th><th>Màu</th><th style="width:90px;">SL</th></tr></thead>
            <tbody>${r.giaoViec.map((g, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(g.TenNhanVien || '')}</td><td>${escapeHtml(g.TenCongDoan || '')}</td><td>${escapeHtml(g.TenMau || '-')}</td><td style="text-align:right;">${fmtNumber(g.SoLuong)}</td></tr>`).join('')}</tbody>
          </table>
          <div class="empty-hint" style="padding:4px 0 0;">Sửa/xóa từng dòng ở ô "Nhân viên &amp; SL" của công đoạn tương ứng, hoặc ở bảng "Lịch sử giao việc nội bộ" bên dưới.</div>`
        : (Number(r.SoDongGiaoViec) ? `<div class="empty-hint" style="padding:4px 0 0;">Lần này có ${r.SoDongGiaoViec} dòng giao việc nội bộ.</div>` : '')}`;
    };
    if (picker) { picker.value = String(recs[recs.length - 1].TienDoID); picker.addEventListener('change', veXem); }
    veXem();

    const bSua = wrap.querySelector('#btnSuaMay');
    if (bSua) bSua.addEventListener('click', () => {
      const r = chonHienTai();
      openSuaGhiNhanMayModal(maDH, r, () => { wrap.remove(); renderMayDaGhi(box, maDH, perm); });
    });
    const bXoa = wrap.querySelector('#btnXoaMay');
    if (bXoa) bXoa.addEventListener('click', async () => {
      const r = chonHienTai();
      const nd = `XÓA ghi nhận May lần ${r.__lan} ngày ${fmtDate(r.NgayGhiNhan)}?\n\n`
        + `Lần này có ${fmtNumber(tongCua(r))} cái (${(r.mau || []).length} màu)`
        + (Number(r.SoDongGiaoViec) ? ` và ${r.SoDongGiaoViec} dòng GIAO VIỆC NỘI BỘ (${fmtNumber(slGiaoViec(r))} cái) — xóa là mất luôn phần giao việc đó, LƯƠNG KHOÁN MAY của các nhân viên trong lần này sẽ giảm theo.\n` : '.\n')
        + `Công đoạn hiện tại của đơn KHÔNG bị kéo lùi. Thao tác này KHÔNG hoàn lại được.`;
      if (!confirm(nd)) return;
      try {
        await apiDelete(`/api/qlsx/orders/${encodeURIComponent(maDH)}/ghinhanmay/${r.TienDoID}`);
        toast('Đã xóa ghi nhận May.', 'success');
        wrap.remove();
        renderMayDaGhi(box, maDH, perm);
      } catch (err) { toast(err.message, 'error'); }
    });
  }
  // Sửa 1 lần ghi nhận May: SL lũy kế theo từng màu + ngày + ghi chú.
  function openSuaGhiNhanMayModal(maDH, rec, onDone) {
    const rows = (rec.mau || []);
    const modal = openModal(`
      <h3>Sửa ghi nhận May — ${escapeHtml(maDH)} · lần ${rec.__lan}</h3>
      <p class="empty-hint">Sửa SL lũy kế theo màu của ĐÚNG lần ghi nhận này (không tạo lần mới).
        Phần giao việc nội bộ của lần này không đổi — sửa ở bảng "Lịch sử giao việc nội bộ".</p>
      <div class="form-grid">
        <div class="form-row"><label>Ngày ghi nhận</label><input type="date" id="smNgay" value="${rec.NgayGhiNhan ? new Date(rec.NgayGhiNhan).toISOString().slice(0, 10) : ''}"></div>
        <div class="form-row"><label>Ghi chú</label><input id="smGhiChu" value="${escapeHtml(rec.GhiChu || '')}"></div>
      </div>
      <div class="lap-wrap"><table class="lap-table">
        ${/* v7.90: thiếu một <col> y như lưới Kho nhập ở trên. */''}
        <colgroup><col style="width:38px"><col><col style="width:170px"></colgroup>
        <thead><tr><th style="width:38px;">STT</th><th>Màu</th><th>SL lũy kế (cái)</th></tr></thead>
        <tbody>${rows.map((m, __i) => `<tr data-smrow data-mau="${m.MauSacID}"><td style="text-align:center;">${__i + 1}</td>
          <td>${escapeHtml(m.TenMau || '')}</td>
          <td class="col-so"><input class="sm-sl" type="number" min="0" value="${m.SoLuongLuyKe != null ? m.SoLuongLuyKe : ''}"></td></tr>`).join('')
          // v7.90: colspan phải là 3 (bảng có 3 cột) — để 2 là dòng thông báo hụt một ô.
          // ⚠️ Chỗ này nằm BÊN TRONG một biểu thức của template, không phải phần chữ, nên ghi chú
          //    phải viết bằng dấu gạch chéo đôi. Bọc kiểu chèn-biểu-thức là đứt biểu thức, vỡ file.
          || '<tr><td colspan="3" class="empty-hint">Lần ghi nhận này không có dòng màu nào.</td></tr>'}</tbody></table></div>
      <div class="toolbar" style="margin-top:6px;"><span class="empty-hint" style="padding:0;">Tổng: <b id="smTong">0</b> cái</span></div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="smHuy">Hủy</button>
        <button type="button" class="btn" id="smLuu">💾 Lưu</button>
      </div>`);
    const tinhLai = () => {
      let t = 0;
      modal.querySelectorAll('[data-smrow]').forEach(r => { t += Number(r.querySelector('.sm-sl').value) || 0; });
      modal.querySelector('#smTong').textContent = fmtNumber(t);
    };
    modal.querySelectorAll('.sm-sl').forEach(i => i.addEventListener('input', tinhLai));
    tinhLai();
    modal.querySelector('#smHuy').addEventListener('click', closeModal);
    modal.querySelector('#smLuu').addEventListener('click', async () => {
      const chiTietMau = Array.from(modal.querySelectorAll('[data-smrow]')).map(r => ({
        mauSacId: Number(r.dataset.mau), soLuong: Number(r.querySelector('.sm-sl').value) || 0
      }));
      try {
        await apiPut(`/api/qlsx/orders/${encodeURIComponent(maDH)}/ghinhanmay/${rec.TienDoID}`, {
          chiTietMau, ngayGhiNhan: modal.querySelector('#smNgay').value || null, ghiChu: modal.querySelector('#smGhiChu').value || null
        });
        closeModal();
        toast('Đã lưu ghi nhận May.', 'success');
        if (onDone) onDone();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  /* ================================================================================================
     v6.04 — ĐỊNH MỨC & HAO HỤT (chuyển từ phân hệ Kho vải sang Quản lý sản xuất)
     Vào tab -> DANH SÁCH LỆNH SX (chọn từ list, không gõ tên mẫu hàng nữa) -> mở 1 lệnh để khai định mức
     theo TỪNG LOẠI VẢI (kèm ĐVT Kg/Mét) và xem ngay báo cáo hao hụt của chính lệnh đó.
     SL hoàn thành = SL NHẬP KHO thực tế (tiến độ công đoạn Kho nhập), không phải TổngSL × % hoàn thành.
     ================================================================================================ */
  async function renderDinhMucHaoHut(perm) {
    const body = document.getElementById('qBody');
    const orders = (await apiGet('/api/qlsx/dinhmuc')).data || [];
    body.innerHTML = `
      <h3 style="margin-top:0;">Định mức & Hao hụt</h3>
      <p class="empty-hint">Chọn 1 lệnh sản xuất để khai <b>định mức theo từng loại vải</b> (Kg hoặc Mét) và xem hao hụt.
        <b>SL hoàn thành</b> lấy từ <b>số lượng nhập kho</b> thực tế của lệnh đó.</p>
      ${/* v6.05: bấm Mã ĐH = xem/in LỆNH SẢN XUẤT (giống Chỉ định vải SX); cột "Mã hàng" đổi thành MÃ RẬP
           (khai ở công đoạn Kỹ thuật); số lượng hiện kèm ĐƠN VỊ TÍNH; có nút In báo cáo ngay ở cột thao tác. */''}
      <table><thead><tr><th>Mã ĐH</th><th>Tên sản phẩm</th><th>Mã rập</th><th>Tổng SL</th><th>SL nhập kho</th><th>Định mức</th><th style="width:260px">Thao tác</th></tr></thead>
      <tbody>${orders.map(o => `<tr>
        <td><a href="#" class="act-dm-lenh" data-madh="${escapeHtml(o.MaDH)}" title="Xem/in Lệnh sản xuất">${escapeHtml(o.MaDH)}</a></td>
        <td>${escapeHtml(o.TenSanPham || '')}</td><td>${escapeHtml(o.MaRap || '')}</td>
        ${/* v6.06: ĐVT lấy theo ĐÚNG đơn vị đã khai ở Ra lệnh sản xuất (o.DonViTinhLenh), không mặc định "Cái". */''}
        <td style="text-align:right;">${o.TongSoLuong != null ? fmtQuyDoi(o.TongSoLuong, o.HeSoQuyDoi, o.PhepTinhQuyDoi, o.DonViTinhLenh || 'Cái', o.TenDonViQuyDoi) : ''}</td>
        <td style="text-align:right;">${Number(o.SLNhapKho) > 0 ? fmtNumber(o.SLNhapKho) + ' ' + escapeHtml(o.DonViTinhLenh || 'Cái') : '<span class="empty-hint">Chưa nhập kho</span>'}</td>
        <td>${Number(o.SoDongDinhMuc) > 0 ? `<span class="badge green">Đã khai ${o.SoDongDinhMuc} loại vải</span>` : '<span class="badge">Chưa khai</span>'}</td>
        <td><button class="btn small secondary act-dm" data-madh="${escapeHtml(o.MaDH)}">📐 Định mức / hao hụt</button>
          <button class="btn small secondary act-dm-in" data-madh="${escapeHtml(o.MaDH)}" title="In báo cáo định mức &amp; hao hụt">🖨️ In báo cáo</button></td>
      </tr>`).join('') || '<tr><td colspan="7" class="empty-hint">Chưa có lệnh sản xuất nào</td></tr>'}</tbody></table>`;
    themOTimTuDong(body);   // v9.05: ô tìm Mã ĐH / Tên sản phẩm / Mã rập
    body.querySelectorAll('.act-dm').forEach(b => b.addEventListener('click', () => openDinhMucModal(b.dataset.madh, perm)));
    body.querySelectorAll('.act-dm-lenh').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); printLenhSanXuat(a.dataset.madh); }));
    body.querySelectorAll('.act-dm-in').forEach(b => b.addEventListener('click', () => inBaoCaoDinhMuc(b.dataset.madh)));
  }
  // v6.05: in báo cáo định mức/hao hụt KHÔNG cần mở màn nhập liệu (nút ngay ở cột thao tác).
  async function inBaoCaoDinhMuc(maDH) {
    try {
      const d = (await apiGet('/api/qlsx/dinhmuc/' + encodeURIComponent(maDH))).data;
      printHtml('Định mức & hao hụt - ' + maDH, buildHaoHutBody(d, true));
    } catch (err) { toast('Không in được báo cáo: ' + err.message, 'error'); }
  }

  let __dmIdx = 0;
  async function openDinhMucModal(maDH, perm) {
    let d;
    try { d = (await apiGet('/api/qlsx/dinhmuc/' + encodeURIComponent(maDH))).data; }
    catch (err) { toast('Không tải được định mức: ' + err.message, 'error'); return; }
    const suaDuoc = !perm || perm.canEdit;
    const o = d.order || {};
    /* v6.31: lấy từ Danh mục → Đơn vị tính NHƯNG CHỈ 2 đơn vị Kg/Mét — backend tính hao hụt
       (routes/qlsx.js) chỉ phân biệt được 2 đơn vị này, chọn "Yard"/"Cuộn" sẽ bị lưu thành 'Kg'.
       Lọc ở đây để người dùng không chọn được thứ hệ thống không hiểu. */
    const dvtOptions = (chon) => optDonVi(
      (dm.donViTinh || []).filter(x => ['kg', 'mét', 'met'].includes(String(x.TenDonVi || '').trim().toLowerCase())),
      chon || 'Kg');
    const dongHtml = (p) => {
      const idx = ++__dmIdx;
      p = p || {};
      return `<tr data-dmrow data-idx="${idx}">
        <td>${searchableSelectHtml('dmlv_' + idx, dm.loaiVai, 'LoaiVaiID', x => x.TenLoaiVai, p.LoaiVaiID || '')}</td>
        <td class="col-so"><input class="dm-muc" type="number" min="0" step="0.0001" value="${p.DinhMuc != null ? p.DinhMuc : ''}"></td>
        <td class="col-so"><select class="dm-dvt">${dvtOptions(p.DonViTinh)}</select></td>
        <td class="col-so"><input class="dm-hh" type="number" min="0" step="0.01" value="${p.TyLeHaoHut != null ? p.TyLeHaoHut : ''}"></td>
        <td><input class="dm-ghichu" value="${escapeHtml(p.GhiChu || '')}"></td>
        <td class="col-nut"><button type="button" class="btn small danger dm-xoa" title="Xóa dòng">X</button></td></tr>`;
    };
    const daKhai = (d.rows || []).filter(r => !r.ChuaKhai);
    const modal = openModal(`
      <h3>Định mức & hao hụt — ${escapeHtml(maDH)}</h3>
      ${/* v6.05: màn nhập liệu hiện luôn MÃ RẬP + ẢNH SẢN PHẨM để khai định mức không phải mở lệnh SX ra đối chiếu. */''}
      <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:8px;">
        ${o.AnhSanPham ? `<a href="${escapeHtml(o.AnhSanPham)}" target="_blank" title="Bấm để xem ảnh to"><img src="${escapeHtml(o.AnhSanPham)}" style="width:96px;height:96px;object-fit:cover;border-radius:4px;border:1px solid var(--border);"></a>` : ''}
        <div class="empty-hint" style="padding:0;flex:1;">
          <div><b>${escapeHtml(o.TenSanPham || '')}</b>${o.MaSanPham ? ' · Mã hàng ' + escapeHtml(o.MaSanPham) : ''}${o.Size ? ' · Size ' + escapeHtml(o.Size) : ''}</div>
          <div>Mã rập: <b>${escapeHtml(o.MaRap || '(chưa có — khai ở công đoạn Kỹ thuật)')}</b></div>
          <div>Tổng SL chỉ định: <b>${o.TongSoLuong != null ? fmtQuyDoi(o.TongSoLuong, o.HeSoQuyDoi, o.PhepTinhQuyDoi, o.DonViTinhLenh || 'Cái', o.TenDonViQuyDoi) : ''}</b></div>
          <div>SL nhập kho (dùng để tính): <b>${Number(d.slNhapKho) > 0 ? fmtNumber(d.slNhapKho) + ' ' + escapeHtml(o.DonViTinhLenh || 'Cái') : 'chưa nhập kho'}</b></div>
        </div>
      </div>
      <div class="lap-wrap"><table class="lap-table">
        <colgroup><col style="width:32%"><col style="width:14%"><col style="width:10%"><col style="width:14%"><col><col style="width:42px"></colgroup>
        <thead><tr><th>Loại vải</th><th>Định mức / 1 SP</th><th>ĐVT</th><th>Hao hụt cho phép (%)</th><th>Ghi chú</th><th></th></tr></thead>
        <tbody id="dmRows">${(daKhai.length ? daKhai : [{}]).map(dongHtml).join('')}</tbody></table></div>
      ${suaDuoc ? `<div class="toolbar" style="margin-top:6px;">
        <button type="button" class="btn small secondary" id="dmThem">+ Thêm loại vải</button>
        <button type="button" class="btn small" id="dmLuu">💾 Lưu định mức</button>
      </div>` : ''}
      <h4 style="margin:14px 0 4px;">Báo cáo hao hụt</h4>
      <div id="dmBaoCao">${buildHaoHutBody(d)}</div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="dmIn">🖨️ In báo cáo</button>
        <button type="button" class="btn" id="dmDong">Đóng</button>
      </div>`);

    const wireDong = (r) => {
      if (!r) return;
      wireSearchableSelect('dmlv_' + r.dataset.idx, dm.loaiVai, 'LoaiVaiID', x => x.TenLoaiVai);
      r.querySelector('.dm-xoa').addEventListener('click', () => {
        if (modal.querySelectorAll('[data-dmrow]').length > 1) r.remove();
        else r.querySelectorAll('input').forEach(i => { i.value = ''; });
      });
    };
    modal.querySelectorAll('[data-dmrow]').forEach(wireDong);
    modal.querySelector('#dmDong').addEventListener('click', closeModal);
    modal.querySelector('#dmIn').addEventListener('click', () => printHtml('Định mức & hao hụt - ' + maDH, buildHaoHutBody(d, true)));
    const bThem = modal.querySelector('#dmThem');
    if (bThem) bThem.addEventListener('click', () => {
      modal.querySelector('#dmRows').insertAdjacentHTML('beforeend', dongHtml(null));
      wireDong(modal.querySelector('#dmRows [data-dmrow]:last-child'));
    });
    const bLuu = modal.querySelector('#dmLuu');
    if (bLuu) bLuu.addEventListener('click', async () => {
      const items = Array.from(modal.querySelectorAll('[data-dmrow]')).map(r => ({
        loaiVaiId: getSearchableValue('dmlv_' + r.dataset.idx),
        dinhMuc: r.querySelector('.dm-muc').value || null,
        donViTinh: r.querySelector('.dm-dvt').value || 'Kg',
        tyLeHaoHut: r.querySelector('.dm-hh').value || null,
        ghiChu: r.querySelector('.dm-ghichu').value || null
      })).filter(x => x.loaiVaiId);
      try {
        await apiPut('/api/qlsx/dinhmuc/' + encodeURIComponent(maDH), { items });
        toast('Đã lưu định mức.', 'success');
        closeModal();
        openDinhMucModal(maDH, perm);   // mở lại để thấy ngay báo cáo hao hụt tính theo định mức mới
      } catch (err) { toast(err.message, 'error'); }
    });
  }
  // Bảng báo cáo hao hụt — dùng CHUNG cho màn hình và bản in (choIn = thêm đầu phiếu).
  function buildHaoHutBody(d, choIn) {
    const o = d.order || {};
    const rows = d.rows || [];
    const dvt = (r) => escapeHtml(r.DonViTinh || 'Kg');
    const body = rows.map(r => r.ChuaKhai
      ? `<tr><td>${escapeHtml(r.TenLoaiVai)}</td><td colspan="3" style="color:#b06000;">Chưa khai định mức</td>
         <td style="text-align:right;">${fmtNumber(r.DaCap)} Kg${Number(r.DaCapMet) ? ' / ' + fmtNumber(r.DaCapMet) + ' Mét' : ''}</td>
         <td colspan="4" style="text-align:center;">—</td></tr>`
      : `<tr><td>${escapeHtml(r.TenLoaiVai)}</td>
         <td style="text-align:right;">${r.DinhMuc != null ? fmtNumber(r.DinhMuc) : ''}</td>
         <td>${dvt(r)}</td>
         <td style="text-align:right;">${r.TyLeHaoHut != null ? r.TyLeHaoHut + '%' : ''}</td>
         <td style="text-align:right;">${fmtNumber(r.DaCap)} ${dvt(r)}</td>
         <td style="text-align:right;">${r.LyThuyet != null ? fmtNumber(r.LyThuyet) + ' ' + dvt(r) : ''}</td>
         <td style="text-align:right;">${r.HaoHut != null ? fmtNumber(r.HaoHut) : ''}</td>
         <td style="text-align:right;">${r.HaoHutPhanTram != null ? r.HaoHutPhanTram + '%' : ''}</td>
         <td style="text-align:center;">${r.VuotDinhMuc ? '<span class="badge danger">Vượt định mức</span>' : (r.HaoHutPhanTram != null ? '<span class="badge ok">Đạt</span>' : '')}</td></tr>`).join('');
    /* v6.05: bản in thêm MÃ RẬP + ẢNH SẢN PHẨM, Tổng SL kèm đơn vị tính — cùng khuôn đầu phiếu (bảng
       nhãn–giá trị + ô ảnh bên phải) với bản in Sổ cắt và Phiếu báo cáo đơn hàng. */
    const dauPhieu = choIn ? `
      <h2 style="text-align:center;margin:8px 0 2px;text-transform:uppercase;">Báo cáo định mức &amp; hao hụt vải</h2>
      <div style="text-align:right;font-size:13px;margin-bottom:6px;">Mã ĐH: <b>${escapeHtml(o.MaDH || '')}</b></div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:8px;"><tr>
        <td style="vertical-align:top;padding:0;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
            <tr><td style="width:34%;background:#f5f6f8;"><b>Tên sản phẩm</b></td><td>${escapeHtml(o.TenSanPham || '')}</td></tr>
            ${o.MaSanPham ? `<tr><td style="background:#f5f6f8;"><b>Mã hàng</b></td><td>${escapeHtml(o.MaSanPham)}</td></tr>` : ''}
            ${o.Size ? `<tr><td style="background:#f5f6f8;"><b>Size</b></td><td>${escapeHtml(o.Size)}</td></tr>` : ''}
            <tr><td style="background:#f5f6f8;"><b>Mã rập</b></td><td>${escapeHtml(o.MaRap || '')}</td></tr>
            <tr><td style="background:#f5f6f8;"><b>Tổng SL chỉ định</b></td><td>${o.TongSoLuong != null ? fmtQuyDoi(o.TongSoLuong, o.HeSoQuyDoi, o.PhepTinhQuyDoi, o.DonViTinhLenh || 'Cái', o.TenDonViQuyDoi) : ''}</td></tr>
            <tr><td style="background:#f5f6f8;"><b>SL hoàn thành (nhập kho)</b></td><td><b>${fmtNumber(d.slNhapKho)} ${escapeHtml(o.DonViTinhLenh || 'Cái')}</b></td></tr>
          </table>
        </td>${o.AnhSanPham ? `<td style="width:130px;vertical-align:top;padding-left:10px;text-align:center;">
          <div style="font-size:11px;color:#555;">Ảnh sản phẩm</div>
          <img src="${escapeHtml(o.AnhSanPham)}" style="max-width:125px;max-height:150px;object-fit:contain;border:1px solid #ccc;"></td>` : ''}
      </tr></table>` : '';
    return `${dauPhieu}
      <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">
        <thead><tr><th>Loại vải</th><th>Định mức/SP</th><th>ĐVT</th><th>Hao hụt cho phép</th><th>Đã cấp</th><th>Lý thuyết</th><th>Hao hụt</th><th>Hao hụt %</th><th>So định mức</th></tr></thead>
        <tbody>${body || '<tr><td colspan="9" style="text-align:center;">Chưa khai định mức và chưa xuất vải cho lệnh này</td></tr>'}</tbody>
      </table>
      <p style="font-size:11px;color:#666;">Lý thuyết = Định mức/SP × <b>SL nhập kho</b> (${fmtNumber(d.slNhapKho)} ${escapeHtml(o.DonViTinhLenh || 'Cái')}). Đã cấp = tổng vải đã xuất kho cho lệnh này, gom theo loại vải, lấy theo đúng ĐVT của dòng định mức. Hao hụt = Đã cấp − Lý thuyết.</p>`;
  }

  /* ================================================================================================
     v5.96 — SỬA / THÊM CÂY VÀO SỔ CẮT ĐÃ GHI
     Tự chứa: tự tải danh sách cây vải ĐÃ XUẤT cho đơn (để chọn thêm cây) + hệ số quy đổi của đơn,
     nên gọi được từ bất cứ đâu, không phụ thuộc form Ghi tiến độ đang mở.
     Lưu ý: SL cái = số lớp × hệ số của ĐƠN (server là nguồn sự thật, ở đây chỉ hiển thị cho dễ nhìn).
     ================================================================================================ */
  /* v9.24 — "25,5 KG · 60 m" cho mọi ô chọn cây vải. Dùng CHUNG cho ghi tiến độ Cắt và Sửa sổ cắt;
     hai nơi viết riêng là kiểu gì cũng có ngày lệch nhau. Bỏ qua phần trống (cây chỉ quản theo kg
     thì không in chữ thừa), cả hai trống thì nơi gọi tự quyết định in gì. */
  function soKgMet(kg, met) {
    const p = [];
    if (Number(kg) > 0) p.push(fmtNumber(kg) + ' KG');
    if (Number(met) > 0) p.push(fmtNumber(met) + ' m');
    return p.join(' · ');
  }
  /* v9.24 — GOM danh sách cây đã xuất cho lệnh (detail.giaoVai) THEO CÂY: một cây có thể xuất qua
     nhiều phiếu, lấy mỗi dòng đầu là nói THIẾU phần đã cấp ở các phiếu sau. Trả MẢNG MỚI gồm các
     BẢN SAO — không bao giờ sửa vào detail.giaoVai, vì các màn khác đọc chung mảng đó.
     Giữ NgayDau/NgayCuoi thay vì NgayGiao của phiếu đầu: dòng đã gộp thì một ngày lẻ là nói dối. */
  function gomCayDaXuat(ds) {
    const out = [];
    (ds || []).forEach(c => {
      const cu = out.find(x => String(x.CayID) === String(c.CayID));
      const kg = Number(c.KGGiao) || 0, met = Number(c.MetGiao) || 0;
      if (!cu) {
        out.push(Object.assign({}, c, { KGGiao: kg, MetGiao: met, SoPhieu: 1,
          NgayDau: c.NgayGiao || null, NgayCuoi: c.NgayGiao || null }));
        return;
      }
      cu.KGGiao += kg; cu.MetGiao += met; cu.SoPhieu++;
      if (c.NgayGiao) {
        if (!cu.NgayDau || c.NgayGiao < cu.NgayDau) cu.NgayDau = c.NgayGiao;
        if (!cu.NgayCuoi || c.NgayGiao > cu.NgayCuoi) cu.NgayCuoi = c.NgayGiao;
      }
    });
    return out;
  }
  /* Chuỗi ngày của dòng đã gộp: một phiếu thì "12/10", nhiều phiếu thì "12/10 – 20/10". */
  function chuoiNgayXuat(c) {
    const a = c.NgayDau ? fmtDate(c.NgayDau) : '';
    const b = c.NgayCuoi ? fmtDate(c.NgayCuoi) : '';
    if (!a && !b) return '';
    return (a && b && a !== b) ? `${a} – ${b}` : (a || b);
  }
  let __ssIdx = 0;
  async function openSuaSoCatModal(maDH, rec, onDone) {
    let det;
    try { det = (await apiGet('/api/qlsx/orders/' + encodeURIComponent(maDH))).data; }
    catch (err) { toast('Không tải được dữ liệu đơn hàng: ' + err.message, 'error'); return; }
    /* GET /orders/:maDH trả về object PHẲNG (các trường của đơn + giaoVai), KHÔNG bọc trong .order —
       xem cách openProgressForm đọc detail.HeSoQuyDoi / detail.giaoVai. */
    // 1 cây có thể xuất qua NHIỀU phiếu -> giaoVai có thể trùng CayID; lọc trùng cho danh sách gọn.
    const dsCay = gomCayDaXuat(det.giaoVai);   // v9.24: dùng CHUNG với form Ghi tiến độ Cắt
    /* ================================================================================================
       🔴 v9.42 — MÀN NÀY CŨNG GHI `TienDoCatChiTietCay`, NÊN PHẢI DÙNG CÙNG MỘT MẶC ĐỊNH
       ------------------------------------------------------------------------------------------------
       Có HAI màn ghi sổ cắt: `openProgressForm` (Ghi tiến độ Cắt) và màn này (Sửa sổ cắt). Bản đầu
       v9.42 chỉ sửa màn thứ nhất — rà soát chéo bắt được, và hậu quả nặng chứ không nhỏ:

       v9.42 CHỈ đổi được con số khi tổng hệ số dải ≠ hệ số lệnh. Mà theo `heSoHieuLuc()`, tình huống
       đó xảy ra đúng ở kịch bản v8.92: ô "Hệ số quy đổi" ở Ra lệnh SX để mặc định 1, ít ai sửa, còn
       tổ cắt dùng 11. Nghĩa là ĐÚNG MỌI LỆNH mà v9.42 có tác dụng thì màn này đang điền sẵn 1 trong
       khi màn kia điền 11. Thêm một cây qua nút Sửa ⇒ `SoLuongCai = lớp × 1` thay vì `× 11`, sai
       MƯỜI MỘT LẦN ở đúng cột đi vào LƯƠNG CẮT và GIÁ THÀNH.
       Tệ hơn nữa: sổ cắt của màu đó khi ấy mang hai hệ số khác nhau ⇒ `HeSoCatLech = 1` ⇒
       `heSoHieuLuc()` lùi về hệ số LỆNH ⇒ Đóng gói/Kho nhập quy đổi ri bằng 1 ⇒ sập cả chuỗi v8.92.

       Và màn này LUÔN gửi hệ số tường minh (`heSoQuyDoi: ...ss-heso.value`), nên `heSoMacDinhCayCat()`
       ở máy chủ KHÔNG cứu được — `heSoCuaDong()` thấy số > 0 là dùng luôn.

       🔴 `p.HeSoQuyDoi` của dòng ĐÃ LƯU phải giữ nguyên — đây là số đã xảy ra, không được điền đè.
       Mặc định mới chỉ áp cho dòng THÊM MỚI.
       ================================================================================================ */
    const heSoLenhSS = Number(det.HeSoQuyDoi) || 1;
    const dsDaiSS = (det && det.daiSizeList) || [];
    const laTachMauSS = dsDaiSS.some(d => String(d.LoaiTach || '').toUpperCase() === 'MAU');
    const heSoTuTachDaiSS = (() => {
      if (!dsDaiSS.length) return 0;
      if (dsDaiSS.some(d => !(Number(d.HeSo) > 0))) return 0;
      return laTachMauSS ? Number(dsDaiSS[0].HeSo) : dsDaiSS.reduce((s, d) => s + Number(d.HeSo), 0);
    })();
    const heSo = heSoTuTachDaiSS > 0 ? heSoTuTachDaiSS : heSoLenhSS;
    const nguonHeSoSS = heSoTuTachDaiSS > 0
      ? (laTachMauSS
          ? `tách MẪU (mỗi mẫu hệ số ${fmtNumber(heSoTuTachDaiSS)})`
          : `tách DẢI SIZE ở Kỹ thuật (${dsDaiSS.map(d => `${d.TenDai} ${fmtNumber(d.HeSo)}`).join(' + ')} = ${fmtNumber(heSoTuTachDaiSS)})`)
      : `Ra lệnh SX (${fmtNumber(heSoLenhSS)})`;
    /* v9.24 (Nguyen): thêm KG + mét ĐÃ XUẤT cho lệnh này vào nhãn, giống ô chọn cây ở Ghi tiến độ Cắt. */
    const nhanApp = (c) => {
      const so = soKgMet(c.KGGiao, c.MetGiao);
      return `${c.MaCay || ''}${c.TenLoaiVai ? ' · ' + c.TenLoaiVai : ''}${c.TenMau ? ' · ' + c.TenMau : ''}`
        + (so ? ` — đã xuất ${so}` : '');
    };
    // v6.01: sổ đang sửa ĐÃ có giật cấp thì bật cột sẵn, không thì để ẩn cho gọn.
    let ssCoGiatCap = (rec.cays || []).some(c => Number(c.SoCaiGiatCap) > 0);
    const dongHtml = (p) => {
      const idx = ++__ssIdx;
      p = p || {};
      return `<tr data-ssrow data-idx="${idx}">
        <td>${searchableSelectHtml('sscay_' + idx, dsCay, 'CayID', nhanApp, p.CayID || '')}</td>
        <td class="col-so"><input class="ss-stt" type="text" value="${escapeHtml(p.SttCay || '')}"></td>
        <td class="col-so"><input class="ss-lop" type="number" min="0" value="${p.SoLuongLop != null ? p.SoLuongLop : ''}"></td>
        ${/* v6.08: hệ số sửa được cho từng cây. v9.42: mặc định của dòng MỚI lấy từ tách dải —
             dòng ĐÃ LƯU giữ nguyên `p.HeSoQuyDoi` (số đã xảy ra, không điền đè). */''}
        <td class="col-so"><input class="ss-heso" type="number" min="0" step="0.001" value="${p.HeSoQuyDoi != null ? p.HeSoQuyDoi : heSo}" title="Mặc định lấy từ ${escapeHtml(nguonHeSoSS)}">
          <div class="ss-heso-canhbao" style="font-size:11px;color:#c0392b;line-height:1.3;"></div></td>
        ${/* v6.01: giật cấp (số CÁI) — cột chỉ hiện khi ô tick "Có cắt giật cấp" đang bật. */''}
        <td class="col-so gc-cell" style="${ssCoGiatCap ? '' : 'display:none;'}"><input class="ss-giatcap" type="number" min="0" value="${p.SoCaiGiatCap != null ? p.SoCaiGiatCap : ''}"></td>
        <td class="col-so"><input class="ss-kgmet" type="number" min="0" step="0.01" value="${p.SoKgMetSuDung != null ? p.SoKgMetSuDung : ''}"></td>
        <td class="col-so"><div class="readonly-fact ss-cai">0</div></td>
        <td class="col-nut">
          <input type="hidden" class="ss-anh" value="${escapeHtml(p.AnhCay || '')}">
          <input type="file" accept="image/*" capture="environment" class="ss-anh-file" style="font-size:11px;max-width:110px;">
          <div class="ss-anh-xem">${p.AnhCay ? `<a href="${escapeHtml(p.AnhCay)}" target="_blank"><img src="${escapeHtml(p.AnhCay)}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;"></a>` : ''}</div>
        </td>
        <td class="col-nut"><button type="button" class="btn small danger ss-xoa" title="Xóa dòng">X</button></td></tr>`;
    };
    const modal = openModal(`
      <h3>Sửa sổ cắt — ${escapeHtml(maDH)}${rec.SttSoCat != null ? ' · STT sổ ' + escapeHtml(String(rec.SttSoCat)) : ''}</h3>
      <p class="empty-hint">Thêm cây vải cắt tiếp vào ĐÚNG sổ này (không tạo sổ mới). Sửa được STT cây, số lớp, KG/mét, ảnh.
        Ngày cắt của sổ: <b>${fmtDate(rec.NgayGhiNhan)}</b>.
        Hệ số mặc định cho cây thêm mới: <b>${fmtNumber(heSo)}</b> — lấy từ ${escapeHtml(nguonHeSoSS)}.</p>
      <div class="form-grid">
        <div class="form-row"><label>STT sổ cắt</label><input type="number" id="ssSttSo" value="${rec.SttSoCat != null ? rec.SttSoCat : ''}"></div>
      </div>
      <label class="chk-item" style="font-weight:normal;margin:4px 0;">
        <input type="checkbox" id="ssGcToggle" ${ssCoGiatCap ? 'checked' : ''}> Có cắt giật cấp (ghi số CÁI — không tính vào số lớp)</label>
      ${/* v8.15: thuộc tính 'data-nostt' BẮT BUỘC — bảng này có cột "STT" RIÊNG (STT của CÂY, ô nhập
         tay '.ss-stt', gửi lên backend là sttCay) không liên quan gì tới hệ thống tự đánh STT
         (themCotStt/common.js, v7.84). Hàm __daCoStt() chỉ dò CHỮ "STT" trong 3 ô <th> đầu để coi bảng
         "đã có sẵn cột STT" - khớp NHẦM với tiêu đề này (cột thứ 2). Từ đó danhLaiStt() ghi số thứ tự
         bằng textContent vào CHÍNH ô <td> chứa input '.ss-stt' -> gán textContent XÓA SẠCH input đó
         (thay bằng chữ số trơn) NGAY LÚC MỞ MODAL, và lại chạy tiếp mỗi khi thêm dòng (observer riêng
         của bộ STT gắn ở __gioTheoDoiStt). Bấm "Lưu" sau đó: r.querySelector('.ss-stt') trả null (input
         đã bị xóa) -> đọc .value của null ném TypeError NGAY TRONG phần đồng bộ của handler async,
         TRƯỚC khối try/catch (chỉ bọc apiPut) -> promise bị reject không ai bắt -> nút Lưu coi như
         "không phản ứng" (đúng lỗi Nguyen báo: "sửa sổ cắt thêm cây xong bấm lưu, đứng im"). Đặt
         'data-nostt' cho themCotSttMotBang bỏ qua HẲN bảng này (kiểm NGAY dòng đầu hàm, trước cả
         __daCoStt) - đúng ý đồ gốc vì bảng này chưa từng cần/dùng tới auto-STT. Đã audit toàn bộ
         codebase (grep <th>STT</th>) - đây là bảng DUY NHẤT có "STT" nằm trong 3 ô đầu mà lại là Ô
         NHẬP LIỆU thay vì số thứ tự thật. */''}
      <div class="lap-wrap"><table class="lap-table" data-nostt>
        <colgroup><col style="width:26%"><col style="width:8%"><col style="width:9%"><col style="width:9%"><col style="width:9%"><col style="width:11%"><col style="width:10%"><col style="width:130px"><col style="width:42px"></colgroup>
        <thead><tr><th>Cây vải (đã xuất cho đơn)</th><th>STT</th><th>SL lớp</th><th>Hệ số</th><th class="gc-cell" style="${ssCoGiatCap ? '' : 'display:none;'}">Giật cấp (cái)</th><th>KG/mét đã dùng</th><th>SL cái</th><th>Ảnh</th><th></th></tr></thead>
        <tbody id="ssRows">${(rec.cays || []).map(dongHtml).join('') || dongHtml(null)}</tbody></table></div>
      <div class="toolbar" style="margin-top:6px;">
        <button type="button" class="btn small secondary" id="ssThem">+ Thêm cây vải</button>
        <span class="empty-hint" style="padding:0;">Tổng SL cái: <b id="ssTongCai">0</b> · Tổng lớp: <b id="ssTongLop">0</b></span>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn secondary" id="ssHuy">Hủy</button>
        <button type="button" class="btn" id="ssLuu">💾 Lưu sổ cắt</button>
      </div>`);

    function tinhLai() {
      let cai = 0, lop = 0;
      modal.querySelectorAll('[data-ssrow]').forEach(r => {
        const l = Number(r.querySelector('.ss-lop').value) || 0;
        // v6.01: SL cái = lớp × hệ số + giật cấp (giật cấp ghi bằng CÁI, không nhân hệ số).
        const oGC = r.querySelector('.ss-giatcap');
        const gc = (ssCoGiatCap && oGC) ? (Number(oGC.value) || 0) : 0;
        // v6.08: hệ số theo ô của DÒNG (sửa được), bỏ trống/≤0 thì dùng hệ số mặc định (v9.42).
        const oHS = r.querySelector('.ss-heso');
        const hs = (oHS && Number(oHS.value) > 0) ? Number(oHS.value) : heSo;
        /* 🔴 v9.42 — cảnh báo lệch, giống hệt form Ghi tiến độ Cắt. Đây là màn dễ sinh lệch NHẤT
           (thêm cây vào một sổ cũ, hệ số của dòng cũ có thể là số của thời trước khi tách dải) mà
           trước v9.42 lại im lặng hoàn toàn. CẢNH BÁO, không chặn — xem khối ghi chú heSoTuTachDaiSS. */
        const oCB = r.querySelector('.ss-heso-canhbao');
        if (oCB) {
          const lech = heSoTuTachDaiSS > 0 && Math.abs(hs - heSoTuTachDaiSS) > 1e-9;
          oCB.textContent = lech
            ? `⚠️ Lệch với ${laTachMauSS ? 'tách mẫu' : 'tách dải size'}: ${fmtNumber(heSoTuTachDaiSS)}. Kiểm lại — nhiều khả năng gõ nhầm.`
            : '';
        }
        lop += l; cai += l * hs + gc;
        r.querySelector('.ss-cai').textContent = fmtNumber(Math.round((l * hs + gc) * 100) / 100);
      });
      modal.querySelector('#ssTongCai').textContent = fmtNumber(Math.round(cai * 100) / 100);
      modal.querySelector('#ssTongLop').textContent = fmtNumber(lop);
    }
    function wireDong(r) {
      if (!r) return;
      wireSearchableSelect('sscay_' + r.dataset.idx, dsCay, 'CayID', nhanApp, tinhLai);
      r.querySelector('.ss-lop').addEventListener('input', tinhLai);
      const oGC2 = r.querySelector('.ss-giatcap');   // v6.01
      if (oGC2) oGC2.addEventListener('input', tinhLai);
      const oHS2 = r.querySelector('.ss-heso');      // v6.08
      if (oHS2) oHS2.addEventListener('input', tinhLai);
      r.querySelector('.ss-xoa').addEventListener('click', () => {
        if (modal.querySelectorAll('[data-ssrow]').length > 1) r.remove(); else r.querySelectorAll('input').forEach(i => { i.value = ''; });
        tinhLai();
      });
      const oF = r.querySelector('.ss-anh-file');
      if (oF) oF.addEventListener('change', async () => {
        const f = oF.files && oF.files[0];
        if (!f) return;
        try {
          const url = await uploadFile(f, 'cat');
          r.querySelector('.ss-anh').value = url;
          r.querySelector('.ss-anh-xem').innerHTML = `<a href="${escapeHtml(url)}" target="_blank"><img src="${escapeHtml(url)}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;"></a>`;
        } catch (err) { toast(err.message, 'error'); }
      });
    }
    modal.querySelectorAll('[data-ssrow]').forEach(wireDong);
    // v6.01: ô tick bật/tắt cột giật cấp (tắt thì xóa số đã gõ để không lưu số đang bị ẩn).
    modal.querySelector('#ssGcToggle').addEventListener('change', (e) => {
      ssCoGiatCap = e.target.checked;
      modal.querySelectorAll('.gc-cell').forEach(el => { el.style.display = ssCoGiatCap ? '' : 'none'; });
      if (!ssCoGiatCap) modal.querySelectorAll('.ss-giatcap').forEach(i => { i.value = ''; });
      tinhLai();
    });
    tinhLai();
    modal.querySelector('#ssThem').addEventListener('click', () => {
      modal.querySelector('#ssRows').insertAdjacentHTML('beforeend', dongHtml(null));
      const moi = modal.querySelector('#ssRows [data-ssrow]:last-child');
      wireDong(moi);
      focusODongCat(moi);
      tinhLai();
    });
    modal.querySelector('#ssHuy').addEventListener('click', closeModal);
    modal.querySelector('#ssLuu').addEventListener('click', async () => {
      const chiTietCay = Array.from(modal.querySelectorAll('[data-ssrow]')).map(r => ({
        cayId: getSearchableValue('sscay_' + r.dataset.idx),
        sttCay: r.querySelector('.ss-stt').value || null,
        soLuongLop: r.querySelector('.ss-lop').value || 0,
        heSoQuyDoi: (r.querySelector('.ss-heso') && r.querySelector('.ss-heso').value) || null,   // v6.08
        soCaiGiatCap: (ssCoGiatCap && r.querySelector('.ss-giatcap')) ? (r.querySelector('.ss-giatcap').value || null) : null,   // v6.01
        kgMetSuDung: r.querySelector('.ss-kgmet').value || null,
        anhCay: r.querySelector('.ss-anh').value || null
      })).filter(c => c.cayId && Number(c.soLuongLop) > 0);
      if (!chiTietCay.length) { toast('Sổ cắt phải có ít nhất 1 cây vải với số lớp > 0.', 'error'); return; }
      const idTrung = chiTietCay.map(c => String(c.cayId)).filter((v, i, a) => a.indexOf(v) !== i);
      if (idTrung.length) { toast('Có cây vải bị chọn TRÙNG trong sổ cắt — mỗi cây chỉ 1 dòng.', 'error'); return; }
      try {
        await apiPut(`/api/qlsx/orders/${encodeURIComponent(maDH)}/socat/${rec.TienDoID}`, {
          chiTietCay, sttSoCat: modal.querySelector('#ssSttSo').value || null
        });
        closeModal();
        toast('Đã lưu sổ cắt.', 'success');
        if (onDone) onDone();
      } catch (err) { toast(err.message, 'error'); }
    });
  }
  // Con trỏ nhảy vào ô đầu dòng mới (bản sao gọn của focusODauDong bên kho vải).
  function focusODongCat(row) {
    if (!row) return;
    setTimeout(() => {
      const el = row.querySelector('.ss-input, input:not([type=hidden]):not([readonly])');
      if (el) { el.focus(); try { el.select(); } catch (e) { } }
    }, 30);
  }

  // v5.54: "Bổ sung sơ đồ" — chọn đơn để vào THẲNG công đoạn Kỹ thuật ghi/bổ sung sơ đồ rồi Gửi để chạy tiếp luồng.
  async function renderBoSungSoDo(perm) {
    const body = document.getElementById('qBody');
    const rows = (await apiGet('/api/qlsx/orders-quakythuat')).data || [];   // v5.55: chỉ lệnh đã qua KT, không lọc theo công đoạn user
    body.innerHTML = `
      <h3 style="margin-top:0;">Bổ sung sơ đồ (lệnh đã qua công đoạn Kỹ thuật)</h3>
      <p class="empty-hint">Danh sách các lệnh SX ĐÃ ghi tiến độ công đoạn Kỹ thuật. Chọn đơn để vào lại Kỹ thuật thêm sơ đồ (vd vải về đợt sau); lưu sơ đồ + bấm Gửi — đơn vẫn giữ/đi tiếp các công đoạn sau.</p>
      <table><thead><tr><th>Mã ĐH</th><th>Tên SP</th><th>Mã Rập</th><th>Công đoạn hiện tại</th><th>Số sơ đồ</th><th style="width:170px">Thao tác</th></tr></thead>
      <tbody>${rows.map(o => `<tr><td>${escapeHtml(o.MaDH)}</td><td>${escapeHtml(o.TenSanPham || '')}</td><td>${escapeHtml(o.MaRap || '')}</td><td>${escapeHtml(o.TenCongDoan || '')}</td><td style="text-align:center;">${o.SoSoDo != null ? o.SoSoDo : ''}</td>
        <td><button class="btn small secondary act-bssd" data-madh="${escapeHtml(o.MaDH)}">Bổ sung sơ đồ</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty-hint">Chưa có lệnh nào qua công đoạn Kỹ thuật</td></tr>'}</tbody></table>`;
    themOTimTuDong(body);   // v9.05: ô tìm Mã ĐH / Tên SP / Mã rập / Công đoạn hiện tại
    body.querySelectorAll('.act-bssd').forEach(b => b.addEventListener('click', () => openProgressForm(b.dataset.madh, perm, 'KT')));
  }
  async function openProgressForm(maDH, perm, jumpStageCode) {
    // v5.18 (muc 1.2.2): bo goi /vaicay-kho-loc ("cay con ton kho dung loai vai/mau don hang" - nguon du
    // lieu CU cua "Giao vai", da bi go khoi man hinh nay) - cay vai cho cong doan Cat gio lay THANG tu
    // detail.giaoVai (nay la Phieu xuat kho vai THAT, xem getVaiCayDaXuatChoDon() o qlsx.js), khong con
    // can goi rieng API nay nua.
    const [detail, congDoanMayList, phanCongMayRaw, hangMucGiaCongList, dongiaCongDoanMayList, phanCongLaDGRaw] = await Promise.all([
      apiGet('/api/qlsx/orders/' + maDH).then(r => r.data),
      apiGet(`/api/qlsx/orders/${maDH}/congdoanmay`).then(r => r.data),
      // v5.5: lich su "Giao viec noi bo" da ghi nhan truoc do (xem khoi Admin sua o cong doan May) -
      // truoc day form nay chi GHI, khong doc lai duoc gi da giao.
      apiGet(`/api/qlsx/orders/${maDH}/phancongmay`).then(r => r.data).catch(() => []),
      // v5.24 (muc 1.1.1): danh sach "Hạng mục gia công" CHO DON HANG nay (ISNULL override tren gia mac
      // dinh, DaChon danh dau dong da luu rieng cho don - xem GET /orders/:maDH/hangmucgiacong trong
      // qlsx.js) - mirror dung cach congDoanMayList/congDoanMayDaChon o tren.
      apiGet(`/api/qlsx/orders/${maDH}/hangmucgiacong`).then(r => r.data).catch(() => []),
      // v5.34c (muc 6): "Đơn giá công đoạn may" MOI cua don hang (Tai lieu may) -> nguon cong doan cho May giao viec.
      apiGet(`/api/qlsx/orders/${maDH}/dongiacongdoanmay`).then(r => r.data).catch(() => []),
      // v5.38: giao việc LA/DG đã ghi (theo màu) - để hiện "đã giao".
      apiGet(`/api/qlsx/orders/${maDH}/phancongladonggoi`).then(r => r.data).catch(() => [])
    ]);
    // v5.18 (muc 1.2.1/1.2.2): bo 2 cong doan "Chỉ định phụ kiện" (PK) va "Giao vải" (GV) khoi luong Ghi
    // nhan tien do - 2 ma nay KHONG con la diem dung tren duong di cua don hang MOI (xem tinhNextStage()
    // trong qlsx.js, luon bo qua khi tinh cong doan ke tiep) nen cung khong con duoc hien trong o chon
    // Cong doan o day - loc ngay tu day de dropdown (#pCongDoanSelect), stageById/stageCodeOf va
    // renderStageFields() ben duoi deu nhat quan (khong con nhanh 'GV'/'PK' nao ca).
    // v5.22 (muc 1.2, yeu cau "Nếu ở công đoạn Kỹ thuật chỉ chọn Giao gia công thì sẽ không hiện lệnh
    // sản xuất trong ghi nhận tiến độ Công đoạn May"): backend tinhNextStage() da tu dong BO QUA "May"
    // khi giaCongNgoai (khong doi, tu v5.0) nen don GiaCong KHONG BAO GIO thuc su dung o cong doan nay -
    // an them "May" khoi CHINH o chon o day (khong chi dua vao auto-skip) de khong ai co the CHON THU
    // CONG "May" cho 1 don GiaCong tu dropdown nay.
    // v5.24: doi tu 1 dieu kien KenhSanXuat (don gia tri) sang 2 co doc lap DaGiaoNhaLam/DaGiaoGiaCong -
    // dung Y HET dieu kien "chiGiaCongNgoai" ben backend (tinhNextStage() trong qlsx.js): chi bo qua May
    // khi CHI gia cong ngoai (khong co phan Nha Lam nao). Don CU chua tung mo lai 'GC' tu sau nang cap se
    // co ca 2 co = false truoc khi backfill - fallback ve suy luan cu tu NhaGiaCongID/LaNoiBoNhaGiaCong
    // (dong nhat voi migration_v524.sql).
    /* v10.68: kênh 3 "Giao gia công đóng gói" cũng là hàng THUÊ NGOÀI nên dùng chung công đoạn 'NGC'
       và cùng bỏ 'May' khi không có phần Nhà Làm — gộp bằng OR đúng như biến coGiaCongNgoai bên backend
       (tinhNextStage trong qlsx.js). Đây là chỗ DUY NHẤT hai kênh dùng chung; cờ của kênh 2
       (DaGiaoGiaCong) không bị đụng tới. */
    const coGiaCongNgoaiFE = !!detail.DaGiaoGiaCong || !!detail.DaGiaoGiaCongDongGoi;
    const giaCongNgoaiFE = (detail.DaGiaoNhaLam || coGiaCongNgoaiFE)
      ? (coGiaCongNgoaiFE && !detail.DaGiaoNhaLam)
      : (detail.NhaGiaCongID != null && detail.LaNoiBoNhaGiaCong === false);
    /* v10.68: đơn đi DUY NHẤT kênh 3 ⇒ QC và Đóng gói không còn trên đường đi của nó (backend
       tinhNextStage() đã bỏ qua) ⇒ ẩn luôn khỏi ô chọn Công đoạn để không ai chọn tay được. Y HỆT cách
       v5.22 đã làm cho "May". Người có quyền Sửa/Xoá lệnh (hoặc admin) vẫn thấy.
       🔴 Phải Y HỆT điều kiện chiGiaCongDongGoi bên backend: có tích kèm kênh 1 hoặc kênh 2 thì KHÔNG
       ẩn — hai kênh đó giữ nguyên QC + Đóng gói của chúng. */
    const chiDongGoiFE = !!detail.DaGiaoGiaCongDongGoi && !detail.DaGiaoNhaLam && !detail.DaGiaoGiaCong;
    // v5.26 (phan hoi truc tiep qua AskUserQuestion: "Luôn hiện MAY đối với quyền sửa, xóa, admin. Không
    // hiện lệnh sản xuất ở công đoạn may nếu ở công đoạn Giao gia công không tích vào Giao nhà làm"):
    // nguoi co quyen Sua/Xoa lenh san xuat (hoac admin) duoc quyen VAN thay "May" trong dropdown ke ca voi
    // don CHI gia cong ngoai (de xu ly ngoai le/sua nham thu cong) - nguoi chi co quyen Ghi tien do
    // ('tiendo', khong co 'orders'.canEdit/canDelete) van bi an nhu cu (hanh vi goc, khong doi).
    const canOverrideMayHide = !!(currentUser && currentUser.isAdmin) || !!(perm && (perm.canEdit || perm.canDelete));
    // v5.30: cong doan "Nhan gia cong" (NGC) CHI hien voi don co giao gia cong (detail.DaGiaoGiaCong) -
    // an voi don khong gia cong (tru nguoi co quyen sua/xoa/admin, giong ngoai le MAY).
    // v5.31: an cong doan GNGC/NNGC cu (Giao/Nhận nhà gia công - da thay bang GC/NGC) khoi dropdown, loc
    // ca theo MaCongDoan lan TenCongDoan de chac chan (ban ghi cu trong DB co the thieu MaCongDoan).
    // v5.33 (muc 3): CHI hien cong doan user duoc phan cong (UserCongDoan -> currentUser.congDoanIds).
    // Rong/khong gan = xem HET (dong nhat backend loc don hang + canUpdateStage). Admin xem het.
    const myStageIds = Array.isArray(currentUser.congDoanIds) ? currentUser.congDoanIds : [];
    const seeAllStages = currentUser.isAdmin || !myStageIds.length;
    // v8.33 (Nguyen: "bỏ công đoạn là, nhặt chỉ ra khỏi luồng lệnh sản xuất. không hiện trong ghi nhận
    // tiến độ"): ẩn 'NCH' (Nhặt chỉ — đã gộp vào May từ v8.30) và 'LA' (Là — bỏ khỏi luồng từ v8.33)
    // khỏi CHÍNH ô chọn Công đoạn, đúng cách đã làm cho 'GV'/'PK' ở trên: backend tinhNextStage() đã bỏ
    // qua 2 mã này (MA_CONG_DOAN_BO_QUA) nên đơn MỚI không bao giờ dừng ở đó — ẩn thêm ở đây để không ai
    // chọn tay được. Luồng còn lại: ... May → QC → Đóng gói → Kho nhập.
    // ⚠️ Đơn CŨ đang đứng sẵn ở 'LA'/'NCH' lúc deploy: KHÔNG kẹt vĩnh viễn — chọn thẳng công đoạn SAU đó
    // (QC/Đóng gói) rồi Gửi là con trỏ tự tiến (xem khối "advanced" trong POST /orders/:maDH/tiendo),
    // không cần migration dời CongDoanHienTaiID.
    /* v8.50 — SỬA LỖI: dòng "Nhặt chỉ" trong CSDL có MaCongDoan = **'nhatchi'**, không phải 'NCH'
       (Nguyen xác nhận bằng dữ liệu thật 2026-09-26). Nên điều kiện `MaCongDoan !== 'NCH'` viết ở
       v8.33 chưa bao giờ ẩn được nó — công đoạn vẫn hiện trong ô chọn, và backend cũng vẫn chuyển
       sang nó (xem laCongDoanBoQua() trong routes/qlsx.js).
       Nay lọc thêm theo TÊN đã chuẩn hóa, đúng cách v5.31 đã làm cho 'Giao/Nhận nhà gia công' ngay
       bên dưới. Chỉ liệt kê tên của 2 công đoạn Nguyen đã nói rõ là bỏ — KHÔNG đoán tên GV/PK/HT. */
    const tenBoQua = ['nhặt chỉ', 'là'];
    const laTenBoQua = (s) => tenBoQua.indexOf(String(s.TenCongDoan || '').trim().toLowerCase()) !== -1;
    const stages = dm.congDoan.filter(s => !laTenBoQua(s)
      && s.MaCongDoan !== 'GV' && s.MaCongDoan !== 'PK'
      && s.MaCongDoan !== 'NCH' && s.MaCongDoan !== 'LA'
      && s.MaCongDoan !== 'GNGC' && s.MaCongDoan !== 'NNGC'
      && s.MaCongDoan !== 'GNIT' && s.MaCongDoan !== 'NNIT'   // v5.33: an in theu cu (trung GIT/NIT moi)
      && s.TenCongDoan !== 'Giao nhà gia công' && s.TenCongDoan !== 'Nhận nhà gia công'
      && s.TenCongDoan !== 'Giao nhà in thêu' && s.TenCongDoan !== 'Nhận nhà in thêu'
      && !(giaCongNgoaiFE && !canOverrideMayHide && s.MaCongDoan === 'MAY')
      && !(!coGiaCongNgoaiFE && !canOverrideMayHide && s.MaCongDoan === 'NGC')
      && !(chiDongGoiFE && !canOverrideMayHide && (s.MaCongDoan === 'QC' || s.MaCongDoan === 'DG'))   // v10.68
      && !((s.MaCongDoan === 'GIT' || s.MaCongDoan === 'NIT') && !detail.CoInTheu)   // v5.33: don khong in theu -> an GIT/NIT
      && (seeAllStages || myStageIds.indexOf(s.StageID) !== -1));
    const chinhColors = (detail.chiTietVai || []).filter(ct => ct.Kieu === 'Chính');
    // v5.27.1 (Option 4): danh sach mau cho theo doi tien do May/Kho nhap lay tu KET QUA CAT
    // (detail.catMauList = [{MauSacID, TenMau, SoLuong}]) - KHONG tu Cau truc vai (mau o Ra lenh SX gio
    // go tu do CHI THAM KHAO). Nho vay MauSacID luon that (tu cay vai da cat), khong loi NOT NULL.
    const catMauList = detail.catMauList || [];
    /* 🔴 v10.85: lệnh KHÔNG cắt ở nhà thì `catMauList` ở trên KHÔNG phải sổ cắt — máy chủ đã thay
       bằng danh sách màu KHAI TAY (Tem nhãn › Thông tin sản phẩm), mọi con số đo-từ-cắt là 0.
       Vì vậy mọi ô "SL từ Cắt" / "Còn lại" phải hiện "—", KHÔNG hiện số 0: số 0 đọc như *"đã đo và
       bằng 0"*, còn "—" đọc đúng là *"không có mốc"*. Máy chủ cũng đã bỏ chặn trần cho lệnh này
       (xem lenhCatONha trong routes/qlsx.js) nên hai bên nói cùng một chuyện. */
    const mauTuKhaiTay = String(detail.nguonMauTienDo || '') === 'khaitay';
    /* v11.00: lệnh GIAO GIA CÔNG ĐÓNG GÓI thì luật đọc từ cờ đóng gói, tích lại 'Cắt ở nhà' cũng
       không đổi được — câu khuyên ở băng dưới phải khác, kẻo chỉ người dùng đi làm một việc vô ích. */
    const khongCatViDongGoi = Number(detail.khongCatONhaViDongGoi) === 1;
    const oMocHtml = (v) => mauTuKhaiTay ? '<span style="color:#8a8a8a;" title="Lệnh không cắt ở nhà — không có sổ cắt để đối chiếu">—</span>' : fmtNumber(v);
    const nhanVienCat = (dm.nhanVien || []).filter(nv => nv.TenBoPhan === 'Cắt');
    const nhanVienMay = (dm.nhanVien || []).filter(nv => nv.TenBoPhan === 'May');
    const slCatTheoMau = detail.slCatTheoMau || {};
    // v5.7: tinh lai TONG SL cat CHI theo mau CHINH (khong gom phoi) ngay tai frontend tu slCatTheoMau
    // (da dung san theo tung MauSacID chinh, xem mauQtyRowsHtml() ben duoi) - fix loi thuc te "Tổng SL
    // cắt (đã quy đổi) chỉ nên sum màu chính, không sum phối": truoc day dung thang detail.slCatTong (1
    // con so tong o backend, cong don CA mau phoi vi mau phoi cung hop le di qua chuoi Giao vai -> Cat
    // ma khong bi loc theo Kieu o bat ky buoc nao). Tinh lai o day (thay vi sua truy van backend) tai
    // dung du lieu CHINH XAC theo tung mau da co san, khong dong cham logic tinh slCatTheoMau o server.
    const slCatTongChinh = catMauList.reduce((sum, ct) => sum + Number(ct.SoLuong || 0), 0);
    /* v8.71: backend nay loc vai phoi o MUC CAY (PhieuXuatVaiChiTiet.KieuVai), nen con so tren da
       KHONG con gom vai phoi. Cay nao khong co dong phieu xuat nao cua don (cap vai tay) thi VAN
       duoc tinh — bao thu, tranh lam mat hang that — nhung phai noi ra, khong thi con so cao hon
       su that ma khong ai biet. */
    const soCayChuaRoKieu = Number(detail.soCayChuaRoKieu) || 0;
    const canhBaoCayChuaRo = soCayChuaRoKieu > 0
      ? `<div class="empty-hint" style="text-align:left;color:#b06000;margin-top:2px;">⚠️ Có <b>${fmtNumber(soCayChuaRoKieu)}</b> cây vải trong sổ cắt chưa có dòng Phiếu xuất kho vải của lệnh này, nên chưa biết là vải <b>chính hay phối</b> — hệ thống <b>vẫn cộng</b> vào số trên. Nếu đó là vải phối thì số này đang cao hơn thực tế; khai Kiểu trên phiếu xuất vải để hết cảnh báo.</div>`
      : '';
    const theKho = detail.theKho || { DonViCoBan: 'Cái', DonViQuyDoi: 'Ri', LoaiRi: 1 };
    // v5.13 (muc 1.2.2.2): He so quy doi (Cai/Ri) gio KHAI BAO 1 LAN DUY NHAT tren don hang (Ra lenh
    // san xuat, DonHangSanXuat.HeSoQuyDoi) - dung CHUNG cho MOI cay vai o cong doan Cat, thay vi nhap
    // lai tung dong (xem catPickRowHtml()/wireCatPickRow() ben duoi, da bo o nhap ".cat-heso").
    const heSoQuyDoiDonHang = Number(detail.HeSoQuyDoi) || 1;
    /* ================================================================================================
       v9.42 — HỆ SỐ MẶC ĐỊNH CỦA CÂY Ở SỔ CẮT LẤY TỪ TÁCH DẢI (Nguyen 2026-11-10)
       ------------------------------------------------------------------------------------------------
       Nguyen: *"hoặc sẽ tự lấy tổng hệ số từ tách dải size ở kỹ thuật sang, công đoạn cắt không phải
       điền"*. Làm NỬA đó — điền sẵn — nhưng KHÔNG khóa ô.

       🔴 VÌ SAO KHÔNG KHÓA: tách dải là KẾ HOẠCH, sổ cắt là CÁI ĐÃ XẢY RA. Chiều "hệ số thật nằm ở sổ
       cắt" là kết luận sau BA lần sai (v8.31, v8.48, v8.52) — xem
       reference_qlnoibo_ri_bang_so_lop_he_so_la_cai_moi_ri. Khóa ô đi thì khi ri thật khác kế hoạch
       (hết vải một size, bàn lẻ) không còn chỗ nào khai đúng, và sai đó chảy thẳng vào LƯƠNG CẮT và
       GIÁ THÀNH mà không ai thấy. Hệ số để theo TỪNG CÂY cũng là cố ý (v6.08) vì các bàn có thể ra ri
       khác nhau — hệ thống đã có cờ `HeSoCatLech` để xử lý ca đó.

       Nguyen nói ở xưởng ri LUÔN đủ theo kế hoạch ⇒ ô này gần như không bao giờ phải sửa, và mỗi lần
       cảnh báo lệch bật lên thì gần như chắc chắn là GÕ NHẦM. Câu cảnh báo viết theo đúng nghĩa đó.

       Lấy số nào:
         · tách DẢI SIZE  → TỔNG hệ số các dải (6 + 5 = 11): một lớp cắt ra cả ri gồm mọi dải.
         · tách MẪU       → hệ số của một mẫu (các mẫu dùng CHUNG một dải size nên bằng nhau, KHÔNG cộng).
         · không tách     → hệ số khai ở Ra lệnh SX, y như trước v9.42.
       ================================================================================================ */
    const dsDaiCuaLenh = (detail && detail.daiSizeList) || [];
    const laTachMauLenh = dsDaiCuaLenh.some(d => String(d.LoaiTach || '').toUpperCase() === 'MAU');
    const heSoTuTachDai = (() => {
      if (!dsDaiCuaLenh.length) return 0;
      if (dsDaiCuaLenh.some(d => !(Number(d.HeSo) > 0))) return 0;   // khuyết: không đoán
      return laTachMauLenh
        ? Number(dsDaiCuaLenh[0].HeSo)
        : dsDaiCuaLenh.reduce((s, d) => s + Number(d.HeSo), 0);
    })();
    const heSoMacDinhCay = heSoTuTachDai > 0 ? heSoTuTachDai : heSoQuyDoiDonHang;
    const nguonHeSoMacDinh = heSoTuTachDai > 0
      ? (laTachMauLenh
          ? `tách MẪU ở công đoạn Cắt (mỗi mẫu hệ số ${fmtNumber(heSoTuTachDai)}, các mẫu dùng chung một dải size)`
          : `tách DẢI SIZE ở công đoạn Kỹ thuật (${dsDaiCuaLenh.map(d => `${d.TenDai} ${fmtNumber(d.HeSo)}`).join(' + ')} = ${fmtNumber(heSoTuTachDai)})`)
      /* 🔴 v9.88: ô "Hệ số quy đổi" ở Chỉ định SX nay BẮT BUỘC và khác 1, nên nhánh này không còn điền
         sẵn số 1 vô nghĩa mà điền một con số TRÔNG NHƯ ĐÚNG. Hai số đó chỉ TRÙNG NHAU khi 1 lớp cắt ra
         đúng 1 ri. Lệnh nào 1 lớp ra nhiều ri (bàn hệ số 10, dải 5 size ⇒ 2 ri/lớp) thì số ở đây PHẢI
         sửa — đây là bẫy CÁI/LỚP ≠ CÁI/RI, nói thẳng ra trên tooltip thay vì để người cắt bấm qua. */
      : `Chỉ định SX — số cái/1 ri (${fmtNumber(heSoQuyDoiDonHang)}); ô này là số CÁI 1 LỚP cắt ra, chỉ bằng nhau khi 1 lớp = 1 ri`;
    // v5.2: state co the thay doi TRONG luc modal dang mo (them/xoa Giao vai, Phu kien) - dung mang
    // rieng thay vi doc thang tu detail de refresh tai cho khong can dong modal.
    /* v9.24: GOM THEO CÂY. Một cây xuất cho lệnh qua NHIỀU phiếu thì trước đây dropdown hiện mấy
       dòng trùng mã cây, chỉ khác ngày — người cắt chọn CÂY chứ không chọn phiếu (và catAvailListFor
       ẩn cả cây sau khi chọn), nên mấy dòng kia chỉ là nhiễu. Gom lại còn một dòng, KG/mét CỘNG DỒN
       = đúng phần đã cấp cho lệnh, khớp số của màn Sửa sổ cắt (gomCayDaXuat dùng chung). */
    let giaoVaiList = gomCayDaXuat(detail.giaoVai);
    // v5.14: "Chỉ định NPL" (phụ kiện) đã tách khỏi màn hình này - xem module.tailieukythuat.js (dùng
    // chung 3 API /orders/:maDH/phukien như cũ, chỉ chuyển UI, không đụng chạm state máy công đoạn).
    // v5.13 (muc 1.2.1.1/1.2.1.2): cung 1 pattern list-rieng-luu-ngay nhu giaoVaiList o tren -
    // xem renderSoDoBox()/renderNhaGiaCongChiTietBox() ben duoi.
    let soDoList = detail.soDoList || [];
    let nhaGiaCongChiTietList = detail.nhaGiaCongChiTiet || [];
    let inTheList = [];          // v5.32: nha in theu da giao cho don (nap qua GET /orders/:maDH/inthe khi vao cong doan GIT/NIT)
    let inTheAddIdx = 0;
    // v5.5: "cong doan may DA CHON" nay la 1 danh sach THEM/XOA duoc (tim theo ky tu bat ky) ngay tai
    // form Ky thuat, thay cho checklist hien HET tat ca danh muc (yeu cau v5.5). State rieng vi nguoi
    // dung co the them/xoa TRONG luc modal dang mo, chua luu xuong server cho toi khi bam "Gui".
    // v5.34c (Giai doan C, muc 6): nguon cong doan May = "Đơn giá công đoạn may" MOI (Tai lieu may), thay cho
    // DonHangCongDoanMay (KT). Map ve shape cu {TenCongDoan/DonGia/HeSo} + DgmID (dinh danh dong bang moi).
    let congDoanMayDaChon = (dongiaCongDoanMayList || []).map(r => ({ DgmID: r.ID, CongDoanMayID: null, TenCongDoan: r.TenCongDoan, MaCongDoan: '', DonGia: r.ThanhTien, HeSo: 1 }));
    let phanCongMayList = phanCongMayRaw || [];
    // v5.38: LA (là) / DG (đóng gói) giao việc theo MÀU (bảng riêng PhanCongLaDongGoi). phanCongLaDGList = đã ghi;
    // laDgByMau = state đang nhập theo MauSacID; nhanVienAll = mọi nhân viên (bộ phận Là/Đóng gói).
    let phanCongLaDGList = phanCongLaDGRaw || [];
    let laDgByMau = {};
    let laDgIdx = 0;
    const nhanVienAll = dm.nhanVien || [];
    // v5.24 (muc 1.1.1, "thêm trường đơn giá Giao gia công. Thêm nhiều dòng đơn giá"): state THEM/XOA
    // duoc ngay tai Ky thuat, mirror dung congDoanMayDaChon o tren - xem hangMucGiaCongChonHtml() duoi.
    let hangMucGiaCongDaChon = hangMucGiaCongList.filter(c => c.DaChon);

    const html = `
      <h3>Ghi nhận tiến độ — ${escapeHtml(maDH)}</h3>
      <form id="pForm">
        <div class="form-grid">
          <div class="form-row"><label>Công đoạn *</label>
            <select name="congDoan" id="pCongDoanSelect" required>${stages.map(s => `<option value="${s.StageID}" ${s.StageID === detail.CongDoanHienTaiID ? 'selected' : ''}>${escapeHtml(s.TenCongDoan)}</option>`).join('')}</select>
          </div>
          <div class="form-row"><label>Ngày ghi nhận *</label><input type="date" name="ngayGhiNhan" value="${homNayISO()}" required></div>
        </div>
        ${/* 🔴 v9.26 — KHUNG DẢI SIZE / MẪU RA NGOÀI #pStageFields.
             Nguyen 2026-11-06: *"tách dải size, tách mầu sau khi lưu sổ cắt mới có, nhưng khi lưu
             hết bàn cắt công đoạn cắt không hiện ra nữa"*. Trước đây khung chỉ được vẽ trong NHÁNH
             CẮT của renderStageFields — cắt xong, lệnh tự chuyển sang May/QC, form mở ra ở công
             đoạn hiện tại nên khung biến mất; muốn tách mẫu phải tự biết đường chọn ngược về Cắt.
             Mà tách MẪU lại là việc làm SAU khi cắt xong (tách từ khâu in) — đúng lúc cần nhất thì
             không thấy nút.
             Dải size/mẫu là thuộc tính của LỆNH, không của công đoạn (chính Nguyen đã nói ở v9.12:
             "các trường thông tin ở lệnh SX không gắn liền với công đoạn nào"). Đặt ở đây thì:
               · hiện ở MỌI công đoạn, không phải đi đường vòng;
               · nằm NGOÀI #pStageFields nên renderStageFields vẽ lại bao nhiêu lần cũng không xóa
                 mất — dẹp luôn cả họ lỗi "khung dải size biến mất" (v8.79 → v9.13).
             🔴 v9.33 (Nguyen đổi ý CÙNG NGÀY 2026-11-06: "chức năng tách dải size tách mẫu CHỈ
             hiển thị ở công đoạn cắt... để tách TRƯỚC khi trải vì hệ số đã biết rồi") — gạch ý
             đầu: host vẫn nằm đúng chỗ này (giữ nguyên cách chống innerHTML async), nhưng NỘI DUNG
             chỉ đổ vào khi công đoạn đang chọn là CẮT. Xem capNhatKhungDaiSize(). */''}
        <div id="daiSizeHost"></div>
        <div id="pStageFields"></div>
        <div class="form-row"><label>Ghi chú</label><textarea name="ghiChu" rows="2"></textarea></div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Gửi</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);

    // ---- Cac mau HTML dung chung ----
    /* ================================================================================================
       v8.34 — CỘT ĐỐI CHIẾU "CÔNG ĐOẠN TRƯỚC".
       Yêu cầu: "những công đoạn sau hiện thêm cột số lượng nhập của công đoạn trước và cột số lượng
       từ cắt" — để người ghi tiến độ phát hiện lệch/hụt ngay lúc nhập, không phải mở báo cáo khác.

       "Công đoạn trước" = công đoạn LIỀN TRƯỚC CÓ GHI SL THEO MÀU và THỰC SỰ nằm trong luồng của
       ĐÚNG đơn này. Giao gia công (GC) / Nhận gia công (NGC) KHÔNG ghi SL theo màu (chỉ ghi SL
       giao/nhận theo từng nhà gia công) nên không bao giờ là nguồn đối chiếu.

       Ngoại lệ theo đơn: đơn CHỈ gia công ngoài thì "May" bị bỏ qua khỏi luồng (xem tinhNextStage()
       backend + giaCongNgoaiFE ngay phía trên) - khi đó QC đối chiếu thẳng với SỔ CẮT, đúng yêu cầu
       Nguyen: "nếu Giao/nhận gia công thì phần QC sẽ phải nhập số lượng từng mầu và hiện số sổ cắt
       để đối chiếu".

       Khi "công đoạn trước" chính là Cắt thì GỘP còn MỘT cột (không hiện 2 cột giống hệt nhau).
       Công đoạn trước chưa ghi lần nào -> hiện "chưa ghi", KHÔNG lùi tiếp về công đoạn xa hơn (để
       nhãn cột luôn nói đúng tên công đoạn đang so, không đổi tùy đơn).
       ================================================================================================ */
    const slTheoMauCongDoan = detail.slTheoMauCongDoan || {};
    const MA_CONG_DOAN_TRUOC = { MAY: 'CAT', QC: 'MAY', DG: 'QC', KN: 'DG' };
    function maCongDoanTruoc(stageCode) {
      if (stageCode === 'QC' && giaCongNgoaiFE) return 'CAT';   // đơn chỉ gia công ngoài: May không nằm trong luồng
      return MA_CONG_DOAN_TRUOC[stageCode] || null;
    }
    function coCotCongDoanTruoc(stageCode) {
      const ma = maCongDoanTruoc(stageCode);
      return !!ma && ma !== 'CAT';                              // trùng cột Cắt thì không hiện thành 2 cột
    }
    function tenCongDoanTheoMa(ma) {
      const s = (dm.congDoan || []).find(x => x.MaCongDoan === ma);
      return s && s.TenCongDoan ? s.TenCongDoan : ma;
    }
    /* ================================================================================================
       v8.74 — CÔNG ĐOẠN GHI NHIỀU ĐỢT (CỘNG DỒN): Kho nhập (v7.56) + QC, Đóng gói (v8.74).
       Phải KHỚP với CHE_DO_CONG_DON ở backend/routes/qlsx.js — hai nơi lệch nhau thì form hiện cột
       "Còn lại" mà backend lại không giữ lệnh ở công đoạn, hoặc ngược lại.
       ================================================================================================ */
    const CONG_DOAN_CONG_DON = ['KN', 'QC', 'DG'];
    const laCongDoanCongDon = (ma) => CONG_DOAN_CONG_DON.indexOf(ma) !== -1;
    /* v10.74: lệnh này có Đơn vị tính = "Bộ" không. So khớp bỏ hoa/thường + khoảng trắng thừa, ĐÚNG
       cách backend so (tinhGiaThanh, khoaDV) — hai bên lệch luật là màn hình tách dòng mà tiền không
       tách, hoặc ngược lại. Lệnh cũ chưa khai ⇒ false ⇒ QC y như trước. */
    const laLenhBo = () => String(detail.DonViTinh || '').trim().toLowerCase() === TEN_DVT_BO;

    /* Hai ô "Đã ghi (lũy kế)" + "Còn lại" cho công đoạn ghi nhiều đợt. Trả chuỗi RỖNG cho công đoạn
       không cộng dồn — nơi gọi phải cộng `soOLuyKe(stageCode)` vào grid-template-columns.
       ⚠️ Dùng CHÍNH daNhapCuaDong()/slCatCuaDong() — cùng nguồn với mọi con số khác trên form, nên
       "đã ghi" ở đây luôn khớp số backend đang cộng. Đừng tự cộng lại từ ô nhập. */
    function soOLuyKe(stageCode) { return laCongDoanCongDon(stageCode) && stageCode !== 'KN' ? 2 : 0; }
    function oLuyKeHtml(stageCode, ct, dai) {
      if (!soOLuyKe(stageCode)) return '';
      /* v9.23: kiểu MẪU thì hai ô này là số CHUNG của cả màu (xem slCatCuaMau) — nhãn phải nói ra,
         kẻo mỗi mẫu đều thấy "còn 54" rồi cả hai cùng ghi bù. */
      const daGhi = laTachMau ? daGhiCuaMau(stageCode, ct) : daNhapCuaDong(stageCode, ct, dai);
      const con = conLaiCuaDong(stageCode, ct, dai);
      return `<div class="form-row"><label>Đã ghi (lũy kế)${nhanChungMau}</label><div class="readonly-fact">${fmtNumber(daGhi)}</div></div>
        <div class="form-row"><label>Còn lại${nhanChungMau}</label><div class="readonly-fact" style="color:${con > 0 ? '#c0392b' : '#137333'};font-weight:600;">${fmtNumber(con)}</div></div>`;
    }

    /* ================================================================================================
       v8.74 — KHỐI "Đã hoàn thành" + "Các đợt đã ghi", dùng chung cho QC và Đóng gói.
       Kho nhập có khối riêng từ v7.57 (nằm trong nhánh 'KN', tự dựng inline) — KHÔNG gộp vào đây để
       không phải sửa một nhánh đang chạy ổn; hai nơi chỉ cần CÙNG TÊN TRƯỜNG payload là đủ.

       ⚠️ name="ketThucKhoNhap" GIỮ NGUYÊN cho cả ba công đoạn — backend đọc đúng một tên trường này
       (xem `ketThucKhoNhap` trong POST /tiendo). Đổi tên theo công đoạn là phải sửa backend thêm một
       nhánh, không được gì.
       ================================================================================================ */
    function khoiKetThucDotHtml(ma) {
      const ten = ma === 'QC' ? 'QC' : 'Đóng gói';
      return `<div class="form-row" style="margin-top:8px;">
          <label style="display:flex;gap:6px;align-items:center;">
            <input type="checkbox" id="knKetThuc" name="ketThucKhoNhap">
            <b>Đã hoàn thành</b> — chuyển tiếp công đoạn dù chưa đủ số sổ cắt
          </label>
          <div class="empty-hint" id="knKetThucGoiY" style="margin-top:2px;"></div>
        </div>
        <div id="dotDaGhi" data-ten="${escapeHtml(ten)}"></div>`;
    }
    /* ============================================================================================
       🔴 v10.08 — CHẶN HẲN (Nguyen 24/11: *"Thêm điều kiện các công đoạn sau công đoạn cắt không
       được nhập quá số lượng tổng sổ cắt của bàn đó"*).

       Trước đây là CẢNH BÁO: v8.74 chốt Q3 "cảnh báo thôi, vì ghi bù / hàng làm thêm là có thật" —
       `confirm('… Vẫn ghi?')`, bấm OK là số vượt vào thẳng CSDL. Nguyen nay chốt lại thành ĐIỀU
       KIỆN. Giữ nguyên CÁCH TÍNH (từng dòng màu × dải, gộp theo màu khi tách MẪU), chỉ đổi từ hỏi
       sang chặn — và áp cho MỌI công đoạn sau Cắt, không riêng QC/Đóng gói/Kho nhập.
       ⚠️ Đây mới là lớp màn hình. Chặn THẬT nằm ở máy chủ (kiemTranSauCat trong routes/qlsx.js) vì
       bản JS cũ trong cache trình duyệt vẫn gửi lên được.
       Trả về false = KHÔNG được ghi, nơi gọi phải `return` ngay.
       ============================================================================================ */
    function chanVuotSoCat(chiTietMau, ma) {
      /* 🔴 v11.00 — LỆNH KHÔNG CÓ SỔ CẮT THÌ KHÔNG CÓ TRẦN ĐỂ SO.
         Nguyen 21/12/2026 gửi ảnh: *"KHÔNG ghi được — vượt sổ cắt của bàn đó · Phấn: nhập 711 /
         chỉ còn 0"* trên một lệnh giao gia công đóng gói.

         LỖI CÓ SẴN TỪ v10.85, KHÔNG PHẢI MỚI: v10.85 bỏ chặn trần ở MÁY CHỦ (kiemTranSauCat →
         lenhCatONha) và đổi ô "Còn lại" thành "—" ở màn hình, nhưng QUÊN hàm chặn này. Kết quả:
         màn hình hiện "—" (không có mốc) mà bấm Lưu vẫn bị chặn với câu "chỉ còn 0" — hai bên nói
         hai chuyện khác nhau, và người dùng KHÔNG CÓ ĐƯỜNG NÀO đi tiếp. Ghi chú v10.85 ở trên
         ("máy chủ cũng đã bỏ chặn... nên hai bên nói cùng một chuyện") vì thế SAI cho tới bản này.
         v11.00 kéo lệnh đóng gói vào diện "không cắt ở nhà" nên lỗi cũ lộ ra ở đó luôn.

         `mauTuKhaiTay` là CHÍNH cờ mà ô "Còn lại" dùng để hiện "—" ⇒ một cờ, một câu trả lời. */
      if (mauTuKhaiTay) return true;

      /* v9.23: kiểu MẪU thì các mẫu ăn CHUNG một bàn cắt ⇒ phải GOM THEO MÀU rồi mới so. So từng
         mẫu với trần chung (108) thì ghi 108 cho mẫu 1 và 108 cho mẫu 2 vẫn im lặng, dù tổng 216
         gấp đôi số thật đã cắt. */
      const gom = laTachMau;
      const theoKhoa = new Map();
      dongNhapList().forEach(({ ct, dai }) => {
        const khoa = gom ? String(ct.MauSacID) : `${ct.MauSacID}|${dai ? dai.ID : ''}`;
        if (theoKhoa.has(khoa)) return;
        theoKhoa.set(khoa, {
          ten: gom ? `${ct.TenMau} (cả ${daiList.length} mẫu)` : nhanDong(ct, dai),
          con: conLaiCuaDong(ma, ct, dai),
          them: 0
        });
      });
      (chiTietMau || []).forEach(m => {
        const d = theoKhoa.get(gom ? String(m.mauSacId) : `${m.mauSacId}|${m.daiSizeId || ''}`);
        if (d) d.them += Number(m.soLuong) || 0;
      });
      const vuot = Array.from(theoKhoa.values()).filter(d => d.them > d.con);
      if (!vuot.length) return true;
      /* Nói ĐỦ ba số (ghi / còn lại / sổ cắt của dòng) để người nhập tự sửa được ngay, không phải đi
         hỏi ai. alert chứ không toast: đây là chặn, phải bấm xác nhận mới đi tiếp được. */
      alert('KHÔNG ghi được — vượt sổ cắt của bàn đó:\n\n'
        + vuot.map(v => `• ${v.ten}: nhập ${fmtNumber(v.them)} / chỉ còn ${fmtNumber(v.con)}`).join('\n')
        + '\n\nCông đoạn sau Cắt không được ghi quá số đã cắt của bàn đó.\n'
        + 'Sửa lại số, hoặc ghi thêm sổ cắt cho bàn đó trước nếu sổ cắt chưa ghi đủ.');
      return false;
    }
    /* Công đoạn ĐỨNG SAU Cắt theo ThuTu — cùng một luật với backend (kiemTranSauCat). Không tìm thấy
       Cắt trong danh sách thì KHÔNG chặn gì (fail-open ở màn hình; máy chủ vẫn là chốt chặn thật). */
    function laCongDoanSauCat(ma) {
      const cat = stages.find(s => s.MaCongDoan === 'CAT');
      const cur = stages.find(s => s.MaCongDoan === ma);
      return !!(cat && cur && Number(cur.ThuTu) > Number(cat.ThuTu));
    }
    function ganKhoiKetThucDot(box, ma, maDH, perm) {
      /* Dòng gợi ý nói đúng tình trạng HIỆN TẠI của lệnh — người dùng quyết định có tích hay không
         mà không phải tự cộng lại từng màu. Dùng CHÍNH daNhapCuaDong/slCatCuaDong như mọi ô khác. */
      /* v9.23: gom theo MÀU — ở kiểu MẪU cộng thẳng mọi dòng là nhân đôi mốc sổ cắt, trong khi
         backend vẫn đo theo màu ⇒ màn hình nói "còn thiếu" mà lệnh đã tự chuyển tiếp. */
      const tongCat = tongCatCuaLenh();
      const tongDaGhi = tongDaGhiCuaLenh(ma);
      const con = Math.max(0, tongCat - tongDaGhi);
      const ten = ma === 'QC' ? 'QC' : 'đóng gói';
      const el = box.querySelector('#knKetThucGoiY');
      if (el) {
        el.innerHTML = tongCat <= 0
          ? 'Lệnh chưa ghi tiến độ Cắt nên không có mốc để đối chiếu — bấm Gửi là lệnh chuyển tiếp như cũ.'
          : (con > 0
            ? `Đã ${ten} <b>${fmtNumber(tongDaGhi)}</b> / sổ cắt <b>${fmtNumber(tongCat)}</b> — còn <b style="color:#c0392b;">${fmtNumber(con)}</b>. `
              + 'KHÔNG tích: lệnh <b>ở lại</b> công đoạn này để ghi tiếp đợt sau.'
            : `Đã ${ten} <b>${fmtNumber(tongDaGhi)}</b> / sổ cắt <b>${fmtNumber(tongCat)}</b> — <b style="color:#137333;">đã đủ</b>, lệnh tự chuyển tiếp khi Gửi.`);
      }
      renderKhoNhapDaGhi(box.querySelector('#dotDaGhi'), maDH, perm, ma);
    }

    // Trả về 1 HOẶC 2 ô (div.form-row) - nơi gọi phải đặt grid-template-columns khớp số ô này.
    // v8.59: nhận thêm `dai` — số đối chiếu phải là số CỦA ĐÚNG DẢI, không phải tổng cả lệnh.
    function oDoiChieuHtml(stageCode, ct, dai) {
      const oCat = `<div class="form-row"><label>${nhanCat}</label><div class="readonly-fact">${fmtNumber(slCatCuaDong(ct, dai))}</div></div>`;
      if (!coCotCongDoanTruoc(stageCode)) return oCat;
      const ma = maCongDoanTruoc(stageCode);
      const coSo = dai
        ? ((detail.slTheoMauDai || {})[ma] || {})[khoaDong(ct, dai)] != null
        : (slTheoMauCongDoan[ma] || {})[String(ct.MauSacID)] != null;
      const so = coSo ? fmtNumber(daNhapCuaDong(ma, ct, dai)) : '<span style="color:#8a8a8a;">chưa ghi</span>';
      return `<div class="form-row"><label>${escapeHtml(tenCongDoanTheoMa(ma))}</label><div class="readonly-fact">${so}</div></div>${oCat}`;
    }

    // v5.0: them cot tham khao "Cắt: X" ben canh SL nhap, ap dung cho May va cac cong doan sau Cat khac
    // (khong ap dung rieng cong doan Cat vi Cat gio dung UI theo cay o duoi). Yeu cau v5.2 muc 8 ("cac
    // cong doan sau Cat hien SL da quy doi theo tung mau") DA duoc dap ung boi cot nay.
    // v8.34: nhan them stageCode de biet doi chieu voi cong doan nao (xem khoi ghi chu ngay tren).
    // v8.59: nở thành màu × dải khi lệnh đã tách; lệnh không tách thì y hệt trước (mỗi màu 1 dòng).
    function mauQtyRowsHtml(stageCode) {
      // v8.74: + 2 cột "Đã ghi / Còn lại" cho công đoạn ghi nhiều đợt (QC).
      const cols = (coCotCongDoanTruoc(stageCode) ? '190px 1fr 140px 110px' : '190px 1fr 110px')
        + (soOLuyKe(stageCode) ? ' 150px 110px' : '');
      /* v8.74: ô nhập của công đoạn cộng dồn là SỐ CỦA ĐỢT NÀY, không phải lũy kế — nhãn phải nói rõ,
         nếu không người dùng gõ lại tổng và số bị cộng gấp đôi. */
      const goiY = laCongDoanCongDon(stageCode) ? 'SL đợt này' : 'SL lũy kế';
      /* 🔴 v10.74 (Nguyen 7/12): *"Nếu là bộ thì ghi tiến độ công đoạn QC sẽ tách ra làm 2 dòng từng
         màu: 1 dòng là Quần, 1 dòng là áo để cập nhật số lượng. Các công đoạn sau như đóng gói, kho
         nhập thì không cần vẫn giữ nguyên."*
         ⇒ CHỈ `QC` và CHỈ khi lệnh khai Đơn vị tính = Bộ. Mọi công đoạn khác, mọi lệnh khác: y nguyên.
         Ô CHUẨN (cấu phần đầu — "Áo") mang class `.mau-qty` nên toàn bộ mã cũ (chanVuotSoCat, submit,
         ô Đã ghi/Còn lại) chạy không sửa một dòng. Ô cấu phần sau chỉ để ghi nhận, class khác. */
      const tachBo = stageCode === 'QC' && laLenhBo();
      const oQC = (ct, dai) => {
        if (!tachBo) return `<div class="form-row"><input type="number" min="0" class="mau-qty" data-mausac="${ct.MauSacID}" data-dai="${dai ? dai.ID : ''}" placeholder="${goiY}"></div>`;
        return `<div class="form-row"><div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${CAU_PHAN_BO.map((ten, i) => `<label style="display:flex;gap:4px;align-items:center;font-weight:normal;white-space:nowrap;">
              <span style="color:#5f6368;">${escapeHtml(ten)}</span>
              <input type="number" min="0" style="width:92px;"
                class="${i === 0 ? 'mau-qty' : 'mau-qty-phu'}" data-cauphan="${escapeHtml(ten)}"
                data-mausac="${ct.MauSacID}" data-dai="${dai ? dai.ID : ''}" placeholder="${goiY}">
            </label>`).join('')}
        </div>
        <span style="color:#5f6368;font-size:11px;">Số <b>${escapeHtml(CAU_PHAN_BO[0])}</b> là số <b>bộ</b> ghi nhận cho màu này; ${escapeHtml(CAU_PHAN_BO.slice(1).join(' / '))} chỉ để đối chiếu.</span></div>`;
      };
      // v9.33: lệnh đã tách thì mỗi dải/mẫu là một khối riêng (xem khoiTheoDai).
      return khoiTheoDai(({ ct, dai }) => `<div class="row-item" style="grid-template-columns:${cols};">
          <div class="form-row"><label>${nhanDong(ct, dai)}</label></div>
          ${oQC(ct, dai)}
          ${oDoiChieuHtml(stageCode, ct, dai)}
          ${oLuyKeHtml(stageCode, ct, dai)}
        </div>`, '<div class="empty-hint">Chưa ghi nhận Cắt — chưa có màu để nhập (màu theo dõi lấy từ kết quả Cắt).</div>');
    }
    /* v8.31: giống mauQtyRowsHtml() nhưng dành RIÊNG cho Đóng gói - nhập theo Ri, hệ số = TongSoLop của
       đúng màu đó (catMauList[].TongSoLop do backend getCatMauList() cộng dồn mọi cây cùng màu).
       (Phần mô tả "một ô nhập duy nhất, gộp input theo class" của v8.31 ĐÃ BỊ THAY bởi v8.34 ngay dưới.)
       v8.34 — Đóng gói nhập LÀM 2 Ô: "Ri" (bội số nguyên của 1 Ri) + "SL lẻ" (phần cái không đủ 1 Ri),
       và cột "Tổng (cái)" tự tính = Ri × hệ số + SL lẻ. TỔNG NÀY là số LƯU vào CSDL (thay công thức
       v8.31 chỉ có Ri × hệ số - trước đây phần lẻ không có chỗ nhập).
       Ghi chú "18 lớp → Ri = 18 ri" xuống HẲN DÒNG DƯỚI của đúng màu đó (yêu cầu Nguyen) - vừa dễ đọc
       vừa không làm dòng nhập bị chật khi có tới 6 cột.
       Màu CHƯA có số lớp (TongSoLop = 0): ô Ri thành dấu "—", ô còn lại là ô nhập THẲNG CÁI dùng LẠI
       đúng class .mau-qty như trước - không chặn nhập liệu. */
    function dgQtyRowsHtml() {
      // v8.74: + 2 cột "Đã ghi / Còn lại" (Đóng gói nay ghi nhiều đợt).
      const cols = (coCotCongDoanTruoc('DG')
        ? '190px 110px 120px 110px 140px 110px'
        : '190px 110px 120px 110px 110px') + (soOLuyKe('DG') ? ' 150px 110px' : '');
      // v9.33: lệnh đã tách thì mỗi dải/mẫu là một khối riêng (xem khoiTheoDai).
      return khoiTheoDai(({ ct, dai }) => {
        /* v8.52: hệ số quy đổi Ri → cái là HeSoQuyDoi CỦA LỆNH, không phải TongSoLop (xem khối
           ghi chú ở soLuongRiLe). TongSoLop vẫn hiện, nhưng với đúng ý nghĩa của nó: SỐ RI cắt được.
           v8.59: lệnh đã tách dải thì lấy hệ số CỦA DẢI. */
        /* v9.82: hệ số quy đổi Ri → cái là SỐ CÁI TRONG 1 RI (số size của dải, hoặc ô "Số size" của
           lệnh khi không tách dải) — KHÔNG phải cái/lớp của bàn cắt. Xem khối ghi chú ở caiMotRi. */
        const heSo = caiMotRi(dai);
        const coHeSo = heSo > 0;
        const dk = `data-mausac="${ct.MauSacID}" data-dai="${dai ? dai.ID : ''}"`;
        /* v9.82: thiếu số cái/ri thì ô Ri HIỆN NHƯNG KHOÁ + nói lý do, không ẩn (ẩn nút vì nghiệp vụ
           chặn là tệ hơn nút câm). Vẫn gõ thẳng Cái được như cũ. */
        const oRi = coHeSo
          ? `<input type="number" min="0" step="1" class="dg-ri-qty" ${dk} placeholder="Ri">`
          : `<input type="number" class="dg-ri-qty" ${dk} placeholder="—" disabled title="Chưa biết 1 ri mấy cái">`;
        const oLe = coHeSo
          ? `<input type="number" min="0" step="1" class="dg-le-qty" ${dk} placeholder="cái">`
          : `<input type="number" min="0" step="1" class="mau-qty" ${dk} placeholder="cái">`;
        // v8.31.1: nhãn đơn vị là "ri" (không phải "cái") - thuần túy chữ hiển thị, không đụng công thức.
        // v8.34: dòng này chuyển XUỐNG DƯỚI dòng nhập của đúng màu đó (yêu cầu Nguyen), giữ NGUYÊN chữ.
        // v9.82: số ri đã cắt = tổng CÁI đã cắt ÷ số cái/ri (đúng cả khi nhiều bàn lệch hệ số).
        const caiCat = Number(ct.TongCaiTuBan) || Number(ct.SoLuong) || 0;
        const riCat = coHeSo ? Math.round((caiCat / heSo) * 100) / 100 : 0;
        const ghiChu = coHeSo
          ? `1 ri = <b>${fmtNumber(heSo)}</b> cái — ${nhanHeSo(dai, ct)}`
            + (caiCat > 0 ? ` · Cắt <b>${fmtNumber(caiCat)}</b> cái = <b>${fmtNumber(riCat)} ri</b>` : '')
          : nhanHeSo(dai, ct);
        return `<div class="row-item" style="grid-template-columns:${cols};">
          <div class="form-row"><label>${nhanDong(ct, dai)}</label></div>
          <div class="form-row"><label>Ri</label>${oRi}</div>
          <div class="form-row"><label>SL lẻ (cái)</label>${oLe}</div>
          <div class="form-row"><label>Tổng (cái)</label><div class="readonly-fact dg-tong" ${dk} data-heso="${heSo}" style="font-weight:600;">0</div></div>
          ${oDoiChieuHtml('DG', ct, dai)}
          ${oLuyKeHtml('DG', ct, dai)}
        </div>
        <div class="empty-hint" style="text-align:left;margin:-6px 0 8px 0;">${nhanDong(ct, dai)}: ${ghiChu}${bangBanCat(ct, dai)}</div>`;
      }, '<div class="empty-hint">Chưa ghi nhận Cắt — chưa có màu để nhập (màu theo dõi lấy từ kết quả Cắt).</div>');
    }
    /* ============================================================================================
       v8.49 — CÔNG THỨC "Ri × hệ số + SL lẻ" NẰM ĐÚNG MỘT CHỖ: soLuongRiLe().
       Trước v8.49 công thức này được chép ở 2 nơi (wireDgTotals + nhánh build payload 'DG') kèm
       cảnh báo "2 chỗ phải KHỚP nhau". Nay Kho nhập dùng CÙNG kiểu nhập (v8.49) nên sẽ thành 4 chỗ
       — quá đủ để một lần sửa sót là số lưu xuống khác số người dùng đang nhìn. Gom về 1 hàm.
       `pre` = tiền tố class của công đoạn: 'dg' (Đóng gói) hoặc 'kn' (Kho nhập).
       Trả về NULL khi màu đó để TRỐNG HẲN (không ghi dòng nào cho màu đó), khác hẳn với 0.
       `.mau-qty` là đường lùi CŨ của Đóng gói (màu chưa có số lớp) — Kho nhập không dùng.
       ============================================================================================ */
    /* ============================================================================================
       v8.52 — SỬA HỆ SỐ QUY ĐỔI RI → CÁI. Đây là SỬA SAI, không phải thêm tính năng.

       Nguyen xác nhận 2026-09-26: **SỐ RI CHÍNH LÀ SỐ LỚP** ở công đoạn Cắt.
       Từ v8.31 tới v8.51 tôi hiểu NGƯỢC câu ghi chú "18 lớp → Ri = 18 ri": đọc thành "1 ri = 18
       cái" nên lấy TongSoLop làm hệ số. Đúng phải là:

           số ri  = số lớp                    (mỗi lớp cắt ra một bộ size = một ri)
           1 ri   = HeSoQuyDoi cái            (số sản phẩm trên một sơ đồ)
           cái    = ri × HeSoQuyDoi

       Khớp đúng công thức đang chạy ở công đoạn Cắt: `SL cái = số lớp × hệ số` (xem nhánh 'CAT'
       trong POST /orders/:maDH/tiendo). Cắt 18 lớp, hệ số 5 → 18 ri, 90 cái, mỗi ri 5 cái.
       Cách cũ (× TongSoLop) cho ra 18 × 18 = 324 cái — sai đúng tỉ lệ TongSoLop / HeSoQuyDoi.

       ⚠️ DỮ LIỆU ĐÓNG GÓI GHI TỪ v8.31 TỚI TRƯỚC BẢN NÀY ĐÃ LƯU SAI theo tỉ lệ đó. Sửa hàm này
       KHÔNG tự sửa số cũ — cần rà riêng, xem ghi chú ở cuối file migration_v852.sql.

       Hệ số lấy theo LỆNH (DonHangSanXuat.HeSoQuyDoi), không theo từng màu: đây là số sản phẩm
       trên một sơ đồ, chung cho cả lệnh. Cắt có cho phép ghi đè hệ số theo TỪNG CÂY (v6.08) — màu
       nào trộn cây khác hệ số thì không tồn tại một cỡ ri duy nhất; lúc đó hệ số của lệnh là con
       số đúng nhất còn dùng được, và chính là con số người nhập đang nhìn thấy trên form.
       ============================================================================================ */
    /* ============================================================================================
       v8.59 — NỞ DÒNG NHẬP THEO DẢI SIZE.
       `daiList` rỗng = lệnh KHÔNG tách → mỗi màu MỘT dòng, `dai` = null, mọi thứ y hệt trước v8.59.
       Có dải  = mỗi màu nở thành N dòng, một dòng một dải, hệ số quy đổi lấy của DẢI.

       `khoaDong(ct, dai)` là khoá duy nhất của một dòng nhập, dùng cho cả `data-*` lẫn khi tra số
       lũy kế backend trả về (`slTheoMauDai`, khoá `MauSacID|DaiSizeID`). Hai nơi PHẢI dùng chung
       một cách ghép khoá — lệch là ô "đã nhập" của dải này hiện số của dải kia.
       ============================================================================================ */
    const daiList = (detail.daiSizeList || []);
    const coTachDai = daiList.length > 0;
    /* v9.23: lệnh tách theo MẪU (biến thể cùng dải size) — vải CẮT CHUNG một bàn nên "SL từ Cắt" của
       mỗi dòng là số CHUNG của cả màu, không phải của riêng mẫu đó. Nhãn phải nói ra, kẻo người ghi
       tiến độ tưởng mỗi mẫu cắt được từng ấy (nhân đôi sản lượng trên giấy). */
    const laTachMau = daiList.some(d => String(d.LoaiTach || '').toUpperCase() === 'MAU');
    const nhanCat = laTachMau ? `Cắt <span style="color:#b06000;font-weight:400;">(chung cả ${daiList.length} mẫu)</span>` : 'Cắt';
    const nhanChungMau = laTachMau ? ` <span style="color:#b06000;font-weight:400;">(chung cả ${daiList.length} mẫu)</span>` : '';
    /* Người dùng vừa khai "mẫu" thì mọi màn sau phải gọi là "mẫu" — dùng hai biến này cho nhãn cột,
       ô chọn và badge ở Giao/Nhận gia công, Giao/Nhận in thêu. */
    const tuDaiHoa = laTachMau ? 'Mẫu' : 'Dải size';
    const tuDaiThuong = laTachMau ? 'mẫu' : 'dải';
    function khoaDong(ct, dai) { return `${ct.MauSacID}|${dai ? dai.ID : ''}`; }
    /* Trả về danh sách CẶP (màu, dải) theo đúng thứ tự hiển thị. */
    function dongNhapList() {
      if (!coTachDai) return catMauList.map(ct => ({ ct, dai: null }));
      const ds = [];
      catMauList.forEach(ct => daiList.forEach(dai => ds.push({ ct, dai })));
      return ds;
    }
    /* ============================================================================================
       v9.33 — LỆNH ĐÃ TÁCH THÌ MỖI DẢI/MẪU LÀ MỘT BẢNG RIÊNG Ở CÁC CÔNG ĐOẠN SAU CẮT.

       Nguyen 2026-11-06: *"sau công đoạn cắt mà có tách size, tách mẫu thì các công đoạn sau sẽ
       hiển thị các bảng các màu chính riêng theo tách nên làm bảng riêng, ví dụ size 2-7 màu đỏ,
       màu xanh như hiện tại, size 8-12"*.

       Trước bản này mọi màn nhập đổ dongNhapList() ra MỘT danh sách phẳng theo thứ tự
       màu-ngoài-dải-trong: Đỏ·2-7, Đỏ·8-12, Xanh·2-7, Xanh·8-12. Số liệu đúng, nhưng hai dải nằm
       xen kẽ nên người nhập phải tự nhặt xem dòng nào thuộc dải nào — đúng chỗ Nguyen kêu "lẫn lộn".
       Nay gom theo DẢI: mỗi dải một khối có khung và tiêu đề riêng, bên trong liệt kê đủ các màu.

       🔴 KHÔNG đổi dongNhapList(): payload lúc Gửi vẫn duyệt qua đúng hàm đó (thứ tự các phần tử
       không mang ý nghĩa với backend — khoá là MauSacID + DaiSizeID). Đây THUẦN TÚY là cách bày,
       không đụng tới một con số nào. Lệnh KHÔNG tách thì hàm này trả về y hệt bản cũ.
       `veDong` nhận ({ ct, dai }) giống hệt callback cũ của .map(), nên ba nơi gọi dùng chung.
       ============================================================================================ */
    function khoiTheoDai(veDong, khiRong) {
      if (!coTachDai) return dongNhapList().map(veDong).join('') || khiRong;
      if (!catMauList.length || !daiList.length) return khiRong;
      return daiList.map(dai => {
        const than = catMauList.map(ct => veDong({ ct, dai })).join('');
        const heSo = Number(dai.HeSo) || 0;
        const ghiHeSo = heSo > 0
          ? ` <span style="font-weight:400;color:#5f6368;">— hệ số ${fmtNumber(heSo)} cái/lớp</span>`
          : '';
        /* 🔴 Kiểu MẪU: mọi mẫu mang CÙNG một hệ số (vải cắt chung một bàn) nên hai khối cạnh nhau
           cùng ghi "hệ số 6". Trước v9.33 hai dòng nằm sát nhau nên nhìn ra ngay là một con số;
           nay mỗi khối một khung riêng, cách nhau cả màn hình — rất dễ cộng 108 + 108 = 216.
           Nhãn "(chung cả N mẫu)" ở từng ô vẫn còn, nhưng nó nhỏ; nói thẳng một câu ở đầu khối. */
        const nhacChung = laTachMau
          ? `<div class="empty-hint" style="text-align:left;margin:-4px 0 8px 0;">Các số <b>SL từ Cắt</b> / <b>Còn lại</b> dưới đây là số <b>CHUNG của cả ${daiList.length} mẫu</b> (một bàn cắt) — <b>không cộng</b> sang khối mẫu kia.</div>`
          : '';
        return `<div class="khoi-dai" data-daiid="${dai.ID}" style="border:1px solid #c8d4e3;border-radius:6px;padding:8px 8px 2px 8px;margin-bottom:12px;background:#fbfcfe;overflow-x:auto;">
            <div style="font-weight:600;color:#0d47a1;margin-bottom:8px;">${tuDaiHoa}: ${escapeHtml(dai.TenDai)}${ghiHeSo}</div>
            ${nhacChung}${than}
          </div>`;
      }).join('');
    }
    /* ============================================================================================
       v8.92 — HỆ SỐ RI → CÁI LẤY THEO SỔ CẮT, KHÔNG THEO LỆNH.

       Nguyen 2026-10-17: *"Ghi tiến độ, công đoạn đóng gói và kho nhập 1 ri = 1 cái (hệ số quy đổi
       của lệnh) đang bị sai. Ví dụ lệnh DH2609111 ở công đoạn cắt đang hệ số 11 nhưng ra đóng gói và
       kho nhập là 1."*

       Vì sao: Cắt cho sửa hệ số TỪNG CÂY từ v6.08 (ô `.cat-heso`), SL cái ở Cắt = lớp × hệ số của
       CÂY. Còn `heSoCuaDong` (v8.52) lại lấy DonHangSanXuat.HeSoQuyDoi — ô ở Ra lệnh SX mặc định 1,
       ít ai sửa. Lệnh ra với 1, tổ cắt gõ 11: Cắt được 11 cái/lớp, Đóng gói gõ "5 ri" lưu 5 cái thay
       vì 55. Cùng một lệnh, hai công đoạn đo "ri" bằng hai thước.

       Chốt: "1 ri" sau Cắt = đúng số cái một lớp cắt đã cho ra = hệ số ghi trên cây ở Cắt.
       Thứ tự ưu tiên của một dòng (màu, dải):
           1. dải đã tách      → hệ số CỦA DẢI (v8.59, không đổi)
           2. ct.HeSoCat > 0   → hệ số ở sổ cắt của màu đó (backend getCatMauList, mọi cây cùng một số)
           3. còn lại          → hệ số của lệnh (Cắt chưa ghi, hoặc các cây lệch nhau — xem nhanHeSo)
       ============================================================================================ */
    /* ============================================================================================
       🔴 v9.82 (Nguyen 19/11) — SỬA GỐC: TRƯỚC NAY GỘP HAI CON SỐ KHÁC NHAU LÀM MỘT.

           CÁI / LỚP = hệ số của TỪNG BÀN cắt   → ct.BanCat[].HeSo (TienDoCatChiTietCay.HeSoQuyDoi)
           CÁI / RI  = SỐ SIZE                  → dai.HeSo (dải), hoặc DonHangSanXuat.HeSoQuyDoi (lệnh)

       v9.85 (Nguyen chốt lại): KHÔNG thêm cột mới — ô "Hệ số quy đổi" sẵn có ở Ra lệnh SX CHÍNH LÀ số
       cái trong 1 ri, Đóng gói / Kho nhập lấy thẳng từ đó. Cái bị bỏ là bước "lấy hệ số CẮT làm hệ số
       RI" (ct.HeSoCat) — đó mới là lỗi gốc, không phải chuyện thiếu một ô.

       Nguyen: *"1 màu trải nhiều bàn cắt hệ số khác nhau… lấy hệ số của bàn cắt chia theo số size.
       Ví dụ 3-7 có 5 size lấy 10/5 để tính số ri: 10/5 = 2 × 5 lớp = 10 ri."*
         bàn 1: 5 cái/lớp ÷ 5 = 1 ri/lớp × 20 lớp = 20 ri (100 cái)
         bàn 2: 10 ÷ 5 = 2 × 5 lớp  = 10 ri (50 cái)
         bàn 3: 10 ÷ 5 = 2 × 10 lớp = 20 ri (100 cái)      ⇒ màu A: 50 ri = 250 cái
       Hệ quả quan trọng: **1 Ri luôn = số size cái, BẤT KỂ bàn nào** (50 = 250 ÷ 5). Nên ô nhập chỉ
       cần MỘT số cái/ri; hệ số từng bàn chỉ để biết mỗi bàn ra bao nhiêu ri (bảng dưới ô nhập).

       v8.92 từng chốt "1 ri = số cái một lớp" — đúng CHỈ khi hệ số cắt = số size (1 lớp = 1 bộ ri),
       đúng mỗi bàn 1 ở ví dụ trên. Bàn 2/3 sẽ ra GẤP ĐÔI. Nay sửa cho đúng cả ba.
       KHÔNG còn lùi về HeSoQuyDoi của lệnh: thiếu số cái/ri thì KHOÁ ô Ri, bắt gõ thẳng số Cái.
       ============================================================================================ */
    function caiMotRi(dai) {
      if (dai) return Number(dai.HeSo) || 0;              // dải size: HeSo = "so cai trong 1 ri CUA DAI NAY"
      return Number(detail && detail.HeSoQuyDoi) || 0;    // lệnh không tách dải: ô "Hệ số quy đổi" ở Ra lệnh SX
    }
    /* Nguồn của hệ số, để dòng ghi chú dưới mỗi màu NÓI RÕ đang dùng thước nào — và cảnh báo khi
       sổ cắt có nhiều hệ số khác nhau cho cùng một màu (lúc đó không tồn tại một cỡ ri duy nhất,
       hệ thống lùi về hệ số của lệnh và người nhập phải tự biết). */
    function nhanHeSo(dai, ct) {
      if (dai) {
        /* Dải thắng Cắt — nhưng v8.59 ràng "tổng hệ số các dải = HeSoQuyDoi của LỆNH", không ràng
           với Cắt. Lệnh khai 1, Cắt dùng 11, rồi tách dải theo lệnh: tổng dải = 1 ≠ 11 ⇒ mọi số theo
           dải (Cắt / Còn lại / cảnh báo vượt) sai đúng tỉ lệ đó. Không tự sửa — bảng dải là thứ
           người dùng đã cố ý khai — nhưng PHẢI nói ra ngay dưới ô nhập. */
        const cat = Number(ct && ct.HeSoCat) || 0;
        /* v9.23: kiểu MẪU KHÔNG cộng dồn — mỗi mẫu mang đúng hệ số hiệu lực (các mẫu dùng chung một
           dải size). So tổng ở đây thì lệnh 6+6 luôn ra "12 ≠ 6" và bảo người dùng đi sửa một thứ
           mà chính form lẫn backend đều từ chối cho sửa. */
        if (laTachMau) {
          const he = Number(dai.HeSo) || 0;
          const lechMau = cat > 0 && he > 0 && Math.abs(he - cat) > 1e-9;
          return 'của mẫu ' + escapeHtml(dai.TenDai) + (lechMau
            ? ` — <span style="color:#c62828;">⚠️ mẫu này khai hệ số ${fmtNumber(he)} nhưng sổ cắt dùng ${fmtNumber(cat)}/lớp; các mẫu dùng chung một dải size nên phải bằng đúng hệ số Cắt</span>` : '');
        }
        const tongDai = (daiList || []).reduce((s, d) => s + (Number(d.HeSo) || 0), 0);
        const lech = cat > 0 && tongDai > 0 && Math.abs(tongDai - cat) > 1e-9;
        return 'của dải ' + escapeHtml(dai.TenDai) + (lech
          ? ` — <span style="color:#c62828;">⚠️ tổng hệ số các dải = ${fmtNumber(tongDai)} nhưng sổ cắt dùng ${fmtNumber(cat)}/lớp; sửa lại bảng dải size cho khớp Cắt</span>` : '');
      }
      /* v9.85: không tách dải ⇒ số cái/ri lấy ở ô "Hệ số quy đổi" của lệnh. Không có thì KHÔNG đoán. */
      const ss = Number(detail && detail.HeSoQuyDoi) || 0;
      if (ss > 0) return `1 ri = ${fmtNumber(ss)} cái (hệ số quy đổi khai ở lệnh)`;
      return '<span style="color:#c62828;">⚠️ lệnh chưa khai “Hệ số quy đổi” nên chưa quy đổi được Ri — gõ thẳng số CÁI, hoặc sửa lệnh để khai hệ số</span>';
    }
    /* ============================================================================================
       v9.82 — BẢNG TỪNG BÀN CẮT ngay dưới ô nhập của màu (Nguyen chọn: "ngay dưới ô nhập của màu đó").
       Mỗi bàn: hệ số (cái/lớp) × số lớp = số cái; số ri = số cái ÷ số cái/ri. Chỉ hiện khi màu cắt từ
       2 bàn trở lên — một bàn thì dòng ghi chú ở trên đã đủ, thêm bảng chỉ làm rối.
       ============================================================================================ */
    function bangBanCat(ct, dai) {
      const ban = (ct && ct.BanCat) || [];
      if (ban.length < 2) return '';
      const cr = caiMotRi(dai);
      const o = (n) => fmtNumber(n);
      const dong = ban.map((b, i) => {
        const ri = cr > 0 ? b.SoCai / cr : null;
        return `<tr><td>Bàn ${escapeHtml(String(b.SttSoCat || (i + 1)))}</td>
          <td style="text-align:right;">${o(b.HeSo)}</td><td style="text-align:right;">${o(b.SoLop)}</td>
          <td style="text-align:right;">${o(b.SoCai)}</td>
          <td style="text-align:right;">${ri == null ? '—' : o(Math.round(ri * 100) / 100)}</td></tr>`;
      }).join('');
      const tongCai = ban.reduce((s, b) => s + b.SoCai, 0);
      const tongRi = cr > 0 ? Math.round((tongCai / cr) * 100) / 100 : null;
      return `<div style="margin-top:3px;">
        <table style="font-size:11px;border-collapse:collapse;" class="ban-cat-bang">
          <thead><tr style="color:#5f6368;"><th style="text-align:left;">Bàn cắt</th><th>cái/lớp</th><th>lớp</th><th>cái</th><th>ri</th></tr></thead>
          <tbody>${dong}</tbody>
          <tfoot><tr style="font-weight:600;"><td>Tổng ${ban.length} bàn</td><td></td>
            <td style="text-align:right;">${o(ban.reduce((s, b) => s + b.SoLop, 0))}</td>
            <td style="text-align:right;">${o(tongCai)}</td>
            <td style="text-align:right;">${tongRi == null ? '—' : o(tongRi)}</td></tr></tfoot>
        </table></div>`;
    }
    /* Nhãn màu kèm dải, dùng ở cột đầu mỗi dòng. */
    function nhanDong(ct, dai) {
      return escapeHtml(ct.TenMau) + (dai ? ` · <span style="color:#0d47a1;">${escapeHtml(dai.TenDai)}</span>` : '');
    }
    /* SL từ Cắt QUY VỀ ĐÚNG DÒNG: cắt 18 lớp, dải hệ số 6 → 108 cái cho dải đó.
       Một lớp cắt ra đủ MỌI dải, nên số lớp dùng chung; chỉ hệ số là khác nhau. */
    function slCatCuaDong(ct, dai) {
      if (!dai) return Number(ct.SoLuong) || 0;
      return (Number(ct.TongSoLop) || 0) * (Number(dai.HeSo) || 0);
    }
    /* Số đã nhập lũy kế của đúng dòng, ở đúng công đoạn. */
    function daNhapCuaDong(maCongDoan, ct, dai) {
      const m = (detail.slTheoMauDai || {})[maCongDoan];
      if (m) return Number(m[khoaDong(ct, dai)]) || 0;
      const cu = (slTheoMauCongDoan[maCongDoan] || {})[String(ct.MauSacID)];
      return Number(cu) || 0;
    }
    /* ============================================================================================
       v9.23 — TRẦN ĐỐI CHIẾU GOM THEO MÀU. Bắt buộc phải có, vì ở kiểu MẪU vải CẮT CHUNG một bàn:
       "SL từ Cắt" của mỗi mẫu là số chung của CẢ MÀU (18 lớp × 6 = 108), không phải phần riêng.
         · Trần TỪNG DÒNG  = 108  — một mẫu có thể chiếm tối đa cả bàn, nên slCatCuaDong giữ nguyên.
         · Trần CẢ MÀU     = 108  — KHÔNG phải 108 × số mẫu.
       Cộng thẳng mọi dòng như trước là 216: màn hình báo "đã đóng gói 108 / sổ cắt 216 — còn 108"
       trong khi backend đo bằng getTongSLCatForOrder (cộng theo MÀU, = 108) nên đã cho lệnh CHUYỂN
       TIẾP. Đúng cái lệch mà khối ghi chú CONG_DOAN_CONG_DON ở trên cấm. Kiểu DẢI thì mỗi dải là
       phần RIÊNG nên vẫn cộng — hai nhánh dưới đây cho kết quả y hệt bản cũ khi không tách mẫu.
       ============================================================================================ */
    function slCatCuaMau(ct) {
      if (!coTachDai) return slCatCuaDong(ct, null);
      /* Mọi mẫu PHẢI cùng hệ số (ràng buộc lúc lưu) ⇒ lấy MỘT lần. Dùng max thay vì daiList[0] để
         dữ liệu cũ/sửa tay lệch nhau thì trần chỉ rộng ra, không bao giờ hụt — hụt là chặn oan người
         ghi tiến độ. Dòng lệch vẫn bị nhanHeSo() gắn cảnh báo đỏ ngay dưới ô nhập. */
      if (laTachMau) return Math.max.apply(null, daiList.map(d => slCatCuaDong(ct, d)));
      return daiList.reduce((s, d) => s + slCatCuaDong(ct, d), 0);     // dải: các phần cộng lại
    }
    function daGhiCuaMau(maCongDoan, ct) {
      if (!coTachDai) return daNhapCuaDong(maCongDoan, ct, null);
      return daiList.reduce((s, d) => s + daNhapCuaDong(maCongDoan, ct, d), 0);
    }
    function tongCatCuaLenh() { return catMauList.reduce((s, ct) => s + slCatCuaMau(ct), 0); }
    function tongDaGhiCuaLenh(ma) { return catMauList.reduce((s, ct) => s + daGhiCuaMau(ma, ct), 0); }
    /* "Còn lại" của một dòng: ở kiểu MẪU là phần còn lại CHUNG của cả màu (hai mẫu ăn chung một bàn
       nên trừ cả hai), ở kiểu dải/không tách thì y như cũ. */
    function conLaiCuaDong(maCongDoan, ct, dai) {
      return laTachMau
        ? Math.max(0, slCatCuaMau(ct) - daGhiCuaMau(maCongDoan, ct))
        : Math.max(0, slCatCuaDong(ct, dai) - daNhapCuaDong(maCongDoan, ct, dai));
    }

    function soLuongRiLe(root, pre, ct, dai) {
      const heSo = caiMotRi(dai);   // v9.82: SỐ CÁI TRONG 1 RI (số size), KHÔNG phải cái/lớp của bàn
      const k = `[data-mausac="${ct.MauSacID}"][data-dai="${dai ? dai.ID : ''}"]`;
      const oRi = root.querySelector(`.${pre}-ri-qty${k}`);
      const oLe = root.querySelector(`.${pre}-le-qty${k}`);
      const oCai = root.querySelector(`.mau-qty${k}`);
      const coNhap = (oRi && oRi.value !== '') || (oLe && oLe.value !== '') || (oCai && oCai.value !== '');
      if (!coNhap) return null;
      return Math.round((Number(oRi && oRi.value) || 0) * heSo)
        + (Number(oLe && oLe.value) || 0)
        + (Number(oCai && oCai.value) || 0);
    }
    /* v8.34: cột "Tổng (cái)" cập nhật NGAY khi gõ, để người nhập thấy trước con số sẽ được lưu.
       v8.49: dùng CHUNG soLuongRiLe() với lúc Gửi, nên hai con số không thể lệch nhau nữa.
       Gọi SAU khi đã gán innerHTML cho box. */
    function wireRiTotals(box, pre) {
      /* v8.59: khoá theo CẢ màu LẪN dải — lệnh tách dải có nhiều ô cùng một màu, chỉ khoá theo màu
         là gõ dải này lại cập nhật ô Tổng của dải kia. */
      const tinhLai = (mauSacId, daiId) => {
        const k = `[data-mausac="${mauSacId}"][data-dai="${daiId || ''}"]`;
        const oTong = box.querySelector(`.${pre}-tong${k}`);
        if (!oTong) return;
        const ct = catMauList.find(x => String(x.MauSacID) === String(mauSacId));
        const dai = daiList.find(d => String(d.ID) === String(daiId)) || null;
        oTong.textContent = fmtNumber(ct ? (soLuongRiLe(box, pre, ct, dai) || 0) : 0);
      };
      box.querySelectorAll(`.${pre}-ri-qty, .${pre}-le-qty, .mau-qty`).forEach(inp => {
        inp.addEventListener('input', () => tinhLai(inp.dataset.mausac, inp.dataset.dai));
      });
    }
    // v5.2: dropdown "Cong doan may" chi liet ke cac cong doan DA DUOC GAN cho don hang nay o Ky thuat
    // (congDoanMayDaChon) thay vi toan bo danh muc - yeu cau v5.2 muc 6.
    // v5.5: nhan vien go tim (ky tu bat ky) thay cho dropdown co dinh, va o SL chi hien SAU khi da
    // chon xong nhan vien (yeu cau v5.5: "chon xong hien truong danh so luong de giao").
    // v5.8: da go giaoViecRowHtml()/wireGiaoViec() (khoi "Giao việc nội bộ" kieu tu do, 1-dong-1-lan,
    // truoc day rieng cho cong doan May). v5.8.1 (sua theo yeu cau moi "y nguyên bảng ở công đoạn Kỹ
    // Thuật"): cong doan May tung dung LAI Y NGUYEN congDoanMayChonHtml()/wireCongDoanMayChon() (cung 2
    // ham dang dung o Ky thuat) qua 1 khu vuc con rieng #mayCongDoanMayArea trong renderStageFields('May').
    // v5.23 (yeu cau "hiển thị đơn giá từ công đoạn kỹ thuật đã nhập"): quay LAI mo hinh CHI-DOC gia/he
    // so tai May (congDoanMayReadonlyHtml()/wireCongDoanMayReadonly(), dinh nghia ngay sau
    // wireCongDoanMayChon() ben duoi) - Ky thuat gio la NOI DUY NHAT sua duoc gia/he so cong doan may.
    // v5.5: thay bang "Don gia cong doan may (tham khao)" (truoc day hien TOAN BO danh muc he thong,
    // khong lien quan rieng don hang nao) bang bang CHI liet ke cac cong doan DA duoc chon cho DUNG
    // don hang nay o "Ky thuat" (yeu cau v5.5: "Hien thi bang list cong doan cua don hang do da duoc
    // lua chon o cong doan Ky thuat") - cuon rieng voi trang neu dai qua 7 dong.
    function congDoanMayDaChonTableHtml() {
      if (!congDoanMayDaChon.length) return '<div class="empty-hint">Đơn hàng chưa chọn công đoạn may nào ở "Kỹ thuật".</div>';
      const rowsHtml = congDoanMayDaChon.map((c, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(c.MaCongDoan || '')}</td><td>${escapeHtml(c.TenCongDoan)}</td><td>${fmtNumber(c.DonGia || 0)}</td><td>${c.HeSo ?? 1}</td></tr>`).join('');
      const table = `<table><thead><tr><th style="width:38px;">STT</th><th>Mã CD</th><th>Tên công đoạn</th><th>Đơn giá</th><th>Hệ số</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
      return congDoanMayDaChon.length > 7 ? `<div style="max-height:260px;overflow-y:auto;">${table}</div>` : table;
    }
    // v5.5: THEM/XOA cong doan may bang go tim ky tu bat ky (giong pattern phu kien/cay vai da co san
    // trong chinh file nay) thay cho checklist hien HET danh muc (yeu cau v5.5: "khong hien thi het
    // cac cong doan ma chon trong list danh muc, go ky tu bat ky de tim kiem chon xong dien don gia,
    // he so"). congDoanMayDaChon la STATE co the them/xoa NGAY trong luc modal dang mo (xem khai bao
    // "let congDoanMayDaChon" o dau openProgressForm), chi luu that su xuong server luc bam "Gui".
    // v5.7: state MOI (chua luu xuong server) cho "Giao viec noi bo" nhap TRUC TIEP ngay tai cong doan
    // Ky thuat, theo yeu cau v5.7 ("tạo thêm 1 cột ở Công đoạn may đã chọn cho đơn hàng này (ở "Kỹ
    // thuật") và lựa chọn tên nhân viên ở đó có nút thêm nhân viên và số lượng"). Backend KHONG gate
    // giaoViecMay theo ten cong doan dang nop (xem POST /orders/:maDH/tiendo trong qlsx.js) nen khong
    // can doi gi o backend - chi can frontend thu thap dung dinh dang o nhanh nop "Kỹ thuật". Day la
    // THEM MOI, khong thay the khoi "Giao việc nội bộ" da co san o cong doan May (van giu nguyen ben do
    // de nguoi dung con co the giao/doi chieu lai luc DA co SL cat thuc te).
    let ktGiaoVienIdx = 0;
    let ktGiaoViecByStage = {}; // { [congDoanMayId]: [{ idx, nhanVienId, soLuong }] }
    // v6.19: vẽ lại bảng "Lịch sử giao việc nội bộ" sau khi sửa/xóa/lưu ngay tại ô Nhân viên & SL.
    function lamMoiBangLichSuMay() {
      const el = modal.querySelector('#mayPcmArea');
      if (!el) return;
      el.innerHTML = phanCongMayExistingTableHtml();
      wirePhanCongMayEdit(el);
    }
    // v5.7 (fix sau kiem tra doc lap): row LUU LAI ca nhanVienId/soLuong (khong chi idx nhu ban dau) va
    // ktGiaoViecMiniRowHtml/searchableSelectHtml DUNG lai gia tri do de dien san khi ve lai - truoc day
    // chi luu {idx} nen moi lan them/bot 1 CONG DOAN MAY khac (kich hoat setTimeout(renderAreaFn,0) ve
    // lai toan bo khu vuc) se lam MAT trang du lieu nhan vien/SL da nhap cho cac dong khac - cung 1 loi
    // (mat du lieu khi re-render) da duoc fix cho .km-dongia/.km-heso o wireCongDoanMayChon nhung CHUA
    // duoc ap dung cho khoi "Nhan vien & SL" nay luc dau.
    function ktGiaoViecMiniRowHtml(congDoanMayId, row) {
      const uid = 'ktgv_' + congDoanMayId + '_' + row.idx;
      return `<div class="ktgv-row" data-ktgvrow data-idx="${row.idx}" style="display:flex;gap:4px;align-items:center;margin-bottom:4px;flex-wrap:wrap;">
        ${/* v6.66.1: THU NGAN ô tên nhân viên, NỚI RỘNG ô số lượng gấp đôi (56 -> 112px).
             Tên nhân viên chỉ cần đủ để nhận ra người, còn SL là số hay gõ sai nhất — 56px không
             nhìn hết số có 4-5 chữ. flex:1 cũ ăn hết chỗ thừa nên phải bỏ, thay bằng bề rộng cố định. */''}
        <div style="width:150px;min-width:120px;flex:0 0 auto;">${searchableSelectHtml(uid, nhanVienMay, 'NhanVienID', p => p.HoTen, row.nhanVienId || '')}</div>
        <input type="number" min="0" class="ktgv-sl" placeholder="SL" style="width:112px;" value="${row.soLuong || ''}">
        <button type="button" class="btn small danger ktgv-remove" style="padding:2px 8px;">X</button>
      </div>`;
    }
    /* v6.19 — DÒNG ĐÃ LƯU HIỆN NGAY TẠI Ô "Nhân viên & SL" VÀ SỬA ĐƯỢC TẠI CHỖ.
       Trước đây lưu xong dòng biến mất khỏi ô nhập, chỉ còn 1 dòng chữ xám "Đã giao: Tên (SL)" và muốn sửa
       phải xuống bảng "Lịch sử giao việc" bên dưới. Nay mỗi người đã giao là 1 dòng có ô chọn nhân viên +
       ô SL + nút 💾 (lưu sửa) + 🗑️ (xóa) ngay tại đó. Không có quyền Sửa/Xóa thì hiện dạng chữ như cũ. */
    function ktGiaoViecSavedRowHtml(p) {
      const uid = 'ktgvs_' + p.ID;
      const suaDuoc = coQuyenSuaTienDo(), xoaDuoc = coQuyenXoaTienDo();
      if (!suaDuoc && !xoaDuoc) {
        return `<div style="font-size:11px;color:#137333;margin-bottom:3px;">✔ ${escapeHtml(p.TenNhanVien)} (${fmtNumber(p.SoLuong)})</div>`;
      }
      return `<div class="ktgv-srow" data-pcmid="${p.ID}" style="display:flex;gap:4px;align-items:center;margin-bottom:4px;flex-wrap:wrap;background:#f1f8f1;border-radius:4px;padding:2px 3px;">
        ${/* v8.01: DONG DA LUU gio dung DUNG be rong voi dong nhap moi (o ten 150px co dinh, o SL
             112px) — truoc day o ten dung flex:1 (gian het cho thua) va o SL chi 56px, khong nhin
             het so co 4-5 chu so. v6.66.1 da noi rong o SL cho dong NHAP MOI nhung bo sot dong DA
             LUU, nen mo lai xem thi cot so lai ngan. Dung ho loi "sua mot man, quen man cung ho". */''}
        <div style="width:150px;min-width:120px;flex:0 0 auto;">${searchableSelectHtml(uid, nhanVienMay, 'NhanVienID', x => x.HoTen, p.NhanVienID || '')}</div>
        <input type="number" min="0" class="ktgvs-sl" style="width:112px;" value="${p.SoLuong != null ? p.SoLuong : ''}">
        ${suaDuoc ? '<button type="button" class="btn small ktgvs-luu" title="Lưu sửa dòng này" style="padding:2px 6px;">💾</button>' : ''}
        ${xoaDuoc ? '<button type="button" class="btn small danger ktgvs-xoa" title="Xóa dòng đã giao" style="padding:2px 6px;">🗑️</button>' : ''}
      </div>`;
    }
    /* v7.96 — DÒNG "Tổng" NGAY TRONG Ô "Nhân viên & SL", tự cộng lúc đang gõ SL.
       Cộng CẢ dòng đã lưu LẪN dòng đang nhập chưa lưu, vì con số người dùng cần là "công đoạn này đã
       giao bao nhiêu cái" — chia ra 2 số thì lại phải tự cộng bằng đầu, đúng cái việc này sinh ra để bỏ.
       Đọc từ Ô NHẬP đang hiển thị (.ktgvs-sl/.ktgv-sl) chứ không từ state: người dùng sửa SL của dòng
       đã lưu mà chưa bấm 💾 thì state còn giá trị cũ, tổng lấy theo state sẽ lệch với cái đang nhìn.
       Riêng trường hợp KHÔNG có quyền Sửa và KHÔNG có quyền Xóa thì dòng đã lưu hiện dạng CHỮ (xem
       ktGiaoViecSavedRowHtml) — không có ô nhập nào để đọc, khi đó mới lấy từ phanCongMayList.
       ⚠️ KHÔNG dùng cho việc khống chế "≤ tổng SL cắt màu chính" ở nút Lưu/Gửi — chỗ đó cố ý chỉ
       đếm dòng MỚI (.ktgv-sl); đổi sang tổng này là đổi luật kiểm, không phải việc của v7.96. */
    function capNhatTongKtGiaoViec(cellEl, congDoanMayId) {
      if (!cellEl) return;
      const oSo = cellEl.querySelector('.ktgv-tong-so');
      if (!oSo) return;
      let tong = 0;
      if (coQuyenSuaTienDo() || coQuyenXoaTienDo()) {
        cellEl.querySelectorAll('.ktgvs-sl').forEach(i => { tong += Number(i.value) || 0; });
      } else {
        phanCongMayList
          .filter(p => String(p.DonGiaCongDoanMayID) === String(congDoanMayId))
          .forEach(p => { tong += Number(p.SoLuong) || 0; });
      }
      cellEl.querySelectorAll('.ktgv-sl').forEach(i => { tong += Number(i.value) || 0; });
      oSo.textContent = fmtNumber(Math.round(tong * 100) / 100);
    }
    function ktGiaoViecCellHtml(congDoanMayId) {
      // "Da giao" doc lai tu phanCongMayList da co san (lich su TOAN BO PhanCongMay cua don hang, xem
      // dau openProgressForm) - loc dung theo CongDoanMayID cua dong nay, khong can goi API rieng.
      // v5.34c (muc 6): khoa theo dong "Đơn giá công đoạn may" MOI (DonGiaCongDoanMayID), khong con CongDoanMayID.
      const daGiao = phanCongMayList.filter(p => String(p.DonGiaCongDoanMayID) === String(congDoanMayId));
      const rows = ktGiaoViecByStage[congDoanMayId] || [];
      const daGiaoHtml = daGiao.length
        ? `<div class="ktgv-saved">${daGiao.map(ktGiaoViecSavedRowHtml).join('')}</div>` : '';
      /* v7.96: dong "Tong" dat CO DINH o day bat ke o dang co bao nhieu dong (ke ca 0 dong) - moi dong
         cua luoi cong doan may deu cao them dung 1 dong nhu nhau nen khong lam lech can dong giua 5 cot
         (xem ghi chu v5.7 ve viec ep khoang cach dong o congDoanMayExistingRowsHtml). Gia tri de 0, wire
         goi capNhatTongKtGiaoViec() ngay sau khi ve nen so that hien ra truoc khi nguoi dung kip nhin. */
      return `<div data-ktgvcell="${congDoanMayId}">
        ${daGiaoHtml}
        <div class="ktgv-rows">${rows.map(r => ktGiaoViecMiniRowHtml(congDoanMayId, r)).join('')}</div>
        <button type="button" class="btn small secondary ktgv-add" style="font-size:11px;padding:2px 8px;">+ NV</button>
        <div class="ktgv-tong" style="font-size:11px;font-weight:600;color:#1a73e8;margin-top:4px;padding-top:3px;border-top:1px dashed var(--border);">Tổng: <span class="ktgv-tong-so">0</span></div>
      </div>`;
    }
    function wireKtGiaoViecCell(cellEl, congDoanMayId) {
      function wireRow(rowEl) {
        const idx = rowEl.dataset.idx;
        const row = (ktGiaoViecByStage[congDoanMayId] || []).find(r => String(r.idx) === String(idx));
        wireSearchableSelect('ktgv_' + congDoanMayId + '_' + idx, nhanVienMay, 'NhanVienID', p => p.HoTen, (match) => {
          if (row) row.nhanVienId = match ? match.NhanVienID : '';
        });
        /* v7.96: ô SL luôn được nối listener, KHÔNG còn nằm trong `if (row)` — dòng nào không tìm thấy
           trong state (idx lệch) thì trước đây im lặng không cộng vào đâu cả; nay vẫn cập nhật "Tổng". */
        const oSl = rowEl.querySelector('.ktgv-sl');
        if (oSl) oSl.addEventListener('input', (e) => {
          if (row) row.soLuong = e.target.value;
          capNhatTongKtGiaoViec(cellEl, congDoanMayId);
        });
        rowEl.querySelector('.ktgv-remove').addEventListener('click', () => {
          ktGiaoViecByStage[congDoanMayId] = (ktGiaoViecByStage[congDoanMayId] || []).filter(r => String(r.idx) !== String(idx));
          rowEl.remove();
          capNhatTongKtGiaoViec(cellEl, congDoanMayId);
        });
      }
      cellEl.querySelectorAll('[data-ktgvrow]').forEach(wireRow);
      /* v6.19: nối dây cho các dòng ĐÃ LƯU ngay trong ô này (sửa/xóa tại chỗ, không phải xuống bảng lịch
         sử). Gọi API sửa/xóa dòng PhanCongMay theo ID — 2 route đó từ v6.18 đã theo phân quyền. */
      cellEl.querySelectorAll('.ktgv-srow').forEach(srow => {
        const pcmId = srow.dataset.pcmid;
        const p = phanCongMayList.find(x => String(x.ID) === String(pcmId));
        wireSearchableSelect('ktgvs_' + pcmId, nhanVienMay, 'NhanVienID', x => x.HoTen);
        // v7.96: sửa SL của dòng ĐÃ LƯU cũng cập nhật "Tổng" ngay lúc gõ, không chờ bấm 💾.
        const oSlS = srow.querySelector('.ktgvs-sl');
        if (oSlS) oSlS.addEventListener('input', () => capNhatTongKtGiaoViec(cellEl, congDoanMayId));
        const bLuu = srow.querySelector('.ktgvs-luu');
        if (bLuu) bLuu.addEventListener('click', async () => {
          const nvId = getSearchableValue('ktgvs_' + pcmId);
          const sl = srow.querySelector('.ktgvs-sl').value;
          if (!nvId) { toast('Chưa chọn nhân viên cho dòng này.', 'error'); return; }
          try {
            await apiPut(`/api/qlsx/orders/${encodeURIComponent(maDH)}/phancongmay/${pcmId}`, { nhanVienId: nvId, soLuong: sl || 0 });
            if (p) { p.NhanVienID = nvId; p.SoLuong = Number(sl) || 0; const nv = nhanVienMay.find(x => String(x.NhanVienID) === String(nvId)); if (nv) p.TenNhanVien = nv.HoTen; }
            toast('Đã lưu lại dòng giao việc.', 'success');
            capNhatTongKtGiaoViec(cellEl, congDoanMayId);   // v7.96
            lamMoiBangLichSuMay();
          } catch (err) { toast(err.message, 'error'); }
        });
        const bXoa = srow.querySelector('.ktgvs-xoa');
        if (bXoa) bXoa.addEventListener('click', async () => {
          if (!confirm(`Xóa dòng đã giao cho "${p ? p.TenNhanVien : ''}" (${p ? fmtNumber(p.SoLuong) : ''})?\nLương khoán may của người này sẽ giảm tương ứng.`)) return;
          try {
            await apiDelete(`/api/qlsx/orders/${encodeURIComponent(maDH)}/phancongmay/${pcmId}`);
            phanCongMayList = phanCongMayList.filter(x => String(x.ID) !== String(pcmId));
            srow.remove();
            toast('Đã xóa dòng giao việc.', 'success');
            capNhatTongKtGiaoViec(cellEl, congDoanMayId);   // v7.96
            lamMoiBangLichSuMay();
          } catch (err) { toast(err.message, 'error'); }
        });
      });
      cellEl.querySelector('.ktgv-add').addEventListener('click', () => {
        const idx = ++ktGiaoVienIdx;
        if (!ktGiaoViecByStage[congDoanMayId]) ktGiaoViecByStage[congDoanMayId] = [];
        const row = { idx, nhanVienId: '', soLuong: '' };
        ktGiaoViecByStage[congDoanMayId].push(row);
        cellEl.querySelector('.ktgv-rows').insertAdjacentHTML('beforeend', ktGiaoViecMiniRowHtml(congDoanMayId, row));
        wireRow(cellEl.querySelector(`[data-ktgvrow][data-idx="${idx}"]`));
        capNhatTongKtGiaoViec(cellEl, congDoanMayId);   // v7.96
      });
      // v7.96: sơn số thật lên dòng "Tổng" NGAY sau khi nối dây (HTML để 0) — cả 2 đường vào đều gọi
      // wireKtGiaoViecCell (Kỹ thuật: wireCongDoanMayChon; May: wireCongDoanMayReadonly) nên chỉ cần
      // đặt ở đây là đủ cho cả hai màn, không phải nhớ gọi thêm ở chỗ vẽ.
      capNhatTongKtGiaoViec(cellEl, congDoanMayId);
    }
    // v5.7: them cot thu 5 "Nhân viên & SL" (ktGiaoViecCellHtml) + BAT BUOC ep khoang cach dong deu nhau
    // qua inline style (margin-bottom/padding-bottom/border-bottom co dinh, KHONG con dua vao CSS
    // ":last-child" nhu truoc) - fix loi "khi chọn thêm công đoạn nhảy lên 2 dòng khi chọn 1 công đoạn":
    // truoc day dong DUY NHAT (last-child) mat het margin/padding/border nen thap hon han so voi luc co
    // 2+ dong (dong dau khong con la last-child, bong nhien them lai ~21px) - dinh dang co dinh nay ap
    // dung NHU NHAU bat ke dang co bao nhieu dong, khong con do "nhay".
    // v5.13 (muc 1.2.1.3, yeu cau "Kỹ thuật... không cần hiện phần giao cho nhân viên (Nhà Làm), chỉ
    // thể hiện ở công đoạn May"): them tham so hideGiaoViec (mac dinh false/undefined, GIU NGUYEN hanh
    // vi cu) - Ky thuat goi voi true (an cot "Nhân viên & SL" + luoi 5 cot con 4 cot), May goi KHONG
    // tham so (van hien du nhu truoc, KHONG doi - xem renderMayCongDoanMayArea). Them/xoa/sua don gia/he
    // so cong doan may van hoat dong Y HET o ca 2 noi (khong bi anh huong boi tham so nay).
    function congDoanMayExistingRowsHtml(hideGiaoViec) {
      const cols = hideGiaoViec ? '1.5fr .8fr .8fr 26px' : '1.5fr .8fr .8fr 1.6fr 26px';
      // v5.16 (muc 2.1.1, yeu cau "có thể sửa công đoạn vừa thêm"): TenCongDoan gio la o go-tim SUA
      // DUOC (truoc day la <div> chi doc, chi Don gia/He so sua duoc) - danh sach goi y la TOAN BO danh
      // muc TRU cac dong DA chon o CAC dong KHAC (giu lai chinh dong nay de van hien dung lua chon hien
      // tai). Xem onResolve tuong ung trong wireCongDoanMayChon() - doi lua chon se lam moi ca
      // DonGia/HeSo theo mac dinh cua cong doan MOI (khong giu gia cu, tranh nham lan).
      return congDoanMayDaChon.map(c => {
        const optionsForRow = congDoanMayList.filter(x => String(x.CongDoanMayID) === String(c.CongDoanMayID) || !congDoanMayDaChon.some(y => String(y.CongDoanMayID) === String(x.CongDoanMayID)));
        return `<div class="row-item" data-cdmrow data-cdmid="${c.CongDoanMayID}" style="grid-template-columns:${cols};align-items:start;margin-bottom:10px;padding-bottom:10px;border-bottom:1px dashed var(--border);">
          <div>${searchableSelectHtml('cdmEdit_' + c.CongDoanMayID, optionsForRow, 'CongDoanMayID', x => x.TenCongDoan + (x.MaCongDoan ? ' (' + x.MaCongDoan + ')' : ''), c.CongDoanMayID)}</div>
          <div><label style="font-size:11px;color:#5f6368;display:block;">Đơn giá</label><input type="number" step="0.01" min="0" class="km-dongia" value="${c.DonGia ?? 0}"></div>
          <div><label style="font-size:11px;color:#5f6368;display:block;">Hệ số</label><input type="number" step="0.0001" min="0" class="km-heso" value="${c.HeSo ?? 1}"></div>
          ${hideGiaoViec ? '' : `<div><label style="font-size:11px;color:#5f6368;display:block;">Nhân viên &amp; SL</label>${ktGiaoViecCellHtml(c.CongDoanMayID)}</div>`}
          <div style="padding-top:6px;"><button type="button" class="btn small danger km-remove" data-id="${c.CongDoanMayID}">X</button></div>
        </div>`;
      }).join('') || '<div class="empty-hint" style="margin-bottom:10px;">Chưa chọn công đoạn may nào.</div>';
    }
    function congDoanMayChonHtml(hideGiaoViec) {
      if (!congDoanMayList.length) return '<div class="empty-hint">Chưa có danh mục công đoạn may (vào tab "Đơn giá công đoạn may" để khai báo).</div>';
      const conLai = congDoanMayList.filter(c => !congDoanMayDaChon.some(x => String(x.CongDoanMayID) === String(c.CongDoanMayID)));
      const cols = hideGiaoViec ? '1.5fr .8fr .8fr 26px' : '1.5fr .8fr .8fr 1.6fr 26px';
      return `<div class="row-repeater">
          <div class="row-item" style="grid-template-columns:${cols};font-weight:600;font-size:12px;color:#5f6368;">
            <div>Công đoạn may</div><div>Đơn giá (đơn này)</div><div>Hệ số</div>${hideGiaoViec ? '' : '<div>Nhân viên &amp; SL (Nhà Làm)</div>'}<div></div>
          </div>
          <div id="cdmBox">${congDoanMayExistingRowsHtml(hideGiaoViec)}</div>
        </div>
        <div class="form-row" style="margin-top:6px;"><label>+ Thêm công đoạn may (gõ để tìm)</label>
          <div style="display:flex;gap:4px;align-items:center;">
            <div style="flex:1;">${conLai.length ? searchableSelectHtml('cdmAdd', conLai, 'CongDoanMayID', c => c.TenCongDoan + (c.MaCongDoan ? ' (' + c.MaCongDoan + ')' : '')) : '<div class="empty-hint">Đã chọn hết toàn bộ danh mục công đoạn may.</div>'}</div>
            <!-- v5.16 (muc 2.1.4): "+ Mới" them nhanh cong doan may CHUA CO trong danh muc, giong het
                 pattern addLoaiVaiInline o Ra lenh SX (xem wireCongDoanMayChon). -->
            <button type="button" class="btn small secondary cdm-addnew" title="Thêm công đoạn may mới vào danh mục">+ Mới</button>
          </div>
        </div>
        <!-- v5.16 (muc 2.1.2): "Lưu công đoạn" - luu ngay danh sach da chon, doc lap voi nut Gửi chinh
             cua form Ghi nhan tien do, cung pattern voi "Lưu nhà gia công"/"Lưu sơ đồ" da co. -->
        <div style="margin-top:8px;"><button type="button" class="btn small" id="btnSaveCongDoanMay">💾 Lưu công đoạn</button></div>`;
    }
    function wireCongDoanMayChon(renderAreaFn) {
      const cdmBox = modal.querySelector('#cdmBox');
      if (!cdmBox) return;
      // v5.7: dong bo NGAY .km-dongia/.km-heso nguoi dung dang go vao state congDoanMayDaChon (truoc day
      // CHI doc luc render, khong bao gio ghi nguoc) - fix loi "chọn công đoạn tiếp theo phải nhập liệu
      // lại từ đầu": moi lan them/bot 1 dong, renderAreaFn ve lai TOAN BO khu vuc tu DUNG state cu, xoa
      // mat gia tri vua go nhung CHUA kip ghi vao state truoc do.
      cdmBox.querySelectorAll('[data-cdmrow]').forEach(rowEl => {
        const id = rowEl.dataset.cdmid;
        const entry = congDoanMayDaChon.find(c => String(c.CongDoanMayID) === String(id));
        if (entry) {
          rowEl.querySelector('.km-dongia').addEventListener('input', (e) => { entry.DonGia = e.target.value; });
          rowEl.querySelector('.km-heso').addEventListener('input', (e) => { entry.HeSo = e.target.value; });
          // v5.16 (muc 2.1.1): doi lua chon cong doan CUA DONG NAY - lam moi TOAN BO nhan dang
          // (CongDoanMayID/TenCongDoan/MaCongDoan) + gia/he so ve MAC DINH cua cong doan MOI.
          const optionsForRow = congDoanMayList.filter(x => String(x.CongDoanMayID) === String(id) || !congDoanMayDaChon.some(y => String(y.CongDoanMayID) === String(x.CongDoanMayID)));
          wireSearchableSelect('cdmEdit_' + id, optionsForRow, 'CongDoanMayID', x => x.TenCongDoan + (x.MaCongDoan ? ' (' + x.MaCongDoan + ')' : ''), (match) => {
            if (!match || String(match.CongDoanMayID) === String(entry.CongDoanMayID)) return;
            if (congDoanMayDaChon.some(c => c !== entry && String(c.CongDoanMayID) === String(match.CongDoanMayID))) {
              toast('Công đoạn này đã được chọn ở dòng khác.', 'error');
              setTimeout(() => renderAreaFn(), 0);
              return;
            }
            entry.CongDoanMayID = match.CongDoanMayID;
            entry.TenCongDoan = match.TenCongDoan;
            entry.MaCongDoan = match.MaCongDoan;
            entry.DonGia = match.DonGia ?? 0;
            entry.HeSo = match.HeSo ?? 1;
            setTimeout(() => renderAreaFn(), 0);
          });
        }
        const ktgvCell = rowEl.querySelector('[data-ktgvcell]');
        if (ktgvCell) wireKtGiaoViecCell(ktgvCell, id);
      });
      cdmBox.querySelectorAll('.km-remove').forEach(btn => btn.addEventListener('click', () => {
        congDoanMayDaChon = congDoanMayDaChon.filter(c => String(c.CongDoanMayID) !== String(btn.dataset.id));
        // v5.7: hoan render sang tick sau (setTimeout 0) - xem giai thich chi tiet o onResolve ben duoi
        // (cung 1 nguyen nhan/cung 1 huong fix cho loi UNIQUE KEY khi luu cong doan may).
        setTimeout(() => renderAreaFn(), 0);
      }));
      if (modal.querySelector('#cdmAdd_text')) {
        const conLai = congDoanMayList.filter(c => !congDoanMayDaChon.some(x => String(x.CongDoanMayID) === String(c.CongDoanMayID)));
        wireSearchableSelect('cdmAdd', conLai, 'CongDoanMayID', c => c.TenCongDoan + (c.MaCongDoan ? ' (' + c.MaCongDoan + ')' : ''), (match) => {
          if (!match) return;
          // v5.7: chan THEM TRUNG (fix goc loi "Violation of UNIQUE KEY constraint 'UQ_DonHangCongDoanMay'"
          // khi luu cong doan may) - phong truong hop hiem o go-tim tu ban phat sinh THEM 1 su kien cho
          // CUNG 1 lan chon (xem giai thich chi tiet trong HUONG_DAN_CAI_DAT.md). Day la lop chan o STATE,
          // doc lap voi lop chan them o backend (PUT /congdoanmay da them de-dup + transaction).
          if (congDoanMayDaChon.some(c => String(c.CongDoanMayID) === String(match.CongDoanMayID))) return;
          congDoanMayDaChon = [...congDoanMayDaChon, { CongDoanMayID: match.CongDoanMayID, TenCongDoan: match.TenCongDoan, MaCongDoan: match.MaCongDoan, DonGia: match.DonGia ?? 0, HeSo: match.HeSo ?? 1 }];
          // v5.7: hoan render sang tick SAU (setTimeout 0) thay vi goi renderAreaFn() NGAY LAP TUC trong
          // luc con dang xu ly su kien input/change cua chinh o tim kiem vua chon - day la nguyen nhan
          // GOC cua loi UNIQUE KEY khi luu: go 1 node dang duoc trinh duyet xu ly du lieu (focus, gia tri
          // vua doi) NGAY GIUA luc no dang phat su kien khien trinh duyet tu phat sinh THEM 1 su kien
          // 'change' de "chot" gia tri truoc khi node bi go khoi DOM - su kien phu nay goi lai CHINH
          // onResolve() lan 2 cho CUNG 1 lan chon, day trung CongDoanMayID vao mang state. Doi 1 tick
          // (setTimeout 0) de su kien hien tai xu ly xong HOAN TOAN roi moi go/ve lai DOM.
          setTimeout(() => renderAreaFn(), 0);
        });
      }
      // v5.16 (muc 2.1.4): "+ Mới" them nhanh 1 cong doan may MOI vao danh muc chung (giong
      // addLoaiVaiInline). Khac addLoaiVaiInline o cho: chon-la-them-luon cho don hang nay NGAY (khong
      // chi dien vao o tim cho roi cho nguoi dung tu chon lai) - vi ngu canh o day la "dang chon cong
      // doan cho don hang", nen tao xong la coi nhu da chon.
      const addNewBtn = modal.querySelector('.cdm-addnew');
      if (addNewBtn) addNewBtn.addEventListener('click', async () => {
        const ten = prompt('Tên công đoạn may mới:');
        if (!ten || !ten.trim()) return;
        try {
          const res = await apiPost('/api/qlsx/macongdoan', { tenCongDoan: ten.trim() });
          congDoanMayList.push(res.data);
          if (!congDoanMayDaChon.some(c => String(c.CongDoanMayID) === String(res.data.CongDoanMayID))) {
            congDoanMayDaChon = [...congDoanMayDaChon, { CongDoanMayID: res.data.CongDoanMayID, TenCongDoan: res.data.TenCongDoan, MaCongDoan: res.data.MaCongDoan, DonGia: res.data.DonGia ?? 0, HeSo: res.data.HeSo ?? 1 }];
          }
          toast('Đã thêm công đoạn "' + res.data.TenCongDoan + '".', 'success');
          renderAreaFn();
        } catch (err) { toast(err.message, 'error'); }
      });
      // v5.16 (muc 2.1.2): "Lưu công đoạn" - doc THANG tu state congDoanMayDaChon (da dong bo qua cac
      // listener .km-dongia/.km-heso/cdmEdit_ o tren nen luon la gia tri MOI NHAT tren man hinh), luu
      // NGAY qua PUT /congdoanmay - KHONG cho nguoi dung phai bam "Gửi" ca form moi luu duoc.
      const btnSaveCdm = modal.querySelector('#btnSaveCongDoanMay');
      if (btnSaveCdm) btnSaveCdm.addEventListener('click', async () => {
        const cdmItems = congDoanMayDaChon.map(c => ({ congDoanMayId: c.CongDoanMayID, donGia: c.DonGia, heSo: c.HeSo }));
        try {
          await apiPut(`/api/qlsx/orders/${maDH}/congdoanmay`, { items: cdmItems });
          toast('Đã lưu công đoạn may.', 'success');
        } catch (err) { toast('Lỗi khi lưu công đoạn may: ' + err.message, 'error'); }
      });
    }
    // v5.24 (muc 1.1.1, "thêm trường đơn giá Giao gia công. Thêm nhiều dòng đơn giá" - theo lam ro cua
    // nguoi dung: "Danh mục hạng mục gia công (giống công đoạn may)"): mirror dung congDoanMayChonHtml()/
    // wireCongDoanMayChon() o tren, bo cot "Nhân viên & SL" (khong ap dung - viec giao nhan vien VAN CHI
    // o cong doan May, khong doi tu v5.23, xac nhan qua cau hoi lam ro). Day la 1 khai bao GIA THAM KHAO/
    // KE HOACH rieng o Ky thuat cho hang muc gia cong, DOC LAP voi "Nhà gia công chi tiết" (chon TUNG NHA
    // + gia + SL rieng, nhap tai cong doan 'GC') - 2 co che khong lien ket voi nhau.
    function hangMucGiaCongExistingRowsHtml() {
      return hangMucGiaCongDaChon.map(c => {
        const optionsForRow = hangMucGiaCongList.filter(x => String(x.HangMucGiaCongID) === String(c.HangMucGiaCongID) || !hangMucGiaCongDaChon.some(y => String(y.HangMucGiaCongID) === String(x.HangMucGiaCongID)));
        return `<div class="row-item" data-hmgcrow data-hmgcid="${c.HangMucGiaCongID}" style="grid-template-columns:1.5fr .8fr 26px;align-items:start;margin-bottom:10px;padding-bottom:10px;border-bottom:1px dashed var(--border);">
          <div>${searchableSelectHtml('hmgcEdit_' + c.HangMucGiaCongID, optionsForRow, 'HangMucGiaCongID', x => x.TenHangMuc, c.HangMucGiaCongID)}</div>
          <div><label style="font-size:11px;color:#5f6368;display:block;">Đơn giá</label><input type="number" step="0.01" min="0" class="hmgc-dongia" value="${c.DonGia ?? 0}"></div>
          <div style="padding-top:6px;"><button type="button" class="btn small danger hmgc-remove" data-id="${c.HangMucGiaCongID}">X</button></div>
        </div>`;   // v5.30: bo cot "Hệ số" (yeu cau muc 1) - don gia gia cong khong con he so
      }).join('') || '<div class="empty-hint" style="margin-bottom:10px;">Chưa chọn hạng mục gia công nào.</div>';
    }
    // v5.25 (phan hoi truc tiep, sua bug that su - trang thai truoc do KHONG THE nao tao duoc hang muc
    // DAU TIEN vi ham nay return SOM khi danh sach rong, nut "+ Mới" nam SAU doan return do nen khong
    // bao gio duoc ve): bo han nhanh return-som khi hangMucGiaCongList rong - "+ Mới" gio LUON hien duoc,
    // ke ca lan dau tien chua co hang muc nao trong toan he thong (khong con phu thuoc man hinh danh muc
    // rieng nao - da bi xoa, xem getTabs()).
    function hangMucGiaCongChonHtml() {
      const conLai = hangMucGiaCongList.filter(c => !hangMucGiaCongDaChon.some(x => String(x.HangMucGiaCongID) === String(c.HangMucGiaCongID)));
      const oTimHtml = conLai.length
        ? searchableSelectHtml('hmgcAdd', conLai, 'HangMucGiaCongID', c => c.TenHangMuc)
        : `<div class="empty-hint">${hangMucGiaCongList.length ? 'Đã chọn hết toàn bộ danh mục hạng mục gia công.' : 'Chưa có hạng mục gia công nào — bấm "+ Mới" để thêm.'}</div>`;
      return `<div class="row-repeater">
          <div class="row-item" style="grid-template-columns:1.5fr .8fr 26px;font-weight:600;font-size:12px;color:#5f6368;">
            <div>Hạng mục gia công</div><div>Đơn giá (đơn này)</div><div></div>
          </div>
          <div id="hmgcBox">${hangMucGiaCongExistingRowsHtml()}</div>
        </div>
        <div class="form-row" style="margin-top:6px;"><label>+ Thêm hạng mục gia công (gõ để tìm, hoặc bấm "+ Mới" nếu chưa có trong danh mục)</label>
          <div style="display:flex;gap:4px;align-items:center;">
            <div style="flex:1;">${oTimHtml}</div>
            <button type="button" class="btn small secondary hmgc-addnew" title="Thêm hạng mục gia công mới">+ Mới</button>
          </div>
        </div>
        <div style="margin-top:8px;"><button type="button" class="btn small" id="btnSaveHangMucGiaCong">💾 Lưu đơn giá gia công</button></div>`;
    }
    function wireHangMucGiaCongChon(renderAreaFn) {
      const hmgcBox = modal.querySelector('#hmgcBox');
      if (!hmgcBox) return;
      hmgcBox.querySelectorAll('[data-hmgcrow]').forEach(rowEl => {
        const id = rowEl.dataset.hmgcid;
        const entry = hangMucGiaCongDaChon.find(c => String(c.HangMucGiaCongID) === String(id));
        if (entry) {
          rowEl.querySelector('.hmgc-dongia').addEventListener('input', (e) => { entry.DonGia = e.target.value; });
          const optionsForRow = hangMucGiaCongList.filter(x => String(x.HangMucGiaCongID) === String(id) || !hangMucGiaCongDaChon.some(y => String(y.HangMucGiaCongID) === String(x.HangMucGiaCongID)));
          wireSearchableSelect('hmgcEdit_' + id, optionsForRow, 'HangMucGiaCongID', x => x.TenHangMuc, (match) => {
            if (!match || String(match.HangMucGiaCongID) === String(entry.HangMucGiaCongID)) return;
            if (hangMucGiaCongDaChon.some(c => c !== entry && String(c.HangMucGiaCongID) === String(match.HangMucGiaCongID))) {
              toast('Hạng mục này đã được chọn ở dòng khác.', 'error');
              setTimeout(() => renderAreaFn(), 0);
              return;
            }
            entry.HangMucGiaCongID = match.HangMucGiaCongID;
            entry.TenHangMuc = match.TenHangMuc;
            entry.DonGia = match.DonGia ?? 0;
            entry.HeSo = match.HeSo ?? 1;
            setTimeout(() => renderAreaFn(), 0);
          });
        }
      });
      hmgcBox.querySelectorAll('.hmgc-remove').forEach(btn => btn.addEventListener('click', () => {
        hangMucGiaCongDaChon = hangMucGiaCongDaChon.filter(c => String(c.HangMucGiaCongID) !== String(btn.dataset.id));
        // v5.24: hoan render sang tick sau (setTimeout 0), cung ly do voi wireCongDoanMayChon o tren
        // (tranh loi UNIQUE KEY tu su kien 'change' phu sinh khi go node dang duoc trinh duyet xu ly).
        setTimeout(() => renderAreaFn(), 0);
      }));
      if (modal.querySelector('#hmgcAdd_text')) {
        const conLai = hangMucGiaCongList.filter(c => !hangMucGiaCongDaChon.some(x => String(x.HangMucGiaCongID) === String(c.HangMucGiaCongID)));
        wireSearchableSelect('hmgcAdd', conLai, 'HangMucGiaCongID', c => c.TenHangMuc, (match) => {
          if (!match) return;
          if (hangMucGiaCongDaChon.some(c => String(c.HangMucGiaCongID) === String(match.HangMucGiaCongID))) return;
          hangMucGiaCongDaChon = [...hangMucGiaCongDaChon, { HangMucGiaCongID: match.HangMucGiaCongID, TenHangMuc: match.TenHangMuc, DonGia: match.DonGia ?? 0, HeSo: match.HeSo ?? 1 }];
          setTimeout(() => renderAreaFn(), 0);
        });
      }
      const addNewBtn = modal.querySelector('.hmgc-addnew');
      if (addNewBtn) addNewBtn.addEventListener('click', async () => {
        const ten = prompt('Tên hạng mục gia công mới:');
        if (!ten || !ten.trim()) return;
        try {
          const res = await apiPost('/api/qlsx/hangmucgiacong', { tenHangMuc: ten.trim() });
          hangMucGiaCongList.push(res.data);
          if (!hangMucGiaCongDaChon.some(c => String(c.HangMucGiaCongID) === String(res.data.HangMucGiaCongID))) {
            hangMucGiaCongDaChon = [...hangMucGiaCongDaChon, { HangMucGiaCongID: res.data.HangMucGiaCongID, TenHangMuc: res.data.TenHangMuc, DonGia: res.data.DonGiaMacDinh ?? 0, HeSo: res.data.HeSoMacDinh ?? 1 }];
          }
          toast('Đã thêm hạng mục "' + res.data.TenHangMuc + '".', 'success');
          renderAreaFn();
        } catch (err) { toast(err.message, 'error'); }
      });
      const btnSaveHmgc = modal.querySelector('#btnSaveHangMucGiaCong');
      if (btnSaveHmgc) btnSaveHmgc.addEventListener('click', async () => {
        const hmgcItems = hangMucGiaCongDaChon.map(c => ({ hangMucGiaCongId: c.HangMucGiaCongID, donGia: c.DonGia }));   // v5.30: bo heSo
        try {
          await apiPut(`/api/qlsx/orders/${maDH}/hangmucgiacong`, { items: hmgcItems });
          toast('Đã lưu đơn giá gia công.', 'success');
        } catch (err) { toast('Lỗi khi lưu đơn giá gia công: ' + err.message, 'error'); }
      });
    }
    // v5.23 (yeu cau "hiển thị đơn giá từ công đoạn kỹ thuật đã nhập"): ban CHI DOC cho cong doan May -
    // thay the hoan toan congDoanMayChonHtml() (bang SUA duoc, gom ca chon/them/xoa cong doan may + gia/
    // he so) tung dung o May tu v5.8.1. Chon/sua/them/xoa cong doan may + don gia/he so gio la VIEC RIENG
    // cua Ky thuat (renderStageFields('KT')) - May chi HIEN THI LAI (tham khao, KHONG sua duoc) dung
    // NHUNG GI Ky thuat da luu, CHI con cot "Nhân viên & SL" (ktGiaoViecCellHtml/wireKtGiaoViecCell,
    // KHONG doi gi) la sua duoc - dung tinh than "Ky thuat QUYET DINH gia, May THUC THI giao viec".
    // v5.34c (Giai doan C, muc 6): cong doan may lay tu "Đơn giá công đoạn may" MOI (Tai lieu may). Moi dong
    // dinh danh bang DgmID (= DonHangDonGiaCongDoanMay.ID); don gia mot cai = ThanhTien (Giay gio x He so CD x
    // He so CN). Chi hien Thanh tien/cai (read-only) + Nhan vien & SL (edit). Khong con cot He so rieng.
    function congDoanMayReadonlyHtml() {
      if (!congDoanMayDaChon.length) return '<div class="empty-hint">Đơn hàng chưa có "Đơn giá công đoạn may" nào (khai ở "Tài liệu may/Đóng gói").</div>';
      const rowsHtml = congDoanMayDaChon.map(c => `<div class="row-item" data-cdmrow data-cdmid="${c.DgmID}" style="grid-template-columns:1.6fr 1fr 1.8fr;align-items:start;margin-bottom:10px;padding-bottom:10px;border-bottom:1px dashed var(--border);">
          <div>${escapeHtml(c.TenCongDoan)}</div>
          <div><label style="font-size:11px;color:#5f6368;display:block;">Thành tiền/cái</label><div class="readonly-fact">${fmtNumber(c.DonGia || 0)}</div></div>
          <div><label style="font-size:11px;color:#5f6368;display:block;">Nhân viên &amp; SL</label>${ktGiaoViecCellHtml(c.DgmID)}</div>
        </div>`).join('');
      return `<div class="row-repeater">
          <div class="row-item" style="grid-template-columns:1.6fr 1fr 1.8fr;font-weight:600;font-size:12px;color:#5f6368;">
            <div>Công đoạn may</div><div>Thành tiền/cái (Tài liệu may)</div><div>Nhân viên &amp; SL</div>
          </div>
          <div id="mayCdmBox">${rowsHtml}</div>
        </div>`;
    }
    function wireCongDoanMayReadonly() {
      const cdmBox = modal.querySelector('#mayCdmBox');
      if (!cdmBox) return;
      cdmBox.querySelectorAll('[data-cdmrow]').forEach(rowEl => {
        const ktgvCell = rowEl.querySelector('[data-ktgvcell]');
        if (ktgvCell) wireKtGiaoViecCell(ktgvCell, rowEl.dataset.cdmid);
      });
    }
    // v5.5: liet ke lai TOAN BO "Giao viec noi bo" (PhanCongMay) da tung ghi nhan cho don hang nay
    // (qua nhieu lan Ghi tien do May, khong chi lan gan nhat) - truoc day form nay chi GHI MOI, chua
    // bao gio doc/hien lai duoc gi da giao (xem GET /orders/:maDH/phancongmay). Nut "Sua" CHI hien
    // voi Admin (yeu cau v5.5: "Quyen Admin co the sua ten nhan vien va so luong da giao"), sua NGAY
    // TAI DONG (khong mo modal rieng - modal cua app nay THAY THE chu khong CHONG modal dang mo).
    function phanCongMayExistingTableHtml() {
      if (!phanCongMayList.length) return '<div class="empty-hint">Chưa giao việc nội bộ nào cho đơn hàng này.</div>';
      // v5.6: p.TenMau co the rong (mau khong con bat buoc chon o dong giao viec - xem giaoViecRowHtml)
      // - hien "-" thay vi de trong mo ho.
      const rowsHtml = phanCongMayList.map((p, __i) => `<tr data-pcmrow data-id="${p.ID}">
          <td style="text-align:center;">${__i + 1}</td>
          <td>${fmtDate(p.NgayGhiNhan)}</td><td class="pcm-nv">${escapeHtml(p.TenNhanVien)}</td>
          <td>${escapeHtml(p.TenCongDoan || '')}</td><td>${escapeHtml(p.TenMau || '-')}</td><td class="pcm-sl">${fmtNumber(p.SoLuong)}</td>
          ${/* v6.18: nút Sửa/Xóa theo QUYỀN của chức năng "Ghi nhận tiến độ" (trước là cứng Admin-only nên
               không phân quyền được). Backend cũng đã đổi sang requirePermission edit/delete. */''}
          <td>${coQuyenSuaTienDo() ? `<button type="button" class="btn small secondary pcm-edit" data-id="${p.ID}">Sửa</button> ` : ''}${coQuyenXoaTienDo() ? `<button type="button" class="btn small danger pcm-del" data-id="${p.ID}">Xóa</button>` : ''}</td>
        </tr>`).join('');
      const table = `<table><thead><tr><th style="width:38px;">STT</th><th>Ngày</th><th>Nhân viên</th><th>Công đoạn may</th><th>Màu</th><th>SL</th><th></th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
      return phanCongMayList.length > 7 ? `<div style="max-height:260px;overflow-y:auto;">${table}</div>` : table;
    }
    function wirePhanCongMayEdit(box) {
      if (!coQuyenSuaTienDo() && !coQuyenXoaTienDo()) return;   // v6.18
      box.querySelectorAll('.pcm-edit').forEach(btn => btn.addEventListener('click', () => {
        const tr = btn.closest('[data-pcmrow]');
        const row = phanCongMayList.find(p => String(p.ID) === btn.dataset.id);
        if (!row || !tr) return;
        tr.querySelector('.pcm-nv').innerHTML = `<select class="pcm-edit-nv">${opt(nhanVienMay, 'NhanVienID', 'HoTen', row.NhanVienID)}</select>`;
        tr.querySelector('.pcm-sl').innerHTML = `<input type="number" min="0" class="pcm-edit-sl" value="${row.SoLuong}" style="width:70px;">`;
        btn.outerHTML = `<button type="button" class="btn small pcm-save" data-id="${row.ID}">Lưu</button>`;
        tr.querySelector('.pcm-save').addEventListener('click', async () => {
          try {
            await apiPut(`/api/qlsx/orders/${maDH}/phancongmay/${row.ID}`, {
              nhanVienId: tr.querySelector('.pcm-edit-nv').value,
              soLuong: tr.querySelector('.pcm-edit-sl').value
            });
            toast('Đã lưu.', 'success');
            const fresh = await apiGet(`/api/qlsx/orders/${maDH}/phancongmay`);
            phanCongMayList = fresh.data || [];
            renderStageFields('May');
          } catch (err) { toast(err.message, 'error'); }
        });
      }));
      // v5.30 (muc 4): nut "Xóa" canh "Sửa" (Admin) - xoa han 1 dong giao viec noi bo da ghi nhan.
      box.querySelectorAll('.pcm-del').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm('Xóa dòng giao việc nội bộ này?')) return;
        try {
          await apiDelete(`/api/qlsx/orders/${maDH}/phancongmay/${btn.dataset.id}`);
          phanCongMayList = phanCongMayList.filter(p => String(p.ID) !== String(btn.dataset.id));
          toast('Đã xóa.', 'success'); renderStageFields('May');
        } catch (err) { toast(err.message, 'error'); }
      }));
    }

    // v5.8.1 (ban dau - "y nguyên bảng ở công đoạn Kỹ Thuật"): bang "Cong doan may da chon" o CONG ĐOẠN
    // MAY tung dung LAI Y NGUYEN congDoanMayChonHtml()/wireCongDoanMayChon() (sua duoc gia/he so/them/xoa,
    // y het Ky thuat). v5.23 (yeu cau "hiển thị đơn giá từ công đoạn kỹ thuật đã nhập"): DAO NGUOC quyet
    // dinh nay - May gio dung congDoanMayReadonlyHtml()/wireCongDoanMayReadonly() (CHI DOC gia/he so, chi
    // "Nhân viên & SL" con sua duoc) - xem 2 ham do dinh nghia ngay sau wireCongDoanMayChon(), va
    // renderStageFields('MAY') + submit handler ben duoi.

    // v5.0: 1 dong = 1 cay vai da duoc "Giao vai san xuat" cho don hang nay. STT cay goi y theo thu tu
    // A, B, C... nguoi dung co the sua lai. SL cai = SL lop * he so quy doi, tinh truc tiep tren trinh
    // duyet de hien thi ngay (gia tri thuc gui len server tinh lai 1 lan nua cho chac).
    // v5.2: them tieu de (label) ro rang cho tung o + cot "KG/mét đã dùng".
    // v5.13 (muc 1.2.2.2, yeu cau "Trường hệ số không cần nhập lấy luôn từ công đoạn Ra lệnh sx"): bo o
    // nhap ".cat-heso" tung dong, thay bang hien THAM KHAO he so DUY NHAT cua don hang (heSoQuyDoiDonHang,
    // khai bao o Ra lenh SX - xem const o dau openProgressForm) - moi cay vai dung CHUNG 1 he so, khong
    // con nhap/sua duoc tai day. recalcRow()/recalcTotal() (wireCatCayRows ben duoi) doi theo.
    // v5.18 (muc 1.2.2/1.2.3): bo cong doan "Giao vải" (GV) khoi Ghi nhan tien do (xem tinhNextStage()
    // o qlsx.js) - da xoa renderGiaoVaiBox/gvExistingRowsHtml/gvAddRowHtml/wireGiaoVaiBox (dead code sau
    // khi GV khong con trong danh sach cong doan chon duoc - xem `stages` o dau openProgressForm). Cay
    // vai cho cong doan "Cắt" gio lay tu giaoVaiList = detail.giaoVai, nhung BAN THAN detail.giaoVai o
    // backend da doi nguon sang Phieu xuat kho vai THAT (getVaiCayDaXuatChoDon() trong qlsx.js) thay vi
    // GiaoVaiSanXuat "giao tam" - ten bien giu nguyen de it thay doi nhat, chi y nghia du lieu da doi.
    //
    // v5.18 (muc 1.2.3, yeu cau "cho phép chọn cây vải được xuất cho đơn hàng đó để cho vào sơ đồ đó...
    // hiện tại đang hiện sẵn cây vải được xuất vào đơn hàng"): THAY viec map TOAN BO giaoVaiList thanh 1
    // dong co san moi lan render (van hien HET moi cay, du dung hay khong dung so do dang nhap) bang 1 co
    // che THEM tung dong TUONG MINH - nguoi dung tu chon dung cay (trong so cay DA XUAT that cho don
    // hang) can dua vao, giong pattern "Giao vai" cu vua bi go (searchableSelectHtml + nut "+ Thêm dòng")
    // thay vi 1 danh sach tinh luon hien HET moi cay.
    /* v9.24 (Nguyen): ô chọn cây ở công đoạn Cắt phải nói cả KG LẪN MÉT — vải quản lý theo kg hoặc
       theo mét tùy loại, chỉ đọc mã cây thì người cắt phải tra ngược sang kho vải.
       Số lấy theo ĐÚNG DÒNG phiếu xuất (KGGiao/MetGiao), tức phần ĐÃ CẤP cho lệnh này — không phải
       số của cả cây lúc nhập. Mét trống (cây chỉ quản theo kg) thì không in chữ thừa. */
    function labelForGiaoVai(r) {
      const n = chuoiNgayXuat(r);
      const ngay = n ? `, xuất ${n}` : '';
      const so = soKgMet(r.KGGiao, r.MetGiao);
      return `${r.MaCay} — ${r.TenLoaiVai || ''} ${r.TenMau || ''} (đã xuất ${so || '—'}${ngay})`;
    }
    let catPickIdx = 0;
    /* v6.01 — GIẬT CẤP: cột SL cái cắt giật cấp của từng cây/bàn cắt. Mặc định KHÔNG hiện (đa số bàn cắt
       không giật cấp); tick "Có cắt giật cấp" mới hiện cột. Giật cấp KHÔNG cộng vào số lớp — chỉ cộng vào
       TỔNG SL CÁI của bàn cắt (nên nó nằm ngoài mọi phép tính theo lớp: bảng kê BTP và lương trải vải cắt
       KHÔNG đổi). Bỏ tick thì xóa luôn số đã gõ để không âm thầm gửi lên số đang bị ẩn. */
    let catCoGiatCap = false;
    /* Ẩn 1 ô trong grid bằng display:none làm các ô SAU đó nhận sai bề rộng cột (ô Ảnh cần 120px sẽ tụt
       xuống 90px, hộp chọn file bị tràn) → phải đổi luôn grid-template-columns của từng dòng theo trạng
       thái tick, chứ không chỉ ẩn ô. Bỏ tick = trở về ĐÚNG bố cục cũ trước v6.01. */
    const CAT_COT_CO_GC = '2fr 70px 90px 90px 85px 110px 90px 120px auto';
    const CAT_COT_KHONG_GC = '2fr 70px 90px 90px 110px 90px 120px auto';
    function catGiatCapToggleHtml(id) {
      return `<label class="chk-item" style="font-weight:normal;margin:4px 0;">
        <input type="checkbox" class="cat-gc-toggle" id="${id}" ${catCoGiatCap ? 'checked' : ''}>
        Có cắt giật cấp (ghi số CÁI — không tính vào số lớp)</label>`;
    }
    function wireGiatCapToggle(scopeEl, recalcFn) {
      const chk = scopeEl.querySelector('.cat-gc-toggle');
      if (!chk) return;
      const apDung = () => {
        catCoGiatCap = chk.checked;
        scopeEl.querySelectorAll('.gc-cell').forEach(el => { el.style.display = catCoGiatCap ? '' : 'none'; });
        scopeEl.querySelectorAll('[data-catpickrow]').forEach(r => { r.style.gridTemplateColumns = catCoGiatCap ? CAT_COT_CO_GC : CAT_COT_KHONG_GC; });
        if (!catCoGiatCap) {
          let coSo = false;
          scopeEl.querySelectorAll('.cat-giatcap').forEach(i => { if (Number(i.value) > 0) coSo = true; i.value = ''; });
          if (coSo) toast('Đã bỏ cột giật cấp — số cái giật cấp đã gõ được xóa.', 'success');
        }
        if (recalcFn) recalcFn();
      };
      chk.addEventListener('change', apDung);
      apDung();
    }
    // v5.42: ẩn cây vải ĐÃ CHỌN ở picker khác khỏi danh sách của picker hiện tại (không cho chọn trùng).
    // Quét mọi picker đang hiển thị (form phẳng / sơ đồ đang mở) + cây đã chọn ở sơ đồ KHÁC
    // (catCrossSoDoChosen do renderCatMultiSoDo cấp; form phẳng để mặc định rỗng). Giữ lại cây của
    // CHÍNH picker đó để không tự loại bỏ giá trị đang chọn.
    let catCrossSoDoChosen = () => [];
    function catChosenExcept(selfId) {
      const set = new Set();
      modal.querySelectorAll('[data-catpickrow]').forEach(rowEl => {
        const id = 'catpick_' + rowEl.dataset.idx;
        if (id === selfId) return;
        const v = getSearchableValue(id);
        if (v) set.add(String(v));
      });
      (catCrossSoDoChosen() || []).forEach(v => { if (v) set.add(String(v)); });
      return set;
    }
    function catAvailListFor(selfId) {
      const chosen = catChosenExcept(selfId);
      const own = String(getSearchableValue(selfId) || '');
      return giaoVaiList.filter(c => { const idc = String(c.CayID); return idc === own || !chosen.has(idc); });
    }
    function catPickRowHtml(pre) {
      const p = pre || {};
      const idx = ++catPickIdx;
      /* v5.87: thêm ô CHỤP/TẢI ẢNH cho TỪNG CÂY VẢI. `capture="environment"` -> điện thoại mở thẳng
         camera sau; máy tính vẫn là hộp chọn file bình thường. Ảnh tải lên ngay khi chọn, chỉ giữ lại
         ĐƯỜNG DẪN trong ô ẩn .cat-anh (đọc lúc Gửi). */
      return `<div class="row-item" style="grid-template-columns:${catCoGiatCap ? CAT_COT_CO_GC : CAT_COT_KHONG_GC};" data-catpickrow data-idx="${idx}">
          <div class="form-row"><label>Cây vải (đã xuất cho đơn)</label>${searchableSelectHtml('catpick_' + idx, giaoVaiList, 'CayID', labelForGiaoVai, p.cayId || '')}</div>
          <div class="form-row"><label>STT</label><input type="text" class="cat-stt" value="${escapeHtml(p.sttCay || '')}"></div>
          <div class="form-row"><label>SL lớp</label><input type="number" min="0" class="cat-lop" value="${p.soLuongLop || ''}"></div>
          ${/* v6.08: HỆ SỐ SỬA ĐƯỢC ngay tại dòng (trước là ô chỉ đọc lấy từ Ra lệnh SX — v5.13 đã bỏ ô nhập
               này, nay mở lại theo yêu cầu). Mặc định vẫn là hệ số của đơn; sửa dòng nào chỉ ảnh hưởng SL
               cái của DÒNG ĐÓ. Bảng TienDoCatChiTietCay vốn đã có cột HeSoQuyDoi riêng từng cây nên không
               cần đổi CSDL. Bỏ trống / nhập ≤ 0 -> máy chủ tự dùng lại hệ số của đơn. */''}
          ${/* v9.42: mặc định nay lấy từ TÁCH DẢI nếu lệnh có tách — xem khối ghi chú heSoMacDinhCay. */''}
          <div class="form-row"><label>Hệ số (sửa được)</label>
            <input type="number" min="0" step="0.001" class="cat-heso" value="${p.heSoQuyDoi || heSoMacDinhCay}" title="Mặc định lấy từ ${escapeHtml(nguonHeSoMacDinh)} — sửa được cho riêng dòng này">
            <div class="cat-heso-canhbao" style="font-size:11px;color:#c0392b;line-height:1.3;margin-top:2px;"></div></div>
          ${/* v6.01: cột giật cấp — ẩn/hiện theo ô tick "Có cắt giật cấp" (xem wireGiatCapToggle). */''}
          <div class="form-row gc-cell" style="${catCoGiatCap ? '' : 'display:none;'}"><label>Giật cấp (cái)</label><input type="number" min="0" class="cat-giatcap" value="${p.soCaiGiatCap || ''}"></div>
          <div class="form-row"><label>KG/mét đã dùng</label><input type="number" min="0" step="0.01" class="cat-kgmet" value="${p.kgMetSuDung || ''}"></div>
          <div class="form-row"><label>SL cái</label><div class="readonly-fact cat-cai-val">0</div></div>
          <div class="form-row"><label>Ảnh cây vải</label>
            <input type="hidden" class="cat-anh" value="${escapeHtml(p.anhCay || '')}">
            <input type="file" accept="image/*" capture="environment" class="cat-anh-file" style="font-size:11px;max-width:118px;">
            <div class="cat-anh-xem" style="margin-top:3px;">${p.anhCay ? `<a href="${escapeHtml(p.anhCay)}" target="_blank"><img src="${escapeHtml(p.anhCay)}" style="width:46px;height:46px;object-fit:cover;border-radius:4px;"></a>` : ''}</div>
          </div>
          <div class="form-row"><button type="button" class="btn small danger catpick-remove">X</button></div>
        </div>`;
    }
    // 1 dong: gan searchable-select (chon cay trong giaoVaiList) + tinh lai SL cai khi go SL lop + nut
    // xoa dong (giu lai it nhat 1 dong trong khu vuc de luon co cho them cay tiep). recalcFn do noi goi
    // truyen vao - khac nhau giua form phang (0/1 so do) va tung khoi so do rieng (renderCatMultiSoDo).
    function wireCatPickRow(rowEl, recalcFn) {
      // v5.42: truyền list dạng HÀM để lọc động — ẩn cây đã chọn ở picker khác (kể cả sơ đồ khác).
      wireSearchableSelect('catpick_' + rowEl.dataset.idx, () => catAvailListFor('catpick_' + rowEl.dataset.idx), 'CayID', labelForGiaoVai, recalcFn);
      rowEl.querySelector('.cat-lop').addEventListener('input', recalcFn);
      const oGC = rowEl.querySelector('.cat-giatcap');   // v6.01
      if (oGC) oGC.addEventListener('input', recalcFn);
      const oHS = rowEl.querySelector('.cat-heso');      // v6.08
      if (oHS) oHS.addEventListener('input', recalcFn);
      // v5.87: chọn/chụp ảnh -> tải lên NGAY, giữ đường dẫn vào ô ẩn và hiện ảnh nhỏ để biết đã có ảnh.
      const oFile = rowEl.querySelector('.cat-anh-file');
      if (oFile) oFile.addEventListener('change', async () => {
        const f = oFile.files && oFile.files[0];
        if (!f) return;
        try {
          const url = await uploadFile(f, 'cat');
          rowEl.querySelector('.cat-anh').value = url;
          rowEl.querySelector('.cat-anh-xem').innerHTML = `<a href="${escapeHtml(url)}" target="_blank"><img src="${escapeHtml(url)}" style="width:46px;height:46px;object-fit:cover;border-radius:4px;"></a>`;
        } catch (err) { toast(err.message, 'error'); }
      });
      rowEl.querySelector('.catpick-remove').addEventListener('click', () => {
        const siblings = rowEl.parentElement.querySelectorAll('[data-catpickrow]');
        if (siblings.length > 1) rowEl.remove();
        else {
          rowEl.querySelectorAll('input').forEach(i => { i.value = ''; });
          const textEl = document.getElementById('catpick_' + rowEl.dataset.idx + '_text');
          const valEl = document.getElementById('catpick_' + rowEl.dataset.idx + '_val');
          if (textEl) textEl.value = '';
          if (valEl) valEl.value = '';
        }
        recalcFn();
      });
    }
    function wireCatPickList(boxEl, recalcFn) {
      boxEl.querySelectorAll('[data-catpickrow]').forEach(rowEl => wireCatPickRow(rowEl, recalcFn));
    }
    // Tinh SL cai tung dong + tong cua 1 khu vuc (boxEl), ghi ra totalOutEl - dung chung cho form phang
    // (0/1 so do) VA tung khoi so do rieng (renderCatMultiSoDo truyen o hien subtotal cua RIENG khoi do).
    function recalcCatBoxTotal(boxEl, totalOutEl) {
      let sum = 0;
      boxEl.querySelectorAll('[data-catpickrow]').forEach(rowEl => {
        const lop = Number(rowEl.querySelector('.cat-lop').value) || 0;
        // v6.01: SL cái = lớp × hệ số + GIẬT CẤP (giật cấp ghi thẳng bằng CÁI, không nhân hệ số).
        const oGC = rowEl.querySelector('.cat-giatcap');
        const giatCap = (catCoGiatCap && oGC) ? (Number(oGC.value) || 0) : 0;
        // v6.08: hệ số lấy theo Ô CỦA DÒNG (sửa được); bỏ trống/≤0 thì dùng hệ số mặc định.
        const oHS = rowEl.querySelector('.cat-heso');
        const heSo = (oHS && Number(oHS.value) > 0) ? Number(oHS.value) : heSoMacDinhCay;
        /* 🔴 v9.42 — CẢNH BÁO LỆCH, ngay tại dòng đang gõ.
           Trước đây ràng buộc chỉ có MỘT CHIỀU: backend chặn khi lưu TÁCH DẢI (tổng hệ số các dải
           phải bằng hệ số hiệu lực), nhưng KHÔNG có gì chặn chiều ngược. Đã tách 6+5=11 rồi sửa sổ
           cắt thành 12 thì sổ cắt lưu bình thường, không báo gì, hai số nằm lệch cho tới lần sau có
           người mở hộp thoại tách mới thấy đỏ — mà trong khoảng đó SL cắt (theo hệ số cây) và quy
           đổi ri ở Đóng gói / Kho nhập (theo hệ số dải) đếm bằng hai thước khác nhau.
           Nguyen xác nhận ri ở xưởng LUÔN đủ theo kế hoạch ⇒ lệch ở đây gần như chắc chắn là GÕ
           NHẦM, nên câu cảnh báo nói thẳng như vậy. CẢNH BÁO, không chặn: khóa cứng là bịt mất đường
           khai sự thật khi thực tế có khác. */
        const oCB = rowEl.querySelector('.cat-heso-canhbao');
        if (oCB) {
          const lech = heSoTuTachDai > 0 && Math.abs(heSo - heSoTuTachDai) > 1e-9;
          oCB.textContent = lech
            ? `⚠️ Lệch với ${laTachMauLenh ? 'tách mẫu' : 'tách dải size'}: ${fmtNumber(heSoTuTachDai)}. `
              + 'Kiểm lại — nhiều khả năng gõ nhầm. Để lệch thì số cắt và số đóng gói sẽ không khớp.'
            : '';
        }
        const cai = lop * heSo + giatCap;
        rowEl.querySelector('.cat-cai-val').textContent = fmtNumber(Math.round(cai * 100) / 100);
        sum += cai;
      });
      if (totalOutEl) totalOutEl.textContent = fmtNumber(Math.round(sum * 100) / 100);
      return sum;
    }
    // Doc lai danh sach cay da chon trong 1 khu vuc (boxEl) thanh mang chiTietCay gui len backend - dung
    // cho truong hop form phang (0/1 so do, xem renderStageFields('CAT')/submit handler ben duoi).
    function readCatPickRows(boxEl) {
      return Array.from(boxEl.querySelectorAll('[data-catpickrow]')).map(rowEl => ({
        cayId: getSearchableValue('catpick_' + rowEl.dataset.idx),
        sttCay: rowEl.querySelector('.cat-stt').value || null,
        soLuongLop: rowEl.querySelector('.cat-lop').value || 0,
        heSoQuyDoi: (rowEl.querySelector('.cat-heso') && rowEl.querySelector('.cat-heso').value) || null,   // v6.08
        // v6.01: chỉ gửi giật cấp khi ô tick đang bật (tắt tick = coi như không có giật cấp).
        soCaiGiatCap: (catCoGiatCap && rowEl.querySelector('.cat-giatcap')) ? (rowEl.querySelector('.cat-giatcap').value || null) : null,
        kgMetSuDung: rowEl.querySelector('.cat-kgmet').value || null,
        // v5.87: đường dẫn ảnh cây vải (đã tải lên lúc chọn/chụp) — ô ẩn .cat-anh.
        anhCay: (rowEl.querySelector('.cat-anh') && rowEl.querySelector('.cat-anh').value) || null
      })).filter(r => r.cayId && Number(r.soLuongLop) > 0);
    }

    // v5.18 (muc 1.2.3, yeu cau "List chọn sơ đồ cắt... khi chọn sơ đồ mới có màn hình nhập liệu"): don
    // co > 1 so do - THAY viec hien CA N khoi form xep chong cung luc (v5.16) bang 1 o CHON so do dang
    // nhap (dropdown) + CHI 1 khu vuc nhap lieu cho DUNG so do dang chon tai 1 thoi diem. Du lieu cac so
    // do KHAC (khong dang hien tren man hinh) van duoc giu trong catGroupState (bo nho tam cua modal nay)
    // khi nguoi dung doi qua lai giua cac so do - gop het lai thanh payload.catGroups luc bam "Gửi" qua
    // box.__getCatGroupsForSubmit() (submit handler ben duoi goi ham nay thay vi doc thang tren DOM).
    async function renderCatMultiSoDo(box) {
      /* v6.17 — LƯU TỪNG SƠ ĐỒ + SƠ ĐỒ ĐÃ LƯU KHÔNG CÒN HIỆN Ở Ô "SƠ ĐỒ ĐANG NHẬP LIỆU".
         Trước đây phải gõ hết mọi sơ đồ rồi bấm "Gửi" một lần; cắt xong 1 sơ đồ muốn lưu ngay thì không
         được, mà mở lại form thì sơ đồ đã cắt vẫn nằm trong ô chọn nên rất dễ ghi trùng.
         Nay: mỗi sơ đồ có nút "💾 Lưu sơ đồ này" (gửi ĐÚNG 1 sơ đồ qua POST /tiendo với catGroups 1 phần
         tử), và ô chọn chỉ liệt kê sơ đồ CHƯA có sổ cắt. */
      box.innerHTML = '<div class="empty-hint">Đang tải danh sách sơ đồ...</div>';
      // Chốt chặn: nếu người dùng bấm "Gửi" trước khi tải xong thì submit vẫn đi nhánh multi (không crash).
      box.__getCatGroupsForSubmit = () => [];
      const daLuu = new Set();
      try {
        const r = (await apiGet('/api/qlsx/orders/' + encodeURIComponent(maDH) + '/socat?tatCa=1')).data;
        (r && r.records || []).forEach(x => { if (x.SoDoID != null) daLuu.add(String(x.SoDoID)); });
      } catch (e) { /* không đọc được thì coi như chưa lưu sơ đồ nào */ }
      const soDoDaLuu = soDoList.filter(s => daLuu.has(String(s.ID)));
      let soDoConLai = soDoList.filter(s => !daLuu.has(String(s.ID)));
      if (!soDoConLai.length) {
        box.innerHTML = `<div class="empty-hint" style="color:#137333;background:#e8f5e9;border:1px solid #c8e6c9;border-radius:6px;padding:10px 12px;">
            ${/* v8.79: lệnh 1 sơ đồ nay cũng đi nhánh này — "Cả 1 sơ đồ" đọc rất kỳ, tách câu chữ. */''}
            ✅ ${soDoList.length === 1 ? 'Sơ đồ của lệnh này ĐÃ CÓ SỔ CẮT' : `Cả ${soDoList.length} sơ đồ của lệnh này ĐÃ CÓ SỔ CẮT`} — không còn sơ đồ nào cần nhập.
            Muốn sửa/thêm cây vào sổ đã ghi thì dùng khối <b>“Sổ cắt đã ghi nhận”</b> bên trên (nút ✏️ Sửa / thêm cây).
          </div>
          <div class="sub-total" style="margin-top:10px;"><b>Tổng SL cái (tất cả sơ đồ):</b> <span id="catTongCaiVal">0</span>
            <span id="catDangNhapInfo" style="margin-left:10px;"></span>
            <span id="catDaGhiInfo" style="margin-left:10px;color:#137333;"></span></div>`;
        box.__recalcCatTong = () => {
          const daGhi = Number(box.__catDaGhiCai) || 0;
          const el = modal.querySelector('#catTongCaiVal');
          if (el) el.textContent = fmtNumber(daGhi);
        };
        renderSoCatDaGhi(box, maDH, perm);
        /* v9.26: KHÔNG vẽ khung Dải size ở đây nữa — khung nay nằm ngoài #pStageFields (xem
           #daiSizeHost), nên innerHTML của nhánh async này không còn xóa được nó.
           Lịch sử để không ai dựng lại: v8.79 đẩy MỌI lệnh có sơ đồ vào nhánh async này, `box.innerHTML`
           sau await nuốt mất khung vẽ đồng bộ ⇒ "tách dải size biến mất"; v9.13 vá bằng cách vẽ lại ở
           TỪNG nhánh — đúng nhưng mong manh, thêm một nhánh async là sót một chỗ. */
        return;
      }
      const catGroupState = {};
      soDoConLai.forEach(s => { catGroupState[s.ID] = { sttSoCat: '', nhanVienTraiVaiIds: [], nhanVienCatId: '', rows: [] }; });
      // v5.42: cấp cho catChosenExcept() danh sách cây đã chọn ở các sơ đồ KHÁC (không phải sơ đồ đang mở
      // trên DOM — sơ đồ đó đã được quét trực tiếp). Đọc từ catGroupState (được lưu khi chuyển sơ đồ).
      catCrossSoDoChosen = () => {
        const formEl = box.querySelector('#catGroupArea [data-catgroupform]');
        const activeId = formEl ? String(formEl.dataset.sodoid) : null;
        const ids = [];
        soDoConLai.forEach(s => {
          if (String(s.ID) === activeId) return;
          (catGroupState[s.ID].rows || []).forEach(r => { if (r.cayId) ids.push(r.cayId); });
        });
        return ids;
      };

      function soDoLabel(s) {
        const parts = [];
        if (s.Kieu === 'Phối' || s.Kieu === 'Chính') parts.push(s.Kieu === 'Phối' ? 'PHỐI' : 'THÂN');   // v8.93
        if (s.MetSoDoDai != null) parts.push(fmtNumber(s.MetSoDoDai) + 'm');
        if (s.KhoVaiSoDo != null) parts.push('khổ ' + fmtNumber(s.KhoVaiSoDo));
        if (s.MaRap) parts.push('rập ' + s.MaRap);
        return (parts.length ? parts.join(', ') : ('Sơ đồ #' + s.ID)) + (s.GhiChu ? ' — ' + s.GhiChu : '');
      }
      function saveActiveGroupState() {
        const formEl = box.querySelector('#catGroupArea [data-catgroupform]');
        if (!formEl) return;
        const st = catGroupState[formEl.dataset.sodoid];
        if (!st) return;
        st.sttSoCat = formEl.querySelector('.cat-grp-sttsocat').value || '';
        st.nhanVienTraiVaiIds = Array.from(formEl.querySelectorAll('.tv-check:checked')).map(c => c.value);
        st.nhanVienCatId = formEl.querySelector('.cat-grp-nhanviencat').value || '';
        st.rows = Array.from(formEl.querySelectorAll('[data-catpickrow]')).map(rowEl => ({
          cayId: getSearchableValue('catpick_' + rowEl.dataset.idx),
          sttCay: rowEl.querySelector('.cat-stt').value || '',
          soLuongLop: rowEl.querySelector('.cat-lop').value || '',
          heSoQuyDoi: (rowEl.querySelector('.cat-heso') && rowEl.querySelector('.cat-heso').value) || '',   // v6.08
          // v6.01: giữ cả giật cấp khi chuyển qua lại giữa các sơ đồ (nếu không, chuyển sơ đồ là mất).
          soCaiGiatCap: (rowEl.querySelector('.cat-giatcap') && rowEl.querySelector('.cat-giatcap').value) || '',
          /* v6.01 (SỬA LỖI CŨ từ v5.87): thiếu dòng này nên ở đơn NHIỀU SƠ ĐỒ, ảnh cây vải chụp xong
             bị MẤT (state không giữ, payload không gửi) — đơn 1 sơ đồ thì vẫn lưu được vì đọc thẳng DOM
             qua readCatPickRows(). */
          anhCay: (rowEl.querySelector('.cat-anh') && rowEl.querySelector('.cat-anh').value) || '',
          kgMetSuDung: rowEl.querySelector('.cat-kgmet').value || ''
        }));
      }
      function recalcGrandTotal() {
        const formEl = box.querySelector('#catGroupArea [data-catgroupform]');
        let curSub = 0;
        const curSoDoId = formEl ? formEl.dataset.sodoid : null;
        if (formEl) curSub = recalcCatBoxTotal(formEl.querySelector('.cat-grp-caybox'), formEl.querySelector('.cat-grp-subtotal'));
        let grand = curSub;
        soDoConLai.forEach(s => {
          if (String(s.ID) === String(curSoDoId)) return;
          // v6.01: sơ đồ không đang mở -> cộng từ bộ nhớ tạm, có kèm phần giật cấp.
          /* v6.08: dùng hệ số RIÊNG của dòng đã lưu trong bộ nhớ tạm (bỏ trống thì hệ số mặc định).
             🔴 v9.42: PHẢI dùng cùng một `heSoMacDinhCay` với recalcCatBoxTotal — hai chỗ cùng tính
             một con số mà lùi về hai mặc định khác nhau thì tổng của sơ đồ đang mở và tổng của sơ đồ
             đã đóng lệch nhau, người dùng thấy số nhảy khi chuyển qua lại giữa các sơ đồ. */
          grand += catGroupState[s.ID].rows.reduce((sum, r) => {
            const hs = Number(r.heSoQuyDoi) > 0 ? Number(r.heSoQuyDoi) : heSoMacDinhCay;
            return sum + (Number(r.soLuongLop) || 0) * hs + (catCoGiatCap ? (Number(r.soCaiGiatCap) || 0) : 0);
          }, 0);
        });
        /* v6.01: TỔNG = phần ĐÃ GHI ở các sổ cắt trước (box.__catDaGhiCai, do renderSoCatDaGhi điền) +
           phần ĐANG GÕ trong form. Trước đây chỉ có phần đang gõ nên đơn đã cắt xong mở lại vẫn hiện 0. */
        const daGhi = Number(box.__catDaGhiCai) || 0;
        const grandEl = modal.querySelector('#catTongCaiVal');
        if (grandEl) grandEl.textContent = fmtNumber(Math.round((grand + daGhi) * 100) / 100);
        /* v5.98: đếm số sơ đồ ĐANG chuẩn bị nhập (có ít nhất 1 dòng cây đã chọn + số lớp > 0), tính cả
           sơ đồ đang mở trên màn hình lẫn các sơ đồ đã gõ dở rồi chuyển sang sơ đồ khác. */
        const dnEl = modal.querySelector('#catDangNhapInfo');
        if (dnEl) {
          let soDoDangNhap = 0;
          soDoConLai.forEach(s => {
            const laDangMo = String(s.ID) === String(curSoDoId);
            const rows = laDangMo && formEl
              ? readCatPickRows(formEl.querySelector('.cat-grp-caybox'))
              : (catGroupState[s.ID].rows || []).filter(r => r.cayId && Number(r.soLuongLop) > 0);
            if (rows.length) soDoDangNhap++;
          });
          dnEl.innerHTML = `<b>Đang nhập:</b> ${fmtNumber(Math.round(grand * 100) / 100)} cái · ${soDoDangNhap}/${soDoConLai.length} sơ đồ chưa lưu`;
        }
      }
      // v6.01: renderSoCatDaGhi() chạy SAU (async) nên cần hook để tính lại dòng tổng khi có số đã ghi.
      box.__recalcCatTong = recalcGrandTotal;
      function renderGroupArea(soDoId) {
        const st = catGroupState[soDoId];
        const areaEl = box.querySelector('#catGroupArea');
        const rowsHtml = (st.rows.length ? st.rows : [{}]).map(r => catPickRowHtml(r)).join('');
        areaEl.innerHTML = `<div data-catgroupform data-sodoid="${soDoId}">
            <div class="row-repeater">
              <div class="row-item" style="grid-template-columns:1fr;">
                <div class="form-row"><label>STT sổ cắt</label><input class="cat-grp-sttsocat" type="number" value="${escapeHtml(st.sttSoCat || '')}"></div>
              </div>
              <div class="row-item" style="grid-template-columns:1fr 1fr;">
                <div class="form-row"><label>Nhân viên trải vải (chọn đúng 2 người)</label>
                  <div class="checkbox-list">
                    ${nhanVienCat.map(nv => `<label class="chk-item"><input type="checkbox" class="tv-check" value="${nv.NhanVienID}" ${st.nhanVienTraiVaiIds.indexOf(String(nv.NhanVienID)) !== -1 ? 'checked' : ''}> ${escapeHtml(nv.HoTen)}</label>`).join('') || '<div class="empty-hint">Chưa có nhân viên bộ phận Cắt</div>'}
                  </div>
                </div>
                <div class="form-row"><label>Nhân viên cắt</label><select class="cat-grp-nhanviencat"><option value="">--</option>${opt(nhanVienCat, 'NhanVienID', 'HoTen', st.nhanVienCatId)}</select></div>
              </div>
            </div>
            <div class="form-row"><label>Cây vải đưa vào cắt ở sơ đồ này (chọn trong số cây đã xuất cho đơn hàng)</label>
              ${catGiatCapToggleHtml('catGcToggle_' + soDoId)}
              <div class="row-repeater cat-grp-caybox">${rowsHtml}</div>
              <button type="button" class="btn small secondary cat-grp-addrow">+ Thêm dòng</button>
              ${/* v6.17: lưu NGAY sơ đồ này, không cần chờ nhập hết các sơ đồ khác rồi bấm "Gửi". */''}
              <button type="button" class="btn small cat-grp-luu" style="margin-left:6px;">💾 Lưu sơ đồ này</button>
              <div class="sub-total">SL cái (sơ đồ này): <span class="cat-grp-subtotal">0</span></div>
              <div class="empty-hint" style="padding:2px 0 0;">Lưu xong sơ đồ này sẽ biến mất khỏi ô “Sơ đồ đang nhập liệu” và hiện ở khối “Sổ cắt đã ghi nhận”.</div>
            </div>
          </div>`;
        const formEl = areaEl.querySelector('[data-catgroupform]');
        wireCatPickList(formEl.querySelector('.cat-grp-caybox'), recalcGrandTotal);
        wireGiatCapToggle(formEl, recalcGrandTotal);   // v6.01
        formEl.querySelector('.cat-grp-addrow').addEventListener('click', () => {
          const cayBox = formEl.querySelector('.cat-grp-caybox');
          cayBox.insertAdjacentHTML('beforeend', catPickRowHtml());
          wireCatPickRow(cayBox.lastElementChild, recalcGrandTotal);
        });
        formEl.querySelectorAll('.tv-check').forEach(chk => chk.addEventListener('change', () => {
          const checked = formEl.querySelectorAll('.tv-check:checked');
          if (checked.length > 2) { chk.checked = false; toast('Chỉ được chọn tối đa 2 người trải vải.', 'error'); }
        }));
        formEl.querySelector('.cat-grp-luu').addEventListener('click', () => luuMotSoDo(soDoId));
        recalcGrandTotal();
      }
      /* v6.17: LƯU ĐÚNG 1 SƠ ĐỒ — gửi POST /tiendo với catGroups CHỈ 1 phần tử (backend đã xử lý được từ
         v5.16, mỗi phần tử = 1 bản ghi TienDoSanXuat). Lưu xong: bỏ sơ đồ đó khỏi ô chọn + khỏi bộ nhớ
         tạm, chuyển sang sơ đồ còn lại, và làm mới khối "Sổ cắt đã ghi nhận". */
      async function luuMotSoDo(soDoId) {
        saveActiveGroupState();
        const st = catGroupState[soDoId] || {};
        const chiTietCay = (st.rows || []).filter(r => r.cayId && Number(r.soLuongLop) > 0).map(r => ({
          cayId: r.cayId, sttCay: r.sttCay || null, soLuongLop: r.soLuongLop || 0, kgMetSuDung: r.kgMetSuDung || null,
          soCaiGiatCap: catCoGiatCap ? (r.soCaiGiatCap || null) : null, heSoQuyDoi: r.heSoQuyDoi || null,
          anhCay: r.anhCay || null
        }));
        if (!chiTietCay.length) { toast('Sơ đồ này chưa có cây vải nào có số lớp > 0.', 'error'); return; }
        const ttl = chiTietCay.map(c => String(c.cayId)).filter((v, i, a) => a.indexOf(v) !== i);
        if (ttl.length) { toast('Có cây vải bị chọn TRÙNG trong sơ đồ này — mỗi cây chỉ 1 dòng.', 'error'); return; }
        const oCongDoan = modal.querySelector('[name="congDoan"]');
        const oNgay = modal.querySelector('[name="ngayGhiNhan"]');
        const oGhiChu = modal.querySelector('[name="ghiChu"]');
        try {
          await apiPost(`/api/qlsx/orders/${encodeURIComponent(maDH)}/tiendo`, {
            congDoan: oCongDoan ? oCongDoan.value : null,
            ngayGhiNhan: (oNgay && oNgay.value) || null,
            ghiChu: (oGhiChu && oGhiChu.value) || null,
            catGroups: [{
              soDoId, sttSoCat: st.sttSoCat || null,
              nhanVienTraiVaiIds: st.nhanVienTraiVaiIds || [], nhanVienCatId: st.nhanVienCatId || null,
              chiTietCay
            }]
          });
          toast('Đã lưu sổ cắt của sơ đồ này.', 'success');
        } catch (err) { toast(err.message, 'error'); return; }

        delete catGroupState[soDoId];
        soDoConLai = soDoConLai.filter(s => String(s.ID) !== String(soDoId));
        const picker = box.querySelector('#catSoDoPicker');
        if (!soDoConLai.length) {
          // Hết sơ đồ cần nhập -> vẽ lại cả khối (nhánh "đã xong" ở đầu renderCatMultiSoDo).
          renderCatMultiSoDo(box);
          return;
        }
        if (picker) {
          picker.innerHTML = soDoConLai.map(s => `<option value="${s.ID}">${escapeHtml(soDoLabel(s))}</option>`).join('');
          picker.value = String(soDoConLai[0].ID);
        }
        renderGroupArea(soDoConLai[0].ID);
        // Làm mới khối "Sổ cắt đã ghi nhận" để thấy ngay sổ vừa lưu.
        const wrapCu = box.querySelector('#soCatXem');
        if (wrapCu && wrapCu.closest('.form-row')) wrapCu.closest('.form-row').remove();
        renderSoCatDaGhi(box, maDH, perm);
      }

      box.innerHTML = `<div class="form-row"><label>Sơ đồ đang nhập liệu (${soDoConLai.length}/${soDoList.length} sơ đồ chưa có sổ cắt)</label>
          <select id="catSoDoPicker">${soDoConLai.map(s => `<option value="${s.ID}">${escapeHtml(soDoLabel(s))}</option>`).join('')}</select>
          ${soDoDaLuu.length ? `<div class="empty-hint" style="padding:2px 0 0;color:#137333;">Đã có sổ cắt (không hiện ở đây nữa): ${soDoDaLuu.map(s => escapeHtml(soDoLabel(s))).join(' · ')}</div>` : ''}
        </div>
        <div id="catGroupArea"></div>
        ${/* v5.98: dòng tổng nói rõ luôn ĐÃ GHI mấy sơ đồ (renderSoCatDaGhi điền vào #catDaGhiInfo)
             và ĐANG NHẬP TIẾP mấy sơ đồ (recalcGrandTotal đếm sơ đồ có dữ liệu trong form). */''}
        <div class="sub-total" style="margin-top:10px;">
          <b>Tổng SL cái (tất cả sơ đồ):</b> <span id="catTongCaiVal">0</span>
          <span id="catDangNhapInfo" style="margin-left:10px;"></span>
          <span id="catDaGhiInfo" style="margin-left:10px;color:#137333;"></span>
        </div>`;
      // v9.26: khung Dải size nay ở ngoài #pStageFields (#daiSizeHost) — innerHTML ở trên không đụng tới.
      renderGroupArea(soDoConLai[0].ID);
      box.querySelector('#catSoDoPicker').addEventListener('change', (e) => {
        saveActiveGroupState();
        renderGroupArea(e.target.value);
      });

      box.__getCatGroupsForSubmit = () => {
        saveActiveGroupState();
        // v6.17: chỉ gom các sơ đồ CHƯA lưu (sơ đồ đã lưu riêng đã bị bỏ khỏi soDoConLai + catGroupState).
        return soDoConLai.map(s => {
          const st = catGroupState[s.ID] || { rows: [], nhanVienTraiVaiIds: [] };
          const chiTietCay = st.rows.filter(r => r.cayId && Number(r.soLuongLop) > 0).map(r => ({
            cayId: r.cayId, sttCay: r.sttCay || null, soLuongLop: r.soLuongLop || 0, kgMetSuDung: r.kgMetSuDung || null,
            soCaiGiatCap: catCoGiatCap ? (r.soCaiGiatCap || null) : null,   // v6.01
            heSoQuyDoi: r.heSoQuyDoi || null,   // v6.08
            anhCay: r.anhCay || null
          }));
          return { soDoId: s.ID, sttSoCat: st.sttSoCat || null, nhanVienTraiVaiIds: st.nhanVienTraiVaiIds, nhanVienCatId: st.nhanVienCatId || null, chiTietCay };
        }).filter(grp => grp.chiTietCay.length || grp.sttSoCat || grp.nhanVienCatId || grp.nhanVienTraiVaiIds.length);
      };
    }

    // v5.13 (muc 1.2.1.1, yeu cau "Trường Mét sơ đồ, Khổ vải sơ đồ có thẻ thêm nhiều dòng, thêm cột ghi
    // chú ở cuối"): thay 1 bo o nhap DUY NHAT (truoc day nam thang trong renderStageFields('KT')) bang 1
    // danh sach NHIEU "so do" cho don hang, dung CHUNG pattern voi Giao vai/Phu kien o tren - danh sach
    // rieng, luu NGAY qua nut "Luu", doc lap voi lan "Gui" chinh cua form Ghi tien do. Cong doan Cat doc
    // lai danh sach nay de chon "dang cat so do nao" (xem renderStageFields('CAT') + submit handler,
    // chi hien o chon khi > 1 dong - yeu cau 1.2.2.1).
    let sdAddRowIdx = 0;
    /* ============================================================================================
       v8.93 — SƠ ĐỒ KHAI KIỂU: THÂN (Chính) HAY PHỐI.  (migration_v880: DonHangChiTietSoDo.Kieu)

       Nguyen 2026-10-19, DH2608073: sổ cắt giấy ĐEN02 150, QC hiện 250. Cùng một cây
       2DA-DEN02190926002 được xuất HAI LẦN cho lệnh — PXV-13205 'Chính' (cắt thân, sơ đồ 6251) và
       PXV-14204 'Phối' (cắt bo, sơ đồ 6252). Luật v8.71 gắn Kiểu cho CÂY nên 20 lớp cắt bo cũng vào
       thành phẩm. Hôm trước DH2608064 là vải thân / vải bo KHÁC CÂY nhưng cùng MauSacID — v8.71 xử
       được bằng cách hỏi theo cây; hôm nay là CÙNG CÂY nên phải hỏi theo LẦN CẮT = sơ đồ.

       Để trống = chưa khai = hệ thống dùng luật cũ theo cây (mọi sơ đồ hiện có đều trống → không
       con số nào đang hiện bị đổi cho tới khi người dùng khai). Phối = không dòng sổ cắt nào của sơ
       đồ này vào thành phẩm. Chính = vào hết, bất kể Kiểu trên phiếu xuất.
       ============================================================================================ */
    const KIEU_SO_DO = [['', '— chưa khai —'], ['Chính', 'Chính (thân)'], ['Phối', 'Phối (bo/phối/Lót)']];
    /* v11.36 (Nguyen 23/12: "ghi tiến độ công đoạn kỹ thuật trường mã rập chọn từ list mã rập bên danh mục mã rập"):
       ô Mã rập của sơ đồ là ô CHỌN từ Danh mục mã rập (QLSX → Danh mục mã rập, v11.32). Nạp danh mục MỘT lần khi mở
       form Kỹ thuật; nạp lỗi (chưa chạy migration_v937, hay nhóm này không được xem danh mục) thì lùi về ô gõ tay
       như cũ — không vì danh mục mà chặn Kỹ thuật ghi sơ đồ. Mã cũ không có trong danh mục vẫn giữ (một option
       riêng ghi rõ) để sửa dòng cũ không mất mã. Hai hàm nhỏ, bộ kiểm kiem_danh_muc_ma_rap.js chạy thật. */
    let dsMaRapDM = null, daNapMaRap = false;   // null = chưa nạp / nạp lỗi ⇒ ô gõ tay; [] = danh mục trống ⇒ vẫn ô chọn
    async function napDsMaRap() {
      try {
        const kq = await apiGet('/api/marap');
        dsMaRapDM = ((kq && kq.data) || []).map(r => ({ ma: String(r.MaRap || ''), nhan: String(r.MaRap || '') + (r.TenNhom ? ' — ' + r.TenNhom : '') + (r.TenTheKho ? ' · ' + r.TenTheKho : '') }));
      } catch (e) { dsMaRapDM = null; }
      daNapMaRap = true;
      return dsMaRapDM;
    }
    function sdMaRapOHtml(cls, giaTri) {
      const gt = String(giaTri || '');
      if (!dsMaRapDM) return `<input class="${cls}" value="${escapeHtml(gt)}" placeholder="gõ mã rập">`;   // lùi về ô gõ tay
      const co = dsMaRapDM.some(x => x.ma === gt);
      return `<select class="${cls}"><option value="">— chọn mã rập —</option>`
        + (gt && !co ? `<option value="${escapeHtml(gt)}" selected>${escapeHtml(gt)} (không có trong danh mục)</option>` : '')
        + dsMaRapDM.map(x => `<option value="${escapeHtml(x.ma)}"${x.ma === gt ? ' selected' : ''}>${escapeHtml(x.nhan)}</option>`).join('')
        + '</select>';
    }
    function sdKieuSelectHtml(cls, giaTri) {
      return `<select class="${cls}">${KIEU_SO_DO.map(([v, n]) => `<option value="${v}"${String(giaTri || '') === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
    }
    function sdKieuNhanHtml(s) {
      if (s.Kieu === 'Phối') return '<span style="color:#b06000;font-weight:600;">Phối</span>';
      if (s.Kieu === 'Chính') return '<span style="color:#137333;font-weight:600;">Chính</span>';
      return '<span style="color:#8a8a8a;">chưa khai</span>';
    }
    function sdExistingRowsHtml() {
      return soDoList.map(s => `<tr data-id="${s.ID}">
        <td>${sdKieuNhanHtml(s)}</td>
        <td>${s.MetSoDoDai != null ? fmtNumber(s.MetSoDoDai) : ''}</td><td>${s.KhoVaiSoDo != null ? fmtNumber(s.KhoVaiSoDo) : ''}</td>
        <td>${escapeHtml(s.MaRap || '')}</td><td>${escapeHtml(s.GhiChu || '')}</td>
        ${/* v7.53: + nút SỬA. Trước chỉ có Xóa — mà gõ sai xong thì xóa KHÔNG được nếu sơ đồ đã dùng ở
              Ghi tiến độ Cắt (khóa ngoại), nên dòng sai nằm vĩnh viễn trên đơn. Dùng CHUNG pattern
              sửa-tại-dòng của "Nhà gia công chi tiết" (ngc-edit) ngay dưới, không mở popup riêng. */''}
        <td><button type="button" class="btn small secondary sd-edit" data-id="${s.ID}">Sửa</button>
            <button type="button" class="btn small danger sd-del" data-id="${s.ID}">Xóa</button></td></tr>`).join('')
        || '<tr><td colspan="6" class="empty-hint">Chưa khai báo sơ đồ nào</td></tr>';
    }
    function sdAddRowHtml() {
      const idx = ++sdAddRowIdx;
      return `<div class="form-grid" style="grid-template-columns:130px 1fr 1fr 1fr 1.5fr auto;gap:8px;align-items:end;margin-bottom:8px;" data-sdaddrow data-idx="${idx}">
        <div><label>Kiểu</label>${sdKieuSelectHtml('sd-kieu', '')}</div>
        <div><label>Mét sơ đồ</label><input type="number" step="0.01" min="0" class="sd-met"></div>
        <div><label>Khổ vải sơ đồ</label><input type="number" step="0.01" min="0" class="sd-kho"></div>
        <div><label>Mã rập</label>${sdMaRapOHtml('sd-marap', '')}</div>
        <div><label>Ghi chú</label><input class="sd-ghichu"></div>
        <div><button type="button" class="btn small danger sd-remove">X</button></div>
      </div>`;
    }
    function renderSoDoBox(box) {
      box.innerHTML = `
        <div class="form-row"><label>Sơ đồ đã khai báo</label>
          <table><thead><tr><th>Kiểu</th><th>Mét sơ đồ</th><th>Khổ vải sơ đồ</th><th>Mã rập</th><th>Ghi chú</th><th></th></tr></thead>
          <tbody id="sdExistingBody">${sdExistingRowsHtml()}</tbody></table>
          <div class="empty-hint" style="text-align:left;margin-top:4px;">
            <b>Kiểu</b>: sơ đồ cắt <b>thân</b> (Chính) hay <b>bo/phối</b>. Sổ cắt của sơ đồ <b>Phối</b> không cộng
            vào SL thành phẩm. Để trống thì hệ thống tự suy từ Kiểu trên <b>phiếu xuất kho vải</b> — chỉ cần khai
            khi một lần cắt toàn cây dùng chung cho cả thân lẫn bo.
          </div>
        </div>
        <div class="form-row"><label>Thêm sơ đồ</label>
          <div id="sdAddRows">${sdAddRowHtml()}</div>
          <button type="button" class="btn small secondary" id="btnAddSdRow">+ Thêm dòng</button>
          <div style="margin-top:8px;"><button type="button" class="btn small" id="btnSaveSoDo">💾 Lưu sơ đồ</button></div>
        </div>
        ${/* v10.92: khối MÃ RẬP CŨ — dựng rỗng, chỉ hiện khi máy chủ thật sự trả về dòng nào. */''}
        <div id="sdMaRapCu"></div>
        ${/* v10.93: LỊCH SỬ sửa sơ đồ — "đổi từ mã rập nào sang mã rập nào, hoặc sửa cái gì". */''}
        <div id="sdLichSu"></div>`;
      wireSoDoBox(box);
      napMaRapCu(box);
      napLichSuSoDo(box);
    }

    /* ==============================================================================================
       🔴 v10.93 — LỊCH SỬ SỬA SƠ ĐỒ (Nguyen 16/12/2026: *"lịch sử ghi từ mã rập nào sang mã rập nào
       hoặc sửa cái gì"*). Mỗi lần Kỹ thuật thêm / sửa / xoá sơ đồ, máy chủ ghi một dòng vết gồm:
       ai, lúc nào, trường nào, từ giá trị nào sang giá trị nào, và kéo theo bao nhiêu bản ghi sau.
       Chưa chạy migration_v931 ⇒ nói rõ "chưa chạy migration", KHÔNG im lặng như thể chưa ai sửa gì.
       ============================================================================================== */
    async function napLichSuSoDo(box) {
      const o = box.querySelector('#sdLichSu');
      if (!o) return;
      let d;
      try { d = (await apiGet(`/api/qlsx/orders/${encodeURIComponent(maDH)}/sodo-lichsu`)).data; }
      catch (err) { o.innerHTML = ''; return; }     // máy chủ chưa copy bản mới ⇒ im lặng, form vẫn chạy
      if (d && d.coBang === false) {
        o.innerHTML = `<div class="form-row"><div class="empty-hint" style="text-align:left;">
          Lịch sử sửa sơ đồ chưa bật — máy chủ chưa chạy <b>migration_v931.sql</b>.
          Việc sửa sơ đồ và cập nhật các bản ghi liên quan <b>vẫn chạy bình thường</b>, chỉ là chưa lưu vết lại.</div></div>`;
        return;
      }
      const rows = (d && d.rows) || [];
      if (!rows.length) { o.innerHTML = ''; return; }
      const nhan = (d && d.nhanTruong) || {};
      const tenHanhDong = { them: 'Thêm', sua: 'Sửa', xoa: 'Xoá', dongbo: 'Đồng bộ' };
      o.innerHTML = `
        <div class="form-row">
          <label>Lịch sử sửa sơ đồ (${rows.length} lần gần nhất)</label>
          <table style="margin:0;"><thead><tr>
            <th style="width:130px;">Lúc</th><th style="width:130px;">Người sửa</th><th style="width:80px;">Việc</th>
            <th>Sửa gì</th><th>Từ</th><th>Sang</th><th style="width:210px;">Kéo theo</th>
          </tr></thead><tbody>${rows.map(r => `<tr>
            <td>${escapeHtml(String(r.ThoiGian || '').replace('T', ' ').slice(0, 16))}</td>
            <td>${escapeHtml(r.NguoiSua || '')}</td>
            <td>${escapeHtml(tenHanhDong[r.HanhDong] || r.HanhDong || '')}</td>
            <td>${escapeHtml(nhan[r.TruongDuLieu] || r.TruongDuLieu || '')}</td>
            <td>${r.GiaTriCu ? escapeHtml(r.GiaTriCu) : '<span style="color:#8a8a8a;">(trống)</span>'}</td>
            <td><b>${r.GiaTriMoi ? escapeHtml(r.GiaTriMoi) : '<span style="color:#8a8a8a;font-weight:400;">(trống)</span>'}</b></td>
            <td style="font-size:12px;">${r.SoBanGhiLanToa != null
              ? `${r.SoBanGhiLanToa} bản ghi đổi theo`
                + (r.SoBanGhiGiuNguyen ? `<div style="color:#b06000;" title="Dòng cũ, ghi theo luật v10.93 đã bỏ">${r.SoBanGhiGiuNguyen} giữ mã riêng (luật cũ)</div>` : '')
              : '<span style="color:#8a8a8a;">—</span>'}</td></tr>`).join('')}</tbody></table>
          <div class="empty-hint" style="text-align:left;margin-top:4px;">
            "Kéo theo" = số bản ghi <b>Tài liệu kỹ thuật, Thông số kỹ thuật, Thống kê chi tiết, Mô tả SP, Bảng kê BTP</b>
            của lệnh này đã được ghi lại mã rập. Từ <b>16/12/2026</b>, bấm <b>Lưu sơ đồ</b> là <b>ghi hết</b> các bảng
            trên, không so với mã đang lưu nữa — kể cả khi mã rập không đổi, vì hồ sơ cũ có thể đang giữ mã cũ hơn.
            Dòng ghi "giữ mã riêng (luật cũ)" là dòng lịch sử sinh ra <i>trước</i> ngày đó.
            <b>Thẻ kho hàng hoá vẫn cố ý KHÔNG đổi</b>: mã hàng ở đó đã in mã vạch và đã đi vào phiếu nhập/xuất/bán,
            đổi là đổi danh tính một mặt hàng đang lưu thông. Cần đổi thì làm tay ở Thẻ kho.
          </div>
        </div>`;
    }

    /* ==============================================================================================
       🔴 v10.92 — MÃ RẬP CŨ CÒN SÓT Ở "GHI TIẾN ĐỘ" (Nguyen 16/12/2026)

       Mã rập nằm ở HAI bảng. Từ v5.13 ô "Mã rập" đã chuyển hẳn xuống bảng Sơ đồ ngay trên, form này
       KHÔNG còn gửi `maRap` nữa — nên `TienDoSanXuat.MaRap` chỉ còn giá trị gõ TRƯỚC v5.13. Nhưng
       trước v10.92 không có đường nào sửa cột đó: gõ sai một lần là nằm vĩnh viễn.

       Vì sao phải dọn: bản in và bảng lương lấy mã rập bằng `maRapCuaDon` = GỘP hai bảng, nên lệnh
       hiện cả mã sai lẫn mã đúng. Lương CTV thiết kế rập tính theo TỪNG mã rập ⇒ một cái rập được
       trả tiền HAI LẦN.

       Khối này chỉ hiện khi CÓ dòng cũ. Lệnh sạch (phần lớn lệnh mới) không thấy gì — không làm rối
       màn hình của người không liên quan.
       ============================================================================================== */
    async function napMaRapCu(box) {
      const o = box.querySelector('#sdMaRapCu');
      if (!o) return;
      let d;
      try { d = (await apiGet(`/api/qlsx/orders/${encodeURIComponent(maDH)}/marap-tiendo`)).data; }
      catch (err) { o.innerHTML = ''; return; }    // máy chủ chưa copy bản mới ⇒ im lặng, form vẫn chạy
      const rows = (d && d.rows) || [];
      if (!rows.length) { o.innerHTML = ''; return; }
      const cuaSoDo = (d.maRapSoDo || []).map(x => String(x).trim().toLowerCase());
      o.innerHTML = `
        <div class="form-row" style="background:#fff8e1;border:1px solid #ffe082;border-radius:4px;padding:8px 10px;">
          <label style="color:#b06000;">⚠️ Mã rập cũ còn sót ở Ghi tiến độ</label>
          <div class="empty-hint" style="text-align:left;margin-bottom:6px;">
            ${rows.length} dòng tiến độ cũ còn mang mã rập (gõ trước khi ô Mã rập chuyển xuống bảng Sơ đồ).
            <b>Bản in và bảng lương gộp cả hai nơi</b>, nên mã sai ở đây vẫn hiện cạnh mã đúng — và
            <b>lương CTV thiết kế rập tính theo từng mã rập</b>. Sửa cho khớp, hoặc <b>xoá</b> nếu mã này sai.
          </div>
          <table style="margin:0;"><thead><tr>
            <th style="width:92px;">Ngày</th><th>Công đoạn</th><th>Người ghi</th><th style="width:190px;">Mã rập</th><th style="width:150px;"></th>
          </tr></thead><tbody>${rows.map(r => {
            const khop = cuaSoDo.includes(String(r.MaRap || '').trim().toLowerCase());
            return `<tr data-tid="${r.TienDoID}">
              <td>${fmtDate(r.NgayGhiNhan)}</td>
              <td>${escapeHtml(r.TenCongDoan || '')}</td>
              <td>${escapeHtml(r.NguoiGhi || '')}</td>
              <td><input class="mrc-val" value="${escapeHtml(r.MaRap || '')}" style="width:100%;">
                  <div style="font-size:11px;color:${khop ? '#1e8e3e' : '#b06000'};">${khop ? 'khớp bảng Sơ đồ' : 'KHÔNG có trong bảng Sơ đồ'}</div></td>
              <td><button type="button" class="btn small secondary mrc-save" data-tid="${r.TienDoID}">Lưu</button>
                  <button type="button" class="btn small danger mrc-del" data-tid="${r.TienDoID}">Xoá</button></td></tr>`;
          }).join('')}</tbody></table>
        </div>`;
      const gui = async (tid, giaTri) => {
        try {
          await apiPut(`/api/qlsx/orders/${encodeURIComponent(maDH)}/marap-tiendo/${tid}`, { maRap: giaTri });
          toast(giaTri ? 'Đã sửa mã rập cũ.' : 'Đã xoá mã rập cũ.', 'success');
          napMaRapCu(box);
        } catch (err) { toast(err.message, 'error'); }
      };
      o.querySelectorAll('.mrc-save').forEach(b => b.addEventListener('click', () => {
        const tr = b.closest('tr');
        gui(b.dataset.tid, tr.querySelector('.mrc-val').value.trim());
      }));
      o.querySelectorAll('.mrc-del').forEach(b => b.addEventListener('click', () => {
        const tr = b.closest('tr');
        const cu = tr.querySelector('.mrc-val').value.trim();
        if (!confirm(`Xoá mã rập "${cu}" khỏi dòng tiến độ này?\n\nDòng tiến độ KHÔNG bị xoá — chỉ bỏ trống ô Mã rập.\nBảng lương CTV thiết kế rập sẽ không còn tính mã này nữa.`)) return;
        gui(b.dataset.tid, '');
      }));
    }
    function wireSoDoBox(box) {
      function wireSdRemove(rowEl) {
        rowEl.querySelector('.sd-remove').addEventListener('click', () => {
          if (box.querySelectorAll('#sdAddRows > [data-sdaddrow]').length > 1) rowEl.remove();
        });
      }
      box.querySelectorAll('#sdAddRows > [data-sdaddrow]').forEach(wireSdRemove);
      box.querySelector('#btnAddSdRow').addEventListener('click', () => {
        box.querySelector('#sdAddRows').insertAdjacentHTML('beforeend', sdAddRowHtml());
        wireSdRemove(box.querySelector('#sdAddRows').lastElementChild);
      });
      /* v7.53: SỬA ngay tại dòng (giống ngc-edit). Sơ đồ ĐÃ dùng ở Ghi tiến độ Cắt thì HỎI trước:
         Mét/Khổ vải sơ đồ CÓ vào phép tính (sổ cắt, lương trải vải cắt), sửa là diễn giải lại số cũ. */
      box.querySelectorAll('.sd-edit').forEach(btn => btn.addEventListener('click', () => {
        const row = soDoList.find(s => String(s.ID) === String(btn.dataset.id));
        if (!row) return;
        const tr = btn.closest('tr');
        const so = v => (v == null ? '' : v);
        tr.innerHTML = `
          <td>${sdKieuSelectHtml('sd-e-kieu', row.Kieu)}</td>
          <td><input class="sd-e-met" type="number" step="0.01" min="0" value="${so(row.MetSoDoDai)}" style="width:90px;"></td>
          <td><input class="sd-e-kho" type="number" step="0.01" min="0" value="${so(row.KhoVaiSoDo)}" style="width:90px;"></td>
          <td>${sdMaRapOHtml('sd-e-marap', row.MaRap)}</td>
          <td><input class="sd-e-ghichu" value="${escapeHtml(row.GhiChu || '')}"></td>
          <td><button type="button" class="btn small sd-e-save">Lưu</button>
              <button type="button" class="btn small secondary sd-e-cancel">Hủy</button></td>`;
        tr.querySelector('.sd-e-cancel').addEventListener('click', () => renderSoDoBox(box));
        tr.querySelector('.sd-e-save').addEventListener('click', async () => {
          const body = {
            kieu: tr.querySelector('.sd-e-kieu').value || null,   // v8.93
            metSoDoDai: tr.querySelector('.sd-e-met').value || null,
            khoVaiSoDo: tr.querySelector('.sd-e-kho').value || null,
            maRap: tr.querySelector('.sd-e-marap').value || null,
            ghiChu: tr.querySelector('.sd-e-ghichu').value || null
          };
          try {
            /* Cảnh báo TRƯỚC khi ghi, và chỉ khi số liệu vào phép tính thật sự đổi. */
            const doiSo = String(so(row.MetSoDoDai)) !== String(body.metSoDoDai == null ? '' : body.metSoDoDai)
                       || String(so(row.KhoVaiSoDo)) !== String(body.khoVaiSoDo == null ? '' : body.khoVaiSoDo);
            if (doiSo) {
              const kt = await apiGet(`/api/qlsx/orders/${maDH}/sodo/${row.ID}/soluongcat`).catch(() => null);
              const n = kt && kt.data ? Number(kt.data.soLanCat) || 0 : 0;
              if (n > 0 && !confirm(`Sơ đồ này đã được dùng ở ${n} lần Ghi tiến độ Cắt.\n\n`
                + 'Mét sơ đồ / Khổ vải sơ đồ CÓ vào phép tính (sổ cắt, lương trải vải cắt) nên sửa là '
                + 'diễn giải lại các số đã ghi.\n\nVẫn sửa?')) return;
            }
            const kq = await apiPut(`/api/qlsx/orders/${maDH}/sodo/${row.ID}`, body);
            const fresh = await apiGet(`/api/qlsx/orders/${maDH}/sodo`);
            soDoList = fresh.data || [];
            toast('Đã cập nhật sơ đồ.' + nhanLanToa(kq), 'success'); renderSoDoBox(box);
          } catch (err) { toast(err.message, 'error'); }
        });
      }));
      box.querySelectorAll('.sd-del').forEach(btn => btn.addEventListener('click', async () => {
        try {
          const kq = await apiDelete(`/api/qlsx/orders/${maDH}/sodo/${btn.dataset.id}`);
          soDoList = soDoList.filter(s => String(s.ID) !== String(btn.dataset.id));
          toast('Đã xóa.' + nhanLanToa(kq), 'success'); renderSoDoBox(box);
        } catch (err) { toast(err.message, 'error'); }
      }));
      box.querySelector('#btnSaveSoDo').addEventListener('click', async () => {
        const rows = Array.from(box.querySelectorAll('#sdAddRows > [data-sdaddrow]')).map(r => ({
          kieu: r.querySelector('.sd-kieu').value || null,   // v8.93
          metSoDoDai: r.querySelector('.sd-met').value || null,
          khoVaiSoDo: r.querySelector('.sd-kho').value || null,
          maRap: r.querySelector('.sd-marap').value || null,
          ghiChu: r.querySelector('.sd-ghichu').value || null
        })).filter(r => r.metSoDoDai || r.khoVaiSoDo || r.maRap || r.ghiChu);
        if (!rows.length) { toast('Vui lòng nhập ít nhất 1 sơ đồ.', 'error'); return; }
        try {
          const kq = await apiPost(`/api/qlsx/orders/${maDH}/sodo`, { rows });
          const fresh = await apiGet(`/api/qlsx/orders/${maDH}/sodo`);
          soDoList = fresh.data || [];
          toast('Đã lưu sơ đồ.' + nhanLanToa(kq), 'success'); renderSoDoBox(box);
        } catch (err) { toast(err.message, 'error'); }
      });
    }

    /* ==============================================================================================
       🔴 v10.93 (Nguyen 16/12/2026) — SỬA SƠ ĐỒ THÌ BẢN GHI SAU ĐỔI THEO, VÀ PHẢI NÓI RA.

       Máy chủ trả `data.lanToa = { capNhat, giuNguyen, chiTiet[] }`. `capNhat` = số bản ghi phía sau
       (Tài liệu KT, Thông số kỹ thuật, Thống kê chi tiết, Mô tả SP, Bảng kê BTP) đã đổi mã rập theo.
       `giuNguyen` = số bản ghi KHÔNG đổi vì người dùng từng gõ tay một mã khác — phải nói ra, im lặng
       là người ta tưởng đã đổi hết rồi đem bản in cũ xuống chuyền.
       ============================================================================================== */
    function nhanLanToa(kq) {
      const lt = kq && kq.data && kq.data.lanToa;
      if (!lt) return '';
      /* v10.94: bấm Lưu là ghi hết. Vẫn nói rõ bao nhiêu bản ghi TRƯỚC ĐÓ mang mã khác vừa bị
         ghi đè — đó là phần không lấy lại được, không được im lặng. */
      let s = lt.capNhat ? ` Đã ghi ${lt.capNhat} bản ghi liên quan theo mã rập mới.` : '';
      if (lt.ghiDe) s += ` Trong đó ${lt.ghiDe} bản ghi trước đó mang mã khác, đã bị ghi đè.`;
      if (lt.boQua === 'ma rap moi rong') s += ' Lệnh chưa có mã rập nên hồ sơ phía sau giữ nguyên.';
      return s;
    }

    // v5.13 (muc 1.2.1.2, yeu cau "Giao nhà gia công có thể chọn nhiều nhà gia công và thêm cột ghi
    // chú"): day la danh sach BO SUNG (nhieu nha gia cong + ghi chu, chi de theo doi/ghi nhan), KHONG
    // thay the o chon don-nha-gia-cong hien co (searchableSelectHtml('ktNhaGiaCong') o tren, van la
    // nguon DUY NHAT quyet dinh dieu huong bo qua cong doan May - xem tinhNextStage() o backend). Dung
    // CHUNG pattern voi Giao vai/Phu kien/So do.
    // v5.24 (muc 1.3): day gio la co che DUY NHAT de giao nha gia cong (hien o nhanh "Giao gia công" cua
    // cong doan 'GC', xem renderStageFields('GC') duoi day) - them cot SoLuong ("để căn cứ tính lương sau
    // này"), bo doan chu thich "khac Nha Lam" (khong con khai niem "Nha Lam" o CHINH dong nay nua, da
    // tach han sang nhanh "Giao nhà làm" rieng).
    let ngcAddRowIdx = 0;
    // v5.30: "Nha gia cong chi tiet" gio NHOM THEO HANG MUC gia cong (khai o Ky thuat). Moi hang muc co 1
    // don gia CHUNG (chi xem, tu Ky thuat - hangMucGiaCongDaChon.DonGia), duoi do them NHIEU nha + SL tung
    // nha. Bo cot "Don gia" rieng tung nha (khong con nhap don gia tung nha nua). data-hmid gan hang muc
    // vao moi dong de luu HangMucGiaCongID.
    /* v8.59: lệnh đã tách dải thì mỗi dòng giao gắn ĐÚNG MỘT dải — đơn giá khác nhau theo dải
       (Nguyen xác nhận), nên không gắn dải là backend không biết lấy giá nào. */
    function ngcExistingRowsHtml(hmId) {
      const colspan = coTachDai ? 5 : 4;
      return nhaGiaCongChiTietList.filter(n => String(n.HangMucGiaCongID) === String(hmId)).map(n => `<tr data-id="${n.ID}">
        <td>${escapeHtml(n.TenNha || '')}</td>
        ${coTachDai ? `<td>${n.TenDai ? `<span style="color:#0d47a1;font-weight:600;">${escapeHtml(n.TenDai)}</span>` : `<span class="badge warn">chưa gắn ${tuDaiThuong}</span>`}</td>` : ''}
        <td style="text-align:right;">${n.SoLuong != null ? fmtNumber(n.SoLuong) : ''}</td><td>${escapeHtml(n.GhiChu || '')}</td>
        <td><button type="button" class="btn small secondary ngc-edit" data-id="${n.ID}">Sửa</button> <button type="button" class="btn small danger ngc-del" data-id="${n.ID}">Xóa</button></td></tr>`).join('')
        || `<tr><td colspan="${colspan}" class="empty-hint">Chưa có nhà gia công cho hạng mục này</td></tr>`;
    }
    function ngcAddRowHtml(hmId) {
      const idx = ++ngcAddRowIdx;
      const oDai = coTachDai
        ? `<div><label>${tuDaiHoa}</label><select class="ngc-dai"><option value="">-- Chọn ${tuDaiThuong} --</option>${
            daiList.map(d => `<option value="${d.ID}">${escapeHtml(d.TenDai)} (hệ số ${fmtNumber(d.HeSo)})</option>`).join('')
          }</select></div>` : '';
      return `<div class="form-grid" style="grid-template-columns:${coTachDai ? '2fr 1.2fr 1fr 2fr auto' : '2fr 1fr 2fr auto'};gap:8px;align-items:end;margin-bottom:6px;" data-ngcaddrow data-idx="${idx}" data-hmid="${hmId}">
        <div><label>Nhà gia công (gõ để tìm)</label>${searchableSelectHtml('ngca_' + idx, dm.nhaGiaCong, 'NhaGiaCongID', n => n.TenNha)}</div>
        ${oDai}
        <div><label>Số lượng</label><input class="ngc-soluong" type="number" min="0"></div>
        <div><label>Ghi chú</label><input class="ngc-ghichu"></div>
        <div><button type="button" class="btn small danger ngc-remove">X</button></div>
      </div>`;
    }
    /* v5.68 (theo yêu cầu): KHÔNG còn bắt buộc khai đơn giá trước mới giao được gia công.
       Giao trước — khai giá sau đều được:
         - Hạng mục ĐÃ khai giá ở Kỹ thuật  -> hiện đơn giá như cũ.
         - Hạng mục CHƯA khai giá           -> vẫn giao được, cột đơn giá ghi "chưa khai".
       Đơn giá KHÔNG được sao chép vào dòng giao: backend đọc giá bằng OUTER APPLY sang
       DonHangHangMucGiaCong mỗi lần lấy dữ liệu (xem getNhaGiaCongChiTiet trong routes/qlsx.js),
       nên khi Kỹ thuật khai giá sau thì các dòng ĐÃ GIAO tự có giá — không phải giao lại. */
    let ngcHangMucThem = [];        // hạng mục người dùng chủ động mở thêm để giao (chưa khai giá)
    function ngcDanhSachHangMuc() {
      const map = new Map();
      const them = (id, ten, donGia, coGia) => {
        if (id == null || map.has(String(id))) return;
        map.set(String(id), { id, ten: ten || '(không tên)', donGia, coGia });
      };
      hangMucGiaCongDaChon.forEach(hm => them(hm.HangMucGiaCongID, hm.TenHangMuc, hm.DonGia, true));
      // Hạng mục đã lỡ giao từ trước (kể cả khi chưa khai giá) vẫn phải hiện ra để sửa/xóa.
      nhaGiaCongChiTietList.forEach(n => them(n.HangMucGiaCongID, n.TenHangMuc, n.DonGiaHangMuc,
        n.DonGiaHangMuc != null));
      ngcHangMucThem.forEach(id => {
        const c = (hangMucGiaCongList || []).find(x => String(x.HangMucGiaCongID) === String(id));
        if (c) them(c.HangMucGiaCongID, c.TenHangMuc, null, false);
      });
      return [...map.values()];
    }
    function renderNhaGiaCongChiTietBox(box) {
      const ds = ngcDanhSachHangMuc();
      const conLai = (hangMucGiaCongList || []).filter(c => !ds.some(x => String(x.id) === String(c.HangMucGiaCongID)));
      const chonThemHtml = `
        <div class="card" style="padding:8px 10px;margin-bottom:10px;background:#fafbfc;">
          <div class="form-grid" style="grid-template-columns:2fr auto;gap:8px;align-items:end;">
            <div><label>Giao thêm hạng mục khác (chưa khai giá cũng giao được)</label>
              ${conLai.length
                ? `<select id="ngcThemHangMuc"><option value="">-- Chọn hạng mục --</option>${conLai.map(c => `<option value="${c.HangMucGiaCongID}">${escapeHtml(c.TenHangMuc)}</option>`).join('')}</select>`
                : '<div class="empty-hint" style="text-align:left;padding:6px 0;">Đã mở hết danh mục hạng mục gia công.</div>'}
            </div>
            <div>${conLai.length ? '<button type="button" class="btn small secondary" id="btnNgcThemHangMuc">+ Mở hạng mục</button>' : ''}</div>
          </div>
        </div>`;

      const khoiHangMuc = ds.map(hm => `
        <div class="card" style="padding:8px 10px;margin-bottom:10px;" data-hmblock data-hmid="${hm.id}">
          <div style="font-weight:600;margin-bottom:4px;">${escapeHtml(hm.ten)} — Đơn giá: ${hm.coGia
            ? `${fmtNumber(hm.donGia || 0)} <span style="font-weight:normal;color:#5f6368;">(từ Kỹ thuật)</span>`
            : '<span class="badge warn">chưa khai</span> <span style="font-weight:normal;color:#5f6368;">— khai ở Kỹ thuật lúc nào cũng được, giá sẽ tự áp vào các dòng dưới đây</span>'}</div>
          <table><thead><tr><th>Nhà gia công</th>${coTachDai ? `<th>${tuDaiHoa}</th>` : ''}<th>Số lượng</th><th>Ghi chú</th><th></th></tr></thead>
            <tbody>${ngcExistingRowsHtml(hm.id)}</tbody></table>
          <div class="ngc-addrows" data-hmid="${hm.id}" style="margin-top:6px;">${ngcAddRowHtml(hm.id)}</div>
          <button type="button" class="btn small secondary ngc-addrow-btn" data-hmid="${hm.id}">+ Thêm nhà</button>
        </div>`).join('');

      box.innerHTML =
        (ds.length ? '' : '<div class="empty-hint" style="text-align:left;">Đơn hàng chưa khai "Đơn giá Giao gia công" ở Kỹ thuật — vẫn giao được ngay: chọn hạng mục bên dưới rồi thêm nhà gia công. Khai giá sau, giá sẽ tự áp vào.</div>')
        + khoiHangMuc + chonThemHtml
        + (ds.length ? '<div style="margin-top:4px;"><button type="button" class="btn small" id="btnSaveNgc">💾 Lưu nhà gia công</button></div>' : '');
      wireNhaGiaCongChiTietBox(box);
      const btnThem = box.querySelector('#btnNgcThemHangMuc');
      if (btnThem) btnThem.addEventListener('click', () => {
        const sel = box.querySelector('#ngcThemHangMuc');
        const id = sel && sel.value;
        if (!id) { toast('Hãy chọn một hạng mục.', 'error'); return; }
        ngcHangMucThem = [...ngcHangMucThem, id];
        renderNhaGiaCongChiTietBox(box);
      });
    }
    function wireNhaGiaCongChiTietBox(box) {
      function wireAddRow(rowEl) {
        wireSearchableSelect('ngca_' + rowEl.dataset.idx, dm.nhaGiaCong, 'NhaGiaCongID', n => n.TenNha);
        rowEl.querySelector('.ngc-remove').addEventListener('click', () => {
          const cont = rowEl.closest('.ngc-addrows');
          if (cont && cont.querySelectorAll('[data-ngcaddrow]').length > 1) rowEl.remove();
        });
      }
      box.querySelectorAll('[data-ngcaddrow]').forEach(wireAddRow);
      // v5.30: "+ Thêm nhà" theo TUNG hang muc (moi block hang muc co khu .ngc-addrows rieng).
      box.querySelectorAll('.ngc-addrow-btn').forEach(btn => btn.addEventListener('click', () => {
        const cont = box.querySelector('.ngc-addrows[data-hmid="' + btn.dataset.hmid + '"]');
        cont.insertAdjacentHTML('beforeend', ngcAddRowHtml(btn.dataset.hmid));
        wireAddRow(cont.lastElementChild);
      }));
      box.querySelectorAll('.ngc-del').forEach(btn => btn.addEventListener('click', async () => {
        try {
          await apiDelete(`/api/qlsx/orders/${maDH}/nhagiacongchitiet/${btn.dataset.id}`);
          nhaGiaCongChiTietList = nhaGiaCongChiTietList.filter(n => String(n.ID) !== String(btn.dataset.id));
          toast('Đã xóa.', 'success'); renderNhaGiaCongChiTietBox(box);
        } catch (err) { toast(err.message, 'error'); }
      }));
      // v5.30: sua-tai-cho 1 dong (nha + SL + ghi chu; don gia lay tu hang muc nen KHONG sua o day).
      box.querySelectorAll('.ngc-edit').forEach(btn => btn.addEventListener('click', () => {
        const row = nhaGiaCongChiTietList.find(n => String(n.ID) === String(btn.dataset.id));
        if (!row) return;
        const tr = btn.closest('tr');
        tr.innerHTML = `<td>${searchableSelectHtml('ngcEdit_' + row.ID, dm.nhaGiaCong, 'NhaGiaCongID', n => n.TenNha, row.NhaGiaCongID)}</td>
          <td><input class="ngc-edit-soluong" type="number" min="0" value="${row.SoLuong != null ? row.SoLuong : ''}" style="width:80px;"></td>
          <td><input class="ngc-edit-ghichu" value="${escapeHtml(row.GhiChu || '')}"></td>
          <td><button type="button" class="btn small ngc-save" data-id="${row.ID}">Lưu</button> <button type="button" class="btn small secondary ngc-cancel">Hủy</button></td>`;
        wireSearchableSelect('ngcEdit_' + row.ID, dm.nhaGiaCong, 'NhaGiaCongID', n => n.TenNha);
        tr.querySelector('.ngc-cancel').addEventListener('click', () => renderNhaGiaCongChiTietBox(box));
        tr.querySelector('.ngc-save').addEventListener('click', async () => {
          const nhaGiaCongId = getSearchableValue('ngcEdit_' + row.ID);
          const soLuong = tr.querySelector('.ngc-edit-soluong').value || null;
          const ghiChu = tr.querySelector('.ngc-edit-ghichu').value || null;
          if (!nhaGiaCongId) { toast('Vui lòng chọn nhà gia công.', 'error'); return; }
          try {
            await apiPut(`/api/qlsx/orders/${maDH}/nhagiacongchitiet/${row.ID}`, { nhaGiaCongId, hangMucGiaCongId: row.HangMucGiaCongID, soLuong, ghiChu });
            const fresh = await apiGet(`/api/qlsx/orders/${maDH}/nhagiacongchitiet`);
            nhaGiaCongChiTietList = fresh.data || [];
            toast('Đã cập nhật.', 'success'); renderNhaGiaCongChiTietBox(box);
          } catch (err) { toast(err.message, 'error'); }
        });
      }));
      const btnSave = box.querySelector('#btnSaveNgc');
      if (btnSave) btnSave.addEventListener('click', async () => {
        const rows = Array.from(box.querySelectorAll('[data-ngcaddrow]')).map(r => ({
          nhaGiaCongId: getSearchableValue('ngca_' + r.dataset.idx),
          hangMucGiaCongId: r.dataset.hmid,
          soLuong: r.querySelector('.ngc-soluong').value || null,
          ghiChu: r.querySelector('.ngc-ghichu').value || null,
          // v8.59: dải của dòng giao này (lệnh không tách thì không có ô, gửi null)
          daiSizeId: (r.querySelector('.ngc-dai') || {}).value || null
        })).filter(r => r.nhaGiaCongId);
        if (!rows.length) { toast('Chưa chọn nhà gia công nào để lưu.', 'error'); return; }
        /* v8.59: lệnh đã tách dải thì BẮT BUỘC chọn dải — đơn giá khác nhau theo dải, không gắn
           dải là backend không biết lấy giá nào, tiền sẽ tính theo dòng giá chung (hoặc bằng 0). */
        if (coTachDai && rows.some(r => !r.daiSizeId)) {
          toast('Lệnh này đã tách dải size — mỗi dòng giao phải chọn đúng một dải (đơn giá khác nhau theo dải).', 'error');
          return;
        }
        try {
          await apiPost(`/api/qlsx/orders/${maDH}/nhagiacongchitiet`, { rows });
          const fresh = await apiGet(`/api/qlsx/orders/${maDH}/nhagiacongchitiet`);
          nhaGiaCongChiTietList = fresh.data || [];
          toast('Đã lưu nhà gia công.', 'success'); renderNhaGiaCongChiTietBox(box);
        } catch (err) { toast(err.message, 'error'); }
      });
    }

    // v5.32: khối "Nhà in thêu" dùng ở 2 công đoạn GIT (Giao) / NIT (Nhận). Giao: chọn nhiều nhà + SL giao;
    // Nhận: hiện nhà đã giao + SL giao, nhập SL nhận. Lưu ngay qua nút (không qua "Gửi" chính).
    /* v6.01: mỗi dòng giao chọn thêm HẠNG MỤC IN THÊU — danh sách lấy từ "Đơn giá in thêu" của ĐÚNG đơn
       (backend trả kèm ở GET /orders/:maDH/inthe → data.hangMucs). Bảng lương gia công in thêu dùng hạng
       mục này để lấy ĐƠN GIÁ của đúng hạng mục; để trống thì vẫn tính bằng TỔNG đơn giá in thêu như cũ.
       Đơn chưa khai Đơn giá in thêu thì ô chọn rỗng + có nhắc vào Tài liệu kỹ thuật khai trước. */
    let inTheHangMucList = [];
    function itHangMucOptionsHtml(chon) {
      const dc = (v) => String(v == null ? '' : v);
      /* v8.75: hạng mục nay gom từ MỌI BẢN đơn giá (trước chỉ bản đầu tiên — đó là lỗi Nguyen báo).
         Hạng mục có cùng tên ở nhiều bản mà khai GIÁ KHÁC NHAU thì đánh dấu: lương lấy giá của bản
         đầu, chọn nhầm là sai tiền mà nhìn ô chọn không thấy gì bất thường. */
      return `<option value="">(để trống = tổng tất cả hạng mục)</option>`
        + inTheHangMucList.map(h => {
            const nhan = escapeHtml(h.Ten)
              + (h.DonGia != null ? ' — ' + fmtNumber(h.DonGia) : '')
              + (h.GiaKhacNhau ? ' ⚠️ các bản khai giá khác nhau' : '')
              + (!h.GiaKhacNhau && Number(h.SoBan) > 1 ? ` (có ở ${fmtNumber(h.SoBan)} bản)` : '');
            return `<option value="${escapeHtml(h.Ten)}" ${dc(chon) === dc(h.Ten) ? 'selected' : ''}>${nhan}</option>`;
          }).join('')
        // Hạng mục đã lưu nhưng KHÔNG còn trong Đơn giá in thêu: vẫn phải hiện ra, không được âm thầm mất.
        + ((chon && !inTheHangMucList.some(h => dc(h.Ten) === dc(chon))) ? `<option value="${escapeHtml(chon)}" selected>${escapeHtml(chon)} (không còn trong Đơn giá in thêu)</option>` : '');
    }
    /* Dòng cảnh báo đặt NGAY TRÊN khu nhập: hạng mục trùng tên khác giá giữa các bản là dữ liệu nhập
       nhằng — bảng lương sẽ lấy giá của bản ĐẦU TIÊN (luongGiaCongInThe.js: TOP 1 ORDER BY TenPhieu, ID).
       Nói ra ở đây để người giao hàng biết mà sửa Đơn giá in thêu, thay vì phát hiện lúc chốt lương. */
    function itCanhBaoGiaLechHtml() {
      const lech = (inTheHangMucList || []).filter(h => h.GiaKhacNhau);
      if (!lech.length) return '';
      return `<div class="empty-hint" style="text-align:left;color:#b06000;margin-bottom:6px;">
        ⚠️ ${fmtNumber(lech.length)} hạng mục có <b>cùng tên nhưng khác đơn giá</b> giữa các bản Đơn giá in thêu:
        ${lech.map(h => escapeHtml(h.Ten)).join(', ')}.<br>
        Dòng giao chỉ lưu <b>TÊN</b> hạng mục, nên bảng lương sẽ lấy đơn giá của <b>bản đầu tiên</b>.
        Muốn tính đúng thì vào <b>Đơn giá in thêu</b> đặt tên khác nhau cho các hạng mục khác giá.</div>`;
    }
    function inTheAddRowHtml() {
      const idx = ++inTheAddIdx;
      /* v9.13: lệnh đã tách dải size thì mỗi dòng giao in thêu mang MỘT dải — y hệt mẫu Giao gia
         công (ngcAddRowHtml, v8.59 bước 5a). Lệnh không tách thì ô này không tồn tại, form y như cũ. */
      const oDai = coTachDai
        ? `<div><label>${tuDaiHoa}</label><select class="it-dai"><option value="">-- Chọn ${tuDaiThuong} --</option>${
            daiList.map(d => `<option value="${d.ID}">${escapeHtml(d.TenDai)} (hệ số ${fmtNumber(d.HeSo)})</option>`).join('')
          }</select></div>` : '';
      return `<div class="form-grid" style="grid-template-columns:${coTachDai ? '2fr 1.4fr 1fr .9fr 1.3fr auto' : '2fr 1.6fr 1fr 1.6fr auto'};gap:8px;align-items:end;margin-bottom:6px;" data-itaddrow data-idx="${idx}">
        <div><label>Nhà in thêu (gõ để tìm)</label>${searchableSelectHtml('ita_' + idx, dm.nhaIn, 'NhaGiaCongID', n => n.TenNha)}</div>
        <div><label>Hạng mục in thêu</label><select class="it-hangmuc">${itHangMucOptionsHtml('')}</select></div>
        ${oDai}
        <div><label>SL giao</label><input class="it-slgiao" type="number" min="0"></div>
        <div><label>Ghi chú</label><input class="it-ghichu"></div>
        <div><button type="button" class="btn small danger it-remove">X</button></div>
      </div>`;
    }
    async function renderInTheBox(box, mode) {
      const res = await apiGet(`/api/qlsx/orders/${maDH}/inthe`);
      inTheList = res.data.rows || [];
      inTheHangMucList = res.data.hangMucs || [];   // v6.01
      if (mode === 'nhan') {
        /* v9.13: cột Dải size (chỉ khi lệnh đã tách) — SL nhận của nhà in ghi theo TỪNG DẢI, khớp
           với dòng giao. colspan bản cũ ghi "4" là SAI SẴN (bảng 5 cột) — sửa luôn cho đúng. */
        box.innerHTML = `<table><thead><tr><th style="width:38px;">STT</th><th>Nhà in thêu</th><th>Hạng mục in thêu</th>${coTachDai ? `<th>${tuDaiHoa}</th>` : ''}<th>SL giao</th><th>SL nhận</th></tr></thead>
          <tbody>${inTheList.map((n, __i) => `<tr><td style="text-align:center;">${__i + 1}</td>
            <td>${escapeHtml(n.TenNha || '')}</td><td>${escapeHtml(n.HangMucInThe || '')}</td>
            ${coTachDai ? `<td>${n.TenDai ? escapeHtml(n.TenDai) : `<span class="badge" style="background:#fdecea;color:#c0392b;">chưa gắn ${tuDaiThuong}</span>`}</td>` : ''}
            <td style="text-align:right;">${n.SoLuongGiao != null ? fmtNumber(n.SoLuongGiao) : ''}</td>
            <td><input type="number" min="0" class="it-slnhan" data-id="${n.ID}" value="${n.SoLuongNhan != null ? n.SoLuongNhan : ''}" style="width:90px;"></td></tr>`).join('')
            || `<tr><td colspan="${coTachDai ? 6 : 5}" class="empty-hint">Chưa giao cho nhà in thêu nào (làm ở công đoạn "Giao in thêu").</td></tr>`}</tbody></table>
          ${inTheList.length ? '<div style="margin-top:8px;"><button type="button" class="btn small" id="btnSaveItNhan">💾 Lưu số lượng nhận</button></div>' : ''}`;
        const btn = box.querySelector('#btnSaveItNhan');
        if (btn) btn.addEventListener('click', async () => {
          try {
            for (const i of box.querySelectorAll('.it-slnhan')) await apiPut(`/api/qlsx/orders/${maDH}/inthe/${i.dataset.id}/nhan`, { soLuongNhan: i.value || null });
            toast('Đã lưu số lượng nhận.', 'success');
          } catch (err) { toast(err.message, 'error'); }
        });
        return;
      }
      // mode === 'giao'
      /* v6.01: cột Hạng mục in thêu ở dòng ĐÃ GIAO là ô CHỌN SỬA ĐƯỢC (lưu ngay qua
         PUT /inthe/:id/hangmuc) — các dòng giao từ trước v6.01 chưa có hạng mục mà bảng lương lại đọc
         cột này, nếu chỉ cho chọn lúc thêm mới thì phải xóa dòng rồi giao lại. */
      box.innerHTML = `<table><thead><tr><th style="width:38px;">STT</th><th>Nhà in thêu</th><th>Hạng mục in thêu</th>${coTachDai ? `<th>${tuDaiHoa}</th>` : ''}<th>SL giao</th><th>SL nhận</th><th>Ghi chú</th><th></th></tr></thead>
          <tbody>${inTheList.map((n, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(n.TenNha || '')}</td>
            <td><select class="it-hm-sua" data-id="${n.ID}" style="min-width:150px;">${itHangMucOptionsHtml(n.HangMucInThe || '')}</select></td>
            ${/* v9.13: dòng giao từ TRƯỚC khi tách dải mang badge đỏ — muốn gắn dải thì xóa dòng và
                 giao lại (không sửa tại chỗ, tránh gán nhầm dải cho số lượng đã chốt với nhà in). */''}
            ${coTachDai ? `<td>${n.TenDai ? escapeHtml(n.TenDai) : `<span class="badge" style="background:#fdecea;color:#c0392b;">chưa gắn ${tuDaiThuong}</span>`}</td>` : ''}
            <td style="text-align:right;">${n.SoLuongGiao != null ? fmtNumber(n.SoLuongGiao) : ''}</td><td style="text-align:right;">${n.SoLuongNhan != null ? fmtNumber(n.SoLuongNhan) : ''}</td><td>${escapeHtml(n.GhiChu || '')}</td>
            <td><button type="button" class="btn small danger it-del" data-id="${n.ID}">Xóa</button></td></tr>`).join('')
            || `<tr><td colspan="${coTachDai ? 8 : 7}" class="empty-hint">Chưa có nhà in thêu</td></tr>`}</tbody></table>
        ${inTheHangMucList.length ? '' : '<div class="empty-hint" style="color:#b06000;">Đơn này chưa khai <b>Đơn giá in thêu</b> nên chưa có hạng mục để chọn — vào <b>Tài liệu kỹ thuật → Đơn giá in thêu</b> khai trước (bảng lương in thêu lấy đơn giá từ đó).</div>'}
        ${itCanhBaoGiaLechHtml()}
        ${inTheHangMucList.length ? `<div class="empty-hint" style="text-align:left;">Đơn có <b>${fmtNumber(inTheHangMucList.length)}</b> hạng mục in thêu. Mỗi dòng giao mang <b>một</b> hạng mục — giao nhiều hạng mục thì cần nhiều dòng.</div>` : ''}
        <div id="itAddRows" style="margin-top:6px;">${inTheAddRowHtml()}</div>
        <button type="button" class="btn small secondary" id="btnAddItRow">+ Thêm nhà in thêu</button>
        ${/* v8.75: bày sẵn ĐỦ dòng cho mọi hạng mục — đơn nhiều hạng mục mà phải bấm thêm từng dòng
             rồi chọn lại từng ô là vừa lâu vừa dễ sót một hạng mục (sót thì lương thiếu đúng phần đó). */''}
        ${/* v9.13: tính theo TỔ HỢP hạng mục × dải — lệnh 1 hạng mục nhưng tách 3 dải vẫn cần nút
             này (3 dòng), điều kiện cũ ">1 hạng mục" làm nút biến mất đúng ca đó. */''}
        ${inTheHangMucList.length * (coTachDai ? daiList.length : 1) > 1 ? `<button type="button" class="btn small secondary" id="btnAddItMoiHangMuc" title="Tạo sẵn mỗi hạng mục${coTachDai ? ' × mỗi dải size' : ''} một dòng, chỉ cần chọn nhà in thêu và điền SL">⊞ Mỗi hạng mục một dòng (${fmtNumber(inTheHangMucList.length * (coTachDai ? daiList.length : 1))})</button>` : ''}
        <div style="margin-top:8px;"><button type="button" class="btn small" id="btnSaveItGiao">💾 Lưu giao in thêu</button></div>`;
      box.querySelectorAll('.it-hm-sua').forEach(sel => sel.addEventListener('change', async () => {
        try {
          await apiPut(`/api/qlsx/orders/${maDH}/inthe/${sel.dataset.id}/hangmuc`, { hangMucInThe: sel.value || null });
          toast('Đã lưu hạng mục in thêu.', 'success');
        } catch (err) { toast(err.message, 'error'); }
      }));
      function wireItAddRow(rowEl) {
        wireSearchableSelect('ita_' + rowEl.dataset.idx, dm.nhaIn, 'NhaGiaCongID', n => n.TenNha);
        rowEl.querySelector('.it-remove').addEventListener('click', () => { if (box.querySelectorAll('#itAddRows > [data-itaddrow]').length > 1) rowEl.remove(); });
      }
      box.querySelectorAll('#itAddRows > [data-itaddrow]').forEach(wireItAddRow);
      box.querySelector('#btnAddItRow').addEventListener('click', () => {
        box.querySelector('#itAddRows').insertAdjacentHTML('beforeend', inTheAddRowHtml());
        wireItAddRow(box.querySelector('#itAddRows > [data-itaddrow]:last-child'));
      });
      /* v8.75: dựng sẵn mỗi hạng mục một dòng, hạng mục CHỌN SẴN. Dòng nào không điền nhà in thêu thì
         lúc Lưu đã bị `.filter(r => r.nhaInId)` bỏ qua — bày thừa không sinh dữ liệu rác. */
      const bMoiHM = box.querySelector('#btnAddItMoiHangMuc');
      if (bMoiHM) bMoiHM.addEventListener('click', () => {
        const wrap = box.querySelector('#itAddRows');
        /* v9.13: lệnh đã tách dải ⇒ bày sẵn HẠNG MỤC × DẢI (y hệt cách dongNhapList nở dòng ở
           May/QC/ĐG/KN) — sót một tổ hợp là lương in thêu thiếu đúng phần đó. Khoá trùng = tên hạng
           mục + dải. Lệnh không tách thì như cũ: mỗi hạng mục một dòng. */
        const dsDaiNo = coTachDai ? daiList : [null];
        const daCo = Array.from(wrap.querySelectorAll('[data-itaddrow]')).map(r =>
          ((r.querySelector('.it-hangmuc') || {}).value || '') + '|' + ((r.querySelector('.it-dai') || {}).value || ''));
        inTheHangMucList.forEach(h => dsDaiNo.forEach(dai => {
          const khoa = h.Ten + '|' + (dai ? String(dai.ID) : '');
          if (daCo.indexOf(khoa) !== -1) return;          // đã có dòng cho tổ hợp này thì bỏ qua
          wrap.insertAdjacentHTML('beforeend', inTheAddRowHtml());
          const moi = wrap.querySelector('[data-itaddrow]:last-child');
          const sel = moi.querySelector('.it-hangmuc');
          if (sel) sel.value = h.Ten;
          const selDai = moi.querySelector('.it-dai');
          if (selDai && dai) selDai.value = String(dai.ID);
          wireItAddRow(moi);
        }));
        /* Dòng trống ĐẦU TIÊN (chưa chọn gì) gỡ đi cho gọn — nhưng chỉ khi đã sinh được dòng khác,
           không thì khu nhập trống trơn và không còn chỗ gõ. */
        const ds = Array.from(wrap.querySelectorAll('[data-itaddrow]'));
        if (ds.length > inTheHangMucList.length * dsDaiNo.length) {
          const trong = ds.find(r => !(r.querySelector('.it-hangmuc') || {}).value
            && !(r.querySelector('.it-slgiao') || {}).value);
          if (trong) trong.remove();
        }
      });
      box.querySelectorAll('.it-del').forEach(b => b.addEventListener('click', async () => {
        try { await apiDelete(`/api/qlsx/orders/${maDH}/inthe/${b.dataset.id}`); toast('Đã xóa.', 'success'); renderInTheBox(box, 'giao'); }
        catch (err) { toast(err.message, 'error'); }
      }));
      box.querySelector('#btnSaveItGiao').addEventListener('click', async () => {
        const rows = Array.from(box.querySelectorAll('#itAddRows > [data-itaddrow]')).map(r => ({
          nhaInId: getSearchableValue('ita_' + r.dataset.idx), soLuongGiao: r.querySelector('.it-slgiao').value || null, ghiChu: r.querySelector('.it-ghichu').value || null,
          hangMucInThe: (r.querySelector('.it-hangmuc') && r.querySelector('.it-hangmuc').value) || null,   // v6.01
          daiSizeId: (r.querySelector('.it-dai') || {}).value || null   // v9.13: null khi lệnh không tách
        })).filter(r => r.nhaInId);
        if (!rows.length) { toast('Chưa chọn nhà in thêu nào.', 'error'); return; }
        // v9.13: y hệt luật của Giao gia công — lệnh đã tách thì mỗi dòng phải mang một dải.
        if (coTachDai && rows.some(r => !r.daiSizeId)) {
          toast('Lệnh này đã tách dải size — mỗi dòng giao in thêu phải chọn đúng một dải.', 'error');
          return;
        }
        try { await apiPost(`/api/qlsx/orders/${maDH}/inthe`, { rows }); toast('Đã lưu giao in thêu.', 'success'); renderInTheBox(box, 'giao'); }
        catch (err) { toast(err.message, 'error'); }
      });
    }

    // v5.14: khối nhập liệu "Phụ kiện" (renderPhuKienBox/wirePhuKienBox/pkExistingRowsHtml/pkAddRowHtml/
    // fillPkDonViForRow) đã CHUYỂN HẲN sang module.tailieukythuat.js (màn hình "Chỉ định NPL" trong chức
    // năng Tài liệu kỹ thuật - yêu cầu v5.14 mục 3: "tách Chỉ định phụ kiện trong ghi nhận tiến độ khỏi
    // ghi nhận tiến độ thành chức năng riêng"). Vẫn dùng CHUNG nguyên 3 API /orders/:maDH/phukien (GET/
    // POST/DELETE) như cũ, chỉ UI chuyển chỗ - xem stageCode === 'PK' ngay bên dưới, nay chỉ còn 1 thông
    // báo + nút mở màn hình mới.

    // v5.9 (yeu cau "Mã công đoạn... mở rộng thành sửa lại toàn bộ các chỗ so sánh trực tiếp theo TÊN
    // công đoạn... sang so sánh theo mã/StageID"): #pCongDoanSelect gio dung StageID lam value (khong
    // con la TenCongDoan) - stageById tra StageID -> ca dong CongDoanSanXuat (co san MaCongDoan, ma ON
    // DINH da duoc khoa cho 8 cong doan he thong qua cot LaHeThong tu migration_v59.sql) de
    // renderStageFields()/submit handler ben duoi so sanh theo ma thay vi TEN hien thi (tu do doi duoc
    // qua Danh muc tu sau khi nang cap nay ma khong con lam gian doan luong Ghi nhan tien do nua).
    const stageById = new Map(stages.map(s => [String(s.StageID), s]));
    function stageCodeOf(rawStageId) {
      const st = stageById.get(String(rawStageId));
      return st ? st.MaCongDoan : null;
    }

    // v5.38: widget giao việc LA/DG theo MÀU (mirror ktGiaoViec nhưng key theo MauSacID; nhân viên = nhanVienAll).
    function laDgMiniRowHtml(mauSacId, row) {
      const uid = 'ladg_' + mauSacId + '_' + row.idx;
      return `<div class="ladg-row" data-ladgrow data-idx="${row.idx}" style="display:flex;gap:4px;align-items:center;margin-bottom:4px;flex-wrap:wrap;">
        <div style="flex:1;min-width:130px;">${searchableSelectHtml(uid, nhanVienAll, 'NhanVienID', p => p.HoTen, row.nhanVienId || '')}</div>
        <input type="number" min="0" class="ladg-sl" placeholder="SL" style="width:64px;" value="${row.soLuong || ''}">
        <button type="button" class="btn small danger ladg-remove" style="padding:2px 8px;">X</button></div>`;
    }
    function laDgCellHtml(mauSacId, stageCode) {
      const daGiao = phanCongLaDGList.filter(p => String(p.MauSacID) === String(mauSacId) && p.MaCongDoan === stageCode);
      const rows = laDgByMau[mauSacId] || [];
      const daGiaoHtml = daGiao.length ? `<div style="font-size:11px;color:#5f6368;margin-bottom:4px;">Đã giao: ${daGiao.map(p => `${escapeHtml(p.TenNhanVien)} (${fmtNumber(p.SoLuong)})`).join(', ')}</div>` : '';
      return `<div data-ladgcell="${mauSacId}">${daGiaoHtml}<div class="ladg-rows">${rows.map(r => laDgMiniRowHtml(mauSacId, r)).join('')}</div>
        <button type="button" class="btn small secondary ladg-add" style="font-size:11px;padding:2px 8px;">+ NV</button></div>`;
    }
    function wireLaDgCell(cellEl, mauSacId) {
      function wireRow(rowEl) {
        const idx = rowEl.dataset.idx;
        const row = (laDgByMau[mauSacId] || []).find(r => String(r.idx) === String(idx));
        wireSearchableSelect('ladg_' + mauSacId + '_' + idx, nhanVienAll, 'NhanVienID', p => p.HoTen, (m) => { if (row) row.nhanVienId = m ? m.NhanVienID : ''; });
        if (row) rowEl.querySelector('.ladg-sl').addEventListener('input', e => { row.soLuong = e.target.value; });
        rowEl.querySelector('.ladg-remove').addEventListener('click', () => { laDgByMau[mauSacId] = (laDgByMau[mauSacId] || []).filter(r => String(r.idx) !== String(idx)); rowEl.remove(); });
      }
      cellEl.querySelectorAll('[data-ladgrow]').forEach(wireRow);
      cellEl.querySelector('.ladg-add').addEventListener('click', () => {
        const idx = ++laDgIdx; if (!laDgByMau[mauSacId]) laDgByMau[mauSacId] = [];
        const row = { idx, nhanVienId: '', soLuong: '' }; laDgByMau[mauSacId].push(row);
        cellEl.querySelector('.ladg-rows').insertAdjacentHTML('beforeend', laDgMiniRowHtml(mauSacId, row));
        wireRow(cellEl.querySelector(`[data-ladgrow][data-idx="${idx}"]`));
      });
    }
    function laDgAreaHtml(stageCode) {
      if (!catMauList.length) return '<div class="empty-hint">Chưa ghi nhận Cắt — chưa có màu để giao.</div>';
      const rowsHtml = catMauList.map(ct => `<div class="row-item" style="grid-template-columns:1.3fr 1fr 2fr;align-items:start;margin-bottom:10px;padding-bottom:10px;border-bottom:1px dashed var(--border);">
        <div>${escapeHtml(ct.TenMau)}</div>
        <div><label style="font-size:11px;color:#5f6368;display:block;">SL cắt màu</label><div class="readonly-fact">${fmtNumber(ct.SoLuong || 0)}</div></div>
        <div><label style="font-size:11px;color:#5f6368;display:block;">Nhân viên &amp; SL</label>${laDgCellHtml(ct.MauSacID, stageCode)}</div>
      </div>`).join('');
      return `<div class="row-repeater"><div class="row-item" style="grid-template-columns:1.3fr 1fr 2fr;font-weight:600;font-size:12px;color:#5f6368;"><div>Màu chính</div><div>SL cắt</div><div>Nhân viên &amp; SL</div></div><div id="laDgBox">${rowsHtml}</div></div>`;
    }
    function wireLaDgArea() {
      const b2 = modal.querySelector('#laDgBox'); if (!b2) return;
      b2.querySelectorAll('[data-ladgcell]').forEach(cell => wireLaDgCell(cell, cell.dataset.ladgcell));
    }

    function renderStageFields(rawStageId) {
      const box = modal.querySelector('#pStageFields');
      const stageCode = stageCodeOf(rawStageId);
      if (stageCode === 'KT') {
        // v5.13 (muc 1.2.1.1): Met so do/Kho vai so do/Ma rap khong con la 1 dong nhap DUY NHAT tren
        // form chinh nua - chuyen thanh danh sach rieng (renderSoDoBox, nut "Luu" luu ngay, doc lap voi
        // lan "Gui" chinh - CUNG pattern voi Giao vai/Phu kien). Xem submit handler ben duoi (da bo thu
        // thap metSoDoDai/khoVaiSoDo/maRap khoi payload chinh).
        // v5.23 (sua sai v5.21 muc 3 - phan hoi truc tiep "Sau công đoạn cắt có công đoạn giao gia
        // công... Nếu giao nhà làm thì chuyển sang công đoạn may"): toggle "Kênh sản xuất" + chon nha
        // gia cong (radio + ktGiaCongArea cu) da CHUYEN HET sang 1 cong doan MOI rieng 'GC' ("Giao gia
        // công"), dung NGAY SAU Cat, TRUOC May (xem renderStageFields('GC') o duoi + migration_v523.sql)
        // - KHONG con o Ky thuat nua. Ky thuat tu nay CHI con Sơ đồ + chon cong doan may (luon o dang
        // "Nhà Làm"/hideGiaoViec=true - viec giao NHAN VIEN & SL van CHI lam o May nhu truoc, khong doi).
        // v5.34c (Giai doan C, muc 5): khoi "Chọn công đoạn may + đơn giá" da CHUYEN sang "Tài liệu may/Đóng
        // gói" > "Đơn giá công đoạn may" (model moi: Giây giờ x Hệ số CĐ x Hệ số CN). Ky thuat tu nay CHI con
        // "Sơ đồ". Cong doan May lay cong doan tu bang moi (xem congDoanMayReadonlyHtml + GET /dongiacongdoanmay).
        /* ==========================================================================================
           🔴 v10.86 (Nguyen 11/12/2026): *"công đoạn kỹ thuật: 2 ô tích cắt ở nhà hay giao gia công.
           nếu cắt ở nhà thì theo luồng hiện tại chuyển sang cắt. nếu giao gia công thì chọn nhà gia
           công và sang đoạn kho nhập luôn, khi đó kho nhập lấy số lượng màu khai tay ở tem nhãn."*

           Đây là chỗ RẼ LUỒNG, nên đặt TRÊN ô "Sơ đồ": chọn xong mới biết lệnh có cần sơ đồ không.

           🔴 v10.87 — Ô CHỌN NHÀ GIA CÔNG HIỆN LUÔN Ở ĐÂY khi chọn "Giao gia công".
           Nguyen 12/12/2026: *"không hiện ra nhà gia công để chọn."* Bản v10.86 gỡ ô này ra (vì anh
           dặn "chọn nhà gia công NHƯ CŨ" = ở công đoạn GC) nhưng QUÊN sửa dòng hướng dẫn ngay cạnh —
           nó vẫn hứa *"Chọn nhà gia công ngay dưới đây"*. Chữ nói một đằng, màn hình làm một nẻo.

           Nay trả ô về, và ĐÂY KHÔNG PHẢI chỗ khai thứ hai: nó là **đúng cùng một component**
           `renderNhaGiaCongChiTietBox` ghi vào **đúng cùng một bảng** `DonHangChiTietNhaGiaCong` mà
           công đoạn 'GC' dùng. Khai ở Kỹ thuật hay ở Giao gia công đều ra một chỗ, mở bên kia là
           thấy y nguyên — một nguồn, hai màn nhìn vào (CLAUDE.md §0.2). Công đoạn 'GC' vẫn đi qua
           như cũ, không bỏ. */
        box.innerHTML = `<div id="ktCatONhaArea"></div>
          <div id="ktNhaGiaCongTronGoiArea"></div>
          <div class="form-row"><label>Sơ đồ</label><div id="ktSoDoArea"></div></div>`;
        function renderKtNhaGiaCongTronGoi() {
          const area = box.querySelector('#ktNhaGiaCongTronGoiArea');
          if (docCatONha(box, 'inpCatONhaKT') !== 0) { area.innerHTML = ''; return; }
          area.innerHTML = `<div class="form-row"><label>Nhà gia công — chọn nhà + số lượng giao</label>
              <div class="empty-hint" style="text-align:left;margin:0 0 6px;">Đây <b>chính là</b> ô của công đoạn <b>Giao gia công</b> — khai ở đây hay ở đó cũng là một chỗ. Bấm <b>💾 Lưu nhà gia công</b> để lưu ngay (không chờ nút Gửi).</div>
              <div id="ktNhaGiaCongChiTietArea"></div></div>`;
          renderNhaGiaCongChiTietBox(box.querySelector('#ktNhaGiaCongChiTietArea'));
        }
        box.querySelector('#ktCatONhaArea').innerHTML = oCatONhaHtml('inpCatONhaKT', detail.CatONha, detail.coCotCatONha);
        box.querySelectorAll('input[name="inpCatONhaKT"]').forEach(r => r.addEventListener('change', renderKtNhaGiaCongTronGoi));
        renderKtNhaGiaCongTronGoi();
        /* v11.36: nạp Danh mục mã rập xong mới vẽ khối sơ đồ (vẽ MỘT lần — không vẽ lại đè lên ô đang gõ). */
        const oSoDo = box.querySelector('#ktSoDoArea');
        if (daNapMaRap) renderSoDoBox(oSoDo);
        else { oSoDo.innerHTML = '<div class="empty-hint">Đang nạp danh mục mã rập...</div>'; napDsMaRap().then(() => renderSoDoBox(oSoDo)); }

        // v5.34 (mục 5): khối "Đơn giá Giao gia công (đơn hàng này)" đã CHUYỂN sang "Tài liệu may/Đóng gói"
        // → "Đơn giá giao gia công" (module.tailieukythuat.js, child 'dongiagiacong') — không còn ở Kỹ thuật.
        // (hangMucGiaCongChonHtml/wireHangMucGiaCongChon/hangMucGiaCongDaChon giờ mồ côi ở đây; submit re-save
        // #hmgcBox đã guard null nên vô hại.)
      } else if (stageCode === 'CAT') {
        // v5.18 (muc 1.2.2, dieu kien "cập nhật bên cắt khi có phiếu xuất kho vải"): canh bao ngay tai
        // frontend (backend da CHAN cung - xem POST /orders/:maDH/tiendo) khi don CHUA co Phieu xuat kho
        // vai nao - luc nay giaoVaiList rong, khong co gi de chon vao Cat.
        if (!giaoVaiList.length) {
          box.innerHTML = `<div class="empty-hint" style="color:#c0392b;background:#fdf1f0;border:1px solid #f5c6c2;border-radius:6px;padding:10px 12px;">⚠️ Đơn hàng <b>${escapeHtml(maDH)}</b> chưa có <b>Phiếu xuất kho vải</b> nào — vào <b>Kho vải → Xuất kho vải</b>, xuất vải cho đơn hàng này trước, rồi quay lại đây ghi nhận tiến độ "Cắt" (bắt buộc — máy chủ sẽ từ chối nếu bấm "Gửi" lúc chưa có phiếu xuất).</div>`;
          return;
        }
        /* v5.16 (muc 2.2.1/2.2.2, yeu cau "Khi công đoạn kỹ thuật có từ 2 sơ đồ trở lên... mỗi 1 sơ đồ
           là 1 form nhập liệu riêng"), sua lai o v5.18 (muc 1.2.3, xem renderCatMultiSoDo() o tren - doi
           tu N khoi form xep chong cung luc sang 1 o CHON so do + 1 khu vuc nhap lieu DUY NHAT).

           🔴 v8.79 — DOI TU "lon hon 1" SANG "lon hon hoac bang 1". Doc ky truoc khi doi nguoc lai.
           Ban cu: lenh co DUNG 1 so do thi di nhanh form phang, va so do duy nhat bi nhet vao mot
           <input type="hidden"> — du lieu luu DUNG nhung nguoi dung KHONG NHIN THAY so do nao ca.
           Them so do thu hai vao thi o chon moi hien ra. Nguyen bao 2026-10-10: "co 1 so do khong
           hien so do len, them 1 so do nua moi hien".

           Doi sang "lon hon hoac bang 1" con sua mot loi NANG HON ma khong ai bao:
           nhanh form phang KHONG co co che loc so do da co so cat (v6.17 chi lam cho nhanh multi),
           ma effectiveTienDoIds() nhanh CAT chi lay MAX(TienDoID) cho MOI SoDoID (qlsx.js) — nen
           lenh 1 so do ghi so cat LAN HAI se DE LAN DAU, khong cong don, khong canh bao gi.
           Nhanh multi loc so do da cat ra khoi o chon nen khong the ghi de am tham; muon sua so da
           ghi thi dung nut "✏️ Sửa / thêm cây" o khoi "Sổ cắt đã ghi nhận".

           Nhanh `else` ben duoi tu nay CHI chay khi soDoList RONG (lenh chua khai so do nao). */
        if (soDoList.length >= 1) {
          renderCatMultiSoDo(box);
        } else {
          box.innerHTML = `
            <div class="row-repeater">
              <div class="row-item" style="grid-template-columns:1fr;">
                <div class="form-row"><label>STT sổ cắt</label><input name="sttSoCat" type="number"></div>
              </div>
              <div class="row-item" style="grid-template-columns:1fr 1fr;">
                <div class="form-row"><label>Nhân viên trải vải (chọn đúng 2 người)</label>
                  <div class="checkbox-list" id="traiVaiChecklist">
                    ${nhanVienCat.map(nv => `<label class="chk-item"><input type="checkbox" class="tv-check" value="${nv.NhanVienID}"> ${escapeHtml(nv.HoTen)}</label>`).join('') || '<div class="empty-hint">Chưa có nhân viên bộ phận Cắt</div>'}
                  </div>
                </div>
                <div class="form-row"><label>Nhân viên cắt</label><select name="nhanVienCatId"><option value="">--</option>${opt(nhanVienCat, 'NhanVienID', 'HoTen')}</select></div>
              </div>
            </div>
            <div class="form-row"><label>Cây vải đưa vào cắt (chọn trong số cây đã xuất cho đơn hàng)</label>
              ${catGiatCapToggleHtml('catGcToggle')}
              <div class="row-repeater" id="catCayBox">${catPickRowHtml()}</div>
              <button type="button" class="btn small secondary" id="btnAddCatCay">+ Thêm dòng</button>
              ${/* v5.98: + thông tin đã ghi bao nhiêu sổ cắt (renderSoCatDaGhi điền vào) */''}
              <div class="sub-total">Tổng SL cái (tất cả cây): <span id="catTongCaiVal">0</span>
                <span id="catDangNhapInfo" style="margin-left:10px;"></span>
                <span id="catDaGhiInfo" style="margin-left:10px;color:#137333;"></span></div>
            </div>`;
          const catCayBox = box.querySelector('#catCayBox');
          /* v6.01: TỔNG = đã ghi ở các sổ cắt trước (box.__catDaGhiCai) + đang gõ. Trước đây chỉ cộng phần
             đang gõ nên mở lại đơn đã cắt vẫn thấy 0. Gắn hook để renderSoCatDaGhi (async) tính lại. */
          const recalcCatPhang = () => {
            const dangNhap = recalcCatBoxTotal(catCayBox, null);
            const daGhi = Number(box.__catDaGhiCai) || 0;
            const elTong = modal.querySelector('#catTongCaiVal');
            if (elTong) elTong.textContent = fmtNumber(Math.round((dangNhap + daGhi) * 100) / 100);
            const elDn = modal.querySelector('#catDangNhapInfo');
            if (elDn) elDn.innerHTML = `<b>Đang nhập:</b> ${fmtNumber(Math.round(dangNhap * 100) / 100)} cái`;
          };
          box.__recalcCatTong = recalcCatPhang;
          wireCatPickList(catCayBox, recalcCatPhang);
          wireGiatCapToggle(box, recalcCatPhang);   // v6.01
          box.querySelector('#btnAddCatCay').addEventListener('click', () => {
            catCayBox.insertAdjacentHTML('beforeend', catPickRowHtml());
            wireCatPickRow(catCayBox.lastElementChild, recalcCatPhang);
          });
          box.querySelectorAll('#traiVaiChecklist .tv-check').forEach(chk => chk.addEventListener('change', () => {
            const checked = box.querySelectorAll('#traiVaiChecklist .tv-check:checked');
            if (checked.length > 2) { chk.checked = false; toast('Chỉ được chọn tối đa 2 người trải vải.', 'error'); }
          }));
        }
        // v9.26: bỏ renderDaiSizeBar ở đây — khung dải size/mẫu nay vẽ một lần vào #daiSizeHost.
        renderSoCatDaGhi(box, maDH, perm);   // v5.35: sổ cắt đã ghi + nút In; v5.96: + nút Sửa/thêm cây
      // v5.22 (muc 1.1): nhanh 'GNGC'/'NNGC' (ledger nhieu nha gia cong/nhieu lan giao-nhan) da bi XOA
      // khoi day - khong con la CongDoanSanXuat nua. (LICH SU - "2 tab doc lap Giao/Nhan nha gia cong"
      // nhac o day cho v5.22/v5.23 da bi XOA HAN tu v5.24: giao nha gia cong THUC TE gio hoan toan qua
      // nhanh 'GC' ngay duoi day. v5.26: tab XEM rieng "Nhận nhà gia công" (v5.24/v5.25) cung da bi XOA
      // HAN - CHI con dung 1 noi DUY NHAT cho toan bo nghiep vu nay: cong doan 'GC' o day (nhap) + bao
      // cao "Lịch sử cập nhật tiến độ" khi in lenh san xuat (xem qlsx.js).
      } else if (stageCode === 'GC') {
        // v5.24 (phan hoi "có những công đoạn trùng nhau" - sua tiep v5.23): DOI HAN tu 1 RADIO (chon 1
        // trong 2) sang 2 CHECKBOX DOC LAP "Giao nhà làm"/"Giao gia công" - co the tick CA HAI (don hang
        // chia mot phan lam noi bo, mot phan thue ngoai). Bo han o "Nhà gia công (đại diện)" + o "Đơn giá
        // gia công" rieng cua v5.21-v5.23 - viec giao nha gia cong tu nay CHI con 1 co che DUY NHAT:
        // "Nhà gia công chi tiết" (moi dong = 1 nha + don gia + SO LUONG rieng, xem renderNhaGiaCongChiTietBox
        // da them cot SoLuong) hien NGAY khi tick "Giao gia công", KHONG con qua tab rieng "Giao nhà gia
        // công" nua (tab do da bi XOA - xem getTabs()/render() dau file). Khi tick "Giao nhà làm": hien
        // BANG THAM KHAO cong doan may da nhap o Ky thuat (dung LAI congDoanMayDaChonTableHtml(), CHI
        // DOC) - viec chon NHAN VIEN + SL van CHI lam o cong doan May nhu truoc (xac nhan qua cau hoi lam
        // ro voi nguoi dung, KHONG lap lai o day).
        /* 🔴 v10.68 (Nguyen 7/12/2026 — chốt lại: *"Đó là 1 KÊNH THỨ 3, GC + đóng gói, còn 2 kênh kia
           KHÔNG ĐỘNG CHẠM GÌ"*): ô tick thứ ba "Giao gia công đóng gói" đứng NGANG HÀNG hai ô kia, cùng
           một dòng. KHÔNG ràng buộc nhau, KHÔNG tự tích theo, tích được cả ba.
           Máy chủ chưa chạy migration_v926 (detail.coCotGiaCongDongGoi = false): KHÔNG hiện ô, hiện một
           dòng nói rõ phải chạy file nào — không để người dùng tích xong rồi mất (CLAUDE.md §0.1-3). */
        const coODongGoi = !!detail.coCotGiaCongDongGoi;
        box.innerHTML = `<div class="form-row"><label>Kênh sản xuất (chọn được nhiều kênh nếu đơn hàng chia nhiều phần)</label>
            <div style="display:flex;gap:20px;flex-wrap:wrap;">
              <label style="font-weight:normal;"><input type="checkbox" name="gcNhaLam" ${detail.DaGiaoNhaLam ? 'checked' : ''}> Giao nhà làm</label>
              <label style="font-weight:normal;"><input type="checkbox" name="gcGiaCong" ${detail.DaGiaoGiaCong ? 'checked' : ''}> Giao gia công</label>
              ${coODongGoi
                ? `<label style="font-weight:normal;"><input type="checkbox" name="gcDongGoi" ${detail.DaGiaoGiaCongDongGoi ? 'checked' : ''}> <b>Giao gia công đóng gói</b></label>`
                : ''}
            </div>
            ${coODongGoi
              ? `<div class="empty-hint" style="text-align:left;margin-top:6px;"><b>Giao gia công đóng gói</b>: vẫn là <b>giao gia công</b> — chỉ khác là nhà gia công làm luôn <b>QC + đóng gói</b>, nên hàng nhận về vào <b>thẳng Kho nhập</b>, không qua 2 công đoạn QC / Đóng gói ở nhà. Mọi thứ còn lại (nhà gia công, đơn giá, công nợ) y như giao gia công. Tích kèm kênh khác thì phần hàng của kênh đó vẫn đi đường cũ.</div>`
              : `<div class="empty-hint" style="text-align:left;margin-top:8px;">Ô <b>"Giao gia công đóng gói"</b> chưa dùng được: máy chủ chưa chạy <b>migration_v926.sql</b>.</div>`}
          </div>
          ${/* v10.86: lựa chọn "Cắt ở nhà / Giao gia công" nằm ở công đoạn **Kỹ thuật** (Nguyen chốt
               11/12/2026). Lệnh chọn "Giao gia công" không đi qua công đoạn này nữa. */''}
          <div id="gcNhaLamArea"></div>
          <div id="gcGiaCongArea"></div>`;

        function renderGcNhaLamArea() {
          const area = box.querySelector('#gcNhaLamArea');
          area.innerHTML = box.querySelector('input[name="gcNhaLam"]').checked
            ? `<div class="form-row"><label>Công đoạn may đã chọn cho đơn hàng này (ở "Kỹ thuật", tham khảo — nhân viên &amp; SL vẫn chọn ở công đoạn "May")</label>${congDoanMayDaChonTableHtml()}</div>`
            : '';
        }
        /* v10.68: bảng "Nhà gia công chi tiết" hiện khi tích kênh 2 HOẶC kênh 3 — công đoạn "Nhận gia
           công" đọc đúng các dòng này (nhaGiaCongChiTietList) để nhập SL nhận, nên kênh 3 không có chỗ
           khai nhà gia công thì tới NGC là bảng trống, không nhận được hàng về.
           Đây là DÙNG CHUNG hạ tầng (CLAUDE.md §0.2), KHÔNG phải ghi vào cờ của kênh 2 — nút "Lưu nhà
           gia công" là route riêng, không đụng DaGiaoNhaLam/DaGiaoGiaCong. */
        function renderGcGiaCongArea() {
          const area = box.querySelector('#gcGiaCongArea');
          const oDG_ = box.querySelector('input[name="gcDongGoi"]');
          if (box.querySelector('input[name="gcGiaCong"]').checked || (oDG_ && oDG_.checked)) {
            area.innerHTML = `<div class="form-row"><label>Giao gia công theo hạng mục (chọn hạng mục + đơn giá ở "Kỹ thuật" → thêm nhiều nhà gia công + số lượng cho từng hạng mục; đơn giá dùng chung của hạng mục, chỉ xem)</label><div id="ktNhaGiaCongChiTietArea"></div></div>`;
            renderNhaGiaCongChiTietBox(box.querySelector('#ktNhaGiaCongChiTietArea'));
          } else {
            area.innerHTML = '';
          }
        }
        /* 🔴 v10.85a — Ô "CẮT Ở NHÀ", chỉ hiện khi tích "Giao gia công đóng gói".
           Bỏ tích đóng gói thì ô biến mất NHƯNG giá trị đang lưu KHÔNG bị xoá: lúc Gửi, hàm đọc ô
           trả `undefined` ⇒ máy chủ không đụng cột (xem docCatONha + ghiCatONha). Tích lại là thấy
           đúng giá trị cũ. Tự ghi 1 khi ô biến mất là lặng lẽ đổi nguồn màu của lệnh đang chạy. */
        renderGcNhaLamArea();
        renderGcGiaCongArea();
        box.querySelector('input[name="gcNhaLam"]').addEventListener('change', renderGcNhaLamArea);
        /* 🔴 v10.68: BA Ô ĐỘC LẬP — tích/bỏ ô nào chỉ đổi ô đó. KHÔNG tự tích chéo, KHÔNG tự bỏ chéo
           (Nguyen: *"2 kênh kia không động chạm gì"*). Cả hai ô chỉ cùng vẽ lại bảng nhà gia công. */
        const oGiaCong = box.querySelector('input[name="gcGiaCong"]');
        const oDongGoi = box.querySelector('input[name="gcDongGoi"]');
        oGiaCong.addEventListener('change', renderGcGiaCongArea);
        if (oDongGoi) oDongGoi.addEventListener('change', renderGcGiaCongArea);
      } else if (stageCode === 'MAY') {
        // v5.5: chua chon nha gia cong nao cung coi nhu "Nha Lam" - dong nhat voi quy uoc da co san o
        // backend tinhNextStage() ("chua giao cho ai -> gia dinh se lam noi bo, khong nhay qua May").
        // v5.8: doi dieu kien tu so sanh TEN sang dung NhaGiaCongID/LaNoiBoNhaGiaCong (xem migration_v58.sql
        // + getOrderByMaDH trong qlsx.js) - khong con phu thuoc chuoi "Nhà Làm" hien thi.
        // v5.21 (muc 3): uu tien doc trang thai tuong minh da chon o cong doan 'GC' - dong nhat voi
        // giaCongNgoai o backend tinhNextStage(). Don CU chua tung mo lai 'GC' fallback ve cach suy luan
        // CU tu NhaGiaCongID/LaNoiBoNhaGiaCong.
        // v5.24: doi tu detail.KenhSanXuat (don gia tri, mo coi tu v5.24) sang 2 co doc lap
        // DaGiaoNhaLam/DaGiaoGiaCong - May hien "Cong doan may" (showGiaoViec=true) tru khi don CHI gia
        // cong ngoai (giong dieu kien giaCongNgoaiFE o tren/chiGiaCongNgoai o backend).
        // v10.68: "Giao gia công đóng gói" cũng là gia công ngoài — gộp bằng OR, đúng như backend.
        const coGCNgoai = !!detail.DaGiaoGiaCong || !!detail.DaGiaoGiaCongDongGoi;
        const showGiaoViec = (detail.DaGiaoNhaLam || coGCNgoai)
          ? !(coGCNgoai && !detail.DaGiaoNhaLam)
          : (!detail.NhaGiaCongID || !!detail.LaNoiBoNhaGiaCong);
        box.innerHTML = `
          ${/* v6.12: hiện "số bàn cắt đang tính / TỔNG số bàn cắt của đơn" (vd 6/7) — đơn cắt nhiều đợt
               thì 2 số này khác nhau, nhìn là biết còn đợt cắt chưa được tính vào. */''}
          <div class="form-row"><label>Tổng SL cắt (đã quy đổi, chỉ tính màu chính)</label>
            <div class="readonly-fact">${fmtNumber(slCatTongChinh)} cái — Số bàn cắt: ${fmtNumber(detail.slCatSoBan || 0)}/${fmtNumber(detail.slCatSoBanTatCa != null ? detail.slCatSoBanTatCa : (detail.slCatSoBan || 0))} bàn${Number(detail.slCatSoBanTatCa || 0) > Number(detail.slCatSoBan || 0) ? ' <span style="color:#b06000;">(đơn cắt nhiều đợt — số trên chỉ tính đợt cắt gần nhất)</span>' : ''}</div>
            ${canhBaoCayChuaRo}</div>
          ${showGiaoViec ? `<div class="form-row"><label>Công đoạn may đã chọn cho đơn hàng này (ở "Kỹ thuật")</label><div id="mayCongDoanMayArea"></div></div>` : `<div class="form-row"><label>Công đoạn may đã chọn cho đơn hàng này (ở "Kỹ thuật")</label>${congDoanMayDaChonTableHtml()}</div>`}
          <div class="form-row"><label>Số lượng lũy kế theo màu (tham khảo SL cắt từng màu)</label>
            <div class="row-repeater">${mauQtyRowsHtml('MAY')}</div>
          </div>
          ${showGiaoViec ? `<div class="form-row"><label>Lịch sử giao việc nội bộ đã ghi nhận</label>
            <div id="mayPcmArea">${phanCongMayExistingTableHtml()}</div></div>` : ''}`;
        if (showGiaoViec) {
          // v5.8.1: dung 1 khu vuc con RIENG (#mayCongDoanMayArea) de ve lai, tranh xoa trang cac o "SL
          // lũy kế theo màu" (.mau-qty, o nhap KHONG luu state) moi khi doi 1 dong "Nhân viên & SL" - CUNG
          // 1 loai loi da tung fix cho Ky thuat qua renderKyThuatCongDoanMayArea() (xem ham do o tren).
          // v5.23 (yeu cau "hiển thị đơn giá từ công đoạn kỹ thuật đã nhập"): doi tu congDoanMayChonHtml()/
          // wireCongDoanMayChon() (bang SUA duoc gia/he so/them/xoa cong doan, y nguyen Ky thuat - cach cu
          // tu v5.8.1) sang congDoanMayReadonlyHtml()/wireCongDoanMayReadonly() (bang CHI DOC gia/he so,
          // chi con "Nhân viên & SL" sua duoc - xem 2 ham do o tren, ngay sau wireCongDoanMayChon()).
          function renderMayCongDoanMayArea() {
            const area = box.querySelector('#mayCongDoanMayArea');
            if (!area) return;
            /* v6.18: thêm nút "💾 Lưu giao việc" NGAY dưới bảng nhân viên & SL — giao được ai thì lưu người
               đó, "Gửi" để dành cho lúc CHỐT công đoạn (Gửi mới đẩy con trỏ công đoạn sang bước sau). */
            area.innerHTML = congDoanMayReadonlyHtml()
              + `<div class="toolbar" style="margin-top:6px;">
                   <button type="button" class="btn small" id="btnLuuGiaoViecMay">💾 Lưu giao việc (chưa Gửi)</button>
                   <span class="empty-hint" style="padding:0;">Lưu để giữ phần đã giao; khi nào xong hết mới bấm <b>Gửi</b> để chốt công đoạn.</span>
                 </div>`;
            wireCongDoanMayReadonly();
            const bLuuGV = area.querySelector('#btnLuuGiaoViecMay');
            if (bLuuGV) bLuuGV.addEventListener('click', async () => {
              const cellBox = box.querySelector('#mayCdmBox') || area;
              const items = Array.from(cellBox.querySelectorAll('[data-ktgvrow]')).map(rowEl => {
                const cell = rowEl.closest('[data-ktgvcell]');
                const cdmId = cell ? cell.dataset.ktgvcell : null;
                return {
                  nhanVienId: getSearchableValue('ktgv_' + cdmId + '_' + rowEl.dataset.idx),
                  dongiaCongDoanMayId: cdmId,
                  soLuong: rowEl.querySelector('.ktgv-sl').value
                };
              }).filter(g => g.nhanVienId && g.dongiaCongDoanMayId && g.soLuong !== '');
              if (!items.length) { toast('Chưa có dòng giao việc nào (chọn nhân viên + nhập SL).', 'error'); return; }
              // Cùng khống chế như lúc Gửi: tổng SL giao trong 1 công đoạn ≤ tổng SL cắt màu chính.
              for (const cell of cellBox.querySelectorAll('[data-ktgvcell]')) {
                const tongCell = Array.from(cell.querySelectorAll('.ktgv-sl')).reduce((s, i) => s + (Number(i.value) || 0), 0);
                if (slCatTongChinh > 0 && tongCell > slCatTongChinh) {
                  toast(`Tổng SL giao trong 1 công đoạn (${fmtNumber(tongCell)}) vượt tổng SL cắt màu chính (${fmtNumber(slCatTongChinh)}).`, 'error');
                  return;
                }
              }
              const oNgay = modal.querySelector('[name="ngayGhiNhan"]');
              try {
                await apiPost(`/api/qlsx/orders/${encodeURIComponent(maDH)}/giaoviecmay`, {
                  items, ngayGhiNhan: (oNgay && oNgay.value) || null
                });
                toast(`Đã lưu ${items.length} dòng giao việc.`, 'success');
                /* v6.19: KHÔNG chỉ xoá trắng ô rồi thôi — nạp lại danh sách đã giao và VẼ LẠI khu vực này,
                   để mấy dòng vừa lưu HIỆN NGAY TẠI ĐÓ dưới dạng dòng sửa-được (💾/🗑️). Xoá các dòng nhập
                   tạm (ktGiaoViecByStage) vì chúng đã thành dòng đã lưu — nếu giữ lại thì bấm "Gửi" sau đó
                   sẽ ghi trùng thêm 1 lần nữa. */
                try {
                  phanCongMayList = (await apiGet(`/api/qlsx/orders/${encodeURIComponent(maDH)}/phancongmay`)).data || [];
                } catch (e) { /* không tải lại được thì thôi, dữ liệu đã lưu xong */ }
                ktGiaoViecByStage = {};
                renderMayCongDoanMayArea();
                lamMoiBangLichSuMay();
              } catch (err) { toast(err.message, 'error'); }
            });
          }
          renderMayCongDoanMayArea();
          wirePhanCongMayEdit(box);
        }
        // v6.12: khối "Ghi nhận May đã gửi" — xem/sửa/xóa từng lần đã Gửi (giống sổ cắt ở công đoạn Cắt).
        renderMayDaGhi(box, maDH, perm);
      } else if (stageCode === 'KN') {
        /* v7.56: NHẬP NHIỀU ĐỢT. Các đợt CỘNG DỒN (xem effectiveTienDoIds ở backend), nên form phải
           hiện "đã nhập lũy kế" và "còn lại so với sổ cắt" — không thì người dùng không biết đợt này
           nên nhập bao nhiêu, và dễ nhập lại cả số đã nhập rồi. Số lũy kế lấy từ backend
           (detail.slKhoNhapTheoMau), CÙNG hàm với con số hệ thống đang tính. */
        const daNhapTheoMau = detail.slKhoNhapTheoMau || {};
        /* v11.74 (Nguyen 30/12: "vị trí theo mã hàng, vị trí nhập khi công đoạn kho nhập ở ghi tiến độ nhập vào"): máy chủ trả
           detail.viTriKho = { hienTai, theKho, goiY, coCot } (utils/viTriKho). null = máy chủ cũ / thiếu util ⇒ không vẽ ô, form như cũ. */
        const vtKho = detail.viTriKho || null;
        /* ==========================================================================================
           v8.53 — SỐ ĐÃ NHẬP LŨY KẾ: LƯU LÀ TỔNG **CÁI**, TÁCH NGƯỢC RA RI + LẺ ĐỂ HIỂN THỊ.

           `slKhoNhapTheoMau` = tổng thô TienDoChiTietMau.SoLuongLuyKe của công đoạn Kho nhập. Đó là
           con số ĐÃ quy đổi sẵn lúc ghi (Ri × hệ số + lẻ), tức TỔNG CÁI — KHÔNG phải số ri.
           Bản v8.52 nhân nó với hệ số thêm một lần nữa -> phồng lên đúng <hệ số> lần. Nguyen phát
           hiện: "bạn đang lấy số lượng cột tổng cái x hệ số".

           Tách ngược (Nguyen chốt cách hiển thị):
               ri  = tổng ÷ hệ số      (chia nguyên)
               lẻ  = tổng − ri × hệ số (phần dư)
               hiện: "43 Ri (215 cái) + 3 cái lẻ"
           Tách được chính xác vì lúc ghi, phần lẻ luôn nhỏ hơn một ri.

           `ct.SoLuong` (từ Cắt) cũng là CÁI, nên "Còn lại" trừ thẳng, KHÔNG nhân chia gì thêm.
           ========================================================================================== */
        /* v8.59: mọi thứ đổi sang khoá theo (màu, dải). Lệnh không tách thì dai = null và
           daNhapCuaDong() tự lùi về bản đồ theo màu cũ — số y hệt trước. */
        const daNhapCai = (ct, dai) => daNhapCuaDong('KN', ct, dai);
        const daNhapRiLe = (ct, dai) => {
          /* v9.23: kiểu MẪU thì ô "Còn lại" ngay bên cạnh là phần còn lại CHUNG của cả màu, nên ô
             "Đã nhập" cũng phải là số CHUNG — nếu không ba ô cạnh nhau không trừ ra nhau
             (108 − 54 = 0 trên màn hình). Giống hệt cách oLuyKeHtml làm cho QC/Đóng gói. */
          const tong = laTachMau ? daGhiCuaMau('KN', ct) : daNhapCai(ct, dai);
          const he = caiMotRi(dai);   // v9.82: số cái trong 1 ri (số size), không phải cái/lớp
          if (!(he > 0)) return { ri: 0, cuaRi: 0, le: tong, tong };
          const ri = Math.trunc(tong / he);
          const cuaRi = ri * he;
          return { ri, cuaRi, le: tong - cuaRi, tong };
        };
        /* v9.23: ở kiểu MẪU đây là phần còn lại CHUNG của cả màu (hai mẫu ăn chung một bàn cắt) —
           xem conLaiCuaDong. Ô "Còn lại" và data-conlai (cảnh báo khi gõ) đều dùng chung nó. */
        const conLaiCua = (ct, dai) => conLaiCuaDong('KN', ct, dai);
        /* ==========================================================================================
           v8.49 — KHO NHẬP NHẬP GIỐNG ĐÓNG GÓI: "Ri" + "SL lẻ (cái)" + cột "Tổng (cái)" tự tính.
           v8.52 SỬA LẠI HỆ SỐ: 1 ri = **HeSoQuyDoi của lệnh** cái, KHÔNG phải TongSoLop.
           TongSoLop (số lớp) chính là SỐ RI cắt được — xem khối ghi chú dài ở soLuongRiLe().

           ⚠️ ĐÂY LÀ THAY ĐỔI VỀ Ý NGHĨA, không chỉ về giao diện — và nó VÁ một lỗ có sẵn:
           - Trước v8.49 form có ô "Đơn vị" (Cái/Ri) và gửi donViDaChon lên. NHƯNG từ v6.91 backend
             KHÔNG CÒN nhân hệ số ở đâu cả (khối cộng DELTA vào TheKho.NhapCai đã bị gỡ) — nên chọn
             "Ri" rồi gõ 40 là CSDL lưu đúng số 40. Ô đơn vị đó thực chất chỉ còn là nhãn hiển thị.
           - Nay bỏ hẳn ô đó: form tự quy đổi Ri × hệ số + lẻ và gửi thẳng số CÁI.
           - v8.53: số lưu xuống LÀ TỔNG CÁI (Ri × hệ số + lẻ). Mọi chỗ đọc lại đều dùng thẳng, rồi
             TÁCH NGƯỢC ra Ri/lẻ khi cần hiển thị (daNhapRiLe) — không nhân hệ số thêm lần nào.
           Lệnh chưa khai hệ số quy đổi: ô Ri thành "—", nhập thẳng số cái vào ô "SL lẻ" — giống hệt
           đường lùi của Đóng gói, không chặn nhập liệu.
           ========================================================================================== */
        box.innerHTML = `<div class="form-row"><label>Số lượng thực tế nhập kho theo màu — nhập số Ri + số lẻ; cột "Tổng (cái)" là số sẽ được lưu</label>
          <div class="empty-hint" style="text-align:left;">Nhập được <b>nhiều đợt</b>: mỗi lần Gửi là một đợt, các đợt <b>cộng dồn</b>. Ô nhập chỉ điền phần <b>nhập thêm lần này</b>, không điền lại số đã nhập.</div>
          ${!mauTuKhaiTay ? '' : ('<div style="background:#fff8e1;border:1px solid #ffe082;border-radius:4px;padding:6px 8px;margin:4px 0 8px;font-size:13px;color:#7a5600;">⚠️ ' + (khongCatViDongGoi
            ? 'Lệnh này <b>giao gia công đóng gói</b> — cả lô vải đi ra ngoài nên ở nhà không có sổ cắt. Danh sách màu lấy từ <b>Tem nhãn › Thông tin sản phẩm</b>, và <b>Kho nhập không đối chiếu số lượng với sổ cắt</b> (các ô “SL từ Cắt” / “Còn lại” để “—”). Muốn có đối chiếu thì bỏ tích <b>Giao gia công đóng gói</b> ở Ghi tiến độ › <b>Giao gia công</b>.'
            : 'Lệnh này khai là <b>không cắt ở nhà</b> nên không có sổ cắt. Danh sách màu lấy từ <b>Tem nhãn › Thông tin sản phẩm</b>, và <b>không có mốc đối chiếu</b> (các ô “SL từ Cắt” / “Còn lại” để “—”). Nếu lệnh này thật ra <b>có cắt ở nhà</b>, mở Ghi tiến độ › <b>Kỹ thuật</b> chọn lại <b>“Cắt ở nhà”</b>.') + '</div>')}
          ${/* v9.33: lệnh đã tách thì mỗi dải/mẫu là một khối riêng (xem khoiTheoDai). */''}
          <div class="row-repeater">${khoiTheoDai(({ ct, dai }) => {
            /* v8.52: hệ số Ri → cái là HeSoQuyDoi CỦA LỆNH (xem soLuongRiLe). TongSoLop là SỐ RI
               cắt được, không phải hệ số — trước đây dùng nhầm nó làm hệ số.
               v8.59: lệnh đã tách dải thì lấy hệ số CỦA DẢI. */
            const heSo = caiMotRi(dai);   // v9.82: số cái trong 1 ri (số size), không phải cái/lớp của bàn
            const coHeSo = heSo > 0;
            const dk = `data-mausac="${ct.MauSacID}" data-dai="${dai ? dai.ID : ''}"`;
            const oRi = coHeSo
              ? `<input type="number" min="0" step="1" class="kn-ri-qty" ${dk} placeholder="Ri">`
              : `<input type="number" class="kn-ri-qty" ${dk} placeholder="—" disabled title="Chưa biết 1 ri mấy cái">`;
            const caiCat = Number(ct.TongCaiTuBan) || Number(ct.SoLuong) || 0;
            const riCat = coHeSo ? Math.round((caiCat / heSo) * 100) / 100 : 0;
            const ghiChu = coHeSo
              ? `1 ri = <b>${fmtNumber(heSo)}</b> cái — ${nhanHeSo(dai, ct)}`
                + (caiCat > 0 ? ` · Cắt <b>${fmtNumber(caiCat)}</b> cái = <b>${fmtNumber(riCat)} ri</b>${laTachMau ? ' (một bàn chung, không phải mỗi mẫu từng ấy)' : ''}` : '')
              : nhanHeSo(dai, ct);
            return `
            <div class="row-item" style="grid-template-columns:190px 100px 110px 110px 120px 110px 170px 100px;">
              <div class="form-row"><label>${nhanDong(ct, dai)}</label></div>
              <div class="form-row"><label>Ri</label>${oRi}</div>
              <div class="form-row"><label>SL lẻ (cái)</label><input type="number" min="0" step="1" class="kn-le-qty" ${dk} placeholder="cái"></div>
              <div class="form-row"><label>Tổng (cái)</label><div class="readonly-fact kn-tong" ${dk} data-heso="${heSo}" data-conlai="${conLaiCua(ct, dai)}" data-tenmau="${escapeHtml(ct.TenMau)}${dai ? ' · ' + escapeHtml(dai.TenDai) : ''}" style="font-weight:600;">0</div></div>
              ${/* v8.34: thêm cột SL công đoạn TRƯỚC (Đóng gói) - biết đã đóng gói bao nhiêu mà nhập
                   kho bao nhiêu. Lấy từ CHÍNH slTheoMauCongDoan backend trả (cùng hàm tính với
                   "Đã nhập lũy kế" ngay bên cạnh) nên 2 con số so được với nhau. */''}
              <div class="form-row"><label>${escapeHtml(tenCongDoanTheoMa('DG'))}</label><div class="readonly-fact">${
                (() => { const v = (slTheoMauCongDoan['DG'] || {})[String(ct.MauSacID)];
                         return v == null ? '<span style="color:#8a8a8a;">chưa ghi</span>' : fmtNumber(Number(v) || 0); })()
              }</div></div>
              ${/* ⚠️ v8.59.2 — Ô NÀY LÀ RIÊNG CỦA FORM KHO NHẬP, không đi qua oDoiChieuHtml() như
                   Đóng gói. Bản v8.59 sửa hệ số theo dải ở mọi nơi NHƯNG BỎ SÓT ô này, nên nó vẫn
                   hiện TỔNG CẢ MÀU cho mọi dải (Nguyen phát hiện 2026-10-01).
                   Phải dùng slCatCuaDong(ct, dai) = số lớp × hệ số DẢI, đúng như Đóng gói. */''}
              <div class="form-row"><label>SL tổng từ Cắt${nhanChungMau}</label><div class="readonly-fact">${oMocHtml(slCatCuaDong(ct, dai))}</div></div>
              ${/* v8.53 (Nguyen chốt cách viết): "43 Ri (215 cái) + 3 cái lẻ" — GỌN TRONG MỘT Ô.
                   Ri và lẻ tách ngược từ tổng cái đang lưu (xem daNhapRiLe ở trên), KHÔNG nhân thêm
                   hệ số lần nào nữa. Hệ số đã nằm ở dòng ghi chú ngay dưới của đúng màu đó. */''}
              <div class="form-row"><label>Đã nhập (lũy kế)${nhanChungMau}</label><div class="readonly-fact">${
                (() => {
                  const x = daNhapRiLe(ct, dai);   // v9.23: ô này vẫn là RIÊNG của mẫu — đó là số đã nhập thật của dòng
                  if (!coHeSo) return `${fmtNumber(x.tong)} cái`;
                  const phanRi = `${fmtNumber(x.ri)} Ri <span style="color:#5f6368;font-weight:400;">(${fmtNumber(x.cuaRi)} cái)</span>`;
                  return x.le > 0 ? `${phanRi} + ${fmtNumber(x.le)} cái lẻ` : phanRi;
                })()
              }</div></div>
              <div class="form-row"><label>Còn lại${nhanChungMau}</label><div class="readonly-fact" style="color:${mauTuKhaiTay ? '#8a8a8a' : (conLaiCua(ct, dai) > 0 ? '#c0392b' : '#137333')};font-weight:600;">${oMocHtml(conLaiCua(ct, dai))}</div></div>
            </div>
            <div class="empty-hint" style="text-align:left;margin:-6px 0 8px 0;">${escapeHtml(ct.TenMau)}: ${ghiChu}${bangBanCat(ct, dai)}</div>`;
          }, mauTuKhaiTay
               ? '<div class="empty-hint" style="text-align:left;">Lệnh <b>không cắt ở nhà</b> nên màu lấy từ <b>Tem nhãn › Thông tin sản phẩm</b> — mà ở đó <b>chưa khai màu nào</b>. Mở màn Tem nhãn của lệnh này, khai danh sách màu (có nút <b>⤓ Chép màu từ vải</b>) rồi quay lại.</div>'
               : '<div class="empty-hint">Chưa ghi nhận Cắt — chưa có màu để nhập kho.</div>')}</div>
          </div>
          ${/* v11.74: VỊ TRÍ TRONG KHO (dãy / kệ) ghi ngay lúc nhập kho — vào thẻ kho của mã hàng (và lệnh, để phiếu nhập kho
               sinh thẻ kho sau còn chép sang). Gợi ý các vị trí đã dùng để gõ thống nhất (sơ đồ kho bước 2 gắn theo chuỗi).
               Rỗng = giữ nguyên. Chưa chạy migration_v944 ⇒ readonly + nói rõ file. */''}
          ${vtKho ? `<div class="form-row" style="margin-top:8px;">
            <label>Vị trí trong kho (dãy / kệ)</label>
            <input type="text" id="knViTriKho" list="knDlViTriKho" maxlength="100" placeholder="VD: Dãy A - Kệ 3" value="${escapeHtml(vtKho.hienTai || '')}" ${vtKho.coCot === false ? 'readonly style="background:#f5f6f8;"' : ''}>
            <datalist id="knDlViTriKho">${(vtKho.goiY || []).map(x => `<option value="${escapeHtml(x)}">`).join('')}</datalist>
            <div class="empty-hint" style="margin-top:2px;">${vtKho.coCot === false
              ? '<span style="color:#b06000;">Chưa có cột Vị trí kho trên máy chủ — chạy <code>sqlcmd -S . -E -d QLNoiBo -i database\\migration_v944.sql</code>.</span>'
              : (vtKho.theKho ? 'Ghi vào thẻ kho <b>' + escapeHtml(vtKho.theKho.MaHang) + '</b> (và lệnh). ' : 'Mã chưa có thẻ kho — ghi vào lệnh; phiếu nhập kho sinh thẻ kho sẽ chép sang. ')
                + 'Để trống = giữ nguyên. Cùng một chỗ thì gõ cùng một tên (chọn từ gợi ý).'}</div>
          </div>` : ''}
          ${/* v7.57: LUA CHON KET THUC. Chua nhap du so cat thi mac dinh don O LAI cong doan Kho nhap
                de nhap tiep dot sau; tich o nay la ket thuc lenh (chuyen "Hoàn thành") DU CHUA DU —
                thuc te hoan thien khong du theo so cat la binh thuong (hang loi, hut, huy...).
                Nhap DU roi thi lenh tu ket thuc, o nay khong con y nghia -> ghi ro trong dong goi y. */''}
          <div class="form-row" style="margin-top:8px;">
            <label style="display:flex;gap:6px;align-items:center;">
              <input type="checkbox" id="knKetThuc" name="ketThucKhoNhap">
              <b>Đã hoàn thành</b> — kết thúc lệnh dù chưa nhập đủ số sổ cắt
            </label>
            <div class="empty-hint" id="knKetThucGoiY" style="margin-top:2px;"></div>
          </div>
          <div id="knDaGhi"></div>`;
        /* Dòng gợi ý nói đúng tình trạng HIỆN TẠI của lệnh (đã nhập / sổ cắt / còn lại) — người dùng
           quyết định có tích hay không mà không phải tự cộng lại từng màu. */
        (() => {
          /* v8.53: số đã nhập ĐÃ là tổng CÁI, cộng thẳng — không nhân chia gì (xem daNhapCai).
             v8.59: cộng theo TỪNG DÒNG (màu × dải) để lệnh đã tách vẫn ra đúng tổng. */
          /* v9.23: gom theo MÀU (xem slCatCuaMau) — kiểu MẪU cộng thẳng mọi dòng là mốc sổ cắt
             nhân đôi, lệch với chính backend đang đo theo màu. */
          const tongCat = tongCatCuaLenh();
          const tongDaNhap = tongDaGhiCuaLenh('KN');
          const con = Math.max(0, tongCat - tongDaNhap);
          const el = box.querySelector('#knKetThucGoiY');
          if (!el) return;
          el.innerHTML = tongCat <= 0
            ? 'Lệnh chưa ghi tiến độ Cắt nên không có mốc để đối chiếu — bấm Gửi là lệnh kết thúc như cũ.'
            : (con > 0
              ? `Đã nhập <b>${fmtNumber(tongDaNhap)}</b> / sổ cắt <b>${fmtNumber(tongCat)}</b> — còn <b style="color:#c0392b;">${fmtNumber(con)}</b>. `
                + 'KHÔNG tích: lệnh <b>ở lại</b> công đoạn Kho nhập để nhập tiếp đợt sau.'
              : `Đã nhập <b>${fmtNumber(tongDaNhap)}</b> / sổ cắt <b>${fmtNumber(tongCat)}</b> — <b style="color:#137333;">đã đủ</b>, lệnh tự kết thúc khi Gửi.`);
        })();
        wireRiTotals(box, 'kn');   // v8.49: cột "Tổng (cái)" tự tính khi gõ Ri / SL lẻ
        // v7.56: khối "Kho nhập đã ghi" — xem/sửa/xóa từng đợt (giống "Ghi nhận May đã gửi").
        renderKhoNhapDaGhi(box.querySelector('#knDaGhi'), maDH, perm);
      } else if (stageCode === 'GIT') {
        // v5.32: Giao in theu - hien tong SL ban cat mau chinh (tham khao) + chon NHIEU nha in theu + SL giao.
        box.innerHTML = `<div class="form-row"><label>Tổng SL bàn cắt (màu chính)</label><div class="readonly-fact">${fmtNumber(slCatTongChinh)} cái</div>${canhBaoCayChuaRo}</div>
          <div class="form-row"><label>Giao nhà in thêu (chọn nhiều nhà + số lượng giao)</label><div id="gitArea"></div></div>`;
        renderInTheBox(box.querySelector('#gitArea'), 'giao');
      } else if (stageCode === 'NIT') {
        // v5.32: Nhan in theu - hien nha da giao + SL giao, nhap SL nhan.
        box.innerHTML = `<div class="form-row"><label>Nhận hàng in thêu về (nhập SL nhận từng nhà đã giao ở công đoạn "Giao in thêu")</label><div id="nitArea"></div></div>`;
        renderInTheBox(box.querySelector('#nitArea'), 'nhan');
      } else if (stageCode === 'NGC') {
        // v5.30: "Nhan gia cong" - hien cac nha DA GIAO (nhaGiaCongChiTietList, gan o cong doan 'GC') kem
        // hang muc + SL giao, nhap SL NHAN tung nha. Luu NGAY qua nut "💾 Lưu số lượng nhận" (PUT .../:id/nhan),
        // KHONG qua "Gửi" chinh (bam Gửi chi de chuyen cong doan).
        /* v9.00 (Nguyen 2026-10-24: "ghi tiến độ: ở user admin có thể sửa, xóa ở các công đoạn" → chốt
           qua hỏi lại: thiếu ở NHẬN GIA CÔNG, áp theo quyền Sửa/Xóa chức năng Ghi tiến độ).
           Trước: ở đây chỉ gõ được SL nhận; muốn đổi nhà / SL giao / ghi chú hay bỏ một dòng giao nhầm
           phải quay về công đoạn Giao gia công. Nay mỗi dòng có Sửa (nhà, SL giao, ghi chú — dùng lại
           PUT /nhagiacongchitiet/:id của GC, KHÔNG đụng SL nhận) và Xóa (DELETE dòng — mất cả SL nhận
           đã ghi, hộp xác nhận nói rõ vì công nợ nhà gia công đọc SL nhận × đơn giá).
           Gate giao diện theo coQuyenSuaTienDo()/coQuyenXoaTienDo() (ChucNang 'tiendo', admin luôn có);
           backend hai route đó vẫn gate QLSX edit như từ v5.16 — chung với nút Sửa/Xóa ở công đoạn GC. */
        const ngcNhanCoDai = !!coTachDai;
        function renderNgcNhanBox() {
          const coSua = coQuyenSuaTienDo(), coXoa = coQuyenXoaTienDo();
          const soCot = 5 + (ngcNhanCoDai ? 1 : 0) + ((coSua || coXoa) ? 1 : 0);
          box.innerHTML = `<div class="form-row"><label>Nhận hàng gia công về (nhập SL nhận cho từng nhà đã giao ở công đoạn "Giao gia công")</label>
            <table><thead><tr><th style="width:38px;">STT</th><th>Hạng mục</th><th>Nhà gia công</th>${ngcNhanCoDai ? `<th>${tuDaiHoa}</th>` : ''}<th>SL giao</th><th>SL nhận</th>${(coSua || coXoa) ? '<th style="width:120px;"></th>' : ''}</tr></thead>
            <tbody>${nhaGiaCongChiTietList.map((n, __i) => `<tr data-id="${n.ID}"><td style="text-align:center;">${__i + 1}</td>
              <td>${escapeHtml(n.TenHangMuc || '')}</td><td>${escapeHtml(n.TenNha || '')}</td>
              ${ngcNhanCoDai ? `<td>${n.TenDai ? escapeHtml(n.TenDai) : `<span class="badge warn">chưa gắn ${tuDaiThuong}</span>`}</td>` : ''}
              <td style="text-align:right;">${n.SoLuong != null ? fmtNumber(n.SoLuong) : ''}</td>
              <td><input type="number" min="0" class="ngc-nhan" data-id="${n.ID}" value="${n.SoLuongNhan != null ? n.SoLuongNhan : ''}" style="width:90px;"></td>
              ${(coSua || coXoa) ? `<td>${coSua ? `<button type="button" class="btn small secondary ngcn-edit" data-id="${n.ID}" title="Đổi nhà gia công / SL giao / ghi chú của dòng này">Sửa</button> ` : ''}${coXoa ? `<button type="button" class="btn small danger ngcn-del" data-id="${n.ID}" title="Bỏ dòng giao này">Xóa</button>` : ''}</td>` : ''}</tr>`).join('')
              || `<tr><td colspan="${soCot}" class="empty-hint">Chưa giao gia công cho nhà nào (làm ở công đoạn "Giao gia công").</td></tr>`}</tbody></table>
            ${nhaGiaCongChiTietList.length ? '<div style="margin-top:8px;"><button type="button" class="btn small" id="btnSaveNhan">💾 Lưu số lượng nhận</button></div>' : ''}
          </div>`;
          const btnSaveNhan = box.querySelector('#btnSaveNhan');
          if (btnSaveNhan) btnSaveNhan.addEventListener('click', async () => {
            const inputs = Array.from(box.querySelectorAll('.ngc-nhan'));
            try {
              for (const i of inputs) {
                await apiPut(`/api/qlsx/orders/${maDH}/nhagiacongchitiet/${i.dataset.id}/nhan`, { soLuongNhan: i.value || null });
              }
              const fresh = await apiGet(`/api/qlsx/orders/${maDH}/nhagiacongchitiet`);
              nhaGiaCongChiTietList = fresh.data || [];
              toast('Đã lưu số lượng nhận.', 'success');
            } catch (err) { toast(err.message, 'error'); }
          });
          // v9.00: Xóa một dòng giao (kèm SL nhận đã ghi của dòng đó).
          box.querySelectorAll('.ngcn-del').forEach(btn => btn.addEventListener('click', async () => {
            const row = nhaGiaCongChiTietList.find(n => String(n.ID) === String(btn.dataset.id));
            if (!row) return;
            const slNhan = row.SoLuongNhan != null ? fmtNumber(row.SoLuongNhan) : '—';
            if (!confirm(`Xóa dòng giao "${row.TenHangMuc || ''}" — ${row.TenNha || ''} (SL giao ${row.SoLuong != null ? fmtNumber(row.SoLuong) : '—'}, SL nhận ${slNhan})?\n\n`
              + 'Mất cả số lượng nhận đã ghi của dòng này. Công nợ / lương gia công của nhà đó sẽ giảm đúng phần này. Không hoàn tác được.')) return;
            try {
              await apiDelete(`/api/qlsx/orders/${maDH}/nhagiacongchitiet/${row.ID}`);
              nhaGiaCongChiTietList = nhaGiaCongChiTietList.filter(n => String(n.ID) !== String(row.ID));
              toast('Đã xóa dòng giao.', 'success'); renderNgcNhanBox();
            } catch (err) { toast(err.message, 'error'); }
          }));
          // v9.00: Sửa tại chỗ nhà gia công / SL giao / ghi chú (cùng khuôn với ngc-edit ở công đoạn GC).
          box.querySelectorAll('.ngcn-edit').forEach(btn => btn.addEventListener('click', () => {
            const row = nhaGiaCongChiTietList.find(n => String(n.ID) === String(btn.dataset.id));
            if (!row) return;
            const tr = btn.closest('tr');
            tr.innerHTML = `<td></td><td>${escapeHtml(row.TenHangMuc || '')}</td>
              <td>${searchableSelectHtml('ngcnEdit_' + row.ID, dm.nhaGiaCong, 'NhaGiaCongID', n => n.TenNha, row.NhaGiaCongID)}</td>
              ${ngcNhanCoDai ? `<td>${row.TenDai ? escapeHtml(row.TenDai) : ''}</td>` : ''}
              <td><input class="ngcn-edit-soluong" type="number" min="0" value="${row.SoLuong != null ? row.SoLuong : ''}" style="width:80px;"></td>
              <td style="color:#5f6368;font-size:12px;">${row.SoLuongNhan != null ? fmtNumber(row.SoLuongNhan) : ''}<br><input class="ngcn-edit-ghichu" placeholder="Ghi chú" value="${escapeHtml(row.GhiChu || '')}" style="width:120px;"></td>
              <td><button type="button" class="btn small ngcn-save">Lưu</button> <button type="button" class="btn small secondary ngcn-cancel">Hủy</button></td>`;
            wireSearchableSelect('ngcnEdit_' + row.ID, dm.nhaGiaCong, 'NhaGiaCongID', n => n.TenNha);
            tr.querySelector('.ngcn-cancel').addEventListener('click', renderNgcNhanBox);
            tr.querySelector('.ngcn-save').addEventListener('click', async () => {
              const nhaGiaCongId = getSearchableValue('ngcnEdit_' + row.ID);
              const soLuong = tr.querySelector('.ngcn-edit-soluong').value || null;
              const ghiChu = tr.querySelector('.ngcn-edit-ghichu').value || null;
              if (!nhaGiaCongId) { toast('Vui lòng chọn nhà gia công.', 'error'); return; }
              try {
                await apiPut(`/api/qlsx/orders/${maDH}/nhagiacongchitiet/${row.ID}`, { nhaGiaCongId, hangMucGiaCongId: row.HangMucGiaCongID, soLuong, ghiChu });
                const fresh = await apiGet(`/api/qlsx/orders/${maDH}/nhagiacongchitiet`);
                nhaGiaCongChiTietList = fresh.data || [];
                toast('Đã cập nhật dòng giao.', 'success'); renderNgcNhanBox();
              } catch (err) { toast(err.message, 'error'); }
            });
          }));
        }
        renderNgcNhanBox();
      } else if (stageCode === 'DG') {
        /* v8.31: Đóng gói - nhập SL theo RI thay vì CÁI trực tiếp, tự quy đổi ra cái để lưu (giống
           mọi công đoạn khác, TienDoChiTietMau.SoLuongLuyKe vẫn luôn lưu CÁI). Hệ số quy đổi 1 Ri =
           TongSoLop CÁI của ĐÚNG màu đó (số lớp CỘNG DỒN mọi cây cùng màu vải chính, tính ở
           getCatMauList() backend - Nguyen: "gộp các cây cùng màu vào nhau... nguyên tắc cộng vẫn như
           hiện tại đang cộng SL cái" tức CÙNG cách SoLuong ở trên đang cộng). Màu NÀO CHƯA có số lớp
           (TongSoLop=0 - đơn cũ trước v8.31, hoặc lần cắt đó chưa ghi Sổ cắt chi tiết từng cây) thì
           KHÔNG chặn nhập liệu - rơi về nhập THẲNG số CÁI như trước (dgQtyRowsHtml() tự chọn class
           .dg-ri-qty hay .mau-qty theo từng màu, xem hàm bên dưới + nhánh build payload lúc Gửi).
           CHỈ áp cho 'DG' - "Là" (LA) vẫn ở nhánh else mặc định (SL cái trực tiếp) như v8.29, KHÔNG đổi
           gì thêm cho "Là" vì Nguyên chỉ nói riêng "Đóng gói" lần này. */
        box.innerHTML = `<div class="form-row"><label>Đóng gói — nhập số Ri + số lẻ của <b>ĐỢT NÀY</b>; cột "Tổng (cái)" là số sẽ được lưu (màu chưa có số lớp thì nhập thẳng số cái)</label>
          <div class="row-repeater">${dgQtyRowsHtml()}</div></div>
          ${khoiKetThucDotHtml('DG')}`;
        wireRiTotals(box, 'dg');   // v8.34: bật tính Tổng theo thời gian gõ (v8.49: dùng chung với KN)
        ganKhoiKetThucDot(box, 'DG', maDH, perm);   // v8.74
      } else if (stageCode === 'QC') {
        /* ================================================================================================
           v8.74 — QC TÁCH RIÊNG khỏi nhánh else. Trước đây QC dùng chung nhánh mặc định (chỉ một ô
           "Số lượng lũy kế theo màu"), nên không có chỗ nào cho thấy đã ghi bao nhiêu / còn lại bao
           nhiêu, và ghi một lần là lệnh rời QC ngay.
           Nay QC ghi NHIỀU ĐỢT, cộng dồn — cùng khuôn với Kho nhập và Đóng gói.
           ⚠️ Ô nhập là SỐ CỦA ĐỢT NÀY, không phải lũy kế (xem nhãn trong mauQtyRowsHtml).
           ================================================================================================ */
        box.innerHTML = `<div class="form-row"><label>QC — nhập số lượng của <b>ĐỢT NÀY</b> theo màu (các đợt sẽ cộng dồn)</label>
          <div class="row-repeater">${mauQtyRowsHtml('QC')}</div></div>
          ${khoiKetThucDotHtml('QC')}`;
        ganKhoiKetThucDot(box, 'QC', maDH, perm);
      } else {
        /* v8.29: BỎ nhánh riêng "LA"/"DG" (chọn nhân viên + SL theo màu, giao việc để tính lương khoán
           v5.38 P4b) — Nguyen yêu cầu cả 2 công đoạn Là VÀ Đóng gói đổi thành CHỈ nhập số lượng theo
           màu, giống hệt QC, KHÔNG chọn nhân viên nữa. Đã xác nhận + Nguyen CHỦ ĐỘNG chấp nhận: từ nay
           tab "Lương là/đóng gói" (module.payroll.js renderLuongLaDongGoi, backend loadLuongLaDongGoi)
           sẽ KHÔNG còn phát sinh số liệu MỚI cho cả 2 công đoạn (dữ liệu lịch sử trước đây vẫn giữ
           nguyên, không xóa PhanCongLaDongGoi/tab lương). 'LA' giờ rơi vào đúng nhánh else này (giống
           QC và mọi công đoạn không có nhánh riêng): chỉ hiện "Số lượng lũy kế theo màu", không có ô
           chọn nhân viên. 'DG' TÁCH RIÊNG lại từ v8.31 (xem nhánh phía trên) để nhập theo Ri - KHÔNG
           còn rơi vào nhánh else này nữa. laDgAreaHtml()/wireLaDgArea() (khai báo phía trên) nay KHÔNG
           còn nơi nào gọi tới — giữ lại trong file (không xóa) để dễ khôi phục nếu sau này cần dùng lại. */
        box.innerHTML = `<div class="form-row"><label>Số lượng lũy kế theo màu</label>
          <div class="row-repeater">${mauQtyRowsHtml(stageCode)}</div></div>`;
      }
    }

    // Doc gia tri THUC TE dang duoc chon tren select (khong dung truc tiep detail.CongDoanHienTaiID) -
    // phong truong hop don hang da "Hoàn thành" (CongDoanHienTaiID = null) thi trinh duyet tu chon option
    // dau tien, tranh lech giua dropdown hien thi va bo field duoc ve ben duoi.
    /* v9.33 (Nguyen 2026-11-06: *"chức năng tách dải size tách mẫu CHỈ hiển thị ở công đoạn cắt.
       hiện tại các công đoạn đều có"*) — thu lại đúng công đoạn Cắt.

       Nhưng KHÔNG quay về cách cũ (vẽ bên trong nhánh CAT của renderStageFields): nhánh đó có mấy
       đường async ghi đè `box.innerHTML`, nuốt mất khung — đó chính là họ lỗi "tách dải size biến
       mất" kéo từ v8.79 tới v9.13, phải vá ba lần.
       Cách giữ được cả hai: host `#daiSizeHost` vẫn nằm NGOÀI #pStageFields (không ai xóa được),
       chỉ ĐỔ NỘI DUNG vào nó khi công đoạn đang chọn là Cắt, còn lại thì dọn sạch. */
    const hostDai = modal.querySelector('#daiSizeHost');
    /* 🔴 v9.38 — TÁCH DẢI SIZE Ở KỸ THUẬT, TÁCH MẪU Ở CẮT. Lịch sử di chuyển của khung này, ghi đủ
       để lần sau không ai "sửa cho đúng" về chỗ cũ:
         v9.26  mọi công đoạn   — "cắt xong sang May là biến mất"
         v9.33  chỉ ở CẮT       — "tách trước khi trải, vì hệ số đã biết rồi"
         v9.38  TÁCH ĐÔI        — Nguyen 2026-11-10: *"chỉ tách dải size ở công đoạn kỹ thuật, còn
                tách mẫu vẫn ở công đoạn cắt vì tách mẫu thì tỷ lệ size giống nhau"*

       Không phải đổi ý lần nữa mà là tách đúng theo bản chất hai việc:
         · DẢI SIZE quyết định lúc làm sơ đồ và cần khai tỷ lệ vải ⇒ KỸ THUẬT ('KT')
         · MẪU chia một bàn cắt cho hai biến thể, tỷ lệ vải như nhau, quyết lúc trải ⇒ CẮT ('CAT') */
    function capNhatKhungDaiSize(stageId) {
      if (!hostDai) return;   // không có host thì bỏ qua, đừng để cả form chết theo
      const s = stageById.get(String(stageId));
      const ma = s && s.MaCongDoan;
      if (ma === 'KT') renderDaiSizeBar(hostDai, maDH, perm, detail, 'DAI');
      else if (ma === 'CAT') renderDaiSizeBar(hostDai, maDH, perm, detail, 'MAU');
      else hostDai.innerHTML = '';
    }
    const veTheoCongDoan = (stageId) => { capNhatKhungDaiSize(stageId); renderStageFields(stageId); };
    veTheoCongDoan(modal.querySelector('#pCongDoanSelect').value);
    modal.querySelector('#pCongDoanSelect').addEventListener('change', (e) => veTheoCongDoan(e.target.value));
    // v5.54: "Bổ sung sơ đồ" nhảy thẳng tới công đoạn Kỹ thuật (nếu công đoạn đó hiện trong dropdown của user).
    if (jumpStageCode) {
      const js = stages.find(s => s.MaCongDoan === jumpStageCode);
      const sel = modal.querySelector('#pCongDoanSelect');
      // v9.33: đi qua veTheoCongDoan để khung dải size cũng theo đúng công đoạn vừa nhảy tới.
      if (js && sel) { sel.value = String(js.StageID); veTheoCongDoan(sel.value); }
    }

    modal.querySelector('#pForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const congDoan = fd.get('congDoan');
      // v5.9: congDoan (gui len backend) gio la StageID - stageCode (MaCongDoan) chi dung O DAY, phia
      // client, de quyet dinh thu thap field nao (xem stageCodeOf() o tren) - khong gui stageCode len
      // backend, backend tu tra cuu lai MaCongDoan tu StageID (xem POST /orders/:maDH/tiendo).
      const stageCode = stageCodeOf(congDoan);
      const payload = { congDoan, ngayGhiNhan: fd.get('ngayGhiNhan'), ghiChu: fd.get('ghiChu') };

      if (stageCode === 'KT') {
        // v5.13 (muc 1.2.1.1): Met so do/Kho vai so do/Ma rap KHONG con gui kem lan "Gui" chinh nua -
        // da chuyen sang danh sach "Sơ đồ" rieng (renderSoDoBox), luu NGAY qua nut "Lưu sơ đồ" cua rieng
        // no (cung pattern voi Giao vai/Phu kien) - xem POST /orders/:maDH/sodo.
        // v5.23 (sua sai v5.21 muc 3): payload.nhaGiaCongId/kenhSanXuat/donGiaGiaCongNgoai KHONG con thu
        // thap o day nua - da chuyen sang nhanh 'GC' rieng (xem duoi) - Ky thuat tu nay CHI con gui cong
        // doan may + giao viec noi bo (luon o dang "Nhà Làm"/hideGiaoViec=true - xem renderStageFields('KT')).
        // v5.34c (Giai doan C, muc 5): Ky thuat KHONG con luu cong doan may / giao viec noi bo - da chuyen
        // sang "Tài liệu may/Đóng gói" (don gia) + cong doan May (giao viec nhan vien & SL). Chi con Sơ đồ,
        // luu rieng qua nut cua no. (Cac ham congDoanMayChonHtml/wireCongDoanMayChon nay thanh dead code.)
        // v5.24 (muc 1.1.1): re-luu "Đơn giá Giao gia công" tren lan Gui chinh (an toan du phong, cung
        // pattern voi cdmItems o tren - nut "💾 Lưu đơn giá gia công" da luu ngay khi bam, day chi la
        // luoi du phong neu nguoi dung quen bam ma bam thang "Gửi").
        /* 🔴 v10.86: cờ "Cắt ở nhà / Giao gia công" khai ở ĐÂY. Gửi lên TRƯỚC khi máy chủ tính công
           đoạn kế tiếp — chọn "Giao gia công" là lệnh nhảy thẳng sang Kho nhập ngay lần Gửi này. */
        payload.catONha = docCatONha(modal, 'inpCatONhaKT');
        const hmgcBoxEl = modal.querySelector('#hmgcBox');
        if (hmgcBoxEl) {
          const hmgcItems = Array.from(hmgcBoxEl.querySelectorAll('[data-hmgcrow]')).map(row => ({
              hangMucGiaCongId: row.dataset.hmgcid,
              donGia: row.querySelector('.hmgc-dongia').value
            }));   // v5.30: bo heSo
          try { await apiPut(`/api/qlsx/orders/${maDH}/hangmucgiacong`, { items: hmgcItems }); }
          catch (err) { toast('Lỗi khi lưu đơn giá gia công: ' + err.message, 'error'); return; }
        }
      } else if (stageCode === 'GC') {
        // v5.24 (phan hoi "có những công đoạn trùng nhau" - thay the han "Kênh sản xuất" RADIO + nha gia
        // cong dai dien/don gia cua v5.23 bang 2 CHECKBOX doc lap): gui dung trang thai hien tai cua 2 o
        // tick (co the CA HAI cung true) - backend chi ghi 2 co BIT, KHONG con nhan NhaGiaCongID/
        // KenhSanXuat/DonGiaGiaCongNgoai nua (xem POST /orders/:maDH/tiendo trong qlsx.js).
        payload.daGiaoNhaLam = !!modal.querySelector('input[name="gcNhaLam"]:checked');
        payload.daGiaoGiaCong = !!modal.querySelector('input[name="gcGiaCong"]:checked');
        /* v10.68: kênh thứ ba "Giao gia công đóng gói" — gửi ĐÚNG trạng thái ô tick, KHÔNG suy diễn
           sang hai ô kia (Nguyen: *"2 kênh kia không động chạm gì"*). Máy chủ chưa chạy migration_v926
           thì ô KHÔNG tồn tại ⇒ gửi false (backend cũng chặn bằng 503 nếu nhận được true). */
        const oDG = modal.querySelector('input[name="gcDongGoi"]');
        payload.daGiaoGiaCongDongGoi = !!(oDG && oDG.checked);
        /* v10.86: cờ "Cắt ở nhà / Giao gia công" đã chuyển hẳn sang công đoạn **Kỹ thuật** — form
           này KHÔNG gửi nữa. Lệnh chọn "Giao gia công" ở Kỹ thuật còn không đi qua đây (bỏ qua 'GC',
           xem CONG_DOAN_LAM_TAI_XUONG ở backend). */
        // "Nhà gia công chi tiết" (chon nha + gia + SL) chi hien/thu thap khi tick "Giao gia công" - luu
        // NGAY qua nut instant-save rieng "💾 Lưu nhà gia công" (renderNhaGiaCongChiTietBox, khong doi tu
        // truoc), KHONG gui kem trong payload cua lan "Gửi" chinh nay (khac cdmItems/hmgcItems o tren -
        // "Nhà gia công chi tiết" von da luon la instant-save-only, chua tung co luoi du phong o "Gửi").
      } else if (stageCode === 'CAT') {
        const stageFieldsBox = modal.querySelector('#pStageFields');
        if (stageFieldsBox.__getCatGroupsForSubmit) {
          // v5.18 (muc 1.2.3): don co > 1 so do - box.__getCatGroupsForSubmit() (gan boi renderCatMultiSoDo()
          // o tren) gop du lieu so do DANG hien tren DOM + cac so do KHAC da luu trong bo nho tam
          // (catGroupState) thanh payload.catGroups, dung HET nguyen cau truc/y nghia voi backend nhu v5.16
          // (backend tao NHIEU ban ghi TienDoSanXuat, gan chung NhomTienDoID - xem POST /orders/:maDH/tiendo).
          payload.catGroups = stageFieldsBox.__getCatGroupsForSubmit();
          if (!payload.catGroups.length) { toast('Vui lòng nhập dữ liệu cho ít nhất 1 sơ đồ.', 'error'); return; }
        } else {
          payload.sttSoCat = fd.get('sttSoCat') || null;
          // v5.13 (muc 1.2.2.1): gui kem soDoId (tu o chon khi > 1 dong, hoac input an khi dung 1 dong -
          // xem renderStageFields('CAT') o tren) - backend chi ghi vao TienDoSanXuat.SoDoID khi cong doan
          // dang nop la CAT (POST /orders/:maDH/tiendo), null neu don hang chua khai bao so do nao.
          payload.soDoId = fd.get('soDoId') || null;
          payload.nhanVienTraiVaiIds = Array.from(modal.querySelectorAll('#traiVaiChecklist .tv-check:checked')).map(c => c.value);
          payload.nhanVienCatId = fd.get('nhanVienCatId') || null;
          // v5.13 (muc 1.2.2.2): KHONG con gui heSoQuyDoi tung dong nua - backend gio tu lay THANG tu
          // DonHangSanXuat.HeSoQuyDoi (xem const heSoDonHang trong POST /orders/:maDH/tiendo o qlsx.js),
          // khong con tin theo gia tri client gui (tranh sai lech neu FE/BE khong dong bo).
          // v5.18 (muc 1.2.3): doc qua readCatPickRows() (xem dinh nghia o tren) thay vi doc truc tiep
          // rowEl.dataset.cayid tinh - cay vai gio duoc CHON qua searchable-select (catpick_*), khong con
          // la 1 dong tinh san gan san CayID tren data-attribute nua.
          payload.chiTietCay = readCatPickRows(modal.querySelector('#catCayBox'));
        }
      // v5.22 (muc 1.1): nhanh 'GNGC'/'NNGC' da bi XOA khoi day - xem ghi chu tuong ung o renderStageFields()
      // o tren (2 tab doc lap "Giao/Nhan nha gia cong" co submit rieng, khong con qua form Ghi nhan tien do nay).
      } else if (stageCode === 'MAY') {
        // v8.59: kèm daiSizeId — lệnh không tách thì data-dai rỗng -> null, y hệt trước.
        payload.chiTietMau = Array.from(modal.querySelectorAll('.mau-qty')).filter(i => i.value !== '')
          .map(i => ({ mauSacId: i.dataset.mausac, soLuong: i.value, daiSizeId: i.dataset.dai || null }));
        // v5.23 (yeu cau "hiển thị đơn giá từ công đoạn kỹ thuật đã nhập"): bang "Cong doan may da chon"
        // o May gio la #mayCdmBox CHI DOC (congDoanMayReadonlyHtml(), xem renderStageFields('MAY')) -
        // KHONG con sua duoc gia/he so tai day nua (viec do gio thuoc rieng Ky thuat) nen KHONG con goi
        // PUT /congdoanmay o day (khac han nhanh "Kỹ thuật" o tren) - chi con thu thap giao viec noi bo.
        const mayCdmBoxEl = modal.querySelector('#mayCdmBox');
        if (mayCdmBoxEl) {
          // v5.33 (muc công đoạn may): khống chế tổng SL giao nhân viên trong 1 công đoạn <= tổng SL cắt (màu chính).
          for (const cell of mayCdmBoxEl.querySelectorAll('[data-ktgvcell]')) {
            const tongCell = Array.from(cell.querySelectorAll('.ktgv-sl')).reduce((s, i) => s + (Number(i.value) || 0), 0);
            if (slCatTongChinh > 0 && tongCell > slCatTongChinh) {
              toast(`Tổng SL giao cho nhân viên trong 1 công đoạn (${fmtNumber(tongCell)}) vượt quá tổng SL cắt màu chính (${fmtNumber(slCatTongChinh)}). Vui lòng chỉnh lại.`, 'error');
              return;
            }
          }
          // v5.34c (muc 6): cdmId nay la DgmID (DonHangDonGiaCongDoanMay.ID) - gui dongiaCongDoanMayId de
          // backend luu vao PhanCongMay.DonGiaCongDoanMayID (khong con CongDoanMayID cho May).
          payload.giaoViecMay = Array.from(mayCdmBoxEl.querySelectorAll('[data-ktgvrow]')).map(rowEl => {
            const cell = rowEl.closest('[data-ktgvcell]');
            const cdmId = cell ? cell.dataset.ktgvcell : null;
            const idx = rowEl.dataset.idx;
            return {
              nhanVienId: getSearchableValue('ktgv_' + cdmId + '_' + idx),
              dongiaCongDoanMayId: cdmId,
              soLuong: rowEl.querySelector('.ktgv-sl').value
            };
          }).filter(g => g.nhanVienId && g.dongiaCongDoanMayId && g.soLuong !== '');
        }
      } else if (stageCode === 'KN') {
        /* v8.49: Kho nhập nhập Ri + SL lẻ như Đóng gói. Gửi lên là số CÁI đã quy đổi sẵn
           (soLuongRiLe = Ri × số lớp + lẻ) — KHÔNG còn gửi `donViDaChon`, nên TienDoChiTietMau từ
           nay luôn là CÁI, không còn đường nào ghi lẫn đơn vị.
           Duyệt theo catMauList để mỗi màu ra ĐÚNG MỘT dòng payload (màu vừa nhập Ri vừa nhập lẻ mà
           quét theo class thì sinh 2 dòng cùng MauSacID, backend ghi đè/cộng nhầm). */
        payload.chiTietMau = dongNhapList().map(({ ct, dai }) => {
          const soLuong = soLuongRiLe(modal, 'kn', ct, dai);
          return soLuong == null ? null : { mauSacId: ct.MauSacID, soLuong, daiSizeId: dai ? dai.ID : null };
        }).filter(Boolean);
        // v7.57: gửi lựa chọn kết thúc lệnh (chưa đủ + không tích -> backend giữ lại ở Kho nhập).
        payload.ketThucKhoNhap = !!(modal.querySelector('#knKetThuc') || {}).checked;
        /* v11.74: vị trí trong kho (dãy / kệ) — rỗng = giữ nguyên (backend không đụng). Ô không có (máy chủ cũ) ⇒ gửi ''. */
        payload.viTriKho = ((modal.querySelector('#knViTriKho') || {}).value || '').trim();
        /* 🔴 v10.08: khối kiểm "vượt sổ cắt" RIÊNG của Kho nhập (v7.56, đọc `data-conlai` trên ô Tổng)
           ĐÃ GỠ — nay dùng CHUNG chanVuotSoCat() với mọi công đoạn sau Cắt, gọi một lần ở cuối handler.
           Hai bản chép tay chính là thứ bắt v9.23 phải đi gộp theo màu HAI LẦN ở hai chỗ. Số liệu
           không đổi: cả hai bản đều tính từ conLaiCuaDong(). */
      } else if (stageCode === 'GIT' || stageCode === 'NIT') {
        // v5.32: in theu (giao/nhan) da luu ngay qua nut instant-save - "Gửi" chi ghi nhan + chuyen cong doan.
      } else if (stageCode === 'NGC') {
        // v5.30: SL nhan da luu ngay qua nut "💾 Lưu số lượng nhận" - "Gửi" chi ghi nhan cong doan + chuyen
        // buoc (khong gui chiTietMau theo mau).
      } else if (stageCode === 'DG') {
        // v8.31: gom 2 loại ô đã render ở dgQtyRowsHtml() — .dg-ri-qty (nhập Ri, NHÂN với hệ số
        // TongSoLop của ĐÚNG màu đó để ra CÁI thật trước khi gửi — backend TienDoChiTietMau.SoLuongLuyKe
        // luôn lưu CÁI, không lưu Ri) và .mau-qty (màu chưa có số lớp, nhập thẳng CÁI như cũ, không
        // nhân gì cả). Làm tròn kết quả nhân — SL cái luôn là số nguyên.
        /* v8.34: công thức đổi thành Ri × hệ số + SL LẺ (trước đây chỉ có Ri × hệ số nên phần lẻ
           không nhập được). Duyệt theo catMauList thay vì quét theo class để mỗi màu ra ĐÚNG MỘT
           dòng payload — nếu quét 2 lớp class riêng thì màu vừa nhập Ri vừa nhập lẻ sẽ sinh 2 dòng
           cùng MauSacID và backend ghi đè/cộng nhầm. */
        /* v8.49: công thức chuyển vào soLuongRiLe() — CÙNG hàm mà cột "Tổng (cái)" trên màn hình
           đang dùng, nên số lưu xuống luôn đúng bằng số người dùng vừa nhìn. */
        payload.chiTietMau = dongNhapList().map(({ ct, dai }) => {
          const soLuong = soLuongRiLe(modal, 'dg', ct, dai);
          return soLuong == null ? null : { mauSacId: ct.MauSacID, soLuong, daiSizeId: dai ? dai.ID : null };
        }).filter(Boolean);
        // v8.74: Đóng gói nay ghi nhiều đợt — gửi lựa chọn kết thúc. v10.08: phép kiểm vượt sổ cắt
        // chuyển xuống khối dùng chung ở cuối handler (mọi công đoạn sau Cắt, không riêng DG/QC/KN).
        payload.ketThucKhoNhap = !!(modal.querySelector('#knKetThuc') || {}).checked;
      } else if (stageCode === 'QC') {
        // v8.74: QC nay ghi nhiều đợt, cộng dồn — ô nhập là SỐ CỦA ĐỢT NÀY.
        payload.chiTietMau = Array.from(modal.querySelectorAll('.mau-qty')).filter(i => i.value !== '')
          .map(i => ({ mauSacId: i.dataset.mausac, soLuong: i.value, daiSizeId: i.dataset.dai || null }));
        /* 🔴 v10.74: lệnh ĐVT = Bộ ⇒ gắn các cấu phần (Áo / Quần) vào đúng dòng màu, lưu xuống
           `TienDoChiTietMauPhu` qua `chiTietMau[].phu` — đường backend ĐÃ CÓ SẴN (vốn dùng cho Cắt),
           KHÔNG cần sửa route, KHÔNG cần migration.
           `soLuong` của dòng chính vẫn là ô CHUẨN (cấu phần đầu = Áo) — Nguyen chốt: lấy dòng Áo làm
           số bộ. Nhờ vậy mẫu số giá thành, trần SL sau Cắt và "Đã ghi / Còn lại" không đổi ý nghĩa. */
        if (laLenhBo()) {
          const khoa = (i) => String(i.dataset.mausac) + '|' + String(i.dataset.dai || '');
          const theoDong = new Map();
          Array.from(modal.querySelectorAll('.mau-qty, .mau-qty-phu')).forEach(i => {
            if (i.value === '') return;
            const k = khoa(i);
            if (!theoDong.has(k)) theoDong.set(k, []);
            theoDong.get(k).push({ tenMauPhu: i.dataset.cauphan || null, soLuong: i.value });
          });
          payload.chiTietMau.forEach(m => {
            const ds = theoDong.get(String(m.mauSacId) + '|' + String(m.daiSizeId || ''));
            if (ds && ds.length) m.phu = ds;
          });
        }
        payload.ketThucKhoNhap = !!(modal.querySelector('#knKetThuc') || {}).checked;
      } else {
        // v8.29: 'LA' không còn nhánh riêng (xem comment trong renderStageFields) — gửi chiTietMau
        // giống mọi công đoạn dùng nhập số lượng theo màu, KHÔNG còn payload.giaoViecLaDG.
        // 'DG' TÁCH RIÊNG lại từ v8.31, 'QC' TÁCH RIÊNG từ v8.74 — không còn rơi xuống đây nữa.
        // v8.59: kèm daiSizeId.
        payload.chiTietMau = Array.from(modal.querySelectorAll('.mau-qty')).filter(i => i.value !== '')
          .map(i => ({ mauSacId: i.dataset.mausac, soLuong: i.value, daiSizeId: i.dataset.dai || null }));
      }

      /* 🔴 v10.08 — MỘT phép kiểm cho MỌI công đoạn sau Cắt (Nguyen 24/11). Trước đây chỉ QC/Đóng gói
         (v8.74) và Kho nhập (v7.56, bản chép riêng) mới hỏi "Vẫn ghi?"; May / Là / Nhận gia công thì
         không kiểm gì. Đặt SAU cả chuỗi if/else nên công đoạn nào gửi `chiTietMau` cũng đi qua, kể cả
         công đoạn thêm mới sau này — không phải nhớ thêm một dòng ở nhánh của nó. */
      if (Array.isArray(payload.chiTietMau) && payload.chiTietMau.length
          && laCongDoanSauCat(stageCode) && !chanVuotSoCat(payload.chiTietMau, stageCode)) return;

      try {
        const kq = await apiPost(`/api/qlsx/orders/${maDH}/tiendo`, payload);
        closeModal();
        /* v7.57 (Kho nhập) / v8.74 (QC, Đóng gói): NÓI RÕ chuyện gì đã xảy ra — lệnh được giữ lại để
           ghi tiếp, hay đã chuyển tiếp. Chỉ báo "Đã ghi nhận tiến độ" thì người dùng không biết lệnh
           còn ở công đoạn này hay đã đi, mà đó chính là điều họ cần biết để làm bước sau.
           ⚠️ Khoá `khoNhap` giữ NGUYÊN TÊN cho cả ba công đoạn — backend trả cùng một tên; đổi tên là
           bản JS đang nằm trong cache trình duyệt mất hẳn thông báo này. */
        const kn = kq && kq.data && kq.data.khoNhap;
        const tenCD = (kn && kn.tenCongDoan) || 'Kho nhập';
        let msg, loai = 'success';
        if (kn && kn.giuLai) {
          msg = `Đã ghi một đợt ${tenCD}. Lũy kế ${fmtNumber(kn.daNhap)}/${fmtNumber(kn.soCat)} — CÒN `
            + `${fmtNumber(Math.max(0, (kn.soCat || 0) - (kn.daNhap || 0)))}, lệnh VẪN Ở công đoạn ${tenCD} để ghi tiếp.`;
        } else if (kn && kn.ketThuc && kn.chuaDu) {
          msg = `Đã đóng công đoạn ${tenCD} với ${fmtNumber(kn.daNhap)}/${fmtNumber(kn.soCat)} (chưa đủ sổ cắt) — `
            + 'lệnh chuyển sang công đoạn tiếp theo.';
        } else {
          msg = 'Đã ghi nhận tiến độ.';
        }
        /* v8.95: lệnh vừa RỜI QC → backend đã tự chốt giá thành + nạp giá vốn, báo ngay con số.
           Không chốt được (thiếu chi phí, mẫu số không phải QC...) cũng phải nói — im lặng là người
           dùng tưởng giá vốn đã có. GỘP vào cùng một toast (toast là một phần tử, gọi hai lần là cái
           sau đè cái trước) và cho hiện lâu hơn vì đây là tiền. */
        const gtq = kq && kq.data && kq.data.giaThanhQC;
        let ms = 3200;
        if (gtq) {
          ms = 9000;
          if (gtq.daChot) {
            msg += ` 💰 Giá vốn lệnh ${maDH}: ${fmtNumber(gtq.giaThanh1SP)} đ/cái (SL QC ${fmtNumber(gtq.slDungTinh)}).` + (gtq.loiNhanGiaVon || '');
          } else {
            loai = 'error';
            msg += ` ⚠️ Giá thành lệnh ${maDH} CHƯA chốt: ${gtq.lyDo || 'không rõ'}.` + (gtq.loiNhanGiaVon || '') + ' Xem lại ở tab Giá thành sản phẩm.';
          }
        }
        /* v11.74: Kho nhập ghi vị trí trong kho — nói đã ghi vào đâu (thẻ kho nào / chỉ lệnh) hoặc vì sao chưa (lỗi / thiếu cột). */
        const vtr = kq && kq.data && kq.data.viTri;
        if (vtr && vtr.viTri) {
          if (vtr.loi) { loai = 'error'; msg += ` ⚠️ Vị trí kho "${vtr.viTri}" CHƯA ghi được: ${vtr.loi}.`; }
          else {
            msg += ` 📍 Vị trí kho "${vtr.viTri}": ` + (vtr.theKho ? `đã ghi vào thẻ kho ${vtr.theKho.MaHang}` : (vtr.lenh ? 'mã chưa có thẻ kho — đã ghi vào lệnh, phiếu nhập kho sẽ chép sang' : 'chưa ghi được'))
              + (vtr.thieuCot && vtr.thieuCot.length ? ` (thiếu cột ${vtr.thieuCot.join(', ')} — chạy database\\migration_v944.sql)` : '') + '.';
            ms = Math.max(ms, 7000);
          }
        }
        toast(msg, loai, ms);
        render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // v5.20 (muc 3, "Xóa chức năng Giao/nhận nhà gia công, in thêu trong danh sách lệnh sản xuất"): da xoa
  // openVendorForm() + nut kich hoat no o renderOrders(). Backend POST /orders/:maDH/vendor (route rieng
  // cho modal cu) cung da bi xoa tuong ung.
  // v5.21 (muc 8): "Giao/nhận nhà in thêu" tach HAN ra 2 tab doc lap (xem renderGiaoNhanNhaInTheu() o
  // duoi) khong con gate/anh huong gi den tinhNextStage() nua - van dung LAI dung cot DonHangSanXuat.
  // v5.22 (muc 1.1): "Giao/nhận nhà gia công" (GNGC/NNGC) DAO NGUOC dung nhu v5.20 dinh - tu THAT la 2
  // cong doan trong Ghi nhan tien do, nay CUNG tach HAN ra 2 tab doc lap - khong con anh huong gi den
  // tinhNextStage() nua.
  // v5.24: "Giao nhà gia công" (tab rieng cua v5.22) da bi XOA HAN - giao nha gia cong THUC TE gio CHI
  // con qua cong doan 'GC' (renderStageFields('GC') o tren). "Nhận nhà gia công" con lai la 1 tab THUAN
  // XEM (xem khoi NHAN NHA GIA CONG, cuoi file nay) - khong con dung GiaoNhaGiaCongChiTiet/
  // NhanNhaGiaCongChiTiet (mo coi tu v5.24), chi con doc thang DonHangChiTietNhaGiaCong.

  // ================= DON GIA CONG DOAN MAY (v5.0) — DEAD CODE tu v5.35 =================
  // Tab standalone da bo (xem getTabs + routing). Giu ham nay + routes /dongiamay,/macongdoan o backend
  // (orphan, khong goi tu UI) vi bang CongDoanMay/DonGiaCongDoanMay con duoc payroll fallback dung.
  async function renderDonGiaMay(perm) {
    const body = document.getElementById('qBody');
    const rows = (await apiGet('/api/qlsx/dongiamay')).data;
    body.innerHTML = `
      <div class="toolbar">
        ${perm.canCreate ? '<button class="btn" id="btnAddCongDoan">+ Thêm danh mục công đoạn</button>' : ''}
        <a class="btn small secondary" href="/api/qlsx/dongiamay/template">⬇️ Tải file mẫu Excel</a>
        ${perm.canCreate ? '<button class="btn small secondary" id="btnImportExcel">⬆️ Tải Excel lên</button><input type="file" id="fileImportExcel" accept=".xlsx,.xls" style="display:none;">' : ''}
      </div>
      <table><thead><tr><th>Mã CD</th><th>Tên công đoạn</th><th>Bộ phận</th><th>Đơn giá</th><th>Hệ số</th>${perm.canEdit ? '<th></th>' : ''}</tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td>${escapeHtml(r.MaCongDoan || '')}</td><td>${escapeHtml(r.TenCongDoan)}</td><td>${escapeHtml(r.BoPhanMay || '')}</td>
        <td>${fmtNumber(r.DonGia || 0)}</td><td>${r.HeSo ?? 1}</td>
        ${perm.canEdit ? `<td><button class="btn small secondary act-editgia" data-id="${r.CongDoanMayID}">Sửa giá</button></td>` : ''}
      </tr>`).join('') || `<tr><td colspan="${perm.canEdit ? 6 : 5}" class="empty-hint">Chưa có công đoạn nào</td></tr>`}</tbody></table>`;

    if (perm.canCreate) {
      document.getElementById('btnAddCongDoan').addEventListener('click', openMaCongDoanForm);
      document.getElementById('btnImportExcel').addEventListener('click', () => document.getElementById('fileImportExcel').click());
      document.getElementById('fileImportExcel').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const fd = new FormData(); fd.append('file', file);
        try {
          const res = await fetch('/api/qlsx/dongiamay/import', { method: 'POST', credentials: 'include', body: fd });
          const data = await res.json();
          if (!data.success) throw new Error(data.message || 'Lỗi khi nhập Excel.');
          toast(`Đã nhập ${data.data.count} dòng.`, 'success'); render(container, currentUser);
        } catch (err) { toast(err.message, 'error'); }
      });
    }
    if (perm.canEdit) {
      body.querySelectorAll('.act-editgia').forEach(btn => btn.addEventListener('click', () => openDonGiaForm(btn.dataset.id, rows.find(r => String(r.CongDoanMayID) === btn.dataset.id))));
    }
  }

  function openMaCongDoanForm() {
    const html = `
      <h3>Thêm danh mục công đoạn may</h3>
      <form id="cdForm">
        <div class="form-row"><label>Mã công đoạn</label><input name="maCongDoan" placeholder="VD: MC001"></div>
        <div class="form-row"><label>Tên công đoạn *</label><input name="tenCongDoan" required></div>
        <div class="form-row"><label>Bộ phận</label>
          <select name="boPhanMay"><option value="1 kim">1 kim</option><option value="Vắt sổ">Vắt sổ</option><option value="Khác">Khác (ghi rõ ở ghi chú)</option></select></div>
        <div class="form-row"><label>Ghi chú</label><input name="ghiChu"></div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Lưu</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    modal.querySelector('#cdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiPost('/api/qlsx/macongdoan', { maCongDoan: fd.get('maCongDoan'), tenCongDoan: fd.get('tenCongDoan'), boPhanMay: fd.get('boPhanMay'), ghiChu: fd.get('ghiChu') });
        closeModal(); toast('Đã thêm công đoạn.', 'success'); render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  function openDonGiaForm(congDoanMayId, row) {
    const html = `
      <h3>Đơn giá — ${escapeHtml(row.TenCongDoan)}</h3>
      <form id="dgForm">
        <div class="form-row"><label>Đơn giá (VNĐ)</label><input name="donGia" type="number" step="0.01" min="0" value="${row.DonGia || 0}"></div>
        <div class="form-row"><label>Hệ số</label><input name="heSo" type="number" step="0.0001" min="0" value="${row.HeSo ?? 1}"></div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          <button type="submit" class="btn">Lưu</button>
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    modal.querySelector('#dgForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiPut('/api/qlsx/dongiamay/' + congDoanMayId, { donGia: fd.get('donGia'), heSo: fd.get('heSo') });
        closeModal(); toast('Đã lưu đơn giá.', 'success'); render(container, currentUser);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // v5.26 (phan hoi truc tiep qua AskUserQuestion: "Giữ lại Giao gia công... bỏ hẳn 'Giao nhà gia công'/
  // 'Nhận nhà gia công'"): tab XEM rieng "Nhận nhà gia công" (renderNhanNhaGiaCong/openNhanNhaGiaCongDetail,
  // GET /nhannhagiacong/orders o qlsx.js) da bi XOA HAN - khong con tab/chuc nang rieng nao cho nha gia
  // cong nua. Toan bo nghiep vu (gan nha + xem lai) gio CHI con o cong doan 'GC' trong Ghi nhan tien do
  // (nhap qua renderNhaGiaCongChiTietBox, xem tren) + bao cao "Lịch sử cập nhật tiến độ" khi in lenh san
  // xuat (xem khoi tiem log trong qlsx.js - la NGUON XEM LAI DUY NHAT tu nay). ChucNang 'nhannhagiacong'
  // (seed tu migration_v519.sql) MO COI - giu nguyen lam checkbox phan quyen "chet" (dung quy uoc chung,
  // giong 'giaonhagiacong' cung da mo coi tu v5.24).

  // ================= GIAO / NHAN NHA IN THEU (v5.21 muc 8) =================
  // "loai" = 'giao' hoac 'nhan' - CHUC NANG DOC LAP, KHONG con gate/chan luong Ghi nhan tien do (tu
  // v5.22 GNGC/NNGC o tren CUNG khong con, xem GIAO/NHAN NHA GIA CONG phia tren) - dung LAI dung 3 cot
  // DonHangSanXuat.NhaInID/NgayGiaoIn/NgayNhanIn (khong doi schema). "Giao": chon 1 nha in/theu (danh
  // muc LoaiHinh='InTheu') + ngay giao,
  // ap dung cho TAT CA don hang (cho giao lai/doi nha bat ky luc nao, khong khoa sau lan giao dau vi
  // khong co "chi tiet" nhieu nha nhu ben gia cong). "Nhan": CHI hien don DA duoc giao (NhaInID IS NOT
  // NULL) - hien ten nha da giao (chi-doc), chi ghi ngay nhan, KHONG can nhap so luong (dung y "Phân này
  // không cần nhập số lượng" cua yeu cau).
  async function renderGiaoNhanNhaInTheu(perm, loai) {
    const isGiao = loai === 'giao';
    const apiBase = isGiao ? 'giaonhaintheu' : 'nhannhaintheu';
    const tieuDe = isGiao ? 'Giao nhà in thêu' : 'Nhận nhà in thêu';
    const body = document.getElementById('qBody');
    const rows = (await apiGet(`/api/qlsx/${apiBase}`)).data;
    body.innerHTML = `
      <h3>${tieuDe}</h3>
      <p style="font-size:13px;color:#5f6368;">${isGiao
        ? 'Chọn nhà in/thêu và ngày giao cho từng đơn hàng — không cần nhập số lượng.'
        : 'Chỉ hiển thị đơn hàng đã được giao cho 1 nhà in/thêu (ở tab "Giao nhà in thêu") — chỉ ghi nhận ngày nhận.'}</p>
      <table><thead><tr><th>Mã ĐH</th><th>Sản phẩm</th><th>Tổng SL (màu chính)</th><th>Nhà in/thêu</th><th>Ngày giao</th>${!isGiao ? '<th>Ngày nhận</th>' : ''}<th></th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td>${escapeHtml(r.MaDH)}</td><td>${escapeHtml(r.TenSanPham || '')}</td>
        <td style="text-align:right;">${fmtNumber(r.TongSLCat || 0)}</td>
        <td>${escapeHtml(r.TenNhaIn || '')}</td><td>${r.NgayGiaoIn ? fmtDate(r.NgayGiaoIn) : ''}</td>
        ${!isGiao ? `<td>${r.NgayNhanIn ? fmtDate(r.NgayNhanIn) : ''}</td>` : ''}
        <td><button type="button" class="btn small act-gnit" data-madh="${escapeHtml(r.MaDH)}">${perm.canEdit ? (isGiao ? (r.NhaInID ? 'Sửa' : 'Giao') : 'Ghi nhận') : 'Xem'}</button></td>
      </tr>`).join('') || `<tr><td colspan="${isGiao ? 6 : 7}" class="empty-hint">${isGiao ? 'Chưa có đơn hàng nào' : 'Chưa có đơn hàng nào được giao cho nhà in/thêu'}</td></tr>`}</tbody></table>`;
    body.querySelectorAll('.act-gnit').forEach(btn => btn.addEventListener('click', () => openGiaoNhanNhaInTheuModal(btn.dataset.madh, rows.find(r => r.MaDH === btn.dataset.madh), loai, perm)));
  }

  function openGiaoNhanNhaInTheuModal(maDH, row, loai, perm) {
    const isGiao = loai === 'giao';
    const todayStr = homNayISO();
    const dateCurrent = isGiao ? row.NgayGiaoIn : row.NgayNhanIn;
    const html = `
      <h3>${isGiao ? 'Giao' : 'Nhận'} nhà in thêu — ${escapeHtml(maDH)}</h3>
      <form id="gnitForm">
        <div class="form-row"><label>Nhà in/thêu</label>
          ${isGiao ? searchableSelectHtml('gnitNha', dm.nhaIn, 'NhaGiaCongID', n => n.TenNha, row.NhaInID || '')
                   : `<div class="readonly-fact">${escapeHtml(row.TenNhaIn || '')}</div>`}
        </div>
        <div class="form-row"><label>${isGiao ? 'Ngày giao' : 'Ngày nhận'}</label>
          <input type="date" name="ngay" value="${dateCurrent ? String(dateCurrent).slice(0, 10) : todayStr}"></div>
        <div class="modal-actions">
          <button type="button" class="btn secondary" id="btnCancel">Hủy</button>
          ${perm.canEdit ? '<button type="submit" class="btn">Lưu</button>' : ''}
        </div>
      </form>`;
    const modal = openModal(html);
    modal.querySelector('#btnCancel').addEventListener('click', closeModal);
    if (isGiao) wireSearchableSelect('gnitNha', dm.nhaIn, 'NhaGiaCongID', n => n.TenNha, () => {});
    if (perm.canEdit) {
      modal.querySelector('#gnitForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          if (isGiao) {
            const nhaInId = getSearchableValue('gnitNha');
            if (!nhaInId) { toast('Vui lòng chọn nhà in/thêu.', 'error'); return; }
            await apiPost(`/api/qlsx/orders/${maDH}/giaonhaintheu`, { nhaInId, ngayGiaoIn: fd.get('ngay') });
          } else {
            await apiPost(`/api/qlsx/orders/${maDH}/nhannhaintheu`, { ngayNhanIn: fd.get('ngay') });
          }
          closeModal(); toast('Đã lưu.', 'success'); render(container, currentUser);
        } catch (err) { toast(err.message, 'error'); }
      });
    }
  }

  // v5.27 (1.2): "Chỉ định vải SX" (renderChiDinhVaiSX/openChiDinhVaiSXForm + GET/PUT /chidinhvaisx*)
  // da BO HAN - loai vai o Ra lenh SX gio go tu do, khong con rang buoc xuat vai theo don hang. ChucNang
  // 'chidinhvaisx' mo coi (giu quy uoc); cot DonHangChiTietVai.DVTVaiYeuCau/SoKGYeuCau mo coi (khong xoa).

  /* v6.03 — Đầu phiếu BÁO CÁO ĐƠN HÀNG SẢN XUẤT: bảng nhãn–giá trị (trước là 3 dòng chữ dài ngăn bởi
     dấu cách, khó đọc khi in) + ô ảnh sản phẩm bên phải. Ô nào không có dữ liệu thì BỎ HẲN dòng đó.
     Thêm "Số lượng sơ đồ" (đã khai / đã có sổ cắt) — backend trả SoSoDo + SoSoDoDaCat ở GET /orders/:maDH/print. */
  function bangThongTinBaoCao(o, anhHtml, dvtLenh) {
    const cap = (nhan, giaTri) => (giaTri == null || giaTri === ''
      ? '' : `<tr><td style="width:34%;background:#f5f6f8;"><b>${nhan}</b></td><td>${giaTri}</td></tr>`);
    /* v6.04: đếm sơ đồ của ĐÚNG lệnh này. Đơn cũ (trước v5.13) không có dòng nào trong "Sơ đồ" mà chỉ có
       các sổ cắt -> backend trả SoSoDoTuSoCat để không hiện "Chưa khai báo sơ đồ" trong khi đã cắt. */
    const soSoDo = Number(o.SoSoDo) || 0;
    const soTuSoCat = Number(o.SoSoDoTuSoCat) || 0;
    const daCat = Number(o.SoSoDoDaCat) || 0;
    const soDoText = soSoDo
      ? `${fmtNumber(soSoDo)} sơ đồ${daCat ? ` — đã có sổ cắt: ${fmtNumber(daCat)}/${fmtNumber(soSoDo)}` : ' — chưa cắt sơ đồ nào'}`
      : (soTuSoCat ? `${fmtNumber(soTuSoCat)} sơ đồ (theo sổ cắt đã ghi — lệnh chưa khai bảng Sơ đồ)` : 'Chưa khai báo sơ đồ');
    const hang = [
      cap('Sản phẩm', escapeHtml(o.TenSanPham || '')),
      cap('Mã hàng', escapeHtml(o.MaSanPham || '')),
      cap('Khách hàng', escapeHtml(o.TenKhachHang || '')),
      cap('Size', escapeHtml(o.Size || '')),
      cap('Mã rập', escapeHtml(o.MaRap || '')),
      cap('Số lượng sơ đồ', soDoText),
      cap('Ngày đặt', fmtDate(o.NgayDat)),
      cap('Ngày giao dự kiến', fmtDate(o.NgayGiaoDuKien)),
      // v6.04: Tổng SL kèm ĐƠN VỊ TÍNH (+ quy đổi nếu đơn có khai đơn vị quy đổi) — dùng chung fmtQuyDoi
      // với dòng "Tổng cộng" của Cấu trúc vải để 2 chỗ không bao giờ lệch cách hiển thị.
      // v6.06: đơn vị lấy theo ĐVT khai ở Ra lệnh SX (Cấu trúc vải), không mặc định "Cái".
      cap('Tổng SL', o.TongSoLuong != null ? fmtQuyDoi(o.TongSoLuong, o.HeSoQuyDoi, o.PhepTinhQuyDoi, dvtLenh || 'Cái', o.TenDonViQuyDoi) : ''),
      cap('Trạng thái', escapeHtml(o.TrangThai || '')),
      cap('% hoàn thành', o.PhanTramHoanThanh != null ? o.PhanTramHoanThanh + '%' : ''),
      /* v7.87: PHIẾU NHẬP KHO + NGÀY NHẬP. `cap()` tự bỏ dòng khi giá trị rỗng, nên lệnh chưa nhập
         kho thì bản in không có hai dòng này — không in ra dòng trống cho có. */
      cap('Phiếu nhập kho', escapeHtml(o.SoPhieuNhapKho || '')),
      cap('Ngày nhập kho', o.NgayNhapKho ? fmtDate(o.NgayNhapKho) : '')
    ].filter(Boolean).join('');
    return `<table style="width:100%;border-collapse:collapse;margin-bottom:8px;"><tr>
        <td style="vertical-align:top;padding:0;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;" border="1" cellpadding="4">${hang}</table>
        </td>${anhHtml ? `<td style="width:130px;vertical-align:top;padding-left:10px;text-align:center;">${anhHtml}</td>` : ''}
      </tr></table>`;
  }

  // ---- In phieu bao cao don hang (tien do) - khong doi so voi v4.0 ----
  async function openPrint(maDH) {
    // v5.8: xem ghi chu tuong tu tren printLenhSanXuat() - khong con can mo cua so in truoc khi await.
    let res;
    try {
      res = await apiGet(`/api/qlsx/orders/${maDH}/print`);
    } catch (e) {
      toast('Lỗi khi lấy dữ liệu phiếu báo cáo: ' + e.message, 'error');
      return;
    }
    const { order, logs, baoCaoNangSuat, phuKienXuat, vaiXuat, chiTietVai } = res.data;
    const ns = baoCaoNangSuat || { slYeuCauCat: 0, slCatThucTe: 0, slNhapKhoThucTe: 0, slNhapKhoQuyDoi: false };
    const pk = phuKienXuat || [];
    const vx = vaiXuat || { chiTiet: [], tongKG: 0 };
    const cv = chiTietVai || [];
    const haoHutCat = ns.slYeuCauCat > 0 ? Math.round((1 - ns.slCatThucTe / ns.slYeuCauCat) * 1000) / 10 : null;
    const haoHutNhapKho = ns.slCatThucTe > 0 ? Math.round((1 - ns.slNhapKhoThucTe / ns.slCatThucTe) * 1000) / 10 : null;
    // v5.7: ghi chu "(đã quy đổi)" khi so lieu lay tu The kho hang hoa da cong don dung 1 don vi (xem
    // backend /orders/:maDH/print) - phan biet voi truong hop chua co The kho (van la tong tho, co the
    // lan don vi Cai/Ri neu co lan nao ghi Kho nhap bang "Ri").
    const slNhapKhoHtml = ns.slNhapKhoThucTe > 0 ? fmtNumber(ns.slNhapKhoThucTe) + (ns.slNhapKhoQuyDoi ? ' (đã quy đổi)' : '') : 'Chưa nhập kho';
    // v5.7 (sua lai theo phan hoi truc tiep): dong tom tat "Cau truc vai" - yeu cau moi nhat "hiển thị rõ
    // Vải chính: loại vải, mầu / Vải phối: loại vải, mầu. Giống như Cấu trúc vải trong in lệnh sx". Ban
    // v5.7 truoc do CHI hien loai vai (thieu mau rieng cho tung dong phoi, mau chinh bi don ra 1 cum
    // "(màu ...)" rieng o CUOI ca dong thay vi gan dung vao tung vai) - nay dung Y HET cong thuc
    // chinhLine/phoiLine cua printLenhSanXuat() (xem ham do o tren, cung doc tu 1 nguon du lieu
    // getChiTietVaiNested() nen KHONG can doi gi o backend) de 2 phieu hien NHAT QUAN 1 dinh dang.
    const cauTrucVaiHtml = cv.length ? cv.map(c => {
      const chinhLine = `<b>Vải chính:</b> ${escapeHtml(c.TenLoaiVaiTuDo || c.TenLoaiVai || '')} - ${escapeHtml(c.TenMauTuDo || c.TenMau || '')}${c.GhiChu ? ' <i>(' + escapeHtml(c.GhiChu) + ')</i>' : ''}`;
      const phoiLine = (c.phoi && c.phoi.length)
        ? `<br><b>Vải phối:</b> ${c.phoi.map(p => `${escapeHtml(p.TenLoaiVaiTuDo || p.TenLoaiVai || '')} - ${escapeHtml(p.TenMauTuDo || p.TenMau || '')}`).join(', ')}`
        : '';
      return `<p style="font-size:13px;">${chinhLine}${phoiLine}</p>`;
    }).join('') : '';

    // v5.6: hien ten nha gia cong/nha in (yeu cau v5.6 "trong bảng lịch sử... hiển thị thêm tên nhà gia
    // công, nhà in"). Viec giao/nhan nha gia cong KHONG di qua TienDoSanXuat (chi la cot don le tren
    // DonHangSanXuat, ghi de moi lan luu - xem POST /orders/:maDH/vendor) nen KHONG co "lich su" nhieu
    // dong that su theo tung lan giao/nhan de chen VAO trong bang - hien 1 dong thong tin RIENG (gia tri
    // hien tai + ngay giao/nhan gan nhat) ngay TREN bang lich su thay vi bam them cot gia (se ngo nhan
    // la 1 su kien rieng cho tung dong tien do, trong khi thuc chat chi la 1 gia tri dung chung ca don).
    const vendorInfoHtml = (order.TenNhaGiaCong || order.TenNhaIn) ? `
      <p style="font-size:13px;">
        ${order.TenNhaGiaCong ? `<b>Nhà gia công:</b> ${escapeHtml(order.TenNhaGiaCong)}${order.NgayGiaoGC ? ' — giao ' + fmtDate(order.NgayGiaoGC) : ''}${order.NgayNhanGC ? ' / nhận ' + fmtDate(order.NgayNhanGC) : ''}` : ''}
        ${order.TenNhaGiaCong && order.TenNhaIn ? ' &nbsp;|&nbsp; ' : ''}
        ${order.TenNhaIn ? `<b>Nhà in:</b> ${escapeHtml(order.TenNhaIn)}${order.NgayGiaoIn ? ' — giao ' + fmtDate(order.NgayGiaoIn) : ''}${order.NgayNhanIn ? ' / nhận ' + fmtDate(order.NgayNhanIn) : ''}` : ''}
      </p>` : '';

    // v5.7: them Anh san pham (order.AnhSanPham DA CO SAN tren object order tu truoc - chi la CHUA duoc
    // ve ra man hinh in nay, khong can doi backend) - yeu cau v5.7 "thêm Ảnh sản phẩm vào các bản in".
    // v6.03: ảnh vào Ô RIÊNG bên phải bảng thông tin (bỏ float:right — float làm lệch bảng khi in).
    // v6.04: + ẢNH IN THÊU (nhiều ảnh, xem tachAnhHinhIn) xếp NGAY DƯỚI ảnh sản phẩm trong cùng ô đó.
    const anhSpHtml = [
      order.AnhSanPham ? `<div><div style="font-size:11px;color:#555;">Ảnh sản phẩm</div><img src="${escapeHtml(order.AnhSanPham)}" style="max-width:125px;max-height:150px;object-fit:contain;border:1px solid #ccc;"></div>` : '',
      tachAnhHinhIn(order.AnhHinhIn).length
        ? `<div style="margin-top:6px;"><div style="font-size:11px;color:#555;">Ảnh in thêu</div>${tachAnhHinhIn(order.AnhHinhIn).map(u => `<img src="${escapeHtml(u)}" style="max-width:125px;max-height:120px;object-fit:contain;border:1px solid #ccc;margin-bottom:4px;">`).join('')}</div>`
        : ''
    ].filter(Boolean).join('');

    printHtml(`Phiếu báo cáo ${maDH}`, `
      ${/* v6.03: tiêu đề CĂN GIỮA, Mã ĐH nằm RIÊNG 1 dòng căn phải bên dưới, phần thông tin còn lại KẺ BẢNG
           (nhãn – giá trị) kèm ảnh sản phẩm bên phải — cùng bố cục với bản in Sổ cắt (v5.90). */''}
      <h2 style="text-align:center;margin:8px 0 2px;">PHIẾU BÁO CÁO ĐƠN HÀNG SẢN XUẤT</h2>
      <div style="text-align:right;font-size:13px;margin-bottom:6px;">Mã ĐH: <b>${escapeHtml(order.MaDH)}</b></div>
      ${/* v6.06: ĐVT của lệnh = ĐVT dòng Cấu trúc vải đầu tiên có khai (đúng nguồn bản in Lệnh SX dùng). */''}
      ${bangThongTinBaoCao(order, anhSpHtml, (cv.find(x => x.DonViTinh) || {}).DonViTinh || 'Cái')}

      <h3>Báo cáo năng suất Cắt / Nhập kho</h3>
      <table data-nostt><thead><tr><th>SL yêu cầu cắt</th><th>SL cắt thực tế</th><th>Hao hụt cắt (%)</th><th>SL nhập kho thực tế</th><th>Hao hụt cắt→nhập kho (%)</th></tr></thead>
      <tbody><tr>
        <td>${fmtNumber(ns.slYeuCauCat)}</td><td>${fmtNumber(ns.slCatThucTe)}</td><td>${haoHutCat != null ? haoHutCat + '%' : '-'}</td>
        <td>${slNhapKhoHtml}</td><td>${haoHutNhapKho != null ? haoHutNhapKho + '%' : '-'}</td>
      </tr></tbody></table>
      <p style="font-size:11px;color:#666;">* SL cắt thực tế / nhập kho thực tế lấy từ lần "Ghi tiến độ" gần nhất tại đúng công đoạn "Cắt" / "Kho nhập". Nếu đơn hàng chưa ghi nhận tiến độ ở công đoạn nào, số liệu tương ứng sẽ là 0 (riêng SL nhập kho hiện "Chưa nhập kho").</p>

      <h3>Xuất vải kèm đơn hàng</h3>
      ${cauTrucVaiHtml}
      <p style="font-size:13px;">Tổng đã xuất: <b>${fmtNumber(vx.tongKG)} KG</b></p>
      <table><thead><tr><th style="width:38px;">STT</th><th>Ngày xuất</th><th>Mã cây</th><th>Loại vải</th><th>Màu</th><th>KG xuất</th></tr></thead>
      <tbody>${vx.chiTiet.map((v, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${fmtDate(v.NgayXuat)}</td><td>${escapeHtml(v.MaCay)}</td><td>${escapeHtml(v.TenLoaiVai)}</td><td>${escapeHtml(v.TenMau)}</td><td>${fmtNumber(v.KGXuat)}</td></tr>`).join('') || '<tr><td colspan="5">Chưa xuất vải nào cho đơn hàng này</td></tr>'}</tbody></table>

      <h3>Phụ kiện xuất kèm đơn hàng</h3>
      <table><thead><tr><th style="width:38px;">STT</th><th>Mã phụ kiện</th><th>Tên phụ kiện</th><th>SL đã xuất</th><th>SL chỉ định</th><th>ĐVT</th></tr></thead>
      <tbody>${pk.map((p, __i) => `<tr><td style="text-align:center;">${__i + 1}</td><td>${escapeHtml(p.MaPhuKien)}</td><td>${escapeHtml(p.TenPhuKien)}</td><td>${fmtNumber(p.TongSoLuong)}</td><td>${p.SLTheoChiDinh != null ? fmtNumber(p.SLTheoChiDinh) : '-'}</td><td>${escapeHtml(p.DonVi || '')}</td></tr>`).join('') || '<tr><td colspan="5">Chưa xuất phụ kiện nào kèm đơn hàng này</td></tr>'}</tbody></table>

      <h3>Lịch sử cập nhật tiến độ</h3>
      ${vendorInfoHtml}
      <table><thead><tr><th>Ngày giờ cập nhật</th><th>Công đoạn</th><th>Người cập nhật</th><th>Chi tiết màu</th><th>Ghi chú</th></tr></thead>
      <tbody>${logs.map(l => {
        // v5.7: "Chi tiet mau" hien them Don vi (Kho nhap) / Ten nha gia cong (May) NGAY tren tung dong
        // lich su - yeu cau v5.7. Ca 2 truong chi co gia tri cho du lieu ghi TU SAU KHI nang cap (xem
        // migration_v57.sql) - du lieu cu hon se rong, KHONG bia them thong tin khong co that.
        const mauHtml = l.chiTietMau.map(c => `${escapeHtml(c.TenMau)}: ${c.SoLuongLuyKe}${c.DonViDaChon ? ' ' + escapeHtml(c.DonViDaChon) : ''}`).join(', ');
        const ncgHtml = l.TenNhaGiaCongTaiThoiDiem ? `${mauHtml ? '<br>' : ''}<span style="color:#666;">Nhà gia công: ${escapeHtml(l.TenNhaGiaCongTaiThoiDiem)}</span>` : '';
        return `<tr><td>${fmtDateTime(l.ThoiGianNhap)}</td><td>${escapeHtml(l.TenCongDoan)}</td><td>${escapeHtml(l.NguoiCapNhat)}</td>
        <td>${mauHtml}${ncgHtml}</td><td>${escapeHtml(l.GhiChu)}</td></tr>`;
      }).join('') || '<tr><td colspan="5">Chưa có lịch sử cập nhật</td></tr>'}</tbody></table>`);
  }

  // v5.53: export printLenhSanXuat để module khác (tài liệu, BTP) mở phiếu In lệnh SX.
  // v8.97: export openOrderDetail — Thẻ kho hàng hóa bấm mã lệnh ở cột Nguồn hàng mở modal chi tiết
  //        lệnh ngay trong app (modal có sẵn nút In), không nhảy thẳng sang cửa sổ in.
  return { render, getTabs, printLenhSanXuat, openOrderDetail };
})();
